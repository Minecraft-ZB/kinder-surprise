# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

> [!NOTE]
> **有效验收口径声明**：此前因未经授权改动 `st-test-env` 配置产生的历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) **持续保持正式作废（VOIDED / INVALIDATED）**，严禁作为验收依据。当前最新权威有效验收报告为 Stage 2.6（`v0.2.2`）在用户原样零改动配置下从零重测签字的 **[`docs/qa-report-v0.2.2.md`](docs/qa-report-v0.2.2.md)**（先前 `v0.2.1` 原样报告 `docs/qa-report-v0.2.1-pristine.md` 作为历史归档保留）。

## 当前阶段
- **状态**：**Stage 2.6（`v0.2.2`）精准回退 Flash 妥协补丁 + 用户原样配置从零重测双验收官 `SIGN-OFF` 全部完成（0 P0 / 0 P1）** — 完整还原 `1e76246` 高水准通用规则与原作世界书细节，同时 100% 保留全部纯工程/UI 修复与 Shift-Left 防线；离线 `8/8` 硬门禁（`High=0`）、`46/46` 自动化单测与双世界 × 三视口真实流式实机重测全部通过并已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收报告**：[`docs/qa-report-v0.2.2.md`](docs/qa-report-v0.2.2.md)（历史作废报告 `docs/qa-report-v0.2.1.md` 持续标注 **VOIDED / INVALIDATED**）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2.6（`v0.2.2`）精准回退与工程保留摘要
- **精准回退至 `1e76246`（消除面向弱模型 Flash 的削减与保姆规则）**：
  - 逐字节回退核心规则 `0002_id2_变量更新规则.md`（恢复完整 ~13.7k 字状态更新规格）、`0012_id12_世界观与角色行为规则.md`、`0009_id9_快捷行动选项.md`；
  - 逐字节回退《白银之城》原作章节与档案 `0201_id201_SP-C02_第一章_焚尽灰姑娘.md`、`0224_id224_SP-CHAR-CINDERELLA-001_灰姑娘_详.md`、`0225_id225_SP-CHAR-CINDERELLA-001_灰姑娘_略.md`（撤销 EJS 强锁正文的妥协），并完整还原 `silver-palace/world-entries.json` 全部 **20/20** 条目的原始关键词 `keys`；
  - 手术级清理 `0003_id3_核心主持规则.md` 与 `0006_id6_待处理事件导演.md`（去除 Flash 八股黑名单、上午夜风挑刺与保姆提示，仅保留动态 `/身份/姓名` EJS 绑定与 `ksEventRegistry` `try/catch` 安全保护）。
