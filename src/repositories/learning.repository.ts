import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { HttpError } from '../shared/errors/http-error.js';
import { withServiceTransaction } from '../infrastructure/database/service-transaction.js';
import { findActiveAccount } from './auth.repository.js';

type ModuleRow = {
  id_modulo: string;
  titulo: string;
  descripcion: string;
  nivel: string;
  orden: number;
  audiencia: string;
};

type LessonRow = {
  id_leccion_version: string;
  id_leccion: string;
  numero_version: number;
  titulo: string;
  introduccion: string;
  idea_clave: string;
  subtitulo: string;
  explicacion: string;
  consejo_warry: string | null;
  orden: number;
};

type CaseRow = {
  id_dilema_version: string;
  id_dilema: string;
  numero_version: number;
  titulo: string;
  descripcion: string;
  id_leccion_version: string;
  pregunta: string;
  frase_personaje: string | null;
  consejo_warry: string | null;
};

export async function listModules(pool: pg.Pool, userId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const [modules, progress, moduleProgress] = await Promise.all([
      client.query<ModuleRow>(
        `SELECT id_modulo, titulo, descripcion, nivel, orden, audiencia
         FROM lawware.v_modulos_publicados
         ORDER BY orden, titulo`,
      ),
      client.query(
        `SELECT xp_total, modulos_completados, insignias_obtenidas,
                racha_dias, porcentaje_avance
         FROM lawware.v_progreso_usuario`,
      ),
      client.query(
        `SELECT id_modulo, id_ultima_leccion_version, estado, fecha_actualizacion
         FROM lawware.avance_mundo
         WHERE id_usuario = lawware.fn_app_user_id()`,
      ),
    ]);
    const moduleProgressById = new Map(
      moduleProgress.rows.map(row => [row.id_modulo as string, row]),
    );
    const firstLessons = modules.rows.length === 0
      ? { rows: [] as { id_modulo: string; id_leccion_version: string }[] }
      : await withServiceTransaction(pool, 'editor', account.id_usuario, editorClient =>
          editorClient.query<{ id_modulo: string; id_leccion_version: string }>(
            `SELECT m.id_modulo, first_lesson.id_leccion_version
             FROM lawware.modulo m
             JOIN LATERAL (
               SELECT lv.id_leccion_version
               FROM lawware.leccion l
               JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
               WHERE l.id_modulo = m.id_modulo AND l.estado_general = 'ACTIVO'
                 AND lv.estado = 'PUBLICADA'
               ORDER BY l.orden
               LIMIT 1
             ) first_lesson ON true
             WHERE m.id_modulo = ANY($1::uuid[])`,
            [modules.rows.map(module => module.id_modulo)],
          ),
        );
    const firstLessonByModule = new Map(
      firstLessons.rows.map(row => [row.id_modulo, row.id_leccion_version]),
    );
    return {
      modules: modules.rows.map(module => ({
        ...module,
        progress: moduleProgressById.get(module.id_modulo) ?? null,
        firstLessonId: firstLessonByModule.get(module.id_modulo) ?? null,
      })),
      progress: progress.rows[0] ?? null,
    };
  });
}

export async function listPublicModules(pool: pg.Pool) {
  return withServiceTransaction(pool, 'editor', undefined, async client => {
    const { rows } = await client.query<ModuleRow>(
      `SELECT id_modulo, titulo, descripcion, nivel, orden, audiencia
       FROM lawware.modulo
       WHERE estado = 'PUBLICADO' AND audiencia = 'PUBLICO_GENERAL'
       ORDER BY orden, titulo`,
    );
    return { modules: rows };
  });
}

