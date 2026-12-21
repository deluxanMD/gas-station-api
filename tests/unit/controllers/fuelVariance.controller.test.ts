import { buildFuelVarianceDays } from '@/controllers/fuelVariance.controller';

describe('buildFuelVarianceDays', () => {
  it('gives every day of the range, with zeros and no dip for a day without records', () => {
    const days = buildFuelVarianceDays(
      '2026-12-20',
      '2026-12-22',
      [
        {
          businessDate: '2026-12-21',
          dispensed: { reg87: 5, extra89: 1, supr91: 2, plus93: 3, diesel: 4 },
        },
      ],
      [{ businessDate: '2026-12-21', delivered: { regular: 100, premium: 50, diesel: 25 } }],
      [{ businessDate: '2026-12-21', dip: { regular: 9, premium: 8, diesel: 7 } }],
      [
        {
          businessDate: '2026-12-21',
          slotNumber: 2,
          tillNumber: 3,
          cashier: 'cashier1',
          open: true,
        },
      ],
    );

    expect(days.map((day) => day.businessDate)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(days[0]).toEqual({
      businessDate: '2026-12-20',
      dispensed: { reg87: 0, extra89: 0, supr91: 0, plus93: 0, diesel: 0 },
      delivered: { regular: 0, premium: 0, diesel: 0 },
      dip: null,
      missingFuel: [],
    });
    expect(days[1].missingFuel).toEqual([
      { slotNumber: 2, tillNumber: 3, cashier: 'cashier1', open: true },
    ]);
    expect(days[1]).toMatchObject({
      dispensed: { reg87: 5, diesel: 4 },
      delivered: { regular: 100 },
      dip: { regular: 9, premium: 8, diesel: 7 },
    });
  });
});
