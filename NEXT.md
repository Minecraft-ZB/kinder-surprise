# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-26

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.10`**（26 张精修手部 2K WebP 资产增量热更新，覆盖四世界 × 三类源图目录、`52/52` 双域 HTTP 200、`1,290` 媒资零孤儿、严格零逻辑/UI/世界书正文改动）的 **[`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md)**；其功能与全端交互基线完整承接经 **常驻多蜂 6 路对抗式专项验收团全票签字（均分 `9.54 / 10`）** 的 **[`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md)** 与真流式验证报告 **[`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.10` 26 张精修手部 2K WebP 资产增量热更新完成（全卡维持 `149` 角色、`394` 条世界书、`1,290` 双域媒资 `0` 孤儿、`468` 多立绘变体）** — 基于 `v0.3.9`（`a2220ba`）升级，严格仅做 `src/registry/media-urls.mjs` `26  26` 原地 URL 替换与版本号同步至 `0.3.10`，全部业务逻辑、UI、正则、世界书正文及 `00_mvu_loader.js` 严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、无损往返校验、`6/6` 套件 **`130/130`** 单测与隔离 `8123`（`0-LLM`）4 世界代表新图实机抽验（`26/26` 运行态新链上线、`4/4` `oai_settings` 零篡改）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md)（`v0.3.10` 26 张精修手部 2K WebP 资产热更新验收报告）
  - [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md)（`v0.3.9` 全功能 6 路对抗式专项验收蜂群 R1 → R2 全票签字报告，均分 `9.54 / 10`）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
  - [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md) / [`docs/qa-report-v0.3.7.md`](docs/qa-report-v0.3.7.md) / [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md) / [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) / [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.10` 核心交付摘要
- **26 张精修手部 2K WebP 资产增量热更新（`src/registry/media-urls.mjs`，严格 `26  26` 原地替换）**：
  - 按四世界分桶原地替换 26 条手部精修立绘外链：**《想要成为影之实力者！》`10` 条 / 《无职转生》`6` 条 / 《明日方舟：终末地》`5` 条 / 《白银之城》`5` 条**，全部完成 **`52/52` 主/备双域 HTTP 200** 验证；
  - 图床隔离库采用只增不删策略（`1,296 → 1,322`），保障旧版角色卡链接 100% 向后兼容不失效；全卡唯一媒资严格维持 **`1,290` 项（`691` 竖 + `585` 横 + `14` 场景，`0` 孤儿，`149` 角色 / `3,255` 链 / `468` 变体〔`82` 人〕）**；
  - **高危防撞车护栏实证**：洛琪希基准常服/形态立绘（`hd-mt_roxy_s3-{v,h}.webp`）严格 `0` 改动，仅精确替换亲密变体 `var-mt_roxy_intimate_s3-v.webp`；无关 `xb*` 键 `0` 纳入。
- **零逻辑变更与冻结红线严格守住**：
  - `src/registry/worlds/*.mjs`、`src/ui/`、`src/regex/`（`12` 条）、`src/scripts/00_mvu_loader.js`、`0000`/`0001`/`0002`/`0010`/`0011`、白银 `0200–0262` 与 `B1-13` 全部严格 **`0` 行改动**；其余文件严格仅作 `0.3.9 → 0.3.10` 版本常量同步；
  - `KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入 `2,245,656 B`，**净省 `6,736,968 B`** / 约 `6.42 MiB`，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.10.json`：`7,262,816 bytes`，SHA-256 `9519C862BA241C2EDC963997BCC6AB8A2C988EDFA6ADBD88E358C4B90559CE65`
  - `dist/KinderSurprise-v0.3.10.png`：`19,537,744 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `EDF967238EE603C1CBE3E53B0FB778173BD6F1A526BD9AE0C291316E4AAE6EA5`
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.10` 4 源一致，`431` src / `457` 隐私文件全绿，Gate F 最慢 `0.20ms < 50ms`，Gate G 命中 `0`，Gate H **`691` 竖 + `585` 横 + `14` 场景 = `1,290` 媒 `0` 孤儿 / `149` 角色 `3,255` 链 / `468` 变体〔`82` 人〕/ `618` 跨界零泄漏**）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（蓝本 SHA-256 `56B83A8B...` 完好，三向深度字节往返 `7,262,816 B` `deepDiff=0` + 确定性双构建 SHA-256 精确锁定 `9519C862...` / `EDF96723...`）。
- **自动化单测（`npm test`）**：**6/6 套件、130/130 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`）。

### 2. 隔离 `8123` 实机抽验与零越权记录（[`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md)）
- **零越权硬门禁（100% PASS）**：`preStart / afterImport / midTest / postShutdown` 四次检查点 `oai_settings` SHA-256 严格 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **运行态注册表 & 四世界 × 三类源目录代表实图抽验（`4/4` PASS，零报错/零断图/零溢出）**：
  - 运行态 `window.__KS_REGISTRY__` 核实 **`26/26` 新链全部生效、`26` 条旧链零残留**；
  - 实机抽验 4 张代表精修图（`1440×900` × 2、`390×844` × 2）：影实克蕾雅宽屏 `1920×1080` 握剑手部、无职洛琪希亲密 S3 竖屏灯箱 `1280×1920`（同步实证基准形态未受覆盖）、终末地伊冯校服竖屏灯箱 `1280×1920`、白银雾宁书桌宽屏 `1920×1080`，均手部自然清晰零破图（完整 Wave 4 独立视觉与磁盘核验回执沉淀于 [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md)）。

### 3. 明确标注的未验证边界与留存观察
1. **资产热更新抽验边界**：26 条替换 URL 已 100% 通过双域 `52/52` HTTP 200 与运行态注册表 `26/26` 命中核验，并在 `8123` 完成 4 世界 × 3 类源目录代表 4 图真机实拍抽验；全量功能、多变体交互与真实高智力流式对话基线完整承接 [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md)（6 蜂均分 `9.54 / 10`）与 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（双轮真流式实证）。
2. **自动化不置 `driver-accepted`**：全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.0` `B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **剩余 B2 产品取舍、轻微 P2 抛光与定制封面**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板推进剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`）。
3. **后续新世界卡带热插拔扩展**：沿用 2K 双端多立绘变体规范、全局安全模式、分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
