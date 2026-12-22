> [!CAUTION]
> **正式作废声明（VOIDED / INVALIDATED）**：本报告所记录的原 Stage 2.5 真机测试过程因在未经用户授权的情况下修改了测试酒馆 `st-test-env` 的模型、预设、流式开关、工具调用与回复上限配置，其全部测试结论、截图与 `SIGN-OFF` 签字**现已正式作废（VOIDED / INVALIDATED）**，严禁作为有效验收依据。后续所有真机验收必须严格在用户原样配置下从零重测并另行出具有效报告。
>
> 以下历史正文仅作审计留档保留，不具备任何放行或验收效力。

---

# [VOIDED / 已作废] KinderSurprise v0.2.1 Stage 2.5 Full Acceptance QA Report

## 1. Release & Audit Metadata

| Field | Value |
|---|---|
| **Project / Version** | `KinderSurprise v0.2.1` (Stage 2.5 Full Real-LLM & 3-Viewport Acceptance — **VOIDED / INVALIDATED**) |
| **Final Verdict** | ~~`SIGN-OFF (ALL VETOS LIFTED)`~~ -> **`VOIDED / INVALIDATED（原签字已正式作废，严禁作为有效验收依据）`** |
| **Built PNG Artifact** | `dist/KinderSurprise-v0.2.1.png` (`12,089,744` bytes, 5 valid chunks, `tEXt[chara]` & `tEXt[ccv3]` byte-exact) |
| **PNG SHA-256** | `A77A211B1354E21E6D5F91C87983FDDECACD6C072E168B061D412398A0B8747B` |
| **Built JSON Artifact** | `dist/KinderSurprise-v0.2.1.json` (`4,469,817` bytes, deterministic dual-build verified) |
| **JSON SHA-256** | `73D7D01E7E9CE8C437322AFF3CA5EEE8AF95188F6E263DD1F5C36E4436A136D8` |
| **Card Composition** | `148` worldbook entries (`16` core + `63` Silver Palace + `69` Eminence in Shadow), `12` regex rules, `5` Tavern Helper scripts (`00_mvu_loader.js` single-source + `01`–`04`), `2` world maps, `55` authorized media assets (`48` portraits + `7` scenes), `100` reverse cross-world gacha entries |
| **Test Environment** | Isolated local SillyTavern test instance (`st-test-env`, port `8123`; SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down after each round (`LISTEN_8123=0`, `LISTEN_9333=0`) |
| **Live Models Tested** | `gemini-3.8-flash-low` (Round 1) and `gemini-3-flash-preview` (Rounds 2 & 3), single-pass non-streaming preset (`stream=false`, `functionCalling=false`, `maxTokens=4096`) |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift across `148` entries); `npm run check` (`build` -> `validate` `8/8` hard gates `High=0` -> `verify` roundtrip/determinism -> `test` `5/5` suites, `46/46` tests PASS) |
| **Independent Officers** | `strict-qa-ai` (AI Roleplay, Anti-Spoiler, Prompt Quality & MVU/Mechanics) and `strict-qa-ui` (Visual Design, Aesthetics, Layout & UX Ergonomics) — strictly read-only on `src/` and `tools/` across all 3 rounds |

---

## 2. Executive Summary & 5-Dimension Score Progression

Stage 2.5 executed a ruthless three-round real-LLM and three-viewport (`1440×900`, `390×844`, `360×800`) acceptance cycle against freshly imported `KinderSurprise` PNG builds in an isolated SillyTavern runtime. Both independent QA officers exercised full VETO authority:

- **Round 1 (`v0.2.0` baseline -> `v0.2.1` remediation)**: **VETOED** by both officers (`21` defects logged: `AI-01`..`AI-09` and `UI-01`..`UI-12`, including `3` P0 blockers — broken `relationRail` pill collapse, pervasive post-opening spoilers/meta leaks, and live `0006` climax closure failing to increment `私密档案._总高潮次数`).
- **Round 2 (`v0.2.1` first RC)**: **VETOED** with `18/21` Round-1 defects verified resolved, surfacing `1` remaining P0 real-host timing bug (`R2-AI-01` — `MagVarUpdate` firing `VARIABLE_UPDATE_ENDED` before persisting floor `N`), `3` P1 findings (`R2-AI-02` SP Act I/II UVW/Vorsch prose spoiler bleed + EIS WB console chapter comments, `R2-AI-03` Ch2 unplayed twin canon presence leak, `UI-R2-01` relocated phone toast covering `.ks-p-app-header`), and `3` P2 polish items (`R2-AI-04`, `UI-R2-02`, `UI-R2-03`).
- **Round 3 (`v0.2.1` rebuilt RC `A77A211B...`)**: **100% PASS** on all Round-2 P0/P1/P2 gates with zero new regressions. Both officers formally lifted their VETOs and issued **`SIGN-OFF`**.

