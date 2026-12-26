import { z } from 'zod';
import {
  EquipmentType,
  FuelProduct,
  MAX_COMPARTMENTS,
  MAX_LOADS_PER_TRIP,
  MAX_TANK_LITRES,
  MAX_TANKS_PER_SITE,
  SAFE_FILL_SHARE,
  TRIP_LIST_MAX_DAYS,
  TripStatus,
} from '@/constants/dispatch.constants';
import { businessDate } from '@/schemas/businessDate.schema';

const DAY_MS = 24 * 60 * 60 * 1000;

const id = z.number().int().positive();
const text = (max: number): z.ZodString => z.string().trim().min(1).max(max);
// An empty box on a form means the value is not known.
const optionalText = (max: number): z.ZodType<string | null, z.ZodTypeDef, unknown> =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value === '' ? null : (value ?? null)));

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

const tankLitres = z.number().int().positive().max(MAX_TANK_LITRES);

const siteTankSchema = z
  .object({
    tankNumber: z.number().int().min(1).max(99),
    product: z.nativeEnum(FuelProduct),
    capacityLitres: tankLitres,
    safeFillLitres: tankLitres.optional(),
    bufferLitres: z.number().int().nonnegative(),
  })
  .transform((tank) => ({
    ...tank,
    safeFillLitres: tank.safeFillLitres ?? Math.floor(tank.capacityLitres * SAFE_FILL_SHARE),
  }))
  .refine((tank) => tank.safeFillLitres <= tank.capacityLitres, {
    message: 'Safe fill cannot be more than the capacity',
    path: ['safeFillLitres'],
  })
  .refine((tank) => tank.bufferLitres < tank.safeFillLitres, {
    message: 'Buffer must be less than the safe fill',
    path: ['bufferLitres'],
  });

export const siteSchema = z.object({
  name: text(100),
  address: optionalText(200),
  active: z.boolean().default(true),
  // Absent leaves the tanks as they are; given, it is the whole list.
  tanks: z
    .array(siteTankSchema)
    .min(1)
    .max(MAX_TANKS_PER_SITE)
    .refine(
      (tanks) => new Set(tanks.map((t) => t.tankNumber)).size === tanks.length,
      'Each tank needs its own number',
    )
    .optional(),
});

export const driverSchema = z.object({
  name: text(100),
  phone: optionalText(30),
  email: z
    .union([z.string().trim().email().max(100), z.literal('')])
    .nullish()
    .transform((value) => (value === '' ? null : (value ?? null))),
  active: z.boolean().default(true),
});

export const truckSchema = z.object({
  unitNumber: text(30),
  plate: optionalText(20),
  active: z.boolean().default(true),
});

export const trailerSchema = truckSchema.extend({
  compartmentLitres: z.array(z.number().int().positive().max(100_000)).min(1).max(MAX_COMPARTMENTS),
});

export const createOutageSchema = z
  .object({
    equipmentType: z.nativeEnum(EquipmentType),
    equipmentId: id,
    fromDate: businessDate,
    toDate: businessDate.nullish().transform((value) => value ?? null),
    reason: optionalText(200),
  })
  .refine(({ fromDate, toDate }) => toDate === null || fromDate <= toDate, {
    message: '`toDate` must not be before `fromDate`',
    path: ['toDate'],
  });

export const endOutageSchema = z.object({ toDate: businessDate });

const compartment = z.object({
  compartmentNumber: z.number().int().min(1).max(MAX_COMPARTMENTS),
  product: z.nativeEnum(FuelProduct),
  litres: z.number().finite().positive(),
  siteId: id,
});

export const createTripSchema = z.object({
  plannedDate: businessDate,
  origin: text(200),
  truckId: id,
  trailerId: id,
  driverId: id,
  loads: z
    .array(
      z.object({
        terminal: text(200),
        compartments: z
          .array(compartment)
          .min(1)
          .max(MAX_COMPARTMENTS)
          .refine(
            (items) => new Set(items.map((c) => c.compartmentNumber)).size === items.length,
            'A compartment can be filled once per load',
          ),
      }),
    )
    .min(1)
    .max(MAX_LOADS_PER_TRIP),
});

export const tripStatusSchema = z.object({
  status: z.nativeEnum(TripStatus),
  // When the driver really started or finished; now when absent.
  at: z.string().datetime({ offset: true }).optional(),
});

export const adjustTripSchema = z.object({
  reason: text(200),
  compartments: z
    .array(z.object({ compartmentId: id, deliveredLitres: z.number().finite().nonnegative() }))
    .min(1)
    .max(MAX_COMPARTMENTS * MAX_LOADS_PER_TRIP),
});

export const dateRangeQuerySchema = z
  .object({ from: businessDate, to: businessDate })
  .refine(({ from, to }) => from <= to, { message: '`to` must not be before `from`', path: ['to'] })
  .refine(
    ({ from, to }) =>
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS <
      TRIP_LIST_MAX_DAYS,
    { message: `At most ${TRIP_LIST_MAX_DAYS} days at a time`, path: ['to'] },
  );

export const createDipRequestSchema = z.object({
  // Every active site when absent.
  siteIds: z.array(id).min(1).max(200).optional(),
});

export const listDipRequestsQuerySchema = z.object({
  siteId: z.coerce.number().int().positive().optional(),
});

export type SiteInput = z.infer<typeof siteSchema>;
export type SiteTankInput = NonNullable<SiteInput['tanks']>[number];
export type DriverInput = z.infer<typeof driverSchema>;
export type TruckInput = z.infer<typeof truckSchema>;
export type TrailerInput = z.infer<typeof trailerSchema>;
export type CreateOutageInput = z.infer<typeof createOutageSchema>;
export type CreateTripInput = z.infer<typeof createTripSchema>;
export type AdjustTripInput = z.infer<typeof adjustTripSchema>;
export type DateRange = z.infer<typeof dateRangeQuerySchema>;
