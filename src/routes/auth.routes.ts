import { Router, type RequestHandler } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import type { AuthService } from '../services/auth.service.js';

export function createAuthRoutes(requireAuthentication: RequestHandler, service: AuthService): Router {
  const router = Router();
  const controller = createAuthController(service);
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.get('/me', requireAuthentication, controller.getCurrentSession);
  router.post('/logout', requireAuthentication, controller.logout);
  return router;
}
