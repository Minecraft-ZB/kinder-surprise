# Kinder Surprise（`v0.4.5`）

**本版更新**　四个世界的 39 名角色换用 85 对精修竖横立绘。希露菲叶特幼年形态新增专属竖图和横图，头像不变。已导入云端轻卡的玩家无需重新导入。离线卡要使用这批新图，请导入本版离线卡。

**Kinder Surprise**（仓库名 `kinder-surprise`）是一个面向 **SillyTavern** 的多世界观可插拔 V3 工程角色卡框架与实装合集（零第三方 npm 依赖，纯 Node.js ESM 构建、同步、发布与校验流水线）。当前 **`v0.4.5`** 稳守 **`< 1 MB` 云端轻卡架构**（默认云端 PNG **`0.908 MiB` / `952,072 B`**，相对 `v0.3.10` 累计爆减 **`-95.13%`**，同步提供 **`15.68 MiB`** 纯离线完整备份卡），并完成 **P0 云端世界书 `legacy` 假印章锁死根治与无感全自动双热追平、老存档 MVU 三方衣着热迁移（保留剧情换装与 `✎` 局部微调）、四世界自由度总纲（不锁出身 × 三轨边缘化）、《无职转生》全 7 章活舞台重构 + 鲁迪 LN/Web 双口径底色 + 第 4 章全女主直通与艾莉丝「原著前情洁净」开关，以及 `cloud-loader` 边角防降级与缪/努防剧透净词全面收口**；卡内仅嵌 **`17` 条核心世界书**（`16` 核心 + `uid=16` 禁用 0-Token 印章）与 4 个极简云端 Loader（`43,858 B < 44,000 B`），按激活世界通过 **`HOST.__KS_CLOUD_WB__`** 动态挂载单世界书分片（`16 + 65 + 91 + 114 + 108 = 394` 条 JSR 4.13.0 无损编码、**严格保留玩家自定义条目与手改冲突保护**），由 **`ks.ghuaoi.cc.cd` + jsDelivr 5 源回退 CDN 与 IndexedDB `v2` 离线缓存** 分发；全卡内置 **4 部完整作品世界卡带** —— **《白银之城》（`silver-palace`，`29` 人）**、**《想要成为影之实力者！》（`eminence-in-shadow`，`39` 人）**、**《明日方舟：终末地》（`arknights-endfield`，`44` 人含 `36/36` 全实装干员 + 华法琳）** 与 **《无职转生》（`mushoku-tensei`，`37` 人）**（共 **`149` 角色、`394` 条世界书、`1,292` 双域视觉媒资 `0` 孤儿、`468` 条多立绘变体〔`82` 人〕、`5` 张拓扑图**）。上一版 `v0.4.4` 在用户原样配置下经 **常驻多蜂 6 路对抗式专项验收团** R2 全票签字（均分 **`9.67 / 10.00`**）+ 独立 `@verifier` `100% PASS`（`11/11` 套件 **`170/170`** 离线单测全绿）。

> **English Summary**: *Kinder Surprise* (`v0.4.5`) maintains its **`< 1 MB` Cloud Character Card (`0.908 MiB` / `952,072 B` PNG, `286.3 KiB` JSON — `-95.13%` vs `v0.3.10`)** alongside a self-contained **`15.68 MiB` Offline Backup PNG** (`394` full entries), while delivering **P0 elimination of unverified `legacy` worldbook stamp lock-in + seamless auto self-healing script/worldbook sync with user-edit conflict protection (amber `[世界书 ●]` badge & banner) and deduplicated 3-way MVU outfit migration for existing saves**, a **4-world Sandbox Freedom Charter (unchained player origins × 3-track mainline/fringe/cross-world progression)**, a **full 7-chapter *Mushoku Tensei* living-stage overhaul (Rudeus LN/Web dual-canon baseline, Ch4 open access to all heroines, Ch6–7 survived-Paul exemptions, and optional Ch4 Eris "Clean Prequel" toggle)**, and hardened **`cloud-loader` anti-downgrade edge guards + Mu/Nu public-cover spoiler-free copy**. The cloud card embeds only **17 core worldbook entries** (`16` core + `uid=16` disabled 0-token stamp) and 4 lightweight Cache-First Loaders (`43,858 B < 44,000 B`), dynamically mounting the active world's lossless JSR 4.13.0 worldbook shard via **`HOST.__KS_CLOUD_WB__`** backed by **5-origin `ks.ghuaoi.cc.cd` + jsDelivr fallback and IndexedDB `v2` offline cache**. Shipping **four full world cartridges** — **Silver Palace** (`silver-palace`, 29 chars), **The Eminence in Shadow** (`eminence-in-shadow`, 39 chars), **Arknights: Endfield** (`arknights-endfield`, 44 chars including 36/36 playable operators + Warfarin), and **Mushoku Tensei** (`mushoku-tensei`, 37 chars) — comprising **149 characters, 394 worldbook entries, 1,292 zero-orphan dual-domain visual assets (692 vertical + 586 wide + 14 scenes, 3,261 links), 468 portrait variants across 82 characters**, and 5 topology maps, it includes idempotent 3-end 3D outfit calibration (`107` female chars / `15` multi-form `31` forms), Option A `2×2` Status Bar + pure-DOM `✎` Outfit Micro-Edit (`衣着覆写`), opaque `#0b1120` flush sticky role rail, `19/19` multi-form Wait-for-Decode portrait crossfade, `275/275` Gate G director-paren & linear-time ReDoS guard, Global Safe Mode (Boss Key), `‹ 1/N ›` variant carousel + grouped selector, one-click 6-pair mask toggle for Female Endministrator, Plan-A scene auto-matching, lazy-loaded Lightbox filmstrip, hardened MVU real-time sync (`mvu-bridge.js` v1.2.1), Plan-B pure-ruler `Standard Credits (◈)` BigInt economy, `-34.9%` leaner core worldbook EJS prompt, single-page `4+4` + iOS-style Dock Portable Terminal, 4-world Reverse Cross-World Gacha (`跨界结缘`), zero-`innerHTML` UI, and a zero-dependency Node.js >=22 dual-mode build, publish, validation (`8/8 High=0`), and **11-suite / 170-test** pipeline. The previous release (`v0.4.4`) was verified by a 6-lane adversarial QA swarm (`9.67/10` avg).

