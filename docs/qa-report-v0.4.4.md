# KinderSurprise v0.4.4 P0 Legacy Worldbook Auto-Heal, 4-World Freedom Manifesto & Mushoku 7-Chapter Overhaul QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.4.4` Acceptance Report**: This report records the complete **Round 1 -> Round 2** offline-gate, multi-CDN live-probe, live no-reimport `v0.4.3 -> v0.4.4` dual hot-update, P0 legacy-stamp auto-healing, and pristine-config `st-test-env` (`port 8123`, `0-LLM`) 6-bee adversarial live acceptance of **`KinderSurprise v0.4.4`** (**Task 0: P0 `legacy` Fake-Stamp Lockout Root Fix + Seamless Auto-Catchup & 3-Way MVU Outfit Hot-Migration**, **Task 1: 4-World Freedom Manifesto [Unpinned Player Origin × 3-Track Canon Marginalization]**, **Task 2: *Mushoku Tensei* Full 7-Chapter Living-Stage Overhaul, Rudeus LN/Web Unvarnished Baseline, Ch4 Direct Heroine Routes & `无职前情洁净` Toggle**, **Task 3: *Silver Palace* / *Endfield* / *Eminence* Freedom Alignment**, and **Task 4: `v0.4.3` Cloud-Loader Edge Hardening & `缪`/`努` Anti-Spoiler Scrub**).
> - **Sub-1MB Cloud Card Preserved**: `dist/KinderSurprise-v0.4.4.png` stays below 1 MB at **`952,072 B`** (**`0.908 MiB` < `1,000,000 B`**, `-95.13%` vs. `v0.3.10`) with `293,189 B` JSON, `17` embedded core worldbook entries, and `4` embedded cloud loaders totaling **`43,858 B` (`< 44,000 B`)**; Offline Backup Card (`16,443,768 B` / `15.68 MiB` PNG, full `394` entries) remains available in parallel.
> - **Unanimous Round 2 Clearance**: All **6/6** independent adversarial auditors granted **`SIGN-OFF`** (average **`9.67 / 10.00`**, lifting all 3 Round 1 VETOs — `audit-opening` `8.56 -> 9.62`, `audit-worldbook-ai` `9.20 -> 9.76`, `audit-scripts-stability` `9.16 -> 9.87`, **`0` P0 / `0` P1** remaining), backed by independent `@verifier` R1/R2 **`100% PASS`** and **`11/11` suites / `170/170` tests PASS**.
> - **Frozen Red-Line & Zero-Tamper Preservation**: Relative to `v0.4.3` (`f061515`), `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, and `docs/qa-report-v0.2.1.md` had strictly **`0` lines** changed; `oai_settings` remained bit-for-bit identical across all logged R1 + R2 checkpoints and live disk audits (`AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`, `TOUCHED_AFTER_BACKUP=0`); all read-only work libraries and **5 baseline source asset directories** remained millisecond-identical.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`** and untouched.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Final `< 1 MB` Dual-Mode Artifacts, 14 Cloud Assets & `102/102` Multi-CDN Verification

### 1.1 Final Round 2 Dual-Mode Artifacts & `dist/cloud/` (`17` Files, `14` Hashed Assets = `5,835,394 B`)

