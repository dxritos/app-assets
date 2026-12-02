// Série estilo Netflix: nota com estrela, temporadas em chips e episódios em cards com imagem,
// "Assistido" sobre a imagem, barra de progresso e "Restam X min". Completa imagens/sinopses com o TMDB.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Carregando, Chips, Rotulo, Titulo, Vazio, Vinheta } from '@/components/ui';
import { alternarFavorito, favoritos, posicoes, vistos, type Item, type Posicao } from '@/lib/armazem';
import { useApp } from '@/lib/contexto';
import { tocar } from '@/lib/fila';
import { duracao, nota, restam } from '@/lib/formato';
import { meta, metaTemporada } from '@/lib/site';
import { serie, type Episodio, type InfoSerie } from '@/lib/xtream';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

export default function Serie() {
  const p = useLocalSearchParams<{ id: string; nome: string; img: string; tocar?: string }>();
  const { lista } = useApp();
  const item: Item = { id: p.id, tipo: 'series', nome: p.nome, img: p.img };
  const [info, setInfo] = useState<InfoSerie | null>(null);
  const [erro, setErro] = useState('');
  const [temp, setTemp] = useState('');
  const [tm, setTm] = useState<{ nota?: number; fundo?: string; ano?: string; genero?: string }>({});
  const [pos, setPos] = useState<Record<string, Posicao>>({});
  const [vis, setVis] = useState<Record<string, 1>>({});
  const [fav, setFav] = useState(false);
  const [completados, setCompletados] = useState<Record<string, true>>({});

  useEffect(() => {
    if (!lista) return;
    serie(lista, p.id).then(async (x) => {
      setInfo(x);
      const [po, vi] = await Promise.all([posicoes(lista.id), vistos(lista.id)]);
      const alvo = proximoAssistir(x, po, vi);
      setTemp(alvo.temp);
      if (p.tocar === '1') abrirEp(x, alvo.temp, alvo.idx);
    }).catch((e) => setErro(e.message));
    meta('tv', p.nome).then((t) => t.found && setTm({ nota: t.rating, fundo: t.backdrop, ano: t.year, genero: t.genres }));
  }, [lista, p.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(useCallback(() => {
    if (!lista) return;
    posicoes(lista.id).then(setPos);
    vistos(lista.id).then(setVis);
    favoritos(lista.id, 'series').then((f) => setFav(f.some((x) => x.id === p.id)));
  }, [lista, p.id]));

  // episódios sem imagem/sinopse: completa a temporada com o TMDB (uma vez por temporada)
  useEffect(() => {
    if (!info || !temp || completados[temp]) return;
    const t = info.temporadas.find((x) => x.num === temp);
    if (!t || t.eps.every((e) => e.img && e.sinopse)) return;
    setCompletados((c) => ({ ...c, [temp]: true }));
    metaTemporada(p.nome, temp).then((r) => {
      if (!r.found || !r.episodes) return;
      const porNum = new Map(r.episodes.map((e) => [String(e.n), e]));
      setInfo((i) => i && ({ ...i, temporadas: i.temporadas.map((x) => x.num !== temp ? x : ({
        ...x, eps: x.eps.map((e) => { const m = porNum.get(e.num); return m ? { ...e, img: e.img || m.still, sinopse: e.sinopse || m.overview, dur: e.dur || m.runtime * 60 } : e; }),
      })) }));
    });
  }, [info, temp]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = useMemo(() => info?.temporadas.find((x) => x.num === temp), [info, temp]);
  const vistosNaTemp = t ? t.eps.filter((e) => vis[e.url]).length : 0;

  function abrirEp(x: InfoSerie, num: string, idx: number) {
    const tp = x.temporadas.find((y) => y.num === num);
    if (!tp) return;
    tocar(tp.eps.map((e) => ({ url: e.url, titulo: p.nome, sub: `T${num} · E${e.num} · ${e.nome}`, tipo: 'episode' as const, item, serieId: p.id, temporada: num, episodio: e.num, img: e.img || p.img })), idx);
    router.push('/player');
  }

  const meta1 = [tm.ano || info?.ano, info?.genero || tm.genero, info ? `${info.temporadas.length} ${info.temporadas.length === 1 ? 'temporada' : 'temporadas'}` : ''].filter(Boolean).join('   ·   ');

  const cabecalho = (
    <View>
      <View style={{ paddingHorizontal: ESPACO.xl, paddingTop: 110 }}>
        <Rotulo>Série</Rotulo>
        <Titulo style={{ marginTop: 4, fontSize: 30, lineHeight: 36 }}>{p.nome}</Titulo>
        <View style={s.meta}>
          {tm.nota ? <View style={s.nota}><Ionicons name="star" size={15} color={COR.amarelo} /><Text style={s.notaTxt}>{nota(tm.nota)}</Text></View> : null}
          <Text style={s.metaTxt}>{meta1}</Text>
        </View>
        {info?.sinopse ? <Text style={s.sinopse} numberOfLines={3}>{info.sinopse}</Text> : null}
        <Pressable onPress={async () => lista && setFav(await alternarFavorito(lista.id, item))} style={s.favBtn}>
          <Ionicons name={fav ? 'star' : 'star-outline'} size={18} color={fav ? COR.amarelo : '#FFF'} />
          <Text style={s.favTxt}>{fav ? 'Favoritada' : 'Favoritar série'}</Text>
        </Pressable>
      </View>
      {info && info.temporadas.length > 1 ? (
        <View style={{ marginTop: ESPACO.xl }}>
          <Chips itens={info.temporadas.map((x) => ({ id: x.num, nome: `Temporada ${x.num}` }))} ativo={temp} onPress={setTemp} />
        </View>
      ) : null}
      <Text style={s.epRot}>EPISÓDIOS{vistosNaTemp ? `  ·  ${vistosNaTemp} de ${t?.eps.length} assistidos` : ''}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: COR.fundo }}>
      {tm.fundo || info?.fundo || p.img ? <Image source={tm.fundo || info?.fundo || p.img} style={s.fundo} contentFit="cover" /> : null}
      <LinearGradient colors={['rgba(8,9,13,0.35)', COR.fundo]} style={s.fundo} />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Pressable onPress={() => router.back()} style={s.voltar} hitSlop={12}><Ionicons name="chevron-back" size={24} color="#FFF" /></Pressable>
        {erro ? <Vazio icone="cloud-offline-outline" texto={erro} />
          : !info ? <Carregando />
          : (
            <FlatList
              data={t?.eps || []}
              keyExtractor={(e) => e.id}
              ListHeaderComponent={cabecalho}
              contentContainerStyle={{ paddingBottom: 60 }}
              renderItem={({ item: e, index }) => <CardEp ep={e} visto={!!vis[e.url]} pos={pos[e.url]} onPress={() => abrirEp(info, temp, index)} />}
            />
          )}
        <Vinheta altura={80} />
      </SafeAreaView>
    </View>
  );
}

function CardEp({ ep, visto, pos, onPress }: { ep: Episodio; visto: boolean; pos?: Posicao; onPress: () => void }) {
  const começado = !visto && pos && pos.pos > 0 && pos.dur > 0;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.ep, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      <View style={s.thumb}>
        {ep.img ? <Image source={ep.img} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={ep.img} /> : <Ionicons name="play" size={22} color={COR.apagado} />}
        {visto ? <View style={s.vistoMask}><Text style={s.vistoTxt}>Assistido</Text></View> : null}
        {começado ? <View style={s.trilho}><View style={[s.barra, { width: `${(pos!.pos / pos!.dur) * 100}%` }]} /></View> : null}
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[s.epTit, visto && { color: COR.mudo }]} numberOfLines={2}>{ep.num}. {ep.nome}</Text>
          {ep.dur ? <Text style={s.epDur}>{duracao(ep.dur)}</Text> : null}
        </View>
        {ep.sinopse ? <Text style={s.epSin} numberOfLines={2}>{ep.sinopse}</Text> : null}
        {começado ? <Text style={s.epRestam}>{restam(pos!.pos, pos!.dur)}</Text> : null}
      </View>
    </Pressable>
  );
}

