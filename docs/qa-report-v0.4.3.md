# KinderSurprise v0.4.3 4-World Female 3D Outfit Calibration & Anti-Downgrade Guard QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.4.3` Acceptance Report**: This report records the complete **First-Pass Wave 4** offline-gate, multi-CDN live-probe, live no-reimport `v0.4.2 -> v0.4.3` cloud dual hot-update, live stale-manifest anti-downgrade test, and pristine-config `st-test-env` (`port 8123`, `0-LLM`) 6-bee adversarial live acceptance of **`KinderSurprise v0.4.3`** (**`107/107` 4-World Female 3D Outfit + `15/15` Multi-Form [`31/31` Forms] 3-End Atomic Calibration via `tools/apply-outfit-calibration.mjs`**, **`古科 (SP-CHAR-GUCIA-001)` Canon Female Correction**, **`cloud-loader.template.js` Semver Anti-Downgrade Guard `lo(v)`**, and **`0355`/`0361`/`0570` `工具`/`物品` Remark Scrub**).
> - **First-Pass Unanimous Clearance (`0` VETOs)**: All **6/6** independent adversarial auditors granted **`SIGN-OFF`** on the very first round (average **`9.64 / 10.00`**, **`0` P0 / `0` P1 / `0` VETO**), backed by independent `@verifier` **`100% PASS`**, **`10/10` test suites / `163/163` tests PASS**, and **`8/8` offline gates (`High=0`)**.
> - **Sub-1MB Cloud Card Preserved**: `dist/KinderSurprise-v0.4.3.png` remains under 1 MB at **`942,784 B`** (**`0.899 MiB` < `1,000,000 B`**, **`-95.17%`** vs. `v0.3.10`; `289,705 B` JSON; `17` embedded core WB entries; `4` loaders `43,022 B` < `44 KB`); Offline Backup Card (`16,165,376 B` / `15.42 MiB` PNG, full `394` entries) remains available in parallel.
> - **Frozen Red-Line & Zero-Tamper Preservation**: Relative to `v0.4.2` (`ef8a029`), `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, and `docs/qa-report-v0.2.1.md` had strictly **`0` lines** changed; `oai_settings` remained bit-for-bit identical across **`4/4`** logged checkpoints + live disk audit (`AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`, `TOUCHED_AFTER_BACKUP=0`); all read-only work libraries and **5 baseline source asset directories** remained millisecond-identical.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`** and untouched.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Executive Summary, `< 1 MB` Dual-Mode Artifacts, 14 Cloud Assets & Multi-CDN

### 1.1 Dual-Mode Card Artifacts & `dist/cloud/` (`17` Files, `14` Hashed Assets = `5,732,221 B`)

