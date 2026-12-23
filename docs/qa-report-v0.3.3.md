# KinderSurprise v0.3.3 Pristine-Config 3-Seat Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.3.3` Acceptance Report**: This report records the complete **Round 1 -> Round 2** pristine-config live acceptance of **`KinderSurprise v0.3.3`** (complete removal of the Phone Windmill Desktop mode in favor of a unified Free Desktop with 4+4 dual-page / 8-app single-page layouts, dual-source legacy `desktopMode: 'windmill'` hot recovery, explicit high-contrast local wallpaper picker button, world- & chapter-scoped proactive contact anti-spoiler filtering, and complete elimination of legacy `双桌面` / `IDB` / `TavernHelper.generate*` player-facing jargon) under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across **8/8** logged runtime checkpoints and dual independent disk audits) and under **Permanent 3-Seat Acceptance Governance** (`AGENTS.md`: `strict-qa-ai` + `strict-qa-ui` + strictly blind zero-source `blind-ux-player`).
> - **Zero Worldbook, Regex & Status-Bar Mutation Guarantee**: Relative to `v0.3.2` (`50d8a4b`), `git diff 50d8a4b --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js src/ui/` = strictly **`0` lines**; `01_ks_opening.js` (`+1/-1`), `02_ks_console.js` (`+2/-2`), and `03_zod_schema.js` (`+2/-2`) contain strictly version-constant syncs (`0` functional changes).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Release, Frozen Boundary, Single-Registry Dedup & Zero-Tamper Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.3.3` (Phone Windmill Removal, Unified Free Desktop, Local Wallpaper Picker & Proactive Contact Anti-Spoiler Filtering — Round 2 Final Build; upgraded from `v0.3.2` `50d8a4b`) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.3.3.png` (`13,946,792` bytes, 5 valid chunks, `allCrcOk=true`, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`E83145452B60B3D4F53CA129791E91990F347ABCDA93DE21EBFB1632984505A0` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.3.3.json` (`5,166,208` bytes, deterministic dual-build verified)<br>`C55D67A39BED033B7D77D32EF3100BE808CDD68E1EBCE61EADCDBB5FD90A64A5` |
| **Card Composition & Wiring** | `4` Official Worlds (`silver-palace`, `eminence-in-shadow`, `arknights-endfield`, `mushoku-tensei`) · **`320`** WB · `12` Regexes · `5` Helper Scripts (`isMvuEventsBound=true`, all 4 APIs `v0.3.3`, `MVU_EXACT=true`, `status-bar-shell.html` SSOT exact, `0` unresolved placeholders, `0` `.ks-p-windmill-*` CSS, `0` `双桌面` strings) |
| **Single-Registry & Helper Dedup** | `KS_REGISTRY` strictly **1** copy inside `01_ks_opening.js` (`1,324,061` bytes; `0` copies in the other 4 scripts, **net savings `3,972,183` bytes / `3.79 MiB`**); `economy-helper.js` cleanly inlined into `01_ks_opening.js`, `02_ks_console.js`, and `04_ks_phone.js` |
| **Frozen Boundary Proof** | `git diff 50d8a4b --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js src/ui/` = strictly **`0` lines**; `01_ks_opening.js` (`+1/-1`), `02_ks_console.js` (`+2/-2`), and `03_zod_schema.js` (`+2/-2`) strictly `'0.3.2' -> '0.3.3'` version sync only; `xenoblade-world/`, read-only work libraries & blueprint PNG (`56B83A8B...`) untouched |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift, `320` entries); `npm run check` Exit `0`: `validate.mjs` **8/8** hard gates PASS (`High=0`, ReDoS max `0.15ms`); `verify-roundtrip.mjs` **PASS** (lossless 3-way 0-diff + deterministic dual-build SHA-256); `run-tests.mjs` **6/6** suites / **`85/85`** tests PASS (`character-parser` `8/8`, `opening-and-zod` `22/22`, `console-ui` `25/25`, `phone-apps` `15/15`, `economy` `5/5`, `regex-and-security` `10/10`; `0` fail, `0` skip) |
| **Test Runtime & Shutdown** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`, 0-LLM phone-focused verification inheriting `v0.3.2` live-streaming proof); cleanly shut down after R1 & R2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **3-Seat Acceptance Panel** | 1st Seat `strict-qa-ai` (AI Roleplay & Mechanics) · 2nd Seat `strict-qa-ui` (Strict Visual & Layout) · 3rd Seat `blind-ux-player` (Zero-Source Blind Audit) + Independent Disk Auditor `verifier` |
| **Final Release Verdict** | **`UNANIMOUS 3/3 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage `v0.3.3` live rounds (**`8/8`** logged runtime checkpoints: **`4/4`** in Round 1 [`preStart`, `afterImport`, `midTest`, `postShutdown`] + **`4/4`** in Round 2 [`preStart`, `afterImport`, `midTest`, `postShutdown`], with strict verbatim JSON-to-report parity closing `V033-AI-02`) plus **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to the untouched pre-test user snapshot:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (canonical deep-key-sorted SHA-256 `C9933E50413FD1C7607727184EA7B26ABD637401A8CB48B5A2878EE41FE45EBA` also 100% identical)
- **Round 1 (`4/4`) & Round 2 (`4/4`) Runtime Checkpoints**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatched = true`)
- **Independent `verifier` Disk Audits (Post-R1 & Post-R2)**: `deepEqual = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization & Blind Isolation**: `verifier` confirmed `0` secret/token/private-host leaks across all R1 & R2 text bundles, `0` source/backdoor identifiers in `player-journey-trace.json` & `player-journey-trace-r2.json`, and **`18/18`** valid exact-dimension PNGs (`IHDR` verified: `10` R1 + `8` R2).

---

## 2. Unified 3-Seat Acceptance Scoreboard (Round 1 -> Round 2)

### 2.1 Standard 5 Engineering & QA Dimensions (1st & 2nd Seats)

| Dimension | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict | Seat |
|---|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | `9.6 / 10` | **`9.7 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | `9.8 / 10` | **`9.9 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 3 — Visual Design, Aesthetics & Typography** | `8.4 / 10` *(VETO)* | **`9.6 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 4 — Real Interaction Feel & Ergonomics** | `8.8 / 10` *(VETO)* | **`9.7 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | `PASS` | **`PASS`** | `0` / `0` | **PASS** | All Seats + `verifier` |

### 2.2 Blind First-Time Player 5 UX Dimensions (Permanent 3rd Seat — Zero Source Reading)

| Blind-UX Dimension (`blind-ux-player`) | Round 1 | **Round 2 Final** | Player-Perspective Verdict |
|---|---:|---:|---|
| **美观度 (Visual Cleanliness)** | `9.3 / 10` | **`9.7 / 10`** | Spacious 4+4 / all-8 unified Free Desktop, vibrant cyan local wallpaper button, zero overflow across 3 viewports |
| **直觉性 (Intuitiveness)** | `8.2 / 10` *(VETO)* | **`9.8 / 10`** | Zero `双桌面` contradiction (`壁纸与桌面` + `━━ 返回桌面 ━━`), clean separation between statusbar terminal title and toolbar page indicator |
| **操作便捷度 (Interaction Convenience)** | `8.8 / 10` | **`9.7 / 10`** | One-tap `[🖼 选择本地壁纸]`, smooth page switching, sorting, all-8 toggle & layout reset across desktop/390/360 |
| **所见即能改 (WYSIWYG Editability)** | `8.2 / 10` *(VETO)* | **`9.7 / 10`** | Local custom wallpaper picker, pagination toggle, app reorder & world-scoped contact toggles all clearly visible and interactive |
| **文字精简度 (Copy Conciseness)** | `8.8 / 10` | **`9.6 / 10`** | Cleared `双桌面`, `IDB`, and `TavernHelper.generateRaw` jargon in favor of concise plain-language controls |

### 2.3 Dimension 5 Red-Line Checklist (`PASS`)

- **3-Viewport Exact-Dimension Visual Coverage (`18/18` Stage `v0.3.3` PNGs)**: `10` Round 1 PNGs (`1440×900` ×5, `390×844` ×3, `360×800` ×2) + `8` Round 2 PNGs (`1440×900` ×4, `390×844` ×2, `360×800` ×2) — all `18/18` inspected pixel-by-pixel (`overflowX = false`, `devOverflowX = false`, `brokenImages = 0`, `windmillDomCount = 0`, `windmillCssMatches = 0`, `dualDesktopCount = 0`, `0` banned legacy tokens).
- **Runtime Stability**: `consoleErrorCount = 0`, `exceptionCount = 0` across R1 & R2; `LISTEN_8123 = 0`, `LISTEN_9333 = 0`.

---

## 3. End-to-End Live Verification Matrix (Windmill Removal & Unified Free Desktop)

| Test Scope | Stage `v0.3.3` Verified Live Evidence | Verdict |
|---|---|---|
| **Dual-Source Legacy `desktopMode: 'windmill'` Hot Recovery** | Pre-seeded `kinder-surprise:phone:wallpaper:v1` & `kinder-surprise:phone:prefs:v1` with legacy `desktopMode: "windmill"` before full-page reload and visible `#ks-phone-fab` click: silently normalized to `data-ks-desktop-mode="free"` with **`0` console errors**, `gridTileCountPage1 = 4`, `dockTileCount = 4`, `hasPager = true`, `windmillDomCount = 0`, `windmillCssMatches = 0`, `windmillVisibleTextCount = 0` (`v033-desktop-sp-phone-home-p1.png`). Both `localStorage` (`loadWallpaperPrefs`/`saveWallpaperPrefs`) and `chatMetadata` (`loadPhoneState`/`reloadState`) coerce `desktopMode` to `'free'` while preserving `defaultPage`, `page2Enabled`, `appOrder`, and `appPages`; `setDesktopMode('windmill')` & invalid values return `{ ok: false, error: '风车桌面已移除，当前统一使用自由桌面' }` without corrupting `'free'` state (`test-phone-apps.mjs` `15/15`). | **PASS** |
| **Unified Free Desktop Interaction Chain (4+4, All-8, Sort, Reset, Long Terminal Name)** | Page 1 <-> Page 2 (`▶` / `◀`) switching (`v033-desktop-sp-phone-home-p2.png`), `⇅ 排序` enter/exit (`✓ 完成`), disabling dual-page pagination to show all 8 apps on one page (`gridTileCount = 8`, `hasPager = false`, `自由桌面 · 全部应用`, `v033r2-desktop-sp-phone-home-all8.png`), and `↺ 重置` restoring defaults (`desktopMode="free"`, `page2Enabled=true`) all passed via visible clicks. Statusbar retains full world terminal name (`白银讯机` / 6-char **`魔导通讯水晶`** on `390×844` single-line `28px` bar with `titlePillTruncated=false`, `overflowX=false`, `v033r2-mobile390-mt-phone-home.png`), while toolbar displays non-redundant page state (`自由桌面 · 第 1 页` / `自由桌面 · 全部应用`, `v033r2-desktop-sp-phone-home-p1.png`, `v033r2-narrow360-sp-phone-home.png`). | **PASS** |
| **Wallpaper & Desktop Settings (`壁纸与桌面`) & Local Picker Button** | Header unified to **`壁纸与桌面`**, footer unified to **`━━ 返回桌面 ━━`**, `dualDesktopCountEverywhere = 0`, `windmillCount = 0`. Local custom wallpaper section displays plain-language copy (`离线保存在当前浏览器，无外链`, `idbAbbrCount = 0`) and unmistakable high-contrast cyan **`[🖼 选择本地壁纸]`** button (`111×32` visible bounding box, `fileClickTriggered = true`) across `1440×900` (`v033r2-desktop-sp-phone-wallpaper-layout.png`) and `390×844` (`v033r2-mobile390-sp-phone-wallpaper-layout.png`). | **PASS** |
| **Settings App Anti-Spoiler Contact Scoping & Narrow Mobile Alignment** | `getProactiveSettingsContacts(stat)` filters via `getMergedContacts(stat)` + `excludedSet` + `notYetIntroduced/unavailable` + `inActiveWorld || inCurrentSaveMvu || hasExistingChat` with `sanitizeGiftTargetSubLabel()` subtitle sanitization: **Silver Palace Ch1** shows strictly `28` Silver Palace contacts (`crossWorldLeaks = 0`, `0` `露西`/`塞妮丝`, `v033r2-desktop-sp-phone-settings.png`); **Mushoku Ch4** shows `23` contacts (`lucieCount = 0`, `sylphySpoilerCount = 0`, `hasFitz = true`, `crossWorldCount = 0`). On `360×800` narrow mobile (`v033r2-narrow360-sp-phone-settings.png`), all `28/28` proactive contact rows keep `flexWrap = "nowrap"` with `misalignedCount = 0` (checkbox and label crisply aligned on the same row, zero overflow); AI mode copy reads `直连当前主接口（轻量模式）` (`tavernHelperTermCount = 0`). | **PASS** |

