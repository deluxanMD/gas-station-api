// Moves a table that used to hang off a shift (`shift_id`) onto the business date, in place and idempotently:
// databases made before the change are converted, new ones already have the right shape and are left alone.
// Existing rows take the date of the shift they belonged to. `table` is a constant, never user input.
export const rekeyToBusinessDate = (table: string): string => `
  DO $$
  BEGIN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = '${table}' AND column_name = 'shift_id'
    ) THEN
      ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS business_date DATE;
      UPDATE ${table} t
         SET business_date = COALESCE(s.business_date, s.start_time::date)
        FROM shift s
       WHERE s.id = t.shift_id AND t.business_date IS NULL;
      ALTER TABLE ${table} ALTER COLUMN business_date SET NOT NULL;
      -- Dropping the column also drops the old per-shift unique index.
      ALTER TABLE ${table} DROP COLUMN shift_id;
    END IF;
  END
  $$
`;
