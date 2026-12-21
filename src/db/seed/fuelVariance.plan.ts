import {
  SEED_BASE_LITRES,
  SEED_CASHIERS,
  SEED_DAY_FACTORS,
  SEED_DELIVERY,
  SEED_DELIVERY_BOL,
  SEED_DELIVERY_DAYS_AGO,
  SEED_HST_RATE,
  SEED_MISSING_FUEL,
  SEED_PRICES,
  SEED_SHIFT_DAYS,
  SEED_SLOT_FACTORS,
  SEED_SLOTS_TODAY,
  SEED_STARTING_DIP,
  SEED_TILL_FACTORS,
  SEED_TILLS,
  SEED_VARIANCES,
} from '@/constants/fuelVarianceSeed.constants';
import type {
  FuelVarianceSeedPlan,
  SeedDelivery,
  SeedDip,
  SeedShift,
} from '@/types/fuelVarianceSeed.types';
import type { FuelDispensed, FuelTankVolumes } from '@/types/fuelVariance.types';

const round2 = (value: number): number => Math.round(value * 100) / 100;

// The date `daysAgo` days before `today` (both YYYY-MM-DD), without time zones getting in the way.
export const dateAgo = (today: string, daysAgo: number): string => {
  const time = Date.parse(`${today}T00:00:00Z`) - daysAgo * 24 * 60 * 60 * 1000;
  return new Date(time).toISOString().slice(0, 10);
};

const sumDispensed = (all: SeedShift[]): FuelDispensed => {
  // Shifts without a fuel record sold nothing as far as the report knows.
  const shifts = all.filter((s) => s.fuelSubmitted);
  return {
    reg87: shifts.reduce((sum, s) => sum + s.dispensed.reg87, 0),
    extra89: shifts.reduce((sum, s) => sum + s.dispensed.extra89, 0),
    supr91: shifts.reduce((sum, s) => sum + s.dispensed.supr91, 0),
    plus93: shifts.reduce((sum, s) => sum + s.dispensed.plus93, 0),
    diesel: shifts.reduce((sum, s) => sum + s.dispensed.diesel, 0),
  };
};

const buildShift = (
  businessDate: string,
  slotNumber: number,
  tillIndex: number,
  dayFactor: number,
): SeedShift => {
  const factor = dayFactor * SEED_SLOT_FACTORS[slotNumber - 1] * SEED_TILL_FACTORS[tillIndex];
  const dispensed: FuelDispensed = {
    reg87: round2(SEED_BASE_LITRES.reg87 * factor),
    extra89: round2(SEED_BASE_LITRES.extra89 * factor),
    supr91: round2(SEED_BASE_LITRES.supr91 * factor),
    plus93: round2(SEED_BASE_LITRES.plus93 * factor),
    diesel: round2(SEED_BASE_LITRES.diesel * factor),
  };
  const fuelSales = round2(
    dispensed.reg87 * SEED_PRICES.reg87 +
      dispensed.extra89 * SEED_PRICES.extra89 +
      dispensed.supr91 * SEED_PRICES.supr91 +
      dispensed.plus93 * SEED_PRICES.plus93 +
      dispensed.diesel * SEED_PRICES.diesel,
  );
  const itemSales = round2(900 + slotNumber * 50 + tillIndex * 30);
  const hst = round2(itemSales * SEED_HST_RATE);
  const totalSales = round2(fuelSales + itemSales + hst);
  const creditTerminal = round2(totalSales * 0.55);
  const debitTerminal = round2(totalSales * 0.2);
  const totalPos = creditTerminal;
  const vendorPayout = 40;
  const lottoWinner = 20;
  const safedrops = 300;
  // The portal's own check: what is left in the till after everything taken out of the sales.
  const cashOnHand = round2(totalSales - totalPos - vendorPayout - lottoWinner - safedrops);
  return {
    businessDate,
    slotNumber,
    tillNumber: SEED_TILLS[tillIndex],
    cashier: SEED_CASHIERS[tillIndex],
    fuelSubmitted: true,
    dispensed,
    fuelSales,
    itemSales,
    hst,
    totalSales,
    creditTerminal,
    debitTerminal,
    totalPos,
    vendorPayout,
    lottoWinner,
    safedrops,
    cashOnHand,
  };
};

// What the Greenbook sheet works out for a tank: opening plus delivery less what was drawn (89 and 91 are blended from
// the 87 and 93 tanks, see the dip variance report).
const theoreticalDip = (
  opening: FuelTankVolumes,
  delivered: FuelTankVolumes,
  sold: FuelDispensed,
): FuelTankVolumes => ({
  regular:
    opening.regular + delivered.regular - (sold.reg87 + (sold.extra89 * 2) / 3 + sold.supr91 / 3),
  premium:
    opening.premium + delivered.premium - (sold.plus93 + sold.extra89 / 3 + (sold.supr91 * 2) / 3),
  diesel: opening.diesel + delivered.diesel - sold.diesel,
});

/**
 * Several days of closed cashier shifts (every slot, two tills), the supervisor's deliveries and dips that follow from
 * them, ending today. Each day's dip is the theoretical dip plus a small variance, and becomes the next day's
 * opening stock. Today has shifts but no dip or delivery yet, so the supervisor can enter them in the flow.
 */
export const buildFuelVarianceSeed = (today: string): FuelVarianceSeedPlan => {
  const shifts: SeedShift[] = [];
  const deliveries: SeedDelivery[] = [];
  // The starting dip is the day before the first seeded day.
  const dips: SeedDip[] = [
    { businessDate: dateAgo(today, SEED_SHIFT_DAYS), dip: SEED_STARTING_DIP },
  ];

  let opening = SEED_STARTING_DIP;
  for (let day = 0; day < SEED_SHIFT_DAYS; day += 1) {
    const daysAgo = SEED_SHIFT_DAYS - 1 - day;
    const businessDate = dateAgo(today, daysAgo);
    const isToday = daysAgo === 0;

    const slots = isToday ? SEED_SLOTS_TODAY : SEED_SLOT_FACTORS.length;
    const dayShifts: SeedShift[] = [];
    for (let slot = 1; slot <= slots; slot += 1) {
      for (let till = 0; till < SEED_TILLS.length; till += 1) {
        dayShifts.push(buildShift(businessDate, slot, till, SEED_DAY_FACTORS[day]));
      }
    }
    if (daysAgo === SEED_MISSING_FUEL.daysAgo) {
      const missing = dayShifts.find(
        (s) =>
          s.slotNumber === SEED_MISSING_FUEL.slotNumber &&
          s.tillNumber === SEED_TILLS[SEED_MISSING_FUEL.tillIndex],
      );
      if (missing) missing.fuelSubmitted = false;
    }
    shifts.push(...dayShifts);
    if (isToday) break;

    const delivered =
      daysAgo === SEED_DELIVERY_DAYS_AGO ? SEED_DELIVERY : { regular: 0, premium: 0, diesel: 0 };
    if (daysAgo === SEED_DELIVERY_DAYS_AGO) {
      deliveries.push({ businessDate, bolNumber: SEED_DELIVERY_BOL, delivered });
    }
    const theoretical = theoreticalDip(opening, delivered, sumDispensed(dayShifts));
    const variance = SEED_VARIANCES[day % SEED_VARIANCES.length];
    opening = {
      regular: round2(theoretical.regular + variance.regular),
      premium: round2(theoretical.premium + variance.premium),
      diesel: round2(theoretical.diesel + variance.diesel),
    };
    dips.push({ businessDate, dip: opening });
  }

  return { shifts, deliveries, dips };
};
