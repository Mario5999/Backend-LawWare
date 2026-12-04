import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { z } from 'zod';
import { HttpError } from '../shared/errors/http-error.js';
import { getLesson, getLessonProgress, recordLessonProgress } from '../repositories/learning.repository.js';

const progressSchema = z.strictObject({ completed: z.boolean() });

export function createLessonsService(
  databasePool: pg.Pool | undefined,
  xpRewards: AppConfig['xpRewards'] = { lessonCompletion: 0, caseCompletion: 0, moduleCompletion: 0 },
) {
  function requirePool(): pg.Pool {
    if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
    return databasePool;
  }

  return {
    async getLesson(userId: string, lessonVersionId: string) {
      const pool = requirePool();
      const [lesson, progress] = await Promise.all([
        getLesson(pool, userId, lessonVersionId),
        getLessonProgress(pool, userId, lessonVersionId),
      ]);
      return { ...lesson, progress };
    },

    updateLessonProgress(userId: string, lessonVersionId: string, body: unknown) {
      const parsed = progressSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_PROGRESS');
      return recordLessonProgress(requirePool(), userId, lessonVersionId, parsed.data.completed, xpRewards);
    },
  };
}