| Artifact / Cloud Asset | Entries | Bytes | Deterministic SHA-256 | Notes |
|---|---:|---:|---|---|
| `dist/KinderSurprise-v0.4.4.png` | `17` | **`952,072`** | `21DE1F5463F6972D47E28625B0202CA0178203331A3065626E9CA6A14842B3B4` | Cloud Light Card PNG (**`0.908 MiB < 1,000,000 B`**, `5` chunks `600×800`, `crcErrors=0`, `charaEq=true`, `ccv3Eq=true`; 4 loaders **`43,858 B < 44,000 B`** [`10,969/10,969/10,957/10,963`] + MVU `91 B`) |
| `dist/KinderSurprise-v0.4.4.json` | `17` | `293,189` | `DA042CEF716D216D450B0284271CE8927BF9F5488A28C7414230E2C053E2E446` | Cloud Light Card JSON (`16` core + `uid=16` disabled 0-Token stamp, `12` regex, `5` scripts) |
| `dist/KinderSurprise-v0.4.4-offline.png` | `394` | `16,443,768` | `22155641C48EE777FBA1F653F29027C73C49BCC30EA6EBDF546D958438827AC8` | Offline Backup Card PNG (`15.68 MiB`, `5` chunks, `crcErrors=0`) |
| `dist/KinderSurprise-v0.4.4-offline.json` | `394` | `6,102,574` | `A35D2C73CA95231AD15BF05FDFB694F92548CB7000E0277CC75FA2C1E733BF02` | Offline Backup Card JSON (full `394` entries) |
| `dist/cloud/v1/manifest.json` | — | `10,187` | `C07CCAE97B2346AAED6E89C66A824A48A69CE9A35D4FC7DA06CB05757BD0BE3C` | `v0.4.4+760ecdfb338c`, `origin/cloud-dist` @ `e497ecd1b045497124429de7bfc2ea7a0456681b` |
| `scripts/ks-opening.d9e9ec3b.js` | — | `725,635` | `d9e9ec3b5d550d69365e45375f9921d0370f61404c0ce2fe195aa7333d825542` | R2 `lockOpening` real `getStatus()` catchup + `mtCleanPrequel` UI & reset guards |
| `scripts/ks-console.32e1394b.js` | — | `1,115,242` | `32e1394bef2b10fb587526a9788ef386dc4da6c9e138d05a912b08e6595d8243` | 3-way MVU outfit migration (`upgradeId` dedup) + `.ks-wb-pending-dot` + Paul Ch6 exemption |
| `scripts/ks-zod.8d40e034.js` | — | `43,875` | `8d40e03439a4d693db703c8c5db5034bd6d9bc3c71a5a2ada1fe8d7f0d74e977` | `无职前情洁净: false` prefault + `v0.4.4` schema |
| `scripts/ks-phone.a94170fa.js` | — | `740,494` | `a94170faca12ad0fd0dfc1df3ca65f664603b8b048c915554a2efd5608a3e26f` | `ks:worldbook-shards-changed` live rerender + Paul Ch6 `deadFromChapter` exemption |
| `registry/core.7f51caee.json` | — | `7,035` | `7f51caee02bdb235f135a2577b991cefcb581c21d40eef1054fa3ef49a0145c9` | Core registry shard (`v0.4.4`) |
| `registry/worlds/silver-palace.ebbd352c.json` | — | `138,484` | `ebbd352c6eae3716eb6c3efe51037914c62393ae279229f065251ccf5115e44f` | Silver Palace registry shard |
| `registry/worlds/eminence-in-shadow.e985143a.json` | — | `164,877` | `e985143aaa3b9a2ea3adacac5b054a5d61d917ee53d25f63c606ee982a26d363` | `缪`/`努` anti-spoiler scrubbed registry shard |
| `registry/worlds/arknights-endfield.cc3aae56.json` | — | `213,566` | `cc3aae5649f533edd29103ab3de60d9cf3b8e63f964ef5ddcac13be952a172bc` | Arknights: Endfield registry shard |
| `registry/worlds/mushoku-tensei.d0f62be1.json` | — | `164,726` | `d0f62be18a49ef32f751bd84833b970c58406b35942a9bdb7e58c26dfbaf4130` | Mushoku Tensei registry shard |
| `worldbooks/core.5de75f8a.json` | `16` | `118,694` | `5de75f8a865d8ddc42483adfb31a4c67c30d50187f26052b89101ccb9d05bd14` | `0003` (w/ R2 Ch>=4 guard) + `0012` 3-track manifesto + `0004` (`v0.4.4`) |
| `worldbooks/worlds/silver-palace.b9fc36e3.json` | `65` | `399,827` | `b9fc36e3d7cdf07ddaea704f384acff90f3d68c296b884085943cbfcf7296867` | Silver Palace `0201`/`0202`/`0216` freedom alignment |
| `worldbooks/worlds/eminence-in-shadow.7adf8e16.json` | `91` | `564,710` | `7adf8e16270ba4b0c49f8281e7157abe42a1d7b0d15c97c6bec7276483f71c62` | Eminence `0319` freedom + `0348`/`0349`/`0386`/`0387` scrub |
| `worldbooks/worlds/arknights-endfield.fb355756.json` | `114` | `751,669` | `fb355756ac67f7a06b21ab11828b4aa522a0bbd84edb772e8143636d8398860e` | Endfield `0422` freedom alignment |
| `worldbooks/worlds/mushoku-tensei.514a8da8.json` | `108` | `686,560` | `514a8da8f554298156504b7f97fa6df8fc58eea2706a26d3744135f20133a63e` | Mushoku 7-chapter overhaul + Rudeus + R2 `0547`/`0549` paired brief fix |

