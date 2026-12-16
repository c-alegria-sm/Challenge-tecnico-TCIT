import { useDispatch, useSelector } from 'react-redux';
import {
  enterDeleteMode,
  exitDeleteMode,
  openCreateModal,
  openDeleteModal,
  selectAllPosts,
  selectSelectedIds,
} from './postsSlice.js';
import { CloseIcon, PlusIcon, TrashIcon } from './Icons.jsx';

export default function PostActions({ hasFilterText, onClearFilter }) {
  const dispatch = useDispatch();
  const allPosts = useSelector(selectAllPosts);
  const selectedIds = useSelector(selectSelectedIds);
  const isDeleteMode = useSelector((state) => state.posts.isDeleteMode);
  const fetchStatus = useSelector((state) => state.posts.fetchStatus);
  const deleteStatus = useSelector((state) => state.posts.deleteStatus);

  const isLoading = fetchStatus === 'loading';
  const isReady = fetchStatus === 'succeeded';
  const isDeleting = deleteStatus === 'loading';
  const selectedCount = selectedIds.length;
  const deleteAriaLabel =
    isDeleteMode && selectedCount > 0 ? `Eliminar (${selectedCount})` : 'Eliminar';

  function handleDeleteAction() {
    if (!isDeleteMode) {
      dispatch(enterDeleteMode());
      return;
    }
    dispatch(openDeleteModal());
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
      {hasFilterText && (
        <button
          id="clear-filter-btn"
          type="button"
          aria-label="Limpiar filtro"
          onClick={onClearFilter}
          className="inline-flex items-center justify-center p-gutter-sm rounded-base text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      )}

      {!isDeleteMode && (
        <button
          id="open-create-modal-btn"
          type="button"
          disabled={!isReady || isDeleting}
          onClick={() => dispatch(openCreateModal())}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-base bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
        >
          <PlusIcon className="w-4 h-4 shrink-0" />
          <span>Crear</span>
        </button>
      )}

      {isDeleteMode && (
        <button
          id="cancel-selection-btn"
          type="button"
          disabled={isDeleting}
          onClick={() => dispatch(exitDeleteMode())}
          className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
        >
          <span>Cancelar</span>
        </button>
      )}

      <button
        id="open-delete-modal-btn"
        type="button"
        aria-label={deleteAriaLabel}
        title={deleteAriaLabel}
        disabled={allPosts.length === 0 || isLoading || isDeleting}
        onClick={handleDeleteAction}
        className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-base font-label text-label-lg disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-error transition-colors duration-120 ease-state-change cursor-pointer ${
          isDeleteMode
            ? 'bg-light-error text-light-on-error hover:opacity-90'
            : 'bg-light-error-container text-light-on-error-container hover:bg-light-error hover:text-light-on-error'
        }`}
      >
        <TrashIcon className="w-4 h-4 shrink-0" />
        {isDeleteMode && selectedCount > 0 && (
          <span id="delete-btn-count" className="tabular-nums text-label-sm">
            {selectedCount}
          </span>
        )}
      </button>
    </div>
  );
}
