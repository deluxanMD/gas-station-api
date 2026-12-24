import { z } from 'zod';
import { businessDate } from '@/schemas/businessDate.schema';

export const approveShiftSchema = z.object({
  shiftId: z.number().int().positive(),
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
