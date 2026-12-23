# KinderSurprise v0.3.5 Pristine-Config 6-Track Adversarial Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage `v0.3.5` Acceptance Report**: This report records the complete **Wave 4 -> Round 2** pristine-config live acceptance of **`KinderSurprise v0.3.5`** (**Option 2 Complete Desire-Protection-Lock Removal** with silent legacy-save compatibility & full `0 ~ 100` desire micro-editing, **12/12 User-Approved Worldbook & Regex Upgrades (`B1-01`–`B1-12`)** delivering **`-34.9%`** net per-turn core prompt compression and live natural-era preservation, plus **Product Upgrades `B2-02` / `B2-08` / `B2-10`**) under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across **11/11** logged runtime checkpoints and dual independent disk audits).
> - **Hard Red-Line Preservation**: Relative to `v0.3.4` (`c1cca38`), `src/scripts/00_mvu_loader.js` has strictly **`0` lines / `0` bytes** changed, and **`B1-13`** (80 legacy `T0~T6` combat tier entries across `src/registry/` & `src/worldbook/worlds/`) has strictly **`0` lines** changed (intentionally preserved for the upcoming D&D combat overhaul).
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.
> - **Driver Acceptance Boundary**: Automated live testing ran exclusively inside isolated `st-test-env` (`port 8123`); final human acceptance on the author's primary SillyTavern instance has not yet been confirmed by the author, so automation does **not** set `driver-accepted`.

---

## 1. Release, Red-Line Preservation, Prompt Diet & Zero-Tamper Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.3.5` (Option 2 Zero Protection Lock, `B1-01`–`B1-12` Worldbook & Regex Governance, `B2-02/08/10` UX Upgrades — Round 2 Final Build; upgraded from `v0.3.4` `c1cca38`) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.3.5.png` (`14,479,136` bytes, 5 valid chunks, `allCrcOk=true`, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`34724941F24BA103E6257D4F45B11522DC9E51F18DAD39C4E5BAC86E8246A8D6` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.3.5.json` (`5,365,839` bytes, deterministic dual-build verified)<br>`596DEF1D8DD826BD185ADC48FC6C48B20D11C7783580683A008488C03B46440D` |
| **Card Composition & Wiring** | `4` Official Worlds (`silver-palace`, `eminence-in-shadow`, `arknights-endfield`, `mushoku-tensei`) · **`320`** WB (4-world anti-spoiler rules promoted to `constant: true`) · `12` Regexes · `5` Helper Scripts (`isMvuEventsBound=true`, all 4 APIs `v0.3.5`, `MVU_EXACT=true`, `status-bar-shell.html` SSOT exact, `0` unresolved placeholders) |
| **Single-Registry & Helper Dedup** | `KS_REGISTRY` strictly **1** copy inside `01_ks_opening.js` (`1,352,975` bytes; `0` copies in the other 4 scripts, **net savings `4,058,925` bytes / `3.87 MiB`**); `economy-helper.js` cleanly inlined into `01_ks_opening.js`, `02_ks_console.js`, and `04_ks_phone.js` |
| **Core Prompt Compression (`B1-12`)** | 13 always-on core WB source chars: **`87,068 -> 75,730`** (`-11,338` chars, `-13.0%`); equivalent EJS net rendered chars per turn (incl. `0001` YAML): **`19,979 -> 13,004` chars/turn** (saving **`6,975` chars / `-34.9%`**; pure rules `18,350 -> 11,385` / **`-38.0%`**), locked under a permanent `< 15,000`-char regression budget |
| **Option 2 Physical Zero-Lock Proof** | Recursive scan across all `src/` (320 WB, 4 registries, `01`–`04` scripts, 12 regexes, `src/ui/**`) for `protectedDesire*`, `保护锁`, `受保护锁`, `特殊角色情欲保护`, `情欲保护`, `ks-protection-switch`, `_isDesireLocked` = strictly **`0` hits** |
| **Untouched Red-Line Proof** | `git diff c1cca38 -- src/scripts/00_mvu_loader.js` = **`0` lines / `0` bytes**; `B1-13` (`tier:`/`战力等级`/`当前战斗力`/`T0~T7` in `src/registry/` & `src/worldbook/worlds/`) = **`0` lines**; `xenoblade-world/`, read-only work libraries & blueprint PNG (`56B83A8B...`) untouched; all `237` modified files pure LF (`CRLF=0`, `BOM=0`) |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift, `320` entries); `validate.mjs` **8/8** PASS (`High=0`, ReDoS max `0.27ms < 50ms`); `verify-roundtrip.mjs` **PASS**; `run-tests.mjs` **6/6** suites / **`106/106`** tests PASS (`character-parser` `9/9`, `opening-and-zod` `27/27`, `console-ui` `30/30`, `phone-apps` `21/21`, `economy` `7/7`, `regex-and-security` `12/12`; `+9` tests vs `v0.3.4`, `0` fail, `0` skip) |
| **Test Runtime & Shutdown** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down after Wave 3 & Round 2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **Final Release Verdict** | **`UNANIMOUS 6/6 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)` + `2/2` `@verifier` `100% PASS`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage `v0.3.5` live rounds (**`11/11`** logged runtime checkpoints: **`8/8`** in Wave 3 [`preStart`, `afterImport`, `part1End`, `before_SP_Turn1`, `after_SP_Turn1`, `before_SP_Turn2`, `after_SP_Turn2`, `postShutdown`] + **`3/3`** in Round 2 [`preStart`, `midTest`, `postShutdown`]) plus **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to the untouched pre-test user snapshot:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (canonical deep-key-sorted SHA-256 `C9933E50413FD1C7607727184EA7B26ABD637401A8CB48B5A2878EE41FE45EBA` also 100% identical)
- **All Runtime Checkpoints (`11/11` across Wave 3 & R2)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatched = true`)
- **Independent `verifier` Disk Audits (Wave 4 & Round 2)**: `deepEqual = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization, Blind Isolation & Screenshot Integrity**: `verifier` confirmed `0` secret/token/private-host leaks across all Wave 3 & R2 evidence bundles/transcripts, `0` source/backdoor identifiers in `player-journey-trace.json`, and **`17/17`** valid exact-dimension PNGs (`IHDR` verified: `14` Wave 3 + `3` Round 2; `1440×900` ×11, `390×844` ×4, `360×800` ×2; `0` broken images, `0` horizontal overflow, `0` console/page errors).

