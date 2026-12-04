import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createAchievementsController } from '../controllers/achievements.controller.js';
import type { createAchievementsService } from '../services/achievements.service.js';

export function createAchievementsRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createAchievementsService>): Router {
  const router = Router();
  router.get('/', requireAuthentication, createAchievementsController(service));
  return router;
}
