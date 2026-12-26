# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-26

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.4.0`**（方案 A 第一期云端瘦身：注册表去重水合压缩 `-74.77%` + 4 脚本多源云端 Loader + 双模式构建 `--mode=cloud/offline/both` + `publish:cloud` + `ks.ghuaoi.cc.cd` 与 jsDelivr `@cloud-dist` 双源 CDN 实链就绪 + 无面具角色灯箱 P2 修复；云端轻卡直降至 **`6.64 MiB` `-64.36%`**、离线备份卡降至 **`14.09 MiB` `-24.37%`**）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字（均分 `9.43 / 10`）** 的 **[`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.4.0` 方案 A 第一期云端瘦身架构（注册表去重水合 + 4 脚本多源云端 Loader + 双模式构建 `--mode=cloud/offline/both` + `publish:cloud` + 无面具角色灯箱 P2 修复）全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（均分 `9.43 / 10`，`0 P0 / 0 P1`）+ 独立 `@verifier` Round 2 `PASS`** — 基于 `v0.3.10`（`c119770`）升级，云端轻卡 PNG 由 `19,537,744 B` 锐减至 **`6,963,624 B`（`6.64 MiB`，`-64.36%`）**，离线备份卡 PNG 同步降至 **`14,775,648 B`（`14.09 MiB`，`-24.37%`）**；`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、`src/registry/media-urls.mjs` 与 `393` 条世界书严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、双模式无损往返校验、`7/7` 套件 **`141/141`** 单测、远端 `ks.ghuaoi.cc.cd` + jsDelivr `@cloud-dist` 实链核验与 `8123` 两轮实机复验（`11` 张精确 IHDR 截图）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（主分支 `main` + 云端静态分支 `cloud-dist` @ `dfed28b`）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md)（`v0.4.0` 方案 A 第一期云端瘦身 6 路对抗式验收团 R1 → R2 全票签字报告）
  - [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md) / [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md) / [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（历史有效原样验收归档：资产热更新 / 四世界全员多变体 / 双轮真流式证明）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.4.0` 核心交付摘要
- **注册表紧凑去重水合（`src/scripts/shared/registry-hydrator.js`）**：
  - 将 `KS_REGISTRY` 由 `2,245,655 B` 压缩至 **`566,610 B`（`-74.77%`）**，运行态仅需 **`13.72 ms`** 无损水合还原且与全量结构 **`0` 差异**，云端轻卡与离线完整卡双双大幅瘦身；
- **4 脚本多源云端 Loader + 双模式构建与 `publish:cloud` 一键发布**：
  - 4 个云端 Loader 合计仅 **`38,742 B`**（`0` 内联 `KS_REGISTRY`、`0` `91qubaobao.com`、`0` `eval`/`new Function`），支持真 Cache-First 极速热启（实测 **`34ms` / `47ms`**）与切卡云端热更新；
  - 新增 `--mode=cloud` / `--mode=offline` / `--mode=both` 双模式原子构建与 `npm run publish:cloud`（发布 `dist/cloud/` `12` 文件至 `origin/cloud-dist` @ `dfed28b`，含 `v1/manifest.json` + 9 项不可变哈希资产合计 `2,847,035 B`）；
  - **双源互补 CDN 实链全绿**：主清单源 `https://ks.ghuaoi.cc.cd`（Cloudflare Pages `kinder-surprise-cloud` `_worker.js` 代理 `cloud-dist`，`max-age=60`，`10/10` HTTP 200 + `95EC104D` 逐字节一致）+ `fastly` / `gcore` / `cdn` jsDelivr（`27/27` 不可变哈希资产与 `@dfed28b` `10/10` HTTP 200 + SHA-256 精确一致，互补 jsDelivr `@branch` `s-maxage=43200` 缓存特性），严守零触碰 `91qubaobao.com`；
- **无面具角色灯箱 P2 修复 + Round 2 缺陷全闭环**：
  - 修复洛琪希等无面具角色灯箱细节（`r2-02-m390-roxy-no-mask-lightbox.png` 实证）；Round 2 彻底闭环 `audit-scripts-stability` 检出的 `A-P1-1`/`A-P1-2`/`B-P2-1~3`（含切卡云端热更新与零误脱敏 `hasFalseRedact=false`）；
- **冻结边界与源图库严格守住**：`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、`src/registry/media-urls.mjs` 及 `393` 条世界书严格 **`0` 行改动**（`src/worldbook/` 仅 `0004` `+1/-1`），五座只读源图目录 `5/5` 毫秒级未动。

## 验证证据汇总

### 1. 离线双模式构建、门禁、往返与单测（`npm run check`）
- **双模式 4 成品 + `dist/cloud/`（本地生成不入库，对比 `v0.3.10` PNG `19,537,744 B` / JSON `7,262,816 B`）**：
  - **云端轻卡（默认推荐，`-64.36%`）**：
    - `dist/KinderSurprise-v0.4.0.json`：`2,547,522 B`（`2.43 MiB`，`-64.92%`），SHA-256 `9AC12DF2A19F0AFCAD37D3946D251EFCB01E4B781D679997A9AB0C1F8412481E`
    - `dist/KinderSurprise-v0.4.0.png`：`6,963,624 B`（`6.64 MiB`，`-64.36%`），SHA-256 `204325F8A9DD7DB8EBB460AC733530D97D54ACF81AF4AB0E37FED9837D999902`
  - **离线完整备份卡（`-24.37%`）**：
    - `dist/KinderSurprise-v0.4.0-offline.json`：`5,477,029 B`，SHA-256 `52426E363FBB393E7A87298566A44C0DB95E9523956D456F9A023D3181B63CB3`
    - `dist/KinderSurprise-v0.4.0-offline.png`：`14,775,648 B`（`14.09 MiB`，`-24.37%`），SHA-256 `D074E3A47A3BD88B1AE907B1DB5D20D2F63625975ADD17FD1FE0042F472159B6`
  - **云端静态分发清单（`dist/cloud/` `12` 文件，`origin/cloud-dist` @ `dfed28b`）**：`v1/manifest.json` SHA-256 `95EC104D4176B91C38E1677BA7E02FBC58BBE12A84D58D72392E0D726A13F91A`（9 项资产合计 `2,847,035 B`）
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，ReDoS 最慢 `0.19ms`，`1,290` 媒 `0` 孤儿）。
- **双模式无损往返与确定性校验（`npm run verify`）**：**cloud + offline 双模式 PASS**（蓝本 SHA-256 `56B83A8B...` 完好，图像壳 3/3 + 三向字节往返 + 双构建 JSON/PNG/`dist/cloud/` 12 文件 SHA-256 精确锁定）。
- **自动化单测（`npm test`）**：**`7/7` 套件、`141/141` 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`、**`cloud-loader 11/11`**）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md)）
- **零越权硬门禁（100% PASS）**：Round 2 `4/4` 实录检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（均分 `9.43 / 10`，`0 P0 / 0 P1`，累计实图审计 `11` 张精确 IHDR 截图：R1 `9` + R2 `2`）**：
  - **工蜂 1 `audit-opening`**：`9.20 / 10` → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`**：`9.50 -> 9.55 / 10` → **`SIGN-OFF`**
  - **工蜂 3 `audit-phone-economy`**：`9.10 / 10` → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`**：`9.60 / 10` → **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`**：`8.40 VETOED -> 9.80 / 10`（`A-P1-1`/`A-P1-2`/`B-P2-1~3` 闭环 + `34ms`/`47ms` 真 Cache-First 实测）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`**：`9.35 / 10` → **`SIGN-OFF`**
  - **独立核验 `@verifier`（R1 + R2）**：**`2/2 PASS`**（远端双源 CDN + 双模式 4 产物 + `141/141` 全绿）

### 3. 明确标注的未验证边界与留存观察
1. **第一期范围与 0-LLM 继承边界**：本轮为 `0-LLM` 云端轻卡与注册表去重架构冲刺，真流式多轮对话与 MVU 同步基线完整继承 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)；第一期全部 `394` 条世界书仍保留本地卡内，按世界分包云端挂载留待 `v0.4.1` 第二期实施。
2. **残余微观 P2 备注与 `driver-accepted` 边界**：残余非阻断微观 P2 备注详见 [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md)；全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.1` 方案 A 第二期 — 世界书按世界分包云端按需挂载**：在保持离线备份卡 100% 完整自包含的前提下，将四部世界分片世界书升级为按激活世界云端按需加载，进一步压低云端轻卡体积。
2. **`B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
3. **剩余 B2 产品取舍、定制封面与后续新世界卡带热插拔扩展**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板推进剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`），并沿用双模式构建、多源云端分发与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
