import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearFilter, selectFilter, setFilter } from './postsSlice.js';
import { SearchIcon } from './Icons.jsx';
import PostActions from './PostActions.jsx';

export default function PostFilter() {
  const dispatch = useDispatch();
  const filter = useSelector(selectFilter);

  const [inputValue, setInputValue] = useState(filter);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setInputValue(filter);
  }, [filter]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function handleInputChange(event) {
    const nextValue = event.target.value;
    setInputValue(nextValue);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      dispatch(setFilter(nextValue));
    }, 300);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    dispatch(setFilter(inputValue));
  }

  function handleClearFilter() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setInputValue('');
    dispatch(clearFilter());
  }

  const hasFilterText = inputValue.trim().length > 0 || filter.trim().length > 0;

  return (
    <section aria-label="Filtro de posts" className="w-full">
      <form
        id="filter-form"
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-gutter-md bg-light-surface-container-lowest p-gutter-md rounded-md border border-light-outline-variant"
      >
        <label
          htmlFor="filter-input"
          className="flex flex-col gap-gutter-xs flex-1 max-w-md"
        >
          <span className="font-title text-title-sm text-light-on-surface">
            Filtro de Nombre
          </span>
          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none" />
            <input
              id="filter-input"
              type="search"
              value={inputValue}
              onChange={handleInputChange}
              placeholder="Filtro de Nombre"
              autoComplete="off"
              className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-base border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none transition-colors duration-120 ease-state-change"
            />
          </div>
        </label>

        <PostActions hasFilterText={hasFilterText} onClearFilter={handleClearFilter} />
      </form>
    </section>
  );
}