---

## 核心特性 / Highlights

- **四部官方正式世界卡带（方案 1 全员补齐，共 `149` 角色 / `394` 条世界书 / `1,292` 双域媒资 `0` 孤儿 / `468` 多立绘变体 / `5` 张拓扑图）**：
  - **《白银之城》（`silver-palace` · `29` 角色）**：默认开局直达第一章 `SP-C02`（保留序章 `SP-C01` 可选），全员 `29/29` 落地 `firstVisibleChapter` 章节时间线强隔离（`SP-C01` 序章飞艇严格仅 5 人 / `SP-C02` 22 人 / 第 3 章 2 人），内置 14 项客观事实勘误、19 位女性角色（含雾宁与 `古科` 女性纠偏）3D 实机衣着校准、v3.1 六幕双轨剧情有向图、双子真实基线与全员动态关系重力转移、厄什栗↔灰姑娘多形态中途解封与 2K 双端多变体立绘（及可选 1.1 前瞻角色开关），通讯终端自适应为「白银讯机」、主货币「盎司」；
  - **《想要成为影之实力者！》（`eminence-in-shadow` · `39` 角色）**：覆盖轻小说主线与暗影庭园/王都全员群像，原生支持 `same_body` 表里马甲形态切换（含西野茜/712、萝丝/666 等 2K 双端多变体精绘与三层信息差隔离），通讯终端自适应为「四越讯网」、主货币「索尼」；
  - **《明日方舟：终末地》（`arknights-endfield` · `44` 角色）**：5 章 / `44` 角色（含 **`36/36` 全实装干员 + 华法琳**） / 2 张拓扑图，配备 2K 双端多变体高清精绘、**女管理员 6 对面具一键互切** 与 `splash` 面部聚焦，支持双性别管理员互斥与平滑交棒，通讯终端自适应为「帝江通讯终端」；
  - **《无职转生》（`mushoku-tensei` · `37` 角色）**：全 7 章深度活舞台重构 / `37` 角色 / 1 张拓扑图，主钱包采用整数「阿斯拉铜币」+ 完整十进制币种体系，校准鲁迪 LN/Web 双口径底色并落地四世界自由度总纲（不锁自设穿越者学籍身份）、第 4 章全女主直通与可选 **`原著前情洁净（无职·艾莉丝）`** 开关、旗标 3 贝卡利特生还保罗在 Ch6–7 三端豁免离场，配备鲁迪/希露菲/七星等全员多阶段 2K 双端变体立绘与 Ch4 菲兹伪装期防剧透单态锁定，通讯终端自适应为「魔导通讯水晶」。
