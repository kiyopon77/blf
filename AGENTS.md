# BLF Project Working Agreement

This repository is an in-development real-estate inventory and sales management system. The current code is evidence of implementation, not automatic evidence of approved business behavior. Read `docs/PROJECT_CONTEXT.md`, `docs/DECISIONS.md`, and `docs/TASKS.md` before changing code.

## Approval gate

- Documentation is the current deliverable.
- Do not implement features, fixes, schema changes, dependency upgrades, deployments, or data migrations until the owner approves this documentation.
- Every unverified requirement or owner decision must be written as `TBD`.
- Preserve the existing working tree and never commit `.env` values or other secrets.

## Repository map

- `frontend/`: Next.js 16, React 19, TypeScript, Tailwind CSS 4.
- `backend/`: FastAPI, SQLAlchemy, PostgreSQL, JWT authentication, S3-compatible object storage.
- `dbms/db/`: PostgreSQL bootstrap schema, migrations, and sample data.
- `nginx/`: reverse proxy configuration.
- `designs/`: static HTML design references; these are not necessarily approved or current.
- `docs/`: source-of-truth project documentation after owner approval.

## Development rules

- Scope all tenant-owned data by society and test both admin and RM access.
- Enforce authorization in the backend; frontend route hiding is not a security control.
- Treat PostgreSQL migrations as append-only. Do not edit a migration already applied to a shared environment.
- Keep API schemas, SQLAlchemy models, bootstrap SQL, TypeScript types, and UI behavior synchronized.
- Do not add hardcoded credentials, URLs, society IDs, user IDs, bucket names, or business rules.
- Never log passwords, JWTs, database URLs, object-storage credentials, PAN values, or uploaded documents.
- Add tests with every behavior change. Minimum expectations are documented in `docs/TESTING.md`.
- Run formatting/linting, frontend build, backend tests, API authorization tests, and migration checks before declaring work complete.
- Update `CHANGELOG.md` and any affected document in `docs/` with each approved change.

## Current high-risk areas

- Committed environment files may contain credentials; rotation and Git-history cleanup are `TBD` pending owner approval.
- Bootstrap SQL, ORM models, API behavior, and older README content do not fully agree.
- Some API mutations are available to RM users while other equivalent mutations are admin-only; the intended permission matrix is `TBD`.
- Auth throttling is in-memory and the backend uses multiple workers, so limits are not globally consistent.
- No automated test suite exists.
- `/rms` frontend service code points to a backend route that does not exist.

## Definition of done

A change is done only when its acceptance criteria are approved, implementation and data migrations are complete, automated tests pass, authorization and tenant isolation are verified, documentation and changelog are updated, and rollback/recovery steps are known.

