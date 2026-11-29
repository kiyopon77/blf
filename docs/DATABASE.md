# Database

## Engine and lifecycle

PostgreSQL 15 is configured. `dbms/db/init.sql` initializes a new Docker volume; migrations are standalone SQL files and are not automatically applied. The deployed schema and migration history are **TBD**.

## Core entities

| Table | Purpose | Key relationships |
|---|---|---|
| `society` | Tenant/project container | has users, plots, brokers, customers |
| `users` | Admin/RM identities | optional `society_id` |
| `plots` | Society inventory grouping; optional PLC text | has floors |
| `floors` | Sellable inventory units; optional hold expiry and roof-rights text | belongs to plot; optional active sale |
| `floor_status_logs` | Floor status audit entries | floor and changed-by user |
| `brokers` | Channel partners | society and assigned user |
| `customers` | Buyers/KYC records | society; has co-applicants and sales |
| `coapplicant` | Additional applicant | belongs to customer |
| `sales` | Floor transaction/history | floor, broker, customer |
| `payments` | Six milestone records per sale | belongs to sale |
| `documents` | Object metadata | belongs to sale; entity enum labels CUSTOMER/SALE |

Views: `broker_performance` and `global_inventory_master`. Their use and correctness are unverified.

## Enumerations

- `user_role`: `admin`, `rm`
- inventory status: `AVAILABLE`, `HOLD`, `SOLD`, `CANCELLED`, `INVESTOR_UNIT`
- sale status: `HOLD`, `SOLD`, `CANCELLED`, `INVESTOR_UNIT`
- milestones: `TOKEN`, `ATS`, `SUPERSTRUCTURE`, `PROPERTY_ID`, `REGISTRY`, `POSSESSION`
- milestone ratios: `30:10:60`, `30:70`, `40:60`
- milestone status: `PENDING`, `DONE`
- KYC status: `PENDING`, `DONE`
- document entity: `CUSTOMER`, `SALE`

## Known schema inconsistencies

- Bootstrap SQL includes `brokers.address`; ORM/schema do not.
- README describes older plot length/breadth and commission-percent fields; code uses areas and commission amount.
- Documents are always linked to non-null `sale_id`, even with `CUSTOMER` entity.
- Plot code, customer PAN, broker phone, co-applicant PAN, and user email are globally unique; intended tenant scope is **TBD**.
- ORM enum definitions are not uniformly implemented across models.
- `sales.floor_id` uniqueness was removed by migration to support history; applied state is unverified.
- `floor_value` was added by migration; applied state is unverified.
- Inventory Sheet metadata is added by `2026-11-24_inventory_sheet_metadata.sql`; application to shared/staging/production environments is **TBD**.
- Central activity history is stored in `audit_logs`, introduced by `2026-11-26_audit_logs.sql`. Retention, archival, and deletion policy are **TBD**.
- Deletion cascades/restrictions are incomplete and may cause runtime integrity errors or orphaned object files.

## Data rules needing approval

- Required vs optional customer, broker, plot, floor, and society fields: **TBD**.
- Currency and rounding rules: **TBD**.
- Sale/payment invariants and overpayment rules: **TBD**.
- Status-transition state machine: **TBD**.
- Personal-data retention and anonymization: **TBD**.
- Timezone policy: timestamps are mostly naive PostgreSQL `TIMESTAMP`; approved standard is **TBD**.

## Migration policy proposed for approval

- Adopt a versioned migration tool (for example Alembic): **TBD**.
- Snapshot and compare the live schema before generating a baseline.
- Back up and restore-test before destructive migrations.
- Never rely on editing `init.sql` to upgrade an existing database.
- Add constraints/indexes only after checking existing data.