export async function getModule(pool: pg.Pool, userId: string, moduleId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const moduleResult = await client.query<ModuleRow>(
      `SELECT m.id_modulo, m.titulo, m.descripcion, m.nivel, m.orden, m.audiencia
       FROM lawware.modulo m
       JOIN lawware.usuario u ON u.id_usuario = $2
       WHERE m.id_modulo = $1 AND m.estado = 'PUBLICADO'
         AND (m.audiencia = 'PUBLICO_GENERAL'
           OR (m.audiencia = 'ESTUDIANTES' AND u.tipo_usuario = 'ESTUDIANTE'))`,
      [moduleId, account.id_usuario],
    );
    const module = moduleResult.rows[0];
    if (!module) throw new HttpError(404, 'MODULE_NOT_FOUND');

    const [lessons, cases] = await Promise.all([
      client.query<LessonRow>(
        `SELECT lv.id_leccion_version, lv.id_leccion, lv.numero_version, lv.titulo,
                lv.introduccion, lv.idea_clave, lv.subtitulo, lv.explicacion,
                lv.consejo_warry, l.orden
         FROM lawware.leccion l
         JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
         WHERE l.id_modulo = $1 AND l.estado_general = 'ACTIVO'
           AND lv.estado = 'PUBLICADA'
         ORDER BY l.orden`,
        [moduleId],
      ),
      client.query<CaseRow>(
        `SELECT dv.id_dilema_version, dv.id_dilema, dv.numero_version, dv.titulo,
                dv.descripcion, dv.id_leccion_version, dv.pregunta,
                dv.frase_personaje, dv.consejo_warry
         FROM lawware.dilema d
         JOIN lawware.dilema_version dv ON dv.id_dilema = d.id_dilema
         WHERE d.id_modulo = $1 AND d.estado_general = 'ACTIVO'
           AND dv.estado = 'PUBLICADA'
         ORDER BY dv.titulo`,
        [moduleId],
      ),
    ]);

    const savedProgress = await withServiceTransaction(pool, 'app', account.id_usuario, progressClient =>
      progressClient.query(
        `SELECT id_ultima_leccion_version, estado, fecha_actualizacion
         FROM lawware.avance_mundo
         WHERE id_usuario = $2 AND id_modulo = $1`,
        [moduleId, account.id_usuario],
      ),
    );

    return {
      ...module,
      lessons: lessons.rows,
      cases: cases.rows,
      progress: savedProgress.rows[0] ?? null,
    };
  });
}

export async function getModuleLessons(pool: pg.Pool, userId: string, moduleId: string) {
  const module = await getModule(pool, userId, moduleId);
  return { moduleId, lessons: module.lessons };
}

export async function getLesson(pool: pg.Pool, userId: string, lessonVersionId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const lessonResult = await client.query<LessonRow & { id_modulo: string; titulo_modulo: string }>(
      `SELECT lv.id_leccion_version, lv.id_leccion, lv.numero_version, lv.titulo,
              lv.introduccion, lv.idea_clave, lv.subtitulo, lv.explicacion,
              lv.consejo_warry, l.orden, m.id_modulo, m.titulo AS titulo_modulo
       FROM lawware.leccion_version lv
       JOIN lawware.leccion l ON l.id_leccion = lv.id_leccion
       JOIN lawware.modulo m ON m.id_modulo = l.id_modulo
       JOIN lawware.usuario u ON u.id_usuario = $2
       WHERE lv.id_leccion_version = $1 AND lv.estado = 'PUBLICADA'
         AND l.estado_general = 'ACTIVO' AND m.estado = 'PUBLICADO'
         AND (m.audiencia = 'PUBLICO_GENERAL'
           OR (m.audiencia = 'ESTUDIANTES' AND u.tipo_usuario = 'ESTUDIANTE'))`,
      [lessonVersionId, account.id_usuario],
    );
    const lesson = lessonResult.rows[0];
    if (!lesson) throw new HttpError(404, 'LESSON_NOT_FOUND');

    const cases = await client.query<CaseRow>(
      `SELECT dv.id_dilema_version, dv.id_dilema, dv.numero_version, dv.titulo,
              dv.descripcion, dv.id_leccion_version, dv.pregunta,
              dv.frase_personaje, dv.consejo_warry
       FROM lawware.dilema_version dv
       JOIN lawware.dilema d ON d.id_dilema = dv.id_dilema
       WHERE dv.id_leccion_version = $1 AND dv.estado = 'PUBLICADA'
         AND d.estado_general = 'ACTIVO'`,
      [lessonVersionId],
    );
    return { ...lesson, cases: cases.rows };
  });
}

