import argparse
import getpass
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from backend.main import db, initialize, new_id, password_hash


def main():
    parser = argparse.ArgumentParser(description="Forma maintenance commands for trusted operators")
    sub = parser.add_subparsers(dest="command", required=True)
    enrollment = sub.add_parser("enroll-admin")
    enrollment.add_argument("email")
    create = sub.add_parser("create-organization")
    create.add_argument("name")
    create.add_argument("email")
    create.add_argument("expires")
    license_parser = sub.add_parser("license")
    license_parser.add_argument("organization")
    license_parser.add_argument("--expires")
    flag = license_parser.add_mutually_exclusive_group()
    flag.add_argument("--suspend", action="store_true")
    flag.add_argument("--resume", action="store_true")
    backup = sub.add_parser("backup")
    backup.add_argument("destination", type=Path)
    args = parser.parse_args()
    initialize()
    if args.command == "enroll-admin":
        from backend.admin import enroll
        with db(True) as connection:
            seed = enroll(connection, args.email)
        print(seed)
        return
    if args.command == "backup":
        if os.getenv("FORMA_DATABASE_URL"):
            parser.error("Use pg_dump for PostgreSQL backups")
        with args.destination.open("xb"):
            pass
        try:
            with db() as source:
                target = sqlite3.connect(args.destination)
                try:
                    source.backup(target)
                    if target.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                        raise RuntimeError("Backup integrity check failed")
                finally:
                    target.close()
        except Exception:
            args.destination.unlink()
            raise
        return
    expires = None
    if args.expires:
        expires = datetime.fromisoformat(args.expires)
        if not expires.tzinfo:
            parser.error("Use an ISO timestamp with timezone offset")
        expires = expires.astimezone(timezone.utc).isoformat()
    if args.command == "create-organization":
        password = getpass.getpass("Owner password: ")
        if len(password) < 12:
            parser.error("Use at least 12 characters")
        org = new_id()
        salt = secrets.token_hex(16)
        with db(True) as c:
            c.execute("INSERT INTO organizations(id,name,expires) VALUES(?,?,?)", (org, args.name, expires))
            c.execute("INSERT INTO users VALUES(?,?,?,?,?,?)",
                      (new_id(), org, args.email.strip().lower(), salt, password_hash(password, salt), "owner"))
        print(org)
    else:
        suspended = 1 if args.suspend else (0 if args.resume else None)
        with db(True) as c:
            result = c.execute("UPDATE organizations SET expires=coalesce(?,expires),suspended=coalesce(?,suspended) WHERE id=?",
                               (expires, suspended, args.organization))
            if result.rowcount != 1:
                parser.error("Unknown organization")


if __name__ == "__main__":
    main()
