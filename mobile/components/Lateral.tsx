// Barra lateral (igual ao menu da TV): ícones das seções, com a atual em roxo.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COR, FONTE } from '@/lib/tema';

const ITENS: Record<string, { nome: string; icone: keyof typeof Ionicons.glyphMap }> = {
  index: { nome: 'Início', icone: 'home' },
  aovivo: { nome: 'Ao vivo', icone: 'tv' },
  filmes: { nome: 'Filmes', icone: 'film' },
  series: { nome: 'Séries', icone: 'albums' },
  guia: { nome: 'Guia', icone: 'calendar' },
  downloads: { nome: 'Downloads', icone: 'arrow-down-circle' },
  ajustes: { nome: 'Ajustes', icone: 'settings' },
};

export const LARGURA_LATERAL = 68;

type Props = { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (nome: string) => void } };
export default function Lateral({ state, navigation }: Props) {
  const ins = useSafeAreaInsets();
  return (
    <View style={[s.barra, { paddingLeft: ins.left, width: LARGURA_LATERAL + ins.left }]}>
      <Image source={require('../assets/logo.png')} style={s.logo} contentFit="contain" />
      {state.routes.map((r, i: number) => {
        const it = ITENS[r.name];
        if (!it) return null;
        const on = state.index === i;
        return (
          <Pressable key={r.key} onPress={() => { if (!on) navigation.navigate(r.name); }} style={[s.item, on && s.itemOn]}>
            <Ionicons name={on ? it.icone : (`${it.icone}-outline` as any)} size={20} color={on ? COR.roxoClaro : COR.apagado} />
            <Text style={[s.txt, on && { color: COR.roxoClaro }]}>{it.nome}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  barra: { height: '100%', backgroundColor: '#0C0D13', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.06)', alignItems: 'center', paddingTop: 10, gap: 2 },
  logo: { width: 50, height: 18, marginBottom: 8 },
  item: { width: 56, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  itemOn: { backgroundColor: 'rgba(124,92,255,0.16)' },
  txt: { fontFamily: FONTE.textoForte, fontSize: 8.5, color: COR.apagado },
});
