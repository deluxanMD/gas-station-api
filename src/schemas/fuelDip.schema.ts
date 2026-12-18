import { z } from 'zod';
import { businessDate } from '@/schemas/businessDate.schema';

// Volumes are litres to two decimals.
const volume = z.number().finite().nonnegative().default(0);

export const createFuelDipSchema = z.object({
  businessDate,
  userId: z.number().int().positive(),
  dipAt: z.string().datetime({ offset: true }),
  regularTcVolume: volume,
  regularUllage90: volume,
  premiumTcVolume: volume,
  premiumUllage90: volume,
  dieselTcVolume: volume,
  dieselUllage90: volume,
});

export type CreateFuelDipInput = z.infer<typeof createFuelDipSchema>;
