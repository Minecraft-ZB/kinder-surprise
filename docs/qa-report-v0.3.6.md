# KinderSurprise v0.3.6 Pristine-Config 6-Track Adversarial Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.3.6` Acceptance Report**: This report records the complete **Wave 4 -> Round 2** pristine-config live acceptance of **`KinderSurprise v0.3.6`** (**Avatar vs. HD Standing Portrait Architectural Separation**, **Silver Palace 3-Image `1024×1536` HD Pilot**, **Layout A Xenoblade-Style Feathered Full-Portrait Stage** eliminating widescreen giant-head cropping, **Mid-Chat Dual-Path Multi-Form Unlocking & Anti-Spoiler Avatar Isolation**, **390px Flexbox Footer-Locked 4-Tab Layout**, and **Phone Contacts Feathered Ambient Backdrop + Lightbox**) under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across **8/8** logged runtime checkpoints and dual independent disk audits).
> - **Zero Frozen Worldbook, Regex, Loader & `B1-13` Mutation Guarantee**: Relative to `v0.3.5` (`ae2c0e1`), `git diff ae2c0e1 --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js` = strictly **`0` lines** (`320` worldbook entries, `12` regexes, `00_mvu_loader.js`, and all `B1-13` `T0~T7` combat tier fields untouched), and `src/registry/media-urls.mjs` added strictly **`+3`** Silver Palace pilot HD WebP URLs (`120 -> 123`, `0` bulk WIP uploads).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Release, Frozen Boundary, Pilot Media Proof & Zero-Tamper Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.3.6` (Avatar/Portrait Split, Layout A Feathered Full-Portrait Stage, 3-Image Silver Palace HD Pilot & Phone Profile Lightbox — Round 2 Final Build; upgraded from `v0.3.5` `ae2c0e1`) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.3.6.png` (`14,999,216` bytes, 5 valid chunks, `allCrcOk=true`, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`A801393DA6FC3536CF8E2900A5BF315527450B5E7BFA5AA31CB5DD0ED65CCF5F` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.3.6.json` (`5,560,869` bytes, deterministic dual-build verified)<br>`E34536D1F8EF863B1861B710F35266306619BA916EE72508F2FA27DBC004F652` |
| **Card Composition & Wiring** | `4` Official Worlds (`silver-palace`, `eminence-in-shadow`, `arknights-endfield`, `mushoku-tensei`) · **`320`** WB · `12` Regexes · `5` Helper Scripts (`isMvuEventsBound=true`, all 4 APIs `v0.3.6`, `MVU_EXACT=true`, `status-bar-shell.html` SSOT exact, `0` unresolved placeholders) |
| **Single-Registry & Helper Dedup** | `KS_REGISTRY` strictly **1** copy inside `01_ks_opening.js` (`1,446,891` bytes; `0` copies in the other 4 scripts, **net savings `4,340,673` bytes / `4.14 MiB`**); `economy-helper.js` cleanly inlined into `01_ks_opening.js`, `02_ks_console.js`, and `04_ks_phone.js` |
| **Pilot Media Scope (`+3` Exact)** | `src/registry/media-urls.mjs` strictly **`120 -> 123`** (`109` portraits + `14` scenes, `delta = +3`, `removed = 0`, `0` bulk WIP uploads): 3 Silver Palace `1024×1536` HD WebP pilot portraits — Munin (`WfMpe19K2BIp.webp`), Ashley (`bLXGUXqXIrLD.webp`), Cinderella (`Z7sas7Ce310l.webp`); `112` roles / `646` dual-domain links (`2` split-pilot characters) |
| **Frozen Boundary Proof** | `git diff ae2c0e1 --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js` = strictly **`0` lines**; `B1-13` (`tier:`/`战力等级`/`战力基准`/`当前战斗力`/`T0~T7`) = **`0` lines**; `xenoblade-world/`, read-only work libraries & blueprint PNG (`56B83A8B...`) untouched; all `16` modified files pure LF (`CRLF=0`, `BOM=0`) |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift, `320` entries); `validate.mjs` **8/8** PASS (`High=0`, ReDoS max `0.17ms < 50ms`); `verify-roundtrip.mjs` **PASS**; `run-tests.mjs` **6/6** suites / **`112/112`** tests PASS (`character-parser` `9/9`, `opening-and-zod` `28/28`, `console-ui` `32/32`, `phone-apps` `23/23`, `economy` `7/7`, `regex-and-security` `13/13`; `+6` tests vs `v0.3.5`, `0` fail, `0` skip) |
| **Test Runtime & Shutdown** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`, 0-LLM visual/interaction sprint inheriting `v0.3.5` live-streaming proof); cleanly shut down after Wave 3 & Round 2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **Final Release Verdict** | **`UNANIMOUS 6/6 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)` + `2/2` `@verifier` `100% PASS`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage `v0.3.6` live rounds (**`8/8`** logged runtime checkpoints: **`4/4`** in Wave 3 + **`4/4`** in Round 2 [`preStart`, `afterImport`, `midTest`, `postShutdown`]) plus **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to the untouched pre-test user snapshot:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (canonical deep-key-sorted SHA-256 `C9933E50413FD1C7607727184EA7B26ABD637401A8CB48B5A2878EE41FE45EBA` also 100% identical)
- **All Runtime Checkpoints (`8/8` across Wave 3 & R2)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatched = true`)
- **Independent `verifier` Disk Audits (Wave 4 & Round 2)**: `deepEqual = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization, Blind Isolation & Screenshot Integrity**: `verifier` confirmed `0` secret/token/private-host leaks across all Wave 3 & R2 evidence bundles, `0` source/backdoor identifiers in `player-journey-trace.json` & `player-journey-trace-r2.json`, and **`24/24`** valid exact-dimension PNGs (`IHDR` verified: `18` Wave 3 + `6` Round 2; `1440×900` ×17, `390×844` ×6, `360×800` ×1; `0` broken images, `0` horizontal overflow, `0` console/page errors).

