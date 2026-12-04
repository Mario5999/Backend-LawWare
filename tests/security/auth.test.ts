import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import * as authRepository from '../../src/repositories/auth.repository.js';

vi.mock('../../src/repositories/auth.repository.js', async importOriginal => ({
  ...await importOriginal<typeof authRepository>(),
  findSession: vi.fn(),
  deleteSession: vi.fn(),
}));
const logger = { info: vi.fn(), error: vi.fn() };
const config = loadConfig({ NODE_ENV: 'test' });
const bearer = 'Bearer ' + 'a'.repeat(43);

describe('sesiones propias', () => {
  it('rechaza tokens ausentes, con formato inválido o sin sesión vigente', async () => {
    const app = createApp(config, { logger, authPool: {} as pg.Pool });
    vi.mocked(authRepository.findSession).mockResolvedValue(undefined);
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer inválido')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', bearer)).status).toBe(401);
  });

  it('rechaza autoría cuando el backend no concedió el permiso y permite revocar la sesión', async () => {
    vi.mocked(authRepository.findSession).mockResolvedValue({
      id_usuario: 'a1000000-0000-4000-8000-000000000001',
      nombres: 'Docente', apellidos: 'Ficticio', correo: 'docente@example.test',
      tipo_usuario: 'MAESTRO_TI', estado: 'ACTIVO', fecha_registro: new Date(),
      ultimo_acceso_exitoso_en: new Date(), can_author: false,
    });
    const app = createApp(config, { logger, authPool: {} as pg.Pool });
    const session = await request(app).get('/api/v1/auth/me').set('Authorization', bearer);
    expect(session.status).toBe(200);
    expect(session.body).toMatchObject({ authenticated: true, canAuthor: false });
    const create = await request(app).post('/api/v1/teacher/modules').set('Authorization', bearer);
    expect(create.status).toBe(403);
    expect((await request(app).post('/api/v1/auth/logout').set('Authorization', bearer)).status).toBe(204);
    expect(authRepository.deleteSession).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^[0-9a-f]{64}$/));
  });
});