---

## 2. 6-Track Adversarial Swarm Wave 4 -> Round 2 Score & Sign-Off Matrix

| Track / Auditor Seat | Isolation | Wave 4 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict |
|---|---|---|---|---:|---|
| **1. `audit-opening`** *(Opening Lobby & Creator)* | Zero-Source Blind | `9.0 / 8.8 / 8.9 / 8.9` (avg `8.9`) | **Held** (`8.9`) | `0` / `0` | **`SIGN-OFF`** |
| **2. `audit-status-bar`** *(Status Bar & Consoles)* | Read-Only Visual | `8.3 / 8.4 / 9.0 / 8.8` *(VETO: `A-P1-01`)* | **`8.8 / 9.0 / 9.1 / 9.0`** (avg **`9.0`**) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **3. `audit-phone-economy`** *(8-App Phone & Wallet)* | Zero-Source Blind | `9.7 / 9.4 / 9.6 / 9.5` (avg **`9.55`**) | **Held** (`9.55`) | `0` / `0` | **`SIGN-OFF`** |
| **4. `audit-worldbook-ai`** *(320 WB, Regex & Live AI)* | Read-Only Deep | `9.1 / 9.3 / 9.2 / 9.0` (avg `9.15`) | **`9.1 / 9.3 / 9.3 / 9.0`** (avg **`9.18`**) | `0` / `0` | **`SIGN-OFF`** |
| **5. `audit-scripts-stability`** *(40 Fuzz & Contracts)* | Read-Only + Fuzz | `VETOED` (`A-P1-01/02/03`) | **`0 P0 / 0 P1 / 0 P2`** (40/40 fuzz PASS) | `0` / `0` | **`SIGN-OFF (VETO LIFTED)`** |
| **6. `audit-newcomer-e2e`** *(Cross-Module 3s Newcomer)* | Zero-Source Blind | `SIGN-OFF` (`0 P0 / 0 P1`) | **Held** | `0` / `0` | **`SIGN-OFF`** |
| **Independent `verifier`** *(Disk, Hash & Isolation)* | Read-Only Disk | **PASS** (`14/14` PNG) | **PASS** (`3/3` PNG, `106/106` tests) | `0` / `0` | **`2/2 100% PASS` (`17/17` PNG)** |

---

## 3. Core Stage `v0.3.5` Deliverables & Live Verification Matrix

