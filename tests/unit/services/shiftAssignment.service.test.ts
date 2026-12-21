import { pool } from '@/config/database';
import { assignTillSlot, claimTillSlot, getAssignments } from '@/services/shiftAssignment.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));

const query = jest.mocked(pool.query) as unknown as jest.Mock;
const connect = jest.mocked(pool.connect) as unknown as jest.Mock;

const CELL = { date: '2026-12-20', slotNumber: 2, tillNumber: 3, updatedBy: 'manager1' };

// `insertResult` answers the insert; an Error is thrown from it instead.
const fakeClient = (
  insertResult: { rowCount: number } | Error,
): { query: jest.Mock; release: jest.Mock } => {
  const client = {
    query: jest.fn((sql: string) => {
      if (sql.includes('INSERT INTO shift_assignment')) {
        return insertResult instanceof Error
          ? Promise.reject(insertResult)
          : Promise.resolve(insertResult);
      }
      return Promise.resolve({ rowCount: 0 });
    }),
    release: jest.fn(),
  };
  connect.mockResolvedValue(client);
  return client;
};

const statements = (client: { query: jest.Mock }): string[] =>
  client.query.mock.calls.map(([sql]) => String(sql).trim().split(/\s+/)[0]);

describe('getAssignments', () => {
  it('maps the rows with their till and narrows to one cashier', async () => {
    query.mockResolvedValue({
      rows: [
        {
          business_date: '2026-12-20',
          slot_number: 2,
          till_number: 3,
          user_id: 7,
          user_name: 'cashier1',
        },
      ],
    });

    const result = await getAssignments({ from: '2026-12-20', to: '2026-12-21', userId: 7 });

    expect(result).toEqual([
      { businessDate: '2026-12-20', slotNumber: 2, tillNumber: 3, userId: 7, userName: 'cashier1' },
    ]);
    expect(query.mock.calls[0][1]).toEqual(['2026-12-20', '2026-12-21', 7]);
  });
});

describe('assignTillSlot', () => {
  it('replaces whoever was on the till and slot in one transaction', async () => {
    const client = fakeClient({ rowCount: 1 });

    await assignTillSlot({ ...CELL, userId: 7 });

    expect(statements(client)).toEqual(['BEGIN', 'DELETE', 'INSERT', 'COMMIT']);
    expect(client.release).toHaveBeenCalled();
  });

  it('leaves the till and slot with nobody when no cashier is given', async () => {
    const client = fakeClient({ rowCount: 1 });

    await assignTillSlot({ ...CELL, userId: null });

    expect(statements(client)).toEqual(['BEGIN', 'DELETE', 'COMMIT']);
  });

  it('keeps the old cashier when the person is not a cashier', async () => {
    const client = fakeClient({ rowCount: 0 });

    await expect(assignTillSlot({ ...CELL, userId: 9 })).rejects.toMatchObject({ statusCode: 400 });
    expect(statements(client)).toEqual(['BEGIN', 'DELETE', 'INSERT', 'ROLLBACK']);
  });

  it('responds 409 when the cashier is already on another till in the slot', async () => {
    const client = fakeClient(Object.assign(new Error('duplicate'), { code: '23505' }));

    await expect(assignTillSlot({ ...CELL, userId: 7 })).rejects.toMatchObject({ statusCode: 409 });
    expect(statements(client)).toContain('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});

describe('claimTillSlot', () => {
  const CLAIM = {
    date: '2026-12-20',
    slotNumber: 2,
    tillNumber: 3,
    userId: 7,
    updatedBy: 'cashier1',
  };

  it('takes a free till and slot', async () => {
    query.mockResolvedValueOnce({ rowCount: 1 });
    await expect(claimTillSlot(CLAIM)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('succeeds when the cashier already holds it', async () => {
    query.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rows: [{ user_id: 7 }] });
    await expect(claimTillSlot(CLAIM)).resolves.toBeUndefined();
  });

  it('refuses a till someone else holds', async () => {
    query.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rows: [{ user_id: 9 }] });
    await expect(claimTillSlot(CLAIM)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('refuses when the cashier is on another till in the slot', async () => {
    query.mockRejectedValueOnce({ code: '23505' });
    await expect(claimTillSlot(CLAIM)).rejects.toMatchObject({ statusCode: 409 });
  });
});
