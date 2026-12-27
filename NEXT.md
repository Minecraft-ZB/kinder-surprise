# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-27

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.4.4`**（**P0 云端世界书 `legacy` 假印章锁死根治与无感双热追平 + 老存档 MVU 三方衣着热迁移 + 四世界自由度总纲〔不锁出身×三轨边缘化〕+ 《无职转生》全 7 章深度重构、鲁迪 LN/Web 双口径底色与第 4 章艾莉丝「原著前情洁净」开关 + `v0.4.3` 残留 P2 全面收口**：云端轻卡 PNG 稳守 **`0.908 MiB` / `952,072 B < 1 MB`**〔相对 `v0.3.10` 累计 **`-95.13%`**，4 壳 `43,858 B < 44,000 B`〕，离线完整备份卡 `15.68 MiB` 自包含全量 `394` 条世界书）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团 R2 全票签字（均分 `9.67 / 10.00`，`0 P0 / 0 P1`）** 的 **[`docs/qa-report-v0.4.4.md`](docs/qa-report-v0.4.4.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md) / [`v0.4.2`](docs/qa-report-v0.4.2.md) / [`v0.4.1`](docs/qa-report-v0.4.1.md) / [`v0.4.0`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段

**`v0.4.5` 立绘热更新** 基于 `v0.4.4`（`426dfa4`），已合入四世界 39 名角色、85 对竖横图共 170 张精修立绘的双域名地址。替换 168 条，新增希露菲叶特幼年竖横图 2 条，原头像保留。云端轻卡免重导。

### 上一版验收记录

- **状态**：**`v0.4.4`（P0 云端世界书 `legacy` 假印章锁死根治与无感全自动双热追平、老存档 MVU 三方衣着热迁移、四世界自由度总纲不锁出身×三轨边缘化、《无职转生》全 7 章重构与第 4 章全女主直通/艾莉丝前情洁净开关、《白银之城》补全及 `v0.4.3` 残留 P2 全面收口）全部落地，常驻多蜂 6 路对抗式专项验收团 R2 全票 `SIGN-OFF`（均分 `9.67 / 10.00`，`0 P0 / 0 P1`）+ 独立 `@verifier` `100% PASS`** — 基于 `v0.4.3`（`f061515`）升级，云端轻卡 PNG 稳守 **`952,072 B`（`0.908 MiB < 1,000,000 B`，相对 `v0.3.10` 累计 `-95.13%`）**；`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、`src/registry/media-urls.mjs` 与 `docs/qa-report-v0.2.1.md` 严格 **`0` 行改动**；官方 5 道离线门禁（`sync-wb` / `apply-outfit-calibration --check` `0` 漂移 / `validate` `8/8 High=0` / `publish-cloud --dry-run` / `11/11` 套件 **`170/170`** 单测）、远端 `ks.ghuaoi.cc.cd` + jsDelivr `@e497ecd1` **102/102** 实链核验与 `8123` R1+R2 实机复验（`11` 张精确 IHDR 截图 `v044-01`..`11`）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（主分支 `main` + 云端静态分支 `cloud-dist` @ `e497ecd1`）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.4.4.md`](docs/qa-report-v0.4.4.md)（`v0.4.4` P0 世界书自愈追平、四世界自由度总纲与无职全 7 章重构 6 路对抗式验收团 R1 → R2 全票签字报告）
  - [`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md) / [`v0.4.2`](docs/qa-report-v0.4.2.md) / [`v0.4.1`](docs/qa-report-v0.4.1.md) / [`v0.4.0`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md)（历史有效原样验收归档：107 女角色 3D 校准 / Option A 状态栏 / 方案 A 二期 `< 1 MB` / 一期脚本云化 / 资产热更 / 全员多变体 / 双轮真流式证明）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.4.4` 核心交付摘要
- **Task 0 — P0 云端世界书 `legacy` 假印章锁死根治 + 无感全自动双热追平 + 老存档 MVU 三方衣着热迁移**：
  - 彻底废除未验证旧分片静默伪造最新 sha256 印章逻辑，识别旧版 `legacy: true` 假章后自动执行无感全自动脚本 + 世界书双热追平；官方词条存在用户手动编辑冲突时安全跳过静默覆写，并点亮状态栏顶栏 `[世界书 ●]` 琥珀角标与控制台精简冲突横幅（自建词条如 `uid: 999001` 完整保留）；
  - 实装带唯一 `upgradeId` 去重的老存档三方衣着热迁移（自动刷新未改动的旧官方衣着、100% 保留剧情晚礼服等自定义换装与 `✎` 局部 `衣着覆写`、跨会话洗净缪/努旧词并实时联动手机通讯录）；R2 同步修复 `01_ks_opening.js` `lockOpening()` 与真实 `initCloudWorldbookMounter.getStatus()` 跨模块契约，新开局自动静默追平残留过期假章并沉淀真实联调单测。
- **Task 1 — 四世界自由度总纲（不锁出身 × 三轨边缘化）**：
  - 核心 `0003`/`0004`/`0012` 与四部世界章节/规则全面落地自由度总纲：自建现代穿越者与原创主角不再被强套学籍或固定阵营（真机实证无职 Ch4 自设主角完整保留 `现代穿越者（异界黑户旅人）` 零强塞魔大学生），原生支持「主线深耕 / 边缘游历 / 跨界改命」三轨自由推进，非激活世界保持 `0` 字符闲置 EJS 开销。
- **Task 2 — 《无职转生》全 7 章深度重构 + 鲁迪 LN/Web 双口径底色 + 第 4 章全女主直通与艾莉丝「原著前情洁净」开关**：
  - 重构无职全 7 章为开放活舞台，统一校准鲁迪 LN/Web 双口径人格底色并解封 `0529` 规则与 `0547`（艾莉丝略）/ `0549`（保罗略）旧死锁条款（第 4 章起全面开放艾莉丝互动，旗标 3 贝卡利特救下保罗后 Ch6–7 在世界书/控制台/小手机三端均豁免 `deadFromChapter`）；
  - 开局大厅无职第 4 章新增条件显隐的 **`原著前情洁净（无职·艾莉丝）`** 可选开关，R2 融入无职暖金主题色、`360×800` 单行齐整零孤折、全状态切换路径防复活归零，并配 `0003` 低章脏档防剧透双保险。
- **Task 3 & Task 4 — 《白银之城》等三世界自由度补全、`v0.4.3` 残留 P2 收口与 Suite 11 固化**：
  - 完成《白银之城》（守住 `0201` 全部客观勘误）、《终末地》与《影实》自由度补全；收口 `cloud-loader.template.js` 三项边角守卫（空/缺失 `version` 拒降级、`getManifest()` 过期优先回退缓存、多模块热启 `S.v` 单调递增，4 壳合计 `43,858 B < 44,000 B`）及 `缪`（`0386`/`0387`）/ `努（妮可莱塔）`（`0348`/`0349`）防剧透净词三端零漂移同步；
  - 新增第 11 组自动化单测 `tools/tests/test-v044-freedom-and-legacy-wb.mjs`（`7/7`），冻结红线（`00_mvu_loader.js`、`src/regex/`、`src/registry/media-urls.mjs`、`docs/qa-report-v0.2.1.md`）严格 `0` 行改动，ComfyUI 既有 5 座基准图库与外部原作资料库 `0` 触碰。

## 验证证据汇总

### 1. 离线双模式构建、5 道门禁、云端清单与单测
- **双模式 4 成品 + `dist/cloud/`（稳守 `< 1 MB` 与 `< 44,000 B` 预算：相对 `v0.3.10` `18.63 MiB` 累计 `-95.13%`）**：
  - **云端轻卡（默认推荐，`< 1 MB`）**：
    - `dist/KinderSurprise-v0.4.4.json`：`293,189 B`（`286.3 KiB`，`17` 条核心），SHA-256 `DA042CEF716D216D450B0284271CE8927BF9F5488A28C7414230E2C053E2E446`
    - `dist/KinderSurprise-v0.4.4.png`：`952,072 B`（**`0.908 MiB < 1,000,000 B`**，4 壳 `43,858 B < 44,000 B`），SHA-256 `21DE1F5463F6972D47E28625B0202CA0178203331A3065626E9CA6A1484B2B3B4`
  - **离线完整备份卡（全量 `394` 条世界书自包含）**：
    - `dist/KinderSurprise-v0.4.4-offline.json`：`6,102,574 B`（`394` 条），SHA-256 `A35D2C73CA95231AD15BF05FDFB694F92548CB7000E0277CC75FA2C1E733BF02`
    - `dist/KinderSurprise-v0.4.4-offline.png`：`16,443,768 B`（`15.68 MiB`），SHA-256 `22155641C48EE777FBA1F653F29027C73C49BCC30EA6EBDF546D958438827AC8`
  - **云端静态分发清单（`dist/cloud/` `17` 文件 / `14` 资产 `5,835,394 B`，`origin/cloud-dist` @ `e497ecd1`）**：`v1/manifest.json`（`10,187 B`，`v0.4.4+760ecdfb338c`）SHA-256 `C07CCAE97B2346AAED6E89C66A824A48A69CE9A35D4FC7DA06CB05757BD0BE3C`；线上实链探活 **`102/102 PASS`**（`https://ks.ghuaoi.cc.cd` `15/15` + `cdn`/`fastly`/`gcore` jsDelivr `@e497ecd1` `45/45` + `@cloud-dist` 不可变哈希资产 `42/42` HTTP 200 与 SHA-256 精确一致）。
