import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

function createInMemoryRepository(initialPosts = []) {
  let posts = initialPosts.map((p) => ({ ...p }));
  let nextId = posts.length > 0 ? Math.max(...posts.map((p) => p.id)) + 1 : 1;

  return {
    async findAll() {
      return [...posts].sort((a, b) => b.id - a.id).map((p) => ({ ...p }));
    },
    async create({ name, description }) {
      const post = { id: nextId++, name, description };
      posts.push(post);
      return { ...post };
    },
    async deleteById(id) {
      const index = posts.findIndex((p) => p.id === id);
      if (index === -1) return null;
      const [removed] = posts.splice(index, 1);
      return { ...removed };
    },
    async ping() {
      return undefined;
    },
  };
}

describe('API /posts', () => {
  const ALLOWED_ORIGIN = 'http://localhost:5173';
  let repository;
  let app;

  beforeEach(() => {
    repository = createInMemoryRepository();
    app = createApp({ postsRepository: repository, allowedOrigin: ALLOWED_ORIGIN });
  });

  it('GET /posts devuelve 200 y lista vacía inicialmente', async () => {
    const res = await request(app).get('/posts');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('POST /posts crea un post recortando espacios, responde 201 y GET /posts lo lista en orden', async () => {
    const createRes1 = await request(app)
      .post('/posts')
      .send({ name: '  Post 1  ', description: '  Desc 1  ' });

    expect(createRes1.status).toBe(201);
    expect(createRes1.body).toEqual({
      id: 1,
      name: 'Post 1',
      description: 'Desc 1',
    });

    const createRes2 = await request(app)
      .post('/posts')
      .send({ name: 'Post 2', description: 'Desc 2' });

    expect(createRes2.status).toBe(201);

    const listRes = await request(app).get('/posts');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual([
      { id: 2, name: 'Post 2', description: 'Desc 2' },
      { id: 1, name: 'Post 1', description: 'Desc 1' },
    ]);
  });

  describe('validaciones de POST /posts', () => {
    it.each([
      { label: 'body vacío', payload: {} },
      { label: 'name faltante', payload: { description: 'Desc' } },
      { label: 'name solo espacios', payload: { name: '   ', description: 'Desc' } },
      { label: 'description faltante', payload: { name: 'Nombre' } },
      { label: 'description solo espacios', payload: { name: 'Nombre', description: '   ' } },
      { label: 'name numérico', payload: { name: 123, description: 'Desc' } },
      { label: 'description null', payload: { name: 'Nombre', description: null } },
      { label: 'name sobre 255 caracteres', payload: { name: 'a'.repeat(256), description: 'Desc' } },
      { label: 'description sobre 1000 caracteres', payload: { name: 'Nombre', description: 'b'.repeat(1001) } },
      { label: 'name con carácter NUL', payload: { name: 'Mal\u0000nombre', description: 'Desc' } },
      { label: 'description con carácter NUL', payload: { name: 'Nombre', description: 'Mal\u0000desc' } },
    ])('rechaza con 400 cuando: $label', async ({ payload }) => {
      const res = await request(app).post('/posts').send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTruthy();
      expect(res.body.details).toBeDefined();
      expect(res.body.stack).toBeUndefined();
    });

    it('rechaza con 400 cuando el JSON del body está malformado', async () => {
      const res = await request(app)
        .post('/posts')
        .set('Content-Type', 'application/json')
        .send('{');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'JSON inválido en el cuerpo de la solicitud' });
      expect(res.body.stack).toBeUndefined();
    });
  });

  it('DELETE /posts/:id elimina el post, devuelve el registro eliminado y ya no aparece en GET /posts', async () => {
    await request(app).post('/posts').send({ name: 'Post 1', description: 'Desc 1' });
    await request(app).post('/posts').send({ name: 'Post 2', description: 'Desc 2' });

    const delRes = await request(app).delete('/posts/1');

    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({
      id: 1,
      name: 'Post 1',
      description: 'Desc 1',
    });

    const listRes = await request(app).get('/posts');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual([
      { id: 2, name: 'Post 2', description: 'Desc 2' },
    ]);
  });

  it('DELETE /posts/:id devuelve 404 si el id numérico no existe', async () => {
    const res = await request(app).delete('/posts/999');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post no encontrado' });
  });

  it.each(['abc', '0', '-5', '1.5', '999999999999'])(
    'DELETE /posts/%s devuelve 400 por id inválido',
    async (invalidId) => {
      const res = await request(app).delete(`/posts/${invalidId}`);

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTruthy();
      expect(res.body.stack).toBeUndefined();
    }
  );

  it('configura CORS acotado al origen permitido y nunca *', async () => {
    const allowedRes = await request(app)
      .get('/posts')
      .set('Origin', ALLOWED_ORIGIN);

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);

    const blockedRes = await request(app)
      .get('/posts')
      .set('Origin', 'http://malicious.test');

    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('devuelve 500 sin filtrar detalles ni stack ante fallo inesperado del repositorio', async () => {
    const failingRepo = {
      async findAll() {
        throw new Error('password authentication failed for user secret_db');
      },
      async create() {
        throw new Error('unexpected');
      },
      async deleteById() {
        throw new Error('unexpected');
      },
    };
    const failingApp = createApp({ postsRepository: failingRepo, allowedOrigin: ALLOWED_ORIGIN });

    const res = await request(failingApp).get('/posts');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Error interno del servidor' });
    expect(JSON.stringify(res.body)).not.toContain('secret_db');
    expect(res.body.stack).toBeUndefined();
  });

  it('devuelve 404 en JSON para rutas inexistentes', async () => {
    const res = await request(app).get('/otro');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Ruta no encontrada' });
  });

  it('devuelve 400 ante URI malformada como DELETE /posts/%E0', async () => {
    const res = await request(app).delete('/posts/%E0');

    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(res.body.stack).toBeUndefined();
  });

  it('devuelve 415 ante Content-Encoding no soportado en lugar de 500', async () => {
    const res = await request(app)
      .post('/posts')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'unsupported')
      .send('{"name":"Test","description":"Desc"}');

    expect(res.status).toBe(415);
    expect(res.body.error).toBeTruthy();
    expect(res.body.stack).toBeUndefined();
  });

  it('omite el encabezado x-powered-by en las respuestas', async () => {
    const res = await request(app).get('/posts');

    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /health responde 200 ok cuando la BD responde y 503 error cuando falla ping', async () => {
    const okRes = await request(app).get('/health');
    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({ status: 'ok' });

    const brokenApp = createApp({
      postsRepository: {
        ...repository,
        async ping() {
          throw new Error('BD caída');
        },
      },
      allowedOrigin: ALLOWED_ORIGIN,
    });

    const errRes = await request(brokenApp).get('/health');
    expect(errRes.status).toBe(503);
    expect(errRes.body).toEqual({ status: 'error' });
    expect(errRes.body.stack).toBeUndefined();
  });
});
