import { describe, it, expect, vi } from 'vitest';
import { createPostsRepository } from '../src/repositories/posts.repository.js';
import { createPool } from '../src/db/pool.js';

describe('postsRepository', () => {
  it('findAll consulta todos los posts ordenados por id descendente sin interpolación', async () => {
    const rows = [
      { id: 2, name: 'POST 2', description: 'Desc 2' },
      { id: 1, name: 'POST 1', description: 'Desc 1' },
    ];
    const pool = { query: vi.fn().mockResolvedValue({ rows }) };
    const repo = createPostsRepository(pool);

    const result = await repo.findAll();

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledWith(
      'SELECT id, name, description FROM posts ORDER BY id DESC'
    );
    expect(result).toEqual(rows);
  });

  it('create inserta usando parámetros posicionales y devuelve el registro creado', async () => {
    const created = { id: 1, name: 'Nuevo', description: 'Detalle' };
    const pool = { query: vi.fn().mockResolvedValue({ rows: [created] }) };
    const repo = createPostsRepository(pool);

    const result = await repo.create({ name: 'Nuevo', description: 'Detalle' });

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledWith(
      'INSERT INTO posts (name, description) VALUES ($1, $2) RETURNING id, name, description',
      ['Nuevo', 'Detalle']
    );
    expect(result).toEqual(created);
  });

  it('deleteById elimina usando parámetro posicional y devuelve el registro eliminado', async () => {
    const deleted = { id: 3, name: 'Viejo', description: 'Para borrar' };
    const pool = { query: vi.fn().mockResolvedValue({ rows: [deleted] }) };
    const repo = createPostsRepository(pool);

    const result = await repo.deleteById(3);

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledWith(
      'DELETE FROM posts WHERE id = $1 RETURNING id, name, description',
      [3]
    );
    expect(result).toEqual(deleted);
  });

  it('deleteById devuelve null cuando no existe un registro con ese id', async () => {
    const pool = { query: vi.fn().mockResolvedValue({ rows: [] }) };
    const repo = createPostsRepository(pool);

    const result = await repo.deleteById(999);

    expect(pool.query).toHaveBeenCalledWith(
      'DELETE FROM posts WHERE id = $1 RETURNING id, name, description',
      [999]
    );
    expect(result).toBeNull();
  });

  it('ping ejecuta SELECT 1 para comprobar conectividad con la base de datos', async () => {
    const pool = { query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }) };
    const repo = createPostsRepository(pool);

    await repo.ping();

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('createPool registra un listener de error para evitar caída del proceso ante desconexiones', async () => {
    const testPool = createPool('postgres://postgres:postgres@localhost:5432/posts');

    try {
      expect(testPool.listenerCount('error')).toBeGreaterThanOrEqual(1);
      expect(() => testPool.emit('error', new Error('conexión inactiva perdida'))).not.toThrow();
    } finally {
      await testPool.end();
    }
  });
});
