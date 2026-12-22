# 健达奇趣蛋（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

## 当前阶段
- **状态**：**Stage 1.5（`v0.1.1`）底座补齐与双端/窄屏复测全部完成** — 离线全量门禁与单测（37/37）100% 通过，隔离测试酒馆三视口（`1440×900` / `390×844` / `360×800`）Pass 2 实机冒烟 100% 通过并已推送发布。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 1.5（`v0.1.1`）七大补齐交付摘要
1. **P0 事件编排对账与回执结算闭环（含 D-11 根治）**：生成前自动入队高潮/角色里程碑事件，`VARIABLE_UPDATE_ENDED` 阶段依据回合前快照核销回执并完成结算，彻底消除同回合离场竞态（**D-11**）并内置情欲值单调防误降护栏；`0005`~`0008` 条件导演空闲时保持 0 Token。
2. **世界注册表 `maps: []` 槽位与 4 源版本门禁**：在 `src/registry/` 为每个世界预留标准 `maps: []` 地图槽位（支持 `clean` / `labeled` / `topology`，内置无版权 `DEMO-MAP-001` 拓扑占位），并在 `tools/validate.mjs` 增加 `maps` 结构安全校验及 4 源版本一致性门禁（`package.json` / `card.json` / `KS_REGISTRY` / `[InitVar]`）。
3. **状态栏 Lightbox 大图鉴赏与背包原位交互**：头像/立绘点击直开全屏 Lightbox（缩放、切换、`Escape` 关闭、层级高于悬浮球）；背包/装备支持原位关键词搜索、多标签筛选、直接穿戴/卸下与标星置顶；历史楼层自动进入只读保护态。
4. **盲盒心愿定轨、跨池共享保底与防误触概率面板**：支持多卡池切换（`demo_surprise_box` + `demo_companion_box`）、可开关跨池共享保底、心愿定轨与下一抽实时直达率提示、重复/满池自动转化为主货币并记入 `_收支账本`；「恢复默认」仅填表不落盘，且结算期间锁定概率保存。
5. **650ms 长按确认转账、「记住这条」聊天记忆与细粒度主动来信**：转账确认页强制连续长按 650ms 防误触（松手取消、余额变动拦截）；常规消息支持长按/右键/`⋯` 触发「记住这条」（单会话星标记忆上限 8 / 自动摘录上限 24，源消息删除自动联动清理，严禁记忆转账卡片）；主动来信支持全局开关、间隔、冷却、跳过未读、跨午夜免打扰时段（如 `23→7`）、联系人黑白名单及删楼/编辑自动裁剪。
6. **自由拖拽 + 7 叶风车双桌面**：支持自由桌面拖拽/触控/键盘重排与一键重置默认布局，以及 7 叶径向风车桌面（桌面、标准手机与 360px 窄屏均无重叠、无溢出、尊重减少动态偏好）。
7. **4 模式独立 LLM 驱动**：`Settings -> AI 连接` 支持 `raw_main`（主接口直连）、`preset_main`（指定酒馆预设 + 自动下拉枚举）、`custom_api`（OpenAI 兼容副 API + 安全校验）与 `offline`（离线零外呼）。

> 核心规范与架构沉淀详见 `docs/framework-patterns-blueprint.md` 与 `docs/character-format-spec.md`。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.1.1.json`：`1,289,441 bytes`，SHA-256 `9F07F3474816BB367347D016CD5EDF5031B82D1101D53567BB647E43ED223F5D`
  - `dist/KinderSurprise-v0.1.1.png`：`3,588,764 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `E52BC7509F9F047152389211E06E388C7C83B8E6000F492AB6469A1ADB2BAD1E`
- **静态安全与质量门禁（`npm run validate`）**：**6/6 PASS**（`High=0`，`CCv3 v0.1.1` 4 源版本一致，`maps` 槽位门禁通过，12/12 EJS 渲染通过且 `0005`~`0008` 4/4 空闲 0-Token，5k 字符 ReDoS 压测最大耗时 `0.15ms`）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35` 未受污染）。
- **自动化单测（`npm test`）**：**5/5 套件、37/37 用例 PASS**（`0` 失败、`0` 跳过，覆盖 Stage 1 全量 + Stage 1.5 七大交付 + 移动端 `position: fixed` / `z-index` 层级 / 背包行级联 / 定轨概率徽章 `.is-wide` 静态回归护栏）。

### 2. 隔离测试酒馆实机冒烟（`SillyTavern 1.19.1`，`8123` 测试环境）
- **Stage 1.5 Pass 1 -> Pass 2 闭环共捕获、修复、Shift-Left 护栏沉淀并三视口复验 3 项视觉缺陷**：
  - Lightbox / Console 浮层 `z-index`（`99995`/`99985`）彻底高于 `#ks-phone-fab`（`99980`），消除悬浮球透穿；
  - 状态栏背包卡片行级联 `.ks-list-row.ks-inv-item` 恢复横向紧凑卡片（高度由 `182px` 收敛至 `55px`）；
  - 盲盒定轨直达率徽章 `.ks-p-pill.is-wide` 完整显示不截断（`scrollW === clientW`）。
- **Pass 2 终验结果（导入 `dist/KinderSurprise-v0.1.1.png`，SHA-256 `E52BC750...`）**：
  - 覆盖三视口 **桌面 `1440×900` / 手机 `390×844` / 窄屏 `360×800`** 全部 **100% PASS**：干净重导 `24` 世界书 / `12` 正则 / `5` 脚本，开局锁楼、D-11 同回合离场事件结算、Lightbox 缩放/切图/`Escape`、背包搜索/筛选/穿戴/标星、定轨盲盒与共享保底、650ms 长按转账与短按取消、「记住这条」记忆与转账拦截、跨午夜免打扰主动来信、自由/风车双桌面（7 叶片 21 组两两 `0` 重叠）及 4 模式 LLM 设置切换全部实机通过；
  - 健康指标：`0` 角色卡/MVU/Zod 控制台报错、`0` 断图、`0` 横向溢出、`0` 固定浮层塌陷；测试结束后已彻底关闭测试酒馆与浏览器进程（`8123` / `9333` 端口确认关闭）。

### 3. 明确标注的未实测边界
1. **未实测真实付费/外部 LLM 生成调用**：`raw_main` / `preset_main` / `custom_api` 的真实网络请求，以及真实 AI 多轮输出 `<UpdateVariable>` / `<JSONPatch>` 后的实机增量回放尚未在外部 LLM 上触发（当前由离线单测 `37/37` 覆盖）。
2. **未在用户个人主力 SillyTavern 实例中实测**：仅在独立隔离测试实例 `SillyTavern 1.19.1` 完成验证。
3. **未在实体手机硬件真机浏览器实测**：移动端与窄屏验证基于 Chromium `390×844` / `360×800` 视口模拟，尚未在实体 iOS Safari / Android Chrome 上复验。

## Stage 2 下一步计划
1. **接入首批正式作品世界卡带**：基于 `../../other/work-libraries/` 原作资料库，按 `docs/framework-patterns-blueprint.md` 与 `docs/character-format-spec.md` 规格制作并挂载正式世界卡带，直接复用已就位的世界 `maps: []` 槽位与角色标准格式 v1，按需保留或卸载 `demo-hub`。
2. **自定义封面与主力环境真实 LLM 联调**：按需替换无版权占位封面 `src/card/cover.png`，在个人主力 SillyTavern 实例与实体手机端开展真实 LLM 多轮剧情推进与 MVU 增量回放实测。
