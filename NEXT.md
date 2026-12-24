# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-24

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.8`**（P0 MVU 同步吞刷新与手动「重新处理变量」全链路根治 + 《白银之城》默认第一章直达主线 / 14 项客观事实勘误 / v3.1 双轨剧情有向图 / 双子真实基线与动态关系重力转移）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字** 的 **[`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.8` P0 MVU 同步与「重新处理变量」全链路根治 + 《白银之城》默认第一章 / 14 项客观事实勘误 / v3.1 双轨剧情 DAG / 动态关系重力转移全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）+ 独立 `@verifier` `PASS`** — 基于 `v0.3.7`（`3c89681`）升级，`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、其余三部世界书（`eminence-in-shadow` / `arknights-endfield` / `mushoku-tensei`）、核心世界书 `0000`/`0001`/`0002`/`0010`/`0011` 与 `B1-13`（80 处旧 `T0~T7` 战力体系）严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 **`123/123`** 单测、无损往返校验与用户原样配置 `8123` 2 轮真流式对话实证（含手动「重新处理变量」+ Round 2 增量复审解否）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（`v0.3.8` 6 路对抗式专项验收蜂群 `#A-DIAG` → Wave 4 → Round 2 全票签字报告）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
  - [`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md) / [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md) / [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) / [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.8` 核心交付摘要
- **P0 MVU 同步吞刷新与手动「重新处理变量」全链路根治（`02_ks_console.js` + `mvu-bridge.js` v1.2.1）**：
  - **`#A-DIAG` 实机抓证定根因**：实测证实 `MagVarUpdate`、`03_zod_schema.js` 与 `0000`–`0011` 全线 `0` 报错，确凿根因为 `genuinelyAdvancedNoop` 吞刷新 + `settledMessageIds` 锁死「重新处理变量」、`[Prompt Template]` 预克隆旧快照及手动重处理瞬时清空 `stat_data` 后于 `+123ms` `MESSAGE_RENDERED` 重建空白 DOM；
  - **彻底修复 + Round 2 `[A-P1-01]` 闭环**：`VARIABLE_UPDATE_ENDED` 任何路径无条件刷新状态栏与世界书同步、`settledMessageIds` 仅防重复记账不再阻断渲染、彻底切断 `GENERATION_ENDED` 900ms 抢跑污染新 AI 楼层，叠加 `mvu-bridge.js` v1.2.1、`fromOverride` 透传保活与 `mvuInFlightFloorKeys` `30s` TTL；
  - **原样 `8123` 2 轮真流式对话实证**：时间点自然推进 **`09:00 → 09:15 → 09:30`**（`0` 刷新页面）、`4/4` 在场角色心里话即时落盘渲染（`0` `本轮心里话尚未更新`）、手动点「重新处理变量」零回滚零重复累加、小手机同步 `09:30` / `1,500 盎司`。
- **《白银之城》默认第一章直达主线 + 14 项客观事实勘误 + v3.1 双轨剧情有向图 + 动态关系重力转移**：
  - **默认第一章直达主线（`silver-palace.mjs` + `0004` + `01`/`03`/`04`）**：白银之城默认开局切换至 `SP-C02`（`第一章 · 焚尽灰姑娘`，`菲莉亚娜3年 · 秋 09:00`，莫格街数探事务所），同时完整保留 `SP-C01`（`序章 · 浮行之宫授勋遇袭案`）可选体验三年前飞艇前传；全端严格按 `world.defaultChapter` 匹配，且 `SP-C02` 默认同行不再误带三年前已故的奥古莉亚三世；
  - **14 项纯客观事实勘误与 3 条禁改边界**：全量修正 **`雷可司警司`**（真流式实证 12 次命中、`0` `督察`）、**`飞艇灾星`**（取代 `弑君者`）、潮汐骑士团直属女王、格林三年前当面专访、厄什栗日常旧靴/试窄口红高跟鞋渗血细节、非代谢神经电击拘束弹（彻底删去「未选双胞胎起死回生/共享余命」机械降神）等全部 14 项勘误，严守 3 条禁改边界（不动液态白银幻想物化性质、不让厄什栗前中期知晓二形态、不丑化也不魔改双子）；
  - **v3.1 六幕双轨剧情与动态关系重力转移（`0201` / `0202` / `0214` / `0215` / `0220`–`0249`）**：落地「默认原著推进轨 × 玩家高光破局奖励」六幕完整有向图与第六幕厄什栗开放式自由挽留三层顾虑、原著双子真实德行基线与接地气成长上限、全员动态关系重力转移机制，并收窄 `红蔷薇` 触发语境防误触。
- **冻结红线与单份去重严格守住**：`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）、其余三世界书（`eminence-in-shadow` / `arknights-endfield` / `mushoku-tensei`）、核心 `0000`/`0001`/`0002`/`0010`/`0011` 与 `B1-13` 严格 **`0` 行改动**；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一持有，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.8.json`：`5,803,542 bytes`，SHA-256 `A384ABBE99A9B8573BBEBFB1C04FCCD73AAD8144264F5F2DDA79A7B2363D1D97`
  - `dist/KinderSurprise-v0.3.8.png`：`15,646,344 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `9DD72E2BA718A2559D3AF022242E00B4B0CD0924A85F6EC0936FE14ED08564E3`
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`320` 条 / `9` 碎片一致）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.8` 4 源一致，默认章/注册表单份/经济全绿，Gate F 最慢 `0.18ms < 50ms`，Gate G 命中 `0`，Gate H `288` 媒 `0` 孤儿 / `112` 角色 `1,005` 链 / `618` 跨界零泄漏）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 精确复现 `A384ABBE...` / `9DD72E2B...`，三项深度往返逐字节一致，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、123/123 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 31/31`、`console-ui 37/37`、`phone-apps 24/24`、`economy 7/7`、`regex-and-security 15/15`）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)）
- **零越权硬门禁（100% PASS）**：`6/6` 检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（深排序 `C9933E50...` 亦一致，7 项非敏感配置原样未动），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（`0 P0 / 0 P1`，实图审计 `9` 张实拍 + `2` 张诊断精确 IHDR 截图）**：
  - **工蜂 1 `audit-opening`（开局大厅 · 严格蒙眼）**：`9.18 / 10` → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`（状态栏实时同步与双端视觉）**：`9.51 / 10` → **`SIGN-OFF`**
  - **工蜂 3 `audit-phone-economy`（小手机与方案 B 经济 · 严格蒙眼）**：`9.1 / 10` → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`（白银剧情 / 14 项勘误 / 防剧透审计）**：`9.50 / 10`（冻结边界 `0` 行）→ **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`（MVU 同步 / 并发锁 / 稳定性）**：`8.6 -> 9.8 / 10`（Round 2 `[A-P1-01]` `19/19` 对抗复现 + `123/123` 单测 PASS）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`（纯小白端到端蒙眼体验）**：`9.45 / 10` → **`SIGN-OFF`**
  - **独立核验 `@verifier`**：**`PASS`**

### 3. 明确标注的未验证边界与留存观察
1. **真流式对话覆盖边界**：原样 `8123` 真高智力流式模型实测覆盖《白银之城》默认第一章前 2 轮（`09:00 → 09:15 → 09:30` + 手动「重新处理变量」+ 小手机同步），后三幕与其余三世界依赖离线 EJS / 解析器 / `123/123` 单测覆盖；开局 Section 05 与小手机展开态由遥测与 `v0.3.7` 基线佐证。
2. **Round 2 增量脚本补丁验证边界**：Round 2 `[A-P1-01]` 5 行脚本修复（`fromOverride` 透传保活、`30s` TTL、`红蔷薇` 语境收窄）经 `19/19` 对抗复现、`123/123` 单测与 `8/8` 门禁闭环，未重跑第 2 次付费流式对话。
3. **非阻塞 P2 抛光备忘与 `driver-accepted` 边界**：剩余 3 项轻微视觉抛光 P2（开局可选框占位符右缘微裁、1280 左栏滚区底缘渐隐、390 悬浮按钮轻靠 ST 翻页）详见 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)；全部实机测试隔离在 `st-test-env`（`port 8123`），**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.0` `B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **剩余 B2 产品取舍、轻微 P2 抛光与定制封面**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板推进剩余 B2 取舍项、`v0.3.8` 3 项轻微 P2 抛光与定制精绘封面替换（`src/card/cover.png`）。
3. **后续新世界卡带热插拔扩展**：沿用双端高清横/竖立绘配对、分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
