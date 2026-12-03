// Painel do administrador: visão geral, aparelhos, listas, canais (teste/ocultar) e logs.
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
let devices = [], cur = null, curLists = [], clockSkew = 0, viewAtual = 'geral';

async function api(method, params, body) {
  const url = '/api/admin' + (params ? '?' + new URLSearchParams(params) : '');
  const r = await fetch(url, {
    method, credentials: 'same-origin',
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Erro'); e.status = r.status; if (r.status === 401) show('login'); throw e; }
  return j;
}

// ---------- utilidades ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hostOf = (u) => { try { return new URL(u).host; } catch { return u || ''; } };
const fmt = (t) => t ? new Date(t * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const fmtData = (t) => t ? new Date(t * 1000).toLocaleDateString('pt-BR') : '—';
function ago(t) {
  if (!t) return 'nunca';
  const s = srvNow() - t;
  if (s < 120) return 'agora';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  const dd = Math.round(s / 86400); return dd === 1 ? 'há 1 dia' : `há ${dd} dias`;
}
const fmtDur = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`; };
const srvNow = () => Date.now() / 1000 + clockSkew;
const nameOf = (d) => d.label || (d.kind === 'celular' ? 'Celular' : 'TV') + ' ' + d.mac.slice(-5);
const devByMac = (m) => devices.find((d) => d.mac === m);
const ICON = {
  tv: '<svg class="i" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  celular: '<svg class="i" viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
};
const icon = (k) => ICON[k === 'celular' ? 'celular' : 'tv'];
function msg(el, t, kind) { el.textContent = t || ''; el.className = el.className.replace(/\s?(ok|err)\b/g, '') + (kind ? ' ' + kind : ''); }
function aviso(t, kind) { msg($('#panel-msg'), t, kind); if (t) setTimeout(() => { if ($('#panel-msg').textContent === t) msg($('#panel-msg'), ''); }, 5000); }
const tabela = (cls, cab, linhas, vazio) => linhas.length
  ? `<table class="tbl ${cls}"><thead><tr>${cab.map((c) => `<th${c.startsWith('#') ? ' class="num"' : ''}>${esc(c.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table>`
  : `<p class="empty">${vazio}</p>`;

// ---------- sessão ----------
function show(view) {
  $('#view-login').hidden = view !== 'login';
  $('#view-panel').hidden = view !== 'panel';
  if (view === 'login') setTimeout(() => $('#user').focus(), 0);
}
async function boot() {
  try { const me = await api('GET', { action: 'me' }); entrar(me.user); }
  catch { show('login'); }
}
function entrar(user) {
  $('#who').textContent = user; show('panel');
  const h = location.hash.slice(1);
  ir(['geral', 'aparelhos', 'listas', 'canais', 'logs'].includes(h) ? h : 'geral');
  carregarAparelhos();
}
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  msg($('#login-msg'), 'Entrando…');
  try {
    const r = await api('POST', null, { action: 'login', user: $('#user').value, pass: $('#pass').value });
    $('#pass').value = ''; msg($('#login-msg'), ''); entrar(r.user);
  } catch (err) { msg($('#login-msg'), err.message, 'err'); }
});
$('#logout').addEventListener('click', async () => { await api('POST', null, { action: 'logout' }).catch(() => {}); show('login'); });

// ---------- navegação ----------
const carregado = {};
function ir(v) {
  viewAtual = v;
  $$('.nav [data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === v));
  $$('.view').forEach((s) => (s.hidden = s.dataset.view !== v));
  history.replaceState(null, '', '#' + v);
  if (v === 'geral') carregarGeral();
  if (v === 'aparelhos') desenharAparelhos();
  if (v === 'listas' && !carregado.listas) carregarListas(false);
  if (v === 'canais' && !carregado.canais) { carregado.canais = 1; preencherListasCanais(); }
  if (v === 'logs' && !carregado.logs) { carregado.logs = 1; carregarLogs(true); }
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { ir(g.dataset.go); return; }
  if (e.target.closest('[data-refresh]')) atualizar();
});
function atualizar() {
  carregarAparelhos();
  if (viewAtual === 'geral') carregarGeral();
}
function seg(el, fn) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    fn(b.dataset.f ?? b.dataset.v ?? b.dataset.t);
  });
}

// ---------- status ao vivo ----------
const ONLINE_S = 150;
const isOnline = (d) => d.status_at && (srvNow() - d.status_at) < ONLINE_S;
const SCREENS = { home: 'Na tela inicial', live: 'Navegando em TV ao vivo', vod: 'Navegando em Filmes', series: 'Navegando em Séries', settings: 'Em Configurações', episodes: 'Escolhendo episódio', details: 'Vendo detalhes de um filme', guide: 'No guia de programação', device: 'Na tela de ativação' };
function onlineBadge(d) {
  return isOnline(d) ? '<span class="badge ok">● Online</span>' : `<span class="badge">Offline</span>`;
}
function nowLine(d, vazio = '') {
  if (!isOnline(d) || !d.status) return vazio;
  const p = d.status.playing;
  if (p) {
    const kind = p.k === 'live' ? 'Ao vivo' : p.k === 'episode' ? 'Série' : 'Filme';
    let prog = '';
    if (p.dur > 0) { const pct = Math.min(100, Math.round((p.pos / p.dur) * 100)); prog = `<span class="np-bar"><i data-w="${pct}"></i></span><span class="muted">${fmtDur(p.pos)} de ${fmtDur(p.dur)}</span>`; }
    return `<span class="np"><span class="np-tag ${p.k === 'live' ? 'live' : ''}">${p.paused ? 'Pausado' : kind}</span><b>${esc(p.t)}</b>${p.s ? '<span class="muted">' + esc(p.s) + '</span>' : ''}${prog}</span>`;
  }
  return `<span class="np muted">${esc(SCREENS[d.status.screen] || 'Com o app aberto')}</span>`;
}

