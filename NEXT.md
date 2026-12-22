# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

> [!NOTE]
> **有效验收口径声明**：此前因未经授权改动 `st-test-env` 配置产生的历史报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 已正式作废（**VOIDED / INVALIDATED**），所有旧截图与旧结论均已隔离弃用。当前唯一有效真机验收依据为在用户原样零改动配置下从零重测签字的 **[`docs/qa-report-v0.2.1-pristine.md`](docs/qa-report-v0.2.1-pristine.md)**。

## 当前阶段
- **状态**：**Stage 2.5（`v0.2.1`）用户原样配置从零重测与双独立严厉验收官 `SIGN-OFF` 全部通过（0 P0 / 0 P1）** — 在零改动用户既定测试酒馆配置、零修改 `v0.2.1` 源码（`PNG SHA-256: A77A211B1354E21E6D5F91C87983FDDECACD6C072E168B061D412398A0B8747B`）前提下，离线 `8/8` 硬门禁（`High=0`）、`46/46` 自动化单测与双世界 × 三视口真实流式实机重测全部通过并已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **权威有效验收报告**：[`docs/qa-report-v0.2.1-pristine.md`](docs/qa-report-v0.2.1-pristine.md)（历史作废报告 `docs/qa-report-v0.2.1.md` 仅作审计留痕，严禁作为验收依据）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2.5（`v0.2.1`）治理制度与零越权原样重测摘要
- **常驻独立严厉验收官制度入规（`AGENTS.md`）**：按 A0 L1/L5 确立权责分离、真图+真模型五维审计与一票否决权（`P0 = 0` 且阻塞级 `P1 = 0` 方可放行）。
- **测试酒馆配置零越权红线入规（`AGENTS.md`）**：严禁擅自改动 `st-test-env` 模型、预设、`prompts/prompt_order`、`SPreset`、`stream_openai`、`function_calling`、`openai_max_tokens`、`top_p`/`top_k`；遇异常必须立即 Fail-Fast 停步请示；事前快照 + 退出前 `oai_settings` 100% 还原核验作为 **Dimension 5 硬门禁 / P0 VETO**。
- **零越权原样配置核验（`9/9` 生命周期校对 + 独立 `verifier` 复核 = 100% 一致）**：
  - 实测前已将 `st-test-env` `settings.json` 的 `oai_settings` 无损还原至测试前备份 `settings_default-user_20261222-171348.json`（SHA-256 `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`），全程 `preStart` / `7` 次 `midTest` / `postShutdown` 共 `9/9` 检查点与停机后独立复核均与该 SHA-256 逐字节一致，`OpenAI Settings/` 源预设零改动；
  - 实测完整保持用户原样配置：`custom_model="gemini-4-argon-low"`、`preset_settings_openai="咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`、`stream_openai=true`、`function_calling=true`（`tools=["mie_reply"]`）、`openai_max_tokens=65535`、`top_p_openai=1`、`top_k_openai=0`；测试结束后确认 `LISTEN_8123=0`、`LISTEN_9333=0`。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`，`v0.2.1` 零源码改动复核）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.1.json`：`4,469,817 bytes`，SHA-256 `73D7D01E7E9CE8C437322AFF3CA5EEE8AF95188F6E263DD1F5C36E4436A136D8`
  - `dist/KinderSurprise-v0.2.1.png`：`12,089,744 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `A77A211B1354E21E6D5F91C87983FDDECACD6C072E168B061D412398A0B8747B`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.2.1` 4 源一致，`148` 世界书 / `12` 正则 / `5` 脚本 / `2` 地图 / `55` 授权图床 / `100` 反向跨界池零泄漏，Gate G 玩家文案与去旧品牌 0 命中）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**5/5 套件、46/46 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 原样配置从零重测与双验收官最终签字评分（[`docs/qa-report-v0.2.1-pristine.md`](docs/qa-report-v0.2.1-pristine.md)）
