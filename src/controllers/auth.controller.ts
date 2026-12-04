import type { RequestHandler } from 'express';
import type { AuthService } from '../services/auth.service.js';

export function createAuthController(service: AuthService) {
  const getCurrentSession: RequestHandler = (_req, res) => {
    res.json({ authenticated: true, user: res.locals.account, canAuthor: res.locals.canAuthor });
  };
  const register: RequestHandler = async (req, res) => {
    res.status(201).json({ user: await service.register(req.body) });
  };
  const login: RequestHandler = async (req, res) => {
    res.json(await service.login(req.body));
  };
  const logout: RequestHandler = async (_req, res) => {
    await service.logout(res.locals.sessionToken);
    res.sendStatus(204);
  };
  return { getCurrentSession, register, login, logout };
}
