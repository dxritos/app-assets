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
    at(1080, 646, 'width:720px;text-align:center;font-size:34px;font-weight:700;color:#B39DFF', 'nexotv.farias.app.br') +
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
      step(420, 1, 'Escaneie o QR code com o celular', 'ou acesse nexotv.farias.app.br') +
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

// ---------- Peças comuns ----------
const KW = { ok: 64, lr: 76, ud: 76, star: 52, back: 64, play: 76, ffrew: 84 };
const hints = (x, y, list, vert = false, fs = 21) => at(x, y, `display:flex;${vert ? 'flex-direction:column;gap:18px' : 'gap:36px'};align-items:flex-start`,
  list.map(([k, t]) => `<div style="display:flex;align-items:center;gap:14px"><img src="${src('key_' + k + '.png')}" style="width:${KW[k]}px;height:40px"><span style="font-size:${fs}px;color:#B8C0D4">${t}</span></div>`).join(''));
function catPanel(section, info, cats, focus, sel) {
  let list = '';
  cats.forEach(([name, count, star], i) => {
    const y = 200 + i * 72, f = i === focus, s2 = i === sel && !f;
    list += at(24, y, `width:412px;height:64px;background:${f ? '#7C5CFF' : s2 ? '#1C1E2A' : 'transparent'};display:flex;align-items:center`,
      `${s2 ? '<div style="width:6px;height:64px;background:#8B6CFF"></div>' : ''}
       ${star ? `<img src="${src('ic_star_cat.png')}" style="width:36px;height:36px;margin-left:${s2 ? 16 : 22}px">` : ''}
       <div style="flex:1;margin-left:${star ? 14 : s2 ? 20 : 26}px;font-size:27px;color:${f || s2 ? '#fff' : '#C9CED9'}">${name}</div>
       <div style="margin-right:20px;font-size:22px;color:${f ? '#E6E0FF' : '#6A6F7C'}">${count}</div>`);
  });
  return at(0, 0, 'width:460px;height:1080px;background:#0F1118') + img(460, 0, 40, 1080, 'shadow_r.png') + img(44, 44, 175, 50, 'logo.png') +
    at(44, 124, 'font-size:22px;font-weight:700;color:#9B85FF', section) + at(44, 154, 'font-size:22px;color:#6A6F7C', info) + list +
    hints(44, 1016, [['ok', 'Abrir'], ['star', 'Menu']]);
}
const searchBar = (w, text, focus = false) => at(520, 40, `width:${w}px;height:64px;background:${focus ? '#7C5CFF' : '#161922'};display:flex;align-items:center`,
  `<img src="${src('ic_search.png')}" style="width:40px;height:40px;margin-left:18px"><span style="margin-left:14px;font-size:26px;color:${focus ? '#fff' : '#7D8396'}">${text}</span>`);

// ---------- TV ao vivo: lista + miniplayer ----------
function live() {
  const cats = [['Favoritos', '6', 1], ['Abertos', '42'], ['Esportes', '58'], ['Notícias', '21'], ['Filmes e Séries', '64'], ['Infantil', '33'], ['Documentários', '18'], ['Música', '15'], ['Variedades', '27'], ['Internacionais', '96'], ['24 Horas', '120']];
  const ch = ['Esporte Total HD', 'Arena Sports', 'Gol TV', 'Fight Club', 'Motor+', 'Tênis 24', 'Liga Max', 'Esporte 2', 'Radical'];
  let rows = '';
  ch.forEach((n, i) => {
    const y = 220 + i * 92, f = i === 5, play = i === 5, fav = i === 2 || i === 5;
    const [g1, g2] = hue(i).split(',');
    rows += at(500, y, `width:580px;height:84px;background:${f ? '#7C5CFF' : '#12141B'};display:flex;align-items:center;position:absolute`,
      `${play && !f ? '<div style="position:absolute;left:0;top:0;width:6px;height:84px;background:#59D499"></div>' : ''}
       <div style="width:60px;margin-left:14px;text-align:center;font-size:24px;font-weight:700;color:${f ? '#E6E0FF' : '#6A6F7C'}">${i + 1}</div>
       <div style="margin-left:8px;width:96px;height:60px;background:${f ? 'rgba(255,255,255,.15)' : '#1D2030'};display:flex;align-items:center;justify-content:center"><div style="padding:4px 8px;border-radius:6px;background:linear-gradient(135deg,${g1},${g2});font-size:13px;font-weight:800">${n.split(' ')[0].toUpperCase()}</div></div>
       <div style="flex:1;margin-left:18px;font-size:27px;color:${f ? '#fff' : '#E4E7EE'}">${n}</div>
       ${fav ? `<img src="${src('ic_star.png')}" style="width:32px;height:32px;margin-right:20px">` : ''}`);
  });
  const video = `<div style="width:770px;height:433px;background:radial-gradient(600px 300px at 60% 40%,#1E6B3A,#0B2414 70%);position:relative;overflow:hidden">
    <div style="position:absolute;left:180px;top:90px;width:410px;height:250px;border:3px solid rgba(255,255,255,.3)"></div>
    <div style="position:absolute;left:383px;top:90px;width:3px;height:250px;background:rgba(255,255,255,.3)"></div></div>`;
  return at(0, 0, 'width:1920px;height:1080px;background:#0A0B10') + catPanel('TV AO VIVO', '128 categorias', cats, 2, 2) +
    searchBar(580, 'Pesquisar em TV ao Vivo') +
    at(520, 128, 'font-size:38px;font-weight:700', 'Esportes') + at(520, 176, 'font-size:22px;color:#6A6F7C', '58 itens') + rows +
    at(1110, 40, '', video) +
    at(1110, 498, 'width:108px;height:34px;background:#FF4D6D;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700', 'AO VIVO') +
    at(1110, 542, 'font-size:36px;font-weight:700', 'Tênis 24') + at(1110, 590, 'font-size:24px;color:#8A90A2', 'Canal 6  ·  Esportes') +
    at(1110, 644, 'width:770px;height:1px;background:#262935') + at(1110, 670, 'font-size:20px;font-weight:700;color:#6A6F7C', 'COMO USAR') +
    hints(1110, 712, [['ok', 'Assistir aqui  ·  OK de novo: tela cheia'], ['star', 'Favoritar / remover canal'], ['lr', 'Ir da lista para o miniplayer'], ['back', 'Voltar']], true, 23);
}

