import { test, expect } from '@playwright/test';

const API_BASE_URL = (process.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');

test.describe('Gestor de Posts (E2E)', () => {
  test('crea en modal de confirmación, pagina de a 10, filtra y elimina; GET /posts se llama una sola vez', async ({
    page,
    request,
  }) => {
    let getPostsCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'GET' && new URL(req.url()).pathname === '/posts') {
        getPostsCount += 1;
      }
    });

    const createdIds = [];
    const suffix = Date.now();
    const firstName = `E2E Alfa ${suffix}`;
    const secondName = `E2E Beta ${suffix}`;

    try {
      const initialPostsPromise = page.waitForResponse(
        (res) =>
          res.request().method() === 'GET' &&
          new URL(res.url()).pathname === '/posts' &&
          res.ok()
      );

      await page.goto('/');
      const initialResponse = await initialPostsPromise;
      const initialPosts = await initialResponse.json();

      await expect(page.getByRole('heading', { name: 'Gestor de Posts' })).toBeVisible();
      await expect(page.locator('#posts-count')).not.toHaveText('Cargando...');
      expect(getPostsCount).toBe(1);

      const rows = page.locator('#posts-tbody tr');
      const rowCount = await rows.count();
      expect(rowCount).toBeLessThanOrEqual(10);

      if (initialPosts.length > 0) {
        await expect(rows.first().locator('td').first()).toHaveText(initialPosts[0].name);
      }

      const paginationNav = page.getByRole('navigation', { name: 'Paginación de posts' });
      if (await paginationNav.isVisible()) {
        const firstPageFirstCell = await rows.first().locator('td').first().innerText();
        await paginationNav.getByRole('button', { name: 'Siguiente' }).click();
        await expect(rows.first().locator('td').first()).not.toHaveText(firstPageFirstCell);
        expect(getPostsCount).toBe(1);
      }

      const createTrigger = page.getByRole('button', { name: 'Crear' });
      const deleteTrigger = page.getByRole('button', { name: 'Eliminar' });
      await expect(createTrigger).toBeVisible();
      expect(await deleteTrigger.innerText()).not.toMatch(/eliminar/i);

      async function createViaModal(name, description) {
        await createTrigger.click();
        const createDialog = page.getByRole('dialog');
        await expect(createDialog).toBeVisible();
        await createDialog.getByLabel('Nombre', { exact: true }).fill(name);
        await createDialog.getByLabel('Descripción').fill(description);
        await createDialog.getByRole('button', { name: 'Continuar' }).click();
        await expect(
          createDialog.getByRole('heading', { name: 'Confirmar nuevo post' })
        ).toBeVisible();
        await expect(createDialog.getByText(name)).toBeVisible();

        const createResponsePromise = page.waitForResponse(
          (res) =>
            res.request().method() === 'POST' &&
            new URL(res.url()).pathname === '/posts' &&
            res.status() === 201
        );
        await createDialog.getByRole('button', { name: 'Confirmar creación' }).click();
        const createdPost = await (await createResponsePromise).json();
        createdIds.push(createdPost.id);
        await expect(createDialog).toBeHidden();
      }

      await createViaModal(firstName, 'Descripción del primer post');
      await expect(rows.first().locator('td').first()).toHaveText(firstName);

      await createViaModal(secondName, 'Descripción del segundo post');
      await expect(rows.first().locator('td').first()).toHaveText(secondName);
      expect(getPostsCount).toBe(1);

      const filterInput = page.getByLabel('Filtro de Nombre');
      await filterInput.fill(`Alfa ${suffix}`);
      await filterInput.press('Enter');

      await expect(page.getByRole('cell', { name: firstName })).toBeVisible();
      await expect(page.getByRole('cell', { name: secondName })).toHaveCount(0);
      expect(getPostsCount).toBe(1);

      await page.getByRole('button', { name: 'Limpiar filtro' }).click();

      await page.getByRole('button', { name: 'Eliminar' }).click();
      await page.getByLabel(`Seleccionar ${firstName}`).check();
      await page.getByLabel(`Seleccionar ${secondName}`).check();

      await expect(page.getByRole('button', { name: 'Eliminar (2)' })).toBeVisible();
      await page.getByRole('button', { name: 'Eliminar (2)' }).click();

      const deleteDialog = page.getByRole('dialog');
      await expect(deleteDialog).toBeVisible();
      await deleteDialog.getByRole('button', { name: 'Confirmar eliminación' }).click();

      await expect(deleteDialog).toBeHidden();
      await expect(page.getByRole('cell', { name: firstName })).toHaveCount(0);
      await expect(page.getByRole('cell', { name: secondName })).toHaveCount(0);
      createdIds.length = 0;
      expect(getPostsCount).toBe(1);
    } finally {
      for (const id of createdIds) {
        await request.delete(`${API_BASE_URL}/posts/${id}`).catch(() => {});
      }
    }
  });

  test('interfaz y modal con textos máximos usables a 375px sin desborde horizontal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Gestor de Posts' })).toBeVisible();
    await expect(page.locator('#posts-count')).not.toHaveText('Cargando...');
    await expect(page.getByLabel('Filtro de Nombre')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Eliminar' })).toBeVisible();

    const paginationNav = page.getByRole('navigation', { name: 'Paginación de posts' });
    if (await paginationNav.isVisible()) {
      await expect(paginationNav.getByRole('button', { name: 'Siguiente' })).toBeVisible();
    }

    const overflowMain = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowMain).toBe(false);

    // Verificar modal en paso 2 con largos máximos (255/1000) a 375 px
    await page.getByRole('button', { name: 'Crear' }).click();
    const createDialog = page.getByRole('dialog');
    await expect(createDialog).toBeVisible();

    await createDialog.getByLabel('Nombre', { exact: true }).fill('A'.repeat(255));
    await createDialog.getByLabel('Descripción').fill('B'.repeat(1000));
    await createDialog.getByRole('button', { name: 'Continuar' }).click();

    const confirmBtn = createDialog.getByRole('button', { name: 'Confirmar creación' });
    await confirmBtn.scrollIntoViewIfNeeded();
    await expect(confirmBtn).toBeVisible();

    const overflowModal = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowModal).toBe(false);

    await page.keyboard.press('Escape');
    await expect(createDialog).toBeHidden();
  });
});
