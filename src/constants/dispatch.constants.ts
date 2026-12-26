import { UserRole } from '@/constants/role.constants';

// The site of records that do not name one, including everything saved before sites existed.
export const DEFAULT_SITE_ID = 1;

/** The three underground tanks a site has, which is what a trailer compartment can carry. */
export enum FuelProduct {
  Regular = 'REGULAR',
  Premium = 'PREMIUM',
  Diesel = 'DIESEL',
}

// A site's tank list: how many it may have, how big one may be, and the share of its capacity it is safe to fill
// when none is given.
export const MAX_TANKS_PER_SITE = 12;
export const MAX_TANK_LITRES = 500_000;
export const SAFE_FILL_SHARE = 0.9;

export enum TripStatus {
  Planned = 'PLANNED',
  InProgress = 'IN_PROGRESS',
  Completed = 'COMPLETED',
  Cancelled = 'CANCELLED',
}

// A trip only moves forward; a finished or cancelled one is closed.
export const TRIP_TRANSITIONS: Record<TripStatus, readonly TripStatus[]> = {
  [TripStatus.Planned]: [TripStatus.InProgress, TripStatus.Cancelled],
  [TripStatus.InProgress]: [TripStatus.Completed, TripStatus.Cancelled],
  [TripStatus.Completed]: [],
  [TripStatus.Cancelled]: [],
};

export enum EquipmentType {
  Truck = 'TRUCK',
  Trailer = 'TRAILER',
}

export const DISPATCH_ROLES = [UserRole.Owner, UserRole.Manager, UserRole.Dispatch] as const;

// 89 and 91 have no tank of their own: they are blended at the pump from the 87 and 93 tanks. Matches the portal's
// dip variance report.
export const BLEND_SHARES = {
  extra89: { regular: 2 / 3, premium: 1 / 3 },
  supr91: { regular: 1 / 3, premium: 2 / 3 },
} as const;

// Average daily sales are taken over the days with recorded sales in this window.
export const SALES_LOOKBACK_DAYS = 14;
// How far back deliveries and finished trips are read when working out what arrived since a site's last dip.
export const RECEIPT_LOOKBACK_DAYS = 60;

export const MAX_COMPARTMENTS = 8;
export const MAX_LOADS_PER_TRIP = 6;
export const TRIP_LIST_MAX_DAYS = 92;
