import { env } from '@/config/env';
import {
  type FuelProduct,
  RECEIPT_LOOKBACK_DAYS,
  SALES_LOOKBACK_DAYS,
} from '@/constants/dispatch.constants';
import type { CreateTripInput } from '@/schemas/dispatch.schema';
import { listOpenDipRequests } from '@/services/dipRequest.service';
import { getCommittedLitres } from '@/services/dispatchTrip.service';
import { getRecentSalesBySite } from '@/services/fuel.service';
import { getRecentDeliveries } from '@/services/fuelDelivery.service';
import { getLatestDips } from '@/services/fuelDip.service';
import { listSites } from '@/services/site.service';
import type { SiteForecast } from '@/types/dispatch.types';
import { httpError } from '@/utils/httpError';
import { forecastSite } from '@/utils/tankForecast';

// en-CA writes a date as YYYY-MM-DD.
const shopDate = (iso: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: env.SHOP_TIME_ZONE }).format(new Date(iso));

/** Every active site's tanks, the one that runs out soonest first. Owns no table: it combines the others'. */
export const getForecasts = async (now: Date = new Date()): Promise<SiteForecast[]> => {
  const [sites, dips, sales, deliveries, committed, requests] = await Promise.all([
    listSites(),
    getLatestDips(),
    getRecentSalesBySite(SALES_LOOKBACK_DAYS),
    getRecentDeliveries(RECEIPT_LOOKBACK_DAYS),
    getCommittedLitres(RECEIPT_LOOKBACK_DAYS),
    listOpenDipRequests(),
  ]);
  return sites
    .filter((site) => site.active)
    .map((site) => {
      const dip = dips.find((d) => d.siteId === site.id);
      return forecastSite({
        site,
        dip,
        dipDate: dip ? shopDate(dip.dipAt) : null,
        sales: sales.find((s) => s.siteId === site.id),
        deliveries: deliveries.filter((d) => d.siteId === site.id),
        committed: committed.filter((c) => c.siteId === site.id),
        dipRequestedAt: requests.find((r) => r.siteId === site.id)?.requestedAt ?? null,
        now,
      });
    })
    .sort((a, b) => (a.daysToRunout ?? Infinity) - (b.daysToRunout ?? Infinity));
};

/** 409 unless every tank the trip fills has the room for it, counting all its loads together. */
export const assertRoomFor = async ({ loads }: CreateTripInput): Promise<void> => {
  const wanted = new Map<string, { siteId: number; product: FuelProduct; litres: number }>();
  for (const c of loads.flatMap((load) => load.compartments)) {
    const key = `${c.siteId}:${c.product}`;
    const sum = wanted.get(key) ?? { siteId: c.siteId, product: c.product, litres: 0 };
    wanted.set(key, { ...sum, litres: sum.litres + c.litres });
  }

  const forecasts = await getForecasts();
  for (const { siteId, product, litres } of wanted.values()) {
    const site = forecasts.find((f) => f.siteId === siteId);
    if (!site) throw httpError(409, 'That site is not available');
    const room = site.tanks.find((t) => t.product === product)?.availableLitres ?? null;
    if (room === null) {
      throw httpError(409, `${site.siteName} has no dip yet, so its room is not known`);
    }
    if (litres > room) {
      throw httpError(
        409,
        `${site.siteName} can take ${room} litres of ${product.toLowerCase()}, not ${litres}`,
      );
    }
  }
};
