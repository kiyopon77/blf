# User Flows

## View and edit a floor

1. Open a floor from the plot matrix.
2. Review all floor, sale, broker, customer, payment, document, co-applicant, and note information on the same page.
3. Select **Edit** in the required section, change its fields, and use **Save** or **Cancel** within that section.
4. The saved section refreshes in place without navigating to a separate edit page. Admin-only edit controls remain hidden from RM users.
5. If a section has unsaved changes, switching sections or leaving through an in-app link prompts the user to save, ignore, or keep editing. Refresh, tab close, and browser navigation also trigger leave protection.

## Add a floor to an existing plot

1. Open **Inventory Sheet** and locate the plot row.
2. Select **Floor** in the Actions column.
3. The next sequential floor is created immediately as Available and appears after the sheet refreshes its data.

## Duplicate a plot row

1. Select **Duplicate** on a row, or select the row number and use **Duplicate Row** in the toolbar.
2. The copy is created immediately below the source with a unique name (`PLOT-COPY`, then `PLOT-COPY-2`, and so on).
3. Rename the generated plot number inline if required. Structural data and floors are copied, while sale and customer records remain attached only to the original plot.

## Delete unused inventory

1. To delete a floor, open its **View** drawer and select **Delete Floor**.
2. To delete a plot and all its unused floors, select the red trash icon in that plot's Actions column.
3. Confirm the warning. The API blocks deletion when the floor—or any floor within the plot—has sale history.

## Review floor activity

1. Open a floor's **View** drawer.
2. Expand **Activity history** to see status transitions, the responsible user, and the date/time without leaving the sheet.

## Proposed transaction-history review

1. An admin or super admin hovers a plot/floor cell in the plot dashboard.
2. The hover card shows the current transaction milestones and a concise transaction-history summary without requiring navigation.
3. On the plot detail page, the user selects **Transaction History**.
4. A side panel opens over the current page and shows the complete chronological history; closing it returns the user to the unchanged plot page.

The complete history includes every property-related change: plot/floor structure, status and HOLD activity, sale, price, customer, broker, milestones and payments, documents, and notes. Each entry identifies what changed, old and new values, who changed it, and when. Sort direction, pagination, export, and RM visibility are **TBD**.

## Authentication

1. User opens `/` or `/login`.
2. Frontend attempts refresh-cookie authentication during startup.
3. User submits email and password if no valid session exists.
4. Backend returns an access token and sets a refresh cookie.
5. Admin and super admin select a society when required, then land on `/dashboard`; RM lands on `/rmdashboard` and may switch only among societies granted by super admin.
6. On API 401, Axios tries one refresh and retries the request.
7. Logout clears server cookie and client state.
8. Refreshing or reopening the application while the approved 30-day session is valid restores the user without returning to login.
9. Before a sensitive action, the application opens a password-confirmation page. Successful confirmation authorizes sensitive actions for 15 minutes in that session, then the user is returned to the intended action.

Refresh-token rotation, detailed compromise detection, failure/recovery UX, forgotten-password flow, and forced password change remain **TBD**.

## Admin society and dashboard flow

1. Admin or super admin selects a society on `/society`. This page contains selection only; it has no create, edit, or delete controls.
2. Selected society ID is kept in React state and browser local storage.
3. Continuing after society selection opens `/dashboard`, the operational plot dashboard for that society.
4. Clicking a floor opens `/plot/{plot-code}-{floor-no}`.
5. Admin can enter the edit flow at `/plot/edit/{plot-code}-{floor-no}`.
6. `/admin`, the stats/admin landing page, opens only when the admin explicitly chooses **Admin Panel** from navigation. Society selection must not open `/admin` automatically.
7. Society creation, editing, and archiving are available to super admin only. The proposed label is **Admin Panel → Societies**, replacing **Society Manager**; the rename remains **TBD** pending approval. Societies cannot be deleted.

Expected behavior when a stored society was deleted or when the user directly opens a protected route is **TBD**.

## RM dashboard flow

1. RM logs in and is assigned the society from their user record.
2. RM opens `/rmdashboard` and sees inventory only for societies granted by super admin. If multiple societies are granted, RM can switch between those societies.
3. **Current observed behavior:** RM access is presented through the RM dashboard and the current status control can expose all inventory states.
4. **Approved target behavior:** RM remains within the RM dashboard and may place an AVAILABLE unit on HOLD or extend that HOLD's expiry.
5. AVAILABLE release, SOLD, CANCELLED, and INVESTOR_UNIT are admin/super-admin actions.
6. The RM HOLD form contains only customer name, broker name or **Direct Sale**, and hold expiry. It is completed inside the RM dashboard.

### Proposed RM floor and sales workspace

The plot/floor page should be the RM's working page, not an unrestricted administration page.

An RM should be able to see, for currently selected granted society only:

- plot/floor identity, area, base value, and current status;
- active HOLD/sale summary and previous sale/status history;
- the customer name needed for the HOLD;
- all brokers in the assigned society and the broker assigned to the HOLD, if any;
- hold creation time, expiry time, and remaining time;
- non-financial HOLD status and expiry only.

