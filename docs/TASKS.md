# Tasks

No implementation may start until the owner approves the documentation and resolves the blocking questions in this file.

## Phase 0 — approval and recovery

- [ ] Owner approves or edits this documentation set.
- [ ] Resolve the blocking questions below.
- [x] Identify the Railway production environment and current database schema.
- [x] Back up the existing production database before schema changes; object-storage backup policy remains **TBD**.
- [ ] Decide whether committed secrets are real; rotate them and remove them from Git history if required.

## Phase 1 — make the baseline reproducible

- [ ] Add sanitized `.env.example` files and document local setup.
- [ ] Install locked frontend dependencies and record supported Node/npm versions.
- [ ] Pin Python dependency versions and create a repeatable backend environment.
- [ ] Reconcile Docker, Nginx, frontend API base URL, FastAPI `root_path`, and actual deployment routing.
- [ ] Reconcile bootstrap SQL, applied migrations, ORM models, API schemas, and TypeScript types.
- [x] Add a migration runner/version table with explicit dependency ordering and record the verified production baseline.
- [ ] Verify a clean database can start and a legacy database can migrate without data loss.

## Phase 2 — security and correctness

- [ ] Approve and implement the role/permission matrix.
- [ ] Add the approved `super_admin` role and safely migrate verified existing admin accounts to `super_admin`.
- [ ] Give normal admins the approved operational rights while keeping user creation and society creation super-admin-only.
- [ ] Restrict RM routes to the RM dashboard and enforce only AVAILABLE-to-HOLD plus hold-expiry extension in the backend, not only in the UI.
- [ ] Replace the single `users.society_id` RM assignment with an approved many-to-many RM society-grant model managed only by super admin.
- [ ] Audit every endpoint for tenant isolation and object-level authorization.
- [ ] Replace per-process auth throttling with shared/persistent limiting or approve current risk.
- [ ] Add refresh-token rotation/revocation and CSRF strategy as approved.
- [ ] Preserve valid login state across browser refresh/reopen and implement the approved long-lived-session policy after idle/absolute limits are decided.
- [ ] Enforce document MIME/type/size limits, safe response headers, and upload scanning policy.
- [ ] Validate monetary values, milestone totals, dates, PAN/phone/email, and allowed state transitions.
- [ ] Make floor status and active sale transitions transactional and fully audited.
- [ ] Define deletion behavior and foreign-key policies for societies, users, customers, brokers, sales, and files.

## Phase 3 — repair incomplete product paths

