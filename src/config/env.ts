import { config } from 'dotenv';
import path from 'path';
import { z } from 'zod';

const NODE_ENV = process.env.NODE_ENV ?? 'development';

// Load environment-specific file first, then generic .env as fallback
config({ path: path.resolve(process.cwd(), `.env.${NODE_ENV}`), override: false });
config({ path: path.resolve(process.cwd(), '.env'), override: false });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_VERSION: z.string().default('v1'),
  CORS_ORIGIN: z.string().default('*'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().positive().default(100),
  DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('7d'),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().positive().default(30),
  // How many tills the shop has; a shift is worked on one of them.
  SHIFT_TILL_COUNT: z.coerce.number().int().min(1).max(20).default(4),
  // Where the shop is: the business date of a shift is the calendar date there, unless the device names one.
  SHOP_TIME_ZONE: z.string().default('America/Toronto'),
  // Only read by `npm run seed:admin`, which refuses to run in production.
  DEMO_ADMIN_USER_ID: z.string().min(3).max(50).default('admin'),
  DEMO_ADMIN_PASSWORD: z.string().min(6).max(128).optional(),
  // Only read by `npm run create:admin`; pass them on the command line rather than keeping them in a file.
  FIRST_ADMIN_USER_ID: z.string().trim().min(3).max(50).optional(),
  FIRST_ADMIN_PASSWORD: z.string().min(6).max(128).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    '❌ Invalid environment variables:',
    JSON.stringify(parsed.error.flatten().fieldErrors, null, 2),
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