---

## 4. Round 1 -> Round 2 Remediation Closure Log (`4 P1` + `4 P2` Closed)

Round 1 triggered joint UI/UX VETOs from `strict-qa-ui` & `blind-ux-player` (plus 2 P2 hygiene catches from `strict-qa-ai`) covering lingering `双桌面` copy, hidden native file input on Wallpaper page, `360px` contact checkbox wrapping, off-world/unborn proactive contact leaks, redundant terminal title echo, and technical jargon. All items were fixed strictly inside `src/scripts/04_ks_phone.js` (`0` edits to frozen worldbooks, regexes, loader, or status bar), locked into **`85/85`** Shift-Left unit tests (`+2` tests vs `v0.3.2`), and verified pixel-by-pixel across **8/8** fresh Round 2 exact-dimension PNGs:

| ID | Orig Sev | Round 1 Finding | Round 2 Fix & Independent Verification (`v033r2-*.png` + `85/85` Tests) | Status |
|---|---|---|---|---|
| **V033-UI-01** / **P1-UX-33-01** / **V033-AI-01** | **P1 (VETO)** | Wallpaper header (`壁纸与双桌面`), sub-app footer (`━━ 返回双桌面 ━━`), and slash help string retained legacy `双桌面` wording after removing Windmill mode. | Unified to `壁纸与桌面`, `━━ 返回桌面 ━━`, and updated slash command help; verified `dualDesktopCountEverywhere = 0` in source & `v033r2-*-wallpaper-layout.png` / `v033r2-*-settings.png`. | **CLOSED (R2)** |
| **P1-UX-33-02** | **P1 (VETO)** | Local wallpaper upload card showed opaque `IDB` abbreviation and lacked a clearly styled visible picker button. | Replaced copy with `离线保存在当前浏览器，无外链` (`idbAbbrCount = 0`), hid raw `<input type="file">`, and added high-contrast cyan `[🖼 选择本地壁纸]` (`111×32`, `fileClickTriggered = true`) + format/size hint; verified in `v033r2-desktop/mobile390-sp-phone-wallpaper-layout.png`. | **CLOSED (R2)** |
| **V033-UI-02** / **P2-UX-33-01** | **P1 (VETO)** | On `360×800` narrow mobile, proactive contact list checkboxes wrapped onto an isolated line above contact names. | Enforced `flexWrap: 'nowrap'`, `alignItems: 'flex-start'`, `flexShrink: '0'` checkbox & `minWidth: '0'; overflowWrap: 'anywhere'` text; verified `28/28` rows `misalignedCount = 0` in `v033r2-narrow360-sp-phone-settings.png`. | **CLOSED (R2)** |
| **V033-UI-03** | **P1 (VETO)** | Phone Settings proactive contact list displayed off-world / unborn roles (e.g. Mushoku `露西`/`塞妮丝`) inside Silver Palace Ch1. | Added `getProactiveSettingsContacts(stat)` scoping to `inActiveWorld || inCurrentSaveMvu || hasExistingChat` on top of chapter/spoiler-filtered `getMergedContacts(stat)`; verified Silver Palace Ch1 (`28` roles, `crossWorldLeaks = 0`) & Mushoku Ch4 (`23` roles, `lucieCount = 0`, `hasFitz = true`, `sylphySpoilerCount = 0`) live & in unit tests. | **CLOSED (R2)** |
| **V033-UI-04** / **P2-UX-33-02** | P2 | Phone home toolbar repeated the terminal name already shown directly above in the statusbar. | Kept full world terminal name in `.ks-p-statusbar` (`白银讯机` / `魔导通讯水晶`) and switched toolbar left label `[data-ks-home-page-label="1"]` to live page state (`自由桌面 · 第 1 页` / `第 2 页` / `全部应用`); verified in `v033r2-*-home*.png`. | **CLOSED (R2)** |
| **P2-UX-33-03** | P2 | Settings AI mode help text exposed developer API term `TavernHelper.generateRaw`. | Rewrote in plain language (`直连当前主接口（轻量模式），跳过主线冗余预设，响应快、省 Token。`); verified `tavernHelperTermCount = 0` in `v033r2-desktop-sp-phone-settings.png`. | **CLOSED (R2)** |
| **V033-AI-02** | P2 | R1 summary text cited 5 checkpoint labels while `evidence-bundle.json` serialized 4 checkpoints. | Enforced strict verbatim 4/4 parity (`checkpointCount: 4` — `preStart`, `afterImport`, `midTest`, `postShutdown`) across `evidence-bundle-r2.json` and board report. | **CLOSED (R2)** |

