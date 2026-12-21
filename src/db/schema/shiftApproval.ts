// A shift (one slot of a business day, across its tills) the supervisor or manager has reviewed and finished.
// One row per slot and day, whoever approved it: the first approval stays.
export const shiftApprovalTable = `
  CREATE TABLE IF NOT EXISTS shift_approval (
    id            INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_date DATE        NOT NULL,
    slot_number   INTEGER     NOT NULL CHECK (slot_number BETWEEN 1 AND 3),
    approved_by   INTEGER     NOT NULL REFERENCES users (id),
    approver_role VARCHAR(50),
    approved_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_date, slot_number)
  )
`;
