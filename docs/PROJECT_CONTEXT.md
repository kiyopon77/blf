# Project Context

## Status

BLF Inventory Management is an unfinished internal web application for managing real-estate societies, plots/floors, brokers, customers, co-applicants, sales, milestone payments, documents, notes, and inventory status. This description is inferred from the repository. The formal product name, owner organization, production audience, and launch date are **TBD**.

Documentation snapshot: 2026-11-22. No implementation work was performed as part of this documentation pass.

## Product intent inferred from code

The system gives:

- an `admin` a cross-society management interface;
- an `rm` (relationship manager) a society-scoped inventory/dashboard experience;
- staff a plot/floor matrix with status and sales information;
- staff workflows for brokers, customers, co-applicants, sales, milestone payments, uploaded documents, floor notes, and status history.

There is no public/customer self-service surface in the current code.

## Current technology

| Layer | Current implementation |
|---|---|
| Web | Next.js 16.1.6, React 19.2.3, TypeScript 5, Tailwind CSS 4, Ant Design, Axios |
| API | FastAPI on Python 3.11, SQLAlchemy, Pydantic settings |
| Database | PostgreSQL 15 |
| Authentication | Email/password, bcrypt, JWT access token plus HTTP-only refresh cookie |
| Files | S3-compatible bucket via `boto3` |
| Runtime | Docker Compose, Nginx reverse proxy, Uvicorn |
| Deployment | Verified Railway production project with separate frontend, backend, legacy `dbms` PostgreSQL, and Railway Bucket services; long-term topology approval remains **TBD** |

## Evidence and authority

When sources disagree, use this order until the owner approves another policy:

1. approved documents in `docs/`;
2. applied database migrations and verified production schema;
3. backend API behavior and schemas;
4. frontend behavior and types;
5. bootstrap SQL;
6. README and design mockups.

The Railway production schema and runtime configuration were inspected on 2026-11-29. The backend uses the legacy `dbms` PostgreSQL service (not the newer unused `Postgres` service) and Railway Bucket object storage. Long-term ownership and topology approval remain **TBD**.

## Environments

- Local Docker topology exists for database, backend, frontend, pgAdmin, and Nginx.
- Environment files exist in `backend/`, `frontend/`, and `dbms/db/` and are currently tracked by Git.
- Production currently runs on Railway. A verified database dump was taken before the 2026-11-29 schema update. Staging, account ownership, recurring backup policy, monitoring, alerting, and the final deployment process remain **TBD**.

## Constraints

- One owner is currently responsible for completing and testing the project.
- The approved inventory scope is independent sellable floors. Apartment buildings with multiple flats on one floor are not supported in the current version.
- Existing data may exist outside this repository; its location, quality, and migration requirements are **TBD**.
- Business rules and role permissions must be approved before implementation resumes.
