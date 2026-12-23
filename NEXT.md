# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.4`**（钱包「方案 B：纯标尺化」重构 + 6 路专项对抗式体检与 A 类一锅端集中纠错 + `AGENTS.md` 永久治理升级）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字** 的 **[`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md)**，配套 A/B/C 三分法完整体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.4` 钱包「方案 B：纯标尺化」跨端重构与全卡 6 路对抗式专项体检一锅端集中纠错全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF (VETO LIFTED)`（A 类 `0 P0 / 0 P1`）+ 4 轮独立 `@verifier` 100% PASS** — 基于 `v0.3.3`（`ecdff04`）升级，`src/worldbook/`（`320` 条）、`src/regex/manifest.json`（`12` 条）、`src/scripts/00_mvu_loader.js` 严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 **`97/97`** 单测与四轮用户原样配置实机复验（R1 真流式 + R2~R4 定点复检）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md)（`v0.3.4` 6 路对抗式专项验收蜂群 R1~R4 全票签字报告）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（`v0.3.4` 全卡 6 路对抗式体检与纠错总账：A 类已清 / B 类待用户拍板 / C 类未来观测备忘）
  - [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md) / [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.4` 核心交付摘要
- **钱包「方案 B：纯标尺化」三端统一与经济同屏 1 秒心算闭环（`economy-helper.js` + `01` / `02` / `04`）**：
  - `标准信用点（◈）` 彻底收口为纯估值与汇率标尺（`=== 0` 时开局大厅、状态栏、小手机钱包与兑换下拉框一律隐藏，彻底消除空钱包噪音与中转黑话；旧存档 `持有.标准信用点 > 0` 时展示温和迁移条并支持一键向上凑整折现为主货币）；
  - `跨界信标（抽卡券）` 独立分栏（紫色卡 + `去结缘 →` / `+ 兑换信标` 双向直达），严格排除在 `cashCredits` 与 `totalCredits` 之外，同屏 1 秒心算 **`总身家估值 = 可用资金 + 固定资产`** 严丝合缝；
  - 底层引入 `BigInt` 极大数与 `999,999,999` 目标上限防溢出/防财富蒸发守卫，整币换整币采用 GCD 精确整手扣款（`changeCredits` 恒为 `0`，不复活信用点），换汇详报 Toast 锚定顶部安全区清晰汇报实扣/到账/留零。
- **6 路对抗式体检 A 类缺陷一锅端集中纠错（全部锁入 `97/97` 单测）**：
  - **开局大厅（`01_ks_opening.js`）**：默认折叠技术自检墙与空预设库令首屏直出 `01 选择世界`；`390/360` 窄屏顶栏升级舒展双行零裁字；复选框恢复单枚干净 `✓`；伙伴卡片去重与首字头像统一；自建模式初识好感/信任自动封顶（`25 / 30`）；终末地双性别管理员严格互斥；
  - **状态栏与控制台（`02_ks_console.js` + `status-bar-shell.html`）**：隐藏冗余头卡消灭三重叠脸并提升亮图可读性；`390/360` 移动端底栏 4 Tab（单色几何图标 `◎/◉/▣/▤`）稳留首屏；统一千分位与中文币名（消除 `盎司 1,500 盎司` 叠字与 `第 2 章 · 第一章` 双前缀）；清除 `SP-C02-E01` 等机器编号与 `非性爱状态`；视觉控制台高危按钮暗红隔离并补齐角色检索与单条恢复默认；纯 UI 剧透遮罩覆盖 `characterAttitude`/`innerThought` 及白银前章剧透词；DOMPurify `.custom-` 前缀全覆盖；
  - **小手机全 8 应用（`04_ks_phone.js`）**：桌面与 `360×800` 钱包均首屏完整露出橙色 `⇄ 确认兑换` 且 `固定资产 0 ◈` 不断词；通讯录默认激活 `当前世界` 并全链路过滤被顶替主角（如 `海基`）及跨界/未出生角色，前章灰姑娘彻底脱敏为 `厄什栗 · 事务所文书助手`（`0` 元标注、`0` 身份剧透、横向布局零错位）；跨界结缘保底规则与抽中去向消除矛盾；委托板统一千分位并中文化 `落石帮`；论坛清除未来时间戳；
  - **世界书门控、注册表与脚本底层稳定性（`mvu-bridge.js` + `01`~`04` + `registry`）**：`syncWorldbook()` 补齐章节/阵亡/自由模式门控（无职 Ch4 实测未出生露西 `582/583` 双双禁用）；终末地补全全部 6 名漏注册 NPC（全库 4 世界 `notInRegCount=0`、`fvDiffs=0`）并补齐 `MARTIN` 保护锁与 `ARDASHIR` 伪装期；`02` 补齐卸载清理、MVU Host Bridge 实现引用计数卸载与宿主级串行写入队列、三端统一 `resolveChatId()` + `chatEpoch` 消除跨聊串档与 `chat_id_changed` 事件名误写、移除全局 IDB `store.clear()` 保护手机壁纸与人设资源。
- **工程治理永久升级（`AGENTS.md`）**：更新 4 部作品清单，正式确立「常驻多蜂对抗式专项验收团制度（三签字席 + 6 路分域审计 + 挑战设计本身权限 + 严禁礼貌高分与只照单打勾）」、「经济界面同屏可算账铁律」与「移动端性能优化后置原则」。
- **冻结边界与单份去重严格守住**：`src/worldbook/`（`320` 条）、`src/regex/manifest.json`（`12` 条）、`src/scripts/00_mvu_loader.js` 严格 **`0` 行改动**；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入 `1,361,957 B`，**净省 `4,085,871 B`**）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.4.json`：`5,386,569 bytes`，SHA-256 `7ED7FDA5F5D97BAA1BB0D9283099DD221CA9ECB140EFCBEB13CFF6721E576643`
  - `dist/KinderSurprise-v0.3.4.png`：`14,534,416 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `B7BCADAEB2E0702D702D046F1485295E214FB7F5CCED9FB862DB96E074E73DB2`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.4` 4 源一致，`320` 世界书 / `12` 正则 / `5` 脚本 / `5` 地图 / `120` 授权双域图床 / 4 世界反向跨界池零本世界泄露，0 隐私路径 / 0 密钥）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、97/97 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md)）
