# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.3.3`**（小手机风车桌面彻底移除与清爽单一自由桌面重构 + 旧存档热迁移归一化 + 本地壁纸选图显式化 + 主动来信跨世界/未出生联系人防剧透）在用户原样零改动配置下经 **常驻三席独立验收团（`strict-qa-ai` + `strict-qa-ui` + `blind-ux-player`）全票签字** 的 **[`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.3.3` 便携通讯终端风车桌面彻底移除、8 应用清爽单一自由桌面重构（4+4 双页 / 合一页切换、自由排序与本地壁纸选图）、旧存档无损热迁移归一化与主动来信防剧透过滤全部落地，常驻三席独立验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）** — 基于 `v0.3.2`（`50d8a4b`）升级，`src/worldbook/`、`src/regex/`、`src/scripts/00_mvu_loader.js`、`src/ui/` 严格 **`0` 行改动**，`01_ks_opening.js`（`+1/-1`）、`02_ks_console.js`（`+2/-2`）、`03_zod_schema.js`（`+2/-2`）严格仅版本号同步；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 `85/85` 单测与两轮用户原样配置实机复验（R1 -> R2）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收文档**：
  - [`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md)（`v0.3.3` 三席独立验收团全票签字报告）
  - [`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md) / [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md) / [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.3.3` 核心交付摘要
- **彻底移除小手机风车桌面并统一为清爽单一自由桌面（`src/scripts/04_ks_phone.js`）**：
  - 全量移除 `.ks-p-windmill-*` 样式（`= 0`）与全部 `双桌面` 残留文案（`= 0`），统一收口为 8 应用单一自由桌面，支持 **4+4 双页 / 全部 8 应用合一页切换** 与应用自由排序；顶部单行工具栏去除终端名重复回声，精简展示 `自由桌面 · 第 1 页` / `自由桌面 · 全部应用`（关闭 `V033-UI-04` / `P2-UX-33-02`）；
  - 内置旧存档热迁移归一化逻辑：旧版存档中记录的风车模式配置在加载时自动无损切换为单一自由桌面，零报错、零布局异常。
- **统一命名与显式本地壁纸选图按钮（关闭 `V033-UI-01` / `P1-UX-33-01` / `P1-UX-33-02`）**：
  - 设置项与底部通用导航统一收口为 **`壁纸与桌面`** 与 **`━━ 返回桌面 ━━`**；
  - 消除玩家面 `IDB` 缩写，改以大白话标注 **`本地自定义壁纸（离线保存在当前浏览器，无外链）`**，提供高对比度显式 **`[🖼 选择本地壁纸]`** 按钮（实测 `111×32`，突破 ST 默认隐藏样式，`fileClickTriggered=true`）。
- **主动来信联系人防跨世界 / 未出生角色剧透闭环（关闭 `V033-UI-03`）**：
  - `getProactiveSettingsContacts` 叠加排除名单、未登场/不可用过滤与「本世界 / 本档 MVU / 已有私聊」三重判定，并对副标做防剧透清洗；实机证实《白银之城》Ch1 仅显示 `28` 名本世界角色（`crossWorldLeakCount=0`），《无职转生》Ch4 仅显示 `23` 名合时角色（`lucieCount=0`、`sylphySpoilerCount=0`、`hasFitz=true`、`crossWorldCount=0`），同时保留已入局跨界角色与既有私聊联系人的可用性。
- **移动端窄屏对齐与玩家面大白话文案收口（关闭 `V033-UI-02` / `P2-UX-33-01` / `P2-UX-33-03`）**：
  - `360×800` 窄屏下主动来信联系人勾选框严格单行不折行（`28/28` `flexWrap="nowrap"`，`misalignedCount=0`）；
  - 独立 LLM 模式帮助文案清除 `TavernHelper.generate*` 内部术语，改为直白易懂的轻量直连说明。
- **冻结边界与单份去重严格守住**：
  - `src/worldbook/`、`src/regex/`、`src/scripts/00_mvu_loader.js`、`src/ui/` 严格 **`0` 行改动**，`01_ks_opening.js`（`+1/-1`）、`02_ks_console.js`（`+2/-2`）、`03_zod_schema.js`（`+2/-2`）严格仅版本号同步（`0.3.2 -> 0.3.3`）；`KS_REGISTRY` 单份去重完好（`01_ks_opening.js` 唯一注入，其余 4 脚本 `0` 份）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.3.json`：`5,166,208 bytes`，SHA-256 `C55D67A39BED033B7D77D32EF3100BE808CDD68E1EBCE61EADCDBB5FD90A64A5`
  - `dist/KinderSurprise-v0.3.3.png`：`13,946,792 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `E83145452B60B3D4F53CA129791E91990F347ABCDA93DE21EBFB1632984505A0`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.3` 4 源一致，`320` 世界书 / `12` 正则 / `5` 脚本 / `5` 地图 / `120` 授权双域图床 / 4 世界反向跨界池零本世界泄露，0 隐私路径 / 0 密钥）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、85/85 用例 PASS**（`0` 失败、`0` 跳过；含 `test-phone-apps.mjs` `15/15`）。

### 2. 常驻三席独立验收团全票签字结果（[`docs/qa-report-v0.3.3.md`](docs/qa-report-v0.3.3.md)）
- **零越权硬门禁（100% PASS）**：累计 **`8/8`** 实录检查点（R1 `4/4` + R2 `4/4`）+ 独立 `@verifier` 双轮盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（100% 原样未动 `gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true`、`openai_max_tokens=65535`、`top_p=1`、`top_k=0`），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **标准五维最终评分（`0 P0 / 0 P1`，累计实图审计 `18/18` 张三视口精确分辨率截图）**：
  - **`strict-qa-ai`（第 1 席）**：Dim 1 **`9.7 / 10`**（`9.6 -> 9.7`）｜Dim 2 **`9.9 / 10`**（`9.8 -> 9.9`）｜Dim 5 **`PASS`** → **`SIGN-OFF`**（`0 P0 / 0 P1 / 0 P2`）
  - **`strict-qa-ui`（第 2 席）**：Dim 3 **`9.6 / 10`**（`8.4 -> 9.6`）｜Dim 4 **`9.7 / 10`**（`8.8 -> 9.7`）｜Dim 5 **`PASS`** → **`SIGN-OFF (VETO LIFTED)`**（`0 P0 / 0 P1`，2 项既有轻微非阻塞 P2）
  - **`blind-ux-player`（第 3 席，全程零读源码、零调用后门）**：美观度 **`9.7 / 10`**（`9.3 -> 9.7`）｜直觉性 **`9.8 / 10`**（`8.2 -> 9.8`）｜操作便捷度 **`9.7 / 10`**（`8.8 -> 9.7`）｜所见即能改 **`9.7 / 10`**（`8.2 -> 9.7`）｜文字精简度 **`9.6 / 10`**（`8.8 -> 9.6`）→ **`SIGN-OFF (VETO LIFTED)`**

### 3. 明确标注的未验证边界与非阻塞观察
1. **纯小手机前端补丁（0-LLM 实机复验，继承 `v0.3.2` 真机流式实证）**：本版对世界书、正则、MVU 加载器与核心状态栏严格 `0` 行改动，R1/R2 实机复验聚焦小手机前端交互与防剧透（0-LLM），AI 主线流式扮演与 Turn 2 赠礼消费闭环继承 `v0.3.2` 真机流式实证（[`docs/qa-report-v0.3.2.md`](docs/qa-report-v0.3.2.md)）。
2. **本地壁纸实际文件上传渲染未在浏览器内执行**：`[🖼 选择本地壁纸]` 按钮已实测清晰可见（`111×32`）且点击可触发原生文件选择器（`fileClickTriggered=true`），但自动化未在浏览器内实际上传本地图片二进制文件做端到端落地渲染。
3. **自动化不置 `driver-accepted`**：本轮实机测试全部隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境；**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收尚未由作者本人执行确认**。
4. **非阻塞既有 P2 观察项**：`V033R2-UI-01..02`（`360px` 下「上下文摘要与同步选项」2 枚既有勾选框折行与 `D-01 接口` 术语、设置页联系人列表侦探副标末尾 1 字截断）及延续的 `V032-AI-01..03` 均属轻微非阻塞 P2（详见 `docs/qa-report-v0.3.3.md`），不阻塞 `v0.3.3` 发布。

## 下一步路线图
1. **跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **定制精绘封面与零星 P2 打磨**：按需替换定制精绘封面 `src/card/cover.png`，并择机收口 `V033R2-UI-01..02` 与 `V032-AI-01..03`。
3. **后续新世界卡带扩展**：沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、跨世界 `◈` 经济标尺与「常驻三席独立验收团 + 配置零越权」流程持续挂载新世界。
