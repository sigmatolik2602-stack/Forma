"""Copy a stopped SQLite deployment to a freshly initialized PostgreSQL database."""

import argparse
import os
import sqlite3
from pathlib import Path

from backend import database, main

TABLES = (
    "organizations", "users", "sessions", "login_attempts", "people", "imports",
    "documents", "revisions", "batches", "batch_items", "ai_plans", "templates",
    "platform_admins", "admin_proofs", "admin_attempts", "admin_audit",
    "automation_rules", "automation_runs", "payment_transactions", "payment_events",
    "telegram_codes", "telegram_links", "telegram_updates", "canvas_assets", "template_favorites", "organization_preferences", "organization_audit", "template_revisions", "gemini_settings", "nvidia_settings",
)


def copy(source, url):
    schema = (main.ROOT / "backend/schema.sql").read_text()
    with sqlite3.connect(source.as_uri() + "?mode=ro", uri=True) as old:
        old.execute("BEGIN")
        with database.connect(source, url, True) as target:
            database.migrate(target, schema, True)
            for table in TABLES:
                if target.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone():
                    raise ValueError("Target database must be empty")
            totals = {}
            for table in TABLES:
                if not old.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone():
                    continue
                rows = old.execute(f"SELECT * FROM {table}")
                columns = [column[0] for column in rows.description]
                if not set(columns).issubset({row[0] for row in target.execute("""
                    SELECT column_name FROM information_schema.columns
                    WHERE table_schema=current_schema() AND table_name=?
                """, (table,))}):
                    raise ValueError(f"Unexpected source schema for {table}")
                names = ", ".join(f'"{column}"' for column in columns)
                markers = ", ".join("?" for _ in columns)
                count = 0
                while chunk := rows.fetchmany(50):
                    target.executemany(f"INSERT INTO {table} ({names}) VALUES ({markers})", chunk)
                    count += len(chunk)
                totals[table] = count
            return totals


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    url = os.getenv("FORMA_DATABASE_URL")
    if not url:
        parser.error("Set FORMA_DATABASE_URL")
    for table, count in copy(args.source.resolve(strict=True), url).items():
        print(f"{table}: {count}")


if __name__ == "__main__":
    run()
