import { pool } from '@/config/database';
import type { DipRequest, DipRequestRow } from '@/types/dispatch.types';

// A request is answered by any reading of that site taken since it was made, so it needs no status of its own.
const OPEN = `NOT EXISTS (
  SELECT 1 FROM fuel_dip d WHERE d.site_id = r.site_id AND d.dip_at >= r.requested_at
)`;

const toDipRequest = (row: DipRequestRow): DipRequest => ({
  id: row.id,
  siteId: row.site_id,
  siteName: row.site_name,
  requestedBy: row.requested_by,
  requestedAt: row.requested_at.toISOString(),
});

/** The unanswered requests, of one site or of all, one per site (the latest). */
export const listOpenDipRequests = async (siteId?: number): Promise<DipRequest[]> => {
  const { rows } = await pool.query<DipRequestRow>(
    `SELECT DISTINCT ON (r.site_id) r.id, r.site_id, s.name AS site_name, r.requested_by, r.requested_at
     FROM dip_request r
     JOIN site s ON s.id = r.site_id
     WHERE ${OPEN} AND ($1::int IS NULL OR r.site_id = $1)
     ORDER BY r.site_id, r.requested_at DESC`,
    [siteId ?? null],
  );
  return rows.map(toDipRequest);
};

/** Asks the given sites (every active one when none are named) for a dip; a site already asked is not asked again. */
export const createDipRequests = async (
  siteIds: number[] | undefined,
  by: string,
): Promise<DipRequest[]> => {
  await pool.query(
    `INSERT INTO dip_request (site_id, requested_by)
     SELECT s.id, $2 FROM site s
     WHERE s.active AND ($1::int[] IS NULL OR s.id = ANY($1))
       AND NOT EXISTS (SELECT 1 FROM dip_request r WHERE r.site_id = s.id AND ${OPEN})`,
    [siteIds ?? null, by],
  );
  const open = await listOpenDipRequests();
  return siteIds ? open.filter((r) => siteIds.includes(r.siteId)) : open;
};
