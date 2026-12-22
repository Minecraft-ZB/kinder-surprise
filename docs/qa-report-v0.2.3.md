# KinderSurprise v0.2.3 Pristine-Config Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage 2.7 Acceptance Report**: This report records the complete Round 1 -> Round 2 live acceptance verification of **`KinderSurprise v0.2.3`** under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical before, during, and after both rounds).
> - **Frozen Worldbook & Regex Guarantee**: `KinderSurprise v0.2.3` is a **pure script/UI/UX release** built strictly on top of `v0.2.2` ([qa-report-v0.2.2.md](qa-report-v0.2.2.md)), with **`git diff -- src/worldbook/ src/regex/` = `0` lines** (`148` worldbook entries & `12` regexes byte-identical to `v0.2.2`).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.

---

## 1. Release, Frozen-Source & Zero-Tamper Audit Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.2.3` (Stage 2.7 Opening Lobby, Console Toolbars & Pure UI Masking/CoT Upgrades — Round 2 Final Build) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.2.3.png` (`12,401,088` bytes, 5 valid chunks, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`F1E1AF5141AD062B76F788EF9A5D432B7A910D8FA3C68B9369CE9A32410705EA` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.2.3.json` (`4,586,569` bytes, deterministic dual-build verified)<br>`84A5AEC077E9AD3B95434C38406AE30E9D129EA1423ECD6F18363F4F36A315ED` |
| **Frozen Source Proof** | `git diff -- src/worldbook/ src/regex/` = **`0` lines**; `git status --short -- src/worldbook/ src/regex/` = **empty** (`148` WB entries & `12` regexes 100% untouched; `0224` `3,757` B & `0346` `3,938` B verbatim) |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift); `npm run check`: `validate` **8/8** hard gates PASS (`High=0`), `verify` PASS, `test` **5/5** suites / **53/53** tests PASS (`8` parser, `14` opening/zod, `14` console, `8` phone, `9` regex/security; `0` fail, `0` skip) |
| **Card Composition** | `148` WB (`16` core + `63` Silver Palace + `69` Eminence in Shadow; `56` detail/summary pairs), `12` regexes, `5` scripts (`isMvuEventsBound=true`, 4 APIs `v0.2.3`), `2` world maps, `55` authorized media assets, `100` reverse cross-world gacha items |
| **Test Runtime** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down after both rounds (`LISTEN_8123=0`, `LISTEN_9333=0`) |
| **Independent Sign-Off** | `strict-qa-ai` (AI Roleplay, Anti-Spoiler & MVU/Mechanics), `strict-qa-ui` (Visual Design, Layout & UX — Round 1 VETO -> Round 2 LIFTED), and `verifier` (Independent Post-Test Zero-Tamper & Frozen-Source Disk Audit) |
| **Final Release Verdict** | **`SIGN-OFF (BOTH VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage 2.7 live test rounds (**`7/7`** logged Round 1 checkpoints: `preStart`, `after_import`, `part1_start`, `part1_end`, `part2_start`, `part2_end`, `postShutdown`; **`5/5`** logged Round 2 checkpoints: `preStart`, `after_import`, `r2_start`, `r2_end`, `postShutdown`) plus independent read-only post-test disk audits by `verifier` after both rounds, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to pre-test snapshot `settings_default-user_20261222-171348.json`:

- **Expected Pre-Test Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`
- **Round 1 (`7/7` checkpoints) & Round 2 (`5/5` checkpoints)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatch = true`)
- **Independent `verifier` Deep-Equal Disk Audit (Post-R1 & Post-R2)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`deepEqual = true`, valid JSON, UTF-8 without BOM)
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true` (real ST frontend `#send_textarea` + `#send_but` auto-send streaming)
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Host & Privacy Integrity**: `OpenAI Settings/` timestamps untouched; `XenobladeWorld` preserved intact; `LISTEN_8123 = 0`, `LISTEN_9333 = 0`; zero API keys, tokens, secrets, emails, or private URLs read or logged.

