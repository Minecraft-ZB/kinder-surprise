# 健达奇趣蛋（kinder-surprise）进度与交接

> 唯一进度账本（A0 L3） · 最后更新：2026-12-22

## 当前阶段
- **状态**：**Stage 1 已收口并发布（`v0.1.0`）** — 离线全量门禁与单测 100% 通过，隔离测试酒馆 Pass 3 实机冒烟 100% 通过。
- **公开仓库**：[`Minecraft-ZB/kinder-surprise`](https://github.com/Minecraft-ZB/kinder-surprise)（默认分支 `main`，公开仓库）
- **只读蓝本快照**：`blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png`（本地只读副本，已被 `.gitignore` 排除不入库，SHA-256：`56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35`，全程未改动）
- **只读源码参考**：`../xenoblade-world/`（严格只读不可改动）
- **外部原作资料库**：`../../other/work-libraries/`（本地外部参考，不随本仓库提交：`arknights-endfield`、`mushoku-tensei`、`eminence-in-shadow`、`silver-palace`）

## Stage 1（`v0.1.0`）架构交付摘要
- **单一权威世界注册表**：`src/registry/`（内置可整组卸载的示例世界卡带 `demo-hub`「奇趣试验场」），构建期自动单源注入脚本，杜绝多文件手工复制漂移。
- **MVU + Zod 状态驱动**：`src/scripts/00_mvu_loader.js`（单源 MagVarUpdate 铁律）与 `src/scripts/03_zod_schema.js`（9 域 Zod Schema，含多币种、扩展特征、多形态/突破阶、可配置特殊角色情欲保护与跨界嘉宾配置）。
- **模块化世界书（24 条）**：`src/worldbook/` 包含 16 条核心系统条目（单源公共函数 + 4 个空闲 0-Token EJS 条件导演 + 3 级变量压缩投影 + 英文 `<JSONPatch>` 精简更新协议）与 8 条可卸载 `demo-hub` 世界卡带条目。
- **正则与嵌入式 UI（零 `innerHTML`）**：`src/regex/manifest.json` 12 条线性时间 ReDoS 安全正则 + 单源状态栏壳 `src/ui/templates/status-bar-shell.html`（全量 `.ks-*` CSS 前缀隔离）+ 5 条 Tavern Helper 脚本（`MVU`、`KS_Opening`、`KS_Console`、`Zod`、`KS_Phone` 7 应用便携终端，含盲盒概率可视化调参）+ 共享非阻塞 MVU 宿主桥 `src/scripts/shared/mvu-bridge.js` 与原生世界书角色标准格式 v1 解析器 `src/scripts/shared/character-parser.js`。
- **长期规范文档**：`docs/framework-patterns-blueprint.md`（框架 6 大工程模式、新世界挂载流程与 ST 1.19.1 实测避坑指南）与 `docs/character-format-spec.md`（世界书角色标准格式 v1 规范与双轨装备样例）。

## 验证证据汇总

### 1. 离线构建、门禁、往返与单测（`npm run check`）
- **构建产物（`dist/`，本地生成不入库）**：
  - `dist/KinderSurprise-v0.1.0.json`：`1,095,154 bytes`，SHA-256 `B51D020530B132BA627B487346B0CE3EB6AE0190006E5014B2AF7E697CB4FD7F`
  - `dist/KinderSurprise-v0.1.0.png`：`3,070,668 bytes`，5 chunks（CRC32 通过，无损 `dist JSON === PNG chara === PNG ccv3`），SHA-256 `BEF169A8152B7F3F27293060FC6EA539763B733795F9E76B86C731332BF0B4D0`
- **静态安全与质量门禁（`npm run validate`）**：**6/6 PASS**（`High=0`，全量隐私/密钥/LF 扫描通过，12/12 EJS 渲染通过且 `0005`~`0008` 4/4 空闲 0-Token，5k 字符 ReDoS 压测最大耗时 `0.16ms`）。
- **无损往返与确定性校验（`npm run verify`）**：**PASS**（双构建 JSON/PNG SHA-256 100% 一致，三方深比较 0 差异，只读蓝本 SHA-256 `56B83A8B...` 未受污染）。
- **自动化单测（`npm test`）**：**5/5 套件、30/30 用例 PASS**（`0` 失败、`0` 跳过，含角色格式 v1、开局与 Zod、控制台、小手机、正则安全与移动端 `position: fixed` 静态回归护栏）。

### 2. 隔离测试酒馆实机冒烟（`SillyTavern 1.19.1`，`8123` 测试环境）
- **三轮闭环（Pass 1 -> Pass 2 -> Pass 3）共捕获、修复、Shift-Left 护栏沉淀并实机复验 9 项真实宿主问题**：
  - **4 项 ST 消息 `custom-` 类名前缀 / 自动回填 / CSS 级联问题**（Pass 1 发现 -> Pass 2 实机复验通过，并已在离线测试中固化 `applyStCustomClassPrefix()` 回归护栏）；
  - **5 项 ST 移动端 `html { transform: translateZ(0); height: 0 }` 导致的 `position: fixed` 塌陷问题**（Pass 2 发现 -> Pass 3 改为显式 `100vw`/`100dvh`/`50dvh`/`calc(100dvh - ...)` + `bottom: auto` 后实机复验通过，并已固化静态回归护栏与 `docs/framework-patterns-blueprint.md` 第 6.7 节规范）。
- **Pass 3 终验结果（导入 `dist/KinderSurprise-v0.1.0.png`，SHA-256 `BEF169A8...`）**：
  - 干净导入无串扰：24 条世界书、12 条局部正则（原生放行提示，零静默篡改）、5 条酒馆助手脚本全部正常加载；
  - 桌面端（`1440×900`）与移动端（`390×844`）全链路 **100% PASS**：开局大厅建档锁楼、角色格式 v1 双轨装备自动水合（露娜 Track 2 / 凯尔 Track 1 + 阶段差异剥离 + 双形态切换）、4 标签状态栏、剧情/世界书控制台、奇趣终端 7 大应用（草稿持久化、接取委托、盲盒概率调参持久化与抽卡结算）全部正常；
  - 健康指标：`0` 角色卡/MVU/Zod 控制台报错、`0` 断图、`0` 横向溢出；测试结束后已彻底关闭测试酒馆与浏览器进程（`8123` 端口确认关闭）。

### 3. 明确标注的未实测边界
1. **未实测真实外部/付费 LLM 对话回合**：本次隔离实机测试刻意未触发外部 LLM 生成，因此尚未在实机上观测 AI 输出 `<JSONPatch>` 后的多轮实机 MVU 增量回放（相关逻辑目前由离线单测覆盖）。
2. **未在用户个人主力 SillyTavern 实例中实测**：仅在独立隔离测试实例 `SillyTavern 1.19.1` 完成验证。
3. **未在实体手机真机浏览器实测**：移动端响应式目前通过 Chromium `390×844` 视口实测，尚未在实体 iOS Safari / Android Chrome 上复验。

## Stage 2 下一步计划
1. **接入首批正式作品世界卡带**：基于 `../../other/work-libraries/` 原作资料库，按 `docs/framework-patterns-blueprint.md` 与 `docs/character-format-spec.md` 规格，蒸馏制作并挂载首个正式世界卡带（世界注册模块 + 模块化世界书），视需要保留或卸载 `demo-hub`。
2. **自定义封面与实机多轮联调**：按需替换默认无版权占位封面 `src/card/cover.png`，并在个人主力 SillyTavern 实例中开展真实 LLM 多轮剧情推进、MVU 变量更新回放与实体手机端体验校验。
