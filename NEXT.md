# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-26

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.4.1`**（方案 A 第二期终章 — **`< 1 MB` 云端轻卡里程碑**：卡内仅嵌 `17` 条核心 + 按激活世界云端按需挂载单世界书分片 `HOST.__KS_CLOUD_WB__` + 自定义条目无损保留 + 5 源回退 CDN 与 IndexedDB `v2` 离线缓存；云端轻卡 PNG 锐减至 **`0.881 MiB` / `923,352 B`**〔相对 `v0.4.0` `-86.74%`，相对 `v0.3.10` 累计 **`-95.27%`**〕，离线完整备份卡 `14.44 MiB` 自包含全量 `394` 条世界书）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字（均分 `9.63 / 10.00`）** 的 **[`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.4.1` 方案 A 第二期终章（`< 1 MB` 云端轻卡 `0.881 MiB` + 按世界云端单世界书按需挂载 + 自定义条目无损保留 + 5 源回退 CDN 与 IndexedDB `v2` 离线缓存）全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（均分 `9.63 / 10.00`，`0 P0 / 0 P1`）+ 独立 `@verifier` `100% PASS`** — 基于 `v0.4.0`（`6e05ca5`）升级，云端轻卡 PNG 达成 **`923,352 B`（`0.881 MiB < 1 MB`，累计瘦身 `-95.27%`）**，未来新增第 5 部乃至更多世界卡带时云端轻卡体量恒定保持 **`~0.88 MiB`**；`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、`src/registry/media-urls.mjs`、`src/registry/worlds/*.mjs` 与 `393` 条世界书严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`8/8` 套件 **`150/150`** 单测、远端 `ks.ghuaoi.cc.cd` + jsDelivr 实链核验与 `8123` 两轮实机复验（`14` 张精确 IHDR 截图）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（主分支 `main` + 云端静态分支 `cloud-dist` @ `d70fbbae`）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md)（`v0.4.1` 方案 A 第二期 `< 1 MB` 云端世界书分片挂载 6 路对抗式验收团 R1 → R2 全票签字报告）
  - [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md) / [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md) / [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md) / [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（历史有效原样验收归档：第一期脚本云化 / 资产热更新 / 全员多变体 / 双轮真流式证明）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.4.1` 核心交付摘要
- **三阶段极限瘦身终章（`18.63 MiB -> 6.64 MiB -> 0.881 MiB`，累计 `-95.27%`）**：
  - 云端轻卡仅内嵌 `17` 条世界书（`16` 条核心 + `uid=16` 禁用 0-Token 印章）与 4 个极简云端 Loader 壳（合计 `41,958 B`，`0` `91qubaobao.com`、`0` `eval`/`new Function`），PNG 压降至 **`923,352 B`（`0.881 MiB`）**、JSON 仅 **`282,419 B`（`275.8 KiB`）**；
  - 离线完整备份卡继续同步构建（PNG `15,143,680 B` / `14.44 MiB`，全量 `394` 条世界书本地自包含）。
- **云端单世界书按需挂载 + 自定义条目无损保留（`cloud-worldbook-mounter.js` + `worldbook-shard-codec.js`）**：
  - 通过 `HOST.__KS_CLOUD_WB__` 按激活世界拉取对应世界书分片（5 份分片 `16 + 65 + 91 + 114 + 108 === 394` 条，JSR 4.13.0 无损往返 `394/394` `0` 差异），同时严格保留玩家手动新增的自定义世界书条目不覆盖；
  - **`ks.ghuaoi.cc.cd` + jsDelivr 5 源回退 + IndexedDB `v2` 离线缓存**：`dist/cloud/` 共 `17` 文件 / `14` 项不可变哈希资产（`5,362,644 B`）发布至 `origin/cloud-dist` @ `d70fbbae`，实测 `https://ks.ghuaoi.cc.cd`（Cloudflare Pages `_worker.js` v2，`15/15` HTTP 200）及 `fastly`/`gcore`/`cdn` jsDelivr（`@d70fbbae` `45/45` + `@cloud-dist` `42/42` 不可变哈希资产 HTTP 200 + SHA-256 精确一致），零触碰 `91qubaobao.com`。
- **Round 2 全部否决与细节打磨闭环**：
  - 修复 `v0.4.0 -> v0.4.1` 过期 IDB semver 缓存绕过与 `deferKey` 手动交互重弹窗；
  - `360×800` 窄屏状态栏底栏 4 Tab 未遮挡留空 **`+12.0px`**、`[✎]` 按钮留空 **`+17.7px`**，升级横向世界书横幅、中文大白话离线提示、`scrollTop` 滚动位置保持与离线跨界抽卡 Toast 提示；
- **冻结红线与源图库严格守住**：`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、`src/registry/media-urls.mjs`、`src/registry/worlds/*.mjs` 及 `393` 条世界书严格 **`0` 行改动**（`src/worldbook/` 仅 `0004` `+1/-1`），5 座 ComfyUI 源图目录 `5/5` 毫秒级未动。

## 验证证据汇总

### 1. 离线双模式构建、门禁、云端清单与单测
- **双模式 4 成品 + `dist/cloud/`（三阶段对比：`v0.3.10` `18.63 MiB` → `v0.4.0` `6.64 MiB` → `v0.4.1` `0.881 MiB`）**：
  - **云端轻卡（默认推荐，`< 1 MB` / 累计 `-95.27%`）**：
    - `dist/KinderSurprise-v0.4.1.json`：`282,419 B`（`275.8 KiB`，`17` 条核心），SHA-256 `3D91DE0F78B3326FE5C9C67C10C634E90B6263C37C87D741542D924F939BED71`
    - `dist/KinderSurprise-v0.4.1.png`：`923,352 B`（`0.881 MiB`），SHA-256 `FBAA773F67D3205EB562281020D5B985DE257855C268F6981AD1EF38AA195E54`
  - **离线完整备份卡（全量 `394` 条世界书自包含）**：
    - `dist/KinderSurprise-v0.4.1-offline.json`：`5,615,042 B`，SHA-256 `80AAEFD172ED4E6BE043F9E6FCEA5CE4AFB24BFF260BC5DD3854C66E862256B8`
    - `dist/KinderSurprise-v0.4.1-offline.png`：`15,143,680 B`（`14.44 MiB`），SHA-256 `6C8771BAB9371A6C7701A961DD3BC039701751B1B611B1129D35F3483FB172D4`
  - **云端静态分发清单（`dist/cloud/` `17` 文件 / `14` 资产 `5,362,644 B`，`origin/cloud-dist` @ `d70fbbae`）**：`v1/manifest.json`（`10,186 B`）SHA-256 `F3D765F996A7FF9E3E3D0C15FCAAC2B091508B89585D54047D56F13219815D15`
- **分片清单、门禁与发布预检**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，云端 `0.88 MB` / 云书 `17+394` 无损 / 离线 `14.44 MB`，`16` 脚本 / `464` 隐私文件 `High=0`，ReDoS 最慢 `< 0.4ms`，`1,290` 媒 `0` 孤儿）；`node tools/publish-cloud.mjs --dry-run` **PASS**。
- **自动化单测（`npm test`）**：**`8/8` 套件、`150/150` 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`、`cloud-loader 11/11`、**`cloud-worldbook 9/9`**）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md)）
- **零越权硬门禁（100% PASS）**：`8/8` 实录检查点（`4` R1 + `4` R2）+ 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（均分 `9.63 / 10.00`，`0 P0 / 0 P1`，累计实图审计 `14` 张精确 IHDR 截图：R1 `11` + R2 `3`）**：
  - **工蜂 1 `audit-opening`**：`9.30 / 10` → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`**：`8.98 VETOED -> 9.64 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-phone-economy`**：`9.35 -> 9.75 / 10` → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`**：`9.63 / 10` → **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`**：`8.20 VETOED -> 9.80 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`**：`9.05 -> 9.65 / 10` → **`SIGN-OFF`**
  - **独立核验 `@verifier`（R1 + R2）**：**`2/2 PASS`**（远端 5 源探活 + 双模式 4 产物 + `150/150` 全绿）

### 3. 明确标注的未验证边界与留存观察
1. **0-LLM 继承边界**：本轮为 `0-LLM` 云端世界书分片挂载架构冲刺，`393` 条世界书正文 `0` 行改动，真实高智力流式多轮对话与 MVU 同步基线完整继承 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md)。
2. **残余微观 P2 备注与 `driver-accepted` 边界**：编码器极细微远期备忘（`useGroupScoring` 三态 / `character_filter` 反向导出）详见 [`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md)；全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **以恒定 `~0.88 MiB` 云端轻卡底座接入第 5 部及以上新世界卡带**：依托 `v0.4.1` 已闭环的单世界书云端分片挂载架构，后续扩展新世界不再增加卡面体积，只需新增世界注册模块、分片世界书与 2K 双端图库并运行 `npm run build:both` + `npm run publish:cloud` 即可无缝上线。
2. **`B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与各世界卡带）。
3. **剩余 B2 产品取舍与定制精绘封面打磨**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板推进剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`）。
