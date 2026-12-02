// Ajustes: lista aberta, dados do aparelho (para o site/painel), atualizar listas e sobre.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/lib/contexto';
import { SITE } from '@/lib/site';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

export default function Ajustes() {
  const { listas, lista, escolher, atualizar, disp } = useApp();
  const [msg, setMsg] = useState('');

  const aviso = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };
  const limparCache = async () => {
    const ks = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('c_'));
    await AsyncStorage.multiRemove(ks);
    aviso('Catálogo será baixado de novo ao abrir as seções.');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COR.fundo }}>
      <ScrollView contentContainerStyle={{ padding: ESPACO.lg, paddingBottom: 40 }}>
        <Text style={s.titulo}>Ajustes</Text>

        <Text style={s.secao}>MINHAS LISTAS</Text>
        <View style={s.grupo}>
          {listas.map((l, i) => (
            <Pressable key={l.id} onPress={() => { escolher(l.id); aviso(`Lista "${l.name}" aberta.`); }} style={[s.linha, i > 0 && s.divisor]}>
              <View style={{ flex: 1 }}>
                <Text style={s.nome}>{l.name}</Text>
                <Text style={s.sub}>{l.type === 'xtream' ? 'Xtream' : 'M3U'}</Text>
              </View>
              {lista?.id === l.id ? <Ionicons name="checkmark-circle" size={22} color={COR.roxoClaro} /> : null}
            </Pressable>
          ))}
          <Pressable onPress={async () => { await atualizar(); aviso('Listas atualizadas.'); }} style={[s.linha, listas.length > 0 && s.divisor]}>
            <Ionicons name="refresh" size={20} color={COR.texto2} />
            <Text style={[s.nome, { flex: 1 }]}>Atualizar listas do site</Text>
          </Pressable>
        </View>

        <Text style={s.secao}>ESTE APARELHO</Text>
        <View style={s.grupo}>
          <Pressable onPress={async () => { if (disp) { await Clipboard.setStringAsync(disp.mac); aviso('ID copiado.'); } }} style={s.linha}>
            <View style={{ flex: 1 }}><Text style={s.sub}>ID do aparelho</Text><Text style={s.valor}>{disp?.mac}</Text></View>
            <Ionicons name="copy-outline" size={18} color={COR.mudo} />
          </Pressable>
          <Pressable onPress={async () => { if (disp) { await Clipboard.setStringAsync(disp.key); aviso('Senha copiada.'); } }} style={[s.linha, s.divisor]}>
            <View style={{ flex: 1 }}><Text style={s.sub}>Senha do aparelho</Text><Text style={s.valor}>{disp ? `${disp.key.slice(0, 3)} ${disp.key.slice(3)}` : ''}</Text></View>
            <Ionicons name="copy-outline" size={18} color={COR.mudo} />
          </Pressable>
          <Pressable onPress={() => Linking.openURL(SITE)} style={[s.linha, s.divisor]}>
            <Ionicons name="open-outline" size={20} color={COR.texto2} />
            <Text style={[s.nome, { flex: 1 }]}>Gerenciar listas no site</Text>
          </Pressable>
        </View>

        <Text style={s.secao}>SOBRE</Text>
        <View style={s.grupo}>
          <Pressable onPress={limparCache} style={s.linha}>
            <Ionicons name="trash-outline" size={20} color={COR.texto2} />
            <Text style={[s.nome, { flex: 1 }]}>Baixar o catálogo de novo</Text>
          </Pressable>
          <View style={[s.linha, s.divisor]}>
            <Text style={[s.nome, { flex: 1 }]}>Versão</Text>
            <Text style={s.sub}>{Constants.expoConfig?.version}</Text>
          </View>
        </View>
        {msg ? <Text style={s.msg}>{msg}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  titulo: { fontFamily: FONTE.titulo, fontSize: 28, color: COR.texto, marginTop: ESPACO.sm },
  secao: { fontFamily: FONTE.titulo, fontSize: 12, color: COR.apagado, letterSpacing: 0.6, marginTop: ESPACO.xl, marginBottom: ESPACO.sm },
  grupo: { backgroundColor: COR.superficie, borderRadius: RAIO.lg, borderWidth: 1, borderColor: COR.borda, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: ESPACO.md, paddingHorizontal: ESPACO.lg, paddingVertical: 14 },
  divisor: { borderTopWidth: 1, borderTopColor: COR.borda },
  nome: { fontFamily: FONTE.textoForte, fontSize: 15, color: COR.texto },
  sub: { fontFamily: FONTE.texto, fontSize: 12, color: COR.mudo },
  valor: { fontFamily: FONTE.titulo, fontSize: 18, color: COR.texto, letterSpacing: 0.5, marginTop: 2 },
  msg: { marginTop: ESPACO.lg, textAlign: 'center', fontFamily: FONTE.texto, color: COR.verde },
});
