// O que o player vai tocar (fica em memória: listas de episódios/canais são grandes demais para a URL).
import type { Item } from './armazem';

export type Faixa = {
  url: string;
  titulo: string;   // nome do filme/série/canal
  sub?: string;     // "T1 · E2 · Nome do episódio" ou categoria do canal
  tipo: 'live' | 'vod' | 'episode';
  item: Item;       // para "Continuar assistindo" e favoritos
  serieId?: string;
  temporada?: string;
  episodio?: string;
  img?: string;
};
let fila: Faixa[] = [];
let pos = 0;
export function tocar(faixas: Faixa[], indice: number) { fila = faixas; pos = indice; }
export const atual = () => fila[pos];
export const proxima = () => fila[pos + 1];
export const anterior = () => fila[pos - 1];
export function avancar(d: number) { pos = Math.max(0, Math.min(fila.length - 1, pos + d)); return fila[pos]; }
