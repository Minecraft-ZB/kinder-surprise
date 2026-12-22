# Kinder Surprise 框架模式蓝图

> **定位**：面向工程维护者与新世界卡带作者的长期架构参考手册（当前框架基线版本：**`v0.2.1` / Stage 2.5**）。  
> **官方正式卡带**：`silver-palace`（《白银之城》公测 1.0，3 章 Route A 主线）与 `eminence-in-shadow`（《想要成为影之实力者！》LN V1–V6 / SSC，7 章 Route A 主线）；早期临时验证卡带已整组卸载。  
> **来源与边界**：提炼自蓝本工程 `XenobladeWorld v0.23.3` 的 6 大成熟高能工程模式，全面泛化并重构至 `ks` 命名空间（`KinderSurprise`），并在架构与门禁层根除蓝本 13 项缺陷（`D-01`~`D-13`）及 Stage 2.5 实机 QA 暴露的防剧透、关键词误触与异步结算隐患。  
> **验收红线**：离线构建、静态校验与自动化测试通过 **≠** 真实 SillyTavern 宿主运行验收；任何涉及导入、EJS 渲染、MVU/Zod 写回、状态栏与通讯终端交互的改动，最终均须在真实酒馆环境实测闭环。

---

## 目录

1. [架构总览与核心约定](#一架构总览与核心约定)
2. [模式一：Route A `<章节>` 沙盒章节卡与推章/回退机制](#二模式一route-a-章节-沙盒章节卡与推章回退机制)
3. [模式二：`<地点>` / `<连线>` / `<规则>` / `<资源>` 四大世界书模板与防剧透门控](#三模式二地点--连线--规则--资源-四大世界书模板与防剧透门控)
4. [模式三：MVU 省 Token 三支柱（英文 Patch + 三级压缩投影 + 伪 `_` 只读键）](#四模式三mvu-省-token-三支柱英文-patch--三级压缩投影--伪-_-只读键)
5. [模式四：闲时 0-Token EJS 导演引擎与回执核销机制](#五模式四闲时-0-token-ejs-导演引擎与回执核销机制)
6. [模式五：前端零 `innerHTML`、历史楼层懒加载与单一事实源注入](#六模式五前端零-innerhtml历史楼层懒加载与单一事实源注入)
7. [模式六：新世界卡带标准接入指南（Step-by-Step）](#七模式六新世界卡带标准接入指南step-by-step)
8. [蓝本已知缺陷清零总表（`D-01`~`D-13` 与安全/性能加固）](#八蓝本已知缺陷清零总表d-01d-13-与安全性能加固)

---

## 一、架构总览与核心约定

`KinderSurprise` 采用**纯 Node.js（`>=22`）零第三方依赖 ESM 工程**，所有运行时数据与多世界配置收敛至单一权威注册表 `src/registry/`，世界书片段经 `tools/sync-worldbook-manifest.mjs` 确定性归并为 `src/worldbook/manifest.json`，构建期由 `tools/build.mjs` 静态注入至各酒馆助手脚本，最终封装为 CCv3 角色卡 JSON 与双写 `chara`/`ccv3` 的无损 PNG。

```text
src/registry/media-urls.mjs ─────────┐
src/registry/worlds/silver-palace.mjs┤
src/registry/worlds/eminence-in-shadow.mjs
src/registry/index.mjs ──────────────┼──▶ tools/build.mjs (构建期五项单一事实源注入)
src/scripts/shared/mvu-bridge.js ────┤      ├─▶ 01_ks_opening.js (多世界开局大厅)
src/scripts/shared/character-parser.js      ├─▶ 02_ks_console.js (中枢控制台 + 状态栏水合)
src/scripts/shared/media-helper.js ──┤      ├─▶ 03_zod_schema.js (9 大域 Zod 契约)
src/ui/templates/status-bar-shell.html      └─▶ 04_ks_phone.js   (7-App 便携通讯终端)
src/worldbook/core/core-entries.json ──┐
src/worldbook/worlds/*/{world,char}-entries.json
  └─▶ tools/sync-worldbook-manifest.mjs ─▶ src/worldbook/manifest.json
src/regex/manifest.json (12 条局部正则) ──┴─▶ dist/KinderSurprise-v0.2.1.{json,png}
```

> **Shift-Left 版本一致性门禁（`v0.2.1`）**：`tools/validate.mjs`（Gate A）强制校验 `package.json.version === src/card/card.json data.character_version === KS_REGISTRY.meta.version === 0004_id4_世界初始设定.md 卡版本`，阻断发版时局部版本号漂移。

### 中性壳零残留与玩家面防剧透去行话铁律（Gate G）

仓库代号保持 `kinder-surprise` / `KinderSurprise`，但**面向玩家与面向 AI 的 100% 卡片数据层必须彻底中性化、世界观自适应且不含作者/构建行话**：
- **硬性零残留范围**：`src/card/*`、`src/registry/*`、`src/worldbook/*`、`src/scripts/*`、`src/regex/*`、`src/ui/*` 以及内存组装出的完整卡包 JSON 中，**严禁残留任何中文开发代号或临时演示世界标识**。
- **中性默认与世界自适应映射**：
  - 便携终端按钮与默认标题：**`通讯终端`**（运行时按当前激活世界的 `terminalTitle` 自适应，例如《白银之城》显示 **`白银讯机`**、《想要成为影之实力者！》显示 **`四越讯网`**）；
  - 抽卡应用名：**`跨界结缘`**；跨界抽卡货币：**`跨界信标`**（`cross_beacon`，初始 `10`）；
  - 主货币默认兜底名：**`货币`**（运行时按当前世界自适应，例如《白银之城》为 **`盎司`**、《想要成为影之实力者！》为 **`索尼`**）；
  - 委托达成勋带标题：**`委托板 · 委托达成`**。
- **玩家面去行话与防剧透门禁（Gate G，`validatePlayerFacingRegistryCopy`）**：
  - 逐文件扫描全部 `src/` 与组装卡 JSON 阻断开发代号与临时演示世界残留；
  - 同步扫描注册表全部玩家可见文案（`chapters[].title`、`protagonists[].summary`、`characters[].{publicCodename, publicIdentityTag, phoneGreeting, roleTags}`、`crossWorldPool` 描述），硬性拦截作者/构建/RPG 数值行话与剧透提示词（如 `详略配对`、`单详条目`、`前四幕严禁`、`后期登基`、`Route A`、`双子严格互斥`、`燃烧属性谐振输出` 等），要求内部构建元数据一律沉降到 `buildTags`，玩家面仅保留纯世界内表述。

### 命名空间与存储隔离铁律

为确保与任意其他 SillyTavern 角色卡共存时不串档、不撞样式、不抢命令，全仓统一使用 `ks` / `kinder-surprise` 技术前缀：

| 维度 | `KinderSurprise` 权威约定 | 禁止行为 |
|---|---|---|
| 世界书与卡名 | `KinderSurprise`（`card.json` `world === character_book.name`） | 混用旧卡世界书名或硬编码单一原作名 |
| 全局宿主挂载 | `HOST.__KS_OPENING__` / `__KS_CONSOLE__` / `__KS_PHONE__` / `__KS_MVU_BRIDGE__` | 挂载无前缀全局变量或使用 `configurable: false` 锁死热重载 |
| 自定义事件 | `ks:state-updated`、`ks:phone-unread`、`ks:form-changed` | 不在 `destroy()` 中移除 `HOST` 事件监听器 |
| `chatMetadata` 键 | `ks_opening_config_v1`、`ks_plot_backup`、`ks_phone_state`、`ks_worldbook_ctrl` | 未经登记的零散顶层 metadata 键 |
| `localStorage` 前缀 | `kinder-surprise:*`（如 `kinder-surprise:phone:*`） | 裸键名或明文把 API Key 同步到酒馆全局 `settings.json` |
| IndexedDB 库名 | `ks_custom_visuals_db_v1` | 与其他卡共用 IDB 名 |
| CSS 与 DOM 前缀 | `.ks-*`、`#ks-*`、`data-ks-*`、`@keyframes ks-*` | 裸 `.loading-details` / `.thinking-description` / `@keyframes shimmer` |
| 斜杠命令 | `/ks-plot-console`、`/ks-worldbook-console`、`/ks-quick-options`、`/ks-phone` | 无前缀全局命令 |
| 演出标签 | `<ks_whisper>`、`<ks_omen>`、`<ks_bounty_done>`、`<ks_forum_seed>`、`<ks_options>` | 残留单一作品专有标签 |

---

## 二、模式一：Route A `<章节>` 沙盒章节卡与推章/回退机制

> **架构裁决（重要）**：蓝本早期实验过的 **Route B 节点状态机引擎**（`story-event` / `story-node` / `syncEventToNode`）经逆向体检证实为已被废弃的死代码路径，在本框架中已**永久退役并彻底删除**。全框架统一且仅采用 **Route A 沙盒章节卡架构**。

### 2.1 设计思路

长篇叙事如果把整部作品塞进常驻提示词，上下文会迅速爆炸并引发剧透；若拆成过细的刚性分支节点，玩家稍微偏离原著就会卡死。**Route A `<章节>`** 的解法是：
- 每章一份独立世界书条目（`constant: true`，但仅**当前激活章节**为 `enabled: true`，其余章节默认关闭，由控制台按 `世界.作品ID` + `世界.章节号` 动态切换）。
- 章节内部不写死剧本流程，而是提供**场景锚点 + 软节拍池（Event Anchor Pool）+ 改写边界 + `[章节终止条件]`**，让 AI 既握有清晰主线抓手，又能自然承接玩家拆解、乱序、截胡或原创分支。

### 2.2 标准 `<章节>` 模板

参见官方正式卡带章节条目 `src/worldbook/worlds/silver-palace/chapters/`（3 章：`SP-C01`~`SP-C03`）与 `src/worldbook/worlds/eminence-in-shadow/chapters/`（7 章：`EIS-C01`~`EIS-C07`）：

```markdown
<章节 id="<WORLD>-C01" work="<WORLD>" chapter="1">
元信息:
  章节ID: <WORLD>-C01
  作品ID: <world-id>
  章节号: 1
  章节名: 第一章 章节标题
  剧透阶段: 1
  默认地点: 区域名-子区域名-具体场所
  核心在场角色: <WORLD>-CHAR-AAA-001, <WORLD>-CHAR-BBB-001
  版本: <WORLD>-sandbox-v1-C01
章节核心目标:
  - 目标 1（建立世界压力或核心冲突，不替玩家做决定）
  - 目标 2（引出关键阵营、核心同伴与行动契机）
章节前提与局势:
  地点: 当前起始地与本章可抵达的主要地点范围。
  时间: 主线开端 / 承接上一章结局。
  默认同行: 初始同行者（须注明玩家顶替主角位或自由捏人时的替换规则）。
  已知信息: 本章开始时公开成立、角色已知的前提事实。
  初始局势: 初始资源、环境氛围与关键沙盒分歧提醒（玩家改写走势时须承接真实战力差距与因果代价）。
本章事件锚点池:
  - <WORLD>-C01-E01｜锚点名｜焦点：相关角色｜地点：场所｜触发：触发条件｜收束：预期阶段结果｜主角模式：顶替/扮演/不顶替/不存在四模式处理｜改写边界：可压缩项与不可删除的世界压力｜世界线：对主线或阵营的影响
  - <WORLD>-C01-E02｜锚点名｜焦点：相关角色｜地点：场所｜触发：触发条件｜收束：预期阶段结果｜改写边界：允许玩家识破、绕行或硬碰硬，但不能无代价获取核心战果｜世界线：开启后续线索
[章节终止条件]:
  - 条件 1（本章核心冲突达成、脱险或确立新阵营站位）
  - 条件 2（关键人物归属或阶段性目标已明确成立）
落笔约束:
  - 事件锚点池仅为沙盒参考而非线性轨道；严禁替玩家代答关键承诺或强行把玩家拉回原著。
  - 严禁在本章提前剧透后续章节才揭露的身份真相、阵营反转或结局。
  - 满足终止条件后自然收束余韵，仅将 `/剧情状态/章节可推进` 置为 `true`，严禁正文擅自跳入下一章。
</章节>
```

### 2.3 推章、3 轮过渡提示与安全回退闭环

```text
AI 判定满足 [章节终止条件]
  └─▶ <JSONPatch> 写入 /剧情状态/章节可推进 = true（绝不擅自跳章）
        └─▶ 状态栏 & 剧情控制台亮起「可推进至下一章」提醒
              └─▶ 玩家在剧情控制台（/ks-plot-console）点击确认推章/跳章
                    ├─ 1. 生成回退快照：createPlotBackupSnapshot() -> chatMetadata.ks_plot_backup + localStorage
                    ├─ 2. 更新 MVU：世界.章节号 / 章节名 / 默认地点，清空 章节可推进 = false
                    ├─ 3. 动态切世界书：关闭旧章节卡 -> 开启新章节卡 -> 按「首次可见」解锁新地点/连线/规则/资源
                    └─ 4. 注入过渡提示（_ks_trans_prompt，持续 3 轮后自动衰减清除；单路径注入，根除 D-03）
```

- **一键回退（`undoLastPlotJump`）**：玩家误触推章或跳章时，可在剧情控制台一键恢复 `ks_plot_backup` 快照，同步还原 `stat_data` 章节信息、世界书开关并清除 `_ks_trans_prompt`。
- **自由模式隔离**：当 `控制.自由模式 === true` 或 `世界.模式 === '自由模式'` 时，章节推进锁与回退入口自动禁用，章节卡仅提供开局地理氛围，不催促主线任务，且保留单回合切换 `世界.模式 = '性爱场景'` 的能力（根除 `D-10`）。

---

## 三、模式二：`<地点>` / `<连线>` / `<规则>` / `<资源>` 四大世界书模板与防剧透门控

除核心系统条目使用 EJS 外，**所有世界观设定条目均保持 100% 原生 SillyTavern 世界书（0 行 EJS）**，按 4 类标准模板建模。所有模板统一包含 `首次可见` 剧透门控与文末**落笔约束**，正式样例见 `src/worldbook/worlds/silver-palace/{locations,edges,rules,resources}/` 与 `src/worldbook/worlds/eminence-in-shadow/{locations,edges,rules,resources}/`。

### 3.1 四大标准模板速查

#### 1. `<地点>`（Location）

```markdown
<地点 id="<WORLD>-LOC-001" work="<WORLD>" name="地点显示名">
元信息:
  地点ID: <WORLD>-LOC-001
  作品ID: <world-id>
  显示名: 地点显示名
  首次可见: 第1章
  完整资料启用: 第1章
  类型: 区域 / 枢纽 / 据点 / 室内场所
  上位归属: 上级区域名或“无”
地理与风貌: 地貌、建筑结构、气候与感官特征。
发展与设施: 功能分区、交通节点、补给与关键设施（服务于剧情互动而非背景贴图）。
居民与文化: 常住族群、社会秩序与日常风貌。
经济与生存: 核心产业、流通物资与生存压力。
势力与控制: 当前控制方、巡防规则与潜在冲突势力。
通行关系:
  - 列出可达相邻地点及前置条件。
剧情与探索:
  剧情作用: 该地点在本作中的叙事角色。
  可用互动:
    - 观察、调查、交涉、补给、回避或冲突等具体互动抓手。
落笔约束:
  - 只允许使用当前章节、已发生事件和已经到达的地点信息；未解锁的后期真相不得提前说明。
  - 本条目为叙事地点资料，不虚构精确游戏坐标、收集进度或菜单 UI。
</地点>
```

#### 2. `<连线>`（Edge / Route）

```markdown
<连线 id="<WORLD>-EDGE-001" work="<WORLD>" name="起点 → 终点">
元信息:
  连线ID: <WORLD>-EDGE-001
  作品ID: <world-id>
  首次可见: 第1章
  起点: 起点地点名
  终点: 终点地点名
通行方式与条件:
  交通方式: 步行 / 载具 / 航线 / 传送协议
  通行条件: 须满足的章节进度、通行凭证、天气、控制权与安全条件。
  风险与备注: 沿途拦截、盘查、地形危害或时间消耗。
落笔约束:
  - 路线受阻时必须停下处理阻碍原因，严禁仅凭目的地名称瞬移跳过。
  - 已发生的封锁、损毁或势力易手会持久改变通行状态，不自动回退。
</连线>
```

#### 3. `<规则>`（World Rule）

```markdown
<规则 id="<WORLD>-RULE-001" work="<WORLD>" name="规则名称">
元信息:
  规则ID: <WORLD>-RULE-001
  作品ID: <world-id>
  规则名: 规则名称
  检索别名: 别名1、别名2
  首次可见: 第1章
规则摘要: 一到两句话概括该底层设定如何运转及其核心代价。
规则正文:
  - 1. 运转机制与触发前提。
  - 2. 限制条件、负荷反噬与例外情形。
  - 3. 社会认知边界（大众知道什么 vs 内行才知道什么）。
落笔约束:
  - 规则代价与距离/负荷限制必须真实影响剧情与战斗结果，但严禁写出游戏化精确数值或冷却秒数。
  - 未到对应阶段或角色不具备相关认知时，禁止由角色口中直接科普后期世界观底牌。
</规则>
```

#### 4. `<资源>`（Resource / Key Item）

```markdown
<资源 id="<WORLD>-RES-001" work="<WORLD>" name="资源显示名">
元信息:
  资源ID: <WORLD>-RES-001
  作品ID: <world-id>
  显示名: 资源显示名
  检索别名: 别名或“无”
  类别: 货币 / 关键道具 / 能源素材 / 补给品
  首次可见: 第1章
  关键度: 主线核心 / 常用流通 / 稀有消耗
来源与性质: 产出地、物理特性与稀有度。
现实用途: 在叙事和探索中的实际作用。
限制与代价: 使用门槛、副作用、违禁属性或消耗规则。
剧情意义: 转移、损毁或稀缺时如何改变人物立场或局势。
落笔约束:
  - 未经剧情取得不得因玩家口头点名直接刷进背包；损毁、转移与耗尽只向前记录。
  - 严禁写出随机掉率、强化百分比、战斗数值或纯刷取图鉴描述。
</资源>
```

### 3.2 `首次可见` 剧透门控与关键词安全约束

1. **多世界自动防剧透调度（Stage 2 升级）**：`02_ks_console.js` 的 `syncWorldbook` 按当前激活世界 `stat_data.世界.作品ID` 与 `元信息.首次可见`（支持 `第N章` 或 `CN`）联合调度：
   - **激活世界**：开启匹配 `世界.章节号` 的当前章节卡、关闭其余章节卡；启用 `首次可见 <= 章节号` 的地点/连线/规则/资源条目；对本世界角色运行 `detail || brief` + 粘性 FIFO 队列（带有 `defaultDisabled: true` 的前瞻角色如《白银之城》1.1 `绊生` 保持默认关闭，仅用户手动启用时打开）。
   - **非激活世界**：关闭其章节/地点/连线/规则/资源及未召唤角色；但**若某异界角色已通过「跨界结缘」进入 `stat_data.角色状态`，控制台仍自动启用该跨界角色自身的详/略档案条目**，确保跨界同伴演绎不断档。
   - **自由模式**：按 `控制.跨作品启用` 放开跨世界探索与召唤，仍受角色详/略上限与手动覆盖（`控制.世界书条目覆盖`）约束。
   - **已扮演原著主角世界书抑制（AI-05）**：当 `世界线.是否是原著主角 === true` 且设置了 `扮演原著主角ID` 时，`syncWorldbook()` 自动禁用该主角对应的 NPC 角色世界书条目（除非用户手动固定/覆盖），防止 AI 把玩家自己当成 NPC 双重演绎。
2. **CCv3 双轨 `position` 注意事项**：在 SillyTavern CCv3 世界书结构中，部分条目顶层 `position` 可能为 `"after_char"`，而实际 `@D` 深度注入由 `extensions.position`（如 `4`）控制；自研工具与校验器必须以 `extensions.position` 为权威，并在导出时保持二者同步。
3. **严格关键词卫生硬门禁（Gate D，`validateWorldbookEntryKeys`，`v0.2.1` 升级）**：
   - 实机测试证实：由于中文不存在词边界，哪怕为单字汉字主键（如 `"努"`）配置了 `selective: true` 和常见二级词（如 `"希德"` / `"暗影"`），对话中出现“努力修炼”仍会高频误触发整篇角色档案；短 ASCII 词（如 `"Nu"`）同样会误命中 `number` / `nuclear` / `menu`。
   - **铁律（Gate D 强制拦截）**：**严禁使用裸单字汉字主键（`/^[\u4e00-\u9fff]$/`）与裸 `<= 2` 字母 ASCII 主键（`/^[A-Za-z]{1,2}$/`）——即使开启 `selective: true` 也不允许！** 必须改用无歧义多字称谓/复合词（如 `"妮可莱塔"`、`"第十三号"`、`"努小姐"`、`"暗影庭园努"`）或 SillyTavern 词边界正则键（`"/\\bNu\\b/"`），同时 `02_ks_console.js` 在焦点晋升扫描中通过 `isSafeSpotlightKeyword()` 跳过 `len <= 1` 汉字与 `<= 2` 字母 ASCII 词（详见 [character-format-spec.md](./character-format-spec.md) 第七节）。

### 3.3 `same_body` 表里马甲物理互斥与知情边界模式（Stage 2）

面对《想要成为影之实力者！》等存在大量“同体多身份/伪装马甲”的作品（如希德·卡盖诺 / 暗影 / 吉米纳·塞涅 / 约翰·史密斯 / 铃木霍普 / 开膛手杰克、萝丝·奥里亚纳 / 编号666、西野茜 / 编号712、贝塔 / 夏目香织、伽玛 / 露娜、伊普西隆 / 希龙、努 / 妮可莱塔），框架采用**单主键 + 多形态 + 规则隔离**模式，严禁拆成多个冲突的 `人物ID`：

1. **单一稳定 `人物ID` + `多形态` 列表**：在角色档案 `元信息.多形态` 与世界注册表 `forms` / `formPortraits` / `formUnlockChapters` 中声明全部可切换马甲；切换形态仅更新 `/角色状态/<稳定ID>/当前形态` 并实时联动立绘，**绝不重置或衰减好感度、信任度、情欲度与共同记忆**。
2. **专属 `<规则>` 条目落地物理互斥与信息差铁律**：在卡带 `rules/` 中建立独立规则条目，明确约束：
   - **物理同体互斥**：同一 `人物ID` 的不同马甲绝不可在同一时间、同一场景同时出场对话；
   - **知情边界隔离**：未在剧情中亲眼揭穿或获知真相的角色（如不知情表世界人物、或需隔离记忆边界的克莱尔/欧罗拉），严禁直接看破伪装或称呼对方里身份；
   - **卷次/阶段门控**：配合 `阶段差异:` 与 `formUnlockChapters`，禁止把后期卷次马甲提前混入早期章节。
3. **开局 4 模式双子互斥（`exclusiveTwinId`）与多视角主角**：在 `01_ks_opening.js` 选择 `扮演原著主角` 时，支持为双子主角声明 `exclusiveTwinId`（如《白银之城》雾宁 `SP-CHAR-MUNIN-001` ↔ 海基 `SP-CHAR-HUGIN-001`）：玩家选定其中一人后，另一名双子自动转为序章同行 NPC，绝不复制出两个相同主角；同时支持热门 POV 视角预设（如《想要成为影之实力者！》希德 / 阿尔法 / 克莱尔 / 阿莱克西亚）。

---

## 四、模式三：MVU 省 Token 三支柱（英文 Patch + 三级压缩投影 + 伪 `_` 只读键）

多角色长对话最大的成本陷阱是：**每轮发送膨胀的完整状态树 + 模型输出冗长的中文变量解释**。本框架继承并提纯了蓝本经过实战验证的 MVU 省 Token 三支柱。

### 4.1 支柱一：精简英文 `<JSONPatch>` 更新协议（`0011_id11_变量输出规则.md`）

| 设计要素 | 规范约束 | 工程收益 |
|---|---|---|
| `<Analysis>` 语言与字数 | 强制使用**英文**，上限 `<= 80 words`，仅列时间推进、剧情/终章进度、待处理事件核销与 3 轴（好感/信任/情欲）及资产变动 | 相比中文长分析节省 **35%~45%** 输出 Token，大幅降低回复尾段截断风险 |
| `<JSONPatch>` 操作集 | 仅允许 5 种标准原子操作：`replace`、`delta`（数值增量不加引号）、`insert`（对象新键或数组 `/-`）、`remove`（核销回执）、`move` | 结构极简，主流模型 JSON 合法率显著高于整块 YAML 重写 |
| 禁 `null` 铁律 | 严禁输出 `null`；清空或初始化一律使用具体类型空值（`""`、`0`、`{}`、`[]`、`false`） | 防止 Zod 类型校验报错或误触默认值回滚 |
| 禁写 `_` 前缀键 | 禁止输出任何以 `_` 开头的路径 | 杜绝模型篡改派生阶段、战力与终端托管账本 |
| 严格路径约束 | 除激活的导演明确要求（如 `remove /剧情状态/待处理事件/...`）外，严禁凭空捏造 `<status_current_variables>` 中不存在的键 | 抑制幻觉字段污染 `stat_data` |

### 4.2 支柱二：三级变量压缩投影（`0001_id1_当前变量列表.md` + `ksVisibleState`）

在生成 `<status_current_variables>` 发给 AI 前，`0010_id10_公共函数.md` 中的 `ksVisibleState(rawStat)` 对 `stat_data` 做**无损只读投影**（绝不修改底表，只精简发给模型的视图）：

1. **全局域裁剪**：
   - 整域隐藏 `元数据`、`控制`（纯系统/控制台配置，模型无需感知）。
   - 递归剔除所有 `$` 开头的 MVU 内部元数据键。
   - 剔除 `剧情状态.待处理事件` 与 `剧情状态.已完成角色事件`（由闲时 0-Token 导演按需定向下发，避免常态噪音）。
   - 剔除 `持有._终端托管`（终端转账由脚本原子结算，防止 AI 重复加减金钱）。
   - 剔除角色级内部控制布尔标记（`初始装备已载入`、`详细版优先`）。
2. **角色状态三级压缩矩阵**：

| 投影档位 | 触发条件 | 透出字段范围 | 省 Token 效果 |
|---|---|---|---|
| **一级：完整态（Full）** | 角色当前在场（`当前在场 === true` 且未死亡），或被玩家 `控制.手动固定详细角色[id] === true`，且未触发自由模式拥挤降级 | 透出该角色完整业务字段（外观/衣着/身体/扩展特征/能力/背包/私密档案/三轴关系等） | 保证焦点人物演绎细节 100% 完整 |
| **二级：离场折叠态（Absent Folded）** | 角色不在场且未被手动固定 | 仅保留核心摘要字段（`显示名/代号/性别/身份标签/阵营/_战斗力/羁绊契合度/当前在场/好感度/_关系阶段/信任度/_信任阶段/情欲度/_情欲阶段/当前态度/生死状态/所在地点/当前关系标签`）+ 最多 **11 项来历与接触进度键**（如 `来源世界/接触进展/初遇缘由` 等，防把私信当成已见面） | 离场角色单人 Token 压缩 **70%+** |
| **三级：自由模式拥挤压缩态（Crowded Compact）** | `自由模式` 且当前在场人数 `> 8`，超出 `控制.详细角色上限`（1~8，默认 3）名额，且既未手动固定又非 `性爱进行中` | 仅保留 8 个极简识别字段（`显示名/当前在场/当前形态/生死状态/好感度/信任度/当前关系标签/当前目标`）+ 非默认个人 `已知信息` | 大群像同框时保住全部在场编号与关系值，同时防止上下文雪崩 |

### 4.3 支柱三：真 `_` 派生键 vs 投影伪 `_` 只读键

这套机制用**统一的 `_` 视觉前缀**告诉 AI“凡 `_` 开头一律只读禁改”，但底层区分两类来源：

| 类别 | 底层 `stat_data` 键名 | 维护方 | 典型字段清单 | 设计目的 |
|---|---|---|---|---|
| **真 `_` 派生/系统键** | 真实带 `_` 落盘 | `03_zod_schema.js` 自动派生或脚本原子记账 | `角色状态[id]._战斗力`、`._关系阶段`、`._信任阶段`、`._情欲阶段`、`私密档案._总高潮次数`、`持有._收支账本`、`持有._终端托管`（投影隐藏） | 数值改动后由 Zod 单点确定性重算阶段，杜绝 AI 把好感 20 写成“亲密”或算错账本 |
| **投影伪 `_` 只读键** | 底层**不带 `_`**，仅在 `ksVisibleState()` 拼装提示词时动态改名加 `_` | `01_ks_opening.js` / `02_ks_console.js` 写入，AI 只读 | `身份._开局设定摘要`、`世界._作品ID/_大版本/_小版本/_章节号/_章节名/_模式`、`世界.地点._id`、`剧情状态._终止条件`、`世界线._原著主角处理模式/_是否是原著主角/_扮演原著主角ID` | 保持底表 Schema 与脚本键名自然干净，同时给模型套上零额外成本的只读护盾 |

---

## 五、模式四：闲时 0-Token EJS 导演引擎与回执核销机制

### 5.1 单一事实源 `0010_id10_公共函数.md`（零复制兜底）

- **挂载位置**：`src/worldbook/core/variables/0010_id10_公共函数.md`（`comment: "[系统]公共函数"`，`constant: true`，`enabled: true`，`extensions.position: 0`，**`extensions.depth: 0`**——修复了蓝本 `position=0` 却残余 `depth=4` 的瑕疵，`insertion_order: 1`）。
- **指令头**：顶部声明 `@@generate_before` 与 `@@always_enabled`，由 ST-Prompt-Template 在生成前阶段优先执行，通过 `define(...)` 向本轮所有后续 EJS 条目导出统一工具函数：
  - `ksReadStatData(msgId?)`（支持 `swipe`/`continue`/`append` 回溯上一有效楼层，避免读到半截楼层）
  - `ksVisibleState(rawStat)`（三级压缩投影与伪 `_` 改名）
  - `ksFormatYaml(obj)`（优先使用 `YAML.stringify`，内置零依赖缩进回退器）
  - `ksParseTime(str)`（严格校验 `YYYY-MM-DD HH:mm` 与闰年日期）
  - `ksMaxChapters(workId)`、`ksEventRegistry`（可插拔世界/角色事件表钩子）、`ksIsDesireLocked(id, rec, ctrl)`
- **严禁复制兜底（根除 `D-13`）**：蓝本中 9 条 EJS 世界书各自拷贝了一段 600 字的 `_read` / `_visible` 兜底代码，导致改一处漏八处。本框架强制所有后续 EJS 条目直接调用 `ksReadStatData` 等公共函数，**禁止内联拷贝兜底实现**，并由 `tools/validate.mjs` 静态拦截。

### 5.2 四大闲时 0-Token 导演空引擎（`0005`~`0008`）

4 条动态导演虽设为蓝灯常驻（`constant: true, enabled: true`），但遵循**“无触发即输出空串 `""`，净耗 0 Token”**铁律：

| 条目 | 职责 | 闲时输出 | 激活条件 |
|---|---|---|---|
| `0005_id5_在场角色动态监视器.md` | 监测在场且未锁保护的角色是否跨过信任/好感告白/情欲感官阈值 | `""`（0 Token） | 至少 1 名在场角色越过阈值时，注入自然化演绎约束（禁念数值） |
| `0006_id6_待处理事件导演.md` | 承接 `剧情状态.待处理事件` 与临界强制事件 | `""`（0 Token） | 存在有效待处理事件时输出高优先级演出指令 + 核销回执模板 |
| `0007_id7_角色专属事件导演.md` | 通过可插拔 `ksEventRegistry` 按 `作品ID`/`人物ID` 查表触发角色里程碑事件（替代蓝本 45.8 KB 硬编码巨无霸） | `""`（0 Token） | 对应世界卡带已注册事件且满足条件、未完成时激活 |
| `0008_id8_小手机与盲盒同步.md`（注释 `[mvu_plot]通讯终端与跨界结缘同步`） | 同步通讯终端私信/群聊/委托与跨界结缘新伙伴的渐进到达线索（`远端初联` / `旅途伏笔` / `据点待命` / `已会合`）及可选内联联动标签 | `""`（0 Token） | `待处理事件`、终端待同步队列或已连通通讯录非空时输出 |

### 5.3 `待处理事件` 排队、回执核销闭环与异步 MVU 防护（Stage 1.5 → Stage 2.5）

为了确保 `0006` / `0007` 导演既不会漏触发、也不会因异步 MVU 启动延迟或流式中间态而漏结或重复结算，`02_ks_console.js` 实现了完整的事件对账闭环 `reconcileLiveHostStatDataInPlace(statData, options)`（并挂载 `HOST.__KS_CONSOLE__` 含诊断接口 `isMvuEventsBound` / `getPreTurnSnapshot`），与世界书导演键格式（`高潮事件::<charId>`、`角色事件::<charId>::<eventKey>` 及 `已完成角色事件['<charId>::<eventKey>']`）严格咬合：

1. **异步 MVU 就绪订阅与真实回调签名适配（AI-02 P0 根治）**：
   - `00_mvu_loader.js` 为异步远程模块，常晚于 `02_ks_console.js` 初始化完成；`02_ks_console.js` 通过 `subscribeMvuEventsWhenReady(30000)`（兼容 `waitGlobalInitialized('Mvu')` + 受控 `250ms` 轮询并在 `destroy()` 清理）在 `HOST.Mvu` 就绪瞬间自动绑定 `VARIABLE_INITIALIZED` 与 `VARIABLE_UPDATE_ENDED`。
   - `settleTurnPostMvu()` 同时兼容 MagVarUpdate 真实回调签名 `(variables, out_is_updated: boolean)` 与旧版对象签名 `(vars, varsBefore)`，并在 `MESSAGE_SENT` / `GENERATION_STARTED` / `GENERATION_AFTER_COMMANDS` 生成前对齐后立即冻结不可变回合前快照 `preTurnStatSnapshot` + `preTurnFloorId`。
   - **严禁在 `MESSAGE_UPDATED` 中执行生成前排队或覆盖快照**：防止流式输出半途中提前剪枝待处理键或冲毁 `preTurnStatSnapshot`。
   - **单楼层幂等去重**：`VARIABLE_UPDATE_ENDED` 与 `900ms` 延迟 `GENERATION_ENDED` 兜底共用 `settledMessageIds`（兜底无操作时不提前占位，`MESSAGE_SWIPED` 自动清除该楼层占位），确保 `_总高潮次数 += 1` 与情欲回落每楼只提交一次、零重复计数。
2. **生成前实时自动排队（Pre-Generation Live Alignment，`settleReceipts: false`）**：
   - **高潮绝对优先**：扫描在场（`当前在场 === true && !即时状态?.据点待命`）且未受情欲保护（`!isDesireProtected`）的角色，凡 `情欲度 >= 100` 立即压入 `剧情状态.待处理事件['高潮事件::' + id] = true`。
   - **单回合防碰撞（One-Event-Per-Turn）**：仅当当前无待处理高潮事件时，读取 `eventTables`（优先 `options.eventTables || HOST.__KS_EVENT_TABLES__ || KS_REGISTRY.eventTables`），过滤 `剧情状态.已完成角色事件[id + '::' + key] === true` 后按条件（`minAffection` / `minTrust` / `minDesire` / `requirePresent`）**每回合至多压入 1 条** `剧情状态.待处理事件['角色事件::' + id + '::' + key] = true`；同时 `0007` 导演扫描命中首条后亦立即 `break`，双层防止多个重大桥段同回合抢戏。
   - **手动调低静默剪枝**：若玩家在生成前手动把 `情欲度` 调回 `< 100`、开启保护锁或条件不再满足，生成前自动移除对应待处理键，且**绝不误递增 `_总高潮次数`**。
3. **MVU 更新后强制回执核销、D-11 离场闭环与单调情欲防偷降（`settleReceipts: true`）**：
   - 导演激活时要求 AI 在 `<JSONPatch>` 开头输出精确核销指令（`remove /剧情状态/待处理事件/<event_key>` 或 `insert /剧情状态/已完成角色事件/<role_id>::<event_key>`）。
   - `VARIABLE_UPDATE_ENDED` 对比不可变 `preTurnStatSnapshot` 与本轮 `statData`：
     - **高潮结算**：凡回合前存在的 `高潮事件::<id>` 已被移除（或兜底命中 `prevDesire >= 100 && currDesire <= 50`，或新增 `高潮次数 > 0` 的 `性爱日志`），自动执行 `私密档案._总高潮次数 += 1`（或取新增日志增量之大者），并将 `情欲度` 回落至低位（`性爱进行中` 或 `世界.模式 === '性爱场景'` 回落 `25`，其余回落 `10`）同步 `_情欲阶段`。
     - **角色专属事件结算**：凡回合前存在的 `角色事件::<id>::<key>` 已被移除，自动将 `剧情状态.已完成角色事件[id + '::' + key] = true` 永久落盘。
     - **D-11 同回合离场竞态根治**：即使某角色在同一回合既完成演出又将 `当前在场` 改为 `false`，仍基于 `preTurnStatSnapshot` 完整执行结算，绝不被离场或 `finalizeState` 吞掉。
     - **单调情欲防偷降护栏**：在 `settleReceipts === true && !isManualEdit` 路径下，未发生高潮结算的非保护角色若被 AI 擅自调低 `情欲度`（`prevDesire > currDesire`），自动回弹恢复至 `prevDesire` 并重算 `_情欲阶段`。
4. **主持提示词与玩家身份隔离（Stage 2.5 AI-04 / AI-07 / AI-08 / AI-09）**：
   - `0003_id3_核心主持规则.md` 优先读取 `/身份/姓名` 动态绑定唯一玩家称呼（防 SillyTavern 全局 Persona 串台，仅当 `/身份/姓名` 为空时才回退宏）；同时明令 `<ks_whisper>` / `<ks_omen>` 严禁输出内部 ID，并由 `02_ks_console.js` `sanitizeWhisperSpeakers()` 做前端兜底转中文显示名，由正则 #7/#10 剥离 `<call_tool:reply_output>`。
   - `0002_id2_变量更新规则.md` 经 Token 精炼压缩约 50%（渲染后约 7 KB），同时在 `0002`/`0003`/`0009`/`0012` 补齐昼夜光影与 `/世界/时间点` 同步、`<ks_options>` 位于 `<UpdateVariable>` 之前以及八股禁词约束。

### 5.4 ST-Prompt-Template「宏先于 EJS」陷阱警示

> **高危坑点**：SillyTavern 扩展 `ST-Prompt-Template` 的执行顺序是 **先执行酒馆宏替换，再将结果交由 EJS 编译器解析**！
>
> 这意味着在 `<% ... %>` 的 JavaScript 代码**乃至 JS 单行/多行注释**中，只要出现连续双花括号（如酒馆宏占位符写法）或特定尖括号宏，都会在进入 JS 解析前被酒馆预替换成纯文本或空串，直接导致 `SyntaxError` 甚至把整段 EJS 源码裸露给 AI。
>
> **铁律**：
> - `<% ... %>` 代码块与注释中**严禁出现连续双花括号**。
> - 若确需构造对应字面量字符串，改用字符拼接（如 `'{' + '{'`）或正则转义。
> - `tools/validate.mjs` 的离线 EJS 门禁会自动扫描全部 EJS 代码块拦截此陷阱。

---

## 六、模式五：前端零 `innerHTML`、历史楼层懒加载与单一事实源注入

### 6.1 零 `innerHTML` 安全 DOM 架构与 CSS `url()` 加固

- **零危险注入 API**：`01_ks_opening.js`、`02_ks_console.js`、`04_ks_phone.js` 全部采用纯 `document.createElement` + `textContent` + `setAttribute`/`classList`/`dataset` 组装界面，全仓 **0 处** `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`DOMParser`、`eval`、`new Function` 与 `postMessage('*', ...)`，从架构层面根绝剧情文本或世界书内容注入 XSS。
- **CSS `url()` 逃逸防御**：用户填写的自定义头像/立绘/壁纸地址在写入 `style.backgroundImage` 前必须经 `normalizeCustomImageUrl()` 严格校验，拒绝包含 `"`、`'`、`(`、`)`、`\`、空白符及 `javascript:`/`vbscript:` 协议的输入；本地上传图片统一落入 `ks_custom_visuals_db_v1` IndexedDB 并以安全 ObjectURL/DataURL 承载。
- **自定义 LLM 端点安全**：小手机设置页的 `custom` 驱动仅允许 `https://` 或本机 `http://localhost` / `http://127.0.0.1`，保存 Key 前给出清晰大白话安全提示，**绝不静默把 API Key 写入酒馆服务端 `settings.json`**。

### 6.2 历史楼层懒加载（`IntersectionObserver` + 签名缓存）

长对话动辄产生数十上百层 `<StatusPlaceHolderImpl/>` 状态栏 DOM，每轮全量重绘会导致严重掉帧。`02_ks_console.js` 沿用并固化双层优化机制：
1. **最近 2 楼即时水合**：扫描 `[data-ks-status="1"], .ks-status-root, .custom-ks-status-root` 时，仅对最新 2 个楼层立即水合。
2. **历史楼层视口懒加载**：更早的历史楼层若已渲染过且楼层/Swipe 键未变，仅标记 `data-ks-stale="1"` 并交给 `IntersectionObserver({ rootMargin: '160px 0px' })`；只有用户向上翻到该楼层附近 160px 缓冲带时才按需补水合。
3. **渲染签名去重**：记录状态与视觉版本号签名（`data-ks-render-sig`），状态未变时跳过 DOM 写入，避免无意义重排。

### 6.3 五大单一事实源（SSOT）与构建期注入

蓝本中同一份世界表、角色解析逻辑、媒体回退、状态栏模板与 MVU 桥接代码曾被复制粘贴在多个脚本中导致严重漂移。本框架在 `tools/build.mjs` 引入**确定性占位符静态注入**，彻底消灭多副本（构建后由 `tools/build.mjs` 断言 0 未解析占位符）：

| 占位符注释 | 单一事实源路径 | 注入产物 | 消费脚本 |
|---|---|---|---|
| `/* __KS_INJECT_REGISTRY__ */` | `src/registry/index.mjs` (`getCompiledRegistrySnapshot()`) | `const KS_REGISTRY = Object.freeze({...});` | Opening、Console、Zod、Phone |
| `/* __KS_INJECT_MVU_BRIDGE__ */` | `src/scripts/shared/mvu-bridge.js` | 去 `export` 的浏览器就绪函数 | Opening、Console、Phone |
| `/* __KS_INJECT_CHAR_PARSER__ */` | `src/scripts/shared/character-parser.js` | 去 `export` 的「角色标准格式 v1」解析器 | Console、Phone（且 Node 单测可直接 `import`） |
| `/* __KS_INJECT_MEDIA_HELPER__ */` | `src/scripts/shared/media-helper.js` | 去 `export` 的双域名图床回退与多形态立绘解析器 | Opening、Console、Phone（且 Node 单测可直接 `import`） |
| `/* __KS_INJECT_STATUS_SHELL__ */` | `src/ui/templates/status-bar-shell.html` | `const KS_STATUS_SHELL_HTML = "...";` | Console（与正则 #1 `replaceStringFile` 共用同一份 HTML！） |

### 6.4 双域名个人图床与多形态立绘回退架构（Stage 2）

Stage 2 正式接入多世界官方卡带角色立绘与场景视觉图，同时彻底消除外链单点失效与可见破图（`naturalWidth === 0`）：

1. **媒体映射单一事实源（`src/registry/media-urls.mjs`）**：
   - 集中登记各世界的 `portraits` 与 `scenes` 主链接（`KS_MEDIA_HOSTS`、`KS_MEDIA_URLS`），由各世界注册表模块按文件名引用，严禁散落硬编码 URL。
   - `tools/validate.mjs` 对 `media-urls.mjs` 执行白名单正则校验（仅放行受控个人双域名 `/^https:\/\/pic\.91qubaobao\.com\/i\/[A-Za-z0-9_-]+\.(?:png|jpg|jpeg|webp|gif)$/i`，同步禁绝 `wikia.nocookie` 与任何未授权第三方外链图床）。
2. **三阶自适应回退链（`src/scripts/shared/media-helper.js`）**：
   - **第 1 阶（主域名）**：`https://pic.91qubaobao.com/i/<file>`；
   - **第 2 阶（备域名）**：`toFallbackMediaUrl(url)` 自动切换至 `https://img.ghuaoi.cc.cd/i/<file>`，并在共享状态 `HOST.__KS_MEDIA_CACHE__` 中累计失败记录（当主域名连续失败时自动将 `preferFallbackOrigin` 切至备域名，加速后续全部图片首屏命中）；
   - **第 3 阶（零破图主题首字兜底）**：`attachDualDomainImage(imgEl, primaryUrl, { onAllFailed })` 在主备域名均不可达时触发 `onAllFailed()` 并隐藏失效 `<img>`（打标 `data-ks-media-state="monogram"`），无缝退回主题配色首字 SVG 徽章或纯 CSS 渐变背景。
3. **多形态立绘实时联动（`getCharacterPortraitUrl`）**：
   - `getCharacterPortraitUrl(charId, formName, registry)` 按优先级解析 `character.formPortraits?.[formName] || character.portraitUrl || ''`。
   - 玩家在状态栏点击切换多形态/马甲（例如希德·卡盖诺 ↔ 暗影 ↔ 吉米纳·塞涅 ↔ 约翰·史密斯、萝丝·奥里亚纳 ↔ 编号666、西野茜 ↔ 编号712）时，状态栏头像、立绘舞台、关系轨、灯箱与通讯终端同步切换对应形态立绘。

### 6.5 动态反向跨界结缘架构（Dynamic Reverse Cross-World Gacha，Stage 2）

为了让多世界卡带既能纯粹体验单个原作、又能随时体验跨界联动，通讯终端的抽卡应用正式升级为**动态反向跨界结缘（`跨界结缘`）**：

1. **核心不变量 `originWorldId !== activeWorldId`（零硬编码）**：
   - `src/registry/index.mjs` 汇总各世界卡带的 `crossWorldPool` 至 `KS_CROSS_WORLD_SOURCES`，由 `buildReverseCrossWorldPools(activeWorldId, registry)` 与 `04_ks_phone.js` 的 `getGachaPools()` 在运行时动态生成 2 个共享保底（`pityGroup: 'ks_cross_world_shared'`，消耗 `cross_beacon` 跨界信标）卡池：
     - `cross_character_up`（**跨界角色 UP 池**）：仅收录**其他世界**角色 + 跨界奇物垫池；
     - `cross_curio_mixed`（**跨界奇物综合池**）：仅收录**其他世界**奇物道具与角色。
   - **运行效果**：游玩《白银之城》时池中仅出现《想要成为影之实力者！》角色与奇物；游玩《想要成为影之实力者！》时池中仅出现《白银之城》探员与奇物；未来接入第 3、4 个世界后无需改核心代码即自动并入反向池（由 `tools/validate.mjs` 静态断言 0 同世界串池）。
2. **休眠开关（纯原著模式护航）**：
   - 绑定 `stat_data.控制.跨作品启用 !== false`，可在开局大厅（`跨界结缘池（启用 / 休眠）`）与抽卡页顶部随时切换；休眠时界面展示「纯原著模式：跨界结缘池已休眠」横幅与一键唤醒入口，调用抽卡接口安全返回 `{ ok: false, sleeping: true }`。
3. **4 种渐进式出场模式（`deployCrossWorldCharacter(charId, arrivalMode)`）**：

| 出场模式 | 写入 `stat_data.角色状态[id]` 关键字段 | 联动副作用 |
|---|---|---|
| `dm_intro`（发初联私信） | `当前在场: false`、`已知信息.接触进展 = '远端初联'`、`已知信息.跨界来源 = originWorldId`、`金钱: 0` | 自动在通讯终端消息列表发送 1 条角色初联私信 |
| `story_foreshadow`（埋旅途伏笔） | `当前在场: false`、`已知信息.接触进展 = '旅途伏笔'`、`已知信息.跨界来源 = originWorldId`、`金钱: 0` | 在 `剧情状态.待处理事件` 登记一条自然偶遇伏笔，由 `0008` 导演承接 |
| `base_standby`（据点待命） | `当前在场: false`、`即时状态.据点待命 = true`、`已知信息.接触进展 = '据点待命'`、`金钱: 0` | 角色驻留后方，等待玩家择机汇合 |
| `join_now`（一键随行入队） | `当前在场: true`、`已知信息.接触进展 = '已会合'`、`金钱: 0` | 立即触发 `backfillCharacterLoadouts(false)` 与 `syncWorldbook()` 激活该跨界角色世界书 |

4. **本地货币 `0` + 自带原始装备铁律**：跨界角色跨越世界后不凭空拥有宿主世界的本地现金，因此所有出场模式一律写 `金钱: 0`，而 `02_ks_console.js` 的装备回填器仍按其角色世界书自动补齐其自带初始武器、工具与物品（轨道一/轨道二均生效）。

### 6.6 单一非阻塞 MVU 宿主桥接（根除 `D-04`）

`src/scripts/shared/mvu-bridge.js` 的 `installKsMvuHostBridge(HOST)` 统一被三个前端脚本调用，并保证幂等单例：
- **统一非阻塞保存**：普通写入调用 `context.saveChatDebounced()`，绝不无条件阻塞 `await context.saveChat()`；仅在开局锁 0 楼等关键落盘节点由调用方显式触发 `bridge.flushChatSave()`。
- **可热重载不锁死**：通过版本化 `HOST.__KS_MVU_BRIDGE__` 与 `mvu.__ksHostBridgeInstalled` 协作管理，不再使用 `configurable: false` 死锁属性，并支持单元测试调用 `uninstallKsMvuHostBridge()`。
- **兜底可观测**：当宿主 iframe 暂时暴露空数组而返回兜底对象时，统一打上 `__ksFallback: true` 标记。

### 6.7 单源 MVU 加载器铁律与 Zod 多镜像容灾

- **`src/scripts/00_mvu_loader.js` 单源铁律**：必须严格保持单行单源导入，**严禁改为多镜像加载**：
  ```javascript
  import 'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js';
  ```
  `tools/validate.mjs` 对此行进行精确校验，防止误改动导致 MVU 运行时初始化异常。
- **`src/scripts/03_zod_schema.js` 多镜像容灾**：首行保留经蓝本验证的 5 路 jsDelivr 镜像回退 `registerMvuSchema` 加载器（`cdn` / `fastly` / `gcore` / `testingcf` / `b-cdn`），并等待 `HOST.Mvu` 就绪后注册 9 大域 Zod Schema。

### 6.8 绝不静默篡改 `character_allowed_regex` + 完整生命周期回收

- **彻底移除 `ensureCardRegexAllowed()`**：脚本绝不读取或改写 SillyTavern 的 `extensionSettings.character_allowed_regex` 安全白名单。当检测到聊天中存在未渲染的裸 `<StatusPlaceHolderImpl/>` 文本或局部正则未启用时，仅弹出一条可手动关闭的友好提示条，引导用户在 SillyTavern 正则扩展中自行放行。
- **全脚本 `destroy()` 生命周期纪律**：`01_ks_opening.js`、`02_ks_console.js`、`04_ks_phone.js` 均在启动前先调用旧实例 `destroy()`，并把所有 `eventOn` 卸载器、`MutationObserver`、`IntersectionObserver`、定时器、DOM 节点、`<style id="ks-*-style">`、Fetch 包装器以及 **`HOST.addEventListener('ks:phone-unread', ...)`** 统一收入 `disposers`，在 `pagehide` / `unload` 时全量清理。

### 6.9 SillyTavern 1.19.1 真实宿主避坑指南（实测沉淀与 Shift-Left 护栏）

以下两项高隐蔽性宿主行为**仅在真实 SillyTavern 浏览器环境中暴露**（普通离线 DOM 测试极易漏网），已在本框架架构与自动化测试中永久加固：

#### 坑点一：消息内 HTML 被 DOMPurify 自动加 `custom-` 类名前缀

- **真实宿主现象**：SillyTavern（`1.19.1` 实测）对所有经消息正文或局部正则渲染进聊天区的 HTML（如 `first_mes.html` 与 `status-bar-shell.html`），都会由 DOMPurify 自动给类名加上 `custom-` 前缀——例如 `.ks-status-root` → `.custom-ks-status-root`、`.is-active` → `.custom-is-active`、`.ks-fallback` → `.custom-ks-fallback`；`<style>` 块内的类选择器会被同步改写，但 `data-*`、`aria-*` 等标准属性保持原样。如果脚本只查 `.ks-status-root` 或只切 `is-active`，实机中状态栏会完全失活、激活态样式失效、兜底提示条关不掉。
- **工程铁律**：
  1. **属性优先 + 双类兼容**：脚本定位消息内 DOM 一律优先使用 `[data-ks-*]` / `[data-field]` 属性选择器，并兼容无前缀与 `custom-` 双类名（如 `[data-ks-status="1"], .ks-status-root, .custom-ks-status-root`、`.ks-fallback, .custom-ks-fallback`）。
  2. **状态样式挂钩 ARIA / `data-*`**：激活态与显隐态 CSS 规则须同时绑定标准属性（如 `.ks-status-tab.is-active, .ks-status-tab[aria-selected="true"]`、`[data-ui-visible="false"]`），并将状态覆盖规则置于基础布局规则之后且保持更高优先级；JS 切换类时同步维护 `is-active` 与 `custom-is-active`。
  3. **Shift-Left 离线防线**：测试替身 `tools/tests/_dom-mock.mjs` 内置 `applyStCustomClassPrefix()`，在 `test-opening-and-zod.mjs`、`test-console-ui.mjs` 与 `test-regex-and-security.mjs` 中直接对 `custom-` 前缀化 DOM 与级联顺序做回归断言。

#### 坑点二：移动端 `html { transform: translateZ(0); height: 0 }` 导致 `position: fixed` 塌陷出屏

- **真实宿主现象**：SillyTavern 1.19.1 移动端样式表在 `<html>` 上设置了 `transform: translateZ(0px); backface-visibility: hidden; perspective: 1000px;`，同时 `<html>` 自身计算高度为 `0px`（`<body>` 与 `window.innerHeight` 正常为 `844px`）。依据 CSS Transforms 规范，非 `none` 的 `transform` 会迫使 `<html>` 成为全部 `position: fixed` 元素的包含块（Containing Block），而非视口：
  - 依赖 `inset: 0` 撑满屏幕的全屏遮罩/浮层（小手机 `#ks-phone-overlay`、控制台 `.ks-overlay`）高度直接塌陷为 `0px`（整屏不可见或被裁切到负坐标）；
  - 依赖 `bottom: Xpx`（悬浮球 `#ks-phone-fab`、提示条 `.ks-regex-toast`）或纵向百分比 `top: 50%`（居中弹窗 `.ks-popover`）的元素全部相对 `height: 0` 计算，被顶出屏幕上方（`y < 0`）。
- **工程铁律（所有 `position: fixed` 浮层 / 弹窗 / Toast / FAB 强制遵守）**：
  1. **全屏浮层与遮罩**：禁用 `inset: 0` 推导高度，改用显式视口尺寸：
     ```css
     position: fixed;
     top: 0; left: 0; right: auto; bottom: auto;
     width: 100vw; height: 100vh; height: 100dvh; min-height: 100dvh;
     ```
     内部容器高度上限同步使用 `max-height: 100dvh`（移动端全屏态亦用 `100vw` / `100dvh`）。
  2. **居中弹窗**：禁用 `top: 50%; left: 50%;`，改用 `top: 50vh; top: 50dvh; left: 50vw;`。
  3. **贴底悬浮球与 Toast**：禁用裸 `bottom: Xpx`，改用 `top: calc(100vh - <offset>); top: calc(100dvh - <offset>); bottom: auto;`（自适应高度元素可配 `transform: translateY(-100%)`）。
  4. **Shift-Left 离线防线**：`tools/tests/test-regex-and-security.mjs` 静态扫描 `01_ks_opening.js`、`02_ks_console.js`、`04_ks_phone.js` 中全部 `position: fixed` CSS 规则块，自动阻断任何回退至 `inset: 0`、裸 `bottom:` 或无 `vh`/`dvh` 的纵向百分比定位。

### 6.10 Stage 1.5 ~ Stage 2.5（`v0.2.1`）状态栏与便携终端体验及实机打磨

在不破坏零 `innerHTML`、零外部版权盗链与移动端 `dvh` 约束的前提下，框架已完成以下高频交互与 Stage 2.5 实机 QA 闭环：

| 模块 | 升级特性 | 关键工程约束 |
|---|---|---|
| **状态栏灯箱与全屏人像裁切（`02_ks_console.js`）** | 点击头像（`[data-field="avatarFrame"]`）、立绘舞台（`[data-field="portraitStage"]`）或缩放按钮（`[data-ks-status-action="open-lightbox"]`）唤起全屏灯箱 `#ks-lightbox-overlay`（`z-index: 99995`、`rgba(5,8,16,.96)` 不透明工作室暗幕 + `blur(14px)`），支持 `0.5x~3.0x` 缩放、前后切图、ESC 关闭；圆形/方形头像依据 `avatarCrop: 'fullbody'` 自动启用 `data-ks-crop="fullbody"` 人脸聚焦裁切（灯箱保持 `scale(1)` 全身完整） | 接入双域名立绘回退 + 内置 SVG 首字图兜底；当 `currentForm === displayName` 时省略重复括号；浮层严格 `100vw × 100dvh` 并在 `destroy()` 回收 |
| **横向角色轨、就地穿戴/标星与历史只读（`02_ks_console.js` + `status-bar-shell.html`）** | 角色关系轨强制单行横向滚动（`.ks-rail-item { flex: 0 0 auto; white-space: nowrap }`）；持有页签支持关键字检索（`data-ks-inv-search`）、分组过滤芯片、标星置顶与就地切换 `已装备` / `标星` 并持久化；历史旧楼层自动打标 `data-ks-readonly="true"` 显示「历史楼层只读」并禁用写入按钮；状态栏自动屏蔽未解锁形态与剧透代号、简洁呈现 `当前态度` 而不裸露 `变化原因：` 评分 rubrics | 高亮态绑定 `[aria-pressed="true"]` 与 `[data-ks-readonly="true"]`，免疫 ST `custom-` 类名前缀 |
| **跨界结缘与共享保底（`04_ks_phone.js`）** | 反向跨界动态生成双池（`originWorldId !== activeWorldId`），按 `pityGroup` 共享保底（支持单档切换 `sharedPityEnabled`）；支持心愿定轨（`wishTargetId` + `wishDirectRate` 0–100%）并实时展示不截断下一抽命中率（`computeNextPullOdds`）；抽卡结果卡升级 `84×108px` 暗玻璃展示窗 + 全宽主 CTA（`一键随行入队`）；重复/满池自动折算主货币写入 `持有.金钱` 与 `_收支账本`；调率面板「恢复默认」仅填表标脏不立即落盘，结算期间锁死控件；支持休眠开关与 4 种渐进出场模式 | 跨界角色本地 `金钱` 固定初始化为 `0` 且回填自带初始装备，初始 `心里话` 使用干净短句而非百科简介；严格遵守 `D-02`/`D-06`/`D-07`/`D-08`/`D-09` Zod 契约 |
| **650ms 长按转账、实时私信同步与会话记忆（`04_ks_phone.js`）** | 转账确认审查单强制连续按住 **650ms**（支持鼠标/触屏/键盘 + 余额快照防过期拦截，「撤回转账」幂等退款）；NPC 回复含 `[已确认收款]` 时自动结算托管款项入对方 `角色状态[id].金钱` 与 `_收支账本`；默认开启 `autoSyncToStory` 自动向 `待处理事件` 推送最新 `终端同步::*`（上限 6 条）；发信期间提供每会话发送锁、`[data-ks-typing-indicator="1"]`、`35s` 超时错误 Toast 与自动滚底；普通消息支持长按 500ms / 右键 / `⋯` 触发 **「记住这条」**，记忆管理抽屉以 `.ks-p-memory-dock`（`max-height: 40%`）停靠在聊天区上方不遮挡实时回复，删源消息级联删关联记忆 | 移动端 `#ks-phone-fab` 抬升至 `calc(100dvh - 196px)` 避开酒馆快捷栏；`.ks-p-toast` 顶部锚定 `top: 52px; bottom: auto` 防遮挡底栏 |
| **精细化主动来信（`04_ks_phone.js`）** | 在 `消息 → 来信设置` 与 `设置 → 主动来信` 双入口管理全局总开关 + 单档检查周期、触发概率、冷却回合、跳过未读、好感加权、支持**跨午夜区间**的免打扰时段与联系人白/黑名单；挂钩删改/Swipe/切聊事件自动清理指向失效楼层的过期主动消息并重算未读数 | 避免主动来信刷屏或残留幽灵未读红点 |
| **双桌面形态（`04_ks_phone.js`）** | 7 枚应用默认全部排布在主屏第 1 页（`defaultPage: 0`，均衡 `4 + 3` 布局），支持一键切换 `自由桌面（free）`（鼠标拖拽、触屏长按移位、键盘方向重排 + 一键重置默认布局）与 `风车桌面（windmill）`（围绕中心枢轴均匀辐射 7 枚 `>= 42×42px` 无重叠应用扇叶，适配 `1440×900` / `390×844` / `360×800` 且遵循 `prefers-reduced-motion`） | 桌面模式与自定义坐标持久化在 `localStorage` 与 `chatMetadata.ks_phone_state` |
| **4 模式独立 LLM 驱动（`04_ks_phone.js`）** | `设置 → AI 连接` 提供 `raw_main`（主接口直连 `generateRaw`）、`preset_main`（指定酒馆预设 `generate` + 自动拉取 `getPresetNames()` 下拉选单）、`custom_api`（自定义副 API，保留 HTTPS/localhost 校验与本地安全警告）与 `offline`（离线本地模式），自动兼容迁移旧版 `'host'` → `'raw_main'` | 绝不静默把副 API Key 写入酒馆服务端 `settings.json` |

---

## 七、模式六：新世界卡带标准接入指南（Step-by-Step）

本框架的核心目标是**“换世界不改核心代码”**。目前仓库已正式装载 **`silver-palace`**（《白银之城》）与 **`eminence-in-shadow`**（《想要成为影之实力者！》）两张官方卡带；接入第 3、第 4 张新世界卡带（例如 `arknights-endfield`、`mushoku-tensei` 或自创世界）只需按以下 5 步插拔：

### Step 1：编写世界卡带注册表模块（并登记媒体映射）

先将新世界的受控双域名立绘与场景链接登记至 `src/registry/media-urls.mjs`，再在 `src/registry/worlds/<world-id>.mjs` 新建卡带定义（可参考 `silver-palace.mjs` 或 `eminence-in-shadow.mjs`），导出统一配置对象：

```javascript
import { KS_MEDIA_URLS } from '../media-urls.mjs';

export const MY_WORLD = {
  id: 'my-world',                         // 全小写英文/连字符，与世界书 作品ID 一致
  name: '世界全称',
  shortName: '简称',
  version: '世界全称 / v1.0',
  terminalTitle: '世界专属通讯器名',        // 通讯终端顶栏自适应名称（缺省回退「通讯终端」）
  tagline: '一句话简介（展示在开局大厅世界卡片上）',
  themeColor: '#38bdf8',
  accentColor: '#f59e0b',
  sceneUrl: KS_MEDIA_URLS['my-world']?.scenes?.['scene-01.jpg'] || '',
  sceneUrls: KS_MEDIA_URLS['my-world']?.scenes || {},
  idPrefix: 'MYW',                        // 大写前缀，用于 MYW-C01 / MYW-CHAR-* 等稳定 ID
  defaultChapter: 1,
  maxChapters: 3,
  chapters: [
    {
      num: 1,
      id: 'MYW-C01',
      title: '第一章 章节名',
      wbId: 400,                          // 与该世界 world-entries.json 中章节 id 严格一致
      defaultLocation: { id: 'MYW-LOC-001', name: '地区-地标-场所' },
      summary: '本章开局简介',
    },
  ],
  defaultLocation: { id: 'MYW-LOC-001', name: '地区-地标-场所' },
  defaultTime: '0001-01-01 08:00',
  currency: {
    primaryName: '本地主货币名',            // 如 盎司 / 索尼
    primarySymbol: 'G',
    specialCurrencies: [
      { id: 'world_token', name: '本地特殊通货', defaultAmount: 0 },
      { id: 'cross_beacon', name: '跨界信标', defaultAmount: 10 },
    ],
  },
  protagonists: [ /* 开局可选原著主角/双子（支持 exclusiveTwinId）与热门 POV 预设；含 starterEquipment / starterBag 首回合初始装备 */ ],
  characters: [ /* 角色元数据：id, wbProId, wbLiteId(可为 null), portraitUrl, avatarCrop('headshot'|'fullbody'), forms, formPortraits, formUnlockChapters, publicCodename, publicIdentityTag, phoneGreeting, roleTags(仅世界内), buildTags(仅内部构建), presenceByChapter, deadFromChapter, defaultDisabled, faction, tier, protectedDesire, avatarBg, monogram */ ],
  maps: [ /* 标准地图资产槽位（见下方「世界注册表 maps: [] 契约」，无地图时保留空数组 []） */ ],
  forumBoards: [ /* 社区论坛版块与初始帖 */ ],
  bountyPools: [ /* 委托板任务池 */ ],
  crossWorldPool: {                       // 反向跨界结缘供源：游玩其他世界时自动注入反向池
    characters: [ /* { originWorldId: 'my-world', targetId, name, rarity: 'SSR'|'SR', portraitUrl, ... } */ ],
    curios: [ /* { originWorldId: 'my-world', id, name, rarity: 'SR'|'R', ... } */ ],
  },
  eventTables: {
    // 挂入 0007 导演与 02_ks_console.js 事件排队的单一事件表；默认留空保持 0007 闲时 0 Token
    // 里程碑条目标准结构：{ key, title, condition: { minAffection?, minTrust?, minDesire?, requirePresent? }, promptHint }
    roleEvents: {},
    milestones: [],
  },
};
```

随后在 `src/registry/index.mjs` 导入并加入 `WORLDS` 列表，即可自动汇入 `KS_REGISTRY`（含合并后的 `KS_MAPS` 与 `KS_CROSS_WORLD_SOURCES`）、开局大厅、控制台、通讯终端与反向跨界结缘池。

#### 世界注册表防剧透与 UI 卫生契约字段（Stage 2.5 / `v0.2.1` 必填规范）

为防止后期剧情剧透、死人提前在场、全裸百科式打招呼、作者行话混入 UI 以及全身立绘头像只截到胸腹，每张新世界卡带的 `protagonists[]` 与 `characters[]` 必须遵循以下注册表契约：

| 字段名 | 归属对象 | 类型与取值约定 | 运行时行为与防错意义 |
|---|---|---|---|
| `formUnlockChapters` | `characters[]` | `Record<string, number>`（如 `{ 厄什栗: 1, 灰姑娘: 3 }`） | 主线模式按 `世界.章节号` 过滤开局页、状态栏与通讯终端的 `可用形态`；自由模式自动全部解锁，根绝早期剧透后期马甲 |
| `publicCodename` / `publicIdentityTag` | `characters[]` | 无剧透公开字符串 | 主线前期在状态栏、开局同伴卡与通讯终端优先展示公开身份，屏蔽未揭露的里身份/反派/凶手真相 |
| `phoneGreeting` | `characters[]` | 短句第一人称入戏开场白 | 通讯录与私聊首次打开时仅消费 `phoneGreeting`（**绝不回退读取第三人称 `summary` 百科简介**）；未填则以空白干净会话开场 |
| `avatarCrop` | `characters[]` / `protagonists[]` / `crossWorldPool.characters[]` | `'headshot'` \| `'fullbody'` | 胸像图用 `'headshot'`；全身立绘抠图（如《影之实力者》`520×537` 立绘）设为 `'fullbody'`，通过 `getCharacterAvatarCrop()` 在头像容器启用 `data-ks-crop="fullbody"`（`object-position: center top; transform: scale(2.15); transform-origin: 50% 14%`），灯箱仍以 `scale(1)` 展示全身 |
| `deadFromChapter` / `presenceByChapter` | `characters[]` | `number` / `Record<number, boolean>` | 开局页与章节切换严格按章节过滤在场与退场角色（如序章已故角色 `deadFromChapter: 2` 仅在第 1 章出现、第 2 章起不写入 `角色状态`） |
| `starterEquipment` / `starterBag` | `protagonists[]` | Zod 兼容 `持有条目` 对象表 | 玩家选定原著主角或自定义角色锁 0 楼时自动灌入首回合 `持有.装备` 与 `持有.背包`，使第 1 回合持有页签与穿戴/标星开箱可用 |
| `buildTags` vs `roleTags` | `characters[]` | 字符串数组分离 | 内部构建/档案标注（如配对类型、内部版本备注）**只放 `buildTags`**；面向玩家的 `roleTags` 只保留纯世界内标签，并受 `tools/validate.mjs` Gate G 强制扫描 |

#### 世界注册表 `maps: []` 地图资产槽位契约（Stage 2+ 零重构直挂）

每个已注册世界对象必须声明 `maps` 数组（无地图时传 `[]`），并在 `src/registry/index.mjs` 汇总为 `KS_MAPS` 注入运行时快照。接入新作品资料库时，只需将 `work-libraries/<world>/assets/maps/` 下的自制/授权底图或拓扑台账填入 `maps` 数组（当前 `silver-palace` 已录入白银城十二街区拓扑图 `SP-MAP-001`，`eminence-in-shadow` 已录入米德加尔与东大陆核心拓扑图 `EIS-MAP-001`），**无需改动任何框架核心代码**：

```javascript
maps: [
  {
    id: 'MYW-MAP-001',                          // 本世界唯一非空字符串 ID
    name: '区域拓扑简图',                        // 非空显示名
    kind: 'topology',                           // 仅允许：'clean'（无标注底图）| 'labeled'（带地标图）| 'topology'（纯拓扑节点图）
    assetUrl: '',                               // 可选图片路径/安全 DataURL；禁止第三方盗链图床、javascript:/vbscript: 或本机绝对路径
    nodes: [
      { id: 'MYW-LOC-001', name: '起始枢纽', x: 30, y: 50, tags: ['枢纽', '安全区'] },
      { id: 'MYW-LOC-002', name: '前沿街区', x: 72, y: 48, tags: ['探索', '补给'] },
    ],
    edges: [
      { id: 'MYW-EDGE-001', from: 'MYW-LOC-001', to: 'MYW-LOC-002', label: '主干道', bidirectional: true },
    ],
    attribution: '地图来源与版权/自制声明（字符串，必填）',
  },
]
```

> **自动化门禁（`tools/validate.mjs` Gate A / D）**：校验所有已注册世界的 `maps` 为数组，检查 `id` 唯一性、`kind` 合法枚举、`assetUrl` 安全性（禁外链黑名单/脚本协议/本机隐私路径）、`nodes` 非空 `id`/`name`、`edges` 的 `from`/`to` 必须指向同一张地图已声明的合法节点 ID，以及 `attribution` 字段类型。

### Step 2：编写卡带世界书正文

按统一目录布局创建原生世界书 Markdown 文件（纯 LF 换行，0 行 EJS，严禁嵌入版权外链图片）：

```text
src/worldbook/worlds/<world-id>/
├── chapters/    # Route A <章节> 条目（constant: true，见模式一）
├── locations/   # <地点> 条目（含 首次可见 与 落笔约束，见模式二）
├── edges/       # <连线> 条目
├── rules/       # <规则> 条目
├── resources/   # <资源> 条目
└── characters/  # 世界书角色标准格式 v1 条目（见 docs/character-format-spec.md）
```

> **重要**：角色条目严格遵循 [character-format-spec.md](./character-format-spec.md)；支持**单详版独立工作（`detail || brief`）**与**无 YAML 装备块自然语言自动转装（双轨方案二）**，大幅降低角色建档成本。

### Step 3：编写卡带清单片段并运行 `tools/sync-worldbook-manifest.mjs`

为避免多人并行编辑单一巨型 `src/worldbook/manifest.json` 造成冲突，世界书条目元数据按片段维护：

| 片段文件路径 | 负责范围 | 推荐 ID 号段 |
|---|---|---|
| `src/worldbook/core/core-entries.json` | 16 条核心系统条目 | `0..15` |
| `src/worldbook/worlds/silver-palace/{world,char}-entries.json` | 《白银之城》设定与角色 | `200..219`（世界）/ `220..299`（角色） |
| `src/worldbook/worlds/eminence-in-shadow/{world,char}-entries.json` | 《想要成为影之实力者！》设定与角色 | `300..329`（世界）/ `330..399`（角色） |
| `src/worldbook/worlds/<new-world>/{world,char}-entries.json` | 新接入世界卡带 | 按 `400..499`、`500..599` 递增分配 |

1. 按统一注释规范登记 `comment`（每条保留完整 31 个 CCv3 `extensions` 键，`contentFile` 相对 `src/`）：
   - 章节：`[<world-id>][章节]<ID> <章节名>`（`constant: true`，仅默认开局世界首章设为 `enabled: true`，其余 `false`）
   - 设定：`[<world-id>][地点|连线|规则|资源]<ID> <显示名>`（`constant: false`）
   - 角色：`[<world-id>][角色-详|角色-略]<ID> <显示名>`（`constant: false`；配对角色默认开略关详，单详角色按需启用，前瞻角色设 `enabled: false`）
2. 核对所有关键词 `keys`：**严禁出现裸单字汉字主键（即使 `selective: true`）与裸 `<= 2` 字母 ASCII 主键**；短外文代号改用 `/\b...\b/` 词边界正则，单字汉字名改用无歧义多字称谓或复合词（Gate D 硬拦截）。
3. 运行确定性归并脚本生成 `src/worldbook/manifest.json`（校验 `id`/`contentFile` 全局唯一与 31 键完整性，且保证 `verify-roundtrip.mjs` 对 `src/` 保持只读）：
   ```powershell
   node tools/sync-worldbook-manifest.mjs
   ```

### Step 4：检查中性壳、Gate G 去行话与反向跨界池一致性

确认新卡带满足以下三项硬约束：
1. 全卡带文件（注册表、世界书、片段 JSON）**0 处开发代号/临时演示世界残留**、**0 隐私路径**、**0 未授权外链图床**、**纯 LF 换行**；
2. 全部玩家可见注册表字段与角色基础信息通过 **Gate G（`validatePlayerFacingRegistryCopy`）**，无作者/构建/RPG 数值行话与提前剧透；
3. `crossWorldPool` 中所有角色与奇物均正确填写 `originWorldId: '<world-id>'` 与 `avatarCrop`，以便反向跨界结缘池在游玩其他世界时自动收录、游玩本世界时自动排除。

### Step 5：运行离线归并、构建、校验、回环与自动化测试

在项目根目录执行：

```bash
# POSIX / Git Bash
node tools/sync-worldbook-manifest.mjs && npm run build && npm run validate && npm run verify && npm test
```

```powershell
# Windows PowerShell 5.1（严禁使用 &&）
node tools/sync-worldbook-manifest.mjs; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run validate; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run verify; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm test
```

**真实酒馆宿主烟测清单（离线通过后必做）**：
1. 导入 `dist/KinderSurprise-v0.2.1.png`（或当前版本产物）至 SillyTavern，确认随卡世界书 `KinderSurprise`、12 条局部正则（需用户手动放行）与 5 条酒馆助手脚本全部就位。
2. 确认开局大厅能分别选中《白银之城》/《想要成为影之实力者！》或新世界，切换主线/自由模式、4 种主角模式（含双子互斥）与「跨界结缘池（启用/休眠）」，锁 0 楼后状态栏 v3 正确水合、双域名立绘无破图、灯箱与就地穿戴/标星工作正常、角色装备按轨自动载入。
3. 触发 1 轮 AI 回复，检查浏览器控制台无未捕获错误、EJS 正常编译（未泄露 `<%` 源码）、`<JSONPatch>` 与事件回执结算正常更新状态栏、通讯终端 7 个 App（含反向跨界结缘 4 出场模式/双桌面/650ms 转账/4 模式连接）与世界书摘要均工作正常。

---

## 八、蓝本已知缺陷清零总表（`D-01`~`D-13` 与安全/性能加固）

下表记录蓝本 `XenobladeWorld v0.23.2 / v0.23.3` 逆向体检中实锤的全部结构缺陷，以及本框架如何在**架构设计层与自动化门禁层**将其逐项根除：

| 编号 / 类别 | 蓝本原始症状与根因 | `KinderSurprise` 架构级根除方案 | 自动化门禁 / 测试护栏 |
|---|---|---|---|
| **D-01** | `Console.getActiveWorldbookEntries()` 漏传世界书名，错调 `readWorldbookCached(false)` 导致恒返回 `[]`，小手机 AI 永远拿不到激活世界书摘要 | `02_ks_console.js` 强制先解析 `resolveActiveWorldbookName()`（默认 `KS_REGISTRY.meta.worldbookName` = `'KinderSurprise'`），作为首参传入 `readWorldbookCached(wbName, force)` | `test-console-ui.mjs` & `test-phone-apps.mjs` D-01 回归断言 |
| **D-02** | 小手机抽卡往 `角色状态[id].已知信息` 写入 Number 型 `wbProId`/`wbLiteId`，违反 Zod `z.record(z.string(), z.string())` | **双保险**：写入方（`01`/`04`）全部 `String(...)` 强转；`03_zod_schema.js` 同步为 `已知信息` 值增加防崩溃 `z.preprocess(String)` | `test-opening-and-zod.mjs` & `test-phone-apps.mjs` D-02 断言 |
| **D-03** | `Console.syncTransPromptInjection()` 并列写两个 `if`，同时调用 `injectPrompts` 与 `setExtensionPrompt`，导致跨章过渡提示重复注入 2 份 | `02_ks_console.js` 严格改为互斥分支 `if (api.inject) { ... } else if (api.setExtensionPrompt) { ... }` | `test-console-ui.mjs` 断言注入调用计数 `=== 1` |
| **D-04** | `Opening` 与 `Console` 各自实现不同版本的 `installMvuHostBridge()` 竞态抢装，且 Opening 老版每次写入无条件 `await saveChat()` 阻塞落盘 | 抽取单一真源 `src/scripts/shared/mvu-bridge.js` 构建期注入全脚本；幂等单例、默认非阻塞防抖落盘、显式 `flushChatSave()`、统一 `__ksFallback` 标记 | `test-opening-and-zod.mjs` 验证单例、非阻塞与显式 flush |
| **D-05** | `元数据.异域来客配置` 写入 `stat_data` 但未在 Zod Schema 声明，每次校验都被静默剥离 | 在 `03_zod_schema.js` 的 `元数据` 正式声明 `跨界嘉宾配置: z.record(z.string(), z.any()).prefault({})` | `test-opening-and-zod.mjs` 校验字段完整留存 |
| **D-06** | 小手机抽卡写入的 `角色状态[id].多形态支持` 与 `突破阶` 未进 Zod Schema，被校验静默删除 | 在 `03_zod_schema.js` 的 `角色状态Schema` 正式声明 `多形态支持`（布尔）与 `突破阶`（`0..10` 整型夹逼） | `test-opening-and-zod.mjs` & `test-phone-apps.mjs` |
| **D-07** | `当前形态` / `可用形态` 在 Opening/Console 写中文显示名、在 Phone 写英文 ID，依赖事后翻译擦屁股 | 全链路（Registry、Opening、Console、Phone、角色元信息 `多形态`）统一使用规范中文显示名 | `test-console-ui.mjs` & `test-phone-apps.mjs` 形态切换校验 |
| **D-08** | 小手机抽卡建档写入的 `当前态度` 缺失 5 段结构（缺 `边界：` 等），被 Zod `ATTITUDE_FORMAT_RE` 否决覆盖 | 全链路统一从 `KS_REGISTRY` 5 段标准模板生成 `当前态度`（`称呼：…；语气：…；行为：…；边界：…；变化原因：…`） | `test-opening-and-zod.mjs` & `test-phone-apps.mjs` 正则校验 |
| **D-09** | `持有.金钱` 兜底初值在 Phone 为 `0`、其余为 `1500`；开局保护开关缺失时误用 `Boolean(...)` 导致默认 `true` 被翻成 `false` | 统一引用 `KS_REGISTRY.meta.defaultMoney`（`1500`）；保护开关 `控制.特殊角色情欲保护` 全链路严格采用 `!== false` 判定 | `test-opening-and-zod.mjs` & `test-phone-apps.mjs` |
| **D-10** | `控制.自由模式 === true` 时，`finalizeState` 无条件把 `世界.模式` 覆回 `'自由模式'`，导致自由模式里切 `'性爱场景'` 失效 | `03_zod_schema.js` 的 `finalizeState` 仅在 `state.世界.模式 !== '性爱场景'` 时收口为 `'自由模式'` | `test-opening-and-zod.mjs` D-10 专项回归 |
| **D-11** | 角色同回合演完高潮/专属事件又离场时，待处理键被直接删掉导致 `_总高潮次数` 漏加、情欲不回落或 `已完成角色事件` 漏登记 | Stage 1.5（`v0.1.1`）在 `02_ks_console.js` 落地 `reconcileLiveHostStatDataInPlace` 完整事件对账闭环：生成前自动排队 + `VARIABLE_UPDATE_ENDED` 对比回合前快照 `prevStatData` 先行结算（即使同回合 `当前在场` 翻为 `false` 也不吞结算），并配套单调情欲防 AI 偷降护栏 | `test-console-ui.mjs` D-11 同回合离场结算、手动调低剪枝与单调情欲防偷降专项回归 |
| **D-12** | 硬编码角色高潮/专属事件表多处副本不对称（某女主缺幕与别名查空串） | 彻底删除硬编码 45.8 KB 事件巨表，改为按世界卡带注册的 `eventTables` / `ksEventRegistry` 单源挂接 | `validate.mjs` 离线 EJS 与注册表校验 |
| **D-13** | 10 条核心 EJS 各自复制粘贴 `_read` / `_visible` 兜底代码导致行为漂移 | 严禁在非 `0010_id10_公共函数.md` 条目中拷贝兜底实现，全部直接调用公共函数 | `validate.mjs` 静态扫描零兜底副本 |
| **安全：白名单篡改** | `Console.ensureCardRegexAllowed()` 静默改写 SillyTavern 全局 `character_allowed_regex` | **彻底删除该函数**；检测未渲染时仅展示可关闭的用户引导提示 | `validate.mjs` & `test-regex-and-security.mjs` 静态拦截 |
| **样式污染** | 正则 #3/#4 注入裸全局 `.loading-details` / `.thinking-description` / `.shimmer-effect` / `@keyframes shimmer`；Console 漏前缀选择器 | 所有正则 HTML 与脚本样式 100% 强制 `.ks-*` / `@keyframes ks-*` 前缀隔离 | `validate.mjs` CSS 前缀门禁 + `test-regex-and-security.mjs` |
| **正则截断与 ReDoS** | 开局壳正则在嵌套 `<div>` 时截断残留 `</div>`；复杂 lookahead 存在 ReDoS 隐患；未用的 CG/杀八股正则增加冗余 | `first_mes.html` 增加 `<!-- /ks-opening-shell -->` 闭合锚标；精简为 12 条线性时间安全正则，删除 CG 与杀八股正则 | `validate.mjs` & `test-regex-and-security.mjs` 5,000 字符对抗压测 `< 50ms` + 嵌套 `<div>` 测试 |
| **生命周期泄漏** | `Opening` 无 `destroy()` 清理；`Console` 漏移除 `phone-unread` 监听器且热重载不回收旧实例 | Opening、Console、Phone 三脚本统一实现 `destroy()`、启动前回收旧实例、`pagehide`/`unload` 全量清理（含 `ks:phone-unread`） | `test-opening-and-zod.mjs` / `test-console-ui.mjs` / `test-phone-apps.mjs` `destroy()` 实测 |
| **关键词误炸（AI-01）** | 15 条单字名角色档案 `secondary_keys` 为空；且实机证实即便带 `selective: true`，裸单字汉字（如 `努`）与 `<=2` 字母 ASCII（如 `Nu`）仍会因无词边界在日常句中高频误炸 | Gate D 升级为**彻底禁止裸单字汉字与裸 `<=2` 字母 ASCII 主键**（即使 `selective: true`）；统一改用无歧义多字称谓或词边界正则 `/\bNu\b/`，并在 `02_ks_console.js` 配套 `isSafeSpotlightKeyword()` | `validate.mjs` Gate D（`validateWorldbookEntryKeys`）+ `test-regex-and-security.mjs` |
| **无效元数据残留** | `公共函数` 在 `ext.pos = 0` 时带无效 `depth = 4`；Route B 死代码与幽灵 `_隐藏` 字段残留 | 归零 `extensions.depth: 0`；全面移除 Route B 死引擎与幽灵字段，状态栏壳单源化 | `validate.mjs` 结构与构建一致性门禁 |
| **Stage 2 / 2.5：中性壳、图床、跨池、防剧透与异步 MVU 防线** | 正式多世界卡易出现试验词/作者行话渗入 UI、无回退外链破图、反向抽卡串池、主线早期剧透马甲/已故角色、异步 `Mvu` 漏绑导致高潮回执未结算 | 全面落地 Gate G 中性壳与玩家面去行话防剧透扫描、`pic.91qubaobao.com` → `img.ghuaoi.cc.cd` → 主题首字三阶回退（含 `avatarCrop` 人脸裁切）、`originWorldId !== activeWorldId` 反向跨界池、`formUnlockChapters`/`deadFromChapter`/`publicCodename`/`phoneGreeting` 契约，以及 `subscribeMvuEventsWhenReady` + `preTurnStatSnapshot` + `settledMessageIds` 异步结算闭环 | `validate.mjs` Gate D / E / G / H + 全套 `tools/tests/` Stage 2.5 回归套件 |