export async function getLessonProgress(pool: pg.Pool, userId: string, lessonVersionId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const progress = await client.query(
      `SELECT estado, fecha_inicio, fecha_completado
       FROM lawware.avance_leccion
       WHERE id_usuario = $2 AND id_leccion_version = $1`,
      [lessonVersionId, account.id_usuario],
    );
    return progress.rows[0] ?? null;
  });
}

export async function getCase(pool: pg.Pool, userId: string, caseVersionId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const caseResult = await client.query<CaseRow>(
      `SELECT id_dilema_version, id_dilema, numero_version, titulo, descripcion,
              id_leccion_version, pregunta, frase_personaje, consejo_warry
       FROM lawware.v_dilemas_publicados
       WHERE id_dilema_version = $1`,
      [caseVersionId],
    );
    const caseRecord = caseResult.rows[0];
    if (!caseRecord) throw new HttpError(404, 'CASE_NOT_FOUND');

    const [nodes, choices, session] = await Promise.all([
      client.query(
        `SELECT id_nodo, contenido, tipo_nodo, es_inicial, es_final, titulo
         FROM lawware.v_nodos_publicados
         WHERE id_dilema_version = $1
         ORDER BY es_inicial DESC, id_nodo`,
        [caseVersionId],
      ),
      client.query(
        `SELECT choice.id_opcion, choice.id_nodo_origen, choice.id_nodo_destino,
                choice.texto, choice.orden, result.titulo AS resultado_titulo,
                result.contenido AS consecuencia
         FROM lawware.v_decisiones_publicadas choice
         JOIN lawware.v_nodos_publicados result
           ON result.id_nodo = choice.id_nodo_destino
         WHERE choice.id_dilema_version = $1
         ORDER BY choice.orden`,
        [caseVersionId],
      ),
      client.query(
        `SELECT s.id_sesion_dilema, s.estado, s.id_nodo_actual,
                result.titulo AS resultado_titulo, result.contenido AS consecuencia
         FROM lawware.sesion_dilema s
         LEFT JOIN LATERAL (
           SELECT target.titulo, target.contenido
           FROM lawware.decision_usuario_dilema decision
           JOIN lawware.v_decisiones_publicadas choice
             ON choice.id_opcion = decision.id_opcion
           JOIN lawware.v_nodos_publicados target
             ON target.id_nodo = choice.id_nodo_destino
           WHERE decision.id_sesion_dilema = s.id_sesion_dilema
           ORDER BY decision.secuencia DESC
           LIMIT 1
         ) result ON true
         WHERE s.id_usuario = lawware.fn_app_user_id()
           AND s.id_dilema_version = $1
         ORDER BY s.fecha_inicio DESC
         LIMIT 1`,
        [caseVersionId],
      ),
    ]);
    return {
      ...caseRecord,
      nodes: nodes.rows,
      choices: choices.rows,
      session: session.rows[0] ?? null,
    };
  });
}

export async function getDashboard(pool: pg.Pool, userId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const [progress, badges, modules, lastVisited] = await Promise.all([
      client.query(
        `SELECT xp_total, modulos_completados, insignias_obtenidas,
                racha_dias, porcentaje_avance
         FROM lawware.v_progreso_usuario`,
      ),
      client.query(
        `SELECT id_insignia, id_modulo, titulo, descripcion, icono_ref, obtenida_en
         FROM lawware.v_insignias_usuario
         ORDER BY obtenida_en DESC`,
      ),
      client.query<ModuleRow>(
        `SELECT id_modulo, titulo, descripcion, nivel, orden, audiencia
         FROM lawware.v_modulos_publicados
         ORDER BY orden, titulo`,
      ),
      client.query(
        `SELECT id_modulo, id_ultima_leccion_version, estado, fecha_actualizacion
         FROM lawware.avance_mundo
         WHERE id_usuario = lawware.fn_app_user_id()
         ORDER BY fecha_actualizacion DESC
         LIMIT 1`,
      ),
    ]);

    return {
      user: {
        id: account.id_usuario,
        firstName: account.nombres,
        lastName: account.apellidos,
      },
      progress: progress.rows[0] ?? {
        xp_total: 0,
        modulos_completados: 0,
        insignias_obtenidas: 0,
        racha_dias: 0,
        porcentaje_avance: 0,
      },
      badges: badges.rows,
      modules: modules.rows,
      lastVisited: lastVisited.rows[0] ?? null,
    };
  });
}

