import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createCasesService } from '../services/cases.service.js';

type CasesService = ReturnType<typeof createCasesService>;

function subject(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(401, 'UNAUTHENTICATED');
  return value;
}

export function createCasesController(service: CasesService) {
  const getCase: RequestHandler<{ caseId: string }> = async (req, res, next) => {
    try {
      res.json(await service.getCase(subject(res.locals.verifiedSub), req.params.caseId));
    } catch (error) {
      next(error);
    }
  };
  const submitCaseDecision: RequestHandler<{ caseId: string }> = async (req, res, next) => {
    try {
      res.json(await service.submitDecision(
        subject(res.locals.verifiedSub),
        req.params.caseId,
        req.body,
      ));
    } catch (error) {
      next(error);
    }
  };
  return { getCase, submitCaseDecision };
}
