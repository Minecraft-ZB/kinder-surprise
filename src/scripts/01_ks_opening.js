(() => {
  'use strict';

  const HOST = (typeof window !== 'undefined' && window.parent && window.parent !== window)
    ? window.parent
    : (typeof window !== 'undefined' ? window : globalThis);
  const DOC = HOST?.document || (typeof document !== 'undefined' ? document : null);

  /* __KS_INJECT_REGISTRY__ */
  /* __KS_INJECT_MVU_BRIDGE__ */
  /* __KS_INJECT_MEDIA_HELPER__ */

  // Clean up any prior hot-reloaded instance before initializing.
  if (HOST && HOST.__KS_OPENING__ && typeof HOST.__KS_OPENING__.destroy === 'function') {
    try {
      HOST.__KS_OPENING__.destroy();
    } catch (error) {
      console.warn('[KinderSurprise] Previous opening cleanup failed:', error);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. Constants & Defensive Fallback Registry (used only if unbuilt standalone)
  // ---------------------------------------------------------------------------
  const CARD_VERSION = '0.2.3';
  const STYLE_ID = 'ks-opening-style';
  const MOUNT_ID = 'ks-opening-mount';
  const ROOT_ID = 'ks-opening-root';
  const SHELL_ID = 'ks-opening-shell';
  const MODAL_OVERLAY_ID = 'ks-opening-modal-overlay';
  const SHELL_CLOSE_MARKER = '<!-- /ks-opening-shell -->';
  const CHAT_META_CONFIG_KEY = 'ks_opening_config_v1';
  const STORAGE_DRAFT_PREFIX = 'kinder-surprise:opening:draft:v1:';
  const STORAGE_LAST_CONFIG_KEY = 'kinder-surprise:opening:last-config:v1';
  const STORAGE_PRESETS_KEY = 'kinder-surprise:opening:presets:v1';

  const PROTAGONIST_MODES = Object.freeze([
    Object.freeze({
      value: '存在且顶替',
      label: '存在且顶替',
      shortLabel: '顶替原位',
      desc: '以你的原创角色承接原著核心剧情位，原作同伴正常互动，避免剧情重心冲突。',
    }),
    Object.freeze({
      value: '扮演原著主角',
      label: '扮演原著主角',
      shortLabel: '扮演主角',
      desc: '直接扮演所选世界的原著预设主角本人，自动隐藏同名 NPC 条目并承接其人际圈。',
    }),
    Object.freeze({
      value: '存在且不顶替',
      label: '存在且不顶替',
      shortLabel: '并行共存',
      desc: '原著主角保留在原本位置，你以独立原创身份并行介入世界线，自由交汇。',
    }),
    Object.freeze({
      value: '不存在',
      label: '不存在',
      shortLabel: '主角缺席',
      desc: '该世界原著主角不登场，关键节点可由玩家或你指定的其他角色承担。',
    }),
  ]);

  const DEFAULT_AFFECTION_STAGES = Object.freeze([
    Object.freeze({
      min: -100,
      max: -91,
      name: '仇恨憎恶',
      attitude: '称呼：只以“敌人”指代；语气：压低声量、短句打断，句尾带明确拒绝；行为：当面阻止玩家同行，并在玩家靠近时举起武器；边界：玩家解释、示好或靠近时立即攻击或驱逐；变化原因：正文已经发生该角色认定玩家不可共存的敌对事件。',
    }),
    Object.freeze({
      min: -90,
      max: -71,
      name: '深恶痛绝',
      attitude: '称呼：只称“你”或以身份职务称呼；语气：语速放缓，回答前停顿后明确拒绝；行为：当面结束话题并离开，拒绝并排行动；边界：玩家单独接近或替该角色解释时立即制止；变化原因：正文已经发生该角色持续排斥玩家并拒绝和解的事件。',
    }),
    Object.freeze({
      min: -70,
      max: -51,
      name: '厌恶',
      attitude: '称呼：以身份或职务称呼玩家；语气：用短句回应，被打断时明显加重语气；行为：只处理必要事务，完成后立刻离开；边界：玩家谈私人话题或靠近时转身避开；变化原因：正文已经发生该角色对玩家形成稳定负面印象的事件。',
    }),
    Object.freeze({
      min: -50,
      max: -31,
      name: '反感',
      attitude: '称呼：以职位、种族或“你”称呼；语气：音量克制，先反问再作答，带明显怀疑；行为：只在任务需要时合作，并保持一臂以上距离；边界：玩家开亲密玩笑或越界提问时直接拒绝；变化原因：正文已经发生让该角色对玩家产生明确戒心的事件。',
    }),
    Object.freeze({
      min: -30,
      max: -11,
      name: '冷淡',
      attitude: '称呼：直呼玩家姓名；语气：平稳短句，回应后不主动续话；行为：只回答必要问题，不主动分享自己的计划；边界：玩家追问私人经历或依赖关系时结束话题；变化原因：正文尚未发生足以让该角色主动拉近距离的事件。',
    }),
    Object.freeze({
      min: -10,
      max: 10,
      name: '陌生',
      attitude: '称呼：只称“你”；语气：音量正常，问题简短，回答留有停顿；行为：只在当前场合需要时交流，不透露私人安排；边界：玩家询问私密信息或提出同行时先确认理由；变化原因：正文已经发生该角色与玩家首次正式接触的事件。',
    }),
    Object.freeze({
      min: 11,
      max: 30,
      name: '留意',
      attitude: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
    }),
    Object.freeze({
      min: 31,
      max: 50,
      name: '熟知',
      attitude: '称呼：直呼玩家姓名；语气：自然对话，遇到分歧时直接指出；行为：主动分享一项与当前任务有关的计划，并邀请玩家合作；边界：玩家替该角色做决定时当面拒绝；变化原因：正文已经发生双方多次可靠合作并建立基本信任的事件。',
    }),
    Object.freeze({
      min: 51,
      max: 70,
      name: '友善',
      attitude: '称呼：直呼玩家姓名；语气：语速放松，开心时加重尾音，不满时直接说明；行为：主动询问玩家状况，并在任务中先照顾玩家；边界：玩家越权替该角色承诺或索取时明确拒绝；变化原因：正文已经发生玩家稳定支持并成为可信伙伴的事件。',
    }),
    Object.freeze({
      min: 71,
      max: 90,
      name: '亲近',
      attitude: '称呼：直呼玩家姓名；语气：在普通对话中直接说出高兴、担心或不满，不再用客套话遮掩；行为：主动要求同行，遇险时先确认玩家安全；边界：玩家刻意疏远或试探感情时当场追问；变化原因：正文已经发生双方形成稳定特殊羁绊的事件。',
    }),
    Object.freeze({
      min: 91,
      max: 100,
      name: '亲密',
      attitude: '称呼：直呼玩家姓名；语气：用贴近的低声或放松笑声表达关心，也能直接说出害怕失去对方；行为：主动提出共同计划，遇到危险时优先拉回玩家；边界：玩家伤害或背叛时停止亲近，当面质问并拉开距离；变化原因：正文已经发生双方长期互相扶持并确认特殊关系的事件。',
    }),
  ]);

  const DEFAULT_TRUST_STAGES = Object.freeze([
    Object.freeze({ min: 0, max: 19, name: '戒备观望' }),
    Object.freeze({ min: 20, max: 39, name: '有限协作' }),
    Object.freeze({ min: 40, max: 59, name: '可靠同伴' }),
    Object.freeze({ min: 60, max: 79, name: '深度信赖' }),
    Object.freeze({ min: 80, max: 94, name: '生死相托' }),
    Object.freeze({ min: 95, max: 100, name: '绝对托付' }),
  ]);

  const COMBAT_TIERS = Object.freeze({
    T0: 'T0 星球灭绝级',
    T1: 'T1 文明覆灭级',
    T2: 'T2 城市毁灭级',
    T3: 'T3 战场王牌级',
    T4: 'T4 常规战斗级',
    T5: 'T5 准战斗级',
    T6: 'T6 无战力级',
    T7: 'T7 微弱战力级',
  });

  const ATTITUDE_FORMAT_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

  const DEFAULT_FALLBACK_REGISTRY = Object.freeze({
    meta: Object.freeze({
      cardName: 'KinderSurprise',
      version: CARD_VERSION,
      worldbookName: 'KinderSurprise',
      namespace: 'ks',
      defaultMoney: 1500,
      defaultWorldId: 'silver-palace',
      terminalTitleFallback: '通讯终端',
      gachaAppTitle: '跨界结缘',
      defaultCurrencyName: '货币',
      defaultGachaTokenName: '跨界信标',
    }),
    worldList: Object.freeze([
      Object.freeze({
        id: 'silver-palace',
        name: '白银之城',
        shortName: '白银之城',
        version: '白银之城 / 公测 1.0',
        tagline: '液态白银与十二街区的维多利亚悬疑侦探都市',
        themeColor: '#94a3b8',
        accentColor: '#e2e8f0',
        idPrefix: 'SP',
        defaultChapter: 1,
        maxChapters: 3,
        terminalTitle: '白银讯机',
        sceneUrl: '',
        chapters: Object.freeze([
          Object.freeze({
            num: 1,
            id: 'SP-C01',
            title: '序章 浮行之宫授勋遇袭案',
            wbId: 200,
            defaultTime: '三年前 · 浮行之宫授勋日 19:30',
            defaultLocation: Object.freeze({
              id: 'SP-LOC-001',
              name: '白银城-浮行之宫-授勋大厅',
            }),
            summary: '三年前〈高点〉，双子侦探在浮行之宫授勋典礼遭遇突发袭击。',
          }),
        ]),
        defaultLocation: Object.freeze({
          id: 'SP-LOC-001',
          name: '白银城-浮行之宫-授勋大厅',
        }),
        defaultTime: '三年前 · 浮行之宫授勋日 19:30',
        currency: Object.freeze({
          primaryName: '盎司',
          primarySymbol: 'Oz',
          specialCurrencies: Object.freeze([
            Object.freeze({ id: 'cross_beacon', name: '跨界信标', defaultAmount: 10 }),
          ]),
        }),
        protagonists: Object.freeze([
          Object.freeze({
            id: 'SP-CHAR-MUNIN-001',
            worldId: 'silver-palace',
            isCanon: true,
            charId: 'SP-CHAR-MUNIN-001',
            exclusiveTwinId: 'SP-CHAR-HUGIN-001',
            twinRole: 'sister',
            name: '雾宁',
            defaultName: '雾宁',
            roleLabel: '双子侦探·姐姐',
            gender: '女',
            age: 20,
            race: '人类',
            faction: '数探事务所',
            origin: '白银城·双子侦探',
            personality: '冷静敏锐、逻辑缜密、行动果断，重视兄妹羁绊与案件真相',
            goal: '查明浮行之宫授勋遇袭案与白银城液态白银异变背后的真相',
            summary: '白银城莫格街数探事务所双子侦探中的姐姐，常年与弟弟海基搭档勘破奇案。',
            publicCodename: '双子侦探·姐',
            publicIdentityTag: '数探事务所侦探',
            avatarCrop: 'headshot',
            starterEquipment: Object.freeze([
              Object.freeze({ 显示名: '银雕左轮手枪', 品质: '精良', 类型: '装备', 位置: '随身佩枪', 描述: '数探事务所配发的银雕左轮，握柄刻有细密防滑纹。', 已装备: true }),
              Object.freeze({ 显示名: '渡鸦手杖剑', 品质: '精良', 类型: '装备', 位置: '右手武器', 描述: '暗藏细刃的黑木手杖，兼顾仪态与近身防卫。', 已装备: true }),
            ]),
            starterBag: Object.freeze([
              Object.freeze({ 显示名: '便携液态白银反应釜', 品质: '精良', 类型: '道具', 位置: '随身背包', 描述: '用于现场检定液态白银残留与异常反应的便携仪器。' }),
              Object.freeze({ 显示名: '莫格街证物袋', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '内含放大镜、密封证物纸袋与炭笔勘查册。' }),
            ]),
            appearance: Object.freeze({
              外貌: '银灰长发与清澈冷静双眸的维多利亚青年女侦探',
              上装: '深色修身双排扣侦探大衣配白色立领衬衫与银扣领结',
              下装: '利落长裤与深棕系带短靴',
              饰品: '怀表与银质侦探徽章',
              其他: '随身携带案件笔记与便携探查工具',
            }),
          }),
          Object.freeze({
            id: 'SP-CHAR-HUGIN-001',
            worldId: 'silver-palace',
            isCanon: true,
            charId: 'SP-CHAR-HUGIN-001',
            exclusiveTwinId: 'SP-CHAR-MUNIN-001',
            twinRole: 'brother',
            name: '海基',
            defaultName: '海基',
            roleLabel: '双子侦探·弟弟',
            gender: '男',
            age: 20,
            race: '人类',
            faction: '数探事务所',
            origin: '白银城·双子侦探',
            personality: '沉着观察力强、务实护短，擅长现场勘查与协防断后',
            goal: '协助查明浮行之宫授勋遇袭案真相，守护事务所与白银城日常',
            summary: '白银城莫格街数探事务所双子侦探中的弟弟，沉稳务实，与姐姐雾宁配合默契。',
            publicCodename: '双子侦探·弟',
            publicIdentityTag: '数探事务所侦探',
            avatarCrop: 'headshot',
            starterEquipment: Object.freeze([
              Object.freeze({ 显示名: '双管防身左轮', 品质: '精良', 类型: '装备', 位置: '随身佩枪', 描述: '海基惯用的短管左轮，出枪干脆利落。', 已装备: true }),
              Object.freeze({ 显示名: '铜框单片勘查镜', 品质: '精良', 类型: '装备', 位置: '饰品栏', 描述: '可切换焦距观察微痕与液银结晶的单片眼镜。', 已装备: true }),
            ]),
            starterBag: Object.freeze([
              Object.freeze({ 显示名: '便携重力反应釜', 品质: '精良', 类型: '道具', 位置: '随身背包', 描述: '常备于风衣内袋的重力属性便携反应釜。' }),
              Object.freeze({ 显示名: '现场勘查记录本', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '密密麻麻记着线索草图与街区人脉联络方式。' }),
            ]),
            appearance: Object.freeze({
              外貌: '银灰短发与锐利沉稳眼眸的维多利亚青年男侦探',
              上装: '深色长款侦探风衣配马甲与浅色衬衫',
              下装: '深色修身西裤与皮质短靴',
              饰品: '银质袖扣与侦探胸徽',
              其他: '随身携带左轮配械与勘查记录本',
            }),
          }),
        ]),
      }),
    ]),
    characters: Object.freeze({
      'SP-CHAR-MUNIN-001': Object.freeze({
        id: 'SP-CHAR-MUNIN-001',
        worldId: 'silver-palace',
        name: '雾宁',
        codename: '双子侦探·姐',
        gender: '女',
        wbProId: 220,
        wbLiteId: 221,
        multiForm: false,
        defaultForm: '',
        forms: Object.freeze([]),
        exclusiveTwinId: 'SP-CHAR-HUGIN-001',
        faction: '数探事务所',
        tier: 'T4 常规战斗级·高阶',
        initialAffection: 25,
        initialTrust: 40,
        protectedDesire: false,
        defaultPresence: true,
        avatarBg: '#475569',
        monogram: '雾',
        summary: '白银城数探事务所双子侦探姐姐，推理缜密且临场冷静。',
      }),
      'SP-CHAR-HUGIN-001': Object.freeze({
        id: 'SP-CHAR-HUGIN-001',
        worldId: 'silver-palace',
        name: '海基',
        codename: '双子侦探·弟',
        gender: '男',
        wbProId: 222,
        wbLiteId: 223,
        multiForm: false,
        defaultForm: '',
        forms: Object.freeze([]),
        exclusiveTwinId: 'SP-CHAR-MUNIN-001',
        faction: '数探事务所',
        tier: 'T4 常规战斗级·高阶',
        initialAffection: 25,
        initialTrust: 40,
        protectedDesire: false,
        defaultPresence: false,
        avatarBg: '#334155',
        monogram: '海',
        summary: '白银城数探事务所双子侦探弟弟，务实冷静，擅长现场侦察。',
      }),
    }),
    affectionStages: DEFAULT_AFFECTION_STAGES,
    trustStages: DEFAULT_TRUST_STAGES,
  });

  const REGISTRY = (typeof KS_REGISTRY !== 'undefined' && KS_REGISTRY && typeof KS_REGISTRY === 'object')
    ? KS_REGISTRY
    : (HOST && HOST.__KS_REGISTRY__ && typeof HOST.__KS_REGISTRY__ === 'object'
      ? HOST.__KS_REGISTRY__
      : (globalThis.__KS_REGISTRY__ && typeof globalThis.__KS_REGISTRY__ === 'object'
        ? globalThis.__KS_REGISTRY__
        : DEFAULT_FALLBACK_REGISTRY));

  try {
    if (HOST && !HOST.__KS_REGISTRY__) HOST.__KS_REGISTRY__ = REGISTRY;
  } catch {
    // Read-only host environments can safely skip exposing the registry cache.
  }

  // ---------------------------------------------------------------------------
  // 2. General Utilities & Safe Registry Accessors
  // ---------------------------------------------------------------------------
  function safeText(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function clampInt(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, Math.trunc(num)));
  }

  function cloneJson(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }

  function nowIso() {
    try {
      return new Date().toISOString();
    } catch {
      return '';
    }
  }

  function pad2(num) {
    return String(Math.max(0, Math.trunc(Number(num) || 0))).padStart(2, '0');
  }

  function escapeHtmlText(value) {
    return safeText(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stringifyStringRecord(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([key, value]) => {
      const k = safeText(key).trim();
      if (!k || value === undefined || value === null) return;
      out[k] = typeof value === 'string' ? value : String(value);
    });
    return out;
  }

  function getRegistryMeta() {
    const m = REGISTRY.meta || REGISTRY.KS_META || {};
    return {
      cardName: safeText(m.cardName || 'KinderSurprise'),
      version: safeText(m.version || CARD_VERSION),
      worldbookName: safeText(m.worldbookName || 'KinderSurprise'),
      namespace: safeText(m.namespace || 'ks'),
      defaultWorldId: safeText(m.defaultWorldId || 'silver-palace'),
      terminalTitleFallback: safeText(m.terminalTitleFallback || '通讯终端'),
      gachaAppTitle: safeText(m.gachaAppTitle || '跨界结缘'),
      defaultCurrencyName: safeText(m.defaultCurrencyName || '货币'),
      defaultGachaTokenName: safeText(m.defaultGachaTokenName || '跨界信标'),
      defaultMoney: Number.isFinite(Number(m.defaultMoney))
        ? Math.max(0, Math.round(Number(m.defaultMoney)))
        : 1500,
    };
  }

  function resolvePortraitUrlSafe(charId, formName = '', explicitUrl = '') {
    const id = safeText(charId).trim();
    if (id && typeof getCharacterPortraitUrl === 'function') {
      try {
        const resolved = safeText(getCharacterPortraitUrl(id, formName, REGISTRY)).trim();
        if (resolved) return resolved;
      } catch {}
    }
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    if (ch && typeof ch === 'object') {
      if (formName && ch.formPortraits && typeof ch.formPortraits === 'object' && ch.formPortraits[formName]) {
        const mapped = safeText(ch.formPortraits[formName]).trim();
        if (mapped) return mapped;
      }
      const direct = safeText(ch.portraitUrl || ch.avatarUrl || '').trim();
      if (direct) return direct;
    }
    return safeText(explicitUrl).trim();
  }

  function resolveAvatarCropSafe(charId, explicitCrop = '') {
    const id = safeText(charId).trim();
    if (id && typeof getCharacterAvatarCrop === 'function') {
      try {
        const crop = safeText(getCharacterAvatarCrop(id, REGISTRY)).trim();
        if (crop === 'fullbody' || crop === 'headshot') return crop;
      } catch {}
    }
    const direct = safeText(explicitCrop).trim();
    if (direct === 'fullbody' || direct === 'headshot') return direct;
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    if (ch && ch.avatarCrop === 'fullbody') return 'fullbody';
    return 'headshot';
  }

  function attachSafeDualImage(imgEl, primaryUrl, options = {}) {
    const url = safeText(primaryUrl).trim();
    if (!imgEl || !url) {
      if (imgEl && imgEl.style) imgEl.style.display = 'none';
      if (imgEl) imgEl.hidden = true;
      if (typeof options.onAllFailed === 'function') options.onAllFailed(imgEl);
      return false;
    }
    if (typeof attachDualDomainImage === 'function') {
      try {
        const handle = attachDualDomainImage(imgEl, url, { hostRef: HOST, ...options });
        if (handle && typeof handle.cleanup === 'function') {
          uiDisposers.push(handle.cleanup);
        }
        return true;
      } catch {}
    }
    const handleFail = () => {
      if (imgEl.style) imgEl.style.display = 'none';
      imgEl.hidden = true;
      if (imgEl.dataset) imgEl.dataset.ksMediaState = 'monogram';
      if (typeof options.onAllFailed === 'function') options.onAllFailed(imgEl);
    };
    onUi(imgEl, 'error', handleFail, { once: true });
    imgEl.src = url;
    return true;
  }

  function resolveDefaultChapterNum(world) {
    const chapters = getWorldChapters(world);
    const preferred = clampInt(world?.defaultChapter, 1, 999, chapters[0].num);
    return chapters.some(c => c.num === preferred) ? preferred : chapters[0].num;
  }

  function getWorldList() {
    const list = Array.isArray(REGISTRY.worldList)
      ? REGISTRY.worldList
      : (Array.isArray(REGISTRY.KS_WORLD_LIST)
        ? REGISTRY.KS_WORLD_LIST
        : Object.values(REGISTRY.worlds || REGISTRY.KS_WORLDS || {}));
    if (list.length > 0) return list;
    return DEFAULT_FALLBACK_REGISTRY.worldList;
  }

  function getWorldById(worldId) {
    const worlds = getWorldList();
    const key = safeText(worldId).trim();
    if (key) {
      const direct = (REGISTRY.worlds && REGISTRY.worlds[key])
        || (REGISTRY.KS_WORLDS && REGISTRY.KS_WORLDS[key])
        || worlds.find(item => item && item.id === key);
      if (direct) return direct;
    }
    return worlds[0] || DEFAULT_FALLBACK_REGISTRY.worldList[0];
  }

  function getWorldChapters(world) {
    const raw = Array.isArray(world?.chapters) ? world.chapters : [];
    if (!raw.length) {
      const loc = normalizeWorldLocation(world?.defaultLocation, `${world?.name || '起点'}-初始区域`);
      return [{
        num: 1,
        id: `${safeText(world?.idPrefix || world?.id || 'WORLD').toUpperCase()}-C01`,
        title: '第一章 启程',
        wbId: null,
        defaultLocation: loc,
        defaultTime: safeText(world?.defaultTime || '').trim(),
        stage: '',
        summary: safeText(world?.tagline || '从起点展开新的故事。'),
      }];
    }
    return raw.map((ch, index) => {
      const num = clampInt(ch?.num ?? ch?.chapter ?? (index + 1), 1, 999, index + 1);
      const loc = normalizeWorldLocation(
        ch?.defaultLocation ?? ch?.location ?? world?.defaultLocation,
        `${world?.name || '世界'}-第${num}章起点`,
      );
      return {
        num,
        id: safeText(ch?.id || `${safeText(world?.idPrefix || world?.id || 'W').toUpperCase()}-C${pad2(num)}`),
        title: safeText(ch?.title || ch?.name || `第 ${num} 章`),
        wbId: ch?.wbId ?? null,
        stage: safeText(ch?.stage || '').trim(),
        defaultLocation: loc,
        defaultTime: safeText(ch?.defaultTime || ch?.timePoint || world?.defaultTime || '').trim(),
        summary: safeText(ch?.summary || ''),
      };
    });
  }

  function normalizeWorldLocation(loc, fallbackName) {
    if (loc && typeof loc === 'object') {
      return {
        id: safeText(loc.id || ''),
        name: safeText(loc.name || loc.显示名 || fallbackName || '初始地点'),
      };
    }
    const text = safeText(loc).trim();
    return {
      id: '',
      name: text || safeText(fallbackName || '初始地点'),
    };
  }

  function getWorldCurrency(world) {
    const meta = getRegistryMeta();
    const raw = world?.currency
      || (REGISTRY.currencies?.byWorld && REGISTRY.currencies.byWorld[world?.id])
      || (REGISTRY.currencies && REGISTRY.currencies[world?.id])
      || {};
    const specials = Array.isArray(raw.specialCurrencies) ? raw.specialCurrencies : [];
    return {
      primaryName: safeText(raw.primaryName || meta.defaultCurrencyName || '货币'),
      primarySymbol: safeText(raw.primarySymbol || 'CR'),
      specialCurrencies: specials.map(item => ({
        id: safeText(item?.id || item?.key || '').trim(),
        name: safeText(item?.name || item?.label || item?.id || '').trim(),
        defaultAmount: clampInt(item?.defaultAmount, 0, 999999999, 0),
      })).filter(item => item.id),
    };
  }

  function normalizeFormName(rawForm) {
    if (typeof rawForm === 'string') return rawForm.trim();
    if (rawForm && typeof rawForm === 'object') {
      return safeText(rawForm.displayName || rawForm.label || rawForm.name || rawForm.shortLabel || rawForm.formId || rawForm.id).trim();
    }
    return '';
  }

  function normalizeCharForms(charDef) {
    if (!charDef) return [];
    const raw = charDef.forms;
    let list = [];
    if (Array.isArray(raw)) {
      list = raw.map(normalizeFormName).filter(Boolean);
    } else if (raw && typeof raw === 'object') {
      list = Object.values(raw).map(normalizeFormName).filter(Boolean);
    }
    return [...new Set(list)];
  }

  function resolveCanonicalFormName(charDef, requestedForm) {
    const forms = normalizeCharForms(charDef);
    const req = safeText(requestedForm).trim();
    if (req) {
      if (forms.includes(req)) return req;
      if (charDef?.forms && typeof charDef.forms === 'object' && !Array.isArray(charDef.forms)) {
        const byKey = charDef.forms[req];
        const canonical = normalizeFormName(byKey);
        if (canonical) return canonical;
      }
      if (!forms.length) return req;
    }
    const defForm = safeText(charDef?.defaultForm || charDef?.defaultFormName || '').trim();
    if (defForm) {
      if (forms.includes(defForm)) return defForm;
      if (charDef?.forms && typeof charDef.forms === 'object' && !Array.isArray(charDef.forms)) {
        const canonical = normalizeFormName(charDef.forms[defForm]);
        if (canonical) return canonical;
      }
      if (!forms.length) return defForm;
    }
    return forms[0] || '';
  }

  const INTERNAL_ROLE_TAG_RE = /^(?:详略配对|单详条目|单详档|详\+略双档|双形态|多形态|多马甲|凶手|暗影庭园盟主|前瞻席位|前瞻角色|教团|主角|5★限定|5★|4★|SSR|SR|R)$/i;
  const BANNED_PLAYER_TAG_SUBSTR_RE = /详略配对|单详条目|前四幕严禁|后期登基|Route\s*A|双子严格互斥|燃烧属性谐振输出/i;

  function sanitizePlayerRoleTags(rawTags, buildTags) {
    if (!Array.isArray(rawTags)) return [];
    const buildSet = new Set(Array.isArray(buildTags) ? buildTags.map(t => safeText(t).trim()) : []);
    return rawTags
      .map(t => safeText(t).trim())
      .filter(t => t && !buildSet.has(t) && !INTERNAL_ROLE_TAG_RE.test(t) && !BANNED_PLAYER_TAG_SUBSTR_RE.test(t));
  }

  function normalizeFormUnlockChapters(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([formName, chNum]) => {
      const k = safeText(formName).trim();
      const n = Number(chNum);
      if (k && Number.isFinite(n) && n >= 1) {
        out[k] = Math.trunc(n);
      }
    });
    return out;
  }

  function normalizePresenceByChapter(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([chKey, flag]) => {
      const n = Number(chKey);
      if (Number.isFinite(n) && n >= 1) {
        out[Math.trunc(n)] = Boolean(flag);
      }
    });
    return out;
  }

  function normalizeCharacterDef(idKey, raw, fallbackWorldId = '') {
    if (!raw || typeof raw !== 'object') return null;
    const id = safeText(raw.id || raw.roleId || idKey).trim();
    if (!id) return null;
    const forms = normalizeCharForms(raw);
    const inferredWorld = safeText(raw.worldId || fallbackWorldId || '').trim() || inferWorldIdFromCharId(id);
    const cleanRoleTags = sanitizePlayerRoleTags(raw.roleTags, raw.buildTags);
    const roleTagStr = cleanRoleTags.join(' / ');
    const publicCodename = safeText(raw.publicCodename || '').trim();
    const publicIdentityTag = safeText(raw.publicIdentityTag || '').trim();
    const deadNum = (raw.deadFromChapter !== undefined && raw.deadFromChapter !== null && raw.deadFromChapter !== '')
      ? Number(raw.deadFromChapter)
      : NaN;
    return {
      id,
      worldId: inferredWorld,
      name: safeText(raw.displayName || raw.name || id).trim(),
      publicCodename,
      publicIdentityTag,
      openingDisplayName: safeText(raw.openingDisplayName || '').trim(),
      openingTagline: safeText(raw.openingTagline || '').trim(),
      openingSummary: safeText(raw.openingSummary || '').trim(),
      phoneGreeting: safeText(raw.phoneGreeting || '').trim(),
      codename: safeText(raw.codename || raw.codeName || raw.title || '').trim(),
      roleLabel: safeText(publicIdentityTag || raw.roleLabel || roleTagStr || raw.faction || '同行伙伴').trim(),
      gender: safeText(raw.gender || '').trim(),
      faction: safeText(raw.faction || '').trim(),
      tier: normalizeCombatTier(raw.tier || raw.combatPower || 'T4 常规战斗级·中阶'),
      wbProId: raw.wbProId ?? null,
      wbLiteId: raw.wbLiteId ?? null,
      multiForm: Boolean(raw.multiForm || forms.length > 1),
      defaultForm: resolveCanonicalFormName(raw, raw.defaultForm),
      forms,
      formUnlockChapters: normalizeFormUnlockChapters(raw.formUnlockChapters),
      presenceByChapter: normalizePresenceByChapter(raw.presenceByChapter),
      deadFromChapter: Number.isFinite(deadNum) && deadNum >= 1 ? Math.trunc(deadNum) : null,
      avatarCrop: safeText(raw.avatarCrop || 'headshot').trim() === 'fullbody' ? 'fullbody' : 'headshot',
      initialAffection: clampInt(raw.initialAffection ?? raw.starterDefaults?.affection, -100, 100, 20),
      initialTrust: clampInt(raw.initialTrust ?? raw.starterDefaults?.trust, 0, 100, 30),
      protectedDesire: Boolean(raw.protectedDesire),
      defaultDisabled: Boolean(raw.defaultDisabled),
      defaultPresence: raw.defaultPresence !== undefined ? Boolean(raw.defaultPresence) : undefined,
      exclusiveTwinId: safeText(raw.exclusiveTwinId || '').trim(),
      portraitUrl: safeText(raw.portraitUrl || raw.avatarUrl || '').trim(),
      formPortraits: (raw.formPortraits && typeof raw.formPortraits === 'object' && !Array.isArray(raw.formPortraits))
        ? { ...raw.formPortraits }
        : {},
      avatarBg: safeCssColor(raw.avatarBg || raw.accentColor, '#475569'),
      monogram: safeText(raw.monogram || (raw.displayName || raw.name || id).slice(0, 1)).trim() || '?',
      summary: safeText(raw.summary || raw.intro || '').trim(),
      goal: safeText(raw.goal || '').trim(),
    };
  }

  function isCharDeadAtChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (isFreeMode || !ch) return false;
    return ch.deadFromChapter !== null && ch.deadFromChapter !== undefined && Number(chapterNum) >= ch.deadFromChapter;
  }

  function resolveDefaultPresenceForChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (!ch || ch.defaultDisabled) return false;
    if (isCharDeadAtChapter(ch, chapterNum, isFreeMode)) return false;
    const chInt = clampInt(chapterNum, 1, 999, 1);
    if (!isFreeMode && ch.presenceByChapter && Object.prototype.hasOwnProperty.call(ch.presenceByChapter, chInt)) {
      return Boolean(ch.presenceByChapter[chInt]);
    }
    return ch.defaultPresence !== undefined ? Boolean(ch.defaultPresence) : undefined;
  }

  function getUnlockedFormsForChapter(ch, chapterNum = 1, isFreeMode = false) {
    const allForms = normalizeCharForms(ch);
    if (isFreeMode || allForms.length <= 1) return allForms;
    const chInt = clampInt(chapterNum, 1, 999, 1);
    const unlockMap = ch?.formUnlockChapters;
    if (unlockMap && typeof unlockMap === 'object' && Object.keys(unlockMap).length > 0) {
      const unlocked = allForms.filter(formName => {
        const req = Number(unlockMap[formName]);
        return !Number.isFinite(req) || req <= chInt;
      });
      if (unlocked.length > 0) return unlocked;
      const fallback = resolveCanonicalFormName(ch, ch?.defaultForm);
      return fallback ? [fallback] : [allForms[0]];
    }
    const implicitMask = Boolean(ch?.openingDisplayName || ch?.openingTagline || (ch?.defaultForm && ch.defaultForm !== ch.name));
    if (implicitMask) {
      const fallback = resolveCanonicalFormName(ch, ch?.defaultForm);
      return fallback ? [fallback] : [allForms[0]];
    }
    return allForms;
  }

  function resolveOpeningCharPresentation(ch, isFreeMode = false, chapterNum = 1) {
    const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
    const hasExplicitMask = !isFreeMode && Boolean(
      ch?.openingDisplayName
      || ch?.openingTagline
      || ch?.openingSummary
      || (ch?.defaultForm && ch.defaultForm !== ch.name && unlockedForms.length <= 1),
    );
    const hasSpoilerMask = hasExplicitMask || (!isFreeMode && Boolean(
      ch?.publicCodename && ch?.codename && ch.publicCodename !== ch.codename,
    ));
    const openingName = safeText(
      (!isFreeMode && ch?.openingDisplayName)
      || (hasExplicitMask ? ch?.defaultForm : ch?.name)
      || ch?.name
      || ch?.id,
    ).trim();
    const codename = !isFreeMode
      ? safeText(ch?.publicCodename || (hasExplicitMask ? '' : ch?.codename) || '').trim()
      : safeText(ch?.codename || ch?.publicCodename || '').trim();
    const identityTag = !isFreeMode
      ? safeText(ch?.publicIdentityTag || ch?.openingTagline || ch?.faction || '同行伙伴').trim()
      : safeText(ch?.publicIdentityTag || ch?.roleLabel || ch?.faction || '同行伙伴').trim();
    const titleText = hasExplicitMask
      ? openingName
      : (codename && codename !== openingName ? `${openingName} · ${codename}` : openingName);
    const subLabel = !isFreeMode
      ? safeText(ch?.openingTagline || ch?.publicIdentityTag || ch?.faction || '自由身').trim()
      : safeText(ch?.publicIdentityTag || ch?.faction || '自由身').trim();
    const summaryText = hasExplicitMask
      ? safeText(ch?.openingSummary || '').trim()
      : safeText(ch?.summary || '').trim();
    const monogram = hasExplicitMask
      ? (openingName.slice(0, 1) || ch?.monogram || '?')
      : (ch?.monogram || openingName.slice(0, 1) || '?');
    const showFormSelector = unlockedForms.length > 1;
    return {
      hasSpoilerMask,
      hasExplicitMask,
      openingName,
      codename,
      identityTag,
      titleText,
      subLabel,
      summaryText,
      monogram,
      unlockedForms,
      showFormSelector,
    };
  }

  function inferWorldIdFromCharId(charId) {
    const prefix = safeText(charId).split('-')[0].toUpperCase();
    const worlds = getWorldList();
    const matched = worlds.find(w => safeText(w?.idPrefix || w?.id).toUpperCase() === prefix);
    return matched ? matched.id : (worlds[0]?.id || getRegistryMeta().defaultWorldId || 'silver-palace');
  }

  function getAllCharacters() {
    const byId = new Map();
    const regChars = REGISTRY.characters || REGISTRY.KS_CHARACTERS;
    if (Array.isArray(regChars)) {
      regChars.forEach(item => {
        const norm = normalizeCharacterDef(item?.id, item);
        if (norm) byId.set(norm.id, norm);
      });
    } else if (regChars && typeof regChars === 'object') {
      Object.entries(regChars).forEach(([key, item]) => {
        const norm = normalizeCharacterDef(key, item);
        if (norm) byId.set(norm.id, norm);
      });
    }
    getWorldList().forEach(world => {
      const wc = world?.characters;
      if (Array.isArray(wc)) {
        wc.forEach(item => {
          const norm = normalizeCharacterDef(item?.id, item, world.id);
          if (norm && !byId.has(norm.id)) byId.set(norm.id, norm);
        });
      } else if (wc && typeof wc === 'object') {
        Object.entries(wc).forEach(([key, item]) => {
          const norm = normalizeCharacterDef(key, item, world.id);
          if (norm && !byId.has(norm.id)) byId.set(norm.id, norm);
        });
      }
    });
    return [...byId.values()];
  }

  function getCharactersForView(worldId, isFreeMode, excludeCharId = '', chapterNum = 1) {
    const all = getAllCharacters();
    const excluded = safeText(excludeCharId).trim();
    return all.filter(ch => {
      if (excluded && ch.id === excluded) return false;
      if (isCharDeadAtChapter(ch, chapterNum, isFreeMode)) return false;
      if (isFreeMode) return true;
      return !ch.worldId || ch.worldId === worldId || ch.worldId === 'global' || ch.worldId === 'guest';
    });
  }

  function normalizeProtagonistPreset(item, fallbackId) {
    const isCustom = item.isCanon !== undefined
      ? !Boolean(item.isCanon)
      : (item.isCustom !== undefined ? Boolean(item.isCustom) : !item.charId);
    const appRaw = item.appearance;
    const appObj = (appRaw && typeof appRaw === 'object' && !Array.isArray(appRaw))
      ? {
        外貌: safeText(appRaw.外貌 || '').trim(),
        上装: safeText(appRaw.上装 || '').trim(),
        下装: safeText(appRaw.下装 || '').trim(),
        饰品: safeText(appRaw.饰品 || '').trim(),
        其他: safeText(appRaw.其他 || '').trim(),
      }
      : {
        外貌: safeText(appRaw || '').trim(),
        上装: safeText(item.outfitTop || '').trim(),
        下装: safeText(item.outfitBottom || '').trim(),
        饰品: safeText(item.outfitAccessory || '').trim(),
        其他: safeText(item.outfitOther || '').trim(),
      };
    const raceParts = [
      safeText(item.raceOrigin || '').trim(),
      !item.raceOrigin ? [safeText(item.race || '').trim(), safeText(item.faction || '').trim()].filter(Boolean).join(' · ') : '',
      !item.raceOrigin && !item.race ? safeText(item.origin || '').trim() : '',
    ].filter(Boolean);
    return {
      id: safeText(item.id || item.charId || fallbackId).trim(),
      charId: safeText(item.charId || (!isCustom ? item.id : '') || '').trim(),
      exclusiveTwinId: safeText(item.exclusiveTwinId || '').trim(),
      twinRole: safeText(item.twinRole || '').trim(),
      isPovPreset: Boolean(item.isPovPreset || item.povPreset),
      portraitUrl: safeText(item.portraitUrl || '').trim(),
      name: safeText(item.name || item.displayName || '原著主角').trim(),
      defaultName: safeText(item.defaultName || item.displayName || item.name || '').trim(),
      roleLabel: safeText(item.roleLabel || (isCustom ? '默认模板' : '原著主角')).trim(),
      isCustom,
      isCanon: !isCustom,
      gender: safeText(item.gender || item.pronoun || '未指定').trim(),
      age: clampInt(item.age, 0, 9999, 18),
      raceOrigin: raceParts[0] || '',
      faction: safeText(item.faction || '').trim(),
      personality: safeText(item.personality || '').trim(),
      appearance: appObj.外貌,
      outfitTop: appObj.上装,
      outfitBottom: appObj.下装,
      outfitAccessory: appObj.饰品,
      outfitOther: appObj.其他,
      goal: safeText(item.goal || '').trim(),
      summary: safeText(item.summary || item.originSummary || '').trim(),
      avatarCrop: safeText(item.avatarCrop || 'headshot').trim() === 'fullbody' ? 'fullbody' : 'headshot',
      starterEquipment: item.starterEquipment || null,
      starterBag: item.starterBag || null,
    };
  }

  function getWorldProtagonists(world) {
    const list = [];
    const rawWorldList = Array.isArray(world?.protagonists) ? world.protagonists : [];
    rawWorldList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      list.push(normalizeProtagonistPreset(item, `${world?.id || 'w'}-protag-${idx + 1}`));
    });
    if (!list.length) {
      const regProtags = REGISTRY.protagonists || REGISTRY.KS_PROTAGONISTS;
      const arr = Array.isArray(regProtags)
        ? regProtags
        : (regProtags && typeof regProtags === 'object'
          ? (Array.isArray(regProtags[world?.id]) ? regProtags[world.id] : Object.values(regProtags))
          : []);
      arr.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        if (item.worldId && world?.id && item.worldId !== world.id) return;
        list.push(normalizeProtagonistPreset(item, `${world?.id || 'w'}-protag-${idx + 1}`));
      });
    }
    return list;
  }

  function safeCssColor(value, fallback = '#38bdf8') {
    const text = safeText(value).trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(text)) return text;
    if (/^(?:rgb|hsl)a?\(\s*[0-9.,%\s]+\)$/.test(text)) return text;
    return fallback;
  }

  function getAffectionStages() {
    const list = REGISTRY.affectionStages || REGISTRY.KS_AFFECTION_STAGES;
    return Array.isArray(list) && list.length ? list : DEFAULT_AFFECTION_STAGES;
  }

  function getTrustStages() {
    const list = REGISTRY.trustStages || REGISTRY.KS_TRUST_STAGES;
    return Array.isArray(list) && list.length ? list : DEFAULT_TRUST_STAGES;
  }

  function affectionStageFor(value) {
    const score = clampInt(value, -100, 100, 0);
    const stages = getAffectionStages();
    for (let i = stages.length - 1; i >= 0; i--) {
      if (score >= Number(stages[i].min)) return stages[i];
    }
    return stages[5] || stages[0] || DEFAULT_AFFECTION_STAGES[5];
  }

  function trustStageFor(value) {
    const score = clampInt(value, 0, 100, 0);
    const stages = getTrustStages();
    return stages.find(s => score >= Number(s.min) && score <= Number(s.max))
      || stages[0]
      || DEFAULT_TRUST_STAGES[0];
  }

  function ensureValidFiveSegmentAttitude(candidate, fallbackAttitude) {
    const text = safeText(candidate).trim().replace(/\s+/g, ' ');
    if (ATTITUDE_FORMAT_RE.test(text)) return text;
    const fb = safeText(fallbackAttitude).trim().replace(/\s+/g, ' ');
    if (ATTITUDE_FORMAT_RE.test(fb)) return fb;
    return DEFAULT_AFFECTION_STAGES[6].attitude;
  }

  function normalizeCombatTier(value, fallback = 'T4 常规战斗级·中阶') {
    const text = safeText(value).trim();
    const explicit = text.match(/^T([0-7])(?=\s|·|$)/i);
    if (explicit) {
      const base = COMBAT_TIERS[`T${explicit[1]}`] || COMBAT_TIERS.T4;
      const rank = text.match(/·(初阶|中阶|高阶|巅峰)/)?.[1] || '中阶';
      return `${base}·${rank}`;
    }
    return fallback;
  }

  // ---------------------------------------------------------------------------
  // 3. Host Context, Unified Non-Blocking MVU Bridge & Storage Helpers
  // ---------------------------------------------------------------------------
  function liveContext() {
    try {
      return HOST?.SillyTavern?.getContext?.() || null;
    } catch {
      return null;
    }
  }

  function getHostUserName() {
    const ctx = liveContext();
    const raw = safeText(ctx?.name1 || HOST?.name1 || '').trim();
    if (raw && raw !== '{{user}}') return raw;
    return '旅人';
  }

  function getCurrentChatKey() {
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
    return safeText(
      meta?.chat_id
      || meta?.chatId
      || meta?.file_name
      || ctx?.chatId
      || ctx?.getCurrentChatId?.()
      || 'default',
    ).trim() || 'default';
  }

  function getStorage() {
    try {
      return HOST?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch {
      return null;
    }
  }

  function readStorageJson(key, fallback = null) {
    try {
      const storage = getStorage();
      if (!storage) return fallback;
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      const storage = getStorage();
      if (!storage) return;
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or sandbox restrictions.
    }
  }

  function removeStorageItem(key) {
    try {
      getStorage()?.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  }

  function createMinimalFallbackBridge() {
    const readMvuInstance = () => HOST?.Mvu || globalThis.Mvu || null;
    const readHostSlot = (opts = {}) => {
      const ctx = liveContext();
      if (opts.type === 'chat') {
        const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
        return meta?.variables?.stat_data ? meta.variables : null;
      }
      const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
      const idx = opts.message_id === 'latest' || opts.message_id === undefined
        ? Math.max(0, chat.length - 1)
        : Number(opts.message_id);
      const msg = chat[idx];
      if (!msg) return null;
      const swipe = Number(msg.swipe_id ?? 0);
      const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
      return slot?.stat_data ? slot : null;
    };
    return {
      __ksFallback: true,
      getMvuDataSafe(opts = { type: 'message', message_id: 0 }) {
        const mvuInst = readMvuInstance();
        try {
          if (mvuInst && typeof mvuInst.getMvuData === 'function') {
            const res = mvuInst.getMvuData(opts);
            if (res && typeof res === 'object' && res.stat_data) return res;
          }
        } catch {}
        const hostSlot = readHostSlot(opts);
        if (hostSlot) return hostSlot;
        return {
          __ksFallback: true,
          stat_data: createBlankStatData(),
          display_data: {},
          delta_data: {},
        };
      },
      async replaceMvuDataSafe(data, opts = { type: 'message', message_id: 0 }) {
        const cloned = cloneJson(data);
        if (cloned && typeof cloned === 'object') {
          delete cloned.__ksFallback;
          const prevSlot = readHostSlot(opts);
          if (prevSlot && typeof prevSlot === 'object') {
            if (cloned.initialized_lorebooks === undefined && prevSlot.initialized_lorebooks !== undefined) {
              cloned.initialized_lorebooks = cloneJson(prevSlot.initialized_lorebooks);
            }
            if (cloned.schema === undefined && prevSlot.schema !== undefined) {
              cloned.schema = cloneJson(prevSlot.schema);
            }
          }
        }
        const mvuInst = readMvuInstance();
        let wroteNative = false;
        try {
          if (mvuInst && typeof mvuInst.replaceMvuData === 'function') {
            await mvuInst.replaceMvuData(cloned, opts);
            wroteNative = true;
          }
        } catch {}
        const ctx = liveContext();
        if (opts.type === 'chat') {
          const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
          if (meta && typeof meta === 'object') meta.variables = cloned;
          ctx?.saveMetadataDebounced?.();
        } else {
          const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
          const idx = opts.message_id === 'latest' || opts.message_id === undefined
            ? Math.max(0, chat.length - 1)
            : Number(opts.message_id);
          const msg = chat[idx];
          if (msg) {
            const swipe = Number(msg.swipe_id ?? 0);
            if (!Array.isArray(msg.variables)) msg.variables = [];
            msg.variables[swipe] = cloned;
          }
          if (!wroteNative || opts.flush) {
            ctx?.saveChatDebounced?.();
          }
        }
        if (opts.flush) {
          await this.flushChatSave();
        }
        return true;
      },
      async flushChatSave() {
        const ctx = liveContext();
        try {
          if (typeof ctx?.saveChat === 'function') {
            await ctx.saveChat();
            return true;
          }
          if (typeof ctx?.saveChatDebounced === 'function') {
            ctx.saveChatDebounced();
            return true;
          }
        } catch {}
        return false;
      },
    };
  }

  let activeBridge = null;

  function ensureMvuBridge() {
    const installer = typeof installKsMvuHostBridge === 'function'
      ? installKsMvuHostBridge
      : (typeof HOST?.installKsMvuHostBridge === 'function'
        ? HOST.installKsMvuHostBridge
        : (typeof globalThis.installKsMvuHostBridge === 'function'
          ? globalThis.installKsMvuHostBridge
          : null));
    if (installer) {
      try {
        const installed = installer(HOST, {
          namespace: getRegistryMeta().namespace,
          createFallbackStatData: createBlankStatData,
        });
        if (installed && typeof installed.getMvuDataSafe === 'function') {
          activeBridge = installed;
          return activeBridge;
        }
      } catch (error) {
        console.warn('[KinderSurprise] Shared MVU bridge install warning:', error);
      }
    }
    if (HOST && HOST.__KS_MVU_BRIDGE__ && typeof HOST.__KS_MVU_BRIDGE__.getMvuDataSafe === 'function') {
      activeBridge = HOST.__KS_MVU_BRIDGE__;
      return activeBridge;
    }
    if (!activeBridge) {
      activeBridge = createMinimalFallbackBridge();
    }
    return activeBridge;
  }

  function createBlankStatData() {
    const meta = getRegistryMeta();
    const world = getWorldById(meta.defaultWorldId);
    const chapters = getWorldChapters(world);
    const defaultNum = resolveDefaultChapterNum(world);
    const chapter = chapters.find(c => c.num === defaultNum) || chapters[0];
    const multiCurrencies = buildInitialCurrencies(world);
    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: meta.version,
        身份锁定: false,
        最后更新: '',
        跨界嘉宾配置: {},
      },
      身份: {
        姓名: getHostUserName(),
        性别与代词: '未指定',
        年龄或外观年龄: 18,
        性格: '',
        种族或出身: '',
        语言口音与称呼偏好: '',
        身份来历: '原作世界本地人',
        阵营: '',
        生死状态: '存活',
        所在地点: chapter.defaultLocation.name,
        当前目标: '',
        开局设定摘要: '',
        外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        已知信息: {},
        当前关系标签: {},
      },
      世界: {
        作品ID: world.id,
        大版本: world.name || world.id,
        小版本: world.version || `${world.name || world.id} / v0.1`,
        章节号: chapter.num,
        章节名: chapter.title,
        地点: {
          id: chapter.defaultLocation.id,
          显示名: chapter.defaultLocation.name,
        },
        时间点: safeText(chapter.defaultTime || world.defaultTime || '0001-01-01 08:00'),
        模式: '主线',
      },
      剧情状态: {
        长期目标: '',
        当前事件: '',
        当前节点: '',
        下一节点: '',
        上一事件: '',
        上一节点: '',
        终止条件: '',
        章节可推进: false,
        章节推进依据: '',
        待处理事件: {},
        已完成角色事件: {},
        剧情触发器: {},
      },
      角色状态: {},
      持有: {
        金钱: meta.defaultMoney,
        多币种: multiCurrencies,
        资产: {},
        装备: {},
        背包: {},
        素材: {},
        _收支账本: [],
      },
      能力: {
        能力条目: {},
        当前限制: {},
      },
      世界线: {
        原著主角处理模式: '存在且顶替',
        是否是原著主角: false,
        扮演原著主角ID: '',
        关键事件承担者: '玩家',
        已发生世界线变化: {},
      },
      控制: {
        详细角色上限: 3,
        自由模式: false,
        散落地点: {},
        自由探索模式: false,
        后日谈模式: false,
        世界书条目覆盖: {},
        手动固定详细角色: {},
        跨作品启用: true,
        特殊角色情欲保护: true,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Lifecycle Resource Registry (zero leaks on hot-reload / pagehide)
  // ---------------------------------------------------------------------------
  let destroyed = false;
  let lockBusy = false;
  let activeRoot = null;
  let activeMount = null;
  let regexNoticeDismissed = false;
  let previewExpanded = false;
  let lockedPreviewExpanded = false;
  let depsPanelExpanded = null; // null = auto (collapsed when all ok, expanded if warnings)
  let lastOpeningPromptText = '';
  let activeToastMessage = '';
  let activeToastError = false;
  let toastTimerEntry = null;
  let activeModalClose = null;
  const disposers = [];
  const uiDisposers = [];
  const activeTimers = new Set();

  function addDisposer(fn) {
    if (typeof fn === 'function') disposers.push(fn);
  }

  function clearUiDisposers() {
    while (uiDisposers.length > 0) {
      const fn = uiDisposers.pop();
      try {
        fn();
      } catch {}
    }
  }

  function onUi(node, eventName, handler, options) {
    if (!node || typeof node.addEventListener !== 'function') return;
    node.addEventListener(eventName, handler, options);
    uiDisposers.push(() => {
      try {
        if (typeof node.removeEventListener === 'function') {
          node.removeEventListener(eventName, handler, options);
        }
      } catch {}
    });
  }

  function onGlobal(target, eventName, handler, options) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(eventName, handler, options);
    addDisposer(() => {
      try {
        if (typeof target.removeEventListener === 'function') {
          target.removeEventListener(eventName, handler, options);
        }
      } catch {}
    });
  }

  function bindHostEvent(eventName, handler) {
    if (!eventName) return;
    const eventOnFn = typeof eventOn === 'function'
      ? eventOn
      : (typeof HOST?.eventOn === 'function' ? HOST.eventOn : null);
    if (typeof eventOnFn !== 'function') return;
    try {
      const token = eventOnFn(eventName, handler);
      addDisposer(() => {
        try {
          if (typeof token === 'function') {
            token();
          } else if (token && typeof token.stop === 'function') {
            token.stop();
          } else if (typeof eventRemoveListener === 'function') {
            eventRemoveListener(eventName, handler);
          } else if (typeof HOST?.eventRemoveListener === 'function') {
            HOST.eventRemoveListener(eventName, handler);
          }
        } catch {}
      });
    } catch {}
  }

  function scheduleTimer(fn, delayMs) {
    if (destroyed) return null;
    const setTimerFn = typeof HOST?.setTimeout === 'function' ? HOST.setTimeout.bind(HOST) : setTimeout;
    const clearTimerFn = typeof HOST?.clearTimeout === 'function' ? HOST.clearTimeout.bind(HOST) : clearTimeout;
    const id = setTimerFn(() => {
      activeTimers.delete(entry);
      if (destroyed) return;
      try {
        fn();
      } catch (error) {
        console.warn('[KinderSurprise] Opening timer callback failed:', error);
      }
    }, delayMs);
    const entry = { id, clear: () => clearTimerFn(id) };
    activeTimers.add(entry);
    return entry;
  }

  function clearAllTimers() {
    activeTimers.forEach(entry => {
      try {
        entry.clear();
      } catch {}
    });
    activeTimers.clear();
  }

  // ---------------------------------------------------------------------------
  // 5. Draft & Runtime State Management
  // ---------------------------------------------------------------------------
  function buildDefaultCompanionsState(worldId, isFreeMode, chapterNum = 1) {
    const chars = getAllCharacters();
    const map = {};
    let pickedCount = 0;
    chars.forEach((ch, idx) => {
      const eligible = !ch.defaultDisabled && ch.worldId === worldId && !isCharDeadAtChapter(ch, chapterNum, isFreeMode);
      const resolvedPres = resolveDefaultPresenceForChapter(ch, chapterNum, isFreeMode);
      const defaultPres = eligible && (
        resolvedPres !== undefined
          ? Boolean(resolvedPres)
          : (idx === 0 && pickedCount === 0)
      );
      if (defaultPres) pickedCount += 1;
      const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
      const initForm = resolveCanonicalFormName(ch, ch.defaultForm);
      map[ch.id] = {
        present: defaultPres,
        form: unlockedForms.length && !unlockedForms.includes(initForm) ? unlockedForms[0] : initForm,
        affection: ch.initialAffection,
        trust: ch.initialTrust,
      };
    });
    return map;
  }

  function syncCompanionsForChapter(worldId, chapterNum, isFreeMode) {
    const chars = getAllCharacters().filter(c => c.worldId === worldId);
    chars.forEach(ch => {
      const prev = draft.companions[ch.id] || {
        present: false,
        form: resolveCanonicalFormName(ch, ch.defaultForm),
        affection: ch.initialAffection,
        trust: ch.initialTrust,
      };
      const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
      const nextForm = unlockedForms.length && !unlockedForms.includes(prev.form)
        ? unlockedForms[0]
        : prev.form;
      let nextPresent = Boolean(prev.present);
      if (isCharDeadAtChapter(ch, chapterNum, isFreeMode)) {
        nextPresent = false;
      } else if (!isFreeMode && ch.presenceByChapter && Object.prototype.hasOwnProperty.call(ch.presenceByChapter, chapterNum)) {
        nextPresent = Boolean(ch.presenceByChapter[chapterNum]);
      }
      draft.companions[ch.id] = {
        ...prev,
        present: nextPresent,
        form: nextForm,
      };
    });
  }

  function shouldAutoPairTwin(world, chapterNum = 1, isFreeMode = false) {
    if (isFreeMode) return true;
    return clampInt(chapterNum, 1, 999, 1) === 1;
  }

  function applyTwinSelectionRules(world, playedProtag) {
    if (!playedProtag || playedProtag.isCustom) return;
    const selfId = playedProtag.charId || playedProtag.id;
    if (selfId && draft.companions[selfId]) {
      draft.companions[selfId] = { ...draft.companions[selfId], present: false };
    }
    const twinId = safeText(playedProtag.exclusiveTwinId).trim();
    if (twinId) {
      const twinChar = getAllCharacters().find(c => c.id === twinId);
      const prev = draft.companions[twinId];
      const autoPair = shouldAutoPairTwin(world, draft.chapterNum, draft.playMode === 'free');
      draft.companions[twinId] = {
        present: autoPair,
        form: resolveCanonicalFormName(twinChar, prev?.form || twinChar?.defaultForm || ''),
        affection: clampInt(prev?.affection, -100, 100, twinChar?.initialAffection ?? 30),
        trust: clampInt(prev?.trust, 0, 100, twinChar?.initialTrust ?? 50),
      };
    }
  }

  function switchDraftWorld(nextWorld) {
    if (!nextWorld) return;
    const nextProtags = getWorldProtagonists(nextWorld);
    const nextCanon = nextProtags.find(p => p.isCanon) || nextProtags[0] || null;
    const nextChapterNum = resolveDefaultChapterNum(nextWorld);
    draft.worldId = nextWorld.id;
    draft.chapterNum = nextChapterNum;
    draft.location = '';
    draft.playedProtagonistId = nextCanon ? nextCanon.id : '';

    const isFreeMode = draft.playMode === 'free';
    syncCompanionsForChapter(nextWorld.id, nextChapterNum, isFreeMode);

    // Ensure the newly selected world has sensible default companions if none are selected yet.
    const nextWorldChars = getAllCharacters().filter(
      c => c.worldId === nextWorld.id && !c.defaultDisabled && !isCharDeadAtChapter(c, nextChapterNum, isFreeMode),
    );
    const hasSelectedInWorld = nextWorldChars.some(c => draft.companions[c.id]?.present);
    if (!hasSelectedInWorld && nextWorldChars.length > 0) {
      let anyMarked = false;
      nextWorldChars.forEach(ch => {
        if (resolveDefaultPresenceForChapter(ch, nextChapterNum, isFreeMode) === true) {
          draft.companions[ch.id] = {
            ...(draft.companions[ch.id] || {}),
            present: true,
            form: resolveCanonicalFormName(ch, draft.companions[ch.id]?.form || ch.defaultForm),
            affection: clampInt(draft.companions[ch.id]?.affection, -100, 100, ch.initialAffection),
            trust: clampInt(draft.companions[ch.id]?.trust, 0, 100, ch.initialTrust),
          };
          anyMarked = true;
        }
      });
      if (!anyMarked) {
        const first = nextWorldChars[0];
        draft.companions[first.id] = {
          ...(draft.companions[first.id] || {}),
          present: true,
          form: resolveCanonicalFormName(first, draft.companions[first.id]?.form || first.defaultForm),
          affection: clampInt(draft.companions[first.id]?.affection, -100, 100, first.initialAffection),
          trust: clampInt(draft.companions[first.id]?.trust, 0, 100, first.initialTrust),
        };
      }
    }

    if (draft.protagonistMode === '扮演原著主角' && nextCanon) {
      applyTwinSelectionRules(nextWorld, nextCanon);
    }
  }

  function normalizeCustomAbilities(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const name = safeText(entry.name ?? entry.名称).trim();
      const desc = safeText(entry.desc ?? entry.说明).trim();
      if (!keepBlankRows && !name && !desc) return;
      out.push({ name, desc });
    });
    return out;
  }

  function normalizeCustomItems(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const name = safeText(entry.name ?? entry.显示名 ?? entry.名称).trim();
      const qty = clampInt(entry.qty ?? entry.count ?? entry.数量, 1, 999999, 1);
      const desc = safeText(entry.desc ?? entry.描述 ?? entry.说明).trim();
      if (!keepBlankRows && !name && !desc) return;
      out.push({ name, qty, desc });
    });
    return out;
  }

  function normalizeCustomRelations(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const target = safeText(entry.target ?? entry.对象 ?? entry.name).trim();
      const desc = safeText(entry.desc ?? entry.说明 ?? entry.关系).trim();
      if (!keepBlankRows && !target && !desc) return;
      out.push({ target, desc });
    });
    return out;
  }

  function createDefaultDraft() {
    const defaultId = getRegistryMeta().defaultWorldId;
    const world = getWorldById(defaultId);
    const defaultChapterNum = resolveDefaultChapterNum(world);
    const protags = getWorldProtagonists(world);
    const canonProtag = protags.find(p => !p.isCustom) || protags[0] || null;
    return {
      worldId: world.id,
      playMode: 'mainline', // 'mainline' | 'free'
      chapterNum: defaultChapterNum,
      location: '',
      protagonistMode: '存在且顶替',
      playedProtagonistId: canonProtag ? canonProtag.id : '',
      keyEventBearer: '其他原作角色',
      playerName: getHostUserName(),
      gender: '未指定',
      age: 18,
      raceOrigin: '',
      faction: '',
      speechStyle: '',
      personality: '',
      appearance: '',
      outfitTop: '',
      outfitBottom: '',
      outfitAccessory: '',
      outfitOther: '',
      goal: '',
      summary: '',
      customOpeningScenario: '',
      customAbilities: [],
      customItems: [],
      customRelations: [],
      companions: buildDefaultCompanionsState(world.id, false, defaultChapterNum),
      crossWorldEnabled: true,
      specialDesireProtection: true,
      autoSendOpening: true,
      detailLimit: 3,
    };
  }

  function normalizeDraft(raw) {
    const base = createDefaultDraft();
    if (!raw || typeof raw !== 'object') return base;
    const world = getWorldById(raw.worldId || base.worldId);
    const chapters = getWorldChapters(world);
    const playMode = raw.playMode === 'free' ? 'free' : 'mainline';
    const validChapterNums = chapters.map(c => c.num);
    const defaultCh = resolveDefaultChapterNum(world);
    const reqChapter = clampInt(raw.chapterNum, 1, 999, defaultCh);
    const chapterNum = validChapterNums.includes(reqChapter) ? reqChapter : defaultCh;
    const validProtagModes = PROTAGONIST_MODES.map(m => m.value);
    const protagonistMode = validProtagModes.includes(raw.protagonistMode)
      ? raw.protagonistMode
      : base.protagonistMode;

    const protags = getWorldProtagonists(world);
    const fallbackProtag = protags.find(p => !p.isCustom) || protags[0] || null;
    const playedProtagonistId = protags.some(p => p.id === raw.playedProtagonistId)
      ? raw.playedProtagonistId
      : (fallbackProtag ? fallbackProtag.id : '');

    const rawCompanions = raw.companions && typeof raw.companions === 'object' ? raw.companions : {};
    const isFreeMode = playMode === 'free';
    const companions = {};
    getAllCharacters().forEach((ch, idx) => {
      const saved = rawCompanions[ch.id];
      const deadNow = isCharDeadAtChapter(ch, chapterNum, isFreeMode);
      const eligible = !ch.defaultDisabled && ch.worldId === world.id && !deadNow;
      const resolvedPres = resolveDefaultPresenceForChapter(ch, chapterNum, isFreeMode);
      const defaultPres = eligible && (
        resolvedPres !== undefined
          ? Boolean(resolvedPres)
          : (idx === 0)
      );
      const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
      const candidateForm = resolveCanonicalFormName(ch, saved?.form || ch.defaultForm);
      const safeForm = unlockedForms.length && !unlockedForms.includes(candidateForm)
        ? unlockedForms[0]
        : candidateForm;
      companions[ch.id] = {
        present: deadNow ? false : (saved && typeof saved === 'object' ? Boolean(saved.present) : defaultPres),
        form: safeForm,
        affection: clampInt(saved?.affection, -100, 100, ch.initialAffection),
        trust: clampInt(saved?.trust, 0, 100, ch.initialTrust),
      };
    });

    return {
      worldId: world.id,
      playMode,
      chapterNum,
      location: safeText(raw.location).trim(),
      protagonistMode,
      playedProtagonistId,
      keyEventBearer: safeText(raw.keyEventBearer || base.keyEventBearer).trim(),
      playerName: safeText(raw.playerName !== undefined ? raw.playerName : base.playerName),
      gender: safeText(raw.gender || base.gender).trim(),
      age: clampInt(raw.age, 0, 9999, base.age),
      raceOrigin: safeText(raw.raceOrigin).trim(),
      faction: safeText(raw.faction).trim(),
      speechStyle: safeText(raw.speechStyle).trim(),
      personality: safeText(raw.personality).trim(),
      appearance: safeText(raw.appearance).trim(),
      outfitTop: safeText(raw.outfitTop).trim(),
      outfitBottom: safeText(raw.outfitBottom).trim(),
      outfitAccessory: safeText(raw.outfitAccessory).trim(),
      outfitOther: safeText(raw.outfitOther).trim(),
      goal: safeText(raw.goal).trim(),
      summary: safeText(raw.summary).trim(),
      customOpeningScenario: safeText(raw.customOpeningScenario).trim(),
      customAbilities: normalizeCustomAbilities(raw.customAbilities, false),
      customItems: normalizeCustomItems(raw.customItems, false),
      customRelations: normalizeCustomRelations(raw.customRelations, false),
      companions,
      crossWorldEnabled: raw.crossWorldEnabled !== false,
      // D-09: strictly default to true unless explicitly false.
      specialDesireProtection: raw.specialDesireProtection !== false,
      autoSendOpening: raw.autoSendOpening !== false,
      detailLimit: clampInt(raw.detailLimit, 1, 8, 3),
    };
  }

  let draft = normalizeDraft(readStorageJson(`${STORAGE_DRAFT_PREFIX}${getCurrentChatKey()}`, null));
  let lastLockedSummary = null;

  function persistDraft() {
    writeStorageJson(`${STORAGE_DRAFT_PREFIX}${getCurrentChatKey()}`, draft);
  }

  // ---------------------------------------------------------------------------
  // 5.5 Multi-Slot Cross-Chat Preset Library & Last Opening Config Snapshot
  // ---------------------------------------------------------------------------
  function generatePresetId() {
    const rand = Math.random().toString(36).slice(2, 8);
    return `preset-${Date.now()}-${rand}`;
  }

  function readPresetStore() {
    const raw = readStorageJson(STORAGE_PRESETS_KEY, null);
    const list = Array.isArray(raw?.presets) ? raw.presets : [];
    const seen = new Set();
    const presets = [];
    list.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = safeText(item.id).trim() || `preset-migrated-${idx + 1}`;
      if (seen.has(id)) return;
      seen.add(id);
      const name = safeText(item.name).trim() || `开局预设 ${idx + 1}`;
      const normDraft = normalizeDraft(item.draft || item);
      presets.push({
        id,
        name: name.slice(0, 48),
        createdAt: safeText(item.createdAt || nowIso()),
        updatedAt: safeText(item.updatedAt || item.createdAt || nowIso()),
        draft: normDraft,
      });
    });
    let selectedPresetId = safeText(raw?.selectedPresetId).trim();
    if (selectedPresetId && !presets.some(p => p.id === selectedPresetId)) {
      selectedPresetId = presets[0]?.id || '';
    }
    return {
      schemaVersion: 1,
      selectedPresetId,
      presets,
    };
  }

  function writePresetStore(store) {
    const payload = {
      schemaVersion: 1,
      selectedPresetId: safeText(store?.selectedPresetId).trim(),
      presets: Array.isArray(store?.presets) ? store.presets : [],
    };
    writeStorageJson(STORAGE_PRESETS_KEY, payload);
    return payload;
  }

  function formatPresetOptionLabel(preset) {
    const d = preset?.draft || {};
    const w = getWorldById(d.worldId);
    const worldName = safeText(w?.name || d.worldId || '未知世界');
    const chapters = getWorldChapters(w);
    const ch = chapters.find(c => c.num === d.chapterNum) || chapters[0];
    const modePart = d.playMode === 'free'
      ? '自由模式'
      : safeText(ch?.title || `第 ${d.chapterNum || 1} 章`);
    return `${safeText(preset?.name || '未命名预设')} · ${worldName} · ${modePart}`;
  }

  function listPresets() {
    return cloneJson(readPresetStore());
  }

  function savePreset(name, sourceDraft = draft) {
    const cleanName = safeText(name).trim().slice(0, 48);
    if (!cleanName) return { ok: false, reason: '预设名称不能为空' };
    const store = readPresetStore();
    const stamp = nowIso();
    const preset = {
      id: generatePresetId(),
      name: cleanName,
      createdAt: stamp,
      updatedAt: stamp,
      draft: normalizeDraft(sourceDraft || draft),
    };
    store.presets.push(preset);
    store.selectedPresetId = preset.id;
    writePresetStore(store);
    return { ok: true, preset: cloneJson(preset), store: cloneJson(store) };
  }

  function overwritePreset(presetId = '', sourceDraft = draft) {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要覆盖的预设' };
    store.presets[idx] = {
      ...store.presets[idx],
      updatedAt: nowIso(),
      draft: normalizeDraft(sourceDraft || draft),
    };
    store.selectedPresetId = store.presets[idx].id;
    writePresetStore(store);
    return { ok: true, preset: cloneJson(store.presets[idx]), store: cloneJson(store) };
  }

  function renamePreset(presetId = '', newName = '') {
    const cleanName = safeText(newName).trim().slice(0, 48);
    if (!cleanName) return { ok: false, reason: '新的预设名称不能为空' };
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要重命名的预设' };
    store.presets[idx] = {
      ...store.presets[idx],
      name: cleanName,
      updatedAt: nowIso(),
    };
    writePresetStore(store);
    return { ok: true, preset: cloneJson(store.presets[idx]), store: cloneJson(store) };
  }

  function deletePreset(presetId = '') {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要删除的预设' };
    store.presets.splice(idx, 1);
    if (store.selectedPresetId === targetId) {
      store.selectedPresetId = store.presets[0]?.id || '';
    }
    writePresetStore(store);
    return { ok: true, deletedId: targetId, store: cloneJson(store) };
  }

  function applyPreset(presetId = '') {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const found = store.presets.find(p => p.id === targetId);
    if (!found) return { ok: false, reason: '未找到指定的预设' };
    store.selectedPresetId = found.id;
    writePresetStore(store);
    draft = normalizeDraft(found.draft);
    persistDraft();
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true, preset: cloneJson(found), draft: cloneJson(draft) };
  }

  function readLastConfigSnapshot() {
    const saved = readStorageJson(STORAGE_LAST_CONFIG_KEY, null);
    if (!saved || typeof saved !== 'object') return null;
    if (saved.draft && typeof saved.draft === 'object') return saved;
    if (saved.worldId || saved.playMode || saved.chapterNum) return saved;
    return null;
  }

  function hasLastConfigSnapshot() {
    return Boolean(readLastConfigSnapshot());
  }

  function applyLastConfig() {
    const saved = readLastConfigSnapshot();
    if (!saved) return { ok: false, reason: '暂无上次开局记录可套用' };
    const source = (saved.draft && typeof saved.draft === 'object')
      ? saved.draft
      : {
        worldId: saved.worldId,
        playMode: saved.playMode,
        chapterNum: saved.chapterNum,
        protagonistMode: saved.protagonistMode,
        playedProtagonistId: saved.playedProtagonistId,
        crossWorldEnabled: saved.crossWorldEnabled,
        specialDesireProtection: saved.specialDesireProtection,
        autoSendOpening: saved.autoSendOpening,
        detailLimit: saved.detailLimit,
        companions: saved.companions,
      };
    draft = normalizeDraft(source);
    persistDraft();
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true, draft: cloneJson(draft) };
  }

  function exportPresets(mode = 'all', presetId = '') {
    const store = readPresetStore();
    const stamp = nowIso();
    const meta = getRegistryMeta();
    let exportedList = [];
    if (mode === 'current') {
      const targetId = safeText(presetId).trim() || store.selectedPresetId;
      const found = store.presets.find(p => p.id === targetId);
      if (found) {
        exportedList = [cloneJson(found)];
      } else {
        const w = getWorldById(draft.worldId);
        exportedList = [{
          id: generatePresetId(),
          name: `${safeText(draft.playerName).trim() || '当前开局'} · ${safeText(w?.name || draft.worldId)}`,
          createdAt: stamp,
          updatedAt: stamp,
          draft: normalizeDraft(draft),
        }];
      }
    } else {
      exportedList = store.presets.length
        ? cloneJson(store.presets)
        : [{
          id: generatePresetId(),
          name: `${safeText(draft.playerName).trim() || '当前开局'}`,
          createdAt: stamp,
          updatedAt: stamp,
          draft: normalizeDraft(draft),
        }];
    }
    const payload = {
      format: 'kinder-surprise-opening-presets',
      schemaVersion: 1,
      appVersion: meta.version,
      exportedAt: stamp,
      presets: exportedList,
    };
    const dateTag = stamp.slice(0, 10) || 'backup';
    const filename = mode === 'current'
      ? `kinder-surprise-preset-${dateTag}.ks-opening-preset.json`
      : `kinder-surprise-presets-all-${dateTag}.ks-opening-preset.json`;
    return {
      ok: true,
      filename,
      payload,
      json: JSON.stringify(payload, null, 2),
    };
  }

  function importPresets(rawInput) {
    let parsed = rawInput;
    if (typeof rawInput === 'string') {
      try {
        parsed = JSON.parse(rawInput);
      } catch {
        return { ok: false, reason: '预设文件不是合法的 JSON 格式' };
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, reason: '预设文件内容为空或格式无效' };
    }

    let incomingItems = [];
    if (Array.isArray(parsed)) {
      incomingItems = parsed;
    } else if (Array.isArray(parsed.presets)) {
      incomingItems = parsed.presets;
    } else if (parsed.draft && typeof parsed.draft === 'object') {
      incomingItems = [parsed];
    } else if (parsed.worldId || parsed.playerName || parsed.playMode) {
      incomingItems = [{ name: parsed.name || '导入的开局预设', draft: parsed }];
    } else {
      return { ok: false, reason: '未在文件中找到可导入的开局预设条目' };
    }

    const store = readPresetStore();
    const existingIds = new Set(store.presets.map(p => p.id));
    const imported = [];
    const stamp = nowIso();

    incomingItems.slice(0, 50).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const rawDraft = (item.draft && typeof item.draft === 'object') ? item.draft : item;
      const cleanDraft = normalizeDraft(rawDraft);
      const rawName = safeText(item.name).trim() || `导入预设 ${idx + 1}`;
      let nextId = safeText(item.id).trim();
      if (!nextId || existingIds.has(nextId)) {
        nextId = generatePresetId();
      }
      existingIds.add(nextId);
      const entry = {
        id: nextId,
        name: rawName.slice(0, 48),
        createdAt: safeText(item.createdAt || stamp),
        updatedAt: stamp,
        draft: cleanDraft,
      };
      store.presets.push(entry);
      imported.push(entry);
    });

    if (!imported.length) {
      return { ok: false, reason: '文件中没有有效的开局预设条目' };
    }

    store.selectedPresetId = imported[0].id;
    writePresetStore(store);
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return {
      ok: true,
      importedCount: imported.length,
      presets: cloneJson(imported),
      store: cloneJson(store),
      message: '仅导入开局预设，不影响剧情进度',
    };
  }

  function triggerJsonDownload(filename, jsonText) {
    if (!DOC || !HOST) return false;
    try {
      const BlobCtor = HOST.Blob || globalThis.Blob;
      const UrlApi = HOST.URL || globalThis.URL;
      if (typeof BlobCtor !== 'function' || typeof UrlApi?.createObjectURL !== 'function') return false;
      const blob = new BlobCtor([jsonText], { type: 'application/json;charset=utf-8' });
      const url = UrlApi.createObjectURL(blob);
      const anchor = DOC.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      const parent = DOC.body || DOC.documentElement;
      if (parent && typeof parent.appendChild === 'function') parent.appendChild(anchor);
      if (typeof anchor.click === 'function') anchor.click();
      scheduleTimer(() => {
        removeNode(anchor);
        try {
          UrlApi.revokeObjectURL(url);
        } catch {}
      }, 1000);
      return true;
    } catch {
      return false;
    }
  }

  async function copyTextToClipboard(text) {
    const content = safeText(text);
    if (!content) return false;
    try {
      if (HOST?.navigator?.clipboard && typeof HOST.navigator.clipboard.writeText === 'function') {
        await HOST.navigator.clipboard.writeText(content);
        return true;
      }
    } catch {}
    try {
      if (typeof navigator !== 'undefined' && navigator?.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(content);
        return true;
      }
    } catch {}
    try {
      if (DOC && typeof DOC.createElement === 'function' && typeof DOC.execCommand === 'function') {
        const tmp = DOC.createElement('textarea');
        tmp.value = content;
        tmp.setAttribute('readonly', 'readonly');
        if (tmp.style) {
          tmp.style.position = 'fixed';
          tmp.style.top = '0';
          tmp.style.left = '-9999px';
          tmp.style.bottom = 'auto';
          tmp.style.height = '1vh';
        }
        (DOC.body || DOC.documentElement)?.appendChild(tmp);
        tmp.select?.();
        const ok = Boolean(DOC.execCommand('copy'));
        removeNode(tmp);
        return ok;
      }
    } catch {}
    return false;
  }

  // ---------------------------------------------------------------------------
  // 5.6 Natural Spoiler-Free Opening Prompt Builder
  // ---------------------------------------------------------------------------
  function buildOpeningPromptText(inputDraft = draft, finalStatData = null) {
    const d = normalizeDraft(inputDraft || draft);
    const stat = (finalStatData && typeof finalStatData === 'object') ? finalStatData : null;
    const world = getWorldById(stat?.世界?.作品ID || d.worldId);
    const chapters = getWorldChapters(world);
    const chapterNum = clampInt(stat?.世界?.章节号 ?? d.chapterNum, 1, 999, chapters[0]?.num || 1);
    const chapter = chapters.find(c => c.num === chapterNum) || chapters[0];
    const isFreeMode = stat ? Boolean(stat?.控制?.自由模式) : (d.playMode === 'free');
    const worldName = safeText(stat?.世界?.大版本 || world?.name || d.worldId);
    const locationName = safeText(
      stat?.世界?.地点?.显示名
      || stat?.身份?.所在地点
      || safeText(d.location).trim()
      || chapter?.defaultLocation?.name
      || world?.defaultLocation?.name
      || '初始地点',
    ).trim();
    const startTime = safeText(
      stat?.世界?.时间点
      || chapter?.defaultTime
      || world?.defaultTime
      || '',
    ).trim();
    const playerName = safeText(stat?.身份?.姓名 || d.playerName || getHostUserName()).trim() || '旅人';
    const gender = safeText(stat?.身份?.性别与代词 || d.gender).trim();
    const age = stat?.身份?.年龄或外观年龄 ?? d.age;
    const raceOrigin = safeText(stat?.身份?.种族或出身 || d.raceOrigin).trim();
    const faction = safeText(stat?.身份?.阵营 || d.faction).trim();
    const speechStyle = safeText(stat?.身份?.语言口音与称呼偏好 || d.speechStyle).trim();
    const personality = safeText(stat?.身份?.性格 || d.personality).trim();
    const goal = safeText(stat?.身份?.当前目标 || d.goal).trim();
    const appObj = stat?.身份?.外观与衣着 || {
      外貌: d.appearance,
      上装: d.outfitTop,
      下装: d.outfitBottom,
      饰品: d.outfitAccessory,
      其他: d.outfitOther,
    };
    const appearanceParts = [
      safeText(appObj.外貌).trim(),
      safeText(appObj.上装).trim() ? `上装为${safeText(appObj.上装).trim()}` : '',
      safeText(appObj.下装).trim() ? `下装为${safeText(appObj.下装).trim()}` : '',
      safeText(appObj.饰品).trim() ? `佩戴${safeText(appObj.饰品).trim()}` : '',
      safeText(appObj.其他).trim(),
    ].filter(Boolean);

    const protagMode = safeText(stat?.世界线?.原著主角处理模式 || d.protagonistMode || '存在且顶替').trim();
    const playedProtag = protagMode === '扮演原著主角'
      ? getWorldProtagonists(world).find(p => p.id === (stat?.世界线?.扮演原著主角ID || d.playedProtagonistId)) || null
      : null;
    const excludedCharId = playedProtag && !playedProtag.isCustom ? (playedProtag.charId || playedProtag.id) : '';

    let presentCompanionLabels = [];
    if (stat?.角色状态 && typeof stat.角色状态 === 'object') {
      presentCompanionLabels = Object.entries(stat.角色状态)
        .filter(([, r]) => r && r.当前在场)
        .map(([roleId, r]) => formatLockedRoleLabel(roleId, r, isFreeMode, false, chapterNum))
        .filter(Boolean);
    } else {
      const visibleChars = getCharactersForView(world.id, isFreeMode, excludedCharId, chapterNum);
      presentCompanionLabels = visibleChars
        .filter(ch => Boolean(d.companions[ch.id]?.present))
        .map(ch => resolveOpeningCharPresentation(ch, isFreeMode, chapterNum).openingName)
        .filter(Boolean);
    }

    const abilities = normalizeCustomAbilities(d.customAbilities, false).filter(a => a.name);
    const items = normalizeCustomItems(d.customItems, false).filter(i => i.name);
    const relations = normalizeCustomRelations(d.customRelations, false).filter(r => r.target);
    const customScenario = safeText(d.customOpeningScenario).trim();

    const lines = [];
    const stageDesc = isFreeMode
      ? `《${worldName}》（自由漫游）`
      : `《${worldName}》· ${safeText(chapter?.title || `第 ${chapterNum} 章`)}`;
    lines.push(`请开启本次冒险的序幕：`);
    lines.push(`- 舞台与开局：${stageDesc}${startTime ? `，时间：${startTime}` : ''}，起始地点：${locationName}。`);

    const identityBits = [`姓名：${playerName}`];
    if (gender && gender !== '未指定' && gender !== '未设定' && gender !== '未知') {
      identityBits.push(`性别与代词：${gender}`);
    }
    if (Number.isFinite(Number(age)) && Number(age) > 0) {
      identityBits.push(`年龄：${Math.trunc(Number(age))} 岁`);
    }
    if (raceOrigin) identityBits.push(`出身：${raceOrigin}`);
    if (faction) identityBits.push(`阵营：${faction}`);
    lines.push(`- 主角身份：${identityBits.join('，')}。`);

    if (speechStyle) {
      lines.push(`- 语言口音与称呼偏好：${speechStyle}。`);
    }
    if (personality) {
      lines.push(`- 性格特征：${personality}。`);
    }
    if (appearanceParts.length) {
      lines.push(`- 外观与衣着：${appearanceParts.join('，')}。`);
    }
    if (goal) {
      lines.push(`- 当前目标：${goal}。`);
    }

    if (protagMode === '扮演原著主角') {
      lines.push(`- 主角定位：由我直接扮演${playedProtag?.defaultName || playerName}本人展开故事。`);
    } else if (protagMode === '存在且不顶替') {
      lines.push(`- 主角定位：以独立身份并行介入当前世界线，与原作主角各自行动并自然交汇。`);
    } else if (protagMode === '不存在') {
      const bearer = safeText(stat?.世界线?.关键事件承担者 || d.keyEventBearer || '其他原作角色').trim();
      lines.push(`- 主角定位：原著主角不在本世界线登场，关键节点由${bearer}承担。`);
    } else {
      lines.push(`- 主角定位：以原创角色承接当前章节的核心剧情位。`);
    }

    lines.push(
      presentCompanionLabels.length
        ? `- 初始同行伙伴：${presentCompanionLabels.join('、')}（开局即在场同行）。`
        : `- 初始同行伙伴：暂独自启程。`,
    );

    if (abilities.length) {
      const abText = abilities.map(a => (a.desc ? `${a.name}（${a.desc}）` : a.name)).join('；');
      lines.push(`- 自定义初始能力：${abText}。`);
    }
    if (items.length) {
      const itemText = items
        .map(it => `${it.name}${it.qty > 1 ? ` ×${it.qty}` : ''}${it.desc ? `（${it.desc}）` : ''}`)
        .join('；');
      lines.push(`- 自定义随身物品：${itemText}。`);
    }
    if (relations.length) {
      const relText = relations
        .map(rel => (rel.desc ? `${rel.target}（${rel.desc}）` : rel.target))
        .join('；');
      lines.push(`- 初始人际关系：${relText}。`);
    }
    if (customScenario) {
      const terminatedScenario = /[。！？.!?…」』]$/.test(customScenario)
        ? customScenario
        : `${customScenario}。`;
      lines.push(`- 开场情景要求：${terminatedScenario}`);
    }

    lines.push(`请从「${locationName}」自然切入正文，贴合当前世界氛围与在场角色性格展开第一幕互动，并按当前章节进度自然铺陈，不要提前透露后续未发生的转折。`);
    return lines.join('\n');
  }

  // ---------------------------------------------------------------------------
  // 5.7 Read-Only Host Dependency Self-Check (ZERO host settings mutation!)
  // ---------------------------------------------------------------------------
  function checkHostDependencies() {
    const checks = [];

    // 1. Tavern Helper script running
    checks.push({
      id: 'tavern-helper',
      index: 1,
      label: '酒馆助手脚本运行中',
      ok: true,
      detail: '开局引导与界面脚本已正常加载。',
      hint: '',
    });

    // 2. MVU plugin readiness
    const mvuReady = Boolean(HOST?.Mvu || globalThis.Mvu);
    checks.push({
      id: 'mvu',
      index: 2,
      label: 'MVU 变量插件就绪',
      ok: mvuReady,
      detail: mvuReady ? '已检测到 MVU 变量引擎。' : '尚未检测到 MVU 变量引擎。',
      hint: mvuReady ? '' : '请确认已安装并启用 MagVarUpdate（MVU）扩展，或稍等几秒加载完成后再锁定开局。',
    });

    // 3. Prompt Template & Character Worldbook binding (read-only)
    const worlds = getWorldList();
    const expectedWb = getRegistryMeta().worldbookName || 'KinderSurprise';
    const ctx = liveContext();
    const charList = Array.isArray(ctx?.characters) ? ctx.characters : null;
    const activeChar = (charList && ctx?.characterId !== undefined && ctx?.characterId !== null)
      ? charList[ctx.characterId]
      : null;

    let wbBound = Boolean(REGISTRY?.meta?.worldbookName && worlds.length > 0);
    let wbNameFound = '';
    const getWbNamesFn = typeof getCharWorldbookNames === 'function'
      ? getCharWorldbookNames
      : (typeof HOST?.TavernHelper?.getCharWorldbookNames === 'function'
        ? HOST.TavernHelper.getCharWorldbookNames
        : null);
    if (typeof getWbNamesFn === 'function') {
      try {
        const names = getWbNamesFn('current');
        wbNameFound = safeText(names?.primary).trim();
        if (wbNameFound) {
          wbBound = true;
        } else if (activeChar) {
          wbBound = false;
        }
      } catch {}
    } else if (activeChar) {
      wbNameFound = safeText(activeChar?.data?.extensions?.world || activeChar?.extensions?.world).trim();
      wbBound = Boolean(wbNameFound);
    }

    const templatePresent = Boolean(HOST?.EjsTemplate || globalThis.EjsTemplate || HOST?.STPromptTemplate);
    const liveBrowserWithChar = Boolean(activeChar && DOC?.getElementById?.('send_textarea'));
    const templateRequiredFailed = liveBrowserWithChar && !templatePresent;
    const wbAndTemplateOk = wbBound && !templateRequiredFailed;

    let wbDetail = wbNameFound
      ? `已绑定世界书「${wbNameFound}」`
      : (wbBound ? `已就绪（${worlds.length} 个世界卡带）` : `未检测到角色主世界书「${expectedWb}」绑定`);
    if (templatePresent) {
      wbDetail += ' · 提示词模板已就绪';
    } else if (templateRequiredFailed) {
      wbDetail += ' · 未检测到提示词模板扩展';
    }

    checks.push({
      id: 'worldbook-and-template',
      index: 3,
      label: '提示词模板 / 角色卡世界书绑定',
      ok: wbAndTemplateOk,
      detail: wbDetail,
      hint: wbAndTemplateOk
        ? ''
        : '请确认 ST-Prompt-Template 扩展已启用，且当前角色卡已绑定主世界书（重新导入 PNG 角色卡即可自动绑定）。',
    });

    // 4. Local character regex read-only status (NEVER mutates host settings!)
    let regexOk = true;
    let regexDetail = '未发现状态栏占位符泄漏。';
    const getRegexesFn = typeof HOST?.TavernHelper?.getTavernRegexes === 'function'
      ? HOST.TavernHelper.getTavernRegexes
      : (typeof getTavernRegexes === 'function' ? getTavernRegexes : null);

    let regexCheckedViaApi = false;
    if (typeof getRegexesFn === 'function') {
      try {
        const list = getRegexesFn({ type: 'character' });
        if (Array.isArray(list) && list.length > 0) {
          regexCheckedViaApi = true;
          const enabledCount = list.filter(item => item && item.disabled !== true).length;
          regexOk = enabledCount > 0;
          regexDetail = regexOk
            ? `已启用 ${enabledCount}/${list.length} 条角色局部正则。`
            : `检测到 ${list.length} 条角色局部正则均未启用。`;
        }
      } catch {}
    }

    if (!regexCheckedViaApi && DOC) {
      const hasRenderedStatus = Boolean(
        DOC.querySelector?.('[data-ks-status-root], .ks-status-root, .custom-ks-status-root'),
      );
      const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
      const rawFloor0Text = safeText(floor0?.textContent || '');
      if (rawFloor0Text.includes('<StatusPlaceHolderImpl/>') && !hasRenderedStatus) {
        regexOk = false;
        regexDetail = '检测到未渲染的 <StatusPlaceHolderImpl/> 占位符。';
      } else if (hasRenderedStatus) {
        regexOk = true;
        regexDetail = '状态栏正则渲染正常。';
      }
    }

    checks.push({
      id: 'local-regex',
      index: 4,
      label: '角色局部正则启用状态',
      ok: regexOk,
      detail: regexDetail,
      hint: regexOk
        ? ''
        : '请在 SillyTavern「正则（Regex）」扩展中手动允许本角色卡的局部正则，然后刷新页面（本卡不会自动修改你的酒馆设置）。',
    });

    const passedCount = checks.filter(c => c.ok).length;
    return {
      allOk: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }

  function readCurrentMvuStatData() {
    const bridge = ensureMvuBridge();
    const attempts = [
      { type: 'message', message_id: 0 },
      { type: 'message', message_id: 'latest' },
      { type: 'chat' },
    ];
    for (const opts of attempts) {
      try {
        const res = bridge.getMvuDataSafe(opts);
        if (res && res.stat_data && typeof res.stat_data === 'object' && !res.__ksFallback) {
          return res.stat_data;
        }
      } catch {}
    }
    try {
      const fb = bridge.getMvuDataSafe({ type: 'message', message_id: 0 });
      if (fb && fb.stat_data) return fb.stat_data;
    } catch {}
    return null;
  }

  function isOpeningLocked() {
    const stat = readCurrentMvuStatData();
    if (stat?.元数据?.身份锁定 === true) return true;
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
    if (meta && meta[CHAT_META_CONFIG_KEY]?.locked === true) return true;
    return false;
  }

  // ---------------------------------------------------------------------------
  // 6. Zod-Valid 9-Domain Stat Data Builder (D-02, D-05, D-06, D-07, D-08, D-09, D-10)
  // ---------------------------------------------------------------------------
  function buildCompanionStatEntry(charDef, sel, contextInfo) {
    const isFreeMode = Boolean(contextInfo.isFreeMode);
    const chapterNum = clampInt(contextInfo.chapterNum, 1, 999, 1);
    const allForms = normalizeCharForms(charDef);
    const hasMultiForm = Boolean(charDef.multiForm || allForms.length > 1);
    const presentation = resolveOpeningCharPresentation(charDef, isFreeMode, chapterNum);
    const availableForms = presentation.unlockedForms;
    // D-07: Canonical display name for current form and chapter-unlocked available forms.
    const rawChosenForm = resolveCanonicalFormName(charDef, sel?.form || charDef.defaultForm);
    const chosenForm = availableForms.length && !availableForms.includes(rawChosenForm)
      ? availableForms[0]
      : rawChosenForm;
    const affection = clampInt(sel?.affection, -100, 100, charDef.initialAffection);
    const trust = clampInt(sel?.trust, 0, 100, charDef.initialTrust);
    const affStage = affectionStageFor(affection);
    const trustStage = trustStageFor(trust);
    const baseTier = normalizeCombatTier(charDef.tier || 'T4 常规战斗级·中阶');
    const isProtected = Boolean(charDef.protectedDesire);
    const desireLocked = contextInfo.specialDesireProtection && isProtected;
    const isPresent = sel?.present !== false;

    // D-02: Every value in 已知信息 MUST be a coerced string.
    const knownInfo = stringifyStringRecord({
      来源世界: charDef.worldId || contextInfo.worldId,
      开局状态: isPresent ? '开局同行在场' : '开局暂未同行',
      ...(charDef.wbProId !== null && charDef.wbProId !== undefined ? { 详档条目ID: String(charDef.wbProId) } : {}),
      ...(charDef.wbLiteId !== null && charDef.wbLiteId !== undefined ? { 略档条目ID: String(charDef.wbLiteId) } : {}),
    });

    return {
      显示名: presentation.hasExplicitMask ? presentation.openingName : charDef.name,
      代号: presentation.codename,
      性别: charDef.gender || '',
      身份标签: presentation.identityTag,
      当前形态: chosenForm,
      可用形态: availableForms,
      // D-06: Declared Zod fields for multi-form and breakthrough tier.
      多形态支持: hasMultiForm,
      突破阶: 0,
      专属装配: '',
      阵营: charDef.faction || '',
      战力基准: baseTier,
      战力折损: 0,
      _战斗力: baseTier,
      羁绊契合度: '不适用',
      扩展特征: {},
      保护锁: isProtected,
      心里话: '',
      当前目标: charDef.goal || '',
      当前在场: isPresent,
      即时状态: {},
      好感度: affection,
      _关系阶段: affStage.name,
      信任度: trust,
      _信任阶段: trustStage.name,
      情欲度: 0,
      _情欲阶段: desireLocked ? '不适用' : '平静克制',
      // D-08: Strict 5-segment Zod-valid attitude string.
      当前态度: ensureValidFiveSegmentAttitude(sel?.attitude, affStage.attitude),
      生死状态: '存活',
      所在地点: isPresent ? contextInfo.locationName : '',
      身体资料: {
        身高: '',
        体重: '',
        躯体特征: '',
        特殊印记: '',
      },
      外观与衣着: {
        外貌: '',
        上装: '',
        下装: '',
        饰品: '',
        其他: '',
      },
      金钱: 0,
      多币种: {},
      资产: {},
      背包: { 装备: {}, 背包: {}, 素材: {} },
      初始装备已载入: false,
      私密档案: {
        性爱经验: '',
        持久痕迹: '',
        _总高潮次数: 0,
      },
      性爱日志: {},
      已知信息: knownInfo,
      当前关系标签: { [isPresent ? '开局同行伙伴' : '已知相识']: true },
      详细版优先: false,
    };
  }

  function buildInitialCurrencies(world, existingCurrencies) {
    const currency = getWorldCurrency(world);
    const out = {};
    if (existingCurrencies && typeof existingCurrencies === 'object' && !Array.isArray(existingCurrencies)) {
      Object.entries(existingCurrencies).forEach(([key, val]) => {
        const k = safeText(key).trim();
        if (!k) return;
        out[k] = clampInt(val, 0, 999999999, 0);
      });
    }
    currency.specialCurrencies.forEach(item => {
      if (out[item.id] === undefined) {
        out[item.id] = item.defaultAmount;
      }
    });
    if (out.cross_beacon === undefined) {
      out.cross_beacon = 10;
    }
    return out;
  }

  function normalizeStarterItemsRecord(rawItems, defaultType = '道具', isEquipped = false, sourceLabel = '开局随身') {
    const out = {};
    if (!rawItems) return out;
    const addOne = (rawKey, rawVal) => {
      if (typeof rawVal === 'string') {
        const name = safeText(rawVal).trim();
        if (!name) return;
        out[name] = {
          显示名: name,
          数量: 1,
          位置: isEquipped ? '随身装备' : '随身背包',
          描述: '',
          品质: '精良',
          类型: defaultType,
          标签: [],
          效果: {},
          估值: 0,
          已装备: Boolean(isEquipped),
          标星: false,
          来源: sourceLabel,
          剧情关键: false,
        };
        return;
      }
      if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) return;
      const name = safeText(rawVal.显示名 || rawVal.name || rawVal.title || rawKey).trim();
      const key = safeText(rawKey || rawVal.id || name).trim() || name;
      if (!key || !name) return;
      out[key] = {
        显示名: name,
        数量: clampInt(rawVal.数量 ?? rawVal.count ?? rawVal.qty, 1, 999999, 1),
        位置: safeText(rawVal.位置 ?? rawVal.slot ?? (isEquipped ? '随身装备' : '随身背包')).trim(),
        描述: safeText(rawVal.描述 ?? rawVal.desc ?? rawVal.description ?? '').trim(),
        品质: safeText(rawVal.品质 ?? rawVal.rarity ?? '精良').trim() || '精良',
        类型: safeText(rawVal.类型 ?? rawVal.type ?? defaultType).trim() || defaultType,
        标签: Array.isArray(rawVal.标签 ?? rawVal.tags) ? (rawVal.标签 ?? rawVal.tags).map(v => safeText(v).trim()).filter(Boolean) : [],
        效果: stringifyStringRecord(rawVal.效果 ?? rawVal.effects ?? {}),
        估值: clampInt(rawVal.估值 ?? rawVal.value, 0, 999999999, 0),
        已装备: rawVal.已装备 !== undefined ? Boolean(rawVal.已装备) : Boolean(isEquipped),
        标星: Boolean(rawVal.标星 ?? rawVal.starred ?? false),
        来源: safeText(rawVal.来源 ?? rawVal.source ?? sourceLabel).trim() || sourceLabel,
        剧情关键: Boolean(rawVal.剧情关键 ?? rawVal.keyItem ?? false),
      };
    };

    if (Array.isArray(rawItems)) {
      rawItems.forEach(item => {
        if (typeof item === 'string') {
          addOne(item, item);
        } else if (item && typeof item === 'object') {
          addOne(safeText(item.显示名 || item.name || item.id).trim(), item);
        }
      });
    } else if (typeof rawItems === 'object') {
      Object.entries(rawItems).forEach(([k, v]) => addOne(k, v));
    }
    return out;
  }

  function resolveStarterGearForDraft(world, d, playedProtagonist, existingEquip, existingBag) {
    const protags = getWorldProtagonists(world);
    const customPreset = protags.find(p => p.isCustom) || null;
    const activePreset = (d.protagonistMode === '扮演原著主角' && playedProtagonist)
      ? playedProtagonist
      : customPreset;

    const fallbackGearByWorld = world?.id === 'silver-palace'
      ? {
        equip: [
          { 显示名: '维多利亚防身短杖', 品质: '精良', 类型: '装备', 位置: '随身装备', 描述: '轻巧耐用的黑木防身短杖，街头夜行时的可靠依仗。', 已装备: true },
          { 显示名: '银壳怀表', 品质: '精良', 类型: '装备', 位置: '饰品栏', 描述: '走时精准的机械怀表，表盖内侧刻有街区刻度。', 已装备: true },
        ],
        bag: [
          { 显示名: '随身勘查记事本', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '夹着铅笔与白银城十二街区略图的皮面记事本。' },
        ],
      }
      : (world?.id === 'eminence-in-shadow'
        ? {
          equip: [
            { 显示名: '学园制式铁剑', 品质: '普通', 类型: '装备', 位置: '随身武器', 描述: '米德加尔魔剑士学园配发的标准魔力传导铁剑。', 已装备: true },
            { 显示名: '米德加尔学园徽章', 品质: '精良', 类型: '装备', 位置: '胸徽', 描述: '证明在籍魔剑士身份的银蓝纹章。', 已装备: true },
          ],
          bag: [
            { 显示名: '四越商会试用礼券', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '可在四越商会门市兑换日用品或点心的迎新礼券。' },
          ],
        }
        : {
          equip: [
            { 显示名: '旅人防身短刃', 品质: '普通', 类型: '装备', 位置: '随身装备', 描述: '轻便趁手的随身防身兵刃。', 已装备: true },
          ],
          bag: [
            { 显示名: '旅人随身手记', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '用于记录行程、见闻与重要线索的皮面手记。' },
          ],
        });

    const rawEquip = activePreset?.starterEquipment && (Array.isArray(activePreset.starterEquipment) ? activePreset.starterEquipment.length > 0 : Object.keys(activePreset.starterEquipment).length > 0)
      ? activePreset.starterEquipment
      : fallbackGearByWorld.equip;
    const rawBag = activePreset?.starterBag && (Array.isArray(activePreset.starterBag) ? activePreset.starterBag.length > 0 : Object.keys(activePreset.starterBag).length > 0)
      ? activePreset.starterBag
      : fallbackGearByWorld.bag;

    const seededEquip = normalizeStarterItemsRecord(rawEquip, '装备', true, '开局随身');
    const seededBag = normalizeStarterItemsRecord(rawBag, '道具', false, '开局随身');

    return {
      装备: {
        ...seededEquip,
        ...(existingEquip && typeof existingEquip === 'object' && !Array.isArray(existingEquip) ? cloneJson(existingEquip) : {}),
      },
      背包: {
        ...seededBag,
        ...(existingBag && typeof existingBag === 'object' && !Array.isArray(existingBag) ? cloneJson(existingBag) : {}),
      },
    };
  }

  function buildStatData(inputDraft = draft, existingStat = null) {
    const d = normalizeDraft(inputDraft);
    const meta = getRegistryMeta();
    const world = getWorldById(d.worldId);
    const chapters = getWorldChapters(world);
    const chapter = chapters.find(c => c.num === d.chapterNum) || chapters[0];
    const isFreeMode = d.playMode === 'free';
    const crossWorldEnabled = isFreeMode ? true : (d.crossWorldEnabled !== false);
    const specialDesireProtection = d.specialDesireProtection !== false; // D-09
    const resolvedPlayerName = safeText(d.playerName).trim() || getHostUserName();
    const customLocation = safeText(d.location).trim();
    const resolvedLocationName = customLocation || chapter.defaultLocation.name;
    const resolvedLocationId = customLocation
      ? `${world.id}:custom`
      : (chapter.defaultLocation.id || world.defaultLocation?.id || `${world.id}:chapter-${chapter.num}`);

    const playedProtagonist = d.protagonistMode === '扮演原著主角'
      ? getWorldProtagonists(world).find(p => p.id === d.playedProtagonistId) || null
      : null;
    const excludedCharId = playedProtagonist && !playedProtagonist.isCustom
      ? (playedProtagonist.charId || playedProtagonist.id)
      : '';
    const twinPartnerId = playedProtagonist?.exclusiveTwinId || '';
    const twinAutoPair = Boolean(twinPartnerId && shouldAutoPairTwin(world, chapter.num, isFreeMode));

    const visibleChars = getCharactersForView(world.id, isFreeMode, excludedCharId, chapter.num);
    const nextRoles = {
      ...(existingStat?.角色状态 && typeof existingStat.角色状态 === 'object' ? cloneJson(existingStat.角色状态) : {}),
    };
    delete nextRoles.__player__;
    if (excludedCharId) delete nextRoles[excludedCharId];
    // AI-05: Never keep chapter-dead prologue characters alive in initial 角色状态.
    getAllCharacters().forEach(ch => {
      if (isCharDeadAtChapter(ch, chapter.num, isFreeMode)) {
        delete nextRoles[ch.id];
      }
    });

    // D-05: Structured cross-world guest/companion config in 元数据.跨界嘉宾配置.
    const guestConfig = {};
    const scatteredSpots = {};
    const presentNames = [];

    visibleChars.forEach(ch => {
      const resolvedDefPres = resolveDefaultPresenceForChapter(ch, chapter.num, isFreeMode);
      const sel = d.companions[ch.id] || {
        present: (twinPartnerId && ch.id === twinPartnerId) ? twinAutoPair : Boolean(resolvedDefPres),
        form: resolveCanonicalFormName(ch, ch.defaultForm),
        affection: ch.initialAffection,
        trust: ch.initialTrust,
      };
      const unlockedForms = getUnlockedFormsForChapter(ch, chapter.num, isFreeMode);
      const rawCanonicalForm = resolveCanonicalFormName(ch, sel.form);
      const canonicalForm = unlockedForms.length && !unlockedForms.includes(rawCanonicalForm)
        ? unlockedForms[0]
        : rawCanonicalForm;
      guestConfig[ch.id] = {
        worldId: ch.worldId,
        present: Boolean(sel.present),
        form: canonicalForm,
        affection: clampInt(sel.affection, -100, 100, ch.initialAffection),
        trust: clampInt(sel.trust, 0, 100, ch.initialTrust),
      };
      if (sel.present) {
        const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
        presentNames.push(pres.openingName);
        const roleEntry = buildCompanionStatEntry(ch, { ...sel, form: canonicalForm, present: true }, {
          worldId: world.id,
          chapterNum: chapter.num,
          isFreeMode,
          locationName: resolvedLocationName,
          specialDesireProtection,
        });
        if (twinPartnerId && ch.id === twinPartnerId) {
          roleEntry.当前关系标签 = { ...roleEntry.当前关系标签, 双子搭档: true };
          roleEntry.已知信息 = stringifyStringRecord({
            ...roleEntry.已知信息,
            双子关系: `与${playedProtagonist.defaultName || playedProtagonist.name}互为双子搭档`,
          });
        }
        nextRoles[ch.id] = roleEntry;
      } else if (isFreeMode) {
        const homeWorld = getWorldById(ch.worldId);
        scatteredSpots[ch.id] = homeWorld?.defaultLocation?.name || `${homeWorld?.name || ch.worldId}-未知区域`;
      }
    });

    const worldlineChanges = { ...(existingStat?.世界线?.已发生世界线变化 || {}) };
    if (playedProtagonist && twinPartnerId) {
      const twinDef = getAllCharacters().find(c => c.id === twinPartnerId);
      const selfLabel = playedProtagonist.defaultName || playedProtagonist.name;
      const twinLabel = twinDef?.name || twinPartnerId;
      const twinIsPresentNow = Boolean(nextRoles[twinPartnerId]?.当前在场);
      worldlineChanges['双子主角选择'] = twinIsPresentNow
        ? `以${selfLabel}身份启程，${twinLabel}作为搭档同行`
        : `以${selfLabel}身份启程，${twinLabel}目前处于失联状态`;
    }

    const resolvedGoal = safeText(d.goal).trim()
      || (isFreeMode ? '跨界自由探索并结识各方伙伴' : `在${resolvedLocationName}展开调查与历练`);

    // UI-07 / AI-03: Natural in-world bio instead of raw config dump.
    const roleIntro = d.raceOrigin ? `${d.raceOrigin}出身的${resolvedPlayerName}` : resolvedPlayerName;
    const compPhrase = presentNames.length ? `与${presentNames.join('、')}同行` : '独自启程';
    const scenePhrase = isFreeMode
      ? `自${resolvedLocationName}展开跨界游历`
      : `身处${resolvedLocationName}`;
    const customScenarioNote = safeText(d.customOpeningScenario).trim();
    const autoNaturalSummary = customScenarioNote
      ? `${roleIntro}${scenePhrase}，${compPhrase}。开场情景：${customScenarioNote}`
      : `${roleIntro}${scenePhrase}，${compPhrase}，正准备${resolvedGoal}。`;
    const baseSummary = safeText(d.summary).trim();
    const resolvedSummary = baseSummary
      ? (customScenarioNote && !baseSummary.includes(customScenarioNote) ? `${baseSummary} 开场情景：${customScenarioNote}` : baseSummary)
      : autoNaturalSummary;
    const starterGear = resolveStarterGearForDraft(world, d, playedProtagonist, existingStat?.持有?.装备, existingStat?.持有?.背包);

    // Stage 2.7: Merge custom initial items into 持有.背包 alongside canon starterBag.
    const mergedBag = { ...starterGear.背包 };
    normalizeCustomItems(d.customItems, false).forEach(item => {
      if (!item.name) return;
      mergedBag[item.name] = {
        显示名: item.name,
        数量: clampInt(item.qty, 1, 999999, 1),
        位置: '随身背包',
        描述: item.desc || '',
        品质: '普通',
        类型: '道具',
        标签: ['自定义随身'],
        效果: {},
        估值: 0,
        已装备: false,
        标星: false,
        来源: '开局自设',
        剧情关键: false,
      };
    });

    // Stage 2.7: Merge custom initial abilities into 能力.能力条目.
    const mergedAbilities = { ...(existingStat?.能力?.能力条目 || {}) };
    normalizeCustomAbilities(d.customAbilities, false).forEach(ab => {
      if (!ab.name) return;
      mergedAbilities[ab.name] = {
        说明: ab.desc || ab.name,
        现实作用: ab.desc || '',
        使用条件: '',
        当前损耗: '',
      };
    });

    // Stage 2.7: Write custom initial relations into 身份.已知信息 (D-02 string-coerced).
    const mergedPlayerKnownInfo = { ...(existingStat?.身份?.已知信息 || {}) };
    normalizeCustomRelations(d.customRelations, false).forEach(rel => {
      if (!rel.target) return;
      mergedPlayerKnownInfo[`初始关系·${rel.target}`] = rel.desc || '开局既有人际渊源';
    });

    // D-09: Money defaults cleanly to 1500 (KS_REGISTRY.meta.defaultMoney).
    const existingMoney = existingStat?.持有?.金钱;
    const resolvedMoney = (typeof existingMoney === 'number' && Number.isFinite(existingMoney) && existingMoney > 0)
      ? Math.round(existingMoney)
      : meta.defaultMoney;

    // D-10: Free mode preserves '性爱场景' if already active; on fresh opening uses '自由模式' or '主线'.
    const existingWorldMode = safeText(existingStat?.世界?.模式).trim();
    const resolvedWorldMode = isFreeMode
      ? (existingWorldMode === '性爱场景' ? '性爱场景' : '自由模式')
      : '主线';

    const stamp = nowIso();
    const chapterCode = chapter.id || `${safeText(world.idPrefix || world.id).toUpperCase()}-C${pad2(chapter.num)}`;

    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: meta.version,
        身份锁定: true,
        最后更新: stamp,
        跨界嘉宾配置: guestConfig,
      },
      身份: {
        姓名: resolvedPlayerName,
        性别与代词: d.gender || '未指定',
        年龄或外观年龄: clampInt(d.age, 0, 9999, 18),
        性格: d.personality,
        种族或出身: d.raceOrigin,
        语言口音与称呼偏好: safeText(d.speechStyle || existingStat?.身份?.语言口音与称呼偏好).trim(),
        身份来历: isFreeMode ? '跨界旅人' : '原作世界本地人',
        阵营: safeText(d.faction || existingStat?.身份?.阵营).trim(),
        生死状态: '存活',
        所在地点: resolvedLocationName,
        当前目标: resolvedGoal,
        开局设定摘要: resolvedSummary,
        外观与衣着: {
          外貌: d.appearance,
          上装: d.outfitTop,
          下装: d.outfitBottom,
          饰品: d.outfitAccessory,
          其他: d.outfitOther,
        },
        已知信息: stringifyStringRecord(mergedPlayerKnownInfo),
        当前关系标签: { ...(existingStat?.身份?.当前关系标签 || {}) },
      },
      世界: {
        作品ID: world.id,
        大版本: world.name || world.shortName || world.id,
        小版本: world.version || `${world.name || world.id} / v0.1`,
        章节号: chapter.num,
        章节名: isFreeMode ? '自由模式' : chapter.title,
        地点: {
          id: resolvedLocationId,
          显示名: resolvedLocationName,
        },
        时间点: safeText(chapter.defaultTime || world.defaultTime || '0001-01-01 08:00'),
        模式: resolvedWorldMode,
      },
      剧情状态: {
        长期目标: resolvedGoal,
        当前事件: isFreeMode ? '跨界自由漫游' : `${chapterCode}-E01`,
        当前节点: isFreeMode ? '自由开局' : `第 ${chapter.num} 章开局阶段`,
        下一节点: isFreeMode ? '' : `${chapterCode}-E02`,
        上一事件: '',
        上一节点: '',
        终止条件: '',
        章节可推进: false,
        章节推进依据: '',
        待处理事件: {},
        已完成角色事件: {},
        剧情触发器: { ...(existingStat?.剧情状态?.剧情触发器 || {}) },
      },
      角色状态: nextRoles,
      持有: {
        金钱: resolvedMoney,
        多币种: buildInitialCurrencies(world, existingStat?.持有?.多币种),
        资产: { ...(existingStat?.持有?.资产 || {}) },
        装备: starterGear.装备,
        背包: mergedBag,
        素材: { ...(existingStat?.持有?.素材 || {}) },
        _收支账本: Array.isArray(existingStat?.持有?._收支账本)
          ? existingStat.持有._收支账本.slice(-10)
          : [],
      },
      能力: {
        能力条目: mergedAbilities,
        当前限制: { ...(existingStat?.能力?.当前限制 || {}) },
      },
      世界线: {
        原著主角处理模式: d.protagonistMode,
        是否是原著主角: d.protagonistMode === '扮演原著主角',
        扮演原著主角ID: d.protagonistMode === '扮演原著主角' ? excludedCharId : '',
        关键事件承担者: d.protagonistMode === '不存在'
          ? (d.keyEventBearer || '其他原作角色')
          : (d.protagonistMode === '存在且不顶替' ? '原著主角与玩家共同推进' : '玩家'),
        已发生世界线变化: worldlineChanges,
      },
      控制: {
        详细角色上限: clampInt(d.detailLimit, 1, 8, 3),
        自由模式: isFreeMode,
        散落地点: isFreeMode ? scatteredSpots : {},
        自由探索模式: false,
        后日谈模式: false,
        世界书条目覆盖: { ...(existingStat?.控制?.世界书条目覆盖 || {}) },
        手动固定详细角色: { ...(existingStat?.控制?.手动固定详细角色 || {}) },
        跨作品启用: crossWorldEnabled,
        特殊角色情欲保护: specialDesireProtection,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 7. Floor-0 Lock Transaction (MVU + Metadata + Worldbook + Floor Message + Event)
  // ---------------------------------------------------------------------------
  function formatLockedRoleLabel(roleId, roleEntry, isFreeMode = false, includeForm = false, chapterNum = 1) {
    if (!roleEntry || typeof roleEntry !== 'object') return '';
    const ch = getAllCharacters().find(item => item.id === roleId);
    if (ch) {
      const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapterNum);
      if (pres.hasExplicitMask) return pres.openingName;
    }
    const baseName = safeText(roleEntry.显示名 || roleId).trim();
    const formName = safeText(roleEntry.当前形态 || '').trim();
    if (includeForm && formName && formName !== baseName) {
      return `${baseName}（${formName}）`;
    }
    return baseName;
  }

  function buildLockedFloorMessageHtml(statData) {
    const worldName = escapeHtmlText(statData?.世界?.大版本 || statData?.世界?.作品ID || '白银之城');
    const isFreeMode = Boolean(statData?.控制?.自由模式);
    const chapterNum = clampInt(statData?.世界?.章节号, 1, 999, 1);
    const modeLabel = isFreeMode
      ? '自由模式'
      : `主线 · ${escapeHtmlText(statData?.世界?.章节名 || `第${chapterNum}章`)}`;
    const playerName = escapeHtmlText(statData?.身份?.姓名 || '旅人');
    const protagMode = escapeHtmlText(statData?.世界线?.原著主角处理模式 || '存在且顶替');
    const companionNames = Object.entries(statData?.角色状态 || {})
      .filter(([, r]) => r && r.当前在场)
      .map(([roleId, r]) => escapeHtmlText(formatLockedRoleLabel(roleId, r, isFreeMode, false, chapterNum)))
      .filter(Boolean);
    const compSummary = companionNames.length ? companionNames.join('、') : '独自启程';
    const summaryLine = `开局已锁定｜${worldName}（${modeLabel}）｜主角：${playerName}（${protagMode}）｜同行：${compSummary}`;
    return `<div id="${SHELL_ID}" data-ks-locked="1"><span id="${MOUNT_ID}" data-ks-opening="1" data-ks-locked="1">${summaryLine}</span></div>${SHELL_CLOSE_MARKER}`;
  }

  async function updateFloorZeroMessage(statData) {
    const lockedBlock = buildLockedFloorMessageHtml(statData);
    const shellPattern = /<div\b[^>]*\bid=["']ks-opening-shell["'][^>]*>[\s\S]*?<\/div>\s*<!--\s*\/ks-opening-shell\s*-->/i;
    const ctx = liveContext();
    let currentText = '';
    if (Array.isArray(ctx?.chat) && ctx.chat[0]) {
      currentText = safeText(ctx.chat[0].mes ?? ctx.chat[0].message);
    } else if (typeof getChatMessages === 'function') {
      try {
        const list = getChatMessages(0);
        currentText = safeText(list?.[0]?.message);
      } catch {}
    }

    let nextText = lockedBlock;
    if (currentText) {
      if (shellPattern.test(currentText)) {
        nextText = currentText.replace(shellPattern, lockedBlock);
      } else if (currentText.includes('<StatusPlaceHolderImpl/>')) {
        nextText = `${lockedBlock}\n\n<StatusPlaceHolderImpl/>`;
      } else {
        nextText = `${lockedBlock}\n\n${currentText}`;
      }
    } else {
      nextText = `${lockedBlock}\n\n<StatusPlaceHolderImpl/>`;
    }

    const setChatMessagesFn = typeof setChatMessages === 'function'
      ? setChatMessages
      : (typeof HOST?.setChatMessages === 'function' ? HOST.setChatMessages : null);
    const setChatMessageFn = typeof setChatMessage === 'function'
      ? setChatMessage
      : (typeof HOST?.setChatMessage === 'function' ? HOST.setChatMessage : null);

    let editedViaHelper = false;
    if (setChatMessagesFn) {
      try {
        await setChatMessagesFn([{ message_id: 0, message: nextText }], { refresh: 'none' });
        editedViaHelper = true;
      } catch {}
    }
    if (!editedViaHelper && setChatMessageFn) {
      try {
        // Tavern Helper setChatMessage accepts (message, message_id, options)
        await setChatMessageFn(nextText, 0, { refresh: 'none' });
        editedViaHelper = true;
      } catch {
        try {
          await setChatMessageFn(0, nextText);
          editedViaHelper = true;
        } catch {}
      }
    }
    if (!editedViaHelper && Array.isArray(ctx?.chat) && ctx.chat[0]) {
      ctx.chat[0].mes = nextText;
    }
    return nextText;
  }

  function dispatchStateUpdatedEvent(detail) {
    if (!HOST || typeof HOST.dispatchEvent !== 'function') return;
    try {
      const CustomEvt = HOST.CustomEvent || globalThis.CustomEvent;
      if (typeof CustomEvt === 'function') {
        HOST.dispatchEvent(new CustomEvt('ks:state-updated', { detail }));
        return;
      }
      const BaseEvt = HOST.Event || globalThis.Event;
      if (typeof BaseEvt === 'function') {
        const evt = new BaseEvt('ks:state-updated');
        evt.detail = detail;
        HOST.dispatchEvent(evt);
      }
    } catch {
      // Headless hosts without full EventTarget support safely ignore dispatch errors.
    }
  }

  function closeActiveModal() {
    if (typeof activeModalClose === 'function') {
      const fn = activeModalClose;
      activeModalClose = null;
      try {
        fn();
      } catch {}
    }
    if (DOC) {
      const stale = DOC.getElementById?.(MODAL_OVERLAY_ID) || DOC.querySelector?.(`#${MODAL_OVERLAY_ID}`);
      if (stale) removeNode(stale);
    }
  }

  function showOpeningToast(message, isError = false, durationMs = 3600) {
    activeToastMessage = safeText(message).trim();
    activeToastError = Boolean(isError);
    if (toastTimerEntry) {
      try {
        toastTimerEntry.clear();
      } catch {}
      activeTimers.delete(toastTimerEntry);
      toastTimerEntry = null;
    }
    const toastNode = byId(activeRoot, 'ks-opening-toast');
    if (toastNode) {
      toastNode.textContent = activeToastMessage;
      toastNode.hidden = !activeToastMessage;
      if (toastNode.classList && typeof toastNode.classList.toggle === 'function') {
        toastNode.classList.toggle('is-error', activeToastError);
        toastNode.classList.toggle('is-visible', Boolean(activeToastMessage));
      }
    }
    setStatusMessage(activeToastMessage, activeToastError);
    if (activeToastMessage && durationMs > 0) {
      toastTimerEntry = scheduleTimer(() => {
        toastTimerEntry = null;
        activeToastMessage = '';
        const liveToast = byId(activeRoot, 'ks-opening-toast');
        if (liveToast) {
          liveToast.hidden = true;
          if (liveToast.classList && typeof liveToast.classList.remove === 'function') {
            liveToast.classList.remove('is-visible');
          }
        }
      }, durationMs);
    }
  }

  function updateLivePreviewPanel() {
    const previewBox = byId(activeRoot, 'ks-opening-preview-text');
    if (!previewBox) return;
    const text = buildOpeningPromptText(draft, isOpeningLocked() ? readCurrentMvuStatData() : null);
    previewBox.value = text;
  }

  function openConfirmModal(options = {}) {
    return new Promise(resolve => {
      if (destroyed || !DOC) {
        resolve(false);
        return;
      }
      closeActiveModal();
      const title = safeText(options.title || '请确认操作');
      const message = safeText(options.message || '');
      const confirmLabel = safeText(options.confirmLabel || '确认');
      const cancelLabel = safeText(options.cancelLabel || '取消');
      const danger = Boolean(options.danger);

      const overlay = el('div', 'ks-opening-modal-overlay');
      overlay.id = MODAL_OVERLAY_ID;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');

      const dialog = el('div', 'ks-opening-modal-dialog');
      dialog.appendChild(el('h4', 'ks-opening-modal-title', title));
      if (message) dialog.appendChild(el('p', 'ks-opening-modal-desc', message));

      const btnRow = el('div', 'ks-opening-modal-actions');
      const cancelBtn = el('button', 'ks-opening-btn', cancelLabel);
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-ks-modal-action', 'cancel');

      const confirmBtn = el(
        'button',
        `ks-opening-btn ${danger ? 'ks-opening-btn-danger' : 'ks-opening-btn-primary'}`,
        confirmLabel,
      );
      confirmBtn.type = 'button';
      confirmBtn.setAttribute('data-ks-modal-action', 'confirm');

      let settled = false;
      const onKeyDown = ev => {
        if (ev?.key === 'Escape') finish(false);
      };
      const cleanup = () => {
        try {
          DOC.removeEventListener?.('keydown', onKeyDown);
        } catch {}
        removeNode(overlay);
      };
      const finish = value => {
        if (settled) return;
        settled = true;
        if (activeModalClose === closeOnAbort) activeModalClose = null;
        cleanup();
        resolve(Boolean(value));
      };
      const closeOnAbort = () => finish(false);
      activeModalClose = closeOnAbort;

      cancelBtn.addEventListener?.('click', () => finish(false));
      confirmBtn.addEventListener?.('click', () => finish(true));
      overlay.addEventListener?.('click', ev => {
        if (ev?.target === overlay) finish(false);
      });
      DOC.addEventListener?.('keydown', onKeyDown);

      appendAll(btnRow, [cancelBtn, confirmBtn]);
      dialog.appendChild(btnRow);
      overlay.appendChild(dialog);
      const mountTarget = DOC.body || activeRoot || DOC.documentElement;
      if (mountTarget) {
        mountTarget.appendChild(overlay);
        try {
          confirmBtn.focus?.();
        } catch {}
      } else {
        finish(false);
      }
    });
  }

  function openTextInputModal(options = {}) {
    return new Promise(resolve => {
      if (destroyed || !DOC) {
        resolve(null);
        return;
      }
      closeActiveModal();
      const title = safeText(options.title || '输入名称');
      const message = safeText(options.message || '');
      const initialValue = safeText(options.initialValue || '');
      const placeholder = safeText(options.placeholder || '请输入名称');
      const confirmLabel = safeText(options.confirmLabel || '保存');
      const cancelLabel = safeText(options.cancelLabel || '取消');

      const overlay = el('div', 'ks-opening-modal-overlay');
      overlay.id = MODAL_OVERLAY_ID;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');

      const dialog = el('div', 'ks-opening-modal-dialog');
      dialog.appendChild(el('h4', 'ks-opening-modal-title', title));
      if (message) dialog.appendChild(el('p', 'ks-opening-modal-desc', message));

      const input = el('input', 'ks-opening-input');
      input.type = 'text';
      input.id = 'ks-opening-modal-input';
      input.maxLength = 48;
      input.value = initialValue;
      input.placeholder = placeholder;
      dialog.appendChild(input);

      const errMsg = el('div', 'ks-opening-modal-error', '');
      dialog.appendChild(errMsg);

      const btnRow = el('div', 'ks-opening-modal-actions');
      const cancelBtn = el('button', 'ks-opening-btn', cancelLabel);
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-ks-modal-action', 'cancel');

      const confirmBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', confirmLabel);
      confirmBtn.type = 'button';
      confirmBtn.setAttribute('data-ks-modal-action', 'confirm');

      let settled = false;
      const onKeyDown = ev => {
        if (ev?.key === 'Escape') finish(null);
      };
      const cleanup = () => {
        try {
          DOC.removeEventListener?.('keydown', onKeyDown);
        } catch {}
        removeNode(overlay);
      };
      const finish = value => {
        if (settled) return;
        settled = true;
        if (activeModalClose === closeOnAbort) activeModalClose = null;
        cleanup();
        resolve(value);
      };
      const submit = () => {
        const clean = safeText(input.value).trim();
        if (!clean) {
          errMsg.textContent = '名称不能为空，请输入后再确认。';
          try {
            input.focus?.();
          } catch {}
          return;
        }
        finish(clean);
      };
      const closeOnAbort = () => finish(null);
      activeModalClose = closeOnAbort;

      cancelBtn.addEventListener?.('click', () => finish(null));
      confirmBtn.addEventListener?.('click', submit);
      input.addEventListener?.('keydown', ev => {
        if (ev?.key === 'Enter') {
          ev.preventDefault?.();
          submit();
        }
      });
      overlay.addEventListener?.('click', ev => {
        if (ev?.target === overlay) finish(null);
      });
      DOC.addEventListener?.('keydown', onKeyDown);

      appendAll(btnRow, [cancelBtn, confirmBtn]);
      dialog.appendChild(btnRow);
      overlay.appendChild(dialog);
      const mountTarget = DOC.body || activeRoot || DOC.documentElement;
      if (mountTarget) {
        mountTarget.appendChild(overlay);
        try {
          input.focus?.();
          input.select?.();
        } catch {}
      } else {
        finish(null);
      }
    });
  }

  function isHostCurrentlyGenerating() {
    const ctx = liveContext();
    if (ctx?.is_send_press === true || HOST?.is_send_press === true) return true;
    if (ctx?.streamingProcessor) return true;
    if (DOC?.body?.dataset?.generating === 'true') return true;
    const sendBtn = DOC?.getElementById?.('send_but') || DOC?.querySelector?.('#send_but');
    if (sendBtn?.classList && typeof sendBtn.classList.contains === 'function' && sendBtn.classList.contains('displayNone')) {
      return true;
    }
    return false;
  }

  async function deliverOpeningPrompt(promptText, options = {}) {
    const text = safeText(promptText).trim();
    if (!text) return { ok: false, reason: '开场引导词为空' };
    lastOpeningPromptText = text;
    if (!DOC) return { ok: false, reason: '宿主文档不可用' };

    const textarea = DOC.getElementById?.('send_textarea') || DOC.querySelector?.('#send_textarea');
    if (!textarea) {
      if (options.showMissingToast) {
        lockedPreviewExpanded = true;
        previewExpanded = true;
        if (isOpeningLocked()) renderLockedView(readCurrentMvuStatData());
        showOpeningToast('未检测到酒馆输入栏，已在下方展开开场引导词供复制。', true);
      }
      return { ok: false, reason: '未找到酒馆输入栏 #send_textarea', filled: false, sent: false };
    }

    const autoClickSend = options.autoClickSend === true;
    const existingText = safeText(textarea.value).trim();
    if (existingText) {
      const confirmed = await openConfirmModal({
        title: '替换输入栏现有内容？',
        message: '当前输入栏已有未发送内容，是否用生成的开场引导词替换？',
        confirmLabel: autoClickSend ? '替换并发送' : '替换并填入',
        cancelLabel: '保留原内容',
      });
      if (!confirmed) {
        lockedPreviewExpanded = true;
        previewExpanded = true;
        if (isOpeningLocked()) {
          renderLockedView(readCurrentMvuStatData());
        } else {
          renderLobby();
        }
        const copied = await copyTextToClipboard(text);
        showOpeningToast(
          copied
            ? '已保留输入栏原内容，开场引导词已展开预览并复制到剪贴板。'
            : '已保留输入栏原内容，开场引导词已展开在下方预览区。',
          false,
        );
        return { ok: false, cancelled: true, filled: false, sent: false, copied };
      }
    }

    textarea.value = text;
    try {
      const Evt = HOST?.Event || globalThis.Event;
      if (typeof Evt === 'function') {
        textarea.dispatchEvent?.(new Evt('input', { bubbles: true }));
        textarea.dispatchEvent?.(new Evt('change', { bubbles: true }));
      }
    } catch {}

    if (!autoClickSend) {
      showOpeningToast('开场引导词已填入酒馆输入栏，检查无误后可直接发送。', false);
      return { ok: true, filled: true, sent: false };
    }

    const sendBtn = DOC.getElementById?.('send_but') || DOC.querySelector?.('#send_but');
    const generating = isHostCurrentlyGenerating();
    if (!sendBtn || sendBtn.disabled || generating) {
      showOpeningToast(
        generating
          ? '酒馆当前正在生成回复，开场引导词已保留在输入栏中，请稍后点击发送。'
          : '发送按钮暂不可用，开场引导词已填入输入栏，请手动点击发送。',
        false,
      );
      return { ok: true, filled: true, sent: false, deferred: true };
    }

    try {
      if (typeof sendBtn.click === 'function') {
        sendBtn.click();
        showOpeningToast('开场已锁定并自动发送开场引导词，正在生成正文…', false);
        return { ok: true, filled: true, sent: true };
      }
    } catch {}

    showOpeningToast('开场引导词已填入输入栏，请手动点击发送。', false);
    return { ok: true, filled: true, sent: false };
  }

  async function lockOpening(overrideDraft = null, options = {}) {
    if (destroyed) return { ok: false, reason: '实例已卸载' };
    if (lockBusy) return { ok: false, reason: '正在锁定开局，请稍候…' };
    if (isOpeningLocked()) {
      renderLockedView(readCurrentMvuStatData());
      return { ok: true, alreadyLocked: true, stat_data: readCurrentMvuStatData() };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const candidate = overrideDraft ? normalizeDraft({ ...draft, ...overrideDraft }) : normalizeDraft(draft);
    if (!safeText(candidate.playerName).trim()) {
      setStatusMessage('请先填写主角姓名，再锁定开局。', true);
      focusControl('ks-char-name');
      return { ok: false, reason: '主角姓名不能为空' };
    }

    lockBusy = true;
    setLockButtonBusy(true);
    setStatusMessage('正在初始化变量并锁定 0 楼开局…', false);

    try {
      draft = candidate;
      const bridge = ensureMvuBridge();
      const targetOption = { type: 'message', message_id: 0 };
      const existingData = bridge.getMvuDataSafe({ type: 'message', message_id: 0 });
      const existingStat = existingData && !existingData.__ksFallback ? existingData.stat_data : null;
      const nextStatData = buildStatData(draft, existingStat);

      // P0 #1: Preserve FULL MVU envelope (initialized_lorebooks, schema, etc.) so editing floor 0
      // NEVER triggers MagVarUpdate [InitVar] re-initialization wipe.
      const baseEnvelope = (existingData && typeof existingData === 'object' && !Array.isArray(existingData))
        ? cloneJson(existingData)
        : {};
      delete baseEnvelope.__ksFallback;
      const wbName = getRegistryMeta().worldbookName || 'KinderSurprise';
      const prevInitLb = baseEnvelope.initialized_lorebooks;
      let initializedLorebooks;
      if (Array.isArray(prevInitLb)) {
        initializedLorebooks = prevInitLb.includes(wbName) ? prevInitLb : [...prevInitLb, wbName];
      } else if (prevInitLb && typeof prevInitLb === 'object') {
        initializedLorebooks = { ...prevInitLb, [wbName]: prevInitLb[wbName] ?? [] };
      } else {
        initializedLorebooks = [wbName];
      }

      const nextMvuPayload = {
        ...baseEnvelope,
        initialized_lorebooks: initializedLorebooks,
        stat_data: nextStatData,
        display_data: cloneJson(baseEnvelope.display_data || {}),
        delta_data: cloneJson(baseEnvelope.delta_data || {}),
      };

      await bridge.replaceMvuDataSafe(nextMvuPayload, targetOption);

      const configSnapshot = {
        version: getRegistryMeta().version,
        locked: true,
        lockedAt: nextStatData.元数据.最后更新,
        worldId: nextStatData.世界.作品ID,
        playMode: nextStatData.控制.自由模式 ? 'free' : 'mainline',
        chapterNum: nextStatData.世界.章节号,
        protagonistMode: nextStatData.世界线.原著主角处理模式,
        playedProtagonistId: nextStatData.世界线.扮演原著主角ID,
        crossWorldEnabled: nextStatData.控制.跨作品启用 !== false,
        specialDesireProtection: nextStatData.控制.特殊角色情欲保护,
        autoSendOpening: draft.autoSendOpening !== false,
        detailLimit: nextStatData.控制.详细角色上限,
        companions: cloneJson(nextStatData.元数据.跨界嘉宾配置),
      };

      const ctx = liveContext();
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (meta && typeof meta === 'object') {
        meta[CHAT_META_CONFIG_KEY] = cloneJson(configSnapshot);
        try {
          ctx?.saveMetadataDebounced?.();
        } catch {}
      }
      writeStorageJson(STORAGE_LAST_CONFIG_KEY, {
        ...configSnapshot,
        draft: cloneJson(draft),
      });
      removeStorageItem(`${STORAGE_DRAFT_PREFIX}${getCurrentChatKey()}`);

      // Trigger initial worldbook sync, Character Format v1 loadout backfill, and status bar refresh.
      try {
        if (typeof HOST?.__KS_CONSOLE__?.syncWorldbook === 'function') {
          await HOST.__KS_CONSOLE__.syncWorldbook();
        }
      } catch (error) {
        console.warn('[KinderSurprise] Initial worldbook sync warning:', error);
      }

      let finalStatData = nextStatData;
      try {
        if (typeof HOST?.__KS_CONSOLE__?.backfillCharacterLoadouts === 'function') {
          await HOST.__KS_CONSOLE__.backfillCharacterLoadouts(false);
          const refreshed = readCurrentMvuStatData();
          if (refreshed && refreshed.元数据?.身份锁定 === true) {
            finalStatData = refreshed;
          }
        }
      } catch (error) {
        console.warn('[KinderSurprise] Initial character loadout backfill warning:', error);
      }

      try {
        HOST?.__KS_CONSOLE__?.refreshStatusBars?.(finalStatData);
      } catch {}

      await updateFloorZeroMessage(finalStatData);

      try {
        if (typeof bridge.flushChatSave === 'function') {
          await bridge.flushChatSave();
        }
      } catch (error) {
        console.warn('[KinderSurprise] Chat save flush warning:', error);
      }

      const openingPrompt = buildOpeningPromptText(draft, finalStatData);
      lastOpeningPromptText = openingPrompt;
      lastLockedSummary = { stat_data: finalStatData, config: configSnapshot, openingPrompt };
      renderLockedView(finalStatData);
      dispatchStateUpdatedEvent({
        source: 'opening',
        locked: true,
        stat_data: finalStatData,
        config: configSnapshot,
        openingPrompt,
      });

      // Stage 2.7: Deliver opening prompt to #send_textarea (and auto-click #send_but when enabled).
      let promptDelivery = { skipped: true };
      const shouldDeliver = opts.fromUi === true || opts.autoSend === true || opts.fillTextarea === true;
      if (shouldDeliver && !(opts.autoSend === false && opts.fromUi !== true && opts.fillTextarea !== true)) {
        const autoClickSend = opts.autoSend !== undefined
          ? Boolean(opts.autoSend)
          : (draft.autoSendOpening !== false);
        promptDelivery = await deliverOpeningPrompt(openingPrompt, {
          autoClickSend,
          showMissingToast: false,
        });
      }

      return {
        ok: true,
        stat_data: finalStatData,
        config: configSnapshot,
        openingPrompt,
        promptDelivery,
      };
    } catch (error) {
      console.error('[KinderSurprise] Opening lock failed:', error);
      setStatusMessage(`开局锁定失败：${safeText(error?.message || error)}`, true);
      return { ok: false, reason: safeText(error?.message || error) };
    } finally {
      lockBusy = false;
      setLockButtonBusy(false);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Safe DOM Helpers (100% createElement + textContent, zero markup parsing)
  // ---------------------------------------------------------------------------
  function el(tag, className = '', text = '') {
    const node = DOC.createElement(tag);
    if (className) node.className = className;
    if (text !== '' && text !== null && text !== undefined) {
      node.textContent = String(text);
    }
    return node;
  }

  function appendAll(parent, children) {
    if (!parent) return parent;
    children.forEach(child => {
      if (child === null || child === undefined || child === false) return;
      if (typeof child === 'string' || typeof child === 'number') {
        if (typeof DOC.createTextNode === 'function') {
          parent.appendChild(DOC.createTextNode(String(child)));
        } else {
          parent.appendChild(el('span', '', String(child)));
        }
      } else {
        parent.appendChild(child);
      }
    });
    return parent;
  }

  function clearNode(node) {
    if (!node) return;
    if (typeof node.removeChild === 'function') {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
      return;
    }
    if (typeof node.replaceChildren === 'function') {
      node.replaceChildren();
      return;
    }
    node.textContent = '';
  }

  function removeNode(node) {
    if (!node) return;
    if (typeof node.remove === 'function') {
      node.remove();
    } else if (node.parentNode && typeof node.parentNode.removeChild === 'function') {
      node.parentNode.removeChild(node);
    }
  }

  function byId(root, id) {
    if (!root) return null;
    if (typeof root.querySelector === 'function') {
      const found = root.querySelector(`#${id}`);
      if (found) return found;
    }
    return typeof DOC?.getElementById === 'function' ? DOC.getElementById(id) : null;
  }

  function focusControl(id) {
    const node = byId(activeRoot, id);
    if (node && typeof node.focus === 'function') {
      try {
        node.focus();
      } catch {}
    }
  }

  function setStatusMessage(message, isError = false) {
    const box = byId(activeRoot, 'ks-opening-status');
    if (!box) return;
    box.textContent = safeText(message);
    if (box.classList && typeof box.classList.toggle === 'function') {
      box.classList.toggle('is-error', Boolean(isError));
    }
  }

  function setLockButtonBusy(busy) {
    const btn = byId(activeRoot, 'ks-opening-lock');
    if (!btn) return;
    btn.disabled = Boolean(busy);
    btn.textContent = busy ? '正在锁定并写入状态…' : '锁定开局并启程';
  }

  // ---------------------------------------------------------------------------
  // 9. Scoped CSS (strictly #ks-opening-root / .ks-opening-* prefixed, responsive)
  // ---------------------------------------------------------------------------
  const OPENING_CSS = `
#ks-opening-mount { display: block; width: 100%; max-width: 100%; }
#ks-opening-root, #ks-opening-root * { box-sizing: border-box; }
#ks-opening-root {
  --ks-theme: #38bdf8;
  --ks-accent: #f59e0b;
  --ks-bg: #0b1120;
  --ks-surface: #111827;
  --ks-surface-alt: #172033;
  --ks-border: rgba(148, 163, 184, 0.22);
  --ks-text: #f1f5f9;
  --ks-muted: #94a3b8;
  --ks-danger: #f87171;
  --ks-success: #34d399;
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
  color: var(--ks-text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 14px;
  line-height: 1.55;
  margin: 6px 0;
}
#ks-opening-root .ks-opening-shell {
  width: 100%;
  max-width: 100%;
  border-radius: 16px;
  border: 1px solid var(--ks-border);
  background: linear-gradient(155deg, #0b1120 0%, #10192d 55%, #0f172a 100%);
  box-shadow: 0 18px 42px rgba(2, 6, 23, 0.45);
  overflow: hidden;
}
#ks-opening-root .ks-opening-header {
  position: relative;
  padding: 20px 22px 18px;
  border-bottom: 1px solid var(--ks-border);
  background:
    radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--ks-theme) 22%, transparent), transparent 48%),
    radial-gradient(circle at 10% 90%, color-mix(in srgb, var(--ks-accent) 16%, transparent), transparent 44%),
    rgba(15, 23, 42, 0.72);
}
#ks-opening-root .ks-opening-eyebrow {
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ks-theme);
  font-weight: 700;
  margin-bottom: 4px;
}
#ks-opening-root .ks-opening-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-subtitle {
  margin: 6px 0 14px;
  color: var(--ks-muted);
  font-size: 13px;
}
#ks-opening-root .ks-opening-ribbon {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
#ks-opening-root .ks-opening-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.78);
  font-size: 12px;
  max-width: 100%;
  min-width: 0;
}
#ks-opening-root .ks-opening-chip-label {
  color: var(--ks-muted);
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-chip-val {
  color: #f8fafc;
  font-weight: 600;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(245, 158, 11, 0.12);
  border-bottom: 1px solid rgba(245, 158, 11, 0.34);
  color: #fde68a;
  font-size: 12.5px;
}
#ks-opening-root .ks-opening-notice-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-notice-close {
  flex-shrink: 0;
  border: 1px solid rgba(253, 230, 138, 0.4);
  background: transparent;
  color: #fde68a;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}
#ks-opening-root .ks-opening-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
#ks-opening-root .ks-opening-section {
  background: rgba(17, 24, 39, 0.78);
  border: 1px solid var(--ks-border);
  border-radius: 12px;
  padding: 16px;
  min-width: 0;
}
#ks-opening-root .ks-opening-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-sec-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #f8fafc;
}
#ks-opening-root .ks-opening-sec-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #0b1120;
  background: var(--ks-theme);
}
#ks-opening-root .ks-opening-sec-hint {
  color: var(--ks-muted);
  font-size: 12px;
}
#ks-opening-root .ks-opening-world-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 12px;
}
#ks-opening-root .ks-opening-world-card {
  text-align: left;
  width: 100%;
  min-width: 0;
  padding: 0;
  border-radius: 12px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.85);
  color: var(--ks-text);
  cursor: pointer;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
#ks-opening-root .ks-opening-world-visual {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 160px;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(148, 163, 184, 0.2), rgba(15, 23, 42, 0.94));
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
#ks-opening-root .ks-opening-world-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 25%;
}
#ks-opening-root .ks-opening-world-body {
  padding: 13px 14px 14px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
#ks-opening-root .ks-opening-preset-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  color: var(--ks-text);
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-card.is-selected {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.14);
}
#ks-opening-root .ks-opening-preset-meta {
  flex: 1;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-name {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-preset-role {
  font-size: 11.5px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-world-card:hover {
  border-color: var(--ks-theme);
}
#ks-opening-root .ks-opening-world-card.is-selected {
  border-color: var(--ks-theme);
  box-shadow: 0 0 0 1px var(--ks-theme), 0 8px 20px rgba(2, 6, 23, 0.35);
  background: linear-gradient(145deg, rgba(56, 189, 248, 0.14), rgba(23, 32, 51, 0.92));
}
#ks-opening-root .ks-opening-world-top {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin-bottom: 6px;
}
#ks-opening-root .ks-opening-world-name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-world-ver {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  line-height: 1.2;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: var(--ks-muted);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
#ks-opening-root .ks-opening-world-tag {
  font-size: 12.5px;
  color: var(--ks-muted);
  margin: 0 0 10px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-world-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
#ks-opening-root .ks-opening-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.7);
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-mode-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
#ks-opening-root .ks-opening-mode-btn {
  text-align: left;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  color: var(--ks-text);
  cursor: pointer;
  min-width: 0;
}
#ks-opening-root .ks-opening-mode-btn.is-active {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.14);
}
#ks-opening-root .ks-opening-mode-btn strong {
  display: block;
  font-size: 14px;
  margin-bottom: 3px;
}
#ks-opening-root .ks-opening-mode-btn small {
  display: block;
  color: var(--ks-muted);
  font-size: 12px;
}
#ks-opening-root .ks-opening-protag-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
#ks-opening-root .ks-opening-protag-btn {
  text-align: left;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  color: var(--ks-text);
  cursor: pointer;
  min-width: 0;
}
#ks-opening-root .ks-opening-protag-btn.is-active {
  border-color: var(--ks-accent);
  background: rgba(245, 158, 11, 0.14);
}
#ks-opening-root .ks-opening-protag-btn strong {
  display: block;
  font-size: 13px;
  margin-bottom: 2px;
}
#ks-opening-root .ks-opening-protag-btn small {
  display: block;
  font-size: 11.5px;
  color: var(--ks-muted);
}
#ks-opening-root .ks-opening-note {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  font-size: 12.5px;
  margin-bottom: 12px;
}
#ks-opening-root .ks-opening-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
}
#ks-opening-root .ks-opening-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
#ks-opening-root .ks-opening-field.is-wide {
  grid-column: 1 / -1;
}
#ks-opening-root .ks-opening-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-input,
#ks-opening-root .ks-opening-select,
#ks-opening-root .ks-opening-textarea {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  padding: 8px 10px;
  font-size: 13.5px;
  font-family: inherit;
}
#ks-opening-root .ks-opening-textarea {
  resize: vertical;
  min-height: 64px;
}
#ks-opening-root .ks-opening-input:focus,
#ks-opening-root .ks-opening-select:focus,
#ks-opening-root .ks-opening-textarea:focus {
  outline: 2px solid var(--ks-theme);
  outline-offset: 1px;
  border-color: var(--ks-theme);
}
#ks-opening-root .ks-opening-select:disabled,
#ks-opening-root .ks-opening-input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
#ks-opening-root .ks-opening-comp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  gap: 12px;
}
#ks-opening-root .ks-opening-comp-card {
  border-radius: 11px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
#ks-opening-root .ks-opening-comp-card.is-present {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.1);
}
#ks-opening-root .ks-opening-comp-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
#ks-opening-root .ks-opening-avatar {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 16px;
  color: #ffffff;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-avatar-monogram {
  position: relative;
  z-index: 1;
  line-height: 1;
}
#ks-opening-root .ks-opening-avatar-img {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
#ks-opening-root .ks-opening-avatar-img[data-ks-crop="fullbody"] {
  object-position: center top;
  transform: scale(2.15);
  transform-origin: 50% 14%;
}
#ks-opening-root .ks-opening-badge-twin {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.25);
  border: 1px solid rgba(56, 189, 248, 0.45);
}
#ks-opening-root .ks-opening-badge-preview {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.4);
}
#ks-opening-root .ks-opening-comp-info {
  flex: 1;
  min-width: 0;
}
#ks-opening-root .ks-opening-comp-name {
  font-weight: 700;
  font-size: 14px;
  color: #f8fafc;
}
#ks-opening-root .ks-opening-comp-sub {
  font-size: 12px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-summary {
  font-size: 12.5px;
  color: #cbd5e1;
  margin: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
#ks-opening-root .ks-opening-toggle-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #f8fafc;
  min-height: 32px;
}
#ks-opening-root .ks-opening-switch-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.65);
}
#ks-opening-root .ks-opening-switch-desc {
  font-size: 12px;
  color: var(--ks-muted);
  margin: 0;
}
#ks-opening-root .ks-opening-footer {
  padding: 14px 20px;
  border-top: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.88);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-status {
  flex: 1;
  min-width: 180px;
  font-size: 12.5px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-status.is-error {
  color: var(--ks-danger);
  font-weight: 600;
}
#ks-opening-root .ks-opening-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 8px 16px;
  border-radius: 9px;
  border: 1px solid var(--ks-border);
  background: rgba(30, 41, 59, 0.9);
  color: #f8fafc;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
#ks-opening-root .ks-opening-btn-primary {
  border-color: var(--ks-theme);
  background: linear-gradient(135deg, var(--ks-theme), #0284c7);
  color: #082f49;
}
#ks-opening-root .ks-opening-btn-danger,
#ks-opening-modal-overlay .ks-opening-btn-danger {
  border-color: rgba(248, 113, 113, 0.55);
  background: rgba(185, 28, 28, 0.85);
  color: #fef2f2;
}
#ks-opening-root .ks-opening-btn-sm {
  min-height: 32px;
  padding: 5px 10px;
  font-size: 12px;
  border-radius: 7px;
}
#ks-opening-root .ks-opening-btn:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}
#ks-opening-root .ks-opening-dep-bar {
  padding: 10px 16px;
  border-bottom: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.86);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-dep-bar.is-ok {
  background: rgba(16, 185, 129, 0.1);
  border-bottom-color: rgba(52, 211, 153, 0.28);
}
#ks-opening-root .ks-opening-dep-bar.is-warn {
  background: rgba(245, 158, 11, 0.12);
  border-bottom-color: rgba(245, 158, 11, 0.34);
}
#ks-opening-root .ks-opening-dep-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-dep-summary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e8f0;
  min-width: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-dep-bar.is-ok .ks-opening-dep-summary { color: #6ee7b7; }
#ks-opening-root .ks-opening-dep-bar.is-warn .ks-opening-dep-summary { color: #fde68a; }
#ks-opening-root .ks-opening-dep-toggle {
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: rgba(15, 23, 42, 0.65);
  color: #cbd5e1;
  border-radius: 7px;
  padding: 3px 10px;
  font-size: 11.5px;
  cursor: pointer;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-dep-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 8px;
}
#ks-opening-root .ks-opening-dep-item {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.72);
  font-size: 12px;
  min-width: 0;
}
#ks-opening-root .ks-opening-dep-item.is-ok { border-color: rgba(52, 211, 153, 0.35); }
#ks-opening-root .ks-opening-dep-item.is-warn { border-color: rgba(245, 158, 11, 0.45); }
#ks-opening-root .ks-opening-dep-item-title {
  font-weight: 700;
  color: #f8fafc;
  margin-bottom: 2px;
}
#ks-opening-root .ks-opening-dep-item.is-ok .ks-opening-dep-item-title { color: #6ee7b7; }
#ks-opening-root .ks-opening-dep-item.is-warn .ks-opening-dep-item-title { color: #fde68a; }
#ks-opening-root .ks-opening-dep-item-detail {
  color: var(--ks-muted);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-dep-item-hint {
  margin-top: 4px;
  color: #fcd34d;
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-toast {
  margin: 10px 16px 0;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(14, 116, 144, 0.22);
  color: #e0f2fe;
  font-size: 12.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-toast.is-error {
  border-color: rgba(248, 113, 113, 0.5);
  background: rgba(185, 28, 28, 0.22);
  color: #fecaca;
}
#ks-opening-root .ks-opening-preset-bar {
  background: rgba(17, 24, 39, 0.84);
  border: 1px solid var(--ks-border);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-select {
  flex: 1 1 200px;
  min-width: 0;
}
#ks-opening-root .ks-opening-custom-block {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed rgba(148, 163, 184, 0.22);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-custom-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-custom-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-custom-row {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) minmax(150px, 2fr) auto;
  gap: 8px;
  align-items: center;
  min-width: 0;
}
#ks-opening-root .ks-opening-custom-row.is-item-row {
  grid-template-columns: minmax(100px, 1.1fr) 74px minmax(130px, 1.8fr) auto;
}
#ks-opening-root .ks-opening-preview-panel {
  border-top: 1px solid var(--ks-border);
  background: rgba(11, 17, 32, 0.92);
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-preview-title {
  font-size: 13px;
  font-weight: 700;
  color: #e2e8f0;
}
#ks-opening-root .ks-opening-preview-area {
  width: 100%;
  min-height: 140px;
  max-height: 300px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.94);
  color: #e2e8f0;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.55;
  font-family: inherit;
  resize: vertical;
}
#ks-opening-root .ks-opening-footer-main {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-autosend-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e8f0;
  cursor: pointer;
}
#ks-opening-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: auto;
  bottom: auto;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 99982;
  background: rgba(2, 6, 23, 0.76);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
}
#ks-opening-modal-overlay .ks-opening-modal-dialog {
  width: min(440px, calc(100vw - 32px));
  max-height: 82dvh;
  overflow-y: auto;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: linear-gradient(155deg, #0f172a 0%, #111827 100%);
  box-shadow: 0 22px 54px rgba(2, 6, 23, 0.65);
  padding: 18px;
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
}
#ks-opening-modal-overlay .ks-opening-modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}
#ks-opening-modal-overlay .ks-opening-modal-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #cbd5e1;
  overflow-wrap: anywhere;
}
#ks-opening-modal-overlay .ks-opening-input {
  width: 100%;
  box-sizing: border-box;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.36);
  background: rgba(15, 23, 42, 0.94);
  color: #f8fafc;
  padding: 9px 11px;
  font-size: 13.5px;
  font-family: inherit;
}
#ks-opening-modal-overlay .ks-opening-modal-error {
  min-height: 16px;
  font-size: 12px;
  color: #fca5a5;
}
#ks-opening-modal-overlay .ks-opening-modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-modal-overlay .ks-opening-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 7px 14px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.92);
  color: #f8fafc;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
#ks-opening-modal-overlay .ks-opening-btn-primary {
  border-color: #38bdf8;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #082f49;
}
#ks-opening-root.is-locked .ks-opening-locked-card {
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(52, 211, 153, 0.38);
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0.95));
  display: flex;
  flex-direction: column;
  gap: 12px;
}
#ks-opening-root.is-locked .ks-opening-locked-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root.is-locked .ks-opening-locked-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.42);
  color: #6ee7b7;
  font-size: 12px;
  font-weight: 700;
}
#ks-opening-root.is-locked .ks-opening-locked-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 8px;
}
#ks-opening-root.is-locked .ks-opening-locked-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
  min-width: 0;
}
#ks-opening-root.is-locked .ks-opening-locked-item span {
  display: block;
  font-size: 11.5px;
  color: var(--ks-muted);
}
#ks-opening-root.is-locked .ks-opening-locked-item strong {
  display: block;
  font-size: 13px;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
@media (max-width: 640px) {
  #ks-opening-root .ks-opening-header { padding: 14px; }
  #ks-opening-root .ks-opening-body { padding: 12px; gap: 12px; }
  #ks-opening-root .ks-opening-section { padding: 12px; }
  #ks-opening-root .ks-opening-preset-bar { padding: 10px 12px; }
  #ks-opening-root .ks-opening-preset-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    align-items: stretch;
  }
  #ks-opening-root .ks-opening-preset-select,
  #ks-opening-root #ks-preset-apply-last,
  #ks-opening-root #ks-preset-import {
    grid-column: 1 / -1;
    width: 100%;
  }
  #ks-opening-root .ks-opening-preset-row .ks-opening-btn {
    width: 100%;
    min-width: 0;
    padding: 6px 8px;
    white-space: nowrap;
  }
  #ks-opening-root .ks-opening-custom-row,
  #ks-opening-root .ks-opening-custom-row.is-item-row {
    grid-template-columns: 1fr;
  }
  #ks-opening-root .ks-opening-preview-panel { padding: 10px 12px; }
  #ks-opening-root .ks-opening-footer { padding: 12px; flex-direction: column; align-items: stretch; }
  #ks-opening-root .ks-opening-actions { width: 100%; }
  #ks-opening-root .ks-opening-btn { flex: 1 1 auto; min-height: 40px; white-space: nowrap; }
}
`;

  function ensureStyles() {
    if (!DOC) return;
    const existing = typeof DOC.getElementById === 'function' ? DOC.getElementById(STYLE_ID) : null;
    if (existing) {
      if (existing.textContent !== OPENING_CSS) existing.textContent = OPENING_CSS;
      return;
    }
    const style = DOC.createElement('style');
    style.id = STYLE_ID;
    style.textContent = OPENING_CSS;
    const target = DOC.head || DOC.documentElement || DOC.body;
    if (target) target.appendChild(style);
  }

  function removeStyles() {
    if (!DOC) return;
    const existing = typeof DOC.getElementById === 'function'
      ? DOC.getElementById(STYLE_ID)
      : DOC.querySelector?.(`#${STYLE_ID}`);
    if (existing) removeNode(existing);
  }

  // ---------------------------------------------------------------------------
  // 10. Read-Only Regex Notice Detection (ZERO tampering with ST settings!)
  // ---------------------------------------------------------------------------
  function shouldShowRegexNotice() {
    if (regexNoticeDismissed || !DOC) return false;
    try {
      if (typeof HOST?.__KS_CONSOLE__?.isRegexNoticeNeeded === 'function') {
        return Boolean(HOST.__KS_CONSOLE__.isRegexNoticeNeeded());
      }
    } catch {}
    try {
      const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
      const rawText = safeText(floor0?.textContent || '');
      if (rawText.includes('<StatusPlaceHolderImpl/>')) return true;
    } catch {}
    return false;
  }

  // ---------------------------------------------------------------------------
  // 11. Lobby UI Rendering (pure DOM creation, fully responsive)
  // ---------------------------------------------------------------------------
  function findMountNode() {
    if (!DOC) return null;
    const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
    if (floor0) {
      const inFloor0 = floor0.querySelector?.(`#${MOUNT_ID}`)
        || floor0.querySelector?.('[data-ks-opening="1"]');
      if (inFloor0) return inFloor0;
    }
    return DOC.getElementById?.(MOUNT_ID)
      || DOC.querySelector?.(`#${MOUNT_ID}`)
      || DOC.querySelector?.('[data-ks-opening="1"]')
      || null;
  }

  function hideFallbackNotice() {
    if (!DOC) return;
    const shell = DOC.getElementById?.(SHELL_ID) || DOC.querySelector?.(`#${SHELL_ID}`);
    const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
    const seen = new Set();
    [shell, floor0].filter(Boolean).forEach(container => {
      const nodes = typeof container.querySelectorAll === 'function'
        ? [...container.querySelectorAll('.ks-fallback, .custom-ks-fallback')]
        : [
          container.querySelector?.('.ks-fallback'),
          container.querySelector?.('.custom-ks-fallback'),
        ].filter(Boolean);
      nodes.forEach(node => {
        if (!node || seen.has(node)) return;
        seen.add(node);
        node.hidden = true;
        if (node.style) node.style.display = 'none';
      });
    });
  }

  function makeField(labelText, control, wide = false) {
    const wrap = el('label', `ks-opening-field${wide ? ' is-wide' : ''}`);
    wrap.appendChild(el('span', 'ks-opening-label', labelText));
    wrap.appendChild(control);
    return wrap;
  }

  function makeInput(id, fieldName, value, placeholder = '', type = 'text') {
    const input = el('input', 'ks-opening-input');
    input.id = id;
    input.type = type;
    input.value = safeText(value);
    if (placeholder) input.placeholder = placeholder;
    input.setAttribute('data-ks-field', fieldName);
    return input;
  }

  function makeTextarea(id, fieldName, value, placeholder = '', rows = 2) {
    const area = el('textarea', 'ks-opening-textarea');
    area.id = id;
    area.rows = rows;
    area.value = safeText(value);
    if (placeholder) area.placeholder = placeholder;
    area.setAttribute('data-ks-field', fieldName);
    return area;
  }

  function makeSection(badgeText, titleText, hintText = '') {
    const sec = el('section', 'ks-opening-section');
    const head = el('div', 'ks-opening-sec-head');
    const title = el('h3', 'ks-opening-sec-title');
    title.appendChild(el('span', 'ks-opening-sec-badge', badgeText));
    title.appendChild(el('span', '', titleText));
    head.appendChild(title);
    if (hintText) {
      head.appendChild(el('span', 'ks-opening-sec-hint', hintText));
    }
    sec.appendChild(head);
    return sec;
  }

  function isPlaceholderDraftValue(key, value) {
    const text = safeText(value).trim();
    if (!text) return true;
    if (key === 'gender' && (text === '未指定' || text === '未设定' || text === '未知')) return true;
    if (key === 'playerName' && text === getHostUserName()) return true;
    return false;
  }

  function applyProtagonistPreset(preset, forceOverwrite = false) {
    if (!preset) return;
    const fill = (key, val) => {
      const next = safeText(val).trim();
      if (!next) return;
      if (forceOverwrite || isPlaceholderDraftValue(key, draft[key])) {
        draft[key] = next;
      }
    };
    if (!preset.isCustom) {
      fill('playerName', preset.defaultName || preset.name);
    }
    fill('gender', preset.gender);
    if (forceOverwrite || !draft.age || draft.age === 18) {
      draft.age = clampInt(preset.age, 0, 9999, 18);
    }
    fill('raceOrigin', preset.raceOrigin);
    fill('faction', preset.faction);
    fill('personality', preset.personality);
    fill('appearance', preset.appearance);
    fill('outfitTop', preset.outfitTop);
    fill('outfitBottom', preset.outfitBottom);
    fill('outfitAccessory', preset.outfitAccessory);
    fill('outfitOther', preset.outfitOther);
    fill('goal', preset.goal);
    fill('summary', preset.summary);
  }

  function buildAvatarNode(monogram, bgColor, portraitUrl, altText, avatarCrop = 'headshot') {
    const box = el('div', 'ks-opening-avatar');
    if (box.style) box.style.background = safeCssColor(bgColor, '#475569');
    box.appendChild(el('span', 'ks-opening-avatar-monogram', monogram || '?'));
    const cleanUrl = safeText(portraitUrl).trim();
    if (cleanUrl) {
      const img = el('img', 'ks-opening-avatar-img');
      img.alt = safeText(altText || monogram || '');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      if (avatarCrop === 'fullbody') {
        img.setAttribute('data-ks-crop', 'fullbody');
      }
      attachSafeDualImage(img, cleanUrl, {
        onAllFailed: () => {
          if (img.style) img.style.display = 'none';
          img.hidden = true;
        },
      });
      box.appendChild(img);
    }
    return box;
  }

  function buildWorldSceneBanner(world) {
    const banner = el('div', 'ks-opening-world-visual');
    const c1 = safeCssColor(world?.themeColor, '#475569');
    const c2 = safeCssColor(world?.accentColor, '#94a3b8');
    if (banner.style) {
      banner.style.background = `linear-gradient(135deg, ${c1}55 0%, #0f172a 60%, ${c2}33 100%)`;
    }
    const sceneUrl = safeText(world?.sceneUrl || (Array.isArray(world?.sceneUrls) ? world.sceneUrls[0] : '')).trim();
    if (sceneUrl) {
      const img = el('img', 'ks-opening-world-img');
      img.alt = safeText(world?.name || world?.id || '');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      attachSafeDualImage(img, sceneUrl, {
        onAllFailed: () => {
          if (img.style) img.style.display = 'none';
          img.hidden = true;
        },
      });
      banner.appendChild(img);
    }
    return banner;
  }

  function renderLockedView(statData) {
    const mountNode = activeMount || findMountNode();
    if (!mountNode || !DOC) return false;
    activeMount = mountNode;
    clearUiDisposers();
    clearNode(mountNode);
    hideFallbackNotice();

    const meta = getRegistryMeta();
    const stat = statData || lastLockedSummary?.stat_data || readCurrentMvuStatData() || createBlankStatData();
    const world = getWorldById(stat?.世界?.作品ID);
    const currency = getWorldCurrency(world);
    const terminalLabel = safeText(world?.terminalTitle || meta.terminalTitleFallback || '通讯终端');
    const isFreeLocked = Boolean(stat?.控制?.自由模式);
    const lockedChapterNum = clampInt(stat?.世界?.章节号, 1, 999, 1);
    const presentRoles = Object.entries(stat?.角色状态 || {})
      .filter(([, r]) => r && r.当前在场)
      .map(([roleId, r]) => formatLockedRoleLabel(roleId, r, isFreeLocked, true, lockedChapterNum))
      .filter(Boolean);

    const root = el('div', 'ks-opening-root is-locked');
    root.id = ROOT_ID;
    root.setAttribute('data-ks-opening-root', '1');
    root.setAttribute('data-ks-locked', '1');
    if (root.style && typeof root.style.setProperty === 'function') {
      root.style.setProperty('--ks-theme', safeCssColor(world?.themeColor, '#38bdf8'));
      root.style.setProperty('--ks-accent', safeCssColor(world?.accentColor, '#f59e0b'));
    }

    const card = el('div', 'ks-opening-locked-card');
    const head = el('div', 'ks-opening-locked-head');
    head.appendChild(el('strong', '', `${world?.name || stat?.世界?.大版本 || '当前世界'} · 开局已锁定`));
    head.appendChild(el('span', 'ks-opening-locked-badge', '0 楼状态已初始化'));
    card.appendChild(head);

    const grid = el('div', 'ks-opening-locked-grid');
    const addCell = (label, value) => {
      const item = el('div', 'ks-opening-locked-item');
      item.appendChild(el('span', '', label));
      item.appendChild(el('strong', '', value));
      grid.appendChild(item);
    };
    addCell('游玩模式', stat?.控制?.自由模式 ? '自由模式（跨界沙盒）' : `主线 · ${safeText(stat?.世界?.章节名 || '第 1 章')}`);
    addCell('主角身份', `${safeText(stat?.身份?.姓名 || '旅人')} · ${safeText(stat?.世界线?.原著主角处理模式 || '存在且顶替')}`);
    addCell('起始地点', safeText(stat?.世界?.地点?.显示名 || stat?.身份?.所在地点 || '初始地点'));
    addCell('起始时间', safeText(stat?.世界?.时间点 || '0001-01-01 08:00'));
    addCell('初始同行者', presentRoles.length ? presentRoles.join('、') : '独自启程');
    addCell('初始资金', `${clampInt(stat?.持有?.金钱, 0, 999999999, meta.defaultMoney)} ${currency.primaryName}`);
    addCell('跨界结缘池', stat?.控制?.跨作品启用 !== false ? '已启用' : '休眠中（纯原著）');
    addCell('特殊角色情欲保护', stat?.控制?.特殊角色情欲保护 !== false ? '已开启' : '已关闭');
    card.appendChild(grid);

    const actions = el('div', 'ks-opening-actions');
    const addShortcut = (label, handler) => {
      const btn = el('button', 'ks-opening-btn', label);
      btn.type = 'button';
      onUi(btn, 'click', () => {
        try {
          handler();
        } catch {}
      });
      actions.appendChild(btn);
    };
    addShortcut('剧情控制台', () => HOST?.__KS_CONSOLE__?.openPlotConsole?.());
    addShortcut('世界书控制', () => HOST?.__KS_CONSOLE__?.openWorldbookConsole?.());
    addShortcut(terminalLabel, () => HOST?.__KS_PHONE__?.open?.());

    const liveCtx = liveContext();
    const chatCount = Array.isArray(liveCtx?.chat) ? liveCtx.chat.length : 0;
    if (chatCount <= 1) {
      const sendPromptBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', '填入/发送开场引导词');
      sendPromptBtn.type = 'button';
      sendPromptBtn.id = 'ks-opening-resend-prompt';
      sendPromptBtn.setAttribute('data-ks-action', 'send-opening-prompt');
      onUi(sendPromptBtn, 'click', () => {
        const promptText = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
        void deliverOpeningPrompt(promptText, {
          autoClickSend: draft.autoSendOpening !== false,
          showMissingToast: true,
        });
      });
      actions.appendChild(sendPromptBtn);
    }
    card.appendChild(actions);

    const lockedToast = el(
      'div',
      `ks-opening-toast${activeToastError ? ' is-error' : ''}`,
      activeToastMessage,
    );
    lockedToast.id = 'ks-opening-toast';
    lockedToast.setAttribute('role', 'status');
    lockedToast.hidden = !activeToastMessage;
    card.appendChild(lockedToast);

    if (lockedPreviewExpanded) {
      const previewPanel = el('div', 'ks-opening-preview-panel');
      previewPanel.id = 'ks-opening-preview-panel';
      const pHead = el('div', 'ks-opening-preview-head');
      pHead.appendChild(el('span', 'ks-opening-preview-title', '开场引导词预览'));
      const pBtns = el('div', 'ks-opening-actions');
      const copyBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '复制开场词');
      copyBtn.type = 'button';
      copyBtn.id = 'ks-opening-copy-prompt';
      onUi(copyBtn, 'click', async () => {
        const text = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
        const ok = await copyTextToClipboard(text);
        showOpeningToast(ok ? '已复制开场引导词到剪贴板。' : '当前浏览器限制自动复制，请在下方文本框手动全选复制。', !ok);
      });
      const closeBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '收起');
      closeBtn.type = 'button';
      closeBtn.id = 'ks-opening-close-preview';
      onUi(closeBtn, 'click', () => {
        lockedPreviewExpanded = false;
        renderLockedView(stat);
      });
      appendAll(pBtns, [copyBtn, closeBtn]);
      appendAll(pHead, [pBtns]);
      const pArea = el('textarea', 'ks-opening-preview-area');
      pArea.id = 'ks-opening-preview-text';
      pArea.readOnly = true;
      pArea.value = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
      appendAll(previewPanel, [pHead, pArea]);
      card.appendChild(previewPanel);
    }

    root.appendChild(card);
    mountNode.appendChild(root);
    activeRoot = root;
    return true;
  }

  function renderLobby() {
    const mountNode = activeMount || findMountNode();
    if (!mountNode || !DOC) return false;
    activeMount = mountNode;

    if (isOpeningLocked()) {
      return renderLockedView(readCurrentMvuStatData());
    }

    clearUiDisposers();
    clearNode(mountNode);
    hideFallbackNotice();

    const meta = getRegistryMeta();
    const worlds = getWorldList();
    const world = getWorldById(draft.worldId);
    const chapters = getWorldChapters(world);
    const chapter = chapters.find(c => c.num === draft.chapterNum) || chapters[0];
    const currency = getWorldCurrency(world);
    const isFreeMode = draft.playMode === 'free';
    const protags = getWorldProtagonists(world);
    const playedProtag = draft.protagonistMode === '扮演原著主角'
      ? (protags.find(p => p.id === draft.playedProtagonistId) || protags[0] || null)
      : null;
    const excludedCharId = playedProtag && !playedProtag.isCustom
      ? (playedProtag.charId || playedProtag.id)
      : '';
    const twinPartnerId = playedProtag?.exclusiveTwinId || '';
    const companions = getCharactersForView(world.id, isFreeMode, excludedCharId, chapter.num);
    const selectedCompCount = companions.filter(ch => draft.companions[ch.id]?.present).length;
    const crossWorldEffective = isFreeMode ? true : (draft.crossWorldEnabled !== false);

    const root = el('div', 'ks-opening-root');
    root.id = ROOT_ID;
    root.setAttribute('data-ks-opening-root', '1');
    root.setAttribute('data-ks-world', world.id);
    root.setAttribute('data-ks-mode', draft.playMode);
    if (root.style && typeof root.style.setProperty === 'function') {
      root.style.setProperty('--ks-theme', safeCssColor(world?.themeColor, '#38bdf8'));
      root.style.setProperty('--ks-accent', safeCssColor(world?.accentColor, '#f59e0b'));
    }

    const shell = el('div', 'ks-opening-shell');

    // --- Header ---
    const header = el('header', 'ks-opening-header');
    header.appendChild(el('div', 'ks-opening-eyebrow', `MULTI-WORLD ROLECARD · v${meta.version}`));
    header.appendChild(el('h2', 'ks-opening-title', '多世界开局大厅'));
    header.appendChild(el('p', 'ks-opening-subtitle', '选择世界卡带、游玩模式、主角定位与初始同行者。锁定后将自动写入 0 楼 MVU 状态并同步对应世界书。'));

    const ribbon = el('div', 'ks-opening-ribbon');
    const makeChip = (label, value) => {
      const chip = el('div', 'ks-opening-chip');
      chip.appendChild(el('span', 'ks-opening-chip-label', label));
      chip.appendChild(el('span', 'ks-opening-chip-val', value));
      return chip;
    };
    appendAll(ribbon, [
      makeChip('当前世界', world.name || world.id),
      makeChip('游玩模式', isFreeMode ? '自由模式（跨界沙盒）' : `主线 · ${chapter.title}`),
      makeChip('主角定位', draft.protagonistMode),
      makeChip('初始同行', `${selectedCompCount} 位`),
      makeChip('跨界结缘', crossWorldEffective ? '已启用' : '休眠（纯原著）'),
      makeChip('初始资金', `${meta.defaultMoney} ${currency.primaryName}`),
    ]);
    header.appendChild(ribbon);
    shell.appendChild(header);

    // --- Top Read-Only Host Dependency Self-Check Bar (ZERO host mutation!) ---
    const depReport = checkHostDependencies();
    const isDepsOpen = depsPanelExpanded !== null ? Boolean(depsPanelExpanded) : !depReport.allOk;
    const depBar = el('div', `ks-opening-dep-bar ${depReport.allOk ? 'is-ok' : 'is-warn'}`);
    depBar.id = 'ks-opening-dep-bar';
    depBar.setAttribute('data-ks-deps-ok', depReport.allOk ? '1' : '0');
    const depHead = el('div', 'ks-opening-dep-head');
    const depSummaryText = depReport.allOk
      ? `✓ 酒馆插件依赖自检通过（${depReport.passedCount}/${depReport.totalCount}）· 酒馆助手 / MVU / 世界书与模板 / 局部正则`
      : `⚠ 酒馆插件依赖自检：${depReport.passedCount}/${depReport.totalCount} 项就绪，请检查下方提示`;
    depHead.appendChild(el('span', 'ks-opening-dep-summary', depSummaryText));
    const depToggleBtn = el('button', 'ks-opening-dep-toggle', isDepsOpen ? '收起自检' : '展开详情');
    depToggleBtn.type = 'button';
    depToggleBtn.id = 'ks-opening-dep-toggle';
    onUi(depToggleBtn, 'click', () => {
      depsPanelExpanded = !isDepsOpen;
      renderLobby();
    });
    depHead.appendChild(depToggleBtn);
    depBar.appendChild(depHead);

    if (isDepsOpen) {
      const depList = el('div', 'ks-opening-dep-list');
      depReport.checks.forEach(item => {
        const cardItem = el('div', `ks-opening-dep-item ${item.ok ? 'is-ok' : 'is-warn'}`);
        cardItem.setAttribute('data-ks-dep-id', item.id);
        cardItem.appendChild(el(
          'div',
          'ks-opening-dep-item-title',
          `${item.ok ? '✓' : '⚠'} ${item.index}. ${item.label}`,
        ));
        cardItem.appendChild(el('div', 'ks-opening-dep-item-detail', item.detail));
        if (!item.ok && item.hint) {
          cardItem.appendChild(el('div', 'ks-opening-dep-item-hint', item.hint));
        }
        depList.appendChild(cardItem);
      });
      depBar.appendChild(depList);
    }
    shell.appendChild(depBar);

    // --- In-Panel Toast Banner ---
    const lobbyToast = el(
      'div',
      `ks-opening-toast${activeToastError ? ' is-error' : ''}`,
      activeToastMessage,
    );
    lobbyToast.id = 'ks-opening-toast';
    lobbyToast.setAttribute('role', 'status');
    lobbyToast.hidden = !activeToastMessage;
    shell.appendChild(lobbyToast);

    // --- Non-Intrusive Regex Notice Banner (read-only hint, ZERO auto-tampering!) ---
    if (shouldShowRegexNotice()) {
      const notice = el('div', 'ks-opening-notice');
      notice.id = 'ks-opening-regex-notice';
      notice.setAttribute('role', 'status');
      notice.appendChild(el(
        'div',
        'ks-opening-notice-text',
        '提示：检测到本角色卡局部正则可能尚未开启（例如状态栏占位符未渲染）。请在 SillyTavern 的「正则（Regex）」扩展中手动允许本角色局部正则后刷新页面。本卡不会自动改动你的扩展配置。',
      ));
      const dismissBtn = el('button', 'ks-opening-notice-close', '知道了');
      dismissBtn.type = 'button';
      onUi(dismissBtn, 'click', () => {
        regexNoticeDismissed = true;
        renderLobby();
      });
      notice.appendChild(dismissBtn);
      shell.appendChild(notice);
    }

    const body = el('div', 'ks-opening-body');

    // --- Multi-Slot Cross-Chat Opening Preset Bar ---
    const presetStore = readPresetStore();
    const selectedPreset = presetStore.presets.find(p => p.id === presetStore.selectedPresetId) || null;
    const hasLastOpening = hasLastConfigSnapshot();
    const presetBar = el('section', 'ks-opening-preset-bar');
    presetBar.id = 'ks-opening-preset-bar';
    const presetHead = el('div', 'ks-opening-sec-head');
    presetHead.style.marginBottom = '0';
    const presetTitle = el('h3', 'ks-opening-sec-title');
    presetTitle.appendChild(el('span', 'ks-opening-sec-badge', '预设'));
    presetTitle.appendChild(el('span', '', '跨聊天开局预设库'));
    presetHead.appendChild(presetTitle);
    presetHead.appendChild(el(
      'span',
      'ks-opening-sec-hint',
      `已保存 ${presetStore.presets.length} 套预设 · 仅保存开局配置，不影响剧情进度`,
    ));
    presetBar.appendChild(presetHead);

    const presetRow1 = el('div', 'ks-opening-preset-row');
    const applyLastBtn = el(
      'button',
      `ks-opening-btn ks-opening-btn-sm${hasLastOpening ? ' ks-opening-btn-primary' : ''}`,
      '一键套用上次开局',
    );
    applyLastBtn.type = 'button';
    applyLastBtn.id = 'ks-preset-apply-last';
    applyLastBtn.setAttribute('data-ks-preset-action', 'apply-last');
    applyLastBtn.disabled = !hasLastOpening;
    onUi(applyLastBtn, 'click', () => {
      const res = applyLastConfig();
      if (res.ok) {
        showOpeningToast('已一键套用上次开局配置。', false);
      } else {
        showOpeningToast(res.reason || '暂无上次开局记录。', true);
      }
    });

    const presetSelect = el('select', 'ks-opening-select ks-opening-preset-select');
    presetSelect.id = 'ks-preset-select';
    presetSelect.setAttribute('aria-label', '选择开局预设');
    if (!presetStore.presets.length) {
      const emptyOpt = el('option', '', '暂无已保存预设（点击下方保存为新预设）');
      emptyOpt.value = '';
      presetSelect.appendChild(emptyOpt);
    } else {
      const placeholderOpt = el('option', '', '选择已保存开局预设…');
      placeholderOpt.value = '';
      presetSelect.appendChild(placeholderOpt);
      presetStore.presets.forEach(p => {
        const opt = el('option', '', formatPresetOptionLabel(p));
        opt.value = p.id;
        presetSelect.appendChild(opt);
      });
      presetSelect.value = selectedPreset ? selectedPreset.id : '';
    }
    onUi(presetSelect, 'change', () => {
      const chosenId = safeText(presetSelect.value).trim();
      if (!chosenId) return;
      const res = applyPreset(chosenId);
      if (res.ok) {
        showOpeningToast(`已载入开局预设「${res.preset.name}」。`, false);
      }
    });

    appendAll(presetRow1, [applyLastBtn, presetSelect]);
    presetBar.appendChild(presetRow1);

    const presetRow2 = el('div', 'ks-opening-preset-row');
    const makePresetBtn = (id, action, label, disabled, handler) => {
      const btn = el('button', 'ks-opening-btn ks-opening-btn-sm', label);
      btn.type = 'button';
      btn.id = id;
      btn.setAttribute('data-ks-preset-action', action);
      btn.disabled = Boolean(disabled);
      onUi(btn, 'click', handler);
      return btn;
    };

    const saveNewBtn = makePresetBtn('ks-preset-save-new', 'save-new', '保存为新预设', false, async () => {
      const defaultName = `${safeText(draft.playerName).trim() || '新开局'} · ${safeText(world.name || world.id)}`;
      const name = await openTextInputModal({
        title: '保存为新开局预设',
        message: '将当前世界、主角捏人、同行者与自定义项保存到浏览器跨聊天预设库。',
        initialValue: defaultName.slice(0, 48),
        placeholder: '输入预设名称',
        confirmLabel: '保存预设',
      });
      if (!name) return;
      const res = savePreset(name, draft);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`已保存新预设「${res.preset.name}」。`, false);
      } else {
        showOpeningToast(res.reason || '保存预设失败。', true);
      }
    });

    const overwriteBtn = makePresetBtn('ks-preset-overwrite', 'overwrite', '覆盖当前预设', !selectedPreset, async () => {
      if (!selectedPreset) return;
      const ok = await openConfirmModal({
        title: '覆盖当前预设',
        message: `确认用当前表单配置覆盖预设「${selectedPreset.name}」吗？`,
        confirmLabel: '确认覆盖',
      });
      if (!ok) return;
      const res = overwritePreset(selectedPreset.id, draft);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`已更新预设「${res.preset.name}」。`, false);
      }
    });

    const renameBtn = makePresetBtn('ks-preset-rename', 'rename', '重命名', !selectedPreset, async () => {
      if (!selectedPreset) return;
      const nextName = await openTextInputModal({
        title: '重命名预设',
        message: `为预设「${selectedPreset.name}」输入新的名称：`,
        initialValue: selectedPreset.name,
        placeholder: '输入新名称',
        confirmLabel: '确认重命名',
      });
      if (!nextName) return;
      const res = renamePreset(selectedPreset.id, nextName);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`预设已重命名为「${res.preset.name}」。`, false);
      }
    });

    const deleteBtn = makePresetBtn('ks-preset-delete', 'delete', '删除', !selectedPreset, async () => {
      if (!selectedPreset) return;
      const ok = await openConfirmModal({
        title: '删除预设',
        message: `确定永久删除开局预设「${selectedPreset.name}」吗？此操作不影响已有聊天存档。`,
        confirmLabel: '确认删除',
        danger: true,
      });
      if (!ok) return;
      const res = deletePreset(selectedPreset.id);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`已删除预设「${selectedPreset.name}」。`, false);
      }
    });

    const exportOneBtn = makePresetBtn('ks-preset-export-one', 'export-current', '导出当前', false, () => {
      const exp = exportPresets('current', selectedPreset?.id || '');
      const downloaded = triggerJsonDownload(exp.filename, exp.json);
      showOpeningToast(
        downloaded ? `已导出当前预设文件：${exp.filename}` : '已生成预设 JSON（当前环境不支持自动下载）。',
        false,
      );
    });

    const exportAllBtn = makePresetBtn('ks-preset-export-all', 'export-all', '全部备份', false, () => {
      const exp = exportPresets('all');
      const downloaded = triggerJsonDownload(exp.filename, exp.json);
      showOpeningToast(
        downloaded ? `已备份全部预设（${exp.payload.presets.length} 套）：${exp.filename}` : '已生成全部预设备份 JSON。',
        false,
      );
    });

    const importFileInput = el('input');
    importFileInput.type = 'file';
    importFileInput.accept = '.json';
    importFileInput.id = 'ks-preset-import-file';
    importFileInput.hidden = true;
    if (importFileInput.style) importFileInput.style.display = 'none';
    onUi(importFileInput, 'change', async () => {
      const file = importFileInput.files?.[0];
      importFileInput.value = '';
      if (!file) return;
      try {
        const text = typeof file.text === 'function'
          ? await file.text()
          : await new Promise((resolve, reject) => {
            const Reader = HOST?.FileReader || globalThis.FileReader;
            if (typeof Reader !== 'function') {
              reject(new Error('浏览器不支持读取文件'));
              return;
            }
            const reader = new Reader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('读取预设文件失败'));
            reader.readAsText(file, 'utf-8');
          });
        const res = importPresets(text);
        if (res.ok) {
          showOpeningToast(`已导入 ${res.importedCount} 套预设：仅导入开局预设，不影响剧情进度`, false);
        } else {
          showOpeningToast(`导入失败：${res.reason || '格式无效'}`, true);
        }
      } catch (err) {
        showOpeningToast(`导入失败：${safeText(err?.message || err)}`, true);
      }
    });

    const importBtn = makePresetBtn('ks-preset-import', 'import', '导入预设', false, () => {
      importFileInput.click?.();
    });

    appendAll(presetRow2, [
      saveNewBtn,
      overwriteBtn,
      renameBtn,
      deleteBtn,
      exportOneBtn,
      exportAllBtn,
      importBtn,
    ]);
    presetBar.appendChild(presetRow2);
    presetBar.appendChild(importFileInput);
    body.appendChild(presetBar);

    // --- Section 01: Dynamic World Cartridge Selector ---
    const worldSec = makeSection('01', '世界卡带选择', `已载入 ${worlds.length} 个世界`);
    const worldGrid = el('div', 'ks-opening-world-grid');
    worlds.forEach(w => {
      const wChapters = getWorldChapters(w);
      const wCurrency = getWorldCurrency(w);
      const wChars = getAllCharacters().filter(c => c.worldId === w.id);
      const cardBtn = el('button', `ks-opening-world-card${w.id === world.id ? ' is-selected' : ''}`);
      cardBtn.type = 'button';
      cardBtn.setAttribute('data-ks-world-card', w.id);
      cardBtn.setAttribute('aria-pressed', w.id === world.id ? 'true' : 'false');

      cardBtn.appendChild(buildWorldSceneBanner(w));

      const cardBody = el('div', 'ks-opening-world-body');
      const top = el('div', 'ks-opening-world-top');
      top.appendChild(el('span', 'ks-opening-world-name', w.name || w.id));
      top.appendChild(el('span', 'ks-opening-world-ver', w.version || w.id));
      cardBody.appendChild(top);
      cardBody.appendChild(el('p', 'ks-opening-world-tag', w.tagline || '多世界可插拔卡带'));

      const metaRow = el('div', 'ks-opening-world-meta');
      const currencyNames = [
        `${wCurrency.primaryName}(${wCurrency.primarySymbol})`,
        ...wCurrency.specialCurrencies.map(sc => sc.name || sc.id),
      ];
      appendAll(metaRow, [
        el('span', 'ks-opening-pill', `${wChapters.length} 章节`),
        el('span', 'ks-opening-pill', `${wChars.length} 角色`),
        el('span', 'ks-opening-pill', `货币：${currencyNames.slice(0, 3).join(' / ')}`),
      ]);
      cardBody.appendChild(metaRow);
      cardBtn.appendChild(cardBody);

      onUi(cardBtn, 'click', () => {
        if (draft.worldId === w.id) return;
        switchDraftWorld(w);
        persistDraft();
        renderLobby();
      });
      worldGrid.appendChild(cardBtn);
    });
    worldSec.appendChild(worldGrid);

    // Synced accessible world select (helpful for keyboard users & test selectors)
    const worldSelect = el('select', 'ks-opening-select');
    worldSelect.id = 'ks-world-select';
    worldSelect.setAttribute('data-ks-field', 'worldId');
    worlds.forEach(w => {
      const opt = el('option', '', w.name || w.id);
      opt.value = w.id;
      worldSelect.appendChild(opt);
    });
    worldSelect.value = world.id;
    onUi(worldSelect, 'change', () => {
      const nextWorld = getWorldById(worldSelect.value);
      switchDraftWorld(nextWorld);
      persistDraft();
      renderLobby();
    });
    const worldSelectWrap = el('div', 'ks-opening-form-grid');
    worldSelectWrap.style.marginTop = '10px';
    worldSelectWrap.appendChild(makeField('快速切换世界卡带', worldSelect));
    worldSec.appendChild(worldSelectWrap);
    body.appendChild(worldSec);

    // --- Section 02: Dual Mode & Chapter Selector ---
    const modeSec = makeSection('02', '游玩模式与起点章节', isFreeMode ? '跨界沙盒已解锁' : '主线章节推进');
    const modeRow = el('div', 'ks-opening-mode-row');
    const makeModeBtn = (modeVal, title, desc) => {
      const active = draft.playMode === modeVal;
      const btn = el('button', `ks-opening-mode-btn${active ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('data-ks-play-mode', modeVal);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.appendChild(el('strong', '', title));
      btn.appendChild(el('small', '', desc));
      onUi(btn, 'click', () => {
        if (draft.playMode === modeVal) return;
        draft.playMode = modeVal;
        if (modeVal === 'mainline') {
          syncCompanionsForChapter(world.id, draft.chapterNum, false);
        }
        if (draft.protagonistMode === '扮演原著主角' && playedProtag) {
          applyTwinSelectionRules(world, playedProtag);
        }
        persistDraft();
        renderLobby();
      });
      return btn;
    };
    appendAll(modeRow, [
      makeModeBtn('mainline', '主线模式', '按当前世界的章节卡片推进主线与阶段事件，支持推进与撤销。'),
      makeModeBtn('free', '自由模式', '解除章节锁，解锁跨世界漫游并可自由挑选全部世界的同行伙伴。'),
    ]);
    modeSec.appendChild(modeRow);

    const chapterGrid = el('div', 'ks-opening-form-grid');
    const chapterSelect = el('select', 'ks-opening-select');
    chapterSelect.id = 'ks-chapter-select';
    chapterSelect.setAttribute('data-ks-field', 'chapterNum');
    const formatChapterOptionLabel = ch => {
      const rawTitle = safeText(ch.title).trim();
      if (/^(?:序章|第[0-9一二三四五六七八九十百]+[章卷幕回])/.test(rawTitle)) {
        return rawTitle;
      }
      return `第 ${ch.num} 章 · ${rawTitle}`;
    };
    chapters.forEach(ch => {
      const opt = el('option', '', formatChapterOptionLabel(ch));
      opt.value = String(ch.num);
      chapterSelect.appendChild(opt);
    });
    chapterSelect.value = String(chapter.num);
    chapterSelect.disabled = isFreeMode;
    onUi(chapterSelect, 'change', () => {
      draft.chapterNum = clampInt(chapterSelect.value, 1, 999, chapters[0].num);
      syncCompanionsForChapter(world.id, draft.chapterNum, isFreeMode);
      if (draft.protagonistMode === '扮演原著主角' && playedProtag) {
        applyTwinSelectionRules(world, playedProtag);
      }
      persistDraft();
      renderLobby();
    });
    chapterGrid.appendChild(makeField(isFreeMode ? '起始章节（自由模式不锁定章节）' : '起始章节', chapterSelect));

    const locationInput = makeInput(
      'ks-location-input',
      'location',
      draft.location,
      `留空使用默认：${chapter.defaultLocation.name}`,
    );
    onUi(locationInput, 'input', () => {
      draft.location = locationInput.value;
      persistDraft();
    });
    chapterGrid.appendChild(makeField('初始地点（可选覆盖）', locationInput));
    modeSec.appendChild(chapterGrid);

    if (chapter.summary) {
      const chNote = el('div', 'ks-opening-note', `当前章节简介：${chapter.summary}`);
      chNote.style.marginTop = '10px';
      chNote.style.marginBottom = '0';
      modeSec.appendChild(chNote);
    }
    body.appendChild(modeSec);

    // --- Section 03: 4 Protagonist Positioning Modes ---
    const protagSec = makeSection('03', '原著主角处理模式', '决定你与原作主角的关系定位');
    const protagGrid = el('div', 'ks-opening-protag-grid');
    PROTAGONIST_MODES.forEach(pm => {
      const active = draft.protagonistMode === pm.value;
      const btn = el('button', `ks-opening-protag-btn${active ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('data-ks-protagonist-mode', pm.value);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.appendChild(el('strong', '', pm.label));
      btn.appendChild(el('small', '', pm.shortLabel));
      onUi(btn, 'click', () => {
        if (draft.protagonistMode === pm.value) return;
        draft.protagonistMode = pm.value;
        if (pm.value === '扮演原著主角') {
          const chosen = protags.find(p => p.id === draft.playedProtagonistId) || protags.find(p => !p.isCustom) || protags[0];
          if (chosen) {
            draft.playedProtagonistId = chosen.id;
            applyProtagonistPreset(chosen, false);
            applyTwinSelectionRules(world, chosen);
          }
        }
        persistDraft();
        renderLobby();
      });
      protagGrid.appendChild(btn);
    });
    protagSec.appendChild(protagGrid);

    const activePmMeta = PROTAGONIST_MODES.find(m => m.value === draft.protagonistMode) || PROTAGONIST_MODES[0];
    let protagNoteText = activePmMeta.desc;
    if (draft.protagonistMode === '扮演原著主角' && playedProtag?.exclusiveTwinId) {
      const twinChar = getAllCharacters().find(c => c.id === playedProtag.exclusiveTwinId);
      const twinName = twinChar?.name || playedProtag.exclusiveTwinId;
      const selfDisplay = playedProtag.defaultName || playedProtag.name;
      protagNoteText += shouldAutoPairTwin(world, chapter.num, isFreeMode)
        ? ` 当前已选扮演「${selfDisplay}」，双子搭档「${twinName}」将作为初始伙伴同行。`
        : ` 当前已选扮演「${selfDisplay}」，本章节中「${twinName}」默认暂未同行。`;
    }
    protagSec.appendChild(el('div', 'ks-opening-note', protagNoteText));

    if (draft.protagonistMode === '扮演原著主角' && protags.length > 0) {
      const presetGrid = el('div', 'ks-opening-preset-grid');
      protags.forEach(p => {
        const isSel = playedProtag && p.id === playedProtag.id;
        const pBtn = el('button', `ks-opening-preset-card${isSel ? ' is-selected' : ''}`);
        pBtn.type = 'button';
        pBtn.setAttribute('data-ks-protag-preset', p.id);
        pBtn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
        const pChar = getAllCharacters().find(c => c.id === (p.charId || p.id));
        const pPortrait = resolvePortraitUrlSafe(p.charId || p.id, pChar?.defaultForm || '', p.portraitUrl);
        const pCrop = resolveAvatarCropSafe(p.charId || p.id, p.avatarCrop || pChar?.avatarCrop);
        pBtn.appendChild(buildAvatarNode(
          pChar?.monogram || (p.defaultName || p.name).slice(0, 1),
          pChar?.avatarBg || world?.themeColor || '#475569',
          pPortrait,
          p.defaultName || p.name,
          pCrop,
        ));
        const pMeta = el('div', 'ks-opening-preset-meta');
        pMeta.appendChild(el('div', 'ks-opening-preset-name', p.name));
        const badgeSuffix = p.isPovPreset ? ' · 视角预设' : '';
        pMeta.appendChild(el('div', 'ks-opening-preset-role', `${p.roleLabel}${badgeSuffix}`));
        pBtn.appendChild(pMeta);
        onUi(pBtn, 'click', () => {
          draft.playedProtagonistId = p.id;
          applyProtagonistPreset(p, true);
          applyTwinSelectionRules(world, p);
          persistDraft();
          renderLobby();
        });
        presetGrid.appendChild(pBtn);
      });
      protagSec.appendChild(presetGrid);
    }

    const protagExtraGrid = el('div', 'ks-opening-form-grid');
    const protagModeSelect = el('select', 'ks-opening-select');
    protagModeSelect.id = 'ks-protagonist-mode';
    protagModeSelect.setAttribute('data-ks-field', 'protagonistMode');
    PROTAGONIST_MODES.forEach(pm => {
      const opt = el('option', '', pm.label);
      opt.value = pm.value;
      protagModeSelect.appendChild(opt);
    });
    protagModeSelect.value = draft.protagonistMode;
    onUi(protagModeSelect, 'change', () => {
      draft.protagonistMode = protagModeSelect.value;
      if (draft.protagonistMode === '扮演原著主角') {
        const chosen = protags.find(p => p.id === draft.playedProtagonistId) || protags.find(p => !p.isCustom) || protags[0];
        if (chosen) {
          draft.playedProtagonistId = chosen.id;
          applyProtagonistPreset(chosen, false);
          applyTwinSelectionRules(world, chosen);
        }
      }
      persistDraft();
      renderLobby();
    });
    protagExtraGrid.appendChild(makeField('处理模式下拉同步', protagModeSelect));

    if (draft.protagonistMode === '扮演原著主角') {
      const playedSelect = el('select', 'ks-opening-select');
      playedSelect.id = 'ks-played-protagonist';
      playedSelect.setAttribute('data-ks-field', 'playedProtagonistId');
      protags.forEach(p => {
        const opt = el('option', '', `${p.name}（${p.roleLabel}）`);
        opt.value = p.id;
        playedSelect.appendChild(opt);
      });
      if (playedProtag) playedSelect.value = playedProtag.id;
      onUi(playedSelect, 'change', () => {
        draft.playedProtagonistId = playedSelect.value;
        const chosen = protags.find(p => p.id === playedSelect.value);
        if (chosen) {
          applyProtagonistPreset(chosen, false);
          applyTwinSelectionRules(world, chosen);
        }
        persistDraft();
        renderLobby();
      });
      protagExtraGrid.appendChild(makeField('选择扮演的原著主角 / 视角预设', playedSelect));

      const applyBtn = el('button', 'ks-opening-btn', '一键填入该主角预设');
      applyBtn.type = 'button';
      applyBtn.id = 'ks-apply-protag-preset';
      onUi(applyBtn, 'click', () => {
        const chosen = protags.find(p => p.id === draft.playedProtagonistId);
        if (chosen) {
          applyProtagonistPreset(chosen, true);
          applyTwinSelectionRules(world, chosen);
          persistDraft();
          renderLobby();
        }
      });
      const btnWrap = el('div', 'ks-opening-field');
      btnWrap.appendChild(el('span', 'ks-opening-label', '快捷套用'));
      btnWrap.appendChild(applyBtn);
      protagExtraGrid.appendChild(btnWrap);
    }

    if (draft.protagonistMode === '不存在') {
      const bearerInput = makeInput('ks-key-bearer', 'keyEventBearer', draft.keyEventBearer, '例如：其他原作角色 / 玩家');
      onUi(bearerInput, 'input', () => {
        draft.keyEventBearer = bearerInput.value;
        persistDraft();
      });
      protagExtraGrid.appendChild(makeField('关键事件承担者', bearerInput));
    }

    protagSec.appendChild(protagExtraGrid);
    body.appendChild(protagSec);

    // --- Section 04: Character Creator (捏人) ---
    const charSec = makeSection('04', '主角捏人与初始设定', '塑造你的初始角色档案与随身行囊');
    const charGrid = el('div', 'ks-opening-form-grid');

    const bindFieldInput = (node, key, isNumber = false) => {
      onUi(node, 'input', () => {
        draft[key] = isNumber ? clampInt(node.value, 0, 9999, 18) : node.value;
        persistDraft();
        updateLivePreviewPanel();
      });
      return node;
    };

    const nameInput = bindFieldInput(makeInput('ks-char-name', 'playerName', draft.playerName, '输入你的角色姓名'), 'playerName');
    const genderInput = bindFieldInput(makeInput('ks-char-gender', 'gender', draft.gender, '例如：男 / 女 / 自定义代词'), 'gender');
    const ageInput = bindFieldInput(makeInput('ks-char-age', 'age', String(draft.age), '18', 'number'), 'age', true);
    const raceInput = bindFieldInput(makeInput('ks-char-race', 'raceOrigin', draft.raceOrigin, '例如：人类 / 跨界旅人 / 学院研究员'), 'raceOrigin');
    const speechInput = bindFieldInput(makeInput('ks-char-speech', 'speechStyle', draft.speechStyle, '例如：礼貌冷静、惯用敬语，希望伙伴直呼名字'), 'speechStyle');
    const personalityInput = bindFieldInput(makeInput('ks-char-personality', 'personality', draft.personality, '例如：冷静务实、好奇心强、重诺守信'), 'personality');
    const goalInput = bindFieldInput(makeInput('ks-char-goal', 'goal', draft.goal, '例如：查明开局事件线索并结识可信伙伴'), 'goal');
    const appearanceArea = bindFieldInput(makeTextarea('ks-char-appearance', 'appearance', draft.appearance, '发色、瞳色、体型、气质特征等', 2), 'appearance');
    const topInput = bindFieldInput(makeInput('ks-char-top', 'outfitTop', draft.outfitTop, '上装描述（可选）'), 'outfitTop');
    const bottomInput = bindFieldInput(makeInput('ks-char-bottom', 'outfitBottom', draft.outfitBottom, '下装与鞋履（可选）'), 'outfitBottom');
    const accessoryInput = bindFieldInput(makeInput('ks-char-accessory', 'outfitAccessory', draft.outfitAccessory, '饰品或徽章（可选）'), 'outfitAccessory');
    const otherInput = bindFieldInput(makeInput('ks-char-other', 'outfitOther', draft.outfitOther, '随身特征或细节（可选）'), 'outfitOther');
    const summaryArea = bindFieldInput(makeTextarea('ks-char-summary', 'summary', draft.summary, '留空将根据所选世界、模式与同行者自动生成自然简介', 2), 'summary');
    const customScenarioArea = bindFieldInput(
      makeTextarea('ks-char-custom-scenario', 'customOpeningScenario', draft.customOpeningScenario, '可选：描述你希望第一幕切入的氛围、意外插曲或开场行动', 2),
      'customOpeningScenario',
    );

    appendAll(charGrid, [
      makeField('姓名 *', nameInput),
      makeField('性别与代词', genderInput),
      makeField('年龄或外观年龄', ageInput),
      makeField('种族或出身', raceInput),
      makeField('语言口音与称呼偏好', speechInput),
      makeField('性格', personalityInput),
      makeField('当前目标', goalInput),
      makeField('外貌特征', appearanceArea, true),
      makeField('上装', topInput),
      makeField('下装', bottomInput),
      makeField('饰品', accessoryInput),
      makeField('其他外观细节', otherInput),
      makeField('开局设定摘要', summaryArea, true),
      makeField('自定义开场情景（可选）', customScenarioArea, true),
    ]);
    charSec.appendChild(charGrid);

    // Custom Block A: 自定义初始能力 -> /能力/能力条目
    if (!Array.isArray(draft.customAbilities)) draft.customAbilities = [];
    const abBlock = el('div', 'ks-opening-custom-block');
    abBlock.setAttribute('data-ks-custom-block', 'abilities');
    const abHead = el('div', 'ks-opening-custom-head');
    abHead.appendChild(el('span', 'ks-opening-label', `自定义初始能力（${draft.customAbilities.length} 项 · 将加入你的角色能力栏）`));
    const addAbBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '+ 添加能力');
    addAbBtn.type = 'button';
    addAbBtn.id = 'ks-add-ability';
    addAbBtn.setAttribute('data-ks-add-custom', 'ability');
    onUi(addAbBtn, 'click', () => {
      draft.customAbilities.push({ name: '', desc: '' });
      persistDraft();
      renderLobby();
    });
    abHead.appendChild(addAbBtn);
    abBlock.appendChild(abHead);
    const abList = el('div', 'ks-opening-custom-list');
    draft.customAbilities.forEach((ab, idx) => {
      const row = el('div', 'ks-opening-custom-row');
      row.setAttribute('data-ks-ability-row', String(idx));
      const nIn = el('input', 'ks-opening-input');
      nIn.type = 'text';
      nIn.placeholder = '能力名称';
      nIn.value = safeText(ab.name);
      nIn.setAttribute('data-ks-ability-name', String(idx));
      onUi(nIn, 'input', () => {
        draft.customAbilities[idx] = { ...draft.customAbilities[idx], name: nIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const dIn = el('input', 'ks-opening-input');
      dIn.type = 'text';
      dIn.placeholder = '能力效果与说明';
      dIn.value = safeText(ab.desc);
      dIn.setAttribute('data-ks-ability-desc', String(idx));
      onUi(dIn, 'input', () => {
        draft.customAbilities[idx] = { ...draft.customAbilities[idx], desc: dIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const delBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '移除');
      delBtn.type = 'button';
      delBtn.setAttribute('data-ks-remove-ability', String(idx));
      onUi(delBtn, 'click', () => {
        draft.customAbilities.splice(idx, 1);
        persistDraft();
        renderLobby();
      });
      appendAll(row, [nIn, dIn, delBtn]);
      abList.appendChild(row);
    });
    abBlock.appendChild(abList);
    charSec.appendChild(abBlock);

    // Custom Block B: 自定义初始随身物品 -> /持有/背包 (coexists with canon starterBag!)
    if (!Array.isArray(draft.customItems)) draft.customItems = [];
    const itemBlock = el('div', 'ks-opening-custom-block');
    itemBlock.setAttribute('data-ks-custom-block', 'items');
    const itemHead = el('div', 'ks-opening-custom-head');
    itemHead.appendChild(el('span', 'ks-opening-label', `自定义初始随身物品（${draft.customItems.length} 项 · 与默认初始背包共存）`));
    const addItemBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '+ 添加物品');
    addItemBtn.type = 'button';
    addItemBtn.id = 'ks-add-item';
    addItemBtn.setAttribute('data-ks-add-custom', 'item');
    onUi(addItemBtn, 'click', () => {
      draft.customItems.push({ name: '', qty: 1, desc: '' });
      persistDraft();
      renderLobby();
    });
    itemHead.appendChild(addItemBtn);
    itemBlock.appendChild(itemHead);
    const itemList = el('div', 'ks-opening-custom-list');
    draft.customItems.forEach((it, idx) => {
      const row = el('div', 'ks-opening-custom-row is-item-row');
      row.setAttribute('data-ks-item-row', String(idx));
      const nIn = el('input', 'ks-opening-input');
      nIn.type = 'text';
      nIn.placeholder = '物品名称';
      nIn.value = safeText(it.name);
      nIn.setAttribute('data-ks-item-name', String(idx));
      onUi(nIn, 'input', () => {
        draft.customItems[idx] = { ...draft.customItems[idx], name: nIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const qIn = el('input', 'ks-opening-input');
      qIn.type = 'number';
      qIn.min = '1';
      qIn.placeholder = '数量';
      qIn.value = String(clampInt(it.qty, 1, 999999, 1));
      qIn.setAttribute('data-ks-item-qty', String(idx));
      onUi(qIn, 'input', () => {
        draft.customItems[idx] = { ...draft.customItems[idx], qty: clampInt(qIn.value, 1, 999999, 1) };
        persistDraft();
        updateLivePreviewPanel();
      });
      const dIn = el('input', 'ks-opening-input');
      dIn.type = 'text';
      dIn.placeholder = '物品说明（可选）';
      dIn.value = safeText(it.desc);
      dIn.setAttribute('data-ks-item-desc', String(idx));
      onUi(dIn, 'input', () => {
        draft.customItems[idx] = { ...draft.customItems[idx], desc: dIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const delBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '移除');
      delBtn.type = 'button';
      delBtn.setAttribute('data-ks-remove-item', String(idx));
      onUi(delBtn, 'click', () => {
        draft.customItems.splice(idx, 1);
        persistDraft();
        renderLobby();
      });
      appendAll(row, [nIn, qIn, dIn, delBtn]);
      itemList.appendChild(row);
    });
    itemBlock.appendChild(itemList);
    charSec.appendChild(itemBlock);

    // Custom Block C: 自定义初始人际关系 -> /身份/已知信息 + 开场引导词
    if (!Array.isArray(draft.customRelations)) draft.customRelations = [];
    const relBlock = el('div', 'ks-opening-custom-block');
    relBlock.setAttribute('data-ks-custom-block', 'relations');
    const relHead = el('div', 'ks-opening-custom-head');
    relHead.appendChild(el('span', 'ks-opening-label', `自定义初始人际关系（${draft.customRelations.length} 项 · 将记录为开局初始羁绊）`));
    const addRelBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '+ 添加关系');
    addRelBtn.type = 'button';
    addRelBtn.id = 'ks-add-relation';
    addRelBtn.setAttribute('data-ks-add-custom', 'relation');
    onUi(addRelBtn, 'click', () => {
      draft.customRelations.push({ target: '', desc: '' });
      persistDraft();
      renderLobby();
    });
    relHead.appendChild(addRelBtn);
    relBlock.appendChild(relHead);
    const relList = el('div', 'ks-opening-custom-list');
    draft.customRelations.forEach((rel, idx) => {
      const row = el('div', 'ks-opening-custom-row');
      row.setAttribute('data-ks-relation-row', String(idx));
      const tIn = el('input', 'ks-opening-input');
      tIn.type = 'text';
      tIn.placeholder = '对象姓名或称呼';
      tIn.value = safeText(rel.target);
      tIn.setAttribute('data-ks-relation-target', String(idx));
      onUi(tIn, 'input', () => {
        draft.customRelations[idx] = { ...draft.customRelations[idx], target: tIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const dIn = el('input', 'ks-opening-input');
      dIn.type = 'text';
      dIn.placeholder = '彼此渊源或关系说明';
      dIn.value = safeText(rel.desc);
      dIn.setAttribute('data-ks-relation-desc', String(idx));
      onUi(dIn, 'input', () => {
        draft.customRelations[idx] = { ...draft.customRelations[idx], desc: dIn.value };
        persistDraft();
        updateLivePreviewPanel();
      });
      const delBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '移除');
      delBtn.type = 'button';
      delBtn.setAttribute('data-ks-remove-relation', String(idx));
      onUi(delBtn, 'click', () => {
        draft.customRelations.splice(idx, 1);
        persistDraft();
        renderLobby();
      });
      appendAll(row, [tIn, dIn, delBtn]);
      relList.appendChild(row);
    });
    relBlock.appendChild(relList);
    charSec.appendChild(relBlock);

    body.appendChild(charSec);

    // --- Section 05: Starting Companions Selector (同行者) ---
    const compSec = makeSection(
      '05',
      '初始同行者选择',
      isFreeMode ? `自由模式展示全部 ${companions.length} 位可选伙伴` : `当前世界可选 ${companions.length} 位伙伴`,
    );
    const compGrid = el('div', 'ks-opening-comp-grid');

    if (!companions.length) {
      compGrid.appendChild(el('div', 'ks-opening-note', '当前筛选条件下暂无可选同行者，你将独自启程。'));
    } else {
      companions.forEach(ch => {
        const sel = draft.companions[ch.id] || {
          present: false,
          form: resolveCanonicalFormName(ch, ch.defaultForm),
          affection: ch.initialAffection,
          trust: ch.initialTrust,
        };
        const card = el('div', `ks-opening-comp-card${sel.present ? ' is-present' : ''}`);
        card.setAttribute('data-ks-companion-card', ch.id);

        const head = el('div', 'ks-opening-comp-head');
        const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
        const rawForm = resolveCanonicalFormName(ch, sel.form);
        const currentForm = pres.unlockedForms.length && !pres.unlockedForms.includes(rawForm)
          ? pres.unlockedForms[0]
          : rawForm;
        const portraitUrl = resolvePortraitUrlSafe(ch.id, currentForm, ch.portraitUrl);
        const avatarCrop = resolveAvatarCropSafe(ch.id, ch.avatarCrop);
        const avatar = buildAvatarNode(pres.monogram, ch.avatarBg, portraitUrl, pres.openingName, avatarCrop);
        const info = el('div', 'ks-opening-comp-info');
        info.appendChild(el('div', 'ks-opening-comp-name', pres.titleText));
        info.appendChild(el('div', 'ks-opening-comp-sub', `${pres.subLabel} · ${ch.tier}`));
        appendAll(head, [avatar, info]);
        card.appendChild(head);

        if (pres.summaryText) {
          card.appendChild(el('p', 'ks-opening-comp-summary', pres.summaryText));
        }

        const ctrlRow = el('div', 'ks-opening-comp-controls');
        if (twinPartnerId && ch.id === twinPartnerId) {
          ctrlRow.appendChild(el('span', 'ks-opening-badge-twin', '双子搭档'));
        }
        if (ch.defaultDisabled) {
          ctrlRow.appendChild(el('span', 'ks-opening-badge-preview', '前瞻角色（默认关闭）'));
        }
        const toggleLabel = el('label', 'ks-opening-toggle-label');
        const checkbox = el('input');
        checkbox.type = 'checkbox';
        checkbox.checked = Boolean(sel.present);
        checkbox.setAttribute('data-ks-companion-toggle', ch.id);
        onUi(checkbox, 'change', () => {
          draft.companions[ch.id] = {
            ...sel,
            present: Boolean(checkbox.checked),
          };
          persistDraft();
          renderLobby();
        });
        toggleLabel.appendChild(checkbox);
        toggleLabel.appendChild(el('span', '', sel.present ? '开局在场同行' : '开局暂不同行'));
        ctrlRow.appendChild(toggleLabel);

        if (pres.showFormSelector) {
          const formSelect = el('select', 'ks-opening-select');
          formSelect.setAttribute('data-ks-companion-form', ch.id);
          formSelect.style.width = 'auto';
          formSelect.style.minWidth = '120px';
          pres.unlockedForms.forEach(formName => {
            const opt = el('option', '', formName);
            opt.value = formName;
            formSelect.appendChild(opt);
          });
          formSelect.value = currentForm;
          onUi(formSelect, 'change', () => {
            draft.companions[ch.id] = {
              ...sel,
              form: resolveCanonicalFormName(ch, formSelect.value),
            };
            persistDraft();
            renderLobby();
          });
          ctrlRow.appendChild(formSelect);
        }

        ctrlRow.appendChild(el('span', 'ks-opening-pill', `好感 ${sel.affection} · 信任 ${sel.trust}`));
        card.appendChild(ctrlRow);
        compGrid.appendChild(card);
      });
    }
    compSec.appendChild(compGrid);
    body.appendChild(compSec);

    // --- Section 06: Cross-World Pool, Protection & Worldbook Controls ---
    const ctrlSec = makeSection('06', '跨界结缘、保护与世界书偏好', '开局后仍可在控制台随时调整');
    const ctrlGrid = el('div', 'ks-opening-form-grid');

    const crossBox = el('div', 'ks-opening-switch-box');
    const crossLabel = el('label', 'ks-opening-toggle-label');
    const crossCheckbox = el('input');
    crossCheckbox.type = 'checkbox';
    crossCheckbox.id = 'ks-crossworld-switch';
    crossCheckbox.setAttribute('data-ks-field', 'crossWorldEnabled');
    crossCheckbox.checked = crossWorldEffective;
    crossCheckbox.disabled = isFreeMode;
    onUi(crossCheckbox, 'change', () => {
      draft.crossWorldEnabled = Boolean(crossCheckbox.checked);
      persistDraft();
      renderLobby();
    });
    crossLabel.appendChild(crossCheckbox);
    crossLabel.appendChild(el(
      'span',
      '',
      `跨界结缘池（${crossWorldEffective ? '启用' : '休眠'}）`,
    ));
    crossBox.appendChild(crossLabel);
    crossBox.appendChild(el(
      'p',
      'ks-opening-switch-desc',
      isFreeMode
        ? '自由模式下跨界池始终保持启用。切换回主线模式后可随时休眠。'
        : '开启时可在通讯终端「跨界结缘」抽取其他世界角色与奇物；关闭后跨界池休眠，保持 100% 纯原著单世界体验。',
    ));
    ctrlGrid.appendChild(crossBox);

    const switchBox = el('div', 'ks-opening-switch-box');
    const protectLabel = el('label', 'ks-opening-toggle-label');
    const protectCheckbox = el('input');
    protectCheckbox.type = 'checkbox';
    protectCheckbox.id = 'ks-protection-switch';
    protectCheckbox.setAttribute('data-ks-field', 'specialDesireProtection');
    protectCheckbox.checked = draft.specialDesireProtection !== false;
    onUi(protectCheckbox, 'change', () => {
      draft.specialDesireProtection = Boolean(protectCheckbox.checked);
      persistDraft();
    });
    protectLabel.appendChild(protectCheckbox);
    protectLabel.appendChild(el('span', '', '开启特殊角色情欲保护'));
    switchBox.appendChild(protectLabel);
    switchBox.appendChild(el(
      'p',
      'ks-opening-switch-desc',
      '默认开启。开启时，标记了保护锁的角色将保持情欲锁定为 0；关闭后解除该通用保护锁。',
    ));
    ctrlGrid.appendChild(switchBox);

    const limitInput = makeInput('ks-detail-limit', 'detailLimit', String(draft.detailLimit), '3', 'number');
    limitInput.min = '1';
    limitInput.max = '8';
    onUi(limitInput, 'change', () => {
      draft.detailLimit = clampInt(limitInput.value, 1, 8, 3);
      limitInput.value = String(draft.detailLimit);
      persistDraft();
    });
    ctrlGrid.appendChild(makeField('世界书详细角色上限（1~8）', limitInput));

    ctrlSec.appendChild(ctrlGrid);
    body.appendChild(ctrlSec);

    shell.appendChild(body);

    // --- Collapsible Opening Prompt Preview Panel ---
    if (previewExpanded) {
      const previewPanel = el('div', 'ks-opening-preview-panel');
      previewPanel.id = 'ks-opening-preview-panel';
      const pHead = el('div', 'ks-opening-preview-head');
      pHead.appendChild(el('span', 'ks-opening-preview-title', '开场引导词预览（实时生成）'));
      const pBtns = el('div', 'ks-opening-actions');
      const copyBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '复制开场词');
      copyBtn.type = 'button';
      copyBtn.id = 'ks-opening-copy-prompt';
      onUi(copyBtn, 'click', async () => {
        const text = buildOpeningPromptText(draft);
        const ok = await copyTextToClipboard(text);
        showOpeningToast(ok ? '已复制开场引导词到剪贴板。' : '当前浏览器限制自动复制，请在下方文本框手动复制。', !ok);
      });
      const closeBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '收起');
      closeBtn.type = 'button';
      closeBtn.id = 'ks-opening-close-preview';
      onUi(closeBtn, 'click', () => {
        previewExpanded = false;
        renderLobby();
      });
      appendAll(pBtns, [copyBtn, closeBtn]);
      pHead.appendChild(pBtns);
      const pArea = el('textarea', 'ks-opening-preview-area');
      pArea.id = 'ks-opening-preview-text';
      pArea.readOnly = true;
      pArea.value = buildOpeningPromptText(draft);
      appendAll(previewPanel, [pHead, pArea]);
      shell.appendChild(previewPanel);
    }

    // --- Footer ---
    const footer = el('footer', 'ks-opening-footer');
    const footerMain = el('div', 'ks-opening-footer-main');
    const status = el('div', 'ks-opening-status', '草稿自动保存于当前浏览器，确认无误后点击右侧按钮锁定 0 楼开局。');
    status.id = 'ks-opening-status';
    status.setAttribute('aria-live', 'polite');

    const autoSendLabel = el('label', 'ks-opening-autosend-label');
    const autoSendCheck = el('input');
    autoSendCheck.type = 'checkbox';
    autoSendCheck.id = 'ks-auto-send-switch';
    autoSendCheck.setAttribute('data-ks-field', 'autoSendOpening');
    autoSendCheck.checked = draft.autoSendOpening !== false;
    onUi(autoSendCheck, 'change', () => {
      draft.autoSendOpening = Boolean(autoSendCheck.checked);
      persistDraft();
    });
    autoSendLabel.appendChild(autoSendCheck);
    autoSendLabel.appendChild(el('span', '', '锁定后立即发送开场并生成正文'));

    const actions = el('div', 'ks-opening-actions');
    const resetBtn = el('button', 'ks-opening-btn', '重置草稿');
    resetBtn.type = 'button';
    resetBtn.id = 'ks-opening-reset';
    resetBtn.setAttribute('data-ks-action', 'reset');
    onUi(resetBtn, 'click', () => {
      draft = createDefaultDraft();
      removeStorageItem(`${STORAGE_DRAFT_PREFIX}${getCurrentChatKey()}`);
      renderLobby();
      setStatusMessage('已重置为默认开局配置。', false);
    });

    const previewBtn = el('button', 'ks-opening-btn', previewExpanded ? '收起开场预览' : '预览开场设定');
    previewBtn.type = 'button';
    previewBtn.id = 'ks-opening-preview-toggle';
    previewBtn.setAttribute('data-ks-action', 'toggle-preview');
    onUi(previewBtn, 'click', () => {
      previewExpanded = !previewExpanded;
      renderLobby();
    });

    const lockBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', '锁定开局并启程');
    lockBtn.type = 'button';
    lockBtn.id = 'ks-opening-lock';
    lockBtn.setAttribute('data-ks-action', 'lock');
    onUi(lockBtn, 'click', () => {
      void lockOpening(null, { fromUi: true, autoSend: draft.autoSendOpening !== false });
    });

    appendAll(actions, [resetBtn, previewBtn, lockBtn]);
    appendAll(footerMain, [status, autoSendLabel, actions]);
    footer.appendChild(footerMain);
    shell.appendChild(footer);

    root.appendChild(shell);
    mountNode.appendChild(root);
    activeRoot = root;
    return true;
  }

  // ---------------------------------------------------------------------------
  // 12. Public API: mount, refresh, destroy, getState
  // ---------------------------------------------------------------------------
  function mount(targetNode = null) {
    if (destroyed || !DOC) return false;
    ensureStyles();
    ensureMvuBridge();
    const mountNode = targetNode || findMountNode();
    if (!mountNode) return false;
    activeMount = mountNode;
    return renderLobby();
  }

  function refresh() {
    if (destroyed || !DOC) return false;
    ensureStyles();
    ensureMvuBridge();
    const mountNode = findMountNode();
    if (!mountNode) return false;
    activeMount = mountNode;
    return renderLobby();
  }

  function setDraft(patch) {
    if (!patch || typeof patch !== 'object') return cloneJson(draft);
    draft = normalizeDraft({ ...draft, ...patch });
    persistDraft();
    if (!destroyed && activeMount) renderLobby();
    return cloneJson(draft);
  }

  function getState() {
    const locked = isOpeningLocked();
    const statData = readCurrentMvuStatData();
    return {
      version: getRegistryMeta().version,
      mounted: Boolean(activeRoot && activeMount),
      destroyed,
      locked,
      draft: cloneJson(draft),
      worlds: getWorldList().map(w => w.id),
      statData: statData ? cloneJson(statData) : null,
    };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    closeActiveModal();
    clearAllTimers();
    clearUiDisposers();
    while (disposers.length > 0) {
      const fn = disposers.pop();
      try {
        fn();
      } catch {}
    }
    if (activeRoot) {
      removeNode(activeRoot);
      activeRoot = null;
    }
    activeMount = null;
    removeStyles();
    try {
      if (HOST && HOST.__KS_OPENING__ === publicApi) {
        delete HOST.__KS_OPENING__;
      }
    } catch {}
  }

  const publicApi = {
    version: getRegistryMeta().version,
    mount,
    refresh,
    destroy,
    getState,
    lockOpening,
    buildStatData,
    buildOpeningPromptText,
    setDraft,
    listPresets,
    savePreset,
    overwritePreset,
    renamePreset,
    deletePreset,
    applyPreset,
    applyLastConfig,
    exportPresets,
    importPresets,
    checkHostDependencies,
  };

  // ---------------------------------------------------------------------------
  // 13. Bootstrap & Lifecycle Wiring
  // ---------------------------------------------------------------------------
  function installLifecycleWatchers() {
    if (typeof window !== 'undefined') {
      onGlobal(window, 'pagehide', destroy);
      onGlobal(window, 'unload', destroy);
    }
    if (HOST && HOST !== (typeof window !== 'undefined' ? window : null)) {
      onGlobal(HOST, 'pagehide', destroy);
      onGlobal(HOST, 'unload', destroy);
    }

    const events = HOST?.tavern_events || globalThis.tavern_events;
    if (events) {
      bindHostEvent(events.CHARACTER_MESSAGE_RENDERED, () => {
        if (destroyed) return;
        scheduleTimer(() => {
          if (!destroyed && (!activeRoot || !activeRoot.isConnected)) {
            mount();
          }
        }, 0);
      });
      bindHostEvent(events.CHAT_CHANGED, () => {
        if (destroyed) return;
        regexNoticeDismissed = false;
        draft = normalizeDraft(readStorageJson(`${STORAGE_DRAFT_PREFIX}${getCurrentChatKey()}`, null));
        activeRoot = null;
        activeMount = null;
        scheduleTimer(() => {
          if (!destroyed) mount();
        }, 80);
      });
    }

    const mvuInst = HOST?.Mvu || globalThis.Mvu;
    if (mvuInst?.events) {
      bindHostEvent(mvuInst.events.VARIABLE_INITIALIZED, () => {
        if (!destroyed && activeMount) refresh();
      });
      bindHostEvent(mvuInst.events.VARIABLE_UPDATE_ENDED, () => {
        if (!destroyed && activeMount && isOpeningLocked()) {
          renderLockedView(readCurrentMvuStatData());
        }
      });
    }

    const MutObs = HOST?.MutationObserver || globalThis.MutationObserver;
    const observeRoot = DOC?.getElementById?.('chat') || DOC?.body;
    if (typeof MutObs === 'function' && observeRoot && typeof observeRoot.appendChild === 'function') {
      try {
        const observer = new MutObs(() => {
          if (destroyed) return;
          if (activeRoot && activeRoot.isConnected) return;
          const node = findMountNode();
          if (node) {
            mount(node);
          }
        });
        observer.observe(observeRoot, { childList: true, subtree: true });
        addDisposer(() => {
          try {
            observer.disconnect();
          } catch {}
        });
      } catch {}
    }
  }

  function scheduleDeferredMount(attempt = 0) {
    if (destroyed || attempt >= 16) return;
    if (activeRoot && activeRoot.isConnected) return;
    if (mount()) return;
    scheduleTimer(() => scheduleDeferredMount(attempt + 1), 250);
  }

  function boot() {
    ensureMvuBridge();
    ensureStyles();
    if (HOST) HOST.__KS_OPENING__ = publicApi;
    installLifecycleWatchers();

    const mountedImmediately = mount();
    if (!mountedImmediately) {
      scheduleDeferredMount(0);
    }

    // Background readiness check for async MVU initialization in real SillyTavern.
    if (typeof waitGlobalInitialized === 'function' && !(HOST?.Mvu || globalThis.Mvu)) {
      Promise.resolve(waitGlobalInitialized('Mvu'))
        .then(() => {
          if (destroyed) return;
          ensureMvuBridge();
          const mvuInst = HOST?.Mvu || globalThis.Mvu;
          if (mvuInst?.events) {
            bindHostEvent(mvuInst.events.VARIABLE_INITIALIZED, () => {
              if (!destroyed && activeMount) refresh();
            });
          }
          if (activeMount) {
            if (isOpeningLocked()) {
              renderLockedView(readCurrentMvuStatData());
            } else {
              renderLobby();
            }
          }
        })
        .catch(() => {});
    }
  }

  boot();
})();
