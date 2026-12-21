import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import { assign, cashiers, claim, list } from '@/controllers/shiftAssignment.controller';

const router = Router();

// The roster is made by managers and supervisors; a cashier may only read their own slots.
const rosterEditors = requireRole(UserRole.Manager, UserRole.Supervisor);

router.get('/', requireRole(UserRole.Cashier, UserRole.Manager, UserRole.Supervisor), list);
router.get('/cashiers', rosterEditors, cashiers);
router.put('/', rosterEditors, assign);
// A cashier with no roster takes the till they sit at for the slot they are in.
router.post('/claim', requireRole(UserRole.Cashier), claim);

export default router;
