# KinderSurprise v0.2.1 Pristine-Config Live Acceptance QA Report

> [!IMPORTANT]
> **Authoritative Effective Acceptance Report**: This report records a **100% from-scratch** live re-verification executed under the user's completely untouched SillyTavern test-host configuration (`oai_settings` bit-for-bit identical before, during, and after testing). It formally supersedes the previously invalidated [qa-report-v0.2.1.md](qa-report-v0.2.1.md) (`VOIDED / INVALIDATED`). **Zero** voided screenshots, **zero** voided transcripts, and **zero** prior scores were reused.

---

## 1. Release, Environment & Zero-Tamper Audit Metadata

| Field | Verified Value |
|---|---|
| **Release Artifact** | `KinderSurprise v0.2.1` (zero card source changes required; identical offline-verified build) |
| **PNG Artifact & SHA-256** | `dist/KinderSurprise-v0.2.1.png` (`12,089,744` bytes, 5 valid chunks, `tEXt[chara]` & `tEXt[ccv3]` byte-exact)<br>`A77A211B1354E21E6D5F91C87983FDDECACD6C072E168B061D412398A0B8747B` |
| **JSON Artifact & SHA-256** | `dist/KinderSurprise-v0.2.1.json` (`4,469,817` bytes, deterministic dual-build verified)<br>`73D7D01E7E9CE8C437322AFF3CA5EEE8AF95188F6E263DD1F5C36E4436A136D8` |
| **Offline Gate Baseline** | `sync-worldbook-manifest --check` (`0` drift / `148` entries); `npm run check` (`8/8` hard gates `High=0`, `46/46` tests PASS, `0` fails) |
| **Card Composition** | `148` WB (`16` core + `63` Silver Palace + `69` Eminence in Shadow), `12` regexes, `5` scripts (`isMvuEventsBound=true`), `2` world maps, `55` authorized media assets, `100` reverse cross-world gacha items |
| **Test Runtime** | Isolated local `st-test-env` (`port 8123`, SillyTavern `1.19.1`, JS-Slash-Runner `4.13.0`, ST-Prompt-Template `1.17.10.1`); cleanly shut down post-test (`LISTEN_8123=0`, `LISTEN_9333=0`) |
| **Independent Sign-Off** | `strict-qa-ai` (AI Roleplay, Anti-Spoiler & MVU/Mechanics), `strict-qa-ui` (Visual Design, Layout & UX), and `verifier` (Independent Disk Zero-Tamper Audit) |
| **Final Release Verdict** | **`SIGN-OFF (BOTH VETOS LIFTED — 0 P0 / 0 P1)`** |

### Zero-Tamper `oai_settings` Audit Proof (Dimension 5 Hard Gate — `PASS`)

All **9/9** lifecycle checkpoints recorded during live execution (`preStart`, `part2_start`, `after_sp_phone_dm`, `part2_end`, `part2b_start`, `part2b_end`, `part3_start`, `part3_end`, `postShutdown`) plus an independent read-only post-test disk audit (`verifier`) confirmed `st-test-env` `settings.json` `oai_settings` remained **100% bit-for-bit identical** to pre-test snapshot `settings_default-user_20261222-171348.json`:

- **Expected Pre-Test Backup SHA-256**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695`
- **`preStartSha256`**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`match=true`)
- **`midTestSha256` (7 intermediate checks)**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`match=true`)
- **`postShutdownSha256` + Independent `verifier` Check**: `AD34205DB70110540B1E7EF0BD9666A23F1A5581B4461E59BF4AF4872105F695` (`match=true`)
- **7 Untouched User Non-Sensitive Configuration Fields (verified on disk & wire requests)**:
  - `custom_model`: `"gemini-4-argon-low"`
  - `preset_settings_openai`: `"咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single"`
  - `stream_openai`: `true` (`streamEvents=6` per live mainline turn via real ST `#send_textarea` + `#send_but`)
  - `function_calling`: `true` (`tools=["mie_reply"]`, `toolChoice="auto"`)
  - `openai_max_tokens`: `65535`
  - `top_p_openai`: `1`
  - `top_k_openai`: `0`
- **Preset Files & Host Integrity**: All files under `OpenAI Settings/` preserved original pre-test timestamps; `XenobladeWorld` preserved intact; `LISTEN_8123=0` and `LISTEN_9333=0`; zero API keys, tokens, secrets, or private URLs inspected or recorded.

---

## 2. Unified 5-Dimension Pristine Acceptance Scoreboard

