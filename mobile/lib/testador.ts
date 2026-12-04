// Teste de canais pedido pelo painel: roda no celular (internet de casa), porque muitos provedores
// recusam o teste vindo do servidor do site. Só roda com o app aberto e só quando o painel pede para este aparelho.
import { AppState, Platform } from 'react-native';
import { aparelho } from './armazem';
import { SITE } from './site';

/** versão do testador: o painel avisa quando o app do celular está desatualizado */
export const TESTADOR_V = 3;

type ItemJob = { id: string; u: string[] };
type Res = { id: string; ok: boolean; ms: number; d: string; estado: 'ok' | 'fora' | 'indisponivel' };
type Resp = { status: number; texto: string; bytes: number; erro?: string };
const RECUSA = new Set([401, 403, 405, 429, 451, 458, 509, 512]);
const TEMPO = 8000;

// fetch que entrega o corpo aos pedaços (canal ao vivo nunca "termina"); se o app não tiver o módulo, usa o fetch comum
let fetchFluxo: typeof fetch | null = null;
try { fetchFluxo = require('expo/fetch').fetch; } catch { fetchFluxo = null; }

// bytes -> texto sem TextDecoder (nem todo Android tem); playlist HLS é ASCII
function texto(b: Uint8Array, max: number) {
  let s = '';
  const n = Math.min(b.length, max);
  for (let i = 0; i < n; i += 4096) s += String.fromCharCode.apply(null, Array.from(b.subarray(i, Math.min(n, i + 4096))));
  return s;
}

/** abre o endereço e para assim que chegam os primeiros bytes de vídeo (a playlist HLS é lida inteira) */
async function abrir(url: string): Promise<Resp> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TEMPO);
  try {
    const f = fetchFluxo || fetch;
    const r = await f(url, { signal: ctl.signal, headers: { Range: 'bytes=0-8191' } } as any);
    if (r.status >= 400) return { status: r.status, texto: '', bytes: 0 };
    const corpo: any = (r as any).body;
    if (corpo && typeof corpo.getReader === 'function') {
      const rd = corpo.getReader();
      let txt = '', bytes = 0;
      for (;;) {
        const { value, done } = await rd.read();
        if (value) { bytes += value.length; if (txt.length < 20000) txt += texto(value, 20000 - txt.length); }
        if (done || (bytes > 0 && !txt.startsWith('#EXTM3U')) || txt.length >= 20000) break;
      }
      rd.cancel().catch(() => {});
      return { status: r.status, texto: txt, bytes };
    }
    // sem leitura aos pedaços: só dá para ler respostas que terminam (playlist / pedaço de vídeo)
    const txt = await r.text();
    return { status: r.status, texto: txt.slice(0, 20000), bytes: txt.length };
  } catch {
    return { status: 0, texto: '', bytes: 0, erro: ctl.signal.aborted ? 'timeout' : 'rede' };
  } finally { clearTimeout(t); ctl.abort(); }
}

function resolver(base: string, rel: string) {
  if (/^https?:\/\//i.test(rel)) return rel;
  const m = base.match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return rel;
  if (rel.startsWith('/')) return m[1] + rel;
  return m[1] + (m[2] || '/').replace(/[^/]*$/, '') + rel;
}

export async function testarCanal(it: ItemJob): Promise<Res> {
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
    ultimo = { id: it.id, ok: false, ms, estado: 'fora', d: r.erro === 'timeout' ? `Não respondeu em ${TEMPO / 1000} s.` : r.status ? (r.status < 300 ? 'Respondeu, mas sem vídeo.' : `O servidor respondeu ${r.status}.`) : 'Não conectou.' };
  }
  if (recusou) return { id: it.id, ok: false, ms: Date.now() - t0, d: `Recusou (${recusou})`, estado: 'indisponivel' };
  return ultimo;
}

async function chamar(metodo: 'GET' | 'POST', corpo?: object) {
  const a = await aparelho();
  const url = `${SITE}/api/chanjob` + (metodo === 'GET' ? `?mac=${encodeURIComponent(a.mac)}&key=${a.key}&v=${TESTADOR_V}` : '');
  const r = await fetch(url, metodo === 'GET' ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mac: a.mac, key: a.key, ...corpo }) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

let rodando = false;
export async function rodada() {
  if (rodando || AppState.currentState !== 'active') return;
  rodando = true;
  try {
    for (;;) {
      const { job } = await chamar('GET');
      if (!job?.itens?.length) break;
      const jid = job.jid;
      let lote: Res[] = [], recusas = 0, parar = false, enviado = Date.now();
      const enviar = async (fim = false) => {
        const resp = await chamar('POST', { jid, res: lote, fim });
        lote = []; enviado = Date.now();
        return !!resp?.parar;
      };
      for (const it of job.itens as ItemJob[]) {
        if (AppState.currentState !== 'active') break; // saiu do app: continua quando voltar
        const r = await testarCanal(it);
        lote.push(r);
        recusas = r.estado === 'indisponivel' ? recusas + 1 : 0;
        if (lote.length >= 25 || recusas >= 5 || Date.now() - enviado > 20e3) {
          if ((await enviar(recusas >= 5)) || recusas >= 5) { parar = true; break; }
        }
      }
      if (lote.length && (await enviar())) parar = true;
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
  setTimeout(rodada, 5e3);
  setInterval(rodada, 20e3);
  AppState.addEventListener('change', (st) => { if (st === 'active') setTimeout(rodada, 2e3); });
}
