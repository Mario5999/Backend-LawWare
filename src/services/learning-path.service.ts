import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { listModules } from '../repositories/learning.repository.js';

export function createLearningPathService(databasePool: pg.Pool | undefined) {
  return {
    getCurrentLearningPath(userId: string) {
      if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
      return listModules(databasePool, userId);
    },
  };
}
