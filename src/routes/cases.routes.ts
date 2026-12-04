import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createCasesController } from '../controllers/cases.controller.js';
import type { createCasesService } from '../services/cases.service.js';

export function createCasesRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createCasesService>): Router {
  const router = Router();
  const controller = createCasesController(service);
  router.get('/:caseId', requireAuthentication, controller.getCase);
  router.post('/:caseId/decisions', requireAuthentication, controller.submitCaseDecision);
  return router;
}
