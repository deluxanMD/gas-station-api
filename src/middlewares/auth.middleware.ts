import type { NextFunction, Request, Response } from 'express';
import { AuthScheme } from '@/constants/auth.constants';
import type { UserRole } from '@/constants/role.constants';
import { verifyAccessToken } from '@/services/token.service';
import type { AuthenticatedUser } from '@/types/auth.types';
import { httpError } from '@/utils/httpError';

/** Rejects requests without a valid `Authorization: Bearer <token>` (401); the verified user is left in `res.locals.user`. */
export const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const header = req.headers.authorization;
    const prefix = `${AuthScheme.Bearer} `;
    if (!header?.startsWith(prefix)) {
      throw httpError(401, 'Authentication required');
    }
    const token = header.slice(prefix.length).trim();
    if (!token) throw httpError(401, 'Authentication required');

    res.locals.user = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
};

/** Lets only the given roles through (403 otherwise). Must run after `requireAuth`. */
export const requireRole =
  (...roles: UserRole[]) =>
  (_req: Request, res: Response, next: NextFunction): void => {
    const user = res.locals.user as AuthenticatedUser | undefined;
    if (!user?.userRole || !roles.includes(user.userRole)) {
      next(httpError(403, 'Your role is not allowed to do this'));
      return;
    }
    next();
  };
