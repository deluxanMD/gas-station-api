// The roster: which cashier a manager or supervisor put on which till and slot of a business date.
export const shiftAssignmentTable = `
  CREATE TABLE IF NOT EXISTS shift_assignment (
    id            INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_date DATE        NOT NULL,
    slot_number   INTEGER     NOT NULL CHECK (slot_number BETWEEN 1 AND 3),
    till_number   INTEGER     NOT NULL CHECK (till_number >= 1),
    user_id       INTEGER     NOT NULL REFERENCES users (id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ,
    updated_by    VARCHAR(50),
    UNIQUE (business_date, slot_number, user_id)
  )
`;

// A roster made before assignments named a till cannot say which till anyone was meant for: it is dropped.
export const shiftAssignmentTillColumn = `
  ALTER TABLE shift_assignment ADD COLUMN IF NOT EXISTS till_number INTEGER
`;

export const shiftAssignmentDropWithoutTill = `
  DELETE FROM shift_assignment WHERE till_number IS NULL
`;

export const shiftAssignmentTillRequired = `
  ALTER TABLE shift_assignment ALTER COLUMN till_number SET NOT NULL
`;

// One cashier per till and slot of a day.
export const shiftAssignmentTillSlotIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS shift_assignment_till_slot_day
  ON shift_assignment (business_date, slot_number, till_number)
`;
