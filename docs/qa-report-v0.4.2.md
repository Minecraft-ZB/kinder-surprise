# KinderSurprise v0.4.2 Status Bar Option A, Outfit Micro-Edit, Flush Sticky Rail & Multi-Form Sync QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.4.2` Acceptance Report**: This report records the complete **Round 1 -> Round 2** offline-gate, multi-CDN live-probe, live no-reimport `v0.4.1 -> v0.4.2` cloud dual hot-update, and pristine-config `st-test-env` (`port 8123`, `0-LLM`) 6-bee adversarial live acceptance of **`KinderSurprise v0.4.2`** (**Status Bar Option A `2×2` `.ks-status-outfit-grid` + `✎` Outfit Micro-Edit & Zod `/角色状态/<charId>/衣着覆写`**, **`275/275` Character Profile Director-Paren Sanitization & Linear-Time ReDoS Guard**, **Silver Palace `29/29` `firstVisibleChapter` Prologue Isolation**, **Opaque `#0b1120` Flush Sticky `.ks-status-relation-rail` (`0px` Top Slit)**, **`19/19` Multi-Form Appearance & Wait-for-Decode Portrait Sync**, and **Canon 3D Munin Outfit Calibration**).
> - **Sub-1MB Cloud Card Preserved**: `dist/KinderSurprise-v0.4.2.png` stays under 1 MB at **`939,904 B`** (**`0.896 MiB` < `1,000,000 B`**, **`-95.19%`** vs. `v0.3.10`) with `288,625 B` (`281.9 KiB`) JSON and `17` embedded core worldbook entries; Offline Backup Card (`15,593,440 B` / `14.87 MiB` PNG, full `394` entries) remains available in parallel.
> - **Unanimous Round 2 Clearance**: All **6/6** independent adversarial auditors granted **`SIGN-OFF`** (average **`9.67 / 10.00`**, lifting all 3 Round 1 VETOs — `audit-status-bar` `8.65 -> 9.73`, `audit-newcomer-e2e` `8.25 -> 9.65`, `audit-scripts-stability` `8.35 -> 9.80`, **`0` P0 / `0` P1** remaining), backed by independent `@verifier` **`100% PASS`** and **`9/9` suites / `158/158` tests PASS**.
> - **Frozen Red-Line & Zero-Tamper Preservation**: Relative to `v0.4.1` (`1d56f8f`), `src/scripts/00_mvu_loader.js`, `src/regex/`, and `src/registry/media-urls.mjs` had strictly **`0` lines** changed; `oai_settings` remained bit-for-bit identical across **`4/4`** Round 2 logged checkpoints + live disk audit (`AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`, `TOUCHED_AFTER_BACKUP=0`); all **5 read-only source image directories** remained millisecond-identical.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`** and untouched.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Executive Summary, `< 1 MB` Dual-Mode Artifacts, Multi-CDN & Official 4 Commands

### 1.1 Dual-Mode Card Artifacts & `dist/cloud/` (`17` Files, `14` Hashed Assets = `5,520,933 B`)

| Artifact / Cloud Asset | Entries | Bytes | Deterministic SHA-256 | Notes |
|---|---:|---:|---|---|
| `dist/KinderSurprise-v0.4.2.png` | `17` | **`939,904`** | `0FDDA293E101157F8EE5282A7401A5A5361F943B30030F742B0BF0BC04E026E3` | Cloud Light Card PNG (**`0.896 MiB < 1,000,000 B`**, `5` chunks, `allCrcOk=true`, `charaEq=true`, `ccv3Eq=true`; 4 loaders `41,958 B` + MVU `91 B`) |
| `dist/KinderSurprise-v0.4.2.json` | `17` | `288,625` | `52FB1AD3C9AC307C7878A3F9259CB39C8D809FA285AE48FE7860B4858E71AAF9` | Cloud Light Card JSON (`281.9 KiB < 400 KB`, `16` core + `uid=16` disabled 0-Token stamp) |
| `dist/KinderSurprise-v0.4.2-offline.png` | `394` | `15,593,440` | `C302FFC3D6B1C5097501254E79C81C3018BCCD4EAD89CD6E9B4AC023CCA3BF5D` | Offline Backup Card PNG (`14.87 MiB`, `5` chunks, `allCrcOk=true`) |
| `dist/KinderSurprise-v0.4.2-offline.json` | `394` | `5,783,701` | `5E08009CFAC5958ECE4B4502CE7D6246250DA9E0452EB23473F59D21C64BC1F5` | Offline Backup Card JSON (full `394` entries) |
| `dist/cloud/v1/manifest.json` | — | `10,187` | `0423321089D8C2D57DEDFE29093999DC9703754D13A88029C4DAD216D80AB2F5` | `v0.4.2+4f11e9a3c6c2`, `origin/cloud-dist` @ `9762e82242ec8baa740ae0ac0bdb6735705a546e` |
| `scripts/ks-opening.85ee3720.js` | — | `708,679` | `85ee3720bc3457916fe8b89cddc846f0b6c83a418ccdb268b06502339991760b` | `isCharAvailableAtChapter` prologue guard + cloud mounter `v0.4.2` |
| `scripts/ks-console.a6462ecc.js` | — | `1,079,438` | `a6462ecc659683712dd9f5a375dd289b7e22637b7cf1b8b7130d3595d4528041` | Option A `2×2` + `✎` Modal + Flush Sticky Rail + Wait-for-Decode crossfade + hot-upgrade |
| `scripts/ks-zod.126f0534.js` | — | `43,820` | `126f0534de3783ffb01572e76dbbb99b735d6b3b596a781d88f9d9cf62c3bc71` | Null-safe Zod schema for `外观与衣着` & `衣着覆写` |
| `scripts/ks-phone.b86cecdd.js` | — | `738,716` | `b86cecdd468358c3ba192f674e61cf54bf2e1d2275b46feb08c66b8ba1412dcf` | Real-time `entry.outfit` sync with `衣着覆写` & multi-form `外观与衣着` |
| `registry/core.67985458.json` | — | `7,035` | `679854586a56ff97a041564849a1f0d91d38ecc6cceab8cc3aaeaaffc0ed93cc` | Shared core registry shard |
| `registry/worlds/silver-palace.4bb55b5c.json` | — | `119,237` | `4bb55b5cb58e5959c17e7a5b2462f1126503d7cce7469aa390d18e333d8937f9` | Silver Palace `29/29` `firstVisibleChapter` + 3D Munin + Augusta portrait |
| `registry/worlds/eminence-in-shadow.33c11e8e.json` | — | `126,830` | `33c11e8e988d60adf377470dd883cfc747750114c5322b7b01cbfdbb32d6a35c` | Eminence in Shadow registry shard |
| `registry/worlds/arknights-endfield.483aabfd.json` | — | `183,045` | `483aabfd106701bbfeb0ee41756c52d0d29e5063da5c0ff2059559b1fbe38ea3` | Arknights: Endfield registry shard |
| `registry/worlds/mushoku-tensei.aeac3317.json` | — | `132,883` | `aeac3317028687b2aa56db83efcbe905aa0b65f819ef98d84538a639112564b5` | Mushoku Tensei registry shard |
| `worldbooks/core.64cb4348.json` | `16` | `116,038` | `64cb4348b781ded24ac08d7071a7567bd5c503e29cc68944aa0865765846d533` | Core rules/variables/prompts (`0004` `v0.4.2`) |
| `worldbooks/worlds/silver-palace.9e3b2ffb.json` | `65` | `383,394` | `9e3b2ffbb81d4496b8f1cf0bf06c956c424d5f918026dde209b1588f4eb2dcbf` | Cleaned Silver Palace profiles + 3D Munin (`0220`/`0221`) |
| `worldbooks/worlds/eminence-in-shadow.b3bf9063.json` | `91` | `534,809` | `b3bf906328c0eb64e693be588a7fac0cd4a64c250e490a18f6ef4b715b6a7581` | Cleaned Eminence in Shadow profiles (incl. R2 `0334`/`0363`/`0374`) |
| `worldbooks/worlds/arknights-endfield.50125699.json` | `114` | `723,513` | `501256991720468a20cd9f6fd2544aeae98f98b00a26ffb398c4b7b61ff2b4cf` | Cleaned Endfield profiles (incl. R2 `0484` Ardashir dual-form) |
| `worldbooks/worlds/mushoku-tensei.e4f0d1ad.json` | `108` | `623,496` | `e4f0d1ad9bce2a9dbfe85084e0759822d13d8b4002992d5898296133481d52d0` | Cleaned Mushoku profiles (incl. R2 `0551`/`0658`) |

### 1.2 Live Multi-CDN Verification & Official 4 Commands (`verifier` `#1216`)

