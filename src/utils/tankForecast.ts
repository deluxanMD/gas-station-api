import { BLEND_SHARES, FuelProduct } from '@/constants/dispatch.constants';
import type { CommittedLitres, SiteForecast, TankForecast } from '@/types/dispatch.types';
import type { SiteReceipt } from '@/types/fuelDelivery.types';
import type { SiteSales, SoldLitres } from '@/types/fuel.types';
import type { LatestDip } from '@/types/fuelDip.types';

const DAY_MS = 24 * 60 * 60 * 1000;

const round = (value: number, places = 2): number => Number(value.toFixed(places));

// Litres drawn from each tank for what was sold at the pump.
export const drawnByTank = (sold: SoldLitres): Record<FuelProduct, number> => ({
  [FuelProduct.Regular]:
    sold.reg87 +
    sold.extra89 * BLEND_SHARES.extra89.regular +
    sold.supr91 * BLEND_SHARES.supr91.regular,
  [FuelProduct.Premium]:
    sold.plus93 +
    sold.extra89 * BLEND_SHARES.extra89.premium +
    sold.supr91 * BLEND_SHARES.supr91.premium,
  [FuelProduct.Diesel]: sold.diesel,
});

export interface ForecastInput {
  site: { id: number; name: string };
  dip: LatestDip | undefined;
  // The shop's calendar date of the dip.
  dipDate: string | null;
  sales: SiteSales | undefined;
  deliveries: SiteReceipt[];
  committed: CommittedLitres[];
  dipRequestedAt: string | null;
  now: Date;
}

/**
 * What each tank of a site holds, how much more it can take and when it runs dry.
 *
 * Fuel that arrived after the last dip is whichever is larger of what the station recorded and what finished trips
 * say they dropped: the two describe the same trucks, so adding them would count a delivery twice.
 */
export function forecastSite(input: ForecastInput): SiteForecast {
  const { site, dip, dipDate, sales, deliveries, committed, dipRequestedAt, now } = input;
  const drawn = sales && sales.days > 0 ? drawnByTank(sales.sold) : null;

  const tanks: TankForecast[] = Object.values(FuelProduct).map((product) => {
    const avg = drawn && sales ? drawn[product] / sales.days : null;
    if (!dip || !dipDate) {
      return {
        product,
        volumeLitres: null,
        dipTcVolumeLitres: null,
        dipUllage90Litres: null,
        availableLitres: null,
        avgDailySalesLitres: avg === null ? null : round(avg),
        daysToRunout: null,
      };
    }
    const recorded = deliveries
      .filter((d) => d.deliveryDate > dipDate)
      .reduce((sum, d) => sum + d.litres[product], 0);
    const mine = committed.filter((c) => c.product === product);
    const dropped = mine
      .filter((c) => c.endedAt !== null && c.endedAt > dip.dipAt)
      .reduce((sum, c) => sum + c.litres, 0);
    const onTheWay = mine.filter((c) => c.endedAt === null).reduce((sum, c) => sum + c.litres, 0);
    const received = Math.max(recorded, dropped);

    const daysSinceDip = Math.max(0, (now.getTime() - Date.parse(dip.dipAt)) / DAY_MS);
    const volume = Math.max(0, dip.volume[product] + received - (avg ?? 0) * daysSinceDip);
    return {
      product,
      volumeLitres: round(volume),
      dipTcVolumeLitres: dip.volume[product],
      dipUllage90Litres: dip.ullage90[product],
      availableLitres: round(Math.max(0, dip.ullage90[product] - received - onTheWay)),
      avgDailySalesLitres: avg === null ? null : round(avg),
      daysToRunout: avg === null || avg <= 0 ? null : round(volume / avg, 1),
    };
  });

  const runouts = tanks.flatMap((t) => (t.daysToRunout === null ? [] : [t.daysToRunout]));
  return {
    siteId: site.id,
    siteName: site.name,
    lastDipAt: dip?.dipAt ?? null,
    tanks,
    daysToRunout: runouts.length > 0 ? Math.min(...runouts) : null,
    dipRequestedAt,
  };
}
