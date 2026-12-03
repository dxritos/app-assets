// Conversa com o servidor da lista (Xtream / M3U) a partir do site: categoria de um canal e teste "está no ar?".
// Leve de propósito: não faz JSON.parse da lista inteira de canais (pode ter milhares) — procura só o que precisa no texto.

const TEMPO = (ms) => AbortSignal.timeout(ms);

/** servidor/usuário/senha da lista (Xtream direto ou link get.php de servidor Xtream) */
export function contaDe(p) {
  if (p.type === 'xtream' && p.dns && p.username) return { base: String(p.dns).replace(/\/+$/, ''), user: p.username, pass: p.password };
  try {
    const u = new URL(p.url);
    const user = u.searchParams.get('username'), pass = u.searchParams.get('password');
    if (user && pass && /get\.php$/i.test(u.pathname)) return { base: `${u.protocol}//${u.host}${u.pathname.replace(/\/get\.php$/i, '')}`, user, pass };
  } catch { /* não é URL */ }
  return null;
}
const api = (c, acao) => `${c.base}/player_api.php?username=${encodeURIComponent(c.user)}&password=${encodeURIComponent(c.pass)}&action=${acao}`;

/** id do canal no Xtream a partir da chave guardada pela TV (id puro ou o link do canal) */
export function idDoCanal(chave) {
  const s = String(chave || '');
  if (/^\d+$/.test(s)) return s;
  const m = s.match(/\/(\d+)(?:\.[a-z0-9]+)?(?:\?.*)?$/i);
  return m ? m[1] : '';
}

async function texto(url, ms = 15000) {
  const r = await fetch(url, { signal: TEMPO(ms), headers: { 'user-agent': 'NexoTV-Painel' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

/** categoria de cada chave: { chave: { id, nome } } — Xtream pela lista de canais; M3U pelo group-title */
export async function categoriasDosCanais(p, chaves) {
  const out = {};
  const c = contaDe(p);
  if (c) {
    const [txt, catsTxt] = await Promise.all([texto(api(c, 'get_live_streams'), 20000), texto(api(c, 'get_live_categories'))]);
    let cats = [];
    try { cats = JSON.parse(catsTxt); } catch { /* sem categorias */ }
    const nomeCat = new Map((Array.isArray(cats) ? cats : []).map((x) => [String(x.category_id), String(x.category_name || '').trim()]));
    for (const k of chaves) {
      const id = idDoCanal(k);
      if (!id) continue;
      const m = new RegExp(`"stream_id"\\s*:\\s*"?${id}"?\\s*[,}]`).exec(txt);
      if (!m) { out[k] = { id: '', nome: '(saiu da lista)' }; continue; }
      const ini = txt.lastIndexOf('{', m.index), fim = txt.indexOf('}', m.index);
      const pedaco = txt.slice(ini, fim + 1);
      const cm = /"category_id"\s*:\s*"?([^",}]*)"?/.exec(pedaco);
      const cid = cm ? cm[1] : '';
      out[k] = { id: cid, nome: nomeCat.get(cid) || (cid ? `Categoria ${cid}` : 'Sem categoria') };
    }
    return out;
  }
  if (p.url) {
    const txt = await texto(p.url, 20000);
    for (const k of chaves) {
      const i = txt.indexOf(String(k));
      if (i < 0) { out[k] = { id: '', nome: '(saiu da lista)' }; continue; }
      const linha = txt.lastIndexOf('#EXTINF', i);
      const g = /group-title="([^"]*)"/.exec(txt.slice(linha, i));
      const nome = g ? g[1].trim() : 'Sem categoria';
      out[k] = { id: nome, nome };
    }
  }
  return out;
}

/** testa se o canal abre agora: { estado: 'ok' | 'fora' | 'indisponivel', detalhe, ms } */
export async function testarCanal(p, chave) {
  const c = contaDe(p);
  const id = idDoCanal(chave);
  const url = /^https?:\/\//i.test(String(chave)) ? String(chave) : c && id ? `${c.base}/live/${encodeURIComponent(c.user)}/${encodeURIComponent(c.pass)}/${id}.ts` : '';
  if (!url) return { estado: 'indisponivel', detalhe: 'Não deu para montar o endereço do canal.' };
  const t0 = Date.now();
  try {
    const r = await fetch(url, { signal: TEMPO(9000), redirect: 'follow', headers: { 'user-agent': 'NexoTV-Painel', range: 'bytes=0-4095' } });
    const ct = r.headers.get('content-type') || '';
    let n = 0;
    if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); n = value ? value.length : 0; rd.cancel().catch(() => {}); }
    const ms = Date.now() - t0;
    if ((r.status === 200 || r.status === 206) && n > 0 && !/text\/html/i.test(ct)) return { estado: 'ok', detalhe: `Respondeu em ${(ms / 1000).toFixed(1)} s`, ms };
    return { estado: 'fora', detalhe: r.status === 200 ? 'Respondeu, mas sem vídeo.' : `O servidor respondeu ${r.status}.`, ms };
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/port|disallowed|not permitted/i.test(msg)) return { estado: 'indisponivel', detalhe: 'O servidor usa uma porta que o site não consegue acessar. Teste pela TV.' };
    return { estado: 'fora', detalhe: /timeout|abort/i.test(msg) ? 'Não respondeu em 9 s.' : 'Não conectou.' };
  }
}

/** mesma "assinatura" de lista usada no backup e na troca de celular (servidor + usuário, ou o link) */
export const assinaturaLista = (p) => (p.type === 'xtream' ? `x|${String(p.dns).toLowerCase()}|${String(p.username ?? p.user).toLowerCase()}` : `m|${String(p.url).toLowerCase()}`);

/** todos os canais da lista: [{ id, n, c }] (id = stream_id no Xtream, link na M3U) e as categorias { id: nome } */
export async function canaisDaLista(p) {
  const c = contaDe(p);
  if (c) {
    const [txt, catsTxt] = await Promise.all([texto(api(c, 'get_live_streams'), 25000), texto(api(c, 'get_live_categories'))]);
    let arr = [], cats = [];
    try { arr = JSON.parse(txt); } catch { /* vazio */ }
    try { cats = JSON.parse(catsTxt); } catch { /* sem categorias */ }
    const nomes = {};
    for (const x of Array.isArray(cats) ? cats : []) nomes[String(x.category_id)] = String(x.category_name || '').trim();
    return { cats: nomes, canais: (Array.isArray(arr) ? arr : []).map((x) => ({ id: String(x.stream_id), n: String(x.name || '').trim(), c: String(x.category_id ?? '') })) };
  }
  const txt = await texto(p.url, 25000);
  const canais = [], nomes = {};
  const linhas = txt.split(/\r?\n/);
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    if (!l.startsWith('#EXTINF')) continue;
    let url = '';
    for (let j = i + 1; j < linhas.length; j++) { const t = linhas[j].trim(); if (t && !t.startsWith('#')) { url = t; i = j; break; } }
    if (!url || /\/(movie|series)\//i.test(url)) continue; // só canais
    const g = (/group-title="([^"]*)"/.exec(l) || [])[1] || 'Sem categoria';
    nomes[g] = g;
    canais.push({ id: url, n: l.slice(l.lastIndexOf(',') + 1).trim(), c: g });
  }
  return { cats: nomes, canais };
}
