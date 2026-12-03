// /api/auth — login do site com MAC + senha do dispositivo.
import { db, json, fail, readJson, normalizeMac, validKey, hashKey, tooManyAttempts, recordAttempt, createSession, destroySession, sessionMac, logEvent } from '../../src/lib.js';

async function lastSeen(env, mac) {
  const r = await (await db(env)).prepare('SELECT last_seen FROM devices WHERE mac = ?').bind(mac).first();
  return r?.last_seen ?? 0;
}

export async function onRequestGet({ request, env }) {
  const mac = await sessionMac(env, request);
  if (!mac) return fail('Sessão expirada. Entre novamente.', 401);
  return json({ mac, lastSeen: await lastSeen(env, mac) });
}

export async function onRequestDelete({ request, env }) {
  return json({ ok: true }, 200, { 'set-cookie': await destroySession(env, request) });
}

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  if (body instanceof Response) return body;
  if (await tooManyAttempts(env, request)) return fail('Muitas tentativas. Aguarde alguns minutos.', 429);

  const mac = normalizeMac(body.mac);
  const key = String(body.key ?? '');
  if (!mac) return fail('Endereço MAC inválido.');
  if (!validKey(key)) return fail('A senha do dispositivo tem 6 dígitos.');

  const row = await (await db(env)).prepare('SELECT key_hash FROM devices WHERE mac = ?').bind(mac).first();
  if (!row || row.key_hash !== (await hashKey(env, mac, key))) {
    await recordAttempt(env, request);
    await logEvent(env, request, 'acesso', row ? 'Senha do aparelho errada no site' : 'Tentou entrar no site com MAC desconhecido', mac, 'site');
    if (!row) return fail('Dispositivo não encontrado. Abra o NexoTV na TV e confira o MAC.', 404);
    return fail('Senha do dispositivo incorreta.', 401);
  }
  const cookie = await createSession(env, mac);
  await logEvent(env, request, 'acesso', 'Entrou no site para gerenciar as listas', mac, 'site');
  return json({ mac, lastSeen: await lastSeen(env, mac) }, 200, { 'set-cookie': cookie });
}
