# KinderSurprise v0.3.7 Pristine-Config 6-Track Adversarial Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.3.7` Acceptance Report**: This report records the complete **Round 1 -> Round 2** pristine-config live acceptance of **`KinderSurprise v0.3.7`** (**4-World Dual-Orientation HD Portrait Library** — 85 vertical+horizontal pairs = 170 HD WebP assets, `288` total media with `0` orphans, `7/7` former `NO_AVATAR` roles completed, blue-haired purple-eyed `sp_ashley` replacing legacy pilot — paired with **Responsive `cinema-wide` 16:9 Desktop / `mobile-hero` 2:3 Portrait Status Bar**, **Dual-Variant Fullscreen Lightbox**, and **Real-Host ST Column-Width & Laptop-Viewport Remediation**) under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across **8/8** logged runtime checkpoints and dual independent disk audits).
> - **Zero Frozen Worldbook, Regex, Loader & `B1-13` Mutation Guarantee**: Relative to `v0.3.6` (`811c766`), `git diff 811c766 --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js` = strictly **`0` lines** (`320` worldbook entries, `12` regexes, `00_mvu_loader.js`, and all `B1-13` `T0~T7` combat tier fields untouched).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Release, Dual-Orientation Media Scale, Frozen Boundary & Zero-Tamper Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.3.7` (4-World Dual-Orientation HD Portraits, `cinema-wide` / `mobile-hero` Adaptive Stage & Dual-Variant Lightbox — Round 2 Final Build; upgraded from `v0.3.6` `811c766`) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.3.7.png` (`15,486,048` bytes, 5 valid chunks, `allCrcOk=true`, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`BA2CBB74453BFC88F3BC3A2068F21C5EF1DAD177E0434F9B76D653D168EF3937` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.3.7.json` (`5,743,430` bytes, deterministic dual-build verified)<br>`533436596B317040185916150A6A5A4C1A3A1FAA06E02E8D9186358588A58D93` |
| **Card Composition & Wiring** | `4` Official Worlds (`silver-palace`, `eminence-in-shadow`, `arknights-endfield`, `mushoku-tensei`) · **`320`** WB · `12` Regexes · `5` Helper Scripts (`isMvuEventsBound=true`, all 4 APIs `v0.3.7`, `MVU_EXACT=true`, `status-bar-shell.html` SSOT exact with 15/15 Round 2 CSS mirror rules aligned, `0` unresolved placeholders) |
| **Single-Registry & Helper Dedup** | `KS_REGISTRY` strictly **1** copy inside `01_ks_opening.js` (`0` copies in the other 4 scripts); `economy-helper.js` cleanly inlined into `01_ks_opening.js`, `02_ks_console.js`, and `04_ks_phone.js` |
| **4-World Dual-HD Media Proof** | **85 pairs = 170 HD WebP images** uploaded (`340/340` dual-domain HTTP 200); `KS_MEDIA_URLS` exact **`288`** assets (`190` vertical + `84` horizontal 16:9 + `14` scenes), **`0` orphans**, `112` roles / `1,005` links (`65` split / `74` wide-CG roles); **`7/7`** former `NO_AVATAR` roles completed (`FELIANA`, `AUGURIA`, `NU`, `LAMBDA`, `CHRISTINA`, `NEFARITH`, `FIONA`); blue-haired purple-eyed `sp_ashley` (`hd-sp_ashley-v/h.webp`) completely replaced legacy pilot (`0` `pilot-03a-ashley` hits); full 4-world multi-form anti-spoiler isolation verified; `0` `xenoblade` / `0` banned legacy tokens |
| **Frozen Boundary Proof** | `git diff 811c766 --numstat -- src/worldbook/ src/regex/ src/scripts/00_mvu_loader.js` = strictly **`0` lines**; `B1-13` (`tier:`/`战力等级`/`战力基准`/`当前战斗力`/`T0~T7`) = **`0` lines**; `xenoblade-world/`, read-only work libraries & blueprint PNG (`56B83A8B...`) untouched; all `21` modified files pure LF (`CRLF=0`, `BOM=0`) |
| **Offline Gate Baseline** | 4-command pipeline Exit `0`: `sync-worldbook-manifest --check` **PASS** (`320` entries, `0` drift); `validate.mjs` **8/8 PASS (`High=0`, ReDoS max `0.18ms < 50ms`)**; `verify-roundtrip.mjs` **PASS** (3-way `deepDiff=0` + deterministic dual-build SHA-256); `run-tests.mjs` **6/6 suites / `117/117` tests PASS** (`character-parser` `9/9`, `opening-and-zod` `29/29`, `console-ui` `34/34`, `phone-apps` `24/24`, `economy` `7/7`, `regex-and-security` `14/14`; `+5` tests vs `v0.3.6`, `0` fail, `0` skip) |
| **Test Runtime & Shutdown** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`, 0-LLM visual/layout sprint inheriting `v0.3.5` live-streaming proof); cleanly shut down after R1 & R2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **Final Release Verdict** | **`UNANIMOUS 6/6 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)` + `2/2` `@verifier` `100% PASS`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage `v0.3.7` live verification rounds (**`8/8`** logged runtime checkpoints: **`4/4`** in Round 1 + **`4/4`** in Round 2 [`preStart`, `afterImport`, `midTest`, `postShutdown`], plus early-abort pre-fix verification in `#905`) and **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to the untouched pre-test user snapshot:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`
- **All Runtime Checkpoints (`8/8` across R1 & R2)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allMatched = true`, `everyShaMatches = true`)
- **Independent `verifier` Disk Audits (Wave 4 & Round 2)**: `OAI_EXACT_MATCH = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization, Blind Isolation & Exact IHDR Coverage**: `verifier` confirmed `0` secret/token/private-host leaks across all R1 & R2 evidence bundles, `0` source/backdoor identifiers in `player-journey-trace.json` & `player-journey-trace-r2.json`, and **`43/43`** valid exact-dimension PNGs (`IHDR` verified: **Round 1 `27/27`** [`1440×900` ×20, `1280×800` ×1, `390×844` ×6] + **Round 2 `16/16`** [`1440×900` ×14, `1280×800` ×1, `390×844` ×1]; `0` broken images, `0` horizontal overflow, `0` console/page errors).

---

## 2. 6-Track Adversarial Swarm Wave 4 -> Round 2 Score & Sign-Off Matrix

| Track / Auditor Seat | Isolation | Wave 4 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---|---:|---|
| **1. `audit-opening`** *(Opening Blue-Hair Avatar & Layout)* | Zero-Source Blind | **`9.1 / 10`** (`9.2/9.1/9.0/9.2`) | **Held (`9.1`)** | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Dual-HD Visual Comfort Veto Seat)* | Read-Only Visual | `8.08 / 10` *(VETO: `[A-P1-01/02]`)* | **`9.48 / 10`** (`9.6/9.4/9.5/9.4`, **`+1.40`**) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **3. `audit-phone-economy`** *(Phone Profile & Dual Lightbox)* | Zero-Source Blind | **`9.3 / 10`** (`9.8/9.6/8.2/9.5`) | **Held (`9.3`)** | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(Frozen Lines, 288 Media & Masks)* | Read-Only Deep | **`9.28 / 10`** (`9.3/9.5/9.3/9.0`) | **Held (`9.28`)** | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(Mirror CSS, Security & Tests)* | Read-Only + Fuzz | `9.5 / 10` *(SIGN-OFF)* | **`9.7 / 10`** (`16/16` R2 fuzz, `117/117` tests) | `0` / `0` | **`SIGN-OFF`** |
| **6. `audit-newcomer-e2e`** *(5 Comfort Red-Lines Veto Seat)* | Zero-Source Blind | `6.8 / 10` *(VETO: desktop `4.2`)* | **`9.35 / 10`** (desktop `9.3`, mobile `9.4`, **`+2.55`**) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **Independent `verifier`** *(Disk, Hash, 43 PNG & Isolation)* | Read-Only Disk | **PASS** (`27/27` PNG) | **PASS** (`16/16` PNG, `117/117` tests) | `0` / `0` | **`2/2 100% PASS` (`43/43` PNG)** |

---

## 3. End-to-End Troubleshooting & Round 1 -> Round 2 VETO Closure Record

### 3.1 Pre-Wave-4 Real-Host P0 Catch & Shift-Left Fix (`#905`)
- **Live Discovery on Real SillyTavern (`chat_width = 50%`)**: Under real ST desktop column geometry, `1440×900` produces `rootW = 599px` and `1280×800` produces `rootW = 519px` (only `1920×1080` reached `839px`). Because `resolveStageMode()` compared `rootW` directly against `STAGE_WIDE_BREAKPOINT = 720`, **both `1440×900` and `1280×800` misrouted into `mobile-hero`** (disabling all 84 horizontal 16:9 CGs on mainstream laptops/desktops).
- **Root Fix & Shift-Left Lock**: Split viewport vs. container breakpoints in `02_ks_console.js` to `(vw > 0 && vw < 720) || width < 480` for `mobile-hero` (`390×844` -> `rootW=267px`), routing `width >= 480` desktop containers cleanly to `cinema-wide` (when wide CG exists) or `layout-a` (when portrait-only, e.g., Hugin / Ch1 green-haired child Sylphy). Locked into `test-console-ui.mjs` (`vw=1440/rootW=599` & `vw=1280/rootW=519` -> `cinema-wide`; `vw=390/rootW=267` -> `mobile-hero`).

