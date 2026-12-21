import { PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { CreateFuelDipInput } from '@/schemas/fuelDip.schema';
import type { FuelDip, FuelDipRow } from '@/types/fuelDip.types';
import type { DipByDate, FuelDipVolumesRow, FuelVarianceFilter } from '@/types/fuelVariance.types';
import { httpError } from '@/utils/httpError';

const FUEL_DIP_COLUMNS = `id, to_char(business_date, 'YYYY-MM-DD') AS business_date, user_id, dip_at,
  tc_volume_regular, ullage_90_regular, tc_volume_premium, ullage_90_premium, tc_volume_diesel, ullage_90_diesel`;

const toFuelDip = (row: FuelDipRow): FuelDip => ({
  id: row.id,
  businessDate: row.business_date,
  userId: row.user_id,
  dipAt: row.dip_at.toISOString(),
  regularTcVolume: row.tc_volume_regular,
  regularUllage90: row.ullage_90_regular,
  premiumTcVolume: row.tc_volume_premium,
  premiumUllage90: row.ullage_90_premium,
  dieselTcVolume: row.tc_volume_diesel,
  dieselUllage90: row.ullage_90_diesel,
});

export const createFuelDip = async (input: CreateFuelDipInput): Promise<FuelDip> => {
  try {
    const { rows } = await pool.query<FuelDipRow>(
      `INSERT INTO fuel_dip
         (business_date, user_id, dip_at,
          tc_volume_regular, ullage_90_regular, tc_volume_premium, ullage_90_premium, tc_volume_diesel, ullage_90_diesel)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${FUEL_DIP_COLUMNS}`,
      [
        input.businessDate,
        input.userId,
        input.dipAt,
        input.regularTcVolume,
        input.regularUllage90,
        input.premiumTcVolume,
        input.premiumUllage90,
        input.dieselTcVolume,
        input.dieselUllage90,
      ],
    );
    return toFuelDip(rows[0]);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === PG_FOREIGN_KEY_VIOLATION) throw httpError(404, 'User not found');
    if (code === PG_UNIQUE_VIOLATION) throw httpError(409, 'Already saved for this day');
    throw error;
  }
};

/** The tank volumes (TC) dipped on each business day between two dates (inclusive); days without a dip are absent. */
export const getDipsByDate = async ({ from, to }: FuelVarianceFilter): Promise<DipByDate[]> => {
  const { rows } = await pool.query<FuelDipVolumesRow>(
    `SELECT to_char(business_date, 'YYYY-MM-DD') AS business_date,
            tc_volume_regular, tc_volume_premium, tc_volume_diesel
     FROM fuel_dip
     WHERE business_date BETWEEN $1::date AND $2::date
     ORDER BY business_date`,
    [from, to],
  );
  return rows.map((row) => ({
    businessDate: row.business_date,
    dip: {
      regular: row.tc_volume_regular,
      premium: row.tc_volume_premium,
      diesel: row.tc_volume_diesel,
    },
  }));
};
