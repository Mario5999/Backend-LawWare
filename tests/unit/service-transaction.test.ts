import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { withServiceTransaction } from '../../src/infrastructure/database/service-transaction.js';

function mockedPool() {
  const query = vi.fn(async (_sql: string, _values?: unknown[]) => ({ rows: [] }));
  const release = vi.fn();
  const client = { query, release };
  const pool = { connect: vi.fn(async () => client) } as unknown as pg.Pool;
  return { pool, query };
}

describe('service transactions', () => {
  it('uses the fixed profile role and sets the trusted user context in one transaction', async () => {
    const { pool, query } = mockedPool();

    await withServiceTransaction(pool, 'profile', 'trusted-user-id', async client => {
      await client.query('SELECT 1');
    });

    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      'BEGIN',
      'SET LOCAL ROLE lawware_profile_service',
      "SELECT set_config('app.user_id', $1, true)",
      'SELECT 1',
      'COMMIT',
    ]);
    expect(query.mock.calls[2]?.[1]).toEqual(['trusted-user-id']);
  });

  it('does not set an app user context for a service-level document query', async () => {
    const { pool, query } = mockedPool();

    await withServiceTransaction(pool, 'privacy', undefined, async () => undefined);

    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      'BEGIN',
      'SET LOCAL ROLE lawware_privacy_service',
      'COMMIT',
    ]);
  });
});
