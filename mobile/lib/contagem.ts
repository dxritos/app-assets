// Totais da lista (canais, filmes, séries) a partir do catálogo em cache, sem o que fica oculto (adulto).
import { useEffect, useState } from 'react';
import { lerPrefs, useVersaoPrefs, type Lista } from './armazem';
import { adulto, categorias, itens } from './xtream';

export function useTotais(l: Lista | null) {
  const [t, setT] = useState<{ live?: number; vod?: number; series?: number }>({});
  const versao = useVersaoPrefs();
  useEffect(() => {
    if (!l) return;
    let vivo = true;
    (['live', 'vod', 'series'] as const).forEach(async (k) => {
      try {
        const ocultar = (await lerPrefs()).ocultarAdulto;
        const cats = await categorias(l, k);
        const ok = new Set(cats.filter((c) => !ocultar || !adulto(c.nome)).map((c) => c.id));
        const x = (await itens(l, k)).filter((i) => (!i.cat || ok.has(i.cat)) && (!ocultar || !adulto(i.nome)));
        if (vivo) setT((a) => ({ ...a, [k]: x.length }));
      } catch { /* sem catálogo ainda */ }
    });
    return () => { vivo = false; };
  }, [l, versao]);
  return t;
}