### 1.2 Multi-CDN `102/102` Live Probe & Full Offline Gates (`#1307`, `#1312`)

| Origin / Endpoint | `@e497ecd1` Full (`manifest + 14`) | `@cloud-dist` Immutable Assets | `@cloud-dist` `v1/manifest.json` | Result |
|---|---|---|---|---|
| `https://ks.ghuaoi.cc.cd` *(Cloudflare Pages `_worker.js` v2)* | — *(direct primary)* | **`14/14`** HTTP `200` + SHA-256 | HTTP `200` `c07ccae9` (`v0.4.4`, `max-age=60, must-revalidate`, `ACAO:*`) | **`15/15 PASS`** |
| `cdn.jsdelivr.net` | **`15/15`** HTTP `200` + SHA-256 | **`14/14`** HTTP `200` + SHA-256 | HTTP `200` `21003e5c` *(expected `s-maxage=43200` branch TTL)* | **PASS** |
| `fastly.jsdelivr.net` | **`15/15`** HTTP `200` + SHA-256 | **`14/14`** HTTP `200` + SHA-256 | HTTP `200` `95696bf4` *(expected `s-maxage=43200` branch TTL)* | **PASS** |
| `gcore.jsdelivr.net` | **`15/15`** HTTP `200` + SHA-256 | **`14/14`** HTTP `200` + SHA-256 | HTTP `200` `21003e5c` *(expected `s-maxage=43200` branch TTL)* | **PASS** |

- **Totals**: `ks.ghuaoi.cc.cd 15/15` + `jsDelivr @e497ecd1 45/45` + `jsDelivr @cloud-dist immutable 42/42` = **`102/102 PASS`** (`0` `91qubaobao.com` in cloud loaders/distribution).
- **Offline Gates (`Exit 0`)**:
  - `node tools/sync-worldbook-manifest.mjs --check`: **PASS** (`394` entries / `9` fragments, `0` drift).
  - `node tools/apply-outfit-calibration.mjs --check`: **PASS** (`107` female characters / `15` multi-form `31` forms 3-end **`0` drift**).
  - `node tools/validate.mjs`: **`8/8 PASS, High=0`** (Gate E `17` EJS PASS; Gate F `0.19–0.21ms`; Gate G `275/149` profiles `directorParen=0 / typo=0 / unbalancedParen=0 / timeline=275 / ReDoS 1.4–1.8ms`; Gate H `1,290` media `0` orphans).
  - `node tools/verify-roundtrip.mjs` & `node tools/publish-cloud.mjs --dry-run`: **PASS** (dual-mode 3-way byte-exact + deterministic 2× build SHA-256 locked).
  - `node tools/run-tests.mjs`: **`11/11` Suites, `170/170` PASS** (`0` fail, `0` skip, `152.9s`), incl. new Suite 11 `tools/tests/test-v044-freedom-and-legacy-wb.mjs` (`7/7` PASS, covering real `01_ks_opening.js` `lockOpening` × `initCloudWorldbookMounter` integration, `0547`/`0549` parity, and `0003` low-chapter guard).

---

## 2. Five Core Tasks (Task 0 ~ Task 4) Architectural Proof

