// Teste de canais pedido pelo painel: roda no celular (internet de casa), porque muitos provedores
// recusam o teste vindo do servidor do site. Só roda com o app aberto e só quando o painel pede para este aparelho.
import { AppState, Platform } from 'react-native';
import { aparelho } from './armazem';
import { SITE } from './site';

type ItemJob = { id: string; u: string[] };
type Res = { id: string; ok: boolean; ms: number; d: string; estado: 'ok' | 'fora' | 'indisponivel' };
const RECUSA = new Set([401, 403, 405, 429, 451, 458, 509, 512]);

/** abre o endereço e para assim que chegam os primeiros bytes (canal ao vivo nunca "termina") */
function abrir(url: string, ms = 9000): Promise<{ status: number; texto: string; bytes: number; erro?: string }> {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    let fim = false;
    const acabar = (r: { status: number; texto: string; bytes: number; erro?: string }) => {
      if (fim) return; fim = true; clearTimeout(t);
      try { x.abort(); } catch { /* já fechou */ }
      resolve(r);
    };
    const t = setTimeout(() => acabar({ status: 0, texto: '', bytes: 0, erro: 'timeout' }), ms);
    x.onreadystatechange = () => {
      if (x.readyState >= 2 && x.status >= 400) acabar({ status: x.status, texto: '', bytes: 0 });
    };
    x.onprogress = (e: any) => {
      const txt = String(x.responseText || '');
      // playlist HLS é pequena: espera chegar inteira; vídeo: os primeiros bytes já bastam
      if (txt.startsWith('#EXTM3U')) return;
      const n = Number(e?.loaded) || txt.length;
      if (n > 0) acabar({ status: x.status || 200, texto: txt.slice(0, 64), bytes: n });
    };
    x.onload = () => { const txt = String(x.responseText || ''); acabar({ status: x.status, texto: txt.slice(0, 20000), bytes: txt.length }); };
    x.onerror = () => acabar({ status: 0, texto: '', bytes: 0, erro: 'rede' });
    try {
      x.open('GET', url);
      x.setRequestHeader('Range', 'bytes=0-8191');
      x.send();
    } catch { acabar({ status: 0, texto: '', bytes: 0, erro: 'rede' }); }
  });
}

function resolver(base: string, rel: string) {
  if (/^https?:\/\//i.test(rel)) return rel;
  const m = base.match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return rel;
  if (rel.startsWith('/')) return m[1] + rel;
  return m[1] + (m[2] || '/').replace(/[^/]*$/, '') + rel;
}

async function testar(it: ItemJob): Promise<Res> {
  const t0 = Date.now();
  let ultimo: Res = { id: it.id, ok: false, ms: 0, d: 'Não conectou.', estado: 'fora' };
  let recusou = 0;
  for (const url of it.u) {
    let r = await abrir(url);
    if (r.status >= 200 && r.status < 300 && r.texto.startsWith('#EXTM3U')) {
      const seg = r.texto.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
      if (seg) r = await abrir(resolver(url, seg));
    }
    const ms = Date.now() - t0;
    if (r.status >= 200 && r.status < 300 && r.bytes > 0 && !/^\s*<(!doctype|html)/i.test(r.texto)) return { id: it.id, ok: true, ms, d: `Abriu em ${(ms / 1000).toFixed(1)} s`, estado: 'ok' };
    if (RECUSA.has(r.status)) recusou = r.status;
    ultimo = { id: it.id, ok: false, ms, estado: 'fora', d: r.erro === 'timeout' ? 'Não respondeu em 9 s.' : r.status ? (r.status < 300 ? 'Respondeu, mas sem vídeo.' : `O servidor respondeu ${r.status}.`) : 'Não conectou.' };
  }
  if (recusou) return { id: it.id, ok: false, ms: Date.now() - t0, d: `Recusou (${recusou})`, estado: 'indisponivel' };
  return ultimo;
}

async function chamar(metodo: 'GET' | 'POST', corpo?: object) {
  const a = await aparelho();
  const url = `${SITE}/api/chanjob` + (metodo === 'GET' ? `?mac=${encodeURIComponent(a.mac)}&key=${a.key}` : '');
  const r = await fetch(url, metodo === 'GET' ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mac: a.mac, key: a.key, ...corpo }) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

let rodando = false;
async function rodada() {
  if (rodando || AppState.currentState !== 'active') return;
  rodando = true;
  try {
    for (;;) {
      const { job } = await chamar('GET');
      if (!job?.itens?.length) break;
      let lote: Res[] = [], recusas = 0, parar = false;
      for (const it of job.itens as ItemJob[]) {
        if (AppState.currentState !== 'active') break; // saiu do app: continua quando voltar
        const r = await testar(it);
        lote.push(r);
        recusas = r.estado === 'indisponivel' ? recusas + 1 : 0;
        if (lote.length >= 10 || recusas >= 5) {
          const resp = await chamar('POST', { res: lote, fim: recusas >= 5 });
          lote = [];
          if (resp?.parar || recusas >= 5) { parar = true; break; }
        }
      }
      if (lote.length) { const resp = await chamar('POST', { res: lote }); if (resp?.parar) parar = true; }
      if (parar || AppState.currentState !== 'active') break;
    }
  } catch { /* sem internet: tenta na próxima */ }
  rodando = false;
}

let ligado = false;
/** confere de tempos em tempos se o painel pediu um teste para este celular */
export function ligarTestador() {
  if (ligado || Platform.OS === 'web') return;
  ligado = true;
  setTimeout(rodada, 15e3);
  setInterval(rodada, 45e3);
  AppState.addEventListener('change', (st) => { if (st === 'active') setTimeout(rodada, 3e3); });
}
