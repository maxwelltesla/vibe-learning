// 页面上的 AI 和语音转写的配置。默认用本机的 Claude Code；在 settings.json 里把 provider 改成
// deepseek 或 openai，就走 OpenAI 兼容的聊天接口（DeepSeek 官方接口、通义、Kimi、Ollama 等都认）。
// 这里还带着一个小的工具循环：读文件、搜文件、上网查、往 files/ 里写，权限和 Claude Code 那一路一样。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// ---------- 配置 ----------
const DEFAULT_MODEL = { claude: 'opus', deepseek: 'deepseek-chat', openai: '' };
const DEFAULT_BASE = { deepseek: 'https://api.deepseek.com', openai: 'https://api.openai.com/v1' };
// 页面上的「设置」用这些当输入框里的提示，和这里读的默认值保持一致
export const AI_DEFAULTS = { model: { ...DEFAULT_MODEL }, baseUrl: { ...DEFAULT_BASE }, effort: 'high', maxTokens: 8192 };

export function loadSettings(root, env = process.env) {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(root, 'settings.json'), 'utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

// 哪些设置项正被环境变量盖住（只报变量名，不报值）。页面上的「设置」拿它提示用户
export function settingOverrides(settings = {}, env = process.env) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const set = (v) => (typeof v === 'string' ? v.trim() !== '' : v != null && v !== false && v !== '');
  const out = [];
  const known = [
    ['provider', 'VIBE_LEARNING_PROVIDER'],
    ['model', 'VIBE_LEARNING_MODEL'],
    ['baseUrl', 'VIBE_LEARNING_BASE_URL'],
    ['apiKey', 'VIBE_LEARNING_API_KEY'],
    ['effort', 'VIBE_LEARNING_EFFORT'],
    ['maxTokens', 'VIBE_LEARNING_MAX_TOKENS'],
    ['stt.baseUrl', 'VIBE_LEARNING_STT_BASE_URL'],
    ['stt.model', 'VIBE_LEARNING_STT_MODEL'],
    ['stt.apiKey', 'VIBE_LEARNING_STT_API_KEY'],
    ['stt.language', 'VIBE_LEARNING_STT_LANGUAGE'],
  ];
  for (const [field, name] of known) if (set(env[name])) out.push({ field, env: name });
  const provider = String(env.VIBE_LEARNING_PROVIDER || s.provider || 'claude').trim().toLowerCase();
  const extra = provider === 'deepseek' ? ['DEEPSEEK_API_KEY'] : provider === 'openai' ? ['OPENAI_API_KEY'] : [];
  for (const name of extra) if (set(env[name]) && !out.some((x) => x.env === name)) out.push({ field: 'apiKey', env: name });
  return out;
}

// 读 settings.json 和环境变量，得到这次用哪个 AI。出错时带 error，页面会提示怎么改
export function aiConfig(settings = {}, env = process.env) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const provider = String(env.VIBE_LEARNING_PROVIDER || s.provider || 'claude').trim().toLowerCase();
  if (!['claude', 'deepseek', 'openai'].includes(provider)) {
    return { provider, error: `不认识的 AI 服务「${provider}」。点右上角「设置」选 claude、deepseek 或 openai。` };
  }
  const model = String(env.VIBE_LEARNING_MODEL || s.model || DEFAULT_MODEL[provider]).trim();
  const effort = String(env.VIBE_LEARNING_EFFORT || s.effort || 'high').trim();
  const baseUrl = String(env.VIBE_LEARNING_BASE_URL || s.baseUrl || DEFAULT_BASE[provider] || '').trim().replace(/\/+$/, '');
  const envKey = provider === 'deepseek' ? env.DEEPSEEK_API_KEY : provider === 'openai' ? (env.OPENAI_API_KEY || env.VIBE_LEARNING_API_KEY) : '';
  const apiKey = String(env.VIBE_LEARNING_API_KEY || envKey || s.apiKey || '').trim();
  const maxTokens = Math.min(65536, Math.max(256, Number(env.VIBE_LEARNING_MAX_TOKENS || s.maxTokens) || 8192));
  const label = provider === 'claude' ? `Claude Code（${model || 'opus'}）`
    : provider === 'deepseek' ? `DeepSeek（${model || 'deepseek-chat'}）`
    : `OpenAI 兼容接口（${model || '未填模型'}）`;
  const cfg = { provider, model, effort, baseUrl, apiKey, maxTokens, label };
  if (provider === 'claude') return cfg;
  if (!model) return { ...cfg, error: '没填模型名（比如 deepseek-chat、gpt-4o-mini）。点右上角「设置」填上，再问一次。' };
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) return { ...cfg, error: '接口地址不对，要写 http:// 或 https:// 开头的地址。点右上角「设置」改一下。' };
  if (!apiKey) {
    // 本机跑的模型（Ollama 等）不用 Key；其他接口必须填
    let local = false;
    try { local = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(new URL(baseUrl).hostname); } catch { /* 上面已经查过格式 */ }
    if (!local) {
      const envName = provider === 'deepseek' ? 'DEEPSEEK_API_KEY' : 'OPENAI_API_KEY';
      return { ...cfg, error: `还没填 API Key。点右上角「设置」填上（或者设环境变量 ${envName}），再问一次。` };
    }
  }
  return cfg;
}

