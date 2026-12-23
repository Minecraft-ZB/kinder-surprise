# KinderSurprise v0.3.1 Pristine-Config 3-Seat Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Stage 3.1 Acceptance Report**: This report records the complete **Round 1 -> Round 2** pristine-config live acceptance of **`KinderSurprise v0.3.1`** (Opening Character Creator 3-piece upgrade, Cross-World Standard Credit `◈` & 4-World Economy System, World-Adaptive Assets & Automatic Passive Income, Atomic Backpack Gifting, Symmetric 8-App / 8-Blade Windmill Phone with Dedicated Wallet & Ledger App, and Endfield `splash` Small-Avatar Face Framing) under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical across **11/11** combined runtime checkpoints and dual independent disk audits) and under **Permanent 3-Seat Acceptance Governance** (`AGENTS.md`: `strict-qa-ai` + `strict-qa-ui` + strictly blind zero-source `blind-ux-player`).
> - **Minimal Additive-Only Worldbook Guarantee**: Inside `src/worldbook/`, strictly ONLY the 4 world resource files (`0217` SP / `0321` EIS / `0423` EF / `0531` MT `*-RES-001*.md`) received tail-appended price & cross-world rate anchor tables (`+43 / -0` lines, **`delLines = 0`**). The remaining **316** worldbook entries, `src/worldbook/core/`, `src/worldbook/worlds/*/*.json`, `src/worldbook/manifest.json`, `src/regex/manifest.json`, and `src/scripts/00_mvu_loader.js` have strictly **`0` lines changed**.
> - Prior Stage 2.5 Flash report ([qa-report-v0.2.1.md](qa-report-v0.2.1.md)) remains formally **`VOIDED / INVALIDATED`**.

---

## 1. Release, Minimal Worldbook Diff, Single-Registry Dedup & Zero-Tamper Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.3.1` (Stage 3.1 Economy, Assets, Gifting & Creator Upgrade — Round 2 Final Build; upgraded from `v0.3.0`) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.3.1.png` (`13,827,440` bytes, 5 valid chunks, `allCrcOk=true`, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`6F2284A175EB0B5F57572F09201D4E04B69A536FEE8BA9255AD9312E426EE77D` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.3.1.json` (`5,121,452` bytes, deterministic dual-build verified)<br>`5CF11979DA75DFF9A56C046E5044C644CC58CC865996FBC32C6CAB1F20AACB4C` |
| **Card Composition & Wiring** | `4` Official Worlds (`silver-palace`, `eminence-in-shadow`, `arknights-endfield`, `mushoku-tensei`) · **`320`** WB · `12` Regexes · `5` Helper Scripts (`isMvuEventsBound=true`, all 4 APIs `v0.3.1`, `MVU_EXACT=true`, `status-bar-shell.html` SSOT exact, `0` unresolved placeholders) |
| **Single-Registry & Helper Dedup** | `KS_REGISTRY` strictly **1** copy inside `01_ks_opening.js` (`1,324,061` bytes; `0` copies in the other 4 scripts, **net savings `3,972,183` bytes / `3.79 MiB`**); `economy-helper.js` cleanly inlined into `01_ks_opening.js`, `02_ks_console.js`, and `04_ks_phone.js` |
| **Minimal Additive WB Proof** | `git diff --numstat -- src/worldbook/` strictly **4** files, **`delLines = 0`**: `0217_id217_SP-RES-001` (`+14/-0`), `0321_id321_EIS-RES-001` (`+9/-0`), `0423_id423_EF-RES-001` (`+4/-0`), `0531_id531_MT-RES-001` (`+16/-0`); remaining `316` WB entries, `core/`, `regex/manifest.json`, `00_mvu_loader.js`, read-only work libraries & blueprint PNG strictly **`0` lines changed** |
| **Offline Gate Baseline** | `npm run check` Exit `0`: `validate.mjs` **8/8** hard gates PASS (`High=0`, ReDoS max `0.15ms`); `verify-roundtrip.mjs` **PASS** (lossless 3-way 0-diff + deterministic dual-build SHA-256); `run-tests.mjs` **6/6** suites / **`80/80`** tests PASS (`character-parser` `8/8`, `opening-and-zod` `21/21`, `console-ui` `23/23`, `phone-apps` `13/13`, `economy` `5/5`, `regex-and-security` `10/10`; `0` fail, `0` skip) |
| **Test Runtime & Shutdown** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down after R1 & R2 (`LISTEN_8123=0`, `LISTEN_9333=0`, `NETSTAT_8123=0`, `NETSTAT_9333=0`) |
| **3-Seat Acceptance Panel** | 1st Seat `strict-qa-ai` (AI Roleplay & Mechanics) · 2nd Seat `strict-qa-ui` (Strict Visual & Layout) · 3rd Seat `blind-ux-player` (Zero-Source Blind Audit) + Independent Disk Auditor `verifier` |
| **Final Release Verdict** | **`UNANIMOUS 3/3 SIGN-OFF (ALL VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

Across **both** Stage 3.1 live rounds (**`11/11`** logged runtime checkpoints: **`6/6`** in Round 1 + **`5/5`** in Round 2 [`preStart`, `afterImport`, `r2Start`, `midTest`, `postShutdown`]) plus **`2×`** independent read-only post-test disk deep-equal audits by `verifier`, `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to the untouched pre-test user snapshot:

