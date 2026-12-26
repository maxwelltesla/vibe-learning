#!/usr/bin/env node
// 用法：node win/learn.mjs "<想学的一句话>"
// 在已经开着的本机服务里开一个新项目，再用浏览器打开它、开始回答这句话。
// 用 Node 自己的 fetch 发请求，不用操心 Windows 上 PowerShell / cmd 的引号和 JSON 转义。
import { openBrowser } from '../platform.mjs';

const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const BASE = `http://127.0.0.1:${PORT}`;
const q = process.argv.slice(2).join(' ').trim();
if (!q) {
  console.error('用法：node win/learn.mjs "<想学的一句话>"');
  process.exit(1);
}

let st = null;
try {
  st = await (await fetch(BASE + '/__vl', { signal: AbortSignal.timeout(1500) })).json();
} catch { /* 服务没开 */ }
if (!st || st.app !== 'vibe-learning') {
  console.error(`本机服务还没开（${BASE} 没回应）。先运行 node serve.mjs 把它开起来，再试一次。`);
  process.exit(1);
}

const r = await fetch(BASE + '/api/new', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: BASE },
  body: JSON.stringify({ q }),
});
const j = await r.json().catch(() => ({}));
if (!r.ok || !j.slug) {
  console.error('没开成项目：' + JSON.stringify(j));
  process.exit(1);
}
const url = `${BASE}/${j.slug}/?ask=${encodeURIComponent(q)}`;
if (!process.env.VIBE_LEARNING_NO_OPEN) openBrowser(url);
console.log(url);
