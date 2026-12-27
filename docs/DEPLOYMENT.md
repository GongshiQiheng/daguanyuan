# 火山引擎 · 当前部署

正式入口为 [大观园 · 入梦](https://daguanyuan.inspiralai.com/)。2026 年 12 月 27 日已核对生产主机、直连关键文件及经系统代理的 HTTPS。

| 项目 | 当前配置 |
| --- | --- |
| SSH 主机名与公网 IP | [target.json](../deploy/volcengine/target.json) |
| 服务目录 / 容器 | `/srv/daguanyuan` / `daguanyuan` |
| 运行配置 | [Compose](../deploy/volcengine/compose.yaml) |
| HTTPS | 原生 Caddy `swm-proxy` 管理独立域名，[站点配置](../deploy/volcengine/Caddyfile)支持自动续期 |
| 数据 | `/srv/daguanyuan/data/dreams` 持久挂载为 `/data/dreams` |
| 密钥 | `/srv/daguanyuan/secrets/runtime.env`，权限600，不进Git或镜像 |
| 容器网络 | `daguanyuan-edge`；仅绑定 `127.0.0.1:13001`，原生网关反代 |

18项旧站配置迁入，平台端口引用 `${WEB_PORT}` 改为容器固定3000。应用以UID1000运行，根文件系统只读，限制内存768MiB、CPU 1核，自动重启并检查 `/healthz`。私有癸酉108回正文保留在镜像的服务器目录，公共请求404；公开模型、贴图、三版本目录均由本站提供。

### 2026 年 12 月 27 日 · 怡红院先到门前，花木随后

**当前网站镜像为 `daguanyuan:3de89d7`，可回退到 `daguanyuan:2e87209`。** 北京时间 09:24:58 仅切换 `garden`。发布目录为 `/srv/daguanyuan/releases/3de89d7`，切换前的备份在 `backups/before-3de89d7/`。下次发布请用本机网站目录 `.deploy/reference-20261226-203512-934849` 核对兼容资源。

- 版本标记 `5b84ecacc1a204a97bee`。2,042 份文件共 243,503,062 字节，上传前后的 SHA-256 清单一致。本地与服务器隔离检查均核对 1,050 项公开资源、190 份构建产物、80 份兼容文件、120 回公开与 108 回私有正文。
- Compose 提示未设置 `WEB_PORT`。已核实容器健康，端口仍为 `127.0.0.1:13001 → 3000`，回环与公网首页均与本次构建一致。运行环境不变。匿名请求受限，授权访问成功，新画册与原画册隔离。原画册 5 条记录、10 个文件摘要一致，无待处理任务。
- 经本机系统代理和直连各校验 197 份 HTTPS 文件，包括门扇和两档怡红院分层模型。直连时有一次传输超时，重试后全部匹配。两条线路的废弃与私有路径都返回 404。确认前一版保留后，已移除本次临时镜像标签并复查健康。

[发布核验](../reports/acceptance/garden-thread/release.json) · [网站实测](PERFORMANCE.md) · [从门前入戏](https://daguanyuan.inspiralai.com/#story=knock)

### 2026 年 12 月 27 日 · 怡红院门前与图文入口

**当时线上镜像为 `daguanyuan:2e87209`，回退镜像为 `daguanyuan:f5040a5`。** 北京时间 04:16 仅切换 `garden`。发布目录为 `/srv/daguanyuan/releases/2e87209`，切换前的备份在 `backups/before-2e87209/`。本机网站目录为 `.deploy/reference-20261226-200541-179486`。

- 版本标记 `80bb2bd1e4d1f1d90230`。2,042 份文件共 241,031,748 字节，逐项核对 SHA-256。隔离检查包含 1,046 项公开资源、192 份构建产物、80 份兼容文件、120 回公开与 108 回私有正文。
- 服务健康，原运行环境未变。画册 5 条记录、10 个文件摘要一致。匿名拒绝、授权访问、新画册隔离均通过。本机回环与公网首页一致。经系统代理、直连各核对 194 份 HTTPS 文件，私有和废弃路径返回 404。保留当前与前一版镜像，已清理本次临时标签。[发布核验](../reports/acceptance/garden-thread/release-2e87209.json) · [入口测速](../reports/acceptance/garden-thread/arrival-2e87209.json) · [两卷连玩](../reports/acceptance/garden-thread/playback-2e87209.json)

### 2026 年 12 月 27 日 · 两卷入戏

**当时线上镜像为 `daguanyuan:f5040a5`，回退镜像为 `daguanyuan:e18c4a8`。** 03:42 仅更新 `garden`。发布目录为 `/srv/daguanyuan/releases/f5040a5`，切换前的配置和画册备份在 `backups/before-f5040a5/`，本机网站目录为 `.deploy/reference-20261226-193055-159352`。

- 2,046 份文件共 229.95 MiB，逐项核对 SHA-256。隔离容器检查 1,045 项公开资源、192 份构建产物、86 份兼容资源、120 回公开与 108 回私有正文。
- 服务健康，运行环境和画册文件摘要未变。匿名拒绝、授权访问与新画册隔离通过。回环与网关首页匹配。经系统代理与直连各核对 194 份 HTTPS 文件，私有和旧迁移路径均返回 404。[发布核验](../reports/acceptance/garden-thread/release-f5040a5.json) · [入口测速](../reports/acceptance/garden-thread/arrival-f5040a5.json) · [两卷连玩](../reports/acceptance/garden-thread/playback-f5040a5.json)

### 2026 年 12 月 27 日 · 先行园景与按需加载

**当时线上镜像为 `daguanyuan:e18c4a8`，回退镜像为 `daguanyuan:2579829`。** 仅更新 garden。发布目录为 `/srv/daguanyuan/releases/e18c4a8`，备份为 `backups/before-e18c4a8/`。本机网站目录为 `.deploy/reference-20261226-160603-652990`，目录名为 UTC 时间。

- 1,999 个文件共 228.14 MiB，服务器逐个校验 SHA-256。隔离镜像检查 1,045 项公开资源、158 份构建产物、77 份兼容资源以及 120 回公开和 108 回私有正文。入口许可按脚本摘要生成。新增二进制分包随发布提供 Brotli、gzip 和原始响应。
- 00:08 切换。仅原容器使用的端口对本机开放。服务健康，环境未变，旧镜像可用，临时标签已移除。画册 5 条记录共 10 个文件切换前后摘要一致，匿名拒绝、授权访问及新画册隔离通过。
- 回环与网关首页摘要匹配。经系统代理核对 160 份 HTTPS 文件，确认私有和旧迁移路径 404。另经直连核对首页、先行脚本与几何包。[发布核验](../reports/acceptance/website/release.json) · [加载测量](PERFORMANCE.md)

### 2026 年 12 月 26 日 · 网站版

**当时线上镜像为 `daguanyuan:2579829`，可回退到 `daguanyuan:8106867`。** 本轮只更新 `garden`。网站发布目录为 `/srv/daguanyuan/releases/2579829`，切换前的配置和画册备份在 `backups/before-2579829/`。本机对应的网站发布目录为 `.deploy/reference-20261226-141439-320235`。

- 本机构建和服务器上传目录按相对路径核对 1,943 个文件，共 219.75 MiB。隔离容器复核 1,045 项公开资源、114 份网站构建文件、69 份兼容资源、120 回正文和 108 回私有正文。私有正文不提供静态下载。
- 切换前检查无待处理画作。切换后容器健康、环境一致，口令访问、拒绝匿名请求和新画册隔离均通过。5 份画册条目及图片共 10 个文件的 SHA-256 未变。
- 服务器回环和公网网关首页均符合本次构建。经原系统代理、直连分别核对 116 份 HTTPS 文件，旧迁移和私有路径返回 404。已将上传目录移至本次发布目录，移除临时镜像标签后复查健康状态，之前的正式镜像仍可用。见[发布核验](../reports/acceptance/website/release-2579829.json)、[实景与入口](../reports/acceptance/website/README.md)和[加载测量](PERFORMANCE.md)。

### 2026 年 12 月 23 日 · 分批加载历史记录

当时镜像为 `daguanyuan:25f1996`，上一版为 `daguanyuan:7bdb08f`。2026-12-23 先发布园林分批加载，再发布园中演出并行加载。只切换了 `garden`。保留 `backups/before-25f1996/` 的切换前配置和画册备份。回退优先切换镜像，保留当前数据和密钥。

最终版发布前核对 1,796 份文件，隔离容器验证 1,045 项公开资源和 108 回私有正文。切换时无排队或生成中的画作。上线后容器健康，运行环境与切换前一致，口令、匿名拒绝、画册隔离及私有路径核验通过。5 份画册记录及图片共 10 个文件的 SHA-256 均未变。`scripts/verify_deployment.py` 核对 47 份 HTTPS 文件与本地构建一致。见[正式站加载复测](PERFORMANCE.md)。

### 2026-12-23 · 园中看戏首版历史验收

当时镜像为 `daguanyuan:fc3c212`，对应[园中看戏与三维升级](world/UPGRADE.md)。切换前实机运行的 `daguanyuan:zlhub-6d7c19a` 已保留，可原地回退。回退应用时沿用现有画册和密钥，避免用旧备份覆盖新画作。

2026-12-23 在隔离容器核对 1,043 项公开资源及 108 回私有正文后，仅更新 `garden` 服务。切换前确认无排队或生成中的画作，备份在服务器项目目录的 `backups/before-fc3c212/`。切换后 5 份画册记录及对应图片共 10 个文件的 SHA-256 全部一致。运行配置与原容器一致。Compose 会提示旧的 `WEB_PORT` 占位符未设置，容器内已核实有效端口为 3000。

上线后运行 `scripts/verify_deployment.py`，容器健康，44 份 HTTPS 文件与本地构建一致，旧入口及私有路径均返回 404。实测访问口令有效、匿名访问被拒绝、临时画册身份看不到已有画作。经生产网关检查潇湘馆细节模型，Brotli、gzip 和未压缩响应的解码哈希相同，携带匹配 ETag 的请求返回 304。公网剧目数据包含 120 回、233 场、371 镜。加载时间仍以[本地测量条件](world/UPGRADE.md#加载与复访)为准，公网链路速度会影响实际体验。

### 2026-12-23 公网模型抽检

发布机使用 curl 直连正式域名，HTTP/1.1，每次请求独立建立连接，带版本参数并指定 Brotli。三份模型各取一次，解压后 SHA-256 与本地一致。

| 资源 | 传输字节 | 首字节 | 下载总时长 |
|---|---:|---:|---:|
| 潇湘馆细节 | 2,028,761 | 2.41 秒 | 279.45 秒 |
| 竹景布景 | 571,162 | 2.47 秒 | 84.66 秒 |
| 全园快速总览 | 950,754 | 2.05 秒 | 102.99 秒 |

这条链路仅约 6.7–9.2 kB/s。服务器本机经同域名 HTTPS 网关回环请求相同版本的潇湘馆细节两次，分别用时 0.098 和 0.038 秒。后续[系统代理对照](NETWORK.md)观察到直连重传和线路波动。上述单文件下载时间不能代表所有地区的首屏速度。

## 发布与回退

1. 在 `main` 完成测试、lint 和 `npm run build`。把 `previous` 设为当前线上网站对应的本地 `.deploy/reference-…` 目录。运行 `GARDEN_PREVIOUS_PACKAGE="$previous" GARDEN_DEPLOY_MAX_MIB=256 conda run -n daguanyuan npm run deploy:package`，保留上一版仍可能被旧页面请求的资源。核对本次生成的 `reports/acceptance/deployment-package.json`，确认 `uploadDirectoryBudgetMiB` 为 256、`brotli` 为真且 `buildAssets` 为空。脚本默认的 50 MiB 限额可能触发构建时下载，或在可外置资源不足时中止。
2. 使用团队授权的 SSH 凭据连接火山引擎实例，核对主机名与 [target.json](../deploy/volcengine/target.json)。将本次网站文件上传到 `/srv/daguanyuan/incoming` 下的新目录，按相对路径逐项核对摘要后移到新的 `releases/<提交>`。发布目录与 `data/`、`secrets/` 分开，保留上一可用版本供回退。
3. 在服务器的 `/srv/daguanyuan` 设置 `export DOCKER_HOST=unix:///run/companion-docker/docker.sock`，以下命令沿用这一终端。将占位符替换为本次提交，运行 `docker build --network=host -t daguanyuan:<提交> releases/<提交>`。将[网站核验脚本](../scripts/check_site_release.mjs)通过标准输入交给 `docker run --rm -i --network none --user=1000:1000 --cap-drop=ALL --security-opt no-new-privileges=true --memory=768m --cpus=1 --read-only daguanyuan:<提交> node --input-type=module`，确认通过。
4. 确认画册无在途任务，备份配置及画册，仅修改项目目录下 `.env` 的 `GARDEN_IMAGE`。执行 `docker compose up -d --no-deps --pull never garden`。检查容器、HTTPS 文件摘要、口令、画册隔离、已有画作和三维页面。失败时将镜像改回上一版本并再次单独启动 `garden`，保留当前画册和密钥。
5. 确认后清理本次上传和展开的重复临时文件，保留一个必要的数据备份及上一可用发布。不要执行全服务器的镜像或数据卷清理。

打包会在创建上传目录前执行离线预检。也可单独运行 `conda run -n daguanyuan python scripts/check_delivery_snapshot.py`。预检比对 `config/runtime-delivery.json` 和 `public/`、`dist/` 下的两份 `asset-index.json`，核对索引版本、两份 `data/repertory.json` 以及索引内每个文件的实际字节数和 SHA-256，同时检查当前 Vite 清单、入口及轻量阅读页。失败后重新运行 `npm run build`，再打包。预检不会判断源码是否在构建后修改，也不会刷新既有打包报告。不要用旧报告定位本次上传目录。

当前 runtime 是 `companion-docker`，Docker socket 为 `unix:///run/companion-docker/docker.sock`；默认 Docker/containerd 保持禁用，禁止全局清理。大观园端口已并入正式 Compose，不再依赖 `/srv/migration-staging/daguanyuan.override.yaml`。原生 HTTPS 网关入口为 `/srv/swm-app/current/deploy/Caddyfile`，大观园站点位于 `/etc/caddy/migrated-projects.caddy`。只更新本项目站点，保留其他项目及全部 import。

发布后执行 `conda run -n daguanyuan python scripts/verify_deployment.py --ssh-target <已配置的SSH别名>`。如 SSH 使用独立配置文件，追加 `--ssh-config <配置文件路径>`。核验需要本次构建的 `dist/`。上传 tar 时使用 `COPYFILE_DISABLE=1 tar --no-xattrs -czf ...`，避免打包 macOS 的 `._*` 元数据。

## 旧网址与本机存档

2026-10-28 用户明确无需继续保留旧入口。核对旧卷中的3幅画作及3份元数据与阿里云副本 SHA-256 全部一致、新站健康后，已删除 Zeabur 香港旧项目 `daguanyuan-rumeng`（`6ac7c8653913920b91cae35c`）。正式入口仍为 https://daguanyuan.inspiralai.com/ ，当时业务、模型调用和新增画册迁入阿里云，现由火山引擎实例承载。搬迁桥源码及网页已删除，历史可由Git提交 `6218726` 追溯，旧网址不再提供服务。

故事及IF存档仍留在用户浏览器，不在服务器，更换域名不会自动共享浏览器存储。此前搬迁桥通过固定双域名与窗口身份验证转移本机存档、访问口令、画册身份和画作，遇到新站不同存档时拒绝覆盖；旧入口删除后，该跨域导入入口已停用。此次没有清除任何用户浏览器的本机存储。三维缓存可在新站重新生成。

## 验证与历史

2026-11-01 当时清理镜像 `daguanyuan:cleanup-20261101`，在前一验证镜像上仅删除失效搬迁页及 macOS `._*` 元数据。当前清理证据：[alignment-20261101.json](../reports/acceptance/alignment-20261101.json)。1287份原发布文件、6份画册及109份私有正文文件迁移前后核对一致；清理后1290份有效文件和17项当前配置不变。10份公网入口/资源与本地构建一致，访问口令有效、匿名401、旧页及私有路径404。此次未重新付费调用模型生成故事。

2026-11-01 用户确认旧 ECS `i-j6c3egnl5bzb0itdjs7d`（8.218.221.59）已释放。其后接替的香港 ECS `i-j6c3bjaw8vp6z315yjvj`（47.238.123.112）属于历史部署。正式域名已指向火山引擎。

2026-10-24 的历史证据在 [aliyun-20261024](../reports/acceptance/aliyun-20261024/)：231项应用测试、构建和lint；运行资源与数据哈希；真实线上前八十回续写及七项独立复核；桌面与390×844手机视口（模拟）三维展示；存档迁移和刷新恢复。场景执行器的模型验收是模拟执行，不冒充所有剧情及实体手机测试。

此前香港加载优化和美国旧部署清理的原始证据分别保留在 [loading-20261009](../reports/acceptance/loading-20261009/) 与 [server-cleanup-20261009](../reports/acceptance/server-cleanup-20261009/)，历史发布细节见Git及 [PROGRESS.md](PROGRESS.md)。旧美国服务器和其他项目不属于本次迁移范围。