---

## 2. Unified 5-Dimension Stage 2.7 (`v0.2.3`) Scoreboard

| Dimension | Round 1 Score | Round 2 Final Score | Blocking Defects (`P0` / `P1`) | Non-Blocking Polish (`P2`) | Final Verdict | Officer |
|---|---:|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | `9.5 / 10` | **`9.5 / 10`** | `0` / `0` | `0` *(R1 P2s closed)* | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | `9.6 / 10` | **`9.6 / 10`** | `0` / `0` | `0` | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 3 — Visual Design, Aesthetics & Typography** | `7.4 / 10` *(VETO)* | **`9.3 / 10`** | `0` / `0` *(3 P1 closed)* | `1` (`V023R2-UI-01`) | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 4 — Real Interaction Feel & Ergonomics** | `8.2 / 10` *(VETO)* | **`9.3 / 10`** | `0` / `0` | `0` | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | `PASS` | **`PASS`** | `0` / `0` | `0` | **PASS** | Both Officers + `verifier` |

### Dimension 5 Red-Line Checklist (`PASS`)

- **Zero-Tamper & Frozen Source**: `12/12` combined runtime SHA-256 checkpoints + dual independent `verifier` audits = `100%` match (`AD34205D...`); `git diff -- src/worldbook/ src/regex/` = `0` lines.
- **Runtime & Security Stability**: `0` console errors, `0` uncaught exceptions, `wireRawEjsCount = 0`, `callToolVisible = false` (`0` `<call_tool:*>` raw/rendered), `0` `innerHTML`/`outerHTML`/`eval`/`new Function`/`window.confirm`/`window.prompt`, `0` host-setting mutations, and XSS URL protocol blocking (`javascript:` rejected).
- **3-Viewport Exact-Dimension Visual Coverage (`23/23` Stage 2.7 PNGs)**: `14` Round 1 PNGs (`1440×900` ×6, `390×844` ×5, `360×800` ×3) + `9` Round 2 PNGs (`1440×900` ×4, `390×844` ×3, `360×800` ×2) — all `23/23` verified pixel-by-pixel with `overflowX = false`, `brokenImgs = 0`, `collapsedFixedCount = 0`, and `0` banned legacy brand/currency/placeholder tokens.

---

## 3. Stage 2.7 Feature Verification Matrix

