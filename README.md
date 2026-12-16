# Challenge TCIT: Gestor de Posts

Aplicación web para listar, crear, filtrar localmente, paginar y eliminar posts, construida con **React + Redux Toolkit + Tailwind CSS** en el frontend y **Node.js + Express + PostgreSQL** en el backend.

## Funcionalidades

- **Listado con carga única (más reciente primero):** solicita todos los posts a `GET /posts` (`ORDER BY id DESC`) una sola vez por carga de la vista.
- **Creación mediante modal con confirmación:** botón `Crear` a la izquierda del botón eliminar; abre un modal en 2 pasos (ingreso + vista previa de confirmación) y ubica el nuevo post al inicio de la página 1 sin volver a pedir la lista.
- **Filtro local en vivo:** filtra por nombre sobre el estado de Redux (con debounce de 300 ms, envío inmediato con `Enter` y botón de limpieza), sin peticiones adicionales.
- **Paginación local:** muestra hasta **10 posts por página** sobre el conjunto filtrado en memoria.
- **Eliminación múltiple con confirmación:** botón de acción solo con ícono que activa el modo selección con checkboxes, contador numérico y diálogo de confirmación antes de eliminar.
- **Diseño adaptable:** interfaz usable en escritorio y móvil desde `375 px` de ancho sin desborde horizontal.

## Estructura del proyecto

```
├── backend/
│   ├── src/
│   │   ├── app.js                 # Configuración de Express, CORS acotado y manejo de errores
│   │   ├── server.js              # Punto de entrada HTTP y cierre limpio del pool
│   │   ├── db/
│   │   │   ├── pool.js            # Pool de conexiones PostgreSQL (pg)
│   │   │   ├── schema.sql         # Esquema único de la tabla posts
│   │   │   └── seed.js            # Script de carga de 100 posts de prueba
│   │   ├── repositories/
│   │   │   └── posts.repository.js # Consultas SQL parametrizadas ($1, $2)
│   │   ├── controllers/
│   │   │   └── posts.controller.js # Validación de entrada y respuestas HTTP
│   │   └── routes/
│   │       └── posts.routes.js    # Rutas /posts
│   ├── tests/                     # Tests unitarios y de API (Vitest + Supertest)
│   ├── e2e/                       # Tests E2E contra el servidor real (Playwright)
│   └── Dockerfile                 # Imagen Node 22 Alpine para producción
├── frontend/
│   ├── src/
│   │   ├── app/store.js           # Store de Redux Toolkit
│   │   ├── features/posts/
│   │   │   ├── postsApi.js        # Cliente HTTP hacia la API REST
│   │   │   ├── postsSlice.js      # Estado, thunks, paginación local y selectores
│   │   │   ├── PostFilter.jsx     # Buscador local con debounce
│   │   │   ├── PostActions.jsx    # Botones Crear, Cancelar y Eliminar (ícono)
│   │   │   ├── PostList.jsx       # Tabla paginada (10/pág.), estados y selección
│   │   │   ├── PostForm.jsx       # Modal de creación en 2 pasos (ingreso + confirmación)
│   │   │   ├── DeleteConfirmModal.jsx # Modal de confirmación de borrado
│   │   │   ├── useModalFocus.js   # Gestión y trampa de foco para modales
│   │   │   └── Icons.jsx          # Íconos SVG inline
│   │   ├── App.jsx                # Vista principal
│   │   ├── main.jsx               # Montaje con Provider y StrictMode
│   │   └── index.css              # Configuración Tailwind CSS v4 y tokens de diseño
│   ├── tests/                     # Tests de slice y componentes (Vitest + Testing Library)
│   ├── e2e/                       # Tests E2E de extremo a extremo (Playwright)
│   ├── Dockerfile                 # Build multi-stage con Vite + Nginx
│   └── nginx.conf                 # Configuración Nginx para SPA
└── docker-compose.yml             # Orquestación de db (PostgreSQL 16), backend y frontend
```

## Requisitos

- Docker y Docker Compose (para levantar el stack completo), **o**
- Node.js 22+ y PostgreSQL 16 con [backend/src/db/schema.sql](backend/src/db/schema.sql) aplicado (para ejecución local)

## Configuración de variables de entorno

