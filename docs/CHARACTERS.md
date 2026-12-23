# 原著重游与推演人物模型

当前资源覆盖 **100 位出场人物、12 套分期造型，共 116 份三维模型**。贾宝玉、林黛玉、薛宝钗、王熙凤各有高低两档，另外 96 人和 12 套分期造型各有一档低模。剧目中 112 个身份有 100 个实际进入镜头。其余 12 个仅在谈论、转述或场外发声中出现，保留空模型键。分期造型沿用原人物身份。

查看[唇缝与袖口近景](../reports/characters/silk/details.jpg)、[旧版存档与本版面貌](../reports/characters/silk/comparison.jpg)、[全员头像](../reports/characters/silk/portraits.jpg)、[正侧背三视图](../reports/characters/silk/turnarounds.jpg)、[十二套分期造型](../reports/characters/silk/periods.jpg)、[表情与视线](../reports/characters/silk/expressions.png)及[提玉与抬臂试装](../reports/characters/silk/archive.jpg)。这些图来自 Blender 工作室的 CPU 渲染，场内光照、镜头和姿势会改变观感。

本轮精修沿用现有人物的脸型、眼位、身量和握持点。宽袖在肘部增加褶皱，腕口向内回折，袖里由外向内加深。云肩压边随肩形起伏，鬓角细发沿发束表面生长。口腔增加弧形内衬，压暗静止唇缝处的齿色。牙齿只做了上齿缘，口型仍用原来的开合形变，不能按单字发音。