// ---------- aparelhos ----------
let devFiltro = '', devBusca = '';
async function carregarAparelhos() {
  try {
    const rd = await api('GET', { action: 'devices' });
    devices = rd.devices;
    if (rd.now) clockSkew = rd.now - Date.now() / 1000;
    const on = devices.filter(isOnline).length;
    $('#nav-ap').textContent = devices.length || '';
    $('#dev-count').textContent = `${devices.length} aparelho(s) · ${on} online agora`;
    preencherFiltroLogs();
    if (viewAtual === 'aparelhos') desenharAparelhos();
    if (viewAtual === 'geral') desenharAgora();
  } catch (err) { if (err.status !== 401) aviso(err.message, 'err'); }
}
function desenharAparelhos() {
  const q = devBusca.toLowerCase();
  const lista = devices.filter((d) => {
    if (devFiltro === 'on' && !isOnline(d)) return false;
    if ((devFiltro === 'tv' || devFiltro === 'celular') && (d.kind || 'tv') !== devFiltro) return false;
    return !q || [nameOf(d), d.mac, d.model].join(' ').toLowerCase().includes(q);
  });
  $('#dev-list').innerHTML = tabela('tbl-dev', ['Aparelho', 'Status', 'Agora', '#Listas', 'Backup', 'Alertas'], lista.map((d) => {
    const alertas = [d.pending ? '<span class="badge info">restauração pendente</span>' : '', d.errors24 ? `<span class="badge bad">${d.errors24} erro(s) 24 h</span>` : '', d.adult_block ? '<span class="badge roxo">adulto bloqueado</span>' : ''].join('');
    return `<tr class="click" data-mac="${esc(d.mac)}">
      <td class="main"><div class="cel-dev"><span class="ic-dev">${icon(d.kind)}</span><span>${esc(nameOf(d))}<span class="sub mono">${esc(d.mac)}${d.model ? ' · ' + esc(d.model) : ''}</span></span></div></td>
      <td data-l="Status">${onlineBadge(d)}${isOnline(d) ? '' : `<span class="sub">visto ${ago(d.status_at || d.last_seen)}</span>`}</td>
      <td data-l="Agora" class="wrap full ${nowLine(d) ? '' : 'vazio'}">${nowLine(d, '<span class="muted">—</span>')}</td>
      <td data-l="Listas" class="num">${d.lists}</td>
      <td data-l="Backup">${d.last_backup ? ago(d.last_backup) : '<span class="badge warn">nenhum</span>'}</td>
      <td data-l="Alertas" class="full ${alertas ? '' : 'vazio'}"><div class="chips">${alertas || '<span class="muted">—</span>'}</div></td></tr>`;
  }), devices.length ? 'Nenhum aparelho com esse filtro.' : 'Nenhum aparelho ainda. Abra o NexoTV na TV ou no celular para ele aparecer aqui.');
}
$('#dev-list').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-mac]'); if (tr) openDev(devByMac(tr.dataset.mac)); });
$('#dev-q').addEventListener('input', (e) => { devBusca = e.target.value; desenharAparelhos(); });
seg($('#dev-f'), (f) => { devFiltro = f; desenharAparelhos(); });
// atualiza sozinho enquanto a página estiver aberta
setInterval(() => { if (!document.hidden && !$('#view-panel').hidden && !$('#dlg').open && !testando) carregarAparelhos(); }, 30000);

// ---------- visão geral ----------
async function carregarGeral() {
  try {
    const o = await api('GET', { action: 'overview' });
    const k = (b, s, small, go, cls = '') => `<button class="kpi" type="button" data-go="${go}"><b>${b}</b><span>${s}</span>${small ? `<small class="${cls}">${small}</small>` : ''}</button>`;
    $('#kpis').innerHTML = k(o.aparelhos, 'Aparelhos', `${o.online} online agora`, 'aparelhos', o.online ? 'good' : '')
      + k(o.listas, 'Listas', o.vencendo ? `${o.vencendo} vencendo em 7 dias` : 'nenhuma vencendo', 'listas', o.vencendo ? 'warn' : '')
      + k(o.erros24, 'Erros em 24 h', 'enviados pelos aparelhos', 'logs', o.erros24 ? 'bad' : '')
      + k(o.ocultos, 'Canais ocultos', o.acessosErrados ? `${o.acessosErrados} senha(s) errada(s) no painel (7 dias)` : 'teste e oculte canais fora', o.acessosErrados ? 'canais' : 'canais', o.acessosErrados ? 'bad' : '');
    $('#nav-li').textContent = o.listas || '';
    $('#nav-ca').textContent = o.ocultos || '';
    $('#ov-sub').textContent = `${o.aparelhos} aparelho(s), ${o.online} online · atualizado agora`;
  } catch { /* sem resumo */ }
  desenharAgora();
  try {
    const r = await api('GET', { action: 'logs', tipo: 'todos' });
    $('#ov-log').innerHTML = r.logs.length ? `<div class="mini-log">${r.logs.slice(0, 8).map(miniLog).join('')}</div>` : '<p class="empty">Nada registrado ainda.</p>';
  } catch { $('#ov-log').innerHTML = ''; }
}
const miniLog = (x) => `<div><time>${fmt(x.at)}</time><span class="${x.nivel === 'erro' ? 'erro' : ''}">${x.aparelho ? '<b>' + esc(x.aparelho) + '</b> · ' : ''}${esc(x.msg)}</span></div>`;
function desenharAgora() {
  const on = devices.filter(isOnline);
  $('#ov-now').innerHTML = on.length ? on.map((d) => `<button class="pitem" type="button" data-mac="${esc(d.mac)}"><span class="dot on"></span><span class="pi-t"><b>${esc(nameOf(d))}</b>${nowLine(d, '<small>Com o app aberto</small>')}</span></button>`).join('')
    : '<p class="empty">Ninguém com o app aberto agora.</p>';
  const att = [];
  for (const d of devices) {
    if (d.errors24) att.push({ d, cls: 'bad', t: `${d.errors24} erro(s) nas últimas 24 h`, tab: 'diag' });
    if (d.pending) att.push({ d, cls: 'warn', t: 'Restauração pendente', tab: 'backups' });
    if (!d.last_backup && d.lists) att.push({ d, cls: 'warn', t: 'Ainda sem backup', tab: 'backups' });
  }
  for (const x of venc) att.push({ lista: x, cls: x.c, t: x.t });
  $('#ov-att').innerHTML = att.length ? att.slice(0, 8).map((a) => a.d
    ? `<button class="pitem" type="button" data-mac="${esc(a.d.mac)}" data-tab="${a.tab}"><span class="dot ${a.cls}"></span><span class="pi-t"><b>${esc(nameOf(a.d))}</b><small>${esc(a.t)}</small></span></button>`
    : `<button class="pitem" type="button" data-go="listas"><span class="dot ${a.cls}"></span><span class="pi-t"><b>${esc(a.lista.name)}</b><small>Lista · ${esc(a.t)}</small></span></button>`).join('')
    : '<p class="empty">Tudo certo por aqui.</p>';
}
let venc = [];
['#ov-now', '#ov-att'].forEach((s) => $(s).addEventListener('click', (e) => {
  const b = e.target.closest('[data-mac]'); if (!b) return;
  openDev(devByMac(b.dataset.mac), b.dataset.tab);
}));

// ---------- janela do aparelho ----------
function abaDlg(nome) {
  $$('.dlg-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === nome; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  $$('.dlg-pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === nome));
}
$$('.dlg-tabs [data-tab]').forEach((b) => b.addEventListener('click', () => abaDlg(b.dataset.tab)));

