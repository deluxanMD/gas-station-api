import { env } from '@/config/env';
import { connectDatabase, disconnectDatabase } from '@/config/database';
import { UserRole } from '@/constants/role.constants';
import { registerUser } from '@/services/auth.service';
import { logger } from '@/utils/logger';

// Creates the demo administrator for development. Registering cannot make one, so this is the only way.
const seedAdmin = async (): Promise<void> => {
  const { NODE_ENV, DATABASE_URL, DEMO_ADMIN_USER_ID: userId, DEMO_ADMIN_PASSWORD } = env;
  if (NODE_ENV === 'production') throw new Error('The demo admin is for development only');
  if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!DEMO_ADMIN_PASSWORD) throw new Error('DEMO_ADMIN_PASSWORD is not set');

  await connectDatabase();
  try {
    await registerUser({
      userId,
      password: DEMO_ADMIN_PASSWORD,
      userRole: UserRole.Admin,
    });
    logger.info('Demo admin created', { userId });
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode !== 409) throw error;
    logger.info('That user ID already exists; nothing was changed', { userId });
  }
};

seedAdmin()
  .catch((error: Error) => {
    logger.error('Could not create the demo admin', { message: error.message });
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
