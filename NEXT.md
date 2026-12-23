# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 Stage 3.1（`v0.3.1` · 经济清算 / 资产收租 / 赠礼闭环 / 8 应用风车钱包升级版）在用户原样零改动配置下经 **常驻三席独立验收团（`strict-qa-ai` + `strict-qa-ui` + `blind-ux-player`）全票签字** 的 **[`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md)**（先前有效原样归档见 [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**Stage 3.1（`v0.3.1`）全链路跨世界经济清算、开局捏人三件套、状态栏专属资产自动收租与原子赠礼、8 应用/8 叶片风车「钱包与账单」升级完成，常驻三席独立验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）** — 基于 `v0.3.0`（`68f8387`）升级，`src/worldbook/` 仅在 4 份 `*-RES-001*.md` 末尾纯追加 6 档防通胀物价表（`delLines=0`），其余 `316` 条世界书、`core/`、`regex/manifest.json`、`00_mvu_loader.js` 严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`6/6` 套件 `80/80` 单测与两轮用户原样配置实机复验（R1 -> R2）全部通过。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收文档**：
  - [`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md)（Stage 3.1 三席独立验收团全票签字报告）
  - [`docs/qa-report-v0.3.0.md`](docs/qa-report-v0.3.0.md) / [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md) / [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md)（历史有效原样验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 3.1（`v0.3.1`）核心交付摘要
- **开局捏人三大升级（`01_ks_opening.js`）**：
  - 原创主角开局直接支持本地上传/外链立绘，按 **`worldId::playerName`** 作用域隔离（保护原著主角与跨存档不串图），锁定后直接与状态栏总览立绘和全屏灯箱互通；
  - 新增「精选 + 自定义初始装备」手风琴与「按世界预案 + 自定义初始资产」手风琴，提供实时 **`◈`** 折算显示与初始 `标准信用点` 配置。
- **跨世界通用清算标尺 `标准信用点（◈）` 与四世界经济引擎（`src/scripts/shared/economy-helper.js`）**：
  - 基于 **`BigInt` 微单位** 实现最多 4 位精确小数去尾零（`1 ◈ ≈ 1 元`、`1,000 ◈ = 1 跨界信标`），支持四世界双跳换汇零吞零头；
  - 《无职转生》主钱包切换为整数 **`阿斯拉铜币`** + 完整十进制币种换算（如 `250 Cu -> 2 Silver` 实扣 `200` 余 `50`）；
  - 4 份 `*-RES-001*.md`（`0217`/`0321`/`0423`/`0531`）末尾纯追加 6 档防通胀物价锚点表（`delLines=0`），其余 `316` 条世界书保持 **`0` 改动**。
- **状态栏专属资产自动收租与背包原子「赠予角色」闭环（`02_ks_console.js`）**：
  - 状态栏持有页签落地世界观自适应「专属资产页面」（高对比暗色子卡片 + 金色分组 + 独立元信息胶囊，经营资产与 `自住` 无收益载具精准区分，免疫 ST `.custom-` 前缀）；
  - 落地**自动周期被动收入结算**（支持叙事时间→ISO 自动锚定与同时间戳防重幂等结算）；
  - 落地背包原子 **「赠予角色」** 闭环（防剧透按 `firstVisibleChapter` 过滤送礼对象，扣己/加彼/写入 `[赠礼]` 账单并推 `终端同步::gift_*` 进主线）。
- **便携通讯终端对称升级为 8 应用 + 8 叶片风车（`04_ks_phone.js`）**：
  - 主屏对称升级为 **4+4 双排网格 & 8 叶片风车**（三视口 `1440×900` / `390×844` / `360×800` 零重叠、完整展示 6 字枢纽标题）；
  - 新增第 8 独立应用 **「钱包与账单」**（世界自适应标题 + 总览换汇 / 专属资产 / 60 条 6 分类筛选账单 / 物价与快捷送礼，底部 `bottom: 54px` 避让吐司 + 清晰下拉箭头）。
- **收口 `V030-UI-02` 与保持单份去重瘦身**：
  - 为《明日方舟：终末地》`2048×2048` 宽幅立绘落地 `avatarCrop: 'splash'` 极小头像面部聚焦；
  - `KS_REGISTRY` 单份去重保持生效（仅 `01_ks_opening.js` 注入 1 份 `1,324,061 B`，**净省 `3,972,183 B`**），`economy-helper.js` 精准内联 `01`/`02`/`04`。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.3.1.json`：`5,121,452 bytes`，SHA-256 `5CF11979DA75DFF9A56C046E5044C644CC58CC865996FBC32C6CAB1F20AACB4C`
  - `dist/KinderSurprise-v0.3.1.png`：`13,827,440 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `6F2284A175EB0B5F57572F09201D4E04B69A536FEE8BA9255AD9312E426EE77D`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.3.1` 4 源一致，`320` 世界书 / `12` 正则 / `5` 脚本 / `5` 地图 / `120` 授权双域图床 / 4 世界反向跨界池零本世界泄露，0 隐私路径 / 0 密钥）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**6/6 套件、80/80 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 常驻三席独立验收团全票签字结果（[`docs/qa-report-v0.3.1.md`](docs/qa-report-v0.3.1.md)）
- **零越权硬门禁（100% PASS）**：R1 + R2 全程检查点 + 独立 `@verifier` 双轮盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（100% 原样未动 `gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true`、`openai_max_tokens=65535`、`top_p=1`、`top_k=0`），`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **标准五维最终评分（`0 P0 / 0 P1`，累计实图审计 `20/20` 张三视口精确分辨率截图）**：
  - **`strict-qa-ai`（第 1 席）**：Dim 1 **`9.5 / 10`**｜Dim 2 **`9.7 / 10`**｜Dim 5 **`PASS`** → **`SIGN-OFF`**
  - **`strict-qa-ui`（第 2 席）**：Dim 3 **`9.6 / 10`**（`7.8 -> 9.6`）｜Dim 4 **`9.6 / 10`**（`8.5 -> 9.6`）｜Dim 5 **`PASS`** → **`SIGN-OFF (VETO LIFTED)`**
  - **`blind-ux-player`（第 3 席，全程零读源码、零调用后门）**：美观度 **`9.7 / 10`**（`8.0 -> 9.7`）｜直觉性 **`9.7 / 10`**（`8.6 -> 9.7`）｜操作便捷度 **`9.6 / 10`**（`9.0 -> 9.6`）｜所见即能改 **`9.7 / 10`**（`8.5 -> 9.7`）｜文字精简度 **`9.7 / 10`**（`8.8 -> 9.7`）→ **`SIGN-OFF (VETO LIFTED)`**

### 3. 明确标注的未实测边界与剩余非阻塞观察
1. **场景 A Turn 2 赠礼后真流式上游超时边界**：R1 场景 A Turn 2 在赠礼后发起真流式生成时因上游模型端点 `>245s` 无响应按 Fail-Fast 红线中止（`0` 卡面脚本报错；原子背包扣增、`[赠礼]` 账单与 `0008` `终端同步::gift_*` 落盘已完整实证）。
2. **未在用户个人主力 SillyTavern 实例（`port 8000`）或实体手机真机浏览器中实测**：全部实机验证严格隔离在 `st-test-env`（`port 8123`）无头 Chromium 三视口环境。
3. **非阻塞 P2 留存项**：`V031-UI-03`（佩丽卡卡片微重复称号措辞）不阻塞 `v0.3.1` 发布，留待后续顺手润色。

## 下一步路线图
1. **跨世界 D&D 综合战力评级与装备联动体系重构**：设计并落地面向跨作品对标的 D&D 综合战力评级与装备加成联动模型，平滑替换现有沿袭自蓝本的 `T0..T7` 固定档位体系（同步更新 Zod Schema、状态栏、角色标准格式 v1 与 4 张世界卡带）。
2. **可选视觉微调与封面精绘**：顺手收口 `V031-UI-03` 佩丽卡微重称号，按需替换定制精绘封面 `src/card/cover.png`。
3. **后续新世界卡带扩展**：沿用分片清单、角色标准格式 v1、单份 `KS_REGISTRY` 共享、跨世界 `◈` 经济标尺与「常驻三席独立验收团 + 配置零越权」流程持续挂载新世界。
