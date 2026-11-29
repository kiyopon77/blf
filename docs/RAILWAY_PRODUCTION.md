# Railway production deployment

Deploy this monorepo as three Railway services: PostgreSQL, Backend, and Frontend.

## Backend

- Root directory: `/backend`
- Config file: `/backend/railway.toml`
- Public domain: enabled
- Health check: `/health/ready`
- `DATABASE_URL`: reference the Railway PostgreSQL service's private `DATABASE_URL`
- `SECRET_KEY`: a new cryptographically random value of at least 32 bytes
- `CORS_ALLOW_ORIGINS`: `https://${{Frontend.RAILWAY_PUBLIC_DOMAIN}}`
- `TRUSTED_HOSTS`: `${{Backend.RAILWAY_PUBLIC_DOMAIN}},healthcheck.railway.app`
- `WEB_CONCURRENCY`: `1` until authentication throttling is moved to shared storage
- Configure the Railway Bucket variables listed in `backend/.env.example`

The pre-deploy command runs `python scripts/migrate.py`. A fresh database is initialized automatically. An existing database without `schema_migrations` intentionally fails closed: back it up, verify it matches the repository schema, set `MIGRATION_BASELINE_EXISTING=1` for exactly one deployment, then remove that variable.

## Frontend

- Root directory: `/frontend`
- Config file: `/frontend/railway.toml`
- Public domain: enabled
- Build variable: `NEXT_PUBLIC_API_URL=https://${{Backend.RAILWAY_PUBLIC_DOMAIN}}`

`NEXT_PUBLIC_API_URL` is compiled into the browser bundle, so changing it requires a frontend rebuild.

## Required owner checks

1. Remove tracked `.env` files from Git history and rotate every value they ever contained. Do not merely delete them in the latest commit.
2. Enable Railway PostgreSQL backups and perform a restore test before production traffic.
3. Keep one backend replica while rate limiting is process-local.
4. Verify login, society isolation, HOLD concurrency, sale creation, payments, imports/exports, documents, password confirmation, and logout in staging.
5. Configure continuous external monitoring for `/health/ready`; Railway's deployment health check is not continuous monitoring.
6. Promote the exact tested commit to production—do not rebuild from an uncommitted working tree.
