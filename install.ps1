# Vibe Learning：安装，或者更新到最新（Windows）。
#
# 用法（在仓库文件夹里）：
#   powershell -ExecutionPolicy Bypass -File .\install.ps1
#
# 做的事：
#   1. 确认 AI 能用：默认用 Claude Code，要装好并登录；在 settings.json（或环境变量 VIBE_LEARNING_PROVIDER）
#      里把 provider 换成 deepseek / openai 的，就不用 Claude Code，改成填 API Key
#   2. 把程序放到 %USERPROFILE%\.claude\skills\vibe-learning\（它同时是一个 Claude Code skill，打 /vibe-learning 就能用）
#   3. 找一个 18 版以上的 Node；没有就下载官方的一份，只放在 %USERPROFILE%\.vibe-learning\_node\，不动系统
#   4. 运行 setup.mjs：做启动器、桌面和开始菜单放快捷方式、打开首页
# 学习记录在 %USERPROFILE%\.vibe-learning\，更新时不动。
#
# 测试用的环境变量（平时不用）：VIBE_LEARNING_REPO（从哪个 GitHub 仓库装）、VIBE_LEARNING_SOURCE（从本地文件夹装，不下载）、
# VIBE_LEARNING_DIR（装到哪）、VIBE_LEARNING_HOME（数据目录）、VIBE_LEARNING_APP_DIR、VIBE_LEARNING_DESKTOP、
# VIBE_LEARNING_STARTMENU、VIBE_LEARNING_NO_OPEN、VIBE_LEARNING_NODE_DOWNLOAD、VIBE_LEARNING_CLAUDE
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Repo = if ($env:VIBE_LEARNING_REPO) { $env:VIBE_LEARNING_REPO } else { 'maxwelltesla/vibe-learning-win' }
$Branch = 'main'
$HomeDir = [Environment]::GetFolderPath('UserProfile')
$Dir = if ($env:VIBE_LEARNING_DIR) { $env:VIBE_LEARNING_DIR } else { Join-Path $HomeDir '.claude\skills\vibe-learning' }
$Data = if ($env:VIBE_LEARNING_HOME) { $env:VIBE_LEARNING_HOME } else { Join-Path $HomeDir '.vibe-learning' }
$NodeMajor = 22

function Step($msg) { Write-Host "`n> $msg" }
function Fail($msg) { Write-Host "`nX 没装好：$msg" -ForegroundColor Red; exit 1 }

if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) {
  Fail 'install.ps1 只支持 Windows。Mac 上请用 install.sh。'
}

# ---------- 1. AI ----------
# 默认用 Claude Code；数据目录的 settings.json 里 provider 是 deepseek / openai 的，不需要 Claude Code
Step '检查 AI'
$Provider = if ($env:VIBE_LEARNING_PROVIDER) { $env:VIBE_LEARNING_PROVIDER } else { '' }
if (-not $Provider) {
  $settingsFile = Join-Path $Data 'settings.json'
  if (Test-Path $settingsFile) {
    try {
      $s = Get-Content -LiteralPath $settingsFile -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($s -and $s.provider) { $Provider = [string]$s.provider }
    } catch { }
  }
}
if (-not $Provider) { $Provider = 'claude' }
$Provider = $Provider.Trim().ToLower()
if ($Provider -ne 'claude') {
  Write-Host "  用 $Provider 接口（不检查 Claude Code）。记得在 $Data\settings.json 里填好 apiKey。"
} else {
$Claude = ''
$gc = Get-Command claude -ErrorAction SilentlyContinue | Select-Object -First 1
if ($gc) { $Claude = $gc.Source }
if (-not $Claude -and $env:VIBE_LEARNING_CLAUDE -and (Test-Path $env:VIBE_LEARNING_CLAUDE)) { $Claude = $env:VIBE_LEARNING_CLAUDE }
$claudeCands = @(
  (Join-Path $env:APPDATA 'npm\claude.cmd'),
  (Join-Path $HomeDir '.local\bin\claude.exe'),
  (Join-Path $HomeDir '.claude\local\claude.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\claude\claude.exe')
)
if (-not $Claude) { $Claude = $claudeCands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1 }
if (-not $Claude) {
  Fail '这台电脑上找不到 Claude Code。先装好它并登录（https://claude.com/claude-code），再运行一次；或者按 README 在 settings.json 里改用 DeepSeek 等接口。'
}
# 启动器里记下现在的 PATH，确保里面能找到 claude
$ClaudeDir = Split-Path $Claude -Parent
if ($ClaudeDir -and (($env:PATH -split ';') -notcontains $ClaudeDir)) { $env:PATH = "$ClaudeDir;$env:PATH" }
Write-Host "  找到了：$Claude"
}

