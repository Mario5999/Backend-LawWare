import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pino from 'pino';
import type { AppConfig } from './config/env.js';
import { requestContext } from './middleware/request-context.js';
import { errorHandler, type SecurityLogger } from './middleware/error-handler.js';
import { HttpError } from './shared/errors/http-error.js';
import { createApiRoutes } from './routes/api.routes.js';
import type pg from 'pg';

type AppDependencies = {
  logger?: SecurityLogger;
  authPool?: pg.Pool;
  databasePool?: pg.Pool;
};

export function createApp(config: AppConfig, deps: AppDependencies = {}): express.Express {
  const app = express();
  const logger = deps.logger ?? pino({ level: 'info' });

  app.disable('x-powered-by');
  app.use(requestContext);
  app.use((req, res, next) => {
    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].includes(req.method) ? req.method : 'OTHER';
    res.once('finish', () => logger.info({
      event: 'request.completed',
      method,
      status: res.statusCode,
      request_id: res.locals.requestId,
      correlation_id: res.locals.correlationId,
    }));
    next();
  });
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      callback(null, !!origin && config.corsOrigins.includes(origin));
    },
  }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/', (_req, res) => {
    res.type('text/plain').send('Backend funcionando correctamente');
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v1', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/v1', createApiRoutes(config, {
    ...(deps.databasePool ? { databasePool: deps.databasePool } : {}),
    ...(deps.authPool ? { authPool: deps.authPool } : {}),
  }));
  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND')));
  app.use(errorHandler(logger));
  return app;
}
