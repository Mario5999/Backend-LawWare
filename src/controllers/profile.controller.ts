import type { RequestHandler } from 'express';
import { HttpError } from '../shared/errors/http-error.js';
import type { ProfileService } from '../services/profile.service.js';

function verifiedSub(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(401, 'UNAUTHENTICATED');
  return value;
}

export function createProfileController(service: ProfileService) {
  const getCurrentProfile: RequestHandler = async (_req, res, next) => {
    try {
      res.json(await service.getCurrentProfile(verifiedSub(res.locals.verifiedSub)));
    } catch (error) {
      next(error);
    }
  };

  const updateCurrentProfile: RequestHandler = async (req, res, next) => {
    try {
      res.json(await service.updateCurrentProfile(verifiedSub(res.locals.verifiedSub), req.body));
    } catch (error) {
      next(error);
    }
  };

  return { getCurrentProfile, updateCurrentProfile };
}
