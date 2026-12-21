import type { FuelTankVolumes } from '@/types/fuelVariance.types';

// The seed's own people, so it can be removed and run again without touching real users. Nobody can sign in as them:
// their passwords are random and thrown away.
export const SEED_CASHIERS = ['seed_cashier1', 'seed_cashier2'] as const;
export const SEED_SUPERVISOR = 'seed_supervisor';

// The seeded shifts use these tills, so they rarely clash with the till of a computer used while testing.
export const SEED_TILLS = [3, 4] as const;

// Days of cashier shifts seeded, ending today; one more day back holds only the starting dip.
export const SEED_SHIFT_DAYS = 5;

// Slots worked on a day, and when each starts (hour of the day) and how long it lasts.
export const SEED_SLOT_START_HOURS = [6, 14, 22] as const;
export const SEED_SLOT_HOURS = 8;

// Tank volumes (litres) the day before the first seeded shift ended with, taken from the Greenbook sheet.
export const SEED_STARTING_DIP: FuelTankVolumes = {
  regular: 73_250,
  premium: 11_326,
  diesel: 8993,
};

// How the dip of each day differs from what the sales and deliveries say it should be (litres), oldest day first:
// the sheet's own variances, so the report shows small shortages and overages.
export const SEED_VARIANCES: readonly FuelTankVolumes[] = [
  { regular: -37.95, premium: -12.24, diesel: -0.36 },
  { regular: -3.78, premium: -26.13, diesel: -0.07 },
  { regular: 7.86, premium: -23.29, diesel: 9.82 },
  { regular: -53.47, premium: -41.09, diesel: 3.53 },
];

// A delivery of this many litres arrives this many days ago.
export const SEED_DELIVERY_DAYS_AGO = 3;
export const SEED_DELIVERY: FuelTankVolumes = {
  regular: 20_000,
  premium: 6000,
  diesel: 5000,
};
export const SEED_DELIVERY_BOL = 'SEED-BOL-1001';

// Dollars per litre.
export const SEED_PRICES = {
  reg87: 1.45,
  extra89: 1.55,
  supr91: 1.65,
  plus93: 1.75,
  diesel: 1.6,
} as const;

// Litres one till sells in a slot of an average day, per grade.
export const SEED_BASE_LITRES = {
  reg87: 1300,
  extra89: 60,
  supr91: 110,
  plus93: 45,
  diesel: 20,
} as const;

// Busier and quieter slots, tills and days (the last entry is today).
export const SEED_SLOT_FACTORS = [0.8, 1.1, 1.0] as const;
export const SEED_TILL_FACTORS = [1, 0.8] as const;
export const SEED_DAY_FACTORS = [1, 0.95, 1.05, 1.1, 0.9] as const;

// Today is still being worked: only the first slots have been closed.
export const SEED_SLOTS_TODAY = 2;

// One closed shift whose cashier never submitted the fuel record, to see the report's warning: yesterday, last slot,
// on the second seeded till.
export const SEED_MISSING_FUEL = { daysAgo: 1, slotNumber: 3, tillIndex: 1 } as const;

export const SEED_HST_RATE = 0.13;
