import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { getAchievements } from '../repositories/learning.repository.js';

export function createAchievementsService(databasePool: pg.Pool | undefined) {
  return {
    getCurrentAchievements(userId: string) {
      if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
      return getAchievements(databasePool, userId);
    },
  };
}
