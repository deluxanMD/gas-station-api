// Litres sold by each grade, from the cashiers' fuel records of the day. Diesel is the BIODIESEL column.
export interface FuelDispensed {
  reg87: number;
  extra89: number;
  supr91: number;
  plus93: number;
  diesel: number;
}

// Litres in the tanks (or delivered to them): one tank each, since 89 and 91 are blended from the 87 and 93 tanks.
export interface FuelTankVolumes {
  regular: number;
  premium: number;
  diesel: number;
}

// A shift of the day whose cashier has not submitted the fuel record, so its sales are missing from the day's figures.
export interface MissingFuelShift {
  // Null when nobody has assigned it to one of the day's shifts yet.
  slotNumber: number | null;
  tillNumber: number;
  // `user_id` (login name) of the cashier.
  cashier: string;
  // Still being worked, so the record may simply not be due yet.
  open: boolean;
}

export interface MissingFuelRow {
  business_date: string;
  slot_number: number | null;
  till_number: number;
  cashier: string;
  open: boolean;
}

export interface MissingFuelByDate extends MissingFuelShift {
  businessDate: string;
}

// One business day's figures for the dip variance report. The report works out opening stock and variance itself.
export interface FuelVarianceDay {
  // YYYY-MM-DD.
  businessDate: string;
  dispensed: FuelDispensed;
  delivered: FuelTankVolumes;
  // The day's dip (TC volume), or null when none was recorded.
  dip: FuelTankVolumes | null;
  // The day's shifts with no fuel record yet, by slot and till.
  missingFuel: MissingFuelShift[];
}

export interface FuelVarianceFilter {
  from: string;
  to: string;
  siteId: number;
}

export interface DispensedByDateRow {
  business_date: string;
  reg_87: number;
  extra_89: number;
  supr_91: number;
  plus_93: number;
  diesel: number;
}

export interface DeliveredByDateRow {
  business_date: string;
  reg: number;
  prem: number;
  diesel: number;
}

export interface FuelDipVolumesRow {
  business_date: string;
  tc_volume_regular: number;
  tc_volume_premium: number;
  tc_volume_diesel: number;
}

export interface DispensedByDate {
  businessDate: string;
  dispensed: FuelDispensed;
}

export interface DeliveredByDate {
  businessDate: string;
  delivered: FuelTankVolumes;
}

export interface DipByDate {
  businessDate: string;
  dip: FuelTankVolumes;
}