// Abre no episódio começado; senão no seguinte ao último visto
function proximoAssistir(x: InfoSerie, po: Record<string, Posicao>, vi: Record<string, 1>) {
  let ultimo: { temp: string; idx: number } | null = null;
  for (const t of x.temporadas) for (let i = 0; i < t.eps.length; i++) {
    const u = t.eps[i].url;
    if (po[u] && !vi[u]) return { temp: t.num, idx: i };
    if (vi[u]) ultimo = { temp: t.num, idx: i };
  }
  if (!ultimo) return { temp: x.temporadas[0]?.num || '', idx: 0 };
  const ti = x.temporadas.findIndex((t) => t.num === ultimo!.temp);
  if (ultimo.idx + 1 < x.temporadas[ti].eps.length) return { temp: ultimo.temp, idx: ultimo.idx + 1 };
  if (ti + 1 < x.temporadas.length) return { temp: x.temporadas[ti + 1].num, idx: 0 };
  return ultimo;
}

const s = StyleSheet.create({
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, height: 360 },
  voltar: { position: 'absolute', top: 50, left: ESPACO.lg, zIndex: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: ESPACO.lg, marginTop: ESPACO.md },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  notaTxt: { fontFamily: FONTE.titulo, fontSize: 15, color: COR.amarelo },
  metaTxt: { fontFamily: FONTE.texto, fontSize: 14, color: COR.texto2 },
  sinopse: { fontFamily: FONTE.texto, fontSize: 14, color: '#C9CED9', lineHeight: 21, marginTop: ESPACO.md },
  favBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginTop: ESPACO.lg, height: 38, paddingHorizontal: ESPACO.lg, borderRadius: RAIO.pilula, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  favTxt: { fontFamily: FONTE.titulo, fontSize: 13, color: '#FFF' },
  epRot: { fontFamily: FONTE.titulo, fontSize: 12, color: COR.apagado, letterSpacing: 0.6, marginTop: ESPACO.xl, marginBottom: ESPACO.sm, paddingHorizontal: ESPACO.xl },
  ep: { flexDirection: 'row', gap: ESPACO.md, paddingHorizontal: ESPACO.xl, paddingVertical: ESPACO.md, borderRadius: RAIO.md },
  thumb: { width: 140, height: 79, borderRadius: RAIO.sm, overflow: 'hidden', backgroundColor: COR.superficie2, alignItems: 'center', justifyContent: 'center' },
  vistoMask: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  vistoTxt: { fontFamily: FONTE.titulo, color: '#FFF', fontSize: 13 },
  trilho: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  barra: { height: 4, backgroundColor: COR.vermelho },
  epTit: { flex: 1, fontFamily: FONTE.titulo, fontSize: 14, color: COR.texto, lineHeight: 19 },
  epDur: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo },
  epSin: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo, lineHeight: 17, marginTop: 4 },
  epRestam: { fontFamily: FONTE.titulo, fontSize: 12, color: '#FFF', marginTop: 4 },
});
