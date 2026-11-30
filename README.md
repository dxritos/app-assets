# NexoTV — Player IPTV para Roku

Dois componentes:
- **App Roku** (`manifest`, `source/`, `components/`, `images/`): na tela inicial mostra **QR code + link + MAC + senha do dispositivo** e as listas cadastradas. Atualiza sozinho a cada 15 s.
- **Site** (`site/`, Cloudflare Pages + D1) em **https://playtv.farias.app.br**: entra com MAC + senha da TV e gerencia listas **M3U** ou **Xtream Codes** (DNS, usuário, senha).

> A Roku não expõe o MAC real ao app; o "MAC" exibido é um identificador estável derivado do ID do dispositivo. A senha (6 dígitos) também é estável e sobrevive à reinstalação.

## Telas
| TV | Site |
|----|------|
| `mockups/1_tv_ativacao.png` | `mockups/site_celular_1_login.png` |
| `mockups/2_tv_minhas_listas.png` | `mockups/site_celular_2_listas.png` |
| `mockups/3_home.png` … `9_series_episodios.png` | `mockups/site_celular_3_nova_lista.png`, `site_desktop_*` |

## Publicar o site na Cloudflare (Workers + static assets + D1)
Projeto Worker conectado ao GitHub (Workers Builds):
- **Production branch:** `main`
- **Root directory:** vazio (usa `wrangler.jsonc` da raiz) — ou `site` (usa `site/wrangler.jsonc`)
- **Deploy command:** `npx wrangler deploy`
- **Variables and Secrets:** secret `KEY_PEPPER` (texto aleatório longo; defina antes da 1ª TV se registrar)
- **Domains & Routes:** `playtv.farias.app.br`

O banco D1 `playtv` é criado/vinculado automaticamente no deploy (binding `DB`).
Se o deploy pedir `database_id`, crie o banco em **D1** e cole o ID em `wrangler.jsonc` e `site/wrangler.jsonc`.

As tabelas são criadas sozinhas no primeiro acesso.

Pelo terminal: `cd site && npm i && npx wrangler deploy` · Rodar local: `cd site && npx wrangler dev` → http://localhost:8787

Teste: `https://playtv.farias.app.br/api/device?mac=AABBCCDDEEFF&key=123456` deve responder JSON.

API: `GET /api/device?mac=&key=` (TV) · `/api/auth` (login do site) · `/api/playlists` (CRUD).

## Simulador de TV no computador
Sem TV por perto? `cd tools/simulador && npm install && npm start` → http://localhost:6502
(detalhes em `tools/simulador/README.md`).

## Instalar (sideload)
1. Na Roku: `Home ×3, ↑ ×2, → ← → ← →` → ativar **Developer Mode** (define senha).
2. `./build.sh` → gera `out/playtv.zip`.
3. Abrir `http://IP_DA_ROKU` no navegador (usuário `rokudev`) → **Upload** do zip → **Install**.

## Recursos
- Categorias carregam só ao apertar OK; **Favoritos** no topo de cada seção (tecla ✱ em canal/filme/série)
- **Busca** na seção inteira ou só na categoria (barra no topo)
- **TV ao vivo**: lista + miniplayer; OK de novo (ou OK no miniplayer) = tela cheia; ▲▼ troca canal
- **Filmes**: tela de detalhes (sinopse, elenco, nota) + continuar de onde parou
- **Player**: barra de progresso, ±10 s (◀▶) / ±30 s (⏪⏩), pausar, do início, legendas, áudio/dublagem, próximo episódio automático

## Controles
- Tela inicial: ▲ ▼ escolhe lista · OK abre
- Listas: ◀ ▶ entre categorias e grade · OK assiste
- Player (ao vivo): ▲ ▼ troca canal · OK mostra info
- ✱ na lista M3U / bloco "Listas" no início: trocar de lista

A última lista aberta abre sozinha ao ligar o app.

## Estrutura
```
manifest
source/main.brs
components/MainScene.*          pilha de telas
components/screens/*            Device (QR/MAC/senha), Home, Content, Episodes, Player
components/items/*              itens de lista/grade
components/tasks/ApiTask.*      HTTP, parser M3U, API Xtream
images/                         gerado por tools/gen_images.js
mockups/                        gerado por tools/gen_mockups.js
site/                           site (public/) + API (functions/) Cloudflare
tools/gen_qr.js                 gera images/qr.png e site/public/assets/qr.svg
```