Para desarrollo local fuera de Docker, copia los archivos de ejemplo:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Variables disponibles:
- `backend/.env`: `PORT` (`3001`), `DATABASE_URL` (`postgres://postgres:postgres@localhost:5432/posts`), `FRONTEND_ORIGIN` (`http://localhost:5173`)
- `frontend/.env`: `VITE_API_URL` (`http://localhost:3001`)
- Docker Compose (opcionales): `POSTGRES_PORT` (`5432`), `BACKEND_PORT` (`3001`), `FRONTEND_PORT` (`5173`), `VITE_API_URL` (`http://localhost:3001`)

## Cómo levantar el proyecto

### Opción A: Proyecto completo con Docker Compose (recomendado)

```bash
docker compose up -d --build
```

Servicios expuestos:
- Frontend (Nginx): `http://localhost:5173`
- Backend API: `http://localhost:3001`
- PostgreSQL 16: `localhost:5432` (carga `backend/src/db/schema.sql` automáticamente)

Si ya tienes un PostgreSQL local ocupando el puerto `5432` en tu máquina, indica otro puerto externo (el backend dentro de Docker seguirá comunicándose con `db:5432` por la red interna):

```bash
POSTGRES_PORT=5433 docker compose up -d --build
```

En PowerShell:

```powershell
$env:POSTGRES_PORT="5433"; docker compose up -d --build
```

Para detener los contenedores:

```bash
docker compose down
```

### Opción B: Desarrollo local con npm

1. Base de datos:
   ```bash
   docker compose up -d db
   ```
2. Backend (puerto `3001`):
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Frontend (puerto `5173`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## API JSON (`/posts`)

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| `GET` | `/health` | Verifica conectividad con PostgreSQL (`SELECT 1`) | `200` — `{ status: 'ok' }` · `503` si falla |
| `GET` | `/posts` | Obtiene todos los posts ordenados por `id DESC` (más reciente primero) | `200` — Array de `{ id, name, description }` |
| `POST` | `/posts` | Valida y crea un post (`name`, `description`) | `201` — Objeto `{ id, name, description }` creado |
| `DELETE` | `/posts/:id` | Elimina un post por `id` | `200` — Objeto eliminado · `404` si no existe · `400` si el `id` es inválido |

Ejemplo de creación (`POST /posts`):

```json
{
  "name": "Primer post",
  "description": "Contenido descriptivo del post"
}
```

Errores de validación (`400`) y recurso inexistente (`404`) devuelven JSON estructurado (`{ "error": "...", "details": { ... } }`) sin exponer trazas internas.

### Datos de prueba (100 mock posts)

Para poblar la tabla `posts` con **100 registros de prueba** (10 páginas de 10 posts, mostrando del 100 al 1):

```bash
# Con Docker Compose levantado (inserta solo si la tabla está vacía)
docker compose exec backend npm run seed

# Reiniciar la tabla y dejar exactamente los 100 registros de prueba
docker compose exec backend npm run seed -- --reset

# Insertar los 100 registros adicionales aunque ya existan datos
docker compose exec backend npm run seed -- --force

# En entorno local (con backend/.env configurado)
cd backend && npm run seed
```

## Pruebas

### Unitarias e integración (sin base de datos requerida)

```bash
cd backend && npm test
cd frontend && npm test
```

Para ejecutar la prueba de integración SQL real del repositorio contra PostgreSQL:

```bash
cd backend && TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/posts npm run test:integration
```

### End-to-End con Playwright (requiere PostgreSQL, backend y frontend activos)

Si es la primera vez en el equipo, instala Chromium para los tests de navegador del frontend:

```bash
cd frontend && npx playwright install chromium
```

Ejecución:

```bash
cd backend && npm run e2e
cd frontend && npm run e2e
```

## Decisiones técnicas clave

- **Una sola llamada a `GET /posts` por carga:** `fetchPosts` usa `condition` en `createAsyncThunk` para evitar duplicados (incluso bajo `<StrictMode>`). Crear y eliminar actualizan directamente el store con la respuesta del servidor sin volver a pedir la lista.
- **Filtro y paginación locales en Redux:** `selectVisiblePosts` filtra en memoria por `name` y `selectPaginatedPosts` divide el resultado en páginas de hasta 10 elementos (ordenados del más reciente al más antiguo), preservando la regla de cargar el listado completo una sola vez.
- **Arquitectura en capas en el backend:** separación estricta entre rutas, controladores (sin SQL) y repositorios (sin `req`/`res`, siempre con consultas parametrizadas).
- **Seguridad y contratos:** JSON y JS en `camelCase`, CORS restringido a `FRONTEND_ORIGIN`, validación de entrada (máximo 255 caracteres para `name` y 1000 para `description`) y respuestas de error consistentes sin exponer stack traces.