async function openDev(d, aba) {
  if (!d) return;
  cur = d;
  $('#dlg-title').textContent = nameOf(d);
  $('#dlg-mac').textContent = d.mac + (d.model ? ' · ' + d.model : '');
  $('#dlg-ic').innerHTML = d.kind === 'celular'
    ? '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>'
    : '<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="13" rx="2.5"/><path d="M8 21h8"/></svg>';
  $('#dlg-status').innerHTML = `${onlineBadge(d)}<span>${isOnline(d) ? '' : 'visto ' + ago(d.status_at || d.last_seen) + ' · '}${d.lists} lista(s) · backup ${d.last_backup ? ago(d.last_backup) : 'nenhum'}</span>`;
  $('#n-listas').textContent = d.lists || ''; $('#n-backups').textContent = d.backups || ''; $('#n-diag').textContent = d.errors24 || '';
  const agora = nowLine(d);
  $('#dlg-now-card').hidden = !agora; $('#dlg-now').innerHTML = agora;
  $('#lbl').value = d.label || ''; $('#kind').value = d.kind || 'tv';
  $('#adult-block').checked = !!d.adult_block;
  $('#pending').hidden = !d.pending;
  $('#dlg-info').innerHTML = [['Tipo', d.kind === 'celular' ? 'Celular' : 'TV'], ['Modelo', d.model || '—'], ['Endereço (MAC)', `<span class="mono">${esc(d.mac)}</span>`],
    ['Cadastrado em', fmt(d.created_at)], ['Último contato', `${fmt(d.status_at || d.last_seen)} (${ago(d.status_at || d.last_seen)})`], ['Backups guardados', d.backups || 0]]
    .map(([k, v]) => `<dt>${k}</dt><dd>${typeof v === 'string' && v.startsWith('<') ? v : esc(v)}</dd>`).join('');
  const others = devices.filter((x) => x.mac !== d.mac);
  $('#from').innerHTML = others.map((x) => `<option value="${esc(x.mac)}">${esc(nameOf(x))} — ${x.last_backup ? 'backup ' + ago(x.last_backup) : 'sem backup'}</option>`).join('') || '<option value="">Nenhum outro aparelho</option>';
  $('#copy-from').innerHTML = others.map((x) => `<option value="${esc(x.mac)}">${esc(nameOf(x))} (${x.lists} lista(s))</option>`).join('') || '<option value="">Nenhum outro aparelho</option>';
  msg($('#dlg-msg'), '');
  abaDlg(aba || 'geral');
  $('#bk-list').innerHTML = $('#lists').innerHTML = '<p class="muted small">Carregando…</p>';
  if (!$('#dlg').open) $('#dlg').showModal();
  carregarDetalhes(d);
  loadDiag(d.mac);
  carregarHistorico(d.mac);
}
async function carregarDetalhes(d) {
  try {
    const r = await api('GET', { action: 'backups', mac: d.mac });
    const kb = (b) => Math.max(1, Math.round(b.size / 1024)) + ' KB';
    const link = (b) => `/api/admin?action=download&mac=${encodeURIComponent(d.mac)}&id=${b.id}`;
    const [ult, ...ant] = r.backups;
    $('#bk-list').innerHTML = ult
      ? `<div class="bk bk-top"><span class="bk-t"><b>Mais recente</b><small>${fmt(ult.created_at)} · ${ago(ult.created_at)} · ${kb(ult)}</small></span><a class="btn btn-sm btn-ghost" href="${link(ult)}">Baixar</a></div>`
        + (ant.length ? `<details class="bk-mais"><summary>Versões anteriores (${ant.length})</summary><div class="bk-list">${ant.map((b) => `<div class="bk"><span>${fmt(b.created_at)} <span class="muted">· ${kb(b)}</span></span><a href="${link(b)}">Baixar</a></div>`).join('')}</div></details>` : '')
      : '<p class="muted small">Ainda sem backup. O aparelho envia sozinho quando algo muda.</p>';
    curLists = r.lists;
    $('#lists').innerHTML = r.lists.length ? r.lists.map((l, i) => `
      <div class="bk"><span class="bk-t"><b>${esc(l.name)}</b><small>${l.type === 'xtream' ? 'Xtream · ' + esc(hostOf(l.dns)) + ' · ' + esc(l.user) : 'M3U · ' + esc(hostOf(l.url))}</small></span>
        <span class="acts"><button class="mini-btn" type="button" data-edit="${i}">Editar</button><button class="mini-btn perigo" type="button" data-del="${i}">Remover</button></span></div>`).join('')
      : '<p class="muted small">Nenhuma lista neste aparelho.</p>';
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
}
$('#lists').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit != null) abrirLista(curLists[+b.dataset.edit], cur.mac);
  if (b.dataset.del != null) delList(curLists[+b.dataset.del], cur.mac);
});

const DIAG_LABEL = { canal: 'Canal', video: 'Vídeo', lista: 'Lista', login: 'Login', crash: 'App fechou', rede: 'Rede' };
async function loadDiag(mac) {
  $('#diag').innerHTML = '<p class="muted small">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'diag', mac });
    $('#diag').innerHTML = r.diag.length ? r.diag.map((x) => `<div class="bk"><span class="bk-t"><b>${esc(DIAG_LABEL[x.kind] || x.kind)}</b><small>${esc(x.msg)}</small></span><span class="muted small">${fmt(x.at)}</span></div>`).join('')
      : '<p class="muted small">Nenhum erro registrado.</p>';
  } catch { $('#diag').innerHTML = ''; }
}
async function carregarHistorico(mac) {
  $('#dlg-hist').innerHTML = '<p class="muted small">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'logs', tipo: 'todos', mac });
    $('#dlg-hist').innerHTML = r.logs.length ? `<div class="mini-log">${r.logs.map((x) => `<div><time>${fmt(x.at)}</time><span class="${x.nivel === 'erro' ? 'erro' : ''}">${esc(x.msg)}</span></div>`).join('')}</div>`
      + `<button class="linkish small hint" type="button" id="hist-todos">Ver no log completo</button>` : '<p class="muted small">Nada registrado para este aparelho.</p>';
  } catch { $('#dlg-hist').innerHTML = ''; }
}
$('#dlg-hist').addEventListener('click', (e) => {
  if (e.target.id !== 'hist-todos') return;
  $('#log-dev').value = cur.mac; $('#dlg').close(); carregado.logs = 1; ir('logs'); carregarLogs(true);
});

