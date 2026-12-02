// Trailer do YouTube numa janela dentro do app (sem sair para o app do YouTube).
import { Ionicons } from '@expo/vector-icons';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { SITE } from '@/lib/site';
import { COR, FONTE } from '@/lib/tema';

export const idYoutube = (url?: string) => (url || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{8,15})/)?.[1] || '';

export default function Trailer({ url, titulo, aberto, onFechar }: { url?: string; titulo: string; aberto: boolean; onFechar: () => void }) {
  const id = idYoutube(url);
  const { width, height } = useWindowDimensions();
  if (!aberto || !id) return null;
  // cabe na tela deitada: altura do vídeo limitada pela altura da tela (sem cortar)
  const vh = Math.min(height - 44 - 36, width * 0.8 * 9 / 16);
  const vw = vh * 16 / 9;
  // o YouTube exige uma página de origem: o vídeo roda dentro de uma pagininha "do" site do NexoTV
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head><body><iframe src="https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar} supportedOrientations={['landscape']}>
      <Pressable style={s.veu} onPress={onFechar}>
        <Pressable style={[s.caixa, { width: vw }]} onPress={() => {}}>
          <View style={s.topo}>
            <Ionicons name="logo-youtube" size={18} color="#FF4E45" />
            <Text style={s.tit} numberOfLines={1}>Trailer · {titulo}</Text>
            <Pressable onPress={() => Linking.openURL(url!)} hitSlop={8} style={s.btn} accessibilityLabel="Abrir no YouTube"><Ionicons name="open-outline" size={17} color="#FFF" /></Pressable>
            <Pressable onPress={onFechar} hitSlop={8} style={s.btn} accessibilityLabel="Fechar"><Ionicons name="close" size={20} color="#FFF" /></Pressable>
          </View>
          <View style={[s.video, { width: vw, height: vh }]}>
            {Platform.OS === 'web'
              ? <iframe src={`https://www.youtube.com/embed/${id}?autoplay=1`} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; encrypted-media" />
              : <WebView source={{ html, baseUrl: SITE }} style={{ flex: 1, backgroundColor: '#000' }} allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} javaScriptEnabled />}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  veu: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  caixa: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#0F1118', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  topo: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  tit: { flex: 1, fontFamily: FONTE.titulo, fontSize: 13, color: COR.texto },
  btn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  video: { backgroundColor: '#000' },
});
