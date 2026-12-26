// 输入框的语音输入（首页和学习页共用）。这个文件会原样嵌进两个页面里，改了它页面会自动刷新。
// 优先用 settings.json 里配置的 stt 接口（在浏览器里录音，发给本机服务转写）；
// 没配置就用浏览器自带的语音识别（Chrome / Edge 支持）。两个都没有时，麦克风按钮藏起来。
// 页面上「设置」保存了以后会调 VLVoice.configure({ server })，不用刷新页面就换成新的方式。
(function () {
  'use strict';
  if (window.VLVoice) return;
  var cfg = window.__VL_VOICE__ || {};
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var onHttp = location.protocol === 'http:' || location.protocol === 'https:';
  var lang = 'zh-CN', canServer = false, canSpeech = false;
  function compute() {
    lang = cfg.lang || document.documentElement.lang || 'zh-CN';
    canServer = !!(cfg.server && onHttp && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    canSpeech = !!SR && onHttp;
  }
  compute();
  var instances = [];
  var MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  var styled = false;

  function injectStyle() {
    if (styled) return;
    styled = true;
    var css = '.vl-mic{flex:none;display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--rule);border-radius:50%;padding:0;background:var(--paper);color:var(--ink-2);cursor:pointer;transition:background .15s,border-color .15s,color .15s;-webkit-tap-highlight-color:transparent}' +
      '.vl-mic:hover{border-color:color-mix(in srgb,var(--accent) 45%,var(--rule));color:var(--ink)}' +
      '.vl-mic:disabled{opacity:.45;cursor:default}' +
      '.vl-mic svg{display:block;width:17px;height:17px}' +
      '#new .vl-mic{width:38px;height:38px}' +
      '.vl-mic.on{background:var(--r-contrast);border-color:var(--r-contrast);color:#fff;animation:vlmicpulse 1.3s ease-in-out infinite}' +
      '.vl-mic.on:hover{background:var(--r-contrast);color:#fff}' +
      '.vl-mic.busy{opacity:.6;cursor:default;animation:none}' +
      '@keyframes vlmicpulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--r-contrast) 40%,transparent)}50%{box-shadow:0 0 0 5px color-mix(in srgb,var(--r-contrast) 0%,transparent)}}';
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  function attach(input, button, opts) {
    opts = opts || {};
    if (!input || !button) return null;
    var mode = '';
    var active = false, busy = false, stopped = false;
    var baseBefore = '', baseAfter = '', committed = '', sessionFinal = '', sessionInterim = '';
    var sr = null, rec = null, stream = null, chunks = [], timer = 0;

    function sayErr(msg) { if (opts.onError) opts.onError(msg); }
    function ui() {
      button.classList.toggle('on', active && !busy);
      button.classList.toggle('busy', busy);
      button.setAttribute('aria-pressed', active && !busy ? 'true' : 'false');
      var t = busy ? '正在转写…' : active ? '停止语音输入' : '语音输入';
      button.title = t;
      button.setAttribute('aria-label', t);
    }
    function write(value) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function caret() {
      var v = input.value || '';
      var s = input.selectionStart == null ? v.length : input.selectionStart;
      var e = input.selectionEnd == null ? s : input.selectionEnd;
      return [v.slice(0, s), v.slice(e), s];
    }
    function focusBack(pos) {
      try {
        input.focus({ preventScroll: true });
        if (pos != null) input.setSelectionRange(pos, pos);
      } catch (e) { /* 光标放不回去也没关系 */ }
    }
    function clearTimer() { clearTimeout(timer); timer = 0; }

    // ---------- 浏览器自带的语音识别 ----------
    function startSpeech() {
      stopped = false; committed = ''; sessionFinal = ''; sessionInterim = '';
      var c = caret();
      baseBefore = c[0]; baseAfter = c[1];
      active = true; ui();
      startSession();
    }
    function startSession() {
      var r = new SR();
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onresult = function (ev) {
        var fin = '', inter = '';
        for (var i = 0; i < ev.results.length; i++) {
          var res = ev.results[i];
          var txt = res[0] ? res[0].transcript : '';
          if (res.isFinal) fin += txt; else inter += txt;
        }
        sessionFinal = fin; sessionInterim = inter;
        write(baseBefore + committed + sessionFinal + sessionInterim + baseAfter);
      };
      r.onerror = function (ev) {
        var code = ev && ev.error;
        if (code === 'aborted') return;
        stopped = true; active = false; sr = null; ui();
        if (code === 'not-allowed' || code === 'service-not-allowed') sayErr('没有麦克风权限，或者浏览器不让用语音识别。');
        else if (code === 'no-speech') sayErr('没听到声音，再点麦克风说一次。');
        else if (code === 'audio-capture') sayErr('找不到麦克风。');
        else if (code === 'network') sayErr('浏览器的语音识别连不上服务；可以在右上角「设置」里配语音转写接口。');
        else sayErr('语音识别出错了，再试一次。');
      };
      r.onend = function () {
        if (sr !== r) return;
        sr = null;
        if (!active || stopped) { active = false; ui(); focusBack(); return; }
        // Chrome 安静一会儿会自己结束；没点停就接着听
        committed += sessionFinal + sessionInterim;
        sessionFinal = ''; sessionInterim = '';
        write(baseBefore + committed + baseAfter);
        try { startSession(); } catch (e) { active = false; ui(); sayErr('语音识别断开了，再点麦克风说一次。'); }
      };
      sr = r;
      try { r.start(); } catch (e) {
        sr = null; stopped = true; active = false; ui();
        sayErr('语音识别开不起来，再试一次。');
      }
    }
    function stopSpeech() {
      stopped = true;
      var keep = sessionFinal + sessionInterim;
      if (keep) {
        committed += keep;
        sessionFinal = ''; sessionInterim = '';
        write(baseBefore + committed + baseAfter);
      }
      active = false; ui();
      var r = sr; sr = null;
      if (r) { try { r.stop(); } catch (e) { /* 已经停了 */ } }
      focusBack((baseBefore + committed).length);
    }

    // ---------- 录音发给本机服务，转给配置好的转写接口 ----------
    function startServer() {
      stopped = false; chunks = [];
      var c = caret();
      baseBefore = c[0]; baseAfter = c[1];
      active = true; busy = false; ui();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) {
        if (!active || stopped) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        var mime = '';
        var types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
        for (var i = 0; i < types.length; i++) {
          try { if (MediaRecorder.isTypeSupported(types[i])) { mime = types[i]; break; } } catch (e) { /* 接着试 */ }
        }
        try { rec = mime ? new MediaRecorder(s, { mimeType: mime }) : new MediaRecorder(s); }
        catch (e) { rec = null; }
        if (!rec) { cleanupStream(); active = false; ui(); sayErr('这个浏览器录不了音。'); return; }
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onstop = function () {
          var blob = new Blob(chunks, { type: mime || 'audio/webm' });
          chunks = [];
          cleanupStream();
          if (stopped && !active && !blob.size) { busy = false; ui(); return; }
          if (!blob.size) { active = false; busy = false; ui(); sayErr('没录到声音，再试一次。'); return; }
          upload(blob);
        };
        rec.onerror = function () {
          cleanupStream(); clearTimer(); active = false; busy = false; ui(); rec = null;
          sayErr('录音出错了，再试一次。');
        };
        rec.start();
        timer = setTimeout(function () { if (active) stopServer(); }, 120000);
      }).catch(function (e) {
        active = false; busy = false; ui();
        var name = e && e.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') sayErr('没有麦克风权限。在浏览器地址栏旁边允许使用麦克风，再试一次。');
        else if (name === 'NotFoundError' || name === 'OverconstrainedError') sayErr('找不到麦克风。');
        else sayErr('打不开麦克风，再试一次。');
      });
    }
    function cleanupStream() {
      if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* 已经关了 */ } }
      stream = null; rec = null; clearTimer();
    }
    function stopServer() {
      stopped = true; clearTimer();
      var r = rec;
      if (r && r.state !== 'inactive') {
        // 已经停下来了，正在把录音交上去转写：马上换成「正在转写…」，不用等录音器回调
        active = false; busy = true; ui();
        try { r.stop(); } catch (e) { cleanupStream(); busy = false; ui(); }
      } else if (!r) {
        active = false; ui();
      }
    }
    function upload(blob) {
      busy = true; active = false; ui();
      fetch('/api/transcribe', { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (res) {
          busy = false; ui();
          if (!res.ok) {
            if (res.status === 503) sayErr('还没配置语音转写接口。');
            else if (res.status === 413) sayErr('这段录音太长了，分短一点说。');
            else sayErr('语音转写失败了，再试一次。');
            return;
          }
          var text = String((res.j && res.j.text) || '').trim();
          if (!text) { sayErr('没听清，再说一次。'); return; }
          write(baseBefore + text + baseAfter);
          focusBack((baseBefore + text).length);
        })
        .catch(function () {
          busy = false; ui();
          sayErr('语音转写没连上本机服务，再试一次。');
        });
    }

    function stop() {
      if (busy) return;
      if (!active) return;
      if (mode === 'speech') stopSpeech();
      else stopServer();
    }
    function toggle() {
      if (!mode || busy || button.disabled) return;
      if (active) { stop(); return; }
      if (mode === 'speech') startSpeech();
      else startServer();
    }
    // 按现在能用哪种方式，把按钮显示或藏起来；正在听/录的时候换了方式，先停下
    function apply() {
      var next = canServer ? 'server' : canSpeech ? 'speech' : '';
      if (next === mode) {
        if (!next) { button.hidden = true; return; }
        if (button.firstChild) return;
      }
      if (active) { if (mode === 'speech') stopSpeech(); else stopServer(); }
      mode = next;
      if (!mode) { button.hidden = true; return; }
      injectStyle();
      button.innerHTML = MIC_SVG;
      button.hidden = false;
      button.type = 'button';
      button.classList.add('vl-mic');
      ui();
    }
    button.addEventListener('click', function (e) { e.preventDefault(); toggle(); });
    // 按回车发出去、或表单提交时，顺手把正在听/正在录的停下
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && active) stop();
    }, true);
    var form = input.closest('form');
    if (form) form.addEventListener('submit', function () { if (active) stop(); }, true);
    apply();
    instances.push(apply);
    return {
      get supported() { return !!mode; },
      get mode() { return mode; },
      stop: stop,
      toggle: toggle,
    };
  }

  function configure(next) {
    cfg = Object.assign({}, cfg, next || {});
    compute();
    for (var i = 0; i < instances.length; i++) instances[i]();
  }

  window.VLVoice = {
    attach: attach,
    configure: configure,
    get available() { return canServer || canSpeech; },
    get mode() { return canServer ? 'server' : canSpeech ? 'speech' : ''; },
  };
})();