### 5-Dimension Score Progression (Round 1 -> Round 2 -> Round 3)

| Dimension | Round 1 | Round 2 | Round 3 (Final) | Delta (R1 -> R3) | Acceptance Officer |
|---|---:|---:|---:|---:|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | `6.6 / 10` | `7.8 / 10` | **`9.1 / 10`** | `+2.5` | `strict-qa-ai` |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | `5.2 / 10` | `7.0 / 10` | **`9.2 / 10`** | `+4.0` | `strict-qa-ai` |
| **Dim 3 — Visual Design, Aesthetics & Typography** | `5.8 / 10` | `8.6 / 10` | **`9.2 / 10`** | `+3.4` | `strict-qa-ui` |
| **Dim 4 — Real Interaction Feel & Error Tolerance** | `6.2 / 10` | `8.8 / 10` | **`9.1 / 10`** | `+2.9` | `strict-qa-ui` |
| **Dim 5 — Engineering Health & Red Lines** | `PASS (caveats)` | `PASS` | **`PASS`** | Hard Gate Green | Both Officers + `verifier` |

### Dimension 5 Engineering Red-Line Verification (`PASS`)

- **Runtime Stability**: `0` browser console errors and `0` uncaught page exceptions across all Playtest A & B rounds and all three viewports.
- **Prompt & Template Hygiene**: `0` raw EJS (`<%`) tags in any wire prompt or rendered message (`rawEjsMessageCount = 0` across all monitored live turns); `0006`/`0007`/`0008` verified strictly `0` chars when idle; `0` `<call_tool:*>` leaks and `0` raw stable IDs in `<ks_whisper>` speakers.
- **Visual & Responsive Integrity**: `0` broken visible images (`55/55` authorized external media URLs), `0` horizontal overflow (`scrollWidth <= clientWidth`), `0` collapsed mobile `position: fixed` overlays (`z-index` `99985`/`99990`/`99995`), and `26/26` Round 2 + Round 3 screenshots pixel-verified at exact dimensions (`1440×900`, `390×844`, `360×800`).
- **Repository, Security & Privacy Hygiene**: `0` banned legacy brand, demo placeholder, or legacy currency tokens across `src/` and built card JSON (`Gate G` `hits=0`); `0` dangerous DOM/eval APIs (`innerHTML`/`outerHTML`/`eval`/`new Function`) and `0` `ensureCardRegexAllowed` tampering (`Gate B` `High=0`); `0` secrets, API keys, private URLs, emails, or local absolute paths across tracked files; ReDoS worst-case `0.17ms < 50ms` (`Gate F`); isolated test port `8123` and test Chromium cleanly terminated (`LISTEN_8123=0`, `LISTEN_9333=0`).

---

## 3. Dual-World Live Real-LLM Playtest & 3-Viewport Summary

Across Rounds 1–3, `16` live mainline real-LLM turns, `4` live real-LLM Phone DM exchanges, and `44` pixel-audited real SillyTavern screenshots (`18` R1 + `20` R2 + `6` R3) were executed across both bundled worlds:

### 3.1 Playtest A — 《白银之城》(`silver-palace`, Ch2 `第一章 · 焚尽灰姑娘`)

