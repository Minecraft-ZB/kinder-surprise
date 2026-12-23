# KinderSurprise 嵌入式界面与正则模板索引（`src/ui/`）

本目录集中维护角色卡 `KinderSurprise` 的单一权威状态栏外壳模板与全部楼层正则 HTML/CSS 美化模板。所有选择器、类名、自定义属性与 `@keyframes` 动画均严格限定在 `ks-*` 命名空间下，杜绝污染宿主 SillyTavern 样式。

---

## 一、界面三层结构

1. **0 楼开局挂载壳（`src/card/first_mes.html`）**：
   - 使用 `<div id="ks-opening-shell">...</div><!-- /ks-opening-shell -->` 与 `<span id="ks-opening-mount" data-ks-opening="1">` 作为开局大厅挂载点，并附带 `<StatusPlaceHolderImpl/>`。
   - 送给 AI 时由正则 #5 整块剥离，进入 2 层以上对话后由正则 #9 在前端自净（兼容内部嵌套 `<div>`）。
2. **楼层内嵌模板（`src/ui/`，共 6 个 HTML 文件）**：
   - 单一权威状态栏外壳 `src/ui/templates/status-bar-shell.html`：同时供正则 #1（`状态栏界面`）与 `02_ks_console.js`（构建期 `/* __KS_INJECT_STATUS_SHELL__ */` 注入）复用。
   - 5 个轻量级纯 CSS 演出/美化模板 `src/ui/regex/*.html`：不依赖额外 JS，支持 1440px 桌面端与 390px / 360px 移动端零横向溢出。
3. **宿主 SPA 控制台与便携终端脚本（`src/scripts/`）**：
   - `01_ks_opening.js`（开局自选大厅）、`02_ks_console.js`（状态栏补液引擎 / 全屏灯箱 / 剧情控制台 / 世界书控制台 / 快捷选项抽屉 / 自定义视觉库）、`04_ks_phone.js`（7 应用通讯终端）。全部采用纯 DOM API（零 `innerHTML`）。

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
| 7 | `[不发送]对AI隐藏过往楼层选项与控制标签` | Prompt (`[2]`, `minDepth: 1`) | `<ks_options>` / `<selection>` / `<ks_whisper>` / `<ks_omen>` / `<ks_bounty_done>` / `<ks_forum_seed>` / `<call_tool:*>` | 内联 `""` |
| 8 | `[演出]委托达成勋带` | Display (`[2]`) | `<ks_bounty_done>` | `ui/regex/08_bounty_ribbon.html` |
| 9 | `[清理]远楼层开场面板自净` | Display (`[2]`, `minDepth: 2`) | `#ks-opening-shell`（兼容嵌套 `<div>`） | 内联 `""` |
| 10 | `[隐藏]前台隐藏论坛联动与工具标签` | Display (`[2]`) | `<ks_forum_seed>` / `<call_tool:*>` | 内联 `""` |
| 11 | `[演出]快捷行动选项默认折叠胶囊` | Display (`[2]`) | `<ks_options>` / `<selection>` | `ui/regex/11_quick_options.html` |

---

## 三、状态栏外壳契约（`src/ui/templates/status-bar-shell.html`）

已与 `src/scripts/02_ks_console.js`（v0.3.4）逐字段交叉对齐，并兼容 SillyTavern DOMPurify `custom-` 类名前缀：

- **根节点**：`<div class="ks-status-root" data-ks-status="1" data-ks-v="3" data-ui-visible="true" data-tab="overview" data-ks-has-portrait="false" data-ks-has-custom-bg="false" data-ks-readonly="false" data-swipe-ignore="true">`
- **4 个主分区 Tab（`data-ks-tab` / `data-ks-pane`）**：`overview`（◎ 概览）、`roles`（◉ 角色）、`inventory`（▣ 持有）、`plot`（▤ 剧情）；单色符号与货币估值尺 `◈` 完全区分；激活态同时匹配 `.ks-status-tab.is-active` 与 `.ks-status-tab[aria-selected="true"]`
- **交互动作钩子（`data-ks-status-action` / `data-action`）**：
  - `open-plot`（剧情台）、`open-worldbook`（世界书）、`open-options-drawer`（选项，0 条默认隐藏角标）、`open-phone`（通讯终端）、`open-visuals`（视觉）、`open-lightbox`（配合 `data-ks-lightbox-target="player"` 与 `data-ks-lightbox-source` 挂载在主角立绘框 `[data-ks-player-portrait-box="1"]`、`[data-field="avatarFrame"]`、`[data-field="portraitStage"]`、顶栏「立绘」按钮与纯立绘模式缩放按钮）、`settle-assets`、`toggle-ui`（隐藏面板 / 显示面板）、`toggle-collapse`
