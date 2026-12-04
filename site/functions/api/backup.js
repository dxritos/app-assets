// /api/backup — usado pela TV (ou celular): envia o backup e busca uma restauração pendente.
// POST { mac, key, data, model? }   GET ?mac=&key=  -> { restore: <dados> | null }
import { db, json, fail, readJson, now, deviceAuth, saveBackup, BACKUP_MAX, logEvent } from '../../src/lib.js';

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const a = await deviceAuth(env, request, body.mac, String(body.key ?? ''));
  if (a.error) return a.error;
  const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
  if (data.length > BACKUP_MAX) return fail('Backup grande demais.', 413);
  try { JSON.parse(data); } catch { return fail('Backup inválido.'); }
  await saveBackup(env, a.mac, data);
  const d = await db(env);
  await d.prepare('UPDATE devices SET last_seen = ? WHERE mac = ? AND last_seen < ?').bind(now(), a.mac, now() - 120).run();
  if (body.model) {
    await d.prepare(`INSERT INTO device_meta (mac, model) VALUES (?, ?) ON CONFLICT(mac) DO UPDATE SET model = excluded.model`)
      .bind(a.mac, String(body.model).slice(0, 80)).run();
  }
  return json({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const a = await deviceAuth(env, request, q.get('mac'), q.get('key') || '');
  if (a.error) return a.error;
  const d = await db(env);
  const r = await d.prepare('SELECT data FROM restores WHERE mac = ?').bind(a.mac).first();
  if (!r) return json({ restore: null });
  // entregue uma vez: a TV aplica e o pedido some
  await d.prepare('DELETE FROM restores WHERE mac = ?').bind(a.mac).run();
  await logEvent(env, request, 'backup', 'Restauração aplicada no aparelho', a.mac, 'aparelho');
  return json({ restore: JSON.parse(r.data) });
}
