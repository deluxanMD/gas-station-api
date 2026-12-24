import { z } from 'zod';
import { DEFAULT_SITE_ID } from '@/constants/dispatch.constants';
import { FUEL_VARIANCE_MAX_DAYS } from '@/constants/fuel.constants';
import { businessDate } from '@/schemas/businessDate.schema';

const DAY_MS = 24 * 60 * 60 * 1000;

export const fuelVarianceQuerySchema = z
  .object({
    from: businessDate,
    // The same day as `from` when absent.
    to: businessDate.optional(),
    siteId: z.coerce.number().int().positive().default(DEFAULT_SITE_ID),
  })
  .transform(({ from, to, siteId }) => ({ from, to: to ?? from, siteId }))
  .refine(({ from, to }) => from <= to, { message: '`to` must not be before `from`', path: ['to'] })
  .refine(
    ({ from, to }) =>
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS <
      FUEL_VARIANCE_MAX_DAYS,
    { message: `At most ${FUEL_VARIANCE_MAX_DAYS} days at a time`, path: ['to'] },
  );