- **异度风双层大背景立绘、去三重人脸与高可读玻璃卡（v0.3.4 Phase 3 精修）**：
  - `.ks-status-topbar` 固定位于 `.ks-status-root` 顶部，紧跟其后由 `.ks-status-stage-body`（`[data-ks-stage-body="1"]`，`position: relative; overflow: hidden; flex: 1 1 auto;`）统一包裹 `[data-field="portraitStage"]`、`.ks-status-art-controls`、`.ks-status-scroll` 与 `.ks-status-footer`，保证立绘舞台严格从顶栏下方起始。
  - 当背景立绘激活（`[data-ks-has-portrait="true"]`）时自动隐藏头卡冗余方头像（`.ks-status-avatar-frame` / `[data-field="avatarFrame"]`），杜绝同屏三重人脸叠图；无背景立绘时保留 `48×48` 头像回退。
  - 立绘舞台 `[data-field="portraitStage"]` 内含双层 `<img>`：`[data-field="portraitPrev"]`（`.ks-portrait-layer-prev`，`.26s ease` 切角淡出）与 `[data-field="portrait"]`（`.ks-portrait-layer-curr`，激活态 `opacity: 1; z-index: 2`），按 `[data-ks-portrait-crop="headshot|fullbody|splash"]` 分别采用 `50% 12% + padding-top:14px`、`50% 0% + padding-top:24px`、`50% 10%` 留足顶部安全偏移防角色轨切头；中段遮罩 `.ks-status-portrait-scrim` 加深至 `rgba(8,12,24,.44)`，内容卡片不透明度提升至 `rgba(11,17,32,.76)`（`<= 720px` 关闭 `backdrop-filter` 并提至 `.82`）杜绝白发/亮光透字；`.ks-portfolio-summary` 说明字提亮至 `#cbd5e1` 并在概览与持有页双端复用；`.ks-rail-item.is-active` 采用深青玻璃实底 `rgba(12,45,72,.86)`。
  - 角色好感/信任/情欲采用 3 行 3 列（`46px minmax(0,1fr) 26px`）齐整栅格（`.ks-status-meter.ks-status-meter-row`），`[✎]` 按钮右侧垂直对齐；角色轨增加右侧渐变 mask 防半字硬裁；提供 `.ks-empty-compact` 紧凑单行空态；`<= 600px` 隐藏 `.ks-status-pin` 消灭孤立圆点 `•`；`<= 480px` 压缩顶栏为单行省略地点 + 横滚快捷条并将 `.ks-status-scroll` 设为 `max-height: min(520px, calc(100dvh - 340px))` 确保底栏 4 Tab 稳留首屏。
  - 纯欣赏模式 `[data-ui-visible="false"]` 采用柔和径向氛围渐变底、`min-height: 360px`（移动端 `300px`）、`scrim opacity: 0`、`object-fit: contain; object-position: center center; padding: 12px 0`，彻底隐藏 `[data-field="portraitZoomHint"]`，仅保留左上角 `.ks-status-art-controls`（`显示面板` + `🔍 放大`）。
  - 概览区主角小框 `[data-ks-player-portrait-box="1"]`（`88×116px` / 移动端 `76×100px`，含 `[data-field="playerPortrait"]`、`[data-field="playerMonogram"]`、`[data-field="playerPortraitTag"]`，支持 `fullbody` / `splash` 裁切）。
  - 角色姓名旁 `48×48` 头像小框 `[data-field="avatar"]` 默认 `object-position: center top`，支持 `data-ks-crop="fullbody"`（`scale(2.15)`）与 `data-ks-crop="splash"`（`scale(1.62)`）头部聚焦裁切。
- **世界观自适应隐藏容器（`data-ks-detail` / `data-ks-section`）**：
  - `战力与特征` 内含 `[data-ks-detail="combatPower"]`、`[data-ks-detail="bondAffinity"]`（默认 `hidden`，仅 `statusBarConfig.showBondAffinity === true` 时显示）、`[data-ks-detail="signatureGear"]`（空值隐藏）、`[data-ks-detail="specialMark"]`（空值隐藏）；`扩展特征` 外层为 `[data-ks-section="extraTraits"]`（无可见徽章时整体隐藏）。
