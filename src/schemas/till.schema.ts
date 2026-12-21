import { z } from 'zod';

export const registerTillSchema = z.object({
  // Made by the computer once and kept, so asking again returns the same till.
  deviceId: z.string().uuid(),
});
