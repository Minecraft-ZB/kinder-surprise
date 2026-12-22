# 健达奇趣蛋（Kinder Surprise）`v0.1.1`

**Kinder Surprise** 是一个面向 **SillyTavern** 的多世界观可插拔 V3 工程角色卡框架（零第三方 npm 依赖，纯 Node.js ESM 构建与校验流水线）。

> **English Summary**: *Kinder Surprise* is a modular, multi-world pluggable SillyTavern Character Card V3 framework featuring a single authoritative world registry, native Worldbook Character Format v1 parsing, MVU + Zod 9-domain state schema, idle 0-token EJS directors, zero-`innerHTML` embedded UI (Opening Lobby, Status Bar, Plot/Worldbook Console, and 7-App Portable Terminal), and a zero-dependency Node.js >=22 build, validation, and test pipeline.

---

## 核心特性 / Highlights

- **多世界卡带解耦架构**：核心底座（MVU + Zod、EJS 导演引擎、状态栏、控制台、便携奇趣终端）与具体作品世界完全解耦，内置可整组卸载的验证世界 `demo-hub`（**奇趣试验场**），新增任意作品只需挂载一份世界卡带与世界书目录。
- **单一权威注册表（Single Registry）+ 构建期注入**：`src/registry/` 集中定义世界、章节、币种、主角预设、角色索引、世界地图槽位（`maps: []`，支持 `clean` / `labeled` / `topology`）、论坛板块、委托池与盲盒卡池，`tools/build.mjs` 在打包时自动编译注入脚本，彻底杜绝多文件手工复制漂移。
- **事件编排对账与回执结算闭环（D-11 根治）**：生成前自动入队高潮/角色里程碑事件，`VARIABLE_UPDATE_ENDED` 阶段基于回合前快照核销回执并完成结算（彻底消除同回合离场竞态 **D-11**，内置情欲值单调防误降护栏），所有条件导演空闲时仍保持 0 Token。
- **世界书角色标准格式 v1 原生解析**：支持 `元信息` 机读头、多行 `- ` 列表、二级嵌套人际关系、`阶段差异` 防剧透剥离、可选扩展属性映射、松弛配对（`detail || brief` 单详档可用、补齐略档自动开启详略切换），以及 **双轨初始装备解析**（结构化 `初始装备与背包:` YAML 优先，缺省自动从 `武器` / `工具` / `物品` 推演）。
- **可视化状态栏与 7 应用便携奇趣终端（Stage 1.5 完整版）**：
  - 状态栏支持头像/立绘 **Lightbox 大图鉴赏**、背包/装备 **原位搜索、筛选、穿戴切换与标星**，以及 **历史楼层只读保护**；
  - 奇趣终端支持 **定轨许愿 / 跨池共享保底 / 重复转化** 盲盒系统、**650ms 长按确认转账**、单条消息 **「记住这条」聊天记忆**、**细粒度主动消息触发规则**、**自由拖拽 + 风车双桌面**，以及 **4 模式独立 LLM 生成配置**。
- **低 Token 消耗与零 `innerHTML` 强安全门禁**：EJS 公共函数单一真源 + 4 个空闲 0-Token 条件导演 + 3 级变量压缩投影 + 英文 `<JSONPatch>` 精简更新协议；前端 UI 100% 使用 `createElement` / `textContent` 构建，局部 CSS 严格使用 `.ks-*` 前缀与移动端 `dvh` 视口定位，不篡改宿主 `character_allowed_regex`，全量 12 条局部正则均通过线性时间 ReDoS 防护审计。

---

## 整体架构 / Architecture