- **四世界自由度总纲（不锁出身 × 三轨边缘化）**：核心 `0003`/`0004`/`0012` 与四部世界章节/规则全面解绑自建穿越者与原创主角的身份枷锁（不再强塞学籍或阵营），原生支持「主线深耕 / 边缘游历 / 跨界改命」三轨沙盒推进，非激活世界动态 EJS 保持 `0` 字符闲置开销。
- **方案 A `< 1 MB` 云端轻卡架构、无感世界书自愈热追平与防降级守卫（`0.908 MiB` 云端轻卡 `-95.13%` / `15.68 MiB` 离线完整备份卡）**：
  - **17 条精简内核 + 云端单世界书无感自愈追平（`HOST.__KS_CLOUD_WB__`）**：云端轻卡仅内嵌 `16` 条核心 + `uid=16` 禁用 0-Token 印章，按激活世界动态拉取无损 JSR 4.13.0 世界书分片（`16 + 65 + 91 + 114 + 108 = 394` 条 `0` 差异）；**根治 `legacy` 假印章锁死并支持无感全自动脚本 + 世界书双热追平与老存档 MVU 三方衣着热迁移**（完整保留玩家自建词条、剧情换装与 `✎` 局部覆写；若检测到官方词条手改冲突则安全跳过静默覆写并点亮顶栏 `[世界书 ●]` 琥珀圆点与控制台冲突横幅），后续新增第 5 部及以上世界仍恒定保持 `< 1 MB`；
  - **注册表去重水合 + 5 源回退 CDN、全路径语义版本防降级与 IndexedDB `v2` 离线缓存**：`src/scripts/shared/registry-hydrator.js` 压缩 `KS_REGISTRY` `-74.77%`；4 个云端 Loader 合计 `43,858 B < 44,000 B`（`0` `eval`/`new Function`），内置 **`lo(v)` 全路径语义版本防降级守卫**（空/缺失版本拒降级、`getManifest()` 过期回退缓存、多模块热启 `S.v` 单调递增，同时保留同版本新哈希热更），由 `https://ks.ghuaoi.cc.cd`（主清单源 `_worker.js` v2）+ `fastly`/`gcore`/`cdn` jsDelivr `@cloud-dist` 5 源回退分发并落入 IndexedDB `v2` 离线缓存，支持 `--mode=cloud / offline / both` 双模式打包与 `npm run publish:cloud` 一键发布；常驻核心世界书 EJS 净渲染直省 **`6,975` 字/回合（`-34.9%`）**。
- **开局捏人三件套 + 方案 B 纯标尺跨世界经济（`◈`）与同屏 1 秒心算体系**：
  - 开局大厅默认采用「原创主角与原著主角共存」（全端统一口径 `'存在且不顶替'`），默认折叠自检墙与空预设库令首屏直出世界选择，支持 **390/360 窄屏双行零裁字顶栏**、**跨聊天预设零重名拦截与暖琥珀警示覆盖确认**、原创主角直接上传/外链立绘（按 `chatId::worldId::playerName` 作用域隔离，互通总览立绘与全屏灯箱）、精选+自定义初始装备手风琴、按世界预案+自定义初始资产手风琴，以及 **方案 B 纯标尺经济配置**（主/副币旁附实时 `◈` 估值参考 + 独立紫色「初始抽卡券（跨界信标）」配置卡，不再暴露多余的零余额标准信用点框）；
  - `src/scripts/shared/economy-helper.js` 基于 `BigInt` 微单位（最多 4 位精确小数去尾零，`1 ◈ ≈ 1 元` 纯估值标尺，`1 枚跨界信标 = 1,000 ◈` 严格独立于现金与总身家）支撑四世界本币标尺、GCD 精确整币换汇（不复活信用点、带 `BigInt` 极大数与 10 亿上限防溢出守卫）、`[+1 / +3 / +10 枚]` 按枚直购跨界信标与旧存档留存信用点一键折现，并配套 4 部世界 6 档防通胀物价锚点表。
