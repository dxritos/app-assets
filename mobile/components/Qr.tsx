// QR code desenhado com Views (sem dependência nativa).
import qrcode from 'qrcode-generator';
import { View } from 'react-native';

export default function Qr({ texto, tamanho = 96 }: { texto: string; tamanho?: number }) {
  const q = qrcode(0, 'M');
  q.addData(texto);
  q.make();
  const n = q.getModuleCount();
  const m = tamanho / (n + 4);
  return (
    <View style={{ width: tamanho, height: tamanho, backgroundColor: '#FFF', borderRadius: 10, padding: m * 2 }}>
      {Array.from({ length: n }, (_, y) => (
        <View key={y} style={{ flexDirection: 'row' }}>
          {Array.from({ length: n }, (_, x) => <View key={x} style={{ width: m, height: m, backgroundColor: q.isDark(y, x) ? '#0B0B0C' : '#FFF' }} />)}
        </View>
      ))}
    </View>
  );
}