export async function getAchievements(pool: pg.Pool, userId: string) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const [progress, badges] = await Promise.all([
      client.query(
        `SELECT xp_total, modulos_completados, insignias_obtenidas,
                racha_dias, porcentaje_avance
         FROM lawware.v_progreso_usuario`,
      ),
      client.query(
        `SELECT id_insignia, id_modulo, titulo, descripcion, icono_ref, obtenida_en
         FROM lawware.v_insignias_usuario
         ORDER BY obtenida_en DESC`,
      ),
    ]);
    return { progress: progress.rows[0] ?? null, badges: badges.rows };
  });
}

export async function recordLessonProgress(
  pool: pg.Pool,
  userId: string,
  lessonVersionId: string,
  completed: boolean,
  xpRewards: AppConfig['xpRewards'],
) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'progress', account.id_usuario, async client => {
    await client.query('SET LOCAL ROLE lawware_editor_service');
    const lesson = await client.query<{ id_modulo: string }>(
      `SELECT m.id_modulo
       FROM lawware.leccion_version lv
       JOIN lawware.leccion l ON l.id_leccion = lv.id_leccion
       JOIN lawware.modulo m ON m.id_modulo = l.id_modulo
       JOIN lawware.usuario u ON u.id_usuario = $2
       WHERE lv.id_leccion_version = $1 AND lv.estado = 'PUBLICADA'
         AND l.estado_general = 'ACTIVO' AND m.estado = 'PUBLICADO'
         AND (m.audiencia = 'PUBLICO_GENERAL'
           OR (m.audiencia = 'ESTUDIANTES' AND u.tipo_usuario = 'ESTUDIANTE'))`,
      [lessonVersionId, account.id_usuario],
    );
    const moduleId = lesson.rows[0]?.id_modulo;
    if (!moduleId) throw new HttpError(404, 'LESSON_NOT_FOUND');

    await client.query('SET LOCAL ROLE lawware_progress_service');
    const saved = await client.query(
      `INSERT INTO lawware.avance_leccion
        (id_usuario, id_leccion_version, estado, fecha_inicio, fecha_completado)
       VALUES ($1, $2, $3, clock_timestamp(), CASE WHEN $3 = 'COMPLETADA' THEN clock_timestamp() END)
       ON CONFLICT (id_usuario, id_leccion_version) DO UPDATE
       SET estado = CASE
             WHEN avance_leccion.estado = 'COMPLETADA' THEN 'COMPLETADA'
             ELSE EXCLUDED.estado
           END,
           fecha_inicio = COALESCE(avance_leccion.fecha_inicio, EXCLUDED.fecha_inicio),
           fecha_completado = CASE
             WHEN avance_leccion.estado = 'COMPLETADA' THEN avance_leccion.fecha_completado
             WHEN EXCLUDED.estado = 'COMPLETADA' THEN clock_timestamp()
             ELSE NULL
           END,
           fecha_actualizacion = clock_timestamp()
       RETURNING estado, fecha_inicio, fecha_completado, fecha_actualizacion`,
      [account.id_usuario, lessonVersionId, completed ? 'COMPLETADA' : 'EN_PROGRESO'],
    );

    await client.query(
      `INSERT INTO lawware.avance_mundo
        (id_usuario, id_modulo, id_ultima_leccion_version, estado)
       VALUES ($1, $2, $3, 'EN_PROGRESO')
       ON CONFLICT (id_usuario, id_modulo) DO UPDATE
       SET id_ultima_leccion_version = EXCLUDED.id_ultima_leccion_version,
           fecha_actualizacion = clock_timestamp()`,
      [account.id_usuario, moduleId, lessonVersionId],
    );

    if (completed) {
      await client.query(
        `INSERT INTO lawware.evento_aprendizaje
          (id_usuario, tipo_evento, id_modulo, id_leccion_version,
           clave_idempotencia, xp_otorgado)
         VALUES ($1, 'ACTIVIDAD_COMPLETADA', $2, $3, $4, $5)
         ON CONFLICT (id_usuario, clave_idempotencia) DO NOTHING`,
        [account.id_usuario, moduleId, lessonVersionId, `lesson:${lessonVersionId}`, xpRewards.lessonCompletion],
      );
      await completeModuleIfReady(client, account.id_usuario, moduleId, xpRewards.moduleCompletion);
    }

    return saved.rows[0] ?? null;
  });
}

