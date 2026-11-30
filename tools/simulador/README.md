# Simulador de TV do PlayTV

Roda o **app Roku de verdade** (o mesmo código BrightScript/SceneGraph) no navegador, em **1920×1080**,
com controle remoto na tela e pelo teclado. Usa o emulador open source [brs-engine](https://github.com/lvcabral/brs-engine).

## Como usar (Windows, macOS ou Linux)
1. Instale o **Node.js 18 ou mais novo**: https://nodejs.org (versão LTS).
2. No terminal, dentro da pasta do repositório:
   ```
   cd tools/simulador
   npm install
   npm start
   ```
3. Abra **http://localhost:6502** no **Chrome ou Edge**.

A cada clique em **Reiniciar app**, o simulador reempacota o código atual do repositório (não precisa gerar zip).

## Modos
- **Demo**: servidor IPTV falso (canais, filmes, séries, capas e vídeos de teste com legendas e áudios).
  Ótimo para ajustar layout sem depender da sua lista.
- **Minha conta**: usa o site/API reais (playtv.farias.app.br). O simulador vira um "aparelho" com MAC e
  senha próprios — cadastre esses dados no site como se fosse uma TV nova.

### Vídeo local (opcional, sem internet)
`DEMO_VIDEO=/caminho/video.mp4 npm start` faz os filmes/episódios do modo Demo tocarem esse arquivo.

## Controles
| Teclado | Controle Roku |
|---|---|
| Setas | Direcionais |
| Enter | OK |
| Esc | Voltar |
| `*` (teclado numérico), Insert ou F2 | Opções (✱) |
| Espaço ou End | Play/Pause |
| PageUp / PageDown | Voltar / avançar rápido |
| Home | Sair do app |

Botões **Capturar tela** (salva PNG em 1920×1080) e **Tela cheia** no topo. O **Console do app** mostra os `print` e erros.

## Limites
É um simulador, não um hardware: pode haver pequenas diferenças de renderização e de formatos de vídeo
em relação a uma Roku real (ex.: alguns streams `.ts` puros não tocam no navegador).
