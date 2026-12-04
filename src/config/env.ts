import { z } from 'zod';

const nonempty = z.string().trim().min(1).optional();
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.enum(['127.0.0.1', '::1', '0.0.0.0', '::']).default('127.0.0.1'),
  CORS_ORIGINS: z.string().default(''),
  DATABASE_URL: nonempty,
  AUTH_DATABASE_URL: nonempty,
  XP_PER_LESSON_COMPLETION: z.coerce.number().int().min(0).max(100000).default(0),
  XP_PER_CASE_COMPLETION: z.coerce.number().int().min(0).max(100000).default(0),
  XP_PER_MODULE_COMPLETION: z.coerce.number().int().min(0).max(100000).default(0),
});

export type AppConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: '127.0.0.1' | '::1' | '0.0.0.0' | '::';
  corsOrigins: string[];
  databaseUrl?: string;
  authDatabaseUrl?: string;
  xpRewards: {
    lessonCompletion: number;
    caseCompletion: number;
    moduleCompletion: number;
  };
};

function clean(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined;
}

function parseOrigin(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Origen CORS inválido');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value || url.username || url.password) {
    throw new Error('Origen CORS inválido');
  }
  return url;
}

function parseDatabaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('URL PostgreSQL inválida');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === '/') {
    throw new Error('URL PostgreSQL inválida');
  }
  return url;
}

export function loadConfig(source: NodeJS.ProcessEnv): AppConfig {
  const input = Object.fromEntries(Object.entries(source).map(([key, value]) => [key, clean(value)]));
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error('Configuración de entorno inválida');

  const env = parsed.data;
  const corsOrigins = env.CORS_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean);
  corsOrigins.forEach(parseOrigin);

  if (env.DATABASE_URL) parseDatabaseUrl(env.DATABASE_URL);
  if (env.AUTH_DATABASE_URL) parseDatabaseUrl(env.AUTH_DATABASE_URL);
  if (env.NODE_ENV === 'production' && (!env.DATABASE_URL || !env.AUTH_DATABASE_URL || corsOrigins.length === 0)) {
    throw new Error('Configuraci?n de producci?n incompleta');
  }

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    host: env.HOST,
    corsOrigins,
    xpRewards: {
      lessonCompletion: env.XP_PER_LESSON_COMPLETION,
      caseCompletion: env.XP_PER_CASE_COMPLETION,
      moduleCompletion: env.XP_PER_MODULE_COMPLETION,
    },
    ...(env.DATABASE_URL ? { databaseUrl: env.DATABASE_URL } : {}),
    ...(env.AUTH_DATABASE_URL ? { authDatabaseUrl: env.AUTH_DATABASE_URL } : {}),
  };
}
