# KinderSurprise v0.2.5 Pristine-Config 3-Seat Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage 2.9 Acceptance Report**: This report records the complete **Round 1 -> Round 2** pristine-config multi-floor acceptance verification of **`KinderSurprise v0.2.5`** under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across all 10 runtime checkpoints and dual independent disk audits) and under **Permanent 3-Seat Acceptance Governance** (`AGENTS.md`: `strict-qa-ai` + `strict-qa-ui` + strictly blind zero-source `blind-ux-player`).
> - **Frozen Worldbook & Regex Manifest Guarantee**: `git diff -- src/worldbook/` = **`0` lines** and `git diff -- src/regex/manifest.json` = **`0` lines** (`148` worldbook entries & `12` regex definitions untouched vs `v0.2.4`; `status-bar-shell.html` `34,183` B SSOT byte-exact across `regex[1]` and `KS_Console`).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.

---

## 1. Release, Frozen-Source & Zero-Tamper Audit Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.2.5` (Stage 2.9 Status Bar Multi-Floor Anti-Bounce, Protagonist & Role Portrait Showcase, World-Adaptive Field Hiding & Mobile Docked FAB — Round 2 Final Build) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.2.5.png` (`12,850,288` bytes, 5 valid chunks, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`F38E152E3FAEA4262136FD2074B8E2E677358F715DA0D582FFFC211792BD77EC` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.2.5.json` (`4,755,021` bytes, deterministic dual-build verified)<br>`0953AE0101675059831FC6F9E0868BD518031096C8AEB1409B81D48E9A718F5A` |
| **Frozen Source Proof** | `git diff -- src/worldbook/` = **`0` lines**; `git diff -- src/regex/manifest.json` = **`0` lines** (`FROZEN_STATUS_LINES=0`; `status-bar-shell.html` `34,183` B SSOT verified across `regex[1]` & `KS_Console`) |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift); `npm run check`: `validate` **8/8** hard gates PASS (`High=0`), `verify` PASS, `test` **5/5** suites / **63/63** tests PASS (`8` parser, `17` opening/zod, `19` console, `9` phone, `10` regex/security; `0` fail, `0` skip) |
| **Card Composition** | `148` WB (`16` core + `63` Silver Palace + `69` Eminence in Shadow; `56` detail/summary pairs), `12` regexes, `5` scripts (`isMvuEventsBound=true`, 4 APIs `v0.2.5`), `2` world maps, `55` authorized media assets, `100` reverse cross-world gacha items |
| **Test Runtime** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down after R1 & R2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **3-Seat Acceptance Panel** | 1st Seat `strict-qa-ai` (AI Roleplay & Mechanics) · 2nd Seat `strict-qa-ui` (Strict Visual & Layout) · 3rd Seat `blind-ux-player` (Zero-Source Blind Audit) + Independent Disk Auditor `verifier` |
| **Final Release Verdict** | **`UNANIMOUS 3/3 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage 2.9 live rounds (**`10/10`** logged runtime checkpoints: `7` in Round 1 [`preStart`, `afterImport`, `resumeSceneA`, `before_EIS_Turn1`, `after_EIS_Turn1`, `midTest`, `postShutdown`] + `3` in Round 2 [`preStart`, `midTest`, `postShutdown`]) plus **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to pre-test snapshot `settings_default-user_20261222-171348.json`:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (canonical deep-key-sorted SHA-256 `C9933E50413FD1C7607727184EA7B26ABD637401A8CB48B5A2878EE41FE45EBA` also 100% identical)
- **Round 1 (`7/7`) & Round 2 (`3/3`) Runtime Checkpoints**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatch = true`)
- **Independent `verifier` Disk Audits (Post-R1 & Post-R2)**: `deepEqual = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization & Blind Isolation**: `verifier` confirmed `0` secret/token/private-host leaks across all evidence files, `0` source/backdoor strings in `player-journey-trace.json` & `r2-player-journey-trace.json`, and `16/16` valid exact-dimension PNGs (`IHDR` verified).

---

## 2. Unified 3-Seat Acceptance Scoreboard (Round 1 -> Round 2)

### 2.1 Standard 5 Engineering & QA Dimensions (1st & 2nd Seats)

| Dimension | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict | Seat |
|---|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | `9.4 / 10` | **`9.4 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | `9.8 / 10` | **`9.8 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 3 — Visual Design, Aesthetics & Typography** | `8.5 / 10` *(VETO)* | **`9.6 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 4 — Real Interaction Feel & Ergonomics** | `8.3 / 10` *(VETO)* | **`9.6 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | `PASS` | **`PASS`** | `0` / `0` | **PASS** | All Seats + `verifier` |

### 2.2 Blind First-Time Player 5 UX Dimensions (Permanent 3rd Seat — Zero Source Reading)

| Blind-UX Dimension (`blind-ux-player`) | Round 1 | **Round 2 Final** | Player-Perspective Verdict |
|---|---:|---:|---|
| **美观度 (Visual Cleanliness)** | `9.4 / 10` | **`9.7 / 10`** | Crisp Munin overview portrait + fullscreen Lightbox, lush `196×212` showcase, unclipped EIS full-body portraits, compact Visuals modal, right-docked mobile `📱` |
| **直觉性 (Intuitiveness)** | `8.3 / 10` | **`9.6 / 10`** | All 3 local-upload buttons clearly visible & clickable; click-to-zoom, dual-form switch, and world-adaptive cards feel immediately natural |
| **操作便捷度 (Interaction Convenience)** | `8.2 / 10` | **`9.6 / 10`** | Multi-floor 8-click role switching with zero bounce-back, one-step HTTPS & local upload, unobstructed narrow mobile layout |
| **所见即能改 (WYSIWYG Editability)** | `8.0 / 10` | **`9.7 / 10`** | Inline time/location/goal/money/affection/trust/form + both HTTPS and local image uploads for player, background, and every character |
| **文字精简度 (Copy Conciseness)** | `9.5 / 10` | **`9.7 / 10`** | Zero `羁绊契合度` / `战力与羁绊` / `不适用` dead cells and zero `IndexedDB` internal store names |

### 2.3 Dimension 5 Red-Line Checklist (`PASS`)

- **3-Viewport Exact-Dimension Visual Coverage (`16/16` Stage 2.9 PNGs)**: `12` Round 1 PNGs (`1440×900` ×7, `390×844` ×3, `360×800` ×2) + `4` Round 2 PNGs (`1440×900` ×3, `390×844` ×1) — all `16/16` inspected pixel-by-pixel with `overflowX = false`, `modalOverflowX = false`, `brokenImgCount = 0`, `collapsedFixedCount = 0`, and `0` banned legacy tokens.
- **Runtime & Protocol Red Lines**: `consoleErrorCount = 0`, `exceptionCount = 0`, `wirePromptPostEjs.rawEjsMessageCount = 0`, `callToolVisible = false` (`0` `<call_tool:*>` raw/rendered), `0` `innerHTML`/`window.confirm`/`window.prompt`/`character_allowed_regex`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`.

