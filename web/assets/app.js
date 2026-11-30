(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const API = 'api/';
  const views = { login: $('#view-login'), dash: $('#view-dash') };
  const ICON = {
    xtream: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r=".9" fill="currentColor"/></svg>',
    m3u: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke-width="2.6"/></svg>',
    edit: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    del: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>',
    ok: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    err: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
  };
  let playlists = [];
  let editingId = null;

  // ---------- API ----------
  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(API + path, {
      method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch { /* resposta vazia */ }
    if (!res.ok) {
      const e = new Error(data.error || 'Falha de conexão. Tente novamente.');
      e.status = res.status;
      throw e;
    }
    return data;
  }

  // ---------- UI helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function show(name) {
    $('#boot').hidden = true;
    for (const [k, el] of Object.entries(views)) el.hidden = k !== name;
    $('#session').hidden = name !== 'dash';
  }
  function toast(msg, isErr = false) {
    const t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.innerHTML = (isErr ? ICON.err : ICON.ok) + `<span>${esc(msg)}</span>`;
    $('#toasts').replaceChildren(t);
    setTimeout(() => t.remove(), 3200);
  }
  function busy(btn, on, label) {
    if (on) {
      btn.dataset.label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner spinner-sm" aria-hidden="true"></span>${label}`;
    } else {
      btn.disabled = false;
      if (btn.dataset.label !== undefined) { btn.innerHTML = btn.dataset.label; delete btn.dataset.label; }
    }
  }
  function host(u) { try { return new URL(u).host; } catch { return u; } }
  function ago(ts) {
    if (!ts) return 'nunca';
    const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
    if (s < 60) return 'agora';
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    return `há ${Math.floor(s / 86400)} d`;
  }

  // ---------- Login ----------
  const macInput = $('#mac');
  const keyInput = $('#key');
  function formatMac(v) {
    const hex = v.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12);
    return hex.match(/.{1,2}/g)?.join(':') ?? '';
  }
  macInput.addEventListener('input', () => {
    macInput.value = formatMac(macInput.value);
    macInput.removeAttribute('aria-invalid');
  });
  keyInput.addEventListener('input', () => {
    keyInput.value = keyInput.value.replace(/\D/g, '').slice(0, 6);
    keyInput.removeAttribute('aria-invalid');
  });
  $('#toggle-key').addEventListener('click', (e) => {
    const b = e.currentTarget;
    const on = keyInput.type === 'password';
    keyInput.type = on ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Ocultar senha' : 'Mostrar senha');
  });

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#login-error');
    err.textContent = '';
    const mac = formatMac(macInput.value);
    const key = keyInput.value;
    if (mac.length !== 17) { macInput.setAttribute('aria-invalid', 'true'); err.textContent = 'Digite o MAC completo (12 caracteres).'; macInput.focus(); return; }
    if (!/^\d{6}$/.test(key)) { keyInput.setAttribute('aria-invalid', 'true'); err.textContent = 'A senha do dispositivo tem 6 dígitos.'; keyInput.focus(); return; }
    const btn = $('#login-btn');
    busy(btn, true, 'Entrando…');
    try {
      const d = await api('auth.php', { method: 'POST', body: { mac, key } });
      enterDash(d.mac, d.lastSeen);
    } catch (ex) {
      err.textContent = ex.message;
      if (ex.status === 404) macInput.setAttribute('aria-invalid', 'true');
      if (ex.status === 401) keyInput.setAttribute('aria-invalid', 'true');
    } finally {
      busy(btn, false);
    }
  });

  $('#logout').addEventListener('click', async () => {
    try { await api('auth.php', { method: 'DELETE' }); } catch { /* ignora */ }
    keyInput.value = '';
    show('login');
  });

  // ---------- Dashboard ----------
  async function enterDash(mac, lastSeen) {
    $('#session-mac').textContent = mac;
    $('#session-mac').title = 'MAC do dispositivo';
    setStatus(lastSeen);
    show('dash');
    try {
      const d = await api('playlists.php');
      playlists = d.playlists;
      render();
    } catch (ex) { handleErr(ex); }
  }
  function setStatus(lastSeen) {
    const el = $('#device-status');
    if (lastSeen === undefined) { el.textContent = 'Dispositivo conectado'; return; }
    const online = Date.now() / 1000 - lastSeen < 120;
    el.textContent = online ? 'TV online agora' : `TV vista ${ago(lastSeen)}`;
    el.previousElementSibling.className = 'dot ' + (online ? 'dot-live' : 'dot-off');
  }
  function render() {
    const ul = $('#plist');
    $('#empty').hidden = playlists.length > 0;
    $('#add-btn').hidden = playlists.length === 0;
    ul.innerHTML = playlists.map((p) => {
      const meta = p.type === 'm3u' ? host(p.url) : `${host(p.dns)} · ${p.user}`;
      return `<li class="pitem">
        <span class="picon ${p.type}">${ICON[p.type]}</span>
        <div class="pbody">
          <div class="pname"><b>${esc(p.name)}</b><span class="badge ${p.type}">${p.type === 'm3u' ? 'M3U' : 'Xtream'}</span></div>
          <div class="pmeta">${esc(meta)}</div>
        </div>
        <div class="pactions">
          <button class="icon-btn" type="button" data-edit="${p.id}" aria-label="Editar ${esc(p.name)}">${ICON.edit}</button>
          <button class="icon-btn danger" type="button" data-del="${p.id}" aria-label="Excluir ${esc(p.name)}">${ICON.del}</button>
        </div>
      </li>`;
    }).join('');
  }
  $('#plist').addEventListener('click', (e) => {
    const ed = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-del]');
    if (ed) openEditor(playlists.find((p) => p.id === +ed.dataset.edit));
    if (del) askDelete(playlists.find((p) => p.id === +del.dataset.del));
  });
  function handleErr(ex) {
    if (ex.status === 401) { show('login'); toast(ex.message, true); return; }
    toast(ex.message, true);
  }

  // ---------- Editor ----------
  const editor = $('#editor');
  const form = $('#editor-form');
  const typeOf = () => form.elements.type.value;
  function syncType() {
    for (const el of form.querySelectorAll('[data-type]')) el.hidden = el.dataset.type !== typeOf();
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'type') syncType(); });
  function openEditor(p) {
    editingId = p?.id ?? null;
    form.reset();
    $('#editor-error').textContent = '';
    $('#editor-title').textContent = p ? 'Editar lista' : 'Nova lista';
    $('#save-btn').textContent = p ? 'Salvar alterações' : 'Salvar lista';
    if (p) {
      form.elements.type.value = p.type;
      form.elements.name.value = p.name;
      form.elements.url.value = p.url;
      form.elements.dns.value = p.dns;
      form.elements.user.value = p.user;
      form.elements.pass.value = p.pass;
    }
    syncType();
    editor.showModal();
    if (matchMedia('(pointer: fine)').matches) form.elements.name.focus();
  }
  $('#add-btn').addEventListener('click', () => openEditor());
  $('#empty-add').addEventListener('click', () => openEditor());
  for (const d of [editor, $('#confirm')]) {
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#editor-error');
    err.textContent = '';
    const f = form.elements;
    const body = { type: typeOf(), name: f.name.value.trim(), url: f.url.value.trim(), dns: f.dns.value.trim(), user: f.user.value.trim(), pass: f.pass.value.trim() };
    if (!body.name) { err.textContent = 'Dê um nome à lista.'; f.name.focus(); return; }
    if (body.type === 'm3u' && !body.url) { err.textContent = 'Informe a URL da lista.'; f.url.focus(); return; }
    if (body.type === 'xtream' && (!body.dns || !body.user || !body.pass)) { err.textContent = 'Preencha DNS, usuário e senha.'; return; }
    if (editingId) body.id = editingId;
    const btn = $('#save-btn');
    busy(btn, true, 'Salvando…');
    try {
      const d = await api('playlists.php', { method: editingId ? 'PUT' : 'POST', body });
      playlists = d.playlists;
      render();
      editor.close();
      toast(editingId ? 'Lista atualizada. A TV recebe em instantes.' : 'Lista adicionada. A TV recebe em instantes.');
    } catch (ex) {
      if (ex.status === 401) { editor.close(); handleErr(ex); } else err.textContent = ex.message;
    } finally {
      busy(btn, false);
    }
  });

  // ---------- Excluir ----------
  let deleting = null;
  function askDelete(p) {
    deleting = p;
    $('#confirm-text').textContent = `“${p.name}” será removida da TV.`;
    $('#confirm').showModal();
  }
  $('#confirm-ok').addEventListener('click', async () => {
    const btn = $('#confirm-ok');
    busy(btn, true, 'Excluindo…');
    try {
      const d = await api('playlists.php?id=' + deleting.id, { method: 'DELETE' });
      playlists = d.playlists;
      render();
      $('#confirm').close();
      toast('Lista excluída.');
    } catch (ex) { $('#confirm').close(); handleErr(ex); }
    finally { busy(btn, false); }
  });

  // ---------- Boot ----------
  (async () => {
    const qs = new URLSearchParams(location.search);
    if (qs.get('mac')) macInput.value = formatMac(qs.get('mac'));
    try {
      const d = await api('auth.php');
      enterDash(d.mac, d.lastSeen);
    } catch {
      show('login');
    }
  })();
})();
