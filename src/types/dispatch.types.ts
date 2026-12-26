import type { EquipmentType, FuelProduct, TripStatus } from '@/constants/dispatch.constants';

export type ProductLitres = Record<FuelProduct, number>;

export interface SiteTank {
  tankNumber: number;
  product: FuelProduct;
  capacityLitres: number;
  safeFillLitres: number;
  bufferLitres: number;
}

export interface SiteTankRow {
  site_id: number;
  tank_number: number;
  product: FuelProduct;
  capacity_litres: number;
  safe_fill_litres: number;
  buffer_litres: number;
}

export interface Site {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
  // Empty until an administrator has entered them.
  tanks: SiteTank[];
}

export interface SiteRow {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
}

export interface Driver {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  active: boolean;
}

export type DriverRow = Driver;

export interface Truck {
  id: number;
  unitNumber: string;
  plate: string | null;
  active: boolean;
}

export interface TruckRow {
  id: number;
  unit_number: string;
  plate: string | null;
  active: boolean;
}

export interface Trailer extends Truck {
  compartmentLitres: number[];
}

export interface TrailerRow extends TruckRow {
  compartment_litres: number[];
}

export interface EquipmentOutage {
  id: number;
  equipmentType: EquipmentType;
  equipmentId: number;
  fromDate: string;
  toDate: string | null;
  reason: string | null;
}

export interface EquipmentOutageRow {
  id: number;
  equipment_type: EquipmentType;
  equipment_id: number;
  from_date: string;
  to_date: string | null;
  reason: string | null;
}

export interface TripCompartment {
  id: number;
  compartmentNumber: number;
  product: FuelProduct;
  plannedLitres: number;
  // Null until someone corrects what was really delivered.
  deliveredLitres: number | null;
  adjustmentReason: string | null;
  siteId: number;
  siteName: string;
}

export interface TripLoad {
  sequence: number;
  terminal: string;
  compartments: TripCompartment[];
}

export interface Trip {
  id: number;
  plannedDate: string;
  origin: string;
  truckId: number;
  truckUnit: string;
  trailerId: number;
  trailerUnit: string;
  driverId: number;
  driverName: string;
  driverPhone: string | null;
  driverEmail: string | null;
  status: TripStatus;
  startedAt: string | null;
  endedAt: string | null;
  loads: TripLoad[];
}

export interface TripRow {
  id: number;
  planned_date: string;
  origin: string;
  truck_id: number;
  truck_unit: string;
  trailer_id: number;
  trailer_unit: string;
  driver_id: number;
  driver_name: string;
  driver_phone: string | null;
  driver_email: string | null;
  status: TripStatus;
  started_at: Date | null;
  ended_at: Date | null;
}

export interface TripCompartmentRow {
  id: number;
  trip_id: number;
  sequence: number;
  terminal: string;
  compartment_number: number;
  product: FuelProduct;
  litres: number;
  delivered_litres: number | null;
  reason: string | null;
  site_id: number;
  site_name: string;
}

export interface DriverHours {
  driverId: number;
  driverName: string;
  trips: number;
  minutes: number;
}

export interface DriverHoursRow {
  driver_id: number;
  driver_name: string;
  trips: number;
  minutes: number;
}

// Fuel on a trip that a site has not yet shown in a dip. `endedAt` is null while the trip is still open.
export interface CommittedLitres {
  siteId: number;
  product: FuelProduct;
  litres: number;
  endedAt: string | null;
}

export interface CommittedLitresRow {
  site_id: number;
  product: FuelProduct;
  litres: number;
  ended_at: Date | null;
}

export interface TankForecast {
  product: FuelProduct;
  // Estimated litres in the tank now; null when the site has never been dipped.
  volumeLitres: number | null;
  // TC volume as read on the last dip.
  dipTcVolumeLitres: number | null;
  // 90% ullage as read on the last dip.
  dipUllage90Litres: number | null;
  // What can still be sent: the dip's ullage less what has arrived since and what is already on a planned trip.
  availableLitres: number | null;
  avgDailySalesLitres: number | null;
  daysToRunout: number | null;
}

export interface SiteForecast {
  siteId: number;
  siteName: string;
  lastDipAt: string | null;
  tanks: TankForecast[];
  // The soonest of the tanks; null when none can be predicted.
  daysToRunout: number | null;
  dipRequestedAt: string | null;
}

export interface DipRequest {
  id: number;
  siteId: number;
  siteName: string;
  requestedBy: string | null;
  requestedAt: string;
}

export interface DipRequestRow {
  id: number;
  site_id: number;
  site_name: string;
  requested_by: string | null;
  requested_at: Date;
}
