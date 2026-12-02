// Download no estilo Netflix: seta → anel enchendo → check roxo. Tocar abre um menu com o que dá pra fazer
// (baixar agora, pausar, retomar, assistir, apagar).
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Anel from '@/components/Anel';
import { vibrar } from '@/lib/armazem';
import { baixar, baixarAgora, pausar, pct, remover, retomar, tamanho, useDownload, type Download } from '@/lib/downloads';
import type { Faixa } from '@/lib/fila';
import { COR, FONTE, RAIO } from '@/lib/tema';

type Props = { faixa: Faixa; lista: number; onAssistir?: () => void };

/** símbolo do estado (usado no botão grande, no ícone do episódio e na tela de Downloads) */
export function Simbolo({ d, tam = 24, semWifi }: { d?: Download; tam?: number; semWifi?: boolean }) {
  if (!d) return <Ionicons name="arrow-down-circle-outline" size={tam} color="#FFF" />;
  switch (d.estado) {
    case 'pronto': return <View style={[s.ok, { width: tam, height: tam, borderRadius: tam / 2 }]}><Ionicons name="checkmark" size={tam * 0.62} color="#FFF" /></View>;
    case 'erro': return <Ionicons name="alert-circle" size={tam} color="#FF6B6B" />;
    case 'baixando': return <Anel p={pct(d) / 100} tam={tam} cor={COR.roxoClaro}><View style={{ width: tam * 0.26, height: tam * 0.26, borderRadius: 1.5, backgroundColor: '#FFF' }} /></Anel>;
    case 'pausado': return <Anel p={pct(d) / 100} tam={tam} cor={COR.mudo}><Ionicons name="play" size={tam * 0.4} color="#FFF" style={{ marginLeft: 1 }} /></Anel>;
    default: return <Anel p={0} tam={tam} trilho={semWifi ? 'rgba(255,197,51,0.6)' : 'rgba(255,255,255,0.35)'}><Ionicons name={semWifi ? 'wifi' : 'time-outline'} size={tam * 0.45} color={semWifi ? COR.amarelo : COR.texto2} /></Anel>;
  }
}

export function textoEstado(d: Download | undefined, posFila: number, semWifi: boolean) {
  if (!d) return 'Baixar';
  switch (d.estado) {
    case 'pronto': return 'Baixado';
    case 'baixando': return d.total ? `Baixando · ${pct(d)}%` : 'Começando…';
    case 'pausado': return `Pausado · ${pct(d)}%`;
    case 'erro': return 'Falhou';
    default: return semWifi ? 'Esperando Wi-Fi' : posFila > 1 ? `Na fila · ${posFila}º` : 'Na fila';
  }
}

function useMenu({ faixa, lista, onAssistir }: Props) {
  const { d, semWifi, posFila } = useDownload(faixa.url);
  const [aberto, setAberto] = useState(false);
  const tocar = () => {
    if (!d) { baixar([faixa], lista); vibrar('leve'); return; }
    vibrar('leve');
    setAberto(true);
  };
  const opcoes: { icone: keyof typeof Ionicons.glyphMap; txt: string; acao: () => void; perigo?: boolean }[] = [];
  if (d) {
    if (d.estado === 'pronto' && onAssistir) opcoes.push({ icone: 'play', txt: 'Assistir', acao: onAssistir });
    if (d.estado === 'fila' && posFila > 1) opcoes.push({ icone: 'flash-outline', txt: 'Baixar agora', acao: () => baixarAgora(d.id) });
    if (d.estado === 'baixando') opcoes.push({ icone: 'pause', txt: 'Pausar download', acao: () => pausar(d.id) });
    if (d.estado === 'pausado') opcoes.push({ icone: 'play', txt: 'Continuar download', acao: () => retomar(d.id) });
    if (d.estado === 'erro') opcoes.push({ icone: 'refresh', txt: 'Tentar de novo', acao: () => retomar(d.id) });
    opcoes.push({ icone: 'trash-outline', txt: d.estado === 'pronto' ? 'Apagar download' : 'Cancelar download', acao: () => remover(d.id), perigo: true });
  }
  const menu = d ? (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)} supportedOrientations={['landscape']}>
      <Pressable style={s.veu} onPress={() => setAberto(false)}>
        <Pressable style={s.menu} onPress={() => {}}>
          <View style={s.menuTopo}>
            <Simbolo d={d} tam={30} semWifi={semWifi} />
            <View style={{ flex: 1 }}>
              <Text style={s.menuTit} numberOfLines={1}>{faixa.sub || faixa.titulo}</Text>
              <Text style={s.menuSub} numberOfLines={2}>{d.estado === 'erro' ? d.erro : `${textoEstado(d, posFila, semWifi)}${d.total ? `  ·  ${d.estado === 'pronto' ? tamanho(d.total) : `${tamanho(d.bytes)} de ${tamanho(d.total)}`}` : ''}`}</Text>
            </View>
          </View>
          {opcoes.map((o) => (
            <Pressable key={o.txt} onPress={() => { setAberto(false); o.acao(); }} style={({ pressed }) => [s.opcao, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
              <Ionicons name={o.icone} size={18} color={o.perigo ? '#FF8A8A' : '#FFF'} />
              <Text style={[s.opcaoTxt, o.perigo && { color: '#FF8A8A' }]}>{o.txt}</Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  ) : null;
  return { d, semWifi, posFila, tocar, menu };
}

/** botão grande (tela do filme) */
export default function BotaoBaixar(props: Props) {
  const { d, semWifi, posFila, tocar, menu } = useMenu(props);
  return (
    <>
      <Pressable onPress={tocar} style={s.btn}>
        <Simbolo d={d} tam={20} semWifi={semWifi} />
        <Text style={s.txt}>{textoEstado(d, posFila, semWifi)}</Text>
      </Pressable>
      {menu}
    </>
  );
}

/** ícone (linha de episódio) */
export function IconeBaixar(props: Props) {
  const { d, semWifi, tocar, menu } = useMenu(props);
  return (
    <>
      <Pressable onPress={tocar} hitSlop={8} style={s.icone} accessibilityLabel={textoEstado(d, 0, semWifi)}>
        <Simbolo d={d} tam={24} semWifi={semWifi} />
      </Pressable>
      {menu}
    </>
  );
}

const s = StyleSheet.create({
  btn: { height: 42, borderRadius: 12, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  txt: { fontFamily: FONTE.titulo, fontSize: 13, color: '#FFF' },
  icone: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  ok: { backgroundColor: COR.roxo, alignItems: 'center', justifyContent: 'center' },
  veu: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'flex-end' },
  menu: { width: 420, backgroundColor: '#12141C', borderTopLeftRadius: RAIO.xl, borderTopRightRadius: RAIO.xl, borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 12 },
  menuTopo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingBottom: 10, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  menuTit: { fontFamily: FONTE.titulo, fontSize: 14, color: '#FFF' },
  menuSub: { fontFamily: FONTE.texto, fontSize: 11.5, color: COR.mudo, marginTop: 1 },
  opcao: { height: 44, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  opcaoTxt: { fontFamily: FONTE.textoForte, fontSize: 13.5, color: '#FFF' },
});
