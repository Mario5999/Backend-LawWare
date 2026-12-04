import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { withServiceTransaction } from '../infrastructure/database/service-transaction.js';
import { findActiveAccount } from './auth.repository.js';

type ChoiceInput = {
  label: string;
  resultTitle: string;
  consequence: string;
};

type SectionInput = {
  title: string;
  introduction: string;
  keyIdea: string;
  detailTitle: string;
  detailText: string;
  warryTip: string | null;
  practicalCase: {
    title: string;
    person: string | null;
    quote: string | null;
    scenario: string;
    question: string;
    warryTip: string | null;
    choices: ChoiceInput[];
  };
};

export type WorldInput = {
  title: string;
  description: string;
  audience: 'ESTUDIANTES' | 'PUBLICO_GENERAL';
  level: 'BASICO' | 'INTERMEDIO' | 'AVANZADO';
  sections: SectionInput[];
};

function isTeacher(userType: string): boolean {
  return userType === 'MAESTRO' || userType === 'MAESTRO_TI';
}

export async function createWorld(pool: pg.Pool, userId: string, input: WorldInput) {
  const account = await findActiveAccount(pool, userId);
  if (!isTeacher(account.tipo_usuario)) throw new HttpError(403, 'TEACHER_ACCESS_REQUIRED');

  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const worldResult = await client.query<{ id_modulo: string }>(
      `INSERT INTO lawware.modulo
        (titulo, descripcion, nivel, estado, orden, creado_por, audiencia)
       VALUES ($1, $2, $3, 'BORRADOR',
         COALESCE((SELECT max(orden) + 1 FROM lawware.modulo WHERE creado_por = $4), 1),
         $4, $5)
       RETURNING id_modulo`,
      [input.title, input.description, input.level, account.id_usuario, input.audience],
    );
    const worldId = worldResult.rows[0]?.id_modulo;
    if (!worldId) throw new Error('La base de datos no devolvió el mundo creado');

    const sections = [];
    for (const [index, section] of input.sections.entries()) {
      const lessonResult = await client.query<{ id_leccion: string; id_leccion_version: string }>(
        `WITH nueva_leccion AS (
           INSERT INTO lawware.leccion (id_modulo, orden, estado_general, creado_por)
           VALUES ($1, $2, 'ACTIVO', $3)
           RETURNING id_leccion
         )
         INSERT INTO lawware.leccion_version
           (id_leccion, numero_version, titulo, introduccion, idea_clave, subtitulo,
            explicacion, consejo_warry, estado, creado_por)
         SELECT id_leccion, 1, $4, $5, $6, $7, $8, $9, 'BORRADOR', $3
         FROM nueva_leccion
         RETURNING id_leccion, id_leccion_version`,
        [
          worldId,
          index + 1,
          account.id_usuario,
          section.title,
          section.introduction,
          section.keyIdea,
          section.detailTitle,
          section.detailText,
          section.warryTip,
        ],
      );
      const lesson = lessonResult.rows[0];
      if (!lesson) throw new Error('La base de datos no devolvió la sección creada');

      const caseResult = await client.query<{ id_dilema: string; id_dilema_version: string }>(
        `WITH nuevo_dilema AS (
           INSERT INTO lawware.dilema (id_modulo, estado_general, creado_por)
           VALUES ($1, 'ACTIVO', $2)
           RETURNING id_dilema
         )
         INSERT INTO lawware.dilema_version
           (id_dilema, numero_version, titulo, descripcion, estado, creado_por,
            id_leccion_version, pregunta, frase_personaje, consejo_warry)
         SELECT id_dilema, 1, $3, $4, 'BORRADOR', $2, $5, $6, $7, $8
         FROM nuevo_dilema
         RETURNING id_dilema, id_dilema_version`,
        [
          worldId,
          account.id_usuario,
          section.practicalCase.title,
          section.practicalCase.scenario,
          lesson.id_leccion_version,
          section.practicalCase.question,
          section.practicalCase.quote,
          section.practicalCase.warryTip,
        ],
      );
      const practicalCase = caseResult.rows[0];
      if (!practicalCase) throw new Error('La base de datos no devolvió el caso creado');

      if (section.practicalCase.person) {
        const characterResult = await client.query<{ id_personaje: string }>(
          `INSERT INTO lawware.personaje (nombre, descripcion)
           VALUES ($1, $1)
           RETURNING id_personaje`,
          [section.practicalCase.person],
        );
        const characterId = characterResult.rows[0]?.id_personaje;
        if (!characterId) throw new Error('La base de datos no devolvió el personaje creado');
        await client.query(
          `INSERT INTO lawware.dilema_version_personaje
            (id_dilema_version, id_personaje, nombre_snapshot, descripcion_snapshot)
           VALUES ($1, $2, $3, $3)`,
          [practicalCase.id_dilema_version, characterId, section.practicalCase.person],
        );
      }

      const decisionNode = await client.query<{ id_nodo: string }>(
        `INSERT INTO lawware.nodo_dilema
          (id_dilema_version, contenido, tipo_nodo, es_inicial, es_final, orden_referencia)
         VALUES ($1, $2, 'DECISION', true, false, 1)
         RETURNING id_nodo`,
        [practicalCase.id_dilema_version, section.practicalCase.scenario],
      );
      const decisionNodeId = decisionNode.rows[0]?.id_nodo;
      if (!decisionNodeId) throw new Error('La base de datos no devolvió el nodo de decisión');

      const choices = [];
      for (const [choiceIndex, choice] of section.practicalCase.choices.entries()) {
        const resultNode = await client.query<{ id_nodo: string }>(
          `INSERT INTO lawware.nodo_dilema
            (id_dilema_version, contenido, tipo_nodo, es_inicial, es_final,
             orden_referencia, titulo)
           VALUES ($1, $2, 'RESULTADO', false, true, $3, $4)
           RETURNING id_nodo`,
          [
            practicalCase.id_dilema_version,
            choice.consequence,
            choiceIndex + 2,
            choice.resultTitle,
          ],
        );
        const resultNodeId = resultNode.rows[0]?.id_nodo;
        if (!resultNodeId) throw new Error('La base de datos no devolvió el resultado');
        const option = await client.query<{ id_opcion: string }>(
          `INSERT INTO lawware.opcion_decision
            (id_dilema_version, id_nodo_origen, id_nodo_destino, texto, orden)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id_opcion`,
          [
            practicalCase.id_dilema_version,
            decisionNodeId,
            resultNodeId,
            choice.label,
            choiceIndex + 1,
          ],
        );
        choices.push({ id: option.rows[0]?.id_opcion, ...choice });
      }

      sections.push({
        id: lesson.id_leccion_version,
        title: section.title,
        order: index + 1,
        case: { id: practicalCase.id_dilema_version, ...section.practicalCase, choices },
      });
    }

    return { id: worldId, title: input.title, description: input.description, audience: input.audience, level: input.level, status: 'BORRADOR', sections };
  });
}

