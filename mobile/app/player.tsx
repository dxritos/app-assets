// Player em tela cheia (horizontal): retoma de onde parou, reconecta sozinho, próximo episódio nos créditos.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { guardarPosicao, guardarRecente, marcarVisto, posicoes } from '@/lib/armazem';
import { useApp } from '@/lib/contexto';
import { atual, avancar, proxima, type Faixa } from '@/lib/fila';
import { status } from '@/lib/site';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

const TENTATIVAS = 5;

export default function Player() {
  const { lista } = useApp();
  const [faixa, setFaixa] = useState<Faixa | undefined>(atual());
  const [carregando, setCarregando] = useState(true);
  const [msg, setMsg] = useState('');
  const [cabecalho, setCabecalho] = useState(true);
  const [cardProx, setCardProx] = useState<'' | 'mostrar' | 'fechado'>('');
  const [restam, setRestam] = useState(0);
  const tentativas = useRef(0);
  const retomar = useRef(0);

  const player = useVideoPlayer(faixa?.url ?? null, (p) => { p.play(); });

  // horizontal enquanto o player está aberto
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => { ScreenOrientation.unlockAsync().catch(() => {}); };
  }, []);

  // ao trocar de faixa: posição salva, "continuar assistindo"
  useEffect(() => {
    if (!faixa || !lista) return;
    tentativas.current = 0;
    setCardProx('');
    setMsg('');
    setCarregando(true);
    (async () => {
      retomar.current = faixa.tipo === 'live' ? 0 : ((await posicoes(lista.id))[faixa.url]?.pos || 0);
      guardarRecente(lista.id, { item: faixa.item, titulo: faixa.titulo, sub: faixa.sub, url: faixa.url, serieId: faixa.serieId, temporada: faixa.temporada, episodio: faixa.episodio, em: Date.now() });
    })();
    const t = setTimeout(() => setCabecalho(false), 4000);
    return () => clearTimeout(t);
  }, [faixa, lista]);

  useEffect(() => {
    const st = player.addListener('statusChange', ({ status: s, error }) => {
      if (s === 'readyToPlay') {
        setCarregando(false);
        setMsg('');
        tentativas.current = 0;
        if (retomar.current > 0) { player.currentTime = retomar.current; retomar.current = 0; }
      } else if (s === 'loading') setCarregando(true);
      else if (s === 'error') {
        if (tentativas.current < TENTATIVAS) {
          tentativas.current += 1;
          setMsg(`Sinal perdido. Reconectando (tentativa ${tentativas.current} de ${TENTATIVAS})…`);
          setTimeout(() => { if (faixa) player.replace(faixa.url); player.play(); }, 3000);
        } else {
          setCarregando(false);
          setMsg(faixa?.tipo === 'live' ? 'Este canal está fora do ar agora. Volte e escolha outro.' : `Não foi possível reproduzir. ${error?.message || ''}`);
        }
      }
    });
    const fim = player.addListener('playToEnd', () => {
      if (!lista || !faixa) return;
      marcarVisto(lista.id, faixa.url);
      guardarPosicao(lista.id, faixa.url, 0, 0);
      if (faixa.tipo === 'episode' && proxima()) setFaixa(avancar(1)); else router.back();
    });
    return () => { st.remove(); fim.remove(); };
  }, [player, faixa, lista]);

  useEffect(() => { if (faixa) player.replace(faixa.url); }, [faixa?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  // a cada 10 s: guarda posição, marca visto nos créditos, mostra o card do próximo episódio
  useEffect(() => {
    let ciclo = 0;
    const id = setInterval(() => {
      if (!lista || !faixa) return;
      const pos = Math.floor(player.currentTime || 0);
      const dur = Math.floor(player.duration || 0);
      ciclo += 1;
      if (faixa.tipo !== 'live' && dur > 0) {
        if (ciclo % 10 === 0) guardarPosicao(lista.id, faixa.url, pos, dur);
        const creditos = faixa.tipo === 'episode' ? Math.max(90, Math.min(150, dur * 0.06)) : Math.max(180, dur * 0.05);
        if (dur - pos <= creditos) marcarVisto(lista.id, faixa.url);
        if (faixa.tipo === 'episode' && proxima() && dur - pos <= creditos && dur > 600) {
          setRestam(Math.max(0, dur - pos));
          setCardProx((c) => (c === '' ? 'mostrar' : c));
        }
      }
      if (ciclo % 60 === 1) status('player', { k: faixa.tipo, t: faixa.titulo, s: faixa.sub, pos, dur, paused: !player.playing });
    }, 1000);
    return () => clearInterval(id);
  }, [player, faixa, lista]);

  const sair = () => {
    if (lista && faixa && faixa.tipo !== 'live') guardarPosicao(lista.id, faixa.url, Math.floor(player.currentTime || 0), Math.floor(player.duration || 0));
    status('home', null);
    router.back();
  };
  const prox = proxima();

  return (
    <View style={s.tela}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls allowsPictureInPicture onTouchStart={() => setCabecalho(true)} />

      {carregando && !msg ? <View style={s.centro} pointerEvents="none"><ActivityIndicator size="large" color="#FFF" /></View> : null}
      {msg ? <View style={s.centro} pointerEvents="none"><Text style={s.msg}>{msg}</Text></View> : null}

      {cabecalho ? (
        <View style={s.topo}>
          <Pressable onPress={sair} hitSlop={14} style={s.voltar}><Ionicons name="chevron-back" size={26} color="#FFF" /></Pressable>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo} numberOfLines={1}>{faixa?.titulo}</Text>
            {faixa?.sub ? <Text style={s.sub} numberOfLines={1}>{faixa.sub}</Text> : null}
          </View>
          {faixa?.tipo === 'live' ? <View style={s.aoVivo}><Text style={s.aoVivoTxt}>AO VIVO</Text></View> : null}
        </View>
      ) : null}

      {cardProx === 'mostrar' && prox ? (
        <View style={s.card}>
          <Text style={s.cardRot}>PRÓXIMO EPISÓDIO</Text>
          <Text style={s.cardTit} numberOfLines={1}>{prox.sub}</Text>
          <Text style={s.cardSub}>{restam > 60 ? 'Créditos a seguir' : `Começa em ${Math.ceil(restam)} s`}</Text>
          <View style={{ flexDirection: 'row', gap: ESPACO.sm, marginTop: ESPACO.md }}>
            <Pressable style={[s.cardBtn, { backgroundColor: '#FFF' }]} onPress={() => { if (lista && faixa) marcarVisto(lista.id, faixa.url); setFaixa(avancar(1)); }}>
              <Text style={[s.cardBtnTxt, { color: '#0B0B0C' }]}>Assistir agora</Text>
            </Pressable>
            <Pressable style={s.cardBtn} onPress={() => setCardProx('fechado')}><Text style={s.cardBtnTxt}>Ver créditos</Text></Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  centro: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: ESPACO.xxl },
  msg: { fontFamily: FONTE.titulo, fontSize: 18, color: '#FFF', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: ESPACO.lg, borderRadius: RAIO.md, overflow: 'hidden' },
  topo: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: ESPACO.md, paddingHorizontal: ESPACO.xl, paddingVertical: ESPACO.lg, backgroundColor: 'rgba(0,0,0,0.45)' },
  voltar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  titulo: { fontFamily: FONTE.titulo, fontSize: 18, color: '#FFF' },
  sub: { fontFamily: FONTE.texto, fontSize: 13, color: COR.texto2 },
  aoVivo: { backgroundColor: COR.aoVivo, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  aoVivoTxt: { fontFamily: FONTE.titulo, fontSize: 12, color: '#FFF' },
  card: { position: 'absolute', right: ESPACO.xl, bottom: 80, width: 340, backgroundColor: 'rgba(15,17,24,0.95)', borderRadius: RAIO.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', padding: ESPACO.lg },
  cardRot: { fontFamily: FONTE.titulo, fontSize: 11, color: COR.roxoClaro, letterSpacing: 0.6 },
  cardTit: { fontFamily: FONTE.titulo, fontSize: 16, color: '#FFF', marginTop: 4 },
  cardSub: { fontFamily: FONTE.texto, fontSize: 13, color: COR.mudo, marginTop: 2 },
  cardBtn: { flex: 1, height: 40, borderRadius: RAIO.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  cardBtnTxt: { fontFamily: FONTE.titulo, fontSize: 13, color: '#FFF' },
});