---

## 2. 6-Track Adversarial Swarm Wave 4 -> Round 2 Score & Sign-Off Matrix

| Track / Auditor Seat | Isolation | Wave 4 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---|---:|---|
| **1. `audit-opening`** *(Opening Protagonist Preview)* | Zero-Source Blind | `9.2 / 9.0 / 9.0 / 9.3` (avg `9.13`) | **Held** (`9.13`) | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Layout A, Forms & 390 Footer)* | Read-Only Visual | `9.1 / 8.3 / 8.9 / 8.9` *(VETO)* | **`9.3 / 9.3 / 9.3 / 9.2`** (avg **`9.28`**) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **3. `audit-phone-economy`** *(Phone Profile Feathered + LB)* | Zero-Source Blind | `8.8 / 7.2 / 7.5 / 9.2` *(SIGN-OFF)* | **`9.6 / 9.4 / 7.8 / 9.3`** (avg **`9.03`**, `+2.2` layout) | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(Frozen Red-Line Check)* | Read-Only Deep | `9.1 / 9.3 / 9.3 / 9.0` (avg `9.18`) | **Held** (`9.18`, `0` frozen diff) | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(21 Fuzz & Dual-Slot Guard)* | Read-Only + Fuzz | `VETOED` (`A-P1-01/02`) | **`21/21` fuzz PASS**, `112/112` tests, `0` frozen diff | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-newcomer-e2e`** *(Cross-Module 3s Newcomer)* | Zero-Source Blind | `VETOED` (`P1-1/2`) | **`6/6` R2 blind screenshots PASS** | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **Independent `verifier`** *(Disk, Hash & Isolation)* | Read-Only Disk | **PASS** (`18/18` PNG) | **PASS** (`6/6` PNG, `112/112` tests) | `0` / `0` | **`2/2 100% PASS` (`24/24` PNG)** |

---

## 3. Core Architecture & Silver Palace 3-Image Pilot Verification Matrix

| Verification Domain | Verified Evidence (Wave 3 + Round 2 Live & `112/112` Tests) | Verdict |
|---|---|---|
| **Avatar vs. HD Standing Portrait Architectural Split** | Cleanly separated small avatars (`avatarUrl` / `formAvatars`) from HD standing portraits (`portraitUrl` / `formPortraits` / `portraitKind`) across Opening, Status Bar, Visuals Console (dual independent avatar/portrait upload & reset slots), and Phone Contacts. Opening Protagonist Preview (`v036-desktop-opening-munin-preview.png`, `v036-mobile390-opening-munin-preview.png`) shows crisp hat-to-shoulder square avatar in selector buttons paired with full 2:3 vertical night-street standing card (`WfMpe19K2BIp.webp`) with near pixel-matched text height on `390×844`. | **PASS** |
| **Layout A — Xenoblade-Style Feathered Full Portrait & Legacy 3-Ratio Compatibility** | Replaced cropped widescreen giant-head framing with `feathered-contain` + `--ks-portrait-edge-bg` `blur(22px)` matching ambient dark backdrop + dual `.ks-*`/`.custom-ks-*` DOMPurify CSS immunity (with dual-domain fallback resetting `--ks-portrait-edge-bg` cleanly). Verified `1024×1536` HD Silver Palace pilot (`WfMpe19K2BIp.webp`, `bLXGUXqXIrLD.webp`, `Z7sas7Ce310l.webp`), uncropped Pure Art (`隐藏面板` with monochrome `⤢ 放大`, `v036-r2-desktop-sp-munin-pure-art.png`), `1024×1536` fullscreen Lightbox, and zero-regression compatibility across all 3 legacy aspect ratios (`600×600` headshot, `2048×2048` Endfield splash, `709×1289` Mushoku fullbody). | **PASS** |
| **Multi-Form Unlocking & Anti-Spoiler Avatar/Portrait Isolation** | In Silver Palace Ch2 masked state (`v036-r2-desktop-sp-ch2-ashley-masked.png`), Ashley uses warm study face crop (`bLXGUXqXIrLD.webp` + `fullbody`) for both rail avatar & Phone Contacts avatar (`leakCinderellaAvatar=0`, `leakCinderellaPortrait=0`), hides `roleFormBar`, rejects `switchCharacterForm('灰姑娘')` (`ok: false`, `0` MVU mutation), and force-locks dirty Ch2 saves in Phone. Mid-chat `toggleFreeMode(true)` OR `jumpToChapter('silver-palace', 3)` instantaneously unlocks `['厄什栗', '灰姑娘']` in BOTH Console & Phone (`v036-r2-desktop-sp-midchat-unlock-cinderella.png`): toggling to `灰姑娘` synchronously switches rail avatar (`JT1iXzWhmQbk.webp`, `headshot`), HD portrait & ambient blur (`Z7sas7Ce310l.webp`, `1024×1536`) with `0` bounce-back over `1.2s`, and toggling back to `厄什栗` restores `bLXGUXqXIrLD.webp` losslessly. | **PASS** |
| **Mobile `390×844` Footer-Locked 4 Tabs & Phone Contacts Feathered Profile** | Refactored `.ks-status-stage-body` into a Flexbox container (`calc(100dvh - 210px)`) with single-line ellipsis on long era clocks (`三年前 · 浮行之宫授勋日 19...` + `自由模式`, `timeRectTop=93` / `modeRectTop=91`): all 4 bottom tabs (`概览 / 角色 / 持有 / 剧情`) lock securely inside the first viewport (`bottom=675 <= 844`, `allTabsVisibleInViewport=true`, `overflowX=false`, `v036-r2-mobile390-sp-free-cinderella.png`). Phone Contacts profile portrait upgraded to Layout A ambient blurred backdrop (`--ks-contact-portrait-bg`, `blur(18px)`) + feathered edge mask + monochrome `[⤢ 大图]` Lightbox (`[data-ks-phone-lightbox="1"]`, auto-destroyed on app/chat leave) across `1440×900` & `390×844` (`v036-r2-desktop-phone-contacts-feathered.png`, `v036-r2-mobile390-phone-contacts-feathered.png`). | **PASS** |

---

## 4. Wave 4 -> Round 2 VETO & Polish Closure Log (`3 P1` + `4 P2` Closed)

Wave 4 triggered targeted VETOs from `audit-status-bar`, `audit-scripts-stability`, and `audit-newcomer-e2e` alongside 4 P2 polish items. All 7 items were resolved strictly in `src/registry/`, `src/ui/`, and `src/scripts/` (`0` edits to frozen worldbooks, regexes, loader, or `B1-13`), locked into **`112/112`** automated tests (`+2` suites from Wave 4 `110` -> Round 2 `112`), and verified across **6/6** fresh Round 2 exact-dimension PNGs plus 21 live adversarial checks:

| ID | Orig Sev | Wave 4 Finding | Round 2 Fix & Independent Verification (`v036-r2-*.png` + `112/112` Tests) | Status |
|---|---|---|---|---|
| **R2-P1-01** (`#859 A-P1-01/02`, `#860 A-P1-01`, `#858 P1-1`) | **P1 (VETO)** | Frozen Ch2 saves (`rec.可用形态 = ['厄什栗']`) failed to unlock `['厄什栗', '灰姑娘']` mid-chat on `toggleFreeMode(true)` / `jumpToChapter(3)` in Console & Phone; Ch2 needed strict switch rejection & dirty-save hard lock. | Added `collectMergedRawForms` + `syncUnlockedCharacterFormsInPlace` across mode/chapter transitions & `switchCharacterForm` gate in `02_ks_console.js`; merged registry+MVU forms with `resolveSafeFormForMedia` dirty-save lock in `04_ks_phone.js`. Verified live (`v036-r2-desktop-sp-midchat-unlock-cinderella.png`) & `21/21` fuzz PASS. | **CLOSED (R2)** |
| **R2-P1-02** (`#860 A-P1-02`, `#858 C/P1`) | **P1 (VETO)** | On `390×844` mobile in Free Mode with long era + form bar, the 4 bottom Status Bar tabs were pushed below the viewport. | Added single-line ellipsis on long era clock + Flexbox `calc(100dvh - 210px)` locked footer in `status-bar-shell.html` & `#ks-console-style`. Verified `timeRectTop=93`/`modeRectTop=91`, 4 tabs `bottom=675 <= 844`, `overflowX=false` (`v036-r2-mobile390-sp-free-cinderella.png`). | **CLOSED (R2)** |
| **R2-P1-03** (`#858 P1-2`) | **P1 (VETO)** | In Ch2 masked state, Ashley's small rail/contacts circle avatar still showed the fiery Cinderella art (`JT1iXzWhmQbk.webp`), clashing with her warm study portrait. | Added `formAvatars` for `SP-CHAR-CINDERELLA-001` (`厄什栗 -> bLXGUXqXIrLD.webp` with `fullbody` facial crop; `灰姑娘 -> JT1iXzWhmQbk.webp` `headshot`). Verified `leakCinderellaAvatar=0` in Console & Phone (`v036-r2-desktop-sp-ch2-ashley-masked.png`). | **CLOSED (R2)** |
| **#856 `[v036-A-P2-1]`** | P2 | Phone Contacts vertical portrait slot showed flat dark side bars with hard vertical seams and lacked a full-size viewer. | Upgraded to Layout A ambient blurred backdrop (`--ks-contact-portrait-bg`, `blur(18px)`) + feathered edge mask + monochrome `[⤢ 大图]` Lightbox with clean teardown on app/chat switch (`v036-r2-desktop/mobile390-phone-contacts-feathered.png`, layout score `+2.2`). | **CLOSED (R2)** |
| **#858 `P2-3`** | P2 | Pure Art mode floating zoom button still used colorful emoji `🔍 放大`. | Unified to sleek monochrome `⤢ 放大` (`hasMonoSymbol=true`, `hasColorEmoji=false`, `v036-r2-desktop-sp-munin-pure-art.png`). | **CLOSED (R2)** |
| **#859 `A-P2-01`** | P2 | `normalizeCustomImageUrl` & `toSafeCssBgUrl` needed explicit ASCII control character & CSS escape rejection. | Blocked `/["'()\\\s<>{}`\u0000-\u001f\u007f]/` across Console & Phone; `13/13` malicious URL/CSS-injection payloads rejected cleanly. | **CLOSED (R2)** |
| **#860 `A-P2-01`** | P2 | Ashley header subtitle repeated `数探事务所`, and extended traits displayed meta phrasing `见阶段差异`. | Deduplicated header subtitle to `砾区` & stripped `见阶段差异` in pure display layer (`stageMetaLeakCount=0`, `v036-r2-desktop-sp-ch2-ashley-masked.png`, `v036-r2-desktop-sp-midchat-unlock-cinderella.png`). | **CLOSED (R2)** |

