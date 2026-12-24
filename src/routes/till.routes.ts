import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { list, register } from '@/controllers/till.controller';

const router = Router();

// The shop's tills, for giving a submitted shift one.
router.get('/', requireRole(UserRole.Manager, UserRole.Supervisor), list);

// A manager or supervisor sets a computer up as a till; the number is given, not chosen.
router.post('/', requireRole(UserRole.Manager, UserRole.Supervisor), register);

export default router;
