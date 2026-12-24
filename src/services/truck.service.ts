import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { TruckInput } from '@/schemas/dispatch.schema';
import type { Truck, TruckRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = 'id, unit_number, plate, active';

const toTruck = (row: TruckRow): Truck => ({
  id: row.id,
  unitNumber: row.unit_number,
  plate: row.plate,
  active: row.active,
});

const duplicate = (error: unknown): unknown =>
  (error as { code?: string }).code === PG_UNIQUE_VIOLATION
    ? httpError(409, 'A truck with this unit number already exists')
    : error;

export const listTrucks = async (): Promise<Truck[]> => {
  const { rows } = await pool.query<TruckRow>(`SELECT ${COLUMNS} FROM truck ORDER BY unit_number`);
  return rows.map(toTruck);
};

export const createTruck = async (input: TruckInput, by: string): Promise<Truck> => {
  try {
    const { rows } = await pool.query<TruckRow>(
      `INSERT INTO truck (unit_number, plate, active, updated_by) VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [input.unitNumber, input.plate, input.active, by],
    );
    return toTruck(rows[0]);
  } catch (error) {
    throw duplicate(error);
  }
};

export const updateTruck = async (id: number, input: TruckInput, by: string): Promise<Truck> => {
  try {
    const { rows } = await pool.query<TruckRow>(
      `UPDATE truck SET unit_number = $2, plate = $3, active = $4, updated_at = NOW(), updated_by = $5
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, input.unitNumber, input.plate, input.active, by],
    );
    if (!rows[0]) throw httpError(404, 'Truck not found');
    return toTruck(rows[0]);
  } catch (error) {
    throw duplicate(error);
  }
};
