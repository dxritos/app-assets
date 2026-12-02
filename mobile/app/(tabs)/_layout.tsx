import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { COR, FONTE } from '@/lib/tema';

const ic = (n: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: any; size: number }) => <Ionicons name={n} color={color} size={size} />;

export default function Abas() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COR.roxoClaro,
        tabBarInactiveTintColor: COR.apagado,
        tabBarStyle: { backgroundColor: '#0C0D13', borderTopColor: COR.borda, height: 68, paddingTop: 6, paddingBottom: 8 },
        tabBarLabelStyle: { fontFamily: FONTE.textoForte, fontSize: 11, lineHeight: 15 },
        sceneStyle: { backgroundColor: COR.fundo },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: ic('home') }} />
      <Tabs.Screen name="aovivo" options={{ title: 'Ao vivo', tabBarIcon: ic('tv') }} />
      <Tabs.Screen name="filmes" options={{ title: 'Filmes', tabBarIcon: ic('film') }} />
      <Tabs.Screen name="series" options={{ title: 'Séries', tabBarIcon: ic('albums') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: ic('settings') }} />
    </Tabs>
  );
}