- **四世界动态反向跨界结缘（Reverse Cross-World Gacha）**：`跨界结缘` 严格遵循 **`originWorldId !== activeWorldId`** 反向过滤规则（任一世界均自动收录其余 3 部异界并在卡池主页直显收录异界清单，0 本世界泄露）；支持「跨界角色 UP 池 / 跨界奇物综合池」、跨池共享保底、心愿定轨与实时直达率、纯原著休眠开关、满池/重复折算，以及 4 种渐进式跨界登场模式（发初联私信 / 埋旅途伏笔 / 据点待命 / 一键随行入队；跨界角色自带原世界初始装备，本地货币从 `0` 起步）。
- **2K 双端多立绘变体宇宙（`1,292` 媒 `0` 孤儿 / `468` 变体）+ 全局安全模式（老板键）与双域名容灾**：`src/registry/media-urls.mjs` + `src/scripts/shared/media-helper.js` 将小头像（`avatarUrl`/`formAvatars`）、横/竖双端 2K 高清立绘与 **`468` 条多立绘变体（覆盖 `82` 人）**全端解耦，全库合并总计 **`1,292` 双域媒资（`692` 竖 + `586` 横 + `14` 场景，`0` 孤儿，`149` 角色 / `3,261` 链，含 `v0.3.10` 26 张四世界手部精修热更新）**；实现主域名 `pic.91qubaobao.com` -> 备域名 `img.ghuaoi.cc.cd` -> 主题单字徽章的三级无损容灾；原生支持 **全局安全模式（老板键）**、**`‹ 1/N ›` 快捷轮播 + 分组选单**、**女管理员 6 对面具一键互切**、**方案 A 场景自动匹配**，桌面按 `cinema-wide`（`76% 16%` 黄金构图）呈现横版 CG、手机按 `mobile-hero` 呈现 `192px` 顶部纯净竖版立绘视窗，并配备 **底部懒加载胶片条全屏灯箱**（通讯终端统一委托调用）。
- **世界书角色标准格式 v1、`107` 女角色 3D 衣着三端原子校准、`275/275` 纯净门禁与分片清单同步**：支持 `元信息` 机读头、多行 `- ` 列表、二级嵌套人际关系、`阶段差异` 防剧透剥离、可选扩展属性映射、松弛配对（`detail || brief`）与双轨初始装备推演；通过幂等工具 `tools/apply-outfit-calibration.mjs`（`--check` `0` 漂移）将四世界 **`107/107` 女性角色与 `15/15` 多形态（`31` 套 `formAppearanceOverrides`）** 3D 实机衣着原子同步至 `_详.md`、`94` 份 `_略.md`（含 4 份 `B1-06` 公开伪装卡）及 `4` 份世界注册表；全量 `275/275` 角色条目（`149` 角色）通过 Gate G **零 AI 导演/剧透括号、零 `。；` 病句、零括号失衡** 与 `10,000` 未闭合括号线性时间 ReDoS 防护（`< 3ms`）；通过 `tools/sync-worldbook-manifest.mjs` 将核心条目与各世界分片清单确定性合并为 `src/worldbook/manifest.json`。
- **事件回执闭环、并发与跨聊隔离、完整双端交互与零 `innerHTML` 安全门禁**：
  - 生成前事件入队 + `VARIABLE_UPDATE_ENDED` 实时无吞刷新与回执核销（彻底根治同回合离场竞态 **D-11**、情欲单调防误降、手动「重新处理变量」回滚锁死与 `GENERATION_ENDED` 抢跑覆写），配合宿主级串行 MVU 写入队列（`mvu-bridge.js` v1.2.1 `fromOverride` 保活 + `30s` TTL）、引用计数跨卡卸载清理与 `chatEpoch` 跨聊防串档；`0005`~`0008` 条件导演空闲保持 0 Token；
  - 状态栏支持 **Option A `2×2` 衣着排版 + `✎` 局部微调与 Zod `衣着覆写`**（`.ks-status-outfit-grid` 消除重复「服装」框、空栏自动隐藏、奇数列 `.ks-status-detail--span2` 跨满两列；纯 DOM 微调弹窗落盘 `/角色状态/<charId>/衣着覆写` 支持 `[恢复原档默认]` / `[已微调]` 与 `[✎]` 右上角锁定，旧楼层原地热升级零僵尸监听）、**纯色 `#0b1120` 零透字吸顶角色轨**（`1440`/`390`/`360` 三端滚动 `0px` 顶缘渗字 + `+12px` 避让快捷栏）、**`19/19` 多形态 `formAppearances` + Wait-for-Decode 立绘跨层淡入同步**（切形与微调实时联动状态栏、MVU `外观与衣着` 及手机通讯录 `entry.outfit`）、**多楼层按实例隔离与零弹回稳态切角**、**双端自适应高清赏图舞台**（`vw`/`rootW` 双断点拆分 `720`/`480`：桌面 `cinema-wide` 横版 CG 以 `76% 16%` 黄金锚点零切脸呈现并配响应式锁底 `min(440px, calc(100dvh - 390px))` 稳保 `1280×800`/`1440×900` 底栏 4 Tab 不出屏，手机 `390×844` `mobile-hero` 顶部 `192px` 纯净竖版视窗 + 锁底 4 Tab，辅以【布局 A】柔边兼容、无裁切纯赏图与 **横/竖双图同窗切换防注入全屏 Lightbox**）、**同局中途实时形态解封与防剧透强锁**、**全角色统一好感/信任/情欲值就地微调（`v0.3.5` 已按方案 2 全面移除情欲保护锁并静默兼容旧档）**、**方案 B 同口径算账与纯 UI 剧透遮罩加固**、**世界观自适应专属资产页面与周期被动收入自动结算（含叙事时间→ISO 自动锚定与防重幂等）**、背包/装备 **原位搜索/筛选/穿戴/标星与真机流式实证的原子「赠予角色」闭环**（扣己/加彼/入 `[赠礼]` 账单/推送主线同步并自动核销回执）及 **历史楼层只读保护**；
  - 便携通讯终端采用 **单页 `4+4` 精简桌面 + 底部苹果式 Dock**（消除桌面与底栏重复图标重影，支持应用自由排序、**本地离线自定义壁纸选择** 与旧存档无损热迁移），内置独立 **方案 B 纯标尺「钱包与账单」** 应用（本世界钱袋零噪音隐藏 0 余额副币 + 独立紫色抽卡券栏与 **`[+1 / +3 / +10 枚]` 按枚直购跨界信标** + `💱 货币兑换` 双向互换/留零详报/360 首屏不裁切 + 旧存档留存信用点一键折现 + 专属资产 / 60 条 6 分类筛选账单 / 6 档物价与快捷送礼），并具备默认「当前世界」且前章隐藏身份脱敏的通讯录（**同步升级 Layout A 柔边完整立绘 + `[⤢ 大图]` 灯箱与中途解封切换**）、透明无矛盾的跨界结缘保底说明、窄屏右侧贴边 `38×38` 零遮挡悬浮球、**650ms 长按确认转账**、单条消息 **「记住这条」聊天记忆**、**细粒度主动来信规则（含跨午夜免打扰与跨世界/未出生/被顶替角色防剧透过滤）** 与 **4 模式独立 LLM 配置**；
  - 前端 UI 100% 使用 `createElement` / `textContent` 构建，局部 CSS 严格使用 `.ks-*` / `.custom-ks-*` 双写免疫前缀与移动端 `dvh` 视口定位，不篡改宿主 `character_allowed_regex`，全量 12 条局部正则均通过线性时间 ReDoS 防护审计。

