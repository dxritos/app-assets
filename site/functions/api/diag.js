// POST /api/diag { mac, key, events: [{ at, k, m }] } — erros enviados pela TV (sem usuário/senha das listas).
import { db, json, fail, readJson, now, deviceAuth } from '../../src/lib.js';

const KEEP = 150;

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const a = await deviceAuth(env, request, body.mac, String(body.key ?? ''));
  if (a.error) return a.error;
  const evs = Array.isArray(body.events) ? body.events.slice(-30) : [];
  if (!evs.length) return json({ ok: true });
  const d = await db(env);
  const t = now();
  await d.batch(evs.map((e) => {
    let at = Number(e.at) || t;
    if (at > t + 300 || at < t - 7 * 86400) at = t;
    return d.prepare('INSERT INTO diag (mac, at, kind, msg) VALUES (?, ?, ?, ?)')
      .bind(a.mac, at, String(e.k || 'erro').slice(0, 20), String(e.m || '').slice(0, 300));
  }));
  await d.prepare('DELETE FROM diag WHERE mac = ? AND id NOT IN (SELECT id FROM diag WHERE mac = ? ORDER BY id DESC LIMIT ?)').bind(a.mac, a.mac, KEEP).run();
  return json({ ok: true });
}
