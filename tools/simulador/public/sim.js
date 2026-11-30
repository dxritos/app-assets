// Simulador NexoTV: hospeda o brs-engine, ajusta a TV à janela e simula o controle remoto.
(() => {
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  let mode = params.get('mode') || localStorage.getItem('playtv-sim-mode') || 'demo';
  const boot = $('#boot');
  const bootText = $('#bootText');
  const logEl = $('#log');
  let logN = 0;

  // ---------- Encaixe 16:9 ----------
  function fit() {
    const wrap = $('#tvWrap');
    const maxW = wrap.clientWidth;
    const maxH = wrap.clientHeight - 24;
    let w = maxW, h = (w * 9) / 16;
    if (h > maxH) { h = maxH; w = (h * 16) / 9; }
    const tv = $('#tv');
    tv.style.width = `${Math.floor(w)}px`;
  }
  addEventListener('resize', fit);
  fit();

  // ---------- Modo ----------
  for (const b of document.querySelectorAll('.seg button')) {
    b.setAttribute('aria-checked', String(b.dataset.mode === mode));
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      localStorage.setItem('playtv-sim-mode', mode);
      for (const x of document.querySelectorAll('.seg button')) x.setAttribute('aria-checked', String(x === b));
      run();
    });
  }

  // ---------- Log ----------
  function log(text, isErr) {
    const line = document.createElement('div');
    if (isErr) line.className = 'e';
    line.textContent = text;
    logEl.append(line);
    while (logEl.childElementCount > 400) logEl.firstChild.remove();
    logEl.scrollTop = logEl.scrollHeight;
    $('#logCount').textContent = `(${++logN})`;
  }

  // ---------- ID fixo do "aparelho" (MAC/senha estáveis neste notebook) ----------
  let clientId = localStorage.getItem('playtv-sim-client');
  if (!clientId) { clientId = crypto.randomUUID(); localStorage.setItem('playtv-sim-client', clientId); }

  // ---------- Engine ----------
  let ready = false;
  let restarting = false;
  async function init() {
    brs.subscribe('sim', (event, data) => {
      if (event === 'started') { boot.hidden = true; $('#closed').hidden = true; log(`▶ app iniciado (${mode})`); }
      else if (event === 'closed') { log(`■ app encerrado: ${data}`); if (!restarting) $('#closed').hidden = false; }
      else if (event === 'error') { log(`✖ ${data}`, true); }
      else if (event === 'debug') { if (data?.level === 'error' || data?.level === 'warning') log(String(data.content ?? data), data.level === 'error'); }
      else if (event === 'print') { log(String(data).replace(/\n$/, '')); }
    });
    const customKeys = new Map([['NumpadMultiply', 'info'], ['Shift+Digit8', 'info'], ['Space', 'play'], ['F2', 'info']]);
    await brs.initialize(
      {
        developerId: 'playtvsimulador',
        friendlyName: 'NexoTV Simulador',
        deviceModel: '7000X',
        clientId,
        displayMode: '1080p',
        locale: 'pt_BR',
        countryCode: 'BR',
        clockFormat: '24h',
        captionLanguage: 'pt',
        audioLanguage: 'pt',
        corsProxy: `${location.origin}/proxy/`,
        extensions: new Map([[brs.SupportedExtension.SceneGraph, './brs-sg.js']]),
      },
      { debugToConsole: true, customKeys }
    );
    ready = true;
  }

  function syncNote() { $('#demoNote').hidden = mode !== 'demo'; requestAnimationFrame(fit); }

  async function run() {
    syncNote();
    boot.hidden = false;
    bootText.textContent = mode === 'real' ? 'Abrindo com sua conta (nexotv.farias.app.br)…' : 'Abrindo em modo demo…';
    try {
      if (!ready) await init();
      restarting = true;
      try { brs.terminate('EXIT_USER_NAV'); } catch { /* nada rodando */ }
      setTimeout(() => { restarting = false; }, 1500);
      const r = await fetch(`app.zip?mode=${mode}&t=${Date.now()}`);
      if (!r.ok) throw new Error(await r.text());
      const zip = await r.arrayBuffer();
      brs.execute('playtv.zip', zip, { clearDisplayOnExit: false, debugOnCrash: false });
    } catch (e) {
      bootText.textContent = `Erro: ${e.message}`;
      log(`✖ ${e.message}`, true);
    }
  }

  // ---------- Controle remoto na tela ----------
  for (const b of document.querySelectorAll('[data-key]')) {
    b.addEventListener('click', () => {
      brs.sendKeyPress(b.dataset.key);
      b.classList.add('pressed');
      setTimeout(() => b.classList.remove('pressed'), 120);
    });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // não rouba o foco do teclado
  }

  $('#restart').addEventListener('click', run);
  $('#reopen').addEventListener('click', run);
  $('#full').addEventListener('click', () => $('#tv').requestFullscreen?.());
  $('#shot').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `playtv-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    a.href = $('#display').toDataURL('image/png');
    a.click();
  });

  if (!crossOriginIsolated) {
    bootText.textContent = 'Abra pelo servidor do simulador (npm start) — a página precisa de isolamento cross-origin.';
  } else {
    run();
  }
})();
