// GET /api/device?mac=&key=  — usado pela TV: registra no 1º acesso e devolve as listas.
import { db, json, fail, normalizeMac, validKey, hashKey, now, tooManyAttempts, recordAttempt, listPlaylists } from '../../src/lib.js';

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const mac = normalizeMac(q.get('mac'));
  const key = q.get('key') || '';
  if (!mac || !validKey(key)) return fail('Parâmetros inválidos.');

  const d = await db(env);
  const h = await hashKey(env, mac, key);
  const row = await d.prepare('SELECT key_hash FROM devices WHERE mac = ?').bind(mac).first();

  if (!row) {
    await d.prepare('INSERT INTO devices (mac, key_hash, created_at, last_seen) VALUES (?, ?, ?, ?)').bind(mac, h, now(), now()).run();
  } else if (row.key_hash !== h) {
    if (await tooManyAttempts(env, request)) return fail('Muitas tentativas. Aguarde alguns minutos.', 429);
    await recordAttempt(env, request);
    return fail('Senha do dispositivo não confere.', 403);
  } else {
    await d.prepare('UPDATE devices SET last_seen = ? WHERE mac = ?').bind(now(), mac).run();
  }
  return json({ mac, playlists: await listPlaylists(env, mac) });
}