- **零越权硬门禁（100% PASS）**：累计 **`21/21`** 次实录检查点（`R1 9/9 + R2 4/4 + R3 4/4 + R4 4/4`）+ 4 轮独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（规范化 SHA-256 `C9933E50...` 亦 100% 一致，7 项非敏感配置原样未动），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（A 类 `0 P0 / 0 P1`，累计实图审计 `68/68` 张三视口精确分辨率截图）**：
  - **工蜂 1 `audit-opening`（开局大厅 · 严格蒙眼，R3 解否）**：审美 `5.5 -> 8.8`｜实用 `5.5 -> 8.3`｜信息排布 `5.0 -> 8.6`｜小白 3 秒看懂 `4.5 -> 8.5` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 2 `audit-status-bar`（状态栏与控制台，R2 解否，R3 顺清剩余 P2）**：审美 `5.5 -> 8.2`｜实用 `6.0 -> 8.6`｜信息排布 `5.5 -> 8.7`｜小白 3 秒看懂 `5.0 -> 8.5`（综合 `8.5 / 10`）→ **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-phone-economy`（小手机与方案 B 经济 · 严格蒙眼，R4 解否）**：经济算账 `6.0 -> 9.6`｜跨界防剧透 `4.5 -> 9.4`｜8 应用架构与顺手度 `6.5 -> 9.2`｜视觉与文案一致 `6.8 -> 9.3` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 4 `audit-worldbook-ai`（世界书 / 规则 / 防剧透只读审计，R2 解否）**：A 类门控与注册表全闭环（`notInRegCount=0`、`fvDiffs=0`、无职 Ch4 露西双条禁用），冻结 B 类零私改留待拍板 → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 5 `audit-scripts-stability`（脚本生命周期 / 并发串档 / BigInt / CSS 安全，R2 解否）**：13/13 项 A 类缺陷（4 P0 + 7 P1 + 2 P2）源码与活体对抗全闭环，安全红线 0 违规 → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-newcomer-e2e`（纯小白端到端蒙眼体验，R3 解否）**：全部 A 类小白卡顿与三端不一致项清零（0 跨界/顶替角色穿帮、标题零裁字、保底规则无矛盾）→ **`SIGN-OFF (VETO LIFTED)`**

### 3. 明确标注的未验证边界与 B/C 类留存清单
1. **R2–R4 为 0-LLM 定点复检，继承 R1 真机流式实证**：R1 已在用户原样配置下跑通 2 轮真实流式交互（含轮间换汇 + 跨界抽卡 + 状态同步 `0` 偏差，并实锤暴露出冻结世界书 `0002` 时间格式冲突与剧透隔离破口）；R2–R4 聚焦 A 类前端/门控/防剧透复验（0-LLM），继承 R1 真流式实证（详见 [`docs/qa-report-v0.3.4.md`](docs/qa-report-v0.3.4.md)）。
2. **自动化不置 `driver-accepted`**：全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。
3. **B 类待用户拍板清单 & C 类未来终期性能观测备忘**：全部冻结世界书/正则问题（B1：方案 B 核心 `0010`/`0002`/`0011`/`0004` 与 4 份物价表对齐、`0002` 时间格式冲突、`SP/EIS/EF/MT` 剧透铁律 `constant:false` Catch-22、`0010` `_DEFAULT_MAX_CHAPTERS` 漏配、80 处 `tier` 对齐等）与大产品方向取舍（B2）均严格零私改，完整沉淀在 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 供总管请示用户拍板；C 类移动端客观观测（如 `390×844` DOM 节点数与高频重绘）严格遵守 `AGENTS.md` 性能优化后置原则，不作提前阉割。

## 下一步路线图
1. **解冻并集中治理 B1 世界书/正则体检项（待用户拍板）**：依据 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 第二部分 B1 清单，按用户批复一次性修复方案 B 世界书口径、`0002` 纪年时间冲突、4 世界剧透铁律 Catch-22、`_DEFAULT_MAX_CHAPTERS` 补齐与 `tier` 对齐，并按 B2 批复推进大产品体验减法。
2. **跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
3. **定制精绘封面与后续新世界卡带扩展**：按需替换定制精绘封面 `src/card/cover.png`，并沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、方案 B 纯标尺经济与「常驻多蜂 6 路对抗式专项验收团 + 配置零越权」流程持续挂载新世界。
