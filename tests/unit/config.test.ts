import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

describe('configuration', () => {
  it('starts in development without optional services', () => {
    expect(loadConfig({})).toMatchObject({ nodeEnv: 'development', port: 3000, host: '127.0.0.1', corsOrigins: [] });
  });

  it.each([
    { PORT: '0' },
    { PORT: 'invalid' },
    { NODE_ENV: 'invalid' },
    { CORS_ORIGINS: '*' },
    { CORS_ORIGINS: 'https://example.com/path' },
    { DATABASE_URL: 'https://example.com/' },
    { AUTH_DATABASE_URL: 'https://example.com/' },
    { NODE_ENV: 'production' },
    { NODE_ENV: 'production', DATABASE_URL: 'postgres://user@localhost/lawware', CORS_ORIGINS: 'https://example.com' },
  ])('rejects invalid or incomplete settings', input => {
    expect(() => loadConfig(input)).toThrow();
  });

  it('accepts separate PostgreSQL connections in production without an external identity provider', () => {
    expect(loadConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://runtime@localhost/lawware',
      AUTH_DATABASE_URL: 'postgresql://auth_runtime@localhost/lawware',
      CORS_ORIGINS: 'https://example.com',
    })).toMatchObject({ nodeEnv: 'production', authDatabaseUrl: 'postgresql://auth_runtime@localhost/lawware' });
  });
});
