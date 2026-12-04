import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { createSession, deleteSession, findLoginCredential, findSession, registerAccount } from '../repositories/auth.repository.js';

const email = z.string().trim().email().max(320).toLowerCase();
const bcryptLimit = (password: string) => Buffer.byteLength(password, 'utf8') <= 72;
const loginSchema = z.strictObject({
  email,
  password: z.string().min(1).max(72).refine(bcryptLimit),
});
const registrationSchema = z.strictObject({
  email,
  password: z.string().min(12).max(72).refine(bcryptLimit),
  nombres: z.string().trim().min(1).max(150),
  apellidos: z.string().trim().min(1).max(150),
  tipoUsuario: z.enum(['ESTUDIANTE', 'MAESTRO', 'MAESTRO_TI', 'PUBLICO_GENERAL']),
  institucion: z.string().trim().min(1).max(180).nullable(),
  matricula: z.string().trim().min(1).max(100).nullable(),
  avisoPrivacidadId: z.uuid(),
  terminosVersionId: z.uuid(),
  aceptaAvisoPrivacidad: z.literal(true),
  aceptaTerminos: z.literal(true),
});

const bcryptCost = 12;
let dummyHash: Promise<string> | undefined;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export type AuthService = ReturnType<typeof createAuthService>;

export function createAuthService(authPool: pg.Pool | undefined) {
  function requirePool(): pg.Pool {
    if (!authPool) throw new HttpError(503, 'AUTH_UNAVAILABLE');
    return authPool;
  }

  return {
    async register(body: unknown) {
      const parsed = registrationSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_REGISTRATION');

      const input = parsed.data;
      const student = input.tipoUsuario === 'ESTUDIANTE';
      const publicUser = input.tipoUsuario === 'PUBLICO_GENERAL';
      if ((!publicUser && !input.institucion) || (student && !input.matricula) ||
          (!student && input.matricula !== null) || (publicUser && input.institucion !== null)) {
        throw new HttpError(400, 'INVALID_REGISTRATION');
      }

      const pool = requirePool();
      const passwordHash = await bcrypt.hash(input.password, bcryptCost);
      return registerAccount(pool, {
        passwordHash,
        email: input.email,
        firstName: input.nombres,
        lastName: input.apellidos,
        userType: input.tipoUsuario,
        institution: input.institucion,
        studentId: input.matricula,
        privacyNoticeId: input.avisoPrivacidadId,
        termsVersionId: input.terminosVersionId,
      });
    },

    async login(body: unknown) {
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_CREDENTIAL_INPUT');

      const pool = requirePool();
      const credential = await findLoginCredential(pool, parsed.data.email);
      const hash = credential?.password_hash ?? await (dummyHash ??= bcrypt.hash(randomBytes(32).toString('hex'), bcryptCost));
      const matched = await bcrypt.compare(parsed.data.password, hash);
      if (!credential || !matched) throw new HttpError(401, 'INVALID_CREDENTIALS');

      const token = randomBytes(32).toString('base64url');
      const session = await createSession(pool, credential.id_usuario, credential.password_hash, digest(token));
      return { ...session, token };
    },

    async getSession(token: string) {
      return findSession(requirePool(), digest(token));
    },

    async logout(token: string) {
      await deleteSession(requirePool(), digest(token));
    },
  };
}
