// Painel do administrador: aparelhos, backups, restauração e cópia de listas.
const $ = (s) => document.querySelector(s);
let devices = [];
let cur = null;
let curLists = [];
const hostOf = (u) => { try { return new URL(u).host; } catch { return u || ''; } };

async function api(method, params, body) {
  const url = '/api/admin' + (params ? '?' + new URLSearchParams(params) : '');
  const r = await fetch(url, {
    method, credentials: 'same-origin',
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Erro'); e.status = r.status; throw e; }
  return j;
}
const fmt = (t) => t ? new Date(t * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
function ago(t) {
  if (!t) return 'nunca';
  const s = Date.now() / 1000 - t;
  if (s < 120) return 'agora';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return `há ${Math.round(s / 86400)} dias`;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nameOf = (d) => d.label || (d.kind === 'celular' ? 'Celular' : 'TV') + ' ' + d.mac.slice(-5);
const icon = (k) => k === 'celular'
  ? '<svg class="i" viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>'
  : '<svg class="i" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>';
function msg(el, t, kind) { el.textContent = t || ''; el.className = 'form-msg' + (kind ? ' ' + kind : ''); }

function show(view) {
  $('#view-login').hidden = view !== 'login';
  $('#view-panel').hidden = view !== 'panel';
  $('#session').hidden = view !== 'panel';
}

async function boot() {
  try { const me = await api('GET', { action: 'me' }); $('#who').textContent = me.user; show('panel'); load(); }
  catch { show('login'); $('#user').focus(); }
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  msg($('#login-msg'), 'Entrando…');
  try {
    const r = await api('POST', null, { action: 'login', user: $('#user').value, pass: $('#pass').value });
    $('#pass').value = ''; $('#who').textContent = r.user; msg($('#login-msg'), ''); show('panel'); load();
  } catch (err) { msg($('#login-msg'), err.message, 'err'); }
});
$('#logout').addEventListener('click', async () => { await api('POST', null, { action: 'logout' }).catch(() => {}); show('login'); });
$('#refresh').addEventListener('click', load);

async function load(quiet) {
  if (!quiet) { loadExpiry(false); loadFailures(); loadLog(); }
  try {
    const rd = await api('GET', { action: 'devices' });
    devices = rd.devices;
    if (rd.now) clockSkew = rd.now - Date.now() / 1000;
    const on = devices.filter(isOnline).length;
    $('#dev-count').textContent = `${devices.length} aparelho(s) · ${on} online agora`;
    $('#dev-list').innerHTML = devices.map((d, i) => `
      <button class="dev" data-i="${i}" type="button">
        <span class="dev-ic">${icon(d.kind)}</span>
        <span><span class="dev-name">${esc(nameOf(d))}</span>${d.pending ? '<span class="tag tag-pend">restauração pendente</span>' : ''}${d.errors24 ? `<span class="tag tag-none">${d.errors24} erro(s) em 24 h</span>` : ''}
          <span class="dev-sub mono">${esc(d.mac)}${d.model ? ' · ' + esc(d.model) : ''}</span>${nowLine(d)}</span>
        <span class="dev-meta">${onlineTag(d)}<br>${d.lists} lista(s) · backup ${d.last_backup ? '<b>' + ago(d.last_backup) + '</b>' : '<span class="tag tag-none">nenhum</span>'}</span>
      </button>`).join('') || '<p class="muted">Nenhum aparelho ainda. Abra o NexoTV na TV para ele aparecer aqui.</p>';
    document.querySelectorAll('.dev').forEach((b) => b.addEventListener('click', () => openDev(devices[+b.dataset.i])));
  } catch (err) {
    if (err.status === 401) return show('login');
    msg($('#panel-msg'), err.message, 'err');
  }
}

async function openDev(d) {
  cur = d;
  $('#dlg-title').textContent = nameOf(d);
  $('#dlg-mac').textContent = d.mac + (d.model ? ' · ' + d.model : '');
  const cel = d.kind === 'celular';
  $('#dlg-ic').innerHTML = cel
    ? '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>'
    : '<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="13" rx="2.5"/><path d="M8 21h8"/></svg>';
  $('#dlg-status').innerHTML = `${onlineTag(d)} <span class="sep">·</span> ${d.lists} lista(s) <span class="sep">·</span> backup ${d.last_backup ? ago(d.last_backup) : 'nenhum'}`;
  $('#n-listas').textContent = d.lists || ''; $('#n-backups').textContent = d.backups || ''; $('#n-diag').textContent = d.errors24 || '';
  abaDlg('geral');
  $('#lbl').value = d.label || ''; $('#kind').value = d.kind || 'tv';
  $('#adult-block').checked = !!d.adult_block;
  $('#pending').hidden = !d.pending;
  const others = devices.filter((x) => x.mac !== d.mac);
  const opts = others.map((x) => `<option value="${esc(x.mac)}">${esc(nameOf(x))} — ${x.last_backup ? 'backup ' + ago(x.last_backup) : 'sem backup'}</option>`).join('');
  $('#from').innerHTML = opts || '<option value="">Nenhum outro aparelho</option>';
  $('#copy-from').innerHTML = others.map((x) => `<option value="${esc(x.mac)}">${esc(nameOf(x))} (${x.lists} lista(s))</option>`).join('') || '<option value="">Nenhum outro aparelho</option>';
  msg($('#dlg-msg'), '');
  $('#bk-list').innerHTML = '<p class="muted small">Carregando…</p>';
  $('#dlg').showModal();
  try {
    const r = await api('GET', { action: 'backups', mac: d.mac });
    // o mais recente em destaque; os anteriores ficam recolhidos
    const linhaBk = (b) => `<div class="bk"><span>${fmt(b.created_at)} <span class="muted">· ${Math.max(1, Math.round(b.size / 1024))} KB</span></span>
        <a href="/api/admin?action=download&mac=${encodeURIComponent(d.mac)}&id=${b.id}">Baixar</a></div>`;
    const [ult, ...ant] = r.backups;
    $('#bk-list').innerHTML = ult
      ? `<div class="bk bk-top"><span><b>Mais recente</b><small>${fmt(ult.created_at)} · ${ago(ult.created_at)} · ${Math.max(1, Math.round(ult.size / 1024))} KB</small></span>
           <a class="btn btn-sm btn-ghost" href="/api/admin?action=download&mac=${encodeURIComponent(d.mac)}&id=${ult.id}">Baixar</a></div>`
        + (ant.length ? `<details class="bk-mais"><summary>Versões anteriores (${ant.length})</summary><div class="bk-list">${ant.map(linhaBk).join('')}</div></details>` : '')
      : '<p class="muted small">Ainda sem backup. O aparelho envia sozinho quando algo muda.</p>';
    curLists = r.lists;
    $('#list-form').hidden = true;
    $('#lists').innerHTML = r.lists.length ? r.lists.map((l, i) => `
      <div class="bk"><span>${esc(l.name)} <span class="muted">(${l.type === 'xtream' ? 'Xtream · ' + esc(hostOf(l.dns)) : 'M3U'})</span></span>
        <span class="lst-actions"><button type="button" data-edit="${i}">Editar</button><button type="button" class="del" data-del="${i}">Remover</button></span></div>`).join('')
      : '<p class="muted small">Nenhuma lista.</p>';
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => listForm(curLists[+b.dataset.edit])));
    document.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => delList(curLists[+b.dataset.del])));
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
  loadDiag(d.mac);
}