| Feature Area | Live Real-Host Evidence (`v0.2.3`) | Verdict |
|---|---|---|
| **REAL Auto-Send Opening -> Streaming Turn 1 (`silver-palace` Ch2 `雾宁`)** | Clicked real UI `#ks-opening-lock` (`#ks-auto-send-switch=true`, empty `#send_textarea`, zero manual typing/sending) -> locked Floor 0, auto-sent `753`-char clean `buildOpeningPromptText()`, and streamed `10,079` chars in `132.7s` (`wi=22`, `mvuDiffs=10`, `4,125`-char `<story_scene>` + `<htmlcontent>` River Constabulary dossier + `<parallel_line>` Firtho autopsy). `0` Act I/II prose/MVU spoilers, `0` `徐空`, `0` live `海基` appearance (3-yr backstory only), `10/10` valid Zod diffs (`hasFoldedUpdateCard=true`). | **PASS** |
| **REAL Auto-Send Opening -> Streaming Turn 1 (`eminence-in-shadow` Ch2 `米德加见习骑士`)** | Clicked real UI `#ks-opening-lock` -> auto-sent `331`-char prompt and streamed `8,223` chars in `98.8s` (`wi=20`, `mvuDiffs=9`, `1,908`-char `<story_scene>` with Claire, Cid, Alexia, Rose, and Alpha in daytime Mitsugoshi cover). **`0` `徐空`** in `<story_scene>` & `<UpdateVariable>`, `0` clichés, `0` Vol 2+ spoilers (`武神祭学园选拔赛` is canon Vol 1), `9/9` valid Zod diffs. | **PASS** |
| **4 Custom Character Creation Blocks -> MVU & Prose Integration** | Filled `speechStyle` (`语调沉着简洁，习惯称同伴全名或职务`), `customOpeningScenario`, custom ability (`微尘痕迹辨析`), custom item (`银柄怀表` ×1), and custom relation (`阿芙`). Verified ALL persisted in MVU `stat_data` (`/身份/语言口音与称呼偏好`, `/身份/开局设定摘要`, `/身份/已知信息['初始关系·阿芙']`, `/能力/能力条目['微尘痕迹辨析']`, `/持有/背包['银柄怀表']`) coexisting cleanly with canon starter gear (`3` equip + `4` bag) AND organically woven into Turn 1 prose (pocket watch, rainy Morgue St. window + police dossier, gravel dust/newsprint ink deduction on Ashley's sleeve, Alf's accounting partner role). | **PASS** |
| **Cross-Chat Opening Preset Library & `一键套用上次开局`** | Full CRUD round-trip via in-panel modals (save `白银雾宁定制局 · 白银之城 · 第一章 · 焚尽灰姑娘`, mutate, restore `restorationOk=true`, export `.ks-opening-preset.json`, import toast `已导入 1 套预设：仅导入开局预设，不影响剧情进度`); brand-new chat `一键套用上次开局` restored full draft in `374ms` (`applyLastOk=true`), preset switch verified (`presetSwitchOk=true`). | **PASS** |
| **Opening Preview & Non-Empty `#send_textarea` Guard** | `#ks-opening-preview-toggle` rendered live spoiler-free preview (`matchesApi=true`; auto-appends trailing `。` in R2). With pre-existing user text in `#send_textarea`, clicking Lock opened in-panel confirmation modal (`替换输入栏现有内容？`); Cancel preserved user text verbatim, kept `chatNotSent=true`, expanded preview, and surfaced `#ks-opening-resend-prompt`. | **PASS** |
| **Top Read-Only Plugin Self-Check Bar** | Verified `4/4` healthy (`tavern-helper`, `mvu`, `worldbook-and-template`, `local-regex` `12/12`), collapsed 1-line green badge initially, clean expand/re-collapse, `zeroHostMutation=true`. | **PASS** |
| **Worldbook Console One-Click Batch Mode Switch** | `本世界全部简略` (`224=false, 225=true; 226=false, 227=true`), `本世界全部详版` (in-modal confirm `[data-ks-confirm-dialog="wb-batch-detail"]` with context warning -> `224=true, 225=false; 226=true, 227=false`), `本世界全部自动` (cleared overrides `[]`, restored on-stage `224` detail & off-stage `226/227` `红蔷薇` brief). Preserved detail-only `250`, isolated `defaultDisabled` `256` & inactive EIS `330/346`. | **PASS** |
| **Visuals Console Export / Import / XSS Block / Clear** | Mixed JSON import accepted valid HTTPS portrait URL & blocked `javascript:alert(1)` (`pureJsBlocked=true`); export contained external URLs only (`0` blob/local); `清空所有自定义外链` (in-modal confirm) preserved built-in dual-domain portraits intact; `清空本机图片缓存` (in-modal confirm) cleared IndexedDB cache cleanly. | **PASS** |
| **`V022-UI-01` Pure UI Below-the-Fold Masking (Zero WB Edits)** | `0224` (`3,757` B) & `0346` (`3,938` B) untouched. SP Ch2 `厄什栗` rendered `0` leaks (`动机身份：凶手`/`5★限定`/`石中流火之谜`/`觉醒形态`/`红蔷薇`) + `3` `随剧情推进解锁` badges; EIS Ch2 `萝丝` rendered `0` leaks (`666态`/`编号666`/`后期入庭后`/`后期流亡`/`赐予新生`/`拯救王国`/`至高救赎者`/`截至第6卷`) + `2` `随剧情推进解锁` badges. | **PASS** |
| **`V022-UI-02` `parseQuickOptions` CoT Fix (Live `咩咩预设`)** | **BOTH** SP Turn 1 and EIS Turn 1 had `allKsOptionsOpenTags=2` due to `咩咩预设`'s `<story_driver>` citing inline backticked `` `<ks_options>` `` without a closer; `v0.2.3`'s CoT/backtick strip + innermost match resolved exact **`4` options (`选项 4`)** on **2/2** live turns. | **PASS** |

