import { pool } from '@/config/database';
import { createFuelDelivery } from '@/services/fuelDelivery.service';
import type { CreateFuelDeliveryInput } from '@/schemas/fuelDelivery.schema';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }));

const query = jest.mocked(pool.query) as unknown as jest.Mock;

const input: CreateFuelDeliveryInput = {
  businessDate: '2026-11-09',
  userId: 2,
  siteId: 1,
  deliveryDate: '2026-11-08',
  bolNumber: 'BOL-1001',
  reg: 5000,
  prem: 2000.5,
  diesel: 3000,
  total: 10000.5,
};

const row = {
  id: 9,
  business_date: '2026-11-09',
  user_id: 2,
  delivery_date: '2026-11-08',
  bol_number: 'BOL-1001',
  reg: 5000,
  prem: 2000.5,
  diesel: 3000,
  total: 10000.5,
};

describe('createFuelDelivery', () => {
  it('saves the row under the business date and maps it back to camelCase', async () => {
    query.mockResolvedValue({ rows: [row] });

    await expect(createFuelDelivery(input)).resolves.toEqual({
      id: 9,
      businessDate: '2026-11-09',
      userId: 2,
      deliveryDate: '2026-11-08',
      bolNumber: 'BOL-1001',
      reg: 5000,
      prem: 2000.5,
      diesel: 3000,
      total: 10000.5,
    });
    expect(query.mock.calls[0][1]).toEqual([
      '2026-11-09',
      2,
      '2026-11-08',
      'BOL-1001',
      5000,
      2000.5,
      3000,
      10000.5,
      1,
    ]);
  });

  it.each([
    ['23503', 404],
    ['23505', 409],
    ['22008', 400],
  ])('maps database error %s to HTTP %i', async (code, statusCode) => {
    query.mockRejectedValue(Object.assign(new Error('db'), { code }));

    await expect(createFuelDelivery(input)).rejects.toMatchObject({ statusCode });
  });

  it('words a duplicate so a device counts it as already saved', async () => {
    query.mockRejectedValue(Object.assign(new Error('db'), { code: '23505' }));

    await expect(createFuelDelivery(input)).rejects.toThrow(/already saved/i);
  });
});
