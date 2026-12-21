// The shop's tills. A computer is registered once, under an id it made for itself, and keeps the number it was given.
export const tillTable = `
  CREATE TABLE IF NOT EXISTS till (
    till_number INTEGER     PRIMARY KEY CHECK (till_number >= 1),
    device_id   UUID        NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by  VARCHAR(50)
  )
`;
