import type pg from 'pg';

export async function withTransaction<T>(
  pool: pg.Pool,
  operation: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let started = false;
  let discard = false;

  try {
    await client.query('BEGIN');
    started = true;
    const result = await operation(client);
    try {
      await client.query('COMMIT');
      started = false;
    } catch (error) {
      discard = true;
      throw error;
    }
    return result;
  } catch (error) {
    if (started) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
    } else {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