---

## 5. Remaining Non-Blocking Backlog P2 Observations & Explicit Untested Boundaries

### 5.1 Non-Blocking Backlog P2 Observations (`0 P0 / 0 P1`)
- **`V033R2-UI-01` (P2 — Pre-Existing Settings Sub-Card Polish)**: In `v033r2-narrow360-sp-phone-settings.png`, two legacy checkboxes inside the lower `上下文摘要与同步选项` card still use wrapping `.ks-p-row` on `360px` narrow screens (fully readable, unclipped) and reference `D-01 接口`; worth unifying to `flexWrap: 'nowrap'` + plain language in a future polish pass.
- **`V033R2-UI-02` (P2 — Minor Contact Subtitle Truncation)**: In Settings contact list subtitles (`v033r2-desktop/narrow360-sp-phone-settings.png`), `雾宁（数探事务所（S.T.A.T.S.）侦）` clips the trailing character `探` due to fixed subtitle length cap.
- **Carried-Forward Non-Blocking P2s from `v0.3.2` (`V032-AI-01..03`)**: UI presentation masking of `characterAttitude`/`innerThought` when `spoilerMasked === true` (`V032-AI-01`), E2E leak probe exclusion of folded `<details>`/`<lore_search>` blocks (`V032-AI-02`), and minor preset boilerplate notes (`V032-AI-03`) remain non-blocking backlog items from [qa-report-v0.3.2.md](qa-report-v0.3.2.md).

