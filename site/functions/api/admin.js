// /api/admin — painel do dono (login próprio). Lista aparelhos, backups, restauração e cópia de listas.
import {
  db, json, fail, readJson, now, normalizeMac, checkAdmin, adminUser, createAdminSession, destroyAdminSession, isAdmin,
  tooManyAttempts, recordAttempt, saveBackup, BACKUP_MAX,
} from '../../src/lib.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return fail('Entre com seu usuário.', 401);
  const q = new URL(request.url).searchParams;
  const action = q.get('action') || 'devices';
  const d = await db(env);

  if (action === 'me') return json({ user: adminUser(env) });

  if (action === 'devices') {
    const { results } = await d.prepare(`
      SELECT dv.mac, dv.created_at, dv.last_seen, COALESCE(m.label, '') AS label, COALESCE(m.kind, 'tv') AS kind, COALESCE(m.model, '') AS model,
        (SELECT COUNT(*) FROM playlists p WHERE p.mac = dv.mac) AS lists,
        (SELECT MAX(created_at) FROM backups b WHERE b.mac = dv.mac) AS last_backup,
        (SELECT COUNT(*) FROM backups b WHERE b.mac = dv.mac) AS backups,
        (SELECT COUNT(*) FROM restores r WHERE r.mac = dv.mac) AS pending
      FROM devices dv LEFT JOIN device_meta m ON m.mac = dv.mac ORDER BY dv.last_seen DESC`).all();
    return json({ devices: results });
  }

  const mac = normalizeMac(q.get('mac'));
  if (!mac) return fail('Aparelho inválido.');

  if (action === 'backups') {
    const { results } = await d.prepare('SELECT id, created_at, size FROM backups WHERE mac = ? ORDER BY id DESC').bind(mac).all();
    const { results: lists } = await d.prepare('SELECT id, name, type FROM playlists WHERE mac = ? ORDER BY id').bind(mac).all();
    return json({ backups: results, lists });
  }

  if (action === 'download') {
    const id = Number(q.get('id')) || 0;
    const r = id
      ? await d.prepare('SELECT id, created_at, data FROM backups WHERE mac = ? AND id = ?').bind(mac, id).first()
      : await d.prepare('SELECT id, created_at, data FROM backups WHERE mac = ? ORDER BY id DESC LIMIT 1').bind(mac).first();
    if (!r) return fail('Nenhum backup deste aparelho ainda.', 404);
    const file = JSON.stringify({ nexotv: 1, mac, created_at: r.created_at, lists: await listsFor(d, mac), data: JSON.parse(r.data) }, null, 1);
    const name = `nexotv-${mac.replace(/:/g, '')}-${new Date(r.created_at * 1000).toISOString().slice(0, 10)}.json`;
    return new Response(file, { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
  }
  return fail('Ação desconhecida.');
}

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const d = await db(env);

  if (body.action === 'login') {
    if (await tooManyAttempts(env, request)) return fail('Muitas tentativas. Aguarde alguns minutos.', 429);
    if (!env.ADMIN_PASSWORD) return fail('Senha do administrador não configurada no Cloudflare (segredo ADMIN_PASSWORD).', 503);
    if (!(await checkAdmin(env, String(body.user ?? '').trim(), String(body.pass ?? '')))) {
      await recordAttempt(env, request);
      return fail('Usuário ou senha incorretos.', 401);
    }
    return json({ ok: true, user: adminUser(env) }, 200, { 'set-cookie': await createAdminSession(env) });
  }
  if (body.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': await destroyAdminSession(env, request) });

  if (!(await isAdmin(env, request))) return fail('Entre com seu usuário.', 401);

  if (body.action === 'label') {
    const mac = normalizeMac(body.mac);
    if (!mac) return fail('Aparelho inválido.');
    const kind = body.kind === 'celular' ? 'celular' : 'tv';
    await d.prepare(`INSERT INTO device_meta (mac, label, kind) VALUES (?, ?, ?) ON CONFLICT(mac) DO UPDATE SET label = excluded.label, kind = excluded.kind`)
      .bind(mac, String(body.label ?? '').slice(0, 60), kind).run();
    return json({ ok: true });
  }

  if (body.action === 'restore') {
    // origem: backup de outro aparelho (fromMac + id opcional) ou arquivo enviado (file)
    const to = normalizeMac(body.toMac);
    if (!to) return fail('Escolha o aparelho de destino.');
    let data, srcLists;
    if (body.file) {
      const f = typeof body.file === 'string' ? safeParse(body.file) : body.file;
      if (!f || typeof f.data !== 'object') return fail('Arquivo de backup inválido.');
      data = f.data; srcLists = Array.isArray(f.lists) ? f.lists : [];
    } else {
      const from = normalizeMac(body.fromMac);
      if (!from) return fail('Escolha a origem.');
      const id = Number(body.id) || 0;
      const r = id
        ? await d.prepare('SELECT data FROM backups WHERE mac = ? AND id = ?').bind(from, id).first()
        : await d.prepare('SELECT data FROM backups WHERE mac = ? ORDER BY id DESC LIMIT 1').bind(from).first();
      if (!r) return fail('Esse aparelho ainda não tem backup.', 404);
      data = JSON.parse(r.data); srcLists = await listsFor(d, from);
    }
    if (body.copyLists && body.fromMac) await copyLists(d, normalizeMac(body.fromMac), to);
    const mapped = remapLists(data, srcLists, await listsFor(d, to));
    const txt = JSON.stringify(mapped);
    if (txt.length > BACKUP_MAX) return fail('Backup grande demais.', 413);
    await d.prepare(`INSERT INTO restores (mac, data, created_at) VALUES (?, ?, ?) ON CONFLICT(mac) DO UPDATE SET data = excluded.data, created_at = excluded.created_at`)
      .bind(to, txt, now()).run();
    // guarda também como versão do destino (aparece no histórico)
    await saveBackup(env, to, txt);
    return json({ ok: true });
  }

  if (body.action === 'copylists') {
    const from = normalizeMac(body.fromMac), to = normalizeMac(body.toMac);
    if (!from || !to || from === to) return fail('Escolha origem e destino diferentes.');
    const n = await copyLists(d, from, to);
    return json({ ok: true, copied: n });
  }

  if (body.action === 'cancelrestore') {
    const mac = normalizeMac(body.mac);
    await d.prepare('DELETE FROM restores WHERE mac = ?').bind(mac).run();
    return json({ ok: true });
  }
  return fail('Ação desconhecida.');
}

function safeParse(s) { try { return JSON.parse(s); } catch { return null; } }

async function listsFor(d, mac) {
  const { results } = await d.prepare('SELECT id, name, type, url, dns, username FROM playlists WHERE mac = ? ORDER BY id').bind(mac).all();
  return results.map((r) => ({ id: r.id, name: r.name, type: r.type, url: r.url, dns: r.dns, user: r.username }));
}
const listSig = (l) => (l.type === 'xtream' ? `x|${String(l.dns).toLowerCase()}|${String(l.user).toLowerCase()}` : `m|${String(l.url).toLowerCase()}`);

// Os dados da TV usam o id da lista nas chaves (fav_<id>_...). Troca pelos ids das mesmas listas no destino.
function remapLists(data, srcLists, dstLists) {
  const dstBySig = new Map(dstLists.map((l) => [listSig(l), l.id]));
  const idMap = new Map();
  for (const l of srcLists) { const t = dstBySig.get(listSig(l)); if (t != null) idMap.set(String(l.id), String(t)); }
  const out = {};
  for (const [k, v] of Object.entries(data || {})) {
    const m = /^fav_(\d+)_(.+)$/.exec(k);
    if (m) { if (idMap.has(m[1])) out[`fav_${idMap.get(m[1])}_${m[2]}`] = v; }
    else out[k] = v;
  }
  return out;
}

async function copyLists(d, from, to) {
  const have = new Set((await listsFor(d, to)).map(listSig));
  const { results } = await d.prepare('SELECT * FROM playlists WHERE mac = ? ORDER BY id').bind(from).all();
  let n = 0;
  for (const p of results) {
    if (have.has(listSig({ type: p.type, url: p.url, dns: p.dns, user: p.username }))) continue;
    await d.prepare('INSERT INTO playlists (mac, name, type, url, dns, username, password, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(to, p.name, p.type, p.url, p.dns, p.username, p.password, now(), now()).run();
    n++;
  }
  return n;
}
