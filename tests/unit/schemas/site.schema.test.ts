import { registerSchema } from '@/schemas/auth.schema';
import { siteSchema } from '@/schemas/dispatch.schema';
import { UserRole } from '@/constants/role.constants';

const tank = { tankNumber: 1, product: 'REGULAR', capacityLitres: 50_000, bufferLitres: 5_000 };
const site = (...tanks: object[]): object => ({ name: 'King St', tanks });

describe('siteSchema tanks', () => {
  it('fills in safe fill as 90% of capacity', () => {
    expect(siteSchema.parse(site(tank)).tanks?.[0].safeFillLitres).toBe(45_000);
  });

  it('leaves tanks out when none are sent', () => {
    expect(siteSchema.parse({ name: 'King St' }).tanks).toBeUndefined();
  });

  it.each([
    ['an empty list', site()],
    ['two tanks with one number', site(tank, { ...tank, product: 'DIESEL' })],
    ['safe fill above capacity', site({ ...tank, safeFillLitres: 60_000 })],
    ['a buffer as big as the safe fill', site({ ...tank, bufferLitres: 45_000 })],
    ['a negative buffer', site({ ...tank, bufferLitres: -1 })],
    ['an unknown product', site({ ...tank, product: 'E85' })],
  ])('rejects %s', (_, input) => {
    expect(siteSchema.safeParse(input).success).toBe(false);
  });
});

describe('registerSchema', () => {
  const body = { userId: 'someone', password: 'longenough', confirmPassword: 'longenough' };

  it('cannot make an administrator', () => {
    expect(registerSchema.safeParse({ ...body, userRole: UserRole.Admin }).success).toBe(false);
    expect(registerSchema.safeParse({ ...body, userRole: UserRole.Manager }).success).toBe(true);
  });
});