### 5.2 Explicit Untested Boundaries
1. **0-LLM Phone-Only Patch Scope (Inheriting `v0.3.2` Live-Streaming Proof)**: Because `v0.3.3` left `src/worldbook/`, `src/regex/`, `src/scripts/00_mvu_loader.js`, `src/ui/`, and all functional logic in `01`/`02`/`03` strictly untouched (`0` diff), live LLM streaming was not re-run in `v0.3.3`; live streaming roleplay, MVU/Zod updates, and Turn 2 backpack gift consumption remain covered by `v0.3.2`'s verified pristine-config run ([qa-report-v0.3.2.md](qa-report-v0.3.2.md)).
2. **Actual File Upload Execution for Local Wallpaper Picker**: `[🖼 选择本地壁纸]` was verified visually (`111×32`) on `1440×900` & `390×844` and confirmed to trigger the hidden `<input type="file">` (`fileClickTriggered = true`), without uploading a binary image file through the OS file dialog in headless Chromium.
3. **Author's Primary SillyTavern Instance (`port 8000`) & Human Acceptance (`driver-accepted`)**: Strictly untouched by isolation policy; final manual import, interactive play-check, and human acceptance on the author's primary SillyTavern host remain pending confirmation by the author (automation does **not** mark `driver-accepted`).
4. **Physical Mobile Hardware & Alternative Models/Presets**: Mobile ergonomics (`390×844` & `360×800`) were verified on headless Chromium responsive viewports; physical iOS/Android touch scrolling and alternative models/presets remain outside this run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.3.3`)`** — Zero-Tamper Hard Gate (`AD34205D...` `8/8` logged checkpoints + dual `verifier`), Frozen Worldbook/Regex/Status-Bar Proof (`0` diff), Single-Registry Dedup (`-3,972,183 B`), `npm run check` (`8/8` hard gates `High=0`, `6/6` suites / `85/85` tests PASS), Dual-Source Legacy Windmill Hot Recovery & 6-Fix Round 2 Closure, and **Unanimous 3/3 Permanent Acceptance Sign-Off** (`strict-qa-ai`: `9.7`/`9.9`, `strict-qa-ui`: `9.6`/`9.7`, `blind-ux-player`: `9.7`/`9.8`/`9.7`/`9.7`/`9.6`, Dim 5 `PASS`, `18/18` exact-dimension PNGs, **0 P0 / 0 P1**; awaiting final human confirmation on the author's main SillyTavern host).