// 语音转写（OpenAI 兼容的 /audio/transcriptions 接口）。没配置就返回 null，页面改用浏览器自带的语音识别
export function sttConfig(settings = {}, env = process.env) {
  const s = settings && typeof settings === 'object' && settings.stt && typeof settings.stt === 'object' ? settings.stt : null;
  if (!s) return null;
  const baseUrl = String(env.VIBE_LEARNING_STT_BASE_URL || s.baseUrl || '').trim().replace(/\/+$/, '');
  const model = String(env.VIBE_LEARNING_STT_MODEL || s.model || 'whisper-1').trim();
  const apiKey = String(env.VIBE_LEARNING_STT_API_KEY || s.apiKey || '').trim();
  const language = String(env.VIBE_LEARNING_STT_LANGUAGE || s.language || 'zh').trim();
  if (!baseUrl || !model) return null;
  let local = false;
  try { local = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(new URL(baseUrl).hostname); } catch { return null; }
  if (!apiKey && !local) return null;
  const endpoint = /\/audio\/transcriptions$/.test(baseUrl) ? baseUrl : baseUrl + '/audio/transcriptions';
  return { baseUrl, endpoint, apiKey, model, language };
}

// ---------- 工具状态文字（Claude Code 和原生接口共用） ----------
export function toolStatus(name, input) {
  const i = input ?? {};
  const base = (f) => String(f ?? '').split(/[\\/]/).filter(Boolean).pop() ?? '';
  const cut = (v) => { const t = String(v ?? ''); return t.length > 40 ? t.slice(0, 40) + '…' : t; };
  if (name === 'Read') return '在读 ' + base(i.file_path);
  if (name === 'Grep') return '在搜「' + cut(i.pattern) + '」';
  if (name === 'Glob') return '在找文件 ' + cut(i.pattern);
  if (name === 'WebSearch') return '在网上搜「' + cut(i.query) + '」';
  if (name === 'WebFetch') { try { return '在看网页 ' + new URL(i.url).host; } catch { return '在看网页'; } }
  if (name === 'Write' || name === 'Edit') return '在存 ' + base(i.file_path);
  return '在查资料';
}