- **Mainline Execution (`8` live turns total: `3` R1 + `3` R2 + `2` R3)**: Played canonical protagonist `雾宁` (`扮演原著主角`). Verified `性别与代词 === '女'`, dead prologue queen `SP-CHAR-AUGURIA-001` excluded from Opening & Floor 0, unplayed twin `海基` absent from Ch2 Opening/Floor 0/prose (`0` mentions in R3), played protagonist WB `uid:220/221` disabled, and starter detective gear (`银雕左轮手枪`, `渡鸦手杖剑`, `便携液态白银反应釜` + `3` bag items) populated on Floor 0 with live Equip/Unequip and Star toggling verified.
- **Anti-Spoiler & Roleplay Fidelity (R3 Final)**: Victorian detective atmosphere held cleanly with `0` agency hijacking, `0` banned AI clichés, strict 2nd-person `「你」` POV, organic time progression (`09:00 -> 09:15 -> 09:30`), and `0` Act I/II prose/dialogue/whisper/`心里话` occurrences of `UVW` / `联合时械` / `沃什` / `活体提银` / `银中毒` / `双脚浮肿` / `烂透` / `灰姑娘` / `蝼蚁` (`uid:259` inactive). Prompt weight dropped from `61.7–65.2 KB` (`~19.3k–20.4k` tok, `28` WB) in R1 to a lean `35.4–41.7 KB` (`~11.1k–13.0k` tok, `18–21` WB) in R3.
- **Portable Terminal (`白银讯机`), Escrow & Reverse Cross-World Gacha**:
  - Free Desktop displays all `7` apps on Page 1 with `.ks-p-pager` cleanly hidden when Page 2 is empty.
  - Real UI DM to `阿芙` (`14.4s` in R2) verified in-flight typing indicator + disabled Send button + natural spoiler-free initial greeting (`您好！女仆协会第49号阿芙随时待命…`).
  - `650ms` hold-to-transfer (`撤回转账` label) passed short-hold cancel (`1500 -> 1500`) and full-hold commit (`1500 -> 1450`), and `阿芙`'s live `[已确认收款]` reply automatically settled escrow (`alfMoney: 0 -> 50`, `escrowRemaining = 0`, `ledgerCount = 2`).
  - `autoSyncToStory` automatically queued `终端同步::sync_*` into `待处理事件`, `0008` injected both the DM and Reverse Gacha arrival into Turn 4, and the AI cleanly removed both pending receipts.
  - Reverse Cross-World Gacha audited `100%` Eminence-in-Shadow pool (`0` Silver Palace leaks), showcased `84×108px` `data-ks-crop="fullbody"` SSR portrait with `100%` full-width deploy CTA, and deployed cross-world companions (`阿尔法` in R1, `希德·卡盖诺` in R2) with `金钱 === 0`, own initial loadout loaded, and clean short `心里话` (`初抵异界，先静观其变。`).
  - Docked Memory Panel (`36% <= 40%`, `scrollH=266 / clientH=266`) kept live chat messages and `[保存摘要]` / `[清空全部记忆]` completely unobstructed; live `.ks-p-toast` cleared both `.ks-p-app-header` and `.ks-p-footer-nav` on `1440×900` (`header.bottom=136 <= toast.top=137`, `toast.bottom=185 <= footer.top=818`) and genuine `390×844` (`header.bottom=95 <= toast.top=96`, `toast.bottom=144 <= footer.top=803`).

### 3.2 Playtest B — 《想要成为影之实力者！》(`eminence-in-shadow`, Ch2 `第1卷 · 米德加尔魔剑士学园篇`)

- **Mainline Execution (`8` live turns total: `4` R1 + `3` R2 + `1` R3 P0 Climax)**: Played custom protagonist `米德加见习骑士` (`存在且不顶替`) with starter gear (`学园制式铁剑`, `米德加尔学园徽章`, `四越商会试用礼券`). Verified `7/7` spoiler-free chapter titles in Worldbook Console (`uid:300..306`, `uid:301 = 第1卷 · 米德加尔魔剑士学园篇`), `希德` exposing only Ch2 forms `['希德·卡盖诺', '暗影']`, and `萝丝` hiding `编号666`.
- **`"努力"` Anti-False-Trigger (`AI-01`) & Persona Binding (`AI-04`)**: User input naturally containing `"努力练习剑术"` / `"努力加练"` alongside `"希德"` triggered **`0`** `uid:348/349` (`努`) entries (`nu348SpotlightPromoted = false`). All NPCs addressed the player as `米德加见习骑士` (`6×` in Turn 1, `0` host Persona bleed).
- **Disguise Switch & Shadow `"吾"` Voice (`AI-08`)**: Live Status Bar form switch `希德·卡盖诺 -> 暗影` swapped portrait and activated solemn Shadow voice on Shadow's own lines (`“吾名暗影。潜伏于暗影、狩猎暗影之人。”`, `“吾等之行径，无需向尔等解释。”`) alongside authentic internal mob commentary, maintaining strict `same_body` physical exclusion and civilian blindness.
- **Live Phone (`四越讯网`) & Windmill Desktop**: Live UI DM to `阿莱克西亚` (`6.2s` in R2) confirmed typing indicator, disabled Send, spoiler-free in-character greeting, and `autoSyncToStory` queueing; Reverse Gacha confirmed `100%` Silver Palace pool (`0` EIS leaks); 7-blade Windmill Desktop passed with `0` overlaps and `7/7` clickable blades at both `390×844` and `360×800`.
- **Live `0006` Climax Settlement Closure (`R2-AI-01` / `AI-02` P0 — R3 Final)**: With `isMvuEventsBound = true`, setting adult unlocked present `EIS-CHAR-ROSE-001` `情欲度 = 100` queued `高潮事件::EIS-CHAR-ROSE-001` and injected `0006`. Real LLM completed the scene, removed `高潮事件::EIS-CHAR-ROSE-001`, dropped `情欲度 -> 10`, and synced `时间点` (`08:30 -> 19:30`), `当前节点`, and `上一节点`. Synchronous in-place `VARIABLE_UPDATE_ENDED` settlement atomically incremented **`私密档案._总高潮次数: 0 -> 1`** on live floor `mesid=2`, stayed **`1`** after `+2500ms` (`0` double-counting past the `900ms` fallback), and produced **`nextTurn0006Chars === 0`** (`0` infinite loop).

