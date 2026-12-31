import { PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { EquipmentType } from '@/constants/dispatch.constants';
import { pool } from '@/config/database';
import { deleteOutagesFor } from '@/services/equipmentOutage.service';
import type { TrailerInput } from '@/schemas/dispatch.schema';
import type { Trailer, TrailerRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = 'id, unit_number, plate, compartment_litres, active';

const toTrailer = (row: TrailerRow): Trailer => ({
  id: row.id,
  unitNumber: row.unit_number,
  plate: row.plate,
  compartmentLitres: row.compartment_litres,
  active: row.active,
});

const duplicate = (error: unknown): unknown =>
  (error as { code?: string }).code === PG_UNIQUE_VIOLATION
    ? httpError(409, 'A trailer with this unit number already exists')
    : error;

export const listTrailers = async (): Promise<Trailer[]> => {
  const { rows } = await pool.query<TrailerRow>(
    `SELECT ${COLUMNS} FROM trailer ORDER BY unit_number`,
  );
  return rows.map(toTrailer);
};

export const createTrailer = async (input: TrailerInput, by: string): Promise<Trailer> => {
  try {
    const { rows } = await pool.query<TrailerRow>(
      `INSERT INTO trailer (unit_number, plate, compartment_litres, active, updated_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
      [input.unitNumber, input.plate, input.compartmentLitres, input.active, by],
    );
    return toTrailer(rows[0]);
  } catch (error) {
    throw duplicate(error);
  }
};

export const updateTrailer = async (
  id: number,
  input: TrailerInput,
  by: string,
): Promise<Trailer> => {
  try {
    const { rows } = await pool.query<TrailerRow>(
      `UPDATE trailer SET unit_number = $2, plate = $3, compartment_litres = $4, active = $5,
              updated_at = NOW(), updated_by = $6
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, input.unitNumber, input.plate, input.compartmentLitres, input.active, by],
    );
    if (!rows[0]) throw httpError(404, 'Trailer not found');
    return toTrailer(rows[0]);
  } catch (error) {
    throw duplicate(error);
  }
};

/** Only a trailer no trip names can go; its outages go with it. Otherwise it is switched off instead. */
export const deleteTrailer = async (id: number): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('DELETE FROM trailer WHERE id = $1', [id]);
    if (!rowCount) throw httpError(404, 'Trailer not found');
    await deleteOutagesFor(client, EquipmentType.Trailer, id);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      throw httpError(
        409,
        'This trailer is on a trip, so it cannot be deleted. Deactivate it instead.',
      );
    }
    throw error;
  } finally {
    client.release();
  }
};