export async function recordCaseDecision(
  pool: pg.Pool,
  userId: string,
  caseVersionId: string,
  optionId: string,
  xpRewards: AppConfig['xpRewards'],
) {
  const account = await findActiveAccount(pool, userId);
  return withServiceTransaction(pool, 'app', account.id_usuario, async client => {
    const caseResult = await client.query<{ id_dilema_version: string; id_leccion_version: string }>(
      `SELECT id_dilema_version, id_leccion_version
       FROM lawware.v_dilemas_publicados
       WHERE id_dilema_version = $1`,
      [caseVersionId],
    );
    const caseRecord = caseResult.rows[0];
    if (!caseRecord) throw new HttpError(404, 'CASE_NOT_FOUND');
    const choiceResult = await client.query<{ id_opcion: string; id_nodo_origen: string }>(
      `SELECT id_opcion, id_nodo_origen
       FROM lawware.v_decisiones_publicadas
       WHERE id_dilema_version = $1 AND id_opcion = $2`,
      [caseVersionId, optionId],
    );
    if (!choiceResult.rows[0]) throw new HttpError(400, 'INVALID_DECISION');

    await client.query('SET LOCAL ROLE lawware_editor_service');
    const moduleResult = await client.query<{ id_modulo: string }>(
      `SELECT d.id_modulo
       FROM lawware.dilema_version dv
       JOIN lawware.dilema d ON d.id_dilema = dv.id_dilema
       WHERE dv.id_dilema_version = $1 AND d.estado_general = 'ACTIVO'`,
      [caseVersionId],
    );
    const moduleId = moduleResult.rows[0]?.id_modulo;
    if (!moduleId) throw new HttpError(404, 'CASE_NOT_FOUND');

    await client.query('SET LOCAL ROLE lawware_progress_service');
    let sessionResult = await client.query<{ id_sesion_dilema: string; estado: string }>(
      `SELECT id_sesion_dilema, estado
       FROM lawware.sesion_dilema
       WHERE id_usuario = $1 AND id_dilema_version = $2 AND estado = 'EN_PROGRESO'
       ORDER BY fecha_inicio DESC
       LIMIT 1
       FOR UPDATE`,
      [account.id_usuario, caseVersionId],
    );
    let session = sessionResult.rows[0];
    if (!session) {
      sessionResult = await client.query<{ id_sesion_dilema: string; estado: string }>(
        `INSERT INTO lawware.sesion_dilema (id_usuario, id_dilema_version)
         VALUES ($1, $2)
         RETURNING id_sesion_dilema, estado`,
        [account.id_usuario, caseVersionId],
      );
      session = sessionResult.rows[0];
    }
    if (!session) throw new Error('La base de datos no devolvió la sesión del caso');

    const sequenceResult = await client.query<{ next_sequence: number }>(
      `SELECT COALESCE(max(secuencia), 0)::integer + 1 AS next_sequence
       FROM lawware.decision_usuario_dilema
       WHERE id_sesion_dilema = $1`,
      [session.id_sesion_dilema],
    );
    const inserted = await client.query(
      `INSERT INTO lawware.decision_usuario_dilema
        (id_sesion_dilema, id_dilema_version, id_opcion, secuencia)
       VALUES ($1, $2, $3, $4)
       RETURNING id_decision_usuario, fecha_seleccion`,
      [session.id_sesion_dilema, caseVersionId, optionId, sequenceResult.rows[0]?.next_sequence ?? 1],
    );
    const currentSession = await client.query<{ estado: string; id_nodo_actual: string | null }>(
      `SELECT estado, id_nodo_actual
       FROM lawware.sesion_dilema
       WHERE id_sesion_dilema = $1`,
      [session.id_sesion_dilema],
    );
    const state = currentSession.rows[0];

    if (state?.estado === 'COMPLETADA') {
      await client.query(
        `INSERT INTO lawware.avance_mundo
          (id_usuario, id_modulo, id_ultima_leccion_version, estado)
         VALUES ($1, $2, $3, 'EN_PROGRESO')
         ON CONFLICT (id_usuario, id_modulo) DO UPDATE
         SET id_ultima_leccion_version = EXCLUDED.id_ultima_leccion_version,
             fecha_actualizacion = clock_timestamp()`,
        [account.id_usuario, moduleId, caseRecord.id_leccion_version],
      );
      await client.query(
        `INSERT INTO lawware.evento_aprendizaje
          (id_usuario, tipo_evento, id_modulo, id_dilema_version,
           clave_idempotencia, xp_otorgado)
         VALUES ($1, 'ACTIVIDAD_COMPLETADA', $2, $3, $4, $5)
         ON CONFLICT (id_usuario, clave_idempotencia) DO NOTHING`,
        [account.id_usuario, moduleId, caseVersionId, `case:${caseVersionId}`, xpRewards.caseCompletion],
      );
      await completeModuleIfReady(client, account.id_usuario, moduleId, xpRewards.moduleCompletion);
    }

    return {
      sessionId: session.id_sesion_dilema,
      status: state?.estado ?? session.estado,
      currentNodeId: state?.id_nodo_actual ?? null,
      decision: inserted.rows[0] ?? null,
    };
  });
}

