// Para cada título do histórico visto em OUTRA lista: existe na lista atual? (procura pelo nome)
// O catálogo é montado aos poucos, sem travar a tela.
import { esconderAdulto } from './pin';
import { useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import { lerPrefs, type Item, type Lista, type Tipo } from './armazem';
import { chaveCanal, chaveFilme, chaveSerie, type RecenteG } from './historico';
import { adulto, catalogoCompleto, categorias, completoNaMemoria } from './xtream';

export type Achado = { item: Item } | null; // null = não existe na lista atual
const chaveItem = (x: Item) => (x.tipo === 'live' ? chaveCanal(x.nome) : x.tipo === 'vod' ? chaveFilme(x.nome) : chaveSerie(x.nome));

export function useDisponiveis(lista: Lista | null, recs: RecenteG[]) {
  const [achados, setAchados] = useState<Record<string, Achado>>({});
  const pendentes = recs.filter((r) => lista && r.origem !== lista.id);
  const assinatura = pendentes.map((r) => r.base).join('|');

  useEffect(() => {
    if (!lista || !pendentes.length) { setAchados({}); return; }
    let vivo = true;
    const t = InteractionManager.runAfterInteractions(async () => {
      const oc = await esconderAdulto();
      const tipos = new Set<Tipo>(pendentes.map((r) => r.item.tipo));
      const indice = new Map<string, Item>();
      for (const tipo of tipos) {
        try {
          let todos = completoNaMemoria(lista, tipo);
          if (!todos) { const cs = (await categorias(lista, tipo)).filter((c) => !oc || !adulto(c.nome)); todos = await catalogoCompleto(lista, tipo, cs); }
          for (const x of todos) { const k = chaveItem(x); if (!indice.has(k)) indice.set(k, x); }
        } catch { /* servidor fora: tenta na próxima */ return; }
        if (!vivo) return;
      }
      const out: Record<string, Achado> = {};
      for (const r of pendentes) { const it = indice.get(r.base); out[r.base] = it ? { item: it } : null; }
      if (vivo) setAchados(out);
    });
    return () => { vivo = false; t.cancel(); };
  }, [lista?.id, assinatura]); // eslint-disable-line react-hooks/exhaustive-deps

  return achados;
}
