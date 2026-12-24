// A submitted shift the supervisor or manager has reviewed and finished. The first approval stays.
export const shiftSignOffTable = `
  CREATE TABLE IF NOT EXISTS shift_sign_off (
    shift_id      INTEGER     PRIMARY KEY REFERENCES shift (id),
    approved_by   INTEGER     NOT NULL REFERENCES users (id),
    approver_role VARCHAR(50),
    approved_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;
