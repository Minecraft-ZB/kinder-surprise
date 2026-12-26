# KinderSurprise v0.4.0 Cloud-Loader Light Card & Registry Hydration QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.4.0` Acceptance Report**: This report records the complete **Round 1 -> Round 2** offline-gate, multi-CDN live-probe, and pristine-config `st-test-env` (`port 8123`, `0-LLM`) 6-track adversarial live acceptance of **`KinderSurprise v0.4.0`** (Plan A Phase 1: **Compact `KS_REGISTRY` Dedup & Hydration** `-74.77%`, **4-Script Multi-Source Cloud Loader with IndexedDB Cache-First + Non-Blocking Background SWR**, **Dual-Mode Build `--mode=cloud/offline/both`**, **Deterministic `origin/cloud-dist` Publishing**, and **`v0.3.9` Historical Maskless-Role Lightbox P2 Fix**).
> - **Dramatic Card Slimming**: Cloud Light Card PNG dropped from **`19,537,744 B`** (`18.63 MiB`, `v0.3.10`) to **`6,963,624 B`** (**`6.64 MiB`**, **`-64.36%`**) and JSON dropped from **`7,262,816 B`** to **`2,547,522 B`** (**`2.43 MiB`**, **`-64.92%`**); Offline Backup Card PNG slimmed to **`14,775,648 B`** (**`14.09 MiB`**, **`-24.37%`**) with zero feature loss.
> - **Unanimous Round 2 Clearance**: All **6/6** independent adversarial auditors granted **`SIGN-OFF`** (mean **`9.43 / 10`**, `audit-scripts-stability` lifted VETO at **`9.80 / 10`**, `audit-status-bar` re-signed at **`9.55 / 10`**, **`0` P0 / `0` P1** remaining), backed by **`2/2`** independent `@verifier` **`100% PASS`** and **`141/141`** passing unit/regression tests.
> - **Frozen Red-Line & Zero-Tamper Preservation**: Relative to `v0.3.10` (`c119770`), `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, and `393/394` worldbook entries had strictly **`0` lines** changed (`0004` version `+1/-1` only); `oai_settings` remained bit-for-bit identical across **8/8** logged checkpoints (`AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`, `TOUCHED_AFTER_BACKUP=0`); all **5 read-only source image directories** remained millisecond-identical.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Size Reduction, Architecture Comparison & Official 4-Command Pipeline

### 1.1 Card Footprint & Registry Compression Comparison (`v0.3.10` vs. `v0.4.0`)

| Artifact / Metric | `v0.3.10` Baseline (`c119770`) | `v0.4.0` Cloud Light Card (Primary) | `v0.4.0` Offline Backup Card | Delta vs. `v0.3.10` |
|---|---:|---:|---:|---|
| **Character Card PNG** | `19,537,744 B` (`18.63 MiB`) | **`6,963,624 B` (`6.64 MiB`)** | **`14,775,648 B` (`14.09 MiB`)** | Cloud **`-64.36%`** / Offline **`-24.37%`** |
| **Character Card JSON** | `7,262,816 B` (`6.93 MiB`) | **`2,547,522 B` (`2.43 MiB`)** | **`5,477,029 B` (`5.22 MiB`)** | Cloud **`-64.92%`** / Offline **`-24.59%`** |
| **4 Embedded Script Shells** | Full inline scripts + full registry | **`38,742 B` (`37.83 KiB` < `38 KB`)** (`opening 9,690` / `console 9,690` / `zod 9,678` / `phone 9,684 B`) | Full inline scripts + compact hydrated registry (single copy in `01_ks_opening.js`) | Cloud loaders contain `0` `KS_REGISTRY`, `0` `eval`/`new Function`, `0` `91qubaobao.com` |
| **`KS_REGISTRY` Payload** | `2,245,655 B` (expanded inline JSON) | **`566,610 B`** (`5` cloud shards: `core` `7,035 B` + 4 worlds `559,575 B`) | **`566,610 B`** (inline compact + `hydrateCompactRegistry`) | **`-74.77%`** (`13.72 ms` hydration; `0` direct/JSON diff vs. raw snapshot; `0` unfrozen nodes) |
| **Worldbook & Regexes (Phase 1)** | `394` WB / `12` Regexes / `00_mvu_loader.js` | `394` WB / `12` Regexes / `00_mvu_loader.js` (local) | `394` WB / `12` Regexes / `00_mvu_loader.js` (local) | Cloud vs. Offline `diffs = 0` (`MVU_EXACT=true`, `ssotRx1=true`) |

### 1.2 Official 4-Command Offline Pipeline (`Exit 0`, Round 2 Final)

| Command | Verdict | Verified Output Summary |
|---|---|---|
| `node tools/sync-worldbook-manifest.mjs --check` | **PASS** | `9` worldbook fragments = **`394`** entries, **`0`** drift |
| `node tools/validate.mjs` | **8/8 PASS (`High=0`)** | CCv3 `v0.4.0` (4-source consistent), registry hydration OK, Cloud `6.64 MB` / Offline `14.09 MB`, `14` scripts compiled cleanly (`0` `High`), Gate B privacy scan `High=0`, Gate F ReDoS max `0.19ms < 50ms`, Gate G `0` banned hits (`857` UI texts + `22` chapter titles), Gate H `1,290` dual-domain media (`0` orphans) / `149` roles / `3,255` links / `468` variants (`82` roles) / `618` cross-world pool zero-leak |
| `node tools/verify-roundtrip.mjs` | **Dual-Mode PASS** | Blueprint PNG (`17,407,133 B`, `56B83A8B...`) OK; both Cloud and Offline modes pass 3/3 cover-shell byte-exact check, 3-way `deepDiff=0` round-trip, and deterministic dual-build SHA-256 lock across JSON, PNG, and all `12` `dist/cloud/` files |
| `node tools/run-tests.mjs` | **`7/7` Suites, `141/141` PASS** | `character-parser` `9/9`, `opening-and-zod` `32/32`, `console-ui` `39/39`, `phone-apps` `26/26`, `economy` `7/7`, `regex-and-security` `17/17`, **`cloud-loader` `11/11`** (incl. Round 2 Tests 8–11 Shift-Left guards); `0` fail, `0` skip (`127,776ms`) |

---

## 2. Final Deterministic SHA-256 Hashes & Multi-CDN Live Verification

### 2.1 Dual-Mode Card Artifacts & `dist/cloud/` (`12` Files, `9` Assets = `2,847,035 B`)

| Artifact / Cloud Asset | Bytes | Deterministic SHA-256 | Notes |
|---|---:|---|---|
| `dist/KinderSurprise-v0.4.0.json` | `2,547,522` | `9AC12DF2A19F0AFCAD37D3946D251EFCB01E4B781D679997A9AB0C1F8412481E` | Cloud Light Card JSON (`< 2.7 MB`) |
| `dist/KinderSurprise-v0.4.0.png` | `6,963,624` | `204325F8A9DD7DB8EBB460AC733530D97D54ACF81AF4AB0E37FED9837D999902` | Cloud Light Card PNG (`6.64 MiB < 7.0 MB`, `5` chunks, `allCrcOk=true`) |
| `dist/KinderSurprise-v0.4.0-offline.json` | `5,477,029` | `52426E363FBB393E7A87298566A44C0DB95E9523956D456F9A023D3181B63CB3` | Offline Backup Card JSON |
| `dist/KinderSurprise-v0.4.0-offline.png` | `14,775,648` | `D074E3A47A3BD88B1AE907B1DB5D20D2F63625975ADD17FD1FE0042F472159B6` | Offline Backup Card PNG (`14.09 MiB < 15.0 MB`, `5` chunks) |
| `dist/cloud/v1/manifest.json` | — | `95EC104D4176B91C38E1677BA7E02FBC58BBE12A84D58D72392E0D726A13F91A` | `generatedAt: v0.4.0+10fabdbd9c76`, `origin/cloud-dist` `dfed28b218a3e0dc44e49b3081c548e11d0df3e7` (`dfed28b`) |
| `scripts/ks-opening.fdfa8d95.js` | `606,886` | `fdfa8d958bf34ca4c4488cdb98f814b75ed37a951da410db9969a37dc9e3d858` | Includes `hydrateCompactRegistry` & `__KS_BUILD_MODE__ = 'cloud'` |
| `scripts/ks-console.67166289.js` | `938,945` | `67166289ec6784b2733cf37e5e8e85203a8884a6cd76b9224e0e1be4defc5eeb` | Console UI + Cloud Sync Box + Maskless Lightbox Fix |
| `scripts/ks-zod.a29dcd00.js` | `43,569` | `a29dcd0037b1729954cdbedbaa40a3e2686a3218be48d85ee1e55682cb3fda0c` | Dynamic Zod 5-mirror loader + async rejection guard |
| `scripts/ks-phone.f8e7b2f5.js` | `691,025` | `f8e7b2f5bb5d177db799899d34cead9cb9374e2f07566a1d720ca8e49991a82e` | Phone UI + Cloud Registry Consumer |
| `registry/core.42508102.json` | `7,035` | `425081020b14d8cd63663ecdfaa21f067e806727f0712d8b7e5cec8d8824bbd4` | Shared core metadata shard |
| `registry/worlds/silver-palace.e8b00258.json` | `116,817` | `e8b00258dbeb602f354336cc2b5718484f23531eb2411d60ee8b4713952fed1a` | Compact Silver Palace shard |
| `registry/worlds/eminence-in-shadow.33c11e8e.json` | `126,830` | `33c11e8e988d60adf377470dd883cfc747750114c5322b7b01cbfdbb32d6a35c` | Compact Eminence in Shadow shard |
| `registry/worlds/arknights-endfield.483aabfd.json` | `183,045` | `483aabfd106701bbfeb0ee41756c52d0d29e5063da5c0ff2059559b1fbe38ea3` | Compact Arknights: Endfield shard |
| `registry/worlds/mushoku-tensei.aeac3317.json` | `132,883` | `aeac3317028687b2aa56db83efcbe905aa0b65f819ef98d84538a639112564b5` | Compact Mushoku Tensei shard |

*(Plus `_headers` `429 B` and `index.html` `1,623 B`, totaling `12` deterministic files in `dist/cloud/`.)*

### 2.2 Multi-CDN Live Probe & Complementary Cache Architecture

| CDN / Origin Endpoint | Role | Round 2 Live Probe Result (`verifier` `#1100` & `toolchain-builder` `#1093`) |
|---|---|---|
| `https://ks.ghuaoi.cc.cd` *(Cloudflare Pages `kinder-surprise-cloud` `_worker.js` proxy to `cloud-dist`)* | **`MANIFEST_BASES[0]`** (`max-age=60`) | **`10/10 PASS`** — `manifest.json` HTTP `200` (`95EC104D` instant match) + **`9/9`** hashed assets HTTP `200` & byte-exact SHA-256 |
| `fastly` / `gcore` / `cdn` `jsdelivr.net/gh/Minecraft-ZB/kinder-surprise@cloud-dist` | **`ASSET_BASES`** (immutable content-hashed assets) | **`27/27 PASS`** (`9/9 × 3` nodes) — all Round 2 hashed assets (incl. `ks-opening.fdfa8d95.js` & `ks-zod.a29dcd00.js`) HTTP `200` & byte-exact SHA-256 |
| `fastly.jsdelivr.net/gh/Minecraft-ZB/kinder-surprise@dfed28b218a3e0dc44e49b3081c548e11d0df3e7` | Commit-pinned verification anchor | **`10/10 PASS`** — `manifest.json` HTTP `200` (`95EC104D`) + **`9/9`** assets HTTP `200` & byte-exact SHA-256 |

