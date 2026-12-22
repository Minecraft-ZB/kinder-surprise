# 健达奇趣蛋（kinder-surprise）项目规则

- **项目定位**：面向 SillyTavern 的多世界观可插拔 V3 工程角色卡框架（`KinderSurprise`），采用单一世界注册表（`src/registry/`）与模块化世界书/脚本架构，内置可卸载验证世界 `demo-hub`（奇趣试验场），按需接入外部原作资料库（位于本地上级 `../../other/work-libraries/`，不随本仓库提交）。
- **沟通风格**：全程中文大白话，先说结论、取舍和影响，再给依据与下一步。
- **单一进度账本**：所有阶段进度与交接只写 `NEXT.md` 一份，每次完成阶段后同步更新。
- **工程结构与校验入口**：
  - `src/card/`（CCv3 卡壳与无版权封面）、`src/registry/`（单一权威世界注册表）、`src/worldbook/`（核心系统 + 世界卡带）、`src/regex/`（12 条 ReDoS 安全正则）、`src/ui/`（状态栏壳与局部正则模板）、`src/scripts/`（5 条 Tavern Helper 脚本与 `shared/` 共享模块）。
  - 每次改动后使用 `npm run build`、`npm run validate`、`npm run verify`、`npm test`（或一键 `npm run check`）完成构建、安全门禁、无损往返与单元测试。
  - 架构规范详见 `docs/framework-patterns-blueprint.md` 与 `docs/character-format-spec.md`。
- **硬红线**：
  1. 蓝本快照 `blueprint-snapshot/` 与只读参考卡目录（`../xenoblade-world/`）**严格只读**，严禁修改或覆盖原卡任何文件，亦严禁在 `src/` 中残留任何第三方作品资产或外链图片。
  2. 遵循最简可维护原则与前端安全铁律：`00_mvu_loader.js` 保持单源 MagVarUpdate；UI 禁止 `innerHTML`/`eval`/`new Function`；禁止静默篡改宿主 `character_allowed_regex`；局部 CSS 一律使用 `.ks-*` 前缀隔离。
  3. 严禁在源码、世界书、配置或文档中写入任何密码、API Key、Token 或本地隐私路径（如用户主目录绝对路径）。
  4. 自动化构建/校验通过 ≠ 真实可用；涉及酒馆导入、开局页、MVU/Zod 变量、状态栏与小手机交互时，必须区分离线检查与真实酒馆实测证据。
- **双对话分工**：
  - 开发施工对话负责拆解设计、写源码、打包校验与测试；
  - 策划总管对话保持严格只读（不改源码），负责翻译汇报、讨论设定与产出清晰改动单。
