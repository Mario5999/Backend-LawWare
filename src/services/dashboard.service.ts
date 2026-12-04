import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { getDashboard } from '../repositories/learning.repository.js';

export function createDashboardService(databasePool: pg.Pool | undefined) {
  return {
    getCurrentDashboard(userId: string) {
      if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
      return getDashboard(databasePool, userId);
    },
  };
}
