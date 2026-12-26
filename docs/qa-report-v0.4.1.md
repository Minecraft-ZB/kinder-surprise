# KinderSurprise v0.4.1 Sub-1MB Cloud Worldbook Sharding QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.4.1` Acceptance Report**: This report records the complete **Round 1 -> Round 2** offline-gate, multi-CDN live-probe, and pristine-config `st-test-env` (`port 8123`, `0-LLM`) 6-bee adversarial live acceptance of **`KinderSurprise v0.4.1`** (Plan A Phase 2 Finale: **On-Demand Single-Worldbook Cloud Sharding `HOST.__KS_CLOUD_WB__`**, **17-Entry Embedded Core + `uid=16` Disabled 0-Token Stamp**, **Lossless `JS-Slash-Runner 4.13.0` `394/394` Codec**, **Custom-Entry Protection `uid: 999001`**, **IndexedDB `v1 -> v2` Semver-Guarded Upgrade**, **Cloudflare Pages `_worker.js` v2 + jsDelivr Multi-Origin Delivery**, and **Narrow-Screen `360×800` / Lightbox UX Polish**).
> - **Sub-1MB Milestone Achieved**: Cloud Light Card PNG dropped to **`923,352 B`** (**`0.881 MiB` < `1,000,000 B`**, **`-86.74%`** vs. `v0.4.0` and **`-95.27%`** vs. `v0.3.10`) and JSON dropped to **`282,419 B`** (**`275.8 KiB`**, **`-88.91%`** vs. `v0.4.0` and **`-96.11%`** vs. `v0.3.10`), while future World 5+ expansions stay near constant `~0.88 MiB` card size; Offline Backup Card (`15,143,680 B` / `14.44 MiB` PNG, full `394` entries) remains available as a self-contained fallback.
> - **Unanimous Round 2 Clearance**: All **6/6** independent adversarial auditors granted **`SIGN-OFF`** (average **`9.63 / 10.00`**, both Round 1 VETOs lifted — `audit-scripts-stability` `8.20 -> 9.80` and `audit-status-bar` `8.98 -> 9.64`, **`0` P0 / `0` P1** remaining), backed by **`2/2`** independent `@verifier` **`100% PASS`** and **`150/150`** passing automated tests across `8/8` suites.
> - **Frozen Red-Line & Zero-Tamper Preservation**: Relative to `v0.4.0` (`6e05ca5`), `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, `src/registry/worlds/*.mjs`, and `393/394` worldbook entries had strictly **`0` lines** changed (`0004` version `+1/-1` only); `oai_settings` remained bit-for-bit identical across **`8/8`** logged checkpoints (`AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`, `TOUCHED_AFTER_BACKUP=0`); all **5 read-only source image directories** remained millisecond-identical.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`** and untouched.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Three-Stage Size Reduction, Architecture Comparison & Official 4 Commands

### 1.1 Three-Stage Footprint & Architecture Evolution (`v0.3.10` -> `v0.4.0` -> `v0.4.1`)

| Metric / Component | `v0.3.10` Monolith (`c119770`) | `v0.4.0` Phase 1 Cloud (`6e05ca5`) | **`v0.4.1` Phase 2 Cloud (Primary)** | **`v0.4.1` Offline Backup** |
|---|---:|---:|---:|---:|
| **Card PNG Size** | `19,537,744 B` (`18.63 MiB`) | `6,963,624 B` (`6.64 MiB`) | **`923,352 B` (`0.881 MiB` < `1 MB`)**<br>*(`-86.74%` vs `v0.4.0` · **`-95.27%`** vs `v0.3.10`)* | `15,143,680 B` (`14.44 MiB`)<br>*(`-22.49%` vs `v0.3.10`)* |
| **Card JSON Size** | `7,262,816 B` (`6.93 MiB`) | `2,547,522 B` (`2.43 MiB`) | **`282,419 B` (`275.8 KiB` < `400 KB`)**<br>*(`-88.91%` vs `v0.4.0` · **`-96.11%`** vs `v0.3.10`)* | `5,615,042 B` (`5.35 MiB`) |
| **Embedded Worldbook Entries** | `394` (all inline) | `394` (all inline) | **`17`** (`16` core `uid 0..15` + `uid=16` disabled 0-Token stamp) | **`394`** (full local) |
| **Worldbook Distribution** | Static in PNG | Static in PNG | On-demand single-worldbook cloud shards (`16+65+91+114+108 = 394` lossless JSR 4.13.0) + IDB `v2` cache | Full local (`HOST.__KS_CLOUD_WB__.isCloudMode() === false`) |
| **4 Embedded Script Shells** | Full inline + full registry | `38,742 B` (`37.83 KiB`) | **`41,958 B` (`40.97 KiB` < `44 KB`)**<br>*(`opening 10,494` / `console 10,494` / `zod 10,482` / `phone 10,488 B`)* | Full inline + compact hydrated registry (single copy in `01_ks_opening.js`) |
| **`00_mvu_loader.js` & Regexes** | `91 B` / `12` Regexes | `91 B` / `12` Regexes | `91 B` (`MVU_EXACT=true`) / `12` Regexes (`ssotRx1=true`) | `91 B` (`MVU_EXACT=true`) / `12` Regexes (`ssotRx1=true`) |

### 1.2 Official 4-Command Offline Verification Pipeline (`Exit 0`, Round 2 Final)

| Command | Verdict | Verified Output Summary (`verifier` `#1148`) |
|---|---|---|
| `node tools/sync-worldbook-manifest.mjs --check` | **PASS** | `9` worldbook fragments = **`394`** entries, **`0`** drift |
| `node tools/validate.mjs` | **8/8 PASS (`High=0`)** | CCv3 `v0.4.1` (4-source consistent), hydration OK, Cloud `0.88 MB` / Cloud WB `17+394` lossless / Offline `14.44 MB`, `16` scripts compiled (`High=0`), Gate B privacy scan `High=0`, Gate F ReDoS max `0.30ms < 50ms`, Gate G `0` banned hits, Gate H `1,290` media (`0` orphans) / `149` roles / `468` variants / `618` cross-world zero-leak |
| `node tools/publish-cloud.mjs --dry-run` | **PASS** | `17` deterministic files / `14` content-hashed assets (`5,362,644 B`) verified cleanly |
| `node tools/run-tests.mjs` | **`8/8` Suites, `150/150` PASS** | `character-parser` `9/9`, `opening-and-zod` `32/32`, `console-ui` `39/39`, `phone-apps` `26/26`, `economy` `7/7`, `regex-and-security` `17/17`, `cloud-loader` `11/11`, **`cloud-worldbook` `9/9`** (incl. Round 2 Assertions 8 & 9); `0` fail, `0` skip (`143,173ms`) |

---

## 2. Final Deterministic Hashes, `394/394` Codec Fidelity & Multi-CDN Verification

### 2.1 Dual-Mode Card Artifacts & `dist/cloud/` (`17` Files, `14` Hashed Assets = `5,362,644 B`)

| Artifact / Cloud Asset | Entries | Bytes | Deterministic SHA-256 | Notes |
|---|---:|---:|---|---|
| `dist/KinderSurprise-v0.4.1.json` | `17` | `282,419` | `3D91DE0F78B3326FE5C9C67C10C634E90B6263C37C87D741542D924F939BED71` | Cloud Light Card JSON (`275.8 KiB < 400 KB`) |
| `dist/KinderSurprise-v0.4.1.png` | `17` | `923,352` | `FBAA773F67D3205EB562281020D5B985DE257855C268F6981AD1EF38AA195E54` | Cloud Light Card PNG (`0.881 MiB < 1 MB`, `5` chunks, `allCrcOk=true`, `charaEq=true`, `ccv3Eq=true`) |
| `dist/KinderSurprise-v0.4.1-offline.json` | `394` | `5,615,042` | `80AAEFD172ED4E6BE043F9E6FCEA5CE4AFB24BFF260BC5DD3854C66E862256B8` | Offline Backup Card JSON |
| `dist/KinderSurprise-v0.4.1-offline.png` | `394` | `15,143,680` | `6C8771BAB9371A6C7701A961DD3BC039701751B1B611B1129D35F3483FB172D4` | Offline Backup Card PNG (`14.44 MiB`, `5` chunks, `allCrcOk=true`) |
| `dist/cloud/v1/manifest.json` | — | `10,186` | `F3D765F996A7FF9E3E3D0C15FCAAC2B091508B89585D54047D56F13219815D15` | `generatedAt: v0.4.1+3a03b6267bb2`, `origin/cloud-dist` @ `d70fbbae7b22b3c72132c9d2db547e5f94098e9e` (`d70fbbae`) |
| `scripts/ks-opening.cac563a6.js` | — | `705,567` | `cac563a6f1cea51a6e5fbd158948855cfd3792e9faac0da156dac401d60beb8b` | Opening + Hydrator + `cloud-worldbook-mounter` + `lockOpening` barrier |
| `scripts/ks-console.345acb76.js` | — | `969,381` | `345acb7609f8c2d2a69a9d9c9f38836a1ec439b29a72ad1489b25476116adf0a` | Console + WB Shard Manager + `360×800` & Banner/Toast R2 fixes |
| `scripts/ks-zod.4c570962.js` | — | `43,569` | `4c570962130ca3eac854db23e9e31bbbcab4dfc112e8c276fc5a8da234104262` | Dynamic Zod 5-mirror loader |
| `scripts/ks-phone.8d32508b.js` | — | `693,857` | `8d32508b9ea1c086a5e0616fb2fc5d244229d89cfa061cb5fdb5fd78cf76e8b2` | Phone + Cross-world on-demand mount + offline toast + forced loadout backfill |
| `registry/core.4618422d.json` | — | `7,035` | `4618422dff370981c712bdc7e13b3ef0a0b7d04db75a330d6fef6c0313dd83bf` | Shared core registry shard |
| `registry/worlds/silver-palace.e8b00258.json` | — | `116,817` | `e8b00258dbeb602f354336cc2b5718484f23531eb2411d60ee8b4713952fed1a` | Silver Palace registry shard |
| `registry/worlds/eminence-in-shadow.33c11e8e.json` | — | `126,830` | `33c11e8e988d60adf377470dd883cfc747750114c5322b7b01cbfdbb32d6a35c` | Eminence in Shadow registry shard |
| `registry/worlds/arknights-endfield.483aabfd.json` | — | `183,045` | `483aabfd106701bbfeb0ee41756c52d0d29e5063da5c0ff2059559b1fbe38ea3` | Arknights: Endfield registry shard |
| `registry/worlds/mushoku-tensei.aeac3317.json` | — | `132,883` | `aeac3317028687b2aa56db83efcbe905aa0b65f819ef98d84538a639112564b5` | Mushoku Tensei registry shard |
| `worldbooks/core.8623c8df.json` | **`16`** | `116,038` | `8623c8df3064930150bb68e73af7367f8f52b3791db10152c04c9dc56f6223cd` | Core rules/variables/prompts (`uid 0..15`, sentinel `id=5` exact) |
| `worldbooks/worlds/silver-palace.6bb2be69.json` | **`65`** | `384,984` | `6bb2be69ebfefbb02a3c65db9974e0d5268c1bbb04820166c0b694ec53cd8fa5` | Silver Palace WB shard (`uid 200..264`) |
| `worldbooks/worlds/eminence-in-shadow.93ed3e92.json` | **`91`** | `535,350` | `93ed3e92b150fa64cb6987b1128eaaad565fd2eec372fc78abd3dcf3901f2f07` | Eminence in Shadow WB shard |
| `worldbooks/worlds/arknights-endfield.347c4899.json` | **`114`** | `723,574` | `347c4899a174520224dcea7e44880fac939707788ee82bc1999b4523f2fc1e9f` | Arknights: Endfield WB shard |
| `worldbooks/worlds/mushoku-tensei.3365bc50.json` | **`108`** | `623,714` | `3365bc50b8f4f124b59372ded5115d14ec549bf09e5e696746f4d04ac9d32010` | Mushoku Tensei WB shard |

*(Total `dist/cloud/`: `14` content-hashed assets [`5,362,644 B`] + `v1/manifest.json` [`10,186 B`] + `_headers` + `index.html` = `17` files. Worldbook union `16 + 65 + 91 + 114 + 108 === 394`, `0` missing, `0` duplicates.)*

- **`JS-Slash-Runner 4.13.0` Lossless Codec & `uid=16` 0-Token Proof (`audit-worldbook-ai` `#1132`)**:
  - `KS_WB_IMPLICIT_KEYS` matches JSR 4.13.0 `_default_implicit_keys` **`18/18`** (`missing=0, extra=0`); `jsrFromWorldbookEntry -> jsrToWorldbookEntry` round-trip passes `util.isDeepStrictEqual` **`394/394`** (`0` diffs); all **`46/46`** `/regex/flags` keys survive `RegExp -> String(re)` with **`0`** distortion; sentinel `id=5` (`at_depth`, `role=user`, `depth=1`, `order=998`, `constant`) is exact.
  - `uid=16` stamp (`enabled=false`, `constant=false`, `keys=[]`, `secondary_keys=[]`, `insertion_order=99999`, `exclude_recursion=true`, `prevent_recursion=true`) consumes **`0` prompt tokens**, never triggers `character-parser.js` (`149` roles, `pairingHasStamp=false`), and coexists cleanly with both custom entries (`uid: 999001`) and legacy `v0.4.0` 394-entry worldbooks.
  - 4-scenario multi-world active/inactive simulation (`396` entries = 4 worlds + stamp + `uid: 999001`) confirmed **`0`** cross-world chapter/rule leaks (`nonActiveEnabledChaptersCount = 0`).

### 2.2 Live Multi-CDN Probe (`REMOTE_ALL_REQUIRED_PASS = true`)

| Endpoint | Role | Round 2 Live Probe (`verifier` `#1148`) |
|---|---|---|
| `https://ks.ghuaoi.cc.cd` *(Cloudflare Pages `kinder-surprise-cloud` `_worker.js` v2)* | **`MANIFEST_BASES[0]`** (`max-age=60`, `v1/worldbooks/*` routed) | **`15/15 PASS`** — `manifest.json` HTTP `200` (`F3D765F9` instant match) + **`5/5`** WB shards + **`9/9`** script/registry assets (`14/14` SHA-256 exact) |
| `fastly` / `gcore` / `cdn` `jsdelivr.net/gh/Minecraft-ZB/kinder-surprise@d70fbbae` | Commit-pinned multi-POP anchor | **`45/45 PASS`** (`15/15 × 3` nodes) — `manifest.json` (`F3D765F9`) + `14/14` assets HTTP `200` & SHA-256 exact |
| `fastly` / `gcore` / `cdn` `jsdelivr.net/gh/Minecraft-ZB/kinder-surprise@cloud-dist` | Immutable hashed `ASSET_BASES` | **`42/42 PASS`** (`14/14 × 3` nodes) — all Round 2 immutable hashed assets (incl. `5/5` WB shards & new `opening/console/phone`) HTTP `200` & SHA-256 exact |

- **Zero-Touch Media CDN & Security Red Line**: Strictly **`0`** references to `91qubaobao.com`, **`0`** `eval`/`new Function`/`innerHTML`/`outerHTML`/`document.write`/native dialogs across all 4 cloud loaders, `cloud-worldbook-mounter.js`, `worldbook-shard-codec.js`, and `dist/cloud/`; `forbidden91qCodeRequestCount = 0` live.

---

## 3. 6-Bee Adversarial Audit Matrix (R1 -> R2) & Round 2 Closure Log

### 3.1 6-Bee Score & Sign-Off Matrix (`Average 9.63 / 10.00` — Unanimous `6/6 SIGN-OFF`)

| Auditor Seat | Isolation | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---:|---:|---|
| **1. `audit-opening`** *(Sub-1MB Cold Opening & Lock Handoff)* | Zero-Source Blind | **`9.30 / 10.00`** (`9.1/9.3/9.4/9.4`) | **Held (`9.30`)** | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(`360×800`, Lightbox Pair & WB UI)* | Zero-Source Blind | `8.98 / 10.00` *(VETOED: `A-P1-1`, `A-P2-1/2`)* | **`9.64 / 10.00`** (`+0.66`, `9.60/9.65/9.65/9.65`) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **3. `audit-newcomer-e2e`** *(Full 14-Shot Blind Newcomer Journey)* | Zero-Source Blind | `9.05 / 10.00` *(SIGN-OFF; 3 P2s)* | **`9.65 / 10.00`** (`+0.60`, `9.60/9.80/9.80/9.50`) | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(`394/394` JSR Codec, Stamp & Isolation)* | White-Box + JSR | **`9.63 / 10.00`** (`9.60/9.90/9.85/9.15`) | **Held (`9.63`)** | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(IDB Upgrade, Sync, Locks & Leaks)* | White-Box + Probes | `8.20 / 10.00` *(VETOED: `A-P1-1/2`, `B-P2-1~3`)* | **`9.80 / 10.00`** (`+1.60`, `20/20` tests) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-phone-economy`** *(Cross-World Mount, Loadout & Economy)* | White-Box + Probes | `9.35 / 10.00` *(SIGN-OFF; 3 P2s)* | **`9.75 / 10.00`** (`+0.40`, `9.8/9.8/9.5/9.9`) | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(4 Cmds, Multi-CDN, 14 PNGs & Disk)* | Read-Only Disk/Net | **PASS** (`11/11` PNG, `148/148`) | **PASS** (`14/14` PNG, `150/150` tests) | `0` / `0` | **`2/2 100% PASS` (`14/14` PNG)** |
| **6-Bee Unanimous Mean** | — | — | **`9.63 / 10.00`** | **`0` / `0`** | **`6/6 UNANIMOUS SIGN-OFF`** |

### 3.2 Complete Round 1 -> Round 2 Remediation Closure Log (`3 P1` + `8 P2` Closed)

| ID | Orig Sev | Round 1 Finding | Round 2 Fix, Live Proof & Shift-Left Guard | Status |
|---|---|---|---|---|
| **`S-A-P1-1`** (`#1130`) | **P1 (VETO)** | Existing `v0.4.0` player importing `< 1 MB` `v0.4.1` without clearing IDB ran stale `0.4.0` scripts lacking `HOST.__KS_CLOUD_WB__`, stranding new games on 17 entries. | Added numeric semver `cV(a, b)` in `cloud-loader.template.js` (`L16, L123-124`) requiring `cV(cb.version, CV) >= 0` for cache-first execution (still keeping `0.4.2 >= 0.4.1` 0ms fast-path & offline catch fallback). Verified live on pre-seeded Chromium `v1` `0.4.0` sentinel (`staleSentinelExecuted=false`, `v1 -> v2`, `17 -> 82` mount) + **Assertion 8** (`8A–8D`). | **CLOSED (R2)** |
| **`S-A-P1-2`** (`#1130`) | **P1 (VETO)** | Clicking "暂不更新" (`defer`) after editing an official entry permanently locked out subsequent manual "检查云端更新" checks via `deferKey`. | Scoped `deferKey` skip in `cloud-worldbook-mounter.js` (`L1625`) to `!force && !interactive`, so manual interactive checks re-prompt cleanly and clear `deferKey` on confirm while auto-sync stays deferred. Verified via Probe 2 (`confirmCalls=2`, `uid: 999001` intact) + **Assertion 9**. | **CLOSED (R2)** |
| **`U-A-P1-1`** (`#1127`, `#1128`) | **P1 (VETO)** | On `360×800`, 4-row ST quick-reply bar buried ~75–80% of Status Bar bottom 4 tabs, and `[✎]` overlapped `15 (戒备观望)` / `0 (平静克制)`. | Tightened narrow-screen Status Bar height budget and metric-row spacing/sizing. Verified live in `v041-r2-01-m360-statusbar.png`: `footerRect.bottom=593.5 <= stQuickBarTop=605.5` (**`+12.0px`** clearance above ST bar, 4 tabs 100% uncovered), `[✎]` clearance **`+48.8px`** / **`+17.7px`** / **`+24.0px`**, zero regression at `390×844`. | **CLOSED (R2)** |
| **`U-A-P2-1`** (`#1127`, `#1128`) | P2 | Offline update check exposed 5-domain raw `Failed to fetch\|` pipe stack in Toast & card. | Replaced visible Toast & `.ks-cloud-sync-result.is-warn` with plain-Chinese reassuring notice (`当前处于离线或云端暂不可达，已自动使用本地缓存继续游玩（联网后可随时再检）。`) while preserving raw diagnostic in `title` tooltip (`v041-r2-03`). | **CLOSED (R2)** |
| **`U-A-P2-2`** (`#1127`) | P2 | Worldbook console unmounted banner wrapped orphan char `取。` and stacked vertically. | Switched `[data-ks-wb-cloud-banner="1"]` to horizontal `flex-direction: row` (`715×52.8px`, button vertically centered right, balanced lines `[559.1px, 120.0px]`, `0` orphan char; `v041-r2-02`). | **CLOSED (R2)** |
| **`S-B-P2-1/2`** (`#1130`) | P2 (×2) | `core` shard not initially seeded in IDB for future dirty-entry diff; `idb()` lacked `onblocked`; `loadShard` `fromCache` always `false`. | Added `ensureCoreBaselineCached` (live `wbKeys: ["core", "world:silver-palace"]`), added `r.onblocked = () => res(fb)`, and fixed `fromCache` via `preCachedSha === sha256`. | **CLOSED (R2)** |
| **`S-B-P2-3`** (`#1130`) | P2 | Mounting/unmounting shards inside Plot Console rebuilt modal and jumped scroll to top. | Preserved & restored `.ks-modal-body.scrollTop` across shard mutations — verified live pixel-exact **`391 -> 391 -> 391`** (`uid: 999001` intact). | **CLOSED (R2)** |
| **`P-P2-1/2`** (`#1131`) | P2 (×2) | Offline uncached cross-world deploy silently dropped mount failure notice; `backfillCharacterLoadouts(false)` skipped non-`join_now` modes. | Captured `mountRes`, surfaced `worldbookMounted: false` + friendly offline suffix toast (`原世界书暂未缓存，联网后将自动补全档案与装备`), and called `backfillCharacterLoadouts(true)` across all 4 arrival modes (`audit-phone-economy` R2 Probes A & B PASS). | **CLOSED (R2)** |
| **`v0.4.0 A-P2-1/2`** *(Carried)* | P2 (×2) | `390px` lightbox `[‹ 上一张][下一张 ›]` split across rows; Cloud Sync result lacked contrast. | Wrapped nav pair (`prevRect.top === nextRect.top === 75` at `390×844` & `360×800`, `v041-08`/`09`) and styled teal online / amber offline result banners (`v041-05`/`07`/`r2-03`). | **CLOSED (R1+R2)** |

---

## 4. 14-Screenshot Basename Index, Zero-Tamper `oai_settings` & Frozen-Boundary Proof

### 4.1 Exact IHDR Live Screenshot Inventory (`11` R1 + `3` R2 = `14/14` PNGs, Basenames Only)

| Round | Screenshot Basename | Viewport (IHDR) | Bytes | Verified Live Scenario (`0` Errors / `0` Broken Imgs / `0` Overflow) |
|---|---|---:|---:|---|
| R1 | `v041-01-d1440-cold-opening.png` | `1440×900` | `201,195` | Sub-1MB cold boot (`2.56s`), `149` hydrated roles, Ch2 opening 100% parity |
| R1 | `v041-02-m390-cold-opening.png` | `390×844` | `91,976` | Mobile `390×844` cold opening single-column layout & sticky footer |
| R1 | `v041-03-d1440-locked-statusbar.png` | `1440×900` | `489,507` | Lock `SP-C02` auto-mounts `17 -> 82` WB, Ashley (`1/14`, `gearLoaded=true`, `bagCount=3`, 0 spoilers) |
| R1 | `v041-04-d1440-wb-console-banner.png` | `1440×900` | `149,883` | Worldbook Console (`83` entries incl. `uid: 999001`) unmounted worlds guidance banner |
| R1 | `v041-05-d1440-plot-cloud-sync-online.png` | `1440×900` | `146,620` | Plot Console online update teal banner, `[已保护 1 条自建词条]` badge & 4-world shard rows |
| R1 | `v041-06-d1440-plot-all-mounted.png` | `1440×900` | `134,136` | One-click mount all 4 worlds (`65/91/114/108`, `396` total, active SP locked `[当前使用中]`) |
| R1 | `v041-07-d1440-offline-warn-and-mount.png` | `1440×900` | `160,268` | 5-CDN blocked offline amber warning + all 4 cached worlds & custom entry intact |
| R1 | `v041-08-m390-lightbox-nav-pair.png` | `390×844` | `443,427` | Mobile `390×844` Ashley Lightbox: `[‹ 上一张][下一张 ›]` paired same row, mask button hidden |
| R1 | `v041-09-m360-lightbox-nav-pair.png` | `360×800` | `393,369` | Narrow `360×800` Ashley Lightbox: `[‹ 上一张][下一张 ›]` paired same row, zero overflow |
| R1 | `v041-10-d1440-phone-gacha.png` | `1440×900` | `173,212` | `白银讯机` cross-world gacha pool (excludes active world, `1,500 盎司`, `10` beacons, 0 regressions) |
| R1 | `v041-11-m360-statusbar.png` | `360×800` | `197,043` | Round 1 narrow-screen evidence capturing `U-A-P1-1` (resolved in `v041-r2-01`) |
| **R2** | `v041-r2-01-m360-statusbar.png` | `360×800` | `179,164` | Round 2 `360×800` Status Bar: 4 tabs `+12.0px` clear above 4-row ST bar, `[✎]` `+17.7px` min gap |
| **R2** | `v041-r2-02-d1440-wb-banner.png` | `1440×900` | `160,059` | Round 2 horizontal WB banner (`715×52.8px`, right button centered, `0` orphan char, `uid: 999001` intact) |
| **R2** | `v041-r2-03-d1440-offline-friendly-msg.png` | `1440×900` | `151,121` | Round 2 5-CDN blocked plain-Chinese amber Toast & card (0 raw pipe errors, `scrollTop` preserved `391 -> 391`) |

### 4.2 Zero-Tamper `oai_settings`, Shutdown, Frozen Zones & 5 Source Galleries Proof

- **`oai_settings` Zero-Tamper (`8/8` Logged Checkpoints + Dual `verifier` Live Disk Audits)**:
  - Round 1 (`4/4`) + Round 2 (`4/4`: `r2_preStart`, `r2_afterImport`, `r2_postScenarios`, `r2_postShutdown`) + live disk verification ALL strictly === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`MATCH=true`, canonical deep-sort `C9933E50...` identical), preserving all 7 untouched user fields.
  - `OpenAI Settings/` (`3` presets): `TOUCHED_AFTER_BACKUP = 0` (latest mtime `2026-12-08T07:46:10.657Z`); clean shutdown confirmed (`LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`, `runningBackgroundTasks = 0`).
- **Frozen Boundary (`0` Lines Changed Relative to `v0.4.0` `6e05ca5`)**:
  - `src/scripts/00_mvu_loader.js`, `src/regex/` (`12` entries), `src/registry/media-urls.mjs` (`1,290` URLs), `src/registry/worlds/*.mjs`, `393/394` worldbook entries (only `0004` version `+1/-1`), `xenoblade-world/`, and blueprint PNG (`17,407,133 B`, `56B83A8B...`) strictly **`0`** unauthorized edits.
  - All `24` modified/added workspace files verified `CRLF = 0`, `BOM = 0`, `diffPrivHits = 0`, `untrackedPrivHits = 0`.
- **5 Read-Only ComfyUI Source Galleries Millisecond-Exact Unchanged (`SRC5_ALL_EXACT = true`)**:
  - `Anima_Final_HD` (`264`, `1,644,571,307 B`, `1798064371822`) · `Anima_Final_HD_HandFixed` (`6`, `36,971,835 B`, `1798226525533`) · `Anima_Variants_HD` (`219`, `1,239,490,131 B`, `1798220750696`) · `Anima_Wardrobe_HD` (`753`, `4,562,974,943 B`, `1798227155303`) · `_HandFix_Backup` (`22`, `121,376,724 B`, `1798205611940`).

---

## 5. Residual Micro-P2 Notes & Honest Unverified Boundaries

### 5.1 Residual Non-Blocking Micro-P2 / C-Class Notes (Future Iterations)

1. **`[W-P2-1]` `useGroupScoring` Tri-State Preservation**: `worldbook-shard-codec.js` normalizes `useGroupScoring` with `Boolean(...)` (`false`), whereas JSR 4.13.0 supports tri-state `null | boolean`; currently `0/394` entries use `null` (`0` distortion), recommended to update to `?? null` in a future codec cleanup.
2. **`[W-P2-2]` Reverse CCv3 Export `character_filter`**: `tavernHelperEntryToCcv3Entry` does not yet mirror `extensions.character_filter` on reverse export (`0/394` entries use it and cloud sharding writes forward-only, zero runtime impact).
3. **`[P2-3]` Opening Pre-Lock World Switch & Optional Input Polish**: On `390×844` opening (`v041-02`), optional location placeholder clips 1 trailing character (`所`), and `01_ks_opening.js` `getActiveWorldId()` can prefer `draft.worldId` + `syncWorldbook(true)` before floor-0 lock if a user manually disabled auto-sync.
4. **`[C-01]` Bulk 378-Entry Mount Serialization Baseline**: Clicking "一键挂载全部世界" performs a single atomic `updateWorldbookWith` batch write of `378` entries; keep observing SillyTavern `saveWorldInfo` latency on low-end mobile devices without truncating entries or dropping fields.

### 5.2 Honest Unverified Boundaries

1. **`0-LLM` Structural Architecture Release**: Stage `v0.4.1` touches `0` lines across `393/394` worldbook bodies and `0` lines in `src/regex/`; live LLM roleplay quality, prompt hygiene, and MVU variable-settlement evidence is inherited from `v0.3.8` (`docs/qa-report-v0.3.8.md`), and full 6-track interactive UX coverage is inherited from `v0.3.9` (`docs/qa-report-v0.3.9.md`).
2. **Human `driver-accepted` Gate Pending**: Automated live verification ran exclusively inside isolated `st-test-env` (`port 8123`); `driver-accepted` remains intentionally unset pending manual verification by the author in their primary SillyTavern environment.
