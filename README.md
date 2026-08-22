# DevVault — Backend

REST API for **DevVault**, a personal developer knowledge vault for storing and searching
snippets, bookmarks, notes, commands, prompts, and project docs. Built with a modular
Express + TypeScript architecture on PostgreSQL via Prisma, with JWT sessions, API keys,
and optional semantic (vector) search.

## Tech stack

| Concern         | Choice                                              |
| --------------- | --------------------------------------------------- |
| Runtime         | Node.js + TypeScript (CommonJS)                     |
| Web framework   | Express 5                                           |
| Database        | PostgreSQL                                          |
| ORM             | Prisma 7 (`@prisma/adapter-pg`)                     |
| Auth            | JWT access/refresh tokens + bcrypt; API keys        |
| Semantic search | Embeddings via a local [Ollama](https://ollama.com) model |
| Tests           | Vitest + Supertest                                  |

## Architecture

Each domain lives in `src/modules/<name>/` and follows a **route → controller → service →
repository** layering:

```
src/
├── app.ts                 # Express app: middleware + route mounting
├── server.ts              # HTTP bootstrap, graceful shutdown, optional boot sync
├── config/                # env parsing (config), Prisma client, logger
├── common/                # errors, shared types, utils (token, password, pagination, apiKey)
├── middleware/            # auth, validation, error handler, rate limiter, request logger
├── jobs/                  # background jobs (e.g. cleanup)
├── scripts/               # backfill-embeddings, verify-features
└── modules/
    ├── auth/  api-keys/  users/
    ├── snippets/  bookmarks/  notes/  commands/  prompts/  collections/  tags/
    ├── comments/  stars/
    ├── search/            # keyword + semantic search + history
    ├── embeddings/        # embedding provider/service (internal)
    └── projects/          # "knowledge hub": filesystem-synced markdown docs
```

## Getting started

### Prerequisites

- Node.js 20+
- PostgreSQL 14+ (running and reachable)
- (Optional) [Ollama](https://ollama.com) for semantic search — pull the embedding model:
  ```bash
  ollama pull nomic-embed-text
  ```

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your env file and fill in secrets
cp .env.example .env

# 3. Generate the Prisma client and run migrations
npm run prisma:generate
npm run prisma:migrate

# 4. (Optional) seed sample data
npm run prisma:seed

# 5. Start the dev server (hot reload)
npm run dev
```

The API defaults to **http://localhost:4000**. Health check: `GET /health`.

## Environment variables

Copy `.env.example` → `.env`. Required values are validated at startup and the server
will refuse to boot if they are missing.

| Variable                 | Required | Default                      | Description                                              |
| ------------------------ | :------: | ---------------------------- | -------------------------------------------------------- |
| `NODE_ENV`               |    –     | `development`                | Environment mode.                                        |
| `PORT`                   |    –     | `4000`                       | HTTP port.                                               |
| `DATABASE_URL`           |    ✅    | –                            | PostgreSQL connection string.                            |
| `JWT_ACCESS_SECRET`      |    ✅    | –                            | Secret for signing access tokens.                        |
| `JWT_REFRESH_SECRET`     |    ✅    | –                            | Secret for signing refresh tokens.                       |
| `JWT_ACCESS_TTL`         |    –     | `15m`                        | Access-token lifetime.                                   |
| `JWT_REFRESH_TTL`        |    –     | `7d`                         | Refresh-token lifetime.                                  |
| `BCRYPT_SALT_ROUNDS`     |    –     | `10`                         | bcrypt cost factor.                                      |
| `CORS_ORIGIN`            |    –     | *(open in non-prod)*         | Comma-separated allowed origins. `chrome-extension://` origins are always allowed. |
| `OLLAMA_BASE_URL`        |    –     | `http://localhost:11434`     | Ollama server for embeddings.                            |
| `EMBEDDING_MODEL`        |    –     | `nomic-embed-text`           | Embedding model name.                                    |
| `EMBEDDING_DIM`          |    –     | `768`                        | Embedding vector dimension.                              |
| `KNOWLEDGE_ROOT`         |    –     | `../knowledge`               | Folder of per-project subdirectories to sync as Projects.|
| `KNOWLEDGE_OWNER_EMAIL`  |    –     | first admin/user             | User that owns synced projects.                          |
| `KNOWLEDGE_SYNC_ON_BOOT` |    –     | `false`                      | Sync the knowledge hub on server start.                  |

## Scripts

| Command                       | What it does                                             |
| ----------------------------- | ------------------------------------------------------- |
| `npm run dev`                 | Start with hot reload (nodemon + ts-node).              |
| `npm run build`               | Compile TypeScript to `dist/`.                          |
| `npm start`                   | Run the compiled server (`dist/src/server.js`).         |
| `npm test`                    | Run the Vitest suite once.                              |
| `npm run test:watch`          | Vitest in watch mode.                                   |
| `npm run prisma:generate`     | Generate the Prisma client.                             |
| `npm run prisma:migrate`      | Apply/create dev migrations.                            |
| `npm run prisma:seed`         | Seed the database.                                      |
| `npm run embeddings:backfill` | Generate embeddings for existing resources.             |

## Authentication

Two mechanisms, both enforced by `authMiddleware.requireAuth`:

1. **JWT sessions** — `POST /api/v1/auth/register` and `/login` return an access token
   (short-lived) plus a refresh token; use `/refresh` to rotate and `/logout` to revoke.
   Send the access token as `Authorization: Bearer <token>`.
2. **API keys** — create and manage under `/api/v1/api-keys` (session-authenticated).
   Useful for the CLI, MCP server, and browser extension.

## API overview

Base path: `/api/v1`. All routes below require authentication unless noted.

| Resource     | Base path                    | Notes                                             |
| ------------ | ---------------------------- | ------------------------------------------------- |
| Health       | `GET /health`                | Public liveness probe.                            |
| Auth         | `/api/v1/auth`               | `register`, `login`, `refresh`, `logout` (public); `me`. |
| API keys     | `/api/v1/api-keys`           | List / create / revoke keys.                      |
| Users        | `/api/v1/users`              | User management.                                  |
| Collections  | `/api/v1/collections`        | Group resources into collections.                 |
| Tags         | `/api/v1/tags`               | Tagging across resource types.                    |
| Snippets     | `/api/v1/snippets`           | CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`). |
| Bookmarks    | `/api/v1/bookmarks`          | CRUD.                                             |
| Notes        | `/api/v1/notes`              | CRUD.                                             |
| Commands     | `/api/v1/commands`           | Saved shell commands.                             |
| Prompts      | `/api/v1/prompts`            | Saved AI prompts.                                 |
| Comments     | `/api/v1/comments`           | Comments on resources.                            |
| Stars        | `/api/v1/stars`              | Star/favourite resources.                         |
| Search       | `/api/v1/search`             | `/` keyword, `/semantic` vector, `/history`.      |
| Projects     | `/api/v1/projects`           | Knowledge hub: `POST /sync`, tree + doc reads.    |

Responses follow a consistent envelope (`{ success, ... }`), and errors are normalized by
`error.middleware.ts` into a JSON error shape with the appropriate HTTP status.

## Semantic search & knowledge hub

- **Semantic search** (`/api/v1/search/semantic`) embeds queries and resources through
  Ollama and matches against stored vectors (`ResourceEmbedding`). Backfill existing rows
  with `npm run embeddings:backfill`. If Ollama is unavailable, keyword search still works.
- **Knowledge hub** (`/api/v1/projects`) mirrors a folder of markdown docs — one
  subdirectory per project under `KNOWLEDGE_ROOT` — into `Project` / `ProjectDoc` records.
  Trigger manually via `POST /api/v1/projects/sync`, or set `KNOWLEDGE_SYNC_ON_BOOT=true`.

## Testing

```bash
npm test
```

Tests use Vitest with Supertest for HTTP-level assertions against the Express app.

## Deployment

```bash
npm run build        # → dist/
npm run prisma:migrate   # or `prisma migrate deploy` in CI/CD
npm start            # runs dist/src/server.js
```

Set all required environment variables in your host, ensure `DATABASE_URL` points at the
production database, and run migrations before starting.

---

Part of the **DevVault** suite (frontend, backend, CLI, browser extension, MCP server).
