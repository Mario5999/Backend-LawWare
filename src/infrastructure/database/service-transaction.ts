import type pg from 'pg';
import { withTransaction } from './transaction.js';

export type DatabaseServiceRole = 'app' | 'auth' | 'profile' | 'privacy' | 'progress' | 'editor';

const roleSql: Record<DatabaseServiceRole, string> = {
  app: 'lawware_app',
  auth: 'lawware_auth_service',
  profile: 'lawware_profile_service',
  privacy: 'lawware_privacy_service',
  progress: 'lawware_progress_service',
  editor: 'lawware_editor_service',
};

export function withServiceTransaction<T>(
  pool: pg.Pool,
  role: DatabaseServiceRole,
  userId: string | undefined,
  operation: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  return withTransaction(pool, async client => {
    await client.query(`SET LOCAL ROLE ${roleSql[role]}`);
    if (userId) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    }
    return operation(client);
  });
}
