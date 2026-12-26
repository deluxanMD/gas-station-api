import { fuelVarianceQuerySchema } from '@/schemas/fuelVariance.schema';

describe('fuelVarianceQuerySchema', () => {
  it('takes a range of days', () => {
    expect(fuelVarianceQuerySchema.parse({ from: '2026-12-19', to: '2026-12-21' })).toEqual({
      from: '2026-12-19',
      to: '2026-12-21',
      siteId: 1,
    });
  });

  it('makes a single day of a missing `to`', () => {
    expect(fuelVarianceQuerySchema.parse({ from: '2026-12-21' })).toEqual({
      from: '2026-12-21',
      to: '2026-12-21',
      siteId: 1,
    });
  });

  it.each([
    ['no `from`', {}],
    ['a malformed date', { from: '21/12/2026' }],
    ['a `to` before `from`', { from: '2026-12-21', to: '2026-12-20' }],
    ['more than a month', { from: '2026-10-01', to: '2026-12-21' }],
  ])('rejects %s', (_name, query) => {
    expect(fuelVarianceQuerySchema.safeParse(query).success).toBe(false);
  });
});
