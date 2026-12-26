# Vibe Learning：给维护它的 AI 看

新开一个会话，先读这一页：产品是什么、怎么运转、改东西要守的规矩。在这个目录里开会话，Claude Code 会自动读到它（`CLAUDE.md` 引用了它），Codex 也会读。给人看的说明在 `README.md`；页面和回答为什么是现在这样，在 `docs/design.md`。

**本机如果有 `local/` 文件夹**（不进 git），里面是维护者自己的笔记，先读 `local/NOTES.md`，它补充、也优先于这一页。

学习者用中文，回复也用中文，用大白话，少用缩写和行话。

## 一分钟了解

一个在自己电脑上运行的学习小产品。学习者在首页写一句想学的，AI 回答，每个回答配一张 AI 自己画的图（SVG），帮他在脑子里搭起模型；讲的是有先后的事，这张图分几页亮出来，边讲边画：每页出一个变化，讲它的话就画在图里、挨着它（`answer-spec.md`「一步步翻」）。回答里哪段没懂，选中它接着问，问答挂在旁边的备注里，备注还能展开成整页；左边的目录、顶上的地图记着一路是怎么问下来的。想检查自己懂没懂，点白框右上角的图标开一页复述，用自己的话讲，AI 把他讲的模型画出来、和正确的对比、改正；改好的图可以收进首页的「思维模型」。

```
浏览器里的页面  ⇄  serve.mjs（本机服务，127.0.0.1:4178）  ⇄  claude -p（默认，学习者自己的 Claude Code 登录和额度）
                         │                                     或 DeepSeek 等 OpenAI 兼容接口（providers.mjs）
                  ~/.vibe-learning/<项目>/：topic.json、data/qa/<id>.json、files/
```

- **装**：Windows 用 `install.ps1`（或者双击 `install.cmd`），Mac 用 `install.sh`。它把这个文件夹放到 `~/.claude/skills/vibe-learning/`（它本身就是一个 Claude Code skill，`SKILL.md` 在根目录），没有合适的 Node 就下载一份放进 `~/.vibe-learning/_node/`，再运行 `setup.mjs`：做图标（Mac 是 `.app`，Windows 是 `%LOCALAPPDATA%\Programs\Vibe Learning\` 里的 VBS 启动器）、桌面放快捷方式（Windows 还放开始菜单）、打开首页。再运行一次安装脚本就是更新。Windows 上装的默认是 `maxwelltesla/vibe-learning-win` 这个仓库（`VIBE_LEARNING_REPO` 可改）。
- **打开**：点「Vibe Learning」图标，或者 `node serve.mjs`，两者一样：服务没开就在后台开起来，再在浏览器里打开首页 `http://127.0.0.1:4178/`。服务一直开到关机。在 Claude Code 里打 `/vibe-learning` 也行（照 `SKILL.md` 打开图标）。
- **开新项目**：首页写一句话 → `POST /api/new` 建好 `<项目>/topic.json`（带 `preparing`）→ 页面跳到 `/<项目>/?ask=<原话>`，自己开始回答这句话。同时服务在后台（`prepareTopic`）照 `topic-spec.md` 让 AI 起标题、写底稿、找资料、想几个接着问的问题，写回 `topic.json`；页面发现它变了，不刷新就换上新标题。
- **提问**：`template.html` 里的 `buildPrompt()` 把材料拼成一条消息：学习者是谁、项目、资料在哪、底稿、`answer-spec.md` 全文、这一页是怎么一路长出来的、这一页最近 5 个问答、是不是在备注卡片里问的、问题本身。发到 `api/ask`，服务用 `runAgent()` 按 `settings.json` 的 `provider` 分支：默认起 `claude -p`（`model` 默认 `opus`，`effort` 默认 `high`）；`provider` 是 `deepseek` / `openai` 时由 `providers.mjs` 的 `startCompatibleAgent()` 直接请求 OpenAI 兼容的 `/chat/completions` 并跑工具循环。回答是一行一个 JSON（文字块、图块），服务边收边转给页面，页面边收边画，写完存成 `data/qa/<id>.json`。
- **AI 能碰什么**：能上网查；默认只读得到这个项目的文件夹和 `sources` 里写的路径（数据目录的 `settings.json` 里 `readAnywhere: true` 时整台电脑都读得到）；只能往项目的 `files/` 里写；不能运行命令。Claude Code 那一路靠 `--safe-mode --strict-mcp-config` 和 `--allowedTools`；DeepSeek 等接口那一路由 `providers.mjs` 自己在工具里查路径（`Read`、`Grep`、`Glob`、`WebSearch`、`WebFetch`、`Write`、`Edit`），写只允许进 `files/`。见 `serve.mjs` 的 `CLAUDE_TOOLS` 和 `providers.mjs`。
- **语音输入**：首页（`#mic`）和学习页（`#btn-mic`）的输入框旁边各有一个麦克风按钮，逻辑在 `voice.js`，由服务内嵌进两个页面。`settings.json` 配了 `stt` 时走服务端转写：浏览器 `MediaRecorder` 录音 → `POST /api/transcribe` → `stt.baseUrl` 的 `/audio/transcriptions`；没配就用浏览器 `SpeechRecognition` / `webkitSpeechRecognition`。都没有时按钮保持 `hidden`（`file://` 下也一样）。
- **页面自己更新**：开着的页面每两秒问一次 `api/rev`。`template.html`、`home.html`、`answer-spec.md`、`voice.js` 改了就刷新；`topic.json` 变了就重新取项目信息。

