// Lembrete de programa: notificação no celular quando o programa do guia vai começar.
// Tocar na notificação abre o canal no Ao vivo.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { vibrar } from './armazem';

export type Lembrete = { id: string; canal: string; cat?: string; nomeCanal: string; titulo: string; inicio: number; notif: string };
const CHAVE = 'lembretes';
const ANTES = 2 * 60; // avisa 2 minutos antes
const ouvintes = new Set<() => void>();
let cache: Lembrete[] | null = null;

const chaveDe = (canal: string, inicio: number) => `${canal}@${inicio}`;
async function ler(): Promise<Lembrete[]> {
  if (cache) return cache;
  try { cache = JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]'); } catch { cache = []; }
  const agora = Date.now() / 1000;
  cache = cache!.filter((l) => l.inicio > agora - 3600); // limpa os que já passaram
  return cache!;
}
async function gravar(l: Lembrete[]) { cache = l; await AsyncStorage.setItem(CHAVE, JSON.stringify(l)).catch(() => {}); ouvintes.forEach((f) => f()); }

let configurado = false;
export async function prepararNotificacoes() {
  if (configurado || Platform.OS === 'web') return;
  configurado = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('lembretes', {
      name: 'Lembretes de programas', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 250, 150, 250], lightColor: '#7C5CFF',
    }).catch(() => {});
  }
}

/** pede permissão de notificação (uma vez); true se pode avisar */
export async function garantirPermissao() {
  if (Platform.OS === 'web') return false;
  await prepararNotificacoes();
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function temLembrete(canal: string, inicio: number) { return (await ler()).some((l) => l.id === chaveDe(canal, inicio)); }

/** liga/desliga o lembrete; devolve true se ficou ligado, ou uma mensagem de erro */
export async function alternarLembrete(p: { canal: string; cat?: string; nomeCanal: string; titulo: string; inicio: number }): Promise<true | false | string> {
  const lista = await ler();
  const id = chaveDe(p.canal, p.inicio);
  const ja = lista.find((l) => l.id === id);
  if (ja) {
    await Notifications.cancelScheduledNotificationAsync(ja.notif).catch(() => {});
    await gravar(lista.filter((l) => l.id !== id));
    vibrar('leve');
    return false;
  }
  if (Platform.OS === 'web') return 'Lembretes só funcionam no app instalado.';
  await prepararNotificacoes();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) {
    const r = await Notifications.requestPermissionsAsync();
    if (!r.granted) return 'Permita as notificações do NexoTV nas configurações do Android para receber o lembrete.';
  }
  const quando = Math.max(Date.now() + 5000, (p.inicio - ANTES) * 1000);
  const notif = await Notifications.scheduleNotificationAsync({
    content: {
      title: `Daqui a pouco: ${p.titulo}`,
      body: `${p.nomeCanal} · começa às ${new Date(p.inicio * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Toque para assistir.`,
      data: { tipo: 'lembrete', canal: p.canal, cat: p.cat || '' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(quando), channelId: 'lembretes' },
  });
  await gravar([...lista, { id, ...p, notif }]);
  vibrar('ok');
  return true;
}

export function useLembretes() {
  const [l, setL] = useState<Lembrete[]>(cache || []);
  useEffect(() => {
    let vivo = true;
    ler().then((x) => vivo && setL([...x]));
    const f = () => setL([...(cache || [])]);
    ouvintes.add(f);
    return () => { vivo = false; ouvintes.delete(f); };
  }, []);
  return { tem: (canal: string, inicio: number) => l.some((x) => x.id === chaveDe(canal, inicio)), lista: l };
}
