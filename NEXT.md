# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-23

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 Stage 2.7（`v0.2.3`）在用户原样零改动配置下经 Round 1 -> Round 2 双独立严厉验收官签字的 **[`docs/qa-report-v0.2.3.md`](docs/qa-report-v0.2.3.md)**（先前有效原样归档见 `docs/qa-report-v0.2.2.md` 与 `docs/qa-report-v0.2.1-pristine.md`；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**Stage 2.7（`v0.2.3`）开局大厅重磅体验升级、控制台批量与视觉配置管理及纯 UI 缺陷收口全部完成（0 P0 / 0 P1，双验收官 `SIGN-OFF`）** — `src/worldbook/` 与 `src/regex/` 严格冻结 **0 行改动**；离线 `8/8` 硬门禁（`High=0`）、`53/53` 自动化单测与用户原样配置双轮实机复验全部通过并已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **最新权威验收报告**：[`docs/qa-report-v0.2.3.md`](docs/qa-report-v0.2.3.md)
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2.7（`v0.2.3`）核心交付与冻结红线摘要
- **世界书与正则严格冻结（0 行改动）**：`git diff -- src/worldbook/ src/regex/` = **`0` 行**（148 条世界书与 12 条正则与 `v0.2.2` 逐字节一致），仅升级前端脚本与工具测试。
- **开局大厅体验全面升级（`src/scripts/01_ks_opening.js`）**：
  1. **锁定开局自动填框并触发流式正文首回合（`autoSendOpening` + `buildOpeningPromptText`）**：支持非空 `#send_textarea` 面板内二次确认保护、锁楼摘要卡「填入/发送开场引导词」兜底按钮，并在双世界原样流式配置下实机验证自动出正文；
  2. **跨聊天开局预设库与「一键套用上次开局」**：支持多槽位新建/覆盖/重命名/删除（全部面板内弹窗，零原生 `prompt`/`confirm`）、单项导出/全部备份/文件导入及一键恢复上次开局；
  3. **「预览开场设定」折叠面板**：支持实时查看并一键复制开场引导词；
  4. **顶部只读「酒馆插件依赖自检条」**：纯只读检测 4 项依赖（助手脚本/MVU/世界书绑定/角色局部正则），全绿时收拢为单行徽章，零宿主配置篡改；
  5. **4 项自定义捏人拓展块**：新增 `语言口音与称呼偏好`、`自定义开场情景`、`自定义初始能力` 与 `自定义初始物品/初始人际关系`，完整落盘至 Floor 0 MVU、预设库与开场引导词并在真模型首回合正文自然融入。
- **控制台批量管理、视觉外链管理与纯 UI 修复（`src/scripts/02_ks_console.js`）**：
  1. **世界书控制台一键批量切换**：支持按角色详/略一键批量切换，并将当前激活世界角色排在最前；
  2. **视觉配置控制台导出/导入/安全拦截/清理**：支持外链 JSON 导出导入、`javascript:` 等 XSS 协议拦截、一键清理本地缓存与带二次确认的清空自定义外链；
  3. **`V022-UI-01` 纯 UI 折叠区剧透遮罩**：不改动任何世界书原文或 MVU 变量，仅在主线未解锁章节的 DOM 表现层遮罩深滚折叠区敏感词并展示 `随剧情推进解锁` 徽章；
  4. **`V022-UI-02` `parseQuickOptions()` 预设思维链/反引号过滤**：剥离 `story_driver` 等思维链块与行内反引号后再匹配最内层 `<ks_options>`，在 `咩咩预设` 实机下稳定维持 `选项 4`。
