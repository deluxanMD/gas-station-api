import { pool } from '@/config/database';
import { deleteTrailer } from '@/services/trailer.service';
import { deleteTruck } from '@/services/truck.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));

const connect = pool.connect as unknown as jest.Mock;

const clientWith = (remove: () => Promise<unknown>): { query: jest.Mock; release: jest.Mock } => {
  const client = {
    query: jest.fn((sql: string) =>
      /^DELETE FROM (truck|trailer) /.test(sql) ? remove() : Promise.resolve({ rowCount: 0 }),
    ),
    release: jest.fn(),
  };
  connect.mockResolvedValue(client);
  return client;
};

describe.each([
  ['truck', 'TRUCK', deleteTruck],
  ['trailer', 'TRAILER', deleteTrailer],
])('deleting a %s', (table, type, remove) => {
  it('removes it and its outages in one transaction', async () => {
    const client = clientWith(() => Promise.resolve({ rowCount: 1 }));

    await remove(7);

    expect(client.query).toHaveBeenCalledWith(`DELETE FROM ${table} WHERE id = $1`, [7]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('equipment_outage'), [
      type,
      7,
    ]);
    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  it('is 404 for an unknown id', async () => {
    const client = clientWith(() => Promise.resolve({ rowCount: 0 }));

    await expect(remove(7)).rejects.toMatchObject({ statusCode: 404 });
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  });

  it('is 409 when a trip names it', async () => {
    const client = clientWith(() => Promise.reject(Object.assign(new Error(), { code: '23503' })));

    await expect(remove(7)).rejects.toMatchObject({ statusCode: 409 });
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});