---

## 4. Complete Defect Closure Ledger (Rounds 1–3)

### 4.1 Round 1 AI Roleplay, Prompt & Mechanics Defects (`AI-01`..`AI-09`)

| ID | Sev | Root Cause (`src/`) | Fix Implemented | Shift-Left Automated Guard | Final Status |
|---|---|---|---|---|---|
| **AI-01** | **P1** | `eminence-in-shadow/char-entries.json` `uid:348/349` had bare `"努"` & `"Nu"` with `AND ANY` + ubiquitous `"希德"`/`"暗影"` secondary keys; `02_ks_console.js` `syncWorldbook()` also matched `recentText.includes('努')`. | Removed bare `"努"` / `"Nu"` from `348`/`349`, replaced with unambiguous multi-char aliases + `/\bNu\b/` (`selective: false`), and skipped raw `.includes()` for 1-char CJK / `<=2`-char ASCII names in `02_ks_console.js`. | `validate.mjs` Gate D bans bare 1-char CJK and `<=2`-char ASCII non-regex WB keys; unit check verifies `"努力修炼"+"希德"` -> `0` hits on `348/349`. | **CLOSED (R2 PASS)** |
| **AI-02** | **P0** | `02_ks_console.js` checked `HOST.Mvu` synchronously once at `boot()` (missing async ESM `00_mvu_loader.js`), assumed `(vars, varsBefore)` instead of `(variables, out_is_updated)`, and ran `settleReceipts: false` on `MESSAGE_UPDATED` pruning climax keys before settlement. *(Further refined in `R2-AI-01` for pre-save real-host timing.)* | Added async `subscribeMvuEventsWhenReady()` (`waitGlobalInitialized` + bounded poll), immutable `preTurnStatSnapshot`, removed `MESSAGE_UPDATED` pre-gen pruning, added synchronous in-place `incomingVars.stat_data` settlement + deduped `900ms` `GENERATION_ENDED` fallback. | `tools/tests/test-console-ui.mjs` (`10` tests) covers async `Mvu` init, boolean 2nd arg, pre-save `incomingVars` mutation, and fallback anti-double-count. | **CLOSED (R3 PASS)** |
| **AI-03** | **P0** | Opening left locked forms in `可用形态`; `02_ks_console.js` `fillIfEmpty` overwrote masked `厄什栗` `代号` with spoiler codename from `0224` and ignored `formUnlockChapters`; `04_ks_phone.js` fell back to raw `info.summary` for contacts/greetings/`心里话`; registries mixed build tags into `roleTags`. *(Prose Act I/II gate finalized in `R2-AI-02`.)* | Separated internal `buildTags` from `publicCodename`/`publicIdentityTag`/`phoneGreeting`; enforced `formUnlockChapters` & mainline masking across Opening, Console, and Phone; scrubbed spoiler base codenames in char `.md` files; banned `summary` fallback for DM greetings & `心里话`. | `validate.mjs` Gate G scans `320` player-facing copy items + `10` chapter comments for author jargon & spoilers; Gate E tests Act I vs Act V EJS gates. | **CLOSED (R2/R3 PASS)** |
| **AI-04** | **P1** | `src/worldbook/core/plot/0003_id3_核心主持规则.md` hardcoded ST `{{user}}` macro, allowing host Persona name to override Opening's `/身份/姓名`. | Read `_stat.身份?.姓名` dynamically via EJS in `0003` and mandated strict NPC/narration adherence to `/身份/姓名` (fallback only if empty). | `validate.mjs` Gate E renders `0003` with custom `/身份/姓名` fixture, asserting custom name present and `0` persona bleed. | **CLOSED (R2 PASS)** |
| **AI-05** | **P1** | `silver-palace.mjs` had unconditional `defaultPresence: true` on dead prologue Queen `SP-CHAR-AUGURIA-001`; `01_ks_opening.js` treated `'未指定'` as truthy preventing `雾宁` `gender='女'`; `syncWorldbook()` did not disable played protagonist's WB (`220/221`). *(Twin Ch2 rule finalized in `R2-AI-03`.)* | Added `presenceByChapter` & `deadFromChapter: 2` on `SP-CHAR-AUGURIA-001`; treated `'未指定'`/`'未设定'` as empty placeholders in `applyProtagonistPreset()`; seeded protagonist starter gear; disabled `扮演原著主角ID` WB entries in `syncWorldbook()`. | `test-opening-zod.mjs` (`11` tests) + `test-console-ui.mjs` verify Ch2 dead-queen exclusion, canon gender fill, starter gear, and played-protagonist WB suppression. | **CLOSED (R2/R3 PASS)** |
| **AI-06** | **P1** | `04_ks_phone.js` gated `autoSyncToStory` on `options.syncToStory === true` (never passed by UI send), lacked in-flight send lock/typing indicator/error surfacing, and lacked `[已确认收款]` escrow auto-settlement. | Enabled `autoSyncToStory` on default UI sends (`options.syncToStory !== false`), added in-flight sending lock + typing bubble + error toast, and added `[已确认收款]` thread escrow auto-settlement. | `test-phone-apps.mjs` (`8` tests) validates default UI `autoSyncToStory` queueing, in-flight state, and escrow settlement. | **CLOSED (R2 PASS)** |
| **AI-07** | **P1** | No regex stripped leaked `<call_tool:*>` wrappers; `06_whisper_omen.html` rendered raw stable IDs verbatim when LLM wrote `speaker="EIS-CHAR-ALPHA-001"`. | Extended regex `#7` (prompt) & `#10` (display) to strip `<\/?call_tool:[^>]*>`; added explicit Chinese display-name rule in `0003`; added DOM hydration fallback `sanitizeWhisperSpeakers()` in `02_ks_console.js`. | `test-regex-security.mjs` (`9` tests) + Gate F validate `<call_tool:*>` stripping (`<0.2ms` ReDoS) and whisper speaker normalization. | **CLOSED (R2 PASS)** |
| **AI-08** | **P1** | R1 `shadowVoiceCheck` was a harness false positive (Alpha spoke `"吾等"`, not Shadow); banned cliché list missed `微不可察`/`唇角勾起...弧度`; SP-T4 time-of-day contradicted `09:35`; EIS-T4B skipped `上一节点`; `<ks_options>` order drifted. | Expanded cliché bans in `0003`/`0012`, strengthened Shadow `"吾"` anchor in `0330`/`0331`/`0012`, added explicit time-of-day alignment, `上一节点` shift, and `<ks_options>`-before-`<UpdateVariable>` rules in `0002`/`0003`. | Live playtest checks verify Shadow's own spoken lines (`wuCount >= 1`), `0` clichés, `<ks_options>` placement, and `上一节点` progression. | **CLOSED (R2 PASS)** |
| **AI-09** | **P2** | Constant core `0002` (`13.8 KB`) plus broad SP lore keywords spiked routine Turn 2/4 prompts to `61.7–65.2 KB` (`~19.3k–20.4k` tok, `28` WB). | Trimmed `0002` by `>51%` (`6,706` raw / `3,415–3,747` rendered chars) without losing constraints and tightened overly broad SP worldbook keys. | Routine live wire prompts verified at `11.1k–15.0k` tok (`35.4–48.1 KB`), down `~35–42%` from R1. | **CLOSED (R2/R3 PASS)** |

