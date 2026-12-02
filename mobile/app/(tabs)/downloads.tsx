// Downloads: o que está baixando (com progresso) e o que já pode ser assistido sem internet.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { definirSoWifi, espacoLivre, pausar, pct, remover, removerTodos, retomar, tamanho, useDownloads, type Download } from '@/lib/downloads';
import { tocar } from '@/lib/fila';
import { COR, FONTE, RAIO } from '@/lib/tema';

const confirmar = (titulo: string, msg: string, ok: () => void) => {
  if (Platform.OS === 'web') return ok();
  Alert.alert(titulo, msg, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: ok }]);
};

export default function Downloads() {
  const { itens, soWifi, esperandoWifi, usado } = useDownloads();
  const [livre, setLivre] = useState(0);
  useEffect(() => { espacoLivre().then(setLivre); }, [itens.length]);

  const ativos = useMemo(() => itens.filter((d) => d.estado !== 'pronto').sort((a, b) => a.criado - b.criado), [itens]);
  const prontos = useMemo(() => itens.filter((d) => d.estado === 'pronto').sort((a, b) => b.criado - a.criado), [itens]);

  function assistir(d: Download) {
    if (d.tipo === 'episode') {
      // fila com os episódios baixados da mesma série, na ordem
      const eps = prontos.filter((x) => x.tipo === 'episode' && x.serieId === d.serieId)
        .sort((a, b) => Number(a.temporada) - Number(b.temporada) || Number(a.episodio) - Number(b.episodio));
      tocar(eps, Math.max(0, eps.findIndex((x) => x.id === d.id)));
    } else tocar([d], 0);
    router.push('/player');
  }

  const resumo = [`${prontos.length} ${prontos.length === 1 ? 'pronto' : 'prontos'}`, usado ? `${tamanho(usado)} usados` : '', livre ? `${tamanho(livre)} livres` : ''].filter(Boolean).join('  ·  ');

  return (
    <SafeAreaView edges={['top', 'right']} style={{ flex: 1, backgroundColor: COR.fundo }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 14, paddingBottom: 40 }}>
        <View style={s.topo}>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo}>Downloads</Text>
            <Text style={s.resumo}>{resumo}</Text>
          </View>
          <Pressable onPress={() => definirSoWifi(!soWifi)} style={s.pilula}>
            <Ionicons name="wifi" size={15} color={soWifi ? COR.roxoClaro : COR.mudo} />
            <Text style={s.pilulaTxt}>Só no Wi-Fi</Text>
            <View style={[s.chave, soWifi && { backgroundColor: COR.roxo }]}><View style={[s.bola, soWifi && { alignSelf: 'flex-end' }]} /></View>
          </Pressable>
          {itens.length ? (
            <Pressable onPress={() => confirmar('Apagar todos os downloads?', 'Os arquivos saem do celular. Dá pra baixar de novo depois.', removerTodos)} style={s.pilula}>
              <Ionicons name="trash-outline" size={15} color={COR.mudo} />
              <Text style={s.pilulaTxt}>Apagar tudo</Text>
            </Pressable>
          ) : null}
        </View>

        {!itens.length ? (
          <View style={s.vazio}>
            <Ionicons name="arrow-down-circle-outline" size={46} color={COR.apagado} />
            <Text style={s.vazioTit}>Nada baixado ainda</Text>
            <Text style={s.vazioTxt}>Toque em Baixar num filme, ou no ícone ao lado de um episódio, para assistir sem internet (no avião, na estrada…).</Text>
          </View>
        ) : null}

        {ativos.length ? (
          <>
            <Text style={s.secao}>BAIXANDO{esperandoWifi ? '  ·  ESPERANDO WI-FI' : ''}</Text>
            <View style={s.grupo}>{ativos.map((d, i) => <Linha key={d.id} d={d} primeira={i === 0} esperandoWifi={esperandoWifi} />)}</View>
            <Text style={s.dica}>Baixa um por vez (cada download usa uma conexão da sua lista). Mantenha o app aberto ou em segundo plano até terminar.</Text>
          </>
        ) : null}

        {prontos.length ? (
          <>
            <Text style={s.secao}>PRONTOS PARA ASSISTIR SEM INTERNET</Text>
            <View style={s.grupo}>{prontos.map((d, i) => <Linha key={d.id} d={d} primeira={i === 0} onPress={() => assistir(d)} />)}</View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Linha({ d, primeira, onPress, esperandoWifi }: { d: Download; primeira: boolean; onPress?: () => void; esperandoWifi?: boolean }) {
  const p = pct(d);
  const estado = d.estado === 'baixando' ? `${p}%  ·  ${tamanho(d.bytes)}${d.total ? ` de ${tamanho(d.total)}` : ''}`
    : d.estado === 'pausado' ? `Pausado em ${p}%`
    : d.estado === 'fila' ? (esperandoWifi ? 'Esperando Wi-Fi' : 'Na fila')
    : d.estado === 'erro' ? d.erro || 'Falhou'
    : tamanho(d.bytes);
  const img = d.img || d.item.img;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.linha, !primeira && s.div, pressed && { backgroundColor: 'rgba(255,255,255,0.04)' }]}>
      <View style={s.thumb}>
        {img ? <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Ionicons name={d.tipo === 'episode' ? 'albums-outline' : 'film-outline'} size={20} color={COR.apagado} />}
        {d.estado === 'pronto' ? <View style={s.playMini}><Ionicons name="play" size={14} color="#FFF" /></View> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.nome} numberOfLines={1}>{d.titulo}</Text>
        {d.sub ? <Text style={s.sub} numberOfLines={1}>{d.sub}</Text> : null}
        <Text style={[s.estado, d.estado === 'erro' && { color: '#FF8A8A' }, d.estado === 'pronto' && { color: COR.mudo }]} numberOfLines={1}>{estado}</Text>
        {d.estado === 'baixando' || d.estado === 'pausado' ? <View style={s.trilho}><View style={[s.barra, { width: `${p}%` }, d.estado === 'pausado' && { backgroundColor: COR.apagado }]} /></View> : null}
      </View>
      {d.estado === 'baixando' ? <Botao icone="pause" onPress={() => pausar(d.id)} /> : null}
      {d.estado === 'pausado' || d.estado === 'erro' ? <Botao icone={d.estado === 'erro' ? 'refresh' : 'play'} onPress={() => retomar(d.id)} /> : null}
      <Botao icone="trash-outline" onPress={() => confirmar(d.sub || d.titulo, d.estado === 'pronto' ? 'Apagar este download do celular?' : 'Cancelar este download?', () => remover(d.id))} />
    </Pressable>
  );
}

