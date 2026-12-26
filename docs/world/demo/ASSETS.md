# 《门里没听清》人物与三维布景来源

**六位角色均有可核对的制作来源。黛玉和宝钗的衣裙含 CC BY 4.0 素材，公开试玩包必须保留服饰署名、作品及许可链接、改编说明。** 已在[随包署名](../../../assets/demo/CREDITS.txt)列出。其他四人的服装由项目脚本制作。六人实际共用九张贴图。

2026 年 12 月 26 日复核的独立样章包含 6 份高模、9 张共享纹理、2 份舞台 GLB，共 17 个文件、11,024,643 字节。项目的旧水岸模型已从本次包中移除。包内文件、署名、来源清单和本机原始下载归档均通过下方对应检查。此处只统计上述资源。配乐、题画、字体、数字文本、程序依赖和发行权归属另行核对。以下是制作证据和技术检查结果，无法替权利人或 Steam 作发行承诺。

## 从交付文件查到制作来源

| 角色 | 分发前文件 | 制作依据 |
| --- | --- | --- |
| 贾宝玉 | [baoyu.glb](../../../public/models/characters-stream/baoyu.glb) | 独立底模，项目自制服装 |
| 林黛玉 | [daiyu.glb](../../../public/models/characters-stream/daiyu.glb) | 独立底模，站姿明式衣裙改编 |
| 薛宝钗 | [baochai.glb](../../../public/models/characters-stream/baochai.glb) | 独立底模，站姿明式衣裙改编 |
| 晴雯 | [qingwen.glb](../../../assets/demo-cast/qingwen.glb) | 从黛玉基础人体再塑，独立眉眼、双环髻和衣装 |
| 小红 | [xiaohong.glb](../../../assets/demo-cast/xiaohong.glb) | 从黛玉基础人体再塑，调整额发、脸颊和嘴角 |
| 坠儿 | [zhuier.glb](../../../assets/demo-cast/zhuier.glb) | 从宝钗基础人体再塑，调整额发、下颌和眼形 |

前三人使用[角色源模型清单](../../../public/textures/characters/manifest.json)与[交付明细](../../../reports/characters/silk/character-delivery.json)中的高模。后三人使用[样章生成脚本](../../../scripts/demo-cast/build.mjs)和[独立高模清单](../../../assets/demo-cast/manifest.json)。两组在包内统一放入 `models/characters-stream/`。同一基础人体可用于不同人物。身量、发型、服制与五官属于造型选择。

### 人体与眼部

