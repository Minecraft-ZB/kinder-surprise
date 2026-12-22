(async () => {
  'use strict';

  const HOST = typeof window !== 'undefined' && window.parent && window.parent !== window
    ? window.parent
    : (typeof window !== 'undefined' ? window : globalThis);
  const DOC = HOST.document || (typeof document !== 'undefined' ? document : null);

  /* __KS_INJECT_REGISTRY__ */
  /* __KS_INJECT_MVU_BRIDGE__ */
  /* __KS_INJECT_CHAR_PARSER__ */
  /* __KS_INJECT_STATUS_SHELL__ */

  // =========================================================================
  // 0. Hot-Reload Guard & Safe Runtime Fallbacks
  // =========================================================================
  if (HOST.__KS_CONSOLE__ && typeof HOST.__KS_CONSOLE__.destroy === 'function') {
    try { HOST.__KS_CONSOLE__.destroy(); } catch {}
  }

  const KS_CONSOLE_VERSION = '0.1.0';
  const STORAGE_PREFIX = 'kinder-surprise:';
  const SETTINGS_KEY = `${STORAGE_PREFIX}console:v1`;
  const VISUAL_CONFIG_KEY = `${STORAGE_PREFIX}visuals:v1`;
  const VISUAL_LOCAL_INDEX_KEY = `${STORAGE_PREFIX}visuals-local:v1`;
  const WB_CTRL_KEY = `${STORAGE_PREFIX}wb-ctrl:v1`;
  const PLOT_BACKUP_KEY = `${STORAGE_PREFIX}plot-backup:v1`;
  const TRANS_PROMPT_KEY = `${STORAGE_PREFIX}trans-prompt:v1`;
  const TRANS_PROMPT_INJECT_ID = '_ks_trans_prompt';
  const VISUAL_IDB_NAME = 'ks_custom_visuals_db_v1';
  const VISUAL_IDB_STORE = 'images';

  const STYLE_ID = 'ks-console-style';
  const OVERLAY_ID = 'ks-console-overlay';
  const POPOVER_ID = 'ks-micro-edit-popover';
  const REGEX_TOAST_ID = 'ks-regex-hint-toast';
  const STATUS_ROOT_SELECTOR = '[data-ks-status="1"], .ks-status-root, .custom-ks-status-root';

  const ATTITUDE_FORMAT_RE = /^称呼：[^；\n]+；语气：[^；\n]+；行为：[^；\n]+；边界：[^；\n]+；变化原因：[^；\n]+$/;
  const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const DEFAULT_AFFECTION_STAGES = Object.freeze([
    { min: -100, max: -80, name: '死敌', attitude: '称呼：连名带姓冷斥；语气：冰冷决绝；行为：蓄意敌对与防备；边界：拒绝任何私下接触；变化原因：积怨已深' },
    { min: -79, max: -50, name: '敌视', attitude: '称呼：生硬冷漠称呼；语气：尖锐疏离；行为：刻意回避并警惕动向；边界：只保留必要交涉；变化原因：矛盾未解' },
    { min: -49, max: -20, name: '厌恶', attitude: '称呼：公事公办；语气：不耐与敷衍；行为：减少交流与合作；边界：禁止越界打探；变化原因：印象欠佳' },
    { min: -19, max: -1, name: '冷淡', attitude: '称呼：礼貌疏远称呼；语气：克制平淡；行为：保持礼节距离；边界：仅限任务与表层往来；变化原因：尚存戒心' },
    { min: 0, max: 14, name: '陌生', attitude: '称呼：标准礼貌称呼；语气：平稳客气；行为：按常规礼节回应；边界：不主动透露私事；变化原因：初次相识' },
    { min: 15, max: 29, name: '熟识', attitude: '称呼：自然呼名；语气：轻松温和；行为：愿意搭话与顺手相助；边界：保留核心私密防线；变化原因：相处渐熟' },
    { min: 30, max: 49, name: '友好', attitude: '称呼：亲切直呼名字；语气：明朗友善；行为：主动分享近况并配合行动；边界：适度亲近但有分寸；变化原因：建立起良好默契' },
    { min: 50, max: 69, name: '信赖', attitude: '称呼：熟稔昵称或名字；语气：坦诚柔软；行为：关键时刻优先护持并倾诉心事；边界：允许较近距离陪伴；变化原因：历经同行积累深厚好感' },
    { min: 70, max: 84, name: '心动', attitude: '称呼：带温情的亲近称呼；语气：含蓄关切而偏袒；行为：下意识留意对方安危与情绪；边界：默许亲密互动试探；变化原因：情愫悄然滋长' },
    { min: 85, max: 94, name: '深爱', attitude: '称呼：专属亲密称呼；语气：温柔笃定；行为：毫不犹豫站在身侧并主动表达爱意；边界：敞开心扉接受亲密关系；变化原因：心意相通情深意笃' },
    { min: 95, max: 100, name: '羁绊永恒', attitude: '称呼：最亲昵的专属爱称；语气：全然托付且炽热温柔；行为：视作生命同行者并事事相伴；边界：毫无保留身心信赖；变化原因：羁绊已臻圆满' },
  ]);
  const DEFAULT_TRUST_STAGES = Object.freeze([
    { min: 0, max: 19, name: '戒备' },
    { min: 20, max: 39, name: '观望' },
    { min: 40, max: 59, name: '认可' },
    { min: 60, max: 79, name: '信赖' },
    { min: 80, max: 94, name: '托付' },
    { min: 95, max: 100, name: '生死与共' },
  ]);
  const DEFAULT_DESIRE_STAGES = Object.freeze([
    { min: 0, max: 14, name: '平静' },
    { min: 15, max: 29, name: '微澜' },
    { min: 30, max: 49, name: '悸动' },
    { min: 50, max: 69, name: '迷醉' },
    { min: 70, max: 84, name: '炽热' },
    { min: 85, max: 94, name: '沉沦' },
    { min: 95, max: 100, name: '忘我' },
  ]);

  function createMinimalFallbackRegistry() {
    const demoWorld = {
      id: 'demo-hub',
      name: '奇趣试验场',
      shortName: '奇趣试验场',
      version: '奇趣试验场 / v0.1',
      tagline: '多世界通用沙盒验证中转站',
      themeColor: '#38bdf8',
      accentColor: '#f59e0b',
      defaultChapter: 1,
      maxChapters: 1,
      defaultLocation: { id: 'DEMO-LOC-001', name: '奇趣试验场-星穹中转站-迎宾广场' },
      defaultTime: '0001-01-01 08:00',
      chapters: [
        {
          num: 1,
          id: 'DEMO-C01',
          title: '第一章 初抵中转站',
          wbId: 100,
          defaultLocation: { id: 'DEMO-LOC-001', name: '奇趣试验场-星穹中转站-迎宾广场' },
          summary: '抵达跨界枢纽星穹中转站，熟悉同行伙伴、状态栏、任务与奇趣终端。',
        },
      ],
      currency: {
        primaryName: '奇趣点',
        primarySymbol: 'QP',
        specialCurrencies: [
          { id: 'star_coin', name: '星穹币', defaultAmount: 0 },
          { id: 'prism_shard', name: '棱镜碎片', defaultAmount: 0 },
          { id: 'wish_ticket', name: '奇趣盲盒券', defaultAmount: 10 },
        ],
      },
      characters: {},
    };
    return {
      meta: {
        cardName: 'KinderSurprise',
        version: '0.1.0',
        worldbookName: 'KinderSurprise',
        namespace: 'ks',
        defaultMoney: 1500,
      },
      worlds: { 'demo-hub': demoWorld },
      worldList: [demoWorld],
      characters: {},
      currencies: {
        star_coin: { id: 'star_coin', name: '星穹币', defaultAmount: 0 },
        prism_shard: { id: 'prism_shard', name: '棱镜碎片', defaultAmount: 0 },
        wish_ticket: { id: 'wish_ticket', name: '奇趣盲盒券', defaultAmount: 10 },
      },
      affectionStages: DEFAULT_AFFECTION_STAGES,
      trustStages: DEFAULT_TRUST_STAGES,
      desireStages: DEFAULT_DESIRE_STAGES,
    };
  }

  const REG = (typeof KS_REGISTRY !== 'undefined' && KS_REGISTRY && typeof KS_REGISTRY === 'object')
    ? KS_REGISTRY
    : (HOST.__KS_REGISTRY__ || globalThis.__KS_REGISTRY__ || createMinimalFallbackRegistry());
  try { HOST.__KS_REGISTRY__ = REG; } catch {}

  const STATUS_SHELL_TEMPLATE = (typeof KS_STATUS_SHELL_HTML === 'string' && KS_STATUS_SHELL_HTML)
    ? KS_STATUS_SHELL_HTML
    : (typeof HOST.__KS_STATUS_SHELL_HTML__ === 'string' ? HOST.__KS_STATUS_SHELL_HTML__ : '');

  // =========================================================================
  // 1. Disposer Registry & Lifecycle Helpers
  // =========================================================================
  let destroyed = false;
  const disposers = [];
  const activeTimers = new Set();
  const activeRafs = new Set();
  const activeObservers = new Set();
  const blobUrlMap = new Map();
  const handledEvents = typeof WeakSet === 'function' ? new WeakSet() : null;

  function addDisposer(fn) {
    if (typeof fn === 'function') disposers.push(fn);
    return fn;
  }

  function onTarget(target, eventName, handler, options) {
    if (!target || typeof target.addEventListener !== 'function') return () => {};
    try {
      target.addEventListener(eventName, handler, options);
    } catch {
      return () => {};
    }
    const dispose = () => {
      try { target.removeEventListener?.(eventName, handler, options); } catch {}
    };
    return addDisposer(dispose);
  }

  function resolveEventOnApi() {
    const fn = typeof eventOn === 'function'
      ? eventOn
      : (typeof HOST.eventOn === 'function'
        ? HOST.eventOn
        : (typeof HOST.TavernHelper?.eventOn === 'function' ? HOST.TavernHelper.eventOn : null));
    const offFn = typeof eventRemoveListener === 'function'
      ? eventRemoveListener
      : (typeof HOST.eventRemoveListener === 'function'
        ? HOST.eventRemoveListener
        : (typeof HOST.TavernHelper?.eventRemoveListener === 'function' ? HOST.TavernHelper.eventRemoveListener : null));
    return { on: fn, off: offFn };
  }

  function onTavernEvent(eventName, handler) {
    if (!eventName || typeof handler !== 'function') return () => {};
    const { on, off } = resolveEventOnApi();
    if (!on) return () => {};
    let handle = null;
    try {
      handle = on(eventName, handler);
    } catch {
      return () => {};
    }
    return addDisposer(() => {
      try {
        if (typeof handle === 'function') handle();
        else if (handle && typeof handle.stop === 'function') handle.stop();
        else if (handle && typeof handle.remove === 'function') handle.remove();
        else if (off) off(eventName, handler);
      } catch {}
    });
  }

  function scheduleTimeout(fn, ms) {
    if (destroyed) return 0;
    const setT = typeof HOST.setTimeout === 'function' ? HOST.setTimeout.bind(HOST) : setTimeout;
    const clearT = typeof HOST.clearTimeout === 'function' ? HOST.clearTimeout.bind(HOST) : clearTimeout;
    const id = setT(() => {
      activeTimers.delete(id);
      if (!destroyed) fn();
    }, ms);
    activeTimers.add(id);
    return id;
  }

  function clearAllTrackedTimers() {
    const clearT = typeof HOST.clearTimeout === 'function' ? HOST.clearTimeout.bind(HOST) : clearTimeout;
    activeTimers.forEach(id => {
      try { clearT(id); } catch {}
    });
    activeTimers.clear();
    if (typeof HOST.cancelAnimationFrame === 'function') {
      activeRafs.forEach(id => {
        try { HOST.cancelAnimationFrame(id); } catch {}
      });
    }
    activeRafs.clear();
  }

  function trackObserver(observer) {
    if (!observer) return null;
    activeObservers.add(observer);
    addDisposer(() => {
      try { observer.disconnect?.(); } catch {}
      activeObservers.delete(observer);
    });
    return observer;
  }

  // =========================================================================
  // 2. General Safe Utilities & Pure DOM Builders (createElement + textContent)
  // =========================================================================
  function safeText(value, fallback = '') {
    if (value === null || value === undefined) return fallback;
    return String(value);
  }

  function isSafeKey(key) {
    const k = safeText(key).trim();
    return Boolean(k) && !UNSAFE_OBJECT_KEYS.has(k);
  }

  function clampNumber(val, min, max, fallback = min) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function cloneJson(value) {
    if (value === null || value === undefined) return value;
    try { return JSON.parse(JSON.stringify(value)); } catch { return value; }
  }

  function liveContext() {
    try {
      return HOST.SillyTavern?.getContext?.() || globalThis.SillyTavern?.getContext?.() || null;
    } catch {
      return null;
    }
  }

  function currentChatKey() {
    const ctx = liveContext();
    const id = safeText(ctx?.chatId || ctx?.chat_id || ctx?.getCurrentChatId?.() || '').trim();
    return id || 'default-chat';
  }

  function storageGet(key, fallback = null) {
    try {
      const raw = HOST.localStorage?.getItem?.(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      if (value === null || value === undefined) HOST.localStorage?.removeItem?.(key);
      else HOST.localStorage?.setItem?.(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function queryAll(container, selector) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    try { return Array.from(container.querySelectorAll(selector)); } catch { return []; }
  }

  function queryOne(container, selector) {
    if (!container || typeof container.querySelector !== 'function') return null;
    try { return container.querySelector(selector); } catch { return null; }
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function removeNode(node) {
    if (!node) return;
    try {
      if (node.parentNode && typeof node.parentNode.removeChild === 'function') {
        node.parentNode.removeChild(node);
      } else if (typeof node.remove === 'function') {
        node.remove();
      }
    } catch {}
  }

  function appendChildren(parent, children) {
    if (!parent || !children) return parent;
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        parent.appendChild(DOC.createTextNode(String(child)));
      } else {
        parent.appendChild(child);
      }
    }
    return parent;
  }

  function el(tag, opts = {}, children = []) {
    const node = DOC.createElement(tag);
    if (opts && typeof opts === 'object') {
      if (opts.className) node.className = opts.className;
      if (opts.id) node.id = opts.id;
      if (opts.type) node.type = opts.type;
      if (opts.value !== undefined) node.value = opts.value;
      if (opts.placeholder) node.placeholder = opts.placeholder;
      if (opts.title) node.title = opts.title;
      if (opts.text !== undefined) node.textContent = String(opts.text);
      if (opts.hidden !== undefined) node.hidden = Boolean(opts.hidden);
      if (opts.disabled !== undefined) node.disabled = Boolean(opts.disabled);
      if (opts.checked !== undefined) node.checked = Boolean(opts.checked);
      if (opts.attrs && typeof opts.attrs === 'object') {
        Object.entries(opts.attrs).forEach(([k, v]) => {
          if (v !== undefined && v !== null) node.setAttribute(k, String(v));
        });
      }
      if (opts.dataset && typeof opts.dataset === 'object') {
        Object.entries(opts.dataset).forEach(([k, v]) => {
          if (v !== undefined && v !== null) {
            if (node.dataset) node.dataset[k] = String(v);
            const attrName = 'data-' + k.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
            node.setAttribute(attrName, String(v));
          }
        });
      }
      if (opts.style && typeof opts.style === 'object' && node.style) {
        Object.entries(opts.style).forEach(([k, v]) => {
          if (v !== undefined && v !== null) node.style[k] = String(v);
        });
      }
      if (opts.on && typeof opts.on === 'object') {
        Object.entries(opts.on).forEach(([ev, fn]) => {
          if (typeof fn === 'function') node.addEventListener(ev, fn);
        });
      }
    }
    appendChildren(node, children);
    return node;
  }

  function readDataAttr(node, attrName, datasetKey) {
    if (!node) return '';
    const fromAttr = typeof node.getAttribute === 'function' ? node.getAttribute(attrName) : null;
    if (fromAttr !== null && fromAttr !== undefined && fromAttr !== '') return String(fromAttr);
    if (datasetKey && node.dataset && node.dataset[datasetKey] !== undefined) {
      return String(node.dataset[datasetKey]);
    }
    return '';
  }

  function writeDataAttr(node, attrName, datasetKey, val) {
    if (!node) return;
    const str = String(val);
    if (typeof node.setAttribute === 'function') node.setAttribute(attrName, str);
    if (datasetKey && node.dataset) node.dataset[datasetKey] = str;
  }

  function findAncestor(node, predicate) {
    let cur = node;
    while (cur) {
      if (predicate(cur)) return cur;
      cur = cur.parentNode || cur.parentElement || null;
    }
    return null;
  }

  function dispatchHostEvent(name, detail = {}) {
    try {
      if (typeof HOST.CustomEvent === 'function') {
        HOST.dispatchEvent?.(new HOST.CustomEvent(name, { detail }));
      } else if (typeof CustomEvent === 'function') {
        HOST.dispatchEvent?.(new CustomEvent(name, { detail }));
      } else {
        HOST.dispatchEvent?.({ type: name, detail });
      }
    } catch {}
  }

  function showToast(type, message) {
    const text = safeText(message).trim();
    if (!text) return;
    try {
      if (HOST.toastr && typeof HOST.toastr[type] === 'function') {
        HOST.toastr[type](text);
        return;
      }
    } catch {}
    if (type === 'error') console.error('[KinderSurprise]', text);
    else if (type === 'warning') console.warn('[KinderSurprise]', text);
  }

  // =========================================================================
  // 3. Shared MVU Bridge (D-04 Root Fix) & State Helpers
  // =========================================================================
  function createFallbackMvuBridge() {
    const getLiveMvu = () => HOST.Mvu || globalThis.Mvu || null;
    const bridge = {
      __ksFallback: true,
      getMvuDataSafe(opts = { type: 'message', message_id: 'latest' }) {
        const mvu = getLiveMvu();
        if (mvu && typeof mvu.getMvuData === 'function') {
          try {
            const data = mvu.getMvuData(opts);
            if (data && typeof data === 'object') return data;
          } catch {}
        }
        const ctx = liveContext();
        const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
        for (let i = chat.length - 1; i >= 0; i--) {
          const msg = chat[i];
          if (!msg || msg.is_system) continue;
          const swipe = Number(msg.swipe_id ?? 0);
          const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
          if (slot?.stat_data && typeof slot.stat_data === 'object') return slot;
        }
        const metaStat = ctx?.chatMetadata?.variables || ctx?.chat_metadata?.variables;
        if (metaStat?.stat_data && typeof metaStat.stat_data === 'object') return metaStat;
        return { stat_data: createDefaultStatData(), __ksFallback: true };
      },
      async replaceMvuDataSafe(data, opts = { type: 'message', message_id: 'latest' }) {
        const mvu = getLiveMvu();
        if (mvu && typeof mvu.replaceMvuData === 'function') {
          await mvu.replaceMvuData(data, opts);
        } else {
          const ctx = liveContext();
          const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
          for (let i = chat.length - 1; i >= 0; i--) {
            const msg = chat[i];
            if (!msg || msg.is_system) continue;
            const swipe = Number(msg.swipe_id ?? 0);
            if (!Array.isArray(msg.variables)) msg.variables = [];
            msg.variables[swipe] = data;
            break;
          }
          if (ctx?.chatMetadata) {
            ctx.chatMetadata.variables = data;
          }
          try { ctx?.saveChatDebounced?.(); } catch {}
        }
        return data;
      },
      async flushChatSave() {
        const ctx = liveContext();
        if (typeof ctx?.saveChat === 'function') {
          await ctx.saveChat();
        }
      },
    };
    return bridge;
  }

  let mvuBridge = null;
  if (typeof installKsMvuHostBridge === 'function') {
    try {
      mvuBridge = installKsMvuHostBridge(HOST, {
        createFallbackStatData: () => createDefaultStatData(),
      });
    } catch {
      mvuBridge = HOST.__KS_MVU_BRIDGE__ || createFallbackMvuBridge();
    }
  } else {
    mvuBridge = HOST.__KS_MVU_BRIDGE__ || globalThis.__KS_MVU_BRIDGE__ || createFallbackMvuBridge();
  }

  function getWorldEntry(workId) {
    const worlds = REG.worlds || {};
    if (workId && worlds[workId]) return worlds[workId];
    const list = Array.isArray(REG.worldList) && REG.worldList.length ? REG.worldList : Object.values(worlds);
    return list[0] || createMinimalFallbackRegistry().worlds['demo-hub'];
  }

  function getWorldList() {
    if (Array.isArray(REG.worldList) && REG.worldList.length) return REG.worldList;
    return Object.values(REG.worlds || {});
  }

  function getDefaultMoney() {
    const n = Number(REG?.meta?.defaultMoney);
    return Number.isFinite(n) ? n : 1500;
  }

  function getWorldCurrencyConfig(workId) {
    const world = getWorldEntry(workId);
    const cur = world?.currency || {};
    const specials = Array.isArray(cur.specialCurrencies) ? cur.specialCurrencies : [];
    const specialMap = {};
    specials.forEach(item => {
      if (item?.id) specialMap[item.id] = item;
    });
    const regCurById = REG.currencies?.byId && typeof REG.currencies.byId === 'object'
      ? REG.currencies.byId
      : {};
    Object.entries(regCurById).forEach(([id, item]) => {
      if (isSafeKey(id) && item && typeof item === 'object' && !specialMap[id]) {
        specialMap[id] = item;
      }
    });
    return {
      primaryName: safeText(cur.primaryName, '奇趣点'),
      primarySymbol: safeText(cur.primarySymbol, 'QP'),
      specialCurrencies: specials,
      specialMap,
    };
  }

  function createDefaultStatData(workId = '') {
    const world = getWorldEntry(workId);
    const ch1 = (world.chapters && world.chapters[0]) || {
      num: 1,
      id: 'DEMO-C01',
      title: '第一章 初抵中转站',
      defaultLocation: world.defaultLocation || { id: 'DEMO-LOC-001', name: '奇趣试验场-星穹中转站-迎宾广场' },
    };
    const multiCurrencyDefaults = {};
    const curCfg = getWorldCurrencyConfig(world.id);
    curCfg.specialCurrencies.forEach(c => {
      if (c?.id) multiCurrencyDefaults[c.id] = Number(c.defaultAmount) || 0;
    });
    const locObj = ch1.defaultLocation || world.defaultLocation || { id: 'DEMO-LOC-001', name: '奇趣试验场-星穹中转站-迎宾广场' };
    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: safeText(REG?.meta?.version, '0.1.0'),
        身份锁定: false,
        最后更新: '',
        跨界嘉宾配置: {},
      },
      身份: {
        姓名: '旅人',
        性别与代词: '男',
        年龄或外观年龄: 18,
        性格: '',
        种族或出身: '跨界旅人',
        语言口音与称呼偏好: '',
        身份来历: '原作世界本地人',
        阵营: '',
        当前目标: '探索当前世界并与伙伴同行',
        生死状态: '存活',
        所在地点: locObj.name || '未记录地点',
        外观与衣着: { 外貌: '未记录', 上装: '未记录', 下装: '未记录', 饰品: '未记录', 其他: '未记录' },
        开局设定摘要: '',
        已知信息: {},
        当前关系标签: {},
      },
      世界: {
        作品ID: world.id,
        大版本: world.name,
        小版本: world.version || `${world.name} / v0.1`,
        章节号: Number(ch1.num) || 1,
        章节名: ch1.title || '第一章',
        地点: { id: locObj.id || '', 显示名: locObj.name || '未记录地点' },
        时间点: world.defaultTime || '0001-01-01 08:00',
        模式: '主线',
      },
      剧情状态: {
        长期目标: ch1.summary || '探索当前世界并推进主线',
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
        金钱: getDefaultMoney(),
        多币种: multiCurrencyDefaults,
        资产: {},
        装备: {},
        背包: {},
        素材: {},
        _终端托管: {},
        _收支账本: [],
      },
      能力: {
        能力条目: {},
        当前限制: {},
      },
      世界线: {
        原著主角处理模式: '存在且不顶替',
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

  function readMvuEnvelope(opts = { type: 'message', message_id: 'latest' }) {
    try {
      const env = typeof mvuBridge?.getMvuDataSafe === 'function'
        ? mvuBridge.getMvuDataSafe(opts)
        : (typeof getMvuDataSafe === 'function' ? getMvuDataSafe(opts) : null);
      if (env && typeof env === 'object' && env.stat_data && typeof env.stat_data === 'object' && Object.keys(env.stat_data).length > 0) {
        return env;
      }
    } catch {}
    return { stat_data: createDefaultStatData(), __ksFallback: true };
  }

  function currentState() {
    const env = readMvuEnvelope();
    return env?.stat_data && typeof env.stat_data === 'object' ? env.stat_data : createDefaultStatData();
  }

  function readFloorStatData(floorIdx) {
    if (!Number.isInteger(floorIdx) || floorIdx < 0) return null;
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const msg = chat[floorIdx];
    if (!msg) return null;
    const swipe = Number(msg.swipe_id ?? 0);
    const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
    if (slot?.stat_data && typeof slot.stat_data === 'object') return slot.stat_data;
    return null;
  }

  function stampNowIso() {
    try { return new Date().toISOString(); } catch { return ''; }
  }

  async function commitMvuChanges(mutator, opts = {}) {
    const env = cloneJson(readMvuEnvelope()) || { stat_data: createDefaultStatData() };
    if (!env.stat_data || typeof env.stat_data !== 'object') {
      env.stat_data = createDefaultStatData();
    }
    const changed = mutator(env.stat_data, env);
    if (changed === false) return { ok: false, skipped: true, data: env };
    env.stat_data.元数据 = env.stat_data.元数据 && typeof env.stat_data.元数据 === 'object'
      ? env.stat_data.元数据
      : {};
    env.stat_data.元数据.最后更新 = stampNowIso();
    const writeOpts = { type: 'message', message_id: 'latest', ...opts };
    if (typeof mvuBridge?.replaceMvuDataSafe === 'function') {
      await mvuBridge.replaceMvuDataSafe(env, writeOpts);
    } else if (typeof replaceMvuDataSafe === 'function') {
      await replaceMvuDataSafe(env, writeOpts);
    } else if (HOST.Mvu?.replaceMvuData) {
      await HOST.Mvu.replaceMvuData(env, writeOpts);
    }
    dispatchHostEvent('ks:state-updated', { source: opts.source || 'console', stat_data: env.stat_data });
    return { ok: true, data: env };
  }

  function affectionStageFor(value) {
    const v = Math.round(clampNumber(value, -100, 100, 0));
    const list = Array.isArray(REG.affectionStages) && REG.affectionStages.length
      ? REG.affectionStages
      : DEFAULT_AFFECTION_STAGES;
    return list.find(s => v >= s.min && v <= s.max) || list[4] || DEFAULT_AFFECTION_STAGES[4];
  }

  function trustStageFor(value) {
    const v = Math.round(clampNumber(value, 0, 100, 0));
    const list = Array.isArray(REG.trustStages) && REG.trustStages.length
      ? REG.trustStages
      : DEFAULT_TRUST_STAGES;
    return list.find(s => v >= s.min && v <= s.max) || list[0];
  }

  function desireStageFor(value) {
    const v = Math.round(clampNumber(value, 0, 100, 0));
    const list = Array.isArray(REG.desireStages) && REG.desireStages.length
      ? REG.desireStages
      : DEFAULT_DESIRE_STAGES;
    return list.find(s => v >= s.min && v <= s.max) || list[0];
  }

  function validateAttitudeFormat(value) {
    const str = safeText(value).trim();
    return ATTITUDE_FORMAT_RE.test(str);
  }

  function normalizeAttitudeValue(value, fallback = '') {
    const str = safeText(value).trim();
    if (ATTITUDE_FORMAT_RE.test(str)) return str;
    if (fallback && ATTITUDE_FORMAT_RE.test(fallback)) return fallback;
    return DEFAULT_AFFECTION_STAGES[4].attitude;
  }

  function isDesireProtected(charId, record, state) {
    const globalProtect = state?.控制?.特殊角色情欲保护 !== false;
    if (!globalProtect) return false;
    if (record?.保护锁 === true) return true;
    const regChar = REG.characters?.[charId];
    if (regChar?.protectedDesire === true) return true;
    const parsed = parsedCharactersById.get(charId);
    if (parsed?.meta?.protectedDesire === true) return true;
    return false;
  }

  // =========================================================================
  // 4. Worldbook API & ROOT FIX FOR D-01 (getActiveWorldbookEntries)
  // =========================================================================
  let worldbookReadCache = { name: '', entries: null, at: 0 };
  const WORLDBOOK_CACHE_TTL_MS = 2500;

  function resolveWorldbookApi() {
    const th = HOST.TavernHelper || globalThis.TavernHelper || {};
    const pick = name => {
      if (typeof globalThis[name] === 'function') return globalThis[name];
      if (typeof HOST[name] === 'function') return HOST[name];
      if (typeof th[name] === 'function') return th[name];
      return null;
    };
    return {
      getWorldbook: pick('getWorldbook'),
      replaceWorldbook: pick('replaceWorldbook'),
      updateWorldbookWith: pick('updateWorldbookWith'),
      getWorldbookNames: pick('getWorldbookNames'),
      getCharWorldbookNames: pick('getCharWorldbookNames'),
      getCharData: pick('getCharData'),
    };
  }

  function resolveActiveWorldbookName() {
    const wbApi = resolveWorldbookApi();
    try {
      const bound = wbApi.getCharWorldbookNames?.('current');
      const primary = safeText(bound?.primary).trim();
      if (primary) return primary;
    } catch {}
    try {
      const charData = wbApi.getCharData?.('current');
      const name = safeText(charData?.data?.extensions?.world || charData?.data?.character_book?.name).trim();
      if (name) return name;
    } catch {}
    try {
      const ctx = liveContext();
      const ch = ctx?.characters?.[ctx?.characterId];
      const name = safeText(ch?.data?.extensions?.world || ch?.data?.character_book?.name).trim();
      if (name) return name;
    } catch {}
    return safeText(REG?.meta?.worldbookName, 'KinderSurprise').trim() || 'KinderSurprise';
  }

  function worldbookEntryList(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.entries)) return raw.entries;
      if (raw.entries && typeof raw.entries === 'object') return Object.values(raw.entries);
      return Object.values(raw);
    }
    return [];
  }

  function isWorldbookEntryEnabled(entry) {
    if (!entry || typeof entry !== 'object') return false;
    if (typeof entry.enabled === 'boolean') return entry.enabled;
    if (typeof entry.disable === 'boolean') return !entry.disable;
    return true;
  }

  function readEmbeddedWorldbookEntries() {
    try {
      const wbApi = resolveWorldbookApi();
      const charData = wbApi.getCharData?.('current');
      if (charData?.data?.character_book?.entries) {
        return worldbookEntryList(charData.data.character_book.entries);
      }
      const ctx = liveContext();
      const ch = ctx?.characters?.[ctx?.characterId];
      if (ch?.data?.character_book?.entries) {
        return worldbookEntryList(ch.data.character_book.entries);
      }
    } catch {}
    return [];
  }

  function invalidateWorldbookCache() {
    worldbookReadCache = { name: '', entries: null, at: 0 };
  }

  // ROOT FIX FOR D-01: Always resolve and pass the active worldbook name string!
  async function readWorldbookCached(worldbookName, force = false) {
    let resolvedName = '';
    let forceFlag = Boolean(force);
    if (typeof worldbookName === 'boolean') {
      forceFlag = worldbookName;
      resolvedName = resolveActiveWorldbookName();
    } else {
      resolvedName = safeText(worldbookName).trim() || resolveActiveWorldbookName();
    }

    const now = Date.now();
    if (
      !forceFlag
      && worldbookReadCache.name === resolvedName
      && Array.isArray(worldbookReadCache.entries)
      && (now - worldbookReadCache.at) < WORLDBOOK_CACHE_TTL_MS
    ) {
      return worldbookReadCache.entries;
    }

    const wbApi = resolveWorldbookApi();
    if (wbApi.getWorldbook) {
      try {
        const raw = await wbApi.getWorldbook(resolvedName);
        const entries = worldbookEntryList(raw);
        worldbookReadCache = { name: resolvedName, entries, at: Date.now() };
        return entries;
      } catch (err) {
        console.warn('[KinderSurprise] getWorldbook failed, falling back to embedded entries', err);
      }
    }
    const embedded = readEmbeddedWorldbookEntries();
    worldbookReadCache = { name: resolvedName, entries: embedded, at: Date.now() };
    return embedded;
  }

  async function getActiveWorldbookEntries(force = false) {
    const wbName = resolveActiveWorldbookName();
    try {
      const entries = await readWorldbookCached(wbName, Boolean(force));
      return entries.filter(isWorldbookEntryEnabled);
    } catch {
      return readEmbeddedWorldbookEntries().filter(isWorldbookEntryEnabled);
    }
  }

  // =========================================================================
  // 5. Native Character Format v1 Integration, Pairing & Dual-Track Loadout
  // =========================================================================
  const parsedCharactersById = new Map();
  let lastPairingIndex = new Map();
  let lastWorldbookEntries = [];

  function resolveCharParser() {
    const injectedParse = typeof parseCharacterFormatV1 === 'function' ? parseCharacterFormatV1 : null;
    const injectedStrip = typeof stripStageDiffSection === 'function' ? stripStageDiffSection : null;
    const injectedPair = typeof buildCharacterPairingIndex === 'function' ? buildCharacterPairingIndex : null;
    const hostParser = HOST.__KS_CHAR_PARSER__ || globalThis.__KS_CHAR_PARSER__ || {};
    return {
      parse: injectedParse || hostParser.parseCharacterFormatV1 || fallbackParseCharacterFormatV1,
      stripStageDiff: injectedStrip || hostParser.stripStageDiffSection || fallbackStripStageDiff,
      buildPairing: injectedPair || hostParser.buildCharacterPairingIndex || fallbackBuildPairingIndex,
    };
  }

  function fallbackStripStageDiff(text) {
    const lines = safeText(text).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let skipping = false;
    for (const line of lines) {
      if (!skipping) {
        if (/^\s*阶段差异[：:]/.test(line)) {
          skipping = true;
          continue;
        }
        out.push(line);
      } else {
        if (/^<\/[^>]+>/.test(line.trim()) || (/^[^\s#-][^：:]{0,16}[：:]/.test(line) && !/^\s+-/.test(line))) {
          skipping = false;
          out.push(line);
        }
      }
    }
    return out.join('\n');
  }

  function fallbackParseCharacterFormatV1(rawContent, entryMeta = {}) {
    const text = safeText(rawContent).replace(/\r\n?/g, '\n');
    const isDetailTag = /<角色档案_详>/.test(text);
    const isBriefTag = /<角色档案_略>/.test(text);
    const idMatch = text.match(/人物ID[：:]\s*([^\s\n]+)/);
    const workMatch = text.match(/作品ID[：:]\s*([^\s\n]+)/);
    const nameMatch = text.match(/显示名[：:]\s*([^\n]+)/) || text.match(/^#\s+(.+)$/m);
    const formsMatch = text.match(/多形态[：:]\s*([^\n]+)/);
    const forms = formsMatch ? formsMatch[1].split(/[,，、]/).map(s => s.trim()).filter(Boolean) : [];
    const id = idMatch ? idMatch[1].trim() : '';
    const stripped = fallbackStripStageDiff(text);
    return {
      isCharacterEntry: Boolean(id || isDetailTag || isBriefTag),
      formatVersion: id ? 'v1' : 'legacy',
      archiveKind: isBriefTag ? 'brief' : 'detail',
      meta: {
        id,
        workId: workMatch ? workMatch[1].trim() : '',
        displayName: nameMatch ? nameMatch[1].trim() : safeText(entryMeta?.comment || entryMeta?.name).trim(),
        aliases: [],
        archiveVersion: isBriefTag ? '缩略' : '详细',
        firstVisible: '',
        detailPriority: false,
        multiForm: forms.length > 1,
        forms,
        protectedDesire: false,
      },
      basicInfo: { extensions: {} },
      sections: {},
      appearanceSummary: { 外貌: stripped ? '见档案' : '', 上装: '', 下装: '', 饰品: '', 其他: '' },
      abilitiesMap: {},
      relationshipClues: {},
      relationships: [],
      initialLoadout: { source: 'none', 装备: {}, 背包: {}, 素材: {} },
    };
  }

  function fallbackBuildPairingIndex(entries) {
    const map = new Map();
    const parser = resolveCharParser();
    for (const entry of worldbookEntryList(entries)) {
      const parsed = parser.parse(entry?.content || '', entry);
      if (!parsed?.isCharacterEntry || !parsed.meta?.id) continue;
      const id = parsed.meta.id;
      if (!map.has(id)) {
        map.set(id, {
          id,
          workId: parsed.meta.workId || '',
          displayName: parsed.meta.displayName || id,
          hasDetail: false,
          hasBrief: false,
          detailEntry: null,
          briefEntry: null,
          parsedDetail: null,
          parsedBrief: null,
          canSwitch: false,
        });
      }
      const item = map.get(id);
      if (parsed.archiveKind === 'brief') {
        item.hasBrief = true;
        item.briefEntry = entry;
        item.parsedBrief = parsed;
      } else {
        item.hasDetail = true;
        item.detailEntry = entry;
        item.parsedDetail = parsed;
      }
      item.canSwitch = Boolean(item.hasDetail && item.hasBrief);
    }
    return map;
  }

  function normalizePairingResult(raw) {
    const map = new Map();
    if (!raw) return map;
    if (raw instanceof Map) {
      raw.forEach((v, k) => map.set(k, v));
      return map;
    }
    if (Array.isArray(raw)) {
      raw.forEach(item => {
        const id = item?.id || item?.meta?.id;
        if (id) map.set(id, item);
      });
      return map;
    }
    if (typeof raw === 'object') {
      const source = raw.byId && typeof raw.byId === 'object' ? raw.byId : raw;
      Object.entries(source).forEach(([k, v]) => {
        if (v && typeof v === 'object') map.set(v.id || k, v);
      });
    }
    return map;
  }

  function mergeCharacterProfile(charId, pairRecord, regChar) {
    const parser = resolveCharParser();
    const detailParsed = pairRecord?.detailParsed
      || pairRecord?.parsedDetail
      || (pairRecord?.detailEntry ? parser.parse(pairRecord.detailEntry.content || '', pairRecord.detailEntry) : null);
    const briefParsed = pairRecord?.briefParsed
      || pairRecord?.parsedBrief
      || (pairRecord?.briefEntry ? parser.parse(pairRecord.briefEntry.content || '', pairRecord.briefEntry) : null);
    const primary = detailParsed || briefParsed || pairRecord?.primaryParsed || null;
    const basic = primary?.basicInfo || {};
    const sections = primary?.sections || {};
    const meta = primary?.meta || {};

    const forms = Array.isArray(meta.forms) && meta.forms.length
      ? meta.forms
      : (Array.isArray(regChar?.forms) ? regChar.forms : []);
    const displayName = safeText(meta.displayName || regChar?.name || pairRecord?.displayName || charId).trim();
    const extensions = {
      ...(basic.extensions && typeof basic.extensions === 'object' ? basic.extensions : {}),
    };
    const appearanceLines = Array.isArray(sections.外貌) ? sections.外貌 : [];
    const outfitLines = Array.isArray(sections.服装) ? sections.服装 : [];
    const abilitiesMap = primary?.abilitiesMap && typeof primary.abilitiesMap === 'object'
      ? primary.abilitiesMap
      : {};
    const relationships = Array.isArray(primary?.relationships)
      ? primary.relationships
      : (Array.isArray(sections.relationships) ? sections.relationships : []);
    const relationshipClues = primary?.relationshipClues && typeof primary.relationshipClues === 'object'
      ? primary.relationshipClues
      : {};
    const appearanceSummary = primary?.appearanceSummary && typeof primary.appearanceSummary === 'object'
      ? primary.appearanceSummary
      : {
          外貌: appearanceLines.join('；'),
          上装: outfitLines[0] || '',
          下装: outfitLines[1] || '',
          饰品: outfitLines[2] || '',
          其他: outfitLines.slice(3).join('；'),
        };

    return {
      id: charId,
      workId: safeText(meta.workId || regChar?.workId || pairRecord?.workId || getWorldEntry().id).trim(),
      displayName,
      name: displayName,
      codename: safeText(basic.代号 || regChar?.codename || '').trim(),
      aliases: Array.isArray(meta.aliases) ? meta.aliases : [],
      faction: safeText(basic.阵营 || regChar?.faction || '').trim(),
      identityTag: safeText(basic.身份定位 || regChar?.identityTag || '').trim(),
      powerTier: safeText(basic.战力等级 || regChar?.tier || '').trim(),
      gender: safeText(basic.性别 || '').trim(),
      height: safeText(basic.身高 || '').trim(),
      age: safeText(basic.年龄 || '').trim(),
      race: safeText(basic.种族 || '').trim(),
      origin: safeText(basic.出身地 || '').trim(),
      birthday: safeText(basic.生日 || '').trim(),
      extensions,
      appearanceSummary,
      appearanceLines,
      outfitLines,
      abilitiesMap,
      relationships,
      relationshipClues,
      initialLoadout: primary?.initialLoadout || { source: 'none', 装备: {}, 背包: {}, 素材: {} },
      multiForm: Boolean(meta.multiForm || regChar?.multiForm || forms.length > 1),
      defaultForm: safeText(regChar?.defaultForm || forms[0] || '').trim(),
      forms,
      protectedDesire: Boolean(meta.protectedDesire || regChar?.protectedDesire),
      detailPriority: Boolean(meta.detailPriority),
      firstVisible: safeText(meta.firstVisible || '').trim(),
      avatarBg: safeText(regChar?.avatarBg || '#38bdf8'),
      monogram: safeText(regChar?.monogram || displayName.slice(0, 1) || '?'),
      hasDetail: Boolean(pairRecord?.hasDetail || detailParsed),
      hasBrief: Boolean(pairRecord?.hasBrief || briefParsed),
      canSwitch: Boolean(pairRecord?.canSwitch || (pairRecord?.hasDetail && pairRecord?.hasBrief)),
      detailEntry: pairRecord?.detailEntry || null,
      briefEntry: pairRecord?.briefEntry || null,
      rawParsed: primary,
    };
  }

  async function refreshParsedCharacters(force = false) {
    const wbName = resolveActiveWorldbookName();
    const entries = await readWorldbookCached(wbName, Boolean(force));
    lastWorldbookEntries = entries;
    const parser = resolveCharParser();
    const pairingRaw = parser.buildPairing(entries);
    const pairMap = normalizePairingResult(pairingRaw);
    lastPairingIndex = pairMap;

    parsedCharactersById.clear();
    const allIds = new Set([
      ...Object.keys(REG.characters || {}),
      ...Array.from(pairMap.keys()),
    ]);
    allIds.forEach(charId => {
      if (!isSafeKey(charId)) return;
      const profile = mergeCharacterProfile(charId, pairMap.get(charId) || null, REG.characters?.[charId] || null);
      parsedCharactersById.set(charId, profile);
    });
    return parsedCharactersById;
  }

  function getParsedCharacters() {
    const out = {};
    parsedCharactersById.forEach((profile, id) => {
      out[id] = profile;
    });
    return out;
  }

  function getParsedCharacter(charId) {
    if (!charId) return null;
    if (parsedCharactersById.has(charId)) return parsedCharactersById.get(charId);
    for (const profile of parsedCharactersById.values()) {
      if (profile.displayName === charId || profile.codename === charId || profile.aliases?.includes(charId)) {
        return profile;
      }
    }
    return null;
  }

  function applyProfileToRoleRecord(charId, record, profile) {
    if (!record || typeof record !== 'object' || !profile) return false;
    let mutated = false;

    const fillIfEmpty = (obj, key, val) => {
      if (!val) return;
      const cur = safeText(obj[key]).trim();
      if (!cur || cur === '未记录' || cur === '未知') {
        obj[key] = val;
        mutated = true;
      }
    };

    fillIfEmpty(record, '显示名', profile.displayName);
    fillIfEmpty(record, '代号', profile.codename);
    fillIfEmpty(record, '性别', profile.gender);
    fillIfEmpty(record, '身份标签', profile.identityTag);
    fillIfEmpty(record, '阵营', profile.faction);
    if (profile.powerTier) {
      fillIfEmpty(record, '战力基准', profile.powerTier);
      fillIfEmpty(record, '_战斗力', profile.powerTier);
    }

    // Multi-form metadata (canonical display names — D-07!)
    if (profile.forms.length > 0) {
      if (!Array.isArray(record.可用形态) || record.可用形态.length === 0) {
        record.可用形态 = [...profile.forms];
        mutated = true;
      }
      if (!safeText(record.当前形态).trim()) {
        record.当前形态 = profile.defaultForm || profile.forms[0];
        mutated = true;
      }
      if (profile.forms.length > 1 && record.多形态支持 !== true) {
        record.多形态支持 = true;
        mutated = true;
      }
    }

    // Extension attributes (world-specific optional fields)
    if (profile.extensions && Object.keys(profile.extensions).length > 0) {
      if (!record.扩展特征 || typeof record.扩展特征 !== 'object') {
        record.扩展特征 = {};
      }
      Object.entries(profile.extensions).forEach(([k, v]) => {
        if (isSafeKey(k) && v && !record.扩展特征[k]) {
          record.扩展特征[k] = safeText(v);
          mutated = true;
        }
      });
    }

    // Body stats & appearance (Zod field name: 外观与衣着, with 阶段差异 already stripped by parser!)
    if (!record.身体资料 || typeof record.身体资料 !== 'object') record.身体资料 = {};
    fillIfEmpty(record.身体资料, '身高', profile.height);

    if (!record.外观与衣着 || typeof record.外观与衣着 !== 'object') record.外观与衣着 = {};
    const appSum = profile.appearanceSummary || {};
    fillIfEmpty(record.外观与衣着, '外貌', appSum.外貌);
    fillIfEmpty(record.外观与衣着, '上装', appSum.上装);
    fillIfEmpty(record.外观与衣着, '下装', appSum.下装);
    fillIfEmpty(record.外观与衣着, '饰品', appSum.饰品);
    fillIfEmpty(record.外观与衣着, '其他', appSum.其他);

    // Dual-Track Initial Loadout Backfill (Zod nested record.背包 = { 装备, 背包, 素材 }!)
    if (record.初始装备已载入 !== true) {
      const loadout = profile.initialLoadout;
      if (loadout && loadout.source && loadout.source !== 'none') {
        if (!record.背包 || typeof record.背包 !== 'object' || Array.isArray(record.背包)) {
          record.背包 = { 装备: {}, 背包: {}, 素材: {} };
        }
        const mergeRoleBucket = (bucketName, sourceObj) => {
          if (!sourceObj || typeof sourceObj !== 'object') return;
          if (!record.背包[bucketName] || typeof record.背包[bucketName] !== 'object') {
            record.背包[bucketName] = {};
          }
          Object.entries(sourceObj).forEach(([itemKey, itemVal]) => {
            if (isSafeKey(itemKey) && !record.背包[bucketName][itemKey]) {
              record.背包[bucketName][itemKey] = cloneJson(itemVal);
              mutated = true;
            }
          });
        };
        mergeRoleBucket('装备', loadout.装备);
        mergeRoleBucket('背包', loadout.背包);
        mergeRoleBucket('素材', loadout.素材);
        if (Number.isFinite(Number(loadout.金钱)) && (!Number(record.金钱) || Number(record.金钱) === 0)) {
          record.金钱 = Math.max(0, Math.round(Number(loadout.金钱)));
          mutated = true;
        }
        if (loadout.多币种 && typeof loadout.多币种 === 'object') {
          if (!record.多币种 || typeof record.多币种 !== 'object') record.多币种 = {};
          Object.entries(loadout.多币种).forEach(([curKey, amt]) => {
            if (isSafeKey(curKey) && record.多币种[curKey] === undefined) {
              record.多币种[curKey] = Math.max(0, Math.round(Number(amt) || 0));
              mutated = true;
            }
          });
        }
        record.初始装备已载入 = true;
        mutated = true;
      }
    }

    return mutated;
  }

  function hasUnbackfilledRoles(stat) {
    const roles = stat?.角色状态;
    if (!roles || typeof roles !== 'object') return false;
    return Object.entries(roles).some(([charId, record]) => {
      if (!isSafeKey(charId) || !record || typeof record !== 'object') return false;
      if (record.初始装备已载入 === true) return false;
      if (parsedCharactersById.size === 0) return true;
      const profile = getParsedCharacter(charId);
      if (!profile) return false;
      if (profile.initialLoadout && profile.initialLoadout.source && profile.initialLoadout.source !== 'none') {
        return true;
      }
      const hasMissingAppearance = !safeText(record.外观与衣着?.外貌).trim() && Boolean(profile.appearanceSummary?.外貌);
      const hasMissingExt = Object.keys(profile.extensions || {}).some(k => isSafeKey(k) && !record.扩展特征?.[k]);
      return hasMissingAppearance || hasMissingExt;
    });
  }

  let backfillInFlight = false;
  async function backfillCharacterLoadouts(forceRefreshProfiles = false) {
    if (backfillInFlight) return { ok: false, skipped: true, updatedRoles: [], committed: false, statData: null };
    backfillInFlight = true;
    try {
      if (forceRefreshProfiles || parsedCharactersById.size === 0) {
        await refreshParsedCharacters(forceRefreshProfiles);
      }
      const updatedRoles = [];
      const res = await commitMvuChanges(stat => {
        const roles = stat?.角色状态;
        if (!roles || typeof roles !== 'object') return false;
        let anyChanged = false;
        Object.entries(roles).forEach(([charId, record]) => {
          if (!isSafeKey(charId) || !record || typeof record !== 'object') return;
          const profile = getParsedCharacter(charId);
          if (!profile) return;
          if (applyProfileToRoleRecord(charId, record, profile)) {
            anyChanged = true;
            updatedRoles.push(charId);
          }
        });
        return anyChanged;
      }, { source: 'auto-loadout-backfill' });
      const committed = Boolean(res?.ok && !res?.skipped);
      const nextStat = res?.data?.stat_data || null;
      if (committed && nextStat) {
        refreshStatusBars(nextStat);
      }
      return { ok: true, updatedRoles, committed, statData: nextStat };
    } finally {
      backfillInFlight = false;
    }
  }

  // =========================================================================
  // 6. Worldbook Auto-Switcher (detail || brief + Sticky FIFO Queue)
  // =========================================================================
  function loadWbCtrlState() {
    const raw = storageGet(WB_CTRL_KEY, null);
    return {
      autoEnabled: raw?.autoEnabled !== false,
      stickyTurns: clampNumber(raw?.stickyTurns, 0, 5, 2),
      stickyQueue: raw?.stickyQueue && typeof raw.stickyQueue === 'object' ? raw.stickyQueue : {},
    };
  }

  function saveWbCtrlState(next) {
    storageSet(WB_CTRL_KEY, next);
    return next;
  }

  function normalizeOverrideMode(val) {
    const s = safeText(val).trim().toLowerCase();
    if (s === 'on' || s === '强制开' || s === 'detail' || s === '详') return 'on';
    if (s === 'off' || s === '强制关' || s === 'brief' || s === '略') return 'off';
    return 'auto';
  }

  function classifyWorldbookEntry(entry) {
    const comment = safeText(entry?.comment || entry?.name || '').trim();
    const content = safeText(entry?.content || '');
    const workMatch = comment.match(/^\[([a-z0-9_-]+)\]/i);
    const entryWorkId = workMatch && !['系统', 'mvu_update', 'mvu_plot', 'mvu_extra', 'InitVar'].includes(workMatch[1])
      ? workMatch[1]
      : '';
    if (/^\[(系统|mvu_update|mvu_plot|mvu_extra|InitVar)\]/i.test(comment)) {
      return { scope: 'core', workId: '', kind: 'core', chapterNum: 0 };
    }
    if (/\[章节\]|<章节>/.test(comment + '\n' + content)) {
      const chMatch = (comment + ' ' + content).match(/(?:C|第)0*(\d+)(?:章|\b)/i);
      return { scope: 'world', workId: entryWorkId, kind: 'chapter', chapterNum: chMatch ? Number(chMatch[1]) : 0 };
    }
    if (/\[角色/.test(comment) || /<角色档案_(?:详|略)>/.test(content)) {
      return { scope: 'world', workId: entryWorkId, kind: 'character', chapterNum: 0 };
    }
    if (/\[地点\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'location', chapterNum: 0 };
    if (/\[连线\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'edge', chapterNum: 0 };
    if (/\[规则\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'rule', chapterNum: 0 };
    if (/\[资源\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'resource', chapterNum: 0 };
    return { scope: entryWorkId ? 'world' : 'other', workId: entryWorkId, kind: 'other', chapterNum: 0 };
  }

  function getRecentChatText() {
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    return chat.slice(-6).map(m => safeText(m?.mes)).join('\n');
  }

  function getEntryUid(entry, idx) {
    if (entry?.uid !== undefined && entry?.uid !== null) return String(entry.uid);
    if (entry?.id !== undefined && entry?.id !== null) return String(entry.id);
    return `idx_${idx}`;
  }

  async function syncWorldbook(forceOrOpts = false) {
    const force = (forceOrOpts && typeof forceOrOpts === 'object')
      ? Boolean(forceOrOpts.force)
      : Boolean(forceOrOpts);
    const ctrl = loadWbCtrlState();
    if (!ctrl.autoEnabled && !force) return { ok: true, skipped: true, changedCount: 0 };

    const wbName = resolveActiveWorldbookName();
    const entries = await readWorldbookCached(wbName, true);
    if (!entries.length) return { ok: false, skipped: true, reason: '世界书为空' };

    await refreshParsedCharacters(false);
    const state = currentState();
    const control = state.控制 || {};
    const limit = Math.round(clampNumber(control.详细角色上限, 1, 8, 3));
    const overrides = control.世界书条目覆盖 && typeof control.世界书条目覆盖 === 'object' ? control.世界书条目覆盖 : {};
    const pinned = control.手动固定详细角色 && typeof control.手动固定详细角色 === 'object' ? control.手动固定详细角色 : {};
    const activeWorkId = safeText(state.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state.世界?.章节号) || 1));
    const crossWorld = control.跨作品启用 !== false || control.自由模式 === true;
    const recentText = getRecentChatText();

    const desiredByUid = new Map();
    const pairedCandidates = [];
    const nextSticky = { ...(ctrl.stickyQueue || {}) };

    // Decrement sticky queue on sync when not present
    Object.keys(nextSticky).forEach(k => {
      const rem = Number(nextSticky[k]?.remainingTurns || 0);
      if (rem <= 0) delete nextSticky[k];
    });

    lastPairingIndex.forEach((pair, charId) => {
      const profile = parsedCharactersById.get(charId);
      const roleRec = state.角色状态?.[charId];
      const override = normalizeOverrideMode(overrides[charId]);
      const isPinned = Boolean(pinned[charId]);
      const sameWork = !profile?.workId || profile.workId === activeWorkId;
      const visible = crossWorld || sameWork || Boolean(roleRec);

      // Detail-only character (e.g., DEMO-CHAR-LUNA-001): NEVER disabled just for lacking brief!
      if (pair.hasDetail && !pair.hasBrief) {
        const uid = getEntryUid(pair.detailEntry, -1);
        const enableDetail = override === 'off' ? false : (override === 'on' || isPinned ? true : visible);
        desiredByUid.set(uid, enableDetail);
        return;
      }

      // Brief-only character: keep brief enabled when visible unless forced off
      if (!pair.hasDetail && pair.hasBrief) {
        const uid = getEntryUid(pair.briefEntry, -1);
        const enableBrief = override === 'off' ? false : visible;
        desiredByUid.set(uid, enableBrief);
        return;
      }

      // Detail + Brief paired character (e.g., DEMO-CHAR-KAI-001)
      if (pair.hasDetail && pair.hasBrief) {
        const detailUid = getEntryUid(pair.detailEntry, -1);
        const briefUid = getEntryUid(pair.briefEntry, -1);
        if (override === 'on' || isPinned) {
          desiredByUid.set(detailUid, true);
          desiredByUid.set(briefUid, false);
          return;
        }
        if (override === 'off' || !visible) {
          desiredByUid.set(detailUid, false);
          desiredByUid.set(briefUid, visible);
          return;
        }
        const present = roleRec?.当前在场 === true;
        const mentioned = Boolean(
          recentText
          && (
            (profile?.displayName && recentText.includes(profile.displayName))
            || (profile?.codename && recentText.includes(profile.codename))
          ),
        );
        const stickyRem = Number(nextSticky[charId]?.remainingTurns || 0);
        if (present) {
          nextSticky[charId] = { remainingTurns: ctrl.stickyTurns, updatedAt: Date.now() };
        } else if (stickyRem > 0) {
          nextSticky[charId] = { remainingTurns: stickyRem - 1, updatedAt: Date.now() };
          if (nextSticky[charId].remainingTurns <= 0) delete nextSticky[charId];
        }
        pairedCandidates.push({
          charId,
          detailUid,
          briefUid,
          present,
          sameWork,
          priority: Boolean(profile?.detailPriority),
          mentioned,
          stickyRem,
        });
      }
    });

    // Rank paired auto candidates & promote top `limit` to detail, demote overflow to brief
    pairedCandidates.sort((a, b) => (
      Number(b.present) - Number(a.present)
      || Number(b.priority) - Number(a.priority)
      || Number(b.sameWork) - Number(a.sameWork)
      || Number(b.mentioned) - Number(a.mentioned)
      || (b.stickyRem - a.stickyRem)
      || a.charId.localeCompare(b.charId)
    ));

    let detailSlotsUsed = 0;
    pairedCandidates.forEach(cand => {
      const promote = (cand.present || cand.mentioned || cand.stickyRem > 0) && detailSlotsUsed < limit;
      if (promote) {
        detailSlotsUsed += 1;
        desiredByUid.set(cand.detailUid, true);
        desiredByUid.set(cand.briefUid, false);
      } else {
        desiredByUid.set(cand.detailUid, false);
        desiredByUid.set(cand.briefUid, true);
      }
    });

    // Route A chapter / world entry gating (only when multiple worlds or chapters exist)
    entries.forEach((entry, idx) => {
      const uid = getEntryUid(entry, idx);
      if (desiredByUid.has(uid)) return;
      const cls = classifyWorldbookEntry(entry);
      if (cls.scope === 'core') return;
      const entryOverride = normalizeOverrideMode(overrides[uid]);
      if (entryOverride === 'on') {
        desiredByUid.set(uid, true);
        return;
      }
      if (entryOverride === 'off') {
        desiredByUid.set(uid, false);
        return;
      }
      if (cls.kind === 'chapter' && cls.workId) {
        const isFree = control.自由模式 === true || state.世界?.模式 === '自由模式';
        const match = !isFree && cls.workId === activeWorkId && (!cls.chapterNum || cls.chapterNum === activeChapter);
        desiredByUid.set(uid, match);
      } else if (cls.scope === 'world' && cls.workId && !crossWorld) {
        desiredByUid.set(uid, cls.workId === activeWorkId);
      }
    });

    saveWbCtrlState({ ...ctrl, stickyQueue: nextSticky });

    let changedCount = 0;
    const updatedEntries = entries.map((entry, idx) => {
      const uid = getEntryUid(entry, idx);
      if (!desiredByUid.has(uid)) return entry;
      const targetEnabled = Boolean(desiredByUid.get(uid));
      const curEnabled = isWorldbookEntryEnabled(entry);
      if (targetEnabled === curEnabled) return entry;
      changedCount += 1;
      const nextEntry = { ...entry, enabled: targetEnabled };
      if (typeof nextEntry.disable === 'boolean') nextEntry.disable = !targetEnabled;
      return nextEntry;
    });

    if (changedCount > 0) {
      const wbApi = resolveWorldbookApi();
      if (wbApi.updateWorldbookWith) {
        await wbApi.updateWorldbookWith(wbName, list => {
          const arr = worldbookEntryList(list);
          return arr.map((entry, idx) => {
            const uid = getEntryUid(entry, idx);
            if (!desiredByUid.has(uid)) return entry;
            const targetEnabled = Boolean(desiredByUid.get(uid));
            const nextEntry = { ...entry, enabled: targetEnabled };
            if (typeof nextEntry.disable === 'boolean') nextEntry.disable = !targetEnabled;
            return nextEntry;
          });
        });
      } else if (wbApi.replaceWorldbook) {
        await wbApi.replaceWorldbook(wbName, updatedEntries);
      }
      invalidateWorldbookCache();
      worldbookReadCache = { name: wbName, entries: updatedEntries, at: Date.now() };
      lastWorldbookEntries = updatedEntries;
    }

    return { ok: true, worldbookName: wbName, changedCount, detailSlotsUsed, limit };
  }

  // =========================================================================
  // 7. ROOT FIX FOR D-03 (syncTransPromptInjection — STRICT if / else if!)
  // =========================================================================
  function loadTransPromptState() {
    const map = storageGet(TRANS_PROMPT_KEY, {});
    return map?.[currentChatKey()] || null;
  }

  function saveTransPromptState(nextState) {
    const map = storageGet(TRANS_PROMPT_KEY, {}) || {};
    if (nextState) map[currentChatKey()] = nextState;
    else delete map[currentChatKey()];
    storageSet(TRANS_PROMPT_KEY, map);
    return nextState;
  }

  function resolvePromptInjectApi() {
    const th = HOST.TavernHelper || globalThis.TavernHelper || {};
    const ctx = liveContext();
    const inject = typeof injectPrompts === 'function'
      ? injectPrompts
      : (typeof HOST.injectPrompts === 'function'
        ? HOST.injectPrompts
        : (typeof th.injectPrompts === 'function' ? th.injectPrompts : null));
    const uninject = typeof uninjectPrompts === 'function'
      ? uninjectPrompts
      : (typeof HOST.uninjectPrompts === 'function'
        ? HOST.uninjectPrompts
        : (typeof th.uninjectPrompts === 'function' ? th.uninjectPrompts : null));
    const setExtensionPrompt = typeof ctx?.setExtensionPrompt === 'function'
      ? ctx.setExtensionPrompt.bind(ctx)
      : (typeof HOST.setExtensionPrompt === 'function'
        ? HOST.setExtensionPrompt
        : (typeof globalThis.setExtensionPrompt === 'function' ? globalThis.setExtensionPrompt : null));
    return { inject, uninject, setExtensionPrompt };
  }

  // ROOT FIX FOR D-03: STRICTLY `if (api.inject) { ... } else if (api.setExtensionPrompt) { ... }`!
  function syncTransPromptInjection(overrideState = undefined) {
    const tp = overrideState === undefined ? loadTransPromptState() : overrideState;
    const api = resolvePromptInjectApi();
    if (tp && Number(tp.remainingTurns) > 0 && safeText(tp.content).trim()) {
      const text = `${safeText(tp.content).trim()}（过渡倒计时：剩余 ${Number(tp.remainingTurns)} 轮）`;
      let driver = 'none';
      if (api.inject) {
        driver = 'injectPrompts';
        try {
          api.inject([{
            id: TRANS_PROMPT_INJECT_ID,
            position: 'in_chat',
            depth: 1,
            role: 'system',
            content: text,
            should_scan: false,
          }]);
        } catch {}
      } else if (api.setExtensionPrompt) {
        driver = 'setExtensionPrompt';
        try {
          api.setExtensionPrompt(TRANS_PROMPT_INJECT_ID, text, 1, 1);
        } catch {}
      }
      return { active: true, remainingTurns: Number(tp.remainingTurns), content: text, driver };
    }
    let driver = 'none';
    if (api.uninject) {
      driver = 'uninjectPrompts';
      try { api.uninject([TRANS_PROMPT_INJECT_ID]); } catch {}
    } else if (api.setExtensionPrompt) {
      driver = 'setExtensionPrompt';
      try { api.setExtensionPrompt(TRANS_PROMPT_INJECT_ID, '', 1, 0); } catch {}
    }
    return { active: false, remainingTurns: 0, content: '', driver };
  }

  function activateTransPrompt({ fromLabel = '', toLabel = '', turns = 3 } = {}) {
    const safeTurns = Math.round(clampNumber(turns, 1, 5, 3));
    const nextState = {
      fromLabel: safeText(fromLabel, '上一阶段'),
      toLabel: safeText(toLabel, '新阶段'),
      remainingTurns: safeTurns,
      content: `[系统过渡提示 · _ks_trans_prompt] 剧情刚从「${safeText(fromLabel, '上一阶段')}」切换/推进至「${safeText(toLabel, '新阶段')}」。请在接下来 ${safeTurns} 轮内自然承接前情、交代地点转换与同伴立场，倒计时结束后恢复常规叙事。`,
      createdAt: Date.now(),
    };
    saveTransPromptState(nextState);
    return syncTransPromptInjection(nextState);
  }

  function tickTransPromptTurn() {
    const tp = loadTransPromptState();
    if (!tp) {
      syncTransPromptInjection(null);
      return { active: false, remainingTurns: 0, expired: false };
    }
    const nextTurns = Math.max(0, Math.trunc(Number(tp.remainingTurns) || 0) - 1);
    if (nextTurns <= 0) {
      saveTransPromptState(null);
      syncTransPromptInjection(null);
      return { active: false, remainingTurns: 0, expired: true };
    }
    const updated = { ...tp, remainingTurns: nextTurns };
    saveTransPromptState(updated);
    return { ...syncTransPromptInjection(updated), expired: false };
  }

  // =========================================================================
  // 8. Route A Plot Operations (Advance, Undo, Modes, Scattered Clues, Switch World)
  // =========================================================================
  function loadPlotBackup() {
    const map = storageGet(PLOT_BACKUP_KEY, {});
    return map?.[currentChatKey()] || null;
  }

  function savePlotBackup(backup) {
    const map = storageGet(PLOT_BACKUP_KEY, {}) || {};
    if (backup) map[currentChatKey()] = backup;
    else delete map[currentChatKey()];
    storageSet(PLOT_BACKUP_KEY, map);
    return backup;
  }

  async function jumpToChapter({ workId, chapter, chapterTitle, location } = {}) {
    const prevState = currentState();
    const targetWorld = getWorldEntry(workId || prevState.世界?.作品ID);
    const chapters = Array.isArray(targetWorld.chapters) ? targetWorld.chapters : [];
    const targetNum = Math.max(1, Math.round(Number(chapter) || 1));
    const chObj = chapters.find(c => Number(c.num) === targetNum) || null;
    const resolvedTitle = safeText(chapterTitle || chObj?.title || `第${targetNum}章`).trim();
    const resolvedLoc = location
      ? (typeof location === 'string' ? { id: chObj?.defaultLocation?.id || '', 显示名: location } : location)
      : {
          id: chObj?.defaultLocation?.id || targetWorld.defaultLocation?.id || '',
          显示名: chObj?.defaultLocation?.name || targetWorld.defaultLocation?.name || prevState.世界?.地点?.显示名 || '未记录地点',
        };

    const backup = {
      savedAt: Date.now(),
      workId: safeText(prevState.世界?.作品ID || targetWorld.id),
      workName: safeText(prevState.世界?.大版本 || targetWorld.name),
      chapter: Number(prevState.世界?.章节号) || 1,
      chapterTitle: safeText(prevState.世界?.章节名 || ''),
      worldSnapshot: cloneJson(prevState.世界 || {}),
      plotSnapshot: cloneJson(prevState.剧情状态 || {}),
      controlSnapshot: cloneJson(prevState.控制 || {}),
    };
    savePlotBackup(backup);

    const fromLabel = `${backup.workName}·第${backup.chapter}章（${backup.chapterTitle || '当前'}）`;
    const toLabel = `${targetWorld.name}·第${targetNum}章（${resolvedTitle}）`;

    await commitMvuChanges(stat => {
      stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
      stat.世界.作品ID = targetWorld.id;
      stat.世界.大版本 = targetWorld.name;
      stat.世界.小版本 = targetWorld.version || `${targetWorld.name} / v0.1`;
      stat.世界.章节号 = targetNum;
      stat.世界.章节名 = resolvedTitle;
      stat.世界.地点 = resolvedLoc;
      if (stat.世界.模式 !== '性爱场景') {
        stat.世界.模式 = stat.控制?.自由模式 ? '自由模式' : '主线';
      }
      stat.身份 = stat.身份 && typeof stat.身份 === 'object' ? stat.身份 : {};
      stat.身份.所在地点 = resolvedLoc.显示名;
      stat.剧情状态 = stat.剧情状态 && typeof stat.剧情状态 === 'object' ? stat.剧情状态 : {};
      if (chObj?.summary) stat.剧情状态.长期目标 = chObj.summary;
      return true;
    }, { source: 'plot-jump-chapter' });

    const transPrompt = activateTransPrompt({ fromLabel, toLabel, turns: 3 });
    await syncWorldbook(true);
    refreshStatusBars();
    return { ok: true, workId: targetWorld.id, chapter: targetNum, chapterTitle: resolvedTitle, backup, transPrompt };
  }

  async function advancePlotChapter(opts = {}) {
    const state = currentState();
    const world = getWorldEntry(opts.workId || state.世界?.作品ID);
    const curCh = Math.max(1, Math.round(Number(state.世界?.章节号) || 1));
    const nextCh = opts.chapter ? Number(opts.chapter) : curCh + 1;
    const chapters = Array.isArray(world.chapters) ? world.chapters : [];
    const nextMeta = chapters.find(c => Number(c.num) === nextCh);
    const title = opts.chapterTitle || nextMeta?.title || `第${nextCh}章 续章`;
    return jumpToChapter({
      workId: world.id,
      chapter: nextCh,
      chapterTitle: title,
      location: opts.location || null,
    });
  }

  async function undoLastPlotJump() {
    const backup = loadPlotBackup();
    if (!backup || !backup.worldSnapshot) {
      return { ok: false, reason: '没有可撤销的章节跳转备份' };
    }
    await commitMvuChanges(stat => {
      stat.世界 = cloneJson(backup.worldSnapshot);
      if (backup.plotSnapshot) stat.剧情状态 = cloneJson(backup.plotSnapshot);
      if (backup.controlSnapshot) stat.控制 = cloneJson(backup.controlSnapshot);
      if (stat.身份 && backup.worldSnapshot?.地点?.显示名) {
        stat.身份.所在地点 = backup.worldSnapshot.地点.显示名;
      }
      return true;
    }, { source: 'plot-undo-jump' });
    savePlotBackup(null);
    saveTransPromptState(null);
    syncTransPromptInjection(null);
    await syncWorldbook(true);
    refreshStatusBars();
    return {
      ok: true,
      restoredWorkId: backup.workId,
      restoredChapter: backup.chapter,
      restoredTitle: `${backup.workName} · 第${backup.chapter}章 ${backup.chapterTitle}`,
    };
  }

  async function toggleFreeMode(nextVal) {
    let applied = false;
    await commitMvuChanges(stat => {
      stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
      stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
      applied = typeof nextVal === 'boolean' ? nextVal : !Boolean(stat.控制.自由模式);
      stat.控制.自由模式 = applied;
      if (applied) {
        stat.控制.跨作品启用 = true;
        stat.控制.自由探索模式 = false;
        stat.控制.后日谈模式 = false;
        // D-10 preservation: never clobber 性爱场景!
        if (stat.世界.模式 !== '性爱场景') stat.世界.模式 = '自由模式';
      } else if (stat.世界.模式 === '自由模式') {
        stat.世界.模式 = '主线';
      }
      return true;
    }, { source: 'toggle-free-mode' });
    await syncWorldbook(true);
    refreshStatusBars();
    return { ok: true, freeMode: applied };
  }

  async function toggleFreeExploreMode(nextVal) {
    let applied = false;
    await commitMvuChanges(stat => {
      stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
      stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
      applied = typeof nextVal === 'boolean' ? nextVal : !Boolean(stat.控制.自由探索模式);
      stat.控制.自由探索模式 = applied;
      if (applied) {
        stat.控制.自由模式 = false;
        if (stat.世界.模式 !== '性爱场景') stat.世界.模式 = '自由探索';
      } else if (stat.世界.模式 === '自由探索') {
        stat.世界.模式 = '主线';
      }
      return true;
    }, { source: 'toggle-free-explore' });
    refreshStatusBars();
    return { ok: true, freeExploreMode: applied };
  }

  async function toggleEpilogueMode(nextVal) {
    let applied = false;
    await commitMvuChanges(stat => {
      stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
      stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
      applied = typeof nextVal === 'boolean' ? nextVal : !Boolean(stat.控制.后日谈模式);
      stat.控制.后日谈模式 = applied;
      if (applied) {
        stat.控制.自由模式 = false;
        if (stat.世界.模式 !== '性爱场景') stat.世界.模式 = '后日谈';
      } else if (stat.世界.模式 === '后日谈') {
        stat.世界.模式 = '主线';
      }
      return true;
    }, { source: 'toggle-epilogue' });
    refreshStatusBars();
    return { ok: true, epilogueMode: applied };
  }

  async function switchWorldCartridge(workId) {
    const world = getWorldEntry(workId);
    if (!world) return { ok: false, reason: '未找到目标世界卡带' };
    return jumpToChapter({ workId: world.id, chapter: world.defaultChapter || 1 });
  }

  async function setScatteredLocation(charIdOrName, siteText) {
    const key = safeText(charIdOrName).trim();
    if (!isSafeKey(key)) return { ok: false, reason: '线索键名无效' };
    const cleanSite = safeText(siteText).trim();
    await commitMvuChanges(stat => {
      stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
      stat.控制.散落地点 = stat.控制.散落地点 && typeof stat.控制.散落地点 === 'object' ? stat.控制.散落地点 : {};
      if (!cleanSite) delete stat.控制.散落地点[key];
      else stat.控制.散落地点[key] = cleanSite;
      return true;
    }, { source: 'edit-scattered-location' });
    refreshStatusBars();
    return { ok: true, key, site: cleanSite };
  }

  // =========================================================================
  // 9. Dual-Form Switcher (D-07 Canonical Display Names) & Micro-Edits
  // =========================================================================
  async function switchCharacterForm(charId, targetForm) {
    if (!isSafeKey(charId)) return { ok: false, reason: '无效角色ID' };
    const cleanTarget = safeText(targetForm).trim();
    if (!cleanTarget) return { ok: false, reason: '形态名称不能为空' };

    const profile = getParsedCharacter(charId);
    const state = currentState();
    const record = state.角色状态?.[charId];
    const availableForms = (Array.isArray(record?.可用形态) && record.可用形态.length)
      ? [...record.可用形态]
      : (profile?.forms?.length ? [...profile.forms] : []);

    // Resolve canonical display name (never raw slug if canonical display form matches)
    let canonical = cleanTarget;
    const exactMatch = availableForms.find(f => f === cleanTarget);
    if (exactMatch) {
      canonical = exactMatch;
    } else {
      const ciMatch = availableForms.find(f => f.toLowerCase() === cleanTarget.toLowerCase());
      if (ciMatch) canonical = ciMatch;
      else if (availableForms.length === 0) availableForms.push(canonical);
      else availableForms.push(canonical);
    }

    const res = await commitMvuChanges(stat => {
      stat.角色状态 = stat.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
      if (!stat.角色状态[charId]) {
        stat.角色状态[charId] = {
          显示名: profile?.displayName || charId,
          当前在场: true,
          好感度: 20,
          信任度: 30,
          情欲度: 0,
          当前形态: canonical,
          可用形态: availableForms,
          多形态支持: availableForms.length > 1,
        };
      } else {
        stat.角色状态[charId].当前形态 = canonical;
        stat.角色状态[charId].可用形态 = availableForms;
        stat.角色状态[charId].多形态支持 = availableForms.length > 1;
      }
      return true;
    }, { source: 'switch-character-form' });

    refreshStatusBars(res?.data?.stat_data || null);
    dispatchHostEvent('ks:form-changed', { charId, form: canonical, forms: availableForms });
    return { ok: true, charId, form: canonical, forms: availableForms };
  }

  async function microEditWorldField(field, nextValue) {
    const clean = safeText(nextValue).trim();
    if (field === 'location') {
      if (!clean || clean.length > 140) return { ok: false, reason: '地点名称不能为空且需在 140 字以内' };
      const res = await commitMvuChanges(stat => {
        stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
        stat.世界.地点 = stat.世界.地点 && typeof stat.世界.地点 === 'object' ? stat.世界.地点 : { id: '', 显示名: '' };
        stat.世界.地点.显示名 = clean;
        stat.身份 = stat.身份 && typeof stat.身份 === 'object' ? stat.身份 : {};
        stat.身份.所在地点 = clean;
        return true;
      }, { source: 'micro-edit-location' });
      refreshStatusBars(res?.data?.stat_data || null);
      return { ok: true, field, value: clean };
    }
    if (field === 'time') {
      if (!clean || clean.length > 64) return { ok: false, reason: '时间格式无效' };
      const res = await commitMvuChanges(stat => {
        stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
        stat.世界.时间点 = clean;
        return true;
      }, { source: 'micro-edit-time' });
      refreshStatusBars(res?.data?.stat_data || null);
      return { ok: true, field, value: clean };
    }
    if (field === 'goal') {
      if (!clean || clean.length > 200) return { ok: false, reason: '目标不能为空且需在 200 字以内' };
      const res = await commitMvuChanges(stat => {
        stat.身份 = stat.身份 && typeof stat.身份 === 'object' ? stat.身份 : {};
        stat.身份.当前目标 = clean;
        stat.剧情状态 = stat.剧情状态 && typeof stat.剧情状态 === 'object' ? stat.剧情状态 : {};
        stat.剧情状态.长期目标 = clean;
        return true;
      }, { source: 'micro-edit-goal' });
      refreshStatusBars(res?.data?.stat_data || null);
      return { ok: true, field, value: clean };
    }
    return { ok: false, reason: `不支持的世界字段：${field}` };
  }

  async function microEditPlayerMoney(nextAmount, currencyId = '') {
    const num = Number(nextAmount);
    if (!Number.isFinite(num)) return { ok: false, reason: '金额必须为有效数字' };
    const safeVal = Math.round(clampNumber(num, 0, 999999999, 0));
    const curKey = safeText(currencyId).trim();
    const res = await commitMvuChanges(stat => {
      stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
      if (!curKey || curKey === 'primary' || curKey === '金钱') {
        stat.持有.金钱 = safeVal;
      } else {
        if (!isSafeKey(curKey)) return false;
        stat.持有.多币种 = stat.持有.多币种 && typeof stat.持有.多币种 === 'object' ? stat.持有.多币种 : {};
        stat.持有.多币种[curKey] = safeVal;
      }
      return true;
    }, { source: 'micro-edit-money' });
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, currencyId: curKey || '金钱', value: safeVal };
  }

  async function microEditCharacterMetric(charId, metric, nextValue) {
    if (!isSafeKey(charId)) return { ok: false, reason: '无效角色ID' };
    if (metric === 'attitude') {
      const clean = safeText(nextValue).trim();
      if (!validateAttitudeFormat(clean)) {
        return {
          ok: false,
          reason: '当前态度必须严格符合五段格式：称呼：...；语气：...；行为：...；边界：...；变化原因：...',
        };
      }
      let found = false;
      const res = await commitMvuChanges(stat => {
        const rec = stat.角色状态?.[charId];
        if (!rec || typeof rec !== 'object') return false;
        found = true;
        rec.当前态度 = clean;
        return true;
      }, { source: 'micro-edit-attitude' });
      if (!found) return { ok: false, reason: '未找到目标角色记录' };
      refreshStatusBars(res?.data?.stat_data || null);
      return { ok: true, charId, metric, value: clean };
    }

    const num = Number(nextValue);
    if (!Number.isFinite(num)) return { ok: false, reason: '数值必须为有效数字' };
    if (metric !== 'affection' && metric !== 'trust' && metric !== 'desire') {
      return { ok: false, reason: `不支持的角色指标：${metric}` };
    }

    let applied = 0;
    let stageName = '';
    let found = false;
    let blockedReason = '';

    const res = await commitMvuChanges(stat => {
      const rec = stat.角色状态?.[charId];
      if (!rec || typeof rec !== 'object') return false;
      found = true;
      if (metric === 'affection') {
        applied = Math.round(clampNumber(num, -100, 100, 0));
        const stg = affectionStageFor(applied);
        stageName = stg.name;
        rec.好感度 = applied;
        rec._关系阶段 = stageName;
        rec.当前态度 = normalizeAttitudeValue(rec.当前态度, stg.attitude);
      } else if (metric === 'trust') {
        applied = Math.round(clampNumber(num, 0, 100, 0));
        stageName = trustStageFor(applied).name;
        rec.信任度 = applied;
        rec._信任阶段 = stageName;
      } else if (metric === 'desire') {
        if (isDesireProtected(charId, rec, stat)) {
          blockedReason = '当前角色已开启特殊情欲保护锁';
          return false;
        }
        applied = Math.round(clampNumber(num, 0, 100, 0));
        stageName = desireStageFor(applied).name;
        rec.情欲度 = applied;
        rec._情欲阶段 = stageName;
      }
      return true;
    }, { source: `micro-edit-${metric}` });

    if (!found) return { ok: false, reason: '未找到目标角色记录' };
    if (blockedReason) return { ok: false, reason: blockedReason };
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, charId, metric, value: applied, stage: stageName };
  }

  // =========================================================================
  // 10. Custom Visuals IDB Engine & Strict CSS url() Hardening
  // =========================================================================
  let visualIdbPromise = null;
  let customVisualConfig = { schemaVersion: 1, backgroundUrl: '', backgroundLocalId: '', scrim: 42, characters: {} };
  let customVisualLocalIndex = { schemaVersion: 1, items: {} };

  // STRICT CSS url() HARDENING: rejects quotes, parens, backslashes, whitespace, javascript:/vbscript:
  function normalizeCustomImageUrl(raw, { allowTrustedBlob = false } = {}) {
    const text = safeText(raw).trim();
    if (!text) return { ok: false, error: '请输入图片链接。' };
    if (text.length > 2048) return { ok: false, error: '链接过长（超过 2048 字符）。' };
    if (/["'()\\\s<>`{}]/.test(text)) {
      return { ok: false, error: '链接包含禁止字符（引号、括号、反斜杠或空白），已拒绝。' };
    }
    if (/^(?:javascript|vbscript|file|data):/i.test(text)) {
      return { ok: false, error: '不支持该协议，请仅使用 https://、http:// 或相对路径。' };
    }
    if (/^blob:/i.test(text)) {
      if (allowTrustedBlob && Array.from(blobUrlMap.values()).includes(text)) {
        return { ok: true, url: text };
      }
      return { ok: false, error: '外部 blob: 链接无效，请通过本地上传写入。' };
    }
    if (text.startsWith('/') && !text.startsWith('//')) {
      return { ok: true, url: text };
    }
    try {
      const parsed = new URL(text);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: '仅支持 https:// 或 http:// 图片直链。' };
      }
      if (/["'()\\\s<>`{}]/.test(parsed.href)) {
        return { ok: false, error: '解析后的链接包含危险字符，已拒绝。' };
      }
      return { ok: true, url: parsed.href };
    } catch {
      return { ok: false, error: '图片链接格式无效。' };
    }
  }

  function safeCssBackgroundUrl(rawUrl, opts = {}) {
    const check = normalizeCustomImageUrl(rawUrl, opts);
    if (!check.ok) return '';
    return `url("${check.url}")`;
  }

  function buildMonogramSvgDataUri(monogram = '?', bgHex = '#0ea5e9', accentHex = '#f59e0b') {
    const safeChar = safeText(monogram, '?').slice(0, 2).replace(/[<>&"']/g, '');
    const safeBg = /^#[0-9a-f]{3,8}$/i.test(bgHex) ? bgHex : '#0ea5e9';
    const safeAc = /^#[0-9a-f]{3,8}$/i.test(accentHex) ? accentHex : '#f59e0b';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${safeBg}"/><stop offset="100%" stop-color="${safeAc}"/></linearGradient></defs><rect width="120" height="120" rx="22" fill="url(#g)"/><circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2"/><text x="60" y="72" text-anchor="middle" fill="#ffffff" font-size="46" font-weight="700" font-family="system-ui,sans-serif">${safeChar}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function loadCustomVisualConfig() {
    const raw = storageGet(VISUAL_CONFIG_KEY, null);
    if (raw && typeof raw === 'object') {
      customVisualConfig = {
        schemaVersion: 1,
        backgroundUrl: normalizeCustomImageUrl(raw.backgroundUrl).ok ? normalizeCustomImageUrl(raw.backgroundUrl).url : '',
        backgroundLocalId: safeText(raw.backgroundLocalId).trim(),
        scrim: clampNumber(raw.scrim, 0, 85, 42),
        characters: raw.characters && typeof raw.characters === 'object' ? raw.characters : {},
      };
    }
    const localRaw = storageGet(VISUAL_LOCAL_INDEX_KEY, null);
    if (localRaw && typeof localRaw === 'object') {
      customVisualLocalIndex = {
        schemaVersion: 1,
        items: localRaw.items && typeof localRaw.items === 'object' ? localRaw.items : {},
      };
    }
    return customVisualConfig;
  }

  function saveCustomVisualConfig() {
    storageSet(VISUAL_CONFIG_KEY, customVisualConfig);
    storageSet(VISUAL_LOCAL_INDEX_KEY, customVisualLocalIndex);
  }

  function openVisualIdb() {
    if (visualIdbPromise) return visualIdbPromise;
    const idb = HOST.indexedDB || globalThis.indexedDB;
    if (!idb) return Promise.resolve(null);
    visualIdbPromise = new Promise(resolve => {
      try {
        const req = idb.open(VISUAL_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VISUAL_IDB_STORE)) {
            db.createObjectStore(VISUAL_IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return visualIdbPromise;
  }

  async function uploadCustomVisualBlob(slotKey, blob) {
    if (!isSafeKey(slotKey)) return { ok: false, error: '无效槽位键名' };
    const db = await openVisualIdb();
    if (!db) return { ok: false, error: '当前环境不支持 IndexedDB 本地存储' };
    const id = `local_${slotKey}_${Date.now()}`;
    await new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readwrite');
        tx.objectStore(VISUAL_IDB_STORE).put({ id, blob, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('写入失败'));
      } catch (e) {
        reject(e);
      }
    });
    const urlApi = HOST.URL || URL;
    const objUrl = typeof urlApi?.createObjectURL === 'function' ? urlApi.createObjectURL(blob) : '';
    if (objUrl) blobUrlMap.set(id, objUrl);
    customVisualLocalIndex.items[id] = { id, slotKey, updatedAt: Date.now() };

    if (slotKey === 'background') {
      customVisualConfig.backgroundLocalId = id;
    } else {
      const [charId, kind] = slotKey.split('::');
      if (isSafeKey(charId) && (kind === 'avatar' || kind === 'portrait')) {
        customVisualConfig.characters[charId] = customVisualConfig.characters[charId] || {};
        customVisualConfig.characters[charId][`${kind}LocalId`] = id;
      }
    }
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, id, objectUrl: objUrl };
  }

  async function preloadVisualBlobs() {
    const db = await openVisualIdb();
    if (!db) return 0;
    const urlApi = HOST.URL || URL;
    if (typeof urlApi?.createObjectURL !== 'function') return 0;
    let count = 0;
    await new Promise(resolve => {
      try {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readonly');
        const req = tx.objectStore(VISUAL_IDB_STORE).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.forEach(row => {
            if (row?.id && row.blob && !blobUrlMap.has(row.id)) {
              try {
                blobUrlMap.set(row.id, urlApi.createObjectURL(row.blob));
                count += 1;
              } catch {}
            }
          });
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return count;
  }

  function setCustomVisualUrl(target, rawUrl, charId = '') {
    if (!rawUrl || !safeText(rawUrl).trim()) {
      if (target === 'background') {
        customVisualConfig.backgroundUrl = '';
        customVisualConfig.backgroundLocalId = '';
      } else if (isSafeKey(charId) && (target === 'avatar' || target === 'portrait')) {
        if (customVisualConfig.characters[charId]) {
          delete customVisualConfig.characters[charId][`${target}Url`];
          delete customVisualConfig.characters[charId][`${target}LocalId`];
        }
      }
      saveCustomVisualConfig();
      refreshStatusBars();
      return { ok: true, cleared: true };
    }
    const check = normalizeCustomImageUrl(rawUrl);
    if (!check.ok) return check;
    if (target === 'background') {
      customVisualConfig.backgroundUrl = check.url;
      customVisualConfig.backgroundLocalId = '';
    } else if (isSafeKey(charId) && (target === 'avatar' || target === 'portrait')) {
      customVisualConfig.characters[charId] = customVisualConfig.characters[charId] || {};
      customVisualConfig.characters[charId][`${target}Url`] = check.url;
      customVisualConfig.characters[charId][`${target}LocalId`] = '';
    } else {
      return { ok: false, error: '无效的图片配置目标' };
    }
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, url: check.url };
  }

  function resolveCharacterVisual(charId, profile) {
    const cfg = customVisualConfig.characters?.[charId] || {};
    const avatarLocal = cfg.avatarLocalId ? blobUrlMap.get(cfg.avatarLocalId) : '';
    const portraitLocal = cfg.portraitLocalId ? blobUrlMap.get(cfg.portraitLocalId) : '';
    const avatarUrl = avatarLocal || (normalizeCustomImageUrl(cfg.avatarUrl).ok ? cfg.avatarUrl : '');
    const portraitUrl = portraitLocal || (normalizeCustomImageUrl(cfg.portraitUrl).ok ? cfg.portraitUrl : '');
    const regMonogramSvg = REG.visualFallbacks?.characterMonograms?.[charId]?.svgDataUri || '';
    const fallbackSvg = regMonogramSvg || buildMonogramSvgDataUri(
      profile?.monogram || profile?.displayName?.slice(0, 1) || '?',
      profile?.avatarBg || '#0ea5e9',
      getWorldEntry(profile?.workId)?.accentColor || '#f59e0b',
    );
    return {
      avatarUrl: avatarUrl || fallbackSvg,
      portraitUrl: portraitUrl || '',
      hasCustomPortrait: Boolean(portraitUrl),
      hasCustomAvatar: Boolean(avatarUrl),
      monogram: profile?.monogram || profile?.displayName?.slice(0, 1) || '?',
      avatarBg: profile?.avatarBg || '#0ea5e9',
    };
  }

  function resolveBackgroundCssValue() {
    if (customVisualConfig.backgroundLocalId) {
      const localUrl = blobUrlMap.get(customVisualConfig.backgroundLocalId);
      if (localUrl) {
        const cssVal = safeCssBackgroundUrl(localUrl, { allowTrustedBlob: true });
        if (cssVal) return cssVal;
      }
    }
    if (customVisualConfig.backgroundUrl) {
      return safeCssBackgroundUrl(customVisualConfig.backgroundUrl);
    }
    return '';
  }

  function getCustomVisualConfig() {
    return cloneJson(customVisualConfig);
  }

  // =========================================================================
  // 11. Quick Options Extraction & Composer Fill
  // =========================================================================
  function parseQuickOptions(rawText) {
    const cleaned = safeText(rawText)
      .replace(/```[\s\S]*?```/g, '\n')
      .replace(/<(UpdateVariable|update|thinking|think|ks_whisper|ks_omen|ks_forum_seed)[^>]*>[\s\S]*?<\/\1>/gi, '\n')
      .replace(/<(?:ks_bounty_done|StatusPlaceHolderImpl)[^>]*\/?>/gi, '\n');

    const results = [];
    const seen = new Set();
    const pushOpt = raw => {
      const text = safeText(raw)
        .replace(/^\s*(?:\[\d+\]|（\d+）|\(\d+\)|\d+[.、)）:：\]]|[①②③④⑤⑥⑦⑧⑨⑩]|[-*•]|选项\s*\d+[：:.\s]*)\s*/u, '')
        .replace(/\*\*/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      if (!text || text.length < 2 || seen.has(text)) return;
      seen.add(text);
      results.push(text);
    };

    const ksMatches = [...cleaned.matchAll(/<ks_options\b[^>]*>([\s\S]*?)<\/ks_options>/gi)];
    const selMatches = [...cleaned.matchAll(/<(selection|options)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
    const blockInner = ksMatches.length
      ? ksMatches[ksMatches.length - 1][1]
      : (selMatches.length ? selMatches[selMatches.length - 1][2] : '');

    if (blockInner) {
      const itemMatches = [...blockInner.matchAll(/<(?:option|item|choice)\b[^>]*>([\s\S]*?)<\/(?:option|item|choice)>/gi)];
      if (itemMatches.length) {
        itemMatches.forEach(m => pushOpt(m[1]));
      } else {
        blockInner.split(/\r?\n/).forEach(line => {
          if (line.trim()) pushOpt(line);
        });
      }
      return results.slice(0, 8);
    }

    // Fallback: tail numbered lines
    const tail = cleaned.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(-14);
    const numRe = /^(?:\[\d+\]|（\d+）|\(\d+\)|\d+[.、)）]|①|②|③|④|⑤|⑥|⑦|⑧|选项\s*\d+[：:])\s*\S+/u;
    let best = [];
    let cur = [];
    for (const line of tail) {
      if (numRe.test(line)) cur.push(line);
      else {
        if (cur.length >= 2) best = cur;
        cur = [];
      }
    }
    if (cur.length >= 2) best = cur;
    best.forEach(pushOpt);
    return results.slice(0, 8);
  }

  function getLatestQuickOptions() {
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const msg = chat[i];
      if (!msg || msg.is_user || msg.is_system) continue;
      const opts = parseQuickOptions(msg.mes || '');
      if (opts.length) return opts;
      break;
    }
    if (DOC) {
      const aiMsgs = queryAll(DOC, '.mes[is_user="false"] .mes_text');
      const latestEl = aiMsgs[aiMsgs.length - 1];
      if (latestEl) {
        const opts = parseQuickOptions(latestEl.textContent || '');
        if (opts.length) return opts;
      }
    }
    return [];
  }

  function fillComposerInput(optionText, { autoSend = false } = {}) {
    const clean = safeText(optionText).trim();
    if (!clean) return { ok: false, reason: '选项为空' };
    const input = DOC ? (queryOne(DOC, '#send_textarea') || queryOne(DOC, 'textarea[name="text"]')) : null;
    if (!input) {
      showToast('warning', '未找到酒馆输入框（#send_textarea）。');
      return { ok: false, reason: '未找到输入框' };
    }
    const prev = safeText(input.value);
    input.value = prev.trim() ? `${prev.replace(/\s+$/, '')}\n${clean}` : clean;
    try {
      if (typeof HOST.Event === 'function') {
        input.dispatchEvent(new HOST.Event('input', { bubbles: true }));
        input.dispatchEvent(new HOST.Event('change', { bubbles: true }));
      }
    } catch {}
    if (autoSend) {
      const sendBtn = queryOne(DOC, '#send_but');
      try { sendBtn?.click?.(); } catch {}
    }
    return { ok: true, value: input.value, autoSend };
  }

  // =========================================================================
  // 12. Regex Disabled Detection Toast (Never modifies ST regex settings!)
  // =========================================================================
  let regexToastDismissed = false;

  function detectRawStatusPlaceholder({ showToastBanner = true } = {}) {
    if (!DOC || !DOC.body) return false;
    const targets = queryAll(DOC, '.mes_text');
    const nodes = targets.length ? targets : [DOC.body];
    for (const node of nodes) {
      const txt = safeText(node.textContent);
      if (txt.includes('<StatusPlaceHolderImpl/>') || txt.includes('<StatusPlaceHolderImpl />')) {
        if (showToastBanner && !regexToastDismissed) renderRegexHintToast();
        return true;
      }
    }
    return false;
  }

  function isRegexNoticeNeeded() {
    return detectRawStatusPlaceholder({ showToastBanner: false });
  }

  function renderRegexHintToast() {
    if (!DOC || !DOC.body || regexToastDismissed) return null;
    const existing = DOC.getElementById ? DOC.getElementById(REGEX_TOAST_ID) : queryOne(DOC, `#${REGEX_TOAST_ID}`);
    if (existing) return existing;
    ensureStyles();
    const toast = el('aside', {
      id: REGEX_TOAST_ID,
      className: 'ks-regex-toast',
      attrs: { role: 'status', 'aria-live': 'polite' },
    }, [
      el('div', { className: 'ks-regex-toast-title', text: '提示：检测到未渲染的状态栏占位符' }),
      el('div', {
        className: 'ks-regex-toast-body',
        text: '请在酒馆「扩展 → 正则 (Regex)」中手动勾选允许当前角色卡的局部正则，然后刷新或重进对话即可正常显示状态栏。',
      }),
      el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-sm ks-btn-primary',
        text: '知道了',
        on: {
          click: () => {
            regexToastDismissed = true;
            removeNode(toast);
          },
        },
      }),
    ]);
    DOC.body.appendChild(toast);
    return toast;
  }

  // =========================================================================
  // 13. v3 4-Section Status Bar Hydration & Lazy IntersectionObserver
  // =========================================================================
  let selectedRoleId = '';
  let phoneUnreadCount = 0;
  let statusDomObserver = null;
  let statusLazyObserver = null;
  const boundElements = typeof WeakSet === 'function' ? new WeakSet() : null;

  function bindOnce(node, eventName, handler) {
    if (!node || typeof node.addEventListener !== 'function') return;
    const key = `__ksBound_${eventName}`;
    if (node[key]) return;
    node[key] = true;
    const wrapped = ev => {
      if (handledEvents && ev && typeof ev === 'object') {
        if (handledEvents.has(ev)) return;
        handledEvents.add(ev);
      }
      handler(ev);
    };
    node.addEventListener(eventName, wrapped);
    addDisposer(() => {
      try {
        node.removeEventListener?.(eventName, wrapped);
        delete node[key];
      } catch {}
    });
  }

  function normalizeTabName(raw) {
    const v = safeText(raw).trim().toLowerCase();
    if (v === 'overview' || v === 'player' || v === '概览') return 'overview';
    if (v === 'roles' || v === 'status' || v === '角色') return 'roles';
    if (v === 'inventory' || v === '持有' || v === '背包') return 'inventory';
    if (v === 'plot' || v === 'story' || v === '剧情') return 'plot';
    return 'overview';
  }

  function setStatusRootTab(root, tabName) {
    const tab = normalizeTabName(tabName);
    writeDataAttr(root, 'data-tab', 'tab', tab);
    queryAll(root, '[data-ks-tab], [data-tab]').forEach(btn => {
      if (btn === root) return;
      const btnTab = normalizeTabName(readDataAttr(btn, 'data-ks-tab', 'ksTab') || readDataAttr(btn, 'data-tab', 'tab'));
      const active = btnTab === tab;
      btn.classList?.toggle?.('is-active', active);
      btn.classList?.toggle?.('custom-is-active', active);
      btn.setAttribute?.('aria-selected', active ? 'true' : 'false');
    });
    queryAll(root, '[data-ks-pane], [data-pane]').forEach(pane => {
      const paneTab = normalizeTabName(readDataAttr(pane, 'data-ks-pane', 'ksPane') || readDataAttr(pane, 'data-pane', 'pane'));
      const show = paneTab === tab;
      pane.hidden = !show;
      pane.classList?.toggle?.('is-active', show);
      pane.classList?.toggle?.('custom-is-active', show);
    });
  }

  function setFieldText(root, field, value) {
    const text = safeText(value);
    queryAll(root, `[data-field="${field}"]`).forEach(node => {
      node.textContent = text;
    });
  }

  function collectMergedRoles(state) {
    const rolesState = state?.角色状态 && typeof state.角色状态 === 'object' ? state.角色状态 : {};
    const list = [];
    const seen = new Set();

    Object.entries(rolesState).forEach(([charId, rec]) => {
      if (!isSafeKey(charId) || !rec || typeof rec !== 'object') return;
      seen.add(charId);
      const profile = getParsedCharacter(charId);
      const displayName = safeText(rec.显示名 || profile?.displayName || charId).trim();
      const forms = (Array.isArray(rec.可用形态) && rec.可用形态.length)
        ? rec.可用形态
        : (profile?.forms || []);
      const currentForm = safeText(rec.当前形态 || profile?.defaultForm || forms[0] || '').trim();
      const rawDesire = rec.情欲度 !== undefined ? rec.情欲度 : rec.情欲值;
      const appearanceSrc = (rec.外观与衣着 && typeof rec.外观与衣着 === 'object')
        ? rec.外观与衣着
        : (rec.外貌与衣着 && typeof rec.外貌与衣着 === 'object' ? rec.外貌与衣着 : {});
      const nestedBag = rec.背包 && typeof rec.背包 === 'object' && !Array.isArray(rec.背包)
        && (
          (rec.背包.装备 && typeof rec.背包.装备 === 'object')
          || (rec.背包.背包 && typeof rec.背包.背包 === 'object')
          || (rec.背包.素材 && typeof rec.背包.素材 === 'object')
        );
      const gearEquip = nestedBag ? (rec.背包.装备 || {}) : (rec.装备 && typeof rec.装备 === 'object' ? rec.装备 : {});
      const gearBag = nestedBag ? (rec.背包.背包 || {}) : (rec.背包 && typeof rec.背包 === 'object' ? rec.背包 : {});
      const gearMat = nestedBag ? (rec.背包.素材 || {}) : (rec.素材 && typeof rec.素材 === 'object' ? rec.素材 : {});

      list.push({
        id: charId,
        displayName,
        codename: safeText(rec.代号 || profile?.codename || '').trim(),
        identityTag: safeText(rec.身份标签 || profile?.identityTag || '角色').trim(),
        faction: safeText(rec.阵营 || profile?.faction || '').trim(),
        presence: rec.当前在场 === true,
        intimacy: safeText(rec.亲密状态 || (rec.即时状态?.性爱进行中 === true ? '亲密互动中' : '非性爱状态')).trim(),
        affection: Math.round(clampNumber(rec.好感度, -100, 100, 0)),
        affectionStage: safeText(rec._关系阶段 || affectionStageFor(rec.好感度).name),
        trust: Math.round(clampNumber(rec.信任度, 0, 100, 0)),
        trustStage: safeText(rec._信任阶段 || trustStageFor(rec.信任度).name),
        desire: Math.round(clampNumber(rawDesire, 0, 100, 0)),
        desireStage: safeText(rec._情欲阶段 || desireStageFor(rawDesire).name),
        desireProtected: isDesireProtected(charId, rec, state),
        attitude: safeText(rec.当前态度 || affectionStageFor(rec.好感度).attitude),
        power: safeText(rec._战斗力 || rec.战力基准 || profile?.powerTier || 'T6 无战力级'),
        bondAffinity: safeText(rec.羁绊契合度 || '不适用'),
        exclusiveGear: safeText(rec.专属装配 || ''),
        specialMark: safeText(rec.身体资料?.特殊印记 || '无'),
        breakthrough: Math.round(clampNumber(rec.突破阶, 0, 10, 0)),
        innerThought: safeText(rec.心里话 || ''),
        forms,
        currentForm,
        multiForm: Boolean(rec.多形态支持 || forms.length > 1),
        extensions: {
          ...(profile?.extensions || {}),
          ...(rec.扩展特征 && typeof rec.扩展特征 === 'object' ? rec.扩展特征 : {}),
        },
        appearance: {
          外貌: safeText(appearanceSrc.外貌 || profile?.appearanceSummary?.外貌 || '未记录'),
          上装: safeText(appearanceSrc.上装 || profile?.appearanceSummary?.上装 || '未记录'),
          下装: safeText(appearanceSrc.下装 || profile?.appearanceSummary?.下装 || '未记录'),
          饰品: safeText(appearanceSrc.饰品 || profile?.appearanceSummary?.饰品 || '未记录'),
          其他: safeText(appearanceSrc.其他 || profile?.appearanceSummary?.其他 || '未记录'),
        },
        appearanceLines: profile?.appearanceLines || [],
        outfitLines: profile?.outfitLines || [],
        abilities: {
          ...(profile?.abilitiesMap || {}),
          ...(rec.能力 && typeof rec.能力 === 'object' ? rec.能力 : {}),
        },
        relationships: profile?.relationships || [],
        relationshipClues: profile?.relationshipClues || {},
        gear: {
          装备: gearEquip,
          背包: gearBag,
          素材: gearMat,
        },
        knownInfo: rec.已知信息 && typeof rec.已知信息 === 'object' ? rec.已知信息 : {},
        bodyStats: rec.身体资料 && typeof rec.身体资料 === 'object' ? rec.身体资料 : {},
        profile,
        record: rec,
      });
    });

    list.sort((a, b) => Number(b.presence) - Number(a.presence) || (b.affection - a.affection) || a.displayName.localeCompare(b.displayName, 'zh-CN'));
    return list;
  }

  function renderCurrenciesInto(container, state) {
    if (!container) return;
    clearNode(container);
    const workId = state?.世界?.作品ID || getWorldEntry().id;
    const curCfg = getWorldCurrencyConfig(workId);
    const holdings = state?.持有 || {};
    const money = Number.isFinite(Number(holdings.金钱)) ? Math.round(Number(holdings.金钱)) : getDefaultMoney();

    container.appendChild(el('div', { className: 'ks-currency-pill ks-currency-primary' }, [
      el('span', { className: 'ks-currency-label', text: curCfg.primaryName }),
      el('strong', { className: 'ks-currency-value', text: `${money} ${curCfg.primarySymbol}` }),
      el('button', {
        type: 'button',
        className: 'ks-micro-edit-btn',
        text: '✎',
        title: `编辑${curCfg.primaryName}`,
        dataset: { ksMicroEdit: 'money', ksCurrencyId: '金钱' },
        on: { click: ev => { ev.stopPropagation(); openMicroEditPopover('money', ev.currentTarget, { currencyId: '金钱', label: curCfg.primaryName }); } },
      }),
    ]));

    const multi = holdings.多币种 && typeof holdings.多币种 === 'object' ? holdings.多币种 : {};
    const allSpecialIds = new Set([
      ...curCfg.specialCurrencies.map(c => c.id),
      ...Object.keys(multi),
    ]);
    allSpecialIds.forEach(curId => {
      if (!isSafeKey(curId)) return;
      const meta = curCfg.specialMap[curId];
      const label = meta?.name || curId;
      const amt = Math.round(Number(multi[curId] ?? meta?.defaultAmount ?? 0));
      container.appendChild(el('div', { className: 'ks-currency-pill' }, [
        el('span', { className: 'ks-currency-label', text: label }),
        el('strong', { className: 'ks-currency-value', text: String(amt) }),
      ]));
    });
  }

  function renderItemBucketList(container, bucketsObj, emptyText = '暂无记录') {
    if (!container) return;
    clearNode(container);
    let total = 0;
    Object.entries(bucketsObj || {}).forEach(([bucketLabel, map]) => {
      if (!map || typeof map !== 'object') return;
      Object.entries(map).forEach(([key, item]) => {
        if (!isSafeKey(key)) return;
        total += 1;
        const isObj = item && typeof item === 'object';
        const name = isObj ? safeText(item.名称 || item.显示名 || key) : key;
        const desc = isObj ? safeText(item.描述 || item.说明 || item.备注 || '') : safeText(item);
        const qty = isObj && item.数量 !== undefined ? `×${item.数量}` : '';
        const qual = isObj && item.品质 ? `[${item.品质}]` : '';
        const equipped = isObj && item.已装备 === true ? '已装备' : '';
        container.appendChild(el('div', { className: 'ks-list-row' }, [
          el('div', { className: 'ks-list-row-head' }, [
            el('span', { className: 'ks-tag', text: bucketLabel }),
            el('strong', { text: `${qual}${name}` }),
            qty ? el('span', { className: 'ks-muted', text: qty }) : null,
            equipped ? el('span', { className: 'ks-tag ks-tag-accent', text: equipped }) : null,
          ]),
          desc ? el('div', { className: 'ks-list-row-desc', text: desc }) : null,
        ]));
      });
    });
    if (total === 0) {
      container.appendChild(el('div', { className: 'ks-empty', text: emptyText }));
    }
  }

  function hydrateRoleSection(root, state, roles) {
    const rail = queryOne(root, '[data-field="relationRail"]');
    if (!roles.length) {
      if (rail) {
        clearNode(rail);
        rail.appendChild(el('span', { className: 'ks-empty', text: '当前尚无登场角色' }));
      }
      setFieldText(root, 'name', '尚未邂逅角色');
      setFieldText(root, 'roleCodename', '');
      setFieldText(root, 'characterSubtitle', '在对话中结识伙伴后将在此展示档案');
      return;
    }

    let activeRole = roles.find(r => r.id === selectedRoleId) || roles[0];
    selectedRoleId = activeRole.id;

    if (rail) {
      clearNode(rail);
      roles.forEach(role => {
        const vis = resolveCharacterVisual(role.id, role.profile);
        const btn = el('button', {
          type: 'button',
          className: `ks-rail-item${role.id === activeRole.id ? ' is-active' : ''}`,
          dataset: { ksRoleId: role.id },
          on: {
            click: () => {
              selectedRoleId = role.id;
              hydrateRoleSection(root, state, roles);
            },
          },
        }, [
          el('span', {
            className: 'ks-rail-avatar',
            text: vis.monogram,
            style: { backgroundColor: vis.avatarBg },
          }),
          el('span', { className: 'ks-rail-name', text: role.displayName }),
          role.presence ? el('span', { className: 'ks-dot-present', title: '当前在场' }) : null,
        ]);
        rail.appendChild(btn);
      });
    }

    const vis = resolveCharacterVisual(activeRole.id, activeRole.profile);
    const hasAvatar = Boolean(vis.avatarUrl);
    queryAll(root, '[data-field="avatar"]').forEach(img => {
      if (img.tagName === 'IMG') {
        img.src = vis.avatarUrl;
        img.alt = activeRole.displayName;
        img.hidden = !hasAvatar;
      }
    });
    queryAll(root, '[data-field="monogram"]').forEach(mono => {
      mono.textContent = vis.monogram;
      mono.hidden = hasAvatar;
    });
    queryAll(root, '[data-field="portrait"]').forEach(img => {
      if (img.tagName === 'IMG') {
        if (vis.hasCustomPortrait) {
          img.src = vis.portraitUrl;
          img.alt = activeRole.displayName;
          img.hidden = false;
        } else {
          img.hidden = true;
        }
      }
    });

    setFieldText(root, 'name', activeRole.displayName);
    setFieldText(root, 'roleCodename', activeRole.codename || '');
    setFieldText(root, 'characterRoles', activeRole.identityTag || '角色');
    setFieldText(root, 'characterSubtitle', [activeRole.codename, activeRole.faction, activeRole.identityTag].filter(Boolean).join(' · ') || '旅途同伴');
    setFieldText(root, 'presence', activeRole.presence ? '当前在场' : '暂不在场');
    setFieldText(root, 'intimacy', activeRole.intimacy);
    setFieldText(root, 'characterAffection', String(activeRole.affection));
    setFieldText(root, 'characterRelationshipStage', activeRole.affectionStage);
    setFieldText(root, 'characterTrust', `${activeRole.trust} (${activeRole.trustStage})`);
    setFieldText(root, 'characterDesire', activeRole.desireProtected ? '受保护锁' : `${activeRole.desire} (${activeRole.desireStage})`);
    setFieldText(root, 'characterAttitude', activeRole.attitude);
    setFieldText(root, 'combatPower', activeRole.power);
    setFieldText(root, 'affinity', activeRole.bondAffinity);
    setFieldText(root, 'exclusiveGear', activeRole.exclusiveGear || '无');
    setFieldText(root, 'specialMark', activeRole.specialMark || '无');
    setFieldText(root, 'innerThought', activeRole.innerThought || '本轮心里话尚未更新');

    // Dual-Form / Alias Switcher (D-07 canonical display names!)
    const formBars = queryAll(root, '[data-field="roleFormBar"], [data-field="formSwitchSlot"]');
    formBars.forEach(bar => {
      clearNode(bar);
      if (activeRole.forms.length > 1) {
        bar.hidden = false;
        bar.appendChild(el('span', { className: 'ks-form-label', text: '形态：' }));
        activeRole.forms.forEach(formName => {
          const isCurrent = formName === activeRole.currentForm;
          bar.appendChild(el('button', {
            type: 'button',
            className: `ks-form-btn${isCurrent ? ' is-active' : ''}`,
            text: formName,
            dataset: { ksFormTarget: formName, ksRoleId: activeRole.id },
            attrs: { 'aria-pressed': isCurrent ? 'true' : 'false' },
            on: {
              click: async ev => {
                ev.stopPropagation();
                await switchCharacterForm(activeRole.id, formName);
              },
            },
          }));
        });
      } else {
        bar.hidden = true;
      }
    });

    // World-specific Extension Attributes chips
    queryAll(root, '[data-field="roleExtensions"]').forEach(extBox => {
      clearNode(extBox);
      const entries = Object.entries(activeRole.extensions || {}).filter(([, v]) => safeText(v).trim());
      if (!entries.length) {
        extBox.hidden = true;
        return;
      }
      extBox.hidden = false;
      entries.forEach(([k, v]) => {
        extBox.appendChild(el('span', { className: 'ks-ext-chip' }, [
          el('span', { className: 'ks-ext-key', text: `${k}：` }),
          el('strong', { text: safeText(v) }),
        ]));
      });
    });

    // Appearance & Outfit (Character Format v1 multi-line clean, 阶段差异 stripped!)
    const appText = activeRole.appearanceLines.length
      ? activeRole.appearanceLines.join('；')
      : activeRole.appearance.外貌;
    const outfitText = activeRole.outfitLines.length
      ? activeRole.outfitLines.join('；')
      : [activeRole.appearance.上装, activeRole.appearance.下装, activeRole.appearance.饰品, activeRole.appearance.其他]
          .filter(s => s && s !== '未记录').join('；') || '未记录';
    setFieldText(root, 'roleAppearance', appText || '未记录');
    setFieldText(root, 'roleOutfit', outfitText);
    setFieldText(root, 'outfitAppearance', activeRole.appearance.外貌);
    setFieldText(root, 'outfitTop', activeRole.appearance.上装);
    setFieldText(root, 'outfitBottom', activeRole.appearance.下装);
    setFieldText(root, 'outfitAccessory', activeRole.appearance.饰品);
    setFieldText(root, 'outfitOther', activeRole.appearance.其他);

    // Abilities
    queryAll(root, '[data-field="roleAbilities"], [data-field="abilityList"]').forEach(box => {
      clearNode(box);
      const entries = Object.entries(activeRole.abilities || {});
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '暂无已记录能力' }));
        return;
      }
      entries.forEach(([abName, abData]) => {
        const desc = typeof abData === 'string'
          ? abData
          : [abData?.说明, abData?.现实作用, abData?.使用条件 ? `条件：${abData.使用条件}` : ''].filter(Boolean).join(' · ');
        box.appendChild(el('div', { className: 'ks-list-row' }, [
          el('strong', { text: abName }),
          desc ? el('div', { className: 'ks-list-row-desc', text: desc }) : null,
        ]));
      });
    });

    // Relationships clues
    queryAll(root, '[data-field="roleRelationships"], [data-field="relationshipList"]').forEach(box => {
      clearNode(box);
      if (activeRole.relationships.length) {
        activeRole.relationships.forEach(rel => {
          const detailText = [rel.summary, ...(Array.isArray(rel.details) ? rel.details : [])].filter(Boolean).join('；');
          box.appendChild(el('div', { className: 'ks-list-row' }, [
            el('strong', { text: safeText(rel.target) }),
            detailText ? el('div', { className: 'ks-list-row-desc', text: detailText }) : null,
          ]));
        });
        return;
      }
      const clueEntries = Object.entries(activeRole.relationshipClues || {});
      if (!clueEntries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '暂无关系线索' }));
        return;
      }
      clueEntries.forEach(([target, summary]) => {
        box.appendChild(el('div', { className: 'ks-list-row' }, [
          el('strong', { text: target }),
          el('div', { className: 'ks-list-row-desc', text: safeText(summary) }),
        ]));
      });
    });

    // Gear & Carried Items (Track 1 / Track 2 backfilled!)
    queryAll(root, '[data-field="roleGearList"], [data-field="carriedItems"]').forEach(box => {
      renderItemBucketList(box, activeRole.gear, '暂无已记录装备或携带物品');
    });

    // Bind inline micro-edit buttons for selected character
    queryAll(root, '[data-ks-micro-edit="affection"], [data-ks-micro-edit="trust"], [data-ks-micro-edit="attitude"], [data-micro-edit="affection"], [data-micro-edit="trust"], [data-micro-edit="attitude"]').forEach(btn => {
      writeDataAttr(btn, 'data-ks-role-id', 'ksRoleId', activeRole.id);
    });
  }

  function bindStatusRootInteractions(root) {
    if (!root || (boundElements && boundElements.has(root))) return;
    if (boundElements) boundElements.add(root);

    // Tab buttons
    queryAll(root, '[data-ks-tab], [data-tab]').forEach(btn => {
      if (btn === root) return;
      bindOnce(btn, 'click', ev => {
        ev.stopPropagation?.();
        const targetTab = readDataAttr(btn, 'data-ks-tab', 'ksTab') || readDataAttr(btn, 'data-tab', 'tab');
        if (targetTab) setStatusRootTab(root, targetTab);
      });
    });

    // Action buttons
    queryAll(root, '[data-ks-action], [data-ks-status-action]').forEach(btn => {
      bindOnce(btn, 'click', ev => {
        ev.stopPropagation?.();
        const action = readDataAttr(btn, 'data-ks-action', 'ksAction')
          || readDataAttr(btn, 'data-ks-status-action', 'ksStatusAction');
        handleStatusBarAction(action, root, btn);
      });
    });

    // Micro-edit buttons
    queryAll(root, '[data-ks-micro-edit], [data-micro-edit]').forEach(btn => {
      bindOnce(btn, 'click', ev => {
        ev.stopPropagation?.();
        const kind = readDataAttr(btn, 'data-ks-micro-edit', 'ksMicroEdit')
          || readDataAttr(btn, 'data-micro-edit', 'microEdit');
        const roleId = readDataAttr(btn, 'data-ks-role-id', 'ksRoleId') || selectedRoleId;
        openMicroEditPopover(kind, btn, { roleId });
      });
    });
  }

  function handleStatusBarAction(action, root, btn = null) {
    if (action === 'open-plot' || action === 'open-plot-console') return openPlotConsole();
    if (action === 'open-worldbook' || action === 'open-worldbook-console') return openWorldbookConsole();
    if (action === 'open-options' || action === 'open-options-drawer') return openQuickOptions();
    if (action === 'open-phone') return HOST.__KS_PHONE__?.open?.();
    if (action === 'open-visuals') return openVisualsConsole();
    if (action === 'toggle-ui') {
      const cur = readDataAttr(root, 'data-ui-visible', 'uiVisible') !== 'false';
      const next = !cur;
      writeDataAttr(root, 'data-ui-visible', 'uiVisible', next ? 'true' : 'false');
      setFieldText(root, 'uiToggleLabel', next ? '隐藏界面' : '显示界面');
      queryAll(root, '[data-ks-action="toggle-ui"], [data-ks-status-action="toggle-ui"]').forEach(b => {
        b.setAttribute?.('aria-pressed', next ? 'false' : 'true');
      });
      return;
    }
    if (action === 'toggle-collapse') {
      const cur = readDataAttr(root, 'data-collapsed', 'collapsed') === 'true';
      const nextCollapsed = !cur;
      writeDataAttr(root, 'data-collapsed', 'collapsed', nextCollapsed ? 'true' : 'false');
      const targetBtn = btn || queryOne(root, '[data-ks-action="toggle-collapse"], [data-ks-status-action="toggle-collapse"]');
      if (targetBtn) {
        targetBtn.setAttribute?.('aria-expanded', nextCollapsed ? 'false' : 'true');
        const lbl = queryOne(targetBtn, '.ks-status-collapse-label, .custom-ks-status-collapse-label');
        if (lbl) lbl.textContent = nextCollapsed ? '展开' : '折叠';
        const chv = queryOne(targetBtn, '.ks-status-collapse-chevron, .custom-ks-status-collapse-chevron');
        if (chv) chv.textContent = nextCollapsed ? '▾' : '▴';
      }
    }
  }

  function hydrateStatusBar(root, overrideState = null) {
    if (!root || destroyed) return false;
    ensureStyles();
    bindStatusRootInteractions(root);

    const floorMes = findAncestor(root, n => typeof n.getAttribute === 'function' && n.getAttribute('mesid') !== null);
    const floorIdx = floorMes ? Number(floorMes.getAttribute('mesid')) : -1;
    const state = overrideState
      || (Number.isInteger(floorIdx) && floorIdx >= 0 ? readFloorStatData(floorIdx) : null)
      || currentState();

    const world = state.世界 || {};
    const identity = state.身份 || {};
    const plot = state.剧情状态 || {};
    const holdings = state.持有 || {};
    const worldCfg = getWorldEntry(world.作品ID);
    const roles = collectMergedRoles(state);

    // Apply custom background safely (CSS url() hardened!)
    const bgCss = resolveBackgroundCssValue();
    if (root.style) {
      if (bgCss) {
        root.style.backgroundImage = bgCss;
        root.style.backgroundSize = 'cover';
        root.style.backgroundPosition = 'center';
      } else {
        root.style.backgroundImage = '';
      }
    }

    // Ensure default tab is active
    const curTab = readDataAttr(root, 'data-tab', 'tab') || 'overview';
    setStatusRootTab(root, curTab);

    // Topbar & Overview fields
    const locName = safeText(world.地点?.显示名 || identity.所在地点 || '未记录地点');
    const timeStr = safeText(world.时间点 || '时间未知');
    const modeStr = safeText(world.模式 || (state.控制?.自由模式 ? '自由模式' : '主线'));
    const chapterStr = `第${Number(world.章节号) || 1}章 · ${safeText(world.章节名 || '')}`.trim();

    setFieldText(root, 'location', locName);
    setFieldText(root, 'storyLocation', locName);
    setFieldText(root, 'time', timeStr);
    setFieldText(root, 'storyTime', timeStr);
    setFieldText(root, 'mode', modeStr);
    setFieldText(root, 'storyMode', modeStr);
    setFieldText(root, 'worldName', safeText(world.大版本 || worldCfg.name));
    setFieldText(root, 'version', safeText(world.小版本 || worldCfg.version));
    setFieldText(root, 'chapter', chapterStr);
    setFieldText(root, 'goal', safeText(plot.长期目标 || identity.当前目标 || '未设置'));
    setFieldText(root, 'event', safeText(plot.当前事件 || '暂无进行中事件'));
    setFieldText(root, 'lastEvent', safeText(plot.上一事件 || '无'));

    // Player overview
    setFieldText(root, 'playerName', safeText(identity.姓名 || '旅人'));
    setFieldText(root, 'playerGender', safeText(identity.性别与代词 || '未设定'));
    setFieldText(root, 'playerAge', safeText(identity.年龄或外观年龄 || '未设定'));
    setFieldText(root, 'playerRaceOrigin', safeText(identity.种族或出身 || '未设定'));
    setFieldText(root, 'playerIdentityOrigin', safeText(identity.身份来历 || '原作世界本地人'));
    setFieldText(root, 'playerGoal', safeText(identity.当前目标 || '未设置'));
    setFieldText(root, 'playerLocation', safeText(identity.所在地点 || locName));
    setFieldText(root, 'playerSummary', safeText(identity.开局设定摘要 || '未记录'));

    // Currencies (Overview & Inventory)
    queryAll(root, '[data-field="currencies"]').forEach(box => renderCurrenciesInto(box, state));

    // Inventory tab buckets (Zod canonical holdings.资产, tolerating legacy 不动产资产)
    queryAll(root, '[data-field="inventoryItems"], [data-field="playerHoldings"]').forEach(box => {
      renderItemBucketList(box, {
        装备: holdings.装备 || {},
        背包: holdings.背包 || {},
        素材: holdings.素材 || {},
        资产: holdings.资产 || holdings.不动产资产 || {},
      }, '背包与持有物为空');
    });

    // Plot tab lists
    queryAll(root, '[data-field="storyTriggers"]').forEach(box => {
      clearNode(box);
      const entries = Object.entries(plot.剧情触发器 || {});
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '暂无已激活剧情触发器' }));
      } else {
        entries.forEach(([k, v]) => {
          box.appendChild(el('div', { className: 'ks-list-row' }, [
            el('strong', { text: k }),
            el('div', { className: 'ks-list-row-desc', text: typeof v === 'string' ? v : JSON.stringify(v) }),
          ]));
        });
      }
    });

    queryAll(root, '[data-field="worldlineChanges"]').forEach(box => {
      clearNode(box);
      const wlMap = state.世界线?.已发生世界线变化 || state.世界线?.世界线变化 || {};
      const entries = Object.entries(wlMap);
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '世界线尚未产生显著偏移' }));
      } else {
        entries.forEach(([k, v]) => {
          box.appendChild(el('div', { className: 'ks-list-row' }, [
            el('strong', { text: k }),
            el('div', { className: 'ks-list-row-desc', text: safeText(v) }),
          ]));
        });
      }
    });

    // Roles section
    hydrateRoleSection(root, state, roles);

    // Phone unread badge & Quick Options count
    syncPhoneUnreadBadges(phoneUnreadCount);
    const optCount = getLatestQuickOptions().length;
    setFieldText(root, 'actionOptionsCount', String(optCount));

    writeDataAttr(root, 'data-ks-hydrated', 'ksHydrated', '1');
    return true;
  }

  function refreshStatusBars(overrideState = null) {
    if (!DOC || destroyed) return 0;
    const roots = queryAll(DOC, STATUS_ROOT_SELECTOR);
    if (!roots.length) {
      detectRawStatusPlaceholder();
      return 0;
    }
    const latestIdx = roots.length - 1;
    let hydratedCount = 0;

    roots.forEach((root, idx) => {
      const isLatest = idx === latestIdx;
      const alreadyHydrated = readDataAttr(root, 'data-ks-hydrated', 'ksHydrated') === '1';
      if (isLatest || alreadyHydrated || !statusLazyObserver) {
        if (hydrateStatusBar(root, isLatest ? overrideState : null)) hydratedCount += 1;
      } else {
        try { statusLazyObserver.observe(root); } catch { hydrateStatusBar(root, null); }
      }
    });
    return hydratedCount;
  }

  function installStatusObservers() {
    if (!DOC) return;
    const IO = HOST.IntersectionObserver || globalThis.IntersectionObserver;
    if (typeof IO === 'function') {
      try {
        statusLazyObserver = trackObserver(new IO(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting && entry.target) {
              hydrateStatusBar(entry.target, null);
              try { statusLazyObserver?.unobserve?.(entry.target); } catch {}
            }
          });
        }, { rootMargin: '240px 0px' }));
      } catch {
        statusLazyObserver = null;
      }
    }

    const MO = HOST.MutationObserver || globalThis.MutationObserver;
    if (typeof MO === 'function' && DOC.body) {
      let debounceTimer = 0;
      const targetNode = queryOne(DOC, '#chat') || DOC.body;
      try {
        statusDomObserver = trackObserver(new MO(() => {
          if (debounceTimer) return;
          debounceTimer = scheduleTimeout(() => {
            debounceTimer = 0;
            refreshStatusBars();
            detectRawStatusPlaceholder();
          }, 90);
        }));
        statusDomObserver.observe(targetNode, { childList: true, subtree: true });
      } catch {
        statusDomObserver = null;
      }
    }
  }

  function syncPhoneUnreadBadges(count) {
    const safeCount = Math.max(0, Math.round(Number(count) || 0));
    phoneUnreadCount = safeCount;
    if (!DOC) return safeCount;
    const label = safeCount > 99 ? '99+' : String(safeCount);
    queryAll(DOC, '[data-field="phoneUnreadBadge"]').forEach(badge => {
      badge.textContent = label;
      badge.hidden = safeCount <= 0;
    });
    return safeCount;
  }

  // =========================================================================
  // 14. Inline Micro-Edit Popover (Location, Time, Goal, Money, Character Metrics)
  // =========================================================================
  function closeMicroEditPopover() {
    if (!DOC) return;
    const existing = DOC.getElementById ? DOC.getElementById(POPOVER_ID) : queryOne(DOC, `#${POPOVER_ID}`);
    removeNode(existing);
  }

  function openMicroEditPopover(kind, anchorEl, contextInfo = {}) {
    if (!DOC || !DOC.body) return null;
    ensureStyles();
    closeMicroEditPopover();

    const state = currentState();
    const roleId = contextInfo.roleId || selectedRoleId;
    const rec = roleId ? state.角色状态?.[roleId] : null;
    let title = '快捷编辑';
    let initialVal = '';
    let inputType = 'text';
    let hintText = '';

    if (kind === 'location') {
      title = '编辑当前地点';
      initialVal = safeText(state.世界?.地点?.显示名 || state.身份?.所在地点 || '');
    } else if (kind === 'time') {
      title = '编辑当前时间';
      initialVal = safeText(state.世界?.时间点 || '0001-01-01 08:00');
      hintText = '示例：0001-01-01 08:00';
    } else if (kind === 'goal') {
      title = '编辑当前目标';
      initialVal = safeText(state.剧情状态?.长期目标 || state.身份?.当前目标 || '');
    } else if (kind === 'money') {
      title = `编辑${contextInfo.label || '持有资金'}`;
      initialVal = String(Number(state.持有?.金钱 ?? getDefaultMoney()));
      inputType = 'number';
    } else if (kind === 'affection') {
      title = `调整好感度（${safeText(rec?.显示名 || roleId)}）`;
      initialVal = String(Number(rec?.好感度 ?? 0));
      inputType = 'number';
      hintText = '范围：-100 ~ 100';
    } else if (kind === 'trust') {
      title = `调整信任度（${safeText(rec?.显示名 || roleId)}）`;
      initialVal = String(Number(rec?.信任度 ?? 0));
      inputType = 'number';
      hintText = '范围：0 ~ 100';
    } else if (kind === 'attitude') {
      title = `编辑当前态度（${safeText(rec?.显示名 || roleId)}）`;
      initialVal = safeText(rec?.当前态度 || affectionStageFor(rec?.好感度).attitude);
      hintText = '须严格遵循五段格式：称呼：...；语气：...；行为：...；边界：...；变化原因：...';
    } else {
      return null;
    }

    const input = el(kind === 'attitude' ? 'textarea' : 'input', {
      className: 'ks-input',
      type: kind === 'attitude' ? undefined : inputType,
      value: initialVal,
      attrs: kind === 'attitude' ? { rows: '3' } : {},
    });
    const errorEl = el('div', { className: 'ks-error-text', hidden: true });

    const submit = async () => {
      let res = null;
      if (kind === 'location' || kind === 'time' || kind === 'goal') {
        res = await microEditWorldField(kind, input.value);
      } else if (kind === 'money') {
        res = await microEditPlayerMoney(input.value, contextInfo.currencyId || '金钱');
      } else if (kind === 'affection' || kind === 'trust' || kind === 'attitude') {
        res = await microEditCharacterMetric(roleId, kind, input.value);
      }
      if (!res?.ok) {
        errorEl.textContent = res?.reason || '修改失败';
        errorEl.hidden = false;
        return;
      }
      closeMicroEditPopover();
      showToast('success', '已保存修改');
    };

    const pop = el('div', {
      id: POPOVER_ID,
      className: 'ks-popover',
      attrs: { role: 'dialog', 'aria-label': title },
    }, [
      el('div', { className: 'ks-popover-title', text: title }),
      input,
      hintText ? el('div', { className: 'ks-hint-text', text: hintText }) : null,
      errorEl,
      el('div', { className: 'ks-popover-actions' }, [
        el('button', { type: 'button', className: 'ks-btn ks-btn-sm', text: '取消', on: { click: closeMicroEditPopover } }),
        el('button', { type: 'button', className: 'ks-btn ks-btn-sm ks-btn-primary', text: '保存', on: { click: submit } }),
      ]),
    ]);

    DOC.body.appendChild(pop);
    try { input.focus?.(); } catch {}
    return pop;
  }

  // =========================================================================
  // 15. Three Built-In Modals / Drawers + Custom Visuals Modal
  // =========================================================================
  function closeOverlay() {
    if (!DOC) return;
    const existing = DOC.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`);
    removeNode(existing);
  }

  function openOverlay(title, subtitle, renderBody) {
    if (!DOC || !DOC.body) return null;
    ensureStyles();
    closeOverlay();
    closeMicroEditPopover();

    const body = el('div', { className: 'ks-modal-body' });
    const modal = el('div', {
      className: 'ks-modal',
      attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      on: { click: ev => ev.stopPropagation?.() },
    }, [
      el('div', { className: 'ks-modal-header' }, [
        el('div', { className: 'ks-modal-titles' }, [
          el('h3', { className: 'ks-modal-title', text: title }),
          subtitle ? el('p', { className: 'ks-modal-subtitle', text: subtitle }) : null,
        ]),
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm',
          text: '关闭',
          attrs: { 'aria-label': '关闭弹窗' },
          on: { click: closeOverlay },
        }),
      ]),
      body,
    ]);

    const backdrop = el('div', {
      id: OVERLAY_ID,
      className: 'ks-overlay',
      on: { click: closeOverlay },
    }, [modal]);

    DOC.body.appendChild(backdrop);
    if (typeof renderBody === 'function') renderBody(body, backdrop);
    return backdrop;
  }

  // --- Modal 1: Plot Console (/ks-plot-console) ---
  function openPlotConsole() {
    return openOverlay('剧情控制台', '管理 Route A 章节推演、模式切换、世界卡带与散落线索（推进前自动备份，可一键撤销）。', body => {
      const state = currentState();
      const world = state.世界 || {};
      const control = state.控制 || {};
      const activeWorld = getWorldEntry(world.作品ID);
      const curCh = Math.max(1, Math.round(Number(world.章节号) || 1));
      const backup = loadPlotBackup();
      const trans = loadTransPromptState();

      // Summary grid
      body.appendChild(el('div', { className: 'ks-stat-grid' }, [
        el('div', { className: 'ks-stat-card' }, [el('span', { text: '当前世界' }), el('strong', { text: activeWorld.name })]),
        el('div', { className: 'ks-stat-card' }, [el('span', { text: '当前章节' }), el('strong', { text: `第${curCh}章 · ${safeText(world.章节名)}` })]),
        el('div', { className: 'ks-stat-card' }, [el('span', { text: '当前模式' }), el('strong', { text: safeText(world.模式 || '主线') })]),
      ]));

      // Undo banner if backup exists
      if (backup) {
        body.appendChild(el('div', { className: 'ks-banner ks-banner-warn' }, [
          el('span', { text: `已保存回退点：${backup.workName} · 第${backup.chapter}章 ${backup.chapterTitle}` }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary',
            text: '撤销上次推进',
            dataset: { ksPlotAction: 'undo' },
            on: {
              click: async () => {
                const res = await undoLastPlotJump();
                if (res.ok) {
                  showToast('success', `已撤销并恢复至 ${res.restoredTitle}`);
                  openPlotConsole();
                } else {
                  showToast('warning', res.reason);
                }
              },
            },
          }),
        ]));
      }

      if (trans && Number(trans.remainingTurns) > 0) {
        body.appendChild(el('div', { className: 'ks-banner ks-banner-info' }, [
          el('span', { text: `平滑过渡提示生效中（剩余 ${trans.remainingTurns} 轮）：${trans.fromLabel} → ${trans.toLabel}` }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '结束过渡',
            on: {
              click: () => {
                saveTransPromptState(null);
                syncTransPromptInjection(null);
                openPlotConsole();
              },
            },
          }),
        ]));
      }

      // World cartridge switcher & Chapter selector
      const worldSelect = el('select', { className: 'ks-input', attrs: { 'aria-label': '选择世界卡带' } });
      getWorldList().forEach(w => {
        const opt = el('option', { value: w.id, text: `${w.name} (${w.id})` });
        if (w.id === activeWorld.id) opt.selected = true;
        worldSelect.appendChild(opt);
      });

      const chapterSelect = el('select', { className: 'ks-input', attrs: { 'aria-label': '选择章节' } });
      const fillChapters = wId => {
        clearNode(chapterSelect);
        const w = getWorldEntry(wId);
        (w.chapters || []).forEach(ch => {
          const opt = el('option', { value: String(ch.num), text: `第${ch.num}章 · ${ch.title}` });
          if (w.id === activeWorld.id && Number(ch.num) === curCh) opt.selected = true;
          chapterSelect.appendChild(opt);
        });
      };
      fillChapters(activeWorld.id);
      worldSelect.addEventListener('change', () => fillChapters(worldSelect.value));

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '世界卡带与 Route A 章节推进' }),
        el('div', { className: 'ks-form-row' }, [worldSelect, chapterSelect]),
        el('div', { className: 'ks-btn-row' }, [
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-primary',
            text: '跳转到所选世界/章节',
            dataset: { ksPlotAction: 'jump' },
            on: {
              click: async () => {
                await jumpToChapter({ workId: worldSelect.value, chapter: Number(chapterSelect.value) || 1 });
                showToast('success', '已切换章节并注入过渡提示');
                openPlotConsole();
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn',
            text: '推进至下一章',
            dataset: { ksPlotAction: 'advance' },
            on: {
              click: async () => {
                await advancePlotChapter({ workId: activeWorld.id });
                showToast('success', '已推进章节');
                openPlotConsole();
              },
            },
          }),
        ]),
      ]));

      // Mode toggles
      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '运行模式切换' }),
        el('div', { className: 'ks-btn-row' }, [
          el('button', {
            type: 'button',
            className: `ks-btn${control.自由模式 ? ' ks-btn-primary' : ''}`,
            text: `自由模式：${control.自由模式 ? '开' : '关'}`,
            dataset: { ksPlotAction: 'toggle-free' },
            on: { click: async () => { await toggleFreeMode(); openPlotConsole(); } },
          }),
          el('button', {
            type: 'button',
            className: `ks-btn${control.自由探索模式 ? ' ks-btn-primary' : ''}`,
            text: `自由探索模式：${control.自由探索模式 ? '开' : '关'}`,
            dataset: { ksPlotAction: 'toggle-explore' },
            on: { click: async () => { await toggleFreeExploreMode(); openPlotConsole(); } },
          }),
          el('button', {
            type: 'button',
            className: `ks-btn${control.后日谈模式 ? ' ks-btn-primary' : ''}`,
            text: `后日谈模式：${control.后日谈模式 ? '开' : '关'}`,
            dataset: { ksPlotAction: 'toggle-epilogue' },
            on: { click: async () => { await toggleEpilogueMode(); openPlotConsole(); } },
          }),
        ]),
      ]));

      // Scattered locations manager
      const clueKeyInput = el('input', { className: 'ks-input', placeholder: '角色ID或名称' });
      const clueSiteInput = el('input', { className: 'ks-input', placeholder: '散落地点线索描述' });
      const clueList = el('div', { className: 'ks-list' });
      const scattered = control.散落地点 && typeof control.散落地点 === 'object' ? control.散落地点 : {};
      const clueEntries = Object.entries(scattered);
      if (!clueEntries.length) {
        clueList.appendChild(el('div', { className: 'ks-empty', text: '暂无散落地点线索' }));
      } else {
        clueEntries.forEach(([k, v]) => {
          clueList.appendChild(el('div', { className: 'ks-list-row ks-row-between' }, [
            el('span', { text: `${k} → ${safeText(v)}` }),
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '移除',
              on: { click: async () => { await setScatteredLocation(k, ''); openPlotConsole(); } },
            }),
          ]));
        });
      }

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '散落地点线索' }),
        clueList,
        el('div', { className: 'ks-form-row' }, [
          clueKeyInput,
          clueSiteInput,
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary',
            text: '添加线索',
            on: {
              click: async () => {
                if (!clueKeyInput.value.trim() || !clueSiteInput.value.trim()) return;
                await setScatteredLocation(clueKeyInput.value.trim(), clueSiteInput.value.trim());
                openPlotConsole();
              },
            },
          }),
        ]),
      ]));
    });
  }

  // --- Modal 2: Worldbook Console (/ks-worldbook-console) ---
  function openWorldbookConsole() {
    return openOverlay('世界书控制', '管理详/略角色配对（原生支持单详版与详略双版）、固定详细角色与详细角色上限。', body => {
      const wbName = resolveActiveWorldbookName();

      const renderWorldbookBody = entries => {
        if (!body.isConnected && body.parentNode === null) return;
        const state = currentState();
        const control = state.控制 || {};
        const overrides = control.世界书条目覆盖 || {};
        const pinned = control.手动固定详细角色 || {};
        const limit = Math.round(clampNumber(control.详细角色上限, 1, 8, 3));
        const wbCtrl = loadWbCtrlState();

        clearNode(body);

        // Top toolbar: limit slider + sync now
        const limitValText = el('strong', { text: String(limit) });
        const limitSlider = el('input', {
          type: 'range',
          className: 'ks-range',
          value: String(limit),
          attrs: { min: '1', max: '8', 'aria-label': '详细角色上限' },
          on: {
            input: () => { limitValText.textContent = limitSlider.value; },
            change: async () => {
              const nextLimit = Math.round(clampNumber(limitSlider.value, 1, 8, 3));
              await commitMvuChanges(stat => {
                stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
                stat.控制.详细角色上限 = nextLimit;
                return true;
              }, { source: 'wb-limit-change' });
              await syncWorldbook(true);
              openWorldbookConsole();
            },
          },
        });

        body.appendChild(el('div', { className: 'ks-section-box' }, [
          el('div', { className: 'ks-row-between' }, [
            el('span', { text: `当前世界书：${wbName}（共 ${entries.length} 条）` }),
            el('div', { className: 'ks-btn-row' }, [
              el('button', {
                type: 'button',
                className: `ks-btn ks-btn-sm${wbCtrl.autoEnabled ? ' ks-btn-primary' : ''}`,
                text: `自动切换：${wbCtrl.autoEnabled ? '开' : '关'}`,
                on: {
                  click: async () => {
                    saveWbCtrlState({ ...wbCtrl, autoEnabled: !wbCtrl.autoEnabled });
                    await syncWorldbook(true);
                    openWorldbookConsole();
                  },
                },
              }),
              el('button', {
                type: 'button',
                className: 'ks-btn ks-btn-sm ks-btn-primary',
                text: '立即同步世界书',
                dataset: { ksWbAction: 'sync-now' },
                on: {
                  click: async () => {
                    const res = await syncWorldbook(true);
                    showToast('success', `同步完成（变更 ${res.changedCount || 0} 条）`);
                    openWorldbookConsole();
                  },
                },
              }),
            ]),
          ]),
          el('div', { className: 'ks-limit-bar' }, [
            el('span', { text: '自动详细角色上限 (1–8)：' }),
            limitSlider,
            limitValText,
          ]),
        ]));

        // Paired Character Section (detail || brief)
        const charListBox = el('div', { className: 'ks-section-box' }, [
          el('h4', { text: `角色档案配对（${lastPairingIndex.size} 名）` }),
        ]);
        if (lastPairingIndex.size === 0) {
          charListBox.appendChild(el('div', { className: 'ks-empty', text: '未在世界书中检测到角色档案条目' }));
        } else {
          lastPairingIndex.forEach((pair, charId) => {
            const profile = parsedCharactersById.get(charId);
            const curMode = normalizeOverrideMode(overrides[charId]);
            const isPinned = Boolean(pinned[charId]);
            const pairBadge = pair.canSwitch
              ? '详/略配对'
              : (pair.hasDetail ? '仅详版' : '仅略版');
            const activeBadge = pair.detailEntry && isWorldbookEntryEnabled(pair.detailEntry)
              ? '详版启用'
              : (pair.briefEntry && isWorldbookEntryEnabled(pair.briefEntry) ? '略版启用' : '已停用');

            const setCharMode = async nextMode => {
              await commitMvuChanges(stat => {
                stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
                stat.控制.世界书条目覆盖 = stat.控制.世界书条目覆盖 || {};
                if (nextMode === 'auto') delete stat.控制.世界书条目覆盖[charId];
                else stat.控制.世界书条目覆盖[charId] = nextMode;
                return true;
              }, { source: 'wb-char-override' });
              await syncWorldbook(true);
              openWorldbookConsole();
            };

            const togglePin = async () => {
              await commitMvuChanges(stat => {
                stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
                stat.控制.手动固定详细角色 = stat.控制.手动固定详细角色 || {};
                if (isPinned) delete stat.控制.手动固定详细角色[charId];
                else stat.控制.手动固定详细角色[charId] = true;
                return true;
              }, { source: 'wb-char-pin' });
              await syncWorldbook(true);
              openWorldbookConsole();
            };

            charListBox.appendChild(el('div', { className: 'ks-wb-row', dataset: { ksWbChar: charId } }, [
              el('div', { className: 'ks-wb-row-info' }, [
                el('strong', { text: profile?.displayName || charId }),
                el('span', { className: 'ks-tag', text: pairBadge }),
                el('span', { className: 'ks-tag ks-tag-accent', text: activeBadge }),
                el('span', { className: 'ks-muted', text: charId }),
              ]),
              el('div', { className: 'ks-btn-row' }, [
                ...(['auto', 'on', 'off'].map(m => el('button', {
                  type: 'button',
                  className: `ks-btn ks-btn-sm${curMode === m ? ' ks-btn-primary' : ''}`,
                  text: m === 'auto' ? '自动' : (m === 'on' ? '强制开' : '强制关'),
                  dataset: { ksWbOverride: m, ksWbChar: charId },
                  on: { click: () => setCharMode(m) },
                }))),
                el('button', {
                  type: 'button',
                  className: `ks-btn ks-btn-sm${isPinned ? ' ks-btn-primary' : ''}`,
                  text: isPinned ? '已固定详版' : '固定详版',
                  dataset: { ksWbPin: charId },
                  on: { click: togglePin },
                }),
              ]),
            ]));
          });
        }
        body.appendChild(charListBox);

        // Grouped Non-Character Entries (Core / World)
        const grouped = { core: [], world: [] };
        entries.forEach((entry, idx) => {
          const cls = classifyWorldbookEntry(entry);
          if (cls.kind === 'character') return;
          const bucket = cls.scope === 'core' ? grouped.core : grouped.world;
          bucket.push({ entry, idx, cls });
        });

        const renderGroup = (titleText, items) => {
          const box = el('div', { className: 'ks-section-box' }, [
            el('h4', { text: `${titleText}（${items.length} 条）` }),
          ]);
          if (!items.length) {
            box.appendChild(el('div', { className: 'ks-empty', text: '无条目' }));
          } else {
            items.forEach(({ entry, idx, cls }) => {
              const uid = getEntryUid(entry, idx);
              const enabled = isWorldbookEntryEnabled(entry);
              const label = safeText(entry.comment || entry.name || `条目 #${uid}`);
              box.appendChild(el('div', { className: 'ks-wb-row' }, [
                el('div', { className: 'ks-wb-row-info' }, [
                  el('span', { className: 'ks-tag', text: cls.kind }),
                  el('span', { text: label }),
                ]),
                el('span', {
                  className: `ks-tag${enabled ? ' ks-tag-accent' : ''}`,
                  text: enabled ? '启用' : '停用',
                }),
              ]));
            });
          }
          return box;
        };

        body.appendChild(renderGroup('世界与章节条目', grouped.world));
        body.appendChild(renderGroup('核心系统条目', grouped.core));
      };

      // Instant synchronous paint from cached entries (zero flicker!)
      const initialEntries = lastWorldbookEntries.length ? lastWorldbookEntries : readEmbeddedWorldbookEntries();
      renderWorldbookBody(initialEntries);

      // Background live refresh (re-renders only if overlay is still open)
      readWorldbookCached(wbName, true).then(async liveEntries => {
        if (destroyed) return;
        await refreshParsedCharacters(false);
        const curOverlay = DOC?.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`);
        if (curOverlay && curOverlay.contains?.(body)) {
          renderWorldbookBody(liveEntries);
        }
      }).catch(() => {});
    });
  }

  // --- Modal 3: Quick Options Drawer (/ks-quick-options) ---
  function openQuickOptions() {
    return openOverlay('快捷行动选项', '自动提取最新 AI 回复中的 <ks_options> / <selection> 行动建议，点击填入或直接发送。', body => {
      const options = getLatestQuickOptions();
      if (!options.length) {
        body.appendChild(el('div', {
          className: 'ks-empty',
          text: '最新回复中暂未检测到可提取的快捷选项（<ks_options> 或编号选项）。',
        }));
        return;
      }
      options.forEach((optText, idx) => {
        const optId = `ks_opt_${idx + 1}`;
        body.appendChild(el('div', { className: 'ks-option-row' }, [
          el('div', { className: 'ks-option-text', text: `${idx + 1}. ${optText}` }),
          el('div', { className: 'ks-btn-row' }, [
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '填入输入框',
              dataset: { ksOptionFill: optId },
              on: {
                click: () => {
                  const res = fillComposerInput(optText, { autoSend: false });
                  if (res.ok) closeOverlay();
                },
              },
            }),
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm ks-btn-primary',
              text: '填入并发送',
              dataset: { ksOptionSend: optId },
              on: {
                click: () => {
                  const res = fillComposerInput(optText, { autoSend: true });
                  if (res.ok) closeOverlay();
                },
              },
            }),
          ]),
        ]));
      });
    });
  }

  // --- Modal 4: Custom Visuals Manager (/ks-visuals) ---
  function openVisualsConsole() {
    return openOverlay('自定义立绘与状态栏背景', '支持安全的 https:// 图床直链或本地选图（保存在本机 IndexedDB：ks_custom_visuals_db_v1）。', body => {
      const bgInput = el('input', {
        className: 'ks-input',
        placeholder: 'https://example.com/bg.webp',
        value: customVisualConfig.backgroundUrl || '',
      });
      const bgErr = el('div', { className: 'ks-error-text', hidden: true });
      const bgFile = el('input', {
        type: 'file',
        attrs: { accept: 'image/*' },
        on: {
          change: async () => {
            const file = bgFile.files?.[0];
            if (!file) return;
            const res = await uploadCustomVisualBlob('background', file);
            if (!res.ok) {
              bgErr.textContent = res.error || '上传失败';
              bgErr.hidden = false;
            } else {
              showToast('success', '已保存本地背景图');
              openVisualsConsole();
            }
          },
        },
      });

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '状态栏背景' }),
        bgInput,
        bgErr,
        el('div', { className: 'ks-btn-row' }, [
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary',
            text: '应用背景链接',
            on: {
              click: () => {
                const res = setCustomVisualUrl('background', bgInput.value);
                if (!res.ok) {
                  bgErr.textContent = res.error || '链接无效';
                  bgErr.hidden = false;
                } else {
                  bgErr.hidden = true;
                  showToast('success', '状态栏背景已更新');
                }
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '清除背景',
            on: { click: () => { setCustomVisualUrl('background', ''); openVisualsConsole(); } },
          }),
        ]),
        el('div', { className: 'ks-hint-text', text: '或从本地选择背景图片（离线存储在当前浏览器）：' }),
        bgFile,
      ]));

      // Character portrait/avatar customization
      const charList = Array.from(parsedCharactersById.values());
      const charBox = el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '角色自定义头像 / 立绘' }),
      ]);
      if (!charList.length) {
        charBox.appendChild(el('div', { className: 'ks-empty', text: '暂无可配置的角色' }));
      } else {
        charList.forEach(profile => {
          const curCfg = customVisualConfig.characters?.[profile.id] || {};
          const pInput = el('input', {
            className: 'ks-input',
            placeholder: `${profile.displayName} 立绘直链 (https://...)`,
            value: curCfg.portraitUrl || '',
          });
          const errLine = el('div', { className: 'ks-error-text', hidden: true });
          charBox.appendChild(el('div', { className: 'ks-list-row' }, [
            el('strong', { text: `${profile.displayName} (${profile.id})` }),
            el('div', { className: 'ks-form-row' }, [
              pInput,
              el('button', {
                type: 'button',
                className: 'ks-btn ks-btn-sm ks-btn-primary',
                text: '保存立绘',
                on: {
                  click: () => {
                    const res = setCustomVisualUrl('portrait', pInput.value, profile.id);
                    if (!res.ok) {
                      errLine.textContent = res.error || '无效链接';
                      errLine.hidden = false;
                    } else {
                      errLine.hidden = true;
                      showToast('success', `已更新 ${profile.displayName} 立绘`);
                    }
                  },
                },
              }),
            ]),
            errLine,
          ]));
        });
      }
      body.appendChild(charBox);
    });
  }

  // =========================================================================
  // 16. Scoped CSS Styles (100% .ks-* / #ks-* / @keyframes ks-* prefixed!)
  // =========================================================================
  function ensureStyles() {
    if (!DOC || !DOC.head) return;
    if (DOC.getElementById && DOC.getElementById(STYLE_ID)) return;
    if (queryOne(DOC, `#${STYLE_ID}`)) return;
    const style = DOC.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
.ks-overlay{position:fixed;top:0;left:0;right:auto;bottom:auto;width:100vw;height:100vh;height:100dvh;min-height:100dvh;z-index:9990;background:rgba(9,13,24,.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}
.ks-modal{width:min(760px,100%);max-height:86vh;max-height:86dvh;display:flex;flex-direction:column;background:#111827;color:#e5edf7;border:1px solid rgba(56,189,248,.28);border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.55);overflow:hidden;box-sizing:border-box}
.ks-modal-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:14px 16px;border-bottom:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.92)}
.ks-modal-title{margin:0;font-size:16px;font-weight:700;color:#f8fafc}
.ks-modal-subtitle{margin:4px 0 0;font-size:12px;color:#94a3b8}
.ks-modal-body{padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px}
.ks-stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.ks-stat-card{background:rgba(30,41,59,.72);border:1px solid rgba(148,163,184,.18);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:4px}
.ks-stat-card span{font-size:11px;color:#94a3b8}
.ks-stat-card strong{font-size:13px;color:#f8fafc}
.ks-section-box{background:rgba(15,23,42,.66);border:1px solid rgba(148,163,184,.16);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px}
.ks-section-box h4{margin:0;font-size:13px;color:#38bdf8;font-weight:600}
.ks-form-row,.ks-btn-row,.ks-row-between,.ks-limit-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ks-row-between{justify-content:space-between}
.ks-input{flex:1 1 160px;min-width:0;background:#0f172a;color:#f1f5f9;border:1px solid rgba(148,163,184,.28);border-radius:8px;padding:7px 10px;font-size:13px;box-sizing:border-box}
.ks-btn{appearance:none;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.88);color:#e2e8f0;border-radius:8px;padding:7px 12px;font-size:12px;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.ks-btn:hover{border-color:#38bdf8;background:rgba(56,189,248,.16)}
.ks-btn-primary{background:linear-gradient(135deg,#0284c7,#0ea5e9);border-color:#38bdf8;color:#fff;font-weight:600}
.ks-btn-sm{padding:4px 9px;font-size:12px}
.ks-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;font-size:12px}
.ks-banner-warn{background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.4);color:#fde68a}
.ks-banner-info{background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.38);color:#bae6fd}
.ks-wb-row,.ks-option-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.14)}
.ks-wb-row-info{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px}
.ks-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:11px;background:rgba(148,163,184,.18);color:#cbd5e1}
.ks-tag-accent{background:rgba(56,189,248,.22);color:#7dd3fc}
.ks-muted{font-size:11px;color:#94a3b8}
.ks-empty{font-size:12px;color:#94a3b8;padding:6px 0}
.ks-error-text{font-size:12px;color:#fca5a5}
.ks-hint-text{font-size:11px;color:#94a3b8}
.ks-popover{position:fixed;top:50vh;top:50dvh;left:50vw;right:auto;bottom:auto;transform:translate(-50%,-50%);z-index:9995;width:min(400px,calc(100vw - 24px));background:#0f172a;color:#f1f5f9;border:1px solid rgba(56,189,248,.4);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 16px 40px rgba(0,0,0,.6);box-sizing:border-box}
.ks-popover-title{font-size:14px;font-weight:700;color:#f8fafc}
.ks-popover-actions{display:flex;justify-content:flex-end;gap:8px}
.ks-regex-toast{position:fixed;right:16px;top:calc(100vh - 16px);top:calc(100dvh - 16px);bottom:auto;transform:translateY(-100%);z-index:9980;width:min(360px,calc(100vw - 32px));background:#1e293b;color:#f8fafc;border:1px solid rgba(245,158,11,.45);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 12px 32px rgba(0,0,0,.45);box-sizing:border-box}
.ks-regex-toast-title{font-size:13px;font-weight:700;color:#fcd34d}
.ks-regex-toast-body{font-size:12px;line-height:1.5;color:#cbd5e1}
.ks-rail-item{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.72);color:#e2e8f0;font-size:12px;cursor:pointer}
.ks-rail-item.is-active{border-color:#38bdf8;background:rgba(56,189,248,.2);color:#fff}
.ks-rail-avatar{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff}
.ks-dot-present{width:7px;height:7px;border-radius:50%;background:#34d399;display:inline-block}
.ks-form-btn{padding:3px 9px;border-radius:999px;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.7);color:#cbd5e1;font-size:11px;cursor:pointer}
.ks-form-btn.is-active{border-color:#f59e0b;background:rgba(245,158,11,.22);color:#fde68a;font-weight:600}
.ks-ext-chip{display:inline-flex;align-items:center;gap:2px;padding:3px 8px;border-radius:8px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.24);font-size:11px;color:#e0f2fe}
.ks-currency-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:8px;background:rgba(30,41,59,.72);border:1px solid rgba(148,163,184,.2);font-size:12px}
.ks-list-row{padding:6px 8px;border-radius:8px;background:rgba(15,23,42,.5);border:1px solid rgba(148,163,184,.12);display:flex;flex-direction:column;gap:3px;font-size:12px}
.ks-list-row-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.ks-list-row-desc{font-size:11px;color:#94a3b8;line-height:1.45}
.ks-micro-edit-btn{border:none;background:transparent;color:#94a3b8;cursor:pointer;padding:0 4px;font-size:12px}
.ks-micro-edit-btn:hover{color:#38bdf8}
@media (max-width:640px){.ks-overlay{padding:8px}.ks-modal{max-height:92vh;max-height:92dvh}.ks-modal-body{padding:10px 12px}}
`;
    DOC.head.appendChild(style);
    addDisposer(() => removeNode(style));
  }

  // =========================================================================
  // 17. Tavern Helper Buttons, Slash Commands & Lifecycle Events
  // =========================================================================
  function registerSlashCommands() {
    const ctx = liveContext();
    if (!ctx || typeof ctx.registerSlashCommand !== 'function') return;
    const existing = ctx.SlashCommandParser?.commands || {};
    const defs = [
      ['ks-plot-console', () => { openPlotConsole(); return ''; }, '打开健达奇趣蛋剧情控制台'],
      ['ks-worldbook-console', () => { openWorldbookConsole(); return ''; }, '打开健达奇趣蛋世界书控制'],
      ['ks-quick-options', () => { openQuickOptions(); return ''; }, '打开健达奇趣蛋快捷选项抽屉'],
      ['ks-visuals', () => { openVisualsConsole(); return ''; }, '打开健达奇趣蛋自定义立绘与背景管理'],
    ];
    defs.forEach(([cmd, handler, desc]) => {
      if (!existing[cmd]) {
        try { ctx.registerSlashCommand(cmd, handler, [], desc); } catch {}
      }
    });
  }

  function registerTavernButtons() {
    const defs = [
      ['剧情控制台', openPlotConsole],
      ['世界书控制', openWorldbookConsole],
      ['快捷选项', openQuickOptions],
    ];
    try {
      const appendBtn = typeof appendInexistentScriptButtons === 'function'
        ? appendInexistentScriptButtons
        : HOST.TavernHelper?.appendInexistentScriptButtons;
      if (typeof appendBtn === 'function') {
        appendBtn(defs.map(([name]) => ({ name, visible: true })));
      }
    } catch {}

    const getBtnEvent = typeof getButtonEvent === 'function'
      ? getButtonEvent
      : HOST.TavernHelper?.getButtonEvent;
    if (typeof getBtnEvent === 'function') {
      defs.forEach(([label, handler]) => {
        try { onTavernEvent(getBtnEvent(label), () => handler()); } catch {}
      });
      return;
    }

    const onBtn = typeof eventOnButton === 'function'
      ? eventOnButton
      : HOST.TavernHelper?.eventOnButton;
    if (typeof onBtn === 'function') {
      defs.forEach(([label, handler]) => {
        try {
          const ret = onBtn(label, () => handler());
          if (typeof ret === 'function') addDisposer(ret);
          else if (ret && typeof ret.stop === 'function') addDisposer(() => ret.stop());
        } catch {}
      });
    }
  }

  function installEventHooks() {
    // Phone unread badge listener — EXPLICITLY tracked in disposers (fixes blueprint leak!)
    const onPhoneUnread = ev => {
      const n = Number(ev?.detail?.count);
      if (Number.isFinite(n) && n >= 0) syncPhoneUnreadBadges(n);
    };
    onTarget(HOST, 'ks:phone-unread', onPhoneUnread);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:phone-unread', onPhoneUnread);

    // State updated from Opening or Phone (auto-backfill unbackfilled Character Format v1 roles!)
    onTarget(HOST, 'ks:state-updated', ev => {
      const detail = ev?.detail || {};
      const incomingStat = detail.stat_data || null;
      refreshStatusBars(incomingStat);
      if (detail.source !== 'auto-loadout-backfill' && !backfillInFlight) {
        const candidateStat = incomingStat || currentState();
        if (hasUnbackfilledRoles(candidateStat)) {
          backfillCharacterLoadouts(false).catch(() => {});
        }
      }
    });

    // Resize listener
    onTarget(HOST, 'resize', () => {
      closeMicroEditPopover();
    });

    // Page teardown listeners
    onTarget(HOST, 'pagehide', destroy);
    onTarget(HOST, 'unload', destroy);

    // MVU lifecycle events
    const mvu = HOST.Mvu || globalThis.Mvu || null;
    if (mvu?.events) {
      if (mvu.events.VARIABLE_INITIALIZED) {
        onTavernEvent(mvu.events.VARIABLE_INITIALIZED, async vars => {
          await refreshParsedCharacters(false);
          const bf = await backfillCharacterLoadouts(false);
          refreshStatusBars(bf?.statData || vars?.stat_data || null);
        });
      }
      if (mvu.events.VARIABLE_UPDATE_ENDED) {
        onTavernEvent(mvu.events.VARIABLE_UPDATE_ENDED, async vars => {
          const bf = await backfillCharacterLoadouts(false);
          refreshStatusBars(bf?.statData || vars?.stat_data || null);
          await syncWorldbook(false);
        });
      }
    }

    // SillyTavern tavern_events
    const te = globalThis.tavern_events || HOST.tavern_events || null;
    if (te) {
      const onRender = () => scheduleTimeout(() => {
        refreshStatusBars();
        detectRawStatusPlaceholder();
      }, 60);
      if (te.CHAT_CHANGED) {
        onTavernEvent(te.CHAT_CHANGED, async () => {
          invalidateWorldbookCache();
          selectedRoleId = '';
          regexToastDismissed = false;
          syncTransPromptInjection();
          await refreshParsedCharacters(true);
          const bf = await backfillCharacterLoadouts(false);
          refreshStatusBars(bf?.statData || null);
          await syncWorldbook(false);
        });
      }
      if (te.CHARACTER_MESSAGE_RENDERED) onTavernEvent(te.CHARACTER_MESSAGE_RENDERED, onRender);
      if (te.MESSAGE_UPDATED) onTavernEvent(te.MESSAGE_UPDATED, onRender);
      if (te.MESSAGE_SWIPED) onTavernEvent(te.MESSAGE_SWIPED, onRender);
      if (te.MESSAGE_EDITED) onTavernEvent(te.MESSAGE_EDITED, onRender);
      if (te.GENERATION_ENDED) {
        onTavernEvent(te.GENERATION_ENDED, async () => {
          tickTransPromptTurn();
          await backfillCharacterLoadouts(false);
          refreshStatusBars();
          await syncWorldbook(false);
        });
      }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearAllTrackedTimers();
    while (disposers.length) {
      const fn = disposers.pop();
      try { fn(); } catch {}
    }
    activeObservers.forEach(obs => {
      try { obs.disconnect?.(); } catch {}
    });
    activeObservers.clear();
    const urlApi = HOST.URL || URL;
    blobUrlMap.forEach(url => {
      try { urlApi?.revokeObjectURL?.(url); } catch {}
    });
    blobUrlMap.clear();
    closeOverlay();
    closeMicroEditPopover();
    if (DOC) {
      removeNode(DOC.getElementById ? DOC.getElementById(REGEX_TOAST_ID) : queryOne(DOC, `#${REGEX_TOAST_ID}`));
      removeNode(DOC.getElementById ? DOC.getElementById(STYLE_ID) : queryOne(DOC, `#${STYLE_ID}`));
    }
    if (HOST.__KS_CONSOLE__ === publicApi) {
      try { delete HOST.__KS_CONSOLE__; } catch { HOST.__KS_CONSOLE__ = null; }
    }
  }

  // =========================================================================
  // 18. Public API Surface & Bootstrap
  // =========================================================================
  const publicApi = {
    version: KS_CONSOLE_VERSION,
    // Worldbook (D-01 fixed)
    resolveActiveWorldbookName,
    readWorldbookCached,
    getActiveWorldbookEntries,
    syncWorldbook,
    // Characters & Format v1
    refreshParsedCharacters,
    getParsedCharacters,
    getParsedCharacter,
    backfillCharacterLoadouts,
    switchCharacterForm,
    // Transition Prompt (D-03 fixed)
    activateTransPrompt,
    tickTransPromptTurn,
    syncTransPromptInjection,
    // Route A Plot Operations
    advancePlotChapter,
    jumpToChapter,
    undoLastPlotJump,
    toggleFreeMode,
    toggleFreeExploreMode,
    toggleEpilogueMode,
    switchWorldCartridge,
    setScatteredLocation,
    // Micro-Edits
    microEditWorldField,
    microEditPlayerMoney,
    microEditCharacterMetric,
    validateAttitudeFormat,
    // Custom Visuals & CSS url() Hardening
    normalizeCustomImageUrl,
    safeCssBackgroundUrl,
    getCustomVisualConfig,
    setCustomVisualUrl,
    uploadCustomVisualBlob,
    // Quick Options
    parseQuickOptions,
    getLatestQuickOptions,
    fillComposerInput,
    // Modals & Drawers
    openPlotConsole,
    openWorldbookConsole,
    openQuickOptions,
    openVisualsConsole,
    closeOverlay,
    // Status Bar & Lifecycle
    refreshStatusBars,
    hydrateStatusBar,
    getStatusShellTemplate: () => STATUS_SHELL_TEMPLATE,
    getState: currentState,
    detectRawStatusPlaceholder,
    isRegexNoticeNeeded,
    destroy,
  };

  HOST.__KS_CONSOLE__ = publicApi;

  async function boot() {
    loadCustomVisualConfig();
    ensureStyles();
    installStatusObservers();
    installEventHooks();
    registerSlashCommands();
    registerTavernButtons();
    await preloadVisualBlobs();
    await refreshParsedCharacters(false);
    await backfillCharacterLoadouts(false);
    syncTransPromptInjection();
    refreshStatusBars();
    detectRawStatusPlaceholder();
  }

  await boot();
})().catch(error => {
  console.error('[KinderSurprise] Console bootstrap failed', error);
});
