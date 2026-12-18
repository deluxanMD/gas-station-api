import { z } from 'zod';

/** A calendar date, YYYY-MM-DD: the business day a record belongs to (not always the date it was typed in). */
export const businessDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  // Date.parse is lenient (2026-02-31 becomes March 3), so the date must survive a round trip unchanged.
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  }, 'Invalid date');
