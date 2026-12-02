// Categorias bloqueadas no painel (por lista): somem do app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Lista } from './armazem';

export type CatBloq = { sig: string; tipo: string; cat_id: string; cat?: string };
let cache: CatBloq[] | null = null;
const CHAVE = 'cats_bloqueadas';
const sigDe = (l: Lista) => (l.type === 'xtream' ? `x|${String(l.dns).toLowerCase()}|${String(l.user).toLowerCase()}` : `m|${String(l.url).toLowerCase()}`);

export async function gravarBloqueios(b: CatBloq[]) {
  const novo = JSON.stringify(b || []);
  const mudou = novo !== (await AsyncStorage.getItem(CHAVE));
  cache = b || [];
  if (mudou) await AsyncStorage.setItem(CHAVE, novo);
  return mudou;
}
async function lerBloqueios() {
  if (!cache) { try { cache = JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]'); } catch { cache = []; } }
  return cache!;
}
/** ids/nomes das categorias bloqueadas desta lista para o tipo */
export async function bloqueadasDa(l: Lista, tipo: string) {
  const s = sigDe(l);
  return new Set((await lerBloqueios()).filter((b) => b.sig === s && (b.tipo || 'live') === tipo).map((b) => String(b.cat_id)));
}
