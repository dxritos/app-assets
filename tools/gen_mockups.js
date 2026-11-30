// Renderiza as prévias de cada tela (1920x1080) em mockups/ (rode: node tools/gen_mockups.js)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const IMGDIR = path.join(__dirname, '..', 'images');
const src = (f) => `data:image/${f.endsWith('.jpg') ? 'jpeg' : 'png'};base64,` + fs.readFileSync(path.join(IMGDIR, f)).toString('base64');
const OUT = path.join(__dirname, '..', 'mockups');
const css = `*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#0B0F1A;font-family:Inter,sans-serif;color:#fff;position:relative}
.a{position:absolute}.m{color:#8A93A6}.d{color:#5D6680}.b{font-weight:700}`;
const at = (x, y, s = '', inner = '') => `<div class="a" style="left:${x}px;top:${y}px;${s}">${inner}</div>`;
const img = (x, y, w, h, f, s = '') => `<img class="a" src="${src(f)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${s}">`;
const hue = (i) => [`#FF4D6D,#7A1F3D`, `#4B6BFF,#1E2A6E`, `#12B5A6,#0B4A44`, `#FF8A3D,#7A3A12`, `#8B5CFF,#35207A`, `#E2B714,#6B5207`, `#2BD47E,#0E5A33`, `#00C2FF,#08506B`][i % 8];

// ---------- Ativação / listas (tela inicial da TV) ----------
function device(withLists) {
  const card = at(1080, 90, 'width:720px;height:900px;background:#111214;border-top:2px solid #8B6CFF') +
    at(1080, 140, 'width:720px;text-align:center;font-size:40px;font-weight:700;color:#F4F4F6', 'Gerencie pelo celular') +
    at(1080, 196, 'width:720px;text-align:center;font-size:26px;color:#9C9C9D', 'Escaneie para adicionar ou editar listas') +
    at(1260, 262, 'width:360px;height:360px;background:#fff') + img(1270, 272, 340, 340, 'qr.png') +
    at(1080, 646, 'width:720px;text-align:center;font-size:34px;font-weight:700;color:#B39DFF', 'playtv.farias.app.br') +
    at(1140, 730, 'width:600px;height:1px;background:#242728') +
    at(1140, 760, 'font-size:22px;font-weight:700;color:#6A6B6C;letter-spacing:.06em', 'ENDEREÇO MAC') +
    at(1140, 790, 'font-size:46px;font-weight:700', '7C:E9:41:0B:5A:D2') +
    at(1140, 870, 'font-size:22px;font-weight:700;color:#6A6B6C;letter-spacing:.06em', 'SENHA DO DISPOSITIVO') +
    at(1140, 900, 'font-size:46px;font-weight:700', '482 913');
  let left;
  if (!withLists) {
    const step = (y, n, t, d) => at(120, y, 'display:flex;gap:28px', `<div style="width:56px;height:56px;background:#17181B;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700">${n}</div><div><div style="font-size:32px;font-weight:700;color:#F4F4F6">${t}</div><div style="font-size:26px;color:#9C9C9D">${d}</div></div>`);
    left = at(120, 230, 'font-size:60px;font-weight:700', 'Vamos começar') +
      at(120, 310, 'width:840px;font-size:30px;color:#9C9C9D', 'Adicione suas listas pelo celular. Nada de digitar no controle.') +
      step(420, 1, 'Escaneie o QR code com o celular', 'ou acesse playtv.farias.app.br') +
      step(550, 2, 'Entre com o MAC e a senha ao lado', 'exatamente como aparecem na tela') +
      step(680, 3, 'Adicione sua lista M3U ou Xtream', 'ela aparece aqui automaticamente');
  } else {
    const items = [['XT', 'Casa', 'meuservidor.com:8080  ·  joao123', 'x'], ['M3U', 'Lista da família', 'cdn.exemplo-iptv.com.br', 'm'], ['XT', 'Provedor X', 'provedorx.tv  ·  maria', 'x']];
    left = at(120, 230, 'font-size:60px;font-weight:700', 'Minhas listas') +
      at(120, 310, 'font-size:30px;color:#9C9C9D', 'Escolha uma lista para assistir.') +
      items.map(([ic, n, m, t], i) => {
        const f = i === 0, y = 400 + i * 128;
        return at(120, y, `width:820px;height:112px;background:${f ? '#1A1B1F' : '#111214'};${f ? 'outline:3px solid #8B6CFF;' : ''}`,
          `<div class="a" style="left:24px;top:24px;width:64px;height:64px;background:${t === 'm' ? '#14303F' : '#261F45'};color:${t === 'm' ? '#57C1FF' : '#B39DFF'};display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700">${ic}</div>
           <div class="a b" style="left:112px;top:20px;font-size:34px;color:#F4F4F6">${n}</div>
           <div class="a" style="left:112px;top:66px;font-size:24px;color:#9C9C9D">${m}</div>`);
      }).join('');
  }
  return img(0, 0, 1920, 1080, 'login_bg.jpg') + img(120, 80, 280, 80, 'logo.png') + left +
    at(120, 990, 'display:flex;align-items:center;gap:16px;font-size:24px;color:#6A6B6C', '<span style="width:14px;height:14px;background:#59D499;display:inline-block"></span>Sincronizado · atualiza sozinho a cada 15 s') + card;
}