### 3.2 Round 1 VETO -> Round 2 Artbook-Grade Closure (`2 P1` + `4 P2` Closed)

Round 1 visual audits (`#919` `audit-newcomer-e2e` & `#920` `audit-status-bar`) issued strict VETOs on right-edge face slicing (`object-position: 42% 16%`) across 10/14 wide CGs and `1280×800` footer clipping below ST's send form. All 6 Round 1 items were resolved symmetrically across `status-bar-shell.html` and `#ks-console-style` (`15/15` mirror rules verified), locked into `117/117` automated tests, and verified pixel-by-pixel across **16/16** fresh Round 2 exact-dimension PNGs:

| ID | Orig Sev | Round 1 Finding | Round 2 Fix & Independent Pixel Verification (`v037-r2-*.png` + `117/117` Tests) | Status |
|---|---|---|---|---|
| **`[A-P1-01]`** (`#919`, `#920`) | **P1 (VETO)** | `cinema-wide` `object-position: 42% 16%` shifted 16:9 portraits rightwards, slicing faces/eyes on the right frame edge across `1280×800` and `1440×900` (e.g., Munin, Akane 712, Nanahoshi, Perlica). | Shifted anchor to golden right-window framing **`object-position: 76% 16%`** (pushing excess crop under the left scrim). Verified **14/14** wide CGs centered cleanly with `0` right-edge clipping AND `0` left-column face overlap across all 4 worlds (`v037-r2-d1280-sp-munin-wide.png`, `v037-r2-d1440-sp-munin-wide.png`, `v037-r2-d1440-sp-ch2-ashley-bluehair.png`, `v037-r2-d1440-sp-free-cinderella-wide.png`, `v037-r2-d1440-sp-auguria-new.png`, `v037-r2-d1440-mt-fitz-wide.png`, `v037-r2-d1440-mt-sylphy-married-wide.png`, `v037-r2-d1440-mt-nanahoshi-masked-wide.png`, `v037-r2-d1440-eis-alpha-wide.png`, `v037-r2-d1440-eis-natsume-wide.png`, `v037-r2-d1440-eis-rose666-wide.png`, `v037-r2-d1440-eis-akane712-wide.png`, `v037-r2-d1440-ef-perlica-wide.png`, `v037-r2-d1440-ef-fiona-new.png`). | **CLOSED (R2)** |
| **`[A-P1-02]`** (`#919`, `#920`) | **P1 (VETO)** | On `1280×800` laptops, the 4 bottom Status Bar tabs were pushed below ST's quick-reply / send form. | Added `min-height: min(440px, calc(100dvh - 390px)); max-height: min(480px, calc(100dvh - 390px))` (exempting `inventory`/`plot`) + `.ks-status-footer { flex: 0 0 auto }`. Verified `1280×800` `stageBodyHeight=410`, **`footerBottom=629 <= sendFormTop=646`** (`v037-r2-d1280-sp-munin-wide.png`), `1440×900` stays `480px` (`729 <= 746`), and `390×844` keeps `mobile-hero` (`heroH=192`, `681 <= 690`, `v037-r2-m390-sp-munin-hero.png`). | **CLOSED (R2)** |
| **`[A-P2-01]`** | P2 | Compact 3-column metrics felt tight on `1280×800` left panel. | Adjusted `.ks-status-affection { gap: 5px }`, `10.5px`/`9.5px` typography & `flex-wrap: wrap`; verified balanced breathing room in `v037-r2-d1280-sp-munin-wide.png`. | **CLOSED (R2)** |
| **`[A-P2-02]`** | P2 | Thick gray center scrollbar visually bisected the `cinema-wide` canvas. | Refined to `4px` ultra-subtle scrollbar (`rgba(148,163,184,.16)` / hover `.42`, transparent track); verified unobtrusive across all 14 wide frames. | **CLOSED (R2)** |
| **`[v037-P2-1]`** | P2 | Dual-variant Lightbox title showed minor duplication (`雾宁 · 立绘 · 横版 CG`). | Stripped trailing `· 立绘` in dual-variant mode while preserving single-image and protagonist-prefix titles; verified **`雾宁 · 横版 CG (1 / 4)`** in `v037-r2-d1440-sp-lightbox-wide.png`. | **CLOSED (R2)** |
| **`P2-2` Security** (`#934`) | P2 | `pickSafeLightboxUrl` needed explicit ASCII control-character filtering matching `normalizeCustomImageUrl`. | Blocked `/[\u0000-\u001f\u007f]/` on both `data:image/` and external URLs (`02_ks_console.js:8568`); verified in `test-console-ui.mjs` & `16/16` live adversarial checks. | **CLOSED (R2)** |

