import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { z } from 'zod';
import { HttpError } from '../shared/errors/http-error.js';
import { getCase, recordCaseDecision } from '../repositories/learning.repository.js';

const decisionSchema = z.strictObject({ optionId: z.uuid() });

export function createCasesService(
  databasePool: pg.Pool | undefined,
  xpRewards: AppConfig['xpRewards'] = { lessonCompletion: 0, caseCompletion: 0, moduleCompletion: 0 },
) {
  function requirePool(): pg.Pool {
    if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
    return databasePool;
  }

  return {
    getCase: (userId: string, caseVersionId: string) => getCase(requirePool(), userId, caseVersionId),
    submitDecision(userId: string, caseVersionId: string, body: unknown) {
      const parsed = decisionSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, 'INVALID_DECISION');
      return recordCaseDecision(requirePool(), userId, caseVersionId, parsed.data.optionId, xpRewards);
    },
  };
}