```mermaid
flowchart LR
  subgraph SRC["源码层 (src/)"]
    REG["单一注册表<br/>src/registry/"]
    CARD["卡壳与封面<br/>src/card/"]
    WB["世界书 (核心 + 世界卡带)<br/>src/worldbook/"]
    UI["12 条正则 & 状态栏模板<br/>src/regex/ · src/ui/"]
    SCR["5 条 Tavern Helper 脚本<br/>src/scripts/ + shared/"]
  end

  subgraph PIPE["零依赖构建与门禁 (tools/)"]
    COV["generate-cover.mjs<br/>无版权 24-bit PNG"]
    BLD["build.mjs<br/>构建期单源注入 & PNG 打包"]
    VAL["validate.mjs<br/>结构/安全/EJS/格式/ReDoS 门禁"]
    VER["verify-roundtrip.mjs<br/>CRC32 + 双构建一致性校验"]
    TST["run-tests.mjs<br/>5 组离线自动化单测"]
  end

  subgraph OUT["原子产物 (dist/)"]
    JSON["KinderSurprise-v0.1.1.json"]
    PNG["KinderSurprise-v0.1.1.png<br/>(chara + ccv3 双区块)"]
  end

  COV --> CARD
  REG --> BLD
  CARD --> BLD
  WB --> BLD
  UI --> BLD
  SCR --> BLD
  BLD --> JSON
  BLD --> PNG
  BLD --> VAL
  BLD --> VER
  BLD --> TST
```

---

## 快速开始 / Quick Start

环境要求：**Node.js >= 22**（零第三方依赖，克隆即用）。

```bash
# 重新生成无版权占位封面 src/card/cover.png（600x800 24-bit RGB）
npm run cover

# 组装并原子输出 dist/KinderSurprise-v0.1.1.json 与 .png
npm run build

# 运行静态安全、CSS 前缀、角色格式 v1、离线 EJS 与 ReDoS 全量门禁
npm run validate

# 运行 PNG CRC32、chara/ccv3 无损往返与双构建确定性校验
npm run verify

# 运行 5 组离线单元测试（角色解析 / 开局与 Zod / 控制台 / 小手机 / 正则安全）
npm test

# 一键串联执行 build -> validate -> verify -> test
npm run check
```

将构建生成的 `dist/KinderSurprise-v0.1.1.png` 直接拖入 SillyTavern 即可导入。导入后请确认已安装并启用 **Tavern Helper（JS-Slash-Runner）** 与 **ST-Prompt-Template**，并在 SillyTavern 正则扩展中手动允许本角色局部正则。

---

## 目录结构 / Repository Layout

```text
.
├── AGENTS.md                        # 项目协作规则与工程红线
├── NEXT.md                          # 唯一阶段进度与交接账本
├── package.json                     # 零依赖 Node.js >=22 ESM 命令入口
├── .gitattributes                   # 统一 LF 文本与 PNG 二进制规则
├── .gitignore                       # 忽略 dist/、本地快照与敏感配置
├── docs/                            # 长期架构蓝图与角色格式规范
│   ├── framework-patterns-blueprint.md
│   └── character-format-spec.md
├── src/
│   ├── card/                        # CCv3 元数据、简介、开场白与无版权封面
│   │   ├── card.json
│   │   ├── description.md
│   │   ├── first_mes.html
│   │   └── cover.png
│   ├── registry/                    # 单一权威世界注册表
│   │   ├── index.mjs
│   │   └── worlds/
│   │       └── demo-hub.mjs         # 可整组卸载的示例世界「奇趣试验场」
│   ├── worldbook/                   # 模块化世界书与清单
│   │   ├── manifest.json            # 24 条目（16 核心 + 8 示例世界）
│   │   ├── core/                    # variables/ · plot/ · interaction/
│   │   └── worlds/demo-hub/         # chapters/ · locations/ · edges/ · rules/ · resources/ · characters/
│   ├── regex/
│   │   └── manifest.json            # 12 条 ReDoS 安全角色局部正则
│   ├── ui/
│   │   ├── README.md                # UI 模板与 data-field 契约索引
│   │   ├── templates/status-bar-shell.html
│   │   └── regex/                   # 变量更新美化、私语/预兆、委托勋带、快捷选项
│   └── scripts/
│       ├── manifest.json            # 5 条 Tavern Helper 脚本清单
│       ├── 00_mvu_loader.js         # 单源 MagVarUpdate 加载器（铁律）
│       ├── 01_ks_opening.js         # 开局大厅与捏人建档
│       ├── 02_ks_console.js         # 状态栏水合（含 Lightbox/原位装备标星）、事件回执闭环、控制台与快捷选项
│       ├── 03_zod_schema.js         # 9 域 Zod 状态 Schema 与后处理
│       ├── 04_ks_phone.js           # 7 应用便携奇趣终端（定轨盲盒/650ms转账/聊天记忆/主动规则/双桌面/4模式LLM）
│       └── shared/
│           ├── mvu-bridge.js        # 统一非阻塞 MVU 宿主桥
│           └── character-parser.js  # 世界书角色标准格式 v1 解析器
└── tools/
    ├── generate-cover.mjs           # 纯内置 zlib 无版权封面生成器
    ├── png-codec.mjs                # PNG chunk / CRC32 / chara+ccv3 编解码
    ├── build.mjs                    # 构建期单源注入与原子化打包
    ├── validate.mjs                 # 离线架构/安全/EJS/格式/ReDoS 校验门禁
    ├── verify-roundtrip.mjs         # 无损往返与确定性双构建校验
    ├── run-tests.mjs                # 自动化测试总入口
    └── tests/                       # 5 组模块单测与无头 DOM Mock
```