- **Multi-CDN Live Probe (`REMOTE_ALL_REQUIRED_PASS = true`)**:
  - `https://ks.ghuaoi.cc.cd`: **`15/15 PASS`** (`manifest=200` `04233210` + `wb=5/5` + `assets=14/14` SHA-256 exact).
  - `https://cdn.jsdelivr.net/gh/Minecraft-ZB/kinder-surprise@cloud-dist`: **`15/15 PASS`** (`manifest=200` `04233210` + `14/14` assets).
  - `fastly` / `cdn` / `gcore` jsDelivr `@9762e822`: **`45/45 PASS`** (`15/15 × 3` nodes HTTP `200` + SHA-256 exact).
  - `fastly` / `gcore` jsDelivr `@cloud-dist`: **`28/28 PASS`** (`14/14 × 2` immutable hashed assets HTTP `200` + SHA-256 exact); `0` `91qubaobao.com` in cloud loaders/distribution.
- **Official 4-Command Offline Pipeline (`Exit 0`, `201,072ms`)**:
  1. `node tools/sync-worldbook-manifest.mjs --check` -> **PASS** (`394` entries / `9` fragments, `0` drift).
  2. `node tools/validate.mjs` -> **`8/8 PASS (High=0)`** (`CCv3 v0.4.2` 4-source consistent; Cloud `0.90 MB` / Cloud WB `17+394` lossless / Offline `14.87 MB`; Gate F ReDoS max `0.27ms`; Gate G `275/149` profiles `directorParen=0 / typo=0 / unbalancedParen=0 / timeline=275 / ReDoS=1.5–1.9ms`; Gate H `1,290` media `0` orphans).
  3. `node tools/publish-cloud.mjs --dry-run` -> **PASS** (`14` assets `5,520,933 B` / `17` files exact).
  4. `node tools/run-tests.mjs` -> **`9/9` Suites, `158/158` PASS** (`0` fail, `0` skip, `179,458ms`): `character-parser 9/9`, `opening-and-zod 32/32`, `console-ui 39/39`, `phone-apps 26/26`, `economy 7/7`, `regex-and-security 17/17`, `cloud-loader 11/11`, `cloud-worldbook 9/9`, **`v042-statusbar-sanitization 8/8`**.