- [MakeHuman Community 的 HM08、形变和眼部素材](../../../assets/characters/makehuman/provenance.json)与 [MPFB 底模及系统资源](../../../assets/characters/mpfb/provenance.json)在本项目中按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。核对了固定版本的 [MakeHuman 授权说明](https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)和 [MPFB 授权说明](https://raw.githubusercontent.com/makehumancommunity/mpfb2/3edf9df0551765be43563d047888cf7877eb89b4/LICENSE.md)，两者都区分工具代码与图形资源。本包使用生成结果。若随包附加工具代码，需要重新审查代码许可。
- 底模记录保留 `garden-players-silk-v12`，当前成衣配置标为 `v13`。两份配置只有版本字段不同。检查同时核验旧版文件指纹、现版文件指纹和底模实际采用的解剖参数。换底模或改参数后应重新生成并复核。
- 两张共用 PNG 为脚本生成的织物纹理及 MakeHuman 虹膜图的缩小稿。其他七张 WebP 仅由黛玉、宝钗使用，其中三张共享，两人各有两张独立配色图。两位的衣裙共用同一站姿素材来源。实际打包图片以每份 GLB 的图像引用为准。

### 黛玉和宝钗的衣裙

[Ming Dynasty group embroidery horse skirt set](https://sketchfab.com/3d-models/ming-dynasty-group-embroidery-horse-skirt-set-48182a1d5ada4ddeafdb7e97b0930960) 由 Style3D CG (@Style3DMeta) 发布。项目提取站姿服装后做减面、贴图缩放、改色、体形适配、袖片重做与变形绑定。原始人体、脸和头发没有随衣裙引入。资料库还收录了坐姿织金款供参考，本样章交付的贴图和模型使用站姿款。见[服装来源与输入哈希](../../../assets/characters/style3d/provenance.json)、[提取脚本](../../../blender/prepare_style3d_clothing.py)和[绑定脚本](../../../blender/style3d_clothing.py)。

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 允许改编及商业分发。需保留适当署名、许可链接和改编说明，避免暗示作者背书。发行前应复核最终用户条款及技术限制，避免额外限制接收者对这些许可素材的使用。详见[许可正文](https://creativecommons.org/licenses/by/4.0/legalcode.en)。开放许可只适用于相应素材。

本次未能从公开网页重新读取 Sketchfab 作品页。已核对本机保存的原始 GLB、下载时的 Sketchfab 元数据和仓库中的来源清单，作品名、作者、页面地址、许可地址均一致。原始下载物保留在本机忽略目录，不分发。请在清理本机归档前，将授权和下载凭据存入项目控制的私有档案。

| 归档凭据 | SHA-256 |
| --- | --- |
| 站姿原始 GLB | `3422db74d06be46fa52bfe9f55956c1bc9c3d1cac01ded6606d226281175028b` |
| 站姿作品下载时元数据 | `58158eeb39c8ac8c89697c854752bda2e6ee55f1c7129a180e6709d99dcd9be5` |
| MakeHuman CC0 系统资源包 | `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107` |

### 布景和表演

[布景生成器](../../../blender/build_playhouses.py)、[布局输入](../../../config/garden.layout.json)和[压缩脚本](../../../scripts/build_playhouses.mjs)的指纹保存在[布景清单](../../../config/playhouses.json)。怡红院门与滴翠亭分别对应 `gate.glb` 和 `pavilion.glb`。原有桃花水岸 `peach.glb` 只有出现在实际包中才计入分发清单。这些布景使用本项目生成的网格与顶点色，GLB 不引用外部图像。园中方位、距离、灯光、视线、折页和开门幅度是演出设计。原著的地点、顺序与人物所知应回到对应段落核对。

## 离线复核

在仓库根目录运行[审核脚本](../../../scripts/demo/audit-cast.mjs)，只读，不联网，不写入用户存档。

```sh
node scripts/demo/audit-cast.mjs
node scripts/demo/audit-cast.mjs --dist --json
node scripts/demo/audit-cast.mjs --archives
```

第一条核对三类外部来源、项目生成输入、角色源模型、交付模型、贴图与随包署名。第二条在样章构建后检查 `.demo-dist` 中的文件、哈希和额外模型或纹理，并输出清单。第三条只供持有本机原始归档的制作者核对原始下载物。后三个选项可以组合使用。首次变更人物、布景或材质来源时，请先核对新来源和许可，再更新受影响的清单。

## 校勘本字形

`scripts/demo/fonts.py` 在 Conda 环境用 FontTools 生成本机字库，输入版本、原始文件与子集 SHA-256 见[字体清单](../../../assets/demo/fonts/source.json)。正文使用 Noto Serif SC，书写标题用 Ma Shan Zheng。第二十八回第 26 段有两个扩展 B 区字形 U+23B20、U+23B36。仅这两个字从 [GlyphWiki Project 的 HanaMinB](https://github.com/googlefonts/chinese/tree/358a6fc9d17e8920f71f2b300f89e50cd90c9b22/fonts/HanaMin) 提取，按[随附的开放字体许可](../../../assets/demo/fonts/hanaminb-OFL.txt)改名为 Rumeng Ext B。三个子集均保留许可文件。上游文本保持原始字节以核对摘要。

重做字库时，根据清单的固定版本下载到 `.local/demo-fonts/`。前两款文件名为字体标识、连字符和原始 URL 的最后一段，许可文件后缀为 `-OFL.txt`。补字输入为 `hanaminb-HanaMinB.ttf` 和 `hanaminb-LICENSE.txt`。在装有 FontTools 和 Brotli 的项目 Conda 环境执行 `python scripts/demo/fonts.py`，再执行 `npm run demo:build`。脚本会校验三回文本中的缺字集合与两字补充文件。

在打包前的本地预览定位到对应段落，浏览器实际字体统计显示补充字体绘制 2 个字形，其余 609 个由随包正文字体绘制。此统计仅针对该段。Windows 仍需真机核对。
