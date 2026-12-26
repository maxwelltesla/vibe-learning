#!/usr/bin/env node
// 装好以后做的事：install.ps1（Windows）/ install.sh（Mac）最后运行它。图标坏了、程序挪了地方，也可以单独运行：node setup.mjs
//   1. 确认 AI 能用：默认检查 Claude Code 在、登录了；settings.json 里换成 DeepSeek 等接口的，检查有没有填 API Key
//   2. 做「Vibe Learning」图标：Mac 是「应用程序」里的 .app（mac/make-app.mjs）；
//      Windows 是 %LOCALAPPDATA%\Programs\Vibe Learning\ 里的启动器（win/make-app.mjs）
//   3. 桌面上放一个快捷方式（Windows 还放一个到开始菜单）
//   4. 打开它：服务在后台开起来，浏览器打开首页
//   5. 打印几句用法
// 测试用的环境变量：VIBE_LEARNING_APP_DIR（图标放哪）、VIBE_LEARNING_DESKTOP（快捷方式放哪）、VIBE_LEARNING_NO_OPEN（不打开）；
// Windows 还有 VIBE_LEARNING_STARTMENU（开始菜单快捷方式放哪，设成空字符串就不放）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { IS_WIN, IS_MAC, findClaude, claudeSync } from './platform.mjs';
import { loadSettings, aiConfig } from './providers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'Vibe Learning';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const notes = [];

if (!IS_WIN && !IS_MAC) {
  console.error('Vibe Learning 目前只支持 Windows 和 Mac。');
  process.exit(1);
}

const APP_DIR = process.env.VIBE_LEARNING_APP_DIR || (IS_WIN
  ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs')
  : writable('/Applications') ? '/Applications' : path.join(os.homedir(), 'Applications'));
const DESKTOP = process.env.VIBE_LEARNING_DESKTOP || (IS_WIN ? winFolder('Desktop') : path.join(os.homedir(), 'Desktop'));
const APP = IS_WIN ? path.join(APP_DIR, NAME) : path.join(APP_DIR, NAME + '.app');

