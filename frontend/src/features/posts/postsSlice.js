import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { postsApi } from './postsApi.js';

export const PAGE_SIZE = 10;

const initialState = {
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
};

/**
 * Obtiene el listado completo una sola vez por carga de vista; permite reintento si falló.
 */
export const fetchPosts = createAsyncThunk(
  'posts/fetchPosts',
  async (_, { rejectWithValue }) => {
    try {
      return await postsApi.getPosts();
    } catch (err) {
      return rejectWithValue(err.message ?? 'No se pudieron obtener los posts');
    }
  },
  {
    condition: (_, { getState }) => {
      const status = getState().posts.fetchStatus;
      return status === 'idle' || status === 'failed';
    },
  }
);

export const createPost = createAsyncThunk(
  'posts/createPost',
  async ({ name, description }, { rejectWithValue }) => {
    try {
      return await postsApi.createPost({ name, description });
    } catch (err) {
      return rejectWithValue(err.message ?? 'No se pudo crear el post');
    }
  }
);

export const deleteSelectedPosts = createAsyncThunk(
  'posts/deleteSelectedPosts',
  async (_, { getState, rejectWithValue }) => {
    const { selectedIds } = getState().posts;
    if (selectedIds.length === 0) {
      return rejectWithValue('No hay posts seleccionados para eliminar');
    }

    const results = await Promise.allSettled(
      selectedIds.map((id) => postsApi.deletePost(id))
    );

    const deletedIds = [];
    const failedIds = [];
    const failedMessages = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        deletedIds.push(result.value.id);
      } else if (result.reason?.status === 404) {
        deletedIds.push(selectedIds[index]);
      } else {
        failedIds.push(selectedIds[index]);
        failedMessages.push(result.reason?.message ?? 'Error al eliminar');
      }
    });

    if (deletedIds.length === 0) {
      return rejectWithValue(
        failedMessages[0] ?? 'No se pudieron eliminar los posts seleccionados'
      );
    }

    const partialError =
      failedIds.length > 0
        ? `No se pudieron eliminar ${failedIds.length} ${
            failedIds.length === 1 ? 'post' : 'posts'
          }: ${failedMessages[0]}`
        : null;

    return { deletedIds, failedIds, partialError };
  }
);

function normalizeText(value) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function filterPosts(items, filter) {
  const normalized = normalizeText(filter);
  if (!normalized) return items;
  return items.filter((post) => normalizeText(post.name).includes(normalized));
}

const postsSlice = createSlice({
  name: 'posts',
  initialState,
  reducers: {
    setFilter(state, action) {
      state.filter = action.payload;
      state.currentPage = 1;
    },
    clearFilter(state) {
      state.filter = '';
      state.currentPage = 1;
    },
    setPage(state, action) {
      state.currentPage = Math.max(1, Number(action.payload) || 1);
    },
    openCreateModal(state) {
      state.isCreateModalOpen = true;
      state.mutationError = null;
    },
    closeCreateModal(state) {
      state.isCreateModalOpen = false;
    },
    enterDeleteMode(state) {
      state.isCreateModalOpen = false;
      state.isDeleteMode = true;
      state.selectedIds = [];
    },
    exitDeleteMode(state) {
      state.isDeleteMode = false;
      state.isDeleteModalOpen = false;
      state.selectedIds = [];
    },
    openDeleteModal(state) {
      state.isDeleteModalOpen = true;
    },
    closeDeleteModal(state) {
      state.isDeleteModalOpen = false;
    },
    toggleSelectPost(state, action) {
      const postId = action.payload;
      const exists = state.selectedIds.includes(postId);
      state.selectedIds = exists
        ? state.selectedIds.filter((id) => id !== postId)
        : [...state.selectedIds, postId];
    },
    setSelectAllVisible(state, action) {
      const { visibleIds, checked } = action.payload;
      if (!checked) {
        state.selectedIds = state.selectedIds.filter((id) => !visibleIds.includes(id));
        return;
      }
      state.selectedIds = Array.from(new Set([...state.selectedIds, ...visibleIds]));
    },
    clearMutationError(state) {
      state.mutationError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPosts.pending, (state) => {
        state.fetchStatus = 'loading';
        state.fetchError = null;
      })
      .addCase(fetchPosts.fulfilled, (state, action) => {
        state.fetchStatus = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchPosts.rejected, (state, action) => {
        state.fetchStatus = 'failed';
        state.fetchError = action.payload ?? action.error.message ?? 'Error al cargar posts';
      })
      .addCase(createPost.pending, (state) => {
        state.createStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(createPost.fulfilled, (state, action) => {
        state.createStatus = 'idle';
        state.items.unshift(action.payload);
        state.filter = '';
        state.currentPage = 1;
        state.isCreateModalOpen = false;
      })
      .addCase(createPost.rejected, (state, action) => {
        state.createStatus = 'failed';
        state.mutationError = action.payload ?? action.error.message ?? 'No se pudo crear el post';
      })
      .addCase(deleteSelectedPosts.pending, (state) => {
        state.deleteStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(deleteSelectedPosts.fulfilled, (state, action) => {
        const { deletedIds, failedIds, partialError } = action.payload;
        state.deleteStatus = 'idle';
        state.items = state.items.filter((post) => !deletedIds.includes(post.id));
        state.isDeleteModalOpen = false;
        const totalPages = Math.max(
          1,
          Math.ceil(filterPosts(state.items, state.filter).length / PAGE_SIZE)
        );
        state.currentPage = Math.min(state.currentPage ?? 1, totalPages);

        if (failedIds.length > 0) {
          state.selectedIds = failedIds;
          state.mutationError = partialError;
          state.isDeleteMode = state.items.length > 0;
        } else {
          state.selectedIds = [];
          state.isDeleteMode = false;
        }
      })
      .addCase(deleteSelectedPosts.rejected, (state, action) => {
        state.deleteStatus = 'failed';
        state.isDeleteModalOpen = false;
        state.mutationError =
          action.payload ?? action.error.message ?? 'No se pudieron eliminar los posts';
      });
  },
});

export const {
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
} = postsSlice.actions;

export const selectAllPosts = (state) => state.posts.items;
export const selectFilter = (state) => state.posts.filter;
export const selectCurrentPage = (state) => state.posts.currentPage ?? 1;
export const selectSelectedIds = (state) => state.posts.selectedIds;

export const selectVisiblePosts = createSelector(
  [selectAllPosts, selectFilter],
  filterPosts
);

export const selectTotalPages = createSelector(
  [selectVisiblePosts],
  (visible) => Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
);

export const selectSafeCurrentPage = createSelector(
  [selectCurrentPage, selectTotalPages],
  (currentPage, totalPages) => Math.min(Math.max(1, currentPage), totalPages)
);

export const selectPaginatedPosts = createSelector(
  [selectVisiblePosts, selectSafeCurrentPage],
  (visible, safePage) => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visible.slice(start, start + PAGE_SIZE);
  }
);

export const selectSelectedPosts = createSelector(
  [selectAllPosts, selectSelectedIds],
  (items, selectedIds) => items.filter((post) => selectedIds.includes(post.id))
);

export default postsSlice.reducer;
