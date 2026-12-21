import argon2 from 'argon2';
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { connectDatabase, disconnectDatabase, pool } from '@/config/database';
import { env } from '@/config/env';
import {
  SEED_CASHIERS,
  SEED_SLOT_HOURS,
  SEED_SLOT_START_HOURS,
  SEED_SUPERVISOR,
} from '@/constants/fuelVarianceSeed.constants';
import { UserRole } from '@/constants/role.constants';
import { buildFuelVarianceSeed } from '@/db/seed/fuelVariance.plan';
import type { SeedShift } from '@/types/fuelVarianceSeed.types';
import { logger } from '@/utils/logger';

// Ullage is not part of the variance report; a plausible fixed figure keeps the dip rows complete.
const SEED_ULLAGE_90 = 2500;

const SEED_LOGINS: readonly { userId: string; role: UserRole }[] = [
  ...SEED_CASHIERS.map((userId) => ({ userId, role: UserRole.Cashier })),
  { userId: SEED_SUPERVISOR, role: UserRole.Supervisor },
];

// The seed's people, made once. Their passwords are random and kept nowhere, so nobody can sign in as them.
const ensureUsers = async (client: PoolClient): Promise<Map<string, number>> => {
  for (const { userId, role } of SEED_LOGINS) {
    const hash = await argon2.hash(randomUUID(), { type: argon2.argon2id });
    await client.query(
      `INSERT INTO users (user_id, password_hash, user_role, updated_by)
       VALUES ($1, $2, $3, 'seed') ON CONFLICT (user_id) DO NOTHING`,
      [userId, hash, role],
    );
  }
  const { rows } = await client.query<{ id: number; user_id: string }>(
    'SELECT id, user_id FROM users WHERE user_id = ANY($1::text[])',
    [SEED_LOGINS.map((login) => login.userId)],
  );
  return new Map(rows.map((row) => [row.user_id, row.id]));
};

// Removes what an earlier run left, so running the seed again gives the same data instead of doubling it.
const removeEarlierSeed = async (client: PoolClient, userIds: number[]): Promise<void> => {
  const ownShifts = 'SELECT id FROM shift WHERE user_id = ANY($1::int[])';
  for (const table of ['fuel', 'credit_totals', 'daily_summary_report', 'payouts']) {
    await client.query(`DELETE FROM ${table} WHERE shift_id IN (${ownShifts})`, [userIds]);
  }
  await client.query('DELETE FROM shift WHERE user_id = ANY($1::int[])', [userIds]);
  await client.query('DELETE FROM fuel_dip WHERE user_id = ANY($1::int[])', [userIds]);
  await client.query('DELETE FROM fuel_delivery WHERE user_id = ANY($1::int[])', [userIds]);
};

// A closed shift and the four records a cashier submits at its end. False when a real shift holds that till and slot.
const insertShift = async (
  client: PoolClient,
  shift: SeedShift,
  userId: number,
): Promise<boolean> => {
  const startHour = SEED_SLOT_START_HOURS[shift.slotNumber - 1];
  // Today's slots may not have finished yet: a shift never ends in the future or starts after it ends.
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO shift (user_id, start_time, end_time, till_number, slot_number, business_date, client_id, updated_by)
     VALUES (
       $1,
       LEAST(($2::date + make_interval(hours => $3)) AT TIME ZONE $6, NOW() - INTERVAL '1 hour'),
       LEAST(($2::date + make_interval(hours => $3 + $4)) AT TIME ZONE $6, NOW()),
       $5, $7, $2::date, $8, 'seed')
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      userId,
      shift.businessDate,
      startHour,
      SEED_SLOT_HOURS,
      shift.tillNumber,
      env.SHOP_TIME_ZONE,
      shift.slotNumber,
      randomUUID(),
    ],
  );
  if (rows.length === 0) return false;
  const shiftId = rows[0].id;
  const { dispensed: d } = shift;
  const totalVolume = d.reg87 + d.extra89 + d.supr91 + d.plus93 + d.diesel;

  if (shift.fuelSubmitted) {
    await client.query(
      `INSERT INTO fuel
       (shift_id, user_id, volume_reg_87, volume_extra_89, volume_supr_91, volume_plus_93, volume_biodiesel,
        total_volume, total_sales)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        shiftId,
        userId,
        d.reg87,
        d.extra89,
        d.supr91,
        d.plus93,
        d.diesel,
        totalVolume,
        shift.fuelSales,
      ],
    );
  }
  await client.query(
    `INSERT INTO credit_totals (shift_id, user_id, credit_terminal, credit_total, debit_terminal)
     VALUES ($1, $2, $3, $3, $4)`,
    [shiftId, userId, shift.creditTerminal, shift.debitTerminal],
  );
  await client.query(
    `INSERT INTO daily_summary_report
       (shift_id, user_id, end_date, fuel_sales, item_sales, hst, total_sales)
     SELECT $1, $2, end_time, $3, $4, $5, $6 FROM shift WHERE id = $1`,
    [shiftId, userId, shift.fuelSales, shift.itemSales, shift.hst, shift.totalSales],
  );
  await client.query(
    `INSERT INTO payouts
       (shift_id, user_id, total_pos, vendor_payout, lotto_winner, safedrops, cash_on_hand)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      shiftId,
      userId,
      shift.totalPos,
      shift.vendorPayout,
      shift.lottoWinner,
      shift.safedrops,
      shift.cashOnHand,
    ],
  );
  return true;
};

