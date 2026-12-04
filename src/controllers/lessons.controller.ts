import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createLessonsService } from '../services/lessons.service.js';

type LessonsService = ReturnType<typeof createLessonsService>;

function subject(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(401, 'UNAUTHENTICATED');
  return value;
}

export function createLessonsController(service: LessonsService) {
  const getLesson: RequestHandler<{ lessonId: string }> = async (req, res, next) => {
    try {
      res.json(await service.getLesson(subject(res.locals.verifiedSub), req.params.lessonId));
    } catch (error) {
      next(error);
    }
  };
  const updateLessonProgress: RequestHandler<{ lessonId: string }> = async (req, res, next) => {
    try {
      res.json(await service.updateLessonProgress(
        subject(res.locals.verifiedSub),
        req.params.lessonId,
        req.body,
      ));
    } catch (error) {
      next(error);
    }
  };
  return { getLesson, updateLessonProgress };
}
