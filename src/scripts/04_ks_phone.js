(async () => {
  'use strict';

  /* __KS_INJECT_REGISTRY__ */
  /* __KS_INJECT_MVU_BRIDGE__ */
  /* __KS_INJECT_CHAR_PARSER__ */

  const VERSION = '0.1.0';
  const OVERLAY_ID = 'ks-phone-overlay';
  const STYLE_ID = 'ks-phone-style';
  const FAB_ID = 'ks-phone-fab';
  const CHAT_META_KEY = 'ks_phone_state';
  const LS_PREFIX = 'kinder-surprise:phone:';
  const LS_API_KEY = `${LS_PREFIX}api:v1`;
  const LS_PREFS_KEY = `${LS_PREFIX}prefs:v1`;
  const LS_WALLPAPER_KEY = `${LS_PREFIX}wallpaper:v1`;
  const LS_GACHA_RATES_KEY = `${LS_PREFIX}gacha-rates:v1`;
  const LS_CHAT_FALLBACK_PREFIX = `${LS_PREFIX}chat:v1:`;
  const IDB_NAME = 'ks_custom_visuals_db_v1';
  const IDB_STORE = 'images';
  const BUTTON_LABEL = '奇趣终端';
  const FETCH_BRIDGE_KEY = '__KS_PHONE_FETCH_BRIDGE__';
  const PHONE_REQ_MARKER = '[KS_PHONE_REQ]';
  const PHONE_NO_TOOLS_MARKER = '[KS_PHONE_NO_TOOLS]';
  const GENERATE_BACKEND_PATH = '/api/backends/chat-completions/generate';
  const TX_PLAYER = '__player__';
  const TX_MAX_AMOUNT = 999999999;

  const HOST = (() => {
    try {
      if (typeof window !== 'undefined' && window.top && window.top !== window && window.top.document) return window.top;
    } catch {}
    try {
      if (typeof window !== 'undefined' && window.parent && window.parent !== window && window.parent.document) return window.parent;
    } catch {}
    if (typeof window !== 'undefined') return window;
    return globalThis;
  })();

  const DOC = (() => {
    try { return HOST.document || (typeof document !== 'undefined' ? document : null); } catch {
      return typeof document !== 'undefined' ? document : null;
    }
  })();

  // Clean up prior instance on script hot-reload before mounting anything new
  if (HOST.__KS_PHONE__ && typeof HOST.__KS_PHONE__.destroy === 'function') {
    try { HOST.__KS_PHONE__.destroy(); } catch {}
  }

  // Install unified non-blocking MVU host bridge (fixes D-04)
  const mvuBridge = (() => {
    try {
      if (typeof installKsMvuHostBridge === 'function') {
        return installKsMvuHostBridge(HOST, {
          createFallbackStatData: () => createFallbackStatData(),
        });
      }
      if (HOST.__KS_MVU_BRIDGE__) return HOST.__KS_MVU_BRIDGE__;
    } catch {}
    return null;
  })();

  // =========================================================================
  // 1. SAFE HELPERS & FALLBACK REGISTRY
  // =========================================================================
  const safeText = v => String(v ?? '');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(n)) ? Number(n) : min));
  const deepClone = obj => {
    try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
  };
  const uid = (prefix = 'ks') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const hostSetTimeout = (fn, ms) => (typeof HOST.setTimeout === 'function' ? HOST.setTimeout(fn, ms) : setTimeout(fn, ms));
  const hostClearTimeout = id => {
    try {
      if (typeof HOST.clearTimeout === 'function') HOST.clearTimeout(id);
      else clearTimeout(id);
    } catch {}
  };

  const memoryStorage = new Map();
  function readStorage(key) {
    try {
      const ls = HOST.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (ls && typeof ls.getItem === 'function') {
        const raw = ls.getItem(key);
        if (raw !== null && raw !== undefined) return raw;
      }
    } catch {}
    return memoryStorage.has(key) ? memoryStorage.get(key) : null;
  }

  function writeStorage(key, value) {
    const str = safeText(value);
    memoryStorage.set(key, str);
    try {
      const ls = HOST.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (ls && typeof ls.setItem === 'function') ls.setItem(key, str);
    } catch {}
  }

  function removeStorage(key) {
    memoryStorage.delete(key);
    try {
      const ls = HOST.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (ls && typeof ls.removeItem === 'function') ls.removeItem(key);
    } catch {}
  }

  const FALLBACK_AFFECTION_STAGES = Object.freeze([
    { min: -100, max: -91, name: '仇恨憎恶', attitude: '称呼：只以“敌人”指代；语气：压低声量、短句打断，句尾带明确拒绝；行为：当面阻止玩家同行，并在玩家靠近时举起武器；边界：玩家解释、示好或靠近时立即攻击或驱逐；变化原因：正文已经发生该角色认定玩家不可共存的敌对事件。' },
    { min: -90, max: -71, name: '深恶痛绝', attitude: '称呼：只称“你”或以身份职务称呼；语气：语速放缓，回答前停顿后明确拒绝；行为：当面结束话题并离开，拒绝并排行动；边界：玩家单独接近或替该角色解释时立即制止；变化原因：正文已经发生该角色持续排斥玩家并拒绝和解的事件。' },
    { min: -70, max: -51, name: '厌恶', attitude: '称呼：以身份或职务称呼玩家；语气：用短句回应，被打断时明显加重语气；行为：只处理必要事务，完成后立刻离开；边界：玩家谈私人话题或靠近时转身避开；变化原因：正文已经发生该角色对玩家形成稳定负面印象的事件。' },
    { min: -50, max: -31, name: '反感', attitude: '称呼：以职位、种族或“你”称呼；语气：音量克制，先反问再作答，带明显怀疑；行为：只在任务需要时合作，并保持一臂以上距离；边界：玩家开亲密玩笑或越界提问时直接拒绝；变化原因：正文已经发生让该角色对玩家产生明确戒心的事件。' },
    { min: -30, max: -11, name: '冷淡', attitude: '称呼：直呼玩家姓名；语气：平稳短句，回应后不主动续话；行为：只回答必要问题，不主动分享自己的计划；边界：玩家追问私人经历或依赖关系时结束话题；变化原因：正文尚未发生足以让该角色主动拉近距离的事件。' },
    { min: -10, max: 10, name: '陌生', attitude: '称呼：只称“你”；语气：音量正常，问题简短，回答留有停顿；行为：只在当前场合需要时交流，不透露私人安排；边界：玩家询问私密信息或提出同行时先确认理由；变化原因：正文已经发生该角色与玩家首次正式接触的事件。' },
    { min: 11, max: 30, name: '留意', attitude: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。' },
    { min: 31, max: 50, name: '熟知', attitude: '称呼：直呼玩家姓名；语气：自然对话，遇到分歧时直接指出；行为：主动分享一项与当前任务有关的计划，并邀请玩家合作；边界：玩家替该角色做决定时当面拒绝；变化原因：正文已经发生双方多次可靠合作并建立基本信任的事件。' },
    { min: 51, max: 70, name: '友善', attitude: '称呼：直呼玩家姓名；语气：语速放松，开心时加重尾音，不满时直接说明；行为：主动询问玩家状况，并在任务中先照顾玩家；边界：玩家越权替该角色承诺或索取时明确拒绝；变化原因：正文已经发生玩家稳定支持并成为可信伙伴的事件。' },
    { min: 71, max: 90, name: '亲近', attitude: '称呼：直呼玩家姓名；语气：在普通对话中直接说出高兴、担心或不满，不再用客套话遮掩；行为：主动要求同行，遇险时先确认玩家安全；边界：玩家刻意疏远或试探感情时当场追问；变化原因：正文已经发生双方形成稳定特殊羁绊的事件。' },
    { min: 91, max: 100, name: '亲密', attitude: '称呼：直呼玩家姓名；语气：用贴近的低声或放松笑声表达关心，也能直接说出害怕失去对方；行为：主动提出共同计划，遇到危险时优先拉回玩家；边界：玩家伤害或背叛时停止亲近，当面质问并拉开距离；变化原因：正文已经发生双方长期互相扶持并确认特殊关系的事件。' },
  ]);

  const FALLBACK_TRUST_STAGES = Object.freeze([
    { min: 0, max: 19, name: '戒备观望' },
    { min: 20, max: 39, name: '有限协作' },
    { min: 40, max: 59, name: '可靠同伴' },
    { min: 60, max: 79, name: '深度信赖' },
    { min: 80, max: 94, name: '生死相托' },
    { min: 95, max: 100, name: '绝对托付' },
  ]);

  const FALLBACK_DESIRE_STAGES = Object.freeze([
    { min: 0, max: 19, name: '平静克制' },
    { min: 20, max: 39, name: '心绪微澜' },
    { min: 40, max: 59, name: '暧昧升温' },
    { min: 60, max: 79, name: '情动难抑' },
    { min: 80, max: 94, name: '炽烈沉溺' },
    { min: 95, max: 99, name: '濒临失守' },
    { min: 100, max: 100, name: '高潮爆发' },
  ]);

  const FALLBACK_REGISTRY = Object.freeze({
    meta: {
      cardName: 'KinderSurprise',
      version: '0.1.0',
      worldbookName: 'KinderSurprise',
      namespace: 'ks',
      defaultMoney: 1500,
    },
    worlds: {
      'demo-hub': {
        id: 'demo-hub',
        name: '奇趣试验场',
        shortName: '奇趣试验场',
        version: '奇趣试验场 / v0.1',
        themeColor: '#38bdf8',
        accentColor: '#f59e0b',
        defaultLocation: { id: 'DEMO-LOC-001', name: '奇趣试验场-星穹中转站-迎宾广场' },
        defaultTime: '0001-01-01 08:00',
        currency: {
          primaryName: '奇趣点',
          primarySymbol: 'QP',
          specialCurrencies: [
            { id: 'star_coin', name: '星穹币', defaultAmount: 0 },
            { id: 'prism_shard', name: '棱镜碎片', defaultAmount: 0 },
            { id: 'wish_ticket', name: '奇趣盲盒券', defaultAmount: 10 },
          ],
        },
        characters: {
          'DEMO-CHAR-LUNA-001': {
            id: 'DEMO-CHAR-LUNA-001',
            workId: 'demo-hub',
            name: '露娜',
            codename: '星轨领航员',
            gender: '女',
            wbProId: 105,
            wbLiteId: null,
            forms: [],
            faction: '星穹航务署',
            tier: 'T4 常规战斗级·中阶',
            initialAffection: 20,
            initialTrust: 30,
            protectedDesire: false,
            avatarBg: '#0ea5e9',
            monogram: '露',
            greeting: '信号接通了，欢迎来到星穹中转站。需要我把今天的值班航线同步给你吗？',
          },
          'DEMO-CHAR-KAI-001': {
            id: 'DEMO-CHAR-KAI-001',
            workId: 'demo-hub',
            name: '凯尔',
            codename: '奇趣工坊长',
            gender: '男',
            wbProId: 106,
            wbLiteId: 107,
            multiForm: true,
            defaultForm: '常服形态',
            forms: ['常服形态', '星装形态'],
            faction: '奇趣工坊',
            tier: 'T3 战场王牌级·初阶',
            initialAffection: 15,
            initialTrust: 25,
            protectedDesire: false,
            avatarBg: '#f59e0b',
            monogram: '凯',
            greeting: '终端调试完毕。我是奇趣工坊的凯尔，装备改装或形态切换随时来找我。',
          },
        },
        forumBoards: [
          {
            id: 'demo-plaza',
            name: '广场闲聊',
            desc: '星穹中转站日常广播与旅人见闻',
            starterPosts: [
              { id: 'demo-post-1', boardId: 'demo-plaza', author: '露娜', authorId: 'DEMO-CHAR-LUNA-001', title: '今日星穹中转站虹桥通行正常', body: '各位旅人早安，迎宾广场至奇趣集市的虹桥通道已完成检修，顺路可以去补充补给。', likes: 12, createdAt: '0001-01-01 08:10' },
              { id: 'demo-post-2', boardId: 'demo-plaza', author: '凯尔', authorId: 'DEMO-CHAR-KAI-001', title: '奇趣盲盒机校准完成，欢迎试手气', body: '刚把盲盒机的概率面板接进便携终端，想自己调参或者体验十连的可以来试一下。', likes: 9, createdAt: '0001-01-01 08:25' },
            ],
          },
          {
            id: 'demo-bounty',
            name: '委托情报',
            desc: '中转站赏金公告与失物招领',
            starterPosts: [
              { id: 'demo-post-3', boardId: 'demo-bounty', author: '中转站调度台', authorId: '', title: '虹桥能源芯例行巡检招募', body: '委托板已放出三份迎新委托，完成后可在终端直接领取奇趣点与盲盒券奖励。', likes: 6, createdAt: '0001-01-01 08:30' },
            ],
          },
        ],
        bountyPools: [
          { id: 'DEMO-BNT-001', title: '迎宾广场信号校准', difficulty: '简单', reward: { money: 300, currencies: { wish_ticket: 1 } }, description: '协助星穹航务署核对广场东侧三个中继信标，确保跨界终端信号满格。' },
          { id: 'DEMO-BNT-002', title: '奇趣集市失物寻回', difficulty: '普通', reward: { money: 500, currencies: { star_coin: 1 } }, description: '在虹桥通道至奇趣集市沿线寻回工坊遗失的星核扳手工具盒。' },
          { id: 'DEMO-BNT-003', title: '星轨棱镜样本采集', difficulty: '挑战', reward: { money: 800, currencies: { prism_shard: 2, wish_ticket: 2 } }, description: '前往中转站外环观测台记录一次高能星轨波动并带回稳定棱镜样本。' },
        ],
        gachaPools: [
          {
            id: 'demo_surprise_box',
            name: '奇趣试验盲盒',
            workId: 'demo-hub',
            currency: 'wish_ticket',
            cost: 1,
            tenCost: 10,
            defaultWeights: { SSR: 5, SR: 20, R: 75 },
            items: [
              { id: 'DEMO-CHAR-KAI-001', charId: 'DEMO-CHAR-KAI-001', name: '凯尔（星装工坊长）', rarity: 'SSR', kind: 'character', desc: '双形态奇趣工坊长，可切换常服形态与星装形态。' },
              { id: 'DEMO-CHAR-LUNA-001', charId: 'DEMO-CHAR-LUNA-001', name: '露娜（星轨领航员）', rarity: 'SSR', kind: 'character', desc: '星穹航务署领航员，擅长折光星盘杖指引与护盾支援。' },
              { id: 'DEMO-ITEM-PRISM-CORE', name: '高纯棱镜核心', rarity: 'SR', kind: 'item', desc: '稳定跨界装备能量的稀有组件。', quality: '精良', type: '素材', value: 450 },
              { id: 'DEMO-ITEM-STAR-COMPASS', name: '星轨微缩罗盘', rarity: 'SR', kind: 'item', desc: '记录旅途锚点并校准方向的便携仪。', quality: '精良', type: '工具', value: 380 },
              { id: 'DEMO-ITEM-RATION', name: '奇趣能量夹心棒', rarity: 'R', kind: 'item', desc: '中转站最受欢迎的便携补给零食。', quality: '普通', type: '消耗品', value: 80 },
              { id: 'DEMO-ITEM-COUPON', name: '中转站奇趣点礼券', rarity: 'R', kind: 'currency', currencyId: 'primary', amount: 150, desc: '可直接兑换 150 奇趣点。' },
            ],
          },
        ],
      },
    },
    affectionStages: FALLBACK_AFFECTION_STAGES,
    trustStages: FALLBACK_TRUST_STAGES,
    desireStages: FALLBACK_DESIRE_STAGES,
  });

  function getRegistry() {
    if (typeof KS_REGISTRY !== 'undefined' && KS_REGISTRY && typeof KS_REGISTRY === 'object') return KS_REGISTRY;
    if (HOST.__KS_REGISTRY__ && typeof HOST.__KS_REGISTRY__ === 'object') return HOST.__KS_REGISTRY__;
    if (globalThis.__KS_REGISTRY__ && typeof globalThis.__KS_REGISTRY__ === 'object') return globalThis.__KS_REGISTRY__;
    return FALLBACK_REGISTRY;
  }

  function getRegMeta() {
    const reg = getRegistry();
    return reg.meta || reg.KS_META || FALLBACK_REGISTRY.meta;
  }

  function getDefaultMoney() {
    const m = Number(getRegMeta()?.defaultMoney);
    return Number.isFinite(m) && m > 0 ? Math.round(m) : 1500;
  }

  function getRegWorldsMap() {
    const reg = getRegistry();
    const raw = reg.worlds || reg.KS_WORLDS || null;
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && Object.keys(raw).length) return raw;
    const list = reg.worldList || reg.KS_WORLD_LIST;
    if (Array.isArray(list) && list.length) {
      const map = {};
      list.forEach(w => { if (w?.id) map[w.id] = w; });
      return map;
    }
    return FALLBACK_REGISTRY.worlds;
  }

  function getRegCharactersMap() {
    const reg = getRegistry();
    const out = {};
    const top = reg.characters || reg.KS_CHARACTERS;
    if (Array.isArray(top)) {
      top.forEach(c => { if (c?.id) out[c.id] = c; });
    } else if (top && typeof top === 'object') {
      Object.entries(top).forEach(([k, v]) => {
        if (v && typeof v === 'object') out[v.id || k] = { id: v.id || k, ...v };
      });
    }
    Object.values(getRegWorldsMap()).forEach(w => {
      const chars = w?.characters;
      if (Array.isArray(chars)) {
        chars.forEach(c => { if (c?.id && !out[c.id]) out[c.id] = { workId: w.id, ...c }; });
      } else if (chars && typeof chars === 'object') {
        Object.entries(chars).forEach(([k, v]) => {
          if (v && typeof v === 'object' && !out[v.id || k]) {
            out[v.id || k] = { id: v.id || k, workId: w.id, ...v };
          }
        });
      }
    });
    return out;
  }

  function getAffectionStages() {
    const reg = getRegistry();
    const list = reg.affectionStages || reg.KS_AFFECTION_STAGES;
    return Array.isArray(list) && list.length ? list : FALLBACK_AFFECTION_STAGES;
  }

  function getTrustStages() {
    const reg = getRegistry();
    const list = reg.trustStages || reg.KS_TRUST_STAGES;
    return Array.isArray(list) && list.length ? list : FALLBACK_TRUST_STAGES;
  }

  function getDesireStages() {
    const reg = getRegistry();
    const list = reg.desireStages || reg.KS_DESIRE_STAGES;
    return Array.isArray(list) && list.length ? list : FALLBACK_DESIRE_STAGES;
  }

  function affectionStageFor(score) {
    const s = clamp(Number(score) || 0, -100, 100);
    const list = getAffectionStages();
    let matched = list[Math.floor(list.length / 2)] || list[0];
    for (let i = 0; i < list.length; i += 1) {
      if (s >= Number(list[i].min ?? -100)) matched = list[i];
    }
    return matched;
  }

  function trustStageFor(score) {
    const s = clamp(Math.round(Number(score) || 0), 0, 100);
    const list = getTrustStages();
    return list.find(st => s >= st.min && s <= st.max) || list[0];
  }

  function desireStageFor(score) {
    const s = clamp(Math.round(Number(score) || 0), 0, 100);
    const list = getDesireStages();
    return list.find(st => s >= st.min && s <= st.max) || list[0];
  }

  // Strict 5-segment Zod attitude validator (fixes D-08)
  const ATTITUDE_FORMAT_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;
  const VAGUE_ATTITUDE_RE = /(?:普通称呼|熟悉而不过分亲昵的称呼|亲近但符合性格的称呼|带有私人情感的称呼|独特昵称|只属于双方的称呼|最自然的亲密称呼|更自然的称呼|符合身份与场合的称呼|生疏称呼|疏离或贬低的称呼|拒绝用正常称呼|愿意表达真实情绪)/;
  const INDETERMINATE_ATTITUDE_RE = /(?:必要时|视情况|视情形|按需|酌情)/;

  function buildZodValidAttitude(affection = 15, reason = '') {
    const stage = affectionStageFor(affection);
    const base = safeText(stage?.attitude || '').trim();
    if (reason) {
      const cleanReason = safeText(reason).replace(/[；;\r\n]+/g, '，').trim();
      const custom = `称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：${cleanReason}。`;
      if (ATTITUDE_FORMAT_RE.test(custom) && !VAGUE_ATTITUDE_RE.test(custom) && !INDETERMINATE_ATTITUDE_RE.test(custom)) {
        return custom;
      }
    }
    if (ATTITUDE_FORMAT_RE.test(base) && !VAGUE_ATTITUDE_RE.test(base) && !INDETERMINATE_ATTITUDE_RE.test(base)) {
      return base;
    }
    return '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：通过奇趣终端完成初次联络并建立合作意向。';
  }

  // Coerce all values in a record to String (fixes D-02)
  function coerceStringRecord(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    Object.entries(obj).forEach(([k, v]) => {
      const key = safeText(k).trim();
      if (!key) return;
      out[key] = v === null || v === undefined ? '' : String(v);
    });
    return out;
  }

  // =========================================================================
  // 2. BUILT-IN STICKERS (16 CRISP UNICODE/SVG), 6 WALLPAPERS & SANITIZERS
  // =========================================================================
  const BUILTIN_STICKERS = Object.freeze([
    { id: 'stk_heart', tag: '比心', glyph: '💖', color: '#f472b6', bg: '#3b1530' },
    { id: 'stk_cheer', tag: '加油', glyph: '✨', color: '#fbbf24', bg: '#33240d' },
    { id: 'stk_shock', tag: '震惊', glyph: '⚡', color: '#38bdf8', bg: '#0c283d' },
    { id: 'stk_chill', tag: '摸鱼', glyph: '🫧', color: '#67e8f9', bg: '#0e2d35' },
    { id: 'stk_like', tag: '点赞', glyph: '👍', color: '#4ade80', bg: '#0f2f1e' },
    { id: 'stk_q', tag: '问号', glyph: '❓', color: '#c084fc', bg: '#27143b' },
    { id: 'stk_coffee', tag: '咖啡', glyph: '☕', color: '#d97706', bg: '#2f1e0e' },
    { id: 'stk_go', tag: '出发', glyph: '🚀', color: '#60a5fa', bg: '#102240' },
    { id: 'stk_ok', tag: '收到', glyph: '🫡', color: '#34d399', bg: '#0f2d24' },
    { id: 'stk_shy', tag: '委屈', glyph: '🥺', color: '#fb7185', bg: '#3a1622' },
    { id: 'stk_smug', tag: '得意', glyph: '😎', color: '#facc15', bg: '#30290c' },
    { id: 'stk_star', tag: '星星眼', glyph: '🌟', color: '#fde047', bg: '#2d260b' },
    { id: 'stk_toast', tag: '干杯', glyph: '🥂', color: '#fb923c', bg: '#351c0d' },
    { id: 'stk_think', tag: '思考', glyph: '🤔', color: '#a78bfa', bg: '#22183a' },
    { id: 'stk_night', tag: '晚安', glyph: '🌙', color: '#818cf8', bg: '#161b3a' },
    { id: 'stk_luck', tag: '盲盒好运', glyph: '🎁', color: '#f43f5e', bg: '#391321' },
  ]);

  const WALLPAPER_PRESETS = Object.freeze([
    {
      id: 'aurora-glass',
      name: '极光玻璃',
      desc: '深海蓝紫极光柔光渐变',
      css: 'radial-gradient(circle at 18% 20%, rgba(56,189,248,0.34), transparent 46%), radial-gradient(circle at 82% 76%, rgba(168,85,247,0.30), transparent 50%), linear-gradient(155deg, #0b1224 0%, #111c36 52%, #181332 100%)',
    },
    {
      id: 'sunset-amber',
      name: '琥珀晚霞',
      desc: '暖橙金粉黄昏渐变与细格纹',
      css: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 18px), radial-gradient(circle at 78% 18%, rgba(251,146,60,0.36), transparent 48%), linear-gradient(160deg, #1f1423 0%, #2c1b29 48%, #362019 100%)',
    },
    {
      id: 'starlight-grid',
      name: '星轨几何',
      desc: '午夜靛青配精密坐标网格',
      css: 'linear-gradient(rgba(56,189,248,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.07) 1px, transparent 1px), radial-gradient(circle at 50% 25%, rgba(14,165,233,0.28), transparent 55%), linear-gradient(180deg, #07101f 0%, #0d1d34 100%)',
      bgSize: '26px 26px, 26px 26px, 100% 100%, 100% 100%',
    },
    {
      id: 'mint-breeze',
      name: '薄荷晴空',
      desc: '清透青绿薄荷微光渐变',
      css: 'radial-gradient(circle at 22% 28%, rgba(45,212,191,0.30), transparent 46%), radial-gradient(circle at 80% 72%, rgba(56,189,248,0.26), transparent 48%), linear-gradient(150deg, #071e22 0%, #0c2b31 55%, #0d1f2e 100%)',
    },
    {
      id: 'cyber-sakura',
      name: '霓虹绯樱',
      desc: '暗紫玫红双色光晕与对角光带',
      css: 'repeating-linear-gradient(-35deg, rgba(244,114,182,0.05) 0 2px, transparent 2px 22px), radial-gradient(circle at 75% 24%, rgba(244,114,182,0.34), transparent 45%), linear-gradient(165deg, #170d24 0%, #251133 55%, #160f26 100%)',
    },
    {
      id: 'obsidian-gold',
      name: '黑曜鎏金',
      desc: '极简深石墨配暖金几何光环',
      css: 'radial-gradient(circle at 50% 16%, rgba(245,158,11,0.28), transparent 44%), radial-gradient(circle at 18% 84%, rgba(234,179,8,0.16), transparent 40%), linear-gradient(170deg, #0d0f14 0%, #171922 54%, #1e1912 100%)',
    },
  ]);

  const APP_CATALOG = Object.freeze([
    { id: 'messages', name: '消息', short: '消息', icon: '💬', color: '#38bdf8', defaultPage: 0 },
    { id: 'contacts', name: '通讯录', short: '通讯录', icon: '📇', color: '#34d399', defaultPage: 0 },
    { id: 'forum', name: '社区论坛', short: '论坛', icon: '🌐', color: '#a78bfa', defaultPage: 0 },
    { id: 'bounty', name: '委托板', short: '委托', icon: '📋', color: '#f59e0b', defaultPage: 0 },
    { id: 'gacha', name: '奇趣盲盒', short: '盲盒', icon: '🎁', color: '#f472b6', defaultPage: 1 },
    { id: 'wallpaper', name: '壁纸桌面', short: '壁纸', icon: '🎨', color: '#2dd4bf', defaultPage: 1 },
    { id: 'settings', name: '终端设置', short: '设置', icon: '⚙️', color: '#94a3b8', defaultPage: 1 },
  ]);

  // Strict CSS url() sanitizer (blocks quotes, parens, backslashes, whitespace, javascript:, external http)
  function sanitizeImageUrl(raw) {
    const s = safeText(raw).trim();
    if (!s) return '';
    if (/["'()\\\s\r\n<>]/.test(s)) return '';
    if (/^(?:javascript|vbscript|file):/i.test(s)) return '';
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    if (/^blob:[a-zA-Z0-9:/._-]+$/i.test(s)) return s;
    return '';
  }

  // Strict custom LLM endpoint validator (ONLY https:// or http://localhost / http://127.0.0.1)
  function sanitizeApiEndpoint(raw) {
    const s = safeText(raw).trim();
    if (!s) return { ok: false, url: '', error: '请填写 API 地址' };
    try {
      const parsed = new URL(s);
      const isHttps = parsed.protocol === 'https:';
      const isLocalHttp = parsed.protocol === 'http:'
        && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]');
      if (!isHttps && !isLocalHttp) {
        return { ok: false, url: '', error: '仅允许 https:// 地址或本机 http://localhost / http://127.0.0.1 地址。' };
      }
      return { ok: true, url: parsed.toString().replace(/\/+$/, ''), error: '' };
    } catch {
      return { ok: false, url: '', error: 'API 地址格式无效，请检查协议与域名。' };
    }
  }

  // =========================================================================
  // 3. INDEXEDDB CUSTOM VISUAL STORE (ks_custom_visuals_db_v1)
  // =========================================================================
  const idbMemoryFallback = new Map();

  function openVisualDb() {
    return new Promise((resolve, reject) => {
      try {
        const idb = HOST.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
        if (!idb || typeof idb.open !== 'function') {
          resolve(null);
          return;
        }
        const req = idb.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function saveVisualAsset(key, dataUrl) {
    const safeUrl = sanitizeImageUrl(dataUrl);
    if (!safeUrl) return false;
    idbMemoryFallback.set(key, safeUrl);
    try {
      const db = await openVisualDb();
      if (!db) return true;
      await new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put({ id: key, dataUrl: safeUrl, updatedAt: Date.now() });
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    } catch {}
    return true;
  }

  async function loadVisualAsset(key) {
    if (idbMemoryFallback.has(key)) return sanitizeImageUrl(idbMemoryFallback.get(key));
    try {
      const db = await openVisualDb();
      if (!db) return '';
      const val = await new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => {
            const row = req.result;
            resolve(typeof row === 'string' ? row : (row?.dataUrl || ''));
          };
          req.onerror = () => resolve('');
        } catch {
          resolve('');
        }
      });
      const safe = sanitizeImageUrl(val);
      if (safe) idbMemoryFallback.set(key, safe);
      return safe;
    } catch {
      return '';
    }
  }

  async function deleteVisualAsset(key) {
    idbMemoryFallback.delete(key);
    try {
      const db = await openVisualDb();
      if (!db) return;
      await new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch {}
  }

  // =========================================================================
  // 4. HOST / CONTEXT / MVU / CURRENCY ENGINE
  // =========================================================================
  function liveContext() {
    try {
      if (HOST.SillyTavern && typeof HOST.SillyTavern.getContext === 'function') {
        return HOST.SillyTavern.getContext();
      }
      if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
        return SillyTavern.getContext();
      }
    } catch {}
    return null;
  }

  function consoleBridge() {
    return HOST.__KS_CONSOLE__ || null;
  }

  function helperHost() {
    return HOST.TavernHelper || globalThis.TavernHelper || HOST;
  }

  function getActiveWorld(stat = null) {
    const s = stat || getLiveStatData();
    const worlds = getRegWorldsMap();
    const id = safeText(s?.世界?.作品ID || '').trim() || Object.keys(worlds)[0] || 'demo-hub';
    return worlds[id] || worlds['demo-hub'] || Object.values(worlds)[0] || FALLBACK_REGISTRY.worlds['demo-hub'];
  }

  function getActiveWorkId(stat = null) {
    return safeText(getActiveWorld(stat)?.id || 'demo-hub').trim();
  }

  function getWorldCurrencies(stat = null) {
    const world = getActiveWorld(stat);
    const cur = world?.currency || FALLBACK_REGISTRY.worlds['demo-hub'].currency;
    const primary = {
      id: 'primary',
      key: 'primary',
      name: safeText(cur.primaryName || '奇趣点').trim(),
      symbol: safeText(cur.primarySymbol || 'QP').trim(),
      isPrimary: true,
      defaultAmount: getDefaultMoney(),
    };
    const specials = (Array.isArray(cur.specialCurrencies) ? cur.specialCurrencies : []).map(item => ({
      id: safeText(item.id).trim(),
      key: safeText(item.id).trim(),
      name: safeText(item.name || item.id).trim(),
      symbol: safeText(item.symbol || item.name || item.id).trim(),
      isPrimary: false,
      defaultAmount: Math.max(0, Math.trunc(Number(item.defaultAmount) || 0)),
    })).filter(c => c.id);
    return { primary, specials, all: [primary, ...specials] };
  }

  function resolveCurrency(rawIdOrName, stat = null) {
    const { primary, specials } = getWorldCurrencies(stat);
    const q = safeText(rawIdOrName).trim();
    if (!q || q === 'primary' || q === '金钱' || q === 'credits' || q === primary.name || q === primary.symbol) {
      return primary;
    }
    const found = specials.find(c => c.id === q || c.name === q || c.symbol === q);
    if (found) return found;
    // Allow custom currency id cleanly (no hardcoded enum!)
    return {
      id: q,
      key: q,
      name: q,
      symbol: q,
      isPrimary: false,
      defaultAmount: 0,
    };
  }

  function buildDefaultMultiCurrencyMap(stat = null) {
    const { specials } = getWorldCurrencies(stat);
    const map = {};
    specials.forEach(c => { map[c.id] = c.defaultAmount; });
    return map;
  }

  function createFallbackStatData() {
    const world = Object.values(getRegWorldsMap())[0] || FALLBACK_REGISTRY.worlds['demo-hub'];
    const defMoney = getDefaultMoney();
    const specialMap = {};
    (world?.currency?.specialCurrencies || []).forEach(c => {
      if (c?.id) specialMap[c.id] = Math.max(0, Math.trunc(Number(c.defaultAmount) || 0));
    });
    return {
      元数据: { schema版本: 1, 框架: 'kinder-surprise', 卡版本: VERSION, 身份锁定: false, 最后更新: '', 跨界嘉宾配置: {} },
      身份: { 姓名: '旅人', 性别与代词: '中', 年龄或外观年龄: 18, 所在地点: world?.defaultLocation?.name || '奇趣试验场-星穹中转站-迎宾广场', 当前目标: '' },
      世界: {
        作品ID: world?.id || 'demo-hub',
        大版本: world?.name || '奇趣试验场',
        小版本: world?.version || '奇趣试验场 / v0.1',
        章节号: world?.defaultChapter || 1,
        章节名: world?.chapters?.[0]?.title || '第一章 初抵中转站',
        地点: { id: world?.defaultLocation?.id || 'DEMO-LOC-001', 显示名: world?.defaultLocation?.name || '奇趣试验场-星穹中转站-迎宾广场' },
        时间点: world?.defaultTime || '0001-01-01 08:00',
        模式: '主线',
      },
      剧情状态: { 长期目标: '', 当前事件: '', 当前节点: '', 待处理事件: {}, 已完成角色事件: {}, 剧情触发器: {} },
      角色状态: {},
      持有: { 金钱: defMoney, 多币种: specialMap, 资产: {}, 装备: {}, 背包: {}, 素材: {}, _收支账本: [] },
      能力: { 能力条目: {}, 当前限制: {} },
      世界线: { 原著主角处理模式: '存在且顶替', 是否是原著主角: false, 扮演原著主角ID: '', 关键事件承担者: '玩家', 已发生世界线变化: {} },
      控制: { 详细角色上限: 3, 自由模式: false, 散落地点: {}, 自由探索模式: false, 后日谈模式: false, 世界书条目覆盖: {}, 手动固定详细角色: {}, 跨作品启用: true, 特殊角色情欲保护: true },
    };
  }

  let fallbackStatCache = null;

  function ensureHoldingShape(stat) {
    if (!stat || typeof stat !== 'object') return;
    if (!stat.持有 || typeof stat.持有 !== 'object') {
      stat.持有 = {
        金钱: getDefaultMoney(),
        多币种: buildDefaultMultiCurrencyMap(stat),
        资产: {},
        装备: {},
        背包: {},
        素材: {},
        _收支账本: [],
      };
    }
    if (stat.持有.金钱 === undefined || stat.持有.金钱 === null || !Number.isFinite(Number(stat.持有.金钱))) {
      stat.持有.金钱 = getDefaultMoney();
    }
    if (!stat.持有.多币种 || typeof stat.持有.多币种 !== 'object') {
      stat.持有.多币种 = buildDefaultMultiCurrencyMap(stat);
    }
    if (!Array.isArray(stat.持有._收支账本)) stat.持有._收支账本 = [];
  }

  function getLiveStatData() {
    const isUsableStat = obj => obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length > 0;
    try {
      const cb = consoleBridge();
      const viaConsole = cb?.getState?.() || cb?.getStatData?.() || cb?.getLiveStatData?.();
      if (isUsableStat(viaConsole)) return viaConsole;
    } catch {}
    try {
      if (mvuBridge && typeof mvuBridge.getMvuDataSafe === 'function') {
        const d = mvuBridge.getMvuDataSafe({ type: 'message', message_id: 'latest' });
        if (d && !d.__ksFallback && isUsableStat(d.stat_data)) return d.stat_data;
        const dc = mvuBridge.getMvuDataSafe({ type: 'chat' });
        if (dc && !dc.__ksFallback && isUsableStat(dc.stat_data)) return dc.stat_data;
      }
    } catch {}
    try {
      const mvu = HOST.Mvu || globalThis.Mvu;
      if (mvu && typeof mvu.getMvuData === 'function') {
        const d = mvu.getMvuData({ type: 'message', message_id: 'latest' });
        if (d && !d.__ksFallback && isUsableStat(d.stat_data)) return d.stat_data;
        const dc = mvu.getMvuData({ type: 'chat' });
        if (dc && !dc.__ksFallback && isUsableStat(dc.stat_data)) return dc.stat_data;
      }
    } catch {}
    try {
      const ctx = liveContext();
      const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
      for (let i = chat.length - 1; i >= 0; i -= 1) {
        const m = chat[i];
        const swipe = Number(m?.swipe_id ?? 0);
        const st = m?.variables?.[swipe]?.stat_data || m?.variables?.[0]?.stat_data;
        if (isUsableStat(st)) return st;
      }
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (isUsableStat(meta?.variables?.stat_data)) {
        return meta.variables.stat_data;
      }
    } catch {}
    if (!fallbackStatCache) fallbackStatCache = createFallbackStatData();
    return fallbackStatCache;
  }

  async function commitPhoneStatChanges(mutator, options = {}) {
    if (typeof mutator !== 'function') return { ok: false, error: '无效的状态修改器' };
    const source = options.source || 'phone';

    // Path 1: Console commitMvuChanges if present
    const cb = consoleBridge();
    if (cb && typeof cb.commitMvuChanges === 'function') {
      try {
        let cancelled = false;
        const res = await cb.commitMvuChanges(draft => {
          const target = draft && typeof draft === 'object' && draft.stat_data && typeof draft.stat_data === 'object'
            ? draft.stat_data
            : draft;
          if (!target || typeof target !== 'object') {
            cancelled = true;
            return false;
          }
          ensureHoldingShape(target);
          const r = mutator(target);
          if (r === false) {
            cancelled = true;
            return false;
          }
          return true;
        }, { source, refreshStatus: options.refreshStatus !== false, cancelOnFalse: true });
        if (cancelled || res?.ok === false || res?.changed === false) {
          return { ok: false, cancelled: true, result: res };
        }
        dispatchHostEvent('ks:state-updated', { source });
        return { ok: true, result: res };
      } catch (err) {
        return { ok: false, error: err?.message || String(err) };
      }
    }

    // Path 2: Shared mvuBridge or direct HOST.Mvu
    const mvu = HOST.Mvu || globalThis.Mvu;
    const reader = mvuBridge?.getMvuDataSafe || (mvu?.getMvuData ? opt => mvu.getMvuData(opt) : null);
    const writer = mvuBridge?.replaceMvuDataSafe || (mvu?.replaceMvuData ? (d, opt) => mvu.replaceMvuData(d, opt) : null);
    if (typeof reader === 'function' && typeof writer === 'function') {
      try {
        let envelope = null;
        try { envelope = reader({ type: 'message', message_id: 'latest' }); } catch {}
        if (!envelope?.stat_data) {
          try { envelope = reader({ type: 'chat' }); } catch {}
        }
        const nextEnv = envelope && !envelope.__ksFallback && envelope.stat_data && Object.keys(envelope.stat_data).length > 0
          ? deepClone(envelope)
          : { stat_data: deepClone(getLiveStatData()), display_data: {}, delta_data: {} };
        if (!nextEnv.stat_data || typeof nextEnv.stat_data !== 'object') {
          nextEnv.stat_data = createFallbackStatData();
        }
        ensureHoldingShape(nextEnv.stat_data);
        const r = mutator(nextEnv.stat_data);
        if (r === false) return { ok: false, cancelled: true };
        await writer(nextEnv, { type: 'message', message_id: 'latest', flush: Boolean(options.flush) });
        fallbackStatCache = nextEnv.stat_data;
        try { cb?.refreshStatusBars?.(); } catch {}
        dispatchHostEvent('ks:state-updated', { source });
        return { ok: true, stat: nextEnv.stat_data };
      } catch (err) {
        return { ok: false, error: err?.message || String(err) };
      }
    }

    // Path 3: Direct context / local fallback (for offline or minimal headless harnesses)
    const stat = getLiveStatData();
    ensureHoldingShape(stat);
    const r = mutator(stat);
    if (r === false) return { ok: false, cancelled: true };
    try {
      const ctx = liveContext();
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (meta && typeof meta === 'object') {
        if (!meta.variables || typeof meta.variables !== 'object') meta.variables = {};
        meta.variables.stat_data = stat;
      }
      ctx?.saveChatDebounced?.();
    } catch {}
    try { cb?.refreshStatusBars?.(); } catch {}
    dispatchHostEvent('ks:state-updated', { source });
    return { ok: true, stat };
  }

  function getWalletBalance(ownerId = TX_PLAYER, currencyIdOrName = 'primary', statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const cur = resolveCurrency(currencyIdOrName, stat);
    const holder = ownerId === TX_PLAYER ? stat?.持有 : stat?.角色状态?.[ownerId];
    if (!holder || typeof holder !== 'object') {
      return ownerId === TX_PLAYER ? cur.defaultAmount : 0;
    }
    if (cur.isPrimary) {
      const raw = holder.金钱;
      if (raw === undefined || raw === null || !Number.isFinite(Number(raw))) {
        return ownerId === TX_PLAYER ? getDefaultMoney() : 0;
      }
      return Math.max(0, Math.round(Number(raw)));
    }
    const raw = holder.多币种?.[cur.id];
    if (raw === undefined || raw === null || !Number.isFinite(Number(raw))) {
      return ownerId === TX_PLAYER ? cur.defaultAmount : 0;
    }
    return Math.max(0, Math.round(Number(raw)));
  }

  function getPlayerDisplayName(stat = null) {
    const s = stat || getLiveStatData();
    const ctx = liveContext();
    return safeText(s?.身份?.姓名 || ctx?.name1 || '旅人').trim() || '旅人';
  }

  function getGameTimeLabel(stat = null) {
    const s = stat || getLiveStatData();
    return safeText(s?.世界?.时间点 || getActiveWorld(s)?.defaultTime || '0001-01-01 08:00').trim();
  }

  function formatShortClock(timeStr) {
    const m = safeText(timeStr).match(/(\d{1,2}:\d{2})/);
    return m ? m[1] : '08:00';
  }

  function appendLedger(holding, text, stat = null) {
    if (!holding) return;
    if (!Array.isArray(holding._收支账本)) holding._收支账本 = [];
    holding._收支账本.push(`[${getGameTimeLabel(stat)}] ${safeText(text).trim()}`);
    holding._收支账本 = holding._收支账本.slice(-10);
  }

  // Canonical Zod-compliant character record builder (Fixes D-02, D-06, D-07, D-08, D-09)
  function buildZodCharacterRecord(charInfo, opts = {}, stat = null) {
    const s = stat || getLiveStatData();
    const name = safeText(charInfo?.name || charInfo?.显示名 || charInfo?.id || '同伴').trim();
    const codename = safeText(charInfo?.codename || charInfo?.代号 || '').trim();
    const formsRaw = Array.isArray(charInfo?.forms) ? charInfo.forms : [];
    // D-07: Canonical display names ONLY
    const canonicalForms = [...new Set(formsRaw.map(f => (typeof f === 'string' ? f.trim() : safeText(f?.name || f?.显示名).trim())).filter(Boolean))];
    const multiForm = Boolean(canonicalForms.length > 1 || charInfo?.multiForm === true);
    const defaultFormName = safeText(
      typeof charInfo?.defaultForm === 'string' ? charInfo.defaultForm : (charInfo?.defaultForm?.name || canonicalForms[0] || ''),
    ).trim();
    const currentForm = multiForm ? (defaultFormName || canonicalForms[0] || '') : (defaultFormName || '');
    const affection = clamp(Number(opts.initialAffection ?? charInfo?.initialAffection ?? 15), -100, 100);
    const trust = clamp(Math.round(Number(opts.initialTrust ?? charInfo?.initialTrust ?? 25)), 0, 100);
    const desire = 0;
    const affStage = affectionStageFor(affection);
    const trustStage = trustStageFor(trust);
    const desireStage = desireStageFor(desire);
    const power = safeText(charInfo?.tier || charInfo?.战力基准 || 'T4 常规战斗级·中阶').trim();
    const present = Boolean(opts.present);
    const locName = safeText(s?.世界?.地点?.显示名 || s?.身份?.所在地点 || '奇趣试验场-星穹中转站-迎宾广场').trim();

    // D-02: Coerce EVERY value in 已知信息 to String
    const rawKnown = {
      来源: opts.sourceLabel || '奇趣盲盒同调',
      接触进展: present ? '已会合' : '远端初联',
      ...(charInfo?.workId ? { 来源世界: charInfo.workId } : {}),
      ...(charInfo?.wbProId !== undefined && charInfo?.wbProId !== null ? { wbProId: charInfo.wbProId } : {}),
      ...(charInfo?.wbLiteId !== undefined && charInfo?.wbLiteId !== null ? { wbLiteId: charInfo.wbLiteId } : {}),
      ...(opts.poolId ? { 盲盒池: opts.poolId } : {}),
      ...(opts.extraKnown && typeof opts.extraKnown === 'object' ? opts.extraKnown : {}),
    };
    const knownInfo = coerceStringRecord(rawKnown);

    // D-06: Declared Zod fields 多形态支持 & 突破阶
    const breakthrough = clamp(Math.trunc(Number(opts.breakthrough ?? charInfo?.breakthrough ?? 0) || 0), 0, 10);

    return {
      显示名: name,
      代号: codename,
      性别: safeText(charInfo?.gender || charInfo?.性别 || '').trim(),
      身份标签: safeText(charInfo?.identity || charInfo?.身份标签 || codename || '同行伙伴').trim(),
      当前形态: currentForm,
      可用形态: canonicalForms,
      多形态支持: multiForm,
      突破阶: breakthrough,
      专属装配: safeText(charInfo?.specialEquip || '').trim(),
      阵营: safeText(charInfo?.faction || charInfo?.阵营 || '').trim(),
      战力基准: power,
      战力折损: 0,
      _战斗力: power,
      羁绊契合度: '不适用',
      心里话: safeText(charInfo?.greeting || '').trim(),
      当前目标: present ? '与玩家一同行动' : '通过终端保持联络',
      当前在场: present,
      即时状态: present ? { 随行同伴: true } : { 据点待命: true },
      好感度: affection,
      _关系阶段: affStage.name,
      信任度: trust,
      _信任阶段: trustStage.name,
      情欲度: desire,
      _情欲阶段: desireStage.name,
      // D-08: Strict 5-segment Zod-valid attitude
      当前态度: buildZodValidAttitude(affection, opts.attitudeReason || `通过${opts.sourceLabel || '奇趣盲盒'}建立初次联络`),
      生死状态: '存活',
      所在地点: present ? locName : '远端待命',
      身体资料: {
        身高: safeText(charInfo?.height || '').trim(),
        体重: safeText(charInfo?.weight || '').trim(),
        躯体特征: safeText(charInfo?.bodyFeature || '').trim(),
        特殊印记: safeText(charInfo?.specialMark || '').trim(),
      },
      外观与衣着: {
        外貌: safeText(charInfo?.appearance || '').trim(),
        上装: safeText(charInfo?.topWear || '').trim(),
        下装: safeText(charInfo?.bottomWear || '').trim(),
        饰品: safeText(charInfo?.accessory || '').trim(),
        其他: safeText(charInfo?.otherWear || '').trim(),
      },
      金钱: 0,
      多币种: {},
      资产: {},
      背包: { 装备: {}, 背包: {}, 素材: {} },
      初始装备已载入: false,
      扩展特征: coerceStringRecord(charInfo?.extensions || {}),
      保护锁: Boolean(charInfo?.protectedDesire === true),
      私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
      性爱日志: {},
      已知信息: knownInfo,
      当前关系标签: { [opts.relTag || '奇趣同伴']: true },
      详细版优先: false,
    };
  }

  // =========================================================================
  // 5. PERSISTENT STATE: SETTINGS, WALLPAPER, GACHA RATES & CHAT PHONE STATE
  // =========================================================================
  function defaultSettings() {
    return {
      llmMode: 'host', // 'host' | 'custom' | 'offline'
      customEndpoint: '',
      customModel: '',
      customApiKey: '',
      temperature: 0.85,
      maxTokens: 600,
      injectWorldbookDigest: true,
      autoSyncToStory: true,
      allowProactive: true,
    };
  }

  function loadSettings() {
    const base = defaultSettings();
    try {
      const raw = readStorage(LS_API_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (['host', 'custom', 'offline'].includes(parsed.llmMode)) base.llmMode = parsed.llmMode;
          base.customEndpoint = safeText(parsed.customEndpoint || '').trim();
          base.customModel = safeText(parsed.customModel || '').trim();
          base.customApiKey = safeText(parsed.customApiKey || '');
          base.temperature = clamp(parsed.temperature ?? 0.85, 0, 2);
          base.maxTokens = clamp(Math.round(Number(parsed.maxTokens) || 600), 100, 4096);
          base.injectWorldbookDigest = parsed.injectWorldbookDigest !== false;
          base.autoSyncToStory = parsed.autoSyncToStory !== false;
          base.allowProactive = parsed.allowProactive !== false;
        }
      }
    } catch {}
    return base;
  }

  let phoneSettings = loadSettings();

  function saveSettings(patch = {}) {
    const next = { ...phoneSettings };
    if (patch.llmMode && ['host', 'custom', 'offline'].includes(patch.llmMode)) {
      next.llmMode = patch.llmMode;
    }
    if (patch.customEndpoint !== undefined) {
      const epRaw = safeText(patch.customEndpoint).trim();
      if (!epRaw) {
        next.customEndpoint = '';
      } else {
        const check = sanitizeApiEndpoint(epRaw);
        if (!check.ok) return { ok: false, error: check.error };
        next.customEndpoint = check.url;
      }
    }
    if (patch.customModel !== undefined) next.customModel = safeText(patch.customModel).trim();
    if (patch.customApiKey !== undefined) next.customApiKey = safeText(patch.customApiKey);
    if (patch.temperature !== undefined) next.temperature = clamp(patch.temperature, 0, 2);
    if (patch.maxTokens !== undefined) next.maxTokens = clamp(Math.round(Number(patch.maxTokens) || 600), 100, 4096);
    if (patch.injectWorldbookDigest !== undefined) next.injectWorldbookDigest = Boolean(patch.injectWorldbookDigest);
    if (patch.autoSyncToStory !== undefined) next.autoSyncToStory = Boolean(patch.autoSyncToStory);
    if (patch.allowProactive !== undefined) next.allowProactive = Boolean(patch.allowProactive);

    phoneSettings = next;
    // Security rule: ONLY stored in browser localStorage under kinder-surprise:phone:*; NEVER written to ST settings.json or chatMetadata!
    writeStorage(LS_API_KEY, JSON.stringify(phoneSettings));
    return { ok: true, settings: getPublicSettings() };
  }

  function getPublicSettings() {
    return {
      ...phoneSettings,
      hasCustomApiKey: Boolean(phoneSettings.customApiKey),
      customApiKey: phoneSettings.customApiKey ? '••••••••' : '',
    };
  }

  function defaultDesktopLayout() {
    const pages = {};
    APP_CATALOG.forEach(a => { pages[a.id] = a.defaultPage; });
    return { defaultPage: 0, page2Enabled: true, appPages: pages };
  }

  function loadWallpaperPrefs() {
    const base = {
      mode: 'preset', // 'preset' | 'custom'
      presetId: WALLPAPER_PRESETS[0].id,
      customKey: 'phone_wp_desktop',
      customPreviewUrl: '',
      desktopLayout: defaultDesktopLayout(),
    };
    try {
      const raw = readStorage(LS_WALLPAPER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.mode === 'custom' || parsed.mode === 'preset') base.mode = parsed.mode;
          if (WALLPAPER_PRESETS.some(p => p.id === parsed.presetId)) base.presetId = parsed.presetId;
          if (parsed.desktopLayout && typeof parsed.desktopLayout === 'object') {
            base.desktopLayout.defaultPage = parsed.desktopLayout.defaultPage === 1 ? 1 : 0;
            base.desktopLayout.page2Enabled = parsed.desktopLayout.page2Enabled !== false;
            if (parsed.desktopLayout.appPages && typeof parsed.desktopLayout.appPages === 'object') {
              APP_CATALOG.forEach(a => {
                const p = parsed.desktopLayout.appPages[a.id];
                if (p === 0 || p === 1) base.desktopLayout.appPages[a.id] = p;
              });
            }
          }
        }
      }
    } catch {}
    return base;
  }

  let wallpaperPrefs = loadWallpaperPrefs();

  function saveWallpaperPrefs() {
    const serializable = {
      mode: wallpaperPrefs.mode,
      presetId: wallpaperPrefs.presetId,
      customKey: wallpaperPrefs.customKey,
      desktopLayout: wallpaperPrefs.desktopLayout,
    };
    writeStorage(LS_WALLPAPER_KEY, JSON.stringify(serializable));
    if (phoneState) {
      phoneState.desktopLayout = deepClone(wallpaperPrefs.desktopLayout);
      phoneState.wallpaper = { mode: wallpaperPrefs.mode, presetId: wallpaperPrefs.presetId };
      savePhoneState();
    }
  }

  function normalizeGachaRates(raw, fallback = { SSR: 5, SR: 20, R: 75 }) {
    const fb = {
      SSR: Math.max(0, Number(fallback?.SSR ?? 5) || 0),
      SR: Math.max(0, Number(fallback?.SR ?? 20) || 0),
      R: Math.max(0, Number(fallback?.R ?? 75) || 0),
    };
    let ssr = clamp(Number(raw?.SSR ?? raw?.ssr ?? fb.SSR), 0, 1000);
    let sr = clamp(Number(raw?.SR ?? raw?.sr ?? fb.SR), 0, 1000);
    let r = clamp(Number(raw?.R ?? raw?.r ?? fb.R), 0, 1000);
    if (ssr + sr + r <= 0) {
      ssr = fb.SSR || 5;
      sr = fb.SR || 20;
      r = fb.R || 75;
    }
    const total = ssr + sr + r;
    return {
      SSR: Number(ssr.toFixed(2)),
      SR: Number(sr.toFixed(2)),
      R: Number(r.toFixed(2)),
      pct: {
        SSR: Number(((ssr / total) * 100).toFixed(2)),
        SR: Number(((sr / total) * 100).toFixed(2)),
        R: Number(((r / total) * 100).toFixed(2)),
      },
    };
  }

  function loadPersistedGachaRates() {
    try {
      const raw = readStorage(LS_GACHA_RATES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  }

  function persistGachaRatesToLocal(ratesMap) {
    writeStorage(LS_GACHA_RATES_KEY, JSON.stringify(ratesMap || {}));
  }

  function getChatFallbackKey() {
    const ctx = liveContext();
    const cid = safeText(ctx?.chatId || ctx?.chat_id || 'default').trim() || 'default';
    return `${LS_CHAT_FALLBACK_PREFIX}${cid}`;
  }

  function createEmptyPhoneState(workId = '') {
    const activeW = workId || getActiveWorkId();
    return {
      version: VERSION,
      workId: activeW,
      chats: {},
      groups: {},
      contacts: {},
      transfers: {},
      forum: {
        posts: [],
        moments: [],
        seededWorldIds: [],
        importedSeedIds: [],
      },
      bounties: {
        items: {},
        seededWorldIds: [],
        processedDoneIds: [],
      },
      gacha: {
        pity: 0,
        srPity: 0,
        totalPulls: 0,
        history: [],
        deployedCharIds: [],
      },
      gachaRates: loadPersistedGachaRates(),
      wallpaper: { mode: wallpaperPrefs.mode, presetId: wallpaperPrefs.presetId },
      desktopLayout: deepClone(wallpaperPrefs.desktopLayout),
      pendingStorySync: [],
      reconciledMsgHashes: [],
    };
  }

  let phoneState = null;

  function loadPhoneState() {
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata ?? null;
    let raw = meta && typeof meta === 'object' ? meta[CHAT_META_KEY] : null;
    if (!raw || typeof raw !== 'object') {
      try {
        const lsRaw = readStorage(getChatFallbackKey());
        if (lsRaw) raw = JSON.parse(lsRaw);
      } catch {}
    }
    const base = createEmptyPhoneState();
    if (raw && typeof raw === 'object') {
      phoneState = {
        ...base,
        ...deepClone(raw),
        chats: raw.chats && typeof raw.chats === 'object' ? deepClone(raw.chats) : {},
        groups: raw.groups && typeof raw.groups === 'object' ? deepClone(raw.groups) : {},
        contacts: raw.contacts && typeof raw.contacts === 'object' ? deepClone(raw.contacts) : {},
        transfers: raw.transfers && typeof raw.transfers === 'object' ? deepClone(raw.transfers) : {},
        forum: {
          posts: Array.isArray(raw.forum?.posts) ? deepClone(raw.forum.posts) : [],
          moments: Array.isArray(raw.forum?.moments) ? deepClone(raw.forum.moments) : [],
          seededWorldIds: Array.isArray(raw.forum?.seededWorldIds) ? [...raw.forum.seededWorldIds] : [],
          importedSeedIds: Array.isArray(raw.forum?.importedSeedIds) ? [...raw.forum.importedSeedIds] : [],
        },
        bounties: {
          items: raw.bounties?.items && typeof raw.bounties.items === 'object' ? deepClone(raw.bounties.items) : {},
          seededWorldIds: Array.isArray(raw.bounties?.seededWorldIds) ? [...raw.bounties.seededWorldIds] : [],
          processedDoneIds: Array.isArray(raw.bounties?.processedDoneIds) ? [...raw.bounties.processedDoneIds] : [],
        },
        gacha: {
          pity: Math.max(0, Math.trunc(Number(raw.gacha?.pity) || 0)),
          srPity: Math.max(0, Math.trunc(Number(raw.gacha?.srPity) || 0)),
          totalPulls: Math.max(0, Math.trunc(Number(raw.gacha?.totalPulls) || 0)),
          history: Array.isArray(raw.gacha?.history) ? deepClone(raw.gacha.history) : [],
          deployedCharIds: Array.isArray(raw.gacha?.deployedCharIds) ? [...raw.gacha.deployedCharIds] : [],
        },
        gachaRates: {
          ...loadPersistedGachaRates(),
          ...(raw.gachaRates && typeof raw.gachaRates === 'object' ? deepClone(raw.gachaRates) : {}),
        },
        pendingStorySync: Array.isArray(raw.pendingStorySync) ? deepClone(raw.pendingStorySync) : [],
        reconciledMsgHashes: Array.isArray(raw.reconciledMsgHashes) ? [...raw.reconciledMsgHashes] : [],
      };
    } else {
      phoneState = base;
    }
    // Sync desktop layout if persisted in state
    if (phoneState.desktopLayout && typeof phoneState.desktopLayout === 'object') {
      wallpaperPrefs.desktopLayout = {
        ...defaultDesktopLayout(),
        ...phoneState.desktopLayout,
        appPages: { ...defaultDesktopLayout().appPages, ...(phoneState.desktopLayout.appPages || {}) },
      };
    }
    seedWorldForumData();
    seedWorldBounties();
    recoverPendingEscrowsFromMvu();
    return phoneState;
  }

  function savePhoneState() {
    if (!phoneState) return;
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata ?? null;
    const snapshot = deepClone(phoneState);
    if (meta && typeof meta === 'object') {
      meta[CHAT_META_KEY] = snapshot;
      try { ctx?.saveMetadataDebounced?.(); } catch {}
      try { ctx?.saveChatDebounced?.(); } catch {}
    }
    writeStorage(getChatFallbackKey(), JSON.stringify(snapshot));
  }

  function recoverPendingEscrowsFromMvu() {
    try {
      const stat = getLiveStatData();
      const holds = stat?.持有?._终端托管;
      if (!holds || typeof holds !== 'object') return;
      Object.entries(holds).forEach(([txId, h]) => {
        if (!txId || !h || typeof h !== 'object') return;
        if (!phoneState.transfers[txId]) {
          phoneState.transfers[txId] = {
            id: txId,
            chatKey: safeText(h.chatKey || ''),
            messageId: safeText(h.messageId || ''),
            fromId: TX_PLAYER,
            fromName: getPlayerDisplayName(stat),
            toId: safeText(h.toId || ''),
            toName: safeText(h.toName || h.toId || ''),
            currencyId: safeText(h.currencyId || 'primary'),
            currencyName: resolveCurrency(h.currencyId, stat).name,
            amount: Math.max(1, Math.trunc(Number(h.amount) || 1)),
            note: safeText(h.note || ''),
            status: 'pending',
            createdAt: safeText(h.createdAt || getGameTimeLabel(stat)),
          };
        }
      });
    } catch {}
  }

  // =========================================================================
  // 6. UNREAD COUNTER & CUSTOM EVENT DISPATCH
  // =========================================================================
  let lastEmittedUnread = -1;

  function dispatchHostEvent(name, detail) {
    const emitOn = target => {
      if (!target || typeof target.dispatchEvent !== 'function') return;
      try {
        const Ctor = target.CustomEvent || HOST.CustomEvent || globalThis.CustomEvent;
        if (typeof Ctor === 'function') {
          target.dispatchEvent(new Ctor(name, { detail }));
        } else {
          target.dispatchEvent({ type: name, detail });
        }
      } catch {}
    };
    emitOn(HOST);
    if (typeof window !== 'undefined' && window !== HOST) emitOn(window);
  }

  function getUnreadCount() {
    if (!phoneState) loadPhoneState();
    let total = 0;
    Object.values(phoneState.chats || {}).forEach(c => { total += Math.max(0, Math.trunc(Number(c?.unread) || 0)); });
    Object.values(phoneState.groups || {}).forEach(g => { total += Math.max(0, Math.trunc(Number(g?.unread) || 0)); });
    return total;
  }

  function emitUnreadIfChanged(force = false) {
    const count = getUnreadCount();
    if (force || count !== lastEmittedUnread) {
      lastEmittedUnread = count;
      dispatchHostEvent('ks:phone-unread', { count, unreadCount: count });
      updateFabBadge();
    }
    return count;
  }

  // =========================================================================
  // 7. APP 2 ENGINE: CONTACTS MERGER (MVU + KS_REGISTRY + PARSED WORLDBOOK)
  // =========================================================================
  function getMergedContacts(statOverride = null) {
    if (!phoneState) loadPhoneState();
    const stat = statOverride || getLiveStatData();
    const map = new Map();

    const ensureEntry = id => {
      const key = safeText(id).trim();
      if (!key || key === TX_PLAYER || key.startsWith('$')) return null;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name: key,
          codename: '',
          workId: getActiveWorkId(stat),
          faction: '',
          identity: '',
          tier: '',
          affection: 0,
          affectionStage: '陌生',
          trust: 0,
          trustStage: '戒备观望',
          present: false,
          unavailable: false,
          currentForm: '',
          forms: [],
          multiForm: false,
          avatarBg: '#38bdf8',
          monogram: key.slice(0, 1),
          customAvatar: '',
          appearance: '',
          outfit: '',
          abilities: [],
          relationships: [],
          extensions: {},
          attitude: '',
          greeting: '',
          inMvu: false,
          source: 'registry',
        });
      }
      return map.get(key);
    };

    // Source 1: KS_REGISTRY characters
    const regChars = getRegCharactersMap();
    Object.entries(regChars).forEach(([cid, info]) => {
      const entry = ensureEntry(cid);
      if (!entry || !info) return;
      entry.name = safeText(info.displayName || info.name || info.显示名 || entry.name).trim();
      entry.codename = safeText(info.codename || info.代号 || '').trim();
      entry.workId = safeText(info.worldId || info.workId || entry.workId).trim();
      entry.faction = safeText(info.faction || '').trim();
      entry.identity = safeText(info.identity || info.summary || info.codename || '').trim();
      entry.tier = safeText(info.tier || '').trim();
      entry.affection = Number(info.initialAffection ?? 0) || 0;
      entry.affectionStage = affectionStageFor(entry.affection).name;
      entry.trust = Number(info.initialTrust ?? 0) || 0;
      entry.trustStage = trustStageFor(entry.trust).name;
      if (Array.isArray(info.forms)) {
        entry.forms = info.forms.map(f => (typeof f === 'string' ? f : safeText(f?.name))).filter(Boolean);
      }
      entry.multiForm = Boolean(info.multiForm || entry.forms.length > 1);
      entry.currentForm = safeText(info.defaultForm || entry.forms[0] || '').trim();
      entry.avatarBg = safeText(info.avatarBg || '#38bdf8').trim();
      entry.monogram = safeText(info.monogram || entry.name.slice(0, 1)).trim();
      entry.greeting = safeText(info.greeting || info.summary || '').trim();
      entry.source = 'registry';
    });

    // Source 2: Console parsed characters (Character Format v1 — supports both Console profile & raw parser shape)
    try {
      const parsedRaw = consoleBridge()?.getParsedCharacters?.();
      const parsedList = Array.isArray(parsedRaw)
        ? parsedRaw
        : (parsedRaw && typeof parsedRaw === 'object' ? Object.values(parsedRaw) : []);
      parsedList.forEach(p => {
        const cid = safeText(p?.id || p?.meta?.id).trim();
        if (!cid) return;
        const entry = ensureEntry(cid);
        if (!entry) return;
        const bi = p.basicInfo || {};
        entry.name = safeText(p.displayName || p.name || p.meta?.displayName || p.title?.replace(/^#\s*/, '') || entry.name).trim();
        entry.codename = safeText(p.codename || bi.代号 || entry.codename).trim();
        entry.workId = safeText(p.workId || p.worldId || p.meta?.workId || entry.workId).trim();
        entry.faction = safeText(p.faction || bi.阵营 || entry.faction).trim();
        entry.identity = safeText(p.identityTag || bi.身份定位 || entry.identity).trim();
        entry.tier = safeText(p.powerTier || bi.战力等级 || entry.tier).trim();
        const formsList = Array.isArray(p.forms) && p.forms.length ? p.forms : (Array.isArray(p.meta?.forms) ? p.meta.forms : []);
        if (formsList.length) {
          entry.forms = [...formsList];
          entry.multiForm = entry.forms.length > 1 || Boolean(p.multiForm || p.meta?.multiForm);
          if (!entry.currentForm) entry.currentForm = safeText(p.defaultForm || entry.forms[0]);
        }
        if (p.appearanceSummary?.外貌) entry.appearance = safeText(p.appearanceSummary.外貌).trim();
        const outfitParts = [p.appearanceSummary?.上装, p.appearanceSummary?.下装, p.appearanceSummary?.饰品, p.appearanceSummary?.其他].filter(Boolean);
        if (outfitParts.length) entry.outfit = outfitParts.join('；');
        if (p.abilitiesMap && typeof p.abilitiesMap === 'object') {
          entry.abilities = Object.keys(p.abilitiesMap);
        } else if (Array.isArray(p.sections?.能力)) {
          entry.abilities = p.sections.能力.slice(0, 8);
        }
        const rels = Array.isArray(p.relationships) ? p.relationships : p.sections?.relationships;
        if (Array.isArray(rels)) {
          entry.relationships = rels.map(r => (typeof r === 'string' ? r : `${r.target}${r.summary ? `：${r.summary}` : ''}`));
        }
        const exts = p.extensions || bi.extensions;
        if (exts && typeof exts === 'object') {
          entry.extensions = { ...entry.extensions, ...coerceStringRecord(exts) };
        }
        entry.monogram = entry.monogram || entry.name.slice(0, 1);
      });
    } catch {}

    // Source 3: Saved phoneState.contacts (e.g., gacha-deployed or user-added)
    Object.entries(phoneState.contacts || {}).forEach(([cid, c]) => {
      const entry = ensureEntry(cid);
      if (!entry || !c) return;
      if (c.name) entry.name = safeText(c.name).trim();
      if (c.codename) entry.codename = safeText(c.codename).trim();
      if (c.faction) entry.faction = safeText(c.faction).trim();
      if (c.customAvatar) entry.customAvatar = sanitizeImageUrl(c.customAvatar);
      if (c.greeting && !entry.greeting) entry.greeting = safeText(c.greeting).trim();
      entry.monogram = entry.name.slice(0, 1);
    });

    // Source 4: Live MVU 角色状态 (highest runtime authority)
    const mvuRoles = stat?.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
    Object.entries(mvuRoles).forEach(([cid, rec]) => {
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
      const entry = ensureEntry(cid);
      if (!entry) return;
      entry.inMvu = true;
      entry.source = 'mvu';
      if (rec.显示名) entry.name = safeText(rec.显示名).trim();
      if (rec.代号) entry.codename = safeText(rec.代号).trim();
      if (rec.阵营) entry.faction = safeText(rec.阵营).trim();
      if (rec.身份标签) entry.identity = safeText(rec.身份标签).trim();
      if (rec._战斗力 || rec.战力基准) entry.tier = safeText(rec._战斗力 || rec.战力基准).trim();
      if (Number.isFinite(Number(rec.好感度))) entry.affection = clamp(Number(rec.好感度), -100, 100);
      entry.affectionStage = safeText(rec._关系阶段 || affectionStageFor(entry.affection).name).trim();
      if (Number.isFinite(Number(rec.信任度))) entry.trust = clamp(Math.round(Number(rec.信任度)), 0, 100);
      entry.trustStage = safeText(rec._信任阶段 || trustStageFor(entry.trust).name).trim();
      entry.present = rec.当前在场 === true;
      entry.unavailable = /死亡|已死|已故|阵亡|消亡|失联|封印|沉睡/.test(safeText(rec.生死状态));
      if (rec.当前形态) entry.currentForm = safeText(rec.当前形态).trim();
      if (Array.isArray(rec.可用形态) && rec.可用形态.length) {
        entry.forms = [...rec.可用形态];
      }
      entry.multiForm = Boolean(rec.多形态支持 || entry.forms.length > 1);
      if (rec.外观与衣着?.外貌) entry.appearance = safeText(rec.外观与衣着.外貌).trim();
      if (rec.当前态度) entry.attitude = safeText(rec.当前态度).trim();
      if (rec.扩展特征 && typeof rec.扩展特征 === 'object') {
        entry.extensions = { ...entry.extensions, ...coerceStringRecord(rec.扩展特征) };
      }
      entry.monogram = entry.name.slice(0, 1);
    });

    return [...map.values()].sort((a, b) => {
      if (a.present !== b.present) return a.present ? -1 : 1;
      if (a.inMvu !== b.inMvu) return a.inMvu ? -1 : 1;
      return b.affection - a.affection;
    });
  }

  function findContact(roleId, stat = null) {
    const id = safeText(roleId).trim();
    if (!id) return null;
    return getMergedContacts(stat).find(c => c.id === id) || null;
  }

  // =========================================================================
  // 8. APP 7 ENGINE: D-01 WORLDBOOK DIGEST & 3-MODE LLM DRIVER
  // =========================================================================
  async function getActiveWorldbookDigest() {
    try {
      const cb = consoleBridge();
      const rawEntries = cb && typeof cb.getActiveWorldbookEntries === 'function'
        ? await Promise.resolve(cb.getActiveWorldbookEntries())
        : [];
      if (!Array.isArray(rawEntries) || !rawEntries.length) return '';
      const filtered = rawEntries.filter(e => {
        if (!e || typeof e !== 'object') return false;
        if (e.enabled === false) return false;
        const name = safeText(e.comment || e.name || '').trim();
        if (/^\[(?:mvu_update|mvu_extra|InitVar|系统)\]|公共函数|当前变量列表|变量更新规则|变量输出|变量修改日志/.test(name)) {
          return false;
        }
        return Boolean(safeText(e.content || '').trim());
      }).slice(0, 6);
      return filtered.map(e => {
        const title = safeText(e.comment || e.name || '世界书条目').trim();
        const body = safeText(e.content || '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 180);
        return `【${title}】${body}`;
      }).join('\n');
    } catch {
      return '';
    }
  }

  // Scoped fetch tool-call unwrap bridge (cleanly restored in destroy())
  let fetchBridgeToken = null;

  function installFetchToolUnwrapBridge() {
    if (typeof HOST.fetch !== 'function') return false;
    let state = HOST[FETCH_BRIDGE_KEY];
    if (!state || state.version !== 1 || !state.instances) {
      const origFetch = HOST.fetch;
      const instances = new Set();
      state = { version: 1, origFetch, instances, wrappedFetch: null };
      const wrappedFetch = function ksPhoneWrappedFetch(input, init) {
        let activeProc = null;
        for (const inst of state.instances) activeProc = inst.process;
        if (typeof activeProc !== 'function') return state.origFetch.call(HOST, input, init);
        return activeProc(state.origFetch, input, init);
      };
      state.wrappedFetch = wrappedFetch;
      HOST[FETCH_BRIDGE_KEY] = state;
      HOST.fetch = wrappedFetch;
    }
    const processFetch = async (origFetch, input, init) => {
      const url = typeof input === 'string' ? input : safeText(input?.url || input?.href || '');
      let nextInit = init;
      if (url.includes(GENERATE_BACKEND_PATH) && init && typeof init.body === 'string' && init.body.includes(PHONE_NO_TOOLS_MARKER)) {
        try {
          const parsed = JSON.parse(init.body);
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tools) && parsed.tools.length) {
            delete parsed.tools;
            delete parsed.tool_choice;
            nextInit = { ...init, body: JSON.stringify(parsed) };
          }
        } catch {}
      }
      return origFetch.call(HOST, input, nextInit);
    };
    fetchBridgeToken = { process: processFetch };
    state.instances.add(fetchBridgeToken);
    return true;
  }

  function uninstallFetchToolUnwrapBridge() {
    try {
      const state = HOST[FETCH_BRIDGE_KEY];
      if (!state || !state.instances || !fetchBridgeToken) return;
      state.instances.delete(fetchBridgeToken);
      fetchBridgeToken = null;
      if (state.instances.size === 0) {
        if (HOST.fetch === state.wrappedFetch) {
          HOST.fetch = state.origFetch;
        }
        delete HOST[FETCH_BRIDGE_KEY];
      }
    } catch {}
  }

  function generateOfflineReply({ contact, userText, kind = 'dm', groupName = '', postTitle = '' } = {}) {
    const speaker = safeText(contact?.name || '同伴').trim();
    const clean = safeText(userText || '').trim();
    if (kind === 'proactive') {
      const pool = [
        `刚才路过广场时想起你了，${getPlayerDisplayName()}，现在方便聊两句吗？`,
        `终端信号刚恢复满格！我这边整理好新情报了，有空回我一下。`,
        `刚刚路过奇趣集市看到个挺有意思的小玩意，等你忙完一起去看看？`,
      ];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (kind === 'forum_comment') {
      return `路过顶一贴！关于「${safeText(postTitle).slice(0, 18) || '这件事'}」，我觉得挺有意思，回头当面再细聊。`;
    }
    if (kind === 'moment_comment') {
      return `这条动态拍得不错呀，下次带上我一起！`;
    }
    if (clean.includes('[转账:')) {
      return `收到你的转账提示啦，我先看看明细，放心吧！`;
    }
    if (clean.includes('[表情:')) {
      return `哈哈，这个表情真传神。[表情:点赞]`;
    }
    if (kind === 'group') {
      return `收到！在「${groupName || '群聊'}」里看到你说的“${clean.slice(0, 26)}”了，我这边随时可以配合。`;
    }
    if (!clean) {
      return `在的，我是${speaker}，终端保持在线中。`;
    }
    return `收到啦～关于“${clean.slice(0, 32)}”，我记在终端备忘里了，接下来按你的节奏走就好。`;
  }

  async function callPhoneLlm({ systemPrompt = '', userPrompt = '', contact = null, kind = 'dm', groupName = '', postTitle = '', userText = '' } = {}) {
    const mode = phoneSettings.llmMode || 'host';
    if (mode === 'offline') {
      return { ok: true, mode: 'offline', text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }) };
    }

    const digest = phoneSettings.injectWorldbookDigest ? await getActiveWorldbookDigest() : '';
    const fullSystem = [
      PHONE_REQ_MARKER,
      PHONE_NO_TOOLS_MARKER,
      systemPrompt,
      digest ? `当前激活世界书摘要：\n${digest}` : '',
    ].filter(Boolean).join('\n\n');

    if (mode === 'custom') {
      const check = sanitizeApiEndpoint(phoneSettings.customEndpoint);
      const model = safeText(phoneSettings.customModel).trim();
      if (!check.ok || !model) {
        return {
          ok: true,
          mode: 'offline-fallback',
          text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
          note: check.error || '自定义 API 未配置模型名，已回退离线回复。',
        };
      }
      const endpoint = /\/chat\/completions$/i.test(check.url)
        ? check.url
        : (/\/v\d+(?:beta)?$/i.test(check.url) ? `${check.url}/chat/completions` : `${check.url}/v1/chat/completions`);
      const fetchFn = HOST.fetch || globalThis.fetch;
      if (typeof fetchFn === 'function') {
        try {
          const resp = await fetchFn(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(phoneSettings.customApiKey ? { Authorization: `Bearer ${phoneSettings.customApiKey}` } : {}),
            },
            body: JSON.stringify({
              model,
              temperature: phoneSettings.temperature,
              max_tokens: phoneSettings.maxTokens,
              stream: false,
              messages: [
                { role: 'system', content: fullSystem },
                { role: 'user', content: userPrompt },
              ],
            }),
          });
          if (resp && resp.ok) {
            const data = await resp.json();
            const txt = safeText(data?.choices?.[0]?.message?.content || data?.content?.[0]?.text || '').trim();
            if (txt) return { ok: true, mode: 'custom', text: txt };
          }
        } catch {}
      }
      return {
        ok: true,
        mode: 'offline-fallback',
        text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
        note: '自定义接口暂不可达，已自动回退离线回复。',
      };
    }

    // Mode 'host': Tavern Helper generateRaw / generate
    const th = helperHost();
    const genRaw = typeof generateRaw === 'function' ? generateRaw : th?.generateRaw;
    const genMain = typeof generate === 'function' ? generate : th?.generate;
    try {
      if (typeof genRaw === 'function') {
        const out = await genRaw({
          ordered_prompts: [
            { role: 'system', content: fullSystem },
            { role: 'user', content: userPrompt },
          ],
          should_stream: false,
        });
        if (typeof out === 'string' && out.trim()) return { ok: true, mode: 'host', text: out.trim() };
      }
      if (typeof genMain === 'function') {
        const out = await genMain({
          user_input: `${fullSystem}\n\n${userPrompt}`,
          should_stream: false,
        });
        if (typeof out === 'string' && out.trim()) return { ok: true, mode: 'host', text: out.trim() };
      }
    } catch {}

    // Graceful offline fallback when host LLM API is absent (e.g. local offline tests)
    return {
      ok: true,
      mode: 'offline-fallback',
      text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
    };
  }

  // =========================================================================
  // 9. APP 1 ENGINE: MESSAGES, GROUPS, STICKERS, ESCROW TRANSFER, MEMORY, SYNC
  // =========================================================================
  function ensureDmThread(roleId, stat = null) {
    if (!phoneState) loadPhoneState();
    const id = safeText(roleId).trim();
    if (!id) return null;
    if (!phoneState.chats[id]) {
      const contact = findContact(id, stat);
      const msgs = [];
      if (contact?.greeting) {
        msgs.push({
          id: uid('msg'),
          sender: id,
          senderName: contact.name,
          type: 'text',
          text: contact.greeting,
          time: getGameTimeLabel(stat),
        });
      }
      phoneState.chats[id] = {
        id,
        chatKey: `dm:${id}`,
        title: contact?.name || id,
        messages: msgs,
        draft: '',
        memorySummary: '',
        unread: 0,
        lastActive: Date.now(),
      };
      savePhoneState();
    }
    return phoneState.chats[id];
  }

  function createGroupChat(name, memberIds = []) {
    if (!phoneState) loadPhoneState();
    const cleanName = safeText(name).trim() || '奇趣小队群聊';
    const uniqMembers = [...new Set((Array.isArray(memberIds) ? memberIds : []).map(x => safeText(x).trim()).filter(x => x && x !== TX_PLAYER))];
    if (uniqMembers.length < 1) {
      return { ok: false, error: '请至少选择 1 位联系人加入群聊。' };
    }
    const groupId = uid('grp');
    const chatKey = `group:${groupId}`;
    const stat = getLiveStatData();
    phoneState.groups[groupId] = {
      id: groupId,
      chatKey,
      title: cleanName,
      memberIds: uniqMembers,
      messages: [
        {
          id: uid('sys'),
          sender: 'system',
          senderName: '系统',
          type: 'system',
          text: `群聊「${cleanName}」已建立（${uniqMembers.length} 位成员）。`,
          time: getGameTimeLabel(stat),
        },
      ],
      draft: '',
      memorySummary: '',
      unread: 0,
      lastActive: Date.now(),
    };
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, groupId, chatKey, group: deepClone(phoneState.groups[groupId]) };
  }

  function resolveThread(chatKeyOrRoleId, stat = null) {
    if (!phoneState) loadPhoneState();
    const raw = safeText(chatKeyOrRoleId).trim();
    if (!raw) return null;
    if (raw.startsWith('group:')) {
      const gid = raw.slice(6);
      const grp = phoneState.groups[gid];
      return grp ? { isGroup: true, id: gid, chatKey: raw, thread: grp } : null;
    }
    if (phoneState.groups[raw]) {
      return { isGroup: true, id: raw, chatKey: `group:${raw}`, thread: phoneState.groups[raw] };
    }
    const roleId = raw.startsWith('dm:') ? raw.slice(3) : raw;
    const dm = ensureDmThread(roleId, stat);
    return dm ? { isGroup: false, id: roleId, chatKey: `dm:${roleId}`, thread: dm } : null;
  }

  function setThreadDraft(chatKeyOrRoleId, draftText) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return false;
    resolved.thread.draft = safeText(draftText);
    savePhoneState();
    return true;
  }

  function setThreadMemory(chatKeyOrRoleId, summaryText) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    resolved.thread.memorySummary = safeText(summaryText).trim();
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, memorySummary: resolved.thread.memorySummary };
  }

  function markThreadRead(chatKeyOrRoleId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return;
    if (resolved.thread.unread > 0) {
      resolved.thread.unread = 0;
      savePhoneState();
      emitUnreadIfChanged();
    }
  }

  async function pushPhoneSyncToStory(summaryText, kindLabel = '奇趣终端') {
    if (!phoneState) loadPhoneState();
    const clean = safeText(summaryText).replace(/\s+/g, ' ').trim().slice(0, 220);
    if (!clean) return { ok: false, error: '同步内容为空' };
    const syncId = uid('sync');
    const item = { id: syncId, kindLabel, text: clean, createdAt: getGameTimeLabel(), synced: true };
    phoneState.pendingStorySync.push(item);
    phoneState.pendingStorySync = phoneState.pendingStorySync.slice(-24);
    savePhoneState();

    // Push into MVU 剧情状态.待处理事件 (Zod-valid Record<string, string | boolean>)
    const eventKey = `终端同步::${syncId}`;
    await commitPhoneStatChanges(stat => {
      if (!stat.剧情状态 || typeof stat.剧情状态 !== 'object') {
        stat.剧情状态 = { 长期目标: '', 当前事件: '', 当前节点: '', 待处理事件: {}, 已完成角色事件: {}, 剧情触发器: {} };
      }
      if (!stat.剧情状态.待处理事件 || typeof stat.剧情状态.待处理事件 !== 'object' || Array.isArray(stat.剧情状态.待处理事件)) {
        stat.剧情状态.待处理事件 = {};
      }
      stat.剧情状态.待处理事件[eventKey] = `[${kindLabel}] ${clean}`;
      return true;
    }, { source: 'phone-story-sync', refreshStatus: true });

    return { ok: true, id: syncId, eventKey, text: clean };
  }

  async function syncThreadToStory(chatKeyOrRoleId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到会话' };
    const msgs = (resolved.thread.messages || []).filter(m => m.type !== 'system').slice(-4);
    const body = msgs.map(m => `${m.senderName}: ${m.text}`).join(' / ');
    const mem = resolved.thread.memorySummary ? `（摘要：${resolved.thread.memorySummary}）` : '';
    const summary = `${resolved.isGroup ? `群聊「${resolved.thread.title}」` : `与「${resolved.thread.title}」私聊`} ${mem} ${body}`.trim();
    const res = await pushPhoneSyncToStory(summary, '消息同步');
    if (res.ok) showToast('已将本次终端对话同步至主线待处理事件');
    return res;
  }

  async function sendMessage(chatKeyOrRoleId, text, options = {}) {
    const stat = getLiveStatData();
    const resolved = resolveThread(chatKeyOrRoleId, stat);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const clean = safeText(text).trim();
    if (!clean) return { ok: false, error: '消息不能为空' };

    const playerName = getPlayerDisplayName(stat);
    const userMsg = {
      id: uid('msg'),
      sender: 'user',
      senderName: playerName,
      type: options.type || 'text',
      stickerId: options.stickerId || '',
      text: clean,
      time: getGameTimeLabel(stat),
    };
    resolved.thread.messages.push(userMsg);
    resolved.thread.draft = '';
    resolved.thread.lastActive = Date.now();
    savePhoneState();
    if (uiState.open) renderPhone();

    let replyMsg = null;
    if (options.triggerReply !== false) {
      const targetId = resolved.isGroup ? (resolved.thread.memberIds?.[0] || '') : resolved.id;
      const contact = findContact(targetId, stat) || { id: targetId, name: resolved.thread.title };
      const historySnippet = resolved.thread.messages.slice(-6).map(m => `${m.senderName}: ${m.text}`).join('\n');
      const llmRes = await callPhoneLlm({
        systemPrompt: `你是角色「${contact.name}」${contact.faction ? `（${contact.faction}）` : ''}。请以第一人称自然简短回复便携终端消息（1~2句）。${resolved.thread.memorySummary ? `会话记忆摘要：${resolved.thread.memorySummary}` : ''}`,
        userPrompt: `近期对话：\n${historySnippet}\n请直接输出回复正文：`,
        contact,
        kind: resolved.isGroup ? 'group' : 'dm',
        groupName: resolved.isGroup ? resolved.thread.title : '',
        userText: clean,
      });
      if (llmRes?.text) {
        replyMsg = {
          id: uid('msg'),
          sender: contact.id || 'npc',
          senderName: contact.name,
          type: 'text',
          text: llmRes.text,
          time: getGameTimeLabel(stat),
        };
        resolved.thread.messages.push(replyMsg);
        resolved.thread.lastActive = Date.now();
        const isViewing = uiState.open && uiState.activeApp === 'messages' && uiState.openChatKey === resolved.chatKey;
        if (!isViewing) {
          resolved.thread.unread = (Number(resolved.thread.unread) || 0) + 1;
        }
        savePhoneState();
        emitUnreadIfChanged();
        if (phoneSettings.autoSyncToStory && options.syncToStory === true) {
          await pushPhoneSyncToStory(`${playerName}向${contact.name}发消息“${clean.slice(0, 40)}”，对方回复“${llmRes.text.slice(0, 40)}”`, '终端对话');
        }
        if (uiState.open) renderPhone();
      }
    }
    return { ok: true, chatKey: resolved.chatKey, userMessage: userMsg, replyMessage: replyMsg };
  }

  async function sendSticker(chatKeyOrRoleId, stickerIdOrTag, options = {}) {
    const stk = BUILTIN_STICKERS.find(s => s.id === stickerIdOrTag || s.tag === stickerIdOrTag) || BUILTIN_STICKERS[0];
    return sendMessage(chatKeyOrRoleId, `[表情:${stk.tag}]`, { ...options, type: 'sticker', stickerId: stk.id });
  }

  async function triggerProactiveMessage(roleId = '') {
    if (!phoneState) loadPhoneState();
    const stat = getLiveStatData();
    const contacts = getMergedContacts(stat).filter(c => !c.unavailable);
    const chosen = (roleId && contacts.find(c => c.id === roleId)) || contacts[0];
    if (!chosen) return { ok: false, error: '暂无可发来消息的联系人' };
    const dm = ensureDmThread(chosen.id, stat);
    const llmRes = await callPhoneLlm({
      systemPrompt: `你是角色「${chosen.name}」，请主动给玩家发一条简短自然的便携终端消息（1~2句）。`,
      userPrompt: `当前地点：${safeText(stat?.世界?.地点?.显示名 || '星穹中转站')}，请主动打个招呼或分享一个小发现。`,
      contact: chosen,
      kind: 'proactive',
    });
    const msg = {
      id: uid('in'),
      sender: chosen.id,
      senderName: chosen.name,
      type: 'text',
      text: llmRes.text || generateOfflineReply({ contact: chosen, kind: 'proactive' }),
      time: getGameTimeLabel(stat),
    };
    dm.messages.push(msg);
    dm.lastActive = Date.now();
    const isViewing = uiState.open && uiState.activeApp === 'messages' && uiState.openChatKey === dm.chatKey;
    if (!isViewing) {
      dm.unread = (Number(dm.unread) || 0) + 1;
    }
    savePhoneState();
    emitUnreadIfChanged();
    showToast(`📩 ${chosen.name} 发来了一条新消息`);
    if (uiState.open) renderPhone();
    return { ok: true, chatKey: dm.chatKey, message: msg, unreadCount: getUnreadCount() };
  }

  // Transfer + Escrow + Accept + Refund (writes MVU 持有._终端托管 & 持有._收支账本)
  async function sendTransfer({ chatKey = '', toId = '', currencyId = 'primary', amount = 0, note = '' } = {}) {
    if (!phoneState) loadPhoneState();
    const stat = getLiveStatData();
    const amt = Math.trunc(Number(amount));
    if (!Number.isSafeInteger(amt) || amt <= 0 || amt > TX_MAX_AMOUNT) {
      return { ok: false, error: '转账金额必须为大于 0 的整数' };
    }
    const targetKey = chatKey || (toId ? `dm:${toId}` : '');
    const resolved = resolveThread(targetKey, stat);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const recipientId = resolved.isGroup ? safeText(toId || resolved.thread.memberIds?.[0] || '').trim() : resolved.id;
    if (!recipientId || recipientId === TX_PLAYER) {
      return { ok: false, error: '请选择有效的收款角色' };
    }
    const contact = findContact(recipientId, stat);
    const toName = safeText(contact?.name || recipientId).trim();
    const cur = resolveCurrency(currencyId, stat);
    const cleanNote = safeText(note).replace(/[\[\]\r\n｜|]+/g, ' ').trim().slice(0, 60);
    const txId = uid('tx');
    const messageId = uid('msg_tx');
    const nowTime = getGameTimeLabel(stat);
    const storedCurId = cur.isPrimary ? cur.name : cur.id;

    let failReason = '';
    const commitRes = await commitPhoneStatChanges(s => {
      ensureHoldingShape(s);
      const curBal = getWalletBalance(TX_PLAYER, cur.id, s);
      if (curBal < amt) {
        failReason = `${cur.name}余额不足（当前 ${curBal}）`;
        return false;
      }
      if (cur.isPrimary) {
        s.持有.金钱 = curBal - amt;
      } else {
        s.持有.多币种[cur.id] = curBal - amt;
      }
      if (!s.持有._终端托管 || typeof s.持有._终端托管 !== 'object') s.持有._终端托管 = {};
      s.持有._终端托管[txId] = {
        chatKey: resolved.chatKey,
        messageId,
        toId: recipientId,
        toName,
        currencyId: storedCurId,
        amount: amt,
        note: cleanNote,
        createdAt: nowTime,
      };
      appendLedger(s.持有, `向 ${toName} 转出托管 -${amt} ${cur.name}${cleanNote ? `（${cleanNote}）` : ''}`, s);
      return true;
    }, { source: 'phone-transfer-send', refreshStatus: true });

    if (!commitRes.ok) {
      return { ok: false, error: failReason || commitRes.error || '托管扣款失败' };
    }

    const txRecord = {
      id: txId,
      chatKey: resolved.chatKey,
      messageId,
      fromId: TX_PLAYER,
      fromName: getPlayerDisplayName(stat),
      toId: recipientId,
      toName,
      currencyId: storedCurId,
      currencyKey: cur.id,
      currencyName: cur.name,
      amount: amt,
      note: cleanNote,
      status: 'pending',
      createdAt: nowTime,
      settledAt: '',
    };
    phoneState.transfers[txId] = txRecord;
    const msg = {
      id: messageId,
      sender: 'user',
      senderName: txRecord.fromName,
      type: 'transfer',
      txId,
      text: `[转账: ${amt} ${cur.name}${cleanNote ? `｜${cleanNote}` : ''}｜待收款]`,
      transfer: { ...txRecord },
      time: nowTime,
    };
    resolved.thread.messages.push(msg);
    resolved.thread.lastActive = Date.now();
    savePhoneState();
    if (uiState.open) renderPhone();

    return {
      ok: true,
      txId,
      transfer: { ...txRecord },
      message: msg,
      balance: getWalletBalance(TX_PLAYER, cur.id),
    };
  }

  async function settleTransfer(chatKeyOrRoleId, txId, action = 'accept') {
    if (!phoneState) loadPhoneState();
    if (!['accept', 'refund'].includes(action)) return { ok: false, error: '无效的结算操作' };
    const tx = phoneState.transfers[txId];
    if (!tx) return { ok: false, error: '未找到该笔转账记录' };
    if (tx.status !== 'pending') return { ok: false, error: '该笔转账已完成结算', alreadySettled: true };

    const stat = getLiveStatData();
    const cur = resolveCurrency(tx.currencyKey || tx.currencyId, stat);
    const nowTime = getGameTimeLabel(stat);
    let failReason = '';

    const commitRes = await commitPhoneStatChanges(s => {
      ensureHoldingShape(s);
      const holds = s.持有._终端托管;
      if (!holds || !holds[txId]) {
        failReason = '未找到匹配的终端托管记录，已拦截重复结算';
        return false;
      }
      if (action === 'refund') {
        const curBal = getWalletBalance(TX_PLAYER, cur.id, s);
        if (cur.isPrimary) s.持有.金钱 = curBal + tx.amount;
        else s.持有.多币种[cur.id] = curBal + tx.amount;
        appendLedger(s.持有, `托管退回 +${tx.amount} ${cur.name}（原收款方：${tx.toName}）`, s);
      } else {
        if (!s.角色状态 || typeof s.角色状态 !== 'object') s.角色状态 = {};
        if (!s.角色状态[tx.toId] || typeof s.角色状态[tx.toId] !== 'object') {
          const contact = findContact(tx.toId, s) || { id: tx.toId, name: tx.toName };
          s.角色状态[tx.toId] = buildZodCharacterRecord(contact, { sourceLabel: '终端转账建立档案', present: false }, s);
        }
        const targetRole = s.角色状态[tx.toId];
        if (cur.isPrimary) {
          targetRole.金钱 = Math.max(0, Math.round(Number(targetRole.金钱) || 0)) + tx.amount;
        } else {
          if (!targetRole.多币种 || typeof targetRole.多币种 !== 'object') targetRole.多币种 = {};
          targetRole.多币种[cur.id] = Math.max(0, Math.round(Number(targetRole.多币种[cur.id]) || 0)) + tx.amount;
        }
        appendLedger(s.持有, `${tx.toName} 已收下托管款 ${tx.amount} ${cur.name}`, s);
      }
      delete holds[txId];
      if (Object.keys(holds).length === 0) delete s.持有._终端托管;
      return true;
    }, { source: `phone-transfer-${action}`, refreshStatus: true });

    if (!commitRes.ok) {
      return { ok: false, error: failReason || commitRes.error || '转账结算失败' };
    }

    tx.status = action === 'refund' ? 'refunded' : 'accepted';
    tx.settledAt = nowTime;
    const statusLabel = action === 'refund' ? '已退还' : '已收款';
    const resolved = resolveThread(chatKeyOrRoleId || tx.chatKey);
    if (resolved) {
      const m = resolved.thread.messages.find(item => item.txId === txId || item.id === tx.messageId);
      if (m) {
        m.transfer = { ...tx };
        m.text = `[转账: ${tx.amount} ${cur.name}${tx.note ? `｜${tx.note}` : ''}｜${statusLabel}]`;
      }
      resolved.thread.messages.push({
        id: uid('txsys'),
        sender: 'system',
        senderName: '系统',
        type: 'system',
        text: action === 'refund'
          ? `已退还向 ${tx.toName} 发起的 ${tx.amount} ${cur.name} 转账（资金已原路退回）。`
          : `${tx.toName} 已收下 ${tx.amount} ${cur.name} 转账。`,
        time: nowTime,
      });
    }
    savePhoneState();
    showToast(action === 'refund' ? `已退还 ${tx.amount} ${cur.name}` : `${tx.toName} 已确认收款`);
    if (uiState.open) renderPhone();
    return { ok: true, txId, status: tx.status, transfer: { ...tx }, balance: getWalletBalance(TX_PLAYER, cur.id) };
  }

  const acceptTransfer = (chatKey, txId) => settleTransfer(chatKey, txId, 'accept');
  const refundTransfer = (chatKey, txId) => settleTransfer(chatKey, txId, 'refund');

  // =========================================================================
  // 10. APP 3 ENGINE: FORUM & MOMENTS (+ <ks_forum_seed> STORY PARSER)
  // =========================================================================
  function getRegistryForumData(workId = null, crossWorld = false) {
    const reg = getRegistry();
    const worlds = getRegWorldsMap();
    const targetWorlds = crossWorld
      ? Object.values(worlds)
      : [worlds[workId || getActiveWorkId()] || Object.values(worlds)[0]].filter(Boolean);

    const boards = [];
    const starterPosts = [];

    const ingestBoards = (list, wId) => {
      if (!Array.isArray(list)) return;
      list.forEach((b, idx) => {
        if (typeof b === 'string') {
          boards.push({ id: `${wId}_b_${idx}`, workId: wId, name: b, desc: '' });
        } else if (b && typeof b === 'object') {
          const bid = safeText(b.id || `${wId}_b_${idx}`).trim();
          boards.push({ id: bid, workId: safeText(b.workId || wId), name: safeText(b.name || b.title || bid), desc: safeText(b.desc || '') });
          if (Array.isArray(b.starterPosts)) {
            b.starterPosts.forEach((p, pIdx) => {
              const normComments = Array.isArray(p.comments)
                ? p.comments.map(c => ({
                  id: safeText(c.id || uid('cmt')),
                  author: safeText(c.authorName || c.author || '旅人'),
                  text: safeText(c.content || c.text || ''),
                  time: safeText(c.createdAt || c.time || '0001-01-01 08:00'),
                }))
                : [];
              starterPosts.push({
                id: safeText(p.id || `${bid}_p_${pIdx}`),
                workId: safeText(p.worldId || p.workId || wId),
                boardId: safeText(p.boardId || bid),
                boardName: safeText(p.boardName || b.name || b.title || bid),
                author: safeText(p.authorName || p.author || '匿名称呼'),
                authorId: safeText(p.authorId || ''),
                title: safeText(p.title || '无标题动态'),
                body: safeText(p.content || p.body || ''),
                likes: Math.max(0, Math.trunc(Number(p.likes) || 0)),
                liked: false,
                comments: normComments,
                createdAt: safeText(p.createdAt || '0001-01-01 08:00'),
              });
            });
          }
        }
      });
    };

    targetWorlds.forEach(w => {
      if (Array.isArray(w?.forumBoards)) {
        ingestBoards(w.forumBoards, w.id);
      } else if (w?.forumBoards && typeof w.forumBoards === 'object') {
        ingestBoards(w.forumBoards.boards || [], w.id);
        if (Array.isArray(w.forumBoards.starterPosts)) {
          w.forumBoards.starterPosts.forEach((p, idx) => {
            starterPosts.push({
              id: safeText(p.id || `${w.id}_sp_${idx}`),
              workId: w.id,
              boardId: safeText(p.boardId || p.board || boards[0]?.id || 'general'),
              boardName: safeText(p.boardName || p.board || boards[0]?.name || '广场闲聊'),
              author: safeText(p.author || '旅人'),
              authorId: safeText(p.authorId || ''),
              title: safeText(p.title || '广场消息'),
              body: safeText(p.body || p.content || ''),
              likes: Math.max(0, Math.trunc(Number(p.likes) || 0)),
              liked: false,
              comments: [],
              createdAt: safeText(p.createdAt || '0001-01-01 08:00'),
            });
          });
        }
      }
    });

    // Also inspect top-level KS_REGISTRY.forumBoards if worlds lacked them
    const topBoards = reg.forumBoards || reg.KS_FORUM_BOARDS;
    if (!boards.length && topBoards) {
      if (Array.isArray(topBoards)) {
        ingestBoards(topBoards, getActiveWorkId());
      } else if (typeof topBoards === 'object') {
        Object.entries(topBoards).forEach(([wId, val]) => {
          if (!crossWorld && wId !== (workId || getActiveWorkId())) return;
          if (Array.isArray(val)) ingestBoards(val, wId);
          else if (val?.boards) ingestBoards(val.boards, wId);
        });
      }
    }

    if (!boards.length) {
      boards.push({ id: 'general', workId: getActiveWorkId(), name: '广场闲聊', desc: '综合讨论' });
    }
    return { boards, starterPosts };
  }

  function seedWorldForumData(workId = null) {
    if (!phoneState) return;
    const wId = workId || getActiveWorkId();
    if (phoneState.forum.seededWorldIds.includes(wId)) return;
    const { starterPosts } = getRegistryForumData(wId, false);
    const existingIds = new Set(phoneState.forum.posts.map(p => p.id));
    starterPosts.forEach(p => {
      if (!existingIds.has(p.id)) phoneState.forum.posts.push(p);
    });
    if (!phoneState.forum.moments.length) {
      const contacts = getMergedContacts();
      const first = contacts[0];
      phoneState.forum.moments.push({
        id: `mom_init_${wId}`,
        workId: wId,
        author: first?.name || '星穹调度台',
        authorId: first?.id || '',
        body: '便携终端朋友圈频道已联通！今天在迎宾广场的视野格外清澈。',
        location: safeText(getLiveStatData()?.世界?.地点?.显示名 || '星穹中转站'),
        likes: 5,
        liked: false,
        comments: [],
        createdAt: getGameTimeLabel(),
      });
    }
    phoneState.forum.seededWorldIds.push(wId);
  }

  function createForumPost({ boardId = '', title = '', body = '', author = '' } = {}) {
    if (!phoneState) loadPhoneState();
    const cleanTitle = safeText(title).trim();
    const cleanBody = safeText(body).trim();
    if (!cleanTitle && !cleanBody) return { ok: false, error: '请填写标题或正文内容' };
    const stat = getLiveStatData();
    const wId = getActiveWorkId(stat);
    const { boards } = getRegistryForumData(wId, true);
    const board = boards.find(b => b.id === boardId || b.name === boardId) || boards[0];
    const post = {
      id: uid('post'),
      workId: wId,
      boardId: board?.id || 'general',
      boardName: board?.name || '广场闲聊',
      author: safeText(author || getPlayerDisplayName(stat)).trim(),
      authorId: TX_PLAYER,
      title: cleanTitle || cleanBody.slice(0, 24),
      body: cleanBody || cleanTitle,
      likes: 0,
      liked: false,
      comments: [],
      createdAt: getGameTimeLabel(stat),
    };
    phoneState.forum.posts.unshift(post);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, post };
  }

  function createMoment({ body = '', location = '', author = '' } = {}) {
    if (!phoneState) loadPhoneState();
    const cleanBody = safeText(body).trim();
    if (!cleanBody) return { ok: false, error: '动态正文不能为空' };
    const stat = getLiveStatData();
    const moment = {
      id: uid('mom'),
      workId: getActiveWorkId(stat),
      author: safeText(author || getPlayerDisplayName(stat)).trim(),
      authorId: TX_PLAYER,
      body: cleanBody,
      location: safeText(location || stat?.世界?.地点?.显示名 || '').trim(),
      likes: 0,
      liked: false,
      comments: [],
      createdAt: getGameTimeLabel(stat),
    };
    phoneState.forum.moments.unshift(moment);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, moment };
  }

  function likeForumItem(kind, id) {
    if (!phoneState) loadPhoneState();
    const list = kind === 'moment' ? phoneState.forum.moments : phoneState.forum.posts;
    const item = list.find(x => x.id === id);
    if (!item) return { ok: false, error: '未找到目标内容' };
    item.liked = !item.liked;
    item.likes = Math.max(0, (Number(item.likes) || 0) + (item.liked ? 1 : -1));
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, likes: item.likes, liked: item.liked };
  }

  function commentForumItem(kind, id, text, author = '') {
    if (!phoneState) loadPhoneState();
    const clean = safeText(text).trim();
    if (!clean) return { ok: false, error: '评论不能为空' };
    const list = kind === 'moment' ? phoneState.forum.moments : phoneState.forum.posts;
    const item = list.find(x => x.id === id);
    if (!item) return { ok: false, error: '未找到目标内容' };
    if (!Array.isArray(item.comments)) item.comments = [];
    const comment = {
      id: uid('cmt'),
      author: safeText(author || getPlayerDisplayName()).trim(),
      text: clean,
      time: getGameTimeLabel(),
    };
    item.comments.push(comment);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, comment };
  }

  // =========================================================================
  // 11. APP 4 ENGINE: BOUNTY BOARD (+ <ks_bounty_done> DETECTOR & MVU REWARD)
  // =========================================================================
  function normalizeBountyReward(rawReward, stat = null, rawBounty = null) {
    const out = { money: 0, currencies: {}, label: '' };
    const primary = getWorldCurrencies(stat).primary;
    if (rawBounty && (rawBounty.rewardMoney !== undefined || rawBounty.rewardCurrencies !== undefined)) {
      out.money = Math.max(0, Math.round(Number(rawBounty.rewardMoney) || 0));
      const rc = rawBounty.rewardCurrencies || {};
      if (rc && typeof rc === 'object') {
        Object.entries(rc).forEach(([k, v]) => {
          const n = Math.max(0, Math.trunc(Number(v) || 0));
          if (n > 0) out.currencies[k] = n;
        });
      }
      if (typeof rawReward === 'string' && rawReward.trim()) out.label = rawReward.trim();
    } else if (typeof rawReward === 'number' && Number.isFinite(rawReward)) {
      out.money = Math.max(0, Math.round(rawReward));
    } else if (typeof rawReward === 'string') {
      const m = rawReward.match(/(\d+)/);
      if (m) out.money = Math.max(0, Math.round(Number(m[1])));
      out.label = rawReward.trim();
    } else if (rawReward && typeof rawReward === 'object') {
      out.money = Math.max(0, Math.round(Number(rawReward.money ?? rawReward.primary ?? 0) || 0));
      const curMap = rawReward.currencies || rawReward.special || rawReward.多币种 || {};
      if (curMap && typeof curMap === 'object') {
        Object.entries(curMap).forEach(([k, v]) => {
          const n = Math.max(0, Math.trunc(Number(v) || 0));
          if (n > 0) out.currencies[k] = n;
        });
      }
    }
    if (!out.label) {
      const parts = [];
      if (out.money > 0) parts.push(`${out.money} ${primary.name}`);
      Object.entries(out.currencies).forEach(([cid, n]) => {
        parts.push(`${n} ${resolveCurrency(cid, stat).name}`);
      });
      out.label = parts.join(' + ') || '荣誉奖励';
    }
    return out;
  }

  function getRegistryBounties(workId = null) {
    const reg = getRegistry();
    const wId = workId || getActiveWorkId();
    const world = getRegWorldsMap()[wId];
    let list = Array.isArray(world?.bountyPools) ? world.bountyPools : null;
    if (!list) {
      const top = reg.bountyPools || reg.KS_BOUNTY_POOLS;
      if (Array.isArray(top)) list = top.filter(b => !b.workId || b.workId === wId);
      else if (top && typeof top === 'object' && Array.isArray(top[wId])) list = top[wId];
    }
    if (!list || !list.length) list = FALLBACK_REGISTRY.worlds['demo-hub'].bountyPools;
    return list;
  }

  function seedWorldBounties(workId = null) {
    if (!phoneState) return;
    const stat = getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    const list = getRegistryBounties(wId);
    list.forEach((raw, idx) => {
      const id = safeText(raw.id || `${wId.toUpperCase()}-BNT-${String(idx + 1).padStart(3, '0')}`).trim();
      if (!phoneState.bounties.items[id]) {
        phoneState.bounties.items[id] = {
          id,
          workId: safeText(raw.worldId || raw.workId || wId),
          title: safeText(raw.title || id),
          difficulty: safeText(raw.difficulty || '普通'),
          description: safeText(raw.description || raw.desc || ''),
          reward: normalizeBountyReward(raw.reward, stat, raw),
          status: 'available', // 'available' | 'active' | 'completed' | 'claimed'
          acceptedAt: '',
          completedAt: '',
          claimedAt: '',
        };
      }
    });
    if (!phoneState.bounties.seededWorldIds.includes(wId)) {
      phoneState.bounties.seededWorldIds.push(wId);
    }
  }

  function getBounties(workId = null) {
    if (!phoneState) loadPhoneState();
    const wId = workId || getActiveWorkId();
    seedWorldBounties(wId);
    return Object.values(phoneState.bounties.items).filter(b => b && (!workId || b.workId === wId));
  }

  function acceptBounty(bountyId) {
    if (!phoneState) loadPhoneState();
    seedWorldBounties();
    const item = phoneState.bounties.items[bountyId];
    if (!item) return { ok: false, error: '未找到该委托' };
    if (item.status !== 'available') return { ok: false, error: '该委托已接取或已完成' };
    item.status = 'active';
    item.acceptedAt = getGameTimeLabel();
    savePhoneState();
    showToast(`📋 已接取委托「${item.title}」`);
    if (uiState.open) renderPhone();
    return { ok: true, bounty: deepClone(item) };
  }

  async function claimBountyReward(bountyId) {
    if (!phoneState) loadPhoneState();
    seedWorldBounties();
    const item = phoneState.bounties.items[bountyId];
    if (!item) return { ok: false, error: '未找到该委托' };
    if (item.status === 'claimed') return { ok: false, error: '该委托奖励已领取，不可重复领取', alreadyClaimed: true };
    if (item.status === 'available') return { ok: false, error: '请先接取该委托再领取奖励' };

    const stat = getLiveStatData();
    const reward = normalizeBountyReward(item.reward, stat);
    const primary = getWorldCurrencies(stat).primary;

    const commitRes = await commitPhoneStatChanges(s => {
      ensureHoldingShape(s);
      if (reward.money > 0) {
        s.持有.金钱 = getWalletBalance(TX_PLAYER, 'primary', s) + reward.money;
      }
      Object.entries(reward.currencies || {}).forEach(([cid, delta]) => {
        const n = Math.max(0, Math.trunc(Number(delta) || 0));
        if (n <= 0) return;
        const cur = resolveCurrency(cid, s);
        if (cur.isPrimary) {
          s.持有.金钱 = getWalletBalance(TX_PLAYER, 'primary', s) + n;
        } else {
          s.持有.多币种[cur.id] = getWalletBalance(TX_PLAYER, cur.id, s) + n;
        }
      });
      appendLedger(s.持有, `委托达成「${item.title}」奖励入账：${reward.label}`, s);
      return true;
    }, { source: 'phone-bounty-claim', refreshStatus: true });

    if (!commitRes.ok) return { ok: false, error: commitRes.error || '委托奖励入账失败' };

    item.status = 'claimed';
    item.completedAt = item.completedAt || getGameTimeLabel(stat);
    item.claimedAt = getGameTimeLabel(stat);
    savePhoneState();
    showToast(`🎉 已领取委托奖励：${reward.label}`);
    if (uiState.open) renderPhone();
    return {
      ok: true,
      bounty: deepClone(item),
      reward,
      balance: getWalletBalance(TX_PLAYER, primary.id),
    };
  }

  // =========================================================================
  // 12. APP 5 ENGINE: GACHA / 奇趣盲盒 + VISUAL PROBABILITY TUNING + ZOD DEPLOY
  // =========================================================================
  function getRegistryGachaPools(workId = null) {
    const reg = getRegistry();
    const wId = workId || getActiveWorkId();
    const world = getRegWorldsMap()[wId];
    const pools = [];
    const pushPool = raw => {
      if (!raw || typeof raw !== 'object') return;
      const pid = safeText(raw.id || 'demo_surprise_box').trim();
      if (pools.some(p => p.id === pid)) return;
      pools.push({
        id: pid,
        name: safeText(raw.name || raw.title || '奇趣盲盒'),
        workId: safeText(raw.worldId || raw.workId || wId),
        currency: safeText(raw.currencyId || raw.currency || 'wish_ticket').trim(),
        cost: Math.max(1, Math.trunc(Number(raw.cost ?? 1) || 1)),
        tenCost: Math.max(1, Math.trunc(Number(raw.tenPullCost ?? raw.tenCost ?? ((raw.cost || 1) * 10)) || 10)),
        pityHard: Math.max(10, Math.trunc(Number(raw.pityHard ?? 20) || 20)),
        defaultWeights: normalizeGachaRates(raw.defaultRates || raw.defaultWeights || raw.weights || { SSR: 5, SR: 20, R: 75 }),
        items: Array.isArray(raw.items) ? raw.items : [],
      });
    };
    if (Array.isArray(world?.gachaPools)) world.gachaPools.forEach(pushPool);
    const top = reg.gachaPools || reg.KS_GACHA_POOLS;
    if (Array.isArray(top)) {
      top.forEach(pushPool);
    } else if (top && typeof top === 'object') {
      Object.values(top).forEach(val => {
        if (Array.isArray(val)) val.forEach(pushPool);
        else if (val && typeof val === 'object') pushPool(val);
      });
    }
    if (!pools.length) FALLBACK_REGISTRY.worlds['demo-hub'].gachaPools.forEach(pushPool);
    return pools;
  }

  function getActiveGachaPool(poolId = '') {
    const pools = getRegistryGachaPools();
    if (poolId) {
      const found = pools.find(p => p.id === poolId);
      if (found) return found;
    }
    return pools[0];
  }

  function getGachaRates(poolId = '') {
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    const pid = pool.id;
    const saved = phoneState.gachaRates?.[pid] || phoneState.gachaRates?._default || null;
    return normalizeGachaRates(saved || pool.defaultWeights, pool.defaultWeights);
  }

  function saveGachaRates(rates, poolId = '') {
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    const pid = pool.id;
    const normalized = normalizeGachaRates(rates, pool.defaultWeights);
    if (!phoneState.gachaRates || typeof phoneState.gachaRates !== 'object') phoneState.gachaRates = {};
    phoneState.gachaRates[pid] = { SSR: normalized.SSR, SR: normalized.SR, R: normalized.R };
    if (!poolId) phoneState.gachaRates._default = { SSR: normalized.SSR, SR: normalized.SR, R: normalized.R };
    persistGachaRatesToLocal(phoneState.gachaRates);
    savePhoneState();
    showToast(`🎲 已保存概率（SSR ${normalized.pct.SSR}% / SR ${normalized.pct.SR}% / R ${normalized.pct.R}%）`);
    if (uiState.open) renderPhone();
    return { ok: true, poolId: pid, rates: normalized };
  }

  function resetGachaRates(poolId = '') {
    const pool = getActiveGachaPool(poolId);
    return saveGachaRates(pool.defaultWeights, pool.id);
  }

  function rollSingleFromPool(pool, rates, forceMinRarity = '') {
    const g = phoneState.gacha;
    g.pity = (Number(g.pity) || 0) + 1;
    g.srPity = (Number(g.srPity) || 0) + 1;
    g.totalPulls = (Number(g.totalPulls) || 0) + 1;

    const hardPity = Math.max(10, Number(pool.pityHard) || 20);
    let rarity = 'R';
    if (g.pity >= hardPity || forceMinRarity === 'SSR') {
      rarity = 'SSR';
    } else if (g.srPity >= 10 || forceMinRarity === 'SR') {
      const totalHigh = rates.SSR + rates.SR;
      const rollH = Math.random() * (totalHigh > 0 ? totalHigh : 100);
      rarity = rollH < rates.SSR ? 'SSR' : 'SR';
    } else {
      const total = rates.SSR + rates.SR + rates.R;
      const roll = Math.random() * (total > 0 ? total : 100);
      if (roll < rates.SSR) rarity = 'SSR';
      else if (roll < rates.SSR + rates.SR) rarity = 'SR';
      else rarity = 'R';
    }

    if (rarity === 'SSR') {
      g.pity = 0;
      g.srPity = 0;
    } else if (rarity === 'SR') {
      g.srPity = 0;
    }

    const items = Array.isArray(pool.items) ? pool.items : [];
    const byRarity = r => items.filter(it => safeText(it.rarity).toUpperCase().startsWith(r));
    let bucket = byRarity(rarity);
    if (!bucket.length) bucket = byRarity('SR');
    if (!bucket.length) bucket = byRarity('SSR');
    if (!bucket.length) bucket = items;
    const picked = bucket[Math.floor(Math.random() * bucket.length)] || {
      id: `ks_prize_${rarity}`,
      name: `奇趣${rarity}奖励`,
      rarity,
      kind: 'item',
      desc: '来自奇趣盲盒的纪念物。',
    };

    const rawKind = safeText(picked.kind || picked.type || 'item').toLowerCase();
    const isChar = rawKind === 'character'
      || Boolean(picked.charId)
      || /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/.test(safeText(picked.id));

    return {
      pullId: uid('pull'),
      poolId: pool.id,
      id: safeText(picked.id || uid('item')),
      charId: isChar ? safeText(picked.charId || picked.id) : '',
      name: safeText(picked.name || picked.displayName || picked.id),
      displayName: safeText(picked.displayName || picked.name || picked.id),
      rarity,
      kind: isChar ? 'character' : (rawKind === 'currency' ? 'currency' : 'item'),
      slot: safeText(picked.slot || (rawKind === 'equipment' ? '装备' : (rawKind === 'material' ? '素材' : '背包'))),
      desc: safeText(picked.desc || picked.description || ''),
      quality: safeText(picked.quality || (rarity === 'SSR' ? '传说' : rarity === 'SR' ? '精良' : '普通')),
      type: safeText(picked.itemType || (rawKind === 'equipment' ? '装备' : (rawKind === 'material' ? '素材' : '道具'))),
      quantity: Math.max(1, Math.trunc(Number(picked.quantity) || 1)),
      effects: picked.effects && typeof picked.effects === 'object' ? coerceStringRecord(picked.effects) : {},
      value: Math.max(0, Math.round(Number(picked.value) || 0)),
      currencyId: safeText(picked.currencyId || ''),
      amount: Math.max(0, Math.round(Number(picked.amount) || 0)),
      deployed: false,
      time: getGameTimeLabel(),
    };
  }

  async function performGachaPull(count = 1, options = {}) {
    if (!phoneState) loadPhoneState();
    const n = count === 10 ? 10 : Math.max(1, Math.min(10, Math.trunc(Number(count) || 1)));
    const pool = getActiveGachaPool(options.poolId || '');
    const stat = getLiveStatData();
    const cur = resolveCurrency(pool.currency, stat);
    const cost = options.free ? 0 : (n === 10 ? pool.tenCost : pool.cost * n);
    const rates = getGachaRates(pool.id);

    let failReason = '';
    if (cost > 0) {
      const deductRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const bal = getWalletBalance(TX_PLAYER, cur.id, s);
        if (bal < cost) {
          failReason = `${cur.name}不足（需要 ${cost}，当前 ${bal}）`;
          return false;
        }
        if (cur.isPrimary) s.持有.金钱 = bal - cost;
        else s.持有.多币种[cur.id] = bal - cost;
        appendLedger(s.持有, `奇趣盲盒「${pool.name}」${n}连抽 -${cost} ${cur.name}`, s);
        return true;
      }, { source: 'phone-gacha-pull', refreshStatus: true });
      if (!deductRes.ok) {
        return { ok: false, error: failReason || deductRes.error || '盲盒券扣除失败' };
      }
    }

    const pulls = [];
    for (let i = 0; i < n; i += 1) {
      const forceMin = (n === 10 && i === 9 && !pulls.some(p => p.rarity === 'SSR' || p.rarity === 'SR')) ? 'SR' : '';
      pulls.push(rollSingleFromPool(pool, rates, forceMin));
    }

    // Credit non-character items/currencies into MVU backpack/wallet
    const nonCharPulls = pulls.filter(p => p.kind !== 'character');
    if (nonCharPulls.length) {
      await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        if (!s.持有.背包 || typeof s.持有.背包 !== 'object') s.持有.背包 = {};
        nonCharPulls.forEach(p => {
          if (p.kind === 'currency' && p.amount > 0) {
            const rewardCur = resolveCurrency(p.currencyId || 'primary', s);
            if (rewardCur.isPrimary) s.持有.金钱 = getWalletBalance(TX_PLAYER, 'primary', s) + p.amount;
            else s.持有.多币种[rewardCur.id] = getWalletBalance(TX_PLAYER, rewardCur.id, s) + p.amount;
            appendLedger(s.持有, `盲盒礼券兑换 +${p.amount} ${rewardCur.name}`, s);
          } else {
            const targetBucketName = ['装备', '素材', '背包'].includes(p.slot) ? p.slot : '背包';
            if (!s.持有[targetBucketName] || typeof s.持有[targetBucketName] !== 'object') s.持有[targetBucketName] = {};
            const bucket = s.持有[targetBucketName];
            const bagKey = p.name;
            const prev = bucket[bagKey];
            const addQty = Math.max(1, Math.trunc(Number(p.quantity) || 1));
            if (prev && typeof prev === 'object') {
              prev.数量 = Math.max(1, Math.trunc(Number(prev.数量) || 1)) + addQty;
            } else {
              bucket[bagKey] = {
                显示名: p.name,
                数量: addQty,
                位置: '随身',
                描述: p.desc,
                品质: p.quality,
                类型: p.type,
                标签: ['奇趣盲盒'],
                效果: p.effects || {},
                估值: p.value,
                已装备: false,
                标星: p.rarity === 'SSR',
                来源: `奇趣盲盒·${pool.name}`,
                剧情关键: false,
              };
            }
          }
        });
        return true;
      }, { source: 'phone-gacha-rewards', refreshStatus: true });
    }

    phoneState.gacha.history = [...pulls.slice().reverse(), ...(phoneState.gacha.history || [])].slice(0, 100);
    uiState.lastGachaPulls = pulls;
    savePhoneState();
    if (uiState.open) renderPhone();

    return {
      ok: true,
      poolId: pool.id,
      count: n,
      cost,
      currencyId: cur.id,
      currencyName: cur.name,
      remainingCurrency: getWalletBalance(TX_PLAYER, cur.id),
      pity: phoneState.gacha.pity,
      rates,
      pulls,
    };
  }

  async function deployGachaCharacter(itemOrCharId, opts = {}) {
    if (!phoneState) loadPhoneState();
    const stat = getLiveStatData();
    const isObj = itemOrCharId && typeof itemOrCharId === 'object';
    const rawCharId = safeText(isObj ? (itemOrCharId.charId || itemOrCharId.id) : itemOrCharId).trim();
    if (!rawCharId) return { ok: false, error: '无效的角色标识' };

    const regChars = getRegCharactersMap();
    const regInfo = regChars[rawCharId] || null;
    const contactInfo = findContact(rawCharId, stat);
    const mergedInfo = {
      id: rawCharId,
      ...(regInfo || {}),
      ...(contactInfo || {}),
      name: safeText(regInfo?.displayName || regInfo?.name || contactInfo?.name || (isObj ? (itemOrCharId.displayName || itemOrCharId.name) : rawCharId)).trim(),
      workId: safeText(regInfo?.worldId || regInfo?.workId || contactInfo?.workId || getActiveWorkId(stat)).trim(),
      forms: (Array.isArray(regInfo?.forms) && regInfo.forms.length ? regInfo.forms : (contactInfo?.forms || [])),
      multiForm: Boolean(regInfo?.multiForm || contactInfo?.multiForm || (regInfo?.forms?.length > 1)),
      defaultForm: safeText(regInfo?.defaultForm || contactInfo?.currentForm || regInfo?.forms?.[0] || '').trim(),
      wbProId: regInfo?.wbProId ?? (isObj ? itemOrCharId.wbProId : null) ?? null,
      wbLiteId: regInfo?.wbLiteId ?? (isObj ? itemOrCharId.wbLiteId : null) ?? null,
    };

    let createdRecord = null;
    const commitRes = await commitPhoneStatChanges(s => {
      ensureHoldingShape(s); // Fixes D-09: ensures defaultMoney = 1500, never 0!
      if (!s.角色状态 || typeof s.角色状态 !== 'object') s.角色状态 = {};
      const existing = s.角色状态[rawCharId];
      if (existing && typeof existing === 'object') {
        existing.突破阶 = clamp((Number(existing.突破阶) || 0) + 1, 0, 10);
        existing.多形态支持 = Boolean(existing.多形态支持 || mergedInfo.multiForm);
        existing.已知信息 = coerceStringRecord({
          ...(existing.已知信息 || {}),
          同调来源: '奇趣盲盒复抽突破',
          ...(mergedInfo.wbProId !== null ? { wbProId: mergedInfo.wbProId } : {}),
          ...(mergedInfo.wbLiteId !== null ? { wbLiteId: mergedInfo.wbLiteId } : {}),
        });
        if (opts.present !== undefined) existing.当前在场 = Boolean(opts.present);
        createdRecord = deepClone(existing);
      } else {
        const rec = buildZodCharacterRecord(mergedInfo, {
          sourceLabel: '奇趣盲盒同调',
          poolId: isObj ? itemOrCharId.poolId : getActiveGachaPool().id,
          present: Boolean(opts.present),
          breakthrough: opts.breakthrough ?? 0,
          attitudeReason: '通过奇趣盲盒初次同调并加入队伍',
        }, s);
        s.角色状态[rawCharId] = rec;
        createdRecord = deepClone(rec);
      }
      return true;
    }, { source: 'phone-gacha-deploy', refreshStatus: true });

    if (!commitRes.ok) {
      return { ok: false, error: commitRes.error || '角色状态写入失败' };
    }

    // Mark deployed in history & add to contacts
    if (!phoneState.gacha.deployedCharIds.includes(rawCharId)) {
      phoneState.gacha.deployedCharIds.push(rawCharId);
    }
    (phoneState.gacha.history || []).forEach(h => {
      if (h && (h.charId === rawCharId || (isObj && h.pullId && h.pullId === itemOrCharId.pullId))) {
        h.deployed = true;
      }
    });
    phoneState.contacts[rawCharId] = {
      id: rawCharId,
      name: mergedInfo.name,
      codename: mergedInfo.codename || '',
      faction: mergedInfo.faction || '',
      greeting: mergedInfo.greeting || `同调完成，我是${mergedInfo.name}。很高兴加入你的旅途！`,
    };
    ensureDmThread(rawCharId);
    savePhoneState();
    await pushPhoneSyncToStory(`通过奇趣盲盒部署了角色「${mergedInfo.name}」（${rawCharId}）`, '盲盒部署');
    showToast(`✨ 「${mergedInfo.name}」已写入角色状态并添加至通讯录`);
    if (uiState.open) renderPhone();

    return { ok: true, charId: rawCharId, record: createdRecord, statCommitted: true };
  }

  // =========================================================================
  // 13. INCOMING STORY TAG RECONCILER (<ks_msg>, <ks_forum_seed>, <ks_bounty_done>)
  // =========================================================================
  function parseAttrs(attrStr) {
    const out = Object.create(null);
    const re = /([a-zA-Z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(safeText(attrStr))) !== null) {
      out[m[1].toLowerCase()] = safeText(m[2] ?? m[3] ?? '').trim();
    }
    return out;
  }

  function reconcileStoryTags() {
    if (!phoneState) loadPhoneState();
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const recent = chat.slice(-6);
    let mutated = false;
    const seenMsgs = new Set(phoneState.reconciledMsgHashes || []);
    const seenSeeds = new Set(phoneState.forum.importedSeedIds || []);
    const seenDone = new Set(phoneState.bounties.processedDoneIds || []);

    recent.forEach((m, idx) => {
      const raw = safeText(m?.mes || '');
      if (!raw) return;

      // 1. <ks_bounty_done id="..." title="..." /> or paired
      const bRe = /<ks_bounty_done\b([^>]*)(?:\/>|>([\s\S]*?)<\/ks_bounty_done>)/gi;
      let bm;
      while ((bm = bRe.exec(raw)) !== null) {
        const attrs = parseAttrs(bm[1]);
        const targetId = attrs.id || '';
        const targetTitle = attrs.title || safeText(bm[2]).trim();
        const key = targetId || targetTitle || `b_${idx}_${bm.index}`;
        if (seenDone.has(key)) continue;
        seedWorldBounties();
        const matched = Object.values(phoneState.bounties.items).find(
          b => (targetId && b.id === targetId) || (targetTitle && b.title === targetTitle),
        );
        if (matched && matched.status === 'active') {
          matched.status = 'completed';
          matched.completedAt = getGameTimeLabel();
          seenDone.add(key);
          mutated = true;
          showToast(`🏅 剧情已达成委托「${matched.title}」，可前往委托板领奖！`);
        }
      }

      // 2. <ks_forum_seed board="..." author="..." title="...">...</ks_forum_seed>
      const fRe = /<ks_forum_seed\b([^>]*)(?:\/>|>([\s\S]*?)<\/ks_forum_seed>)/gi;
      let fm;
      while ((fm = fRe.exec(raw)) !== null) {
        const attrs = parseAttrs(fm[1]);
        const title = attrs.title || '广场新动态';
        const body = safeText(fm[2] || attrs.body || attrs.content || title).trim();
        const seedId = attrs.id || `${attrs.board || 'plaza'}:${title}:${body.slice(0, 20)}`;
        if (seenSeeds.has(seedId)) continue;
        seenSeeds.add(seedId);
        const wId = getActiveWorkId();
        const { boards } = getRegistryForumData(wId, true);
        const board = boards.find(b => b.id === attrs.board || b.name === attrs.board) || boards[0];
        phoneState.forum.posts.unshift({
          id: uid('seed'),
          workId: wId,
          boardId: board?.id || 'general',
          boardName: board?.name || attrs.board || '广场闲聊',
          author: attrs.author || '旅人匿名',
          authorId: attrs.author_id || '',
          title,
          body,
          likes: Math.max(0, Math.trunc(Number(attrs.likes) || 1)),
          liked: false,
          comments: [],
          createdAt: getGameTimeLabel(),
        });
        mutated = true;
      }

      // 3. <ks_msg from="..." id="...">...</ks_msg>
      const mRe = /<ks_msg\b([^>]*)>([\s\S]*?)<\/ks_msg>/gi;
      let mm;
      while ((mm = mRe.exec(raw)) !== null) {
        const attrs = parseAttrs(mm[1]);
        const body = safeText(mm[2]).trim();
        if (!body) continue;
        const hash = `${attrs.from || ''}:${body.slice(0, 40)}`;
        if (seenMsgs.has(hash)) continue;
        seenMsgs.add(hash);
        const contacts = getMergedContacts();
        const found = contacts.find(c => c.id === attrs.id || c.name === attrs.from || c.id === attrs.from);
        const roleId = found?.id || attrs.id || attrs.from || 'story_contact';
        const dm = ensureDmThread(roleId);
        if (dm) {
          dm.messages.push({
            id: uid('smsg'),
            sender: roleId,
            senderName: found?.name || attrs.from || roleId,
            type: 'text',
            text: body,
            time: attrs.time || getGameTimeLabel(),
          });
          dm.unread = (Number(dm.unread) || 0) + 1;
          dm.lastActive = Date.now();
          mutated = true;
        }
      }
    });

    if (mutated) {
      phoneState.reconciledMsgHashes = [...seenMsgs].slice(-120);
      phoneState.forum.importedSeedIds = [...seenSeeds].slice(-120);
      phoneState.bounties.processedDoneIds = [...seenDone].slice(-120);
      savePhoneState();
      emitUnreadIfChanged();
      if (uiState.open) renderPhone();
    }
    return mutated;
  }

  // =========================================================================
  // 14. PURE DOM HELPERS (100% createElement + textContent)
  // =========================================================================
  function clearEl(el) {
    if (!el) return;
    if (typeof el.replaceChildren === 'function') {
      el.replaceChildren();
    } else {
      while (el.firstChild) el.removeChild(el.firstChild);
    }
  }

  function removeEl(el) {
    if (!el) return;
    if (typeof el.remove === 'function') el.remove();
    else if (el.parentNode && typeof el.parentNode.removeChild === 'function') el.parentNode.removeChild(el);
  }

  function h(tag, props = {}, children = []) {
    const el = DOC.createElement(tag);
    if (props && typeof props === 'object') {
      Object.entries(props).forEach(([k, v]) => {
        if (v === undefined || v === null || v === false) return;
        if (k === 'className') {
          el.className = safeText(v);
        } else if (k === 'text') {
          el.textContent = safeText(v);
        } else if (k === 'style' && typeof v === 'object') {
          Object.entries(v).forEach(([sk, sv]) => {
            if (sv !== undefined && sv !== null) el.style[sk] = safeText(sv);
          });
        } else if (k === 'dataset' && typeof v === 'object') {
          Object.entries(v).forEach(([dk, dv]) => {
            if (dv !== undefined && dv !== null) {
              if (el.dataset) el.dataset[dk] = safeText(dv);
              else el.setAttribute?.(`data-${dk.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`, safeText(dv));
            }
          });
        } else if (k.startsWith('on') && typeof v === 'function') {
          el.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'placeholder' || k === 'type' || k === 'min' || k === 'max' || k === 'step' || k === 'accept' || k === 'title') {
          el[k] = v;
          if (typeof el.setAttribute === 'function' && typeof v !== 'boolean') {
            el.setAttribute(k, safeText(v));
          }
        } else if (typeof el.setAttribute === 'function') {
          el.setAttribute(k, v === true ? '' : safeText(v));
        }
      });
    }
    const list = Array.isArray(children) ? children : [children];
    list.forEach(ch => {
      if (ch === null || ch === undefined || ch === false) return;
      if (typeof ch === 'string' || typeof ch === 'number') {
        el.appendChild(DOC.createTextNode ? DOC.createTextNode(String(ch)) : h('span', { text: String(ch) }));
      } else {
        el.appendChild(ch);
      }
    });
    return el;
  }

  // =========================================================================
  // 15. SCOPED CSS (STRICTLY .ks-p-* / #ks-phone-*, RESPONSIVE 390px & 1440px)
  // =========================================================================
  function buildScopedCss() {
    return `
@keyframes ks-p-fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ks-p-pop { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
#${FAB_ID} {
  position: fixed;
  top: calc(100vh - 114px); top: calc(100dvh - 114px);
  right: 16px; left: auto; bottom: auto; z-index: 99980;
  display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 13px; border-radius: 999px; border: 1px solid rgba(56,189,248,0.45);
  background: rgba(15,23,42,0.92); color: #f8fafc; font-size: 13px; font-weight: 600;
  cursor: pointer; box-shadow: 0 8px 24px rgba(2,6,23,0.48); backdrop-filter: blur(10px);
  box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
#${FAB_ID}:hover { border-color: #38bdf8; transform: translateY(-1px); }
#${FAB_ID} .ks-p-fab-badge {
  min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
  background: #ef4444; color: #fff; font-size: 11px; display: inline-flex;
  align-items: center; justify-content: center; font-weight: 700;
}
#${OVERLAY_ID} {
  position: fixed;
  top: 0; left: 0; right: auto; bottom: auto;
  width: 100vw; height: 100vh; height: 100dvh; min-height: 100dvh;
  z-index: 99990;
  display: flex; align-items: center; justify-content: center; padding: 12px;
  background: rgba(2,6,23,0.68); backdrop-filter: blur(6px);
  box-sizing: border-box; overflow: hidden;
  font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif;
  color: #f1f5f9;
}
#${OVERLAY_ID} *, #${OVERLAY_ID} *::before, #${OVERLAY_ID} *::after { box-sizing: border-box; }
#${OVERLAY_ID} .ks-p-device {
  width: min(440px, calc(100vw - 24px));
  height: min(820px, calc(100vh - 24px)); height: min(820px, calc(100dvh - 24px));
  max-width: 100vw; max-height: 100vh; max-height: 100dvh; border-radius: 28px;
  border: 1px solid rgba(148,163,184,0.28); background: #0f172a;
  box-shadow: 0 24px 60px rgba(0,0,0,0.65); overflow: hidden;
  display: flex; flex-direction: column; position: relative;
  animation: ks-p-pop 0.18s ease-out;
}
@media (max-width: 767px) {
  #${OVERLAY_ID} { padding: 0; }
  #${OVERLAY_ID} .ks-p-device {
    width: 100vw; height: 100vh; height: 100dvh;
    max-width: 100vw; max-height: 100vh; max-height: 100dvh;
    border-radius: 0; border: none;
  }
}
#${OVERLAY_ID} .ks-p-statusbar {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 10px 14px 8px; background: rgba(15,23,42,0.78);
  border-bottom: 1px solid rgba(148,163,184,0.16); flex-shrink: 0; font-size: 12px;
}
#${OVERLAY_ID} .ks-p-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px;
  border-radius: 999px; background: rgba(30,41,59,0.88);
  border: 1px solid rgba(148,163,184,0.24); color: #e2e8f0; font-size: 11px;
  white-space: nowrap; max-width: 140px; overflow: hidden; text-overflow: ellipsis;
}
#${OVERLAY_ID} .ks-p-pill.is-accent { border-color: rgba(56,189,248,0.45); color: #7dd3fc; }
#${OVERLAY_ID} .ks-p-pill.is-gold { border-color: rgba(245,158,11,0.45); color: #fcd34d; }
#${OVERLAY_ID} .ks-p-icon-btn {
  border: 1px solid rgba(148,163,184,0.25); background: rgba(30,41,59,0.75);
  color: #f8fafc; border-radius: 10px; padding: 4px 9px; font-size: 12px; cursor: pointer;
}
#${OVERLAY_ID} .ks-p-icon-btn:hover { background: rgba(51,65,85,0.95); }
#${OVERLAY_ID} .ks-p-body {
  flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden;
  display: flex; flex-direction: column; position: relative;
}
#${OVERLAY_ID} .ks-p-home {
  flex: 1; display: flex; flex-direction: column; justify-content: space-between;
  padding: 14px; gap: 12px; min-height: 0;
}
#${OVERLAY_ID} .ks-p-widget {
  border-radius: 18px; padding: 14px; background: rgba(15,23,42,0.68);
  border: 1px solid rgba(148,163,184,0.22); backdrop-filter: blur(12px);
}
#${OVERLAY_ID} .ks-p-app-grid {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 8px;
}
#${OVERLAY_ID} .ks-p-app-tile {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  border: none; background: transparent; color: #f8fafc; cursor: pointer; padding: 4px 2px;
  position: relative;
}
#${OVERLAY_ID} .ks-p-app-icon {
  width: 54px; height: 54px; border-radius: 16px; display: flex; align-items: center;
  justify-content: center; font-size: 24px; background: rgba(15,23,42,0.78);
  border: 1px solid rgba(148,163,184,0.28); box-shadow: 0 8px 18px rgba(0,0,0,0.32);
  transition: transform 0.14s ease;
}
#${OVERLAY_ID} .ks-p-app-tile:hover .ks-p-app-icon { transform: translateY(-2px); }
#${OVERLAY_ID} .ks-p-app-label { font-size: 11px; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 72px; }
#${OVERLAY_ID} .ks-p-badge {
  position: absolute; top: 0; right: 6px; min-width: 18px; height: 18px; padding: 0 5px;
  border-radius: 999px; background: #ef4444; color: #fff; font-size: 10px; font-weight: 700;
  display: inline-flex; align-items: center; justify-content: center;
}
#${OVERLAY_ID} .ks-p-pager {
  display: flex; align-items: center; justify-content: center; gap: 10px;
}
#${OVERLAY_ID} .ks-p-dot {
  width: 8px; height: 8px; border-radius: 999px; border: none; padding: 0;
  background: rgba(148,163,184,0.4); cursor: pointer;
}
#${OVERLAY_ID} .ks-p-dot.is-active { width: 22px; background: #38bdf8; }
#${OVERLAY_ID} .ks-p-dock {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px;
  padding: 10px; border-radius: 20px; background: rgba(15,23,42,0.78);
  border: 1px solid rgba(148,163,184,0.2); backdrop-filter: blur(12px);
}
#${OVERLAY_ID} .ks-p-app-header {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 12px; background: rgba(15,23,42,0.92);
  border-bottom: 1px solid rgba(148,163,184,0.16); flex-shrink: 0;
}
#${OVERLAY_ID} .ks-p-app-title { font-size: 15px; font-weight: 700; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${OVERLAY_ID} .ks-p-scroll {
  flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 12px;
  display: flex; flex-direction: column; gap: 10px;
}
#${OVERLAY_ID} .ks-p-card {
  border-radius: 14px; padding: 11px 12px; background: rgba(30,41,59,0.72);
  border: 1px solid rgba(148,163,184,0.2); display: flex; flex-direction: column; gap: 6px;
  animation: ks-p-fade 0.14s ease-out;
}
#${OVERLAY_ID} .ks-p-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
#${OVERLAY_ID} .ks-p-row-between { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
#${OVERLAY_ID} .ks-p-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
#${OVERLAY_ID} .ks-p-tab {
  border: 1px solid rgba(148,163,184,0.24); background: rgba(15,23,42,0.7);
  color: #cbd5e1; border-radius: 10px; padding: 5px 10px; font-size: 12px; cursor: pointer;
}
#${OVERLAY_ID} .ks-p-tab.is-active { background: #0284c7; border-color: #38bdf8; color: #fff; font-weight: 600; }
#${OVERLAY_ID} .ks-p-btn {
  border: 1px solid rgba(56,189,248,0.45); background: rgba(2,132,199,0.85);
  color: #fff; border-radius: 10px; padding: 6px 11px; font-size: 12px; font-weight: 600;
  cursor: pointer; white-space: nowrap;
}
#${OVERLAY_ID} .ks-p-btn:hover { background: #0284c7; }
#${OVERLAY_ID} .ks-p-btn.is-ghost { background: rgba(30,41,59,0.8); border-color: rgba(148,163,184,0.3); color: #e2e8f0; }
#${OVERLAY_ID} .ks-p-btn.is-amber { background: rgba(217,119,6,0.88); border-color: rgba(251,191,36,0.5); }
#${OVERLAY_ID} .ks-p-btn.is-danger { background: rgba(185,28,28,0.85); border-color: rgba(248,113,113,0.45); }
#${OVERLAY_ID} .ks-p-input, #${OVERLAY_ID} .ks-p-select, #${OVERLAY_ID} .ks-p-textarea {
  width: 100%; max-width: 100%; border-radius: 10px;
  border: 1px solid rgba(148,163,184,0.3); background: rgba(15,23,42,0.88);
  color: #f8fafc; padding: 7px 10px; font-size: 13px; font-family: inherit;
}
#${OVERLAY_ID} .ks-p-textarea { min-height: 62px; resize: vertical; }
#${OVERLAY_ID} .ks-p-avatar {
  width: 38px; height: 38px; border-radius: 12px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; font-weight: 700;
  color: #fff; font-size: 15px; position: relative; background-size: cover; background-position: center;
}
#${OVERLAY_ID} .ks-p-presence {
  position: absolute; right: -2px; bottom: -2px; width: 10px; height: 10px;
  border-radius: 50%; border: 2px solid #0f172a; background: #64748b;
}
#${OVERLAY_ID} .ks-p-presence.is-online { background: #22c55e; }
#${OVERLAY_ID} .ks-p-presence.is-standby { background: #f59e0b; }
#${OVERLAY_ID} .ks-p-bubble-wrap { display: flex; flex-direction: column; gap: 3px; max-width: 86%; }
#${OVERLAY_ID} .ks-p-bubble-wrap.is-user { align-self: flex-end; align-items: flex-end; }
#${OVERLAY_ID} .ks-p-bubble-wrap.is-sys { align-self: center; align-items: center; max-width: 94%; }
#${OVERLAY_ID} .ks-p-bubble {
  padding: 8px 11px; border-radius: 14px; font-size: 13px; line-height: 1.45;
  background: rgba(30,41,59,0.92); border: 1px solid rgba(148,163,184,0.2);
  word-break: break-word;
}
#${OVERLAY_ID} .ks-p-bubble-wrap.is-user .ks-p-bubble { background: rgba(2,132,199,0.88); border-color: rgba(56,189,248,0.45); }
#${OVERLAY_ID} .ks-p-bubble-wrap.is-sys .ks-p-bubble { background: rgba(15,23,42,0.65); font-size: 11px; color: #94a3b8; padding: 4px 10px; }
#${OVERLAY_ID} .ks-p-composer {
  padding: 8px 10px; background: rgba(15,23,42,0.95);
  border-top: 1px solid rgba(148,163,184,0.18); display: flex; flex-direction: column; gap: 6px;
}
#${OVERLAY_ID} .ks-p-sticker-grid {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px;
  max-height: 160px; overflow-y: auto; padding: 6px; border-radius: 10px;
  background: rgba(30,41,59,0.8);
}
#${OVERLAY_ID} .ks-p-sticker-btn {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 6px 4px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.2);
  background: rgba(15,23,42,0.75); color: #f1f5f9; cursor: pointer; font-size: 11px;
}
#${OVERLAY_ID} .ks-p-rate-bar {
  display: flex; height: 12px; border-radius: 999px; overflow: hidden;
  background: rgba(15,23,42,0.9); border: 1px solid rgba(148,163,184,0.25);
}
#${OVERLAY_ID} .ks-p-warn {
  border-radius: 12px; padding: 10px; background: rgba(180,83,9,0.22);
  border: 1px solid rgba(245,158,11,0.55); color: #fde68a; font-size: 12px; line-height: 1.45;
}
#${OVERLAY_ID} .ks-p-muted { font-size: 12px; color: #94a3b8; }
#${OVERLAY_ID} .ks-p-toast {
  position: absolute; left: 14px; right: 14px; bottom: 14px; z-index: 50;
  padding: 9px 12px; border-radius: 12px; background: rgba(15,23,42,0.96);
  border: 1px solid rgba(56,189,248,0.5); color: #f8fafc; font-size: 12px;
  box-shadow: 0 10px 26px rgba(0,0,0,0.45); pointer-events: none;
}
#${OVERLAY_ID} .ks-p-toast.is-err { border-color: rgba(248,113,113,0.65); color: #fecaca; }
#${OVERLAY_ID} .ks-p-footer-nav {
  display: flex; justify-content: center; padding: 6px; background: rgba(15,23,42,0.92);
  border-top: 1px solid rgba(148,163,184,0.14); flex-shrink: 0;
}
`;
  }

  function ensureStyleInjected() {
    if (!DOC) return;
    let styleEl = DOC.getElementById?.(STYLE_ID);
    if (!styleEl) {
      styleEl = DOC.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.textContent = buildScopedCss();
      const target = DOC.head || DOC.documentElement || DOC.body;
      if (target) target.appendChild(styleEl);
    }
  }

  // =========================================================================
  // 16. UI STATE & TOAST
  // =========================================================================
  const uiState = {
    open: false,
    activeApp: 'home', // 'home' | 'messages' | 'contacts' | 'forum' | 'bounty' | 'gacha' | 'wallpaper' | 'settings'
    desktopPage: wallpaperPrefs.desktopLayout.defaultPage || 0,
    openChatKey: '',
    msgFilter: 'all',
    showGroupCreator: false,
    groupDraftName: '',
    groupSelectedIds: new Set(),
    showStickerPicker: false,
    showTransferDrawer: false,
    showMemoryPanel: false,
    contactFilter: 'all',
    contactSearch: '',
    inspectContactId: '',
    forumTab: 'forum', // 'forum' | 'moments'
    forumBoardFilter: 'all',
    forumCrossWorld: false,
    showPostComposer: false,
    bountyTab: 'available',
    gachaTab: 'pull', // 'pull' | 'rates' | 'history'
    gachaPoolId: '',
    lastGachaPulls: [],
    rateDraft: null,
    worldbookDigestPreview: '',
    toastText: '',
    toastErr: false,
  };

  let toastTimer = null;
  let bootTimers = [];
  const disposers = [];

  function showToast(text, isErr = false) {
    uiState.toastText = safeText(text).trim();
    uiState.toastErr = Boolean(isErr);
    if (toastTimer) hostClearTimeout(toastTimer);
    toastTimer = hostSetTimeout(() => {
      uiState.toastText = '';
      uiState.toastErr = false;
      toastTimer = null;
      if (uiState.open) renderToastOnly();
    }, 3200);
    if (uiState.open) renderToastOnly();
  }

  function renderToastOnly() {
    const overlay = DOC?.getElementById?.(OVERLAY_ID);
    if (!overlay) return;
    const device = overlay.querySelector?.('.ks-p-device');
    if (!device) return;
    const old = device.querySelector?.('.ks-p-toast');
    if (old) removeEl(old);
    if (uiState.toastText) {
      device.appendChild(h('div', { className: `ks-p-toast${uiState.toastErr ? ' is-err' : ''}`, text: uiState.toastText }));
    }
  }

  // =========================================================================
  // 17. RENDERERS FOR LAUNCHER + ALL 7 APPS (100% PURE DOM)
  // =========================================================================
  function applyWallpaperStyle(el) {
    if (!el) return;
    if (wallpaperPrefs.mode === 'custom' && wallpaperPrefs.customPreviewUrl) {
      const safeUrl = sanitizeImageUrl(wallpaperPrefs.customPreviewUrl);
      if (safeUrl) {
        el.style.backgroundImage = `url("${safeUrl}")`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        return;
      }
    }
    const preset = WALLPAPER_PRESETS.find(p => p.id === wallpaperPrefs.presetId) || WALLPAPER_PRESETS[0];
    el.style.backgroundImage = preset.css;
    el.style.backgroundSize = preset.bgSize || 'cover';
    el.style.backgroundPosition = 'center';
  }

  function renderStatusBar(stat) {
    const world = getActiveWorld(stat);
    const { primary } = getWorldCurrencies(stat);
    const bal = getWalletBalance(TX_PLAYER, 'primary', stat);
    const clock = formatShortClock(getGameTimeLabel(stat));
    const llmLabel = phoneSettings.llmMode === 'custom' ? '副API' : (phoneSettings.llmMode === 'offline' ? '离线' : '酒馆');

    return h('div', { className: 'ks-p-statusbar' }, [
      h('div', { className: 'ks-p-row' }, [
        h('span', { text: clock, style: { fontWeight: '700' }, title: getGameTimeLabel(stat) }),
        h('span', { className: 'ks-p-pill is-accent', text: safeText(world?.shortName || stat?.世界?.大版本 || '奇趣试验场') }),
      ]),
      h('div', { className: 'ks-p-row' }, [
        h('span', { className: 'ks-p-pill is-gold', text: `${bal.toLocaleString('en-US')} ${primary.name}` }),
        h('span', { className: 'ks-p-pill', text: llmLabel }),
        h('button', {
          className: 'ks-p-icon-btn',
          text: '✕',
          title: '关闭奇趣终端',
          dataset: { ksAction: 'close' },
          onClick: () => closePhone(),
        }),
      ]),
    ]);
  }

  function renderAppTile(app, unreadCount) {
    const badge = app.id === 'messages' && unreadCount > 0
      ? h('span', { className: 'ks-p-badge', text: String(unreadCount > 99 ? '99+' : unreadCount) })
      : null;
    return h('button', {
      className: 'ks-p-app-tile',
      dataset: { ksApp: app.id },
      onClick: () => switchApp(app.id),
    }, [
      h('div', { className: 'ks-p-app-icon', style: { borderColor: app.color }, text: app.icon }),
      h('span', { className: 'ks-p-app-label', text: app.short }),
      badge,
    ]);
  }

  function renderHome(stat) {
    const unread = getUnreadCount();
    const world = getActiveWorld(stat);
    const { specials } = getWorldCurrencies(stat);
    const page2Enabled = wallpaperPrefs.desktopLayout.page2Enabled !== false;
    const activePage = page2Enabled ? (uiState.desktopPage === 1 ? 1 : 0) : 0;
    const appPages = wallpaperPrefs.desktopLayout.appPages || {};

    const visibleApps = page2Enabled
      ? APP_CATALOG.filter(a => (appPages[a.id] ?? a.defaultPage) === activePage)
      : APP_CATALOG;

    const homeEl = h('div', { className: 'ks-p-home', dataset: { ksDesktopPage: String(activePage) } });
    applyWallpaperStyle(homeEl);

    // Swipe gesture between Page 1 & Page 2
    let swipeStartX = 0;
    homeEl.addEventListener('pointerdown', e => { swipeStartX = Number(e?.clientX) || 0; });
    homeEl.addEventListener('pointerup', e => {
      if (!page2Enabled) return;
      const dx = (Number(e?.clientX) || 0) - swipeStartX;
      if (dx < -45 && uiState.desktopPage === 0) setDesktopPage(1);
      else if (dx > 45 && uiState.desktopPage === 1) setDesktopPage(0);
    });

    const topWidget = activePage === 0
      ? h('div', { className: 'ks-p-widget' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: safeText(world?.name || '奇趣试验场'), style: { fontSize: '15px' } }),
          h('span', { className: 'ks-p-muted', text: safeText(stat?.世界?.章节名 || '第一章') }),
        ]),
        h('div', { className: 'ks-p-muted', style: { marginTop: '4px' }, text: `📍 ${safeText(stat?.世界?.地点?.显示名 || world?.defaultLocation?.name || '迎宾广场')}` }),
        h('div', { className: 'ks-p-row', style: { marginTop: '8px' } }, specials.map(c =>
          h('span', { className: 'ks-p-pill', text: `${c.name}: ${getWalletBalance(TX_PLAYER, c.id, stat)}` }),
        )),
      ])
      : h('div', { className: 'ks-p-widget' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: '奇趣扩展桌面 · 第 2 页', style: { fontSize: '14px' } }),
          h('span', { className: 'ks-p-pill is-accent', text: `盲盒保底 ${phoneState.gacha.pity}/20` }),
        ]),
        h('div', { className: 'ks-p-muted', style: { marginTop: '6px' }, text: `待同步主线记录：${phoneState.pendingStorySync.length} 条｜未读消息：${unread} 条` }),
      ]);

    const grid = h('div', { className: 'ks-p-app-grid' }, visibleApps.map(a => renderAppTile(a, unread)));

    const pager = page2Enabled
      ? h('div', { className: 'ks-p-pager' }, [
        h('button', { className: 'ks-p-icon-btn', text: '◀', title: '桌面第1页', onClick: () => setDesktopPage(0) }),
        h('button', { className: `ks-p-dot${activePage === 0 ? ' is-active' : ''}`, title: '第1页', onClick: () => setDesktopPage(0) }),
        h('button', { className: `ks-p-dot${activePage === 1 ? ' is-active' : ''}`, title: '第2页', onClick: () => setDesktopPage(1) }),
        h('button', { className: 'ks-p-icon-btn', text: '▶', title: '桌面第2页', onClick: () => setDesktopPage(1) }),
      ])
      : null;

    const dockIds = ['messages', 'contacts', 'gacha', 'settings'];
    const dock = h('div', { className: 'ks-p-dock' }, dockIds.map(id => {
      const app = APP_CATALOG.find(a => a.id === id);
      return app ? renderAppTile(app, unread) : null;
    }));

    homeEl.appendChild(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } }, [topWidget, grid]));
    homeEl.appendChild(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, [pager, dock]));
    return homeEl;
  }

  function renderAppHeader(title, rightNodes = [], onBack = null) {
    return h('div', { className: 'ks-p-app-header' }, [
      h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-icon-btn',
          text: onBack ? '← 返回' : '⌂ 桌面',
          dataset: { ksAction: onBack ? 'back' : 'home' },
          onClick: onBack || (() => switchApp('home')),
        }),
        h('h3', { className: 'ks-p-app-title', text: title }),
      ]),
      h('div', { className: 'ks-p-row' }, rightNodes),
    ]);
  }

  // --- App 1: Messages UI ---
  function renderMessagesApp(stat) {
    if (uiState.openChatKey) return renderMessageThread(stat);

    const contacts = getMergedContacts(stat);
    // Ensure starter contacts appear in chat list if already messaged, plus quick start
    const threads = [
      ...Object.values(phoneState.chats || {}).map(c => ({ ...c, isGroup: false })),
      ...Object.values(phoneState.groups || {}).map(g => ({ ...g, isGroup: true })),
    ].filter(t => {
      if (uiState.msgFilter === 'dm') return !t.isGroup;
      if (uiState.msgFilter === 'group') return t.isGroup;
      return true;
    }).sort((a, b) => (Number(b.lastActive) || 0) - (Number(a.lastActive) || 0));

    const scroll = h('div', { className: 'ks-p-scroll' });

    // Filter & Quick actions
    scroll.appendChild(h('div', { className: 'ks-p-row-between' }, [
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'all', label: '全部' },
        { k: 'dm', label: '私聊' },
        { k: 'group', label: '群聊' },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.msgFilter === t.k ? ' is-active' : ''}`,
        text: t.label,
        onClick: () => { uiState.msgFilter = t.k; renderPhone(); },
      }))),
      h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-btn is-ghost',
          text: '+ 群聊',
          onClick: () => { uiState.showGroupCreator = !uiState.showGroupCreator; renderPhone(); },
        }),
        h('button', {
          className: 'ks-p-btn is-amber',
          text: '📩 来信',
          title: '触发角色主动发来终端消息',
          onClick: () => { triggerProactiveMessage(); },
        }),
      ]),
    ]));

    // Group creator panel
    if (uiState.showGroupCreator) {
      const nameInput = h('input', {
        className: 'ks-p-input',
        placeholder: '输入群聊名称（如：星穹探索小队）',
        value: uiState.groupDraftName,
        onInput: e => { uiState.groupDraftName = e.target.value; },
      });
      const memberChecks = contacts.map(c => {
        const checked = uiState.groupSelectedIds.has(c.id);
        return h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px' } }, [
          h('input', {
            type: 'checkbox',
            checked,
            onChange: e => {
              if (e.target.checked) uiState.groupSelectedIds.add(c.id);
              else uiState.groupSelectedIds.delete(c.id);
            },
          }),
          h('span', { text: `${c.name}${c.faction ? `（${c.faction}）` : ''}` }),
        ]);
      });
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: '新建群聊' }),
        nameInput,
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, memberChecks.length ? memberChecks : [h('span', { className: 'ks-p-muted', text: '暂无可选联系人' })]),
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn',
            text: '创建群聊',
            onClick: () => {
              const res = createGroupChat(uiState.groupDraftName, [...uiState.groupSelectedIds]);
              if (!res.ok) { showToast(res.error, true); return; }
              uiState.showGroupCreator = false;
              uiState.groupDraftName = '';
              uiState.groupSelectedIds.clear();
              uiState.openChatKey = res.chatKey;
              renderPhone();
            },
          }),
          h('button', {
            className: 'ks-p-btn is-ghost',
            text: '取消',
            onClick: () => { uiState.showGroupCreator = false; renderPhone(); },
          }),
        ]),
      ]));
    }

    // Thread list
    if (!threads.length) {
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('div', { className: 'ks-p-muted', text: '还没有对话记录。点击下方伙伴直接开始私聊，或点击「来信」触发主动消息。' }),
        h('div', { className: 'ks-p-row' }, contacts.slice(0, 4).map(c => h('button', {
          className: 'ks-p-btn is-ghost',
          text: `💬 ${c.name}`,
          onClick: () => {
            const dm = ensureDmThread(c.id, stat);
            uiState.openChatKey = dm.chatKey;
            markThreadRead(dm.chatKey);
            renderPhone();
          },
        }))),
      ]));
    } else {
      threads.forEach(t => {
        const lastMsg = t.messages?.[t.messages.length - 1];
        const contact = !t.isGroup ? findContact(t.id, stat) : null;
        scroll.appendChild(h('div', {
          className: 'ks-p-card',
          style: { cursor: 'pointer' },
          onClick: () => {
            uiState.openChatKey = t.chatKey;
            uiState.showStickerPicker = false;
            uiState.showTransferDrawer = false;
            uiState.showMemoryPanel = false;
            markThreadRead(t.chatKey);
            renderPhone();
          },
        }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('div', { className: 'ks-p-row' }, [
              h('div', {
                className: 'ks-p-avatar',
                style: { backgroundColor: contact?.avatarBg || '#6366f1' },
                text: t.isGroup ? '群' : (contact?.monogram || t.title.slice(0, 1)),
              }),
              h('div', {}, [
                h('div', { text: `${t.title}${t.isGroup ? ` (${t.memberIds?.length || 0}人)` : ''}`, style: { fontWeight: '600', fontSize: '14px' } }),
                h('div', { className: 'ks-p-muted', text: lastMsg ? `${lastMsg.senderName}: ${safeText(lastMsg.text).slice(0, 28)}` : '暂无消息' }),
              ]),
            ]),
            t.unread > 0 ? h('span', { className: 'ks-p-pill', style: { background: '#ef4444', color: '#fff', border: 'none' }, text: String(t.unread) }) : null,
          ]),
        ]));
      });
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('消息'),
      scroll,
    ]);
  }

  function renderMessageThread(stat) {
    const resolved = resolveThread(uiState.openChatKey, stat);
    if (!resolved) {
      uiState.openChatKey = '';
      return renderMessagesApp(stat);
    }
    const { thread, isGroup, chatKey } = resolved;
    const scroll = h('div', { className: 'ks-p-scroll' });

    // Optional Memory Summary Editor
    if (uiState.showMemoryPanel) {
      let memVal = thread.memorySummary || '';
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: '会话记忆摘要（自动注入终端回复上下文）' }),
        h('textarea', {
          className: 'ks-p-textarea',
          placeholder: '记录本会话重要约定、称呼或秘密…',
          value: memVal,
          onInput: e => { memVal = e.target.value; },
        }),
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn',
            text: '保存摘要',
            onClick: () => {
              setThreadMemory(chatKey, memVal);
              uiState.showMemoryPanel = false;
              showToast('已保存会话记忆摘要');
              renderPhone();
            },
          }),
          h('button', { className: 'ks-p-btn is-ghost', text: '收起', onClick: () => { uiState.showMemoryPanel = false; renderPhone(); } }),
        ]),
      ]));
    }

    // Messages
    (thread.messages || []).forEach(m => {
      const isUser = m.sender === 'user';
      const isSys = m.sender === 'system' || m.type === 'system';
      const wrap = h('div', { className: `ks-p-bubble-wrap${isUser ? ' is-user' : ''}${isSys ? ' is-sys' : ''}` });
      if (!isSys) {
        wrap.appendChild(h('span', { className: 'ks-p-muted', text: `${m.senderName} · ${formatShortClock(m.time)}` }));
      }
      if (m.type === 'transfer' && m.txId) {
        const tx = phoneState.transfers[m.txId] || m.transfer || {};
        const statusText = tx.status === 'accepted' ? '已收款' : (tx.status === 'refunded' ? '已退还' : '待收款');
        const card = h('div', { className: 'ks-p-card', style: { background: 'rgba(180,83,9,0.28)', borderColor: 'rgba(245,158,11,0.55)', minWidth: '210px' } }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('strong', { text: `💰 ${tx.amount} ${tx.currencyName || tx.currencyId}` }),
            h('span', { className: 'ks-p-pill is-gold', text: statusText }),
          ]),
          tx.note ? h('div', { className: 'ks-p-muted', text: `备注：${tx.note}` }) : null,
          tx.status === 'pending'
            ? h('div', { className: 'ks-p-row' }, [
              h('button', { className: 'ks-p-btn', text: '对方确认收款', onClick: () => { acceptTransfer(chatKey, tx.id); } }),
              h('button', { className: 'ks-p-btn is-danger', text: '退还托管', onClick: () => { refundTransfer(chatKey, tx.id); } }),
            ])
            : null,
        ]);
        wrap.appendChild(card);
      } else if (m.type === 'sticker') {
        const stk = BUILTIN_STICKERS.find(s => s.id === m.stickerId) || BUILTIN_STICKERS.find(s => m.text.includes(s.tag)) || BUILTIN_STICKERS[0];
        wrap.appendChild(h('div', {
          className: 'ks-p-bubble',
          style: { background: stk.bg, borderColor: stk.color, textAlign: 'center', minWidth: '78px' },
        }, [
          h('div', { text: stk.glyph, style: { fontSize: '28px', lineHeight: '1.2' } }),
          h('div', { text: stk.tag, style: { fontSize: '11px', color: stk.color } }),
        ]));
      } else {
        wrap.appendChild(h('div', { className: 'ks-p-bubble', text: m.text }));
      }
      scroll.appendChild(wrap);
    });

    // Composer area
    const composer = h('div', { className: 'ks-p-composer' });

    if (uiState.showStickerPicker) {
      composer.appendChild(h('div', { className: 'ks-p-sticker-grid' }, BUILTIN_STICKERS.map(stk =>
        h('button', {
          className: 'ks-p-sticker-btn',
          onClick: () => {
            uiState.showStickerPicker = false;
            sendSticker(chatKey, stk.id);
          },
        }, [
          h('span', { text: stk.glyph, style: { fontSize: '20px' } }),
          h('span', { text: stk.tag }),
        ]),
      )));
    }

    if (uiState.showTransferDrawer) {
      const { all: currencies } = getWorldCurrencies(stat);
      let selCur = currencies[0]?.id || 'primary';
      let amtVal = '100';
      let noteVal = '';
      let selTarget = isGroup ? (thread.memberIds?.[0] || '') : resolved.id;

      const curSelect = h('select', { className: 'ks-p-select', onChange: e => { selCur = e.target.value; } },
        currencies.map(c => h('option', { value: c.id, text: `${c.name}（余 ${getWalletBalance(TX_PLAYER, c.id, stat)}）` })),
      );
      const amtInput = h('input', { className: 'ks-p-input', type: 'number', min: '1', value: amtVal, placeholder: '转账金额', onInput: e => { amtVal = e.target.value; } });
      const noteInput = h('input', { className: 'ks-p-input', placeholder: '备注（可选）', onInput: e => { noteVal = e.target.value; } });

      composer.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: '发起托管转账' }),
        isGroup
          ? h('select', { className: 'ks-p-select', onChange: e => { selTarget = e.target.value; } },
            (thread.memberIds || []).map(mid => h('option', { value: mid, text: findContact(mid, stat)?.name || mid })),
          )
          : null,
        curSelect,
        amtInput,
        noteInput,
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn is-amber',
            text: '确认转出',
            onClick: async () => {
              const res = await sendTransfer({ chatKey, toId: selTarget, currencyId: selCur, amount: Number(amtVal), note: noteVal });
              if (!res.ok) showToast(res.error, true);
              else { uiState.showTransferDrawer = false; renderPhone(); }
            },
          }),
          h('button', { className: 'ks-p-btn is-ghost', text: '取消', onClick: () => { uiState.showTransferDrawer = false; renderPhone(); } }),
        ]),
      ]));
    }

    const inputEl = h('input', {
      className: 'ks-p-input',
      placeholder: '输入消息…（自动保存草稿）',
      value: thread.draft || '',
      onInput: e => { setThreadDraft(chatKey, e.target.value); },
      onKeydown: e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault?.();
          const val = inputEl.value;
          if (val.trim()) sendMessage(chatKey, val);
        }
      },
    });

    composer.appendChild(h('div', { className: 'ks-p-row' }, [
      h('button', { className: 'ks-p-icon-btn', text: '😊', title: '表情包', onClick: () => { uiState.showStickerPicker = !uiState.showStickerPicker; uiState.showTransferDrawer = false; renderPhone(); } }),
      h('button', { className: 'ks-p-icon-btn', text: '💰', title: '转账托管', onClick: () => { uiState.showTransferDrawer = !uiState.showTransferDrawer; uiState.showStickerPicker = false; renderPhone(); } }),
      h('div', { style: { flex: '1', minWidth: '0' } }, [inputEl]),
      h('button', { className: 'ks-p-btn', text: '发送', onClick: () => { if (inputEl.value.trim()) sendMessage(chatKey, inputEl.value); } }),
    ]));

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader(thread.title, [
        h('button', { className: 'ks-p-icon-btn', text: '🧠 记忆', onClick: () => { uiState.showMemoryPanel = !uiState.showMemoryPanel; renderPhone(); } }),
        h('button', { className: 'ks-p-icon-btn', text: '🔄 同步', onClick: () => { syncThreadToStory(chatKey); } }),
      ], () => { uiState.openChatKey = ''; renderPhone(); }),
      scroll,
      composer,
    ]);
  }

  // --- App 2: Contacts UI ---
  function renderContactsApp(stat) {
    const allContacts = getMergedContacts(stat);
    const activeW = getActiveWorkId(stat);

    if (uiState.inspectContactId) {
      const c = allContacts.find(x => x.id === uiState.inspectContactId);
      if (!c) {
        uiState.inspectContactId = '';
      } else {
        const scroll = h('div', { className: 'ks-p-scroll' }, [
          h('div', { className: 'ks-p-card' }, [
            h('div', { className: 'ks-p-row' }, [
              h('div', { className: 'ks-p-avatar', style: { width: '50px', height: '50px', fontSize: '20px', backgroundColor: c.avatarBg }, text: c.monogram }),
              h('div', {}, [
                h('strong', { text: `${c.name}${c.codename ? ` · ${c.codename}` : ''}`, style: { fontSize: '16px' } }),
                h('div', { className: 'ks-p-muted', text: `${c.faction || '独立旅人'}${c.tier ? `｜${c.tier}` : ''}` }),
              ]),
            ]),
            h('div', { className: 'ks-p-row' }, [
              h('span', { className: 'ks-p-pill is-accent', text: `好感 ${c.affection}（${c.affectionStage}）` }),
              h('span', { className: 'ks-p-pill', text: `信任 ${c.trust}（${c.trustStage}）` }),
              c.currentForm ? h('span', { className: 'ks-p-pill is-gold', text: `形态：${c.currentForm}` }) : null,
            ]),
            c.appearance ? h('div', { className: 'ks-p-muted', text: `外貌：${c.appearance}` }) : null,
            c.outfit ? h('div', { className: 'ks-p-muted', text: `服装：${c.outfit}` }) : null,
            c.abilities.length ? h('div', { className: 'ks-p-muted', text: `能力：${c.abilities.join('、')}` }) : null,
            Object.keys(c.extensions || {}).length
              ? h('div', { className: 'ks-p-row' }, Object.entries(c.extensions).map(([k, v]) => h('span', { className: 'ks-p-pill', text: `${k}: ${v}` })))
              : null,
            c.attitude ? h('div', { className: 'ks-p-muted', text: `当前态度：${c.attitude}` }) : null,
            c.multiForm && c.forms.length > 1
              ? h('div', { className: 'ks-p-row' }, [
                h('span', { className: 'ks-p-muted', text: '形态切换：' }),
                ...c.forms.map(formName => h('button', {
                  className: `ks-p-tab${c.currentForm === formName ? ' is-active' : ''}`,
                  text: formName,
                  onClick: async () => {
                    const cb = consoleBridge();
                    if (cb && typeof cb.switchCharacterForm === 'function') {
                      await cb.switchCharacterForm(c.id, formName);
                    } else {
                      await commitPhoneStatChanges(s => {
                        if (!s.角色状态) s.角色状态 = {};
                        if (!s.角色状态[c.id]) s.角色状态[c.id] = buildZodCharacterRecord(c, { present: c.present }, s);
                        s.角色状态[c.id].当前形态 = formName;
                        s.角色状态[c.id].可用形态 = [...c.forms];
                        s.角色状态[c.id].多形态支持 = true;
                        return true;
                      }, { source: 'phone-form-switch', refreshStatus: true });
                    }
                    showToast(`已切换 ${c.name} 形态为「${formName}」`);
                    renderPhone();
                  },
                })),
              ])
              : null,
            h('button', {
              className: 'ks-p-btn',
              text: '💬 发起私聊',
              onClick: () => {
                const dm = ensureDmThread(c.id, stat);
                uiState.inspectContactId = '';
                uiState.activeApp = 'messages';
                uiState.openChatKey = dm.chatKey;
                markThreadRead(dm.chatKey);
                renderPhone();
              },
            }),
          ]),
        ]);
        return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
          renderAppHeader(`档案 · ${c.name}`, [], () => { uiState.inspectContactId = ''; renderPhone(); }),
          scroll,
        ]);
      }
    }

    const filtered = allContacts.filter(c => {
      if (uiState.contactFilter === 'present' && !c.present) return false;
      if (uiState.contactFilter === 'world' && c.workId !== activeW) return false;
      if (uiState.contactSearch) {
        const q = uiState.contactSearch.toLowerCase();
        return `${c.name} ${c.codename} ${c.faction} ${c.id}`.toLowerCase().includes(q);
      }
      return true;
    });

    const scroll = h('div', { className: 'ks-p-scroll' }, [
      h('input', {
        className: 'ks-p-input',
        placeholder: '搜索姓名、代号或阵营…',
        value: uiState.contactSearch,
        onInput: e => { uiState.contactSearch = e.target.value; renderPhone(); },
      }),
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'all', label: `全部 (${allContacts.length})` },
        { k: 'world', label: '当前世界' },
        { k: 'present', label: '当前在场' },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.contactFilter === t.k ? ' is-active' : ''}`,
        text: t.label,
        onClick: () => { uiState.contactFilter = t.k; renderPhone(); },
      }))),
      ...filtered.map(c => {
        const avatar = h('div', {
          className: 'ks-p-avatar',
          style: { backgroundColor: c.avatarBg },
          text: c.customAvatar ? '' : c.monogram,
        }, [
          h('span', { className: `ks-p-presence${c.present ? ' is-online' : (!c.unavailable ? ' is-standby' : '')}` }),
        ]);
        if (c.customAvatar) avatar.style.backgroundImage = `url("${c.customAvatar}")`;
        return h('div', { className: 'ks-p-card' }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('div', { className: 'ks-p-row' }, [
              avatar,
              h('div', {}, [
                h('div', { text: `${c.name}${c.codename ? ` · ${c.codename}` : ''}`, style: { fontWeight: '600', fontSize: '14px' } }),
                h('div', { className: 'ks-p-muted', text: `${c.faction || '旅人'}｜${c.affectionStage}(${c.affection})｜${c.trustStage}${c.currentForm ? `｜${c.currentForm}` : ''}` }),
              ]),
            ]),
          ]),
          h('div', { className: 'ks-p-row' }, [
            h('button', {
              className: 'ks-p-btn',
              text: '💬 发消息',
              onClick: () => {
                const dm = ensureDmThread(c.id, stat);
                uiState.activeApp = 'messages';
                uiState.openChatKey = dm.chatKey;
                markThreadRead(dm.chatKey);
                renderPhone();
              },
            }),
            h('button', {
              className: 'ks-p-btn is-ghost',
              text: '📄 档案',
              onClick: () => { uiState.inspectContactId = c.id; renderPhone(); },
            }),
          ]),
        ]);
      }),
    ]);

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('通讯录'),
      scroll,
    ]);
  }

  // --- App 3: Forum & Moments UI ---
  function renderForumApp(stat) {
    const wId = getActiveWorkId(stat);
    seedWorldForumData(wId);
    const { boards } = getRegistryForumData(wId, uiState.forumCrossWorld);
    const scroll = h('div', { className: 'ks-p-scroll' });

    scroll.appendChild(h('div', { className: 'ks-p-row-between' }, [
      h('div', { className: 'ks-p-tabs' }, [
        h('button', { className: `ks-p-tab${uiState.forumTab === 'forum' ? ' is-active' : ''}`, text: '社区论坛', onClick: () => { uiState.forumTab = 'forum'; renderPhone(); } }),
        h('button', { className: `ks-p-tab${uiState.forumTab === 'moments' ? ' is-active' : ''}`, text: '朋友圈', onClick: () => { uiState.forumTab = 'moments'; renderPhone(); } }),
      ]),
      h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: `ks-p-tab${uiState.forumCrossWorld ? ' is-active' : ''}`,
          text: uiState.forumCrossWorld ? '🌐 跨界' : '📍 本界',
          onClick: () => { uiState.forumCrossWorld = !uiState.forumCrossWorld; renderPhone(); },
        }),
        h('button', {
          className: 'ks-p-btn',
          text: uiState.forumTab === 'forum' ? '+ 发帖' : '+ 动态',
          onClick: () => { uiState.showPostComposer = !uiState.showPostComposer; renderPhone(); },
        }),
      ]),
    ]));

    if (uiState.showPostComposer) {
      let titleVal = '';
      let bodyVal = '';
      let boardVal = boards[0]?.id || 'general';
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: uiState.forumTab === 'forum' ? '发布新帖' : '发布朋友圈动态' }),
        uiState.forumTab === 'forum'
          ? h('select', { className: 'ks-p-select', onChange: e => { boardVal = e.target.value; } }, boards.map(b => h('option', { value: b.id, text: b.name })))
          : null,
        uiState.forumTab === 'forum'
          ? h('input', { className: 'ks-p-input', placeholder: '帖子标题', onInput: e => { titleVal = e.target.value; } })
          : null,
        h('textarea', { className: 'ks-p-textarea', placeholder: '写点什么…', onInput: e => { bodyVal = e.target.value; } }),
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn',
            text: '发布',
            onClick: () => {
              const res = uiState.forumTab === 'forum'
                ? createForumPost({ boardId: boardVal, title: titleVal, body: bodyVal })
                : createMoment({ body: bodyVal });
              if (!res.ok) { showToast(res.error, true); return; }
              uiState.showPostComposer = false;
              renderPhone();
            },
          }),
          h('button', { className: 'ks-p-btn is-ghost', text: '取消', onClick: () => { uiState.showPostComposer = false; renderPhone(); } }),
        ]),
      ]));
    }

    if (uiState.forumTab === 'forum') {
      scroll.appendChild(h('div', { className: 'ks-p-tabs' }, [
        h('button', { className: `ks-p-tab${uiState.forumBoardFilter === 'all' ? ' is-active' : ''}`, text: '全部版块', onClick: () => { uiState.forumBoardFilter = 'all'; renderPhone(); } }),
        ...boards.map(b => h('button', {
          className: `ks-p-tab${uiState.forumBoardFilter === b.id ? ' is-active' : ''}`,
          text: b.name,
          onClick: () => { uiState.forumBoardFilter = b.id; renderPhone(); },
        })),
      ]));

      const posts = (phoneState.forum.posts || []).filter(p => {
        if (!uiState.forumCrossWorld && p.workId && p.workId !== wId) return false;
        if (uiState.forumBoardFilter !== 'all' && p.boardId !== uiState.forumBoardFilter) return false;
        return true;
      });
      posts.forEach(p => {
        let cmtVal = '';
        scroll.appendChild(h('div', { className: 'ks-p-card' }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('span', { className: 'ks-p-pill is-accent', text: p.boardName || '广场闲聊' }),
            h('span', { className: 'ks-p-muted', text: `${p.author} · ${formatShortClock(p.createdAt)}` }),
          ]),
          h('strong', { text: p.title, style: { fontSize: '14px' } }),
          h('div', { text: p.body, style: { fontSize: '13px', lineHeight: '1.45' } }),
          h('div', { className: 'ks-p-row' }, [
            h('button', { className: 'ks-p-icon-btn', text: `${p.liked ? '❤️' : '🤍'} ${p.likes}`, onClick: () => likeForumItem('forum', p.id) }),
            h('button', {
              className: 'ks-p-icon-btn',
              text: '✨ 伙伴回复',
              onClick: async () => {
                const contact = getMergedContacts(stat)[0];
                const res = await callPhoneLlm({
                  systemPrompt: `你是角色「${contact?.name || '同伴'}」，请在社区帖子下简短评论1句。`,
                  userPrompt: `帖子《${p.title}》：${p.body}`,
                  contact,
                  kind: 'forum_comment',
                  postTitle: p.title,
                });
                if (res.text) commentForumItem('forum', p.id, res.text, contact?.name || '同伴');
              },
            }),
          ]),
          ...(p.comments || []).map(c => h('div', { className: 'ks-p-muted', text: `💬 ${c.author}：${c.text}` })),
          h('div', { className: 'ks-p-row' }, [
            h('div', { style: { flex: '1' } }, [h('input', { className: 'ks-p-input', placeholder: '写一条评论…', onInput: e => { cmtVal = e.target.value; } })]),
            h('button', { className: 'ks-p-btn is-ghost', text: '评论', onClick: () => { if (cmtVal.trim()) commentForumItem('forum', p.id, cmtVal); } }),
          ]),
        ]));
      });
    } else {
      const moments = (phoneState.forum.moments || []).filter(m => uiState.forumCrossWorld || !m.workId || m.workId === wId);
      moments.forEach(m => {
        let cmtVal = '';
        scroll.appendChild(h('div', { className: 'ks-p-card' }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('strong', { text: m.author }),
            h('span', { className: 'ks-p-muted', text: formatShortClock(m.createdAt) }),
          ]),
          h('div', { text: m.body, style: { fontSize: '13px', lineHeight: '1.5' } }),
          m.location ? h('div', { className: 'ks-p-muted', text: `📍 ${m.location}` }) : null,
          h('div', { className: 'ks-p-row' }, [
            h('button', { className: 'ks-p-icon-btn', text: `${m.liked ? '❤️' : '🤍'} ${m.likes}`, onClick: () => likeForumItem('moment', m.id) }),
          ]),
          ...(m.comments || []).map(c => h('div', { className: 'ks-p-muted', text: `💬 ${c.author}：${c.text}` })),
          h('div', { className: 'ks-p-row' }, [
            h('div', { style: { flex: '1' } }, [h('input', { className: 'ks-p-input', placeholder: '回复动态…', onInput: e => { cmtVal = e.target.value; } })]),
            h('button', { className: 'ks-p-btn is-ghost', text: '回复', onClick: () => { if (cmtVal.trim()) commentForumItem('moment', m.id, cmtVal); } }),
          ]),
        ]));
      });
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('社区论坛与朋友圈'),
      scroll,
    ]);
  }

  // --- App 4: Bounty Board UI ---
  function renderBountyApp(stat) {
    const all = getBounties(getActiveWorkId(stat));
    const list = all.filter(b => {
      if (uiState.bountyTab === 'available') return b.status === 'available';
      if (uiState.bountyTab === 'active') return b.status === 'active' || b.status === 'completed';
      return b.status === 'claimed';
    });

    const scroll = h('div', { className: 'ks-p-scroll' }, [
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'available', label: '可接委托' },
        { k: 'active', label: '进行中 / 待领奖' },
        { k: 'claimed', label: '已领奖' },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.bountyTab === t.k ? ' is-active' : ''}`,
        text: t.label,
        onClick: () => { uiState.bountyTab = t.k; renderPhone(); },
      }))),
      ...(list.length ? list.map(b => h('div', { className: 'ks-p-card' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: b.title }),
          h('span', { className: 'ks-p-pill is-gold', text: b.difficulty }),
        ]),
        h('div', { className: 'ks-p-muted', text: b.description }),
        h('div', { className: 'ks-p-row-between' }, [
          h('span', { className: 'ks-p-pill is-accent', text: `奖励：${b.reward?.label || ''}` }),
          b.status === 'available'
            ? h('button', { className: 'ks-p-btn', text: '接取委托', onClick: () => acceptBounty(b.id) })
            : (b.status === 'active' || b.status === 'completed'
              ? h('button', { className: 'ks-p-btn is-amber', text: b.status === 'completed' ? '🎉 领取奖励' : '标记完成并领奖', onClick: () => claimBountyReward(b.id) })
              : h('span', { className: 'ks-p-muted', text: '✅ 已领奖' })),
        ]),
      ])) : [h('div', { className: 'ks-p-card ks-p-muted', text: '当前分类暂无委托条目。' })]),
    ]);

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('委托板'),
      scroll,
    ]);
  }

  // --- App 5: Gacha / 奇趣盲盒 UI (+ Visual Probability Tuning Panel) ---
  function renderGachaApp(stat) {
    const pools = getRegistryGachaPools(getActiveWorkId(stat));
    const pool = getActiveGachaPool(uiState.gachaPoolId || pools[0]?.id);
    uiState.gachaPoolId = pool.id;
    const cur = resolveCurrency(pool.currency, stat);
    const bal = getWalletBalance(TX_PLAYER, cur.id, stat);
    const savedRates = getGachaRates(pool.id);
    if (!uiState.rateDraft || uiState.rateDraft.poolId !== pool.id) {
      uiState.rateDraft = { poolId: pool.id, SSR: savedRates.SSR, SR: savedRates.SR, R: savedRates.R };
    }
    const previewRates = normalizeGachaRates(uiState.rateDraft, pool.defaultWeights);

    const scroll = h('div', { className: 'ks-p-scroll' });

    scroll.appendChild(h('div', { className: 'ks-p-row-between' }, [
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'pull', label: '🎁 盲盒台' },
        { k: 'rates', label: '🎚️ 概率调节' },
        { k: 'history', label: `📜 记录 (${phoneState.gacha.history.length})` },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.gachaTab === t.k ? ' is-active' : ''}`,
        dataset: { ksGachaTab: t.k },
        text: t.label,
        onClick: () => { uiState.gachaTab = t.k; renderPhone(); },
      }))),
      h('span', { className: 'ks-p-pill is-gold', text: `${cur.name}: ${bal}` }),
    ]));

    if (uiState.gachaTab === 'rates') {
      const makeSliderRow = (tier, label, color) => {
        const val = Number(uiState.rateDraft[tier]) || 0;
        return h('div', { className: 'ks-p-card' }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('strong', { text: label, style: { color } }),
            h('span', { className: 'ks-p-pill', text: `权重 ${val} → 概率 ${previewRates.pct[tier]}%` }),
          ]),
          h('div', { className: 'ks-p-row' }, [
            h('input', {
              type: 'range',
              min: '0',
              max: '200',
              step: '1',
              value: String(Math.min(200, val)),
              style: { flex: '1' },
              dataset: { ksRateSlider: tier },
              onInput: e => { uiState.rateDraft[tier] = Number(e.target.value); renderPhone(); },
            }),
            h('input', {
              className: 'ks-p-input',
              type: 'number',
              min: '0',
              max: '1000',
              value: String(val),
              style: { width: '76px' },
              dataset: { ksRateInput: tier },
              onInput: e => { uiState.rateDraft[tier] = Number(e.target.value) || 0; renderPhone(); },
            }),
          ]),
        ]);
      };

      const bar = h('div', { className: 'ks-p-rate-bar' }, [
        h('div', { style: { width: `${previewRates.pct.SSR}%`, background: '#f59e0b' } }),
        h('div', { style: { width: `${previewRates.pct.SR}%`, background: '#a855f7' } }),
        h('div', { style: { width: `${previewRates.pct.R}%`, background: '#38bdf8' } }),
      ]);

      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: `可视化概率调节面板 · ${pool.name}` }),
        h('div', { className: 'ks-p-muted', text: `实时归一化：SSR ${previewRates.pct.SSR}% ｜ SR ${previewRates.pct.SR}% ｜ R ${previewRates.pct.R}%` }),
        bar,
      ]));
      scroll.appendChild(makeSliderRow('SSR', 'SSR（传说 / 角色）', '#fbbf24'));
      scroll.appendChild(makeSliderRow('SR', 'SR（稀有 / 精良）', '#c084fc'));
      scroll.appendChild(makeSliderRow('R', 'R（常规 / 补给）', '#38bdf8'));
      scroll.appendChild(h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-btn',
          dataset: { ksAction: 'save-gacha-rates' },
          text: '💾 保存概率',
          onClick: () => {
            saveGachaRates({ SSR: uiState.rateDraft.SSR, SR: uiState.rateDraft.SR, R: uiState.rateDraft.R }, pool.id);
          },
        }),
        h('button', {
          className: 'ks-p-btn is-ghost',
          dataset: { ksAction: 'reset-gacha-rates' },
          text: '↺ 恢复默认',
          onClick: () => {
            const res = resetGachaRates(pool.id);
            uiState.rateDraft = { poolId: pool.id, SSR: res.rates.SSR, SR: res.rates.SR, R: res.rates.R };
            renderPhone();
          },
        }),
      ]));
    } else if (uiState.gachaTab === 'history') {
      const hist = phoneState.gacha.history || [];
      if (!hist.length) {
        scroll.appendChild(h('div', { className: 'ks-p-card ks-p-muted', text: '暂无抽卡记录。' }));
      } else {
        hist.slice(0, 30).forEach(item => {
          scroll.appendChild(h('div', { className: 'ks-p-card' }, [
            h('div', { className: 'ks-p-row-between' }, [
              h('strong', { text: `[${item.rarity}] ${item.name}` }),
              h('span', { className: 'ks-p-muted', text: formatShortClock(item.time) }),
            ]),
            item.kind === 'character'
              ? h('div', { className: 'ks-p-row' }, [
                h('button', {
                  className: `ks-p-btn${item.deployed ? ' is-ghost' : ' is-amber'}`,
                  text: item.deployed ? '已部署（点击突破+1）' : '✨ 部署写入角色状态',
                  onClick: () => { deployGachaCharacter(item); },
                }),
              ])
              : null,
          ]));
        });
      }
    } else {
      // Pull stage
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: pool.name, style: { fontSize: '15px' } }),
          h('span', { className: 'ks-p-pill is-accent', text: `保底 ${phoneState.gacha.pity}/20` }),
        ]),
        h('div', { className: 'ks-p-muted', text: `当前概率：SSR ${savedRates.pct.SSR}% ｜ SR ${savedRates.pct.SR}% ｜ R ${savedRates.pct.R}%` }),
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn',
            dataset: { ksAction: 'gacha-pull-1' },
            text: `1连抽（${pool.cost} ${cur.name}）`,
            onClick: async () => {
              const res = await performGachaPull(1, { poolId: pool.id });
              if (!res.ok) showToast(res.error, true);
            },
          }),
          h('button', {
            className: 'ks-p-btn is-amber',
            dataset: { ksAction: 'gacha-pull-10' },
            text: `10连抽（${pool.tenCost} ${cur.name}）`,
            onClick: async () => {
              const res = await performGachaPull(10, { poolId: pool.id });
              if (!res.ok) showToast(res.error, true);
            },
          }),
        ]),
      ]));

      if (uiState.lastGachaPulls.length) {
        scroll.appendChild(h('strong', { text: '本次开盒结果', style: { fontSize: '13px' } }));
        uiState.lastGachaPulls.forEach(item => {
          const border = item.rarity === 'SSR' ? '#f59e0b' : (item.rarity === 'SR' ? '#a855f7' : 'rgba(148,163,184,0.25)');
          scroll.appendChild(h('div', { className: 'ks-p-card', style: { borderColor: border } }, [
            h('div', { className: 'ks-p-row-between' }, [
              h('strong', { text: `${item.rarity === 'SSR' ? '🌟' : item.rarity === 'SR' ? '💜' : '🔹'} [${item.rarity}] ${item.name}` }),
              h('span', { className: 'ks-p-pill', text: item.kind === 'character' ? '角色' : '道具' }),
            ]),
            item.desc ? h('div', { className: 'ks-p-muted', text: item.desc }) : null,
            item.kind === 'character'
              ? h('button', {
                className: 'ks-p-btn is-amber',
                text: item.deployed ? '✅ 已入队（再次部署突破）' : '✨ 部署到角色状态',
                onClick: () => { deployGachaCharacter(item); },
              })
              : null,
          ]));
        });
      }
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('奇趣盲盒 / 同调抽卡'),
      scroll,
    ]);
  }

  // --- App 6: Wallpaper & Dual Desktop UI ---
  function renderWallpaperApp() {
    const scroll = h('div', { className: 'ks-p-scroll' });

    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '内置无版权几何/渐变壁纸（6 款）' }),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' } }, WALLPAPER_PRESETS.map(p => {
        const active = wallpaperPrefs.mode === 'preset' && wallpaperPrefs.presetId === p.id;
        return h('button', {
          className: 'ks-p-card',
          style: {
            cursor: 'pointer',
            textAlign: 'left',
            backgroundImage: p.css,
            backgroundSize: p.bgSize || 'cover',
            borderColor: active ? '#38bdf8' : 'rgba(148,163,184,0.25)',
            minHeight: '66px',
          },
          onClick: () => {
            setWallpaper({ mode: 'preset', presetId: p.id });
            showToast(`已切换壁纸：${p.name}`);
          },
        }, [
          h('strong', { text: `${active ? '✓ ' : ''}${p.name}`, style: { fontSize: '12px', color: '#fff' } }),
          h('span', { text: p.desc, style: { fontSize: '10px', color: '#cbd5e1' } }),
        ]);
      })),
    ]));

    // Local file upload to IndexedDB
    const fileInput = h('input', {
      type: 'file',
      accept: 'image/png,image/jpeg,image/webp,image/gif',
      className: 'ks-p-input',
      onChange: async e => {
        const file = e.target?.files?.[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
          showToast('图片不能超过 4MB', true);
          return;
        }
        const ReaderCtor = HOST.FileReader || globalThis.FileReader;
        if (typeof ReaderCtor !== 'function') {
          showToast('当前环境不支持读取本地图片', true);
          return;
        }
        const reader = new ReaderCtor();
        reader.onload = async () => {
          const dataUrl = sanitizeImageUrl(reader.result);
          if (!dataUrl) {
            showToast('图片格式校验失败（仅允许 PNG/JPG/WEBP/GIF）', true);
            return;
          }
          await saveVisualAsset(wallpaperPrefs.customKey, dataUrl);
          wallpaperPrefs.mode = 'custom';
          wallpaperPrefs.customPreviewUrl = dataUrl;
          saveWallpaperPrefs();
          showToast('已保存自定义本地壁纸（IDB 本地存储）');
          renderPhone();
        };
        reader.readAsDataURL(file);
      },
    });

    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '本地自定义壁纸（仅存本机 IDB，无外链）' }),
      fileInput,
      wallpaperPrefs.mode === 'custom'
        ? h('button', {
          className: 'ks-p-btn is-danger',
          text: '清除自定义壁纸',
          onClick: async () => {
            await deleteVisualAsset(wallpaperPrefs.customKey);
            wallpaperPrefs.mode = 'preset';
            wallpaperPrefs.customPreviewUrl = '';
            saveWallpaperPrefs();
            showToast('已恢复默认预设壁纸');
            renderPhone();
          },
        })
        : null,
    ]));

    // Dual Desktop Layout Customization
    const page2Enabled = wallpaperPrefs.desktopLayout.page2Enabled !== false;
    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '双桌面分页布局' }),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '13px' } }, [
        h('input', {
          type: 'checkbox',
          checked: page2Enabled,
          onChange: e => {
            wallpaperPrefs.desktopLayout.page2Enabled = Boolean(e.target.checked);
            if (!wallpaperPrefs.desktopLayout.page2Enabled) uiState.desktopPage = 0;
            saveWallpaperPrefs();
            renderPhone();
          },
        }),
        h('span', { text: '启用双桌面分页（关闭则全部应用合一页显示）' }),
      ]),
      ...APP_CATALOG.map(app => {
        const curPage = wallpaperPrefs.desktopLayout.appPages[app.id] ?? app.defaultPage;
        return h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
          h('span', { text: `${app.icon} ${app.name}` }),
          h('div', { className: 'ks-p-row' }, [
            h('button', {
              className: `ks-p-tab${curPage === 0 ? ' is-active' : ''}`,
              text: '第 1 页',
              onClick: () => setAppDesktopPage(app.id, 0),
            }),
            h('button', {
              className: `ks-p-tab${curPage === 1 ? ' is-active' : ''}`,
              text: '第 2 页',
              onClick: () => setAppDesktopPage(app.id, 1),
            }),
          ]),
        ]);
      }),
    ]));

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('壁纸与双桌面'),
      scroll,
    ]);
  }

  // --- App 7: Settings UI (3-Mode LLM Driver + Security Warning + D-01 Digest) ---
  function renderSettingsApp() {
    const scroll = h('div', { className: 'ks-p-scroll' });
    let epDraft = phoneSettings.customEndpoint || '';
    let modelDraft = phoneSettings.customModel || '';
    let keyDraft = phoneSettings.customApiKey || '';

    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '3 模式 LLM 驱动切换' }),
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'host', label: '① 跟随酒馆预设' },
        { k: 'custom', label: '② 自定义副 API' },
        { k: 'offline', label: '③ 离线本地回复' },
      ].map(m => h('button', {
        className: `ks-p-tab${phoneSettings.llmMode === m.k ? ' is-active' : ''}`,
        dataset: { ksLlmMode: m.k },
        text: m.label,
        onClick: () => {
          saveSettings({ llmMode: m.k });
          showToast(`已切换驱动模式：${m.label}`);
          renderPhone();
        },
      }))),
      h('div', {
        className: 'ks-p-muted',
        text: phoneSettings.llmMode === 'host'
          ? '通过 Tavern Helper generateRaw / generate 跟随酒馆当前 API 与预设（若接口不可用则自动降级离线回复）。'
          : (phoneSettings.llmMode === 'custom'
            ? '使用 OpenAI 兼容接口独立驱动终端回复，不影响主线上下文。'
            : '零外部网络请求，使用内置角色模板即时回复，适合断网体验或自动化测试。'),
      }),
    ]));

    if (phoneSettings.llmMode === 'custom') {
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: '自定义 OpenAI 兼容接口配置' }),
        h('div', { className: 'ks-p-warn', text: '⚠️ 安全提示：自定义 API 密钥仅保存在当前浏览器的本地存储（localStorage）中，绝不会写入酒馆全局 settings.json 或导出到备份文件。请勿在公共电脑、共享浏览器或公开录屏中保存明文密钥。仅允许 https:// 或 http://localhost / http://127.0.0.1 地址。' }),
        h('input', {
          className: 'ks-p-input',
          placeholder: 'Endpoint URL（仅限 https:// 或 http://localhost）',
          value: epDraft,
          onInput: e => { epDraft = e.target.value; },
        }),
        h('input', {
          className: 'ks-p-input',
          placeholder: '模型名称（例如 gpt-4o-mini / deepseek-chat）',
          value: modelDraft,
          onInput: e => { modelDraft = e.target.value; },
        }),
        h('input', {
          className: 'ks-p-input',
          type: 'password',
          placeholder: 'API Key（可选，仅存本机）',
          value: keyDraft,
          onInput: e => { keyDraft = e.target.value; },
        }),
        h('button', {
          className: 'ks-p-btn',
          text: '保存自定义接口',
          onClick: () => {
            const res = saveSettings({ customEndpoint: epDraft, customModel: modelDraft, customApiKey: keyDraft });
            if (!res.ok) showToast(res.error, true);
            else showToast('已保存自定义副 API 配置（本地安全存储）');
          },
        }),
      ]));
    }

    // Context digest & Sync switches
    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '上下文摘要与同步选项' }),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px' } }, [
        h('input', {
          type: 'checkbox',
          checked: phoneSettings.injectWorldbookDigest,
          onChange: e => { saveSettings({ injectWorldbookDigest: Boolean(e.target.checked) }); },
        }),
        h('span', { text: '注入当前激活世界书摘要（调用控制台 D-01 接口）' }),
      ]),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px' } }, [
        h('input', {
          type: 'checkbox',
          checked: phoneSettings.autoSyncToStory,
          onChange: e => { saveSettings({ autoSyncToStory: Boolean(e.target.checked) }); },
        }),
        h('span', { text: '允许双向主线同步（写入待处理事件 / 解析剧情标签）' }),
      ]),
      h('button', {
        className: 'ks-p-btn is-ghost',
        text: '🔍 预览激活世界书摘要',
        onClick: async () => {
          const d = await getActiveWorldbookDigest();
          uiState.worldbookDigestPreview = d || '（当前未检测到激活的世界书正文条目）';
          renderPhone();
        },
      }),
      uiState.worldbookDigestPreview
        ? h('div', { className: 'ks-p-muted', style: { whiteSpace: 'pre-wrap', fontSize: '11px' }, text: uiState.worldbookDigestPreview })
        : null,
    ]));

    // Data management
    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: '数据备份与维护' }),
      h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-btn is-ghost',
          text: '📤 导出备份 JSON（不含密钥）',
          onClick: () => {
            const json = exportBackupJson();
            try {
              const nav = HOST.navigator || globalThis.navigator;
              if (nav?.clipboard?.writeText) nav.clipboard.writeText(json);
            } catch {}
            showToast(`已生成终端 JSON 备份（${json.length} 字节，已脱敏）`);
          },
        }),
        h('button', {
          className: 'ks-p-btn is-danger',
          text: '🗑 重置本局终端',
          onClick: () => {
            resetPhoneState();
            showToast('已重置本局奇趣终端数据');
          },
        }),
      ]),
    ]));

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('终端设置'),
      scroll,
    ]);
  }

  // =========================================================================
  // 18. OVERLAY MOUNT, FLOATING FAB & NAVIGATION
  // =========================================================================
  function renderPhone() {
    if (!DOC || !DOC.body) return;
    if (!phoneState) loadPhoneState();
    ensureStyleInjected();

    let overlay = DOC.getElementById?.(OVERLAY_ID);
    if (!uiState.open) {
      if (overlay) removeEl(overlay);
      return;
    }

    if (!overlay) {
      overlay = h('div', { id: OVERLAY_ID, dataset: { activeApp: uiState.activeApp } });
      overlay.addEventListener('click', e => {
        if (e.target === overlay) closePhone();
      });
      DOC.body.appendChild(overlay);
    } else if (overlay.dataset) {
      overlay.dataset.activeApp = uiState.activeApp;
    } else {
      overlay.setAttribute?.('data-active-app', uiState.activeApp);
    }

    clearEl(overlay);
    const stat = getLiveStatData();

    let bodyNode;
    switch (uiState.activeApp) {
      case 'messages': bodyNode = renderMessagesApp(stat); break;
      case 'contacts': bodyNode = renderContactsApp(stat); break;
      case 'forum': bodyNode = renderForumApp(stat); break;
      case 'bounty': bodyNode = renderBountyApp(stat); break;
      case 'gacha': bodyNode = renderGachaApp(stat); break;
      case 'wallpaper': bodyNode = renderWallpaperApp(); break;
      case 'settings': bodyNode = renderSettingsApp(); break;
      default: bodyNode = renderHome(stat); break;
    }

    const footerNav = uiState.activeApp !== 'home'
      ? h('div', { className: 'ks-p-footer-nav' }, [
        h('button', {
          className: 'ks-p-icon-btn',
          text: '━━ 返回双桌面 ━━',
          onClick: () => switchApp('home'),
        }),
      ])
      : null;

    const device = h('div', { className: 'ks-p-device' }, [
      renderStatusBar(stat),
      h('div', { className: 'ks-p-body' }, [bodyNode]),
      footerNav,
      uiState.toastText ? h('div', { className: `ks-p-toast${uiState.toastErr ? ' is-err' : ''}`, text: uiState.toastText }) : null,
    ]);

    overlay.appendChild(device);
  }

  function updateFabBadge() {
    if (!DOC) return;
    const fab = DOC.getElementById?.(FAB_ID);
    if (!fab) return;
    const unread = getUnreadCount();
    const oldBadge = fab.querySelector?.('.ks-p-fab-badge');
    if (oldBadge) removeEl(oldBadge);
    if (unread > 0) {
      fab.appendChild(h('span', { className: 'ks-p-fab-badge', text: String(unread > 99 ? '99+' : unread) }));
    }
  }

  function mountFab() {
    if (!DOC || !DOC.body) return;
    ensureStyleInjected();
    if (DOC.getElementById?.(FAB_ID)) {
      updateFabBadge();
      return;
    }
    const fab = h('button', {
      id: FAB_ID,
      type: 'button',
      title: '打开奇趣终端（小手机）',
      onClick: () => togglePhone(),
    }, [
      h('span', { text: '📱' }),
      h('span', { text: BUTTON_LABEL }),
    ]);
    DOC.body.appendChild(fab);
    updateFabBadge();
  }

  function openPhone(appId = '') {
    if (!phoneState) loadPhoneState();
    uiState.open = true;
    if (appId && (appId === 'home' || APP_CATALOG.some(a => a.id === appId))) {
      uiState.activeApp = appId;
    }
    renderPhone();
    return { ok: true, open: true, activeApp: uiState.activeApp };
  }

  function closePhone() {
    uiState.open = false;
    const overlay = DOC?.getElementById?.(OVERLAY_ID);
    if (overlay) removeEl(overlay);
    return { ok: true, open: false };
  }

  function togglePhone(appId = '') {
    if (uiState.open && (!appId || appId === uiState.activeApp)) {
      return closePhone();
    }
    return openPhone(appId || uiState.activeApp || 'home');
  }

  function switchApp(appId = 'home') {
    const valid = appId === 'home' || APP_CATALOG.some(a => a.id === appId);
    if (!valid) return { ok: false, error: `未知应用：${appId}` };
    uiState.activeApp = appId;
    if (appId !== 'messages') uiState.openChatKey = '';
    if (appId !== 'contacts') uiState.inspectContactId = '';
    if (uiState.open) renderPhone();
    return { ok: true, activeApp: uiState.activeApp };
  }

  function setDesktopPage(page) {
    uiState.desktopPage = page === 1 ? 1 : 0;
    wallpaperPrefs.desktopLayout.defaultPage = uiState.desktopPage;
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, desktopPage: uiState.desktopPage };
  }

  function setAppDesktopPage(appId, page) {
    if (!APP_CATALOG.some(a => a.id === appId)) return { ok: false, error: '无效应用 ID' };
    wallpaperPrefs.desktopLayout.appPages[appId] = page === 1 ? 1 : 0;
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, appId, page: wallpaperPrefs.desktopLayout.appPages[appId] };
  }

  function setWallpaper(spec = {}) {
    if (spec.mode === 'custom' && spec.url) {
      const safe = sanitizeImageUrl(spec.url);
      if (!safe) return { ok: false, error: '壁纸地址不安全或格式不支持' };
      wallpaperPrefs.mode = 'custom';
      wallpaperPrefs.customPreviewUrl = safe;
    } else {
      const pid = WALLPAPER_PRESETS.some(p => p.id === spec.presetId) ? spec.presetId : WALLPAPER_PRESETS[0].id;
      wallpaperPrefs.mode = 'preset';
      wallpaperPrefs.presetId = pid;
    }
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, wallpaper: { mode: wallpaperPrefs.mode, presetId: wallpaperPrefs.presetId } };
  }

  function exportBackupJson() {
    if (!phoneState) loadPhoneState();
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: VERSION,
      phoneState,
      wallpaper: { mode: wallpaperPrefs.mode, presetId: wallpaperPrefs.presetId, desktopLayout: wallpaperPrefs.desktopLayout },
      settings: getPublicSettings(), // Redacted: NEVER includes raw customApiKey
    }, null, 2);
  }

  function resetPhoneState() {
    phoneState = createEmptyPhoneState();
    seedWorldForumData();
    seedWorldBounties();
    savePhoneState();
    emitUnreadIfChanged(true);
    if (uiState.open) renderPhone();
    return { ok: true };
  }

  // =========================================================================
  // 19. TAVERN HELPER BUTTON, SLASH COMMAND, EVENTS & LIFECYCLE DESTROY()
  // =========================================================================
  function registerPhoneButton() {
    try {
      const onEvt = typeof eventOn === 'function' ? eventOn : (HOST.eventOn || globalThis.eventOn);
      const getBtnEvt = typeof getButtonEvent === 'function' ? getButtonEvent : (HOST.getButtonEvent || globalThis.getButtonEvent);
      const onBtn = typeof eventOnButton === 'function' ? eventOnButton : (HOST.eventOnButton || globalThis.eventOnButton);
      if (typeof onEvt === 'function' && typeof getBtnEvt === 'function') {
        const d = onEvt(getBtnEvt(BUTTON_LABEL), () => togglePhone());
        if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
      } else if (typeof onBtn === 'function') {
        const d = onBtn(BUTTON_LABEL, () => togglePhone());
        if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
      }
    } catch {}
  }

  function registerPhoneSlashCommand() {
    try {
      const ctx = liveContext();
      if (ctx?.SlashCommandParser?.addCommandObject && ctx?.SlashCommand?.fromProps) {
        ctx.SlashCommandParser.addCommandObject(ctx.SlashCommand.fromProps({
          name: 'ks-phone',
          aliases: ['ks-gacha', 'ks-terminal'],
          callback: (_args, value) => {
            const v = safeText(value).trim().toLowerCase();
            const map = {
              messages: 'messages', msg: 'messages', 消息: 'messages',
              contacts: 'contacts', 通讯录: 'contacts',
              forum: 'forum', 论坛: 'forum', 朋友圈: 'forum',
              bounty: 'bounty', 委托: 'bounty',
              gacha: 'gacha', 盲盒: 'gacha', 抽卡: 'gacha',
              wallpaper: 'wallpaper', 壁纸: 'wallpaper',
              settings: 'settings', 设置: 'settings',
            };
            openPhone(map[v] || 'home');
            return '';
          },
          helpString: '打开或切换健达奇趣蛋便携终端（奇趣终端 / 7 应用小手机）',
        }));
      }
    } catch {}
  }

  function bindRuntimeEvents() {
    const events = (typeof tavern_events !== 'undefined' ? tavern_events : null)
      || HOST.tavern_events
      || globalThis.tavern_events
      || null;
    const onEvt = typeof eventOn === 'function' ? eventOn : (HOST.eventOn || globalThis.eventOn);
    if (typeof onEvt === 'function' && events) {
      const bind = (evt, fn) => {
        if (!evt) return;
        try {
          const d = onEvt(evt, fn);
          if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
        } catch {}
      };
      bind(events.CHAT_CHANGED, () => {
        phoneState = null;
        uiState.openChatKey = '';
        uiState.inspectContactId = '';
        loadPhoneState();
        reconcileStoryTags();
        emitUnreadIfChanged(true);
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_RECEIVED, () => {
        reconcileStoryTags();
        if (uiState.open) renderPhone();
      });
      bind(events.GENERATION_ENDED, () => {
        reconcileStoryTags();
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_SWIPED, () => {
        reconcileStoryTags();
        if (uiState.open) renderPhone();
      });
    }

    const onKeyDown = e => {
      if (e?.key === 'Escape' && uiState.open) {
        try { e.preventDefault?.(); } catch {}
        if (uiState.openChatKey) {
          uiState.openChatKey = '';
          renderPhone();
        } else if (uiState.activeApp !== 'home') {
          switchApp('home');
        } else {
          closePhone();
        }
      }
    };
    if (DOC && typeof DOC.addEventListener === 'function') {
      DOC.addEventListener('keydown', onKeyDown);
      disposers.push(() => { try { DOC.removeEventListener('keydown', onKeyDown); } catch {} });
    }

    const onStateUpdated = () => {
      if (uiState.open) renderPhone();
    };
    if (HOST && typeof HOST.addEventListener === 'function') {
      HOST.addEventListener('ks:state-updated', onStateUpdated);
      HOST.addEventListener('ks:form-changed', onStateUpdated);
      disposers.push(() => {
        try {
          HOST.removeEventListener('ks:state-updated', onStateUpdated);
          HOST.removeEventListener('ks:form-changed', onStateUpdated);
        } catch {}
      });
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', destroy);
      window.addEventListener('unload', destroy);
      disposers.push(() => {
        try {
          window.removeEventListener('pagehide', destroy);
          window.removeEventListener('unload', destroy);
        } catch {}
      });
    }
  }

  let isDestroyed = false;

  function destroy() {
    if (isDestroyed) return;
    isDestroyed = true;
    uiState.open = false;

    if (toastTimer) {
      hostClearTimeout(toastTimer);
      toastTimer = null;
    }
    while (bootTimers.length) {
      hostClearTimeout(bootTimers.pop());
    }
    while (disposers.length) {
      try { disposers.pop()?.(); } catch {}
    }

    uninstallFetchToolUnwrapBridge();

    try { removeEl(DOC?.getElementById?.(OVERLAY_ID)); } catch {}
    try { removeEl(DOC?.getElementById?.(FAB_ID)); } catch {}
    try { removeEl(DOC?.getElementById?.(STYLE_ID)); } catch {}
  }

  // Bootstrap
  installFetchToolUnwrapBridge();
  loadPhoneState();
  reconcileStoryTags();
  registerPhoneButton();
  registerPhoneSlashCommand();
  bindRuntimeEvents();
  mountFab();
  emitUnreadIfChanged(true);

  // Hydrate custom IDB wallpaper asynchronously if configured
  if (wallpaperPrefs.mode === 'custom') {
    loadVisualAsset(wallpaperPrefs.customKey).then(url => {
      if (!isDestroyed && url) {
        wallpaperPrefs.customPreviewUrl = url;
        if (uiState.open) renderPhone();
      }
    }).catch(() => {});
  }

  // =========================================================================
  // 20. PUBLIC API ON HOST.__KS_PHONE__
  // =========================================================================
  HOST.__KS_PHONE__ = {
    version: VERSION,
    open: openPhone,
    openPhone,
    close: closePhone,
    closePhone,
    toggle: togglePhone,
    togglePhone,
    switchApp,
    getState: () => {
      if (!phoneState) loadPhoneState();
      return {
        ...deepClone(phoneState),
        open: uiState.open,
        activeApp: uiState.activeApp,
        desktopPage: uiState.desktopPage,
        llmMode: phoneSettings.llmMode,
        unreadCount: getUnreadCount(),
      };
    },
    reloadState: () => {
      phoneSettings = loadSettings();
      wallpaperPrefs = loadWallpaperPrefs();
      loadPhoneState();
      if (uiState.open) renderPhone();
      return HOST.__KS_PHONE__.getState();
    },
    // App 1: Messages
    sendMessage,
    sendSticker,
    createGroupChat,
    setThreadDraft,
    setThreadMemory,
    sendTransfer,
    acceptTransfer,
    refundTransfer,
    settleTransfer,
    triggerProactiveMessage,
    syncThreadToStory,
    pushPhoneSyncToStory,
    getUnreadCount,
    getStickers: () => BUILTIN_STICKERS,
    // App 2: Contacts
    getContacts: () => getMergedContacts(),
    // App 3: Forum & Moments
    createForumPost,
    createMoment,
    likeForumItem,
    commentForumItem,
    // App 4: Bounty
    getBounties,
    acceptBounty,
    claimBountyReward,
    // App 5: Gacha & Visual Probability Tuning
    getGachaPools: () => getRegistryGachaPools(),
    getGachaRates,
    saveGachaRates,
    resetGachaRates,
    performGachaPull,
    deployGachaCharacter,
    // App 6: Wallpaper & Dual Desktop
    getWallpapers: () => WALLPAPER_PRESETS,
    setWallpaper,
    setDesktopPage,
    setAppDesktopPage,
    // App 7: Settings & Worldbook Digest
    getSettings: getPublicSettings,
    saveSettings,
    getActiveWorldbookDigest,
    exportBackupJson,
    resetPhoneState,
    reconcileStoryTags,
    // Sanitizers & Lifecycle
    sanitizeImageUrl,
    sanitizeApiEndpoint,
    destroy,
  };
})().catch(error => {
  console.error('[KinderSurprise] Phone terminal bootstrap failed', error);
});