- **Expected Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (canonical deep-key-sorted SHA-256 `C9933E50413FD1C7607727184EA7B26ABD637401A8CB48B5A2878EE41FE45EBA` also 100% identical)
- **Round 1 (`6/6`) & Round 2 (`5/5`) Runtime Checkpoints**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`allCheckpointsMatched = true`)
- **Independent `verifier` Disk Audits (Post-R1 & Post-R2)**: `deepEqual = true`, `OpenAI Settings/` `TOUCHED_AFTER_BACKUP = 0`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `NETSTAT_8123 = 0`, `NETSTAT_9333 = 0`
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true`
  - `function_calling`: `true` (`tools=["mie_reply"]`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Evidence Sanitization & Blind Isolation**: `verifier` confirmed `0` secret/token/private-host leaks across all text bundles, `0` source/backdoor identifiers in R1 & R2 blind player traces, and **`20/20`** valid exact-dimension PNGs (`IHDR` verified).

---

## 2. Unified 3-Seat Acceptance Scoreboard (Round 1 -> Round 2)

### 2.1 Standard 5 Engineering & QA Dimensions (1st & 2nd Seats)

| Dimension | Round 1 | **Round 2 Final** | Blocking (`P0` / `P1`) | Final Verdict | Seat |
|---|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | `9.5 / 10` | **`9.5 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | `9.7 / 10` | **`9.7 / 10`** | `0` / `0` | **SIGN-OFF** | `strict-qa-ai` (1st) |
| **Dim 3 — Visual Design, Aesthetics & Typography** | `7.8 / 10` *(VETO)* | **`9.6 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 4 — Real Interaction Feel & Ergonomics** | `8.5 / 10` *(VETO)* | **`9.6 / 10`** | `0` / `0` | **SIGN-OFF (VETO LIFTED)** | `strict-qa-ui` (2nd) |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | `PASS` | **`PASS`** | `0` / `0` | **PASS** | All Seats + `verifier` |

### 2.2 Blind First-Time Player 5 UX Dimensions (Permanent 3rd Seat — Zero Source Reading)

| Blind-UX Dimension (`blind-ux-player`) | Round 1 | **Round 2 Final** | Player-Perspective Verdict |
|---|---:|---:|---|
| **美观度 (Visual Cleanliness)** | `8.0 / 10` *(VETO)* | **`9.7 / 10`** | Assets section matches dark theme with gold group headers, separated meta pills, and high-contrast emerald buttons; zero white native controls or overlap |
| **直觉性 (Intuitiveness)** | `8.6 / 10` | **`9.7 / 10`** | Personal `自住` assets no longer show contradictory `恢复营业`; Wallet `<select>` arrows and bottom toast make currency conversion and gifting effortless |
| **操作便捷度 (Interaction Convenience)** | `9.0 / 10` | **`9.6 / 10`** | Smooth Opening Creator (portrait/gear/assets), 1-click rent claim, atomic backpack gifting, 8-app `4+4` & 8-blade windmill navigation across 3 viewports |
| **所见即能改 (WYSIWYG Editability)** | `8.5 / 10` | **`9.7 / 10`** | Visible time edit accurately drives `+8d` asset rent settlement; status toggle & custom starter gear/assets persist seamlessly without manual raw JSON edits |
| **文字精简度 (Copy Conciseness)** | `8.8 / 10` | **`9.7 / 10`** | Clean per-world currency/asset nomenclature, clear 6-tier price table & 4-world rate card, zero glued Chinese metadata or banned legacy strings |

### 2.3 Dimension 5 Red-Line Checklist (`PASS`)

- **3-Viewport Exact-Dimension Visual Coverage (`20/20` Stage 3.1 PNGs)**: `15` Round 1 PNGs (`1440×900` ×9, `390×844` ×3, `360×800` ×3) + `5` Round 2 PNGs (`1440×900` ×2, `390×844` ×1, `360×800` ×2) — all `20/20` inspected pixel-by-pixel (`overflowX = false`, `devOverflowX = false`, `fabClearOfSendBar = true` with `42px` desktop / `122px` mobile clearance, `0` broken images, `0` banned legacy tokens).
- **Runtime Stability**: `totalConsoleErrors = 0`, `totalExceptions = 0` across R1 & R2; `wireRawEjsCount = 0`, `callToolVisible = false`, `rawUpdateTagLeaked = false`, `LISTEN_8123 = 0`, `LISTEN_9333 = 0`.

---

## 3. End-to-End Live Verification Matrix (Stage 3.1 Features)

| Test Scope | Stage 3.1 (`v0.3.1`) Verified Live Evidence | Verdict |
|---|---|---|
| **Scene A — Opening Creator 3-Piece Upgrade (`白银之城` Ch2 原创主角 `顾怀安`)** | Local portrait file picker trigger verified (`fileClickTriggered=true`) + custom portrait URL dual circular/rectangular preview; curated starter gear (`渡鸦手杖剑`) + custom gear (`秘银怀表枪`); curated asset (`莫格街数探事务所`, `350 盎司 / 7天`) + custom asset (`黑色双马蒸汽轿厢车`, `自住`); real-time `◈` conversion & initial `12.5 ◈` credits. Floor 0 state exact: `initialMoney0 = 1500`, `initialCredits0 = 12.5`, `assetCount = 2`, **`prematureAssetIncome = 0`**. Overview renders custom portrait & Lightbox (`顾怀安 · 主角立绘 (1 / 4)`). | **PASS** |
| **Scene A — Turn 1 Real Streaming (`177.5s`, `7,324` chars, `uv=1`, `patch=1`, `7` MVU diffs)** | Crisp Victorian gaslamp detective prose organically weaving OC `顾怀安` (`8×`, `0` `徐空`), `秘银怀表枪`, `渡鸦手杖剑`, `黑色双马蒸汽轿厢车`, and `数探事务所`. **`0` Act I/II spoilers**, `0` AI clichés, `0` `<call_tool:*>`, `0` raw EJS; all `7` Zod diffs committed cleanly (advancing narrative clock to ISO `0003-09-15 09:15`). | **PASS** |
| **Scene A — Asset Rent Auto-Settlement & Atomic Backpack Gifting** | Visible Status Bar clock edit `+8d` (`0003-09-15 09:15` -> `0003-09-23 09:15`) unlocked `领取到期收益 (1)` -> **`+350 盎司`** (`1500 -> 1850`), `_收支账本` logged `[资产收益] 莫格街数探事务所 +350 盎司（1周期，结至 0003-09-22 09:15）`; re-saving same timestamp yielded strictly **`+0` idempotent**; `正常营业 <-> 停业修缮` round-trip PASS. Backpack `赠予` atomic transfer: `银纹防身怀表` `2 -> 1`, `阿芙` backpack `+1` (`来源="玩家赠予"`), `[赠礼]` ledger written, exact `0008`-compatible `终端同步::gift_sp-char-alf-001_*` queued in `剧情状态.待处理事件`. *(See Section 5.2 for Turn 2 upstream timeout boundary.)* | **PASS** |
| **Scene B — 《无职转生》Ch4 Integer Decimal Wallet, Beacon & 8-App/Windmill Hub** | Main wallet switched cleanly to integer `阿斯拉铜币` (`300 Cu / 2 Silver / 10 Beacon`). Requesting `250 Cu -> Silver` strictly deducted `200 Cu` (the `50 Cu` remainder below 1 Silver stayed untouched alongside the remaining `50 Cu`, leaving **`100 Cu`** in wallet and crediting **`+2 Silver -> 4 Silver`**, zero swallowed change); `2 Silver -> +1,000 ◈` and `1,000 ◈ -> 11` Cross-World Beacon exact. 6-tier anti-inflation price table & 4-world rate table rendered cleanly; symmetric **8-app (`4+4`) desktop grid** and **8-blade windmill** (`blades=8, overlaps=0, overflowX=false`, complete `魔导通讯水晶` 3+3 wrap) passed across `1440`/`390`/`360`. | **PASS** |
| **Scene B — 《想要成为影之实力者！》Ch2 Exact Decimal `标准信用点 (◈)`** | `四越财账` exact `BigInt` micro-unit conversion (max 4 decimals, trailing zeros stripped): `15 索尼 -> 0.75 ◈` (`29,985 索尼` left), then `+250 索尼 -> +12.5 ◈` -> **`13.25 ◈`** (`29,735 索尼` left, **`0` floating-point drift**). `activeTab` cleanly reset to `"overview"`, `nonEis = 0`, `spoilerCount = 0` (`0` `表＝`/`里＝`/`暗影庭园`/`教团`/`666`). | **PASS** |
| **Scene C — 《明日方舟：终末地》Ch2 `V030-UI-02` `splash` Framing Closure** | Female Endministrator & Endfield `2048×2048` wide splashes resolved `overviewCrop = "splash"`: `4/4` rail `22px` avatars & `48×48` avatar applied `matrix(1.62, 0, 0, 1.62, 0, 0)` centered on face, while `196×212` main showcase preserved full uncropped `object-fit: contain`. Zero portrait leakage from prior SP custom OC. | **PASS** |

---

## 4. Real-Host Hard-Bug & Round 1 -> Round 2 VETO Closure Log

### 4.1 Four Live Pre-R2 Hard Bugs Discovered & Closed (Verified in Round 1)

| ID | Severity | Live Discovery & Root Cause | Fix & Live Proof | Status |
|---|---|---|---|---|
| **S31-P0-ASSET-TIME-ANCHOR** | **P0** | Floor 0 narrative time (`菲莉亚娜3年 · 秋 09:00`) could not anchor ISO asset settlement timers until manual ISO formatting, risking missed or premature rent. | Auto-anchored narrative clock to ISO upon Turn 1 (`0003-09-15 09:15`) with zero premature Floor 0 payout (`prematureAssetIncome=0`), exact `+8d` `+350 盎司` claim, and same-timestamp `+0` idempotency. | **CLOSED** |
| **S31-P1-WALLET-GIFT-SPOILER-LEAK** | **P1** | Phone Wallet gift dropdown & cross-chat tab state risked leaking off-world rosters, surface/shadow spoilers (`表＝`/`里＝`/`暗影庭园`/`教团`/`666`), or stale tab selection across chats. | Scoped Wallet candidates strictly to active world with spoiler-masking & automatic `activeTab="overview"` chat-switch reset; verified `nonMt=0`, `fitzMasked=true`, `nonEis=0`, `spoilerCount=0`. | **CLOSED** |
| **S31-P1-CUSTOM-PLAYER-VISUAL-LEAK** | **P1** | Custom OC portrait URL stored in local storage could leak into other worlds or overwrite canon protagonists when starting a new chat. | Namespaced custom player portraits by `worldId::playerName` and protected canon protagonists; verified SP `顾怀安` portrait did not bleed into MT Ch4 OC (clean monogram) or EF Ch2 female Endministrator (official `2048px` art). | **CLOSED** |
| **S31-P2-WINDMILL-HUB-TRUNCATE** | P2 | 6-character world terminal label (`魔导通讯水晶`) truncated inside the expanded 8-blade windmill hub. | Balanced 8-blade geometry & 3+3 wrapping; verified `blades=8, overlaps=0, overflowX=false` with complete `魔导通讯水晶` across `1440`/`390`/`360`. | **CLOSED** |

### 4.2 Round 1 -> Round 2 VETO & Shift-Left Remediation Log (`3 P1` + `1 P2` Closed)

Round 1 triggered a joint UI VETO (`strict-qa-ui` + `blind-ux-player`) plus a Shift-Left timeline-filter catch from `strict-qa-ai` that uncovered a hidden P1 `Number(null) === 0` defect in Mainline gifting. All 4 items were fixed cleanly in script/style layers (`0` edits to worldbook/regex manifest), locked into `80/80` Shift-Left unit tests (`+13` tests vs `v0.3.0`), and verified across **5/5** fresh Round 2 exact-dimension PNGs:

| ID | Orig Sev | Round 1 Finding & Root Cause | Round 2 Fix & Independent Verification (`v031r2-*.png` + `80/80` Tests) | Status |
|---|---|---|---|---|
| **V031-UI-01** (`P1-UX-31-01`) | **P1 (VETO)** | In live SillyTavern, Status Bar Asset cards rendered native white buttons, glued Chinese metadata (`位置：...估值：...`), and an absurd `恢复营业` button on personal `自住` carriage. **Root cause**: ST DOMPurify prefixed message-level `<style>` selectors with `.custom-`, stripping CSS from runtime DOM generated by `02_ks_console.js`. | Hoisted all `.ks-asset-*` & `.ks-inv-gift-btn` high-contrast dark styles (`appearance: none`, gold `.ks-asset-group-title` `rgb(252,211,77)`, dark rounded cards `rgba(15,23,42,0.74)`, flex-gap `5px 8px` `.ks-asset-meta-item` pills, emerald `暂停营业` button) into `#ks-console-style` (`ensureStyles()`), and hid toggle buttons on `自住` / `0`-income assets (`toggleBtnCount=0` on carriage). Verified across `v031r2-desktop/mobile390/narrow360-sp-inventory-assets.png` + Shift-Left `#ks-console-style` coverage guard. | **CLOSED (R2)** |
| **V031-UI-02** (`P2-UX-31-01`) | **P1 (VETO)** | Phone Wallet exchange toast (`top: 96px`) overlapped the 4 Wallet sub-tabs on `360×800` narrow mobile. | Anchored `.ks-p-toast` to `top: auto; bottom: 54px; pointer-events: none;`. Verified `toastOverlapsSubtabs = false` on both `360×800` (`toastRect.top=712` vs `subtabsRect.bottom=133`, `v031r2-narrow360-mt-wallet-toast.png`) and `1440×900` (`771` vs `178`, `v031r2-desktop-eis-wallet-toast.png`). | **CLOSED (R2)** |
| **P2-UX-31-02** | P2 | Wallet `<select>` currency/gift dropdowns lacked visual downward chevron indicators. | Added crisp custom right-aligned `▾` arrow styling (`selectHasCustomArrow=true`, `paddingRight=28px`) verified across desktop & `360×800`. | **CLOSED (R2)** |
| **V031-AI-01** & **`#596`** | **P2 -> P1 Catch** | `04_ks_phone.js` `getMergedContacts()` did not filter `firstVisibleChapter > chNum` (allowing unborn Ch5 `露西·格雷拉特` in MT Ch4 Phone gift dropdown); writing its Shift-Left regression test also exposed `Number(null) === 0` in `02_ks_console.js` `buildGiftCandidateRoles()`, which could wipe living characters with `deadFromChapter: null`. | Added `parsePositiveChapterNum()` & `firstVisibleChapter` filtering in both `04_ks_phone.js` and `02_ks_console.js`. Verified live in MT Ch4: both Status Bar Gift Modal (`23` living Ch4 chars, `lucieCount=0`, `fitzMasked=true`) and Phone Wallet Gift Dropdown (`23` chars, `lucieCount=0`, `fitzMasked=true`) filter unborn Ch5 Lucie while restoring her in Ch5+ / Free Mode and filtering deceased Paul in Ch6. | **CLOSED (R2)** |