const run = async (): Promise<void> => {
  if (env.NODE_ENV === 'production') throw new Error('The seed is for development databases only');
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

  // Makes sure the tables exist, as starting the server would.
  await connectDatabase();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ids = await ensureUsers(client);
    await removeEarlierSeed(client, [...ids.values()]);

    const { rows } = await client.query<{ today: string }>(
      `SELECT to_char((NOW() AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS today`,
      [env.SHOP_TIME_ZONE],
    );
    const plan = buildFuelVarianceSeed(rows[0].today);

    let shifts = 0;
    for (const shift of plan.shifts) {
      const userId = ids.get(shift.cashier);
      if (userId === undefined) throw new Error(`Missing seed user ${shift.cashier}`);
      if (await insertShift(client, shift, userId)) shifts += 1;
    }

    const supervisorId = ids.get(SEED_SUPERVISOR);
    if (supervisorId === undefined) throw new Error('Missing seed supervisor');
    let dips = 0;
    for (const { businessDate, dip } of plan.dips) {
      const result = await client.query(
        `INSERT INTO fuel_dip
           (business_date, user_id, dip_at, tc_volume_regular, ullage_90_regular, tc_volume_premium,
            ullage_90_premium, tc_volume_diesel, ullage_90_diesel, updated_by)
         VALUES ($1::date, $2, ($1::date + TIME '22:00') AT TIME ZONE $3, $4, $7, $5, $7, $6, $7, 'seed')
         ON CONFLICT DO NOTHING`,
        [
          businessDate,
          supervisorId,
          env.SHOP_TIME_ZONE,
          dip.regular,
          dip.premium,
          dip.diesel,
          SEED_ULLAGE_90,
        ],
      );
      dips += result.rowCount ?? 0;
    }
    let deliveries = 0;
    for (const { businessDate, bolNumber, delivered } of plan.deliveries) {
      const result = await client.query(
        `INSERT INTO fuel_delivery
           (business_date, user_id, delivery_date, bol_number, reg, prem, diesel, total, updated_by)
         VALUES ($1::date, $2, $1::date, $3, $4, $5, $6, $7, 'seed')
         ON CONFLICT DO NOTHING`,
        [
          businessDate,
          supervisorId,
          bolNumber,
          delivered.regular,
          delivered.premium,
          delivered.diesel,
          delivered.regular + delivered.premium + delivered.diesel,
        ],
      );
      deliveries += result.rowCount ?? 0;
    }
    await client.query('COMMIT');

    logger.info('Seeded the fuel variance report data', {
      today: rows[0].today,
      shifts: `${shifts} of ${plan.shifts.length}`,
      dips: `${dips} of ${plan.dips.length}`,
      deliveries: `${deliveries} of ${plan.deliveries.length}`,
    });
    if (
      shifts < plan.shifts.length ||
      dips < plan.dips.length ||
      deliveries < plan.deliveries.length
    ) {
      logger.warn(
        'Some rows were left out because real records already hold that till, slot or day',
      );
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

run()
  .catch((error: Error) => {
    logger.error('Seeding failed', { message: error.message });
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
