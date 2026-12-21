import { pool } from '@/config/database';
import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { UserRole } from '@/constants/role.constants';
import type {
  AssignmentsFilter,
  AssignTillSlotInput,
  ShiftAssignment,
  ShiftAssignmentRow,
} from '@/types/shiftAssignment.types';
import { httpError } from '@/utils/httpError';

/** Assignments between two business dates (inclusive), by date, slot and till. */
export const getAssignments = async ({
  from,
  to,
  userId,
}: AssignmentsFilter): Promise<ShiftAssignment[]> => {
  const { rows } = await pool.query<ShiftAssignmentRow>(
    `SELECT a.business_date::text AS business_date, a.slot_number, a.till_number, a.user_id,
            u.user_id AS user_name
     FROM shift_assignment a
     JOIN users u ON u.id = a.user_id
     WHERE a.business_date BETWEEN $1::date AND $2::date
       AND ($3::int IS NULL OR a.user_id = $3)
     ORDER BY a.business_date, a.slot_number, a.till_number`,
    [from, to, userId ?? null],
  );
  return rows.map((row) => ({
    businessDate: row.business_date,
    slotNumber: row.slot_number,
    tillNumber: row.till_number,
    userId: row.user_id,
    userName: row.user_name,
  }));
};

/**
 * Puts a cashier on a till and slot of a day, replacing whoever was there, or leaves it with nobody (`userId` null).
 * Only cashiers can be assigned (400). A cashier works one till per slot, so one already on another till in the same
 * slot is refused (409). Safe to repeat.
 */
export const assignTillSlot = async ({
  date,
  slotNumber,
  tillNumber,
  userId,
  updatedBy,
}: AssignTillSlotInput): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'DELETE FROM shift_assignment WHERE business_date = $1 AND slot_number = $2 AND till_number = $3',
      [date, slotNumber, tillNumber],
    );
    if (userId !== null) {
      const { rowCount } = await client.query(
        `INSERT INTO shift_assignment (business_date, slot_number, till_number, user_id, updated_by)
         SELECT $1, $2, $3, id, $5 FROM users WHERE id = $4 AND user_role = $6`,
        [date, slotNumber, tillNumber, userId, updatedBy, UserRole.Cashier],
      );
      if (rowCount !== 1) throw httpError(400, 'Only cashiers can be assigned to a till');
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      throw httpError(409, 'That cashier is already on another till in this slot');
    }
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Puts the cashier on a till and slot of a day when nobody else holds it, so a cashier with no roster can start their
 * own shift. Safe to repeat: already holding that till and slot is a success. Taken by someone else (409), or the
 * cashier already on another till in that slot (409), is refused.
 */
export const claimTillSlot = async ({
  date,
  slotNumber,
  tillNumber,
  userId,
  updatedBy,
}: Omit<AssignTillSlotInput, 'userId'> & { userId: number }): Promise<void> => {
  try {
    const { rowCount } = await pool.query(
      `INSERT INTO shift_assignment (business_date, slot_number, till_number, user_id, updated_by)
       SELECT $1, $2, $3, id, $5 FROM users WHERE id = $4 AND user_role = $6
       ON CONFLICT (business_date, slot_number, till_number) DO NOTHING`,
      [date, slotNumber, tillNumber, userId, updatedBy, UserRole.Cashier],
    );
    if (rowCount === 1) return;
    const { rows } = await pool.query<{ user_id: number }>(
      `SELECT user_id FROM shift_assignment
       WHERE business_date = $1 AND slot_number = $2 AND till_number = $3`,
      [date, slotNumber, tillNumber],
    );
    if (rows.length === 0) throw httpError(400, 'Only cashiers can be assigned to a till');
    if (rows[0].user_id !== userId) throw httpError(409, 'That till is already taken in this slot');
  } catch (error) {
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      throw httpError(409, 'You are already on another till in this slot');
    }
    throw error;
  }
};
