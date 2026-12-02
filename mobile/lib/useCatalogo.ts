import { useEffect, useState } from 'react';
import { lerPrefs, useVersaoPrefs, type Item, type Tipo } from './armazem';
import { useApp } from './contexto';
import { adulto, categorias, itens, type Categoria } from './xtream';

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
