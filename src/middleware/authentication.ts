import type { RequestHandler } from 'express';
import type { AuthService } from '../services/auth.service.js';
import { HttpError } from '../shared/errors/http-error.js';

export function authenticate(service: AuthService): RequestHandler {
  return async (req, res, next) => {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.header('authorization') ?? '');
    if (!match?.[1]) return next(new HttpError(401, 'UNAUTHENTICATED'));

    try {
      const session = await service.getSession(match[1]);
      if (!session) throw new HttpError(401, 'UNAUTHENTICATED');

      const { can_author: canAuthor, ...account } = session;
      res.locals.verifiedSub = account.id_usuario;
      res.locals.account = account;
      res.locals.canAuthor = canAuthor;
      res.locals.sessionToken = match[1];
      next();
    } catch (error) {
      next(error);
    }
  };
}