# ---------- 2. 程序 ----------
Step '下载 Vibe Learning'
$dirParent = Split-Path $Dir -Parent
if ($dirParent -and -not (Test-Path $dirParent)) { New-Item -ItemType Directory -Force -Path $dirParent | Out-Null }
if ((Test-Path $Dir) -and -not (Test-Path (Join-Path $Dir 'serve.mjs'))) {
  Fail "$Dir 已经有别的东西了（不是 Vibe Learning）。挪走它再运行一次。"
}
function Have-Git {
  $g = Get-Command git -ErrorAction SilentlyContinue
  return ($null -ne $g)
}
function Copy-Tree($src, $dst) {
  if (-not (Test-Path $dst)) { New-Item -ItemType Directory -Force -Path $dst | Out-Null }
  # 镜像复制，跳过 .git 和 local；robocopy 退出码 0-7 都算成功
  robocopy $src $dst /MIR /XD .git local /NFL /NDL /NJH /NJS /NP /NC | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "复制失败（robocopy 退出码 $LASTEXITCODE）" }
  $global:LASTEXITCODE = 0
}

if ($env:VIBE_LEARNING_SOURCE) {
  Copy-Tree $env:VIBE_LEARNING_SOURCE $Dir
  Write-Host "  从 $($env:VIBE_LEARNING_SOURCE) 复制好了"
} elseif ((Test-Path (Join-Path $Dir '.git')) -and (Have-Git)) {
  git -C $Dir pull --ff-only --quiet
  if ($LASTEXITCODE -ne 0) { Fail "$Dir 里的文件改过，没法自动更新。用 git 自己合并一下，或者删掉这个文件夹再装。" }
  Write-Host '  更新好了'
} elseif ((-not (Test-Path (Join-Path $Dir 'serve.mjs'))) -and (Have-Git)) {
  if (Test-Path $Dir) { Remove-Item -Recurse -Force $Dir }
  git clone --quiet --depth 1 -b $Branch "https://github.com/$Repo.git" $Dir
  if ($LASTEXITCODE -ne 0) { Fail '下载失败，看看网络（上 GitHub 要开代理的话，先打开代理）。' }
  Write-Host '  下载好了'
} else {
  # 没有 git（或者文件夹已经在了但不是 git 仓库）：下载压缩包
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('vl-install-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp 'src.zip'
    & curl.exe -fsSL --retry 3 --retry-delay 2 --max-time 300 -o $zip "https://codeload.github.com/$Repo/zip/refs/heads/$Branch"
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $zip)) { Fail '下载失败，看看网络（上 GitHub 要开代理的话，先打开代理）。' }
    Expand-Archive -Path $zip -DestinationPath (Join-Path $tmp 'src') -Force
    $src = Get-ChildItem (Join-Path $tmp 'src') -Directory | Select-Object -First 1
    if (-not $src -or -not (Test-Path (Join-Path $src.FullName 'serve.mjs'))) { Fail '下载下来的东西不对。' }
    Copy-Tree $src.FullName $Dir
    Write-Host '  下载好了'
  } finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
}

