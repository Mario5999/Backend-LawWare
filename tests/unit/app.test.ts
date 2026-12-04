import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';

const logger = { info: vi.fn(), error: vi.fn() };

describe('base HTTP application', () => {
  it('reports process health without claiming database readiness', async () => {
    const response = await request(createApp(loadConfig({ NODE_ENV: 'test' }), { logger })).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('mounts the module route behind server-side authentication', async () => {
    const response = await request(createApp(loadConfig({ NODE_ENV: 'test' }), { logger }))
      .get('/api/v1/modules');

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('UNAUTHENTICATED');
    expect(response.headers['www-authenticate']).toBe('Bearer');
  });

  it('mounts each data route behind authentication without exposing data', async () => {
    const app = createApp(loadConfig({ NODE_ENV: 'test' }), { logger });
    const responses = [
      request(app).get('/api/v1/me/profile'),
      request(app).patch('/api/v1/me/profile'),
      request(app).get('/api/v1/modules/module-1'),
      request(app).get('/api/v1/modules/module-1/lessons'),
      request(app).get('/api/v1/lessons/lesson-1'),
      request(app).put('/api/v1/lessons/lesson-1/progress'),
      request(app).get('/api/v1/me/learning-path'),
      request(app).get('/api/v1/cases/case-1'),
      request(app).post('/api/v1/cases/case-1/decisions'),
      request(app).get('/api/v1/me/achievements'),
      request(app).get('/api/v1/me/dashboard'),
      request(app).get('/api/v1/teacher/modules'),
      request(app).post('/api/v1/teacher/modules'),
      request(app).patch('/api/v1/teacher/modules/module-1'),
      request(app).post('/api/v1/teacher/modules/module-1/publish'),
    ];

    for (const pendingResponse of responses) {
      const response = await pendingResponse;
      expect(response.status).toBe(401);
      expect(response.body.error).toBe('UNAUTHENTICATED');
    }
  });

  it('keeps unknown and static legal paths outside the API', async () => {
    const app = createApp(loadConfig({ NODE_ENV: 'test' }), { logger });
    const unknown = await request(app).get('/api/v1/unknown');
    const privacy = await request(app).get('/api/v1/privacy/consents');
    const legal = await request(app).get('/api/v1/legal/current');

    expect(unknown.status).toBe(404);
    expect(unknown.body.error).toBe('NOT_FOUND');
    expect(privacy.status).toBe(404);
    expect(privacy.body.error).toBe('NOT_FOUND');
    expect(legal.status).toBe(503);
    expect(legal.body.error).toBe('DATABASE_UNAVAILABLE');
  });

  it('does not expose demo endpoints in the test environment', async () => {
    const app = createApp(loadConfig({ NODE_ENV: 'test' }), { logger });
    const base = '/api/v1/demo/aprendizaje';
    const options = await request(app).get(base + '/caso');
    const result = await request(app).post(base + '/resultado').send({ optionId: 'b' });

    expect(options.status).toBe(404);
    expect(options.body.error).toBe('NOT_FOUND');
    expect(result.status).toBe(404);
    expect(result.body.error).toBe('NOT_FOUND');
  });

  it('does not mount educational demo endpoints in production', async () => {
    const app = createApp({ ...loadConfig({ NODE_ENV: 'test' }), nodeEnv: 'production' }, { logger });
    expect((await request(app).get('/api/v1/demo/aprendizaje/caso')).status).toBe(404);
  });
});