$('#save-lbl').addEventListener('click', async () => {
  try {
    await api('POST', null, { action: 'label', mac: cur.mac, label: $('#lbl').value, kind: $('#kind').value });
    cur.label = $('#lbl').value.trim(); cur.kind = $('#kind').value;
    msg($('#dlg-msg'), 'Salvo.', 'ok'); $('#dlg-title').textContent = nameOf(cur); carregarAparelhos();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
$('#adult-block').addEventListener('change', async (e) => {
  if (!cur) return;
  const on = e.target.checked;
  try {
    await api('POST', null, { action: 'adultblock', mac: cur.mac, on });
    msg($('#dlg-msg'), on ? 'Bloqueado. Vale na próxima vez que o app abrir.' : 'Desbloqueado. Vale na próxima vez que o app abrir.', 'ok');
    cur.adult_block = on ? 1 : 0; carregarAparelhos();
  } catch (err) { e.target.checked = !on; msg($('#dlg-msg'), err.message, 'err'); }
});
$('#do-restore').addEventListener('click', async () => {
  const from = $('#from').value;
  if (!from) return msg($('#dlg-msg'), 'Escolha de qual aparelho trazer o backup.', 'err');
  try {
    await api('POST', null, { action: 'restore', fromMac: from, toMac: cur.mac, copyLists: $('#copy-lists').checked });
    msg($('#dlg-msg'), 'Pronto! Será aplicado quando o app abrir neste aparelho.', 'ok'); $('#pending').hidden = false; carregarAparelhos();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
$('#file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    await api('POST', null, { action: 'restore', toMac: cur.mac, file: await f.text() });
    msg($('#dlg-msg'), 'Arquivo enviado. Será aplicado quando o app abrir neste aparelho.', 'ok'); $('#pending').hidden = false; carregarAparelhos();
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
  e.target.value = '';
});
$('#cancel-restore').addEventListener('click', async () => {
  await api('POST', null, { action: 'cancelrestore', mac: cur.mac }).catch(() => {});
  $('#pending').hidden = true; msg($('#dlg-msg'), 'Restauração cancelada.', 'ok'); carregarAparelhos();
});
$('#do-copy').addEventListener('click', async () => {
  const from = $('#copy-from').value;
  if (!from) return msg($('#dlg-msg'), 'Escolha de onde copiar.', 'err');
  try {
    const r = await api('POST', null, { action: 'copylists', fromMac: from, toMac: cur.mac });
    msg($('#dlg-msg'), `${r.copied} lista(s) copiada(s).`, 'ok'); carregarDetalhes(cur); carregarAparelhos(); carregado.listas = 0;
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});
$('#del-dev').addEventListener('click', async () => {
  if (!confirm(`Remover "${nameOf(cur)}" com todas as listas e backups? Não dá para desfazer.`)) return;
  try { await api('POST', null, { action: 'devicedel', mac: cur.mac }); $('#dlg').close(); aviso('Aparelho removido.', 'ok'); carregarAparelhos(); carregado.listas = 0; }
  catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
});

// ---------- janela de lista (adicionar/editar) ----------
let lfTipo = 'xtream';
function tipoLista(t) {
  lfTipo = t;
  $$('#lf-type button').forEach((b) => b.classList.toggle('on', b.dataset.v === t));
  $('.lf-x').hidden = t !== 'xtream'; $('.lf-m').hidden = t === 'xtream';
}
seg($('#lf-type'), tipoLista);
function abrirLista(l, mac) {
  $('#lf-title').textContent = l ? 'Editar lista' : 'Adicionar lista';
  $('#lf-id').value = l ? l.id : '';
  $('#lf-name').value = l ? l.name : '';
  $('#lf-dns').value = l ? l.dns || '' : ''; $('#lf-user').value = l ? l.user || '' : ''; $('#lf-url').value = l ? l.url || '' : '';
  $('#lf-pass').value = ''; $('#lf-pass').placeholder = l && l.hasPass ? 'Vazio = manter a atual' : '';
  $('#lf-dev').innerHTML = devices.map((d) => `<option value="${esc(d.mac)}">${esc(nameOf(d))} · ${esc(d.mac)}</option>`).join('');
  if (mac) $('#lf-dev').value = mac;
  $('#lf-dev').disabled = !!l;
  $('#lf-dev-wrap').hidden = !!mac && $('#dlg').open;
  tipoLista(l ? l.type : 'xtream');
  msg($('#lf-msg'), '');
  $('#dlg-list').showModal();
  $('#lf-name').focus();
}
// separa servidor, usuário e senha de um link get.php / player_api.php
function lerLinkM3U(txt) {
  try {
    const u = new URL(String(txt).trim());
    const user = u.searchParams.get('username'), pass = u.searchParams.get('password');
    if (user && pass) return { dns: u.origin, user, pass };
    const m = u.pathname.match(/^\/(?:live\/)?([^/]+)\/([^/]+)\/\d+/); // http://host/user/pass/123
    if (m) return { dns: u.origin, user: decodeURIComponent(m[1]), pass: decodeURIComponent(m[2]) };
  } catch { /* não é link */ }
  return null;
}
$('#lf-colar').addEventListener('click', async () => {
  let txt = '';
  try { txt = await navigator.clipboard.readText(); } catch { /* sem permissão */ }
  if (!lerLinkM3U(txt)) txt = prompt('Cole o link M3U (get.php?username=…&password=…):') || '';
  const r = lerLinkM3U(txt);
  if (!r) return msg($('#lf-msg'), 'Não achei usuário e senha nesse link. Use a aba "Link M3U".', 'err');
  $('#lf-dns').value = r.dns; $('#lf-user').value = r.user; $('#lf-pass').value = r.pass;
  if (!$('#lf-name').value) $('#lf-name').value = hostOf(r.dns).split(':')[0];
  msg($('#lf-msg'), 'Pronto, separei servidor, usuário e senha.', 'ok');
});
$('#lf-url').addEventListener('change', () => {
  // link M3U de painel Xtream vira usuário/senha (dá para ver vencimento e testar canais)
  const r = lerLinkM3U($('#lf-url').value);
  if (r && confirm('Esse link é de um servidor Xtream. Salvar como usuário, senha e servidor (mostra vencimento e conexões)?')) {
    tipoLista('xtream'); $('#lf-dns').value = r.dns; $('#lf-user').value = r.user; $('#lf-pass').value = r.pass;
  }
});
['#lf-cancel', '#lf-cancel2'].forEach((s) => $(s).addEventListener('click', () => $('#dlg-list').close()));
$('#list-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mac = $('#lf-dev').value;
  if (!mac) return msg($('#lf-msg'), 'Escolha o aparelho.', 'err');
  try {
    await api('POST', null, { action: 'listsave', mac, id: $('#lf-id').value, name: $('#lf-name').value, type: lfTipo,
      dns: $('#lf-dns').value, user: $('#lf-user').value, pass: $('#lf-pass').value, url: $('#lf-url').value });
    $('#dlg-list').close();
    const t = 'Lista salva. O aparelho pega na próxima vez que abrir as listas.';
    if ($('#dlg').open && cur && cur.mac === mac) { msg($('#dlg-msg'), t, 'ok'); carregarDetalhes(cur); } else aviso(t, 'ok');
    carregarAparelhos(); carregarListas(false);
  } catch (err) { msg($('#lf-msg'), err.message, 'err'); }
});
async function delList(l, mac) {
  if (!confirm(`Remover a lista "${l.name}" de ${nameOf(devByMac(mac) || { mac, kind: 'tv' })}?`)) return;
  try {
    await api('POST', null, { action: 'listdel', mac, id: l.id });
    if ($('#dlg').open) carregarDetalhes(cur);
    carregarAparelhos(); carregarListas(false);
  } catch (err) { aviso(err.message, 'err'); }
}
$('#add-list').addEventListener('click', () => abrirLista(null, cur.mac));
$('#add-list-top').addEventListener('click', () => {
  if (!devices.length) return aviso('Nenhum aparelho cadastrado ainda: abra o app na TV ou no celular primeiro.', 'err');
  abrirLista(null, '');
});

// ---------- listas (vencimento) ----------
function daysLeft(exp) {
  if (!exp) return { t: 'Sem vencimento', c: 'ok' };
  const d = Math.floor((exp - Date.now() / 1000) / 86400);
  if (d < 0) return { t: 'Vencida', c: 'bad' };
  if (d === 0) return { t: 'Vence hoje', c: 'bad' };
  if (d === 1) return { t: 'Vence amanhã', c: 'warn' };
  return { t: `${d} dias`, c: d <= 7 ? 'warn' : 'ok' };
}
let listas = [];
async function carregarListas(refresh) {
  carregado.listas = 1;
  if (refresh) { $('#exp-refresh').disabled = true; $('#exp-refresh').textContent = 'Verificando…'; }
  if (!listas.length) $('#exp-list').innerHTML = '<p class="empty">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'expiry', ...(refresh ? { refresh: '1' } : {}) });
    listas = r.lists;
    // a mesma conta em vários aparelhos vira uma linha só
    const byAcc = new Map();
    for (const x of r.lists) {
      const g = byAcc.get(x.acc);
      if (!g) { byAcc.set(x.acc, { ...x, itens: [x] }); continue; }
      g.itens.push(x);
      if ((x.checked_at || 0) > (g.checked_at || 0)) Object.assign(g, { ...x, itens: g.itens, name: g.name });
    }
    const rows = [...byAcc.values()].sort((a, b) => (a.ok && a.exp ? a.exp : 9e12) - (b.ok && b.exp ? b.exp : 9e12));
    venc = rows.filter((x) => x.ok && x.exp).map((x) => ({ ...x, ...daysLeft(x.exp) })).filter((x) => x.c !== 'ok');
    $('#nav-li').textContent = r.lists.length || '';
    $('#exp-list').innerHTML = tabela('tbl-li', ['Lista', 'Aparelhos', 'Servidor', 'Vencimento', 'Conexões', ''], rows.map((x) => {
      let vence = '<span class="muted">—</span>', con = '<span class="muted">—</span>';
      if (!x.canCheck) vence = '<span class="badge">M3U · sem dados da conta</span>';
      else if (x.ok) {
        const dl = daysLeft(x.exp);
        vence = `<span class="badge ${dl.c}">${dl.t}</span>${x.exp ? `<span class="sub">${fmtData(x.exp)}</span>` : ''}`;
        const max = x.max || 0, cheio = max && x.active >= max;
        con = `<span class="meter ${cheio ? 'cheio' : ''}"><i><u data-w="${max ? Math.min(100, (x.active / max) * 100) : 0}"></u></i>${x.active}/${max || '∞'}</span>`;
      } else if (x.error) vence = `<span class="badge bad">Erro</span><span class="sub err-txt">${esc(x.error)}</span>`;
      const aps = x.itens.map((i) => `<button class="chipx linkish" type="button" data-ap="${esc(i.mac)}">${esc(i.device)}</button>`).join('');
      return `<tr><td class="main">${esc(x.name)}<span class="sub">${x.type === 'xtream' ? 'Xtream' : 'M3U'}</span></td>
        <td data-l="Aparelhos" class="full"><div class="chips">${aps}</div></td>
        <td data-l="Servidor" class="mono">${esc(x.host || '—')}</td>
        <td data-l="Vencimento">${vence}</td><td data-l="Conexões">${con}</td>
        <td class="full"><div class="acts"><button class="mini-btn" type="button" data-canais="${x.id}">Canais</button><button class="mini-btn" type="button" data-editl="${x.id}">Editar</button><button class="mini-btn perigo" type="button" data-dell="${x.id}">Remover</button></div></td></tr>`;
    }), 'Nenhuma lista cadastrada. Use "+ Adicionar lista".');
    const last = Math.max(0, ...r.lists.map((x) => x.checked_at || 0));
    $('#exp-sub').textContent = `${r.lists.length} lista(s) em ${new Set(r.lists.map((x) => x.mac)).size} aparelho(s)` + (last ? ` · servidores consultados ${ago(last)}` : '');
    if (viewAtual === 'geral') desenharAgora();
  } catch (err) { $('#exp-list').innerHTML = `<p class="empty err-txt">${esc(err.message)}</p>`; }
  $('#exp-refresh').disabled = false; $('#exp-refresh').textContent = 'Verificar agora';
}
$('#exp-refresh').addEventListener('click', () => carregarListas(true));
$('#exp-list').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ap) return openDev(devByMac(b.dataset.ap), 'listas');
  if (b.dataset.canais) { ir('canais'); await preencherListasCanais(); $('#ch-lista').value = b.dataset.canais; abaCanais('teste'); carregarCanais(); return; }
  const x = listas.find((l) => String(l.id) === (b.dataset.editl || b.dataset.dell)); if (!x) return;
  if (b.dataset.dell) return delList(x, x.mac);
  try { const r = await api('GET', { action: 'backups', mac: x.mac }); const l = r.lists.find((i) => i.id === x.id); if (l) abrirLista(l, x.mac); }
  catch (err) { aviso(err.message, 'err'); }
});

// ---------- canais ----------
function abaCanais(t) {
  $$('#ch-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $$('[data-tp]').forEach((p) => (p.hidden = p.dataset.tp !== t));
  if (t === 'relatos') loadFailures();
  if (t === 'ocultos') carregarOcultos();
}
seg($('#ch-tabs'), abaCanais);
async function preencherListasCanais() {
  if (!listas.length) await carregarListas(false);
  const vistos = new Set();
  const op = listas.filter((x) => { if (vistos.has(x.acc)) return false; vistos.add(x.acc); return true; })
    .map((x) => `<option value="${x.id}">${esc(x.name)} — ${esc(x.host || 'M3U')} (${esc(x.device)})</option>`).join('');
  const v = $('#ch-lista').value;
  $('#ch-lista').innerHTML = op || '<option value="">Nenhuma lista cadastrada</option>';
  if (v) $('#ch-lista').value = v;
}
let ch = { pid: 0, canais: [], cats: {}, testes: {}, ocultos: new Set() }, chFiltro = '', chSel = new Set(), chLimite = 100, testando = false, parar = false;
const estadoCh = (c) => { const t = ch.testes[c.id]; return !t ? 'nt' : t.ok ? 'ok' : 'fora'; };
async function carregarCanais() {
  const pid = Number($('#ch-lista').value); if (!pid) return;
  const b = $('#ch-carregar'); b.disabled = true; b.textContent = 'Carregando…';
  try {
    const r = await api('GET', { action: 'channels', pid });
    ch = { pid, canais: r.canais, cats: r.cats, testes: r.testes || {}, ocultos: new Set(r.ocultos.map(String)) };
    chSel.clear(); chLimite = 100;
    $('#ch-cat').innerHTML = '<option value="">Todas as categorias</option>' + Object.entries(r.cats).sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
    $('#ch-area').hidden = false;
    preencherPor();
    desenharCanais();
    acompanharCelular(true);
  } catch (err) { aviso(err.message, 'err'); }
  b.disabled = false; b.textContent = 'Carregar canais';
}
$('#ch-carregar').addEventListener('click', carregarCanais);
function canaisFiltrados() {
  const q = $('#ch-q').value.trim().toLowerCase(), cat = $('#ch-cat').value;
  return ch.canais.filter((c) => {
    if (cat && c.c !== cat) return false;
    if (q && !c.n.toLowerCase().includes(q)) return false;
    if (chFiltro === 'oc') return ch.ocultos.has(c.id);
    if (chFiltro && estadoCh(c) !== chFiltro) return false;
    return true;
  });
}
function resultadoCh(c) {
  const t = ch.testes[c.id];
  if (!t && ch.recusas && ch.recusas[c.id]) return `<span class="badge warn">Não deu para testar</span><span class="sub">${esc(ch.recusas[c.id])}</span>`;
  if (!t) return '<span class="muted">—</span>';
  return `<span class="badge ${t.ok ? 'ok' : 'bad'}">${t.ok ? 'No ar' : 'Fora do ar'}</span><span class="sub">${esc(t.detalhe || '')} · ${ago(t.at)}</span>`;
}
function chAviso(t) {
  let el = $('#ch-aviso');
  if (!el) { el = document.createElement('p'); el.id = 'ch-aviso'; el.className = 'ch-aviso'; $('#ch-list').before(el); }
  el.textContent = t || ''; el.hidden = !t;
}
function desenharCanais() {
  const tot = ch.canais.length, ok = ch.canais.filter((c) => estadoCh(c) === 'ok').length, fora = ch.canais.filter((c) => estadoCh(c) === 'fora').length;
  $('#ch-resumo').innerHTML = `<span class="badge">${tot} canais</span><span class="badge ok">${ok} no ar</span><span class="badge bad">${fora} fora do ar</span><span class="badge">${tot - ok - fora} sem teste</span><span class="badge roxo">${ch.ocultos.size} ocultos</span>`;
  const rot = { '': 'Todos', ok: 'No ar', fora: 'Fora', nt: 'Sem teste', oc: 'Ocultos' }, qt = { '': tot, ok, fora, nt: tot - ok - fora, oc: ch.ocultos.size };
  $$('#ch-f button').forEach((b) => (b.textContent = `${rot[b.dataset.f]} (${qt[b.dataset.f]})`));
  const lista = canaisFiltrados();
  const vis = lista.slice(0, chLimite);
  $('#ch-list').innerHTML = tabela('tbl-ch', ['', 'Canal', 'Categoria', 'Resultado', ''], vis.map((c) => {
    const oc = ch.ocultos.has(c.id);
    return `<tr class="${oc ? 'oculto' : ''}" data-id="${esc(c.id)}"><td><input type="checkbox" data-sel ${chSel.has(c.id) ? 'checked' : ''} aria-label="Selecionar ${esc(c.n)}"></td>
      <td class="main">${esc(c.n)}${oc ? ' <span class="badge roxo">oculto</span>' : ''}</td>
      <td data-l="Categoria">${esc(ch.cats[c.c] || c.c || '—')}</td>
      <td data-l="Resultado" class="res">${resultadoCh(c)}</td>
      <td class="w1"><div class="acts"><button class="mini-btn" type="button" data-t1 ${testando ? 'disabled' : ''}>▶ Testar</button></div></td></tr>`;
  }), tot ? 'Nenhum canal com esse filtro.' : 'Essa lista não tem canais ao vivo.');
  $('#ch-mais').hidden = lista.length <= chLimite;
  $('#ch-mais').textContent = `Mostrar mais (${lista.length - chLimite} restantes)`;
  $('#ch-testar').textContent = `▶ Testar ${lista.length === tot ? 'todos' : 'os filtrados'} (${lista.length})`;
  selInfo();
}
function selInfo() {
  const n = chSel.size, ocSel = [...chSel].filter((id) => ch.ocultos.has(id)).length;
  $('#ch-sel').textContent = n ? `${n} selecionado(s)` : '';
  $('#ch-ocultar').disabled = !n || ocSel === n;
  $('#ch-mostrar').hidden = !ocSel;
}
let tBusca;
$('#ch-q').addEventListener('input', () => { clearTimeout(tBusca); tBusca = setTimeout(() => { chLimite = 100; desenharCanais(); }, 150); });
$('#ch-cat').addEventListener('change', () => { chLimite = 100; desenharCanais(); });
seg($('#ch-f'), (f) => { chFiltro = f; chLimite = 100; desenharCanais(); });
$('#ch-mais').addEventListener('click', () => { chLimite += 200; desenharCanais(); });
$('#ch-list').addEventListener('change', (e) => {
  if (!e.target.matches('[data-sel]')) return;
  const id = e.target.closest('tr').dataset.id;
  e.target.checked ? chSel.add(id) : chSel.delete(id); selInfo();
});
$('#ch-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-t1]'); if (!b) return;
  const c = ch.canais.find((x) => x.id === b.closest('tr').dataset.id);
  b.disabled = true; await testarUm(c); b.disabled = false;
});
async function testarUm(c) {
  const tr = $(`#ch-list tr[data-id="${CSS.escape(c.id)}"] .res`);
  if (tr) tr.innerHTML = '<span class="muted">testando…</span>';
  try {
    const r = await api('POST', null, { action: 'chantest', pid: ch.pid, chave: c.id });
    if (r.estado === 'ok' || r.estado === 'fora') ch.testes[c.id] = { ok: r.estado === 'ok' ? 1 : 0, ms: r.ms || 0, detalhe: r.detalhe || '', at: Math.round(srvNow()) };
    else { delete ch.testes[c.id]; (ch.recusas = ch.recusas || {})[c.id] = r.detalhe || ''; if (tr) tr.innerHTML = resultadoCh(c); return r; }
  } catch (err) { if (tr) tr.innerHTML = `<span class="sub err-txt">${esc(err.message)}</span>`; return { estado: 'erro' }; }
  if (tr) tr.innerHTML = resultadoCh(c);
  return { estado: 'ok' };
}
$('#ch-testar').addEventListener('click', async () => {
  const fila = canaisFiltrados();
  if (!fila.length) return;
  if ($('#ch-por').value) return testarPeloCelular(fila);
  if (fila.length > 50 && !confirm(`Testar ${fila.length} canais? Leva uns ${Math.ceil(fila.length * 3 / 60)} min. Dá para parar a qualquer momento.`)) return;
  testando = true; parar = false; chAviso("");
  $('#ch-testar').hidden = true; $('#ch-parar').hidden = false; $('#ch-prog').hidden = false;
  let feitos = 0, semConexao = 0;
  for (const c of fila) {
    if (parar) break;
    $('#ch-prog b').textContent = `${feitos}/${fila.length}`;
    $('#ch-prog u').style.width = (feitos / fila.length * 100) + '%';
    const r = await testarUm(c);
    feitos++;
    // sem tela livre na conta: para em vez de marcar tudo como fora do ar
    if (r && r.estado === 'indisponivel') { if (++semConexao >= 3) { chAviso('Parei: o servidor da lista recusou os testes (bloqueia pedidos vindos do servidor do site, ou todas as telas estão em uso). Isso não quer dizer que os canais estão fora.'); break; } }
    else semConexao = 0;
  }
  testando = false;
  $('#ch-testar').hidden = false; $('#ch-parar').hidden = true; $('#ch-prog').hidden = true;
  desenharCanais();
  if (!parar) aviso(`Teste concluído: ${feitos} canal(is).`, 'ok');
});
$('#ch-parar').addEventListener('click', () => { if (celJob) { api('POST', null, { action: 'jobstop', mac: celJob }).catch(() => {}); } parar = true; $('#ch-parar').textContent = 'Parando…'; setTimeout(() => ($('#ch-parar').textContent = 'Parar'), 1500); });
$('#ch-sel-fora').addEventListener('click', () => {
  ch.canais.forEach((c) => { if (estadoCh(c) === 'fora' && !ch.ocultos.has(c.id)) chSel.add(c.id); });
  if (!chSel.size) return aviso('Nenhum canal fora do ar (teste primeiro).');
  desenharCanais();
});
async function ocultar(on) {
  const ids = [...chSel].filter((id) => ch.ocultos.has(id) !== on);
  if (!ids.length) return;
  if (on && !confirm(`Ocultar ${ids.length} canal(is)? Eles somem dos aparelhos que usam essa lista (na próxima vez que o app abrir).`)) return;
  const itens = ids.map((id) => ({ id, n: (ch.canais.find((c) => c.id === id) || {}).n || '' }));
  try {
    await api('POST', null, { action: 'chanhide', pid: ch.pid, itens, on });
    ids.forEach((id) => (on ? ch.ocultos.add(id) : ch.ocultos.delete(id)));
    chSel.clear(); desenharCanais();
    aviso(`${ids.length} canal(is) ${on ? 'ocultado(s)' : 'visível(is) de novo'}.`, 'ok');
    $('#nav-ca').textContent = '';
  } catch (err) { aviso(err.message, 'err'); }
}
$('#ch-ocultar').addEventListener('click', () => ocultar(true));
$('#ch-mostrar').addEventListener('click', () => ocultar(false));

