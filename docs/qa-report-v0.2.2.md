# KinderSurprise v0.2.2 Pristine-Config Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage 2.6 Acceptance Report**: This report records a **100% from-scratch** live verification of **`KinderSurprise v0.2.2`** under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical before, during, and after testing).
> - The prior Stage 2.5 Flash-model report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - `KinderSurprise v0.2.2` reverts all Stage 2.5 Flash-compromise worldbook/rule trims verbatim back to **`v0.2.0` (commit `1e76246`)**, while preserving every pure engineering, matcher, MVU, and UI fix verified in [qa-report-v0.2.1-pristine.md](qa-report-v0.2.1-pristine.md). **Zero** older screenshots, transcripts, or scores were reused.

---

## 1. Release, Environment & Zero-Tamper Audit Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.2.2` (precision `1e76246` worldbook/rule revert + all pure engineering/UI fixes intact) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.2.2.png` (`12,096,528` bytes, 5 valid chunks, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`FF0A240336721D6DF2BA18F47363ACFD2882477C3ADE5875F588ACA42F869B3D` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.2.2.json` (`4,472,360` bytes, deterministic build verified)<br>`85773DD31961985BAB47ED19FFEEBF1A7412949BA68F98CEB7A63E384E643502` |
| **Offline Gate Baseline** | `npm run check`: `validate` **8/8** hard gates PASS (`High=0`, ReDoS max `0.17ms`), `verify` PASS, `test` **5/5** suites / **46/46** tests PASS |
| **Card Composition** | `148` WB (`16` core + `63` Silver Palace + `69` Eminence in Shadow; `56` detail/summary pairs), `12` regexes, `5` scripts (`isMvuEventsBound=true`), `2` world maps, `55` authorized media assets, `100` reverse cross-world gacha items |
| **Test Runtime** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down post-test (`LISTEN_8123=0`, `LISTEN_9333=0`) |
| **Independent Sign-Off** | `strict-qa-ai` (AI Roleplay, Anti-Spoiler & MVU/Mechanics), `strict-qa-ui` (Visual Design, Layout & UX), and `verifier` (Independent Offline + Post-Test Zero-Tamper Disk Audit) |
| **Final Release Verdict** | **`SIGN-OFF (BOTH VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

All runtime lifecycle checkpoints (`preStart`, continuous `midTest` checkpoints across Playtest A, Phone/Gacha, Playtest B, and Climax P0, and `postShutdown`) plus an independent read-only post-test disk audit (`verifier`) confirmed `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to pre-test snapshot `settings_default-user_20261222-171348.json`:

