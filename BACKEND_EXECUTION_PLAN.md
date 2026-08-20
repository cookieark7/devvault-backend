# DevVault Backend End-to-End Execution Plan

## Goal
Build a production-ready backend that includes:
- Authentication + authorization
- Complete CRUD for core resources
- Stable API contract for frontend integration
- Validation, error handling, tests, and deployment readiness

---

## Current Status (already done)
- Prisma schema is defined and migrated.
- Seed data exists.
- Layered architecture exists for most feature modules (`routes -> controller -> service -> repository`).
- Global error middleware, Prisma singleton, and basic Express app bootstrapping are in place.
- Core CRUD routes exist for users, collections, tags, snippets, bookmarks, notes, comments, and stars.

## Missing Major Pieces
- Auth module implementation is still pending.
- Password + JWT utilities are placeholders.
- Auth middleware is placeholder.
- Request validation is mostly manual; no standardized schema-driven validation.
- Integration and unit test coverage is minimal.
- API documentation and frontend integration contract are not finalized.
- Security and production hardening are not complete.

---

## Phase 1: Foundation Hardening

### 1.1 Configuration and Environment
- Define and validate required env vars on startup.
- Add `.env.example` with all required keys.

**Required keys (proposed)**
- `PORT`
- `NODE_ENV`
- `DATABASE_URL`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `JWT_ACCESS_TTL` (e.g. `15m`)
- `JWT_REFRESH_TTL` (e.g. `7d`)
- `BCRYPT_SALT_ROUNDS`
- `CORS_ORIGIN`

### 1.2 Shared API response/error format
- Standardize success and error response shape across all modules.
- Ensure validation, Prisma, and auth errors map to predictable codes/messages.

### 1.3 Validation strategy
- Move to schema-based validation middleware (recommended: `zod`).
- Keep DTO types aligned with validation schemas.

**Exit criteria**
- App fails fast for missing env vars.
- All endpoints return consistent response shape.
- Validation failures always return 400 with useful field-level detail.

---

## Phase 2: Authentication and Authorization

### 2.1 Password and token utilities
- Implement `password.ts`: `hashPassword`, `comparePassword`.
- Implement `token.ts`: sign/verify access + refresh tokens.

### 2.2 Auth repository/service/controller/routes
Implement endpoints:
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### 2.3 Refresh token persistence
- Store hashed refresh tokens in `refresh_tokens` table.
- Rotate refresh token on every refresh.
- Revoke token on logout.

### 2.4 Auth middleware
- Parse bearer access token.
- Attach authenticated user context to request.
- Add optional role guard for admin-only routes.

**Exit criteria**
- Register/login/refresh/logout/me flow works end to end.
- Expired access token can be refreshed with valid refresh token.
- Revoked refresh token cannot be reused.

---

## Phase 3: CRUD Completion and Ownership Rules

### 3.1 Route ownership constraints
- Enforce user ownership on update/delete for user-generated resources.
- Prevent cross-user access when resource is private.

### 3.2 Query/pagination consistency
- Standardize list query params: `page`, `limit`, `search`, filters.
- Add shared pagination metadata contract.

### 3.3 Tag relation workflows
- Keep attach/detach tag endpoints for snippets/bookmarks/notes.
- Add validation to avoid relation duplication where needed.

**Exit criteria**
- Authenticated users can only mutate their own resources.
- Public/private visibility rules are enforced consistently.
- List endpoints behave uniformly across modules.

---

## Phase 4: Frontend Integration Readiness

### 4.1 API contract docs
- Publish endpoint reference with:
  - request body
  - response examples
  - error cases
- Recommended: OpenAPI/Swagger generation.

### 4.2 CORS and cookie strategy
- Decide auth transport:
  - Option A: access token in Authorization header + refresh in secure cookie
  - Option B: both in headers
- Configure CORS for frontend origin.

### 4.3 Developer experience endpoints
- Add `/health` and `/ready` checks.
- Optional `/api/v1/meta` endpoint for frontend boot config.

**Exit criteria**
- Frontend team can integrate without backend source deep-dive.
- CORS and auth token transport are stable across local/staging.

---

## Phase 5: Testing Strategy

### 5.1 Unit tests
- Service-layer tests for:
  - validation failures
  - business rule enforcement
  - auth token logic

### 5.2 Integration tests
- Route tests for critical flows:
  - auth lifecycle
  - protected CRUD routes
  - pagination/filter correctness
  - error code mapping

### 5.3 Test data and setup
- Reusable factory helpers.
- Isolated test DB strategy.

**Exit criteria**
- Core auth + CRUD flows have repeatable automated coverage.
- CI can block regressions.

---

## Phase 6: Security and Production Hardening

- Add `helmet`, request size limits, stricter rate limiting.
- Sanitize inputs and guard against over-posting.
- Prevent sensitive field leakage in API responses.
- Add structured logging and request tracing.
- Graceful shutdown + health checks verified.

**Exit criteria**
- Security baseline is in place for staging/prod use.

---

## Phase 7: Delivery and Deployment

- Add Dockerfile and compose profile for local run.
- Add CI pipeline:
  - lint
  - typecheck
  - test
  - build
- Deployment checklist:
  - env vars
  - migration run strategy
  - seed strategy for non-production only

**Exit criteria**
- One-command local start.
- Reliable staging deployment pipeline.

---

## Suggested Execution Order (Practical)
1. Finish Phase 1 (foundation hardening).
2. Implement Phase 2 auth end to end.
3. Enforce ownership/security in existing CRUD (Phase 3).
4. Add frontend contract docs + CORS (Phase 4).
5. Add tests (Phase 5).
6. Do hardening + deploy readiness (Phases 6-7).

---

## Next Immediate Task (recommended)
Start with **Phase 2.1 + 2.2**:
- implement password/token utils,
- implement register/login/me,
- wire auth middleware,
- then protect one resource module as a template (e.g. snippets).

This gives the fastest end-to-end value for frontend integration.