// ---------- Filmes: grade ----------
function vod() {
  const cats = [['Favoritos', '3', 1], ['Lançamentos', '412'], ['Ação', '236'], ['Aventura', '198'], ['Animação', '154'], ['Comédia', '301'], ['Drama', '388'], ['Ficção Científica', '97'], ['Suspense', '176'], ['Terror', '143'], ['Nacionais', '88']];
  const mv = ['Horizonte Final', 'Código Vermelho', 'A Última Fuga', 'Tempestade', 'Operação Noite', 'Fogo Cruzado', 'Velocidade', 'O Resgate', 'Zona Proibida', 'Alvo Duplo', 'Linha de Frente', 'Contra-Ataque'];
  let grid = '';
  mv.forEach((n, i) => {
    const c = i % 6, r = Math.floor(i / 6), x = 520 + c * 220, y = 226 + r * 381, f = i === 2, fav = i === 4;
    const [g1, g2] = hue(i + 3).split(',');
    grid += at(x, y, '', `<div style="position:absolute;width:200px;height:305px;${f ? 'transform:scale(1.06);' : ''}background:linear-gradient(170deg,${g1},${g2} 80%);${f ? 'box-shadow:inset 0 0 0 5px #fff;' : ''}display:flex;align-items:flex-end;padding:16px;font-weight:800;font-size:24px;line-height:1.1">${n}
      ${fav ? `<img src="${src('ic_star.png')}" style="position:absolute;right:10px;top:10px;width:36px;height:36px">` : ''}</div>
      <div style="position:absolute;top:315px;width:200px;text-align:center;font-size:22px;color:${f ? '#fff' : '#8E95A6'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${n}</div>`);
  });
  return at(0, 0, 'width:1920px;height:1080px;background:#0A0B10') + catPanel('FILMES', '42 categorias  ·  8.912 itens', cats, 1, 2) +
    searchBar(1300, 'Pesquisar em Filmes') +
    at(520, 128, 'font-size:38px;font-weight:700', 'Ação') + at(520, 176, 'font-size:22px;color:#6A6F7C', '236 itens') + grid +
    hints(520, 1016, [['ok', 'Detalhes'], ['star', 'Favoritar'], ['back', 'Voltar']]);
}

// ---------- Detalhes do filme ----------
function details() {
  const poster = 'linear-gradient(170deg,#E2B714,#6B5207 80%)';
  const btn = (x, t, f) => at(x, 700, `height:76px;padding:0 44px;display:flex;align-items:center;font-size:28px;font-weight:700;background:${f ? '#fff' : 'rgba(255,255,255,.12)'};color:${f ? '#0B0B0C' : '#fff'}`, t);
  return at(0, 0, `width:1920px;height:1080px;background:${poster};opacity:.28`) + img(0, 0, 1920, 1080, 'fade.png') +
    at(100, 120, `width:400px;height:600px;background:${poster};display:flex;align-items:flex-end;padding:28px;font-weight:800;font-size:44px;line-height:1.05`, 'A Última<br>Fuga') +
    at(580, 120, 'font-size:24px;font-weight:700;color:#9B85FF', 'FILME') +
    at(580, 158, 'font-size:60px;font-weight:700', 'A Última Fuga') +
    at(580, 300, 'font-size:28px;color:#B8C0D4', '2025   ·   1h 58min   ·   Nota 7.8   ·   Ação, Suspense') +
    at(580, 360, 'width:1200px;font-size:29px;line-height:1.45;color:#C9CED9', 'Um ex-piloto é forçado a atravessar o país em uma única noite para salvar a filha, enquanto é perseguido por uma organização que sabe cada um dos seus passos.') +
    at(580, 600, 'width:1200px;font-size:24px;color:#7D8396', 'Direção: M. Andrade     Elenco: R. Costa, L. Prado, J. Mendes') +
    btn(580, 'Continuar 42:17', true) + btn(940, 'Do início', false) + btn(1206, 'Favoritar', false) +
    at(580, 800, 'font-size:24px;color:#8A90A2', 'Você parou em 42:17.') +
    hints(100, 1000, [['lr', 'Escolher'], ['ok', 'Confirmar'], ['star', 'Favoritar'], ['back', 'Voltar']], false, 22);
}

