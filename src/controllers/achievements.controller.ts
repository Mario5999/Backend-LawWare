import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createAchievementsService } from '../services/achievements.service.js';

type AchievementsService = ReturnType<typeof createAchievementsService>;

export function createAchievementsController(service: AchievementsService): RequestHandler {
  return async (_req, res, next) => {
    try {
      const userId = res.locals.verifiedSub;
      if (typeof userId !== 'string' || !userId) throw new HttpError(401, 'UNAUTHENTICATED');
      res.json(await service.getCurrentAchievements(userId));
    } catch (error) {
      next(error);
    }
  };
}