---

## 2. All 6 Tasks + Wave 3 & Round 2 Architectural Closures

1. **Task 1 — Status Bar Option A `2×2` `.ks-status-outfit-grid`, Pure-DOM `✎` Outfit Micro-Edit & In-Place Hot-Upgrade**:
   - Eliminated the redundant `服装` summary box in favor of Option A `2×2` `.ks-status-outfit-grid` (`上装`, `下装`, `饰品`, `其他`), auto-hiding blank cells and stretching odd remaining cells via `.ks-status-detail--span2` (`v042-r2-03`, `v042-r2-10`).
   - Added a pure-DOM `✎` Outfit Micro-Edit modal (`外貌` full-width + symmetric `2×2` `[上装][下装]` & `[饰品][其他]`, sticky footer `[恢复原档默认] / [取消] / [保存修改]` 100% visible above the fold in `v042-r2-05`) saving to null-safe Zod-validated `/角色状态/<charId>/衣着覆写` (6/6 malformed-input resilience in `PROBE-4`), displaying a gold `[已微调]` badge (`v042-r2-06`).
   - Engineered in-place `ensureOptionAOutfitDomOnRoot` + `CONSOLE_INSTANCE_ID` `cloneNode(true)` anti-zombie-listener hot-upgrade (`zombieHits = 0`, preserving `scrollTop = 345` / `railLeft = 72`), plus `LEGACY_STYLE_UPGRADE_TAG = '0.4.2-r2'` (`/*ks-v042-r2*/`) upgrading existing chat floors without re-importing the card.