export async function listTeacherWorlds(pool: pg.Pool, userId: string) {
  const account = await findActiveAccount(pool, userId);
  if (!isTeacher(account.tipo_usuario)) throw new HttpError(403, 'TEACHER_ACCESS_REQUIRED');
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const worlds = await client.query(
      `SELECT id_modulo, titulo, descripcion, nivel, audiencia, estado, orden
       FROM lawware.modulo
       WHERE creado_por = $1
       ORDER BY fecha_creacion DESC`,
      [account.id_usuario],
    );
    return worlds.rows;
  });
}

export async function getTeacherWorld(pool: pg.Pool, userId: string, worldId: string) {
  const account = await findActiveAccount(pool, userId);
  if (!isTeacher(account.tipo_usuario)) throw new HttpError(403, 'TEACHER_ACCESS_REQUIRED');
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const worldResult = await client.query<{
      id_modulo: string;
      titulo: string;
      descripcion: string;
      nivel: string;
      audiencia: string;
      estado: string;
    }>(
      `SELECT id_modulo, titulo, descripcion, nivel, audiencia, estado
       FROM lawware.modulo
       WHERE id_modulo = $1 AND creado_por = $2 AND estado = 'BORRADOR'
       FOR UPDATE`,
      [worldId, account.id_usuario],
    );
    const world = worldResult.rows[0];
    if (!world) throw new HttpError(404, 'DRAFT_MODULE_NOT_FOUND');

    const sectionResult = await client.query<{
      id_leccion_version: string;
      id_dilema_version: string;
      orden: number;
      titulo: string;
      introduccion: string;
      idea_clave: string;
      subtitulo: string;
      explicacion: string;
      consejo_warry: string | null;
      case_title: string;
      case_description: string;
      pregunta: string;
      frase_personaje: string | null;
      case_warry_tip: string | null;
      person: string | null;
    }>(
      `SELECT lv.id_leccion_version, dv.id_dilema_version, l.orden,
              lv.titulo, lv.introduccion, lv.idea_clave, lv.subtitulo,
              lv.explicacion, lv.consejo_warry, dv.titulo AS case_title,
              dv.descripcion AS case_description, dv.pregunta, dv.frase_personaje,
              dv.consejo_warry AS case_warry_tip,
              person_snapshot.nombre_snapshot AS person
       FROM lawware.leccion l
       JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
       JOIN lawware.dilema_version dv ON dv.id_leccion_version = lv.id_leccion_version
       JOIN lawware.dilema d ON d.id_dilema = dv.id_dilema AND d.id_modulo = l.id_modulo
       LEFT JOIN LATERAL (
         SELECT nombre_snapshot
         FROM lawware.dilema_version_personaje
         WHERE id_dilema_version = dv.id_dilema_version
         ORDER BY id_personaje
         LIMIT 1
       ) person_snapshot ON true
       WHERE l.id_modulo = $1 AND lv.estado = 'BORRADOR'
         AND dv.estado = 'BORRADOR'
       ORDER BY l.orden`,
      [worldId],
    );
    if (sectionResult.rows.length !== 4) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');

    const choicesResult = await client.query<{
      id_dilema_version: string;
      label: string;
      result_title: string;
      consequence: string;
    }>(
      `SELECT decision_node.id_dilema_version, selected_option.texto AS label,
              result_node.titulo AS result_title, result_node.contenido AS consequence
       FROM lawware.nodo_dilema decision_node
       JOIN lawware.opcion_decision selected_option
         ON selected_option.id_nodo_origen = decision_node.id_nodo
       JOIN lawware.nodo_dilema result_node
         ON result_node.id_nodo = selected_option.id_nodo_destino
       WHERE decision_node.id_dilema_version = ANY($1::uuid[])
         AND decision_node.tipo_nodo = 'DECISION' AND decision_node.es_inicial
       ORDER BY decision_node.id_dilema_version, selected_option.orden`,
      [sectionResult.rows.map(section => section.id_dilema_version)],
    );
    const choicesByCase = new Map<string, { label: string; resultTitle: string; consequence: string }[]>();
    for (const choice of choicesResult.rows) {
      const current = choicesByCase.get(choice.id_dilema_version) ?? [];
      current.push({
        label: choice.label,
        resultTitle: choice.result_title,
        consequence: choice.consequence,
      });
      choicesByCase.set(choice.id_dilema_version, current);
    }

    const sections = sectionResult.rows.map(section => {
      const choices = choicesByCase.get(section.id_dilema_version);
      if (!choices || choices.length !== 4) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');
      return {
        title: section.titulo,
        introduction: section.introduccion,
        keyIdea: section.idea_clave,
        detailTitle: section.subtitulo,
        detailText: section.explicacion,
        warryTip: section.consejo_warry ?? '',
        practicalCase: {
          title: section.case_title,
          person: section.person ?? '',
          quote: section.frase_personaje ?? '',
          scenario: section.case_description,
          question: section.pregunta,
          warryTip: section.case_warry_tip ?? '',
          choices,
        },
      };
    });

    return {
      id: world.id_modulo,
      title: world.titulo,
      description: world.descripcion,
      level: world.nivel,
      audience: world.audiencia,
      status: world.estado,
      sections,
    };
  });
}