// ---------- Home ----------
function home() {
  const t = [['live', 'TV ao Vivo', 'Canais em tempo real'], ['vod', 'Filmes', 'Catálogo sob demanda'], ['series', 'Séries', 'Temporadas e episódios'], ['logout', 'Listas', 'Trocar de lista']];
  let tiles = '';
  t.forEach(([id, title, desc], i) => {
    const x = 80 + i * 440, f = i === 0;
    tiles += at(x, 410, `width:400px;height:460px;${f ? 'transform:scale(1.05);' : ''}`,
      `${f ? '<div class="a" style="left:-6px;top:-6px;width:412px;height:472px;border-radius:32px;border:5px solid #fff"></div>' : ''}
       <img class="a" src="${src(`tile_${id}.png`)}" style="left:0;top:0;width:400px;height:460px">
       <img class="a" src="${src(`ic_${id}.png`)}" style="left:130px;top:110px;width:140px;height:140px">
       <div class="a b" style="top:300px;width:400px;text-align:center;font-size:44px">${title}</div>
       <div class="a" style="top:362px;width:400px;text-align:center;font-size:26px;color:rgba(255,255,255,.8)">${desc}</div>`);
  });
  return img(0, 0, 1920, 1080, 'home_bg.jpg') + img(80, 50, 280, 80, 'logo.png') +
    at(1440, 52, 'width:400px;text-align:right;font-size:44px;font-weight:700', '20:45') +
    at(1440, 108, 'width:400px;text-align:right;font-size:24px', '<span class="m">Domingo, 29/11/2026</span>') +
    at(80, 230, 'font-size:60px;font-weight:700', 'Olá, joao123!') +
    at(80, 310, 'font-size:32px', '<span class="m">O que você quer assistir hoje?</span>') + tiles +
    at(80, 960, 'font-size:26px', '<span class="d">Lista: Casa &nbsp;&nbsp;&nbsp; Conta: joao123 &nbsp;&nbsp;&nbsp; Vencimento: 12/05/2027 &nbsp;&nbsp;&nbsp; Conexões: 2</span>');
}

