import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedUser } from '@/types/auth.types';
import {
  assignShiftTillSchema,
  closeShiftBodySchema,
  consolidatedShiftsSchema,
  createShiftSchema,
  currentShiftQuerySchema,
  listShiftsQuerySchema,
  shiftIdParamSchema,
} from '@/schemas/shift.schema';
import {
  assignShiftTill,
  closeShift,
  consolidateShifts,
  createShift,
  getShiftsForDay,
  getCurrentShift,
  getShiftById,
} from '@/services/shift.service';
import { validationError } from '@/utils/validationError';

export const create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = createShiftSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    const { shift, created } = await createShift(parsed.data);
    res.status(created ? 201 : 200).json({
      status: 'success',
      data: shift,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = shiftIdParamSchema.safeParse(req.params);
    if (!parsed.success) throw validationError(parsed.error);

    const shift = await getShiftById(parsed.data.id);
    res.status(200).json({
      status: 'success',
      data: shift,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrent = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = currentShiftQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);

    const shift = await getCurrentShift(parsed.data.userId);
    res.status(200).json({
      status: 'success',
      data: shift,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const listShifts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = listShiftsQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);

    const shifts = await getShiftsForDay(parsed.data);
    res.status(200).json({
      status: 'success',
      data: shifts,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const consolidated = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = consolidatedShiftsSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);

    const data = await consolidateShifts(parsed.data.shiftIds);
    res.status(200).json({
      status: 'success',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const close = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsed = shiftIdParamSchema.safeParse(req.params);
    if (!parsed.success) throw validationError(parsed.error);

    const body = closeShiftBodySchema.safeParse(req.body ?? {});
    if (!body.success) throw validationError(body.error);

    const shift = await closeShift(parsed.data.id, body.data.endTime);
    res.status(200).json({
      status: 'success',
      data: shift,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

export const assignTill = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = shiftIdParamSchema.safeParse(req.params);
    if (!params.success) throw validationError(params.error);

    const body = assignShiftTillSchema.safeParse(req.body);
    if (!body.success) throw validationError(body.error);

    const { userId } = res.locals.user as AuthenticatedUser;
    const shift = await assignShiftTill({
      id: params.data.id,
      tillNumber: body.data.tillNumber,
      updatedBy: userId,
    });
    res.status(200).json({
      status: 'success',
      data: shift,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};
