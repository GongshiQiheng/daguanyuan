# 大观园 · 入梦 试玩版桌面交付

玩家解压完整目录，双击 Windows 的 `DaguanyuanDemo.exe` 或 Apple Silicon Mac 的 `DaguanyuanDemo.app`。玩法、署名与素材版本分别见同目录的 `PLAY.txt`、`CREDITS.txt` 与 `content.json`。运行不需要 Node、浏览器、网络、账号或本地服务器。

Windows x64 是当前 SteamPipe 目标。Mac arm64 包采用本机临时签名，适合在构建机验收。Windows 包没有发行商签名。公开发行前请完成下方真机、签名与平台检查。

## 首次安装与构建

从项目根目录执行。双平台构建使用 macOS，需 Node.js 22.12 或更新版本、npm、Xcode 命令行工具，以及系统的 curl、zip、unzip、plutil、iconutil、codesign 与 lipo。根依赖提供 Vite 与 sharp。桌面打包工具使用独立锁文件，首次安装或其锁文件变化时都要执行第二条命令。

```sh
npm ci
npm ci --prefix scripts/desktop --ignore-scripts --no-audit --no-fund
npm run demo:desktop
npm run demo:verify
npm run demo:smoke
npm run demo:windows-kit
npm run demo:steam
```

- `demo:desktop` 先通过 `demo:build` 重建 `.demo-dist/`，再从同一份静态内容生成两套包。打包时检查 ZIP 成员路径与唯一性，逐项读取并比对文件和链接目标的 SHA-256。两端均通过后才替换已有成品。磁盘空间需覆盖旧包与临时新包。
- 首次构建从 [Electron 官方发行页](https://github.com/electron/electron/releases/tag/v45.8.2) 获取两个运行时。文件缓存于 `.local/desktop/runtime/`。网络受限时可预先放入 `electron-v45.8.2-win32-x64.zip` 与 `electron-v45.8.2-darwin-arm64.zip`。每次构建都会核对长度和 SHA-256。如果已有缓存校验失败，构建会中止。移走对应的异常文件后再运行即可重新获取。
- 单独重建 Windows 时，先执行 `npm run demo:build`，再执行 `node scripts/desktop/build.mjs --platform win32` 与 `npm run demo:verify -- --platform win32`。Mac 对应 `darwin`。切换版本请修改 `desktop/product.json` 的版本及游戏内版本说明，保留应用名、标识和本地来源。
- `demo:verify` 交叉校验剧本摘要、原文版本、源素材、内容清单、ASAR 全部文件、运行时保护开关、各平台可执行文件、许可证、发布目录与整包 SHA-256。Mac 另执行签名检查。验证时使用已有的 `.demo-dist/`，更新界面、场景或其他前端代码后请先完整重建。压缩与本机签名可随构建环境变化。
- 只验证打包工具时，以 `--fixture` 参数依次运行 `build.mjs`、`verify.mjs`、`smoke.mjs`，各脚本均位于 `scripts/desktop/`。小样在 `.local/desktop/`，会测试 WASM、Blob Worker 和音频所需的分段读取，不进入发行目录。单元测试执行 `npm test -- tests/desktop-*.test.mjs`。

## 交付物与自检

| 相对 `.deploy/steam/` 的路径 | 用途 |
| --- | --- |
| `win32-x64/` | Windows 安装内容，Steam depot 仅映射此目录 |
| `darwin-arm64/` | Apple Silicon 本地验收 |
| `DaguanyuanDemo-win32-x64.zip` 与 `DaguanyuanDemo-darwin-arm64.zip` | 完整压缩包，可在其他机器解压复核 |
| `win32-x64.manifest.json` 与 `darwin-arm64.manifest.json` | 发布清单、来源、大小、SHA-256 |
| `DaguanyuanDemo-qa-win32-x64.zip` | 测试交接专用，包含游戏 ZIP、两种自检、离线报告查看器、测试说明与文件摘要。Steam depot 不包含这些工具 |
| `DaguanyuanReport.html` | 在浏览器本机打开 Windows 快速自检或一小时报告。仅适用与其匹配的游戏包 |
| `DaguanyuanCheck.cmd` 与 `DaguanyuanCheckHour.cmd` | 可选的 [Windows 本机自检工具](TESTING.md)，每次 Windows ZIP 改动后重新生成，放在对应 ZIP 旁 |
| `DaguanyuanDemo-store-zh-Hans.zip` | 单独准备的商店媒体与本机预览，见[制作与送审说明](../docs/world/demo/README.md) |
| `steampipe/` | 由 steam.mjs 生成的 SteamPipe 预览脚本，与游戏目录分开 |

`demo:smoke` 只启动本机对应架构的已打包程序。通过隐藏窗口进入标题页，点击开始，等待剧情页及舞台就绪，记录静音、窗口状态、素材读取与原生画面。退出后再启动一次，检查退出前的写档标记及游戏存档是否保留。使用独立临时档，结束后清除。证据存放于 `.local/desktop/smoke-平台架构.json` 和同名 PNG。计时区分程序启动、题页准备和点击后到首景的等待，供同机对比。`npm run demo:startup` 独立启动五次。长测、从 ZIP 解压后移动安装目录、跨包中断恢复和字段定义详见[原生自检](TESTING.md)。

在 Windows x64 真机上复核时，可将已解压的游戏目录置于本项目 `.deploy/steam/win32-x64/`，把对应 manifest 放在它的上一级，并用 Node.js 运行 `npm run demo:smoke`。自检仍需补充 Windows 本机双击、断网首启、完整通关、回读存档、音量、F11、窗口缩放、Alt+F4、系统缩放及 Steam 客户端安装和覆盖升级测试。其他平台的静态校验无法证明 Windows 运行正常。

## 运行与存档

本地来源固定为 `daguan://demo/`。离线页面只可读取随包清单中的资源。桌面端启用沙箱、上下文隔离与内容安全策略，拦截网络、跳转、弹窗和下载。入口不监听端口。实现依据 [Electron 自定义协议](https://www.electronjs.org/docs/latest/api/protocol)、[安全建议](https://www.electronjs.org/docs/latest/tutorial/security)、[ASAR 完整性](https://www.electronjs.org/docs/latest/tutorial/asar-integrity) 与 [运行时保护开关](https://www.electronjs.org/docs/latest/tutorial/fuses)。

| 平台 | 固定本机数据目录 |
| --- | --- |
| Windows | `%APPDATA%\DaguanyuanDemo\` |
| macOS | `~/Library/Application Support/DaguanyuanDemo/` |

存档使用该独立配置内的 localStorage，升级时保留目录。备份请先完全退出，再复制整个目录。网页版与试玩版的档案独立，目前无云存档。

可选接口 `window.gardenDesktop` 提供 `platform`、`version`、`isFullscreen()`、`setFullscreen(boolean)`、`toggleMute()`、`savePicture()` 和 `quit()`。全屏和静音方法返回布尔值 Promise。游戏控制自身音量。F8 调用 `savePicture()` 截取游戏窗口，由系统对话框选择 PNG 保存位置。F11 切换全屏，`garden-fullscreen-change` 事件通过 `detail` 传递新状态。

关闭窗口、退出命令和原生退出键触发 `garden-before-quit`，页面可同步写入最后进度。程序随后请求刷盘，并在渲染进程失去响应时限制等待时间。突然断电或强制结束进程仍需依靠持续自动存档。

## 许可与发行边界

- `desktop/runtimes.json` 固定 [官方 SHA-256 清单](https://github.com/electron/electron/releases/download/v45.8.2/SHASUMS256.txt)、[npm 对照包](https://www.npmjs.com/package/electron/v/45.8.2) 与运行时许可证摘要。升级 Electron 时请交叉核对两处校验信息，更新固定值后复跑双端检查。
- 发包包含 Electron 的 `LICENSE`、`LICENSES.chromium.html`、Vite 实际打入的运行库及 Draco 声明 `THIRD-PARTY.txt`、三份字体许可、`CREDITS.txt` 和 `PLAY.txt`。Mac 的应用包内部另附副本。`@react-three/fiber` 的 npm 包缺失许可证文件，另从 [该版本对应的源码提交](https://raw.githubusercontent.com/pmndrs/react-three-fiber/e53d667aa0326024be2772558a7a593e2bb825d3/LICENSE) 补入，来源与摘要见 `scripts/desktop/licenses.mjs`。
- 桌面代码、Vite 编译结果及 `content.json` 登记素材按清单封装。服务端、工具依赖、测试小样、私有语料、源映射、缓存和上传脚本均留在包外。系统资源保留简体中文与英语回退。图标转换自项目的 `src/assets/garden-mark.svg`。
- 公开分发前核对素材授权、AI 内容披露和系统兼容性。计划对外分发 Mac 应用时须安排 Developer ID 签名和公证。Windows 发行商签名也应在归档与生成最终发布清单前完成。详见 [Electron 签名说明](https://www.electronjs.org/docs/latest/tutorial/code-signing)。

## SteamPipe 预览

[Steamworks 试玩版说明](https://partner.steamgames.com/doc/store/application/demos) 要求试玩版使用与本体关联的独立 App ID。在对应应用下配置 Windows 64 位 depot，启动文件填 `DaguanyuanDemo.exe`，安装目录即启动根目录，启动参数留空。

`node scripts/desktop/steam.mjs` 先复核 Windows 成品，生成两个未填写 ID 的 `.vdf.in` 模板。取得平台分配的真实 ID 后可生成 `.vdf`。下例变量分别表示试玩版 App ID 和 Windows Depot ID。

```sh
node scripts/desktop/steam.mjs --app-id "$DEMO_APP_ID" --depot-id "$WINDOWS_DEPOT_ID"
```

脚本固定 `Preview "1"`，不含密码、登录、上传或 SetLive。构建输出目录与 depot 分离。通过授权的 Steamworks 工具执行 `app_build.vdf` 预览后，应比对预览清单与本地 Windows 文件清单。实际提交、分支安装、平台审核与公开发布另行操作。参见 [Valve 的 SteamPipe 操作说明](https://partner.steamgames.com/doc/sdk/uploading)。
