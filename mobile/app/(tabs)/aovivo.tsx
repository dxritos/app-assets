// TV ao vivo: categorias em chips, busca e lista de canais com logo. Toque abre em tela cheia.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Busca, Carregando, Chips, Vazio } from '@/components/ui';
import { alternarFavorito, favoritos, type Item } from '@/lib/armazem';
import { tocar } from '@/lib/fila';
import { useCatalogo } from '@/lib/useCatalogo';
import { urlDe } from '@/lib/xtream';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

export default function AoVivo() {
  const { lista, cats, todos, carregando, erro } = useCatalogo('live');
  const [cat, setCat] = useState('todos');
  const [q, setQ] = useState('');
  const [favs, setFavs] = useState<Set<string>>(new Set());

  useFocusEffect(useCallback(() => {
    if (lista) favoritos(lista.id, 'live').then((f) => setFavs(new Set(f.map((x) => x.id))));
  }, [lista]));

  const canais = useMemo(() => {
    let r = todos;
    if (cat === 'fav') r = r.filter((x) => favs.has(x.id));
    else if (cat !== 'todos') r = r.filter((x) => x.cat === cat);
    const t = q.trim().toLowerCase();
    if (t) r = r.filter((x) => x.nome.toLowerCase().includes(t));
    return r;
  }, [todos, cat, q, favs]);

  const nomeCat = useMemo(() => new Map(cats.map((c) => [c.id, c.nome])), [cats]);
  const chips = useMemo(() => [
    { id: 'todos', nome: 'Todos', icone: 'grid-outline' as const },
    { id: 'fav', nome: 'Favoritos', icone: 'star-outline' as const },
    ...cats.map((c) => ({ id: c.id, nome: c.nome })),
  ], [cats]);

  const abrir = (i: number) => {
    if (!lista) return;
    tocar(canais.map((c) => ({ url: urlDe(lista, c), titulo: c.nome, sub: nomeCat.get(c.cat || ''), tipo: 'live' as const, item: c, img: c.img })), i);
    router.push('/player');
  };
  const fav = async (it: Item) => {
    if (!lista) return;
    const on = await alternarFavorito(lista.id, it);
    setFavs((f) => { const n = new Set(f); if (on) n.add(it.id); else n.delete(it.id); return n; });
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COR.fundo }}>
      <Text style={s.titulo}>Ao vivo</Text>
      <Busca valor={q} onChange={setQ} placeholder="Pesquisar canal" />
      <View style={{ marginTop: ESPACO.md }}><Chips itens={chips} ativo={cat} onPress={setCat} /></View>
      {carregando ? <Carregando texto="Carregando canais…" />
        : erro ? <Vazio icone="cloud-offline-outline" texto={erro} />
        : !canais.length ? <Vazio icone="tv-outline" texto={q ? `Nenhum canal com "${q}".` : cat === 'fav' ? 'Nenhum canal favorito. Toque na estrela ao lado de um canal.' : 'Nenhum canal nesta categoria.'} />
        : (
          <FlatList
            data={canais}
            keyExtractor={(x) => x.id}
            contentContainerStyle={{ padding: ESPACO.lg, gap: ESPACO.sm }}
            initialNumToRender={20}
            windowSize={9}
            removeClippedSubviews
            getItemLayout={(_, i) => ({ length: 72 + ESPACO.sm, offset: (72 + ESPACO.sm) * i, index: i })}
            renderItem={({ item, index }) => (
              <Pressable onPress={() => abrir(index)} style={({ pressed }) => [s.canal, pressed && { backgroundColor: COR.superficie2 }]}>
                <Text style={s.num}>{item.num || index + 1}</Text>
                <View style={s.logo}>{item.img ? <Image source={item.img} style={{ width: 64, height: 40 }} contentFit="contain" recyclingKey={item.img} /> : <Ionicons name="tv-outline" size={20} color={COR.apagado} />}</View>
                <View style={{ flex: 1 }}>
                  <Text style={s.nome} numberOfLines={1}>{item.nome}</Text>
                  {cat === 'todos' || cat === 'fav' ? <Text style={s.cat} numberOfLines={1}>{nomeCat.get(item.cat || '')}</Text> : null}
                </View>
                <Pressable onPress={() => fav(item)} hitSlop={12}>
                  <Ionicons name={favs.has(item.id) ? 'star' : 'star-outline'} size={20} color={favs.has(item.id) ? COR.amarelo : COR.apagado} />
                </Pressable>
              </Pressable>
            )}
          />
        )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  titulo: { fontFamily: FONTE.titulo, fontSize: 28, color: COR.texto, paddingHorizontal: ESPACO.lg, paddingTop: ESPACO.md, paddingBottom: ESPACO.md },
  canal: { height: 72, borderRadius: RAIO.md, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda, flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACO.md, gap: ESPACO.md },
  num: { width: 34, textAlign: 'center', fontFamily: FONTE.titulo, fontSize: 14, color: COR.apagado },
  logo: { width: 76, height: 48, borderRadius: RAIO.sm, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  nome: { fontFamily: FONTE.textoForte, fontSize: 15, color: COR.texto },
  cat: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo, marginTop: 2 },
});
