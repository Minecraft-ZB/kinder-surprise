# Kinder Surprise（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-26

> [!NOTE]
> **有效验收口径声明**：当前最新权威有效验收报告为 **`v0.4.3`**（**四世界 `107/107` 女性角色 3D 实机衣着三端原子校准 + `15/15` 多形态 `31` 套覆写 + 古科女性纠偏 + `cloud-loader` 语义版本防降级守卫与免重导双热更**：云端轻卡 PNG 稳守 **`0.899 MiB` / `942,784 B < 1 MB`**〔相对 `v0.3.10` 累计 **`-95.17%`**，4 壳 `43,022 B < 44 KB`〕，离线完整备份卡 `15.42 MiB` 自包含全量 `394` 条世界书）在用户原样零改动配置下 **首轮一次性通过常驻多蜂 6 路对抗式专项验收团全票签字（均分 `9.64 / 10.00`，`0 P0 / 0 P1 / 0 VETO`）** 的 **[`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md)**，配套全卡 A/B/C 三分法体检总账见 **[`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)**（先前有效原样归档见 [`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md) / [`v0.4.1`](docs/qa-report-v0.4.1.md) / [`v0.4.0`](docs/qa-report-v0.4.0.md) / [`v0.3.10`](docs/qa-report-v0.3.10.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md) / [`v0.3.8`](docs/qa-report-v0.3.8.md) / [`v0.3.7`](docs/qa-report-v0.3.7.md) / [`v0.3.6`](docs/qa-report-v0.3.6.md) / [`v0.3.5`](docs/qa-report-v0.3.5.md) / [`v0.3.4`](docs/qa-report-v0.3.4.md) / [`v0.3.3`](docs/qa-report-v0.3.3.md) / [`v0.3.2`](docs/qa-report-v0.3.2.md) / [`v0.3.1`](docs/qa-report-v0.3.1.md) / [`v0.3.0`](docs/qa-report-v0.3.0.md) / [`v0.2.5`](docs/qa-report-v0.2.5.md) / [`v0.2.4`](docs/qa-report-v0.2.4.md) / `v0.2.3.md` / `v0.2.2.md` / `v0.2.1-pristine.md`，开局 UX 审计见 [`docs/opening-ux-audit-v0.2.4.md`](docs/opening-ux-audit-v0.2.4.md)；历史 `v0.2.1` Flash 报告 [`docs/qa-report-v0.2.1.md`](docs/qa-report-v0.2.1.md) 持续保持 **VOIDED / INVALIDATED**，严禁作为验收依据）。

## 当前阶段
- **状态**：**`v0.4.3`（四世界 `107/107` 女性角色 3D 衣着 + `15/15` 多形态 `31` 套三端原子同步、`古科` 女性官设纠偏、`cloud-loader` `lo(v)` 语义版本防降级守卫与 `v0.4.2 -> v0.4.3` 免重导双热更）全部落地，首轮一次性通过常驻多蜂 6 路对抗式专项验收团全票 `SIGN-OFF`（均分 `9.64 / 10.00`，`0 P0 / 0 P1 / 0 VETO`）+ 独立 `@verifier` `100% PASS`** — 基于 `v0.4.2`（`ef8a029`）升级，云端轻卡 PNG 稳守 **`942,784 B`（`0.899 MiB < 1,000,000 B`，相对 `v0.3.10` 累计 `-95.17%`）**；`src/scripts/00_mvu_loader.js`、`src/regex/`（`12` 条）与 `src/registry/media-urls.mjs` 严格 **`0` 行改动**；官方 5 道离线门禁（`sync-wb` / `apply-outfit-calibration --check` `0` 漂移 / `validate` `8/8 High=0` / `publish-cloud --dry-run` / `10/10` 套件 **`163/163`** 单测）、远端 `ks.ghuaoi.cc.cd` + jsDelivr `@7d37fcaf` 实链核验与 `8123` 实机复验（`10` 张精确 IHDR 截图 `v043-01`..`10`，实证免重导热更与抗 `@9762e822` 旧清单防降级）全部通过（`driver-accepted` 仍待作者本人实机试用最终确认）。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（主分支 `main` + 云端静态分支 `cloud-dist` @ `7d37fcaf`）
- **最新权威验收与体检文档**：
  - [`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md)（`v0.4.3` 四世界 107 女角色 3D 衣着三端原子校准与防降级守卫 6 路对抗式验收团首轮全票签字报告）
  - [`docs/qa-report-v0.4.2.md`](docs/qa-report-v0.4.2.md) / [`docs/qa-report-v0.4.1.md`](docs/qa-report-v0.4.1.md) / [`docs/qa-report-v0.4.0.md`](docs/qa-report-v0.4.0.md) / [`docs/qa-report-v0.3.10.md`](docs/qa-report-v0.3.10.md) / [`docs/qa-report-v0.3.9.md`](docs/qa-report-v0.3.9.md) / [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md)（历史有效原样验收归档：Option A 状态栏与档案清洗 / 方案 A 二期 `< 1 MB` / 一期脚本云化 / 资产热更 / 全员多变体 / 双轮真流式证明）
  - [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md)（全卡 6 路对抗式体检与纠错总账：A/B/C 三分法；B1 已闭环 `B1-01`–`B1-12`，保留 `B1-13` D&D 战力体系与剩余 B2 取舍项）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## `v0.4.3` 核心交付摘要
