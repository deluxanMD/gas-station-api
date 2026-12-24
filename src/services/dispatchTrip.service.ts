import type { PoolClient } from 'pg';
import { PG_CHECK_VIOLATION } from '@/constants/database.constants';
import { TripStatus, TRIP_TRANSITIONS } from '@/constants/dispatch.constants';
import { pool } from '@/config/database';
import type { AdjustTripInput, CreateTripInput, DateRange } from '@/schemas/dispatch.schema';
import type {
  CommittedLitres,
  CommittedLitresRow,
  DriverHours,
  DriverHoursRow,
  Trip,
  TripCompartmentRow,
  TripLoad,
  TripRow,
} from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';

// Serialises planning, so two dispatchers cannot both fill the same room in a tank.
const PLANNING_LOCK_KEY = 41002;

// The latest correction of each compartment.
const LATEST_ADJUSTMENT = `LEFT JOIN LATERAL (
  SELECT delivered_litres, reason FROM dispatch_adjustment
  WHERE compartment_id = c.id ORDER BY id DESC LIMIT 1
) a ON TRUE`;

const SELECT_TRIP = `
  SELECT t.id, to_char(t.planned_date, 'YYYY-MM-DD') AS planned_date, t.origin,
         t.truck_id, tk.unit_number AS truck_unit, t.trailer_id, tl.unit_number AS trailer_unit,
         t.driver_id, d.name AS driver_name, d.phone AS driver_phone, d.email AS driver_email,
         t.status, t.started_at, t.ended_at
  FROM dispatch_trip t
  JOIN truck tk ON tk.id = t.truck_id
  JOIN trailer tl ON tl.id = t.trailer_id
  JOIN driver d ON d.id = t.driver_id`;

const toLoads = (rows: TripCompartmentRow[]): TripLoad[] => {
  const loads = new Map<number, TripLoad>();
  for (const row of rows) {
    const load = loads.get(row.sequence) ?? {
      sequence: row.sequence,
      terminal: row.terminal,
      compartments: [],
    };
    load.compartments.push({
      id: row.id,
      compartmentNumber: row.compartment_number,
      product: row.product,
      plannedLitres: row.litres,
      deliveredLitres: row.delivered_litres,
      adjustmentReason: row.reason,
      siteId: row.site_id,
      siteName: row.site_name,
    });
    loads.set(row.sequence, load);
  }
  return [...loads.values()];
};

const withLoads = async (trips: TripRow[]): Promise<Trip[]> => {
  if (trips.length === 0) return [];
  const { rows } = await pool.query<TripCompartmentRow>(
    `SELECT c.id, l.trip_id, l.sequence, l.terminal, c.compartment_number, c.product, c.litres,
            a.delivered_litres, a.reason, c.site_id, s.name AS site_name
     FROM dispatch_load l
     JOIN dispatch_load_compartment c ON c.load_id = l.id
     JOIN site s ON s.id = c.site_id
     ${LATEST_ADJUSTMENT}
     WHERE l.trip_id = ANY($1::int[])
     ORDER BY l.trip_id, l.sequence, c.compartment_number`,
    [trips.map((trip) => trip.id)],
  );
  return trips.map((trip) => ({
    id: trip.id,
    plannedDate: trip.planned_date,
    origin: trip.origin,
    truckId: trip.truck_id,
    truckUnit: trip.truck_unit,
    trailerId: trip.trailer_id,
    trailerUnit: trip.trailer_unit,
    driverId: trip.driver_id,
    driverName: trip.driver_name,
    driverPhone: trip.driver_phone,
    driverEmail: trip.driver_email,
    status: trip.status,
    startedAt: trip.started_at?.toISOString() ?? null,
    endedAt: trip.ended_at?.toISOString() ?? null,
    loads: toLoads(rows.filter((row) => row.trip_id === trip.id)),
  }));
};

