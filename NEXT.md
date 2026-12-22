# 健达奇趣蛋（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

## 当前阶段
- **状态**：**Stage 2（`v0.2.0`）首批双世界正式可玩版全部完成** — 离线 8 道硬门禁与 39/39 自动化单测 100% 通过，隔离测试酒馆双世界 × 三视口（`1440×900` / `390×844` / `360×800`）实机冒烟 100% 通过并已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 2（`v0.2.0`）核心交付摘要
- **首批双正式世界卡带（共 148 条世界书，全部经 `tools/sync-worldbook-manifest.mjs` 五分片合并）**：
  - **《白银之城》（`silver-palace`）**：3 章节、28 位角色（43 条角色档案，含详/略配对与反应釜扩展字段）+ 20 条世界条目 = **63 条**；主货币 `盎司`（`Oz`）、终端品牌 `白银讯机`、双子侦探（雾宁 ↔ 海基）主角排他联动、可选 1.1 前瞻角色「绊生」默认关闭（`defaultDisabled`）。
  - **《想要成为影之实力者！》（`eminence-in-shadow`）**：7 章节（覆盖 LN V1–V6）、28 位角色（46 条角色档案，含详/略配对与 `same_body` 表里马甲多形态）+ 23 条世界条目 = **69 条**；主货币 `索尼`（`Z`）、终端品牌 `四越讯网`、单字名角色「努」配备 `selective: true` + `secondary_keys` 防误触发护栏。
  - **核心底座条目（`core/`）**：**16 条**（单源公共函数 + 4 个空闲 0-Token 条件导演 + 9 域 Zod Schema + 英文 `<JSONPatch>` 精简协议），合计 **148 条**。
- **卸载验证世界与全量去「奇趣」中性壳**：彻底移除 `demo-hub` 注册表与世界书目录；全源码与成品卡内实现 **0 处「奇趣」残留**，全面统一为中性术语（`通讯终端` / 世界自适应端名、`跨界结缘`、`跨界信标`、`货币`）；重绘无版权天体双蚀星盘封面 `src/card/cover.png`（600×800 24-bit RGB，无 `chara`/`ccv3` 块）。
- **动态反向跨界结缘（Reverse Cross-World Gacha）与 4 种渐进登场模式**：严格按 `originWorldId !== activeWorldId` 动态构造「跨界角色 UP 池」与「跨界奇物综合池」（玩《白银之城》仅出《影之实力者》，反之亦然，支持纯原著休眠开关与跨池共享保底）；抽到跨界角色后提供 4 种渐进登场（发初联私信 / 埋旅途伏笔 / 据点待命 / 一键随行入队），跨界角色自带原世界初始装备且本地货币固定从 `0` 起步。
- **双域名个人图床与多形态立绘联动**：接入 **55 张** 个人图床外链（**48 张角色立绘 + 7 张场景图**，主域名 `pic.91qubaobao.com` 与备域名 `img.ghuaoi.cc.cd` 双端实测 HTTP 200），内置 `media-helper.js` 主→备→主题单字徽章三级回退与多形态（希德/暗影/约翰·史密斯、萝丝/编号666、西野茜/编号712 等）实时切换立绘。
- **长期规范同步**：`docs/framework-patterns-blueprint.md` 与 `docs/character-format-spec.md` 已同步至 `v0.2.0`。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.2.0.json`：`3,890,103 bytes`，SHA-256 `CA252839109C533067C735CB025FB0CE3242240E2D44BBE159245617C047B360`
  - `dist/KinderSurprise-v0.2.0.png`：`10,543,840 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `3E1A9765B677BD8236F9EEB4DA1DE5D372B40A610D4A01987F00C2C2AEB8A6A7`
