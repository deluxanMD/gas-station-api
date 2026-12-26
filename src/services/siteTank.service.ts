import type { PoolClient } from 'pg';
import { pool } from '@/config/database';
import type { SiteTankInput } from '@/schemas/dispatch.schema';
import type { SiteTank, SiteTankRow } from '@/types/dispatch.types';

const COLUMNS = 'site_id, tank_number, product, capacity_litres, safe_fill_litres, buffer_litres';

const toTank = (row: SiteTankRow): SiteTank => ({
  tankNumber: row.tank_number,
  product: row.product,
  capacityLitres: row.capacity_litres,
  safeFillLitres: row.safe_fill_litres,
  bufferLitres: row.buffer_litres,
});

/** Tanks by site id, in tank number order; every site's when no id is given. */
export const listSiteTanks = async (
  siteId?: number,
  db: Pick<PoolClient, 'query'> = pool,
): Promise<Map<number, SiteTank[]>> => {
  const { rows } = await db.query<SiteTankRow>(
    `SELECT ${COLUMNS} FROM site_tank WHERE $1::int IS NULL OR site_id = $1
     ORDER BY site_id, tank_number`,
    [siteId ?? null],
  );
  const bySite = new Map<number, SiteTank[]>();
  for (const row of rows) {
    bySite.set(row.site_id, [...(bySite.get(row.site_id) ?? []), toTank(row)]);
  }
  return bySite;
};

/** Makes the given list the site's tanks. Runs inside the caller's transaction. */
export const replaceSiteTanks = async (
  client: PoolClient,
  siteId: number,
  tanks: SiteTankInput[],
  by: string,
): Promise<void> => {
  await client.query('DELETE FROM site_tank WHERE site_id = $1', [siteId]);
  for (const tank of tanks) {
    await client.query(
      `INSERT INTO site_tank (${COLUMNS}, updated_by) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        siteId,
        tank.tankNumber,
        tank.product,
        tank.capacityLitres,
        tank.safeFillLitres,
        tank.bufferLitres,
        by,
      ],
    );
  }
};
