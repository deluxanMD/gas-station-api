import { env } from '@/config/env';
import { UserRole } from '@/constants/role.constants';
import { SHIFT_SLOT_COUNT } from '@/constants/shift.constants';
import { z } from 'zod';
import { businessDate } from '@/schemas/businessDate.schema';
import { clientTimestamp } from '@/schemas/clientTime.schema';

export const createShiftSchema = z.object({
  userId: z.number().int().positive(),
  // Which of the shop's tills the cashier works, and which of the day's three slots.
  tillNumber: z.number().int().min(1).max(env.SHIFT_TILL_COUNT),
  slotNumber: z.number().int().min(1).max(SHIFT_SLOT_COUNT),
  clientId: z.string().uuid().optional(),
  startTime: clientTimestamp.optional(),
  // The device's own business date; the shop's calendar date at startTime when absent.
  businessDate: businessDate.optional(),
});

export const closeShiftBodySchema = z.object({
  endTime: clientTimestamp.optional(),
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
