import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { UserRole } from '@/constants/role.constants';
import {
  adjustTripSchema,
  createDipRequestSchema,
  createOutageSchema,
  createTripSchema,
  dateRangeQuerySchema,
  driverSchema,
  endOutageSchema,
  idParamSchema,
  listDipRequestsQuerySchema,
  siteSchema,
  type SiteInput,
  trailerSchema,
  tripStatusSchema,
  truckSchema,
} from '@/schemas/dispatch.schema';
import { createDipRequests, listOpenDipRequests } from '@/services/dipRequest.service';
import {
  adjustTrip,
  createTrip,
  getDriverHours,
  listTrips,
  setTripStatus,
} from '@/services/dispatchTrip.service';
import { createDriver, listDrivers, updateDriver } from '@/services/driver.service';
import {
  createOutage,
  deleteOutage,
  endOutage,
  listOutages,
} from '@/services/equipmentOutage.service';
import { assertRoomFor, getForecasts } from '@/services/forecast.service';
import { createSite, listSites, updateSite } from '@/services/site.service';
import {
  createTrailer,
  deleteTrailer,
  listTrailers,
  updateTrailer,
} from '@/services/trailer.service';
import { createTruck, deleteTruck, listTrucks, updateTruck } from '@/services/truck.service';
import type { AuthenticatedUser } from '@/types/auth.types';
import { httpError } from '@/utils/httpError';
import { validationError } from '@/utils/validationError';

const parse = <T extends z.ZodTypeAny>(schema: T, value: unknown): z.output<T> => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw validationError(parsed.error);
  return parsed.data as z.output<T>;
};

// Every handler here answers the same way; `by` is the signed-in user, for the audit columns.
const handle =
  (
    status: number,
    run: (req: Request, by: string, res: Response) => Promise<unknown>,
  ): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = res.locals.user as AuthenticatedUser | undefined;
      const data = await run(req, user?.userId ?? '', res);
      res.status(status).json({ status: 'success', data, timestamp: new Date().toISOString() });
    } catch (error) {
      next(error);
    }
  };

const idOf = (req: Request): number => parse(idParamSchema, req.params).id;

export const forecasts = handle(200, () => getForecasts());

// Tanks are part of onboarding a site, which is the administrator's job.
const siteInput = (req: Request, res: Response): SiteInput => {
  const input = parse(siteSchema, req.body);
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (input.tanks && user?.userRole !== UserRole.Admin) {
    throw httpError(403, 'Only an administrator can set a site’s tanks');
  }
  return input;
};

export const sites = {
  list: handle(200, () => listSites()),
  create: handle(201, (req, by, res) => createSite(siteInput(req, res), by)),
  update: handle(200, (req, by, res) => updateSite(idOf(req), siteInput(req, res), by)),
};

export const drivers = {
  list: handle(200, () => listDrivers()),
  create: handle(201, (req, by) => createDriver(parse(driverSchema, req.body), by)),
  update: handle(200, (req, by) => updateDriver(idOf(req), parse(driverSchema, req.body), by)),
};

export const trucks = {
  list: handle(200, () => listTrucks()),
  create: handle(201, (req, by) => createTruck(parse(truckSchema, req.body), by)),
  update: handle(200, (req, by) => updateTruck(idOf(req), parse(truckSchema, req.body), by)),
  remove: handle(200, async (req) => {
    await deleteTruck(idOf(req));
    return null;
  }),
};

export const trailers = {
  list: handle(200, () => listTrailers()),
  create: handle(201, (req, by) => createTrailer(parse(trailerSchema, req.body), by)),
  update: handle(200, (req, by) => updateTrailer(idOf(req), parse(trailerSchema, req.body), by)),
  remove: handle(200, async (req) => {
    await deleteTrailer(idOf(req));
    return null;
  }),
};

export const outages = {
  list: handle(200, () => listOutages()),
  create: handle(201, (req, by) => createOutage(parse(createOutageSchema, req.body), by)),
  end: handle(200, (req, by) => endOutage(idOf(req), parse(endOutageSchema, req.body).toDate, by)),
  remove: handle(200, async (req) => {
    await deleteOutage(idOf(req));
    return null;
  }),
};

export const trips = {
  list: handle(200, (req) => listTrips(parse(dateRangeQuerySchema, req.query))),
  driverHours: handle(200, (req) => getDriverHours(parse(dateRangeQuerySchema, req.query))),
  create: handle(201, (req, by) => {
    const input = parse(createTripSchema, req.body);
    return createTrip(input, by, () => assertRoomFor(input));
  }),
  setStatus: handle(200, (req, by) => {
    const { status, at } = parse(tripStatusSchema, req.body);
    return setTripStatus(idOf(req), status, at, by);
  }),
  adjust: handle(201, (req, by) => adjustTrip(idOf(req), parse(adjustTripSchema, req.body), by)),
};

export const dipRequests = {
  list: handle(200, (req) =>
    listOpenDipRequests(parse(listDipRequestsQuerySchema, req.query).siteId),
  ),
  create: handle(201, (req, by) =>
    createDipRequests(parse(createDipRequestSchema, req.body).siteIds, by),
  ),
};
