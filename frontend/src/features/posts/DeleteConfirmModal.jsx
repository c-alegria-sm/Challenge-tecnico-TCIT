import { useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  closeDeleteModal,
  deleteSelectedPosts,
  selectSelectedPosts,
} from './postsSlice.js';
import { ArticleIcon, WarningIcon } from './Icons.jsx';
import { useModalFocus } from './useModalFocus.js';

export default function DeleteConfirmModal() {
  const dispatch = useDispatch();
  const isDeleteModalOpen = useSelector((state) => state.posts.isDeleteModalOpen);
  const deleteStatus = useSelector((state) => state.posts.deleteStatus);
  const selectedPosts = useSelector(selectSelectedPosts);

  const dialogRef = useRef(null);
  const cancelBtnRef = useRef(null);

  useModalFocus({
    isOpen: isDeleteModalOpen,
    containerRef: dialogRef,
    initialFocusRef: cancelBtnRef,
  });

  if (!isDeleteModalOpen) {
    return null;
  }

  const isDeleting = deleteStatus === 'loading';
  const selectedCount = selectedPosts.length;

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && !isDeleting) {
      dispatch(closeDeleteModal());
    }
  }

  return (
    <div
      id="delete-confirm-modal"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/55 p-gutter-md"
    >
      <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
        <div className="flex items-start gap-gutter-md">
          <div className="inline-flex items-center justify-center p-gutter-sm rounded-full bg-light-error-container text-light-on-error-container shrink-0">
            <WarningIcon className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-gutter-xs flex-1">
            <h2
              id="delete-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {selectedCount === 0 ? 'Ningún post seleccionado' : 'Confirmar eliminación'}
            </h2>
            <p
              id="delete-modal-text"
              className="font-body text-body-md text-light-on-surface-variant text-pretty"
            >
              {selectedCount === 0
                ? 'Marca al menos un post de la lista antes de eliminar.'
                : selectedCount === 1
                  ? '¿Estás seguro de que deseas eliminar 1 post seleccionado?'
                  : `¿Estás seguro de que deseas eliminar ${selectedCount} posts seleccionados?`}
            </p>
          </div>
        </div>

        {selectedCount > 0 && (
          <ul
            id="delete-modal-list"
            className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm rounded-base bg-light-surface-container-low border border-light-outline-variant max-h-40 overflow-y-auto"
          >
            {selectedPosts.map((post) => (
              <li
                key={post.id}
                className="font-title text-title-sm text-light-on-surface flex items-center gap-gutter-sm"
              >
                <ArticleIcon className="w-4 h-4 text-light-error shrink-0" />
                <span className="break-words">{post.name}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <button
            ref={cancelBtnRef}
            id="cancel-delete-btn"
            type="button"
            disabled={isDeleting}
            onClick={() => dispatch(closeDeleteModal())}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
          >
            <span>Cancelar</span>
          </button>

          {selectedCount > 0 && (
            <button
              id="confirm-delete-btn"
              type="button"
              disabled={isDeleting}
              onClick={() => dispatch(deleteSelectedPosts())}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-base bg-light-error text-light-on-error font-label text-label-lg hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-error transition-opacity duration-120 ease-state-change cursor-pointer"
            >
              <span>{isDeleting ? 'Eliminando...' : 'Confirmar eliminación'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
