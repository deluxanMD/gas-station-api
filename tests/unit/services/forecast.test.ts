import { FuelProduct } from '@/constants/dispatch.constants';
import { drawnByTank, forecastSite, type ForecastInput } from '@/utils/tankForecast';

const PRODUCT_LITRES = { REGULAR: 10_000, PREMIUM: 4000, DIESEL: 6000 };

const input = (over: Partial<ForecastInput> = {}): ForecastInput => ({
  site: { id: 1, name: 'Main site' },
  dip: {
    siteId: 1,
    dipAt: '2026-12-20T12:00:00.000Z',
    volume: PRODUCT_LITRES,
    ullage90: { REGULAR: 20_000, PREMIUM: 8000, DIESEL: 9000 },
  },
  dipDate: '2026-12-20',
  // Two days of sales: 1000 litres of regular a day.
  sales: {
    siteId: 1,
    days: 2,
    sold: { reg87: 2000, extra89: 0, supr91: 0, plus93: 500, diesel: 0 },
  },
  deliveries: [],
  committed: [],
  dipRequestedAt: null,
  now: new Date('2026-12-21T12:00:00.000Z'),
  ...over,
});

const tank = (
  over: Partial<ForecastInput>,
  product = FuelProduct.Regular,
): ReturnType<typeof forecastSite>['tanks'][number] =>
  forecastSite(input(over)).tanks.find((t) => t.product === product)!;

describe('drawnByTank', () => {
  it('splits the blended grades between the regular and premium tanks', () => {
    expect(drawnByTank({ reg87: 0, extra89: 300, supr91: 300, plus93: 0, diesel: 7 })).toEqual({
      REGULAR: 300,
      PREMIUM: 300,
      DIESEL: 7,
    });
  });
});

describe('forecastSite', () => {
  it('takes the sales since the dip off the tank and counts the days left', () => {
    expect(tank({})).toMatchObject({
      volumeLitres: 9000,
      dipTcVolumeLitres: 10_000,
      avgDailySalesLitres: 1000,
      daysToRunout: 9,
      availableLitres: 20_000,
    });
  });

  it('gives the site the soonest of its tanks, ignoring one with no sales', () => {
    const site = forecastSite(input());

    expect(site.daysToRunout).toBe(9);
    expect(site.tanks.find((t) => t.product === FuelProduct.Diesel)?.daysToRunout).toBeNull();
  });

  it('keeps room for fuel on an open trip without counting it as arrived', () => {
    const committed = [{ siteId: 1, product: FuelProduct.Regular, litres: 5000, endedAt: null }];

    expect(tank({ committed })).toMatchObject({ availableLitres: 15_000, volumeLitres: 9000 });
  });

  it('counts a delivery once when both the station and the trip recorded it', () => {
    const deliveries = [{ siteId: 1, deliveryDate: '2026-12-21', litres: PRODUCT_LITRES }];
    const committed = [
      {
        siteId: 1,
        product: FuelProduct.Regular,
        litres: 9800,
        endedAt: '2026-12-21T08:00:00.000Z',
      },
    ];

    expect(tank({ deliveries, committed })).toMatchObject({
      availableLitres: 10_000,
      volumeLitres: 19_000,
    });
  });

  it('ignores what arrived before the dip', () => {
    const committed = [
      {
        siteId: 1,
        product: FuelProduct.Regular,
        litres: 9800,
        endedAt: '2026-12-19T08:00:00.000Z',
      },
    ];

    expect(tank({ committed }).availableLitres).toBe(20_000);
  });

  it('knows nothing about the room in a site never dipped', () => {
    expect(tank({ dip: undefined, dipDate: null })).toMatchObject({
      volumeLitres: null,
      dipTcVolumeLitres: null,
      availableLitres: null,
      daysToRunout: null,
    });
  });
});
