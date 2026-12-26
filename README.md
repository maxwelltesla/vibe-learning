# Vibe Learning（Windows 版）

想学什么，写一句话。AI 回答你的时候，会一边讲一边把背后的道理画成一张图：有哪几样东西、它们怎么连、背后是哪条规律。看懂了图，你就能自己往下推。

它在你自己的 Windows 电脑上运行，默认用你自己的 Claude Code；也可以在设置里把 AI 换成 DeepSeek 或别的 OpenAI 兼容接口（见下面「换个 AI」），输入框旁边还能用语音输入。这是 [Tasihi89/vibe-learning](https://github.com/Tasihi89/vibe-learning)（Mac 版）的 Windows 改造版：把安装脚本、图标、启动器、开浏览器、找 `claude` 命令和关进程这些原来只认 macOS 的地方都换成了 Windows 的做法，页面和回答格式基本没动。

![首页：写一句想学的](docs/images/home.png)

![一步步翻的图：每页出一个变化，讲它的话就画在旁边](docs/images/step.png)

![翻到最后，整张图连起来](docs/images/answer.png)

## 能做什么

- **每个回答一张 AI 自己画的图**。图上写真名字（术语），每个跟一句大白话。讲的是有先后的事，图会一页一页翻：每页出一个变化，讲它的那句话就画在旁边，像老师在白板上边讲边画。
- **哪段没看懂，选中它接着问**。问答挂在旁边的备注里，备注还能展开成一整页，里面再选中再问。
- **记着你一路是怎么问下来的**。左边的目录、顶上的地图，重点的页可以标颜色。
- **复述**：想看看自己是不是真懂了，用自己的话讲一遍。AI 把你讲的画出来，和正确的对比，改掉想错的地方。改好的图可以收进首页的「思维模型」。
- **都在你自己的电脑上**：学习记录存在本机，提问默认用你自己的 Claude Code 登录和额度，也可以换成 DeepSeek 等接口。
- **语音输入**：首页和学习页的输入框旁边有麦克风按钮，说话就能把问题写进去（见下面「语音输入」）。

## 安装

需要 Windows 10/11。默认要装好并登录 [Claude Code](https://claude.com/claude-code)；如果打算用 DeepSeek 等接口，可以不装 Claude Code，先在 `%USERPROFILE%\.vibe-learning\settings.json` 里配好（见「换个 AI」）。Node 18 以上（安装脚本找不到时会自动下载一份只给它用的 Node 22，约 100 MB，不用自己装）。

**方法一（推荐，在当前这份代码里装）**：打开 PowerShell，进到这个文件夹，运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

或者直接双击 `install.cmd`。一两分钟就装好。装好后浏览器会自己打开首页，桌面上和开始菜单里多一个「Vibe Learning」快捷方式，Claude 会告诉你怎么用。

**方法二（直接从 GitHub 装）**：打开 Claude Code，把这句话发给它：

```
帮我安装 Vibe Learning：https://github.com/maxwelltesla/vibe-learning-win
```

或者在 PowerShell 里运行：

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/maxwelltesla/vibe-learning-win/main/install.ps1 | iex"
```

安装脚本默认从 `maxwelltesla/vibe-learning-win` 的 `main` 分支下载；想换成别的仓库，先设环境变量 `VIBE_LEARNING_REPO=用户名/仓库名`。

### 给 Claude 看：帮用户安装时照这个做

1. 如果用户给的是一个本地文件夹，就在那个文件夹里运行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`；如果给的是 GitHub 仓库，就运行上面「方法二」里的那条 `irm ... | iex`（或者把仓库 clone 下来再运行 `install.ps1`）。它会确认 AI 能用：默认检查 Claude Code 装了没有；`%USERPROFILE%\.vibe-learning\settings.json`（或环境变量 `VIBE_LEARNING_PROVIDER`）里把 `provider` 换成 `deepseek` / `openai` 的就不查 Claude Code。然后把程序放到 `%USERPROFILE%\.claude\skills\vibe-learning\`（同时是一个 skill，以后用户打 `/vibe-learning` 就能用），没有 18 版以上的 Node 就下载一份只给它用的（放在 `%USERPROFILE%\.vibe-learning\_node\`），再在 `%LOCALAPPDATA%\Programs\Vibe Learning\` 做启动器、桌面和开始菜单放快捷方式、打开首页。不需要管理员密码。
2. 中途出错，照报错的话处理。多半是网络：上 GitHub 或 nodejs.org 要开代理的，请用户打开代理再运行一次。PowerShell 提示不允许运行脚本时，确认命令里带了 `-ExecutionPolicy Bypass`。
3. 跑完，把最后「装好了」那一段原样转告用户。

## 怎么用

- **打开**：点桌面或开始菜单里的「Vibe Learning」，或者在 Claude Code 里打 `/vibe-learning`，或者在终端运行 `node serve.mjs`。
- **学**：在首页写一句想学的东西，按回车。有先后的事，图会分几页，点「下一步」往下翻。
- **追问**：哪一段没看懂，用鼠标选中它，点「问 AI」。
- **复述**：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍。
- **语音输入**：点输入框旁边的麦克风按钮开始说，再点一下停下；说出来的字会接在光标处。按回车发出去时会顺手停下。

## 要知道的

- **花的是你选的 AI 的额度**。默认是 Claude Code 的额度，每个回答都用 Opus 认真想，一个回答一般要一两分钟，比平时聊天花得多；换成 DeepSeek 等接口后，按那个接口的价格从你的账户扣。
- **学习记录**存在 `%USERPROFILE%\.vibe-learning\`，只在你的电脑上。
- **AI 能碰什么**：能上网查资料；只读得到每个学习项目自己的文件夹（`sources` 里写的路径也能读）；只能往项目的 `files/` 里存东西；不能运行命令。想让它读整台电脑上的文件，在 `settings.json` 里加 `"readAnywhere": true`（风险同上：它会上网，网页里可能藏着骗 AI 的话）。
- Windows 版由 `install.ps1`、`setup.mjs`、`win/`、`platform.mjs` 提供；Mac 版的 `install.sh`、`mac/` 还留在仓库里，没删。页面和回答都是中文。

## 更新和卸载

- **更新**：在 Claude Code 里说「更新 Vibe Learning」，或者再运行一次安装脚本。学习记录不动。
- **卸载**：在 Claude Code 里说「卸载 Vibe Learning」。手动删的话：先 `node serve.mjs stop`，再删桌面和开始菜单里的「Vibe Learning」快捷方式、`%LOCALAPPDATA%\Programs\Vibe Learning\` 和 `%USERPROFILE%\.claude\skills\vibe-learning\`；学习记录在 `%USERPROFILE%\.vibe-learning\`，自己决定要不要删。

## 换个 AI（DeepSeek 等）

默认用 Claude Code。想换成 DeepSeek 或别的 OpenAI 兼容接口，打开数据目录里的 `settings.json`（`%USERPROFILE%\.vibe-learning\settings.json`，没有就新建一个），比如用 DeepSeek：

```json
{
  "provider": "deepseek",
  "apiKey": "sk-你的 DeepSeek API Key",
  "model": "deepseek-chat",
  "baseUrl": "https://api.deepseek.com"
}
```

保存后不用重启，下一次提问就用新的（`settings.json` 里的 `stt` 也是，刷一下页面就生效）。各字段：

| 字段 | 说明 |
|---|---|
| `provider` | `claude`（默认，走 Claude Code）、`deepseek`，或 `openai`（任何 OpenAI 兼容接口） |
| `model` | 模型名。DeepSeek 默认 `deepseek-chat`；`claude` 默认 `opus`，可以写 `sonnet` 等；`openai` 必须自己填，比如 `gpt-4o-mini`、`qwen-plus` |
| `apiKey` | 接口的密钥。DeepSeek 也可以不写在这，改成设环境变量 `DEEPSEEK_API_KEY`；OpenAI 兼容用 `OPENAI_API_KEY` 或 `VIBE_LEARNING_API_KEY`。本机跑的模型（`baseUrl` 是 `127.0.0.1` / `localhost`）可以不填 |
| `baseUrl` | 接口地址。DeepSeek 默认 `https://api.deepseek.com`；别的兼容接口一般写到 `/v1`，比如 `https://dashscope.aliyuncs.com/compatible-mode/v1`、`http://127.0.0.1:11434/v1`（Ollama） |
| `effort` | 只对 Claude Code 有用：`low` / `medium` / `high`，默认 `high` |
| `maxTokens` | 一次回答最多写多少字，默认 `8192` |

`settings.json` 里还可以同时写 `"readAnywhere": true`（让 AI 能读整台电脑的文件），互不影响。环境变量 `VIBE_LEARNING_PROVIDER`、`VIBE_LEARNING_MODEL`、`VIBE_LEARNING_BASE_URL`、`VIBE_LEARNING_API_KEY`、`VIBE_LEARNING_EFFORT`、`VIBE_LEARNING_MAX_TOKENS` 会盖过文件里的同名项（要重启服务才生效）。

要知道的：

- 用 DeepSeek / OpenAI 兼容接口时，不需要装 Claude Code。读文件、搜文件、上网查、往 `files/` 里写，都由 `providers.mjs` 在这台电脑上替它做，权限和用 Claude Code 时一样：只读项目文件夹和 `sources` 里的路径，只能写 `files/`，不能运行命令。
- 上网查（`WebSearch`）是直接搜 DuckDuckGo / Bing 的网页，有时会被挡或搜不到，这时它会用 `WebFetch` 或靠自己的知识回答，没有 Claude Code 自带的搜索稳。
- 回答格式和画图规矩还是 `answer-spec.md`，但不同模型照着画的水平不一样，DeepSeek 等有时不如 Opus，可以改 `model` 换几个试试。
- API Key 会明文存在本机的 `settings.json` 里，别把这个文件发给别人，也别提交到 git；费用按那个接口的价格从你的账户扣。
- 出问题看页面上的提示：没填 Key、模型名不对会直接说要改 `settings.json` 哪一项；401/403 是 Key 不对，429 是用量到上限或太忙。

只要接口认 OpenAI 的 `/chat/completions` 和 `tools`（function calling），`provider` 就写 `openai`，把 `baseUrl`、`model`、`apiKey` 填上就能用。

## 语音输入

- 首页和学习页的输入框旁边有麦克风按钮：点一下开始听，再点一下停；说出来的字接在光标后面，还能接着用键盘改。按回车发出去时会顺手停下。
- 默认用浏览器自带的语音识别（Chrome、Edge 支持，要能连上浏览器自己的语音服务，并且允许页面用麦克风）。浏览器不支持或者不给用时，麦克风按钮不显示。
- 想用别的转写接口（比如 OpenAI 的 whisper，或本机搭的 whisper 服务），在 `settings.json` 里加 `stt`：

```json
{
  "stt": {
    "baseUrl": "https://api.openai.com/v1",
    "apiKey": "sk-...",
    "model": "whisper-1",
    "language": "zh"
  }
}
```

配了 `stt` 以后，按钮改用这个接口：在浏览器里录音，通过本机服务发给 `stt.baseUrl` 的 `/audio/transcriptions`（OpenAI 兼容），转成文字填进输入框。本机地址（`127.0.0.1` / `localhost`）可以不填 `apiKey`。录音最长 2 分钟、不超过 25 MB，不会存到硬盘上。改完刷一下页面就生效。

- 麦克风按钮没出现或者弹出提示：先看浏览器有没有给这个页面麦克风权限、页面是不是通过 `http://127.0.0.1:4178` 打开的；浏览器的语音识别连不上网时，配一个 `stt` 接口就好。

## 它是怎么运转的

```
浏览器里的页面  ⇄  serve.mjs（本机的小服务，127.0.0.1:4178）  ⇄  claude -p（默认，你自己的 Claude Code）
                         │                                     或 DeepSeek 等 OpenAI 兼容接口（providers.mjs）
                  %USERPROFILE%\.vibe-learning\<项目>\：问答、资料
```

页面把问题和这一页的来龙去脉发给本机的小服务，小服务调用你选的 AI，回答边写边传回页面，页面边收边画。回答的格式和画图的规矩在 `answer-spec.md`，设计为什么是现在这样在 `docs/design.md`，改它之前先读 `AGENTS.md`。

## 协议

[MIT](LICENSE)。页面用到的开源库（marked、DOMPurify、KaTeX）和它们的协议见 [`vendor/`](vendor/README.md)。
