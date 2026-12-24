# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-24

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.7`**（四世界全量双端高清立绘 `85 对 = 170 张` WebP 上线与 `288` 媒 `0` 孤儿 + `cinema-wide` `76% 16%` 黄金锚点宽银幕赏图 + `mobile-hero` 手机竖屏纯净视窗 + `1280×800` / `390×844` 锁底 4 Tab + 双图灯箱去叠词与安全加固）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字** 的 **[`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.7` 四世界全量双端高清立绘（`288` 媒 `0` 孤儿）、`cinema-wide` 宽银幕赏图、`mobile-hero` 手机竖屏立绘视窗与双图灯箱全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）+ 独立 `@verifier` `PASS`** — 基于 `v0.3.6`（`811c766`）升级，`src/worldbook/`（`320` 条）、`src/regex/`（`12` 条）、`src/scripts/00_mvu_loader.js` 与 `B1-13`（80 处旧 `T0~T7` 战力体系）严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 **`117/117`** 单测、无损往返校验与两轮用户原样配置实机复验（Round 1 `27` 图 + Round 2 `16` 图，累计 `43` 张精确 IHDR 截图）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md)（`v0.3.7` 6 路对抗式专项验收蜂群 Wave 4 → Round 2 全票签字报告）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
  - [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md) / [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) / [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.7` 核心交付摘要
- **四世界全量双端高清立绘上线与 `288` 媒零孤儿全链路覆盖（`media-urls.mjs` + 4 世界注册表）**：
  - 批量上传 **85 对 = 170 张** 横/竖双端高清 WebP（`340/340` 主/备双域图床 HTTP 200 全绿），总视觉资产扩容至 **`288` 媒（`190` 竖版 + `84` 横版 + `14` 场景，`0` 孤儿，`112` 角色 / `1,005` 链）**；
  - 补齐全部 **`7/7` 原 `NO_AVATAR` 角色**，完成蓝发 `sp_ashley` 试点替换，并全面保持四世界多形态防剧透门控（灰姑娘/厄什栗、菲兹/希露菲、西野茜/712、七星假面、萝丝/666 等）。
- **`cinema-wide` 宽银幕赏图、`mobile-hero` 手机竖屏视窗与双图灯箱（`status-bar-shell.html` + `02_ks_console.js` + `04_ks_phone.js`）**：
  - **真实 ST 列宽双断点根治（`#905`）**：拆分为 `vw`/`rootW` 双断点（`720` / `480`），在真实 SillyTavern 桌面窄列与手机端精准切换 `cinema-wide`（桌面横版 CG）与 `mobile-hero`（`390×844` 顶部 `192px` 竖版 `1280×1920` 纯净立绘视窗，底栏 `footerBottom=681 <= sendFormTop=690 <= 844`）；
  - **Round 1 VETO → Round 2 画册级根治闭环**：
    - `object-position` 由 `42% 16%` 修正为 **`76% 16%`** 黄金右锚点，`1280×800` 与 `1440×900` 全部 `14/14` 宽屏 CG 达成零切脸、零贴边、零左栏压脸构图；
    - 舞台高度升级响应式锁底 `min(440px, calc(100dvh - 390px))` / `max-height: min(480px, calc(100dvh - 390px))`（`inventory`/`plot` 豁免 + `flex: 0 0 auto` 防压扁），实测 `1280×800` `stageBodyHeight=410`、`footerBottom=629 <= sendFormTop=646`，`1440×900` `stageBodyHeight=480`、`footerBottom=729 <= sendFormTop=746`；
    - 补齐 `1280×800` 3 列指标卡呼吸感（`10.5px`/`9.5px` + `flex-wrap: wrap`）与 `4px` 低透明滚动条（`rgba(148,163,184,.16)`），`status-bar-shell.html` 与 `02_ks_console.js` `#ks-console-style` `15/15` 双写规则 100% 逐项镜像一致；
  - **双图灯箱与安全加固**：`mountLightboxGallery` 支持横版 CG ↔ 竖版立绘同窗切换并去除标题叠词（如 `雾宁 · 横版 CG (1 / 4)`），`pickSafeLightboxUrl` 补齐控制字符（`\x00`/`\x0a`/`\x1f`/`\x7f`）与危险协议拦截。
