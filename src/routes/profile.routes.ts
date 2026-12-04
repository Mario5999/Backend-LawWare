import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createProfileController } from '../controllers/profile.controller.js';
import type { ProfileService } from '../services/profile.service.js';

export function createProfileRoutes(requireAuthentication: RequestHandler, service: ProfileService): Router {
  const router = Router();
  const controller = createProfileController(service);
  router.get('/', requireAuthentication, controller.getCurrentProfile);
  router.patch('/', requireAuthentication, controller.updateCurrentProfile);
  return router;
}