2. **Task 2 — `275/275` Character Profile Sanitization & Linear-Time ReDoS Guard**:
   - Audited and cleaned **`275/275`** character entries across **`149`** characters (**`85`** `.md` files modified, preserving all `备注:`/`阶段差异:`/`秘密:`/`初始装备与背包:` sections with `sectionIntegrityIssues = []`).
   - Achieved **`0`** player-facing AI director/chapter-spoiler meta-parens (adversarial extended scan dropped `10 -> 0` in R2 after cleaning `0334`/`0363`/`0374`/`0551`/`0658`), **`0`** `。；` punctuation artifacts, and **`0`** unbalanced parens.
   - Tightened `KS_DIRECTOR_META_PAREN_RE` in `character-parser.js` (`L43–65`) to `[^（）()\n]*`, cutting `10,000`-char unclosed-paren adversarial latency from `448.72 ms` (`O(N^2)`) to **`1.5–2.0 ms`** (`< 50 ms`, >100× speedup; `30,000`-char max `4.08 ms`) and enforcing it permanently in Gate G and Assertion 8.
3. **Task 3 — Silver Palace `29/29` `firstVisibleChapter` & Prologue (`SP-C01`) Isolation**:
   - Assigned accurate `firstVisibleChapter` across all **`29/29`** Silver Palace characters (`5` Ch1 airship characters: `雾宁`, `海基`, `菲莉亚娜女王`, `奥古莉亚三世`, `石蜡` / `22` Ch2 incl. Ashley `firstVisibleChapter: 2`, `formUnlockChapters: { 厄什栗: 2, 灰姑娘: 3 }` / `2` Ch3) and enforced chapter availability via `isCharAvailableAtChapter` in `01_ks_opening.js`.
   - Live `v042-r2-02` verified `SP-C01` strictly displays only the 5 airship characters (`0` Ashley / `0` Aph / `0` Lauren) with Augusta III upgraded to her HD portrait, while `SP-C02` (`v042-r2-01`/`03`) naturally opens with Ashley/Munin/Lauren.
4. **Task 4 — Solid `#0b1120` Opaque Flush Sticky `.ks-status-relation-rail` (`0px` Top Slit)**:
   - Replaced translucent `mask-image` rail styling with solid `#0b1120` opaque sticky `.ks-status-relation-rail` (`top: -1px; z-index: 16; display: flex; white-space: normal`), collapsed the template to single-line HTML, and purged legacy `nodeType === 3` stray whitespace nodes in `ensureOptionAOutfitDomOnRoot` (`strayWsNodes = 0`, eliminating `.mes_text` `pre-wrap` blank-line offset).
   - Verified **`0px` top peek slit** across all 3 viewports (`1440×900` `r2-01`/`03`/`10`/`11`, `390×844` `r2-07`, `360×800` `r2-09`) while retaining `+12px` bottom clearance above ST's 4-row quick-reply bar (`v042-r2-08`/`09`).
