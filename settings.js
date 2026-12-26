// 页面上的「设置」：改 AI（Claude Code / DeepSeek / OpenAI 兼容接口）和语音转写，保存到数据目录的 settings.json。
// 首页和学习页共用；由 serve.mjs、render.mjs 原样嵌进页面。改了它，开着的页面会自动刷新。
// 保存后服务每次请求都现读 settings.json，下一次提问就用新的；语音按钮由 VLVoice.configure 当场切换，不用刷新页面。
(function () {
  'use strict';
  if (window.VLSettings) return;
  var btn = document.getElementById('btn-settings');
  if (!btn) return;
  var $ = function (id) { return document.getElementById(id); };
  var FIELD_LABEL = {
    provider: 'AI 服务', model: '模型', baseUrl: '接口地址', apiKey: 'API Key', effort: '思考力度', maxTokens: '一次回答最多写多少字',
    'stt.baseUrl': '语音转写地址', 'stt.model': '语音转写模型', 'stt.apiKey': '语音转写 Key', 'stt.language': '语音转写语言',
  };
  var CSS = '.vls-back{position:fixed;inset:0;z-index:80;background:rgba(16,22,30,.45);display:flex;align-items:center;justify-content:center;padding:20px}' +
    '.vls-box{background:var(--sheet);color:var(--ink);border-radius:12px;box-shadow:var(--shadow);width:min(560px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden}' +
    '.vls-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--rule)}' +
    '.vls-head b{font-size:15px}' +
    '.vls-close{border:1px solid var(--rule);background:var(--sheet);color:var(--ink);padding:4px 10px;border-radius:8px;font:inherit;font-size:12.5px;line-height:1.35;cursor:pointer}' +
    '.vls-close:hover{border-color:var(--ink-3)}' +
    '.vls-form{display:flex;flex-direction:column;min-height:0;min-width:0}' +
    '.vls-body{padding:12px 20px 10px;overflow:auto;min-height:0}' +
    '.vls-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:10px;align-items:center;margin:8px 0;font-size:14px}' +
    '.vls-row>span{color:var(--ink-2)}' +
    '.vls-row input,.vls-row select{width:100%;min-width:0;font:inherit;font-size:14px;padding:6px 9px;border:1px solid var(--rule);border-radius:8px;background:var(--paper);color:var(--ink)}' +
    '.vls-row input:focus,.vls-row select:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 14%,transparent)}' +
    '.vls-check{display:flex;align-items:flex-start;gap:8px;margin:10px 0;font-size:14px;line-height:1.5;cursor:pointer}' +
    '.vls-check input{flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:var(--accent)}' +
    '.vls-sep{height:1px;background:var(--rule);margin:14px 0 10px}' +
    '.vls-note{margin:0 0 10px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--marker) 30%,var(--sheet));font-size:13px;line-height:1.55;color:var(--ink-2)}' +
    '.vls-msg{margin:12px 0 2px;font-size:13.5px;line-height:1.55;color:var(--ink-2)}' +
    '.vls-msg.ok{color:var(--ok)}' +
    '.vls-msg.err{color:var(--r-contrast)}' +
    '.vls-foot{display:flex;justify-content:flex-end;gap:8px;padding:10px 16px;border-top:1px solid var(--rule)}' +
    '.vls-btn{border:1px solid var(--rule);background:var(--sheet);color:var(--ink);padding:6px 14px;border-radius:8px;font:inherit;font-size:13.5px;line-height:1.35;cursor:pointer}' +
    '.vls-btn:hover{border-color:var(--ink-3)}' +
    '.vls-btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}' +
    '.vls-btn.primary:hover{filter:brightness(.95)}' +
    '.vls-btn:disabled{opacity:.5;cursor:default}' +
    '.vls-back[hidden],.vls-row[hidden],.vls-check[hidden],.vls-note[hidden],.vls-msg[hidden],#vls-stt-fields[hidden]{display:none!important}' +
    '@media (max-width:520px){.vls-back{padding:12px}.vls-body{padding:10px 14px 8px}.vls-row{grid-template-columns:minmax(0,1fr);gap:3px}.vls-foot{padding:10px 14px}}';
  var modal = null, state = null, busy = false, reqId = 0, styled = false;

  function injectStyle() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.id = 'vls-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function build() {
    if (modal) return;
    injectStyle();
    var box = document.createElement('div');
    box.className = 'vls-back';
    box.id = 'vls-modal';
    box.hidden = true;
    box.innerHTML =
      '<div class="vls-box" role="dialog" aria-modal="true" aria-labelledby="vls-title">' +
        '<div class="vls-head"><b id="vls-title">设置</b><button type="button" class="vls-close" id="vls-close">关闭</button></div>' +
        '<form class="vls-form" id="vls-form" autocomplete="off" novalidate>' +
          '<div class="vls-body">' +
            '<p class="vls-note" id="vls-overrides" hidden></p>' +
            '<label class="vls-row"><span>AI 服务</span><select id="vls-provider">' +
              '<option value="claude">Claude Code（默认）</option><option value="deepseek">DeepSeek</option><option value="openai">别的 OpenAI 兼容接口</option>' +
            '</select></label>' +
            '<label class="vls-row" id="vls-model-row"><span>模型</span><input id="vls-model" type="text" spellcheck="false"></label>' +
            '<label class="vls-row" id="vls-base-row"><span>接口地址</span><input id="vls-base" type="text" spellcheck="false"></label>' +
            '<label class="vls-row" id="vls-key-row"><span>API Key</span><input id="vls-key" type="password" spellcheck="false" autocomplete="new-password"></label>' +
            '<label class="vls-row" id="vls-effort-row"><span>思考力度</span><select id="vls-effort"><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></select></label>' +
            '<label class="vls-row" id="vls-max-row"><span>一次最多写多少字</span><input id="vls-max" type="number" min="256" max="65536" step="1" inputmode="numeric"></label>' +
            '<label class="vls-check"><input id="vls-read" type="checkbox"><span>允许 AI 读这台电脑上的所有文件</span></label>' +
            '<div class="vls-sep"></div>' +
            '<label class="vls-check"><input id="vls-stt-on" type="checkbox"><span>语音输入改用转写接口（不用浏览器自带的语音识别）</span></label>' +
            '<div id="vls-stt-fields">' +
              '<label class="vls-row"><span>转写接口地址</span><input id="vls-stt-base" type="text" spellcheck="false"></label>' +
              '<label class="vls-row"><span>转写 API Key</span><input id="vls-stt-key" type="password" spellcheck="false" autocomplete="new-password"></label>' +
              '<label class="vls-row"><span>转写模型</span><input id="vls-stt-model" type="text" spellcheck="false"></label>' +
              '<label class="vls-row"><span>转写语言</span><input id="vls-stt-lang" type="text" spellcheck="false"></label>' +
            '</div>' +
            '<p class="vls-msg" id="vls-msg" role="status" hidden></p>' +
          '</div>' +
          '<div class="vls-foot"><button type="button" class="vls-btn" id="vls-cancel">取消</button><button type="submit" class="vls-btn primary" id="vls-save">保存</button></div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(box);
    modal = box;
    $('vls-close').addEventListener('click', close);
    $('vls-cancel').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && !modal.hidden) close(); });
    $('vls-provider').addEventListener('change', syncFields);
    $('vls-stt-on').addEventListener('change', syncFields);
    $('vls-form').addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  }

  function show(el, on) { el.hidden = !on; }

  // 按选的 AI 服务、语音转写开没开，显示该填的项和输入框里的提示
  function syncFields() {
    if (!modal) return;
    var d = (state && state.defaults) || {};
    var models = d.model || {}, bases = d.baseUrl || {};
    var prov = $('vls-provider').value;
    var isClaude = prov === 'claude';
    show($('vls-base-row'), !isClaude);
    show($('vls-key-row'), !isClaude);
    show($('vls-effort-row'), isClaude);
    show($('vls-max-row'), !isClaude);
    $('vls-model').placeholder = isClaude ? (models.claude || 'opus') : prov === 'deepseek' ? (models.deepseek || 'deepseek-chat') : '必填，比如 gpt-4o-mini';
    $('vls-base').placeholder = prov === 'deepseek' ? (bases.deepseek || 'https://api.deepseek.com') : (bases.openai || 'https://api.openai.com/v1');
    $('vls-key').placeholder = 'sk-…（本机地址可以不填）';
    $('vls-max').placeholder = String(d.maxTokens || 8192);
    $('vls-stt-fields').hidden = !$('vls-stt-on').checked;
    $('vls-stt-base').placeholder = bases.openai || 'https://api.openai.com/v1';
    $('vls-stt-key').placeholder = '本机地址可以不填';
    $('vls-stt-model').placeholder = 'whisper-1';
    $('vls-stt-lang').placeholder = 'zh';
  }

  function fill(j) {
    var s = (j && j.settings) || {};
    var prov = String(s.provider || 'claude').toLowerCase();
    $('vls-provider').value = ['claude', 'deepseek', 'openai'].indexOf(prov) >= 0 ? prov : 'claude';
    $('vls-model').value = s.model || '';
    $('vls-base').value = s.baseUrl || '';
    $('vls-key').value = s.apiKey || '';
    $('vls-effort').value = ['low', 'medium', 'high'].indexOf(s.effort) >= 0 ? s.effort : 'high';
    $('vls-max').value = s.maxTokens ? String(s.maxTokens) : '';
    $('vls-read').checked = s.readAnywhere === true;
    var stt = s.stt && typeof s.stt === 'object' ? s.stt : null;
    $('vls-stt-on').checked = !!stt;
    $('vls-stt-base').value = (stt && stt.baseUrl) || '';
    $('vls-stt-key').value = (stt && stt.apiKey) || '';
    $('vls-stt-model').value = (stt && stt.model) || '';
    $('vls-stt-lang').value = (stt && stt.language) || '';
    syncFields();
    renderOverrides((j && j.overrides) || []);
  }

  function renderOverrides(list) {
    var box = $('vls-overrides');
    var parts = [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var key = it.field + ':' + it.env;
      if (seen[key]) continue;
      seen[key] = true;
      parts.push((FIELD_LABEL[it.field] || it.field) + '（' + it.env + '）');
    }
    box.textContent = parts.length ? '这些项正被环境变量盖住，界面上改了也要等环境变量去掉、重启服务后才生效：' + parts.join('、') + '。' : '';
    box.hidden = !parts.length;
  }

  function setMsg(text, kind) {
    var el = $('vls-msg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'vls-msg' + (kind ? ' ' + kind : '');
    el.hidden = !text;
  }

  function setBusy(b) { busy = b; var s = $('vls-save'); if (s) s.disabled = b; }

  function collect() {
    var maxRaw = $('vls-max').value.trim();
    var out = {
      provider: $('vls-provider').value,
      model: $('vls-model').value.trim(),
      baseUrl: $('vls-base').value.trim(),
      apiKey: $('vls-key').value.trim(),
      effort: $('vls-effort').value,
      maxTokens: maxRaw === '' ? null : Number(maxRaw),
      readAnywhere: $('vls-read').checked,
      stt: null,
    };
    if ($('vls-stt-on').checked) {
      out.stt = {
        baseUrl: $('vls-stt-base').value.trim(),
        apiKey: $('vls-stt-key').value.trim(),
        model: $('vls-stt-model').value.trim(),
        language: $('vls-stt-lang').value.trim(),
      };
    }
    return out;
  }

  async function open() {
    build();
    modal.hidden = false;
    state = null;
    setMsg('');
    setBusy(true);
    var id = ++reqId;
    try {
      var r = await fetch('/api/settings', { cache: 'no-store' });
      var j = await r.json().catch(function () { return null; });
      if (id !== reqId) return;
      if (!r.ok || !j || !j.settings) throw new Error('bad');
      state = j;
      fill(j);
      setBusy(false);
    } catch (e) {
      if (id !== reqId) return;
      setBusy(false);
      setMsg('连不上本机服务，读不了设置。点一下 Vibe Learning 图标打开服务后再试。', 'err');
    }
  }

  async function submit() {
    if (busy || !modal || modal.hidden) return;
    var body = collect();
    var id = ++reqId;
    var beforeVoice = !!(state && state.voice && state.voice.server);
    setBusy(true);
    setMsg('正在保存…', '');
    try {
      var r = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      var j = await r.json().catch(function () { return {}; });
      if (id !== reqId) return;
      if (!r.ok) {
        setBusy(false);
        setMsg((j && j.message) || '没保存成功，再试一次。', 'err');
        return;
      }
      state = j;
      fill(j);
      var voiceNow = !!(j.voice && j.voice.server);
      if (window.VLVoice && window.VLVoice.configure) window.VLVoice.configure({ server: voiceNow });
      setBusy(false);
      var msg = '已保存。' + (j.ai && j.ai.label ? '现在用的是 ' + j.ai.label + '。' : '') + '下一次提问就用新设置';
      if (voiceNow !== beforeVoice) msg += voiceNow ? '；语音输入改用转写接口了。' : '；语音输入改回浏览器自带的识别了。';
      else msg += '。';
      setMsg(msg, 'ok');
    } catch (e) {
      if (id !== reqId) return;
      setBusy(false);
      setMsg('连不上本机服务，没保存。点一下 Vibe Learning 图标打开服务后再试。', 'err');
    }
  }

  function close() {
    reqId++;
    if (modal) modal.hidden = true;
    if (busy) setBusy(false);
  }

  btn.addEventListener('click', open);
  window.VLSettings = { open: open, close: close };
})();