---

## 如何挂载新世界卡带 / Plugging In a New World

1. **创建世界注册模块**：在 `src/registry/worlds/<world-id>.mjs` 导出世界定义对象（包含 `id`、名称、章节列表、默认地点/时间、多币种、主角预设、角色列表、世界地图槽位 `maps: []`、论坛板块、委托池、盲盒池与可选事件钩子）。
2. **注册到单一真源**：在 `src/registry/index.mjs` 中导入并挂载该世界模块（如需卸载示例世界，只需移除 `demo-hub` 注册与对应世界书条目）。
3. **编写世界书卡带**：在 `src/worldbook/worlds/<world-id>/` 下按统一模板存放章节（`<章节>`）、地点（`<地点>`）、连线（`<连线>`）、规则（`<规则>`）、资源（`<资源>`）以及符合 **角色标准格式 v1** 的角色档案（`<角色档案_详>` / `<角色档案_略>`），并将条目登记到 `src/worldbook/manifest.json`（注意：单字主关键词必须配置 `selective: true` 与非空 `secondary_keys`）。
4. **构建并验证**：运行 `npm run check`，确认打包、门禁、往返校验与 5 组单测全部通过。

详细字段与模板规范请参阅下方文档索引。

---

## 文档索引 / Documentation Index

- [框架设计模式与工程蓝图（`docs/framework-patterns-blueprint.md`）](docs/framework-patterns-blueprint.md) — 6 大高效率架构模式、空闲 0-Token EJS 导演、MVU 省 Token 三支柱、新世界卡带挂载指南与历史缺陷根治清单。
- [世界书角色标准格式 v1 规范（`docs/character-format-spec.md`）](docs/character-format-spec.md) — `元信息` 机读头、详/略档完整字段说明、字段到 MVU/UI 映射、`阶段差异` 隔离规则、双轨初始装备规则与可直接复制的完整样例。
- [项目进度与交接账本（`NEXT.md`）](NEXT.md) — 当前阶段状态与后续里程碑。

---

## 鸣谢与版权声明 / Credits & Acknowledgments

- **社区公开角色格式模板（`角色格式.txt`）**：本项目「世界书角色标准格式 v1」的主体结构与字段设计参考并致敬社区公开分享的角色卡通用人物模板 `角色格式.txt`。原公开模板未附带作者署名，本仓库特此保留署名位；若原作者希望补充署名或主页链接，欢迎提交 Issue 或 PR。
- **开源生态致谢**：感谢 [SillyTavern](https://github.com/SillyTavern/SillyTavern)、Tavern Helper（JS-Slash-Runner）、ST-Prompt-Template 与 MagVarUpdate（MVU）等社区开源项目提供的运行时基础能力。
- **零第三方资产声明**：本仓库**不包含任何第三方角色卡文件、版权立绘、版权文本或外部商业素材**。所有源码、模板、示例世界「奇趣试验场（`demo-hub`）」及占位封面图 `src/card/cover.png`（由 `tools/generate-cover.mjs` 纯代码实时绘制）均为原创且无版权风险。
