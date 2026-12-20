// Volumes are litres and totals are dollars, one pair of columns per fuel grade (see FuelType).
// One row per cashier shift: each till records the fuel it sold, like credit_totals and payouts.
export const fuelTable = `
  CREATE TABLE IF NOT EXISTS fuel (
    id               INTEGER          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shift_id         INTEGER          NOT NULL REFERENCES shift (id),
    user_id          INTEGER          NOT NULL REFERENCES users (id),
    volume_biodiesel DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_biodiesel  DOUBLE PRECISION NOT NULL DEFAULT 0,
    volume_reg_87    DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_reg_87     DOUBLE PRECISION NOT NULL DEFAULT 0,
    volume_extra_89  DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_extra_89   DOUBLE PRECISION NOT NULL DEFAULT 0,
    volume_supr_91   DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_supr_91    DOUBLE PRECISION NOT NULL DEFAULT 0,
    volume_plus_93   DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_plus_93    DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_volume     DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_sales      DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ,
    updated_by       VARCHAR(50)
  )
`;

// Converts a database made before fuel moved from the supervisor's day-end figures to the cashier's shift: those old
// rows cannot be attributed to one shift, so (pre-launch, no real migrations yet) they are dropped instead.
export const fuelRekeyToShift = `
  DO $$
  BEGIN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'fuel' AND column_name = 'business_date'
    ) THEN
      DELETE FROM fuel;
      ALTER TABLE fuel DROP COLUMN business_date;
      ALTER TABLE fuel ADD COLUMN shift_id INTEGER NOT NULL REFERENCES shift (id);
    END IF;
  END
  $$
`;

// Added alongside the move to shift_id; a table that already has shift_id from before that move still needs it.
export const fuelTotalSalesColumn = `
  ALTER TABLE fuel ADD COLUMN IF NOT EXISTS total_sales DOUBLE PRECISION NOT NULL DEFAULT 0
`;

// One row per shift: a repeated submission is rejected instead of duplicating fuel figures.
export const fuelShiftIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS fuel_one_per_shift
  ON fuel (shift_id)
`;
