import { Router } from 'express';
import { z } from 'zod';
import { learningDemoService } from '../services/learning-demo.service.js';
import { HttpError } from '../shared/errors/http-error.js';

const decisionSchema = z.strictObject({ optionId: z.enum(['a', 'b', 'c', 'd']) });

export function createLearningDemoRoutes(): Router {
  const router = Router();
  router.get('/ruta', (_req, res) => { res.json(learningDemoService.learningPath()); });
  router.get('/leccion', (_req, res) => { res.json(learningDemoService.lesson()); });
  router.get('/caso', (_req, res) => { res.json(learningDemoService.case()); });
  router.post('/resultado', (req, res) => {
    const data = decisionSchema.safeParse(req.body);
    if (!data.success) throw new HttpError(400, 'INVALID_DECISION');

    res.json(learningDemoService.evaluate(data.data.optionId));
  });
  return router;
}
