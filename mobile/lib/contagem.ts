// Totais da lista (canais, filmes, séries), sem o que fica oculto (adulto).
// Mostra na hora o último total guardado; ao abrir o (i) conta de verdade, categoria por categoria (sem travar).
import { esconderAdulto } from './pin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import { lerPrefs, useVersaoPrefs, type Lista } from './armazem';
import { adulto, catalogoCompleto, categorias, completoNaMemoria } from './xtream';

type Totais = { live?: number; vod?: number; series?: number };

export function useTotais(l: Lista | null, contarTudo = false) {
  const [t, setT] = useState<Totais>({});
  const versao = useVersaoPrefs();
  useEffect(() => {
    if (!l) return;
    let vivo = true;
    const chave = `totais_${l.id}`;
    AsyncStorage.getItem(chave).then((v) => { if (vivo && v) { try { setT((a) => ({ ...JSON.parse(v), ...a })); } catch { /* ok */ } } });
    const tarefa = InteractionManager.runAfterInteractions(async () => {
      const ocultar = await esconderAdulto();
      for (const k of ['live', 'vod', 'series'] as const) {
        if (!vivo) return;
        try {
          const cats = (await categorias(l, k)).filter((c) => !ocultar || !adulto(c.nome));
          // só baixa o catálogo inteiro quando você abre o (i); senão usa o que já está na memória
          const todos = completoNaMemoria(l, k) || (contarTudo ? await catalogoCompleto(l, k, cats) : null);
          if (!todos) continue;
          const ok = new Set(cats.map((c) => c.id));
          const n = todos.filter((i) => (!i.cat || ok.has(i.cat)) && (!ocultar || !adulto(i.nome))).length;
          if (!vivo) return;
          setT((a) => { const novo = { ...a, [k]: n }; AsyncStorage.setItem(chave, JSON.stringify(novo)).catch(() => {}); return novo; });
        } catch { /* sem catálogo ainda */ }
      }
    });
    return () => { vivo = false; tarefa.cancel(); };
  }, [l, versao, contarTudo]);
  return t;
}
