import { DEFAULT_SITE_ID, FuelProduct } from '@/constants/dispatch.constants';

export const siteTable = `
  CREATE TABLE IF NOT EXISTS site (
    id         INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    address    VARCHAR(200),
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    updated_by VARCHAR(50)
  )
`;

// The first site takes id 1, which is what every record made before sites existed is given.
export const siteSeed = `
  INSERT INTO site (name)
  SELECT 'Main site' WHERE NOT EXISTS (SELECT 1 FROM site)
`;

const siteColumn = (table: string): string => `
  ALTER TABLE ${table}
    ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT ${DEFAULT_SITE_ID} REFERENCES site (id)
`;

export const shiftSiteColumn = siteColumn('shift');
export const fuelDipSiteColumn = siteColumn('fuel_dip');
export const fuelDeliverySiteColumn = siteColumn('fuel_delivery');

const products = Object.values(FuelProduct)
  .map((product) => `'${product}'`)
  .join(', ');

// The underground tanks of a site. buffer_litres is the minimum the tank should never be run below.
export const siteTankTable = `
  CREATE TABLE IF NOT EXISTS site_tank (
    id               INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    site_id          INTEGER     NOT NULL REFERENCES site (id),
    tank_number      INTEGER     NOT NULL CHECK (tank_number > 0),
    product          VARCHAR(10) NOT NULL CHECK (product IN (${products})),
    capacity_litres  INTEGER     NOT NULL CHECK (capacity_litres > 0),
    safe_fill_litres INTEGER     NOT NULL CHECK (safe_fill_litres BETWEEN 1 AND capacity_litres),
    buffer_litres    INTEGER     NOT NULL CHECK (buffer_litres >= 0 AND buffer_litres < safe_fill_litres),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ,
    updated_by       VARCHAR(50),
    UNIQUE (site_id, tank_number)
  )
`;
