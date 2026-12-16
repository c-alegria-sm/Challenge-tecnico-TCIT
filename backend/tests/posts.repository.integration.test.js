import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../src/db/pool.js';
import { createPostsRepository } from '../src/repositories/posts.repository.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('postsRepository (integración real PostgreSQL)', () => {
  let dbPool;
  let repository;

  beforeAll(() => {
    dbPool = createPool(testDbUrl);
    repository = createPostsRepository(dbPool);
  });

  afterAll(async () => {
    if (dbPool) {
      await dbPool.end();
    }
  });

  it('ejecuta ping, create, findAll DESC y deleteById sobre PostgreSQL real', async () => {
    await repository.ping();

    const suffix = Date.now();
    const createdIds = [];

    try {
      const first = await repository.create({
        name: `Int Uno ${suffix}`,
        description: 'Primer registro de integración',
      });
      createdIds.push(first.id);

      const second = await repository.create({
        name: `Int Dos ${suffix}`,
        description: 'Segundo registro de integración',
      });
      createdIds.push(second.id);

      const all = await repository.findAll();
      const idxSecond = all.findIndex((p) => p.id === second.id);
      const idxFirst = all.findIndex((p) => p.id === first.id);
      expect(idxSecond).toBeGreaterThanOrEqual(0);
      expect(idxFirst).toBeGreaterThan(idxSecond);

      const deleted = await repository.deleteById(first.id);
      expect(deleted).toEqual(first);

      const deletedAgain = await repository.deleteById(first.id);
      expect(deletedAgain).toBeNull();
    } finally {
      for (const id of createdIds) {
        await repository.deleteById(id).catch(() => {});
      }
    }
  });
});
