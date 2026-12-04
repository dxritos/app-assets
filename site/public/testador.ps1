# NexoTV - testador de canais neste computador (usa a internet de casa).
# Uso: copie o comando em Painel > Canais > Onde testar > Este computador e cole no PowerShell.
# Fica esperando pedidos do painel; para sair, feche a janela (ou Ctrl+C).
$ErrorActionPreference = 'Stop'
$SITE = 'https://nexotv.farias.app.br'
$V = 3
$TEMPO = 8000

$cfg = "$env:NEXOTV_TESTADOR"
if ($cfg -notmatch '^([0-9A-Fa-f:]{17})\|(\d{6})$') {
  Write-Host 'Comando incompleto. Copie o comando de novo no painel: Canais > Onde testar > Este computador.' -ForegroundColor Yellow
  return
}
$MAC = $Matches[1]; $KEY = $Matches[2]

try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
Add-Type -AssemblyName System.Net.Http
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $true
$http = New-Object System.Net.Http.HttpClient($handler)
$http.Timeout = [TimeSpan]::FromSeconds(60)
[void]$http.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'VLC/3.0.20 LibVLC/3.0.20')
$RECUSA = @(401, 403, 405, 429, 451, 458, 509, 512)

$FUNCS = @'
# Abre o endereco e para nos primeiros bytes de video (a playlist HLS e lida inteira)
function Abrir([string]$url) {
  $ini = [Environment]::TickCount
  $resp = $null
  try {
    $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, $url)
    $req.Headers.Range = New-Object System.Net.Http.Headers.RangeHeaderValue([long]0, [long]8191)
    $t = $http.SendAsync($req, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead)
    if (-not $t.Wait($TEMPO)) { return @{ s = 0; t = ''; n = 0; e = 'timeout' } }
    $resp = $t.Result
    $st = [int]$resp.StatusCode
    if ($st -ge 400) { return @{ s = $st; t = ''; n = 0 } }
    $ts = $resp.Content.ReadAsStreamAsync()
    if (-not $ts.Wait([Math]::Max(500, $TEMPO - ([Environment]::TickCount - $ini)))) { return @{ s = 0; t = ''; n = 0; e = 'timeout' } }
    $stream = $ts.Result
    $buf = New-Object byte[] 20000
    $total = 0; $txt = ''
    while ($total -lt 20000) {
      $resta = $TEMPO - ([Environment]::TickCount - $ini)
      if ($resta -le 0) { if ($total -gt 0) { break } else { return @{ s = 0; t = ''; n = 0; e = 'timeout' } } }
      $tr = $stream.ReadAsync($buf, $total, 20000 - $total)
      if (-not $tr.Wait($resta)) { if ($total -gt 0) { break } else { return @{ s = 0; t = ''; n = 0; e = 'timeout' } } }
      $n = $tr.Result
      if ($n -le 0) { break }
      $total += $n
      $txt = [Text.Encoding]::ASCII.GetString($buf, 0, $total)
      if (-not $txt.StartsWith('#EXTM3U')) { break }
    }
    return @{ s = $st; t = $txt; n = $total }
  } catch {
    return @{ s = 0; t = ''; n = 0; e = 'rede' }
  } finally {
    if ($resp) { try { $resp.Dispose() } catch {} }
  }
}

function Resolver([string]$base, [string]$rel) {
  try { return ([Uri]::new([Uri]$base, $rel)).AbsoluteUri } catch { return $rel }
}