---

## 4. Multi-World Feature & Dual-Endpoint Coverage Summary (`43/43` PNGs)

- **Opening Lobby (`v037-d1440-opening-sp-bluehair.png`)**: Blue-haired purple-eyed `厄什栗` (`7hXYqMf8Us9e.webp`) renders crisply with `0` flame/Cinderella spoiler; companion avatars (`海基`, `红蔷薇`, `雷可司`) unclipped; clear range hints (`好感 -100~100 · 信任 0~100`).
- **Phone Profile & Dual-Variant Lightbox (`v037-m390-phone-profile-hero.png`, `v037-d1440-phone-profile-and-lightbox.png`)**: `390×844` renders feathered 2:3 vertical HD portrait (`1280×1920`) with monochrome `[⤢ 大图]`; `1440×900` Lightbox displays crisp 16:9 wide CG with `[横版 CG]` / `[竖版立绘]` toggle pills & `[- 100% +]` zoom controls (`0` overflow, `0` broken images).
- **4-World Multi-Form Anti-Spoiler & Fallback Matrix**:
  - **Silver Palace**: Ch2 masked blue-haired `厄什栗` (`cinderellaLeakCount=0`, `formBarHidden=true`) -> Free/Ch3 unlocked `灰姑娘` (`v037-r2-d1440-sp-ch2-ashley-bluehair.png`, `v037-r2-d1440-sp-free-cinderella-wide.png`); new `NO_AVATAR` completion `奥古莉亚三世` (`v037-r2-d1440-sp-auguria-new.png`); portrait-only `海基` cleanly falls back to `layout-a`.
  - **Mushoku Tensei**: Ch1 green-haired child Sylphy cleanly falls back to `layout-a` (`whiteLeakCount=0`), Ch4 masked `菲兹学长` (`v037-r2-d1440-mt-fitz-wide.png`), Ch5+ married Sylphy (`v037-r2-d1440-mt-sylphy-married-wide.png`), Ch3–4 white-masked `塞伦特·塞文斯塔` (`v037-r2-d1440-mt-nanahoshi-masked-wide.png`, `unmaskedLeak=0`); `ZENITH` `静默期` blocked from healthy wide fallback.
  - **Eminence in Shadow**: Dual-identity pairs `阿尔法`, `夏目香织`, `萝丝 666`, `西野茜 712` verified across `v037-r2-d1440-eis-*.png`; `NU`, `LAMBDA`, `CHRISTINA` newly populated.
  - **Arknights: Endfield**: `佩丽卡` (`v037-r2-d1440-ef-perlica-wide.png`) and new `NO_AVATAR` completion `菲奥娜` (`v037-r2-d1440-ef-fiona-new.png`) + `NEFARITH` verified; bright-sky left-column text legibility confirmed.