// ---------- 工具：和 Claude Code 那一路保持一样的权限 ----------
const TOOL_DEFS = {
  Read: {
    description: '读电脑上的一个文本文件，返回带行号的内容。file_path 可以写相对路径（相对当前学习项目文件夹）或绝对路径。',
    parameters: { type: 'object', properties: { file_path: { type: 'string' }, offset: { type: 'integer', description: '从第几行开始读（1 起）' }, limit: { type: 'integer', description: '最多读多少行，默认 2000' } }, required: ['file_path'] },
  },
  Grep: {
    description: '在文件或文件夹里按正则表达式搜文字，返回命中的文件和行。',
    parameters: { type: 'object', properties: { pattern: { type: 'string' }, path: { type: 'string', description: '搜哪个文件或文件夹，默认当前学习项目' }, glob: { type: 'string', description: '只看文件名匹配这个通配符的文件，比如 *.md' } }, required: ['pattern'] },
  },
  Glob: {
    description: '按通配符找文件，返回匹配的文件路径。',
    parameters: { type: 'object', properties: { pattern: { type: 'string', description: '比如 **/*.md' }, path: { type: 'string', description: '从哪个文件夹开始找，默认当前学习项目' } }, required: ['pattern'] },
  },
  WebSearch: {
    description: '上网搜资料，返回几条结果的标题、网址和摘要。',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  WebFetch: {
    description: '打开一个网址，返回网页里的正文文字。',
    parameters: { type: 'object', properties: { url: { type: 'string' }, prompt: { type: 'string', description: '想从网页里找什么（可选）' } }, required: ['url'] },
  },
  Write: {
    description: '新建或覆盖一个文件。只能写到当前学习项目的 files/ 文件夹里，用相对路径如 files/速查.md。',
    parameters: { type: 'object', properties: { file_path: { type: 'string' }, content: { type: 'string' } }, required: ['file_path', 'content'] },
  },
  Edit: {
    description: '改当前学习项目 files/ 里的文件：把 old_string 换成 new_string。old_string 必须在文件里只出现一次（除非 replace_all 为 true）。',
    parameters: { type: 'object', properties: { file_path: { type: 'string' }, old_string: { type: 'string' }, new_string: { type: 'string' }, replace_all: { type: 'boolean' } }, required: ['file_path', 'old_string', 'new_string'] },
  },
};
const TOOL_SETS = {
  learn: ['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch', 'Write', 'Edit'],
  research: ['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch'],
  none: [],
};

function expandHome(p) {
  const s = String(p ?? '').trim();
  if (s === '~') return os.homedir();
  if (s.startsWith('~/') || s.startsWith('~\\')) return path.join(os.homedir(), s.slice(2));
  return s;
}
function within(base, p) {
  const rel = path.relative(base, p);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}
function readablePath(p, ctx) {
  const s = expandHome(p);
  if (!s) throw new Error('缺少 file_path');
  const abs = path.resolve(ctx.cwd, s);
  if (!ctx.readAnywhere && !ctx.roots.some((r) => within(r, abs))) throw new Error('这个路径不在能读的范围里：只能读当前学习项目和材料里列出的文件夹');
  return abs;
}
function writablePath(p, ctx) {
  const s = expandHome(p);
  if (!s) throw new Error('缺少 file_path');
  const abs = path.resolve(ctx.cwd, s);
  if (!within(ctx.filesRoot, abs) || abs === ctx.filesRoot) throw new Error('只能往当前学习项目的 files/ 文件夹里写');
  return abs;
}
function toRel(ctx, abs) {
  return path.relative(ctx.cwd, abs).split(path.sep).join('/');
}
function isBinary(buf) {
  const n = Math.min(buf.length, 4096);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}
function globToRegExp(glob) {
  let g = String(glob || '').replace(/\\/g, '/');
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') {
        i++;
        if (g[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}

function toolRead(input, ctx) {
  const abs = readablePath(input.file_path, ctx);
  const st = fs.statSync(abs);
  if (st.isDirectory()) throw new Error('这是一个文件夹，不是文件');
  if (st.size > 8 * 1024 * 1024) throw new Error('文件太大了（超过 8 MB）');
  const buf = fs.readFileSync(abs);
  if (isBinary(buf)) throw new Error('这是二进制文件，不能当文本读');
  const lines = buf.toString('utf8').split(/\r?\n/);
  const offset = Math.max(1, Number(input.offset) || 1);
  const limit = Math.min(4000, Math.max(1, Number(input.limit) || 2000));
  const start = offset - 1;
  if (start >= lines.length) return `（文件一共 ${lines.length} 行，没有第 ${offset} 行）`;
  const slice = [];
  let size = 0;
  const end = Math.min(lines.length, start + limit);
  let last = start;
  for (let i = start; i < end; i++) {
    const row = `${String(i + 1).padStart(6, ' ')}→${lines[i]}`;
    if (size + row.length > 180000 && slice.length) break;
    slice.push(row);
    size += row.length + 1;
    last = i + 1;
  }
  return slice.join('\n') + (last < lines.length ? `\n\n（文件还有 ${lines.length - last} 行，需要的话用 offset=${last + 1} 接着读）` : '');
}

function walkFiles(root, ctx, visit) {
  const SKIP = new Set(['.git', 'node_modules', 'vendor', '__pycache__', '_deleted', 'dist', 'build', '.next']);
  const seen = { files: 0 };
  const deadline = Date.now() + 8000;
  const rec = (dir, depth) => {
    if (depth > 14 || seen.files > 6000 || Date.now() > deadline) return false;
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return true; }
    for (const e of ents) {
      if (seen.files > 6000 || Date.now() > deadline) return false;
      if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (rec(p, depth + 1) === false) return false; }
      else if (e.isFile()) {
        seen.files++;
        if (visit(p) === false) return false;
      }
    }
    return true;
  };
  return { root, seen, run: () => rec(root, 0) };
}

function toolGrep(input, ctx) {
  const pattern = String(input.pattern ?? '');
  if (!pattern) throw new Error('缺少 pattern');
  let re;
  try { re = new RegExp(pattern); } catch { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
  const base = readablePath(input.path || '.', ctx);
  const globRe = input.glob ? globToRegExp(input.glob) : null;
  const hits = [];
  const searchFile = (abs) => {
    if (hits.length >= 120) return false;
    const rel = toRel(ctx, abs) || path.basename(abs);
    if (globRe && !globRe.test(rel) && !globRe.test(path.basename(abs))) return true;
    let st;
    try { st = fs.statSync(abs); } catch { return true; }
    if (!st.isFile() || st.size > 1024 * 1024) return true;
    let buf;
    try { buf = fs.readFileSync(abs); } catch { return true; }
    if (isBinary(buf)) return true;
    const lines = buf.toString('utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (!re.test(lines[i])) continue;
      hits.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 300)}`);
      if (hits.length >= 120) break;
    }
    return hits.length < 120;
  };
  const st = fs.statSync(base);
  if (st.isDirectory()) walkFiles(base, ctx, searchFile).run();
  else searchFile(base);
  return hits.length ? hits.join('\n') : '没有找到匹配的内容。';
}

function toolGlob(input, ctx) {
  const pattern = String(input.pattern ?? '').trim();
  if (!pattern) throw new Error('缺少 pattern');
  const base = readablePath(input.path || '.', ctx);
  if (!fs.statSync(base).isDirectory()) throw new Error('path 要写文件夹');
  const re = globToRegExp(pattern);
  const hasSlash = pattern.replace(/\\/g, '/').includes('/');
  const out = [];
  walkFiles(base, ctx, (abs) => {
    const rel = toRel(ctx, abs) || path.basename(abs);
    const relBase = path.relative(base, abs).split(path.sep).join('/');
    if (re.test(rel) || re.test(relBase) || (!hasSlash && re.test(path.basename(abs)))) out.push(rel);
    return out.length < 200;
  }).run();
  out.sort();
  return out.length ? out.slice(0, 200).join('\n') : '没有找到匹配的文件。';
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 VibeLearning';
function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch { return m; } })
    .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(+n); } catch { return m; } })
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}
function stripHtml(html) {
  let s = String(html ?? '');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  s = s.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article|\/blockquote|\/pre|\/table|\/ul|\/ol)\b[^>]*>/gi, '\n');
  s = s.replace(/<li\b[^>]*>/gi, '\n- ').replace(/<[^>]+>/g, ' ');
  s = decodeEntities(s);
  return s.split(/\r?\n/).map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
}
async function fetchWithTimeout(url, opts = {}, ms = 20000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal, redirect: 'follow' }); }
  finally { clearTimeout(timer); }
}
function okUrl(u) {
  const url = new URL(String(u || ''));
  if (!/^https?:$/.test(url.protocol)) throw new Error('只支持 http:// 或 https:// 的网址');
  return url.href;
}
async function toolWebFetch(input) {
  const url = okUrl(input.url);
  let r;
  try { r = await fetchWithTimeout(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,text/plain,application/json;q=0.9,*/*;q=0.5', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7' } }, 25000); }
  catch (e) { return '抓取失败：' + (e?.name === 'AbortError' ? '超时了' : String(e?.message || e)); }
  if (!r.ok) return `抓取失败：网站回了 ${r.status}`;
  const ct = String(r.headers.get('content-type') || '').toLowerCase();
  let buf;
  try { buf = Buffer.from(await r.arrayBuffer()); } catch { return '抓取失败：读网页内容时断了'; }
  const raw = new TextDecoder('utf-8').decode(buf.subarray(0, 1500000));
  let body;
  if (/html|xml/.test(ct) || /<html|<body|<div/i.test(raw.slice(0, 2000))) {
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw) || [])[1] || '';
    body = 'Title: ' + decodeEntities(title).replace(/\s+/g, ' ').trim() + '\nURL: ' + (r.url || url) + '\n\n' + stripHtml(raw);
  } else body = raw;
  body = body.replace(/\n{3,}/g, '\n\n').trim();
  return body.length > 24000 ? body.slice(0, 24000) + '\n\n（网页太长，后面的没有显示）' : body;
}
function bingUrl(u) {
  const s = String(u || '');
  if (!s) return '';
  if (s.startsWith('//')) return 'https:' + s;
  if (s.startsWith('/')) return '';
  return s;
}
async function toolWebSearch(input) {
  const query = String(input.query ?? '').trim();
  if (!query) throw new Error('缺少 query');
  const errors = [];
  // 先试 DuckDuckGo 的网页版，不行再试 Bing
  for (const mode of ['ddg', 'bing']) {
    try {
      const url = mode === 'ddg'
        ? 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query)
        : 'https://www.bing.com/search?q=' + encodeURIComponent(query) + '&count=8&setlang=zh-Hans';
      const r = await fetchWithTimeout(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7' } }, 15000);
      if (!r.ok) { errors.push(`${mode} ${r.status}`); continue; }
      const html = await r.text();
      const out = [];
      if (mode === 'ddg') {
        const links = [...html.matchAll(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
        const snips = [...html.matchAll(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => stripHtml(m[1]));
        for (let i = 0; i < links.length && out.length < 6; i++) {
          let href = decodeEntities(links[i][1]);
          try {
            const u = new URL(href, 'https://duckduckgo.com');
            const uddg = u.searchParams.get('uddg');
            if (uddg) href = decodeURIComponent(uddg);
          } catch { /* 保持原样 */ }
          const title = stripHtml(links[i][2]).replace(/\s+/g, ' ').trim();
          if (!title || !/^https?:\/\//i.test(href)) continue;
          out.push(`${out.length + 1}. ${title}\n   ${href}${snips[i] ? '\n   ' + snips[i].slice(0, 220) : ''}`);
        }
      } else {
        const parts = html.split(/<li[^>]*class="[^"]*b_algo[^"]*"[^>]*>/i).slice(1);
        for (const part of parts) {
          if (out.length >= 6) break;
          const m = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(part);
          if (!m) continue;
          const href = decodeEntities(m[1]);
          const title = stripHtml(m[2]).replace(/\s+/g, ' ').trim();
          if (!title || !/^https?:\/\//i.test(href)) continue;
          const p = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(part);
          const snip = p ? stripHtml(p[1]).replace(/\s+/g, ' ').trim() : '';
          out.push(`${out.length + 1}. ${title}\n   ${href}${snip ? '\n   ' + snip.slice(0, 220) : ''}`);
        }
      }
      if (out.length) return out.join('\n');
      errors.push(`${mode} 没有解析到结果`);
    } catch (e) { errors.push(`${mode} ${e?.name === 'AbortError' ? '超时' : String(e?.message || e)}`); }
  }
  return '搜索失败（' + errors.join('；') + '）。可以换个说法再搜，或者直接用 WebFetch 打开你知道的网址。';
}

async function runTool(name, input, ctx) {
  try {
    if (!ctx.allowed.includes(name)) return '错误：这次没有这个工具（' + name + '）';
    const args = input && typeof input === 'object' ? input : {};
    if (name === 'Read') return toolRead(args, ctx);
    if (name === 'Grep') return toolGrep(args, ctx);
    if (name === 'Glob') return toolGlob(args, ctx);
    if (name === 'WebFetch') return await toolWebFetch(args);
    if (name === 'WebSearch') return await toolWebSearch(args);
    if (name === 'Write') {
      const abs = writablePath(args.file_path, ctx);
      const content = String(args.content ?? '');
      if (Buffer.byteLength(content) > 5 * 1024 * 1024) return '错误：文件太大了（超过 5 MB）';
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content);
      return `已写入 ${toRel(ctx, abs)}（${Buffer.byteLength(content)} 字节）`;
    }
    if (name === 'Edit') {
      const abs = writablePath(args.file_path, ctx);
      if (!fs.existsSync(abs)) return '错误：文件不存在：' + toRel(ctx, abs);
      const before = fs.readFileSync(abs, 'utf8');
      const oldS = String(args.old_string ?? '');
      const newS = String(args.new_string ?? '');
      if (!oldS) return '错误：old_string 不能为空';
      const count = before.split(oldS).length - 1;
      if (!count) return '错误：文件里找不到 old_string';
      if (count > 1 && !args.replace_all) return `错误：old_string 在文件里出现了 ${count} 次，要换更多字让它只出现一次，或者设 replace_all 为 true`;
      fs.writeFileSync(abs, args.replace_all ? before.split(oldS).join(newS) : before.replace(oldS, () => newS));
      return `已修改 ${toRel(ctx, abs)}`;
    }
    return '错误：没有这个工具：' + name;
  } catch (e) {
    return '错误：' + String(e?.message || e);
  }
}

// ---------- OpenAI 兼容的聊天接口 ----------
function chatEndpoint(baseUrl) {
  const b = String(baseUrl || '').replace(/\/+$/, '');
  if (/\/chat\/completions$/.test(b)) return b;
  return b + '/chat/completions';
}

function apiErrorCode(e) {
  const status = Number(e?.status) || 0;
  const body = String(e?.body || e?.message || '');
  if (status === 401 || status === 403) return 'session_expired';
  if (status === 429) return 'rate_limited';
  if (status === 400 || status === 413 || status === 422) {
    if (/context|too long|too many tokens|maximum|max_tokens|prompt/i.test(body)) return 'prompt_too_large';
  }
  if (/ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|fetch failed|network|socket|aborted|timeout|UND_ERR/i.test(String(e?.message || e))) return 'network';
  return 'upstream_error';
}

async function streamChat(cfg, body, onText, externalSignal) {
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) ctl.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  let r;
  try {
    r = await fetch(chatEndpoint(cfg.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(cfg.apiKey ? { Authorization: 'Bearer ' + cfg.apiKey } : {}) },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
  } catch (e) {
    if (externalSignal?.aborted) { const err = new Error('aborted'); err.name = 'AbortError'; throw err; }
    throw e;
  }
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    const e = new Error(`接口回了 ${r.status}` + (t ? '：' + t.slice(0, 300) : ''));
    e.status = r.status;
    e.body = t;
    throw e;
  }
  const ct = String(r.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    const j = await r.json();
    const ch = j.choices?.[0] || {};
    const msg = ch.message || {};
    if (typeof msg.content === 'string' && msg.content) onText(msg.content);
    return { text: typeof msg.content === 'string' ? msg.content : '', toolCalls: Array.isArray(msg.tool_calls) ? msg.tool_calls.map((c) => ({ ...c, function: { name: c.function?.name || '', arguments: c.function?.arguments || '' } })) : [], finish: ch.finish_reason || '' };
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let text = '';
  let finish = '';
  const calls = new Map();
  const handleLine = (rawLine) => {
    const line = rawLine.replace(/\r$/, '');
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let j;
    try { j = JSON.parse(data); } catch { return; }
    const ch = j.choices?.[0];
    if (!ch) return;
    const d = ch.delta || {};
    if (typeof d.content === 'string' && d.content) {
      text += d.content;
      if (!externalSignal?.aborted) onText(d.content);
    }
    if (Array.isArray(d.tool_calls)) {
      for (const tc of d.tool_calls) {
        const i = Number.isInteger(tc.index) ? tc.index : 0;
        if (!calls.has(i)) calls.set(i, { id: '', type: 'function', function: { name: '', arguments: '' } });
        const c = calls.get(i);
        if (tc.id) c.id = tc.id;
        if (tc.function) {
          if (tc.function.name) c.function.name = tc.function.name;
          if (typeof tc.function.arguments === 'string') c.function.arguments += tc.function.arguments;
        }
      }
    }
    if (ch.finish_reason) finish = ch.finish_reason;
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      handleLine(buf.slice(0, idx));
      buf = buf.slice(idx + 1);
    }
  }
  buf += dec.decode();
  if (buf.trim()) handleLine(buf);
  return { text, toolCalls: [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c).filter((c) => c.function.name), finish };
}

function joinPrompt(prompt) {
  return String(prompt ?? '');
}

// 起一个走 OpenAI 兼容接口的 AI，返回和 Claude Code 那一路一样的 { done, kill }
// opts: { cfg, prompt, cwd, tools, roots, readAnywhere, system, onDelta, onStatus }
export function startCompatibleAgent(opts) {
  const { cfg, prompt, cwd, tools, roots = [], readAnywhere = false, system = '', onDelta = () => {}, onStatus = () => {} } = opts;
  const allowed = TOOL_SETS[tools] || TOOL_SETS.none;
  const defs = allowed.map((n) => ({ type: 'function', function: { name: n, description: TOOL_DEFS[n].description, parameters: TOOL_DEFS[n].parameters } }));
  const toolCtx = { cwd, roots, readAnywhere, filesRoot: path.join(cwd, 'files'), allowed };
  const ctl = new AbortController();
  let settled = false;
  let text = '';
  let settle;
  const done = new Promise((r) => { settle = r; });
  const finish = (o) => { if (!settled) { settled = true; settle(o); } };
  const kill = () => {
    if (settled) return;
    try { ctl.abort(); } catch { /* 已经停了 */ }
    finish({ error: 'cancelled', text: '' });
  };
  (async () => {
    try {
      const sys = String(system || '').trim();
      const messages = [...(sys ? [{ role: 'system', content: sys }] : []), { role: 'user', content: joinPrompt(prompt) }];
      for (let round = 0; round < 12; round++) {
        const body = { model: cfg.model, messages, stream: true, max_tokens: cfg.maxTokens };
        if (defs.length) { body.tools = defs; body.tool_choice = 'auto'; }
        let roundText = '';
        const res = await streamChat(cfg, body, (d) => {
          if (settled) return;
          roundText += d;
          onDelta(d);
        }, ctl.signal);
        if (settled) return;
        text = res.text || roundText;
        const calls = res.toolCalls || [];
        if (!calls.length) {
          if (!text) return finish({ error: 'upstream_error', message: '接口没有返回内容', text: '' });
          return finish({ text, model: cfg.model });
        }
        const ids = calls.map((c, i) => c.id || `call_${round}_${i}`);
        messages.push({ role: 'assistant', content: roundText || null, tool_calls: calls.map((c, i) => ({ id: ids[i], type: 'function', function: { name: c.function.name, arguments: c.function.arguments || '{}' } })) });
        // 去查资料了：告诉页面在查什么；之前流出来的半截话作废
        text = '';
        for (let i = 0; i < calls.length; i++) {
          if (settled) return;
          const c = calls[i];
          let args = {};
          let badArgs = false;
          try { args = c.function.arguments ? JSON.parse(c.function.arguments) : {}; } catch { badArgs = true; }
          onStatus(toolStatus(c.function.name, badArgs ? {} : args));
          const out = badArgs ? '错误：工具参数不是合法的 JSON' : await runTool(c.function.name, args, toolCtx);
          if (settled) return;
          messages.push({ role: 'tool', tool_call_id: ids[i], content: String(out) });
        }
      }
      finish({ error: 'upstream_error', message: '查资料查了太多轮，停下来了', text: '' });
    } catch (e) {
      if (settled) return;
      if (ctl.signal.aborted || e?.name === 'AbortError') return finish({ error: 'cancelled', text: '' });
      finish({ error: apiErrorCode(e), message: String(e?.message || e).slice(0, 400), text: '' });
    }
  })();
  return { done, kill };
}