function Testar($it) {
  $ini = [Environment]::TickCount
  $ultimo = @{ id = "$($it.id)"; ok = $false; ms = 0; d = 'Nao conectou.'; estado = 'fora' }
  $recusou = 0
  foreach ($url in @($it.u)) {
    $r = Abrir "$url"
    if ($r.s -ge 200 -and $r.s -lt 300 -and $r.t.StartsWith('#EXTM3U')) {
      $seg = ($r.t -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') } | Select-Object -First 1)
      if ($seg) { $r = Abrir (Resolver "$url" "$seg") }
    }
    $ms = [Environment]::TickCount - $ini
    if ($r.s -ge 200 -and $r.s -lt 300 -and $r.n -gt 0 -and $r.t -notmatch '^\s*<(!doctype|html)') {
      return @{ id = "$($it.id)"; ok = $true; ms = $ms; d = ('Abriu em {0:N1} s' -f ($ms / 1000)); estado = 'ok' }
    }
    if ($RECUSA -contains $r.s) { $recusou = $r.s }
    $d = if ($r.e -eq 'timeout') { 'Nao respondeu em 8 s.' } elseif ($r.s -ge 200 -and $r.s -lt 300) { 'Respondeu, mas sem video.' } elseif ($r.s) { "O servidor respondeu $($r.s)." } else { 'Nao conectou.' }
    $ultimo = @{ id = "$($it.id)"; ok = $false; ms = $ms; d = $d; estado = 'fora' }
  }
  if ($recusou) { return @{ id = "$($it.id)"; ok = $false; ms = ([Environment]::TickCount - $ini); d = "Recusou ($recusou)"; estado = 'indisponivel' } }
  return $ultimo
}
'@
. ([scriptblock]::Create($FUNCS))

# Quantos testes ao mesmo tempo: telas livres da conta (max - em uso), de 1 a 4.
# Assim nunca passa do limite do plano nem derruba quem esta assistindo.
function Conexoes($url) {
  if ("$url" -match '^(https?://[^/]+)/live/([^/]+)/([^/]+)/') {
    try {
      $i = Invoke-RestMethod -Uri "$($Matches[1])/player_api.php?username=$($Matches[2])&password=$($Matches[3])" -TimeoutSec 10 -UseBasicParsing -UserAgent 'VLC/3.0.20 LibVLC/3.0.20'
      $livre = [int]$i.user_info.max_connections - [int]$i.user_info.active_cons
      return [Math]::Max(1, [Math]::Min(4, $livre))
    } catch {}
  }
  return 1
}

$POOL = $null
function Grupo($itens) {
  if ($itens.Count -le 1 -or -not $POOL) { return @($itens | ForEach-Object { Testar $_ }) }
  $rodando = @()
  foreach ($it in $itens) {
    $ps = [powershell]::Create(); $ps.RunspacePool = $POOL
    [void]$ps.AddScript("param(`$it, `$http, `$TEMPO, `$RECUSA)`n" + $FUNCS + "`nTestar `$it").AddArgument($it).AddArgument($http).AddArgument($TEMPO).AddArgument($RECUSA)
    $rodando += ,@($ps, $ps.BeginInvoke(), $it)
  }
  $out = @()
  foreach ($r in $rodando) {
    try { $x = $r[0].EndInvoke($r[1]) | Select-Object -Last 1; if ($null -eq $x) { throw "vazio" }; $out += ,($x.psobject.BaseObject) } catch { $out += ,(Testar $r[2]) }
    $r[0].Dispose()
  }
  return $out
}

function Pedir() {
  return Invoke-RestMethod -Uri ("$SITE/api/chanjob?mac=" + [Uri]::EscapeDataString($MAC) + "&key=$KEY&v=$V") -TimeoutSec 60 -UseBasicParsing
}
function Enviar($jid, $lote, [bool]$fim) {
  $corpo = @{ mac = $MAC; key = $KEY; jid = $jid; fim = $fim; res = @($lote) } | ConvertTo-Json -Depth 6 -Compress
  $r = Invoke-RestMethod -Method Post -Uri "$SITE/api/chanjob" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($corpo)) -TimeoutSec 60 -UseBasicParsing
  return [bool]$r.parar
}

