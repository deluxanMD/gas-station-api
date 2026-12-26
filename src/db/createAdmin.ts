import { env } from '@/config/env';
import { connectDatabase, disconnectDatabase } from '@/config/database';
import { createFirstAdmin } from '@/services/auth.service';
import { logger } from '@/utils/logger';

// Creates the first administrator, in any environment. Unlike the demo seed, the credentials are chosen by whoever runs it.
const createAdmin = async (): Promise<void> => {
  const { DATABASE_URL, FIRST_ADMIN_USER_ID: userId, FIRST_ADMIN_PASSWORD: password } = env;
  if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!userId || !password)
    throw new Error('Set FIRST_ADMIN_USER_ID and FIRST_ADMIN_PASSWORD for this command');

  await connectDatabase();
  await createFirstAdmin(userId, password);
  logger.info('Administrator created', { userId });
};

createAdmin()
  .catch((error: Error) => {
    logger.error('Could not create the administrator', { message: error.message });
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
