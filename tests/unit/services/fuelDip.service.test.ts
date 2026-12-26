import { pool } from '@/config/database';
import { createFuelDip } from '@/services/fuelDip.service';
import type { CreateFuelDipInput } from '@/schemas/fuelDip.schema';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }));

const query = jest.mocked(pool.query) as unknown as jest.Mock;

const input: CreateFuelDipInput = {
  businessDate: '2026-11-09',
  userId: 2,
  siteId: 3,
  isSpot: false,
  dipAt: '2026-11-09T16:45:00.000Z',
  regularTcVolume: 1,
  regularUllage90: 2,
  premiumTcVolume: 3,
  premiumUllage90: 4,
  dieselTcVolume: 5,
  dieselUllage90: 6,
};

const row = {
  id: 9,
  business_date: '2026-11-09',
  user_id: 2,
  dip_at: new Date('2026-11-09T16:45:00.000Z'),
  tc_volume_regular: 1,
  ullage_90_regular: 2,
  tc_volume_premium: 3,
  ullage_90_premium: 4,
  tc_volume_diesel: 5,
  ullage_90_diesel: 6,
};

describe('createFuelDip', () => {
  it('saves the row under the business date and maps it back to camelCase', async () => {
    query.mockResolvedValue({ rows: [row] });

    await expect(createFuelDip(input)).resolves.toEqual({
      id: 9,
      businessDate: input.businessDate,
      userId: 2,
      dipAt: input.dipAt,
      regularTcVolume: 1,
      regularUllage90: 2,
      premiumTcVolume: 3,
      premiumUllage90: 4,
      dieselTcVolume: 5,
      dieselUllage90: 6,
    });
    expect(query.mock.calls[0][1]).toEqual([
      '2026-11-09',
      2,
      '2026-11-09T16:45:00.000Z',
      1,
      2,
      3,
      4,
      5,
      6,
      3,
      false,
    ]);
  });

  it.each([
    ['23503', 404],
    ['23505', 409],
  ])('maps database error %s to HTTP %i', async (code, statusCode) => {
    query.mockRejectedValue(Object.assign(new Error('db'), { code }));

    await expect(createFuelDip(input)).rejects.toMatchObject({ statusCode });
  });

  it('words a duplicate so a device counts it as already saved', async () => {
    query.mockRejectedValue(Object.assign(new Error('db'), { code: '23505' }));

    await expect(createFuelDip(input)).rejects.toThrow(/already saved/i);
  });
});
