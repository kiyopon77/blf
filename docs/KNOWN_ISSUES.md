# Known Issues

Severity is provisional and owner prioritization is **TBD**.

## Critical/high

- Environment files are committed to Git and may contain secrets.
- No automated tests exist; the system is not regression-safe.
- Database/bootstrap/migration/ORM contracts are inconsistent and deployed schema is unknown.
- Role permissions are inconsistent and not approved.
- Multi-worker auth throttling is ineffective as a global control.
- Document uploads do not enforce documented type/size restrictions.

## Functional

- Legacy RM admin UI calls `/rms`, but backend removed the RM table/router in favor of users with role `rm`.
- Settings page is a placeholder.
- Older README and `DOCUMENTS_FRONTEND.md` describe obsolete fields and document behavior.
- Floor status audit misses changes performed indirectly by sale create/status/delete operations.
- Direct floor status edits can potentially conflict with sale/active-sale state.
- Dashboard page effect does not depend on society and may request with null/stale society during navigation.
- `ProtectedRoute` redirects unauthorized users to `/unauthorized`, but no such route exists (falls to generic not-found).
- A production frontend build has not yet been run against the now-active development server; lint baseline failures must be resolved or explicitly accepted first.
- Frontend lint currently fails with 169 findings (110 errors and 59 warnings), primarily explicit `any` types, React hook dependency issues, and React 19 compiler/effect rules.

## Data/model

- Multiple flats/units on the same floor are intentionally unsupported in the current independent-floor product scope. A future unit-level data model will be required if this demand is approved.
- Customer-type documents still require a sale link; customer documents are not truly customer-owned.
- Global uniqueness may incorrectly prevent the same plot code/PAN/phone across societies.
- Broker `address` exists only in bootstrap SQL.
- Timestamps are largely timezone-naive.
- Monetary values become JavaScript/Python floats in API/UI layers.
- Delete operations may fail on referenced rows or leave object-storage data without a defined policy.
- Sale/payment updates lack comprehensive validation and transaction/state-machine enforcement.

## Operations

- No staging definition, CI pipeline, monitoring, alerts, runbooks, backup policy, or restore evidence.
- Storage variables used by code are not represented in the checked backend env key list.
- The checked backend database URL selects the `psycopg` SQLAlchemy driver while `requirements.txt` installs `psycopg2-binary`; the local development launcher normalizes this to `psycopg2`, but the base configuration remains inconsistent.
- `start.sh` is not used by the backend Dockerfile command.
- Docker Compose references a named `data_files` volume without declaring it in the top-level volumes list.
- Local/prod cookie, HSTS, CORS, Nginx, and API path interactions are unverified.
- pgAdmin uses default-looking Compose credentials and is exposed on a host port.

## UX/accessibility

- Status colors and action colors are inconsistent across components.
- Error handling is often console-only or generic.
- Accessibility, keyboard navigation, focus management, contrast, and responsive behavior are untested.
- No confirmed design-system approval or supported-device matrix.