5. **Task 5 — `19/19` Multi-Form `formAppearances` Sync, Wait-for-Decode Portrait Crossfade & Per-Field Override Merge**:
   - Completed `19/19` multi-form `formAppearances` coverage (`0484` Ardashir dual-form added & Rudeus `前世` `fallbackOutfit === ""` fixed in R2; `issuesCount = 0`).
   - Built a Wait-for-Decode (`onload` + `decode()` + `2000ms` `safetyTimerId` / `fadeTimerId` cleanup via `clearBackdropTimers`, `timersBefore/AfterDestroy = 5/0`) portrait crossfade eliminating stale GPU frame flash — verified live in `v042-r2-10` (Fitz sunglasses + dark green cloak) -> `v042-r2-11` (Married Sylphy white hair, sunglasses-free portrait 100% matching left-side text & `1/14` capsule).
   - Wired per-field `衣着覆写` merge into both MVU `外观与衣着` (`02_ks_console.js`) and Phone Contacts `entry.outfit` (`04_ks_phone.js`, live probe verified partial edit + form switch zero Fitz leak), and anchored `[✎]` permanently at top-right alongside `[当前立绘：...]` + `[已微调]` dual badges (`v042-r2-04`/`06`).
6. **Task 6 — Canon 3D Munin Outfit & Live No-Reimport `v0.4.1 -> v0.4.2` Dual Hot-Update**:
   - Calibrated Munin's canon 3D outfit (`高腰修身包臀黑色短裤`, semi-sheer black pantyhose `黑丝`, right thigh dark leather tactical leg-ring & holster strap, Victorian heeled ankle boots) across `0220`, `0221`, and `silver-palace.mjs`.
   - Live E2E (`v042-r2-01`) started from an already-imported `v0.4.1` card with custom entry `uid: 999001`, triggered in-place cloud hot-update to `v0.4.2` (updating both scripts & Silver Palace worldbook shard `#6bb2be69 -> #9e3b2ffb`) with **zero card re-import** — rendering Munin's new 3D outfit immediately while keeping `uid: 999001` 100% intact.

---

## 3. 6-Bee Adversarial Audit Matrix (R1 -> R2) & Defect Closure Log

### 3.1 6-Bee Score & Sign-Off Matrix (`Average 9.67 / 10.00` — Unanimous `6/6 SIGN-OFF`)

