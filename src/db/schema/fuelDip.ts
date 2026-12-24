import { rekeyToBusinessDate } from '@/db/schema/businessDate';

// Tank dip readings in litres: TC volume and 90% ullage for each product.
export const fuelDipTable = `
  CREATE TABLE IF NOT EXISTS fuel_dip (
    id                    INTEGER          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_date         DATE             NOT NULL,
    user_id               INTEGER          NOT NULL REFERENCES users (id),
    dip_at                TIMESTAMPTZ      NOT NULL,
    tc_volume_regular     DOUBLE PRECISION NOT NULL DEFAULT 0,
    ullage_90_regular     DOUBLE PRECISION NOT NULL DEFAULT 0,
    tc_volume_premium     DOUBLE PRECISION NOT NULL DEFAULT 0,
    ullage_90_premium     DOUBLE PRECISION NOT NULL DEFAULT 0,
    tc_volume_diesel      DOUBLE PRECISION NOT NULL DEFAULT 0,
    ullage_90_diesel      DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at            TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ,
    updated_by            VARCHAR(50)
  )
`;

export const fuelDipRekey = rekeyToBusinessDate('fuel_dip');

// A spot reading is one dispatch asked for during the day; it sits beside the day's closing dip.
export const fuelDipSpotColumn = `
  ALTER TABLE fuel_dip ADD COLUMN IF NOT EXISTS is_spot BOOLEAN NOT NULL DEFAULT FALSE
`;

// One closing reading per site and day: a repeated submission is rejected instead of duplicating it.
export const fuelDipDayIndex = `
  DROP INDEX IF EXISTS fuel_dip_one_per_day;
  CREATE UNIQUE INDEX IF NOT EXISTS fuel_dip_one_per_site_day
  ON fuel_dip (site_id, business_date) WHERE NOT is_spot
`;

export const fuelDipSpotIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS fuel_dip_one_spot_per_instant
  ON fuel_dip (site_id, dip_at) WHERE is_spot
`;
