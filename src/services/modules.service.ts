import type pg from 'pg';
import { HttpError } from '../shared/errors/http-error.js';
import { getModule, getModuleLessons, listModules, listPublicModules } from '../repositories/learning.repository.js';

export function createModulesService(databasePool: pg.Pool | undefined) {
  function requirePool(): pg.Pool {
    if (!databasePool) throw new HttpError(503, 'DATABASE_UNAVAILABLE');
    return databasePool;
  }

  return {
    listPublicModules: () => listPublicModules(requirePool()),
    listModules: (userId: string) => listModules(requirePool(), userId),
    getModule: (userId: string, moduleId: string) => getModule(requirePool(), userId, moduleId),
    listModuleLessons: (userId: string, moduleId: string) => getModuleLessons(requirePool(), userId, moduleId),
  };
}