const DIAG_LABEL = { canal: 'Canal', video: 'Vídeo', lista: 'Lista', login: 'Login', crash: 'App fechou', rede: 'Rede' };
async function loadDiag(mac) {
  $('#diag').innerHTML = '<p class="muted small">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'diag', mac });
    $('#diag').innerHTML = r.diag.length ? r.diag.map((x) => `<div class="bk"><span><b>${esc(DIAG_LABEL[x.kind] || x.kind)}</b> · ${esc(x.msg)}</span><span class="muted">${fmt(x.at)}</span></div>`).join('')
      : '<p class="muted small">Nenhum erro registrado.</p>';
  } catch { $('#diag').innerHTML = ''; }
}

$('#save-lbl').addEventListener('click', async () => {
  try { await api('POST', null, { action: 'label', mac: cur.mac, label: $('#lbl').value, kind: $('#kind').value }); msg($('#dlg-msg'), 'Salvo.', 'ok'); load(); $('#dlg-title').textContent = $('#lbl').value || nameOf(cur); }
  catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
$('#do-restore').addEventListener('click', async () => {
  const from = $('#from').value;
  if (!from) return msg($('#dlg-msg'), 'Escolha de qual aparelho trazer o backup.', 'err');
  try {
    await api('POST', null, { action: 'restore', fromMac: from, toMac: cur.mac, copyLists: $('#copy-lists').checked });
    msg($('#dlg-msg'), 'Pronto! Será aplicado quando o app abrir neste aparelho.', 'ok'); $('#pending').hidden = false; load();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
$('#file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const txt = await f.text();
    await api('POST', null, { action: 'restore', toMac: cur.mac, file: txt });
    msg($('#dlg-msg'), 'Arquivo enviado. Será aplicado quando o app abrir neste aparelho.', 'ok'); $('#pending').hidden = false; load();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
  e.target.value = '';
});
$('#cancel-restore').addEventListener('click', async () => {
  await api('POST', null, { action: 'cancelrestore', mac: cur.mac }).catch(() => {});
  $('#pending').hidden = true; msg($('#dlg-msg'), 'Restauração cancelada.', 'ok'); load();
});
$('#do-copy').addEventListener('click', async () => {
  const from = $('#copy-from').value;
  if (!from) return msg($('#dlg-msg'), 'Escolha de onde copiar.', 'err');
  try { const r = await api('POST', null, { action: 'copylists', fromMac: from, toMac: cur.mac }); msg($('#dlg-msg'), `${r.copied} lista(s) copiada(s).`, 'ok'); openDev(cur); load(); }
  catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});

// ---- Status ao vivo ----
const ONLINE_S = 150;
const isOnline = (d) => d.status_at && (srvNow() - d.status_at) < ONLINE_S;
let clockSkew = 0;
const srvNow = () => Date.now() / 1000 + clockSkew;
function onlineTag(d) {
  if (isOnline(d)) return '<span class="st st-on">● Online</span>';
  return `<span class="st st-off">● Offline</span> <span class="muted">visto ${ago(d.status_at || d.last_seen)}</span>`;
}
const SCREENS = { home: 'Na tela inicial', live: 'Navegando em TV ao vivo', vod: 'Navegando em Filmes', series: 'Navegando em Séries', settings: 'Em Configurações', episodes: 'Escolhendo episódio', details: 'Vendo detalhes de um filme', guide: 'No guia de programação', device: 'Na tela de ativação' };
function nowLine(d) {
  if (!isOnline(d) || !d.status) return '';
  const p = d.status.playing;
  if (p) {
    const kind = p.k === 'live' ? 'Ao vivo' : p.k === 'episode' ? 'Série' : 'Filme';
    let prog = '';
    if (p.dur > 0) { const pct = Math.min(100, Math.round((p.pos / p.dur) * 100)); prog = `<span class="np-bar"><i style="width:${pct}%"></i></span><span class="muted">${fmtDur(p.pos)} de ${fmtDur(p.dur)}</span>`; }
    return `<span class="np"><span class="np-tag ${p.k === 'live' ? 'live' : ''}">${p.paused ? 'Pausado' : kind}</span> <b>${esc(p.t)}</b>${p.s ? ' <span class="muted">· ' + esc(p.s) + '</span>' : ''}${prog}</span>`;
  }
  return `<span class="np muted">${esc(SCREENS[d.status.screen] || 'Com o app aberto')}</span>`;
}
const fmtDur = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`; };
// atualiza sozinho enquanto a página estiver aberta
setInterval(() => { if (!document.hidden && !$('#view-panel').hidden && !$('#dlg').open) load(true); }, 30000);

// ---- Listas ----
function listForm(l) {
  $('#list-form').hidden = false;
  $('#lf-id').value = l ? l.id : '';
  $('#lf-name').value = l ? l.name : '';
  $('#lf-type').value = l ? l.type : 'xtream';
  $('#lf-dns').value = l ? l.dns : ''; $('#lf-user').value = l ? l.user : ''; $('#lf-url').value = l ? l.url : '';
  $('#lf-pass').value = ''; $('#lf-pass').placeholder = l && l.hasPass ? 'Senha (deixe vazio para manter)' : 'Senha';
  syncType(); $('#lf-name').focus();
}
function syncType() {
  const x = $('#lf-type').value === 'xtream';
  document.querySelectorAll('.lf-x').forEach((e) => (e.hidden = !x));
  document.querySelectorAll('.lf-m').forEach((e) => (e.hidden = x));
}
$('#lf-type').addEventListener('change', syncType);
$('#add-list').addEventListener('click', () => listForm(null));
$('#lf-cancel').addEventListener('click', () => ($('#list-form').hidden = true));
$('#list-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('POST', null, { action: 'listsave', mac: cur.mac, id: $('#lf-id').value, name: $('#lf-name').value, type: $('#lf-type').value,
      dns: $('#lf-dns').value, user: $('#lf-user').value, pass: $('#lf-pass').value, url: $('#lf-url').value });
    msg($('#dlg-msg'), 'Lista salva. A TV pega na próxima vez que abrir as listas.', 'ok'); openDev(cur); load();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
async function delList(l) {
  if (!confirm(`Remover a lista "${l.name}" deste aparelho?`)) return;
  try { await api('POST', null, { action: 'listdel', mac: cur.mac, id: l.id }); openDev(cur); load(); }
  catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
}
$('#del-dev').addEventListener('click', async () => {
  if (!confirm(`Remover "${nameOf(cur)}" com todas as listas e backups? Não dá para desfazer.`)) return;
  try { await api('POST', null, { action: 'devicedel', mac: cur.mac }); $('#dlg').close(); load(); }
  catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});

// ---- Vencimento das listas ----
function daysLeft(exp) {
  if (!exp) return { t: 'Sem vencimento', c: 'good' };
  const d = Math.floor((exp - Date.now() / 1000) / 86400);
  if (d < 0) return { t: 'Vencida', c: 'bad' };
  if (d === 0) return { t: 'Vence hoje', c: 'bad' };
  if (d === 1) return { t: 'Vence amanhã', c: 'warn' };
  return { t: `${d} dias`, c: d <= 7 ? 'warn' : 'good' };
}
async function loadExpiry(refresh) {
  if (refresh) { $('#exp-refresh').disabled = true; $('#exp-refresh').textContent = 'Verificando…'; }
  try {
    const r = await api('GET', { action: 'expiry', ...(refresh ? { refresh: '1' } : {}) });
    // a mesma conta em vários aparelhos vira uma linha só (com os aparelhos juntos)
    const byAcc = new Map();
    for (const x of r.lists) {
      const g = byAcc.get(x.acc);
      if (!g) { byAcc.set(x.acc, { ...x, devices: [x.device] }); continue; }
      if (!g.devices.includes(x.device)) g.devices.push(x.device);
      if ((x.checked_at || 0) > (g.checked_at || 0)) Object.assign(g, { ...x, devices: g.devices, name: g.name });
    }
    for (const g of byAcc.values()) g.device = g.devices.join(', ');
    const rows = [...byAcc.values()].sort((a, b) => (a.ok && a.exp ? a.exp : 9e12) - (b.ok && b.exp ? b.exp : 9e12));
    $('#exp-list').innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Lista</th><th>Aparelho</th><th>Servidor</th><th>Vence em</th><th>Data</th><th class="num">Conexões</th></tr></thead><tbody>
      ${rows.map((x) => {
        let vence = '<span class="muted">—</span>', data = '—', con = '—';
        if (!x.canCheck) vence = '<span class="muted">Lista M3U sem dados da conta</span>';
        else if (x.ok) { const dl = daysLeft(x.exp); vence = `<span class="days ${dl.c}">${dl.t}</span>`; data = x.exp ? new Date(x.exp * 1000).toLocaleDateString('pt-BR') : '—'; con = `${x.active}/${x.max || '∞'}`; }
        else if (x.error) vence = `<span class="err-txt">${esc(x.error)}</span>`;
        return `<tr><td class="main">${esc(x.name)}</td><td data-l="Aparelho">${esc(x.device)}</td><td data-l="Servidor" class="mono">${esc(x.host || '—')}</td><td data-l="Vence em">${vence}</td><td data-l="Data">${data}</td><td data-l="Conexões" class="num">${con}</td></tr>`;
      }).join('')}</tbody></table>` : '<p class="empty">Nenhuma lista cadastrada.</p>';
    const last = Math.max(0, ...r.lists.map((x) => x.checked_at || 0));
    $('#exp-sub').textContent = last ? `Consultado direto nos servidores das listas · última verificação ${ago(last)}.` : 'Consultado direto nos servidores das listas.';
  } catch { $('#exp-list').innerHTML = ''; }
  $('#exp-refresh').disabled = false; $('#exp-refresh').textContent = 'Verificar agora';
}
$('#exp-refresh').addEventListener('click', () => loadExpiry(true));

// ---- Canais com problema ----
let falhas = [], bloqueios = [];
const bloqueada = (x) => x.cat_id && bloqueios.some((b) => b.sig === x.sig && b.cat_id === x.cat_id);
function linhaFalha(x, i) {
  const cat = x.cat ? `<span class="cat-nome">${esc(x.cat)}</span>${bloqueada(x) ? ' <span class="tag tag-none">bloqueada</span>' : ''}` : '<span class="muted carregando-cat">descobrindo…</span>';
  return `<tr data-i="${i}"><td class="main">${esc(x.channel)}<span class="teste-res ${x.teste ? x.teste.cls : ''}" id="tr-${i}">${x.teste ? esc(x.teste.txt) : ''}</span></td><td data-l="Categoria">${cat}</td>
    <td data-l="Onde"><span class="onde">${esc(x.device)}</span><span class="muted onde-lista">${esc(x.list)}</span></td>
    <td data-l="Quedas" class="num">${x.n}</td><td data-l="Última">${x.at ? fmt(x.at) : '—'}</td>
    <td class="acoes-falha"><div class="acoes-in"><button class="mini-btn" data-testar="${i}" type="button" title="Testar agora">▶ Testar</button>${x.cat_id ? `<button class="mini-btn ${bloqueada(x) ? '' : 'perigo'}" data-bloq="${i}" type="button">${bloqueada(x) ? 'Desbloquear' : '⊘ Bloquear'}</button>` : ''}</div></td></tr>`;
}
function desenharFalhas() {
  $('#fail-list').innerHTML = falhas.length ? `<table class="tbl tbl-falhas"><thead><tr><th>Canal</th><th>Categoria</th><th>Onde</th><th class="num">Quedas</th><th>Última</th><th></th></tr></thead><tbody>
    ${falhas.map(linhaFalha).join('')}</tbody></table>` : '<p class="empty">Nenhum canal caiu nesse período.</p>';
}
async function loadFailures() {
  try {
    const r = await api('GET', { action: 'failures', days: $('#fail-days').value });
    falhas = r.rows; bloqueios = r.blocks || [];
    desenharFalhas();
    // descobre a categoria dos que ainda não têm (uma consulta por lista)
    const porLista = new Map();
    falhas.forEach((x) => { if (!x.cat && x.pid) { if (!porLista.has(x.pid)) porLista.set(x.pid, []); porLista.get(x.pid).push(String(x.chave)); } });
    for (const [pid, chaves] of porLista) {
      try {
        const c = await api('POST', null, { action: 'chaninfo', pid, chaves });
        falhas.forEach((x) => { if (x.pid === pid && c.cats[String(x.chave)]) { x.cat = c.cats[String(x.chave)].nome; x.cat_id = c.cats[String(x.chave)].id; } });
      } catch { falhas.forEach((x) => { if (x.pid === pid && !x.cat) x.cat = 'não deu para descobrir'; }); }
      desenharFalhas();
    }
  } catch { $('#fail-list').innerHTML = ''; }
}
$('#fail-list').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.testar != null) {
    const x = falhas[+t.dataset.testar], out = $('#tr-' + t.dataset.testar);
    t.disabled = true; out.className = 'teste-res'; out.textContent = 'testando…';
    try {
      const r = await api('POST', null, { action: 'chantest', pid: x.pid, chave: x.chave });
      x.teste = { cls: r.estado === 'ok' ? 'ok' : r.estado === 'fora' ? 'bad' : '', txt: (r.estado === 'ok' ? '✓ no ar · ' : r.estado === 'fora' ? '✕ fora do ar · ' : '? ') + (r.detalhe || '') };
    } catch (err) { x.teste = { cls: 'bad', txt: err.message }; }
    out.className = 'teste-res ' + x.teste.cls; out.textContent = x.teste.txt;
    t.disabled = false;
  }
  if (t.dataset.bloq != null) {
    const x = falhas[+t.dataset.bloq], on = !bloqueada(x);
    if (on && !confirm(`Bloquear a categoria "${x.cat}" da lista "${x.list}"?\nEla some do app nos celulares com essa lista (na próxima vez que abrirem).`)) return;
    try {
      await api('POST', null, { action: 'catblock', sig: x.sig, cat_id: x.cat_id, cat: x.cat, on });
      bloqueios = on ? [...bloqueios, { sig: x.sig, cat_id: x.cat_id, cat: x.cat }] : bloqueios.filter((b) => !(b.sig === x.sig && b.cat_id === x.cat_id));
      desenharFalhas();
    } catch (err) { alert(err.message); }
  }
});
$('#fail-days').addEventListener('change', loadFailures);

