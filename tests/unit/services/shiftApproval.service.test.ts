import { pool } from '@/config/database';
import { approveShift, getApprovals } from '@/services/shiftApproval.service';

jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }));

const query = jest.mocked(pool.query) as unknown as jest.Mock;

const row = {
  business_date: '2026-12-21',
  slot_number: 1,
  approved_by: 'demo_supervisor',
  approver_role: 'SUPERVISOR',
  approved_at: new Date('2026-12-21T15:00:00.000Z'),
};
const approval = {
  businessDate: '2026-12-21',
  slotNumber: 1,
  approvedBy: 'demo_supervisor',
  approverRole: 'SUPERVISOR',
  approvedAt: '2026-12-21T15:00:00.000Z',
};

describe('getApprovals', () => {
  it('lists the approvals of the range in camelCase', async () => {
    query.mockResolvedValue({ rows: [row] });

    await expect(getApprovals({ from: '2026-12-21', to: '2026-12-21' })).resolves.toEqual([
      approval,
    ]);
    expect(query.mock.calls[0][1]).toEqual(['2026-12-21', '2026-12-21']);
  });
});

describe('approveShift', () => {
  beforeEach(() => query.mockReset());

  it('inserts without overwriting an earlier approval and returns the stored one', async () => {
    query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rows: [row] });

    await expect(
      approveShift({ businessDate: '2026-12-21', slotNumber: 1, userId: 4 }),
    ).resolves.toEqual(approval);
    expect(query.mock.calls[0][0]).toContain('ON CONFLICT (business_date, slot_number) DO NOTHING');
  });

  it('is 404 when the user does not exist', async () => {
    query.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rows: [] });

    await expect(
      approveShift({ businessDate: '2026-12-21', slotNumber: 1, userId: 99 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
