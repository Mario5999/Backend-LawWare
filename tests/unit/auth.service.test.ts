import type pg from 'pg';
import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuthService } from '../../src/services/auth.service.js';
import * as repository from '../../src/repositories/auth.repository.js';

vi.mock('../../src/repositories/auth.repository.js');
const pool = {} as pg.Pool;
const service = createAuthService(pool);
const password = 'frase-ficticia-para-prueba';
const registration = {
  email: ' NUEVA@example.test ', password, nombres: 'Alex', apellidos: 'Ejemplo',
  tipoUsuario: 'PUBLICO_GENERAL', institucion: null, matricula: null,
  avisoPrivacidadId: 'a9000000-0000-4000-8000-000000000001',
  terminosVersionId: 'aa000000-0000-4000-8000-000000000001',
  aceptaAvisoPrivacidad: true, aceptaTerminos: true,
};

beforeEach(() => vi.resetAllMocks());

describe('registro e inicio de sesión propios', () => {
  it('normaliza el correo y solo entrega al repositorio un hash bcrypt', async () => {
    await service.register(registration);
    const record = vi.mocked(repository.registerAccount).mock.calls[0]![1];
    expect(record.email).toBe('nueva@example.test');
    expect(record).not.toHaveProperty('password');
    expect(await bcrypt.compare(password, record.passwordHash)).toBe(true);
  });

  it('exige las dos aceptaciones y valida el límite en bytes de bcrypt', async () => {
    for (const input of [{ aceptaTerminos: false }, { password: '😀'.repeat(19) }, { matricula: '00-1' }]) {
      await expect(service.register({ ...registration, ...input })).rejects.toMatchObject({ status: 400 });
    }
    expect(repository.registerAccount).not.toHaveBeenCalled();
  });

  it('emite una sesión solo con contraseña correcta y persiste su hash', async () => {
    const hash = await bcrypt.hash(password, 4);
    vi.mocked(repository.findLoginCredential).mockResolvedValue({ id_usuario: 'id-ficticio', password_hash: hash });
    vi.mocked(repository.createSession).mockResolvedValue({ user: {} as repository.AccountRecord, expiresAt: new Date() });
    await expect(service.login({ email: registration.email, password: 'equivocada' })).rejects.toMatchObject({ status: 401 });
    const result = await service.login({ email: registration.email, password });
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(repository.createSession).toHaveBeenCalledOnce();
    expect(repository.createSession).toHaveBeenCalledWith(pool, 'id-ficticio', hash, expect.stringMatching(/^[0-9a-f]{64}$/));
  });
});