- **冻结红线与单份去重严格守住**：`src/worldbook/`（`320` 条）、`src/regex/`（`12` 条）、`src/scripts/00_mvu_loader.js`、`B1-13` 严格 **`0` 行改动**；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一持有，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.7.json`：`5,743,430 bytes`，SHA-256 `533436596B317040185916150A6A5A4C1A3A1FAA06E02E8D9186358588A58D93`
  - `dist/KinderSurprise-v0.3.7.png`：`15,486,048 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `BA2CBB74453BFC88F3BC3A2068F21C5EF1DAD177E0434F9B76D653D168EF3937`
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`320` 条 / `9` 碎片一致）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.7` 4 源一致，`16 CSS clean`，Gate F `12/12` 正则最慢 `0.18ms < 50ms`，Gate G 命中 `0`，Gate H **`288` 媒（`190` 竖 + `84` 横 + `14` 场景）`0` 孤儿 / `112` 角色 `1,005` 链 / `618` 跨界项零泄漏**）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 精确复现 `53343659...` / `BA2CBB74...`，3/3 封面壳与 3/3 `deepDiff=0`，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、117/117 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 29/29`、`console-ui 34/34`、`phone-apps 24/24`、`economy 7/7`、`regex-and-security 14/14`）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md)）
- **零越权硬门禁（100% PASS）**：Round 2 `4/4` 实录检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（与备份逐字节一致，7 项非敏感配置原样未动），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（`0 P0 / 0 P1`，累计实图审计 `43` 张精确 IHDR 多视口截图：Round 1 `27` + Round 2 `16`）**：
  - **工蜂 1 `audit-opening`（开局大厅 · 严格蒙眼）**：`9.1 / 10` → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`（状态栏与双端视觉舒适度）**：`8.08 -> 9.48 / 10`（`14/14` 宽屏黄金构图 + `1280×800` / `390×844` 锁底 4 Tab）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-phone-economy`（小手机与方案 B 经济 · 严格蒙眼）**：`9.3 / 10` → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`（世界书 / 规则 / 防剧透只读审计）**：`9.28 / 10`（冻结红线 `0` 行）→ **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`（脚本稳定性 / 镜像契约 / 安全）**：`9.5 -> 9.7 / 10`（`16/16` 增量对抗全绿、`117/117` 单测 PASS）→ **`SIGN-OFF`**
  - **工蜂 6 `audit-newcomer-e2e`（纯小白端到端蒙眼体验）**：`6.8 -> 9.35 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **独立核验 `@verifier`**：**`PASS`**

### 3. 明确标注的未验证边界与留存观察
1. **本轮为 0-LLM 纯视觉/双端立绘与前端布局升级，真流式对话基线承接 `v0.3.5`**：`src/worldbook/`、`src/regex/`、`00_mvu_loader.js` 与 `B1-13` 严格 `0` 行改动，真流式多轮对话与世界书渲染基线完整继承 [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md)（零退化）；《影之实力者》《明日方舟：终末地》《无职转生》的真机多轮流式长对话仍待后续实玩补测。
2. **部分细节轨迹佐证与极端设备未测边界**：开局大厅 Section 03 预览卡在截屏滚屏上方（由操作轨迹与 `v0.3.6` 实图佐证）、小手机内切竖版灯箱由操作轨迹佐证；极端手机横屏（可视高度 `< 400px`）以及实体真机触屏/弱网环境未实测（2 项非阻塞 P2 备忘详见 [`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md)）。
3. **自动化不置 `driver-accepted`**：全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.0` `B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **剩余 B2 产品取舍、微瑕打磨与定制封面**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板择机推进剩余 B2 取舍项、极端横屏 `clamp(240px, calc(100dvh - 390px), 480px)` 自适应与定制精绘封面替换（`src/card/cover.png`）。
3. **后续新世界卡带热插拔扩展**：沿用双端高清横/竖立绘配对、分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