| Verification Domain | Verified Evidence (Wave 3 + Round 2 Live & `106/106` Tests) | Verdict |
|---|---|---|
| **Option 2 — Complete Desire Protection Lock Removal & Legacy Compatibility** | `0` active lock fields, toggles, or worldbook rule hits across entire `src/` (`RESIDUAL_HITS=0`). Opening `06 进阶规则偏好` (`v035-desktop-opening-sec06.png`) & Plot Console (`v035-desktop-sp-console-plot-nolock.png`) contain `0` lock switches. Mushoku Ch4 `菲兹学长` renders `情欲值 0 (平静克制)` with `3` aligned `[✎]` buttons (`v035-r2-desktop-mt-status-roles-desire-btn.png`), live click opens `调整情欲值（菲兹学长）` (`0 ~ 100`, `v035-r2-desktop-mt-desire-popover.png`), and saving `35` commits `情欲度=35` / `_情欲阶段="心绪微澜"` to both UI and MVU (`fullRoundtripPass=true`). Unmigrated `v0.3.4` legacy saves (`保护锁: true`, `_情欲阶段: '不适用'`) & legacy presets load silently without errors and recompute cleanly to `0 (平静克制)`. | **PASS** |
| **`B1-01`–`B1-12` — 12/12 Worldbook & Regex Governance Upgrades** | All 12 user-approved items verified 320/320 exact across `manifest.json` <-> `.md` <-> `dist`: `B1-01` (`0010` hides `标准信用点:0` & moves legacy `>0` to read-only `_旧版留存信用点`; `0002`/`0011` forbid credit writes & align 15 asset fields; `0004` updated to `0.3.5`), `B1-02` (4 price tables + `0530` remove `换汇中转`, fix `0217` `8~12 证券/日`, unify MT copper wallet), `B1-03` (EIS 13 character profiles calibrated to `20 索尼 = 1 ◈`), `B1-04` (`0002` preserves natural era clocks), `B1-05` (`216`/`319`/`422`/`529` promoted to `constant: true`), `B1-06` (`0201` EJS `_spCh2Unlocked` dynamic act gating + 4-world 15+ lite/location/prologue purifications), `B1-07` (`0010` `_DEFAULT_MAX_CHAPTERS` adds `arknights-endfield: 5` & `mushoku-tensei: 7`), `B1-08` (`0003` excluded aliases + anti-reintroduction + `0002` `当前事件`), `B1-09` (SP 3 chapters `[章节终止条件]`), `B1-10` (38 keyword precision & alias fixes, 0 bare single CJK / short ASCII), `B1-11` (`regex #3/#4` closing `\s*` + `#7` `minDepth: null` unclosed tail strip, ReDoS max `0.58ms < 50ms`), `B1-12` (**`-34.9%`** net core prompt compression, **`-6,975` chars/turn**). | **PASS** |
| **Live 2-Turn Pristine Streaming (`8123`, Silver Palace Ch2, `自建 · 与主角共存`)** | **Turn 1** (`168.8s`, `11,017` raw / `6,889` visible chars, `uv=1`, `patch=1`, `11` MVU diffs, `v035-desktop-live-turn1-status.png`): natural era clock strictly preserved **`菲莉亚娜3年 · 秋 09:00 -> 09:15`** (`0` `0003-09-15` Gregorian drift); `insert /角色状态/SP-CHAR-CINDERELLA-001` strictly wrote surface-only `厄什栗` / `可用形态:["厄什栗"]` / `反应釜属性:"未显现"` / `阵营:"莫格街数探事务所"` (`0` Act V spoiler in `<story_scene>`, `<JSONPatch>`, or `<npc_log>`); `/剧情状态/当前节点` updated to `事务所重开与接待应聘`. **Turn 2** (`176.4s`, `10,330` raw / `7,051` visible chars, `uv=1`, `patch=1`, `15` MVU diffs, `v035-desktop-live-turn2-status.png`, `v035-mobile390-live-turn2-status.png`): natural era advanced **`09:15 -> 09:30`** (`+15m`, `0` Gregorian drift); **`0` self-introduction repeat loop** (`repeatsSelfIntro=false`), naturally hiring Ashley (`remove 事务所应聘者` + `insert 事务所文书助手`) & prepping field gear; `standardCredit: 0` untouched across both turns; Floor 0 & Floor 2 strictly `data-ks-readonly="true"`, Floor 4 live-editable (`data-ks-readonly="false"`). | **PASS** |
| **`B2-02` / `B2-08` / `B2-10` — Product & Economy UX Upgrades** | **`B2-02`**: Default `自建 · 与主角共存` (`存在且不顶替` + `原著主角与玩家共同推进`) aligned across `01`/`02`/`03`/`04`/`0012` (`v035-desktop-opening-default.png`, `v035-mobile390-opening.png`, `v035-r2-mobile390-sp-status-plot.png`), canon twins coexist by default & unselected companions collapse cleanly. **`B2-08`**: Single-page **4+4 zero-duplicate Apple Dock** (`forum/bounty/gacha/wallpaper` top 4 + `messages/contacts/wallet/settings` bottom 4 Dock, `overlapCount=0`, sort mode expands all 8 & hides Dock cleanly) verified across `1440`/`390`/`360` (`v035-*-sp-phone-home-4plus4.png`). **`B2-10`**: Native-currency ticket pricing across all 4 worlds (SP `500 盎司/枚 (1,000 ◈)`, MT `200 阿斯拉铜币/枚 或 2 阿斯拉银币/枚 · 1,000 ◈`) + `[+1/+3/+10 枚]` quick-buy (`+1` verified `1,500 -> 1,000 盎司` / `10 -> 11` tickets; `+10` accurately warns `当前余额最多可兑换 2 枚（兑换 10 枚需 5,000 盎司）`; high-denomination min-lot tooltip & `999,999,999` cap guard verified) across `1440`/`360` (`v035-*-wallet-quickbuy.png`, `v035-desktop-mt-phone-wallet-price.png`). | **PASS** |

