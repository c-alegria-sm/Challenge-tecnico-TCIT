import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAppStore } from '../src/app/store.js';
import {
  PAGE_SIZE,
  fetchPosts,
  createPost,
  deleteSelectedPosts,
  setFilter,
  clearFilter,
  setPage,
  openCreateModal,
  closeCreateModal,
  enterDeleteMode,
  exitDeleteMode,
  openDeleteModal,
  closeDeleteModal,
  toggleSelectPost,
  setSelectAllVisible,
  clearMutationError,
  selectAllPosts,
  selectFilter,
  selectCurrentPage,
  selectTotalPages,
  selectSafeCurrentPage,
  selectVisiblePosts,
  selectPaginatedPosts,
  selectSelectedPosts,
} from '../src/features/posts/postsSlice.js';
import { postsApi } from '../src/features/posts/postsApi.js';

vi.mock('../src/features/posts/postsApi.js', () => ({
  postsApi: {
    getPosts: vi.fn(),
    createPost: vi.fn(),
    deletePost: vi.fn(),
  },
}));

describe('postsSlice', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('inicia con el estado por defecto esperado', () => {
    const store = createAppStore();
    const state = store.getState().posts;

    expect(state).toEqual({
      items: [],
      filter: '',
      currentPage: 1,
      fetchStatus: 'idle',
      fetchError: null,
      createStatus: 'idle',
      deleteStatus: 'idle',
      mutationError: null,
      isCreateModalOpen: false,
      isDeleteMode: false,
      isDeleteModalOpen: false,
      selectedIds: [],
    });
  });

  describe('fetchPosts', () => {
    it('carga los posts una sola vez e impide re-fetch cuando ya está en loading o succeeded', async () => {
      const sample = [
        { id: 1, name: 'POST 1', description: 'Desc 1' },
        { id: 2, name: 'POST 2', description: 'Desc 2' },
      ];
      let resolveFetch;
      postsApi.getPosts.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const store = createAppStore();
      const firstPromise = store.dispatch(fetchPosts());
      expect(store.getState().posts.fetchStatus).toBe('loading');

      // Segundo dispatch concurrente mientras está en loading debe cancelarse por condition
      await store.dispatch(fetchPosts());
      expect(postsApi.getPosts).toHaveBeenCalledTimes(1);

      resolveFetch(sample);
      await firstPromise;

      expect(store.getState().posts.fetchStatus).toBe('succeeded');
      expect(selectAllPosts(store.getState())).toEqual(sample);

      // Tercer dispatch tras éxito también debe cancelarse por condition
      await store.dispatch(fetchPosts());
      expect(postsApi.getPosts).toHaveBeenCalledTimes(1);
    });

    it('permite reintentar fetchPosts cuando el intento anterior falló', async () => {
      postsApi.getPosts.mockRejectedValueOnce(new Error('Sin conexión'));
      const store = createAppStore();

      await store.dispatch(fetchPosts());
      expect(store.getState().posts.fetchStatus).toBe('failed');
      expect(store.getState().posts.fetchError).toBe('Sin conexión');

      const recovered = [{ id: 1, name: 'POST 1', description: 'Recuperado' }];
      postsApi.getPosts.mockResolvedValueOnce(recovered);

      await store.dispatch(fetchPosts());
      expect(postsApi.getPosts).toHaveBeenCalledTimes(2);
      expect(store.getState().posts.fetchStatus).toBe('succeeded');
      expect(store.getState().posts.fetchError).toBeNull();
      expect(store.getState().posts.items).toEqual(recovered);
    });
  });

  describe('createPost', () => {
    it('agrega el post devuelto por el servidor al inicio, vuelve a página 1 y cierra el modal sin recargar', async () => {
      const created = { id: 10, name: 'Nuevo', description: 'Texto' };
      postsApi.createPost.mockResolvedValueOnce(created);

      const store = createAppStore({
        posts: {
          items: [{ id: 1, name: 'Previo', description: 'Desc' }],
          filter: 'previo',
          currentPage: 2,
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isCreateModalOpen: true,
          isDeleteMode: false,
          isDeleteModalOpen: false,
          selectedIds: [],
        },
      });

      const result = await store.dispatch(
        createPost({ name: 'Nuevo', description: 'Texto' })
      );

      expect(result.meta.requestStatus).toBe('fulfilled');
      expect(postsApi.createPost).toHaveBeenCalledWith({
        name: 'Nuevo',
        description: 'Texto',
      });
      expect(postsApi.getPosts).not.toHaveBeenCalled();
      expect(store.getState().posts.items).toHaveLength(2);
      expect(store.getState().posts.items[0]).toEqual(created);
      expect(store.getState().posts.filter).toBe('');
      expect(store.getState().posts.currentPage).toBe(1);
      expect(store.getState().posts.isCreateModalOpen).toBe(false);
    });

    it('guarda mutationError si createPost falla', async () => {
      postsApi.createPost.mockRejectedValueOnce(new Error('Datos inválidos'));
      const store = createAppStore();

      const result = await store.dispatch(createPost({ name: '', description: '' }));

      expect(result.meta.requestStatus).toBe('rejected');
      expect(store.getState().posts.createStatus).toBe('failed');
      expect(store.getState().posts.mutationError).toBe('Datos inválidos');
    });
  });

  describe('deleteSelectedPosts', () => {
    const initialPosts = [
      { id: 1, name: 'POST 1', description: 'Uno' },
      { id: 2, name: 'POST 2', description: 'Dos' },
      { id: 3, name: 'POST 3', description: 'Tres' },
    ];

    it('elimina múltiples posts usando el id devuelto por el servidor sin recargar GET /posts', async () => {
      postsApi.deletePost
        .mockResolvedValueOnce({ id: 1, name: 'POST 1', description: 'Uno' })
        .mockResolvedValueOnce({ id: 3, name: 'POST 3', description: 'Tres' });

      const store = createAppStore({
        posts: {
          items: initialPosts,
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isDeleteMode: true,
          isDeleteModalOpen: true,
          selectedIds: [1, 3],
        },
      });

      await store.dispatch(deleteSelectedPosts());

      expect(postsApi.deletePost).toHaveBeenCalledTimes(2);
      expect(postsApi.deletePost).toHaveBeenNthCalledWith(1, 1);
      expect(postsApi.deletePost).toHaveBeenNthCalledWith(2, 3);
      expect(postsApi.getPosts).not.toHaveBeenCalled();

      const state = store.getState().posts;
      expect(state.items).toEqual([{ id: 2, name: 'POST 2', description: 'Dos' }]);
      expect(state.selectedIds).toEqual([]);
      expect(state.isDeleteModalOpen).toBe(false);
      expect(state.isDeleteMode).toBe(false);
      expect(state.deleteStatus).toBe('idle');
    });

    it('maneja fallo parcial removiendo solo los eliminados y manteniendo los fallidos seleccionados', async () => {
      postsApi.deletePost
        .mockResolvedValueOnce({ id: 1, name: 'POST 1', description: 'Uno' })
        .mockRejectedValueOnce(new Error('Post no encontrado'));

      const store = createAppStore({
        posts: {
          items: initialPosts,
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isDeleteMode: true,
          isDeleteModalOpen: true,
          selectedIds: [1, 2],
        },
      });

      await store.dispatch(deleteSelectedPosts());

      const state = store.getState().posts;
      expect(state.items).toEqual([
        { id: 2, name: 'POST 2', description: 'Dos' },
        { id: 3, name: 'POST 3', description: 'Tres' },
      ]);
      expect(state.selectedIds).toEqual([2]);
      expect(state.isDeleteModalOpen).toBe(false);
      expect(state.isDeleteMode).toBe(true);
      expect(state.mutationError).toMatch(/no se pudieron eliminar 1/i);
    });

    it('maneja fallo total sin borrar items y cerrando el modal con error', async () => {
      postsApi.deletePost
        .mockRejectedValueOnce(new Error('Error de red'))
        .mockRejectedValueOnce(new Error('Error de red'));

      const store = createAppStore({
        posts: {
          items: initialPosts,
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isDeleteMode: true,
          isDeleteModalOpen: true,
          selectedIds: [1, 2],
        },
      });

      const action = await store.dispatch(deleteSelectedPosts());
      expect(action.meta.requestStatus).toBe('rejected');

      const state = store.getState().posts;
      expect(state.items).toEqual(initialPosts);
      expect(state.isDeleteModalOpen).toBe(false);
      expect(state.mutationError).toBeTruthy();
    });

    it('trata un 404 al eliminar como ya borrado en el servidor y lo remueve de la vista', async () => {
      const notFoundError = Object.assign(new Error('Post no encontrado'), { status: 404 });
      postsApi.deletePost
        .mockResolvedValueOnce({ id: 1, name: 'POST 1', description: 'Uno' })
        .mockRejectedValueOnce(notFoundError);

      const store = createAppStore({
        posts: {
          items: initialPosts,
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isCreateModalOpen: false,
          isDeleteMode: true,
          isDeleteModalOpen: true,
          selectedIds: [1, 2],
        },
      });

      await store.dispatch(deleteSelectedPosts());

      const state = store.getState().posts;
      expect(state.items).toEqual([{ id: 3, name: 'POST 3', description: 'Tres' }]);
      expect(state.selectedIds).toEqual([]);
      expect(state.isDeleteMode).toBe(false);
      expect(state.isDeleteModalOpen).toBe(false);
      expect(state.mutationError).toBeNull();
    });
  });

  describe('reducers síncronos y selectores', () => {
    it('filtra localmente por name sin distinguir mayúsculas, espacios extremos ni tildes', () => {
      const store = createAppStore({
        posts: {
          items: [
            { id: 1, name: 'React Hooks', description: 'UI' },
            { id: 2, name: 'Configuración inicial', description: 'API' },
            { id: 3, name: 'Redux Toolkit', description: 'Store' },
          ],
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isDeleteMode: false,
          isDeleteModalOpen: false,
          selectedIds: [],
        },
      });

      store.dispatch(setFilter('  re  '));
      expect(selectFilter(store.getState())).toBe('  re  ');
      expect(selectVisiblePosts(store.getState()).map((p) => p.id)).toEqual([1, 3]);

      store.dispatch(setFilter('configuracion'));
      expect(selectVisiblePosts(store.getState()).map((p) => p.id)).toEqual([2]);

      store.dispatch(clearFilter());
      expect(selectVisiblePosts(store.getState())).toHaveLength(3);
    });

    it('gestiona modo eliminación, selección individual y selectAllVisible preservando ocultos', () => {
      const store = createAppStore({
        posts: {
          items: [
            { id: 1, name: 'Alpha', description: 'A' },
            { id: 2, name: 'Beta', description: 'B' },
            { id: 3, name: 'Gamma', description: 'G' },
          ],
          filter: '',
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isDeleteMode: false,
          isDeleteModalOpen: false,
          selectedIds: [],
        },
      });

      store.dispatch(enterDeleteMode());
      expect(store.getState().posts.isDeleteMode).toBe(true);

      // Seleccionar Alpha (id 1)
      store.dispatch(toggleSelectPost(1));
      expect(store.getState().posts.selectedIds).toEqual([1]);

      // Filtrar por "a" -> quedan Alpha (1) y Gamma (3), ocultar Beta (2); mejor filtrar por "Beta" -> solo Beta (2)
      store.dispatch(setFilter('Beta'));
      store.dispatch(setSelectAllVisible({ visibleIds: [2], checked: true }));
      expect(store.getState().posts.selectedIds).toEqual([1, 2]);
      expect(selectSelectedPosts(store.getState()).map((p) => p.id)).toEqual([1, 2]);

      // Deseleccionar visibles (solo Beta) mantiene Alpha seleccionado
      store.dispatch(setSelectAllVisible({ visibleIds: [2], checked: false }));
      expect(store.getState().posts.selectedIds).toEqual([1]);

      store.dispatch(openDeleteModal());
      expect(store.getState().posts.isDeleteModalOpen).toBe(true);

      store.dispatch(closeDeleteModal());
      expect(store.getState().posts.isDeleteModalOpen).toBe(false);

      store.dispatch(exitDeleteMode());
      expect(store.getState().posts.isDeleteMode).toBe(false);
      expect(store.getState().posts.selectedIds).toEqual([]);

      store.dispatch(clearMutationError());
      expect(store.getState().posts.mutationError).toBeNull();

      store.dispatch(openCreateModal());
      expect(store.getState().posts.isCreateModalOpen).toBe(true);

      store.dispatch(closeCreateModal());
      expect(store.getState().posts.isCreateModalOpen).toBe(false);
    });
  });

  describe('paginación local (máximo 10 por página)', () => {
    function buildPosts(count) {
      return Array.from({ length: count }, (_, idx) => ({
        id: idx + 1,
        name: `Post ${idx + 1}`,
        description: `Descripción ${idx + 1}`,
      }));
    }

    it('pagina 25 posts en bloques de 10 y respeta límites de página', () => {
      expect(PAGE_SIZE).toBe(10);
      const store = createAppStore({
        posts: {
          items: buildPosts(25),
          filter: '',
          currentPage: 1,
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isCreateModalOpen: false,
          isDeleteMode: false,
          isDeleteModalOpen: false,
          selectedIds: [],
        },
      });

      expect(selectTotalPages(store.getState())).toBe(3);
      expect(selectSafeCurrentPage(store.getState())).toBe(1);
      expect(selectPaginatedPosts(store.getState()).map((p) => p.id)).toEqual(
        Array.from({ length: 10 }, (_, i) => i + 1)
      );

      store.dispatch(setPage(2));
      expect(selectCurrentPage(store.getState())).toBe(2);
      expect(selectPaginatedPosts(store.getState()).map((p) => p.id)).toEqual(
        Array.from({ length: 10 }, (_, i) => i + 11)
      );

      store.dispatch(setPage(3));
      expect(selectPaginatedPosts(store.getState()).map((p) => p.id)).toEqual([21, 22, 23, 24, 25]);

      store.dispatch(setPage(99));
      expect(selectSafeCurrentPage(store.getState())).toBe(3);
      expect(selectPaginatedPosts(store.getState()).map((p) => p.id)).toEqual([21, 22, 23, 24, 25]);
    });

    it('reinicia currentPage a 1 al aplicar o limpiar el filtro', () => {
      const store = createAppStore({
        posts: {
          items: buildPosts(25),
          filter: '',
          currentPage: 3,
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isCreateModalOpen: false,
          isDeleteMode: false,
          isDeleteModalOpen: false,
          selectedIds: [],
        },
      });

      store.dispatch(setFilter('Post 25'));
      expect(selectCurrentPage(store.getState())).toBe(1);
      expect(selectTotalPages(store.getState())).toBe(1);
      expect(selectPaginatedPosts(store.getState()).map((p) => p.id)).toEqual([25]);

      store.dispatch(setPage(2));
      store.dispatch(clearFilter());
      expect(selectCurrentPage(store.getState())).toBe(1);
    });

    it('ajusta currentPage hacia abajo cuando se vacia la última página al eliminar', async () => {
      postsApi.deletePost.mockResolvedValueOnce({ id: 11, name: 'Post 11', description: 'Descripción 11' });

      const store = createAppStore({
        posts: {
          items: buildPosts(11),
          filter: '',
          currentPage: 2,
          fetchStatus: 'succeeded',
          fetchError: null,
          createStatus: 'idle',
          deleteStatus: 'idle',
          mutationError: null,
          isCreateModalOpen: false,
          isDeleteMode: true,
          isDeleteModalOpen: true,
          selectedIds: [11],
        },
      });

      await store.dispatch(deleteSelectedPosts());

      expect(selectTotalPages(store.getState())).toBe(1);
      expect(selectCurrentPage(store.getState())).toBe(1);
      expect(selectPaginatedPosts(store.getState())).toHaveLength(10);
    });
  });
});
