import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createDashboardController } from '../controllers/dashboard.controller.js';
import type { createDashboardService } from '../services/dashboard.service.js';

export function createDashboardRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createDashboardService>): Router {
  const router = Router();
  router.get('/', requireAuthentication, createDashboardController(service));
  return router;
}