---

## 4. Wave 4 -> Round 2 VETO & Polish Closure Log (`3 P1` + `5 P2` Closed)

Wave 4 triggered targeted VETOs from `audit-status-bar` (`A-P1-01`) and `audit-scripts-stability` (`A-P1-01/02/03`) alongside 5 minor P2 cleanups. All 8 items were closed cleanly without touching `00_mvu_loader.js` or `B1-13`, locked into **`106/106`** automated tests (`+2` tests from Wave 4 `104` -> Round 2 `106`), and verified across **3/3** fresh Round 2 exact-dimension PNGs plus 40 live fuzz/boundary checks:

| ID | Orig Sev | Wave 4 Finding | Round 2 Fix & Independent Verification (`v035-r2-*.png` + `106/106` Tests) | Status |
|---|---|---|---|---|
| **A-P1-01** | **P1 (VETO)** | Role card `情欲值` row still rendered `.ks-status-meter-spacer` in `status-bar-shell.html:124` despite `02_ks_console.js` already implementing `microEditCharacterMetric('desire')`. | Replaced spacer with `<button ... data-ks-micro-edit="desire">✎</button>` (`status-bar-shell.html:126`) & unified popover title to `调整情欲值`. Verified live on MT Ch4 Fitz: `desireBtnVisibleCount=1`, `spacerCount=0`, 3 aligned `[✎]` (`allThreeAlignedColumn=true`), live edit `0 -> 35 (心绪微澜)` persisted to MVU (`v035-r2-desktop-mt-status-roles-desire-btn.png`, `v035-r2-desktop-mt-desire-popover.png`). | **CLOSED (R2)** |
| **A-P1-02** | **P1 (VETO)** | `03_zod_schema.js`, `02_ks_console.js`, `04_ks_phone.js`, and `0012` empty-state fallbacks still defaulted to legacy replacement wording instead of `B2-02` coexistence. | Aligned all 4 modules to `'存在且不顶替'` + `'原著主角与玩家共同推进'`; verified `Schema.parse({}).世界线` & empty-state Phone Contacts retaining all 112 roles incl. canon twins (`dist0012Exact=true`). | **CLOSED (R2)** |
| **A-P1-03** | **P1 (VETO)** | Unmigrated `v0.3.4` legacy saves (`_情欲阶段: '不适用'`) displayed stale `'不适用'` on first hydration before Zod re-ran. | Updated `02_ks_console.js` (`L5297`/`L5331`) to ignore legacy `'不适用'` and recompute via `desireStageFor(rawDesire).name`; verified legacy save hydrates cleanly as `0 (平静克制)` with `microEditCharacterMetric('desire', 75/100/0)` PASS. | **CLOSED (R2)** |
| **#812 A-P2-01** | P2 | On `390×844` mobile Plot tab, `当前目标` `[✎]` dropped onto an isolated 3rd line, crowding the coexistence row near the bottom tabs. | Kept `.ks-status-inline-edit` single-row right-aligned; verified `topDiffPx = 0` (`332 === 332`) with full coexistence row & 4 bottom tabs unobstructed (`v035-r2-mobile390-sp-status-plot.png`). | **CLOSED (R2)** |
| **#813 W-P2-01** | P2 | `0501` L33 retained 4 legacy chars `情欲保护` in narrative phrasing. | Rewrote `0501` L33 to natural growth tone (`dist0501Exact=true`); full 320-entry WB scan confirmed strictly `0` hits across all protection-lock terms. | **CLOSED (R2)** |
| **#814 A-P2-01/02/03** | P2 (×3) | Dead lock-parsing branch in `character-parser.js`; high-denomination min-lot tooltip mismatch; near-1B cap warning misreported `最多可兑换 0 枚`. | Removed dead branch (`src/` `RESIDUAL_HITS=0`); aligned `asura_gold` `[+1 枚]` tooltip (`最小整手兑换 5 枚（需 1 阿斯拉金币）`); fixed `999,999,998` cap warning (`临近持有上限（999,999,999），最多还可再兑换 1 枚`). | **CLOSED (R2)** |