---

## 整体架构 / Architecture

```mermaid
flowchart LR
  subgraph SRC["源码层 (src/)"]
    REG["单一注册表 & 双域媒体索引<br/>src/registry/"]
    CARD["卡壳与无版权封面<br/>src/card/"]
    WB["世界书分片 (core + 4 世界 · 共 394 条)<br/>src/worldbook/"]
    UI["12 条正则 & 状态栏模板<br/>src/regex/ · src/ui/"]
    SCR["5 条 Tavern Helper 脚本 & shared/<br/>src/scripts/"]
  end

  subgraph PIPE["零依赖双模式构建与门禁 (tools/)"]
    COV["generate-cover.mjs<br/>无版权 24-bit PNG"]
    SYN["sync-worldbook-manifest.mjs<br/>世界书分片合并"]
    BLD["build.mjs (--mode=cloud/offline/both)<br/>注册表压缩 / 世界书分片 & 双模式打包"]
    PUB["publish-cloud.mjs<br/>发布 dist/cloud/ (17 文件) 至 cloud-dist"]
    VAL["validate.mjs<br/>8 道静态/安全/EJS/云书/媒资门禁"]
    VER["verify-roundtrip.mjs<br/>双模式 CRC32 + 双构建一致性"]
    TST["run-tests.mjs<br/>11 组 170 项离线自动化单测"]
  end

  subgraph OUT["双模式原子产物 (dist/)"]
    JSON["KinderSurprise-v0.4.5.png (0.908 MiB)<br/>云端轻卡 (17核心) + dist/cloud/ (17 文件)"]
    PNG["KinderSurprise-v0.4.5-offline.png (15.68 MiB)<br/>离线完整备份卡 (394 条全量 · chara+ccv3)"]
  end

  COV --> CARD
  SYN --> WB
  REG --> BLD
  CARD --> BLD
  WB --> BLD
  UI --> BLD
  SCR --> BLD
  BLD --> JSON
  BLD --> PNG
  BLD --> PUB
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

# 合并核心与各世界分片清单生成 src/worldbook/manifest.json
npm run sync-wb

# 组装 `< 1 MB` 云端轻卡（默认，0.908 MiB，17 核心条目）与 dist/cloud/（17 文件 / 14 资产）
npm run build
# 或显式指定构建模式：cloud（< 1 MB）/ offline（15.68 MiB 394 条离线完整卡）/ both（双模式全出）
npm run build:cloud
npm run build:offline
npm run build:both

# 将 dist/cloud/（17 文件，含 5 份世界书分片）发布至 origin/cloud-dist 供 5 源 CDN 分发
npm run publish:cloud

# 校验 107 位女性角色与 15 位多形态（31 套）3D 实机衣着三端零漂移
node tools/apply-outfit-calibration.mjs --check

# 运行静态安全、CSS 前缀、角色格式 v1、云端世界书无损、档案清洗与 ReDoS、跨界池隔离与离线 EJS 全量门禁（8/8 High=0）
npm run validate

# 运行双模式 PNG CRC32、chara/ccv3 无损往返与双构建确定性校验
npm run verify

# 运行 11 组 170 项离线单元测试（角色解析 / 开局与 Zod / 控制台 / 通讯终端 / 跨世界经济 / 正则安全 / 云端 Loader / 云端世界书 / 状态栏与档案清洗 / 3D 衣着校准 / 自由度与世界书自愈）
npm test

# 一键串联执行 build(--mode=both) -> validate -> verify -> test
npm run check
```

将构建生成的 **`dist/KinderSurprise-v0.4.5.png`**（推荐 `< 1 MB` 云端轻卡，`0.908 MiB`，选世界自动云端挂载并支持无感自愈双热追平与防降级离线缓存）或 **`dist/KinderSurprise-v0.4.5-offline.png`**（纯离线 394 条完整备份卡，`15.68 MiB`）直接拖入 SillyTavern 即可导入。导入后请确认已安装并启用 **Tavern Helper（JS-Slash-Runner）** 与 **ST-Prompt-Template**，并在 SillyTavern 正则扩展中手动允许本角色局部正则。