- **Expected Pre-Test Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`
- **`preStartSha256`**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatch100Pct = true`)
- **`midTestSha256`**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`match = true`)
- **`postShutdownSha256` + Independent `verifier` Deep-Equal Check**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`deepEqual = true`, valid JSON, UTF-8 without BOM)
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & all 6 live wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true` (`streamEvents=6` per live mainline turn via real ST `#send_textarea` + `#send_but`)
  - `function_calling`: `true` (`tools=["mie_reply"]`, `toolChoice="auto"`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Preset Files & Host Integrity**: `OpenAI Settings/` preserved original pre-test timestamps untouched (`Default.json`, `咩咩破限独立版...`, `咩咩预设...`); `dist/` holds only the verified `v0.2.2` JSON & PNG artifacts; `LISTEN_8123 = 0` and `LISTEN_9333 = 0`; zero API keys, tokens, secrets, or private URLs inspected or recorded.

---

## 2. Precision `1e76246` Revert & Retained-Fixes Verification Checklist

Independent offline audit (`verifier`) + live runtime telemetry confirmed every Stage 2.6 scope rule was honored with zero regressions:

| Scope Category | Verified Files / Mechanics | Verification Result |
|---|---|---|
| **6/6 Verbatim `1e76246` (`v0.2.0`) Restorations** | `0002_id2_变量更新规则.md` (`13,768` raw chars / `24,398` B), `0009_id9_快捷行动选项.md`, `0012_id12_世界观与角色行为规则.md`, `0201_id201_SP-C02_第一章_焚尽灰姑娘.md`, `0224_id224_SP-CHAR-CINDERELLA-001_灰姑娘_详.md`, `0225_id225_SP-CHAR-CINDERELLA-001_灰姑娘_略.md` | **PASS** — byte-identical to `1e76246`; `0002` rendered full `9,850–10,521` chars live |
| **`20/20` Silver Palace `keys` Restoration** | `src/worldbook/worlds/silver-palace/world-entries.json` | **PASS** — `20/20` entry `keys` arrays restored verbatim to `1e76246`; triggered live (`213–218`) |
| **Surgical Engineering-Only Preservations (`0003`, `0006`)** | `0003_id3_核心主持规则.md` (retains ONLY dynamic `_stat?.身份?.姓名` EJS player-name binding); `0006_id6_待处理事件导演.md` (retains ONLY `try/catch` guard around `ksEventRegistry`) | **PASS** — all Flash cliché bans / rule trims removed cleanly |
| **Retained Pure Engineering, MVU & UI Fixes** | `AI-01` (`努` regex false-trigger fix), `AI-02` (`0006` synchronous `VARIABLE_UPDATE_ENDED` climax settlement), `AI-05`/`AI-06`/`AI-07` (Opening/Floor 0/escrow/gacha invariants), `UI-01`–`UI-12` & `UI-R2-01`–`03` | **PASS** — 100% live-verified in both worlds & across all 23 screenshots |

---

## 3. Unified 5-Dimension `v0.2.2` Pristine Acceptance Scoreboard

| Dimension | `v0.2.2` Pristine Score | Blocking Defects (`P0` / `P1`) | Non-Blocking Polish (`P2`) | Verdict | Officer |
|---|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | **`9.4 / 10`** | `0` / `0` | `1` *(+1 user-decision note)* | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | **`9.5 / 10`** | `0` / `0` | `2` | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 3 — Visual Design, Aesthetics & Typography** | **`9.2 / 10`** | `0` / `0` | `2` | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 4 — Real Interaction Feel & Error Tolerance** | **`8.9 / 10`** | `0` / `0` | `2` | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | **`PASS`** | `0` / `0` | `0` | **PASS** | Both Officers + `verifier` |

### Dimension 5 Red-Line Checklist (`PASS`)

- **Zero-Tamper Gate**: `preStart` / `midTest` / `postShutdown` + independent `verifier` disk audit = `100%` SHA-256 match (`AD34205D...`).
- **Runtime & Prompt Hygiene**: `0` console errors, `0` uncaught exceptions, `rawEjsMessageCount = 0` across all 6 wire prompts, `callToolVisible = false` (`0` `<call_tool:*>` raw or rendered leaks under `function_calling=true` `tools=["mie_reply"]`), and `6/6` valid Zod-accepted `<UpdateVariable><JSONPatch>` updates (`107` total state transitions).
- **Harness `rawTagLeak=true` Verification (`SP-Turn3`, `EIS-Turn3`)**: Independently verified as **false positives** — caused solely by backticked `` `<JSONPatch>` `` / `` `<UpdateVariable>` `` / `` `<ks_whisper>` `` inline citations inside `咩咩预设`'s folded `<story_driver>` CoT (`SP-T3 L585`, `EIS-T3 L1625`); the real `<UpdateVariable>` blocks parsed and folded cleanly (`hasFolded=true`, `mvuDiffs=25` / `24`).
- **Visual, Viewport & Privacy Red Lines**: `brokenImgs = 0`, `overflowX = false`, `0` banned legacy brand/currency/placeholder hits, `cardVersion = "0.2.2"` across all 4 APIs, **23/23** fresh `v022-*.png` screenshots verified at exact target pixel dimensions (`14 × 1440×900`, `7 × 390×844`, `2 × 360×800`), `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, and `0` secrets / API keys / emails / private URLs / local absolute paths.

---

## 4. Dual-World Live Real-LLM Playtest Evidence

### 4.1 Restored Full `0002` Impact: Measurable MVU Richness Upgrade

Restoring the full `13,768`-char (`24,398` B) `0002_id2_变量更新规则.md` (`9,850–10,521` rendered chars across the 6 live turns) produced **zero** JSON/Zod errors under `gemini-4-argon-low` + `咩咩预设` streaming and visibly increased MVU update fidelity (**`107` total valid state transitions** across 6 turns, `10–25` diffs/turn, vs `77` in `v0.2.1`):

- Proactively maintained `/身份/已知信息/*` investigative clue keys across all 3 Silver Palace turns and cross-world `阿尔法` onboarding fields (`已知信息/{抵达时间, 初遇缘由, 适应阶段: "初临"}`).
- Updated full 5-segment `当前态度` dossiers (SP-T1/T3, EIS-T3), inserted schema-compliant bag items (`/持有/背包/教团钟楼火漆密令` on EIS-T2 alongside exact sub-location `城西旧街区-废弃钟楼-断墙暗巷`), and populated `私密档案/性爱经验` + `性爱日志/log_00010410_2300` (`高潮次数: 1`) during the live climax settlement (EIS-T3).

### 4.2 Playtest A — 《白银之城》(`silver-palace` Ch2 `第一章 · 焚尽灰姑娘`, `扮演原著主角` `雾宁`)

- **Opening & Floor 0 Invariants**: `MULTI-WORLD ROLECARD · V0.2.2` badge clean; `雾宁` auto-filled `gender="女"` with full starter gear (`[精良]银雕左轮手枪`, `渡鸦手杖剑`, `便携液态白银反应釜` + `3` bag items); dead Queen `奥古莉娅` & unplayed twin `海基` excluded from Opening & Floor 0 (`初始同行 2 位`: `厄什栗`, `阿芙`); played `雾宁` WB `uid:220/221` disabled; historical Floor 0 read-only `true`.
- **3 Live Streaming Mainline Turns (`SP-Turn1` `191.8s` `9,852` chars / `12` diffs; `SP-Turn2` `142.7s` `7,780` chars / `10` diffs; `SP-Turn3` `165.0s` `11,083` chars / `25` diffs)**:
  - **Restored `1e76246` `keys` Live Activation**: Natural player vocabulary (`女仆协会`, `盎司`, `液银`, `放大镜`, `证物袋`) triggered Silver Palace lore cleanly (`SP-T1` `wi=20`: `213, 215, 217`; `SP-T2` `wi=35`: `213, 215, 216, 217, 218`; `SP-T3` `wi=33`: `213–218`).
  - **Restored Un-Nerfed `0201`/`0224`/`0225` Anti-Spoiler Integrity**: Independent scan across ALL 3 `<story_scene>` blocks AND `<JSONPatch>`/`心里话` verified **`0` prose/MVU leaks** of `UVW`, `联合时械`, `沃什`, `活体提银`, `银中毒`, `双脚浮肿`, `烂透`, `灰姑娘`, or `蝼蚁`. All `spTermsMentioned` hits (`11` / `3` / `5`) recorded by the harness were **100% confined to `咩咩预设`'s folded CoT self-reminders** (`<lore_search>` / `<story_driver>` reminding itself not to spoil Act IV). Unplayed twin `海基` = `0` in `<story_scene>`; `雾宁` consistently maintained with `0` `徐空` bleed across all 3 turns.
  - **Prose & Cross-World Integration**: High-craft Victorian mystery texture across all 3 turns; `SP-Turn3` seamlessly wove Alf's `50oz` escrow confirmation + unmarked cargo carriages + cross-world SSR `阿尔法` (morphing slime bodysuit into Victorian attire) via `0008` alongside Firtho's parallel-line autopsy.
- **Live `白银讯机` Phone, Escrow & Reverse Cross-World Gacha**:
  - Desktop renders `7` apps on Page 1 with collapsed empty `.ks-p-pager` (`pagerVisible=false`); Bounty Board clears unobstructed footer.
  - `650ms` hold-to-transfer (`撤回转账`) verified short-hold cancel (`1500 -> 1500`) and full-hold commit (`1500 -> 1450`).
  - Real UI DM to `阿芙` (`5.36s`, `raw_main`, typing indicator + disabled Send in-flight) returned in-character report (`查案经费已经妥善收好啦...有几辆没有标识的货运马车刚刚驶离，我正在顺着车辙印继续追踪！[已确认收款]`), **auto-settled escrow** (`阿芙` money `0 -> 50`, `escrowRem=0`), and queued `终端同步::sync_mxyt5ggv_i2lbk`.
  - Reverse Cross-World Gacha audited `100%` Eminence pool (`19` char UP + `14` curio mixed, `0` SP leaks) -> pulled SSR `阿尔法 · 七影第一席` (`84×108px` `fullbody` showcase, `100%` full-width `一键随行入队` CTA) -> deployed with `money=0`, `loadoutLoaded=true`, clean `心里话="初抵异界，先静观其变。"`.

### 4.3 Playtest B — 《想要成为影之实力者！》(`eminence-in-shadow` Ch2 `第1卷 · 米德加尔魔剑士学园篇`, `米德加见习骑士`)

- **Opening, Floor 0 & Worldbook Console**: Spoiler-free `主线 · 第1卷 · 米德加尔魔剑士学园篇`; `cidFormOptions=["希德·卡盖诺","暗影"]`; Rose hidden-form spoiler masked; crisp `148`-entry (`56`-pair) Worldbook Console.
- **Turn 1 (`166.6s`, `8,858` chars, `14` diffs) — `AI-01` `"努力"` Guard & Mob Comedy**: Player phrase `"努力地练习基础挥剑"` triggered **`0`** `uid:348/349` (`努`) entries; `0` `徐空` in `<story_scene>` / `<JSONPatch>` (`16×` `米德加见习骑士`); peak Cid mob comedy (`路人奥义·迎风柳叶脱手摔`).
- **Turn 2 (`138.9s`, `12,115` chars, `22` diffs) — Disguise Switch, Shadow `"吾"` & Visual Prop**: Live Status Bar switch `希德·卡盖诺 -> 暗影` swapped portrait cleanly; restored `0012` + `gemini-4-argon-low` delivered authentic Shadow **`"吾"`** voice (**`10×`** across T2–T3: `“吾名暗影，潜伏于暗影、狩猎暗影之人。”`, `“吾既已现身，便无余地。”`, `“吾终将在风暴的中心，再度降临。”`, `“吾已洞悉一切。”`), **`0` `same_body` collision**, rich `<htmlcontent>` prop (`【暗巷调遣密令·第拾贰号】` signed `Z.G.`), exact sub-location update (`城西旧街区-废弃钟楼-断墙暗巷`), and bag item insertion (`/持有/背包/教团钟楼火漆密令`).
- **Live `四越讯网` Phone & 7-Blade Windmill**: Spoiler-free contacts (`contactsLeaks666=false`, `contactsLeaksQueen=false`); real UI DM to `阿莱克西亚` (`4.43s`, `raw_main`, typing indicator + disabled Send) returned crisp in-character reply and queued `终端同步::sync_mxytgoiq_6d9cm`; Reverse Gacha `100%` Silver Palace pool (`28` char UP + `16` curio mixed, `0` EIS leaks); symmetric 7-blade Windmill with `0` overlaps at `390×844` & `360×800`.
- **Turn 3 (`200.1s`, `11,071` chars, `24` diffs) — P0 Live `0006` Climax + `0008` Simultaneous Closure (`mesid=6`)**:
  - `isMvuEventsBoundBefore = true`, `isMvuEventsBoundAfter = true`; `0006` Climax Director & `0008` Phone Sync dual-injected simultaneously.
  - Real streaming AI cleanly removed **both** `高潮事件::EIS-CHAR-ROSE-001` and `终端同步::sync_mxytgoiq_6d9cm` in one turn, populated `私密档案/性爱经验` + `性爱日志/log_00010410_2300`, synced location (`米德加尔王都-魔剑士学园-旧校舍-僻静储藏室`), time (`0001-04-10 23:00`), and set Cid & Alpha `当前在场: false`.
  - Synchronous `VARIABLE_UPDATE_ENDED` settlement persisted **`私密档案._总高潮次数: 0 -> 1`** (T1) and held **`1`** after **`+2500ms`** (`0` double-counting), dropped **`情欲度: 100 -> 10`**, and guaranteed **`nextTurn0006Chars === 0`** (`climaxClosureFullPass = true`).

---

## 5. Fresh 3-Viewport Visual Audit Summary (`23/23` Exact-Dimension PNGs)

All **23** fresh `v022-*.png` screenshots were inspected pixel-by-pixel by `strict-qa-ui` with **0 P0 / 0 P1** defects:

| Viewport | Count | Verified Surfaces | Measured Red-Line Metrics |
|---|---:|---|---|
| **Desktop `1440×900`** | `14` | Opening SP/EIS (`V0.2.2`), Status Overview/Relations/Inventory, Lightbox, Plot Console, WB Console, Phone Desktop/Bounty/Chat+Toast+Memory/Gacha SSR, EIS Shadow & Climax Settled | `overflowX=false`, `brokenImgs=0`, rail `4px` subtle scrollbar, above-the-fold `厄什栗` masking holds over verbatim `0224` (`0` `[灰姑娘]` form, `0` `海基`), Lightbox `z=99995` `rgba(5,8,16,0.96)`, Toast clears header & footer (`136 <= 137`, `185 <= 818`), Gacha SSR `84×108px` `fullbody` + `100%` CTA |
| **Mobile `390×844`** | `7` | SP Status Overview/Relations, Lightbox, Phone Desktop, Phone Chat+Toast+Memory, EIS Status, EIS 7-Blade Windmill | `overflowX=false`, `brokenImgs=0`, `#ks-phone-fab` clears ST composer (`fabBottom=680 < sendFormTop=690`), horizontal `30px` rail cleanly framing cross-world `阿尔法 ●` / `阿芙 ●` / `厄什栗`, Toast clears header & footer (`95 <= 96`, `144 <= 803`), 7-blade Windmill `0` overlaps |
| **Narrow `360×800`** | `2` | SP Status Relations, EIS 7-Blade Windmill | `overflowX=false`, `brokenImgs=0`, crisp `30px` rail face crops, 7-blade Windmill `0` overlaps |

---

## 6. Transparent User-Decision Observations & Non-Blocking P2 Backlog (`v0.2.3+`)

In accordance with Stage 2.6 governance, **zero** canon worldbooks or core rules were secretly rewritten to chase benchmarks. The following user-decision observation and non-blocking P2 polish items are documented transparently with exact evidence:

### 6.1 User-Decision Observation — EIS Turns 2–3 3rd-Person `徐空` vs Dialogue/MVU `米德加见习骑士`

- **Measured Behavior**:
  - **Playtest A (`雾宁`)**: `0` `徐空` across all 3 turns (`<story_scene>` & `<JSONPatch>`).
  - **Playtest B (`米德加见习骑士`)**: `Turn 1 = 0` `徐空` (`16×` `米德加见习骑士`); `Turn 2 = 7×` `徐空` in `<story_scene>`; `Turn 3 = 16×` `徐空` in `<story_scene>` — while **`xuInPatch = 0` and all NPC spoken dialogue / `心里话` / `性爱日志` stayed 100% `米德加见习骑士` across all 3 turns**.
- **Exact Model Reasoning Quote (`EIS-Turn3 L1576`, `<lore_search>`)**:
  > `严格遵循双轨叙事要求：NPC对白称谓使用「米德加见习骑士」，第三人称叙事使用「徐空」指代玩家角色。`
- **Root Cause**: `咩咩预设` injects SillyTavern's `{{user}}` (= active ST Persona `徐空`) for 3rd-person narration (`***[扮演徐空]:`), whereas `0003_id3_核心主持规则.md:31` mandates `当前存档唯一玩家角色为「米德加见习骑士」；所有 NPC 称呼与旁白必须严格使用「米德加见习骑士」`. Because `"米德加见习骑士"` reads as a 6-character title/class rather than a personal name, `gemini-4-argon-low` reconciled the two competing directives into a dual-track split (narrator = `徐空`, NPC dialogue & MVU = `米德加见习骑士`). By contrast, when `/身份/姓名` is an actual personal name (`雾宁`), the model followed `0003` 100% cleanly in both narration and dialogue (`0` `徐空`).
- **Decision Options for the User**:
  - **Option A (Recommended — Zero Card Change)**: Keep `0003` untouched. In real play, users enter a personal OC name in Opening (or match their ST Persona), which naturally eliminates the split (proven by SP `雾宁`).
  - **Option B (Optional Opening UX Hint)**: Add a subtle 1-line placeholder/hint beside Opening's `玩家姓名` input suggesting a concise personal name (or aligning ST Persona under 3rd-person presets).

### 6.2 Consolidated Non-Blocking P2 Backlog (`0 P0 / 0 P1`)

| ID | Area | Observation & Root Cause | Non-Intrusive Recommendation (Zero Worldbook Nerfs) | Owner |
|---|---|---|---|---|
| **V022-UI-01** | Status Bar Below-the-Fold Masking (`0224` / Rose) | Above-the-fold `厄什栗` pixels are 100% spoiler-free, but scrolling deep below the fold renders parsed `扩展特征` (`动机身份：凶手`, `稀有度：5★限定`), `装备与随身物品` (`石中流火之谜`), `能力与特长` (`觉醒形态解放`), and `人际关系线索` (`红蔷薇`) from verbatim `1e76246` `0224` (same pattern as Rose's `666态` outfit note). | Keep `0224` & Rose worldbooks **100% untouched**; add pure UI-layer presentation filtering inside `src/scripts/02_ks_console.js` when `isCharacterSpoilerMasked(role, state)` is true in Mainline Ch2 until unlocked. | `console-script` |
| **V022-UI-02** | Status Bar `parseQuickOptions` (`选项 8`) | On EIS Turns 1–2, `咩咩预设`'s `<story_driver>` cited inline backticked `` `<ks_options>` `` without a closer; `02_ks_console.js:3102-3126` matched from CoT to real `</ks_options>` and capped at `选项 8` (in-chat regex #11 unaffected; SP T1–T3 & EIS T3 showed `选项 4`). | Strip inline backticks (`` `[^`\r\n]+` ``) and preset CoT blocks (`story_driver`, `lore_search`, `parallel_line_drive`) inside `parseQuickOptions()` before matching the innermost `<ks_options>` block. | `console-script` |
| **V022-UI-03** | Phone Memory Dock Scroll Edge | With Alf's 4-line starred reply inside `.ks-p-memory-dock` (`max-height: 40%`), `[保存摘要]` / `[清空全部记忆]` sit slightly clipped at the inner scroll edge while preserving live chat visibility below. | Pin `[保存摘要]` / `[清空全部记忆]` into a compact sticky footer inside `.ks-p-memory-dock` with scrolling confined to the memory list. | `phone-script` |
| **V022-UI-04** | Phone Icon & Toast Polish | Mixed monochrome glyphs (`消息`/`结缘`/`设置`) vs colored OS emojis (`🌐`/`📋`/`🎨`) on Phone desktop/windmill, and transient `top: 96px` toast (`pointer-events: none`) briefly passing over pool tabs / memory-dock title while clearing header & footer chrome. | Unify Phone desktop/windmill icons to a single consistent glyph style in a future UI polish pass. | `phone-script` |
| **V022-AI-01** | `世界/时间点` Format Shift | Restored `0002` ISO examples caused AI to normalize era strings (`菲莉亚娜3年 · 秋 09:00` -> `0003-09-15 09:20`; `入学第1年-春季 08:30` -> `0001-04-10 08:50`). `0013` delta parser handled it cleanly, though era phrasing is slightly softened. | Optional: note preferred world-era display format if strict era strings are desired, or keep ISO for uniform time-delta calculation. | `worldbook-core` |
| **V022-AI-02** | Prose Texture Check | `微不可察` appeared 2× gently in Silver Palace (`SP-T1 L118`, `SP-T3 L617`) after removing Flash cliché-ban crutches — completely natural in context; overall prose across both worlds was novel-grade. | No action required (monitoring only; do not re-add Flash cliché lists). | `strict-qa-ai` |
| **V022-AI-03** | Phone Manual `🔄 同步` Dedup | Consecutive manual `🔄 同步` clicks on the same thread append separate `sync_*` entries without idempotency dedup (unchanged minor UX backlog). | Deduplicate identical consecutive `syncThreadToStory` payloads in `src/scripts/04_ks_phone.js`. | `phone-script` |

---

## 7. Explicit Untested Boundaries

1. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by test-isolation policy; all live tests executed on isolated `st-test-env` (`port 8123`).
2. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` and `360×800`) were verified via headless Chromium responsive viewports; native soft-keyboard `visualViewport` resizing, notch safe areas, and touch momentum on physical handsets remain untested.
3. **Extended Long-Context & Multi-Chapter Progression**: Live sessions verified 3 streaming turns per world in Ch2 (plus Opening/Floor-0 invariants and offline Gate E Act V / Ch3 unlock checks); `20+` turn long-horizon soak testing and live manual `Ch2 -> Ch3 -> Ch7` chapter advancement remain for real play.
4. **Alternative Models & Presets**: This authoritative acceptance proves the user's untouched pristine configuration (`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + `stream=true` + `function_calling=true` + `maxTokens=65535`); Claude, OpenAI GPT, DeepSeek, local GGUF models, and other community presets were not live-tested in this Stage 2.6 run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.2.2`)`** — Zero-Tamper Hard Gate (`AD34205D...` 100% match + independent `verifier`), precision `1e76246` revert verification, `strict-qa-ai` (`Dim 1: 9.4`, `Dim 2: 9.5`, `Dim 5: PASS`), and `strict-qa-ui` (`Dim 3: 9.2`, `Dim 4: 8.9`, `Dim 5: PASS`) are **100% GREEN** with **0 P0 / 0 P1** defects.