- **Task 1 — 幂等三端原子校准流水线 `tools/apply-outfit-calibration.mjs`（`107/107` 女角色 + `15/15` 多形态 `31` 套 `0` 漂移）**：
  - 全覆盖 4 世界 **`107/107`** 女性角色（`silver-palace: 19` + `arknights-endfield: 30` + `eminence-in-shadow: 33` + `mushoku-tensei: 25`；`98 needs_worldbook_update + 5 pending_live_3d + 4 verified_ok`，`0` 跳过）与 **`15/15`** 多形态角色（**`31/31`** 套形态），一次性原子同步 `_详.md`、`94` 份配对 `_略.md`（`90` 直写对齐 + `4` 份 `B1-06` 公开伪装缩略卡对齐：`夏目香织`/`露娜`/`希龙`/`妮可莱塔`，全库 `诀` `长裤` / `庄方宜` `长裙` 冲突归 `0`）、`4` 份世界注册表（`characters` + `8` 份同源 `protagonists` + `formAppearanceOverrides`）及 `01_ks_opening.js` 雾宁兜底预设，并沉淀 `--check` 只读漂移守卫。
- **Task 2 — `古科 (SP-CHAR-GUCIA-001)` 女性官设纠偏**：
  - 双端同步修正 `0253`（`性别: 女`、自称 `他 -> 她` 零残留）与 `silver-palace.mjs`（`gender: '女'`），落地 3D 墨绿深灰不对称高开叉百褶短裙 + 罗马交叉绑带凉鞋短靴实机衣着（`v043-02` 实图核验图文一致）。
- **Task 3 — `cloud-loader.template.js` 语义版本防降级守卫 `lo(v)` + 残留元注清理**：
  - `lo(v)` 同时校验 `cV(v, S.v) < 0 || cV(v, CV) < 0`，在 `cN()`、F5 后台 SWR 与冷启缓存三条路径阻断过期边缘 CDN 清单回吐，同时完整保留「同版本新哈希」热更新；实机 `8123` 已直接面对 `@9762e822` `v0.4.2` 清单验证严防回退（且 `@verifier` 实时观测到 jsDelivr `@cloud-dist` 边缘 TTL 差异，进一步印证该守卫价值）；同步清零 `0355`（克莱尔）、`0361`（欧罗拉）、`0570`（奥尔斯蒂德）`工具`/`物品` 残留章节元括号（设定完整归位至 `阶段差异:`）。
- **Task 4 — 新增第 10 组单测、免重导双热更实证与冻结红线守恒**：
  - 新增 `tools/tests/test-v043-3d-outfit-calibration.mjs`（`4/4`）并扩充 `test-cloud-loader.mjs`（`12/12`），全量单测增至 **`10/10` 套件 `163/163` PASS**；实机 `8123` 实证 **`v0.4.2 -> v0.4.3` 免重导角色卡** 的脚本 + 世界书双云端自动热更新（`2,457ms`，自定义条目 `uid: 999001` 完整保留）；冻结边界（`00_mvu_loader.js`、`src/regex/`、`src/registry/media-urls.mjs`、`docs/qa-report-v0.2.1.md`）严格 `0` 行改动，只读原作资料库与 5 座 ComfyUI 源图基线目录 `5/5` 毫秒级未动。

