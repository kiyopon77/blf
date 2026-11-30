# Changelog

- Fixed customer updates for legacy 10-digit phone values by normalizing them to the approved country-code and five-digit grouping, and surfaced API validation details instead of a generic save error.

- Locked plot-level broker assignment and changed Broker Edit to open the highlighted Brokers master record in a new tab.
- Split customer replacement and move-to-co-applicant into distinct actions, and added password-confirmed promotion of a co-applicant to primary while retaining the former primary as co-applicant.

- Separated sale-specific broker assignment from shared broker master editing.
- Protected customer records shared across properties and added existing/fresh customer replacement with an optional password-confirmed move of the former primary to co-applicant.
- Replaced blank PAN/Aadhaar edit fields with explicit Add/Edit and Save controls, password confirmation, masked display, and `N/A` when missing.
- Required payment-structure selection in every sale-creation flow and automatically allocated ATS, Superstructure, and Registry amounts from the selected structure.

- Fixed production customer creation and sale creation by aligning the customer KYC model with PostgreSQL's `kyc_status` enum.
- Improved plot details with password-confirmed PAN/Aadhaar editing, N/A for missing identity fields, masked-last-four Aadhaar display, View/Hide identity controls, sequential milestone states, and milestone placement directly after Floor & Value.
- Made dashboard hover history compact with only the latest two entries, added current/done/upcoming milestone context, and added indicators for HOLDs without sales and SOLD units missing a sale value.
- Refined dashboard hover milestones into a single scrollable row of equal-sized cards, emphasizing the current pending stage while keeping completed stages green and future stages quietly grey.

- Added Railway production configuration, direct `/api` compatibility, liveness/readiness endpoints, pinned backend dependencies, fail-closed migration execution, environment templates, and production health tests.
- Verified and backed up the Railway production database, applied the approved schema migrations in dependency order, recorded migration history, and made future migration ordering explicit.
- Removed obsolete backend startup writes to the mounted `/data` root and configured production CORS/trusted hosts for the Railway frontend and backend domains.
- Fixed Inventory Sheet loading after HOLD-expiry removal, normalized legacy blank customer/broker emails, and made the Performance Dashboard render its summary without waiting for every secondary dataset.

- Reduced frontend API traffic with shared GET request deduplication, safe short-lived response caching, mutation invalidation, single-flight token refresh, lazy broker reports/sale options, and delayed plot-hover detail loading.

- Split Brokers into Broker List and Performance & Reports views, replacing the target-like progress display with factual comparison graphs and report totals.

- Improved the shared admin Add/Create button contrast and fixed its missing border styling across all pages using the component.
- Replaced full-sale broker/customer dropdowns with searchable fields that show distinguishing contact details and permit creating another record even when the same name already exists.

- Reworked the property payment plan into sale-value-based presets, with token included in ATS and non-financial Property ID/Possession stages; notes now use local development storage so they work without object-storage setup.
- Limited password confirmation to user/security management, society management, sale cancellation, and sensitive exports.

## 2026-11-28

- Added note-required HOLD release to AVAILABLE for the originating RM and for admin/super admin, while blocking other RMs and retaining release history.
- Added one-or-many society grants for Admin users and enforced those grants in backend society scoping.
- Removed the initial society-selection step for Admin and Super Admin; Plot Dashboard and Inventory Sheet now provide an in-page society selector.
- Replaced inline RM HOLD entry with a Mark Hold button and popup, defaulting to Broker with separate Broker and Direct Sale choices.
- Added broker type-ahead selection and in-flow registration of a new broker with phone, company name, company email, and Pending KYC.
- Moved admin and super-admin lightweight HOLD entry from the plot dashboard to the individual plot page.
- Allowed admin and super admin to create and extend the same lightweight HOLD as RM, using customer name, broker or Direct Sale, and expiry without requiring a financial sale first.
- Added the lightweight HOLD form to the admin plot dashboard while retaining full sale management as a separate later workflow.

All notable approved changes should be recorded here. The project has no confirmed release tags or production releases; semantic versioning policy is **TBD**.

## Unreleased

### 2026-11-29 approved UX and data-management work

- Added admin/super-admin property hover milestones and a plot-detail Transaction History side panel combining status, HOLD, sale, payment, and related audit activity with actor and timestamp details.
- Preserved database row locking for concurrent HOLD creation and added a clear conflict refresh/message when another RM wins the HOLD first.
- Expanded the Notes editor to fill its section and added an explicit green Done step for broker selection.
- Added the same existing-broker search and no-match broker creation path to the shared HOLD flow used by RM, admin, and super admin.
- Added optional broker/customer Aadhaar and optional broker PAN, field-format validation, encrypted-at-rest storage, deterministic duplicate hashes, masked normal responses, and password-confirmed reveal endpoints/UI.
- Added society-scoped broker performance cards for sales value/count, customer behavior, payment flow, milestones, and property stages.
- Added reusable Excel sample, preview/import, and password-confirmed export controls to Brokers, Customers, Sales, and Societies; added password-confirmed Audit Log export.
- Renamed Society Manager to Societies in the admin navigation and page.
- Added the sensitive-identity schema migration and legacy customer-PAN encryption utility.

### Fixed

- Synchronized square-yard and square-foot values everywhere either field is edited or imported (`1 sq yd = 9 sq ft`), and removed the duplicate read-only area row while Floor & Value is in edit mode.
- Newly created floors now appear immediately in the admin plot/floor table without requiring a page refresh.
- Floor creation no longer returns an error after the database insert when optional note storage is unavailable.

### Changed

