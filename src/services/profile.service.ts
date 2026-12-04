import { z } from 'zod';
import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { findActiveAccount } from '../repositories/auth.repository.js';
import { getProfile, updateProfile } from '../repositories/profile.repository.js';

const profileSchema = z.object({
  institucion: z.string().trim().min(1).max(180).nullable(),
  matricula: z.string().trim().min(1).max(100).nullable(),
  fotoPerfilRef: z.string().trim().min(1).max(2048)
    .refine(value => {
      try {
        return new URL(value).protocol === 'https:';
      } catch {
        return false;
      }
    }).nullable(),
}).strict();

export type ProfileService = ReturnType<typeof createProfileService>;

export function createProfileService(databasePool: pg.Pool | undefined) {
  function requirePool(): pg.Pool {
    if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
    return databasePool;
  }

  return {
    async getCurrentProfile(userId: string) {
      const pool = requirePool();
      const user = await findActiveAccount(pool, userId);
      const profile = await getProfile(pool, user.id_usuario);
      return { user, profile };
    },

    async updateCurrentProfile(userId: string, body: unknown) {
      const parsed = profileSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_PROFILE');
      const pool = requirePool();
      const user = await findActiveAccount(pool, userId);
      const { institucion, matricula, fotoPerfilRef } = parsed.data;
      const student = user.tipo_usuario === 'ESTUDIANTE';
      const teacher = user.tipo_usuario === 'MAESTRO' || user.tipo_usuario === 'MAESTRO_TI';
      const publicUser = user.tipo_usuario === 'PUBLICO_GENERAL';
      if ((student && (!institucion || !matricula)) ||
          (teacher && (!institucion || matricula !== null)) ||
          (publicUser && (institucion !== null || matricula !== null))) {
        throw new HttpError(400, 'INVALID_PROFILE');
      }
      const profile = await updateProfile(pool, user.id_usuario, {
        institution: institucion,
        studentId: matricula,
        photoReference: fotoPerfilRef,
      });
      return { user, profile };
    },
  };
}