Proposed RM actions are:

1. Open an AVAILABLE floor and start a **Hold request**.
2. Select or enter the customer name as provided by the approved HOLD interface. RM does not manage the customer record outside this flow.
3. The popup defaults to **Broker** and provides separate **Broker** and **Direct Sale** buttons. Under Broker, type to search all brokers in the assigned society and select a match. If no broker matches, enter the new broker's name, phone, company name, and company email; the broker is registered with Pending KYC. General broker editing remains unavailable to RM.
4. Enter the required hold expiry date. RM does not enter sale value, commission, token amount, payment, receipt, refund, notes, documents, or other sale/transaction data.
5. Review a confirmation summary and submit. The floor changes from AVAILABLE to HOLD immediately; no admin approval is required to activate it.
6. RM may extend the hold expiry.
7. Admin or super admin may also create or extend the same simple HOLD directly from the individual plot page, without first creating a financial sale. The admin plot dashboard does not show the HOLD action. They handle every action after HOLD, including customer/sale details, AVAILABLE release, SOLD, CANCELLED, INVESTOR_UNIT, documents, notes, and all financial work.

RMs must not change plot/floor structure, access a society not granted by super admin, manage customer/KYC/co-applicant records, edit broker records, add notes/documents, delete sale history, release HOLD to AVAILABLE, or change inventory to SOLD, CANCELLED, or INVESTOR_UNIT. RMs must not add or edit sale value, commission, token/payment amounts, milestone amounts, receipts, refunds, or any financial transaction.

### Concurrent HOLD attempt

1. Two RMs may open the same AVAILABLE floor before either submits.
2. On submission, the backend locks and rechecks that floor inside one database transaction.
3. The first valid transaction creates the single active HOLD and changes the floor to HOLD.
4. The second transaction waits for the lock, then fails with HTTP 409 after seeing the updated floor.
5. The losing RM sees a plain-language message such as **“This property was just placed on hold by another RM.”** The interface refreshes the floor and offers no automatic overwrite or retry that could replace the winning HOLD.

The losing RM's entered customer/broker data retention after the conflict and whether the winning RM's identity is displayed are **TBD**.

### HOLD requirements: current behavior and proposed minimum

Current implementation requires all of the following to create a HOLD sale:

- the floor is AVAILABLE and has no active sale;
- broker is selected and belongs to the same society;
- customer is selected and belongs to the same society;
- agreed total sale value is greater than zero.

The backend then creates the sale as HOLD, creates six empty milestone rows, marks the floor HOLD, and links the floor to that active sale. Commission and initial milestone data are optional. Hold expiry is stored on the floor model but is not part of the sale-create API contract. Broker and sale value are currently mandatory, so the current API does not yet support the approved RM workflow for direct sales or admin-only financial entry.

The approved RM HOLD form captures only:

- hold start date/time, system-generated;
- mandatory hold expiry date/time;
- customer name;
- any broker from the assigned society, or **Direct Sale** with no broker;

The HOLD becomes active immediately after submission by RM, admin, or super admin. Any of those roles may extend its expiry. When the expiry time passes, the property automatically returns to AVAILABLE and the expired HOLD remains visible in history. Admin or super admin completes all later customer, sale, document, status, and financial work.

## Society archive flow

1. Super admin opens **Admin Panel → Society Manager**.
2. Super admin selects **Archive** for a society.
3. The system checks for every dependent operational record, including inventory, users or RM grants, customers, brokers, HOLDs, sales, payments, documents, and notes.
4. If any dependent record exists, archiving is blocked and the interface explains in plain language which record categories must be resolved. Records are not deleted automatically.
5. Only an empty society with no dependent operational or access records can be archived. Audit logs are retained and do not block archive.
6. An archived society is removed from active society selection but remains stored. Society deletion is never offered.

## Inventory setup flow

1. Admin creates a society.
2. Admin creates plots with a code, area, and optional type.
3. Admin creates floors with number and optional base value.
4. Matrix displays the resulting inventory.

Required floor ranges, valid plot types, area validation, duplicate-code scope, and bulk creation/import are **TBD**.

### Inventory Sheet workflow

1. Admin selects a row number or uses the row copy icon to copy a plot's structural fields and floor count.
2. Paste Row opens a new-plot drawer; a new unique plot number is required and sale/customer history is not duplicated.
3. An admin or super admin may place an AVAILABLE floor on HOLD using only customer name, broker or Direct Sale, and hold expiry. This does not require sale value or payment information. SOLD and INVESTOR UNIT continue through the guided sale workflow.
4. Changing an active sale-backed unit to AVAILABLE cancels the active sale through the existing sale endpoint before releasing the floor.
5. Excel import can supply per-floor sale-linked data. Customers are matched by PAN or created when absent; brokers must already exist and are matched by phone.

Bulk application of one customer/sale value to multiple selected units is allowed only after an explicit warning. Whether this is an approved production business operation remains **TBD**.

