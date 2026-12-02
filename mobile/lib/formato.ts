export function duracao(seg: number) {
  if (!seg) return '';
  const m = Math.round(seg / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
}
export function restam(pos: number, dur: number) {
  const m = Math.max(1, Math.round((dur - pos) / 60));
  return m < 60 ? `Restam ${m} min` : `Restam ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
}
// Imagens do TMDB no tamanho certo (capa pequena = rolagem leve e menos dados móveis)
export function imgLeve(url: string | undefined, largura: 'capa' | 'fundo' | 'cena' = 'capa') {
  if (!url) return '';
  const w = largura === 'capa' ? 'w342' : largura === 'fundo' ? 'w780' : 'w300';
  return url.replace(/(image\.tmdb\.org\/t\/p\/)(w\d+|original)\//, `$1${w}/`);
}
export const nota = (n?: number) => (n ? (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') : '');
