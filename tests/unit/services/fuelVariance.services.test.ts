import { pool } from '@/config/database';
import { getDispensedByDate, getShiftsMissingFuel } from '@/services/fuel.service';
import { getDeliveredByDate } from '@/services/fuelDelivery.service';
import { getDipsByDate } from '@/services/fuelDip.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }));

const query = jest.mocked(pool.query) as unknown as jest.Mock;
const range = { from: '2026-12-19', to: '2026-12-21', siteId: 2 };

beforeEach(() => query.mockReset());

describe('getDispensedByDate', () => {
  it('sums the shifts of each business day and maps the grades', async () => {
    query.mockResolvedValue({
      rows: [
        { business_date: '2026-12-21', reg_87: 10, extra_89: 2, supr_91: 3, plus_93: 4, diesel: 5 },
      ],
    });

    await expect(getDispensedByDate(range)).resolves.toEqual([
      {
        businessDate: '2026-12-21',
        dispensed: { reg87: 10, extra89: 2, supr91: 3, plus93: 4, diesel: 5 },
      },
    ]);
    expect(query.mock.calls[0][1]).toEqual(['2026-12-19', '2026-12-21', 2]);
  });
});

describe('getDeliveredByDate', () => {
  it('maps the delivered litres to the three tanks', async () => {
    query.mockResolvedValue({
      rows: [{ business_date: '2026-12-21', reg: 1000, prem: 500, diesel: 250 }],
    });

    await expect(getDeliveredByDate(range)).resolves.toEqual([
      { businessDate: '2026-12-21', delivered: { regular: 1000, premium: 500, diesel: 250 } },
    ]);
  });
});

describe('getDipsByDate', () => {
  it('maps the dipped tank volumes', async () => {
    query.mockResolvedValue({
      rows: [
        {
          business_date: '2026-12-21',
          tc_volume_regular: 9,
          tc_volume_premium: 8,
          tc_volume_diesel: 7,
        },
      ],
    });

    await expect(getDipsByDate(range)).resolves.toEqual([
      { businessDate: '2026-12-21', dip: { regular: 9, premium: 8, diesel: 7 } },
    ]);
  });
});

describe('getShiftsMissingFuel', () => {
  it('lists the shifts without a fuel record with who worked them and whether they are still open', async () => {
    query.mockResolvedValue({
      rows: [
        {
          business_date: '2026-12-21',
          slot_number: 2,
          till_number: 3,
          cashier: 'cashier1',
          open: true,
        },
      ],
    });

    await expect(getShiftsMissingFuel(range)).resolves.toEqual([
      { businessDate: '2026-12-21', slotNumber: 2, tillNumber: 3, cashier: 'cashier1', open: true },
    ]);
    expect(query.mock.calls[0][0]).toContain('LEFT JOIN fuel');
  });
});