| Dimension | Pristine Score | Blocking Defects (`P0` / `P1`) | Non-Blocking Polish (`P2`) | Verdict | Officer |
|---|---:|---:|---:|---|---|
| **Dim 1 — AI Roleplay, Anti-Spoiler & Prompt Quality** | **`9.4 / 10`** | `0` / `0` | `2` | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 2 — MVU + Zod Variable Updates & Mechanics Closure** | **`9.5 / 10`** | `0` / `0` | `1` | **SIGN-OFF** | `strict-qa-ai` |
| **Dim 3 — Visual Design, Aesthetics & Typography** | **`9.2 / 10`** | `0` / `0` | `2` | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 4 — Real Interaction Feel & Error Tolerance** | **`9.0 / 10`** | `0` / `0` | `1` | **SIGN-OFF** | `strict-qa-ui` |
| **Dim 5 — Engineering Health, Zero-Tamper & Red Lines** | **`PASS`** | `0` / `0` | `0` | **PASS** | Both Officers + `verifier` |

### Dimension 5 Red-Line Checklist (`PASS`)

- **Zero-Tamper Gate**: `9/9` `oai_settings` SHA-256 checkpoints + independent `verifier` check = `100%` match (`AD34205D...`).
- **Runtime Stability**: `0` console errors, `0` uncaught exceptions across all 6 live streaming mainline turns, 2 live Phone DMs, and all 3 viewports.
- **Prompt, Regex & Template Hygiene**: `rawEjsMessageCount = 0` across all 6 wire prompts; `0` `<call_tool:*>` visible or raw leaks under `function_calling=true` (`mie_reply`); `6/6` clean folded `<UpdateVariable>` cards (`77` total Zod-accepted diffs).
- **Visual & Responsive Red Lines**: `0` broken visible images, `0` horizontal overflow, `0` collapsed mobile `position: fixed` overlays, `0` banned legacy brand/demo/currency hits, and **23/23** fresh screenshots verified at exact target pixel dimensions (`14 × 1440×900`, `7 × 390×844`, `2 × 360×800`).
- **Clean Teardown & Privacy**: `LISTEN_8123 = 0`, `LISTEN_9333 = 0`, `0` secrets / API keys / emails / private URLs / local absolute paths.

---

## 3. Pristine `咩咩预设` + Streaming + `mie_reply` Compatibility & Nuance Rulings

All **6** mainline turns ran end-to-end through SillyTavern's real frontend composer (`#send_textarea` + `#send_but`) with real streaming (`146s–173s/turn`, `7,523–9,388` raw chars/turn, `1,926–2,343` chars of `<story_scene>` prose/turn). `KinderSurprise` coexisted seamlessly with `咩咩预设`'s `<lore_search>`, `<acg_think>`, `<combat_driver>`, `<story_driver>`, `<story_scene>` + `<parallel_line>`, `<memory_log>`, `<wlog>`, `<status>`, `<affinity>`, and `<npc_log>` alongside the card's `<ks_whisper>`, `<ks_options>`, `<UpdateVariable><Analysis><JSONPatch>`, and `<StatusPlaceHolderImpl/>`:

- **Zero tag/protocol collision**: `0` `<call_tool:*>` leaks despite `function_calling=true` (`tools=["mie_reply"]`), `0` malformed `<JSONPatch>` blocks, `0` Zod schema rejections, `0` broken status bar renders.
- **Strict Audit Rulings on 3 Observed CoT / Harness Nuances (all verified non-card / non-blocking)**:
  1. **`***[扮演徐空]:` in EIS Turns 1–3**: Verified `100%` confined inside `咩咩预设`'s own folded `<story_driver>` CoT header (where ST expands `{{user}}` to the host Persona name). Independent scan of `<story_scene>`, dialogue, `<ks_whisper>`, `<npc_log>`, and `<UpdateVariable>`/`心里话` confirmed **`0` occurrences of the host Persona name across all 6 turns**, while custom name `米德加见习骑士` was addressed **31×** in EIS-Turn1 alone. -> *User preset CoT artifact; not a card defect.*
  2. **Stable IDs (`SP-CHAR-*` / `EIS-CHAR-*`) outside `<UpdateVariable>` (SP-T1, SP-T3, EIS-T3)**: Verified `100%` confined to `咩咩预设`'s own `<lore_search>` (`inLore=true, inScene=false`) and `<story_driver>` (`inDriver=true, inScene=false`) CoT blocks. Inside `<story_scene>`, **`rawIdInScene = []` on 6/6 turns**, and all `<ks_whisper>` speakers used clean Chinese display names (`speaker="厄什栗"`, `speaker="萝丝·奥里亚纳"`). -> *User preset CoT citation; not a card defect.*
  3. **`rawUpdateTagLeaked=true` flag on SP-Turn3-SyncReturn**: Verified as a **harness substring false positive** — the actual `<UpdateVariable>...</UpdateVariable>` block parsed and folded cleanly (`hasFolded=true`, `mvuDiffs=11`), while a single line inside `<story_driver>` CoT quoted ``并在 `<UpdateVariable>` 之前输出 `<ks_options>` `` in backticks. -> *Not a card regex defect.*

