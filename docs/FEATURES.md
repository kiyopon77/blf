# Features

## Unified floor details and editing

- Floor details use section-level inline editing instead of a separate full-page edit form.
- Floor/value, broker, customer/KYC, co-applicant, payment, document, status, and note changes stay on the same page and refresh after saving.
- Edit controls follow existing backend permissions: structural, broker, sale and document administration remains admin-only, while society-scoped RM operations remain available where authorized.

## Inventory sheet row tools

- Existing plots can receive additional floors with one click from the row-level **Floor** action. It immediately creates the next sequential floor (`highest floor + 1`) as Available without opening a drawer.
- **Duplicate Row** immediately creates a structural copy below the source row with a unique uppercase name such as `PLOT-COPY` or `PLOT-COPY-2`. Sale and customer records are not copied; the generated plot name remains editable in the sheet.
- Plot and floor delete controls require confirmation. A floor with sale history, or a plot containing any floor with sale history, cannot be deleted.
- Plot codes and one-letter plot types are normalized to uppercase by both the interface and API.
- Floor activity is available from the unit details drawer in a collapsible history section; the user remains on the Inventory Sheet.

Legend: **Implemented** means code exists; it does not mean tested or production-ready. **Partial** means a usable path exists with known gaps. **TBD** means unapproved or unverified.

| Area | Status | Current behavior / gap |
|---|---|---|
| Login and session refresh | Partial | Current behavior can lose the session on refresh. Approved target restores the session across refresh/reopen for up to 30 days, with forced termination on logout, deactivation, credential/security change, permission removal, compromise, or expiry; sensitive actions require password confirmation valid for 15 minutes. |
| Login throttling | Partial | Per-process in-memory throttling; not shared across workers/instances and reset on restart. |
| Roles | Partial | Approved target has `super_admin`, `admin`, and `rm`. Super admin manages users, RM society grants, and society create/edit/archive. Admin owns complete post-HOLD sale and financial work. RM can only create HOLD and extend expiry. |
| Society selection | Partial | Approved target makes the selection page selection-only. Society create/edit/archive moves to super-admin Society Manager; deletion is prohibited. Archive is allowed only for a society with no dependent records. RM sees only societies granted by super admin. |
| Society tenant isolation | Partial | Many read/write APIs enforce society access, but admin-only and RM mutation rules are inconsistent and require a full audit. |
| Dashboard summary | Implemented | The admin landing page shows society-scoped plot/unit totals, status distribution, availability mix, booked value, customer/broker counts, plot-type distribution, and recent sales. The operational dashboard retains its searchable plot matrix. |
| Plot/floor matrix | Implemented | Displays unit status, active sale, broker, and last status change. Admin and RM have separate presentation components. |
| Transaction history UX | Approved target | Admin and super admin plot/floor hover shows milestones plus a concise property-history summary. Plot detail exposes a Transaction History button opening a side panel showing every property-related change, old/new value, actor, and timestamp. Pagination/export and RM visibility remain TBD. |
| Plot management | Implemented | Admin create/update/delete, PLC metadata, square-yard/square-foot conversion, uppercase plot-code normalization, and spreadsheet-style inline editing. Plot code is globally unique, not society-scoped. Approval **TBD**. |
| Inventory Sheet | Implemented | Admin inventory grid loads real plots/floors and supports frozen columns, sorting/filtering, keyboard editing, multi-selection, guarded undo/redo, whole-row structural copy/paste, guided sale-linked status changes, add-plot flow, detail drawer, and full-data `.xlsx` preview/import/export. Import is create-only and non-transactional. |
| Floor management | Implemented | RM, admin, and super admin may place an AVAILABLE unit on HOLD with customer name, broker or Direct Sale, and expiry, and may extend the expiry. An expired HOLD automatically returns to AVAILABLE while retaining history. Only admin/super admin handle later sale and other status work. |
| Floor status audit | Partial | Logs changes made through the status endpoint. Sale-driven status changes do not appear to create logs. |
| Floor notes | Partial | Notes stored in S3-compatible storage and keyed by plot/floor. No versioning or explicit size limits. |
| User management | Partial | Admin create/list/update users. No password change/reset, delete, invitation, or recovery flow. |
| RM management | Broken/legacy | Admin UI/service calls `/rms`, but no backend `/rms` router exists. RMs are now users with role `rm`. |
| Broker management | Implemented | Admin CRUD; broker belongs to society and assigned user. Address exists in SQL bootstrap but not current ORM/API. Proposed broker fields add email when absent plus optional Aadhaar and PAN, with validation and privacy requirements still TBD. |
| Broker performance | Approved target | Society-scoped Brokers page provides multiple charts for sales, customer behavior, payment flow, and stages/statuses of properties sold through each broker. Exact formulas, visualization types, filters, and direct/cancelled-sale treatment remain TBD. |
| Customer management | Implemented | Current API permits authenticated create/update. Approved target gives RM no customer-management rights; RM supplies only the customer name during HOLD, and admin/super admin manages the full customer record afterward. |
| Co-applicants | Implemented | Society-scoped create/list/read/update/delete for authenticated users. |
| Sales | Implemented | Creates HOLD sale on available floor, creates six milestone rows, and maintains active sale pointer/status. |
| Sale history | Partial | Multiple sales per floor are supported by migration; UI and active/history semantics need testing. |
| Sale status | Implemented | Admin can set HOLD/SOLD/CANCELLED/INVESTOR_UNIT; cancellation releases the floor. |
| Milestone payments | Partial | Six fixed milestones, amount/due date/ratio/status updates, automatic DONE when paid reaches total. Validation rules are incomplete. |
| Documents | Partial | Admin upload/delete; authenticated download/list; S3-compatible storage. No enforced file type/size limits or filename sanitization policy is evident. |
| Profile | Implemented | Current user details are shown. |
| Settings | Placeholder | Page contains only a heading. |
| Admin sale detail | Present | Route and components exist; readiness requires build and runtime verification. |
| Responsive UI | Partial | Responsive classes exist; accessibility and device testing are absent. |
| Input/display formatting | Approved target | All prices and monetary values use Indian digit grouping. Phone and Aadhaar use readable spacing; email, PAN, Aadhaar, and applicable text fields receive inline validation. Canonical storage, exact phone pattern, accessibility, and error copy still require definition. |
| Search/filter/export/reporting | Partial | Dashboard filters and Inventory Sheet search/status/type filters plus filtered `.xlsx` export exist. Broader reporting requirements are **TBD**. |
| Admin data import/export | Approved target | Brokers, Societies, Customers, and Sales pages provide Import and Export buttons. Each import supplies a downloadable sample/template. Audit Logs provide Export. Authorization, tenant scoping, formats, matching/update rules, limits, sensitive data, and error-report behavior remain TBD. |
| Notifications/audit/compliance | Partial | Admin and super admin may access centralized audit logs. The approved target must present human-readable business actions first and hide request methods, paths, response codes, IP, and device data under optional technical details. Retention/compliance requirements are **TBD**. |
