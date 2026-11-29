# API

## Conventions

- Framework: FastAPI; declared API root path `/api`.
- Authentication: `Authorization: Bearer <access_token>` except login, refresh, logout, and API root.
- Refresh token: HTTP-only cookie.
- Content: JSON except multipart uploads and streamed downloads.
- Error shape generally uses FastAPI `{ "detail": ... }`.
- Pagination, sorting, versioning, idempotency keys, and a formal error contract are absent; requirements are **TBD**.

## Endpoint inventory

| Resource | Endpoints | Current access |
|---|---|---|
| Auth | `POST /auth/login`, `/refresh`, `/logout`; `GET /auth/me`, `/user/{id}`, `/users`; `POST /auth/users`; `PUT /auth/users/{id}` | Login/refresh/logout public; current/self authenticated; user list/create/update admin |
| Societies | `GET /societies`, `GET /societies/{id}`, `POST`, `PUT`, `DELETE` | Reads scoped; mutations admin |
| Dashboard | `GET /dashboard`, `GET /dashboard/{society_id}` | Authenticated and society-scoped |
| Plots | `GET /plots`, `/plots/matrix`, `/plots/{id}`, `/plots/{id}/floors`; `POST`, `PUT`, `DELETE` | Reads scoped; mutations admin |
| Floors | `GET /floors`, `/{id}`, `/{id}/notes`, `/{id}/logs`; `POST`, `PUT /{id}`, `DELETE`; `PUT /{id}/status`, `PUT /{id}/notes` | Reads scoped; create/edit/delete admin; status/notes authenticated scoped |
| Brokers | list/read plus `POST`, `PUT`, `DELETE` | Reads scoped; mutations admin |
| Customers | list/read, `POST`, `PUT`, `PATCH /{id}/pan`, `DELETE` | Create/update authenticated scoped; PAN/delete admin |
| Co-applicants | create/list/read/update/delete | Authenticated scoped |
| Sales | list, floor-code-info, detail, payments, create, update, status, delete | Reads/create scoped; update/status/delete admin |
| Payments | `PUT /payments/{id}` | Authenticated scoped |
| Documents | upload, list by sale/entity, download, delete | Upload/delete admin; list/download scoped |
| Audit logs | `GET /audit-logs` with search, action, entity, role, society, outcome, HTTP status, user, method, IP, date, limit, and offset filters | Admin only |

The current access column describes code, not approved policy. Approval is **TBD**.

## Important request behavior

- `POST /sales` requires an AVAILABLE floor and same-society broker/customer, creates six milestones, then marks floor HOLD with active sale.
- `PUT /sales/{id}/status` synchronizes active floor status; CANCELLED releases it.
- `PUT /payments/{id}` marks DONE when paid amount reaches total amount; zero-valued totals fall through to manual status behavior.
- `POST /documents/upload` accepts `label`, `entity`, `sale_id`, and `file`.
- `GET/PUT /floors/{id}/notes` reads/writes a text object in the bucket and stores its key on the floor.
- Plot create/update/response contracts include optional `plc`; floor update/response contracts include optional `hold_expires_at` and `roof_rights_info`.
- `PUT /floors/{id}/status` rejects SOLD/INVESTOR UNIT states that do not match the active sale, HOLD without an active sale, and AVAILABLE while an active sale exists.

## Contract gaps

- README and `DOCUMENTS_FRONTEND.md` are outdated and describe non-current fields/routes.
- Frontend legacy RM services call missing `/rms` endpoints.
- Input limits and cross-field validation are incomplete.
- No OpenAPI snapshot/contract test is checked in.
- No stable API version prefix is used.
- Admin global reads can be unscoped; intended behavior is **TBD**.
- Response filtering of personal data by role is **TBD**.
