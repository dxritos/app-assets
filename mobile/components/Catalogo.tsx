// Tela de Filmes / Séries: busca, categorias em chips, ordem e grade de pôsteres.
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Busca, Carregando, Cartaz, Chips, Vazio } from '@/components/ui';
import { favoritos, gravarPreferencia, posicoes, preferencia, vistos, type Item, type Posicao } from '@/lib/armazem';
import { useCatalogo } from '@/lib/useCatalogo';
import { urlDe } from '@/lib/xtream';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

type Ordem = 'padrao' | 'az' | 'novos' | 'nota';
const ORDENS: { id: Ordem; nome: string }[] = [{ id: 'padrao', nome: 'Padrão' }, { id: 'az', nome: 'A–Z' }, { id: 'novos', nome: 'Mais recentes' }, { id: 'nota', nome: 'Melhor nota' }];

export default function Catalogo({ tipo, titulo }: { tipo: 'vod' | 'series'; titulo: string }) {
  const { lista, cats, todos, carregando, erro } = useCatalogo(tipo);
  const { width } = useWindowDimensions();
  const [cat, setCat] = useState('todos');
  const [q, setQ] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('padrao');
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [pos, setPos] = useState<Record<string, Posicao>>({});
  const [vis, setVis] = useState<Record<string, 1>>({});

  useFocusEffect(useCallback(() => {
    if (!lista) return;
    preferencia<Ordem>(`ordem_${tipo}`, 'padrao').then(setOrdem);
    favoritos(lista.id, tipo).then((f) => setFavs(new Set(f.map((x) => x.id))));
    if (tipo === 'vod') { posicoes(lista.id).then(setPos); vistos(lista.id).then(setVis); }
  }, [lista, tipo]));

  const colunas = Math.max(3, Math.floor((width - ESPACO.lg * 2 + ESPACO.md) / 130));
  const largura = Math.floor((width - ESPACO.lg * 2 - ESPACO.md * (colunas - 1)) / colunas);

  const lista2 = useMemo(() => {
    let r = todos;
    if (cat === 'fav') r = r.filter((x) => favs.has(x.id));
    else if (cat !== 'todos') r = r.filter((x) => x.cat === cat);
    const t = q.trim().toLowerCase();
    if (t) r = r.filter((x) => x.nome.toLowerCase().includes(t));
    if (ordem === 'az') r = [...r].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    if (ordem === 'novos') r = [...r].sort((a, b) => (b.adicionado || 0) - (a.adicionado || 0));
    if (ordem === 'nota') r = [...r].sort((a, b) => (b.nota || 0) - (a.nota || 0));
    return r;
  }, [todos, cat, q, ordem, favs]);

  const chips = useMemo(() => [
    { id: 'todos', nome: 'Todos', icone: 'grid-outline' as const },
    { id: 'fav', nome: 'Favoritos', icone: 'star-outline' as const },
    ...cats.map((c) => ({ id: c.id, nome: c.nome })),
  ], [cats]);

  const trocarOrdem = () => {
    const i = ORDENS.findIndex((o) => o.id === ordem);
    const nova = ORDENS[(i + 1) % ORDENS.length].id;
    setOrdem(nova);
    gravarPreferencia(`ordem_${tipo}`, nova);
  };

  const abrir = (it: Item) => router.push({ pathname: tipo === 'vod' ? '/filme/[id]' : '/serie/[id]', params: { id: it.id, nome: it.nome, img: it.img, ext: it.ext || '' } });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COR.fundo }}>
      <View style={s.topo}>
        <Text style={s.titulo}>{titulo}</Text>
        <Pressable onPress={trocarOrdem} style={s.ordem}>
          <Ionicons name="swap-vertical" size={16} color={COR.texto2} />
          <Text style={s.ordemTxt}>{ORDENS.find((o) => o.id === ordem)?.nome}</Text>
        </Pressable>
      </View>
      <Busca valor={q} onChange={setQ} placeholder={`Pesquisar em ${titulo}`} />
      <View style={{ marginTop: ESPACO.md }}><Chips itens={chips} ativo={cat} onPress={setCat} /></View>
      {carregando ? <Carregando texto={todos.length ? undefined : 'Carregando o catálogo… na primeira vez pode levar alguns segundos.'} />
        : erro ? <Vazio icone="cloud-offline-outline" texto={erro} />
        : !lista2.length ? <Vazio texto={q ? `Nada encontrado para "${q}".` : cat === 'fav' ? 'Nenhum favorito ainda. Toque na estrela num título para favoritar.' : 'Nenhum título nesta categoria.'} />
        : (
          <FlatList
            key={colunas}
            data={lista2}
            numColumns={colunas}
            keyExtractor={(x) => x.id}
            contentContainerStyle={{ padding: ESPACO.lg, gap: ESPACO.lg }}
            columnWrapperStyle={{ gap: ESPACO.md }}
            initialNumToRender={18}
            windowSize={7}
            removeClippedSubviews
            renderItem={({ item }) => {
              const u = tipo === 'vod' && lista ? urlDe(lista, item) : '';
              const p = u ? pos[u] : undefined;
              return <Cartaz img={item.img} nome={item.nome} largura={largura} onPress={() => abrir(item)} favorito={favs.has(item.id)} visto={!!(u && vis[u])} progresso={p && p.dur ? p.pos / p.dur : 0} />;
            }}
          />
        )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ESPACO.lg, paddingTop: ESPACO.md, paddingBottom: ESPACO.md },
  titulo: { fontFamily: FONTE.titulo, fontSize: 28, color: COR.texto },
  ordem: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: ESPACO.md, borderRadius: RAIO.pilula, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda },
  ordemTxt: { fontFamily: FONTE.textoForte, fontSize: 13, color: COR.texto2 },
});
