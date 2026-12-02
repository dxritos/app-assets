// Para cada título do histórico visto em OUTRA lista: existe na lista atual? (procura pelo nome)
// O catálogo é montado aos poucos, sem travar a tela.
import { esconderAdulto } from './pin';
import { useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import { lerPrefs, type Item, type Lista, type Tipo } from './armazem';
import { chaveCanal, chaveFilme, chaveItem, chaveSerie, marcasG, type QualG, type RecenteG } from './historico';
import { adulto, catalogoCompleto, categorias, completoNaMemoria } from './xtream';

export type Achado = { item: Item } | null; // null = não existe na lista atual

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

/** acha na lista atual os títulos marcados (favoritos/"Assistir depois") em outras listas */
export async function resolverTitulos(lista: Lista, pedidos: { base: string; tipo: Tipo }[]) {
  const achados = new Map<string, Item>();
  if (!pedidos.length) return achados;
  const oc = await esconderAdulto();
  for (const tipo of new Set(pedidos.map((p) => p.tipo))) {
    try {
      let todos = completoNaMemoria(lista, tipo);
      if (!todos) { const cs = (await categorias(lista, tipo)).filter((c) => !oc || !adulto(c.nome)); todos = await catalogoCompleto(lista, tipo, cs); }
      const indice = new Map<string, Item>();
      for (const x of todos) { const k = chaveItem(x); if (!indice.has(k)) indice.set(k, x); }
      for (const p of pedidos) if (p.tipo === tipo) { const it = indice.get(p.base); if (it) achados.set(`${tipo}|${p.base}`, it); }
    } catch { /* servidor fora */ }
  }
  return achados;
}

/** favoritos ou "Assistir depois" desta lista + os marcados em outras listas que existem nesta */
export async function marcasDaLista(lista: Lista, qual: QualG, local: Item[], tipos: Tipo[], aoAchar: (itens: Item[]) => void) {
  aoAchar(local);
  const ja = new Set(local.map((x) => `${x.tipo}|${chaveItem(x)}`));
  const fora = (await marcasG(qual)).filter((m) => m.origem !== lista.id && tipos.includes(m.item.tipo) && !ja.has(`${m.item.tipo}|${m.base}`));
  if (!fora.length) return;
  InteractionManager.runAfterInteractions(async () => {
    const achados = await resolverTitulos(lista, fora.map((m) => ({ base: m.base, tipo: m.item.tipo })));
    const extra = fora.map((m) => achados.get(`${m.item.tipo}|${m.base}`)).filter(Boolean) as Item[];
    if (extra.length) aoAchar([...local, ...extra]);
  });
}
