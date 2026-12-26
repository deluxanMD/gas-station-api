import { pool } from '@/config/database';
import { UserRole } from '@/constants/role.constants';
import { createFirstAdmin } from '@/services/auth.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }));

const query = pool.query as jest.Mock;

describe('createFirstAdmin', () => {
  it('creates an administrator with a hashed password when there is none', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });

    await createFirstAdmin('boss', 'longenough');

    const [sql, values] = query.mock.calls[1];
    expect(sql).toContain('INSERT INTO users');
    expect(values).toEqual([
      'boss',
      expect.stringMatching(/^\$argon2id\$/),
      UserRole.Admin,
      null,
      null,
    ]);
  });

  it('creates nothing once an administrator exists', async () => {
    query.mockResolvedValueOnce({ rows: [{}] });

    await expect(createFirstAdmin('boss', 'longenough')).rejects.toMatchObject({ statusCode: 409 });
    expect(query).toHaveBeenCalledTimes(1);
  });
});
