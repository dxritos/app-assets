// PIN do conteúdo adulto: com PIN criado, as categorias adultas aparecem com cadeado e só abrem com o PIN
// (fica liberado até fechar o app). Sem PIN, vale só o "Ocultar categorias adultas".
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { avisarPrefs, lerPrefs } from './armazem';

const CHAVE = 'pin_adulto';
let liberado = false;
let pinSalvo: string | null | undefined;

const hash = (pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `nexotv:${pin}`);
export async function temPin() { if (pinSalvo === undefined) pinSalvo = await AsyncStorage.getItem(CHAVE); return !!pinSalvo; }
export async function definirPin(pin: string) { pinSalvo = await hash(pin); await AsyncStorage.setItem(CHAVE, pinSalvo); liberado = false; avisarPrefs(); }
export async function removerPin() { pinSalvo = null; await AsyncStorage.removeItem(CHAVE); avisarPrefs(); }
export async function conferirPin(pin: string) { await temPin(); return !!pinSalvo && (await hash(pin)) === pinSalvo; }
export function liberar() { liberado = true; avisarPrefs(); }
export function bloquear() { liberado = false; avisarPrefs(); }
export const estaLiberado = () => liberado;

/** oculto = some de tudo · bloqueado = aparece com cadeado (fora das listas gerais) · livre */
/** o painel bloqueou o conteúdo adulto neste celular (some tudo, sem opção de liberar) */
export async function bloqueadoPeloPainel() { return (await AsyncStorage.getItem('bloqueio_adulto')) === '1'; }
export async function estadoAdulto(): Promise<'oculto' | 'bloqueado' | 'livre'> {
  if ((await bloqueadoPeloPainel()) || (await lerPrefs()).ocultarAdulto) return 'oculto';
  return (await temPin()) && !liberado ? 'bloqueado' : 'livre';
}
/** esconde conteúdo adulto das listas gerais (Todos, busca, Início)? */
export async function esconderAdulto() { return (await estadoAdulto()) !== 'livre'; }

// ---------- pedido de PIN (janela global) ----------
type Pedido = { modo: 'conferir' | 'criar'; titulo?: string; resolver: (ok: boolean) => void } | null;
let pedido: Pedido = null;
const ouvintes = new Set<() => void>();
const mudar = (p: Pedido) => { pedido = p; ouvintes.forEach((f) => f()); };
/** pede o PIN; resolve true se acertou (ou se não há PIN) */
export async function pedirPin(titulo?: string): Promise<boolean> {
  if (await bloqueadoPeloPainel()) return false;
  if (!(await temPin()) || liberado) return true;
  return new Promise((resolver) => mudar({ modo: 'conferir', titulo, resolver }));
}
export function criarPin(): Promise<boolean> { return new Promise((resolver) => mudar({ modo: 'criar', resolver })); }
export function responder(ok: boolean) { const p = pedido; mudar(null); p?.resolver(ok); }
export function usePedidoPin() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  return pedido;
}
