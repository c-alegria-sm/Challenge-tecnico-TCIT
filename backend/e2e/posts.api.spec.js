import { test, expect } from '@playwright/test';

test.describe('API /posts (E2E)', () => {
  test('crea, lista, elimina y maneja 404/400 contra el backend real', async ({ request }) => {
    const suffix = Date.now();
    const payload = {
      name: `Post E2E ${suffix}`,
      description: 'Registro de prueba contra PostgreSQL',
    };

    const createRes = await request.post('/posts', { data: payload });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created).toMatchObject(payload);
    expect(typeof created.id).toBe('number');

    try {
      const listRes = await request.get('/posts');
      expect(listRes.status()).toBe(200);
      const list = await listRes.json();
      expect(list.some((item) => item.id === created.id && item.name === payload.name)).toBe(true);

      const deleteRes = await request.delete(`/posts/${created.id}`);
      expect(deleteRes.status()).toBe(200);
      expect(await deleteRes.json()).toEqual(created);

      const deleteAgainRes = await request.delete(`/posts/${created.id}`);
      expect(deleteAgainRes.status()).toBe(404);
    } finally {
      await request.delete(`/posts/${created.id}`).catch(() => {});
    }
  });

  test('rechaza payloads e ids inválidos con 400', async ({ request }) => {
    const invalidCreate = await request.post('/posts', {
      data: { name: '   ', description: '' },
    });
    expect(invalidCreate.status()).toBe(400);

    const invalidDelete = await request.delete('/posts/abc');
    expect(invalidDelete.status()).toBe(400);
  });
});
