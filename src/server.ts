import 'dotenv/config';
import pino from 'pino';
import { loadConfig } from './config/env.js';
import { createPool } from './infrastructure/database/pool.js';
import { createApp } from './app.js';
import { closeServer } from './infrastructure/shutdown.js';

const logger = pino();
let config;
try {
  config = loadConfig(process.env);
} catch {
  logger.fatal({ event: 'configuration.invalid' });
  process.exit(1);
}

const databasePool = config.databaseUrl ? createPool(config.databaseUrl) : undefined;
const authUrl = config.authDatabaseUrl ?? config.databaseUrl;
const authPool = authUrl ? createPool(authUrl, 5) : undefined;
authPool?.on('error', () => logger.error({ event: 'auth_pool.idle_error' }));
databasePool?.on('error', () => logger.error({ event: 'database_pool.idle_error' }));

const app = createApp(config, {
  logger,
  ...(databasePool ? { databasePool } : {}),
  ...(authPool ? { authPool } : {}),
});
const server = app.listen(config.port, config.host, () => {
  logger.info({ event: 'server.listening', port: config.port });
});
server.on('error', () => {
  logger.fatal({ event: 'server.failed' });
  process.exitCode = 1;
  void shutdown();
});

let closing = false;
async function shutdown(): Promise<void> {
  if (closing) return;
  closing = true;
  try {
    await closeServer(server, [...(databasePool ? [databasePool] : []), ...(authPool ? [authPool] : [])]);
    logger.info({ event: 'server.stopped' });
  } catch {
    logger.error({ event: 'shutdown.failed' });
    process.exitCode = 1;
  }
}

process.once('SIGTERM', () => { void shutdown(); });
process.once('SIGINT', () => { void shutdown(); });