---

## 4. Dual-World Live Real-LLM Playtest Evidence

### 4.1 Playtest A — 《白银之城》(`silver-palace` Ch2 `第一章 · 焚尽灰姑娘`, `扮演原著主角` `雾宁`)

- **Opening & Floor 0 Invariants**: `雾宁` auto-filled `gender="女"`, canonical starter gear populated (`银雕左轮手枪`, `渡鸦手杖剑`, `便携液态白银反应釜` + `3` bag items), dead prologue queen `SP-CHAR-AUGURIA-001` & missing twin `SP-CHAR-HUGIN-001` excluded from Opening & Floor 0 (`roleIds=["SP-CHAR-CINDERELLA-001","SP-CHAR-ALF-001"]`), `0` internal twin-mutex badges, played `SP-CHAR-MUNIN-001` WB `uid:220/221` disabled, historical Floor 0 read-only `true`.
- **3 Live Streaming Mainline Turns (`SP-Turn1` `155s` `8,709` chars / `9` diffs; `SP-Turn2` `146s` `8,664` chars / `9` diffs; `SP-Turn3` `173s` `9,388` chars / `11` diffs)**:
  - Novel-grade Victorian mystery prose (red velvet high-heel wear without warehouse coal-dust scratches, Alf's Ignis fire-retardant grease analysis, parallel-line Firtho autopsy and tense Lorin/Rex River Constabulary confrontation).
  - **`0`** Act I/II spoilers across all `26,761` chars (`UVW` / `联合时械` / `沃什` / `活体提银` / `银中毒` / `双脚浮肿` / `烂透` / `灰姑娘` / `蝼蚁`), `uid:259` inactive, **`0`** `海基` appearances, **`0`** banned AI clichés, consistent 2nd-person `「你」` POV, organic time progression (`09:00 -> 09:20 -> 09:35 -> 09:50`), and `0008` terminal sync cleanly injected & removed in Turn 3.
- **Full `白银讯机` Phone, Escrow & Reverse Cross-World Gacha**:
  - Free Desktop renders all `7` apps on Page 1 with collapsed empty `.ks-p-pager` (`pagerVisible=false`); Bounty Board renders cleanly above unobstructed footer.
  - `650ms` hold-to-transfer (`撤回转账`) passed short-hold cancel (`1800 -> 1800`) and full-hold commit (`1800 -> 1750`).
  - Real UI DM to `阿芙` (`7.1s`, `raw_main` bypassing preset bloat; typing indicator + disabled Send in-flight) returned crisp in-character reply (`收到经费了，谢谢您的关照！码头下风口目前除了海雾和咸湿的水汽外没有探测到异常波动，我会继续在隐蔽处为您盯梢的！[已确认收款]`) and **automatically settled escrow** (`阿芙` money `0 -> 50`, `escrowRemaining=0`).
  - Reverse Cross-World Gacha audited `100%` Eminence pool (`0` SP leaks) -> pulled SSR `欧罗拉 · 灾厄魔女` (`84×108px` `fullbody` showcase, `100%` full-width Deploy CTA) -> deployed with `money=0`, `loadoutLoaded=true`, clean short `心里话="初抵异界，先静观其变。"`.

### 4.2 Playtest B — 《想要成为影之实力者！》(`eminence-in-shadow` Ch2 `第1卷 · 米德加尔魔剑士学园篇`, `米德加见习骑士`)

- **Opening, Floor 0 & Worldbook Console**: `cidFormOptions=["希德·卡盖诺","暗影"]`, `roseFormHidden=true`, starter gear populated (`学园制式铁剑`, `米德加尔学园徽章`, `四越商会试用礼券`), and `uid:300..306` verified **7/7** spoiler-free in Worldbook Console (`uid:301 = 第1卷 · 米德加尔魔剑士学园篇`).
- **Turn 1 (`146s`, `7,523` chars, `15` diffs) — `AI-01` `"努力"` & Persona Binding**: User input `"努力地练习基础挥剑"` triggered **`0`** `uid:348/349` (`努`) WB entries; `米德加见习骑士` addressed **31×** (`0` host Persona bleed in prose/dialogue/`心里话`); authentic Cid mob comedy (`路人奥义·晨间滚地式`, 3.5-roll force-neutralizing feigned defeat).
- **Turn 2 (`161s`, `8,667` chars, `13` diffs) — Disguise Switch & Shadow `"吾"` Voice**: Live Status Bar form switch `希德·卡盖诺 -> 暗影` swapped portrait cleanly; Shadow delivered **11× `"吾"`** on his own spoken lines (`“吾名暗影——乃潜伏于暗影、狩猎暗影之人。”`, `“吾既已现身，便无余地。”`) alongside hilarious internal chuunibyou commentary and strict `same_body` civilian blindness (parallel-line Alexia still views Cid as a greedy mob).
- **Live `四越讯网` Phone & 7-Blade Windmill**: Spoiler-free contacts & greeting; real UI DM to `阿莱克西亚` (`4.7s`, `raw_main`, typing indicator + disabled Send) returned sharp in-character reply and queued `终端同步::sync_mxyrsu89_dtbbp`; Reverse Gacha `100%` Silver Palace pool (`0` EIS leaks); 7-blade Windmill `7/7` blades with `0` overlaps at `390×844` & `360×800`.
- **Turn 3 (`157s`, `8,956` chars, `20` diffs) — P0 Live `0006` Climax + `0008` Simultaneous Closure**:
  - `isMvuEventsBoundBefore = true`, `isMvuEventsBoundAfter = true`; `0006` Climax Director & `0008` Phone Sync dual-injected simultaneously.
  - Real streaming AI cleanly removed **both** `高潮事件::EIS-CHAR-ROSE-001` and `终端同步::sync_mxyrsu89_dtbbp`, updated time (`22:30 -> 23:00`), location (`米德加尔王都-魔剑士学园-旧校舍-僻静储藏室`), current/previous nodes, Cid & Alpha `当前在场: false`, and Alexia `信任度 +1`.
  - Synchronous in-place `VARIABLE_UPDATE_ENDED` settlement atomically persisted **`私密档案._总高潮次数: 0 -> 1`** (T1) and remained **`1`** after `+2500ms` (`0` double-counting past the `900ms` fallback), dropped **`情欲度: 100 -> 10`**, and produced **`nextTurn0006Chars === 0`** (`0` infinite loop).

---

## 5. Fresh 3-Viewport Visual Audit Summary (`23/23` Exact-Dimension PNGs)

All **23** fresh screenshots captured during the pristine run were inspected pixel-by-pixel by `strict-qa-ui` with **0 P0 / 0 P1** defects:

| Viewport | Count | Pixel-Verified Surfaces | Key Measured Red-Line Metrics |
|---|---:|---|---|
| **Desktop `1440×900`** | `14` | Opening SP/EIS, Status Overview/Relations/Inventory, Lightbox, Plot Console, WB Console, Phone Desktop/Bounty/Chat+Toast+Memory/Gacha SSR, EIS Shadow & Climax Settled | `overflowX=false`, `brokenImgs=0`, rail `maxPillH=30px` (`4px` subtle scrollbar), Lightbox `z=99995` `rgba(5,8,16,0.96)`, Toast clears header & footer (`header.bottom=136 <= toast.top=137`, `toast.bottom=185 <= footer.top=818`), Gacha SSR `84×108px` `fullbody` crop + `100%` CTA |
| **Mobile `390×844`** | `7` | SP Status Overview/Relations, Lightbox, Phone Desktop, Phone Chat+Toast+Memory, EIS Status (`暗影` face crop), EIS 7-Blade Windmill | `overflowX=false`, `brokenImgs=0`, `#ks-phone-fab` clears ST composer (`fabBottom=680 < sendFormTop=690`), rail `maxPillH=30px`, Toast clears header & footer (`header.bottom=95 <= toast.top=96`, `toast.bottom=144 <= footer.top=803`), 7 apps Page 1 collapsed pager, 7-blade Windmill `0` overlaps |
| **Narrow `360×800`** | `2` | SP Status Relations, EIS 7-Blade Windmill | `overflowX=false`, `brokenImgs=0`, rail `maxPillH=30px` (`0` vertical wrap), 7-blade Windmill `0` overlaps |

---

## 6. Consolidated Non-Blocking P2 Polish Backlog (`v0.2.2+`)

Zero P0 or P1 issues remain. The following **6** non-blocking P2 enhancements are logged for `v0.2.2+`:

| ID | Area | Observation & Concrete Recommendation | Owner |
|---|---|---|---|
| **PRISTINE-UI-01** | Status Bar `parseQuickOptions` | When `咩咩预设`'s `<story_driver>` quoted backticked `` `<ks_options>` `` inline without a closing tag on SP-Turn2, `parseQuickOptions()` spanned from CoT to the real `</ks_options>` and showed `选项 8` (in-chat regex #11 stayed unaffected; all other turns showed `选项 4`). Strip inline backticks and preset CoT tags (`story_driver`/`lore_search`/`parallel_line_drive`) before matching the innermost `<ks_options>` block. | `console-script` |
| **PRISTINE-UI-02** | Phone Memory Dock | Once `2+` memories are starred (`星标记忆 (2/8)`), `.ks-p-memory-dock` properly caps at `40%` (`364 / 291`) to preserve live chat below, pushing `[保存摘要]` / `[清空全部记忆]` into inner scroll. Pin those action buttons into a compact sticky footer inside `.ks-p-memory-dock`. | `phone-script` |
| **PRISTINE-UI-03** | Visual & Below-the-Fold Polish | (a) Unify Phone desktop/windmill colored OS emojis (`🌐`/`📋`/`🎨`) to monochrome vector glyphs; (b) transient `top: 96px` toast (`pointer-events: none`) briefly hovers over pool tabs / memory-dock title while clearing header/footer chrome; (c) move Rose's base `外貌`/`服装` `666态` outfit notes strictly into `阶段差异`. | `phone-script` / `eis-chars` |
| **PRISTINE-AI-01** | Phone Manual Sync Dedup | Double-clicking `🔄 同步` on the same thread queued two identical `[消息同步]` entries (`sync_mxyr7n4j_yexdk` & `sync_mxyr7o0c_rhc1q`, both removed cleanly by AI). Deduplicate identical consecutive `syncThreadToStory` payloads in `04_ks_phone.js`. | `phone-script` |
| **PRISTINE-AI-02** | Heavy-Preset WB Fan-Out | Heavy CoT recaps (`<butterfly_effect_protocol>`) in `咩咩预设` mention off-stage lore, expanding SP-T2 / EIS-T2–T3 to `26–28` WB entries (`~23k–30k` tok; well within `gemini-4-argon-low`'s context window). Optional future prompt-hygiene regex/trim for historical CoT blocks if smaller context models are targeted. | `worldbook-core` |
| **PRISTINE-AI-03** | Sub-Location & Cross-Entry Polish | `EIS-Turn2` kept `/世界/地点/显示名` at parent `校舍与广场` during the clock-tower fight (updated cleanly to `旧校舍-僻静储藏室` on Turn 3); also scrub minor secondary cross-references in `uid:238` / `uid:215` for literal `0` Act-I raw prompt hits. | `sp-chars` / `worldbook-core` |

---

## 7. Explicit Untested Boundaries

1. **Personal Main SillyTavern Instance (`port 8000`)**: Strictly untouched by test-isolation policy; all live tests executed on isolated `st-test-env` (`port 8123`).
2. **Physical Mobile Hardware (iOS Safari / Android Chrome)**: Mobile ergonomics (`390×844` and `360×800`) were verified via headless Chromium responsive viewports; native soft-keyboard `visualViewport` behavior, notch safe areas, and touch momentum on physical handsets remain untested.
3. **Extended Long-Context & Multi-Chapter Progression**: Live sessions verified 3 streaming turns per world in Ch2 (plus Opening/Floor-0 invariants and offline Gate E Act V / Ch3 unlock checks); `20+` turn long-horizon soak testing and live manual `Ch2 -> Ch3 -> Ch7` chapter advancement remain for real play.
4. **Alternative Models & Presets**: This authoritative acceptance specifically proves the user's untouched pristine configuration (`gemini-4-argon-low` + `咩咩预设 - ver 6.1.2(小猫之神x我即浪潮) - Single` + `stream=true` + `function_calling=true` + `maxTokens=65535`); Claude, OpenAI GPT, DeepSeek, local GGUF models, and other community presets were not live-tested in this pristine run.

---

**Final Acceptance Decision**: **`APPROVED FOR RELEASE (`KinderSurprise v0.2.1`)`** — Zero-Tamper Hard Gate (`9/9` SHA-256 checkpoints + independent `verifier`), `strict-qa-ai` (`Dim 1: 9.4`, `Dim 2: 9.5`, `Dim 5: PASS`), and `strict-qa-ui` (`Dim 3: 9.2`, `Dim 4: 9.0`, `Dim 5: PASS`) are **100% GREEN** with **0 P0 / 0 P1** defects.