- **Round 1 -> Round 2 严审闭环（全部 `3 P1 + 6 P2` 清零）**：关闭 `V023-UI-01`（360px 预设栏双列单行不竖排）、`V023-UI-02`（视觉与世界书控制台主线 `厄什栗` 脱敏防泄露）、`V023-UI-03`（390/360px 弹窗关闭按钮单行不折行）、`V023-UI-04..07` 与 `V023-AI-01..02`，并新增 Shift-Left 单测至 **53/53**。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.3.json`：`4,586,569 bytes`，SHA-256 `84A5AEC077E9AD3B95434C38406AE30E9D129EA1423ECD6F18363F4F36A315ED`
  - `dist/KinderSurprise-v0.2.3.png`：`12,401,088 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `F1E1AF5141AD062B76F788EF9A5D432B7A910D8FA3C68B9369CE9A32410705EA`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`，`CCv3 v0.2.3` 4 源一致，`148` 世界书 / `12` 正则 / `5` 脚本 / `2` 地图 / `55` 授权图床 / `100` 反向跨界池零泄漏，Gate G 零「奇趣」/玩家文案干净）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 完整未动）。
- **自动化单测（`npm test`）**：**5/5 套件、53/53 用例 PASS**（`0` 失败、`0` 跳过）。

### 2. 原样配置双轮实机复验与双验收官最终签字（[`docs/qa-report-v0.2.3.md`](docs/qa-report-v0.2.3.md)）
- **零越权硬门禁（100% PASS）**：Round 1（`7/7`）+ Round 2（`5/5`）+ 双独立 `@verifier` 复核均确认 `st-test-env` `oai_settings` 与测试前快照 `settings_default-user_20261222-171348.json`（SHA-256 `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`）逐字节一致；完整保留用户原样配置（`gemini-4-argon-low`、`咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`、`stream_openai=true`、`function_calling=true` `tools=["mie_reply"]`、`openai_max_tokens=65535`、`top_p_openai=1`、`top_k_openai=0`）；`LISTEN_8123=0`、`LISTEN_9333=0`。
- **五维最终签字评分（`SIGN-OFF` — `0 P0 / 0 P1`，覆盖 `23/23` 张三视口精确分辨率截图）**：
  - **Dim 1（AI 扮演、防剧透与提示词质量）**：**`9.5 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 2（MVU + Zod 变量更新与机制闭环）**：**`9.6 / 10`**（`strict-qa-ai` 签字通过）
  - **Dim 3（视觉设计、审美与排版）**：`7.4 -> 9.3 / 10`（`strict-qa-ui` Round 2 解除否决签字通过）
  - **Dim 4（真实交互手感与容错）**：`8.2 -> 9.3 / 10`（`strict-qa-ui` Round 2 解除否决签字通过）
  - **Dim 5（工程健康、冻结红线与零越权校对）**：**`PASS`**（`0` 报错、`0` 断图、`0` 横向溢出、`0` 固定浮层塌陷、`0` `src/worldbook/` & `src/regex/` 改动、`LISTEN_8123=0`、`LISTEN_9333=0`）。

### 3. 剩余非阻塞 P2 后续打磨项（`v0.2.4+` 待办，0 P0 / 0 P1）
1. **`V023R2-UI-01`（萝丝脱敏关系条残留连接词）**：萝丝 Ch2 状态栏 `暗影` 关系条前句被遮罩后，保留的后半句以 `却` 开头（`却绝不知道他就是自己朝思暮想的希德同学。`），后续在 `02_ks_console.js` 表现层同步裁剪前导 `却` 或整条遮罩（不改世界书）。
2. **`V022-UI-03 / 04 & AI-03`（终端沿袭细节）**：`.ks-p-memory-dock` 底部按钮 sticky 固定、自由/风车桌面彩色 Emoji 统一为单色几何图标、手动连点 `🔄 同步` 去重。

### 4. 明确标注的未实测边界
1. **未在用户个人主力 SillyTavern 实例（`port 8000`）中实测**：全部实机验证严格隔离在 `st-test-env`（`port 8123`）。
2. **未在实体 iOS / Android 手机真机浏览器实测**：移动端（`390×844`）与窄屏（`360×800`）验证基于无头 Chromium 视口模拟，实体手机软键盘、原生文件选择器与触控回弹待真机体验。
3. **Round 2 复测按变更面免重复耗费 LLM 额度**：Round 1 已完整实测白银/影之实力者双世界真实流式自动开场首回合；Round 2 仅改动 CSS/DOM 脱敏/排序/标点（零世界书、正则、MVU 与自动发送协议改动），故在真机实测全部 9 项修复与 `9/9` 截图后未重复烧录冗余 LLM 回合。
4. **未覆盖其他第三方模型、预设及 20+ 回合长程跨章耐力跑**：本轮权威验收专门证明用户既定原样配置（`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + 流式 + 工具调用 + `65535`）；其他模型预设与 20+ 回合长程游玩留待正式游玩扩展。

## Stage 3 下一步计划
1. **接入第 3、第 4 张正式作品世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（明日方舟：终末地）与 `mushoku-tensei`（无职转生），按现有分片流程与角色标准格式 v1 扩展世界池，并继续严格执行「常驻独立严厉验收官制度」与「测试酒馆配置零越权红线」。
2. **按需收口 `V023R2-UI-01` 等极少量 P2 体验项**：并视需要替换定制精绘封面 `src/card/cover.png`。
