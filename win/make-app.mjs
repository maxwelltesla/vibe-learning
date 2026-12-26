#!/usr/bin/env node
// 在 Windows 上做「Vibe Learning」启动器：一个隐藏窗口的 VBS 和图标，放在
// %LOCALAPPDATA%\Programs\Vibe Learning\（或者环境变量 VIBE_LEARNING_APP_DIR 指的文件夹）。
// 桌面和开始菜单的快捷方式由 setup.mjs 建，指向这里的 VBS。点它等于运行 node serve.mjs。
// 用法：node win/make-app.mjs [放到哪个文件夹]
// 名字不要改：改了，桌面和开始菜单上的快捷方式会失效。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.dirname(HERE);
const NAME = 'Vibe Learning';
// 做启动器时记下这些环境变量的值，以后点图标打开也生效
const ENV = ['VIBE_LEARNING_HOME', 'VIBE_LEARNING_PORT', 'VISUAL_LEARNING_HOME', 'VISUAL_LEARNING_PORT'];

if (process.platform !== 'win32') {
  console.error('win/make-app.mjs 只能在 Windows 上用。');
  process.exit(1);
}

const defaultDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs');
const dest = process.argv[2] ? path.resolve(process.argv[2]) : defaultDir;
const app = path.join(dest, NAME);
const vbs = path.join(app, NAME + '.vbs');
const ico = path.join(app, 'icon.ico');

fs.mkdirSync(app, { recursive: true });

// 图标：由 mac/icon.svg 生成的 win/icon.ico
const srcIco = path.join(HERE, 'icon.ico');
if (fs.existsSync(srcIco)) fs.copyFileSync(srcIco, ico);

// VBScript 字符串里的双引号要写成两个双引号
const q = (s) => String(s).replace(/"/g, '""');
const lines = [
  "' 由 win/make-app.mjs 生成：隐藏窗口启动 Vibe Learning 服务，再由它打开浏览器首页。",
  'Option Explicit',
  'Dim sh, env',
  'Set sh = CreateObject("WScript.Shell")',
];
const envLines = ENV.filter((k) => process.env[k]).map((k) => `env("${k}") = "${q(process.env[k])}"`);
if (envLines.length) lines.push('Set env = sh.Environment("Process")', ...envLines);
lines.push(
  `sh.CurrentDirectory = "${q(REPO)}"`,
  `sh.Run """${q(process.execPath)}"" ""${q(path.join(REPO, 'serve.mjs'))}""", 0, False`,
);
// wscript 按系统 ANSI 码页读 .vbs；带中文的路径要存成带 BOM 的 UTF-16LE 才不会乱码
fs.writeFileSync(vbs, '\ufeff' + lines.join('\r\n') + '\r\n', 'utf16le');

console.log(`做好了：${app}`);
