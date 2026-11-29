"""Print non-sensitive production schema metadata for migration planning."""
import json
import os
import psycopg

TABLES = ("users", "societies", "holds", "brokers", "customers", "floors", "sales", "audit_logs", "schema_migrations")

with psycopg.connect(os.environ["DATABASE_URL"]) as connection:
    with connection.cursor() as cursor:
        cursor.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name")
        tables = [row[0] for row in cursor.fetchall()]
        cursor.execute("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public' AND table_name = ANY(%s) ORDER BY table_name, column_name", (list(TABLES),))
        columns = cursor.fetchall()
print(json.dumps({"tables": tables, "columns": columns}, indent=2))
