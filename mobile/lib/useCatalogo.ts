import { useCallback, useEffect, useState } from 'react';
import { guardado, lerPrefs, useVersaoPrefs, type Item, type Tipo } from './armazem';
import { useApp } from './contexto';
import { adulto, categorias, chaveItens, itens, itensDaCategoria, type Categoria } from './xtream';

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
        const it = (await itens(lista, tipo)).filter((x) => (!x.cat || ok.has(x.cat)) && (!ocultar || !adulto(x.nome)));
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
// sob demanda. O catálogo inteiro só é baixado ao escolher "Todos" ou buscar (e aí fica guardado).
export function useCatalogoLeve(tipo: Tipo) {
  const { lista } = useApp();
  const [cats, setCats] = useState<Categoria[]>([]);
  const [todos, setTodos] = useState<Item[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoTodos, setCarregandoTodos] = useState(false);
  const [erro, setErro] = useState('');
  const [ocultar, setOcultar] = useState(true);
  const versao = useVersaoPrefs();
  const filtrar = (it: Item[], c: Categoria[], oc: boolean) => { const ok = new Set(c.map((x) => x.id)); return it.filter((x) => (!x.cat || ok.has(x.cat)) && (!oc || !adulto(x.nome))); };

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
        // se o catálogo inteiro já foi baixado antes, usa na hora (sem rede)
        const g = await guardado<Item[]>(chaveItens(lista, tipo));
        if (vivo && g) { setTodos(filtrar(g, c, oc)); itens(lista, tipo).catch(() => {}); } // atualiza quieto se venceu
      } catch (e: any) {
        if (vivo) setErro(e.message || 'Não foi possível carregar.');
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => { vivo = false; };
  }, [lista, tipo, versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const pedirTodos = useCallback(async () => {
    if (!lista || todos || carregandoTodos) return;
    setCarregandoTodos(true);
    try { const it = await itens(lista, tipo); setTodos(filtrar(it, cats, ocultar)); }
    catch (e: any) { setErro(e.message || 'Não foi possível carregar.'); }
    finally { setCarregandoTodos(false); }
  }, [lista, tipo, todos, carregandoTodos, cats, ocultar]); // eslint-disable-line react-hooks/exhaustive-deps

  const daCategoria = useCallback(async (cat: string) => {
    if (!lista) return [];
    const it = await itensDaCategoria(lista, tipo, cat);
    return ocultar ? it.filter((x) => !adulto(x.nome)) : it;
  }, [lista, tipo, ocultar]);

  return { lista, cats, todos, carregando, carregandoTodos, erro, pedirTodos, daCategoria };
}
