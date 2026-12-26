import express from 'express';
import request from 'supertest';
import { UserRole } from '@/constants/role.constants';
import { errorMiddleware } from '@/middlewares/error.middleware';
import authRouter from '@/routes/auth.routes';
import { registerUser } from '@/services/auth.service';
import { signAccessToken } from '@/services/token.service';

jest.mock('@/config/env', () => ({
  env: { JWT_SECRET: 'test-secret-that-is-at-least-32-characters', JWT_EXPIRES_IN: '1h' },
}));
jest.mock('@/services/auth.service');
jest.mock('@/services/refreshToken.service');
jest.mock('@/utils/logger');

const app = express().use(express.json()).use('/auth', authRouter).use(errorMiddleware);

const account = (userRole: UserRole): object => ({
  userId: 'someone',
  password: 'longenough',
  confirmPassword: 'longenough',
  userRole,
});

const register = (as: UserRole | null, userRole: UserRole = UserRole.Cashier): request.Test => {
  const call = request(app).post('/auth/register');
  if (as)
    call.set('Authorization', `Bearer ${signAccessToken({ userId: 'caller', userRole: as })}`);
  return call.send(account(userRole));
};

describe('POST /auth/register', () => {
  it('answers 401 without a token', async () => {
    await register(null).expect(401);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it.each(Object.values(UserRole).filter((role) => role !== UserRole.Admin))(
    'answers 403 to a %s',
    async (role) => {
      await register(role).expect(403);
      expect(registerUser).not.toHaveBeenCalled();
    },
  );

  it('lets an administrator create a user', async () => {
    await register(UserRole.Admin, UserRole.Manager).expect(201);
    expect(registerUser).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'someone', userRole: UserRole.Manager }),
    );
  });

  it('does not let an administrator register another one', async () => {
    await register(UserRole.Admin, UserRole.Admin).expect(400);
    expect(registerUser).not.toHaveBeenCalled();
  });
});
