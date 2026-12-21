import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '@/constants/role.constants';
import {
  assignTillSlotSchema,
  claimTillSlotSchema,
  listAssignmentsQuerySchema,
} from '@/schemas/shiftAssignment.schema';
import { findDbUserId, listCashiers } from '@/services/auth.service';
import { assignTillSlot, claimTillSlot, getAssignments } from '@/services/shiftAssignment.service';
import type { AuthenticatedUser } from '@/types/auth.types';
import { httpError } from '@/utils/httpError';
import { validationError } from '@/utils/validationError';

const send = (res: Response, data: unknown): void => {
  res.status(200).json({ status: 'success', data, timestamp: new Date().toISOString() });
};

// A cashier only ever sees their own assignments.
const ownIdFilter = async (user: AuthenticatedUser): Promise<number | undefined> => {
  if (user.userRole !== UserRole.Cashier) return undefined;
  const id = user.id ?? (await findDbUserId(user.userId));
  if (!id) throw httpError(401, 'Authentication required');
  return id;
};

export const list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = listAssignmentsQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);

    const userId = await ownIdFilter(res.locals.user as AuthenticatedUser);
    send(res, await getAssignments({ ...parsed.data, userId }));
  } catch (error) {
    next(error);
  }
};

export const cashiers = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    send(res, await listCashiers());
  } catch (error) {
    next(error);
  }
};

export const assign = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = assignTillSlotSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    const { userId } = res.locals.user as AuthenticatedUser;
    await assignTillSlot({ ...parsed.data, updatedBy: userId });
    send(res, null);
  } catch (error) {
    next(error);
  }
};

export const claim = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = claimTillSlotSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    const user = res.locals.user as AuthenticatedUser;
    const userId = await ownIdFilter(user);
    if (userId === undefined) throw httpError(403, 'Only cashiers can take a till');
    await claimTillSlot({ ...parsed.data, userId, updatedBy: user.userId });
    send(res, null);
  } catch (error) {
    next(error);
  }
};