// ---- teste pelo celular (internet de casa: o provedor não recusa) ----
let celJob = '', celTimer = 0, celDesde = 0;
function preencherPor() {
  const v = $('#ch-por').value;
  const cels = devices.filter((d) => d.kind === 'celular').sort((a, b) => (b.status_at || b.last_seen || 0) - (a.status_at || a.last_seen || 0));
  $('#ch-por').innerHTML = '<option value="">Testar pelo site</option>' + cels.map((d) => `<option value="${esc(d.mac)}">Testar pelo celular: ${esc(nameOf(d))}${isOnline(d) ? ' (online)' : ''}</option>`).join('');
  $('#ch-por').value = v && cels.some((d) => d.mac === v) ? v : (cels[0] ? cels[0].mac : '');
}
$('#ch-por').addEventListener('change', () => acompanharCelular(true));
async function testarPeloCelular(fila) {
  const mac = $('#ch-por').value, d = devByMac(mac);
  if (!confirm(`Pedir ao celular "${d ? nameOf(d) : mac}" para testar ${fila.length} canal(is)?\n\nO app precisa ficar aberto na tela (com a tela ligada) até terminar. Leva uns ${Math.max(1, Math.ceil(fila.length * 2.5 / 60))} min.`)) return;
  try {
    await api('POST', null, { action: 'jobcreate', mac, pid: ch.pid, ids: fila.map((c) => c.id) });
    ch.recusas = {};
    acompanharCelular(true);
  } catch (err) { aviso(err.message, 'err'); }
}
async function acompanharCelular(inicio) {
  clearTimeout(celTimer);
  const mac = $('#ch-por').value;
  if (!mac || !ch.pid) { celJob = ''; return; }
  try {
    const r = await api('GET', { action: 'jobstatus', mac, ...(celDesde && !inicio ? { desde: celDesde } : {}) });
    const j = r.job;
    if (!j || j.pid !== ch.pid) { if (celJob) fimCelular(); return; }
    Object.assign(ch.testes, r.testes);
    if (r.now) celDesde = r.now - 5;
    const ativo = !j.fim && !j.parar;
    if (!ativo) { if (celJob) { fimCelular(j); desenharCanais(); } return; }
    celJob = mac; testando = true;
    $('#ch-testar').hidden = true; $('#ch-parar').hidden = false; $('#ch-prog').hidden = false; $('#ch-por').disabled = true;
    $('#ch-prog b').textContent = `${j.feitos}/${j.total}`;
    $('#ch-prog u').style.width = (j.feitos / j.total * 100) + '%';
    const parado = (r.now || srvNow()) - j.updated_at > 75;
    chAviso(!parado ? `O celular está testando (${j.feitos} de ${j.total}). Deixe o app aberto na tela até terminar; os resultados aparecem aqui sozinhos.`
      : j.feitos ? 'O celular parou de mandar resultados: confira se o NexoTV está aberto na tela (com a tela ligada). Ele continua de onde parou.'
      : 'Esperando o celular: abra o NexoTV nele e deixe na tela (começa em até 30 s).');
    if (Object.keys(r.testes).length) desenharCanais();
    celTimer = setTimeout(() => acompanharCelular(false), 5000);
  } catch { celTimer = setTimeout(() => acompanharCelular(false), 10000); }
}
function fimCelular(j) {
  celJob = ''; celDesde = 0; testando = false;
  $('#ch-testar').hidden = false; $('#ch-parar').hidden = true; $('#ch-prog').hidden = true; $('#ch-por').disabled = false;
  if (j && j.fim && j.feitos < j.total) chAviso('O celular parou: o servidor da lista recusou os testes também pela internet de casa (todas as telas em uso?).');
  else if (j && j.fim) { chAviso(''); aviso(`Teste pelo celular concluído: ${j.feitos} canal(is).`, 'ok'); }
  else chAviso('');
}

