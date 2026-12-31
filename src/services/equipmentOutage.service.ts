import type { PoolClient } from 'pg';
import { PG_CHECK_VIOLATION } from '@/constants/database.constants';
import { EquipmentType } from '@/constants/dispatch.constants';
import { pool } from '@/config/database';
import type { CreateOutageInput } from '@/schemas/dispatch.schema';
import type { EquipmentOutage, EquipmentOutageRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = `id, equipment_type, equipment_id, to_char(from_date, 'YYYY-MM-DD') AS from_date,
  to_char(to_date, 'YYYY-MM-DD') AS to_date, reason`;

const toOutage = (row: EquipmentOutageRow): EquipmentOutage => ({
  id: row.id,
  equipmentType: row.equipment_type,
  equipmentId: row.equipment_id,
  fromDate: row.from_date,
  toDate: row.to_date,
  reason: row.reason,
});

/** Outages that have not ended before today, soonest first. */
export const listOutages = async (): Promise<EquipmentOutage[]> => {
  const { rows } = await pool.query<EquipmentOutageRow>(
    `SELECT ${COLUMNS} FROM equipment_outage
     WHERE equipment_outage.to_date IS NULL OR equipment_outage.to_date >= CURRENT_DATE - 1
     ORDER BY equipment_outage.from_date, id`,
  );
  return rows.map(toOutage);
};

export const createOutage = async (
  input: CreateOutageInput,
  by: string,
): Promise<EquipmentOutage> => {
  // equipment_type picks the table, from a fixed pair: it is never user text.
  const table = input.equipmentType === EquipmentType.Truck ? 'truck' : 'trailer';
  const { rows } = await pool.query<EquipmentOutageRow>(
    `INSERT INTO equipment_outage (equipment_type, equipment_id, from_date, to_date, reason, updated_by)
     SELECT $1, id, $3, $4, $5, $6 FROM ${table} WHERE id = $2
     RETURNING ${COLUMNS}`,
    [input.equipmentType, input.equipmentId, input.fromDate, input.toDate, input.reason, by],
  );
  if (!rows[0]) throw httpError(404, 'Equipment not found');
  return toOutage(rows[0]);
};

/** Puts equipment back in rotation by giving its outage a last day. */
export const endOutage = async (
  id: number,
  toDate: string,
  by: string,
): Promise<EquipmentOutage> => {
  try {
    const { rows } = await pool.query<EquipmentOutageRow>(
      `UPDATE equipment_outage SET to_date = $2, updated_at = NOW(), updated_by = $3
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, toDate, by],
    );
    if (!rows[0]) throw httpError(404, 'Outage not found');
    return toOutage(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === PG_CHECK_VIOLATION) {
      throw httpError(400, 'The last day cannot be before the first');
    }
    throw error;
  }
};

/** Drops the outages of a truck or trailer that is being deleted, in the caller's transaction. */
export const deleteOutagesFor = async (
  client: PoolClient,
  type: EquipmentType,
  equipmentId: number,
): Promise<void> => {
  await client.query(
    'DELETE FROM equipment_outage WHERE equipment_type = $1 AND equipment_id = $2',
    [type, equipmentId],
  );
};

/** Removes an outage that has not started before today: entered by mistake, or called off. */
export const deleteOutage = async (id: number): Promise<void> => {
  const { rowCount } = await pool.query(
    'DELETE FROM equipment_outage WHERE id = $1 AND from_date >= CURRENT_DATE',
    [id],
  );
  if (!rowCount) throw httpError(409, 'Only an outage that has not started can be removed');
};
