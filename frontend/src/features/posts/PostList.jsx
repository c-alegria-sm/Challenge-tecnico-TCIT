import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  PAGE_SIZE,
  clearFilter,
  clearMutationError,
  fetchPosts,
  selectAllPosts,
  selectFilter,
  selectPaginatedPosts,
  selectSafeCurrentPage,
  selectSelectedIds,
  selectTotalPages,
  selectVisiblePosts,
  setPage,
  setSelectAllVisible,
  toggleSelectPost,
} from './postsSlice.js';
import { AlertCircleIcon, CloseIcon, InboxIcon } from './Icons.jsx';

function getPageItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);
  const sorted = Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push(`ellipsis-${sorted[i - 1]}`);
    }
    result.push(sorted[i]);
  }
  return result;
}

export default function PostList() {
  const dispatch = useDispatch();
  const allPosts = useSelector(selectAllPosts);
  const visiblePosts = useSelector(selectVisiblePosts);
  const paginatedPosts = useSelector(selectPaginatedPosts);
  const safePage = useSelector(selectSafeCurrentPage);
  const totalPages = useSelector(selectTotalPages);
  const filter = useSelector(selectFilter);
  const selectedIds = useSelector(selectSelectedIds);
  const fetchStatus = useSelector((state) => state.posts.fetchStatus);
  const fetchError = useSelector((state) => state.posts.fetchError);
  const mutationError = useSelector((state) => state.posts.mutationError);
  const isCreateModalOpen = useSelector((state) => state.posts.isCreateModalOpen);
  const isDeleteMode = useSelector((state) => state.posts.isDeleteMode);

  const selectAllRef = useRef(null);

  const pageIds = paginatedPosts.map((post) => post.id);
  const selectedPageCount = pageIds.filter((id) => selectedIds.includes(id)).length;
  const allPageSelected =
    isDeleteMode && pageIds.length > 0 && selectedPageCount === pageIds.length;
  const somePageSelected =
    isDeleteMode && selectedPageCount > 0 && selectedPageCount < pageIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  function handleSelectAllChange(event) {
    dispatch(
      setSelectAllVisible({
        visibleIds: pageIds,
        checked: event.target.checked,
      })
    );
  }

  const startItem = visiblePosts.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(safePage * PAGE_SIZE, visiblePosts.length);
  const pageItems = getPageItems(safePage, totalPages);

  return (
    <section aria-label="Lista de posts" className="w-full flex flex-col gap-gutter-sm">
      {mutationError && !isCreateModalOpen && (
        <div
          role="alert"
          className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-base bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md"
        >
          <div className="flex items-center gap-gutter-sm">
            <AlertCircleIcon className="w-4 h-4 shrink-0" />
            <span>{mutationError}</span>
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => dispatch(clearMutationError())}
            className="p-gutter-xs rounded-sm hover:bg-light-error/10 cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="w-full overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
        {(fetchStatus === 'loading' || fetchStatus === 'idle') && (
          <div
            role="status"
            className="flex items-center justify-center py-section px-gutter-lg font-body text-body-md text-light-on-surface-variant"
          >
            Cargando posts...
          </div>
        )}

        {fetchStatus === 'failed' && (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-gutter-sm py-section px-gutter-lg text-center"
          >
            <AlertCircleIcon className="w-7 h-7 text-light-error" />
            <p className="font-body text-body-md text-light-on-surface">
              {fetchError ?? 'No se pudieron cargar los posts.'}
            </p>
            <button
              type="button"
              onClick={() => dispatch(fetchPosts())}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-base bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-120 ease-state-change cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        {fetchStatus === 'succeeded' && visiblePosts.length === 0 && (
          <div
            id="empty-state"
            className="flex flex-col items-center justify-center gap-gutter-sm py-section px-gutter-lg text-center"
          >
            <InboxIcon className="w-8 h-8 text-light-on-surface-variant" />
            <p
              id="empty-state-message"
              className="font-body text-body-md text-light-on-surface-variant"
            >
              {allPosts.length === 0
                ? 'Aún no hay posts registrados. Crea uno para comenzar.'
                : `No se encontraron posts que coincidan con "${filter.trim()}".`}
            </p>
            {allPosts.length > 0 && (
              <button
                id="empty-reset-btn"
                type="button"
                onClick={() => dispatch(clearFilter())}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-base bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-high transition-colors duration-120 ease-state-change cursor-pointer"
              >
                Mostrar todos
              </button>
            )}
          </div>
        )}

        {fetchStatus === 'succeeded' && visiblePosts.length > 0 && (
          <>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container border-b border-light-outline-variant">
                  <tr>
                    {isDeleteMode && (
                      <th id="select-all-th" scope="col" className="w-12 px-gutter-md py-gutter-md">
                        <input
                          ref={selectAllRef}
                          id="select-all-checkbox"
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={handleSelectAllChange}
                          aria-label="Seleccionar todos los posts visibles"
                          className="w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary cursor-pointer"
                        />
                      </th>
                    )}
                    <th
                      scope="col"
                      className="w-1/3 px-gutter-md sm:px-gutter-lg py-gutter-md font-title text-title-sm text-light-on-surface"
                    >
                      Nombre
                    </th>
                    <th
                      scope="col"
                      className="w-2/3 px-gutter-md sm:px-gutter-lg py-gutter-md font-title text-title-sm text-light-on-surface"
                    >
                      Descripción
                    </th>
                  </tr>
                </thead>
                <tbody id="posts-tbody" className="divide-y divide-light-outline-variant">
                  {paginatedPosts.map((post, index) => {
                    const isSelected = isDeleteMode && selectedIds.includes(post.id);
                    const rowBg = isSelected
                      ? 'bg-light-surface-container-high'
                      : index % 2 === 0
                        ? 'bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                        : 'bg-light-surface-container-low hover:bg-light-surface-container';

                    return (
                      <tr
                        key={post.id}
                        data-row-post-id={post.id}
                        onClick={
                          isDeleteMode ? () => dispatch(toggleSelectPost(post.id)) : undefined
                        }
                        className={`${rowBg} ${
                          isDeleteMode ? 'cursor-pointer' : ''
                        } transition-colors duration-120 ease-state-change`}
                      >
                        {isDeleteMode && (
                          <td className="w-12 px-gutter-md py-gutter-md">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              aria-label={`Seleccionar ${post.name}`}
                              onClick={(event) => event.stopPropagation()}
                              onChange={() => dispatch(toggleSelectPost(post.id))}
                              className="w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-title text-title-sm text-light-on-surface break-words">
                          {post.name}
                        </td>
                        <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface-variant break-words">
                          {post.description}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-sm bg-light-surface-container border-t border-light-outline-variant">
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {`Mostrando ${startItem}–${endItem} de ${visiblePosts.length}`}
                </p>

                <nav aria-label="Paginación de posts" className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => dispatch(setPage(safePage - 1))}
                    className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
                  >
                    Anterior
                  </button>

                  <span className="sm:hidden px-gutter-xs font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {`Página ${safePage} de ${totalPages}`}
                  </span>

                  <div className="hidden sm:inline-flex items-center gap-gutter-xs">
                    {pageItems.map((item) =>
                      typeof item === 'string' ? (
                        <span
                          key={item}
                          aria-hidden="true"
                          className="px-gutter-xs font-label text-label-sm text-light-on-surface-variant"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          aria-label={`Página ${item}`}
                          aria-current={item === safePage ? 'page' : undefined}
                          onClick={() => dispatch(setPage(item))}
                          className={`min-w-8 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-base font-label text-label-sm tabular-nums transition-colors duration-120 ease-state-change cursor-pointer ${
                            item === safePage
                              ? 'bg-light-primary text-light-on-primary border border-light-primary'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => dispatch(setPage(safePage + 1))}
                    className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
                  >
                    Siguiente
                  </button>
                </nav>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
