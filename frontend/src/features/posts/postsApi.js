const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function requestJson(url, options, fallbackMessage, validatePayload) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('No se pudo conectar con el servidor. Verifica tu conexión.');
  }

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    throw new ApiError(data?.error ?? fallbackMessage, response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Respuesta inválida del servidor');
  }

  if (!validatePayload(data)) {
    throw new Error('Respuesta inválida del servidor');
  }

  return data;
}

export async function getPosts() {
  return requestJson(
    `${API_BASE_URL}/posts`,
    undefined,
    'No se pudieron obtener los posts',
    Array.isArray
  );
}

export async function createPost({ name, description }) {
  return requestJson(
    `${API_BASE_URL}/posts`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    },
    'No se pudo crear el post',
    isPlainObject
  );
}

export async function deletePost(id) {
  return requestJson(
    `${API_BASE_URL}/posts/${id}`,
    {
      method: 'DELETE',
    },
    'No se pudo eliminar el post',
    isPlainObject
  );
}

export const postsApi = {
  getPosts,
  createPost,
  deletePost,
};
