# 《大观园 · 入梦》离线试玩版原生自检

Windows 测试人员需要试玩 ZIP 和同版本的快速或一小时自检工具。开发机可以通过 npm 运行同一套检查。自检用临时存档，启动隐藏的原生游戏窗口，不接触日常游戏档，不上传结果。它不会替玩家执行 Steam 操作。

## Windows 试玩者

1. 将原名 `DaguanyuanDemo-win32-x64.zip` 和配套的 `DaguanyuanCheck.cmd` 或 `DaguanyuanCheckHour.cmd` 放在同一个本地目录。只使用从开发者处取得且来源确认的文件。
2. 快速测试双击 `DaguanyuanCheck.cmd`。工具使用系统自带的 Windows PowerShell，先检查压缩包，在独立临时目录中解压，再检查游戏程序和资源。建议预留 1 GB 临时磁盘空间。游戏会在后台运行两次，快速测试每次启动最多六分钟。要复测持续运行，可另选 `DaguanyuanCheckHour.cmd`，保持机器唤醒。它包含同一条随书路线、两路推演和九景，接着在原进程复游至少 60 分钟。首次进程最多 72 分钟，读档进程最多 12 分钟。
3. 命令窗口会显示结果及报告路径。文件名类似 `DaguanyuanCheck-0123456789.json` 或 `DaguanyuanCheckHour-0123456789.json`，优先保存在工具旁。目录不可写时尝试系统临时目录。工具结束后清理自己的临时文件。
4. 若系统策略不允许运行，或文件校验失败，请停止检查并核实版本和来源。不要以管理员身份运行，也无需更改安全策略。检查提前退出、没有报告或 `success` 不为 `true` 时均按未通过处理。
5. 双击同一验收包的 `DaguanyuanReport.html`，选择或拖入一份不超过 8 MiB 的本机 JSON。查看器核对版本、游戏 ZIP、EXE 和 ASAR 三个摘要、随书节点顺序和读档。长测另核对九景、推演轮换和逐轮计时，按游线列出最慢进入、长帧和渲染进程工作集。查看器不会执行报告里的内容，也不上传和保存报告。文件可编辑，不能用它鉴别来源。

Windows 目标是 x64，工具使用 Windows PowerShell 5.1 的 `Get-FileHash` 和 `Expand-Archive`。配套校验值用于检查版本与文件完整性，不能证明发件人身份。游戏正常运行不需要此工具。

## 发行候选包复核

从项目根目录运行。打包和校验步骤见 [桌面交付说明](README.md)。每次 Windows 压缩包有变化，都要重新生成配套检查工具。

```sh
npm run demo:verify
npm run demo:windows-check
npm run demo:smoke
npm run demo:startup
DAGUAN_DEEP_TEST=1 npm run demo:smoke
DAGUAN_ENDURANCE=1 npm run demo:smoke
```

- `windows-check.mjs` 将当前 Windows 包的 SHA-256 写进 `.deploy/steam/` 的两个检查工具，生成前再次核对 ZIP、EXE 和 ASAR。工具独立放在安装目录与 Steam depot 之外。
- `demo:smoke` 启动本机架构的发行程序，检查隔离接口、窗口状态、静音、标题页、首个实景和退出写档，再次启动时检查写档标记及游戏自动档。只有短测支持 `--fixture`。
- `DAGUAN_DEEP_TEST=1` 会增加完整随书路线。先在原著对读中翻段、跨回、重定位和回看动作，检查舞台与进度没被替换。通过正式按钮逐幕操作，查看物件、尝试推断、选择「随书」、触发手势并等待人物完成、合卷。额外保存一个手动档，导出一张留笺，换题画并检查隐去结局后没有选择和结局题名。再次启动时先点「续上前梦」，核对章末和完整行动记录，再回题页读手动档，复核幕号及行动记录。Windows PowerShell 中可先设置 `$env:DAGUAN_DEEP_TEST='1'`，运行 `npm run demo:smoke` 后执行 `Remove-Item Env:DAGUAN_DEEP_TEST`。
- `DAGUAN_ENDURANCE=1` 单独启用长测，包含上述深测并扩展到「园中拾景」。每次启动最多运行十二分钟。Windows PowerShell 可临时设置 `$env:DAGUAN_ENDURANCE='1'`，运行后执行 `Remove-Item Env:DAGUAN_ENDURANCE`。Windows 的快速工具只做深测，一小时工具同时覆盖长测。
- 自检不要求全局设置测试标志。只有专用启动参数和临时标识同时具备时，打包程序才会执行检查。两次启动均使用同一份临时档，普通用户存档目录不参与。
- npm 报告与采样图存放在 `.local/desktop/`。短测文件名前缀是 `smoke-`，深测是 `deep-smoke-`。每个布景采一帧 PNG，再为手动读档采一帧。Windows 双击工具仅保留 JSON。

