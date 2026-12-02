// Episódio novo: uma vez a cada ~12 h, em segundo plano, confere as séries favoritas e avisa
// quando aparece episódio que não existia. Tocar na notificação abre a série.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { favoritos, lerListaAtual, lerListas, lerPrefs } from './armazem';
import { prepararNotificacoes } from './lembretes';
import { serie } from './xtream';

const TAREFA = 'nexotv-episodios-novos';
type Conhecido = { total: number; ultimo: string };

export async function verificarEpisodiosNovos() {
  if (!(await lerPrefs()).avisarEpisodios) return;
  const [listas, atual] = await Promise.all([lerListas(), lerListaAtual()]);
  const lista = listas.find((l) => l.id === atual) || listas[0];
  if (!lista) return;
  const favs = (await favoritos(lista.id, 'series')).slice(0, 30);
  for (const f of favs) {
    try {
      const info = await serie(lista, f.id);
      const eps = info.temporadas.flatMap((t) => t.eps.map((e) => ({ t: t.num, e })));
      if (!eps.length) continue;
      const ult = eps[eps.length - 1];
      const chave = `eps_${lista.id}_${f.id}`;
      const antes = JSON.parse((await AsyncStorage.getItem(chave)) || 'null') as Conhecido | null;
      const agora: Conhecido = { total: eps.length, ultimo: `${ult.t}:${ult.e.num}` };
      await AsyncStorage.setItem(chave, JSON.stringify(agora));
      if (!antes || agora.total <= antes.total) continue; // 1ª vez só guarda; avisa só o que for novo
      const novos = agora.total - antes.total;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: novos === 1 ? `Episódio novo: ${f.nome}` : `${novos} episódios novos: ${f.nome}`,
          body: `T${ult.t} · E${ult.e.num}${ult.e.nome ? ` · ${ult.e.nome}` : ''} já está disponível. Toque para assistir.`,
          data: { tipo: 'serie', id: f.id, nome: f.nome, img: f.img },
        },
        trigger: Platform.OS === 'android' ? { channelId: 'novidades' } as any : null,
      });
    } catch { /* série fora do ar: tenta de novo na próxima */ }
  }
}

// versão nova do app (EAS Update): baixa em segundo plano e avisa uma vez por versão
export async function verificarAtualizacaoApp() {
  if (Platform.OS === 'web' || !Updates.isEnabled) return;
  try {
    const r = await Updates.checkForUpdateAsync();
    if (!r.isAvailable) return;
    const id = (r.manifest as any)?.id || '';
    if (id && id === (await AsyncStorage.getItem('upd_avisado'))) return;
    await Updates.fetchUpdateAsync();
    await AsyncStorage.setItem('upd_avisado', id);
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Nova versão do NexoTV pronta', body: 'Toque para abrir já com as novidades.', data: { tipo: 'atualizacao' } },
      trigger: Platform.OS === 'android' ? ({ channelId: 'novidades' } as any) : null,
    });
  } catch { /* sem internet: tenta na próxima */ }
}

// precisa estar definida no carregamento do app (o Android chama mesmo com o app fechado)
if (Platform.OS !== 'web') {
  TaskManager.defineTask(TAREFA, async () => {
    try { await prepararNotificacoes(); await verificarAtualizacaoApp(); await verificarEpisodiosNovos(); return BackgroundTask.BackgroundTaskResult.Success; }
    catch { return BackgroundTask.BackgroundTaskResult.Failed; }
  });
}

export async function registrarNovidades() {
  if (Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('novidades', { name: 'Episódios novos', importance: Notifications.AndroidImportance.DEFAULT, lightColor: '#7C5CFF' }).catch(() => {});
    }
    const st = await BackgroundTask.getStatusAsync();
    if (st === BackgroundTask.BackgroundTaskStatus.Available && !(await TaskManager.isTaskRegisteredAsync(TAREFA))) await BackgroundTask.registerTaskAsync(TAREFA, { minimumInterval: 12 * 60 });
  } catch { /* sem suporte neste celular */ }
  // reforço: se o Android segurou a tarefa (economia de bateria), confere ao abrir o app (no máximo a cada 12 h)
  try {
    const ultima = Number(await AsyncStorage.getItem('eps_ultima')) || 0;
    if (Date.now() - ultima > 12 * 3600e3) {
      await AsyncStorage.setItem('eps_ultima', String(Date.now()));
      setTimeout(() => { verificarEpisodiosNovos().catch(() => {}); }, 20000);
    }
  } catch { /* ok */ }
}
