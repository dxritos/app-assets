# PlayTV — Player IPTV para Roku

Dois componentes:
- **App Roku** (`manifest`, `source/`, `components/`, `images/`): na tela inicial mostra **QR code + link + MAC + senha do dispositivo** e as listas cadastradas. Atualiza sozinho a cada 15 s.
- **Site** (`web/`) em **https://playtv.farias.app.br**: entra com MAC + senha da TV e gerencia listas **M3U** ou **Xtream Codes** (DNS, usuário, senha).

> A Roku não expõe o MAC real ao app; o "MAC" exibido é um identificador estável derivado do ID do dispositivo. A senha (6 dígitos) também é estável e sobrevive à reinstalação.

## Telas
| TV | Site |
|----|------|
| `mockups/1_tv_ativacao.png` | `mockups/site_celular_1_login.png` |
| `mockups/2_tv_minhas_listas.png` | `mockups/site_celular_2_listas.png` |
| `mockups/3_home.png` … `7_player.png` | `mockups/site_celular_3_nova_lista.png`, `site_desktop_*` |

## Publicar o site (playtv.farias.app.br)
Requisitos: PHP 8.1+ com `pdo_sqlite`, HTTPS (a TV acessa via `https://`).
1. Envie o conteúdo de `web/` para a raiz do subdomínio.
2. A pasta `web/data/` precisa ter permissão de escrita (o banco SQLite é criado sozinho).
   - Melhor: defina `PLAYTV_DB=/caminho/fora/do/public_html/playtv.sqlite` no ambiente/`.htaccess` (`SetEnv PLAYTV_DB ...`).
3. Apache: o `.htaccess` já bloqueia `data/`. Nginx: adicione `location ^~ /data/ { deny all; }`.
4. Teste: `https://playtv.farias.app.br/api/device.php?mac=AABBCCDDEEFF&key=123456` deve responder JSON.

API usada pela TV: `GET /api/device.php?mac=&key=` → registra o dispositivo no 1º acesso e devolve as listas.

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
web/                            site + API PHP/SQLite
tools/gen_qr.js                 gera images/qr.png e web/assets/qr.svg
```
