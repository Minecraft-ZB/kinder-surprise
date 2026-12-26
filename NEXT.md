# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-26

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.4.2`**（**`< 1 MB` 云端轻卡实机热更与体验大修**：状态栏 Option A `2×2` 衣着排版 + `✎` 局部微调与 Zod `衣着覆写`、纯色 `#0b1120` 零透字吸顶角色轨、`19/19` 多形态 `formAppearances` + Wait-for-Decode 立绘跨层淡入同步、`275/275` 角色档案导演括号清洗与 Gate G 线性时间 ReDoS 防护、《白银之城》`29/29` 章节时间线精准隔离、雾宁 3D 实机衣着校准与 **`v0.4.1 -> v0.4.2` 免重导脚本+世界书云端双热更实证**；云端轻卡 PNG 稳守 **`0.896 MiB` / `939,904 B < 1 MB`**〔相对 `v0.3.10` 累计 **`-95.19%`**〕，离线完整备份卡 `14.87 MiB` 自包含全量 `394` 条世界书）在用户原样零改动配置下经 **常驻多蜂 6 路对抗式专项验收团全票签字（均分 `9.67 / 10.00`）** 的 **[`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md) / [`v0.4.0`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.4.2`（Option A `2×2` 状态栏 + `✎` 衣着微调、纯色 `#0b1120` 零透字吸顶轨、`19/19` 多形态图文同步、`275/275` 档案清洗与 ReDoS 防护、《白银之城》`29/29` 时间线隔离、雾宁 3D 衣着校准与免重导云端双热更）全部落地，常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（均分 `9.67 / 10.00`，`0 P0 / 0 P1`）+ 独立 `@verifier` `100% PASS`** — 基于 `v0.4.1`（`1d56f8f`）升级，云端轻卡 PNG 稳守 **`939,904 B`（`0.896 MiB < 1,000,000 B`，相对 `v0.3.10` 累计 `-95.19%`）**；`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）与 `src/registry/media-urls.mjs` 严格 **`0` 行改动**；离线 `8/8` 门禁（`High=0`）、`9/9` 套件 **`158/158`** 单测、远端 `ks.ghuaoi.cc.cd` + jsDelivr `@9762e822` 实链核验与 `8123` 两轮实机复验（`11` 张 Round 2 精确 IHDR 截图，含 **`v0.4.1 -> v0.4.2` 免重导热更与自定义条目保留实证**）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（主分支 `main` + 云端静态分支 `cloud-dist` @ `9762e822`）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md)（`v0.4.2` Option A 状态栏、档案清洗、吸顶轨与免重导双热更 6 路对抗式验收团 R1 → R2 全票签字报告）
  - [`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md) / [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md) / [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md) / [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md) / [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（历史有效原样验收归档：方案 A 二期 `< 1 MB` / 一期脚本云化 / 资产热更 / 全员多变体 / 双轮真流式证明）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.4.2` 核心交付摘要
- **Task 1 — 状态栏 Option A `2×2` 衣着排版 + `✎` 微调弹窗与热升级防僵尸监听**：
  - `.ks-status-outfit-grid` 采用对称 `2×2` 网格（`0` 重复「服装」框、空栏自动隐藏、奇数项 `.ks-status-detail--span2` 跨满两列）；纯 DOM `✎` 衣着微调弹窗（`外貌` 全宽 + `[上装][下装]` / `[饰品][其他]` 对称 `2×2` + 首屏置底操作栏 `[恢复原档默认] / [取消] / [保存修改]`），结果落入 Zod null-safe 校验的 `/角色状态/<charId>/衣着覆写`，标题栏同时展示 `[当前立绘：...]` 与 `[已微调]` 时 `[✎]` 稳钉右上角不折行；旧楼层经 `ensureOptionAOutfitDomOnRoot` + `CONSOLE_INSTANCE_ID` `cloneNode(true)` 免重导原地热升级且 0 僵尸监听。
- **Task 2 — 四世界 `275/275` 角色档案导演括号清洗与 Gate G 线性时间 ReDoS 守卫**：
  - 清洗 4 世界 `149` 角色共 `275` 份条目（改动 `85` 份 `.md`），实现 **`0` AI 导演/剧透元括号、`0` 处 `。；` 病句、`0` 处括号失衡**；`character-parser.js` 收紧线性时间正则，在 `validate.mjs` Gate G 固化 `10,000` 未闭合左括号对抗守卫（实测 **`1.5–2.0ms < 50ms`**，提速 `>100×`）。
- **Task 3 — 《白银之城》`29/29` 章节时间线精准隔离**：
  - 全部 `29` 角色补齐 `firstVisibleChapter`（`SP-C01` 序章浮行之宫严格仅 `5` 人：`雾宁`、`海基`、`菲莉亚娜女王`、`奥古莉亚三世`〔补齐高清头像〕、`石蜡`；`SP-C02` 第一章 `22` 人含厄什栗 `firstVisibleChapter: 2`、`formUnlockChapters: { 厄什栗: 2, 灰姑娘: 3 }`；第 3 章 `2` 人），叠加 `01_ks_opening.js` `isCharAvailableAtChapter` 强隔离，彻底消除序章串期剧透。
- **Task 4 — 纯色 `#0b1120` 零透字吸顶角色轨**：
  - `.ks-status-relation-rail` 切换为实色不透明深海蓝 `#0b1120`、`top: -1px; z-index: 16; display: flex; white-space: normal`，配单行模板与旧楼层空白文本节点清理，根除 `.mes_text` `pre-wrap` 空行与 `mask-image` 边缘渗色；`1440×900` / `390×844` / `360×800` 三端滚动实现 **`0px` 顶缘透字**，窄屏底栏 4 Tab 保持 `+12px` 避让快捷栏留空。
- **Task 5 — `19/19` 多形态 `formAppearances` 同步 + Wait-for-Decode 立绘跨层淡入**：
  - 全部 `19` 位多形态角色切形时逐字段合并局部 `衣着覆写`，实时同步状态栏、MVU `外观与衣着` 与手机通讯录 `entry.outfit`（零旧形态残余）；立绘切图引入 Wait-for-Decode（`onload` + `decode()`）防闪现状态机（实图 `v042-r2-11` 婚后希露菲银白长发去墨镜图文 100% 一致）并在 `destroy()` 全路径清零定时器。
- **Task 6 — 雾宁 3D 实机衣着校准与 `v0.4.1 -> v0.4.2` 免重导云端双热更实证**：
  - 同步校准 `0220`、`0221` 与 `silver-palace.mjs` 雾宁 3D 实机衣着（高腰修身包臀黑色短裤 + 半透黑丝 + 右腿深色皮革战术腿环与枪套绑带 + 维多利亚风带跟短靴）；实机 `st-test-env` 完成 **`v0.4.1 -> v0.4.2` 免重导角色卡** 的脚本 + 世界书（`#6bb2be69 -> #9e3b2ffb`）双云端热更，玩家自定义世界书条目 `uid: 999001` 完整保留；冻结红线（`00_mvu_loader.js`、`src/regex/`、`src/registry/media-urls.mjs`）`0` 行改动，5 座 ComfyUI 源图目录 `5/5` 毫秒级未动。

## 验证证据汇总

### 1. 离线双模式构建、门禁、云端清单与单测
- **双模式 4 成品 + `dist/cloud/`（稳守 `< 1 MB` 红线：相对 `v0.3.10` `18.63 MiB` 累计 `-95.19%`）**：
  - **云端轻卡（默认推荐，`< 1 MB`）**：
    - `dist/KinderSurprise-v0.4.2.json`：`288,625 B`（`281.9 KiB`，`17` 条核心），SHA-256 `52FB1AD3C9AC307C7878A3F9259CB39C8D809FA285AE48FE7860B4858E71AAF9`
    - `dist/KinderSurprise-v0.4.2.png`：`939,904 B`（**`0.896 MiB < 1,000,000 B`**），SHA-256 `0FDDA293E101157F8EE5282A7401A5A5361F943B30030F742B0BF0BC04E026E3`
  - **离线完整备份卡（全量 `394` 条世界书自包含）**：
    - `dist/KinderSurprise-v0.4.2-offline.json`：`5,783,701 B`（`394` 条），SHA-256 `5E08009CFAC5958ECE4B4502CE7D6246250DA9E0452EB23473F59D21C64BC1F5`
    - `dist/KinderSurprise-v0.4.2-offline.png`：`15,593,440 B`（`14.87 MiB`），SHA-256 `C302FFC3D6B1C5097501254E79C81C3018BCCD4EAD89CD6E9B4AC023CCA3BF5D`
  - **云端静态分发清单（`dist/cloud/` `17` 文件 / `14` 资产 `5,520,933 B`，`origin/cloud-dist` @ `9762e822`）**：`v1/manifest.json`（`10,187 B`，`v0.4.2+4f11e9a3c6c2`）SHA-256 `0423321089D8C2D57DEDFE29093999DC9703754D13A88029C4DAD216D80AB2F5`；实链探活 `https://ks.ghuaoi.cc.cd`（`15/15`）及 `cdn`/`fastly`/`gcore` jsDelivr（`@9762e822` `45/45` + `@cloud-dist` `15/15` / 全部 `14/14` 资产）HTTP 200 与 SHA-256 精确一致。
- **分片清单、门禁与发布预检**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，云端 `0.90 MB` / 云书 `17+394` 无损 / 离线 `14.87 MB`，Gate F 最慢 `0.27ms`，Gate G `275` 档案 / `149` 角色 `导演括号0 / 病句0 / 括号失衡0 / 时间线275 / ReDoS 1.9ms`，Gate H `1,290` 媒 `0` 孤儿）；`node tools/publish-cloud.mjs --dry-run` **PASS**。
- **自动化单测（`npm test`）**：**`9/9` 套件、`158/158` 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`、`cloud-loader 11/11`、`cloud-worldbook 9/9`、**`v042-statusbar-sanitization 8/8`**）。

### 2. 常驻多蜂 6 路对抗式专项验收团全票签字结果（[`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md)）
- **零越权硬门禁（100% PASS）**：`4/4` 实录检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群终审签字矩阵（均分 `9.67 / 10.00`，`0 P0 / 0 P1`，Round 2 实图审计 `11` 张精确 IHDR 截图 `v042-r2-01`..`11`）**：
  - **工蜂 1 `audit-opening`**：`9.23 -> 9.38 / 10` → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`**：`8.65 VETOED -> 9.73 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 3 `audit-newcomer-e2e`**：`8.25 VETOED -> 9.65 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 4 `audit-worldbook-ai`**：`9.40 -> 9.66 / 10` → **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`**：`8.35 VETOED -> 9.80 / 10` → **`SIGN-OFF (VETO LIFTED)`**
  - **工蜂 6 `audit-phone-economy`**：`9.60 -> 9.80 / 10` → **`SIGN-OFF`**
  - **独立核验 `@verifier`（Round 2）**：**`100% PASS`**（远端 5 源探活 + 双模式 4 产物 + `158/158` 全绿 + 冻结/零篡改实证）

