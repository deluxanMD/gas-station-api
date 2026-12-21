import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { list } from '@/controllers/fuelVariance.controller';

const router = Router();

// The dip variance report is for those who review the day: the same people who see wetstock.
router.get('/', requireRole(UserRole.Owner, UserRole.Manager, UserRole.Supervisor), list);

export default router;