- **覆盖范围**：在零改动用户原样配置下全新导入 `v0.2.1`（`PNG SHA-256: A77A211B...`），完成双世界（《白银之城》Ch2 3 轮流式主线 + `白银讯机` 实时私信/650ms 转账收款托管结清/反向跨界抽中 SSR 欧罗拉；《想要成为影之实力者！》Ch2 3 轮流式主线含「努力」零误触发、暗影切换「吾」台词、`0006` 高潮与 `0008` 同步双核销 `私密档案._总高潮次数 0 -> 1` 且 `+2500ms` 零双算 + `四越讯网` 7 叶风车桌面）与 **23/23 张**精确分辨率三视口（`1440×900` / `390×844` / `360×800`）全新截图逐像素审计，无需修改任何 `v0.2.1` 源码。
- **五维最终签字评分（`SIGN-OFF` — `0 P0 / 0 P1`）**：
  - **Dim 1（AI 扮演、防剧透与提示词质量）**：**`9.4 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 2（MVU + Zod 变量更新与机制闭环）**：**`9.5 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 3（视觉设计、审美与排版）**：**`9.2 / 10`**（`strict-qa-ui` 签字通过）
  - **Dim 4（真实交互手感与容错）**：**`9.0 / 10`**（`strict-qa-ui` 签字通过）
  - **Dim 5（工程健康、红线合规与零越权校对）**：**`PASS`**（`9/9` SHA-256 一致、`0` 报错、`0` 断图、`0` 横向溢出、`0` 固定浮层塌陷、`0` 原始 EJS / `<call_tool:*>` 泄露、`LISTEN_8123=0`、`LISTEN_9333=0`）。

### 3. 非阻塞 P2 后续打磨项（`v0.2.2+` 待办，共 6 项）
1. **`PRISTINE-UI-01`（`parseQuickOptions` CoT/反引号清洗）**：`咩咩预设` 的 `<story_driver>` 偶尔在行内反引号中引用 `` `<ks_options>` `` 且无闭合标签，导致状态栏 `parseQuickOptions()` 跨段匹配显示 `选项 8`（楼层内折叠胶囊正则 #11 未受影响）；后续在 `02_ks_console.js` 中先剥离行内反引号与常见预设思维链标签（`story_driver`/`lore_search`/`parallel_line_drive`），再仅匹配最内层 `<ks_options>`。
2. **`PRISTINE-UI-02`（终端记忆停靠栏固定底栏）**：星标记忆达到 `2+` 条时 `.ks-p-memory-dock` 按 40% 限高滚动，将 `[保存摘要]` / `[清空全部记忆]` 固定在停靠栏底部 sticky 区即可在 `5–8` 条记忆时依然一键可点。
3. **`PRISTINE-UI-03`（视觉图标与折叠区细节）**：将自由/风车桌面彩色系统 Emoji（`🌐`/`📋`/`🎨`）统一为单色几何图标；记忆栏展开时微调瞬时 `top: 96px` Toast 避让；将 `萝丝·奥里亚纳` 基础 `外貌`/`服装` 中 `666态` 描述迁入 `阶段差异`。
4. **`PRISTINE-AI-01`（手动同步防重复入队）**：在 `04_ks_phone.js` 中对同一会话连续双击 `🔄 同步` 产生的重复 `[消息同步]` 载荷做去重。
5. **`PRISTINE-AI-02`（重型预设思维链世界书扇出优化）**：`咩咩预设` 的长思维链回放会带动 26–28 条世界书触发（在 `gemini-4-argon-low` 窗口内充裕，后续如需面向小上下文模型可补充历史思维链裁剪选项）。
6. **`PRISTINE-AI-03`（子地点精细化与跨条目洁癖清理）**：引导室内/塔楼等场景及时补充子地点名，并进一步清理 `uid:238` / `uid:215` 中的间接剧透交叉引用。

### 4. 明确标注的未实测边界
1. **未在用户个人主力 SillyTavern 实例（`port 8000`）中实测**：全部实机验证严格隔离在 `st-test-env`（`port 8123`）。
2. **未在实体 iOS / Android 手机真机浏览器实测**：移动端（`390×844`）与窄屏（`360×800`）验证基于无头 Chromium 视口模拟，实体手机软键盘 `visualViewport` 与刘海安全区待真机体验。
3. **未执行 20+ 回合超长上下文与跨章节手动推进耐力跑**：本轮原样重测覆盖双世界各 3 轮完整流式主线 + 实时私信/抽卡/高潮闭环，20+ 轮长程记忆与 `Ch2 -> Ch3 -> Ch7` 跨章推进留待正式游玩验证。
4. **未覆盖其他第三方模型与社区预设**：本次权威验收专门证明用户既定原样配置（`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + 流式 + 工具调用 + `65535`）；Claude、GPT、DeepSeek、本地模型及其他预设未在本次原样实测范围内。

## Stage 3 下一步计划
1. **接入第 3、第 4 张正式作品世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（明日方舟：终末地）与 `mushoku-tensei`（无职转生），按现有分片流程与角色标准格式 v1 扩展世界池，并继续严格执行「常驻独立严厉验收官制度」与「测试酒馆配置零越权红线」。
2. **随版本顺带收口 `v0.2.2` 6 项 P2 打磨项**：优先补齐 `PRISTINE-UI-01`（`parseQuickOptions` CoT/反引号剥离）与 `PRISTINE-UI-02`/`03` 等细节体验，并按需替换定制精绘封面 `src/card/cover.png`。