function Botao({ icone, onPress }: { icone: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return <Pressable onPress={onPress} hitSlop={6} style={s.botao}><Ionicons name={icone} size={17} color="#FFF" /></Pressable>;
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo: { fontFamily: FONTE.titulo, fontSize: 20, color: COR.texto },
  resumo: { fontFamily: FONTE.texto, fontSize: 11.5, color: COR.mudo, marginTop: 1 },
  pilula: { height: 36, borderRadius: RAIO.pilula, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda },
  pilulaTxt: { fontFamily: FONTE.textoForte, fontSize: 12, color: COR.texto },
  chave: { width: 32, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.15)', padding: 2, justifyContent: 'center' },
  bola: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFF' },
  secao: { fontFamily: FONTE.titulo, fontSize: 10, color: COR.apagado, letterSpacing: 0.6, marginTop: 16, marginBottom: 6 },
  grupo: { backgroundColor: COR.superficie, borderRadius: RAIO.md, borderWidth: 1, borderColor: COR.borda, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 9 },
  div: { borderTopWidth: 1, borderTopColor: COR.borda },
  thumb: { width: 96, height: 54, borderRadius: 9, overflow: 'hidden', backgroundColor: COR.superficie2, alignItems: 'center', justifyContent: 'center' },
  playMini: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  nome: { fontFamily: FONTE.textoForte, fontSize: 12.5, color: COR.texto },
  sub: { fontFamily: FONTE.texto, fontSize: 10.5, color: COR.texto2 },
  estado: { fontFamily: FONTE.textoForte, fontSize: 10.5, color: COR.roxoClaro, marginTop: 2 },
  trilho: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.10)', marginTop: 5, overflow: 'hidden' },
  barra: { height: 3, borderRadius: 2, backgroundColor: COR.roxoClaro },
  botao: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  dica: { fontFamily: FONTE.texto, fontSize: 10.5, color: COR.apagado, marginTop: 6, marginLeft: 4 },
  vazio: { alignItems: 'center', marginTop: 60, gap: 6 },
  vazioTit: { fontFamily: FONTE.titulo, fontSize: 15, color: COR.texto, marginTop: 6 },
  vazioTxt: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo, textAlign: 'center', maxWidth: 380, lineHeight: 18 },
});
