# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.5`**（方案 2 全仓移除情欲保护锁并静默兼容旧档 + `B1-01`–`B1-12` 世界书/正则 12 项闭环与常驻核心净渲染直省 `-34.9%` + `B2-02/08/10` 落地）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字** 的 **[`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md)**，配套 `v0.3.4` A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.5` 方案 2 全仓零保护锁重构、`B1-01`–`B1-12` 世界书/正则 12 项集中治理与 `B2-02/08/10` 体验升级全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）+ 独立 `@verifier` `100% PASS`** — 基于 `v0.3.4`（`c1cca38`）升级，`src/scripts/00_mvu_loader.js` 与 `B1-13`（80 处旧 `T0~T7` 战力体系）严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 **`106/106`** 单测、原样 `8123` 2 轮真流式对话实测与 Round 2 否决闭环全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md)（`v0.3.5` 6 路对抗式专项验收蜂群 Wave 4 → Round 2 全票签字报告）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已于 `v0.3.5` 闭环 `B1-01`–`B1-12`，保留 `B1-13` 战力体系与剩余 B2 取舍项）
  - [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.5` 核心交付摘要
- **方案 2 彻底移除情欲保护锁机制并静默兼容旧档（全仓 `src/` `0` 活跃保护锁命中）**：
  - 全量移除世界书、注册表、Zod Schema、状态栏与开局大厅中的情欲保护锁机制字段、开关与 UI 限制，保留全部角色一致的情欲值 `0~100` 实时阶段计算与 `[data-ks-micro-edit="desire"]` 就地微调能力；
  - `v0.3.4` 旧存档与旧预设静默向后兼容零报错；状态栏首次水合旧档时自动忽略历史 `'不适用'` 静态值并实时重算为对应阶段（如 `平静克制`），顺清 `character-parser.js` 与 `0501` 残留死代码/文案。
- **`B1-01`–`B1-12`（12/12）世界书与正则集中治理 + 常驻核心 Token 直省 `-34.9%`**：
  - 常驻 13 条核心世界书源码由 `87,068` 字精简至 `75,730` 字（`-11,338` 字），EJS 净渲染由 **`19,979` 字/回合降至 `13,004` 字/回合（直省 `6,975` 字 / `-34.9%`，纯规则段 `-38.0%`）**；
  - 全量闭环方案 B 核心世界书（`0010`/`0002`/`0011`/`0004`）与 4 份物价表（`0217`/`0321`/`0423`/`0531`）口径对齐、影实装备估值校准、`0002` 自然纪年时间格式冲突修复、4 世界剧透铁律 `constant:false` Catch-22 与前章正文/略卡/地点泄底清零、`0010` `_DEFAULT_MAX_CHAPTERS` 补齐终末地与无职、`0003` 排除别名与防 Turn 2 复读、白银 3 章补终止条件、触发词收敛以及 `src/regex/manifest.json` `#5`/`#7` 边界加固；
  - **原样 `8123` 2 轮真流式实证**（`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2`，Turn 1 `168.8s` / Turn 2 `176.4s`）：自然纪年稳定推进 `菲莉亚娜3年 · 秋 09:00 → 09:15 → 09:30`（`0` 公历篡改）、正文/`<JSONPatch>`/`<npc_log>` `0` 剧透、Turn 2 `0` 复读自我介绍、事件推进自然、`standardCredit: 0` `0` 误写、Floor 0/2 严格只读且 Floor 4 实时可编辑。
- **`B2-02` / `B2-08` / `B2-10` 体验升级与 Round 2 全部否决项闭环**：
  - **`B2-02` 默认原创共存**：全端（`03_zod_schema.js`/`04_ks_phone.js`/`02_ks_console.js`/`0012`）默认口径统一为 `'存在且不顶替'` / `'原著主角与玩家共同推进'`（关闭 `A-P1-02`）；
  - **`B2-08` 单页 `4+4` 苹果式 Dock 小手机**：消除桌面与底栏重复图标重影，3 视口整齐舒展并保留自由排序与本地离线壁纸选择；
  - **`B2-10` 本币标尺与按枚直购跨界信标**：4 世界采用本币标尺展示并支持 `[+1 / +3 / +10 枚]` 一键直购跨界信标（附高面额金币悬浮提示与 10 亿上限防溢出保护）；
  - **Round 2 否决闭环**：补齐 `status-bar-shell.html:126` `[data-ks-micro-edit="desire"]` 并真机实证点击弹出 `调整情欲值` 写入 `35 (心绪微澜)`（关闭 `A-P1-01`），修复旧档首次水合忽略 `'不适用'` 实时重算（关闭 `A-P1-03`），顺清 `390px` 剧情页目标同行对齐（`topDiffPx=0`）等全部 5 项 P2。
- **红线边界与单份去重严格守住**：`src/scripts/00_mvu_loader.js` 与 `B1-13`（80 处旧 `T0~T7` 战力体系）严格 **`0` 行改动**；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入 `1,352,975 B`，**净省 `4,058,925 B`**，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.5.json`：`5,365,839 bytes`，SHA-256 `596DEF1D8DD826BD185ADC48FC6C48B20D11C7783580683A008488C03B46440D`
  - `dist/KinderSurprise-v0.3.5.png`：`14,479,136 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `34724941F24BA103E6257D4F45B11522DC9E51F18DAD39C4E5BAC86E8246A8D6`
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`320` 条 / `9` 碎片完全一致）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.5` 4 源一致，`357` src / `378` 隐私文件全绿，Gate F 最慢 `0.27ms < 50ms`，`120` 授权双域图床 + 4 世界 `618` 项零泄漏）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、106/106 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 27/27`、`console-ui 30/30`、`phone-apps 21/21`、`economy 7/7`、`regex-and-security 12/12`）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md)）
- **零越权硬门禁（100% PASS）**：Wave 3 `8/8` + Round 2 `3/3` 累计 **`11/11`** 次实录检查点 + 双轮独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（规范化 SHA-256 `C9933E50...` 亦 100% 一致，7 项非敏感配置原样未动），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（`0 P0 / 0 P1`，累计实图审计 `17` 张精确 IHDR 三视口截图）**：
  - **工蜂 1 `audit-opening`（开局大厅 · 严格蒙眼）**：`9.0 / 8.8 / 8.9 / 8.9`（综合 `8.9 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`（状态栏与控制台）**：`8.3/8.4/9.0/8.8 -> 8.8 / 9.0 / 9.1 / 9.0`（综合 `9.0 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-phone-economy`（小手机与方案 B 经济 · 严格蒙眼）**：`9.7 / 9.4 / 9.6 / 9.5`（综合 `9.55 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`（世界书 / 规则 / 防剧透审计）**：`9.1 / 9.3 / 9.3 / 9.0`（综合 `9.18 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`（脚本生命周期 / 并发串档 / 安全）**：`0 P0 / 0 P1 / 0 P2`，40 项活体对抗边界全绿，全仓保护锁物理清零 → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`（纯小白端到端蒙眼体验）**：`0 P0 / 0 P1` → **`SIGN-OFF`**
  - **独立核验 `@verifier`（Wave 4 + Round 2）**：**`100% PASS`**

### 3. 明确标注的未验证边界与留存观察
1. **真机多轮流式实测覆盖范围**：原样 `8123` 2 轮真流式对话实证覆盖《白银之城》Ch2（验证自然纪年、防剧透、防复读、方案 B 与楼层只读闭环）；**《影之实力者》《明日方舟：终末地》《无职转生》的真机多轮流式长对话实测**尚未逐一执行（离线 `106/106` 单测、8/8 门禁与无职状态栏真机微调交互均已验证通过）。
2. **自动化不置 `driver-accepted`**：全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。
3. **刻意留白与 C 类观测备忘**：`B1-13`（旧 `T0~T7` 战力体系）与 `src/scripts/00_mvu_loader.js` 按红线严格 `0` 改动；其余未选 B2 产品方向取舍与 C 类移动端客观观测（严格遵循 `AGENTS.md` 性能优化后置原则，不作提前阉割）详见 [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) 与 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)。

## 下一步路线图
1. **`B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **剩余 B 类产品设计取舍与定制封面打磨**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 剩余未选 B2 取舍项（如状态栏独立橱窗布局、顶栏减法、快捷选项就地芯片等）按用户拍板择机推进，并按需替换定制精绘封面 `src/card/cover.png`。
3. **后续新世界卡带热插拔扩展**：沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
