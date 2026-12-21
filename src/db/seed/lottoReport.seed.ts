import { connectDatabase, disconnectDatabase, pool } from '@/config/database';
import { LOTTO_AMOUNT_FIELDS, LottoSlipType } from '@/constants/lottoReport.constants';
import type { LottoAmountField } from '@/types/lottoReport.types';
import { logger } from '@/utils/logger';

// Plausible OLG day-end figures, in cents, so the next report has previous-day figures to be netted against.
const SEED_DAY_END: Record<LottoAmountField, number> = {
  onlineNetSales: 184250,
  onlineCashRedem: 96130,
  sportsProline: 42500,
  sportsPools: 6800,
  sportsVoids: 1200,
  sportsCashRedem: 21750,
  instantCashRedem: 128400,
  giftSales: 30000,
  giftVoids: 1500,
  giftCashOut: 4500,
  decliningBalance: 0,
  declinedOffer: 0,
  netPromotion: 2500,
  freeOnline: 8600,
  freeInstant: 14200,
  activations: 52000,
};

// Writes the figures into the latest saved report's day-end slip. Running it again gives the same data.
const seed = async (): Promise<void> => {
  const { rows } = await pool.query<{ id: number; business_date: string }>(
    `SELECT id, to_char(business_date, 'YYYY-MM-DD') AS business_date
     FROM lotto_report ORDER BY id DESC LIMIT 1`,
  );
  if (rows.length === 0) {
    throw new Error('No lotto report is saved yet: post one first, then seed its day-end slip.');
  }
  const { id, business_date: businessDate } = rows[0];

  const assignments = LOTTO_AMOUNT_FIELDS.map(({ column }, i) => `${column} = $${i + 3}`).join(
    ', ',
  );
  const result = await pool.query(
    `UPDATE lotto_report_slip
     SET report_date = $2, report_time = '23:00', ${assignments}
     WHERE report_id = $1 AND slip_type = '${LottoSlipType.DayEnd}'`,
    [id, businessDate, ...LOTTO_AMOUNT_FIELDS.map(({ field }) => SEED_DAY_END[field])],
  );
  logger.info(
    `Seeded the day-end slip of lotto report ${id} (${businessDate}): ${result.rowCount} row.`,
  );
};

const run = async (): Promise<void> => {
  await connectDatabase();
  try {
    await seed();
  } finally {
    await disconnectDatabase();
  }
};

run().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : 'Seeding the lotto report failed');
  process.exitCode = 1;
});
