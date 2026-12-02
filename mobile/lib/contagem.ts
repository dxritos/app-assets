// Totais da lista (canais, filmes, séries) a partir do catálogo em cache, sem o que fica oculto (adulto).
import { useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import { guardado, lerPrefs, useVersaoPrefs, type Item, type Lista } from './armazem';
import { adulto, categorias, chaveItens } from './xtream';

export function useTotais(l: Lista | null) {
  const [t, setT] = useState<{ live?: number; vod?: number; series?: number }>({});
  const versao = useVersaoPrefs();
  useEffect(() => {
    if (!l) return;
    let vivo = true;
    // depois que a tela terminou de abrir, um catálogo por vez (não disputa com o toque do usuário)
    const tarefa = InteractionManager.runAfterInteractions(async () => {
      const ocultar = (await lerPrefs()).ocultarAdulto;
      for (const k of ['live', 'vod', 'series'] as const) {
        if (!vivo) return;
        try {
          const cats = await categorias(l, k);
          const ok = new Set(cats.filter((c) => !ocultar || !adulto(c.nome)).map((c) => c.id));
          const todos = await guardado<Item[]>(chaveItens(l, k)); // só conta o que já foi baixado (não baixa o catálogo inteiro à toa)
          if (!todos) continue;
          const x = todos.filter((i) => (!i.cat || ok.has(i.cat)) && (!ocultar || !adulto(i.nome)));
          if (vivo) setT((a) => ({ ...a, [k]: x.length }));
        } catch { /* sem catálogo ainda */ }
      }
    });
    return () => { vivo = false; tarefa.cancel(); };
  }, [l, versao]);
  return t;
}
