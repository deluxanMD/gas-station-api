import { FuelProduct } from '@/constants/dispatch.constants';
import { listOpenDipRequests } from '@/services/dipRequest.service';
import { getCommittedLitres } from '@/services/dispatchTrip.service';
import { assertRoomFor } from '@/services/forecast.service';
import { getRecentSalesBySite } from '@/services/fuel.service';
import { getRecentDeliveries } from '@/services/fuelDelivery.service';
import { getLatestDips } from '@/services/fuelDip.service';
import { listSites } from '@/services/site.service';
import type { CreateTripInput } from '@/schemas/dispatch.schema';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
jest.mock('@/services/dipRequest.service');
jest.mock('@/services/dispatchTrip.service');
jest.mock('@/services/fuel.service');
jest.mock('@/services/fuelDelivery.service');
jest.mock('@/services/fuelDip.service');
jest.mock('@/services/site.service');

const trip = (...litres: number[]): CreateTripInput => ({
  plannedDate: '2026-12-21',
  origin: 'Yard',
  truckId: 1,
  trailerId: 1,
  driverId: 1,
  loads: litres.map((amount) => ({
    terminal: 'Terminal',
    compartments: [
      { compartmentNumber: 1, product: FuelProduct.Regular, litres: amount, siteId: 1 },
    ],
  })),
});

beforeEach(() => {
  jest
    .mocked(listSites)
    .mockResolvedValue([{ id: 1, name: 'Main site', address: null, active: true, tanks: [] }]);
  jest.mocked(getLatestDips).mockResolvedValue([
    {
      siteId: 1,
      dipAt: new Date().toISOString(),
      volume: { REGULAR: 100, PREMIUM: 100, DIESEL: 100 },
      ullage90: { REGULAR: 5000, PREMIUM: 0, DIESEL: 0 },
    },
  ]);
  jest.mocked(getRecentSalesBySite).mockResolvedValue([]);
  jest.mocked(getRecentDeliveries).mockResolvedValue([]);
  jest.mocked(getCommittedLitres).mockResolvedValue([]);
  jest.mocked(listOpenDipRequests).mockResolvedValue([]);
});

describe('assertRoomFor', () => {
  it('lets a load that fits through', async () => {
    await expect(assertRoomFor(trip(5000))).resolves.toBeUndefined();
  });

  it('adds up every load of the trip before comparing with the ullage', async () => {
    await expect(assertRoomFor(trip(3000, 3000))).rejects.toMatchObject({ statusCode: 409 });
  });

  it('refuses a site with no dip', async () => {
    jest.mocked(getLatestDips).mockResolvedValue([]);

    await expect(assertRoomFor(trip(1))).rejects.toThrow('no dip');
  });
});
