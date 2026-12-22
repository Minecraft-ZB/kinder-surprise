# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 Stage 2.9（`v0.2.5`）在用户原样零改动配置下经 **常驻三席独立验收团（`strict-qa-ai` + `strict-qa-ui` + `blind-ux-player`）全票签字** 的 **[`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md)**（先前有效原样归档见 [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**Stage 2.9（`v0.2.5`）状态栏多楼层稳态切换、角色与主角清晰大立绘展柜、世界观自适应去废字段、移动端贴边悬浮球与视觉弹窗本地传图全线落地，常驻三席独立验收团全票 `SIGN-OFF`（`0 P0 / 0 P1`）** — 基于 `v0.2.4`（`4c3a333`）升级，`src/worldbook/` 与 `src/regex/manifest.json` 严格保持 **`0` 行改动**；离线 `8/8` 硬门禁（`High=0`）、`63/63` 自动化单测与两轮用户原样配置实机复验（R1 -> R2）全部通过。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收文档**：
  - [`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md)（Stage 2.9 三席独立验收团全票签字报告）
  - [`docs/qa-report-v0.2.4.md`](docs/qa-report-v0.2.4.md) / [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)（Stage 2.8 开局大厅 UX 改造与验收归档）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2.9（`v0.2.5`）核心落地摘要
- **多楼层状态栏按实例隔离与零弹回切换（`src/scripts/02_ks_console.js`）**：
  - 将原先全局共享的激活角色选中态改为按状态栏 DOM 实例独立维护，配合角色关系轨节点原地差量复用与 `MutationObserver` 自激切断，彻底消除多楼层共存时切角弹回与闪动（实机 Floor 0=2 人 vs 最新 Floor 4=5 人 8 连快切 + 720ms 静待：`bounceBackCount=0`、`allDomNodesReused=true`）。
- **角色清晰大立绘展柜、主角总览立绘与视觉弹窗精修（`02_ks_console.js` + `status-bar-shell.html`）**：
  - 角色页新增 **`196×212`** 清晰大立绘展柜与点击放大灯箱，兼顾《白银之城》1:1 胸像饱满构图与《想要成为影之实力者！》520×537 全身立绘从头到靴零裁切，希德↔暗影形态切换立绘稳态刷新；
  - 扮演原著主角（雾宁 / 海基 / 希德等）时在概览页自动呈现主角专属立绘并支持全屏高清灯箱鉴赏；
  - 视觉设置弹窗顶部新增主角自定义头像/立绘区，采用抗 SillyTavern 全局 `input[type="file"]` 隐藏规则的可见本地选图按钮（`选择本地头像/立绘` / `选择本地背景图片` / `选择本地立绘`）与紧凑 `36px` 单行链接框，清除副标题开发术语，并修复信任度编辑铅笔孤立换行。
- **状态栏世界观自适应清理**：
  - 针对不适用旧蓝本概念的世界自动隐藏 `羁绊契合度`、`战力与羁绊` 与空白老蓝本占位格，两世界 4 页签零 `不适用` 噪音。
- **移动端 `P2-UX-04` 彻底闭环（`04_ks_phone.js`）**：
  - `390×844` 与 `360×800` 窄屏下将 `#ks-phone-fab` 收敛为右侧贴边 **`38×38`** 紧凑悬浮按钮，实测水平 `+14px`、垂直 `+6px` 完全避让状态栏边缘，零遮挡零重叠。
- **冻结红线严格守住**：`src/worldbook/` 与 `src/regex/manifest.json` 对比 `v0.2.4`（`4c3a333`）严格 **`0` 行改动**。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.5.json`：`4,755,021 bytes`，SHA-256 `0953AE0101675059831FC6F9E0868BD518031096C8AEB1409B81D48E9A718F5A`
  - `dist/KinderSurprise-v0.2.5.png`：`12,850,288 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `F38E152E3FAEA4262136FD2074B8E2E677358F715DA0D582FFFC211792BD77EC`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.2.5` 4 源一致，`148` 世界书 / `12` 正则 / `5` 脚本 / `2` 地图 / `55` 授权图床 / 反向跨界池零泄漏，0 隐私路径 / 0 密钥）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**5/5 套件、63/63 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 常驻三席独立验收团全票签字结果（[`docs/qa-report-v0.2.5.md`](docs/qa-report-v0.2.5.md)）
- **零越权硬门禁（100% PASS）**：R1（7 时间点）+ R2（3 时间点）共 `10/10` 检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`（100% 原样未动 `gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true`、`openai_max_tokens=65535`、`top_p=1`、`top_k=0`），`OpenAI Settings/` 0 改动，`LISTEN_8123=0`、`LISTEN_9333=0`。
- **标准五维最终评分（`0 P0 / 0 P1`，累计覆盖 `16/16` 张三视口精确分辨率实拍截图）**：
  - **`strict-qa-ai`（第 1 席）**：Dim 1 **`9.4 / 10`**｜Dim 2 **`9.8 / 10`**｜Dim 5 **`PASS`** → **`SIGN-OFF`**
  - **`strict-qa-ui`（第 2 席）**：Dim 3 **`9.6 / 10`**（`8.5 -> 9.6`）｜Dim 4 **`9.6 / 10`**（`8.3 -> 9.6`）｜Dim 5 **`PASS`** → **`SIGN-OFF (VETO LIFTED)`**
  - **`blind-ux-player`（第 3 席，全程零读源码、零调用后门）**：美观度 **`9.7 / 10`**（`9.4 -> 9.7`）｜直觉性 **`9.6 / 10`**（`8.3 -> 9.6`）｜操作便捷度 **`9.6 / 10`**（`8.2 -> 9.6`）｜所见即能改 **`9.7 / 10`**（`8.0 -> 9.7`）｜文字精简度 **`9.7 / 10`**（`9.5 -> 9.7`）→ **`SIGN-OFF (VETO LIFTED)`**

### 3. 明确标注的未实测边界与剩余非阻塞观察
1. **未在用户个人主力 SillyTavern 实例（`port 8000`）或实体手机真机浏览器中实测**：全部实机验证严格隔离在 `st-test-env`（`port 8123`）的无头 Chromium 三视口环境。
2. **本地选图写入 IndexedDB 的跨刷新持久化与极窄屏细节**：Round 2 已实证三处本地选图按钮可见且成功触发原生文件选择器；实际选入大图写入浏览器存储后的跨刷新读取、以及 `360px` 极窄屏极少数括号折行细节列为后续顺手观察项。
3. **未覆盖其他第三方模型预设与 20+ 回合长程耐力跑**：本轮权威验收基于用户既定原样配置。

## 下一步规划
1. **跨世界综合战力评级体系重构**：设计并落地更契合多世界观叙事与跨作品对标的综合战力评估模型，平滑替换当前沿袭自旧蓝本的 `T0..T7` 固定档位体系（同步对齐 Zod Schema、状态栏、角色标准格式 v1 与各世界卡带）。
2. **接入第 3、第 4 部正式作品世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（《明日方舟：终末地》）与 `mushoku-tensei`（《无职转生》），按分片清单与角色标准格式 v1 扩展世界池，并继续执行「常驻三席独立验收团制度」与「测试酒馆配置零越权红线」。
3. **按需收口零星非阻塞 P2 体验项**：包括终端微调细节与定制精绘封面 `src/card/cover.png` 替换。
