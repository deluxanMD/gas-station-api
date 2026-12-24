import { Router } from 'express';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import {
  assignTill,
  close,
  consolidated,
  create,
  getById,
  getCurrent,
  listShifts,
} from '@/controllers/shift.controller';

const router = Router();

// Only cashiers have shifts, so only they start and stop one.
const cashierOnly = requireRole(UserRole.Cashier);

router.post('/', cashierOnly, create);
router.put('/:id/till', requireRole(UserRole.Manager, UserRole.Supervisor), assignTill);
router.get('/', listShifts);
router.get('/current', getCurrent);
router.get('/:id', getById);
router.post('/consolidated', consolidated);
router.post('/:id/close', cashierOnly, close);

export default router;
