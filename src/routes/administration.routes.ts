import { Router } from 'express';
import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import { createAdministrationController } from '../controllers/administration.controller.js';
import type { createAdministrationService } from '../services/administration.service.js';

export function createAdministrationRoutes(requireAuthentication: RequestHandler, service: ReturnType<typeof createAdministrationService>): Router {
  const router = Router();
  const requireAuthor: RequestHandler = (_req, res, next) => {
    if (!res.locals.canAuthor) return next(new HttpError(403, 'TEACHER_ACCESS_REQUIRED'));
    next();
  };
  router.use(requireAuthentication, requireAuthor);
  const controller = createAdministrationController(service);
  router.get('/', controller.listTeacherModules);
  router.get('/:moduleId', controller.getTeacherModule);
  router.post('/', controller.createTeacherModule);
  router.patch('/:moduleId', controller.updateTeacherModule);
  router.post('/:moduleId/publish', controller.publishTeacherModule);
  return router;
}