## 验证证据汇总

### 1. 离线双模式构建、5 道门禁、云端清单与单测
- **双模式 4 成品 + `dist/cloud/`（稳守 `< 1 MB` 与 `< 44 KB` 预算：相对 `v0.3.10` `18.63 MiB` 累计 `-95.17%`）**：
  - **云端轻卡（默认推荐，`< 1 MB`）**：
    - `dist/KinderSurprise-v0.4.3.json`：`289,705 B`（`282.9 KiB`，`17` 条核心），SHA-256 `7CB61D5883B8DAE6C9AC6904F5E8A1AB199F0BD5E9FCD04F072869A05D5BE4FF`
    - `dist/KinderSurprise-v0.4.3.png`：`942,784 B`（**`0.899 MiB < 1,000,000 B`**，4 壳 `43,022 B < 44 KB`），SHA-256 `67328680DDBF9950975EC1F97FB6BDD5558FFA1F43FAFF9C3B6FEDFD82458F15`
  - **离线完整备份卡（全量 `394` 条世界书自包含）**：
    - `dist/KinderSurprise-v0.4.3-offline.json`：`5,998,177 B`（`394` 条），SHA-256 `C0A80A6A9B0FCFB78D51B1ED8CFE609F198904BFD3F324E929DEAF4A998056B5`
    - `dist/KinderSurprise-v0.4.3-offline.png`：`16,165,376 B`（`15.42 MiB`），SHA-256 `409CADC1778C1AD0C5E62731EF298ED35AC4A5FA19725A629C84A0CB93400CB9`
  - **云端静态分发清单（`dist/cloud/` `17` 文件 / `14` 资产 `5,732,221 B`，`origin/cloud-dist` @ `7d37fcaf`）**：`v1/manifest.json`（`10,187 B`，`v0.4.3+182a11f10b0f`）SHA-256 `95696BF408FBB8C90814D5D29581BBC410C770040EA0489B62CE4A2B5AF1DF92`；实链探活 `https://ks.ghuaoi.cc.cd`（`15/15`）及 `cdn`/`fastly`/`gcore` jsDelivr（`@7d37fcaf` `45/45` + `@cloud-dist` `42/42` 不可变哈希资产）HTTP 200 与 SHA-256 精确一致。
- **官方 5 道非破坏性门禁**：`node tools/sync-worldbook-manifest.mjs --check` **PASS**（`394` 条 / `9` 碎片 `0` 漂移）；`node tools/apply-outfit-calibration.mjs --check` **PASS**（`107` 女角色 / `15` 多形态 `31` 套三端 `0` 漂移）；`npm run validate` **8/8 硬门禁 PASS**（`High=0`，云端 `0.90 MB` / 云书 `17+394` 无损 / 离线 `15.42 MB`，Gate F `0.28ms`，Gate G `275` 档案 / `149` 角色 `导演括号0 / 病句0 / 括号失衡0 / 时间线275 / ReDoS 2.1ms < 50ms`，Gate H `1,290` 媒 `0` 孤儿）；`node tools/publish-cloud.mjs --dry-run` **PASS**。
- **自动化单测（`npm test`）**：**`10/10` 套件、`163/163` 用例 PASS**（`0` 失败、`0` 跳过：`character-parser 9/9`、`opening-and-zod 32/32`、`console-ui 39/39`、`phone-apps 26/26`、`economy 7/7`、`regex-and-security 17/17`、`cloud-loader 12/12`、`cloud-worldbook 9/9`、`v042-statusbar-sanitization 8/8`、**`v043-3d-outfit-calibration 4/4`**）。

