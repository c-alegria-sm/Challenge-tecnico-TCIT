import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearMutationError,
  closeCreateModal,
  closeDeleteModal,
  exitDeleteMode,
  fetchPosts,
  selectAllPosts,
  selectFilter,
  selectVisiblePosts,
} from './features/posts/postsSlice.js';
import PostFilter from './features/posts/PostFilter.jsx';
import PostList from './features/posts/PostList.jsx';
import PostForm from './features/posts/PostForm.jsx';
import DeleteConfirmModal from './features/posts/DeleteConfirmModal.jsx';

export default function App() {
  const dispatch = useDispatch();
  const allPosts = useSelector(selectAllPosts);
  const visiblePosts = useSelector(selectVisiblePosts);
  const filter = useSelector(selectFilter);
  const fetchStatus = useSelector((state) => state.posts.fetchStatus);
  const createStatus = useSelector((state) => state.posts.createStatus);
  const deleteStatus = useSelector((state) => state.posts.deleteStatus);
  const isCreateModalOpen = useSelector((state) => state.posts.isCreateModalOpen);
  const isDeleteMode = useSelector((state) => state.posts.isDeleteMode);
  const isDeleteModalOpen = useSelector((state) => state.posts.isDeleteModalOpen);

  useEffect(() => {
    dispatch(fetchPosts());
  }, [dispatch]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') {
        return;
      }

      if (isCreateModalOpen) {
        if (createStatus !== 'loading') {
          dispatch(clearMutationError());
          dispatch(closeCreateModal());
        }
        return;
      }

      if (deleteStatus === 'loading') {
        return;
      }

      if (isDeleteModalOpen) {
        dispatch(closeDeleteModal());
      } else if (isDeleteMode) {
        dispatch(exitDeleteMode());
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    dispatch,
    createStatus,
    deleteStatus,
    isCreateModalOpen,
    isDeleteModalOpen,
    isDeleteMode,
  ]);

  const isLoading = fetchStatus === 'loading' || fetchStatus === 'idle';
  const totalCount = allPosts.length;
  const countLabel = isLoading
    ? 'Cargando...'
    : filter.trim()
      ? `${visiblePosts.length} de ${totalCount} ${totalCount === 1 ? 'post' : 'posts'}`
      : `${totalCount} ${totalCount === 1 ? 'post' : 'posts'}`;

  return (
    <div className="min-h-screen w-full flex flex-col items-center py-section px-gutter-md sm:px-page-margin">
      <main className="w-full max-w-5xl flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-baseline justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Gestor de Posts
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Crea, filtra y administra tus publicaciones localmente.
            </p>
          </div>

          <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant">
            <span
              id="posts-count"
              className="font-label text-label-sm text-light-on-surface-variant tabular-nums"
            >
              {countLabel}
            </span>
          </div>
        </header>

        <PostFilter />
        <PostList />
      </main>

      <PostForm />
      <DeleteConfirmModal />
    </div>
  );
}
