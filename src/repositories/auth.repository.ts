import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { withServiceTransaction } from '../infrastructure/database/service-transaction.js';

export type RegistrationRecord = {
  passwordHash: string;
  email: string;
  firstName: string;
  lastName: string;
  userType: 'ESTUDIANTE' | 'MAESTRO' | 'MAESTRO_TI' | 'PUBLICO_GENERAL';
  institution: string | null;
  studentId: string | null;
  privacyNoticeId: string;
  termsVersionId: string;
};

export type AccountRecord = {
  id_usuario: string;
  nombres: string;
  apellidos: string;
  correo: string;
  tipo_usuario: RegistrationRecord['userType'];
  estado: string;
  fecha_registro: Date;
  ultimo_acceso_exitoso_en: Date | null;
};

export async function registerAccount(pool: pg.Pool, input: RegistrationRecord): Promise<AccountRecord> {
  return withServiceTransaction(pool, 'auth', undefined, async client => {
    const created = await client.query<AccountRecord>(
      `INSERT INTO lawware.usuario
        (password_hash, password_updated_at, nombres, apellidos, correo, tipo_usuario, estado)
       VALUES ($1, clock_timestamp(), $2, $3, $4, $5, 'PENDIENTE_REGISTRO')
       RETURNING id_usuario, nombres, apellidos, correo, tipo_usuario, estado,
         fecha_registro, ultimo_acceso_exitoso_en`,
      [input.passwordHash, input.firstName, input.lastName, input.email, input.userType],
    );
    const account = created.rows[0];
    if (!account) throw new Error('La base de datos no devolvió la cuenta creada');

    await client.query(
      `INSERT INTO lawware.perfil_usuario
        (id_usuario, institucion_educativa, matricula)
       VALUES ($1, $2, $3)`,
      [account.id_usuario, input.institution, input.studentId],
    );

    await client.query("SELECT set_config('app.user_id', $1, true)", [account.id_usuario]);
    await client.query('SET LOCAL ROLE lawware_privacy_service');

    const privacyAcceptance = await client.query(
      `INSERT INTO lawware.aceptacion_aviso_privacidad (id_usuario, id_aviso)
       SELECT $1, id_aviso
       FROM lawware.aviso_privacidad
       WHERE id_aviso = $2 AND estado = 'VIGENTE'
       RETURNING id_aceptacion_aviso`,
      [account.id_usuario, input.privacyNoticeId],
    );
    const termsAcceptance = await client.query(
      `INSERT INTO lawware.aceptacion_terminos_condiciones (id_usuario, id_terminos_version)
       SELECT $1, id_terminos_version
       FROM lawware.terminos_condiciones_version
       WHERE id_terminos_version = $2 AND estado = 'VIGENTE'
       RETURNING id_aceptacion_terminos`,
      [account.id_usuario, input.termsVersionId],
    );
    if (privacyAcceptance.rowCount !== 1 || termsAcceptance.rowCount !== 1) {
      throw new HttpError(409, 'LEGAL_VERSION_NOT_CURRENT');
    }

    await client.query('SET LOCAL ROLE lawware_auth_service');
    const activated = await client.query<AccountRecord>(
      `UPDATE lawware.usuario
       SET estado = 'ACTIVO', fecha_activacion = clock_timestamp(),
           fecha_actualizacion = clock_timestamp()
       WHERE id_usuario = $1
       RETURNING id_usuario, nombres, apellidos, correo, tipo_usuario, estado,
         fecha_registro, ultimo_acceso_exitoso_en`,
      [account.id_usuario],
    );
    const activeAccount = activated.rows[0];
    if (!activeAccount) throw new Error('La base de datos no devolvió la cuenta activada');
    return activeAccount;
  });
}

export async function findActiveAccount(
  pool: pg.Pool,
  userId: string,
): Promise<AccountRecord> {
  return withServiceTransaction(pool, 'app', userId, async client => {
    const result = await client.query<AccountRecord>(
      `SELECT id_usuario, nombres, apellidos, correo, tipo_usuario, estado,
         fecha_registro, ultimo_acceso_exitoso_en
       FROM lawware.usuario
       WHERE id_usuario = $1 AND estado = 'ACTIVO'`,
      [userId],
    );
    const account = result.rows[0];
    if (!account) throw new HttpError(404, 'ACCOUNT_NOT_FOUND');
    return account;
  });
}

export async function findLoginCredential(pool: pg.Pool, email: string) {
  return withServiceTransaction(pool, 'auth', undefined, async client => {
    const result = await client.query<{ id_usuario: string; password_hash: string }>(
      `SELECT id_usuario, password_hash FROM lawware.usuario
       WHERE lower(btrim(correo)) = $1 AND estado = 'ACTIVO' AND password_hash IS NOT NULL`,
      [email],
    );
    return result.rows[0];
  });
}

export async function createSession(pool: pg.Pool, userId: string, passwordHash: string, tokenHash: string) {
  return withServiceTransaction(pool, 'auth', undefined, async client => {
    const result = await client.query<AccountRecord>(
      `UPDATE lawware.usuario
       SET ultimo_acceso_exitoso_en = clock_timestamp()
       WHERE id_usuario = $1 AND estado = 'ACTIVO' AND password_hash = $2
       RETURNING id_usuario, nombres, apellidos, correo, tipo_usuario, estado,
         fecha_registro, ultimo_acceso_exitoso_en`,
      [userId, passwordHash],
    );
    const user = result.rows[0];
    if (!user) throw new HttpError(401, 'INVALID_CREDENTIALS');

    await client.query('DELETE FROM lawware.sesion_auth WHERE id_usuario = $1 AND expira_en <= clock_timestamp()', [userId]);
    const session = await client.query<{ expira_en: Date }>(
      `INSERT INTO lawware.sesion_auth (hash_token, id_usuario, expira_en)
       VALUES ($1, $2, clock_timestamp() + interval '8 hours') RETURNING expira_en`,
      [tokenHash, userId],
    );
    return { user, expiresAt: session.rows[0]!.expira_en };
  });
}

export async function findSession(pool: pg.Pool, tokenHash: string) {
  return withServiceTransaction(pool, 'auth', undefined, async client => {
    const result = await client.query<AccountRecord & { can_author: boolean }>(
      `SELECT u.id_usuario, u.nombres, u.apellidos, u.correo, u.tipo_usuario, u.estado,
         u.fecha_registro, u.ultimo_acceso_exitoso_en,
         u.tipo_usuario IN ('MAESTRO', 'MAESTRO_TI') AND EXISTS (
           SELECT 1 FROM lawware.usuario_rol ur
           JOIN lawware.rol r USING (id_rol)
           JOIN lawware.rol_permiso rp USING (id_rol)
           JOIN lawware.permiso p USING (id_permiso)
           WHERE ur.id_usuario = u.id_usuario AND ur.estado = 'ACTIVO' AND ur.fecha_fin IS NULL
             AND r.estado = 'ACTIVO' AND p.estado = 'ACTIVO' AND p.codigo = 'CONTENT_MANAGE'
         ) AS can_author
       FROM lawware.sesion_auth s JOIN lawware.usuario u USING (id_usuario)
       WHERE s.hash_token = $1 AND s.expira_en > clock_timestamp() AND u.estado = 'ACTIVO'`,
      [tokenHash],
    );
    return result.rows[0];
  });
}

export async function deleteSession(pool: pg.Pool, tokenHash: string) {
  await withServiceTransaction(pool, 'auth', undefined, client =>
    client.query('DELETE FROM lawware.sesion_auth WHERE hash_token = $1', [tokenHash]));
}
