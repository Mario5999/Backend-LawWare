import { Router } from 'express';
import type { PrivacyService } from '../services/privacy.service.js';

export function createLegalRoutes(service: PrivacyService): Router {
  const router = Router();
  router.get('/current', async (_req, res, next) => {
    try {
      res.json(await service.getCurrentDocuments());
    } catch (error) {
      next(error);
    }
  });
  return router;
}
