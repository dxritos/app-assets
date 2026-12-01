// Gera os PNGs de images/ (rode: node tools/gen_images.js)
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'images');
const A = '#7C5CFF', BG = '#0B0F1A';
const font = `font-family:Inter,sans-serif;`;
const logoSvg = (s = 1) => `<div style="display:flex;align-items:center;gap:${22*s}px;${font}">
  <div style="width:${100*s}px;height:${100*s}px;border-radius:${26*s}px;background:linear-gradient(135deg,#9B7BFF,#5B3CF0);display:flex;align-items:center;justify-content:center;box-shadow:0 ${8*s}px ${30*s}px rgba(124,92,255,.45)">
    <svg width="${46*s}" height="${46*s}" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="#fff"/></svg></div>
  <div style="font-weight:800;font-size:${78*s}px;color:#fff;letter-spacing:-${2*s}px">Play<span style="color:#9B7BFF">TV</span></div></div>`;
const icons = {
  live: '<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="M8 2.5l4 3.5 4-3.5"/><circle cx="17.5" cy="10" r=".6" fill="#fff"/>',
  vod: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
  series: '<rect x="2.5" y="7" width="15" height="12" rx="2"/><path d="M6 4h13a2 2 0 0 1 2 2v9"/><path d="M8.5 10.5v5l4-2.5z" fill="#fff"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 8l-4 4 4 4M5 12h11"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const tiles = { live: ['#FF4D6D', '#FF8A3D'], vod: ['#8B5CFF', '#4B6BFF'], series: ['#12B5A6', '#2BD47E'], logout: ['#3A445E', '#232B40'], settings: ['#3A445E', '#232B40'] };
const jobs = [
  ['login_bg.jpg', 1920, 1080, `<div style="width:1920px;height:1080px;background:radial-gradient(900px 700px at 15% 30%,rgba(124,92,255,.28),transparent 70%),radial-gradient(700px 600px at 80% 90%,rgba(0,194,255,.12),transparent 70%),${BG}"></div>`, false],
  ['home_bg.jpg', 1920, 1080, `<div style="width:1920px;height:1080px;background:radial-gradient(1100px 600px at 85% 0%,rgba(124,92,255,.25),transparent 70%),radial-gradient(800px 500px at 0% 100%,rgba(255,77,109,.10),transparent 70%),${BG}"></div>`, false],
  ['fade.png', 480, 270, `<div style="width:480px;height:270px;background:linear-gradient(90deg,${BG} 0%,rgba(11,15,26,.85) 45%,rgba(11,15,26,.6) 100%),linear-gradient(0deg,${BG},transparent 60%)"></div>`],
  ['osd_grad.png', 1920, 320, `<div style="width:1920px;height:320px;background:linear-gradient(0deg,rgba(0,0,0,.92),rgba(0,0,0,0))"></div>`],
  ['focus_accent.png', 480, 62, `<div style="width:480px;height:62px;border-radius:12px;background:${A}"></div>`],
  ['focus_dim.png', 480, 62, `<div style="width:480px;height:62px;border-radius:12px;background:rgba(124,92,255,.22)"></div>`],
  ['placeholder.png', 280, 170, `<div style="width:280px;height:170px;background:#1A2235;display:flex;align-items:center;justify-content:center"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#3A445E" stroke-width="1.6"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M10 9.5v5l4-2.5z" fill="#3A445E"/></svg></div>`, false],
  ['spinner.png', 96, 96, `<svg width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="38" stroke="rgba(255,255,255,.12)" stroke-width="9" fill="none"/><path d="M48 10a38 38 0 0 1 38 38" stroke="${A}" stroke-width="9" stroke-linecap="round" fill="none"/></svg>`],
];
for (const [k, svg] of Object.entries(icons))
  jobs.push([`ic_${k}.png`, 140, 140, `<svg width="140" height="140" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`]);
for (const [k, [a, b]] of Object.entries(tiles))
  jobs.push([`tile_${k}.png`, 400, 460, `<div style="width:400px;height:460px;border-radius:28px;background:linear-gradient(150deg,${a},${b});box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)"></div>`]);

// ---------- Ícones de teclas (pílulas) e do player ----------
const pill = (w, inner) => `<div style="width:${w}px;height:40px;border-radius:10px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 2px rgba(255,255,255,.38);display:flex;align-items:center;justify-content:center;gap:6px;color:#fff;font:700 19px Inter,sans-serif">${inner}</div>`;
const tri = (rot, s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 10 10" style="transform:rotate(${rot}deg)"><path d="M2 1l7 4-7 4z" fill="#fff"/></svg>`;
const ico = (d, s = 22, sw = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const keys = {
  ok: [64, 'OK'],
  lr: [76, tri(180) + tri(0)],
  ud: [76, tri(-90) + tri(90)],
  star: [52, ico('<path d="M12 4v16M5 8l14 8M19 8L5 16"/>', 22, 2.6)],
  back: [64, ico('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>')],
  play: [76, tri(0) + ico('<path d="M9 5v14M15 5v14"/>', 18, 3)],
  yellow: [52, '<div style="width:26px;height:16px;border-radius:6px;background:#F5C518"></div>'],
  red: [52, '<div style="width:26px;height:16px;border-radius:6px;background:#E5484D"></div>'],
  green: [52, '<div style="width:26px;height:16px;border-radius:6px;background:#2BB673"></div>'],
  blue: [52, '<div style="width:26px;height:16px;border-radius:6px;background:#2F7BF5"></div>'],
  ffrew: [84, tri(180, 12) + tri(180, 12) + '&nbsp;' + tri(0, 12) + tri(0, 12)],
};
for (const [k, [w, inner]] of Object.entries(keys)) jobs.push([`key_${k}.png`, w, 40, pill(w, inner)]);
const big = (d, s = 56, sw = 1.8) => `<div style="width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center">${ico(d, s - 8, sw)}</div>`;
const T = (t) => `<text x="12" y="15.6" text-anchor="middle" font-size="6.6" font-weight="700" fill="#fff" stroke="none" font-family="Poppins, Inter, sans-serif">${t}</text>`;
const pl = {
  play: '<path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" fill="#fff" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="#fff" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="#fff" stroke="none"/>',
  rew: '<path d="M4.6 9.2A8 8 0 1 1 4 12"/><path d="M4.4 4.6v4.8h4.8"/>' + T('10'),
  fwd: '<path d="M19.4 9.2A8 8 0 1 0 20 12"/><path d="M19.6 4.6v4.8h-4.8"/>' + T('10'),
  rew30: '<path d="M4.6 9.2A8 8 0 1 1 4 12"/><path d="M4.4 4.6v4.8h4.8"/>' + T('30'),
  fwd30: '<path d="M19.4 9.2A8 8 0 1 0 20 12"/><path d="M19.6 4.6v4.8h-4.8"/>' + T('30'),
  sub: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M7 12.5h4M13 12.5h4M7 15.5h6M15 15.5h2"/>',
  audio: '<path d="M11 5 6.5 9H3.5v6h3l4.5 4z" fill="#fff" fill-opacity=".15"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.2a8.5 8.5 0 0 1 0 11.6"/>',
  next: '<path d="M5 5.6v12.8a.9.9 0 0 0 1.4.75L16 12.75a.9.9 0 0 0 0-1.5L6.4 4.85A.9.9 0 0 0 5 5.6z" fill="#fff" stroke="none"/><path d="M19.5 5v14" stroke-width="2.4"/>',
  prev: '<path d="M19 5.6v12.8a.9.9 0 0 1-1.4.75L8 12.75a.9.9 0 0 1 0-1.5l9.6-6.4A.9.9 0 0 1 19 5.6z" fill="#fff" stroke="none"/><path d="M4.5 5v14" stroke-width="2.4"/>',
  restart: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4.5H8"/><path d="M10.5 9.5v5l4-2.5z" fill="#fff" stroke="none"/>',
};
for (const [k, d] of Object.entries(pl)) jobs.push([`pl_${k}.png`, 56, 56, big(d)]);
jobs.push(['ic_search.png', 80, 80, `<div style="width:80px;height:80px;display:flex;align-items:center;justify-content:center">${ico('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 60, 2.4)}</div>`]);
jobs.push(['ic_star.png', 80, 80, `<svg width="80" height="80" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="#FFC533"/></svg>`]);
jobs.push(['ic_star_cat.png', 80, 80, `<svg width="80" height="80" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="none" stroke="#FFC533" stroke-width="2"/></svg>`]);
jobs.push(['tile_ring.png', 400, 460, `<div style="width:400px;height:460px;border-radius:34px;box-shadow:inset 0 0 0 6px #fff"></div>`]);
jobs.push(['ic_all_cat.png', 80, 80, `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#B39DFF" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>`]);
jobs.push(['clock_pill.png', 340, 72, `<div style="width:340px;height:72px;border-radius:36px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.10)"></div>`]);
jobs.push(['knob.png', 30, 30, `<div style="width:30px;height:30px;border-radius:50%;background:#fff;box-shadow:0 0 0 0 transparent"></div>`]);
jobs.push(['scrub_bubble.png', 140, 56, `<svg width="140" height="56" viewBox="0 0 140 56"><rect x="0" y="0" width="140" height="46" rx="12" fill="#fff"/><path d="M62 46h16l-8 9z" fill="#fff"/></svg>`]);
jobs.push(['btn_vignette.png', 1200, 300, `<div style="width:1200px;height:300px;background:radial-gradient(ellipse 50% 50% at 50% 50%, rgba(0,0,0,.55) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,0) 100%)"></div>`]);
jobs.push(['ic_cw_cat.png', 80, 80, `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#59D499" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`]);
jobs.push(['ic_search_cat.png', 80, 80, `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#C9CED9" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>`]);
jobs.push(['search_box.png', 412, 56, `<div style="width:412px;height:56px;border-radius:14px;background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(255,255,255,.04));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14), inset 0 2px 6px rgba(0,0,0,.45)"></div>`]);
jobs.push(['search_box_on.png', 412, 56, `<div style="width:412px;height:56px;border-radius:14px;background:rgba(124,92,255,.16);box-shadow:inset 0 0 0 2px #8B6CFF, 0 0 18px rgba(124,92,255,.35)"></div>`]);
for (const w of [580, 1300]) {
  jobs.push([`search_box_${w}.png`, w, 60, `<div style="width:${w}px;height:60px;border-radius:14px;background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(255,255,255,.04));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14), inset 0 2px 6px rgba(0,0,0,.45)"></div>`]);
  jobs.push([`search_box_on_${w}.png`, w, 60, `<div style="width:${w}px;height:60px;border-radius:14px;background:rgba(124,92,255,.16);box-shadow:inset 0 0 0 2px #8B6CFF, 0 0 18px rgba(124,92,255,.35)"></div>`]);
}
// Cards de categoria (modo cards)
jobs.push(['cat_card.png', 412, 76, `<div style="width:412px;height:76px;border-radius:14px;background:rgba(255,255,255,.035);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.09)"></div>`]);
jobs.push(['cat_sel.png', 412, 76, `<div style="width:412px;height:76px;border-radius:14px;background:rgba(124,92,255,.14);box-shadow:inset 0 0 0 1.5px rgba(139,108,255,.55)"></div>`]);
jobs.push(['cat_focus.png', 412, 76, `<div style="width:412px;height:76px;border-radius:14px;background:linear-gradient(100deg,#8467FF 0%,#5E3FE6 100%);box-shadow:inset 0 0 0 2px rgba(196,180,255,.75), inset 0 1px 0 rgba(255,255,255,.35)"></div>`]);
jobs.push(['search_box_cat.png', 412, 60, `<div style="width:412px;height:60px;border-radius:14px;background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(255,255,255,.04));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.16), inset 0 2px 6px rgba(0,0,0,.45)"></div>`]);
jobs.push(['search_box_cat_on.png', 412, 60, `<div style="width:412px;height:60px;border-radius:14px;background:rgba(124,92,255,.16);box-shadow:inset 0 0 0 2px #8B6CFF"></div>`]);
// Miniplayer: fundo com degradê e moldura arredondada (cantos pintados na cor do fundo)
jobs.push(['pv_bg.png', 748, 421, `<div style="width:748px;height:421px;background:radial-gradient(500px 300px at 20% 90%, rgba(124,92,255,.22), transparent 70%),radial-gradient(500px 300px at 90% 10%, rgba(20,140,140,.20), transparent 70%),#0b0d15"></div>`]);
jobs.push(['pv_frame.png', 764, 437, `<div style="width:764px;height:437px;position:relative"><div style="position:absolute;inset:0;border-radius:24px;box-shadow:0 0 0 40px #0A0B10, 0 0 26px rgba(124,92,255,.45);"></div><div style="position:absolute;inset:0;border-radius:24px;box-shadow:inset 0 0 0 2px rgba(190,175,255,.55)"></div></div>`]);
jobs.push(['pv_frame_on.png', 764, 437, `<div style="width:764px;height:437px;position:relative"><div style="position:absolute;inset:0;border-radius:24px;box-shadow:0 0 0 40px #0A0B10, 0 0 30px rgba(124,92,255,.8);"></div><div style="position:absolute;inset:0;border-radius:24px;box-shadow:inset 0 0 0 4px #ffffff"></div></div>`]);
jobs.push(['empty_pick2.png', 128, 128, `<div style="width:128px;height:128px;display:flex;align-items:center;justify-content:center"><div style="width:120px;height:120px;border-radius:26px;background:linear-gradient(160deg,#2a2f45,#171a26);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18), 0 0 22px rgba(124,92,255,.35);display:flex;align-items:center;justify-content:center"><svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#9B85FF" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/></svg></div></div>`]);
// Cards em várias larguras (cantos não deformam)
const cardCss = {
  card: 'background:rgba(255,255,255,.035);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.09)',
  sel: 'background:rgba(124,92,255,.14);box-shadow:inset 0 0 0 1.5px rgba(139,108,255,.55)',
  focus: 'background:linear-gradient(100deg,#8467FF 0%,#5E3FE6 100%);box-shadow:inset 0 0 0 2px rgba(196,180,255,.75), inset 0 1px 0 rgba(255,255,255,.35)',
  cursor: 'background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18)',
};
for (const [w, h] of [[320, 60], [1380, 64], [580, 84], [440, 68], [1220, 76], [488, 68]]) for (const [k, css] of Object.entries(cardCss))
  jobs.push([`card_${k}_${w}.png`, w, h, `<div style="width:${w}px;height:${h}px;border-radius:14px;${css}"></div>`]);
jobs.push(['logo_bg.png', 96, 60, `<div style="width:96px;height:60px;border-radius:10px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)"></div>`]);
// Pôster: cantos arredondados (máscara na cor do fundo) e anel de foco
jobs.push(['poster_mask.png', 200, 305, `<div style="width:200px;height:305px;position:relative;overflow:hidden"><div style="position:absolute;inset:0;border-radius:14px;box-shadow:0 0 0 30px #0A0B10, inset 0 0 0 1.5px rgba(255,255,255,.10)"></div></div>`]);
jobs.push(['poster_ring.png', 200, 305, `<div style="width:200px;height:305px;border-radius:14px;box-shadow:inset 0 0 0 5px #fff, inset 0 0 18px rgba(139,108,255,.6)"></div>`]);
// Botões arredondados (tela de detalhes) em larguras fixas
for (let w = 200; w <= 560; w += 20) {
  jobs.push([`btn_on_${w}.png`, w, 76, `<div style="width:${w}px;height:76px;border-radius:16px;background:#fff;box-shadow:inset 0 -2px 0 rgba(0,0,0,.08)"></div>`]);
  jobs.push([`btn_off_${w}.png`, w, 76, `<div style="width:${w}px;height:76px;border-radius:16px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.16)"></div>`]);
}
// Botões do player (quadrados arredondados)
jobs.push(['plbtn_off.png', 80, 80, `<div style="width:80px;height:80px;border-radius:18px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14)"></div>`]);
jobs.push(['upnext_bg.png', 600, 250, `<div style="width:600px;height:250px;border-radius:22px;background:rgba(15,17,24,.94);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.12)"></div>`]);
jobs.push(['new_badge.png', 116, 34, `<div style="width:116px;height:34px;border-radius:10px;background:#FF4D6D;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>`]);
jobs.push(['ic_bell.png', 64, 64, `<svg width="64" height="64" viewBox="0 0 24 24" fill="#FFD36B" stroke="#FFD36B" stroke-width="1.4" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke-linecap="round"/></svg>`]);
jobs.push(['ic_unstable.png', 56, 56, `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#FFB547" stroke-width="2.2" stroke-linecap="round"><path d="M4 19v-2M9 19v-5M14 19v-8M19 19V7"/><path d="M3 4l18 16" stroke="#FF6B6B"/></svg>`]);
jobs.push(['ic_check.png', 60, 60, `<div style="width:60px;height:60px;border-radius:50%;background:#2BB673;display:flex;align-items:center;justify-content:center"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>`]);
jobs.push(['num_badge.png', 64, 40, `<div style="width:64px;height:40px;border-radius:12px;background:linear-gradient(140deg,#8F73FF,#5E3FE6)"></div>`]);
jobs.push(['plbtn_on.png', 80, 80, `<div style="width:80px;height:80px;border-radius:18px;background:linear-gradient(140deg,#8F73FF,#5E3FE6);box-shadow:inset 0 0 0 2px rgba(205,190,255,.7)"></div>`]);
jobs.push(['fb_bg.png', 120, 120, `<div style="width:120px;height:120px;border-radius:50%;background:rgba(10,11,16,.62);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18)"></div>`]);
jobs.push(['shadow_r.png', 64, 8, `<div style="width:64px;height:8px;background:linear-gradient(90deg,rgba(0,0,0,.75) 0%,rgba(0,0,0,.38) 30%,rgba(0,0,0,.12) 65%,rgba(0,0,0,0) 100%)"></div>`]);
jobs.push(['grad_top.png', 1920, 260, `<div style="width:1920px;height:260px;background:linear-gradient(180deg,rgba(0,0,0,.85),rgba(0,0,0,0))"></div>`]);
jobs.push(['empty_pick.png', 120, 120, `<div style="width:120px;height:120px;border-radius:28px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 2px rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center">${ico('<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke-width="3"/>', 56, 1.8)}</div>`]);

// ---------- Home v2: cards escuros com selo colorido e ícones de traço fino ----------
const homeIcons = {
  live: '<rect x="2.5" y="6.5" width="19" height="13" rx="2.5"/><path d="M8 2.5l4 4 4-4"/><circle cx="12" cy="13" r="2.2" fill="#fff" stroke="none"/><path d="M7.6 9.6a5.6 5.6 0 0 0 0 6.8M16.4 9.6a5.6 5.6 0 0 1 0 6.8"/>',
  vod: '<path d="M4 8.5h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 8.5l1.2-4.3 15 4.3"/><path d="M8.5 5.4l2.4 3.1M13.3 6.8l2.4 3"/>',
  series: '<rect x="3" y="7" width="15" height="12" rx="2"/><path d="M6.5 4h12a2.5 2.5 0 0 1 2.5 2.5V15"/><path d="M9 10.5v5l4.2-2.5z" fill="#fff" stroke="none"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
};
const homeAcc = { live: ['#FF5C7A', '#FF8A3D'], vod: ['#9B7BFF', '#5B6CFF'], series: ['#2DD4BF', '#22C55E'], settings: ['#94A3B8', '#64748B'] };
for (const [k, d] of Object.entries(homeIcons)) {
  const [a, b2] = homeAcc[k];
  // cards/ícones com arte própria vêm de tools/gen_home_art.py (pasta art/)
  if (k !== 'live') jobs.push([`hico_${k}.png`, 120, 120, `<div style="width:120px;height:120px;border-radius:30px;background:linear-gradient(145deg,${a},${b2});box-shadow:inset 0 1px 0 rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center"><svg width="62" height="62" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg></div>`]);
  if (k === 'settings' && !require('fs').existsSync(path.join(OUT, 'hcard_settings.art'))) jobs.push([`hcard_${k}.png`, 376, 436, `<div style="width:376px;height:436px;border-radius:26px;background:radial-gradient(420px 300px at 0% 0%, ${a}38, transparent 70%),linear-gradient(180deg,#171a24,#10121a);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.07)"></div>`]);
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [name, w, h, html, transparent = true] of jobs) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    const jpg = name.endsWith('.jpg');
    await p.screenshot({ path: path.join(OUT, name), type: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 90 } : { omitBackground: transparent }), clip: { x: 0, y: 0, width: w, height: h } });
  }
  await b.close();
  console.log('ok', jobs.length);
})();