---

## 5. Remaining Non-Blocking P2 Notes, C-Class Observations & Explicit Untested Boundaries

### 5.1 Remaining Non-Blocking P2 Polish Notes (`0 P0 / 0 P1`)
- **Opening Preview (`#855`)**: Desktop Munin preview card has generous right-side whitespace after 2-line bio (optional future Lightbox/tags); when playing canon lead Munin, partner Hugin's disposition selector still lists `我顶替其戏份` (safely defaults to `照常存在`).
- **Phone Contacts Profile (`#873`)**: Carried-forward legacy `[v036-A-P2-2]` (`当前态度` field retains prompt-style `称呼：...变化原因：...` phrasing in profile view).
- **Deferred Roadmap**: Bulk replacement of remaining characters with newly generated HD portraits (zero code rework needed under the separated `avatarUrl`/`portraitUrl` architecture) and `B1-13` D&D combat rating overhaul remain planned for subsequent stages.

### 5.2 C-Class Neutral Observations (Zero Mid-Cycle Throttling/Downgrades)
- Across all `24/24` verified exact-dimension PNGs (`1440×900` ×17, `390×844` ×6, `360×800` ×1), `consoleErrorCount=0`, `exceptionCount=0`, `brokenImages=0`, and `horizontalOverflow=false`.
- Layout A full-stage backdrop maintains the inherent aesthetic trade-off between atmospheric full-card art and floating translucent info cards (mitigated cleanly by 1-tap `隐藏面板` Pure Art mode and `[⤢ 放大]` / `[⤢ 大图]` Lightbox).

