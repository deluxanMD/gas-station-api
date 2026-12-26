import { Router } from 'express';
import { requireAuth } from '@/middlewares/auth.middleware';
import { idempotency } from '@/middlewares/idempotency.middleware';
import { requireOwnUserId } from '@/middlewares/bodyUser.middleware';
import { resolveShiftClientId } from '@/middlewares/shiftClientId.middleware';
import authRouter from './auth.routes';
import creditTotalsRouter from './creditTotals.routes';
import dailySummaryReportRouter from './dailySummaryReport.routes';
import dispatchRouter from './dispatch.routes';
import fuelDipRouter from './fuelDip.routes';
import fuelRouter from './fuel.routes';
import fuelDeliveryRouter from './fuelDelivery.routes';
import fuelVarianceRouter from './fuelVariance.routes';
import healthRouter from './health.routes';
import lottoReconciliationRouter from './lottoReconciliation.routes';
import lottoReportRouter from './lottoReport.routes';
import payoutsRouter from './payouts.routes';
import scratchTicketRouter from './scratchTicket.routes';
import shiftRouter from './shift.routes';
import shiftApprovalRouter from './shiftApproval.routes';
import shiftAssignmentRouter from './shiftAssignment.routes';
import syncRouter from './sync.routes';
import tillRouter from './till.routes';

const router = Router();

const DISPATCH_PATHS = [
  '/sites',
  '/dip-requests',
  '/dispatch-forecasts',
  '/dispatch-trips',
  '/drivers',
  '/trucks',
  '/trailers',
  '/equipment-outages',
];

// Authenticated writes are attributed to the signed-in user and can be retried safely with an Idempotency-Key.
const secured = [requireAuth, requireOwnUserId, idempotency];
// Records that belong to a shift may name it by the client id its device gave it.
const shiftRecord = [...secured, resolveShiftClientId];

// Health and auth are mounted openly (`/auth/register` guards itself); everything below needs a bearer token.
router.use('/health', healthRouter);
router.use('/auth', authRouter);
router.use('/shifts', ...secured, shiftRouter);
router.use('/shift-assignments', requireAuth, shiftAssignmentRouter);
// Approving a shift names a business date and slot, so it is a day record like the supervisor's and manager's.
router.use('/shift-approvals', ...secured, shiftApprovalRouter);
router.use('/credit-totals', ...shiftRecord, creditTotalsRouter);
router.use('/daily-summary-reports', ...shiftRecord, dailySummaryReportRouter);
router.use('/fuel', ...shiftRecord, fuelRouter);
// The supervisor's and manager's day records belong to a business date, not to a shift.
router.use('/fuel-deliveries', ...secured, fuelDeliveryRouter);
router.use('/fuel-dips', ...secured, fuelDipRouter);
// Read-only: what was dispensed, delivered and dipped per business day, for the dip variance report.
router.use('/fuel-variance', requireAuth, fuelVarianceRouter);
router.use('/lotto-reconciliations', ...secured, lottoReconciliationRouter);
router.use('/lotto-reports', ...secured, lottoReportRouter);
router.use('/payouts', ...shiftRecord, payoutsRouter);
router.use('/scratch-tickets', ...secured, scratchTicketRouter);
router.use('/sync', ...secured, syncRouter);
router.use('/tills', requireAuth, tillRouter);
// Sites, fleet, trips and dip requests share one router with several paths of its own.
router.use(DISPATCH_PATHS, requireAuth, idempotency);
router.use(dispatchRouter);

export default router;
