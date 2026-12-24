import type { RoleCode } from '@/db/schema/roles';

export interface ShiftRow {
  id: number;
  user_id: number;
  client_id: string | null;
  start_time: Date;
  end_time: Date | null;
  till_number: number | null;
  slot_number: number | null;
  assigned_till: number | null;
  business_date: string | null;
}

export interface ShiftWithUserRow extends ShiftRow {
  user_name: string;
}

export interface Shift {
  id: number;
  // Set by the device that started the shift; null for shifts started online before this existed.
  clientId: string | null;
  userId: number;
  startTime: string;
  endTime: string | null;
  // The till it was entered on. slotNumber is only set on shifts reviewed before assigned tills.
  tillNumber: number | null;
  slotNumber: number | null;
  // The till a supervisor or manager gave the shift on review; null until then.
  assignedTill: number | null;
  // YYYY-MM-DD; not always the calendar date of startTime (a night slot runs past midnight).
  businessDate: string | null;
}

/** Which records a shift has, so a device can tell what is still missing. */
export interface ShiftRecordFlags {
  creditTotals: boolean;
  dailySummary: boolean;
  payouts: boolean;
  fuel: boolean;
}

export interface ShiftChange extends ShiftWithUser {
  changedAt: string;
  records: ShiftRecordFlags;
}

export interface ShiftChangeRow extends ShiftWithUserRow {
  changed_at: Date;
  has_credit_totals: boolean;
  has_daily_summary: boolean;
  has_payouts: boolean;
  has_fuel: boolean;
}

/** Shifts that changed after a point in time, and where to continue from. */
export interface ShiftChanges {
  // Pass this as `since` next time. When `hasMore` it is the point reached, otherwise just behind the server clock.
  cursor: string;
  hasMore: boolean;
  shifts: ShiftChange[];
}

export interface CreateShiftInput {
  siteId: number;
  userId: number;
  tillNumber: number;
  clientId?: string;
  startTime?: string;
  businessDate?: string;
}

export interface AssignShiftTillInput {
  id: number;
  tillNumber: number | null;
  updatedBy: string;
}

export interface ShiftsForDayFilter {
  date?: string;
  role?: RoleCode;
}

/** A shift together with the login name of the user who owns it. */
export interface ShiftWithUser extends Shift {
  userName: string;
}

/** All sums are integer cents. */
export interface ConsolidatedCreditTotals {
  creditTerminalCents: number;
  creditTotalCents: number;
  debitTerminalCents: number;
  fleetCents: number;
  svRedemptionCents: number;
}

export interface ConsolidatedDailySummary {
  fuelSalesCents: number;
  itemSalesCents: number;
  gstCents: number;
  hstCents: number;
  pennyRoundingCents: number;
  totalSalesCents: number;
}

export interface ConsolidatedPayoutsAndCash {
  totalPosCents: number;
  // Lotto, vendor, owner and misc payouts together.
  totalPayoutsCents: number;
  lottoWinnerCents: number;
  giftCertificatesCents: number;
  redemptionsCents: number;
  safedropsCents: number;
  cashOnHandCents: number;
}

export interface ConsolidatedFuel {
  totalSalesCents: number;
}

/** The cashier-entered figures of several shifts, summed. */
export interface ConsolidatedShifts {
  shiftIds: number[];
  // Shifts missing at least one of their credit totals, daily summary, payouts or fuel records; they count as zero.
  incompleteShiftIds: number[];
  creditTotals: ConsolidatedCreditTotals;
  dailySummary: ConsolidatedDailySummary;
  payoutsAndCash: ConsolidatedPayoutsAndCash;
  fuel: ConsolidatedFuel;
}

// `bigint` sums come back from pg as strings.
export interface ConsolidatedRow {
  credit_terminal: string;
  credit_total: string;
  debit_terminal: string;
  fleet: string;
  sv_redemption: string;
  fuel_sales: string;
  item_sales: string;
  gst: string;
  hst: string;
  penny_rounding: string;
  total_sales: string;
  total_pos: string;
  total_payouts: string;
  lotto_winner: string;
  gift_certificates: string;
  redemptions: string;
  safedrops: string;
  cash_on_hand: string;
  fuel_total_sales: string;
}