export async function updateWorld(
  pool: pg.Pool,
  userId: string,
  worldId: string,
  input: WorldInput,
) {
  const account = await findActiveAccount(pool, userId);
  if (!isTeacher(account.tipo_usuario)) throw new HttpError(403, 'TEACHER_ACCESS_REQUIRED');
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const ownedWorld = await client.query<{ id_modulo: string }>(
      `SELECT id_modulo
       FROM lawware.modulo
       WHERE id_modulo = $1 AND creado_por = $2 AND estado = 'BORRADOR'
       FOR UPDATE`,
      [worldId, account.id_usuario],
    );
    if (!ownedWorld.rows[0]) throw new HttpError(404, 'DRAFT_MODULE_NOT_FOUND');

    const updated = await client.query(
      `UPDATE lawware.modulo
       SET titulo = $3, descripcion = $4, audiencia = $5, nivel = $6,
           fecha_actualizacion = clock_timestamp()
       WHERE id_modulo = $1 AND creado_por = $2
       RETURNING id_modulo, titulo, descripcion, nivel, audiencia, estado`,
      [worldId, account.id_usuario, input.title, input.description, input.audience, input.level],
    );
    const content = await client.query<{ id_leccion_version: string; id_dilema_version: string }>(
      `SELECT lv.id_leccion_version, dv.id_dilema_version
       FROM lawware.leccion l
       JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
       JOIN lawware.dilema_version dv ON dv.id_leccion_version = lv.id_leccion_version
       WHERE l.id_modulo = $1 AND lv.estado = 'BORRADOR' AND dv.estado = 'BORRADOR'
       ORDER BY l.orden
       FOR UPDATE OF lv, dv`,
      [worldId],
    );
    if (content.rows.length !== input.sections.length) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');

    for (const [index, section] of input.sections.entries()) {
      const current = content.rows[index];
      if (!current) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');
      await client.query(
        `UPDATE lawware.leccion_version
         SET titulo = $2, introduccion = $3, idea_clave = $4, subtitulo = $5,
             explicacion = $6, consejo_warry = $7
         WHERE id_leccion_version = $1`,
        [
          current.id_leccion_version,
          section.title,
          section.introduction,
          section.keyIdea,
          section.detailTitle,
          section.detailText,
          section.warryTip,
        ],
      );
      await client.query(
        `UPDATE lawware.dilema_version
         SET titulo = $2, descripcion = $3, pregunta = $4,
             frase_personaje = $5, consejo_warry = $6
         WHERE id_dilema_version = $1`,
        [
          current.id_dilema_version,
          section.practicalCase.title,
          section.practicalCase.scenario,
          section.practicalCase.question,
          section.practicalCase.quote,
          section.practicalCase.warryTip,
        ],
      );

      const characterResult = await client.query<{ id_personaje: string }>(
        `SELECT id_personaje
         FROM lawware.dilema_version_personaje
         WHERE id_dilema_version = $1
         ORDER BY id_personaje
         LIMIT 1
         FOR UPDATE`,
        [current.id_dilema_version],
      );
      const currentCharacterId = characterResult.rows[0]?.id_personaje;
      if (section.practicalCase.person) {
        if (currentCharacterId) {
          await client.query(
            `UPDATE lawware.personaje
             SET nombre = $2, descripcion = $2
             WHERE id_personaje = $1`,
            [currentCharacterId, section.practicalCase.person],
          );
          await client.query(
            `UPDATE lawware.dilema_version_personaje
             SET nombre_snapshot = $2, descripcion_snapshot = $2
             WHERE id_dilema_version = $1 AND id_personaje = $3`,
            [current.id_dilema_version, section.practicalCase.person, currentCharacterId],
          );
        } else {
          const newCharacter = await client.query<{ id_personaje: string }>(
            `INSERT INTO lawware.personaje (nombre, descripcion)
             VALUES ($1, $1)
             RETURNING id_personaje`,
            [section.practicalCase.person],
          );
          const newCharacterId = newCharacter.rows[0]?.id_personaje;
          if (!newCharacterId) throw new Error('La base de datos no devolvió el personaje creado');
          await client.query(
            `INSERT INTO lawware.dilema_version_personaje
              (id_dilema_version, id_personaje, nombre_snapshot, descripcion_snapshot)
             VALUES ($1, $2, $3, $3)`,
            [current.id_dilema_version, newCharacterId, section.practicalCase.person],
          );
        }
      } else if (currentCharacterId) {
        await client.query(
          `DELETE FROM lawware.dilema_version_personaje
           WHERE id_dilema_version = $1 AND id_personaje = $2`,
          [current.id_dilema_version, currentCharacterId],
        );
        await client.query(
          `DELETE FROM lawware.personaje persona
           WHERE persona.id_personaje = $1
             AND NOT EXISTS (
               SELECT 1 FROM lawware.dilema_version_personaje link
               WHERE link.id_personaje = persona.id_personaje
             )`,
          [currentCharacterId],
        );
      }

      const decision = await client.query<{ id_nodo: string }>(
        `SELECT id_nodo
         FROM lawware.nodo_dilema
         WHERE id_dilema_version = $1 AND tipo_nodo = 'DECISION' AND es_inicial
         FOR UPDATE`,
        [current.id_dilema_version],
      );
      const decisionNodeId = decision.rows[0]?.id_nodo;
      if (!decisionNodeId) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');
      await client.query(
        `UPDATE lawware.nodo_dilema
         SET contenido = $2
         WHERE id_nodo = $1`,
        [decisionNodeId, section.practicalCase.scenario],
      );
      const options = await client.query<{ id_opcion: string; id_nodo_destino: string }>(
        `SELECT id_opcion, id_nodo_destino
         FROM lawware.opcion_decision
         WHERE id_nodo_origen = $1
         ORDER BY orden
         FOR UPDATE`,
        [decisionNodeId],
      );
      if (options.rows.length !== section.practicalCase.choices.length) {
        throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');
      }
      for (const [choiceIndex, choice] of section.practicalCase.choices.entries()) {
        const option = options.rows[choiceIndex];
        if (!option) throw new HttpError(409, 'DRAFT_CONTENT_INCOMPLETE');
        await client.query(
          `UPDATE lawware.opcion_decision
           SET texto = $2, orden = $3
           WHERE id_opcion = $1`,
          [option.id_opcion, choice.label, choiceIndex + 1],
        );
        await client.query(
          `UPDATE lawware.nodo_dilema
           SET titulo = $2, contenido = $3, orden_referencia = $4
           WHERE id_nodo = $1`,
          [option.id_nodo_destino, choice.resultTitle, choice.consequence, choiceIndex + 2],
        );
      }
    }
    return updated.rows[0];
  });
}

