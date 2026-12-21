import type { NextFunction, Request, Response } from 'express';
import { approveShiftSchema, listApprovalsQuerySchema } from '@/schemas/shiftApproval.schema';
import { approveShift, getApprovals } from '@/services/shiftApproval.service';
import { validationError } from '@/utils/validationError';

const send = (res: Response, status: number, data: unknown): void => {
  res.status(status).json({ status: 'success', data, timestamp: new Date().toISOString() });
};

export const list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = listApprovalsQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);

    send(res, 200, await getApprovals(parsed.data));
  } catch (error) {
    next(error);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = approveShiftSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    send(res, 201, await approveShift(parsed.data));
  } catch (error) {
    next(error);
  }
};