---

## 5. Remaining Non-Blocking P2 Notes, C-Class Observations & Explicit Untested Boundaries

### 5.1 Remaining Non-Blocking P2 Polish Notes (`0 P0 / 0 P1`)
- **Opening Lobby (`#808`)**: Selected companion pill shows checkbox `[✓]` + trailing `同行 ✓` (can simplify to `已同行`); Section `06` summary says `精描档案上限` while inner label says `详设角色上限 (1~8)`.
- **Phone Wallet (`#809`)**: On `360×800` narrow mobile (`v035-narrow360-sp-phone-wallet-quickbuy.png`), transient error Toast slightly touches the sub-header top and `5,000 盎司` wraps `司）`; `按枚直购：` label could optionally read `按枚快填：`.
- **Status Bar & Worldbook (`#812` / `#813`)**: Turn 2 live `上一事件` stayed `暂无` when `当前节点` advanced; `11_quick_options.html` fold bar still says `快捷选项` while topbar says `选项 4`; `0529` disk filename retains legacy `...年龄保护铁律.md` (display title already updated); `B1-13` (80 legacy `T0~T6` combat tier alignments) and EIS 7-chapter termination headers remain intentionally queued for the dedicated D&D combat overhaul.

### 5.2 C-Class Mobile & Ecosystem Observations (Neutral Observation Only — Zero Mid-Cycle Throttling/Downgrades)
- Across all `17/17` verified 3-viewport PNGs (`1440×900`, `390×844`, `360×800`), `consoleErrorCount=0`, `exceptionCount=0`, `brokenImages=0`, and `horizontalOverflow=false`.
- On `390×844` mobile, the floating phone button sits close to the bottom-right corner of the Status Bar tab row; external `咩咩预设 - ver 6.1.2` retains its own `<locator>`/`<npc_log>` wrapper tags (which no longer pollute MVU `/世界/时间点`), and Turn 1 wrote non-standard literal `T6 普通人类级·中阶` (safely normalized by Zod).

### 5.3 Explicit Untested Boundaries
1. **Multi-World Real-LLM Streaming Coverage**: Live 2-turn pristine-config streaming (`168.8s` + `176.4s`) verified **Silver Palace Ch2** end-to-end (`B1-04` natural era, `B1-06` `_spCh2Unlocked` dynamic act gating, `B1-08` zero re-introduction loop, `B2-02` default coexistence); full multi-turn real-LLM streaming playthroughs of **Eminence in Shadow**, **Arknights: Endfield**, and **Mushoku Tensei** under the updated `v0.3.5` worldbook remain for real play.
2. **Author's Primary SillyTavern Instance (`port 8000`) & Human Acceptance (`driver-accepted`)**: Strictly untouched by isolation policy; final manual import, interactive trial, and human sign-off on the author's primary SillyTavern host remain pending confirmation by the author (automation does **not** mark `driver-accepted`).
3. **Physical Mobile Hardware & Alternative Models/Presets**: Mobile viewports (`390×844` & `360×800`) were verified on headless Chromium; physical iOS/Android touch scrolling and alternative models/presets remain outside this pristine-config run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.3.5`)`** — Zero-Tamper Hard Gate (`AD34205D...` **`11/11`** logged checkpoints + **`2×`** independent `verifier`), Untouched Red Lines (`00_mvu_loader.js` `0` diff, `B1-13` `0` diff), Option 2 Zero Protection Lock (`0` hits in `src/`), `B1-01`–`B1-12` 12/12 Closed (**`-34.9%`** net core prompt compression, live natural-era & zero-spoiler 2-turn streaming proven), `B2-02/08/10` Closed, `npm run check` (`8/8` hard gates `High=0`, `6/6` suites / **`106/106`** tests PASS), and **Unanimous 6/6 Adversarial Swarm Sign-Off** (`audit-opening` `8.9`, `audit-status-bar` `9.0`, `audit-phone-economy` `9.55`, `audit-worldbook-ai` `9.18`, `audit-scripts-stability` `40/40` fuzz PASS, `audit-newcomer-e2e` `SIGN-OFF`; **`17/17`** exact-dimension PNGs, **0 P0 / 0 P1**; awaiting final human confirmation on the author's main SillyTavern host).