| Artifact / Cloud Asset | Entries | Bytes | Deterministic SHA-256 | Notes |
|---|---:|---:|---|---|
| `dist/KinderSurprise-v0.4.3.png` | `17` | **`942,784`** | `67328680DDBF9950975EC1F97FB6BDD5558FFA1F43FAFF9C3B6FEDFD82458F15` | Cloud Light Card PNG (**`0.899 MiB < 1,000,000 B`**, `5` chunks `600×800`, `crcErrors=0`, `charaEq=true`, `ccv3Eq=true`; 4 loaders **`43,022 B < 44 KB`** [`10,760/10,760/10,748/10,754`] + MVU `91 B`) |
| `dist/KinderSurprise-v0.4.3.json` | `17` | `289,705` | `7CB61D5883B8DAE6C9AC6904F5E8A1AB199F0BD5E9FCD04F072869A05D5BE4FF` | Cloud Light Card JSON (`16` core + `uid=16` disabled 0-Token stamp, `12` regex, `5` scripts) |
| `dist/KinderSurprise-v0.4.3-offline.png` | `394` | `16,165,376` | `409CADC1778C1AD0C5E62731EF298ED35AC4A5FA19725A629C84A0CB93400CB9` | Offline Backup Card PNG (`15.42 MiB`, `5` chunks, `crcErrors=0`) |
| `dist/KinderSurprise-v0.4.3-offline.json` | `394` | `5,998,177` | `C0A80A6A9B0FCFB78D51B1ED8CFE609F198904BFD3F324E929DEAF4A998056B5` | Offline Backup Card JSON (full `394` entries) |
| `dist/cloud/v1/manifest.json` | — | `10,187` | `95696BF408FBB8C90814D5D29581BBC410C770040EA0489B62CE4A2B5AF1DF92` | `v0.4.3+182a11f10b0f`, `origin/cloud-dist` @ `7d37fcaf6d002c5b788b3de0f1bb49e8da0ba735` |
| `scripts/ks-opening.991ec4c1.js` | — | `708,745` | `991ec4c13715940281485db8027ef36d382c1c8186352dd31d6aa76773d39e75` | Opening + calibrated Munin preset + mounter `v0.4.3` |
| `scripts/ks-console.a43b72bd.js` | — | `1,079,438` | `a43b72bd2e33f3f9068dbc5510711b50b2c08b7eddb1db08c2473139101ef29c` | Console `v0.4.3` (Option A `2×2` + `✎` + flush sticky rail) |
| `scripts/ks-zod.a7d77c84.js` | — | `43,820` | `a7d77c8447813cb42516e763275375e94a89d720fc07210230df4660c4cf6e67` | Zod schema `v0.4.3` |
| `scripts/ks-phone.a751ff1a.js` | — | `738,716` | `a751ff1a293f40019cabf5c04101f9bcd577c6b70a5b877f21cff3944d79fc5a` | Phone `v0.4.3` (`149/149` contacts & `31/31` form outfits synced) |
| `registry/core.b7d43b04.json` | — | `7,035` | `b7d43b04427fc3ac41ece1c52bb50ff35a56f509178a87a5cef9641bc99962c8` | Shared core registry shard (`v0.4.3`) |
| `registry/worlds/silver-palace.ebbd352c.json` | — | `138,484` | `ebbd352c6eae3716eb6c3efe51037914c62393ae279229f065251ccf5115e44f` | `19` calibrated female roles + `古科` `gender: '女'` |
| `registry/worlds/eminence-in-shadow.8d881255.json` | — | `164,919` | `8d881255a9c7a3c13e46470d84c6b9446d61832ea3c590e118c5e5b6b7804f96` | `33` calibrated female roles + multi-form overrides |
| `registry/worlds/arknights-endfield.cc3aae56.json` | — | `213,566` | `cc3aae5649f533edd29103ab3de60d9cf3b8e63f964ef5ddcac13be952a172bc` | `30` calibrated female roles (`诀`/`庄方宜` fixed) |
| `registry/worlds/mushoku-tensei.d0f62be1.json` | — | `164,726` | `d0f62be18a49ef32f751bd84833b970c58406b35942a9bdb7e58c26dfbaf4130` | `25` calibrated female roles + Sylphy/Eris/Roxy multi-form overrides |
| `worldbooks/core.c4d24cb4.json` | `16` | `116,038` | `c4d24cb4601e88f0d0206fd41928fbc23715611a48ad9e8749e1a75e6372b554` | Core rules/variables/prompts (`0004` `v0.4.3`) |
| `worldbooks/worlds/silver-palace.07eba29e.json` | `65` | `396,033` | `07eba29e4bc830fac191f9dd4e94f41f520c18101d857b63010535302f85888f` | Silver Palace 3D calibrated profiles + `0253` `古科` |
| `worldbooks/worlds/eminence-in-shadow.002f6073.json` | `91` | `563,694` | `002f60738d810f807cb3ceaf78147f2c51cdedca906754931d226c18d77d0228` | Eminence in Shadow 3D calibrated profiles + `0355`/`0361` scrub |
| `worldbooks/worlds/arknights-endfield.6687bc26.json` | `114` | `750,690` | `6687bc261d6fbaf006ba697d0d0cf630e8161cf02e1a20e86df6307dd0280929` | Arknights: Endfield 3D calibrated profiles |
| `worldbooks/worlds/mushoku-tensei.eefd3ccc.json` | `108` | `646,317` | `eefd3ccc50418615928eed1411e23c928edbc492b1a7a5103bc9941ca62d8f83` | Mushoku Tensei 3D calibrated profiles + `0570` scrub |

