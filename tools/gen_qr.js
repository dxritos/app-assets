// Gera o QR do site para a TV (images/qr.png) e para o site (web/assets/qr.svg).
// Requer: npm i qrcode   (rode: node tools/gen_qr.js)
const QR = require('qrcode');
const path = require('path');
const URL = 'https://playtv.farias.app.br/';
const root = path.join(__dirname, '..');
(async () => {
  await QR.toFile(path.join(root, 'images/qr.png'), URL, { width: 440, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  await QR.toFile(path.join(root, 'web/assets/qr.svg'), URL, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  console.log('ok', URL);
})();
