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
};
const tiles = { live: ['#FF4D6D', '#FF8A3D'], vod: ['#8B5CFF', '#4B6BFF'], series: ['#12B5A6', '#2BD47E'], logout: ['#3A445E', '#232B40'] };
const jobs = [
  ['logo.png', 420, 120, logoSvg(1.0)],
  ['icon_fhd.png', 540, 405, `<div style="width:540px;height:405px;background:radial-gradient(circle at 30% 20%,#2A1F66,${BG} 70%);display:flex;align-items:center;justify-content:center">${logoSvg(0.95)}</div>`, false],
  ['icon_hd.png', 290, 218, `<div style="width:290px;height:218px;background:radial-gradient(circle at 30% 20%,#2A1F66,${BG} 70%);display:flex;align-items:center;justify-content:center">${logoSvg(0.5)}</div>`, false],
  ['splash_fhd.jpg', 1920, 1080, `<div style="width:1920px;height:1080px;background:radial-gradient(circle at 50% 45%,#22195A,${BG} 60%);display:flex;align-items:center;justify-content:center">${logoSvg(1.6)}</div>`, false],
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