- **Transparent Cache-Control Design Note**: On jsDelivr's mutable `@cloud-dist` branch pointer, `v1/manifest.json` carries jsDelivr's default `s-maxage=43200` edge TTL (briefly serving the Wave 2B `F6EDD9E8` manifest on `@cloud-dist` after rapid re-publish), whereas immutable content-hashed script/registry assets are immediately live **`27/27`** across all 3 jsDelivr POP families. Placing `https://ks.ghuaoi.cc.cd` (`max-age=60`) as `MANIFEST_BASES[0]` paired with jsDelivr immutable asset delivery delivers immediate version discovery plus global edge acceleration.
- **Zero-Touch Media CDN Isolation**: Strictly **`0`** references to `91qubaobao.com` exist anywhere in the 4 cloud loaders, `cloud-loader.template.js`, or `dist/cloud/` distribution; `91qubaobao.com` / `img.ghuaoi.cc.cd` remain exclusively for the `1,290` character/scene images.

---

## 3. 6-Track Independent Adversarial Audit (R1 -> R2) & Defect Closure Log

### 3.1 6-Track Score & Sign-Off Matrix (`Mean 9.43 / 10` Unanimous `SIGN-OFF`)

| Auditor Seat | Isolation | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---:|---:|---|
| **1. `audit-opening`** *(Cloud Cold Opening & UX Parity)* | Zero-Source Blind | **`9.20 / 10`** (`9.1/9.2/9.3/9.3`) | **Held (`9.20`)** | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Maskless LB Fix, Cloud Card & Dual CSS)* | Read-Only Visual | `9.50 / 10` *(SIGN-OFF; noted `v040-06` unscrolled)* | **`9.55 / 10`** (`9.55/9.6/9.55/9.5`, **`+0.05`**) | `0` / `0` | **`SIGN-OFF`** |
| **3. `audit-phone-economy`** *(Phone, Economy & Offline Hot-Start)* | Zero-Source Blind | **`9.10 / 10`** (`9.5/9.0/8.5/9.4`) | **Held (`9.10`)** | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(394 WB, Hydration Fidelity & Anti-Spoiler)* | Read-Only Deep | **`9.60 / 10`** (`9.8/9.7/9.8/9.1`) | **Held (`9.60`)** | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(Cloud Loader, Hydration & Security)* | Read-Only + Probes | `8.40 / 10` *(VETOED: `A-P1-1/2`, `B-P2-1~3`)* | **`9.80 / 10`** (**`+1.40`**, `11/11` tests) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-newcomer-e2e`** *(9-Shot Blind E2E & Cloud Assurance)* | Zero-Source Blind | **`9.35 / 10`** (`8.8/9.8/9.5`) | **Held (`9.35`)** | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(6/6 Hard Metrics, CDN & Galleries)* | Read-Only Disk/Net | **PASS** (`40/40` CDN, `9/9` PNG, `137/137`) | **PASS** (`10/10` + `27/27` CDN, `2/2` PNG, `141/141`) | `0` / `0` | **`2/2 100% PASS` (`11/11` PNG)** |
| **6-Track Unanimous Mean** | — | — | **`9.43 / 10`** | **`0` / `0`** | **`6/6 UNANIMOUS SIGN-OFF`** |

### 3.2 True Non-Blocking 0ms Cache-First Verification & Round 1 -> Round 2 Closure Log

- **True 0ms Cache-First + Non-Blocking Background SWR Verified (`34 ms` / `47 ms` Blackhole Probes)**:
  - Blind auditors noticed Scenario 2 `Page.reload()` took `3,842 ms` (full SillyTavern SPA reload) vs. Scenario 1 `1,850 ms` (in-app import boot). White-box audit (`audit-scripts-stability`) verified `cloud-loader.template.js` executes `ksCloudCacheV1` IndexedDB payloads **synchronously before** firing background SWR: under a `2,000 ms` CDN blackhole -> HTTP `503` adversarial probe, all 4 cloud loaders executed from cache in **`34 ms`** (R1) and **`47 ms`** (R2, reverse mount order), while background SWR settled asynchronously at **`2,016 ms`** / **`2,027 ms`** — proving genuine zero-block Cache-First boot.
- **All 5 Round 1 Findings Closed + Locked by Permanent Shift-Left Tests (`Tests 8–11`)**:

| ID | Orig Sev | Round 1 Finding | Round 2 Fix, Live ST Evidence & Shift-Left Guard | Status |
|---|---|---|---|---|
| **`A-P1-1a`** (`#1087`) | **P1 (VETO)** | Switching cards inside ST SPA without F5 left `HOST.__KS_CLOUD_SYNC__` bound to a destroyed iframe (`Document is not fully active` on `checkNow`). | Bound `fetch`/`setTimeout`/`clearTimeout`/`AbortController` to persistent parent `H`, unconditionally refreshed `H.__KS_CLOUD_SYNC__` & cleared stale `S.cp` / reset `S.no` on remount; verified live (`KinderSurprise -> XenobladeWorld -> KinderSurprise` zero-F5 switch -> `928ms` update OK, `0` errors, `r2-01`) + **Test 8**. | **CLOSED (R2)** |
| **`A-P1-1b`** (`#1087`) | **P1 (VETO)** | Switching from Cloud Card to Offline Backup Card without F5 left residual `__KS_CLOUD_*` globals on `HOST`. | Injected `const __KS_BUILD_MODE__ = 'offline' \| 'cloud'` in `tools/build.mjs` and cleared all 3 cloud handles on `'offline'` boot in `01_ks_opening.js` (`L54–L72`); verified via offline VM probe + **Test 9**. | **CLOSED (R2)** |
| **`A-P1-2`** (`#1087`) | **P1 (VETO)** | Registry-shard-only cloud hot-update reloaded only `opening`, skipping `console`/`zod`/`phone`. | Updated `cloud-loader.template.js` reload gate to `if(!(rel[k]||reg.changed)||!S.rn[k])continue;` strictly reloading `['opening', 'console', 'zod', 'phone']`; verified via probe + **Test 10**. | **CLOSED (R2)** |
| **`B-P2-1`** (`#1087`) | P2 | After offline `'fallback'` recovery on same-version `checkNow`, `S.sc[k].loadMode` stayed stuck at `'fallback'`. | Reset `S.no = 0` and restored all `'fallback'` entries to `'cache'` after successful `syncAll`; verified live (`9/9` entries recovered, `remainingFallbackCount=0`) + **Test 11**. | **CLOSED (R2)** |
| **`B-P2-2`** (`#1087`) | P2 | `shortHash` drifted with 4-shell mount race order (`#f8e7b2f5` vs `#3ea5234e`). | Deterministically anchored `shortHash` to `opening` (`#fdfa8d95`); verified across Toast, Cloud Sync Card summary & inline status (`r2-01`) + **Test 11**. | **CLOSED (R2)** |
| **`B-P2-3`** (`#1087`) | P2 | Unwrapped async `loadedFn(activeSchema)` in `03_zod_schema.js` & unguarded `S.bg.splice`. | Wrapped both sync throw & async reject in `03_zod_schema.js` (`unhandledRejection === 0`) and guarded `bi >= 0` in `cloud-loader.template.js`; locked by **Test 11**. | **CLOSED (R2)** |
| **`v0.3.9 A-P2`** *(Carried)* | P2 | Maskless roles displayed `[面具: 摘]` in Lightbox top bar due to `.ks-lightbox-overlay [hidden]` CSS specificity. | Dual-wrote `.ks-lightbox-overlay [hidden]` / `.custom-ks-lightbox-overlay [hidden]` in `status-bar-shell.html` & `02_ks_console.js`; verified `hiddenProp=true`, `computedDisplay="none"`, `rectWidth=0` on Roxy (`v040-07`, `r2-02`) & Yvonne (`v040-08`), while Endministrator (`v040-09`) retains working `[面具: 戴]`. | **CLOSED (R1+R2)** |