- [ ] Replace or remove the broken `/rms` frontend feature.
- [ ] Finish or remove placeholder settings functionality.
- [ ] Verify admin sale detail and floor-log pages in a real build/runtime.
- [ ] Add consistent protected-route and role guards to every frontend route.
- [ ] Add user password management/recovery if approved.
- [ ] Reconcile customer-vs-sale document semantics.
- [ ] Add loading, empty, error, retry, and unauthorized states throughout.
- [ ] Replace technical-first Audit Log rows and filters with plain-language business actions, keeping request metadata in an optional technical-details view.
- [ ] Route admin/super-admin login and society selection to the plot dashboard; keep Admin Panel behind an explicit navigation action.
- [ ] Remove create/edit/delete controls from society selection and add Society Manager inside Admin Panel.
- [ ] Enforce super-admin-only society creation in the backend and UI.
- [ ] After approval, add admin/super-admin milestone and transaction-history summaries to plot hover and a complete-history side panel to plot detail.
- [ ] After documentation approval and privacy decisions, add broker email plus optional broker/customer Aadhaar and optional broker PAN with privacy controls, normalization, validation, migrations, and synchronized API/model/schema/UI changes.
- [ ] After documentation approval, inventory every price/monetary display and input and apply Indian number grouping without changing numeric storage, calculations, sorting, filtering, or exports; also apply approved phone/Aadhaar spacing and email/PAN/Aadhaar validation.
- [ ] After metric-definition approval, add society-scoped broker-performance charts covering sales, customer behavior, payment flow, and sold-property stages/statuses.
- [ ] After documentation approval, give admin and super admin HOLD forms the same existing-broker search, no-match create-new-broker, and green Done confirmation flow as RM.
- [ ] After import policy approval, add Import/Export to Brokers, Societies, Customers, and Sales with synthetic downloadable templates, validated preview, confirmation, result summary, and error report.
- [ ] After export policy approval, add scoped Audit Log export and verify filters, date range, row limits, and sensitive-data handling.
- [ ] After naming approval, rename the **Society Manager** navigation/page label to **Societies** without changing authorization.
- [ ] After approval, preserve the current database row-lock HOLD protection and add conflict refresh/message UX plus a concurrent integration test proving exactly one winner.
- [ ] After approval, make the Notes editor fill its section and replace ambiguous broker-selection confirmation with an accessible green Done action below the search field.
- [x] Require an approved payment structure in every sale-creation flow and allocate financial milestones from the sale value with token included in ATS.
- [x] Separate plot-level broker assignment from Brokers master editing, protect customers shared across properties, and support fresh/replacement primary customers plus password-confirmed conversion of the former primary to co-applicant.
- [x] Replace ambiguous blank sensitive fields with explicit PAN/Aadhaar Add/Edit actions, `N/A` for missing values, and password-confirmed save/reveal behavior.
- [x] Lock broker assignment on plot details, deep-link to its highlighted Brokers master record, separate customer replacement from move-to-co-applicant, and support password-confirmed co-applicant promotion to primary.

## Phase 4 — testing

- [ ] Implement the suites in `docs/TESTING.md`.
- [ ] Seed deterministic test fixtures without real personal data.
- [ ] Test clean install, migration, backup, and restore.
- [ ] Run accessibility, responsive, performance, and browser checks.
- [ ] Complete owner acceptance testing on staging.

## Phase 5 — release readiness

- [ ] Configure staging and production secrets outside Git.
- [ ] Add health checks, structured logs, error monitoring, metrics, and alerts.
- [ ] Confirm TLS, cookie, CORS, trusted-host, proxy-IP, backup, and retention settings.
- [ ] Prepare deployment, rollback, and incident runbooks.
- [ ] Record approved release in `CHANGELOG.md`.

## Blocking questions before development

1. Define the technical scheduler/worker and transactional locking approach that will return expired HOLDs to AVAILABLE exactly once while retaining history.
2. Is there existing staging/production data that must be preserved, and which deployed database schema is the migration baseline?
3. What deployment topology is approved (domains, Railway or another host, API path, and S3-compatible storage), and who controls its credentials/backups?
4. What are the remaining approved sale/payment rules: valid post-HOLD state transitions, milestone allocation, cancellation/refund behavior, and who can mark a unit SOLD?
5. Define the admin-only financial workflow for sale value, token/payment amounts, commissions, receipts, refunds, and milestone transactions after an RM places the HOLD.
6. Define whether an archived empty society may later be restored and who may restore it.
7. Define which approved property-history events appear in the compact hover summary, their order/pagination/export, and whether RM can see either history view.
8. Define PAN/Aadhaar uniqueness, verification, masking, encryption, access, consent, and retention for optional broker/customer identity data.
9. Approve the exact phone/country-code grouping, canonical storage formats, and inline validation error copy. Price/monetary Indian comma grouping is approved.
10. Define broker-performance formulas, chart types, attribution rules, reporting period, filters, and treatment of cancelled and direct sales across the approved sales, customer-behavior, payment-flow, and property-stage categories.
11. For a losing concurrent HOLD attempt, decide whether entered form data remains available and whether the winning RM's identity may be shown.
12. Define import/export formats, per-section columns, row/file limits, duplicate matching and update rules, transaction/partial-success behavior, filter behavior, and sensitive-data masking/inclusion.