### 1.2 Live Multi-CDN Probe & Official 5 Non-Destructive Commands (`verifier` `#1244`)

- **Live Multi-CDN Probe (`origin/cloud-dist` @ `7d37fcaf6d002c5b788b3de0f1bb49e8da0ba735`)**:
  - `https://ks.ghuaoi.cc.cd` (`x-ks-origin: cloudflare-pages-cloud-dist-v2`, `max-age=60, must-revalidate`, `ACAO: *`): **`15/15 PASS`** (`manifest=200` `95696BF4` + `14/14` assets SHA-256 exact).
  - `cdn` / `fastly` / `gcore` jsDelivr `@7d37fcaf`: **`45/45 PASS`** (`15/15 × 3` nodes HTTP `200` + SHA-256 exact).
  - `cdn` / `fastly` / `gcore` jsDelivr `@cloud-dist`: **`42/42 PASS`** (`14/14 × 3` immutable content-hashed assets HTTP `200` + SHA-256 exact); live observation of `@cloud-dist/v1/manifest.json` TTL variance (`fastly=0.4.3`, `cdn=0.4.2`, `gcore=0.4.0`) directly corroborated the real-world necessity of Task 3's semver anti-downgrade guard.
- **Official 5 Non-Destructive Offline Commands (`Exit 0`, `207,391ms`)**:
  1. `node tools/sync-worldbook-manifest.mjs --check` -> **PASS** (`394` entries / `9` fragments, `0` drift).
  2. `node tools/apply-outfit-calibration.mjs --check` -> **PASS** (`107` female characters / `15` multi-form `31` forms 3-end **`0` drift**).
  3. `node tools/validate.mjs` -> **`8/8 PASS (High=0)`** (`CCv3 v0.4.3` 10-source consistent; Cloud `0.90 MB` / Offline `15.42 MB`; Gate B `435` src / `465` privacy `High=0`; Gate F `0.28ms`; Gate G `275/149` profiles `directorParen=0 / typo=0 / unbalancedParen=0 / timeline=275 / ReDoS 2.1ms < 50ms`; Gate H `1,290` media `0` orphans / `618` cross-world zero-leak).
  4. `node tools/publish-cloud.mjs --dry-run` -> **PASS** (`14` assets `5,732,221 B` / `17` files, `manifest 95696bf4`).
  5. `node tools/run-tests.mjs` -> **`10/10` Suites, `163/163` PASS** (`0` fail, `0` skip, `202,428ms`): `character-parser 9/9`, `opening-and-zod 32/32`, `console-ui 39/39`, `phone-apps 26/26`, `economy 7/7`, `regex-and-security 17/17`, **`cloud-loader 12/12`**, `cloud-worldbook 9/9`, `v042-statusbar-sanitization 8/8`, **`v043-3d-outfit-calibration 4/4`**.

---

## 2. All 4 Core Tasks & Shift-Left 3-End Atomic Sync Proof

1. **Task 1 — Idempotent 3-End Atomic 3D Outfit Calibration (`tools/apply-outfit-calibration.mjs`, `--check` `0` Drift)**:
   - Synchronized all **`107/107`** female characters (`19` `silver-palace` + `30` `arknights-endfield` + `33` `eminence-in-shadow` + `25` `mushoku-tensei`; `98` `needs_worldbook_update` + `5` `pending_live_3d` + `4` `verified_ok`, **`0` skipped**) and **`15/15`** multi-form characters (**`31/31`** forms) atomically across:
     1. **`_详.md`** (`107/107`, preserving all `备注:`/`阶段差异:`/`秘密:`/`初始装备与背包:` sections with `sectionLossIssues = []`),
     2. **`94` paired `_略.md`** (`90` direct parity + `4` `B1-06` public-disguise brief parity: `夏目香织`/`露娜`/`希龙`/`妮可莱塔` with `0` `史莱姆战衣`/`暗影庭园` spoilers),
     3. **`4` world registries** (`107/107` `characters[].appearance` + `8/8` matching `protagonists[].appearance` + `formAppearanceOverrides`), and
     4. **`01_ks_opening.js`** Munin fallback preset.
   - Zero wardrobe conflicts remain across all `394` entries (`诀` `长裤` hits = `0`; `庄方宜` `长裙` hits = `0`; `parityErrorsCount = 0`; `totalWbCloudDiffs = 0`; `totalWbOfflineDiffs = 0`; `149/149` Phone contacts `badContactsCount = 0`).
