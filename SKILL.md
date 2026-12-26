---
name: vibe-learning
description: 打开 Vibe Learning：一个在本机网页里学东西的小程序，问一句，AI 边讲边画一张图讲给你听。用户说「/vibe-learning」「打开 Vibe Learning」「打开学习页」「我想学 X」「用 Vibe Learning 学 X」「Vibe Learning 怎么用」「更新 Vibe Learning」「让 Vibe Learning 能读我电脑上的文件」「换成 DeepSeek / 用别的 AI」「语音输入」「Vibe Learning 打不开 / 报错」「卸载 Vibe Learning」时使用。
---

# Vibe Learning

这个 skill 所在的文件夹（上面写的 Base directory，Windows 上一般是 `C:\Users\<用户名>\.claude\skills\vibe-learning`）就是整个程序。学是在浏览器的网页里学，Claude Code 只负责打开、更新、修问题。跟用户说话用中文、用大白话，不讲技术细节，除非他问。

下面的命令里，`$VL` 指这个文件夹（PowerShell 里先 `$VL = "$env:USERPROFILE\.claude\skills\vibe-learning"`；Git Bash 里 `VL=~/.claude/skills/vibe-learning`）。这是 Windows 版。

## 打开

```
node "$VL/serve.mjs"
```

它会在后台开好本机服务（`http://127.0.0.1:4178`，不弹黑窗口），再用默认浏览器打开首页。也可以让用户点桌面上的「Vibe Learning」图标（开始菜单里也有），效果一样。

没有 `node` 命令时，用安装时随附的那一份：`& "$env:USERPROFILE\.vibe-learning\_node\node.exe" "$VL/serve.mjs"`（Git Bash 里是 `~/.vibe-learning/_node/node.exe "$VL/serve.mjs"`）。图标打不开，运行 `node "$VL/setup.mjs"` 重新做图标、打开首页。

打开以后，用一两句话告诉他首页在浏览器里开好了。他是第一次用、或者问怎么用，照下面「怎么用」讲给他。

## 我想学 X

先照「打开」把服务开起来，等下面这条命令有回应（`"app":"vibe-learning"`）：

```
node -e "fetch('http://127.0.0.1:4178/__vl').then(r=>r.text()).then(console.log)"
```

再替他开一个新项目（`<他的原话>` 照原样作为参数传进去，用双引号括起来）：

```
node "$VL/win/learn.mjs" "<他的原话>"
```

它会在本机服务里开好项目、用浏览器打开，页面自己开始回答这句话；命令最后会打印出网址。告诉他回答在浏览器里。

## 怎么用（讲给他听）

