import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { assign, cashiers, list } from '@/controllers/shiftAssignment.controller';

const router = Router();

// The roster is made by managers and supervisors; a cashier may only read their own slots.
const rosterEditors = requireRole(UserRole.Manager, UserRole.Supervisor);

router.get('/', requireRole(UserRole.Cashier, UserRole.Manager, UserRole.Supervisor), list);
router.get('/cashiers', rosterEditors, cashiers);
router.put('/', rosterEditors, assign);

export default router;
