"""Small transactional migration runner for Railway pre-deploy jobs."""
import hashlib
import os
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"


def checksum(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    database_url = os.environ["DATABASE_URL"]
    files = sorted(MIGRATIONS.glob("*.sql"))
    with psycopg.connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT to_regclass('public.schema_migrations')")
            had_migration_table = cursor.fetchone()[0] is not None
            cursor.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())")
            cursor.execute("SELECT to_regclass('public.users')")
            fresh = cursor.fetchone()[0] is None
            if fresh:
                init = MIGRATIONS / "0000_init.sql"
                cursor.execute(init.read_text(encoding="utf-8"))
                for path in files:
                    cursor.execute("INSERT INTO schema_migrations(name, checksum) VALUES (%s, %s) ON CONFLICT (name) DO NOTHING", (path.name, checksum(path)))
                print("Initialized fresh database and recorded migration baseline")
                return

            if not had_migration_table:
                if os.getenv("MIGRATION_BASELINE_EXISTING") != "1":
                    raise RuntimeError("Existing database has no migration history. Back it up, verify its schema, then run once with MIGRATION_BASELINE_EXISTING=1.")
                for path in files:
                    cursor.execute("INSERT INTO schema_migrations(name, checksum) VALUES (%s, %s) ON CONFLICT (name) DO NOTHING", (path.name, checksum(path)))
                print("Recorded explicitly approved existing-schema baseline")
                return

            cursor.execute("SELECT name, checksum FROM schema_migrations")
            applied = dict(cursor.fetchall())
            for path in files:
                if path.name == "0000_init.sql":
                    continue
                digest = checksum(path)
                if path.name in applied:
                    if applied[path.name] != digest:
                        raise RuntimeError(f"Applied migration was modified: {path.name}")
                    continue
                cursor.execute(path.read_text(encoding="utf-8"))
                cursor.execute("INSERT INTO schema_migrations(name, checksum) VALUES (%s, %s)", (path.name, digest))
                print(f"Applied {path.name}")


if __name__ == "__main__":
    main()
