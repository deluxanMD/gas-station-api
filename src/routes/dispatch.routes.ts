import { Router } from 'express';
import { DISPATCH_ROLES } from '@/constants/dispatch.constants';
import { UserRole } from '@/constants/role.constants';
import { requireRole } from '@/middlewares/auth.middleware';
import {
  dipRequests,
  drivers,
  forecasts,
  outages,
  sites,
  trailers,
  trips,
  trucks,
} from '@/controllers/dispatch.controller';

const router = Router();
const dispatchOnly = requireRole(...DISPATCH_ROLES);
const siteWriters = requireRole(...DISPATCH_ROLES, UserRole.Admin);
// Administrators look after the drivers and fleet that dispatch plans with; only they may delete from it.
const fleetWriters = requireRole(...DISPATCH_ROLES, UserRole.Admin);
const adminOnly = requireRole(UserRole.Admin);

// Every signed-in user may read the sites: a computer is told which one it is in.
router.get('/sites', sites.list);
router.post('/sites', siteWriters, sites.create);
router.put('/sites/:id', siteWriters, sites.update);

// The station's supervisor or manager has to see that a dip has been asked for.
router.get('/dip-requests', requireRole(...DISPATCH_ROLES, UserRole.Supervisor), dipRequests.list);
router.post('/dip-requests', dispatchOnly, dipRequests.create);

router.get('/dispatch-forecasts', dispatchOnly, forecasts);

router.get('/drivers', fleetWriters, drivers.list);
router.post('/drivers', fleetWriters, drivers.create);
router.put('/drivers/:id', fleetWriters, drivers.update);

router.get('/trucks', fleetWriters, trucks.list);
router.post('/trucks', fleetWriters, trucks.create);
router.put('/trucks/:id', fleetWriters, trucks.update);
router.delete('/trucks/:id', adminOnly, trucks.remove);

router.get('/trailers', fleetWriters, trailers.list);
router.post('/trailers', fleetWriters, trailers.create);
router.put('/trailers/:id', fleetWriters, trailers.update);
router.delete('/trailers/:id', adminOnly, trailers.remove);

router.get('/equipment-outages', dispatchOnly, outages.list);
router.post('/equipment-outages', dispatchOnly, outages.create);
router.put('/equipment-outages/:id', dispatchOnly, outages.end);
router.delete('/equipment-outages/:id', dispatchOnly, outages.remove);

router.get('/dispatch-trips', dispatchOnly, trips.list);
router.get('/dispatch-trips/driver-hours', dispatchOnly, trips.driverHours);
router.post('/dispatch-trips', dispatchOnly, trips.create);
router.put('/dispatch-trips/:id/status', dispatchOnly, trips.setStatus);
router.post('/dispatch-trips/:id/adjustments', dispatchOnly, trips.adjust);

export default router;