### 2. 常驻多蜂 6 路对抗式专项验收团首轮全票签字结果（[`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md)）
- **零越权硬门禁（100% PASS）**：`4/4` 实录检查点 + 独立 `@verifier` 盘面复核确认 `st-test-env` `oai_settings` SHA-256 === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`，`OpenAI Settings/` `TOUCHED_AFTER_BACKUP=0`，`LISTEN_8123=0`、`LISTEN_9333=0`、`NETSTAT_8123=0`、`NETSTAT_9333=0`。
- **6 路对抗式蜂群首轮全票签字矩阵（均分 `9.64 / 10.00`，`0 P0 / 0 P1 / 0 VETO`，实图审计 `10` 张精确 IHDR 截图 `v043-01`..`10`）**：
  - **工蜂 1 `audit-opening`**：**`9.50 / 10`** → **`SIGN-OFF`**
  - **工蜂 2 `audit-status-bar`**：**`9.74 / 10`** → **`SIGN-OFF`**
  - **工蜂 3 `audit-newcomer-e2e`**：**`9.60 / 10`** → **`SIGN-OFF`**
  - **工蜂 4 `audit-worldbook-ai`**：**`9.69 / 10`** → **`SIGN-OFF`**
  - **工蜂 5 `audit-scripts-stability`**：**`9.45 / 10`** → **`SIGN-OFF`**
  - **工蜂 6 `audit-phone-economy`**：**`9.83 / 10`** → **`SIGN-OFF`**
  - **独立核验 `@verifier`**：**`100% PASS`**（官方 5 门禁 + 远端 CDN + 双模式 4 产物 + `163/163` 全绿 + 冻结/零篡改实证）

### 3. 明确标注的未验证边界与留存观察（`v0.4.4+` P2 清单）
1. **0-LLM 继承边界**：本轮为 `0-LLM` 全量衣着校准与防降级守卫冲刺，真实高智力流式多轮对话与 MVU 同步基线完整继承 [`docs/qa-report-v0.3.8.md`](docs/qa-report-v0.3.8.md) / [`v0.3.9`](docs/qa-report-v0.3.9.md)。
2. **`v0.4.4+` 非阻断 P2 备忘与 `driver-accepted` 边界**：
   - `cloud-loader.template.js` 边角加固：`pM` 空/缺失 `version` 不回退 `CV`、`getManifest()` 在 `r.st` 过期时优先返回缓存清单、多模块热启 `S.v` 单调递增（注意保持 4 壳总量 `< 44 KB`，当前余量 `2,034 B`）；
   - 防剧透文案微抛光：`0386`/`0387`（缪）去除 `上装` 开篇「表世界校医态」，`0349`（努公开伪装缩略卡）柔化「潜伏」措辞（详见 [`docs/qa-report-v0.4.3.md`](docs/qa-report-v0.4.3.md)）；
   - 全部实机测试隔离在 `st-test-env`（`port 8123`）无头 Chromium 多视口环境，**用户主力 SillyTavern 实例（`port 8000`）与实体手机真机的人工最终验收（`driver-accepted`）尚未由作者本人执行确认**。

## 下一步路线图
1. **`v0.4.4` 2K 高清立绘批量更新与热推 + 顺手收口 `v0.4.3` 残留 P2**：围绕已校准衣着的四世界角色推进新一轮 2K 高清立绘更新与双域名热推（依托 `< 1 MB` 免重导云端架构零痛推送），并同步收口上述 `cloud-loader` 边角守卫与 `0386`/`0349` 文案微抛光。
2. **以恒定 `< 1 MB` 云端轻卡底座接入第 5 部及以上新世界卡带**：后续扩展新世界不再突破 `1 MB` 体积预算，只需新增世界注册模块、分片世界书与 2K 双端图库并运行 `npm run build:both` + `npm run publish:cloud` 即可无缝上线。
3. **`B1-13` 跨世界 D&D 综合战力评级与剩余 B2 / 精绘封面打磨**：推进跨作品 D&D 综合战力评级与装备联动重构（替换 `T0..T7` 固定档位），并对照 [`docs/full-audit-v0.3.4.md`](docs/full-audit-v0.3.4.md) 按用户拍板落地剩余 B2 取舍项与定制精绘封面替换（`src/card/cover.png`）。
