// Coluna de categorias (como na TV): busca, Todos/Favoritos/Assistidos e as categorias com contagem.
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Vinheta } from '@/components/ui';
import { pedirPin } from '@/lib/pin';
import { COR, FONTE, RAIO } from '@/lib/tema';

export type Cat = { id: string; nome: string; total?: number; bloqueada?: boolean };

export default function Categorias({ cats, ativa, onEscolher, largura = 200 }: { cats: Cat[]; ativa: string; onEscolher: (id: string) => void; largura?: number }) {
  const [q, setQ] = useState('');
  const vis = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? cats.filter((c) => c.nome.toLowerCase().includes(t)) : cats;
  }, [cats, q]);
  return (
    <View style={[s.col, { width: largura }]}>
      <View style={s.busca}>
        <Ionicons name="search" size={14} color={COR.mudo} />
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar categoria" placeholderTextColor={COR.mudo} style={s.buscaTxt} />
      </View>
      <FlatList
        data={vis}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 40, gap: 4 }}
        renderItem={({ item: c }) => {
          const on = c.id === ativa;
          const conteudo = (
            <>
              <Text style={[s.nome, on && s.nomeOn]} numberOfLines={1}>{c.nome}</Text>
              {c.bloqueada ? <Ionicons name="lock-closed" size={13} color={on ? '#E6E0FF' : COR.apagado} /> : c.total != null ? <Text style={[s.total, on && { color: '#E6E0FF' }]}>{c.total.toLocaleString('pt-BR')}</Text> : null}
            </>
          );
          return (
            <Pressable onPress={async () => { if (c.bloqueada && !(await pedirPin(`Abrir “${c.nome}”`))) return; onEscolher(c.id); }}>
              {on ? <LinearGradient colors={['#8F73FF', '#5E3FE6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.item}>{conteudo}</LinearGradient> : <View style={s.item}>{conteudo}</View>}
            </Pressable>
          );
        }}
      />
      <Vinheta altura={50} />
    </View>
  );
}

const s = StyleSheet.create({
  col: { height: '100%', backgroundColor: '#0F1118', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 10, paddingTop: 12 },
  busca: { height: 34, borderRadius: RAIO.pilula, backgroundColor: COR.superficie, borderWidth: 1, borderColor: COR.borda, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 },
  buscaTxt: { flex: 1, color: COR.texto, fontFamily: FONTE.texto, fontSize: 12, paddingVertical: 0 },
  item: { height: 34, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  nome: { flex: 1, fontFamily: FONTE.texto, fontSize: 12.5, color: '#C9CED9' },
  nomeOn: { fontFamily: FONTE.textoForte, color: '#FFF' },
  total: { fontFamily: FONTE.texto, fontSize: 10.5, color: COR.apagado },
});
