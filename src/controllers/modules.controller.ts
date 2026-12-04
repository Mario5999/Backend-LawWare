import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createModulesService } from '../services/modules.service.js';

type ModulesService = ReturnType<typeof createModulesService>;

function subject(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(401, 'UNAUTHENTICATED');
  return value;
}

export function createModulesController(service: ModulesService) {
  const listModules: RequestHandler = async (_req, res, next) => {
    try {
      res.json(await service.listModules(subject(res.locals.verifiedSub)));
    } catch (error) {
      next(error);
    }
  };
  const getModule: RequestHandler<{ moduleId: string }> = async (req, res, next) => {
    try {
      res.json(await service.getModule(subject(res.locals.verifiedSub), req.params.moduleId));
    } catch (error) {
      next(error);
    }
  };
  const listModuleLessons: RequestHandler<{ moduleId: string }> = async (req, res, next) => {
    try {
      res.json(await service.listModuleLessons(subject(res.locals.verifiedSub), req.params.moduleId));
    } catch (error) {
      next(error);
    }
  };
  return { listModules, getModule, listModuleLessons };
}
