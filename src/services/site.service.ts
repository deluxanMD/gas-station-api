import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { SiteInput } from '@/schemas/dispatch.schema';
import type { Site, SiteRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = 'id, name, address, active';

const duplicate = (error: unknown): unknown =>
  (error as { code?: string }).code === PG_UNIQUE_VIOLATION
    ? httpError(409, 'A site with this name already exists')
    : error;

export const listSites = async (): Promise<Site[]> => {
  const { rows } = await pool.query<SiteRow>(`SELECT ${COLUMNS} FROM site ORDER BY name`);
  return rows;
};

export const createSite = async (input: SiteInput, by: string): Promise<Site> => {
  try {
    const { rows } = await pool.query<SiteRow>(
      `INSERT INTO site (name, address, active, updated_by) VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [input.name, input.address, input.active, by],
    );
    return rows[0];
  } catch (error) {
    throw duplicate(error);
  }
};

export const updateSite = async (id: number, input: SiteInput, by: string): Promise<Site> => {
  try {
    const { rows } = await pool.query<SiteRow>(
      `UPDATE site SET name = $2, address = $3, active = $4, updated_at = NOW(), updated_by = $5
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, input.name, input.address, input.active, by],
    );
    if (!rows[0]) throw httpError(404, 'Site not found');
    return rows[0];
  } catch (error) {
    throw duplicate(error);
  }
};
