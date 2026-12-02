// Início: saudação, aviso de vencimento, "Continuar assistindo" e favoritos. Toque retoma direto.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Cartaz, Logo, Mudo } from '@/components/ui';
import { favoritos, posicoes, type Item, type Posicao, type Recente, recentes } from '@/lib/armazem';
import { useApp } from '@/lib/contexto';
import { tocar } from '@/lib/fila';
import { restam } from '@/lib/formato';
import { status } from '@/lib/site';
import { conta } from '@/lib/xtream';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

function saudacao() {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'Bom dia!' : h >= 12 && h < 18 ? 'Boa tarde!' : 'Boa noite!';
}

export default function Inicio() {
  const { lista } = useApp();
  const [rec, setRec] = useState<Recente[]>([]);
  const [pos, setPos] = useState<Record<string, Posicao>>({});
  const [favs, setFavs] = useState<Item[]>([]);
  const [vence, setVence] = useState<number | null>(null);

  useFocusEffect(useCallback(() => {
    status('home', null);
    if (!lista) return;
    recentes(lista.id).then(setRec);
    posicoes(lista.id).then(setPos);
    Promise.all([favoritos(lista.id, 'vod'), favoritos(lista.id, 'series')]).then(([a, b]) => setFavs([...a, ...b].slice(0, 20)));
    conta(lista).then((c) => {
      if (!c?.exp) return setVence(null);
      const d = Math.floor((c.exp * 1000 - Date.now()) / 86400e3);
      setVence(d >= 0 && d <= 7 ? d : null);
    }).catch(() => {});
  }, [lista]));

  const abrirRecente = (r: Recente) => {
    if (r.item.tipo === 'series' && r.serieId) {
      router.push({ pathname: '/serie/[id]', params: { id: r.serieId, nome: r.titulo, img: r.item.img, tocar: '1' } });
      return;
    }
    tocar([{ url: r.url, titulo: r.titulo, sub: r.sub, tipo: r.item.tipo === 'live' ? 'live' : 'vod', item: r.item, img: r.item.img }], 0);
    router.push('/player');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COR.fundo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: ESPACO.xxl }}>
        <View style={s.topo}>
          <Logo altura={28} />
          {lista ? <Text style={s.lista} numberOfLines={1}>{lista.name}</Text> : null}
        </View>
        <View style={{ paddingHorizontal: ESPACO.lg, marginTop: ESPACO.xl }}>
          <Text style={s.ola}>{saudacao()}</Text>
          <Mudo style={{ fontSize: 16, marginTop: 2 }}>O que você quer assistir hoje?</Mudo>
          {vence != null ? (
            <View style={s.aviso}>
              <View style={s.ponto} />
              <Text style={s.avisoTxt}>{vence === 0 ? 'Acesso aos canais expira hoje' : vence === 1 ? 'Acesso aos canais expira amanhã' : `Acesso aos canais expira em ${vence} dias`}</Text>
            </View>
          ) : null}
        </View>

        <View style={s.atalhos}>
          {([['aovivo', 'TV ao vivo', 'tv'], ['filmes', 'Filmes', 'film'], ['series', 'Séries', 'albums']] as const).map(([r, n, ic]) => (
            <Pressable key={r} onPress={() => router.push(`/(tabs)/${r}`)} style={({ pressed }) => [s.atalho, pressed && { opacity: 0.8 }]}>
              <Ionicons name={ic} size={26} color={COR.roxoClaro} />
              <Text style={s.atalhoTxt}>{n}</Text>
            </Pressable>
          ))}
        </View>

        {rec.length ? (
          <>
            <Text style={s.secao}>Continuar assistindo</Text>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={rec} keyExtractor={(r) => `${r.item.tipo}${r.serieId || r.item.id}`}
              contentContainerStyle={{ paddingHorizontal: ESPACO.lg, gap: ESPACO.md }}
              renderItem={({ item: r }) => {
                const p = pos[r.url];
                const tag = r.item.tipo === 'live' ? 'AO VIVO' : r.item.tipo === 'vod' ? 'Filme' : `T${r.temporada} · E${r.episodio}`;
                return (
                  <Pressable onPress={() => abrirRecente(r)} style={{ width: 200 }}>
                    <View style={s.thumb}>
                      {r.item.img ? <Image source={r.item.img} style={StyleSheet.absoluteFill} contentFit={r.item.tipo === 'live' ? 'contain' : 'cover'} /> : null}
                      <View style={[s.tag, r.item.tipo === 'live' && { backgroundColor: COR.aoVivo }]}><Text style={s.tagTxt}>{tag}</Text></View>
                      {p && p.dur ? <View style={s.trilho}><View style={[s.barra, { width: `${(p.pos / p.dur) * 100}%` }]} /></View> : null}
                    </View>
                    <Text style={s.recTit} numberOfLines={1}>{r.titulo}</Text>
                    <Mudo style={{ fontSize: 12 }} linhas={1}>{r.item.tipo === 'live' ? 'Canal ao vivo' : p && p.dur ? restam(p.pos, p.dur) : r.item.tipo === 'series' ? 'Próximo episódio' : 'Assistir de novo'}</Mudo>
                  </Pressable>
                );
              }} />
          </>
        ) : null}

        {favs.length ? (
          <>
            <Text style={s.secao}>Seus favoritos</Text>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={favs} keyExtractor={(x) => x.tipo + x.id}
              contentContainerStyle={{ paddingHorizontal: ESPACO.lg, gap: ESPACO.md }}
              renderItem={({ item: x }) => <Cartaz img={x.img} nome={x.nome} largura={110} favorito onPress={() => router.push({ pathname: x.tipo === 'vod' ? '/filme/[id]' : '/serie/[id]', params: { id: x.id, nome: x.nome, img: x.img, ext: x.ext || '' } })} />} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ESPACO.lg, paddingTop: ESPACO.md, gap: ESPACO.md },
  lista: { flexShrink: 1, fontFamily: FONTE.textoForte, fontSize: 13, color: COR.texto2, backgroundColor: COR.superficie, borderRadius: RAIO.pilula, paddingHorizontal: ESPACO.md, paddingVertical: 6, borderWidth: 1, borderColor: COR.borda, overflow: 'hidden' },
  ola: { fontFamily: FONTE.titulo, fontSize: 32, color: COR.texto },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginTop: ESPACO.md, paddingHorizontal: ESPACO.md, paddingVertical: 7, borderRadius: RAIO.pilula, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: COR.amarelo },
  avisoTxt: { fontFamily: FONTE.texto, fontSize: 13, color: '#C9CEDA' },
  atalhos: { flexDirection: 'row', gap: ESPACO.md, paddingHorizontal: ESPACO.lg, marginTop: ESPACO.xl },
  atalho: { flex: 1, height: 96, borderRadius: RAIO.lg, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda, alignItems: 'center', justifyContent: 'center', gap: 8 },
  atalhoTxt: { fontFamily: FONTE.titulo, fontSize: 14, color: COR.texto },
  secao: { fontFamily: FONTE.titulo, fontSize: 18, color: COR.texto, paddingHorizontal: ESPACO.lg, marginTop: ESPACO.xxl, marginBottom: ESPACO.md },
  thumb: { width: 200, height: 113, borderRadius: RAIO.md, overflow: 'hidden', backgroundColor: COR.superficie2 },
  tag: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  tagTxt: { fontFamily: FONTE.titulo, fontSize: 11, color: '#FFF' },
  trilho: { position: 'absolute', left: 10, right: 10, bottom: 8, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  barra: { height: 4, backgroundColor: COR.vermelho },
  recTit: { fontFamily: FONTE.titulo, fontSize: 14, color: COR.texto, marginTop: 8 },
});