[在浏览器实录中看脸和衣饰](../reports/acceptance/world/index.html#cast)。本版根据每套衣服的领高给颈根投一层柔和暗色，俯首时暗色沿着衣领。发丝高光、丝织纹、鼻翼、脸颊和眼角细节随距离渐隐。它们由网页材质绘制，单独打开 GLB 时可能与网页画面有别。

## 设计和证据边界

- 四位主角的身量设计值分别为宝玉 1.70 m、黛玉 1.60 m、宝钗 1.64 m、凤姐 1.65 m。四套人体底模、脸型和身份参数见 [simulation.characters.json](../config/simulation.characters.json)。[character-extras.json](../config/character-extras.json) 记录其余人物的底模选择、体形、五官、发髻、衣装及分期造型依据。身量、年龄比例、脸型、用色与纹样均属舞台设计。
- 人物采取明式衣冠的艺术改编。底模按角色再塑，皮肤、眉眼、唇色、细发和衣料使用顶点色、立体部件与局部贴图。四套底模可以派生不同的脸部几何和轮廓，仍会保留相似的手部结构和动作习惯。100 组低模面部顶点各不相同，辨认度仍需看实际镜头。
- 第十五回水溶的白冠银翼、白蟒袍和碧玉红带有文本依据。第五回警幻仙姑的翠髻和荷衣经提炼，双层衣饰、飘带走向是设计选择。第二十八回玉玦扇坠与通灵玉是两件物品，琪官腰间的松花色取互赠后的状态。
- [分期清单](../public/textures/characters/periods.json)记录各回原文文件、SHA-256、改编说明和所用资产。44 位配角的出场章回来自[角色表](../data/canon/repertory.json)，相应 GLB 在[配角清单](../public/textures/characters/extras.json)中带有 `sourceTexts`。出场记录只能证明角色与该回有关，无法证明每处服装细节。文学证据、服装设计和调度位置分别维护。

### 新增 28 人的造型依据

[面貌与身量对照](../reports/characters/silk/appearance.jpg)把近景头像与按设计身高缩放的全身像并列，另列贾宝玉、贾兰供比较。造型配置中的 `appearanceEvidence` 有 37 处原文摘录。每条记录章回、段号和原句。标题段记作第 0 段，核验时保留底本原字形。

- [第一百十五回](../data/canon/corpus/chapters/115.txt)明写两位宝玉相貌身材相同。两人共用颌骨、鼻梁和眼眶的塑形，均按 1.70 m 制作。甄宝玉以略收的眼神和嘴角、青冠与月白衣区分，身上没有贾宝玉的通灵玉。
- [第六回](../data/canon/corpus/chapters/006.txt)点明板儿五六岁。[第二十四回](../data/canon/corpus/chapters/024.txt)写贾琮疏于梳洗，[第五十三回](../data/canon/corpus/chapters/053.txt)写他在祭祖时献帛。按出场场景分别设计板儿的枣红绳小髻、补丁短袄与贾琮的青冠小礼服。二人设计身高分别为 1.08 m 和 1.26 m，脸颊、下颌、头身比与肩宽也分别调整。
- [第五十八回](../data/canon/corpus/chapters/058.txt)交代戏班去向与行当。[第六十三回](../data/canon/corpus/chapters/063.txt)写芳官的三色水田袄、柳绿巾、水红裤、左右耳不同的饰物，次日又写短发改妆。本版取短鬓束顶与三色拼缎作为辨认线索，延用到第六十回属于跨回演绎。文官用双髻，藕官用低辫，三人着日常衣装。
- [第七十三回](../data/canon/corpus/chapters/073.txt)写傻大姐十四五岁、面阔脚大。[第九十三回](../data/canon/corpus/chapters/093.txt)写包勇肩背宽、浓眉长髯。前者调整脸宽和布鞋，后者用宽肩短褂、绑腿与长髯。夏守忠、贾敬、贾代儒、西平郡王的冠帽轮廓依传旨、主祭、塾师、奉旨到府等场面分别设计，不能用作服制考据。

### 分期造型

下表采用 [models.json](../reports/characters/silk/models.json) 的 Y 轴向上静止姿势，单位为米。眼高取眼球旋转中心，头顶取头皮最高点，全高含发饰。镜头对准眼睛时优先使用眼高，身量设计值只用于确定根节点缩放。

| 文件键 | 出场与设计 | 设计身高 | 眼高 | 头顶 | 全高 |
| --- | --- | ---: | ---: | ---: | ---: |
| `daiyu-early` | 第 3 回初入荣府。第 7 回解九连环沿用低鬟浅青衣 | 1.285 | 1.162 | 1.288 | 1.301 |
| `baoyu-formal` | 第 3 回初见冠带。第 7 回秦钟见金冠绣服，共用款式与配色属改编 | 1.360 | 1.243 | 1.357 | 1.415 |
| `baoyu-home` | 第 3 回换装后的红丝束辫、银红袄、松花色裤。第 7 回宫花一场沿用家居装属改编 | 1.360 | 1.243 | 1.357 | 1.372 |
| `xiangling-early` | 第 4 回门子所说的眉心痣与年貌，第 7 回送宫花时的香菱 | 1.440 | 1.295 | 1.398 | 1.436 |
| `baoyu-snow` | 第 120 回雪中四拜，光头、赤足、大红猩猩毡斗篷。剃发外观与裁片属改编 | 1.700 | 1.546 | 1.660 | 1.660 |
| `zhenshiyin-dao` | 第 103 回草庐道士，结合第 120 回重逢确认身份。道袍、发髻与用色属改编 | 1.710 | 1.557 | 1.672 | 1.739 |
| `baoqin-winter` | 第 49、50 回凫靥裘，雪坡候人时明写此裘 | 1.560 | 1.413 | 1.515 | 1.531 |
| `daiyu-winter` | 第 49 回踏雪赴稻香村，红羽纱鹤氅、白狐里和雪帽 | 1.600 | 1.441 | 1.565 | 1.592 |
| `xiangyun-winter` | 第 49 回脱外褂后的秋香短袄、水红内层与五色宫绦，保留昭君套 | 1.620 | 1.467 | 1.573 | 1.630 |
| `baochai-winter` | 第 49 回稻香村所穿的莲青斗纹鹤氅 | 1.640 | 1.487 | 1.594 | 1.616 |
| `jialian-ceremony` | 第 65 回五更拜堂，贾琏素服 | 1.730 | 1.575 | 1.692 | 1.749 |
| `youerjie-ceremony` | 第 65 回五更拜堂，尤二姐簪花新衣 | 1.610 | 1.458 | 1.563 | 1.645 |

**五更拜堂的衣装**

[第六十五回](../data/canon/corpus/chapters/065.txt)第 1 段写贾琏穿素服，尤老娘见二姐衣装、头饰焕然一新。只为这一场换装，保持二人的常规脸型、设计身量和动作关节。贾琏去掉官服的金边与团纹，改用灰白交领袍、青灰束带和素巾发髻。尤二姐由低髻换簪花高髻，外层加长，沿前襟和后片缀梅枝。原文未指明绯色或金饰，颜色和剪裁是舞台设计。见[换装前后对照](../reports/characters/silk/ceremony.jpg)。

**冬装依据与使用范围**

- [第四十九回](../data/canon/corpus/chapters/049.txt)第 13 段写宝琴的金翠斗篷。香菱猜是孔雀毛，湘云说明是野鸭头上的毛。第 20 段写宝琴在烤鹿肉时披凫靥裘。[第五十回](../data/canon/corpus/chapters/050.txt)第 114 段再写她披裘站在山坡上。模型以青翠和金线表现羽光，刺绣形状属改编。
- 第四十九回第 15 段分别交代黛玉、宝钗、湘云的衣着。黛玉踏雪时穿红氅，青金闪绿如意绦和红靴取自此段，雪帽配色为设计。湘云脱去大毛外褂后露出窄袖短袄，保留昭君套及简化绣龙是设计选择。宝钗的莲青色阶和斗纹用交错色线表现。
- 湘云次日烤鹿肉时的穿着，以及第五十回联句、观梅、手炉等镜头的衣装延续，均属舞台改编。联句时黛玉不用踏雪款。宝玉第 120 回雪中四拜款有剃发、赤足等情节特征，不能用于这两回。
- 清单中的 `clothingEvidence` 以本地校本双换行分段，标题块为第 0 段。复验时按章回 SHA-256 和引文逐条比对。角色的头颈、眼球、四肢、书笔及握持点沿用本人常规低模的静止坐标。衣袖随骨骼运动，披风后幅为静态裁片。

### 资产与许可

- MakeHuman Community 的 HM08 网格、形变和眼睛资源按 CC0 使用，固定版本 `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`。详见 [MakeHuman 来源和哈希](../assets/characters/makehuman/provenance.json)。
- MPFB 工具固定版本 `3edf9df0551765be43563d047888cf7877eb89b4`。工具采用 GPL，项目打包的生成底模及所列系统素材采用 CC0。详见 [MPFB 来源和哈希](../assets/characters/mpfb/provenance.json)。Blender 官方头模只作比例参考，见[候选素材记录](../references/characters/blender-heads/README.md)。
- Style3D CG（@Style3DMeta）的站姿作品 *Ming Dynasty group embroidery horse skirt set* 按 CC BY 4.0 使用。提取衣裙后做了减面、配色、贴图缩放、体形适配和袖片重建。适用范围为黛玉、宝钗、凤姐的高低模、相应头像、黛玉早期造型、黛玉及宝钗冬装内层。坐姿织金马面裙套装保留作纹样和衣褶参考。详见[署名与作品链接](../assets/characters/style3d/ATTRIBUTION.md)及[来源哈希](../assets/characters/style3d/provenance.json)。
- 其余 96 位配角的衣装和头饰由脚本生成。许可清单、人物源模型和头像的衍生哈希受 [sync_character_manifest.py](../blender/sync_character_manifest.py) 检查，刷新范围限于 [assets/manifest.json](../assets/manifest.json) 中的三条人物来源记录。交付模型、共享贴图和小头像另有逐文件清单。

## 接入约定

- [主角清单](../public/textures/characters/manifest.json)、配角清单和分期清单指向自带纹理的 `public/models/characters`。运行时模型位于 `public/models/characters-stream`，低模命名为 `{人物 ID 或时期键}-low.glb`，高模为 `{人物 ID}.glb`。Draco 解码器和共享纹理均在本站。[交付清单](../reports/characters/silk/character-delivery.json) 记录每份 GLB 依赖的贴图、源文件和交付哈希。
- `blender/simulation_characters.blend` 保存四位主角的高低模、内嵌贴图及工作室灯光。存档低模节点有 `__low` 后缀，导出的高低模共用相同节点名。根节点 `extras.agentId` 和 `extras.actorName` 保存原 ID 和本名。分期造型另有 `periodVariant` 和 `periodHeightM`。附着手持物时应先把世界坐标换算到角色局部空间，避免再次缩放。
- 每份模型都有独立的头颈支点、左右眼球旋转中心及 14 个形变通道。脸部有 `blink`、`speak`、`sorrow`、`smile`、`surprise`，睫毛随眨眼和三个情绪通道变化，眉毛随三个情绪通道变化，左右手各有 `grasp`。渲染端应同步同名通道。两眼朝向由独立节点控制。
- 每人有一副五关节衣袖骨架。肩头与躯干混合权重，袖口随前臂运动。宝玉默认、金冠和家居款均有 `baoyu_pendant`。其子节点 `baoyu_pendantJade` 包含玉、挂扣和下穗，`baoyu_pendantCord` 包含项绦与串珠。提玉可绕玉扣旋转，整件摘下时隐藏父节点。雪中四拜造型省去玉饰，左右足独立。
- 衣袖通过蒙皮变形，斗篷、披肩、长发和飘带没有实时布料碰撞。大幅抬臂、极端俯身或连续转头可能穿插。四拜宜让上臂贴近身体，肘部轻屈。合并强情绪、口形和极端视线时仍需检查近景。

## 本版检查结果

[文件统计](../reports/characters/silk/payloads.json)按每组 GLB 加该组实际引用的去重贴图计算。各行共享文件有重叠，不能相加。这里的 primitive 数是 GLB 网格分组数，场内实际绘制次数还受可见性、阴影和额外渲染影响。

| 组别 | 文件数 | 三角形 | primitive | 含贴图字节 |
| --- | ---: | ---: | ---: | ---: |
| 四位主角低模 | 4 | 204,922 | 95 | 2,278,289 |
| 四位主角高模 | 4 | 603,201 | 95 | 7,871,953 |
| 其余低模 | 96 | 3,465,800 | 1,926 | 40,446,979 |
| 常规低模合计 | 100 | 3,670,722 | 2,021 | 42,660,261 |
| 分期低模 | 12 | 516,055 | 248 | 5,747,495 |

- [同口径对照](../reports/characters/silk/core-low-comparison.json)以本地提交 `91da355` 中四位主角低模为基线。文件与去重贴图从 4,430,757 B 降至 2,278,289 B，减少 48.6%。纹理按 RGBA8、不计多级纹理估算，从 48,562,176 B 降至 6,619,136 B，减少 86.4%。这些数字只反映人物资产，无法直接推算首屏时间、缓存命中率、实际显存或手机帧率。
- 四套冬装交付 GLB 合计 1,989,852 B，单份 418,760 至 552,036 B，每份 38,264 至 54,102 三角形。计入去重贴图后共 2,188,743 B，全部贴图沿用常规角色的资源。校验脚本将冬装的根节点、16 个动作节点的静止世界矩阵及左右手握持点与本人低模逐项比对。
- 两套拜堂衣装的交付 GLB 分别为 378,264 B 和 515,792 B，共 894,056 B，复用两张既有贴图。除上述动作对照外，还核验中性脸顶点与本人低模完全一致、衣装和发型几何均有变化，且贾琏的素服没有金饰或玉饰。
- 新增 28 份交付 GLB 共 11,704,832 B，单份 365,868 至 482,468 B，30,115 至 41,760 个三角形，最多 21 个 primitive。每份只引用既有的眼睛和衣料贴图。这个增量指全部新角色的文件总和，单场开销由实际调入的人物决定。
- 共 17 张共享贴图。100 张 144 × 144 透明 WebP 列表头像共 425,234 B，平均约 4,252 B。逐张来源与哈希见[小头像清单](../reports/characters/silk/character-portraits.json)。[35 与 90 像素身高对照](../reports/characters/silk/scale-35-90.png)用于远景检查。35 像素时相近衣色的人物仍容易混淆。
- 116 份源 GLB 和交付 GLB 已分别解码并核对矩阵、数据、贴图和骨架。所有低模单份至多 54,765 三角形，最多 24 个 primitive。按检查脚本内的固定抬臂姿势，肩峰顶端 40 mm 范围最大上移 0.30 mm，袖口对腕部的最大偏差 12.50 mm。此项覆盖指定姿势，不能保证任意动作都无穿插。
- `linedCuffs` 核对 232 个袖口。沿前臂在回折处向内取 1、4、7、9 mm 四圈，检查是否逐圈收紧、变暗并跟随前臂。另用[晨读翻书测试](../tests/repertory-page-turn.test.ts)的 121 个时点核对黛玉抬腕姿势，低模和高模离书边的最小间隙都超过 8 mm。这里取变形后的袖片顶点到书本包围盒的距离，与上一项的腕部中心偏差是两个指标。
- `oralIncisorSamples` 在头部局部坐标中，以 1 mm 间隔从正面采样嘴周 56 × 36 mm。只计无遮挡且线性红色通道大于 0.18 的齿缘，皮肤不参与计数。静止时全部 116 份模型合计 0 处，说话和大笑时各份均能采到齿缘，唇缝中央均有表面遮挡。这里只检测几何与顶点色，不代表所有斜拍角度、实时灯光和表情组合的效果。
- [逐人测量](../reports/characters/silk/models.json)的 `castMeasurements` 覆盖 100 个常规低模的眼高、头顶、双手、指尖、鞋长及鞋底。板儿与贾琮的实际眼高分别约 0.990 m 和 1.153 m。两个宝玉的中性脸各有 4,499 个解码顶点。双向计算两组顶点到对方最近顶点的距离，最大值约 0.985 mm，记录为 `baoyuFaceDistanceM`。
- 图册合成前检查 100 人各四张、12 套分期造型各三张全身源图，共 436 张。逐行检查人物轮廓是否被画面截断或出现整行透明的缺口，局部穿插仍需结合正、侧、背面和场内演出复核。
- Blender 4.5.9 的 glTF 导出器在本机生成冬装时仍输出矩阵运算的除零、溢出和无效值警告。本批模型解码后的坐标、形变与权重通过检查。单独重建分期款时，散件的顶点顺序可能改变，原六款实测节点世界矩阵及排序后的世界坐标一致。哈希应随每批实际输出更新。

## 重建与复验

在仓库根目录执行。常规重建使用本地预处理的人体和衣装数据，人物生成器不覆盖园林的 `Manual_Adjustments`。以下完整流程会刷新正式人物资产。只检查现有源 GLB 可单独执行 `npm run models:characters:check`。

```sh
export BLENDER_BIN="$(node --input-type=module -e "import {blenderBin} from './scripts/pipeline.mjs'; console.log(blenderBin())")"
GARDEN_CAST_INSPECTION=1 GARDEN_CAST_TURNS=1 \
GARDEN_CHARACTER_VIEWS=portrait,face,full,turn,blink \
  conda run --no-capture-output -n daguanyuan npm run models:characters
npm run models:character-delivery
npm run models:characters:check -- --delivery
node scripts/report_character_art.mjs --mobile --turns --periods --history --baseline=91da355
```

`--delivery` 会额外核对 116 份运行模型的每个节点、世界矩阵、解码数组、共享贴图和许可记录。单人试装的图片及临时 GLB 输出到 `.local/cast`，不会替换正式资产。用 `GARDEN_CHARACTER_PREVIEW=baoyu-snow` 等时期键也可单独预览。近景、表情板和存档试装需要额外渲染，沿用上一步的 `BLENDER_BIN`。

```sh
for id in daiyu baoyu baochai wangxifeng; do
  GARDEN_CHARACTER_PREVIEW="$id" GARDEN_CHARACTER_VIEWS=seam,talk,beam,wrist,sleeve,drape \
    conda run --no-capture-output -n daguanyuan npm run models:characters
done
for id in daiyu qingwen wangxifeng; do
  GARDEN_CHARACTER_PREVIEW="$id" GARDEN_CHARACTER_LOW=1 \
  GARDEN_CHARACTER_VIEWS=face,sorrow,smile,laugh,surprise,glance,look \
    conda run --no-capture-output -n daguanyuan npm run models:characters
done
conda run --no-capture-output -n daguanyuan "$BLENDER_BIN" \
  --background --disable-autoexec blender/simulation_characters.blend \
  --python-exit-code 1 --python blender/inspect_character_archive.py
node scripts/report_character_art.mjs --details --expressions --archive
```

已有完整模型且脚本与配置哈希匹配时，用 `GARDEN_CHARACTER_PERIODS=winter` 只重建四套冬装，`GARDEN_CHARACTER_PERIODS=ceremony` 只重建两套拜堂衣装。改用 `1` 则重建十二套分期款。分组重建会先核对通用生成器、配置、依赖及其余款式的文件与章回哈希，保留其余资产。若改动影响常规角色的配置或生成逻辑，须重建受影响的模型。单独重建后仍要更新交付清单。

本轮 116 份模型均由同一版生成器重建。主体、配角和分期三份清单分别记录生成器、依赖、配置和输出文件的哈希。以后只重建部分分期造型时，合成完整图册仍需 `.local/cast` 中其余各款的试装图。

```sh
GARDEN_CHARACTER_PERIODS=winter conda run --no-capture-output -n daguanyuan npm run models:characters
npm run models:character-delivery
npm run models:characters:check -- --delivery
node scripts/report_character_art.mjs --periods
```

如需重做人体底模，将固定版本的 MPFB 放在 `.tools/mpfb2`，运行 `conda run --no-capture-output -n daguanyuan npm run models:characters:bases`。重做衣装预处理需要 `.local/characters-ming-20260927/style3d-standing.glb`，运行 `conda run --no-capture-output -n daguanyuan npm run models:characters:clothing`。对照原始许可和来源更新哈希后，再执行完整流程。前端、数据和正式构建由 `npm run verify` 和 `npm run build` 另行验收。

## 旧版设计沿革

以下保留早期形制参考与参数调整过程，当前资产口径以上文和现行脚本为准。

### 明式衣冠核对（2026-09-27）

角色采用明式衣冠的艺术改编，不把《红楼梦》的文学年代或人物肖像当作已考定史实。国博《中国古代服饰文化》展中的明代金丝䯼髻，以及国博「楼阁人物金簪」对明代整齐髻发、金花压鬓的说明，作为髻罩和簪饰的形制依据：

- https://www.chnmuseum.cn/portals/0/web/zt/202102gdfsh/
- https://www.chnmuseum.cn/zp/zpml/kgfjp/202209/t20220905_257246.shtml
- https://www.dpm.org.cn/explode/others/255353.html

宝玉保留完整前额发际、顶髻、小冠与横簪；黛玉为双侧低髻，宝钗为后盘髻，凤姐为紧凑䯼髻与金簪。未采用剃额辫发、两把头、大拉翅、旗装、马蹄袖或朝珠。女性衣裙来自明确标注 Ming Dynasty 的授权素材，属于明式上衣、马面裙组合；不是复刻某件出土衣物。

宝玉衣袖已改为单个肩至腕的连续蒙皮网格，肩部与躯干混合权重，肘部约 17 cm 范围平滑过渡。袖口仅为同一网格上的缘边，不再分别用上臂、前臂两节圆筒构造。长袍增加纵向垂褶与细密暗纹；袖部褶皱收敛，避免夸张膨胀。检查脚本同时验证高低模的连续衣袖、骨骼和权重。

头颈修正 v5：颈部过渡范围内平滑缩短 28 mm、后移 18 mm，头、五官与附属物整体随动，肩与衣领锚点保持固定。取消低情绪的固定低头；阅读/写字俯角由 0.19 rad 降至 0.075 rad，谈话点头幅度降至 0.02 rad。人物特写的取景高度同步下移，新增四人的侧面渲染用于检查头颈与肩线。

面部修正 v6：移除固定单一族裔宏预设，按角色调整椭圆/圆润轮廓、下颌支撑、眼部开合和鼻部比例。衣领收缩范围限制在颈根，生成与 GLB 检查均验证面部顶点未受衣领挤压。Blender 官方 CC0 头模仅作比例参考，生产拓扑仍为 MPFB；候选资源、许可与提取资产见 `references/characters/blender-heads/README.md`。

#### v7 脸型比例
按用户反馈增加 MPFB 头部纵向与下颌高度形变；宝玉、黛玉、宝钗、凤姐分别使用 0.40/0.45/0.32/0.42 的头部纵向目标权重和 0.20/0.22/0.18/0.20 的下颌高度权重（不是尺寸百分比）。保留各人原有五官差异、明式衣冠与 v6 的面部保护。

#### v8 头颈连接
缩颈变形仅在原颈部关节以下 85 mm 过渡，面部与下颌保持同一平移；整体下移 25 mm、后移 34 mm。颈部裁切依据原始人体坐标，颈根适配以 HM08 第 791 顶点的下巴标志点为边界，并平滑非面部顶点。删除独立浅色遮缝领圈，使用头部同一连续网格和肤色贴图的脖子深入衣领。原有明式服装领口同步降低。四位人物下巴进一步加长、收窄。

#### v9 回调与垂手
头部最终后移量为 26 mm（相对 v8 向前回调 8 mm）。双手静止时旋转至掌心朝内、手指向下；网页动画缩小站立外展与前臂前摆，持物动作保留原有手部方向。

#### v10 颈部倾角
通过独立 neckMount 绕衣领固定连接点纠正颈部前倾 6°，坐标为人体颈部关节下方 50 mm、后方 10 mm；头部动作在其子节点播放。接口不随倾角调整平移。

#### v11 独立人物面貌与后续扩展

每位人物在 `config/simulation.characters.json` 中拥有独立的 `anatomy.identity` 设计说明和 `anatomy.targets` 几何参数，不按性别共用同一套脸部参数。当前设计属于艺术诠释：

| 人物 | 脸型 | 主要区别 |
| --- | --- | --- |
| 宝玉 | 较短椭圆脸 | 男性下颌较宽，眉稍厚，鼻翼略宽 |
| 黛玉 | 长窄脸 | 下颌收拢，面颊较瘦，鼻唇较窄，眉较纤细 |
| 宝钗 | 短圆脸 | 面颊丰满，下巴较圆，眼形较圆，嘴唇较饱满 |
| 凤姐 | 中等偏长菱形脸 | 颧骨较鲜明，扬眉，鼻形和唇峰较利落 |

新增人物的面部建模入口：先填写身份说明，再分别设定头型、下颌、眼、眉、鼻、口、面颊目标；目标使用固定版本 MPFB 的资源路径，生成器检查文件存在及权重范围。`anatomy.gender` 决定男女基础人体和皮肤资源，不再按“是否宝玉”决定面部材质。`face.brow`、`face.browThickness` 控制眉色与粗细；`anatomy.neckDrop` 用于短脸与长脸各自的颈部适配，衣领固定支点与倾角修正保持共用。

运行人体生成、人物生成和模型检查后，`assets/characters/mpfb/generated/measurements.json` 记录眼至下巴距离、眼距与面颊宽度。验收检查长短脸比例跨度及独立身份说明，并结合同机位四人对照图判断实际可辨识度。新增完整可游玩角色还需接入人物数据、服饰发型和运行时角色列表；本节提供面部资产的扩展约定。
