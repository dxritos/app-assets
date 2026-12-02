// Primeiro acesso (deitado): texto e botões à esquerda; ID, senha e QR do site à direita.
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Qr from '@/components/Qr';
import { useApp } from '@/lib/contexto';
import { SITE } from '@/lib/site';
import { restaurar, trazerDoAntigo } from '@/lib/nuvem';
import { COR, FONTE, RAIO } from '@/lib/tema';

export default function Ativar() {
  const { disp, atualizar, erro, escolher } = useApp();
  const prm = useLocalSearchParams<{ trazer?: string }>();
  const [antigo, setAntigo] = useState(prm.trazer === '1');
  const [oldMac, setOldMac] = useState('');
  const [oldKey, setOldKey] = useState('');
  const [trazendo, setTrazendo] = useState(false);
  const [erroAntigo, setErroAntigo] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const verificar = async () => {
    setBusy(true);
    const l = await atualizar();
    setBusy(false);
    if (l.length) router.replace('/(tabs)'); else setMsg('Ainda não há listas neste aparelho. Cadastre no site e toque de novo.');
  };
  // celular novo: traz listas + histórico/favoritos do aparelho antigo
  const trazer = async () => {
    setErroAntigo('');
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(oldMac.trim()) || oldKey.replace(/\D/g, '').length !== 6) return setErroAntigo('Confira: o ID tem o formato 02:AB:CD:12:34:56 e a senha tem 6 números.');
    setTrazendo(true);
    try {
      const r = await trazerDoAntigo(oldMac, oldKey);
      const l = await atualizar();
      const { atual } = await restaurar(r.backup, l);
      if (atual != null) escolher(atual);
      setAntigo(false);
      if (l.length) router.replace('/(tabs)'); else setMsg('Pronto, mas o aparelho antigo não tinha listas. Cadastre no site.');
    } catch (e: any) { setErroAntigo(e.message || 'Não deu certo. Tente de novo.'); }
    setTrazendo(false);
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
        <Pressable onPress={() => setAntigo(true)} style={s.antigoBtn} hitSlop={6}><Ionicons name="phone-portrait-outline" size={15} color={COR.roxoClaro} /><Text style={s.antigoTxt}>Já usava o NexoTV em outro celular? Traga tudo de lá</Text></Pressable>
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
      <Modal visible={antigo} transparent animationType="fade" onRequestClose={() => setAntigo(false)} supportedOrientations={['landscape']}>
        <Pressable style={s.veu} onPress={() => !trazendo && setAntigo(false)}>
          <Pressable style={s.modal} onPress={() => {}}>
            <Text style={s.mTit}>Trazer do celular antigo</Text>
            <Text style={s.mTxt}>Digite o ID e a senha do aparelho antigo (estão em Ajustes dele ou no painel do site). Vêm as listas, o histórico, o progresso, os favoritos e as preferências.</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TextInput value={oldMac} onChangeText={(t) => setOldMac(t.toUpperCase())} placeholder="ID: 02:AB:CD:12:34:56" placeholderTextColor={COR.apagado} autoCapitalize="characters" autoCorrect={false} style={[s.input, { flex: 1.4 }]} />
              <TextInput value={oldKey} onChangeText={setOldKey} placeholder="Senha (6 números)" placeholderTextColor={COR.apagado} keyboardType="number-pad" maxLength={7} style={[s.input, { flex: 1 }]} />
            </View>
            {erroAntigo ? <Text style={[s.msg, { color: '#FF8A8A' }]}>{erroAntigo}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setAntigo(false)} style={s.btn} disabled={trazendo}><Text style={s.btnTxt}>Cancelar</Text></Pressable>
              <Pressable onPress={trazer} style={[s.btn, { backgroundColor: COR.roxo, borderColor: COR.roxo }]} disabled={trazendo}>
                {trazendo ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="cloud-download-outline" size={16} color="#FFF" />}
                <Text style={s.btnTxt}>{trazendo ? 'Trazendo…' : 'Trazer'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  antigoBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 16 },
  antigoTxt: { fontFamily: FONTE.textoForte, fontSize: 12, color: COR.roxoClaro },
  veu: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  modal: { width: 520, backgroundColor: COR.superficie, borderRadius: RAIO.lg, borderWidth: 1, borderColor: COR.borda, padding: 22 },
  mTit: { fontFamily: FONTE.titulo, fontSize: 17, color: COR.texto },
  mTxt: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo, lineHeight: 18, marginTop: 6 },
  input: { height: 44, borderRadius: 12, paddingHorizontal: 14, backgroundColor: COR.superficie2, borderWidth: 1, borderColor: COR.borda, color: COR.texto, fontFamily: FONTE.titulo, fontSize: 14 },
  msg: { fontFamily: FONTE.texto, fontSize: 12, color: COR.verde, marginTop: 12 },
  card: { width: 380, backgroundColor: COR.superficie, borderRadius: RAIO.lg, borderWidth: 1, borderColor: COR.borda, padding: 22 },
  rot: { fontFamily: FONTE.titulo, fontSize: 10, color: COR.apagado, letterSpacing: 0.6 },
  val: { fontFamily: FONTE.titulo, fontSize: 24, color: COR.texto, letterSpacing: 1, marginTop: 2 },
  div: { height: 1, backgroundColor: COR.borda, marginVertical: 14 },
  qrBox: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)' },
  qrTxt: { flex: 1, fontFamily: FONTE.texto, fontSize: 11, color: COR.mudo, lineHeight: 16 },
});