async function completeModuleIfReady(
  client: pg.PoolClient,
  userId: string,
  moduleId: string,
  moduleXp: number,
): Promise<void> {
  await client.query('SET LOCAL ROLE lawware_editor_service');
  const required = await client.query<{ activity_count: number }>(
    `SELECT (
       (SELECT count(*) FROM lawware.leccion l
        JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
        WHERE l.id_modulo = $1 AND l.estado_general = 'ACTIVO'
          AND lv.estado = 'PUBLICADA')
       +
       (SELECT count(*) FROM lawware.dilema d
        JOIN lawware.dilema_version dv ON dv.id_dilema = d.id_dilema
        WHERE d.id_modulo = $1 AND d.estado_general = 'ACTIVO'
          AND dv.estado = 'PUBLICADA')
     )::integer AS activity_count`,
    [moduleId],
  );
  await client.query('SET LOCAL ROLE lawware_progress_service');
  const requiredCount = required.rows[0]?.activity_count ?? 0;
  if (requiredCount === 0) return;

  const completed = await client.query<{ activity_count: number }>(
    `SELECT count(DISTINCT (tipo_evento, COALESCE(id_leccion_version, id_dilema_version)))::integer
       AS activity_count
     FROM lawware.evento_aprendizaje
     WHERE id_usuario = $1 AND id_modulo = $2
       AND tipo_evento = 'ACTIVIDAD_COMPLETADA'`,
    [userId, moduleId],
  );
  if ((completed.rows[0]?.activity_count ?? 0) !== requiredCount) return;

  await client.query(
    `INSERT INTO lawware.evento_aprendizaje
      (id_usuario, tipo_evento, id_modulo, clave_idempotencia, xp_otorgado)
     VALUES ($1, 'MODULO_COMPLETADO', $2, $3, $4)
     ON CONFLICT (id_usuario, id_modulo)
       WHERE tipo_evento = 'MODULO_COMPLETADO'
     DO NOTHING`,
    [userId, moduleId, `module:${moduleId}`, moduleXp],
  );
  await client.query(
    `UPDATE lawware.avance_mundo
     SET estado = 'COMPLETADO', fecha_actualizacion = clock_timestamp()
     WHERE id_usuario = $1 AND id_modulo = $2`,
    [userId, moduleId],
  );
}
