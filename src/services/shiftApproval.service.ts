import { pool } from '@/config/database';
import { PG_FOREIGN_KEY_VIOLATION } from '@/constants/database.constants';
import type {
  ApprovalsFilter,
  ApproveShiftInput,
  ShiftApproval,
  ShiftApprovalRow,
} from '@/types/shiftApproval.types';
import { httpError } from '@/utils/httpError';

const APPROVAL_SELECT = `SELECT a.business_date::text AS business_date, a.slot_number, u.user_id AS approved_by,
       a.approver_role, a.approved_at
FROM shift_approval a
JOIN users u ON u.id = a.approved_by`;

const toApproval = (row: ShiftApprovalRow): ShiftApproval => ({
  businessDate: row.business_date,
  slotNumber: row.slot_number,
  approvedBy: row.approved_by,
  approverRole: row.approver_role,
  approvedAt: row.approved_at.toISOString(),
});

/** Approvals between two business dates (inclusive), by date and slot. */
export const getApprovals = async ({ from, to }: ApprovalsFilter): Promise<ShiftApproval[]> => {
  const { rows } = await pool.query<ShiftApprovalRow>(
    `${APPROVAL_SELECT}
     WHERE a.business_date BETWEEN $1::date AND $2::date
     ORDER BY a.business_date, a.slot_number`,
    [from, to],
  );
  return rows.map(toApproval);
};

/**
 * Marks a slot of a business day approved by the user. Safe to repeat, and a slot approved already keeps its first
 * approval, so a late sync cannot change who approved it.
 */
export const approveShift = async ({
  businessDate,
  slotNumber,
  userId,
}: ApproveShiftInput): Promise<ShiftApproval> => {
  try {
    await pool.query(
      `INSERT INTO shift_approval (business_date, slot_number, approved_by, approver_role)
       SELECT $1, $2, id, user_role FROM users WHERE id = $3
       ON CONFLICT (business_date, slot_number) DO NOTHING`,
      [businessDate, slotNumber, userId],
    );
    const { rows } = await pool.query<ShiftApprovalRow>(
      `${APPROVAL_SELECT} WHERE a.business_date = $1::date AND a.slot_number = $2`,
      [businessDate, slotNumber],
    );
    if (rows.length === 0) throw httpError(404, 'User not found');
    return toApproval(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      throw httpError(404, 'User not found');
    }
    throw error;
  }
};
