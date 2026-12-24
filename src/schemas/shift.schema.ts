import { env } from '@/config/env';
import { UserRole } from '@/constants/role.constants';
import { z } from 'zod';
import { siteId } from '@/schemas/siteId.schema';
import { businessDate } from '@/schemas/businessDate.schema';
import { clientTimestamp } from '@/schemas/clientTime.schema';

export const createShiftSchema = z.object({
  userId: z.number().int().positive(),
  // The till the computer is. The till it is reviewed under is assigned afterwards.
  tillNumber: z.number().int().min(1).max(env.SHIFT_TILL_COUNT),
  clientId: z.string().uuid().optional(),
  siteId,
  startTime: clientTimestamp.optional(),
  // The device's own business date; the shop's calendar date at startTime when absent.
  businessDate: businessDate.optional(),
});

export const closeShiftBodySchema = z.object({
  endTime: clientTimestamp.optional(),
});

// The till a submitted shift is given on review; null takes it off.
export const assignShiftTillSchema = z.object({
  tillNumber: z.number().int().min(1).max(env.SHIFT_TILL_COUNT).nullable(),
});

export const shiftClientIdSchema = z.string().uuid();

export const shiftIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const currentShiftQuerySchema = z.object({
  userId: z.coerce.number().int().positive(),
});

export const listShiftsQuerySchema = z.object({
  date: businessDate.optional(),
  role: z.nativeEnum(UserRole).optional(),
});

export const consolidatedShiftsSchema = z.object({
  shiftIds: z
    .array(z.number().int().positive())
    .min(1)
    .max(100)
    // Repeated ids would otherwise be summed twice.
    .transform((ids) => [...new Set(ids)]),
});