### 4.2 Round 1 Visual Design, Layout & UX Defects (`UI-01`..`UI-12`)

| ID | Sev | Root Cause (`src/`) | Fix Implemented | Shift-Left / Verification Guard | Final Status |
|---|---|---|---|---|---|
| **UI-01** | **P0** | `.ks-rail-item` & `.ks-dot-present` in `02_ks_console.js` lacked `flex: 0 0 auto; white-space: nowrap;`, stretching pills into `~190px` vertical capsules on `360px` and wrapping on `1440px`. | Added `flex: 0 0 auto; white-space: nowrap;` on `.ks-rail-item`, `flex: 0 0 auto;` on `.ks-dot-present`, and clean horizontal scroll styling. | Verified `maxPillH = 30px` across `1440×900`, `390×844`, and `360×800` screenshots. | **CLOSED (R2 PASS)** |
| **UI-02** | **P0** | Same spoiler/wiki-bio leaks as `AI-03` visible in Status Bar roles/forms, Phone Contacts, and initial DM bubbles. | Enforced chapter masking & `formUnlockChapters` in Status Bar and Phone; replaced `summary` greetings with in-character `phoneGreeting`. | `validate.mjs` Gate G + visual inspection across SP & EIS Opening, Status Bar, and Phone Contacts/Chat. | **CLOSED (R2 PASS)** |
| **UI-03** | **P1** | `#ks-phone-fab` on mobile (`top: calc(100dvh - 114px)`) overlapped SillyTavern's bottom `快捷选项` quick-action bar. | Relocated mobile `#ks-phone-fab` higher (`top: calc(100dvh - 196px)`) above ST composer/QR strip. | Verified `fab.bottom = 680 < send.top = 690` at `390×844` and clear at `360×800`. | **CLOSED (R2 PASS)** |
| **UI-04** | **P1** | `.ks-p-toast` at `bottom: 14px` covered Bounty CTA buttons and `━━ 返回双桌面 ━━` footer. *(Initial `top: 52px` move regressed header overlap -> resolved in `UI-R2-01`.)* | Positioned `.ks-p-toast` cleanly below `.ks-p-app-header` (`top: 96px`, centered compact pill, `pointer-events: none`). | Bounding-box & pixel verified clear of BOTH header and footer on `1440×900` & `390×844` in R3. | **CLOSED (R3 PASS)** |
| **UI-05** | **P1** | Inline `会话记忆管理` card consumed `~65%` of chat scroll with no auto-scroll, slicing off live replies. | Converted to docked `.ks-p-memory-dock` (`max-height: 40%`) above independently scrolling chat + auto-scroll to latest message. | Verified `36% <= 40%` dock height and full live chat visibility on `1440×900` & `390×844`. | **CLOSED (R2 PASS)** |
| **UI-06** | **P1** | Eminence `520×537` full-body cutouts shrunk into `4px` stick figures in small avatars/gacha icons; avatar images lacked `object-position: center top`. | Added `avatarCrop: 'fullbody'` SSOT in `media-helper.js` + `data-ks-crop="fullbody"` face framing (`scale(2.15)` at `50% 14%`, Lightbox kept `scale(1)`) and upgraded Gacha SSR card to `84×108px` showcase. | Verified across `20` Opening cards, `20` Contacts, Status Rail, and Gacha SSR showcase. | **CLOSED (R2 PASS)** |
| **UI-07** | **P1** | UI leaked author jargon (`详略配对`, `多马甲`, `Route A`, `(silver-palace)`, `双子严格互斥`), raw config `_开局设定摘要`, raw attitude rubric, duplicated `第2章 · 第一章`, and EIS Ch2 twist title. | Scrubbed internal tags, deduplicated headers/chapter prefixes, wrote natural in-world bios and concise attitude summaries, and updated EIS Ch2 display title to `第1卷 · 米德加尔魔剑士学园篇`. | `validate.mjs` Gate G + visual audit across Opening, Status Bar, Plot Console, and Phone. | **CLOSED (R2 PASS)** |
| **UI-08** | **P1** | Canon protagonist `雾宁` stuck at `性别与代词: 未指定` + empty Turn-1 `持有.装备`/`背包`. | Fixed `'未指定'` placeholder check in `applyProtagonistPreset()` and seeded canonical starter equipment & bags for both worlds. | Verified `gender='女'`, `6` starter items in SP / `3` in EIS, and live Equip/Star clicks in R2. | **CLOSED (R2 PASS)** |
| **UI-09** | **P1** | Lightbox allowed Status Bar text to bleed behind transparent PNGs and showed tautological caption `厄什栗（厄什栗）`. | Raised `.ks-lightbox-overlay` to `rgba(5, 8, 16, 0.96)` + `blur(14px)` + soft radial studio vignette; omitted `（form）` when `form === displayName`. | Verified `rgba(5, 8, 16, 0.96)`, `zIndex=99995`, caption `阿芙 · 立绘 (1 / 4)` on `1440×900` & `390×844`. | **CLOSED (R2 PASS)** |
| **UI-10** | **P1** | Free Desktop left ~45% dead space on Page 1 (4 icons), composer lacked in-flight send feedback, and R1 missed genuine `390×844` Phone Chat capture. | Placed all `7` apps in balanced 4+3 grid on Page 1, added disabled Send + typing bubble in-flight, and re-captured genuine `390×844` Phone Chat. | Verified `7` apps Page 1, in-flight states in both worlds, and exact `390×844` Phone Chat PNG. | **CLOSED (R2 PASS)** |
| **UI-11** | **P2** | Mobile location `✎` orphaned onto 3rd line; 1-col Overview pushed tabs far below fold. | Paired location + `✎` in inline flex row; applied 2-column `.ks-status-detail-grid` under `max-width: 480px`. | Visually verified inline `✎` and compact 2-col mobile Overview at `390×844` & `360×800`. | **CLOSED (R2 PASS)** |
| **UI-12** | **P2** | Opening world cards wrapped unevenly; regex card margins misaligned; mixed `🎒` emoji tab; duplicate currency pencil; cryptic `🔍`; orphan Gacha deploy CTA; technical `退还托管`. | Stacked world-card header cleanly; aligned `11_quick_options.html` margin; monochrome `◫` tab; single currency pencil; labeled `立绘`; `100%` full-width Gacha Deploy CTA; renamed `撤回转账`. | Visually verified across R2 desktop, mobile, and narrow screenshots (`hasCheHuiLabel=true`). | **CLOSED (R2 PASS)** |

