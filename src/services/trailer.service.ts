import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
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
