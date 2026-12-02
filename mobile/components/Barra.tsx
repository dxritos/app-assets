// Barra de tempo arrastável: mostra a posição enquanto arrasta e só pula ao soltar.
import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { COR } from '@/lib/tema';

export default function Barra({ fracao, onArrastando, onSoltar }: { fracao: number; onArrastando: (f: number | null) => void; onSoltar: (f: number) => void }) {
  const [arr, setArr] = useState<number | null>(null);
  const w = useRef(1);
  const x0 = useRef(0);
  const cb = useRef({ onArrastando, onSoltar });
  cb.current = { onArrastando, onSoltar };
  const calc = (x: number) => Math.max(0, Math.min(1, x / w.current));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { x0.current = e.nativeEvent.locationX; const f = calc(x0.current); setArr(f); cb.current.onArrastando(f); },
    onPanResponderMove: (_, g) => { const f = calc(x0.current + g.dx); setArr(f); cb.current.onArrastando(f); },
    onPanResponderRelease: (_, g) => { const f = calc(x0.current + g.dx); setArr(null); cb.current.onArrastando(null); cb.current.onSoltar(f); },
    onPanResponderTerminate: () => { setArr(null); cb.current.onArrastando(null); },
  })).current;
  const f = arr ?? fracao;
  return (
    <View style={s.area} onLayout={(e) => { w.current = e.nativeEvent.layout.width || 1; }} {...pan.panHandlers}>
      <View style={s.trilho} pointerEvents="none"><View style={[s.cheio, { width: `${f * 100}%` }]} /></View>
      <View pointerEvents="none" style={[s.bola, { left: `${f * 100}%` }, arr != null && s.bolaGrande]} />
    </View>
  );
}

const s = StyleSheet.create({
  area: { height: 28, justifyContent: 'center' },
  trilho: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  cheio: { height: 4, backgroundColor: COR.roxoClaro },
  bola: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFF', marginLeft: -8, top: 6 },
  bolaGrande: { width: 22, height: 22, borderRadius: 11, marginLeft: -11, top: 3 },
});
