import { z } from 'zod';
import { SHIFT_SLOT_COUNT } from '@/constants/shift.constants';
import { businessDate } from '@/schemas/businessDate.schema';

export const approveShiftSchema = z.object({
  businessDate,
  slotNumber: z.number().int().min(1).max(SHIFT_SLOT_COUNT),
  userId: z.number().int().positive(),
});

export const listApprovalsQuerySchema = z
  .object({
    from: businessDate,
    // The same day as `from` when absent.
    to: businessDate.optional(),
  })
  .transform(({ from, to }) => ({ from, to: to ?? from }));

export type ApproveShiftBody = z.infer<typeof approveShiftSchema>;
