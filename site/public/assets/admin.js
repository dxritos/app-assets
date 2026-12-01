// Painel do administrador: aparelhos, backups, restauração e cópia de listas.
const $ = (s) => document.querySelector(s);
let devices = [];
let cur = null;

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

async function load() {
  try {
    devices = (await api('GET', { action: 'devices' })).devices;
    $('#dev-count').textContent = `${devices.length} aparelho(s)`;
    $('#dev-list').innerHTML = devices.map((d, i) => `
      <button class="dev" data-i="${i}" type="button">
        <span class="dev-ic">${icon(d.kind)}</span>
        <span><span class="dev-name">${esc(nameOf(d))}</span>${d.pending ? '<span class="tag tag-pend">restauração pendente</span>' : ''}
          <span class="dev-sub mono" style="display:block">${esc(d.mac)}${d.model ? ' · ' + esc(d.model) : ''}</span></span>
        <span class="dev-meta">Visto <b>${ago(d.last_seen)}</b><br>${d.lists} lista(s) · backup ${d.last_backup ? '<b>' + ago(d.last_backup) + '</b>' : '<span class="tag tag-none">nenhum</span>'}</span>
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
  $('#lbl').value = d.label || ''; $('#kind').value = d.kind || 'tv';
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
    $('#bk-list').innerHTML = r.backups.map((b, i) => `
      <div class="bk"><span>${fmt(b.created_at)}${i === 0 ? ' · <b>mais recente</b>' : ''} <span class="muted">(${Math.max(1, Math.round(b.size / 1024))} KB)</span></span>
        <span><a href="/api/admin?action=download&mac=${encodeURIComponent(d.mac)}&id=${b.id}">Baixar</a></span></div>`).join('')
      || '<p class="muted small">Ainda sem backup. A TV envia sozinha quando algo muda.</p>';
    $('#lists').innerHTML = r.lists.length ? r.lists.map((l) => `• ${esc(l.name)} <span class="muted">(${l.type === 'xtream' ? 'Xtream' : 'M3U'})</span>`).join('<br>') : '<span class="muted">Nenhuma lista.</span>';
  } catch (err) { msg($('#dlg-msg'), err.message, 'err'); }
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

boot();