---

## 5. Remaining Non-Blocking P2 Observations & Explicit Untested Boundaries

### 5.1 Remaining Non-Blocking P2 Observations (`0 P0 / 0 P1`)
- **`V031-UI-03` (P2 — Minor Endfield Role Badge Duplication)**: Perlica displays slightly overlapping title phrasing (`[终末地监督]` alongside `[终末地工业监督 · 发言人]`); purely cosmetic and deferred to a subsequent polish pass.

### 5.2 Explicit Untested Boundaries
1. **Scene A Turn 2 Post-Gift Live-LLM Reaction (External Upstream Timeout)**: After confirming atomic backpack gifting (`银纹防身怀表` `2 -> 1`, `阿芙` `+1`, `[赠礼]` ledger, and `终端同步::gift_sp-char-alf-001_*` written into `剧情状态.待处理事件`), sending Turn 2 to observe the real-LLM gift reaction stalled on the upstream endpoint placeholder (`>245s`, `0` error toast, `0` card/console errors) and was strictly aborted via `#mes_stop` per Fail-Fast Red Line #1 without modifying host settings. While the atomic MVU state mutation and `0008` sync-key handoff were verified live on disk/DOM and `0008_id8_小手机与盲盒同步.md` `'终端同步::'` consumption has Gate E + prior live `v0.2.2` proof, the live Turn 2 LLM narrative reply to a backpack gift remains an external upstream untested boundary.
2. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by isolation policy; final manual import, play-check, and human acceptance on the user's primary SillyTavern instance remain with the user.
3. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` & `360×800`) were verified on headless Chromium responsive viewports; native soft-keyboard `visualViewport` behavior and touch momentum on physical handsets remain untested.
4. **Alternative Models & Presets**: This authoritative acceptance proves the user's untouched pristine configuration (`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + `stream=true` + `function_calling=true` + `maxTokens=65535`); other models/presets were not live-tested in this Stage 3.1 run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.3.1`)`** — Zero-Tamper Hard Gate (`AD34205D...` `11/11` checkpoints + dual `verifier`), Minimal Additive WB Proof (`4` `*-RES-001*.md` files `+43/-0`, `316` entries `0` diff), Single-Registry Dedup (`-3,972,183 B`), `npm run check` (`8/8` hard gates `High=0`, `6/6` suites / `80/80` tests PASS), and **Unanimous 3/3 Permanent Acceptance Sign-Off** (`strict-qa-ai`: `9.5`/`9.7`, `strict-qa-ui`: `9.6`/`9.6`, `blind-ux-player`: `9.7`/`9.7`/`9.6`/`9.7`/`9.7`, Dim 5 `PASS`, `20/20` exact-dimension PNGs, **0 P0 / 0 P1**).