- **官方 5 道非破坏性门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`node tools/apply-outfit-calibration.mjs --check` **PASS**（`107` 女角色 / `15` 多形态 `31` 套三端 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，云端 `0.91 MB` / 云书 `17+394` 无损 / 离线 `15.68 MB`，Gate E `17` 条 EJS 全通，Gate F `< 0.4ms`，Gate G `275` 档案 / `149` 角色 `导演括号0 / 病句0 / 括号失衡0 / 时间线275 / ReDoS 1.5–1.8ms < 50ms`，Gate H `1,290` 媒 `0` 孤儿）；`node tools/publish-cloud.mjs --dry-run` **PASS**。
- **自动化单测（`npm test`）**：**`11/11` 套件、`170/170` 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`、`cloud-loader 12/12`、`cloud-worldbook 9/9`、`v042-statusbar-sanitization 8/8`、`v043-3d-outfit-calibration 4/4`、**`v044-freedom-and-legacy-wb 7/7`**）。

### 2. 常驻多蜂 6 路对抗式专项验收团 R2 全票签字结果（[`docs/qa-report-v0.4.4.md`](docs/qa-report-v0.4.4.md)）
- **零越权硬门禁（100% PASS）**：R1+R2 全程实录检查点确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群 R1 → R2 终审签字矩阵（均分 `9.67 / 10.00`，`0 P0 / 0 P1`，实图审计 `11` 张精确 IHDR 截图 `v044-01`..`11`）**：
  - **工蜂 1 `audit-opening`**：`8.56 VETOED -> 9.62 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 2 `audit-status-bar`**：**`9.62 / 10`** → **`SIGN-OFF`**
  - **工蜂 3 `audit-phone-economy`**：**`9.69 / 10`** → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`**：`9.20 VETOED -> 9.76 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 5 `audit-scripts-stability`**：`9.16 VETOED -> 9.87 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`**：**`9.45 / 10`** → **`SIGN-OFF`**
  - **独立核验 `@verifier`（R1 + R2）**：**`100% PASS`**（官方门禁 + `102/102` CDN 探活 + 双模式 4 产物 + `170/170` 全绿 + 冻结/零篡改实证）

