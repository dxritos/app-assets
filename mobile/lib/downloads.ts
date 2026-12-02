// Downloads offline de filmes e episódios: um por vez (cada download usa uma conexão da lista),
// com fila, pausar/retomar, "só no Wi-Fi" e retomada depois que o app fecha (continua de onde parou).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';
import * as Network from 'expo-network';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { Faixa } from './fila';

export type Estado = 'fila' | 'baixando' | 'pausado' | 'pronto' | 'erro';
export type Download = Faixa & {
  id: string;
  lista: number;
  arquivo: string;
  estado: Estado;
  bytes: number;
  total: number;
  erro?: string;
  criado: number;
  semRange?: boolean; // servidor não aceita continuar de onde parou: recomeça do zero
};

const CHAVE = 'downloads';
const CHAVE_WIFI = 'downloads_wifi';
const PASTA = (FS.documentDirectory || '') + 'downloads/';
const suportado = Platform.OS !== 'web';

let itens: Download[] = [];
let carregado = false;
let soWifi = true;
let esperandoWifi = false;
let tarefa: { id: string; t: FS.DownloadResumable } | null = null;
const ouvintes = new Set<() => void>();
let ultimoAviso = 0;
let ultimoSalvo = 0;

const avisar = (forcar = true) => {
  const agora = Date.now();
  if (!forcar && agora - ultimoAviso < 500) return;
  ultimoAviso = agora;
  ouvintes.forEach((f) => f());
};
const salvar = async () => { ultimoSalvo = Date.now(); try { await AsyncStorage.setItem(CHAVE, JSON.stringify(itens)); } catch { /* sem espaço */ } };
const idDe = (url: string) => { let h = 0; for (let i = 0; i < url.length; i++) h = (h * 31 + url.charCodeAt(i)) | 0; return 'd' + (h >>> 0).toString(36) + url.length.toString(36); };
const extDe = (f: Faixa) => {
  const e = (f.item.ext || f.url.split('?')[0].split('.').pop() || '').toLowerCase();
  return /^(mp4|mkv|avi|mov|m4v|ts|webm)$/.test(e) ? e : 'mp4';
};
const atualizar = (id: string, mud: Partial<Download>) => { itens = itens.map((d) => (d.id === id ? { ...d, ...mud } : d)); };

export async function iniciarDownloads() {
  if (carregado) return;
  carregado = true;
  try {
    itens = JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]');
    soWifi = JSON.parse((await AsyncStorage.getItem(CHAVE_WIFI)) || 'true');
  } catch { itens = []; }
  if (!suportado) { avisar(); return; } // navegador (prévia): só mostra a lista
  await FS.makeDirectoryAsync(PASTA, { intermediates: true }).catch(() => {});
  // o que estava baixando quando o app fechou volta pra fila e continua de onde parou
  itens = itens.map((d) => (d.estado === 'baixando' ? { ...d, estado: 'fila' as Estado } : d));
  avisar();
  Network.addNetworkStateListener(() => processar());
  processar();
}

async function wifiOk() {
  if (!soWifi) return true;
  try {
    const n = await Network.getNetworkStateAsync();
    return n.type === Network.NetworkStateType.WIFI || n.type === Network.NetworkStateType.ETHERNET;
  } catch { return true; }
}

