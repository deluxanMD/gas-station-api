import { pool } from '@/config/database';
import type { DriverInput } from '@/schemas/dispatch.schema';
import type { Driver, DriverRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = 'id, name, phone, email, active';

export const listDrivers = async (): Promise<Driver[]> => {
  const { rows } = await pool.query<DriverRow>(`SELECT ${COLUMNS} FROM driver ORDER BY name`);
  return rows;
};

export const createDriver = async (input: DriverInput, by: string): Promise<Driver> => {
  const { rows } = await pool.query<DriverRow>(
    `INSERT INTO driver (name, phone, email, active, updated_by) VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLUMNS}`,
    [input.name, input.phone, input.email, input.active, by],
  );
  return rows[0];
};

export const updateDriver = async (id: number, input: DriverInput, by: string): Promise<Driver> => {
  const { rows } = await pool.query<DriverRow>(
    `UPDATE driver SET name = $2, phone = $3, email = $4, active = $5, updated_at = NOW(), updated_by = $6
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, input.name, input.phone, input.email, input.active, by],
  );
  if (!rows[0]) throw httpError(404, 'Driver not found');
  return rows[0];
};
