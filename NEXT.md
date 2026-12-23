# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.6`**（头像/高清立绘全端分家底座 + 【布局 A】异度同款柔边完整立绘防大头照 + 白银之城 3 张 `1024×1536` 高清试点精绘 + 厄什栗↔灰姑娘中途解封与多形态实机闭环 + `390px` Flexbox 锁底 4 Tab + 小手机档案柔边与灯箱）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字** 的 **[`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.6` 头像/高清立绘分家底座、【布局 A】异度同款柔边完整立绘、白银 3 张 `1024×1536` 试点精绘、厄什栗↔灰姑娘多形态中途解封与 `390px` Flexbox 锁底 4 Tab 全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）+ 独立 `@verifier` `2/2 PASS`** — 基于 `v0.3.5`（`ae2c0e1`）升级，`src/worldbook/`（`320` 条）、`src/regex/`（`12` 条）、`src/scripts/00_mvu_loader.js` 与 `B1-13`（80 处旧 `T0~T7` 战力体系）严格 **`0` 行改动**；`media-urls.mjs` 严格仅 `+3` 条白银试点高清 URL（`109 立绘 + 14 场景 = 123`）；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 **`112/112`** 单测与两轮用户原样配置实机复验（Wave 3 + Round 2 全部 3 项 P1 + 4 项 P2 闭环）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md)（`v0.3.6` 6 路对抗式专项验收蜂群 Wave 4 → Round 2 全票签字报告）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
  - [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md) / [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md) / [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.6` 核心交付摘要
- **头像与高清立绘全端彻底分家底座 + 白银 3 张 `1024×1536` 试点精绘（`media-urls.mjs` + `media-helper.js` + `01` / `02` / `04`）**：
  - 全端解耦小圆/列表头像（`avatarUrl` / `formAvatars`）与高清大立绘（`portraitUrl` / `formPortraits` / `portraitKind`），支持为不同形态独立绑定头像与立绘，并为后续四世界全量精修图一键替换打通标准契约；
  - 严格仅上传 3 张白银试点 `1024×1536` 高清 WebP（雾宁 `WfMpe19K2BIp.webp`、厄什栗 `bLXGUXqXIrLD.webp`、灰姑娘 `Z7sas7Ce310l.webp`，媒体总数 `120 -> 123`：`109` 立绘 + `14` 场景，零批量 WIP 上传），同时实拍验证兼容全部三类存量旧图（`600` 方图 / `2048` 宽幅 `splash` / `709×1289` 竖版立绘）。
- **【布局 A】异度同款柔边完整立绘防大头照 + 小手机档案柔边与灯箱**：
  - 状态栏角色舞台升级 `feathered-contain` + `--ks-portrait-edge-bg` `blur(22px)` 同图模糊暗底（`.ks-*` / `.custom-ks-*` 双写免疫 DOMPurify），彻底消除宽屏大头照与切头裁切；「隐藏面板」纯赏图采用无裁切展示与单色 `⤢ 放大` 控件，支持 `1024×1536` 全屏灯箱鉴赏；
  - 便携通讯终端角色档案立绘同步升级 Layout A 柔边模糊暗底 + `[⤢ 大图]` 全屏灯箱，双端视觉语言统一。
- **厄什栗 ↔ 灰姑娘多形态实机切换、中途解封与 Round 2 全部 3 项 P1 + 4 项 P2 闭环**：
  - **`R2-P1-01`（双端中途解封与防剧透强锁）**：状态栏控制台与小手机双端支持同局中途通过 `toggleFreeMode(true)` 或 `jumpToChapter(3)` 实时解封厄什栗 ↔ 灰姑娘形态切换，同时 Ch2 严格拒切并强锁异常脏档，杜绝前章剧透；
  - **`R2-P1-02`（`390×844` 锁底 4 Tab）**：长纪年单行省略 + Flexbox `calc(100dvh - 210px)` 锁底 4 Tab（实测 `bottom=675 <= 844` 稳留首屏）；
  - **`R2-P1-03`（Ch2 厄什栗头像零剧透）**：基于 `formAvatars` + `fullbody` 面部聚焦消除 Ch2 厄什栗火焰头像剧透；
  - **4 项 P2 同步收清**：修复小手机档案视觉细节（`#856 [v036-A-P2-1]`）、盲测体验微瑕（`#858 P2-3`）、控制字符输入拦截（`#859 A-P2-01`）以及状态栏副标题去重与纯展示去除 `见阶段差异` 露馅文案（`#860 A-P2-01`）。
- **冻结红线与单份去重严格守住**：`src/worldbook/`（`320` 条）、`src/regex/`（`12` 条）、`src/scripts/00_mvu_loader.js`、`B1-13` 严格 **`0` 行改动**；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入 `1,446,891 B`，**净省 `4,340,673 B`** / 约 `4.14 MiB`，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.6.json`：`5,560,869 bytes`，SHA-256 `E34536D1F8EF863B1861B710F35266306619BA916EE72508F2FA27DBC004F652`
  - `dist/KinderSurprise-v0.3.6.png`：`14,999,216 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `A801393DA6FC3536CF8E2900A5BF315527450B5E7BFA5AA31CB5DD0ED65CCF5F`
- **分片清单与静态安全门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`320` 条 / `9` 碎片一致）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.6` 4 源一致，`357` src / `379` 隐私文件全绿，Gate F 最慢 `0.17ms < 50ms`，Gate H `109立绘+14场景=123` / `112角色/646链(分家2)` + 4 世界 `618` 项零泄漏）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、112/112 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 28/28`、`console-ui 32/32`、`phone-apps 23/23`、`economy 7/7`、`regex-and-security 13/13`）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md)）
- **零越权硬门禁（100% PASS）**：Wave 3 `4/4` + Round 2 `4/4` 累计 **`8/8`** 次实录检查点 + 双轮独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（规范化 SHA-256 `C9933E50...` 亦 100% 一致，7 项非敏感配置原样未动），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（`0 P0 / 0 P1`，累计实图审计 `24` 张精确 IHDR 三视口截图：`18 + 6`）**：
  - **工蜂 1 `audit-opening`（开局大厅 · 严格蒙眼）**：`9.2 / 9.0 / 9.0 / 9.3`（综合 `9.13 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`（状态栏与控制台）**：`9.1/8.3/8.9/8.9 -> 9.3 / 9.3 / 9.3 / 9.2`（综合 `9.28 / 10`，`0 P0 / 0 P1`）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-phone-economy`（小手机与方案 B 经济 · 严格蒙眼）**：`8.8/7.2/7.5/9.2 -> 9.6 / 9.4 / 7.8 / 9.3`（综合 `9.03 / 10`，排版美感 `+2.2`，`0 P0 / 0 P1`）→ **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`（世界书 / 规则 / 防剧透只读审计）**：`9.1 / 9.3 / 9.3 / 9.0`（综合 `9.18 / 10`，冻结红线 `0` 行）→ **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`（脚本生命周期 / 并发串档 / 安全）**：21/21 活体对抗全绿、`112/112` 单测 PASS、`0` 冻结行改动 → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`（纯小白端到端蒙眼体验）**：全动线 `6/6` R2 盲测实图全绿 → **`SIGN-OFF (VETO LIFTED)`**
  - **独立核验 `@verifier`（Wave 4 + Round 2）**：**`2/2 PASS`**

