# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

## 当前阶段
- **状态**：**Stage 2.5（`v0.2.1`）真模型实机严审与根因修复全面签字收口** — 离线 8 道硬门禁与 46/46 自动化单测 100% 通过，独立双验收官（`strict-qa-ai` + `strict-qa-ui`）三轮真模型 × 三视口（`1440×900` / `390×844` / `360×800`）实机复审全部解除否决并签字通过，已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **完整验收报告**：[`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md)
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2.5（`v0.2.1`）核心治理与修复摘要
- **常驻独立严厉验收官制度入规（`AGENTS.md`）**：按 A0 L1/L5 正式确立严厉验收官制度——强制开发与验收权责分离、必须逐张审看三视口真图与真模型原始输出/世界书激活/MVU 差分、按五维评分并行使一票否决权（`P0 = 0` 且阻塞级 `P1 = 0` 方可放行）。
- **三轮真模型实机严审闭环（Round 1 否决 -> Round 2 复审否决 -> Round 3 全部解禁签字）**：
  - 修复 **全部 Round 1（`AI-01`..`AI-09`、`UI-01`..`UI-12`）与 Round 2（`R2-AI-01`..`R2-AI-04`、`UI-R2-01`..`UI-R2-03`）P0/P1/P2 缺陷**，包括：
    - **P0 机制闭环**：解决 `02_ks_console.js` 异步订阅 `MagVarUpdate` 事件与 `VARIABLE_UPDATE_ENDED` 写盘前时序竞态（`AI-02` / `R2-AI-01`），实机验证 `0006` 高潮回执核销使 `私密档案._总高潮次数` 准确 `0 -> 1`、无重复累加且下回合 `0006` 归零；
    - **P0 防剧透与世界书防误触**：全链路隔离内部 `buildTags` 与玩家可见 `publicCodename`/`publicIdentityTag`/`phoneGreeting`，强制执行主线 `formUnlockChapters` 锁态、白银之城 Ch2 前两幕 EJS 剧透门控与未选双子/序章亡君隔离，根除单字名「努」被日常词「努力」误触发，并使常规回合提示词降重约 35–42%（`11.1k–13.0k` tok）；
    - **P0/P1 视觉与双端手感**：修复状态栏角色轨胶囊塌陷、移动端 `#ks-phone-fab` 与酒馆底栏避让、`.ks-p-toast` 悬停于顶栏与底栏之间零遮挡、`.ks-p-memory-dock` 顶部停靠不截断对话、全立绘 `data-ks-crop="fullbody"` 头像聚焦裁剪、自由桌面单页隐藏空翻页器、`<call_tool:*>` 与原始 ID 清洗、主角开局自带装备、终端 UI 发送锁/收款托管自动结清及 `autoSyncToStory` 默认同步；
  - 全部修复均沉淀为 **Shift-Left 自动化护栏**（`validate.mjs` Gate D/E/G + `test-*` 46/46 用例）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.1.json`：`4,469,817 bytes`，SHA-256 `73D7D01E7E9CE8C437322AFF3CA5EEE8AF95188F6E263DD1F5C36E4436A136D8`
  - `dist/KinderSurprise-v0.2.1.png`：`12,089,744 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `A77A211B1354E21E6D5F91C87983FDDECACD6C072E168B061D412398A0B8747B`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.2.1` 4 源一致，`148` 世界书 / `12` 正则 / `5` 脚本 / `2` 地图 / `55` 授权图床 / `100` 反向跨界池零泄漏，Gate G 玩家文案与去旧品牌 0 命中）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**5/5 套件、46/46 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 独立双验收官三轮真模型 × 三视口实机签字结果（`st-test-env` `8123`）
- **实机环境与模型**：隔离测试实例 `SillyTavern 1.19.1`（`8123`，每轮测完均彻底关闭，`LISTEN_8123=0`、`LISTEN_9333=0`）、`JS-Slash-Runner 4.13.0`、`ST-Prompt-Template 1.17.10.1`；实测真模型 `gemini-3.8-flash-low`（R1）与 `gemini-3-flash-preview`（R2–R3），覆盖 **16 轮主线真模型对话 + 4 轮终端真模型私信 + 44 张三视口（`1440×900` / `390×844` / `360×800`）逐像素实机截图**。
- **五维最终签字评分（Round 1 -> Round 2 -> Round 3）**：
  - **Dim 1（AI 扮演、防剧透与提示词质量）**：`6.6 -> 7.8 -> 9.1 / 10`（`strict-qa-ai` 解除否决）
  - **Dim 2（MVU + Zod 变量更新与机制闭环）**：`5.2 -> 7.0 -> 9.2 / 10`（`strict-qa-ai` 解除否决）
  - **Dim 3（视觉设计、审美与排版）**：`5.8 -> 8.6 -> 9.2 / 10`（`strict-qa-ui` 解除否决）
  - **Dim 4（真实交互手感与容错）**：`6.2 -> 8.8 -> 9.1 / 10`（`strict-qa-ui` 解除否决）
  - **Dim 5（工程健康与红线合规）**：**`PASS`**（`0` 控制台报错、`0` 未捕获异常、`0` 原始 EJS 泄露、`0` 断图、`0` 横向溢出、`0` 固定浮层塌陷、`0` 私密路径/密钥）。

### 3. 非阻塞 P2 后续打磨项（`v0.2.2+` 待办）
1. **跨条目提示词剧透洁癖清理**：进一步门控或清理 `uid:238`（阿芙备注）与 `uid:215`（`SP-RULE-003`）中的间接剧透交叉引用，使白银 Ch2 线缆级提示词剧透引用降至字面 `0`。
2. **角色正文折叠区按阶段拆分**：将 `萝丝·奥里亚纳` 基础 `外貌`/`服装` 中提及后期剪发/666 态装束的描述迁入 `阶段差异`，实现滚动展开区同样完全贴合前期章节。
3. **室内高潮子地点精细化**：引导 AI 在进入室内子场景触发高潮时同步更新 `/世界/地点/显示名` 子房间后缀。
4. **终端自由桌面图标统一化**：将彩色系统 Emoji（`🌐` / `📋` / `🎨`）统一为单色线性几何图标，进一步收紧整体视觉一致性。
5. **瞬时 Toast 与记忆停靠栏叠加微调**：记忆面板展开期间触发瞬时 `.ks-p-toast` 时会短暂掠过标题行（`pointer-events: none` 自动消失，非阻塞），后续可按停靠栏高度做动态避让。

### 4. 明确标注的未实测边界
1. **未在用户个人主力 SillyTavern 实例（`8000`）中实测**：全部实机验证均在独立隔离测试实例 `st-test-env`（`8123`）完成。
2. **未在实体 iOS / Android 手机真机浏览器实测**：移动端与窄屏验证基于 Chromium `390×844` / `360×800` 视口模拟。
3. **未执行 20+ 回合跨章节长程耐力跑（Soak Test）**：本轮真模型验证覆盖 16 轮精选关键场景，尚无 20+ 轮超长连续对话记忆与状态膨胀实测。
4. **未覆盖非 Gemini 模型与流式输出（`stream=true`）服务商**：当前真模型实测使用非流式 Gemini 预设，Claude / OpenAI / DeepSeek 与流式实时渲染场景待后续按需实测。

### 5. 2026-12-22 紧急补救与测试酒馆零越权铁律固化
- **测试环境配置无损还原**：已将隔离测试酒馆 `st-test-env` `settings.json` 中的 `oai_settings` 整体无损恢复至测试前备份快照 `settings_default-user_20261222-171348.json`，完整复原用户既定配置（`custom_model="gemini-4-argon-low"`、`preset_settings_openai="咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`、`stream_openai=true`、`function_calling=true`、`openai_max_tokens=65535`、`top_p_openai=1`、`top_k_openai=0`），现有认证/密钥与其余顶层字段原样保留。
- **Shift-Left 制度永久入规**：已在 `AGENTS.md` 新增强制性条款 **「测试酒馆配置零越权红线（Shift-Left 强制铁律）」**，明确禁止擅自改动测试酒馆模型/预设/流式/工具调用/采样参数，遇异常必须立即 Fail-Fast 停步请示，且任何经书面批准的临时调整必须事前留存快照并在停机前完成 `oai_settings` 100% 还原比对（未通过直接触发 **Dimension 5 FAIL / P0 VETO**）。

## Stage 3 下一步计划
1. **接入第 3、第 4 张正式作品世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（明日方舟：终末地）与 `mushoku-tensei`（无职转生），按现有分片流程与角色标准格式 v1 扩展世界池，并继续执行常驻独立严厉验收官制度。
2. **随版本顺带收口 `v0.2.2` P2 打磨项与主力环境联调**：视需要替换定制精绘封面 `src/card/cover.png`，并在个人主力酒馆与真机移动端开展长程游玩验收。
