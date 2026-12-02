import { Tabs } from 'expo-router';
import Lateral from '@/components/Lateral';
import { COR } from '@/lib/tema';

export default function Abas() {
  return (
    <Tabs tabBar={(p) => <Lateral {...p} />} screenOptions={{ headerShown: false, tabBarPosition: 'left', sceneStyle: { backgroundColor: COR.fundo }, lazy: true }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="aovivo" />
      <Tabs.Screen name="filmes" />
      <Tabs.Screen name="series" />
      <Tabs.Screen name="guia" />
      <Tabs.Screen name="downloads" />
      <Tabs.Screen name="ajustes" />
    </Tabs>
  );
}