- Added `super_admin`, migrated existing admin accounts to that role, limited user/society/grant management to super admins, and kept normal admins responsible for post-HOLD sales and financial operations.
- Added multi-society RM grants managed by super admin. RM access is limited to the RM dashboard and granted societies.
- Replaced unrestricted RM status changes with a dedicated non-financial HOLD workflow requiring customer name, broker or Direct Sale, and expiry; RM may only extend expiry.
- Expired HOLDs now return inventory to AVAILABLE automatically while preserving HOLD history.
- Changed society management to super-admin-only create/edit/archive, prohibited deletion, and block archive when dependent operational records exist.
- Changed sessions to a 30-day lifetime across refresh/reopen and added 15-minute password confirmation for sensitive operations.
- Changed society selection to selection-only and routed admin/super-admin users to the plot dashboard rather than Admin Panel.
- Reworked Audit Logs into plain-language activity history with technical request metadata hidden under an optional details section.

- Added an admin-only centralized Audit Logs page covering login attempts and API activity, with filters for date, user, role, society, action, entity, method, outcome, status, IP address, and free-text search.
- Added a shared unsaved-changes guard for inline floor editors, offering Save and continue, Ignore changes, or Keep editing when switching sections or navigating away, plus native refresh/tab-close protection.
- Consolidated floor viewing and editing into one page with inline Save/Cancel controls for status, floor/value, broker, customer/KYC, co-applicants, payments, documents, and notes. The former edit URL now redirects to the unified details page.
- Improved the main dashboard with compact summary cards, searchable block/status controls, clearer matrix grid lines, and a bolder sticky plot-name column.
- Replaced the admin Plots & Floors screen with the editable Inventory Sheet, including frozen columns, filters, keyboard navigation, multi-cell status actions, guarded undo/redo, detail and add-plot drawers, and `.xlsx` preview/import/export.
- Direct floor-status edits now reject sale-dependent or destructive transitions that must go through the sale workflow.
- Improved the Inventory Sheet toolbar with separated right-aligned actions and clearer bordered controls.
- Added whole-row copy/paste as a safe new-plot workflow; structural fields and floor count are copied while sale/customer records are intentionally not duplicated.
- Added guided status changes that collect required customer, broker, sale value, token, and hold-expiry inputs and execute the existing sale workflow.
- Extended Excel import/export with per-floor customer PAN/name, broker phone, sale value, token amounts, hold expiry, roof-rights, and notes fields.
- Simplified row operations to a single Duplicate Row action, highlighted the complete selected row, added a right-click floor-status menu, and corrected the requested import/export icon direction.
- Added an admin statistics landing dashboard with inventory, availability, booked-value, customer/broker, plot-type, and recent-sales views; selecting a society now opens this page first for admins.
- Normalized plot codes to uppercase across API create/update, inline editing, Add Plot, duplicate-row creation, and Excel import.
- Aligned Inventory Sheet and exported Excel status colours with the dashboard cards: white Available, green Sold, yellow Hold, grey Cancelled, and blue Investor Unit.
- Changed the per-row Floor action to immediately create the next floor (`highest floor + 1`) without opening a drawer.
- Kept floor activity inside the unit details drawer as a collapsible history section instead of navigating to a separate logs page.
- Duplicate Row now creates a collision-safe copy immediately below the source, using names such as `C16-COPY` and `C16-COPY-2`, without opening a drawer.
- Added plot and floor deletion controls with confirmations; inventory containing sale history is protected from deletion.
- Enforced uppercase plot types in create, update, inline editing, duplication, and inventory display.

### Documentation

- Confirmed the current product scope as independent sellable floors only; multiple flats per floor are deferred until required by demand.
- Added repository working agreement in `AGENTS.md`.
- Added project context, features, user flows, task plan, decisions, design system, architecture, database, API, security, testing, and known-issues documentation.
- Recorded current implementation as observed rather than approved behavior.
- Marked unresolved requirements and decisions as `TBD`.

### Implementation

- Added `2026-11-28_roles_holds_society_archive.sql`, including the role migration, RM society grants, society archive state, dedicated HOLD history, and nullable broker support for direct sales; applied it to the isolated local development database.
- Added backend permission/session unit tests and synchronized ORM models, API schemas, bootstrap SQL, frontend types, navigation, and management screens.

- Added a database-only development Compose configuration on port `5434`.
- Added PowerShell launchers for FastAPI reload on port `8000` and Next.js hot reload on port `3002`.
- Added a combined local development launcher and ignored local development logs.
- Local backend launcher normalizes the configured PostgreSQL driver to the installed `psycopg2` driver.
- Installed local frontend and backend dependencies for development testing; generated dependency environments remain ignored by Git.
- Seeded only the new isolated local development database with the repository's sample test data and verified the documented admin login.
- Added plot PLC, floor hold-expiry, and floor roof-rights metadata through `2026-11-24_inventory_sheet_metadata.sql`; synchronized the bootstrap schema, ORM models, API schemas, and frontend types.
- Added ExcelJS for client-side `.xlsx` import/export.
# 2026-11-28 - Session and society-selection fixes

- Removed HOLD expiry, expiry extension, and automatic expiration; active HOLDs now remain until sale completion or cancellation.
- Fixed browser refresh logout in local HTTP development while preserving secure refresh cookies for HTTPS deployments.
- Replaced full-screen society selection with a centered in-page prompt that keeps dashboard navigation and the Admin Panel sidebar visible.
- Added the same multi-society selection and switching flow to the RM dashboard.
- Redirected the legacy society-selection route to the correct plot dashboard.
- Replaced the corrupted RM status-history arrow with readable `old status to new status` text.