## 新档启动与跨包读档

- `npm run demo:startup` 启动五组独立进程，每组用新的临时档，启动和读档各一次。报告为 `.local/desktop/startup-<平台>.json`。每组都核对首景中央亮度与重启后的存档。操作系统文件缓存不清除。隐藏窗口测试不会测到显示器实际呈现或 Steam 启动的时间。
- `DAGUAN_FROM_ZIP=1 DAGUAN_ENDURANCE=1 npm run demo:smoke` 在 Mac 用系统自带的 ditto 解压，进入带中文和空格的路径，逐文件验证并播放，移动安装目录后复核签名、清单和读档。报告前缀为 `install-endurance-smoke-`。这个步骤没有模拟互联网下载隔离标记。
- 跨包恢复测试仅供 Apple Silicon 开发机。换包前将本机可信的上一份 `DaguanyuanDemo-darwin-arm64.zip` 及 `darwin-arm64.manifest.json` 放入 `.local/desktop/previous/`。用该次构建另存的 ZIP 校验值执行 `npm run demo:recover -- "$PRIOR_ZIP_SHA256"`。旧包需支持九景长测。脚本核对包、清单与签名，等自己在临时目录拉起的旧版子进程通关并复游一圈后，强制结束该子进程。新版从另一处解压目录接续同一份测试档，排除正常退出，核对结章行动数、手动档和九景位置、视角与焦距。结果在 `.local/desktop/recovery-darwin-arm64.json`。两次构建的 ASAR 必须不同。相同游戏版本的换包结果不能外推到将来的存档格式或 Steam 更新。
- `npm run demo:metrics -- .local/desktop/soak-smoke-darwin-arm64.json` 支持长测与复游报告。核对当前清单的程序摘要和各轮采样，再按总绘制间隔数除以实际采样秒数计算平均帧率。各段 P95 的最大值只说明最慢一段的 P95。取样之外的载入耗时单列。

## 长测覆盖范围

合卷后先打开“两路推演”。分别切换三个地点、两个右路选项与当时或次日，共 12 幅。每次用当前窗口的左右画面分别检查亮度分布，避开分界线、字幕与工具栏，检查后退出，核对存档序号未变。三处各保留一张 `-compare-` 截图。黑屏检查不能判断动作、造型或构图是否合适。

1. 随书路线进入三个布景时分别持续采样。合卷后点「园中拾景」，依次往返三处布景三圈，每处每圈点一个新景名，沿游线走到目标，变焦后留景。第十次进入布景时应回到第一处，画册有九条互不重复的记录。
2. 退出并重新启动，先恢复章末，再从画册逐一回看九景。检查游线位置、视角和可留景状态。最后读取较早的手动档，检查幕号与行动记录，同时确认通关状态和画册仍在。
3. 长测使用 `endurance-smoke-<平台>.json`，额外保留第一圈三个取景位置的 PNG。中断时查看同前缀的 `-failed.json`，其中包含错误、最近完成的测量和下一步所在位置。失败时若目录中还有旧的成功报告，应以本次命令退出状态为准。成功复测会清除失败报告。

随书路线三次、漫游九次，每次记录 240 个相邻绘制帧的时间间隔。漫游采样从点景名后开始，较短的路线会包含抵达后的静止画面。工具在采样期间计数当前画布的 WebGL 绘制调用，跳过没有绘制的动画回调，间隔保留这些空闲时间。同一帧多次绘制只记一个时间点。只在自检窗口内临时计数，结束后恢复画布方法。

## 连续复游

`DAGUAN_ENDURANCE=1 DAGUAN_SOAK_MINUTES=60 npm run demo:smoke` 会在上述长测退出前追加连续复游。时间参数接受 1 至 60 整分钟，计入设置的超时。全程使用同一进程和本次测试的临时存档。每一轮重进两路推演并切换十二幅画面，每处轮换抽取一幅做左右亮度检查。然后从起点走完三条游线，每条采集 720 个实际绘制间隔，最后返回章末。工具核对读档、画册和存档序号。如果进程工作集合计超过 4 GiB，会中断并报告。该阈值只用于本机测试的资源保护。

