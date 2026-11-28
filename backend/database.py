import sqlite3
from contextlib import contextmanager
from datetime import datetime

import psycopg
from psycopg import ClientCursor


class Record(tuple):
    def __new__(cls, keys, values):
        record = super().__new__(cls, values)
        record.columns = keys
        return record

    def keys(self):
        return self.columns

    def __getitem__(self, key):
        return super().__getitem__(self.columns.index(key) if isinstance(key, str) else key)


def record_factory(cursor):
    keys = tuple(column.name for column in cursor.description or ())
    return lambda values: Record(keys, values)


class Postgres:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, query, parameters=()):
        return self.connection.execute(query.replace("?", "%s"), parameters)

    def executemany(self, query, parameters):
        with self.connection.cursor() as cursor:
            cursor.executemany(query.replace("?", "%s"), parameters)


def epoch(value):
    return datetime.fromisoformat(value).timestamp() if value else None


@contextmanager
def connect(path, url, write):
    if url:
        with psycopg.connect(url, cursor_factory=ClientCursor, row_factory=record_factory, connect_timeout=8) as native:
            connection = Postgres(native)
            if write:
                # Match the single-writer contract used by SQLite and the job state machine.
                connection.execute("SELECT pg_advisory_xact_lock(419393703846)")
            yield connection
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=15)
    connection.row_factory = sqlite3.Row
    connection.create_function("FORMA_FOLD", 1, str.casefold, deterministic=True)
    connection.create_function("FORMA_EPOCH", 1, epoch, deterministic=True)
    connection.execute("PRAGMA foreign_keys=ON")
    try:
        if write:
            connection.execute("BEGIN IMMEDIATE")
        with connection:
            yield connection
    finally:
        connection.close()


def migrate(connection, schema, postgres):
    if postgres:
        connection.execute(schema)
        connection.execute("""
            CREATE OR REPLACE FUNCTION forma_epoch(value text) RETURNS double precision
            LANGUAGE SQL STABLE STRICT AS 'SELECT extract(epoch FROM value::timestamptz)::double precision';
            CREATE OR REPLACE FUNCTION instr(haystack text, needle text) RETURNS integer
            LANGUAGE SQL IMMUTABLE STRICT AS 'SELECT position(needle IN haystack)';
            CREATE OR REPLACE FUNCTION forma_fold(value text) RETURNS text
            LANGUAGE SQL IMMUTABLE STRICT AS 'SELECT lower(value)';
            ALTER TABLE documents ADD COLUMN IF NOT EXISTS layout TEXT;
            ALTER TABLE documents ADD COLUMN IF NOT EXISTS rendered_layout TEXT;
            ALTER TABLE people ADD COLUMN IF NOT EXISTS created TEXT;
            ALTER TABLE documents ADD COLUMN IF NOT EXISTS formatted INTEGER NOT NULL DEFAULT 0;
            ALTER TABLE organizations ADD COLUMN IF NOT EXISTS lifecycle TEXT NOT NULL DEFAULT 'standard';
            ALTER TABLE organizations ADD COLUMN IF NOT EXISTS grace_until TEXT;
            ALTER TABLE canvas_assets ADD COLUMN IF NOT EXISTS object_key TEXT;
            ALTER TABLE canvas_assets ADD COLUMN IF NOT EXISTS object_bytes INTEGER;
            ALTER TABLE templates ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
            ALTER TABLE templates ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft';
        """)
    else:
        # executescript implicitly commits, so table creation is independent of the locked upgrades.
        connection.executescript(schema)


def migrate_sqlite_columns(connection):
    for table, columns in (("documents", {"layout": "TEXT", "rendered_layout": "TEXT", "formatted": "INTEGER NOT NULL DEFAULT 0"}), ("people", {"created": "TEXT"}),
                           ("organizations", {"lifecycle": "TEXT NOT NULL DEFAULT 'standard'", "grace_until": "TEXT"}),
                           ("canvas_assets", {"object_key": "TEXT", "object_bytes": "INTEGER"}),
                           ("templates", {"version": "INTEGER NOT NULL DEFAULT 1", "status": "TEXT NOT NULL DEFAULT 'draft'"})):
        existing = {row[1] for row in connection.execute(f"PRAGMA table_info({table})")}
        for column, declaration in columns.items():
            if column not in existing:
                connection.execute(f"ALTER TABLE {table} ADD COLUMN {column} {declaration}")
    connection.execute("PRAGMA user_version=7")
