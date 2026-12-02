// Botão de download (filme / episódio): Baixar → 34% → Baixado. Tocar enquanto baixa pausa; pausado retoma.
import { Ionicons } from '@expo/vector-icons';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '@/lib/armazem';
import { baixar, pausar, pct, remover, retomar, useDownload } from '@/lib/downloads';
import type { Faixa } from '@/lib/fila';
import { COR, FONTE } from '@/lib/tema';

function acao(d: ReturnType<typeof useDownload>['d'], faixa: Faixa, lista: number) {
  if (!d) { baixar([faixa], lista); vibrar('leve'); return; }
  if (d.estado === 'baixando') return pausar(d.id);
  if (d.estado === 'pausado' || d.estado === 'erro') return retomar(d.id);
  if (d.estado === 'pronto' || d.estado === 'fila') {
    const msg = d.estado === 'pronto' ? 'Apagar este download do celular?' : 'Tirar da fila de downloads?';
    if (Platform.OS === 'web') { remover(d.id); return; }
    Alert.alert(faixa.sub || faixa.titulo, msg, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: () => remover(d.id) }]);
  }
}

function rotulo(d: ReturnType<typeof useDownload>['d'], espera: boolean) {
  if (!d) return { icone: 'arrow-down-circle-outline' as const, txt: 'Baixar', cor: '#FFF' };
  switch (d.estado) {
    case 'baixando': return { icone: 'pause-circle-outline' as const, txt: `${pct(d)}%`, cor: '#FFF' };
    case 'pausado': return { icone: 'play-circle-outline' as const, txt: `Pausado · ${pct(d)}%`, cor: COR.texto2 };
    case 'fila': return { icone: 'time-outline' as const, txt: espera ? 'Esperando Wi-Fi' : 'Na fila', cor: COR.texto2 };
    case 'erro': return { icone: 'refresh-circle-outline' as const, txt: 'Tentar de novo', cor: '#FF8A8A' };
    default: return { icone: 'checkmark-circle' as const, txt: 'Baixado', cor: '#59D499' };
  }
}

/** botão grande (tela do filme) */
export default function BotaoBaixar({ faixa, lista }: { faixa: Faixa; lista: number }) {
  const { d, esperandoWifi } = useDownload(faixa.url);
  const r = rotulo(d, esperandoWifi);
  return (
    <Pressable onPress={() => acao(d, faixa, lista)} style={s.btn}>
      <Ionicons name={r.icone} size={17} color={r.cor} />
      <Text style={[s.txt, { color: r.cor }]}>{r.txt}</Text>
      {d?.estado === 'baixando' ? <View style={s.trilho}><View style={[s.barra, { width: `${pct(d)}%` }]} /></View> : null}
    </Pressable>
  );
}

/** ícone pequeno (linha de episódio) */
export function IconeBaixar({ faixa, lista }: { faixa: Faixa; lista: number }) {
  const { d, esperandoWifi } = useDownload(faixa.url);
  const r = rotulo(d, esperandoWifi);
  return (
    <Pressable onPress={() => acao(d, faixa, lista)} hitSlop={8} style={s.icone} accessibilityLabel={r.txt}>
      <Ionicons name={r.icone} size={22} color={d ? r.cor : COR.texto2} />
      {d && d.estado !== 'pronto' ? <Text style={[s.mini, { color: r.cor }]} numberOfLines={1}>{d.estado === 'baixando' ? `${pct(d)}%` : d.estado === 'fila' ? 'fila' : d.estado === 'erro' ? 'erro' : 'pausa'}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { height: 42, borderRadius: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  txt: { fontFamily: FONTE.titulo, fontSize: 13 },
  trilho: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.12)' },
  barra: { height: 3, backgroundColor: COR.roxoClaro },
  icone: { width: 40, alignItems: 'center', justifyContent: 'center' },
  mini: { fontFamily: FONTE.textoForte, fontSize: 8.5, marginTop: 1 },
});
