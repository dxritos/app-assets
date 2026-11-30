// Utilitários compartilhados pelas Functions (Cloudflare Pages + D1).
export const MAX_PLAYLISTS = 20;
const SESSION_TTL = 60 * 60 * 24 * 30;
const COOKIE = 'playtv_s';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS devices (mac TEXT PRIMARY KEY, key_hash TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS playlists (id INTEGER PRIMARY KEY AUTOINCREMENT, mac TEXT NOT NULL REFERENCES devices(mac) ON DELETE CASCADE, name TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('m3u','xtream')), url TEXT NOT NULL DEFAULT '', dns TEXT NOT NULL DEFAULT '', username TEXT NOT NULL DEFAULT '', password TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_playlists_mac ON playlists(mac)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, mac TEXT NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_attempts_ip ON attempts(ip)`,
];
let schemaReady = false;

export async function db(env) {
  if (!env.DB) throw new Error('Binding D1 "DB" não configurado.');
  if (!schemaReady) {
    await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
    schemaReady = true;
  }
  return env.DB;
}

export const now = () => Math.floor(Date.now() / 1000);

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}
export const fail = (msg, status = 400) => json({ error: msg }, status);

export async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return fail('Content-Type inválido.', 415);
  try {
    const d = await request.json();
    return d && typeof d === 'object' ? d : {};
  } catch {
    return {};
  }
}

export function normalizeMac(s) {
  const hex = String(s ?? '').replace(/[^0-9a-f]/gi, '').toUpperCase();
  return hex.length === 12 ? hex.match(/../g).join(':') : null;
}
export const validKey = (k) => /^\d{6}$/.test(String(k ?? ''));
export function normalizeUrl(u, stripSlash) {
  u = String(u ?? '').trim();
  if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u;
  return stripSlash ? u.replace(/\/+$/, '') : u;
}
export function isUrl(u) {
  try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; } catch { return false; }
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hashKey(env, mac, key) {
  const data = new TextEncoder().encode(`${mac}:${key}:${env.KEY_PEPPER || ''}`);
  return hex(await crypto.subtle.digest('SHA-256', data));
}

export const clientIp = (request) => request.headers.get('CF-Connecting-IP') || '0.0.0.0';

export async function tooManyAttempts(env, request) {
  const d = await db(env);
  await d.prepare('DELETE FROM attempts WHERE at < ?').bind(now() - 900).run();
  const r = await d.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip = ?').bind(clientIp(request)).first();
  return (r?.n ?? 0) >= 10;
}
export async function recordAttempt(env, request) {
  await (await db(env)).prepare('INSERT INTO attempts (ip, at) VALUES (?, ?)').bind(clientIp(request), now()).run();
}

// ---------- Sessão (cookie HttpOnly + tabela sessions) ----------
function readCookie(request, name) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : null;
}
export async function createSession(env, mac) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const d = await db(env);
  await d.prepare('DELETE FROM sessions WHERE expires < ?').bind(now()).run();
  await d.prepare('INSERT INTO sessions (token, mac, expires) VALUES (?, ?, ?)').bind(token, mac, now() + SESSION_TTL).run();
  return `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_TTL}; HttpOnly; Secure; SameSite=Lax`;
}
export async function destroySession(env, request) {
  const t = readCookie(request, COOKIE);
  if (t) await (await db(env)).prepare('DELETE FROM sessions WHERE token = ?').bind(t).run();
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}
export async function sessionMac(env, request) {
  const t = readCookie(request, COOKIE);
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  const r = await (await db(env))
    .prepare('SELECT s.mac FROM sessions s JOIN devices d ON d.mac = s.mac WHERE s.token = ? AND s.expires > ?')
    .bind(t, now()).first();
  return r?.mac ?? null;
}

export async function listPlaylists(env, mac) {
  const { results } = await (await db(env)).prepare('SELECT * FROM playlists WHERE mac = ? ORDER BY id').bind(mac).all();
  return results.map((r) => ({
    id: r.id, name: r.name, type: r.type, url: r.url, dns: r.dns, user: r.username, pass: r.password, updatedAt: r.updated_at,
  }));
}
