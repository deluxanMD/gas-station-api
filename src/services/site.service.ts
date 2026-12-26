import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import type { PoolClient } from 'pg';
import type { SiteInput } from '@/schemas/dispatch.schema';
import { listSiteTanks, replaceSiteTanks } from '@/services/siteTank.service';
import type { Site, SiteRow } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

const COLUMNS = 'id, name, address, active';

const duplicate = (error: unknown): unknown =>
  (error as { code?: string }).code === PG_UNIQUE_VIOLATION
    ? httpError(409, 'A site with this name already exists')
    : error;

export const listSites = async (): Promise<Site[]> => {
  const [{ rows }, tanks] = await Promise.all([
    pool.query<SiteRow>(`SELECT ${COLUMNS} FROM site ORDER BY name`),
    listSiteTanks(),
  ]);
  return rows.map((row) => ({ ...row, tanks: tanks.get(row.id) ?? [] }));
};

// A site and its tanks are saved together or not at all.
const saveSite = async (
  input: SiteInput,
  by: string,
  write: (client: PoolClient) => Promise<SiteRow>,
): Promise<Site> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const row = await write(client);
    if (input.tanks) await replaceSiteTanks(client, row.id, input.tanks, by);
    const tanks = await listSiteTanks(row.id, client);
    await client.query('COMMIT');
    return { ...row, tanks: tanks.get(row.id) ?? [] };
  } catch (error) {
    await client.query('ROLLBACK');
    throw duplicate(error);
  } finally {
    client.release();
  }
};

export const createSite = (input: SiteInput, by: string): Promise<Site> =>
  saveSite(input, by, async (client) => {
    const { rows } = await client.query<SiteRow>(
      `INSERT INTO site (name, address, active, updated_by) VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [input.name, input.address, input.active, by],
    );
    return rows[0];
  });

export const updateSite = (id: number, input: SiteInput, by: string): Promise<Site> =>
  saveSite(input, by, async (client) => {
    const { rows } = await client.query<SiteRow>(
      `UPDATE site SET name = $2, address = $3, active = $4, updated_at = NOW(), updated_by = $5
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, input.name, input.address, input.active, by],
    );
    if (!rows[0]) throw httpError(404, 'Site not found');
    return rows[0];
  });