async function processar() {
  if (!suportado || tarefa) return;
  const prox = itens.find((d) => d.estado === 'fila');
  if (!prox) { esperandoWifi = false; avisar(); return; }
  if (!(await wifiOk())) { esperandoWifi = true; avisar(); return; }
  if (tarefa) return;
  esperandoWifi = false;

  // continua de onde parou: no Android o "resumeData" é a quantidade de bytes já gravada
  let resume: string | undefined;
  const info = await FS.getInfoAsync(prox.arquivo).catch(() => null);
  if (info?.exists && !info.isDirectory && info.size > 0) {
    if (prox.semRange) await FS.deleteAsync(prox.arquivo, { idempotent: true }).catch(() => {});
    else resume = String(info.size);
  }
  let recusouRange = false;

  const t = FS.createDownloadResumable(prox.url, prox.arquivo, {}, ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
    // pediu "a partir do byte X" mas o servidor mandou o arquivo inteiro: para e recomeça do zero
    if (resume && prox.total > 0 && totalBytesExpectedToWrite > prox.total * 1.02 && !recusouRange) {
      recusouRange = true;
      t.pauseAsync().catch(() => {});
      return;
    }
    atualizar(prox.id, { bytes: totalBytesWritten, total: totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : prox.total });
    avisar(false);
    if (Date.now() - ultimoSalvo > 5000) salvar();
  }, resume);
  tarefa = { id: prox.id, t };
  atualizar(prox.id, { estado: 'baixando', erro: undefined });
  avisar(); salvar();
  try {
    const r = resume ? await t.resumeAsync() : await t.downloadAsync();
    if (recusouRange) throw new Error('range');
    if (tarefa?.t !== t) return; // pausado/removido no meio
    if (r && r.status >= 200 && r.status < 300) {
      const fim = await FS.getInfoAsync(prox.arquivo).catch(() => null);
      const tam = fim?.exists && !fim.isDirectory ? fim.size : 0;
      atualizar(prox.id, { estado: 'pronto', bytes: tam, total: tam });
    } else if (r) {
      atualizar(prox.id, { estado: 'erro', erro: r.status === 416 ? 'Arquivo mudou no servidor. Baixe de novo.' : `O servidor recusou (${r.status}). Pode ser o limite de conexões da lista.` });
      if (r.status === 416) await FS.deleteAsync(prox.arquivo, { idempotent: true }).catch(() => {});
    }
  } catch (e: any) {
    if (recusouRange && tarefa?.t === t) {
      tarefa = null;
      await FS.deleteAsync(prox.arquivo, { idempotent: true }).catch(() => {});
      atualizar(prox.id, { estado: 'fila', semRange: true, bytes: 0 });
      avisar(); await salvar(); processar();
      return;
    }
    if (tarefa?.t === t) atualizar(prox.id, { estado: 'erro', erro: 'A conexão caiu. Toque para tentar de novo.' });
  }
  if (tarefa?.t === t) tarefa = null;
  avisar(); await salvar();
  processar();
}

export function baixar(faixas: Faixa[], lista: number) {
  if (!suportado) return;
  let novos = 0;
  for (const f of faixas) {
    if (f.tipo === 'live') continue;
    const id = idDe(f.url);
    const ja = itens.find((d) => d.id === id);
    if (ja) { if (ja.estado === 'erro') atualizar(id, { estado: 'fila' }); continue; }
    itens.push({ ...f, id, lista, arquivo: `${PASTA}${id}.${extDe(f)}`, estado: 'fila', bytes: 0, total: 0, criado: Date.now() + novos++ });
  }
  avisar(); salvar(); processar();
}

export async function pausar(id: string) {
  if (tarefa?.id === id) {
    const t = tarefa.t;
    tarefa = null;
    await t.pauseAsync().catch(() => {});
  }
  atualizar(id, { estado: 'pausado' });
  avisar(); await salvar(); processar();
}
export function retomar(id: string) { atualizar(id, { estado: 'fila', erro: undefined }); avisar(); salvar(); processar(); }

export async function remover(id: string) {
  const d = itens.find((x) => x.id === id);
  if (tarefa?.id === id) { const t = tarefa.t; tarefa = null; await t.pauseAsync().catch(() => {}); }
  itens = itens.filter((x) => x.id !== id);
  if (d) await FS.deleteAsync(d.arquivo, { idempotent: true }).catch(() => {});
  avisar(); await salvar(); processar();
}
export async function removerTodos() { for (const d of [...itens]) await remover(d.id); }

export async function definirSoWifi(v: boolean) {
  soWifi = v;
  await AsyncStorage.setItem(CHAVE_WIFI, JSON.stringify(v)).catch(() => {});
  avisar(); processar();
}

/** arquivo local de uma URL já baixada (o player toca daqui, sem internet) */
export function arquivoDe(url: string) {
  const d = itens.find((x) => x.url === url && x.estado === 'pronto');
  return d?.arquivo;
}
export const espacoLivre = () => (suportado ? FS.getFreeDiskStorageAsync().catch(() => 0) : Promise.resolve(0));

export function useDownloads() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  return { itens, soWifi, esperandoWifi, suportado, usado: itens.reduce((s, d) => s + (d.bytes || 0), 0) };
}
export function useDownload(url: string) {
  const { itens: todos, esperandoWifi: ew } = useDownloads();
  const d = todos.find((x) => x.url === url);
  return { d, esperandoWifi: ew && d?.estado === 'fila' };
}

export const tamanho = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`);
export const pct = (d: Download) => (d.total > 0 ? Math.min(100, Math.floor((d.bytes / d.total) * 100)) : 0);