1. **Task 0 (P0) — Root-Cause Fix for `legacy` Fake-Stamp Lockout, Seamless Auto-Catchup & 3-Way MVU Outfit Hot-Migration**:
   - Eliminated `quietStamp` and unverified `|| latestSha` stamping (`quietStamp = 0`); legacy/unverified mounts strictly keep `sha256: ""` / `shortHash: "legacy"` / `unverifiedLegacy: true`, automatically self-healing on startup, SWR, cross-world deploy, and `lockOpening` without card re-import (`v044-01`: Munin upgraded in-place to 3D charcoal shorts + semi-sheer black pantyhose + tactical leg-ring/holster while preserving Ashley's story gown and custom `uid: 999001`).
   - Protected manually edited official entries (`dirty-conflict`) from silent overwrite: lights up a non-intrusive amber `.ks-wb-pending-dot` on topbar `世界书 ●` (`v044-02`) and displays the streamlined amber conflict banner in Worldbook Console (`v044-03`, dot clears immediately after one-click sync).
   - Added 3-way old-save MVU outfit migration (`reconcileMvuOutfitsAfterWorldbookUpgrade` with unique `upgradeId` dedup and cross-session retired legacy signatures incl. `缪`/`努`), updating outdated canon attire while leaving story clothes and `衣着覆写` 100% untouched (`mvuWriteCalls = 1`).
2. **Task 1 — Core Worldbook 4-World Freedom Manifesto (`0003`, `0012`, `0004`)**:
   - Injected absolute priority for custom player origins (e.g., `现代穿越者（异界黑户旅人）`, verified live in `v044-07`/`08`/`09` with zero forced academy enrollment) and 3-track canon protagonist marginalization into `0003` and `0012`.
   - Verified zero idle EJS overhead: `无职前情洁净` injects strictly **`0` chars** for Silver Palace, Endfield, and Eminence (even if forced `true`), rejects string `'true'`, blocks dirty MT Ch1–3 saves (`R2` guard `ch >= 4 || freeMode`), and injects exact `+141` chars only when MT Ch4+ / Free Mode `=== true`.
3. **Task 2 — *Mushoku Tensei* Full 7-Chapter Living-Stage Overhaul & `无职前情洁净` Toggle**:
   - Rebuilt `0500`–`0506` into a 7-chapter living stage with 5 cross-chapter flags (including Flag 3 Paul survival honored across Worldbook, Console gift list, and Phone Contacts `deadFromChapter: 6` exemption), restored Rudeus's unvarnished LN + Web dual-canon baseline (`0540`/`0541`), unlocked 3 rigid constraints in `0529`, opened Ch4 direct routes to all heroines (including Sword Sanctum Eris route B), and aligned paired brief cards `0547` & `0549` (`0` protected `外貌`/`服装`/`战力等级` edits across all `15` MT character files).
   - Added the conditional `原著前情洁净（无职·艾莉丝）` opening-lobby toggle styled in Mushoku warm-gold (`v044-04`), single-line clean at `360×800` (`v044-06`, `estLines = 1`), and auto-cleared across chapter/world/canon switches (`Ch4 -> Ch3 -> Ch4` non-resurrection verified).
4. **Task 3 — *Silver Palace*, *Endfield* & *Eminence* Freedom Alignment**:
   - Wired 3-track freedom and unpinned origin into `0201` (preserving all 14 `v0.3.8` errata and `0` locked-act spoilers), fixed two logic details & opened 10-heroine path `SP-C03-E05` in `0202`, and mounted freedom rules in `0216`, `0422`, and `0319`.
5. **Task 4 — `v0.4.3` Residual P2 Closures (`cloud-loader` Hardening & `缪`/`努` Anti-Spoiler Scrub)**:
   - Closed all 3 `#1242` loader edge items: rejected empty/missing manifest `version` (`10/10` malformed manifests blocked), fell back to cached IDB manifest on stale `getManifest(true)`, and enforced monotonic `S.v` updates while keeping all 4 loaders at **`43,858 B < 44,000 B`** (`0` listener/timer/observer leaks across 3× full reloads).
   - Scrubbed `表世界校医态` (`0386`/`0387` `缪`) and `潜伏校园`/`潜伏专用` (`0348`/`0349` `努`) atomically 3-way via `CALIBRATION_ANTI_SPOILER_OVERRIDES` (`14/14` zero drift, verified live in `v044-10` & `v044-11`).

---

## 3. 6-Bee Adversarial Audit R1 -> R2 Matrix (`9.67 / 10.00`) & Remediation Closure Log

### 3.1 6-Bee Score & Sign-Off Matrix (Unanimous `6/6 SIGN-OFF` + `@verifier` R1/R2 `100% PASS`)

| Auditor Seat | Isolation | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---:|---:|---|
| **1. `audit-opening`** *(`lockOpening`, `mtCleanPrequel` & 3-Viewport Lobby)* | Read-Only + Visual | `8.56 / 10.00` *(VETO: `OPEN-P1-1`, `P2-1/2`)* | **`9.62 / 10.00`** (`+1.06`, `9.6/9.7/9.6/9.7/9.5`) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **2. `audit-status-bar`** *(Pending Dot, Banners, 360px & Dual CSS)* | Visual + CSS Audit | **`9.62 / 10.00`** *(SIGN-OFF; `A-P2-2` closed R2)* | **Held (`9.62`)** | `0` / `0` | **`SIGN-OFF`** |
| **3. `audit-newcomer-e2e`** *(11-Shot Blind Newcomer Journey)* | Zero-Source Blind | **`9.45 / 10.00`** *(SIGN-OFF; `v044-03/06` polished R2)* | **Held (`9.45`)** | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(394 WB, Freedom Manifesto & Paired Briefs)* | White-Box + EJS | `9.20 / 10.00` *(VETO: `W-P1-1`, `W-P2-1/2`)* | **`9.76 / 10.00`** (`+0.56`, `9.85/9.65/9.75/9.65/9.90`) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **5. `audit-scripts-stability`** *(P0 Heal, Migration, Loader & 3× Leaks)* | White-Box + Probes | `9.16 / 10.00` *(VETO: `S-P1-1`, `S-P2-1~3`)* | **`9.87 / 10.00`** (`+0.71`, `5/5` R2 probes, `28/28` tests) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-phone-economy`** *(Phone Sync, Cross-World & Economy)* | White-Box + Probes | **`9.69 / 10.00`** *(SIGN-OFF; `PHN-P2-1/2` closed R2)* | **Held (`9.69`)** | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(Offline Gates, `102/102` CDN & Disk)* | Read-Only Disk/Net | **PASS** (`105/105` CDN, `11/11` PNG, `169/169`) | **PASS** (`102/102` CDN, `170/170`, `< 1 MB` / `< 44 KB`) | `0` / `0` | **`2/2 100% PASS`** |
| **6-Bee Unanimous Mean** | — | — | **`9.67 / 10.00`** | **`0` / `0`** | **`6/6 UNANIMOUS SIGN-OFF`** |

### 3.2 Complete Round 1 -> Round 2 Remediation Closure Log (`2 P1` + `10 P2` Closed)

| ID | Orig Sev | Round 1 Finding | Round 2 Fix, Live Proof & Shift-Left Guard | Status |
|---|---|---|---|---|
| **`OPEN-P1-1 / S-P1-1`** (`#1286`/`#1288`) | **P1 (VETO)** | `01_ks_opening.js` `lockOpening()` read 5 mismatched status keys (`hasPendingUpdates`, `outdatedWorlds`, `worlds`, etc.), making outdated-shard catchup dead code. | Aligned `01_ks_opening.js` (`L5590–5614`) to real `getStatus()` (`hasPendingUpdate`, `pendingModules`, `mountedWorlds`, skipping `pendingReason === 'dirty-conflict'`). Verified live on `8123` (`#1315`: MT Ch4 lock auto-healed stale SP `legacy` stamp, `uid=220` updated, `uid=999001` intact) + real cross-module **Suite 11 Scenario 7**. | **CLOSED (R2)** |
| **`W-P1-1`** (`#1287`) | **P1 (VETO)** | Paired MT brief cards `0547` (Eris) & `0549` (Paul) retained legacy hard-locks (`主线严禁提前出场` / unconditional Ch6 death) overriding `0503`/`0529` when off-stage. | Synced `0547` L42 (open to Sword Sanctum route/letters) & `0549` L30 (honors Flag 3 Paul survival) with `0` edits to `外貌`/`服装` + added permanent **Suite 11** regression assertions (`L800–811`). | **CLOSED (R2)** |
| **`OPEN-P2-1 / OPEN-P2-2`** | P2 (×2) | `mtCleanPrequel` could persist across `Ch4 -> Ch3 -> Ch4`; box clashed with MT warm-gold theme & wrapped `丝）` at `360px`. | Reset across all 4 state paths (`afterReturnChecked = false`), themed border to `var(--ks-theme)` (`rgb(217,119,6)` `v044-04`), and achieved 1-line `360px` title (`estLines = 1`, `v044-06`). | **CLOSED (R2)** |
| **`W-P2-1 / W-P2-2 / PHN-P2-2`** | P2 (×3) | `0003` lacked low-chapter guard for dirty Ch1–3 saves; Paul Flag 3 survival blocked by `deadFromChapter: 6` in Console gift list & Phone Contacts. | Added `ch >= 4 \|\| freeMode` guard in `0003` (0-char output on dirty Ch1–3 + Suite 11 fixture); exempted surviving Paul in `02_ks_console.js` & `04_ks_phone.js` (`paulCh6Available = true`). | **CLOSED (R2)** |
| **`S-P2-1 / S-P2-2 / S-P2-3`** | P2 (×3) | Missing `upgradeId` caused redundant 30ms re-parse; cross-session migration lacked `缪`/`努` retired signatures; `S.v` non-monotonic on mixed cache. | Emitted unique `upgradeId` (`deduped: true`); added `缪`/`努` retired signatures (`muCustomPreserved: true`); enforced monotonic `S.v` (`43,858 B < 44,000 B`). | **CLOSED (R2)** |
| **`A-P2-2 / PHN-P2-1`** | P2 (×2) | `v044-03` conflict banner wrapped 3 trailing chars; `04_ks_phone.js` didn't listen to `ks:worldbook-shards-changed`. | Tightened conflict banner copy (`v044-03` R2 re-shot, `dotCleared = true`); added `ks:worldbook-shards-changed` listener in `04_ks_phone.js` with `0` leaks on 3× reload (`R2-Probe 5`). | **CLOSED (R2)** |

---

## 4. 11-Screenshot Basename Index, Zero-Tamper `oai_settings` & Frozen Boundaries

### 4.1 Exact IHDR Live Screenshot Inventory (`11/11` PNGs, Basenames Only)

| Screenshot Basename | Viewport (IHDR) | Bytes | Verified Live Scenario (`0` Errors / `0` Broken Imgs / `0` Overflow) |
|---|---:|---:|---|
| `v044-01-d1440-p0-legacy-heal-munin.png` | `1440×900` | `480,599` | P0 `legacy` stamp silent auto-heal: Munin refreshed in-place to 3D shorts + black pantyhose, `0px` sticky rail, `uid: 999001` & story gown intact |
| `v044-02-d1440-conflict-pending-dot.png` | `1440×900` | `455,801` | Manually edited official entry protected (`dirty-conflict`): topbar `世界书 ●` lights amber `.ks-wb-pending-dot` without layout wrap |
| `v044-03-d1440-wb-console-sync-banner.png` | `1440×900` | `170,769` | *(R2 re-shot)* Streamlined amber conflict banner in Worldbook Console (`自建词条完整保留`) + one-click sync clearing pending dot |
| `v044-04-d1440-mt-ch4-clean-prequel-lobby.png` | `1440×900` | `139,402` | *(R2 re-shot)* MT Ch4 lobby `无职前情洁净` toggle in warm-gold theme (`rgb(217,119,6)`), clean 48-char plain-Chinese copy |
| `v044-05-m390-mt-ch4-clean-prequel-lobby.png` | `390×844` | `94,336` | Mobile `390×844` MT Ch4 lobby `无职前情洁净` toggle, ample tap target, zero horizontal overflow |
| `v044-06-m360-mt-ch4-clean-prequel-lobby.png` | `360×800` | `82,788` | *(R2 re-shot)* Narrow `360×800` MT Ch4 lobby: `[✓] 原著前情洁净（无职·艾莉丝）` fits single line (`estLines = 1`, `0` orphan wrap) |
| `v044-07-d1440-mt-ch4-locked-summary-status.png` | `1440×900` | `230,190` | Locked MT Ch4 summary echoing `原著前情洁净` & preserving custom `林远` (`现代穿越者（异界黑户旅人）`), zero forced academy origin |
| `v044-08-m390-mt-ch4-locked-status.png` | `390×844` | `184,533` | Mobile `390×844` locked MT Ch4 custom traveler status bar, Boss Key slot #2, bottom 4 tabs uncovered |
| `v044-09-m360-mt-ch4-locked-status.png` | `360×800` | `146,483` | Narrow `360×800` locked MT Ch4 status bar: bottom 4 tabs 100% uncovered above ST 4-row quick-reply bar |
| `v044-10-d1440-hotupdate-eis-mu-clean.png` | `1440×900` | `443,132` | Live no-reimport hot-update: EIS `缪` pure school-doctor attire (`0` `表世界校医态` leak, 1:1 portrait match) |
| `v044-11-d1440-hotupdate-eis-nu-disguise-clean.png` | `1440×900` | `448,847` | Live no-reimport hot-update: EIS `努` Nicolette public boutique copy (`0` `潜伏` / Shadow Garden spoiler) |

### 4.2 Zero-Tamper `oai_settings`, Shutdown & Frozen/Read-Only Boundaries

- **`oai_settings` Zero-Tamper (`4/4` R1 + `3/3` R2 Checkpoints + Live Disk Audit)**:
  - All logged checkpoints (`preStart`..`postShutdown` + `r2PreStart / r2PostScenarios / r2PostShutdown`) and live `settings.json` strictly === `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`MATCH=true`, deep canonical `C9933E50...` exact); `OpenAI Settings/` (`3` presets) `TOUCHED_AFTER_BACKUP = 0`; `XenobladeWorld.png` (`17,301,027 B`) intact; clean shutdown verified (`LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`, `runningTasks = 0`).
- **Frozen & Read-Only Boundaries (`0` Unauthorized Edits)**:
  - Relative to `f061515`: `src/scripts/00_mvu_loader.js`, `src/regex/`, `src/registry/media-urls.mjs`, and `docs/qa-report-v0.2.1.md` strictly **`0` lines** changed; `xenoblade-world/` dirty `0`; blueprint PNG (`17,407,133 B`, `56B83A8B...`) untouched; 4 read-only work libraries & calibration source (`215,753 B`, `8a248542`) `0` touches during `v0.4.4`; 5 baseline ComfyUI asset dirs (`264 / 6 / 219 / 753 / 22`) millisecond-identical.
  - Workspace hygiene (`56` modified/added files): `distTracked = 0`, `binaryFiles = 0`, `CRLF = 0`, `BOM = 0`, `secretHits = 0`, `localPathHits = 0`.

---

## 5. Residual Non-Blocking P2 Notes & Honest Unverified Boundaries

### 5.1 Residual Non-Blocking P2 Backlog (`v0.4.5+`)

1. **Nu (`妮可莱塔`) Public Disguise Portrait Pairing (`#1283`/`#1284`/`#1289`)**: In `v044-11`, Nicolette's left-side copy cleanly describes her Mitsugoshi boutique uniform + round glasses, while the default portrait slot still displays her Shadow Garden combat suit; pairing a dedicated public-disguise portrait in `v0.4.5` HD art rollout will close the visual contrast.
2. **`status-bar-shell.html` 4-Line Static CSS Mirror (`#1284` `A-P2-1`)**: Mirror the 4 lines of `.ks-status-wb-btn[data-ks-pending-update="1"]` / `.ks-wb-pending-dot` (`.custom-ks-*`) from `02_ks_console.js` `#ks-console-style` into `src/ui/templates/status-bar-shell.html` to keep static and dynamic CSS 100% mirrored (zero runtime issue today since the dot is dynamically injected).
3. **`0349` Two-Phrase Anti-Spoiler Softening (`#1287` `W-P2-3`)**: Soften `前侯爵千金` and `袖口暗藏通讯便条` in `0349` / `CALIBRATION_ANTI_SPOILER_OVERRIDES` to match `0349`'s own public-surface note; also check the legacy Silver Palace place-name wording (`数探事务所` vs. `侦探事务所`) in a future pass.

### 5.2 Honest Unverified Boundaries

1. **`0-LLM` Structural & Worldbook Overhaul Release**: Stage `v0.4.4` ran `0-LLM` live SillyTavern verification (focusing on P0 legacy-stamp auto-heal, conflict dot/banner, 3-way MVU outfit migration, `无职前情洁净` UI/EJS, custom traveler lock, and live no-reimport hot-update); live LLM roleplay quality and MVU variable-settlement streaming proof is inherited from `v0.3.8` (`docs/qa-report-v0.3.8.md`), and full 6-track interactive UX coverage is inherited from `v0.3.9` (`docs/qa-report-v0.3.9.md`).
2. **Human `driver-accepted` Gate Pending**: Automated live verification ran exclusively inside isolated `st-test-env` (`port 8123`); `driver-accepted` remains intentionally unset pending manual sign-off by the author in their primary SillyTavern environment.
