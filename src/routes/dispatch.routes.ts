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

// Every signed-in user may read the sites: a computer is told which one it is in.
router.get('/sites', sites.list);
router.post('/sites', siteWriters, sites.create);
router.put('/sites/:id', siteWriters, sites.update);

// The station's supervisor or manager has to see that a dip has been asked for.
router.get('/dip-requests', requireRole(...DISPATCH_ROLES, UserRole.Supervisor), dipRequests.list);
router.post('/dip-requests', dispatchOnly, dipRequests.create);

router.get('/dispatch-forecasts', dispatchOnly, forecasts);

router.get('/drivers', dispatchOnly, drivers.list);
router.post('/drivers', dispatchOnly, drivers.create);
router.put('/drivers/:id', dispatchOnly, drivers.update);

router.get('/trucks', dispatchOnly, trucks.list);
router.post('/trucks', dispatchOnly, trucks.create);
router.put('/trucks/:id', dispatchOnly, trucks.update);

router.get('/trailers', dispatchOnly, trailers.list);
router.post('/trailers', dispatchOnly, trailers.create);
router.put('/trailers/:id', dispatchOnly, trailers.update);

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
