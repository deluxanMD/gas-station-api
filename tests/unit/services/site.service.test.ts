import { pool } from '@/config/database';
import { createSite, updateSite } from '@/services/site.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));

const row = { id: 2, name: 'King St', address: null, active: true };
const tank = {
  tankNumber: 1,
  product: 'REGULAR' as never,
  capacityLitres: 50_000,
  safeFillLitres: 45_000,
  bufferLitres: 5_000,
};
const tankRow = {
  site_id: 2,
  tank_number: 1,
  product: 'REGULAR',
  capacity_litres: 50_000,
  safe_fill_litres: 45_000,
  buffer_litres: 5_000,
};

const connect = (rows: (sql: string) => unknown[]): { query: jest.Mock; release: jest.Mock } => {
  const client = {
    query: jest.fn((sql: string) => Promise.resolve({ rows: rows(sql) })),
    release: jest.fn(),
  };
  (pool.connect as jest.Mock).mockResolvedValue(client);
  return client;
};
const sqlOf = (client: { query: jest.Mock }): string[] =>
  client.query.mock.calls.map(([sql]) => String(sql).trim().split(/\s+/).slice(0, 3).join(' '));

describe('site service', () => {
  it('saves a new site and its tanks in one transaction', async () => {
    const client = connect((sql) => {
      if (sql.includes('INSERT INTO site (')) return [row];
      return sql.includes('FROM site_tank WHERE $1') ? [tankRow] : [];
    });

    const site = await createSite({ ...row, tanks: [tank] }, 'admin');

    expect(site).toEqual({ ...row, tanks: [tank] });
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO site_tank'), [
      2,
      1,
      'REGULAR',
      50_000,
      45_000,
      5_000,
      'admin',
    ]);
    expect(sqlOf(client).at(-1)).toBe('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  it('keeps the tanks when an update names none', async () => {
    const client = connect((sql) => (sql.includes('UPDATE site') ? [row] : []));

    await updateSite(2, row, 'manager');

    expect(sqlOf(client)).not.toContain('DELETE FROM site_tank');
  });

  it('rolls back and answers 404 for an unknown site', async () => {
    const client = connect(() => []);

    await expect(updateSite(9, { ...row, tanks: [tank] }, 'admin')).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(sqlOf(client)).toContain('ROLLBACK');
  });
});