## 换成别的 AI（Codex 等）

`settings.json` 已经能选 `claude`（默认）、`deepseek` 和 `openai`（任何 OpenAI 兼容的 `/chat/completions` 接口）：配置和工具循环都在 `providers.mjs`，`serve.mjs` 的 `startAgent()` 只做分支，不再只有 `claude -p` 一条路。回答格式还是同一份 `answer-spec.md`，页面不用知道背后是谁。

再想加一种别的协议（比如只认自家 SDK 的 AI），照 `startAgent()` 的接口写一个分支：输入是一段文字（提示词），输出要边写边交出文字（`onDelta`），查资料时报个状态（`onStatus`），最后给出全文（`done` 里带 `{ text, model }`，出错时 `{ error, message }`）。权限要照 `CLAUDE_TOOLS` 的意思来（能上网、只读项目文件夹和 `sources`、`readAnywhere: true` 时放开、只写 `files/`、不能运行命令）。配置项放进 `aiConfig()`，错了返回带中文 `error` 的对象，`startAgent()` 会把它变成 `{ error: 'config', message }`，页面直接显示。画图的质量要实际问几个问题看看。

`/__vl` 会返回 `ai`（当前 `provider`）和 `model`，排查「到底用了哪个 AI」先看它。`settings.json` 每次请求现读；环境变量（`VIBE_LEARNING_PROVIDER` 等，见 `schema.md`）盖过文件，改了要重启服务。

## 文件