---

## 目录结构 / Repository Layout

```text
.
├── AGENTS.md                        # 项目协作规则与工程红线
├── NEXT.md                          # 唯一阶段进度与交接账本
├── package.json                     # 零依赖 Node.js >=22 ESM 命令入口
├── .gitattributes                   # 统一 LF 文本与 PNG 二进制规则
├── .gitignore                       # 忽略 dist/、本地快照与敏感配置
├── docs/                            # 长期架构蓝图、角色格式规范、UX 审计与独立验收报告
│   ├── framework-patterns-blueprint.md
│   ├── character-format-spec.md
│   ├── qa-report-v0.4.4.md          # 最新有效 6 路对抗式验收团全票签字报告（v0.4.4 · P0 世界书自愈追平/四世界自由度总纲/无职全 7 章重构，均分 9.67/10）
│   ├── qa-report-v0.4.3.md          # 历史原样配置 6 路验收归档（v0.4.3 · 107 女角色 3D 衣着三端校准 & 防降级守卫，均分 9.64/10）
│   ├── qa-report-v0.4.2.md          # 历史原样配置 6 路验收归档（v0.4.2 · Option A 2×2/吸顶轨/档案清洗/免重导双热更，均分 9.67/10）
│   ├── qa-report-v0.4.1.md          # 历史原样配置 6 路验收归档（v0.4.1 · 方案 A 二期 <1 MB 云端世界书分片挂载，均分 9.63/10）
│   ├── qa-report-v0.4.0.md          # 历史原样配置 6 路验收归档（v0.4.0 · 方案 A 第一期云端瘦身，均分 9.43/10）
│   ├── qa-report-v0.3.10.md         # 历史资产热更新验收归档（v0.3.10 · 26 张精修手部 2K WebP）
│   ├── qa-report-v0.3.9.md          # 历史原样配置 6 路全功能验收归档（v0.3.9 · 均分 9.54/10）
│   ├── qa-report-v0.3.8.md          # 历史原样配置 6 路验收归档（v0.3.8）
│   ├── qa-report-v0.3.7.md          # 历史原样配置 6 路验收归档（v0.3.7）
│   ├── qa-report-v0.3.6.md          # 历史原样配置 6 路验收归档（v0.3.6）
│   ├── qa-report-v0.3.5.md          # 历史原样配置 6 路验收归档（v0.3.5）
│   ├── qa-report-v0.3.4.md          # 历史原样配置 6 路验收归档（v0.3.4）
│   ├── full-audit-v0.3.4.md         # 全卡 6 路专项对抗式体检与纠错总账（A/B/C 三分法）
│   ├── qa-report-v0.3.3.md          # 历史原样配置三席验收归档（v0.3.3）
│   ├── qa-report-v0.3.2.md          # 历史原样配置三席验收归档（v0.3.2）
│   ├── qa-report-v0.3.1.md          # 历史原样配置三席验收归档（v0.3.1）
│   ├── qa-report-v0.3.0.md          # 历史原样配置三席验收归档（v0.3.0 · 4 世界）
│   ├── qa-report-v0.2.5.md          # 历史原样配置三席验收归档（v0.2.5）
│   ├── opening-ux-audit-v0.2.4.md   # Stage 2.8 开局大厅三视角 UX/WYSIWYG 深度审计
│   ├── qa-report-v0.2.4.md          # 历史原样配置三席验收归档（v0.2.4）
│   ├── qa-report-v0.2.3.md          # 历史原样配置验收归档（v0.2.3）
│   ├── qa-report-v0.2.2.md          # 历史原样配置验收归档（v0.2.2）
│   ├── qa-report-v0.2.1-pristine.md # 历史原样配置验收归档（v0.2.1）
│   └── qa-report-v0.2.1.md          # 已正式作废的历史审计留痕（VOIDED）
├── src/
│   ├── card/                        # CCv3 元数据、简介、开场白与无版权封面
│   │   ├── card.json
│   │   ├── description.md
│   │   ├── first_mes.html
│   │   └── cover.png
│   ├── registry/                    # 单一权威世界注册表与双域媒体清单
│   │   ├── index.mjs
│   │   ├── media-urls.mjs           # 1,292 项主/备双域名图床映射索引（149 角色 3,261 链 / 468 变体，0 孤儿）
│   │   └── worlds/
│   │       ├── silver-palace.mjs    # 《白银之城》世界卡带定义
│   │       ├── eminence-in-shadow.mjs # 《想要成为影之实力者！》世界卡带定义
│   │       ├── arknights-endfield.mjs # 《明日方舟：终末地》世界卡带定义
│   │       └── mushoku-tensei.mjs   # 《无职转生》世界卡带定义
│   ├── worldbook/                   # 模块化世界书与分片清单（共 394 条）
│   │   ├── manifest.json            # 由 sync-worldbook-manifest.mjs 合并生成
│   │   ├── core/                    # 16 条核心系统条目 + core-entries.json
│   │   └── worlds/
│   │       ├── silver-palace/       # 29 角色 + 章节/地点/连线/规则/资源 + world/char-entries.json
│   │       ├── eminence-in-shadow/  # 39 角色 + 章节/地点/连线/规则/资源 + world/char-entries.json
│   │       ├── arknights-endfield/  # 5 章 / 44 角色（36/36 全实装干员 + 华法琳）+ world/char-entries.json
│   │       └── mushoku-tensei/      # 7 章 / 37 角色 + world/char-entries.json
│   ├── regex/
│   │   └── manifest.json            # 12 条 ReDoS 安全角色局部正则
│   ├── ui/
│   │   ├── README.md                # UI 模板与 data-field 契约索引
│   │   ├── templates/status-bar-shell.html
│   │   └── regex/                   # 变量更新美化、私语/预兆、委托勋带、快捷选项
│   └── scripts/
│       ├── manifest.json            # 5 条 Tavern Helper 脚本清单
│       ├── 00_mvu_loader.js         # 单源 MagVarUpdate 加载器（铁律）
│       ├── 01_ks_opening.js         # 多世界开局大厅与捏人建档
│       ├── 02_ks_console.js         # 状态栏水合（Option A 2×2/✎衣着微调/#0b1120吸顶轨/Wait-for-Decode淡入/Lightbox/收租/赠礼）、事件回执闭环、控制台与快捷选项
│       ├── 03_zod_schema.js         # 9 域 Zod 状态 Schema（含 null-safe 衣着覆写）与后处理
│       ├── 04_ks_phone.js           # 8 应用便携通讯终端（单页4+4苹果式Dock与本地壁纸/方案B纯标尺钱包与按枚直购信标/60条筛选账单/反向跨界结缘/650ms转账/聊天记忆/防剧透通讯录与主动规则/4模式LLM）
│       └── shared/
│           ├── cloud-worldbook-mounter.js # 云端单世界书按需挂载器（HOST.__KS_CLOUD_WB__ + 自定义条目保留 + IDB v2 缓存）
│           ├── worldbook-shard-codec.js   # JSR 4.13.0 世界书分片无损编解码器（394/394 零差异）
│           ├── registry-hydrator.js # KS_REGISTRY 紧凑去重与运行态零差异水合器（-74.77%）
│           ├── mvu-bridge.js        # 统一非阻塞 MVU 宿主桥 v1.2.1（引用计数卸载 + 串行队列 + 防重处理回滚）
│           ├── character-parser.js  # 世界书角色标准格式 v1 解析器
│           ├── media-helper.js      # 双域名图床回退、多立绘变体/安全模式/方案A自动匹配与面具互切解析器
│           └── economy-helper.js    # BigInt 微单位方案 B 纯标尺（◈）与跨世界精确换汇/防溢出引擎
└── tools/
    ├── apply-outfit-calibration.mjs # 四世界 107 女角色 + 15 多形态（31 套）3D 衣着三端幂等同步与 --check 漂移守卫
    ├── generate-cover.mjs           # 纯内置 zlib 无版权封面生成器
    ├── sync-worldbook-manifest.mjs  # 世界书分片清单合并与校验器
    ├── png-codec.mjs                # PNG chunk / CRC32 / chara+ccv3 编解码
    ├── build.mjs                    # 双模式（cloud <1 MB / offline / both）构建、分片世界书与 Loader 打包
    ├── publish-cloud.mjs            # dist/cloud/（17 文件 / 14 资产）一键发布至 origin/cloud-dist
    ├── validate.mjs                 # 离线架构/安全/云书无损/跨界池/EJS/格式/ReDoS 校验门禁（8/8 High=0）
    ├── verify-roundtrip.mjs         # 双模式无损往返与确定性双构建校验
    ├── run-tests.mjs                # 自动化测试总入口（11 组 170 项）
    └── tests/                       # 11 组模块单测（含 cloud-loader / cloud-worldbook / v042 / v043 校准 / v044 自由度与自愈）与无头 DOM Mock
```

