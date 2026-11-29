# PlayTV — Player IPTV para Roku

App SceneGraph (BrightScript) que reproduz:
- **Lista M3U/M3U8** por URL (agrupada por `group-title`)
- **Xtream Codes**: DNS + usuário + senha (TV ao Vivo, Filmes, Séries)

## Telas
| # | Tela | Prévia |
|---|------|--------|
| 1 | Login (usuário/senha/DNS) | `mockups/1_login_usuario_senha.png` |
| 2 | Login (lista M3U) | `mockups/2_login_m3u.png` |
| 3 | Início | `mockups/3_home.png` |
| 4 | TV ao Vivo | `mockups/4_tv_ao_vivo.png` |
| 5 | Filmes | `mockups/5_filmes.png` |
| 6 | Séries / Episódios | `mockups/6_series_episodios.png` |
| 7 | Player | `mockups/7_player.png` |

## Instalar (sideload)
1. Na Roku: `Home ×3, ↑ ×2, → ← → ← →` → ativar **Developer Mode** (define senha).
2. `./build.sh` → gera `out/playtv.zip`.
3. Abrir `http://IP_DA_ROKU` no navegador (usuário `rokudev`) → **Upload** do zip → **Install**.

## Controles
- Login: ◀ ▶ troca tipo de acesso · OK edita campo
- Listas: ◀ ▶ entre categorias e grade · OK assiste
- Player (ao vivo): ▲ ▼ troca canal · OK mostra info
- ✱ na lista M3U: sair da conta

Credenciais ficam salvas no registro da Roku (login automático).

## Estrutura
```
manifest
source/main.brs
components/MainScene.*          pilha de telas + login
components/screens/*            Login, Home, Content, Episodes, Player
components/items/*              itens de lista/grade
components/tasks/ApiTask.*      HTTP, parser M3U, API Xtream
images/                         gerado por tools/gen_images.js
mockups/                        gerado por tools/gen_mockups.js
```