连续复游以 `soak-smoke-` 命名，区分标准长测。报告内 `first.stress` 记录实测时长、每轮抽查画面与各段耗时和内存。最后一轮会走完，实际用时略长于设定值。剧情通关与退出重启不计入复游计时。Windows PowerShell 中通过 `$env:DAGUAN_ENDURANCE='1'` 和 `$env:DAGUAN_SOAK_MINUTES='60'` 设置同名变量。测试完成后建议移除这两项临时环境变量。

## 怎样阅读结果

| 字段 | 含义 |
| --- | --- |
| `first.launchToTitleMs` | npm 原生工具启动进程前到标题可操作且经过两次绘制回调，含进程初始化及检查接口的等待 |
| `first.titleMs` | 同一终点，从页面计时起点计算，排除进程初始化 |
| `first.stagePaintMs` | 点开始到首景就绪后再经过两次绘制回调。包含下列 stageMs |
| `first.folio`、`first.keepsake` | 原著对读复位、留笺隐去结局与 PNG 尺寸等检查记录 |
| `first.stageMs` | 点开始到首幕就绪的毫秒数 |
| `first.beats`、`first.actions` | 本路线通过的幕数、写入存档的操作数。一次模拟点击可只切换焦点，不一定记入存档 |
| `first.route[].sections` | 该处布景经历的折名 |
| `first.route[].timing` | 该布景首幕的画布分辨率和采样结果。普通深测用 36 个连续动画回调间隔估算平均帧率与第 95 百分位耗时 |
| `first.route[].frame` | 原生截图尺寸和画面中央亮度分布。接近纯色会报错，需人工确认具体画面 |
| `first.route[].gestureMs`、`nextSetMs` | 等待手势演完的累计毫秒数、前往下一布景的等待毫秒数 |
| `first.route[].longestInputMs` | 去除上述两类等待后，其余操作中最长的一次。含轮询和镜头切换 |
| `first.route[].slowestMs` | 该处全部操作中最长的一次，含演出和布景切换 |
| `first.served`、`second.served` | 游戏自有离线协议的读取量与模型名 |
| `second.ending`、`second.manualBeat` | 重新打开的章末标题和手动档所在幕号 |

以下各项仅长测提供。

| 字段 | 含义 |
| --- | --- |
| `first.garden[].from`、`set`、`readyMs` | 起始和目标布景，以及从点击到目标就绪再经过两次动画回调的毫秒数。含首次进园和随后九次切景 |
| `first.garden[].arrivalMs`、`view` | 从点景名到抵达且可留景的毫秒数，以及实际写入存档的视角和位置。最后回到起点时不再留景 |
| `timing.frames`、`drawCalls`、`idleTicks` | 有绘制的动画回调间隔数量、绘制调用数和跳过的空闲回调数 |
| `timing.fps`、`p50Ms`、`p95Ms`、`p99Ms`、`maxMs` | 平均每秒绘制帧数和帧间隔分布。百分位数取从小到大排列后向上取整的位次 |
| `timing.over33Ms`、`over50Ms`、`over100Ms` | 分别超过 1/30 秒、50 毫秒、100 毫秒的间隔数，允许 0.1 毫秒时间戳误差。长帧会同时计入所有适用档位 |
| `timing.jsHeapBytes` | 采样前和每 60 个间隔记录一次渲染页 JS 堆已用量估计，单位为字节。可能因取整、垃圾回收和共享进程而变化 |
| `os.mainRssBytes`、`os.workingSetKiB` | 取样时主进程驻留内存字节数，以及 Electron 返回的主进程、渲染进程、GPU 进程工作集，后者单位为 KiB。主进程两项有重叠，进程之间也可能共享内存，不能直接相加。GPU 进程工作集不能表示显存占用 |
| `first.contextLosses`、`second.contextLosses` | 两次启动各自观测到的 WebGL 上下文丢失次数。活动画布丢失上下文会中止长测 |
| `first.album`、`second.album`、`second.garden[].recalled` | 重启前后完整画册，以及逐个回看的景名标识与耗时 |

剧情的进程内存在每个布景采样前记录，漫游的进程内存在每次留景后和最终回到起点时记录。没有可用的内存读数时记录 `null`。帧间隔反映隐藏窗口提交 WebGL 绘制的节奏，包含计数开销，不能直接推断显示器实际呈现的帧率。长测通过仅表示这些操作与测量完成，帧率、卡顿和内存趋势需要结合硬件与相同条件下的历史记录判断。

工具会快速推进台词。运行总耗时不代表正常游玩时长。原生自检不能替代 Windows 实机、玩家体验、全屏与缩放、手动操作、不同硬件、Steam 安装与更新测试。