| 文件 | 用途 |
|---|---|
| `SKILL.md` | Claude Code 的 skill：打开、我想学 X、更新、能读整台电脑、换个 AI、语音输入、出问题、卸载 |
| `install.sh` | 安装和更新（Mac）：下载到 `~/.claude/skills/vibe-learning/`、找或下载 Node、运行 `setup.mjs` |
| `install.ps1`、`install.cmd` | 安装和更新（Windows）：和 `install.sh` 做一样的事。下载 .zip、找或下载 Windows 版 Node（解压到 `%USERPROFILE%\.vibe-learning\_node\`）、运行 `setup.mjs`。`install.cmd` 只是双击用的壳 |
| `platform.mjs` | 跨平台小工具：找 `claude`（Windows 上看 PATHEXT 和 npm 目录，绕开 `claude.cmd` 壳找到真 `claude.exe`）、起 claude 子进程、开浏览器（`start` / `open` / `xdg-open`）、关进程树（Windows 用 `taskkill /T`）、找 Chrome/Edge |
| `setup.mjs` | 装好以后做的事：检查 AI 能不能用（`provider` 是 `claude` 才检查 Claude Code）、做图标（Mac 调 `mac/make-app.mjs`，Windows 调 `win/make-app.mjs`）、桌面/开始菜单快捷方式、打开首页，最后打印给用户的几句用法 |
| `serve.mjs` | 本机服务，也是命令行：`node serve.mjs` 打开首页，`node serve.mjs <项目>` 打开某个项目，`stop` 关掉，`run` 前台运行。首页、开新项目（后台开题）、学习页、存取问答、提问、语音转写都在这里；`/__vl` 带 `ai` 和 `model` |
| `providers.mjs` | AI 配置（`loadSettings`、`aiConfig`、`sttConfig`，`settings.json` + 环境变量）、工具状态文字，以及 OpenAI 兼容接口的流式 agent（`startCompatibleAgent`：自己跑 Read/Grep/Glob/WebSearch/WebFetch/Write/Edit 工具循环，写只进 `files/`） |
| `voice.js` | 首页和学习页共用的语音输入前端：麦克风按钮、服务端录音上传 `/api/transcribe`、浏览器语音识别、各种状态和错误提示；由 `serve.mjs`、`render.mjs` 内嵌进页面 |
| `render.mjs` | 现场把 `topic.json`、回答格式和语音配置/`voice.js` 填进 `template.html`；首页的项目列表；检查一个项目的数据格式 |
| `template.html` | 学习页，所有项目共用，不为某个项目改它。AI 画的 SVG 在这里清理（去掉脚本和外部资源、给 id 加前缀）后放进页面 |
| `home.html` | 首页：开新项目、学过的项目、收进来的思维模型；输入框旁边也有语音按钮 |
| `answer-spec.md` | 回答格式：页面上的 AI 每次都照它答 |
| `topic-spec.md` | 开题：新项目建好后，后台的 AI 照它起标题、写底稿、想接着问的问题 |
| `schema.md` | 数据目录、`settings.json`、`topic.json`、`data/qa/` 的格式 |
| `check.mjs` | `node check.mjs <项目目录>`：查数据格式，再用无头 Chrome 打开学习页，宽屏、中等窗口、大屏、手机各一次，把各项交互都点一遍 |
| `e2e.mjs` | `node e2e.mjs <服务地址> <一句话> <截图目录>`：用 Chrome 调试协议按真实时间走一遍「首页写一句话 → 跳进新项目 → 等回答写完」，会真的花一次回答的额度 |
| `mac/make-app.mjs` | `node mac/make-app.mjs [文件夹]`：做「Vibe Learning.app」，点它等于运行 `node serve.mjs`。应用里记着 node、这个文件夹的位置和做的时候的 PATH；每次打开从登录 shell 里取代理设置交给 claude。名字不要改：改了，用户桌面上的快捷方式会失效 |
| `mac/icon.svg`、`mac/icon.icns` | 应用的图标。改了 `icon.svg`，用无头 Chrome 截成 1024 的透明 PNG，`sips` 缩成各个尺寸，`iconutil` 生成 `icon.icns`。图里不要自带阴影，系统会加 |
| `win/make-app.mjs` | `node win/make-app.mjs [文件夹]`：在 Windows 上做「Vibe Learning」启动器——`Vibe Learning.vbs`（隐藏窗口运行 `node serve.mjs`，UTF-16LE 保存，中文路径不乱码）和 `icon.ico`。快捷方式由 `setup.mjs` 用 PowerShell 的 WScript.Shell 建，指向 `wscript.exe "…\Vibe Learning.vbs"`。名字不要改 |
| `win/learn.mjs` | `node win/learn.mjs "<一句话>"`：在开着的本机服务里 POST `/api/new`，再用浏览器打开 `/<项目>/?ask=…`。`SKILL.md` 的「我想学 X」用它，不用拼 curl 和 JSON |
| `win/icon.ico` | Windows 用的图标，从 `mac/icon.svg` 生成（多个尺寸的 PNG 装进 ICO） |
| `vendor/` | 页面用的开源库（marked、DOMPurify、KaTeX），服务从 `/_vendor/` 发给页面，不从 CDN 取 |
| `docs/design.md` | 设计记录 |
| `docs/learning-science.md` | 设计背后的研究证据 |
| `docs/images/` | `README.md` 里的截图 |

服务固定在 `127.0.0.1:4178`（`VIBE_LEARNING_PORT` 可改），数据目录 `~/.vibe-learning/`（`VIBE_LEARNING_HOME` 可改），见 `schema.md`。`serve.mjs`、`render.mjs`、`providers.mjs` 改过以后再运行 `node serve.mjs`，会自动重启服务；`template.html`、`home.html`、`answer-spec.md`、`voice.js` 改了不用重启，开着的页面两秒内自己刷新。

## 改东西

- 对页面有意见，改 `template.html`；要改回答格式，改 `answer-spec.md`；改了数据结构，同时改 `schema.md`。改完对每个项目跑 `check.mjs`，有新交互就在 `check.mjs` 里加一项检查，并确认改之前的版本过不了这项检查。
- 想要的是少。加功能前先问学习者；页面上不放操作说明类的文字。`docs/design.md` 里记着试过、去掉了的东西。
- 回答格式和发给 AI 的材料里，不写要不要读文件、要不要上网查，让它自己安排。
- 改了 `serve.mjs`、`render.mjs` 或 `providers.mjs`，服务又正开着（`curl --noproxy '*' 127.0.0.1:4178/__vl` 有回应、`code` 和现在的文件对不上），改完重启一次：再打开一次「Vibe Learning」图标（Mac：`open -a "Vibe Learning"`；Windows：`node serve.mjs` 或桌面快捷方式），它发现代码变了会自己重启。页面会自己刷新，服务不会。Windows 上 PowerShell 里的 `curl` 可能是别名，用 `curl.exe` 或 `node -e "fetch(...)"`。
- 只在本地提交 git，推送前问学习者。提交说明、代码注释、文档会公开，不写学习者个人的事和他的原话。
- 定下来的设计决定，写进 `docs/design.md`，写清原因。

## 数据

- 学习者的问答和资料，不改不删，除非他要求。改数据前先看清 `data/qa/` 里有哪些文件、各是什么时候写的，他可能刚在页面上问过。
- 他对回答不满意（看不懂、太简略、太白话）：先找 `answer-spec.md` 里是哪一条让回答变成这样，改它。要重画已有的回答时，先把项目的 `data/` 和 `topic.json` 复制到数据目录下的 `_backup/<日期时间>-<项目>/`，再按新格式改写 `blocks`，问题和时间不动。
- 重画被备注引用过的回答：别的问答的 `anchor.text` 是在这个回答里选中的原文，页面靠它找位置。重画后要在新回答里挑对应的那一段，改掉 `anchor` 的 `text`、`start`、`end`，再用 `check.mjs` 确认备注还对得上。

## 测试

- 截图只看得到静态画面，滚动、溢出、图有没有画出来靠 `check.mjs`（它自己找 Chrome 或 Edge，也可以用环境变量 `CHROME` 指定）。看效果用无头 Chrome/Edge 截图：Mac 是 `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --screenshot=<文件> --window-size=1500,1000 --virtual-time-budget=6000 <地址>`；Windows 是 `"C:\Program Files\Google\Chrome\Application\chrome.exe"` 或 `"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"` 加同样的参数。
- 要测真实的提问、开题，另起一个服务，用临时的数据目录和端口，测完删掉，别动学习者真实的数据。Mac：`VIBE_LEARNING_HOME=<临时目录> VIBE_LEARNING_PORT=4188 node serve.mjs run`；Windows PowerShell：先 `$env:VIBE_LEARNING_HOME='<临时目录>'; $env:VIBE_LEARNING_PORT='4188'`，再 `node serve.mjs run`。关这个测试服务用 `node serve.mjs stop`（同样带上 `VIBE_LEARNING_PORT`），不要用 `pkill -f "serve.mjs run"` 或 `taskkill /IM node.exe`：学习者自己的服务也会被一起关掉。想不花额度测完整提问，可以把 `VIBE_LEARNING_CLAUDE` 设成一个假的 `claude` 脚本，照着 `startAgent()` 收的 `stream-json` 格式吐几行。测 DeepSeek / OpenAI 兼容那条路不用真的 Key：在临时数据目录的 `settings.json` 里写 `{"provider":"openai","model":"mock","baseUrl":"http://127.0.0.1:<端口>/v1","apiKey":"sk-mock"}`，起一个本机 mock HTTP 服务，按 OpenAI 的 SSE（`data: {...}\n\n`）回 `delta.content` 或 `delta.tool_calls`；`stt` 也可以指向 mock 的 `/audio/transcriptions` 测 `/api/transcribe`。缺 Key、不认识的 `provider` 等配置错误应返回 `{ error: 'config', message }`，页面直接显示 `message`。
- 测安装不碰真的程序、桌面和 skill：
  - Mac：`VIBE_LEARNING_SOURCE=<本地文件夹> VIBE_LEARNING_DIR=<临时目录>/skill VIBE_LEARNING_HOME=<临时目录>/data VIBE_LEARNING_APP_DIR=<临时目录>/apps VIBE_LEARNING_DESKTOP=<临时目录>/desktop VIBE_LEARNING_NO_OPEN=1 bash install.sh`。
  - Windows PowerShell：先设 `$env:VIBE_LEARNING_SOURCE='<本地文件夹>'`、`$env:VIBE_LEARNING_DIR='<临时目录>\skill'`、`$env:VIBE_LEARNING_HOME='<临时目录>\data'`、`$env:VIBE_LEARNING_APP_DIR='<临时目录>\apps'`、`$env:VIBE_LEARNING_DESKTOP='<临时目录>\desktop'`、`$env:VIBE_LEARNING_STARTMENU='<临时目录>\startmenu'`、`$env:VIBE_LEARNING_NO_OPEN='1'`，再 `powershell -ExecutionPolicy Bypass -File install.ps1`（想测下载 Node 再设 `VIBE_LEARNING_NODE_DOWNLOAD='1'`；测下载仓库再用 `VIBE_LEARNING_REPO` 指一个有 Windows 版的仓库）。
- 在 Claude Code 的 Bash 里测服务时，`curl` 加 `--noproxy '*'`，不然本机请求可能被转给代理。Windows 的 PowerShell 5.1 里 `curl` 是 `Invoke-WebRequest` 的别名，要写 `curl.exe`；发 JSON 用 `node "$VL/win/learn.mjs" "<话>"` 或 `node -e "fetch(...)"` 更省事。
