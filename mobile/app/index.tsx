// Abre direto no que importa: sem listas → ativação; com listas → início.
// Sem internet e com downloads prontos → abre direto nos Downloads.
import * as Network from 'expo-network';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useApp } from '@/lib/contexto';
import { iniciarDownloads, temProntos } from '@/lib/downloads';
import { COR } from '@/lib/tema';

export default function Entrada() {
  const { pronto, listas } = useApp();
  const [destino, setDestino] = useState<'' | 'inicio' | 'downloads'>('');
  useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') return setDestino('inicio');
      try {
        const [n] = await Promise.all([Network.getNetworkStateAsync(), iniciarDownloads()]);
        setDestino((n.isConnected === false || n.isInternetReachable === false) && temProntos() ? 'downloads' : 'inicio');
      } catch { setDestino('inicio'); }
    })();
  }, []);
  if (!pronto || !destino) return <View style={{ flex: 1, backgroundColor: COR.fundo }} />;
  if (!listas.length && destino !== 'downloads') return <Redirect href="/ativar" />;
  return <Redirect href={destino === 'downloads' ? '/(tabs)/downloads' : '/(tabs)'} />;
}
