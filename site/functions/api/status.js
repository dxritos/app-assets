// POST /api/status { mac, key, screen, playing: { k, t, s, pos, dur } } — "sinal de vida" da TV (a cada ~1 min).
import { db, json, fail, readJson, now, deviceAuth } from '../../src/lib.js';

const clip = (v, n) => String(v ?? '').slice(0, n);

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const a = await deviceAuth(env, request, body.mac, String(body.key ?? ''));
  if (a.error) return a.error;
  const p = body.playing && typeof body.playing === 'object' ? body.playing : null;
  const data = {
    screen: clip(body.screen, 30),
    version: clip(body.version, 20),
    playing: p && p.t ? { k: clip(p.k, 10), t: clip(p.t, 120), s: clip(p.s, 120), pos: Number(p.pos) || 0, dur: Number(p.dur) || 0, paused: !!p.paused } : null,
  };
  const d = await db(env);
  await d.prepare('INSERT INTO device_status (mac, at, data) VALUES (?, ?, ?) ON CONFLICT(mac) DO UPDATE SET at = excluded.at, data = excluded.data')
    .bind(a.mac, now(), JSON.stringify(data)).run();
  await d.prepare('UPDATE devices SET last_seen = ? WHERE mac = ? AND last_seen < ?').bind(now(), a.mac, now() - 120).run();
  return json({ ok: true });
}
