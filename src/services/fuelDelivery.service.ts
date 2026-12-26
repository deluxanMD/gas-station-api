import {
  PG_DATETIME_FIELD_OVERFLOW,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { CreateFuelDeliveryInput } from '@/schemas/fuelDelivery.schema';
import type {
  FuelDelivery,
  FuelDeliveryRow,
  SiteReceipt,
  SiteReceiptRow,
} from '@/types/fuelDelivery.types';
import type {
  DeliveredByDate,
  DeliveredByDateRow,
  FuelVarianceFilter,
} from '@/types/fuelVariance.types';
import { httpError } from '@/utils/httpError';

// to_char keeps the DATE a plain string instead of a JS Date shifted by the server time zone.
const FUEL_DELIVERY_COLUMNS = `id, to_char(business_date, 'YYYY-MM-DD') AS business_date, user_id,
  to_char(delivery_date, 'YYYY-MM-DD') AS delivery_date, bol_number, reg, prem, diesel, total`;

const toFuelDelivery = (row: FuelDeliveryRow): FuelDelivery => ({
  id: row.id,
  businessDate: row.business_date,
  userId: row.user_id,
  deliveryDate: row.delivery_date,
  bolNumber: row.bol_number,
  reg: row.reg,
  prem: row.prem,
  diesel: row.diesel,
  total: row.total,
});

export const createFuelDelivery = async (input: CreateFuelDeliveryInput): Promise<FuelDelivery> => {
  try {
    const { rows } = await pool.query<FuelDeliveryRow>(
      `INSERT INTO fuel_delivery
         (business_date, user_id, delivery_date, bol_number, reg, prem, diesel, total, site_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${FUEL_DELIVERY_COLUMNS}`,
      [
        input.businessDate,
        input.userId,
        input.deliveryDate,
        input.bolNumber,
        input.reg,
        input.prem,
        input.diesel,
        input.total,
        input.siteId,
      ],
    );
    return toFuelDelivery(rows[0]);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === PG_FOREIGN_KEY_VIOLATION) throw httpError(404, 'User or site not found');
    if (code === PG_UNIQUE_VIOLATION) {
      throw httpError(409, 'This bill of lading is already saved for this day');
    }
    // An impossible calendar date such as 2026-02-31 passes the regex but not Postgres.
    if (code === PG_DATETIME_FIELD_OVERFLOW) throw httpError(400, 'Invalid delivery date');
    throw error;
  }
};

/** Litres delivered to each tank on each business day between two dates (inclusive), summed over its deliveries. */
export const getDeliveredByDate = async ({
  from,
  to,
  siteId,
}: FuelVarianceFilter): Promise<DeliveredByDate[]> => {
  const { rows } = await pool.query<DeliveredByDateRow>(
    `SELECT to_char(business_date, 'YYYY-MM-DD') AS business_date,
            SUM(reg) AS reg, SUM(prem) AS prem, SUM(diesel) AS diesel
     FROM fuel_delivery
     WHERE business_date BETWEEN $1::date AND $2::date AND site_id = $3
     GROUP BY business_date
     ORDER BY business_date`,
    [from, to, siteId],
  );
  return rows.map((row) => ({
    businessDate: row.business_date,
    delivered: { regular: row.reg, premium: row.prem, diesel: row.diesel },
  }));
};

/** Each delivery recorded as arriving in the last `days` days, at every site. */
export const getRecentDeliveries = async (days: number): Promise<SiteReceipt[]> => {
  const { rows } = await pool.query<SiteReceiptRow>(
    `SELECT site_id, to_char(delivery_date, 'YYYY-MM-DD') AS delivery_date, reg, prem, diesel
     FROM fuel_delivery
     WHERE delivery_date >= CURRENT_DATE - $1::int`,
    [days],
  );
  return rows.map((row) => ({
    siteId: row.site_id,
    deliveryDate: row.delivery_date,
    litres: { REGULAR: row.reg, PREMIUM: row.prem, DIESEL: row.diesel },
  }));
};