---

## 3. Core Pain Points, `P2-UX-04` & Dual-World Real-Streaming Verification

| Verification Area | Stage 2.9 (`v0.2.5`) Verified Live Evidence | Verdict |
|---|---|---|
| **Pain Point 1 — Multi-Floor Rapid Role-Switch Anti-Bounce-Back (P0)** | Scene A expanded across floors (`totalMountedStatusRoots=3`, Floor 0 = `2` roles [`阿芙`, `厄什栗`] vs Floor 4 = `5` roles [`法索`, `劳伦`, `阿芙`, `厄什栗`, `雷可司`]). Executed **8 consecutive back-and-forth visible clicks** (`0->1->2->0->1->3->4->4`), waiting **`720ms`** (`>=600ms`) after every click: **`bounceBackCount = 0`**, **`allDomNodesReused = true`** (in-place DOM reuse), `scrollLeft = 0` stable, every role rendered crisp `600×600` portrait at `opacity="1"`. | **PASS** |
| **Pain Point 2 — Protagonist Overview Portrait, Lightbox, `196×212` Role Showcase & Cid <-> Shadow Switch** | Overview `[data-field="playerPortrait"]` rendered official Munin portrait (`RV5XFd5i37Sq.webp`, `600×600`, `opacity="1"`, `88×116`, monogram hidden); clicking opened fullscreen `1440×900` Lightbox (`雾宁 · 主角立绘 (1 / 7)`, `600×600`, non-SVG) and role Lightbox (`雷可司 · 立绘 (1 / 7)`). Tuned desktop **`196×212`** showcase lushly filled `600×600` SP bust portraits (`阿芙` `194×210`, zero black bottom band) while keeping `520×537` EIS full-body cutouts (`contain`, `50% 0%`) 100% head-to-boot unclipped. Scene B Cid (`qxyLibmTCT0y.png`) -> Shadow (`SyHB1ho6x5wA.png`, `activeShadow=true`) switched cleanly and held steady after `750ms` (R1) & `700ms` (R2) with `0` bounce-back. Top `[data-ks-visual-player-section="1"]` (`玩家主角自定义头像 / 立绘`) rendered at top of Visuals modal (`isAtTopOfBody=true`). | **PASS** |
| **Pain Point 3 — World-Adaptive 4-Tab Sweep (Zero Legacy Clutter)** | Across ALL 4 tabs in Silver Palace (`overview`, `roles`, `inventory`, `plot`) and both Cid & Shadow views in Eminence in Shadow: **`totalBondAffinityVisible = 0`**, **`totalOldHeadingVisible = 0`** (`战力与羁绊`), **`totalBuShiYongVisible = 0`** (`不适用`), **`totalQiquVisible = 0`**; `战力与特征` & `反应釜属性` cleanly displayed; `[data-ks-detail="bondAffinity"]`, blank `signatureGear`, and blank `specialMark` all `hidden = true`. | **PASS** |
| **`P2-UX-04` — Mobile Docked `#ks-phone-fab` Clearance (`390×844` & `360×800`)** | Right-edge docked `38×38` compact `#ks-phone-fab` cleared `.ks-status-root` by **`+14px` horizontally** (`fabOverlapsStatusArea = false`) and cleared `#send_form` by **`+6px` vertically** (`fabAboveSendForm = true`) across all 5 mobile/narrow captures (`390×844` ×3, `360×800` ×2), `0` overflow. | **PASS** |
| **Scene A Real Streaming — 《白银之城》Ch2 扮演「雾宁」 (2 Multi-Floor Turns)** | Turn 1 (`mesId=2`, `116.9s`, `10,370` chars, `12` MVU diffs, `2` roles) & Turn 2 (`mesId=4`, `217.0s`, `18,150` chars, `21` MVU diffs, **`2 -> 5` roles** inserting `劳伦`, `法索`, `雷可司` + `莫格街火场尸检初报` key item). Rich Morgue St. -> River Constabulary arc with `<htmlcontent>` Case `#0914-B` & Rex/Lorin/Firtho confrontation. **`0` Act I/II prose/MVU spoilers** (`UVW`/`沃什`/`活体提银`/`银中毒`/`双脚浮肿`/`灰姑娘`/`蝼蚁` = `0` in `<story_scene>` & real `<UpdateVariable>` blocks), `0` clichés, `0` live `海基`, `0` `<call_tool:*>`. *(Turn 2 `rawUpdateTagLeaked: true` flag verified as a harness false positive from backticked `` `<UpdateVariable>` `` inside folded `<story_driver>` CoT `L305`; actual `<UpdateVariable>` `L463–L715` parsed & applied all `21` diffs cleanly.)* | **PASS** |
| **Scene B Real Streaming — 《想要成为影之实力者！》Ch2 存在且不顶替 (1 Turn)** | Turn 1 (`mesId=2`, `105.5s`, `8,593` chars, `8` MVU diffs, `4` roles: `希德`, `阿尔法`, `克莱尔`, `阿莱克西亚`). Authentic Cid mob comedy, fiery Claire, Mitsugoshi visitor Alpha handing map/bookmark to `店员努`, dual-face Alexia reacting to Zenon. **`0` Vol 2+ spoilers**, `0` `same_body` leaks, `8/8` valid Zod diffs, `rawUpdateTagLeaked = false`, `callToolVisible = false`, `rawEjsMessageCount = 0`. *(Cross-seat check confirmed Opening DOM input was default `"徐空"`, flowing 100% consistently to Floor 0 `身份.姓名` & Turn 1; only the R1 trace summary label carried a stale `"林渊"` string.)* | **PASS** |

