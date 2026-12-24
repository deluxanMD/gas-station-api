import type { NextFunction, Request, Response } from 'express';
import { registerTillSchema } from '@/schemas/till.schema';
import { listTills, registerTill } from '@/services/till.service';
import type { AuthenticatedUser } from '@/types/auth.types';
import { validationError } from '@/utils/validationError';

export const list = (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'success',
    data: listTills(),
    timestamp: new Date().toISOString(),
  });
};

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = registerTillSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    const { userId } = res.locals.user as AuthenticatedUser;
    const till = await registerTill(parsed.data.deviceId, userId);
    res.status(200).json({
      status: 'success',
      data: till,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};
