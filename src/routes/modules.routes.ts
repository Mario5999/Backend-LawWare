import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createModulesController } from '../controllers/modules.controller.js';
import type { createModulesService } from '../services/modules.service.js';

export function createModulesRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createModulesService>): Router {
  const router = Router();
  const controller = createModulesController(service);
  router.get('/public', async (_req, res) => {
    res.json(await service.listPublicModules());
  });
  router.get('/', requireAuthentication, controller.listModules);
  router.get('/:moduleId/lessons', requireAuthentication, controller.listModuleLessons);
  router.get('/:moduleId', requireAuthentication, controller.getModule);
  return router;
}