### 4.3 Round 2 Residual Blockers & Polish (`R2-AI-01`..`R2-AI-04`, `UI-R2-01`..`UI-R2-03`)

| ID | Sev | Root Cause (`src/`) | Fix Implemented | Shift-Left Automated Guard | Round 3 Status |
|---|---|---|---|---|---|
| **R2-AI-01** *(AI-02)* | **P0** | Live `MagVarUpdate` emits `VARIABLE_UPDATE_ENDED(incomingVars)` *before* saving `chat[N]`; `settleTurnPostMvu()` ignored `incomingVars`, read stale `chat[N-1]`, marked floor `N` settled on stale no-op (`markFloorSettledOnNoop=true`), and short-circuited the `900ms` `GENERATION_ENDED` fallback. | Executed `reconcileLiveHostStatDataInPlace(incomingVars.stat_data, { settleReceipts: true, prevStatData })` **synchronously before any `await`** inside `VARIABLE_UPDATE_ENDED`; prevented stale no-ops from poisoning `settledMessageIds` or clobbering `preTurnStatSnapshot`; kept deduped `900ms` fallback. | Dual-timing unit test added to `tools/tests/test-console-ui.mjs` reproducing pre-save `VARIABLE_UPDATE_ENDED` (while `getMvuData('latest')` returns floor `N-1`) + cloned-vars fallback (`0 -> 1`, never `2`). | **CLOSED (R3 PASS: `0 -> 1`, `T+2500ms = 1`)** |
| **R2-AI-02** *(AI-03B)* | **P1** | `0201_SP-C02` & `0224_灰姑娘_详` injected full Act IV–V spoiler details (`UVW`, `沃什`, `活体提银`, `双脚浮肿`, `蝼蚁`) into Act I prompts, leaking into R2 SP Turns 1–2 prose/dialogue/`心里话` and triggering `uid:259`; EIS `world-entries.json` `uid:301..306` comments still held old spoiler titles. | Wrapped Act IV–VI spoilers in `0201`, `0224`, and `0225` behind strict EJS act/chapter/mode gates (rendering `# 厄什栗` & Act I–III firewall until unlocked); synced all `7` EIS chapter comments (`uid:300..306`) to spoiler-safe registry titles. | `validate.mjs` Gate E runs `8/8` Act-I (0 forbidden words) vs Act-V/Ch3/Free-Mode EJS unlock checks; Gate G enforces exact chapter WB `comment` parity with `KS_REGISTRY`. | **CLOSED (R3 PASS: `0` prose spoilers, `7/7` clean EIS WB comments)** |
| **R2-AI-03** *(AI-05B)* | **P1** | `01_ks_opening.js` `applyTwinSelectionRules()` unconditionally forced `exclusiveTwinId` (`海基`) `present: true` in Ch2, contradicting `0201:46` (`未选中的双胞胎血亲在本章前五幕仍维持失联`), and rendered internal `' · 双子互斥'` badge suffix. | Scoped twin auto-presence strictly to `playMode === 'free' || chapterNum === 1`; kept unplayed twin absent (`present: false`) in SP Mainline `Ch2+`; removed `' · 双子互斥'` UI badge suffix. | `tools/tests/test-opening-zod.mjs` asserts SP Ch1 sets twin present while SP Ch2 keeps twin absent. | **CLOSED (R3 PASS: `huginPresent=false`, `0` mentions)** |
| **R2-AI-04** | **P2** | R2 SP Turns 2/4 drifted into 1st-person `"我"` POV with frozen `09:00`; R2 EIS Turn 4 climax omitted routine scene-shift vars. | Added 2nd-person `「你」` POV + natural time-progression lock in `0003` and routine scene-shift patch reminder in `0006`. | Verified in R3: `0` 1st-person narration drift, SP time `09:00 -> 09:15 -> 09:30`, EIS climax updated time (`08:30 -> 19:30`) + current/prev nodes. | **CLOSED (R3 PASS)** |
| **UI-R2-01** | **P1** | Moving `.ks-p-toast` to `top: 52px` (`04_ks_phone.js`) occluded `.ks-p-app-header` (`~92px` combined with statusbar). | Repositioned `.ks-p-toast` to `top: 96px` centered compact pill (`pointer-events: none`), preserving clean `translateX(-50%)` transitions. | R3 Desktop `1440×900` (`136 <= 137`, `185 <= 818`) & Mobile `390×844` (`95 <= 96`, `144 <= 803`) pixel-verified unobstructed. | **CLOSED (R3 PASS)** |
| **UI-R2-02** | **P2** | `.ks-p-memory-dock` inner scroll fold half-clipped `[保存摘要]` / `[清空全部记忆]`. | Tightened dock gap/padding and `.ks-p-textarea` `min-height: 40px`. | R3 verified `scrollH=266 / clientH=266` (`0` clip) on both `1440×900` & `390×844`. | **CLOSED (R3 PASS)** |
| **UI-R2-03** | **P2** | Thick native Windows scrollbar under `.ks-status-rail-items`; literal `玩家` in attitude copy; 2-dot pager shown when Page 2 empty; near-duplicate `厄什栗` badges. | Added `4px` translucent rail scrollbar, replaced `玩家 -> 对方`, hid `.ks-p-pager` when Page 2 has 0 apps, differentiated `事务所文书助手` + `莫格街数探事务所`. | R3 verified `has4pxScrollbarRule=true`, `attitudeHasLiteralWanJia=false`, `pagerVisible=false`, distinct badges. | **CLOSED (R3 PASS)** |

