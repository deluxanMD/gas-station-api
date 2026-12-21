import { pool } from '@/config/database';
import { registerTill } from '@/services/till.service';

jest.mock('@/config/database', () => ({ pool: { connect: jest.fn() } }));

const connect = jest.mocked(pool.connect) as unknown as jest.Mock;

const DEVICE = '3f2b8c1e-6d4a-4b7e-9a10-5c2d8e7f1a90';

// Answers the lookup of the device, then the insert of a new till.
const fakeClient = (
  known: number[],
  inserted: number[],
): { query: jest.Mock; release: jest.Mock } => {
  const client = {
    query: jest.fn((sql: string) => {
      if (sql.includes('FROM till WHERE device_id'))
        return Promise.resolve({ rows: known.map((till_number) => ({ till_number })) });
      if (sql.includes('INSERT INTO till'))
        return Promise.resolve({ rows: inserted.map((till_number) => ({ till_number })) });
      return Promise.resolve({ rows: [] });
    }),
    release: jest.fn(),
  };
  connect.mockResolvedValue(client);
  return client;
};

const statements = (client: { query: jest.Mock }): string[] =>
  client.query.mock.calls.map(([sql]) => String(sql).trim().split(/\s+/)[0]);

describe('registerTill', () => {
  it('gives a new computer the number the database picks', async () => {
    const client = fakeClient([], [3]);

    await expect(registerTill(DEVICE, 'manager1')).resolves.toEqual({ tillNumber: 3 });
    expect(statements(client)).toEqual(['BEGIN', 'SELECT', 'SELECT', 'INSERT', 'COMMIT']);
  });

  it('gives a registered computer the same number again, without adding a till', async () => {
    const client = fakeClient([2], []);

    await expect(registerTill(DEVICE, 'manager1')).resolves.toEqual({ tillNumber: 2 });
    expect(statements(client)).not.toContain('INSERT');
  });

  it('responds 409 when every till is taken', async () => {
    const client = fakeClient([], []);

    await expect(registerTill(DEVICE, 'manager1')).rejects.toMatchObject({ statusCode: 409 });
    expect(statements(client)).toContain('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});