### 3. 明确标注的未验证边界与留存观察
1. **0-LLM 继承边界**：本轮为 `0-LLM` 状态栏、档案清洗、吸顶轨与免重导热更专项冲刺，真实高智力流式多轮对话与 MVU 同步基线完整继承 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md)。
2. **未来微观备忘与 `driver-accepted` 边界**：边缘 CDN 缓存回吐防降级守卫（`cloud-loader.template.js` 1 行 `cV(v, S.v) >= 0`）与序章静默文案微调备忘详见 [`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md)；全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.3` 四世界女性角色 3D 实机衣着批量校准热推 + `cloud-loader` 防降级守卫**：依托已实证的 `v0.4.1 -> v0.4.2` 免重导脚本/世界书双热更链路，按雾宁标准批量核对并云端热推四世界主要女性角色的 3D/原作衣着细节，同时在 `cloud-loader.template.js` `cN()` 补 1 行 `cV(v, S.v) >= 0` 版本防降级守卫。
2. **以恒定 `< 1 MB` 云端轻卡底座接入第 5 部及以上新世界卡带**：后续扩展新世界不再突破 `1 MB` 体积预算，只需新增世界注册模块、分片世界书与 2K 双端图库并运行 `npm run build:both` + `npm run publish:cloud` 即可无缝上线。
3. **`B1-13` 跨世界 D&D 综合战力评级与剩余 B2 / 精绘封面打磨**：推进跨作品 D&D 综合战力评级与装备联动重构（替换 `T0..T7` 固定档位），并对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板落地剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`）。
