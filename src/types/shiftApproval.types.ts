export interface ShiftApproval {
  // YYYY-MM-DD.
  businessDate: string;
  slotNumber: number;
  // The user name of who approved it, and their role.
  approvedBy: string;
  approverRole: string | null;
  approvedAt: string;
}

export interface ShiftApprovalRow {
  business_date: string;
  slot_number: number;
  approved_by: string;
  approver_role: string | null;
  approved_at: Date;
}

export interface ApproveShiftInput {
  businessDate: string;
  slotNumber: number;
  // `users.id` of who approves.
  userId: number;
}

export interface ApprovalsFilter {
  from: string;
  to: string;
}
