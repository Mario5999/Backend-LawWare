import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createDashboardService } from '../services/dashboard.service.js';

type DashboardService = ReturnType<typeof createDashboardService>;

export function createDashboardController(service: DashboardService): RequestHandler {
  return async (_req, res, next) => {
    try {
      const userId = res.locals.verifiedSub;
      if (typeof userId !== 'string' || !userId) throw new HttpError(401, 'UNAUTHENTICATED');
      res.json(await service.getCurrentDashboard(userId));
    } catch (error) {
      next(error);
    }
  };
}
