import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearMutationError,
  closeCreateModal,
  createPost,
} from './postsSlice.js';
import { AlertCircleIcon, PlusIcon } from './Icons.jsx';
import { useModalFocus } from './useModalFocus.js';

const MAX_NAME_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 1000;

export default function PostForm() {
  const dispatch = useDispatch();
  const isCreateModalOpen = useSelector((state) => state.posts.isCreateModalOpen);
  const createStatus = useSelector((state) => state.posts.createStatus);
  const mutationError = useSelector((state) => state.posts.mutationError);
  const isSubmitting = createStatus === 'loading';

  const [step, setStep] = useState('form');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState('');
  const [descriptionError, setDescriptionError] = useState('');

  const nameInputRef = useRef(null);
  const dialogRef = useRef(null);
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    if (!isCreateModalOpen) {
      setStep('form');
      setName('');
      setDescription('');
      setNameError('');
      setDescriptionError('');
    }
  }, [isCreateModalOpen]);

  useModalFocus({
    isOpen: isCreateModalOpen,
    containerRef: dialogRef,
    initialFocusRef: step === 'form' ? nameInputRef : confirmBtnRef,
    focusKey: step,
  });

  if (!isCreateModalOpen) {
    return null;
  }

  function handleNameChange(event) {
    const value = event.target.value;
    setName(value);
    if (value.trim().length > 0 && nameError) {
      setNameError('');
    }
  }

  function handleDescriptionChange(event) {
    const value = event.target.value;
    setDescription(value);
    if (value.trim().length > 0 && descriptionError) {
      setDescriptionError('');
    }
  }

  function handleContinue(event) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    const nextNameError =
      trimmedName.length === 0 ? 'Ingresa un nombre para el post.' : '';
    const nextDescriptionError =
      trimmedDescription.length === 0 ? 'Ingresa una descripción para el post.' : '';

    setNameError(nextNameError);
    setDescriptionError(nextDescriptionError);

    if (nextNameError || nextDescriptionError) {
      return;
    }

    dispatch(clearMutationError());
    setStep('confirm');
  }

  function handleBackToEdit() {
    dispatch(clearMutationError());
    setStep('form');
  }

  function handleClose() {
    if (isSubmitting) return;
    dispatch(clearMutationError());
    dispatch(closeCreateModal());
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      handleClose();
    }
  }

  async function handleConfirmCreate() {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    try {
      await dispatch(
        createPost({ name: trimmedName, description: trimmedDescription })
      ).unwrap();
    } catch {
      // El error queda expuesto en Redux (mutationError) dentro del modal.
    }
  }

  const trimmedName = name.trim();
  const trimmedDescription = description.trim();

  return (
    <div
      id="create-post-modal"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-modal-title"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/55 p-gutter-md"
    >
      <div className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
        <div className="flex items-start gap-gutter-md">
          <div className="inline-flex items-center justify-center p-gutter-sm rounded-full bg-light-surface-container text-light-primary shrink-0">
            <PlusIcon className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-gutter-xs flex-1">
            <h2
              id="create-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {step === 'form' ? 'Crear nuevo post' : 'Confirmar nuevo post'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {step === 'form'
                ? 'Completa los datos para publicar el post al inicio de la lista.'
                : 'Revisa que la información sea correcta antes de confirmar.'}
            </p>
          </div>
        </div>

        {step === 'form' ? (
          <form
            id="create-post-form"
            noValidate
            onSubmit={handleContinue}
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="post-name-input" className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-sm text-light-on-surface">
                  Nombre
                </span>
                <input
                  ref={nameInputRef}
                  id="post-name-input"
                  type="text"
                  value={name}
                  onChange={handleNameChange}
                  maxLength={MAX_NAME_LENGTH}
                  placeholder="Nombre"
                  autoComplete="off"
                  aria-invalid={nameError ? 'true' : undefined}
                  aria-describedby={nameError ? 'post-name-error' : undefined}
                  className="w-full px-gutter-md py-gutter-sm rounded-base border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none transition-colors duration-120 ease-state-change"
                />
              </label>
              {nameError && (
                <span
                  id="post-name-error"
                  role="alert"
                  className="font-body text-body-sm text-light-error"
                >
                  {nameError}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="post-description-input"
                className="flex flex-col gap-gutter-xs"
              >
                <span className="font-title text-title-sm text-light-on-surface">
                  Descripción
                </span>
                <textarea
                  id="post-description-input"
                  rows={3}
                  value={description}
                  onChange={handleDescriptionChange}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  placeholder="Descripción"
                  autoComplete="off"
                  aria-invalid={descriptionError ? 'true' : undefined}
                  aria-describedby={
                    descriptionError ? 'post-description-error' : undefined
                  }
                  className="w-full px-gutter-md py-gutter-sm rounded-base border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none transition-colors duration-120 ease-state-change resize-y"
                />
              </label>
              {descriptionError && (
                <span
                  id="post-description-error"
                  role="alert"
                  className="font-body text-body-sm text-light-error"
                >
                  {descriptionError}
                </span>
              )}
            </div>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <button
                id="cancel-create-btn"
                type="button"
                onClick={handleClose}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
              >
                <span>Cancelar</span>
              </button>
              <button
                id="continue-create-btn"
                type="submit"
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
              >
                <span>Continuar</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <dl className="flex flex-col gap-gutter-sm p-gutter-md rounded-base bg-light-surface-container-low border border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Nombre
                </dt>
                <dd className="font-title text-title-sm text-light-on-surface break-words">
                  {trimmedName}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Descripción
                </dt>
                <dd className="font-body text-body-md text-light-on-surface-variant break-words">
                  {trimmedDescription}
                </dd>
              </div>
            </dl>

            {mutationError && (
              <div
                role="alert"
                className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-base bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md"
              >
                <AlertCircleIcon className="w-4 h-4 shrink-0" />
                <span>{mutationError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
              <button
                id="back-to-edit-btn"
                type="button"
                disabled={isSubmitting}
                onClick={handleBackToEdit}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
              >
                <span>Volver a editar</span>
              </button>
              <button
                ref={confirmBtnRef}
                id="confirm-create-btn"
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmCreate}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-base bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change cursor-pointer"
              >
                <span>{isSubmitting ? 'Creando...' : 'Confirmar creación'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
