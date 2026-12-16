import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { pool } from './pool.js';

const TOPICS = [
  {
    area: 'React',
    detail: 'componentes funcionales, composición de vistas y manejo de formularios accesibles',
  },
  {
    area: 'Redux',
    detail: 'slices, acciones puras, selectores memoizados y actualización inmutable del store',
  },
  {
    area: 'Vite',
    detail: 'compilación rápida con módulos ES, recarga en caliente y empaquetado de producción',
  },
  {
    area: 'Tailwind',
    detail: 'tokens de diseño, utilidades responsivas y consistencia visual en móviles de 375 px',
  },
  {
    area: 'Node.js',
    detail: 'ejecución asíncrona orientada a eventos, variables de entorno y cierre limpio de procesos',
  },
  {
    area: 'Express',
    detail: 'enrutamiento REST, controladores desacoplados, CORS acotado y manejo uniforme de errores',
  },
  {
    area: 'PostgreSQL',
    detail: 'consultas SQL parametrizadas, integridad referencial y uso de índices B-Tree',
  },
  {
    area: 'Docker',
    detail: 'contenedores reproducibles, healthchecks entre servicios y volúmenes persistentes',
  },
  {
    area: 'Playwright',
    detail: 'pruebas de extremo a extremo en navegador real y conteo estricto de peticiones HTTP',
  },
  {
    area: 'Arquitectura',
    detail: 'separación por capas, contratos JSON en camelCase y límites claros de responsabilidad',
  },
];

const ANGLES = [
  {
    label: 'fundamentos prácticos',
    summary: 'Revisión inicial de conceptos clave aplicados a',
  },
  {
    label: 'configuración base',
    summary: 'Guía paso a paso para dejar lista la configuración de',
  },
  {
    label: 'buenas prácticas',
    summary: 'Convenciones recomendadas para mantener código claro en',
  },
  {
    label: 'validación de entradas',
    summary: 'Control estricto de tipos, largos máximos y mensajes útiles en',
  },
  {
    label: 'manejo de errores',
    summary: 'Estrategias de recuperación segura y respuestas consistentes en',
  },
  {
    label: 'rendimiento',
    summary: 'Criterios para evitar cuellos de botella y trabajo redundante en',
  },
  {
    label: 'pruebas automatizadas',
    summary: 'Casos esenciales bajo flujo TDD para verificar',
  },
  {
    label: 'experiencia responsive',
    summary: 'Adaptación de tablas, filtros y diálogos sin desbordes en',
  },
  {
    label: 'seguridad',
    summary: 'Protección frente a entradas maliciosas y exposición accidental en',
  },
  {
    label: 'mantenibilidad',
    summary: 'Organización modular orientada a futuras ampliaciones en',
  },
];

export const MOCK_POSTS = Array.from({ length: 100 }, (_, index) => {
  const topic = TOPICS[Math.floor(index / ANGLES.length)];
  const angle = ANGLES[index % ANGLES.length];
  const number = String(index + 1).padStart(3, '0');

  return {
    name: `Post ${number} — ${topic.area}: ${angle.label}`,
    description: `${angle.summary} ${topic.area}: ${topic.detail}.`,
  };
});

function buildBulkInsertQuery(posts) {
  const placeholders = [];
  const values = [];

  posts.forEach((post, index) => {
    const offset = index * 2;
    placeholders.push(`($${offset + 1}, $${offset + 2})`);
    values.push(post.name, post.description);
  });

  return {
    sql: `INSERT INTO posts (name, description) VALUES ${placeholders.join(', ')} RETURNING id, name, description`,
    values,
  };
}

/**
 * Inserta posts de prueba en una única consulta multi-fila parametrizada.
 */
export async function seedPosts(dbPool = pool, { force = false, reset = false } = {}) {
  const { sql, values } = buildBulkInsertQuery(MOCK_POSTS);

  if (reset) {
    const client = typeof dbPool.connect === 'function' ? await dbPool.connect() : dbPool;
    try {
      await client.query('BEGIN');
      await client.query('TRUNCATE TABLE posts RESTART IDENTITY');
      const { rows } = await client.query(sql, values);
      await client.query('COMMIT');
      return {
        inserted: rows.length,
        skipped: false,
        reset: true,
        posts: rows,
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      if (client !== dbPool && typeof client.release === 'function') {
        client.release();
      }
    }
  }

  const { rows: countRows } = await dbPool.query(
    'SELECT COUNT(*)::int AS total FROM posts'
  );
  const existing = countRows[0]?.total ?? 0;

  if (existing > 0 && !force) {
    return { inserted: 0, skipped: true, existing };
  }

  const { rows } = await dbPool.query(sql, values);

  return {
    inserted: rows.length,
    skipped: false,
    posts: rows,
  };
}

const isMain =
  Boolean(process.argv[1]) &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  const force = process.argv.includes('--force');
  const reset = process.argv.includes('--reset');

  try {
    const result = await seedPosts(pool, { force, reset });
    if (result.skipped) {
      console.log(
        `Seed omitido: la tabla ya contiene ${result.existing} posts (usa --force o --reset).`
      );
    } else if (result.reset) {
      console.log(
        `Seed reiniciado: tabla truncada y ${result.inserted} posts de prueba insertados.`
      );
    } else {
      console.log(`Seed completado: ${result.inserted} posts de prueba insertados.`);
    }
  } catch (err) {
    console.error('Error al ejecutar el seed de posts:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
