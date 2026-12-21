import type { NextFunction, Request, Response } from 'express';
import { fuelVarianceQuerySchema } from '@/schemas/fuelVariance.schema';
import { getDeliveredByDate } from '@/services/fuelDelivery.service';
import { getDipsByDate } from '@/services/fuelDip.service';
import { getDispensedByDate, getShiftsMissingFuel } from '@/services/fuel.service';
import type {
  DeliveredByDate,
  DipByDate,
  DispensedByDate,
  FuelVarianceDay,
  MissingFuelByDate,
} from '@/types/fuelVariance.types';
import { validationError } from '@/utils/validationError';

const DAY_MS = 24 * 60 * 60 * 1000;

const NOTHING_DISPENSED = { reg87: 0, extra89: 0, supr91: 0, plus93: 0, diesel: 0 };
const NOTHING_DELIVERED = { regular: 0, premium: 0, diesel: 0 };

// Every date from `from` to `to`, so a day with no records still shows up (as zeros and no dip).
const datesBetween = (from: string, to: string): string[] => {
  const dates: string[] = [];
  for (
    let time = Date.parse(`${from}T00:00:00Z`);
    time <= Date.parse(`${to}T00:00:00Z`);
    time += DAY_MS
  ) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
};

export const buildFuelVarianceDays = (
  from: string,
  to: string,
  dispensed: DispensedByDate[],
  delivered: DeliveredByDate[],
  dips: DipByDate[],
  missing: MissingFuelByDate[] = [],
): FuelVarianceDay[] =>
  datesBetween(from, to).map((businessDate) => ({
    businessDate,
    dispensed:
      dispensed.find((d) => d.businessDate === businessDate)?.dispensed ?? NOTHING_DISPENSED,
    delivered:
      delivered.find((d) => d.businessDate === businessDate)?.delivered ?? NOTHING_DELIVERED,
    dip: dips.find((d) => d.businessDate === businessDate)?.dip ?? null,
    missingFuel: missing
      .filter((m) => m.businessDate === businessDate)
      .map(({ slotNumber, tillNumber, cashier, open }) => ({
        slotNumber,
        tillNumber,
        cashier,
        open,
      })),
  }));

export const list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = fuelVarianceQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);

    const { from, to } = parsed.data;
    const [dispensed, delivered, dips, missing] = await Promise.all([
      getDispensedByDate(parsed.data),
      getDeliveredByDate(parsed.data),
      getDipsByDate(parsed.data),
      getShiftsMissingFuel(parsed.data),
    ]);
    res.status(200).json({
      status: 'success',
      data: buildFuelVarianceDays(from, to, dispensed, delivered, dips, missing),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};