export async function publishWorld(pool: pg.Pool, userId: string, worldId: string) {
  const account = await findActiveAccount(pool, userId);
  if (!isTeacher(account.tipo_usuario)) throw new HttpError(403, 'TEACHER_ACCESS_REQUIRED');
  return withServiceTransaction(pool, 'editor', account.id_usuario, async client => {
    const world = await client.query<{ id_modulo: string; estado: string }>(
      `SELECT id_modulo, estado
       FROM lawware.modulo
       WHERE id_modulo = $1 AND creado_por = $2
       FOR UPDATE`,
      [worldId, account.id_usuario],
    );
    const record = world.rows[0];
    if (!record) throw new HttpError(404, 'MODULE_NOT_FOUND');
    if (record.estado === 'PUBLICADO') return { id: worldId, status: 'PUBLICADO' };

    const sections = await client.query<{ id_leccion_version: string; id_dilema_version: string }>(
      `SELECT lv.id_leccion_version, dv.id_dilema_version
       FROM lawware.leccion l
       JOIN lawware.leccion_version lv ON lv.id_leccion = l.id_leccion
       JOIN lawware.dilema_version dv ON dv.id_leccion_version = lv.id_leccion_version
       JOIN lawware.dilema d ON d.id_dilema = dv.id_dilema
       WHERE l.id_modulo = $1 AND d.id_modulo = $1
         AND lv.estado = 'BORRADOR' AND dv.estado = 'BORRADOR'
       ORDER BY l.orden
       FOR UPDATE OF lv, dv`,
      [worldId],
    );
    if (sections.rowCount !== 4) throw new HttpError(409, 'WORLD_CONTENT_INCOMPLETE');

    for (const section of sections.rows) {
      await client.query(
        `UPDATE lawware.leccion_version
         SET estado = 'PUBLICADA', fecha_publicacion = clock_timestamp()
         WHERE id_leccion_version = $1`,
        [section.id_leccion_version],
      );
      await client.query(
        `UPDATE lawware.dilema_version
         SET estado = 'PUBLICADA', fecha_publicacion = clock_timestamp()
         WHERE id_dilema_version = $1`,
        [section.id_dilema_version],
      );
    }
    await client.query(
      `UPDATE lawware.modulo
       SET estado = 'PUBLICADO', fecha_actualizacion = clock_timestamp()
       WHERE id_modulo = $1 AND creado_por = $2`,
      [worldId, account.id_usuario],
    );
    return { id: worldId, status: 'PUBLICADO' };
  });
}
