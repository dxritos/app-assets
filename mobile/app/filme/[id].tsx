// Detalhes do filme: capa, nota com estrela, ano · duração · gênero, sinopse; completa com o TMDB se faltar.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao, Mudo, Rotulo, Titulo } from '@/components/ui';
import { alternarFavorito, favoritos, guardarPosicao, posicoes, type Item } from '@/lib/armazem';
import { useApp } from '@/lib/contexto';
import { tocar } from '@/lib/fila';
import { duracao, nota, restam } from '@/lib/formato';
import { meta } from '@/lib/site';
import { filme, urlDe, type InfoFilme } from '@/lib/xtream';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

export default function Filme() {
  const p = useLocalSearchParams<{ id: string; nome: string; img: string; ext: string }>();
  const { lista } = useApp();
  const item: Item = { id: p.id, tipo: 'vod', nome: p.nome, img: p.img, ext: p.ext || undefined };
  const [info, setInfo] = useState<Partial<InfoFilme>>({});
  const [fav, setFav] = useState(false);
  const [pos, setPos] = useState({ pos: 0, dur: 0 });
  const url = lista ? urlDe(lista, item) : '';

  useEffect(() => {
    if (!lista) return;
    (async () => {
      const x = (await filme(lista, p.id)) || ({} as InfoFilme);
      setInfo(x);
      if (!x.sinopse || !x.nota || !x.fundo) {
        const t = await meta('movie', p.nome);
        if (t.found) setInfo((a) => ({
          ...a,
          sinopse: a.sinopse || t.overview, nota: a.nota || t.rating, ano: a.ano || t.year,
          duracao: a.duracao || (t.runtime ? t.runtime * 60 : 0), genero: a.genero || t.genres,
          fundo: a.fundo || t.backdrop, capa: a.capa || t.poster,
        }));
      }
    })();
  }, [lista, p.id, p.nome]);

  useFocusEffect(useCallback(() => {
    if (!lista) return;
    favoritos(lista.id, 'vod').then((f) => setFav(f.some((x) => x.id === p.id)));
    posicoes(lista.id).then((m) => setPos(m[url] || { pos: 0, dur: 0 }));
  }, [lista, p.id, url]));

  const assistir = async (doInicio: boolean) => {
    if (!lista) return;
    if (doInicio) await guardarPosicao(lista.id, url, 0, 0);
    tocar([{ url, titulo: p.nome, tipo: 'vod', item, img: p.img }], 0);
    router.push('/player');
  };

  const linha = [info.ano, duracao(info.duracao || 0), info.genero].filter(Boolean).join('   ·   ');
  const capa = p.img || info.capa;

  return (
    <View style={{ flex: 1, backgroundColor: COR.fundo }}>
      {info.fundo || capa ? <Image source={info.fundo || capa} style={s.fundo} contentFit="cover" blurRadius={info.fundo ? 0 : 12} /> : null}
      <LinearGradient colors={['rgba(8,9,13,0.3)', COR.fundo]} style={s.fundo} />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Pressable onPress={() => router.back()} style={s.voltar} hitSlop={12}><Ionicons name="chevron-back" size={24} color="#FFF" /></Pressable>
        <ScrollView contentContainerStyle={{ padding: ESPACO.xl, paddingTop: 120 }}>
          <View style={{ flexDirection: 'row', gap: ESPACO.lg, alignItems: 'flex-end' }}>
            <View style={s.capa}>{capa ? <Image source={capa} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
            <View style={{ flex: 1 }}>
              <Rotulo>Filme</Rotulo>
              <Titulo style={{ marginTop: 4 }}>{p.nome}</Titulo>
            </View>
          </View>
          <View style={s.meta}>
            {info.nota ? <View style={s.nota}><Ionicons name="star" size={16} color={COR.amarelo} /><Text style={s.notaTxt}>{nota(info.nota)}</Text></View> : null}
            <Text style={s.metaTxt}>{linha}</Text>
          </View>
          <View style={{ gap: ESPACO.sm, marginTop: ESPACO.xl }}>
            {pos.pos > 0 ? (
              <>
                <Botao claro icone="play" texto={`Continuar · ${restam(pos.pos, pos.dur)}`} onPress={() => assistir(false)} />
                <Botao icone="refresh" texto="Do início" onPress={() => assistir(true)} />
              </>
            ) : <Botao claro icone="play" texto="Assistir" onPress={() => assistir(false)} />}
            <Botao icone={fav ? 'star' : 'star-outline'} texto={fav ? 'Remover dos favoritos' : 'Favoritar'} onPress={async () => lista && setFav(await alternarFavorito(lista.id, item))} />
          </View>
          {info.sinopse ? <Text style={s.sinopse}>{info.sinopse}</Text> : null}
          {info.direcao ? <Mudo style={{ marginTop: ESPACO.md }}>Direção: {info.direcao}</Mudo> : null}
          {info.elenco ? <Mudo style={{ marginTop: 4 }} linhas={2}>Elenco: {info.elenco}</Mudo> : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, height: 380 },
  voltar: { position: 'absolute', top: 50, left: ESPACO.lg, zIndex: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  capa: { width: 110, height: 165, borderRadius: RAIO.md, overflow: 'hidden', backgroundColor: COR.superficie2 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: ESPACO.lg, marginTop: ESPACO.lg },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  notaTxt: { fontFamily: FONTE.titulo, fontSize: 16, color: COR.amarelo },
  metaTxt: { fontFamily: FONTE.texto, fontSize: 14, color: COR.texto2 },
  sinopse: { fontFamily: FONTE.texto, fontSize: 15, color: '#C9CED9', lineHeight: 23, marginTop: ESPACO.xl },
});
