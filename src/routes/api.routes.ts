import { Router } from 'express';
import { authenticate } from '../middleware/authentication.js';
import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { createAchievementsRoutes } from './achievements.routes.js';
import { createAdministrationRoutes } from './administration.routes.js';
import { createAuthRoutes } from './auth.routes.js';
import { createCasesRoutes } from './cases.routes.js';
import { createDashboardRoutes } from './dashboard.routes.js';
import { createLegalRoutes } from './legal.routes.js';
import { createLearningPathRoutes } from './learning-path.routes.js';
import { createLessonsRoutes } from './lessons.routes.js';
import { createModulesRoutes } from './modules.routes.js';
import { createProfileRoutes } from './profile.routes.js';
import { createAuthService } from '../services/auth.service.js';
import { createAchievementsService } from '../services/achievements.service.js';
import { createCasesService } from '../services/cases.service.js';
import { createDashboardService } from '../services/dashboard.service.js';
import { createLearningPathService } from '../services/learning-path.service.js';
import { createLessonsService } from '../services/lessons.service.js';
import { createModulesService } from '../services/modules.service.js';
import { createPrivacyService } from '../services/privacy.service.js';
import { createProfileService } from '../services/profile.service.js';
import { createAdministrationService } from '../services/administration.service.js';

export type ApiDependencies = {
  databasePool?: pg.Pool;
  authPool?: pg.Pool;
};

export function createApiRoutes(config: AppConfig, dependencies: ApiDependencies = {}): Router {
  const router = Router();
  const authService = createAuthService(dependencies.authPool);
  const requireAuthentication = authenticate(authService);
  const achievementsService = createAchievementsService(dependencies.databasePool);
  const administrationService = createAdministrationService(dependencies.databasePool);
  const casesService = createCasesService(dependencies.databasePool, config.xpRewards);
  const dashboardService = createDashboardService(dependencies.databasePool);
  const learningPathService = createLearningPathService(dependencies.databasePool);
  const lessonsService = createLessonsService(dependencies.databasePool, config.xpRewards);
  const modulesService = createModulesService(dependencies.databasePool);
  const profileService = createProfileService(dependencies.databasePool);
  const privacyService = createPrivacyService(dependencies.databasePool);

  router.use('/auth', createAuthRoutes(requireAuthentication, authService));
  router.use('/legal', createLegalRoutes(privacyService));
  router.use('/me/profile', createProfileRoutes(requireAuthentication, profileService));
  router.use('/me/learning-path', createLearningPathRoutes(requireAuthentication, learningPathService));
  router.use('/me/achievements', createAchievementsRoutes(requireAuthentication, achievementsService));
  router.use('/me/dashboard', createDashboardRoutes(requireAuthentication, dashboardService));
  router.use('/modules', createModulesRoutes(requireAuthentication, modulesService));
  router.use('/lessons', createLessonsRoutes(requireAuthentication, lessonsService));
  router.use('/cases', createCasesRoutes(requireAuthentication, casesService));
  router.use('/teacher/modules', createAdministrationRoutes(requireAuthentication, administrationService));
  return router;
}
