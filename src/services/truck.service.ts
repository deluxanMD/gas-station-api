import { PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { EquipmentType } from '@/constants/dispatch.constants';
import { pool } from '@/config/database';
import { deleteOutagesFor } from '@/services/equipmentOutage.service';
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

/** Only a truck no trip names can go; its outages go with it. Otherwise it is switched off instead. */
export const deleteTruck = async (id: number): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('DELETE FROM truck WHERE id = $1', [id]);
    if (!rowCount) throw httpError(404, 'Truck not found');
    await deleteOutagesFor(client, EquipmentType.Truck, id);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      throw httpError(
        409,
        'This truck is on a trip, so it cannot be deleted. Deactivate it instead.',
      );
    }
    throw error;
  } finally {
    client.release();
  }
};
