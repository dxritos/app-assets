// Programação dos canais (Xtream get_short_epg), buscada aos poucos e guardada em memória.
import type { Lista } from './armazem';
import { contaDa } from './xtream';

export type Prog = { titulo: string; inicio: number; fim: number };
const cache = new Map<string, Prog[] | 'carregando'>();
const fila: (() => Promise<void>)[] = [];
let ativos = 0;

const b64 = (s: string) => { try { return decodeURIComponent(escape(atob(s))); } catch { return s; } };

function roda() {
  while (ativos < 3 && fila.length) {
    const f = fila.shift()!;
    ativos++;
    f().finally(() => { ativos--; roda(); });
  }
}

export function epgDe(l: Lista, id: string, limite = 4, aoChegar?: () => void): Prog[] | null {
  const k = `${l.id}:${id}:${limite}`;
  const v = cache.get(k);
  if (Array.isArray(v)) return v;
  if (v === 'carregando') return null;
  const c = contaDa(l);
  if (!c) return [];
  cache.set(k, 'carregando');
  fila.push(async () => {
    try {
      const url = `${c.base}/player_api.php?username=${encodeURIComponent(c.user)}&password=${encodeURIComponent(c.pass)}&action=get_short_epg&stream_id=${id}&limit=${limite}`;
      const r = await fetch(url);
      const j = await r.json();
      cache.set(k, (j?.epg_listings || []).map((e: any) => ({ titulo: b64(String(e.title || '')), inicio: Number(e.start_timestamp), fim: Number(e.stop_timestamp) })));
    } catch {
      cache.set(k, []);
    }
    aoChegar?.();
  });
  roda();
  return null;
}

export function agoraEProximo(p: Prog[] | null) {
  if (!p || !p.length) return { agora: undefined, proximo: undefined };
  const t = Date.now() / 1000;
  const i = p.findIndex((x) => x.inicio <= t && t < x.fim);
  return i >= 0 ? { agora: p[i], proximo: p[i + 1] } : { agora: undefined, proximo: p.find((x) => x.inicio > t) };
}
export const hm = (t: number) => { const d = new Date(t * 1000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
