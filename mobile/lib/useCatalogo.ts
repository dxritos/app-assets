import { useCallback, useEffect, useState } from 'react';
import { useVersaoPrefs, type Item, type Tipo } from './armazem';
import { estadoAdulto } from './pin';

export type CategoriaV = Categoria & { bloqueada?: boolean };
import { useApp } from './contexto';
import { adulto, catalogoCompleto, categorias, completoNaMemoria, itens, itensDaCategoria, type Categoria } from './xtream';

// Categorias + itens da seção (com cache de 6 h). Conteúdo adulto fica de fora.
export function useCatalogo(tipo: Tipo) {
  const { lista } = useApp();
  const [cats, setCats] = useState<CategoriaV[]>([]);
  const [todos, setTodos] = useState<Item[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const versao = useVersaoPrefs();

  useEffect(() => {
    if (!lista) return;
    let vivo = true;
    setCarregando(true);
    setErro('');
    (async () => {
      try {
        // adulto: oculto = some; bloqueado (tem PIN) = categoria com cadeado e fora de "Todos"
        const est = await estadoAdulto();
        const ocultar = est !== 'livre';
        const todasC: CategoriaV[] = (await categorias(lista, tipo)).filter((x) => est !== 'oculto' || !adulto(x.nome)).map((x) => ({ ...x, bloqueada: est === 'bloqueado' && adulto(x.nome) }));
        if (!vivo) return;
        setCats(todasC);
        const c = todasC.filter((x) => !x.bloqueada);
        const ok = new Set(c.map((x) => x.id));
        // montado por categoria, com pausas: a tela não congela enquanto chega (listas com milhares de canais)
        const it = (await catalogoCompleto(lista, tipo, c)).filter((x) => (!x.cat || ok.has(x.cat)) && (!ocultar || !adulto(x.nome)));
        if (vivo) setTodos(it);
      } catch (e: any) {
        if (vivo) setErro(e.message || 'Não foi possível carregar.');
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => { vivo = false; };
  }, [lista, tipo, versao]);

  return { lista, cats, todos, carregando, erro };
}

// Versão leve para Filmes/Séries (como o Smarters): abre só com as categorias; cada categoria carrega
// sob demanda. "Todos" é montado categoria por categoria (sem travar a tela) e fica na memória.
export function useCatalogoLeve(tipo: Tipo) {
  const { lista } = useApp();
  const [cats, setCats] = useState<CategoriaV[]>([]);
  const [todos, setTodos] = useState<Item[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoTodos, setCarregandoTodos] = useState(false);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [erro, setErro] = useState('');
  const [ocultar, setOcultar] = useState(true);
  const versao = useVersaoPrefs();
  const filtrar = (it: Item[], oc: boolean) => (oc ? it.filter((x) => !adulto(x.nome)) : it);

  useEffect(() => {
    if (!lista) return;
    let vivo = true;
    setCarregando(true); setErro(''); setTodos(null);
    (async () => {
      try {
        const est = await estadoAdulto();
        const oc = est !== 'livre';
        const c: CategoriaV[] = (await categorias(lista, tipo)).filter((x) => est !== 'oculto' || !adulto(x.nome)).map((x) => ({ ...x, bloqueada: est === 'bloqueado' && adulto(x.nome) }));
        if (!vivo) return;
        setOcultar(oc); setCats(c);
        const m = completoNaMemoria(lista, tipo);
        if (m) { const ok = new Set(c.filter((x) => !x.bloqueada).map((x) => x.id)); setTodos(filtrar(m.filter((x) => ok.has(x.cat || '')), oc)); }
      } catch (e: any) {
        if (vivo) setErro(e.message || 'Não foi possível carregar.');
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => { vivo = false; };
  }, [lista, tipo, versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const pedirTodos = useCallback(async () => {
    if (!lista || todos || carregandoTodos || !cats.length) return;
    setCarregandoTodos(true);
    try {
      let ultimo = 0;
      const it = await catalogoCompleto(lista, tipo, cats.filter((x) => !x.bloqueada), (feitas, total) => {
        const agora = Date.now();
        if (agora - ultimo > 300 || feitas === total) { ultimo = agora; setProgresso({ feitas, total }); }
      });
      setTodos(filtrar(it, ocultar));
    } catch (e: any) { setErro(e.message || 'Não foi possível carregar.'); }
    finally { setCarregandoTodos(false); setProgresso(null); }
  }, [lista, tipo, todos, carregandoTodos, cats, ocultar]); // eslint-disable-line react-hooks/exhaustive-deps

  const daCategoria = useCallback(async (cat: string) => {
    if (!lista) return [];
    return filtrar(await itensDaCategoria(lista, tipo, cat), ocultar);
  }, [lista, tipo, ocultar]); // eslint-disable-line react-hooks/exhaustive-deps

  return { lista, cats, todos, carregando, carregandoTodos, progresso, erro, pedirTodos, daCategoria };
}