- **静态安全与质量门禁（`npm run validate`）**：**8/8 硬门禁 PASS**（`High=0`）：
  - Gate A：`CCv3 v0.2.0`（4 源版本一致）｜世界书 `148` 条｜正则 `12` 条｜脚本 `5` 条｜地图 `2` 张（`SP-MAP-001`、`EIS-MAP-001`）；
  - Gate B–F：5 脚本全量编译通过、隐私/密钥扫描 `High=0`、0 裸 CSS 污染、89 条角色档案（56 角色组）全量解析通过且 148 条关键词安全、12/12 EJS 通过且 `0005`~`0008` 空闲 0-Token、5k 字符 ReDoS 最慢 `0.16ms`；
  - Gate G（零「奇趣」/零 `demo-hub` 门禁）：`命中=0`；
  - Gate H（图床与反向跨界池门禁）：`48 立绘 + 7 场景 = 55` 合法图床链接、2 世界 / 100 项跨界池反向零泄漏。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35` 未受污染）。
- **自动化单测（`npm test`）**：**5/5 套件、39/39 用例 PASS**（`0` 失败、`0` 跳过；`test-phone-apps.mjs` 连续 5 次运行 5/5 零抖动）。

### 2. 隔离测试酒馆双世界 × 三视口实机冒烟（`SillyTavern 1.19.1`，`8123` 测试环境）
- **实机版本**：全新导入 `dist/KinderSurprise-v0.2.0.png`（SHA-256 `3E1A9765...`），干净加载 **148** 条世界书 / **12** 条正则 / **5** 条脚本（按钮为 `通讯终端`），与既有测试卡零串扰。
- **场景 A（《白银之城》，`1440×900`）**：开局大厅双世界场景图实机直出、双子侦探（雾宁 ↔ 海基）排他互切、跨界休眠开关切换、锁楼与状态栏/Lightbox 实机立绘（`z-index: 99995`）、`白银讯机`（`盎司`）反向跨界池仅含 `eminence-in-shadow`（`spLeakCount: 0`）、实抽 `[SSR] 阿尔法` 并一键入队后验证 `金钱 === 0` 且自带史莱姆军刀/战衣/背包补给。
- **场景 B（《想要成为影之实力者！》，`1440×900`）**：7 章节与 4 主角 POV 预设齐全、锁楼主线零白银角色混入、希德 3 形态（希德 → 暗影 → 约翰·史密斯）与萝丝 2 形态（萝丝 → 编号666）状态栏立绘实机切换成功、`四越讯网`（`索尼`）反向跨界池仅含 `silver-palace`（`eisLeakCount: 0`）并实抽 `[SSR] 灰姑娘`。
- **三视口健康矩阵（`1440×900` / `390×844` / `360×800`）**：7 叶风车桌面 21 组两两 `0` 重叠、全部固定浮层满视口不塌陷；全程 **0 报错、0 断图、0 横向溢出、0 处「奇趣」残留**；测完已彻底关闭测试酒馆与浏览器进程（`8123` / `9333` 端口确认关闭）。

### 3. 明确标注的未实测边界
1. **未实测真实外部/付费 LLM 多轮生成**：`raw_main` / `preset_main` / `custom_api` 的真实网络调用及 AI 多轮输出 `<UpdateVariable>` / `<JSONPatch>` 后的实机增量回放尚未触发（相关逻辑由离线单测 `39/39` 覆盖）。
2. **未在用户个人主力 SillyTavern 实例中实测**：仅在独立隔离测试实例 `SillyTavern 1.19.1` 完成验证。
3. **未在实体 iOS / Android 手机真机浏览器实测**：移动端与窄屏目前基于 Chromium `390×844` / `360×800` 视口模拟。
4. **未在真实浏览器中模拟 DNS 阻断主域切换备域 `img.ghuaoi.cc.cd`**：全部 55 条链接已实测双域名均返 HTTP 200，且 `media-helper.js` 的回退与熔断状态机已由离线单元测试完整覆盖，但浏览器侧实际主域阻断切换尚未在实机网络故障下演练。

## Stage 3 下一步计划
1. **继续挂载后续正式世界卡带**：基于 `../../other/work-libraries/` 中的 `arknights-endfield`（明日方舟：终末地）与 `mushoku-tensei`（无职转生），按 `docs/framework-patterns-blueprint.md`、`docs/character-format-spec.md` 与 `sync-worldbook-manifest.mjs` 分片流程接入第 3、第 4 张正式世界卡带，自动扩充反向跨界结缘池。
2. **自定义精绘封面与主力环境联调**：按需以定制封面替换 `src/card/cover.png`，并在用户个人主力 SillyTavern 实例与实体手机端开展真实 LLM 多轮剧情与 MVU 增量回放实测。