---

## 如何挂载新世界卡带 / Plugging In a New World

1. **创建世界注册模块**：在 `src/registry/worlds/<world-id>.mjs` 导出世界定义对象（包含 `id`、名称、终端名称、章节列表、默认地点/时间、多币种、主角预设、角色与多形态映射、世界地图槽位 `maps: []`、论坛板块、委托池、`crossWorldPool` 跨界池条目与可选事件钩子）。
2. **注册到单一真源**：在 `src/registry/index.mjs` 中导入并挂载该世界模块，并在 `src/registry/media-urls.mjs` 中登记对应的双域立绘/场景索引（如无图片可留空自动回退主题单字徽章）。
3. **编写世界书卡带与分片清单**：在 `src/worldbook/worlds/<world-id>/` 下按统一模板存放章节（`<章节>`）、地点（`<地点>`）、连线（`<连线>`）、规则（`<规则>`）、资源（`<资源>`）以及符合 **角色标准格式 v1** 的角色档案（`<角色档案_详>` / `<角色档案_略>`），生成 `world-entries.json` 与 `char-entries.json`（单字主关键词必须配置 `selective: true` 与非空 `secondary_keys`），然后运行 `npm run sync-wb` 合并总清单。
4. **构建并验证**：运行 `npm run check`，确认双模式打包（云端轻卡恒定 `< 1 MB`）、全量门禁、无损往返校验与 11 组单测全部通过，随后运行 `npm run publish:cloud` 发布新世界分片。

