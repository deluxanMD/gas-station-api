export interface ShiftAssignment {
  // YYYY-MM-DD.
  businessDate: string;
  slotNumber: number;
  tillNumber: number;
  // `users.id` of the cashier.
  userId: number;
  userName: string;
}

export interface ShiftAssignmentRow {
  business_date: string;
  slot_number: number;
  till_number: number;
  user_id: number;
  user_name: string;
}

export interface Cashier {
  id: number;
  userName: string;
}

export interface AssignmentsFilter {
  from: string;
  to: string;
  // Narrows to one cashier's own assignments.
  userId?: number;
}

export interface AssignTillSlotInput {
  date: string;
  slotNumber: number;
  tillNumber: number;
  // Null clears the till and slot.
  userId: number | null;
  updatedBy: string;
}