---

## 5. Remaining Non-Blocking P2 Notes & Explicit Untested Boundaries

### 5.1 Remaining Non-Blocking P2 Observations (`0 P0 / 0 P1`)
1. **Phone Standalone Fallback `Escape` Priority (`04_ks_phone.js:11022`)**: When Phone runs standalone without Console loaded, pressing `Escape` in fallback Lightbox closes the Phone shell first (zero impact in full-card runs).
2. **Extreme Mobile Landscape Height (`< 400px`)**: `min(440px, calc(100dvh - 390px))` is rock-solid across all `>= 720p` desktops and portrait mobiles; future polish can wrap it in `clamp(240px, calc(100dvh - 390px), 480px)` to guard extreme `< 400px` mobile landscape heights.
3. **Carried-Forward Minor Copy/Static Notes**: Phone profile `[v037-P2-2]` (`当前态度` prompt-style phrasing), `SP-CHAR-CINDERELLA-001` static base `avatarCrop: 'headshot'` (runtime auto-normalized to `'fullbody'`), `1280×800` compact parenthetical spacing on 3-col metrics (readable, zero collision), and frozen `B1-13` `T3` tag beside Ashley's bio (deferred to D&D combat overhaul).

### 5.2 Explicit Untested Boundaries
1. **0-LLM Visual & Layout Sprint (Inheriting `v0.3.5` Live Streaming Proof)**: Because `v0.3.7` made strictly `0` changes to `src/worldbook/` (`320` entries), `src/regex/` (`12` entries), and `src/scripts/00_mvu_loader.js`, live LLM streaming was not re-run in `v0.3.7`; live 2-turn streaming roleplay, natural era preservation, and MVU sync remain backed by `v0.3.5`'s verified pristine-config run ([qa-report-v0.3.5.md](qa-report-v0.3.5.md)).
2. **Scroll-Position & Secondary Interactive Coverage**: In `v037-d1440-opening-sp-bluehair.png`, Opening Section 03 protagonist preview sat above the captured scroll fold (evidenced by `player-journey-trace.json` `step-01` & `v0.3.6` dual-viewport captures); toggling `[竖版立绘]` inside Phone Lightbox was evidenced by `player-journey-trace.json` `step-03` rather than a separate vertical-state screenshot.
3. **Physical Touch Devices, Extreme Landscape & Weak Networks**: Mobile ergonomics (`390×844`) were verified on headless Chromium; physical iOS/Android touch handling, extreme `< 400px`-tall landscape phones, and throttled/weak-network CDN fallback timing remain untested on physical hardware.
4. **Author's Primary SillyTavern Instance (`port 8000`) & Human Acceptance (`driver-accepted`)**: Strictly untouched by isolation policy; final manual import, visual trial, and human sign-off on the author's primary SillyTavern host remain pending confirmation by the author (automation does **not** mark `driver-accepted`).

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.3.7`)`** — Zero-Tamper Hard Gate (`AD34205D...` **`8/8`** logged checkpoints + **`2×`** independent `verifier`), Frozen Red-Line Proof (`src/worldbook/`/`src/regex/`/`00_mvu_loader.js`/`B1-13` strictly `0` diff), 4-World Dual-HD Library (**`288`** media, **`0`** orphans, **`7/7`** `NO_AVATAR` filled, blue-haired `sp_ashley`), Official 4-Command Pipeline PASS (**`8/8 High=0`**, lossless roundtrip, **`117/117`** tests), and **Unanimous 6/6 Adversarial Swarm Sign-Off** (`audit-opening` `9.1`, `audit-status-bar` `9.48`, `audit-phone-economy` `9.3`, `audit-worldbook-ai` `9.28`, `audit-scripts-stability` `9.7`, `audit-newcomer-e2e` `9.35`; **`43/43`** exact-dimension PNGs, **0 P0 / 0 P1**; awaiting final human confirmation on the author's main SillyTavern host).