let ocultosTodos = [];
async function carregarOcultos() {
  $('#hid-list').innerHTML = '<p class="empty">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'hidden' });
    ocultosTodos = r.ocultos;
    $('#nav-ca').textContent = r.ocultos.length || '';
    $('#hid-list').innerHTML = tabela('', ['Canal', 'Lista', 'Ocultado', ''], r.ocultos.map((x, i) => `<tr><td class="main">${esc(x.nome || x.stream_id)}</td>
      <td data-l="Lista">${esc(x.lista)}</td><td data-l="Ocultado">${fmt(x.at)}</td>
      <td class="w1"><div class="acts"><button class="mini-btn" type="button" data-mostrar="${i}">Mostrar de novo</button></div></td></tr>`), 'Nenhum canal oculto.');
  } catch (err) { $('#hid-list').innerHTML = `<p class="empty err-txt">${esc(err.message)}</p>`; }
}
$('#hid-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-mostrar]'); if (!b) return;
  const x = ocultosTodos[+b.dataset.mostrar];
  try { await api('POST', null, { action: 'chanhide', pid: x.pid, sig: x.sig, itens: [{ id: x.stream_id }], on: false }); carregarOcultos(); if (ch.pid === x.pid) ch.ocultos.delete(x.stream_id); }
  catch (err) { aviso(err.message, 'err'); }
});

