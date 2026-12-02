// Janela do PIN (4 números) para o conteúdo adulto: conferir ou criar (digita duas vezes).
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '@/lib/armazem';
import { conferirPin, definirPin, liberar, responder, usePedidoPin } from '@/lib/pin';
import { COR, FONTE, RAIO } from '@/lib/tema';

export default function PinModal() {
  const pedido = usePedidoPin();
  const [pin, setPin] = useState('');
  const [primeiro, setPrimeiro] = useState('');
  const [erro, setErro] = useState('');
  useEffect(() => { setPin(''); setPrimeiro(''); setErro(''); }, [pedido]);
  if (!pedido) return null;
  const criando = pedido.modo === 'criar';
  const titulo = criando ? (primeiro ? 'Confirme o PIN' : 'Crie um PIN de 4 números') : pedido.titulo || 'Digite o PIN';

  const digito = async (d: string) => {
    if (pin.length >= 4) return;
    const novo = pin + d;
    setPin(novo); setErro(''); vibrar('leve');
    if (novo.length < 4) return;
    if (criando) {
      if (!primeiro) { setTimeout(() => { setPrimeiro(novo); setPin(''); }, 150); return; }
      if (novo !== primeiro) { vibrar('media'); setErro('Os PINs não batem. Comece de novo.'); setTimeout(() => { setPrimeiro(''); setPin(''); }, 700); return; }
      await definirPin(novo); vibrar('ok'); responder(true); return;
    }
    if (await conferirPin(novo)) { liberar(); vibrar('ok'); responder(true); }
    else { vibrar('media'); setErro('PIN errado.'); setTimeout(() => setPin(''), 500); }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => responder(false)} supportedOrientations={['landscape']}>
      <Pressable style={s.veu} onPress={() => responder(false)}>
        <Pressable style={s.caixa} onPress={() => {}}>
          <View style={s.esq}>
            <View style={s.cadeado}><Ionicons name="lock-closed" size={22} color={COR.roxoClaro} /></View>
            <Text style={s.tit}>{titulo}</Text>
            <Text style={s.sub}>{criando ? 'Ele protege as categorias adultas. Guarde bem: sem ele, só reinstalando o app.' : 'Conteúdo adulto protegido.'}</Text>
            <View style={s.bolinhas}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.bola, i < pin.length && s.bolaOn, !!erro && { backgroundColor: '#FF6B6B', borderColor: '#FF6B6B' }]} />)}</View>
            {erro ? <Text style={s.erro}>{erro}</Text> : null}
          </View>
          <View style={s.teclado}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((t, i) => t === '' ? <View key={i} style={s.tecla} /> : (
              <Pressable key={i} onPress={() => (t === '⌫' ? setPin((p) => p.slice(0, -1)) : digito(t))} style={({ pressed }) => [s.tecla, s.teclaOn, pressed && { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                {t === '⌫' ? <Ionicons name="backspace-outline" size={20} color="#FFF" /> : <Text style={s.teclaTxt}>{t}</Text>}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  veu: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  caixa: { flexDirection: 'row', gap: 26, alignItems: 'center', backgroundColor: COR.superficie, borderRadius: RAIO.xl, borderWidth: 1, borderColor: COR.borda, padding: 22 },
  esq: { width: 230 },
  cadeado: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(124,92,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  tit: { fontFamily: FONTE.titulo, fontSize: 17, color: COR.texto, marginTop: 12 },
  sub: { fontFamily: FONTE.texto, fontSize: 11.5, color: COR.mudo, lineHeight: 17, marginTop: 4 },
  bolinhas: { flexDirection: 'row', gap: 12, marginTop: 18 },
  bola: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: COR.apagado },
  bolaOn: { backgroundColor: COR.roxoClaro, borderColor: COR.roxoClaro },
  erro: { fontFamily: FONTE.textoForte, fontSize: 11.5, color: '#FF8A8A', marginTop: 10 },
  teclado: { width: 3 * 58 + 2 * 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tecla: { width: 58, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  teclaOn: { backgroundColor: 'rgba(255,255,255,0.07)' },
  teclaTxt: { fontFamily: FONTE.titulo, fontSize: 19, color: '#FFF' },
});
