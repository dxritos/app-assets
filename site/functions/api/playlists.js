// /api/playlists — CRUD das listas do dispositivo logado.
import { db, json, fail, readJson, normalizeUrl, isUrl, now, sessionMac, listPlaylists, MAX_PLAYLISTS, logEvent } from '../../src/lib.js';

function validate(d) {
  const name = String(d.name ?? '').trim();
  if (!name || name.length > 60) return { error: 'Dê um nome à lista (até 60 caracteres).' };
  if (d.type === 'm3u') {
    const url = normalizeUrl(d.url, false);
    if (!isUrl(url)) return { error: 'URL da lista inválida.' };
    return { v: [name, 'm3u', url, '', '', ''] };
  }
  if (d.type === 'xtream') {
    const dns = normalizeUrl(d.dns, true);
    const user = String(d.user ?? '').trim();
    const pass = String(d.pass ?? '').trim();
    if (!isUrl(dns)) return { error: 'DNS inválido. Ex.: http://servidor.com:8080' };
    if (!user || !pass) return { error: 'Informe usuário e senha.' };
    return { v: [name, 'xtream', '', dns, user, pass] };
  }
  return { error: 'Tipo de lista inválido.' };
}

export async function onRequest({ request, env }) {
  const mac = await sessionMac(env, request);
  if (!mac) return fail('Sessão expirada. Entre novamente.', 401);
  const d = await db(env);
  const m = request.method;

  if (m === 'GET') return json({ playlists: await listPlaylists(env, mac) });

  if (m === 'DELETE') {
    const id = Number(new URL(request.url).searchParams.get('id')) || 0;
    const r = await d.prepare('DELETE FROM playlists WHERE id = ? AND mac = ?').bind(id, mac).run();
    if (!r.meta.changes) return fail('Lista não encontrada.', 404);
    await logEvent(env, request, 'lista', `Removeu a lista #${id} pelo site`, mac, 'site');
    return json({ playlists: await listPlaylists(env, mac) });
  }

  if (m === 'POST' || m === 'PUT') {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const { v, error } = validate(body);
    if (error) return fail(error);
    if (m === 'POST') {
      const c = await d.prepare('SELECT COUNT(*) AS n FROM playlists WHERE mac = ?').bind(mac).first();
      if (c.n >= MAX_PLAYLISTS) return fail(`Limite de ${MAX_PLAYLISTS} listas atingido.`);
      await d.prepare('INSERT INTO playlists (mac, name, type, url, dns, username, password, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(mac, ...v, now(), now()).run();
      await logEvent(env, request, 'lista', `Adicionou a lista "${v[0]}" pelo site`, mac, 'site');
      return json({ playlists: await listPlaylists(env, mac) }, 201);
    }
    const r = await d.prepare('UPDATE playlists SET name=?, type=?, url=?, dns=?, username=?, password=?, updated_at=? WHERE id=? AND mac=?')
      .bind(...v, now(), Number(body.id) || 0, mac).run();
    if (!r.meta.changes) return fail('Lista não encontrada.', 404);
    await logEvent(env, request, 'lista', `Editou a lista "${v[0]}" pelo site`, mac, 'site');
    return json({ playlists: await listPlaylists(env, mac) });
  }

  return fail('Método não permitido.', 405);
}