---

## 5. Consolidated Non-Blocking P2 Backlog (`v0.2.2+`)

None of the following items block `v0.2.1` release; they are logged cleanly for the next polish cycle:

1. **Secondary WB cross-reference hygiene (`sp-chars` / `sp-world`)**: While `0201` & `0224` EJS gates kept live Act I/II prose at `0` leaks, unrelated entries `uid:238` (`阿芙` remark noting `"严禁与…「厄什栗（灰姑娘）」混淆"`) and `uid:215` (`SP-RULE-003` naming `UVW/沃什`) still appeared in wire prompts (`1–4` raw matches). Gating or rewording those side remarks will bring Act I wire-level spoiler count to literal `0`.
2. **Below-the-fold character body stage separation (`eis-chars`)**: Scrolling deep into `萝丝·奥里亚纳`'s Status Bar detail card still shows `"后期入庭后亲手剪短 / 666态穿…"` inside base `外貌`/`服装` copy (and `"后期流亡与新身份见阶段差异"` in `扩展特征`). Splitting post-V1 outfit variants strictly into `阶段差异` will allow `stripStageDiffSection` to mask them automatically in Ch2.
3. **Sub-location specificity during climax turns (`worldbook-core`)**: During `R3-EIS-Turn1-ClimaxP0`, the model updated `时间点`, `当前节点` (`旧校舍储藏室的私密余韵`), and `上一节点`, while leaving `/世界/地点/显示名` at parent `米德加尔王都-魔剑士学园-校舍与广场`. A brief nudge can encourage appending specific sub-rooms when scenes move indoors.
4. **Phone desktop icon set unification (`phone-script`)**: Replace remaining colored OS emojis (`🌐`, `📋`, `🎨`) on Free Desktop / Windmill with monochrome geometric glyphs matching `消息` / `结缘` / `设置` for tighter visual cohesion.
5. **Simultaneous Memory Dock + transient toast overlap (`phone-script`)**: When `.ks-p-memory-dock` is open and a transient `.ks-p-toast` fires at `top: 96px`, the non-interactive pill (`pointer-events: none`, auto-dismissing) briefly passes over the dock title bar (`会话记忆管理`) without blocking header or action buttons.