### 5.3 Explicit Untested Boundaries
1. **0-LLM Visual & Architecture Sprint (Inheriting `v0.3.5` Live Streaming Proof)**: Because `v0.3.6` made strictly `0` changes to `src/worldbook/` (`320` entries), `src/regex/` (`12` entries), and `src/scripts/00_mvu_loader.js`, live LLM streaming was not re-run in `v0.3.6`; live 2-turn streaming roleplay, natural era preservation, and MVU sync remain backed by `v0.3.5`'s verified pristine-config run ([qa-report-v0.3.5.md](qa-report-v0.3.5.md)).
2. **Author's Primary SillyTavern Instance (`port 8000`) & Human Acceptance (`driver-accepted`)**: Strictly untouched by isolation policy; final manual import, visual inspection, and human sign-off on the author's primary SillyTavern host remain pending confirmation by the author (automation does **not** mark `driver-accepted`).
3. **Physical Mobile Hardware & Alternative Models/Presets**: Mobile viewports (`390×844` & `360×800`) were verified on headless Chromium; physical iOS/Android `100dvh` soft-keyboard behavior and alternative models/presets remain outside this run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.3.6`)`** — Zero-Tamper Hard Gate (`AD34205D...` **`8/8`** logged checkpoints + **`2×`** independent `verifier`), Frozen Red-Line Proof (`src/worldbook/`/`src/regex/`/`00_mvu_loader.js`/`B1-13` strictly `0` diff), Exact `+3` Silver Palace `1024×1536` HD Pilot (`120 -> 123`), Single-Registry Dedup (`-4,340,673 B`), `npm run check` (`8/8` hard gates `High=0`, `6/6` suites / **`112/112`** tests PASS), and **Unanimous 6/6 Adversarial Swarm Sign-Off** (`audit-opening` `9.13`, `audit-status-bar` `9.28`, `audit-phone-economy` `9.03`, `audit-worldbook-ai` `9.18`, `audit-scripts-stability` `21/21` fuzz PASS, `audit-newcomer-e2e` `SIGN-OFF`; **`24/24`** exact-dimension PNGs, **0 P0 / 0 P1**; awaiting final human confirmation on the author's main SillyTavern host).