# ---------- 3. Node ----------
Step '检查 Node'
function Node-Ok($exe) {
  if (-not $exe) { return $false }
  if (-not (Test-Path -LiteralPath $exe)) { return $false }
  try {
    $v = & $exe -p "process.versions.node.split('.')[0]" 2>$null
    return ([int]($v | Select-Object -First 1) -ge 18)
  } catch { return $false }
}
$Node = ''
# VIBE_LEARNING_NODE_DOWNLOAD=1：测试用，不管有没有 Node 都下载一份
if (-not $env:VIBE_LEARNING_NODE_DOWNLOAD) {
  $nodeCands = @((Join-Path $Data '_node\node.exe'))
  $gn = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($gn) { $nodeCands += $gn.Source }
  $nodeCands += 'C:\Program Files\nodejs\node.exe'
  $nodeCands += (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
  foreach ($n in $nodeCands) {
    if (-not $Node -and (Node-Ok $n)) { $Node = $n }
  }
}
if (-not $Node) {
  $archRaw = $env:PROCESSOR_ARCHITECTURE
  if ($env:PROCESSOR_ARCHITEW6432) { $archRaw = $env:PROCESSOR_ARCHITEW6432 }
  $arch = ''
  switch ($archRaw.ToUpper()) {
    'ARM64' { $arch = 'arm64' }
    'AMD64' { $arch = 'x64' }
    default { Fail "不认识这台电脑的芯片：$archRaw（只支持 64 位 x64 和 arm64）" }
  }
  $tmpN = Join-Path ([IO.Path]::GetTempPath()) ('vl-node-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $tmpN | Out-Null
  try {
    $got = ''
    # 官方源连不上时，换国内的镜像（内容一样，下面会对校验码）
    foreach ($base in @("https://nodejs.org/dist/latest-v$NodeMajor.x", "https://npmmirror.com/mirrors/node/latest-v$NodeMajor.x")) {
      $hostName = ([uri]$base).Host
      Write-Host "  没有合适的 Node，从 $hostName 下载一份（只给 Vibe Learning 用）"
      $sumsFile = Join-Path $tmpN 'SHASUMS256.txt'
      & curl.exe -fsSL --retry 3 --retry-delay 2 --max-time 60 -o $sumsFile "$base/SHASUMS256.txt"
      if ($LASTEXITCODE -ne 0 -or -not (Test-Path $sumsFile)) { continue }
      $file = ''
      $want = ''
      foreach ($line in (Get-Content -LiteralPath $sumsFile)) {
        if ($line -match '^([0-9a-fA-F]{64})\s+(\S+-win-' + [regex]::Escape($arch) + '\.zip)$') {
          $want = $Matches[1].ToLower()
          $file = $Matches[2]
          break
        }
      }
      if (-not $file -or -not $want) { continue }
      $zipPath = Join-Path $tmpN $file
      & curl.exe -fsSL --retry 3 --retry-delay 2 --max-time 900 -o $zipPath "$base/$file"
      if ($LASTEXITCODE -ne 0 -or -not (Test-Path $zipPath)) { continue }
      $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLower()
      if ($hash -ne $want) { Write-Host '  校验码对不上，换一个源'; continue }
      $got = $zipPath
      break
    }
    if (-not $got) { Fail 'Node 下载失败，看看网络。也可以自己从 https://nodejs.org 装好 Node，再运行一次。' }
    $unpack = Join-Path $tmpN 'unpack'
    New-Item -ItemType Directory -Force -Path $unpack | Out-Null
    # Windows 10 1803 起自带的 tar 解 zip 最快；没有就用 Expand-Archive
    $tarExe = Join-Path $env:SystemRoot 'System32\tar.exe'
    $extracted = $false
    if (Test-Path $tarExe) {
      & $tarExe -xf $got -C $unpack 2>$null
      $extracted = ($LASTEXITCODE -eq 0)
    }
    if (-not $extracted) { Expand-Archive -Path $got -DestinationPath $unpack -Force }
    $inner = Get-ChildItem $unpack -Directory | Select-Object -First 1
    if (-not $inner) { Fail 'Node 压缩包解开不对。' }
    $nodeDir = Join-Path $Data '_node'
    if (Test-Path $nodeDir) { Remove-Item -Recurse -Force $nodeDir }
    New-Item -ItemType Directory -Force -Path $nodeDir | Out-Null
    Move-Item -Path (Join-Path $inner.FullName '*') -Destination $nodeDir -Force
    $Node = Join-Path $nodeDir 'node.exe'
    if (-not (Node-Ok $Node)) { Fail "Node 装上了却运行不了：$Node" }
  } finally {
    Remove-Item -Recurse -Force $tmpN -ErrorAction SilentlyContinue
  }
}
Write-Host "  用这个：$Node（$(& $Node -v)）"

# ---------- 4. 图标、快捷方式、打开 ----------
Step '做图标，打开首页'
& $Node (Join-Path $Dir 'setup.mjs')
exit $LASTEXITCODE