// ---------- Conteúdo (canais / filmes) ----------
function content(kind) {
  const live = kind === 'live';
  const cats = live
    ? ['Abertos', 'Esportes', 'Notícias', 'Filmes e Séries', 'Infantil', 'Documentários', 'Música', 'Variedades', 'Religiosos', 'Internacionais', 'Regionais', '24 Horas']
    : ['Lançamentos', 'Ação', 'Aventura', 'Animação', 'Comédia', 'Drama', 'Ficção Científica', 'Suspense', 'Terror', 'Romance', 'Nacionais', 'Documentários'];
  const sel = 1;
  let list = '';
  cats.forEach((c, i) => {
    const y = 195 + i * 62, f = i === sel;
    list += at(40, y, `width:480px;height:62px;border-radius:12px;background:${f ? '#7C5CFF' : 'transparent'};display:flex;align-items:center;padding:0 22px;font-size:28px;${f ? 'font-weight:700;color:#fff' : 'color:#B8C0D4'}`, c);
  });
  let grid = '';
  if (live) {
    const ch = ['Esporte Total', 'Arena HD', 'Gol TV', 'Fight Club', 'Motor+', 'Tênis 24', 'Liga Max', 'Esporte 2', 'Radical', 'Basquete+', 'Olímpico', 'Futebol Br'];
    ch.forEach((n, i) => {
      const c = i % 4, r = Math.floor(i / 4), x = 620 + c * 304, y = 190 + r * 260, f = i === 5;
      const [g1, g2] = hue(i).split(',');
      grid += at(x, y, `width:280px;height:230px;${f ? 'transform:scale(1.04)' : ''}`,
        `${f ? '<div class="a" style="left:-4px;top:-4px;width:288px;height:178px;background:#7C5CFF"></div>' : ''}
         <div class="a" style="width:280px;height:170px;background:#1A2235;display:flex;align-items:center;justify-content:center">
           <div style="padding:14px 22px;border-radius:14px;background:linear-gradient(135deg,${g1},${g2});font-weight:800;font-size:28px;letter-spacing:-.5px">${n.split(' ')[0].toUpperCase()}</div></div>
         <div class="a" style="top:178px;width:280px;text-align:center;font-size:22px;color:${f ? '#fff' : '#B8C0D4'}">${String(i + 1).padStart(2, '0')} · ${n}</div>`);
    });
  } else {
    const mv = ['Horizonte Final', 'Código Vermelho', 'A Última Fuga', 'Tempestade', 'Operação Noite', 'Fogo Cruzado', 'Velocidade', 'O Resgate', 'Zona Proibida', 'Alvo Duplo', 'Linha de Frente', 'Contra-Ataque'];
    mv.forEach((n, i) => {
      const c = i % 6, r = Math.floor(i / 6), x = 620 + c * 210, y = 190 + r * 370, f = i === 2;
      const [g1, g2] = hue(i + 3).split(',');
      grid += at(x, y, `width:190px;height:340px;${f ? 'transform:scale(1.04)' : ''}`,
        `${f ? '<div class="a" style="left:-4px;top:-4px;width:198px;height:293px;background:#7C5CFF"></div>' : ''}
         <div class="a" style="width:190px;height:285px;background:linear-gradient(170deg,${g1},${g2} 80%);display:flex;align-items:flex-end;padding:16px;font-weight:800;font-size:24px;line-height:1.1">${n}</div>
         <div class="a" style="top:293px;width:190px;text-align:center;font-size:22px;color:${f ? '#fff' : '#B8C0D4'}">${n}</div>`);
    });
  }
  return at(0, 0, 'width:560px;height:1080px;background:#111726') + img(60, 50, 210, 60, 'logo.png') +
    at(60, 150, 'font-size:22px;font-weight:700', '<span class="d">CATEGORIAS</span>') + list +
    at(620, 52, 'font-size:24px;font-weight:700;color:#7C5CFF', live ? 'TV AO VIVO' : 'FILMES') +
    at(620, 86, 'font-size:48px;font-weight:700', cats[sel]) +
    at(1460, 104, 'width:400px;text-align:right;font-size:26px', `<span class="m">${live ? '48' : '236'} itens</span>`) + grid +
    at(620, 1020, 'font-size:22px', '<span class="d">◀ ▶ navegar &nbsp;&nbsp;&nbsp; OK assistir &nbsp;&nbsp;&nbsp; VOLTAR sair</span>');
}

