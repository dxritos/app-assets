// Teste de canais pedido pelo painel: roda no celular (internet de casa), porque muitos provedores
// recusam o teste vindo do servidor do site. Só roda com o app aberto e só quando o painel pede para este aparelho.
import { AppState, Platform } from 'react-native';
import { aparelho } from './armazem';
import { SITE } from './site';
import { fetch as fetchFluxo } from 'expo/fetch';

type ItemJob = { id: string; u: string[] };
type Res = { id: string; ok: boolean; ms: number; d: string; estado: 'ok' | 'fora' | 'indisponivel' };
const RECUSA = new Set([401, 403, 405, 429, 451, 458, 509, 512]);

type Resp = { status: number; texto: string; bytes: number; erro?: string };
/** abre o endereço e para assim que chegam os primeiros bytes (canal ao vivo nunca "termina") */
async function abrir(url: string, ms = 8000): Promise<Resp> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetchFluxo(url, { signal: ctl.signal, headers: { Range: 'bytes=0-8191' } });
    if (r.status >= 400 || !r.body) return { status: r.status, texto: '', bytes: 0 };
    const rd = r.body.getReader();
    const dec = new TextDecoder();
    let texto = '', bytes = 0;
    for (;;) {
      const { value, done } = await rd.read();
      if (value) { bytes += value.length; if (texto.length < 20000) texto += dec.decode(value, { stream: true }); }
      // playlist HLS é pequena: lê inteira; vídeo: o primeiro pedaço basta
      if (done || (bytes > 0 && !texto.startsWith('#EXTM3U')) || texto.length >= 20000) break;
    }
    rd.cancel().catch(() => {});
    return { status: r.status, texto, bytes };
  } catch (e: any) {
    if (ctl.signal.aborted) return { status: 0, texto: '', bytes: 0, erro: 'timeout' };
    if (/native module|ExpoFetch|not found/i.test(String(e?.message))) return abrirXhr(url, ms); // app antigo sem o módulo
    return { status: 0, texto: '', bytes: 0, erro: 'rede' };
  } finally { clearTimeout(t); ctl.abort(); }
}

function abrirXhr(url: string, ms = 9000): Promise<Resp> {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    let fim = false;
    const acabar = (r: Resp) => {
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
    ultimo = { id: it.id, ok: false, ms, estado: 'fora', d: r.erro === 'timeout' ? 'Não respondeu em 8 s.' : r.status ? (r.status < 300 ? 'Respondeu, mas sem vídeo.' : `O servidor respondeu ${r.status}.`) : 'Não conectou.' };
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
      const jid = job.jid;
      let lote: Res[] = [], recusas = 0, parar = false, enviado = Date.now();
      const enviar = async (fim = false) => {
        const resp = await chamar('POST', { jid, res: lote, fim });
        lote = []; enviado = Date.now();
        return !!resp?.parar;
      };
      for (const it of job.itens as ItemJob[]) {
        if (AppState.currentState !== 'active') break; // saiu do app: continua quando voltar
        const r = await testar(it);
        lote.push(r);
        recusas = r.estado === 'indisponivel' ? recusas + 1 : 0;
        if (lote.length >= 5 || recusas >= 5 || Date.now() - enviado > 20e3) {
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
  setTimeout(rodada, 15e3);
  setInterval(rodada, 30e3);
  AppState.addEventListener('change', (st) => { if (st === 'active') setTimeout(rodada, 3e3); });
}
