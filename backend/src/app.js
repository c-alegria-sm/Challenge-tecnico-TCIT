import express from 'express';
import cors from 'cors';
import { createPostsRepository } from './repositories/posts.repository.js';
import { createPostsController } from './controllers/posts.controller.js';
import { createPostsRouter } from './routes/posts.routes.js';

/**
 * Crea y configura la aplicación Express sin iniciar el servidor HTTP.
 */
export function createApp({
  postsRepository = createPostsRepository(),
  allowedOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
} = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || requestOrigin === allowedOrigin) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', async (_req, res) => {
    try {
      if (typeof postsRepository.ping === 'function') {
        await postsRepository.ping();
      }
      return res.json({ status: 'ok' });
    } catch {
      return res.status(503).json({ status: 'error' });
    }
  });

  const postsController = createPostsController(postsRepository);
  app.use('/posts', createPostsRouter(postsController));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
      return res.status(400).json({ error: 'JSON inválido en el cuerpo de la solicitud' });
    }

    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'El cuerpo de la solicitud excede el tamaño permitido' });
    }

    if (err instanceof URIError) {
      return res.status(400).json({ error: 'URL de solicitud inválida' });
    }

    if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'Solicitud inválida' });
    }

    if (process.env.NODE_ENV !== 'test') {
      console.error(err);
    }

    return res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}
