# Architecture

## System overview

```text
Browser
  -> Nginx (port 80)
       -> Next.js frontend (port 3000)
       -> /api/* FastAPI backend (port 8000)
             -> PostgreSQL 15
             -> S3-compatible object storage
```

The exact production topology is **TBD**. Docker Compose currently exposes database, frontend, backend, Nginx, and pgAdmin ports locally.

For local hot-reload development, `docker-compose.dev.yml` runs only PostgreSQL on `127.0.0.1:5434`. FastAPI runs directly on `127.0.0.1:8000` and Next.js runs directly on `127.0.0.1:3002`; these non-default ports avoid unrelated local services already using `5432` and `3000`.

## Frontend

- Next.js App Router with client-rendered pages.
- `AuthContext` holds access token, user, role, societies, and selected society.
- Axios module attaches bearer token and refreshes once on 401.
- Route layouts wrap protected sections, but protection coverage and role enforcement are inconsistent.
- Service modules map UI actions to REST endpoints.
- No server-side data fetching, state library, or test framework is configured.

## Backend

- FastAPI app with router modules by resource.
- SQLAlchemy synchronous sessions and ORM models.
- Pydantic request/response schemas.
- Dependency helpers resolve current user, admin role, and society access.
- JWT creation/validation uses a shared secret and configured algorithm.
- Login/refresh throttling is stored in process memory.
- Uvicorn is configured with two workers, which makes throttle state worker-local.

## Data and storage

- PostgreSQL holds business entities and document metadata.
- An S3-compatible bucket holds documents and floor-note text files.
- `floors.active_sale_id` identifies the current sale while `sales.floor_id` preserves history.
- Bootstrap uses `init.sql`; two standalone migration files exist, but no migration framework or automatic runner is configured.

## Deployment/configuration observations

- Frontend expects `NEXT_PUBLIC_API_URL` and appends `/api`.
- FastAPI declares `root_path="/api"`.
- Nginx path-rewrite behavior must be tested against both settings.
- Backend config requires `DATABASE_URL` and `SECRET_KEY`; storage modules additionally require bucket endpoint/access variables not present in the checked backend env key list.
- Backend Docker image runs as non-root; frontend production image runs as Node's non-root user.
- `start.sh` creates storage directories but the Dockerfile command bypasses the script. Those directories are obsolete or deployment-dependent: **TBD**.

## Reliability gaps

- No health/readiness endpoint beyond API root.
- No queue/background jobs.
- No structured logging, tracing, error monitoring, metrics, or alerts.
- No defined backup/restore or disaster-recovery process.
- No transaction-bound service layer for multi-record sale/status/payment changes.
- N+1 queries exist in matrix/detail aggregation and may require optimization after baseline measurements.
