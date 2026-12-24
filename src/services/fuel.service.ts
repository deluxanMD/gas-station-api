import { PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { CreateFuelInput } from '@/schemas/fuel.schema';
import type { Fuel, FuelRow, SiteSales, SiteSalesRow } from '@/types/fuel.types';
import type {
  DispensedByDate,
  DispensedByDateRow,
  FuelVarianceFilter,
  MissingFuelByDate,
  MissingFuelRow,
} from '@/types/fuelVariance.types';
import { assertShiftOpen } from '@/services/shift.service';
import { httpError } from '@/utils/httpError';

const FUEL_COLUMNS = `id, shift_id, user_id,
  volume_biodiesel, total_biodiesel, volume_reg_87, total_reg_87, volume_extra_89, total_extra_89, volume_supr_91, total_supr_91, volume_plus_93, total_plus_93, total_volume, total_sales`;

const toFuel = (row: FuelRow): Fuel => ({
  id: row.id,
  shiftId: row.shift_id,
  userId: row.user_id,
  biodieselVolume: row.volume_biodiesel,
  biodieselTotal: row.total_biodiesel,
  reg87Volume: row.volume_reg_87,
  reg87Total: row.total_reg_87,
  extra89Volume: row.volume_extra_89,
  extra89Total: row.total_extra_89,
  supr91Volume: row.volume_supr_91,
  supr91Total: row.total_supr_91,
  plus93Volume: row.volume_plus_93,
  plus93Total: row.total_plus_93,
  totalVolume: row.total_volume,
  totalSales: row.total_sales,
});

export const createFuel = async (input: CreateFuelInput): Promise<Fuel> => {
  await assertShiftOpen(input.shiftId, input.recordedAt);
  try {
    const { rows } = await pool.query<FuelRow>(
      `INSERT INTO fuel
         (shift_id, user_id,
          volume_biodiesel, total_biodiesel, volume_reg_87, total_reg_87, volume_extra_89, total_extra_89, volume_supr_91, total_supr_91, volume_plus_93, total_plus_93, total_volume, total_sales)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING ${FUEL_COLUMNS}`,
      [
        input.shiftId,
        input.userId,
        input.biodieselVolume,
        input.biodieselTotal,
        input.reg87Volume,
        input.reg87Total,
        input.extra89Volume,
        input.extra89Total,
        input.supr91Volume,
        input.supr91Total,
        input.plus93Volume,
        input.plus93Total,
        input.totalVolume,
        input.totalSales,
      ],
    );
    return toFuel(rows[0]);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === PG_FOREIGN_KEY_VIOLATION) throw httpError(404, 'Shift or user not found');
    if (code === PG_UNIQUE_VIOLATION) throw httpError(409, 'Already saved for this shift');
    throw error;
  }
};

/** Litres sold per grade on each business day between two dates (inclusive), summed over every shift of the day. */
export const getDispensedByDate = async ({
  from,
  to,
  siteId,
}: FuelVarianceFilter): Promise<DispensedByDate[]> => {
  const { rows } = await pool.query<DispensedByDateRow>(
    `SELECT to_char(s.business_date, 'YYYY-MM-DD') AS business_date,
            SUM(f.volume_reg_87) AS reg_87, SUM(f.volume_extra_89) AS extra_89,
            SUM(f.volume_supr_91) AS supr_91, SUM(f.volume_plus_93) AS plus_93,
            SUM(f.volume_biodiesel) AS diesel
     FROM fuel f
     JOIN shift s ON s.id = f.shift_id
     WHERE s.business_date BETWEEN $1::date AND $2::date AND s.site_id = $3
     GROUP BY s.business_date
     ORDER BY s.business_date`,
    [from, to, siteId],
  );
  return rows.map((row) => ({
    businessDate: row.business_date,
    dispensed: {
      reg87: row.reg_87,
      extra89: row.extra_89,
      supr91: row.supr_91,
      plus93: row.plus_93,
      diesel: row.diesel,
    },
  }));
};

/** The shifts of each business day between two dates (inclusive) that have no fuel record, open ones included. */
export const getShiftsMissingFuel = async ({
  from,
  to,
  siteId,
}: FuelVarianceFilter): Promise<MissingFuelByDate[]> => {
  const { rows } = await pool.query<MissingFuelRow>(
    `SELECT to_char(s.business_date, 'YYYY-MM-DD') AS business_date, s.slot_number, s.till_number,
            u.user_id AS cashier, s.end_time IS NULL AS open
     FROM shift s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN fuel f ON f.shift_id = s.id
     WHERE f.id IS NULL
       AND s.business_date BETWEEN $1::date AND $2::date AND s.site_id = $3
       AND s.till_number IS NOT NULL
     ORDER BY s.business_date, s.slot_number, s.till_number`,
    [from, to, siteId],
  );
  return rows.map((row) => ({
    businessDate: row.business_date,
    slotNumber: row.slot_number,
    tillNumber: row.till_number,
    cashier: row.cashier,
    open: row.open,
  }));
};

/** Litres sold per site and grade over the last `days` business days, and on how many of them sales were recorded. */
export const getRecentSalesBySite = async (days: number): Promise<SiteSales[]> => {
  const { rows } = await pool.query<SiteSalesRow>(
    `SELECT s.site_id, COUNT(DISTINCT s.business_date)::int AS days,
            SUM(f.volume_reg_87) AS reg_87, SUM(f.volume_extra_89) AS extra_89,
            SUM(f.volume_supr_91) AS supr_91, SUM(f.volume_plus_93) AS plus_93,
            SUM(f.volume_biodiesel) AS diesel
     FROM fuel f
     JOIN shift s ON s.id = f.shift_id
     WHERE s.business_date >= CURRENT_DATE - $1::int
     GROUP BY s.site_id`,
    [days],
  );
  return rows.map((row) => ({
    siteId: row.site_id,
    days: row.days,
    sold: {
      reg87: row.reg_87,
      extra89: row.extra_89,
      supr91: row.supr_91,
      plus93: row.plus_93,
      diesel: row.diesel,
    },
  }));
};
