import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { register } from '@/controllers/till.controller';

const router = Router();

// A manager or supervisor sets a computer up as a till; the number is given, not chosen.
router.post('/', requireRole(UserRole.Manager, UserRole.Supervisor), register);

export default router;