export const getTrip = async (id: number): Promise<Trip> => {
  const { rows } = await pool.query<TripRow>(`${SELECT_TRIP} WHERE t.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Trip not found');
  return (await withLoads(rows))[0];
};

/** Trips planned between two dates (inclusive), newest first. */
export const listTrips = async ({ from, to }: DateRange): Promise<Trip[]> => {
  const { rows } = await pool.query<TripRow>(
    `${SELECT_TRIP} WHERE t.planned_date BETWEEN $1::date AND $2::date
     ORDER BY t.planned_date DESC, t.id DESC`,
    [from, to],
  );
  return withLoads(rows);
};

// The truck, trailer and driver must exist, be in use and be in rotation that day. Returns the compartment sizes.
const checkCrew = async (client: PoolClient, input: CreateTripInput): Promise<number[]> => {
  const { rows } = await client.query<{
    truck_ok: boolean | null;
    trailer_ok: boolean | null;
    driver_ok: boolean | null;
    truck_out: boolean;
    trailer_out: boolean;
    compartment_litres: number[] | null;
  }>(
    `SELECT
       (SELECT active FROM truck WHERE id = $1) AS truck_ok,
       (SELECT active FROM trailer WHERE id = $2) AS trailer_ok,
       (SELECT active FROM driver WHERE id = $3) AS driver_ok,
       EXISTS (SELECT 1 FROM equipment_outage WHERE equipment_type = 'TRUCK' AND equipment_id = $1
               AND from_date <= $4::date AND (to_date IS NULL OR to_date >= $4::date)) AS truck_out,
       EXISTS (SELECT 1 FROM equipment_outage WHERE equipment_type = 'TRAILER' AND equipment_id = $2
               AND from_date <= $4::date AND (to_date IS NULL OR to_date >= $4::date)) AS trailer_out,
       (SELECT compartment_litres FROM trailer WHERE id = $2) AS compartment_litres`,
    [input.truckId, input.trailerId, input.driverId, input.plannedDate],
  );
  const crew = rows[0];
  if (!crew.truck_ok) throw httpError(409, 'That truck is not available');
  if (!crew.trailer_ok) throw httpError(409, 'That trailer is not available');
  if (!crew.driver_ok) throw httpError(409, 'That driver is not available');
  if (crew.truck_out) throw httpError(409, 'The truck is out of rotation on that date');
  if (crew.trailer_out) throw httpError(409, 'The trailer is out of rotation on that date');
  return crew.compartment_litres ?? [];
};

const checkCapacity = (input: CreateTripInput, capacities: number[]): void => {
  for (const load of input.loads) {
    for (const c of load.compartments) {
      const capacity = capacities[c.compartmentNumber - 1];
      if (capacity === undefined) {
        throw httpError(400, `The trailer has no compartment ${c.compartmentNumber}`);
      }
      if (c.litres > capacity) {
        throw httpError(400, `Compartment ${c.compartmentNumber} holds ${capacity} litres at most`);
      }
    }
  }
};

/**
 * Saves a planned trip with its loads, all or nothing. `checkRoom` runs under the planning lock, so the room it sees
 * in each tank cannot be taken by another plan before this one is saved.
 */
export const createTrip = async (
  input: CreateTripInput,
  by: string,
  checkRoom: () => Promise<void>,
): Promise<Trip> => {
  const client = await pool.connect();
  let tripId: number;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [PLANNING_LOCK_KEY]);
    checkCapacity(input, await checkCrew(client, input));
    await checkRoom();

    const trip = await client.query<{ id: number }>(
      `INSERT INTO dispatch_trip (planned_date, origin, truck_id, trailer_id, driver_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [input.plannedDate, input.origin, input.truckId, input.trailerId, input.driverId, by],
    );
    tripId = trip.rows[0].id;
    for (const [index, load] of input.loads.entries()) {
      const saved = await client.query<{ id: number }>(
        'INSERT INTO dispatch_load (trip_id, sequence, terminal) VALUES ($1, $2, $3) RETURNING id',
        [tripId, index + 1, load.terminal],
      );
      for (const c of load.compartments) {
        await client.query(
          `INSERT INTO dispatch_load_compartment (load_id, compartment_number, product, litres, site_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [saved.rows[0].id, c.compartmentNumber, c.product, c.litres, c.siteId],
        );
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  return getTrip(tripId);
};

/** Starts, finishes or cancels a trip. `at` is when the driver really did it (default: now). */
export const setTripStatus = async (
  id: number,
  status: TripStatus,
  at: string | undefined,
  by: string,
): Promise<Trip> => {
  const allowedFrom = Object.values(TripStatus).filter((from) =>
    TRIP_TRANSITIONS[from].includes(status),
  );
  try {
    const { rowCount } = await pool.query(
      `UPDATE dispatch_trip SET status = $2::text,
              started_at = CASE WHEN $2::text = '${TripStatus.InProgress}' THEN COALESCE($3::timestamptz, NOW())
                                ELSE started_at END,
              ended_at = CASE WHEN $2::text = '${TripStatus.Completed}' THEN COALESCE($3::timestamptz, NOW())
                              ELSE ended_at END,
              updated_at = NOW(), updated_by = $4
       WHERE id = $1 AND status = ANY($5::text[])`,
      [id, status, at ?? null, by, allowedFrom],
    );
    if (!rowCount) {
      const trip = await getTrip(id);
      throw httpError(409, `A ${trip.status} trip cannot be changed to ${status}`);
    }
  } catch (error) {
    if ((error as { code?: string }).code === PG_CHECK_VIOLATION) {
      throw httpError(400, 'A trip cannot end before it started');
    }
    throw error;
  }
  return getTrip(id);
};

/** Records what was really delivered. The plan stays as it was; every correction is kept. */
export const adjustTrip = async (
  id: number,
  { reason, compartments }: AdjustTripInput,
  by: string,
): Promise<Trip> => {
  const trip = await getTrip(id);
  if (trip.status !== TripStatus.InProgress && trip.status !== TripStatus.Completed) {
    throw httpError(409, 'Only a started or completed trip can be adjusted');
  }
  const own = new Set(trip.loads.flatMap((load) => load.compartments.map((c) => c.id)));
  if (compartments.some((c) => !own.has(c.compartmentId))) {
    throw httpError(400, 'A compartment does not belong to this trip');
  }
  // One statement, so the correction is saved whole or not at all.
  await pool.query(
    `INSERT INTO dispatch_adjustment (compartment_id, delivered_litres, reason, created_by)
     SELECT compartment_id, delivered_litres, $3, $4
     FROM unnest($1::int[], $2::float8[]) AS u(compartment_id, delivered_litres)`,
    [
      compartments.map((c) => c.compartmentId),
      compartments.map((c) => c.deliveredLitres),
      reason,
      by,
    ],
  );
  return getTrip(id);
};

/** Time on the road per driver, from completed trips planned between two dates. */
export const getDriverHours = async ({ from, to }: DateRange): Promise<DriverHours[]> => {
  const { rows } = await pool.query<DriverHoursRow>(
    `SELECT t.driver_id, d.name AS driver_name, COUNT(*)::int AS trips,
            ROUND(SUM(EXTRACT(EPOCH FROM (t.ended_at - t.started_at)) / 60))::int AS minutes
     FROM dispatch_trip t
     JOIN driver d ON d.id = t.driver_id
     WHERE t.status = '${TripStatus.Completed}' AND t.planned_date BETWEEN $1::date AND $2::date
     GROUP BY t.driver_id, d.name
     ORDER BY d.name`,
    [from, to],
  );
  return rows.map((row) => ({
    driverId: row.driver_id,
    driverName: row.driver_name,
    trips: row.trips,
    minutes: row.minutes,
  }));
};

/** Fuel on open trips, and on trips finished in the last `days` days, per site and tank. */
export const getCommittedLitres = async (days: number): Promise<CommittedLitres[]> => {
  const { rows } = await pool.query<CommittedLitresRow>(
    `SELECT c.site_id, c.product, COALESCE(a.delivered_litres, c.litres) AS litres, t.ended_at
     FROM dispatch_trip t
     JOIN dispatch_load l ON l.trip_id = t.id
     JOIN dispatch_load_compartment c ON c.load_id = l.id
     ${LATEST_ADJUSTMENT}
     WHERE t.status IN ('${TripStatus.Planned}', '${TripStatus.InProgress}')
        OR (t.status = '${TripStatus.Completed}' AND t.ended_at >= NOW() - make_interval(days => $1))`,
    [days],
  );
  return rows.map((row) => ({
    siteId: row.site_id,
    product: row.product,
    litres: row.litres,
    endedAt: row.ended_at?.toISOString() ?? null,
  }));
};