### 3. 明确标注的未验证边界与留存观察（`v0.4.5+` 非阻断 P2 清单）
1. **0-LLM 继承边界**：本轮为 `0-LLM` 世界书自愈追平、自由度总纲与无职全 7 章重构冲刺，真实高智力流式多轮对话与 MVU 同步基线完整继承 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md)。
2. **`v0.4.5+` 非阻断 P2 备忘与 `driver-accepted` 边界**：
   - `努（妮可莱塔）` 表世界四越商会伪装立绘配套、`src/ui/templates/status-bar-shell.html` 补齐 4 行 `.ks-wb-pending-dot` 静态双写 CSS 镜像、`0349` 两词微润色（详见 [`docs/qa-report-v0.4.4.md`](docs/qa-report-v0.4.4.md)）；
   - 全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **后续小修** 继续跟进上列非阻断 P2 项。本次只更新立绘地址和引用。
2. **以恒定 `< 1 MB` 云端轻卡底座接入第 5 部及以上新世界卡带**：后续扩展新世界不再突破 `1 MB` 体积预算，只需新增世界注册模块、分片世界书与 2K 双端图库并运行 `npm run build:both` + `npm run publish:cloud` 即可无缝上线。
3. **`B1-13` 跨世界 D&D 综合战力评级与剩余 B2 / 精绘封面打磨**：推进跨作品 D&D 综合战力评级与装备联动重构（替换 `T0..T7` 固定档位），并对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板落地剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`）。
