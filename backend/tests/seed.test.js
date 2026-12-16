import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { MOCK_POSTS, seedPosts } from '../src/db/seed.js';

describe('seedPosts', () => {
  it('carga dotenv/config antes de instanciar pool.js para respetar backend/.env en ejecución local', () => {
    const source = readFileSync(new URL('../src/db/seed.js', import.meta.url), 'utf8');
    const dotenvIndex = source.indexOf("import 'dotenv/config'");
    const poolIndex = source.indexOf("from './pool.js'");

    expect(dotenvIndex).toBeGreaterThanOrEqual(0);
    expect(poolIndex).toBeGreaterThan(dotenvIndex);
  });

  it('define exactamente 100 mock posts válidos en español', () => {
    expect(MOCK_POSTS).toHaveLength(100);

    const names = new Set();
    for (const post of MOCK_POSTS) {
      expect(typeof post.name).toBe('string');
      expect(typeof post.description).toBe('string');
      expect(post.name.trim().length).toBeGreaterThan(0);
      expect(post.description.trim().length).toBeGreaterThan(0);
      names.add(post.name);
    }

    expect(names.size).toBe(100);
  });

  it('inserta los 100 mock posts en un único INSERT multi-fila parametrizado cuando la tabla está vacía', async () => {
    const insertedRows = MOCK_POSTS.map((post, idx) => ({ id: idx + 1, ...post }));
    const pool = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ total: 0 }] })
        .mockResolvedValueOnce({ rows: insertedRows }),
    };

    const result = await seedPosts(pool);

    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(pool.query).toHaveBeenNthCalledWith(
      1,
      'SELECT COUNT(*)::int AS total FROM posts'
    );

    const [insertSql, insertParams] = pool.query.mock.calls[1];
    expect(insertSql).toContain('INSERT INTO posts (name, description) VALUES');
    expect(insertSql).toContain('RETURNING id, name, description');
    expect(insertSql).toContain('($1, $2)');
    expect(insertSql).toContain('($199, $200)');
    expect(insertParams).toHaveLength(200);
    expect(insertParams[0]).toBe(MOCK_POSTS[0].name);
    expect(insertParams[1]).toBe(MOCK_POSTS[0].description);

    expect(result).toEqual({
      inserted: 100,
      skipped: false,
      posts: insertedRows,
    });
  });

  it('omite la inserción cuando la tabla ya tiene registros y no se pasan flags', async () => {
    const pool = {
      query: vi.fn().mockResolvedValueOnce({ rows: [{ total: 8 }] }),
    };

    const result = await seedPosts(pool);

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      inserted: 0,
      skipped: true,
      existing: 8,
    });
  });

  it('inserta los 100 mock posts incluso con registros existentes cuando force es true', async () => {
    const insertedRows = MOCK_POSTS.map((post, idx) => ({ id: idx + 9, ...post }));
    const pool = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ total: 8 }] })
        .mockResolvedValueOnce({ rows: insertedRows }),
    };

    const result = await seedPosts(pool, { force: true });

    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      inserted: 100,
      skipped: false,
      posts: insertedRows,
    });
  });

  it('reinicia la tabla en una transacción (BEGIN, TRUNCATE, INSERT, COMMIT) cuando reset es true', async () => {
    const insertedRows = MOCK_POSTS.map((post, idx) => ({ id: idx + 1, ...post }));
    const client = {
      query: vi
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // TRUNCATE
        .mockResolvedValueOnce({ rows: insertedRows }) // INSERT
        .mockResolvedValueOnce({}), // COMMIT
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn().mockResolvedValue(client),
      query: vi.fn(),
    };

    const result = await seedPosts(pool, { reset: true });

    expect(pool.connect).toHaveBeenCalledTimes(1);
    expect(pool.query).not.toHaveBeenCalled();
    expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(client.query).toHaveBeenNthCalledWith(
      2,
      'TRUNCATE TABLE posts RESTART IDENTITY'
    );
    expect(client.query.mock.calls[2][0]).toContain(
      'INSERT INTO posts (name, description) VALUES'
    );
    expect(client.query.mock.calls[2][1]).toHaveLength(200);
    expect(client.query).toHaveBeenNthCalledWith(4, 'COMMIT');
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      inserted: 100,
      skipped: false,
      reset: true,
      posts: insertedRows,
    });
  });

  it('ejecuta ROLLBACK y libera el cliente si falla el INSERT en modo reset', async () => {
    const client = {
      query: vi
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // TRUNCATE
        .mockRejectedValueOnce(new Error('Fallo de BD')) // INSERT
        .mockResolvedValueOnce({}), // ROLLBACK
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn().mockResolvedValue(client),
    };

    await expect(seedPosts(pool, { reset: true })).rejects.toThrow('Fallo de BD');

    expect(client.query).toHaveBeenNthCalledWith(4, 'ROLLBACK');
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
