// A day is worked in three 8-hour slots; with N tills that makes 3 x N unique shifts a day.
export const SHIFT_SLOT_COUNT = 3;

// Name of the unique index that allows one shift per till, slot and business date.
export const SHIFT_TILL_SLOT_INDEX = 'shift_till_slot_day';
