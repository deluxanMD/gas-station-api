import { z } from 'zod';
import { clientTimestamp } from '@/schemas/clientTime.schema';
import { FuelType } from '@/constants/fuel.constants';

// Volumes are litres and totals are dollars, both to two decimals.
const amount = z.number().finite().nonnegative().default(0);

// Compared in hundredths so floating point noise cannot fail a correct total.
const toHundredths = (value: number): number => Math.round(value * 100);

export const createFuelSchema = z
  .object({
    shiftId: z.number().int().positive(),
    recordedAt: clientTimestamp.optional(),
    userId: z.number().int().positive(),
    biodieselVolume: amount,
    biodieselTotal: amount,
    reg87Volume: amount,
    reg87Total: amount,
    extra89Volume: amount,
    extra89Total: amount,
    supr91Volume: amount,
    supr91Total: amount,
    plus93Volume: amount,
    plus93Total: amount,
    totalVolume: amount,
    totalSales: amount,
  })
  .superRefine((input, ctx) => {
    const gradeVolumes: Record<FuelType, number> = {
      [FuelType.Biodiesel]: input.biodieselVolume,
      [FuelType.Reg87]: input.reg87Volume,
      [FuelType.Extra89]: input.extra89Volume,
      [FuelType.Supr91]: input.supr91Volume,
      [FuelType.Plus93]: input.plus93Volume,
    };
    const volumeSum = Object.values(gradeVolumes).reduce((total, v) => total + toHundredths(v), 0);
    if (volumeSum !== toHundredths(input.totalVolume)) {
      ctx.addIssue({
        code: 'custom',
        path: ['totalVolume'],
        message: 'Total volume must equal the sum of the grade volumes',
      });
    }

    const gradeTotals: Record<FuelType, number> = {
      [FuelType.Biodiesel]: input.biodieselTotal,
      [FuelType.Reg87]: input.reg87Total,
      [FuelType.Extra89]: input.extra89Total,
      [FuelType.Supr91]: input.supr91Total,
      [FuelType.Plus93]: input.plus93Total,
    };
    const salesSum = Object.values(gradeTotals).reduce((total, v) => total + toHundredths(v), 0);
    if (salesSum !== toHundredths(input.totalSales)) {
      ctx.addIssue({
        code: 'custom',
        path: ['totalSales'],
        message: 'Total sales must equal the sum of the grade totals',
      });
    }
  });

export type CreateFuelInput = z.infer<typeof createFuelSchema>;
