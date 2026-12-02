// Primeiro acesso: mostra o ID e a senha deste celular para cadastrar listas no site (igual à TV).
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao, Logo, Mudo, Titulo } from '@/components/ui';
import { useApp } from '@/lib/contexto';
import { SITE } from '@/lib/site';
import { COR, ESPACO, FONTE, RAIO } from '@/lib/tema';

export default function Ativar() {
  const { disp, atualizar, erro } = useApp();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const verificar = async () => {
    setBusy(true);
    const l = await atualizar();
    setBusy(false);
    if (l.length) router.replace('/(tabs)');
    else setMsg('Ainda não há listas neste celular. Cadastre no site e toque de novo.');
  };
  const copiar = async (t: string, o: string) => { await Clipboard.setStringAsync(t); setMsg(`${o} copiado.`); };

  return (
    <SafeAreaView style={s.tela}>
      <Logo altura={34} />
      <View style={{ marginTop: ESPACO.xxl }}>
        <Titulo>Vamos colocar suas listas</Titulo>
        <Mudo style={{ marginTop: ESPACO.sm }}>Entre em {SITE.replace('https://', '')} com os dados abaixo e adicione suas listas. Se elas já estão na TV, copie pelo painel para este celular.</Mudo>
      </View>

      <View style={s.card}>
        <Linha rotulo="ID do aparelho" valor={disp?.mac || '…'} onPress={() => disp && copiar(disp.mac, 'ID')} />
        <View style={s.div} />
        <Linha rotulo="Senha do aparelho" valor={disp ? `${disp.key.slice(0, 3)} ${disp.key.slice(3)}` : '…'} onPress={() => disp && copiar(disp.key, 'Senha')} />
      </View>

      <View style={{ gap: ESPACO.md, marginTop: ESPACO.xl }}>
        <Botao claro icone="open-outline" texto="Abrir o site" onPress={() => Linking.openURL(SITE)} />
        <Botao icone="refresh" texto={busy ? 'Verificando…' : 'Já cadastrei, continuar'} onPress={verificar} />
      </View>
      {msg || erro ? <Text style={[s.msg, erro && !msg ? { color: COR.vermelho } : null]}>{msg || erro}</Text> : null}
    </SafeAreaView>
  );
}

function Linha({ rotulo, valor, onPress }: { rotulo: string; valor: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.linha}>
      <Text style={s.rot}>{rotulo}</Text>
      <Text style={s.val} selectable>{valor}</Text>
      <Text style={s.copiar}>Toque para copiar</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo, padding: ESPACO.xl, paddingTop: ESPACO.xxl },
  card: { marginTop: ESPACO.xxl, backgroundColor: COR.superficie, borderRadius: RAIO.lg, borderWidth: 1, borderColor: COR.borda, padding: ESPACO.lg },
  linha: { paddingVertical: ESPACO.sm },
  rot: { fontFamily: FONTE.titulo, fontSize: 12, color: COR.apagado, textTransform: 'uppercase', letterSpacing: 0.6 },
  val: { fontFamily: FONTE.titulo, fontSize: 26, color: COR.texto, marginTop: 4, letterSpacing: 1 },
  copiar: { fontFamily: FONTE.texto, fontSize: 12, color: COR.roxoClaro, marginTop: 2 },
  div: { height: 1, backgroundColor: COR.borda, marginVertical: ESPACO.sm },
  msg: { marginTop: ESPACO.lg, fontFamily: FONTE.texto, color: COR.verde, textAlign: 'center' },
});
