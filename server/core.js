import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const id = randomUUID;
export const token = () => randomBytes(32).toString('base64url');
export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const now = () => new Date().toISOString();
export const epoch = () => Date.now() / 1000;
export const clean = (value, max = 250) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export const fold = (value) => String(value ?? '').toLocaleLowerCase();
export const passwordHash = (password, salt) => scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex');
export function same(a, b) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
}
export function fail(status, code) {
  throw Object.assign(new Error(code), { status, code });
}
export const billing = () => /^(1|true)$/i.test(process.env.FORMA_BILLING_ENABLED ?? '');
export function license(org) {
  if (org.lifecycle === 'archived') return 'archived';
  if (org.suspended) return 'suspended';
  if (!billing()) return 'free';
  if (Date.parse(org.expires) > Date.now()) return org.lifecycle === 'trial' ? 'trial' : 'active';
  return Date.parse(org.grace_until) > Date.now() ? 'grace' : 'expired';
}
export const writable = (org) => ['free', 'active', 'trial', 'grace'].includes(license(org));
export const rights = {
  owner: ['edit', 'issue', 'manage'], admin: ['edit', 'issue', 'manage'],
  editor: ['edit'], approver: ['issue'], viewer: [],
};
export const page = (query) => [Math.min(100, Math.max(1, Number.parseInt(query.limit) || 50)), Math.max(0, Number.parseInt(query.offset) || 0)];
export const escapedHtml = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const native = new DatabaseSync(path);
  native.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  native.function('FORMA_FOLD', { deterministic: true }, fold);
  native.exec(readFileSync(join(root,'server/schema.sql'), 'utf8'));
  const columns = {
    documents:{content_json:'TEXT',layout:'TEXT',rendered_layout:'TEXT',rich:'TEXT',rendered_rich:'TEXT',formatted:'INTEGER NOT NULL DEFAULT 0'},
    revisions:{author_id:'TEXT',reason:'TEXT'},
    people:{created:'TEXT'}, organizations:{lifecycle:"TEXT NOT NULL DEFAULT 'standard'",grace_until:'TEXT'},
    canvas_assets:{object_key:'TEXT',object_bytes:'INTEGER'},
    templates:{version:'INTEGER NOT NULL DEFAULT 1',status:"TEXT NOT NULL DEFAULT 'draft'"},
  };
  for (const [table, fields] of Object.entries(columns)) {
    const existing = new Set(native.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name));
    for (const [name, type] of Object.entries(fields)) {
      if (!existing.has(name)) native.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
    }
  }
  const store = {
    path,
    get: (sql, ...params) => native.prepare(sql).get(...params),
    all: (sql, ...params) => native.prepare(sql).all(...params),
    run: (sql, ...params) => native.prepare(sql).run(...params),
    close: () => native.close(),
    tx(action) {
      native.exec('BEGIN IMMEDIATE');
      try {
        const output = action();
        native.exec('COMMIT');
        return output;
      } catch (error) {
        native.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return store;
}

export function member(store, request, action) {
  const value = request.cookies.forma_session;
  if (!value) fail(401, 'login_required');
  const user = store.get(`SELECT u.id,u.org,u.email,u.role,o.name,o.expires,o.suspended,o.lifecycle,o.grace_until
    FROM sessions s JOIN users u ON s.user_id=u.id JOIN organizations o ON o.id=u.org
    WHERE s.token=? AND s.expires>?`, hash(value), epoch());
  if (!user) fail(401,'login_required');
  if (action && !rights[user.role]?.includes(action)) fail(403,'permission_denied');
  if (action && !writable(user)) fail(403,'license_inactive');
  return user;
}

export function scoped(store, table, key, org) {
  const result = store.get(`SELECT * FROM ${table} WHERE id=? AND org=?`, key, org);
  if (!result) fail(404,'not_found');
  return result;
}

export function profile(store, user) {
  const row = store.get('SELECT profile FROM organization_preferences WHERE org=?', user.org);
  return { director:'', address:'', contacts:'', number_prefix:'', logo:null, ...JSON.parse(row?.profile ?? '{}'), name:user.name };
}

export function createUser(store, org, email, password, role) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 12 || password.length > 256) fail(422,'invalid_account');
  if (store.get('SELECT id FROM users WHERE email=?', email)) fail(409,'user_already_exists');
  const user = { id:id(), org, email, role };
  const salt = randomBytes(16).toString('hex');
  store.run('INSERT INTO users VALUES(?,?,?,?,?,?)',user.id,org,email,salt,passwordHash(password,salt),role);
  return user;
}

export function session(store, res, req, user) {
  const key = token();
  store.run('DELETE FROM sessions WHERE expires<=?',epoch());
  store.run('INSERT INTO sessions VALUES(?,?,?)',hash(key),user.id,epoch()+43200);
  res.cookie('forma_session',key,{httpOnly:true,sameSite:'lax',secure:req.secure || /^https:/.test(process.env.FORMA_PUBLIC_URL ?? ''),maxAge:43200000});
}

export function masterFile(store) {
  const supplied = process.env.FORMA_GEMINI_MASTER_KEY;
  if (supplied) return Buffer.from(supplied,'base64url');
  const path = process.env.FORMA_GEMINI_KEY_FILE || join(dirname(store.path),'gemini-master.key');
  try { return Buffer.from(readFileSync(path,'utf8'),'base64url'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    try { writeFileSync(path,randomBytes(32).toString('base64url'),{mode:0o600,flag:'wx'}); }
    catch (failure) { if (failure.code !== 'EEXIST') throw failure; }
    return Buffer.from(readFileSync(path,'utf8'),'base64url');
  }
}
