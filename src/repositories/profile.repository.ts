import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { withServiceTransaction } from '../infrastructure/database/service-transaction.js';

export type ProfileRecord = {
  institucion_educativa: string | null;
  matricula: string | null;
  foto_perfil_ref: string | null;
  fecha_actualizacion: Date;
  acepta_aviso_privacidad: boolean;
  acepta_terminos_condiciones: boolean;
};

export type ProfileUpdate = {
  institution: string | null;
  studentId: string | null;
  photoReference: string | null;
};

export async function getProfile(pool: pg.Pool, userId: string): Promise<ProfileRecord> {
  const profile = await withServiceTransaction(pool, 'profile', userId, async client => {
    const result = await client.query<Omit<ProfileRecord, 'acepta_aviso_privacidad' | 'acepta_terminos_condiciones'>>(
      `SELECT institucion_educativa, matricula, foto_perfil_ref, fecha_actualizacion
       FROM lawware.perfil_usuario
       WHERE id_usuario = $1`,
      [userId],
    );
    const profile = result.rows[0];
    if (!profile) throw new HttpError(404, 'PROFILE_NOT_FOUND');
    return profile;
  });
  const legalStatus = await withServiceTransaction(pool, 'app', userId, client =>
    client.query<{ acepta_aviso_privacidad: boolean; acepta_terminos_condiciones: boolean }>(
      `SELECT
         EXISTS (
           SELECT 1 FROM lawware.aceptacion_aviso_privacidad
           WHERE id_usuario = lawware.fn_app_user_id()
         ) AS acepta_aviso_privacidad,
         EXISTS (
           SELECT 1 FROM lawware.aceptacion_terminos_condiciones
           WHERE id_usuario = lawware.fn_app_user_id()
         ) AS acepta_terminos_condiciones`,
    ),
  );
  return {
    ...profile,
    acepta_aviso_privacidad: legalStatus.rows[0]?.acepta_aviso_privacidad ?? false,
    acepta_terminos_condiciones: legalStatus.rows[0]?.acepta_terminos_condiciones ?? false,
  };
}

export async function updateProfile(
  pool: pg.Pool,
  userId: string,
  input: ProfileUpdate,
): Promise<ProfileRecord> {
  return withServiceTransaction(pool, 'profile', userId, async client => {
    const result = await client.query<ProfileRecord>(
      `UPDATE lawware.perfil_usuario
       SET institucion_educativa = $2, matricula = $3, foto_perfil_ref = $4
       WHERE id_usuario = $1
       RETURNING institucion_educativa, matricula, foto_perfil_ref, fecha_actualizacion`,
      [userId, input.institution, input.studentId, input.photoReference],
    );
    const profile = result.rows[0];
    if (!profile) throw new HttpError(404, 'PROFILE_NOT_FOUND');
    return profile;
  });
}
