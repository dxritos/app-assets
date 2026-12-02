// Primeiro acesso (deitado): texto e botões à esquerda; ID, senha e QR do site à direita.
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Qr from '@/components/Qr';
import { useApp } from '@/lib/contexto';
import { SITE } from '@/lib/site';
import { COR, FONTE, RAIO } from '@/lib/tema';

export default function Ativar() {
  const { disp, atualizar, erro } = useApp();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const verificar = async () => {
    setBusy(true);
    const l = await atualizar();
    setBusy(false);
    if (l.length) router.replace('/(tabs)'); else setMsg('Ainda não há listas neste aparelho. Cadastre no site e toque de novo.');
  };
  const copiar = async (t: string, o: string) => { await Clipboard.setStringAsync(t); setMsg(`${o} copiado.`); };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.tela}>
      <Image source={require('../assets/glow_purple.png')} style={s.brilho} pointerEvents="none" />
      <View style={{ flex: 1, paddingRight: 30 }}>
        <Image source={require('../assets/logo.png')} style={{ width: 110, height: 37 }} contentFit="contain" />
        <Text style={s.tit}>Vamos colocar{'\n'}suas listas</Text>
        <Text style={s.txt}>Abra {SITE.replace('https://', '')} no navegador e entre com os dados ao lado. Se as listas já estão na TV, copie pelo painel para este aparelho.</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
          <Pressable onPress={() => Linking.openURL(SITE)} style={[s.btn, { backgroundColor: '#FFF' }]}><Text style={[s.btnTxt, { color: '#0B0B0C' }]}>Abrir o site</Text></Pressable>
          <Pressable onPress={verificar} style={s.btn}><Ionicons name="refresh" size={15} color="#FFF" /><Text style={s.btnTxt}>{busy ? 'Verificando…' : 'Já cadastrei, continuar'}</Text></Pressable>
        </View>
        {msg || erro ? <Text style={[s.msg, erro && !msg ? { color: COR.vermelho } : null]}>{msg || erro}</Text> : null}
      </View>
      <View style={s.card}>
        <Linha rot="ID DO APARELHO" val={disp?.mac || '…'} onPress={() => disp && copiar(disp.mac, 'ID')} />
        <View style={s.div} />
        <Linha rot="SENHA DO APARELHO" val={disp ? `${disp.key.slice(0, 3)} ${disp.key.slice(3)}` : '…'} onPress={() => disp && copiar(disp.key, 'Senha')} />
        <View style={s.qrBox}>
          <Qr texto={SITE} tamanho={64} />
          <Text style={s.qrTxt}>Ou aponte a câmera de outro celular para abrir o site.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

function Linha({ rot, val, onPress }: { rot: string; val: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}><Text style={s.rot}>{rot}</Text><Text style={s.val} selectable>{val}</Text></View>
      <Ionicons name="copy-outline" size={16} color={COR.mudo} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 44 },
  brilho: { position: 'absolute', left: -420, top: -520, width: 1000, height: 1000, opacity: 0.5 },
  tit: { fontFamily: FONTE.titulo, fontSize: 26, color: COR.texto, lineHeight: 32, marginTop: 28 },
  txt: { fontFamily: FONTE.texto, fontSize: 13, color: COR.mudo, lineHeight: 20, marginTop: 10, maxWidth: 380 },
  btn: { height: 42, borderRadius: 12, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda },
  btnTxt: { fontFamily: FONTE.titulo, fontSize: 13, color: '#FFF' },
  msg: { fontFamily: FONTE.texto, fontSize: 12, color: COR.verde, marginTop: 12 },
  card: { width: 380, backgroundColor: COR.superficie, borderRadius: RAIO.lg, borderWidth: 1, borderColor: COR.borda, padding: 22 },
  rot: { fontFamily: FONTE.titulo, fontSize: 10, color: COR.apagado, letterSpacing: 0.6 },
  val: { fontFamily: FONTE.titulo, fontSize: 24, color: COR.texto, letterSpacing: 1, marginTop: 2 },
  div: { height: 1, backgroundColor: COR.borda, marginVertical: 14 },
  qrBox: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)' },
  qrTxt: { flex: 1, fontFamily: FONTE.texto, fontSize: 11, color: COR.mudo, lineHeight: 16 },
});