---

## 4. 11-Screenshot Live Evidence, Zero-Tamper `oai_settings` & Frozen-Zone Proof

### 4.1 Exact IHDR Live Screenshot Inventory (`9` R1 + `2` R2 = `11/11` PNGs, Basenames Only)

| Round | Screenshot Basename | Viewport (IHDR) | Bytes | Verified Live Scenario & Health (`0` Errors / `0` Broken Imgs / `0` Overflow) |
|---|---|---:|---:|---|
| R1 | `v040-01-d1440-cold-opening.png` | `1440×900` | `201,195` | Empty `ksCloudCacheV1` real public CDN cold boot (`1.85s`), `149` hydrated roles, Ch2 default opening 100% parity |
| R1 | `v040-02-d1440-cold-statusbar.png` | `1440×900` | `484,716` | Cloud cold-boot desktop status bar (`cinema-wide` `76% 16%`, Boss Key slot #2, ST bar `检查云端更新`) |
| R1 | `v040-03-d1440-cold-phone.png` | `1440×900` | `422,676` | Cloud cold-boot `白银讯机` 4+4 home screen, currency & gacha-ticket separation zero regression |
| R1 | `v040-04-d1440-offline-cache-hotstart.png` | `1440×900` | `462,203` | All 5 CDN domains blocked + reload offline hot-start (`149` roles, Munin `2/14` switch & Ashley zero-spoiler) |
| R1 | `v040-05-m390-offline-cache-hotstart.png` | `390×844` | `218,248` | Mobile `390×844` offline hot-start hero, single-row pills, locked 4 tabs, zero overflow |
| R1 | `v040-06-d1440-cloud-update-check.png` | `1440×900` | `142,647` | Manual `检查云端更新` Toast feedback (`ks.ghuaoi.cc.cd`, zero errors) |
| R1 | `v040-07-m390-roxy-lightbox-no-mask-btn.png` | `390×844` | `429,012` | Mobile Roxy Lightbox: `[面具: 摘]` 100% hidden (`computedDisplay="none"`, `rectWidth=0`) |
| R1 | `v040-08-d1440-yvonne-lightbox-no-mask-btn.png` | `1440×900` | `1,494,468` | Desktop Yvonne Lightbox: `[面具: 摘]` 100% hidden, 14-item short-label filmstrip clean |
| R1 | `v040-09-m390-endmin-lightbox-mask-visible.png` | `390×844` | `411,142` | Mobile Female Endministrator Lightbox: `[面具: 戴]` visible (`rectWidth=59`) & live mask swap (`1280×1920`) |
| **R2** | `r2-01-d1440-card-switch-cloud-update.png` | `1440×900` | `139,989` | Post zero-F5 SPA card switch (`KS -> XB -> KS`) scrolled bottom `[data-ks-cloud-sync-box="1"]` (`715×136`) + deterministic `#fdfa8d95` across summary/status/Toast (`928ms`, `0` errors) |
| **R2** | `r2-02-m390-roxy-no-mask-lightbox.png` | `390×844` | `429,059` | Post-recovery mobile `390×844` Roxy Lightbox zero-regression check (`hiddenProp=true`, `0` broken images, `0` false redactions) |

### 4.2 Zero-Tamper `oai_settings`, Shutdown, Frozen Red-Line & 5 Source Galleries Proof

- **`oai_settings` Zero-Tamper (`8/8` Logged Checkpoints + Dual `verifier` Live Disk Audits)**:
  - Round 1 (`4/4`) + Round 2 (`4/4`: `preStart`, `afterImport`, `midTest`, `postShutdown`) + live disk verification ALL strictly === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`MATCH=true`, deep-sorted canonical `C9933E50...` identical), preserving all 7 untouched user settings (`gemini-4-argon-low`, `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single`, `stream_openai=true`, `function_calling=true`, `65535`, `top_p=1`, `top_k=0`).
  - `OpenAI Settings/` (`3` presets): `TOUCHED_AFTER_BACKUP = 0` (latest mtime `2026-12-08T07:46:10.657Z`); clean shutdown confirmed (`LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`, `runningBackgroundTasks = 0`).
