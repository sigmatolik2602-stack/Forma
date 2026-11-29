CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, expires TEXT NOT NULL,
    suspended INTEGER NOT NULL DEFAULT 0, sequence INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, time DOUBLE PRECISION NOT NULL);
CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id), full_name TEXT NOT NULL,
    group_name TEXT NOT NULL, email TEXT NOT NULL, category TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS people_org ON people(org);
CREATE TABLE IF NOT EXISTS imports (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    payload TEXT NOT NULL, expires DOUBLE PRECISION NOT NULL, result INTEGER
);
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    title TEXT NOT NULL, category TEXT NOT NULL, language TEXT NOT NULL, mode TEXT NOT NULL,
    body TEXT NOT NULL, person_id TEXT REFERENCES people(id), created TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'draft',
    number TEXT, issued TEXT, token TEXT UNIQUE, rendered TEXT, recipient TEXT, issuer TEXT,
    UNIQUE(org,number)
);
CREATE INDEX IF NOT EXISTS documents_org ON documents(org);
CREATE TABLE IF NOT EXISTS revisions (
    document_id TEXT NOT NULL REFERENCES documents(id), version INTEGER NOT NULL,
    snapshot TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(document_id,version)
);
CREATE TABLE IF NOT EXISTS batches (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    payload TEXT NOT NULL, status TEXT NOT NULL,
    created DOUBLE PRECISION NOT NULL, creator TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS batch_items (
    batch_id TEXT NOT NULL REFERENCES batches(id), item INTEGER NOT NULL, status TEXT NOT NULL,
    document_id TEXT REFERENCES documents(id), error TEXT, PRIMARY KEY(batch_id,item)
);
CREATE INDEX IF NOT EXISTS batch_queue ON batches(status,created);
CREATE INDEX IF NOT EXISTS batch_pending ON batch_items(batch_id,status,item);
CREATE TABLE IF NOT EXISTS ai_plans (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    creator TEXT NOT NULL REFERENCES users(id), payload TEXT NOT NULL, expires DOUBLE PRECISION NOT NULL,
    document_id TEXT REFERENCES documents(id)
);
CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    payload TEXT NOT NULL, created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS templates_org ON templates(org);
CREATE TABLE IF NOT EXISTS platform_admins (
    user_id TEXT PRIMARY KEY REFERENCES users(id), secret TEXT NOT NULL, last_counter INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_proofs (
    session TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE, expires DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_attempts (
    user_id TEXT NOT NULL REFERENCES users(id), time DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_audit (
    id TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id),
    org TEXT NOT NULL REFERENCES organizations(id), operation TEXT NOT NULL, reason TEXT NOT NULL,
    previous_expires TEXT NOT NULL, previous_suspended INTEGER NOT NULL,
    expires TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS automation_rules (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    owner TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, group_name TEXT NOT NULL,
    payload TEXT NOT NULL, enabled INTEGER NOT NULL, tested INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS automation_org ON automation_rules(org,enabled);
CREATE TABLE IF NOT EXISTS automation_runs (
    rule_id TEXT NOT NULL REFERENCES automation_rules(id), person_id TEXT NOT NULL REFERENCES people(id),
    document_id TEXT NOT NULL REFERENCES documents(id), created TEXT NOT NULL,
    PRIMARY KEY(rule_id,person_id)
);
CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id), status TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payment_events (
    id TEXT PRIMARY KEY, transaction_id TEXT NOT NULL REFERENCES payment_transactions(id),
    digest TEXT NOT NULL, action TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_codes (
    hash TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id), expires DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_links (
    chat_id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS telegram_updates (id BIGINT PRIMARY KEY, created DOUBLE PRECISION NOT NULL);
CREATE TABLE IF NOT EXISTS canvas_assets (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    data BYTEA NOT NULL, created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS canvas_assets_org ON canvas_assets(org);
CREATE TABLE IF NOT EXISTS template_favorites (
    user_id TEXT NOT NULL REFERENCES users(id), template_id TEXT NOT NULL,
    created TEXT NOT NULL, PRIMARY KEY(user_id,template_id)
);
CREATE TABLE IF NOT EXISTS organization_preferences (
    org TEXT PRIMARY KEY REFERENCES organizations(id),
    profile TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS organization_audit (
    id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
    actor TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, target TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS template_revisions (
    template_id TEXT NOT NULL REFERENCES templates(id),
    version INTEGER NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL,
    created TEXT NOT NULL, author TEXT REFERENCES users(id),
    PRIMARY KEY(template_id,version)
);
CREATE TABLE IF NOT EXISTS gemini_settings (
    org TEXT PRIMARY KEY REFERENCES organizations(id), token TEXT NOT NULL, model TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS nvidia_settings (
    org TEXT PRIMARY KEY REFERENCES organizations(id), token TEXT NOT NULL, model TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS openrouter_settings (
    org TEXT PRIMARY KEY REFERENCES organizations(id), token TEXT NOT NULL, model TEXT NOT NULL
);
