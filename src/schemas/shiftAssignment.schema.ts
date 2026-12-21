import { z } from 'zod';
import { env } from '@/config/env';
import { SHIFT_SLOT_COUNT } from '@/constants/shift.constants';
import { businessDate } from '@/schemas/businessDate.schema';

export const listAssignmentsQuerySchema = z
  .object({
    from: businessDate,
    // The same day as `from` when absent.
    to: businessDate.optional(),
  })
  .transform(({ from, to }) => ({ from, to: to ?? from }));

export const assignTillSlotSchema = z.object({
  date: businessDate,
  slotNumber: z.number().int().min(1).max(SHIFT_SLOT_COUNT),
  tillNumber: z.number().int().min(1).max(env.SHIFT_TILL_COUNT),
  // The cashier who works that till in that slot; null leaves it with nobody.
  userId: z.number().int().positive().nullable(),
});

// A cashier taking the till they sit at for the slot they are in; who is taking it is the signed-in cashier.
export const claimTillSlotSchema = assignTillSlotSchema.omit({ userId: true });
