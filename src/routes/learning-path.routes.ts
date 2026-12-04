import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createLearningPathController } from '../controllers/learning-path.controller.js';
import type { createLearningPathService } from '../services/learning-path.service.js';

export function createLearningPathRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createLearningPathService>): Router {
  const router = Router();
  router.get('/', requireAuthentication, createLearningPathController(service));
  return router;
}
