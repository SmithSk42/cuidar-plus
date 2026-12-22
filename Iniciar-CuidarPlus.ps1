=param([switch]$Local)

 $ErrorActionPreference = 'Stop'

 # ============================================================
 # CUIDAR+ - INICIALIZADOR AUTOMATICO V2.0
 # ============================================================

 $raiz = $PSScriptRoot
 $back = Join-Path $raiz 'backend'
 $front = Join-Path $raiz 'frontend'
 $envBack = Join-Path $back '.env'

 $logs = Join-Path $env:LOCALAPPDATA 'CuidarPlus\logs'
 New-Item -ItemType Directory -Force $logs | Out-Null

 $logMonitor = Join-Path $logs 'monitor.log'
 $arquivoEndereco = Join-Path $logs 'endereco-publico.txt'

 $mutex = New-Object System.Threading.Mutex(
     $false,
     'Global\CuidarPlusInicializador'
 )

 $possui = $false
 $servicos = @{}
 $utf8 = New-Object System.Text.UTF8Encoding($false)

 $intervaloMonitor = 15
 $intervaloRecuperacao = 30
 $limiteFalhasLocais = 3
 $limiteFalhasPublicas = 8

 $url = 'http://127.0.0.1:5173'

 # ============================================================
 # REGISTRO DE EVENTOS
 # ============================================================

 function Mensagem($texto) {
     $linha = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $texto"

     Write-Host $linha

     try {
         Add-Content -Path $logMonitor -Value $linha -Encoding UTF8
     } catch {
         Write-Host "Nao foi possivel gravar o log."
     }
 }

 # ============================================================
 # VERIFICACOES
 # ============================================================

 function Porta($numero) {
     return [bool](
         Get-NetTCPConnection `
             -LocalPort $numero `
             -State Listen `
             -ErrorAction SilentlyContinue
     )
 }

 function Saude($endereco) {
     try {
         $r = Invoke-RestMethod `
             -Uri "$endereco/api/saude" `
             -TimeoutSec 8 `
             -ErrorAction Stop

         return (
             $r.ok -eq $true -and
             $r.banco -eq 'conectado'
         )
     } catch {
         return $false
     }
 }

 function Internet {
     try {
         $r = Invoke-WebRequest `
             -Uri 'https://www.cloudflare.com/cdn-cgi/trace' `
             -UseBasicParsing `
             -TimeoutSec 10 `
             -ErrorAction Stop

         return ($r.StatusCode -eq 200)
     } catch {
         return $false
     }
 }

 function Vivo($nome) {
     if (-not $servicos.ContainsKey($nome)) {
         return $false
     }

     try {
         $servicos[$nome].Refresh()
         return (-not $servicos[$nome].HasExited)
     } catch {
         return $false
     }
 }

 function AguardarMySQL {
     Mensagem 'Verificando disponibilidade do MySQL...'

     while (-not (Porta 3306)) {
         Mensagem 'MySQL indisponivel. Nova tentativa em 15 segundos.'
         Start-Sleep 15
     }

     Mensagem 'Porta do MySQL disponivel.'
 }

 # ============================================================
 # GERENCIAMENTO DOS PROCESSOS
 # ============================================================

 function Parar($nome) {
     if ($servicos.ContainsKey($nome)) {
         $p = $servicos[$nome]

         try {
             if (-not $p.HasExited) {
                 & taskkill.exe /PID $p.Id /T /F 2>&1 | Out-Null
                 $p.WaitForExit(10000) | Out-Null
             }
         } catch {
             Mensagem "Falha ao encerrar $nome."
         }

         $servicos.Remove($nome)
         Mensagem "$nome encerrado."
     }
 }

 function Iniciar($nome, $exe, $argumentos, $pasta) {
     $marca = [Guid]::NewGuid().ToString('N')

     $saida = Join-Path $logs "$nome-$marca.log"
     $erro = Join-Path $logs "$nome-$marca.err.log"

     $p = Start-Process `
         -FilePath $exe `
         -ArgumentList $argumentos `
         -WorkingDirectory $pasta `
         -RedirectStandardOutput $saida `
         -RedirectStandardError $erro `
         -WindowStyle Hidden `
         -PassThru

     $servicos[$nome] = $p

     Mensagem "$nome iniciado. PID: $($p.Id)"
     Mensagem "Logs: $saida"

     return @($saida, $erro)
 }

 function AguardarPortaLivre($numero) {
     for ($i = 0; $i -lt 15; $i++) {
         if (-not (Porta $numero)) {
             return
         }

         Start-Sleep 2
     }

     throw "Porta $numero ocupada por outro processo."
 }

 # ============================================================
 # ATUALIZACAO DO ENDERECO PUBLICO
 # ============================================================

 function AtualizarOrigem($endereco) {
     $texto = [IO.File]::ReadAllText($envBack)

     $padrao = '(?m)^[ \t]*ORIGEM_PUBLICA_FRONTEND[ \t]*=[^\r\n]*'
     $linha = "ORIGEM_PUBLICA_FRONTEND=$endereco"

     if ([regex]::IsMatch($texto, $padrao)) {
         $novo = [regex]::Replace($texto, $padrao, $linha)
     } else {
         $novo = $texto.TrimEnd() + "`r`n$linha`r`n"
     }

     if ($novo -ceq $texto) {
         return $false
     }

     $temp = "$envBack.$([Guid]::NewGuid().ToString('N')).tmp"

     try {
         [IO.File]::WriteAllText($temp, $novo, $utf8)

         [IO.File]::Replace(
             $temp,
             $envBack,
             ($envBack + '.bak')
         )
     } finally {
         if (Test-Path $temp) {
             Remove-Item $temp -Force
         }
     }

     Mensagem 'Endereco publico atualizado no .env.'

     return $true
 }

 # ============================================================
 # BACKEND
 # ============================================================

 function Backend {
     Parar 'backend'

     AguardarMySQL
     AguardarPortaLivre 3000

     Iniciar 'backend' $node 'server.js' $back | Out-Null

     for ($i = 0; $i -lt 30; $i++) {
         if (Saude 'http://127.0.0.1:3000') {
             Mensagem 'Backend operacional.'
             return
         }

         if (-not (Vivo 'backend')) {
             break
         }

         Start-Sleep 2
     }

     Parar 'backend'

     throw 'Backend indisponivel. Confira MySQL e logs.'
 }

 # ============================================================
 # FRONTEND
 # ============================================================

 function Frontend {
     Parar 'frontend'

     AguardarPortaLivre 5173

     Iniciar `
         'frontend' `
         $node `
         'node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5173 --strictPort' `
         $front | Out-Null

     for ($i = 0; $i -lt 30; $i++) {
         if (Saude 'http://127.0.0.1:5173') {
             Mensagem 'Frontend operacional.'
             return
         }

         if (-not (Vivo 'frontend')) {
             break
         }

         Start-Sleep 2
     }

     Parar 'frontend'

     throw 'Frontend ou proxy da API indisponivel.'
 }

 # ============================================================
 # CLOUDFLARE
 # ============================================================

 function Tunel {
     Parar 'cloudflare'

     if (-not (Internet)) {
         throw 'Internet indisponivel. Aguardando recuperacao.'
     }

     Mensagem 'Solicitando novo tunel Cloudflare...'

     $arquivos = Iniciar `
         'cloudflare' `
         $env:ComSpec `
         '/d /c npx --yes cloudflared tunnel --url http://127.0.0.1:5173' `
         $raiz

     for ($i = 0; $i -lt 90; $i++) {
         $texto = (
             $arquivos | ForEach-Object {
                 if (Test-Path $_) {
                     Get-Content $_ -Raw -ErrorAction SilentlyContinue
                 }
             }
         ) -join "`n"

         $m = [regex]::Match(
             $texto,
             'https://[a-z0-9-]+\.trycloudflare\.com\b'
         )

         if (
             $m.Success -and
             $texto -match 'Registered tunnel connection'
         ) {
             Mensagem "Tunel conectado: $($m.Value)"
             return $m.Value
         }

         if (-not (Vivo 'cloudflare')) {
             break
         }

         Start-Sleep 2
     }

     Parar 'cloudflare'

     throw 'Cloudflare nao conseguiu estabelecer o tunel.'
 }

 function TunelInvalido {
     $arquivo = Get-ChildItem `
         $logs `
         -Filter 'cloudflare*.err.log' `
         -ErrorAction SilentlyContinue |
         Sort-Object LastWriteTime -Descending |
         Select-Object -First 1

     if (-not $arquivo) {
         return $false
     }

     $linhas = Get-Content `
         $arquivo.FullName `
         -Tail 15 `
         -ErrorAction SilentlyContinue

     return [bool](
         $linhas -match 'Unauthorized: Tunnel not found'
     )
 }

 function RecuperarTunel {
     $novoEndereco = Tunel

     # Atualiza a variavel compartilhada pelo monitor.
     $script:url = $novoEndereco

     if (AtualizarOrigem $novoEndereco) {
         Backend
     }

     [IO.File]::WriteAllText(
         $arquivoEndereco,
         $novoEndereco,
         $utf8
     )

     Mensagem "ENDERECO PUBLICO: $novoEndereco"
     Mensagem 'Links de tuneis anteriores podem nao funcionar.'
 }

 # ============================================================
 # COMPILACAO DO FRONTEND
 # ============================================================

 function CompilarFrontend {
     $index = Join-Path $front 'dist/index.html'
     $compilar = -not (Test-Path $index)

     if (-not $compilar) {
         $data = (Get-Item $index).LastWriteTimeUtc

         $fontes = @(
             Get-ChildItem "$front/src","$front/public" -File -Recurse
         ) + @(
             Get-ChildItem $front -File -Force
         )

         $compilar = [bool](
             $fontes |
             Where-Object {
                 $_.LastWriteTimeUtc -gt $data -and
                 $_.Name -ne '.env'
             } |
             Select-Object -First 1
         )

         $enderecosAntigos = Get-ChildItem `
             "$front/dist/assets" `
             -Filter '*.js' `
             -ErrorAction SilentlyContinue |
             Select-String `
                 -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' `
                 -List

         if ($enderecosAntigos) {
             $compilar = $true
         }
     }

     if ($compilar) {
         Mensagem 'Compilando frontend...'

         Push-Location $front

         try {
             & npm.cmd run build 2>&1 |
                 ForEach-Object {
                     Mensagem "$_"
                 }

             if ($LASTEXITCODE -ne 0) {
                 throw 'Falha na compilacao do frontend.'
             }
         } finally {
             Pop-Location
         }
     }
 }

 # ============================================================
 # INICIALIZACAO PRINCIPAL
 # ============================================================

 try {
     try {
         $possui = $mutex.WaitOne(0)
     } catch [System.Threading.AbandonedMutexException] {
         $possui = $true
     }

     if (-not $possui) {
         throw 'Ja existe um inicializador em execucao.'
     }

     Mensagem '=========================================='
     Mensagem 'CUIDAR+ - INICIALIZADOR V2.0'
     Mensagem '=========================================='

     $node = (Get-Command node.exe -ErrorAction Stop).Source

     Get-Command npm.cmd -ErrorAction Stop | Out-Null

     if (-not (Test-Path $envBack)) {
         throw 'Arquivo backend/.env ausente.'
     }

     if (
         -not (Test-Path "$back/node_modules") -or
         -not (Test-Path "$front/node_modules/vite/bin/vite.js")
     ) {
         throw 'Dependencias ausentes. Execute npm install.'
     }

     if ((Porta 3000) -or (Porta 5173)) {
         throw 'Portas ocupadas. Encerre os servidores anteriores.'
     }

     if (
         -not $Local -and
         (Get-Process cloudflared -ErrorAction SilentlyContinue)
     ) {
         throw 'Existe outro processo Cloudflare em execucao.'
     }

     foreach ($arquivo in @(
         'src/services/api.js',
         'src/servicos/api.js'
     )) {
         $caminho = Join-Path $front $arquivo

         if (Test-Path $caminho) {
             if (
                 (Get-Content $caminho -Raw) -notmatch
                 "const API_URL\s*=\s*''"
             ) {
                 throw 'Configure a API relativa no frontend.'
             }
         }
     }

     CompilarFrontend

     if ($Local) {
         AtualizarOrigem '' | Out-Null
     }

     $falhasBackend = 0
     $falhasFrontend = 0
     $falhasPublicas = 0

     Mensagem 'Monitor automatico iniciado.'

     # ========================================================
     # MONITORAMENTO CONTINUO
     # ========================================================

     while ($true) {
         try {
             # ------------------------------------------------
             # BACKEND
             # ------------------------------------------------

             if (-not (Vivo 'backend')) {
                 Backend
                 $falhasBackend = 0
             }

             if (-not (Saude 'http://127.0.0.1:3000')) {
                 $falhasBackend++

                 Mensagem "Falha no backend: $falhasBackend"

                 if ($falhasBackend -ge $limiteFalhasLocais) {
                     Mensagem 'Recuperando backend...'
                     Backend
                     $falhasBackend = 0
                 } else {
                     Start-Sleep $intervaloMonitor
                     continue
                 }
             } else {
                 $falhasBackend = 0
             }

             # ------------------------------------------------
             # FRONTEND
             # ------------------------------------------------

             if (-not (Vivo 'frontend')) {
                 Frontend
                 $falhasFrontend = 0
             }

             if (-not (Saude 'http://127.0.0.1:5173')) {
                 $falhasFrontend++

                 Mensagem "Falha no frontend: $falhasFrontend"

                 if ($falhasFrontend -ge $limiteFalhasLocais) {
                     Mensagem 'Recuperando frontend...'
                     Frontend
                     $falhasFrontend = 0
                 } else {
                     Start-Sleep $intervaloMonitor
                     continue
                 }
             } else {
                 $falhasFrontend = 0
             }

             # ------------------------------------------------
             # ACESSO PUBLICO
             # ------------------------------------------------

             if (-not $Local) {
                 if (-not (Vivo 'cloudflare')) {
                     RecuperarTunel
                     $falhasPublicas = 0
                 }

                 if (Saude $url) {
                     $falhasPublicas = 0
                 } else {
                     if (-not (Internet)) {
                         Mensagem 'Internet indisponivel. Preservando tunel.'
                         Start-Sleep $intervaloRecuperacao
                         continue
                     }

                     $falhasPublicas++

                     Mensagem "Falha no acesso publico: $falhasPublicas"

                     if (
                         (TunelInvalido) -or
                         ($falhasPublicas -ge $limiteFalhasPublicas)
                     ) {
                         Mensagem 'Recuperando tunel Cloudflare...'

                         RecuperarTunel

                         $falhasPublicas = 0
                     }
                 }
             }

             Start-Sleep $intervaloMonitor

         } catch {
             Mensagem "ERRO RECUPERAVEL: $($_.Exception.Message)"
             Mensagem "Nova tentativa em $intervaloRecuperacao segundos."

             Start-Sleep $intervaloRecuperacao
         }
     }

 } catch {
     Mensagem "ERRO FATAL: $($_.Exception.Message)"
     exit 1

 } finally {
     if ($possui) {
         Mensagem 'Encerrando servicos...'

         foreach ($nome in @(
             'cloudflare',
             'frontend',
             'backend'
         )) {
             Parar $nome
         }

         $mutex.ReleaseMutex()
     }

     $mutex.Dispose()
 }