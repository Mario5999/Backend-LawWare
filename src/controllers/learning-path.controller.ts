import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createLearningPathService } from '../services/learning-path.service.js';

type LearningPathService = ReturnType<typeof createLearningPathService>;

export function createLearningPathController(service: LearningPathService): RequestHandler {
  return async (_req, res, next) => {
    try {
      const userId = res.locals.verifiedSub;
      if (typeof userId !== 'string' || !userId) throw new HttpError(401, 'UNAUTHENTICATED');
      res.json(await service.getCurrentLearningPath(userId));
    } catch (error) {
      next(error);
    }
  };
}
