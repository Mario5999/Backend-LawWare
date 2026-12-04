import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { withTransaction } from '../../src/infrastructure/database/transaction.js';

function mockedPool(options: { failBegin?: boolean; failCommit?: boolean; failRollback?: boolean } = {}) {
  const query = vi.fn(async (sql: string) => {
    if (sql === 'BEGIN' && options.failBegin) throw new Error('begin failed');
    if (sql === 'COMMIT' && options.failCommit) throw new Error('commit failed');
    if (sql === 'ROLLBACK' && options.failRollback) throw new Error('rollback failed');
    return { rows: [] };
  });
  const release = vi.fn();
  const client = { query, release };
  const pool = { connect: vi.fn(async () => client) } as unknown as pg.Pool;
  return { pool, query, release };
}

describe('transaction management', () => {
  it('uses one connection and commits before release', async () => {
    const { pool, query, release } = mockedPool();
    await expect(withTransaction(pool, async client => {
      await client.query('SELECT $1', ['value']);
      return 42;
    })).resolves.toBe(42);

    expect(query.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', 'SELECT $1', 'COMMIT']);
    expect(release).toHaveBeenCalledWith(false);
  });

  it('rolls back and releases when the operation fails', async () => {
    const { pool, query, release } = mockedPool();
    await expect(withTransaction(pool, async () => { throw new Error('test'); })).rejects.toThrow('test');
    expect(query.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', 'ROLLBACK']);
    expect(release).toHaveBeenCalledWith(false);
  });

  it('discards the connection if BEGIN, COMMIT or ROLLBACK fails', async () => {
    const begin = mockedPool({ failBegin: true });
    await expect(withTransaction(begin.pool, async () => 1)).rejects.toThrow('begin failed');
    expect(begin.release).toHaveBeenCalledWith(true);

    const commit = mockedPool({ failCommit: true });
    await expect(withTransaction(commit.pool, async () => 1)).rejects.toThrow('commit failed');
    expect(commit.release).toHaveBeenCalledWith(true);

    const rollback = mockedPool({ failRollback: true });
    await expect(withTransaction(rollback.pool, async () => { throw new Error('operation failed'); })).rejects.toThrow('operation failed');
    expect(rollback.release).toHaveBeenCalledWith(true);
  });
});
