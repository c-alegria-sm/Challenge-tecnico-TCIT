import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import App from '../src/App.jsx';
import { createAppStore } from '../src/app/store.js';
import { postsApi } from '../src/features/posts/postsApi.js';

vi.mock('../src/features/posts/postsApi.js', () => ({
  postsApi: {
    getPosts: vi.fn(),
    createPost: vi.fn(),
    deletePost: vi.fn(),
  },
}));

function renderApp({ strict = false } = {}) {
  const store = createAppStore();
  const content = (
    <Provider store={store}>
      <App />
    </Provider>
  );
  return {
    store,
    ...render(strict ? <StrictMode>{content}</StrictMode> : content),
  };
}

const samplePosts = [
  { id: 3, name: 'Otro tema', description: 'Backend con Express.' },
  { id: 2, name: 'POST 2', description: 'Estado global en Redux.' },
  { id: 1, name: 'POST 1', description: 'Bienvenidos al gestor.' },
];

describe('App', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('carga posts una sola vez incluso bajo StrictMode y renderiza header, contador y tabla', async () => {
    postsApi.getPosts.mockResolvedValueOnce(samplePosts);

    renderApp({ strict: true });

    expect(await screen.findByText('POST 1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gestor de Posts' })).toBeInTheDocument();
    expect(screen.getByText('3 posts')).toBeInTheDocument();
    expect(screen.getByText('Estado global en Redux.')).toBeInTheDocument();
    expect(postsApi.getPosts).toHaveBeenCalledTimes(1);
  });

  it('muestra indicador de carga mientras getPosts está pendiente', async () => {
    let resolvePosts;
    postsApi.getPosts.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePosts = resolve;
        })
    );

    renderApp();

    expect(screen.getByRole('status')).toHaveTextContent(/cargando/i);
    expect(screen.getByRole('button', { name: 'Crear' })).toBeDisabled();

    resolvePosts(samplePosts);
    expect(await screen.findByText('POST 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled();
  });

  it('muestra error si getPosts falla, mantiene Crear deshabilitado y permite reintentar', async () => {
    postsApi.getPosts
      .mockRejectedValueOnce(new Error('No se pudo conectar'))
      .mockResolvedValueOnce([{ id: 1, name: 'POST 1', description: 'Recuperado' }]);

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.getByRole('button', { name: 'Crear' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('POST 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled();
    expect(postsApi.getPosts).toHaveBeenCalledTimes(2);
  });

  describe('Modal de creación en 2 pasos', () => {
    it('ubica el botón Crear a la izquierda del botón eliminar solo con ícono y abre el modal', async () => {
      postsApi.getPosts.mockResolvedValueOnce(samplePosts);
      renderApp();
      await screen.findByText('POST 1');

      const createBtn = screen.getByRole('button', { name: 'Crear' });
      const deleteBtn = screen.getByRole('button', { name: 'Eliminar' });

      expect(deleteBtn.textContent).not.toMatch(/eliminar/i);
      expect(
        Boolean(createBtn.compareDocumentPosition(deleteBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);

      fireEvent.click(createBtn);
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Crear nuevo post' })).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('valida campos vacíos en el paso 1 y limpia errores al escribir', async () => {
      postsApi.getPosts.mockResolvedValueOnce([]);
      renderApp();
      await screen.findByText(/Aún no hay posts registrados/i);

      fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));

      expect(within(dialog).getByText('Ingresa un nombre para el post.')).toBeInTheDocument();
      expect(within(dialog).getByText('Ingresa una descripción para el post.')).toBeInTheDocument();

      const nameInput = within(dialog).getByLabelText('Nombre');
      const descInput = within(dialog).getByLabelText('Descripción');
      expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      expect(descInput).toHaveAttribute('aria-invalid', 'true');

      fireEvent.change(nameInput, { target: { value: 'Mi post' } });
      expect(within(dialog).queryByText('Ingresa un nombre para el post.')).not.toBeInTheDocument();

      fireEvent.change(descInput, { target: { value: 'Mi descripción' } });
      expect(
        within(dialog).queryByText('Ingresa una descripción para el post.')
      ).not.toBeInTheDocument();
    });

    it('permite previsualizar, volver a editar, confirmar creación y poner el nuevo post primero', async () => {
      postsApi.getPosts.mockResolvedValueOnce([samplePosts[2]]);
      postsApi.createPost.mockResolvedValueOnce({
        id: 4,
        name: 'Nuevo Post',
        description: 'Descripción nueva',
      });

      renderApp();
      await screen.findByText('POST 1');

      fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByLabelText('Nombre'), {
        target: { value: '  Nuevo Post  ' },
      });
      fireEvent.change(within(dialog).getByLabelText('Descripción'), {
        target: { value: '  Descripción nueva  ' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));

      expect(
        within(dialog).getByRole('heading', { name: 'Confirmar nuevo post' })
      ).toBeInTheDocument();
      expect(within(dialog).getByText('Nuevo Post')).toBeInTheDocument();
      expect(within(dialog).getByText('Descripción nueva')).toBeInTheDocument();

      // Volver a editar conserva los valores ingresados
      fireEvent.click(within(dialog).getByRole('button', { name: 'Volver a editar' }));
      expect(within(dialog).getByLabelText('Nombre').value).toBe('  Nuevo Post  ');
      expect(within(dialog).getByLabelText('Descripción').value).toBe('  Descripción nueva  ');

      // Avanzar y confirmar creación
      fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar creación' }));

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      expect(postsApi.createPost).toHaveBeenCalledWith({
        name: 'Nuevo Post',
        description: 'Descripción nueva',
      });
      expect(screen.getByText('2 posts')).toBeInTheDocument();

      // El nuevo post aparece en la primera fila de datos
      const rows = screen.getAllByRole('row');
      expect(within(rows[1]).getByText('Nuevo Post')).toBeInTheDocument();
      expect(postsApi.getPosts).toHaveBeenCalledTimes(1);
    });

    it('mantiene el modal abierto con alerta y conserva el texto si createPost falla', async () => {
      postsApi.getPosts.mockResolvedValueOnce([]);
      postsApi.createPost.mockRejectedValueOnce(new Error('Error del servidor'));

      renderApp();
      await screen.findByText(/Aún no hay posts registrados/i);

      fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByLabelText('Nombre'), {
        target: { value: 'Post con fallo' },
      });
      fireEvent.change(within(dialog).getByLabelText('Descripción'), {
        target: { value: 'Texto conservado' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar creación' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Error del servidor');
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Volver a editar' }));
      expect(within(dialog).getByLabelText('Nombre').value).toBe('Post con fallo');
      expect(within(dialog).getByLabelText('Descripción').value).toBe('Texto conservado');
    });
  });

  describe('PostFilter', () => {
    it('filtra localmente con debounce y Enter, actualiza el contador y permite Mostrar todos desde vacío', async () => {
      postsApi.getPosts.mockResolvedValueOnce(samplePosts);
      renderApp();
      await screen.findByText('POST 1');

      vi.useFakeTimers();

      const filterInput = screen.getByLabelText('Filtro de Nombre');
      fireEvent.change(filterInput, { target: { value: 'post' } });

      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(screen.getByText('POST 1')).toBeInTheDocument();
      expect(screen.getByText('POST 2')).toBeInTheDocument();
      expect(screen.queryByText('Otro tema')).not.toBeInTheDocument();
      expect(screen.getByText('2 de 3 posts')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Limpiar filtro' })).toBeInTheDocument();
      expect(postsApi.getPosts).toHaveBeenCalledTimes(1);

      fireEvent.change(filterInput, { target: { value: 'inexistente' } });
      fireEvent.submit(filterInput.closest('form'));

      expect(
        screen.getByText(/No se encontraron posts que coincidan con "inexistente"/i)
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Mostrar todos' }));

      expect(filterInput.value).toBe('');
      expect(screen.getByText('Otro tema')).toBeInTheDocument();
      expect(screen.getByText('3 posts')).toBeInTheDocument();
    });
  });

  describe('Modo selección y modal de eliminación', () => {
    it('permite seleccionar múltiples posts (clic en fila y checkbox), confirmar eliminación y usar Escape', async () => {
      postsApi.getPosts.mockResolvedValueOnce(samplePosts);
      postsApi.deletePost
        .mockResolvedValueOnce(samplePosts[2])
        .mockResolvedValueOnce(samplePosts[0]);

      renderApp();
      await screen.findByText('POST 1');

      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();

      // Entrar en modo eliminación
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
      expect(screen.getAllByRole('checkbox')).toHaveLength(4);

      // Clic en Eliminar con 0 seleccionados abre aviso sin Confirmar eliminación
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
      const alertDialog = screen.getByRole('dialog');
      expect(within(alertDialog).getByText('Ningún post seleccionado')).toBeInTheDocument();
      expect(
        within(alertDialog).queryByRole('button', { name: 'Confirmar eliminación' })
      ).not.toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();

      const row1 = screen.getByText('POST 1').closest('tr');
      fireEvent.click(row1);
      const checkbox3 = screen.getByLabelText('Seleccionar Otro tema');
      fireEvent.click(checkbox3);

      const deleteBtnWithCount = screen.getByRole('button', { name: 'Eliminar (2)' });
      expect(deleteBtnWithCount).toBeInTheDocument();
      expect(deleteBtnWithCount.textContent).not.toMatch(/eliminar/i);
      const selectAll = screen.getByLabelText('Seleccionar todos los posts visibles');
      expect(selectAll.indeterminate).toBe(true);

      fireEvent.click(deleteBtnWithCount);
      const confirmDialog = screen.getByRole('dialog');
      expect(
        within(confirmDialog).getByRole('heading', { name: 'Confirmar eliminación' })
      ).toBeInTheDocument();
      expect(within(confirmDialog).getByText('POST 1')).toBeInTheDocument();
      expect(within(confirmDialog).getByText('Otro tema')).toBeInTheDocument();

      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Confirmar eliminación' }));

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      expect(postsApi.deletePost).toHaveBeenCalledTimes(2);
      expect(postsApi.deletePost).toHaveBeenCalledWith(1);
      expect(postsApi.deletePost).toHaveBeenCalledWith(3);
      expect(screen.queryByText('POST 1')).not.toBeInTheDocument();
      expect(screen.queryByText('Otro tema')).not.toBeInTheDocument();
      expect(screen.getByText('POST 2')).toBeInTheDocument();
      expect(screen.getByText('1 post')).toBeInTheDocument();
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(postsApi.getPosts).toHaveBeenCalledTimes(1);
    });

    it('sale del modo selección al presionar Escape cuando el modal no está abierto', async () => {
      postsApi.getPosts.mockResolvedValueOnce(samplePosts);
      renderApp();
      await screen.findByText('POST 1');

      fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
    });
  });

  it('muestra estado vacío sin botón de restaurar ejemplos y deshabilita Eliminar cuando no hay posts', async () => {
    postsApi.getPosts.mockResolvedValueOnce([]);
    renderApp();

    expect(
      await screen.findByText('Aún no hay posts registrados. Crea uno para comenzar.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Restaurar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeDisabled();
  });

  it('pagina localmente máximo 10 posts con el más reciente primero y selecciona solo la página actual', async () => {
    const manyPosts = Array.from({ length: 25 }, (_, idx) => {
      const id = 25 - idx;
      return {
        id,
        name: `Post ${String(id).padStart(2, '0')}`,
        description: `Detalle ${id}`,
      };
    });
    postsApi.getPosts.mockResolvedValueOnce(manyPosts);

    renderApp();

    expect(await screen.findByText('Post 25')).toBeInTheDocument();
    expect(screen.getByText('25 posts')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–10 de 25')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(11); // 1 header + 10 filas
    expect(screen.queryByText('Post 15')).not.toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: 'Paginación de posts' });
    expect(within(nav).getByRole('button', { name: 'Anterior' })).toBeDisabled();

    // Seleccionar todos en página 1 solo marca los 10 visibles de la página actual
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByLabelText('Seleccionar todos los posts visibles'));
    expect(screen.getByRole('button', { name: 'Eliminar (10)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    // Avanzar a página 2
    fireEvent.click(within(nav).getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Post 15')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 11–20 de 25')).toBeInTheDocument();
    expect(screen.queryByText('Post 25')).not.toBeInTheDocument();
    expect(postsApi.getPosts).toHaveBeenCalledTimes(1);

    // Filtrar por un post de la página 3 vuelve automáticamente a página 1 y lo muestra
    const filterInput = screen.getByLabelText('Filtro de Nombre');
    fireEvent.change(filterInput, { target: { value: 'Post 01' } });
    fireEvent.submit(filterInput.closest('form'));

    expect(screen.getByText('Post 01')).toBeInTheDocument();
    expect(screen.getByText('1 de 25 posts')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Paginación de posts' })).not.toBeInTheDocument();
    expect(postsApi.getPosts).toHaveBeenCalledTimes(1);
  });

  it('gestiona foco en modales (apertura, cambio de paso, trampa de Tab y retorno al cerrar)', async () => {
    postsApi.getPosts.mockResolvedValueOnce(samplePosts);
    renderApp();
    await screen.findByText('POST 1');

    const createBtn = screen.getByRole('button', { name: 'Crear' });
    createBtn.focus();
    fireEvent.click(createBtn);

    const createDialog = screen.getByRole('dialog');
    const nameInput = within(createDialog).getByLabelText('Nombre');
    expect(document.activeElement).toBe(nameInput);

    // Tab desde el último enfocable vuelve al primero
    const continueBtn = within(createDialog).getByRole('button', { name: 'Continuar' });
    continueBtn.focus();
    fireEvent.keyDown(createDialog, { key: 'Tab' });
    expect(document.activeElement).toBe(nameInput);

    // Shift+Tab desde el primero vuelve al último
    fireEvent.keyDown(createDialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(continueBtn);

    // Avanzar al paso 2 mueve el foco a Confirmar creación
    fireEvent.change(nameInput, { target: { value: 'Prueba foco' } });
    fireEvent.change(within(createDialog).getByLabelText('Descripción'), {
      target: { value: 'Detalle foco' },
    });
    fireEvent.click(continueBtn);
    expect(document.activeElement).toBe(
      within(createDialog).getByRole('button', { name: 'Confirmar creación' })
    );

    // Escape devuelve el foco al botón Crear
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(createBtn);

    // DeleteConfirmModal también enfoca dentro al abrir y devuelve el foco al cerrar
    const deleteBtn = screen.getByRole('button', { name: 'Eliminar' });
    fireEvent.click(deleteBtn);
    const activeDeleteBtn = screen.getByRole('button', { name: 'Eliminar' });
    activeDeleteBtn.focus();
    fireEvent.click(activeDeleteBtn);

    const deleteDialog = screen.getByRole('dialog');
    expect(deleteDialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(activeDeleteBtn);
  });

  it('filtra sin tildes, limpia filtro al crear y cancela debounce al pulsar Mostrar todos', async () => {
    postsApi.getPosts.mockResolvedValueOnce([
      { id: 2, name: 'Gestión de estado', description: 'Redux' },
      { id: 1, name: 'Docker básico', description: 'Contenedores' },
    ]);
    postsApi.createPost.mockResolvedValueOnce({
      id: 3,
      name: 'Post nuevo',
      description: 'Sin filtro previo',
    });

    renderApp();
    await screen.findByText('Gestión de estado');

    vi.useFakeTimers();
    const filterInput = screen.getByLabelText('Filtro de Nombre');

    // Búsqueda sin tilde encuentra "Gestión"
    fireEvent.change(filterInput, { target: { value: 'gestion' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByText('Gestión de estado')).toBeInTheDocument();
    expect(screen.queryByText('Docker básico')).not.toBeInTheDocument();

    // Crear con filtro activo limpia el filtro y muestra el nuevo post primero
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Nombre'), {
      target: { value: 'Post nuevo' },
    });
    fireEvent.change(within(dialog).getByLabelText('Descripción'), {
      target: { value: 'Sin filtro previo' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar creación' }));
    });
    expect(filterInput.value).toBe('');
    expect(screen.getByText('Post nuevo')).toBeInTheDocument();

    // Debounce pendiente cancelado al pulsar Mostrar todos
    fireEvent.change(filterInput, { target: { value: 'sinresultados' } });
    fireEvent.submit(filterInput.closest('form'));
    fireEvent.change(filterInput, { target: { value: 'pendiente' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar todos' }));

    act(() => {
      vi.advanceTimersByTime(350);
    });

    expect(filterInput.value).toBe('');
    expect(screen.getByText('Docker básico')).toBeInTheDocument();
    expect(screen.getByText('Post nuevo')).toBeInTheDocument();
  });

  it('no incluye aria-selected en filas de la tabla simple', async () => {
    postsApi.getPosts.mockResolvedValueOnce(samplePosts);
    renderApp();
    await screen.findByText('POST 1');

    const row = screen.getByText('POST 1').closest('tr');
    expect(row).not.toHaveAttribute('aria-selected');
  });
});
