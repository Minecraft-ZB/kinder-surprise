# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.2`**（预设零重名拦截 + 异度风格方案 A 通透立绘舞台 + 标签去重 + Turn 2 赠礼真机流式闭环）在用户原样零改动配置下经 **常驻三席独立验收团（`strict-qa-ai` + `strict-qa-ui` + `blind-ux-player`）全票签字** 的 **[`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.2` 预设零重名防误触、方案 A 通透大背景立绘独立舞台、角色头部标签去重与真机流式 Turn 2 赠礼消费闭环全部落地，常驻三席独立验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`；UI 与盲测席均为 `0 P2`）** — 基于 `v0.3.1`（`b208a81`）升级，`src/worldbook/`、`src/regex/`、`src/scripts/00_mvu_loader.js` 严格 **`0` 行改动**，`03_zod_schema.js` 与 `04_ks_phone.js` 严格 `+2/-2` 版本号同步；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 `83/83` 单测与两轮用户原样配置实机复验（R1 -> R2）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收文档**：
  - [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md)（`v0.3.2` 三席独立验收团全票签字报告）
  - [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.2` 核心交付摘要
- **开局预设零重名拦截与琥珀警示覆盖（`src/scripts/01_ks_opening.js`）**：
  - 跨聊天预设「保存为新预设」与「重命名」严格拦截同名冲突，弹出专用确认弹窗，将危险操作「覆盖同名预设」升级为醒目暖琥珀警示样式（`.ks-opening-btn-warning`），与安全深灰「换个新名字」清晰分层防误触。
- **异度风格方案 A 通透立绘 + 顶栏下方独立舞台（`02_ks_console.js` + `status-bar-shell.html`）**：
  - 独立舞台 `.ks-status-stage-body` 严格起自 `.ks-status-topbar` 下方（4 世界 × 3 视口 `10/10` 实测 `stageStrictlyBelowTopbar === true`，零切头、折叠/展开无损往返），并按三类比例精准对齐 `object-position`（`headshot 50% 12%`、`fullbody 50% 3%`、`splash 50% 10%`）；
  - 激活角色胶囊升级高对比度深青玻璃底，`当前态度` 补齐暗色磨砂内衬，移动端 `<=720px` 卡片底透明度提至 `.60` 保证亮色背景清晰可读；
  - 纯欣赏模式彻底隐藏右下角重复放大提示，画面仅留左上角 `UI 显示界面` 与 `🔍 放大` 两枚精简控件。
- **角色头部标签智能去重并关闭 `V031-UI-03`**：
  - 清除佩丽卡等角色头部重复称号徽章，并在 `390×844` / `360×800` 窄屏将雾宁长身份标签收敛为单行（`roleBadgeLineCount === 1`，消除末尾孤字折行）。
- **真机流式补齐 `v0.3.1` 遗留 Turn 2 赠礼消费闭环**：
  - 在真实上游模型流式回合中完整实证赠礼闭环：`银纹防身怀表 2 -> 1`、阿芙收礼自然回馈、`终端同步::gift_*` 净空核销、好感度 `26 -> 29` / 信任度 `26 -> 28` 落盘闭环。
- **冻结边界与单份去重严格守住**：
  - `src/worldbook/`、`src/regex/`、`src/scripts/00_mvu_loader.js` 严格 **`0` 行改动**，`03_zod_schema.js` 与 `04_ks_phone.js` 仅 `+2/-2` 版本号同步；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入 `1,324,061 B`，**净省 `3,972,183 B`**）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.2.json`：`5,169,922 bytes`，SHA-256 `1E449D0E2B6129D185CB19F13D49E789F8A9AE59EA4B0748A49FCB1E24F250BD`
  - `dist/KinderSurprise-v0.3.2.png`：`13,956,696 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `32EBF8DD9E290927F5E2B6AD3A4867A94B06E4A20C234ABF2E6D3F75862EAAAF`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.2` 4 源一致，`320` 世界书 / `12` 正则 / `5` 脚本 / `5` 地图 / `120` 授权双域图床 / 4 世界反向跨界池零本世界泄露，0 隐私路径 / 0 密钥）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、83/83 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 常驻三席独立验收团全票签字结果（[`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md)）
- **零越权硬门禁（100% PASS）**：累计 **`13/13`** 检查点（R1 `8/8` + R2 `5/5`）+ 独立 `@verifier` 双轮盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（100% 原样未动 `gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true`、`openai_max_tokens=65535`、`top_p=1`、`top_k=0`），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **标准五维最终评分（`0 P0 / 0 P1`，累计实图审计 `27/27` 张三视口精确分辨率截图）**：
  - **`strict-qa-ai`（第 1 席）**：Dim 1 **`9.6 / 10`**｜Dim 2 **`9.8 / 10`**｜Dim 5 **`PASS`** → **`SIGN-OFF`**
  - **`strict-qa-ui`（第 2 席）**：Dim 3 **`9.8 / 10`**（`7.6 -> 9.8`）｜Dim 4 **`9.7 / 10`**（`8.8 -> 9.7`）｜Dim 5 **`PASS`** → **`SIGN-OFF (VETO LIFTED)`**（`0 P0 / 0 P1 / 0 P2`）
  - **`blind-ux-player`（第 3 席，全程零读源码、零调用后门）**：美观度 **`9.9 / 10`**（`9.8 -> 9.9`）｜直觉性 **`9.9 / 10`**（`9.8 -> 9.9`）｜操作便捷度 **`9.8 / 10`**（`9.7 -> 9.8`）｜所见即能改 **`9.8 / 10`**（`9.7 -> 9.8`）｜文字精简度 **`9.9 / 10`**（`9.9 -> 9.9`）→ **`SIGN-OFF (VETO LIFTED)`**（`0 P0 / 0 P1 / 0 P2`）

### 3. 明确标注的未验证边界与非阻塞观察
1. **自动化不置 `driver-accepted`**：本轮实机测试全部隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。
2. **「覆盖同名预设」实机覆盖写入路径**：重名拦截逻辑与覆盖写回分支已由离线单测（`83/83`）及 8123 实机弹窗样式/结构核验覆盖，8123 实机测试为保持环境洁净未实际点击覆盖既有旧预设。
3. **非阻塞 AI 观察项**：`V032-AI-01..03` 均属轻微非阻塞 P2（详见 `docs/qa-report-v0.3.2.md`），不阻塞 `v0.3.2` 发布。

## 下一步路线图
1. **跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **定制精绘封面与零星 P2 打磨**：按需替换定制精绘封面 `src/card/cover.png` 并跟进 `V032-AI-01..03` 提示词微调。
3. **后续新世界卡带扩展**：沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、跨世界 `◈` 经济标尺与「常驻三席独立验收团 + 配置零越权」流程持续挂载新世界。
