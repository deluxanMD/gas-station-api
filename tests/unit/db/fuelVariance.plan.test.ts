import { SEED_TILLS } from '@/constants/fuelVarianceSeed.constants';
import { buildFuelVarianceSeed, dateAgo } from '@/db/seed/fuelVariance.plan';
import { buildFuelVarianceDays } from '@/controllers/fuelVariance.controller';
import type { FuelVarianceDay } from '@/types/fuelVariance.types';

const TODAY = '2026-12-21';

describe('dateAgo', () => {
  it('counts back across month ends', () => {
    expect(dateAgo('2026-03-02', 2)).toBe('2026-02-28');
  });
});

describe('buildFuelVarianceSeed', () => {
  const plan = buildFuelVarianceSeed(TODAY);

  it('has closed shifts on every till and slot of the past days, and the first slots today', () => {
    const slotsOn = (date: string): number[] => [
      ...new Set(plan.shifts.filter((s) => s.businessDate === date).map((s) => s.slotNumber)),
    ];
    expect(slotsOn('2026-12-20')).toEqual([1, 2, 3]);
    expect(slotsOn(TODAY)).toEqual([1, 2]);
    expect(plan.shifts.filter((s) => s.businessDate === '2026-12-20')).toHaveLength(
      3 * SEED_TILLS.length,
    );
  });

  it('records the cash so each shift balances, as the portal checks', () => {
    for (const shift of plan.shifts) {
      expect(shift.totalSales).toBeCloseTo(shift.fuelSales + shift.itemSales + shift.hst, 2);
      expect(shift.cashOnHand).toBeCloseTo(
        shift.totalSales -
          shift.totalPos -
          shift.vendorPayout -
          shift.lottoWinner -
          shift.safedrops,
        2,
      );
    }
  });

  it('leaves one closed shift without fuel, and its sales out of the dips', () => {
    const missing = plan.shifts.filter((s) => !s.fuelSubmitted);
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ businessDate: '2026-12-20', slotNumber: 3 });
  });

  it('dips every day but today, and delivers once', () => {
    expect(plan.dips.map((d) => d.businessDate)).toEqual([
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(plan.deliveries).toHaveLength(1);
    expect(plan.deliveries[0].businessDate).toBe('2026-12-18');
  });

  it('gives a report whose variances are the small ones seeded', () => {
    // Rebuilds what GET /fuel-variance would send, and works the first day out by hand.
    const days: FuelVarianceDay[] = buildFuelVarianceDays(
      '2026-12-16',
      TODAY,
      plan.shifts.reduce<{ businessDate: string; dispensed: FuelVarianceDay['dispensed'] }[]>(
        (list, shift) => {
          const existing = list.find((d) => d.businessDate === shift.businessDate);
          if (!existing) {
            list.push({ businessDate: shift.businessDate, dispensed: { ...shift.dispensed } });
            return list;
          }
          for (const key of Object.keys(shift.dispensed) as (keyof typeof shift.dispensed)[]) {
            existing.dispensed[key] += shift.dispensed[key];
          }
          return list;
        },
        [],
      ),
      plan.deliveries.map((d) => ({ businessDate: d.businessDate, delivered: d.delivered })),
      plan.dips,
    );
    const [start, first] = days;
    const sold = first.dispensed;
    const theoretical =
      (start.dip?.regular ?? 0) - (sold.reg87 + (sold.extra89 * 2) / 3 + sold.supr91 / 3);
    expect((first.dip?.regular ?? 0) - theoretical).toBeCloseTo(-37.95, 1);
  });
});
