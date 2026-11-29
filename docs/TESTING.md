# Testing

## 2026-11-29 verification

- Backend tests: 7 passed, including encryption round-trip, deterministic protected lookup, normalization, masking, role hierarchy, society grants, session lifetime, and password-confirmation lifetime.
- Frontend lint: passed with zero errors; existing warnings remain.
- Frontend production build and TypeScript validation: passed.
- Sensitive identity SQL migration applied successfully to the isolated `blf_dev_db` development database.
- Full browser acceptance and concurrent multi-request integration tests remain to be added before production release.

## 2026-11-28 implementation verification

- Backend module compilation: passed.
- Backend runtime import: passed after adding the configured `psycopg` driver.
- Backend unit tests: 4 passed, covering role hierarchy, archived-society grant filtering, 30-day refresh sessions, and 15-minute password confirmation.
- Frontend production build: passed.
- Frontend lint: passed with zero errors; legacy warnings remain.
- Local development migration `2026-11-28_roles_holds_society_archive.sql`: applied successfully to `blf_dev_db`.

## Current state

- No backend or frontend automated tests were found.
- Frontend dependencies are installed locally. Full-project lint currently fails with 109 errors and 58 warnings in legacy files; the Inventory Sheet files pass targeted lint.
- The frontend production build and TypeScript check pass.
- The isolated PostgreSQL runtime is active, the Inventory Sheet metadata migration is applied locally, and authenticated plot/floor responses were verified against seeded inventory.
- The API rejects a direct AVAILABLE-to-SOLD transition without a matching sale. Automated and full browser acceptance tests are still absent.
- The guided workflow was smoke-tested by creating an isolated plot/floor, creating a token-backed HOLD sale, completing it as SOLD, cancelling it back to AVAILABLE, and removing all temporary records.
- Therefore current production readiness is **not verified**.

## Required test layers

### Backend unit tests

- Password/JWT creation, expiry, token type, inactive users.
- Society access helpers and admin/RM boundaries.
- Plot area conversions and validation.
- Sale/payment/status transition logic and monetary edge cases.
- File key generation and upload constraints.

### API integration tests

- Login, refresh, logout, throttling, invalid/expired tokens.
- Every endpoint for admin, correct-society RM, wrong-society RM, inactive user, and anonymous user.
- CRUD validation, uniqueness, foreign-key failures, and deletion behavior.
- Concurrent sale creation for the same floor.
- Sale cancellation/re-sale history and active-sale invariants.
- Payment totals, zero values, overpayment, and dates.
- Document upload/list/download/delete with storage mocked or isolated.
- Floor notes and audit log completeness.

### Database tests

- Clean bootstrap.
- Migration from the actual legacy schema.
- Constraints, enums, cascade/restrict behavior, views, and indexes.
- Backup and restore with representative data.

### Frontend tests

- Auth initialization/refresh and role redirects.
- Society selection and stale selection recovery.
- Admin/RM route guards.
- Forms, validation, modals, tables, filters, error/empty/loading states.
- Plot detail/edit, sale creation, milestone update, document, and note flows.
- API failure and session-expiry behavior.
- Inventory Sheet keyboard navigation, multi-selection, import preview/errors, export contents, drawer data, and safe sale-linked status transitions.
- Admin/super-admin plot hover renders approved milestones/history; keyboard users can reach equivalent content; plot-detail Transaction History opens/closes its side panel and returns focus correctly.
- Broker form accepts blank optional PAN/Aadhaar, rejects malformed non-empty email/PAN/Aadhaar/phone values, and submits normalized canonical values without exposing sensitive data.
- Indian digit grouping and phone/Aadhaar spacing render consistently without changing calculations, sorting, filtering, copy/paste, or stored values.
- Brokers page performance totals obey society access and the approved metric/date/attribution definitions.
- Two simultaneous HOLD requests for the same floor produce exactly one active HOLD: one succeeds, one receives 409, no duplicate row is created, and the losing UI refreshes to the winning state.
- Notes edit mode fills the available Notes section at supported desktop/mobile sizes without clipping its actions; broker search supports keyboard selection, green Done confirmation, change-before-submit, and visible confirmed state.
- Broker, Society, Customer, and Sales imports expose a synthetic sample/template, preview validation, field-level errors, confirmation, duplicate handling, result counts, and error-report download without partial unauthorized writes.
- Broker, Society, Customer, Sales, and Audit Log exports enforce role/society scope, approved filters and sensitive-field masking, produce valid files, and remain usable for empty and large datasets.

### End-to-end acceptance

1. Admin logs in and creates/selects a society.
2. Admin creates user, plot, floor, broker, and customer.
3. RM logs in and cannot access another society.
4. Approved actor creates a sale and updates milestones.
5. Approved actor uploads/downloads a document and edits notes.
6. Admin cancels or completes sale and inventory/history remains correct.
7. Backup/restore and deployment rollback are exercised.

## Non-functional checks

- WCAG target: **TBD** (recommended 2.2 AA).
- Supported browsers/devices: **TBD**.
- Performance/load targets: **TBD**.
- Security scanning and authorization regression tests.
- Cross-browser responsive testing and slow/offline network behavior.

## Proposed verification commands after setup approval

```powershell
cd frontend
npm ci
npm run lint
npm run build

cd ..\backend
python -m pytest

cd ..
docker compose config
docker compose up -d --build
docker compose ps
```

The repository currently lacks a `pytest` suite and may need dependency/version fixes before these commands pass.

## Local hot-reload workflow

After installing dependencies, run `scripts/start-dev.ps1` from PowerShell. It starts only PostgreSQL in Docker and launches the backend/frontend directly with reload enabled. Local logs are written under ignored `.dev/` files.

The current isolated `blf_dev_db` volume was transactionally seeded from `dbms/db/sample-data.sql` for manual testing. It contains the repository's documented test admin and sample societies/inventory; this seed must never be applied to production.