## Broker/customer setup flow

1. Staff selects or creates a broker for the current society.
2. Staff selects or creates a customer.
3. Staff may add co-applicants to the customer.
4. KYC status can be updated.

KYC evidence, mandatory fields, PAN validation, duplicate rules, consent, and retention are **TBD**.

### Proposed broker details and performance

Broker creation captures email when it is not already present and offers optional Aadhaar and PAN fields. Customer creation also offers optional Aadhaar. Email, PAN, and Aadhaar show an inline format error before submission when invalid. Optional fields may be left blank without error. Normalized storage, duplicate detection, masking, authorization, consent, and retention are **TBD**.

The Brokers page shows broker-wise performance for the selected society through multiple charts covering sales performance, customer behavior, payment flow, and the stages/statuses of properties sold through the broker. Metric formulas, chart types, attribution, period/filter controls, and inclusion of cancelled or direct sales are **TBD**.

During HOLD creation, a broker result is selected from below the search field and confirmed using a prominent green **Done** button located below that field. The confirmed broker remains visibly selected and can be changed before the HOLD itself is submitted. RM, admin, and super admin use the same flow: search existing brokers; select a match; or, when no match exists, choose **Create new broker**, complete the broker fields, create it, and return to the HOLD form with that broker selected.

## Proposed input and value formatting

- Every price and monetary value uses Indian digit grouping, for example `12,34,567`.
- Phone input is visually grouped for readability; the exact requested pattern is **TBD** because “a gap after five digits” does not define the full grouping or country-code behavior.
- Aadhaar input is displayed in groups of four digits, for example `1234 5678 9012`.
- PAN is normalized to uppercase and checked against the approved PAN structure.
- Email is checked for a valid email structure.
- Formatting must not change the canonical stored value, numeric precision, searching, sorting, copying, pasting, or API validation.
- Invalid non-empty values show a field-specific inline error and block submission; optional blank values remain valid.

The complete field inventory, validation expressions, localization, error messages, and whether formatting occurs while typing, on blur, or only when displayed are **TBD**.

## Sale flow

1. Staff opens an AVAILABLE floor.
2. Staff chooses a same-society broker and customer.
3. Staff supplies agreed value, optional commission amount, and optional payment details.
4. Backend creates a HOLD sale and six milestone records, and sets the floor active sale.
5. Staff updates milestone totals, paid amounts, due dates, ratio, and status.
6. Admin changes sale status to SOLD, CANCELLED, HOLD, or INVESTOR_UNIT.
7. Cancellation releases the floor; historical sale remains unless explicitly deleted.

Approval rules, cancellation reasons, refund behavior, commission calculation, payment-plan math, and who may finalize a sale are **TBD**.

## Documents and notes flow

1. Admin uploads a document linked to a sale and entity label.
2. Authenticated users list/download documents subject to society access.
3. Admin may delete a document.
4. Authenticated users read/update the floor note stored in object storage.

Allowed document types/sizes, malware scanning, retention, versioning, and whether `CUSTOMER` documents should link directly to customers are **TBD**.

## Admin audit flow

1. Admin opens Audit Logs from the admin sidebar.
2. The default view describes activity in plain language, for example: **“Ravi placed Plot A-12 Floor 2 on hold for customer Neha”**, **“Admin changed the sale to Sold”**, or **“Login failed for rm@example.com.”**
3. Each row prioritizes who acted, what they changed, which business record was affected, when it happened, and whether it succeeded.
4. Admin filters activity using business terms such as user, role, society, activity, record type, result, and date.
5. Technical request information such as HTTP method, endpoint path, response code, IP address, and device details is hidden under an optional **Technical details** expansion for troubleshooting.
6. Results are paginated; audit-log viewing itself is excluded to avoid recursive log noise.
7. Admin or super admin selects **Export** to download the currently authorized audit records. Whether export follows active filters or requires an explicit date range is **TBD**.

Retention duration, export requirements, legal access controls, alerts, and immutable/off-site storage are **TBD**.

## Admin import and export flow

The **Brokers**, **Societies**, **Customers**, and **Sales** pages each show **Import** and **Export** actions to authorized users.

1. The user selects **Import** and first sees the expected columns, validation notes, and a **Download sample/template** action.
2. The sample contains synthetic example data only and no real customer, broker, society, sale, PAN, Aadhaar, phone, or email data.
3. The user uploads a completed file and sees a preview with valid rows, invalid rows, and field-level error messages before confirmation.
4. No rows are written until the user confirms the validated preview.
5. The completed import reports created, updated, skipped, and failed rows and provides a downloadable error report.
6. **Export** downloads only records the current role is authorized to view and respects society scope.

Approved file type, required columns, maximum rows/file size, create-versus-update behavior, duplicate matching keys, rollback/partial-success policy, active-filter behavior, and inclusion or masking of PAN/Aadhaar and other personal data are **TBD**. Society import remains super-admin-only because only super admin may create or modify societies.
