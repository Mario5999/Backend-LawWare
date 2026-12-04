import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { getCurrentLegalDocuments } from '../repositories/privacy.repository.js';

export type PrivacyService = ReturnType<typeof createPrivacyService>;

export function createPrivacyService(databasePool: pg.Pool | undefined) {
  return {
    async getCurrentDocuments() {
      if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
      return getCurrentLegalDocuments(databasePool);
    },
  };
}