- **Frozen Boundary (`0` Lines Changed Relative to `c119770`)**:
  - `src/scripts/00_mvu_loader.js`, `src/regex/` (`12` entries), `src/registry/media-urls.mjs` (`1,290` media URLs), `src/registry/worlds/*.mjs`, `393/394` worldbook entries (`0000`/`0001`/`0002`/`0003`/`0005–0012`, Silver Palace `0200–0264`, all 4-world narrative/character/economy entries; only `0004` version `+1/-1`), `xenoblade-world/`, and blueprint PNG (`17,407,133 B`, `56B83A8B...`) strictly **`0`** unauthorized edits.
  - All `23` modified/added workspace files verified `CRLF = 0`, `BOM = 0`, `diffPrivHits = 0`, `untrackedPrivHits = 0`.
- **5 Read-Only Source Image Directories Millisecond-Exact Unchanged (`SRC5_ALL_EXACT = true`)**:
  - `Anima_Final_HD` (`264`, `1,644,571,307 B`, `1798064371822`) · `Anima_Final_HD_HandFixed` (`6`, `36,971,835 B`, `1798226525533`) · `Anima_Variants_HD` (`219`, `1,239,490,131 B`, `1798220750696`) · `Anima_Wardrobe_HD` (`753`, `4,562,974,943 B`, `1798227155303`) · `_HandFix_Backup` (`22`, `121,376,724 B`, `1798205611940`).

