import pg from 'pg';

const { Pool } = pg;

/**
 * Crea un pool de conexiones PostgreSQL.
 */
export function createPool(connectionString = process.env.DATABASE_URL) {
  const dbPool = new Pool({ connectionString });
  dbPool.on('error', (err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Error inesperado en el pool de PostgreSQL:', err.message);
    }
  });
  return dbPool;
}

export const pool = createPool();
