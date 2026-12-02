// Abre direto no que importa: sem listas → ativação; com listas → início.
import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useApp } from '@/lib/contexto';
import { COR } from '@/lib/tema';

export default function Entrada() {
  const { pronto, listas } = useApp();
  if (!pronto) return <View style={{ flex: 1, backgroundColor: COR.fundo }} />;
  return <Redirect href={listas.length ? '/(tabs)' : '/ativar'} />;
}