// ---------- Episódios ----------
function episodes() {
  const poster = 'linear-gradient(165deg,#12B5A6,#0B4A44 80%)';
  let seasons = '', eps = '';
  ['Temporada 1', 'Temporada 2', 'Temporada 3'].forEach((s, i) => {
    seasons += at(70, 630 + i * 58, `width:320px;height:58px;border-radius:12px;background:${i === 1 ? 'rgba(124,92,255,.22)' : 'transparent'};display:flex;align-items:center;padding:0 22px;font-size:28px;color:${i === 1 ? '#fff' : '#B8C0D4'};${i === 1 ? 'font-weight:700' : ''}`, s);
  });
  ['O Retorno', 'Sombras do Passado', 'A Aliança', 'Ponto Sem Volta', 'Fronteira', 'Revelações', 'O Cerco', 'Fim de Jogo'].forEach((t, i) => {
    const f = i === 2;
    eps += at(450, 440 + i * 66, `width:1390px;height:66px;border-radius:12px;background:${f ? '#7C5CFF' : 'transparent'};display:flex;align-items:center;padding:0 24px;font-size:30px;color:${f ? '#fff' : '#B8C0D4'};${f ? 'font-weight:700' : ''}`, `E${i + 1} &nbsp;·&nbsp; ${t}`);
  });
  return at(0, 0, `width:1920px;height:1080px;background:${poster};opacity:.18`) + img(0, 0, 1920, 1080, 'fade.png') +
    at(80, 90, `width:300px;height:450px;background:${poster};display:flex;align-items:flex-end;padding:24px;font-weight:800;font-size:38px;line-height:1.05`, 'Cidade<br>Oculta') +
    at(80, 590, 'font-size:22px;font-weight:700', '<span class="d">TEMPORADAS</span>') + seasons +
    at(460, 90, 'font-size:24px;font-weight:700;color:#7C5CFF', 'SÉRIE') +
    at(460, 126, 'font-size:56px;font-weight:700', 'Cidade Oculta') +
    at(460, 205, 'font-size:26px', '<span class="m">2024 &nbsp;·&nbsp; Drama, Suspense &nbsp;·&nbsp; 3 temporada(s)</span>') +
    at(460, 250, 'width:1300px;font-size:28px;color:#B8C0D4;line-height:1.4', 'Uma detetive volta à cidade natal para investigar o desaparecimento do irmão e descobre uma rede de segredos que liga as famílias mais poderosas da região.') +
    at(460, 400, 'font-size:22px;font-weight:700', '<span class="d">EPISÓDIOS</span>') + eps;
}

// ---------- Player ----------
function player() {
  return at(0, 0, 'width:1920px;height:1080px;background:radial-gradient(1200px 700px at 60% 40%,#1E6B3A,#0B2414 60%,#000)') +
    at(0, 0, 'width:1920px;height:1080px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 120px,transparent 120px 240px)') +
    at(560, 300, 'width:800px;height:340px;border:4px solid rgba(255,255,255,.25);border-radius:6px') +
    at(940, 300, 'width:4px;height:340px;background:rgba(255,255,255,.25)') +
    at(880, 400, 'width:140px;height:140px;border:4px solid rgba(255,255,255,.25);border-radius:50%') +
    at(1640, 60, 'padding:10px 18px;background:rgba(0,0,0,.5);border-radius:10px;font-size:26px;font-weight:700', '<span style="color:#FF4D6D">●</span> AO VIVO') +
    img(0, 760, 1920, 320, 'osd_grad.png') +
    at(80, 900, 'width:120px;height:96px;background:#7C5CFF;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:700', '6') +
    at(230, 898, 'font-size:48px;font-weight:700', 'Tênis 24') +
    at(230, 960, 'font-size:26px;color:#B8C0D4', '▲ ▼ trocar canal &nbsp;&nbsp;&nbsp; 6 de 48') +
    at(1440, 912, 'width:400px;text-align:right;font-size:40px;font-weight:700', '20:47');
}

const pages = [['1_tv_ativacao', device(false)], ['2_tv_minhas_listas', device(true)], ['3_home', home()],
  ['4_tv_ao_vivo', content('live')], ['5_filmes', content('vod')], ['6_series_episodios', episodes()], ['7_player', player()]];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [n, html] of pages) {
    await p.setContent(`<html><head><style>${css}</style></head><body>${html}</body></html>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, n + '.png') });
  }
  await b.close();
  console.log('ok');
})();
