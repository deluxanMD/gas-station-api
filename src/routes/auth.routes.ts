import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { login, logout, refresh, register } from '@/controllers/auth.controller';
import { requireAuth, requireRole } from '@/middlewares/auth.middleware';

const router = Router();

// Only an administrator creates accounts; the first admin comes from `npm run create:admin`.
router.post('/register', requireAuth, requireRole(UserRole.Admin), register);
router.post('/login', login);
// The refresh token is the credential here, so these stay public.
router.post('/refresh', refresh);
router.post('/logout', logout);

export default router;
