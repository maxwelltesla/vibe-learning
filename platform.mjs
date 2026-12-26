// 跨平台的小工具：找 claude 命令、起 claude 子进程、开浏览器、关进程树、找 Chrome/Edge。
// Mac 上保持原来的做法；Windows 上要绕开 npm 的 claude.cmd 壳、用 start 开浏览器、用 taskkill 关进程树。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFile } from 'node:child_process';

export const IS_WIN = process.platform === 'win32';
export const IS_MAC = process.platform === 'darwin';

// 在 PATH 里找一个可执行文件，返回绝对路径；Windows 按 PATHEXT 补扩展名，并多看几个 npm / 原生安装的常见位置
function which(name) {
  const dirs = [];
  for (const d of String(process.env.PATH || '').split(path.delimiter)) {
    if (d && !dirs.includes(d)) dirs.push(d);
  }
  if (IS_WIN) {
    const home = os.homedir();
    const extra = [
      path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm'),
      path.join(home, '.local', 'bin'),
      path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Programs', 'claude'),
    ];
    for (const d of extra) if (!dirs.includes(d)) dirs.push(d);
    const exts = String(process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
    for (const d of dirs) {
      for (const ext of exts) {
        const f = path.join(d, name + ext.toLowerCase());
        try { if (fs.statSync(f).isFile()) return f; } catch { /* 没有 */ }
      }
    }
    return '';
  }
  for (const d of dirs) {
    const f = path.join(d, name);
    try {
      if (fs.statSync(f).isFile()) { fs.accessSync(f, fs.constants.X_OK); return f; }
    } catch { /* 没有 */ }
  }
  return '';
}

// npm 装的 claude.cmd 只是个壳，里面调的是包里的 claude.exe；找到真 exe 就直接起它，省得经过 cmd.exe
function realClaude(cmdPath) {
  if (IS_WIN && /\.(cmd|bat)$/i.test(cmdPath)) {
    const f = path.join(path.dirname(cmdPath), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    try { if (fs.statSync(f).isFile()) return f; } catch { /* 没有了 */ }
  }
  return cmdPath;
}

// 找 Claude Code 的命令行程序；环境变量 VIBE_LEARNING_CLAUDE 可以指定。找不到返回空字符串
export function findClaude() {
  const explicit = process.env.VIBE_LEARNING_CLAUDE;
  if (explicit && fs.existsSync(explicit)) return realClaude(explicit);
  const hit = which('claude');
  return hit ? realClaude(hit) : '';
}

// Windows 上 .cmd/.bat 不能直接 spawn，要交给 cmd.exe；把每个参数用双引号包起来，去掉换行和 cmd 会解释的字符风险
function quoteCmd(s) {
  let t = String(s).replace(/\r?\n/g, ' ');
  t = t.replace(/"/g, '""');
  return '"' + t + '"';
}

// 返回怎么起 claude：{ file, args, verbatim }；cmdPath 没给就自己找，找不到返回 null
export function claudeLaunch(args, cmdPath) {
  const c = cmdPath === undefined ? findClaude() : cmdPath;
  if (!c) return null;
  if (IS_WIN && /\.(cmd|bat)$/i.test(c)) {
    return {
      file: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', '"' + [c, ...args].map(quoteCmd).join(' ') + '"'],
      verbatim: true,
    };
  }
  return { file: c, args, verbatim: false };
}

export function spawnClaude(args, opts = {}) {
  const { claudePath, ...rest } = opts;
  const l = claudeLaunch(args, claudePath);
  if (!l) return null;
  return spawn(l.file, l.args, { ...rest, ...(l.verbatim ? { windowsVerbatimArguments: true } : {}) });
}

export function claudeSync(args, opts = {}) {
  const { claudePath, ...rest } = opts;
  const l = claudeLaunch(args, claudePath);
  if (!l) return null;
  return spawnSync(l.file, l.args, { encoding: 'utf8', ...rest, ...(l.verbatim ? { windowsVerbatimArguments: true } : {}) });
}

// 关掉一个进程；Windows 上连同它的子进程一起关（claude 可能挂在 cmd 或 node 下面）
export function killTree(pid) {
  if (!pid) return;
  if (IS_WIN) {
    try { spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* 已经退出 */ }
  } else {
    try { process.kill(pid, 'SIGTERM'); } catch { /* 已经退出 */ }
  }
}

// 用默认浏览器打开网址
export function openBrowser(url) {
  try {
    if (IS_WIN) {
      execFile(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'start', '', url], { windowsHide: true }, () => {});
    } else if (IS_MAC) {
      execFile('open', [url], () => {});
    } else {
      execFile('xdg-open', [url], () => {});
    }
  } catch { /* 打不开就算了，网址会打印出来 */ }
}

// 找本机的 Chrome 或 Edge（无头跑检查、截图用）；环境变量 CHROME 可以指定
export function findChrome() {
  const env = process.env.CHROME;
  if (env) { try { if (fs.existsSync(env)) return env; } catch { /* 没有 */ } }
  let list;
  if (IS_WIN) {
    const bases = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    list = [
      ...bases.map((d) => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')),
      ...bases.map((d) => path.join(d, 'Chromium', 'Application', 'chrome.exe')),
      ...bases.map((d) => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')),
    ];
  } else if (IS_MAC) {
    list = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];
  } else {
    list = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  }
  for (const p of list) {
    try { if (fs.existsSync(p)) return p; } catch { /* 没有 */ }
  }
  return '';
}