// ---- Acessos ----
async function loadLog() {
  try {
    const r = await api('GET', { action: 'log' });
    $('#log-list').innerHTML = r.log.length ? `<table class="tbl"><thead><tr><th></th><th>Quando</th><th>IP</th><th>País</th><th>Navegador</th></tr></thead><tbody>
      ${r.log.map((x) => `<tr><td class="main ${x.ok ? 'ok-dot' : 'bad-dot'}">${x.ok ? '✓ entrou' : '✕ senha errada'}</td><td data-l="Quando">${fmt(x.at)}</td><td data-l="IP" class="mono">${esc(x.ip)}</td><td data-l="País">${esc(x.country || '—')}</td><td data-l="Navegador">${esc(browserOf(x.ua))}</td></tr>`).join('')}</tbody></table>`
      : '<p class="empty">Sem registros.</p>';
  } catch { $('#log-list').innerHTML = ''; }
}
function browserOf(ua) {
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return os ? `${br} · ${os}` : br;
}
$('#clear-log').addEventListener('click', async () => {
  if (!confirm('Apagar o histórico de acessos ao painel?')) return;
  await api('POST', null, { action: 'clearlog' }).catch((e) => alert(e.message));
  loadLog();
});
$('#logout-all').addEventListener('click', async () => {
  if (!confirm('Encerrar o acesso ao painel em todos os aparelhos (inclusive este)?')) return;
  await api('POST', null, { action: 'logoutall' }).catch(() => {});
  show('login');
});

boot();

// bloqueio de conteúdo adulto (TV e celular): vale na próxima vez que o app abrir
$('#adult-block').addEventListener('change', async (e) => {
  if (!cur) return;
  const on = e.target.checked;
  try {
    await api('POST', null, { action: 'adultblock', mac: cur.mac, on });
    msg($('#dlg-msg'), on ? 'Bloqueado. Vale na próxima vez que o app abrir.' : 'Desbloqueado. Vale na próxima vez que o app abrir.', 'ok');
    cur.adult_block = on ? 1 : 0; load();
  } catch (err) { e.target.checked = !on; msg($('#dlg-msg'), err.message, 'err'); }
});

// abas da janela do aparelho
function abaDlg(nome) {
  document.querySelectorAll('.dlg-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === nome; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('.dlg-pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === nome));
}
document.querySelectorAll('.dlg-tabs [data-tab]').forEach((b) => b.addEventListener('click', () => abaDlg(b.dataset.tab)));
