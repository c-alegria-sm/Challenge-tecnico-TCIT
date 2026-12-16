import { pool } from '../db/pool.js';

/**
 * Repositorio de acceso a datos para la tabla posts.
 */
export function createPostsRepository(dbPool = pool) {
  return {
    async findAll() {
      const { rows } = await dbPool.query(
        'SELECT id, name, description FROM posts ORDER BY id DESC'
      );
      return rows;
    },

    async create({ name, description }) {
      const { rows } = await dbPool.query(
        'INSERT INTO posts (name, description) VALUES ($1, $2) RETURNING id, name, description',
        [name, description]
      );
      return rows[0];
    },

    async deleteById(id) {
      const { rows } = await dbPool.query(
        'DELETE FROM posts WHERE id = $1 RETURNING id, name, description',
        [id]
      );
      return rows[0] ?? null;
    },

    async ping() {
      await dbPool.query('SELECT 1');
    },
  };
}
