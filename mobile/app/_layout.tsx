import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import * as NavigationBar from 'expo-navigation-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AvisoAtualizacao from '@/components/AvisoAtualizacao';
import MiniPlayer from '@/components/MiniPlayer';
import { AppProvider } from '@/lib/contexto';
import { iniciarDownloads } from '@/lib/downloads';
import { COR } from '@/lib/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

const tema = { ...DarkTheme, colors: { ...DarkTheme.colors, background: COR.fundo, card: COR.fundo, primary: COR.roxo, text: COR.texto, border: COR.borda } };

export default function Raiz() {
  const [ok] = useFonts({ Inter_400Regular, Inter_600SemiBold, Poppins_600SemiBold });
  useEffect(() => { if (ok) SplashScreen.hideAsync().catch(() => {}); }, [ok]);
  // app deitado e em tela cheia (como na TV): sem barra de status e de navegação; deslizar mostra por um instante
  useEffect(() => {
    if (Platform.OS === 'android') NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    iniciarDownloads();
  }, []);
  if (!ok) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COR.fundo }}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemeProvider value={tema}>
            <StatusBar style="light" hidden />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COR.fundo }, animation: 'fade' }}>
              <Stack.Screen name="player" options={{ animation: 'fade' }} />
            </Stack>
            <MiniPlayer />
            <AvisoAtualizacao />
          </ThemeProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
