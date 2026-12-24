import { pool } from '@/config/database';
import { env } from '@/config/env';
import type { Till, TillRow } from '@/types/till.types';
import { httpError } from '@/utils/httpError';

// Serialises registrations, so two computers set up at the same moment cannot be given one number.
const TILL_LOCK_KEY = 41001;

/**
 * Gives the computer its till: the lowest number not yet taken. A computer that is already registered gets the
 * same number back, so repeating the request is safe. 409 when every till of the shop is taken.
 */
export const registerTill = async (deviceId: string, createdBy: string): Promise<Till> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [TILL_LOCK_KEY]);

    const known = await client.query<TillRow>('SELECT till_number FROM till WHERE device_id = $1', [
      deviceId,
    ]);
    if (known.rows[0]) {
      await client.query('COMMIT');
      return { tillNumber: known.rows[0].till_number };
    }

    const { rows } = await client.query<TillRow>(
      `INSERT INTO till (till_number, device_id, created_by)
       SELECT n, $1, $2
       FROM generate_series(1, $3::int) AS n
       WHERE NOT EXISTS (SELECT 1 FROM till WHERE till_number = n)
       ORDER BY n
       LIMIT 1
       RETURNING till_number`,
      [deviceId, createdBy, env.SHIFT_TILL_COUNT],
    );
    if (!rows[0]) {
      throw httpError(409, `All ${env.SHIFT_TILL_COUNT} tills of the shop are already set up`);
    }
    await client.query('COMMIT');
    return { tillNumber: rows[0].till_number };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

/** Every till of the shop, set up on a computer yet or not. */
export const listTills = (): Till[] =>
  Array.from({ length: env.SHIFT_TILL_COUNT }, (_, i) => ({ tillNumber: i + 1 }));
