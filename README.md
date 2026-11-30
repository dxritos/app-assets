# PlayTV — Player IPTV para Roku

Dois componentes:
- **App Roku** (`manifest`, `source/`, `components/`, `images/`): na tela inicial mostra **QR code + link + MAC + senha do dispositivo** e as listas cadastradas. Atualiza sozinho a cada 15 s.
- **Site** (`site/`, Cloudflare Pages + D1) em **https://playtv.farias.app.br**: entra com MAC + senha da TV e gerencia listas **M3U** ou **Xtream Codes** (DNS, usuário, senha).

> A Roku não expõe o MAC real ao app; o "MAC" exibido é um identificador estável derivado do ID do dispositivo. A senha (6 dígitos) também é estável e sobrevive à reinstalação.

## Telas
| TV | Site |
|----|------|
| `mockups/1_tv_ativacao.png` | `mockups/site_celular_1_login.png` |
| `mockups/2_tv_minhas_listas.png` | `mockups/site_celular_2_listas.png` |
| `mockups/3_home.png` … `7_player.png` | `mockups/site_celular_3_nova_lista.png`, `site_desktop_*` |

## Publicar o site na Cloudflare (Pages + Functions + D1)
Pelo painel (sem terminal):
1. **Workers & Pages → D1 → Create database** → nome `playtv`.
2. **Workers & Pages → Create → Pages → Connect to Git** → repositório `dxritos/app-assets`.
   - Root directory: `site` · Build command: *(vazio)* · Build output: `public`
3. No projeto Pages → **Settings → Bindings → Add → D1 database**: variável `DB` → banco `playtv`.
4. **Settings → Variables and Secrets** → adicione o secret `KEY_PEPPER` (texto aleatório longo). *Defina antes de a primeira TV se registrar; trocar depois invalida as senhas já cadastradas.*
5. **Custom domains** → `playtv.farias.app.br`.
6. Faça um novo deploy (Deployments → Retry) para aplicar o binding.

As tabelas são criadas sozinhas no primeiro acesso.

Pelo terminal (alternativa):
```
cd site && npm i
cp wrangler.example.toml wrangler.toml
npx wrangler d1 create playtv        # cole o database_id em wrangler.toml
npx wrangler pages deploy            # publica
npx wrangler pages secret put KEY_PEPPER
```
Rodar local: `cd site && npm run dev` → http://localhost:8788

Teste: `https://playtv.farias.app.br/api/device?mac=AABBCCDDEEFF&key=123456` deve responder JSON.

API: `GET /api/device?mac=&key=` (TV) · `/api/auth` (login do site) · `/api/playlists` (CRUD).

## Instalar (sideload)
1. Na Roku: `Home ×3, ↑ ×2, → ← → ← →` → ativar **Developer Mode** (define senha).
2. `./build.sh` → gera `out/playtv.zip`.
3. Abrir `http://IP_DA_ROKU` no navegador (usuário `rokudev`) → **Upload** do zip → **Install**.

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