2. **Task 2 — `古科 (SP-CHAR-GUCIA-001)` Canon Female Correction**:
   - Corrected gender to `性别：女` and male self-pronouns `他 -> 她` in `0253` (leaving `0` male self-pronouns across all `394` WB entries & `4` registries) plus `gender: '女'` in `silver-palace.mjs`, paired with calibrated 3D outfit (`墨绿深灰不对称高开叉百褶短裙` + bare legs + Roman cross-strap sandal-boots, visually verified in `v043-02`).
3. **Task 3 — `cloud-loader.template.js` Semver Anti-Downgrade Guard (`lo(v)`) & `0355`/`0361`/`0570` Scrub**:
   - Added numeric semver anti-downgrade guard `lo(v) = cV(v, S.v) < 0 || cV(v, CV) < 0` protecting `cN()`, background SWR, and cold-boot cache from stale edge CDN manifests (`0.4.0`/`0.4.2`, including cross-version `0.4.1 -> 0.4.3` upgraded clients seeing `0.4.2`) while preserving same-version new-hash hot-updates and multi-digit semver (`0.4.10 > 0.4.9`). Verified both in `test-cloud-loader.mjs` (`12/12`), `PROBE-1/2/3`, and live on `8123` against `@9762e822` (`v0.4.2`).
   - Removed residual chapter meta-parens in `0355` (Claire `工具`), `0361` (Aurora `工具`), and `0570` (Orsted `物品`) while preserving canon plot details in `阶段差异:` (`0/0/0` remaining).
4. **Task 4 — Regression Suite Expansion & Live No-Reimport `v0.4.2 -> v0.4.3` Dual Hot-Update**:
   - Added Suite 10 `tools/tests/test-v043-3d-outfit-calibration.mjs` (`4/4` PASS) and expanded `test-cloud-loader.mjs` to `12/12` (`10/10` suites, `163/163` tests PASS).
   - Live `8123` E2E verified zero-reimport `v0.4.2 -> v0.4.3` dual script + worldbook hot-update in `2,457ms` (`uid: 999001` intact, `0` console errors, `0` exceptions, `0` broken images, `10/10` zero horizontal overflow), plus 3-round continuous hot-reload leak probe (`0` listener/timer/observer leaks).

---

## 3. 6-Bee First-Pass Unanimous `SIGN-OFF` Matrix (`9.64 / 10.00`) + `@verifier` `100% PASS`