// canais que caíram nos aparelhos (vem no backup)
let falhas = [], bloqueios = [];
const bloqueada = (x) => x.cat_id && bloqueios.some((b) => b.sig === x.sig && b.cat_id === x.cat_id);
function desenharFalhas() {
  $('#fail-list').innerHTML = tabela('', ['Canal', 'Categoria', 'Onde', '#Quedas', 'Última', ''], falhas.map((x, i) => `<tr>
    <td class="main">${esc(x.channel)}<span class="teste-res ${x.teste ? x.teste.cls : ''}">${x.teste ? esc(x.teste.txt) : ''}</span></td>
    <td data-l="Categoria">${x.cat ? esc(x.cat) + (bloqueada(x) ? ' <span class="badge bad">bloqueada</span>' : '') : '<span class="muted">descobrindo…</span>'}</td>
    <td data-l="Onde">${esc(x.device)}<span class="sub">${esc(x.list)}</span></td>
    <td data-l="Quedas" class="num">${x.n}</td><td data-l="Última">${x.at ? fmt(x.at) : '—'}</td>
    <td class="full"><div class="acts"><button class="mini-btn" data-testar="${i}" type="button">▶ Testar</button>${x.cat_id ? `<button class="mini-btn ${bloqueada(x) ? '' : 'perigo'}" data-bloq="${i}" type="button">${bloqueada(x) ? 'Desbloquear categoria' : '⊘ Bloquear categoria'}</button>` : ''}</div></td></tr>`),
  'Nenhum canal caiu nesse período.');
}
async function loadFailures() {
  $('#fail-list').innerHTML = '<p class="empty">Carregando…</p>';
  try {
    const r = await api('GET', { action: 'failures', days: $('#fail-days').value });
    falhas = r.rows; bloqueios = r.blocks || [];
    desenharFalhas();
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
    const x = falhas[+t.dataset.testar];
    t.disabled = true; x.teste = { cls: '', txt: 'testando…' }; desenharFalhas();
    try {
      const r = await api('POST', null, { action: 'chantest', pid: x.pid, chave: x.chave });
      x.teste = { cls: r.estado === 'ok' ? 'ok' : r.estado === 'fora' ? 'bad' : '', txt: (r.estado === 'ok' ? '✓ no ar · ' : r.estado === 'fora' ? '✕ fora do ar · ' : '? ') + (r.detalhe || '') };
    } catch (err) { x.teste = { cls: 'bad', txt: err.message }; }
    desenharFalhas();
  }
  if (t.dataset.bloq != null) {
    const x = falhas[+t.dataset.bloq], on = !bloqueada(x);
    if (on && !confirm(`Bloquear a categoria "${x.cat}" da lista "${x.list}"?\nEla some do app nos celulares com essa lista (na próxima vez que abrirem).`)) return;
    try {
      await api('POST', null, { action: 'catblock', sig: x.sig, cat_id: x.cat_id, cat: x.cat, on });
      bloqueios = on ? [...bloqueios, { sig: x.sig, cat_id: x.cat_id, cat: x.cat }] : bloqueios.filter((b) => !(b.sig === x.sig && b.cat_id === x.cat_id));
      desenharFalhas();
    } catch (err) { aviso(err.message, 'err'); }
  }
});
$('#fail-days').addEventListener('change', loadFailures);

