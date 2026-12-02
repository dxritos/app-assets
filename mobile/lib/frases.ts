// Frase de boas-vindas: troca a cada abertura do app e a cada hora, sem repetir a anterior.
const FRASES = [
  'O que vai assistir hoje?',
  'Pipoca pronta? Escolha o seu filme.',
  'Que bom te ver de novo!',
  'Bora maratonar?',
  'Tem episódio novo esperando por você.',
  'Hora de relaxar.',
  'Escolha algo bom e aproveite.',
];
let ultima = -1;
let horaDaUltima = -1;
export function frase() {
  const h = new Date().getHours();
  if (ultima < 0 || h !== horaDaUltima) {
    let n = Math.floor(Math.random() * FRASES.length);
    if (n === ultima) n = (n + 1) % FRASES.length;
    ultima = n;
    horaDaUltima = h;
  }
  return FRASES[ultima];
}
export function saudacao() {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'Bom dia!' : h >= 12 && h < 18 ? 'Boa tarde!' : 'Boa noite!';
}
export function dataCurta(d = new Date()) {
  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${dias[d.getDay()]}, ${d.getDate()} ${meses[d.getMonth()]}`;
}
export const hora = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