- **原地微编辑钩子（`data-ks-micro-edit`）**：`location`、`time`、`goal`、`money`、`affection`、`trust`、`attitude`
- **背包搜索/筛选与原地操作钩子（`data-ks-pane="inventory"`）**：
  - 搜索框：`[data-ks-inv-search="1"]`（`.ks-inv-search`）
  - 筛选胶囊：`[data-ks-inv-filter]`（`all` / `equipped` / `starred` / `equipment` / `backpack` / `materials`，激活态配对 `[aria-pressed="true"]`）
  - 动态行操作按钮契约：`[data-ks-item-action="toggle-equip"]`（`.ks-inv-equip-btn`）、`[data-ks-item-action="toggle-star"]`（`.ks-inv-star-btn`）、`[data-ks-starred="true"]`（`.ks-inv-item`），均以 `[aria-pressed="true"]` / `[data-*]` 驱动高亮
- **历史楼层只读守卫**：
  - 根节点状态：`data-ks-readonly="true"`（置灰并标示 `[data-ks-micro-edit]`、`[data-ks-item-action]`、`[data-ks-form-target]` 为只读，同时保持分区切换、物品搜索/筛选与灯箱预览畅通）
  - 提示徽章：`[data-field="readonlyBadge"]`（`.ks-status-readonly-badge`，默认 `hidden`，历史楼层由控制台显示）
- **核心数据补液钩子（`data-field`）**：
  - 顶栏与立绘舞台：`portraitStage`、`portraitPrev`、`portrait`、`portraitZoomHint`、`uiToggleLabel`、`worldName`、`location`、`time`、`mode`、`readonlyBadge`、`actionOptionsCount`、`phoneUnreadBadge`
  - 概览区（`overview`）：`playerPortrait`、`playerMonogram`、`playerPortraitTag`、`playerName`、`playerGender`、`playerAge`、`playerRaceOrigin`、`playerIdentityOrigin`、`playerLocation`（默认 `hidden` 避免与顶栏重复）、`playerGoal`、`playerSummary`、`currencies`、`portfolioSummary`、`playerHoldings`
  - 角色区（`roles`，完整对接角色标准格式 v1）：`relationRail`、`avatarFrame`、`avatar`、`monogram`、`name`、`roleCodename`、`characterRoles`、`characterSubtitle`、`roleFormBar`、`characterAffection`、`characterRelationshipStage`、`characterTrust`、`characterDesire`、`presence`、`intimacy`、`innerThought`、`characterAttitude`、`combatPower`、`affinity`、`exclusiveGear`、`specialMark`、`roleExtensions`、`roleAppearance`、`roleOutfit`、`outfitTop`、`outfitBottom`、`outfitAccessory`、`outfitOther`、`roleGearList`、`roleAbilities`、`roleRelationships`
  - 持有区（`inventory`）：`currencies`、`portfolioSummary`、`assetsSectionTitle`、`assetsSectionSubtitle`、`assetsDueBanner`、`assetGroups`、`inventoryItems`
  - 剧情区（`plot`）：`version`、`chapter`、`storyLocation`、`storyTime`、`storyMode`、`goal`、`event`、`lastEvent`、`storyTriggers`、`worldlineChanges`

---

## 四、样式与正则安全红线

- **命名空间隔离**：禁止使用无前缀通用类（如 `.loading-details`、`.thinking-description`、`.shimmer-effect`）或裸动画名（如 `@keyframes shimmer`），动画统一使用 `@keyframes ks-*`。
- **ST `custom-` 前缀防穿透**：所有状态切换样式均成对绑定 `[aria-selected="true"]`、`[aria-pressed="true"]` 或 `[data-*]` 属性选择器，并把状态覆写规则统一置于基础规则之后。
- **线性时间正则**：全部 12 条正则均避免嵌套量词与无界回溯，单条在 5,000 字符畸形对抗输入下耗时远低于 10ms。
- **响应式保护**：所有内嵌块均使用 `max-width: 100%; box-sizing: border-box; overflow-x: hidden;` 与 `min-width: 0`，确保桌面端 1440×900 与移动端 390×844 / 360×800 均无横向滚动条。
