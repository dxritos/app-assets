import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '@/lib/contexto';
import { COR } from '@/lib/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

const tema = { ...DarkTheme, colors: { ...DarkTheme.colors, background: COR.fundo, card: COR.fundo, primary: COR.roxo, text: COR.texto, border: COR.borda } };

export default function Raiz() {
  const [ok] = useFonts({ Inter_400Regular, Inter_600SemiBold, Poppins_600SemiBold });
  useEffect(() => { if (ok) SplashScreen.hideAsync().catch(() => {}); }, [ok]);
  if (!ok) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COR.fundo }}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemeProvider value={tema}>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COR.fundo }, animation: 'fade' }}>
              <Stack.Screen name="player" options={{ animation: 'fade', orientation: 'landscape' }} />
            </Stack>
          </ThemeProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
