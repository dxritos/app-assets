import { useCallback, useEffect, useState } from 'react';
import { lerPrefs, useVersaoPrefs, type Item, type Tipo } from './armazem';
import { useApp } from './contexto';
import { adulto, catalogoCompleto, categorias, completoNaMemoria, itens, itensDaCategoria, type Categoria } from './xtream';

// Categorias + itens da seção (com cache de 6 h). Conteúdo adulto fica de fora.
export function useCatalogo(tipo: Tipo) {
  const { lista } = useApp();
  const [cats, setCats] = useState<Categoria[]>([]);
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
        const ocultar = (await lerPrefs()).ocultarAdulto;
        const c = (await categorias(lista, tipo)).filter((x) => !ocultar || !adulto(x.nome));
        if (!vivo) return;
        setCats(c);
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
  const [cats, setCats] = useState<Categoria[]>([]);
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
        const oc = (await lerPrefs()).ocultarAdulto;
        const c = (await categorias(lista, tipo)).filter((x) => !oc || !adulto(x.nome));
        if (!vivo) return;
        setOcultar(oc); setCats(c);
        const m = completoNaMemoria(lista, tipo);
        if (m) { const ok = new Set(c.map((x) => x.id)); setTodos(filtrar(m.filter((x) => ok.has(x.cat || '')), oc)); }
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
      const it = await catalogoCompleto(lista, tipo, cats, (feitas, total) => {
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
