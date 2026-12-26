import { DEFAULT_SITE_ID } from '@/constants/dispatch.constants';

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
