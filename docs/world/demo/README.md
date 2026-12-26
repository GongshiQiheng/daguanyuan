# 大观园 · 入梦　｜　门里没听清

**0.1.0 离线试玩候选版，取材《红楼梦》第二十六至二十八回。** 玩家在门、窗和山坡的两侧经历同一件事。可以沿原著合卷，也能改一句答话，看决定如何影响后来的人。独立包在此归档，后续开发回到大观园网站。当前没有 Steam 商店链接或公开发行记录。

[一分钟实机预告](../../../reports/acceptance/steam-demo/teaser.mp4) · [验收图与实测记录](../../../reports/acceptance/steam-demo/index.html) · [玩法与快捷键](../../../assets/demo/PLAY.txt) · [桌面交付](../../../desktop/README.md) · [升级前评估](../STEAM-REVIEW.md)

![怡红院门里门外的同一刻](../../../reports/acceptance/steam-demo/door.png)

## 第一局

先听见门外的声音，再看门闩和灯。数字键查验、推断或选择，空格继续。遇到动作，沿箭头拖动，单击或按空格也能完成。第一次不妨沿「随书」走，让故事自己揭开门外的人是谁。

| 玩家想做的事 | 在游戏里 |
| --- | --- |
| 看一句话是怎样被误听的 | 到下一处后按 V，同时看两边。拖动中缝改变画幅，拨进度条对准同一瞬间。三组双视角按剧情开放 |
| 判断角色知道多少 | J 查看每个人的见闻与推想，L 回读已走过的对白，Q 从两句原文中找证据。解开的线索留给读者 |
| 把舞台和书放在一起 | R 展开书页并保留眼前的三维舞台。回看、逐帧、跨回翻段，再定位本镜。合上书时回到原来的操作 |
| 只改一次选择 | 合卷按 X。切换地点，T 更换另一种选择，N 对照当时和另拟的次日。预览不写入存档。点「沿右路重走」才会留存旧局并介入 |
| 保留一帧 | P 取景，左右键逐帧，I 加台词，H 隐去操作。K 在合卷后留笺，可改为不透露结局的诗句。桌面版 F8 另存 PNG |
| 在演出过后回园 | 「园中拾景」沿三条短游线走，转头、变焦，在九个位置选自己的画幅。下次进园可回到所存视角 |

