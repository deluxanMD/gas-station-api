import type { FuelDispensed, FuelTankVolumes } from '@/types/fuelVariance.types';

// One closed cashier shift with everything the cashier submits at the end of it.
export interface SeedShift {
  // YYYY-MM-DD.
  businessDate: string;
  slotNumber: number;
  tillNumber: number;
  // `user_id` (login name) of the cashier who worked it.
  cashier: string;
  // False when the cashier closed the shift without submitting the fuel record.
  fuelSubmitted: boolean;
  // Litres sold per grade, and what they came to in dollars.
  dispensed: FuelDispensed;
  fuelSales: number;
  itemSales: number;
  hst: number;
  totalSales: number;
  creditTerminal: number;
  debitTerminal: number;
  totalPos: number;
  vendorPayout: number;
  lottoWinner: number;
  safedrops: number;
  cashOnHand: number;
}

export interface SeedDelivery {
  businessDate: string;
  bolNumber: string;
  delivered: FuelTankVolumes;
}

export interface SeedDip {
  businessDate: string;
  dip: FuelTankVolumes;
}

export interface FuelVarianceSeedPlan {
  shifts: SeedShift[];
  deliveries: SeedDelivery[];
  dips: SeedDip[];
}