| Auditor Seat | Isolation | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---:|---:|---|
| **1. `audit-opening`** *(`SP-C01` Isolation & Opening UX)* | Zero-Source Blind | `9.23 / 10.00` *(SIGN-OFF)* | **`9.38 / 10.00`** (`+0.15`, `9.3/9.4/9.3/9.5`) | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Option A, Flush Sticky & Modal UI)* | Zero-Source Blind | `8.65 / 10.00` *(VETOED: `A-P1-1/2`, `A-P2-1/2`)* | **`9.73 / 10.00`** (`+1.08`, `9.70/9.75/9.75/9.70`) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **3. `audit-newcomer-e2e`** *(11-Shot Blind Journey & Hot-Update)* | Zero-Source Blind | `8.25 / 10.00` *(VETOED: `P1-1/2`, `P2-1~3`)* | **`9.65 / 10.00`** (`+1.40`, `9.70/9.60/9.65/9.65`) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **4. `audit-worldbook-ai`** *(`275/275` Cleaning, `19/19` Forms & WB)* | White-Box Deep | `9.40 / 10.00` *(SIGN-OFF; `W-P2-1/2`)* | **`9.66 / 10.00`** (`+0.26`, `9.75/9.85/9.35/9.70`) | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(ReDoS, Decode FSM, Zod & Leaks)* | White-Box + Probes | `8.35 / 10.00` *(VETOED: `S-P1-1/2`, `S-P2-1/2`)* | **`9.80 / 10.00`** (`+1.45`, `9/9` probes, `47/47` tests) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-phone-economy`** *(Phone `entry.outfit`, 10-Src Ver & Econ)* | White-Box + Probes | `9.60 / 10.00` *(SIGN-OFF; `PE-P2-1/2`)* | **`9.80 / 10.00`** (`+0.20`, `9.9/9.8/9.8/9.7`) | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(4 Cmds, Multi-CDN, 11 PNGs & Disk)* | Read-Only Disk/Net | — | **PASS** (`15/15` + `45/45` CDN, `11/11` PNG, `158/158`) | `0` / `0` | **`100% PASS`** |
| **6-Bee Unanimous Mean** | — | — | **`9.67 / 10.00`** | **`0` / `0`** | **`6/6 UNANIMOUS SIGN-OFF`** |

### 3.2 Complete Round 1 -> Round 2 Remediation Closure Log (`4 P1` + `8 P2` Closed)

| ID | Orig Sev | Round 1 Finding | Round 2 Fix, Live Proof & Shift-Left Guard | Status |
|---|---|---|---|---|
| **`A-P1-1`** (`#1191`/`#1195`) | **P1 (VETO)** | Translucent sticky role rail + `.mes_text` `pre-wrap` blank line left a `6–10px` peeking text slit at top across desktop & mobile. | Solid `#0b1120` opaque rail (`top: -1px; z-index: 16; white-space: normal`), single-line HTML, `strayWsNodes = 0`, `LEGACY_STYLE_UPGRADE_TAG = '0.4.2-r2'`; verified **`0px` slit** across `1440`/`390`/`360` (`r2-01`/`03`/`07`/`09`/`10`/`11`) + `PROBE-1/2`. | **CLOSED (R2)** |
| **`A-P1-2`** (`#1191`/`#1195`) | **P1 (VETO)** | Switching Sylphy Fitz -> Married occasionally kept Fitz sunglasses GPU frame during crossfade. | Implemented Wait-for-Decode (`onload` + `decode()` + `clearBackdropTimers`) suppressing `currImg` until decoded while holding `prevImg`; verified live (`r2-10 -> r2-11` white-hair sunglasses-free portrait) + `PROBE-3B` (`timers=5/0`). | **CLOSED (R2)** |
| **`S-P1-1`** (`#1195`) | **P1 (VETO)** | Partial `衣着覆写` + form switch could drift between MVU `外观与衣着` and Status Bar UI. | Reconciled per-field override merge with active `formAppearances` on form switch & reset (`02_ks_console.js:3813-3905`); verified via `PROBE-3A` (`forward/reverse/reset` 100% exact) + **Assertion 7**. | **CLOSED (R2)** |
| **`S-P1-2`** (`#1195`) | **P1 (VETO)** | `KS_DIRECTOR_META_PAREN_RE` exhibited `O(N^2)` backtracking (`448.72 ms`) on unclosed parens. | Tightened to `[^（）()\n]*`, slashing latency >100× (`1.5–2.0 ms` in Gate G; `4.08 ms` on `30,000` chars) with `0` false positives (`PROBE-5`) + **Assertion 8** & Gate G permanent guard. | **CLOSED (R2)** |
| **`A-P2-1` / `A-P2-2`** | P2 (×2) | Dual badges wrapped `[✎]` onto line 2; Outfit Micro-Edit modal had an empty grid hole and pushed footer buttons off-screen. | Locked `[✎]` to top-right (`r2-06`); redesigned modal to full-width `外貌` + symmetric `2×2` grid + sticky above-the-fold footer (`r2-05`, `PROBE-3C`). | **CLOSED (R2)** |
| **`S-P2-1` / `S-P2-2`** | P2 (×2) | Zod null-safe edge cases on `外观与衣着` / `衣着覆写`; modal symmetry guard. | Hardened `03_zod_schema.js:453-468` (`6/6` malformed inputs zero-throw in `PROBE-4`). | **CLOSED (R2)** |
| **`W-P2-1` / `W-P2-2`** | P2 (×2) | Rudeus `前世` leaked university uniform via fallback; 10 extended chapter-paren hits across 5 `.md` files & `0484` Ardashir missing dual-form map. | Set `fallbackOutfit === ""` for `前世`; cleaned `0334`/`0363`/`0374`/`0551`/`0658` (`10 -> 0` hits) & completed `0484` (`19/19` multi-form `0` issues). | **CLOSED (R2)** |
| **`PE-P2-1` / `PE-P2-2`** | P2 (×2) | Phone Contacts `entry.outfit` lagged partial `衣着覆写` / form switches; `KS_CLOUD_WB_VERSION` version drift. | Synced `04_ks_phone.js:3638-3766` live with `衣着覆写` & `外观与衣着` (zero Fitz leak) and aligned all `10/10` version sources to `0.4.2`. | **CLOSED (R2)** |

