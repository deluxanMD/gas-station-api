import { pool } from '@/config/database';
import { PG_FOREIGN_KEY_VIOLATION } from '@/constants/database.constants';
import type {
  ApprovalsFilter,
  ApproveShiftInput,
  ShiftApproval,
  ShiftApprovalRow,
} from '@/types/shiftApproval.types';
import { httpError } from '@/utils/httpError';

const APPROVAL_SELECT = `SELECT a.shift_id, u.user_id AS approved_by, a.approver_role, a.approved_at
FROM shift_sign_off a
JOIN users u ON u.id = a.approved_by
JOIN shift s ON s.id = a.shift_id`;

const toApproval = (row: ShiftApprovalRow): ShiftApproval => ({
  shiftId: row.shift_id,
  approvedBy: row.approved_by,
  approverRole: row.approver_role,
  approvedAt: row.approved_at.toISOString(),
});

/** Approvals of the shifts of the business dates in a range (inclusive). */
export const getApprovals = async ({ from, to }: ApprovalsFilter): Promise<ShiftApproval[]> => {
  const { rows } = await pool.query<ShiftApprovalRow>(
    `${APPROVAL_SELECT}
     WHERE s.business_date BETWEEN $1::date AND $2::date
     ORDER BY s.business_date, a.shift_id`,
    [from, to],
  );
  return rows.map(toApproval);
};

/**
 * Marks a submitted shift approved by the user. Safe to repeat, and a shift approved already keeps its first
 * approval, so a late sync cannot change who approved it.
 */
export const approveShift = async ({
  shiftId,
  userId,
}: ApproveShiftInput): Promise<ShiftApproval> => {
  try {
    await pool.query(
      `INSERT INTO shift_sign_off (shift_id, approved_by, approver_role)
       SELECT $1, id, user_role FROM users WHERE id = $2
       ON CONFLICT (shift_id) DO NOTHING`,
      [shiftId, userId],
    );
    const { rows } = await pool.query<ShiftApprovalRow>(
      `${APPROVAL_SELECT} WHERE a.shift_id = $1`,
      [shiftId],
    );
    if (rows.length === 0) throw httpError(404, 'User not found');
    return toApproval(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      throw httpError(404, 'Shift or user not found');
    }
    throw error;
  }
};
