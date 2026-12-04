import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { createAdministrationService } from '../services/administration.service.js';

type AdministrationService = ReturnType<typeof createAdministrationService>;

function subject(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(401, 'UNAUTHENTICATED');
  return value;
}

export function createAdministrationController(service: AdministrationService) {
  const listTeacherModules: RequestHandler = async (_req, res, next) => {
    try {
      res.json(await service.listTeacherModules(subject(res.locals.verifiedSub)));
    } catch (error) {
      next(error);
    }
  };
  const getTeacherModule: RequestHandler<{ moduleId: string }> = async (req, res, next) => {
    try {
      res.json(await service.getTeacherModule(
        subject(res.locals.verifiedSub),
        req.params.moduleId,
      ));
    } catch (error) {
      next(error);
    }
  };
  const createTeacherModule: RequestHandler = async (req, res, next) => {
    try {
      res.status(201).json(await service.createTeacherModule(subject(res.locals.verifiedSub), req.body));
    } catch (error) {
      next(error);
    }
  };
  const updateTeacherModule: RequestHandler<{ moduleId: string }> = async (req, res, next) => {
    try {
      res.json(await service.updateTeacherModule(
        subject(res.locals.verifiedSub),
        req.params.moduleId,
        req.body,
      ));
    } catch (error) {
      next(error);
    }
  };
  const publishTeacherModule: RequestHandler<{ moduleId: string }> = async (req, res, next) => {
    try {
      res.json(await service.publishTeacherModule(
        subject(res.locals.verifiedSub),
        req.params.moduleId,
      ));
    } catch (error) {
      next(error);
    }
  };
  return { listTeacherModules, getTeacherModule, createTeacherModule, updateTeacherModule, publishTeacherModule };
}