---

## 4. 11-Screenshot Basename Index, Zero-Tamper `oai_settings` & Frozen-Boundary Proof

### 4.1 Exact IHDR Live Screenshot Inventory (`11/11` Round 2 PNGs, Basenames Only)

| Screenshot Basename | Viewport (IHDR) | Bytes | Verified Live Scenario (`0` Errors / `0` Broken Imgs / `0` Overflow) |
|---|---:|---:|---|
| `v042-r2-01-d1440-hotupdate-munin-outfit.png` | `1440×900` | `475,212` | Live no-reimport `v0.4.1 -> v0.4.2` dual hot-update (`#6bb2be69 -> #9e3b2ffb`), canon 3D Munin outfit, `0px` flush sticky rail, `uid: 999001` intact |
| `v042-r2-02-d1440-spc01-opening-no-ashley.png` | `1440×900` | `149,801` | `SP-C01` prologue strictly isolated to 5 airship roles (`0` Ashley/Aph/Lauren) + Augusta III HD portrait |
| `v042-r2-03-d1440-ashley-option-a-sticky.png` | `1440×900` | `472,396` | `SP-C02` Ashley Option A `2×2` grid (blank cells hidden, `0` duplicate box) + opaque `#0b1120` `0px` sticky rail |
| `v042-r2-04-d1440-munin-variant-badge.png` | `1440×900` | `465,739` | Munin variant switch displaying `[当前立绘: 礼服/日常换装]` badge with top-right `[✎]` |
| `v042-r2-05-d1440-outfit-micro-edit-modal.png` | `1440×900` | `176,167` | Pure-DOM `✎` Outfit Micro-Edit modal: full-width `外貌`, symmetric `2×2` grid, above-the-fold `[恢复原档默认] / [取消] / [保存修改]` |
| `v042-r2-06-d1440-outfit-override-applied.png` | `1440×900` | `462,133` | Applied override: `[当前立绘: ...]` + gold `[已微调]` dual badges cleanly left-stacked while `[✎]` stays locked top-right |
| `v042-r2-07-m390-sticky-rail-option-a.png` | `390×844` | `141,973` | Mobile `390×844` scrolled Option A + opaque `#0b1120` `0px` flush sticky rail, zero overflow |
| `v042-r2-08-m360-statusbar-top-tabs.png` | `360×800` | `172,379` | Narrow `360×800` Status Bar: top `● 安全模式`, `[✎]` clearance, and bottom 4 tabs `+12px` above 4-row ST bar |
| `v042-r2-09-m360-sticky-rail-option-a.png` | `360×800` | `121,831` | Narrow `360×800` scrolled single-column Option A + `0px` opaque sticky rail, zero regression |
| `v042-r2-10-d1440-sylphy-fitz-form-outfit.png` | `1440×900` | `445,742` | Sylphy Fitz form: sunglasses short-hair portrait + dark green cloak text + odd-cell `.ks-status-detail--span2` |
| `v042-r2-11-d1440-sylphy-married-form-outfit.png` | `1440×900` | `441,224` | Sylphy Married form: Wait-for-Decode white-hair sunglasses-free portrait 100% synced with married text & `1/14` capsule |

