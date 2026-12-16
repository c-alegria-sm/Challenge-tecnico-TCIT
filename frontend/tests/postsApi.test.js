import { describe, it, expect, vi, afterEach } from 'vitest';
import { postsApi } from '../src/features/posts/postsApi.js';

describe('postsApi', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('adjunta el código de estado HTTP en errores del servidor (ej. 404)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Post no encontrado' }),
    });

    await expect(postsApi.deletePost(999)).rejects.toMatchObject({
      message: 'Post no encontrado',
      status: 404,
    });
  });

  it('traduce fallos de red a un mensaje claro en español', async () => {
    globalThis.fetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(postsApi.getPosts()).rejects.toThrow(
      'No se pudo conectar con el servidor. Verifica tu conexión.'
    );
  });

  it('rechaza respuestas 200 con cuerpo no-JSON o estructura inválida', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });

    await expect(postsApi.getPosts()).rejects.toThrow('Respuesta inválida del servidor');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => null,
    });

    await expect(postsApi.getPosts()).rejects.toThrow('Respuesta inválida del servidor');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ['no-es-objeto'],
    });

    await expect(
      postsApi.createPost({ name: 'A', description: 'B' })
    ).rejects.toThrow('Respuesta inválida del servidor');
  });
});