// 1. AI 配置：默认 Claude Code；settings.json 里换成 DeepSeek / OpenAI 兼容接口的，不查 Claude Code
fs.mkdirSync(DATA, { recursive: true });
const CFG = aiConfig(loadSettings(DATA), process.env);
const USE_CLAUDE = CFG.provider === 'claude';
if (USE_CLAUDE) {
  let claude = '';
  if (IS_WIN) claude = findClaude();
  else {
    try { claude = execFileSync('/bin/sh', ['-c', 'command -v claude'], { encoding: 'utf8' }).trim(); } catch { /* 没有 */ }
  }
  if (!claude) {
    console.error('找不到 Claude Code（claude 命令）。先装好它并登录，再运行一次；或者在数据目录的 settings.json 里把 AI 换成 DeepSeek 等接口（见 README）。');
    process.exit(1);
  }
  try {
    const st = IS_WIN
      ? (() => { const r = claudeSync(['auth', 'status'], { claudePath: claude, stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }); return r && r.status === 0 ? JSON.parse(r.stdout) : null; })()
      : JSON.parse(execFileSync(claude, ['auth', 'status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }));
    if (st && st.loggedIn === false) notes.push('Claude Code 还没登录：在终端运行 claude，照提示登录一次，再回来用。');
  } catch { /* 老版本没有这条命令，不管它 */ }
} else if (CFG.error) {
  notes.push(CFG.error);
}

// 2. 图标
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(APP_DIR, { recursive: true });
execFileSync(process.execPath, [path.join(HERE, IS_WIN ? 'win' : 'mac', 'make-app.mjs'), APP_DIR], { stdio: 'inherit' });

// 3. 桌面快捷方式：那里已经有别的同名东西就不动
if (IS_WIN) {
  const vbs = path.join(APP, NAME + '.vbs');
  const icon = path.join(APP, 'icon.ico');
  const target = { target: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe'), args: `"${vbs}"`, workdir: HERE, icon, desc: NAME };
  const desktopLink = path.join(DESKTOP, NAME + '.lnk');
  if (putShortcut(desktopLink, target, '桌面')) {
    const startMenu = process.env.VIBE_LEARNING_STARTMENU !== undefined ? process.env.VIBE_LEARNING_STARTMENU : winFolder('Programs');
    if (startMenu) putShortcut(path.join(startMenu, NAME + '.lnk'), target, '开始菜单');
  }
} else {
  const link = path.join(DESKTOP, NAME);
  try {
    let st = null;
    try { st = fs.lstatSync(link); } catch { /* 没有 */ }
    if (st && st.isSymbolicLink()) fs.unlinkSync(link);
    if (!st || st.isSymbolicLink()) {
      fs.symlinkSync(APP, link);
      console.log(`桌面上放了快捷方式：${link}`);
    } else console.log(`桌面上已经有一个「${NAME}」，没有动它。`);
  } catch {
    notes.push(`桌面上的快捷方式没放上（没有权限）。可以在「应用程序」里找到 ${NAME}，把它拖到桌面或程序坞。`);
  }
}

// 4. 打开：图标会把服务开起来（代码更新过就重启），再打开浏览器
let up = false;
if (!process.env.VIBE_LEARNING_NO_OPEN) {
  try {
    if (IS_WIN) execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe'), [path.join(APP, NAME + '.vbs')], { stdio: 'ignore', windowsHide: true, timeout: 15000 });
    else execFileSync('/usr/bin/open', [APP]);
    for (let i = 0; i < 60 && !up; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try { up = (await (await fetch(`http://127.0.0.1:${PORT}/__vl`, { signal: AbortSignal.timeout(500) })).json()).app === 'vibe-learning'; } catch { /* 还没起来 */ }
    }
  } catch { /* 下面说 */ }
  if (!up) notes.push(`首页没能自动打开。点一下「${NAME}」图标试试；还不行，看日志 ${path.join(DATA, 'server.log')}。`);
}

// 5. 用法
const where = IS_WIN
  ? `  · 点桌面上的「${NAME}」（开始菜单里也有）
  · 或者在终端里运行 node "${path.join(HERE, 'serve.mjs')}"，或在 Claude Code 里打 /vibe-learning`
  : `  · 点桌面上的「${NAME}」（「应用程序」里也有，可以拖到程序坞）
  · 或者在 Claude Code 里打 /vibe-learning`;
console.log(`
✓ Vibe Learning 装好了。${up ? '浏览器里已经打开了首页。' : ''}

以后怎么打开
${where}

怎么用
  1. 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。输入框旁边的麦克风按钮可以语音输入。
  2. 哪一段没看懂，用鼠标选中它，点「问 AI」，问答会挂在旁边。
  3. 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍，AI 会把你讲的画出来，帮你改对。

要知道的
  · 现在用的 AI：${CFG.label}。
  ${USE_CLAUDE ? '· 用的是你自己 Claude Code 的额度。每个回答都用 Opus 认真想，比平时聊天花得多。' : '· 每次回答花的是你在 settings.json 里配的接口的额度，按量计费。'}
  · 学习记录只存在这台电脑上（${DATA.replace(os.homedir(), '~')}）。
  · AI 只读得到每个学习项目自己的文件夹。${USE_CLAUDE ? '想让它讲你电脑上的代码、软件，在 Claude Code 里说「让 Vibe Learning 能读我电脑上的文件」。' : '想让它读整台电脑，在 settings.json 里打开 readAnywhere。'}
  · 更新：在 Claude Code 里说「更新 Vibe Learning」${IS_WIN ? '，或者再运行一次 install.ps1' : ''}。
${notes.length ? '\n还要注意\n' + notes.map((n) => '  · ' + n).join('\n') + '\n' : ''}`);

function writable(dir) {
  try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch { return false; }
}

// Windows：在指定文件夹放一个 .lnk 快捷方式，返回有没有处理（同名的是文件夹就不动）
function putShortcut(link, opts, label) {
  try {
    let st = null;
    try { st = fs.lstatSync(link); } catch { /* 没有 */ }
    if (st && st.isDirectory()) { console.log(`${label}上已经有一个「${NAME}」文件夹，没有动它。`); return false; }
    fs.mkdirSync(path.dirname(link), { recursive: true });
    makeShortcut(link, opts);
    console.log(`${label}上放了快捷方式：${link}`);
    return true;
  } catch (e) {
    notes.push(`${label}上的快捷方式没放上（${String(e.message || e).split('\n')[0]}）。可以在程序里运行 node "${path.join(HERE, 'serve.mjs')}" 打开。`);
    return false;
  }
}

// 用 Windows 自带的 WScript.Shell 建 .lnk；脚本用 -EncodedCommand 交给 PowerShell，免得中文路径和引号出问题
function makeShortcut(lnk, { target, args = '', workdir = '', icon = '', desc = '' }) {
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const lines = [
    '$ErrorActionPreference = "Stop"',
    '$ws = New-Object -ComObject WScript.Shell',
    `$s = $ws.CreateShortcut(${q(lnk)})`,
    `$s.TargetPath = ${q(target)}`,
    args ? `$s.Arguments = ${q(args)}` : '',
    workdir ? `$s.WorkingDirectory = ${q(workdir)}` : '',
    icon ? `$s.IconLocation = ${q(icon + ',0')}` : '',
    `$s.Description = ${q(desc)}`,
    '$s.Save()',
  ].filter(Boolean);
  ps(lines.join('\n'));
}

// Windows 的特殊文件夹（桌面、开始菜单里的「程序」）可能被挪到别处，问系统要准的
function winFolder(name) {
  try {
    return ps(`[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)\n[Environment]::GetFolderPath('${name}')`).trim();
  } catch {
    return name === 'Desktop' ? path.join(os.homedir(), 'Desktop') : path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs');
  }
}

function ps(script) {
  const enc = Buffer.from(script, 'utf16le').toString('base64');
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 30000 });
}
