# 健达奇趣蛋嵌入式界面与正则模板索引（`src/ui/`）

本目录集中维护角色卡 `KinderSurprise` 的单一权威状态栏外壳模板与全部楼层正则 HTML/CSS 美化模板。所有选择器、类名、自定义属性与 `@keyframes` 动画均严格限定在 `ks-*` 命名空间下，杜绝污染宿主 SillyTavern 样式。

---

## 一、界面三层结构

1. **0 楼开局挂载壳（`src/card/first_mes.html`）**：
   - 使用 `<div id="ks-opening-shell">...</div><!-- /ks-opening-shell -->` 与 `<span id="ks-opening-mount" data-ks-opening="1">` 作为开局大厅挂载点，并附带 `<StatusPlaceHolderImpl/>`。
   - 送给 AI 时由正则 #5 整块剥离，进入 2 层以上对话后由正则 #9 在前端自净（兼容内部嵌套 `<div>`）。
2. **楼层内嵌模板（`src/ui/`，共 6 个 HTML 文件）**：
   - 单一权威状态栏外壳 `src/ui/templates/status-bar-shell.html`：同时供正则 #1（`状态栏界面`）与 `02_ks_console.js`（构建期 `/* __KS_INJECT_STATUS_SHELL__ */` 注入）复用。
   - 5 个轻量级纯 CSS 演出/美化模板 `src/ui/regex/*.html`：不依赖额外 JS，支持 1440px 桌面端与 390px 移动端零横向溢出。
3. **宿主 SPA 控制台与便携终端脚本（`src/scripts/`）**：
   - `01_ks_opening.js`（开局自选大厅）、`02_ks_console.js`（状态栏补液引擎 / 剧情控制台 / 世界书控制台 / 快捷选项抽屉 / 自定义视觉库）、`04_ks_phone.js`（7 应用奇趣便携终端）。全部采用纯 DOM API（零 `innerHTML`）。

---

## 二、12 条角色局部正则与模板映射（`src/regex/manifest.json`）

| 索引 | 正则名称 | 作用阶段 | 匹配对象 | 替换来源 |
|---:|---|---|---|---|
| 0 | `对AI隐藏状态栏` | Prompt (`[2]`) | `<StatusPlaceHolderImpl/>` | 内联 `""` |
| 1 | `状态栏界面` | Display (`[2]`) | `<StatusPlaceHolderImpl/>` | `ui/templates/status-bar-shell.html` |
| 2 | `对AI隐藏变量更新` | Prompt (`[1, 2]`) | 已闭合/未闭合 `<UpdateVariable>`/`<update>` | 内联 `""` |
| 3 | `变量更新中美化` | Display (`[1, 2]`) | 流式未闭合 `<UpdateVariable>`/`<update>` | `ui/regex/03_var_updating.html` |
| 4 | `变量更新美化` | Display (`[1, 2]`) | 已闭合 `<UpdateVariable>`/`<update>` | `ui/regex/04_var_updated.html` |
| 5 | `对AI隐藏开局界面` | Prompt (`[2]`) | `#ks-opening-shell`（兼容嵌套 `<div>`） | 内联 `""` |
| 6 | `[演出]伴侣私语与预兆微章` | Display (`[2]`) | `<ks_whisper>` / `<ks_omen>` | `ui/regex/06_whisper_omen.html` |
| 7 | `[不发送]对AI隐藏过往楼层选项与控制标签` | Prompt (`[2]`, `minDepth: 1`) | `<ks_options>` / `<selection>` / `<ks_whisper>` / `<ks_omen>` / `<ks_bounty_done>` / `<ks_forum_seed>` | 内联 `""` |
| 8 | `[演出]委托达成勋带` | Display (`[2]`) | `<ks_bounty_done>` | `ui/regex/08_bounty_ribbon.html` |
| 9 | `[清理]远楼层开场面板自净` | Display (`[2]`, `minDepth: 2`) | `#ks-opening-shell`（兼容嵌套 `<div>`） | 内联 `""` |
| 10 | `[隐藏]前台隐藏论坛联动标签` | Display (`[2]`) | `<ks_forum_seed>` | 内联 `""` |
| 11 | `[演出]快捷行动选项默认折叠胶囊` | Display (`[2]`) | `<ks_options>` / `<selection>` | `ui/regex/11_quick_options.html` |

---

## 三、状态栏外壳契约（`src/ui/templates/status-bar-shell.html`）

已与 `src/scripts/02_ks_console.js` 逐字段交叉对齐：

- **根节点**：`<div class="ks-status-root" data-ks-status="1" data-ks-v="3" data-ui-visible="true" data-tab="overview" data-swipe-ignore="true">`
- **4 个主分区 Tab（`data-ks-tab` / `data-ks-pane`）**：`overview`（概览）、`roles`（角色）、`inventory`（持有）、`plot`（剧情）
- **交互动作钩子（`data-ks-status-action`）**：
  - `open-plot`、`open-worldbook`、`open-options-drawer`、`open-phone`、`open-visuals`、`toggle-ui`、`toggle-collapse`
- **原地微编辑钩子（`data-ks-micro-edit`）**：`location`、`time`、`goal`、`money`、`affection`、`trust`、`attitude`
- **核心数据补液钩子（`data-field`）**：
  - 顶栏与立绘舞台：`portraitStage`、`portraitPrev`、`portrait`、`uiToggleLabel`、`worldName`、`location`、`time`、`mode`、`actionOptionsCount`、`phoneUnreadBadge`
  - 概览区（`overview`）：`playerName`、`playerGender`、`playerAge`、`playerRaceOrigin`、`playerIdentityOrigin`、`playerLocation`、`playerGoal`、`playerSummary`、`currencies`、`playerHoldings`
  - 角色区（`roles`，完整对接角色标准格式 v1）：`relationRail`、`avatarFrame`、`avatar`、`monogram`、`name`、`roleCodename`、`characterRoles`、`characterSubtitle`、`roleFormBar`、`characterAffection`、`characterRelationshipStage`、`characterTrust`、`characterDesire`、`presence`、`intimacy`、`innerThought`、`characterAttitude`、`combatPower`、`affinity`、`exclusiveGear`、`specialMark`、`roleExtensions`、`roleAppearance`、`roleOutfit`、`outfitTop`、`outfitBottom`、`outfitAccessory`、`outfitOther`、`roleGearList`、`roleAbilities`、`roleRelationships`
  - 持有区（`inventory`）：`currencies`、`inventoryItems`
  - 剧情区（`plot`）：`version`、`chapter`、`storyLocation`、`storyTime`、`storyMode`、`goal`、`event`、`lastEvent`、`storyTriggers`、`worldlineChanges`

---

## 四、样式与正则安全红线

- **命名空间隔离**：禁止使用无前缀通用类（如 `.loading-details`、`.thinking-description`、`.shimmer-effect`）或裸动画名（如 `@keyframes shimmer`），动画统一使用 `@keyframes ks-*`。
- **线性时间正则**：全部 12 条正则均避免嵌套量词与无界回溯，单条在 5,000 字符畸形对抗输入下耗时远低于 10ms。
- **响应式保护**：所有内嵌块均使用 `max-width: 100%; box-sizing: border-box; overflow-x: hidden;` 与 `min-width: 0`，确保桌面端 1440×900 与移动端 390×844 均无横向滚动条。