---

## 6. Explicit Untested Boundaries

To maintain strict evidence honesty, the following surfaces were **not** tested in Stage 2.5 and remain outside this sign-off's direct runtime proof:

1. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by test isolation policy; all live validation ran against an isolated clean `st-test-env` instance (`port 8123`) with zero mutation of personal user data.
2. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` and `360×800`) were verified in headless Chromium responsive viewports with exact pixel measurements; native mobile keyboard resize (`visualViewport`), safe-area notches, and physical touch momentum were not tested on physical handsets.
3. **Extended Long-Context & Multi-Chapter Progression**: Live real-LLM tests covered 1–4 turn sessions in Ch2 of each world (plus Opening Ch1/Ch2/Free-Mode state checks and offline EJS Act V / Ch3 unlock verification). Long `20+` turn chats, live Ch2 -> Ch3 manual chapter advancement, and multi-world hopping inside a single chat remain to be soak-tested in real play.
4. **Non-Gemini LLM Providers & Streaming / Tool-Calling Presets**: All live turns used Gemini Flash-class models (`gemini-3.8-flash-low`, `gemini-3-flash-preview`) with `stream=false` and `functionCalling=false`. Claude, OpenAI GPT, DeepSeek, local GGUF models, and streaming (`stream=true`) presets were not live-tested in this cycle.

---

**Release Recommendation**: ~~**`APPROVED FOR RELEASE (KinderSurprise v0.2.1)`**~~ -> **`VOIDED / INVALIDATED`（本报告全部真机结论与放行签字已作废，须在未改动的 `st-test-env` 用户原样配置下从零重测并另行出具有效报告。）**