### 3. 明确标注的未验证边界与留存观察
1. **本轮为 0-LLM 纯前端/视觉与交互架构升级，真流式对话基线承接 `v0.3.5`**：`src/worldbook/`、`src/regex/`、`00_mvu_loader.js` 与 `B1-13` 严格 `0` 行改动，真流式多轮对话与世界书渲染基线完整继承 [`docs/qa-report-v0.3.5.md`](docs/qa-report-v0.3.5.md)（零退化）；《影之实力者》《明日方舟：终末地》《无职转生》的真机多轮流式长对话仍待后续实玩补测。
2. **自动化不置 `driver-accepted`**：全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。
3. **试点范围与 C 类观测备忘**：本版严格仅接入白银之城 3 张 `1024×1536` 高清试点精绘（验证分家底座与布局 A 柔边舞台），其余存量角色的高清精修图全量替换留待后续按批上线；剩余非阻断 P2 备忘与 C 类客观性能观测（遵循 `AGENTS.md` 性能优化后置原则，不做提前阉割）详见 [`docs/qa-report-v0.3.6.md`](docs/qa-report-v0.3.6.md)。

## 下一步路线图
1. **四世界全量高清精修立绘一键替换上线**：依托 `v0.3.6` 已验收的头像/立绘分家底座与【布局 A】柔边舞台，按批次将四部世界卡带全部角色的精修立绘无缝接入 `src/registry/media-urls.mjs` 并同步双域容灾索引。
2. **`B1-13` 跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
3. **剩余 B2 产品取舍、定制精绘封面与后续新世界卡带扩展**：对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板择机推进剩余 B2 取舍项与封面替换（`src/card/cover.png`），并沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