---

## 5. Residual Non-Blocking Micro-P2 Memos & Explicit Untested Boundaries

### 5.1 Residual Non-Blocking Micro-P2 / C-Class Notes (Queued for Future Iterations)

1. **`[A-P2-1]` Mobile `390px` Maskless Lightbox Prev/Next Pair Wrap**: With `[面具: 摘]` removed on `390×844` (`v040-07`, `r2-02`), `[‹ 上一张]` sits at row 2 end while `[下一张 ›]` wraps to row 3 start; wrapping the pair in an `inline-flex; white-space: nowrap` container will keep them paired.
2. **`[A-P2-2]` Cloud Sync Card Result Line Contrast**: In `r2-01`, `cloudResultEl` shares the same muted gray `ks-hint-text` class as `cloudSummaryEl`; giving the result status line a subtle accent tint will improve visual hierarchy.
3. **`[C-01]` Hydrator Protagonist Cross-World Safety**: Moving `protagonists` variant restoration in `src/scripts/shared/registry-hydrator.js` to a second pass after all worlds populate `characters` will eliminate ordering assumptions if cross-world protagonist references are ever introduced.
4. **`[C-02]` First-Boot Synchronous Hydration Baseline**: Initial decompression + `deepFreeze` of the `566 KB` compact registry took `13.72 ms` on desktop (`1.85s` full cold boot with network); keep monitoring on low-end mobile devices without reducing metadata or skipping immutability.

### 5.2 Explicit Untested Boundaries

1. **`0-LLM` Structural Release Inheritance**: Stage `v0.4.0` alters zero worldbook narrative/rule bodies (`393/394` untouched) and zero regex logic; live LLM streaming, prompt hygiene, and MVU variable-settlement evidence is inherited from `v0.3.8` (`docs/qa-report-v0.3.8.md`), while full 6-track interactive UX coverage (Boss Key, multi-variant popover, wallet/gacha subpages, child-safety scopes) is inherited from `v0.3.9` (`docs/qa-report-v0.3.9.md`).
2. **Phase 1 Local Worldbooks -> Phase 2 (`v0.4.1`) Cloud Worldbook Roadmap**: In `v0.4.0` (Plan A Phase 1), all `394` worldbook entries remain embedded locally inside the character card so native SillyTavern keyword/selective activation works identically offline and online; per-world cloud worldbook packaging and dynamic mounting are deferred to Phase 2 (`v0.4.1`).
3. **Human `driver-accepted` Gate Pending**: Automated live tests ran exclusively inside isolated `st-test-env` (`port 8123`); `driver-accepted` remains intentionally unset pending manual verification by the author in their primary SillyTavern environment.