- **100% 保留纯工程、交互与安全修复**：保留 `0010_id10_公共函数.md` detached-`this` 闭包修复、`02_ks_console.js` 异步 MVU 订阅与 `0006` 高潮同步结算闭环、单字名「努」防误触（`uid:348/349`）、死王后与未选双子隔离、玩家可见文案与 `buildTags` 分离、状态栏单行胶囊轨/移动端 `dvh` 浮层/Toast/Memory Dock/`fullbody` 头像聚焦裁剪、`<call_tool:*>` 清洗、开局主角自带装备、终端 UI 发送锁/收款托管结清与 `AGENTS.md` 双治理红线。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.2.json`：`4,472,360 bytes`，SHA-256 `85773DD31961985BAB47ED19FFEEBF1A7412949BA68F98CEB7A63E384E643502`
  - `dist/KinderSurprise-v0.2.2.png`：`12,096,528 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `FF0A240336721D6DF2BA18F47363ACFD2882477C3ADE5875F588ACA42F869B3D`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.2.2` 4 源一致，`148` 世界书 / `12` 正则 / `5` 脚本 / `2` 地图 / `55` 授权图床 / `100` 反向跨界池零泄漏，Gate G 零「奇趣」/玩家文案干净）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**5/5 套件、46/46 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 原样配置从零重测与双验收官最终签字（[`docs/qa-report-v0.2.2.md`](docs/qa-report-v0.2.2.md)）
- **零越权硬门禁（100% PASS）**：`st-test-env` `oai_settings` 全程与测试前快照 `settings_default-user_20261222-171348.json`（SHA-256 `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`）逐字节一致（`preStart` / `midTest` / `postShutdown` + 独立 `@verifier` 复核 100% 匹配）；完整保持用户既定配置（`gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true` `tools=["mie_reply"]`、`openai_max_tokens=65535`、`top_p_openai=1`、`top_k_openai=0`）；停机确认 `LISTEN_8123=0`、`LISTEN_9333=0`。
- **关键升级实证**：恢复完整 `0002` 后，6 轮流式主线总计完成 **107 项** 合规状态跃迁（对比 `v0.2.1` 77 项），主动沉淀探案线索、完整 5 段式态度、钟楼火漆密令道具、性爱经验与日志；恢复完整 `0201`/`0224`/`0225` 与 20/20 白银关键词后，自然触发白银世界书且全部 3 轮正文 `<story_scene>` 与 `<JSONPatch>` 仍保持 **0 剧透泄露**；`EIS-T3` 实现 `0006` 高潮 + `0008` 同步双核销（`私密档案._总高潮次数 0 -> 1` 且 `+2500ms` 零双算、`nextTurn0006Chars === 0`）；`23/23` 张三视口（`1440×900` / `390×844` / `360×800`）全新截图逐像素通过。
- **五维最终签字评分（`SIGN-OFF` — `0 P0 / 0 P1`）**：
  - **Dim 1（AI 扮演、防剧透与提示词质量）**：**`9.4 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 2（MVU + Zod 变量更新与机制闭环）**：**`9.5 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 3（视觉设计、审美与排版）**：**`9.2 / 10`**（`strict-qa-ui` 签字通过）
  - **Dim 4（真实交互手感与容错）**：**`8.9 / 10`**（`strict-qa-ui` 签字通过）
  - **Dim 5（工程健康、红线合规与零越权校对）**：**`PASS`**（`0` 报错、`0` 断图、`0` 横向溢出、`0` 固定浮层塌陷、`0` 原始 EJS / `<call_tool:*>` 泄露、`LISTEN_8123=0`、`LISTEN_9333=0`）。

### 3. 透明汇报用户决策项与非阻塞 P2 待办（`v0.2.3+`）
- **用户决策观察项（不做暗箱提示词魔改）**：在《影之实力者》中自建 6 字职业化主角名「米德加见习骑士」时，`咩咩预设` 的第三人称 `{{user}}`（ST Persona「徐空」）与 `0003` 产生双轨折中（T2/T3 第三人称旁白出现 7×/16×「徐空」，但全部 NPC 对白、`心里话`、`性爱日志` 与 `<JSONPatch>` 均 100% 保持「米德加见习骑士」；而在《白银之城》使用真实人名「雾宁」时全程 `0` 次「徐空」）。建议维持 **Option A（零改动，正常游玩在开局填写个人角色名或对齐 Persona）**，或按需启用 **Option B（在开局姓名输入框旁加 1 行轻量提示）**。
- **非阻塞 P2 后续打磨清单（0 P0 / 0 P1，详见 `docs/qa-report-v0.2.2.md` §6.2）**：
  1. **`V022-UI-01`**：状态栏深滚折叠区对 `0224`/萝丝的纯 UI 表现层遮罩（不削减原作世界书）。
  2. **`V022-UI-02`**：`02_ks_console.js` `parseQuickOptions()` 先剥离行内反引号与预设 CoT 标签再匹配最内层 `<ks_options>`（消除偶发 `选项 8`）。
  3. **`V022-UI-03`**：终端 `.ks-p-memory-dock` 将 `[保存摘要]` / `[清空全部记忆]` 固定为底部 sticky 栏。
  4. **`V022-UI-04`**：统一自由/风车桌面单色图标风格与瞬时 Toast 细节微调。
  5. **`V022-AI-01`**：按需决定是否保留 `0002` ISO 时间归一化或强制保留世界专属纪年字样。
  6. **`V022-AI-02`**：文风质感持续观察（无须回加八股黑名单）。
  7. **`V022-AI-03`**：终端手动连点 `🔄 同步` 去重防重复入队。

### 4. 明确标注的未实测边界
1. **未在用户个人主力 SillyTavern 实例（`port 8000`）中实测**：全部实机验证严格隔离在 `st-test-env`（`port 8123`）。
2. **未在实体 iOS / Android 手机真机浏览器实测**：移动端（`390×844`）与窄屏（`360×800`）验证基于无头 Chromium 视口模拟。
3. **未执行 20+ 回合超长上下文与跨章节手动推进耐力跑**：本轮覆盖双世界各 3 轮完整流式主线与实时私信/抽卡/高潮闭环，超长程记忆与 `Ch2 -> Ch3 -> Ch7` 跨章推进留待正式游玩验证。
4. **未覆盖其他第三方模型与社区预设**：本次权威验收专门证明用户既定原样配置（`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + 流式 + 工具调用 + `65535`）；其他模型与预设未在本轮实测范围内。

## Stage 3 下一步计划
1. **接入第 3、第 4 张正式作品世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（明日方舟：终末地）与 `mushoku-tensei`（无职转生），按现有分片流程与角色标准格式 v1 扩展世界池，并持续严格执行「常驻独立严厉验收官制度」与「测试酒馆配置零越权红线」。
2. **按用户偏好顺带收口 `v0.2.3` 非阻塞 P2 体验项**：优先处理 `V022-UI-01`（纯 UI 折叠区遮罩）与 `V022-UI-02`（`parseQuickOptions` 反引号/CoT 剥离），并按需替换定制精绘封面 `src/card/cover.png`。
