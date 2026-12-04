import { z } from 'zod';
import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { createWorld, getTeacherWorld, listTeacherWorlds, publishWorld, updateWorld, type WorldInput } from '../repositories/administration.repository.js';

const choiceSchema = z.strictObject({
  label: z.string().trim().min(1).max(300),
  resultTitle: z.string().trim().min(1).max(120),
  consequence: z.string().trim().min(1).max(500),
});

const sectionSchema = z.strictObject({
  title: z.string().trim().min(1).max(180),
  introduction: z.string().trim().min(1).max(600),
  keyIdea: z.string().trim().min(1).max(250),
  detailTitle: z.string().trim().min(1).max(180),
  detailText: z.string().trim().min(1).max(700),
  warryTip: z.string().trim().max(250).nullable(),
  practicalCase: z.strictObject({
    title: z.string().trim().min(1).max(180),
    person: z.string().trim().max(120).nullable(),
    quote: z.string().trim().max(200).nullable(),
    scenario: z.string().trim().min(1).max(1000),
    question: z.string().trim().min(1).max(250),
    warryTip: z.string().trim().max(250).nullable(),
    choices: z.array(choiceSchema).length(4),
  }),
});

const worldSchema = z.strictObject({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().min(1).max(2000),
  audience: z.enum(['ESTUDIANTES', 'PUBLICO_GENERAL']),
  level: z.enum(['BASICO', 'INTERMEDIO', 'AVANZADO']),
  sections: z.array(sectionSchema).length(4),
});

export function createAdministrationService(databasePool: pg.Pool | undefined) {
  function requirePool(): pg.Pool {
    if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
    return databasePool;
  }

  return {
    listTeacherModules: (userId: string) => listTeacherWorlds(requirePool(), userId),
    getTeacherModule(userId: string, worldId: string) {
      if (!z.uuid().safeParse(worldId).success) throw new HttpError(400, 'INVALID_MODULE_ID');
      return getTeacherWorld(requirePool(), userId, worldId);
    },
    createTeacherModule(userId: string, body: unknown) {
      const parsed = worldSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_MODULE');
      const input: WorldInput = parsed.data;
      return createWorld(requirePool(), userId, input);
    },
    updateTeacherModule(userId: string, worldId: string, body: unknown) {
      if (!z.uuid().safeParse(worldId).success) throw new HttpError(400, 'INVALID_MODULE_ID');
      const parsed = worldSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_MODULE');
      return updateWorld(requirePool(), userId, worldId, parsed.data);
    },
    publishTeacherModule(userId: string, worldId: string) {
      if (!z.uuid().safeParse(worldId).success) throw new HttpError(400, 'INVALID_MODULE_ID');
      return publishWorld(requirePool(), userId, worldId);
    },
  };
}
