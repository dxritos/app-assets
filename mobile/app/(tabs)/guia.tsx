// Guia de programação em grade (como na TV): canais nas linhas, 2 horas nas colunas, linha vermelha no "agora".
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Categorias from '@/components/Categorias';
import { LARGURA_LATERAL } from '@/components/Lateral';
import { alternarLembrete, useLembretes } from '@/lib/lembretes';
import { Carregando, Vazio, Vinheta } from '@/components/ui';
import type { Item } from '@/lib/armazem';
import { epgDe, hm, type Prog } from '@/lib/epg';
import { tocar } from '@/lib/fila';
import { useCatalogo } from '@/lib/useCatalogo';
import { urlDe } from '@/lib/xtream';
import { COR, FONTE, RAIO } from '@/lib/tema';

const JANELA = 7200;
const COL_CANAL = 140;

export default function Guia() {
  const { lista, cats, todos, carregando, erro } = useCatalogo('live');
  const { width } = useWindowDimensions();
  const ins = useSafeAreaInsets(); // câmera/bordas do celular deitado
  const [cat, setCat] = useState<string | null>(null);
  const [inicio, setInicio] = useState(() => Math.floor(Date.now() / 1000 / 1800) * 1800);
  const [foco, setFoco] = useState<{ c: Item; p: Prog } | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const lembretes = useLembretes();
  const [avisoL, setAvisoL] = useState('');
  const [, setTickReal] = useState(0);
  // a programação chega canal por canal: junta as chegadas e redesenha no máximo 2x por segundo
  const tickPend = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setTick = useCallback((_f?: (t: number) => number) => {
    if (tickPend.current) return;
    tickPend.current = setTimeout(() => { tickPend.current = null; setTickReal((t) => t + 1); }, 500);
  }, []);
  useEffect(() => () => { if (tickPend.current) clearTimeout(tickPend.current); }, []);

  const catAtual = cat ?? cats[0]?.id ?? '';
  const canais = useMemo(() => todos.filter((x) => x.cat === catAtual).slice(0, 300), [todos, catAtual]);
  const nomeCat = cats.find((c) => c.id === catAtual)?.nome || '';
  const larg = width - ins.left - ins.right - LARGURA_LATERAL - 24 - COL_CANAL - 8;
  const px = (t: number) => ((t - inicio) / JANELA) * larg;
  const agoraS = Date.now() / 1000;

  const assistir = (c: Item) => {
    if (!lista) return;
    const i = canais.findIndex((x) => x.id === c.id);
    tocar(canais.map((x) => ({ url: urlDe(lista, x), titulo: x.nome, sub: nomeCat, tipo: 'live' as const, item: x, img: x.img })), Math.max(0, i));
    router.push('/player');
  };

  return (
    <SafeAreaView edges={['top', 'right']} style={{ flex: 1, backgroundColor: COR.fundo, paddingHorizontal: 12, paddingTop: 12 }}>
      <View style={s.topo}>
        <View style={{ flex: 1 }}>
          <Text style={s.rot}>GUIA DE PROGRAMAÇÃO{nomeCat ? ` · ${nomeCat.toUpperCase()}` : ''}</Text>
          <Text style={s.tit} numberOfLines={1}>{foco ? foco.p.titulo : 'Escolha um programa'}</Text>
          <Text style={s.sub} numberOfLines={1}>{avisoL ? avisoL : foco ? `${foco.c.nome} · ${hm(foco.p.inicio)} – ${hm(foco.p.fim)}${foco.p.inicio <= agoraS && agoraS < foco.p.fim ? ` · começou há ${Math.floor((agoraS - foco.p.inicio) / 60)} min` : foco.p.inicio > agoraS ? ` · começa em ${Math.ceil((foco.p.inicio - agoraS) / 60)} min` : ''}` : 'Toque num programa para ver; toque de novo para assistir.'}</Text>
        </View>
        {foco && foco.p.inicio > agoraS ? (
          <Pressable onPress={async () => {
            const r = await alternarLembrete({ canal: foco.c.id, cat: foco.c.cat, nomeCanal: foco.c.nome, titulo: foco.p.titulo, inicio: foco.p.inicio });
            setAvisoL(r === true ? 'Lembrete criado' : r === false ? 'Lembrete cancelado' : r); setTimeout(() => setAvisoL(''), 3000);
          }} style={[s.pilula, lembretes.tem(foco.c.id, foco.p.inicio) && { backgroundColor: COR.roxo, borderColor: COR.roxo }]}>
            <Ionicons name={lembretes.tem(foco.c.id, foco.p.inicio) ? 'notifications' : 'notifications-outline'} size={14} color="#FFF" />
            <Text style={[s.pilulaTxt, { color: '#FFF' }]}>{lembretes.tem(foco.c.id, foco.p.inicio) ? 'Vou avisar' : 'Me avise'}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => setEscolhendo(true)} style={s.pilula}><Ionicons name="albums-outline" size={14} color={COR.texto2} /><Text style={s.pilulaTxt} numberOfLines={1}>{nomeCat || 'Categoria'}</Text><Ionicons name="chevron-down" size={14} color={COR.texto2} /></Pressable>
        <Pressable onPress={() => setInicio((x) => x - 1800)} style={s.seta}><Ionicons name="chevron-back" size={16} color="#FFF" /></Pressable>
        <Pressable onPress={() => setInicio(Math.floor(Date.now() / 1000 / 1800) * 1800)} style={s.pilula}><Text style={s.pilulaTxt}>Agora</Text></Pressable>
        <Pressable onPress={() => setInicio((x) => x + 1800)} style={s.seta}><Ionicons name="chevron-forward" size={16} color="#FFF" /></Pressable>
      </View>

      <View style={[s.horas, { marginLeft: COL_CANAL + 8 }]}>
        {[0, 1, 2, 3].map((k) => <Text key={k} style={[s.hora, { width: larg / 4 }]}>{hm(inicio + k * 1800)}</Text>)}
      </View>

      {carregando ? <Carregando texto="Carregando canais…" />
        : erro ? <Vazio icone="cloud-offline-outline" texto={erro} />
        : !canais.length ? <Vazio icone="calendar-outline" texto="Nenhum canal nesta categoria." />
        : (
          <View style={{ flex: 1 }}>
            <FlatList
              data={canais}
              keyExtractor={(x) => x.id}
              contentContainerStyle={{ gap: 6, paddingBottom: 40 }}
              initialNumToRender={8}
              windowSize={5}
              renderItem={({ item: c }) => {
                const progs = lista ? epgDe(lista, c.id, 10, () => setTick((t) => t + 1)) : null;
                const vis = (progs || []).filter((p) => p.fim > inicio && p.inicio < inicio + JANELA);
                return (
                  <View style={s.linha}>
                    <Pressable onPress={() => assistir(c)} style={s.canal}>
                      <View style={s.logo}>{c.img ? <Image source={c.img} style={{ width: 30, height: 20 }} contentFit="contain" /> : null}</View>
                      <Text style={s.canalTxt} numberOfLines={1}>{c.nome}</Text>
                    </Pressable>
                    <View style={{ width: larg, height: 44 }}>
                      {progs == null ? <View style={[s.prog, { left: 0, width: larg }]}><Text style={s.progSub}>Carregando…</Text></View>
                        : !vis.length ? <View style={[s.prog, { left: 0, width: larg }]}><Text style={s.progSub}>Sem informação</Text></View>
                        : vis.map((p) => {
                          const x1 = Math.max(0, px(p.inicio)); const x2 = Math.min(larg, px(p.fim));
                          const on = foco?.c.id === c.id && foco.p.inicio === p.inicio;
                          const agora = p.inicio <= agoraS && agoraS < p.fim;
                          const conteudo = (<><Text style={s.progTit} numberOfLines={1}>{p.titulo}</Text><Text style={[s.progSub, on && { color: '#E9E4FF' }]}>{hm(p.inicio)}</Text></>);
                          return (
                            <Pressable key={p.inicio} onPress={() => (on && agora ? assistir(c) : setFoco({ c, p }))} style={{ position: 'absolute', left: x1 + 2, width: Math.max(4, x2 - x1 - 4), height: 44 }}>
                              {on ? <LinearGradient colors={['#8F73FF', '#5E3FE6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.progBox, { borderWidth: 2, borderColor: '#FFF' }]}>{conteudo}</LinearGradient>
                                : <View style={[s.progBox, { backgroundColor: agora ? '#1d2030' : COR.superficie2 }]}>{conteudo}</View>}
                            </Pressable>
                          );
                        })}
                    </View>
                  </View>
                );
              }}
            />
            {agoraS >= inicio && agoraS < inicio + JANELA ? <View pointerEvents="none" style={[s.agoraLinha, { left: COL_CANAL + 8 + px(agoraS) }]} /> : null}
            <Vinheta altura={50} />
          </View>
        )}

      <Modal visible={escolhendo} transparent animationType="fade" onRequestClose={() => setEscolhendo(false)} supportedOrientations={['landscape']}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={() => setEscolhendo(false)}>
          <View style={s.gaveta}><Categorias cats={cats} ativa={catAtual} onEscolher={(id) => { setCat(id); setFoco(null); setEscolhendo(false); }} largura={260} /></View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rot: { fontFamily: FONTE.titulo, fontSize: 10, color: COR.roxoClaro, letterSpacing: 0.6 },
  tit: { fontFamily: FONTE.titulo, fontSize: 15, color: COR.texto, marginTop: 1 },
  sub: { fontFamily: FONTE.texto, fontSize: 10.5, color: COR.texto2 },
  pilula: { height: 32, maxWidth: 190, borderRadius: RAIO.pilula, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda },
  pilulaTxt: { fontFamily: FONTE.textoForte, fontSize: 12, color: COR.texto2, flexShrink: 1 },
  seta: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda },
  horas: { flexDirection: 'row', marginTop: 10, marginBottom: 6 },
  hora: { fontFamily: FONTE.titulo, fontSize: 10, color: COR.mudo, borderLeftWidth: 1, borderLeftColor: '#262935', paddingLeft: 6 },
  linha: { flexDirection: 'row', gap: 8 },
  canal: { width: COL_CANAL, height: 44, borderRadius: 10, backgroundColor: COR.superficie2, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 7 },
  logo: { width: 32, height: 22, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  canalTxt: { flex: 1, fontFamily: FONTE.textoForte, fontSize: 11, color: COR.texto },
  prog: { position: 'absolute', height: 44, borderRadius: 10, backgroundColor: COR.superficie2, justifyContent: 'center', paddingHorizontal: 10 },
  progBox: { flex: 1, borderRadius: 10, paddingHorizontal: 8, justifyContent: 'center' },
  progTit: { fontFamily: FONTE.textoForte, fontSize: 10.5, color: COR.texto },
  progSub: { fontFamily: FONTE.texto, fontSize: 9.5, color: COR.mudo },
  agoraLinha: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: COR.aoVivo },
  gaveta: { position: 'absolute', left: 0, top: 0, bottom: 0, borderTopRightRadius: 18, borderBottomRightRadius: 18, overflow: 'hidden' },
});