自动档保留轮换副本，另有三份手动档和最近十二条留存。备份、临时测试档和常用系统路径见[桌面说明](../../../desktop/README.md#运行与存档)。试玩档与网站分开。独立试玩包不需登录、网络或服务器，不含网站的自由续写、私人文本导入或在线生图。

## 收录与考据

- 这次可玩的是一个有结尾的故事。晴雯、林黛玉、薛宝钗、小红、坠儿、贾宝玉分处怡红院、滴翠亭与花冢一带。沿设计好的路径和视点体验园景。未在试玩版中复原整座园林的通行关系。
- [剧本](../../../data/canon/demo-journey.json)共有 116 个可达节点。随书合卷经过 64 个。三次关键选择各有三种行动，末尾可合卷或另拟回访，形成 54 种完整走法，归入九个题名。多个走法共享演出和题名。下一次的来人、对白或所见随前面的选择变化。
- [三回校勘本](../../../data/canon/corpus/manifest.json)共 77 段，原著对读可浏览全部。随书路线的 59 处引句在对应段落各有唯一匹配。另五处是门闩与灯影、左右岔路、两处待选心声和是否续演，只定位相关段落。另拟部分不会把新对白写入原文。随书节点的白话台词也含改编。
- 画面实时渲染，衣饰、动作、光影、步道和空间布局均属演出设计。题页与留笺用预制插画。可查[人物与布景来源](ASSETS.md)、[署名与许可](../../../assets/demo/CREDITS.txt)、[题画](../../../assets/demo/art/)、[声音](../../../assets/demo/audio/credits.json)、[字体](../../../assets/demo/fonts/source.json)。数字校勘本与据其改写的故事文本按 CC BY-SA 4.0 提供。黛玉、宝钗衣装有 CC BY 4.0 署名。
- 仅有简体中文界面及字幕。原文保留底本文字。没有角色配音。配乐、环境与动作音效为预制素材。石板与花径取自同组脚步录音的不同片段，木桥有独立录音。

![原著对读中的同一镜头与逐句定位](../../../reports/acceptance/steam-demo/reading.png)

## 制作与交接

游戏程序和大尺寸商店材料在构建机的 `.deploy/steam/`。源代码与小样随仓库保存，打包的运行时和原始录制帧不放入 Git。

1. 按[构建说明](../../../desktop/README.md)安装锁定依赖。用 `npm run demo:desktop` 重建两个平台，再用 `npm run demo:verify` 核对清单、许可、ASAR、运行时与 ZIP 内容。程序载荷只从审过的本地清单取用。只预览游戏可执行 `npm run demo:build`、`npm run demo:preview`，桌面文件保存接口需在桌面端测。
2. `npm run demo:windows-kit` 生成交接包。里面是 Windows 游戏 ZIP、两种限时自检、离线报告查看器、验机说明和摘要。玩家只需游戏 ZIP。检查脚本不进入游戏 depot。实测范围与复现命令见[原生验收](../../../desktop/TESTING.md)。
3. `store-zh-Hans/index.html` 可本机直接浏览，商店包另有 `DaguanyuanDemo-store-zh-Hans.zip`。含 15 张 1920×1080 实机图、11 份宣传图与图标、60 秒 1080p 实机宣传片与封面、[商店文案及内容调查底稿](STORE.zh-CN.md)。预告以取景、双视角、推演时间轴和实机截图剪辑，声音单独混音。题画和留笺独立于商店实机图库。
4. 改动过界面或演出后重新录制受影响的素材。原始帧目录默认 `.local/demo-review/take/`，可用 `DEMO_FOOTAGE` 指定。提供 [剪辑清单](../../../scripts/demo/store/trailer.mjs)所需的帧及现有图件后，用 `npm run demo:trailer` 编码，再用 `npm run demo:store` 核对内容、分辨率、音视频流及校验值并归档。两步需要 FFmpeg，后者还需要 ffprobe，可分别设置 `FFMPEG`、`FFPROBE`。缺少高分辨率母版或原始实录时不能仅凭 Git 中的预览片还原该商店包。
5. 官图位置和裁切复核以 Valve 的[商店图规格](https://partner.steamgames.com/doc/store/assets/standard?l=schinese)、[库图规格](https://partner.steamgames.com/doc/store/assets/libraryassets?l=schinese)和[宣传片指南](https://partner.steamgames.com/doc/store/trailer?l=schinese)为准。正式上传以该次提交的实际游戏内容为准。

## 复核这次交付

可以直接双击[实机与验收页](../../../reports/acceptance/steam-demo/index.html)，播放一分钟预览片，切换推演、对读和留笺画面，展开启动、复游和内存数据。与页面同目录保存了[浏览器记录](../../../reports/acceptance/steam-demo/browser.json)、[桌面数据](../../../reports/acceptance/steam-demo/technical.json)和[原始采样压缩包](../../../reports/acceptance/steam-demo/runs.json.gz)。原始采样包含本机交付清单，以及解压换目录、一小时复游、重新解压短测与另一次一小时复测的四份报告。只保留程序测试档生成的记录。

在本次提交的项目根目录运行 `node reports/acceptance/steam-demo/verify.mjs` 可复算原生采样、核对各路线、三回引文、媒体和报告摘要。若构建机仍留有当次四个 ZIP，追加 `--packages` 核对压缩包。更改剧本或重建安装包后，应为新版本重新留证，旧数据不自动转用。

用提交 `4dd48bb` 中的构建输入，在工作区外的临时目录打包。根目录和桌面工具各按锁文件重新安装依赖，使用已校验的两个 Electron 运行时。比较两套交付目录，Windows 27 项、Mac 87 项（含 14 条链接）的文件清单逐项相同。两份游戏 ZIP 的 SHA-256 与第一次打包不同。对各自的内存副本清零本地文件头与中央目录里的 DOS 日期和时间后，摘要逐对相同。对外核验仍须用原始 ZIP 的摘要。比较范围限本机客户端，未重新生成角色模型或宣传素材。

Mac 上另用 [PowerShell 7.7.1](https://github.com/PowerShell/PowerShell/releases/tag/v7.7.1) 核对了两份自检命令的 PowerShell 语法和双层解压后的文件。报告查看器用模拟数据测试正向显示与异常处理。Mac 的程序报告不被 Windows 查看器接受。还需在 Windows 本机使用随包工具、确认系统提示、验证脚本和游戏行为。

## 若未来重启独立发行，仍须确认

| 事项 | 完成依据 |
| --- | --- |
| Windows 真机 | 在拟定最低配置和主流机上打通新装、断网首启、存读、缩放与退出，记录画质档、实际帧时间、内存和首景等待。用[验机说明](../../../desktop/WINDOWS-QA.txt)补人工测试 |
| 玩家体验 | [首轮盲测](PLAYTEST.md)记录独立完成、误会与选择后果的理解、主动重试和实测时长。自动走完剧情不能证明新玩家愿意继续 |
| 内容与分发 | 发行方复核素材发行权、开发期生成内容、支持方式和可售区域。按[内容调查](https://partner.steamgames.com/doc/gettingstarted/contentsurvey?l=schinese)填写。Windows 未做发行商签名。Mac 只做了本机临时签名，公开分发前另行安排签名和公证 |
| Steamworks | 由授权方关联本体和独立的[试玩 App ID](https://partner.steamgames.com/doc/store/application/demos?l=schinese)，核实 Windows depot、安装根目录与启动项 `DaguanyuanDemo.exe`。若单列试玩版商店页，使用该试玩内容自己的宣传片和至少五张截图 |
| 平台实测 | [本地脚本](../../../desktop/README.md#steampipe-预览)仅准备 Preview 配置。核对[上传清单](https://partner.steamgames.com/doc/sdk/uploading?l=schinese)后，使用授权账户做测试分支安装、更新及回退。对照[审核说明](https://partner.steamgames.com/doc/store/review_process?l=schinese)完成页面与构建流程，确认后再公开发布 |