| Auditor Seat | Isolation | Wave 4 Score (First Pass) | Blocking (`P0` / `P1`) | Verdict |
|---|---|---:|---:|---|
| **1. `audit-opening`** *(Hot-Update Continuity, `古科` & Multi-Form)* | Zero-Source Blind | **`9.50 / 10.00`** (`9.5/9.5/9.5/9.5`) | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Option A 3D Copy, 2 Multi-Form Pairs & `360×800`)* | Zero-Source Blind | **`9.74 / 10.00`** (`9.70/9.75/9.80/9.70`) | `0` / `0` | **`SIGN-OFF`** |
| **3. `audit-newcomer-e2e`** *(10-Shot Blind Journey & Mobile Clarity)* | Zero-Source Blind | **`9.60 / 10.00`** (`9.70/9.65/9.65/9.50`) | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(`107/107` 3-End Sync, `15/31` Forms & Anti-Spoiler)* | White-Box Deep | **`9.69 / 10.00`** (`9.85/9.80/9.35/9.75`) | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(Anti-Downgrade `lo(v)`, Budget & 3-Round Leaks)* | White-Box + Probes | **`9.45 / 10.00`** (`9.10/9.85/9.80/9.05`) | `0` / `0` | **`SIGN-OFF`** |
| **6. `audit-phone-economy`** *(10-Src Ver, `149` Contacts & Cross-World Econ)* | White-Box + Probes | **`9.83 / 10.00`** (`10.0/9.8/9.8/9.7`) | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(5 Cmds, Multi-CDN, 10 PNGs & Read-Only Disk)* | Read-Only Disk/Net | **PASS** (`15/15` + `45/45` + `42/42` CDN, `163/163`) | `0` / `0` | **`100% PASS`** |
| **6-Bee First-Pass Unanimous Mean** | — | **`9.64 / 10.00`** | **`0` / `0`** | **`6/6 UNANIMOUS SIGN-OFF (0 VETO)`** |

---

## 4. 10-Screenshot Basename Index, Zero-Tamper `oai_settings` & Frozen Boundaries

### 4.1 Exact IHDR Live Screenshot Inventory (`10/10` PNGs, Basenames Only)

| Screenshot Basename | Viewport (IHDR) | Bytes | Verified Live Scenario (`0` Errors / `0` Broken Imgs / `0` Overflow) |
|---|---:|---:|---|
| `v043-01-d1440-hotupdate-sp-alf.png` | `1440×900` | `462,413` | No-reimport `v0.4.2 -> v0.4.3` hot-update: SP `阿芙` off-shoulder backless maid outfit + semi-sheer white pantyhose, `0px` sticky rail, `uid: 999001` intact |
| `v043-02-d1440-sp-gucia-female-3d-outfit.png` | `1440×900` | `491,964` | SP `古科` canon female correction (`性别：女`, `0` male self-pronouns) + asymmetric high-slit mini-skirt & Roman sandal-boots |
| `v043-03-d1440-ef-jue-skirt-thighhighs.png` | `1440×900` | `474,808` | EF `诀` ultra-high-slit black tactical mini-skirt + black-to-burgundy thigh-high stockings (`0` `长裤` conflict) |
| `v043-04-d1440-ef-zhuang-wide-pants.png` | `1440×900` | `472,179` | EF `庄方宜` sleeveless backless cheongsam-style top + ivory-to-bamboo-green wide-leg pants (`0` `长裙` conflict) |
| `v043-05-d1440-mt-sylphy-child-form.png` | `1440×900` | `242,546` | MT `希露菲叶特` child form (`layout-a` green hair, child-safe zero variant pill, hooded cardigan + gold-trim shorts, span-2 `饰品`) |
| `v043-06-d1440-mt-sylphy-married-form.png` | `1440×900` | `459,816` | MT `希露菲叶特` married form: synced white-hair sunglasses-free portrait (`1/14`) + calibrated home/escort attire |
| `v043-07-d1440-eis-beta-form.png` | `1440×900` | `458,969` | EIS `贝塔` slime bodysuit + quill portrait (`1/14`) 1:1 synced with calibrated 3D combat description |
| `v043-08-d1440-eis-natsume-form.png` | `1440×900` | `461,341` | EIS `夏目香织` public author form: ruffled white blouse + sapphire brooch portrait & disguise copy (`0` Shadow Garden leak) |
| `v043-09-m390-ef-jue-mobile-stack.png` | `390×844` | `151,177` | Mobile `390×844` EF `诀` single-column stack, `0px` opaque sticky rail, bottom 4 tabs clear above ST bar |
| `v043-10-m360-sp-alf-mobile-tabs.png` | `360×800` | `170,815` | Narrow `360×800` SP `阿芙`: `● 安全模式` visible, `[✎]` clear gap, bottom 4 tabs 100% uncovered above 4-row ST bar |

### 4.2 Zero-Tamper `oai_settings`, Shutdown & Frozen/Read-Only Boundaries

