// Mini player: ao minimizar o player, o vídeo continua num cantinho enquanto você navega pelo app.
import { useEffect, useState } from 'react';
import type { Faixa } from './fila';

export type Mini = { faixas: Faixa[]; indice: number; pos: number } | null;
let atual: Mini = null;
const ouvintes = new Set<() => void>();
export function abrirMini(m: Mini) { atual = m; ouvintes.forEach((f) => f()); }
export const fecharMini = () => abrirMini(null);
export const miniAtual = () => atual;
export function useMini() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  return atual;
}
