import { rekeyToBusinessDate } from '@/db/schema/businessDate';

// Volumes are litres. A day can record several deliveries, one row each; `delivery_date` is when the truck came,
// `business_date` the day the supervisor entered it under.
export const fuelDeliveryTable = `
  CREATE TABLE IF NOT EXISTS fuel_delivery (
    id            INTEGER          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_date DATE             NOT NULL,
    user_id       INTEGER          NOT NULL REFERENCES users (id),
    delivery_date DATE             NOT NULL,
    bol_number    VARCHAR(50)      NOT NULL,
    reg           DOUBLE PRECISION NOT NULL DEFAULT 0,
    prem          DOUBLE PRECISION NOT NULL DEFAULT 0,
    diesel        DOUBLE PRECISION NOT NULL DEFAULT 0,
    total         DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ,
    updated_by    VARCHAR(50)
  )
`;

export const fuelDeliveryRekey = rekeyToBusinessDate('fuel_delivery');

// A bill of lading is one delivery: a retry of the same one is rejected instead of duplicated.
export const fuelDeliveryBolIndex = `
  DROP INDEX IF EXISTS fuel_delivery_one_bol_per_day;
  CREATE UNIQUE INDEX IF NOT EXISTS fuel_delivery_one_bol_per_site_day
  ON fuel_delivery (site_id, business_date, bol_number)
`;
