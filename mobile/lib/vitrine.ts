// Fileiras da Início: adicionados recentemente, mais bem avaliados e "Porque você assistiu X" (TMDB).
// O catálogo é montado aos poucos em segundo plano (sem travar) e só no Wi-Fi, para não gastar dados móveis.
import { esconderAdulto } from './pin';
import * as Network from 'expo-network';
import { useEffect, useState } from 'react';
import { InteractionManager, Platform } from 'react-native';
import { lerPrefs, type Item, type Lista, type Recente } from './armazem';
import { meta } from './site';
import { adulto, catalogoCompleto, categorias, completoNaMemoria } from './xtream';

export type Fileira = { id: string; titulo: string; itens: Item[] };
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

async function podeBaixar() {
  if (Platform.OS === 'web') return true;
  try { const n = await Network.getNetworkStateAsync(); return n.type === Network.NetworkStateType.WIFI || n.type === Network.NetworkStateType.ETHERNET; } catch { return false; }
}

export function useVitrine(lista: Lista | null, rec: Recente[]) {
  const [fileiras, setFileiras] = useState<Fileira[]>([]);
  const ultimo = rec.find((r) => r.item.tipo === 'vod' || r.item.tipo === 'series');
  const chaveUltimo = ultimo ? `${ultimo.item.tipo}:${ultimo.serieId || ultimo.item.id}` : '';

  useEffect(() => {
    if (!lista) return;
    let vivo = true;
    const t = setTimeout(() => InteractionManager.runAfterInteractions(async () => {
      try {
        const oc = await esconderAdulto();
        const pegar = async (tipo: 'vod' | 'series') => {
          const m = completoNaMemoria(lista, tipo);
          if (m) return m;
          if (!(await podeBaixar())) return [];
          const cs = (await categorias(lista, tipo)).filter((c) => !oc || !adulto(c.nome));
          return catalogoCompleto(lista, tipo, cs);
        };
        const vod = await pegar('vod');
        if (!vivo) return;
        const series = await pegar('series');
        if (!vivo) return;
        const ok = (x: Item) => !!x.img && (!oc || !adulto(x.nome));
        const todos = [...vod, ...series].filter(ok);
        const out: Fileira[] = [];
        const novos = todos.filter((x) => x.adicionado).sort((a, b) => (b.adicionado || 0) - (a.adicionado || 0)).slice(0, 20);
        if (novos.length >= 5) out.push({ id: 'novos', titulo: 'Adicionados recentemente', itens: novos });
        const melhores = todos.filter((x) => (x.nota || 0) >= 7 && (x.nota || 0) <= 10).sort((a, b) => (b.nota || 0) - (a.nota || 0)).slice(0, 20);
        if (melhores.length >= 5) out.push({ id: 'melhores', titulo: 'Mais bem avaliados', itens: melhores });
        if (ultimo) {
          const m = await meta(ultimo.item.tipo === 'vod' ? 'movie' : 'tv', ultimo.titulo);
          const base = ultimo.item.tipo === 'vod' ? vod : series;
          if (m.found && m.recs?.length) {
            const porNome = new Map<string, Item>();
            for (const x of base) if (ok(x)) { const k = norm(x.nome); if (k && !porNome.has(k)) porNome.set(k, x); }
            const achados: Item[] = [];
            for (const nomes of m.recs) {
              const hit = nomes.map((n) => porNome.get(norm(n))).find(Boolean);
              if (hit && hit.id !== ultimo.item.id && !achados.some((a) => a.id === hit.id)) achados.push(hit);
            }
            if (achados.length >= 3) out.push({ id: 'porque', titulo: `Porque você assistiu ${ultimo.titulo.replace(/\s*\(\d{4}\)\s*$/, '')}`, itens: achados.slice(0, 15) });
          }
        }
        if (vivo) setFileiras(out);
      } catch { /* sem catálogo: sem fileiras */ }
    }), 1500);
    return () => { vivo = false; clearTimeout(t); };
  }, [lista, chaveUltimo]); // eslint-disable-line react-hooks/exhaustive-deps

  return fileiras;
}
