// /api/admin — painel do dono (login próprio). Lista aparelhos, backups, restauração e cópia de listas.
import {
  db, json, fail, readJson, now, normalizeMac, checkAdmin, adminUser, createAdminSession, destroyAdminSession, isAdmin,
  saveBackup, BACKUP_MAX, adminLocked, logAdmin, sameOrigin, adminPasswordOk, destroyAllAdminSessions, normalizeUrl, isUrl, MAX_PLAYLISTS,
} from '../../src/lib.js';
import { assinaturaLista, categoriasDosCanais, testarCanal } from '../../src/provedor.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return fail('Entre com seu usuário.', 401);
  const q = new URL(request.url).searchParams;
  const action = q.get('action') || 'devices';
  const d = await db(env);

  if (action === 'me') return json({ user: adminUser(env) });

  if (action === 'expiry') {
    // vencimento das listas: usa o que já foi consultado; refresh=1 consulta os servidores de novo
    const refresh = q.get('refresh') === '1';
    const { results: pls } = await d.prepare(`SELECT p.id, p.name, p.type, p.url, p.dns, p.username, p.password, p.mac, COALESCE(m.label,'') AS label
      FROM playlists p LEFT JOIN device_meta m ON m.mac = p.mac ORDER BY p.id`).all();
    const { results: st } = await d.prepare('SELECT * FROM list_status').all();
    const byId = new Map(st.map((r) => [r.playlist_id, r]));
    // a mesma conta em vários aparelhos é consultada uma vez só
    const seen = new Map();
    const out = [];
    for (const p of pls) {
      const acc = xtreamAccount(p);
      let s = byId.get(p.id);
      if (acc && (refresh || !s || now() - s.checked_at > 6 * 3600)) {
        const key = `${acc.base}|${acc.user}`;
        if (!seen.has(key)) seen.set(key, await checkXtream(acc));
        const r = seen.get(key);
        s = { playlist_id: p.id, checked_at: now(), ...r };
        await d.prepare(`INSERT INTO list_status (playlist_id, checked_at, ok, exp, status, active, max, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(playlist_id) DO UPDATE SET checked_at = excluded.checked_at, ok = excluded.ok, exp = excluded.exp, status = excluded.status, active = excluded.active, max = excluded.max, error = excluded.error`)
          .bind(p.id, s.checked_at, s.ok, s.exp, s.status, s.active, s.max, s.error).run();
      }
      out.push({ id: p.id, name: p.name, device: p.label || p.mac, type: p.type, host: acc ? hostOf(acc.base) : '',
        acc: acc ? `${hostOf(acc.base)}|${acc.user}`.toLowerCase() : `id${p.id}`,
        canCheck: !!acc, ...(s ? { ok: s.ok, exp: s.exp, status: s.status, active: s.active, max: s.max, error: s.error, checked_at: s.checked_at } : {}) });
    }
    return json({ lists: out });
  }

  if (action === 'diag') {
    const mac = normalizeMac(q.get('mac'));
    const { results } = await d.prepare('SELECT at, kind, msg FROM diag WHERE mac = ? ORDER BY id DESC LIMIT 40').bind(mac).all();
    return json({ diag: results });
  }

  if (action === 'log') {
    const { results } = await d.prepare('SELECT at, ok, ip, country, ua FROM admin_log ORDER BY id DESC LIMIT 15').all();
    return json({ log: results });
  }

  if (action === 'failures') {
    // canais que falharam (vem no backup de cada aparelho: chaves fav_<lista>_chfail)
    const days = Math.min(30, Number(q.get('days')) || 7);
    const since = now() - days * 86400;
    const { results: devs } = await d.prepare(`SELECT b.mac, b.data, COALESCE(m.label,'') AS label FROM backups b
      JOIN (SELECT mac, MAX(id) AS id FROM backups GROUP BY mac) x ON x.id = b.id LEFT JOIN device_meta m ON m.mac = b.mac`).all();
    const { results: pls } = await d.prepare('SELECT id, name, type, url, dns, username FROM playlists').all();
    const plName = new Map(pls.map((p) => [String(p.id), p.name]));
    const plSig = new Map(pls.map((p) => [String(p.id), assinaturaLista(p)]));
    const rows = [];
    for (const dv of devs) {
      let data; try { data = JSON.parse(dv.data); } catch { continue; }
      for (const [k, v] of Object.entries(data)) {
        const mm = /^fav_(\d+)_chfail$/.exec(k); if (!mm) continue;
        let mp; try { mp = JSON.parse(v); } catch { continue; }
        for (const [cid, e] of Object.entries(mp || {})) {
          const o = typeof e === 'object' && e ? e : { n: Number(e) || 0 };
          if (o.at && o.at < since) continue;
          const n = o.tot ?? o.n ?? 0; if (!n) continue;
          rows.push({ device: dv.label || dv.mac, list: plName.get(mm[1]) || 'Lista ' + mm[1], channel: o.t || 'Canal ' + cid, n, at: o.at || 0, pid: Number(mm[1]), chave: cid, sig: plSig.get(mm[1]) || '' });
        }
      }
    }
    rows.sort((a, b) => b.n - a.n || b.at - a.at);
    const top = rows.slice(0, 100);
    // categoria já descoberta antes (guardada 7 dias) e categorias bloqueadas
    for (const r of top) {
      const c = await d.prepare('SELECT cat_id, cat FROM chan_cat WHERE pid = ? AND chave = ? AND at > ?').bind(r.pid, String(r.chave), now() - 7 * 86400).first();
      if (c) { r.cat_id = c.cat_id; r.cat = c.cat; }
    }
    const { results: blocks } = await d.prepare("SELECT sig, cat_id, cat FROM cat_block WHERE tipo = 'live'").all();
    return json({ days, rows: top, blocks });
  }

  if (action === 'devices') {
    const { results } = await d.prepare(`
      SELECT dv.mac, dv.created_at, dv.last_seen, COALESCE(m.label, '') AS label, COALESCE(m.kind, 'tv') AS kind, COALESCE(m.model, '') AS model,
        (SELECT COUNT(*) FROM playlists p WHERE p.mac = dv.mac) AS lists,
        (SELECT MAX(created_at) FROM backups b WHERE b.mac = dv.mac) AS last_backup,
        (SELECT COUNT(*) FROM backups b WHERE b.mac = dv.mac) AS backups,
        (SELECT COUNT(*) FROM restores r WHERE r.mac = dv.mac) AS pending,
        (SELECT COUNT(*) FROM diag g WHERE g.mac = dv.mac AND g.at > strftime('%s','now') - 86400) AS errors24,
        (SELECT at FROM device_status st WHERE st.mac = dv.mac) AS status_at,
        (SELECT data FROM device_status st WHERE st.mac = dv.mac) AS status,
        (SELECT adult_block FROM device_flags f WHERE f.mac = dv.mac) AS adult_block
      FROM devices dv LEFT JOIN device_meta m ON m.mac = dv.mac ORDER BY dv.last_seen DESC`).all();
    for (const r of results) { try { r.status = r.status ? JSON.parse(r.status) : null; } catch { r.status = null; } }
    return json({ devices: results, now: now() });
  }

  const mac = normalizeMac(q.get('mac'));
  if (!mac) return fail('Aparelho inválido.');

  if (action === 'backups') {
    const { results } = await d.prepare('SELECT id, created_at, size FROM backups WHERE mac = ? ORDER BY id DESC').bind(mac).all();
    const { results: lists } = await d.prepare("SELECT id, name, type, url, dns, username AS user, CASE WHEN password <> '' THEN 1 ELSE 0 END AS hasPass FROM playlists WHERE mac = ? ORDER BY id").bind(mac).all();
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

  if (!sameOrigin(request)) return fail('Origem não permitida.', 403);

  if (body.action === 'login') {
    if (await adminLocked(env, request)) return fail('Muitas tentativas erradas. Login bloqueado por alguns minutos.', 429);
    if (!adminPasswordOk(env)) return fail('Configure no Cloudflare o segredo ADMIN_PASSWORD com pelo menos 8 caracteres.', 503);
    if (!(await checkAdmin(env, String(body.user ?? '').trim(), String(body.pass ?? '')))) {
      await logAdmin(env, request, false);
      await sleep(900); // atrasa quem tenta adivinhar
      return fail('Usuário ou senha incorretos.', 401);
    }
    await logAdmin(env, request, true);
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
    // backup de celular só vai para celular (e o da TV só para TV): os formatos são diferentes
    const kindTo = (await d.prepare('SELECT kind FROM device_meta WHERE mac = ?').bind(to).first())?.kind || 'tv';
    const ehCelular = data && data.app === 'android';
    if (ehCelular && kindTo !== 'celular') return fail('Esse backup é de celular: só dá para restaurar em outro celular.');
    if (!ehCelular && kindTo === 'celular') return fail('Esse backup é da TV: só dá para restaurar em outra TV.');
    if (body.copyLists && body.fromMac) await copyLists(d, normalizeMac(body.fromMac), to);
    const mapped = ehCelular ? data : remapLists(data, srcLists, await listsFor(d, to)); // o celular casa as listas pelo servidor/usuário
    const txt = JSON.stringify(mapped);
    if (txt.length > BACKUP_MAX) return fail('Backup grande demais.', 413);
    await d.prepare(`INSERT INTO restores (mac, data, created_at) VALUES (?, ?, ?) ON CONFLICT(mac) DO UPDATE SET data = excluded.data, created_at = excluded.created_at`)
      .bind(to, txt, now()).run();
    // guarda também como versão do destino (aparece no histórico)
    await saveBackup(env, to, txt, true);
    return json({ ok: true });
  }

  if (body.action === 'copylists') {
    const from = normalizeMac(body.fromMac), to = normalizeMac(body.toMac);
    if (!from || !to || from === to) return fail('Escolha origem e destino diferentes.');
    const n = await copyLists(d, from, to);
    return json({ ok: true, copied: n });
  }

  if (body.action === 'clearlog') {
    // apaga o histórico; só guarda as senhas erradas da última hora (o bloqueio contra tentativas depende delas)
    await d.prepare('DELETE FROM admin_log WHERE ok = 1 OR at <= ?').bind(now() - 3600).run();
    return json({ ok: true });
  }

  if (body.action === 'logoutall') {
    await destroyAllAdminSessions(env);
    return json({ ok: true }, 200, { 'set-cookie': await destroyAdminSession(env, request) });
  }

  // ---- Listas de um aparelho ----
  if (body.action === 'listsave') {
    const mac = normalizeMac(body.mac);
    if (!mac) return fail('Aparelho inválido.');
    const type = body.type === 'xtream' ? 'xtream' : 'm3u';
    const name = String(body.name ?? '').trim().slice(0, 60);
    if (!name) return fail('Dê um nome para a lista.');
    let url = '', dns = '', user = '', pass = String(body.pass ?? '');
    if (type === 'm3u') {
      url = normalizeUrl(body.url, false);
      if (!isUrl(url)) return fail('Endereço da lista M3U inválido.');
    } else {
      dns = normalizeUrl(body.dns, true); user = String(body.user ?? '').trim();
      if (!isUrl(dns)) return fail('Servidor (DNS) inválido.');
      if (!user) return fail('Informe o usuário.');
    }
    const id = Number(body.id) || 0;
    if (id) {
      const old = await d.prepare('SELECT password FROM playlists WHERE id = ? AND mac = ?').bind(id, mac).first();
      if (!old) return fail('Lista não encontrada.', 404);
      if (type === 'xtream' && pass === '') pass = old.password; // vazio = mantém a senha atual
      await d.prepare('UPDATE playlists SET name = ?, type = ?, url = ?, dns = ?, username = ?, password = ?, updated_at = ? WHERE id = ? AND mac = ?')
        .bind(name, type, url, dns, user, pass, now(), id, mac).run();
    } else {
      if (type === 'xtream' && !pass) return fail('Informe a senha.');
      const c = await d.prepare('SELECT COUNT(*) AS n FROM playlists WHERE mac = ?').bind(mac).first();
      if ((c?.n ?? 0) >= MAX_PLAYLISTS) return fail(`Máximo de ${MAX_PLAYLISTS} listas por aparelho.`);
      await d.prepare('INSERT INTO playlists (mac, name, type, url, dns, username, password, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(mac, name, type, url, dns, user, pass, now(), now()).run();
    }
    return json({ ok: true });
  }
  if (body.action === 'listdel') {
    const mac = normalizeMac(body.mac);
    await d.prepare('DELETE FROM playlists WHERE id = ? AND mac = ?').bind(Number(body.id) || 0, mac).run();
    return json({ ok: true });
  }
  // categoria dos canais com problema (consulta o servidor da lista; guarda 7 dias)
  if (body.action === 'chaninfo') {
    const p = await d.prepare('SELECT * FROM playlists WHERE id = ?').bind(Number(body.pid) || 0).first();
    if (!p) return fail('Lista não encontrada (foi apagada?).', 404);
    const chaves = (Array.isArray(body.chaves) ? body.chaves : []).map(String).slice(0, 60);
    let cats;
    try { cats = await categoriasDosCanais(p, chaves); } catch (e) { return fail('O servidor da lista não respondeu agora.', 502); }
    for (const [k, v] of Object.entries(cats)) {
      await d.prepare('INSERT INTO chan_cat (pid, chave, cat_id, cat, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(pid, chave) DO UPDATE SET cat_id = excluded.cat_id, cat = excluded.cat, at = excluded.at')
        .bind(p.id, k, v.id, v.nome, now()).run();
    }
    return json({ cats });
  }
  if (body.action === 'chantest') {
    const p = await d.prepare('SELECT * FROM playlists WHERE id = ?').bind(Number(body.pid) || 0).first();
    if (!p) return fail('Lista não encontrada (foi apagada?).', 404);
    return json(await testarCanal(p, String(body.chave || '')));
  }
  // bloqueia/desbloqueia uma categoria de canais da lista (vale para os celulares com essa lista)
  if (body.action === 'catblock') {
    const sig = String(body.sig || ''), cid = String(body.cat_id || '');
    if (!sig || !cid) return fail('Categoria inválida.');
    if (body.on) await d.prepare("INSERT INTO cat_block (sig, tipo, cat_id, cat, at) VALUES (?, 'live', ?, ?, ?) ON CONFLICT(sig, tipo, cat_id) DO UPDATE SET cat = excluded.cat, at = excluded.at").bind(sig, cid, String(body.cat || '').slice(0, 120), now()).run();
    else await d.prepare("DELETE FROM cat_block WHERE sig = ? AND tipo = 'live' AND cat_id = ?").bind(sig, cid).run();
    return json({ ok: true });
  }
  if (body.action === 'adultblock') {
    const mac = normalizeMac(body.mac);
    if (!mac) return fail('Aparelho inválido.');
    await d.prepare('INSERT INTO device_flags (mac, adult_block) VALUES (?, ?) ON CONFLICT(mac) DO UPDATE SET adult_block = excluded.adult_block').bind(mac, body.on ? 1 : 0).run();
    return json({ ok: true });
  }
  if (body.action === 'devicedel') {
    const mac = normalizeMac(body.mac);
    if (!mac) return fail('Aparelho inválido.');
    await d.batch(['playlists', 'backups', 'restores', 'device_meta', 'device_flags', 'sessions', 'diag', 'device_status', 'devices']
      .map((t) => d.prepare(`DELETE FROM ${t} WHERE mac = ?`).bind(mac)));
    return json({ ok: true });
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

const hostOf = (u) => { try { return new URL(u).host; } catch { return ''; } };

// Conta Xtream da lista (Xtream direto ou M3U no formato get.php?username=&password=)
function xtreamAccount(p) {
  if (p.type === 'xtream' && p.dns && p.username) return { base: p.dns.replace(/\/+$/, ''), user: p.username, pass: p.password };
  try {
    const u = new URL(p.url);
    const user = u.searchParams.get('username'), pass = u.searchParams.get('password');
    if (user && pass && /get\.php$/i.test(u.pathname)) return { base: `${u.protocol}//${u.host}${u.pathname.replace(/\/get\.php$/i, '')}`, user, pass };
  } catch { /* não é URL */ }
  return null;
}

async function checkXtream(acc) {
  const url = `${acc.base}/player_api.php?username=${encodeURIComponent(acc.user)}&password=${encodeURIComponent(acc.pass)}`;
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'NexoTV/1.0' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { ok: 0, exp: 0, status: '', active: 0, max: 0, error: `Servidor respondeu ${r.status}` };
    const j = await r.json();
    const ui = j && j.user_info;
    if (!ui || String(ui.auth) !== '1') return { ok: 0, exp: 0, status: '', active: 0, max: 0, error: 'Usuário ou senha recusados' };
    return { ok: 1, exp: Number(ui.exp_date) || 0, status: String(ui.status || ''), active: Number(ui.active_cons) || 0, max: Number(ui.max_connections) || 0, error: '' };
  } catch (e) {
    return { ok: 0, exp: 0, status: '', active: 0, max: 0, error: e && e.name === 'TimeoutError' ? 'Servidor não respondeu' : 'Não foi possível consultar' };
  }
}