### 4.2 Zero-Tamper `oai_settings`, Shutdown, Frozen Zones & 5 Source Galleries Proof

- **`oai_settings` Zero-Tamper (`4/4` Round 2 Checkpoints + Live Disk Verification)**:
  - All `4/4` checkpoints + live disk verification strictly === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`MATCH=true`, canonical deep-sort `C9933E50...` identical); `OpenAI Settings/` (`3` presets) `TOUCHED_AFTER_BACKUP = 0` (latest mtime `2026-12-08T07:46:10.657Z`); `XenobladeWorld` intact; clean shutdown verified (`LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`, `runningTasks = 0`).
- **Frozen Boundary (`0` Lines Changed Relative to `v0.4.1` `1d56f8f`)**:
  - `src/scripts/00_mvu_loader.js`, `src/regex/` (`12` entries), `src/registry/media-urls.mjs` (`1,290` URLs), `xenoblade-world/`, and blueprint PNG (`17,407,133 B`, `56B83A8B...`) strictly **`0`** lines modified; all `107` changed/added workspace files verified `CRLF = 0`, `BOM = 0`, `diffPrivHits = 0`, `untrackedPrivHits = 0`.
- **5 Read-Only Source Image Directories Millisecond-Exact Unchanged (`SRC5_ALL_EXACT = true`)**:
  - `Anima_Final_HD` (`264`), `Anima_Final_HD_HandFixed` (`6`), `Anima_Variants_HD` (`219`), `Anima_Wardrobe_HD` (`753`), and `_HandFix_Backup` (`22`) all millisecond-identical.

---

## 5. Residual Non-Blocking Notes & Honest Unverified Boundaries

### 5.1 Non-Blocking Evolution Notes (Queued for `v0.4.3+`)

1. **`cloud-loader.template.js` Manifest Anti-Downgrade Guard (`v0.4.3`)**: Add a 1-line semver guard `cV(v, S.v) >= 0` in `cN()` so transient edge-CDN stale manifests can never downgrade a newer cached client version.
2. **4-World Female 3D Outfit Calibration Readiness (`v0.4.3`)**: Stage `v0.4.2` proved live no-reimport dual script + worldbook cloud hot-updates (`#6bb2be69 -> #9e3b2ffb`), establishing the zero-friction delivery pipeline for `v0.4.3` 4-world female 3D outfit calibration.
3. **Minor Cosmetic Polish**: In `SP-C01` opening (`v042-r2-02`), Philiana/Augusta static one-line blurbs (`现任`/`前任`), Wax monogram (`石`), and `[✓] 同行 ✓` double-check can be polished in a future pass; 3 raw `.md` `工具`/`物品` lines (`0355`/`0361`/`0570`, already filtered from UI/loadouts with Gate G `directorParen=0`) can be trimmed alongside secondary-form prose.

### 5.2 Honest Unverified Boundaries

1. **`0-LLM` Structural & UI Acceptance Inheritance**: Stage `v0.4.2` ran `0-LLM` live SillyTavern verification (focusing on hot-update, Option A UI, Outfit Micro-Edit, sticky rail geometry, Wait-for-Decode portrait sync, and prologue isolation); live LLM roleplay quality and MVU variable-settlement streaming proof is inherited from `v0.3.8` (`docs/qa-report-v0.3.8.md`), and full 6-track interactive UX coverage is inherited from `v0.3.9` (`docs/qa-report-v0.3.9.md`).
2. **Human `driver-accepted` Gate Pending**: Automated live verification ran exclusively inside isolated `st-test-env` (`port 8123`); `driver-accepted` remains intentionally unset pending manual sign-off by the author in their primary SillyTavern environment.
