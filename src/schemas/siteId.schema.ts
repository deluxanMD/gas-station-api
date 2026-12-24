import { z } from 'zod';
import { DEFAULT_SITE_ID } from '@/constants/dispatch.constants';

/** The site a record belongs to; the first site when a device has not been told which it is in. */
export const siteId = z.number().int().positive().default(DEFAULT_SITE_ID);
