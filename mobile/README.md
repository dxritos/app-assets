# NexoTV para Android

App de celular do NexoTV (Expo SDK 57 + expo-router, mesmo padrão do Meu Devocional).
Usa o mesmo site/painel da TV (`nexotv.farias.app.br`) para listas, TMDB e status.

## Gerar o APK (no seu computador)

```bash
cd mobile
npm install
npx eas-cli login        # mesma conta do Expo do Devocional
npx eas-cli init         # 1ª vez: cria o projeto "nexotv" na sua conta
npm run apk              # npx eas-cli build -p android --profile preview
```

No fim o EAS mostra um link/QR para baixar o `.apk`. Abra no celular e instale
(o Android pede para permitir "instalar apps desconhecidos" na 1ª vez).

## Primeiro uso

1. O app mostra o **ID** e a **senha** deste celular.
2. No painel (`/admin`), abra o celular na lista de aparelhos → **Copiar listas para cá**
   (ou entre no site com o ID e a senha e cadastre as listas).
3. No app, toque em **Já cadastrei, continuar**.

## Testar no computador

`npm run web` abre uma prévia no navegador (as listas reais não tocam lá por regra
do navegador; no celular funcionam).
