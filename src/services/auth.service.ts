import argon2 from 'argon2';
import { PG_UNIQUE_VIOLATION } from '@/constants/database.constants';
import { pool } from '@/config/database';
import { UserRole } from '@/constants/role.constants';
import type { Cashier } from '@/types/shiftAssignment.types';
import type { LoginUser, RegisterInput, UserRow } from '@/types/auth.types';
import { httpError } from '@/utils/httpError';

export const registerUser = async ({
  userId,
  password,
  userRole,
  updatedAt,
  updatedBy,
}: RegisterInput): Promise<void> => {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  try {
    await pool.query(
      'INSERT INTO users (user_id, password_hash, user_role, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5)',
      [userId, passwordHash, userRole, updatedAt ?? null, updatedBy ?? null],
    );
  } catch (error) {
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      throw httpError(409, 'User ID is already taken');
    }
    throw error;
  }
};

/** Creates the administrator of a database that has none; every later account is registered by an administrator. */
export const createFirstAdmin = async (userId: string, password: string): Promise<void> => {
  const { rows } = await pool.query('SELECT 1 FROM users WHERE user_role = $1 LIMIT 1', [
    UserRole.Admin,
  ]);
  if (rows.length > 0) throw httpError(409, 'An administrator already exists');
  await registerUser({ userId, password, userRole: UserRole.Admin });
};

export const verifyUser = async (userId: string, password: string): Promise<LoginUser | null> => {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, user_id, password_hash, user_role FROM users WHERE user_id = $1',
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  if (!(await argon2.verify(row.password_hash, password))) return null;
  return { id: row.id, userId: row.user_id, userRole: row.user_role };
};

/** `users.id` for a login name (the token subject); null when the user no longer exists. */
export const findDbUserId = async (userId: string): Promise<number | null> => {
  const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE user_id = $1', [
    userId,
  ]);
  return rows[0]?.id ?? null;
};

/** Everyone with the cashier role, for the shift roster. */
export const listCashiers = async (): Promise<Cashier[]> => {
  const { rows } = await pool.query<{ id: number; user_id: string }>(
    'SELECT id, user_id FROM users WHERE user_role = $1 ORDER BY user_id',
    [UserRole.Cashier],
  );
  return rows.map((row) => ({ id: row.id, userName: row.user_id }));
};