详细字段与模板规范请参阅下方文档索引。

---

## 文档索引 / Documentation Index

- [框架设计模式与工程蓝图（`docs/framework-patterns-blueprint.md`）](docs/framework-patterns-blueprint.md) — 6 大高效率架构模式、空闲 0-Token EJS 导演、MVU 省 Token 三支柱、反向跨界结缘与双域媒体容灾、新世界卡带挂载指南及历史缺陷根治清单。
- [世界书角色标准格式 v1 规范（`docs/character-format-spec.md`）](docs/character-format-spec.md) — `元信息` 机读头、详/略档完整字段说明、字段到 MVU/UI 映射、`阶段差异` 隔离规则、双轨初始装备规则与可直接复制的完整样例。
- [常驻多蜂 6 路对抗式专项验收团全票签字报告（`v0.4.4` `< 1 MB` 云端轻卡 `0.908 MiB`、P0 世界书无感自愈追平、四世界自由度总纲与无职全 7 章重构，`docs/qa-report-v0.4.4.md`）](docs/qa-report-v0.4.4.md) — `v0.4.4` 在用户原样零改动配置下的 `102/102` 5 源 CDN 实链、无感双热追平与三方衣着迁移、多视口审计及 6 路对抗式蜂群 R1 → R2 全票签字报告（均分 `9.67 / 10.00`；历史有效原样归档见 [`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md) / [`v0.4.2`](docs/qa-report-v0.4.2.md) / [`v0.4.1`](docs/qa-report-v0.4.1.md) / [`v0.4.0`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / [`v0.2.3`](docs/qa-report-v0.2.3.md) / [`v0.2.2`](docs/qa-report-v0.2.2.md) / [`v0.2.1-pristine`](docs/qa-report-v0.2.1-pristine.md)；旧版 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 已正式作废 **VOIDED / INVALIDATED**，仅作审计留痕）。
- [全卡 6 路专项对抗式体检与纠错总账（`docs/full-audit-v0.3.4.md`）](docs/full-audit-v0.3.4.md) — 按 A/B/C 三分法沉淀体检账本（A 类与 B1 项 `B1-01`–`B1-12` 及 B2 `B2-02/08/10` 已于 `v0.3.4`–`v0.3.5` 闭环，保留 `B1-13` 战力体系与剩余 B2/C 类备忘）。
- [开局大厅三视角 UX 与「所见即能改」深度审计（`docs/opening-ux-audit-v0.2.4.md`）](docs/opening-ux-audit-v0.2.4.md) — 蒙眼盲测玩家 + 视觉审美 + WYSIWYG 交互体检与 Stage 2.8 改造清单。
- [项目进度与交接账本（`NEXT.md`）](NEXT.md) — 当前阶段状态、实测验证证据与后续里程碑。

---

## 鸣谢与版权声明 / Credits & Acknowledgments

- **社区公开角色格式模板（`角色格式.txt`）**：本项目「世界书角色标准格式 v1」的主体结构与字段设计参考并致敬社区公开分享的角色卡通用人物模板 `角色格式.txt`。原公开模板未附带作者署名，本仓库特此保留署名位；若原作者希望补充署名或主页链接，欢迎提交 Issue 或 PR。
- **开源生态致谢**：感谢 [SillyTavern](https://github.com/SillyTavern/SillyTavern)、Tavern Helper（JS-Slash-Runner）、ST-Prompt-Template 与 MagVarUpdate（MVU）等社区开源项目提供的运行时基础能力。
- **版权与零第三方资产打包声明**：本仓库**不包含任何第三方角色卡 JSON/PNG 文件或本地版权图片二进制文件**。仓库内全部框架代码、模板、规范文档及占位封面图 `src/card/cover.png`（由 `tools/generate-cover.mjs` 纯代码实时绘制）均为原创且无版权风险；各作品世界观条目为面向同人互动体验的二次整理，角色立绘与场景图仅通过外部图床 URL 在运行时按需加载并提供无图回退。
