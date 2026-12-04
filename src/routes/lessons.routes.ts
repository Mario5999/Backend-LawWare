import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createLessonsController } from '../controllers/lessons.controller.js';
import type { createLessonsService } from '../services/lessons.service.js';

export function createLessonsRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createLessonsService>): Router {
  const router = Router();
  const controller = createLessonsController(service);
  router.get('/:lessonId', requireAuthentication, controller.getLesson);
  router.put('/:lessonId/progress', requireAuthentication, controller.updateLessonProgress);
  return router;
}