// ---------- Player de filme ----------
function vodPlayer() {
  const btns = [['pl_rew', 0], ['pl_pause', 1], ['pl_fwd', 0], ['pl_restart', 0], ['pl_sub', 0], ['pl_audio', 0], ['pl_next', 0]];
  const total = btns.length * 80 + (btns.length - 1) * 28;
  let x = (1920 - total) / 2, b = '';
  btns.forEach(([ic, f], i) => { b += at(x, 906, `width:80px;height:80px;background:${i === 4 ? '#8B6CFF' : 'rgba(255,255,255,.12)'}`, `<img src="${src(ic + '.png')}" style="margin:12px;width:56px;height:56px">`); x += 108; });
  const w = Math.round(1720 * 0.36);
  return at(0, 0, 'width:1920px;height:1080px;background:linear-gradient(160deg,#3a2a1a,#120c08 60%,#000)') +
    at(700, 260, 'width:520px;height:300px;border-radius:50%;background:radial-gradient(#7a5530,transparent 70%);opacity:.6') +
    img(0, 0, 1920, 260, 'grad_top.png') + at(100, 60, 'font-size:44px;font-weight:700', 'Cidade Oculta') +
    at(100, 118, 'font-size:26px;color:#B8C0D4', 'Episódio 3 de 8') + at(1420, 64, 'width:400px;text-align:right;font-size:36px;font-weight:700', '21:42') +
    img(0, 680, 1920, 400, 'osd_grad.png') +
    at(100, 860, 'width:1720px;height:8px;background:rgba(255,255,255,.25)') + at(100, 860, `width:${w + 300}px;height:8px;background:rgba(255,255,255,.4)`) +
    at(100, 860, `width:${w}px;height:8px;background:#8B6CFF`) + at(100 + w - 12, 852, 'width:24px;height:24px;background:#fff') +
    at(100, 810, 'font-size:26px;font-weight:700', '17:04') + at(1520, 810, 'width:300px;text-align:right;font-size:26px;color:#B8C0D4', '-30:12  /  47:16') + b +
    at(0, 1000, 'width:1920px;text-align:center;font-size:24px', 'Legendas (3)') +
    at(1340, 0, 'width:580px;height:1080px;background:rgba(15,17,24,.95)') + at(1390, 80, 'font-size:40px;font-weight:700', 'Legendas') +
    ['Desligadas', 'Português (BR)', 'Inglês', 'Espanhol'].map((t, i) => at(1380, 170 + i * 70, `width:500px;height:70px;display:flex;align-items:center;padding-left:20px;font-size:28px;${i === 1 ? 'background:#7C5CFF;font-weight:700' : 'color:#C9CED9'}`, t)).join('');
}

// ---------- TV ao vivo em tela cheia ----------
function liveFull() {
  return player().replace('<span style="color:#FF4D6D">●</span> AO VIVO', 'AO VIVO') + `<img class="a" src="${src('ic_star.png')}" style="left:230px;top:924px;width:32px;height:32px">` +
    hints(80, 1000, [['ud', 'Trocar canal'], ['star', 'Favoritar'], ['ok', 'Informações'], ['back', 'Sair da tela cheia']], false, 22);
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
    img(0, 720, 1920, 360, 'osd_grad.png') +
    at(80, 860, 'width:120px;height:96px;background:#7C5CFF;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:700', '6') +
    at(230, 858, 'font-size:48px;font-weight:700', 'Tênis 24') +
    at(276, 922, 'font-size:26px;color:#B8C0D4', '6 de 58') +
    at(1440, 872, 'width:400px;text-align:right;font-size:40px;font-weight:700', '20:47');
}

const pages = [['1_tv_ativacao', device(false)], ['2_tv_minhas_listas', device(true)], ['3_home', home()],
  ['4_tv_ao_vivo_miniplayer', live()], ['5_tv_ao_vivo_tela_cheia', liveFull()], ['6_filmes', vod()], ['7_filme_detalhes', details()], ['8_player_filme_serie', vodPlayer()], ['9_series_episodios', episodes()]];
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