---

## 4. Round 1 -> Round 2 Strict Defect Closure Log (`3 P1` + `6 P2` Closed)

Every Round 1 VETO defect and Round 1 P2 finding was fixed strictly in `src/scripts/01_ks_opening.js` and `src/scripts/02_ks_console.js` (zero `src/worldbook/` or `src/regex/` edits), locked with Shift-Left regression tests (`51 -> 53` tests, `53/53 PASS`), and verified in **9/9** fresh Round 2 exact-dimension screenshots:

| ID | Orig Sev | Round 1 Finding | Round 2 Fix & Independent Verification (`v023r2-*.png` + Shift-Left Test) | Status |
|---|---|---|---|---|
| **V023-UI-01** | **P1 (VETO)** | At `360px` narrow mobile, Opening Preset Bar buttons inherited `flex: 1` without `white-space: nowrap`, collapsing into 1-char vertical stacks (`保/存/为/新/预/设`). | Added `white-space: nowrap`, `flex: 1 1 auto`, and responsive 2-column mobile grid (`repeat(2, minmax(0, 1fr))`) in `01_ks_opening.js`. Verified **8/8** single-line buttons (`height=40px`, `uniqueLines=1`) in `v023r2-360-opening-presets.png` & `v023r2-390-opening-presets-custom.png`. | **CLOSED** |
| **V023-UI-02** | **P1 (VETO)** | In SP Ch2 Mainline, Visuals Console & WB Console leaked raw `灰姑娘` / `SP-CHAR-CINDERELLA-001` instead of masked `厄什栗`. | Routed both `openVisualsConsole` and `openWorldbookConsole` through shared spoiler-masked display-name helper & masked ID to `角色档案` in Mainline Ch2 (restored in Free Mode). Verified `0` `灰姑娘`/`CINDERELLA` leaks across `v023r2-1440/390-visuals-console.png` & `v023r2-390/360-wb-console.png`. | **CLOSED** |
| **V023-UI-03** | **P1 (VETO)** | Top-right modal `关闭` button wrapped into 2 vertical lines (`关`/`闭`) at `390px` & `360px`. | Added `white-space: nowrap; flex-shrink: 0` on `.ks-modal-header .ks-btn` & `min-width: 0; flex: 1 1 auto` on `.ks-modal-titles`. Verified crisp single-line `关闭` (`44×28px`, `lines=1`) across `1440px`, `390px`, `360px`. | **CLOSED** |
| **V023-UI-04** | P2 | `厄什栗` ability rendered identical `说明` & `现实作用` sentences back-to-back. | Deduplicated identical `现实作用` in `02_ks_console.js`; verified single clean sentence in `v023r2-1440-sp-roles-masked.png`. | **CLOSED** |
| **V023-UI-05** & **V023-AI-01** | P2 | Rose's Ch2 relationship card rendered raw `**` Markdown markers and late-arc `暗影` summary (`赐予新生`/`拯救王国`/`至高救赎者`/`截至第6卷`). | Stripped display-only `**` markers and expanded pure UI `MASKED_SPOILER_TEXT_RE` in `02_ks_console.js` (zero edits to `0346`). Verified `0` `**` & `0` late-arc leaks in `v023r2-1440-eis-rose-masked.png`. | **CLOSED** |
| **V023-UI-06** | P2 | Opening UI labels exposed internal MVU variable paths (`控制.跨作品启用`, `能力.能力条目`, etc.). | Replaced all internal MVU paths with plain player-facing Chinese copy (`exposedMvuPaths = []`); verified in `v023r2-1440-opening-presets-preview.png`. | **CLOSED** |
| **V023-UI-07** | P2 | In SP active world, WB & Visuals Consoles listed 28 inactive EIS rows above active Silver Palace rows. | Sorted active-world characters first in both consoles; verified `厄什栗`, `雾宁`, `海基`, `红蔷薇`, `雷可司` at top (`spSortedBeforeEis = true`) in `v023r2-1440/390-visuals-console.png` & `v023r2-390/360-wb-console.png`. | **CLOSED** |
| **V023-AI-02** | P2 | `buildOpeningPromptText()` omitted trailing `。` when user's `customOpeningScenario` had no ending punctuation. | Auto-appended `。` when trailing punctuation is absent without doubling existing punctuation (`scenarioAutoPeriod = true`, unit-tested). | **CLOSED** |