- **`oai_settings` Zero-Tamper (`4/4` Checkpoints + Live Disk Audit)**:
  - All `4/4` checkpoints + live `settings.json` strictly === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`MATCH=true`, deep canonical `C9933E50...` exact); `OpenAI Settings/` (`3` presets) `TOUCHED_AFTER_BACKUP = 0`; `XenobladeWorld.png` (`17,301,027 B`) intact; clean shutdown verified (`LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`, `runningTasks = 0`).
- **Frozen & Read-Only Boundaries (`0` Unauthorized Edits)**:
  - Relative to `ef8a029`: `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, and `docs/qa-report-v0.2.1.md` strictly **`0` lines** changed; `xenoblade-world/` dirty `0`; blueprint PNG (`17,407,133 B`, `56B83A8B...`) untouched; read-only work libraries (`4` world dirs) & `outfit-3d-calibration-v042.json` (`215,753 B`, `8a248542`) untouched; all **5 baseline source asset directories** (`264 / 6 / 219 / 753 / 22`) millisecond-identical (`SRC5_ALL_EXACT = true`).
  - Workspace hygiene (`227` modified/added files): `distTracked = 0`, `binaryFiles = 0`, `CRLF = 0`, `BOM = 0`, `secretHits = 0`, `localPathHits = 0`.

---

## 5. Residual Non-Blocking P2 Backlog (`v0.4.4+`) & Honest Unverified Boundaries

### 5.1 Non-Blocking P2 Backlog (Queued for `v0.4.4+`)

1. **`cloud-loader.template.js` Edge Hardening (`#1242` `B-P2-1/2/3`)**:
   - `L63` (`pM`): Change `v = m.version || CV` to `v = m.version || ''` so malformed manifests with empty/missing `version` cannot bypass `lo(v)` on same-version cards (also saves `-8 B`).
   - `L126` (`getManifest`): When `r.st === true`, return `(await gI(MT, MF)) || r.m` so `cloud-worldbook-mounter` never receives a stale manifest during first-time world mounting in an edge TTL window.
   - `L134`: Guard `S.v` monotonically (`if (cV(cb.version, S.v) > 0) S.v = cb.version`); note 4-loader budget stands at `43,022 / 45,056 B` (`95.5%`), so keep future loader edits compact.
2. **Source Calibration Copy Anti-Spoiler Polish (`#1245` `B-P2-1/2`)**:
   - `0386`/`0387` (`EIS-CHAR-MU-001` `缪`) & `eminence-in-shadow.mjs`: Remove meta-phrase `表世界校医态` at the start of `上装` so public brief/status bar implies no hidden dual world.
   - `0349` (`EIS-CHAR-NU-001` `努` public brief) & `formAppearanceOverrides['妮可莱塔']`: Soften `前侯爵千金` / `潜伏校园` / `潜伏专用` / `袖口暗藏通讯便条` to neutral public-disguise phrasing matching `0349`'s own note.
3. **Minor Visual/Prose Notes (`#1239`/`#1241`)**: `古科` `外貌` fringe-covering-eye vs. current portrait details (`v043-02`); child Sylphy bright sleeve behind 2 characters in `layout-a` (`v043-05`) and free-mode character-level inventory persistence across form switches.

### 5.2 Honest Unverified Boundaries

1. **`0-LLM` Structural & Content Calibration Release**: Stage `v0.4.3` ran `0-LLM` live SillyTavern verification (focusing on no-reimport dual hot-update, anti-downgrade guard, 3D calibrated outfit display, multi-form portrait sync, and mobile layout); live LLM roleplay quality and MVU variable-settlement streaming proof is inherited from `v0.3.8` (`docs/qa-report-v0.3.8.md`), and full 6-track interactive UX coverage is inherited from `v0.3.9` (`docs/qa-report-v0.3.9.md`).
2. **Human `driver-accepted` Gate Pending**: Automated live verification ran exclusively inside isolated `st-test-env` (`port 8123`); `driver-accepted` remains intentionally unset pending manual sign-off by the author in their primary SillyTavern environment.
