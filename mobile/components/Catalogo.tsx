// Filmes / Séries (deitado): categorias na lateral | busca, ordem e grade de pôsteres.
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Categorias from '@/components/Categorias';
import { Carregando, Cartaz, Vazio, Vinheta } from '@/components/ui';
import { favoritos, gravarPreferencia, posicoes, preferencia, recentes, vistos, type Item, type Posicao } from '@/lib/armazem';
import { useCatalogo } from '@/lib/useCatalogo';
import { urlDe } from '@/lib/xtream';
import { COR, FONTE, RAIO } from '@/lib/tema';

type Ordem = 'padrao' | 'az' | 'novos' | 'nota';
const ORDENS: { id: Ordem; nome: string }[] = [{ id: 'padrao', nome: 'Padrão' }, { id: 'az', nome: 'A–Z' }, { id: 'novos', nome: 'Mais recentes' }, { id: 'nota', nome: 'Melhor nota' }];
const CAT_W = 196;
// sem acento e minúsculo ("dragão" acha "Dragao"); guardado para não recalcular a cada letra
const normCache = new Map<string, string>();
const norm = (t: string) => { let n = normCache.get(t); if (n == null) { n = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); normCache.set(t, n); } return n; };

export default function Catalogo({ tipo }: { tipo: 'vod' | 'series' }) {
  const { lista, cats, todos, carregando, erro } = useCatalogo(tipo);
  const [area, setArea] = useState(0); // largura real da grade (medida na tela: desconta câmera/bordas)
  // categoria marcada na hora; a grade troca logo em seguida sem travar o toque
  const [catSel, setCatSel] = useState('todos');
  const cat = useDeferredValue(catSel);
  const [q, setQ] = useState('');
  const qBusca = useDeferredValue(q); // digitar fica fluido mesmo com milhares de títulos
  const [ordem, setOrdem] = useState<Ordem>('padrao');
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [cont, setCont] = useState<string[]>([]);
  const [pos, setPos] = useState<Record<string, Posicao>>({});
  const [vis, setVis] = useState<Record<string, 1>>({});
  const grade = useRef<FlashListRef<Item>>(null);
  const unidade = tipo === 'vod' ? 'filmes' : 'séries';

  useFocusEffect(useCallback(() => {
    if (!lista) return;
    preferencia<Ordem>(`ordem_${tipo}`, 'padrao').then(setOrdem);
    favoritos(lista.id, tipo).then((f) => setFavs(new Set(f.map((x) => x.id))));
    recentes(lista.id).then((r) => setCont(r.filter((x) => x.item.tipo === tipo).map((x) => x.serieId || x.item.id)));
    if (tipo === 'vod') { posicoes(lista.id).then(setPos); vistos(lista.id).then(setVis); }
  }, [lista, tipo]));

  const contagem = useMemo(() => { const m = new Map<string, number>(); todos.forEach((x) => m.set(x.cat || '', (m.get(x.cat || '') || 0) + 1)); return m; }, [todos]);
  const listaCats = useMemo(() => [
    { id: 'todos', nome: tipo === 'vod' ? 'Todos os filmes' : 'Todas as séries', total: todos.length },
    { id: 'fav', nome: 'Favoritos', total: favs.size },
    { id: 'cont', nome: 'Continuar assistindo', total: cont.length },
    ...cats.map((c) => ({ id: c.id, nome: c.nome, total: contagem.get(c.id) || 0 })),
  ], [cats, todos.length, favs.size, cont.length, contagem, tipo]);

  // índice por categoria (montado uma vez): trocar de categoria não percorre o catálogo inteiro
  const porCat = useMemo(() => { const m = new Map<string, Item[]>(); for (const x of todos) { const k = x.cat || ''; const a = m.get(k); if (a) a.push(x); else m.set(k, [x]); } return m; }, [todos]);
  const itensVis = useMemo(() => {
    let r = todos;
    if (cat === 'fav') r = r.filter((x) => favs.has(x.id));
    else if (cat === 'cont') { const m = new Map(todos.map((x) => [x.id, x])); r = cont.map((id) => m.get(id)).filter(Boolean) as Item[]; }
    else if (cat !== 'todos') r = porCat.get(cat) || [];
    const t = norm(qBusca.trim());
    if (t) r = r.filter((x) => norm(x.nome).includes(t));
    if (ordem === 'az') r = [...r].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    if (ordem === 'novos') r = [...r].sort((a, b) => (b.adicionado || 0) - (a.adicionado || 0));
    if (ordem === 'nota') r = [...r].sort((a, b) => (b.nota || 0) - (a.nota || 0));
    return r;
  }, [todos, porCat, cat, qBusca, ordem, favs, cont]);

  const colunas = Math.max(3, Math.floor((area + 10) / 96));
  const largura = area ? Math.floor((area + 10) / colunas) - 10 : 0; // cada célula = pôster + 10 de espaço

  const trocarOrdem = () => {
    const nova = ORDENS[(ORDENS.findIndex((o) => o.id === ordem) + 1) % ORDENS.length].id;
    setOrdem(nova);
    gravarPreferencia(`ordem_${tipo}`, nova);
    grade.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const abrir = (it: Item) => router.push({ pathname: tipo === 'vod' ? '/filme/[id]' : '/serie/[id]', params: { id: it.id, nome: it.nome, img: it.img, ext: it.ext || '' } });
  const titulo = listaCats.find((c) => c.id === catSel)?.nome || '';
  const trocando = cat !== catSel || q !== qBusca;
  const renderItem = useCallback(({ item }: { item: Item }) => {
    const u = tipo === 'vod' && lista ? urlDe(lista, item) : '';
    const p = u ? pos[u] : undefined;
    return <View style={{ flex: 1, paddingRight: 10, paddingBottom: 12 }}><Cartaz img={item.img} nome={item.nome} largura={largura} onPress={() => abrir(item)} favorito={favs.has(item.id)} visto={!!(u && vis[u])} progresso={p && p.dur ? p.pos / p.dur : 0} /></View>;
  }, [tipo, lista, pos, vis, favs, largura]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SafeAreaView edges={['top', 'right']} style={{ flex: 1, backgroundColor: COR.fundo, flexDirection: 'row' }}>
      <Categorias cats={listaCats} ativa={catSel} onEscolher={(id) => { setCatSel(id); grade.current?.scrollToOffset({ offset: 0, animated: false }); }} largura={CAT_W} />
      <View style={{ flex: 1, paddingHorizontal: 12, paddingTop: 12 }} onLayout={(e) => setArea(Math.floor(e.nativeEvent.layout.width - 24))}>
        <View style={s.cab}>
          <Text style={s.tit} numberOfLines={1}>{titulo} <Text style={s.sub}>{trocando ? '' : `${itensVis.length.toLocaleString('pt-BR')} ${unidade}`}</Text></Text>
          {trocando ? <ActivityIndicator size="small" color={COR.roxoClaro} /> : null}
          <View style={s.busca}>
            <Ionicons name="search" size={14} color={COR.mudo} />
            <TextInput value={q} onChangeText={setQ} placeholder={`Buscar em ${titulo}`} placeholderTextColor={COR.mudo} style={s.buscaTxt} />
            {q ? <Pressable onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={15} color={COR.mudo} /></Pressable> : null}
          </View>
          <Pressable onPress={trocarOrdem} style={s.ordem}>
            <Ionicons name="swap-vertical" size={14} color={COR.texto2} />
            <Text style={s.ordemTxt}>{ORDENS.find((o) => o.id === ordem)?.nome}</Text>
          </Pressable>
        </View>
        {carregando ? <Carregando texto={`Carregando ${unidade}… na primeira vez pode levar alguns segundos.`} />
          : erro ? <Vazio icone="cloud-offline-outline" texto={erro} />
          : !area ? null
          : !itensVis.length ? <Vazio texto={q ? `Nada encontrado para "${q}".` : cat === 'fav' ? 'Nenhum favorito ainda. Toque na estrela de um título.' : cat === 'cont' ? 'O que você começar a assistir aparece aqui.' : 'Nada nesta categoria.'} />
          : (
            <View style={{ flex: 1, marginRight: -10 }}>
            <FlashList
              ref={grade}
              key={colunas}
              data={itensVis}
              numColumns={colunas}
              keyExtractor={(x, i) => `${x.id}_${i}`}
              contentContainerStyle={{ paddingBottom: 40 }}
              drawDistance={largura * 3}
              renderItem={renderItem}
            />
            </View>
          )}
        <Vinheta altura={60} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  cab: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  tit: { flex: 1, fontFamily: FONTE.titulo, fontSize: 16, color: COR.texto },
  sub: { fontFamily: FONTE.texto, fontSize: 10.5, color: COR.mudo },
  busca: { width: 210, height: 32, borderRadius: RAIO.pilula, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 },
  buscaTxt: { flex: 1, color: COR.texto, fontFamily: FONTE.texto, fontSize: 12, paddingVertical: 0 },
  ordem: { height: 32, borderRadius: RAIO.pilula, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12 },
  ordemTxt: { fontFamily: FONTE.textoForte, fontSize: 12, color: COR.texto2 },
});
