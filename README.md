# 大观园 · 入梦

[从怡红院的一声叩门开始](https://daguanyuan.inspiralai.com/#story=knock)。门外是黛玉，门里是晴雯。你替一个人答的话，换一个人再听，未必还是原来的意思。两卷故事可以在网页直接玩完。

[在线游园](https://daguanyuan.inspiralai.com/) · [翻卷选戏](https://daguanyuan.inspiralai.com/#entry-book) · [展开园图](https://daguanyuan.inspiralai.com/#entry-map) · [回话](https://daguanyuan.inspiralai.com/#if=reply) · [寒塘寻鹤](https://daguanyuan.inspiralai.com/#sight=aojingxiguan) · [隔门听声](https://daguanyuan.inspiralai.com/#journey=threshold) · [轻量阅读](https://daguanyuan.inspiralai.com/reading.html)

当前版本以网站为入口。开场题字出现时就能选具体卷目，或在园图点选[滴翠亭](https://daguanyuan.inspiralai.com/#atlas=dicuiting)等十五处园景。第一次来点「入戏」。从题帕、结社一直走到晴雯的去留，或在海棠社散后带着前情另开一条推演支线。两卷和散社后的四轮本地对话无需口令。点「原文」对读，点「前尘」重选。详见[玩法与原著依据](docs/world/THREAD.md)。服务器部署与回退见 [DEPLOYMENT.md](docs/DEPLOYMENT.md)。

![黛玉来到怡红院门外，可亲手叩动门环](reports/acceptance/garden-thread/gate.webp)

## 循迹入戏

- **十二卷**串起 15 处园景、29 回中的 51 场选演，共 111 个园中镜头。每场有一个线索，可以先猜再看，也可以看完答题。答对可收一枚行笺。分享卷册只带卷名，进度保存在本机。
- **步游**沿 15 条路线看院门、窗下、案头和水岸。可以从院中入戏，散场后再沿来路走。打开“园图”可换一处看戏，或从原著线索出发，寻找 15 处景物。留景后可以保存带原文的景笺，点“对读原文”查看出处。
- **如果**有 11 处可以另演，22 种选择均有明确的虚构标记。可以比较两种结果，再回到原著下一镜。试演不改主世界。其中《回话》从怡红院门外演到潇湘馆案前，两次选择有四种收尾。

[亲历两卷与实景记录](docs/world/THREAD.md) · [园中旧版玩法](docs/world/UPGRADE.md) · [浏览器验收](reports/acceptance/website/README.md)

## 园中看戏

[早期实录和对照](reports/acceptance/world/index.html) · [园中看戏短片](reports/acceptance/world/garden.mp4) · [黛玉晨读试镜](reports/acceptance/world/morning.mp4)

- **原著重游**提供 120 回全文和 233 场选演。可从下划线读到对应的镜头，切换人物、全文和场次。后 40 回标为程高续回。[逐回选段](reports/acceptance/repertory/CHAPTER_COVERAGE.md)记录文本覆盖。
- **人物谱**列出 112 个身份，100 人有可入画的模型。选人物可直达本人出场的镜头，另列画外声与仅提及。服饰和骨骼见[人物模型](docs/CHARACTERS.md)。
- **园林漫游**的 15 处院落可以就地看戏。选潇湘馆可看香菱拜师、揭出旧帕的来历，或单独观看原创小景《潇湘晨读》。[园中日常与美术说明](docs/SUNWEN_STYLE.md)区分原文和游园编排。
- **世界推演**保留四人的持续状态。另有 16 位配角可按第 80 回末的前情选作关注人物，详见[出场条件](docs/CONTINUATION.md)。

最初的[三维评估](docs/world/3D-PLAN.md)、[改造前的 11 张截图](docs/world/3D-REVIEW.html)、[世界设计](docs/world/DESIGN.md)和[选题互动册](docs/world/WORLD.html)作为设计依据保留。资料和验收页含剧透。

## 园林重建

15 处景点使用一份连续的地形、水岸、道路和位置配置。按《图文索引.html》P01、P02 中的总平面与鸟瞰图重构了中央省亲组群、绕水及两侧院落，核对了门后翠嶂、沁芳桥亭、藕香榭跨水接岸和凸碧—凹晶的高低邻接。模型、水面、园图和导览共享几何配置，也可独立俯瞰。详见 [空间重构依据](docs/SPATIAL_RECONSTRUCTION.md)。

园中的灰青瓦、朱红与石绿彩绘、粉墙和淡金装饰取色于孙温《红楼梦》绘本。层叠花木以青绿为底。青石院坪、卵石小径、苔地和湿润水岸取代大面积裸土。八类树形的近景三维网格与远景烘焙来自同一可编辑模型。图录展示 15 幅绘本原图，可跳转到对应三维景点，详见 [孙温美术依据](docs/SUNWEN_STYLE.md)。

实时模型尚未达到参考图的照片级效果。布局、背面结构、尺度及色彩是美术解释；书中明确的景物与陈设另列原文证据。当前不是参考图逐像素复刻，也不是历史建筑测绘复原。

## 独立样章归档

[《门里没听清》](docs/world/demo/README.md)是另存的离线样章，取材第二十六至二十八回。当前主线为网站，不发布桌面游戏。[实机预告](reports/acceptance/steam-demo/teaser.mp4) · [验收记录](reports/acceptance/steam-demo/index.html) · [前期评估](docs/world/STEAM-REVIEW.md)

## 启动与构建

大型 Blender 场景、源资产及历史文件通过 Git LFS 保存。首次克隆仓库后，先运行 `git lfs install` 和 `git lfs pull`，取得完整文件。

**macOS / Windows 换机与多人协作请从 [迁移与协作说明](docs/MIGRATION.md) 开始。** 全部现用建模素材随仓库提供；工具安装包、可选历史素材的下载入口及校验信息也在仓库内。

```powershell
npm ci
npm run dev
```

浏览器打开终端地址。已附带模型，普通启动无需 Blender。正式构建使用 `npm run build`，`npm start` 从 `dist/` 提供 HTTP 服务；不能用 file 协议双击 HTML。

需要运行素材处理、建模或打包脚本时，先安装完整 Python 依赖：

```powershell
python -m pip install -r requirements-dev.txt
npm run materials:check
npm run models:portability
```

以下是主动重建流程，会重新生成对应文件；接续已有模型时，从已提交的母场景开始编辑即可。原有 `assets:fetch` 会重新整理来源清单，首次克隆不需要运行它。

```powershell
npm run content:prepare
npm run textures:bake
npm run models:build
npm run models:verify
npm run models:optimize
npm run spatial:check
npm run build
```

完整资产重建需要 Node、Conda 环境中的 Python（requests、beautifulsoup4、Pillow、numpy）与 Blender。Windows 已验证 Blender 4.5.9 LTS；可用 `BLENDER_BIN` 指定另一安装路径。模型优化通过独立进程完成解码和验证，再原子替换，避免 Windows 映射文件锁。

## 世界推演 / IF

从导航进入“世界推演”，在现有三维园林中运行宝玉、黛玉、宝钗与王熙凤。支持自然语言 IF、持续计划与消息打断、沿既有道路进入四处庭院、对话与个人记忆、玩家托付、人物追问、消息传播图、主世界/IF/历史线切换、同 Tick 对照、自动推演、暂停、快照恢复和本地存档。可切换临场与沉浸模式，导出带实际事件依据的纪要。在页面顶部填写访问口令并解锁一次，当前浏览器会记住，推演、IF、交谈和作画共用；实际 API 密钥仅配置在服务器。主世界统一从第80回结束开始，前八十回版自由创作，程高本和癸酉本按对应正文逐回演绎。推演内容均为虚构，与原著资料分开。

### 亲自入局

1. 进入“世界推演”，点击场景人物旁的“交谈入局”，或手记中的“入局互动”。
2. **与他交谈**：自由输入，可叙话、宽慰或直言。人物只看自己的记忆与最近四轮对话；回应即时存档，不推进时辰。默认调用服务器进行真实交谈。
3. **临场抉择**：根据当前情境选择怎样回应。可以先“从此刻另开一线”，再尝试不同安排；选择留下快照，可回到选择之前。
4. **邀人小聚**：选已有庭院，邀请两到四人联句或品茗。点击“继续这场小聚”，单独推进人物沿园路赴约，不增加小说续演回数；到齐并完成活动后才留下共同记忆、改变相互信任。

新流程验收：`npm run test:simulation:participation`。真实交谈验收另设 `PARTICIPATION_MODEL=1`，会使用当前服务配置发出两次模型请求。

使用与扩展见 [推演系统说明](docs/simulation-engine.md)，两项目源码研究与机制落地见 [OpenStory / MiroFish 对照](docs/simulation-reference-study.md)。启动页面后运行 `npm run test:simulation` 验证完整浏览器链路。

## 游园操作

- 步游时按住 W / S 前进或后退，A / D 转向，也可用方向键。拖动画面环看，按 F 转回前路，按 M 看园图。手机可按住前进、后退或拖动步游进度条。
- 按 H 或点相机取景，再点“留影”保存画面。园中环境声和演出音效分别开启。
- 拖动旋转，滚轮缩放，右键平移；手机支持触摸旋转及双指操作。
- 点击画布名签、索引或小地图进入景点；“俯瞰”查看统一布局，“院落全貌”“屋内陈设”“剖视结构”分别控制对应视角。露天景点不显示不存在的屋内视角。
- 晨光／月夜切换照明；园景图录支持放大、左右切换和进入三维景点，载入失败可重试。
- 人物、回目及事件联动原文来源；设置中提供防剧透与阅读进度。
- 三条导览沿道路图行进，每站停留约 5 秒；可暂停、继续、前后站或退出。它们是策划路线，并非原著完整人物行迹。
- 手机默认轻量模型、DPR 1、低分辨率反射及按需渲染；选择地点后加载独立手机分区。
- 游园可选择「园中日常」。当阅读进度允许时，日间 8 处、夜间 5 处有短动作。季节、时段与镜头只影响展示。
- 实测数据见[加载与复访](docs/world/UPGRADE.md#加载与复访)。离线查看验收页时请保留同目录中的视频、样式、脚本和 `gallery` 文件夹。

## 交付文件

| 路径 | 内容 |
|---|---|
| `blender/daguanyuan_master.blend` | 15 景点可编辑母场景，保留 Manual_Adjustments |
| `config/garden.layout.json` | 统一位置、道路、湖岸与镜头配置 |
| `blender/reference_scene.py` | 母场景生成入口 |
| `blender/reference_world.py` / `reference_craft.py` | 地形、园林、屋面和陈设构件 |
| `blender/spatial_world.py` / `interior_craft.py` | 本轮连续地形、接岸桥廊、省亲组群与室内细节 |
| `public/models/` | 当前总览、地点分区、植被原型与全部配套 GLB；数量由迁移检查实际统计 |
| `assets/source/` / `assets/processed/` | 原始模型、PBR 贴图、HDRI、植被与处理后的建模素材 |
| `assets/textures/shared/` | 归档 GLB 使用的共享贴图，来源记录在 archive-provenance.json |
| `public/textures/shared/` | 按内容哈希共享的本地材质贴图 |
| `public/art/` | 15 幅孙温绘本原图与缩略图，本地 WebP 及来源、哈希记录 |
| `output/imagegen/daguanyuan-reference-20260910/` | 历史 AI 参考档案，已退出当前建模依据与网页图录 |
| `references/sunwen/` | 固定上游版本的 42 幅孙温原图、203 图目录及来源校验 |
| `config/garden.sunwen.json` | 孙温绘本建筑配色、树形和疏密规则；详见 [美术依据](docs/SUNWEN_STYLE.md) |
| `data/canon/` | 基础园景索引含 15 地点、13 人物、22 事件、46 来源、3 导览。剧目、人物谱与分镜另见 `repertory.json`、`garden-shots.json` 和同目录的校本 |
| `assets/manifest.json` | 外部资源许可、来源、原文件和衍生哈希 |
| `reports/acceptance/` | 数据、模型、浏览器、性能及部署检查记录 |

重建仅替换生成集合，手动改动应保存在 `Manual_Adjustments`。当前母场景和 `reports/checkpoints/r13-before/`、`reports/checkpoints/r14-before/` 已在 GitHub / LFS。旧机器 `.checkpoints/` 中更早的临时备份不属于当前开发依赖；迁移检查和现用素材无需读取它。历史潇湘馆样板也已保留。

运行 `npm run typecheck`、`npm run lint`、`npm test`、`npm run verify`、`npm run test:e2e` 检查代码与交互；`npm run models:verify` 还会重开母场景并沿道路对实际地形做三维射线采样。性能方法和局限见 [PERFORMANCE](docs/PERFORMANCE.md)，部署见 [DEPLOYMENT](docs/DEPLOYMENT.md)，视觉边界见 [KNOWN_ISSUES](docs/KNOWN_ISSUES.md)。