// ---------- logs ----------
let logTipo = 'todos', logAntes = 0, logs = [];
const ORIGEM = { painel: 'Painel', site: 'Site', aparelho: 'Aparelho' };
function browserOf(ua) {
  if (!ua) return '';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return os ? `${br} · ${os}` : br;
}
function preencherFiltroLogs() {
  const v = $('#log-dev').value;
  $('#log-dev').innerHTML = '<option value="">Todos os aparelhos</option>' + devices.map((d) => `<option value="${esc(d.mac)}">${esc(nameOf(d))}</option>`).join('');
  $('#log-dev').value = v;
}
function linhaLog(x, i) {
  const o = x.nivel === 'erro' && x.origem === 'aparelho' && x.kind === 'erro' ? 'erro' : x.origem;
  const det = [x.ip && 'IP ' + x.ip, x.pais, browserOf(x.ua), x.mac && 'MAC ' + x.mac, x.sub && 'tipo ' + (DIAG_LABEL[x.sub] || x.sub)].filter(Boolean).join(' · ');
  return `<tr class="click ${x.nivel === 'erro' ? 'nivel-erro' : ''}" data-i="${i}">
    <td data-l="Quando" class="when">${fmt(x.at)}</td>
    <td data-l="Origem"><span class="log-o ${o}">${o === 'erro' ? 'Erro' : ORIGEM[x.origem] || x.origem}</span></td>
    <td class="msg full">${esc(x.msg)}${det ? `<span class="det">${esc(det)}</span>` : ''}</td>
    <td data-l="Aparelho" class="${x.mac ? '' : 'vazio'}">${x.mac ? `<button class="linkish" type="button" data-ap="${esc(x.mac)}">${esc(x.aparelho || x.mac)}</button>` : '<span class="muted">—</span>'}</td>
    <td data-l="IP" class="mono ${x.ip ? '' : 'vazio'}">${esc(x.ip || '—')}</td></tr>`;
}
async function carregarLogs(reset) {
  if (reset) { logAntes = 0; logs = []; $('#log-list').innerHTML = '<p class="empty">Carregando…</p>'; }
  const p = { action: 'logs', tipo: logTipo };
  if ($('#log-dev').value) p.mac = $('#log-dev').value;
  if ($('#log-q').value.trim()) p.q = $('#log-q').value.trim();
  if (logAntes) p.antes = logAntes;
  try {
    const r = await api('GET', p);
    logs = logs.concat(r.logs); logAntes = r.antes;
    $('#log-list').innerHTML = tabela('tbl-log', ['Quando', 'Origem', 'O que aconteceu', 'Aparelho', 'IP'], logs.map(linhaLog), 'Nada registrado com esse filtro.');
    $('#log-mais').hidden = !r.mais;
  } catch (err) { $('#log-list').innerHTML = `<p class="empty err-txt">${esc(err.message)}</p>`; }
}
seg($('#log-f'), (f) => { logTipo = f; carregarLogs(true); });
$('#log-dev').addEventListener('change', () => carregarLogs(true));
let tLog;
$('#log-q').addEventListener('input', () => { clearTimeout(tLog); tLog = setTimeout(() => carregarLogs(true), 300); });
$('#log-mais').addEventListener('click', () => carregarLogs(false));
$('#log-list').addEventListener('click', (e) => {
  const ap = e.target.closest('[data-ap]');
  if (ap) return openDev(devByMac(ap.dataset.ap), 'hist');
  const tr = e.target.closest('tr[data-i]'); if (tr) tr.classList.toggle('aberto');
});
$('#log-csv').addEventListener('click', () => {
  if (!logs.length) return aviso('Nada para exportar.');
  const c = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const linhas = [['data', 'origem', 'tipo', 'mensagem', 'aparelho', 'mac', 'ip', 'pais', 'navegador'].join(';')]
    .concat(logs.map((x) => [fmt(x.at), x.origem, x.sub || x.kind, x.msg, x.aparelho, x.mac, x.ip, x.pais, browserOf(x.ua)].map(c).join(';')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv' }));
  a.download = `nexotv-logs-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('#clear-log').addEventListener('click', async () => {
  if (!confirm('Apagar os logs do painel, do site e dos aparelhos?')) return;
  const erros = confirm('Apagar também os erros enviados pelos aparelhos?\n(OK = apagar tudo · Cancelar = manter os erros)');
  try { await api('POST', null, { action: 'clearlog', erros }); aviso('Logs apagados.', 'ok'); carregarLogs(true); carregarAparelhos(); }
  catch (err) { aviso(err.message, 'err'); }
});
$('#logout-all').addEventListener('click', async () => {
  if (!confirm('Encerrar o acesso ao painel em todos os aparelhos (inclusive este)?')) return;
  await api('POST', null, { action: 'logoutall' }).catch(() => {});
  show('login');
});

// a CSP não deixa usar style="" no HTML gerado: larguras das barras vêm de data-w
new MutationObserver(() => $$('[data-w]').forEach((el) => { el.style.width = el.dataset.w + '%'; delete el.dataset.w; }))
  .observe(document.body, { childList: true, subtree: true });

boot();