- 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。
- 输入框旁边有麦克风按钮，点一下开始说、再点一下停，说出来的字会写进输入框。不想说就打字。
- 哪一段没看懂，用鼠标选中它，点「问 AI」，问答会挂在旁边；还能在旁边接着追问，或者点开成一整页。
- 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍，AI 会把他讲的画出来、帮他改对。改好的图能收进首页的「思维模型」。
- 默认用的是他自己 Claude Code 的额度，每个回答用 Opus，比平时聊天花得多；换成 DeepSeek 等接口后按那个接口的价格扣。学习记录只存在这台电脑的 `%USERPROFILE%\.vibe-learning\` 里。

## 更新

```
powershell -NoProfile -ExecutionPolicy Bypass -File "$VL/install.ps1"
```

会下载最新版（GitHub 上的 `maxwelltesla/vibe-learning-win`）、重新做图标、重启服务，学习记录不动。跑完把最后那段「装好了」的话照着告诉他。

## 让它能读电脑上的文件

页面上的 AI 默认只读得到每个学习项目自己的文件夹。他想让它讲自己电脑上的代码、软件、设置时，先用一句话说清：打开以后它能读这台电脑上的所有文件；它也会上网查资料，网页里万一藏着骗 AI 的话，可能被骗去读私人文件。他同意了，在 `%USERPROFILE%\.vibe-learning\settings.json` 里写 `{"readAnywhere": true}`（文件已经有别的内容就只加这一项），下一次提问起生效。想关掉，删掉这一项。

## 换个 AI（比如 DeepSeek）

默认用 Claude Code。想换成 DeepSeek 或别的 OpenAI 兼容接口，让他在 `%USERPROFILE%\.vibe-learning\settings.json` 里写（没有这个文件就新建）：

```json
{ "provider": "deepseek", "apiKey": "sk-他的Key", "model": "deepseek-chat" }
```

别的兼容接口写 `"provider": "openai"`，再加上 `"baseUrl"` 和 `"model"`。保存后下一次提问就生效，不用重启。API Key 让他自己去服务商那里申请，别让他把 Key 发在聊天里；Key 明文存在这个文件里，别外传。详细字段见 `README.md` 的「换个 AI」。用 DeepSeek 等接口时不用装 Claude Code。

## 语音输入

首页和学习页的输入框旁边有麦克风按钮，点一下说、再点一下停，字接在光标处。默认用浏览器自带的语音识别；浏览器不支持时按钮不显示。想换成更准的转写服务，在 `settings.json` 里加 `"stt": {"baseUrl": "...", "apiKey": "...", "model": "whisper-1", "language": "zh"}`（OpenAI 兼容的 `/audio/transcriptions` 接口），刷新页面生效。

## 出问题

- **点图标没反应、首页打不开**：运行 `node "$VL/serve.mjs"` 看它说什么；日志在 `%USERPROFILE%\.vibe-learning\server.log`。端口被占了，告诉他是哪个程序占的（可以用环境变量 `VIBE_LEARNING_PORT` 换一个端口）。
- **页面提示要改 `settings.json`（没填 API Key、没填 model、不认识的 AI 服务、地址不对）**：照提示改 `%USERPROFILE%\.vibe-learning\settings.json`，保存后再问一次即可；改的是环境变量的话要重启服务（先 `node "$VL/serve.mjs" stop`，再 `node "$VL/serve.mjs"`）。
- **页面上说「找不到 claude 命令」**：Claude Code 换了位置或者重装过。运行 `node "$VL/setup.mjs"` 重新找一遍、重做图标；还不行，把 `claude.exe` 或 `claude.cmd` 的完整路径设到环境变量 `VIBE_LEARNING_CLAUDE` 里再打开。不想装 Claude Code 的话可以改用 DeepSeek（见上面「换个 AI」）。
- **页面上说「没有登录」**：让他在终端运行 `claude`，照提示登录；或者改用 DeepSeek。
- **页面上说「连不上 Claude」或「连不上 AI 服务」**：先看网络通不通。他上网要开代理的话，先打开代理（系统代理，或者 `HTTPS_PROXY` 环境变量）；改过代理要重启服务：先 `node "$VL/serve.mjs" stop`，再 `node "$VL/serve.mjs"`。
- **API Key 不对（401 / 403）或太慢、太忙、用量到上限（429）**：检查 `settings.json` 里的 `apiKey` 有没有抄错；用量到上限就等额度恢复或充值再问。
- **麦克风按钮没出现 / 语音用不了**：看浏览器有没有给这个页面麦克风权限、是不是用 `http://127.0.0.1:4178` 打开的；浏览器自带识别连不上网时，配一个 `stt` 接口。

## 卸载

先 `node "$VL/serve.mjs" stop`，再删掉桌面上的「Vibe Learning」快捷方式、开始菜单里的「Vibe Learning」快捷方式、`%LOCALAPPDATA%\Programs\Vibe Learning\` 这个文件夹，和 `$VL` 这个文件夹。学习记录在 `%USERPROFILE%\.vibe-learning\`，要不要删问他。

## 改它

想改页面、回答的样子，或者换成别的 AI，在 `$VL` 里开一个 Claude Code 会话，先读 `AGENTS.md`。
