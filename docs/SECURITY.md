# Security

## Existing controls

- Passwords hashed with bcrypt through Passlib.
- Signed access and refresh JWTs with token-type checks and expiry.
- Refresh cookie is HTTP-only and configurable as Secure/SameSite.
- Backend checks active user on access-token requests.
- Society-level object access helpers are used by many endpoints.
- CORS allowlist, optional trusted hosts, HSTS, frame denial, no-sniff, referrer, and permissions headers.
- Backend and frontend containers use non-root users.
- Basic login/refresh throttling exists.

These controls have not been penetration-tested.

## Critical/high risks

1. `.env` files are tracked by Git. Whether values are live is not disclosed here. Treat them as potentially compromised until checked, rotated, and history-remediated. Action approval: **TBD**.
2. Permission policy is inconsistent. Several high-impact mutations are available to any authenticated society user.
3. Auth throttling is process-local while Uvicorn runs multiple workers; it is bypassable across workers/instances and resets on restart.
4. Refresh tokens have no server-side revocation/rotation store; logout only removes the browser cookie.
5. Uploaded files lack enforced size/type allowlists, malware scanning, quotas, and explicit safe filename/header handling.
6. Personal/KYC data and documents lack an approved retention/access/audit policy.

## Additional risks/gaps

- CSRF posture for cookie-based refresh/logout needs review; approved strategy is **TBD**.
- CORS includes a hardcoded Railway origin; production origins are **TBD**.
- Trusted hosts are disabled and forwarded-IP trust is disabled; correct proxy settings are **TBD**.
- HSTS and Secure/SameSite defaults may break plain-HTTP local usage unless environment-overridden.
- No password strength, reset, MFA, breach checking, or credential rotation policy.
- Central audit logging now records login success/failure and API activity without request bodies, passwords, tokens, PAN values, or uploaded document contents. Retention, tamper resistance, privileged export, and alerting policy are **TBD**.
- No documented encryption, bucket policy, database network rules, secret manager, or backup encryption.
- Database/pgAdmin ports and default-looking local credentials require environment review.
- API documentation exposure policy in production is **TBD**.

## Required security acceptance

- Approved role/permission matrix and endpoint authorization tests.
- Secret rotation/removal plan and sanitized examples.
- Production cookie/CORS/proxy/TLS configuration.
- Upload validation/scanning and private-bucket policy.
- Data classification, retention, deletion, backup, and incident-response policies.
- Dependency and container vulnerability scanning.
- Security review before production release.