$host.UI.RawUI.WindowTitle = 'NexoTV - testador de canais'
Write-Host ''
Write-Host '  NexoTV - testador de canais neste computador' -ForegroundColor Magenta
Write-Host '  Deixe esta janela aberta. O painel manda os canais e os resultados voltam sozinhos.'
Write-Host '  Para sair: feche a janela ou aperte Ctrl+C.'
Write-Host ''

while ($true) {
  try { $r = Pedir } catch {
    $code = $null; try { $code = [int]$_.Exception.Response.StatusCode } catch {}
    if ($code -eq 401 -or $code -eq 403 -or $code -eq 404) { Write-Host "`n  Este computador foi removido ou o comando mudou. Copie o comando de novo no painel." -ForegroundColor Yellow; return }
    Write-Host "`r  Sem conexao com o site. Tentando de novo...            " -NoNewline -ForegroundColor Yellow
    Start-Sleep -Seconds 15; continue
  }
  $job = $r.job
  if (-not $job -or -not $job.itens) {
    Write-Host ("`r  Aguardando pedido do painel... " + (Get-Date -Format 'HH:mm:ss') + '   ') -NoNewline
    Start-Sleep -Seconds 10; continue
  }
  Write-Host ''
  $jid = $job.jid; $feitos = [int]$job.feitos; $total = [int]$job.total
  $itens = @($job.itens)
  $N = Conexoes $itens[0].u[0]
  if ($N -gt 1) {
    try { $POOL = [runspacefactory]::CreateRunspacePool(1, $N); $POOL.Open() } catch { $POOL = $null; $N = 1 }
  }
  Write-Host ("  Testando {0} por vez (telas livres da conta)." -f $N) -ForegroundColor Cyan
  $lote = New-Object System.Collections.ArrayList
  $recusas = 0; $parar = $false; $enviado = [Environment]::TickCount
  $k = 0
  while ($k -lt $itens.Count -and -not $parar) {
    $g = @($itens[$k..([Math]::Min($itens.Count, $k + $N) - 1)]); $k += $g.Count
    $rs = @(Grupo $g)
    if ($N -gt 1 -and @($rs | Where-Object { $_.estado -eq 'indisponivel' }).Count) {
      # a conta recusou testes simultaneos: segue um por vez e refaz os recusados
      $N = 1
      Write-Host '  A conta recusou testes simultaneos. Seguindo um por vez.' -ForegroundColor Yellow
      for ($x = 0; $x -lt $rs.Count; $x++) { if ($rs[$x].estado -eq 'indisponivel') { $rs[$x] = Testar $g[$x] } }
    }
    foreach ($res in $rs) {
      [void]$lote.Add($res)
      $feitos++
      $cor = if ($res.estado -eq 'ok') { 'Green' } elseif ($res.estado -eq 'fora') { 'Red' } else { 'Yellow' }
      Write-Host ("  [{0}/{1}] {2,-12} {3}" -f $feitos, $total, "$($res.estado)".Replace('indisponivel', 'recusado'), $res.d) -ForegroundColor $cor
      $recusas = if ($res.estado -eq 'indisponivel') { $recusas + 1 } else { 0 }
    }
    if ($lote.Count -ge 40 -or $recusas -ge 5 -or ([Environment]::TickCount - $enviado) -gt 20000) {
      try { $p = Enviar $jid $lote ($recusas -ge 5) } catch { $p = $false }
      $lote.Clear(); $enviado = [Environment]::TickCount
      if ($p -or $recusas -ge 5) { $parar = $true }
    }
  }
  if ($POOL) { try { $POOL.Close(); $POOL.Dispose() } catch {}; $POOL = $null }
  if ($lote.Count -gt 0) { try { if (Enviar $jid $lote $false) { $parar = $true } } catch {} }
  if ($recusas -ge 5) { Write-Host '  O servidor da lista recusou 5 seguidos (todas as telas em uso?). Teste parado.' -ForegroundColor Yellow }
  elseif ($parar) { Write-Host '  Teste parado pelo painel.' -ForegroundColor Yellow }
}