---

## 5. Remaining Non-Blocking P2 Polish Backlog (`v0.2.4+`, `0 P0 / 0 P1`)

| ID | Area | Observation & Concrete Recommendation | Owner |
|---|---|---|---|
| **V023R2-UI-01** | Rose Masked Relation Conjunction Trim | In `v023r2-1440-eis-rose-masked.png`, after masking the spoiler-bearing opening clause of Rose's `暗影` relationship line, the surviving second clause starts with a leading `却` (`却绝不知道他就是自己朝思暮想的希德同学。`). When the leading clause of a relationship entry is masked in `src/scripts/02_ks_console.js`, either mask the whole entry or trim leading `却` so no fragment remains (zero WB edits). | `console-script` |
| **V022-UI-03 / 04 & AI-03** | Inherited Minor Phone UX Backlog | Carried from `v0.2.2`: sticky footer buttons inside `.ks-p-memory-dock`, unifying colored OS emojis (`🌐`/`📋`/`🎨`) to monochrome glyphs on Phone desktop/windmill, and deduplicating consecutive identical manual `🔄 同步` clicks in `src/scripts/04_ks_phone.js`. | `phone-script` |

---

## 6. Explicit Untested Boundaries

1. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by test-isolation policy; all live tests executed on isolated `st-test-env` (`port 8123`).
2. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` & `360×800`) were verified via headless Chromium responsive viewports; native soft-keyboard `visualViewport` behavior, file-picker sheets on iOS/Android, and touch momentum on physical handsets remain untested.
3. **Round 2 Re-Test Scope (No Duplicate LLM Burn)**: Round 1 executed full live auto-sent real streaming turns in both Silver Palace and Eminence in Shadow; because Round 2 modified ONLY CSS/DOM display masking/sorting/punctuation (`0` changes to worldbooks, regexes, MVU schema, or auto-send protocol), Round 2 verified all 9 fixes live in real SillyTavern across `9/9` screenshots without re-running redundant LLM generations.
4. **Alternative Models, Presets & Multi-Chapter Long-Horizon Play**: This authoritative acceptance proves the user's untouched pristine configuration (`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + `stream=true` + `function_calling=true` + `maxTokens=65535`); other models/presets, multi-turn `20+` soak sessions, and live `Ch2 -> Ch3+` chapter transitions remain for real play.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.2.3`)`** — Zero-Tamper Hard Gate (`AD34205D...` 100% match across Round 1 & Round 2 + dual independent `verifier` audits), Frozen Source 0-Diff Proof (`src/worldbook/` & `src/regex/`), `npm run check` (`8/8` hard gates `High=0`, `53/53` tests PASS), `strict-qa-ai` (`Dim 1: 9.5`, `Dim 2: 9.6`, `Dim 5: PASS`), and `strict-qa-ui` (`Dim 3: 9.3`, `Dim 4: 9.3`, `Dim 5: PASS`) are **100% GREEN** with **0 P0 / 0 P1** defects.
