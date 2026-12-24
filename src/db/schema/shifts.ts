export const shiftTable = `
  CREATE TABLE IF NOT EXISTS shift (
    id         INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER     NOT NULL REFERENCES users (id),
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time   TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    updated_by VARCHAR(50)
  )
`;

// A user can have at most one open shift (end_time IS NULL); also guards against concurrent logins.
export const shiftOpenIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS shift_one_open_per_user
  ON shift (user_id) WHERE end_time IS NULL
`;

// Set by the device that started the shift, so a retry (or a shift started offline) maps to one row.
export const shiftClientIdColumn = `
  ALTER TABLE shift ADD COLUMN IF NOT EXISTS client_id UUID
`;

// Which till and slot a shift covers, and the business date it belongs to (not always its calendar date).
// Null on shifts made before tills existed.
export const shiftTillColumns = `
  ALTER TABLE shift
    ADD COLUMN IF NOT EXISTS till_number   INTEGER,
    ADD COLUMN IF NOT EXISTS slot_number   INTEGER,
    ADD COLUMN IF NOT EXISTS business_date DATE
`;

// Which submissions make up a shift is the supervisor's call, so a till is not limited to one per shift. Drops the
// index that did limit it from databases made before.
export const shiftTillSlotIndexDrop = `
  DROP INDEX IF EXISTS shift_till_slot_day
`;

// The till a manager or supervisor gives a submitted shift on the review screen; till_number stays the computer's.
export const shiftAssignedTillColumn = `
  ALTER TABLE shift ADD COLUMN IF NOT EXISTS assigned_till INTEGER
`;

export const shiftClientIdIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS shift_client_id
  ON shift (client_id) WHERE client_id IS NOT NULL
`;
