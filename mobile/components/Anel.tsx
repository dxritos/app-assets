// Anel de progresso (estilo Netflix) feito só com Views: duas metades que giram.
import type { ReactNode } from 'react';
import { View } from 'react-native';

export default function Anel({ p, tam = 26, esp = 2.5, cor = '#FFF', trilho = 'rgba(255,255,255,0.22)', children }: { p: number; tam?: number; esp?: number; cor?: string; trilho?: string; children?: ReactNode }) {
  const v = Math.max(0, Math.min(1, p || 0));
  const r = tam / 2;
  const theta = v * 360 - 135;
  const arco = { position: 'absolute' as const, top: 0, width: tam, height: tam, borderRadius: r, borderWidth: esp, borderColor: 'transparent', borderTopColor: cor, borderRightColor: cor, transform: [{ rotate: `${theta}deg` }] };
  return (
    <View style={{ width: tam, height: tam, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: tam, height: tam, borderRadius: r, borderWidth: esp, borderColor: trilho }} />
      {v > 0 ? (
        <View style={{ position: 'absolute', top: 0, left: r, width: r, height: tam, overflow: 'hidden' }}>
          <View style={[arco, { left: -r, transform: [{ rotate: `${Math.min(theta, 45)}deg` }] }]} />
        </View>
      ) : null}
      {v > 0.5 ? (
        <View style={{ position: 'absolute', top: 0, left: 0, width: r, height: tam, overflow: 'hidden' }}>
          <View style={[arco, { left: 0 }]} />
        </View>
      ) : null}
      {children}
    </View>
  );
}