---

## 4. Round 1 -> Round 2 Remediation Closure Log (`1 P1` + `4 P2` Closed)

Round 1's single blocking VETO (`V025-UI-01` / `P1-UX-29-01`, caught independently by both `blind-ux-player` and `strict-qa-ui`) plus 4 P2 polish items were resolved strictly in `src/scripts/02_ks_console.js` and `src/ui/templates/status-bar-shell.html` (`0` changes to `src/worldbook/` or `src/regex/manifest.json`), locked with Shift-Left regression Test #19 (`63/63 PASS`), and verified live across 4 fresh Round 2 exact-dimension PNGs:

| ID | Orig Sev | Round 1 Finding | Round 2 Fix & Independent Verification (`v025r2-*.png` + Test #19) | Status |
|---|---|---|---|---|
| **V025-UI-01** (`P1-UX-29-01`) | **P1 (VETO)** | In `v025-desktop-sp-visuals-player.png`, bare `<input type="file">` was globally hidden by SillyTavern's `input[type="file"] { display: none; }` (leaving blank black space under `或从本地选择…：`), and single-line HTTPS URL inputs stretched to `160px` tall inside column-flex `.ks-section-box`. | Explicitly hid all 4 file inputs and rendered visible styled `<button type="button">` upload triggers (`选择本地头像/立绘` `120×28px`, `选择本地背景图片` `116×28px`, `选择本地立绘` `92×28px`; live **`fileInputClickFired=true`**) + added `.ks-section-box > .ks-input { flex: 0 0 auto; min-height: 36px; }` with `type="url"` (`36px` height verified on both `1440×900` & `390×844` in `v025r2-*-sp-visuals-player.png`). | **CLOSED (R2)** |
| **V025-UI-02** (`P2-UX-29-02`) | P2 | `信任 XX (xxx)` wrapped its edit pencil `[✎]` onto a lonely second line on desktop Roles cards. | Locked `.ks-status-meter` to `inline-flex; white-space: nowrap` & balanced `.ks-status-affection` width (`trustSameLine=true` verified in `v025r2-desktop-sp-roles-polished.png` & `v025r2-desktop-eis-roles-shadow-polished.png`). | **CLOSED (R2)** |
| **V025-UI-03** | P2 | `184×240` desktop showcase left a ~55px dark bottom band under 1:1 `600×600` Silver Palace busts. | Tuned desktop showcase box to **`196×212`** (34px feather), making `600×600` SP busts fill lushly down to `点击查看大图` while keeping `520×537` EIS full-body portraits 100% head-to-boot unclipped. | **CLOSED (R2)** |
| **P2-UX-29-01** | P2 | Visuals modal subtitle exposed internal storage name `IndexedDB：ks_custom_visuals_db_v1`. | Replaced with plain Chinese `离线保存在当前浏览器` (`ks_custom_visuals_db_v1` count = `0` in DOM & Test #19). | **CLOSED (R2)** |
| **P2-UX-29-03** | P2 | Narrow mobile horizontal role rail stayed left-aligned when selecting right-side roles (`雷可司`/`希德`). | Added conditional scroll-into-view (±8px padding) inside `hydrateRoleSection()` only when active pill is clipped outside the visible rail window. | **CLOSED (R2)** |

---

## 5. Remaining Non-Blocking P2 Observations & Explicit Untested Boundaries

### 5.1 Remaining Non-Blocking P2 Observations (`0 P0 / 0 P1`)
- **`V025-UI-04` (P2 — Narrow `360px` Overview Wrap)**: Inside the `360×800` 2-column Overview grid, `(S.T.A.T.S.)` occasionally wraps its closing `)` onto a short line (minor cosmetic polish).
- **`V025-AI-01` (P2 — User-Preset `{{user}}` 3rd-Person Narrator Blend)**: Under `扮演原著主角` `雾宁` + `咩咩预设` (`{{user}}=徐空`), SP Turn 1 wrote `雾宁（徐空）` ×1 and Turn 2 used `徐空` ×12 in 3rd-person narrator prose while keeping all NPC dialogue (`雾宁`/`雾宁侦探`) and all `21` MVU `<UpdateVariable>` fields (`0` `徐空`) 100% `雾宁` (same user-preset interaction documented since `v0.2.2`; disappears whenever ST Persona aligns with played character; zero hidden prompt hacks).
- **`V025-AI-02` (P2 — Minor Token Slip)**: One English color token (`coral粉色`) occurred in SP Turn 2 prose (`L325`); zero functional impact.
- **Planned Upcoming Milestones**: Cross-world unified combat-tier rework (replacing `T0..T7`), integrating Worlds #3 and #4, and inherited minor Phone UX polish (`.ks-p-memory-dock` sticky footer, uniform monochrome Phone icons, consecutive manual `🔄 同步` dedup).

### 5.2 Explicit Untested Boundaries
1. **Local Image File Commit & Cross-Reload IndexedDB Persistence**: Round 2 verified real-host visibility, dimensions, zero overflow, and live click dispatch (`fileInputClickFired = true`) for all 3 styled upload triggers (`选择本地头像/立绘`, `选择本地背景图片`, `选择本地立绘`) plus offline unit coverage; selecting an actual binary image through the OS file dialog and reloading the browser to confirm cross-session IndexedDB hydration remains for manual real-world play.
2. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by isolation policy; all live tests executed on isolated `st-test-env` (`port 8123`).
3. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` & `360×800`) were verified via headless Chromium responsive viewports; native OS photo-picker sheets, soft-keyboard `visualViewport` behavior, and touch momentum on physical handsets remain untested.
4. **Alternative Models, Presets & Long-Horizon Multi-Chapter Play**: This acceptance proves the user's untouched pristine configuration (`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + `stream=true` + `function_calling=true` + `maxTokens=65535`); other models/presets and `20+` turn long-horizon multi-chapter sessions remain for real play.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.2.5`)`** — Zero-Tamper Hard Gate (`AD34205D...` `10/10` checkpoints + dual independent `verifier` disk audits), Frozen Source Proof (`src/worldbook/` & `src/regex/manifest.json` `0` diff), `npm run check` (`8/8` hard gates `High=0`, `63/63` tests PASS), and **Unanimous 3/3 Permanent Acceptance Sign-Off** (`strict-qa-ai`: `9.4` / `9.8`, `strict-qa-ui`: `9.6` / `9.6`, `blind-ux-player`: `9.7` / `9.6` / `9.6` / `9.7` / `9.7`, Dim 5 `PASS`, `16/16` exact-dimension PNGs, **0 P0 / 0 P1**).
