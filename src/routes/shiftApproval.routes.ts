import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { create, list } from '@/controllers/shiftApproval.controller';

const router = Router();

// Shifts are reviewed and approved by supervisors and managers.
const reviewers = requireRole(UserRole.Manager, UserRole.Supervisor);

router.get('/', reviewers, list);
router.post('/', reviewers, create);

export default router;
