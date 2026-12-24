export interface ShiftApproval {
  shiftId: number;
  // The user name of who approved it, and their role.
  approvedBy: string;
  approverRole: string | null;
  approvedAt: string;
}

export interface ShiftApprovalRow {
  shift_id: number;
  approved_by: string;
  approver_role: string | null;
  approved_at: Date;
}

export interface ApproveShiftInput {
  shiftId: number;
  // `users.id` of who approves.
  userId: number;
}

export interface ApprovalsFilter {
  from: string;
  to: string;
}
