(async () => {
  'use strict';

  const HOST = typeof window !== 'undefined' && window.parent && window.parent !== window
    ? window.parent
    : (typeof window !== 'undefined' ? window : globalThis);
  const DOC = HOST.document || (typeof document !== 'undefined' ? document : null);

  // KinderSurprise 统一非阻塞 MVU Host Bridge（D-04 根治模块）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

const KS_MVU_BRIDGE_VERSION = '1.2.1';

function _ksBridgeResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // 跨域隔离时回退当前窗口
    }
    return window;
  }
  return globalThis;
}

function _ksBridgeLiveContext(host, getContextFn) {
  if (typeof getContextFn === 'function') {
    try {
      const ctx = getContextFn();
      if (ctx && typeof ctx === 'object') return ctx;
    } catch {
      // 忽略外部上下文获取异常
    }
  }
  try {
    const ctx = host?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // 忽略宿主上下文读取异常
  }
  try {
    const ctx = host?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // 忽略备用上下文读取异常
  }
  return null;
}

function _ksBridgeResolveMvu(host, options) {
  if (options?.mvu && typeof options.mvu === 'object') return options.mvu;
  if (host?.Mvu && typeof host.Mvu === 'object') return host.Mvu;
  if (typeof globalThis !== 'undefined' && globalThis.Mvu && typeof globalThis.Mvu === 'object') {
    return globalThis.Mvu;
  }
  return null;
}

function _ksBridgeCloneClean(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  let cloned;
  try {
    if (typeof structuredClone === 'function') {
      cloned = structuredClone(value);
    } else {
      cloned = JSON.parse(JSON.stringify(value));
    }
  } catch {
    try {
      cloned = JSON.parse(JSON.stringify(value));
    } catch {
      cloned = Array.isArray(value) ? value.slice() : { ...value };
    }
  }
  if (cloned && typeof cloned === 'object' && '__ksFallback' in cloned) {
    delete cloned.__ksFallback;
  }
  return cloned;
}

function _ksBridgeNormalizeSwipe(message) {
  const raw = message?.swipe_id;
  if (raw === undefined || raw === null || raw === '') return 0;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

function _ksBridgeMsgIndex(context, option = {}) {
  const messages = Array.isArray(context?.chat) ? context.chat : [];
  if (messages.length === 0) return -1;
  const requested = option?.message_id;
  if (requested === undefined || requested === null || requested === 'latest') {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (!messages[i]?.is_system) return i;
    }
    return messages.length - 1;
  }
  const numeric = Number(requested);
  if (!Number.isInteger(numeric)) return -1;
  const resolved = numeric < 0 ? messages.length + numeric : numeric;
  return resolved >= 0 && resolved < messages.length ? resolved : -1;
}

function _ksBridgeReadMessageSlotRaw(message) {
  if (!message || typeof message !== 'object') return null;
  const swipe = _ksBridgeNormalizeSwipe(message);
  const slot = Array.isArray(message.variables)
    ? message.variables[swipe]
    : message.variables;
  return slot && typeof slot === 'object' && !Array.isArray(slot)
    ? slot
    : null;
}

function _ksBridgeGetStoredHostSlotRaw(context, option = {}) {
  if (!context || typeof context !== 'object') return null;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    const stored = metadata?.variables;
    return stored && typeof stored === 'object' && !Array.isArray(stored)
      ? stored
      : null;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  if (index < 0) return null;
  return _ksBridgeReadMessageSlotRaw(messages[index]);
}

function _ksBridgeMergeInitializedLorebooks(existingVal, incomingVal) {
  const hasExisting = existingVal !== undefined && existingVal !== null;
  const hasIncoming = incomingVal !== undefined && incomingVal !== null;
  if (!hasExisting) return hasIncoming ? _ksBridgeCloneClean(incomingVal) : undefined;
  if (!hasIncoming) return _ksBridgeCloneClean(existingVal);
  if (Array.isArray(existingVal) && Array.isArray(incomingVal)) {
    return [...new Set([...existingVal, ...incomingVal])];
  }
  if (typeof existingVal === 'object' && !Array.isArray(existingVal)
    && typeof incomingVal === 'object' && !Array.isArray(incomingVal)) {
    return { ..._ksBridgeCloneClean(existingVal), ..._ksBridgeCloneClean(incomingVal) };
  }
  return _ksBridgeCloneClean(incomingVal);
}

function _ksBridgePreserveEnvelope(cleaned, ...sources) {
  if (!cleaned || typeof cleaned !== 'object' || Array.isArray(cleaned)) return cleaned;
  let mergedLorebooks = cleaned.initialized_lorebooks;
  let preservedSchema = cleaned.schema;
  let preservedDisplayData = cleaned.display_data;
  let preservedDeltaData = cleaned.delta_data;

  for (const src of sources) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    if (src.initialized_lorebooks !== undefined && src.initialized_lorebooks !== null) {
      mergedLorebooks = _ksBridgeMergeInitializedLorebooks(src.initialized_lorebooks, mergedLorebooks);
    }
    if ((preservedSchema === undefined || preservedSchema === null)
      && src.schema !== undefined && src.schema !== null) {
      preservedSchema = _ksBridgeCloneClean(src.schema);
    }
    if ((preservedDisplayData === undefined || preservedDisplayData === null)
      && src.display_data && typeof src.display_data === 'object' && !Array.isArray(src.display_data)) {
      preservedDisplayData = _ksBridgeCloneClean(src.display_data);
    }
    if ((preservedDeltaData === undefined || preservedDeltaData === null)
      && src.delta_data && typeof src.delta_data === 'object' && !Array.isArray(src.delta_data)) {
      preservedDeltaData = _ksBridgeCloneClean(src.delta_data);
    }
  }

  if (mergedLorebooks !== undefined) {
    cleaned.initialized_lorebooks = mergedLorebooks;
  }
  if (preservedSchema !== undefined && preservedSchema !== null) {
    cleaned.schema = preservedSchema;
  }
  if (preservedDisplayData !== undefined && preservedDisplayData !== null) {
    cleaned.display_data = preservedDisplayData;
  }
  if (preservedDeltaData !== undefined && preservedDeltaData !== null) {
    cleaned.delta_data = preservedDeltaData;
  }
  return cleaned;
}

function _ksBridgeReadMessageSlot(message) {
  const slot = _ksBridgeReadMessageSlotRaw(message);
  return slot && slot.stat_data && typeof slot.stat_data === 'object'
    ? slot
    : null;
}

function _ksBridgeFindNearestStoredMessageData(context, startIndex) {
  const messages = Array.isArray(context?.chat) ? context.chat : [];
  const start = Math.min(messages.length - 1, Number.isInteger(startIndex) ? startIndex : messages.length - 1);
  for (let i = start; i >= 0; i -= 1) {
    if (messages[i]?.is_system) continue;
    const slot = _ksBridgeReadMessageSlot(messages[i]);
    if (slot && Object.keys(slot.stat_data).length > 0) return slot;
  }
  return null;
}

function _ksBridgeGetStoredHostData(context, option = {}) {
  if (!context || typeof context !== 'object') return null;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    const stored = metadata?.variables;
    return stored && typeof stored === 'object' && stored.stat_data && typeof stored.stat_data === 'object'
      ? stored
      : null;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  if (index < 0) return null;
  return _ksBridgeReadMessageSlot(messages[index]);
}

function _ksBridgeChatIdentity(context) {
  if (!context || typeof context !== 'object') return '';
  const meta = context.chatMetadata ?? context.chat_metadata;
  return String(
    meta?.chat_id
    ?? meta?.chatId
    ?? meta?.file_name
    ?? meta?.fileName
    ?? context.chatId
    ?? context.chat_id
    ?? (typeof context.getCurrentChatId === 'function' ? context.getCurrentChatId() : '')
    ?? '',
  );
}

function _ksBridgeCaptureTarget(host, request, getContextFn) {
  const req = request && typeof request === 'object' ? request : {};
  const context = _ksBridgeLiveContext(host, getContextFn);
  const scope = req.type === 'chat' ? 'chat' : 'message';
  const hasHostChat = Boolean(context && (scope === 'chat'
    ? (context.chatMetadata ?? context.chat_metadata)
    : (Array.isArray(context.chat) && context.chat.length > 0)));

  if (!hasHostChat) {
    const option = Object.freeze({ ...req, type: scope });
    return {
      scope,
      option,
      hasHostChat: false,
      assertCurrent() {},
    };
  }

  const chat = context.chat;
  const metadata = context.chatMetadata ?? context.chat_metadata;
  const index = scope === 'message' ? _ksBridgeMsgIndex(context, req) : -1;
  const message = scope === 'message' && index >= 0 ? chat[index] : null;
  const latestIndex = _ksBridgeMsgIndex(context, {});
  const latest = latestIndex >= 0 ? chat?.[latestIndex] : null;
  const option = Object.freeze(scope === 'chat'
    ? { ...req, type: 'chat' }
    : { ...req, type: 'message', message_id: index });
  const initialChatId = _ksBridgeChatIdentity(context);
  const initialCharId = context.characterId;
  const swipe = _ksBridgeNormalizeSwipe(message);
  const latestSwipe = _ksBridgeNormalizeSwipe(latest);
  const requestedId = req.message_id;
  const isRelativeTail = scope === 'message' && (
    requestedId === undefined
    || requestedId === null
    || requestedId === 'latest'
    || (Number.isInteger(Number(requestedId)) && Number(requestedId) < 0)
  );

  function assertCurrent() {
    const live = _ksBridgeLiveContext(host, getContextFn);
    if (!live) return;
    const liveMeta = live.chatMetadata ?? live.chat_metadata;
    const liveTailIdx = _ksBridgeMsgIndex(live, {});
    const liveTail = liveTailIdx >= 0 ? live.chat?.[liveTailIdx] : null;
    const stale = _ksBridgeChatIdentity(live) !== initialChatId
      || live.characterId !== initialCharId
      || (scope === 'chat' && (liveMeta !== metadata || !liveMeta))
      || (scope === 'message' && (
        live.chat !== chat
        || (isRelativeTail && (liveTail !== latest || _ksBridgeNormalizeSwipe(liveTail) !== latestSwipe))
        || !message
        || chat[index] !== message
        || _ksBridgeNormalizeSwipe(message) !== swipe
      ));
    if (stale) {
      const error = new Error('聊天、楼层或回复分支已切换，已取消过期的变量写入。');
      error.code = 'KS_STALE_TARGET';
      throw error;
    }
  }

  return { scope, option, hasHostChat: true, assertCurrent };
}

function _ksBridgeWriteHostSlot(context, stored, option) {
  if (!context || typeof context !== 'object') return false;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    if (metadata && typeof metadata === 'object') {
      metadata.variables = stored;
      return true;
    }
    return false;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  const message = index >= 0 ? messages[index] : null;
  if (!message) return false;
  const swipe = _ksBridgeNormalizeSwipe(message);
  if (!Array.isArray(message.variables)) message.variables = [];
  const swipeCount = Math.max(1, Array.isArray(message.swipes) ? message.swipes.length : 1, swipe + 1);
  for (let slot = 0; slot < swipeCount; slot += 1) {
    if (!message.variables[slot] || typeof message.variables[slot] !== 'object') {
      message.variables[slot] = {};
    }
  }
  message.variables[swipe] = stored;
  return true;
}

function installKsMvuHostBridge(hostRef, options = {}) {
  const host = _ksBridgeResolveHost(hostRef);
  const getContextFn = typeof options?.getContext === 'function' ? options.getContext : null;
  const createFallbackStatData = typeof options?.createFallbackStatData === 'function'
    ? options.createFallbackStatData
    : () => ({});
  const debounceMs = Number.isFinite(Number(options?.debounceMs))
    ? Math.max(10, Math.trunc(Number(options.debounceMs)))
    : 120;

  const existing = host.__KS_MVU_BRIDGE__;
  if (existing && existing.installed === true && existing.version === KS_MVU_BRIDGE_VERSION) {
    const candidateMvu = _ksBridgeResolveMvu(host, options);
    if (candidateMvu && existing.mvu !== candidateMvu) {
      existing._attachMvu(candidateMvu);
    }
    existing._refCount = (existing._refCount || 1) + 1;
    return existing;
  }

  if (existing && typeof existing.uninstall === 'function') {
    try {
      existing.uninstall();
    } catch {
      // 忽略旧版本卸载异常
    }
  }

  let currentMvu = null;
  let origGet = null;
  let origReplace = null;
  let nativeGet = null;
  let nativeReplace = null;
  let pendingTimer = null;
  let pendingMetadataDirty = false;
  let installed = true;

  function clearPendingTimer() {
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  }

  function makeFallbackData() {
    let statData = {};
    try {
      const created = createFallbackStatData();
      if (created && typeof created === 'object' && !Array.isArray(created)) {
        statData = created;
      }
    } catch {
      statData = {};
    }
    return {
      stat_data: statData,
      display_data: {},
      delta_data: {},
      __ksFallback: true,
    };
  }

  function scheduleNonBlockingSave(context, scope) {
    if (!context || typeof context !== 'object') return;
    if (scope === 'chat') {
      pendingMetadataDirty = true;
      if (typeof context.saveMetadataDebounced === 'function') {
        try {
          context.saveMetadataDebounced();
        } catch {
          // 忽略防抖元数据保存异常
        }
      }
    }
    if (typeof context.saveChatDebounced === 'function') {
      try {
        context.saveChatDebounced();
        return;
      } catch {
        // 回退延迟保存
      }
    }
    if (typeof context.saveChat === 'function') {
      clearPendingTimer();
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const live = _ksBridgeLiveContext(host, getContextFn) || context;
        try {
          if (pendingMetadataDirty && typeof live?.saveMetadata === 'function') {
            pendingMetadataDirty = false;
            Promise.resolve(live.saveMetadata()).catch(() => {});
          }
          Promise.resolve(live?.saveChat?.()).catch(() => {});
        } catch {
          // 后台异步保存失败不中断交互
        }
      }, debounceMs);
      if (pendingTimer && typeof pendingTimer.unref === 'function') {
        pendingTimer.unref();
      }
    }
  }

  async function flushChatSaveImpl() {
    clearPendingTimer();
    const context = _ksBridgeLiveContext(host, getContextFn);
    if (!context || typeof context !== 'object') return false;
    let saved = false;
    if (pendingMetadataDirty && typeof context.saveMetadata === 'function') {
      pendingMetadataDirty = false;
      await context.saveMetadata();
      saved = true;
    }
    if (typeof context.saveChat === 'function') {
      await context.saveChat();
      saved = true;
    } else if (typeof context.saveChatDebounced === 'function') {
      context.saveChatDebounced();
      saved = true;
    }
    return saved;
  }

  function detachMvu() {
    if (!currentMvu) return;
    try {
      if (origGet !== null) currentMvu.getMvuData = origGet;
      if (origReplace !== null) currentMvu.replaceMvuData = origReplace;
      delete currentMvu.__ksHostBridgeInstalled;
      delete currentMvu.__ksBridgeRecord;
    } catch {
      // 忽略只读对象还原失败
    }
    currentMvu = null;
    origGet = null;
    origReplace = null;
    nativeGet = null;
    nativeReplace = null;
  }

  function getMvuDataImpl(option = {}) {
    const candidate = _ksBridgeResolveMvu(host, options);
    if (installed && candidate && candidate !== currentMvu) {
      attachMvu(candidate);
    }
    if (option?.type && option.type !== 'message' && option.type !== 'chat') {
      return nativeGet ? nativeGet(option) : makeFallbackData();
    }
    const context = _ksBridgeLiveContext(host, getContextFn);
    const stored = _ksBridgeGetStoredHostData(context, option);
    if (stored?.stat_data && typeof stored.stat_data === 'object') return stored;
    if (nativeGet) {
      try {
        const native = nativeGet(option);
        if (native?.stat_data && typeof native.stat_data === 'object') return native;
      } catch {
        // iframe helper 可能在初始化间隙抛出空聊天异常
      }
    }
    const reqId = option?.message_id;
    const isRelativeLatest = option?.type !== 'chat'
      && (reqId === undefined || reqId === null || reqId === 'latest');
    if (isRelativeLatest && context) {
      const latestIdx = _ksBridgeMsgIndex(context, option);
      const nearest = _ksBridgeFindNearestStoredMessageData(context, latestIdx - 1);
      if (nearest?.stat_data && typeof nearest.stat_data === 'object') return nearest;
    }
    return makeFallbackData();
  }

  async function replaceMvuDataImpl(data, request = {}) {
    const candidate = _ksBridgeResolveMvu(host, options);
    if (installed && candidate && candidate !== currentMvu) {
      attachMvu(candidate);
    }
    if (request?.type && request.type !== 'message' && request.type !== 'chat') {
      return nativeReplace ? (await nativeReplace(data, request)) : false;
    }
    const cleaned = _ksBridgeCloneClean(data);
    const target = _ksBridgeCaptureTarget(host, request, getContextFn);
    target.assertCurrent();

    const preserveEnvelope = request?.preserveEnvelope !== false;
    if (preserveEnvelope) {
      const preContext = _ksBridgeLiveContext(host, getContextFn);
      const existingHostSlot = _ksBridgeGetStoredHostSlotRaw(preContext, target.option);
      let existingNativeSlot = null;
      if (nativeGet) {
        try {
          existingNativeSlot = nativeGet(target.option);
        } catch {
          existingNativeSlot = null;
        }
      }
      _ksBridgePreserveEnvelope(cleaned, existingHostSlot, existingNativeSlot);
    }

    if (nativeReplace) {
      try {
        await nativeReplace(cleaned, target.option);
      } catch {
        // 原生写入失败时回退到同槽位宿主写入
      }
    }
    target.assertCurrent();

    const context = _ksBridgeLiveContext(host, getContextFn);
    if (target.hasHostChat && context) {
      const toWrite = _ksBridgeCloneClean(cleaned);
      if (preserveEnvelope) {
        const postNativeSlot = _ksBridgeGetStoredHostSlotRaw(context, target.option);
        _ksBridgePreserveEnvelope(toWrite, postNativeSlot);
      }
      _ksBridgeWriteHostSlot(context, toWrite, target.option);
    }
    target.assertCurrent();

    if (request?.flush === true) {
      await flushChatSaveImpl();
    } else if (context) {
      scheduleNonBlockingSave(context, target.scope);
    }
    target.assertCurrent();
    return true;
  }

  function attachMvu(mvuObj) {
    if (!mvuObj || typeof mvuObj !== 'object') return;
    if (currentMvu === mvuObj && mvuObj.__ksHostBridgeInstalled === true) return;
    if (currentMvu && currentMvu !== mvuObj) detachMvu();

    if (mvuObj.__ksHostBridgeInstalled === true && mvuObj.__ksBridgeRecord) {
      currentMvu = mvuObj;
      origGet = mvuObj.__ksBridgeRecord.origGet;
      origReplace = mvuObj.__ksBridgeRecord.origReplace;
      nativeGet = mvuObj.__ksBridgeRecord.nativeGet;
      nativeReplace = mvuObj.__ksBridgeRecord.nativeReplace;
      bridge.mvu = currentMvu;
      return;
    }

    currentMvu = mvuObj;
    origGet = mvuObj.getMvuData;
    origReplace = mvuObj.replaceMvuData;
    nativeGet = typeof origGet === 'function' ? origGet.bind(mvuObj) : null;
    nativeReplace = typeof origReplace === 'function' ? origReplace.bind(mvuObj) : null;

    mvuObj.getMvuData = option => getMvuDataImpl(option);
    mvuObj.replaceMvuData = (data, request) => replaceMvuDataImpl(data, request);

    try {
      Object.defineProperty(mvuObj, '__ksHostBridgeInstalled', {
        value: true,
        enumerable: false,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(mvuObj, '__ksBridgeRecord', {
        value: {
          version: KS_MVU_BRIDGE_VERSION,
          origGet,
          origReplace,
          nativeGet,
          nativeReplace,
        },
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      mvuObj.__ksHostBridgeInstalled = true;
    }
    bridge.mvu = currentMvu;
  }

  const bridge = {
    version: KS_MVU_BRIDGE_VERSION,
    host,
    mvu: null,
    _refCount: 1,
    get installed() {
      return installed;
    },
    isInstalled() {
      return installed;
    },
    _attachMvu: attachMvu,
    getMvuDataSafe: getMvuDataImpl,
    replaceMvuDataSafe: replaceMvuDataImpl,
    flushChatSave: flushChatSaveImpl,
    enqueueMutation(fn) {
      return enqueueKsMvuMutation(fn, host);
    },
    release() {
      if (!installed) return false;
      const next = Math.max(0, (Number(bridge._refCount) || 1) - 1);
      bridge._refCount = next;
      if (next <= 0) {
        bridge.uninstall();
        return true;
      }
      return false;
    },
    uninstall() {
      clearPendingTimer();
      pendingMetadataDirty = false;
      detachMvu();
      installed = false;
      bridge._refCount = 0;
      if (host.__KS_MVU_BRIDGE__ === bridge) {
        try {
          delete host.__KS_MVU_BRIDGE__;
        } catch {
          host.__KS_MVU_BRIDGE__ = undefined;
        }
      }
      if (host && typeof host === 'object' && '__KS_MVU_MUTATION_QUEUE__' in host) {
        try {
          delete host.__KS_MVU_MUTATION_QUEUE__;
        } catch {
          host.__KS_MVU_MUTATION_QUEUE__ = undefined;
        }
      }
    },
  };

  const initialMvu = _ksBridgeResolveMvu(host, options);
  if (initialMvu) {
    attachMvu(initialMvu);
  }

  try {
    Object.defineProperty(host, '__KS_MVU_BRIDGE__', {
      value: bridge,
      enumerable: false,
      configurable: true,
      writable: true,
    });
  } catch {
    host.__KS_MVU_BRIDGE__ = bridge;
  }

  return bridge;
}

function releaseKsMvuHostBridge(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__;
  if (!bridge) return false;
  if (typeof bridge.release === 'function') {
    return bridge.release();
  }
  if (typeof bridge.uninstall === 'function') {
    bridge.uninstall();
    return true;
  }
  return false;
}

function enqueueKsMvuMutation(fn, hostRef) {
  if (typeof fn !== 'function') {
    return Promise.reject(new TypeError('enqueueKsMvuMutation requires a function'));
  }
  const host = _ksBridgeResolveHost(hostRef);
  const prev = (host && host.__KS_MVU_MUTATION_QUEUE__ && typeof host.__KS_MVU_MUTATION_QUEUE__.then === 'function')
    ? host.__KS_MVU_MUTATION_QUEUE__
    : Promise.resolve();
  const run = prev.then(() => fn());
  const tail = run.then(() => undefined, () => undefined);
  if (host && typeof host === 'object') {
    try {
      Object.defineProperty(host, '__KS_MVU_MUTATION_QUEUE__', {
        value: tail,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      host.__KS_MVU_MUTATION_QUEUE__ = tail;
    }
  }
  return run;
}

function uninstallKsMvuHostBridge(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__;
  if (bridge && typeof bridge.uninstall === 'function') {
    bridge.uninstall();
    return true;
  }
  return false;
}

function getMvuDataSafe(opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.getMvuDataSafe(opts);
}

function replaceMvuDataSafe(data, opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.replaceMvuDataSafe(data, opts);
}

function flushChatSave(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.flushChatSave();
}
  // KinderSurprise 世界书标准人物格式 v1 解析器
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

const KS_CHAR_ID_PATTERN = /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/;

const _ksCharStandardBasicKeys = new Set([
  '本名',
  '代号',
  '性别',
  '出身地',
  '生日',
  '种族',
  '身高',
  '年龄',
  '阵营',
  '身份定位',
  '战力等级',
]);

const _ksCharBasicKeyAliases = Object.freeze({
  姓名: '本名',
  年龄或外观年龄: '年龄',
  战力: '战力等级',
  战力基准: '战力等级',
});

const _ksCharStandardListSections = new Set([
  '外貌',
  '服装',
  '武器',
  '工具',
  '物品',
  '伙伴',
  '特点',
  '能力',
  '喜欢',
  '讨厌',
  '经历',
  '秘密',
  '语言示例',
  '备注',
]);

const _ksCharKnownTopHeadings = new Set([
  '元信息',
  '基本信息',
  '人际关系',
  '阶段差异',
  '阶段差异表',
  '初始装备与背包',
  ..._ksCharStandardListSections,
]);

function _ksCharSafeText(value) {
  return value === null || value === undefined ? '' : String(value);
}

function _ksCharNormalizeNewlines(text) {
  return _ksCharSafeText(text).replace(/\r\n?/g, '\n');
}

function _ksCharIndentOf(line) {
  const match = _ksCharSafeText(line).match(/^([ \t]*)/);
  if (!match) return 0;
  return match[1].replace(/\t/g, '  ').length;
}

function _ksCharUnquoteYaml(raw) {
  const s = _ksCharSafeText(raw).trim();
  if (!s) return '';
  if ((s.startsWith("'") && s.endsWith("'") && s.length >= 2)
    || (s.startsWith('"') && s.endsWith('"') && s.length >= 2)) {
    return s.slice(1, -1).replace(/''/g, "'").replace(/\\"/g, '"').trim();
  }
  return s;
}

function _ksCharStripNoteParen(label) {
  return _ksCharSafeText(label)
    .trim()
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .trim();
}

function _ksCharParseBool(raw, fallback = false) {
  if (typeof raw === 'boolean') return raw;
  const s = _ksCharUnquoteYaml(raw).toLowerCase();
  if (!s) return fallback;
  if (s === 'true' || s === '1' || s === 'yes' || s === '是' || s === '开启') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === '否' || s === '关闭') return false;
  return fallback;
}

function _ksCharNormalizeMoney(raw, fallback = 0) {
  const cleaned = _ksCharUnquoteYaml(raw).replace(/[,_\s]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(999999999, Math.trunc(n)));
}

function _ksCharSplitListValue(raw) {
  const s = _ksCharUnquoteYaml(raw);
  if (!s || s === '[]') return [];
  const inner = s.startsWith('[') && s.endsWith(']') ? s.slice(1, -1) : s;
  const parts = inner
    .split(/[、,，|]/)
    .map(item => _ksCharUnquoteYaml(item))
    .filter(Boolean);
  return [...new Set(parts)];
}

function _ksCharIsEmptyPlaceholder(text) {
  const s = _ksCharSafeText(text).trim();
  if (!s) return true;
  return /^(?:""|''|“”|无|暂无|没有|无。|暂无。|none|null|n\/a|-|—)$/i.test(s);
}

function _ksCharParseInlineFlowMap(raw) {
  const s = _ksCharSafeText(raw).trim();
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  const inner = s.slice(1, -1).trim();
  const map = {};
  if (!inner) return map;
  const entries = [];
  let cur = '';
  let quote = '';
  let bracketDepth = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === quote && inner[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '[' || ch === '{') bracketDepth += 1;
    else if (ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
    if ((ch === ',' || ch === '，') && bracketDepth === 0) {
      entries.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) entries.push(cur.trim());
  for (const part of entries) {
    const colonIdx = part.search(/[:：]/);
    if (colonIdx <= 0) continue;
    const k = _ksCharUnquoteYaml(part.slice(0, colonIdx));
    const v = part.slice(colonIdx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

function _ksCharExtractStageDiff(text) {
  const normalized = _ksCharNormalizeNewlines(text);
  const lines = normalized.split('\n');
  const kept = [];
  const stageChunks = [];
  let skipping = false;
  let stageIndent = 0;
  let stageHeadingLevel = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = _ksCharIndentOf(line);

    if (!skipping) {
      const mdStage = line.match(/^([ \t]*)(#{1,6})\s*阶段差异(?:表)?(?:[：:]\s*(.*))?$/);
      const plainStage = line.match(/^([ \t]*)阶段差异(?:表)?(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/);
      if (mdStage) {
        skipping = true;
        stageIndent = _ksCharIndentOf(mdStage[1]);
        stageHeadingLevel = mdStage[2].length;
        if (mdStage[3]?.trim()) stageChunks.push(mdStage[3].trim());
        continue;
      }
      if (plainStage) {
        skipping = true;
        stageIndent = _ksCharIndentOf(plainStage[1]);
        stageHeadingLevel = 0;
        if (plainStage[2]?.trim()) stageChunks.push(plainStage[2].trim());
        continue;
      }
      kept.push(line);
      continue;
    }

    if (/^<\/[A-Za-z0-9_\u4e00-\u9fa5-]+>$/.test(trimmed)) {
      skipping = false;
      kept.push(line);
      continue;
    }

    if (trimmed) {
      const mdHeading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (mdHeading) {
        if (stageHeadingLevel === 0 || mdHeading[1].length <= stageHeadingLevel) {
          skipping = false;
          kept.push(line);
          continue;
        }
      }

      const isBullet = /^[-*•]\s*/.test(trimmed);
      if (!isBullet && indent <= stageIndent) {
        const headerMatch = trimmed.match(/^([^:：\n]{1,36})[：:][ \t]*(.*)$/);
        if (headerMatch) {
          const cleanHead = _ksCharStripNoteParen(headerMatch[1]);
          const tail = headerMatch[2].trim();
          const looksLikeTopSection = _ksCharKnownTopHeadings.has(cleanHead)
            || (!tail || tail === '{}' || tail === '[]' || tail === '|' || tail === '>');
          if (looksLikeTopSection) {
            skipping = false;
            kept.push(line);
            continue;
          }
        }
      }
    }

    stageChunks.push(line);
  }

  return {
    stripped: kept.join('\n'),
    stageDiff: stageChunks.join('\n').trim(),
  };
}

function stripStageDiffSection(text) {
  return _ksCharExtractStageDiff(text).stripped;
}

function _ksCharStripXmlWrapper(raw) {
  const normalized = _ksCharNormalizeNewlines(raw).trim();
  let wrapperKind = null;
  const openMatch = normalized.match(/^<(角色档案_详|角色档案_略)(?:\s+[^>]*)?>\s*\n?/);
  let body = normalized;
  if (openMatch) {
    wrapperKind = openMatch[1] === '角色档案_略' ? 'brief' : 'detail';
    body = body.slice(openMatch[0].length);
    const closeRe = new RegExp(`\\s*<\\/${openMatch[1]}>\\s*$`);
    body = body.replace(closeRe, '');
  } else {
    const anyNonCharTag = normalized.match(/^<(章节|地点|连线|规则|资源)(?:\s+[^>]*)?>/);
    if (anyNonCharTag) {
      wrapperKind = 'non-character';
    }
  }
  return { wrapperKind, body };
}

function _ksCharExtractMetaBlock(body) {
  const lines = body.split('\n');
  const rawMeta = {};
  const bodyWithoutMeta = [];
  let inMeta = false;
  let metaIndent = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = _ksCharIndentOf(line);

    if (!inMeta) {
      const m = line.match(/^([ \t]*)元信息[：:][ \t]*$/);
      if (m) {
        inMeta = true;
        metaIndent = _ksCharIndentOf(m[1]);
        continue;
      }
      bodyWithoutMeta.push(line);
      continue;
    }

    if (!trimmed) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }
    if (trimmed.startsWith('#')) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }
    if (indent <= metaIndent && !/^[-*]\s+/.test(trimmed)) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }

    const kv = trimmed.replace(/^[-*]\s+/, '').match(/^([^:：]+)[：:][ \t]*(.*)$/);
    if (kv) {
      const k = _ksCharStripNoteParen(kv[1]);
      rawMeta[k] = _ksCharUnquoteYaml(kv[2]);
    }
  }

  return { rawMeta, bodyWithoutMeta: bodyWithoutMeta.join('\n') };
}

function _ksCharExtractLoadoutYamlBlock(body) {
  const fenced = body.match(/(?:^|\n)#{1,6}\s*初始装备与背包[^\n]*\n[\s\S]*?```(?:ya?ml)?\s*\n([\s\S]*?)```/i);
  if (fenced) {
    return {
      yaml: fenced[1],
      bodyWithoutLoadout: body.replace(fenced[0], '\n'),
    };
  }

  const lines = body.split('\n');
  const startIdx = lines.findIndex(line => /^[ \t]*(?:#{1,6}\s*)?初始装备与背包(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/.test(line));
  if (startIdx < 0) return { yaml: '', bodyWithoutLoadout: body };

  const startMatch = lines[startIdx].match(/^([ \t]*)(?:#{1,6}\s*)?初始装备与背包(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/);
  const headerIndent = _ksCharIndentOf(startMatch?.[1] || '');
  const inlineTail = (startMatch?.[2] || '').trim();
  if (inlineTail === '{}') {
    return { yaml: '', bodyWithoutLoadout: body };
  }

  let endIdx = lines.length;
  const blockLines = [];
  for (let i = startIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      blockLines.push(line);
      continue;
    }
    const indent = _ksCharIndentOf(line);
    if (indent <= headerIndent) {
      endIdx = i;
      break;
    }
    blockLines.push(line);
  }

  const nonEmptyIndents = blockLines
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => _ksCharIndentOf(l));
  const minIndent = nonEmptyIndents.length ? Math.min(...nonEmptyIndents) : 0;
  const yaml = blockLines
    .map(l => {
      const expanded = l.replace(/\t/g, '  ');
      return expanded.length >= minIndent ? expanded.slice(minIndent) : expanded;
    })
    .join('\n')
    .trim();

  const remaining = [...lines.slice(0, startIdx), ...lines.slice(endIdx)].join('\n');
  return { yaml, bodyWithoutLoadout: remaining };
}

function _ksCharCreateHeldItem(name, bucket, overrides = {}) {
  const isEquip = bucket === '装备';
  const isMat = bucket === '素材';
  return {
    显示名: _ksCharSafeText(overrides.显示名 || name).trim(),
    数量: Math.max(1, Math.trunc(Number(overrides.数量 ?? 1) || 1)),
    位置: _ksCharSafeText(overrides.位置 ?? '').trim(),
    描述: _ksCharSafeText(overrides.描述 ?? '').trim(),
    品质: _ksCharSafeText(overrides.品质 || (isEquip ? '精良' : '普通')).trim(),
    类型: _ksCharSafeText(overrides.类型 || (isEquip ? '装备' : isMat ? '素材' : '道具')).trim(),
    标签: Array.isArray(overrides.标签) ? overrides.标签.slice() : [],
    效果: overrides.效果 && typeof overrides.效果 === 'object' ? { ...overrides.效果 } : {},
    估值: _ksCharNormalizeMoney(overrides.估值 ?? 0, 0),
    已装备: typeof overrides.已装备 === 'boolean' ? overrides.已装备 : isEquip,
    标星: Boolean(overrides.标星),
    来源: _ksCharSafeText(overrides.来源 || '初始携带').trim(),
    剧情关键: Boolean(overrides.剧情关键),
  };
}

function _ksCharApplyItemProperty(item, key, valRaw) {
  if (!item || !key) return;
  if (key === '标签') {
    item.标签 = _ksCharSplitListValue(valRaw);
  } else if (key === '数量') {
    const qty = Number(_ksCharUnquoteYaml(valRaw));
    item.数量 = Number.isFinite(qty) && qty >= 1 ? Math.trunc(qty) : 1;
  } else if (key === '估值') {
    item.估值 = _ksCharNormalizeMoney(valRaw, 0);
  } else if (key === '已装备' || key === '标星' || key === '剧情关键') {
    item[key] = _ksCharParseBool(valRaw, item[key]);
  } else if (key === '效果') {
    const flow = _ksCharParseInlineFlowMap(valRaw);
    if (flow) {
      for (const [ek, ev] of Object.entries(flow)) {
        item.效果[ek] = _ksCharUnquoteYaml(ev);
      }
    }
  } else {
    item[key] = _ksCharUnquoteYaml(valRaw);
  }
}

function _ksCharParseLoadoutYaml(yamlText) {
  if (!yamlText || !yamlText.trim()) return null;
  const out = {
    source: 'yaml',
    装备: {},
    背包: {},
    素材: {},
  };
  let hasMoney = false;
  let hasCurrencies = false;
  const currencies = {};

  const lines = yamlText.split('\n');
  let topSection = '';
  let sectionIndent = -1;
  let currentItem = null;
  let itemIndent = -1;
  let currentSubKey = '';
  let subIndent = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = _ksCharIndentOf(rawLine);

    if (currentSubKey === '标签' && indent > subIndent && /^[-*]\s+/.test(trimmed) && currentItem) {
      const tag = _ksCharUnquoteYaml(trimmed.replace(/^[-*]\s+/, ''));
      if (tag && !currentItem.标签.includes(tag)) currentItem.标签.push(tag);
      continue;
    }

    const colonIdx = trimmed.search(/[:：]/);
    if (colonIdx <= 0) continue;
    const key = _ksCharUnquoteYaml(trimmed.slice(0, colonIdx).replace(/^[-*]\s+/, ''));
    const valRaw = trimmed.slice(colonIdx + 1).trim();
    if (!key) continue;

    if (indent === 0) {
      currentItem = null;
      itemIndent = -1;
      currentSubKey = '';
      subIndent = -1;
      sectionIndent = 0;

      if (key === '金钱') {
        out.金钱 = _ksCharNormalizeMoney(valRaw, 0);
        hasMoney = true;
        topSection = '';
      } else if (key === '多币种' || key === '特殊货币' || key === '硬通货') {
        const flow = _ksCharParseInlineFlowMap(valRaw);
        if (flow) {
          for (const [ck, cv] of Object.entries(flow)) {
            currencies[ck] = _ksCharNormalizeMoney(cv, 0);
            hasCurrencies = true;
          }
          topSection = '';
        } else {
          topSection = valRaw === '{}' ? '' : '多币种';
        }
      } else if (key === '装备' || key === '背包' || key === '素材') {
        topSection = valRaw === '{}' ? '' : key;
      } else {
        topSection = '';
      }
      continue;
    }

    if (topSection === '多币种' && indent > sectionIndent) {
      currencies[key] = _ksCharNormalizeMoney(valRaw, 0);
      hasCurrencies = true;
      continue;
    }

    if (topSection === '装备' || topSection === '背包' || topSection === '素材') {
      if (itemIndent < 0 || indent <= itemIndent) {
        itemIndent = indent;
        currentSubKey = '';
        subIndent = -1;
        currentItem = _ksCharCreateHeldItem(key, topSection);
        const flow = _ksCharParseInlineFlowMap(valRaw);
        if (flow) {
          for (const [pk, pv] of Object.entries(flow)) {
            _ksCharApplyItemProperty(currentItem, pk, pv);
          }
        } else if (valRaw && valRaw !== '{}') {
          currentItem.描述 = _ksCharUnquoteYaml(valRaw);
        }
        out[topSection][key] = currentItem;
        continue;
      }

      if (currentItem && currentSubKey === '效果' && indent > subIndent) {
        currentItem.效果[key] = _ksCharUnquoteYaml(valRaw);
        continue;
      }

      if (currentItem && indent > itemIndent) {
        if (key === '效果') {
          const flow = _ksCharParseInlineFlowMap(valRaw);
          if (flow) {
            for (const [ek, ev] of Object.entries(flow)) {
              currentItem.效果[ek] = _ksCharUnquoteYaml(ev);
            }
            currentSubKey = '';
            subIndent = -1;
          } else {
            currentSubKey = valRaw === '{}' ? '' : '效果';
            subIndent = indent;
          }
          continue;
        }
        if (key === '标签' && !valRaw) {
          currentSubKey = '标签';
          subIndent = indent;
          continue;
        }
        currentSubKey = '';
        subIndent = -1;
        _ksCharApplyItemProperty(currentItem, key, valRaw);
      }
    }
  }

  if (hasCurrencies) out.多币种 = currencies;

  const hasData = hasMoney
    || hasCurrencies
    || Object.keys(out.装备).length > 0
    || Object.keys(out.背包).length > 0
    || Object.keys(out.素材).length > 0;
  return hasData ? out : null;
}

function _ksCharParseNaturalLoadout(sections) {
  const 装备 = {};
  const 背包 = {};
  const 素材 = {};

  function addUniqueItem(bucketObj, rawBullet, bucketName, itemType, quality, equipped, tag) {
    const clean = _ksCharSafeText(rawBullet).trim();
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name = colonIdx > 0 ? clean.slice(0, colonIdx).trim() : clean;
    const desc = colonIdx > 0 ? clean.slice(colonIdx + 1).trim() : clean;
    if (!name || _ksCharIsEmptyPlaceholder(name)) return;
    if (name.length > 40) {
      name = name.slice(0, 40).trim();
    }
    let key = name;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(bucketObj, key)) {
      key = `${name}_${suffix}`;
      suffix += 1;
    }
    bucketObj[key] = _ksCharCreateHeldItem(name, bucketName, {
      显示名: name,
      数量: 1,
      位置: equipped ? '随身装备' : '随身背包',
      描述: desc || name,
      品质: quality,
      类型: itemType,
      标签: [tag],
      已装备: equipped,
      来源: '角色档案自然语言推断',
    });
  }

  for (const w of sections.武器 || []) {
    addUniqueItem(装备, w, '装备', '武器', '精良', true, '初始武器');
  }
  for (const t of sections.工具 || []) {
    addUniqueItem(背包, t, '背包', '工具', '普通', false, '初始工具');
  }
  for (const item of sections.物品 || []) {
    addUniqueItem(背包, item, '背包', '物品', '普通', false, '初始物品');
  }

  const hasItems = Object.keys(装备).length > 0 || Object.keys(背包).length > 0;
  return {
    source: hasItems ? 'natural' : 'none',
    装备,
    背包,
    素材,
  };
}

function _ksCharJoinClauses(items) {
  return (items || [])
    .map(s => _ksCharSafeText(s).trim().replace(/[。；;]+$/, '').trim())
    .filter(Boolean)
    .join('；');
}

function _ksCharBuildAppearanceSummary(sections) {
  const appearanceLines = (sections.外貌 || []).filter(item => !_ksCharIsEmptyPlaceholder(item));
  const outfitLines = (sections.服装 || []).filter(item => !_ksCharIsEmptyPlaceholder(item));

  const top = [];
  const bottom = [];
  const accessory = [];
  const other = [];

  for (const raw of outfitLines) {
    const line = _ksCharSafeText(raw).trim();
    if (!line) continue;
    const explicitTop = line.match(/^(?:上装|上衣|外套)[：:]\s*(.+)$/);
    if (explicitTop) {
      top.push(explicitTop[1].trim());
      continue;
    }
    const explicitBottom = line.match(/^(?:下装|裤装|裙装|鞋靴|下身)[：:]\s*(.+)$/);
    if (explicitBottom) {
      bottom.push(explicitBottom[1].trim());
      continue;
    }
    const explicitAcc = line.match(/^(?:饰品|配饰|首饰|头饰|装饰)[：:]\s*(.+)$/);
    if (explicitAcc) {
      accessory.push(explicitAcc[1].trim());
      continue;
    }
    const explicitOther = line.match(/^(?:其他|其它|随身)[：:]\s*(.+)$/);
    if (explicitOther) {
      other.push(explicitOther[1].trim());
      continue;
    }

    if (/(?:上装|上衣|外套|衬衫|夹克|大衣|风衣|披风|斗篷|制服|长袍|胸甲|战衣|背心|卫衣|毛衣|马甲|旗袍|内衬)/.test(line)) {
      top.push(line);
    } else if (/(?:下装|长裤|短裤|工装裤|裤|短裙|长裙|百褶裙|裙|长袜|短袜|袜|鞋|靴|护腿|腿环)/.test(line)) {
      bottom.push(line);
    } else if (/(?:饰品|配饰|耳环|耳饰|项链|胸针|徽章|挂坠|发卡|发饰|手套|护腕|手环|戒指|眼镜|围巾|腰带|帽子|头冠|冠环|领结|丝带|腕表)/.test(line)) {
      accessory.push(line);
    } else {
      other.push(line);
    }
  }

  return {
    外貌: _ksCharJoinClauses(appearanceLines),
    上装: _ksCharJoinClauses(top),
    下装: _ksCharJoinClauses(bottom),
    饰品: _ksCharJoinClauses(accessory),
    其他: _ksCharJoinClauses(other),
  };
}

function _ksCharBuildAbilitiesMap(sections) {
  const map = {};

  function addAbilityEntry(rawBullet, categoryPrefix = '') {
    const clean = _ksCharSafeText(rawBullet).trim();
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name;
    let desc;
    if (colonIdx > 0 && colonIdx <= 32) {
      name = clean.slice(0, colonIdx).trim();
      desc = clean.slice(colonIdx + 1).trim();
    } else if (categoryPrefix) {
      name = categoryPrefix;
      desc = clean;
    } else {
      name = clean.slice(0, 24).trim();
      desc = clean;
    }
    if (!name) return;
    let key = name;
    let idx = 2;
    while (Object.prototype.hasOwnProperty.call(map, key)) {
      key = `${name}_${idx}`;
      idx += 1;
    }
    const condMatch = desc.match(/(?:使用条件|条件|限制|代价)[：:]\s*([^；。]+)/);
    const fullDesc = categoryPrefix && name !== categoryPrefix
      ? `[${categoryPrefix}] ${desc || clean}`
      : (desc || clean);
    map[key] = {
      说明: fullDesc,
      现实作用: desc || clean,
      使用条件: condMatch ? condMatch[1].trim() : '遵循当前世界规则与体能消耗',
      当前损耗: '无',
    };
  }

  for (const item of sections.能力 || []) {
    addAbilityEntry(item, '');
  }
  for (const [catName, list] of Object.entries(sections.extraAbilities || {})) {
    for (const item of list) {
      addAbilityEntry(item, catName);
    }
  }
  return map;
}

function _ksCharBuildRelationshipClues(relationships) {
  const clues = {};
  for (const rel of relationships || []) {
    if (!rel?.target) continue;
    const combined = _ksCharJoinClauses([rel.summary, ...(rel.details || [])]);
    clues[rel.target] = combined || rel.target;
  }
  return clues;
}

function _ksCharResolveEntryKeys(entryMeta) {
  if (!entryMeta || typeof entryMeta !== 'object') return [];
  const raw = [
    ...(Array.isArray(entryMeta.keys) ? entryMeta.keys : []),
    ...(Array.isArray(entryMeta.key) ? entryMeta.key : []),
    ...(Array.isArray(entryMeta.strategy?.keys) ? entryMeta.strategy.keys : []),
    ...(Array.isArray(entryMeta.secondary_keys) ? entryMeta.secondary_keys : []),
    ...(Array.isArray(entryMeta.keysecondary) ? entryMeta.keysecondary : []),
  ];
  return raw.map(k => _ksCharSafeText(k).trim()).filter(Boolean);
}

function parseCharacterFormatV1(rawContent, entryMeta = {}) {
  const source = _ksCharNormalizeNewlines(rawContent);
  const { wrapperKind, body: unwrapped } = _ksCharStripXmlWrapper(source);
  const { stripped: bodyNoStage, stageDiff } = _ksCharExtractStageDiff(unwrapped);
  const { rawMeta, bodyWithoutMeta } = _ksCharExtractMetaBlock(bodyNoStage);
  const { yaml: loadoutYaml, bodyWithoutLoadout } = _ksCharExtractLoadoutYamlBlock(bodyWithoutMeta);

  const lines = bodyWithoutLoadout.split('\n');
  let title = '';
  const basicInfo = {
    本名: '',
    代号: '',
    性别: '',
    出身地: '',
    生日: '',
    种族: '',
    身高: '',
    年龄: '',
    阵营: '',
    身份定位: '',
    战力等级: '',
    extensions: {},
  };

  const sections = {
    外貌: [],
    服装: [],
    武器: [],
    工具: [],
    物品: [],
    伙伴: [],
    特点: [],
    能力: [],
    喜欢: [],
    讨厌: [],
    经历: [],
    秘密: [],
    语言示例: [],
    备注: [],
    extraAbilities: {},
    relationships: [],
  };

  let currentSection = '';
  let relLevel1Indent = null;
  let currentRel = null;
  let hasBasicInfoSection = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 标题 # 角色名
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1 && !title) {
      title = h1[1].trim();
      currentSection = '';
      continue;
    }

    const indent = _ksCharIndentOf(line);
    const isBullet = /^[-*•]\s*/.test(trimmed);

    // 识别顶层分区标题（支持 Markdown ## 标题 或 行首 名称：）
    if (!isBullet && indent === 0) {
      const mdSec = trimmed.match(/^#{2,6}\s+(.+?)[：:]?\s*$/);
      if (mdSec) {
        const cleanSec = _ksCharStripNoteParen(mdSec[1]);
        if (cleanSec) {
          currentSection = cleanSec;
          if (cleanSec === '基本信息') hasBasicInfoSection = true;
          if (cleanSec === '人际关系') {
            relLevel1Indent = null;
            currentRel = null;
          }
          continue;
        }
      }

      const plainSec = trimmed.match(/^([^:：\n]{1,36})[：:][ \t]*(.*)$/);
      if (plainSec) {
        const cleanSec = _ksCharStripNoteParen(plainSec[1]);
        const inlineVal = plainSec[2].trim();
        const isKnownSec = cleanSec === '基本信息'
          || cleanSec === '人际关系'
          || _ksCharStandardListSections.has(cleanSec);
        const looksLikeCustomSection = !inlineVal && cleanSec.length >= 2 && cleanSec.length <= 20;

        if (isKnownSec || looksLikeCustomSection) {
          currentSection = cleanSec;
          if (cleanSec === '基本信息') {
            hasBasicInfoSection = true;
          } else if (cleanSec === '人际关系') {
            relLevel1Indent = null;
            currentRel = null;
          } else if (inlineVal && !_ksCharIsEmptyPlaceholder(inlineVal)) {
            if (_ksCharStandardListSections.has(cleanSec)) {
              sections[cleanSec].push(inlineVal);
            } else {
              if (!sections.extraAbilities[cleanSec]) sections.extraAbilities[cleanSec] = [];
              sections.extraAbilities[cleanSec].push(inlineVal);
            }
          }
          continue;
        }
      }
    }

    if (!currentSection) continue;

    if (currentSection === '基本信息') {
      const cleanedLine = trimmed.replace(/^[-*•]\s*/, '');
      const kv = cleanedLine.match(/^([^:：]+)[：:][ \t]*(.*)$/);
      if (kv) {
        const rawKey = _ksCharStripNoteParen(kv[1]);
        const val = _ksCharUnquoteYaml(kv[2]);
        if (!rawKey) continue;
        const mappedKey = _ksCharBasicKeyAliases[rawKey] || rawKey;
        if (_ksCharStandardBasicKeys.has(mappedKey)) {
          if (val) basicInfo[mappedKey] = val;
        } else if (val) {
          basicInfo.extensions[rawKey] = val;
        }
      }
      continue;
    }

    if (currentSection === '人际关系') {
      if (isBullet) {
        const content = trimmed.replace(/^[-*•]\s*/, '').trim();
        if (!content || _ksCharIsEmptyPlaceholder(content)) continue;
        if (relLevel1Indent === null) {
          relLevel1Indent = indent;
        }
        if (indent > relLevel1Indent && currentRel) {
          currentRel.details.push(content);
        } else {
          if (indent < relLevel1Indent) relLevel1Indent = indent;
          const colonIdx = content.search(/[:：]/);
          const target = colonIdx > 0 ? content.slice(0, colonIdx).trim() : content;
          const summary = colonIdx > 0 ? content.slice(colonIdx + 1).trim() : '';
          if (target) {
            currentRel = { target, summary, details: [] };
            sections.relationships.push(currentRel);
          }
        }
      } else if (currentRel) {
        currentRel.details.push(trimmed);
      }
      continue;
    }

    // 标准多行列表分区 或 世界观专属扩展能力分区（如 源石技艺）
    const targetList = _ksCharStandardListSections.has(currentSection)
      ? sections[currentSection]
      : (sections.extraAbilities[currentSection] || (sections.extraAbilities[currentSection] = []));

    if (isBullet) {
      const bulletText = trimmed.replace(/^[-*•]\s*/, '').trim();
      if (!_ksCharIsEmptyPlaceholder(bulletText)) {
        targetList.push(bulletText);
      }
    } else if (targetList.length > 0 && indent > 0) {
      targetList[targetList.length - 1] = `${targetList[targetList.length - 1]} ${trimmed}`.trim();
    } else if (!_ksCharIsEmptyPlaceholder(trimmed)) {
      targetList.push(trimmed);
    }
  }

  // 解析元信息与条目回退元数据
  const entryComment = _ksCharSafeText(entryMeta?.comment || entryMeta?.name).trim();
  const entryKeys = _ksCharResolveEntryKeys(entryMeta);

  const commentCharId = entryComment.match(/([A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48})/)?.[1] || '';
  const keyCharId = entryKeys.find(k => KS_CHAR_ID_PATTERN.test(k)) || '';
  const resolvedId = _ksCharSafeText(rawMeta['人物ID'] || commentCharId || keyCharId).trim();

  const commentWorkId = entryComment.match(/^\[([a-z0-9_-]+)\]/i)?.[1] || '';
  const resolvedWorkId = _ksCharSafeText(
    rawMeta['作品ID']
    || (commentWorkId && commentWorkId !== '本体' && commentWorkId !== '系统' ? commentWorkId : '')
    || (resolvedId ? resolvedId.split('-')[0].toLowerCase() : ''),
  ).trim();

  const resolvedDisplayName = _ksCharSafeText(
    rawMeta['显示名'] || title || basicInfo.本名 || basicInfo.代号,
  ).trim();

  const aliases = _ksCharSplitListValue(rawMeta['检索别名'] || rawMeta['别名'] || '');
  const forms = _ksCharSplitListValue(rawMeta['多形态'] || rawMeta['可用形态'] || '');
  const explicitMultiForm = _ksCharParseBool(rawMeta['多形态支持'], false);
  const multiForm = explicitMultiForm || forms.length > 1;

  const rawArchiveVersion = _ksCharSafeText(rawMeta['档案版本']).trim();
  let archiveKind = wrapperKind === 'brief' || wrapperKind === 'detail' ? wrapperKind : 'detail';
  if (rawArchiveVersion) {
    if (/略|简|brief/i.test(rawArchiveVersion)) archiveKind = 'brief';
    else if (/详|detail/i.test(rawArchiveVersion)) archiveKind = 'detail';
  } else if (/(?:角色[-·]略|_略(?:\.md)?$|略版)/i.test(entryComment)) {
    archiveKind = 'brief';
  }

  const rawPriority = _ksCharSafeText(rawMeta['详细优先']).trim();
  let detailPriority = false;
  if (rawPriority) {
    if (/^\d+$/.test(rawPriority)) detailPriority = Number(rawPriority);
    else detailPriority = _ksCharParseBool(rawPriority, false);
  }

  const meta = {
    id: resolvedId,
    workId: resolvedWorkId,
    displayName: resolvedDisplayName,
    aliases,
    archiveVersion: rawArchiveVersion || (archiveKind === 'brief' ? '缩略' : '详细'),
    firstVisible: _ksCharSafeText(rawMeta['首次可见']).trim(),
    detailPriority,
    multiForm,
    forms,
  };

  const commentIndicatesChar = /\[角色[-·](?:详|略)\]/.test(entryComment);
  const isCharacterEntry = wrapperKind !== 'non-character' && Boolean(
    wrapperKind === 'detail'
    || wrapperKind === 'brief'
    || KS_CHAR_ID_PATTERN.test(resolvedId)
    || Boolean(rawMeta['人物ID'])
    || commentIndicatesChar
    || (Boolean(title) && hasBasicInfoSection),
  );

  const hasV1Shape = Boolean(rawMeta['人物ID']) || (Boolean(title) && hasBasicInfoSection);
  const formatVersion = hasV1Shape ? 'v1' : 'legacy';

  const appearanceSummary = _ksCharBuildAppearanceSummary(sections);
  const abilitiesMap = _ksCharBuildAbilitiesMap(sections);
  const relationshipClues = _ksCharBuildRelationshipClues(sections.relationships);

  const yamlLoadout = _ksCharParseLoadoutYaml(loadoutYaml);
  const initialLoadout = yamlLoadout || _ksCharParseNaturalLoadout(sections);

  return {
    isCharacterEntry,
    formatVersion,
    archiveKind,
    meta,
    title,
    basicInfo,
    sections,
    appearanceSummary,
    abilitiesMap,
    relationshipClues,
    stageDiff,
    initialLoadout,
  };
}

function buildCharacterPairingIndex(entries) {
  const list = Array.isArray(entries)
    ? entries
    : (entries && typeof entries === 'object' ? Object.values(entries) : []);

  const byId = {};

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const parsed = parseCharacterFormatV1(entry.content, entry);
    if (!parsed.isCharacterEntry) continue;
    const charId = parsed.meta.id;
    if (!charId) continue;

    if (!byId[charId]) {
      byId[charId] = {
        id: charId,
        workId: parsed.meta.workId,
        displayName: parsed.meta.displayName || parsed.title || charId,
        aliases: [...parsed.meta.aliases],
        hasDetail: false,
        hasBrief: false,
        detailEntry: null,
        briefEntry: null,
        detailParsed: null,
        briefParsed: null,
        primaryEntry: null,
        primaryParsed: null,
        canSwitch: false,
        multiForm: false,
        forms: [],
        firstVisible: parsed.meta.firstVisible,
        detailPriority: parsed.meta.detailPriority,
      };
    }

    const group = byId[charId];
    if (parsed.archiveKind === 'brief') {
      group.hasBrief = true;
      group.briefEntry = entry;
      group.briefParsed = parsed;
    } else {
      group.hasDetail = true;
      group.detailEntry = entry;
      group.detailParsed = parsed;
    }

    if (parsed.meta.workId && !group.workId) group.workId = parsed.meta.workId;
    if (parsed.meta.displayName && (parsed.archiveKind === 'detail' || !group.displayName)) {
      group.displayName = parsed.meta.displayName;
    }
    if (parsed.meta.aliases.length > 0) {
      group.aliases = [...new Set([...group.aliases, ...parsed.meta.aliases])];
    }
    if (parsed.meta.forms.length > 0) {
      group.forms = [...new Set([...group.forms, ...parsed.meta.forms])];
    }
    if (parsed.meta.multiForm || group.forms.length > 1) {
      group.multiForm = true;
    }
    if (parsed.meta.firstVisible && !group.firstVisible) {
      group.firstVisible = parsed.meta.firstVisible;
    }
    if (parsed.meta.detailPriority) {
      group.detailPriority = parsed.meta.detailPriority;
    }
  }

  for (const group of Object.values(byId)) {
    group.primaryEntry = group.detailEntry || group.briefEntry;
    group.primaryParsed = group.detailParsed || group.briefParsed;
    group.canSwitch = Boolean(group.hasDetail && group.hasBrief);
  }

  Object.defineProperties(byId, {
    get: {
      value: id => byId[id],
      enumerable: false,
    },
    has: {
      value: id => Object.prototype.hasOwnProperty.call(byId, id),
      enumerable: false,
    },
    list: {
      get: () => Object.values(byId),
      enumerable: false,
    },
  });

  return byId;
}
  // 多世界双域图床媒体助手（主域 domestic -> 备域 CDN -> 纯色字母兜底）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖，纯安全 DOM 操作）。

const KS_MEDIA_PRIMARY_ORIGIN = 'https://pic.91qubaobao.com';
const KS_MEDIA_FALLBACK_ORIGIN = 'https://img.ghuaoi.cc.cd';

const _ksMediaFailTtlMs = 60000;
const _ksMediaPreferFallbackThreshold = 2;

function _ksMediaResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // 跨域隔离时回退当前窗口
    }
    return window;
  }
  return globalThis;
}

function _ksMediaGetCache(hostRef) {
  const host = _ksMediaResolveHost(hostRef);
  if (!host || typeof host !== 'object') {
    return {
      failedUrls: {},
      loadedUrls: {},
      primaryFailCount: 0,
      preferFallbackOrigin: false,
    };
  }
  if (!host.__KS_MEDIA_CACHE__ || typeof host.__KS_MEDIA_CACHE__ !== 'object') {
    const cache = {
      failedUrls: {},
      loadedUrls: {},
      primaryFailCount: 0,
      preferFallbackOrigin: false,
    };
    try {
      Object.defineProperty(host, '__KS_MEDIA_CACHE__', {
        value: cache,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      host.__KS_MEDIA_CACHE__ = cache;
    }
  }
  const cache = host.__KS_MEDIA_CACHE__;
  if (!cache.failedUrls || typeof cache.failedUrls !== 'object') cache.failedUrls = {};
  if (!cache.loadedUrls || typeof cache.loadedUrls !== 'object') cache.loadedUrls = {};
  if (!Number.isFinite(Number(cache.primaryFailCount))) cache.primaryFailCount = 0;
  cache.preferFallbackOrigin = Boolean(cache.preferFallbackOrigin);
  return cache;
}

function _ksMediaIsSafeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/["'()\\\s\u0000-\u001f]/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
    return false;
  }
  if (lower.startsWith('https://')) return true;
  if (lower.startsWith('http://localhost') || lower.startsWith('http://127.0.0.1')) return true;
  if (lower.startsWith('blob:')) return true;
  if (lower.startsWith('data:image/')) return true;
  return false;
}

function _ksMediaIsRecentlyFailed(cache, url, now) {
  const ts = Number(cache?.failedUrls?.[url] || 0);
  if (!ts) return false;
  if (now - ts > _ksMediaFailTtlMs) {
    delete cache.failedUrls[url];
    return false;
  }
  return true;
}

function toFallbackMediaUrl(url) {
  if (!_ksMediaIsSafeUrl(url)) return '';
  const trimmed = url.trim();
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;
  const fallbackPrefix = `${KS_MEDIA_FALLBACK_ORIGIN}/`;
  if (trimmed.startsWith(primaryPrefix)) {
    return `${fallbackPrefix}${trimmed.slice(primaryPrefix.length)}`;
  }
  if (trimmed.startsWith(fallbackPrefix)) {
    return `${primaryPrefix}${trimmed.slice(fallbackPrefix.length)}`;
  }
  return '';
}

function resolveImageCandidates(primaryUrl, hostRef) {
  if (!_ksMediaIsSafeUrl(primaryUrl)) return [];
  const trimmed = primaryUrl.trim();
  const altUrl = toFallbackMediaUrl(trimmed);
  const cache = _ksMediaGetCache(hostRef);
  const now = Date.now();

  let ordered = altUrl ? [trimmed, altUrl] : [trimmed];
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;

  if (altUrl && cache.preferFallbackOrigin && trimmed.startsWith(primaryPrefix)) {
    ordered = [altUrl, trimmed];
  } else if (altUrl) {
    const firstFailed = _ksMediaIsRecentlyFailed(cache, ordered[0], now);
    const secondFailed = _ksMediaIsRecentlyFailed(cache, ordered[1], now);
    if (firstFailed && !secondFailed) {
      ordered = [ordered[1], ordered[0]];
    }
  }

  const deduped = [];
  for (const candidate of ordered) {
    if (_ksMediaIsSafeUrl(candidate) && !deduped.includes(candidate)) {
      deduped.push(candidate);
    }
  }
  return deduped;
}

function attachDualDomainImage(imgEl, primaryUrl, options = {}) {
  if (!imgEl || typeof imgEl !== 'object') {
    return { candidates: [], state: 'monogram', cleanup() {} };
  }

  if (typeof imgEl.__ksMediaCleanup === 'function') {
    try {
      imgEl.__ksMediaCleanup();
    } catch {
      // 忽略旧监听清理异常
    }
  }

  if (!imgEl.dataset || typeof imgEl.dataset !== 'object') {
    try {
      imgEl.dataset = {};
    } catch {
      // 只读 dataset 忽略
    }
  }

  const hostRef = options.hostRef;
  const hideOnFail = options.hideOnFail !== false;
  const cache = _ksMediaGetCache(hostRef);
  const candidates = resolveImageCandidates(primaryUrl, hostRef);
  const token = (Number(imgEl.__ksMediaToken) || 0) + 1;
  imgEl.__ksMediaToken = token;

  if (options.alt !== undefined) {
    try {
      imgEl.alt = String(options.alt);
    } catch {
      // 忽略只读属性
    }
  }

  if (options.loading !== false && !imgEl.loading) {
    try {
      imgEl.loading = typeof options.loading === 'string' ? options.loading : 'lazy';
    } catch {
      // 忽略
    }
  }

  if (options.decoding !== false && !imgEl.decoding) {
    try {
      imgEl.decoding = typeof options.decoding === 'string' ? options.decoding : 'async';
    } catch {
      // 忽略
    }
  }

  function setMediaState(state) {
    try {
      if (imgEl.dataset) imgEl.dataset.ksMediaState = state;
      if (typeof imgEl.setAttribute === 'function') {
        imgEl.setAttribute('data-ks-media-state', state);
      }
    } catch {
      // 忽略
    }
  }

  function hideBrokenImg() {
    if (!hideOnFail) return;
    try {
      imgEl.hidden = true;
      if (imgEl.style) imgEl.style.display = 'none';
      if (typeof imgEl.removeAttribute === 'function') {
        imgEl.removeAttribute('src');
      } else {
        imgEl.src = '';
      }
    } catch {
      // 忽略
    }
  }

  if (candidates.length === 0) {
    setMediaState('monogram');
    hideBrokenImg();
    imgEl.__ksMediaCleanup = null;
    if (typeof options.onAllFailed === 'function') {
      options.onAllFailed(imgEl, primaryUrl);
    }
    return { candidates: [], state: 'monogram', cleanup() {} };
  }

  let idx = 0;
  let lastLoadEvent = null;
  let lastErrorEvent = null;
  let active = true;
  const fallbackPrefix = `${KS_MEDIA_FALLBACK_ORIGIN}/`;
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;

  function cleanup() {
    if (!active) return;
    active = false;
    if (typeof imgEl.removeEventListener === 'function') {
      imgEl.removeEventListener('load', onLoad);
      imgEl.removeEventListener('error', onError);
    }
    if (imgEl.onload === onLoad) imgEl.onload = null;
    if (imgEl.onerror === onError) imgEl.onerror = null;
    if (imgEl.__ksMediaCleanup === cleanup) imgEl.__ksMediaCleanup = null;
  }

  function onLoad(ev) {
    if (!active || imgEl.__ksMediaToken !== token) return;
    if (ev && ev === lastLoadEvent) return;
    lastLoadEvent = ev || null;

    if (imgEl.complete === true && typeof imgEl.naturalWidth === 'number' && imgEl.naturalWidth === 0) {
      onError(ev);
      return;
    }

    const currentUrl = candidates[idx] || '';
    if (currentUrl) {
      delete cache.failedUrls[currentUrl];
      cache.loadedUrls[currentUrl] = true;
      if (currentUrl.startsWith(primaryPrefix)) {
        cache.primaryFailCount = 0;
        cache.preferFallbackOrigin = false;
      }
    }

    const finalState = currentUrl.startsWith(fallbackPrefix) ? 'fallback' : 'loaded';
    setMediaState(finalState);
    if (typeof options.onLoaded === 'function') {
      options.onLoaded(currentUrl, imgEl, finalState);
    }
  }

  function onError(ev) {
    if (!active || imgEl.__ksMediaToken !== token) return;
    if (ev && ev === lastErrorEvent) return;
    lastErrorEvent = ev || null;

    const failedUrl = candidates[idx] || '';
    if (failedUrl) {
      cache.failedUrls[failedUrl] = Date.now();
      if (failedUrl.startsWith(primaryPrefix)) {
        cache.primaryFailCount = (Number(cache.primaryFailCount) || 0) + 1;
        if (cache.primaryFailCount >= _ksMediaPreferFallbackThreshold) {
          cache.preferFallbackOrigin = true;
        }
      }
    }

    idx += 1;
    if (idx < candidates.length) {
      const nextUrl = candidates[idx];
      setMediaState('fallback');
      imgEl.src = nextUrl;
      if (typeof options.onFallback === 'function') {
        options.onFallback(nextUrl, imgEl);
      }
      return;
    }

    cleanup();
    setMediaState('monogram');
    hideBrokenImg();
    if (typeof options.onAllFailed === 'function') {
      options.onAllFailed(imgEl, primaryUrl);
    }
  }

  imgEl.__ksMediaCleanup = cleanup;

  try {
    imgEl.hidden = false;
    if (imgEl.style && imgEl.style.display === 'none') {
      imgEl.style.display = '';
    }
  } catch {
    // 忽略
  }

  if (typeof imgEl.addEventListener === 'function') {
    imgEl.addEventListener('load', onLoad);
    imgEl.addEventListener('error', onError);
  }
  imgEl.onload = onLoad;
  imgEl.onerror = onError;

  const firstUrl = candidates[0];
  const initialState = firstUrl.startsWith(fallbackPrefix) ? 'fallback' : 'loaded';
  setMediaState(initialState);
  imgEl.src = firstUrl;

  return {
    candidates: candidates.slice(),
    state: initialState,
    cleanup,
  };
}

function _ksMediaNormalizeFormKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s·•・_\-—/\\()（）【】[\]「」『』《》〈〉:：,，.。!！?？'"“”‘’]/g, '');
}

function _ksMediaResolveRegistry(registry) {
  if (registry && typeof registry === 'object') return registry;
  if (typeof KS_REGISTRY !== 'undefined' && KS_REGISTRY && typeof KS_REGISTRY === 'object') {
    return KS_REGISTRY;
  }
  const host = _ksMediaResolveHost();
  return host?.__KS_REGISTRY__ || null;
}

function _ksMediaLookupCharacterRecord(charId, registry) {
  const id = typeof charId === 'string' ? charId.trim() : '';
  if (!id) return null;
  const reg = _ksMediaResolveRegistry(registry);
  if (!reg || typeof reg !== 'object') return null;
  if (reg.characters && typeof reg.characters === 'object' && reg.characters[id]) {
    return reg.characters[id];
  }
  if (Array.isArray(reg.protagonists)) {
    const pro = reg.protagonists.find(p => p && (p.id === id || p.charId === id)) || null;
    if (pro) {
      if (pro.charId && reg.characters && reg.characters[pro.charId]) {
        return { ...reg.characters[pro.charId], ...pro };
      }
      return pro;
    }
  }
  return null;
}

function _ksMediaLookupFormMapEntry(formMap, formName) {
  if (!formMap || typeof formMap !== 'object' || Array.isArray(formMap)) return null;
  const raw = typeof formName === 'string' ? formName.trim() : '';
  if (!raw) return null;

  if (Object.prototype.hasOwnProperty.call(formMap, raw)) {
    const val = typeof formMap[raw] === 'string' ? formMap[raw].trim() : '';
    return { key: raw, url: val };
  }

  const normTarget = _ksMediaNormalizeFormKey(raw);
  if (!normTarget) return null;

  const entries = Object.entries(formMap);
  for (const [k, v] of entries) {
    if (_ksMediaNormalizeFormKey(k) === normTarget) {
      return { key: k, url: typeof v === 'string' ? v.trim() : '' };
    }
  }

  let bestFuzzy = null;
  let bestLen = 0;
  for (const [k, v] of entries) {
    const url = typeof v === 'string' ? v.trim() : '';
    if (!url) continue;
    const normKey = _ksMediaNormalizeFormKey(k);
    if (normKey.length < 2 || normTarget.length < 2) continue;
    if (normKey.includes(normTarget) || normTarget.includes(normKey)) {
      const score = Math.min(normKey.length, normTarget.length);
      if (score > bestLen) {
        bestLen = score;
        bestFuzzy = { key: k, url };
      }
    }
  }
  return bestFuzzy;
}

function _ksMediaIsKnownDistinctForm(ch, formKey) {
  const normTarget = _ksMediaNormalizeFormKey(formKey);
  if (!normTarget || !ch || typeof ch !== 'object') return false;
  const defaultNorm = _ksMediaNormalizeFormKey(ch.defaultForm);
  if (defaultNorm && (defaultNorm === normTarget || defaultNorm.includes(normTarget) || normTarget.includes(defaultNorm))) {
    return false;
  }
  const known = [];
  if (Array.isArray(ch.forms)) {
    for (const f of ch.forms) {
      if (typeof f === 'string' && f.trim()) known.push(f.trim());
    }
  }
  if (ch.formPortraits && typeof ch.formPortraits === 'object') {
    for (const k of Object.keys(ch.formPortraits)) {
      if (k && k.trim()) known.push(k.trim());
    }
  }
  for (const k of known) {
    const nk = _ksMediaNormalizeFormKey(k);
    if (!nk) continue;
    if (nk === normTarget) return true;
    if (nk.length >= 2 && normTarget.length >= 2 && (nk.includes(normTarget) || normTarget.includes(nk))) {
      return true;
    }
  }
  return false;
}

function getCharacterPortraitUrl(charId, formName, registry) {
  const ch = _ksMediaLookupCharacterRecord(charId, registry);
  if (!ch || typeof ch !== 'object') return '';

  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formMap = ch.formPortraits && typeof ch.formPortraits === 'object' ? ch.formPortraits : null;

  let chosen = '';
  if (formKey && formMap && typeof formMap[formKey] === 'string' && formMap[formKey].trim()) {
    chosen = formMap[formKey].trim();
  } else if (!formKey && ch.defaultForm && formMap && typeof formMap[ch.defaultForm] === 'string' && formMap[ch.defaultForm].trim()) {
    chosen = formMap[ch.defaultForm].trim();
  } else if (typeof ch.portraitUrl === 'string' && ch.portraitUrl.trim()) {
    chosen = ch.portraitUrl.trim();
  } else if (typeof ch.avatarUrl === 'string' && ch.avatarUrl.trim()) {
    chosen = ch.avatarUrl.trim();
  }

  return _ksMediaIsSafeUrl(chosen) ? chosen : '';
}

function getCharacterWidePortraitUrl(charId, formName, registry) {
  const ch = _ksMediaLookupCharacterRecord(charId, registry);
  if (!ch || typeof ch !== 'object') return '';

  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formWideMap = ch.formPortraitsWide && typeof ch.formPortraitsWide === 'object'
    ? ch.formPortraitsWide
    : null;
  const hasWideMapEntries = Boolean(formWideMap && Object.keys(formWideMap).length > 0);
  const baseWide = typeof ch.portraitWideUrl === 'string' ? ch.portraitWideUrl.trim() : '';

  let chosen = '';
  if (formKey) {
    const hit = hasWideMapEntries ? _ksMediaLookupFormMapEntry(formWideMap, formKey) : null;
    if (hit) {
      chosen = hit.url;
    } else if (hasWideMapEntries && _ksMediaIsKnownDistinctForm(ch, formKey)) {
      chosen = '';
    } else {
      chosen = baseWide;
    }
  } else {
    const defaultHit = (hasWideMapEntries && ch.defaultForm)
      ? _ksMediaLookupFormMapEntry(formWideMap, ch.defaultForm)
      : null;
    if (defaultHit) {
      chosen = defaultHit.url;
    } else {
      chosen = baseWide;
    }
  }

  return _ksMediaIsSafeUrl(chosen) ? chosen : '';
}

function getCharacterAvatarCrop(charId, registry) {
  const id = typeof charId === 'string' ? charId.trim() : '';
  if (!id) return 'headshot';
  const reg = _ksMediaResolveRegistry(registry);
  let ch = reg?.characters?.[id];
  if (!ch && Array.isArray(reg?.protagonists)) {
    const pro = reg.protagonists.find(p => p && (p.id === id || p.charId === id)) || null;
    ch = pro && pro.avatarCrop ? pro : (pro?.charId ? reg?.characters?.[pro.charId] : pro);
  }
  return ch?.avatarCrop === 'splash' ? 'splash' : (ch?.avatarCrop === 'fullbody' ? 'fullbody' : 'headshot');
}

const _ksMediaIntimateGroups = new Set([
  'intimate_preview',
  'intimate_s1',
  'intimate_s2',
  'intimate_s3',
]);

function _ksMediaIsIntimateGroup(group) {
  return _ksMediaIntimateGroups.has(String(group || '').trim());
}

function _ksMediaIsVariantSafe(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.safe === false) return false;
  if (_ksMediaIsIntimateGroup(item.group)) return false;
  return true;
}

function _ksMediaResolveBaseVerticalForForm(ch, charId, formName, reg) {
  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formMap = ch?.formPortraits && typeof ch.formPortraits === 'object' ? ch.formPortraits : null;
  if (formKey && formMap) {
    const hit = _ksMediaLookupFormMapEntry(formMap, formKey);
    if (hit && _ksMediaIsSafeUrl(hit.url)) return hit.url.trim();
  }
  return getCharacterPortraitUrl(charId, formKey, reg);
}

function getCharacterVariantCatalog(charId, formName, options = {}, registry) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedReg = _ksMediaResolveRegistry(registry || opts.registry);
  const ch = _ksMediaLookupCharacterRecord(charId, resolvedReg);
  if (!ch || typeof ch !== 'object') return [];

  const safeMode = Boolean(opts.safeMode);
  const includeDefault = opts.includeDefault !== false;
  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const effectiveForm = formKey || (typeof ch.defaultForm === 'string' ? ch.defaultForm.trim() : '');
  const normEffectiveForm = _ksMediaNormalizeFormKey(effectiveForm);

  const rawVariants = Array.isArray(ch.portraitVariants) ? ch.portraitVariants : [];
  const filtered = [];
  const seenIds = new Set();
  let hasBaseMaskPair = false;

  for (const item of rawVariants) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || id === 'default' || seenIds.has(id)) continue;

    const rawScope = typeof item.formScope === 'string' ? item.formScope.trim() : '';
    if (rawScope) {
      const normScope = _ksMediaNormalizeFormKey(rawScope);
      if (!normEffectiveForm || normScope !== normEffectiveForm) continue;
    }

    const isSafe = _ksMediaIsVariantSafe(item);
    if (safeMode && !isSafe) continue;

    const vUrl = _ksMediaIsSafeUrl(item.v) ? item.v.trim() : '';
    const hUrl = _ksMediaIsSafeUrl(item.h) ? item.h.trim() : '';
    if (!vUrl && !hUrl) continue;

    const pairKey = typeof item.pairKey === 'string' ? item.pairKey.trim() : '';
    const masked = item.masked === true;
    if (pairKey === 'base' && masked) hasBaseMaskPair = true;

    seenIds.add(id);
    filtered.push({
      id,
      key: (typeof item.key === 'string' && item.key.trim()) ? item.key.trim() : id,
      label: (typeof item.label === 'string' && item.label.trim()) ? item.label.trim() : id,
      group: (typeof item.group === 'string' && item.group.trim()) ? item.group.trim() : 'wardrobe',
      safe: isSafe,
      masked,
      formScope: rawScope,
      pairKey,
      v: vUrl,
      h: hUrl,
      isDefault: false,
    });
  }

  const catalog = [];
  if (includeDefault) {
    const baseV = _ksMediaResolveBaseVerticalForForm(ch, charId, formKey, resolvedReg);
    const baseH = getCharacterWidePortraitUrl(charId, formKey, resolvedReg);
    if (baseV || baseH || filtered.length > 0) {
      catalog.push({
        id: 'default',
        key: 'base',
        label: '默认常服',
        group: 'base',
        safe: true,
        masked: false,
        formScope: effectiveForm,
        pairKey: hasBaseMaskPair ? 'base' : '',
        v: baseV,
        h: baseH,
        isDefault: true,
      });
    }
  }

  for (const entry of filtered) {
    catalog.push(entry);
  }
  return catalog;
}

function _ksMediaCollectActiveStateText(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === false || v === 0 || v === null || v === undefined || v === '') continue;
    parts.push(String(k));
    if (typeof v === 'string' && v.trim()) {
      parts.push(v.trim());
    }
  }
  return parts.join(' ');
}

function _ksMediaPickVariant(candidates, { safeMode = false, preferMasked = null } = {}) {
  const usable = (Array.isArray(candidates) ? candidates : []).filter((item) => {
    if (!item || typeof item !== 'object' || !item.id) return false;
    if (safeMode && !_ksMediaIsVariantSafe(item)) return false;
    return true;
  });
  if (usable.length === 0) return null;
  if (typeof preferMasked === 'boolean') {
    const exactMask = usable.find((item) => Boolean(item.masked) === preferMasked);
    if (exactMask) return exactMask;
  } else {
    const unmasked = usable.find((item) => item.masked !== true);
    if (unmasked) return unmasked;
  }
  return usable[0];
}

function _ksMediaHasPendingClimax(charId, plotState) {
  const pending = plotState?.待处理事件;
  if (!pending || typeof pending !== 'object') return false;
  const id = typeof charId === 'string' ? charId.trim() : '';
  for (const [k, v] of Object.entries(pending)) {
    if (!v) continue;
    const keyStr = String(k || '');
    if (!keyStr.includes('高潮')) continue;
    if (!id || keyStr.includes(id)) return true;
  }
  return false;
}

function resolveAutoVariantId(charId, roleState, worldState, catalog, options = {}) {
  const list = Array.isArray(catalog) ? catalog.filter((x) => x && typeof x === 'object' && x.id) : [];
  if (list.length === 0) return 'default';

  const opts = options && typeof options === 'object' ? options : {};
  const safeMode = Boolean(opts.safeMode);
  const preferMasked = typeof opts.preferMasked === 'boolean' ? opts.preferMasked : null;
  const defaultItem = list.find((x) => x.isDefault || x.id === 'default') || list[0];
  const defaultId = defaultItem.id;
  const pickOpts = { safeMode, preferMasked };

  const role = roleState && typeof roleState === 'object' ? roleState : {};
  const world = worldState && typeof worldState === 'object' ? worldState : {};
  const plotState = opts.plotState || world.剧情状态 || null;

  const rawDesire = Number(role.情欲度 ?? role.desire ?? 0);
  const desire = Number.isFinite(rawDesire) ? rawDesire : 0;
  const desireStage = String(role._情欲阶段 || role.desireStage || '').trim();
  const instant = role.即时状态 && typeof role.即时状态 === 'object' ? role.即时状态 : {};
  const instantText = _ksMediaCollectActiveStateText(instant);
  const worldMode = String(world.模式 ?? world.mode ?? '').trim();

  if (!safeMode) {
    const isClimaxOrAfterglow = Boolean(
      opts.isClimax
      || opts.isAfterglow
      || desire >= 100
      || desireStage.includes('高潮')
      || instant.高潮 === true
      || instant.高潮爆发 === true
      || instant.高潮余韵 === true
      || instant.余韵 === true
      || instant.climax === true
      || instant.afterglow === true
      || /(?:高潮|余韵|绝顶|失神|事后余温)/.test(instantText)
      || _ksMediaHasPendingClimax(charId, plotState),
    );
    if (isClimaxOrAfterglow) {
      for (const grp of ['intimate_s3', 'intimate_s2', 'intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }

    const isIntimateActive = Boolean(
      instant.性爱进行中 === true
      || instant.亲密进行中 === true
      || instant.sexInProgress === true
      || worldMode === '性爱场景'
      || worldMode === '亲密场景'
      || desire >= 70,
    );
    if (isIntimateActive) {
      for (const grp of ['intimate_s2', 'intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }

    if (desire >= 40) {
      for (const grp of ['intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }
  }

  const safeList = list.filter((x) => _ksMediaIsVariantSafe(x) && !x.isDefault && x.id !== 'default');
  if (safeList.length > 0) {
    const locObj = world.地点 && typeof world.地点 === 'object' ? world.地点 : {};
    const ctxText = [
      locObj.显示名,
      locObj.name,
      role.所在地点,
      world.时间点,
      world.time,
      world.天气,
      world.季节,
      world.当前场景,
      instantText,
      opts.sceneText,
    ]
      .filter((v) => typeof v === 'string' && v.trim())
      .join(' ');

    if (ctxText) {
      const matchByKeys = (wantedKeys) => {
        for (const k of wantedKeys) {
          const hit = _ksMediaPickVariant(
            safeList.filter((x) => x.key === k || String(x.id || '').endsWith(`_${k}`)),
            { safeMode: true, preferMasked },
          );
          if (hit) return hit.id;
        }
        return '';
      };

      if (/(?:温泉|澡堂|浴池|浴室|沐浴|泡澡|水疗|浴后|洗浴|泡汤)/.test(ctxText)) {
        const hitId = matchByKeys(['bath', 'masked_bath']);
        if (hitId) return hitId;
      }
      if (/(?:清晨|刚起床|醒来|赖床|晨起|早起)/.test(ctxText)) {
        const hitId = matchByKeys(['wakeup', 'sleep', 'sleep_bed']);
        if (hitId) return hitId;
      }
      if (/(?:入睡|熟睡|睡眠|午睡|打盹|小憩|就寝|睡梦)/.test(ctxText)) {
        const hitId = matchByKeys(['sleep', 'sleep_bed', 'nap', 'nap_desk', 'nap_sun', 'wakeup']);
        if (hitId) return hitId;
      }
      if (/(?:冬季|冬夜|冬日|严冬|大雪|暴雪|降雪|雪地|雪原|积雪|寒冬|极地|风雪|冬雪)/.test(ctxText)) {
        const hitId = matchByKeys(['winter', 'winter_masked', 'mood_winter']);
        if (hitId) return hitId;
      }
      if (/(?:海滩|海边|泳池|游泳|海滨|沙滩|盛夏|夏日海|泳装|日光浴)/.test(ctxText)) {
        const hitId = matchByKeys(['summer']);
        if (hitId) return hitId;
      }
    }
  }

  return defaultId;
}

function resolveMaskToggledVariant(currentVariant, targetMasked, catalog) {
  const list = Array.isArray(catalog) ? catalog.filter((x) => x && typeof x === 'object' && x.id) : [];
  if (list.length === 0) return null;

  const cur = typeof currentVariant === 'string'
    ? (list.find((x) => x.id === currentVariant) || list[0])
    : (currentVariant && typeof currentVariant === 'object'
      ? (list.find((x) => x.id === currentVariant.id) || currentVariant)
      : list[0]);

  const wantMasked = typeof targetMasked === 'boolean' ? targetMasked : !Boolean(cur?.masked);

  // 1. Exact 1-to-1 pairKey toggle
  const curPairKey = typeof cur?.pairKey === 'string' ? cur.pairKey.trim() : '';
  if (curPairKey) {
    const paired = list.find(
      (item) => typeof item.pairKey === 'string'
        && item.pairKey.trim() === curPairKey
        && Boolean(item.masked) === wantMasked,
    );
    if (paired) return paired;
  }

  // 2. Smooth unpaired fallback within target mask state
  const targetPool = list.filter((item) => Boolean(item.masked) === wantMasked);
  if (targetPool.length === 0) return cur || list[0];

  const curSafe = _ksMediaIsVariantSafe(cur);
  const curGroup = String(cur?.group || '').trim();

  // 2a. Exact same group + same safety
  const sameGroupSameSafe = targetPool.find(
    (item) => String(item.group || '').trim() === curGroup && _ksMediaIsVariantSafe(item) === curSafe,
  );
  if (sameGroupSameSafe) return sameGroupSameSafe;

  // 2b. If current is intimate (unsafe), stay within intimate family if available
  if (!curSafe) {
    const intimateSame = targetPool.find((item) => !_ksMediaIsVariantSafe(item));
    if (intimateSame) return intimateSame;
  }

  // 2c. Prefer canonical base/default variant in target mask state
  const baseTarget = targetPool.find(
    (item) => item.pairKey === 'base' || item.isDefault || item.id === 'default' || item.group === 'base' || item.group === 'masked_sfw',
  );
  if (baseTarget) return baseTarget;

  // 2d. Prefer same safety status, then first available in target mask state
  const sameSafeFallback = targetPool.find((item) => _ksMediaIsVariantSafe(item) === curSafe);
  return sameSafeFallback || targetPool[0];
}
  // 多世界共享经济与资产换算助手（纯 ESM 零依赖，无 DOM 写操作）
// 兼容 Node >=22 ESM 直接导入与 tools/build.mjs 构建期 export 剥离内联注入。

const KS_ECONOMY_BENCHMARK = Object.freeze({
  id: 'standard_credit',
  name: '标准信用点',
  symbol: '◈',
  allowDecimal: true,
  maxDecimals: 4,
  crossBeaconCredits: 1000,
  benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
});

const KS_ECONOMY_MAX_BALANCE = 999999999;

const _ksEconScale = 10000;
const _ksEconScaleBig = 10000n;

function _ksEconGcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1n;
}

function _ksEconScaledBigIntToCredit(unitsBig) {
  if (unitsBig <= 0n) return 0;
  const whole = unitsBig / _ksEconScaleBig;
  const frac = unitsBig % _ksEconScaleBig;
  return normalizeDecimalCredit(Number(whole) + Number(frac) / _ksEconScale, KS_ECONOMY_BENCHMARK.maxDecimals);
}

const _ksEconFallbackWorldRates = Object.freeze({
  'silver-palace': Object.freeze({
    primaryName: '盎司',
    primarySymbol: 'Oz',
    primaryCreditRate: 2,
    special: Object.freeze({
      antique_coin: Object.freeze({ name: '古董币', symbol: 'AC', creditRate: 4000 }),
      stocks: Object.freeze({ name: '证券', symbol: 'ST', creditRate: 2000 }),
      reactor_crystal: Object.freeze({ name: '反应晶', symbol: 'RC', creditRate: 1000 }),
    }),
  }),
  'eminence-in-shadow': Object.freeze({
    primaryName: '索尼',
    primarySymbol: 'Z',
    primaryCreditRate: 0.05,
    special: Object.freeze({
      mitsugoshi_note: Object.freeze({ name: '四越银票', symbol: 'MN', creditRate: 500 }),
      midgar_gold: Object.freeze({ name: '米德加尔金币', symbol: 'MG', creditRate: 5000 }),
      shadow_crest: Object.freeze({ name: '暗影密印', symbol: 'SC', creditRate: 2500 }),
    }),
  }),
  'arknights-endfield': Object.freeze({
    primaryName: '折金票',
    primarySymbol: 'T',
    primaryCreditRate: 1,
    special: Object.freeze({
      oroberyl: Object.freeze({ name: '嵌晶玉', symbol: 'OB', creditRate: 200 }),
      valley_bill: Object.freeze({ name: '谷地调度券', symbol: 'VB', creditRate: 50 }),
      wuling_bill: Object.freeze({ name: '武陵调度券', symbol: 'WB', creditRate: 50 }),
    }),
  }),
  'mushoku-tensei': Object.freeze({
    primaryName: '阿斯拉铜币',
    primarySymbol: 'Cu',
    primaryCreditRate: 5,
    special: Object.freeze({
      asura_large_copper: Object.freeze({ name: '阿斯拉大铜币', symbol: 'LC', creditRate: 50 }),
      asura_silver: Object.freeze({ name: '阿斯拉银币', symbol: 'Ag', creditRate: 500 }),
      asura_gold: Object.freeze({ name: '阿斯拉金币', symbol: 'Au', creditRate: 5000 }),
      millis_gold: Object.freeze({ name: '米里斯金币', symbol: 'MG', creditRate: 250 }),
      mana_crystal: Object.freeze({ name: '魔力结晶', symbol: 'MC', creditRate: 1000 }),
    }),
  }),
});

function _ksEconWorldSlug(worldId) {
  return String(worldId || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
}

function _ksEconForeignPrimaryId(worldId) {
  const slug = _ksEconWorldSlug(worldId);
  return slug ? `primary_${slug}` : '';
}

function _ksEconPositiveNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function _ksEconExtractWorlds(registry, worldCfg) {
  const worlds = [];
  const seen = new Set();
  const pushWorld = w => {
    if (!w || typeof w !== 'object') return;
    const id = String(w.id || '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    worlds.push(w);
  };
  if (worldCfg && typeof worldCfg === 'object') pushWorld(worldCfg);
  if (Array.isArray(registry?.worldList)) {
    for (const w of registry.worldList) pushWorld(w);
  }
  if (registry?.worlds && typeof registry.worlds === 'object') {
    for (const w of Object.values(registry.worlds)) pushWorld(w);
  }
  return worlds;
}

function _ksEconResolveActiveWorld(registry, activeWorldId, worldCfg) {
  const targetId = String(
    activeWorldId
    || worldCfg?.id
    || registry?.meta?.defaultWorldId
    || 'silver-palace',
  ).trim();
  if (worldCfg && typeof worldCfg === 'object' && (!worldCfg.id || worldCfg.id === targetId)) {
    return worldCfg;
  }
  if (registry?.worlds && registry.worlds[targetId]) {
    return registry.worlds[targetId];
  }
  if (Array.isArray(registry?.worldList)) {
    const found = registry.worldList.find(w => w?.id === targetId);
    if (found) return found;
  }
  return worldCfg || null;
}

function _ksEconCrossBeaconCredits(registry) {
  return _ksEconPositiveNumber(
    registry?.economyBenchmark?.crossBeaconCredits,
    KS_ECONOMY_BENCHMARK.crossBeaconCredits,
  );
}

function _ksEconPrimaryRateForWorld(world) {
  if (!world || typeof world !== 'object') return 1;
  const cur = world.currency;
  const direct = _ksEconPositiveNumber(cur?.primaryCreditRate ?? cur?.creditRate, 0);
  if (direct > 0) return direct;
  const fb = _ksEconFallbackWorldRates[String(world.id || '').trim()];
  if (fb && fb.primaryCreditRate > 0) return fb.primaryCreditRate;
  return 1;
}

function _ksEconSpecialRate(sc, worldId, registry) {
  const direct = _ksEconPositiveNumber(sc?.creditRate, 0);
  if (direct > 0) return direct;
  const id = String(sc?.id || '').trim();
  if (id === 'cross_beacon') return _ksEconCrossBeaconCredits(registry);
  const regEntry = registry?.currencies?.byId?.[id];
  const fromReg = _ksEconPositiveNumber(regEntry?.creditRate, 0);
  if (fromReg > 0) return fromReg;
  const fbWorld = _ksEconFallbackWorldRates[String(worldId || '').trim()];
  if (fbWorld?.special?.[id]?.creditRate > 0) return fbWorld.special[id].creditRate;
  for (const fb of Object.values(_ksEconFallbackWorldRates)) {
    if (fb?.special?.[id]?.creditRate > 0) return fb.special[id].creditRate;
  }
  return 1;
}

function normalizeDecimalCredit(value, maxDecimals = 4) {
  const raw = typeof value === 'string' ? value.trim() : value;
  if (raw === '' || raw === null || raw === undefined) return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const dec = Number.isFinite(Number(maxDecimals))
    ? Math.max(0, Math.min(6, Math.trunc(Number(maxDecimals))))
    : 4;
  if (dec === 0) return Math.round(num);
  const factor = 10 ** dec;
  const scaled = num * factor;
  if (Math.abs(scaled) >= 1e15) {
    const fixed = Number(num.toFixed(dec));
    return fixed <= 0 ? 0 : fixed;
  }
  const rounded = Math.round(scaled + 1e-9) / factor;
  return rounded <= 0 ? 0 : rounded;
}

function formatCreditDisplay(value, maxDecimals = 4) {
  const dec = Number.isFinite(Number(maxDecimals))
    ? Math.max(0, Math.min(6, Math.trunc(Number(maxDecimals))))
    : 4;
  const normalized = normalizeDecimalCredit(value, dec);
  if (normalized === 0) return '0';
  if (dec === 0) return String(Math.round(normalized));
  return normalized.toFixed(dec).replace(/\.?0+$/, '');
}

function formatCurrencyAmount(amount, currencyDef = null, opts = {}) {
  const allowDecimal = Boolean(
    currencyDef?.allowDecimal === true
    || currencyDef?.id === KS_ECONOMY_BENCHMARK.id
    || currencyDef?.isStandardCredit === true,
  );
  const maxDecimals = currencyDef?.maxDecimals ?? opts?.maxDecimals ?? KS_ECONOMY_BENCHMARK.maxDecimals;
  let formatted;
  if (allowDecimal) {
    const rawStr = formatCreditDisplay(amount, maxDecimals);
    if (opts?.useGrouping) {
      const parts = rawStr.split('.');
      const grouped = Number(parts[0] || 0).toLocaleString('en-US');
      formatted = parts[1] ? `${grouped}.${parts[1]}` : grouped;
    } else {
      formatted = rawStr;
    }
  } else {
    const num = Number(amount);
    const intVal = Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
    formatted = opts?.useGrouping ? intVal.toLocaleString('en-US') : String(intVal);
  }
  if (opts?.withName && currencyDef?.name) {
    return `${formatted} ${currencyDef.name}`;
  }
  if (opts?.withSymbol && currencyDef?.symbol) {
    return `${formatted} ${currencyDef.symbol}`;
  }
  return formatted;
}

function listAllCurrencies(registry = null, activeWorldId = '') {
  const resolvedActiveId = String(
    activeWorldId || registry?.meta?.defaultWorldId || 'silver-palace',
  ).trim();
  const worlds = _ksEconExtractWorlds(registry, null);
  const activeWorld = worlds.find(w => w.id === resolvedActiveId) || worlds[0] || null;
  const effectiveActiveId = activeWorld?.id || resolvedActiveId;
  const otherWorlds = worlds.filter(w => w.id !== effectiveActiveId);

  const result = [];
  const seen = new Set();
  const pushCurrency = item => {
    if (!item || !item.id || seen.has(item.id)) return;
    seen.add(item.id);
    result.push(item);
  };

  // 1. Standard Credit benchmark (decimal)
  pushCurrency({
    id: KS_ECONOMY_BENCHMARK.id,
    name: String(registry?.economyBenchmark?.name || KS_ECONOMY_BENCHMARK.name),
    symbol: String(registry?.economyBenchmark?.symbol || KS_ECONOMY_BENCHMARK.symbol),
    worldId: 'global',
    worldName: '通用标尺',
    creditRate: 1,
    allowDecimal: true,
    maxDecimals: KS_ECONOMY_BENCHMARK.maxDecimals,
    isPrimary: false,
    isStandardCredit: true,
    isCrossBeacon: false,
    isActiveWorld: true,
  });

  // 2. Active world primary + special currencies
  const pushWorldCurrencies = (world, isActive) => {
    if (!world || typeof world !== 'object') return;
    const wId = String(world.id || '').trim();
    const wName = String(world.name || world.shortName || wId || '当前世界').trim();
    const cur = world.currency || {};
    const primaryName = String(cur.primaryName || cur.primary || _ksEconFallbackWorldRates[wId]?.primaryName || '货币').trim();
    const primarySymbol = String(cur.primarySymbol || _ksEconFallbackWorldRates[wId]?.primarySymbol || '').trim();
    const primaryRate = _ksEconPrimaryRateForWorld(world);
    const primaryId = isActive ? 'primary' : _ksEconForeignPrimaryId(wId);
    if (primaryId) {
      pushCurrency({
        id: primaryId,
        name: primaryName,
        symbol: primarySymbol,
        worldId: wId,
        worldName: wName,
        creditRate: primaryRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: Boolean(isActive),
      });
    }
    const specials = Array.isArray(cur.specialCurrencies) ? cur.specialCurrencies : [];
    for (const sc of specials) {
      const scId = String(sc?.id || '').trim();
      if (!scId || scId === 'cross_beacon' || scId === KS_ECONOMY_BENCHMARK.id) continue;
      pushCurrency({
        id: scId,
        name: String(sc?.name || scId).trim(),
        symbol: String(sc?.symbol || '').trim(),
        worldId: sc?.worldId || wId,
        worldName: wName,
        creditRate: _ksEconSpecialRate(sc, wId, registry),
        allowDecimal: Boolean(sc?.allowDecimal === true),
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: Boolean(isActive),
      });
    }
  };

  if (activeWorld) {
    pushWorldCurrencies(activeWorld, true);
  } else {
    const fb = _ksEconFallbackWorldRates[effectiveActiveId];
    if (fb) {
      pushCurrency({
        id: 'primary',
        name: fb.primaryName,
        symbol: fb.primarySymbol,
        worldId: effectiveActiveId,
        worldName: effectiveActiveId,
        creditRate: fb.primaryCreditRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: true,
      });
      for (const [scId, sc] of Object.entries(fb.special || {})) {
        pushCurrency({
          id: scId,
          name: sc.name,
          symbol: sc.symbol || '',
          worldId: effectiveActiveId,
          worldName: effectiveActiveId,
          creditRate: sc.creditRate,
          allowDecimal: false,
          isPrimary: false,
          isStandardCredit: false,
          isCrossBeacon: false,
          isActiveWorld: true,
        });
      }
    }
  }

  // 3. Other worlds primary + special currencies
  for (const w of otherWorlds) {
    pushWorldCurrencies(w, false);
  }

  // Also include any extra registry.currencies.byId entries not yet listed
  const byId = registry?.currencies?.byId;
  if (byId && typeof byId === 'object') {
    for (const [id, sc] of Object.entries(byId)) {
      if (!id || id === 'cross_beacon' || id === KS_ECONOMY_BENCHMARK.id || seen.has(id)) continue;
      const wId = String(sc?.worldId || 'global').trim();
      const wObj = registry?.worlds?.[wId];
      pushCurrency({
        id,
        name: String(sc?.name || id).trim(),
        symbol: String(sc?.symbol || '').trim(),
        worldId: wId,
        worldName: String(wObj?.name || wId).trim(),
        creditRate: _ksEconSpecialRate(sc, wId, registry),
        allowDecimal: Boolean(sc?.allowDecimal === true),
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === effectiveActiveId,
      });
    }
  }

  // 4. Cross-world beacon
  const beaconReg = registry?.currencies?.byId?.cross_beacon;
  pushCurrency({
    id: 'cross_beacon',
    name: String(beaconReg?.name || registry?.meta?.defaultGachaTokenName || '跨界信标').trim(),
    symbol: String(beaconReg?.symbol || '✦').trim(),
    worldId: 'cross-world',
    worldName: '跨界通用',
    creditRate: _ksEconCrossBeaconCredits(registry),
    allowDecimal: false,
    isPrimary: false,
    isStandardCredit: false,
    isCrossBeacon: true,
    isActiveWorld: true,
  });

  return result;
}

function _ksEconResolveCurrencyDef(currencyId, worldCfg = null, registry = null) {
  const raw = String(currencyId ?? '').trim();
  const activeWorld = _ksEconResolveActiveWorld(registry, worldCfg?.id, worldCfg);
  const activeWorldId = String(activeWorld?.id || worldCfg?.id || registry?.meta?.defaultWorldId || 'silver-palace').trim();

  // Build effective registry view including standalone worldCfg if not in registry
  let effectiveReg = registry;
  if (worldCfg && typeof worldCfg === 'object') {
    const hasInReg = Boolean(
      registry?.worlds?.[worldCfg.id]
      || (Array.isArray(registry?.worldList) && registry.worldList.some(w => w?.id === worldCfg.id)),
    );
    if (!hasInReg) {
      const existingList = Array.isArray(registry?.worldList) ? registry.worldList : [];
      effectiveReg = {
        ...(registry && typeof registry === 'object' ? registry : {}),
        worlds: {
          ...(registry?.worlds && typeof registry.worlds === 'object' ? registry.worlds : {}),
          ...(worldCfg.id ? { [worldCfg.id]: worldCfg } : {}),
        },
        worldList: [worldCfg, ...existingList],
      };
    }
  }

  const all = listAllCurrencies(effectiveReg, activeWorldId);

  if (!raw || raw === 'primary' || raw === '金钱') {
    return all.find(c => c.id === 'primary') || null;
  }
  if (raw === KS_ECONOMY_BENCHMARK.id || raw === KS_ECONOMY_BENCHMARK.name || raw === KS_ECONOMY_BENCHMARK.symbol) {
    return all.find(c => c.isStandardCredit) || null;
  }
  if (raw === 'cross_beacon' || raw === '跨界信标') {
    return all.find(c => c.isCrossBeacon) || null;
  }

  // Exact ID match
  const exact = all.find(c => c.id === raw);
  if (exact) return exact;

  // Support `primary:<worldId>` or `primary_<activeWorldSlug>` aliasing active world primary
  const primaryColon = raw.match(/^primary[:_](.+)$/);
  if (primaryColon) {
    const suffix = primaryColon[1].trim();
    if (suffix === activeWorldId || suffix === _ksEconWorldSlug(activeWorldId)) {
      return all.find(c => c.id === 'primary') || null;
    }
    const foreignMatch = all.find(c => c.isPrimary && (c.worldId === suffix || _ksEconWorldSlug(c.worldId) === suffix));
    if (foreignMatch) return foreignMatch;
  }

  // Fallback by currency Chinese display name
  const byName = all.find(c => c.name === raw);
  if (byName) return byName;

  // Fallback from static official world table if caller passed bare id without registry
  for (const [wId, fb] of Object.entries(_ksEconFallbackWorldRates)) {
    if (raw === fb.primaryName) {
      return {
        id: wId === activeWorldId ? 'primary' : _ksEconForeignPrimaryId(wId),
        name: fb.primaryName,
        symbol: fb.primarySymbol,
        worldId: wId,
        worldName: wId,
        creditRate: fb.primaryCreditRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === activeWorldId,
      };
    }
    if (fb.special?.[raw]) {
      const sc = fb.special[raw];
      return {
        id: raw,
        name: sc.name,
        symbol: sc.symbol || '',
        worldId: wId,
        worldName: wId,
        creditRate: sc.creditRate,
        allowDecimal: false,
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === activeWorldId,
      };
    }
  }

  return null;
}

function getCurrencyRate(currencyId, worldCfg = null, registry = null) {
  const def = _ksEconResolveCurrencyDef(currencyId, worldCfg, registry);
  return def ? _ksEconPositiveNumber(def.creditRate, 0) : 0;
}

function convertToCredits(amount, currencyId = 'primary', worldCfg = null, registry = null) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const rate = getCurrencyRate(currencyId, worldCfg, registry);
  if (rate <= 0) return 0;
  return normalizeDecimalCredit(num * rate, KS_ECONOMY_BENCHMARK.maxDecimals);
}

function computePortfolioCredits(statData = {}, worldCfg = null, registry = null) {
  const holding = statData?.持有 && typeof statData.持有 === 'object' ? statData.持有 : {};
  const activeWorldId = String(
    worldCfg?.id || statData?.世界?.作品ID || registry?.meta?.defaultWorldId || 'silver-palace',
  ).trim();
  const activeWorld = _ksEconResolveActiveWorld(registry, activeWorldId, worldCfg);

  const primaryDef = _ksEconResolveCurrencyDef('primary', activeWorld, registry);
  const primaryRate = primaryDef?.creditRate || 1;
  const primaryAmount = Number.isFinite(Number(holding.金钱)) && Number(holding.金钱) > 0
    ? Math.round(Number(holding.金钱))
    : 0;
  const primaryCredits = normalizeDecimalCredit(primaryAmount * primaryRate);

  const legacyStandardCredits = normalizeDecimalCredit(holding.标准信用点);
  const standardCredits = legacyStandardCredits;

  const items = [];
  items.push({
    kind: 'primary',
    id: 'primary',
    name: primaryDef?.name || '主货币',
    symbol: primaryDef?.symbol || '',
    amount: primaryAmount,
    creditRate: primaryRate,
    credits: primaryCredits,
    allowDecimal: false,
  });

  if (legacyStandardCredits > 0) {
    items.push({
      kind: 'standard_credit',
      id: KS_ECONOMY_BENCHMARK.id,
      name: KS_ECONOMY_BENCHMARK.name,
      symbol: KS_ECONOMY_BENCHMARK.symbol,
      amount: legacyStandardCredits,
      creditRate: 1,
      credits: legacyStandardCredits,
      allowDecimal: true,
    });
  }

  let specialWithoutBeaconCredits = 0;
  let crossBeaconAmount = 0;
  let crossBeaconCredits = 0;
  const multiMap = holding.多币种 && typeof holding.多币种 === 'object' ? holding.多币种 : {};
  for (const [curId, rawVal] of Object.entries(multiMap)) {
    if (!curId || curId === KS_ECONOMY_BENCHMARK.id) continue;
    const amt = Number.isFinite(Number(rawVal)) && Number(rawVal) > 0 ? Math.round(Number(rawVal)) : 0;
    if (amt <= 0) continue;
    const def = _ksEconResolveCurrencyDef(curId, activeWorld, registry);
    const rate = def?.creditRate || 0;
    const credits = rate > 0 ? normalizeDecimalCredit(amt * rate) : 0;
    if (curId === 'cross_beacon') {
      crossBeaconAmount = amt;
      crossBeaconCredits = credits;
    } else {
      specialWithoutBeaconCredits = normalizeDecimalCredit(specialWithoutBeaconCredits + credits);
    }
    items.push({
      kind: curId === 'cross_beacon' ? 'cross_beacon' : 'special',
      id: curId,
      name: def?.name || curId,
      symbol: def?.symbol || '',
      amount: amt,
      creditRate: rate,
      credits,
      allowDecimal: false,
    });
  }

  let assetsCount = 0;
  let assetsLocalValue = 0;
  let assetsCredits = 0;
  const assetsMap = holding.资产 && typeof holding.资产 === 'object' ? holding.资产 : {};
  for (const [assetKey, asset] of Object.entries(assetsMap)) {
    if (!asset || typeof asset !== 'object') continue;
    assetsCount += 1;
    const val = Number.isFinite(Number(asset.估值)) && Number(asset.估值) > 0 ? Math.round(Number(asset.估值)) : 0;
    const valCurId = String(asset.估值币种 || 'primary').trim() || 'primary';
    const valRate = getCurrencyRate(valCurId, activeWorld, registry) || primaryRate;
    const credits = normalizeDecimalCredit(val * valRate);
    assetsLocalValue += val;
    assetsCredits = normalizeDecimalCredit(assetsCredits + credits);
    items.push({
      kind: 'asset',
      id: assetKey,
      name: String(asset.显示名 || assetKey),
      symbol: primaryDef?.symbol || '',
      amount: val,
      creditRate: valRate,
      credits,
      allowDecimal: false,
    });
  }

  // 方案 B 纯标尺口径：cross_beacon 属于抽卡券，严格不计入现金与总身家。
  const specialCredits = specialWithoutBeaconCredits;
  const cashCredits = normalizeDecimalCredit(
    primaryCredits + specialWithoutBeaconCredits + legacyStandardCredits,
  );
  const liquidCredits = cashCredits;
  const liquidWithoutBeaconCredits = cashCredits;
  const totalCredits = normalizeDecimalCredit(cashCredits + assetsCredits);

  return {
    totalCredits,
    cashCredits,
    liquidCredits,
    liquidWithoutBeaconCredits,
    primaryAmount,
    primaryCredits,
    legacyStandardCredits,
    standardCredits,
    specialCredits,
    specialWithoutBeaconCredits,
    crossBeaconAmount,
    crossBeaconCredits,
    assetsCount,
    assetsLocalValue,
    assetsCredits,
    items,
  };
}

function _ksEconRateToScaledBigInt(rate) {
  const scaled = Math.round(Number(rate) * _ksEconScale);
  return scaled > 0 ? BigInt(scaled) : 0n;
}

function _ksEconBuildRateText(fromCur, toCur, isMultiHop) {
  const fRate = fromCur.creditRate;
  const tRate = toCur.creditRate;
  if (isMultiHop) {
    if (fRate >= tRate) {
      return `1 ${fromCur.name} = ${formatCreditDisplay(fRate)} ◈ = ${formatCreditDisplay(fRate / tRate, 4)} ${toCur.name}`;
    }
    return `${formatCreditDisplay(tRate / fRate, 4)} ${fromCur.name} = ${formatCreditDisplay(tRate)} ◈ = 1 ${toCur.name}`;
  }
  if (fRate >= tRate) {
    return `1 ${fromCur.name} = ${formatCreditDisplay(fRate / tRate, 4)} ${toCur.name}`;
  }
  return `${formatCreditDisplay(tRate / fRate, 4)} ${fromCur.name} = 1 ${toCur.name}`;
}

function previewCurrencyExchange({
  fromCurrencyId,
  toCurrencyId,
  inputAmount,
  worldCfg = null,
  registry = null,
  availableBalance,
  targetBalance,
  maxBalance = KS_ECONOMY_MAX_BALANCE,
} = {}) {
  const fromCurrency = _ksEconResolveCurrencyDef(fromCurrencyId, worldCfg, registry);
  const toCurrency = _ksEconResolveCurrencyDef(toCurrencyId, worldCfg, registry);
  const fromCreditRate = fromCurrency ? _ksEconPositiveNumber(fromCurrency.creditRate, 0) : 0;
  const toCreditRate = toCurrency ? _ksEconPositiveNumber(toCurrency.creditRate, 0) : 0;

  const fail = error => ({
    ok: false,
    error,
    fromCurrency,
    toCurrency,
    fromCreditRate,
    toCreditRate,
    requestedInput: 0,
    actualDebit: 0,
    remainderInput: 0,
    outputAmount: 0,
    changeCredits: 0,
    creditValue: 0,
    valueCredits: 0,
    rateText: fromCurrency && toCurrency
      ? _ksEconBuildRateText(
        fromCurrency,
        toCurrency,
        Boolean(!fromCurrency.isStandardCredit && !toCurrency.isStandardCredit && fromCurrency.worldId !== toCurrency.worldId),
      )
      : '',
    isCrossWorld: Boolean(
      fromCurrency && toCurrency
      && !fromCurrency.isStandardCredit && !toCurrency.isStandardCredit
      && fromCurrency.worldId !== toCurrency.worldId,
    ),
    isMultiHop: Boolean(
      fromCurrency && toCurrency
      && !fromCurrency.isStandardCredit && !toCurrency.isStandardCredit
      && fromCurrency.worldId !== toCurrency.worldId,
    ),
    ledgerLine: '',
  });

  if (!fromCurrency) return fail('未识别的源币种');
  if (!toCurrency) return fail('未识别的目标币种');
  if (fromCurrency.id === toCurrency.id) return fail('源币种与目标币种不能相同');

  const fromRateU = _ksEconRateToScaledBigInt(fromCurrency.creditRate);
  const toRateU = _ksEconRateToScaledBigInt(toCurrency.creditRate);
  if (fromRateU <= 0n || toRateU <= 0n) return fail('币种汇率配置无效');

  const rawMax = Number(maxBalance);
  const effectiveMaxBalance = Number.isFinite(rawMax) && rawMax > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawMax))
    : KS_ECONOMY_MAX_BALANCE;
  const effectiveMaxBig = BigInt(effectiveMaxBalance);

  const rawNum = Number(typeof inputAmount === 'string' ? inputAmount.trim() : inputAmount);
  if (!Number.isFinite(rawNum) || rawNum <= 0) {
    return fail('请输入大于 0 的兑换数量');
  }
  if (rawNum > KS_ECONOMY_MAX_BALANCE) {
    return fail(`单次兑换数量不能超过 ${KS_ECONOMY_MAX_BALANCE.toLocaleString('en-US')}`);
  }

  const requestedInput = fromCurrency.allowDecimal
    ? normalizeDecimalCredit(rawNum, KS_ECONOMY_BENCHMARK.maxDecimals)
    : Math.floor(rawNum);

  if (requestedInput <= 0 || !Number.isFinite(requestedInput)) {
    return fail(fromCurrency.allowDecimal ? '请输入大于 0 的有效信用点数额' : '整数币种至少需要输入 1 单位');
  }

  if (availableBalance !== undefined && availableBalance !== null) {
    const availNum = Number(availableBalance);
    const avail = Number.isFinite(availNum) && availNum > 0
      ? (fromCurrency.allowDecimal
        ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, availNum), KS_ECONOMY_BENCHMARK.maxDecimals)
        : Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(availNum)))
      : 0;
    if (requestedInput > avail) {
      return fail(`可用 ${fromCurrency.name} 余额不足（当前 ${formatCurrencyAmount(avail, fromCurrency)}）`);
    }
  }

  const hasTargetBalance = targetBalance !== undefined && targetBalance !== null;
  const rawTargetNum = hasTargetBalance ? Number(targetBalance) : 0;
  const safeTargetInt = Number.isFinite(rawTargetNum) && rawTargetNum > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawTargetNum))
    : 0;
  const safeTargetDec = Number.isFinite(rawTargetNum) && rawTargetNum > 0
    ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawTargetNum), KS_ECONOMY_BENCHMARK.maxDecimals)
    : 0;

  const isCrossWorld = Boolean(
    !fromCurrency.isStandardCredit
    && !toCurrency.isStandardCredit
    && fromCurrency.worldId !== toCurrency.worldId,
  );
  const isMultiHop = isCrossWorld;
  const rateText = _ksEconBuildRateText(fromCurrency, toCurrency, isMultiHop);

  let actualDebit = 0;
  let remainderInput = 0;
  let outputAmount = 0;
  const changeCredits = 0;
  let creditValue = 0;

  if (toCurrency.allowDecimal) {
    // Any currency -> Standard Credit (decimal)
    actualDebit = requestedInput;
    remainderInput = 0;
    const totalCreditsU = fromCurrency.allowDecimal
      ? (BigInt(Math.round(actualDebit * _ksEconScale)) * fromRateU) / _ksEconScaleBig
      : BigInt(actualDebit) * fromRateU;
    const outScaled = (totalCreditsU * _ksEconScaleBig + (toRateU / 2n)) / toRateU;
    const maxOutScaled = effectiveMaxBig * _ksEconScaleBig;
    if (outScaled > maxOutScaled) {
      return fail(`兑换金额超过上限 ${effectiveMaxBalance.toLocaleString('en-US')} ${toCurrency.name}，请减少兑换数量`);
    }
    outputAmount = _ksEconScaledBigIntToCredit(outScaled);
    if (hasTargetBalance && normalizeDecimalCredit(safeTargetDec + outputAmount, KS_ECONOMY_BENCHMARK.maxDecimals) > effectiveMaxBalance) {
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}，请减少兑换数量`);
    }
    creditValue = _ksEconScaledBigIntToCredit(totalCreditsU);
  } else if (fromCurrency.allowDecimal) {
    // Standard Credit (decimal) -> Integer currency
    const inputScaled = BigInt(Math.round(requestedInput * _ksEconScale));
    const totalCreditsU = (inputScaled * fromRateU) / _ksEconScaleBig;
    const maxUnitsBig = totalCreditsU / toRateU;
    if (maxUnitsBig < 1n) {
      const minNeeded = normalizeDecimalCredit(Number(toRateU) / Number(fromRateU), KS_ECONOMY_BENCHMARK.maxDecimals);
      return fail(`数额不足以兑换 1 ${toCurrency.name}（至少需要 ${formatCreditDisplay(minNeeded)} ${fromCurrency.name}）`);
    }
    if (maxUnitsBig > effectiveMaxBig || (hasTargetBalance && BigInt(safeTargetInt) + maxUnitsBig > effectiveMaxBig)) {
      const room = Math.max(0, effectiveMaxBalance - (hasTargetBalance ? safeTargetInt : 0));
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}（当前最多还可兑入 ${room.toLocaleString('en-US')} ${toCurrency.name}）`);
    }
    outputAmount = Number(maxUnitsBig);
    const costU = maxUnitsBig * toRateU;
    const debitScaled = (costU * _ksEconScaleBig + fromRateU - 1n) / fromRateU;
    actualDebit = _ksEconScaledBigIntToCredit(debitScaled);
    remainderInput = normalizeDecimalCredit(requestedInput - actualDebit, KS_ECONOMY_BENCHMARK.maxDecimals);
    creditValue = _ksEconScaledBigIntToCredit(costU);
  } else {
    // Plan B pure-ruler Integer -> Integer exact divisible lot exchange (GCD, zero changeCredits resurrection!)
    const reqBig = BigInt(requestedInput);
    const g = _ksEconGcdBigInt(fromRateU, toRateU);
    const stepFromBig = toRateU / g;
    const stepToBig = fromRateU / g;
    const lotsBig = reqBig / stepFromBig;
    if (lotsBig < 1n) {
      return fail(
        `数量不足 1 笔整额兑换（至少需要 ${stepFromBig.toString()} ${fromCurrency.name}，可兑 ${stepToBig.toString()} ${toCurrency.name}）`,
      );
    }
    const outputAmountBig = lotsBig * stepToBig;
    if (outputAmountBig > effectiveMaxBig || (hasTargetBalance && BigInt(safeTargetInt) + outputAmountBig > effectiveMaxBig)) {
      const room = Math.max(0, effectiveMaxBalance - (hasTargetBalance ? safeTargetInt : 0));
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}（当前最多还可兑入 ${room.toLocaleString('en-US')} ${toCurrency.name}）`);
    }
    const actualDebitBig = lotsBig * stepFromBig;
    const costU = outputAmountBig * toRateU;
    actualDebit = Number(actualDebitBig);
    remainderInput = Number(reqBig - actualDebitBig);
    outputAmount = Number(outputAmountBig);
    creditValue = _ksEconScaledBigIntToCredit(costU);
  }

  const remainderSuffix = remainderInput > 0
    ? `（留存 ${formatCurrencyAmount(remainderInput, fromCurrency)} ${fromCurrency.name}）`
    : '';
  const ledgerLine = `[换汇] ${formatCurrencyAmount(actualDebit, fromCurrency)} ${fromCurrency.name} -> ${formatCurrencyAmount(outputAmount, toCurrency)} ${toCurrency.name}${remainderSuffix}`;

  return {
    ok: true,
    error: '',
    fromCurrency,
    toCurrency,
    fromCreditRate,
    toCreditRate,
    requestedInput,
    actualDebit,
    remainderInput,
    outputAmount,
    changeCredits,
    creditValue,
    valueCredits: creditValue,
    rateText,
    isCrossWorld,
    isMultiHop,
    ledgerLine,
  };
}

const computeExchangeQuote = previewCurrencyExchange;

function computeLegacyCreditCashout(legacyCredits, primaryRate, opts = {}) {
  const rawCredits = Number(typeof legacyCredits === 'string' ? legacyCredits.trim() : legacyCredits);
  const rate = _ksEconPositiveNumber(primaryRate, 0);
  const fail = error => ({
    ok: false,
    error,
    inputCredits: Number.isFinite(rawCredits) && rawCredits > 0 ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawCredits), KS_ECONOMY_BENCHMARK.maxDecimals) : 0,
    debitCredits: 0,
    outputPrimary: 0,
    remainderCredits: Number.isFinite(rawCredits) && rawCredits > 0 ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawCredits), KS_ECONOMY_BENCHMARK.maxDecimals) : 0,
    roundedUpBonusCredits: 0,
    creditValue: 0,
  });

  if (!Number.isFinite(rawCredits) || rawCredits <= 0) {
    return fail('当前没有可折现的旧版留存信用点');
  }
  if (rawCredits > KS_ECONOMY_MAX_BALANCE) {
    return fail(`旧版留存信用点超出上限 ${KS_ECONOMY_MAX_BALANCE.toLocaleString('en-US')}`);
  }
  const inputCredits = normalizeDecimalCredit(rawCredits, KS_ECONOMY_BENCHMARK.maxDecimals);
  if (inputCredits <= 0) {
    return fail('当前没有可折现的旧版留存信用点');
  }
  if (rate <= 0) {
    return fail('主货币汇率配置无效');
  }

  const rawMax = Number(opts?.maxBalance);
  const effectiveMaxBalance = Number.isFinite(rawMax) && rawMax > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawMax))
    : KS_ECONOMY_MAX_BALANCE;
  const effectiveMaxBig = BigInt(effectiveMaxBalance);
  const hasTarget = opts?.targetBalance !== undefined && opts?.targetBalance !== null;
  const targetInt = hasTarget && Number.isFinite(Number(opts.targetBalance)) && Number(opts.targetBalance) > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(Number(opts.targetBalance)))
    : 0;

  const creditsU = BigInt(Math.round(inputCredits * _ksEconScale));
  const rateU = _ksEconRateToScaledBigInt(rate);
  if (rateU <= 0n) return fail('主货币汇率配置无效');

  const outputPrimaryBig = (creditsU + rateU - 1n) / rateU;
  if (outputPrimaryBig > effectiveMaxBig || (hasTarget && BigInt(targetInt) + outputPrimaryBig > effectiveMaxBig)) {
    return fail(`折现后将超过主货币上限 ${effectiveMaxBalance.toLocaleString('en-US')}`);
  }

  const exactOutCreditsU = outputPrimaryBig * rateU;
  const bonusU = exactOutCreditsU > creditsU ? exactOutCreditsU - creditsU : 0n;
  const outputPrimary = Number(outputPrimaryBig);
  const roundedUpBonusCredits = _ksEconScaledBigIntToCredit(bonusU);

  return {
    ok: true,
    error: '',
    inputCredits,
    debitCredits: inputCredits,
    outputPrimary,
    remainderCredits: 0,
    roundedUpBonusCredits,
    creditValue: inputCredits,
  };
}

// ============================================================================
// Pure Civil Calendar Math (supports Year 0..9999 without JS Date 1900 quirk)
// ============================================================================
function _ksEconIsValidYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const maxDays = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDays;
}

function _ksEconYmdToDays(year, month, day) {
  let y = Math.trunc(year);
  const m = Math.trunc(month);
  const d = Math.trunc(day);
  if (m <= 2) y -= 1;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function _ksEconDaysToYmd(days) {
  const z = Math.trunc(days) + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  if (m <= 2) y += 1;
  return { year: y, month: m, day: d };
}

function _ksEconPad(n, width = 2) {
  return String(Math.max(0, Math.trunc(n))).padStart(width, '0');
}

function _ksEconFormatAdvancedTime(parsed, addedDays) {
  const nextDays = parsed.days + addedDays;
  const suffix = parsed.timeSuffix ? ` ${parsed.timeSuffix}` : '';
  if (parsed.format === 'day') {
    const prefix = parsed.dayPrefix || '';
    const unit = parsed.dayUnit || '天';
    return `${prefix}第${nextDays}${unit}${suffix}`;
  }
  const { year, month, day } = _ksEconDaysToYmd(nextDays);
  if (parsed.format === 'iso') {
    const yearStr = _ksEconPad(year, parsed.yearWidth || 4);
    const head = parsed.era ? `${parsed.era}${parsed.eraSep || ''}` : '';
    return `${head}${yearStr}-${_ksEconPad(month, 2)}-${_ksEconPad(day, 2)}${suffix}`;
  }
  if (parsed.format === 'cn') {
    return `${year}年${month}月${day}日${suffix}`;
  }
  const eraHead = `${parsed.era || ''}${parsed.eraYearPrefix || ''}`;
  return `${eraHead}${year}年${month}月${day}日${suffix}`;
}

const _ksEconSeasonMonthMap = Object.freeze({
  春: 3,
  夏: 6,
  秋: 9,
  冬: 12,
});

function _ksEconAreCalendarsComparable(prev, curr) {
  if (!prev || !curr) return false;
  if (prev.calendar === curr.calendar) return true;
  const prevIsEra = typeof prev.calendar === 'string' && prev.calendar.startsWith('era:');
  const currIsEra = typeof curr.calendar === 'string' && curr.calendar.startsWith('era:');
  const prevIsYmd = prev.calendar === 'ymd';
  const currIsYmd = curr.calendar === 'ymd';
  if ((prevIsEra && currIsYmd) || (prevIsYmd && currIsEra)) {
    if (Number.isInteger(prev.year) && Number.isInteger(curr.year)) {
      return Math.abs(prev.year - curr.year) <= 5;
    }
  }
  return false;
}

function parseGameTimeDays(timeStr) {
  const raw = String(timeStr ?? '').trim();
  if (!raw) return null;

  // 1. Standard ISO: YYYY-MM-DD[ HH:mm[:ss]]
  const isoMatch = raw.match(/^(\d{1,5})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (_ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: 'ymd',
        era: '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        yearWidth: isoMatch[1].length,
        timeSuffix: isoMatch[4] || '',
        format: 'iso',
        raw,
      };
    }
  }

  // 2. Era + ISO: e.g. 甲龙历 420-03-15 or 星历152-04-01
  const eraIsoMatch = raw.match(/^([\u4e00-\u9fa5A-Za-z·]+?)(\s*)(\d{1,5})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (eraIsoMatch) {
    const era = eraIsoMatch[1].trim();
    const year = Number(eraIsoMatch[3]);
    const month = Number(eraIsoMatch[4]);
    const day = Number(eraIsoMatch[5]);
    if (era && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: `era:${era}`,
        era,
        eraSep: eraIsoMatch[2] || '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        yearWidth: eraIsoMatch[3].length,
        timeSuffix: eraIsoMatch[6] || '',
        format: 'iso',
        raw,
      };
    }
  }

  // 3. Bare Chinese date: YYYY年M月D日[ HH:mm]
  const cnMatch = raw.match(/^(\d{1,5})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (cnMatch) {
    const year = Number(cnMatch[1]);
    const month = Number(cnMatch[2]);
    const day = Number(cnMatch[3]);
    if (_ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: 'ymd',
        era: '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: cnMatch[4] || '',
        format: 'cn',
        raw,
      };
    }
  }

  // 4. World Era Chinese date: 菲莉亚娜3年9月14日 / 甲龙历420年3月15日 / 星历第2年4月1日
  const eraCnMatch = raw.match(/^([\u4e00-\u9fa5A-Za-z·]+?)\s*(第|K)?(\d{1,5})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (eraCnMatch) {
    const era = eraCnMatch[1].trim();
    const eraYearPrefix = eraCnMatch[2] || '';
    const year = Number(eraCnMatch[3]);
    const month = Number(eraCnMatch[4]);
    const day = Number(eraCnMatch[5]);
    if (era && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: `era:${era}`,
        era,
        eraYearPrefix,
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: eraCnMatch[6] || '',
        format: 'era',
        raw,
      };
    }
  }

  // 4b. Narrative seasonal date: e.g. 菲莉亚娜3年 · 秋 09:00 / 甲龙历422年-春季 09:00 / 入学第1年-春季 08:30
  const seasonMatch = raw.match(
    /^([\u4e00-\u9fa5A-Za-z·]{0,24}?)\s*(第|K)?(\d{1,5})\s*年[^\r\n]{0,48}?(春|夏|秋|冬)(?:[^\r\n]{0,48}?(\d{1,2}:\d{2}(?::\d{2})?))?/,
  );
  if (seasonMatch) {
    const era = seasonMatch[1].trim();
    const eraYearPrefix = seasonMatch[2] || '';
    const year = Number(seasonMatch[3]);
    const seasonChar = seasonMatch[4];
    const month = _ksEconSeasonMonthMap[seasonChar] || 0;
    const day = 15;
    if (month >= 1 && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: era ? `era:${era}` : 'ymd',
        era,
        eraYearPrefix,
        isSeasonal: true,
        season: seasonChar,
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: seasonMatch[5] || '',
        format: era ? 'era' : 'cn',
        raw,
      };
    }
  }

  // 5. Day counter: 第N天 / 第N日 (with optional leading label)
  const dayMatch = raw.match(/^(.*?)第\s*(\d{1,7})\s*(天|日)(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (dayMatch) {
    const dayNum = Number(dayMatch[2]);
    if (Number.isFinite(dayNum) && dayNum >= 0) {
      return {
        ok: true,
        calendar: 'day',
        era: '',
        dayPrefix: dayMatch[1] || '',
        dayUnit: dayMatch[3] || '天',
        days: Math.trunc(dayNum),
        timeSuffix: dayMatch[4] || '',
        format: 'day',
        raw,
      };
    }
  }

  return null;
}

function computeDueAssetIncome(asset, currentGameTimeStr) {
  const safeAsset = asset && typeof asset === 'object' ? asset : {};
  const status = String(safeAsset.状态 || '').trim();
  const incomeCurrency = String(safeAsset.收益币种 || 'primary').trim() || 'primary';
  const periodIncome = Number.isFinite(Number(safeAsset.周期收益)) && Number(safeAsset.周期收益) > 0
    ? Math.round(Number(safeAsset.周期收益))
    : 0;
  const periodDays = Number.isFinite(Number(safeAsset.收益周期天数)) && Number(safeAsset.收益周期天数) >= 1
    ? Math.round(Number(safeAsset.收益周期天数))
    : 0;
  const lastSettledRaw = String(safeAsset.上次结算时间 || '').trim();
  const currRaw = String(currentGameTimeStr ?? '').trim();

  const emptyResult = (reason, extra = {}) => ({
    ok: false,
    reason,
    duePeriods: 0,
    totalIncome: 0,
    daysElapsed: 0,
    remainderDays: 0,
    needsTimeAnchor: false,
    anchorTime: '',
    incomeCurrency,
    periodIncome,
    periodDays,
    lastSettledTime: lastSettledRaw,
    nextSettledTime: lastSettledRaw,
    ...extra,
  });

  if (status !== '正常营业' && status !== '正常') {
    return emptyResult('status_not_operating');
  }
  if (periodIncome <= 0 || periodDays <= 0) {
    return emptyResult('no_periodic_income');
  }

  const parsedCurr = parseGameTimeDays(currRaw);
  if (!parsedCurr) {
    return emptyResult(!lastSettledRaw ? 'missing_last_settled_time' : 'unparseable_time');
  }

  if (!lastSettledRaw) {
    return emptyResult('missing_last_settled_time', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  const parsedLast = parseGameTimeDays(lastSettledRaw);
  if (!parsedLast) {
    return emptyResult('unparseable_last_settled_time', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  if (!_ksEconAreCalendarsComparable(parsedLast, parsedCurr)) {
    return emptyResult('calendar_mismatch', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  const daysElapsed = parsedCurr.days - parsedLast.days;
  if (daysElapsed < periodDays) {
    return {
      ok: true,
      reason: daysElapsed < 0 ? 'time_reversed' : 'not_due_yet',
      duePeriods: 0,
      totalIncome: 0,
      daysElapsed: Math.max(0, daysElapsed),
      remainderDays: Math.max(0, daysElapsed),
      needsTimeAnchor: false,
      anchorTime: '',
      incomeCurrency,
      periodIncome,
      periodDays,
      lastSettledTime: lastSettledRaw,
      nextSettledTime: lastSettledRaw,
    };
  }

  const duePeriods = Math.floor(daysElapsed / periodDays);
  const advancedDays = duePeriods * periodDays;
  const remainderDays = daysElapsed - advancedDays;
  const totalIncome = duePeriods * periodIncome;
  const nextSettledTime = parsedLast.calendar === parsedCurr.calendar
    ? _ksEconFormatAdvancedTime(parsedLast, advancedDays)
    : _ksEconFormatAdvancedTime(parsedCurr, -remainderDays);

  return {
    ok: true,
    reason: 'due',
    duePeriods,
    totalIncome,
    daysElapsed,
    remainderDays,
    needsTimeAnchor: false,
    anchorTime: '',
    incomeCurrency,
    periodIncome,
    periodDays,
    lastSettledTime: lastSettledRaw,
    nextSettledTime,
  };
}
  const KS_STATUS_SHELL_HTML = "<div class=\"ks-status-root\" data-ks-status=\"1\" data-ks-v=\"3\" data-ui-visible=\"true\" data-tab=\"overview\" data-ks-stage-mode=\"layout-a\" data-ks-has-portrait=\"false\" data-ks-has-custom-bg=\"false\" data-ks-safe-mode=\"false\" data-ks-readonly=\"false\" data-swipe-ignore=\"true\">\n  <div class=\"ks-status-topbar\">\n    <div class=\"ks-status-location-wrap\">\n      <span class=\"ks-status-world-tag\" data-field=\"worldName\">当前世界</span>\n      <span class=\"ks-status-location-pair\">\n        <span class=\"ks-status-pin\" aria-hidden=\"true\">●</span>\n        <strong class=\"ks-status-location\" data-field=\"location\">未记录地点</strong>\n        <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"location\" title=\"编辑当前地点\" aria-label=\"编辑当前地点\">✎</button>\n      </span>\n    </div>\n    <div class=\"ks-status-world-meta\">\n      <span class=\"ks-status-time-wrap\">\n        <span class=\"ks-status-time\" data-field=\"time\">时间未知</span>\n        <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"time\" title=\"编辑当前时间\" aria-label=\"编辑当前时间\">✎</button>\n      </span>\n      <span class=\"ks-status-mode\" data-field=\"mode\">主线</span>\n      <span class=\"ks-status-readonly-badge\" data-field=\"readonlyBadge\" hidden>历史楼层只读</span>\n      <div class=\"ks-status-quick-actions\" role=\"toolbar\" aria-label=\"快捷控制台工具栏\">\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-plot-btn\" data-ks-status-action=\"open-plot\" title=\"打开剧情控制台\" aria-label=\"打开剧情控制台\">剧情台</button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-safe-btn\" data-ks-status-action=\"toggle-safe-mode\" data-field=\"safeModeBtn\" aria-pressed=\"false\" title=\"安全模式（老板键）：一键隐藏全部私密立绘并回落安全常服\" aria-label=\"切换安全模式（老板键）\"><span class=\"ks-safe-dot\" aria-hidden=\"true\"></span><span data-field=\"safeModeLabel\">安全模式</span></button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-wb-btn\" data-ks-status-action=\"open-worldbook\" title=\"打开世界书控制台\" aria-label=\"打开世界书控制台\">世界书</button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-opt-btn\" data-ks-status-action=\"open-options-drawer\" title=\"打开快捷行动选项\" aria-label=\"打开快捷行动选项\">\n          <span>选项</span>\n          <span class=\"ks-status-opt-badge\" data-field=\"actionOptionsCount\" hidden>0</span>\n        </button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-dock-btn\" data-ks-status-action=\"open-phone\" title=\"打开通讯终端（小手机）\" aria-label=\"打开通讯终端（小手机）\">\n          <span>通讯终端</span>\n          <span class=\"ks-status-dock-badge\" data-field=\"phoneUnreadBadge\" hidden>0</span>\n        </button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-visual-entry\" data-ks-status-action=\"open-visuals\" title=\"自定义头像、立绘与状态栏背景\" aria-label=\"自定义头像、立绘与状态栏背景\">视觉</button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-zoom-btn\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"portrait\" title=\"全屏放大查看立绘\" aria-label=\"全屏放大查看立绘\">立绘</button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-ui-toggle\" data-ks-status-action=\"toggle-ui\" aria-pressed=\"false\" title=\"隐藏状态栏面板，仅欣赏立绘\" aria-label=\"隐藏状态栏面板，仅欣赏立绘\">\n          <span data-field=\"uiToggleLabel\">隐藏面板</span>\n        </button>\n        <button type=\"button\" class=\"ks-status-quick-button ks-status-collapse-btn\" data-ks-status-action=\"toggle-collapse\" aria-expanded=\"true\" title=\"折叠或展开状态栏\" aria-label=\"折叠或展开状态栏\">\n          <span class=\"ks-status-collapse-label\">折叠</span>\n          <span class=\"ks-status-collapse-chevron\" aria-hidden=\"true\">▴</span>\n        </button>\n      </div>\n    </div>\n  </div>\n  <div class=\"ks-status-stage-body\" data-ks-stage-body=\"1\">\n    <div class=\"ks-status-portrait-stage\" data-field=\"portraitStage\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"portrait\" role=\"button\" tabindex=\"0\" title=\"点击放大查看立绘\" aria-label=\"放大查看角色立绘\">\n      <img class=\"ks-status-portrait-image ks-portrait-layer-prev\" data-field=\"portraitPrev\" data-ks-portrait-fit=\"feathered-contain\" alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden>\n      <img class=\"ks-status-portrait-image ks-portrait-layer-curr\" data-field=\"portrait\" data-ks-portrait-fit=\"feathered-contain\" alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden>\n      <span class=\"ks-status-portrait-scrim\" aria-hidden=\"true\"></span>\n      <span class=\"ks-status-zoom-hint ks-status-portrait-zoom-hint\" data-field=\"portraitZoomHint\" aria-hidden=\"true\">🔍 点击放大</span>\n    </div>\n    <div class=\"ks-status-art-controls\">\n      <button type=\"button\" class=\"ks-status-quick-button ks-status-ui-toggle ks-status-ui-restore\" data-ks-status-action=\"toggle-ui\" aria-pressed=\"false\" aria-label=\"显示状态栏面板\">\n        <span data-field=\"uiToggleLabel\">显示面板</span>\n      </button>\n      <button type=\"button\" class=\"ks-status-quick-button ks-status-art-zoom\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"portrait\" title=\"全屏放大查看立绘\" aria-label=\"全屏放大查看立绘\">⤢ 放大</button>\n    </div>\n    <div class=\"ks-variant-stage-dock\" data-field=\"variantDock\" data-ks-variant-dock=\"stage\" hidden>\n      <div class=\"ks-variant-capsule\" data-field=\"variantCapsule\" role=\"group\" aria-label=\"立绘切换\" hidden>\n        <button type=\"button\" class=\"ks-variant-nav-btn\" data-ks-status-action=\"variant-prev\" title=\"上一张立绘\" aria-label=\"上一张立绘\">‹</button>\n        <button type=\"button\" class=\"ks-variant-trigger-btn\" data-ks-status-action=\"toggle-variant-menu\" data-field=\"variantTrigger\" aria-haspopup=\"dialog\" aria-expanded=\"false\" title=\"展开立绘分组选单\" aria-label=\"展开立绘分组选单\">\n          <span class=\"ks-variant-label\" data-field=\"variantLabel\">默认常服</span>\n          <span class=\"ks-variant-counter\" data-field=\"variantCounter\">1/1</span>\n        </button>\n        <button type=\"button\" class=\"ks-variant-nav-btn\" data-ks-status-action=\"variant-next\" title=\"下一张立绘\" aria-label=\"下一张立绘\">›</button>\n      </div>\n      <button type=\"button\" class=\"ks-variant-mask-btn\" data-ks-status-action=\"toggle-mask\" data-field=\"maskToggleBtn\" aria-pressed=\"false\" title=\"一键戴上或摘下面具\" aria-label=\"切换面具状态\" hidden>面具: 摘</button>\n    </div>\n    <div class=\"ks-variant-popover\" data-field=\"variantPopover\" data-ks-variant-popover=\"1\" role=\"dialog\" aria-label=\"立绘分组选单\" hidden>\n      <div class=\"ks-variant-popover-head\">\n        <div class=\"ks-variant-popover-title-wrap\">\n          <strong class=\"ks-variant-popover-title\" data-field=\"variantPopoverTitle\">立绘切换</strong>\n          <span class=\"ks-variant-mode-tag\" data-field=\"variantModeTag\">自动匹配</span>\n        </div>\n        <div class=\"ks-variant-popover-tools\">\n          <button type=\"button\" class=\"ks-variant-auto-btn\" data-ks-status-action=\"variant-reset-auto\" data-field=\"variantAutoBtn\" aria-pressed=\"true\" title=\"恢复按剧情与状态自动匹配立绘\" aria-label=\"恢复自动匹配\">恢复自动</button>\n          <button type=\"button\" class=\"ks-variant-close-btn\" data-ks-status-action=\"close-variant-menu\" title=\"关闭立绘选单\" aria-label=\"关闭立绘选单\">✕</button>\n        </div>\n      </div>\n      <div class=\"ks-variant-popover-body\" data-field=\"variantPopoverBody\"></div>\n    </div>\n  <div class=\"ks-status-scroll\">\n    <div class=\"ks-status-panes\">\n      <section class=\"ks-status-pane\" data-ks-pane=\"overview\" role=\"tabpanel\">\n        <div class=\"ks-status-status-content\" data-field=\"overviewContent\">\n          <section class=\"ks-status-section\">\n            <h4>主角概览</h4>\n            <div class=\"ks-status-player-hero\">\n              <div class=\"ks-status-player-portrait-box\" data-ks-player-portrait-box=\"1\" data-action=\"open-lightbox\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-target=\"player\" data-ks-lightbox-source=\"player\" role=\"button\" tabindex=\"0\" title=\"点击放大查看主角立绘\" aria-label=\"点击放大查看主角立绘\">\n                <img class=\"ks-status-player-portrait-img\" data-field=\"playerPortrait\" alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden>\n                <div class=\"ks-status-player-monogram\" data-field=\"playerMonogram\">?</div>\n                <span class=\"ks-status-player-portrait-tag\" data-field=\"playerPortraitTag\">上传立绘</span>\n              </div>\n              <div class=\"ks-status-detail-grid\">\n                <div class=\"ks-status-detail\"><span>姓名</span><strong data-field=\"playerName\">尚未创建身份</strong></div>\n                <div class=\"ks-status-detail\" data-ks-detail=\"playerGender\"><span>性别与代词</span><strong data-field=\"playerGender\">未记录</strong></div>\n                <div class=\"ks-status-detail\" data-ks-detail=\"playerAge\"><span>年龄或外观年龄</span><strong data-field=\"playerAge\">未记录</strong></div>\n                <div class=\"ks-status-detail\" data-ks-detail=\"playerRaceOrigin\"><span>种族或出身</span><strong data-field=\"playerRaceOrigin\">未记录</strong></div>\n                <div class=\"ks-status-detail\" data-ks-detail=\"playerIdentityOrigin\"><span>身份来历</span><strong data-field=\"playerIdentityOrigin\">未记录</strong></div>\n                <div class=\"ks-status-detail\" data-ks-detail=\"playerLocation\" hidden><span>所在地点</span><strong data-field=\"playerLocation\">未记录</strong></div>\n                <div class=\"ks-status-detail ks-status-detail--wide\">\n                  <span>当前目标 <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"goal\" title=\"编辑当前目标\" aria-label=\"编辑当前目标\">✎</button></span>\n                  <strong data-field=\"playerGoal\">未设置</strong>\n                </div>\n                <div class=\"ks-status-detail ks-status-detail--wide\"><span>身份档案</span><strong data-field=\"playerSummary\">未记录</strong></div>\n              </div>\n            </div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>资金与多币种</h4>\n            <div class=\"ks-status-currencies\" data-field=\"currencies\"></div>\n            <div class=\"ks-portfolio-summary\" data-field=\"portfolioSummary\"></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>随身持有速览</h4>\n            <div class=\"ks-status-list\" data-field=\"playerHoldings\"></div>\n          </section>\n        </div>\n      </section>\n      <section class=\"ks-status-pane\" data-ks-pane=\"roles\" role=\"tabpanel\" hidden>\n        <div class=\"ks-status-relation-rail\">\n          <div class=\"ks-status-rail-items\" data-field=\"relationRail\" data-swipe-ignore=\"true\"></div>\n        </div>\n        <div class=\"ks-role-mobile-hero\" data-ks-mobile-hero=\"1\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"portrait\" title=\"点击放大查看立绘\">\n          <div class=\"ks-role-mobile-hero-actions\">\n            <div class=\"ks-variant-capsule ks-variant-capsule--mobile\" data-field=\"mobileVariantCapsule\" role=\"group\" aria-label=\"立绘切换\" hidden>\n              <button type=\"button\" class=\"ks-variant-nav-btn\" data-ks-status-action=\"variant-prev\" title=\"上一张立绘\" aria-label=\"上一张立绘\">‹</button>\n              <button type=\"button\" class=\"ks-variant-trigger-btn\" data-ks-status-action=\"toggle-variant-menu\" data-field=\"mobileVariantTrigger\" aria-haspopup=\"dialog\" aria-expanded=\"false\" title=\"展开立绘分组选单\" aria-label=\"展开立绘分组选单\"><span class=\"ks-variant-counter\" data-field=\"mobileVariantCounter\">1/1</span></button>\n              <button type=\"button\" class=\"ks-variant-nav-btn\" data-ks-status-action=\"variant-next\" title=\"下一张立绘\" aria-label=\"下一张立绘\">›</button>\n            </div>\n            <button type=\"button\" class=\"ks-role-hero-pill ks-variant-mask-btn\" data-ks-status-action=\"toggle-mask\" data-field=\"mobileMaskToggleBtn\" aria-pressed=\"false\" title=\"一键戴上或摘下面具\" aria-label=\"切换面具状态\" hidden>面具: 摘</button>\n            <button type=\"button\" class=\"ks-role-hero-pill\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"portrait\" title=\"全屏放大查看立绘\" aria-label=\"全屏放大查看立绘\">⤢ 大图</button>\n            <button type=\"button\" class=\"ks-role-hero-pill\" data-ks-status-action=\"toggle-ui\" aria-pressed=\"false\" title=\"隐藏状态栏面板，纯赏立绘\" aria-label=\"隐藏状态栏面板，纯赏立绘\">纯赏</button>\n          </div>\n        </div>\n        <div class=\"ks-status-status-content\" data-field=\"roleContent\">\n          <div class=\"ks-status-current\">\n            <div class=\"ks-status-monogram ks-status-avatar-frame\" data-field=\"avatarFrame\" data-ks-status-action=\"open-lightbox\" data-ks-lightbox-source=\"avatar\" role=\"button\" tabindex=\"0\" title=\"点击放大查看头像与立绘\" aria-label=\"放大查看角色头像与立绘\">\n              <img class=\"ks-status-avatar-image\" data-field=\"avatar\" alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden>\n              <span data-field=\"monogram\">?</span>\n              <span class=\"ks-status-zoom-hint ks-status-avatar-zoom-hint\" aria-hidden=\"true\">🔍</span>\n            </div>\n            <div class=\"ks-status-identity-col\">\n              <div class=\"ks-status-name-row\">\n                <strong class=\"ks-status-name\" data-field=\"name\">尚未邂逅角色</strong>\n                <span class=\"ks-status-codename\" data-field=\"roleCodename\"></span>\n                <span class=\"ks-status-role\" data-field=\"characterRoles\">角色</span>\n              </div>\n              <div class=\"ks-status-subtitle\" data-field=\"characterSubtitle\">在对话中结识伙伴后将在此展示档案</div>\n              <div class=\"ks-status-form-bar\" data-field=\"roleFormBar\" hidden></div>\n            </div>\n            <div class=\"ks-status-affection\">\n              <div class=\"ks-status-meter ks-status-meter-row\">\n                <span class=\"ks-status-meter-label\">好感度</span>\n                <span class=\"ks-status-meter-val\"><strong data-field=\"characterAffection\">--</strong><span class=\"ks-status-affection-stage\" data-field=\"characterRelationshipStage\">阶段未记录</span></span>\n                <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"affection\" title=\"调整好感度\" aria-label=\"调整好感度\">✎</button>\n              </div>\n              <div class=\"ks-status-meter ks-status-meter-row\">\n                <span class=\"ks-status-meter-label\">信任度</span>\n                <span class=\"ks-status-meter-val\"><strong data-field=\"characterTrust\">--</strong></span>\n                <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"trust\" title=\"调整信任度\" aria-label=\"调整信任度\">✎</button>\n              </div>\n              <div class=\"ks-status-meter ks-status-meter-row\">\n                <span class=\"ks-status-meter-label\">情欲值</span>\n                <span class=\"ks-status-meter-val\"><strong data-field=\"characterDesire\">--</strong></span>\n                <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"desire\" title=\"调整情欲值\" aria-label=\"调整情欲值\">✎</button>\n              </div>\n            </div>\n          </div>\n          <div class=\"ks-status-badges\">\n            <div class=\"ks-status-badge\" data-field=\"presence\">当前在场</div>\n            <div class=\"ks-status-badge\" data-field=\"intimacy\" hidden>非性爱状态</div>\n          </div>\n          <section class=\"ks-status-section\">\n            <h4>心里话</h4>\n            <blockquote class=\"ks-status-quote\" data-field=\"innerThought\">本轮心里话尚未更新</blockquote>\n          </section>\n          <section class=\"ks-status-section\">\n            <div class=\"ks-status-sec-head\">\n              <h4>当前态度</h4>\n              <button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"attitude\" title=\"编辑当前态度\" aria-label=\"编辑当前态度\">✎</button>\n            </div>\n            <div class=\"ks-status-attitude\" data-field=\"characterAttitude\">未记录</div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>战力与特征</h4>\n            <div class=\"ks-status-detail-grid\">\n              <div class=\"ks-status-detail\" data-ks-detail=\"combatPower\"><span>当前战斗力</span><strong data-field=\"combatPower\">未评定</strong></div>\n              <div class=\"ks-status-detail\" data-ks-detail=\"bondAffinity\" hidden><span>羁绊契合度</span><strong data-field=\"affinity\">—</strong></div>\n              <div class=\"ks-status-detail\" data-ks-detail=\"signatureGear\" hidden><span>专属装配</span><strong data-field=\"exclusiveGear\">—</strong></div>\n              <div class=\"ks-status-detail\" data-ks-detail=\"specialMark\" hidden><span>特殊印记</span><strong data-field=\"specialMark\">—</strong></div>\n            </div>\n          </section>\n          <section class=\"ks-status-section\" data-ks-section=\"extraTraits\" hidden>\n            <h4>扩展特征</h4>\n            <div class=\"ks-status-chips\" data-field=\"roleExtensions\" hidden></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>外貌与衣着</h4>\n            <div class=\"ks-status-detail-grid\">\n              <div class=\"ks-status-detail ks-status-detail--wide\"><span>外貌</span><strong data-field=\"roleAppearance\">未记录</strong></div>\n              <div class=\"ks-status-detail ks-status-detail--wide\"><span>服装</span><strong data-field=\"roleOutfit\">未记录</strong></div>\n              <div class=\"ks-status-detail\"><span>上装</span><strong data-field=\"outfitTop\">未记录</strong></div>\n              <div class=\"ks-status-detail\"><span>下装</span><strong data-field=\"outfitBottom\">未记录</strong></div>\n              <div class=\"ks-status-detail\"><span>饰品</span><strong data-field=\"outfitAccessory\">未记录</strong></div>\n              <div class=\"ks-status-detail\"><span>其他</span><strong data-field=\"outfitOther\">未记录</strong></div>\n            </div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>装备与随身物品</h4>\n            <div class=\"ks-status-list\" data-field=\"roleGearList\"></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>能力与特长</h4>\n            <div class=\"ks-status-list\" data-field=\"roleAbilities\"></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>人际关系线索</h4>\n            <div class=\"ks-status-list\" data-field=\"roleRelationships\"></div>\n          </section>\n        </div>\n      </section>\n      <section class=\"ks-status-pane\" data-ks-pane=\"inventory\" role=\"tabpanel\" hidden>\n        <div class=\"ks-status-status-content\" data-field=\"inventoryContent\">\n          <section class=\"ks-status-section\">\n            <h4>钱包与多币种</h4>\n            <div class=\"ks-status-currencies\" data-field=\"currencies\"></div>\n            <div class=\"ks-portfolio-summary\" data-field=\"portfolioSummary\"></div>\n          </section>\n          <section class=\"ks-status-section ks-assets-section\" data-ks-assets-section=\"1\">\n            <div class=\"ks-status-sec-head\">\n              <h4 data-field=\"assetsSectionTitle\">名下资产与经营</h4>\n              <button type=\"button\" class=\"ks-status-quick-button ks-asset-settle-btn\" data-ks-action=\"settle-assets\" data-ks-status-action=\"settle-assets\" hidden>领取到期收益</button>\n            </div>\n            <div class=\"ks-assets-subtitle\" data-field=\"assetsSectionSubtitle\" hidden></div>\n            <div class=\"ks-assets-due-banner\" data-field=\"assetsDueBanner\" hidden></div>\n            <div class=\"ks-asset-groups\" data-field=\"assetGroups\"></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>装备、背包与素材</h4>\n            <div class=\"ks-inv-toolbar\">\n              <input type=\"search\" class=\"ks-inv-search\" data-ks-inv-search=\"1\" placeholder=\"搜索装备 / 背包 / 素材…\" aria-label=\"搜索物品\">\n              <div class=\"ks-inv-filters\" role=\"group\" aria-label=\"物品筛选\">\n                <button type=\"button\" class=\"ks-inv-chip is-active\" data-ks-inv-filter=\"all\" aria-pressed=\"true\">全部</button>\n                <button type=\"button\" class=\"ks-inv-chip\" data-ks-inv-filter=\"equipped\" aria-pressed=\"false\">已装备</button>\n                <button type=\"button\" class=\"ks-inv-chip\" data-ks-inv-filter=\"starred\" aria-pressed=\"false\">已标星</button>\n                <button type=\"button\" class=\"ks-inv-chip\" data-ks-inv-filter=\"equipment\" aria-pressed=\"false\">装备</button>\n                <button type=\"button\" class=\"ks-inv-chip\" data-ks-inv-filter=\"backpack\" aria-pressed=\"false\">背包</button>\n                <button type=\"button\" class=\"ks-inv-chip\" data-ks-inv-filter=\"materials\" aria-pressed=\"false\">素材</button>\n              </div>\n            </div>\n            <div class=\"ks-status-list ks-inv-list\" data-field=\"inventoryItems\"></div>\n          </section>\n        </div>\n      </section>\n      <section class=\"ks-status-pane\" data-ks-pane=\"plot\" role=\"tabpanel\" hidden>\n        <div class=\"ks-status-status-content\" data-field=\"plotContent\">\n          <section class=\"ks-status-section\">\n            <h4>当前世界与章节</h4>\n            <div class=\"ks-status-kv-list\">\n              <div class=\"ks-status-kv\" data-ks-kv=\"version\"><span>原著设定基准</span><strong data-field=\"version\">未记录</strong></div>\n              <div class=\"ks-status-kv\" data-ks-kv=\"chapter\"><span>当前章节</span><strong data-field=\"chapter\">未记录</strong></div>\n              <div class=\"ks-status-kv\" data-ks-kv=\"storyLocation\" hidden><span>当前地点</span><strong data-field=\"storyLocation\">未记录</strong></div>\n              <div class=\"ks-status-kv\" data-ks-kv=\"storyTime\" hidden><span>当前时间</span><strong data-field=\"storyTime\">未记录</strong></div>\n              <div class=\"ks-status-kv\" data-ks-kv=\"storyMode\" hidden><span>游玩模式</span><strong data-field=\"storyMode\">主线</strong></div>\n            </div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>剧情推进</h4>\n            <div class=\"ks-status-kv-list\">\n              <div class=\"ks-status-kv\"><span>当前目标</span><div class=\"ks-status-inline-edit\"><strong data-field=\"goal\">未设置</strong><button type=\"button\" class=\"ks-micro-edit-btn\" data-ks-micro-edit=\"goal\" title=\"编辑当前目标\" aria-label=\"编辑当前目标\">✎</button></div></div>\n              <div class=\"ks-status-kv\"><span>当前事件</span><strong data-field=\"event\">暂无进行中事件</strong></div>\n              <div class=\"ks-status-kv\"><span>上一事件</span><strong data-field=\"lastEvent\">无</strong></div>\n            </div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>已激活暗线 / 关键节点</h4>\n            <div class=\"ks-status-list\" data-field=\"storyTriggers\"></div>\n          </section>\n          <section class=\"ks-status-section\">\n            <h4>世界线变化</h4>\n            <div class=\"ks-status-list\" data-field=\"worldlineChanges\"></div>\n          </section>\n        </div>\n      </section>\n    </div>\n  </div>\n  <nav class=\"ks-status-footer\" style=\"--ks-status-tab-count:4\" role=\"tablist\" aria-label=\"状态栏分区\">\n    <button type=\"button\" class=\"ks-status-tab is-active\" data-ks-tab=\"overview\" role=\"tab\" aria-selected=\"true\"><span class=\"ks-status-tab-icon\" aria-hidden=\"true\">◎</span><span>概览</span></button>\n    <button type=\"button\" class=\"ks-status-tab\" data-ks-tab=\"roles\" role=\"tab\" aria-selected=\"false\"><span class=\"ks-status-tab-icon\" aria-hidden=\"true\">◉</span><span>角色</span></button>\n    <button type=\"button\" class=\"ks-status-tab\" data-ks-tab=\"inventory\" role=\"tab\" aria-selected=\"false\"><span class=\"ks-status-tab-icon\" aria-hidden=\"true\">▣</span><span>持有</span></button>\n    <button type=\"button\" class=\"ks-status-tab\" data-ks-tab=\"plot\" role=\"tab\" aria-selected=\"false\"><span class=\"ks-status-tab-icon\" aria-hidden=\"true\">▤</span><span>剧情</span></button>\n  </nav>\n  </div>\n</div>\n<style>\n.ks-status-root{position:relative;display:flex;flex-direction:column;width:100%;max-width:100%;margin:10px 0;border:1px solid rgba(56,189,248,.28);border-radius:14px;background:linear-gradient(160deg,rgba(15,23,42,.95),rgba(11,17,32,.98));color:#e2e8f0;font:13px/1.5 \"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei\",sans-serif;box-sizing:border-box;overflow:hidden}\n.ks-status-root *,.ks-status-root *::before,.ks-status-root *::after{box-sizing:border-box}\n.ks-status-root [hidden]{display:none!important}\n.ks-status-stage-body,.custom-ks-status-stage-body{position:relative;overflow:hidden;flex:1 1 auto;display:flex;flex-direction:column;min-width:0;max-width:100%}\n.ks-status-portrait-stage,.custom-ks-status-portrait-stage{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:inherit;background-size:cover;background-position:center;background-repeat:no-repeat}\n.ks-status-portrait-image,.custom-ks-status-portrait-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%;opacity:0;transition:opacity .26s ease;will-change:opacity}\n.ks-portrait-layer-prev,.custom-ks-portrait-layer-prev{z-index:1;pointer-events:none;transition:opacity .26s ease}\n.ks-portrait-layer-curr,.custom-ks-portrait-layer-curr{z-index:2;transition:opacity .26s ease}\n.ks-status-portrait-scrim,.custom-ks-status-portrait-scrim{position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(11,17,32,.62),rgba(11,17,32,.88));transition:opacity .22s ease}\n.ks-status-art-controls,.custom-ks-status-art-controls{display:none;position:relative;z-index:5;flex-wrap:wrap;align-items:center;gap:6px;padding:10px}\n.ks-status-topbar,.custom-ks-status-topbar,.ks-status-scroll,.custom-ks-status-scroll,.ks-status-footer,.custom-ks-status-footer{position:relative;z-index:4}\n.ks-status-topbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(148,163,184,.18)}\n.ks-status-location-wrap,.ks-status-world-meta,.ks-status-quick-actions,.ks-status-sec-head,.ks-status-affection-head,.ks-status-meters{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;max-width:100%}\n.ks-status-inline-edit{display:flex;flex-wrap:nowrap;align-items:flex-start;justify-content:space-between;gap:6px;width:100%;min-width:0;max-width:100%}\n.ks-status-inline-edit strong,.ks-status-inline-edit span{min-width:0;flex:1 1 auto;overflow-wrap:anywhere;word-break:break-word}\n.ks-status-inline-edit .ks-micro-edit-btn,.ks-status-inline-edit [data-ks-micro-edit]{flex:0 0 auto}\n.ks-status-sec-head{justify-content:space-between;margin-bottom:6px}\n.ks-status-sec-head h4{margin:0}\n.ks-status-world-tag,.ks-status-mode,.ks-status-codename,.ks-status-role,.ks-status-badge{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;border:1px solid rgba(56,189,248,.32);background:rgba(30,41,59,.75);color:#bae6fd;font-size:11px}\n.ks-status-readonly-badge{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;border:1px solid rgba(245,158,11,.5);background:rgba(120,53,15,.46);color:#fde68a;font-size:11px;font-weight:600;white-space:nowrap}\n.ks-status-codename:empty,.ks-status-role:empty,.ks-status-subtitle:empty,.ks-status-opt-badge:empty{display:none}\n.ks-status-location-pair,.ks-status-time-wrap{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;flex-wrap:nowrap}\n.ks-status-location-pair .ks-status-pin,.ks-status-location-pair .ks-micro-edit-btn,.ks-status-time-wrap .ks-micro-edit-btn{flex:0 0 auto}\n.ks-status-location{min-width:0;flex:0 1 auto;overflow-wrap:anywhere;word-break:break-word}\n.ks-status-quick-button,.ks-micro-edit-btn,.ks-status-tab{display:inline-flex;align-items:center;justify-content:center;gap:4px;border:1px solid rgba(148,163,184,.28);border-radius:8px;background:rgba(30,41,59,.78);color:#e2e8f0;font:inherit;font-size:12px;padding:4px 8px;cursor:pointer}\n.ks-status-quick-button:focus-visible,.ks-micro-edit-btn:focus-visible,.ks-status-tab:focus-visible,.ks-status-avatar-frame:focus-visible,.ks-status-portrait-stage:focus-visible,.ks-status-player-portrait-box:focus-visible,.ks-inv-chip:focus-visible,.ks-inv-btn:focus-visible,.ks-inv-star-btn:focus-visible,.ks-inv-equip-btn:focus-visible,.ks-inv-gift-btn:focus-visible,.ks-asset-toggle-btn:focus-visible,.ks-asset-settle-btn:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}\n.ks-status-scroll{max-height:520px;overflow-y:auto;overflow-x:hidden;padding:10px 12px}\n.ks-status-player-hero{display:flex;align-items:flex-start;gap:12px;min-width:0;max-width:100%}\n.ks-status-player-hero .ks-status-detail-grid{flex:1 1 220px;min-width:0}\n.ks-status-player-portrait-box{position:relative;flex:0 0 auto;width:88px;height:116px;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;border:1px solid rgba(56,189,248,.38);background:radial-gradient(circle at 50% 24%,rgba(56,189,248,.22),rgba(15,23,42,.94) 78%);box-shadow:0 6px 16px rgba(0,0,0,.32);cursor:pointer;transition:border-color .18s ease,box-shadow .18s ease}\n.ks-status-player-portrait-box:hover,.ks-status-player-portrait-box:focus-visible{border-color:rgba(125,211,252,.78);box-shadow:0 8px 22px rgba(56,189,248,.24)}\n.ks-status-player-portrait-img{width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;opacity:1}\n.ks-status-player-portrait-img[data-ks-crop=\"fullbody\"]{object-fit:contain;object-position:center top}\n.ks-status-player-portrait-img[data-ks-crop=\"splash\"]{object-fit:cover;object-position:center 28%;transform:scale(1.62);transform-origin:50% 28%}\n.ks-status-player-monogram{font-size:28px;font-weight:800;letter-spacing:.04em;color:#bae6fd;text-shadow:0 2px 10px rgba(56,189,248,.35);user-select:none}\n.ks-status-player-portrait-tag{position:absolute;left:4px;right:4px;bottom:4px;padding:2px 4px;border-radius:6px;background:rgba(11,17,32,.84);border:1px solid rgba(56,189,248,.32);color:#e0f2fe;font-size:10px;line-height:1.25;text-align:center;pointer-events:none}\n.ks-status-current{display:flex;flex-wrap:wrap;align-items:flex-start;gap:10px;margin-bottom:10px}\n.ks-status-identity-col{flex:1 1 150px;min-width:0;max-width:100%}\n.ks-status-avatar-frame{position:relative;flex:0 0 auto;width:48px;height:48px;border-radius:12px;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:rgba(56,189,248,.16);border:1px solid rgba(56,189,248,.35);font-weight:700;cursor:zoom-in}\n.ks-status-avatar-image{width:100%;height:100%;object-fit:cover;object-position:center top}\n.ks-status-avatar-image[data-ks-crop=\"fullbody\"]{transform:scale(2.15);transform-origin:50% 14%}\n.ks-rail-avatar-img[data-ks-crop=\"fullbody\"],.custom-ks-rail-avatar-img[data-ks-crop=\"fullbody\"],.ks-rail-avatar[data-ks-crop=\"fullbody\"] .ks-rail-avatar-img,.custom-ks-rail-avatar[data-ks-crop=\"fullbody\"] .custom-ks-rail-avatar-img,.ks-status-rail-avatar[data-avatar-crop=\"fullbody\"],.custom-ks-status-rail-avatar[data-avatar-crop=\"fullbody\"],.ks-status-rail-avatar[data-ks-crop=\"fullbody\"],.custom-ks-status-rail-avatar[data-ks-crop=\"fullbody\"]{object-fit:cover;object-position:50% 10%;transform:scale(1.45);transform-origin:50% 12%}\n.ks-status-avatar-image[data-ks-crop=\"splash\"]{object-fit:cover;object-position:center 28%;transform:scale(1.62);transform-origin:50% 28%}\n.ks-status-zoom-hint{position:absolute;right:2px;bottom:2px;display:inline-flex;align-items:center;justify-content:center;padding:1px 4px;border-radius:5px;background:rgba(15,23,42,.84);border:1px solid rgba(56,189,248,.42);color:#e0f2fe;font-size:10px;line-height:1.2;opacity:0;pointer-events:none;transition:opacity .16s ease}\n.ks-status-avatar-frame:hover .ks-status-avatar-zoom-hint,.ks-status-avatar-frame:focus-visible .ks-status-avatar-zoom-hint{opacity:1}\n.ks-status-portrait-zoom-hint{right:10px;bottom:10px;z-index:4;padding:3px 8px;border-radius:999px;font-size:11px;display:none}\n.ks-status-affection{display:flex;flex-direction:column;gap:4px;padding:6px 10px;border-radius:10px;border:1px solid rgba(245,158,11,.28);background:rgba(30,41,59,.62);flex:1 1 200px;min-width:0;max-width:100%}\n.ks-status-meter{display:grid;grid-template-columns:46px minmax(0,1fr) 26px;align-items:center;gap:6px;white-space:nowrap;min-width:0;max-width:100%;font-size:12px}\n.ks-status-meter-label{color:#cbd5e1;white-space:nowrap}\n.ks-status-meter-val{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px;min-width:0;white-space:normal}\n.ks-status-meter-val strong{color:#f8fafc;white-space:nowrap}\n.ks-status-affection-stage{font-size:11px;color:#cbd5e1}\n.ks-status-meter .ks-micro-edit-btn{justify-self:end;flex:0 0 auto;padding:2px 6px;font-size:11px;line-height:1.2}\n.ks-status-meter-spacer{display:inline-block;width:24px;height:1px}\n.ks-empty-compact{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;border:1px dashed rgba(148,163,184,.22);border-radius:8px;background:rgba(15,23,42,.48);color:#cbd5e1;font-size:11.5px;line-height:1.35}\n.ks-status-section{margin:8px 0;padding:8px 10px;border:1px solid rgba(148,163,184,.15);border-radius:10px;background:rgba(15,23,42,.56);min-width:0;max-width:100%}\n.ks-status-section[data-ks-empty=\"true\"]{padding:6px 10px;margin:5px 0}\n.ks-status-section[data-ks-empty=\"true\"] h4{margin-bottom:3px}\n.ks-status-section h4{margin:0 0 6px;font-size:12px;color:#7dd3fc}\n.ks-status-quote{margin:0;padding:6px 10px;border-left:3px solid #38bdf8;background:rgba(30,41,59,.45);border-radius:0 8px 8px 0;color:#e2e8f0;overflow-wrap:anywhere}\n.ks-status-attitude{padding:6px 9px;border:1px solid rgba(148,163,184,.14);border-radius:8px;background:rgba(15,23,42,.46);font-size:12.5px;color:#e2e8f0;overflow-wrap:anywhere;word-break:break-word}\n.ks-status-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr));gap:6px}\n.ks-status-detail{min-width:0;padding:6px 8px;border-radius:8px;background:rgba(30,41,59,.52)}\n.ks-status-detail span{display:block;font-size:11px;color:#94a3b8}\n.ks-status-detail strong{display:block;font-size:12.5px;overflow-wrap:anywhere;word-break:break-word}\n.ks-status-detail--wide{grid-column:1/-1}\n.ks-status-currencies,.ks-status-chips,.ks-status-badges,.ks-status-form-bar,.ks-status-name-row{display:flex;flex-wrap:wrap;gap:6px;min-width:0;max-width:100%}\n.ks-status-relation-rail{position:relative;max-width:100%}\n.ks-status-rail-items{display:flex;gap:6px;overflow-x:auto;padding:0 18px 4px 0;max-width:100%;scrollbar-width:thin;-webkit-mask-image:linear-gradient(90deg,#000 0%,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(90deg,#000 0%,#000 calc(100% - 22px),transparent 100%)}\n.ks-status-kv{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding:4px 0;border-bottom:1px dashed rgba(148,163,184,.14)}\n.ks-inv-toolbar{display:flex;flex-direction:column;gap:6px;margin-bottom:8px;min-width:0;max-width:100%}\n.ks-inv-search{width:100%;max-width:100%;min-width:0;padding:6px 10px;border:1px solid rgba(148,163,184,.32);border-radius:8px;background:rgba(15,23,42,.82);color:#f1f5f9;font:inherit;font-size:12px}\n.ks-inv-search::placeholder{color:#94a3b8}\n.ks-inv-search:focus-visible{outline:2px solid #38bdf8;outline-offset:1px;border-color:#38bdf8}\n.ks-inv-filters{display:flex;flex-wrap:wrap;gap:5px;min-width:0;max-width:100%}\n.ks-inv-chip{display:inline-flex;align-items:center;justify-content:center;padding:3px 9px;border:1px solid rgba(148,163,184,.28);border-radius:999px;background:rgba(30,41,59,.72);color:#cbd5e1;font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}\n.ks-inv-item{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px;padding:7px 9px;margin-bottom:6px;border:1px solid rgba(148,163,184,.18);border-radius:9px;background:rgba(30,41,59,.48);min-width:0;max-width:100%}\n.ks-inv-item[data-ks-starred=\"true\"]{border-color:rgba(251,191,36,.42);background:rgba(45,35,16,.44)}\n.ks-inv-item-main{flex:1 1 140px;min-width:0;overflow-wrap:anywhere;word-break:break-word}\n.ks-inv-item-actions{display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:5px;flex:0 0 auto;max-width:100%}\n.ks-inv-btn,.ks-inv-star-btn,.ks-inv-equip-btn,.ks-inv-gift-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 8px;border:1px solid rgba(148,163,184,.3);border-radius:7px;background:rgba(15,23,42,.78);color:#cbd5e1;font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}\n.ks-inv-star-btn{order:99;min-width:28px}\n.ks-inv-gift-btn{border-color:rgba(192,132,252,.44);background:rgba(59,28,92,.42);color:#e9d5ff}\n.ks-portfolio-summary{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:7px;padding:6px 9px;border:1px solid rgba(56,189,248,.24);border-radius:8px;background:rgba(15,23,42,.76);color:#cbd5e1;font-size:11.5px;min-width:0;max-width:100%}\n.ks-portfolio-summary:empty{display:none}\n.ks-portfolio-summary strong{color:#fde68a;font-weight:700}\n.ks-portfolio-summary .ks-muted,.ks-portfolio-summary span{color:#cbd5e1}\n.ks-assets-section{border-color:rgba(245,158,11,.24)}\n.ks-assets-subtitle{margin:-2px 0 6px;font-size:11.5px;color:#94a3b8;overflow-wrap:anywhere;word-break:break-word}\n.ks-assets-due-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;padding:6px 9px;border:1px solid rgba(52,211,153,.45);border-radius:8px;background:rgba(16,185,129,.14);color:#a7f3d0;font-size:12px;min-width:0;max-width:100%}\n.ks-asset-settle-btn{border-color:rgba(52,211,153,.62);background:rgba(16,185,129,.22);color:#6ee7b7;font-size:11.5px;font-weight:700;padding:3px 9px;white-space:nowrap}\n.ks-asset-groups{display:flex;flex-direction:column;gap:8px;min-width:0;max-width:100%}\n.ks-asset-group{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:100%}\n.ks-asset-group-title{font-size:11.5px;font-weight:700;color:#fcd34d;letter-spacing:.02em;padding-bottom:2px;border-bottom:1px dashed rgba(245,158,11,.24)}\n.ks-asset-card{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid rgba(148,163,184,.2);border-radius:9px;background:rgba(30,41,59,.54);min-width:0;max-width:100%}\n.ks-asset-card-main{flex:1 1 160px;min-width:0;overflow-wrap:anywhere;word-break:break-word}\n.ks-asset-card-head{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:3px;min-width:0}\n.ks-asset-card-meta{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11.5px;color:#94a3b8;min-width:0}\n.ks-asset-card-actions{display:flex;flex-wrap:wrap;align-items:center;gap:5px;flex:0 0 auto;max-width:100%}\n.ks-asset-toggle-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 8px;border:1px solid rgba(56,189,248,.36);border-radius:7px;background:rgba(15,23,42,.82);color:#bae6fd;font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}\n.ks-asset-toggle-btn[aria-pressed=\"true\"]{border-color:rgba(52,211,153,.62);background:rgba(16,185,129,.2);color:#6ee7b7;font-weight:600}\n.ks-status-footer{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px 10px;border-top:1px solid rgba(148,163,184,.18)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-avatar-frame,.ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"avatarFrame\"],.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-avatar-frame,.custom-ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"avatarFrame\"]{display:none}\n.ks-status-root[data-ks-has-portrait=\"true\"]:not([data-ks-has-custom-bg=\"true\"]):not(.has-custom-bg):not(.custom-has-custom-bg) [data-field=\"portraitStage\"]::before,.custom-ks-status-root[data-ks-has-portrait=\"true\"]:not([data-ks-has-custom-bg=\"true\"]):not(.has-custom-bg):not(.custom-has-custom-bg) [data-field=\"portraitStage\"]::before{content:\"\";position:absolute;inset:-24px;background:var(--ks-portrait-edge-bg,none) center/cover no-repeat;filter:blur(22px) brightness(.42) saturate(1.15);pointer-events:none;z-index:0;transition:background-image .26s ease,opacity .26s ease}\n.ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"portrait\"],.custom-ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"portrait\"]{opacity:1;z-index:2}\n.ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"portraitPrev\"],.custom-ks-status-root[data-ks-has-portrait=\"true\"] [data-field=\"portraitPrev\"]{z-index:1;transition:opacity .26s ease}\n.ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"headshot\"],.ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"headshot\"],.custom-ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"headshot\"],.custom-ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"headshot\"]{object-fit:cover;object-position:50% 12%;padding-top:14px}\n.ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"fullbody\"],.ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"fullbody\"],.custom-ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"fullbody\"],.custom-ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"fullbody\"]{object-fit:cover;object-position:50% 0%;padding-top:24px}\n.ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"splash\"],.ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"splash\"],.custom-ks-status-root [data-field=\"portrait\"][data-ks-portrait-crop=\"splash\"],.custom-ks-status-root [data-field=\"portraitPrev\"][data-ks-portrait-crop=\"splash\"]{object-fit:cover;object-position:50% 10%}\n.ks-status-root[data-ui-visible=\"true\"]:not([data-ks-stage-mode=\"cinema-wide\"]) [data-field=\"portrait\"][data-ks-portrait-fit=\"feathered-contain\"],.ks-status-root[data-ui-visible=\"true\"]:not([data-ks-stage-mode=\"cinema-wide\"]) [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"feathered-contain\"],.custom-ks-status-root[data-ui-visible=\"true\"]:not([data-ks-stage-mode=\"cinema-wide\"]) [data-field=\"portrait\"][data-ks-portrait-fit=\"feathered-contain\"],.custom-ks-status-root[data-ui-visible=\"true\"]:not([data-ks-stage-mode=\"cinema-wide\"]) [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"feathered-contain\"]{object-fit:contain;object-position:center top;width:auto;height:100%;max-width:100%;max-height:100%;padding:0;margin:0 auto;left:0;right:0;top:0;bottom:0;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 10%,#000 90%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0%,#000 10%,#000 90%,transparent 100%)}\n.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit=\"cover\"],.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"cover\"],.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit=\"cover\"],.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"cover\"]{object-fit:cover;object-position:50% 8%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}\n.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit=\"contain\"],.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"contain\"],.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit=\"contain\"],.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit=\"contain\"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}\n.ks-role-mobile-hero,.custom-ks-role-mobile-hero{display:none}\n.ks-role-mobile-hero-actions,.custom-ks-role-mobile-hero-actions{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:4px;max-width:100%;z-index:2}\n.ks-role-hero-pill,.custom-ks-role-hero-pill{display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 9px;border:1px solid rgba(148,163,184,.38);border-radius:999px;background:rgba(9,14,26,.64);color:#f1f5f9;font:inherit;font-size:11px;line-height:1.25;cursor:pointer;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);white-space:nowrap}\n.ks-role-hero-pill:focus-visible,.custom-ks-role-hero-pill:focus-visible,.ks-variant-nav-btn:focus-visible,.custom-ks-variant-nav-btn:focus-visible,.ks-variant-trigger-btn:focus-visible,.custom-ks-variant-trigger-btn:focus-visible,.ks-variant-mask-btn:focus-visible,.custom-ks-variant-mask-btn:focus-visible,.ks-variant-auto-btn:focus-visible,.custom-ks-variant-auto-btn:focus-visible,.ks-variant-close-btn:focus-visible,.custom-ks-variant-close-btn:focus-visible,.ks-variant-option:focus-visible,.custom-ks-variant-option:focus-visible,.ks-lightbox-safe-btn:focus-visible,.custom-ks-lightbox-safe-btn:focus-visible,.ks-lightbox-mask-btn:focus-visible,.custom-ks-lightbox-mask-btn:focus-visible,.ks-lightbox-thumb:focus-visible,.custom-ks-lightbox-thumb:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}\n.ks-status-safe-btn,.custom-ks-status-safe-btn,.ks-lightbox-safe-btn,.custom-ks-lightbox-safe-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid rgba(148,163,184,.32);border-radius:999px;background:rgba(30,41,59,.78);color:#cbd5e1;font:inherit;font-size:11.5px;line-height:1.25;padding:3px 9px;cursor:pointer;white-space:nowrap;transition:border-color .16s ease,background .16s ease,color .16s ease}\n.ks-safe-dot,.custom-ks-safe-dot{width:6px;height:6px;border-radius:999px;background:rgba(148,163,184,.58);flex:0 0 auto;transition:background .16s ease,box-shadow .16s ease}\n.ks-status-safe-btn[aria-pressed=\"true\"],.ks-status-safe-btn.is-active,.custom-ks-status-safe-btn[aria-pressed=\"true\"],.custom-ks-status-safe-btn.is-active,.ks-lightbox-safe-btn[aria-pressed=\"true\"],.ks-lightbox-safe-btn.is-active,.custom-ks-lightbox-safe-btn[aria-pressed=\"true\"],.custom-ks-lightbox-safe-btn.is-active{border-color:rgba(52,211,153,.78);background:rgba(16,185,129,.24);color:#a7f3d0;font-weight:600;box-shadow:0 0 0 1px rgba(52,211,153,.28) inset}\n.ks-status-safe-btn[aria-pressed=\"true\"] .ks-safe-dot,.ks-status-safe-btn.is-active .ks-safe-dot,.custom-ks-status-safe-btn[aria-pressed=\"true\"] .custom-ks-safe-dot,.custom-ks-status-safe-btn.is-active .custom-ks-safe-dot,.ks-lightbox-safe-btn[aria-pressed=\"true\"] .ks-safe-dot,.ks-lightbox-safe-btn.is-active .ks-safe-dot,.custom-ks-lightbox-safe-btn[aria-pressed=\"true\"] .custom-ks-safe-dot,.custom-ks-lightbox-safe-btn.is-active .custom-ks-safe-dot{background:#34d399;box-shadow:0 0 6px rgba(52,211,153,.78)}\n.ks-variant-stage-dock,.custom-ks-variant-stage-dock{position:absolute;right:10px;bottom:54px;z-index:6;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:5px;max-width:calc(100% - 20px);pointer-events:auto}\n.ks-variant-capsule,.custom-ks-variant-capsule{display:inline-flex;align-items:center;gap:0;border:1px solid rgba(148,163,184,.38);border-radius:999px;background:rgba(9,14,26,.72);color:#f1f5f9;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(2,6,23,.42);overflow:hidden;max-width:100%}\n.ks-variant-nav-btn,.custom-ks-variant-nav-btn{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 6px;border:0;background:transparent;color:#e2e8f0;font:inherit;font-size:13px;line-height:1;cursor:pointer;transition:background .14s ease,color .14s ease}\n.ks-variant-nav-btn:hover,.custom-ks-variant-nav-btn:hover{background:rgba(56,189,248,.22);color:#f0f9ff}\n.ks-variant-trigger-btn,.custom-ks-variant-trigger-btn{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:168px;height:24px;padding:0 7px;border:0;border-left:1px solid rgba(148,163,184,.2);border-right:1px solid rgba(148,163,184,.2);background:transparent;color:#f1f5f9;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background .14s ease}\n.ks-variant-trigger-btn:hover,.custom-ks-variant-trigger-btn:hover{background:rgba(56,189,248,.16)}\n.ks-variant-label,.custom-ks-variant-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:106px}\n.ks-variant-counter,.custom-ks-variant-counter{flex:0 0 auto;font-size:10.5px;color:#7dd3fc;font-variant-numeric:tabular-nums}\n.ks-variant-capsule--mobile,.custom-ks-variant-capsule--mobile{background:rgba(9,14,26,.68);box-shadow:none}\n.ks-variant-capsule--mobile .ks-variant-nav-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-nav-btn{min-width:21px;height:22px;padding:0 5px;font-size:12px}\n.ks-variant-capsule--mobile .ks-variant-trigger-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-trigger-btn{height:22px;padding:0 6px;max-width:74px;font-size:10.5px}\n.ks-variant-mask-btn,.custom-ks-variant-mask-btn,.ks-lightbox-mask-btn,.custom-ks-lightbox-mask-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;height:26px;padding:2px 9px;border:1px solid rgba(148,163,184,.4);border-radius:999px;background:rgba(9,14,26,.72);color:#e2e8f0;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;white-space:nowrap;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:border-color .16s ease,background .16s ease,color .16s ease}\n.ks-variant-mask-btn[aria-pressed=\"true\"],.ks-variant-mask-btn.is-active,.custom-ks-variant-mask-btn[aria-pressed=\"true\"],.custom-ks-variant-mask-btn.is-active,.ks-lightbox-mask-btn[aria-pressed=\"true\"],.ks-lightbox-mask-btn.is-active,.custom-ks-lightbox-mask-btn[aria-pressed=\"true\"],.custom-ks-lightbox-mask-btn.is-active{border-color:rgba(56,189,248,.82);background:rgba(12,74,110,.78);color:#e0f2fe;font-weight:600;box-shadow:0 0 0 1px rgba(56,189,248,.28) inset}\n.ks-variant-popover,.custom-ks-variant-popover{position:absolute;right:10px;bottom:88px;z-index:12;width:min(300px,calc(100% - 20px));max-height:min(320px,calc(100% - 100px));display:flex;flex-direction:column;border:1px solid rgba(56,189,248,.42);border-radius:12px;background:rgba(9,14,26,.95);color:#f1f5f9;box-shadow:0 16px 38px rgba(2,6,23,.76);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden}\n.ks-variant-popover-head,.custom-ks-variant-popover-head{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-bottom:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.86);flex:0 0 auto;min-width:0}\n.ks-variant-popover-title-wrap,.custom-ks-variant-popover-title-wrap{display:inline-flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0;overflow:hidden}\n.ks-variant-popover-tools,.custom-ks-variant-popover-tools{display:inline-flex;align-items:center;gap:4px;flex:0 0 auto;white-space:nowrap}\n.ks-variant-popover-title,.custom-ks-variant-popover-title{font-size:11.5px;color:#f8fafc;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ks-variant-mode-tag,.custom-ks-variant-mode-tag{flex:0 0 auto;font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid rgba(56,189,248,.34);background:rgba(14,165,233,.16);color:#bae6fd;white-space:nowrap}\n.ks-variant-auto-btn,.custom-ks-variant-auto-btn,.ks-variant-close-btn,.custom-ks-variant-close-btn{display:inline-flex;align-items:center;justify-content:center;padding:2px 7px;border:1px solid rgba(148,163,184,.32);border-radius:7px;background:rgba(30,41,59,.84);color:#e2e8f0;font:inherit;font-size:10.5px;line-height:1.25;cursor:pointer;white-space:nowrap}\n.ks-variant-auto-btn[aria-pressed=\"true\"],.ks-variant-auto-btn.is-active,.custom-ks-variant-auto-btn[aria-pressed=\"true\"],.custom-ks-variant-auto-btn.is-active{border-color:rgba(56,189,248,.76);background:rgba(14,165,233,.22);color:#e0f2fe;font-weight:600}\n.ks-variant-popover-body,.custom-ks-variant-popover-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:8px 9px 14px 9px;display:flex;flex-direction:column;gap:8px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.28) transparent;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 12px),transparent 100%);mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 12px),transparent 100%)}\n.ks-variant-group,.custom-ks-variant-group{display:flex;flex-direction:column;gap:5px;min-width:0}\n.ks-variant-group-head,.custom-ks-variant-group-head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10.5px;font-weight:700;color:#7dd3fc;letter-spacing:.02em;padding-bottom:2px;border-bottom:1px dashed rgba(148,163,184,.18)}\n.ks-variant-group[data-ks-variant-group=\"intimate\"] .ks-variant-group-head,.custom-ks-variant-group[data-ks-variant-group=\"intimate\"] .custom-ks-variant-group-head{color:#fda4af;border-bottom-color:rgba(244,114,182,.26)}\n.ks-variant-grid,.custom-ks-variant-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}\n.ks-variant-option,.custom-ks-variant-option{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;min-width:0;padding:5px 7px;border:1px solid rgba(148,163,184,.24);border-radius:8px;background:rgba(15,23,42,.76);color:#e2e8f0;font:inherit;font-size:11px;line-height:1.25;text-align:left;cursor:pointer;transition:border-color .14s ease,background .14s ease}\n.ks-variant-option:hover,.custom-ks-variant-option:hover{border-color:rgba(125,211,252,.65);background:rgba(30,41,59,.88)}\n.ks-variant-option.is-active,.ks-variant-option[aria-pressed=\"true\"],.ks-variant-option[aria-selected=\"true\"],.custom-ks-variant-option.is-active,.custom-ks-variant-option[aria-pressed=\"true\"],.custom-ks-variant-option[aria-selected=\"true\"]{border-color:#38bdf8;background:rgba(14,165,233,.24);color:#f0f9ff;font-weight:600;box-shadow:0 0 0 1px rgba(56,189,248,.24) inset}\n.ks-variant-option[data-ks-safe=\"false\"],.custom-ks-variant-option[data-ks-safe=\"false\"]{border-color:rgba(244,114,182,.36)}\n.ks-variant-option-label,.custom-ks-variant-option-label{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ks-variant-option-tag,.custom-ks-variant-option-tag{flex:0 0 auto;font-size:9.5px;line-height:1.2;padding:1px 4px;border-radius:4px;background:rgba(30,41,59,.86);color:#94a3b8}\n.ks-variant-option-tag.is-masked,.custom-ks-variant-option-tag.is-masked{background:rgba(12,74,110,.72);color:#bae6fd}\n.ks-variant-option-tag.is-intimate,.custom-ks-variant-option-tag.is-intimate{background:rgba(131,24,67,.66);color:#fbcfe8}\n.ks-status-root[data-ks-safe-mode=\"true\"] [data-ks-safe=\"false\"],.custom-ks-status-root[data-ks-safe-mode=\"true\"] [data-ks-safe=\"false\"],.ks-lightbox-overlay[data-ks-safe-mode=\"true\"] [data-ks-safe=\"false\"],.custom-ks-lightbox-overlay[data-ks-safe-mode=\"true\"] [data-ks-safe=\"false\"]{display:none!important}\n.ks-status-root[data-tab=\"inventory\"] .ks-variant-stage-dock,.ks-status-root[data-tab=\"plot\"] .ks-variant-stage-dock,.ks-status-root[data-ks-has-portrait=\"false\"] .ks-variant-stage-dock,.custom-ks-status-root[data-tab=\"inventory\"] .custom-ks-variant-stage-dock,.custom-ks-status-root[data-tab=\"plot\"] .custom-ks-variant-stage-dock,.custom-ks-status-root[data-ks-has-portrait=\"false\"] .custom-ks-variant-stage-dock{display:none!important}\n.ks-lightbox-overlay [hidden],.custom-ks-lightbox-overlay [hidden],.ks-lightbox-mask-btn[hidden],.custom-ks-lightbox-mask-btn[hidden]{display:none!important}\n.ks-lightbox-nav-pair,.custom-ks-lightbox-nav-pair{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:0 0 auto}\n.ks-lightbox-nav-pair[hidden],.custom-ks-lightbox-nav-pair[hidden]{display:none!important}\n.ks-lightbox-filmstrip,.custom-ks-lightbox-filmstrip{flex:0 0 auto;display:flex;flex-direction:column;gap:6px;padding:8px 14px 10px;background:rgba(7,11,22,.92);border-top:1px solid rgba(148,163,184,.2);max-width:100%;box-sizing:border-box}\n.ks-lightbox-filmstrip-track,.custom-ks-lightbox-filmstrip-track{display:flex;flex-wrap:nowrap;align-items:stretch;gap:8px;overflow-x:auto;overflow-y:hidden;padding-bottom:3px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.34) transparent;-webkit-overflow-scrolling:touch;scroll-behavior:smooth}\n.ks-lightbox-filmstrip-track::-webkit-scrollbar,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar{height:5px}\n.ks-lightbox-filmstrip-track::-webkit-scrollbar-thumb,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar-thumb{background:rgba(148,163,184,.34);border-radius:999px}\n.ks-lightbox-filmstrip-track::-webkit-scrollbar-track,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar-track{background:transparent}\n.ks-lightbox-thumb,.custom-ks-lightbox-thumb{position:relative;flex:0 0 auto;width:76px;display:flex;flex-direction:column;gap:3px;padding:3px;border-radius:9px;border:1px solid rgba(148,163,184,.24);background:rgba(15,23,42,.82);color:#cbd5e1;font:inherit;cursor:pointer;text-align:center;transition:border-color .16s ease,transform .16s ease,background .16s ease}\n.ks-lightbox-thumb:hover,.custom-ks-lightbox-thumb:hover{border-color:rgba(125,211,252,.78);background:rgba(30,41,59,.92);transform:translateY(-1px)}\n.ks-lightbox-thumb.is-active,.ks-lightbox-thumb[aria-current=\"true\"],.ks-lightbox-thumb[aria-pressed=\"true\"],.custom-ks-lightbox-thumb.is-active,.custom-ks-lightbox-thumb[aria-current=\"true\"],.custom-ks-lightbox-thumb[aria-pressed=\"true\"]{border-color:#38bdf8;background:rgba(14,165,233,.24);color:#f8fafc;box-shadow:0 0 0 1px rgba(56,189,248,.42) inset,0 4px 14px rgba(14,165,233,.26)}\n.ks-lightbox-thumb-media,.custom-ks-lightbox-thumb-media{position:relative;width:100%;height:64px;border-radius:6px;overflow:hidden;background:rgba(9,14,26,.9)}\n.ks-lightbox-thumb-img,.custom-ks-lightbox-thumb-img{width:100%;height:100%;object-fit:cover;object-position:50% 14%;display:block}\n.ks-lightbox-thumb-badges,.custom-ks-lightbox-thumb-badges{position:absolute;top:3px;right:3px;left:3px;display:flex;align-items:center;justify-content:flex-end;gap:2px;pointer-events:none;z-index:2}\n.ks-lightbox-thumb-badge,.custom-ks-lightbox-thumb-badge{position:absolute;top:3px;right:3px;padding:0 4px;border-radius:4px;font-size:9px;line-height:1.35;background:rgba(9,14,26,.82);border:1px solid rgba(148,163,184,.34);color:#e2e8f0;pointer-events:none}\n.ks-lightbox-thumb-badges .ks-lightbox-thumb-badge,.custom-ks-lightbox-thumb-badges .custom-ks-lightbox-thumb-badge{position:static}\n.ks-lightbox-thumb-badge.is-intimate+.ks-lightbox-thumb-badge.is-masked,.custom-ks-lightbox-thumb-badge.is-intimate+.custom-ks-lightbox-thumb-badge.is-masked{left:3px;right:auto}\n.ks-lightbox-thumb-badge.is-intimate,.custom-ks-lightbox-thumb-badge.is-intimate{border-color:rgba(244,114,182,.65);background:rgba(131,24,67,.82);color:#fbcfe8}\n.ks-lightbox-thumb-badge.is-masked,.custom-ks-lightbox-thumb-badge.is-masked{border-color:rgba(56,189,248,.65);background:rgba(12,74,110,.82);color:#bae6fd}\n.ks-lightbox-thumb-label,.custom-ks-lightbox-thumb-label{font-size:10px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}\n.ks-cloud-sync-result,.custom-ks-cloud-sync-result{margin-top:6px;padding:6px 9px;border-radius:8px;border:1px solid rgba(94,234,212,.34);background:rgba(13,148,136,.14);color:#67e8f9;font-size:12px;line-height:1.45;font-weight:500;overflow-wrap:anywhere}\n.ks-cloud-sync-result.is-warn,.custom-ks-cloud-sync-result.is-warn{border-color:rgba(251,191,36,.46);background:rgba(245,158,11,.15);color:#fde68a}\n.ks-cloud-sync-result:empty,.custom-ks-cloud-sync-result:empty{display:none}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-portrait-scrim,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-portrait-scrim,.custom-ks-status-root[data-ks-has-custom-bg=\"true\"] .custom-ks-status-portrait-scrim{background:linear-gradient(180deg,rgba(8,12,24,.46) 0%,rgba(8,12,24,.44) 38%,rgba(8,12,24,.50) 72%,rgba(8,12,24,.64) 100%);box-shadow:inset 0 0 54px 6px rgba(5,8,16,.32)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-topbar,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-topbar,.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-topbar,.custom-ks-status-root[data-ks-has-custom-bg=\"true\"] .custom-ks-status-topbar{background:rgba(11,17,32,.80);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-footer,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-footer,.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-footer,.custom-ks-status-root[data-ks-has-custom-bg=\"true\"] .custom-ks-status-footer{background:rgba(9,14,26,.84);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-current,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-current,.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-current,.custom-ks-status-root[data-ks-has-custom-bg=\"true\"] .custom-ks-status-current{padding:8px 10px;border:1px solid rgba(148,163,184,.24);border-radius:10px;background:rgba(11,17,32,.76);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-section,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-section,.custom-ks-status-root[data-ks-has-portrait=\"true\"] .custom-ks-status-section,.custom-ks-status-root[data-ks-has-custom-bg=\"true\"] .custom-ks-status-section{background:rgba(11,17,32,.76);border-color:rgba(148,163,184,.24);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-detail,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-detail,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-quote,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-quote,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-affection,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-affection,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-badge,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-badge,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-inv-item,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-inv-item,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-asset-card,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-asset-card,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-portfolio-summary,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-portfolio-summary{background:rgba(11,17,32,.76);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-attitude,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-attitude{padding:6px 9px;border:1px solid rgba(148,163,184,.18);border-radius:8px;background:rgba(11,17,32,.76);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}\n.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-detail span,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-detail span,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-asset-card-meta,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-asset-card-meta,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-portfolio-summary .ks-muted,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-portfolio-summary .ks-muted{color:#cbd5e1}\n.ks-status-root .ks-rail-item.is-active,.ks-status-root .ks-rail-item[aria-selected=\"true\"],.ks-status-root .ks-rail-item[aria-pressed=\"true\"],.ks-status-root[data-ks-has-portrait=\"true\"] .ks-rail-item.is-active,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-rail-item.is-active,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-rail-item[aria-selected=\"true\"],.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-rail-item[aria-selected=\"true\"],.ks-status-root[data-ks-has-portrait=\"true\"] .ks-rail-item[aria-pressed=\"true\"],.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-rail-item[aria-pressed=\"true\"]{background:rgba(12,45,72,.86);border-color:rgba(56,189,248,.88);color:#f8fafc;box-shadow:0 0 0 1px rgba(56,189,248,.28) inset}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-collapsed=\"true\"]):not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .ks-status-stage-body,.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-collapsed=\"true\"]):not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) [data-ks-stage-body=\"1\"],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-collapsed=\"true\"]):not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .custom-ks-status-stage-body,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-collapsed=\"true\"]):not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) [data-ks-stage-body=\"1\"]{min-height:min(440px, calc(100dvh - 390px));max-height:min(480px, calc(100dvh - 390px))}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitStage\"]::before,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitStage\"]::before{display:none!important;content:none!important}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portrait\"],.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit],.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"],.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portrait\"],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-fit],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-fit]{object-fit:cover;object-position:76% 16%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .custom-ks-status-portrait-scrim{background:linear-gradient(90deg,rgba(7,11,22,.86) 0%,rgba(7,11,22,.76) 38%,rgba(7,11,22,.42) 51%,rgba(7,11,22,.08) 63%,rgba(7,11,22,0) 74%);box-shadow:inset 0 0 44px 4px rgba(5,8,16,.20)}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .ks-status-scroll,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .custom-ks-status-scroll{width:53%;max-width:53%;flex:1 1 auto;min-height:0;max-height:min(480px, calc(100dvh - 390px));padding:10px 10px 18px 10px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.16) transparent;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 14px),transparent 100%);mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 14px),transparent 100%)}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-quick-actions,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-quick-actions{gap:4px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-quick-actions .ks-status-quick-button,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-quick-actions .custom-ks-status-quick-button{padding:3px 6.5px;font-size:11.5px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-variant-stage-dock,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-variant-stage-dock{max-width:calc(47% - 16px);right:10px;bottom:54px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-variant-popover,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-variant-popover{right:10px;bottom:88px;width:min(288px,calc(47% - 16px))}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .ks-status-footer,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"]:not([data-tab=\"inventory\"]):not([data-tab=\"plot\"]) .custom-ks-status-footer{flex:0 0 auto}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-scroll::-webkit-scrollbar,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-scroll::-webkit-scrollbar{width:4px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-scroll::-webkit-scrollbar-thumb,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-scroll::-webkit-scrollbar-thumb{background:rgba(148,163,184,.16);border-radius:999px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-scroll::-webkit-scrollbar-thumb:hover,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-scroll::-webkit-scrollbar-thumb:hover{background:rgba(148,163,184,.42)}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-scroll::-webkit-scrollbar-track,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-scroll::-webkit-scrollbar-track{background:transparent}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-current,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-current{flex-direction:column;align-items:stretch;gap:6px;margin-bottom:8px;padding:8px 8px;background:rgba(9,14,26,.72);border-color:rgba(148,163,184,.24)}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-identity-col,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-identity-col{flex:0 0 auto;width:100%}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-affection,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-affection{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;width:100%;flex:0 0 auto;padding:4px 4px;background:rgba(15,23,42,.68)}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-meter,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-meter{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-items:center;gap:3px 2px;padding:5px 5px;min-width:0;border-radius:7px;background:rgba(11,17,32,.56);border:1px solid rgba(148,163,184,.14);white-space:nowrap}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-meter-label,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-meter-label{grid-column:1;grid-row:1;font-size:10px;line-height:1.2;color:#94a3b8;min-width:0;overflow:hidden;text-overflow:ellipsis}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-meter .ks-micro-edit-btn,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-meter .custom-ks-micro-edit-btn,.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-meter [data-ks-micro-edit],.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-meter [data-ks-micro-edit]{grid-column:2;grid-row:1;padding:0 4px;font-size:10px;line-height:1.25}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-meter-val,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-meter-val{grid-column:1/-1;grid-row:2;font-size:10.5px;line-height:1.25;flex-wrap:wrap;row-gap:1px;column-gap:3px;min-width:0;overflow-wrap:anywhere}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-affection-stage,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-affection-stage{font-size:9.5px;line-height:1.2;color:#cbd5e1}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-player-hero,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-player-hero{flex-wrap:wrap;gap:8px}\n.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-section,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-section{background:rgba(9,14,26,.72);border-color:rgba(148,163,184,.22)}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] [data-field=\"portrait\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] [data-field=\"portrait\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] [data-field=\"portraitPrev\"]:not([data-ks-portrait-fit=\"feathered-contain\"]){object-fit:cover;object-position:50% 8%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-role-mobile-hero,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-role-mobile-hero,.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"],.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"]{display:flex;align-items:flex-end;justify-content:flex-end;position:relative;height:204px;min-height:196px;padding:8px;background:transparent;pointer-events:auto;cursor:zoom-in}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-tab=\"roles\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-tab=\"roles\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-status-portrait-scrim{background:linear-gradient(180deg,rgba(8,12,24,.18) 0%,rgba(8,12,24,.03) 24%,rgba(8,12,24,.12) 44%,rgba(8,12,24,.78) 62%,rgba(8,12,24,.94) 100%);box-shadow:inset 0 0 36px 2px rgba(5,8,16,.20)}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-field=\"roleContent\"],.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-field=\"roleContent\"]{position:relative;margin:0;padding:10px 8px 8px;border-radius:12px;border:1px solid rgba(148,163,184,.16);background:linear-gradient(180deg,rgba(9,14,26,.82) 0%,rgba(11,17,32,.92) 32px,rgba(11,17,32,.95) 100%)}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] .ks-variant-stage-dock,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] .custom-ks-variant-stage-dock{display:none!important}\n.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] .ks-variant-popover,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"true\"] .custom-ks-variant-popover{left:8px;right:8px;top:8px;bottom:auto;width:auto;max-height:calc(100% - 58px)}\n.ks-status-root .ks-status-ui-restore{display:none;position:relative;z-index:5;margin:0}\n.ks-status-root .ks-status-art-zoom{display:none;position:relative;z-index:5;margin:0}\n.ks-status-root[data-ui-visible=\"false\"],.custom-ks-status-root[data-ui-visible=\"false\"]{min-height:480px;background:radial-gradient(circle at 50% 35%,rgba(30,41,59,.92) 0%,rgba(11,17,32,.98) 65%,#070b14 100%)}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-stage-body,.ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"],.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-stage-body,.custom-ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"]{min-height:480px}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-portrait-stage,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-portrait-stage,.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitStage\"],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitStage\"]{pointer-events:auto;cursor:zoom-in}\n.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;margin:0;inset:0;padding:12px 0;opacity:1;-webkit-mask-image:none;mask-image:none}\n.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-crop],.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-fit],.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-kind],.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitPrev\"],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-crop],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-fit],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portrait\"][data-ks-portrait-kind],.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitPrev\"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;margin:0;inset:0;padding:12px 0;-webkit-mask-image:none;mask-image:none}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-portrait-scrim,.ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"false\"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode=\"cinema-wide\"][data-ui-visible=\"false\"] .custom-ks-status-portrait-scrim,.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"false\"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ui-visible=\"false\"] .custom-ks-status-portrait-scrim{opacity:0}\n.ks-status-root[data-ui-visible=\"false\"] .ks-role-mobile-hero,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-role-mobile-hero,.ks-status-root[data-ui-visible=\"false\"] [data-ks-mobile-hero=\"1\"],.custom-ks-status-root[data-ui-visible=\"false\"] [data-ks-mobile-hero=\"1\"]{display:none!important}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-portrait-zoom-hint,.ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitZoomHint\"],.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-portrait-zoom-hint,.custom-ks-status-root[data-ui-visible=\"false\"] [data-field=\"portraitZoomHint\"]{display:none!important;opacity:0!important;pointer-events:none!important}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-topbar,.ks-status-root[data-ui-visible=\"false\"] .ks-status-scroll,.ks-status-root[data-ui-visible=\"false\"] .ks-status-footer,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-topbar,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-scroll,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-footer{display:none}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-art-controls,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-art-controls{display:flex}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-ui-restore{display:inline-flex}\n.ks-status-root[data-ui-visible=\"false\"] .ks-status-art-zoom{display:inline-flex}\n.ks-status-root[data-ui-visible=\"false\"] .ks-variant-stage-dock,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-variant-stage-dock{bottom:10px;right:10px;max-width:calc(100% - 20px);opacity:.86}\n.ks-status-root[data-ui-visible=\"false\"] .ks-variant-popover,.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-variant-popover{right:10px;bottom:48px;width:min(300px,calc(100% - 20px));max-height:calc(100% - 64px)}\n.ks-status-root[data-collapsed=\"true\"] .ks-status-stage-body,.ks-status-root[data-collapsed=\"true\"] .ks-status-scroll,.ks-status-root[data-collapsed=\"true\"] .ks-status-footer,.custom-ks-status-root[data-collapsed=\"true\"] .custom-ks-status-stage-body,.custom-ks-status-root[data-collapsed=\"true\"] .custom-ks-status-scroll,.custom-ks-status-root[data-collapsed=\"true\"] .custom-ks-status-footer{display:none}\n.ks-status-root[data-ks-readonly=\"true\"] .ks-micro-edit-btn,.ks-status-root[data-ks-readonly=\"true\"] [data-ks-micro-edit],.ks-status-root[data-ks-readonly=\"true\"] [data-ks-item-action],.ks-status-root[data-ks-readonly=\"true\"] .ks-inv-gift-btn,.ks-status-root[data-ks-readonly=\"true\"] .ks-asset-toggle-btn,.ks-status-root[data-ks-readonly=\"true\"] .ks-asset-settle-btn,.ks-status-root[data-ks-readonly=\"true\"] [data-ks-action=\"settle-assets\"],.ks-status-root[data-ks-readonly=\"true\"] [data-ks-asset-action],.ks-status-root[data-ks-readonly=\"true\"] [data-ks-form-target]{opacity:.42;cursor:not-allowed;filter:grayscale(.45)}\n.ks-status-tab.is-active,.ks-status-tab[aria-selected=\"true\"]{border-color:#38bdf8;background:rgba(56,189,248,.18);color:#f0f9ff}\n.ks-inv-chip.is-active,.ks-inv-chip[aria-pressed=\"true\"]{border-color:#38bdf8;background:rgba(56,189,248,.22);color:#f0f9ff;font-weight:600}\n.ks-inv-star-btn.is-active,.ks-inv-star-btn[aria-pressed=\"true\"],.ks-status-root [data-ks-item-action=\"toggle-star\"][aria-pressed=\"true\"]{border-color:rgba(251,191,36,.72);background:rgba(245,158,11,.22);color:#fde68a;font-weight:700}\n.ks-inv-equip-btn.is-active,.ks-inv-equip-btn[aria-pressed=\"true\"],.ks-status-root [data-ks-item-action=\"toggle-equip\"][aria-pressed=\"true\"]{border-color:rgba(52,211,153,.65);background:rgba(16,185,129,.22);color:#6ee7b7;font-weight:700}\n@media (hover:none){.ks-status-avatar-zoom-hint{opacity:.78}}\n@media (max-width:720px){.ks-role-hero-pill,.custom-ks-role-hero-pill,.ks-variant-capsule,.custom-ks-variant-capsule,.ks-variant-mask-btn,.custom-ks-variant-mask-btn,.ks-variant-popover,.custom-ks-variant-popover{backdrop-filter:none;-webkit-backdrop-filter:none}.ks-role-hero-pill,.custom-ks-role-hero-pill{background:rgba(9,14,26,.76)}.ks-variant-popover,.custom-ks-variant-popover{background:rgba(9,14,26,.97)}.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-topbar,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-topbar,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-footer,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-footer,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-section,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-section{backdrop-filter:none;-webkit-backdrop-filter:none}.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-section,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-section,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-current,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-current,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-detail,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-detail,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-quote,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-quote,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-affection,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-affection,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-status-attitude,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-status-attitude,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-inv-item,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-inv-item,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-asset-card,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-asset-card,.ks-status-root[data-ks-has-portrait=\"true\"] .ks-portfolio-summary,.ks-status-root[data-ks-has-custom-bg=\"true\"] .ks-portfolio-summary{background:rgba(11,17,32,.82)}}\n@media (max-width:640px){.ks-lightbox-filmstrip,.custom-ks-lightbox-filmstrip{padding:6px 8px 8px}.ks-lightbox-thumb,.custom-ks-lightbox-thumb{width:64px}.ks-lightbox-thumb-media,.custom-ks-lightbox-thumb-media{height:54px}.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-kind=\"standing\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-kind=\"standing\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portrait\"][data-ks-portrait-kind=\"standing\"]:not([data-ks-portrait-fit=\"feathered-contain\"]),.custom-ks-status-root[data-ui-visible=\"true\"] [data-field=\"portraitPrev\"][data-ks-portrait-kind=\"standing\"]:not([data-ks-portrait-fit=\"feathered-contain\"]){object-fit:cover;object-position:50% 8%;width:100%;height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}.ks-status-root[data-ui-visible=\"false\"],.custom-ks-status-root[data-ui-visible=\"false\"],.ks-status-root[data-ui-visible=\"false\"] .ks-status-stage-body,.ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"],.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-stage-body,.custom-ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"]{min-height:380px}}\n@media (max-width:600px){.ks-status-pin{display:none}}\n@media (max-width:480px){.ks-role-mobile-hero-actions,.custom-ks-role-mobile-hero-actions{flex-wrap:nowrap;gap:3px;max-width:calc(100% - 10px)}.ks-role-hero-pill,.custom-ks-role-hero-pill{flex:0 0 auto;padding:2px 5px;font-size:10px;height:21px;white-space:nowrap}.ks-variant-capsule--mobile,.custom-ks-variant-capsule--mobile{flex:0 0 auto}.ks-variant-capsule--mobile .ks-variant-nav-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-nav-btn{min-width:18px;height:21px;padding:0 3.5px;font-size:11px}.ks-variant-capsule--mobile .ks-variant-trigger-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-trigger-btn,.ks-variant-capsule--mobile .ks-variant-label-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-label-btn{height:21px;padding:0 3px;font-size:10px;max-width:56px}.ks-variant-capsule--mobile .ks-variant-counter,.custom-ks-variant-capsule--mobile .custom-ks-variant-counter{font-size:10px}.ks-variant-mask-btn,.custom-ks-variant-mask-btn{flex:0 0 auto;padding:2px 5px;font-size:10px;height:21px;white-space:nowrap}.ks-variant-grid,.custom-ks-variant-grid{grid-template-columns:minmax(0,1fr)}.ks-status-root[data-ui-visible=\"false\"],.ks-status-root[data-ui-visible=\"false\"] .ks-status-stage-body,.ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"],.custom-ks-status-root[data-ui-visible=\"false\"],.custom-ks-status-root[data-ui-visible=\"false\"] .custom-ks-status-stage-body,.custom-ks-status-root[data-ui-visible=\"false\"] [data-ks-stage-body=\"1\"]{min-height:380px}.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]),.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]){max-height:calc(100vh - 210px);max-height:calc(100dvh - 210px);display:flex;flex-direction:column;overflow:hidden}.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .ks-status-topbar,.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .custom-ks-status-topbar{flex:0 0 auto}.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .ks-status-stage-body,.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) [data-ks-stage-body=\"1\"],.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .custom-ks-status-stage-body,.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) [data-ks-stage-body=\"1\"]{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .ks-status-scroll,.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .custom-ks-status-scroll{flex:1 1 auto;min-height:0;max-height:none;overflow-y:auto;padding:7px 9px}.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .ks-status-footer,.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]) .custom-ks-status-footer{flex:0 0 auto}.ks-status-topbar,.custom-ks-status-topbar{padding:6px 8px;gap:4px}.ks-status-location-wrap,.custom-ks-status-location-wrap{flex-wrap:nowrap;width:100%;gap:5px;overflow:hidden}.ks-status-world-tag,.custom-ks-status-world-tag{flex:0 0 auto;white-space:nowrap}.ks-status-location-pair,.custom-ks-status-location-pair{flex:1 1 auto;min-width:0;overflow:hidden}.ks-status-location,.custom-ks-status-location{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;word-break:normal;overflow-wrap:normal}.ks-status-world-meta,.custom-ks-status-world-meta{width:100%;gap:4px 6px}.ks-status-time-wrap,.custom-ks-status-time-wrap{flex:1 1 0%;min-width:0;overflow:hidden}.ks-status-time,.custom-ks-status-time{min-width:0;flex:0 1 auto;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px}.ks-status-mode,.custom-ks-status-mode{flex:0 0 auto;white-space:nowrap}.ks-status-quick-actions,.custom-ks-status-quick-actions{flex:0 0 100%;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;width:100%;gap:4px;padding:0 16px 1px 0;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 14px),transparent 100%);mask-image:linear-gradient(to right,#000 calc(100% - 14px),transparent 100%)}.ks-status-quick-actions .ks-status-quick-button,.custom-ks-status-quick-actions .custom-ks-status-quick-button{flex:0 0 auto;white-space:nowrap;padding:3px 6px;font-size:11px}.ks-status-player-hero{flex-direction:column;align-items:center;gap:8px}.ks-status-player-hero .ks-status-detail-grid{width:100%}.ks-status-player-portrait-box{width:76px;height:100px}.ks-status-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.ks-status-quick-button{padding:3px 6px;font-size:11px}.ks-status-role{font-size:10.5px;padding:1px 6px}}\n@media (max-width:400px){.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-role-mobile-hero,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-role-mobile-hero,.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"],.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"]{height:192px;min-height:186px}.ks-status-footer{padding:6px 6px;gap:4px}.ks-status-tab{padding:4px 3px;font-size:11px;gap:2px}.ks-inv-chip{padding:3px 7px;font-size:11px}.ks-asset-card{padding:7px 8px;gap:6px}.ks-asset-toggle-btn,.ks-inv-gift-btn{padding:3px 6px;font-size:11px}}\n@media (max-width:420px){.ks-status-current,.custom-ks-status-current{padding:7px 8px;gap:7px}.ks-status-affection,.custom-ks-status-affection{padding:5px 7px;gap:3px}.ks-status-meter,.custom-ks-status-meter,.ks-status-meter-row,.custom-ks-status-meter-row{grid-template-columns:38px minmax(0,1fr) 24px;gap:4px;font-size:11px}.ks-status-meter-label,.custom-ks-status-meter-label{font-size:11px}.ks-status-meter-val,.custom-ks-status-meter-val{min-width:0;padding-right:2px;font-size:11px;line-height:1.3;gap:2px 4px;white-space:normal;overflow-wrap:anywhere}.ks-status-meter-val strong,.custom-ks-status-meter-val strong{white-space:normal;min-width:0;overflow-wrap:anywhere;word-break:break-word}.ks-status-affection-stage,.custom-ks-status-affection-stage{font-size:10px;line-height:1.25}.ks-status-meter .ks-micro-edit-btn,.custom-ks-status-meter .custom-ks-micro-edit-btn,.ks-status-meter-row .ks-micro-edit-btn,.custom-ks-status-meter-row .custom-ks-micro-edit-btn{padding:1px 5px;font-size:10.5px}}\n@media (max-width:380px),(max-width:420px) and (max-height:830px){.ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]),.custom-ks-status-root:not([data-collapsed=\"true\"]):not([data-ui-visible=\"false\"]){max-height:calc(100vh - 274px);max-height:calc(100dvh - 274px);margin:4px 0}}\n@media (max-width:380px){.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .ks-role-mobile-hero,.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] .custom-ks-role-mobile-hero,.ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"],.custom-ks-status-root[data-ks-stage-mode=\"mobile-hero\"][data-ks-has-portrait=\"true\"][data-ui-visible=\"true\"] [data-ks-mobile-hero=\"1\"]{height:176px;min-height:170px;padding:6px 5px}}\n@media (prefers-reduced-motion:reduce){.ks-status-portrait-image,.custom-ks-status-portrait-image,.ks-portrait-layer-prev,.custom-ks-portrait-layer-prev,.ks-portrait-layer-curr,.custom-ks-portrait-layer-curr,.ks-status-portrait-scrim,.custom-ks-status-portrait-scrim,.ks-status-zoom-hint,.ks-status-player-portrait-box,[data-field=\"portraitStage\"]::before,.ks-lightbox-thumb,.custom-ks-lightbox-thumb,.ks-status-safe-btn,.custom-ks-status-safe-btn,.ks-variant-mask-btn,.custom-ks-variant-mask-btn{transition:none!important}}\n</style>\n";

  // =========================================================================
  // 0. Hot-Reload Guard & Safe Runtime Fallbacks
  // =========================================================================
  if (HOST.__KS_CONSOLE__ && typeof HOST.__KS_CONSOLE__.destroy === 'function') {
    try { HOST.__KS_CONSOLE__.destroy(); } catch {}
  }

  const KS_CONSOLE_VERSION = '0.4.1';
  const STAGE_MOBILE_VIEWPORT_BREAKPOINT = 720;
  const STAGE_WIDE_MIN_CONTAINER = 480;
  const STAGE_WIDE_BREAKPOINT = STAGE_MOBILE_VIEWPORT_BREAKPOINT;
  const PLAYER_VISUAL_KEY = '__KS_PLAYER__';
  const STORAGE_PREFIX = 'kinder-surprise:';
  const SETTINGS_KEY = `${STORAGE_PREFIX}console:v1`;
  const VISUAL_CONFIG_KEY = `${STORAGE_PREFIX}visuals:v1`;
  const VISUAL_LOCAL_INDEX_KEY = `${STORAGE_PREFIX}visuals-local:v1`;
  const WB_CTRL_KEY = `${STORAGE_PREFIX}wb-ctrl:v1`;
  const PLOT_BACKUP_KEY = `${STORAGE_PREFIX}plot-backup:v1`;
  const TRANS_PROMPT_KEY = `${STORAGE_PREFIX}trans-prompt:v1`;
  const SAFE_MODE_STORAGE_KEY = `${STORAGE_PREFIX}safe-mode:v1`;
  const TRANS_PROMPT_INJECT_ID = '_ks_trans_prompt';
  const PENDING_CLIMAX_PREFIX = '高潮事件::';
  const PENDING_CHAR_EVENT_PREFIX = '角色事件::';
  const PENDING_SYNC_PREFIX = '终端同步::';
  const LEDGER_MAX_ENTRIES = 60;
  const VISUAL_IDB_NAME = 'ks_custom_visuals_db_v1';
  const VISUAL_IDB_STORE = 'images';

  const STYLE_ID = 'ks-console-style';
  const OVERLAY_ID = 'ks-console-overlay';
  const LIGHTBOX_ID = 'ks-lightbox-overlay';
  const POPOVER_ID = 'ks-micro-edit-popover';
  const REGEX_TOAST_ID = 'ks-regex-hint-toast';
  const STATUS_ROOT_SELECTOR = '[data-ks-status="1"], .ks-status-root, .custom-ks-status-root';

  const ATTITUDE_FORMAT_RE = /^称呼：[^；\n]+；语气：[^；\n]+；行为：[^；\n]+；边界：[^；\n]+；变化原因：[^；\n]+$/;
  const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const AUTHOR_JARGON_RE = /(?:详略配对|单详条目|多马甲|前四幕严禁[^\s，。；（）]*|后期登基[^\s，。；（）]*|Route\s*A|双子严格互斥|5★限定|5★|4★|前瞻席位|燃烧属性谐振输出[^\s，。；（）]*)/gi;
  const SPOILER_CODENAME_RE = /(?:蝼蚁的复仇|前期公开身份|后期登基|暗影庭园盟主|前四幕严禁)/;
  const STABLE_CHAR_ID_RE = /^[A-Z]{2,6}-CHAR-[A-Z0-9-]+$/;
  const SPOILER_ROLE_TAGS = new Set(['凶手', '幕后黑手', '详略配对', '单详条目', '多马甲', '前瞻席位', '5★限定', '5★', '4★', '教团', '暗影庭园盟主']);
  const MASKED_EXT_KEY_RE = /(?:动机身份|稀有度|凶手|5★|限定|流亡|阶段差异|表里身份|隐藏身份|真实身份|前世身份|再旅者来源|幕后身份)/;
  const MASKED_SPOILER_TEXT_RE = /(?:凶手|5★|限定|石中流火之谜|觉醒形态|红蔷薇.{0,12}(?:雨夜|桥头|照看|线人|接头|暗中|放行|幕后|旧事|庇护|资助)|(?:雨夜|桥头|照看|暗中|放行|幕后|庇护|资助).{0,12}红蔷薇|蝼蚁|灰姑娘|UVW|沃什|活体实验|活体提银|砾区工厂|双子禁忌手术|编号666|666态|666号|666编号|664号|665号|559号|后期入庭后|入庭后|后期流亡|前四幕严禁|暗影亲授|弑父|穿透父王|阶段差异|赐予新生|拯救王国|至高救赎者|暗影大人|宗教般的感恩|截至第6卷|菲兹真实身份|菲兹就是希露菲|实为希露菲|青梅竹马希露菲|白发希露菲|婚后正妻|老鲁迪|未来日记|人神使徒|人神阴谋|贝卡利特战死|再旅者前世|泰拉前世|源石本体真相|终盘反转|跨作真相|未揭晓秘密|严禁提前剧透|前期严禁剧透|严禁提前点破|严禁提前揭晓|严禁提前泄密)/;
  const SYLPHY_CH4_SPOILER_RE = /(?:希露菲叶特|希露菲|青梅竹马|绿发|草绿色|幼年期|幼年鲁迪|童年鲁迪|布耶纳村|鲁迪的童年玩伴|童年救赎者|一生挚爱|旧识身份|菲兹伪装期|伪装期|居家期|绿扣短披肩|正妻|婚后|婚宴|成婚|夫人|妻子|女扮男装|实为女性|真实身份|亲祖母|血缘关系|女儿露西|与鲁迪相认|相认成婚|接纳进家门|同袍姐妹|大家庭秩序|阿斯拉王位战|卸任专职护卫|回归家庭|与鲁迪乌斯同岁|严禁提前点破|严禁提前揭晓)/;
  const NANAHOSHI_PRE5_SPOILER_RE = /(?:七星静香|日本高中生|日本穿越者|日本人身份|转移事件真相|召唤真相|日语|异界同乡|同乡互助|东亚少女|摘下面具时|杜莱病|干枯症|篠原秋人|黑木诚司|现代塑料水瓶|时间停滞沉睡|人神与轮回|希露菲叶特|希露菲)/;
  const MASKED_UNLOCK_LABEL = '随剧情推进解锁';
  const DANGLING_CONJUNCTION_RE = /^[，,、；;：:\s]*(?:却|但|但是|然而|不过|并且|而且|且)[，,、\s]*/;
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
    const defaultWorld = {
      id: 'silver-palace',
      name: '白银之城',
      shortName: '白银之城',
      version: '白银之城 / 公测 1.0',
      tagline: '维多利亚幻想推理都市沙盒',
      terminalTitle: '白银讯机',
      themeColor: '#60a5fa',
      accentColor: '#c084fc',
      defaultChapter: 2,
      maxChapters: 3,
      defaultLocation: { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' },
      defaultTime: '菲莉亚娜3年 · 秋 09:00',
      chapters: [
        {
          num: 1,
          id: 'SP-C01',
          title: '序章 · 浮行之宫授勋遇袭案',
          wbId: 200,
          defaultLocation: { id: 'SP-LOC-001', name: '白银城-浮行之宫-授勋大厅' },
          defaultTime: '三年前 · 浮行之宫授勋日 19:30',
          summary: '在浮行之宫授勋大厅的遇袭风波中稳住局势，护送同伴脱险并查明首批线索。',
        },
        {
          num: 2,
          id: 'SP-C02',
          title: '第一章 · 焚尽灰姑娘',
          wbId: 201,
          defaultLocation: { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' },
          defaultTime: '菲莉亚娜3年 · 秋 09:00',
          summary: '以莫格街数探事务所为起点，查清“灰姑娘”奇案并追查白银城异象脉络。',
        },
      ],
      currency: {
        primaryName: '盎司',
        primarySymbol: 'Oz',
        primaryCreditRate: 2,
        allowDecimal: false,
        specialCurrencies: [
          { id: 'cross_beacon', name: '跨界信标', defaultAmount: 10, creditRate: 1000, allowDecimal: false },
        ],
      },
      walletAppName: '爵区银库账簿',
      assetPageConfig: {
        title: '爵区地产、商铺与载具',
        subtitle: '白银城名下不动产、公司证券与蒸汽座驾台账',
        categories: ['事务所与爵区地产', '商铺与公司证券', '蒸汽与银马载具'],
      },
      statusBarConfig: { showBondAffinity: false },
      characters: {},
    };
    return {
      meta: {
        cardName: 'KinderSurprise',
        version: '0.4.1',
        worldbookName: 'KinderSurprise',
        namespace: 'ks',
        defaultWorldId: 'silver-palace',
        terminalTitleFallback: '通讯终端',
        gachaAppTitle: '跨界结缘',
        defaultCurrencyName: '货币',
        defaultGachaTokenName: '跨界信标',
        defaultMoney: 1500,
      },
      economyBenchmark: {
        id: 'standard_credit',
        name: '标准信用点',
        symbol: '◈',
        allowDecimal: true,
        maxDecimals: 4,
        crossBeaconCredits: 1000,
        benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
      },
      worlds: { 'silver-palace': defaultWorld },
      worldList: [defaultWorld],
      characters: {},
      currencies: {
        byId: {
          cross_beacon: { id: 'cross_beacon', name: '跨界信标', defaultAmount: 10, creditRate: 1000, allowDecimal: false },
        },
      },
      affectionStages: DEFAULT_AFFECTION_STAGES,
      trustStages: DEFAULT_TRUST_STAGES,
      desireStages: DEFAULT_DESIRE_STAGES,
    };
  }

  const MINIMAL_FALLBACK_REGISTRY = createMinimalFallbackRegistry();

  function isAuthoritativeRegistry(reg) {
    return Boolean(
      reg
      && typeof reg === 'object'
      && Array.isArray(reg.worldList)
      && reg.worldList.length > 0
      && reg.worlds
      && typeof reg.worlds === 'object'
    );
  }

  function getLiveRegistry() {
    if (isAuthoritativeRegistry(HOST.__KS_REGISTRY__)) return HOST.__KS_REGISTRY__;
    if (isAuthoritativeRegistry(globalThis.__KS_REGISTRY__)) return globalThis.__KS_REGISTRY__;
    return MINIMAL_FALLBACK_REGISTRY;
  }

  // Stage 3 single-source registry deduplication: transparent Proxy over getLiveRegistry();
  // NEVER writes MINIMAL_FALLBACK_REGISTRY back to HOST.__KS_REGISTRY__!
  const REG = new Proxy({}, {
    get(_target, prop) {
      const live = getLiveRegistry();
      const val = live[prop];
      return typeof val === 'function' ? val.bind(live) : val;
    },
    has(_target, prop) {
      return prop in getLiveRegistry();
    },
    ownKeys() {
      return Reflect.ownKeys(getLiveRegistry());
    },
    getOwnPropertyDescriptor(_target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(getLiveRegistry(), prop);
      return desc ? { ...desc, configurable: true } : undefined;
    },
  });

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

  function clearTrackedTimeout(id) {
    if (!id) return;
    activeTimers.delete(id);
    const clearT = typeof HOST.clearTimeout === 'function' ? HOST.clearTimeout.bind(HOST) : clearTimeout;
    try { clearT(id); } catch {}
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

  function parsePositiveChapterNum(raw) {
    if (raw === null || raw === undefined || raw === '') return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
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

  let chatEpoch = 0;
  let bridgeReleased = false;
  let localMutationQueue = Promise.resolve();
  let ephemeralChatState = { transPrompt: null, plotBackup: null, stickyQueue: {} };

  function resolveChatId() {
    const ctx = liveContext();
    if (!ctx || typeof ctx !== 'object') return '';
    const meta = ctx.chatMetadata ?? ctx.chat_metadata;
    const raw = meta?.chat_id
      ?? meta?.chatId
      ?? meta?.file_name
      ?? meta?.fileName
      ?? ctx.chatId
      ?? ctx.chat_id
      ?? (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '')
      ?? '';
    return safeText(raw).trim();
  }

  function currentChatKey() {
    return resolveChatId();
  }

  function runSerializedMvuMutation(fn) {
    if (typeof enqueueKsMvuMutation === 'function') {
      return enqueueKsMvuMutation(fn, HOST);
    }
    if (typeof mvuBridge?.enqueueMutation === 'function') {
      return mvuBridge.enqueueMutation(fn);
    }
    const run = localMutationQueue.then(() => fn());
    localMutationQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  function withButtonLock(btn, asyncFn) {
    return async ev => {
      if (btn) {
        if (btn.dataset?.ksBusy === '1' || btn.disabled) return;
        if (btn.dataset) btn.dataset.ksBusy = '1';
        btn.disabled = true;
      }
      try {
        return await asyncFn(ev);
      } finally {
        if (btn) {
          if (btn.dataset) delete btn.dataset.ksBusy;
          const keepDisabled = btn.getAttribute?.('aria-disabled') === 'true'
            && Boolean(findAncestor(btn, n => readDataAttr(n, 'data-ks-readonly', 'ksReadonly') === 'true'));
          btn.disabled = keepDisabled;
        }
      }
    };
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
    const defaultId = safeText(REG?.meta?.defaultWorldId || '').trim();
    if (defaultId && worlds[defaultId]) return worlds[defaultId];
    const list = Array.isArray(REG.worldList) && REG.worldList.length ? REG.worldList : Object.values(worlds);
    return list[0] || createMinimalFallbackRegistry().worlds['silver-palace'];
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
    const fallbackName = safeText(REG?.meta?.defaultCurrencyName, '货币');
    return {
      primaryName: safeText(cur.primaryName, fallbackName),
      primarySymbol: safeText(cur.primarySymbol, ''),
      specialCurrencies: specials,
      specialMap,
    };
  }

  function getPrimaryCurrencyName(state = null) {
    const st = state || currentState();
    return getWorldCurrencyConfig(st?.世界?.作品ID).primaryName;
  }

  function createDefaultStatData(workId = '') {
    const world = getWorldEntry(workId);
    const preferredChNum = Math.max(1, Math.round(Number(world.defaultChapter) || 1));
    const defaultCh = (Array.isArray(world.chapters)
      ? (world.chapters.find(c => Number(c?.num) === preferredChNum) || world.chapters[0])
      : null) || {
      num: preferredChNum,
      id: 'SP-C02',
      title: '第一章 · 焚尽灰姑娘',
      defaultLocation: world.defaultLocation || { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' },
      defaultTime: world.defaultTime || '菲莉亚娜3年 · 秋 09:00',
    };
    const multiCurrencyDefaults = {};
    const curCfg = getWorldCurrencyConfig(world.id);
    curCfg.specialCurrencies.forEach(c => {
      if (c?.id) multiCurrencyDefaults[c.id] = Number(c.defaultAmount) || 0;
    });
    if (multiCurrencyDefaults.cross_beacon === undefined) {
      multiCurrencyDefaults.cross_beacon = 10;
    }
    const locObj = defaultCh.defaultLocation || world.defaultLocation || { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' };
    const resolvedTime = defaultCh.defaultTime || world.defaultTime || '菲莉亚娜3年 · 秋 09:00';
    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: safeText(REG?.meta?.version, KS_CONSOLE_VERSION),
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
        小版本: world.version || `${world.name} / v0.2`,
        章节号: Number(defaultCh.num) || preferredChNum,
        章节名: defaultCh.title || '第一章',
        地点: { id: locObj.id || '', 显示名: locObj.name || '未记录地点' },
        时间点: resolvedTime,
        模式: '主线',
      },
      剧情状态: {
        长期目标: defaultCh.summary || '探索当前世界并推进主线',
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
        标准信用点: 0,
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
        关键事件承担者: '原著主角与玩家共同推进',
        已发生世界线变化: {},
        排除角色ID列表: [],
        排除后主线交接策略: '平滑交棒',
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
    const rawSwipe = msg.swipe_id;
    const swipe = (rawSwipe !== undefined && rawSwipe !== null && rawSwipe !== '' && Number.isInteger(Number(rawSwipe)) && Number(rawSwipe) >= 0)
      ? Number(rawSwipe)
      : 0;
    const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
    if (slot?.stat_data && typeof slot.stat_data === 'object' && Object.keys(slot.stat_data).length > 0) {
      return slot.stat_data;
    }
    return null;
  }

  function findFloorStatDataBefore(floorIdx) {
    if (!Number.isInteger(floorIdx) || floorIdx <= 0) return null;
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const start = Math.min(floorIdx - 1, chat.length - 1);
    for (let i = start; i >= 0; i--) {
      if (chat[i]?.is_system) continue;
      const st = readFloorStatData(i);
      if (st) return st;
    }
    return null;
  }

  function hasUpdateVariableTag(messageText) {
    const text = safeText(messageText);
    if (!text) return false;
    return /<\s*update(?:variable)?\b/i.test(text);
  }

  function isAwaitingMvuVariableUpdate(floorIdx = resolveLatestAiFloorIndex()) {
    if (!Number.isInteger(floorIdx) || floorIdx < 0) return false;
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const msg = chat[floorIdx];
    if (!msg || msg.is_user || msg.is_system) return false;
    const dedupChatKey = resolveChatId() || '__ephemeral__';
    const floorKey = `${dedupChatKey}::${floorIdx}`;
    if (isMvuFloorInFlight(floorKey)) return true;
    if (mvuUpdatedFloorKeys.has(floorKey)) return false;
    const rawSwipe = msg.swipe_id;
    const swipe = (rawSwipe !== undefined && rawSwipe !== null && rawSwipe !== '' && Number.isInteger(Number(rawSwipe)) && Number(rawSwipe) >= 0)
      ? Number(rawSwipe)
      : 0;
    const rawMes = safeText(msg.mes || (Array.isArray(msg.swipes) ? msg.swipes[swipe] : ''));
    if (!hasUpdateVariableTag(rawMes)) return false;
    const floorStat = readFloorStatData(floorIdx);
    if (!floorStat) return true;
    // #A-DIAG Accomplice #1: [Prompt Template] clones previous message variables into chat[floorIdx]
    // BEFORE GENERATION_ENDED & MagVarUpdate run! Treat an unmodified clone on an un-updated
    // <UpdateVariable> floor as still awaiting MVU so 900ms fallback/backfill never writes stale data.
    const prevFloorStat = findFloorStatDataBefore(floorIdx) || preTurnStatSnapshot;
    if (prevFloorStat && !isStatDifferent(floorStat, prevFloorStat)) return true;
    return false;
  }

  function stampNowIso() {
    try { return new Date().toISOString(); } catch { return ''; }
  }

  let lastCommittedStatData = null;

  function findPreviousFloorStatData() {
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const mvu = HOST.Mvu || globalThis.Mvu || null;
    let foundLatest = false;
    for (let i = chat.length - 1; i >= 0; i--) {
      const msg = chat[i];
      if (!msg || msg.is_system) continue;
      let stat = null;
      const swipe = Number(msg.swipe_id ?? 0);
      const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
      if (slot?.stat_data && typeof slot.stat_data === 'object') {
        stat = slot.stat_data;
      } else if (mvu && typeof mvu.getMvuData === 'function') {
        try {
          const got = mvu.getMvuData({ type: 'message', message_id: i });
          if (got?.stat_data && typeof got.stat_data === 'object' && !got.__ksFallback) {
            stat = got.stat_data;
          }
        } catch {}
      }
      if (!stat) continue;
      if (!foundLatest) {
        foundLatest = true;
        continue;
      }
      return cloneJson(stat);
    }
    return lastCommittedStatData ? cloneJson(lastCommittedStatData) : null;
  }

  async function commitMvuChanges(mutator, opts = {}) {
    return runSerializedMvuMutation(async () => {
      if (destroyed) return { ok: false, skipped: true, reason: 'destroyed' };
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
      lastCommittedStatData = cloneJson(env.stat_data);
      dispatchHostEvent('ks:state-updated', { source: opts.source || 'console', stat_data: env.stat_data });
      return { ok: true, data: env };
    });
  }

  function isMainlineSpoilerGuarded(state) {
    const mode = safeText(state?.世界?.模式).trim();
    if (state?.控制?.自由模式 === true || mode === '自由模式') return false;
    if (state?.控制?.后日谈模式 === true || mode === '后日谈') return false;
    return true;
  }

  function sanitizeDisplayText(raw, fallback = '') {
    let text = safeText(raw)
      .replace(AUTHOR_JARGON_RE, '')
      .replace(/[（(]\s*[）)]/g, '')
      .replace(/\s*[·/|、，,]\s*(?=[·/|、，,]|$)/g, '')
      .replace(/^[·/|、，,\s]+|[·/|、，,\s]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (text && SPOILER_ROLE_TAGS.has(text)) text = '';
    if (text) {
      const parts = text.split(/[·/|、]+/).map(p => p.trim()).filter(p => p && !SPOILER_ROLE_TAGS.has(p));
      text = [...new Set(parts)].join(' · ');
    }
    return text || safeText(fallback).trim();
  }

  function formatChapterDisplay(chapterNum, chapterTitle) {
    const num = Math.max(1, Math.round(Number(chapterNum) || 1));
    const title = safeText(chapterTitle).trim();
    if (!title) return `第${num}章`;
    if (/^(?:序章|终章|尾声|间章|番外|第\s*[0-9一二三四五六七八九十百]+\s*[章卷幕回节])/.test(title)) {
      return title;
    }
    return `第${num}章 · ${title}`;
  }

  function formatAttitudeForDisplay(rawAttitude) {
    const text = safeText(rawAttitude).trim();
    if (!text) return '平淡观望';
    const cleanInWorld = s => safeText(s).replace(/玩家/g, '对方').trim();
    const segs = {};
    text.split(/[；;]/).forEach(part => {
      const m = part.trim().match(/^(称呼|语气|行为|边界|变化原因)\s*[：:]\s*(.+)$/);
      if (m) segs[m[1]] = m[2].trim();
    });
    if (segs.语气 || segs.行为 || segs.称呼) {
      const chunks = [];
      if (segs.语气) chunks.push(cleanInWorld(segs.语气.replace(/[。；，]+$/, '')));
      if (segs.行为) chunks.push(cleanInWorld(segs.行为.replace(/[。；，]+$/, '')));
      if (segs.称呼 && chunks.length < 2) chunks.push(`称呼：${cleanInWorld(segs.称呼.replace(/[。；，]+$/, ''))}`);
      const concise = chunks.filter(Boolean).join('；');
      if (concise) return concise.length > 110 ? `${concise.slice(0, 109)}…` : concise;
    }
    const stripped = cleanInWorld(text.replace(/[；;]?\s*变化原因\s*[：:][\s\S]*$/, ''));
    return stripped || cleanInWorld(text);
  }

  function collectMergedRawForms(charId, rec = null, profile = null) {
    const id = safeText(charId).trim();
    const regChar = id ? REG.characters?.[id] : null;
    const resolvedProfile = profile || (id ? parsedCharactersById.get(id) : null);
    const merged = [];
    const seen = new Set();
    const pushList = arr => {
      if (!Array.isArray(arr)) return;
      arr.forEach(item => {
        const clean = safeText(item).trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        merged.push(clean);
      });
    };
    pushList(regChar?.forms);
    pushList(resolvedProfile?.forms);
    pushList(rec?.可用形态);
    return merged;
  }

  function syncUnlockedCharacterFormsInPlace(stat) {
    if (!stat || typeof stat !== 'object' || !stat.角色状态 || typeof stat.角色状态 !== 'object') return false;
    let mutated = false;
    Object.entries(stat.角色状态).forEach(([charId, rec]) => {
      if (!isSafeKey(charId) || !rec || typeof rec !== 'object' || Array.isArray(rec)) return;
      const profile = parsedCharactersById.get(charId) || null;
      const regChar = REG.characters?.[charId] || null;
      const mergedRawForms = collectMergedRawForms(charId, rec, profile);
      if (!mergedRawForms.length) return;
      const fallbackCur = safeText(rec.当前形态 || profile?.defaultForm || regChar?.defaultForm || '').trim();
      const unlockedForms = filterUnlockedForms(charId, mergedRawForms, stat, fallbackCur);
      if (!unlockedForms.length) return;

      const prevForms = Array.isArray(rec.可用形态)
        ? rec.可用形态.map(f => safeText(f).trim()).filter(Boolean)
        : [];
      let nextForms = [];
      if (prevForms.length === 0) {
        nextForms = [...unlockedForms];
      } else {
        const seen = new Set();
        const pushUnique = f => {
          if (!f || seen.has(f)) return;
          seen.add(f);
          nextForms.push(f);
        };
        prevForms.forEach(pushUnique);
        unlockedForms.forEach(pushUnique);
      }
      if (
        nextForms.length !== prevForms.length
        || nextForms.some((f, idx) => f !== prevForms[idx])
      ) {
        rec.可用形态 = nextForms;
        mutated = true;
      }
      if (!safeText(rec.当前形态).trim()) {
        rec.当前形态 = unlockedForms[0] || mergedRawForms[0];
        mutated = true;
      }
      const nextMulti = unlockedForms.length > 1 || nextForms.length > 1;
      if (rec.多形态支持 !== nextMulti) {
        rec.多形态支持 = nextMulti;
        mutated = true;
      }
    });
    return mutated;
  }

  function filterUnlockedForms(charId, rawForms, state, currentForm = '') {
    const forms = Array.isArray(rawForms) ? rawForms.map(f => safeText(f).trim()).filter(Boolean) : [];
    if (forms.length <= 1) return forms;
    if (!isMainlineSpoilerGuarded(state)) return forms;
    const regChar = REG.characters?.[charId];
    const profile = parsedCharactersById.get(charId);
    const activeWorkId = safeText(state?.世界?.作品ID || '').trim();
    const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
    // Cross-world characters are not gated by the active world's mainline chapter progression
    if (activeWorkId && charWorkId && charWorkId !== activeWorkId) return forms;
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    const cur = safeText(currentForm).trim();

    // V030-UI-01 / P2-UX-30-01: During an active mainline disguise/spoiler-mask chapter
    // (e.g. Mushoku Ch4 Fitz hiding childhood Sylphy, Ch3-4 Nanahoshi White Mask, SP Ch1-2 Ashley),
    // restrict visible forms to a single disguised form so the form switcher stays hidden.
    if (isCharacterDisguiseMasked(charId, state)) {
      const byChMap = (regChar?.defaultFormByChapter && typeof regChar.defaultFormByChapter === 'object')
        ? regChar.defaultFormByChapter
        : (profile?.defaultFormByChapter && typeof profile.defaultFormByChapter === 'object' ? profile.defaultFormByChapter : null);
      const defaultByCh = byChMap
        ? safeText(byChMap[activeChapter] ?? byChMap[String(activeChapter)] ?? '').trim()
        : '';
      const maskedDefault = defaultByCh
        || resolveChapterOpeningDisplayName(charId, state, profile)
        || safeText(regChar?.defaultForm || profile?.defaultForm || forms[0]).trim();
      let chosen = '';
      if (defaultByCh && forms.includes(defaultByCh)) {
        chosen = defaultByCh;
      } else if (maskedDefault && forms.includes(maskedDefault)) {
        chosen = maskedDefault;
      } else if (cur && forms.includes(cur)) {
        chosen = cur;
      } else {
        chosen = maskedDefault || forms[0];
      }
      return chosen ? [chosen] : [forms[0]];
    }

    const unlockMap = (regChar?.formUnlockChapters && typeof regChar.formUnlockChapters === 'object')
      ? regChar.formUnlockChapters
      : (profile?.formUnlockChapters && typeof profile.formUnlockChapters === 'object' ? profile.formUnlockChapters : null);
    if (!unlockMap) return forms;
    const unlocked = forms.filter(f => {
      if (cur && f === cur) return true;
      const req = Number(unlockMap[f]);
      if (!Number.isFinite(req) || req <= 1) return true;
      return req <= activeChapter;
    });
    if (unlocked.length) return unlocked;
    const defForm = safeText(regChar?.defaultForm || profile?.defaultForm || forms[0]).trim();
    return defForm ? [defForm] : [forms[0]];
  }

  function resolveSpoilerSafeCodename(charId, rec, profile, state) {
    const regChar = REG.characters?.[charId];
    const guarded = isMainlineSpoilerGuarded(state);
    const pubCode = sanitizeDisplayText(regChar?.publicCodename || profile?.publicCodename || '');
    const rawRec = safeText(rec?.代号).trim();
    const rawProf = safeText(profile?.codename || regChar?.codename || '').trim();
    const unlockMap = regChar?.formUnlockChapters || profile?.formUnlockChapters || null;
    const activeWorkId = safeText(state?.世界?.作品ID || '').trim();
    const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    const isLockedFormName = val => {
      if (!guarded || !unlockMap || !val) return false;
      if (activeWorkId && charWorkId && charWorkId !== activeWorkId) return false;
      return Object.entries(unlockMap).some(([fName, ch]) => Number(ch) > activeChapter && val.includes(fName));
    };
    const isSpoiler = val => Boolean(val && (SPOILER_CODENAME_RE.test(val) || AUTHOR_JARGON_RE.test(val) || isLockedFormName(val)));
    if (guarded && pubCode) {
      if (!rawRec || isSpoiler(rawRec)) return pubCode;
    }
    if (rawRec && !isSpoiler(rawRec)) return sanitizeDisplayText(rawRec);
    if (pubCode) return pubCode;
    if (rawProf && !isSpoiler(rawProf)) return sanitizeDisplayText(rawProf);
    return '';
  }

  function resolveSpoilerSafeIdentityTag(charId, rec, profile, state) {
    const regChar = REG.characters?.[charId];
    const guarded = isMainlineSpoilerGuarded(state);
    const pubTag = sanitizeDisplayText(regChar?.publicIdentityTag || profile?.publicIdentityTag || '');
    const rawRec = safeText(rec?.身份标签).trim();
    const cleanRec = sanitizeDisplayText(rawRec);
    const cleanProf = sanitizeDisplayText(profile?.identityTag || regChar?.identityTag || '');
    const cleanFaction = sanitizeDisplayText(rec?.阵营 || profile?.faction || regChar?.faction || '');
    if (guarded && pubTag) {
      if (!cleanRec || cleanRec === '角色' || SPOILER_CODENAME_RE.test(rawRec) || AUTHOR_JARGON_RE.test(rawRec) || SPOILER_ROLE_TAGS.has(rawRec)) {
        return pubTag;
      }
    }
    return cleanRec || pubTag || cleanProf || cleanFaction || '同伴';
  }

  function isSafeSpotlightKeyword(kw) {
    const s = safeText(kw).trim();
    if (!s) return false;
    // Skip 1-char CJK (e.g. '努' matching '努力') & <=2-char ASCII (e.g. 'Nu' matching 'Number')
    if (/^[\u4e00-\u9fff]$/.test(s)) return false;
    if (/^[A-Za-z0-9_-]{1,2}$/.test(s)) return false;
    return s.length >= 2;
  }

  function isCharacterDisguiseMasked(roleId, statData = null) {
    const id = safeText(roleId).trim();
    if (!id) return false;
    const state = statData || currentState();
    if (!isMainlineSpoilerGuarded(state)) return false;
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));

    if (id === 'SP-CHAR-CINDERELLA-001' && activeWorkId === 'silver-palace' && activeChapter <= 2) return true;
    if (id === 'EIS-CHAR-ROSE-001' && activeWorkId === 'eminence-in-shadow' && activeChapter <= 2) return true;
    if (isSylphyChildhoodStage(id, state)) return false;
    if (isSylphyFitzGuarded(id, state)) return true;
    if (isNanahoshiMaskedStage(id, state)) return true;

    const regChar = REG.characters?.[id];
    const profile = parsedCharactersById.get(id);
    const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
    if (activeWorkId && charWorkId && charWorkId !== activeWorkId) return false;

    if (Array.isArray(regChar?.spoilerMaskChapters) && regChar.spoilerMaskChapters.includes(activeChapter)) {
      return true;
    }
    const maskUntilCh = parsePositiveChapterNum(regChar?.spoilerMaskUntilChapter);
    if (maskUntilCh > 0 && activeChapter <= maskUntilCh) {
      return true;
    }
    if (regChar?.openingMask === true || profile?.openingMask === true) {
      const untilCh = Number(
        regChar?.openingMaskUntilChapter
        || regChar?.spoilerMaskUntilChapter
        || profile?.openingMaskUntilChapter
        || 2,
      );
      if (activeChapter <= untilCh) return true;
    }
    return false;
  }

  function isCharacterSpoilerMasked(roleId, statData = null) {
    const id = safeText(roleId).trim();
    if (!id) return false;
    const state = statData || currentState();
    if (!isMainlineSpoilerGuarded(state)) return false;
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));

    if (id === 'SP-CHAR-CINDERELLA-001' && activeWorkId === 'silver-palace' && activeChapter <= 2) return true;
    if (id === 'EIS-CHAR-ROSE-001' && activeWorkId === 'eminence-in-shadow' && activeChapter <= 2) return true;
    if (id === 'MT-CHAR-SYLPHY-001' && activeWorkId === 'mushoku-tensei' && activeChapter <= 4) return true;

    const regChar = REG.characters?.[id];
    const profile = parsedCharactersById.get(id);
    const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
    if (activeWorkId && charWorkId && charWorkId !== activeWorkId) return false;

    if (regChar?.openingMask === true || profile?.openingMask === true) {
      const untilCh = Number(
        regChar?.openingMaskUntilChapter
        || regChar?.spoilerMaskUntilChapter
        || profile?.openingMaskUntilChapter
        || 2,
      );
      if (activeChapter <= untilCh) return true;
    }

    if (Array.isArray(regChar?.spoilerMaskChapters) && regChar.spoilerMaskChapters.includes(activeChapter)) {
      return true;
    }

    const unlockMap = (regChar?.formUnlockChapters && typeof regChar.formUnlockChapters === 'object')
      ? regChar.formUnlockChapters
      : (profile?.formUnlockChapters && typeof profile.formUnlockChapters === 'object' ? profile.formUnlockChapters : null);
    if (unlockMap) {
      const hasLockedForm = Object.values(unlockMap).some(ch => Number.isFinite(Number(ch)) && Number(ch) > activeChapter);
      if (hasLockedForm) return true;
    }
    return false;
  }

  function isSylphyFitzGuarded(charId, stateOverride = null) {
    if (safeText(charId).trim() !== 'MT-CHAR-SYLPHY-001') return false;
    const state = stateOverride || currentState();
    if (!isMainlineSpoilerGuarded(state)) return false;
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    return activeWorkId === 'mushoku-tensei' && activeChapter === 4;
  }

  function isSylphyChildhoodStage(charId, stateOverride = null) {
    if (safeText(charId).trim() !== 'MT-CHAR-SYLPHY-001') return false;
    const state = stateOverride || currentState();
    if (!isMainlineSpoilerGuarded(state)) return false;
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    return activeWorkId === 'mushoku-tensei' && activeChapter <= 3;
  }

  function isNanahoshiMaskedStage(charId, stateOverride = null) {
    if (safeText(charId).trim() !== 'MT-CHAR-NANAHOSHI-001') return false;
    const state = stateOverride || currentState();
    if (!isMainlineSpoilerGuarded(state)) return false;
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    return activeWorkId === 'mushoku-tensei' && activeChapter <= 4;
  }

  function maskBelowFoldText(rawText, { fallbackLabel = MASKED_UNLOCK_LABEL, extraRe = null } = {}) {
    const text = safeText(rawText).trim();
    if (!text) return text;
    const matchesSpoiler = str => Boolean(
      MASKED_SPOILER_TEXT_RE.test(str) || (extraRe && extraRe.test(str)),
    );
    // Strip parenthetical author/stage spoiler notes first so surrounding clean prose stays intact
    const strippedParens = text
      .replace(/[（(][^）)]*?(?:阶段差异|前四幕严禁|觉醒形态|后期流亡|后期入庭后|入庭后|666态|666号|严禁提前剧透|前期严禁剧透|菲兹真实身份|再旅者前世)[^）)]*?[）)]/g, '')
      .trim();
    if (!strippedParens) return fallbackLabel;
    if (!matchesSpoiler(strippedParens)) return strippedParens;
    const parts = strippedParens.split(/[；;\n]+/).map(s => s.trim()).filter(Boolean);
    const safeParts = [];
    let droppedLeadingPart = false;
    parts.forEach(part => {
      if (!matchesSpoiler(part)) {
        if (droppedLeadingPart && safeParts.length === 0 && DANGLING_CONJUNCTION_RE.test(part)) {
          return;
        }
        safeParts.push(part);
        return;
      }
      // Split multi-sentence text first (e.g. innerThought) so clean sentences stay intact when a spoiler sentence is dropped
      const sentenceList = /[。！？!?]/.test(part)
        ? part.split(/(?<=[。！？!?])\s*/).map(s => s.trim()).filter(Boolean)
        : [part];
      if (sentenceList.length > 1) {
        const safeSentences = [];
        let droppedLeadingSent = false;
        sentenceList.forEach(sent => {
          if (matchesSpoiler(sent)) {
            if (safeSentences.length === 0) droppedLeadingSent = true;
            return;
          }
          if (droppedLeadingSent && safeSentences.length === 0 && DANGLING_CONJUNCTION_RE.test(sent)) {
            return;
          }
          safeSentences.push(sent);
        });
        if (safeSentences.length > 0 && safeSentences.length < sentenceList.length) {
          const joinedSent = safeSentences.join('').trim();
          if (joinedSent && !DANGLING_CONJUNCTION_RE.test(joinedSent)) {
            safeParts.push(joinedSent);
            return;
          }
        }
      }
      const clauses = part.split(/[，,]+/).map(c => c.trim()).filter(Boolean);
      const safeClauses = [];
      let droppedLeadingClause = false;
      clauses.forEach(c => {
        if (matchesSpoiler(c)) {
          if (safeClauses.length === 0) droppedLeadingClause = true;
          return;
        }
        // V023R2-UI-01: Drop dangling conjunction fragments left after stripping a leading spoiler clause (e.g. "却绝不知道…")
        if (droppedLeadingClause && safeClauses.length === 0 && DANGLING_CONJUNCTION_RE.test(c)) {
          return;
        }
        safeClauses.push(c);
      });
      if (safeClauses.length > 0 && safeClauses.length < clauses.length) {
        const joinedClause = safeClauses.join('，').trim();
        if (joinedClause && !DANGLING_CONJUNCTION_RE.test(joinedClause)) {
          safeParts.push(joinedClause);
        } else {
          droppedLeadingPart = true;
        }
      } else {
        droppedLeadingPart = true;
      }
    });
    if (!safeParts.length) return fallbackLabel;
    const result = safeParts.join('；').trim();
    if (!result || DANGLING_CONJUNCTION_RE.test(result)) return fallbackLabel;
    return result;
  }

  function getExcludedCharacterIds(statData = null) {
    const state = statData || currentState();
    const out = [];
    const seen = new Set();
    const pushId = raw => {
      const id = safeText(raw).trim();
      if (id && isSafeKey(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    };
    const list = state?.世界线?.排除角色ID列表;
    if (Array.isArray(list)) {
      list.forEach(pushId);
    }
    const guests = state?.元数据?.跨界嘉宾配置;
    if (guests && typeof guests === 'object' && !Array.isArray(guests)) {
      Object.entries(guests).forEach(([charId, cfg]) => {
        if (cfg && typeof cfg === 'object' && cfg.excluded === true) {
          pushId(charId);
        }
      });
    }
    return out;
  }

  function isOpeningPreLockActive(stateOverride = null) {
    if (!DOC) return false;
    const openingRoot = DOC.getElementById
      ? DOC.getElementById('ks-opening-root')
      : queryOne(DOC, '#ks-opening-root');
    if (!openingRoot || openingRoot.hidden === true) return false;
    if (openingRoot.classList?.contains?.('is-locked')) return false;
    if (readDataAttr(openingRoot, 'data-ks-locked', 'ksLocked') === '1') return false;
    const state = stateOverride || currentState();
    if (state?.元数据?.身份锁定 === true) return false;
    return true;
  }

  function stripDisplayMarkdown(raw) {
    return safeText(raw).replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/\*\*/g, '');
  }

  function resolveChapterOpeningDisplayName(charId, stateOverride = null, profile = null) {
    const id = safeText(charId).trim();
    if (!id) return '';
    const state = stateOverride || currentState();
    const prof = profile || parsedCharactersById.get(id) || null;
    const regChar = REG.characters?.[id] || null;
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
    const byChapter = (regChar?.openingDisplayNameByChapter && typeof regChar.openingDisplayNameByChapter === 'object')
      ? regChar.openingDisplayNameByChapter
      : (prof?.openingDisplayNameByChapter && typeof prof.openingDisplayNameByChapter === 'object'
        ? prof.openingDisplayNameByChapter
        : null);
    if (byChapter) {
      const chName = safeText(byChapter[activeChapter] ?? byChapter[String(activeChapter)] ?? '').trim();
      if (chName) return chName;
      if (Array.isArray(regChar?.spoilerMaskChapters) && !regChar.spoilerMaskChapters.includes(activeChapter)) {
        return '';
      }
    }
    return safeText(prof?.openingDisplayName || regChar?.openingDisplayName || '').trim();
  }

  function resolveConsoleMaskedDisplayName(charId, profile = null, statData = null) {
    const id = safeText(charId).trim();
    if (!id) return '';
    const state = statData || currentState();
    const prof = profile || parsedCharactersById.get(id) || null;
    const regChar = REG.characters?.[id] || null;
    if (isSylphyChildhoodStage(id, state)) {
      return safeText(prof?.displayName || regChar?.name || '希露菲叶特').trim();
    }
    if (isSylphyFitzGuarded(id, state)) {
      const fitzName = resolveChapterOpeningDisplayName(id, state, prof);
      return (fitzName && !/希露菲/.test(fitzName)) ? fitzName : '菲兹学长';
    }
    const openingName = resolveChapterOpeningDisplayName(id, state, prof);
    if (openingName && isCharacterSpoilerMasked(id, state)) {
      return openingName;
    }
    return safeText(prof?.displayName || regChar?.name || id).trim();
  }

  function resolveCharacterPublicDisplayName(charId, stateOverride = null) {
    const id = safeText(charId).trim();
    if (!id) return '';
    const state = stateOverride || currentState();
    const rec = state?.角色状态?.[id];
    const regChar = REG.characters?.[id];
    const profile = parsedCharactersById.get(id);
    if (isSylphyChildhoodStage(id, state)) {
      return safeText(rec?.显示名 || regChar?.name || profile?.displayName || '希露菲叶特').trim();
    }
    if (isSylphyFitzGuarded(id, state)) {
      const fitzName = resolveChapterOpeningDisplayName(id, state, profile);
      return (fitzName && !/希露菲/.test(fitzName)) ? fitzName : '菲兹学长';
    }
    if (isMainlineSpoilerGuarded(state)) {
      const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
      const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
      const sameWorld = Boolean(activeWorkId && charWorkId && activeWorkId === charWorkId);
      const maskedNow = sameWorld ? isCharacterSpoilerMasked(id, state) : true;
      if (maskedNow) {
        const openingName = resolveChapterOpeningDisplayName(id, state, profile);
        if (openingName) return openingName;
      }
      const curForm = safeText(rec?.当前形态).trim();
      if (curForm && regChar?.formUnlockChapters && sameWorld && isCharacterSpoilerMasked(id, state)) {
        const unlocked = filterUnlockedForms(id, regChar.forms || [curForm], state, curForm);
        if (unlocked.includes(curForm) && !/^(?:幼年|成年|前世|常态|白面具|摘面具|家庭教师|少年旅途|旅途骑士|婚后|拉诺亚魔导大学|魔大教授|狂剑王|迷宫重甲|静默期|老鲁迪)$/.test(curForm)) {
          return curForm;
        }
      }
    }
    return safeText(rec?.显示名 || regChar?.name || profile?.displayName || id).trim();
  }

  // =========================================================================
  // 3b. P0 Event Auto-Queueing, Receipt Settlement, D-11 Fix & Desire Guard
  // =========================================================================
  function isUnavailableRoleRecord(rec) {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return true;
    const life = safeText(rec.生死状态).trim();
    return Boolean(life && /(?:已死|死亡|阵亡|殒命|失踪|退场|不可用)/.test(life));
  }

  function isPresentForEvent(rec) {
    return !isUnavailableRoleRecord(rec) && rec.当前在场 === true && rec.即时状态?.据点待命 !== true;
  }

  function normalizeDesireScore(val) {
    return Math.round(clampNumber(val, 0, 100, 0));
  }

  function sumSexLogClimaxes(rec) {
    const logs = rec?.性爱日志;
    if (!logs || typeof logs !== 'object' || Array.isArray(logs)) return 0;
    let sum = 0;
    Object.entries(logs).forEach(([k, item]) => {
      if (!k || k.startsWith('$') || !item || typeof item !== 'object') return;
      const n = Math.trunc(Number(item.高潮次数) || 0);
      if (n > 0) sum += n;
    });
    return sum;
  }

  function resolveEventTables(overrideTables = null) {
    if (overrideTables && typeof overrideTables === 'object') return overrideTables;
    if (HOST.__KS_EVENT_TABLES__ && typeof HOST.__KS_EVENT_TABLES__ === 'object') return HOST.__KS_EVENT_TABLES__;
    if (REG.eventTables && typeof REG.eventTables === 'object') return REG.eventTables;
    return { roleEvents: {}, milestones: [] };
  }

  function collectRoleEventDefinitions(eventTables, roleId) {
    const out = [];
    const seenKeys = new Set();
    const pushDef = def => {
      if (!def || typeof def !== 'object') return;
      const key = safeText(def.key || def.id).trim();
      if (!key || seenKeys.has(key)) return;
      seenKeys.add(key);
      out.push({ ...def, key });
    };
    const roleMap = eventTables?.roleEvents;
    if (roleMap && typeof roleMap === 'object' && Array.isArray(roleMap[roleId])) {
      roleMap[roleId].forEach(pushDef);
    }
    const milestones = Array.isArray(eventTables?.milestones) ? eventTables.milestones : [];
    milestones.forEach(m => {
      if (!m || typeof m !== 'object') return;
      if (m.roleId && m.roleId !== roleId) return;
      if (Array.isArray(m.roleIds) && m.roleIds.length && !m.roleIds.includes(roleId)) return;
      pushDef(m);
    });
    return out;
  }

  function isRoleEventEligible(def, roleId, rec, stat, completedMap) {
    if (!def || !def.key) return false;
    const doneKey = `${roleId}::${def.key}`;
    if (completedMap && completedMap[doneKey] === true) return false;
    const cond = def.condition && typeof def.condition === 'object' ? def.condition : def;
    const requirePresent = cond.requirePresent !== undefined
      ? cond.requirePresent !== false
      : def.requirePresent !== false;
    if (requirePresent && !isPresentForEvent(rec)) return false;
    if (isUnavailableRoleRecord(rec)) return false;

    const minAff = cond.minAffection !== undefined ? cond.minAffection : def.minAffection;
    const minTrust = cond.minTrust !== undefined ? cond.minTrust : def.minTrust;
    const minDesire = cond.minDesire !== undefined ? cond.minDesire : def.minDesire;

    if (minAff !== undefined && Number(rec.好感度 ?? 0) < Number(minAff)) return false;
    if (minTrust !== undefined && Number(rec.信任度 ?? 0) < Number(minTrust)) return false;
    if (minDesire !== undefined && normalizeDesireScore(rec.情欲度) < Number(minDesire)) return false;
    if (def.metric && def.min !== undefined) {
      const score = def.metric === '情欲度'
        ? normalizeDesireScore(rec.情欲度)
        : Number(rec[def.metric] ?? 0);
      if (score < Number(def.min)) return false;
    }
    return true;
  }

  function settleClimaxOnRecord(roleId, rec, prevRec, stat, pendingMap, settledSet) {
    const key = `${PENDING_CLIMAX_PREFIX}${roleId}`;
    if (Object.prototype.hasOwnProperty.call(pendingMap, key)) {
      delete pendingMap[key];
    }
    if (!rec.私密档案 || typeof rec.私密档案 !== 'object' || Array.isArray(rec.私密档案)) {
      rec.私密档案 = { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 };
    }
    const prevCount = Math.max(0, Math.trunc(Number(rec.私密档案._总高潮次数) || 0));
    const logDelta = Math.max(0, sumSexLogClimaxes(rec) - sumSexLogClimaxes(prevRec));
    const inc = Math.max(1, logDelta);
    rec.私密档案._总高潮次数 = Math.min(9999, prevCount + inc);
    const inSex = rec.即时状态?.性爱进行中 === true || stat?.世界?.模式 === '性爱场景';
    const afterglow = inSex ? 25 : 10;
    rec.情欲度 = afterglow;
    rec._情欲阶段 = desireStageFor(afterglow).name;
    settledSet.add(roleId);
  }

  function reconcileLiveHostStatDataInPlace(statData, options = {}) {
    const targetStat = statData && typeof statData === 'object' ? statData : currentState();
    if (!targetStat || typeof targetStat !== 'object') {
      return {
        changed: false,
        settledClimaxIds: [],
        settledRoleEvents: [],
        enqueuedClimaxIds: [],
        enqueuedRoleEvents: [],
        restoredDesireIds: [],
        prunedKeys: [],
        statData: null,
      };
    }

    let changed = false;
    const settleReceipts = options?.settleReceipts === true;
    const isManualEdit = options?.isManualEdit === true;
    const prevStat = options?.prevStatData !== undefined
      ? options.prevStatData
      : (settleReceipts ? (findPreviousFloorStatData() || lastCommittedStatData) : null);
    const eventTables = resolveEventTables(options?.eventTables || null);

    if (!targetStat.剧情状态 || typeof targetStat.剧情状态 !== 'object' || Array.isArray(targetStat.剧情状态)) {
      targetStat.剧情状态 = {};
      changed = true;
    }
    const plot = targetStat.剧情状态;
    if (!plot.待处理事件 || typeof plot.待处理事件 !== 'object' || Array.isArray(plot.待处理事件)) {
      plot.待处理事件 = {};
      changed = true;
    }
    if (!plot.已完成角色事件 || typeof plot.已完成角色事件 !== 'object' || Array.isArray(plot.已完成角色事件)) {
      plot.已完成角色事件 = {};
      changed = true;
    }
    const pending = plot.待处理事件;
    const completed = plot.已完成角色事件;
    const roles = targetStat.角色状态 && typeof targetStat.角色状态 === 'object' && !Array.isArray(targetStat.角色状态)
      ? targetStat.角色状态
      : {};

    const settledClimaxSet = new Set();
    const settledRoleEvents = [];
    const enqueuedClimaxIds = [];
    const enqueuedRoleEvents = [];
    const restoredDesireIds = [];
    const prunedKeys = [];

    // -----------------------------------------------------------------------
    // Phase 1: Post-MVU Receipt Settlement + D-11 Same-Turn Departure Closure
    //          + Monotonic Desire Anti-Drop Guard (runs BEFORE absence prune!)
    // -----------------------------------------------------------------------
    if (settleReceipts && prevStat && typeof prevStat === 'object') {
      const prevPending = prevStat.剧情状态?.待处理事件 && typeof prevStat.剧情状态.待处理事件 === 'object'
        ? prevStat.剧情状态.待处理事件
        : {};
      const prevRoles = prevStat.角色状态 && typeof prevStat.角色状态 === 'object'
        ? prevStat.角色状态
        : {};

      Object.keys(prevPending).forEach(key => {
        if (!prevPending[key]) return;
        // 1a. Role event receipt removed -> mark completed (D-11: even if 当前在场 flipped false!)
        if (key.startsWith(PENDING_CHAR_EVENT_PREFIX)) {
          const removed = !Object.prototype.hasOwnProperty.call(pending, key) || pending[key] === false;
          if (!removed) return;
          const rest = key.slice(PENDING_CHAR_EVENT_PREFIX.length);
          const sep = rest.indexOf('::');
          if (sep <= 0) return;
          const roleId = rest.slice(0, sep);
          const eventKey = rest.slice(sep + 2);
          const rec = roles[roleId];
          if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
          const doneKey = `${roleId}::${eventKey}`;
          if (completed[doneKey] !== true) {
            completed[doneKey] = true;
            changed = true;
          }
          if (Object.prototype.hasOwnProperty.call(pending, key)) {
            delete pending[key];
            changed = true;
          }
          settledRoleEvents.push(doneKey);
          return;
        }

        // 1b. Climax receipt removed or cooled -> settle climax (D-11: even if 当前在场 flipped false!)
        if (key.startsWith(PENDING_CLIMAX_PREFIX)) {
          const roleId = key.slice(PENDING_CLIMAX_PREFIX.length);
          if (!roleId || roleId === '__player__') return;
          const rec = roles[roleId];
          if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
          const prevRec = prevRoles[roleId] || null;
          const receiptRemoved = !Object.prototype.hasOwnProperty.call(pending, key) || pending[key] === false;
          const currDesire = normalizeDesireScore(rec.情欲度);
          const logDelta = Math.max(0, sumSexLogClimaxes(rec) - sumSexLogClimaxes(prevRec));
          const cooledByModel = currDesire <= 50;
          if (receiptRemoved || cooledByModel || logDelta > 0) {
            settleClimaxOnRecord(roleId, rec, prevRec, targetStat, pending, settledClimaxSet);
            changed = true;
          }
        }
      });

      // 1c. Fallback climax settlement (no pending key, but prevDesire>=100 -> <=50 OR new sex log climax)
      Object.entries(roles).forEach(([roleId, rec]) => {
        if (!isSafeKey(roleId) || roleId === '__player__' || roleId.startsWith('$')) return;
        if (settledClimaxSet.has(roleId) || !rec || typeof rec !== 'object' || Array.isArray(rec)) return;
        const prevRec = prevRoles[roleId];
        if (!prevRec || typeof prevRec !== 'object' || Array.isArray(prevRec)) return;
        const prevDesire = normalizeDesireScore(prevRec.情欲度);
        const currDesire = normalizeDesireScore(rec.情欲度);
        const logDelta = Math.max(0, sumSexLogClimaxes(rec) - sumSexLogClimaxes(prevRec));
        const climaxFromFull = prevDesire >= 100 && currDesire <= 50;
        if (climaxFromFull || logDelta > 0) {
          settleClimaxOnRecord(roleId, rec, prevRec, targetStat, pending, settledClimaxSet);
          changed = true;
        }
      });

      // 1d. Monotonic Desire Anti-Drop Guard (restore unauthorized AI desire drop when no climax settled)
      if (!isManualEdit) {
        Object.entries(roles).forEach(([roleId, rec]) => {
          if (!isSafeKey(roleId) || roleId === '__player__' || roleId.startsWith('$')) return;
          if (settledClimaxSet.has(roleId) || !rec || typeof rec !== 'object' || Array.isArray(rec)) return;
          const prevRec = prevRoles[roleId];
          if (!prevRec || typeof prevRec !== 'object' || Array.isArray(prevRec)) return;
          const prevDesire = normalizeDesireScore(prevRec.情欲度);
          const currDesire = normalizeDesireScore(rec.情欲度);
          if (prevDesire > currDesire) {
            rec.情欲度 = prevDesire;
            rec._情欲阶段 = desireStageFor(prevDesire).name;
            restoredDesireIds.push(roleId);
            changed = true;
          }
        });
      }
    }

    // -----------------------------------------------------------------------
    // Phase 2: Prune Invalid / Absent / Manually-Lowered Pending
    // -----------------------------------------------------------------------
    Object.keys(pending).forEach(key => {
      if (key.startsWith(PENDING_CLIMAX_PREFIX)) {
        const roleId = key.slice(PENDING_CLIMAX_PREFIX.length);
        const rec = roles[roleId];
        const invalid = !roleId
          || roleId === '__player__'
          || !isPresentForEvent(rec)
          || settledClimaxSet.has(roleId)
          || (!settleReceipts && normalizeDesireScore(rec?.情欲度) < 100);
        if (invalid) {
          delete pending[key];
          prunedKeys.push(key);
          changed = true;
        }
        return;
      }

      if (key.startsWith(PENDING_CHAR_EVENT_PREFIX)) {
        const rest = key.slice(PENDING_CHAR_EVENT_PREFIX.length);
        const sep = rest.indexOf('::');
        const roleId = sep > 0 ? rest.slice(0, sep) : '';
        const eventKey = sep > 0 ? rest.slice(sep + 2) : '';
        const rec = roles[roleId];
        const doneKey = `${roleId}::${eventKey}`;
        let invalid = !roleId
          || !eventKey
          || roleId === '__player__'
          || !isPresentForEvent(rec)
          || completed[doneKey] === true;
        if (!invalid && !settleReceipts) {
          const defs = collectRoleEventDefinitions(eventTables, roleId);
          const def = defs.find(d => d.key === eventKey);
          if (def && !isRoleEventEligible(def, roleId, rec, targetStat, completed)) {
            invalid = true;
          }
        }
        if (invalid) {
          delete pending[key];
          prunedKeys.push(key);
          changed = true;
        }
      }
    });

    // -----------------------------------------------------------------------
    // Phase 3: Auto-Queue Climax (Absolute Priority) or <=1 Role Event / Turn
    // -----------------------------------------------------------------------
    Object.entries(roles).forEach(([roleId, rec]) => {
      if (!isSafeKey(roleId) || roleId === '__player__' || roleId.startsWith('$')) return;
      if (settledClimaxSet.has(roleId)) return;
      if (!isPresentForEvent(rec)) return;
      if (normalizeDesireScore(rec.情欲度) >= 100) {
        const key = `${PENDING_CLIMAX_PREFIX}${roleId}`;
        if (pending[key] !== true) {
          pending[key] = true;
          changed = true;
        }
        const climaxStage = desireStageFor(100).name;
        if (rec._情欲阶段 !== climaxStage) {
          rec._情欲阶段 = climaxStage;
          changed = true;
        }
        enqueuedClimaxIds.push(roleId);
      }
    });

    const hasActiveClimax = Object.keys(pending).some(k => k.startsWith(PENDING_CLIMAX_PREFIX) && Boolean(pending[k]));
    const hasActiveRoleEvent = Object.keys(pending).some(k => k.startsWith(PENDING_CHAR_EVENT_PREFIX) && Boolean(pending[k]));
    if (!hasActiveClimax && !hasActiveRoleEvent) {
      let queuedOne = false;
      for (const [roleId, rec] of Object.entries(roles)) {
        if (queuedOne) break;
        if (!isSafeKey(roleId) || roleId === '__player__' || roleId.startsWith('$')) continue;
        if (isUnavailableRoleRecord(rec)) continue;
        const defs = collectRoleEventDefinitions(eventTables, roleId);
        if (!defs.length) continue;
        for (const def of defs) {
          if (isRoleEventEligible(def, roleId, rec, targetStat, completed)) {
            const pKey = `${PENDING_CHAR_EVENT_PREFIX}${roleId}::${def.key}`;
            pending[pKey] = true;
            enqueuedRoleEvents.push(pKey);
            changed = true;
            queuedOne = true;
            break;
          }
        }
      }
    }

    return {
      changed,
      settledClimaxIds: [...settledClimaxSet],
      settledRoleEvents,
      enqueuedClimaxIds,
      enqueuedRoleEvents,
      restoredDesireIds,
      prunedKeys,
      statData: targetStat,
    };
  }

  async function reconcileAndCommitLiveState(options = {}) {
    if (isAwaitingMvuVariableUpdate()) {
      return { changed: false, skipped: true, reason: 'awaiting-mvu-update', statData: currentState() };
    }
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const latestIdx = getLatestChatFloorIndex();
    const aiFloorId = resolveLatestAiFloorIndex();
    const targetOpts = {
      source: options.source || (options.settleReceipts ? 'reconcile-settle' : 'reconcile-pregen'),
    };
    if (
      latestIdx >= 0
      && chat[latestIdx]?.is_user === true
      && aiFloorId >= 0
      && aiFloorId < latestIdx
      && readFloorStatData(aiFloorId)
    ) {
      targetOpts.message_id = aiFloorId;
    }
    let report = null;
    const res = await commitMvuChanges(stat => {
      report = reconcileLiveHostStatDataInPlace(stat, options);
      return report.changed;
    }, targetOpts);
    if (res?.data?.stat_data) {
      lastCommittedStatData = cloneJson(res.data.stat_data);
    }
    return report || { changed: false, statData: res?.data?.stat_data || null };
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

    const entryComment = safeText(
      pairRecord?.detailEntry?.comment || pairRecord?.detailEntry?.name
      || pairRecord?.briefEntry?.comment || pairRecord?.briefEntry?.name
      || '',
    ).trim();
    const commentWorkMatch = entryComment.match(/^\[([a-z0-9_-]+)\]/i);
    const commentWorkId = commentWorkMatch && !['系统', 'mvu_update', 'mvu_plot', 'mvu_extra', 'InitVar'].includes(commentWorkMatch[1])
      ? commentWorkMatch[1]
      : '';

    return {
      id: charId,
      workId: safeText(meta.workId || meta.worldId || regChar?.worldId || regChar?.workId || pairRecord?.workId || commentWorkId || getWorldEntry().id).trim(),
      displayName,
      name: displayName,
      openingDisplayName: safeText(regChar?.openingDisplayName || '').trim(),
      openingDisplayNameByChapter: regChar?.openingDisplayNameByChapter && typeof regChar.openingDisplayNameByChapter === 'object'
        ? { ...regChar.openingDisplayNameByChapter }
        : null,
      codename: safeText(basic.代号 || regChar?.codename || '').trim(),
      publicCodename: safeText(regChar?.publicCodename || '').trim(),
      aliases: Array.isArray(meta.aliases) ? meta.aliases : (Array.isArray(regChar?.aliases) ? regChar.aliases : []),
      faction: safeText(basic.阵营 || regChar?.faction || '').trim(),
      identityTag: safeText(basic.身份定位 || regChar?.identityTag || '').trim(),
      publicIdentityTag: safeText(regChar?.publicIdentityTag || '').trim(),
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
      formUnlockChapters: regChar?.formUnlockChapters && typeof regChar.formUnlockChapters === 'object' ? { ...regChar.formUnlockChapters } : null,
      defaultFormByChapter: regChar?.defaultFormByChapter && typeof regChar.defaultFormByChapter === 'object' ? { ...regChar.defaultFormByChapter } : null,
      avatarCrop: safeText(regChar?.avatarCrop || 'headshot').trim() || 'headshot',
      portraitUrl: safeText(regChar?.portraitUrl || '').trim(),
      formPortraits: regChar?.formPortraits && typeof regChar.formPortraits === 'object' ? { ...regChar.formPortraits } : {},
      defaultDisabled: Boolean(meta.defaultDisabled || regChar?.defaultDisabled),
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

  function applyProfileToRoleRecord(charId, record, profile, activeWorkId = '', state = null) {
    if (!record || typeof record !== 'object' || !profile) return false;
    let mutated = false;
    const effectiveState = state || { 世界: { 作品ID: activeWorkId, 章节号: 1, 模式: '主线' }, 控制: {} };

    const fillIfEmpty = (obj, key, val) => {
      if (!val) return;
      const cur = safeText(obj[key]).trim();
      if (!cur || cur === '未记录' || cur === '未知') {
        obj[key] = val;
        mutated = true;
      }
    };

    fillIfEmpty(
      record,
      '显示名',
      (isMainlineSpoilerGuarded(effectiveState) && resolveChapterOpeningDisplayName(charId, effectiveState, profile))
        || profile.displayName,
    );
    const safeCodename = resolveSpoilerSafeCodename(charId, record, profile, effectiveState);
    if (safeCodename && (!safeText(record.代号).trim() || SPOILER_CODENAME_RE.test(safeText(record.代号)) || AUTHOR_JARGON_RE.test(safeText(record.代号)))) {
      if (record.代号 !== safeCodename) {
        record.代号 = safeCodename;
        mutated = true;
      }
    }
    fillIfEmpty(record, '性别', profile.gender);
    const safeIdentity = resolveSpoilerSafeIdentityTag(charId, record, profile, effectiveState);
    if (safeIdentity && (!safeText(record.身份标签).trim() || safeText(record.身份标签).trim() === '角色' || AUTHOR_JARGON_RE.test(safeText(record.身份标签)) || SPOILER_ROLE_TAGS.has(safeText(record.身份标签).trim()))) {
      if (record.身份标签 !== safeIdentity) {
        record.身份标签 = safeIdentity;
        mutated = true;
      }
    }
    fillIfEmpty(record, '阵营', sanitizeDisplayText(profile.faction));
    if (profile.powerTier) {
      fillIfEmpty(record, '战力基准', profile.powerTier);
      fillIfEmpty(record, '_战斗力', profile.powerTier);
    }

    // Multi-form metadata (canonical display names — D-07 + Mainline formUnlockChapters spoiler guard + R2-P1-01 union merge!)
    const mergedRawForms = collectMergedRawForms(charId, record, profile);
    if (mergedRawForms.length > 0) {
      const visibleForms = filterUnlockedForms(charId, mergedRawForms, effectiveState, record.当前形态 || profile.defaultForm);
      const prevForms = Array.isArray(record.可用形态)
        ? record.可用形态.map(f => safeText(f).trim()).filter(Boolean)
        : [];
      if (prevForms.length === 0) {
        record.可用形态 = [...visibleForms];
        mutated = true;
      } else {
        const nextForms = [...prevForms];
        let added = false;
        visibleForms.forEach(f => {
          if (f && !nextForms.includes(f)) {
            nextForms.push(f);
            added = true;
          }
        });
        if (added) {
          record.可用形态 = nextForms;
          mutated = true;
        }
      }
      if (!safeText(record.当前形态).trim()) {
        record.当前形态 = visibleForms[0] || profile.defaultForm || mergedRawForms[0];
        mutated = true;
      }
      if (visibleForms.length > 1 && record.多形态支持 !== true) {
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

        // Cross-world characters carry their own initial gear, while local currency starts at 0!
        const regChar = REG.characters?.[charId];
        const charWorkId = safeText(profile.workId || regChar?.worldId || regChar?.workId || '').trim();
        const isCrossWorldChar = Boolean(
          (activeWorkId && charWorkId && charWorkId !== activeWorkId)
          || (record.已知信息 && typeof record.已知信息 === 'object' && safeText(record.已知信息.跨界来源).trim()),
        );
        if (isCrossWorldChar) {
          if (Number(record.金钱) !== 0) {
            record.金钱 = 0;
            mutated = true;
          }
        } else {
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
    if (isAwaitingMvuVariableUpdate()) {
      return { ok: true, skipped: true, reason: 'awaiting-mvu-update', updatedRoles: [], committed: false, statData: null };
    }
    backfillInFlight = true;
    try {
      if (forceRefreshProfiles || parsedCharactersById.size === 0) {
        await refreshParsedCharacters(forceRefreshProfiles);
      }
      const updatedRoles = [];
      const res = await commitMvuChanges(stat => {
        const roles = stat?.角色状态;
        if (!roles || typeof roles !== 'object') return false;
        const activeWorkId = safeText(stat?.世界?.作品ID || '').trim();
        let anyChanged = false;
        Object.entries(roles).forEach(([charId, record]) => {
          if (!isSafeKey(charId) || !record || typeof record !== 'object') return;
          const profile = getParsedCharacter(charId);
          if (!profile) return;
          if (applyProfileToRoleRecord(charId, record, profile, activeWorkId, stat)) {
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
  // 6. Worldbook Auto-Switcher (detail || brief + Per-Chat Sticky FIFO Queue)
  // =========================================================================
  function loadWbCtrlState() {
    const raw = storageGet(WB_CTRL_KEY, null);
    const chatId = resolveChatId();
    const byChat = raw?.stickyQueueByChat && typeof raw.stickyQueueByChat === 'object' ? raw.stickyQueueByChat : {};
    const stickyQueue = chatId
      ? (byChat[chatId] && typeof byChat[chatId] === 'object' ? { ...byChat[chatId] } : {})
      : { ...(ephemeralChatState.stickyQueue || {}) };
    return {
      autoEnabled: raw?.autoEnabled !== false,
      stickyTurns: clampNumber(raw?.stickyTurns, 0, 5, 2),
      stickyQueue,
    };
  }

  function saveWbCtrlState(next) {
    const chatId = resolveChatId();
    const raw = storageGet(WB_CTRL_KEY, null) || {};
    const byChat = raw?.stickyQueueByChat && typeof raw.stickyQueueByChat === 'object'
      ? { ...raw.stickyQueueByChat }
      : {};
    const nextQueue = next?.stickyQueue && typeof next.stickyQueue === 'object' ? next.stickyQueue : {};
    if (chatId) {
      if (Object.keys(nextQueue).length > 0) byChat[chatId] = nextQueue;
      else delete byChat[chatId];
    } else {
      ephemeralChatState.stickyQueue = { ...nextQueue };
    }
    storageSet(WB_CTRL_KEY, {
      autoEnabled: next?.autoEnabled !== false,
      stickyTurns: clampNumber(next?.stickyTurns, 0, 5, 2),
      stickyQueueByChat: byChat,
    });
    return next;
  }

  function normalizeOverrideMode(val) {
    const s = safeText(val).trim().toLowerCase();
    if (s === 'on' || s === '强制开' || s === 'detail' || s === '详' || s === '详版') return 'on';
    if (s === 'brief' || s === '略' || s === '简略' || s === '略版') return 'brief';
    if (s === 'off' || s === '强制关') return 'off';
    return 'auto';
  }

  function parseFirstVisibleChapter(rawVal) {
    const text = safeText(rawVal).trim();
    if (!text) return 0;
    if (/始终|常驻|全程|开局|序章/u.test(text)) return 1;
    const chMatch = text.match(/(?:第\s*0*(\d+)\s*章|Ch\s*0*(\d+)|C0*(\d+)\b|^\s*0*(\d+)\s*$)/i);
    if (!chMatch) return 0;
    const num = Number(chMatch[1] || chMatch[2] || chMatch[3] || chMatch[4] || 0);
    return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
  }

  function extractFirstVisibleFromContent(content) {
    const m = safeText(content).match(/(?:^|\n)\s*(?:-\s*)?首次可见\s*[：:]\s*([^\n]+)/);
    return m ? parseFirstVisibleChapter(m[1]) : 0;
  }

  function classifyWorldbookEntry(entry) {
    const comment = safeText(entry?.comment || entry?.name || '').trim();
    const content = safeText(entry?.content || '');
    const numericId = Number(entry?.id ?? entry?.uid);
    const isCoreComment = /^\[(系统|mvu_update|mvu_plot|mvu_extra|InitVar)\]/i.test(comment);
    const workMatch = comment.match(/^\[([a-z0-9_-]+)\]/i);
    const entryWorkId = workMatch && !isCoreComment && !['系统', 'mvu_update', 'mvu_plot', 'mvu_extra', 'InitVar'].includes(workMatch[1])
      ? workMatch[1]
      : '';
    if (isCoreComment || (!entryWorkId && Number.isFinite(numericId) && numericId >= 0 && numericId < 100)) {
      return { scope: 'core', workId: '', kind: 'core', chapterNum: 0, firstVisibleChapter: 0 };
    }
    const firstVisibleChapter = extractFirstVisibleFromContent(content);
    if (/\[章节\]|<章节>/.test(comment + '\n' + content)) {
      let chapterNum = 0;
      const worldMeta = entryWorkId ? REG.worlds?.[entryWorkId] : null;
      if (worldMeta && Array.isArray(worldMeta.chapters) && Number.isFinite(numericId)) {
        const byWbId = worldMeta.chapters.find(ch => Number(ch?.wbId) === numericId);
        if (byWbId && Number.isFinite(Number(byWbId.num))) chapterNum = Number(byWbId.num);
      }
      if (!chapterNum) {
        const chMatch = (comment + ' ' + content).match(/(?:C|第)0*(\d+)(?:章|\b)/i);
        if (chMatch) chapterNum = Number(chMatch[1]);
        else if (/序章/u.test(comment)) chapterNum = 1;
      }
      return { scope: 'world', workId: entryWorkId, kind: 'chapter', chapterNum, firstVisibleChapter };
    }
    if (/\[角色/.test(comment) || /<角色档案_(?:详|略)>/.test(content)) {
      return { scope: 'world', workId: entryWorkId, kind: 'character', chapterNum: 0, firstVisibleChapter };
    }
    if (/\[地点\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'location', chapterNum: 0, firstVisibleChapter };
    if (/\[连线\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'edge', chapterNum: 0, firstVisibleChapter };
    if (/\[规则\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'rule', chapterNum: 0, firstVisibleChapter };
    if (/\[资源\]/.test(comment)) return { scope: 'world', workId: entryWorkId, kind: 'resource', chapterNum: 0, firstVisibleChapter };
    return { scope: entryWorkId ? 'world' : 'other', workId: entryWorkId, kind: 'other', chapterNum: 0, firstVisibleChapter };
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
    const isFree = control.自由模式 === true || state.世界?.模式 === '自由模式';
    const playedProtagId = state.世界线?.是否是原著主角 === true
      ? safeText(state.世界线?.扮演原著主角ID || '').trim()
      : '';
    const excludedSet = new Set(getExcludedCharacterIds(state));
    const recentText = getRecentChatText();
    const scatteredMap = control.散落地点 && typeof control.散落地点 === 'object' && !Array.isArray(control.散落地点)
      ? control.散落地点
      : {};
    const scatteredEntries = Object.entries(scatteredMap)
      .filter(([k, v]) => isSafeKey(k) && safeText(v).trim().length > 0);
    const scatteredKeysLower = new Set(scatteredEntries.map(([k]) => safeText(k).trim().toLowerCase()));
    const scatteredHaystack = scatteredEntries.map(([k, v]) => `${safeText(k)} ${safeText(v)}`).join('\n');
    const isMatchedInScattered = (charId, profile, regChar) => {
      if (!scatteredEntries.length) return false;
      if (scatteredKeysLower.has(safeText(charId).trim().toLowerCase())) return true;
      const terms = [
        profile?.displayName,
        regChar?.name,
        profile?.publicDisplayName,
        regChar?.publicDisplayName,
        ...(Array.isArray(profile?.aliases) ? profile.aliases : []),
        ...(Array.isArray(regChar?.aliases) ? regChar.aliases : []),
      ].filter(isSafeSpotlightKeyword);
      return terms.some(t => scatteredKeysLower.has(t.toLowerCase()) || scatteredHaystack.includes(t));
    };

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
      const regChar = REG.characters?.[charId];
      const roleRec = state.角色状态?.[charId];
      const override = normalizeOverrideMode(overrides[charId]);
      const isPinned = Boolean(pinned[charId]);
      const charWorkId = safeText(profile?.workId || regChar?.worldId || regChar?.workId || '').trim();
      const sameWork = !charWorkId || charWorkId === activeWorkId;
      const isSummonedOrInState = Boolean(roleRec);
      const isDefaultDisabled = Boolean(profile?.defaultDisabled || regChar?.defaultDisabled);

      // Stage 2.8: Worldline exclusion enforcement — forcibly disable BOTH detail & brief
      // unless explicitly manually overridden to 'detail'/'on' or 'brief' (or manually pinned)
      if (excludedSet.has(charId)) {
        if (override === 'on' || isPinned) {
          if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), true);
          if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), false);
          return;
        }
        if (override === 'brief') {
          if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), false);
          if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), true);
          else if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), true);
          return;
        }
        if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), false);
        if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), false);
        return;
      }

      // AI-05: Suppress NPC worldbook entries for the canon protagonist currently played by {{user}}
      if (playedProtagId && charId === playedProtagId && override !== 'on' && !isPinned) {
        if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), false);
        if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), false);
        return;
      }

      // WB-A#1: Mainline character chapter visibility & death gating (blocks unborn future roles like Ch4 Lucie!)
      const charFirstVis = parsePositiveChapterNum(regChar?.firstVisibleChapter)
        || parsePositiveChapterNum(profile?.firstVisibleChapter)
        || extractFirstVisibleFromContent(pair.detailEntry?.content)
        || extractFirstVisibleFromContent(pair.briefEntry?.content);
      const charDeadFrom = parsePositiveChapterNum(
        regChar?.deadFromChapter ?? regChar?.deadAtChapter ?? profile?.deadFromChapter ?? profile?.deadAtChapter,
      );
      if (!isFree && !isSummonedOrInState && override !== 'on' && override !== 'brief' && !isPinned) {
        if ((charFirstVis > 0 && charFirstVis > activeChapter) || (charDeadFrom > 0 && activeChapter >= charDeadFrom)) {
          if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), false);
          if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), false);
          return;
        }
      }

      // Free Mode cross-world scattered-location clue activation (enables brief for scattered cross-world roles)
      const isScatteredCrossWorld = Boolean(
        isFree
        && !sameWork
        && !isSummonedOrInState
        && control.跨作品启用 !== false
        && isMatchedInScattered(charId, profile, regChar),
      );

      // Multi-world isolation: inactive world characters stay OFF unless summoned into 角色状态, scattered in Free Mode, or explicitly forced ON
      const visible = sameWork || isSummonedOrInState || isScatteredCrossWorld;

      // Optional preview characters (defaultDisabled: true, e.g. 1.1 preview seat) stay disabled unless opted in
      if (isDefaultDisabled && override !== 'on' && !isPinned && !isSummonedOrInState && !isScatteredCrossWorld) {
        if (pair.hasDetail) desiredByUid.set(getEntryUid(pair.detailEntry, -1), false);
        if (pair.hasBrief) desiredByUid.set(getEntryUid(pair.briefEntry, -1), false);
        return;
      }

      // Detail-only character: NEVER disabled just for lacking brief; 'brief' keeps visible detail gracefully
      if (pair.hasDetail && !pair.hasBrief) {
        const uid = getEntryUid(pair.detailEntry, -1);
        const enableDetail = override === 'off' ? false : (override === 'on' || isPinned ? true : visible);
        desiredByUid.set(uid, enableDetail);
        return;
      }

      // Brief-only character: keep brief enabled when visible unless forced off
      if (!pair.hasDetail && pair.hasBrief) {
        const uid = getEntryUid(pair.briefEntry, -1);
        const enableBrief = override === 'off' ? false : (override === 'on' || override === 'brief' || isPinned ? true : visible);
        desiredByUid.set(uid, enableBrief);
        return;
      }

      // Detail + Brief paired character
      if (pair.hasDetail && pair.hasBrief) {
        const detailUid = getEntryUid(pair.detailEntry, -1);
        const briefUid = getEntryUid(pair.briefEntry, -1);
        if (override === 'on' || isPinned) {
          desiredByUid.set(detailUid, true);
          desiredByUid.set(briefUid, false);
          return;
        }
        if (override === 'brief') {
          desiredByUid.set(detailUid, false);
          desiredByUid.set(briefUid, visible);
          return;
        }
        if (override === 'off' || !visible) {
          desiredByUid.set(detailUid, false);
          desiredByUid.set(briefUid, false);
          return;
        }
        const present = roleRec?.当前在场 === true;
        // AI-01: Never spotlight on 1-char CJK ('努' vs '努力') or <=2-char ASCII ('Nu')
        const spotlightTerms = [
          profile?.displayName,
          profile?.codename,
          ...(Array.isArray(profile?.aliases) ? profile.aliases : []),
        ].filter(isSafeSpotlightKeyword);
        const mentioned = Boolean(recentText && spotlightTerms.some(term => recentText.includes(term)));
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

    // Multi-world Route A chapter & world-entry gating (respecting core defaults, 首次可见 & user overrides)
    entries.forEach((entry, idx) => {
      const uid = getEntryUid(entry, idx);
      if (desiredByUid.has(uid)) return;
      const cls = classifyWorldbookEntry(entry);
      const entryOverride = normalizeOverrideMode(overrides[uid]);
      if (cls.scope === 'core') {
        if (entryOverride === 'on') desiredByUid.set(uid, true);
        else if (entryOverride === 'off') desiredByUid.set(uid, false);
        return;
      }
      if (entryOverride === 'on') {
        desiredByUid.set(uid, true);
        return;
      }
      if (entryOverride === 'off') {
        desiredByUid.set(uid, false);
        return;
      }
      if (cls.scope === 'world' && cls.workId && cls.workId !== activeWorkId) {
        desiredByUid.set(uid, false);
        return;
      }
      if (cls.kind === 'chapter' && cls.workId) {
        const match = !isFree && cls.workId === activeWorkId && (!cls.chapterNum || cls.chapterNum === activeChapter);
        desiredByUid.set(uid, match);
      } else if (cls.scope === 'world' && cls.workId === activeWorkId) {
        const visibleByChapter = !cls.firstVisibleChapter || isFree || activeChapter >= cls.firstVisibleChapter;
        desiredByUid.set(uid, visibleByChapter);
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

  async function batchSetWorldbookMode(mode) {
    const raw = safeText(mode).trim().toLowerCase();
    const canonicalMode = (raw === 'detail' || raw === 'on' || raw === '详' || raw === '详版')
      ? 'detail'
      : ((raw === 'brief' || raw === '略' || raw === '简略' || raw === '略版')
        ? 'brief'
        : ((raw === 'auto' || raw === '自动') ? 'auto' : ''));
    if (!canonicalMode) {
      return { ok: false, reason: '无效的批量模式（仅支持 auto / detail / brief）' };
    }
    if (lastPairingIndex.size === 0) {
      await refreshParsedCharacters(false);
    }
    const state = currentState();
    const activeWorkId = safeText(state.世界?.作品ID || getWorldEntry().id).trim();
    const playedProtagId = state.世界线?.是否是原著主角 === true
      ? safeText(state.世界线?.扮演原著主角ID || '').trim()
      : '';
    const excludedSet = new Set(getExcludedCharacterIds(state));
    const affectedCharIds = [];

    lastPairingIndex.forEach((_pair, charId) => {
      if (excludedSet.has(charId)) return;
      const profile = parsedCharactersById.get(charId);
      const regChar = REG.characters?.[charId];
      const charWorkId = safeText(profile?.workId || regChar?.worldId || regChar?.workId || '').trim();
      const sameWork = !charWorkId || charWorkId === activeWorkId;
      if (!sameWork) return;
      const isDefaultDisabled = Boolean(profile?.defaultDisabled || regChar?.defaultDisabled);
      const inState = Boolean(state.角色状态?.[charId]);
      if (canonicalMode !== 'auto') {
        if (isDefaultDisabled && !inState) return;
        if (playedProtagId && charId === playedProtagId) return;
      }
      affectedCharIds.push(charId);
    });

    await commitMvuChanges(stat => {
      stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
      stat.控制.世界书条目覆盖 = stat.控制.世界书条目覆盖 && typeof stat.控制.世界书条目覆盖 === 'object'
        ? stat.控制.世界书条目覆盖
        : {};
      stat.控制.手动固定详细角色 = stat.控制.手动固定详细角色 && typeof stat.控制.手动固定详细角色 === 'object'
        ? stat.控制.手动固定详细角色
        : {};
      affectedCharIds.forEach(charId => {
        if (canonicalMode === 'auto') {
          delete stat.控制.世界书条目覆盖[charId];
          delete stat.控制.手动固定详细角色[charId];
        } else if (canonicalMode === 'detail') {
          stat.控制.世界书条目覆盖[charId] = 'detail';
        } else if (canonicalMode === 'brief') {
          stat.控制.世界书条目覆盖[charId] = 'brief';
          delete stat.控制.手动固定详细角色[charId];
        }
      });
      return true;
    }, { source: `wb-batch-${canonicalMode}` });

    const syncResult = await syncWorldbook(true);
    return {
      ok: true,
      mode: canonicalMode,
      workId: activeWorkId,
      affectedCount: affectedCharIds.length,
      affectedCharIds,
      syncResult,
    };
  }

  // =========================================================================
  // 7. ROOT FIX FOR D-03 (syncTransPromptInjection — STRICT if / else if!)
  // =========================================================================
  function loadTransPromptState() {
    const chatId = resolveChatId();
    if (!chatId) return ephemeralChatState.transPrompt || null;
    const map = storageGet(TRANS_PROMPT_KEY, {});
    return map?.[chatId] || null;
  }

  function saveTransPromptState(nextState) {
    const chatId = resolveChatId();
    if (!chatId) {
      ephemeralChatState.transPrompt = nextState || null;
      return nextState;
    }
    const map = storageGet(TRANS_PROMPT_KEY, {}) || {};
    if (nextState) map[chatId] = nextState;
    else delete map[chatId];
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
    const chatId = resolveChatId();
    if (!chatId) return ephemeralChatState.plotBackup || null;
    const map = storageGet(PLOT_BACKUP_KEY, {});
    return map?.[chatId] || null;
  }

  function savePlotBackup(backup) {
    const chatId = resolveChatId();
    if (!chatId) {
      ephemeralChatState.plotBackup = backup || null;
      return backup;
    }
    const map = storageGet(PLOT_BACKUP_KEY, {}) || {};
    if (backup) map[chatId] = backup;
    else delete map[chatId];
    storageSet(PLOT_BACKUP_KEY, map);
    return backup;
  }

  async function jumpToChapter(arg0 = {}, arg1 = undefined, arg2 = undefined, arg3 = undefined) {
    let opts = {};
    if (typeof arg0 === 'string') {
      const rawStr = arg0.trim();
      const chMatch = rawStr.match(/^[A-Z]+-C(\d+)/i);
      if (arg1 !== undefined && Number.isFinite(Number(arg1))) {
        opts = { workId: rawStr, chapter: Number(arg1), chapterTitle: arg2, location: arg3 };
      } else if (chMatch) {
        opts = { chapter: Number(chMatch[1]), chapterTitle: arg1, location: arg2 };
      } else {
        opts = { workId: rawStr, chapter: arg1, chapterTitle: arg2, location: arg3 };
      }
    } else if (arg0 && typeof arg0 === 'object') {
      opts = arg0;
    }
    const { workId, chapter, chapterTitle, location } = opts;
    const prevState = currentState();
    const targetWorld = getWorldEntry(workId || prevState.世界?.作品ID);
    const cloudWb = HOST.__KS_CLOUD_WB__;
    if (cloudWb && typeof cloudWb.isCloudMode === 'function' && cloudWb.isCloudMode() && targetWorld?.id) {
      try {
        const mountRes = await cloudWb.ensureWorldsMounted([targetWorld.id], { reason: 'plot-world-switch' });
        if (mountRes && mountRes.ok === false) {
          const reason = safeText(mountRes.reason || mountRes.error || '目标世界云端世界书挂载失败').trim();
          showToast('warning', `切换世界前挂载失败：${reason}`);
          return { ok: false, workId: targetWorld.id, reason, mountResult: mountRes };
        }
        invalidateWorldbookCache();
        await refreshParsedCharacters(true);
      } catch (err) {
        const reason = safeText(err?.message || err || '目标世界云端世界书挂载异常').trim();
        showToast('warning', `切换世界前挂载失败：${reason}`);
        return { ok: false, workId: targetWorld.id, reason };
      }
    }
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

    const fromLabel = `${backup.workName} · ${formatChapterDisplay(backup.chapter, backup.chapterTitle || '当前')}`;
    const toLabel = `${targetWorld.name} · ${formatChapterDisplay(targetNum, resolvedTitle)}`;

    await commitMvuChanges(stat => {
      stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
      stat.世界.作品ID = targetWorld.id;
      stat.世界.大版本 = targetWorld.name;
      stat.世界.小版本 = targetWorld.version || `${targetWorld.name} / v0.2`;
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
      syncUnlockedCharacterFormsInPlace(stat);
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
    const cloudWb = HOST.__KS_CLOUD_WB__;
    if (cloudWb && typeof cloudWb.isCloudMode === 'function' && cloudWb.isCloudMode() && backup.workId) {
      try {
        const mountRes = await cloudWb.ensureWorldsMounted([backup.workId], { reason: 'plot-world-undo' });
        if (mountRes && mountRes.ok === false) {
          const reason = safeText(mountRes.reason || mountRes.error || '回退世界云端世界书挂载失败').trim();
          showToast('warning', `撤销跳转前挂载失败：${reason}`);
          return { ok: false, reason, mountResult: mountRes };
        }
        invalidateWorldbookCache();
        await refreshParsedCharacters(true);
      } catch (err) {
        const reason = safeText(err?.message || err || '回退世界云端世界书挂载异常').trim();
        showToast('warning', `撤销跳转前挂载失败：${reason}`);
        return { ok: false, reason };
      }
    }
    await commitMvuChanges(stat => {
      stat.世界 = cloneJson(backup.worldSnapshot);
      if (backup.plotSnapshot) stat.剧情状态 = cloneJson(backup.plotSnapshot);
      if (backup.controlSnapshot) stat.控制 = cloneJson(backup.controlSnapshot);
      if (stat.身份 && backup.worldSnapshot?.地点?.显示名) {
        stat.身份.所在地点 = backup.worldSnapshot.地点.显示名;
      }
      syncUnlockedCharacterFormsInPlace(stat);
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
      restoredTitle: `${backup.workName} · ${formatChapterDisplay(backup.chapter, backup.chapterTitle)}`,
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
      syncUnlockedCharacterFormsInPlace(stat);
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
      syncUnlockedCharacterFormsInPlace(stat);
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
      syncUnlockedCharacterFormsInPlace(stat);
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
    if (!isSafeKey(charId)) return { ok: false, error: '无效角色ID', reason: '无效角色ID' };
    const cleanTarget = safeText(targetForm).trim();
    if (!cleanTarget) return { ok: false, error: '形态名称不能为空', reason: '形态名称不能为空' };

    const profile = getParsedCharacter(charId);
    const regChar = REG.characters?.[charId] || null;
    const state = currentState();
    const record = state.角色状态?.[charId];
    const mergedRawForms = collectMergedRawForms(charId, record, profile);
    const curFormRaw = safeText(record?.当前形态 || profile?.defaultForm || regChar?.defaultForm || '').trim();
    const unlockedForms = filterUnlockedForms(charId, mergedRawForms, state, curFormRaw);

    const sameFormName = (a, b) => {
      const sa = safeText(a).trim();
      const sb = safeText(b).trim();
      if (!sa || !sb) return false;
      return sa === sb || sa.toLowerCase() === sb.toLowerCase() || normalizeFormLookupKey(sa) === normalizeFormLookupKey(sb);
    };

    // R2-P1-01: Mainline spoiler gate — strictly reject switching to locked/disguised forms!
    if (isMainlineSpoilerGuarded(state)) {
      const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
      const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
      const sameWorld = !activeWorkId || !charWorkId || charWorkId === activeWorkId;
      if (sameWorld) {
        const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
        const unlockMap = (regChar?.formUnlockChapters && typeof regChar.formUnlockChapters === 'object')
          ? regChar.formUnlockChapters
          : (profile?.formUnlockChapters && typeof profile.formUnlockChapters === 'object' ? profile.formUnlockChapters : null);
        let lockedByChapter = false;
        if (unlockMap) {
          for (const [fName, reqCh] of Object.entries(unlockMap)) {
            if (sameFormName(fName, cleanTarget) && Number.isFinite(Number(reqCh)) && Number(reqCh) > activeChapter) {
              lockedByChapter = true;
              break;
            }
          }
        }
        const inUnlocked = unlockedForms.some(f => sameFormName(f, cleanTarget));
        const inKnownMerged = mergedRawForms.some(f => sameFormName(f, cleanTarget));
        if (lockedByChapter || (isCharacterDisguiseMasked(charId, state) && !inUnlocked) || (inKnownMerged && !inUnlocked)) {
          const msg = `主线剧透门控期禁止切换至未解锁形态「${cleanTarget}」`;
          return { ok: false, error: msg, reason: msg };
        }
      }
    }

    // Resolve canonical display name (never raw slug if canonical display form matches)
    const candidatePool = unlockedForms.length ? unlockedForms : mergedRawForms;
    let canonical = cleanTarget;
    const exactMatch = candidatePool.find(f => f === cleanTarget);
    if (exactMatch) {
      canonical = exactMatch;
    } else {
      const ciMatch = candidatePool.find(f => sameFormName(f, cleanTarget));
      if (ciMatch) canonical = ciMatch;
    }
    const availableForms = [];
    const seenForms = new Set();
    const pushForm = f => {
      const s = safeText(f).trim();
      if (!s || seenForms.has(s)) return;
      seenForms.add(s);
      availableForms.push(s);
    };
    unlockedForms.forEach(pushForm);
    pushForm(canonical);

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

    const nextStat = res?.data?.stat_data || null;
    clearManualVariantLock(charId, null);
    refreshStatusBars(nextStat);
    const nextVis = resolveCharacterVisual(charId, profile, canonical, nextStat);
    const portraitUrl = nextVis.portraitUrl || resolveMediaHelper().getCharacterPortraitUrl(charId, canonical, REG);
    const portraitWideUrl = nextVis.portraitWideUrl || '';
    dispatchHostEvent('ks:form-changed', {
      charId,
      form: canonical,
      forms: availableForms,
      portraitUrl,
      portraitWideUrl,
      avatarUrl: nextVis.avatarUrl,
      portraitKind: nextVis.portraitKind,
    });
    return {
      ok: true,
      charId,
      form: canonical,
      forms: availableForms,
      portraitUrl,
      portraitWideUrl,
      avatarUrl: nextVis.avatarUrl,
      portraitKind: nextVis.portraitKind,
    };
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
      const econ = resolveEconomyHelper();
      const res = await commitMvuChanges(stat => {
        stat.世界 = stat.世界 && typeof stat.世界 === 'object' ? stat.世界 : {};
        const prevTime = safeText(stat.世界.时间点 || '').trim();
        const prevParsed = prevTime ? econ.parseGameTimeDays(prevTime) : null;
        const nextParsed = econ.parseGameTimeDays(clean);
        const holding = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : null;
        const assetsMap = holding?.资产 && typeof holding.资产 === 'object' && !Array.isArray(holding.资产)
          ? holding.资产
          : (holding?.不动产资产 && typeof holding.不动产资产 === 'object' && !Array.isArray(holding.不动产资产) ? holding.不动产资产 : null);
        if (assetsMap && (prevParsed || nextParsed)) {
          Object.entries(assetsMap).forEach(([assetKey, asset]) => {
            if (!isSafeKey(assetKey) || !asset || typeof asset !== 'object' || Array.isArray(asset)) return;
            const status = safeText(asset.状态).trim();
            if (status !== '正常营业' && status !== '正常') return;
            const periodInc = Math.max(0, Math.round(Number(asset.周期收益) || 0));
            const periodDays = Math.max(0, Math.round(Number(asset.收益周期天数) || 0));
            if (periodInc <= 0 || periodDays <= 0) return;
            const lastRaw = safeText(asset.上次结算时间).trim();
            const probeNext = econ.computeDueAssetIncome(asset, clean);
            const needsAnchor = typeof probeNext?.needsTimeAnchor === 'boolean'
              ? probeNext.needsTimeAnchor
              : (!lastRaw || !econ.parseGameTimeDays(lastRaw));
            if (needsAnchor) {
              const prevCanAnchor = Boolean(
                prevTime
                && prevParsed
                && (!nextParsed || econ.computeDueAssetIncome({ ...asset, 上次结算时间: prevTime }, clean)?.needsTimeAnchor === false),
              );
              if (prevCanAnchor) {
                asset.上次结算时间 = prevTime;
              } else if (nextParsed) {
                asset.上次结算时间 = clean;
              }
            }
          });
        }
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
    if (!Number.isFinite(num) || num < 0) return { ok: false, reason: '金额必须为有效非负数字' };
    const curKey = safeText(currencyId).trim();
    const isStandardCredit = curKey === 'standard_credit' || curKey === '标准信用点';
    const econ = resolveEconomyHelper();
    const safeVal = isStandardCredit
      ? econ.normalizeDecimalCredit(clampNumber(num, 0, 999999999, 0))
      : Math.round(clampNumber(num, 0, 999999999, 0));
    const res = await commitMvuChanges(stat => {
      stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
      if (isStandardCredit) {
        stat.持有.标准信用点 = safeVal;
      } else if (!curKey || curKey === 'primary' || curKey === '金钱') {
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
        applied = Math.round(clampNumber(num, 0, 100, 0));
        stageName = desireStageFor(applied).name;
        rec.情欲度 = applied;
        rec._情欲阶段 = stageName;
        reconcileLiveHostStatDataInPlace(stat, { settleReceipts: false, isManualEdit: true });
      }
      return true;
    }, { source: `micro-edit-${metric}` });

    if (!found) return { ok: false, reason: '未找到目标角色记录' };
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, charId, metric, value: applied, stage: stageName };
  }

  // =========================================================================
  // 10. Custom Visuals IDB Engine & Strict CSS url() Hardening
  // =========================================================================
  let visualIdbPromise = null;
  let customVisualConfig = {
    schemaVersion: 1,
    backgroundUrl: '',
    backgroundLocalId: '',
    scrim: 42,
    characters: {},
    playerByScope: {},
    playerLocalByScope: {},
    playerScope: '',
  };
  let customVisualLocalIndex = { schemaVersion: 1, items: {} };

  function getPlayerVisualTwoPartKey(stateOrWorldId = null, explicitName = '') {
    if (typeof stateOrWorldId === 'string') {
      const wId = safeText(stateOrWorldId).trim();
      const pName = safeText(explicitName).trim();
      return (wId || pName) ? `${wId}::${pName}` : '';
    }
    const state = (stateOrWorldId && typeof stateOrWorldId === 'object') ? stateOrWorldId : currentState();
    const wId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const pName = safeText(state?.身份?.姓名 || '').trim();
    return (wId || pName) ? `${wId}::${pName}` : '';
  }

  function getPlayerVisualScopeKey(stateOrWorldId = null, explicitName = '') {
    const twoPart = getPlayerVisualTwoPartKey(stateOrWorldId, explicitName);
    if (!twoPart) return '';
    const chatId = resolveChatId();
    return chatId ? `${chatId}::${twoPart}` : twoPart;
  }

  function isConsoleOwnedVisualIdbKey(rawKey) {
    const key = safeText(rawKey).trim();
    if (!key) return false;
    if (/^(?:phone_wp_|persona_)/i.test(key)) return false;
    if (customVisualLocalIndex?.items && Object.prototype.hasOwnProperty.call(customVisualLocalIndex.items, key)) {
      return true;
    }
    if (key === customVisualConfig.backgroundLocalId) return true;
    if (key.startsWith(`${PLAYER_VISUAL_KEY}::`)) return true;
    if (key.startsWith('local_')) return true;
    return false;
  }

  function extractExplicitScopeKey(options = null) {
    if (typeof options === 'string') return safeText(options).trim();
    if (options && typeof options === 'object' && typeof options.scopeKey === 'string') {
      return safeText(options.scopeKey).trim();
    }
    return '';
  }

  function readScopedPlayerEntry(scopeKey) {
    const key = safeText(scopeKey).trim();
    if (!key || !isSafeKey(key)) return null;
    const raw = customVisualConfig.playerByScope?.[key];
    const directLocalId = safeText(customVisualConfig.playerLocalByScope?.[key] || '').trim();
    if (!raw && !directLocalId) return null;
    if (typeof raw === 'string') {
      const chk = normalizeCustomImageUrl(raw);
      if (!chk.ok && !directLocalId) return null;
      return { portraitUrl: chk.ok ? chk.url : '', avatarUrl: '', portraitLocalId: directLocalId, avatarLocalId: '' };
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const pUrl = normalizeCustomImageUrl(raw.portraitUrl).ok ? normalizeCustomImageUrl(raw.portraitUrl).url : '';
      const aUrl = normalizeCustomImageUrl(raw.avatarUrl).ok ? normalizeCustomImageUrl(raw.avatarUrl).url : '';
      const pLoc = safeText(raw.portraitLocalId || directLocalId).trim();
      const aLoc = safeText(raw.avatarLocalId).trim();
      if (!pUrl && !aUrl && !pLoc && !aLoc) return null;
      return { portraitUrl: pUrl, avatarUrl: aUrl, portraitLocalId: pLoc, avatarLocalId: aLoc };
    }
    if (directLocalId) {
      return { portraitUrl: '', avatarUrl: '', portraitLocalId: directLocalId, avatarLocalId: '' };
    }
    return null;
  }

  function deleteVisualIdbEntryAsync(id) {
    if (!id) return;
    const urlApi = HOST.URL || URL;
    const oldUrl = blobUrlMap.get(id);
    if (oldUrl) {
      try { urlApi?.revokeObjectURL?.(oldUrl); } catch {}
      blobUrlMap.delete(id);
    }
    if (customVisualLocalIndex.items && customVisualLocalIndex.items[id]) {
      delete customVisualLocalIndex.items[id];
    }
    openVisualIdb().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readwrite');
        tx.objectStore(VISUAL_IDB_STORE).delete(id);
      } catch {}
    }).catch(() => {});
  }

  // STRICT CSS url() HARDENING: rejects quotes, parens, backslashes, whitespace, javascript:/vbscript:
  function normalizeCustomImageUrl(raw, { allowTrustedBlob = false } = {}) {
    const text = safeText(raw).trim();
    if (!text) return { ok: false, error: '请输入图片链接。' };
    if (text.length > 2048) return { ok: false, error: '链接过长（超过 2048 字符）。' };
    if (/["'()\\\s<>`{}\u0000-\u001f\u007f]/.test(text)) {
      return { ok: false, error: '链接包含禁止字符（引号、括号、反斜杠、空白或控制字符），已拒绝。' };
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
      if (/["'()\\\s<>`{}\u0000-\u001f\u007f]/.test(parsed.href)) {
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
      const cleanPlayerByScope = {};
      if (raw.playerByScope && typeof raw.playerByScope === 'object' && !Array.isArray(raw.playerByScope)) {
        Object.entries(raw.playerByScope).forEach(([sk, val]) => {
          if (!isSafeKey(sk) || !val) return;
          if (typeof val === 'string') {
            const chk = normalizeCustomImageUrl(val);
            if (chk.ok) cleanPlayerByScope[sk] = { portraitUrl: chk.url, avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
          } else if (typeof val === 'object' && !Array.isArray(val)) {
            const pUrl = normalizeCustomImageUrl(val.portraitUrl).ok ? normalizeCustomImageUrl(val.portraitUrl).url : '';
            const aUrl = normalizeCustomImageUrl(val.avatarUrl).ok ? normalizeCustomImageUrl(val.avatarUrl).url : '';
            const pLoc = safeText(val.portraitLocalId).trim();
            const aLoc = safeText(val.avatarLocalId).trim();
            if (pUrl || aUrl || pLoc || aLoc) {
              cleanPlayerByScope[sk] = { portraitUrl: pUrl, avatarUrl: aUrl, portraitLocalId: pLoc, avatarLocalId: aLoc };
            }
          }
        });
      }
      const cleanPlayerLocalByScope = {};
      if (raw.playerLocalByScope && typeof raw.playerLocalByScope === 'object' && !Array.isArray(raw.playerLocalByScope)) {
        Object.entries(raw.playerLocalByScope).forEach(([sk, localId]) => {
          const cleanId = safeText(localId).trim();
          if (isSafeKey(sk) && cleanId) cleanPlayerLocalByScope[sk] = cleanId;
        });
      }
      customVisualConfig = {
        schemaVersion: 1,
        backgroundUrl: normalizeCustomImageUrl(raw.backgroundUrl).ok ? normalizeCustomImageUrl(raw.backgroundUrl).url : '',
        backgroundLocalId: safeText(raw.backgroundLocalId).trim(),
        scrim: clampNumber(raw.scrim, 0, 85, 42),
        characters: raw.characters && typeof raw.characters === 'object' ? raw.characters : {},
        playerByScope: cleanPlayerByScope,
        playerLocalByScope: cleanPlayerLocalByScope,
        playerScope: safeText(raw.playerScope || '').trim(),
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

  async function uploadCustomVisualBlob(slotKey, blob, options = null) {
    if (!isSafeKey(slotKey)) return { ok: false, error: '无效槽位键名' };
    const db = await openVisualIdb();
    if (!db) return { ok: false, error: '当前环境不支持 IndexedDB 本地存储' };

    const rawSlot = safeText(slotKey).trim();
    let isPlayerSlot = false;
    let playerKind = 'portrait';
    let playerScopeKey = extractExplicitScopeKey(options);

    if (rawSlot === PLAYER_VISUAL_KEY) {
      isPlayerSlot = true;
    } else if (rawSlot.startsWith(`${PLAYER_VISUAL_KEY}::`)) {
      isPlayerSlot = true;
      const tail = rawSlot.slice(PLAYER_VISUAL_KEY.length + 2);
      if (tail === 'portrait' || tail === 'avatar') {
        playerKind = tail;
      } else if (tail.endsWith('::portrait')) {
        playerKind = 'portrait';
        playerScopeKey = playerScopeKey || tail.slice(0, -10);
      } else if (tail.endsWith('::avatar')) {
        playerKind = 'avatar';
        playerScopeKey = playerScopeKey || tail.slice(0, -8);
      } else {
        playerScopeKey = playerScopeKey || tail;
      }
    }
    if (isPlayerSlot && !playerScopeKey) {
      playerScopeKey = getPlayerVisualScopeKey();
    }

    const id = isPlayerSlot && playerScopeKey
      ? (playerKind === 'avatar' ? `${PLAYER_VISUAL_KEY}::${playerScopeKey}::avatar` : `${PLAYER_VISUAL_KEY}::${playerScopeKey}`)
      : `local_${rawSlot}_${Date.now()}`;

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
    const prevObjUrl = blobUrlMap.get(id);
    if (prevObjUrl) {
      try { urlApi?.revokeObjectURL?.(prevObjUrl); } catch {}
    }
    const objUrl = typeof urlApi?.createObjectURL === 'function' ? urlApi.createObjectURL(blob) : '';
    if (objUrl) blobUrlMap.set(id, objUrl);
    customVisualLocalIndex.items[id] = { id, slotKey: rawSlot, scopeKey: playerScopeKey || '', updatedAt: Date.now() };

    if (rawSlot === 'background') {
      customVisualConfig.backgroundLocalId = id;
    } else if (isPlayerSlot && playerScopeKey && isSafeKey(playerScopeKey)) {
      customVisualConfig.playerByScope = customVisualConfig.playerByScope && typeof customVisualConfig.playerByScope === 'object'
        ? customVisualConfig.playerByScope
        : {};
      const existing = readScopedPlayerEntry(playerScopeKey) || { portraitUrl: '', avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
      existing[`${playerKind}LocalId`] = id;
      existing[`${playerKind}Url`] = '';
      customVisualConfig.playerByScope[playerScopeKey] = existing;
      customVisualConfig.playerLocalByScope = customVisualConfig.playerLocalByScope && typeof customVisualConfig.playerLocalByScope === 'object'
        ? customVisualConfig.playerLocalByScope
        : {};
      if (playerKind === 'portrait') customVisualConfig.playerLocalByScope[playerScopeKey] = id;
      customVisualConfig.playerScope = playerScopeKey;
    } else {
      const [charId, kind] = rawSlot.split('::');
      if (isSafeKey(charId) && (kind === 'avatar' || kind === 'portrait')) {
        customVisualConfig.characters[charId] = customVisualConfig.characters[charId] || {};
        customVisualConfig.characters[charId][`${kind}LocalId`] = id;
      }
    }
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, id, objectUrl: objUrl, scopeKey: playerScopeKey || '' };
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
            if (row?.id && row.blob && isConsoleOwnedVisualIdbKey(row.id) && !blobUrlMap.has(row.id)) {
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

  function setCustomVisualUrl(target, rawUrl, charId = '', options = null) {
    const isPlayerTarget = charId === PLAYER_VISUAL_KEY;
    const effScopeKey = isPlayerTarget ? (extractExplicitScopeKey(options) || getPlayerVisualScopeKey()) : '';

    if (!rawUrl || !safeText(rawUrl).trim()) {
      if (target === 'background') {
        customVisualConfig.backgroundUrl = '';
        customVisualConfig.backgroundLocalId = '';
      } else if (isPlayerTarget && (target === 'avatar' || target === 'portrait')) {
        if (effScopeKey && isSafeKey(effScopeKey)) {
          const existing = readScopedPlayerEntry(effScopeKey);
          if (existing) {
            if (existing[`${target}LocalId`]) deleteVisualIdbEntryAsync(existing[`${target}LocalId`]);
            existing[`${target}Url`] = '';
            existing[`${target}LocalId`] = '';
            if (!existing.portraitUrl && !existing.avatarUrl && !existing.portraitLocalId && !existing.avatarLocalId) {
              if (customVisualConfig.playerByScope) delete customVisualConfig.playerByScope[effScopeKey];
            } else {
              customVisualConfig.playerByScope[effScopeKey] = existing;
            }
          }
          deleteVisualIdbEntryAsync(target === 'avatar' ? `${PLAYER_VISUAL_KEY}::${effScopeKey}::avatar` : `${PLAYER_VISUAL_KEY}::${effScopeKey}`);
          if (customVisualConfig.playerLocalByScope && target === 'portrait') {
            delete customVisualConfig.playerLocalByScope[effScopeKey];
          }
        }
        if (customVisualConfig.characters?.[PLAYER_VISUAL_KEY] && (!customVisualConfig.playerScope || customVisualConfig.playerScope === effScopeKey)) {
          delete customVisualConfig.characters[PLAYER_VISUAL_KEY][`${target}Url`];
          delete customVisualConfig.characters[PLAYER_VISUAL_KEY][`${target}LocalId`];
          const rem = customVisualConfig.characters[PLAYER_VISUAL_KEY];
          if (!rem.portraitUrl && !rem.avatarUrl && !rem.portraitLocalId && !rem.avatarLocalId) {
            delete customVisualConfig.characters[PLAYER_VISUAL_KEY];
          }
        }
      } else if (isSafeKey(charId) && (target === 'avatar' || target === 'portrait')) {
        if (customVisualConfig.characters[charId]) {
          const prevLocalId = customVisualConfig.characters[charId][`${target}LocalId`];
          if (prevLocalId) deleteVisualIdbEntryAsync(prevLocalId);
          delete customVisualConfig.characters[charId][`${target}Url`];
          delete customVisualConfig.characters[charId][`${target}LocalId`];
          const rem = customVisualConfig.characters[charId];
          if (!rem.portraitUrl && !rem.avatarUrl && !rem.portraitLocalId && !rem.avatarLocalId) {
            delete customVisualConfig.characters[charId];
          }
        }
      }
      saveCustomVisualConfig();
      refreshStatusBars();
      return { ok: true, cleared: true, scopeKey: effScopeKey };
    }
    const check = normalizeCustomImageUrl(rawUrl);
    if (!check.ok) return check;
    if (target === 'background') {
      customVisualConfig.backgroundUrl = check.url;
      customVisualConfig.backgroundLocalId = '';
    } else if (isPlayerTarget && (target === 'avatar' || target === 'portrait')) {
      if (effScopeKey && isSafeKey(effScopeKey)) {
        customVisualConfig.playerByScope = customVisualConfig.playerByScope && typeof customVisualConfig.playerByScope === 'object'
          ? customVisualConfig.playerByScope
          : {};
        const existing = readScopedPlayerEntry(effScopeKey) || { portraitUrl: '', avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
        if (existing[`${target}LocalId`]) deleteVisualIdbEntryAsync(existing[`${target}LocalId`]);
        deleteVisualIdbEntryAsync(target === 'avatar' ? `${PLAYER_VISUAL_KEY}::${effScopeKey}::avatar` : `${PLAYER_VISUAL_KEY}::${effScopeKey}`);
        existing[`${target}Url`] = check.url;
        existing[`${target}LocalId`] = '';
        customVisualConfig.playerByScope[effScopeKey] = existing;
        if (customVisualConfig.playerLocalByScope && target === 'portrait') {
          delete customVisualConfig.playerLocalByScope[effScopeKey];
        }
        customVisualConfig.playerScope = effScopeKey;
      } else {
        customVisualConfig.characters[PLAYER_VISUAL_KEY] = customVisualConfig.characters[PLAYER_VISUAL_KEY] || {};
        customVisualConfig.characters[PLAYER_VISUAL_KEY][`${target}Url`] = check.url;
        customVisualConfig.characters[PLAYER_VISUAL_KEY][`${target}LocalId`] = '';
      }
    } else if (isSafeKey(charId) && (target === 'avatar' || target === 'portrait')) {
      customVisualConfig.characters[charId] = customVisualConfig.characters[charId] || {};
      customVisualConfig.characters[charId][`${target}Url`] = check.url;
      customVisualConfig.characters[charId][`${target}LocalId`] = '';
    } else {
      return { ok: false, error: '无效的图片配置目标' };
    }
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, url: check.url, scopeKey: effScopeKey };
  }

  function isKnownDistinctFormOfRecord(rec, formKey) {
    const normTarget = normalizeFormLookupKey(formKey);
    if (!normTarget || !rec || typeof rec !== 'object') return false;
    const defaultNorm = normalizeFormLookupKey(rec.defaultForm);
    if (defaultNorm && (defaultNorm === normTarget || defaultNorm.includes(normTarget) || normTarget.includes(defaultNorm))) {
      return false;
    }
    const known = [];
    if (Array.isArray(rec.forms)) {
      rec.forms.forEach(f => {
        const s = safeText(f).trim();
        if (s) known.push(s);
      });
    }
    if (rec.formPortraits && typeof rec.formPortraits === 'object') {
      Object.keys(rec.formPortraits).forEach(k => {
        const s = safeText(k).trim();
        if (s) known.push(s);
      });
    }
    for (const k of known) {
      const nk = normalizeFormLookupKey(k);
      if (!nk) continue;
      if (nk === normTarget) return true;
      if (nk.length >= 2 && normTarget.length >= 2 && (nk.includes(normTarget) || normTarget.includes(nk))) {
        return true;
      }
    }
    return false;
  }

  function resolveWidePortraitFromRecord(rec, formName = '') {
    if (!rec || typeof rec !== 'object') return '';
    const pickSafe = candidate => {
      const url = safeText(candidate).trim();
      return (url && normalizeCustomImageUrl(url).ok) ? url : '';
    };
    const formKey = safeText(formName).trim();
    const formWideMap = rec.formPortraitsWide && typeof rec.formPortraitsWide === 'object' && !Array.isArray(rec.formPortraitsWide)
      ? rec.formPortraitsWide
      : null;
    const hasWideMapEntries = Boolean(formWideMap && Object.keys(formWideMap).length > 0);
    const baseWide = pickSafe(rec.portraitWideUrl);

    if (formKey) {
      const hit = hasWideMapEntries ? lookupFormVisualUrl(formWideMap, formKey) : '';
      if (hit) return hit;
      if (hasWideMapEntries && isKnownDistinctFormOfRecord(rec, formKey)) {
        return '';
      }
      return baseWide;
    }
    if (hasWideMapEntries && rec.defaultForm) {
      const defaultHit = lookupFormVisualUrl(formWideMap, rec.defaultForm);
      if (defaultHit) return defaultHit;
    }
    return baseWide;
  }

  function resolveMediaHelper() {
    const fallbackCrop = (charId, registry = REG) => {
      const id = safeText(charId).trim();
      if (!id) return 'headshot';
      const ch = registry?.characters?.[id];
      if (ch?.avatarCrop === 'splash') return 'splash';
      if (ch?.avatarCrop === 'fullbody') return 'fullbody';
      return 'headshot';
    };
    const fallbackWidePortrait = (charId, formName, registry = REG) => {
      const id = safeText(charId).trim();
      if (!id) return '';
      let ch = registry?.characters?.[id] || null;
      if (!ch && Array.isArray(registry?.protagonists)) {
        const pro = registry.protagonists.find(p => p && (p.id === id || p.charId === id)) || null;
        if (pro) {
          ch = (pro.charId && registry?.characters?.[pro.charId])
            ? { ...registry.characters[pro.charId], ...pro }
            : pro;
        }
      }
      return resolveWidePortraitFromRecord(ch, formName);
    };
    const fallbackGetVariantCatalog = () => [];
    const fallbackResolveAutoVariant = (_charId, _roleState, _worldState, catalog) => {
      const list = Array.isArray(catalog) ? catalog : [];
      const def = list.find(x => x && (x.isDefault || x.id === 'default')) || list[0];
      return def?.id || 'default';
    };
    const fallbackResolveMaskToggle = () => null;
    if (typeof attachDualDomainImage === 'function' && typeof getCharacterPortraitUrl === 'function') {
      return {
        toFallbackMediaUrl: typeof toFallbackMediaUrl === 'function' ? toFallbackMediaUrl : () => '',
        resolveImageCandidates: typeof resolveImageCandidates === 'function'
          ? resolveImageCandidates
          : (url => (url ? [url] : [])),
        attachDualDomainImage,
        getCharacterPortraitUrl,
        getCharacterWidePortraitUrl: typeof getCharacterWidePortraitUrl === 'function'
          ? getCharacterWidePortraitUrl
          : fallbackWidePortrait,
        getCharacterAvatarCrop: typeof getCharacterAvatarCrop === 'function' ? getCharacterAvatarCrop : fallbackCrop,
        getCharacterVariantCatalog: typeof getCharacterVariantCatalog === 'function'
          ? getCharacterVariantCatalog
          : fallbackGetVariantCatalog,
        resolveAutoVariantId: typeof resolveAutoVariantId === 'function'
          ? resolveAutoVariantId
          : fallbackResolveAutoVariant,
        resolveMaskToggledVariant: typeof resolveMaskToggledVariant === 'function'
          ? resolveMaskToggledVariant
          : fallbackResolveMaskToggle,
      };
    }
    const primaryOrigin = safeText(REG?.mediaHosts?.primary || '').replace(/\/+$/, '');
    const fallbackOrigin = safeText(REG?.mediaHosts?.fallback || '').replace(/\/+$/, '');
    const fallbackToAlt = url => {
      const s = safeText(url).trim();
      if (!s || !primaryOrigin || !fallbackOrigin) return '';
      if (s.startsWith(`${primaryOrigin}/`)) return `${fallbackOrigin}/${s.slice(primaryOrigin.length + 1)}`;
      if (s.startsWith(`${fallbackOrigin}/`)) return `${primaryOrigin}/${s.slice(fallbackOrigin.length + 1)}`;
      return '';
    };
    const fallbackResolve = (url, hostRef) => {
      const trimmed = safeText(url).trim();
      if (!trimmed) return [];
      const check = normalizeCustomImageUrl(trimmed, { allowTrustedBlob: true });
      if (!check.ok && !trimmed.startsWith('data:image/')) return [];
      const alt = fallbackToAlt(trimmed);
      const cache = (hostRef || HOST).__KS_MEDIA_CACHE__;
      const list = alt && cache?.preferFallbackOrigin && primaryOrigin && trimmed.startsWith(`${primaryOrigin}/`)
        ? [alt, trimmed]
        : (alt ? [trimmed, alt] : [trimmed]);
      return list.filter((u, i) => u && list.indexOf(u) === i);
    };
    const fallbackAttach = (imgEl, url, options = {}) => {
      if (!imgEl || typeof imgEl !== 'object') return { candidates: [], state: 'monogram', cleanup() {} };
      const candidates = fallbackResolve(url, options.hostRef || HOST);
      if (!candidates.length) {
        if (options.hideOnFail !== false) imgEl.hidden = true;
        if (imgEl.dataset) imgEl.dataset.ksMediaState = 'monogram';
        options.onAllFailed?.(imgEl, url);
        return { candidates: [], state: 'monogram', cleanup() {} };
      }
      let idx = 0;
      const onError = () => {
        idx += 1;
        if (idx < candidates.length) {
          if (imgEl.dataset) imgEl.dataset.ksMediaState = 'fallback';
          imgEl.src = candidates[idx];
          options.onFallback?.(candidates[idx], imgEl);
          return;
        }
        imgEl.onerror = null;
        if (options.hideOnFail !== false) imgEl.hidden = true;
        if (imgEl.dataset) imgEl.dataset.ksMediaState = 'monogram';
        options.onAllFailed?.(imgEl, url);
      };
      imgEl.hidden = false;
      if (imgEl.style && imgEl.style.display === 'none') imgEl.style.display = '';
      if (imgEl.dataset) imgEl.dataset.ksMediaState = 'loaded';
      imgEl.onerror = onError;
      imgEl.src = candidates[0];
      return { candidates, state: 'loaded', cleanup() { if (imgEl.onerror === onError) imgEl.onerror = null; } };
    };
    const fallbackPortrait = (charId, formName, registry = REG) => {
      const id = safeText(charId).trim();
      if (!id) return '';
      const ch = registry?.characters?.[id];
      if (!ch || typeof ch !== 'object') return '';
      const f = safeText(formName).trim();
      if (f && typeof ch.formPortraits?.[f] === 'string' && ch.formPortraits[f].trim()) {
        return ch.formPortraits[f].trim();
      }
      if (!f && ch.defaultForm && typeof ch.formPortraits?.[ch.defaultForm] === 'string' && ch.formPortraits[ch.defaultForm].trim()) {
        return ch.formPortraits[ch.defaultForm].trim();
      }
      return safeText(ch.portraitUrl || ch.avatarUrl || '').trim();
    };
    return {
      toFallbackMediaUrl: fallbackToAlt,
      resolveImageCandidates: fallbackResolve,
      attachDualDomainImage: fallbackAttach,
      getCharacterPortraitUrl: fallbackPortrait,
      getCharacterWidePortraitUrl: fallbackWidePortrait,
      getCharacterAvatarCrop: fallbackCrop,
      getCharacterVariantCatalog: fallbackGetVariantCatalog,
      resolveAutoVariantId: fallbackResolveAutoVariant,
      resolveMaskToggledVariant: fallbackResolveMaskToggle,
    };
  }

  function normalizePortraitKind(rawKind, avatarCrop = 'headshot') {
    const clean = safeText(rawKind).trim().toLowerCase();
    if (clean === 'standing' || clean === 'headshot' || clean === 'splash') return clean;
    if (avatarCrop === 'splash') return 'splash';
    if (avatarCrop === 'fullbody') return 'standing';
    return 'headshot';
  }

  function normalizeFormLookupKey(name) {
    return safeText(name).trim().toLowerCase().replace(/[\s·•\-_/()（）【】[\]]+/g, '');
  }

  function lookupFormVisualUrl(formMap, formKey) {
    if (!formMap || typeof formMap !== 'object' || Array.isArray(formMap)) return '';
    const rawKey = safeText(formKey).trim();
    if (!rawKey) return '';
    const pickSafe = candidate => {
      const url = safeText(candidate).trim();
      return (url && normalizeCustomImageUrl(url).ok) ? url : '';
    };
    const exact = pickSafe(formMap[rawKey]);
    if (exact) return exact;
    const lowerTarget = rawKey.toLowerCase();
    const normTarget = normalizeFormLookupKey(rawKey);
    const entries = Object.entries(formMap);
    for (const [k, v] of entries) {
      if (safeText(k).trim().toLowerCase() === lowerTarget) {
        const hit = pickSafe(v);
        if (hit) return hit;
      }
    }
    if (normTarget) {
      for (const [k, v] of entries) {
        if (normalizeFormLookupKey(k) === normTarget) {
          const hit = pickSafe(v);
          if (hit) return hit;
        }
      }
      if (normTarget.length >= 2) {
        for (const [k, v] of entries) {
          const nk = normalizeFormLookupKey(k);
          if (nk.length >= 2 && (normTarget.startsWith(nk) || nk.startsWith(normTarget))) {
            const hit = pickSafe(v);
            if (hit) return hit;
          }
        }
      }
    }
    return '';
  }

  function resolveSpoilerSafeVisualForm(charId, rawFormKey, profile = null, stateOverride = null) {
    const id = safeText(charId).trim();
    const regChar = id ? REG.characters?.[id] : null;
    const state = stateOverride || currentState();
    const rawForm = safeText(rawFormKey).trim();
    const fallbackForm = safeText(profile?.defaultForm || regChar?.defaultForm || '').trim();
    if (!id) return rawForm || fallbackForm;

    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const charWorkId = safeText(regChar?.worldId || regChar?.workId || profile?.workId || '').trim();
    const activeChapter = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));

    const byChMap = (regChar?.defaultFormByChapter && typeof regChar.defaultFormByChapter === 'object')
      ? regChar.defaultFormByChapter
      : (profile?.defaultFormByChapter && typeof profile.defaultFormByChapter === 'object' ? profile.defaultFormByChapter : null);
    const defaultByCh = byChMap
      ? safeText(byChMap[activeChapter] ?? byChMap[String(activeChapter)] ?? '').trim()
      : '';

    if (isCharacterDisguiseMasked(id, state)) {
      const openingMaskName = resolveChapterOpeningDisplayName(id, state, profile);
      const knownForms = Array.isArray(regChar?.forms) && regChar.forms.length
        ? regChar.forms
        : (Array.isArray(profile?.forms) ? profile.forms : []);
      const filtered = knownForms.length ? filterUnlockedForms(id, knownForms, state, '') : [];
      return defaultByCh || openingMaskName || fallbackForm || filtered[0] || '';
    }

    if (isMainlineSpoilerGuarded(state) && (!activeWorkId || !charWorkId || charWorkId === activeWorkId)) {
      const safeFallback = defaultByCh || fallbackForm;
      const unlockMap = (regChar?.formUnlockChapters && typeof regChar.formUnlockChapters === 'object')
        ? regChar.formUnlockChapters
        : (profile?.formUnlockChapters && typeof profile.formUnlockChapters === 'object' ? profile.formUnlockChapters : null);
      if (rawForm && unlockMap) {
        const reqCh = Number(unlockMap[rawForm]);
        if (Number.isFinite(reqCh) && reqCh > activeChapter) {
          return safeFallback || '';
        }
        const normRaw = normalizeFormLookupKey(rawForm);
        if (normRaw) {
          for (const [fName, ch] of Object.entries(unlockMap)) {
            if (normalizeFormLookupKey(fName) === normRaw && Number.isFinite(Number(ch)) && Number(ch) > activeChapter) {
              return safeFallback || '';
            }
          }
        }
      }
      if (!rawForm && defaultByCh) {
        return defaultByCh;
      }
    }

    return rawForm || fallbackForm;
  }

  // =========================================================================
  // 10b. Stage v0.3.9 Global Safe Mode (Boss Key), Multi-Variant Catalog,
  //      Per-Chat Manual Lock & Endministrator Mask Toggle
  // =========================================================================
  let globalSafeMode = false;
  const manualVariantLocks = new Map();
  let activeLightboxController = null;

  function parseSafeModeStoredValue(raw) {
    if (raw === true || raw === 1) return true;
    if (raw === false || raw === 0 || raw === null || raw === undefined) return false;
    if (typeof raw === 'object') return Boolean(raw.enabled ?? raw.safeMode);
    const s = safeText(raw).trim().toLowerCase();
    if (!s || s === 'false' || s === '0' || s === 'off' || s === 'no') return false;
    if (s === 'true' || s === '1' || s === 'on' || s === 'yes') return true;
    try {
      const parsed = JSON.parse(s);
      if (typeof parsed === 'boolean') return parsed;
      if (parsed && typeof parsed === 'object') return Boolean(parsed.enabled ?? parsed.safeMode);
    } catch {}
    return false;
  }

  function loadSafeModePreference() {
    try {
      const raw = HOST.localStorage?.getItem?.(SAFE_MODE_STORAGE_KEY);
      globalSafeMode = parseSafeModeStoredValue(raw);
    } catch {
      globalSafeMode = false;
    }
    return globalSafeMode;
  }

  function getSafeMode() {
    return Boolean(globalSafeMode);
  }

  function buildVariantLockKey(charId, effectiveForm = '') {
    const cid = safeText(charId).trim();
    if (!cid) return '';
    const chatKey = resolveChatId() || `__ephemeral_${chatEpoch}__`;
    const formPart = normalizeFormLookupKey(effectiveForm || '') || '__base__';
    return `${chatKey}::${cid}::${formPart}`;
  }

  function getManualVariantLock(charId, effectiveForm = '') {
    const key = buildVariantLockKey(charId, effectiveForm);
    return key ? safeText(manualVariantLocks.get(key)?.variantId || '').trim() : '';
  }

  function setManualVariantLock(charId, effectiveForm = '', variantId = '') {
    const key = buildVariantLockKey(charId, effectiveForm);
    if (!key) return '';
    const vid = safeText(variantId).trim();
    if (!vid) {
      manualVariantLocks.delete(key);
      return '';
    }
    manualVariantLocks.set(key, {
      charId: safeText(charId).trim(),
      effectiveForm: safeText(effectiveForm).trim(),
      variantId: vid,
      at: Date.now(),
    });
    return vid;
  }

  function clearManualVariantLock(charId, effectiveForm = null) {
    const cid = safeText(charId).trim();
    if (!cid) return;
    if (effectiveForm !== null && effectiveForm !== undefined) {
      const key = buildVariantLockKey(cid, effectiveForm);
      if (key) manualVariantLocks.delete(key);
      return;
    }
    const chatKey = resolveChatId() || `__ephemeral_${chatEpoch}__`;
    const prefix = `${chatKey}::${cid}::`;
    for (const k of Array.from(manualVariantLocks.keys())) {
      if (k.startsWith(prefix)) manualVariantLocks.delete(k);
    }
  }

  function isVariantEntrySafe(item) {
    if (!item || typeof item !== 'object') return false;
    if (item.safe === false) return false;
    const grp = safeText(item.group).trim();
    if (grp === 'intimate_preview' || grp === 'intimate_s1' || grp === 'intimate_s2' || grp === 'intimate_s3') {
      return false;
    }
    return true;
  }

  function pruneUnsafeManualVariantLocks() {
    const media = resolveMediaHelper();
    for (const [lockKey, entry] of Array.from(manualVariantLocks.entries())) {
      if (!entry || !entry.charId || !entry.variantId) {
        manualVariantLocks.delete(lockKey);
        continue;
      }
      const safeCatalog = media.getCharacterVariantCatalog(
        entry.charId,
        entry.effectiveForm || '',
        { safeMode: true },
        REG,
      );
      const stillValid = Array.isArray(safeCatalog) && safeCatalog.some(v => v && v.id === entry.variantId && isVariantEntrySafe(v));
      if (!stillValid) {
        manualVariantLocks.delete(lockKey);
      }
    }
  }

  function resolveCharacterActiveVariant(charId, profile = null, currentForm = '', stateOverride = null, options = {}) {
    const cid = safeText(charId).trim();
    const opts = options && typeof options === 'object' ? options : {};
    const safeMode = opts.safeMode !== undefined ? Boolean(opts.safeMode) : getSafeMode();
    const state = stateOverride || currentState();
    const resolvedProfile = profile || (cid ? getParsedCharacter(cid) : null);
    const effForm = resolveSpoilerSafeVisualForm(cid, currentForm, resolvedProfile, state);
    const media = resolveMediaHelper();
    const rawCatalog = cid
      ? media.getCharacterVariantCatalog(cid, effForm, { safeMode }, REG)
      : [];
    const catalog = Array.isArray(rawCatalog)
      ? rawCatalog.filter(v => v && typeof v === 'object' && v.id && (!safeMode || isVariantEntrySafe(v)))
      : [];

    let lockedVariant = null;
    if (cid && !opts.ignoreManualLock) {
      const lockedId = getManualVariantLock(cid, effForm);
      if (lockedId) {
        lockedVariant = catalog.find(v => v.id === lockedId) || null;
        if (!lockedVariant) {
          // Boss-key enforcement or form switch invalidated stale/unsafe lock immediately!
          clearManualVariantLock(cid, effForm);
        }
      }
    }

    const roleRec = cid ? (state?.角色状态?.[cid] || null) : null;
    const worldObj = state?.世界 || null;
    const autoVariantId = catalog.length
      ? safeText(media.resolveAutoVariantId(cid, roleRec, worldObj, catalog, {
          safeMode,
          plotState: state?.剧情状态 || null,
        })).trim()
      : 'default';

    const autoVariant = catalog.find(v => v.id === autoVariantId) || catalog[0] || null;
    const activeVariant = lockedVariant || autoVariant || null;
    const activeIndex = activeVariant ? Math.max(0, catalog.findIndex(v => v.id === activeVariant.id)) : 0;

    return {
      charId: cid,
      effectiveForm: effForm,
      catalog,
      activeVariant,
      activeIndex,
      autoVariantId: autoVariant?.id || 'default',
      isManualLocked: Boolean(lockedVariant),
      hasMultiple: catalog.length >= 2,
      hasMaskedVariants: catalog.some(v => v.masked === true),
      safeMode,
    };
  }

  function syncSafeModeDomForRoot(root) {
    if (!root) return;
    const enabled = getSafeMode();
    writeDataAttr(root, 'data-ks-safe-mode', 'ksSafeMode', enabled ? 'true' : 'false');
    queryAll(root, '[data-field="safeModeBtn"], [data-ks-status-action="toggle-safe-mode"], [data-ks-action="toggle-safe-mode"]').forEach(btn => {
      btn.setAttribute?.('aria-pressed', enabled ? 'true' : 'false');
      btn.classList?.toggle?.('is-active', enabled);
      btn.classList?.toggle?.('custom-is-active', enabled);
    });
    queryAll(root, '[data-field="safeModeLabel"]').forEach(lbl => {
      lbl.textContent = enabled ? '安全模式·开' : '安全模式';
    });
  }

  function setSafeMode(nextVal, options = {}) {
    const enabled = Boolean(nextVal);
    const prev = globalSafeMode;
    globalSafeMode = enabled;
    try {
      HOST.localStorage?.setItem?.(SAFE_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {}
    if (enabled) {
      pruneUnsafeManualVariantLocks();
    }
    if (DOC && !destroyed) {
      queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => {
        syncSafeModeDomForRoot(root);
        syncStatusRootBackdrop(root);
      });
    }
    if (activeLightboxController && typeof activeLightboxController.syncSafeMode === 'function') {
      try { activeLightboxController.syncSafeMode(enabled); } catch {}
    }
    if (options?.silent !== true) {
      dispatchHostEvent('ks:safe-mode-changed', {
        enabled,
        safeMode: enabled,
        changed: enabled !== prev,
        source: safeText(options?.source || 'console'),
      });
    }
    return enabled;
  }

  function toggleSafeMode(options = {}) {
    return setSafeMode(!getSafeMode(), options);
  }

  function refreshBackdropsForChar(charId, sourceRoot = null) {
    if (!DOC || destroyed) return;
    const roots = queryAll(DOC, STATUS_ROOT_SELECTOR);
    roots.forEach(root => {
      const bState = backdropStateByRoot.get(root);
      if (root === sourceRoot || !charId || bState?.targetRoleId === charId || bState?.variantTarget?.charId === charId) {
        syncStatusRootBackdrop(root);
      }
    });
  }

  function selectCharacterVariant(charId, variantId, options = {}) {
    const cid = safeText(charId).trim();
    const vid = safeText(variantId).trim();
    if (!cid || !vid) return { ok: false, reason: '缺少角色ID或立绘ID' };
    const state = options.state || currentState();
    const profile = getParsedCharacter(cid);
    const roleRec = state?.角色状态?.[cid] || null;
    const rawForm = safeText(options.formName ?? roleRec?.当前形态 ?? '').trim();
    const info = resolveCharacterActiveVariant(cid, profile, rawForm, state, { ignoreManualLock: true });
    const target = info.catalog.find(v => v.id === vid) || null;
    if (!target) {
      return { ok: false, reason: getSafeMode() ? '安全模式下已拦截非安全立绘或目标不存在' : '未找到目标立绘变体' };
    }
    if (options.manual !== false) {
      setManualVariantLock(cid, info.effectiveForm, target.id);
    }
    refreshBackdropsForChar(cid, options.sourceRoot || null);
    if (options.silent !== true) {
      dispatchHostEvent('ks:variant-changed', {
        charId: cid,
        formName: info.effectiveForm,
        variantId: target.id,
        variant: target,
        manual: options.manual !== false,
        source: safeText(options.source || 'console'),
      });
    }
    return { ok: true, charId: cid, effectiveForm: info.effectiveForm, variant: target, catalog: info.catalog };
  }

  function resetCharacterVariantAuto(charId, formName = '', options = {}) {
    const cid = safeText(charId).trim();
    if (!cid) return { ok: false, reason: '缺少角色ID' };
    const state = options.state || currentState();
    const profile = getParsedCharacter(cid);
    const roleRec = state?.角色状态?.[cid] || null;
    const rawForm = safeText(formName || roleRec?.当前形态 || '').trim();
    const effForm = resolveSpoilerSafeVisualForm(cid, rawForm, profile, state);
    clearManualVariantLock(cid, effForm);
    refreshBackdropsForChar(cid, options.sourceRoot || null);
    const resolved = resolveCharacterActiveVariant(cid, profile, effForm, state);
    if (options.silent !== true) {
      dispatchHostEvent('ks:variant-changed', {
        charId: cid,
        formName: resolved.effectiveForm,
        variantId: resolved.activeVariant?.id || 'default',
        variant: resolved.activeVariant,
        resetAuto: true,
        manual: false,
        source: safeText(options.source || 'console-auto'),
      });
    }
    return { ok: true, ...resolved };
  }

  function toggleCharacterMask(charId, formName = '', stateOverride = null, options = {}) {
    const cid = safeText(charId).trim();
    if (!cid) return { ok: false, reason: '缺少角色ID' };
    const state = stateOverride || currentState();
    const profile = getParsedCharacter(cid);
    const roleRec = state?.角色状态?.[cid] || null;
    const rawForm = safeText(formName || roleRec?.当前形态 || '').trim();
    const info = resolveCharacterActiveVariant(cid, profile, rawForm, state);
    if (!info.hasMaskedVariants || !info.catalog.length) {
      return { ok: false, reason: '当前角色无可用面具变体' };
    }
    const media = resolveMediaHelper();
    const curVar = info.activeVariant || info.catalog[0];
    const targetMasked = typeof options.targetMasked === 'boolean' ? options.targetMasked : !Boolean(curVar?.masked);
    const nextVar = media.resolveMaskToggledVariant(curVar, targetMasked, info.catalog);
    if (!nextVar || !nextVar.id) {
      return { ok: false, reason: '未找到目标面具状态立绘' };
    }
    return selectCharacterVariant(cid, nextVar.id, {
      ...options,
      formName: info.effectiveForm,
      state,
      manual: true,
      source: options.source || 'console-mask-toggle',
    });
  }

  function resolveCharacterVisual(charId, profile, currentForm = '', stateOverride = null) {
    const cfg = customVisualConfig.characters?.[charId] || {};
    const avatarLocal = cfg.avatarLocalId ? blobUrlMap.get(cfg.avatarLocalId) : '';
    const portraitLocal = cfg.portraitLocalId ? blobUrlMap.get(cfg.portraitLocalId) : '';
    const customAvatarUrl = avatarLocal || (normalizeCustomImageUrl(cfg.avatarUrl).ok ? cfg.avatarUrl : '');
    const customPortraitUrl = portraitLocal || (normalizeCustomImageUrl(cfg.portraitUrl).ok ? cfg.portraitUrl : '');
    const media = resolveMediaHelper();
    const regChar = REG.characters?.[charId] || null;
    const effForm = resolveSpoilerSafeVisualForm(charId, currentForm, profile, stateOverride);

    const pickValid = raw => {
      const clean = safeText(raw).trim();
      return (clean && normalizeCustomImageUrl(clean).ok) ? clean : '';
    };

    // Portrait resolution: user custom portrait > formPortraits[effForm] > regChar.portraitUrl > profile.portraitUrl > fallback avatarUrl
    const formPortraitUrl = lookupFormVisualUrl(regChar?.formPortraits, effForm)
      || lookupFormVisualUrl(profile?.formPortraits, effForm);
    const directPortraitUrl = pickValid(regChar?.portraitUrl)
      || pickValid(profile?.portraitUrl);
    const mediaFallbackPortrait = (!formPortraitUrl && !directPortraitUrl)
      ? pickValid(media.getCharacterPortraitUrl(charId, effForm, REG))
      : '';

    // Wide 16:9 CG resolution (v0.3.7): strictly spoiler-safe via effForm & distinct-form guard; NEVER overrides user custom portrait!
    const regWidePortraitUrl = pickValid(media.getCharacterWidePortraitUrl(charId, effForm, REG))
      || resolveWidePortraitFromRecord(regChar, effForm)
      || resolveWidePortraitFromRecord(profile, effForm)
      || '';

    // Avatar resolution: user custom avatar > formAvatars[effForm] > regChar.avatarUrl > profile.avatarUrl > fallback portraitUrl
    const formAvatarUrl = lookupFormVisualUrl(regChar?.formAvatars, effForm)
      || lookupFormVisualUrl(profile?.formAvatars, effForm);
    const directAvatarUrl = pickValid(regChar?.avatarUrl)
      || pickValid(profile?.avatarUrl);

    const regPortraitUrl = formPortraitUrl || directPortraitUrl || mediaFallbackPortrait || formAvatarUrl || directAvatarUrl || '';
    const regAvatarUrl = formAvatarUrl || directAvatarUrl || regPortraitUrl || '';

    const baseAvatarCrop = media.getCharacterAvatarCrop(charId, REG);
    const portraitKind = normalizePortraitKind(regChar?.portraitKind || profile?.portraitKind, baseAvatarCrop);
    // R2-P1-03: When active form avatar resolves to a 2:3 standing portrait (e.g. Ch2 Ashley via formAvatars),
    // focus the circular avatar on head/face via 'fullbody' crop; switching to 600x600 Cinderella restores 'headshot'!
    const avatarIsFromStandingPortrait = Boolean(
      !customAvatarUrl
      && regAvatarUrl
      && portraitKind === 'standing'
      && (regAvatarUrl === regPortraitUrl || regAvatarUrl === formPortraitUrl || regAvatarUrl === directPortraitUrl),
    );
    const avatarCrop = avatarIsFromStandingPortrait ? 'fullbody' : baseAvatarCrop;

    const regMonogramSvg = REG.visualFallbacks?.characterMonograms?.[charId]?.svgDataUri || '';
    const fallbackSvg = regMonogramSvg || buildMonogramSvgDataUri(
      profile?.monogram || profile?.displayName?.slice(0, 1) || regChar?.name?.slice(0, 1) || '?',
      profile?.avatarBg || regChar?.avatarBg || '#0ea5e9',
      getWorldEntry(profile?.workId || regChar?.worldId)?.accentColor || '#f59e0b',
    );
    const variantInfo = resolveCharacterActiveVariant(charId, profile, currentForm, stateOverride);
    const activeVariant = !customPortraitUrl ? variantInfo.activeVariant : null;
    const variantVerticalUrl = (activeVariant && !activeVariant.isDefault) ? pickValid(activeVariant.v) : '';
    const variantWideUrl = (activeVariant && !activeVariant.isDefault) ? pickValid(activeVariant.h) : '';
    const useVariantArt = Boolean(!customPortraitUrl && activeVariant && !activeVariant.isDefault && (variantVerticalUrl || variantWideUrl));

    const resolvedAvatar = customAvatarUrl || regAvatarUrl || fallbackSvg;
    const resolvedPortrait = customPortraitUrl || (useVariantArt ? (variantVerticalUrl || variantWideUrl) : regPortraitUrl) || '';
    const resolvedWidePortrait = customPortraitUrl
      ? ''
      : (useVariantArt ? variantWideUrl : regWidePortraitUrl);
    return {
      avatarUrl: resolvedAvatar,
      avatarIsDualDomain: !customAvatarUrl && Boolean(regAvatarUrl),
      portraitUrl: resolvedPortrait,
      portraitIsDualDomain: !customPortraitUrl && Boolean(resolvedPortrait),
      portraitWideUrl: resolvedWidePortrait,
      portraitWideIsDualDomain: !customPortraitUrl && Boolean(resolvedWidePortrait),
      hasWidePortrait: Boolean(resolvedWidePortrait),
      portraitKind,
      avatarCrop,
      effectiveForm: effForm,
      hasCustomPortrait: Boolean(customPortraitUrl),
      hasPortrait: Boolean(resolvedPortrait || resolvedWidePortrait),
      hasCustomAvatar: Boolean(customAvatarUrl),
      registryAvatarUrl: regAvatarUrl,
      registryPortraitUrl: regPortraitUrl,
      registryPortraitWideUrl: regWidePortraitUrl,
      variantInfo,
      variantCatalog: variantInfo.catalog,
      activeVariant: variantInfo.activeVariant,
      activeVariantId: variantInfo.activeVariant?.id || 'default',
      isVariantManualLocked: variantInfo.isManualLocked,
      hasMultipleVariants: variantInfo.hasMultiple,
      hasMaskedVariants: variantInfo.hasMaskedVariants,
      fallbackSvg,
      monogram: profile?.monogram || profile?.displayName?.slice(0, 1) || regChar?.name?.slice(0, 1) || '?',
      avatarBg: profile?.avatarBg || regChar?.avatarBg || '#0ea5e9',
    };
  }

  function resolvePlayerVisual(stateOverride = null) {
    const state = stateOverride || currentState();
    const identity = state?.身份 || {};
    const worldCfg = getWorldEntry(state?.世界?.作品ID);
    const playerName = safeText(identity.姓名 || '旅人').trim() || '旅人';
    const scopeKey = getPlayerVisualScopeKey(state);
    const monogram = playerName.slice(0, 1).toUpperCase() || '我';
    const fallbackSvg = buildMonogramSvgDataUri(
      monogram,
      worldCfg?.themeColor || '#0ea5e9',
      worldCfg?.accentColor || '#f59e0b',
    );

    // Priority 1: Current chat + world + protagonist scope custom visual (with safe legacy 2-part fallback)
    const twoPartScope = getPlayerVisualTwoPartKey(state);
    const legacyOwnerScope = safeText(customVisualConfig.playerScope || '').trim();
    const allowTwoPartFallback = Boolean(
      twoPartScope
      && twoPartScope !== scopeKey
      && (!legacyOwnerScope || legacyOwnerScope === twoPartScope || legacyOwnerScope === scopeKey),
    );
    const scopedEntry = readScopedPlayerEntry(scopeKey)
      || (allowTwoPartFallback ? readScopedPlayerEntry(twoPartScope) : null);
    const matchedScopeKey = readScopedPlayerEntry(scopeKey) ? scopeKey : (allowTwoPartFallback ? twoPartScope : scopeKey);
    const scopedPortraitLocal = (scopedEntry?.portraitLocalId && blobUrlMap.get(scopedEntry.portraitLocalId))
      || (scopeKey && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${scopeKey}`))
      || (scopeKey && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${scopeKey}::portrait`))
      || (allowTwoPartFallback && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${twoPartScope}`))
      || (allowTwoPartFallback && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${twoPartScope}::portrait`))
      || '';
    const scopedAvatarLocal = (scopedEntry?.avatarLocalId && blobUrlMap.get(scopedEntry.avatarLocalId))
      || (scopeKey && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${scopeKey}::avatar`))
      || (allowTwoPartFallback && blobUrlMap.get(`${PLAYER_VISUAL_KEY}::${twoPartScope}::avatar`))
      || '';
    const scopedPortraitUrl = scopedPortraitLocal
      || (scopedEntry?.portraitUrl || '')
      || scopedAvatarLocal
      || (scopedEntry?.avatarUrl || '');
    const scopedAvatarUrl = scopedAvatarLocal
      || (scopedEntry?.avatarUrl || '')
      || scopedPortraitUrl;
    if (scopedPortraitUrl) {
      return {
        hasPortrait: true,
        portraitUrl: scopedPortraitUrl,
        portraitWideUrl: '',
        hasWidePortrait: false,
        avatarUrl: scopedAvatarUrl || scopedPortraitUrl,
        isDualDomain: false,
        portraitIsDualDomain: false,
        portraitWideIsDualDomain: false,
        avatarIsDualDomain: false,
        portraitKind: 'headshot',
        effectiveForm: '',
        source: 'custom',
        crop: 'headshot',
        monogram,
        fallbackSvg,
        displayName: playerName,
        charId: PLAYER_VISUAL_KEY,
        scopeKey: matchedScopeKey,
      };
    }

    // Priority 2: Canon protagonist official dual-domain portrait (NEVER hijacked by another chat's global __KS_PLAYER__!)
    const isCanonProtag = state?.世界线?.是否是原著主角 === true;
    const protagId = isCanonProtag ? safeText(state?.世界线?.扮演原著主角ID || '').trim() : '';
    if (protagId) {
      const media = resolveMediaHelper();
      const protagRoleRec = state?.角色状态?.[protagId] || null;
      const rawProtagForm = safeText(protagRoleRec?.当前形态 || '').trim();
      const regChar = REG.characters?.[protagId] || null;
      const worldProtag = Array.isArray(worldCfg?.protagonists)
        ? worldCfg.protagonists.find(p => p && (p.charId === protagId || p.id === protagId))
        : null;
      const protagForm = resolveSpoilerSafeVisualForm(protagId, rawProtagForm, parsedCharactersById.get(protagId), state);
      const pickValid = raw => {
        const clean = safeText(raw).trim();
        return (clean && normalizeCustomImageUrl(clean).ok) ? clean : '';
      };
      const formPortrait = lookupFormVisualUrl(regChar?.formPortraits, protagForm)
        || lookupFormVisualUrl(worldProtag?.formPortraits, protagForm);
      const rawPortraitUrl = formPortrait
        || pickValid(regChar?.portraitUrl)
        || pickValid(worldProtag?.portraitUrl)
        || pickValid(media.getCharacterPortraitUrl(protagId, protagForm, REG))
        || pickValid(regChar?.avatarUrl)
        || pickValid(worldProtag?.avatarUrl);
      const rawWidePortraitUrl = pickValid(media.getCharacterWidePortraitUrl(protagId, protagForm, REG))
        || resolveWidePortraitFromRecord(regChar, protagForm)
        || resolveWidePortraitFromRecord(worldProtag, protagForm)
        || '';
      const formAvatar = lookupFormVisualUrl(regChar?.formAvatars, protagForm)
        || lookupFormVisualUrl(worldProtag?.formAvatars, protagForm);
      const rawAvatarUrl = formAvatar
        || pickValid(regChar?.avatarUrl)
        || pickValid(worldProtag?.avatarUrl)
        || rawPortraitUrl;
      const protagVariantInfo = resolveCharacterActiveVariant(protagId, parsedCharactersById.get(protagId), protagForm, state);
      const protagActiveVar = protagVariantInfo.activeVariant;
      const protagVarV = (protagActiveVar && !protagActiveVar.isDefault) ? pickValid(protagActiveVar.v) : '';
      const protagVarH = (protagActiveVar && !protagActiveVar.isDefault) ? pickValid(protagActiveVar.h) : '';
      const useProtagVar = Boolean(protagActiveVar && !protagActiveVar.isDefault && (protagVarV || protagVarH));
      const finalProtagPortrait = useProtagVar ? (protagVarV || protagVarH) : rawPortraitUrl;
      const finalProtagWide = useProtagVar ? protagVarH : rawWidePortraitUrl;
      if (finalProtagPortrait || finalProtagWide) {
        const crop = worldProtag?.avatarCrop === 'splash' || regChar?.avatarCrop === 'splash'
          ? 'splash'
          : (worldProtag?.avatarCrop === 'fullbody' || regChar?.avatarCrop === 'fullbody'
            ? 'fullbody'
            : media.getCharacterAvatarCrop(protagId, REG));
        const portraitKind = normalizePortraitKind(regChar?.portraitKind || worldProtag?.portraitKind, crop);
        return {
          hasPortrait: true,
          portraitUrl: finalProtagPortrait || finalProtagWide,
          portraitWideUrl: finalProtagWide,
          hasWidePortrait: Boolean(finalProtagWide),
          avatarUrl: rawAvatarUrl || finalProtagPortrait || finalProtagWide,
          isDualDomain: true,
          portraitIsDualDomain: Boolean(finalProtagPortrait),
          portraitWideIsDualDomain: Boolean(finalProtagWide),
          avatarIsDualDomain: Boolean(rawAvatarUrl),
          portraitKind,
          effectiveForm: protagForm,
          source: 'canon',
          crop,
          monogram,
          fallbackSvg,
          displayName: playerName || safeText(regChar?.name || worldProtag?.defaultName || '主角'),
          charId: protagId,
          scopeKey,
          variantInfo: protagVariantInfo,
          variantCatalog: protagVariantInfo.catalog,
          activeVariant: protagVariantInfo.activeVariant,
          activeVariantId: protagVariantInfo.activeVariant?.id || 'default',
          hasMultipleVariants: protagVariantInfo.hasMultiple,
          hasMaskedVariants: protagVariantInfo.hasMaskedVariants,
        };
      }
    }

    // Priority 3: Legacy global __KS_PLAYER__ fallback ONLY if NOT canon protagonist AND NOT owned by another scope!
    if (!isCanonProtag) {
      const legacyOwnerScope = safeText(customVisualConfig.playerScope || '').trim();
      const ownedByOtherScope = Boolean(legacyOwnerScope && scopeKey && legacyOwnerScope !== scopeKey);
      if (!ownedByOtherScope) {
        const legacyCfg = customVisualConfig.characters?.[PLAYER_VISUAL_KEY] || {};
        const legacyPortraitLocal = (legacyCfg.portraitLocalId && blobUrlMap.get(legacyCfg.portraitLocalId)) || '';
        const legacyAvatarLocal = (legacyCfg.avatarLocalId && blobUrlMap.get(legacyCfg.avatarLocalId)) || '';
        const legacyPortraitUrl = legacyPortraitLocal
          || (normalizeCustomImageUrl(legacyCfg.portraitUrl).ok ? legacyCfg.portraitUrl : '')
          || legacyAvatarLocal
          || (normalizeCustomImageUrl(legacyCfg.avatarUrl).ok ? legacyCfg.avatarUrl : '');
        const legacyAvatarUrl = legacyAvatarLocal
          || (normalizeCustomImageUrl(legacyCfg.avatarUrl).ok ? legacyCfg.avatarUrl : '')
          || legacyPortraitUrl;
        if (legacyPortraitUrl) {
          return {
            hasPortrait: true,
            portraitUrl: legacyPortraitUrl,
            portraitWideUrl: '',
            hasWidePortrait: false,
            avatarUrl: legacyAvatarUrl || legacyPortraitUrl,
            isDualDomain: false,
            portraitIsDualDomain: false,
            portraitWideIsDualDomain: false,
            avatarIsDualDomain: false,
            portraitKind: 'headshot',
            effectiveForm: '',
            source: 'custom',
            crop: 'headshot',
            monogram,
            fallbackSvg,
            displayName: playerName,
            charId: PLAYER_VISUAL_KEY,
            scopeKey,
          };
        }
      }
    }

    // Priority 4: Refined monogram fallback (zero cross-chat leakage!)
    return {
      hasPortrait: false,
      portraitUrl: '',
      portraitWideUrl: '',
      hasWidePortrait: false,
      avatarUrl: fallbackSvg,
      isDualDomain: false,
      portraitIsDualDomain: false,
      portraitWideIsDualDomain: false,
      avatarIsDualDomain: false,
      portraitKind: 'headshot',
      effectiveForm: '',
      source: 'monogram',
      crop: 'headshot',
      monogram,
      fallbackSvg,
      displayName: playerName,
      charId: PLAYER_VISUAL_KEY,
      scopeKey,
    };
  }

  function applyDualDomainBackdrop(stageEl, sceneUrl) {
    if (!stageEl || !stageEl.style) return false;
    const raw = safeText(sceneUrl).trim();
    if (!raw) {
      stageEl.style.backgroundImage = '';
      return false;
    }
    const media = resolveMediaHelper();
    const candidates = media.resolveImageCandidates(raw, HOST).filter(u => Boolean(safeCssBackgroundUrl(u)));
    if (!candidates.length) {
      stageEl.style.backgroundImage = '';
      return false;
    }
    const applyAt = idx => {
      const url = candidates[idx];
      const cssVal = url ? safeCssBackgroundUrl(url) : '';
      if (!cssVal) {
        stageEl.style.backgroundImage = '';
        return;
      }
      stageEl.style.backgroundImage = cssVal;
      stageEl.style.backgroundSize = 'cover';
      stageEl.style.backgroundPosition = 'center';
    };
    applyAt(0);
    if (candidates.length > 1 && typeof HOST.Image === 'function') {
      const token = (stageEl.__ksBackdropToken || 0) + 1;
      stageEl.__ksBackdropToken = token;
      const probe = (idx) => {
        if (destroyed || stageEl.__ksBackdropToken !== token) return;
        const probeImg = new HOST.Image();
        probeImg.referrerPolicy = 'no-referrer';
        probeImg.onerror = () => {
          if (destroyed || stageEl.__ksBackdropToken !== token) return;
          if (idx + 1 < candidates.length) {
            applyAt(idx + 1);
            probe(idx + 1);
          } else {
            stageEl.style.backgroundImage = '';
          }
        };
        probeImg.src = candidates[idx];
      };
      probe(0);
    }
    return true;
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

  function validateImportedVisualUrl(raw) {
    const text = safeText(raw).trim();
    if (!text) return { ok: true, url: '' };
    if (text.length > 2048) return { ok: false, error: '链接过长（超过 2048 字符）' };
    if (/["'()\\\s<>`{}\u0000-\u001f\u007f]/.test(text)) {
      return { ok: false, error: '链接包含危险字符（引号、括号、反斜杠、空白或控制字符）' };
    }
    if (/^(?:javascript|vbscript|file|data|blob):/i.test(text)) {
      return { ok: false, error: '仅允许导入 https:// 或 http://localhost / http://127.0.0.1 链接' };
    }
    try {
      const parsed = new URL(text);
      const isHttps = parsed.protocol === 'https:';
      const isLocalHttp = parsed.protocol === 'http:'
        && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (!isHttps && !isLocalHttp) {
        return { ok: false, error: '仅允许 https:// 或本机 localhost / 127.0.0.1 链接' };
      }
      if (/["'()\\\s<>`{}\u0000-\u001f\u007f]/.test(parsed.href)) {
        return { ok: false, error: '解析后的链接包含危险字符' };
      }
      return { ok: true, url: parsed.href };
    } catch {
      return { ok: false, error: '图片链接格式无效' };
    }
  }

  function exportVisualsConfig() {
    const cleanChars = {};
    Object.entries(customVisualConfig.characters || {}).forEach(([charId, cfg]) => {
      if (!isSafeKey(charId) || !cfg || typeof cfg !== 'object') return;
      const entry = {};
      if (cfg.avatarUrl && validateImportedVisualUrl(cfg.avatarUrl).ok) {
        entry.avatarUrl = cfg.avatarUrl;
      }
      if (cfg.portraitUrl && validateImportedVisualUrl(cfg.portraitUrl).ok) {
        entry.portraitUrl = cfg.portraitUrl;
      }
      if (Object.keys(entry).length > 0) cleanChars[charId] = entry;
    });
    const cleanPlayerByScope = {};
    Object.entries(customVisualConfig.playerByScope || {}).forEach(([scopeKey, raw]) => {
      if (!isSafeKey(scopeKey) || !raw) return;
      const normalized = readScopedPlayerEntry(scopeKey);
      if (!normalized) return;
      const entry = {};
      if (normalized.avatarUrl && validateImportedVisualUrl(normalized.avatarUrl).ok) {
        entry.avatarUrl = normalized.avatarUrl;
      }
      if (normalized.portraitUrl && validateImportedVisualUrl(normalized.portraitUrl).ok) {
        entry.portraitUrl = normalized.portraitUrl;
      }
      if (Object.keys(entry).length > 0) cleanPlayerByScope[scopeKey] = entry;
    });
    // Backwards compatibility: mirror active scope's custom URL into characters['__KS_PLAYER__'] when present
    const curScope = getPlayerVisualScopeKey();
    if (curScope && cleanPlayerByScope[curScope]) {
      cleanChars[PLAYER_VISUAL_KEY] = { ...cleanPlayerByScope[curScope] };
    }
    const bgCheck = validateImportedVisualUrl(customVisualConfig.backgroundUrl || '');
    return {
      schemaVersion: 1,
      format: 'ks-visuals-config',
      exportedAt: new Date().toISOString(),
      scrim: clampNumber(customVisualConfig.scrim, 0, 85, 42),
      backgroundUrl: bgCheck.ok ? bgCheck.url : '',
      characters: cleanChars,
      playerByScope: cleanPlayerByScope,
      playerScope: curScope || safeText(customVisualConfig.playerScope || '').trim(),
    };
  }

  function importVisualsConfig(rawInput) {
    let parsed = rawInput;
    if (typeof rawInput === 'string') {
      try {
        parsed = JSON.parse(rawInput);
      } catch {
        return { ok: false, error: 'JSON 格式解析失败', appliedCount: 0, rejectedCount: 0, rejectedUrls: [] };
      }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '配置对象格式无效', appliedCount: 0, rejectedCount: 0, rejectedUrls: [] };
    }

    const rejectedUrls = [];
    let appliedCount = 0;
    let attemptedUrls = 0;

    if (Object.prototype.hasOwnProperty.call(parsed, 'backgroundUrl')) {
      const rawBg = safeText(parsed.backgroundUrl).trim();
      if (rawBg) {
        attemptedUrls += 1;
        const chk = validateImportedVisualUrl(rawBg);
        if (chk.ok) {
          customVisualConfig.backgroundUrl = chk.url;
          appliedCount += 1;
        } else {
          rejectedUrls.push({ slot: 'backgroundUrl', url: rawBg, reason: chk.error });
        }
      }
    }

    if (parsed.scrim !== null && parsed.scrim !== undefined && parsed.scrim !== '' && Number.isFinite(Number(parsed.scrim))) {
      customVisualConfig.scrim = clampNumber(parsed.scrim, 0, 85, 42);
    }

    customVisualConfig.playerByScope = customVisualConfig.playerByScope && typeof customVisualConfig.playerByScope === 'object'
      ? customVisualConfig.playerByScope
      : {};
    const curScope = getPlayerVisualScopeKey();

    if (parsed.playerByScope && typeof parsed.playerByScope === 'object' && !Array.isArray(parsed.playerByScope)) {
      Object.entries(parsed.playerByScope).forEach(([sk, cfg]) => {
        if (!isSafeKey(sk) || !cfg) return;
        if (typeof cfg === 'string') {
          const rawUrl = safeText(cfg).trim();
          if (!rawUrl) return;
          attemptedUrls += 1;
          const chk = validateImportedVisualUrl(rawUrl);
          if (chk.ok) {
            const prev = readScopedPlayerEntry(sk) || { portraitUrl: '', avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
            prev.portraitUrl = chk.url;
            customVisualConfig.playerByScope[sk] = prev;
            appliedCount += 1;
          } else {
            rejectedUrls.push({ slot: `playerByScope.${sk}`, url: rawUrl, reason: chk.error });
          }
          return;
        }
        if (typeof cfg !== 'object' || Array.isArray(cfg)) return;
        ['avatarUrl', 'portraitUrl'].forEach(field => {
          if (!Object.prototype.hasOwnProperty.call(cfg, field)) return;
          const rawUrl = safeText(cfg[field]).trim();
          if (!rawUrl) return;
          attemptedUrls += 1;
          const chk = validateImportedVisualUrl(rawUrl);
          if (chk.ok) {
            const prev = readScopedPlayerEntry(sk) || { portraitUrl: '', avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
            prev[field] = chk.url;
            customVisualConfig.playerByScope[sk] = prev;
            appliedCount += 1;
          } else {
            rejectedUrls.push({ slot: `playerByScope.${sk}.${field}`, url: rawUrl, reason: chk.error });
          }
        });
      });
    }

    if (parsed.characters && typeof parsed.characters === 'object' && !Array.isArray(parsed.characters)) {
      Object.entries(parsed.characters).forEach(([charId, cfg]) => {
        if (!isSafeKey(charId) || !cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return;
        ['avatarUrl', 'portraitUrl'].forEach(field => {
          if (!Object.prototype.hasOwnProperty.call(cfg, field)) return;
          const rawUrl = safeText(cfg[field]).trim();
          if (!rawUrl) return;
          attemptedUrls += 1;
          const chk = validateImportedVisualUrl(rawUrl);
          if (chk.ok) {
            if (charId === PLAYER_VISUAL_KEY && curScope && isSafeKey(curScope)) {
              const prev = readScopedPlayerEntry(curScope) || { portraitUrl: '', avatarUrl: '', portraitLocalId: '', avatarLocalId: '' };
              prev[field] = chk.url;
              customVisualConfig.playerByScope[curScope] = prev;
              customVisualConfig.playerScope = curScope;
            } else {
              customVisualConfig.characters[charId] = customVisualConfig.characters[charId] || {};
              customVisualConfig.characters[charId][field] = chk.url;
            }
            appliedCount += 1;
          } else {
            rejectedUrls.push({ slot: `${charId}.${field}`, url: rawUrl, reason: chk.error });
          }
        });
      });
    }

    if (attemptedUrls > 0 && appliedCount === 0 && rejectedUrls.length > 0) {
      return {
        ok: false,
        error: `导入被拦截：全部 ${rejectedUrls.length} 条链接均未通过安全协议校验`,
        appliedCount: 0,
        rejectedCount: rejectedUrls.length,
        rejectedUrls,
      };
    }

    saveCustomVisualConfig();
    refreshStatusBars();
    return {
      ok: true,
      appliedCount,
      rejectedCount: rejectedUrls.length,
      rejectedUrls,
      config: exportVisualsConfig(),
    };
  }

  async function clearLocalVisualCache() {
    let clearedBlobs = 0;
    const urlApi = HOST.URL || URL;
    const keysToRevoke = [];
    blobUrlMap.forEach((url, key) => {
      if (isConsoleOwnedVisualIdbKey(key)) {
        try { urlApi?.revokeObjectURL?.(url); } catch {}
        keysToRevoke.push(key);
        clearedBlobs += 1;
      }
    });
    keysToRevoke.forEach(k => blobUrlMap.delete(k));

    // Prefix-scoped IDB cleanup (#715 A#5): NEVER call store.clear() on shared ks_custom_visuals_db_v1!
    // Preserves 04_ks_phone.js wallpapers (phone_wp_*) and persona avatars (persona_*).
    const db = await openVisualIdb();
    if (db) {
      await new Promise(resolve => {
        try {
          const tx = db.transaction(VISUAL_IDB_STORE, 'readwrite');
          const store = tx.objectStore(VISUAL_IDB_STORE);
          let idbDeleted = 0;
          const deleteMatchedKeys = keys => {
            (Array.isArray(keys) ? keys : []).forEach(rawK => {
              const k = safeText(rawK).trim();
              if (!isConsoleOwnedVisualIdbKey(k)) return;
              try {
                store.delete(k);
                idbDeleted += 1;
              } catch {}
            });
          };
          if (typeof store.getAllKeys === 'function') {
            const req = store.getAllKeys();
            req.onsuccess = () => deleteMatchedKeys(req.result);
          } else if (typeof store.getAll === 'function') {
            const req = store.getAll();
            req.onsuccess = () => {
              const rows = Array.isArray(req.result) ? req.result : [];
              deleteMatchedKeys(rows.map(r => r?.id));
            };
          } else if (typeof store.openCursor === 'function') {
            const req = store.openCursor();
            req.onsuccess = () => {
              const cursor = req.result;
              if (!cursor) return;
              if (isConsoleOwnedVisualIdbKey(cursor.key)) {
                try {
                  cursor.delete();
                  idbDeleted += 1;
                } catch {}
              }
              cursor.continue();
            };
          }
          tx.oncomplete = () => {
            if (idbDeleted > clearedBlobs) clearedBlobs = idbDeleted;
            resolve();
          };
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }

    const indexCount = Object.keys(customVisualLocalIndex.items || {}).length;
    if (indexCount > clearedBlobs) clearedBlobs = indexCount;
    customVisualLocalIndex.items = {};
    customVisualConfig.backgroundLocalId = '';
    Object.values(customVisualConfig.characters || {}).forEach(cfg => {
      if (cfg && typeof cfg === 'object') {
        delete cfg.avatarLocalId;
        delete cfg.portraitLocalId;
      }
    });
    Object.entries(customVisualConfig.playerByScope || {}).forEach(([sk, cfg]) => {
      if (cfg && typeof cfg === 'object') {
        delete cfg.avatarLocalId;
        delete cfg.portraitLocalId;
        if (!cfg.avatarUrl && !cfg.portraitUrl) {
          delete customVisualConfig.playerByScope[sk];
        }
      }
    });
    customVisualConfig.playerLocalByScope = {};
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, clearedBlobs };
  }

  function clearCustomVisualUrls() {
    let clearedCount = 0;
    if (customVisualConfig.backgroundUrl) {
      customVisualConfig.backgroundUrl = '';
      clearedCount += 1;
    }
    Object.entries(customVisualConfig.characters || {}).forEach(([charId, cfg]) => {
      if (!isSafeKey(charId) || !cfg || typeof cfg !== 'object') return;
      if (cfg.avatarUrl) {
        delete cfg.avatarUrl;
        clearedCount += 1;
      }
      if (cfg.portraitUrl) {
        delete cfg.portraitUrl;
        clearedCount += 1;
      }
      if (!cfg.avatarLocalId && !cfg.portraitLocalId && !cfg.avatarUrl && !cfg.portraitUrl) {
        delete customVisualConfig.characters[charId];
      }
    });
    Object.entries(customVisualConfig.playerByScope || {}).forEach(([sk, cfg]) => {
      if (!isSafeKey(sk) || !cfg) return;
      if (typeof cfg === 'string') {
        delete customVisualConfig.playerByScope[sk];
        clearedCount += 1;
        return;
      }
      if (typeof cfg === 'object') {
        if (cfg.avatarUrl) {
          delete cfg.avatarUrl;
          clearedCount += 1;
        }
        if (cfg.portraitUrl) {
          delete cfg.portraitUrl;
          clearedCount += 1;
        }
        if (!cfg.avatarLocalId && !cfg.portraitLocalId && !cfg.avatarUrl && !cfg.portraitUrl) {
          delete customVisualConfig.playerByScope[sk];
        }
      }
    });
    saveCustomVisualConfig();
    refreshStatusBars();
    return { ok: true, clearedCount };
  }

  // =========================================================================
  // 11. Quick Options Extraction & Composer Fill
  // =========================================================================
  function parseQuickOptions(rawText) {
    // V022-UI-02: Strip fenced code blocks, preset CoT tags (incl. 咩咩预设 story_driver/lore_search/parallel_line_drive),
    // and inline backtick spans BEFORE matching innermost <ks_options> / <selection>!
    let cleaned = safeText(rawText)
      .replace(/```[\s\S]*?```/g, '\n');
    const cotTagRe = /<(story_driver|lore_search|parallel_line_drive|thinking|thought|think|UpdateVariable|update|ks_whisper|ks_omen|ks_forum_seed)\b[^>]*>[\s\S]*?<\/\1>/gi;
    cleaned = cleaned.replace(cotTagRe, '\n').replace(cotTagRe, '\n');
    cleaned = cleaned
      .replace(/`[^`\r\n]+`/g, '')
      .replace(/<(?:ks_bounty_done|StatusPlaceHolderImpl)\b[^>]*\/?>/gi, '\n');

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

    // Match innermost <ks_options>...</ks_options> (using the last real block when multiple exist)
    const ksMatches = [...cleaned.matchAll(/<ks_options\b[^>]*>((?:(?!<\/?ks_options\b)[\s\S])*?)<\/ks_options>/gi)];
    const selMatches = [...cleaned.matchAll(/<(selection|options)\b[^>]*>((?:(?!<\/?(?:selection|options)\b)[\s\S])*?)<\/\1>/gi)];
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
  const selectedRoleByRoot = new WeakMap();
  const roleContextByRoot = new WeakMap();
  const backdropStateByRoot = new WeakMap();
  let lastClickedRoleId = '';
  let phoneUnreadCount = 0;
  let statusDomObserver = null;
  let statusLazyObserver = null;
  let statusResizeObserver = null;
  const observedResizeRoots = typeof WeakSet === 'function' ? new WeakSet() : null;
  const boundElements = typeof WeakSet === 'function' ? new WeakSet() : null;

  // Stage v0.3.2 Task 3: Pure semantic role-header deduplication (zero 3x/substring/subsequence repetition!)
  const HEADER_STRIP_BRACKETS_RE = /(?:\([^()]*\)|（[^（）]*）|\[[^[\]]*\]|【[^【】]*】)/g;
  const HEADER_SEP_PUNCT_RE = /[\s·•・/|｜\\、，,。．.；;：:！!？?—–\-_~～()（）[\]【】「」『』《》"'“”‘’]+/g;

  function fullNorm(s) {
    return safeText(s).replace(HEADER_SEP_PUNCT_RE, '').toLowerCase();
  }

  function coreNorm(s) {
    let stripped = safeText(s);
    let prev = '';
    while (stripped !== prev) {
      prev = stripped;
      stripped = stripped.replace(HEADER_STRIP_BRACKETS_RE, '');
    }
    return fullNorm(stripped);
  }

  function isOrderedSubsequenceAnchored(needle, haystack) {
    if (!needle || !haystack) return false;
    if (needle.length < 4 || needle.length > haystack.length) return false;
    let ni = 0;
    let firstIdx = -1;
    let lastIdx = -1;
    for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
      if (haystack[hi] === needle[ni]) {
        if (firstIdx < 0) firstIdx = hi;
        lastIdx = hi;
        ni += 1;
      }
    }
    if (ni !== needle.length) return false;
    const span = lastIdx - firstIdx + 1;
    return firstIdx === 0 || lastIdx === haystack.length - 1 || span <= needle.length * 2 + 2;
  }

  function isRedundantHeaderText(shorter, longer) {
    const fullS = fullNorm(shorter);
    const fullL = fullNorm(longer);
    if (!fullS) return true;
    if (!fullL) return false;

    if (fullL === fullS || fullL.includes(fullS)) return true;

    const coreS = coreNorm(shorter);
    const coreL = coreNorm(longer);
    if (coreS && coreL) {
      if (coreL === coreS) {
        return fullL.length >= fullS.length;
      }
      if (coreL.includes(coreS)) {
        return true;
      }
      if (coreS.length >= 4 && isOrderedSubsequenceAnchored(coreS, coreL)) {
        return true;
      }
    }
    return false;
  }

  function isCoveredByDisplayNameAndOther(candidate, displayName, other) {
    if (!candidate || !displayName || !other) return false;
    const fullC = fullNorm(candidate);
    const fullD = fullNorm(displayName);
    if (!fullC || !fullD || fullC.length <= fullD.length) return false;
    if (fullC.startsWith(fullD)) {
      const residual = fullC.slice(fullD.length);
      if (residual && isRedundantHeaderText(residual, other)) return true;
    }
    return false;
  }

  function dedupeRoleHeaderMeta({ displayName = '', codename = '', identityTag = '', faction = '' } = {}) {
    const cleanName = safeText(displayName).trim();
    const cleanCode = safeText(codename).trim();
    const cleanId = safeText(identityTag).trim();
    const cleanFac = safeText(faction).trim();

    let headerCodename = (cleanCode && !isRedundantHeaderText(cleanCode, cleanName))
      ? cleanCode
      : '';
    let headerRoleTag = (cleanId && !isRedundantHeaderText(cleanId, cleanName))
      ? cleanId
      : '';

    if (!headerRoleTag && cleanFac && !isRedundantHeaderText(cleanFac, cleanName)) {
      if (!headerCodename || !isRedundantHeaderText(cleanFac, headerCodename)) {
        headerRoleTag = cleanFac;
      }
    }

    if (headerCodename && headerRoleTag) {
      const codeRedundantInRole = isRedundantHeaderText(headerCodename, headerRoleTag)
        || isCoveredByDisplayNameAndOther(headerCodename, cleanName, headerRoleTag);
      const roleRedundantInCode = isRedundantHeaderText(headerRoleTag, headerCodename)
        || isCoveredByDisplayNameAndOther(headerRoleTag, cleanName, headerCodename);
      if (codeRedundantInRole && roleRedundantInCode) {
        const fCode = fullNorm(headerCodename).length;
        const fRole = fullNorm(headerRoleTag).length;
        if (fCode > fRole || (fCode === fRole && headerCodename.length > headerRoleTag.length)) {
          headerRoleTag = '';
        } else {
          headerCodename = '';
        }
      } else if (codeRedundantInRole) {
        headerCodename = '';
      } else if (roleRedundantInCode) {
        headerRoleTag = '';
      } else {
        // Segment-root overlap merge (A-P1-07: e.g. '七影第一席' + '暗影庭园 · 第一席' -> '暗影庭园 · 七影第一席',
        // while keeping genuinely disjoint identities like '七影首席' + '四越商会会长' separate!)
        const splitSegs = str => safeText(str).split(/[·/|、]+/).map(s => s.trim()).filter(Boolean);
        const segCovers = (seg, target) => {
          const ns = fullNorm(seg);
          const nt = fullNorm(target);
          if (!ns || !nt) return false;
          const minLen = /[\u4e00-\u9fa5]/.test(ns) ? 2 : 3;
          return ns.length >= minLen && (nt.includes(ns) || isRedundantHeaderText(seg, target));
        };
        const roleSegs = splitSegs(headerRoleTag);
        const codeSegs = splitSegs(headerCodename);
        const roleHasCoveredSeg = roleSegs.length > 1 && roleSegs.some(s => segCovers(s, headerCodename));
        const codeHasCoveredSeg = codeSegs.length > 1 && codeSegs.some(s => segCovers(s, headerRoleTag));
        if (roleHasCoveredSeg) {
          const uniquePrefix = roleSegs.filter(s => !segCovers(s, headerCodename));
          headerCodename = [...uniquePrefix, headerCodename].join(' · ');
          headerRoleTag = '';
        } else if (codeHasCoveredSeg) {
          const uniquePrefix = codeSegs.filter(s => !segCovers(s, headerRoleTag));
          headerRoleTag = [...uniquePrefix, headerRoleTag].join(' · ');
          headerCodename = '';
        }
      }
    }

    const headerShown = [cleanName, headerCodename, headerRoleTag].filter(Boolean);
    const isCoveredByAny = (cand, list) => list.some(shown => (
      isRedundantHeaderText(cand, shown)
      || isCoveredByDisplayNameAndOther(cand, cleanName, shown)
    ));
    const isSegmentContainedInAny = (seg, list) => {
      if (isCoveredByAny(seg, list)) return true;
      const ns = fullNorm(seg);
      if (!ns) return false;
      const minLen = /[\u4e00-\u9fa5]/.test(ns) ? 2 : 3;
      if (ns.length < minLen) return false;
      return list.some(shown => {
        const nt = fullNorm(shown);
        return Boolean(nt && nt.includes(ns));
      });
    };

    const subtitleParts = [];
    [cleanFac, cleanCode, cleanId].forEach(part => {
      if (!part) return;
      if (isCoveredByAny(part, headerShown)) return;
      if (isCoveredByAny(part, subtitleParts)) return;
      // #860 A-P2-01: Split compound faction/tag segments (e.g. '数探事务所 · 砾区') and drop segments
      // already contained in headerShown (e.g. '数探事务所' inside '莫格街数探事务所') while preserving unique parts ('砾区')!
      const rawSegs = part.split(/[·/|、]+/).map(s => s.trim()).filter(Boolean);
      const effectivePart = rawSegs.length > 1
        ? rawSegs.filter(seg => !isSegmentContainedInAny(seg, headerShown) && !isSegmentContainedInAny(seg, subtitleParts)).join(' · ')
        : part;
      if (!effectivePart) return;
      if (isCoveredByAny(effectivePart, headerShown)) return;
      if (isCoveredByAny(effectivePart, subtitleParts)) return;
      for (let i = subtitleParts.length - 1; i >= 0; i--) {
        if (isRedundantHeaderText(subtitleParts[i], effectivePart)) {
          subtitleParts.splice(i, 1);
        }
      }
      subtitleParts.push(effectivePart);
    });

    const hasTopMeta = Boolean(headerCodename || headerRoleTag);
    const finalSubtitle = subtitleParts.length > 0
      ? subtitleParts.join(' · ')
      : (hasTopMeta ? '' : '旅途同伴');

    return {
      headerCodename,
      headerRoleTag,
      characterSubtitle: finalSubtitle,
      subtitle: finalSubtitle,
      subtitleHidden: !finalSubtitle,
    };
  }

  // Stage v0.3.2 Task 2: Option A translucent full-backdrop portrait engine + dual-layer crossfade
  function prefersReducedMotion() {
    try {
      return Boolean(HOST.matchMedia && HOST.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }

  function resolvePortraitCropForImage(baseCrop, imgEl = null) {
    const normalized = baseCrop === 'splash'
      ? 'splash'
      : (baseCrop === 'fullbody' ? 'fullbody' : 'headshot');
    if (imgEl && typeof imgEl === 'object') {
      const nw = Number(imgEl.naturalWidth);
      const nh = Number(imgEl.naturalHeight);
      if (Number.isFinite(nw) && Number.isFinite(nh) && nw > 0 && nh > 0) {
        if (nh / nw > 1.25) return 'fullbody';
      }
    }
    return normalized;
  }

  function applyPortraitCrop(imgEl, baseCrop) {
    if (!imgEl) return 'headshot';
    const crop = resolvePortraitCropForImage(baseCrop, imgEl);
    writeDataAttr(imgEl, 'data-ks-portrait-crop', 'ksPortraitCrop', crop);
    return crop;
  }

  function resolvePortraitKindForImage(baseKind, imgEl = null) {
    const normalized = normalizePortraitKind(baseKind, 'headshot');
    if (imgEl && typeof imgEl === 'object') {
      const nw = Number(imgEl.naturalWidth);
      const nh = Number(imgEl.naturalHeight);
      if (Number.isFinite(nw) && Number.isFinite(nh) && nw > 0 && nh > 0) {
        if (nh / nw >= 1.25) return 'standing';
        if (nw / nh >= 1.25) return 'splash';
      }
    }
    return normalized;
  }

  function measureViewportWidth() {
    const vwRaw = Number(HOST?.innerWidth);
    if (Number.isFinite(vwRaw) && vwRaw > 0) return vwRaw;
    const docW = Number(DOC?.documentElement?.clientWidth);
    if (Number.isFinite(docW) && docW > 0) return docW;
    return 0;
  }

  function measureViewportHeight() {
    const vhRaw = Number(HOST?.innerHeight);
    if (Number.isFinite(vhRaw) && vhRaw > 0) return vhRaw;
    const docH = Number(DOC?.documentElement?.clientHeight);
    if (Number.isFinite(docH) && docH > 0) return docH;
    return 0;
  }

  function measureStageWidth(root = null, stageEl = null) {
    const candidates = [root, stageEl];
    for (const node of candidates) {
      if (!node || typeof node !== 'object') continue;
      try {
        if (typeof node.getBoundingClientRect === 'function') {
          const rect = node.getBoundingClientRect();
          const rw = Number(rect?.width);
          if (Number.isFinite(rw) && rw > 0) return rw;
        }
      } catch {}
      const cw = Number(node.clientWidth || node.offsetWidth);
      if (Number.isFinite(cw) && cw > 0) return cw;
    }
    const vw = measureViewportWidth();
    if (vw > 0) return vw;
    return 1280;
  }

  function resolveStageMode(root = null, stageEl = null, hasWideUrl = false) {
    const width = measureStageWidth(root, stageEl);
    const viewportWidth = measureViewportWidth();
    // Real ST desktop chat column (#sheld = 50vw) yields rootW=519px@1280x800, 599px@1440x900, 839px@1920x1080;
    // mobile 390x844 yields vw=390 / rootW=267px. Split mobile viewport (<720px) & min desktop container (<480px)!
    if ((viewportWidth > 0 && viewportWidth < STAGE_MOBILE_VIEWPORT_BREAKPOINT) || width < STAGE_WIDE_MIN_CONTAINER) {
      return { stageMode: 'mobile-hero', width, viewportWidth };
    }
    if (hasWideUrl) {
      return { stageMode: 'cinema-wide', width, viewportWidth };
    }
    return { stageMode: 'layout-a', width, viewportWidth };
  }

  function resolveStagePortraitFit(stageEl, imgEl, baseKind, stageMode = '') {
    if (stageMode === 'cinema-wide') {
      return { fit: 'cover', kind: 'wide' };
    }
    const kind = resolvePortraitKindForImage(baseKind, imgEl);
    const vw = measureViewportWidth();
    const isMobileMode = stageMode
      ? stageMode === 'mobile-hero'
      : ((vw > 0 && vw < STAGE_MOBILE_VIEWPORT_BREAKPOINT) || measureStageWidth(null, stageEl) < STAGE_WIDE_MIN_CONTAINER);

    if (!isMobileMode) {
      // Desktop / wide screen Layout A fallback: ALWAYS feathered-contain so 2:3 standing / 1:1 headshot / wide splash NEVER blow up into giant headshots!
      return { fit: 'feathered-contain', kind };
    }

    // Mobile portrait (< 720px, e.g. 390x844 / 430x932):
    // Standing 2:3 art naturally covers vertical card from head top (50% 6%) unless container itself is unusually wide;
    // square headshots & wide splashes stay feathered-contain so they never blow up into headshots!
    if (kind === 'standing') {
      const rect = typeof stageEl?.getBoundingClientRect === 'function' ? stageEl.getBoundingClientRect() : null;
      const stageW = rect && Number.isFinite(rect.width) && rect.width > 0 ? rect.width : 0;
      const stageH = rect && Number.isFinite(rect.height) && rect.height > 0 ? rect.height : 0;
      if (stageW > 0 && stageH > 0 && (stageW / stageH) > 1.35) {
        return { fit: 'feathered-contain', kind };
      }
      return { fit: 'cover', kind };
    }
    return { fit: 'feathered-contain', kind };
  }

  function applyStagePortraitLayout(stageEl, imgEl, baseCrop, baseKind, stageMode = '') {
    const crop = stageMode === 'cinema-wide' ? 'splash' : applyPortraitCrop(imgEl, baseCrop);
    if (stageMode === 'cinema-wide' && imgEl) {
      writeDataAttr(imgEl, 'data-ks-portrait-crop', 'ksPortraitCrop', 'splash');
    }
    const { fit, kind } = resolveStagePortraitFit(stageEl, imgEl, baseKind, stageMode);
    if (imgEl) {
      writeDataAttr(imgEl, 'data-ks-portrait-kind', 'ksPortraitKind', kind);
      writeDataAttr(imgEl, 'data-ks-portrait-fit', 'ksPortraitFit', fit);
    }
    return { crop, kind, fit };
  }

  function bindRootActionNodes(container, root) {
    if (!container || !root) return;
    queryAll(container, '[data-ks-action], [data-ks-status-action], [data-action]').forEach(btn => {
      bindOnce(btn, 'click', ev => {
        ev.stopPropagation?.();
        const act = readDataAttr(btn, 'data-ks-action', 'ksAction')
          || readDataAttr(btn, 'data-ks-status-action', 'ksStatusAction')
          || readDataAttr(btn, 'data-action', 'action');
        if (act) handleStatusBarAction(act, root, btn);
      });
    });
  }

  function ensureMobileHeroAnchor(root) {
    if (!root || !DOC) return null;
    let hero = queryOne(root, '[data-ks-mobile-hero="1"], .ks-role-mobile-hero, .custom-ks-role-mobile-hero');
    if (!hero) {
      const rolesPane = queryOne(root, '[data-ks-pane="roles"], [data-pane="roles"]');
      const roleContent = rolesPane ? queryOne(rolesPane, '[data-field="roleContent"]') : null;
      if (rolesPane) {
        hero = el('div', {
          className: 'ks-role-mobile-hero',
          title: '点击放大查看立绘',
          dataset: {
            ksMobileHero: '1',
            ksStatusAction: 'open-lightbox',
            ksLightboxSource: 'portrait',
          },
        }, [
          el('div', { className: 'ks-role-mobile-hero-actions' }, [
            el('div', {
              className: 'ks-variant-capsule ks-variant-capsule--mobile',
              dataset: { field: 'mobileVariantCapsule' },
              attrs: { role: 'group', 'aria-label': '立绘切换' },
              hidden: true,
            }, [
              el('button', {
                type: 'button',
                className: 'ks-variant-nav-btn',
                text: '‹',
                title: '上一张立绘',
                attrs: { 'aria-label': '上一张立绘' },
                dataset: { ksStatusAction: 'variant-prev' },
              }),
              el('button', {
                type: 'button',
                className: 'ks-variant-trigger-btn',
                title: '展开立绘分组选单',
                attrs: { 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': '展开立绘分组选单' },
                dataset: { ksStatusAction: 'toggle-variant-menu', field: 'mobileVariantTrigger' },
              }, [
                el('span', { className: 'ks-variant-counter', text: '1/1', dataset: { field: 'mobileVariantCounter' } }),
              ]),
              el('button', {
                type: 'button',
                className: 'ks-variant-nav-btn',
                text: '›',
                title: '下一张立绘',
                attrs: { 'aria-label': '下一张立绘' },
                dataset: { ksStatusAction: 'variant-next' },
              }),
            ]),
            el('button', {
              type: 'button',
              className: 'ks-role-hero-pill ks-variant-mask-btn',
              text: '面具:摘',
              title: '一键戴上或摘下面具',
              attrs: { 'aria-pressed': 'false', 'aria-label': '切换面具状态' },
              dataset: { ksStatusAction: 'toggle-mask', field: 'mobileMaskToggleBtn' },
              hidden: true,
            }),
            el('button', {
              type: 'button',
              className: 'ks-role-hero-pill',
              text: '⤢ 大图',
              title: '全屏放大查看立绘',
              attrs: { 'aria-label': '全屏放大查看立绘' },
              dataset: { ksStatusAction: 'open-lightbox', ksLightboxSource: 'portrait' },
            }),
            el('button', {
              type: 'button',
              className: 'ks-role-hero-pill',
              text: '纯赏',
              title: '隐藏状态栏面板，纯赏立绘',
              attrs: { 'aria-label': '隐藏状态栏面板，纯赏立绘', 'aria-pressed': 'false' },
              dataset: { ksStatusAction: 'toggle-ui' },
            }),
          ]),
        ]);
        if (roleContent && roleContent.parentNode === rolesPane) {
          rolesPane.insertBefore(hero, roleContent);
        } else {
          rolesPane.appendChild(hero);
        }
        bindRootActionNodes(hero, root);
      }
    } else {
      const actionsBox = queryOne(hero, '.ks-role-mobile-hero-actions, .custom-ks-role-mobile-hero-actions');
      if (actionsBox && !queryOne(actionsBox, '[data-field="mobileVariantCapsule"]')) {
        const mobCapsule = el('div', {
          className: 'ks-variant-capsule ks-variant-capsule--mobile',
          dataset: { field: 'mobileVariantCapsule' },
          attrs: { role: 'group', 'aria-label': '立绘切换' },
          hidden: true,
        }, [
          el('button', {
            type: 'button',
            className: 'ks-variant-nav-btn',
            text: '‹',
            title: '上一张立绘',
            attrs: { 'aria-label': '上一张立绘' },
            dataset: { ksStatusAction: 'variant-prev' },
          }),
          el('button', {
            type: 'button',
            className: 'ks-variant-trigger-btn',
            title: '展开立绘分组选单',
            attrs: { 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': '展开立绘分组选单' },
            dataset: { ksStatusAction: 'toggle-variant-menu', field: 'mobileVariantTrigger' },
          }, [
            el('span', { className: 'ks-variant-counter', text: '1/1', dataset: { field: 'mobileVariantCounter' } }),
          ]),
          el('button', {
            type: 'button',
            className: 'ks-variant-nav-btn',
            text: '›',
            title: '下一张立绘',
            attrs: { 'aria-label': '下一张立绘' },
            dataset: { ksStatusAction: 'variant-next' },
          }),
        ]);
        const mobMaskBtn = el('button', {
          type: 'button',
          className: 'ks-role-hero-pill ks-variant-mask-btn',
          text: '面具:摘',
          title: '一键戴上或摘下面具',
          attrs: { 'aria-pressed': 'false', 'aria-label': '切换面具状态' },
          dataset: { ksStatusAction: 'toggle-mask', field: 'mobileMaskToggleBtn' },
          hidden: true,
        });
        actionsBox.insertBefore(mobMaskBtn, actionsBox.firstChild || null);
        actionsBox.insertBefore(mobCapsule, mobMaskBtn);
        bindRootActionNodes(actionsBox, root);
      }
    }
    if (hero) {
      bindOnce(hero, 'click', ev => {
        if (ev?.target && ev.target !== hero) {
          const hitBtn = findAncestor(ev.target, n => (
            n === hero || n.tagName === 'BUTTON' || Boolean(readDataAttr(n, 'data-ks-status-action', 'ksStatusAction'))
          ));
          if (hitBtn && hitBtn !== hero) return;
        }
        ev.stopPropagation?.();
        handleStatusBarAction('open-lightbox', root, hero);
      });
    }
    return hero;
  }

  function ensureVariantControlsOnRoot(root) {
    if (!root || !DOC) return;
    const stageBody = queryOne(root, '[data-ks-stage-body="1"], .ks-status-stage-body, .custom-ks-status-stage-body');
    if (stageBody) {
      if (!queryOne(stageBody, '[data-field="variantDock"]')) {
        const dock = el('div', {
          className: 'ks-variant-stage-dock',
          dataset: { field: 'variantDock', ksVariantDock: 'stage' },
          hidden: true,
        }, [
          el('div', {
            className: 'ks-variant-capsule',
            dataset: { field: 'variantCapsule' },
            attrs: { role: 'group', 'aria-label': '立绘切换' },
            hidden: true,
          }, [
            el('button', {
              type: 'button',
              className: 'ks-variant-nav-btn',
              text: '‹',
              title: '上一张立绘',
              attrs: { 'aria-label': '上一张立绘' },
              dataset: { ksStatusAction: 'variant-prev' },
            }),
            el('button', {
              type: 'button',
              className: 'ks-variant-trigger-btn',
              title: '展开立绘分组选单',
              attrs: { 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': '展开立绘分组选单' },
              dataset: { ksStatusAction: 'toggle-variant-menu', field: 'variantTrigger' },
            }, [
              el('span', { className: 'ks-variant-label', text: '默认常服', dataset: { field: 'variantLabel' } }),
              el('span', { className: 'ks-variant-counter', text: '1/1', dataset: { field: 'variantCounter' } }),
            ]),
            el('button', {
              type: 'button',
              className: 'ks-variant-nav-btn',
              text: '›',
              title: '下一张立绘',
              attrs: { 'aria-label': '下一张立绘' },
              dataset: { ksStatusAction: 'variant-next' },
            }),
          ]),
          el('button', {
            type: 'button',
            className: 'ks-variant-mask-btn',
            text: '面具: 摘',
            title: '一键戴上或摘下面具',
            attrs: { 'aria-pressed': 'false', 'aria-label': '切换面具状态' },
            dataset: { ksStatusAction: 'toggle-mask', field: 'maskToggleBtn' },
            hidden: true,
          }),
        ]);
        const scrollEl = queryOne(stageBody, '.ks-status-scroll, .custom-ks-status-scroll');
        if (scrollEl && scrollEl.parentNode === stageBody) stageBody.insertBefore(dock, scrollEl);
        else stageBody.appendChild(dock);
        bindRootActionNodes(dock, root);
      }
      if (!queryOne(stageBody, '[data-field="variantPopover"]')) {
        const popover = el('div', {
          className: 'ks-variant-popover',
          dataset: { field: 'variantPopover', ksVariantPopover: '1' },
          attrs: { role: 'dialog', 'aria-label': '立绘分组选单' },
          hidden: true,
        }, [
          el('div', { className: 'ks-variant-popover-head' }, [
            el('div', { className: 'ks-variant-popover-title-wrap' }, [
              el('strong', { className: 'ks-variant-popover-title', text: '立绘切换', dataset: { field: 'variantPopoverTitle' } }),
              el('span', { className: 'ks-variant-mode-tag', text: '自动匹配', dataset: { field: 'variantModeTag' } }),
            ]),
            el('div', { className: 'ks-variant-popover-tools' }, [
              el('button', {
                type: 'button',
                className: 'ks-variant-auto-btn',
                text: '恢复自动',
                title: '恢复按剧情与状态自动匹配立绘',
                attrs: { 'aria-pressed': 'true', 'aria-label': '恢复自动匹配' },
                dataset: { ksStatusAction: 'variant-reset-auto', field: 'variantAutoBtn' },
              }),
              el('button', {
                type: 'button',
                className: 'ks-variant-close-btn',
                text: '✕',
                title: '关闭立绘选单',
                attrs: { 'aria-label': '关闭立绘选单' },
                dataset: { ksStatusAction: 'close-variant-menu' },
              }),
            ]),
          ]),
          el('div', { className: 'ks-variant-popover-body', dataset: { field: 'variantPopoverBody' } }),
        ]);
        const scrollEl = queryOne(stageBody, '.ks-status-scroll, .custom-ks-status-scroll');
        if (scrollEl && scrollEl.parentNode === stageBody) stageBody.insertBefore(popover, scrollEl);
        else stageBody.appendChild(popover);
        bindRootActionNodes(popover, root);
      }
    }
    const quickBar = queryOne(root, '.ks-status-quick-actions, .custom-ks-status-quick-actions');
    if (quickBar && !queryOne(quickBar, '[data-field="safeModeBtn"], [data-ks-status-action="toggle-safe-mode"]')) {
      const safeBtn = el('button', {
        type: 'button',
        className: 'ks-status-quick-button ks-status-safe-btn',
        title: '安全模式（老板键）：一键隐藏全部私密立绘并回落安全常服',
        attrs: { 'aria-pressed': 'false', 'aria-label': '切换安全模式（老板键）' },
        dataset: { ksStatusAction: 'toggle-safe-mode', field: 'safeModeBtn' },
      }, [
        el('span', { className: 'ks-safe-dot', attrs: { 'aria-hidden': 'true' } }),
        el('span', { text: '安全模式', dataset: { field: 'safeModeLabel' } }),
      ]);
      const firstQuickBtn = quickBar.firstElementChild || quickBar.firstChild || null;
      if (firstQuickBtn && firstQuickBtn.nextSibling && firstQuickBtn.parentNode === quickBar) {
        quickBar.insertBefore(safeBtn, firstQuickBtn.nextSibling);
      } else if (firstQuickBtn && firstQuickBtn.parentNode === quickBar) {
        quickBar.appendChild(safeBtn);
      } else {
        quickBar.insertBefore(safeBtn, quickBar.firstChild || null);
      }
      bindRootActionNodes(safeBtn.parentNode, root);
    }
  }

  function formatShortVariantLabel(rawLabel, displayName = '', variant = null) {
    const raw = safeText(rawLabel).trim();
    if (!raw) return '';
    let s = raw;
    // Strip canonical "<character/form>·" prefix (e.g. "希露菲(婚后)·拉诺亚...", "女管理员(面具)·...", "雾宁·...")
    s = s.replace(/^[^·]{1,20}·\s*/, '');
    // Defensive fallback for external catalogs using hyphen/colon/space after displayName
    const cleanName = safeText(displayName).replace(/\s*[·•\-—]\s*(?:立绘|头像|视觉预览|视觉)\s*$/, '').trim();
    if (cleanName) {
      const esc = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp(`^${esc}(?:[（(][^）)]{1,14}[）)])?[·\\-—:：\\s]+`), '');
    }
    // Strip redundant mask-action prefixes already expressed by [面具] tag or mask toggle button
    s = s.replace(/^(?:摘假面|戴假面|摘面具|戴面具)[·\-—\s]*/, '');
    s = s.replace(/^(浴后)(?:戴面具|戴假面|摘面具|摘假面)/, '$1');
    // Strip repetitive "变身礼服" prefix when followed by specific scene text (e.g. Cinderella)
    s = s.replace(/^变身礼服(?=[\u4e00-\u9fa5]{4,})/, '');
    if (variant && variant.masked === true) {
      s = s.replace(/\s*[（(]面具[）)]\s*$/, '');
    }
    const cleaned = s.trim();
    return cleaned || raw;
  }

  function classifyVariantMenuGroup(item) {
    if (!item || typeof item !== 'object') return 'wardrobe';
    if (!isVariantEntrySafe(item)) return 'intimate';
    if (safeText(item.group).trim() === 'moment_mood') return 'mood';
    return 'wardrobe';
  }

  function closeVariantPopover(root) {
    if (!root) return;
    const popover = queryOne(root, '[data-field="variantPopover"]');
    if (popover) popover.hidden = true;
    queryAll(root, '[data-field="variantTrigger"], [data-field="mobileVariantTrigger"]').forEach(btn => {
      btn.setAttribute?.('aria-expanded', 'false');
    });
  }

  function renderVariantPopoverBody(root) {
    if (!root) return false;
    const popover = queryOne(root, '[data-field="variantPopover"]');
    const body = popover ? queryOne(popover, '[data-field="variantPopoverBody"]') : null;
    if (!popover || !body) return false;
    const bState = backdropStateByRoot.get(root);
    const vTarget = bState?.variantTarget || null;
    const vInfo = vTarget?.variantInfo || null;
    const catalog = Array.isArray(vInfo?.catalog) ? vInfo.catalog : [];
    if (!vTarget || catalog.length < 2) {
      closeVariantPopover(root);
      return false;
    }

    const activeId = vInfo.activeVariant?.id || 'default';
    setFieldText(popover, 'variantPopoverTitle', `${safeText(vTarget.displayName || '角色')} (${catalog.length})`);
    setFieldText(popover, 'variantModeTag', vInfo.isManualLocked ? '手动锁定' : '自动匹配');
    const autoBtn = queryOne(popover, '[data-field="variantAutoBtn"]');
    if (autoBtn) {
      const isAuto = !vInfo.isManualLocked;
      autoBtn.setAttribute?.('aria-pressed', isAuto ? 'true' : 'false');
      autoBtn.classList?.toggle?.('is-active', isAuto);
      autoBtn.classList?.toggle?.('custom-is-active', isAuto);
    }

    const buckets = [
      { key: 'wardrobe', title: '常服 / 衣柜', items: [] },
      { key: 'mood', title: '心情互动', items: [] },
      { key: 'intimate', title: '私密进阶', items: [] },
    ];
    const safeModeOn = getSafeMode();
    catalog.forEach(item => {
      const gKey = classifyVariantMenuGroup(item);
      if (gKey === 'intimate' && safeModeOn) return;
      const bucket = buckets.find(b => b.key === gKey) || buckets[0];
      bucket.items.push(item);
    });

    clearNode(body);
    buckets.forEach(bucket => {
      if (!bucket.items.length) return;
      const grid = el('div', { className: 'ks-variant-grid' });
      bucket.items.forEach(item => {
        const isActive = item.id === activeId;
        const isSafe = isVariantEntrySafe(item);
        const rawItemLabel = safeText(item.label || item.id);
        const shortItemLabel = formatShortVariantLabel(rawItemLabel, vTarget.displayName, item);
        const children = [
          el('span', { className: 'ks-variant-option-label', text: shortItemLabel }),
        ];
        if (item.masked === true) {
          children.push(el('span', { className: 'ks-variant-option-tag is-masked', text: '面具' }));
        }
        if (!isSafe) {
          children.push(el('span', { className: 'ks-variant-option-tag is-intimate', text: '私密' }));
        }
        const optBtn = el('button', {
          type: 'button',
          className: `ks-variant-option${isActive ? ' is-active' : ''}`,
          dataset: {
            ksVariantId: item.id,
            ksSafe: isSafe ? 'true' : 'false',
          },
          attrs: {
            'aria-pressed': isActive ? 'true' : 'false',
            'aria-selected': isActive ? 'true' : 'false',
            title: safeText(item.label || item.id),
          },
          on: {
            click: ev => {
              ev.stopPropagation?.();
              selectCharacterVariant(vTarget.charId, item.id, {
                formName: vTarget.effectiveForm,
                state: vTarget.state,
                manual: true,
                sourceRoot: root,
                source: 'console-variant-popover',
              });
            },
          },
        }, children);
        grid.appendChild(optBtn);
      });
      body.appendChild(el('div', {
        className: 'ks-variant-group',
        dataset: {
          ksVariantGroup: bucket.key,
          ksSafe: bucket.key === 'intimate' ? 'false' : 'true',
        },
      }, [
        el('div', { className: 'ks-variant-group-head' }, [
          el('span', { text: bucket.title }),
          el('span', { text: String(bucket.items.length) }),
        ]),
        grid,
      ]));
    });
    return true;
  }

  function syncVariantControlsForRoot(root, target, state, activeTab) {
    if (!root) return;
    syncSafeModeDomForRoot(root);
    const entry = backdropStateByRoot.get(root);
    const isAllowedTab = activeTab === 'roles' || activeTab === 'overview';
    const hasVariantTarget = Boolean(
      isAllowedTab
      && target
      && target.charId
      && !target.hasCustomPortrait
      && target.variantInfo,
    );
    const vInfo = hasVariantTarget ? target.variantInfo : null;
    const catalog = Array.isArray(vInfo?.catalog) ? vInfo.catalog : [];
    const activeVar = vInfo?.activeVariant || catalog[0] || null;
    const activeIdx = vInfo ? vInfo.activeIndex : 0;
    const showCapsule = Boolean(hasVariantTarget && catalog.length >= 2);
    const showMask = Boolean(hasVariantTarget && vInfo?.hasMaskedVariants);
    const showDock = showCapsule || showMask;

    if (entry) {
      entry.variantTarget = hasVariantTarget
        ? {
            charId: target.charId,
            displayName: target.alt || '',
            effectiveForm: vInfo.effectiveForm || '',
            variantInfo: vInfo,
            state,
          }
        : null;
    }

    const counterText = catalog.length ? `${activeIdx + 1}/${catalog.length}` : '1/1';
    const rawLabelText = activeVar ? safeText(activeVar.label || activeVar.id) : '默认常服';
    const labelText = activeVar ? formatShortVariantLabel(rawLabelText, target.alt || '', activeVar) : '默认常服';
    const isMasked = Boolean(activeVar?.masked === true);
    const desktopMaskText = isMasked ? '面具: 戴' : '面具: 摘';
    const mobileMaskText = isMasked ? '面具:戴' : '面具:摘';

    queryAll(root, '[data-field="variantDock"]').forEach(node => { node.hidden = !showDock; });
    queryAll(root, '[data-field="variantCapsule"]').forEach(node => { node.hidden = !showCapsule; });
    queryAll(root, '[data-field="variantLabel"]').forEach(node => { node.textContent = labelText; });
    queryAll(root, '[data-field="variantTrigger"]').forEach(btn => {
      btn.title = rawLabelText ? `展开立绘分组选单 · ${rawLabelText}` : '展开立绘分组选单';
    });
    queryAll(root, '[data-field="variantCounter"]').forEach(node => { node.textContent = counterText; });
    queryAll(root, '[data-field="mobileVariantCapsule"]').forEach(node => { node.hidden = !showCapsule; });
    queryAll(root, '[data-field="mobileVariantCounter"]').forEach(node => { node.textContent = counterText; });
    queryAll(root, '[data-field="maskToggleBtn"]').forEach(btn => {
      btn.hidden = !showMask;
      btn.textContent = desktopMaskText;
      btn.setAttribute?.('aria-pressed', isMasked ? 'true' : 'false');
      btn.classList?.toggle?.('is-active', isMasked);
      btn.classList?.toggle?.('custom-is-active', isMasked);
    });
    queryAll(root, '[data-field="mobileMaskToggleBtn"]').forEach(btn => {
      btn.hidden = !showMask;
      btn.textContent = mobileMaskText;
      btn.setAttribute?.('aria-pressed', isMasked ? 'true' : 'false');
      btn.classList?.toggle?.('is-active', isMasked);
      btn.classList?.toggle?.('custom-is-active', isMasked);
    });

    const popover = queryOne(root, '[data-field="variantPopover"]');
    if (popover && !popover.hidden) {
      if (!showCapsule) closeVariantPopover(root);
      else renderVariantPopoverBody(root);
    }
  }

  function observeStatusRootResize(root) {
    if (!root || !statusResizeObserver || destroyed) return;
    if (observedResizeRoots && observedResizeRoots.has(root)) return;
    try {
      statusResizeObserver.observe(root);
      if (observedResizeRoots) observedResizeRoots.add(root);
    } catch {}
  }

  function syncStatusRootOnResize(root) {
    if (!root || destroyed) return;
    if (normalizeTabName(readDataAttr(root, 'data-tab', 'tab')) === 'roles') {
      ensureActiveRailPillVisible(root);
    }
    const bState = backdropStateByRoot.get(root);
    if (!bState) return;
    const stageEl = queryOne(root, '[data-field="portraitStage"]');
    const currEl = queryOne(root, '[data-field="portrait"]');
    if (bState.hasPortraitTarget) {
      const { stageMode: nextMode } = resolveStageMode(root, stageEl, Boolean(bState.hasWideUrl));
      if (nextMode !== bState.stageMode) {
        syncStatusRootBackdrop(root);
        return;
      }
    }
    if (bState.currentUrl && stageEl && currEl && !currEl.hidden) {
      const nextLayout = applyStagePortraitLayout(
        stageEl,
        currEl,
        bState.baseCrop || bState.currentCrop,
        bState.baseKind || bState.currentKind,
        bState.stageMode || '',
      );
      bState.currentCrop = nextLayout.crop;
      bState.currentKind = nextLayout.kind;
      bState.currentFit = nextLayout.fit;
    }
  }

  function setStageEdgeBackdropVar(stageEl, rawUrl, allowTrustedBlob = false) {
    if (!stageEl || !stageEl.style) return '';
    const clean = safeText(rawUrl).trim();
    const cssVal = clean ? safeCssBackgroundUrl(clean, { allowTrustedBlob }) : '';
    try {
      if (cssVal) {
        if (typeof stageEl.style.setProperty === 'function') {
          stageEl.style.setProperty('--ks-portrait-edge-bg', cssVal);
        } else {
          stageEl.style['--ks-portrait-edge-bg'] = cssVal;
        }
      } else if (typeof stageEl.style.removeProperty === 'function') {
        stageEl.style.removeProperty('--ks-portrait-edge-bg');
      } else {
        delete stageEl.style['--ks-portrait-edge-bg'];
      }
    } catch {}
    return cssVal;
  }

  function ensurePortraitLayers(root) {
    const stage = queryOne(root, '[data-field="portraitStage"]');
    if (!stage) return { stage: null, prevImg: null, currImg: null };
    let currImg = queryOne(stage, '[data-field="portrait"]');
    if (!currImg && DOC) {
      currImg = el('img', {
        className: 'ks-status-portrait-image ks-portrait-layer-curr',
        dataset: { field: 'portrait', ksPortraitFit: 'feathered-contain' },
        attrs: { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' },
        hidden: true,
      });
      stage.insertBefore(currImg, stage.firstChild || null);
    }
    let prevImg = queryOne(stage, '[data-field="portraitPrev"]');
    if (!prevImg && DOC && currImg) {
      prevImg = el('img', {
        className: 'ks-status-portrait-image ks-portrait-layer-prev',
        dataset: { field: 'portraitPrev', ksPortraitFit: 'feathered-contain' },
        attrs: { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' },
        hidden: true,
      });
      stage.insertBefore(prevImg, currImg);
    }
    if (currImg) {
      currImg.classList?.add?.('ks-status-portrait-image', 'ks-portrait-layer-curr');
    }
    if (prevImg) {
      prevImg.classList?.add?.('ks-status-portrait-image', 'ks-portrait-layer-prev');
    }
    return { stage, prevImg, currImg };
  }

  function clearImgSrcSafely(imgEl) {
    if (!imgEl) return;
    try { imgEl.__ksMediaCleanup?.(); } catch {}
    try { imgEl.__ksPortraitCropCleanup?.(); } catch {}
    imgEl.hidden = true;
    try {
      if (typeof imgEl.removeAttribute === 'function') imgEl.removeAttribute('src');
      else imgEl.src = '';
    } catch {}
  }

  function setRootPortraitFlags(root, hasPortrait, hasCustomBg) {
    writeDataAttr(root, 'data-ks-has-portrait', 'ksHasPortrait', hasPortrait ? 'true' : 'false');
    writeDataAttr(root, 'data-ks-has-custom-bg', 'ksHasCustomBg', hasCustomBg ? 'true' : 'false');
    root.classList?.toggle?.('has-portrait', Boolean(hasPortrait));
    root.classList?.toggle?.('custom-has-portrait', Boolean(hasPortrait));
    root.classList?.toggle?.('has-custom-bg', Boolean(hasCustomBg));
    root.classList?.toggle?.('custom-has-custom-bg', Boolean(hasCustomBg));
  }

  function fallbackToWorldScene(root, stage, prevImg, currImg, worldSceneUrl, stateEntry) {
    if (stateEntry?.fadeTimerId) {
      clearTrackedTimeout(stateEntry.fadeTimerId);
      stateEntry.fadeTimerId = 0;
    }
    if (prevImg) {
      prevImg.classList?.remove?.('is-fading-out');
      clearImgSrcSafely(prevImg);
    }
    if (currImg) {
      currImg.classList?.remove?.('is-crossfade-in');
      clearImgSrcSafely(currImg);
    }
    setRootPortraitFlags(root, false, false);
    writeDataAttr(root, 'data-ks-stage-mode', 'ksStageMode', 'layout-a');
    if (stateEntry) {
      stateEntry.currentUrl = '';
      stateEntry.currentSrc = '';
      stateEntry.currentFit = 'feathered-contain';
      stateEntry.currentKind = 'headshot';
      stateEntry.stageMode = 'layout-a';
      stateEntry.hasPortraitTarget = false;
      stateEntry.hasWideUrl = false;
      stateEntry.verticalUrl = '';
      stateEntry.wideUrl = '';
      stateEntry.targetKind = worldSceneUrl ? 'scene' : '';
      stateEntry.targetRoleId = '';
    }
    if (stage) {
      setStageEdgeBackdropVar(stage, '');
      if (worldSceneUrl) {
        applyDualDomainBackdrop(stage, worldSceneUrl);
      } else {
        stage.__ksBackdropToken = (stage.__ksBackdropToken || 0) + 1;
        if (stage.style) stage.style.backgroundImage = '';
      }
    }
  }

  function resolveTabBackdropTarget(root, state, roles, activeTab) {
    const media = resolveMediaHelper();
    if (activeTab === 'roles') {
      const roleList = Array.isArray(roles) ? roles : [];
      if (roleList.length) {
        const selectedId = getSelectedRoleForRoot(root);
        const activeRole = roleList.find(r => r.id === selectedId) || roleList[0];
        if (activeRole) {
          const vis = resolveCharacterVisual(activeRole.id, activeRole.profile, activeRole.currentForm, state);
          const baseCrop = media.getCharacterAvatarCrop(activeRole.id, REG);
          if (vis.hasPortrait && (vis.portraitUrl || vis.portraitWideUrl)) {
            return {
              url: vis.portraitUrl || vis.portraitWideUrl,
              wideUrl: vis.portraitWideUrl || '',
              isDualDomain: vis.portraitIsDualDomain,
              wideIsDualDomain: Boolean(vis.portraitWideIsDualDomain),
              allowTrustedBlob: vis.hasCustomPortrait && Boolean(vis.portraitUrl) && vis.portraitUrl.startsWith('blob:'),
              hasCustomPortrait: Boolean(vis.hasCustomPortrait),
              alt: activeRole.displayName,
              baseCrop,
              portraitKind: vis.hasCustomPortrait ? 'headshot' : vis.portraitKind,
              kind: 'role',
              roleId: activeRole.id,
              charId: activeRole.id,
              variantInfo: vis.variantInfo || null,
            };
          }
          if ((vis.hasCustomAvatar || vis.avatarIsDualDomain) && vis.avatarUrl) {
            return {
              url: vis.avatarUrl,
              wideUrl: '',
              isDualDomain: vis.avatarIsDualDomain,
              wideIsDualDomain: false,
              allowTrustedBlob: vis.hasCustomAvatar && vis.avatarUrl.startsWith('blob:'),
              hasCustomPortrait: Boolean(vis.hasCustomPortrait),
              alt: activeRole.displayName,
              baseCrop,
              portraitKind: 'headshot',
              kind: 'role',
              roleId: activeRole.id,
              charId: activeRole.id,
              variantInfo: vis.variantInfo || null,
            };
          }
        }
      }
      return null;
    }

    // overview / inventory / plot: prefer protagonist portrait (canon or scoped custom), else fall back to worldSceneUrl
    const playerVis = resolvePlayerVisual(state);
    if (playerVis.hasPortrait && (playerVis.portraitUrl || playerVis.portraitWideUrl)) {
      return {
        url: playerVis.portraitUrl || playerVis.portraitWideUrl,
        wideUrl: playerVis.portraitWideUrl || '',
        isDualDomain: playerVis.isDualDomain,
        wideIsDualDomain: Boolean(playerVis.portraitWideIsDualDomain),
        allowTrustedBlob: playerVis.source === 'custom' && Boolean(playerVis.portraitUrl) && playerVis.portraitUrl.startsWith('blob:'),
        hasCustomPortrait: playerVis.source === 'custom',
        alt: playerVis.displayName,
        baseCrop: playerVis.crop || 'headshot',
        portraitKind: playerVis.portraitKind || normalizePortraitKind('', playerVis.crop || 'headshot'),
        kind: 'player',
        roleId: playerVis.charId || '',
        charId: playerVis.source === 'canon' ? (playerVis.charId || '') : '',
        variantInfo: playerVis.source === 'canon' ? (playerVis.variantInfo || null) : null,
      };
    }
    return null;
  }

  function syncStatusRootBackdrop(root, stateOverride = null, activeTabOverride = '') {
    if (!root || destroyed) return { mode: 'none', stageMode: 'layout-a', hasPortrait: false, hasCustomBg: false };

    if (!readDataAttr(root, 'data-ui-visible', 'uiVisible')) {
      writeDataAttr(root, 'data-ui-visible', 'uiVisible', 'true');
    }

    const floorIdx = getStatusRootFloorIndex(root);
    const ctx = roleContextByRoot.get(root);
    const state = stateOverride
      || ctx?.state
      || (Number.isInteger(floorIdx) && floorIdx >= 0 ? readFloorStatData(floorIdx) : null)
      || currentState();
    const roles = (ctx && ctx.state === state && Array.isArray(ctx.roles))
      ? ctx.roles
      : collectMergedRoles(state);
    const activeTab = normalizeTabName(activeTabOverride || readDataAttr(root, 'data-tab', 'tab') || 'overview');
    const worldCfg = getWorldEntry(state?.世界?.作品ID);
    const worldSceneUrl = safeText(worldCfg?.sceneUrl || worldCfg?.keyVisualUrl || '').trim();
    const bgCss = resolveBackgroundCssValue();
    const { stage, prevImg, currImg } = ensurePortraitLayers(root);
    observeStatusRootResize(root);

    let entry = backdropStateByRoot.get(root);
    if (!entry) {
      entry = {
        currentUrl: '',
        currentSrc: '',
        currentCrop: 'headshot',
        currentKind: 'headshot',
        currentFit: 'feathered-contain',
        stageMode: 'layout-a',
        hasPortraitTarget: false,
        hasWideUrl: false,
        verticalUrl: '',
        wideUrl: '',
        baseCrop: 'headshot',
        baseKind: 'headshot',
        fadeTimerId: 0,
        token: 0,
        targetKind: '',
        targetRoleId: '',
      };
      backdropStateByRoot.set(root, entry);
    }

    // Case 1: User explicitly configured a custom status-bar background in「视觉」
    if (bgCss) {
      if (root.style) {
        root.style.backgroundImage = bgCss;
        root.style.backgroundSize = 'cover';
        root.style.backgroundPosition = 'center';
      }
      if (entry.fadeTimerId) {
        clearTrackedTimeout(entry.fadeTimerId);
        entry.fadeTimerId = 0;
      }
      entry.token = (entry.token || 0) + 1;
      entry.currentUrl = '';
      entry.currentSrc = '';
      entry.stageMode = 'layout-a';
      entry.hasPortraitTarget = false;
      entry.hasWideUrl = false;
      entry.verticalUrl = '';
      entry.wideUrl = '';
      entry.targetKind = 'background';
      entry.targetRoleId = '';
      if (prevImg) {
        prevImg.classList?.remove?.('is-fading-out');
        clearImgSrcSafely(prevImg);
      }
      if (currImg) {
        currImg.classList?.remove?.('is-crossfade-in');
        clearImgSrcSafely(currImg);
      }
      if (stage) {
        stage.__ksBackdropToken = (stage.__ksBackdropToken || 0) + 1;
        setStageEdgeBackdropVar(stage, '');
        if (stage.style) stage.style.backgroundImage = '';
      }
      setRootPortraitFlags(root, false, true);
      writeDataAttr(root, 'data-ks-stage-mode', 'ksStageMode', 'layout-a');
      syncVariantControlsForRoot(root, null, state, activeTab);
      return { mode: 'custom-bg', stageMode: 'layout-a', hasPortrait: false, hasCustomBg: true, activeTab };
    }

    if (root.style && root.style.backgroundImage) {
      root.style.backgroundImage = '';
    }

    // Case 2: Resolve single-character portrait for current tab (roles / overview / inventory / plot)
    const target = resolveTabBackdropTarget(root, state, roles, activeTab);
    if (!target || (!target.url && !target.wideUrl) || !currImg) {
      entry.token = (entry.token || 0) + 1;
      fallbackToWorldScene(root, stage, prevImg, currImg, worldSceneUrl, entry);
      syncVariantControlsForRoot(root, null, state, activeTab);
      return {
        mode: worldSceneUrl ? 'world-scene' : 'none',
        stageMode: 'layout-a',
        hasPortrait: false,
        hasCustomBg: false,
        activeTab,
        url: worldSceneUrl,
      };
    }

    // Suppress world group scene backdrop immediately so single-character portrait NEVER clashes with group art!
    if (stage) {
      stage.__ksBackdropToken = (stage.__ksBackdropToken || 0) + 1;
      if (stage.style) stage.style.backgroundImage = '';
    }
    setRootPortraitFlags(root, true, false);
    syncVariantControlsForRoot(root, target, state, activeTab);

    // Stage v0.3.7 Dual-Platform Stage Mode Engine:
    // - width >= 720px && target.wideUrl -> 'cinema-wide' (16:9 wide CG, unobstructed right zone)
    // - width >= 720px && !target.wideUrl -> 'layout-a' (v0.3.6 feathered-contain + blurred ambient edge)
    // - width < 720px -> 'mobile-hero' (ALWAYS forces 2:3 vertical portraitUrl, NEVER wide CG!)
    const hasWide = Boolean(target.wideUrl);
    const { stageMode, width: stageWidth } = resolveStageMode(root, stage, hasWide);
    const useWide = stageMode === 'cinema-wide' && hasWide;
    const effectiveUrl = useWide ? target.wideUrl : target.url;
    const effectiveIsDualDomain = useWide ? Boolean(target.wideIsDualDomain) : Boolean(target.isDualDomain);
    const effectiveAllowBlob = useWide ? false : Boolean(target.allowTrustedBlob);

    writeDataAttr(root, 'data-ks-stage-mode', 'ksStageMode', stageMode);
    entry.stageMode = stageMode;
    entry.hasPortraitTarget = true;
    entry.hasWideUrl = hasWide;
    entry.verticalUrl = target.url || '';
    entry.wideUrl = target.wideUrl || '';

    const media = resolveMediaHelper();
    const initialEdgeUrl = effectiveIsDualDomain
      ? (media.resolveImageCandidates(effectiveUrl, HOST)[0] || effectiveUrl)
      : effectiveUrl;

    // Same-URL fast path: keep visible without reloading or flickering (still refreshes stageMode / fit / edge bg!)
    if (entry.currentUrl === effectiveUrl && !currImg.hidden && safeText(currImg.src).trim()) {
      currImg.alt = target.alt;
      entry.baseCrop = target.baseCrop;
      entry.baseKind = target.portraitKind;
      const layout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, stageMode);
      entry.currentCrop = layout.crop;
      entry.currentKind = layout.kind;
      entry.currentFit = layout.fit;
      entry.targetKind = target.kind;
      entry.targetRoleId = target.roleId;
      if (useWide) {
        setStageEdgeBackdropVar(stage, '');
      } else {
        setStageEdgeBackdropVar(stage, safeText(currImg.src || entry.currentSrc || initialEdgeUrl), effectiveAllowBlob);
      }
      return {
        mode: 'portrait',
        stageMode,
        stageWidth,
        usingWide: useWide,
        hasPortrait: true,
        hasCustomBg: false,
        activeTab,
        url: effectiveUrl,
        verticalUrl: target.url || '',
        wideUrl: target.wideUrl || '',
        crop: entry.currentCrop,
        kind: entry.currentKind,
        fit: entry.currentFit,
        crossfaded: false,
      };
    }

    // Dual-layer .26s ease crossfade when transitioning from an already-visible portrait to a new URL
    const hadVisibleCurr = Boolean(!currImg.hidden && safeText(currImg.src || entry.currentSrc).trim());
    const prevVisibleSrc = hadVisibleCurr ? safeText(currImg.src || entry.currentSrc).trim() : '';
    const prevVisibleCrop = readDataAttr(currImg, 'data-ks-portrait-crop', 'ksPortraitCrop') || entry.currentCrop || 'headshot';
    const prevVisibleKind = readDataAttr(currImg, 'data-ks-portrait-kind', 'ksPortraitKind') || entry.currentKind || 'headshot';
    const prevVisibleFit = readDataAttr(currImg, 'data-ks-portrait-fit', 'ksPortraitFit') || entry.currentFit || 'feathered-contain';

    if (entry.fadeTimerId) {
      clearTrackedTimeout(entry.fadeTimerId);
      entry.fadeTimerId = 0;
    }

    const swapToken = (entry.token || 0) + 1;
    entry.token = swapToken;
    entry.currentUrl = effectiveUrl;
    entry.currentSrc = initialEdgeUrl;
    entry.baseCrop = target.baseCrop;
    entry.baseKind = target.portraitKind;
    entry.targetKind = target.kind;
    entry.targetRoleId = target.roleId;

    const doCrossfade = Boolean(hadVisibleCurr && prevVisibleSrc && prevImg && !prefersReducedMotion());
    if (doCrossfade) {
      prevImg.alt = currImg.alt || '';
      writeDataAttr(prevImg, 'data-ks-portrait-crop', 'ksPortraitCrop', prevVisibleCrop);
      writeDataAttr(prevImg, 'data-ks-portrait-kind', 'ksPortraitKind', prevVisibleKind);
      writeDataAttr(prevImg, 'data-ks-portrait-fit', 'ksPortraitFit', prevVisibleFit);
      prevImg.classList?.remove?.('is-fading-out');
      prevImg.hidden = false;
      if (prevImg.style && prevImg.style.display === 'none') prevImg.style.display = '';
      prevImg.src = prevVisibleSrc;
      try { void prevImg.offsetWidth; } catch {}
      prevImg.classList?.add?.('is-fading-out');

      currImg.classList?.remove?.('is-crossfade-in');
      try { void currImg.offsetWidth; } catch {}
      currImg.classList?.add?.('is-crossfade-in');

      entry.fadeTimerId = scheduleTimeout(() => {
        if (destroyed) return;
        const live = backdropStateByRoot.get(root);
        if (!live || live.token !== swapToken) return;
        live.fadeTimerId = 0;
        if (prevImg) {
          prevImg.classList?.remove?.('is-fading-out');
          clearImgSrcSafely(prevImg);
        }
        if (currImg) {
          currImg.classList?.remove?.('is-crossfade-in');
        }
      }, 280);
    } else if (prevImg) {
      prevImg.classList?.remove?.('is-fading-out');
      clearImgSrcSafely(prevImg);
      currImg.classList?.remove?.('is-crossfade-in');
    }

    currImg.alt = target.alt;
    try { currImg.__ksPortraitCropCleanup?.(); } catch {}
    const initLayout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, stageMode);
    entry.currentCrop = initLayout.crop;
    entry.currentKind = initLayout.kind;
    entry.currentFit = initLayout.fit;
    if (useWide) {
      setStageEdgeBackdropVar(stage, '');
    } else {
      setStageEdgeBackdropVar(stage, initialEdgeUrl, effectiveAllowBlob);
    }

    const handleWideFailureDowngrade = live => {
      if (!useWide || !target.url || target.url === effectiveUrl) {
        fallbackToWorldScene(root, stage, prevImg, currImg, worldSceneUrl, live);
        return;
      }
      // Graceful wide-CG outage downgrade -> Layout A with 2:3 vertical portraitUrl!
      writeDataAttr(root, 'data-ks-stage-mode', 'ksStageMode', 'layout-a');
      live.stageMode = 'layout-a';
      live.currentUrl = target.url;
      const vertEdge = target.isDualDomain
        ? (media.resolveImageCandidates(target.url, HOST)[0] || target.url)
        : target.url;
      live.currentSrc = vertEdge;
      const fbLayout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, 'layout-a');
      live.currentCrop = fbLayout.crop;
      live.currentKind = fbLayout.kind;
      live.currentFit = fbLayout.fit;
      setStageEdgeBackdropVar(stage, vertEdge, Boolean(target.allowTrustedBlob));
      if (target.isDualDomain) {
        media.attachDualDomainImage(currImg, target.url, {
          hostRef: HOST,
          loading: false,
          onFallback: nextUrl => {
            if (destroyed) return;
            const curLive = backdropStateByRoot.get(root);
            if (!curLive || curLive.token !== swapToken) return;
            if (nextUrl) {
              curLive.currentSrc = nextUrl;
              setStageEdgeBackdropVar(stage, nextUrl, false);
            }
          },
          onLoaded: (loadedUrl, elImg) => {
            if (destroyed) return;
            const curLive = backdropStateByRoot.get(root);
            if (!curLive || curLive.token !== swapToken) return;
            const effLoaded = loadedUrl || elImg.src || target.url;
            curLive.currentSrc = effLoaded;
            const nextLayout = applyStagePortraitLayout(stage, elImg, target.baseCrop, target.portraitKind, 'layout-a');
            curLive.currentCrop = nextLayout.crop;
            curLive.currentKind = nextLayout.kind;
            curLive.currentFit = nextLayout.fit;
            setStageEdgeBackdropVar(stage, effLoaded, false);
          },
          onAllFailed: () => {
            if (destroyed) return;
            const curLive = backdropStateByRoot.get(root);
            if (!curLive || curLive.token !== swapToken) return;
            fallbackToWorldScene(root, stage, prevImg, currImg, worldSceneUrl, curLive);
          },
        });
      } else {
        currImg.hidden = false;
        currImg.src = target.url;
      }
    };

    if (effectiveIsDualDomain) {
      media.attachDualDomainImage(currImg, effectiveUrl, {
        hostRef: HOST,
        loading: false,
        onFallback: nextUrl => {
          if (destroyed) return;
          const live = backdropStateByRoot.get(root);
          if (!live || live.token !== swapToken) return;
          if (nextUrl) {
            live.currentSrc = nextUrl;
            if (!useWide) setStageEdgeBackdropVar(stage, nextUrl, false);
          }
        },
        onLoaded: (loadedUrl, elImg) => {
          if (destroyed) return;
          const live = backdropStateByRoot.get(root);
          if (!live || live.token !== swapToken) return;
          const effLoaded = loadedUrl || elImg.src || effectiveUrl;
          live.currentSrc = effLoaded;
          const nextLayout = applyStagePortraitLayout(stage, elImg, target.baseCrop, target.portraitKind, live.stageMode);
          live.currentCrop = nextLayout.crop;
          live.currentKind = nextLayout.kind;
          live.currentFit = nextLayout.fit;
          if (live.stageMode === 'cinema-wide') {
            setStageEdgeBackdropVar(stage, '');
          } else {
            setStageEdgeBackdropVar(stage, effLoaded, false);
          }
        },
        onAllFailed: () => {
          if (destroyed) return;
          const live = backdropStateByRoot.get(root);
          if (!live || live.token !== swapToken) return;
          handleWideFailureDowngrade(live);
        },
      });
      if (currImg.complete && Number(currImg.naturalWidth) > 0) {
        const doneLayout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, stageMode);
        entry.currentCrop = doneLayout.crop;
        entry.currentKind = doneLayout.kind;
        entry.currentFit = doneLayout.fit;
      }
    } else {
      try { currImg.__ksMediaCleanup?.(); } catch {}
      const onLoad = () => {
        if (destroyed) return;
        const live = backdropStateByRoot.get(root);
        if (!live || live.token !== swapToken) return;
        const nextLayout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, live.stageMode);
        live.currentCrop = nextLayout.crop;
        live.currentKind = nextLayout.kind;
        live.currentFit = nextLayout.fit;
        if (live.stageMode === 'cinema-wide') {
          setStageEdgeBackdropVar(stage, '');
        } else {
          setStageEdgeBackdropVar(stage, currImg.src || effectiveUrl, effectiveAllowBlob);
        }
      };
      const onError = () => {
        if (destroyed) return;
        const live = backdropStateByRoot.get(root);
        if (!live || live.token !== swapToken) return;
        handleWideFailureDowngrade(live);
      };
      if (typeof currImg.addEventListener === 'function') {
        currImg.addEventListener('load', onLoad);
        currImg.addEventListener('error', onError);
        currImg.__ksPortraitCropCleanup = () => {
          try { currImg.removeEventListener('load', onLoad); } catch {}
          try { currImg.removeEventListener('error', onError); } catch {}
          currImg.__ksPortraitCropCleanup = null;
        };
      }
      currImg.hidden = false;
      if (currImg.style && currImg.style.display === 'none') currImg.style.display = '';
      currImg.src = effectiveUrl;
      if (currImg.complete && Number(currImg.naturalWidth) > 0) {
        const doneLayout = applyStagePortraitLayout(stage, currImg, target.baseCrop, target.portraitKind, stageMode);
        entry.currentCrop = doneLayout.crop;
        entry.currentKind = doneLayout.kind;
        entry.currentFit = doneLayout.fit;
      }
    }

    return {
      mode: 'portrait',
      stageMode,
      stageWidth,
      usingWide: useWide,
      hasPortrait: true,
      hasCustomBg: false,
      activeTab,
      url: effectiveUrl,
      verticalUrl: target.url || '',
      wideUrl: target.wideUrl || '',
      crop: entry.currentCrop,
      kind: entry.currentKind,
      fit: entry.currentFit,
      crossfaded: doCrossfade,
    };
  }

  function getSelectedRoleForRoot(root) {
    if (root) {
      const fromMap = selectedRoleByRoot.get(root);
      if (fromMap) return fromMap;
      const fromAttr = readDataAttr(root, 'data-ks-selected-role', 'ksSelectedRole');
      if (fromAttr) return fromAttr;
    }
    return lastClickedRoleId || '';
  }

  function isBlankDisplayValue(v) {
    const s = safeText(v).trim();
    return !s || s === '无' || s === '暂无' || s === '不适用' || s === '—' || s === '-' || s === '未设定';
  }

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

  function ensureActiveRailPillVisible(root, activeRoleId = '') {
    if (!root || destroyed) return false;
    const rail = queryOne(root, '[data-field="roleRail"], .ks-status-rail-items, .custom-ks-status-rail-items');
    if (!rail) return false;
    const targetId = safeText(activeRoleId || getSelectedRoleForRoot(root)).trim();
    const btns = queryAll(rail, 'button[data-ks-role-id]');
    const activeRailBtn = (targetId && btns.find(b => readDataAttr(b, 'data-ks-role-id', 'ksRoleId') === targetId))
      || btns.find(b => b.classList?.contains?.('is-active') || b.classList?.contains?.('custom-is-active') || b.getAttribute?.('aria-pressed') === 'true')
      || null;
    if (
      !activeRailBtn
      || typeof rail.clientWidth !== 'number'
      || rail.clientWidth <= 0
      || typeof rail.scrollWidth !== 'number'
      || rail.scrollWidth <= rail.clientWidth
    ) {
      return false;
    }
    const curScroll = Number(rail.scrollLeft) || 0;
    const railRect = typeof rail.getBoundingClientRect === 'function' ? rail.getBoundingClientRect() : null;
    const btnRect = typeof activeRailBtn.getBoundingClientRect === 'function' ? activeRailBtn.getBoundingClientRect() : null;
    let itemLeft = 0;
    let itemWidth = 0;
    if (railRect && btnRect && btnRect.width > 0) {
      itemLeft = curScroll + (btnRect.left - railRect.left);
      itemWidth = btnRect.width;
    } else if (typeof activeRailBtn.offsetLeft === 'number' && typeof activeRailBtn.offsetWidth === 'number' && activeRailBtn.offsetWidth > 0) {
      itemLeft = activeRailBtn.offsetLeft;
      itemWidth = activeRailBtn.offsetWidth;
    }
    if (itemWidth <= 0) return false;
    const itemRight = itemLeft + itemWidth;
    const pad = 8;
    if (itemLeft < curScroll) {
      rail.scrollLeft = Math.max(0, Math.floor(itemLeft - pad));
      return true;
    }
    if (itemRight > curScroll + rail.clientWidth) {
      rail.scrollLeft = Math.min(
        Math.max(0, rail.scrollWidth - rail.clientWidth),
        Math.ceil(itemRight - rail.clientWidth + pad),
      );
      return true;
    }
    return false;
  }

  function setStatusRootTab(root, tabName, options = {}) {
    const tab = normalizeTabName(tabName);
    closeVariantPopover(root);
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
    if (!options?.skipBackdrop) {
      syncStatusRootBackdrop(root, options?.state || null, tab);
    }
    if (tab === 'roles') {
      ensureActiveRailPillVisible(root);
      scheduleTimeout(() => {
        if (!destroyed) ensureActiveRailPillVisible(root);
      }, 16);
    }
  }

  function setFieldText(root, field, value) {
    const text = safeText(value);
    queryAll(root, `[data-field="${field}"]`).forEach(node => {
      node.textContent = text;
    });
  }

  function collectMergedRoles(state) {
    const rolesState = state?.角色状态 && typeof state.角色状态 === 'object' ? state.角色状态 : {};
    const excludedSet = new Set(getExcludedCharacterIds(state));
    const list = [];
    const seen = new Set();

    Object.entries(rolesState).forEach(([charId, rec]) => {
      if (!isSafeKey(charId) || !rec || typeof rec !== 'object') return;
      if (excludedSet.has(charId)) return;
      seen.add(charId);
      const profile = getParsedCharacter(charId);
      const regChar = REG.characters?.[charId];
      const openingSafeFallback = isSylphyChildhoodStage(charId, state)
        ? (regChar?.name || profile?.displayName)
        : (isMainlineSpoilerGuarded(state) && resolveChapterOpeningDisplayName(charId, state, profile));
      const rawDisplayName = safeText(rec.显示名 || openingSafeFallback || profile?.displayName || charId).trim();
      const displayName = (isSylphyFitzGuarded(charId, state) && /希露菲/.test(rawDisplayName))
        ? resolveConsoleMaskedDisplayName(charId, profile, state)
        : ((isNanahoshiMaskedStage(charId, state) && /七星静香/.test(rawDisplayName))
          ? resolveConsoleMaskedDisplayName(charId, profile, state)
          : rawDisplayName);
      const rawForms = collectMergedRawForms(charId, rec, profile);
      const rawCurrentForm = safeText(rec.当前形态 || profile?.defaultForm || regChar?.defaultForm || rawForms[0] || '').trim();
      const forms = filterUnlockedForms(charId, rawForms, state, rawCurrentForm);
      const currentForm = isCharacterDisguiseMasked(charId, state) && forms.length
        ? forms[0]
        : rawCurrentForm;
      const rawDesire = rec.情欲度 !== undefined ? rec.情欲度 : rec.情欲值;
      const rawDesireStage = safeText(rec._情欲阶段 || '').trim();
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
      const safeCodename = resolveSpoilerSafeCodename(charId, rec, profile, state);
      const safeIdentity = resolveSpoilerSafeIdentityTag(charId, rec, profile, state);
      let safeFaction = sanitizeDisplayText(rec.阵营 || profile?.faction || regChar?.faction || '');
      if (isSylphyFitzGuarded(charId, state) && /布耶纳村|希露菲/.test(safeFaction)) {
        safeFaction = sanitizeDisplayText(regChar?.faction || '爱丽儿派 / 拉诺亚魔法大学');
      }
      const rawAttitude = safeText(rec.当前态度 || affectionStageFor(rec.好感度).attitude);

      list.push({
        id: charId,
        displayName,
        codename: safeCodename,
        identityTag: safeIdentity,
        faction: safeFaction,
        presence: rec.当前在场 === true,
        intimacy: safeText(rec.亲密状态 || (rec.即时状态?.性爱进行中 === true ? '亲密互动中' : '非性爱状态')).trim(),
        affection: Math.round(clampNumber(rec.好感度, -100, 100, 0)),
        affectionStage: safeText(rec._关系阶段 || affectionStageFor(rec.好感度).name),
        trust: Math.round(clampNumber(rec.信任度, 0, 100, 0)),
        trustStage: safeText(rec._信任阶段 || trustStageFor(rec.信任度).name),
        desire: Math.round(clampNumber(rawDesire, 0, 100, 0)),
        desireStage: (!rawDesireStage || rawDesireStage === '不适用') ? desireStageFor(rawDesire).name : rawDesireStage,
        attitude: rawAttitude,
        attitudeDisplay: formatAttitudeForDisplay(rawAttitude),
        power: safeText(rec._战斗力 || rec.战力基准 || profile?.powerTier || 'T6 无战力级'),
        bondAffinity: safeText(rec.羁绊契合度 || ''),
        exclusiveGear: safeText(rec.专属装配 || ''),
        specialMark: safeText(rec.身体资料?.特殊印记 || ''),
        breakthrough: Math.round(clampNumber(rec.突破阶, 0, 10, 0)),
        innerThought: safeText(rec.心里话 || ''),
        forms,
        currentForm,
        multiForm: Boolean(forms.length > 1),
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

  // =========================================================================
  // 13a-econ. Stage 3.1 Economy Benchmark, Asset Page, Passive Income & Gifting
  // =========================================================================
  const FALLBACK_ECON_BENCHMARK = Object.freeze({
    id: 'standard_credit',
    name: '标准信用点',
    symbol: '◈',
    allowDecimal: true,
    maxDecimals: 4,
    crossBeaconCredits: 1000,
    benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
  });

  function createFallbackEconomyHelper() {
    const normDec = (val, maxDec = 4) => {
      const n = Number(typeof val === 'string' ? val.trim() : val);
      if (!Number.isFinite(n) || n <= 0) return 0;
      const d = Math.max(0, Math.min(6, Math.trunc(Number(maxDec) || 4)));
      if (d === 0) return Math.round(n);
      const f = 10 ** d;
      const r = Math.round(n * f + 1e-9) / f;
      return r <= 0 ? 0 : Math.min(999999999, r);
    };
    const fmtDec = (val, maxDec = 4) => {
      const n = normDec(val, maxDec);
      if (n === 0) return '0';
      const d = Math.max(0, Math.min(6, Math.trunc(Number(maxDec) || 4)));
      return d === 0 ? String(Math.round(n)) : n.toFixed(d).replace(/\.?0+$/, '');
    };
    const MAX_BAL = 999999999;
    const SCALE = 10000;
    const SCALE_BIG = 10000n;
    const gcdBig = (a, b) => {
      let x = a < 0n ? -a : a;
      let y = b < 0n ? -b : b;
      while (y !== 0n) { const t = x % y; x = y; y = t; }
      return x || 1n;
    };
    const scaledToCredit = u => (u <= 0n ? 0 : normDec(Number(u / SCALE_BIG) + Number(u % SCALE_BIG) / SCALE, 4));
    const fmtAmt = (amt, def = null, opts = {}) => {
      const isDec = Boolean(def?.allowDecimal === true || def?.id === 'standard_credit' || def?.isStandardCredit);
      let s;
      if (isDec) {
        const raw = fmtDec(amt, def?.maxDecimals ?? opts?.maxDecimals ?? 4);
        if (opts?.useGrouping) {
          const parts = raw.split('.');
          const grp = Number(parts[0] || 0).toLocaleString('en-US');
          s = parts[1] ? `${grp}.${parts[1]}` : grp;
        } else {
          s = raw;
        }
      } else {
        const iv = Math.max(0, Math.round(Number(amt) || 0));
        s = opts?.useGrouping ? iv.toLocaleString('en-US') : String(iv);
      }
      if (opts?.withName && def?.name) return `${s} ${def.name}`;
      if (opts?.withSymbol && def?.symbol) return `${s} ${def.symbol}`;
      return s;
    };
    const listAll = (registry = REG, activeWorldId = '') => {
      const wCfg = getWorldEntry(activeWorldId || registry?.meta?.defaultWorldId);
      const wId = safeText(wCfg?.id || 'silver-palace').trim();
      const cur = wCfg?.currency || {};
      const out = [{
        id: 'standard_credit',
        name: '标准信用点',
        symbol: '◈',
        worldId: 'global',
        worldName: '通用标尺',
        creditRate: 1,
        allowDecimal: true,
        maxDecimals: 4,
        isPrimary: false,
        isStandardCredit: true,
        isCrossBeacon: false,
        isActiveWorld: true,
      }, {
        id: 'primary',
        name: safeText(cur.primaryName || cur.primary || '货币'),
        symbol: safeText(cur.primarySymbol || ''),
        worldId: wId,
        worldName: safeText(wCfg?.name || wId),
        creditRate: Number(cur.primaryCreditRate) > 0 ? Number(cur.primaryCreditRate) : 1,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: true,
      }];
      const seen = new Set(['standard_credit', 'primary']);
      const worlds = Array.isArray(registry?.worldList) && registry.worldList.length
        ? registry.worldList
        : Object.values(registry?.worlds || { [wId]: wCfg });
      worlds.forEach(w => {
        if (!w || typeof w !== 'object') return;
        const idW = safeText(w.id).trim();
        const isAct = idW === wId;
        if (!isAct && idW) {
          const pId = `primary_${idW.replace(/[^a-zA-Z0-9_]/g, '_')}`;
          if (!seen.has(pId)) {
            seen.add(pId);
            out.push({
              id: pId,
              name: safeText(w.currency?.primaryName || w.currency?.primary || '货币'),
              symbol: safeText(w.currency?.primarySymbol || ''),
              worldId: idW,
              worldName: safeText(w.name || idW),
              creditRate: Number(w.currency?.primaryCreditRate) > 0 ? Number(w.currency.primaryCreditRate) : 1,
              allowDecimal: false,
              isPrimary: true,
              isStandardCredit: false,
              isCrossBeacon: false,
              isActiveWorld: false,
            });
          }
        }
        (Array.isArray(w.currency?.specialCurrencies) ? w.currency.specialCurrencies : []).forEach(sc => {
          const scId = safeText(sc?.id).trim();
          if (!scId || scId === 'cross_beacon' || seen.has(scId)) return;
          seen.add(scId);
          out.push({
            id: scId,
            name: safeText(sc.name || scId),
            symbol: safeText(sc.symbol || ''),
            worldId: idW,
            worldName: safeText(w.name || idW),
            creditRate: Number(sc.creditRate) > 0 ? Number(sc.creditRate) : 1,
            allowDecimal: Boolean(sc.allowDecimal === true),
            isPrimary: false,
            isStandardCredit: false,
            isCrossBeacon: false,
            isActiveWorld: isAct,
          });
        });
      });
      out.push({
        id: 'cross_beacon',
        name: '跨界信标',
        symbol: '✦',
        worldId: 'cross-world',
        worldName: '跨界通用',
        creditRate: 1000,
        allowDecimal: false,
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: true,
        isActiveWorld: true,
      });
      return out;
    };
    const resolveDef = (curId, worldCfg = null, registry = REG) => {
      const raw = safeText(curId).trim();
      const all = listAll(registry, worldCfg?.id);
      if (!raw || raw === 'primary' || raw === '金钱') return all.find(c => c.id === 'primary') || null;
      if (raw === 'standard_credit' || raw === '标准信用点' || raw === '◈') return all.find(c => c.isStandardCredit) || null;
      if (raw === 'cross_beacon' || raw === '跨界信标') return all.find(c => c.isCrossBeacon) || null;
      return all.find(c => c.id === raw || c.name === raw) || null;
    };
    const getRate = (curId, worldCfg = null, registry = REG) => resolveDef(curId, worldCfg, registry)?.creditRate || 0;
    const toCredits = (amt, curId = 'primary', worldCfg = null, registry = REG) => normDec((Number(amt) || 0) * getRate(curId, worldCfg, registry));
    const computePortfolio = (statData = {}, worldCfg = null, registry = REG) => {
      const h = statData?.持有 || {};
      const w = worldCfg || getWorldEntry(statData?.世界?.作品ID);
      const pRate = getRate('primary', w, registry) || 1;
      const pAmt = Math.max(0, Math.round(Number(h.金钱) || 0));
      const pCred = normDec(pAmt * pRate);
      const legacyStdCred = normDec(h.标准信用点 || 0);
      let spWithoutBeaconCred = 0;
      let crossBeaconAmount = 0;
      let crossBeaconCredits = 0;
      Object.entries(h.多币种 || {}).forEach(([k, v]) => {
        if (!k || k === 'standard_credit') return;
        const a = Math.max(0, Math.round(Number(v) || 0));
        if (a <= 0) return;
        const c = toCredits(a, k, w, registry);
        if (k === 'cross_beacon') {
          crossBeaconAmount = a;
          crossBeaconCredits = c;
        } else {
          spWithoutBeaconCred = normDec(spWithoutBeaconCred + c);
        }
      });
      let aCred = 0;
      let aCnt = 0;
      Object.values(h.资产 || h.不动产资产 || {}).forEach(asset => {
        if (!asset || typeof asset !== 'object') return;
        aCnt += 1;
        const val = Math.max(0, Math.round(Number(asset.估值) || 0));
        const r = getRate(asset.估值币种 || 'primary', w, registry) || pRate;
        aCred = normDec(aCred + normDec(val * r));
      });
      // Plan B: strictly exclude cross_beacon (gacha ticket) from cash & total net worth!
      const cashCredits = normDec(pCred + spWithoutBeaconCred + legacyStdCred);
      const totalCredits = normDec(cashCredits + aCred);
      return {
        totalCredits,
        cashCredits,
        liquidCredits: cashCredits,
        liquidWithoutBeaconCredits: cashCredits,
        primaryAmount: pAmt,
        primaryCredits: pCred,
        legacyStandardCredits: legacyStdCred,
        standardCredits: legacyStdCred,
        specialCredits: spWithoutBeaconCred,
        specialWithoutBeaconCredits: spWithoutBeaconCred,
        crossBeaconAmount,
        crossBeaconCredits,
        assetsCount: aCnt,
        assetsCredits: aCred,
        items: [],
      };
    };
    const buildPlanBRateText = (fromCur, toCur) => {
      const fR = fromCur.creditRate;
      const tR = toCur.creditRate;
      if (fR >= tR) {
        const outPerOne = fmtDec(fR / tR, 4);
        return fromCur.isStandardCredit || toCur.isStandardCredit
          ? `1 ${fromCur.name} = ${outPerOne} ${toCur.name}`
          : `1 ${fromCur.name} = ${fmtDec(fR)} ◈ = ${outPerOne} ${toCur.name}`;
      }
      const inPerOne = fmtDec(tR / fR, 4);
      return fromCur.isStandardCredit || toCur.isStandardCredit
        ? `${inPerOne} ${fromCur.name} = 1 ${toCur.name}`
        : `${inPerOne} ${fromCur.name} = ${fmtDec(tR)} ◈ = 1 ${toCur.name}`;
    };
    const previewExchange = ({
      fromCurrencyId,
      toCurrencyId,
      inputAmount,
      worldCfg = null,
      registry = REG,
      availableBalance,
      targetBalance,
      maxBalance = MAX_BAL,
    } = {}) => {
      const fromCurrency = resolveDef(fromCurrencyId, worldCfg, registry);
      const toCurrency = resolveDef(toCurrencyId, worldCfg, registry);
      if (!fromCurrency || !toCurrency || fromCurrency.id === toCurrency.id) {
        return { ok: false, error: '币种选择无效', fromCurrency, toCurrency };
      }
      const raw = Number(typeof inputAmount === 'string' ? inputAmount.trim() : inputAmount);
      if (!Number.isFinite(raw) || raw <= 0) return { ok: false, error: '请输入大于 0 的兑换数量', fromCurrency, toCurrency };
      if (raw > MAX_BAL) return { ok: false, error: `单次兑换数量不能超过 ${MAX_BAL.toLocaleString('en-US')}`, fromCurrency, toCurrency };
      const effMax = Number.isFinite(Number(maxBalance)) && Number(maxBalance) > 0
        ? Math.min(MAX_BAL, Math.floor(Number(maxBalance)))
        : MAX_BAL;
      const effMaxBig = BigInt(effMax);
      const req = fromCurrency.allowDecimal ? normDec(raw) : Math.floor(raw);
      if (req <= 0 || !Number.isFinite(req)) return { ok: false, error: '兑换数量不足最小单位', fromCurrency, toCurrency };
      if (availableBalance !== undefined && availableBalance !== null) {
        const avRaw = Number(availableBalance);
        const av = Number.isFinite(avRaw) && avRaw > 0
          ? (fromCurrency.allowDecimal ? normDec(Math.min(MAX_BAL, avRaw)) : Math.min(MAX_BAL, Math.floor(avRaw)))
          : 0;
        if (req > av) return { ok: false, error: `可用 ${fromCurrency.name} 余额不足`, fromCurrency, toCurrency };
      }
      const hasTarget = targetBalance !== undefined && targetBalance !== null;
      const tRaw = hasTarget ? Number(targetBalance) : 0;
      const tInt = Number.isFinite(tRaw) && tRaw > 0 ? Math.min(MAX_BAL, Math.floor(tRaw)) : 0;
      const tDec = Number.isFinite(tRaw) && tRaw > 0 ? normDec(Math.min(MAX_BAL, tRaw)) : 0;
      const fR = fromCurrency.creditRate;
      const tR = toCurrency.creditRate;
      const fRU = BigInt(Math.max(1, Math.round(fR * SCALE)));
      const tRU = BigInt(Math.max(1, Math.round(tR * SCALE)));
      const isCrossWorld = !fromCurrency.isStandardCredit && !toCurrency.isStandardCredit && fromCurrency.worldId !== toCurrency.worldId;
      let actualDebit = 0;
      let remainderInput = 0;
      let outputAmount = 0;
      const changeCredits = 0;
      let creditValue = 0;
      if (toCurrency.allowDecimal) {
        actualDebit = req;
        const totU = fromCurrency.allowDecimal ? (BigInt(Math.round(req * SCALE)) * fRU) / SCALE_BIG : BigInt(req) * fRU;
        const outS = (totU * SCALE_BIG + (tRU / 2n)) / tRU;
        if (outS > effMaxBig * SCALE_BIG) return { ok: false, error: `兑换金额超过上限 ${effMax.toLocaleString('en-US')}`, fromCurrency, toCurrency };
        outputAmount = scaledToCredit(outS);
        if (hasTarget && normDec(tDec + outputAmount) > effMax) return { ok: false, error: `入账后将超过 ${toCurrency.name} 上限 ${effMax.toLocaleString('en-US')}`, fromCurrency, toCurrency };
        creditValue = scaledToCredit(totU);
      } else if (fromCurrency.allowDecimal) {
        const totU = (BigInt(Math.round(req * SCALE)) * fRU) / SCALE_BIG;
        const maxU = totU / tRU;
        if (maxU < 1n) return { ok: false, error: `数额不足以兑换 1 ${toCurrency.name}`, fromCurrency, toCurrency };
        if (maxU > effMaxBig || (hasTarget && BigInt(tInt) + maxU > effMaxBig)) {
          return { ok: false, error: `入账后将超过 ${toCurrency.name} 上限 ${effMax.toLocaleString('en-US')}`, fromCurrency, toCurrency };
        }
        outputAmount = Number(maxU);
        const costU = maxU * tRU;
        actualDebit = scaledToCredit((costU * SCALE_BIG + fRU - 1n) / fRU);
        remainderInput = normDec(req - actualDebit);
        creditValue = scaledToCredit(costU);
      } else {
        const reqBig = BigInt(req);
        const g = gcdBig(fRU, tRU);
        const stepFrom = tRU / g;
        const stepTo = fRU / g;
        const lots = reqBig / stepFrom;
        if (lots < 1n) {
          return { ok: false, error: `数量不足 1 笔整额兑换（至少需要 ${stepFrom.toString()} ${fromCurrency.name}，可兑 ${stepTo.toString()} ${toCurrency.name}）`, fromCurrency, toCurrency };
        }
        const outBig = lots * stepTo;
        if (outBig > effMaxBig || (hasTarget && BigInt(tInt) + outBig > effMaxBig)) {
          return { ok: false, error: `入账后将超过 ${toCurrency.name} 上限 ${effMax.toLocaleString('en-US')}`, fromCurrency, toCurrency };
        }
        const debBig = lots * stepFrom;
        actualDebit = Number(debBig);
        remainderInput = Number(reqBig - debBig);
        outputAmount = Number(outBig);
        creditValue = scaledToCredit(outBig * tRU);
      }
      const remSuffix = remainderInput > 0 ? `（留存 ${fmtAmt(remainderInput, fromCurrency)} ${fromCurrency.name}）` : '';
      return {
        ok: true,
        error: '',
        fromCurrency,
        toCurrency,
        fromCreditRate: fR,
        toCreditRate: tR,
        requestedInput: req,
        actualDebit,
        remainderInput,
        outputAmount,
        changeCredits,
        creditValue,
        valueCredits: creditValue,
        rateText: buildPlanBRateText(fromCurrency, toCurrency),
        isCrossWorld,
        isMultiHop: isCrossWorld,
        ledgerLine: `[换汇] ${fmtAmt(actualDebit, fromCurrency)} ${fromCurrency.name} -> ${fmtAmt(outputAmount, toCurrency)} ${toCurrency.name}${remSuffix}`,
      };
    };
    const legacyCashout = (legacyCredits, primaryRate, opts = {}) => {
      const rawC = Number(typeof legacyCredits === 'string' ? legacyCredits.trim() : legacyCredits);
      const rate = Number(primaryRate);
      if (!Number.isFinite(rawC) || rawC <= 0) return { ok: false, error: '当前没有可折现的旧版留存信用点', inputCredits: 0, debitCredits: 0, outputPrimary: 0, remainderCredits: 0, roundedUpBonusCredits: 0, creditValue: 0 };
      if (rawC > MAX_BAL) return { ok: false, error: `旧版留存信用点超出上限 ${MAX_BAL.toLocaleString('en-US')}`, inputCredits: MAX_BAL, debitCredits: 0, outputPrimary: 0, remainderCredits: MAX_BAL, roundedUpBonusCredits: 0, creditValue: 0 };
      if (!Number.isFinite(rate) || rate <= 0) return { ok: false, error: '主货币汇率配置无效', inputCredits: normDec(rawC), debitCredits: 0, outputPrimary: 0, remainderCredits: normDec(rawC), roundedUpBonusCredits: 0, creditValue: 0 };
      const inputCredits = normDec(rawC);
      const effMax = Number.isFinite(Number(opts?.maxBalance)) && Number(opts.maxBalance) > 0 ? Math.min(MAX_BAL, Math.floor(Number(opts.maxBalance))) : MAX_BAL;
      const tInt = opts?.targetBalance !== undefined && opts?.targetBalance !== null && Number.isFinite(Number(opts.targetBalance)) && Number(opts.targetBalance) > 0 ? Math.min(MAX_BAL, Math.floor(Number(opts.targetBalance))) : 0;
      const cU = BigInt(Math.round(inputCredits * SCALE));
      const rU = BigInt(Math.max(1, Math.round(rate * SCALE)));
      const outBig = (cU + rU - 1n) / rU;
      if (outBig > BigInt(effMax) || BigInt(tInt) + outBig > BigInt(effMax)) {
        return { ok: false, error: `折现后将超过主货币上限 ${effMax.toLocaleString('en-US')}`, inputCredits, debitCredits: 0, outputPrimary: 0, remainderCredits: inputCredits, roundedUpBonusCredits: 0, creditValue: 0 };
      }
      const bonusU = outBig * rU > cU ? outBig * rU - cU : 0n;
      return { ok: true, error: '', inputCredits, debitCredits: inputCredits, outputPrimary: Number(outBig), remainderCredits: 0, roundedUpBonusCredits: scaledToCredit(bonusU), creditValue: inputCredits };
    };
    const ymdToDays = (y, m, d) => {
      let yy = Math.trunc(y);
      if (m <= 2) yy -= 1;
      const era = Math.floor(yy / 400);
      const yoe = yy - era * 400;
      const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
      const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
      return era * 146097 + doe - 719468;
    };
    const daysToYmd = days => {
      const z = Math.trunc(days) + 719468;
      const era = Math.floor(z / 146097);
      const doe = z - era * 146097;
      const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
      let y = yoe + era * 400;
      const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
      const mp = Math.floor((5 * doy + 2) / 153);
      const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
      const m = mp + (mp < 10 ? 3 : -9);
      if (m <= 2) y += 1;
      return { year: y, month: m, day: d };
    };
    const parseTime = rawStr => {
      const raw = safeText(rawStr).trim();
      if (!raw) return null;
      const iso = raw.match(/^(\d{1,5})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2}(?::\d{2})?))?/);
      if (iso) {
        const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return { ok: true, calendar: 'civil', days: ymdToDays(y, m, d), yearWidth: iso[1].length, timeSuffix: iso[4] || '', format: 'iso' };
        }
      }
      const eraCn = raw.match(/^([\u4e00-\u9fa5A-Za-z·]*?)\s*(第|K)?(\d{1,5})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
      if (eraCn) {
        const era = eraCn[1].trim();
        const [y, m, d] = [Number(eraCn[3]), Number(eraCn[4]), Number(eraCn[5])];
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return { ok: true, calendar: 'civil', era, eraYearPrefix: eraCn[2] || '', days: ymdToDays(y, m, d), timeSuffix: eraCn[6] || '', format: era ? 'era' : 'cn' };
        }
      }
      const seasonMap = { 春: 3, 夏: 6, 秋: 9, 冬: 12 };
      const seasonCn = raw.match(/^([\u4e00-\u9fa5A-Za-z·]*?)\s*(第|K)?(\d{1,5})\s*年[^\d]*(春|夏|秋|冬)(?:季|天|初|中|末)?(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
      if (seasonCn) {
        const era = seasonCn[1].trim();
        const y = Number(seasonCn[3]);
        const m = seasonMap[seasonCn[4]] || 3;
        return { ok: true, calendar: 'civil', era, eraYearPrefix: seasonCn[2] || '', days: ymdToDays(y, m, 15), yearWidth: 4, timeSuffix: seasonCn[5] || '', format: era ? 'era' : 'iso' };
      }
      const dayM = raw.match(/^(.*?)第\s*(\d{1,7})\s*(天|日)(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
      if (dayM) {
        return { ok: true, calendar: 'day', dayPrefix: dayM[1] || '', dayUnit: dayM[3] || '天', days: Math.trunc(Number(dayM[2])), timeSuffix: dayM[4] || '', format: 'day' };
      }
      return null;
    };
    const computeDue = (asset, currTimeStr) => {
      const status = safeText(asset?.状态).trim();
      const inc = Math.max(0, Math.round(Number(asset?.周期收益) || 0));
      const pDays = Math.max(0, Math.round(Number(asset?.收益周期天数) || 0));
      const lastRaw = safeText(asset?.上次结算时间).trim();
      const curId = safeText(asset?.收益币种 || 'primary').trim() || 'primary';
      const empty = (reason, extra = {}) => ({ ok: false, reason, duePeriods: 0, totalIncome: 0, daysElapsed: 0, remainderDays: 0, incomeCurrency: curId, periodIncome: inc, periodDays: pDays, lastSettledTime: lastRaw, nextSettledTime: lastRaw, needsTimeAnchor: false, anchorTime: '', ...extra });
      if (status !== '正常营业' && status !== '正常') return empty('status_not_operating');
      if (inc <= 0 || pDays <= 0) return empty('not_eligible');
      const pC = parseTime(currTimeStr);
      if (!pC) return empty('unparseable_current_time');
      const pL = lastRaw ? parseTime(lastRaw) : null;
      if (!pL || pL.calendar !== pC.calendar) {
        return empty(!lastRaw ? 'missing_last_settled_time' : 'needs_time_anchor', { ok: true, needsTimeAnchor: true, anchorTime: safeText(currTimeStr).trim() });
      }
      const diff = pC.days - pL.days;
      if (diff < pDays) return { ok: true, reason: 'not_due_yet', duePeriods: 0, totalIncome: 0, daysElapsed: Math.max(0, diff), remainderDays: Math.max(0, diff), incomeCurrency: curId, periodIncome: inc, periodDays: pDays, lastSettledTime: lastRaw, nextSettledTime: lastRaw, needsTimeAnchor: false, anchorTime: '' };
      const duePeriods = Math.floor(diff / pDays);
      const adv = duePeriods * pDays;
      const suffix = pL.timeSuffix ? ` ${pL.timeSuffix}` : '';
      let nextTime = lastRaw;
      if (pL.format === 'day') {
        nextTime = `${pL.dayPrefix || ''}第${pL.days + adv}${pL.dayUnit || '天'}${suffix}`;
      } else {
        const ymd = daysToYmd(pL.days + adv);
        if (pL.format === 'iso') nextTime = `${String(ymd.year).padStart(pL.yearWidth || 4, '0')}-${String(ymd.month).padStart(2, '0')}-${String(ymd.day).padStart(2, '0')}${suffix}`;
        else if (pL.format === 'cn') nextTime = `${ymd.year}年${ymd.month}月${ymd.day}日${suffix}`;
        else nextTime = `${pL.era || ''}${pL.eraYearPrefix || ''}${ymd.year}年${ymd.month}月${ymd.day}日${suffix}`;
      }
      return { ok: true, reason: 'due', duePeriods, totalIncome: duePeriods * inc, daysElapsed: diff, remainderDays: diff - adv, incomeCurrency: curId, periodIncome: inc, periodDays: pDays, lastSettledTime: lastRaw, nextSettledTime: nextTime, needsTimeAnchor: false, anchorTime: '' };
    };
    return {
      KS_ECONOMY_BENCHMARK: FALLBACK_ECON_BENCHMARK,
      KS_ECONOMY_MAX_BALANCE: MAX_BAL,
      normalizeDecimalCredit: normDec,
      formatCreditDisplay: fmtDec,
      formatCurrencyAmount: fmtAmt,
      listAllCurrencies: listAll,
      getCurrencyRate: getRate,
      convertToCredits: toCredits,
      computePortfolioCredits: computePortfolio,
      previewCurrencyExchange: previewExchange,
      computeExchangeQuote: previewExchange,
      computeLegacyCreditCashout: legacyCashout,
      parseGameTimeDays: parseTime,
      computeDueAssetIncome: computeDue,
    };
  }

  let fallbackEconomyHelperInstance = null;
  function resolveEconomyHelper() {
    if (
      typeof normalizeDecimalCredit === 'function'
      && typeof formatCreditDisplay === 'function'
      && typeof previewCurrencyExchange === 'function'
      && typeof computeDueAssetIncome === 'function'
    ) {
      const fb = () => {
        if (!fallbackEconomyHelperInstance) fallbackEconomyHelperInstance = createFallbackEconomyHelper();
        return fallbackEconomyHelperInstance;
      };
      return {
        KS_ECONOMY_BENCHMARK: typeof KS_ECONOMY_BENCHMARK !== 'undefined' ? KS_ECONOMY_BENCHMARK : FALLBACK_ECON_BENCHMARK,
        KS_ECONOMY_MAX_BALANCE: typeof KS_ECONOMY_MAX_BALANCE !== 'undefined' ? KS_ECONOMY_MAX_BALANCE : 999999999,
        normalizeDecimalCredit,
        formatCreditDisplay,
        formatCurrencyAmount: typeof formatCurrencyAmount === 'function' ? formatCurrencyAmount : fb().formatCurrencyAmount,
        listAllCurrencies: typeof listAllCurrencies === 'function' ? listAllCurrencies : fb().listAllCurrencies,
        getCurrencyRate: typeof getCurrencyRate === 'function' ? getCurrencyRate : fb().getCurrencyRate,
        convertToCredits: typeof convertToCredits === 'function' ? convertToCredits : fb().convertToCredits,
        computePortfolioCredits: typeof computePortfolioCredits === 'function' ? computePortfolioCredits : fb().computePortfolioCredits,
        previewCurrencyExchange,
        computeExchangeQuote: typeof computeExchangeQuote === 'function' ? computeExchangeQuote : previewCurrencyExchange,
        computeLegacyCreditCashout: typeof computeLegacyCreditCashout === 'function' ? computeLegacyCreditCashout : fb().computeLegacyCreditCashout,
        parseGameTimeDays: typeof parseGameTimeDays === 'function' ? parseGameTimeDays : fb().parseGameTimeDays,
        computeDueAssetIncome,
      };
    }
    if (!fallbackEconomyHelperInstance) fallbackEconomyHelperInstance = createFallbackEconomyHelper();
    return fallbackEconomyHelperInstance;
  }

  function formatGroupedInt(val) {
    const n = Number(val);
    const iv = Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    return iv.toLocaleString('en-US');
  }

  function formatGroupedCredit(val, econ = null) {
    const helper = econ || resolveEconomyHelper();
    return helper.formatCurrencyAmount(
      val,
      { id: 'standard_credit', allowDecimal: true, maxDecimals: 4 },
      { useGrouping: true },
    );
  }

  function appendLedgerEntry(stat, line) {
    const clean = safeText(line).trim();
    if (!stat || typeof stat !== 'object' || !clean) return;
    stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
    const list = Array.isArray(stat.持有._收支账本) ? [...stat.持有._收支账本] : [];
    list.push(clean);
    stat.持有._收支账本 = list.slice(-LEDGER_MAX_ENTRIES);
  }

  function resolveCurrencyDisplayMeta(currencyId, worldCfg = null) {
    const econ = resolveEconomyHelper();
    const activeW = worldCfg || getWorldEntry();
    const all = econ.listAllCurrencies(REG, activeW?.id);
    const id = safeText(currencyId).trim();
    if (!id || id === 'primary' || id === '金钱') {
      return all.find(c => c.id === 'primary') || { id: 'primary', name: getWorldCurrencyConfig(activeW?.id).primaryName, symbol: getWorldCurrencyConfig(activeW?.id).primarySymbol, allowDecimal: false };
    }
    if (id === 'standard_credit' || id === '标准信用点') {
      return all.find(c => c.isStandardCredit) || { id: 'standard_credit', name: '标准信用点', symbol: '◈', allowDecimal: true };
    }
    return all.find(c => c.id === id || c.name === id) || { id, name: id, symbol: '', allowDecimal: false };
  }

  function settleDueAssetIncomesInPlace(statData, options = {}) {
    const target = statData && typeof statData === 'object' ? statData : null;
    if (!target) return { changed: false, settledCount: 0, settledItems: [], anchoredItems: [], totalsByCurrency: {} };
    const holding = target.持有 && typeof target.持有 === 'object' ? target.持有 : null;
    if (!holding) return { changed: false, settledCount: 0, settledItems: [], anchoredItems: [], totalsByCurrency: {} };
    const assetsMap = holding.资产 && typeof holding.资产 === 'object' && !Array.isArray(holding.资产)
      ? holding.资产
      : (holding.不动产资产 && typeof holding.不动产资产 === 'object' && !Array.isArray(holding.不动产资产) ? holding.不动产资产 : null);
    if (!assetsMap) return { changed: false, settledCount: 0, settledItems: [], anchoredItems: [], totalsByCurrency: {} };

    const econ = resolveEconomyHelper();
    const worldCfg = getWorldEntry(target.世界?.作品ID);
    const currentTime = safeText(target.世界?.时间点 || '').trim();
    const curParsed = currentTime ? econ.parseGameTimeDays(currentTime) : null;
    const settledItems = [];
    const anchoredItems = [];
    const totalsByCurrency = {};
    let changed = false;

    Object.entries(assetsMap).forEach(([assetKey, asset]) => {
      if (!isSafeKey(assetKey) || !asset || typeof asset !== 'object' || Array.isArray(asset)) return;
      const due = econ.computeDueAssetIncome(asset, currentTime);
      const status = safeText(asset.状态).trim();
      const isOperating = status === '正常营业' || status === '正常';
      const periodInc = Math.max(0, Math.round(Number(asset.周期收益) || 0));
      const periodDays = Math.max(0, Math.round(Number(asset.收益周期天数) || 0));
      const lastRaw = safeText(asset.上次结算时间).trim();
      const lastParsed = lastRaw ? econ.parseGameTimeDays(lastRaw) : null;

      // S31-P0-ASSET-TIME-ANCHOR: Anchor unparseable / mismatched-calendar 上次结算时间 to parseable baseline WITHOUT premature payout!
      // Trust economy-helper.js explicit boolean needsTimeAnchor (preserves Era↔ISO comparability); fall back only if absent.
      const hasExplicitAnchorFlag = typeof due?.needsTimeAnchor === 'boolean';
      const explicitAnchor = due?.needsTimeAnchor === true;
      const fallbackAnchor = Boolean(
        !hasExplicitAnchorFlag
        && !(due?.duePeriods >= 1)
        && isOperating
        && periodInc > 0
        && periodDays > 0
        && curParsed
        && (!lastParsed || lastParsed.calendar !== curParsed.calendar),
      );
      if (explicitAnchor || fallbackAnchor) {
        const anchorTarget = safeText(options.fallbackAnchorTime || due?.anchorTime || currentTime).trim();
        if (anchorTarget && anchorTarget !== lastRaw) {
          asset.上次结算时间 = anchorTarget;
          anchoredItems.push({
            assetKey,
            assetName: safeText(asset.显示名 || assetKey).trim(),
            anchorTime: anchorTarget,
          });
          changed = true;
        }
        return;
      }

      if (!due || due.duePeriods < 1 || !(due.totalIncome > 0)) return;

      const curMeta = resolveCurrencyDisplayMeta(due.incomeCurrency, worldCfg);
      const isStd = curMeta.isStandardCredit || curMeta.id === 'standard_credit';
      const isPrimary = curMeta.id === 'primary';
      if (isStd) {
        holding.标准信用点 = econ.normalizeDecimalCredit((Number(holding.标准信用点) || 0) + due.totalIncome);
      } else if (isPrimary) {
        holding.金钱 = Math.min(999999999, Math.max(0, Math.round((Number(holding.金钱) || 0) + due.totalIncome)));
      } else if (isSafeKey(curMeta.id)) {
        holding.多币种 = holding.多币种 && typeof holding.多币种 === 'object' ? holding.多币种 : {};
        holding.多币种[curMeta.id] = Math.min(999999999, Math.max(0, Math.round((Number(holding.多币种[curMeta.id]) || 0) + due.totalIncome)));
      }

      asset.上次结算时间 = due.nextSettledTime;
      asset.累计收益 = Math.min(999999999, Math.max(0, Math.round((Number(asset.累计收益) || 0) + due.totalIncome)));

      const assetName = safeText(asset.显示名 || assetKey).trim();
      const amtText = econ.formatCurrencyAmount(due.totalIncome, curMeta);
      const unitLabel = isStd ? '◈' : curMeta.name;
      appendLedgerEntry(target, `[资产收益] ${assetName} +${amtText} ${unitLabel}（${due.duePeriods}周期，结至 ${due.nextSettledTime}）`);

      const curBucketKey = isStd ? 'standard_credit' : curMeta.id;
      totalsByCurrency[curBucketKey] = isStd
        ? econ.normalizeDecimalCredit((totalsByCurrency[curBucketKey] || 0) + due.totalIncome)
        : (totalsByCurrency[curBucketKey] || 0) + due.totalIncome;

      settledItems.push({
        assetKey,
        assetName,
        duePeriods: due.duePeriods,
        totalIncome: due.totalIncome,
        incomeCurrency: curBucketKey,
        currencyName: curMeta.name,
        nextSettledTime: due.nextSettledTime,
      });
      changed = true;
    });

    return {
      changed,
      settledCount: settledItems.length,
      settledItems,
      anchoredItems,
      totalsByCurrency,
    };
  }

  async function settleDueAssetIncomes(options = {}) {
    let report = null;
    const res = await commitMvuChanges(stat => {
      report = settleDueAssetIncomesInPlace(stat, options);
      return report.changed;
    }, { source: options.source || 'asset-income-settle' });
    const finalStat = res?.data?.stat_data || currentState();
    if (report?.changed) {
      refreshStatusBars(finalStat);
    }
    return {
      ok: true,
      changed: Boolean(report?.changed),
      settledCount: report?.settledCount || 0,
      settledItems: report?.settledItems || [],
      anchoredItems: report?.anchoredItems || [],
      totalsByCurrency: report?.totalsByCurrency || {},
      statData: finalStat,
    };
  }

  async function toggleAssetStatus(assetKey, nextStatus = '') {
    const key = safeText(assetKey).trim();
    if (!isSafeKey(key)) return { ok: false, reason: '无效资产键名' };
    let appliedStatus = '';
    let found = false;
    const res = await commitMvuChanges(stat => {
      const holding = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : null;
      const assetsMap = holding?.资产 && typeof holding.资产 === 'object'
        ? holding.资产
        : (holding?.不动产资产 && typeof holding.不动产资产 === 'object' ? holding.不动产资产 : null);
      if (!assetsMap || !assetsMap[key] || typeof assetsMap[key] !== 'object') return false;
      found = true;
      const asset = assetsMap[key];
      const curStatus = safeText(asset.状态).trim();
      const targetStatus = safeText(nextStatus).trim()
        || ((curStatus === '正常营业' || curStatus === '正常') ? '停业修缮' : '正常营业');
      asset.状态 = targetStatus;
      if ((targetStatus === '正常营业' || targetStatus === '正常') && !safeText(asset.上次结算时间).trim()) {
        const nowStr = safeText(stat.世界?.时间点 || '').trim();
        if (nowStr) asset.上次结算时间 = nowStr;
      }
      appliedStatus = targetStatus;
      return true;
    }, { source: 'toggle-asset-status' });
    if (!found) return { ok: false, reason: '未找到目标资产' };
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, assetKey: key, status: appliedStatus, statData: res?.data?.stat_data || null };
  }

  async function exchangeCurrencies({
    fromCurrencyId,
    toCurrencyId,
    inputAmount,
    source = 'currency-exchange',
  } = {}) {
    const econ = resolveEconomyHelper();
    const maxBal = Number(econ.KS_ECONOMY_MAX_BALANCE) || 999999999;
    let preview = null;
    let ledgerLine = '';
    let failReason = '';
    const res = await commitMvuChanges(stat => {
      stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
      stat.持有.多币种 = stat.持有.多币种 && typeof stat.持有.多币种 === 'object' ? stat.持有.多币种 : {};
      const worldCfg = getWorldEntry(stat.世界?.作品ID);
      const fromMeta = resolveCurrencyDisplayMeta(fromCurrencyId, worldCfg);
      const toMeta = resolveCurrencyDisplayMeta(toCurrencyId, worldCfg);
      const fromId = fromMeta?.id || safeText(fromCurrencyId).trim();
      const toId = toMeta?.id || safeText(toCurrencyId).trim();

      const readBalance = (meta, id) => {
        if (meta?.isStandardCredit || id === 'standard_credit') {
          return econ.normalizeDecimalCredit(stat.持有.标准信用点 || 0);
        }
        if (id === 'primary' || id === '金钱') {
          return Math.max(0, Math.round(Number(stat.持有.金钱) || 0));
        }
        if (isSafeKey(id)) {
          return Math.max(0, Math.round(Number(stat.持有.多币种[id]) || 0));
        }
        return 0;
      };

      const availableBalance = readBalance(fromMeta, fromId);
      const targetBalance = readBalance(toMeta, toId);

      preview = econ.previewCurrencyExchange({
        fromCurrencyId,
        toCurrencyId,
        inputAmount,
        worldCfg,
        registry: REG,
        availableBalance,
        targetBalance,
        maxBalance: maxBal,
      });
      if (!preview || !preview.ok) {
        failReason = preview?.error || '换汇失败';
        return false;
      }

      // 1. Atomic debit from source currency (Plan B GCD keeps remainder in source; zero changeCredits resurrection!)
      const srcDef = preview.fromCurrency;
      if (srcDef.isStandardCredit || srcDef.id === 'standard_credit') {
        stat.持有.标准信用点 = econ.normalizeDecimalCredit(Math.max(0, availableBalance - preview.actualDebit));
      } else if (srcDef.id === 'primary') {
        stat.持有.金钱 = Math.max(0, Math.round(availableBalance - preview.actualDebit));
      } else if (isSafeKey(srcDef.id)) {
        stat.持有.多币种[srcDef.id] = Math.max(0, Math.round(availableBalance - preview.actualDebit));
      }

      // 2. Atomic credit to target currency (already ceiling-guarded by targetBalance + maxBalance)
      const dstDef = preview.toCurrency;
      if (dstDef.isStandardCredit || dstDef.id === 'standard_credit') {
        stat.持有.标准信用点 = econ.normalizeDecimalCredit(Math.min(maxBal, (Number(stat.持有.标准信用点) || 0) + preview.outputAmount));
      } else if (dstDef.id === 'primary') {
        stat.持有.金钱 = Math.min(maxBal, Math.max(0, Math.round((Number(stat.持有.金钱) || 0) + preview.outputAmount)));
      } else if (isSafeKey(dstDef.id)) {
        stat.持有.多币种[dstDef.id] = Math.min(maxBal, Math.max(0, Math.round((Number(stat.持有.多币种[dstDef.id]) || 0) + preview.outputAmount)));
      }

      // 3. Ledger record (cap 60)
      ledgerLine = preview.ledgerLine || `[换汇] ${preview.actualDebit} ${srcDef.name} -> ${preview.outputAmount} ${dstDef.name}`;
      appendLedgerEntry(stat, ledgerLine);
      return true;
    }, { source });

    if (failReason || !preview?.ok) {
      return { ok: false, error: failReason || '换汇失败', preview, ledgerLine: '' };
    }
    const finalStat = res?.data?.stat_data || currentState();
    refreshStatusBars(finalStat);
    return { ok: true, preview, ledgerLine, statData: finalStat };
  }

  async function cashoutLegacyCredits({ source = 'legacy-credit-cashout' } = {}) {
    const econ = resolveEconomyHelper();
    const maxBal = Number(econ.KS_ECONOMY_MAX_BALANCE) || 999999999;
    let quote = null;
    let ledgerLine = '';
    let failReason = '';
    let primaryName = '';

    const res = await commitMvuChanges(stat => {
      stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
      const worldCfg = getWorldEntry(stat.世界?.作品ID);
      const primaryMeta = resolveCurrencyDisplayMeta('primary', worldCfg);
      primaryName = primaryMeta?.name || getPrimaryCurrencyName(stat);
      const primaryRate = econ.getCurrencyRate('primary', worldCfg, REG);
      const legacyCredits = econ.normalizeDecimalCredit(stat.持有.标准信用点 || 0);
      const currentPrimary = Math.max(0, Math.round(Number(stat.持有.金钱) || 0));

      quote = econ.computeLegacyCreditCashout(legacyCredits, primaryRate, {
        targetBalance: currentPrimary,
        maxBalance: maxBal,
      });
      if (!quote || !quote.ok) {
        failReason = quote?.error || '折现失败';
        return false;
      }

      stat.持有.标准信用点 = 0;
      stat.持有.金钱 = Math.min(maxBal, Math.max(0, Math.round(currentPrimary + quote.outputPrimary)));
      const bonusNote = quote.roundedUpBonusCredits > 0 ? '（尾数已向上取整清零）' : '';
      ledgerLine = `[折现] 旧版留存信用点 ${econ.formatCreditDisplay(quote.inputCredits)} ◈ -> +${formatGroupedInt(quote.outputPrimary)} ${primaryName}${bonusNote}`;
      appendLedgerEntry(stat, ledgerLine);
      return true;
    }, { source });

    if (failReason || !quote?.ok) {
      return { ok: false, error: failReason || '折现失败', quote, ledgerLine: '' };
    }
    const finalStat = res?.data?.stat_data || currentState();
    refreshStatusBars(finalStat);
    return { ok: true, quote, primaryName, ledgerLine, statData: finalStat };
  }

  function buildGiftCandidateRoles(statData = null) {
    const state = statData || currentState();
    const excludedSet = new Set(getExcludedCharacterIds(state));
    const activeWorkId = safeText(state?.世界?.作品ID || getWorldEntry().id).trim();
    const playedProtagId = state?.世界线?.是否是原著主角 === true
      ? safeText(state?.世界线?.扮演原著主角ID || '').trim()
      : '';
    const list = [];
    const seen = new Set();

    const pushCandidate = (charId, inState, present) => {
      if (!isSafeKey(charId) || seen.has(charId) || excludedSet.has(charId)) return;
      if (playedProtagId && charId === playedProtagId) return;
      seen.add(charId);
      const profile = parsedCharactersById.get(charId) || null;
      const displayName = resolveConsoleMaskedDisplayName(charId, profile, state);
      list.push({
        id: charId,
        displayName: displayName || charId,
        inState: Boolean(inState),
        present: Boolean(present),
      });
    };

    Object.entries(state?.角色状态 || {}).forEach(([charId, rec]) => {
      if (!rec || typeof rec !== 'object' || isUnavailableRoleRecord(rec)) return;
      pushCandidate(charId, true, rec.当前在场 === true);
    });
    Object.values(REG.characters || {}).forEach(regChar => {
      if (!regChar?.id) return;
      const charWorkId = safeText(regChar.worldId || regChar.workId || '').trim();
      if (activeWorkId && charWorkId && charWorkId !== activeWorkId) return;
      const activeCh = Math.max(1, Math.round(Number(state?.世界?.章节号) || 1));
      const deadCh = parsePositiveChapterNum(regChar.deadFromChapter);
      if (isMainlineSpoilerGuarded(state) && deadCh > 0 && activeCh >= deadCh) {
        return;
      }
      const firstVisCh = parsePositiveChapterNum(regChar.firstVisibleChapter);
      if (isMainlineSpoilerGuarded(state) && firstVisCh > 0 && firstVisCh > activeCh) {
        return;
      }
      pushCandidate(regChar.id, false, false);
    });

    list.sort((a, b) => (
      Number(b.present) - Number(a.present)
      || Number(b.inState) - Number(a.inState)
      || a.displayName.localeCompare(b.displayName, 'zh-CN')
    ));
    return list;
  }

  async function giftInventoryItemToRole({
    itemKey,
    bucket = '',
    targetRoleId = '',
    targetId = '',
    quantity = 1,
    note = '',
    source = 'gift-item',
  } = {}) {
    const key = safeText(itemKey).trim();
    const roleId = safeText(targetRoleId || targetId).trim();
    const qty = Math.floor(Number(quantity) || 0);
    const cleanNote = safeText(note).trim().slice(0, 120);
    if (!isSafeKey(key)) return { ok: false, error: '无效物品键名' };
    if (!isSafeKey(roleId)) return { ok: false, error: '请选择有效的赠予对象' };
    if (!Number.isFinite(qty) || qty < 1) return { ok: false, error: '赠予数量至少为 1' };

    let failReason = '';
    let resultInfo = null;
    const res = await commitMvuChanges(stat => {
      const excluded = new Set(getExcludedCharacterIds(stat));
      if (excluded.has(roleId)) {
        failReason = '该角色已从当前世界线剔除，无法赠予';
        return false;
      }

      const allowedBuckets = bucket && ['背包', '素材', '装备'].includes(bucket) ? [bucket] : ['背包', '素材'];
      let foundBucket = '';
      let sourceMap = null;
      stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
      for (const b of allowedBuckets) {
        const m = stat.持有[b];
        if (m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, key)) {
          foundBucket = b;
          sourceMap = m;
          break;
        }
      }
      if (!sourceMap) {
        failReason = '在玩家背包或素材中未找到该物品';
        return false;
      }

      const rawItem = sourceMap[key];
      const isObj = rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem);
      const availQty = isObj ? Math.max(1, Math.floor(Number(rawItem.数量 ?? 1))) : 1;
      if (qty > availQty) {
        failReason = `库存不足（当前仅持有 ×${availQty}）`;
        return false;
      }

      const itemDisplayName = isObj ? safeText(rawItem.显示名 || rawItem.名称 || key).trim() : key;
      const giftPayload = isObj
        ? {
            ...cloneJson(rawItem),
            显示名: itemDisplayName,
            数量: qty,
            已装备: false,
            标星: false,
            来源: '玩家赠予',
          }
        : {
            显示名: itemDisplayName,
            数量: qty,
            位置: '随身',
            描述: safeText(rawItem || ''),
            品质: '普通',
            类型: foundBucket === '素材' ? '素材' : '物品',
            标签: ['赠礼'],
            效果: {},
            估值: 0,
            已装备: false,
            标星: false,
            来源: '玩家赠予',
            剧情关键: false,
          };

      // 1. Deduct from player bucket (auto-remove when quantity drops to 0)
      if (availQty <= qty) {
        delete sourceMap[key];
      } else if (isObj) {
        rawItem.数量 = availQty - qty;
      }

      // 2. Merge into target role's 角色状态[roleId].背包[destBucket][key]
      stat.角色状态 = stat.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
      const profile = parsedCharactersById.get(roleId) || null;
      const regChar = REG.characters?.[roleId] || null;
      const targetDisplayName = resolveConsoleMaskedDisplayName(roleId, profile, stat) || roleId;
      if (!stat.角色状态[roleId] || typeof stat.角色状态[roleId] !== 'object') {
        const initAff = Number.isFinite(Number(regChar?.initialAffection)) ? Number(regChar.initialAffection) : 0;
        const initTrust = Number.isFinite(Number(regChar?.initialTrust)) ? Number(regChar.initialTrust) : 0;
        const affStage = affectionStageFor(initAff);
        stat.角色状态[roleId] = {
          显示名: targetDisplayName,
          代号: sanitizeDisplayText(regChar?.publicCodename || profile?.publicCodename || regChar?.codename || ''),
          性别: safeText(regChar?.gender || profile?.gender || '未知'),
          身份标签: sanitizeDisplayText(regChar?.publicIdentityTag || profile?.publicIdentityTag || '同伴'),
          阵营: sanitizeDisplayText(regChar?.faction || profile?.faction || ''),
          当前在场: false,
          生死状态: '存活',
          好感度: initAff,
          _关系阶段: affStage.name,
          信任度: initTrust,
          _信任阶段: trustStageFor(initTrust).name,
          情欲度: 0,
          _情欲阶段: desireStageFor(0).name,
          当前态度: affStage.attitude,
          初始装备已载入: false,
          背包: { 装备: {}, 背包: {}, 素材: {} },
        };
      }
      const targetRec = stat.角色状态[roleId];
      if (!targetRec.背包 || typeof targetRec.背包 !== 'object' || Array.isArray(targetRec.背包)) {
        targetRec.背包 = { 装备: {}, 背包: {}, 素材: {} };
      }
      const destBucket = foundBucket === '素材' ? '素材' : (foundBucket === '装备' ? '装备' : '背包');
      if (!targetRec.背包[destBucket] || typeof targetRec.背包[destBucket] !== 'object') {
        targetRec.背包[destBucket] = {};
      }
      const existingTargetItem = targetRec.背包[destBucket][key];
      if (existingTargetItem && typeof existingTargetItem === 'object' && !Array.isArray(existingTargetItem)) {
        existingTargetItem.数量 = Math.min(99999, Math.max(1, Math.floor(Number(existingTargetItem.数量 ?? 1))) + qty);
      } else {
        targetRec.背包[destBucket][key] = giftPayload;
      }

      // 3. Append [赠礼] ledger entry (cap 60)
      const noteSuffix = cleanNote ? `（${cleanNote}）` : '';
      const ledgerLine = `[赠礼] 赠予 ${targetDisplayName} ${itemDisplayName}×${qty}${noteSuffix}`;
      appendLedgerEntry(stat, ledgerLine);

      // 4. Push 终端同步::gift_<slug>_<ts> into 剧情状态.待处理事件 so 0008 injects it next turn!
      stat.剧情状态 = stat.剧情状态 && typeof stat.剧情状态 === 'object' ? stat.剧情状态 : {};
      if (!stat.剧情状态.待处理事件 || typeof stat.剧情状态.待处理事件 !== 'object' || Array.isArray(stat.剧情状态.待处理事件)) {
        stat.剧情状态.待处理事件 = {};
      }
      const slug = safeText(roleId).replace(/[^A-Za-z0-9_-]/g, '').slice(-18).toLowerCase() || 'role';
      const eventKey = `${PENDING_SYNC_PREFIX}gift_${slug}_${Date.now()}`;
      stat.剧情状态.待处理事件[eventKey] = `[赠礼] 玩家赠予 ${targetDisplayName}「${itemDisplayName}」×${qty}${noteSuffix}，请在下一轮正文中自然演出对方收到礼物时的反应与好感变化。`;
      const syncKeys = Object.keys(stat.剧情状态.待处理事件).filter(k => k.startsWith(PENDING_SYNC_PREFIX));
      if (syncKeys.length > 6) {
        syncKeys.slice(0, syncKeys.length - 6).forEach(oldKey => {
          delete stat.剧情状态.待处理事件[oldKey];
        });
      }

      resultInfo = {
        itemKey: key,
        itemName: itemDisplayName,
        bucket: foundBucket,
        destBucket,
        targetRoleId: roleId,
        targetDisplayName,
        quantity: qty,
        remainingQty: Math.max(0, availQty - qty),
        note: cleanNote,
        ledgerLine,
        eventKey,
      };
      return true;
    }, { source });

    if (failReason || !resultInfo) {
      return { ok: false, error: failReason || '赠予失败' };
    }
    const finalStat = res?.data?.stat_data || currentState();
    refreshStatusBars(finalStat);
    return { ok: true, ...resultInfo, statData: finalStat };
  }

  function openGiftItemModal({ bucket = '背包', itemKey = '', sourceRoot = null } = {}) {
    if (destroyed) return null;
    if (sourceRoot && isHistoricalFloor(sourceRoot)) {
      showToast('info', '历史楼层只读，请前往最新楼层赠予物品。');
      return null;
    }
    const key = safeText(itemKey).trim();
    if (!key) return null;
    const state = currentState();
    const map = state?.持有?.[bucket] && typeof state.持有[bucket] === 'object' ? state.持有[bucket] : {};
    const rawItem = map[key];
    if (!rawItem) {
      showToast('error', '未在当前背包中找到该物品');
      return null;
    }
    const isObj = rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem);
    const itemName = isObj ? safeText(rawItem.显示名 || rawItem.名称 || key).trim() : key;
    const maxQty = isObj ? Math.max(1, Math.floor(Number(rawItem.数量 ?? 1))) : 1;
    const candidates = buildGiftCandidateRoles(state);

    return openOverlay('赠予物品给角色', `${itemName}（当前持有 ×${maxQty}）`, body => {
      if (!candidates.length) {
        body.appendChild(el('div', { className: 'ks-empty', text: '当前没有可赠予的角色' }));
        return;
      }
      const roleSelect = el('select', {
        className: 'ks-select',
        dataset: { ksGiftTarget: '1' },
        attrs: { 'aria-label': '选择赠予对象' },
      }, candidates.map(c => el('option', {
        value: c.id,
        text: `${c.displayName}${c.present ? '（在场）' : (c.inState ? '（已结识）' : '（传讯送达）')}`,
      })));

      const qtyInput = el('input', {
        type: 'number',
        className: 'ks-input',
        value: '1',
        dataset: { ksGiftQty: '1' },
        attrs: { min: '1', max: String(maxQty), step: '1', 'aria-label': '赠予数量' },
      });

      const noteInput = el('input', {
        type: 'text',
        className: 'ks-input',
        placeholder: '附上一句简短赠礼附言（可选）',
        dataset: { ksGiftNote: '1' },
        attrs: { maxlength: '120', 'aria-label': '赠礼附言' },
      });

      const errEl = el('div', { className: 'ks-error-text', hidden: true });
      const confirmBtn = el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-sm ks-btn-primary',
        text: '确认赠予',
        dataset: { ksGiftConfirm: '1' },
      });

      const submit = withButtonLock(confirmBtn, async () => {
        if (sourceRoot && isHistoricalFloor(sourceRoot)) {
          errEl.textContent = '历史楼层只读，请前往最新楼层操作。';
          errEl.hidden = false;
          return;
        }
        errEl.hidden = true;
        const res = await giftInventoryItemToRole({
          itemKey: key,
          bucket,
          targetRoleId: roleSelect.value,
          quantity: Number(qtyInput.value),
          note: noteInput.value,
        });
        if (!res.ok) {
          errEl.textContent = res.error || '赠予失败';
          errEl.hidden = false;
          return;
        }
        closeOverlay();
        showToast('success', `已将 ${res.itemName}×${res.quantity} 赠予 ${res.targetDisplayName}`);
      });
      confirmBtn.addEventListener('click', submit);

      body.appendChild(el('div', { className: 'ks-section-box', dataset: { ksGiftDialog: '1' } }, [
        el('h4', { text: '赠予对象' }),
        roleSelect,
        el('h4', { text: `数量（1 ~ ${maxQty}）` }),
        qtyInput,
        el('h4', { text: '赠礼附言' }),
        noteInput,
        el('div', { className: 'ks-hint-text', text: '确认后将扣减背包库存、送入对方随身背包，并自动记录账本与同步至下一轮剧情。' }),
        errEl,
        el('div', { className: 'ks-btn-row' }, [
          el('button', { type: 'button', className: 'ks-btn ks-btn-sm', text: '取消', on: { click: closeOverlay } }),
          confirmBtn,
        ]),
      ]));
    });
  }

  function renderRootPortfolioSummary(root, state) {
    const boxes = queryAll(root, '[data-field="portfolioSummary"]');
    if (!boxes.length) return;
    const econ = resolveEconomyHelper();
    const worldCfg = getWorldEntry(state?.世界?.作品ID);
    const portfolio = econ.computePortfolioCredits(state, worldCfg, REG);
    // Stage v0.3.4 Plan B: strictly exclude cross_beacon (gacha tickets) from cash & total net worth!
    const cashCredits = portfolio.cashCredits !== undefined
      ? portfolio.cashCredits
      : (portfolio.liquidWithoutBeaconCredits !== undefined
        ? portfolio.liquidWithoutBeaconCredits
        : econ.normalizeDecimalCredit(
          (portfolio.primaryCredits ?? 0)
          + (portfolio.legacyStandardCredits ?? portfolio.standardCredits ?? 0)
          + (portfolio.specialWithoutBeaconCredits ?? Math.max(0, (portfolio.specialCredits ?? 0) - (portfolio.crossBeaconCredits ?? 0))),
        ));
    const assetsVal = portfolio.assetsCredits ?? 0;
    const total = econ.normalizeDecimalCredit(cashCredits + assetsVal);

    boxes.forEach(box => {
      clearNode(box);
      appendChildren(box, [
        el('span', { text: '总身家估值' }),
        el('strong', { text: `≈ ${formatGroupedCredit(total, econ)} ◈` }),
        el('span', { text: `可用资金 ${formatGroupedCredit(cashCredits, econ)} ◈` }),
        el('span', { text: `固定资产 ${formatGroupedCredit(assetsVal, econ)} ◈` }),
        el('span', { className: 'ks-muted', text: '不含抽卡券 · 1 ◈ ≈ 1 元标尺' }),
      ]);
    });
  }

  function renderRootPlayerAssets(root, state, readOnly) {
    const worldCfg = getWorldEntry(state?.世界?.作品ID);
    const assetCfg = worldCfg?.assetPageConfig && typeof worldCfg.assetPageConfig === 'object'
      ? worldCfg.assetPageConfig
      : { title: '名下资产与经营', subtitle: '名下不动产、商铺股权与载具台账', categories: [] };
    const holdings = state?.持有 || {};
    const assetsMap = holdings.资产 && typeof holdings.资产 === 'object' && !Array.isArray(holdings.资产)
      ? holdings.资产
      : (holdings.不动产资产 && typeof holdings.不动产资产 === 'object' && !Array.isArray(holdings.不动产资产) ? holdings.不动产资产 : {});
    const curCfg = getWorldCurrencyConfig(worldCfg?.id);
    const econ = resolveEconomyHelper();
    const worldTime = safeText(state?.世界?.时间点 || '').trim();

    setFieldText(root, 'assetsSectionTitle', safeText(assetCfg.title || '名下资产与经营'));
    queryAll(root, '[data-field="assetsSectionSubtitle"]').forEach(node => {
      const sub = safeText(assetCfg.subtitle || '').trim();
      node.textContent = sub;
      node.hidden = !sub;
    });

    const entries = Object.entries(assetsMap).filter(([k, v]) => isSafeKey(k) && v && typeof v === 'object' && !Array.isArray(v));
    const dueSummary = [];
    const dueMap = new Map();
    entries.forEach(([key, asset]) => {
      const due = econ.computeDueAssetIncome(asset, worldTime);
      if (due && due.duePeriods >= 1 && due.totalIncome > 0) {
        dueMap.set(key, due);
        const curMeta = resolveCurrencyDisplayMeta(due.incomeCurrency, worldCfg);
        const unit = curMeta.isStandardCredit ? '◈' : curMeta.name;
        dueSummary.push(`${safeText(asset.显示名 || key)} +${econ.formatCurrencyAmount(due.totalIncome, curMeta)} ${unit}`);
      }
    });

    queryAll(root, '[data-ks-action="settle-assets"], [data-ks-status-action="settle-assets"]').forEach(btn => {
      const hasDue = dueSummary.length > 0;
      btn.hidden = !hasDue || readOnly;
      btn.disabled = !hasDue || readOnly;
      btn.setAttribute?.('aria-disabled', (!hasDue || readOnly) ? 'true' : 'false');
      if (hasDue) btn.textContent = `领取到期收益 (${dueSummary.length})`;
    });
    queryAll(root, '[data-field="assetsDueBanner"]').forEach(banner => {
      if (!dueSummary.length || readOnly) {
        banner.textContent = '';
        banner.hidden = true;
      } else {
        banner.textContent = `待领取周期收益：${dueSummary.join('；')}`;
        banner.hidden = false;
      }
    });

    const groupContainers = queryAll(root, '[data-field="assetGroups"]');
    if (!groupContainers.length) return;

    const configuredCats = Array.isArray(assetCfg.categories) ? assetCfg.categories.map(c => safeText(c).trim()).filter(Boolean) : [];
    const grouped = new Map();
    configuredCats.forEach(c => grouped.set(c, []));
    entries.forEach(([key, asset]) => {
      const cat = safeText(asset.资产分类 || asset.类型 || configuredCats[0] || '其他资产').trim() || '其他资产';
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push([key, asset]);
    });

    groupContainers.forEach(box => {
      clearNode(box);
      const secNode = findAncestor(box, n => readDataAttr(n, 'data-ks-assets-section', 'ksAssetsSection') === '1');
      if (secNode) writeDataAttr(secNode, 'data-ks-empty', 'ksEmpty', entries.length ? 'false' : 'true');
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty-compact', text: '尚未购置或配置名下资产' }));
        return;
      }
      grouped.forEach((items, catName) => {
        if (!items.length) return;
        const groupEl = el('div', { className: 'ks-asset-group', dataset: { ksAssetCategory: catName } }, [
          el('div', { className: 'ks-asset-group-title', text: `${catName} (${items.length})` }),
        ]);
        items.forEach(([key, asset]) => {
          const displayName = safeText(asset.显示名 || asset.名称 || key).trim();
          const quality = safeText(asset.品质 || '').trim();
          const status = safeText(asset.状态 || '正常').trim();
          const isOperating = status === '正常营业' || status === '正常';
          const location = safeText(asset.位置 || '').trim();
          const desc = safeText(asset.描述 || '').trim();
          const val = Math.max(0, Math.round(Number(asset.估值) || 0));
          const valCredits = econ.convertToCredits(val, asset.估值币种 || 'primary', worldCfg, REG);
          const periodIncome = Math.max(0, Math.round(Number(asset.周期收益) || 0));
          const periodDays = Math.max(1, Math.round(Number(asset.收益周期天数) || 7));
          const cumIncome = Math.max(0, Math.round(Number(asset.累计收益) || 0));
          const incMeta = resolveCurrencyDisplayMeta(asset.收益币种 || 'primary', worldCfg);
          const incUnit = incMeta.isStandardCredit ? '◈' : incMeta.name;
          const due = dueMap.get(key) || null;

          const metaParts = [];
          if (location) metaParts.push(el('span', { className: 'ks-asset-meta-item', text: `位置：${location}` }));
          if (val > 0) metaParts.push(el('span', { className: 'ks-asset-meta-item', text: `估值：${formatGroupedInt(val)} ${curCfg.primaryName}（≈ ${formatGroupedCredit(valCredits, econ)} ◈）` }));
          if (periodIncome > 0) {
            metaParts.push(el('span', { className: 'ks-asset-meta-item', text: `周期收益：每 ${periodDays} 天 +${econ.formatCurrencyAmount(periodIncome, incMeta, { useGrouping: true })} ${incUnit}` }));
          }
          if (cumIncome > 0 || periodIncome > 0) {
            metaParts.push(el('span', { className: 'ks-asset-meta-item', text: `累计收益：${econ.formatCurrencyAmount(cumIncome, incMeta, { useGrouping: true })} ${incUnit}` }));
          }

          // P1-UX-31-01: Only show operating toggle (暂停营业/恢复营业) for income-bearing or explicitly operating/closed business assets!
          const showOperatingToggle = periodIncome > 0 || status === '正常营业' || status === '停业修缮';
          let toggleBtn = null;
          if (showOperatingToggle) {
            toggleBtn = el('button', {
              type: 'button',
              className: 'ks-asset-toggle-btn',
              text: isOperating ? '暂停营业' : '恢复营业',
              title: readOnly ? '历史楼层只读' : (isOperating ? '切换为停业修缮' : '切换为正常营业'),
              disabled: readOnly,
              dataset: { ksAssetAction: 'toggle-status', ksAssetKey: key },
              attrs: {
                'aria-pressed': isOperating ? 'true' : 'false',
                'aria-disabled': readOnly ? 'true' : 'false',
              },
            });
            toggleBtn.addEventListener('click', withButtonLock(toggleBtn, async ev => {
              ev.stopPropagation?.();
              if (isHistoricalFloor(root)) {
                showToast('info', '历史楼层只读，无法变更资产状态。');
                return;
              }
              const nextStatus = isOperating ? '停业修缮' : '正常营业';
              const r = await toggleAssetStatus(key, nextStatus);
              if (r.ok) showToast('success', `${displayName} 已切换为「${r.status}」`);
            }));
          }

          const headChildren = [
            el('strong', { text: quality ? `[${quality}]${displayName}` : displayName }),
            el('span', { className: `ks-tag${isOperating ? ' ks-tag-accent' : ''}`, text: status }),
            due ? el('span', { className: 'ks-tag ks-tag-star', text: `可领 +${econ.formatCurrencyAmount(due.totalIncome, incMeta, { useGrouping: true })}` }) : null,
          ];

          groupEl.appendChild(el('div', {
            className: 'ks-asset-card',
            dataset: { ksAssetKey: key, ksAssetStatus: status },
          }, [
            el('div', { className: 'ks-asset-card-main' }, [
              el('div', { className: 'ks-asset-card-head' }, headChildren),
              metaParts.length ? el('div', { className: 'ks-asset-card-meta' }, metaParts) : null,
              desc ? el('div', { className: 'ks-list-row-desc', text: desc }) : null,
            ]),
            toggleBtn ? el('div', { className: 'ks-asset-card-actions' }, [toggleBtn]) : null,
          ]));
        });
        box.appendChild(groupEl);
      });
    });
  }

  function renderCurrenciesInto(container, state, readOnly = false, opts = {}) {
    if (!container) return;
    clearNode(container);
    const sourceRoot = opts?.sourceRoot || findAncestor(container, n => readDataAttr(n, 'data-ks-status', 'ksStatus') === '1');
    const workId = state?.世界?.作品ID || getWorldEntry().id;
    const worldCfg = getWorldEntry(workId);
    const curCfg = getWorldCurrencyConfig(workId);
    const holdings = state?.持有 || {};
    const econ = resolveEconomyHelper();
    // #715 A#12: Missing 金钱 or cross_beacon keys MUST default to 0 (matching economy-helper.js), NEVER ghost 1500/10!
    const money = Number.isFinite(Number(holdings.金钱)) && Number(holdings.金钱) > 0
      ? Math.round(Number(holdings.金钱))
      : 0;
    const primaryCredits = econ.convertToCredits(money, 'primary', worldCfg, REG);
    const stdCredit = econ.normalizeDecimalCredit(holdings.标准信用点 ?? 0);

    // Stage v0.3.4 Plan B + A-P1-03 + P2-R2-02: Primary currency pill (label already shows currency name; value renders grouped number cleanly!)
    container.appendChild(el('div', { className: 'ks-currency-pill ks-currency-primary', dataset: { ksCurrencyId: 'primary' } }, [
      el('span', { className: 'ks-currency-label', text: curCfg.primaryName }),
      el('strong', { className: 'ks-currency-value', text: formatGroupedInt(money) }),
      el('span', { className: 'ks-currency-ref', text: `≈ ${formatGroupedCredit(primaryCredits, econ)} ◈` }),
      el('button', {
        type: 'button',
        className: 'ks-micro-edit-btn',
        text: '✎',
        title: readOnly ? '历史楼层只读' : `编辑${curCfg.primaryName}`,
        disabled: readOnly,
        dataset: { ksMicroEdit: 'money', ksCurrencyId: '金钱' },
        attrs: { 'aria-disabled': readOnly ? 'true' : 'false' },
        on: {
          click: ev => {
            ev.stopPropagation();
            if (isHistoricalFloor(sourceRoot)) {
              showToast('info', '历史楼层为只读快照，请前往最新楼层编辑。');
              return;
            }
            openMicroEditPopover('money', ev.currentTarget, { currencyId: '金钱', label: curCfg.primaryName, sourceRoot });
          },
        },
      }),
    ]));

    // Stage v0.3.4 Plan B: Hide 标准信用点 completely when === 0; ONLY show gentle legacy-balance pill for legacy saves (> 0)!
    if (stdCredit > 0) {
      container.appendChild(el('div', {
        className: 'ks-currency-pill ks-currency-credit ks-currency-legacy',
        dataset: { ksCurrencyId: 'standard_credit', ksLegacyCredit: '1' },
        title: '旧版留存信用点，可在小手机钱包一键折现为主货币',
      }, [
        el('span', { className: 'ks-currency-label', text: '旧版留存信用点' }),
        el('strong', { className: 'ks-currency-value', text: `${formatGroupedCredit(stdCredit, econ)} ◈` }),
        el('button', {
          type: 'button',
          className: 'ks-micro-edit-btn',
          text: '✎',
          title: readOnly ? '历史楼层只读' : '编辑旧版留存信用点（◈）',
          disabled: readOnly,
          dataset: { ksMicroEdit: 'money', ksCurrencyId: 'standard_credit' },
          attrs: { 'aria-disabled': readOnly ? 'true' : 'false' },
          on: {
            click: ev => {
              ev.stopPropagation();
              if (isHistoricalFloor(sourceRoot)) {
                showToast('info', '历史楼层为只读快照，请前往最新楼层编辑。');
                return;
              }
              openMicroEditPopover('money', ev.currentTarget, { currencyId: 'standard_credit', label: '旧版留存信用点 (◈)', sourceRoot });
            },
          },
        }),
      ]));
    }

    const multi = holdings.多币种 && typeof holdings.多币种 === 'object' ? holdings.多币种 : {};
    const nonBeaconIds = [];
    const seenIds = new Set(['standard_credit', 'cross_beacon']);
    curCfg.specialCurrencies.forEach(c => {
      if (c?.id && !seenIds.has(c.id)) {
        seenIds.add(c.id);
        nonBeaconIds.push(c.id);
      }
    });
    Object.keys(multi).forEach(curId => {
      if (!isSafeKey(curId) || seenIds.has(curId)) return;
      const amt = Math.round(Number(multi[curId] ?? 0));
      if (amt > 0) {
        seenIds.add(curId);
        nonBeaconIds.push(curId);
      }
    });

    // Only render non-beacon special/foreign currencies with positive balance (> 0) to eliminate 0-balance noise pills
    nonBeaconIds.forEach(curId => {
      if (!isSafeKey(curId)) return;
      const meta = curCfg.specialMap[curId] || resolveCurrencyDisplayMeta(curId, worldCfg);
      const label = meta?.name || curId;
      const amt = Math.round(Number(multi[curId] ?? 0));
      if (amt <= 0) return;
      const refCredits = econ.convertToCredits(amt, curId, worldCfg, REG);
      const pillKids = [
        el('span', { className: 'ks-currency-label', text: label }),
        el('strong', { className: 'ks-currency-value', text: formatGroupedInt(amt) }),
      ];
      if (refCredits > 0) {
        pillKids.push(el('span', { className: 'ks-currency-ref', text: `≈ ${formatGroupedCredit(refCredits, econ)} ◈` }));
      }
      container.appendChild(el('div', { className: 'ks-currency-pill', dataset: { ksCurrencyId: curId } }, pillKids));
    });

    // Stage v0.3.4 Plan B: Distinct Gacha Ticket (跨界信标 · 抽卡券) pill clearly separated from cash!
    const beaconMeta = curCfg.specialMap.cross_beacon || resolveCurrencyDisplayMeta('cross_beacon', worldCfg);
    const beaconLabel = beaconMeta?.name || REG?.meta?.defaultGachaTokenName || '跨界信标';
    const beaconAmt = Number.isFinite(Number(multi.cross_beacon)) && Number(multi.cross_beacon) > 0
      ? Math.round(Number(multi.cross_beacon))
      : 0;
    container.appendChild(el('div', {
      className: 'ks-currency-pill ks-currency-gacha',
      dataset: { ksCurrencyId: 'cross_beacon', ksCurrencyKind: 'gacha-ticket' },
      title: '用于「跨界结缘」抽卡，不计入现金与总身家',
    }, [
      el('span', { className: 'ks-currency-label', text: `✦ ${beaconLabel}` }),
      el('span', { className: 'ks-currency-kind-tag', text: '抽卡券' }),
      el('strong', { className: 'ks-currency-value', text: `${formatGroupedInt(beaconAmt)} 枚` }),
    ]));

    // A-P1-03 fallback for older rendered Overview sections lacking [data-field="portfolioSummary"] sibling
    const parentSec = container.parentElement || container.parentNode;
    const isInOverview = Boolean(findAncestor(container, n => readDataAttr(n, 'data-ks-pane', 'ksPane') === 'overview'));
    if (isInOverview && parentSec && !queryOne(parentSec, '[data-field="portfolioSummary"]')) {
      const portfolio = econ.computePortfolioCredits(state, worldCfg, REG);
      const total = portfolio.totalCredits ?? 0;
      container.appendChild(el('div', { className: 'ks-overview-econ-note' }, [
        el('span', { text: `总身家估值 ≈ ${formatGroupedCredit(total, econ)} ◈ · 1 ◈ ≈ 1 元 · 抽卡券不计入` }),
      ]));
    }
  }

  // =========================================================================
  // 13b. Historical-Floor Read-Only Guard, In-Place Equip/Star & Lightbox
  // =========================================================================
  const invFilterByRoot = typeof WeakMap === 'function' ? new WeakMap() : new Map();

  function getInvFilterState(root) {
    if (!root) return { query: '', filter: 'all' };
    let st = invFilterByRoot.get(root);
    if (!st) {
      st = { query: '', filter: 'all' };
      invFilterByRoot.set(root, st);
    }
    return st;
  }

  function getStatusRootFloorIndex(root) {
    if (!root) return -1;
    const floorMes = findAncestor(root, n => typeof n.getAttribute === 'function' && n.getAttribute('mesid') !== null);
    if (!floorMes) return -1;
    const num = Number(floorMes.getAttribute('mesid'));
    return Number.isInteger(num) && num >= 0 ? num : -1;
  }

  function getLatestChatFloorIndex() {
    let latest = -1;
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && !chat[i].is_system) {
        latest = i;
        break;
      }
    }
    if (latest < 0 && chat.length > 0) latest = chat.length - 1;
    if (DOC) {
      queryAll(DOC, '.mes[mesid]').forEach(node => {
        const n = Number(node.getAttribute?.('mesid'));
        if (Number.isInteger(n) && n > latest) latest = n;
      });
    }
    return latest;
  }

  function resolveLatestAiFloorIndexForReadOnly() {
    let latest = -1;
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && !chat[i].is_user && !chat[i].is_system) {
        latest = i;
        break;
      }
    }
    if (DOC) {
      queryAll(DOC, '.mes[mesid]').forEach(node => {
        if (node.getAttribute?.('is_user') === 'true' || node.getAttribute?.('is_system') === 'true') return;
        const n = Number(node.getAttribute?.('mesid'));
        if (!Number.isInteger(n) || n < 0) return;
        if (chat[n] && (chat[n].is_user === true || chat[n].is_system === true)) return;
        if (n > latest) latest = n;
      });
    }
    return latest >= 0 ? latest : getLatestChatFloorIndex();
  }

  function isHistoricalFloor(root) {
    const floorIdx = getStatusRootFloorIndex(root);
    if (floorIdx < 0) return false;
    const latestIdx = resolveLatestAiFloorIndexForReadOnly();
    if (latestIdx < 0) return false;
    return floorIdx < latestIdx;
  }

  function resolveItemBucketMap(stat, ownerType, ownerId, bucketName) {
    if (!stat || typeof stat !== 'object') return null;
    if (ownerType === 'role' && ownerId && isSafeKey(ownerId)) {
      const rec = stat.角色状态?.[ownerId];
      if (!rec || typeof rec !== 'object') return null;
      if (!rec.背包 || typeof rec.背包 !== 'object' || Array.isArray(rec.背包)) {
        rec.背包 = { 装备: {}, 背包: {}, 素材: {} };
      }
      const buckets = ['装备', '背包', '素材'];
      if (bucketName && buckets.includes(bucketName)) {
        if (!rec.背包[bucketName] || typeof rec.背包[bucketName] !== 'object') rec.背包[bucketName] = {};
        return { bucket: bucketName, map: rec.背包[bucketName] };
      }
      return { buckets, container: rec.背包 };
    }
    stat.持有 = stat.持有 && typeof stat.持有 === 'object' ? stat.持有 : {};
    const buckets = ['装备', '背包', '素材'];
    if (bucketName && buckets.includes(bucketName)) {
      if (!stat.持有[bucketName] || typeof stat.持有[bucketName] !== 'object') stat.持有[bucketName] = {};
      return { bucket: bucketName, map: stat.持有[bucketName] };
    }
    return { buckets, container: stat.持有 };
  }

  function locateItemInOwner(stat, itemKey, opts = {}) {
    const ownerType = opts.ownerType === 'role' ? 'role' : 'player';
    const ownerId = safeText(opts.ownerId || '').trim();
    const reqBucket = safeText(opts.bucket || '').trim();
    const resolved = resolveItemBucketMap(stat, ownerType, ownerId, reqBucket);
    if (!resolved) return null;
    if (resolved.map) {
      if (Object.prototype.hasOwnProperty.call(resolved.map, itemKey)) {
        return { ownerType, ownerId, bucket: resolved.bucket, map: resolved.map };
      }
    }
    const fallback = resolveItemBucketMap(stat, ownerType, ownerId, '');
    if (fallback?.container) {
      for (const b of fallback.buckets) {
        const m = fallback.container[b];
        if (m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, itemKey)) {
          return { ownerType, ownerId, bucket: b, map: m };
        }
      }
    }
    return null;
  }

  function ensureObjectHeldItem(map, key) {
    const cur = map[key];
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) return cur;
    const obj = {
      显示名: key,
      数量: 1,
      位置: '',
      描述: safeText(cur || ''),
      品质: '普通',
      类型: '物品',
      标签: [],
      效果: {},
      估值: 0,
      已装备: false,
      标星: false,
      来源: '',
      剧情关键: false,
    };
    map[key] = obj;
    return obj;
  }

  async function toggleItemEquip(itemKey, opts = {}) {
    const key = safeText(itemKey).trim();
    if (!isSafeKey(key)) return { ok: false, reason: '物品键名无效' };
    let resultInfo = null;
    const res = await commitMvuChanges(stat => {
      const found = locateItemInOwner(stat, key, opts);
      if (!found) return false;
      const item = ensureObjectHeldItem(found.map, key);
      item.已装备 = !Boolean(item.已装备);
      resultInfo = {
        ownerType: found.ownerType,
        ownerId: found.ownerId,
        bucket: found.bucket,
        itemKey: key,
        equipped: item.已装备,
      };
      return true;
    }, { source: 'toggle-item-equip' });
    if (!resultInfo) return { ok: false, reason: '未找到目标物品' };
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, ...resultInfo };
  }

  async function toggleItemStar(itemKey, opts = {}) {
    const key = safeText(itemKey).trim();
    if (!isSafeKey(key)) return { ok: false, reason: '物品键名无效' };
    let resultInfo = null;
    const res = await commitMvuChanges(stat => {
      const found = locateItemInOwner(stat, key, opts);
      if (!found) return false;
      const item = ensureObjectHeldItem(found.map, key);
      item.标星 = !Boolean(item.标星);
      resultInfo = {
        ownerType: found.ownerType,
        ownerId: found.ownerId,
        bucket: found.bucket,
        itemKey: key,
        starred: item.标星,
      };
      return true;
    }, { source: 'toggle-item-star' });
    if (!resultInfo) return { ok: false, reason: '未找到目标物品' };
    refreshStatusBars(res?.data?.stat_data || null);
    return { ok: true, ...resultInfo };
  }

  const BUCKET_TO_FILTER = Object.freeze({
    装备: 'equipment',
    背包: 'backpack',
    素材: 'materials',
    资产: 'assets',
  });

  const WEARABLE_ITEM_RE = /服饰|服装|衣装|上装|下装|外套|风衣|制服|长袍|礼服|裙|裤|鞋|靴|帽|披风|斗篷|披肩|护甲|铠|盔|甲|手套|袜|围巾|饰品|项链|戒指|耳环|耳坠|发饰|眼镜|手镯|领带|腰带/;
  const CONSUMABLE_ITEM_RE = /消耗|药水|药剂|药膏|食物|饮品|卷轴|弹药|符箓|口粮|茶点/;

  function resolveEquipActionLabel(row) {
    const hay = `${safeText(row.typeStr)} ${safeText(row.name)} ${safeText(row.tagsStr)}`;
    if (WEARABLE_ITEM_RE.test(hay)) return '穿戴';
    if (CONSUMABLE_ITEM_RE.test(hay)) return '使用';
    return '装备';
  }

  function renderItemBucketList(container, bucketsObj, emptyText = '暂无记录', renderOpts = {}) {
    if (!container) return;
    clearNode(container);
    const sourceRoot = renderOpts.sourceRoot || findAncestor(container, n => readDataAttr(n, 'data-ks-status', 'ksStatus') === '1');
    const interactive = renderOpts.interactive === true;
    const readOnly = renderOpts.readOnly === true;
    const ownerType = renderOpts.ownerType === 'role' ? 'role' : 'player';
    const ownerId = safeText(renderOpts.ownerId || '').trim();
    const filterState = renderOpts.filterState || { query: '', filter: 'all' };
    const queryNeedle = safeText(filterState.query).trim().toLowerCase();
    const activeFilter = safeText(filterState.filter || 'all').trim().toLowerCase();

    const rows = [];
    Object.entries(bucketsObj || {}).forEach(([bucketLabel, map]) => {
      if (!map || typeof map !== 'object') return;
      Object.entries(map).forEach(([key, item]) => {
        if (!isSafeKey(key)) return;
        const isObj = item && typeof item === 'object';
        const name = isObj ? safeText(item.名称 || item.显示名 || key) : key;
        const desc = isObj ? safeText(item.描述 || item.说明 || item.备注 || '') : safeText(item);
        const typeStr = isObj ? safeText(item.类型 || '') : '';
        const tagsStr = isObj && Array.isArray(item.标签) ? item.标签.join(' ') : '';
        const qty = isObj && item.数量 !== undefined ? `×${item.数量}` : '';
        const qual = isObj && item.品质 ? `[${item.品质}]` : '';
        const equipped = isObj && item.已装备 === true;
        const starred = isObj && item.标星 === true;
        const filterCat = BUCKET_TO_FILTER[bucketLabel] || 'other';
        rows.push({
          bucketLabel,
          filterCat,
          key,
          name,
          desc,
          typeStr,
          tagsStr,
          qty,
          qual,
          equipped,
          starred,
          canMutate: bucketLabel === '装备' || bucketLabel === '背包' || bucketLabel === '素材',
        });
      });
    });

    const filtered = rows.filter(row => {
      if (activeFilter && activeFilter !== 'all') {
        if (activeFilter === 'equipped' && !row.equipped) return false;
        if (activeFilter === 'starred' && !row.starred) return false;
        if (['equipment', 'backpack', 'materials'].includes(activeFilter) && row.filterCat !== activeFilter) {
          return false;
        }
      }
      if (queryNeedle) {
        const hay = `${row.key} ${row.name} ${row.desc} ${row.typeStr} ${row.tagsStr} ${row.qual} ${row.bucketLabel}`.toLowerCase();
        if (!hay.includes(queryNeedle)) return false;
      }
      return true;
    });

    // Sort: starred pinned first, then equipped, then name order
    filtered.sort((a, b) => (
      Number(b.starred) - Number(a.starred)
      || Number(b.equipped) - Number(a.equipped)
      || a.name.localeCompare(b.name, 'zh-CN')
    ));

    if (!filtered.length) {
      const msg = rows.length > 0 && (queryNeedle || (activeFilter && activeFilter !== 'all'))
        ? '没有符合当前搜索或筛选条件的物品'
        : emptyText;
      container.appendChild(el('div', { className: 'ks-empty-compact', text: msg }));
      return;
    }

    filtered.forEach(row => {
      const showEquippedPill = row.equipped && (!interactive || !row.canMutate || readOnly);
      const headChildren = [
        el('span', { className: 'ks-tag', text: row.bucketLabel }),
        el('strong', { text: `${row.qual}${row.name}` }),
        row.qty ? el('span', { className: 'ks-muted', text: row.qty }) : null,
        showEquippedPill ? el('span', { className: 'ks-tag ks-tag-accent', text: '已装备' }) : null,
      ];

      const mainCol = el('div', { className: 'ks-inv-item-main' }, [
        el('div', { className: 'ks-list-row-head' }, headChildren),
        row.desc ? el('div', { className: 'ks-list-row-desc', text: row.desc }) : null,
      ]);

      let actionsCol = null;
      if (interactive && row.canMutate) {
        const actionVerb = resolveEquipActionLabel(row);
        const equipBtn = el('button', {
          type: 'button',
          className: `ks-inv-btn ks-inv-equip-btn${row.equipped ? ' is-active' : ''}`,
          text: row.equipped ? '卸下' : actionVerb,
          title: readOnly ? '历史楼层只读' : (row.equipped ? '点击卸下' : `点击${actionVerb}`),
          disabled: readOnly,
          dataset: {
            ksItemAction: 'toggle-equip',
            ksOwnerType: ownerType,
            ksOwnerId: ownerId,
            ksBucket: row.bucketLabel,
            ksItemKey: row.key,
          },
          attrs: {
            'aria-pressed': row.equipped ? 'true' : 'false',
            'aria-disabled': readOnly ? 'true' : 'false',
          },
        });
        equipBtn.addEventListener('click', withButtonLock(equipBtn, async ev => {
          ev.stopPropagation?.();
          if (isHistoricalFloor(sourceRoot)) {
            showToast('info', '历史楼层只读，无法变更装备状态。');
            return;
          }
          await toggleItemEquip(row.key, { ownerType, ownerId, bucket: row.bucketLabel });
        }));

        const starBtn = el('button', {
          type: 'button',
          className: `ks-inv-btn ks-inv-star-btn${row.starred ? ' is-active' : ''}`,
          text: row.starred ? '★' : '☆',
          title: readOnly ? '历史楼层只读' : (row.starred ? '取消标星' : '标星置顶'),
          disabled: readOnly,
          dataset: {
            ksItemAction: 'toggle-star',
            ksOwnerType: ownerType,
            ksOwnerId: ownerId,
            ksBucket: row.bucketLabel,
            ksItemKey: row.key,
          },
          attrs: {
            'aria-pressed': row.starred ? 'true' : 'false',
            'aria-disabled': readOnly ? 'true' : 'false',
            'aria-label': row.starred ? `取消标星 ${row.name}` : `标星 ${row.name}`,
          },
        });
        starBtn.addEventListener('click', withButtonLock(starBtn, async ev => {
          ev.stopPropagation?.();
          if (isHistoricalFloor(sourceRoot)) {
            showToast('info', '历史楼层只读，无法修改标星状态。');
            return;
          }
          await toggleItemStar(row.key, { ownerType, ownerId, bucket: row.bucketLabel });
        }));

        let giftBtn = null;
        if (ownerType === 'player' && (row.bucketLabel === '背包' || row.bucketLabel === '素材')) {
          giftBtn = el('button', {
            type: 'button',
            className: 'ks-inv-btn ks-inv-gift-btn',
            text: '赠予',
            title: readOnly ? '历史楼层只读' : `将 ${row.name} 赠予角色`,
            disabled: readOnly,
            hidden: readOnly,
            dataset: {
              ksItemAction: 'gift-item',
              ksOwnerType: 'player',
              ksBucket: row.bucketLabel,
              ksItemKey: row.key,
            },
            attrs: {
              'aria-disabled': readOnly ? 'true' : 'false',
              'aria-label': `赠予 ${row.name}`,
            },
            on: {
              click: ev => {
                ev.stopPropagation?.();
                if (isHistoricalFloor(sourceRoot)) {
                  showToast('info', '历史楼层只读，请前往最新楼层赠予物品。');
                  return;
                }
                openGiftItemModal({ bucket: row.bucketLabel, itemKey: row.key, sourceRoot });
              },
            },
          });
        }
        // A-P1-06: Star button pinned to rightmost slot consistently across equipment/backpack/materials rows!
        actionsCol = el('div', { className: 'ks-inv-item-actions' }, [giftBtn, equipBtn, starBtn]);
      }

      const rowNode = el('div', {
        className: 'ks-list-row ks-inv-item',
        dataset: {
          ksItemKey: row.key,
          ksStarred: row.starred ? 'true' : 'false',
          ksEquipped: row.equipped ? 'true' : 'false',
        },
      }, actionsCol ? [mainCol, actionsCol] : [mainCol]);

      container.appendChild(rowNode);
    });
  }

  // --- Fullscreen Zoomable Lightbox (#ks-lightbox-overlay) ---
  let lightboxKeyHandler = null;

  function closeLightbox() {
    activeLightboxController = null;
    if (lightboxKeyHandler) {
      try { DOC?.removeEventListener?.('keydown', lightboxKeyHandler); } catch {}
      try { HOST?.removeEventListener?.('keydown', lightboxKeyHandler); } catch {}
      lightboxKeyHandler = null;
    }
    if (!DOC) return;
    const existing = DOC.getElementById ? DOC.getElementById(LIGHTBOX_ID) : queryOne(DOC, `#${LIGHTBOX_ID}`);
    if (existing) {
      queryAll(existing, 'img').forEach(img => {
        try { img.__ksMediaCleanup?.(); } catch {}
      });
    }
    removeNode(existing);
  }

  function buildLightboxGallery(sourceHint = '', focusRoleId = '', stateOverride = null) {
    const state = stateOverride || currentState();
    const roles = collectMergedRoles(state);
    const worldCfg = getWorldEntry(state.世界?.作品ID);
    const items = [];
    const seenKeys = new Set();

    const pushItem = (src, title, kind, extra = {}) => {
      const verticalUrl = safeText(extra.verticalUrl || '').trim();
      const wideUrl = safeText(extra.wideUrl || '').trim();
      const primarySrc = safeText(src || verticalUrl || wideUrl).trim();
      if (!primarySrc) return;
      const dedupKey = `${verticalUrl || primarySrc}||${wideUrl || ''}`;
      if (seenKeys.has(dedupKey)) return;
      seenKeys.add(dedupKey);
      items.push({
        src: primarySrc,
        verticalUrl: verticalUrl || (wideUrl ? '' : primarySrc),
        wideUrl,
        title: safeText(title, '视觉预览'),
        kind,
        isDualDomain: Boolean(extra.isDualDomain),
        verticalIsDualDomain: extra.verticalIsDualDomain !== undefined
          ? Boolean(extra.verticalIsDualDomain)
          : Boolean(extra.isDualDomain),
        wideIsDualDomain: extra.wideIsDualDomain !== undefined
          ? Boolean(extra.wideIsDualDomain)
          : Boolean(extra.isDualDomain),
        fallbackSrc: safeText(extra.fallbackSrc || ''),
      });
    };

    const hint = safeText(sourceHint).trim().toLowerCase();
    const playerVis = resolvePlayerVisual(state);
    const pushPlayerItem = () => {
      if (playerVis.hasPortrait && (playerVis.portraitUrl || playerVis.portraitWideUrl)) {
        pushItem(playerVis.portraitUrl || playerVis.portraitWideUrl, `${playerVis.displayName} · 主角立绘`, 'player', {
          verticalUrl: playerVis.portraitUrl || '',
          wideUrl: playerVis.portraitWideUrl || '',
          isDualDomain: playerVis.isDualDomain,
          verticalIsDualDomain: playerVis.portraitIsDualDomain,
          wideIsDualDomain: playerVis.portraitWideIsDualDomain,
          fallbackSrc: playerVis.fallbackSvg,
        });
      }
    };

    // When clicking Overview player portrait, put Player first
    if (hint === 'player') pushPlayerItem();

    const targetRoleId = focusRoleId || lastClickedRoleId;
    const orderedRoles = [...roles].sort((a, b) => (
      Number(b.id === targetRoleId) - Number(a.id === targetRoleId)
    ));

    orderedRoles.forEach(role => {
      const vis = resolveCharacterVisual(role.id, role.profile, role.currentForm, state);
      const effForm = safeText(vis.effectiveForm || role.currentForm).trim();
      const regChar = REG.characters?.[role.id];
      const hasDistinctFormArt = Boolean(
        effForm
        && (lookupFormVisualUrl(regChar?.formPortraits, effForm) || lookupFormVisualUrl(role.profile?.formPortraits, effForm)),
      );
      const baseTitle = (effForm && effForm !== role.displayName && (role.forms.length > 1 || hasDistinctFormArt))
        ? effForm
        : role.displayName;
      if (vis.hasPortrait && (vis.portraitUrl || vis.portraitWideUrl)) {
        pushItem(vis.portraitUrl || vis.portraitWideUrl, `${baseTitle} · 立绘`, 'portrait', {
          verticalUrl: vis.portraitUrl || '',
          wideUrl: vis.portraitWideUrl || '',
          isDualDomain: vis.portraitIsDualDomain,
          verticalIsDualDomain: vis.portraitIsDualDomain,
          wideIsDualDomain: vis.portraitWideIsDualDomain,
          fallbackSrc: vis.fallbackSvg,
        });
      }
      if (vis.avatarUrl && vis.avatarUrl !== vis.portraitUrl) {
        pushItem(vis.avatarUrl, `${baseTitle} · 头像`, 'avatar', {
          verticalUrl: vis.avatarUrl,
          wideUrl: '',
          isDualDomain: vis.avatarIsDualDomain,
          verticalIsDualDomain: vis.avatarIsDualDomain,
          wideIsDualDomain: false,
          fallbackSrc: vis.fallbackSvg,
        });
      }
    });

    if (hint !== 'player') pushPlayerItem();

    // Include custom status-bar background if configured
    const bgLocal = customVisualConfig.backgroundLocalId ? blobUrlMap.get(customVisualConfig.backgroundLocalId) : '';
    const bgUrl = bgLocal || (normalizeCustomImageUrl(customVisualConfig.backgroundUrl).ok ? customVisualConfig.backgroundUrl : '');
    if (bgUrl) {
      pushItem(bgUrl, '状态栏背景', 'background');
    } else if (worldCfg?.sceneUrl && normalizeCustomImageUrl(worldCfg.sceneUrl).ok) {
      pushItem(worldCfg.sceneUrl, `${worldCfg.name} · 场景主视觉`, 'scene', { isDualDomain: true });
    }

    // Guarantee at least 1 valid non-broken inline SVG fallback artwork!
    if (!items.length) {
      const fallbackUri = REG.visualFallbacks?.defaultAvatarSvg || playerVis.fallbackSvg;
      pushItem(fallbackUri, `${playerVis.displayName} · 身份徽章`, 'player');
    }

    let initialIndex = 0;
    if (hint === 'role' || hint === 'portrait') {
      const portraitIdx = items.findIndex(it => it.kind === 'portrait');
      const fallbackIdx = portraitIdx >= 0 ? portraitIdx : items.findIndex(it => it.kind === 'avatar');
      if (fallbackIdx >= 0) initialIndex = fallbackIdx;
    } else if (hint) {
      const idx = items.findIndex(it => it.kind === hint);
      if (idx >= 0) initialIndex = idx;
    }
    return { items, initialIndex };
  }

  function hasDualLightboxVariants(item) {
    return Boolean(item && item.wideUrl && item.verticalUrl && item.wideUrl !== item.verticalUrl);
  }

  function resolveDefaultLightboxVariant(preferredVariant = '') {
    const pref = safeText(preferredVariant).trim().toLowerCase();
    if (pref === 'wide' || pref === 'horizontal' || pref === 'cg' || pref === 'landscape') return 'wide';
    if (pref === 'vertical' || pref === 'portrait' || pref === 'standing') return 'vertical';
    const vw = measureViewportWidth() || measureStageWidth(null, null);
    const vh = measureViewportHeight();
    if ((vw > 0 && vw <= 640) || (vh > 0 && vw > 0 && vh > vw)) {
      return 'vertical';
    }
    return vw >= STAGE_MOBILE_VIEWPORT_BREAKPOINT ? 'wide' : 'vertical';
  }

  function mountLightboxGallery(items, initialIndex = 0, options = {}) {
    if (destroyed || !DOC || !DOC.body) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const media = resolveMediaHelper();
    const pickSafeLightboxUrl = raw => {
      const s = safeText(raw).trim();
      if (!s || /[\u0000-\u001f\u007f]/.test(s)) return '';
      if (s.startsWith('data:image/')) return s;
      return normalizeCustomImageUrl(s, { allowTrustedBlob: true }).ok ? s : '';
    };
    const isManagedUrl = (url, explicitBool) => {
      if (!url) return false;
      if (typeof explicitBool === 'boolean') return explicitBool;
      return Boolean(media.toFallbackMediaUrl(url));
    };

    const variantCharId = safeText(opts.charId || opts.roleId || '').trim();
    const variantFormName = safeText(opts.formName || opts.form || '').trim();
    const variantDisplayName = safeText(opts.displayName || opts.title || '').trim();
    const onSelectVariantCb = typeof opts.onSelectVariant === 'function' ? opts.onSelectVariant : null;
    const rawExternalCatalog = Array.isArray(opts.catalog) ? opts.catalog.filter(v => v && typeof v === 'object' && v.id) : null;
    const hasVariantCatalogMode = Boolean(
      (rawExternalCatalog && rawExternalCatalog.length > 0)
      || (opts.useVariantCatalog === true && variantCharId),
    );

    const resolveLiveVariantCatalog = safeModeFlag => {
      const regCat = variantCharId
        ? media.getCharacterVariantCatalog(variantCharId, variantFormName, { safeMode: Boolean(safeModeFlag) }, REG)
        : [];
      const cleanRegCat = Array.isArray(regCat)
        ? regCat.filter(v => v && v.id && (!safeModeFlag || isVariantEntrySafe(v)))
        : [];
      if (rawExternalCatalog && rawExternalCatalog.length > 0) {
        const filteredExt = rawExternalCatalog.filter(v => !safeModeFlag || isVariantEntrySafe(v));
        if (!safeModeFlag && cleanRegCat.length > filteredExt.length) {
          return cleanRegCat;
        }
        return filteredExt;
      }
      return cleanRegCat;
    };

    const buildItemsFromCatalog = catalogList => {
      const rawBaseTitle = variantDisplayName
        || safeText(REG.characters?.[variantCharId]?.name || getParsedCharacter(variantCharId)?.displayName || '角色').trim();
      const baseTitle = rawBaseTitle.replace(/\s*[·•\-—]\s*(?:立绘|头像|视觉预览|视觉)\s*$/, '').trim() || rawBaseTitle;
      const out = [];
      catalogList.forEach(v => {
        const vUrl = pickSafeLightboxUrl(v.v);
        const hUrl = pickSafeLightboxUrl(v.h);
        const primary = vUrl || hUrl;
        if (!primary) return;
        const lbl = safeText(v.label || v.id).trim();
        const shortThumb = formatShortVariantLabel(lbl, baseTitle, v) || lbl || '默认';
        const lblHasBasePrefix = Boolean(baseTitle && lbl && (lbl === baseTitle || lbl.startsWith(`${baseTitle}·`) || lbl.startsWith(`${baseTitle}(`) || lbl.startsWith(`${baseTitle}（`)));
        out.push({
          src: primary,
          verticalUrl: vUrl || '',
          wideUrl: hUrl || '',
          title: lbl ? (lblHasBasePrefix ? lbl : `${baseTitle} · ${lbl}`) : baseTitle,
          thumbLabel: shortThumb,
          fullLabel: lbl || baseTitle || '默认',
          kind: 'variant',
          variantId: v.id,
          variant: v,
          safe: isVariantEntrySafe(v),
          masked: v.masked === true,
          isDualDomain: isManagedUrl(primary, opts.isDualDomain),
          verticalIsDualDomain: isManagedUrl(vUrl || primary, opts.isDualDomain),
          wideIsDualDomain: isManagedUrl(hUrl, opts.isDualDomain),
          fallbackSrc: pickSafeLightboxUrl(opts.fallbackSrc),
        });
      });
      return out;
    };

    let liveCatalog = hasVariantCatalogMode ? resolveLiveVariantCatalog(getSafeMode()) : [];
    let galleryItems = hasVariantCatalogMode
      ? buildItemsFromCatalog(liveCatalog)
      : (Array.isArray(items) ? items.slice() : []);
    if (!galleryItems.length && Array.isArray(items) && items.length) {
      galleryItems = items.slice();
    }
    if (!galleryItems.length) return null;

    ensureStyles();
    closeLightbox();

    let currentIndex = 0;
    if (hasVariantCatalogMode && opts.activeVariantId) {
      const foundIdx = galleryItems.findIndex(it => it.variantId === opts.activeVariantId);
      currentIndex = foundIdx >= 0 ? foundIdx : 0;
    } else {
      currentIndex = Math.max(0, Math.min(galleryItems.length - 1, Number(initialIndex) || 0));
    }
    let zoom = 1;
    let activeVariant = resolveDefaultLightboxVariant(opts.preferredVariant || '');

    const captionEl = el('div', { className: 'ks-lightbox-caption' });
    const zoomLabel = el('span', { className: 'ks-lightbox-zoom-label', text: '100%' });
    const imgEl = el('img', {
      className: 'ks-lightbox-img',
      attrs: { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' },
    });

    const applyZoom = nextZoom => {
      zoom = Math.round(clampNumber(nextZoom, 0.5, 3, 1) * 100) / 100;
      zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
      if (imgEl.style) {
        imgEl.style.transform = `scale(${zoom})`;
      }
      writeDataAttr(overlay, 'data-ks-zoom', 'ksZoom', String(zoom));
    };

    const wideVariantBtn = el('button', {
      type: 'button',
      className: 'ks-btn ks-btn-sm ks-lightbox-variant-btn',
      text: '横版 CG',
      attrs: { 'aria-pressed': 'false', 'aria-label': '切换为横版 CG 宽屏立绘' },
      dataset: { ksLightboxVariant: 'wide', ksLightboxAction: 'variant-wide' },
      on: { click: ev => { ev.stopPropagation?.(); switchVariant('wide'); } },
    });
    const verticalVariantBtn = el('button', {
      type: 'button',
      className: 'ks-btn ks-btn-sm ks-lightbox-variant-btn',
      text: '竖版立绘',
      attrs: { 'aria-pressed': 'false', 'aria-label': '切换为竖版 2:3 立绘' },
      dataset: { ksLightboxVariant: 'vertical', ksLightboxAction: 'variant-vertical' },
      on: { click: ev => { ev.stopPropagation?.(); switchVariant('vertical'); } },
    });
    const variantBar = el('div', {
      className: 'ks-lightbox-variant-bar',
      attrs: { role: 'group', 'aria-label': '切换横版 CG 与竖版立绘' },
      dataset: { ksLightboxVariants: '1' },
      hidden: true,
    }, [wideVariantBtn, verticalVariantBtn]);

    const safeModeLbl = el('span', {
      text: getSafeMode() ? '安全模式·开' : '安全模式',
      dataset: { field: 'lightboxSafeModeLabel' },
    });
    const lightboxSafeBtn = el('button', {
      type: 'button',
      className: `ks-lightbox-safe-btn${getSafeMode() ? ' is-active' : ''}`,
      title: '安全模式（老板键）：一键隐藏全部私密立绘并回落安全常服',
      attrs: {
        'aria-pressed': getSafeMode() ? 'true' : 'false',
        'aria-label': '切换安全模式（老板键）',
      },
      dataset: { ksLightboxAction: 'toggle-safe-mode' },
      on: { click: ev => { ev.stopPropagation?.(); toggleSafeMode({ source: 'lightbox' }); } },
    }, [
      el('span', { className: 'ks-safe-dot', attrs: { 'aria-hidden': 'true' } }),
      safeModeLbl,
    ]);

    const lightboxMaskBtn = el('button', {
      type: 'button',
      className: 'ks-lightbox-mask-btn',
      text: '面具: 摘',
      title: '一键戴上或摘下面具',
      attrs: { 'aria-pressed': 'false', 'aria-label': '切换面具状态' },
      dataset: { ksLightboxAction: 'toggle-mask' },
      hidden: true,
      on: {
        click: ev => {
          ev.stopPropagation?.();
          if (!hasVariantCatalogMode || !liveCatalog.length) return;
          const curItem = galleryItems[currentIndex] || galleryItems[0];
          const curVar = curItem?.variant || liveCatalog[currentIndex] || liveCatalog[0];
          const nextVar = media.resolveMaskToggledVariant(curVar, !Boolean(curVar?.masked), liveCatalog);
          if (!nextVar) return;
          const nextIdx = galleryItems.findIndex(it => it.variantId === nextVar.id);
          if (nextIdx >= 0) {
            selectGalleryIndex(nextIdx, { notifyVariant: true });
          }
        },
      },
    });

    const filmstripTrack = el('div', {
      className: 'ks-lightbox-filmstrip-track',
      attrs: { role: 'listbox', 'aria-label': '立绘缩略图胶片条' },
    });
    const filmstripEl = el('div', {
      className: 'ks-lightbox-filmstrip',
      dataset: { ksLightboxFilmstrip: '1' },
      hidden: true,
    }, [filmstripTrack]);

    const syncLightboxSafeBtn = enabled => {
      writeDataAttr(overlay, 'data-ks-safe-mode', 'ksSafeMode', enabled ? 'true' : 'false');
      lightboxSafeBtn.setAttribute?.('aria-pressed', enabled ? 'true' : 'false');
      lightboxSafeBtn.classList?.toggle?.('is-active', enabled);
      lightboxSafeBtn.classList?.toggle?.('custom-is-active', enabled);
      safeModeLbl.textContent = enabled ? '安全模式·开' : '安全模式';
    };

    const syncLightboxMaskBtn = () => {
      const hasMasked = hasVariantCatalogMode && liveCatalog.some(v => v.masked === true);
      lightboxMaskBtn.hidden = !hasMasked;
      if (!hasMasked) return;
      const curItem = galleryItems[currentIndex] || galleryItems[0];
      const isMasked = Boolean(curItem?.masked === true || curItem?.variant?.masked === true);
      lightboxMaskBtn.textContent = isMasked ? '面具: 戴' : '面具: 摘';
      lightboxMaskBtn.setAttribute?.('aria-pressed', isMasked ? 'true' : 'false');
      lightboxMaskBtn.classList?.toggle?.('is-active', isMasked);
      lightboxMaskBtn.classList?.toggle?.('custom-is-active', isMasked);
    };

    const syncVariantButtons = (cur, dual) => {
      variantBar.hidden = !dual;
      const isWide = dual && activeVariant === 'wide';
      const isVert = dual && activeVariant === 'vertical';
      wideVariantBtn.setAttribute?.('aria-pressed', isWide ? 'true' : 'false');
      verticalVariantBtn.setAttribute?.('aria-pressed', isVert ? 'true' : 'false');
      wideVariantBtn.classList?.toggle?.('is-active', isWide);
      verticalVariantBtn.classList?.toggle?.('is-active', isVert);
      wideVariantBtn.classList?.toggle?.('ks-btn-primary', isWide);
      verticalVariantBtn.classList?.toggle?.('ks-btn-primary', isVert);
      const effVariant = dual
        ? activeVariant
        : (cur?.wideUrl && !cur?.verticalUrl ? 'wide' : 'vertical');
      writeDataAttr(overlay, 'data-ks-lightbox-active-variant', 'ksLightboxActiveVariant', effVariant);
      writeDataAttr(imgEl, 'data-ks-lightbox-variant', 'ksLightboxVariant', effVariant);
    };

    const syncFilmstripActive = () => {
      const thumbs = queryAll(filmstripTrack, '[data-ks-lightbox-thumb="1"]');
      thumbs.forEach((btn, idx) => {
        const isActive = idx === currentIndex;
        btn.classList?.toggle?.('is-active', isActive);
        btn.classList?.toggle?.('custom-is-active', isActive);
        btn.setAttribute?.('aria-current', isActive ? 'true' : 'false');
        btn.setAttribute?.('aria-pressed', isActive ? 'true' : 'false');
        if (isActive && typeof btn.scrollIntoView === 'function') {
          try { btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); } catch {}
        }
      });
    };

    const renderFilmstrip = () => {
      queryAll(filmstripTrack, 'img').forEach(im => {
        try { im.__ksMediaCleanup?.(); } catch {}
      });
      clearNode(filmstripTrack);
      const showStrip = hasVariantCatalogMode && galleryItems.length >= 2;
      filmstripEl.hidden = !showStrip;
      if (!showStrip) return;
      galleryItems.forEach((item, idx) => {
        const isActive = idx === currentIndex;
        const isSafe = item.safe !== false;
        const thumbImg = el('img', {
          className: 'ks-lightbox-thumb-img',
          attrs: {
            alt: safeText(item.thumbLabel || item.title),
            loading: 'lazy',
            decoding: 'async',
            referrerpolicy: 'no-referrer',
          },
        });
        try { thumbImg.loading = 'lazy'; } catch {}
        const thumbUrl = item.verticalUrl || item.wideUrl || item.src;
        if (item.verticalIsDualDomain || item.isDualDomain) {
          media.attachDualDomainImage(thumbImg, thumbUrl, {
            hostRef: HOST,
            loading: 'lazy',
            decoding: 'async',
          });
        } else {
          thumbImg.src = thumbUrl;
        }
        const mediaChildren = [thumbImg];
        const badgeNodes = [];
        if (item.masked === true) {
          badgeNodes.push(el('span', { className: 'ks-lightbox-thumb-badge is-masked', text: '面具' }));
        }
        if (!isSafe) {
          badgeNodes.push(el('span', { className: 'ks-lightbox-thumb-badge is-intimate', text: '私密' }));
        }
        if (badgeNodes.length > 0) {
          mediaChildren.push(el('div', { className: 'ks-lightbox-thumb-badges' }, badgeNodes));
        }
        const thumbBtn = el('button', {
          type: 'button',
          className: `ks-lightbox-thumb${isActive ? ' is-active' : ''}`,
          dataset: {
            ksLightboxThumb: '1',
            ksVariantId: safeText(item.variantId || String(idx)),
            ksSafe: isSafe ? 'true' : 'false',
          },
          attrs: {
            'aria-current': isActive ? 'true' : 'false',
            'aria-pressed': isActive ? 'true' : 'false',
            title: safeText(item.fullLabel || item.title),
          },
          on: {
            click: ev => {
              ev.stopPropagation?.();
              selectGalleryIndex(idx, { notifyVariant: true });
            },
          },
        }, [
          el('div', { className: 'ks-lightbox-thumb-media' }, mediaChildren),
          el('span', { className: 'ks-lightbox-thumb-label', text: safeText(item.thumbLabel || item.title) }),
        ]);
        filmstripTrack.appendChild(thumbBtn);
      });
    };

    const loadLightboxSource = (srcUrl, useDualDomain, alternateUrl, altIsDual, fallbackSrc) => {
      const tryFallbackOrAlt = () => {
        if (alternateUrl && alternateUrl !== srcUrl) {
          loadLightboxSource(alternateUrl, altIsDual, '', false, fallbackSrc);
          return;
        }
        if (fallbackSrc) {
          imgEl.hidden = false;
          if (imgEl.style && imgEl.style.display === 'none') imgEl.style.display = '';
          imgEl.src = fallbackSrc;
        }
      };
      if (useDualDomain) {
        media.attachDualDomainImage(imgEl, srcUrl, {
          hostRef: HOST,
          hideOnFail: !alternateUrl && !fallbackSrc,
          onAllFailed: tryFallbackOrAlt,
        });
      } else {
        try { imgEl.__ksMediaCleanup?.(); } catch {}
        imgEl.hidden = false;
        if (imgEl.style && imgEl.style.display === 'none') imgEl.style.display = '';
        imgEl.onerror = () => {
          imgEl.onerror = null;
          tryFallbackOrAlt();
        };
        imgEl.src = srcUrl;
      }
    };

    const renderCurrent = () => {
      const cur = galleryItems[currentIndex] || galleryItems[0];
      if (!cur) return;
      const dual = hasDualLightboxVariants(cur);
      if (dual) {
        if (activeVariant !== 'wide' && activeVariant !== 'vertical') {
          activeVariant = resolveDefaultLightboxVariant(opts.preferredVariant || '');
        }
      }
      syncVariantButtons(cur, dual);
      syncLightboxMaskBtn();
      syncFilmstripActive();

      const useWide = dual ? activeVariant === 'wide' : Boolean(cur.wideUrl && !cur.verticalUrl);
      const chosenUrl = useWide ? cur.wideUrl : (cur.verticalUrl || cur.src);
      const chosenDualDomain = useWide ? Boolean(cur.wideIsDualDomain) : Boolean(cur.verticalIsDualDomain);
      const altUrl = dual ? (useWide ? cur.verticalUrl : cur.wideUrl) : '';
      const altDualDomain = dual ? (useWide ? Boolean(cur.verticalIsDualDomain) : Boolean(cur.wideIsDualDomain)) : false;

      imgEl.alt = cur.title;
      const countSuffix = galleryItems.length > 1 ? ` (${currentIndex + 1} / ${galleryItems.length})` : '';
      const variantSuffix = dual ? (useWide ? ' · 横版 CG' : ' · 竖版立绘') : '';
      const displayTitle = dual
        ? (safeText(cur.title).replace(/\s*[·•]\s*立绘$/, '').trim() || cur.title)
        : cur.title;
      captionEl.textContent = `${displayTitle}${variantSuffix}${countSuffix}`;
      if (cur.variantId) {
        writeDataAttr(overlay, 'data-ks-lightbox-variant-id', 'ksLightboxVariantId', cur.variantId);
      }

      loadLightboxSource(chosenUrl, chosenDualDomain, altUrl, altDualDomain, cur.fallbackSrc);
      applyZoom(1);
    };

    const notifyVariantSelected = cur => {
      if (!hasVariantCatalogMode || !cur?.variant) return;
      if (onSelectVariantCb) {
        try {
          onSelectVariantCb(cur.variant, {
            charId: variantCharId,
            formName: variantFormName,
            variantId: cur.variant.id,
            manual: true,
          });
        } catch {}
      } else if (variantCharId) {
        selectCharacterVariant(variantCharId, cur.variant.id, {
          formName: variantFormName,
          state: opts.state || null,
          manual: true,
          source: 'lightbox',
        });
      }
    };

    const selectGalleryIndex = (idx, { notifyVariant = false } = {}) => {
      if (!galleryItems.length) return;
      currentIndex = Math.max(0, Math.min(galleryItems.length - 1, Number(idx) || 0));
      renderCurrent();
      if (notifyVariant) {
        notifyVariantSelected(galleryItems[currentIndex]);
      }
    };

    const switchVariant = nextVar => {
      const cur = galleryItems[currentIndex] || galleryItems[0];
      if (!hasDualLightboxVariants(cur)) return false;
      const normalized = (nextVar === 'wide' || nextVar === 'horizontal' || nextVar === 'cg')
        ? 'wide'
        : ((nextVar === 'vertical' || nextVar === 'portrait') ? 'vertical' : '');
      if (!normalized || normalized === activeVariant) return false;
      activeVariant = normalized;
      renderCurrent();
      return true;
    };

    const step = delta => {
      if (galleryItems.length <= 1) return;
      const nextIdx = (currentIndex + delta + galleryItems.length) % galleryItems.length;
      selectGalleryIndex(nextIdx, { notifyVariant: hasVariantCatalogMode });
    };

    const prevBtn = el('button', {
      type: 'button',
      className: 'ks-btn ks-btn-sm ks-lightbox-nav',
      text: '‹ 上一张',
      hidden: galleryItems.length <= 1,
      dataset: { ksLightboxAction: 'prev' },
      on: { click: ev => { ev.stopPropagation?.(); step(-1); } },
    });
    const nextBtn = el('button', {
      type: 'button',
      className: 'ks-btn ks-btn-sm ks-lightbox-nav',
      text: '下一张 ›',
      hidden: galleryItems.length <= 1,
      dataset: { ksLightboxAction: 'next' },
      on: { click: ev => { ev.stopPropagation?.(); step(1); } },
    });
    const navPair = el('div', {
      className: 'ks-lightbox-nav-pair',
      hidden: galleryItems.length <= 1,
      dataset: { ksLightboxNavPair: '1' },
    }, [prevBtn, nextBtn]);

    const toolbar = el('div', {
      className: 'ks-lightbox-toolbar',
      on: { click: ev => ev.stopPropagation?.() },
    }, [
      captionEl,
      el('div', { className: 'ks-btn-row' }, [
        lightboxSafeBtn,
        lightboxMaskBtn,
        variantBar,
        navPair,
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm',
          text: '-',
          title: '缩小',
          dataset: { ksLightboxAction: 'zoom-out' },
          on: { click: ev => { ev.stopPropagation?.(); applyZoom(zoom - 0.25); } },
        }),
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm',
          dataset: { ksLightboxAction: 'zoom-reset' },
          title: '重置为 100%',
          on: { click: ev => { ev.stopPropagation?.(); applyZoom(1); } },
        }, [zoomLabel]),
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm',
          text: '+',
          title: '放大',
          dataset: { ksLightboxAction: 'zoom-in' },
          on: { click: ev => { ev.stopPropagation?.(); applyZoom(zoom + 0.25); } },
        }),
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm ks-btn-primary',
          text: '关闭',
          attrs: { 'aria-label': '关闭全屏预览' },
          dataset: { ksLightboxAction: 'close' },
          on: { click: ev => { ev.stopPropagation?.(); closeLightbox(); } },
        }),
      ]),
    ]);

    const stage = el('div', {
      className: 'ks-lightbox-stage',
      on: {
        click: ev => { if (ev.target === stage) closeLightbox(); },
        wheel: ev => {
          ev.preventDefault?.();
          const dir = Number(ev.deltaY) > 0 ? -0.2 : 0.2;
          applyZoom(zoom + dir);
        },
      },
    }, [imgEl]);

    const overlay = el('div', {
      id: LIGHTBOX_ID,
      className: 'ks-lightbox-overlay',
      dataset: { ksSafeMode: getSafeMode() ? 'true' : 'false' },
      attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': '全屏视觉缩放灯箱' },
      on: { click: ev => { if (ev.target === overlay) closeLightbox(); } },
    }, [toolbar, stage, filmstripEl]);

    lightboxKeyHandler = ev => {
      const k = safeText(ev?.key);
      if (k === 'Escape') {
        ev.preventDefault?.();
        closeLightbox();
      } else if (k === 'ArrowLeft') {
        ev.preventDefault?.();
        step(-1);
      } else if (k === 'ArrowRight') {
        ev.preventDefault?.();
        step(1);
      } else if (k === '+' || k === '=') {
        ev.preventDefault?.();
        applyZoom(zoom + 0.25);
      } else if (k === '-') {
        ev.preventDefault?.();
        applyZoom(zoom - 0.25);
      } else if (k === '0') {
        ev.preventDefault?.();
        applyZoom(1);
      }
    };
    try { DOC.addEventListener?.('keydown', lightboxKeyHandler); } catch {}
    if (HOST && HOST !== DOC && HOST.document !== DOC) {
      try { HOST.addEventListener?.('keydown', lightboxKeyHandler); } catch {}
    }

    const syncSafeModeInLightbox = enabled => {
      syncLightboxSafeBtn(enabled);
      if (!hasVariantCatalogMode) return;
      const prevId = galleryItems[currentIndex]?.variantId || '';
      liveCatalog = resolveLiveVariantCatalog(enabled);
      const nextItems = buildItemsFromCatalog(liveCatalog);
      if (nextItems.length > 0) {
        galleryItems = nextItems;
        const keepIdx = prevId ? galleryItems.findIndex(it => it.variantId === prevId) : -1;
        currentIndex = keepIdx >= 0 ? keepIdx : 0;
        navPair.hidden = galleryItems.length <= 1;
        prevBtn.hidden = galleryItems.length <= 1;
        nextBtn.hidden = galleryItems.length <= 1;
        renderFilmstrip();
        renderCurrent();
      }
    };

    DOC.body.appendChild(overlay);
    renderFilmstrip();
    renderCurrent();

    const controller = {
      ok: true,
      overlay,
      get count() { return galleryItems.length; },
      getZoom: () => zoom,
      setZoom: applyZoom,
      getVariant: () => activeVariant,
      setVariant: switchVariant,
      getActiveVariantId: () => galleryItems[currentIndex]?.variantId || '',
      hasDualVariants: () => hasDualLightboxVariants(galleryItems[currentIndex]),
      selectVariantId: vid => {
        const idx = galleryItems.findIndex(it => it.variantId === vid);
        if (idx < 0) return false;
        selectGalleryIndex(idx, { notifyVariant: true });
        return true;
      },
      syncSafeMode: syncSafeModeInLightbox,
      next: () => step(1),
      prev: () => step(-1),
      close: closeLightbox,
    };
    activeLightboxController = controller;
    return controller;
  }

  function openLightbox(options = {}) {
    if (destroyed || !DOC || !DOC.body) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const state = opts.state || currentState();
    const hint = safeText(opts.source || '').trim().toLowerCase();

    // Stage v0.3.9: When inspecting a character portrait with multi-variant catalog (or masked variants),
    // launch full Filmstrip + Boss Key + Mask Toggle lightbox with reverse sync to the status bar!
    if (hint === 'portrait' || hint === 'role' || hint === 'avatar' || !hint) {
      const roles = collectMergedRoles(state);
      const focusRoleId = safeText(opts.roleId || lastClickedRoleId || '').trim();
      const focusRole = roles.find(r => r.id === focusRoleId) || roles[0] || null;
      if (focusRole) {
        const vis = resolveCharacterVisual(focusRole.id, focusRole.profile, focusRole.currentForm, state);
        if (!vis.hasCustomPortrait && vis.variantInfo && (vis.variantInfo.hasMultiple || vis.variantInfo.hasMaskedVariants)) {
          return mountLightboxGallery([], 0, {
            preferredVariant: opts.preferredVariant || '',
            useVariantCatalog: true,
            charId: focusRole.id,
            formName: vis.effectiveForm,
            displayName: focusRole.displayName,
            activeVariantId: vis.activeVariantId,
            state,
            fallbackSrc: vis.fallbackSvg,
            onSelectVariant: variant => {
              selectCharacterVariant(focusRole.id, variant.id, {
                formName: vis.effectiveForm,
                state,
                manual: true,
                source: 'lightbox-filmstrip',
              });
            },
          });
        }
      }
    } else if (hint === 'player') {
      const playerVis = resolvePlayerVisual(state);
      if (playerVis.source === 'canon' && playerVis.charId && playerVis.variantInfo && (playerVis.variantInfo.hasMultiple || playerVis.variantInfo.hasMaskedVariants)) {
        return mountLightboxGallery([], 0, {
          preferredVariant: opts.preferredVariant || '',
          useVariantCatalog: true,
          charId: playerVis.charId,
          formName: playerVis.effectiveForm,
          displayName: playerVis.displayName,
          activeVariantId: playerVis.activeVariantId,
          state,
          fallbackSrc: playerVis.fallbackSvg,
          onSelectVariant: variant => {
            selectCharacterVariant(playerVis.charId, variant.id, {
              formName: playerVis.effectiveForm,
              state,
              manual: true,
              source: 'lightbox-filmstrip',
            });
          },
        });
      }
    }

    const { items, initialIndex } = buildLightboxGallery(
      opts.source || '',
      opts.roleId || lastClickedRoleId,
      state,
    );
    return mountLightboxGallery(items, initialIndex, {
      preferredVariant: opts.preferredVariant || '',
    });
  }

  function openImageLightbox(options = {}) {
    if (destroyed || !DOC || !DOC.body) return null;
    const opts = (options && typeof options === 'object') ? options : {};
    const media = resolveMediaHelper();
    const pickSafeLightboxUrl = raw => {
      const s = safeText(raw).trim();
      if (!s || /[\u0000-\u001f\u007f]/.test(s)) return '';
      if (s.startsWith('data:image/')) return s;
      return normalizeCustomImageUrl(s, { allowTrustedBlob: true }).ok ? s : '';
    };
    const isManagedMediaUrl = url => {
      if (!url) return false;
      if (typeof opts.isDualDomain === 'boolean') return opts.isDualDomain;
      return Boolean(media.toFallbackMediaUrl(url));
    };

    const charId = safeText(opts.charId || opts.roleId || '').trim();
    const formName = safeText(opts.formName || opts.form || '').trim();
    const explicitCatalog = Array.isArray(opts.catalog) ? opts.catalog.filter(v => v && typeof v === 'object' && v.id) : null;
    const hasExplicitSingleUrl = Boolean(pickSafeLightboxUrl(opts.url || opts.src));

    // Stage v0.3.9: Support variant catalog + filmstrip + mask toggle + boss key (used by Console & 04_ks_phone.js!)
    if ((explicitCatalog && explicitCatalog.length > 0) || (charId && !hasExplicitSingleUrl)) {
      const state = opts.state || currentState();
      const effForm = charId
        ? resolveSpoilerSafeVisualForm(charId, formName, getParsedCharacter(charId), state)
        : formName;
      const resolvedCat = explicitCatalog
        ? explicitCatalog.filter(v => !getSafeMode() || isVariantEntrySafe(v))
        : media.getCharacterVariantCatalog(charId, effForm, { safeMode: getSafeMode() }, REG);
      if (Array.isArray(resolvedCat) && (resolvedCat.length >= 2 || (explicitCatalog && resolvedCat.length >= 1) || resolvedCat.some(v => v.masked === true))) {
        const displayName = safeText(
          opts.displayName
          || opts.title
          || REG.characters?.[charId]?.name
          || getParsedCharacter(charId)?.displayName
          || '视觉预览',
        ).trim();
        const activeId = safeText(opts.activeVariantId || '').trim()
          || (charId ? resolveCharacterActiveVariant(charId, getParsedCharacter(charId), effForm, state).activeVariant?.id : '')
          || resolvedCat[0]?.id
          || 'default';
        return mountLightboxGallery([], 0, {
          preferredVariant: opts.preferredVariant || '',
          useVariantCatalog: true,
          charId,
          formName: effForm,
          displayName,
          catalog: explicitCatalog || undefined,
          activeVariantId: activeId,
          isDualDomain: opts.isDualDomain,
          fallbackSrc: opts.fallbackSrc,
          state,
          onSelectVariant: (variant, ctxInfo) => {
            if (charId && variant?.id) {
              selectCharacterVariant(charId, variant.id, {
                formName: effForm,
                state,
                manual: true,
                source: 'lightbox-filmstrip',
              });
            }
            if (typeof opts.onSelectVariant === 'function') {
              try { opts.onSelectVariant(variant, ctxInfo); } catch {}
            }
          },
        });
      }
    }

    let wideUrl = pickSafeLightboxUrl(opts.wideUrl);
    let verticalUrl = pickSafeLightboxUrl(opts.verticalUrl);
    const genericUrl = pickSafeLightboxUrl(opts.url || opts.src);

    if (!verticalUrl && genericUrl && genericUrl !== wideUrl) {
      verticalUrl = genericUrl;
    }
    if (!verticalUrl && !wideUrl && charId) {
      const vis = resolveCharacterVisual(charId, getParsedCharacter(charId), formName, opts.state || null);
      verticalUrl = pickSafeLightboxUrl(vis.portraitUrl || vis.avatarUrl);
      wideUrl = pickSafeLightboxUrl(vis.portraitWideUrl);
    }

    const primarySrc = verticalUrl || wideUrl || genericUrl;
    if (!primarySrc) return null;

    const item = {
      src: primarySrc,
      verticalUrl,
      wideUrl,
      title: safeText(opts.title, '视觉预览'),
      kind: 'image',
      isDualDomain: isManagedMediaUrl(primarySrc),
      verticalIsDualDomain: isManagedMediaUrl(verticalUrl || primarySrc),
      wideIsDualDomain: isManagedMediaUrl(wideUrl),
      fallbackSrc: pickSafeLightboxUrl(opts.fallbackSrc),
    };
    return mountLightboxGallery([item], 0, {
      preferredVariant: opts.preferredVariant || '',
    });
  }

  function hydrateRoleSection(root, state, roles, options = {}) {
    roleContextByRoot.set(root, { state, roles, fromOverride: Boolean(options?.fromOverride) });
    const rail = queryOne(root, '[data-field="relationRail"]');
    if (!roles.length) {
      if (rail) {
        clearNode(rail);
        rail.appendChild(el('span', { className: 'ks-empty', text: '当前尚无登场角色' }));
      }
      setFieldText(root, 'name', '尚未邂逅角色');
      queryAll(root, '[data-field="roleCodename"]').forEach(node => {
        node.textContent = '';
        node.hidden = true;
      });
      queryAll(root, '[data-field="characterRoles"]').forEach(node => {
        node.textContent = '';
        node.hidden = true;
      });
      queryAll(root, '[data-field="characterSubtitle"]').forEach(node => {
        node.textContent = '在对话中结识伙伴后将在此展示档案';
        node.hidden = false;
      });
      syncStatusRootBackdrop(root, state);
      return;
    }

    // Stage 2.9 P0 Fix: Per-root isolated selected role state (historical floors NEVER clobber latest floor!)
    const roleReadOnly = isHistoricalFloor(root);
    const isLatestRoot = !roleReadOnly;
    const preferredRoleId = selectedRoleByRoot.get(root)
      || readDataAttr(root, 'data-ks-selected-role', 'ksSelectedRole')
      || (isLatestRoot ? lastClickedRoleId : '');
    let activeRole = roles.find(r => r.id === preferredRoleId) || roles[0];
    selectedRoleByRoot.set(root, activeRole.id);
    writeDataAttr(root, 'data-ks-selected-role', 'ksSelectedRole', activeRole.id);
    if (isLatestRoot && !lastClickedRoleId) {
      lastClickedRoleId = activeRole.id;
    }

    const media = resolveMediaHelper();
    if (rail) {
      const existingBtns = queryAll(rail, 'button[data-ks-role-id]');
      const canReuseInPlace = existingBtns.length === roles.length
        && roles.every((r, idx) => readDataAttr(existingBtns[idx], 'data-ks-role-id', 'ksRoleId') === r.id);

      const applyRailAvatar = (avatarSpan, role, vis) => {
        clearNode(avatarSpan);
        if (avatarSpan.style) avatarSpan.style.backgroundColor = vis.avatarBg;
        if (vis.avatarIsDualDomain || vis.hasCustomAvatar) {
          const railCrop = vis.avatarCrop || media.getCharacterAvatarCrop(role.id, REG);
          writeDataAttr(avatarSpan, 'data-ks-crop', 'ksCrop', railCrop);
          writeDataAttr(avatarSpan, 'data-avatar-crop', 'avatarCrop', railCrop);
          const railImg = el('img', {
            className: 'ks-rail-avatar-img',
            dataset: { ksCrop: railCrop, avatarCrop: railCrop },
            attrs: { alt: role.displayName, decoding: 'async', referrerpolicy: 'no-referrer' },
          });
          avatarSpan.appendChild(railImg);
          if (vis.avatarIsDualDomain) {
            media.attachDualDomainImage(railImg, vis.avatarUrl, {
              hostRef: HOST,
              onAllFailed: () => {
                removeNode(railImg);
                avatarSpan.textContent = vis.monogram;
              },
            });
          } else {
            railImg.src = vis.avatarUrl;
          }
        } else {
          writeDataAttr(avatarSpan, 'data-ks-crop', 'ksCrop', '');
          writeDataAttr(avatarSpan, 'data-avatar-crop', 'avatarCrop', '');
          avatarSpan.textContent = vis.monogram;
        }
      };

      if (canReuseInPlace) {
        // Zero destroy/rebuild on click — preserves rail.scrollLeft verbatim!
        const prevScrollLeft = rail.scrollLeft;
        roles.forEach((role, idx) => {
          const btn = existingBtns[idx];
          const isActive = role.id === activeRole.id;
          btn.classList?.toggle?.('is-active', isActive);
          btn.classList?.toggle?.('custom-is-active', isActive);
          btn.setAttribute?.('aria-pressed', isActive ? 'true' : 'false');
          const nameNode = queryOne(btn, '.ks-rail-name, .custom-ks-rail-name');
          if (nameNode && nameNode.textContent !== role.displayName) {
            nameNode.textContent = role.displayName;
          }
          const dotNode = queryOne(btn, '.ks-dot-present, .custom-ks-dot-present');
          if (dotNode) dotNode.hidden = !role.presence;
          const vis = resolveCharacterVisual(role.id, role.profile, role.currentForm, state);
          const nextRailCrop = vis.avatarCrop || media.getCharacterAvatarCrop(role.id, REG);
          const prevAvatarUrl = readDataAttr(btn, 'data-ks-avatar-url', 'ksAvatarUrl');
          const prevAvatarCrop = readDataAttr(btn, 'data-ks-avatar-crop', 'ksAvatarCrop');
          if (prevAvatarUrl !== (vis.avatarUrl || '') || prevAvatarCrop !== nextRailCrop) {
            writeDataAttr(btn, 'data-ks-avatar-url', 'ksAvatarUrl', vis.avatarUrl || '');
            writeDataAttr(btn, 'data-ks-avatar-crop', 'ksAvatarCrop', nextRailCrop);
            const avatarSpan = queryOne(btn, '.ks-rail-avatar, .custom-ks-rail-avatar');
            if (avatarSpan) applyRailAvatar(avatarSpan, role, vis);
          }
        });
        if (typeof prevScrollLeft === 'number' && rail.scrollLeft !== prevScrollLeft) {
          rail.scrollLeft = prevScrollLeft;
        }
      } else {
        const prevScrollLeft = rail.scrollLeft || 0;
        clearNode(rail);
        roles.forEach(role => {
          const vis = resolveCharacterVisual(role.id, role.profile, role.currentForm, state);
          const nextRailCrop = vis.avatarCrop || media.getCharacterAvatarCrop(role.id, REG);
          const isActive = role.id === activeRole.id;
          const avatarSpan = el('span', {
            className: 'ks-rail-avatar',
            style: { backgroundColor: vis.avatarBg },
          });
          applyRailAvatar(avatarSpan, role, vis);
          const btn = el('button', {
            type: 'button',
            className: `ks-rail-item${isActive ? ' is-active' : ''}`,
            dataset: { ksRoleId: role.id, ksAvatarUrl: vis.avatarUrl || '', ksAvatarCrop: nextRailCrop },
            attrs: { 'aria-pressed': isActive ? 'true' : 'false' },
            on: {
              click: ev => {
                ev?.stopPropagation?.();
                closeVariantPopover(root);
                selectedRoleByRoot.set(root, role.id);
                writeDataAttr(root, 'data-ks-selected-role', 'ksSelectedRole', role.id);
                if (!isHistoricalFloor(root)) {
                  lastClickedRoleId = role.id;
                }
                const latestCtx = roleContextByRoot.get(root);
                const floorIdx = getStatusRootFloorIndex(root);
                const floorState = Number.isInteger(floorIdx) && floorIdx >= 0 ? readFloorStatData(floorIdx) : null;
                const liveCandidates = isHistoricalFloor(root)
                  ? [latestCtx?.fromOverride ? latestCtx?.state : floorState, latestCtx?.state, floorState, currentState()]
                  : [latestCtx?.fromOverride ? latestCtx?.state : floorState, latestCtx?.state, currentState(), floorState];
                const liveState = liveCandidates.find(st => st && st.角色状态?.[role.id])
                  || liveCandidates.find(Boolean)
                  || currentState();
                const liveRoles = collectMergedRoles(liveState);
                hydrateRoleSection(root, liveState, liveRoles.length ? liveRoles : (latestCtx?.roles || roles), {
                  fromOverride: Boolean(latestCtx?.fromOverride && liveState === latestCtx.state),
                });
              },
            },
          }, [
            avatarSpan,
            el('span', { className: 'ks-rail-name', text: role.displayName }),
            el('span', { className: 'ks-dot-present', title: '当前在场', hidden: !role.presence }),
          ]);
          rail.appendChild(btn);
        });
        if (prevScrollLeft > 0) rail.scrollLeft = prevScrollLeft;
      }

      // P2-UX-29-03 / V030-UI-03: Gently scroll active rail pill into view ONLY if genuinely clipped outside visible rail viewport
      ensureActiveRailPillVisible(root, activeRole.id);
    }

    const vis = resolveCharacterVisual(activeRole.id, activeRole.profile, activeRole.currentForm, state);
    const activeCrop = vis.avatarCrop || media.getCharacterAvatarCrop(activeRole.id, REG);
    const hasAvatar = Boolean(vis.avatarUrl);
    const monoNodes = queryAll(root, '[data-field="monogram"]');
    monoNodes.forEach(mono => {
      mono.textContent = vis.monogram;
      mono.hidden = hasAvatar;
    });
    queryAll(root, '[data-field="avatar"]').forEach(img => {
      if (img.tagName === 'IMG') {
        img.alt = activeRole.displayName;
        writeDataAttr(img, 'data-ks-crop', 'ksCrop', activeCrop);
        if (vis.avatarIsDualDomain) {
          media.attachDualDomainImage(img, vis.avatarUrl, {
            hostRef: HOST,
            onAllFailed: () => {
              monoNodes.forEach(mono => {
                mono.textContent = vis.monogram;
                mono.hidden = false;
              });
            },
          });
        } else {
          try { img.__ksMediaCleanup?.(); } catch {}
          img.src = vis.avatarUrl;
          img.hidden = !hasAvatar;
          if (img.style && img.style.display === 'none') img.style.display = '';
        }
      }
    });
    // Stage v0.3.2 Task 2: Option A full-backdrop portrait sync (tab-aware + dual-layer crossfade + suppresses world scene clash)
    syncStatusRootBackdrop(root, state);

    // Stage v0.3.2 Task 3: Semantic deduplicated role header (fixes Munin 3x repeat & V031-UI-03 Perlica!)
    const headerMeta = dedupeRoleHeaderMeta({
      displayName: activeRole.displayName,
      codename: activeRole.codename,
      identityTag: activeRole.identityTag,
      faction: activeRole.faction,
    });

    setFieldText(root, 'name', activeRole.displayName);
    queryAll(root, '[data-field="roleCodename"]').forEach(node => {
      node.textContent = headerMeta.headerCodename;
      node.hidden = !headerMeta.headerCodename;
    });
    queryAll(root, '[data-field="characterRoles"]').forEach(node => {
      node.textContent = headerMeta.headerRoleTag;
      node.hidden = !headerMeta.headerRoleTag;
    });
    queryAll(root, '[data-field="characterSubtitle"]').forEach(node => {
      node.textContent = headerMeta.characterSubtitle;
      node.hidden = headerMeta.subtitleHidden;
    });
    setFieldText(root, 'presence', activeRole.presence ? '当前在场' : '暂不在场');
    // A-P1-07: Hide default '非性爱状态' badge on normal scenes; show only when intimacy scene is active!
    const showIntimacyBadge = Boolean(activeRole.intimacy && activeRole.intimacy !== '非性爱状态');
    queryAll(root, '[data-field="intimacy"]').forEach(node => {
      node.textContent = activeRole.intimacy;
      node.hidden = !showIntimacyBadge;
    });
    setFieldText(root, 'characterAffection', String(activeRole.affection));
    setFieldText(root, 'characterRelationshipStage', activeRole.affectionStage);
    setFieldText(root, 'characterTrust', `${activeRole.trust} (${activeRole.trustStage})`);
    setFieldText(root, 'characterDesire', `${activeRole.desire} (${activeRole.desireStage})`);
    // V022-UI-01 + Stage 3 + V032-AI-01: Pure UI-layer presentation masking (ZERO statData/WB mutation!)
    const spoilerMasked = isCharacterSpoilerMasked(activeRole.id, state);
    const roleExtraSpoilerRe = isSylphyFitzGuarded(activeRole.id, state)
      ? SYLPHY_CH4_SPOILER_RE
      : (isNanahoshiMaskedStage(activeRole.id, state) ? NANAHOSHI_PRE5_SPOILER_RE : null);
    const hasSpoilerToken = str => Boolean(
      MASKED_SPOILER_TEXT_RE.test(str) || (roleExtraSpoilerRe && roleExtraSpoilerRe.test(str)),
    );
    const maskFieldText = val => (spoilerMasked ? maskBelowFoldText(val, { extraRe: roleExtraSpoilerRe }) : val);
    const appendSpoilerLockedRow = box => {
      box.appendChild(el('div', { className: 'ks-list-row ks-spoiler-mask-row' }, [
        el('span', {
          className: 'ks-tag ks-tag-locked',
          text: MASKED_UNLOCK_LABEL,
          dataset: { ksSpoilerMasked: '1' },
        }),
      ]));
    };

    const rawAttitudeDisplay = activeRole.attitudeDisplay || activeRole.attitude;
    const maskedAttitudeDisplay = rawAttitudeDisplay ? maskFieldText(rawAttitudeDisplay) : '未记录';
    setFieldText(root, 'characterAttitude', maskedAttitudeDisplay || '未记录');

    // Stage 2.9 Task 3: World-adaptive detail boxes (hide bondAffinity unless world enables it; hide blank gear/mark!)
    const roleWorldCfg = getWorldEntry(state?.世界?.作品ID);
    const showBondAffinity = roleWorldCfg?.statusBarConfig?.showBondAffinity === true;
    const gearDisplay = activeRole.exclusiveGear ? maskFieldText(activeRole.exclusiveGear) : '';
    const markDisplay = activeRole.specialMark ? maskFieldText(activeRole.specialMark) : '';
    const rawInnerThought = safeText(activeRole.innerThought || '').trim();
    const maskedInnerThought = rawInnerThought ? maskFieldText(rawInnerThought) : '本轮心里话尚未更新';

    setFieldText(root, 'combatPower', activeRole.power);
    setFieldText(root, 'affinity', activeRole.bondAffinity || '');
    setFieldText(root, 'exclusiveGear', gearDisplay || '无');
    setFieldText(root, 'specialMark', markDisplay || '无');
    const isEmptyThought = !rawInnerThought;
    queryAll(root, '[data-field="innerThought"]').forEach(node => {
      node.textContent = maskedInnerThought || '本轮心里话尚未更新';
      node.classList?.toggle?.('ks-empty-compact', isEmptyThought);
      const sec = findAncestor(node, n => n.tagName === 'SECTION');
      if (sec) writeDataAttr(sec, 'data-ks-empty', 'ksEmpty', isEmptyThought ? 'true' : 'false');
    });

    queryAll(root, '[data-ks-detail="bondAffinity"]').forEach(box => {
      box.hidden = !showBondAffinity || isBlankDisplayValue(activeRole.bondAffinity);
    });
    queryAll(root, '[data-ks-detail="signatureGear"]').forEach(box => {
      box.hidden = isBlankDisplayValue(gearDisplay);
    });
    queryAll(root, '[data-ks-detail="specialMark"]').forEach(box => {
      box.hidden = isBlankDisplayValue(markDisplay);
    });

    // Dual-Form / Alias Switcher (D-07 canonical display names!)
    const formBars = queryAll(root, '[data-field="roleFormBar"], [data-field="formSwitchSlot"]');
    formBars.forEach(bar => {
      clearNode(bar);
      if (activeRole.forms.length > 1) {
        bar.hidden = false;
        bar.appendChild(el('span', { className: 'ks-form-label', text: '形态：' }));
        activeRole.forms.forEach(formName => {
          const isCurrent = formName === activeRole.currentForm;
          const formBtn = el('button', {
            type: 'button',
            className: `ks-form-btn${isCurrent ? ' is-active' : ''}`,
            text: formName,
            disabled: roleReadOnly,
            dataset: { ksFormTarget: formName, ksRoleId: activeRole.id },
            attrs: {
              'aria-pressed': isCurrent ? 'true' : 'false',
              'aria-disabled': roleReadOnly ? 'true' : 'false',
            },
          });
          formBtn.addEventListener('click', withButtonLock(formBtn, async ev => {
            ev.stopPropagation();
            if (isHistoricalFloor(root)) {
              showToast('info', '历史楼层为只读快照，无法切换形态。');
              return;
            }
            await switchCharacterForm(activeRole.id, formName);
          }));
          bar.appendChild(formBtn);
        });
      } else {
        bar.hidden = true;
      }
    });

    // World-specific Extension Attributes chips (V022-UI-01 pure DOM masking + #860 A-P2-01 strip meta stage-diff hints + Stage 2.9 hide empty section)
    const sanitizeExtensionDisplayValue = rawVal => {
      let s = stripDisplayMarkdown(safeText(rawVal)).trim();
      if (!s) return '';
      s = s
        .replace(/[（(][^）)]*(?:见阶段差异|详见阶段差异|阶段差异)[^）)]*[）)]/g, '')
        .replace(/[，,；;、/\s]*(?:高幕觉醒|后期觉醒|觉醒)?变化?(?:详)?见阶段差异[^，,；;。)]*/g, '')
        .replace(/(?:详)?见阶段差异/g, '')
        .replace(/^[，,；;、/\s]+|[，,；;、/\s]+$/g, '')
        .trim();
      return s;
    };
    let hasVisibleExtraTraits = false;
    queryAll(root, '[data-field="roleExtensions"]').forEach(extBox => {
      clearNode(extBox);
      let entries = Object.entries(activeRole.extensions || {}).filter(([, v]) => !isBlankDisplayValue(v));
      if (spoilerMasked) {
        entries = entries.filter(([k, v]) => {
          const valStr = safeText(v);
          return !MASKED_EXT_KEY_RE.test(k) && !MASKED_EXT_KEY_RE.test(valStr) && !hasSpoilerToken(valStr);
        });
      }
      const cleanedEntries = entries
        .map(([k, v]) => [k, sanitizeExtensionDisplayValue(v)])
        .filter(([, cleaned]) => Boolean(cleaned) && !isBlankDisplayValue(cleaned));
      if (!cleanedEntries.length) {
        extBox.hidden = true;
        return;
      }
      hasVisibleExtraTraits = true;
      extBox.hidden = false;
      cleanedEntries.forEach(([k, cleanedVal]) => {
        extBox.appendChild(el('span', { className: 'ks-ext-chip' }, [
          el('span', { className: 'ks-ext-key', text: `${k}：` }),
          el('strong', { text: cleanedVal }),
        ]));
      });
    });
    queryAll(root, '[data-ks-section="extraTraits"]').forEach(sec => {
      sec.hidden = !hasVisibleExtraTraits;
    });

    // Appearance & Outfit (Character Format v1 multi-line clean, 阶段差异 stripped + V022-UI-01 pure DOM masking!)
    const rawAppText = activeRole.appearanceLines.length
      ? activeRole.appearanceLines.join('；')
      : activeRole.appearance.外貌;
    const rawOutfitText = activeRole.outfitLines.length
      ? activeRole.outfitLines.join('；')
      : [activeRole.appearance.上装, activeRole.appearance.下装, activeRole.appearance.饰品, activeRole.appearance.其他]
          .filter(s => s && s !== '未记录').join('；') || '未记录';
    setFieldText(root, 'roleAppearance', stripDisplayMarkdown(maskFieldText(rawAppText || '未记录')));
    setFieldText(root, 'roleOutfit', stripDisplayMarkdown(maskFieldText(rawOutfitText)));
    setFieldText(root, 'outfitAppearance', stripDisplayMarkdown(maskFieldText(activeRole.appearance.外貌)));
    setFieldText(root, 'outfitTop', stripDisplayMarkdown(maskFieldText(activeRole.appearance.上装)));
    setFieldText(root, 'outfitBottom', stripDisplayMarkdown(maskFieldText(activeRole.appearance.下装)));
    setFieldText(root, 'outfitAccessory', stripDisplayMarkdown(maskFieldText(activeRole.appearance.饰品)));
    setFieldText(root, 'outfitOther', stripDisplayMarkdown(maskFieldText(activeRole.appearance.其他)));

    // Abilities (V022-UI-01 pure DOM masking + V023-UI-04 deduplicate 说明/现实作用 + V023-UI-05 strip raw **)
    queryAll(root, '[data-field="roleAbilities"], [data-field="abilityList"]').forEach(box => {
      clearNode(box);
      const entries = Object.entries(activeRole.abilities || {});
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '暂无已记录能力' }));
        return;
      }
      let maskedAbilities = 0;
      entries.forEach(([abName, abData]) => {
        let rawDesc = '';
        if (typeof abData === 'string') {
          rawDesc = abData;
        } else {
          const explain = safeText(abData?.说明).trim();
          const effect = safeText(abData?.现实作用).trim();
          const cond = safeText(abData?.使用条件).trim();
          const parts = [];
          if (explain) parts.push(explain);
          if (effect && effect !== explain) parts.push(effect);
          if (cond) parts.push(`条件：${cond}`);
          rawDesc = parts.join(' · ');
        }
        const desc = stripDisplayMarkdown(rawDesc);
        const cleanAbName = stripDisplayMarkdown(abName);
        if (spoilerMasked && (hasSpoilerToken(cleanAbName) || hasSpoilerToken(desc))) {
          maskedAbilities += 1;
          return;
        }
        box.appendChild(el('div', { className: 'ks-list-row' }, [
          el('strong', { text: cleanAbName }),
          desc ? el('div', { className: 'ks-list-row-desc', text: desc }) : null,
        ]));
      });
      if (maskedAbilities > 0) appendSpoilerLockedRow(box);
    });

    // Relationships clues (V022-UI-01 pure DOM masking + V023-UI-05 strip raw **)
    queryAll(root, '[data-field="roleRelationships"], [data-field="relationshipList"]').forEach(box => {
      clearNode(box);
      if (activeRole.relationships.length) {
        let maskedRels = 0;
        activeRole.relationships.forEach(rel => {
          const targetName = stripDisplayMarkdown(rel.target);
          const summaryText = stripDisplayMarkdown(rel.summary || '');
          const detailText = stripDisplayMarkdown(
            [rel.summary, ...(Array.isArray(rel.details) ? rel.details : [])].filter(Boolean).join('；'),
          );
          const isMaskedSecretRelTarget = activeRole.id === 'SP-CHAR-CINDERELLA-001' && targetName === '红蔷薇';
          if (spoilerMasked && (isMaskedSecretRelTarget || hasSpoilerToken(targetName))) {
            maskedRels += 1;
            return;
          }
          if (spoilerMasked && summaryText && hasSpoilerToken(summaryText)) {
            const safeSummary = maskBelowFoldText(summaryText, { fallbackLabel: '', extraRe: roleExtraSpoilerRe });
            if (!safeSummary || DANGLING_CONJUNCTION_RE.test(safeSummary)) {
              maskedRels += 1;
              return;
            }
          }
          if (spoilerMasked && hasSpoilerToken(detailText)) {
            const safeDetail = maskBelowFoldText(detailText, { fallbackLabel: '', extraRe: roleExtraSpoilerRe });
            if (!safeDetail || DANGLING_CONJUNCTION_RE.test(safeDetail)) {
              maskedRels += 1;
              return;
            }
            box.appendChild(el('div', { className: 'ks-list-row' }, [
              el('strong', { text: targetName }),
              el('div', { className: 'ks-list-row-desc', text: safeDetail }),
            ]));
            return;
          }
          box.appendChild(el('div', { className: 'ks-list-row' }, [
            el('strong', { text: targetName }),
            detailText ? el('div', { className: 'ks-list-row-desc', text: detailText }) : null,
          ]));
        });
        if (maskedRels > 0) appendSpoilerLockedRow(box);
        return;
      }
      const clueEntries = Object.entries(activeRole.relationshipClues || {});
      if (!clueEntries.length) {
        box.appendChild(el('div', { className: 'ks-empty', text: '暂无关系线索' }));
        return;
      }
      let maskedClues = 0;
      clueEntries.forEach(([target, summary]) => {
        const cleanTarget = stripDisplayMarkdown(target);
        const sumText = stripDisplayMarkdown(summary);
        if (spoilerMasked && (hasSpoilerToken(cleanTarget) || hasSpoilerToken(sumText))) {
          maskedClues += 1;
          return;
        }
        box.appendChild(el('div', { className: 'ks-list-row' }, [
          el('strong', { text: cleanTarget }),
          el('div', { className: 'ks-list-row-desc', text: sumText }),
        ]));
      });
      if (maskedClues > 0) appendSpoilerLockedRow(box);
    });

    // Gear & Carried Items (Track 1 / Track 2 backfilled + interactive equip/star + V022-UI-01 pure DOM display copy!)
    queryAll(root, '[data-field="roleGearList"], [data-field="carriedItems"]').forEach(box => {
      if (!spoilerMasked) {
        renderItemBucketList(box, activeRole.gear, '暂无已记录装备或携带物品', {
          interactive: true,
          readOnly: roleReadOnly,
          ownerType: 'role',
          ownerId: activeRole.id,
          sourceRoot: root,
        });
        return;
      }
      const displayGear = {};
      let visibleGearCount = 0;
      let maskedGearCount = 0;
      Object.entries(activeRole.gear || {}).forEach(([bucketLabel, map]) => {
        if (!map || typeof map !== 'object') return;
        const safeMap = {};
        Object.entries(map).forEach(([itemKey, itemVal]) => {
          if (!isSafeKey(itemKey)) return;
          const isObj = itemVal && typeof itemVal === 'object';
          const itemName = isObj ? safeText(itemVal.名称 || itemVal.显示名 || itemKey) : itemKey;
          const itemDesc = isObj ? safeText(itemVal.描述 || itemVal.说明 || itemVal.备注 || '') : safeText(itemVal);
          const itemQual = isObj ? safeText(itemVal.品质 || '') : '';
          const itemTags = isObj && Array.isArray(itemVal.标签) ? itemVal.标签.join(' ') : '';
          const headHay = `${itemKey} ${itemName} ${itemQual} ${itemTags}`;
          if (hasSpoilerToken(headHay)) {
            maskedGearCount += 1;
            return;
          }
          if (hasSpoilerToken(itemDesc)) {
            const safeDesc = maskBelowFoldText(itemDesc, { fallbackLabel: '', extraRe: roleExtraSpoilerRe });
            if (!safeDesc) {
              maskedGearCount += 1;
              return;
            }
            if (isObj) {
              safeMap[itemKey] = { ...itemVal, 描述: safeDesc, 说明: safeDesc };
            } else {
              safeMap[itemKey] = safeDesc;
            }
            visibleGearCount += 1;
            return;
          }
          safeMap[itemKey] = itemVal;
          visibleGearCount += 1;
        });
        displayGear[bucketLabel] = safeMap;
      });
      if (visibleGearCount === 0 && maskedGearCount > 0) {
        clearNode(box);
        appendSpoilerLockedRow(box);
        return;
      }
      renderItemBucketList(box, displayGear, '暂无已记录装备或携带物品', {
        interactive: true,
        readOnly: roleReadOnly,
        ownerType: 'role',
        ownerId: activeRole.id,
        sourceRoot: root,
      });
      if (maskedGearCount > 0) appendSpoilerLockedRow(box);
    });

    // Dual-form buttons read-only guard on historical floors
    queryAll(root, '[data-ks-form-target]').forEach(btn => {
      btn.disabled = roleReadOnly;
      btn.setAttribute?.('aria-disabled', roleReadOnly ? 'true' : 'false');
    });

    // Bind inline micro-edit buttons for selected character
    queryAll(root, '[data-ks-micro-edit="affection"], [data-ks-micro-edit="trust"], [data-ks-micro-edit="desire"], [data-ks-micro-edit="attitude"], [data-micro-edit="affection"], [data-micro-edit="trust"], [data-micro-edit="desire"], [data-micro-edit="attitude"]').forEach(btn => {
      writeDataAttr(btn, 'data-ks-role-id', 'ksRoleId', activeRole.id);
    });
  }

  function renderRootPlayerInventory(root, state, readOnly) {
    const holdings = state?.持有 || {};
    const filterState = getInvFilterState(root);
    renderRootPortfolioSummary(root, state);
    renderRootPlayerAssets(root, state, readOnly);
    const hasDedicatedAssetSection = Boolean(queryOne(root, '[data-field="assetGroups"]'));
    const playerBuckets = hasDedicatedAssetSection
      ? {
          装备: holdings.装备 || {},
          背包: holdings.背包 || {},
          素材: holdings.素材 || {},
        }
      : {
          装备: holdings.装备 || {},
          背包: holdings.背包 || {},
          素材: holdings.素材 || {},
          资产: holdings.资产 || holdings.不动产资产 || {},
        };
    queryAll(root, '[data-field="inventoryItems"]').forEach(box => {
      renderItemBucketList(box, playerBuckets, '背包与持有物为空', {
        interactive: true,
        readOnly,
        ownerType: 'player',
        ownerId: '',
        filterState,
        sourceRoot: root,
      });
    });
    queryAll(root, '[data-field="playerHoldings"]').forEach(box => {
      renderItemBucketList(box, playerBuckets, '背包与持有物为空', {
        interactive: true,
        readOnly,
        ownerType: 'player',
        ownerId: '',
        sourceRoot: root,
      });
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

    // Action buttons & accessible role="button" triggers (incl. Lightbox on player & role portrait showcases!)
    queryAll(root, '[data-ks-action], [data-ks-status-action], [data-action]').forEach(btn => {
      const invoke = ev => {
        ev.stopPropagation?.();
        const action = readDataAttr(btn, 'data-ks-action', 'ksAction')
          || readDataAttr(btn, 'data-ks-status-action', 'ksStatusAction')
          || readDataAttr(btn, 'data-action', 'action');
        handleStatusBarAction(action, root, btn);
      };
      bindOnce(btn, 'click', invoke);
      if (btn.tagName !== 'BUTTON') {
        bindOnce(btn, 'keydown', ev => {
          if (ev?.key === 'Enter' || ev?.key === ' ') {
            ev.preventDefault?.();
            invoke(ev);
          }
        });
      }
    });

    // Micro-edit buttons (respects historical-floor read-only guard!)
    queryAll(root, '[data-ks-micro-edit], [data-micro-edit]').forEach(btn => {
      bindOnce(btn, 'click', ev => {
        ev.stopPropagation?.();
        if (isHistoricalFloor(root)) {
          showToast('info', '历史楼层为只读快照，请前往最新楼层编辑。');
          return;
        }
        const kind = readDataAttr(btn, 'data-ks-micro-edit', 'ksMicroEdit')
          || readDataAttr(btn, 'data-micro-edit', 'microEdit');
        const roleId = readDataAttr(btn, 'data-ks-role-id', 'ksRoleId') || getSelectedRoleForRoot(root);
        openMicroEditPopover(kind, btn, { roleId, sourceRoot: root });
      });
    });

    // Inventory Search Input (allowed even on historical floors!)
    queryAll(root, '[data-ks-inv-search]').forEach(inputEl => {
      bindOnce(inputEl, 'input', () => {
        const st = getInvFilterState(root);
        st.query = safeText(inputEl.value).trim();
        const floorIdx = getStatusRootFloorIndex(root);
        const state = (floorIdx >= 0 ? readFloorStatData(floorIdx) : null) || currentState();
        renderRootPlayerInventory(root, state, isHistoricalFloor(root));
      });
    });

    // Inventory Filter Chips (allowed even on historical floors!)
    queryAll(root, '[data-ks-inv-filter]').forEach(chip => {
      bindOnce(chip, 'click', ev => {
        ev.stopPropagation?.();
        const nextFilter = readDataAttr(chip, 'data-ks-inv-filter', 'ksInvFilter') || 'all';
        const st = getInvFilterState(root);
        st.filter = nextFilter;
        queryAll(root, '[data-ks-inv-filter]').forEach(c => {
          const active = (readDataAttr(c, 'data-ks-inv-filter', 'ksInvFilter') || 'all') === nextFilter;
          c.setAttribute?.('aria-pressed', active ? 'true' : 'false');
          c.classList?.toggle?.('is-active', active);
          c.classList?.toggle?.('custom-is-active', active);
        });
        const floorIdx = getStatusRootFloorIndex(root);
        const state = (floorIdx >= 0 ? readFloorStatData(floorIdx) : null) || currentState();
        renderRootPlayerInventory(root, state, isHistoricalFloor(root));
      });
    });
  }

  let assetSettleInFlight = false;

  function resolvePlotEventDisplay(rawEvent, state, worldCfg, fallbackText = '暂无进行中事件', isLastEvent = false) {
    const raw = safeText(rawEvent).trim();
    if (!raw) return fallbackText;
    const world = state?.世界 || {};
    const chapters = Array.isArray(worldCfg?.chapters) ? worldCfg.chapters : [];
    const activeChapterLabel = formatChapterDisplay(world.章节号, world.章节名);
    const genericChapterStageRe = /^第\s*\d+\s*章\s*(?:开局|主线|起始|推进|阶段)/;

    // A-P1-05 & P2-R2-01: Never display raw internal event codes (SP-C02-E01) or mismatched internal chapter-index labels ('第 2 章开局阶段')!
    const codeMatch = raw.match(/^[A-Z]{2,6}-(?:C0*(\d+)-)?E\d+$/i);
    if (codeMatch) {
      for (const ch of chapters) {
        const evList = Array.isArray(ch?.events) ? ch.events : [];
        const hit = evList.find(ev => safeText(ev?.id).trim().toUpperCase() === raw.toUpperCase());
        if (hit && safeText(hit.title || hit.name).trim()) {
          return safeText(hit.title || hit.name).trim();
        }
      }
      const codeChNum = codeMatch[1] ? Number(codeMatch[1]) : 0;
      const matchedCh = codeChNum > 0 ? chapters.find(c => Number(c?.num) === codeChNum) : null;
      const resolvedChLabel = matchedCh
        ? formatChapterDisplay(matchedCh.num, matchedCh.title)
        : activeChapterLabel;
      if (isLastEvent) {
        return resolvedChLabel || '上一章节主线';
      }
      const nodeHint = safeText(state?.剧情状态?.当前节点 || '').trim();
      if (
        nodeHint
        && !/^[A-Z]{2,6}-(?:C\d+-)?E\d+$/i.test(nodeHint)
        && !genericChapterStageRe.test(nodeHint)
      ) {
        return nodeHint;
      }
      return resolvedChLabel ? `${resolvedChLabel} · 开局阶段` : '主线推进中';
    }
    if (!isLastEvent && genericChapterStageRe.test(raw) && activeChapterLabel) {
      return `${activeChapterLabel} · 开局阶段`;
    }
    return raw;
  }

  function handleStatusBarAction(action, root, btn = null) {
    if (action === 'open-plot' || action === 'open-plot-console') return openPlotConsole();
    if (action === 'open-worldbook' || action === 'open-worldbook-console') return openWorldbookConsole();
    if (action === 'open-options' || action === 'open-options-drawer') return openQuickOptions();
    if (action === 'open-phone') return HOST.__KS_PHONE__?.open?.();
    if (action === 'open-visuals') return openVisualsConsole();
    if (action === 'toggle-safe-mode') {
      toggleSafeMode({ source: 'console-topbar' });
      return;
    }
    if (action === 'variant-prev' || action === 'variant-next') {
      const bState = backdropStateByRoot.get(root);
      const vTarget = bState?.variantTarget || null;
      const catalog = vTarget?.variantInfo?.catalog || [];
      if (!vTarget || catalog.length < 2) return;
      const curIdx = Math.max(0, vTarget.variantInfo.activeIndex || 0);
      const delta = action === 'variant-prev' ? -1 : 1;
      const nextVar = catalog[(curIdx + delta + catalog.length) % catalog.length];
      if (nextVar?.id) {
        selectCharacterVariant(vTarget.charId, nextVar.id, {
          formName: vTarget.effectiveForm,
          state: vTarget.state,
          manual: true,
          sourceRoot: root,
          source: 'console-variant-capsule',
        });
      }
      return;
    }
    if (action === 'toggle-variant-menu') {
      const popover = queryOne(root, '[data-field="variantPopover"]');
      if (!popover) return;
      if (!popover.hidden) {
        closeVariantPopover(root);
      } else {
        const rendered = renderVariantPopoverBody(root);
        if (rendered) {
          popover.hidden = false;
          queryAll(root, '[data-field="variantTrigger"], [data-field="mobileVariantTrigger"]').forEach(t => {
            t.setAttribute?.('aria-expanded', 'true');
          });
        }
      }
      return;
    }
    if (action === 'close-variant-menu') {
      closeVariantPopover(root);
      return;
    }
    if (action === 'variant-reset-auto') {
      const bState = backdropStateByRoot.get(root);
      const vTarget = bState?.variantTarget || null;
      if (!vTarget) return;
      resetCharacterVariantAuto(vTarget.charId, vTarget.effectiveForm, {
        state: vTarget.state,
        sourceRoot: root,
        source: 'console-variant-auto',
      });
      return;
    }
    if (action === 'toggle-mask') {
      const bState = backdropStateByRoot.get(root);
      const vTarget = bState?.variantTarget || null;
      if (!vTarget) return;
      toggleCharacterMask(vTarget.charId, vTarget.effectiveForm, vTarget.state, {
        sourceRoot: root,
        source: 'console-mask-btn',
      });
      return;
    }
    if (action === 'settle-assets') {
      if (isHistoricalFloor(root)) {
        showToast('info', '历史楼层为只读快照，请前往最新楼层领取收益。');
        return;
      }
      if (assetSettleInFlight) return;
      assetSettleInFlight = true;
      if (btn) btn.disabled = true;
      settleDueAssetIncomes({ source: 'status-bar-claim' }).then(res => {
        if (res.settledCount > 0) {
          showToast('success', `已领取 ${res.settledCount} 项资产到期收益`);
        } else {
          showToast('info', '当前暂无已到期的资产收益');
        }
      }).catch(() => {}).finally(() => {
        assetSettleInFlight = false;
        if (btn && !isHistoricalFloor(root)) btn.disabled = false;
      });
      return;
    }
    if (action === 'open-lightbox') {
      const explicitTarget = btn
        ? safeText(readDataAttr(btn, 'data-ks-lightbox-target', 'ksLightboxTarget')).trim().toLowerCase()
        : '';
      const rawSource = btn
        ? safeText(readDataAttr(btn, 'data-ks-lightbox-source', 'ksLightboxSource')).trim().toLowerCase()
        : '';
      const floorIdx = getStatusRootFloorIndex(root);
      const state = (floorIdx >= 0 ? readFloorStatData(floorIdx) : null) || currentState();
      // A-P1-04: Clicking player portrait placeholder when no portrait is set opens Visuals Console directly!
      if (explicitTarget === 'player') {
        const pVis = resolvePlayerVisual(state);
        if (!pVis.hasPortrait || !pVis.portraitUrl) {
          return openVisualsConsole();
        }
      }
      const selectedRoleId = getSelectedRoleForRoot(root);
      let source = explicitTarget || rawSource;
      if (!explicitTarget && (!rawSource || rawSource === 'portrait')) {
        const curTab = normalizeTabName(readDataAttr(root, 'data-tab', 'tab') || 'overview');
        if (curTab === 'roles') {
          source = 'portrait';
        } else {
          const playerVis = resolvePlayerVisual(state);
          if (playerVis.hasPortrait && playerVis.portraitUrl) {
            source = 'player';
          } else {
            const rolesList = collectMergedRoles(state);
            const focusRole = rolesList.find(r => r.id === selectedRoleId) || rolesList[0] || null;
            const roleVis = focusRole ? resolveCharacterVisual(focusRole.id, focusRole.profile, focusRole.currentForm, state) : null;
            const hasRoleArt = Boolean(roleVis && (roleVis.hasPortrait || roleVis.hasCustomAvatar || roleVis.avatarIsDualDomain));
            if (hasRoleArt) {
              source = 'portrait';
            } else if (resolveBackgroundCssValue()) {
              source = 'background';
            } else {
              source = 'scene';
            }
          }
        }
      }
      return openLightbox({ source, roleId: selectedRoleId, state });
    }
    if (action === 'toggle-ui') {
      const cur = readDataAttr(root, 'data-ui-visible', 'uiVisible') !== 'false';
      const next = !cur;
      writeDataAttr(root, 'data-ui-visible', 'uiVisible', next ? 'true' : 'false');
      setFieldText(root, 'uiToggleLabel', next ? '隐藏面板' : '显示面板');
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

    const floorIdx = getStatusRootFloorIndex(root);
    const readOnly = isHistoricalFloor(root);
    writeDataAttr(root, 'data-ks-readonly', 'ksReadonly', readOnly ? 'true' : 'false');
    queryAll(root, '[data-field="readonlyBadge"]').forEach(badge => {
      badge.hidden = !readOnly;
    });
    queryAll(root, '[data-ks-micro-edit], [data-micro-edit]').forEach(btn => {
      btn.disabled = readOnly;
      btn.setAttribute?.('aria-disabled', readOnly ? 'true' : 'false');
    });

    const pendingMatch = (
      pendingLatestFloorStat
      && pendingLatestFloorStat.chatEpoch === chatEpoch
      && Number.isInteger(floorIdx)
      && floorIdx >= 0
      && pendingLatestFloorStat.floorId === floorIdx
      && (Date.now() - pendingLatestFloorStat.at) <= 15000
    )
      ? pendingLatestFloorStat
      : null;
    const rawPersistedFloorState = Number.isInteger(floorIdx) && floorIdx >= 0 ? readFloorStatData(floorIdx) : null;
    // #A-DIAG Accomplice #1 & #2: If [Prompt Template] pre-cloned stale prevStatData OR 「重新处理变量」
    // transiently wiped chat[floorIdx].variables[swipe].stat_data to null before persistence completes,
    // hydrate from pendingMatch.statData so MESSAGE_RENDERED never flashes/sticks on stale 19:30 or empty!
    const persistedIsStalePendingPrev = Boolean(
      rawPersistedFloorState
      && pendingMatch?.prevStatData
      && pendingMatch?.statData
      && !isStatDifferent(rawPersistedFloorState, pendingMatch.prevStatData)
      && isStatDifferent(pendingMatch.statData, pendingMatch.prevStatData),
    );
    const persistedFloorState = persistedIsStalePendingPrev ? null : rawPersistedFloorState;
    if (persistedFloorState && pendingMatch) {
      pendingLatestFloorStat = null;
    }
    const pendingFloorState = !persistedFloorState && pendingMatch ? pendingMatch.statData : null;
    const state = overrideState
      || persistedFloorState
      || pendingFloorState
      || currentState();

    // Stage 2.8: Keep pre-lock Floor-0 placeholder status bar hidden while Opening Lobby is unlocked
    if (floorIdx <= 0 && isOpeningPreLockActive(state)) {
      root.hidden = true;
      if (root.style) root.style.display = 'none';
      writeDataAttr(root, 'data-ks-prelock-hidden', 'ksPrelockHidden', '1');
      return false;
    }
    if (readDataAttr(root, 'data-ks-prelock-hidden', 'ksPrelockHidden') === '1') {
      root.hidden = false;
      if (root.style && root.style.display === 'none') root.style.display = '';
      try { root.removeAttribute?.('data-ks-prelock-hidden'); } catch {}
      if (root.dataset) delete root.dataset.ksPrelockHidden;
    }

    // Mark hydrated upfront so synchronous DOM writes inside hydrateStatusBar never self-trigger statusDomObserver!
    writeDataAttr(root, 'data-ks-hydrated', 'ksHydrated', '1');
    ensureMobileHeroAnchor(root);
    ensureVariantControlsOnRoot(root);
    syncSafeModeDomForRoot(root);
    observeStatusRootResize(root);

    const world = state.世界 || {};
    const identity = state.身份 || {};
    const plot = state.剧情状态 || {};
    const holdings = state.持有 || {};
    const worldCfg = getWorldEntry(world.作品ID);
    const roles = collectMergedRoles(state);
    const isOverrideLike = Boolean(overrideState || pendingFloorState);
    roleContextByRoot.set(root, { state, roles, fromOverride: isOverrideLike });

    // World-adaptive terminal tooltip & Phase 3 newcomer-friendly topbar copy sync (works on old & new shells!)
    const terminalName = safeText(worldCfg?.terminalTitle || REG?.meta?.terminalTitleFallback || '通讯终端');
    queryAll(root, '[data-ks-action="open-phone"], [data-ks-status-action="open-phone"]').forEach(btn => {
      btn.title = `打开${terminalName}`;
      btn.setAttribute?.('aria-label', `打开${terminalName}`);
      const firstSpan = queryOne(btn, 'span:not([data-field="phoneUnreadBadge"])');
      if (firstSpan && safeText(firstSpan.textContent).trim() === '终端') {
        firstSpan.textContent = '通讯终端';
      }
    });
    queryAll(root, '[data-ks-action="open-plot"], [data-ks-status-action="open-plot"]').forEach(btn => {
      if (safeText(btn.textContent).trim() === '剧情') btn.textContent = '剧情台';
    });
    const isUiVisible = readDataAttr(root, 'data-ui-visible', 'uiVisible') !== 'false';
    setFieldText(root, 'uiToggleLabel', isUiVisible ? '隐藏面板' : '显示面板');

    // Ensure default tab is active (backdrop sync runs once after hydrateRoleSection resolves activeRole)
    const curTab = readDataAttr(root, 'data-tab', 'tab') || 'overview';
    setStatusRootTab(root, curTab, { skipBackdrop: true });

    // Topbar & Overview fields
    const locName = safeText(world.地点?.显示名 || identity.所在地点 || '未记录地点');
    const timeStr = safeText(world.时间点 || '时间未知');
    const modeStr = safeText(world.模式 || (state.控制?.自由模式 ? '自由模式' : '主线'));
    const chapterStr = formatChapterDisplay(world.章节号, world.章节名);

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
    setFieldText(root, 'event', resolvePlotEventDisplay(plot.当前事件, state, worldCfg, '暂无进行中事件', false));
    setFieldText(root, 'lastEvent', resolvePlotEventDisplay(plot.上一事件, state, worldCfg, '暂无', true));

    // A-P1-05: Hide redundant Plot rows (already shown in topbar) & upgrade legacy Plot labels cleanly
    ['storyLocation', 'storyTime', 'storyMode'].forEach(fieldKey => {
      queryAll(root, `[data-field="${fieldKey}"]`).forEach(node => {
        const kvRow = findAncestor(node, n => (
          n.classList?.contains?.('ks-status-kv')
          || n.classList?.contains?.('custom-ks-status-kv')
          || Boolean(readDataAttr(n, 'data-ks-kv', 'ksKv'))
        ));
        if (kvRow) kvRow.hidden = true;
      });
    });
    queryAll(root, '[data-ks-pane="plot"] h4').forEach(h => {
      if (safeText(h.textContent).trim() === '剧情触发器') h.textContent = '已激活暗线 / 关键节点';
    });
    queryAll(root, '[data-ks-pane="plot"] .ks-status-kv > span, [data-ks-pane="plot"] .custom-ks-status-kv > span').forEach(sp => {
      const t = safeText(sp.textContent).trim();
      if (t === '作品版本') sp.textContent = '原著设定基准';
      else if (t === '长期目标') sp.textContent = '当前目标';
    });

    // Player overview + Clear Player Avatar / Portrait Showcase (Stage 2.9 Task 2 + A-P1-04 cleanup)
    const hideDetailBoxIf = (fieldKey, shouldHide) => {
      queryAll(root, `[data-field="${fieldKey}"]`).forEach(node => {
        const detailBox = findAncestor(node, n => (
          n.classList?.contains?.('ks-status-detail')
          || n.classList?.contains?.('custom-ks-status-detail')
          || Boolean(readDataAttr(n, 'data-ks-detail', 'ksDetail'))
        ));
        if (detailBox) detailBox.hidden = Boolean(shouldHide);
      });
    };
    const isUnsetPlayerField = v => {
      const s = safeText(v).trim();
      return !s || /^(?:未设定|未指定|未记录|未填写|无|暂无|-+|—+)$/.test(s);
    };

    const pGender = safeText(identity.性别与代词 || '').trim();
    const pAge = safeText(identity.年龄或外观年龄 ?? '').trim();
    const pRace = safeText(identity.种族或出身 || '').trim();
    const pSummary = safeText(identity.开局设定摘要 || '').trim();

    setFieldText(root, 'playerName', safeText(identity.姓名 || '旅人'));
    setFieldText(root, 'playerGender', pGender || '未设定');
    setFieldText(root, 'playerAge', pAge || '未设定');
    setFieldText(root, 'playerRaceOrigin', pRace || '未设定');
    setFieldText(root, 'playerIdentityOrigin', safeText(identity.身份来历 || '原作世界本地人'));
    setFieldText(root, 'playerGoal', safeText(identity.当前目标 || '未设置'));
    setFieldText(root, 'playerLocation', safeText(identity.所在地点 || locName));
    setFieldText(root, 'playerSummary', pSummary || '未记录');

    hideDetailBoxIf('playerLocation', true);
    hideDetailBoxIf('playerGender', isUnsetPlayerField(pGender));
    hideDetailBoxIf('playerAge', isUnsetPlayerField(pAge));
    hideDetailBoxIf('playerRaceOrigin', isUnsetPlayerField(pRace));
    hideDetailBoxIf('playerSummary', isUnsetPlayerField(pSummary));

    const playerVis = resolvePlayerVisual(state);
    const playerMedia = resolveMediaHelper();
    const playerMonoNodes = queryAll(root, '[data-field="playerMonogram"]');
    playerMonoNodes.forEach(mono => {
      mono.textContent = playerVis.monogram;
      mono.hidden = playerVis.hasPortrait;
    });
    queryAll(root, '[data-field="playerPortrait"]').forEach(img => {
      if (img.tagName !== 'IMG') return;
      img.alt = playerVis.displayName;
      writeDataAttr(img, 'data-ks-crop', 'ksCrop', playerVis.crop);
      if (playerVis.hasPortrait && playerVis.portraitUrl) {
        if (playerVis.isDualDomain) {
          playerMedia.attachDualDomainImage(img, playerVis.portraitUrl, {
            hostRef: HOST,
            onAllFailed: () => {
              img.hidden = true;
              playerMonoNodes.forEach(mono => {
                mono.textContent = playerVis.monogram;
                mono.hidden = false;
              });
            },
          });
        } else {
          try { img.__ksMediaCleanup?.(); } catch {}
          img.src = playerVis.portraitUrl;
          img.hidden = false;
          if (img.style && img.style.display === 'none') img.style.display = '';
        }
      } else {
        try { img.__ksMediaCleanup?.(); } catch {}
        img.hidden = true;
      }
    });
    queryAll(root, '[data-field="playerPortraitTag"]').forEach(tag => {
      tag.textContent = playerVis.hasPortrait ? '点击放大' : '上传立绘';
    });
    queryAll(root, '[data-ks-player-portrait-box="1"]').forEach(box => {
      const tip = playerVis.hasPortrait ? '点击放大查看主角立绘' : '点击上传或设置主角立绘';
      box.title = tip;
      box.setAttribute?.('aria-label', tip);
    });

    // Currencies (Overview & Inventory)
    queryAll(root, '[data-field="currencies"]').forEach(box => renderCurrenciesInto(box, state, readOnly, { sourceRoot: root }));

    // Inventory tab buckets (interactive search/filter + in-place equip/star + read-only guard!)
    renderRootPlayerInventory(root, state, readOnly);

    // Plot tab lists
    queryAll(root, '[data-field="storyTriggers"]').forEach(box => {
      clearNode(box);
      const entries = Object.entries(plot.剧情触发器 || {});
      const sec = findAncestor(box, n => n.tagName === 'SECTION');
      if (sec) writeDataAttr(sec, 'data-ks-empty', 'ksEmpty', entries.length ? 'false' : 'true');
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty-compact', text: '暂无已激活暗线' }));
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
      const sec = findAncestor(box, n => n.tagName === 'SECTION');
      if (sec) writeDataAttr(sec, 'data-ks-empty', 'ksEmpty', entries.length ? 'false' : 'true');
      if (!entries.length) {
        box.appendChild(el('div', { className: 'ks-empty-compact', text: '世界线尚未产生显著偏移' }));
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
    hydrateRoleSection(root, state, roles, { fromOverride: isOverrideLike });

    // Phone unread badge & Quick Options count (hide 0 badge cleanly!)
    syncPhoneUnreadBadges(phoneUnreadCount);
    const optCount = getLatestQuickOptions().length;
    queryAll(root, '[data-field="actionOptionsCount"]').forEach(badge => {
      badge.textContent = String(optCount);
      badge.hidden = optCount <= 0;
    });

    writeDataAttr(root, 'data-ks-hydrated', 'ksHydrated', '1');
    return true;
  }

  // AI-07: Replace any leaked stable char IDs (SP-CHAR-* / EIS-CHAR-*) inside rendered whisper headers
  function sanitizeWhisperSpeakers(rootNode = DOC, stateOverride = null) {
    if (!rootNode) return 0;
    const nodes = queryAll(rootNode, '.ks-whisper-speaker, .custom-ks-whisper-speaker, [data-ks-whisper-speaker]');
    if (!nodes.length) return 0;
    const state = stateOverride || currentState();
    let replaced = 0;
    nodes.forEach(node => {
      const raw = safeText(node.textContent).trim();
      if (!raw) return;
      const isKnownId = STABLE_CHAR_ID_RE.test(raw)
        || Boolean(REG.characters?.[raw])
        || Boolean(parsedCharactersById.has(raw));
      if (!isKnownId) return;
      const displayName = resolveCharacterPublicDisplayName(raw, state);
      if (displayName && displayName !== raw) {
        node.textContent = displayName;
        writeDataAttr(node, 'data-ks-resolved-speaker', 'ksResolvedSpeaker', displayName);
        replaced += 1;
      }
    });
    return replaced;
  }

  function refreshStatusBars(overrideState = null) {
    if (!DOC || destroyed) return 0;
    sanitizeWhisperSpeakers(DOC, overrideState);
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
      const wasPrelockHidden = readDataAttr(root, 'data-ks-prelock-hidden', 'ksPrelockHidden') === '1';
      if (isLatest || alreadyHydrated || wasPrelockHidden || !statusLazyObserver) {
        const passOverride = isLatest && !isHistoricalFloor(root) ? overrideState : null;
        if (hydrateStatusBar(root, passOverride)) hydratedCount += 1;
      } else {
        try { statusLazyObserver.observe(root); } catch { hydrateStatusBar(root, null); }
      }
    });
    return hydratedCount;
  }

  function isNodeInsideHydratedStatusRoot(node) {
    let cur = node && node.nodeType === 1 ? node : (node?.parentElement || node?.parentNode || null);
    while (cur) {
      if (cur.nodeType === 1) {
        const isStatusRoot = readDataAttr(cur, 'data-ks-status', 'ksStatus') === '1'
          || cur.classList?.contains?.('ks-status-root')
          || cur.classList?.contains?.('custom-ks-status-root');
        if (isStatusRoot) {
          return readDataAttr(cur, 'data-ks-hydrated', 'ksHydrated') === '1';
        }
      }
      cur = cur.parentElement || cur.parentNode || null;
    }
    return false;
  }

  function doesMutationNeedStatusRefresh(mutations) {
    if (!Array.isArray(mutations) || mutations.length === 0) return true;
    for (const rec of mutations) {
      if (!rec) continue;
      if (isNodeInsideHydratedStatusRoot(rec.target)) continue;
      const added = rec.addedNodes ? Array.from(rec.addedNodes) : [];
      for (const n of added) {
        if (!n) continue;
        if (n.nodeType === 3) {
          if (safeText(n.textContent).includes('<StatusPlaceHolderImpl')) return true;
          continue;
        }
        if (n.nodeType !== 1) continue;
        if (isNodeInsideHydratedStatusRoot(n)) continue;
        const isUnhydratedRoot = (
          readDataAttr(n, 'data-ks-status', 'ksStatus') === '1'
          || n.classList?.contains?.('ks-status-root')
          || n.classList?.contains?.('custom-ks-status-root')
        ) && readDataAttr(n, 'data-ks-hydrated', 'ksHydrated') !== '1';
        if (
          isUnhydratedRoot
          || n.id === 'ks-opening-root'
          || n.classList?.contains?.('mes')
          || n.classList?.contains?.('mes_text')
          || n.classList?.contains?.('ks-whisper-speaker')
          || n.classList?.contains?.('custom-ks-whisper-speaker')
          || queryOne(n, `${STATUS_ROOT_SELECTOR}, #ks-opening-root, .ks-whisper-speaker, .custom-ks-whisper-speaker`)
          || safeText(n.textContent).includes('<StatusPlaceHolderImpl')
        ) {
          return true;
        }
      }
      const removed = rec.removedNodes ? Array.from(rec.removedNodes) : [];
      for (const n of removed) {
        if (n && n.nodeType === 1 && (n.id === 'ks-opening-root' || queryOne(n, '#ks-opening-root'))) {
          return true;
        }
      }
    }
    return false;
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

    const RO = HOST.ResizeObserver || globalThis.ResizeObserver;
    if (typeof RO === 'function') {
      let roDebounceTimer = 0;
      const pendingRoRoots = new Set();
      try {
        statusResizeObserver = trackObserver(new RO(entries => {
          if (destroyed) return;
          for (const entry of entries || []) {
            if (entry?.target) pendingRoRoots.add(entry.target);
          }
          if (roDebounceTimer) return;
          roDebounceTimer = scheduleTimeout(() => {
            roDebounceTimer = 0;
            if (destroyed) {
              pendingRoRoots.clear();
              return;
            }
            const targets = Array.from(pendingRoRoots);
            pendingRoRoots.clear();
            targets.forEach(root => syncStatusRootOnResize(root));
          }, 80);
        }));
      } catch {
        statusResizeObserver = null;
      }
    }

    const MO = HOST.MutationObserver || globalThis.MutationObserver;
    if (typeof MO === 'function' && DOC.body) {
      let debounceTimer = 0;
      const targetNode = queryOne(DOC, '#chat') || DOC.body;
      try {
        statusDomObserver = trackObserver(new MO(mutations => {
          // Stage 2.9 P0 Fix: Sever 90ms self-trigger loop — ignore mutations inside already-hydrated status roots!
          if (!doesMutationNeedStatusRefresh(mutations)) return;
          if (debounceTimer) return;
          debounceTimer = scheduleTimeout(() => {
            debounceTimer = 0;
            refreshStatusBars();
            sanitizeWhisperSpeakers();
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
    if (destroyed || !DOC || !DOC.body) return null;
    const sourceRoot = contextInfo.sourceRoot
      || (anchorEl ? findAncestor(anchorEl, n => readDataAttr(n, 'data-ks-status', 'ksStatus') === '1') : null);
    if (sourceRoot && isHistoricalFloor(sourceRoot)) {
      showToast('info', '历史楼层为只读快照，请前往最新楼层编辑。');
      return null;
    }
    ensureStyles();
    closeMicroEditPopover();

    const state = currentState();
    const roleId = contextInfo.roleId || lastClickedRoleId;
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
      const isStdCredit = contextInfo.currencyId === 'standard_credit' || contextInfo.currencyId === '标准信用点';
      const econ = resolveEconomyHelper();
      title = `编辑${contextInfo.label || (isStdCredit ? '标准信用点 (◈)' : '持有资金')}`;
      const rawMoney = Number(state.持有?.金钱);
      initialVal = isStdCredit
        ? econ.formatCreditDisplay(state.持有?.标准信用点 ?? 0)
        : String(Number.isFinite(rawMoney) && rawMoney >= 0 ? Math.round(rawMoney) : 0);
      inputType = 'number';
      if (isStdCredit) hintText = '支持最多 4 位小数（1 ◈ ≈ 1 元购买力）';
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
    } else if (kind === 'desire') {
      title = `调整情欲值（${safeText(rec?.显示名 || roleId)}）`;
      initialVal = String(Number(rec?.情欲度 ?? rec?.情欲值 ?? 0));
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
      attrs: kind === 'attitude'
        ? { rows: '3' }
        : ((kind === 'money' && (contextInfo.currencyId === 'standard_credit' || contextInfo.currencyId === '标准信用点'))
          ? { step: 'any', min: '0' }
          : {}),
    });
    const errorEl = el('div', { className: 'ks-error-text', hidden: true });
    const saveBtn = el('button', { type: 'button', className: 'ks-btn ks-btn-sm ks-btn-primary', text: '保存' });

    const submit = withButtonLock(saveBtn, async () => {
      if (sourceRoot && isHistoricalFloor(sourceRoot)) {
        errorEl.textContent = '历史楼层只读，请前往最新楼层编辑。';
        errorEl.hidden = false;
        return;
      }
      let res = null;
      if (kind === 'location' || kind === 'time' || kind === 'goal') {
        res = await microEditWorldField(kind, input.value);
      } else if (kind === 'money') {
        res = await microEditPlayerMoney(input.value, contextInfo.currencyId || '金钱');
      } else if (kind === 'affection' || kind === 'trust' || kind === 'desire' || kind === 'attitude') {
        res = await microEditCharacterMetric(roleId, kind, input.value);
      }
      if (!res?.ok) {
        errorEl.textContent = res?.reason || '修改失败';
        errorEl.hidden = false;
        return;
      }
      closeMicroEditPopover();
      showToast('success', '已保存修改');
    });
    saveBtn.addEventListener('click', submit);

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
        saveBtn,
      ]),
    ]);

    DOC.body.appendChild(pop);
    try { input.focus?.(); } catch {}
    return pop;
  }

  // =========================================================================
  // 15. Three Built-In Modals / Drawers + Custom Visuals Modal
  // =========================================================================
  let activeOverlayKind = '';
  let lastCloudSyncFeedback = { text: '', isWarn: false, rawError: '', at: 0 };

  function captureOverlayScrollTop(expectedKind = '') {
    if (!DOC) return 0;
    if (expectedKind && activeOverlayKind !== expectedKind) return 0;
    const existing = DOC.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`);
    const body = existing ? queryOne(existing, '.ks-modal-body') : null;
    const top = Number(body?.scrollTop);
    return Number.isFinite(top) && top > 0 ? top : 0;
  }

  function restoreOverlayScrollTop(overlay, savedTop) {
    const top = Number(savedTop);
    if (!overlay || !Number.isFinite(top) || top <= 0) return;
    const apply = () => {
      if (destroyed) return;
      const body = queryOne(overlay, '.ks-modal-body');
      if (body && typeof body.scrollTop === 'number') {
        body.scrollTop = top;
      }
    };
    apply();
    Promise.resolve().then(apply);
  }

  function closeOverlay() {
    activeOverlayKind = '';
    if (!DOC) return;
    const existing = DOC.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`);
    removeNode(existing);
  }

  function openOverlay(title, subtitle, renderBody) {
    if (destroyed || !DOC || !DOC.body) return null;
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

  function openInModalConfirm(container, {
    title = '操作确认',
    message = '',
    confirmText = '确认',
    cancelText = '取消',
    confirmActionKey = '',
    onConfirm = null,
  } = {}) {
    if (!container) return null;
    queryAll(container, '.ks-confirm-box').forEach(node => removeNode(node));
    let box = null;
    const closeBox = () => { removeNode(box); };
    box = el('div', {
      className: 'ks-confirm-box',
      attrs: { role: 'alertdialog', 'aria-label': title },
      dataset: confirmActionKey ? { ksConfirmDialog: confirmActionKey } : {},
    }, [
      el('div', { className: 'ks-confirm-title', text: title }),
      el('div', { className: 'ks-confirm-message', text: safeText(message) }),
      el('div', { className: 'ks-btn-row ks-confirm-actions' }, [
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm',
          text: cancelText,
          dataset: { ksConfirmCancel: '1' },
          on: { click: closeBox },
        }),
        el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm ks-btn-primary',
          text: confirmText,
          dataset: { ksConfirmAccept: '1' },
          on: {
            click: async () => {
              closeBox();
              if (typeof onConfirm === 'function') await onConfirm();
            },
          },
        }),
      ]),
    ]);
    if (container.firstChild) {
      container.insertBefore(box, container.firstChild);
    } else {
      container.appendChild(box);
    }
    return box;
  }

  // --- Stage v0.4.0 Cloud Sync Status & Manual Update Check ---
  let cloudCheckInFlight = false;

  function formatCloudSourceHost(rawSource) {
    const src = safeText(rawSource).trim();
    if (!src) return '';
    try {
      const parsed = new URL(src);
      return parsed.host || src;
    } catch {
      return src.replace(/^https?:\/\//i, '').split('/')[0] || src;
    }
  }

  function formatCloudModeLabel(mode) {
    const m = safeText(mode).trim().toLowerCase();
    if (m === 'cache') return '缓存秒开';
    if (m === 'updated') return '已同步更新';
    if (m === 'initial') return '首次拉取';
    if (m === 'fallback') return '离线缓存回退';
    return m || '';
  }

  function extractCloudUpdatedModules(res) {
    const out = [];
    const seen = new Set();
    const pushMod = (name, hash = '', source = '') => {
      const key = safeText(name).trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({
        name: key,
        shortHash: safeText(hash).trim(),
        source: formatCloudSourceHost(source),
      });
    };
    const arrays = [res?.updatedModules, res?.updatedScripts, Array.isArray(res?.updated) ? res.updated : null, res?.reloadedModules];
    arrays.forEach(list => {
      if (!Array.isArray(list)) return;
      list.forEach(item => {
        if (typeof item === 'string') pushMod(item);
        else if (item && typeof item === 'object') {
          pushMod(item.name || item.key || item.id || item.scriptKey, item.shortHash || item.hash || item.sha8, item.source || item.origin || item.base);
        }
      });
    });
    const maps = [res?.modules, res?.scripts, res?.results, res?.status?.scripts, res?.status?.modules];
    maps.forEach(obj => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      Object.entries(obj).forEach(([k, val]) => {
        if (val && typeof val === 'object' && (val.updated === true || val.reloaded === true || safeText(val.mode).toLowerCase() === 'updated')) {
          pushMod(k, val.shortHash || val.hash || val.sha8, val.source || val.origin || val.base);
        }
      });
    });
    return out;
  }

  function summarizeCloudSyncStatus() {
    const sync = HOST.__KS_CLOUD_SYNC__;
    const currentVer = safeText(getLiveRegistry()?.meta?.version, KS_CONSOLE_VERSION);
    if (!sync || typeof sync !== 'object' || typeof sync.checkNow !== 'function') {
      return {
        isCloud: false,
        badge: '离线备份卡',
        version: currentVer,
        summary: `当前为离线全量备份卡（v${currentVer}），无需云端拉取更新。`,
        shortHash: '',
        source: '',
        modeLabel: '',
      };
    }
    let st = {};
    try {
      st = typeof sync.getStatus === 'function' ? (sync.getStatus() || {}) : {};
    } catch {
      st = {};
    }
    const ver = safeText(st.version || st.manifestVersion || currentVer).trim() || currentVer;
    const entries = [];
    const scanMap = m => {
      if (!m || typeof m !== 'object') return;
      Object.values(m).forEach(v => {
        if (v && typeof v === 'object') entries.push(v);
      });
    };
    scanMap(st.scripts);
    scanMap(st.modules);
    const firstHash = safeText(st.shortHash || st.manifestHash || entries.find(e => e.shortHash || e.hash)?.shortHash || entries.find(e => e.hash)?.hash || '').trim();
    const firstSource = formatCloudSourceHost(st.source || st.manifestSource || st.origin || entries.find(e => e.source || e.origin)?.source || entries.find(e => e.origin)?.origin || '');
    const firstMode = formatCloudModeLabel(st.mode || entries.find(e => e.mode)?.mode || '');
    const parts = [`云端模式 · v${ver}`];
    if (firstHash) parts.push(`#${firstHash}`);
    if (firstSource) parts.push(`来源：${firstSource}`);
    if (firstMode) parts.push(firstMode);
    return {
      isCloud: true,
      badge: '云端同步',
      version: ver,
      summary: parts.join(' · '),
      shortHash: firstHash,
      source: firstSource,
      modeLabel: firstMode,
    };
  }

  const CLOUD_OFFLINE_FRIENDLY_MSG = '当前处于离线或云端暂不可达，已自动使用本地缓存继续游玩（联网后可随时再检）。';

  function isCloudNetworkError(rawErr) {
    const s = safeText(rawErr).trim();
    if (!s) return false;
    return /failed to fetch|networkerror|aborterror|load failed|timed?\s*out|err_internet|err_name|err_connection|manifest\.json.*失败|fetch|econn|offline|网络不可达|暂不可达|不可达|超时|全源失败|所有云端源|离线/i.test(s);
  }

  async function checkCloudUpdates(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    const sync = HOST.__KS_CLOUD_SYNC__;
    if (!sync || typeof sync.checkNow !== 'function') {
      const msg = '当前为离线全量备份卡，无需云端拉取更新';
      if (opts.silent !== true) showToast('info', msg);
      return { ok: true, mode: 'offline', updated: false, message: msg };
    }
    if (cloudCheckInFlight) {
      return { ok: false, mode: 'cloud', busy: true, message: '正在检查云端更新，请稍候…' };
    }
    cloudCheckInFlight = true;
    try {
      const res = await sync.checkNow({ forceReload: opts.forceReload !== false });
      const statusSnap = summarizeCloudSyncStatus();
      const ver = safeText(res?.version || res?.manifestVersion || statusSnap.version || KS_CONSOLE_VERSION).trim();
      const shortHash = safeText(res?.shortHash || res?.hash || statusSnap.shortHash || '').trim();
      const sourceHost = formatCloudSourceHost(res?.source || res?.manifestSource || res?.origin || statusSnap.source || '');
      if (res && res.ok === false) {
        const rawErr = safeText(res.error || res.reason || res.message || '网络不可达').trim();
        const isNetErr = isCloudNetworkError(rawErr);
        if (isNetErr) {
          try { console.warn('[KinderSurprise] 云端更新检查网络失败明细:', rawErr); } catch {}
        }
        const msg = isNetErr ? CLOUD_OFFLINE_FRIENDLY_MSG : `检查云端更新失败：${rawErr}`;
        if (opts.silent !== true) showToast('warning', msg);
        return { ok: false, mode: 'cloud', updated: false, version: ver, shortHash, source: sourceHost, message: msg, rawError: rawErr, raw: res };
      }
      const updatedMods = extractCloudUpdatedModules(res);
      const hasUpdate = Boolean(res?.updated === true || res?.reloaded === true || res?.hasUpdate === true || updatedMods.length > 0);
      if (hasUpdate) {
        const modNames = updatedMods.map(m => (m.shortHash ? `${m.name}#${m.shortHash}` : m.name)).join(' / ');
        const metaParts = [];
        if (modNames) metaParts.push(`模块：${modNames}`);
        if (shortHash && !modNames.includes(shortHash)) metaParts.push(`#${shortHash}`);
        if (sourceHost) metaParts.push(`来源：${sourceHost}`);
        const msg = metaParts.length
          ? `云端已更新至 v${ver}（${metaParts.join(' · ')}）`
          : `云端已更新至 v${ver}`;
        if (opts.silent !== true) showToast('success', msg);
        return { ok: true, mode: 'cloud', updated: true, version: ver, shortHash, source: sourceHost, updatedModules: updatedMods, message: msg, raw: res };
      }
      const metaParts = [];
      if (shortHash) metaParts.push(`#${shortHash}`);
      if (sourceHost) metaParts.push(`来源：${sourceHost}`);
      const msg = metaParts.length
        ? `当前已是最新云端版本 v${ver}（${metaParts.join(' · ')}）`
        : `当前已是最新云端版本 v${ver}`;
      if (opts.silent !== true) showToast('info', msg);
      return { ok: true, mode: 'cloud', updated: false, version: ver, shortHash, source: sourceHost, updatedModules: [], message: msg, raw: res };
    } catch (err) {
      const rawErr = safeText(err?.message || err || '未知错误').trim();
      const isNetErr = isCloudNetworkError(rawErr);
      if (isNetErr) {
        try { console.warn('[KinderSurprise] 云端更新检查网络异常明细:', rawErr); } catch {}
      }
      const msg = isNetErr ? CLOUD_OFFLINE_FRIENDLY_MSG : `检查云端更新失败：${rawErr}`;
      if (opts.silent !== true) showToast('warning', msg);
      return { ok: false, mode: 'cloud', updated: false, message: msg, rawError: rawErr };
    } finally {
      cloudCheckInFlight = false;
    }
  }

  function normalizeCloudWorldbookStatus(rawStatus) {
    const raw = rawStatus && typeof rawStatus === 'object' ? rawStatus : {};
    const worldList = getWorldList();
    const rawWorldsMap = {};
    if (Array.isArray(raw.worlds)) {
      raw.worlds.forEach(item => {
        const wid = safeText(item?.worldId || item?.id).trim();
        if (wid) rawWorldsMap[wid] = item;
      });
    } else if (raw.worlds && typeof raw.worlds === 'object') {
      Object.entries(raw.worlds).forEach(([k, v]) => {
        if (v && typeof v === 'object') rawWorldsMap[k] = v;
      });
    }
    const mountedMap = (raw.mountedWorlds && typeof raw.mountedWorlds === 'object' && !Array.isArray(raw.mountedWorlds))
      ? raw.mountedWorlds
      : {};
    const rows = worldList.map(w => {
      const info = rawWorldsMap[w.id] || {};
      const mInfo = mountedMap[w.id] && typeof mountedMap[w.id] === 'object' ? mountedMap[w.id] : null;
      const mounted = typeof info.mounted === 'boolean'
        ? info.mounted
        : Boolean(mInfo || mountedMap[w.id] === true);
      const entryCount = Number(info.entryCount ?? mInfo?.entryCount ?? info.count ?? 0) || 0;
      const rawHash = safeText(info.shortHash || mInfo?.shortHash || info.sha256 || mInfo?.sha256 || '').trim();
      const shortHash = rawHash.length > 8 ? rawHash.slice(0, 8) : rawHash;
      return {
        worldId: w.id,
        name: w.name,
        mounted,
        entryCount,
        shortHash,
        hasUpdate: Boolean(info.hasUpdate || info.outdated),
      };
    });
    const customEntryCount = Math.max(
      0,
      Math.round(Number(raw.customEntryCount ?? (Array.isArray(raw.customEntries) ? raw.customEntries.length : 0)) || 0),
    );
    const mountedCount = rows.filter(r => r.mounted).length;
    const unmountedRows = rows.filter(r => !r.mounted);
    return {
      isCloudMode: Boolean(raw.isCloudMode ?? HOST.__KS_CLOUD_WB__?.isCloudMode?.()),
      rows,
      mountedCount,
      totalWorlds: rows.length,
      unmountedRows,
      allMounted: rows.length > 0 && unmountedRows.length === 0,
      customEntryCount,
      raw,
    };
  }

  function readCloudWorldbookStatusSync() {
    const cloudWb = HOST.__KS_CLOUD_WB__;
    if (!cloudWb || typeof cloudWb.isCloudMode !== 'function' || !cloudWb.isCloudMode()) {
      return null;
    }
    try {
      const st = typeof cloudWb.getStatus === 'function' ? cloudWb.getStatus() : {};
      return normalizeCloudWorldbookStatus({ isCloudMode: true, ...(st || {}) });
    } catch {
      return normalizeCloudWorldbookStatus({ isCloudMode: true });
    }
  }

  async function readCloudWorldbookStatusAsync() {
    const cloudWb = HOST.__KS_CLOUD_WB__;
    if (!cloudWb || typeof cloudWb.isCloudMode !== 'function' || !cloudWb.isCloudMode()) {
      return null;
    }
    try {
      const detailed = typeof cloudWb.getDetailedStatus === 'function'
        ? await Promise.resolve(cloudWb.getDetailedStatus())
        : (typeof cloudWb.getStatus === 'function' ? cloudWb.getStatus() : {});
      return normalizeCloudWorldbookStatus({ isCloudMode: true, ...(detailed || {}) });
    } catch {
      return readCloudWorldbookStatusSync();
    }
  }

  // --- Modal 1: Plot Console (/ks-plot-console) ---
  function openPlotConsole(opts = {}) {
    const savedScrollTop = Number.isFinite(Number(opts?.preserveScrollTop))
      ? Number(opts.preserveScrollTop)
      : captureOverlayScrollTop('plot');
    const overlay = openOverlay('剧情控制台', '管理章节推演、模式切换、世界切换与散落线索（推进前自动备份，可一键撤销）。', body => {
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
        el('div', { className: 'ks-stat-card' }, [el('span', { text: '当前章节' }), el('strong', { text: formatChapterDisplay(curCh, world.章节名) })]),
        el('div', { className: 'ks-stat-card' }, [el('span', { text: '当前模式' }), el('strong', { text: safeText(world.模式 || '主线') })]),
      ]));

      // Undo banner (A-P1-08: always visible — active when backup exists, muted disabled state when none)
      if (backup) {
        const undoBtn = el('button', {
          type: 'button',
          className: 'ks-btn ks-btn-sm ks-btn-primary',
          text: '撤销上次推进',
          dataset: { ksPlotAction: 'undo' },
        });
        undoBtn.addEventListener('click', withButtonLock(undoBtn, async () => {
          const res = await undoLastPlotJump();
          if (res.ok) {
            showToast('success', `已撤销并恢复至 ${res.restoredTitle}`);
            openPlotConsole();
          } else {
            showToast('warning', res.reason);
          }
        }));
        body.appendChild(el('div', { className: 'ks-banner ks-banner-warn' }, [
          el('span', { text: `已保存回退点：${backup.workName} · ${formatChapterDisplay(backup.chapter, backup.chapterTitle)}` }),
          undoBtn,
        ]));
      } else {
        body.appendChild(el('div', { className: 'ks-banner ks-banner-muted' }, [
          el('span', { className: 'ks-muted', text: '每次章节推进或跨世界跳转前会自动创建回退点，随时可一键撤销。' }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '撤销上次推进（推进后自动生成回退点）',
            disabled: true,
            dataset: { ksPlotAction: 'undo' },
            attrs: { 'aria-disabled': 'true' },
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

      // World switcher & Chapter selector
      const worldSelect = el('select', { className: 'ks-input', attrs: { 'aria-label': '选择世界' } });
      getWorldList().forEach(w => {
        const opt = el('option', { value: w.id, text: w.name });
        if (w.id === activeWorld.id) opt.selected = true;
        worldSelect.appendChild(opt);
      });

      const chapterSelect = el('select', { className: 'ks-input', attrs: { 'aria-label': '选择章节' } });
      const fillChapters = wId => {
        clearNode(chapterSelect);
        const w = getWorldEntry(wId);
        const targetDefaultCh = w.id === activeWorld.id
          ? curCh
          : Math.max(1, Math.round(Number(w.defaultChapter) || 1));
        (w.chapters || []).forEach(ch => {
          const opt = el('option', { value: String(ch.num), text: formatChapterDisplay(ch.num, ch.title) });
          if (Number(ch.num) === targetDefaultCh) opt.selected = true;
          chapterSelect.appendChild(opt);
        });
      };
      fillChapters(activeWorld.id);
      worldSelect.addEventListener('change', () => fillChapters(worldSelect.value));

      const advanceBtn = el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-primary',
        text: '推进至下一章',
        dataset: { ksPlotAction: 'advance' },
      });
      advanceBtn.addEventListener('click', withButtonLock(advanceBtn, async () => {
        await advancePlotChapter({ workId: activeWorld.id });
        showToast('success', '已推进章节');
        openPlotConsole();
      }));

      const jumpBtn = el('button', {
        type: 'button',
        className: 'ks-btn',
        text: '跳转到所选世界/章节',
        dataset: { ksPlotAction: 'jump' },
      });
      jumpBtn.addEventListener('click', withButtonLock(jumpBtn, async () => {
        await jumpToChapter({ workId: worldSelect.value, chapter: Number(chapterSelect.value) || 1 });
        showToast('success', '已切换章节并注入过渡提示');
        openPlotConsole();
      }));

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '世界切换与章节推进' }),
        el('div', { className: 'ks-form-row' }, [worldSelect, chapterSelect]),
        el('div', { className: 'ks-btn-row' }, [advanceBtn, jumpBtn]),
      ]));

      // Mode toggles with 1-line explanations distinguishing Free / Free Explore / Epilogue (A-P1-08)
      const makeModeCard = (actionKey, label, enabled, desc, onToggle) => {
        const btn = el('button', {
          type: 'button',
          className: `ks-btn ks-btn-sm${enabled ? ' ks-btn-primary' : ''}`,
          text: `${label}：${enabled ? '开' : '关'}`,
          dataset: { ksPlotAction: actionKey },
          attrs: { 'aria-pressed': enabled ? 'true' : 'false' },
        });
        btn.addEventListener('click', withButtonLock(btn, async () => {
          await onToggle();
          openPlotConsole();
        }));
        return el('div', { className: `ks-mode-card${enabled ? ' is-active' : ''}` }, [
          el('div', { className: 'ks-mode-card-main' }, [
            el('strong', { text: label }),
            el('div', { className: 'ks-hint-text', text: desc }),
          ]),
          btn,
        ]);
      };

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '运行模式切换' }),
        el('div', { className: 'ks-mode-list' }, [
          makeModeCard('toggle-free', '自由模式', Boolean(control.自由模式), '解除主线章节限制与防剧透锁，全角色与跨界互动自由开放。', () => toggleFreeMode()),
          makeModeCard('toggle-explore', '自由探索模式', Boolean(control.自由探索模式), '保留当前主线进度，暂停自动推章，自由探索当前城市与支线。', () => toggleFreeExploreMode()),
          makeModeCard('toggle-epilogue', '后日谈模式', Boolean(control.后日谈模式), '主线完结后的日常续篇，保留既有关系继续推进日常故事。', () => toggleEpilogueMode()),
        ]),
      ]));

      // Scattered locations manager
      const clueKeyInput = el('input', { className: 'ks-input', placeholder: '输入角色名字（如：雾宁）' });
      const clueSiteInput = el('input', { className: 'ks-input', placeholder: '可能出现的地点或碰面线索' });
      const clueList = el('div', { className: 'ks-list' });
      const scattered = control.散落地点 && typeof control.散落地点 === 'object' ? control.散落地点 : {};
      const clueEntries = Object.entries(scattered);
      if (!clueEntries.length) {
        clueList.appendChild(el('div', { className: 'ks-empty-compact', text: '暂无散落地点线索' }));
      } else {
        clueEntries.forEach(([k, v]) => {
          const rmBtn = el('button', { type: 'button', className: 'ks-btn ks-btn-sm', text: '移除' });
          rmBtn.addEventListener('click', withButtonLock(rmBtn, async () => {
            await setScatteredLocation(k, '');
            openPlotConsole();
          }));
          clueList.appendChild(el('div', { className: 'ks-list-row ks-row-between' }, [
            el('span', { text: `${k} → ${safeText(v)}` }),
            rmBtn,
          ]));
        });
      }

      const addClueBtn = el('button', { type: 'button', className: 'ks-btn ks-btn-sm', text: '添加线索' });
      addClueBtn.addEventListener('click', withButtonLock(addClueBtn, async () => {
        if (!clueKeyInput.value.trim() || !clueSiteInput.value.trim()) return;
        await setScatteredLocation(clueKeyInput.value.trim(), clueSiteInput.value.trim());
        openPlotConsole();
      }));

      body.appendChild(el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '散落地点线索' }),
        el('div', { className: 'ks-hint-text', text: '为尚未登场的角色预设可能出现的地点线索；开启自由模式后，跨界角色的线索会自动激活其简略档案供剧情自然引入。' }),
        clueList,
        el('div', { className: 'ks-form-row' }, [clueKeyInput, clueSiteInput, addClueBtn]),
      ]));

      // Cloud Sync Status, Check-Update & 4-World Cloud Worldbook Shard Manager (v0.4.0 / v0.4.1)
      const cloudInfo = summarizeCloudSyncStatus();
      const cloudWb = HOST.__KS_CLOUD_WB__;
      const isCloudWbMode = Boolean(cloudWb && typeof cloudWb.isCloudMode === 'function' && cloudWb.isCloudMode());
      const cloudSummaryEl = el('div', { className: 'ks-hint-text', text: cloudInfo.summary, dataset: { ksCloudSyncSummary: '1' } });
      const recentFeedback = (lastCloudSyncFeedback.text && (Date.now() - lastCloudSyncFeedback.at) < 30000)
        ? lastCloudSyncFeedback
        : null;
      const cloudResultEl = el('div', {
        className: `ks-cloud-sync-result${recentFeedback?.isWarn ? ' is-warn' : ''}`,
        text: recentFeedback ? recentFeedback.text : '',
        title: recentFeedback?.rawError || '',
        hidden: !recentFeedback,
        dataset: { ksCloudSyncResult: '1' },
      });
      const setCloudFeedback = (text, isWarn = false, rawError = '') => {
        const clean = safeText(text).trim();
        const cleanRaw = safeText(rawError).trim();
        lastCloudSyncFeedback = { text: clean, isWarn: Boolean(isWarn), rawError: cleanRaw, at: clean ? Date.now() : 0 };
        cloudResultEl.textContent = clean;
        cloudResultEl.title = cleanRaw;
        cloudResultEl.classList?.toggle?.('is-warn', Boolean(isWarn));
        cloudResultEl.hidden = !clean;
      };

      const customBadgeEl = el('span', {
        className: 'ks-cloud-wb-custom-badge',
        text: '',
        hidden: true,
        dataset: { ksCloudWbCustomBadge: '1' },
      });
      const shardListEl = el('div', {
        className: 'ks-cloud-wb-list',
        hidden: !isCloudWbMode,
        dataset: { ksCloudWbList: '1' },
      });

      const mountAllBtn = el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-sm ks-btn-primary',
        text: '一键挂载全部世界',
        hidden: !isCloudWbMode,
        dataset: { ksPlotAction: 'mount-all-worlds' },
      });

      const renderCloudWbStatus = wbStatus => {
        if (!wbStatus || !isCloudWbMode) {
          shardListEl.hidden = true;
          mountAllBtn.hidden = true;
          customBadgeEl.hidden = true;
          return;
        }
        shardListEl.hidden = false;
        mountAllBtn.hidden = false;
        mountAllBtn.disabled = wbStatus.allMounted;
        mountAllBtn.textContent = wbStatus.allMounted ? '全部世界已挂载' : '一键挂载全部世界';
        if (wbStatus.customEntryCount > 0) {
          customBadgeEl.textContent = `已保护 ${wbStatus.customEntryCount} 条自建词条`;
          customBadgeEl.hidden = false;
        } else {
          customBadgeEl.hidden = true;
        }
        clearNode(shardListEl);
        wbStatus.rows.forEach(row => {
          const isActiveWorld = row.worldId === activeWorld.id;
          const statusSubText = row.mounted
            ? `已挂载${row.entryCount > 0 || row.shortHash ? ` (${[row.entryCount > 0 ? `${row.entryCount}条` : '', row.shortHash ? `#${row.shortHash}` : ''].filter(Boolean).join(' · ')})` : ''}`
            : '未挂载 (按需自动拉取)';
          const titleNodes = [el('span', { text: row.name })];
          if (isActiveWorld) {
            titleNodes.push(el('span', { className: 'ks-tag ks-tag-accent', text: '当前使用中' }));
          }
          let actionBtn = null;
          if (isActiveWorld && row.mounted) {
            actionBtn = el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '当前使用中',
              disabled: true,
              title: '当前游玩世界不可卸载',
              attrs: { 'aria-disabled': 'true' },
              dataset: { ksCloudWbAction: 'active-locked', ksWorldId: row.worldId },
            });
          } else if (row.mounted) {
            actionBtn = el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '卸载',
              dataset: { ksCloudWbAction: 'unmount', ksWorldId: row.worldId },
            });
            actionBtn.addEventListener('click', withButtonLock(actionBtn, async () => {
              const keepScrollTop = Number(body?.scrollTop) || 0;
              const res = await cloudWb.unmountWorld(row.worldId);
              if (destroyed) return;
              if (res && res.ok === false) {
                const msg = safeText(res.reason || res.error || `卸载「${row.name}」失败`);
                setCloudFeedback(msg, true);
                showToast('warning', msg);
              } else {
                const msg = `已卸载「${row.name}」世界书分片（自建词条完好保留）`;
                setCloudFeedback(msg, false);
                showToast('success', msg);
              }
              const nextSt = await readCloudWorldbookStatusAsync();
              if (!destroyed && (shardListEl.isConnected || shardListEl.parentNode !== null)) {
                renderCloudWbStatus(nextSt);
                if (keepScrollTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = keepScrollTop;
              }
            }));
          } else {
            actionBtn = el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm ks-btn-primary',
              text: '挂载',
              dataset: { ksCloudWbAction: 'mount', ksWorldId: row.worldId },
            });
            actionBtn.addEventListener('click', withButtonLock(actionBtn, async () => {
              const keepScrollTop = Number(body?.scrollTop) || 0;
              const res = typeof cloudWb.mountWorld === 'function'
                ? await cloudWb.mountWorld(row.worldId, { reason: 'plot-console-manual' })
                : await cloudWb.ensureWorldsMounted([row.worldId], { reason: 'plot-console-manual' });
              if (destroyed) return;
              if (res && res.ok === false) {
                const rawErr = safeText(res.reason || res.error || `挂载「${row.name}」失败`).trim();
                const isNetErr = isCloudNetworkError(rawErr);
                if (isNetErr) {
                  try { console.warn('[KinderSurprise] 挂载云端世界书分片失败明细:', rawErr); } catch {}
                }
                const msg = isNetErr ? CLOUD_OFFLINE_FRIENDLY_MSG : rawErr;
                setCloudFeedback(msg, true, isNetErr ? rawErr : '');
                showToast('warning', msg);
              } else {
                const msg = `已挂载「${row.name}」云端世界书分片`;
                setCloudFeedback(msg, false);
                showToast('success', msg);
              }
              const nextSt = await readCloudWorldbookStatusAsync();
              if (!destroyed && (shardListEl.isConnected || shardListEl.parentNode !== null)) {
                renderCloudWbStatus(nextSt);
                if (keepScrollTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = keepScrollTop;
              }
            }));
          }
          shardListEl.appendChild(el('div', {
            className: `ks-cloud-wb-row${row.mounted ? ' is-mounted' : ''}`,
            dataset: { ksCloudWbWorld: row.worldId, ksMounted: row.mounted ? 'true' : 'false' },
          }, [
            el('div', { className: 'ks-cloud-wb-meta' }, [
              el('div', { className: 'ks-cloud-wb-title' }, titleNodes),
              el('div', { className: `ks-cloud-wb-sub${row.mounted ? ' is-mounted' : ''}`, text: statusSubText }),
            ]),
            el('div', { className: 'ks-cloud-wb-actions' }, [actionBtn]),
          ]));
        });
      };

      mountAllBtn.addEventListener('click', withButtonLock(mountAllBtn, async () => {
        if (!cloudWb || typeof cloudWb.isCloudMode !== 'function' || !cloudWb.isCloudMode()) return;
        const keepScrollTop = Number(body?.scrollTop) || 0;
        const res = typeof cloudWb.mountAllWorlds === 'function'
          ? await cloudWb.mountAllWorlds({ reason: 'plot-console-mount-all' })
          : await cloudWb.ensureWorldsMounted(getWorldList().map(w => w.id), { reason: 'plot-console-mount-all' });
        if (destroyed) return;
        if (res && res.ok === false) {
          const rawErr = safeText(res.reason || res.error || '一键挂载全部世界失败').trim();
          const isNetErr = isCloudNetworkError(rawErr);
          if (isNetErr) {
            try { console.warn('[KinderSurprise] 一键挂载全部世界失败明细:', rawErr); } catch {}
          }
          const msg = isNetErr ? CLOUD_OFFLINE_FRIENDLY_MSG : rawErr;
          setCloudFeedback(msg, true, isNetErr ? rawErr : '');
          showToast('warning', msg);
        } else {
          const msg = '已挂载全部世界云端世界书分片';
          setCloudFeedback(msg, false);
          showToast('success', msg);
        }
        const nextSt = await readCloudWorldbookStatusAsync();
        if (!destroyed && (shardListEl.isConnected || shardListEl.parentNode !== null)) {
          renderCloudWbStatus(nextSt);
          if (keepScrollTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = keepScrollTop;
        }
      }));

      const checkCloudBtn = el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-sm',
        text: '检查云端更新',
        dataset: { ksPlotAction: 'check-cloud-update' },
      });
      checkCloudBtn.addEventListener('click', withButtonLock(checkCloudBtn, async () => {
        const keepScrollTop = Number(body?.scrollTop) || 0;
        const res = await checkCloudUpdates({ forceReload: true });
        if (destroyed) return;
        const latest = summarizeCloudSyncStatus();
        cloudSummaryEl.textContent = latest.summary;
        setCloudFeedback(safeText(res?.message || ''), res?.ok === false, res?.rawError || '');
        if (isCloudWbMode) {
          const nextSt = await readCloudWorldbookStatusAsync();
          if (!destroyed && (shardListEl.isConnected || shardListEl.parentNode !== null)) {
            renderCloudWbStatus(nextSt);
          }
        }
        if (keepScrollTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = keepScrollTop;
      }));

      const cloudHeadBadges = [
        customBadgeEl,
        el('span', { className: `ks-tag${cloudInfo.isCloud ? ' ks-tag-accent' : ''}`, text: cloudInfo.badge }),
      ];
      body.appendChild(el('div', { className: 'ks-section-box', dataset: { ksCloudSyncBox: '1' } }, [
        el('div', { className: 'ks-row-between' }, [
          el('h4', { text: '云端同步与版本' }),
          el('div', { className: 'ks-btn-row' }, cloudHeadBadges),
        ]),
        cloudSummaryEl,
        cloudResultEl,
        el('div', { className: 'ks-btn-row' }, [checkCloudBtn, mountAllBtn]),
        shardListEl,
      ]));

      if (isCloudWbMode) {
        const syncInitial = readCloudWorldbookStatusSync();
        if (syncInitial) renderCloudWbStatus(syncInitial);
        readCloudWorldbookStatusAsync().then(detailed => {
          if (!destroyed && detailed && (shardListEl.isConnected || shardListEl.parentNode !== null)) {
            renderCloudWbStatus(detailed);
            if (savedScrollTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = savedScrollTop;
          }
        }).catch(() => {});
      }
    });
    if (overlay) {
      activeOverlayKind = 'plot';
      restoreOverlayScrollTop(overlay, savedScrollTop);
    }
    return overlay;
  }

  // --- Modal 2: Worldbook Console (/ks-worldbook-console) ---
  function openWorldbookConsole(opts = {}) {
    const savedScrollTop = Number.isFinite(Number(opts?.preserveScrollTop))
      ? Number(opts.preserveScrollTop)
      : captureOverlayScrollTop('worldbook');
    const overlay = openOverlay('世界书控制', '管理详/略角色配对（原生支持单详版与详略双版）、固定详细角色与详细角色上限。', body => {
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

        // Module 4 §1: Top 1-line cloud worldbook unmounted banner with one-click mount-all shortcut
        const cloudWb = HOST.__KS_CLOUD_WB__;
        const wbCloudBannerHost = el('div', { hidden: true, dataset: { ksWbCloudBannerHost: '1' } });
        body.appendChild(wbCloudBannerHost);
        const renderWbCloudBanner = wbStatus => {
          clearNode(wbCloudBannerHost);
          if (!wbStatus || !wbStatus.isCloudMode || !wbStatus.unmountedRows.length) {
            wbCloudBannerHost.hidden = true;
            return;
          }
          const unmountedNames = wbStatus.unmountedRows.map(r => r.name).join('、');
          const wbMountAllBtn = el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary ks-wb-cloud-banner-btn',
            text: '一键挂载全部世界',
            dataset: { ksWbAction: 'mount-all-worlds' },
          });
          wbMountAllBtn.addEventListener('click', withButtonLock(wbMountAllBtn, async () => {
            const res = typeof cloudWb.mountAllWorlds === 'function'
              ? await cloudWb.mountAllWorlds({ reason: 'wb-console-mount-all' })
              : await cloudWb.ensureWorldsMounted(getWorldList().map(w => w.id), { reason: 'wb-console-mount-all' });
            if (destroyed) return;
            if (res && res.ok === false) {
              const rawErr = safeText(res.reason || res.error || '一键挂载全部世界失败').trim();
              showToast('warning', isCloudNetworkError(rawErr) ? CLOUD_OFFLINE_FRIENDLY_MSG : rawErr);
            } else {
              showToast('success', '已挂载全部世界云端世界书分片');
              openWorldbookConsole({ preserveScrollTop: Number(body?.scrollTop) || 0 });
            }
          }));
          wbCloudBannerHost.appendChild(el('div', {
            className: 'ks-banner ks-banner-info ks-wb-cloud-banner',
            dataset: { ksWbCloudBanner: '1' },
          }, [
            el('span', { className: 'ks-wb-cloud-banner-text', text: `云端按需模式：另有 ${wbStatus.unmountedRows.length} 个世界未挂载（${unmountedNames}），切世界或跨界抽卡时自动挂载。` }),
            wbMountAllBtn,
          ]));
          wbCloudBannerHost.hidden = false;
        };
        if (cloudWb && typeof cloudWb.isCloudMode === 'function' && cloudWb.isCloudMode()) {
          const syncWbSt = readCloudWorldbookStatusSync();
          if (syncWbSt) renderWbCloudBanner(syncWbSt);
          readCloudWorldbookStatusAsync().then(detailed => {
            if (!destroyed && detailed && (wbCloudBannerHost.isConnected || wbCloudBannerHost.parentNode !== null)) {
              renderWbCloudBanner(detailed);
            }
          }).catch(() => {});
        }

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

        // Paired Character Section (detail || brief) + One-Click Active-World Batch Mode Switcher
        const activeWorldObj = getWorldEntry(state.世界?.作品ID);
        const batchBar = el('div', {
          className: 'ks-btn-row ks-wb-batch-bar',
          dataset: { ksWbBatchBar: '1' },
        }, [
          el('span', { className: 'ks-muted', text: `批量切换（${activeWorldObj.name}）：` }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '本世界全部自动',
            dataset: { ksWbBatch: 'auto' },
            on: {
              click: async () => {
                const res = await batchSetWorldbookMode('auto');
                showToast('success', `已将本世界 ${res.affectedCount || 0} 名角色切换为自动模式`);
                openWorldbookConsole();
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '本世界全部详版',
            dataset: { ksWbBatch: 'detail' },
            on: {
              click: () => {
                openInModalConfirm(body, {
                  title: '全部切换为详版确认',
                  message: '全部切换为详版可能增加上下文长度，确认对本世界全部角色启用详版吗？',
                  confirmText: '确认启用详版',
                  cancelText: '取消',
                  confirmActionKey: 'wb-batch-detail',
                  onConfirm: async () => {
                    const res = await batchSetWorldbookMode('detail');
                    showToast('success', `已将本世界 ${res.affectedCount || 0} 名角色切换为详版`);
                    openWorldbookConsole();
                  },
                });
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '本世界全部简略',
            dataset: { ksWbBatch: 'brief' },
            on: {
              click: async () => {
                const res = await batchSetWorldbookMode('brief');
                showToast('success', `已将本世界 ${res.affectedCount || 0} 名角色切换为简略模式`);
                openWorldbookConsole();
              },
            },
          }),
        ]);

        const charListBox = el('div', { className: 'ks-section-box' }, [
          el('h4', { text: `角色档案配对（${lastPairingIndex.size} 名）` }),
          batchBar,
        ]);
        if (lastPairingIndex.size === 0) {
          charListBox.appendChild(el('div', { className: 'ks-empty', text: '未在世界书中检测到角色档案条目' }));
        } else {
          // V023-UI-07 + Stage 2.8: Sort active-world non-excluded chars FIRST, badge excluded chars cleanly
          const activeWorkId = safeText(state.世界?.作品ID || activeWorldObj.id).trim();
          const excludedSet = new Set(getExcludedCharacterIds(state));
          const sortedPairs = Array.from(lastPairingIndex.entries()).map(([charId, pair], orderIdx) => {
            const profile = parsedCharactersById.get(charId);
            const regChar = REG.characters?.[charId];
            const charWorkId = safeText(profile?.workId || regChar?.worldId || regChar?.workId || '').trim();
            const isSameWork = !charWorkId || charWorkId === activeWorkId;
            const isInState = Boolean(state.角色状态?.[charId]);
            const isExcluded = excludedSet.has(charId);
            return { charId, pair, profile, isSameWork, isInState, isExcluded, orderIdx };
          }).sort((a, b) => (
            Number(b.isSameWork) - Number(a.isSameWork)
            || Number(a.isExcluded) - Number(b.isExcluded)
            || Number(b.isInState) - Number(a.isInState)
            || (a.orderIdx - b.orderIdx)
          ));

          sortedPairs.forEach(({ charId, pair, profile, isExcluded }) => {
            const curMode = normalizeOverrideMode(overrides[charId]);
            const isPinned = Boolean(pinned[charId]);
            const spoilerMasked = isCharacterSpoilerMasked(charId, state);
            const displayName = resolveConsoleMaskedDisplayName(charId, profile, state);
            const idSubtitle = spoilerMasked ? '角色档案' : charId;
            const pairBadge = pair.canSwitch
              ? '详/略双档'
              : (pair.hasDetail ? '标准单档' : '简略单档');
            const activeBadge = pair.detailEntry && isWorldbookEntryEnabled(pair.detailEntry)
              ? '详版启用'
              : (pair.briefEntry && isWorldbookEntryEnabled(pair.briefEntry) ? '略版启用' : '已停用');

            const setCharMode = async nextMode => {
              await commitMvuChanges(stat => {
                stat.控制 = stat.控制 && typeof stat.控制 === 'object' ? stat.控制 : {};
                stat.控制.世界书条目覆盖 = stat.控制.世界书条目覆盖 || {};
                if (nextMode === 'auto') delete stat.控制.世界书条目覆盖[charId];
                else stat.控制.世界书条目覆盖[charId] = nextMode;
                if (nextMode === 'brief' && stat.控制.手动固定详细角色) {
                  delete stat.控制.手动固定详细角色[charId];
                }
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

            charListBox.appendChild(el('div', {
              className: 'ks-wb-row',
              dataset: isExcluded ? { ksWbChar: charId, ksWbExcluded: '1' } : { ksWbChar: charId },
            }, [
              el('div', { className: 'ks-wb-row-info' }, [
                el('strong', { text: displayName }),
                el('span', { className: 'ks-tag', text: pairBadge }),
                el('span', { className: 'ks-tag ks-tag-accent', text: activeBadge }),
                isExcluded ? el('span', { className: 'ks-tag ks-tag-excluded', text: '已剔除出世界线', dataset: { ksWbExcludedBadge: '1' } }) : null,
                el('span', { className: 'ks-muted', text: idSubtitle }),
              ]),
              el('div', { className: 'ks-btn-row' }, [
                ...(['auto', 'on', 'brief', 'off'].map(m => el('button', {
                  type: 'button',
                  className: `ks-btn ks-btn-sm${curMode === m ? ' ks-btn-primary' : ''}`,
                  text: m === 'auto' ? '自动' : (m === 'on' ? '强制开' : (m === 'brief' ? '简略' : '强制关')),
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

      // Background live refresh (re-renders only if overlay is still open, preserving scrollTop)
      readWorldbookCached(wbName, true).then(async liveEntries => {
        if (destroyed) return;
        await refreshParsedCharacters(false);
        const curOverlay = DOC?.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`);
        if (curOverlay && curOverlay.contains?.(body)) {
          const keepTop = (Number(body?.scrollTop) || 0) || savedScrollTop;
          renderWorldbookBody(liveEntries);
          if (keepTop > 0 && typeof body?.scrollTop === 'number') body.scrollTop = keepTop;
        }
      }).catch(() => {});
    });
    if (overlay) {
      activeOverlayKind = 'worldbook';
      restoreOverlayScrollTop(overlay, savedScrollTop);
    }
    return overlay;
  }

  // --- Modal 3: Quick Options Drawer (/ks-quick-options) ---
  function openQuickOptions() {
    return openOverlay('快捷行动选项', '自动提取本轮剧情给出的行动建议，点击即可填入输入框或直接发送。', body => {
      const options = getLatestQuickOptions();
      if (!options.length) {
        body.appendChild(el('div', {
          className: 'ks-empty-compact',
          text: '本轮回复暂未附带快捷行动建议。',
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
    return openOverlay('自定义立绘与状态栏背景', '支持安全的 https:// 图床直链或本地选图（离线保存在当前浏览器）。', body => {
      // Visuals Config Export / Import + One-Click Clear Toolbar
      const importStatusEl = el('div', { className: 'ks-hint-text', hidden: true });
      const readJsonFileText = file => new Promise((resolve, reject) => {
        if (!file) { reject(new Error('未选择文件')); return; }
        if (typeof file.text === 'function') {
          file.text().then(resolve, reject);
          return;
        }
        const FR = HOST.FileReader || globalThis.FileReader;
        if (typeof FR === 'function') {
          const reader = new FR();
          reader.onload = () => resolve(safeText(reader.result));
          reader.onerror = () => reject(new Error('读取文件失败'));
          reader.readAsText(file);
          return;
        }
        reject(new Error('当前环境不支持读取文件'));
      });

      const importFileInput = el('input', {
        type: 'file',
        hidden: true,
        style: { display: 'none' },
        attrs: { accept: '.json,application/json', 'aria-label': '导入图床配置 JSON 文件' },
        dataset: { ksVisualsImportInput: '1' },
        on: {
          change: async () => {
            const file = importFileInput.files?.[0];
            importFileInput.value = '';
            if (!file) return;
            try {
              const rawText = await readJsonFileText(file);
              const res = importVisualsConfig(rawText);
              if (!res.ok) {
                importStatusEl.className = 'ks-error-text';
                importStatusEl.textContent = res.error || '导入失败';
                importStatusEl.hidden = false;
                showToast('warning', res.error || '导入失败');
              } else {
                const msg = res.rejectedCount > 0
                  ? `已导入 ${res.appliedCount} 条安全链接，拦截 ${res.rejectedCount} 条不安全链接`
                  : `已导入 ${res.appliedCount} 条图床配置链接`;
                showToast('success', msg);
                openVisualsConsole();
              }
            } catch (err) {
              importStatusEl.className = 'ks-error-text';
              importStatusEl.textContent = err?.message || '读取配置文件失败';
              importStatusEl.hidden = false;
            }
          },
        },
      });

      body.appendChild(el('div', { className: 'ks-section-box', dataset: { ksVisualsToolbar: '1' } }, [
        el('h4', { text: '图床配置导入导出与缓存管理' }),
        el('div', { className: 'ks-btn-row' }, [
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary',
            text: '导出图床配置',
            dataset: { ksVisualsAction: 'export' },
            on: {
              click: () => {
                const cfg = exportVisualsConfig();
                const jsonText = JSON.stringify(cfg, null, 2);
                try {
                  const BlobCtor = HOST.Blob || globalThis.Blob;
                  const urlApi = HOST.URL || globalThis.URL;
                  if (typeof BlobCtor === 'function' && typeof urlApi?.createObjectURL === 'function') {
                    const blob = new BlobCtor([jsonText], { type: 'application/json;charset=utf-8' });
                    const dlUrl = urlApi.createObjectURL(blob);
                    const anchor = el('a', {
                      hidden: true,
                      attrs: { href: dlUrl, download: 'ks-visuals-config.json' },
                    });
                    DOC.body.appendChild(anchor);
                    anchor.click?.();
                    removeNode(anchor);
                    scheduleTimeout(() => { try { urlApi.revokeObjectURL?.(dlUrl); } catch {} }, 1000);
                  }
                } catch {}
                importStatusEl.className = 'ks-hint-text';
                importStatusEl.textContent = `已导出图床配置（${Object.keys(cfg.characters || {}).length} 名角色外链，不含本机图片缓存）。`;
                importStatusEl.hidden = false;
                showToast('success', '已导出图床配置 JSON（仅含自定义外链）');
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '导入图床配置',
            dataset: { ksVisualsAction: 'import' },
            on: { click: () => { try { importFileInput.click?.(); } catch {} } },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-danger ks-btn-danger-split',
            text: '清空本机图片缓存',
            dataset: { ksVisualsAction: 'clear-local' },
            on: {
              click: () => {
                openInModalConfirm(body, {
                  title: '清空本机图片缓存确认',
                  message: '将清空当前浏览器中保存的所有状态栏本地上传图片，小手机壁纸、自定义外链与内置立绘不受影响。确认继续吗？',
                  confirmText: '确认清空缓存',
                  cancelText: '取消',
                  confirmActionKey: 'visuals-clear-local',
                  onConfirm: async () => {
                    const res = await clearLocalVisualCache();
                    showToast('success', `已清空本机图片缓存（共清理 ${res.clearedBlobs || 0} 项）`);
                    openVisualsConsole();
                  },
                });
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-danger',
            text: '清空所有自定义外链',
            dataset: { ksVisualsAction: 'clear-urls' },
            on: {
              click: () => {
                openInModalConfirm(body, {
                  title: '清空所有自定义外链确认',
                  message: '将清除全部自定义背景与角色外链，恢复内置默认立绘（本机上传图片缓存不受影响）。确认继续吗？',
                  confirmText: '确认清空外链',
                  cancelText: '取消',
                  confirmActionKey: 'visuals-clear-urls',
                  onConfirm: () => {
                    const res = clearCustomVisualUrls();
                    showToast('success', `已清除 ${res.clearedCount || 0} 条自定义外链配置`);
                    openVisualsConsole();
                  },
                });
              },
            },
          }),
        ]),
        importFileInput,
        importStatusEl,
      ]));

      // Dedicated Player Protagonist Custom Avatar / Portrait Section (world+protagonist scoped!)
      const playerState = currentState();
      const playerScopeKey = getPlayerVisualScopeKey(playerState);
      const playerVis = resolvePlayerVisual(playerState);
      const scopedPlayerCfg = readScopedPlayerEntry(playerScopeKey);
      const legacyPlayerCfg = (playerVis.source === 'custom' && !scopedPlayerCfg)
        ? (customVisualConfig.characters?.[PLAYER_VISUAL_KEY] || {})
        : {};
      const playerInput = el('input', {
        type: 'url',
        className: 'ks-input',
        placeholder: `${playerVis.displayName} 主角立绘直链（https://...）`,
        value: scopedPlayerCfg?.portraitUrl || scopedPlayerCfg?.avatarUrl || legacyPlayerCfg.portraitUrl || legacyPlayerCfg.avatarUrl || '',
        dataset: { ksVisualPlayerInput: '1' },
      });
      const playerErr = el('div', { className: 'ks-error-text', hidden: true });
      const playerFile = el('input', {
        type: 'file',
        hidden: true,
        style: { display: 'none' },
        attrs: { accept: 'image/*', 'aria-label': '上传玩家主角本地立绘' },
        dataset: { ksVisualPlayerFile: '1' },
        on: {
          change: async () => {
            const file = playerFile.files?.[0];
            playerFile.value = '';
            if (!file) return;
            const res = await uploadCustomVisualBlob(`${PLAYER_VISUAL_KEY}::portrait`, file, { scopeKey: playerScopeKey });
            if (!res.ok) {
              playerErr.textContent = res.error || '上传失败';
              playerErr.hidden = false;
            } else {
              showToast('success', '已保存玩家主角本地立绘');
              openVisualsConsole();
            }
          },
        },
      });
      const playerSourceLabel = playerVis.source === 'custom'
        ? '当前生效：玩家自定义立绘（仅限当前世界与主角）'
        : (playerVis.source === 'canon' ? '当前生效：原著主角官方立绘' : '当前生效：默认徽章（可上传或填写直链自定义）');

      body.appendChild(el('div', { className: 'ks-section-box', dataset: { ksVisualPlayerSection: '1' } }, [
        el('h4', { text: '玩家主角自定义头像 / 立绘' }),
        el('div', { className: 'ks-hint-text', text: `${playerVis.displayName} · ${playerSourceLabel}` }),
        playerInput,
        playerErr,
        el('div', { className: 'ks-btn-row' }, [
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm ks-btn-primary',
            text: '保存主角立绘',
            dataset: { ksVisualPlayerSave: '1' },
            on: {
              click: () => {
                const res = setCustomVisualUrl('portrait', playerInput.value, PLAYER_VISUAL_KEY, { scopeKey: playerScopeKey });
                if (!res.ok) {
                  playerErr.textContent = res.error || '链接无效';
                  playerErr.hidden = false;
                } else {
                  playerErr.hidden = true;
                  showToast('success', `已更新 ${playerVis.displayName} 主角立绘`);
                  openVisualsConsole();
                }
              },
            },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '选择本地头像/立绘',
            dataset: { ksVisualPlayerUploadBtn: '1' },
            on: { click: () => { try { playerFile.click?.(); } catch {} } },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '恢复默认',
            dataset: { ksVisualPlayerClear: '1' },
            on: {
              click: () => {
                setCustomVisualUrl('portrait', '', PLAYER_VISUAL_KEY, { scopeKey: playerScopeKey });
                setCustomVisualUrl('avatar', '', PLAYER_VISUAL_KEY, { scopeKey: playerScopeKey });
                showToast('success', '已恢复玩家主角默认视觉');
                openVisualsConsole();
              },
            },
          }),
        ]),
        playerFile,
      ]));

      const bgInput = el('input', {
        type: 'url',
        className: 'ks-input',
        placeholder: '输入安全背景图片直链（https://...）',
        value: customVisualConfig.backgroundUrl || '',
        dataset: { ksVisualBgInput: '1' },
      });
      const bgErr = el('div', { className: 'ks-error-text', hidden: true });
      const bgFile = el('input', {
        type: 'file',
        hidden: true,
        style: { display: 'none' },
        attrs: { accept: 'image/*', 'aria-label': '上传本地状态栏背景图' },
        dataset: { ksVisualBgFile: '1' },
        on: {
          change: async () => {
            const file = bgFile.files?.[0];
            bgFile.value = '';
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

      body.appendChild(el('div', { className: 'ks-section-box', dataset: { ksVisualBgSection: '1' } }, [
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
            text: '选择本地背景图片',
            dataset: { ksVisualBgUploadBtn: '1' },
            on: { click: () => { try { bgFile.click?.(); } catch {} } },
          }),
          el('button', {
            type: 'button',
            className: 'ks-btn ks-btn-sm',
            text: '清除背景',
            on: { click: () => { setCustomVisualUrl('background', ''); openVisualsConsole(); } },
          }),
        ]),
        bgFile,
      ]));

      // Character portrait/avatar customization (V023-UI-02 masked names + A-P1-09 search/filter/thumb/source-badge/reset!)
      const visualsState = currentState();
      const visualsWorkId = safeText(visualsState.世界?.作品ID || getWorldEntry().id).trim();
      const visualsExcludedSet = new Set(getExcludedCharacterIds(visualsState));
      const charItems = Array.from(parsedCharactersById.values())
        .filter(profile => !visualsExcludedSet.has(profile.id))
        .map((profile, orderIdx) => {
          const regChar = REG.characters?.[profile.id];
          const charWorkId = safeText(profile?.workId || regChar?.worldId || regChar?.workId || '').trim();
          const isSameWork = !charWorkId || charWorkId === visualsWorkId;
          const isInState = Boolean(visualsState.角色状态?.[profile.id]);
          const displayName = resolveConsoleMaskedDisplayName(profile.id, profile, visualsState);
          return { profile, isSameWork, isInState, displayName, orderIdx };
        })
        .sort((a, b) => (
          Number(b.isSameWork) - Number(a.isSameWork)
          || Number(b.isInState) - Number(a.isInState)
          || (a.orderIdx - b.orderIdx)
        ));

      let visualSearchQuery = '';
      let visualOnlyActiveWorld = false;
      const charListContainer = el('div', { className: 'ks-visual-char-list' });
      const visualSearchInput = el('input', {
        type: 'search',
        className: 'ks-input',
        placeholder: '搜索角色姓名…',
        dataset: { ksVisualSearch: '1' },
        attrs: { 'aria-label': '搜索角色' },
      });
      const activeOnlyBtn = el('button', {
        type: 'button',
        className: 'ks-btn ks-btn-sm',
        text: '仅看本世界 / 在场',
        dataset: { ksVisualFilter: 'active' },
        attrs: { 'aria-pressed': 'false' },
      });
      const visualMedia = resolveMediaHelper();

      const renderCharVisualRows = () => {
        clearNode(charListContainer);
        const needle = safeText(visualSearchQuery).trim().toLowerCase();
        const visibleItems = charItems.filter(item => {
          if (visualOnlyActiveWorld && !item.isSameWork && !item.isInState) return false;
          if (needle && !item.displayName.toLowerCase().includes(needle)) return false;
          return true;
        });
        if (!visibleItems.length) {
          charListContainer.appendChild(el('div', {
            className: 'ks-empty-compact',
            text: charItems.length ? '没有匹配当前筛选条件的角色' : '暂无可配置的角色',
          }));
          return;
        }
        visibleItems.forEach(({ profile, displayName }) => {
          const curCfg = customVisualConfig.characters?.[profile.id] || {};
          const roleRec = visualsState.角色状态?.[profile.id];
          const vis = resolveCharacterVisual(profile.id, profile, roleRec?.当前形态 || '', visualsState);
          const hasLocalPortraitBlob = Boolean(curCfg.portraitLocalId && blobUrlMap.has(curCfg.portraitLocalId));
          const hasLocalAvatarBlob = Boolean(curCfg.avatarLocalId && blobUrlMap.has(curCfg.avatarLocalId));
          const hasCustomPortrait = Boolean(hasLocalPortraitBlob || curCfg.portraitUrl || vis.hasCustomPortrait);
          const hasCustomAvatar = Boolean(hasLocalAvatarBlob || curCfg.avatarUrl || vis.hasCustomAvatar);
          const hasAnyCustom = Boolean(hasCustomPortrait || hasCustomAvatar);
          const regCharVis = REG.characters?.[profile.id] || null;
          const hasSplitOfficial = Boolean(
            (regCharVis?.avatarUrl && regCharVis?.portraitUrl && regCharVis.avatarUrl !== regCharVis.portraitUrl)
            || (vis.registryAvatarUrl && vis.registryPortraitUrl && vis.registryAvatarUrl !== vis.registryPortraitUrl),
          );
          const sourceLabel = (hasLocalPortraitBlob || hasLocalAvatarBlob)
            ? '本机缓存'
            : (hasAnyCustom ? '自定义外链' : (hasSplitOfficial ? '内置头像+立绘' : (vis.registryPortraitUrl ? '内置立绘' : '默认徽章')));

          const thumbBox = el('div', {
            className: 'ks-visual-thumb',
            style: { backgroundColor: vis.avatarBg },
          });
          if (vis.avatarIsDualDomain || vis.hasCustomAvatar || vis.hasPortrait) {
            const thumbCrop = vis.avatarCrop || visualMedia.getCharacterAvatarCrop(profile.id, REG);
            const thumbImg = el('img', {
              className: 'ks-visual-thumb-img',
              dataset: { ksCrop: thumbCrop, avatarCrop: thumbCrop },
              attrs: { alt: displayName, decoding: 'async', referrerpolicy: 'no-referrer' },
            });
            thumbBox.appendChild(thumbImg);
            if (vis.avatarIsDualDomain) {
              visualMedia.attachDualDomainImage(thumbImg, vis.avatarUrl, {
                hostRef: HOST,
                onAllFailed: () => {
                  removeNode(thumbImg);
                  thumbBox.textContent = vis.monogram;
                },
              });
            } else {
              thumbImg.src = vis.avatarUrl || vis.portraitUrl;
            }
          } else {
            thumbBox.textContent = vis.monogram;
          }

          const pInput = el('input', {
            type: 'url',
            className: 'ks-input',
            placeholder: `${displayName} 立绘直链 (https://...)`,
            value: curCfg.portraitUrl || '',
            dataset: { ksVisualRolePortraitInput: profile.id },
          });
          const aInput = el('input', {
            type: 'url',
            className: 'ks-input',
            placeholder: `${displayName} 头像直链 (https://...)`,
            value: curCfg.avatarUrl || '',
            dataset: { ksVisualRoleAvatarInput: profile.id },
          });
          const errLine = el('div', { className: 'ks-error-text', hidden: true });
          const pFile = el('input', {
            type: 'file',
            hidden: true,
            style: { display: 'none' },
            attrs: { accept: 'image/*', 'aria-label': `上传 ${displayName} 本地立绘` },
            dataset: { ksVisualRoleFile: profile.id },
            on: {
              change: async () => {
                const file = pFile.files?.[0];
                pFile.value = '';
                if (!file) return;
                const res = await uploadCustomVisualBlob(`${profile.id}::portrait`, file);
                if (!res.ok) {
                  errLine.textContent = res.error || '上传失败';
                  errLine.hidden = false;
                } else {
                  showToast('success', `已保存 ${displayName} 本地立绘`);
                  openVisualsConsole();
                }
              },
            },
          });
          const aFile = el('input', {
            type: 'file',
            hidden: true,
            style: { display: 'none' },
            attrs: { accept: 'image/*', 'aria-label': `上传 ${displayName} 本地头像` },
            dataset: { ksVisualRoleAvatarFile: profile.id },
            on: {
              change: async () => {
                const file = aFile.files?.[0];
                aFile.value = '';
                if (!file) return;
                const res = await uploadCustomVisualBlob(`${profile.id}::avatar`, file);
                if (!res.ok) {
                  errLine.textContent = res.error || '上传失败';
                  errLine.hidden = false;
                } else {
                  showToast('success', `已保存 ${displayName} 本地头像`);
                  openVisualsConsole();
                }
              },
            },
          });

          const portraitActionBtns = [
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm ks-btn-primary',
              text: '保存立绘',
              dataset: { ksVisualRolePortraitSave: profile.id },
              on: {
                click: () => {
                  const res = setCustomVisualUrl('portrait', pInput.value, profile.id);
                  if (!res.ok) {
                    errLine.textContent = res.error || '无效链接';
                    errLine.hidden = false;
                  } else {
                    errLine.hidden = true;
                    showToast('success', `已更新 ${displayName} 立绘`);
                    openVisualsConsole();
                  }
                },
              },
            }),
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '选择本地立绘',
              dataset: { ksVisualRoleUploadBtn: profile.id },
              on: { click: () => { try { pFile.click?.(); } catch {} } },
            }),
          ];
          if (hasCustomPortrait) {
            portraitActionBtns.push(el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '重置立绘',
              dataset: { ksVisualRolePortraitReset: profile.id },
              on: {
                click: () => {
                  setCustomVisualUrl('portrait', '', profile.id);
                  showToast('success', `已恢复 ${displayName} 默认立绘`);
                  openVisualsConsole();
                },
              },
            }));
          }

          const avatarActionBtns = [
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm ks-btn-primary',
              text: '保存头像',
              dataset: { ksVisualRoleAvatarSave: profile.id },
              on: {
                click: () => {
                  const res = setCustomVisualUrl('avatar', aInput.value, profile.id);
                  if (!res.ok) {
                    errLine.textContent = res.error || '无效链接';
                    errLine.hidden = false;
                  } else {
                    errLine.hidden = true;
                    showToast('success', `已更新 ${displayName} 头像`);
                    openVisualsConsole();
                  }
                },
              },
            }),
            el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '选择本地头像',
              dataset: { ksVisualRoleAvatarUploadBtn: profile.id },
              on: { click: () => { try { aFile.click?.(); } catch {} } },
            }),
          ];
          if (hasCustomAvatar) {
            avatarActionBtns.push(el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '重置头像',
              dataset: { ksVisualRoleAvatarReset: profile.id },
              on: {
                click: () => {
                  setCustomVisualUrl('avatar', '', profile.id);
                  showToast('success', `已恢复 ${displayName} 默认头像`);
                  openVisualsConsole();
                },
              },
            }));
          }

          const headChildren = [
            thumbBox,
            el('strong', { text: displayName }),
            el('span', { className: `ks-tag${hasAnyCustom ? ' ks-tag-accent' : ''}`, text: sourceLabel, dataset: { ksVisualSource: sourceLabel } }),
          ];
          if (hasAnyCustom) {
            headChildren.push(el('button', {
              type: 'button',
              className: 'ks-btn ks-btn-sm',
              text: '恢复默认',
              dataset: { ksVisualRoleReset: profile.id },
              on: {
                click: () => {
                  setCustomVisualUrl('portrait', '', profile.id);
                  setCustomVisualUrl('avatar', '', profile.id);
                  showToast('success', `已恢复 ${displayName} 默认头像与立绘`);
                  openVisualsConsole();
                },
              },
            }));
          }

          charListContainer.appendChild(el('div', { className: 'ks-list-row', dataset: { ksVisualChar: profile.id } }, [
            el('div', { className: 'ks-visual-char-head' }, headChildren),
            el('div', { className: 'ks-form-row ks-visual-slot-row', dataset: { ksVisualSlot: 'portrait' } }, [
              el('span', { className: 'ks-visual-slot-label', text: '立绘' }),
              pInput,
              ...portraitActionBtns,
            ]),
            el('div', { className: 'ks-form-row ks-visual-slot-row', dataset: { ksVisualSlot: 'avatar' } }, [
              el('span', { className: 'ks-visual-slot-label', text: '头像' }),
              aInput,
              ...avatarActionBtns,
            ]),
            pFile,
            aFile,
            errLine,
          ]));
        });
      };

      visualSearchInput.addEventListener('input', () => {
        visualSearchQuery = visualSearchInput.value;
        renderCharVisualRows();
      });
      activeOnlyBtn.addEventListener('click', () => {
        visualOnlyActiveWorld = !visualOnlyActiveWorld;
        activeOnlyBtn.classList?.toggle?.('ks-btn-primary', visualOnlyActiveWorld);
        activeOnlyBtn.setAttribute?.('aria-pressed', visualOnlyActiveWorld ? 'true' : 'false');
        renderCharVisualRows();
      });

      renderCharVisualRows();
      const charBox = el('div', { className: 'ks-section-box' }, [
        el('h4', { text: '角色自定义头像 / 立绘' }),
        el('div', { className: 'ks-form-row' }, [visualSearchInput, activeOnlyBtn]),
        charListContainer,
      ]);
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
.ks-overlay{position:fixed;top:0;left:0;right:auto;bottom:auto;width:100vw;height:100vh;height:100dvh;min-height:100dvh;z-index:99985;background:rgba(9,13,24,.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}
.ks-modal{width:min(760px,100%);max-height:86vh;max-height:86dvh;display:flex;flex-direction:column;background:#111827;color:#e5edf7;border:1px solid rgba(56,189,248,.28);border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.55);overflow:hidden;box-sizing:border-box}
.ks-modal-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:14px 16px;border-bottom:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.92)}
.ks-modal-titles{min-width:0;flex:1 1 auto}
.ks-modal-header .ks-btn{white-space:nowrap;flex-shrink:0}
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
.ks-input,.ks-select{flex:1 1 160px;min-width:0;background:#0f172a;color:#f1f5f9;border:1px solid rgba(148,163,184,.28);border-radius:8px;padding:7px 10px;font-size:13px;box-sizing:border-box}
select.ks-input,select.ks-select{appearance:none;-webkit-appearance:none;padding-right:30px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394a3b8' d='M2.2 4.2L6 8l3.8-3.8-.9-.9L6 6.2 3.1 3.3z'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center;background-size:12px 12px;cursor:pointer}
.ks-section-box>.ks-input,.ks-section-box>.ks-select,.ks-popover>.ks-input{flex:0 0 auto;width:100%;min-height:36px;height:auto;box-sizing:border-box}
.ks-btn{appearance:none;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.88);color:#e2e8f0;border-radius:8px;padding:7px 12px;font-size:12px;white-space:nowrap;flex-shrink:0;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.ks-btn:hover:not(:disabled){border-color:#38bdf8;background:rgba(56,189,248,.16)}
.ks-btn:disabled{opacity:.52;cursor:not-allowed}
.ks-btn-primary{background:linear-gradient(135deg,#0284c7,#0ea5e9);border-color:#38bdf8;color:#fff;font-weight:600}
.ks-btn-danger{border-color:rgba(248,113,113,.48);background:rgba(127,29,29,.42);color:#fecaca}
.ks-btn-danger:hover:not(:disabled){border-color:#f87171;background:rgba(153,27,27,.62);color:#fff}
.ks-btn-danger-split{margin-left:auto}
.ks-btn-sm{padding:4px 9px;font-size:12px}
.ks-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;font-size:12px}
.ks-banner-warn{background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.4);color:#fde68a}
.ks-banner-info{background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.38);color:#bae6fd}
.ks-banner-muted{background:rgba(30,41,59,.52);border:1px dashed rgba(148,163,184,.26);color:#94a3b8}
.ks-wb-cloud-banner,.custom-ks-wb-cloud-banner{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px}
.ks-wb-cloud-banner-text,.custom-ks-wb-cloud-banner-text{flex:1 1 auto;min-width:0;line-height:1.45}
.ks-wb-cloud-banner-btn,.custom-ks-wb-cloud-banner-btn{flex:0 0 auto;flex-shrink:0;white-space:nowrap}
@media (max-width:560px){.ks-wb-cloud-banner,.custom-ks-wb-cloud-banner{flex-wrap:wrap;gap:8px}}
.ks-mode-list{display:flex;flex-direction:column;gap:8px}
.ks-mode-card{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:9px;background:rgba(30,41,59,.5);border:1px solid rgba(148,163,184,.16)}
.ks-mode-card.is-active{border-color:rgba(56,189,248,.48);background:rgba(12,45,72,.42)}
.ks-mode-card-main{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px}
.ks-mode-card-main strong{font-size:12.5px;color:#f1f5f9}
.ks-visual-char-list{display:flex;flex-direction:column;gap:8px}
.ks-visual-char-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ks-visual-slot-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:4px}
.ks-visual-slot-label{flex:0 0 32px;font-size:11px;font-weight:700;color:#94a3b8;text-align:center}
.ks-visual-thumb{width:36px;height:36px;border-radius:8px;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;border:1px solid rgba(148,163,184,.3);font-size:14px;font-weight:700;color:#fff}
.ks-visual-thumb-img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block}
.ks-visual-thumb-img[data-ks-crop="fullbody"],.ks-visual-thumb-img[data-avatar-crop="fullbody"]{object-fit:cover;object-position:50% 10%;transform:scale(1.45);transform-origin:50% 12%}
.ks-visual-thumb-img[data-ks-crop="splash"]{object-position:center 28%;transform:scale(1.5);transform-origin:50% 28%}
.ks-wb-row,.ks-option-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.14)}
.ks-wb-row-info{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px}
.ks-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:11px;background:rgba(148,163,184,.18);color:#cbd5e1}
.ks-tag-accent{background:rgba(56,189,248,.22);color:#7dd3fc}
.ks-tag-star{background:rgba(245,158,11,.24);color:#fde68a;font-weight:700}
.ks-tag-excluded{background:rgba(239,68,68,.18);border:1px solid rgba(248,113,113,.42);color:#fca5a5}
.ks-tag-locked{background:rgba(100,116,139,.22);border:1px dashed rgba(148,163,184,.42);color:#94a3b8;font-style:italic}
.ks-spoiler-mask-row{background:rgba(15,23,42,.36);border:1px dashed rgba(148,163,184,.24);align-items:flex-start}
.ks-confirm-box{background:rgba(30,41,59,.96);border:1px solid rgba(245,158,11,.55);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 28px rgba(0,0,0,.4)}
.ks-confirm-title{font-size:13px;font-weight:700;color:#fcd34d}
.ks-confirm-message{font-size:12px;line-height:1.5;color:#e2e8f0}
.ks-confirm-actions{justify-content:flex-end}
.ks-wb-batch-bar{padding:6px 8px;border-radius:8px;background:rgba(30,41,59,.45);border:1px solid rgba(148,163,184,.14)}
.ks-lightbox-overlay{position:fixed;top:0;left:0;right:auto;bottom:auto;width:100vw;height:100vh;height:100dvh;min-height:100dvh;z-index:99995;background:rgba(5,8,16,.96);backdrop-filter:blur(14px);display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden}
.ks-lightbox-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:rgba(15,23,42,.92);border-bottom:1px solid rgba(148,163,184,.2);color:#f8fafc;flex:0 0 auto}
.ks-lightbox-caption{font-size:13px;font-weight:600;color:#e2e8f0;overflow-wrap:anywhere}
.ks-lightbox-zoom-label{min-width:36px;display:inline-block;text-align:center}
.ks-lightbox-variant-bar{display:inline-flex;align-items:center;gap:4px;padding:2px;border-radius:999px;background:rgba(15,23,42,.86);border:1px solid rgba(148,163,184,.32)}
.ks-lightbox-variant-btn{border-radius:999px;padding:3px 10px;font-size:11.5px;border-color:transparent;background:transparent;color:#cbd5e1}
.ks-lightbox-variant-btn.is-active,.ks-lightbox-variant-btn[aria-pressed="true"]{background:linear-gradient(135deg,#0284c7,#0ea5e9);border-color:#38bdf8;color:#fff;font-weight:600}
.ks-lightbox-stage{flex:1 1 auto;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto;min-height:0;background:radial-gradient(circle at 50% 44%,rgba(148,163,184,.18),rgba(15,23,42,.08) 42%,transparent 70%)}
.ks-lightbox-img{max-width:92vw;max-height:80vh;max-height:80dvh;border-radius:12px;object-fit:contain;box-shadow:0 20px 54px rgba(0,0,0,.6);transition:transform .14s ease;transform-origin:center center}
.ks-muted{font-size:11px;color:#94a3b8}
.ks-empty{font-size:12px;color:#94a3b8;padding:6px 0}
.ks-empty-compact,.custom-ks-empty-compact{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;border:1px dashed rgba(148,163,184,.22);border-radius:8px;background:rgba(15,23,42,.48);color:#cbd5e1;font-size:11.5px;line-height:1.35}
.ks-status-section[data-ks-empty="true"],.custom-ks-status-section[data-ks-empty="true"]{padding:6px 10px;margin:5px 0}
.ks-status-section[data-ks-empty="true"] h4,.custom-ks-status-section[data-ks-empty="true"] h4{margin-bottom:3px}
.ks-error-text{font-size:12px;color:#fca5a5}
.ks-hint-text{font-size:11px;color:#94a3b8}
.ks-popover{position:fixed;top:50vh;top:50dvh;left:50vw;right:auto;bottom:auto;transform:translate(-50%,-50%);z-index:99992;width:min(400px,calc(100vw - 24px));background:#0f172a;color:#f1f5f9;border:1px solid rgba(56,189,248,.4);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 16px 40px rgba(0,0,0,.6);box-sizing:border-box}
.ks-popover-title{font-size:14px;font-weight:700;color:#f8fafc}
.ks-popover-actions{display:flex;justify-content:flex-end;gap:8px}
.ks-regex-toast{position:fixed;right:16px;top:calc(100vh - 16px);top:calc(100dvh - 16px);bottom:auto;transform:translateY(-100%);z-index:9980;width:min(360px,calc(100vw - 32px));background:#1e293b;color:#f8fafc;border:1px solid rgba(245,158,11,.45);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 12px 32px rgba(0,0,0,.45);box-sizing:border-box}
.ks-regex-toast-title{font-size:13px;font-weight:700;color:#fcd34d}
.ks-regex-toast-body{font-size:12px;line-height:1.5;color:#cbd5e1}
.ks-status-relation-rail,.custom-ks-status-relation-rail{position:relative;max-width:100%}
.ks-status-rail-items,.custom-ks-status-rail-items{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;overflow-x:auto;padding:0 18px 4px 0;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.32) transparent;-webkit-mask-image:linear-gradient(90deg,#000 0%,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(90deg,#000 0%,#000 calc(100% - 22px),transparent 100%)}
.ks-status-rail-items::-webkit-scrollbar,.custom-ks-status-rail-items::-webkit-scrollbar{height:4px}
.ks-status-rail-items::-webkit-scrollbar-track,.custom-ks-status-rail-items::-webkit-scrollbar-track{background:transparent}
.ks-status-rail-items::-webkit-scrollbar-thumb,.custom-ks-status-rail-items::-webkit-scrollbar-thumb{background:rgba(148,163,184,.32);border-radius:999px}
.ks-rail-item{flex:0 0 auto;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.72);color:#e2e8f0;font-size:12px;cursor:pointer}
.ks-rail-item.is-active,.ks-rail-item.custom-is-active,.custom-ks-rail-item.is-active,.custom-ks-rail-item.custom-is-active{border-color:rgba(56,189,248,.88);background:rgba(12,45,72,.86);color:#f8fafc;box-shadow:0 0 0 1px rgba(56,189,248,.28) inset}
.ks-rail-name{white-space:nowrap;flex:0 0 auto}
.ks-rail-avatar{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;overflow:hidden;flex:0 0 auto}
.ks-rail-avatar-img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block;border-radius:50%}
.ks-rail-avatar-img[data-ks-crop="fullbody"],.ks-rail-avatar-img[data-avatar-crop="fullbody"],.ks-status-rail-avatar[data-avatar-crop="fullbody"] img,.custom-ks-status-rail-avatar[data-avatar-crop="fullbody"] img,.ks-rail-avatar[data-ks-crop="fullbody"] .ks-rail-avatar-img,.ks-rail-avatar[data-avatar-crop="fullbody"] .ks-rail-avatar-img,.custom-ks-rail-avatar[data-ks-crop="fullbody"] .custom-ks-rail-avatar-img,.custom-ks-rail-avatar[data-avatar-crop="fullbody"] .custom-ks-rail-avatar-img,.ks-status-avatar-image[data-ks-crop="fullbody"],.custom-ks-status-avatar-image[data-ks-crop="fullbody"]{object-fit:cover;object-position:50% 10%;transform:scale(1.45);transform-origin:50% 12%}
.ks-rail-avatar[data-ks-crop="splash"] .ks-rail-avatar-img,.ks-rail-avatar-img[data-ks-crop="splash"],.ks-status-avatar-image[data-ks-crop="splash"],.custom-ks-status-avatar-image[data-ks-crop="splash"],.ks-status-player-portrait-img[data-ks-crop="splash"],.custom-ks-status-player-portrait-img[data-ks-crop="splash"]{object-fit:cover;object-position:center 28%;transform:scale(1.62);transform-origin:50% 28%}
.ks-dot-present{flex:0 0 auto;width:7px;height:7px;border-radius:50%;background:#34d399;display:inline-block}
.ks-form-btn{padding:3px 9px;border-radius:999px;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.7);color:#cbd5e1;font-size:11px;cursor:pointer}
.ks-form-btn.is-active{border-color:#f59e0b;background:rgba(245,158,11,.22);color:#fde68a;font-weight:600}
.ks-ext-chip{display:inline-flex;align-items:center;gap:2px;padding:3px 8px;border-radius:8px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.24);font-size:11px;color:#e0f2fe}
.ks-currency-pill,.custom-ks-currency-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:8px;background:rgba(30,41,59,.72);border:1px solid rgba(148,163,184,.2);font-size:12px}
.ks-currency-ref,.custom-ks-currency-ref{font-size:11px;color:#94a3b8;font-weight:400}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-currency-ref,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-currency-ref,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-currency-ref,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-currency-ref{color:#cbd5e1}
.ks-currency-credit,.custom-ks-currency-credit,.ks-currency-legacy,.custom-ks-currency-legacy{border-color:rgba(245,158,11,.38);background:rgba(54,42,16,.52);color:#fef08a}
.ks-currency-gacha,.custom-ks-currency-gacha{border-color:rgba(167,139,250,.46);background:rgba(46,26,82,.58);color:#ede9fe}
.ks-currency-kind-tag,.custom-ks-currency-kind-tag{display:inline-flex;align-items:center;padding:0 5px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(167,139,250,.22);border:1px solid rgba(196,181,253,.38);color:#ddd6fe;line-height:1.45}
.ks-overview-econ-note{flex:1 0 100%;margin-top:4px;font-size:11.5px;color:#cbd5e1}
.ks-list-row{padding:6px 8px;border-radius:8px;background:rgba(15,23,42,.5);border:1px solid rgba(148,163,184,.12);display:flex;flex-direction:column;gap:3px;font-size:12px}
.ks-list-row-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.ks-list-row-desc{font-size:11px;color:#94a3b8;line-height:1.45}
.ks-list-row.ks-inv-item,.ks-inv-item,.custom-ks-inv-item{display:flex;flex-wrap:wrap;flex-direction:row;align-items:flex-start;justify-content:space-between;gap:8px;padding:7px 9px;margin-bottom:6px;border:1px solid rgba(148,163,184,.18);border-radius:9px;background:rgba(30,41,59,.48);min-width:0;max-width:100%}
.ks-list-row.ks-inv-item[data-ks-starred="true"],.ks-inv-item[data-ks-starred="true"],.custom-ks-inv-item[data-ks-starred="true"]{border-color:rgba(251,191,36,.44);background:rgba(45,35,16,.44)}
.ks-inv-item-main,.custom-ks-inv-item-main{flex:1 1 140px;min-width:0;display:flex;flex-direction:column;gap:3px;overflow-wrap:anywhere;word-break:break-word}
.ks-inv-item-actions,.custom-ks-inv-item-actions{display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:5px;flex:0 0 auto;max-width:100%}
.ks-inv-btn,.custom-ks-inv-btn,.ks-inv-star-btn,.custom-ks-inv-star-btn,.ks-inv-equip-btn,.custom-ks-inv-equip-btn,.ks-inv-gift-btn,.custom-ks-inv-gift-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 9px;border:1px solid rgba(148,163,184,.36);border-radius:7px;background:rgba(15,23,42,.86);color:#e2e8f0;font:inherit;font-size:11.5px;line-height:1.25;cursor:pointer;white-space:nowrap}
.ks-inv-star-btn,.custom-ks-inv-star-btn{order:99;min-width:28px}
.ks-inv-gift-btn,.custom-ks-inv-gift-btn{border-color:rgba(192,132,252,.56);background:rgba(59,28,92,.64);color:#f3e8ff;font-weight:600}
.ks-inv-gift-btn:hover:not(:disabled),.custom-ks-inv-gift-btn:hover:not(:disabled){border-color:#d8b4fe;background:rgba(88,28,135,.78);color:#fff}
.ks-inv-star-btn[aria-pressed="true"],.custom-ks-inv-star-btn[aria-pressed="true"]{border-color:rgba(251,191,36,.72);background:rgba(245,158,11,.22);color:#fde68a;font-weight:700}
.ks-inv-equip-btn[aria-pressed="true"],.custom-ks-inv-equip-btn[aria-pressed="true"]{border-color:rgba(52,211,153,.65);background:rgba(16,185,129,.22);color:#6ee7b7;font-weight:700}
.ks-portfolio-summary,.custom-ks-portfolio-summary,[data-field="portfolioSummary"]{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:7px;padding:6px 9px;border:1px solid rgba(56,189,248,.24);border-radius:8px;background:rgba(15,23,42,.76);color:#cbd5e1;font-size:11.5px;min-width:0;max-width:100%;box-sizing:border-box}
.ks-portfolio-summary:empty,.custom-ks-portfolio-summary:empty,[data-field="portfolioSummary"]:empty{display:none}
.ks-portfolio-summary strong,.custom-ks-portfolio-summary strong,[data-field="portfolioSummary"] strong{color:#fde68a;font-weight:700}
.ks-portfolio-summary .ks-muted,.custom-ks-portfolio-summary .ks-muted,[data-field="portfolioSummary"] .ks-muted{color:#cbd5e1}
.ks-assets-section,.custom-ks-assets-section,[data-ks-assets-section="1"]{border-color:rgba(245,158,11,.26)}
.ks-assets-subtitle,.custom-ks-assets-subtitle{margin:-2px 0 6px;font-size:11.5px;color:#94a3b8;overflow-wrap:anywhere;word-break:break-word}
.ks-assets-due-banner,.custom-ks-assets-due-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;padding:6px 9px;border:1px solid rgba(52,211,153,.45);border-radius:8px;background:rgba(16,185,129,.14);color:#a7f3d0;font-size:12px;min-width:0;max-width:100%;box-sizing:border-box}
.ks-asset-settle-btn,.custom-ks-asset-settle-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:1px solid rgba(52,211,153,.68);border-radius:999px;background:rgba(16,185,129,.24);color:#6ee7b7;font:inherit;font-size:11.5px;font-weight:700;line-height:1.25;padding:3px 10px;white-space:nowrap;cursor:pointer}
.ks-asset-settle-btn:hover:not(:disabled),.custom-ks-asset-settle-btn:hover:not(:disabled){border-color:#6ee7b7;background:rgba(16,185,129,.34);color:#ecfdf5}
.ks-asset-groups,.custom-ks-asset-groups{display:flex;flex-direction:column;gap:10px;min-width:0;max-width:100%}
.ks-asset-group,.custom-ks-asset-group{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:100%}
.ks-asset-group-title,.custom-ks-asset-group-title{font-size:11.5px;font-weight:700;color:#fcd34d;letter-spacing:.02em;padding-bottom:3px;border-bottom:1px dashed rgba(245,158,11,.28)}
.ks-asset-card,.custom-ks-asset-card{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px;padding:9px 11px;border:1px solid rgba(148,163,184,.24);border-radius:10px;background:rgba(15,23,42,.74);color:#e2e8f0;min-width:0;max-width:100%;box-sizing:border-box}
.ks-asset-card-main,.custom-ks-asset-card-main{flex:1 1 170px;min-width:0;display:flex;flex-direction:column;gap:5px;overflow-wrap:anywhere;word-break:break-word}
.ks-asset-card-head,.custom-ks-asset-card-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;color:#f8fafc;font-size:12.5px}
.custom-ks-asset-card-meta,.ks-asset-card-meta{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;font-size:11.5px;line-height:1.45;color:#cbd5e1;min-width:0}
.ks-asset-meta-item,.custom-ks-asset-meta-item{display:inline-flex;align-items:center;padding:2px 7px;border-radius:6px;background:rgba(30,41,59,.84);border:1px solid rgba(148,163,184,.18);color:#cbd5e1;white-space:normal;overflow-wrap:anywhere}
.ks-asset-card-actions,.custom-ks-asset-card-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:0 0 auto;max-width:100%}
.ks-asset-toggle-btn,.custom-ks-asset-toggle-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:4px 11px;border:1px solid rgba(148,163,184,.48);border-radius:999px;background:rgba(30,41,59,.94);color:#e2e8f0;font:inherit;font-size:11.5px;font-weight:600;line-height:1.25;cursor:pointer;white-space:nowrap}
.ks-asset-toggle-btn:hover:not(:disabled),.custom-ks-asset-toggle-btn:hover:not(:disabled){border-color:#7dd3fc;background:rgba(51,65,85,.96);color:#f8fafc}
.ks-asset-toggle-btn[aria-pressed="true"],.custom-ks-asset-toggle-btn[aria-pressed="true"]{border-color:rgba(52,211,153,.68);background:rgba(16,185,129,.22);color:#6ee7b7}
[data-ks-readonly="true"] .ks-inv-gift-btn,[data-ks-readonly="true"] .custom-ks-inv-gift-btn,[data-ks-readonly="true"] .ks-asset-toggle-btn,[data-ks-readonly="true"] .custom-ks-asset-toggle-btn,[data-ks-readonly="true"] .ks-asset-settle-btn,[data-ks-readonly="true"] .custom-ks-asset-settle-btn{opacity:.42;cursor:not-allowed;filter:grayscale(.45)}
.ks-micro-edit-btn,.custom-ks-micro-edit-btn{border:none;background:transparent;color:#94a3b8;cursor:pointer;padding:0 4px;font-size:12px}
.ks-micro-edit-btn:hover,.custom-ks-micro-edit-btn:hover{color:#38bdf8}
.ks-status-affection,.custom-ks-status-affection{display:flex;flex-direction:column;gap:4px}
.ks-status-meter,.custom-ks-status-meter,.ks-status-meter-row,.custom-ks-status-meter-row{display:grid;grid-template-columns:46px minmax(0,1fr) auto;align-items:center;gap:6px;white-space:nowrap;min-width:0;max-width:100%;font-size:12px}
.ks-status-meter-label,.custom-ks-status-meter-label{color:#cbd5e1;white-space:nowrap}
.ks-status-meter-val,.custom-ks-status-meter-val{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px;min-width:0;white-space:normal}
.ks-status-meter-val strong,.custom-ks-status-meter-val strong{color:#f8fafc;white-space:nowrap}
.ks-status-meter .ks-micro-edit-btn,.custom-ks-status-meter .custom-ks-micro-edit-btn,.ks-status-meter-row .ks-micro-edit-btn,.custom-ks-status-meter-row .custom-ks-micro-edit-btn{justify-self:end;flex:0 0 auto;padding:2px 6px;font-size:11px;line-height:1.2}
.ks-status-meter-spacer,.custom-ks-status-meter-spacer{display:inline-block;width:24px;height:1px}
/* Stage v0.3.6 Layout A (DOMPurify-immune triple-insurance mirror of status-bar-shell.html!) */
@keyframes ks-portrait-fade-in{from{opacity:0;transform:scale(1.015)}to{opacity:1;transform:scale(1)}}
@keyframes ks-portrait-fade-out{from{opacity:1}to{opacity:0}}
[data-ks-status="1"]{display:flex;flex-direction:column}
[data-ks-status="1"] [hidden]{display:none!important}
.ks-status-codename:empty,.custom-ks-status-codename:empty,.ks-status-role:empty,.custom-ks-status-role:empty,.ks-status-subtitle:empty,.custom-ks-status-subtitle:empty,.ks-status-opt-badge:empty,.custom-ks-status-opt-badge:empty{display:none}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-avatar-frame,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-avatar-frame,[data-ks-status="1"][data-ks-has-portrait="true"] [data-field="avatarFrame"]{display:none}
[data-ks-status="1"] [data-ks-stage-body="1"],[data-ks-status="1"] .ks-status-stage-body,[data-ks-status="1"] .custom-ks-status-stage-body{position:relative;overflow:hidden;flex:1 1 auto;display:flex;flex-direction:column;min-width:0}
[data-ks-status="1"][data-collapsed="true"] [data-ks-stage-body="1"],[data-ks-status="1"][data-collapsed="true"] .ks-status-stage-body,[data-ks-status="1"][data-collapsed="true"] .custom-ks-status-stage-body{display:none!important}
[data-ks-status="1"] [data-field="portraitStage"]{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:0;background-size:cover;background-position:center;background-repeat:no-repeat}
[data-ks-status="1"][data-ks-has-portrait="true"]:not([data-ks-has-custom-bg="true"]):not(.has-custom-bg):not(.custom-has-custom-bg) [data-field="portraitStage"]::before,.ks-status-root[data-ks-has-portrait="true"]:not([data-ks-has-custom-bg="true"]):not(.has-custom-bg):not(.custom-has-custom-bg) [data-field="portraitStage"]::before,.custom-ks-status-root[data-ks-has-portrait="true"]:not([data-ks-has-custom-bg="true"]):not(.has-custom-bg):not(.custom-has-custom-bg) [data-field="portraitStage"]::before{content:"";position:absolute;inset:-24px;background:var(--ks-portrait-edge-bg,none) center/cover no-repeat;filter:blur(22px) brightness(.42) saturate(1.15);pointer-events:none;z-index:0;transition:background-image .26s ease,opacity .26s ease}
[data-ks-status="1"] [data-field="portrait"],[data-ks-status="1"] [data-field="portraitPrev"]{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%;display:block;pointer-events:none;transition:opacity .26s ease;will-change:opacity}
[data-ks-status="1"] [data-field="portrait"][hidden],[data-ks-status="1"] [data-field="portraitPrev"][hidden]{display:none!important}
[data-ks-status="1"] [data-field="portraitPrev"],.ks-portrait-layer-prev,.custom-ks-portrait-layer-prev{position:absolute;inset:0;z-index:1;opacity:1;pointer-events:none;transition:opacity .26s ease}
[data-ks-status="1"] [data-field="portraitPrev"].is-fading-out,.ks-portrait-layer-prev.is-fading-out,.custom-ks-portrait-layer-prev.is-fading-out{opacity:0;animation:ks-portrait-fade-out .26s ease forwards}
[data-ks-status="1"][data-ks-has-portrait="true"] [data-field="portrait"],.ks-status-root.has-portrait [data-field="portrait"],.custom-ks-status-root.has-portrait [data-field="portrait"],.custom-ks-status-root.custom-has-portrait [data-field="portrait"]{opacity:1;z-index:2;filter:saturate(1.03) contrast(1.03)}
[data-ks-status="1"] [data-field="portrait"].is-crossfade-in,.ks-portrait-layer-curr.is-crossfade-in,.custom-ks-portrait-layer-curr.is-crossfade-in{animation:ks-portrait-fade-in .26s ease}
[data-ks-status="1"] [data-field="portrait"][data-ks-portrait-crop="headshot"],[data-ks-status="1"] [data-field="portraitPrev"][data-ks-portrait-crop="headshot"]{object-fit:cover;object-position:50% 12%;padding-top:14px}
[data-ks-status="1"] [data-field="portrait"][data-ks-portrait-crop="fullbody"],[data-ks-status="1"] [data-field="portraitPrev"][data-ks-portrait-crop="fullbody"]{object-fit:cover;object-position:50% 0%;padding-top:24px}
[data-ks-status="1"] [data-field="portrait"][data-ks-portrait-crop="splash"],[data-ks-status="1"] [data-field="portraitPrev"][data-ks-portrait-crop="splash"]{object-fit:cover;object-position:50% 10%}
[data-ks-status="1"][data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portrait"][data-ks-portrait-fit="feathered-contain"],[data-ks-status="1"][data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portraitPrev"][data-ks-portrait-fit="feathered-contain"],.ks-status-root[data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portrait"][data-ks-portrait-fit="feathered-contain"],.ks-status-root[data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portraitPrev"][data-ks-portrait-fit="feathered-contain"],.custom-ks-status-root[data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portrait"][data-ks-portrait-fit="feathered-contain"],.custom-ks-status-root[data-ui-visible="true"]:not([data-ks-stage-mode="cinema-wide"]) [data-field="portraitPrev"][data-ks-portrait-fit="feathered-contain"]{object-fit:contain;object-position:center top;width:auto;height:100%;max-width:100%;max-height:100%;padding:0;margin:0 auto;left:0;right:0;top:0;bottom:0;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 10%,#000 90%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0%,#000 10%,#000 90%,transparent 100%)}
[data-ks-status="1"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="cover"],[data-ks-status="1"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="cover"],.ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="cover"],.ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="cover"],.custom-ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="cover"],.custom-ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="cover"]{object-fit:cover;object-position:50% 8%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="contain"],[data-ks-status="1"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="contain"],.ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="contain"],.ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="contain"],.custom-ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit="contain"],.custom-ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit="contain"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"] .ks-status-portrait-scrim,[data-ks-status="1"] .custom-ks-status-portrait-scrim{position:absolute;inset:0;z-index:3;pointer-events:none;transition:opacity .22s ease}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-portrait-scrim,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-portrait-scrim{background:linear-gradient(180deg,rgba(8,12,24,.46) 0%,rgba(8,12,24,.44) 38%,rgba(8,12,24,.50) 72%,rgba(8,12,24,.64) 100%);box-shadow:inset 0 0 54px 6px rgba(5,8,16,.32)}
[data-ks-status="1"] .ks-status-topbar,[data-ks-status="1"] .custom-ks-status-topbar,[data-ks-status="1"] .ks-status-scroll,[data-ks-status="1"] .custom-ks-status-scroll,[data-ks-status="1"] .ks-status-footer,[data-ks-status="1"] .custom-ks-status-footer{position:relative;z-index:4}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-topbar,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-topbar,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-topbar,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-topbar{background:rgba(11,17,32,.80);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-footer,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-footer,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-footer,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-footer{background:rgba(9,14,26,.84);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-current,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-current,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-current,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-current{padding:8px 10px;border:1px solid rgba(148,163,184,.24);border-radius:10px;background:rgba(11,17,32,.76);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-section{background:rgba(11,17,32,.76);border-color:rgba(148,163,184,.24);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-detail,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-detail,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-detail,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-detail,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-quote,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-quote,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-quote,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-quote,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-affection,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-affection,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-affection,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-affection,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-badge,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-badge,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-badge,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-badge,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-list-row,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-list-row,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-inv-item,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-inv-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-inv-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-inv-item,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-asset-card,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-asset-card,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-asset-card,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-asset-card,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-portfolio-summary,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-portfolio-summary,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-portfolio-summary,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-portfolio-summary{background:rgba(11,17,32,.76);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}
[data-ks-status="1"] .ks-status-attitude,[data-ks-status="1"] .custom-ks-status-attitude,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-attitude,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-attitude,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-attitude,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-attitude{padding:6px 9px;border-radius:8px;background:rgba(11,17,32,.76);border:1px solid rgba(148,163,184,.18);color:#f1f5f9;text-shadow:0 1px 2px rgba(2,6,23,.72)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-detail span,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-detail span,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-detail span,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-detail span,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-asset-card-meta,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-asset-card-meta,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-asset-card-meta,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-asset-card-meta,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-list-row-desc,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-list-row-desc,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-portfolio-summary .ks-muted,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-portfolio-summary .ks-muted,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-portfolio-summary .ks-muted,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-portfolio-summary .ks-muted{color:#cbd5e1}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-rail-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-rail-item,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-rail-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-rail-item{background:rgba(15,23,42,.72)}
[data-ks-status="1"][data-ks-has-portrait="true"] .ks-rail-item.is-active,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-rail-item.custom-is-active,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-rail-item.is-active,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-rail-item.custom-is-active,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-rail-item.is-active,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-rail-item.custom-is-active,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-rail-item.is-active,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-rail-item.custom-is-active{background:rgba(12,45,72,.86);border-color:rgba(56,189,248,.88);color:#f8fafc;box-shadow:0 0 0 1px rgba(56,189,248,.28) inset}
/* Stage v0.3.7 + v0.3.9 Dual-Platform Comfort Layout, Safe Mode, Multi-Variant & Filmstrip (DOMPurify-immune triple-insurance mirror of status-bar-shell.html!) */
.ks-role-mobile-hero,.custom-ks-role-mobile-hero,[data-ks-mobile-hero="1"]{display:none}
.ks-role-mobile-hero-actions,.custom-ks-role-mobile-hero-actions{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:4px;max-width:100%;z-index:2}
.ks-role-hero-pill,.custom-ks-role-hero-pill{display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 9px;border:1px solid rgba(148,163,184,.38);border-radius:999px;background:rgba(9,14,26,.64);color:#f1f5f9;font:inherit;font-size:11px;line-height:1.25;cursor:pointer;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);white-space:nowrap}
.ks-role-hero-pill:focus-visible,.custom-ks-role-hero-pill:focus-visible,.ks-variant-nav-btn:focus-visible,.custom-ks-variant-nav-btn:focus-visible,.ks-variant-trigger-btn:focus-visible,.custom-ks-variant-trigger-btn:focus-visible,.ks-variant-mask-btn:focus-visible,.custom-ks-variant-mask-btn:focus-visible,.ks-variant-auto-btn:focus-visible,.custom-ks-variant-auto-btn:focus-visible,.ks-variant-close-btn:focus-visible,.custom-ks-variant-close-btn:focus-visible,.ks-variant-option:focus-visible,.custom-ks-variant-option:focus-visible,.ks-lightbox-safe-btn:focus-visible,.custom-ks-lightbox-safe-btn:focus-visible,.ks-lightbox-mask-btn:focus-visible,.custom-ks-lightbox-mask-btn:focus-visible,.ks-lightbox-thumb:focus-visible,.custom-ks-lightbox-thumb:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}
.ks-status-safe-btn,.custom-ks-status-safe-btn,.ks-lightbox-safe-btn,.custom-ks-lightbox-safe-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid rgba(148,163,184,.32);border-radius:999px;background:rgba(30,41,59,.78);color:#cbd5e1;font:inherit;font-size:11.5px;line-height:1.25;padding:3px 9px;cursor:pointer;white-space:nowrap;transition:border-color .16s ease,background .16s ease,color .16s ease}
.ks-safe-dot,.custom-ks-safe-dot{width:6px;height:6px;border-radius:999px;background:rgba(148,163,184,.58);flex:0 0 auto;transition:background .16s ease,box-shadow .16s ease}
.ks-status-safe-btn[aria-pressed="true"],.ks-status-safe-btn.is-active,.custom-ks-status-safe-btn[aria-pressed="true"],.custom-ks-status-safe-btn.is-active,.ks-lightbox-safe-btn[aria-pressed="true"],.ks-lightbox-safe-btn.is-active,.custom-ks-lightbox-safe-btn[aria-pressed="true"],.custom-ks-lightbox-safe-btn.is-active{border-color:rgba(52,211,153,.78);background:rgba(16,185,129,.24);color:#a7f3d0;font-weight:600;box-shadow:0 0 0 1px rgba(52,211,153,.28) inset}
.ks-status-safe-btn[aria-pressed="true"] .ks-safe-dot,.ks-status-safe-btn.is-active .ks-safe-dot,.custom-ks-status-safe-btn[aria-pressed="true"] .custom-ks-safe-dot,.custom-ks-status-safe-btn.is-active .custom-ks-safe-dot,.ks-lightbox-safe-btn[aria-pressed="true"] .ks-safe-dot,.ks-lightbox-safe-btn.is-active .ks-safe-dot,.custom-ks-lightbox-safe-btn[aria-pressed="true"] .custom-ks-safe-dot,.custom-ks-lightbox-safe-btn.is-active .custom-ks-safe-dot{background:#34d399;box-shadow:0 0 6px rgba(52,211,153,.78)}
.ks-variant-stage-dock,.custom-ks-variant-stage-dock{position:absolute;right:10px;bottom:54px;z-index:6;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:5px;max-width:calc(100% - 20px);pointer-events:auto}
.ks-variant-capsule,.custom-ks-variant-capsule{display:inline-flex;align-items:center;gap:0;border:1px solid rgba(148,163,184,.38);border-radius:999px;background:rgba(9,14,26,.72);color:#f1f5f9;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(2,6,23,.42);overflow:hidden;max-width:100%}
.ks-variant-nav-btn,.custom-ks-variant-nav-btn{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 6px;border:0;background:transparent;color:#e2e8f0;font:inherit;font-size:13px;line-height:1;cursor:pointer;transition:background .14s ease,color .14s ease}
.ks-variant-nav-btn:hover,.custom-ks-variant-nav-btn:hover{background:rgba(56,189,248,.22);color:#f0f9ff}
.ks-variant-trigger-btn,.custom-ks-variant-trigger-btn{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:168px;height:24px;padding:0 7px;border:0;border-left:1px solid rgba(148,163,184,.2);border-right:1px solid rgba(148,163,184,.2);background:transparent;color:#f1f5f9;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background .14s ease}
.ks-variant-trigger-btn:hover,.custom-ks-variant-trigger-btn:hover{background:rgba(56,189,248,.16)}
.ks-variant-label,.custom-ks-variant-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:106px}
.ks-variant-counter,.custom-ks-variant-counter{flex:0 0 auto;font-size:10.5px;color:#7dd3fc;font-variant-numeric:tabular-nums}
.ks-variant-capsule--mobile,.custom-ks-variant-capsule--mobile{background:rgba(9,14,26,.68);box-shadow:none}
.ks-variant-capsule--mobile .ks-variant-nav-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-nav-btn{min-width:21px;height:22px;padding:0 5px;font-size:12px}
.ks-variant-capsule--mobile .ks-variant-trigger-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-trigger-btn{height:22px;padding:0 6px;max-width:74px;font-size:10.5px}
.ks-variant-mask-btn,.custom-ks-variant-mask-btn,.ks-lightbox-mask-btn,.custom-ks-lightbox-mask-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;height:26px;padding:2px 9px;border:1px solid rgba(148,163,184,.4);border-radius:999px;background:rgba(9,14,26,.72);color:#e2e8f0;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;white-space:nowrap;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:border-color .16s ease,background .16s ease,color .16s ease}
.ks-variant-mask-btn[aria-pressed="true"],.ks-variant-mask-btn.is-active,.custom-ks-variant-mask-btn[aria-pressed="true"],.custom-ks-variant-mask-btn.is-active,.ks-lightbox-mask-btn[aria-pressed="true"],.ks-lightbox-mask-btn.is-active,.custom-ks-lightbox-mask-btn[aria-pressed="true"],.custom-ks-lightbox-mask-btn.is-active{border-color:rgba(56,189,248,.82);background:rgba(12,74,110,.78);color:#e0f2fe;font-weight:600;box-shadow:0 0 0 1px rgba(56,189,248,.28) inset}
.ks-variant-popover,.custom-ks-variant-popover{position:absolute;right:10px;bottom:88px;z-index:12;width:min(300px,calc(100% - 20px));max-height:min(320px,calc(100% - 100px));display:flex;flex-direction:column;border:1px solid rgba(56,189,248,.42);border-radius:12px;background:rgba(9,14,26,.95);color:#f1f5f9;box-shadow:0 16px 38px rgba(2,6,23,.76);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden}
.ks-variant-popover-head,.custom-ks-variant-popover-head{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-bottom:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.86);flex:0 0 auto;min-width:0}
.ks-variant-popover-title-wrap,.custom-ks-variant-popover-title-wrap{display:inline-flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0;overflow:hidden}
.ks-variant-popover-tools,.custom-ks-variant-popover-tools{display:inline-flex;align-items:center;gap:4px;flex:0 0 auto;white-space:nowrap}
.ks-variant-popover-title,.custom-ks-variant-popover-title{font-size:11.5px;color:#f8fafc;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ks-variant-mode-tag,.custom-ks-variant-mode-tag{flex:0 0 auto;font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid rgba(56,189,248,.34);background:rgba(14,165,233,.16);color:#bae6fd;white-space:nowrap}
.ks-variant-auto-btn,.custom-ks-variant-auto-btn,.ks-variant-close-btn,.custom-ks-variant-close-btn{display:inline-flex;align-items:center;justify-content:center;padding:2px 7px;border:1px solid rgba(148,163,184,.32);border-radius:7px;background:rgba(30,41,59,.84);color:#e2e8f0;font:inherit;font-size:10.5px;line-height:1.25;cursor:pointer;white-space:nowrap}
.ks-variant-auto-btn[aria-pressed="true"],.ks-variant-auto-btn.is-active,.custom-ks-variant-auto-btn[aria-pressed="true"],.custom-ks-variant-auto-btn.is-active{border-color:rgba(56,189,248,.76);background:rgba(14,165,233,.22);color:#e0f2fe;font-weight:600}
.ks-variant-popover-body,.custom-ks-variant-popover-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:8px 9px 14px 9px;display:flex;flex-direction:column;gap:8px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.28) transparent;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 12px),transparent 100%);mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 12px),transparent 100%)}
.ks-variant-group,.custom-ks-variant-group{display:flex;flex-direction:column;gap:5px;min-width:0}
.ks-variant-group-head,.custom-ks-variant-group-head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10.5px;font-weight:700;color:#7dd3fc;letter-spacing:.02em;padding-bottom:2px;border-bottom:1px dashed rgba(148,163,184,.18)}
.ks-variant-group[data-ks-variant-group="intimate"] .ks-variant-group-head,.custom-ks-variant-group[data-ks-variant-group="intimate"] .custom-ks-variant-group-head{color:#fda4af;border-bottom-color:rgba(244,114,182,.26)}
.ks-variant-grid,.custom-ks-variant-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
.ks-variant-option,.custom-ks-variant-option{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;min-width:0;padding:5px 7px;border:1px solid rgba(148,163,184,.24);border-radius:8px;background:rgba(15,23,42,.76);color:#e2e8f0;font:inherit;font-size:11px;line-height:1.25;text-align:left;cursor:pointer;transition:border-color .14s ease,background .14s ease}
.ks-variant-option:hover,.custom-ks-variant-option:hover{border-color:rgba(125,211,252,.65);background:rgba(30,41,59,.88)}
.ks-variant-option.is-active,.ks-variant-option[aria-pressed="true"],.ks-variant-option[aria-selected="true"],.custom-ks-variant-option.is-active,.custom-ks-variant-option[aria-pressed="true"],.custom-ks-variant-option[aria-selected="true"]{border-color:#38bdf8;background:rgba(14,165,233,.24);color:#f0f9ff;font-weight:600;box-shadow:0 0 0 1px rgba(56,189,248,.24) inset}
.ks-variant-option[data-ks-safe="false"],.custom-ks-variant-option[data-ks-safe="false"]{border-color:rgba(244,114,182,.36)}
.ks-variant-option-label,.custom-ks-variant-option-label{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ks-variant-option-tag,.custom-ks-variant-option-tag{flex:0 0 auto;font-size:9.5px;line-height:1.2;padding:1px 4px;border-radius:4px;background:rgba(30,41,59,.86);color:#94a3b8}
.ks-variant-option-tag.is-masked,.custom-ks-variant-option-tag.is-masked{background:rgba(12,74,110,.72);color:#bae6fd}
.ks-variant-option-tag.is-intimate,.custom-ks-variant-option-tag.is-intimate{background:rgba(131,24,67,.66);color:#fbcfe8}
[data-ks-status="1"][data-ks-safe-mode="true"] [data-ks-safe="false"],.ks-status-root[data-ks-safe-mode="true"] [data-ks-safe="false"],.custom-ks-status-root[data-ks-safe-mode="true"] [data-ks-safe="false"],.ks-lightbox-overlay[data-ks-safe-mode="true"] [data-ks-safe="false"],.custom-ks-lightbox-overlay[data-ks-safe-mode="true"] [data-ks-safe="false"]{display:none!important}
.ks-lightbox-overlay [hidden],.custom-ks-lightbox-overlay [hidden],.ks-lightbox-mask-btn[hidden],.custom-ks-lightbox-mask-btn[hidden]{display:none!important}
.ks-lightbox-nav-pair,.custom-ks-lightbox-nav-pair{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:0 0 auto}
.ks-lightbox-nav-pair[hidden],.custom-ks-lightbox-nav-pair[hidden]{display:none!important}
.ks-cloud-sync-result,.custom-ks-cloud-sync-result{margin-top:6px;padding:6px 9px;border-radius:8px;border:1px solid rgba(94,234,212,.34);background:rgba(13,148,136,.14);color:#67e8f9;font-size:12px;line-height:1.45;font-weight:500;overflow-wrap:anywhere}
.ks-cloud-sync-result.is-warn,.custom-ks-cloud-sync-result.is-warn{border-color:rgba(251,191,36,.46);background:rgba(245,158,11,.15);color:#fde68a}
.ks-cloud-sync-result:empty,.custom-ks-cloud-sync-result:empty{display:none}
.ks-cloud-wb-list{display:flex;flex-direction:column;gap:6px;margin-top:6px}
.ks-cloud-wb-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:9px;background:rgba(15,23,42,.64);border:1px solid rgba(148,163,184,.18);font-size:12px}
.ks-cloud-wb-row.is-mounted{border-color:rgba(56,189,248,.32);background:rgba(12,35,58,.52)}
.ks-cloud-wb-meta{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 180px}
.ks-cloud-wb-title{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-weight:600;color:#f1f5f9}
.ks-cloud-wb-sub{font-size:11px;color:#94a3b8}
.ks-cloud-wb-sub.is-mounted{color:#a5f3fc}
.ks-cloud-wb-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto}
.ks-cloud-wb-custom-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(16,185,129,.18);border:1px solid rgba(52,211,153,.42);color:#6ee7b7}
[data-ks-status="1"][data-tab="inventory"] .ks-variant-stage-dock,[data-ks-status="1"][data-tab="plot"] .ks-variant-stage-dock,[data-ks-status="1"][data-ks-has-portrait="false"] .ks-variant-stage-dock,.ks-status-root[data-tab="inventory"] .ks-variant-stage-dock,.ks-status-root[data-tab="plot"] .ks-variant-stage-dock,.ks-status-root[data-ks-has-portrait="false"] .ks-variant-stage-dock,.custom-ks-status-root[data-tab="inventory"] .custom-ks-variant-stage-dock,.custom-ks-status-root[data-tab="plot"] .custom-ks-variant-stage-dock,.custom-ks-status-root[data-ks-has-portrait="false"] .custom-ks-variant-stage-dock{display:none!important}
.ks-lightbox-filmstrip,.custom-ks-lightbox-filmstrip{flex:0 0 auto;display:flex;flex-direction:column;gap:6px;padding:8px 14px 10px;background:rgba(7,11,22,.92);border-top:1px solid rgba(148,163,184,.2);max-width:100%;box-sizing:border-box}
.ks-lightbox-filmstrip-track,.custom-ks-lightbox-filmstrip-track{display:flex;flex-wrap:nowrap;align-items:stretch;gap:8px;overflow-x:auto;overflow-y:hidden;padding-bottom:3px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.34) transparent;-webkit-overflow-scrolling:touch;scroll-behavior:smooth}
.ks-lightbox-filmstrip-track::-webkit-scrollbar,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar{height:5px}
.ks-lightbox-filmstrip-track::-webkit-scrollbar-thumb,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar-thumb{background:rgba(148,163,184,.34);border-radius:999px}
.ks-lightbox-filmstrip-track::-webkit-scrollbar-track,.custom-ks-lightbox-filmstrip-track::-webkit-scrollbar-track{background:transparent}
.ks-lightbox-thumb,.custom-ks-lightbox-thumb{position:relative;flex:0 0 auto;width:76px;display:flex;flex-direction:column;gap:3px;padding:3px;border-radius:9px;border:1px solid rgba(148,163,184,.24);background:rgba(15,23,42,.82);color:#cbd5e1;font:inherit;cursor:pointer;text-align:center;transition:border-color .16s ease,transform .16s ease,background .16s ease}
.ks-lightbox-thumb:hover,.custom-ks-lightbox-thumb:hover{border-color:rgba(125,211,252,.78);background:rgba(30,41,59,.92);transform:translateY(-1px)}
.ks-lightbox-thumb.is-active,.ks-lightbox-thumb[aria-current="true"],.ks-lightbox-thumb[aria-pressed="true"],.custom-ks-lightbox-thumb.is-active,.custom-ks-lightbox-thumb[aria-current="true"],.custom-ks-lightbox-thumb[aria-pressed="true"]{border-color:#38bdf8;background:rgba(14,165,233,.24);color:#f8fafc;box-shadow:0 0 0 1px rgba(56,189,248,.42) inset,0 4px 14px rgba(14,165,233,.26)}
.ks-lightbox-thumb-media,.custom-ks-lightbox-thumb-media{position:relative;width:100%;height:64px;border-radius:6px;overflow:hidden;background:rgba(9,14,26,.9)}
.ks-lightbox-thumb-img,.custom-ks-lightbox-thumb-img{width:100%;height:100%;object-fit:cover;object-position:50% 14%;display:block}
.ks-lightbox-thumb-badges,.custom-ks-lightbox-thumb-badges{position:absolute;top:3px;right:3px;left:3px;display:flex;align-items:center;justify-content:flex-end;gap:2px;pointer-events:none;z-index:2}
.ks-lightbox-thumb-badge,.custom-ks-lightbox-thumb-badge{position:absolute;top:3px;right:3px;padding:0 4px;border-radius:4px;font-size:9px;line-height:1.35;background:rgba(9,14,26,.82);border:1px solid rgba(148,163,184,.34);color:#e2e8f0;pointer-events:none}
.ks-lightbox-thumb-badges .ks-lightbox-thumb-badge,.custom-ks-lightbox-thumb-badges .custom-ks-lightbox-thumb-badge{position:static}
.ks-lightbox-thumb-badge.is-intimate+.ks-lightbox-thumb-badge.is-masked,.custom-ks-lightbox-thumb-badge.is-intimate+.custom-ks-lightbox-thumb-badge.is-masked{left:3px;right:auto}
.ks-lightbox-thumb-badge.is-intimate,.custom-ks-lightbox-thumb-badge.is-intimate{border-color:rgba(244,114,182,.65);background:rgba(131,24,67,.82);color:#fbcfe8}
.ks-lightbox-thumb-badge.is-masked,.custom-ks-lightbox-thumb-badge.is-masked{border-color:rgba(56,189,248,.65);background:rgba(12,74,110,.82);color:#bae6fd}
.ks-lightbox-thumb-label,.custom-ks-lightbox-thumb-label{font-size:10px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-collapsed="true"]):not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-stage-body,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-collapsed="true"]):not([data-tab="inventory"]):not([data-tab="plot"]) [data-ks-stage-body="1"],.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-collapsed="true"]):not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-stage-body,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-collapsed="true"]):not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-stage-body{min-height:min(440px, calc(100dvh - 390px));max-height:min(480px, calc(100dvh - 390px))}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitStage"]::before,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitStage"]::before,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitStage"]::before{display:none!important;content:none!important}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"],[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit],[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"],[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit],.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"],.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit],.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"],.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit],.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"],.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-fit],.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"],.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-fit]{object-fit:cover;object-position:76% 16%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-portrait-scrim,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-portrait-scrim{background:linear-gradient(90deg,rgba(7,11,22,.86) 0%,rgba(7,11,22,.76) 38%,rgba(7,11,22,.42) 51%,rgba(7,11,22,.08) 63%,rgba(7,11,22,0) 74%);box-shadow:inset 0 0 44px 4px rgba(5,8,16,.20)}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-scroll,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-scroll,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-scroll,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-scroll{width:53%;max-width:53%;flex:1 1 auto;min-height:0;max-height:min(480px, calc(100dvh - 390px));padding:10px 10px 18px 10px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.16) transparent;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 14px),transparent 100%);mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 14px),transparent 100%)}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-quick-actions,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-quick-actions{gap:4px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-quick-actions .ks-status-quick-button,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-quick-actions .custom-ks-status-quick-button{padding:3px 6.5px;font-size:11.5px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-variant-stage-dock,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-variant-stage-dock,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-variant-stage-dock,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-variant-stage-dock{max-width:calc(47% - 16px);right:10px;bottom:54px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-variant-popover,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-variant-popover,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-variant-popover,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-variant-popover{right:10px;bottom:88px;width:min(288px,calc(47% - 16px))}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-footer,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-footer,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-footer,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"]:not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-footer{flex:0 0 auto}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-scroll::-webkit-scrollbar,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-scroll::-webkit-scrollbar{width:4px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-scroll::-webkit-scrollbar-thumb,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-scroll::-webkit-scrollbar-thumb{background:rgba(148,163,184,.16);border-radius:999px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-scroll::-webkit-scrollbar-thumb:hover,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-scroll::-webkit-scrollbar-thumb:hover{background:rgba(148,163,184,.42)}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-scroll::-webkit-scrollbar-track,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-scroll::-webkit-scrollbar-track{background:transparent}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-current,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-current,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-current,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-current{flex-direction:column;align-items:stretch;gap:6px;margin-bottom:8px;padding:8px 8px;background:rgba(9,14,26,.72);border-color:rgba(148,163,184,.24)}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-identity-col,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-identity-col{flex:0 0 auto;width:100%}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-affection,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-affection,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-affection,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-affection{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;width:100%;flex:0 0 auto;padding:4px 4px;background:rgba(15,23,42,.68)}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter-row,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter-row{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-items:center;gap:3px 2px;padding:5px 5px;min-width:0;border-radius:7px;background:rgba(11,17,32,.56);border:1px solid rgba(148,163,184,.14);white-space:nowrap}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter-label,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter-label{grid-column:1;grid-row:1;font-size:10px;line-height:1.2;color:#94a3b8;min-width:0;overflow:hidden;text-overflow:ellipsis}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter .ks-micro-edit-btn,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter .custom-ks-micro-edit-btn,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter [data-ks-micro-edit],[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter [data-ks-micro-edit],[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter-row .ks-micro-edit-btn,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter-row .custom-ks-micro-edit-btn{grid-column:2;grid-row:1;padding:0 4px;font-size:10px;line-height:1.25}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-meter-val,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-meter-val{grid-column:1/-1;grid-row:2;font-size:10.5px;line-height:1.25;flex-wrap:wrap;row-gap:1px;column-gap:3px;min-width:0;overflow-wrap:anywhere}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-affection-stage,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-affection-stage{font-size:9.5px;line-height:1.2;color:#cbd5e1}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-player-hero,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-player-hero,.ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-player-hero,.custom-ks-status-root[data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-player-hero{flex-wrap:wrap;gap:8px}
[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-section,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-section{background:rgba(9,14,26,.72);border-color:rgba(148,163,184,.22)}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portrait"]:not([data-ks-portrait-fit="feathered-contain"]),[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portraitPrev"]:not([data-ks-portrait-fit="feathered-contain"]),.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portrait"]:not([data-ks-portrait-fit="feathered-contain"]),.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portraitPrev"]:not([data-ks-portrait-fit="feathered-contain"]),.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portrait"]:not([data-ks-portrait-fit="feathered-contain"]),.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] [data-field="portraitPrev"]:not([data-ks-portrait-fit="feathered-contain"]){object-fit:cover;object-position:50% 8%;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-ks-mobile-hero="1"],.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-role-mobile-hero,.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-role-mobile-hero{display:flex;align-items:flex-end;justify-content:flex-end;position:relative;height:204px;min-height:196px;padding:8px;background:transparent;pointer-events:auto;cursor:zoom-in}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-tab="roles"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-tab="roles"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-portrait-scrim,.ks-status-root[data-ks-stage-mode="mobile-hero"][data-tab="roles"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-status-portrait-scrim,.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-tab="roles"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-status-portrait-scrim{background:linear-gradient(180deg,rgba(8,12,24,.18) 0%,rgba(8,12,24,.03) 24%,rgba(8,12,24,.12) 44%,rgba(8,12,24,.78) 62%,rgba(8,12,24,.94) 100%);box-shadow:inset 0 0 36px 2px rgba(5,8,16,.20)}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-field="roleContent"],.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-field="roleContent"],.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-field="roleContent"]{position:relative;margin:0;padding:10px 8px 8px;border-radius:12px;border:1px solid rgba(148,163,184,.16);background:linear-gradient(180deg,rgba(9,14,26,.82) 0%,rgba(11,17,32,.92) 32px,rgba(11,17,32,.95) 100%)}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .ks-variant-stage-dock,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .custom-ks-variant-stage-dock,.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .ks-variant-stage-dock,.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .custom-ks-variant-stage-dock{display:none!important}
[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .ks-variant-popover,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .custom-ks-variant-popover,.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .ks-variant-popover,.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ui-visible="true"] .custom-ks-variant-popover{left:8px;right:8px;top:8px;bottom:auto;width:auto;max-height:calc(100% - 58px)}
[data-ks-status="1"][data-ui-visible="false"],.ks-status-root[data-ui-visible="false"],.custom-ks-status-root[data-ui-visible="false"],[data-ks-status="1"][data-ui-visible="false"] [data-ks-stage-body="1"],[data-ks-status="1"][data-ui-visible="false"] .ks-status-stage-body,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-stage-body{min-height:480px;background:radial-gradient(circle at 50% 35%,rgba(30,41,59,.92) 0%,rgba(11,17,32,.98) 65%,#070b14 100%)}
[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitStage"]{pointer-events:auto;cursor:zoom-in}
[data-ks-status="1"][data-ui-visible="false"] [data-field="portrait"],[data-ks-status="1"][data-ui-visible="false"] [data-field="portrait"][data-ks-portrait-crop],[data-ks-status="1"][data-ui-visible="false"] [data-field="portrait"][data-ks-portrait-fit],[data-ks-status="1"][data-ui-visible="false"] [data-field="portrait"][data-ks-portrait-kind],.ks-status-root[data-ui-visible="false"] [data-field="portrait"],.custom-ks-status-root[data-ui-visible="false"] [data-field="portrait"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;margin:0;inset:0;padding:12px 0;opacity:1;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitPrev"],[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitPrev"][data-ks-portrait-crop],[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitPrev"][data-ks-portrait-fit],[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitPrev"][data-ks-portrait-kind],.ks-status-root[data-ui-visible="false"] [data-field="portraitPrev"],.custom-ks-status-root[data-ui-visible="false"] [data-field="portraitPrev"]{object-fit:contain;object-position:center center;width:100%;height:100%;max-width:100%;max-height:100%;margin:0;inset:0;padding:12px 0;-webkit-mask-image:none;mask-image:none}
[data-ks-status="1"][data-ui-visible="false"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="false"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="cinema-wide"][data-ui-visible="false"] .custom-ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="false"] .ks-status-portrait-scrim,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ui-visible="false"] .custom-ks-status-portrait-scrim{opacity:0}
[data-ks-status="1"][data-ui-visible="false"] .ks-role-mobile-hero,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-role-mobile-hero,[data-ks-status="1"][data-ui-visible="false"] [data-ks-mobile-hero="1"]{display:none!important}
[data-ks-status="1"][data-ui-visible="false"] .ks-status-portrait-zoom-hint,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-portrait-zoom-hint,[data-ks-status="1"][data-ui-visible="false"] [data-field="portraitZoomHint"]{display:none!important;opacity:0!important;pointer-events:none!important}
[data-ks-status="1"][data-ui-visible="false"] .ks-status-topbar,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-topbar,[data-ks-status="1"][data-ui-visible="false"] .ks-status-scroll,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-scroll,[data-ks-status="1"][data-ui-visible="false"] .ks-status-footer,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-footer{display:none!important}
[data-ks-status="1"][data-ui-visible="false"] .ks-status-art-controls,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-art-controls{display:flex;position:relative;z-index:5}
[data-ks-status="1"][data-ui-visible="false"] .ks-status-ui-restore,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-ui-restore,[data-ks-status="1"][data-ui-visible="false"] .ks-status-art-zoom,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-art-zoom{display:inline-flex}
[data-ks-status="1"][data-ui-visible="false"] .ks-variant-stage-dock,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-variant-stage-dock,.ks-status-root[data-ui-visible="false"] .ks-variant-stage-dock,.custom-ks-status-root[data-ui-visible="false"] .custom-ks-variant-stage-dock{bottom:10px;right:10px;max-width:calc(100% - 20px);opacity:.86}
[data-ks-status="1"][data-ui-visible="false"] .ks-variant-popover,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-variant-popover,.ks-status-root[data-ui-visible="false"] .ks-variant-popover,.custom-ks-status-root[data-ui-visible="false"] .custom-ks-variant-popover{right:10px;bottom:48px;width:min(300px,calc(100% - 20px));max-height:calc(100% - 64px)}
@media (max-width:720px){.ks-role-hero-pill,.custom-ks-role-hero-pill,.ks-variant-capsule,.custom-ks-variant-capsule,.ks-variant-mask-btn,.custom-ks-variant-mask-btn,.ks-variant-popover,.custom-ks-variant-popover{backdrop-filter:none;-webkit-backdrop-filter:none}.ks-role-hero-pill,.custom-ks-role-hero-pill{background:rgba(9,14,26,.76)}.ks-variant-popover,.custom-ks-variant-popover{background:rgba(9,14,26,.97)}[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-topbar,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-topbar,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-topbar,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-topbar,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-footer,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-footer,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-footer,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-footer,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-section{backdrop-filter:none;-webkit-backdrop-filter:none}[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-section,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-section,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-current,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-current,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-current,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-current,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-detail,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-detail,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-detail,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-detail,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-quote,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-quote,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-quote,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-quote,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-affection,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-affection,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-affection,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-affection,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-status-attitude,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-status-attitude,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-status-attitude,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-status-attitude,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-inv-item,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-inv-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-inv-item,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-inv-item,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-asset-card,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-asset-card,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-asset-card,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-asset-card,[data-ks-status="1"][data-ks-has-portrait="true"] .ks-portfolio-summary,[data-ks-status="1"][data-ks-has-portrait="true"] .custom-ks-portfolio-summary,[data-ks-status="1"][data-ks-has-custom-bg="true"] .ks-portfolio-summary,[data-ks-status="1"][data-ks-has-custom-bg="true"] .custom-ks-portfolio-summary{background:rgba(11,17,32,.82)}}
@media (max-width:640px){.ks-lightbox-filmstrip,.custom-ks-lightbox-filmstrip{padding:6px 8px 8px}.ks-lightbox-thumb,.custom-ks-lightbox-thumb{width:64px}.ks-lightbox-thumb-media,.custom-ks-lightbox-thumb-media{height:54px}.ks-overlay{padding:8px}.ks-modal{max-height:92vh;max-height:92dvh}.ks-modal-body{padding:10px 12px}.ks-btn-danger-split{margin-left:0}[data-ks-status="1"][data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]),[data-ks-status="1"][data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]),.ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]),.ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]),.custom-ks-status-root[data-ui-visible="true"] [data-field="portrait"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]),.custom-ks-status-root[data-ui-visible="true"] [data-field="portraitPrev"][data-ks-portrait-kind="standing"]:not([data-ks-portrait-fit="feathered-contain"]){object-fit:cover;object-position:50% 8%;width:100%;height:100%;padding:0;margin:0;inset:0;-webkit-mask-image:none;mask-image:none}[data-ks-status="1"][data-ui-visible="false"],.ks-status-root[data-ui-visible="false"],.custom-ks-status-root[data-ui-visible="false"],[data-ks-status="1"][data-ui-visible="false"] [data-ks-stage-body="1"],[data-ks-status="1"][data-ui-visible="false"] .ks-status-stage-body,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-stage-body{min-height:380px}}
@media (max-width:600px){[data-ks-status="1"] .ks-status-pin,[data-ks-status="1"] .custom-ks-status-pin{display:none}}
@media (max-width:480px){.ks-role-mobile-hero-actions,.custom-ks-role-mobile-hero-actions{flex-wrap:nowrap;gap:3px;max-width:calc(100% - 10px)}.ks-role-hero-pill,.custom-ks-role-hero-pill{flex:0 0 auto;padding:2px 5px;font-size:10px;height:21px;white-space:nowrap}.ks-variant-capsule--mobile,.custom-ks-variant-capsule--mobile{flex:0 0 auto}.ks-variant-capsule--mobile .ks-variant-nav-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-nav-btn{min-width:18px;height:21px;padding:0 3.5px;font-size:11px}.ks-variant-capsule--mobile .ks-variant-trigger-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-trigger-btn,.ks-variant-capsule--mobile .ks-variant-label-btn,.custom-ks-variant-capsule--mobile .custom-ks-variant-label-btn{height:21px;padding:0 3px;font-size:10px;max-width:56px}.ks-variant-capsule--mobile .ks-variant-counter,.custom-ks-variant-capsule--mobile .custom-ks-variant-counter{font-size:10px}.ks-variant-mask-btn,.custom-ks-variant-mask-btn{flex:0 0 auto;padding:2px 5px;font-size:10px;height:21px;white-space:nowrap}.ks-variant-grid,.custom-ks-variant-grid{grid-template-columns:minmax(0,1fr)}[data-ks-status="1"]:not([data-collapsed="true"]):not([data-ui-visible="false"]),.ks-status-root:not([data-collapsed="true"]):not([data-ui-visible="false"]),.custom-ks-status-root:not([data-collapsed="true"]):not([data-ui-visible="false"]){max-height:calc(100vh - 210px);max-height:calc(100dvh - 210px);display:flex;flex-direction:column;overflow:hidden}[data-ks-status="1"]:not([data-collapsed="true"]):not([data-ui-visible="false"]) .ks-status-topbar,[data-ks-status="1"]:not([data-collapsed="true"]):not([data-ui-visible="false"]) .custom-ks-status-topbar{flex:0 0 auto}[data-ks-status="1"] [data-ks-stage-body="1"],[data-ks-status="1"] .ks-status-stage-body,[data-ks-status="1"] .custom-ks-status-stage-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}[data-ks-status="1"] .ks-status-footer,[data-ks-status="1"] .custom-ks-status-footer{flex:0 0 auto}[data-ks-status="1"][data-ui-visible="false"],.ks-status-root[data-ui-visible="false"],.custom-ks-status-root[data-ui-visible="false"],[data-ks-status="1"][data-ui-visible="false"] [data-ks-stage-body="1"],[data-ks-status="1"][data-ui-visible="false"] .ks-status-stage-body,[data-ks-status="1"][data-ui-visible="false"] .custom-ks-status-stage-body{min-height:380px}[data-ks-status="1"] .ks-status-topbar,[data-ks-status="1"] .custom-ks-status-topbar{padding:6px 8px;gap:4px}[data-ks-status="1"] .ks-status-location-wrap,[data-ks-status="1"] .custom-ks-status-location-wrap{flex-wrap:nowrap;width:100%;gap:5px;overflow:hidden}[data-ks-status="1"] .ks-status-world-tag,[data-ks-status="1"] .custom-ks-status-world-tag{flex:0 0 auto;white-space:nowrap}[data-ks-status="1"] .ks-status-location-pair,[data-ks-status="1"] .custom-ks-status-location-pair{flex:1 1 auto;min-width:0;overflow:hidden}[data-ks-status="1"] .ks-status-location,[data-ks-status="1"] .custom-ks-status-location{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;word-break:normal;overflow-wrap:normal}[data-ks-status="1"] .ks-status-world-meta,[data-ks-status="1"] .custom-ks-status-world-meta{width:100%;gap:4px 6px}[data-ks-status="1"] .ks-status-time-wrap,[data-ks-status="1"] .custom-ks-status-time-wrap{flex:1 1 0%;min-width:0;overflow:hidden}[data-ks-status="1"] .ks-status-time,[data-ks-status="1"] .custom-ks-status-time{min-width:0;flex:0 1 auto;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px}[data-ks-status="1"] .ks-status-mode,[data-ks-status="1"] .custom-ks-status-mode{flex:0 0 auto;white-space:nowrap}[data-ks-status="1"] .ks-status-quick-actions,[data-ks-status="1"] .custom-ks-status-quick-actions{flex:0 0 100%;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;width:100%;gap:4px;padding:0 16px 1px 0;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 14px),transparent 100%);mask-image:linear-gradient(to right,#000 calc(100% - 14px),transparent 100%)}[data-ks-status="1"] .ks-status-quick-actions .ks-status-quick-button,[data-ks-status="1"] .custom-ks-status-quick-actions .custom-ks-status-quick-button{flex:0 0 auto;white-space:nowrap;padding:3px 6px;font-size:11px}[data-ks-status="1"] .ks-status-scroll,[data-ks-status="1"] .custom-ks-status-scroll{flex:1 1 auto;min-height:0;max-height:none;overflow-y:auto;padding:7px 9px}[data-ks-status="1"] .ks-status-role,[data-ks-status="1"] .custom-ks-status-role,[data-ks-status="1"] [data-field="characterRoles"]{font-size:10.5px;padding:1px 6px}}
@media (max-width:400px){[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-ks-mobile-hero="1"]{height:192px;min-height:186px}.ks-asset-card,.custom-ks-asset-card{padding:8px 9px;gap:6px}.ks-asset-toggle-btn,.custom-ks-asset-toggle-btn,.ks-inv-gift-btn,.custom-ks-inv-gift-btn{padding:3px 8px;font-size:11px}}
@media (max-width:420px){[data-ks-status="1"] .ks-status-current,[data-ks-status="1"] .custom-ks-status-current,.ks-status-current,.custom-ks-status-current{padding:7px 8px;gap:7px}[data-ks-status="1"] .ks-status-affection,[data-ks-status="1"] .custom-ks-status-affection,.ks-status-affection,.custom-ks-status-affection{padding:5px 7px;gap:3px}[data-ks-status="1"] .ks-status-meter,[data-ks-status="1"] .custom-ks-status-meter,[data-ks-status="1"] .ks-status-meter-row,[data-ks-status="1"] .custom-ks-status-meter-row,.ks-status-meter,.custom-ks-status-meter,.ks-status-meter-row,.custom-ks-status-meter-row{grid-template-columns:38px minmax(0,1fr) 24px;gap:4px;font-size:11px}[data-ks-status="1"] .ks-status-meter-label,[data-ks-status="1"] .custom-ks-status-meter-label,.ks-status-meter-label,.custom-ks-status-meter-label{font-size:11px}[data-ks-status="1"] .ks-status-meter-val,[data-ks-status="1"] .custom-ks-status-meter-val,.ks-status-meter-val,.custom-ks-status-meter-val{min-width:0;padding-right:2px;font-size:11px;line-height:1.3;gap:2px 4px;white-space:normal;overflow-wrap:anywhere}[data-ks-status="1"] .ks-status-meter-val strong,[data-ks-status="1"] .custom-ks-status-meter-val strong,.ks-status-meter-val strong,.custom-ks-status-meter-val strong{white-space:normal;min-width:0;overflow-wrap:anywhere;word-break:break-word}[data-ks-status="1"] .ks-status-affection-stage,[data-ks-status="1"] .custom-ks-status-affection-stage,.ks-status-affection-stage,.custom-ks-status-affection-stage{font-size:10px;line-height:1.25}[data-ks-status="1"] .ks-status-meter .ks-micro-edit-btn,[data-ks-status="1"] .custom-ks-status-meter .custom-ks-micro-edit-btn,[data-ks-status="1"] .ks-status-meter-row .ks-micro-edit-btn,[data-ks-status="1"] .custom-ks-status-meter-row .custom-ks-micro-edit-btn,.ks-status-meter .ks-micro-edit-btn,.custom-ks-status-meter .custom-ks-micro-edit-btn,.ks-status-meter-row .ks-micro-edit-btn,.custom-ks-status-meter-row .custom-ks-micro-edit-btn{padding:1px 5px;font-size:10.5px}}
@media (max-width:380px),(max-width:420px) and (max-height:830px){[data-ks-status="1"]:not([data-collapsed="true"]):not([data-ui-visible="false"]),.ks-status-root:not([data-collapsed="true"]):not([data-ui-visible="false"]),.custom-ks-status-root:not([data-collapsed="true"]):not([data-ui-visible="false"]){max-height:calc(100vh - 274px);max-height:calc(100dvh - 274px);margin:4px 0}}
@media (max-width:380px){[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-role-mobile-hero,[data-ks-status="1"][data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] [data-ks-mobile-hero="1"],.ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .ks-role-mobile-hero,.custom-ks-status-root[data-ks-stage-mode="mobile-hero"][data-ks-has-portrait="true"][data-ui-visible="true"] .custom-ks-role-mobile-hero{height:176px;min-height:170px;padding:6px 5px}}
@media (prefers-reduced-motion:reduce){[data-ks-status="1"] [data-field="portrait"],[data-ks-status="1"] [data-field="portraitPrev"],[data-ks-status="1"] [data-field="portraitStage"]::before,[data-ks-status="1"] .ks-status-portrait-scrim,[data-ks-status="1"] .custom-ks-status-portrait-scrim,.ks-portrait-layer-prev,.custom-ks-portrait-layer-prev,.ks-portrait-layer-curr,.custom-ks-portrait-layer-curr,.ks-lightbox-thumb,.custom-ks-lightbox-thumb,.ks-status-safe-btn,.custom-ks-status-safe-btn,.ks-variant-mask-btn,.custom-ks-variant-mask-btn{transition:none!important;animation:none!important}}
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
    // #715 A#7: Dynamic forwarding via HOST.__KS_CONSOLE__ so hot-reloaded instances never stay bound to dead closures!
    const makeForwarder = methodName => {
      const fn = () => {
        HOST.__KS_CONSOLE__?.[methodName]?.();
        return '';
      };
      fn.__ksForwarder = true;
      return fn;
    };
    const defs = [
      ['ks-plot-console', makeForwarder('openPlotConsole'), '打开多世界剧情控制台'],
      ['ks-worldbook-console', makeForwarder('openWorldbookConsole'), '打开多世界世界书控制'],
      ['ks-quick-options', makeForwarder('openQuickOptions'), '打开快捷行动选项抽屉'],
      ['ks-visuals', makeForwarder('openVisualsConsole'), '打开自定义立绘与背景管理'],
      ['ks-cloud-update', makeForwarder('checkCloudUpdates'), '检查并同步云端脚本与注册表更新'],
    ];
    defs.forEach(([cmd, handler, desc]) => {
      const prev = existing[cmd];
      const alreadyForwarding = Boolean(prev && (prev.__ksForwarder === true || prev.callback?.__ksForwarder === true));
      if (!prev || !alreadyForwarding) {
        try { ctx.registerSlashCommand(cmd, handler, [], desc); } catch {}
      }
    });
  }

  function registerTavernButtons() {
    const defs = [
      ['剧情控制台', openPlotConsole],
      ['世界书控制', openWorldbookConsole],
      ['快捷选项', openQuickOptions],
      ['检查云端更新', () => checkCloudUpdates({ forceReload: true })],
    ];
    try {
      const appendBtn = typeof appendInexistentScriptButtons === 'function'
        ? appendInexistentScriptButtons
        : (typeof HOST.appendInexistentScriptButtons === 'function'
          ? HOST.appendInexistentScriptButtons
          : HOST.TavernHelper?.appendInexistentScriptButtons);
      if (typeof appendBtn === 'function') {
        appendBtn(defs.map(([name]) => ({ name, visible: true })));
      }
    } catch {}

    const getBtnEvent = typeof getButtonEvent === 'function'
      ? getButtonEvent
      : (typeof HOST.getButtonEvent === 'function'
        ? HOST.getButtonEvent
        : HOST.TavernHelper?.getButtonEvent);
    if (typeof getBtnEvent === 'function') {
      defs.forEach(([label, handler]) => {
        try { onTavernEvent(getBtnEvent(label), () => handler()); } catch {}
      });
      return;
    }

    const onBtn = typeof eventOnButton === 'function'
      ? eventOnButton
      : (typeof HOST.eventOnButton === 'function'
        ? HOST.eventOnButton
        : HOST.TavernHelper?.eventOnButton);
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

  // AI-02 + Stage v0.3.8 (#A-DIAG): Live async MVU subscription + immutable pre-turn snapshot + idempotent per-floor settlement
  let mvuHooksBound = false;
  let preTurnStatSnapshot = null;
  let preTurnFloorId = -1;
  let pendingMirrorSettlement = null;
  let pendingLatestFloorStat = null;
  const settledMessageIds = new Set();
  const mvuUpdatedFloorKeys = new Set();
  const MVU_IN_FLIGHT_TTL_MS = 30000;
  const mvuInFlightFloorKeys = new Map();

  function isMvuFloorInFlight(floorKey) {
    if (!floorKey || !mvuInFlightFloorKeys.has(floorKey)) return false;
    const startedAt = Number(mvuInFlightFloorKeys.get(floorKey) || 0);
    if (!Number.isFinite(startedAt) || (Date.now() - startedAt) > MVU_IN_FLIGHT_TTL_MS) {
      mvuInFlightFloorKeys.delete(floorKey);
      return false;
    }
    return true;
  }

  function rememberPendingLatestFloorStat(floorId, statData, prevStatData = null) {
    if (!statData || typeof statData !== 'object' || !Number.isInteger(floorId) || floorId < 0) return;
    pendingLatestFloorStat = {
      chatEpoch,
      floorId,
      statData: cloneJson(statData),
      prevStatData: prevStatData && typeof prevStatData === 'object' ? cloneJson(prevStatData) : null,
      at: Date.now(),
    };
  }

  function clearPendingLatestFloorStat(floorId = null) {
    if (!pendingLatestFloorStat) return;
    if (floorId === null || pendingLatestFloorStat.floorId === floorId) {
      pendingLatestFloorStat = null;
    }
  }

  function capturePreTurnSnapshot(statOverride = null) {
    const snap = statOverride || currentState();
    if (snap && typeof snap === 'object') {
      preTurnStatSnapshot = cloneJson(snap);
      preTurnFloorId = getLatestChatFloorIndex();
    }
    return preTurnStatSnapshot;
  }

  function resolveLatestAiFloorIndex() {
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && !chat[i].is_user && !chat[i].is_system) return i;
    }
    return getLatestChatFloorIndex();
  }

  function hasPendingSettlementReceipt(stat) {
    const pending = stat?.剧情状态?.待处理事件;
    if (!pending || typeof pending !== 'object' || Array.isArray(pending)) return false;
    return Object.entries(pending).some(([k, v]) => (
      Boolean(v) && (k.startsWith(PENDING_CLIMAX_PREFIX) || k.startsWith(PENDING_CHAR_EVENT_PREFIX))
    ));
  }

  function isStatDifferent(a, b) {
    if (!a || !b) return Boolean(a) !== Boolean(b);
    try {
      return JSON.stringify(a) !== JSON.stringify(b);
    } catch {
      return a !== b;
    }
  }

  function didReportSettle(report) {
    return Boolean(
      report
      && (
        (report.settledClimaxIds && report.settledClimaxIds.length > 0)
        || (report.settledRoleEvents && report.settledRoleEvents.length > 0)
        || (report.restoredDesireIds && report.restoredDesireIds.length > 0)
      ),
    );
  }

  async function settleTurnPostMvu({
    incomingVars = null,
    secondArg = null,
    source = 'mvu-update-settlement',
    requireNewFloor = false,
    markFloorSettledOnNoop = false,
  } = {}) {
    if (destroyed) return { ok: false, skipped: true, reason: 'destroyed' };
    const aiFloorId = resolveLatestAiFloorIndex();
    if (requireNewFloor && aiFloorId >= 0 && preTurnFloorId >= 0 && aiFloorId <= preTurnFloorId) {
      if (!hasPendingSettlementReceipt(preTurnStatSnapshot)) {
        return { ok: true, skipped: true, reason: 'same-floor' };
      }
    }
    const dedupChatKey = resolveChatId() || '__ephemeral__';
    const dedupKey = aiFloorId >= 0 ? `${dedupChatKey}::${aiFloorId}` : '';
    if (dedupKey && settledMessageIds.has(dedupKey)) {
      // Stage v0.3.8: settledMessageIds ONLY guards idempotent receipt/income accounting — NEVER blocks UI refresh!
      const refreshStat = incomingVars?.stat_data
        || (aiFloorId >= 0 ? readFloorStatData(aiFloorId) : null)
        || (!isAwaitingMvuVariableUpdate(aiFloorId) ? currentState() : null);
      if (refreshStat) {
        if (incomingVars?.stat_data) {
          rememberPendingLatestFloorStat(aiFloorId, incomingVars.stat_data);
          lastCommittedStatData = cloneJson(incomingVars.stat_data);
          preTurnStatSnapshot = cloneJson(incomingVars.stat_data);
        }
        refreshStatusBars(refreshStat);
      }
      return { ok: true, skipped: true, reason: 'already-settled', floorId: aiFloorId, statData: refreshStat || null };
    }
    if (!incomingVars?.stat_data && isAwaitingMvuVariableUpdate(aiFloorId)) {
      refreshStatusBars();
      return { ok: true, skipped: true, reason: 'awaiting-mvu-update', floorId: aiFloorId };
    }

    // Handle BOTH real MagVarUpdate (variables, out_is_updated:boolean) AND legacy (vars, varsBefore:object)
    const legacyPrev = (secondArg && typeof secondArg === 'object' && secondArg.stat_data && typeof secondArg.stat_data === 'object')
      ? secondArg.stat_data
      : null;
    const prevStat = legacyPrev
      || preTurnStatSnapshot
      || findPreviousFloorStatData()
      || lastCommittedStatData;

    const preCommitStat = currentState();
    let report = null;
    let assetIncomeReport = null;
    const committed = await commitMvuChanges(stat => {
      report = reconcileLiveHostStatDataInPlace(stat, {
        settleReceipts: true,
        prevStatData: prevStat,
      });
      assetIncomeReport = settleDueAssetIncomesInPlace(stat);
      return Boolean(report.changed || assetIncomeReport?.changed);
    }, { source });

    const settledSomething = didReportSettle(report) || Boolean(assetIncomeReport?.changed);
    const settledStat = committed?.data?.stat_data || incomingVars?.stat_data || currentState();
    const genuinelyAdvancedNoop = Boolean(
      !settledSomething
      && !report?.changed
      && settledStat
      && prevStat
      && isStatDifferent(preCommitStat || settledStat, prevStat)
      && !hasPendingSettlementReceipt(prevStat)
      && !hasPendingSettlementReceipt(settledStat),
    );
    const shouldFinalizeFloor = Boolean(
      settledSomething
      || report?.changed
      || genuinelyAdvancedNoop
      || (markFloorSettledOnNoop && !hasPendingSettlementReceipt(prevStat)),
    );

    if (dedupKey && shouldFinalizeFloor) {
      settledMessageIds.add(dedupKey);
    }
    if (settledStat && shouldFinalizeFloor) {
      lastCommittedStatData = cloneJson(settledStat);
      preTurnStatSnapshot = cloneJson(settledStat);
      if (aiFloorId >= 0) preTurnFloorId = aiFloorId;
    }
    const bf = await backfillCharacterLoadouts(false);
    const finalStat = bf?.statData || settledStat || null;
    if (finalStat && shouldFinalizeFloor) {
      lastCommittedStatData = cloneJson(finalStat);
      preTurnStatSnapshot = cloneJson(finalStat);
    }
    refreshStatusBars(finalStat);
    await syncWorldbook(false);
    return { ok: true, floorId: aiFloorId, report, settledSomething, finalized: shouldFinalizeFloor, statData: finalStat };
  }

  async function applyPendingMirrorIfNeeded() {
    const pending = pendingMirrorSettlement;
    if (destroyed || !pending || !pending.incomingStat || !pending.report) return false;
    const { incomingStat, report, assetReport } = pending;
    const liveStat = currentState();
    if (!liveStat || typeof liveStat !== 'object') return false;

    const livePendingMap = liveStat.剧情状态?.待处理事件 || {};
    const needsClimaxMirror = (report.settledClimaxIds || []).some(rid => {
      const want = Number(incomingStat?.角色状态?.[rid]?.私密档案?._总高潮次数 || 0);
      const got = Number(liveStat?.角色状态?.[rid]?.私密档案?._总高潮次数 || 0);
      const receiptClearedInLive = !livePendingMap[`${PENDING_CLIMAX_PREFIX}${rid}`];
      const desireCooledInLive = normalizeDesireScore(liveStat?.角色状态?.[rid]?.情欲度) <= 50;
      return want > got && (receiptClearedInLive || desireCooledInLive);
    });
    const needsEventMirror = (report.settledRoleEvents || []).some(doneKey => {
      const receiptClearedInLive = !livePendingMap[`${PENDING_CHAR_EVENT_PREFIX}${doneKey}`];
      return incomingStat?.剧情状态?.已完成角色事件?.[doneKey] === true
        && liveStat?.剧情状态?.已完成角色事件?.[doneKey] !== true
        && receiptClearedInLive;
    });
    const needsDesireMirror = (report.restoredDesireIds || []).some(rid => {
      const want = Number(incomingStat?.角色状态?.[rid]?.情欲度 || 0);
      const got = Number(liveStat?.角色状态?.[rid]?.情欲度 || 0);
      return got < want;
    });
    const liveAssetsMap = liveStat.持有?.资产 || liveStat.持有?.不动产资产 || {};
    const needsAssetMirror = Boolean(
      (assetReport?.settledItems?.length && assetReport.settledItems.some(it => (
        safeText(liveAssetsMap?.[it.assetKey]?.上次结算时间).trim() !== it.nextSettledTime
      )))
      || (assetReport?.anchoredItems?.length && assetReport.anchoredItems.some(it => (
        safeText(liveAssetsMap?.[it.assetKey]?.上次结算时间).trim() !== it.anchorTime
      ))),
    );

    if (!needsClimaxMirror && !needsEventMirror && !needsDesireMirror && !needsAssetMirror) {
      // If persisted store already matches settled state, clear pending mirror
      const alreadySynced = (report.settledClimaxIds || []).every(rid => (
        Number(liveStat?.角色状态?.[rid]?.私密档案?._总高潮次数 || 0) >= Number(incomingStat?.角色状态?.[rid]?.私密档案?._总高潮次数 || 0)
      )) && (report.settledRoleEvents || []).every(doneKey => (
        liveStat?.剧情状态?.已完成角色事件?.[doneKey] === true
      )) && (assetReport?.settledItems || []).every(it => (
        safeText(liveAssetsMap?.[it.assetKey]?.上次结算时间).trim() === it.nextSettledTime
      )) && (assetReport?.anchoredItems || []).every(it => (
        safeText(liveAssetsMap?.[it.assetKey]?.上次结算时间).trim() === it.anchorTime
      ));
      if (alreadySynced) pendingMirrorSettlement = null;
      return false;
    }

    await commitMvuChanges(stat => {
      let patched = false;
      (report.settledClimaxIds || []).forEach(rid => {
        const srcRec = incomingStat?.角色状态?.[rid];
        const dstRec = stat?.角色状态?.[rid];
        if (srcRec && dstRec) {
          dstRec.私密档案 = dstRec.私密档案 && typeof dstRec.私密档案 === 'object' ? dstRec.私密档案 : {};
          const want = Number(srcRec.私密档案?._总高潮次数 || 0);
          if (Number(dstRec.私密档案._总高潮次数 || 0) < want) {
            dstRec.私密档案._总高潮次数 = want;
            patched = true;
          }
          dstRec.情欲度 = srcRec.情欲度;
          dstRec._情欲阶段 = srcRec._情欲阶段;
          if (stat.剧情状态?.待处理事件) delete stat.剧情状态.待处理事件[`${PENDING_CLIMAX_PREFIX}${rid}`];
          patched = true;
        }
      });
      (report.settledRoleEvents || []).forEach(doneKey => {
        stat.剧情状态 = stat.剧情状态 && typeof stat.剧情状态 === 'object' ? stat.剧情状态 : {};
        stat.剧情状态.已完成角色事件 = stat.剧情状态.已完成角色事件 && typeof stat.剧情状态.已完成角色事件 === 'object'
          ? stat.剧情状态.已完成角色事件
          : {};
        if (stat.剧情状态.已完成角色事件[doneKey] !== true) {
          stat.剧情状态.已完成角色事件[doneKey] = true;
          patched = true;
        }
        if (stat.剧情状态.待处理事件) delete stat.剧情状态.待处理事件[`${PENDING_CHAR_EVENT_PREFIX}${doneKey}`];
      });
      (report.restoredDesireIds || []).forEach(rid => {
        const srcRec = incomingStat?.角色状态?.[rid];
        const dstRec = stat?.角色状态?.[rid];
        if (srcRec && dstRec && Number(dstRec.情欲度 || 0) < Number(srcRec.情欲度 || 0)) {
          dstRec.情欲度 = srcRec.情欲度;
          dstRec._情欲阶段 = srcRec._情欲阶段;
          patched = true;
        }
      });
      if (needsAssetMirror) {
        const mirroredAsset = settleDueAssetIncomesInPlace(stat);
        if (mirroredAsset.changed) patched = true;
      }
      return patched;
    }, { source: 'mvu-update-settlement-mirror' });
    pendingMirrorSettlement = null;
    return true;
  }

  function tryBindMvuEventsNow() {
    if (destroyed || mvuHooksBound) return mvuHooksBound;
    const mvu = HOST.Mvu || globalThis.Mvu || null;
    if (!mvu?.events) return false;
    mvuHooksBound = true;
    if (mvu.events.VARIABLE_INITIALIZED) {
      onTavernEvent(mvu.events.VARIABLE_INITIALIZED, async vars => {
        await refreshParsedCharacters(false);
        const bf = await backfillCharacterLoadouts(false);
        const initStat = bf?.statData || vars?.stat_data || null;
        if (initStat) {
          lastCommittedStatData = cloneJson(initStat);
          preTurnStatSnapshot = cloneJson(initStat);
        }
        refreshStatusBars(initStat);
      });
    }
    if (mvu.events.VARIABLE_UPDATE_STARTED) {
      onTavernEvent(mvu.events.VARIABLE_UPDATE_STARTED, () => {
        if (destroyed) return;
        const aiFloorId = resolveLatestAiFloorIndex();
        if (aiFloorId < 0) return;
        const dedupChatKey = resolveChatId() || '__ephemeral__';
        const floorKey = `${dedupChatKey}::${aiFloorId}`;
        mvuInFlightFloorKeys.set(floorKey, Date.now());
        mvuUpdatedFloorKeys.delete(floorKey);
      });
    }
    if (mvu.events.VARIABLE_UPDATE_ENDED) {
      // R2-AI-01 (P0) + Stage v0.3.8 (#A-DIAG) MVU Sync Closure:
      // Real MagVarUpdate emits VARIABLE_UPDATE_ENDED(incomingVars, out_is_updated | prevVars) BEFORE saving chat[N]!
      // 1) Mutate incomingVars.stat_data SYNCHRONOUSLY before any await for idempotent receipt/income settlement.
      // 2) settledMessageIds ONLY prevents duplicate climax/role-event/asset-income accounting — NEVER blocks
      //    status-bar refresh, snapshot updates, or syncWorldbook(false) (covers BOTH normal genuinelyAdvancedNoop
      //    turns AND manual 「重新处理变量」 re-processing on an already-settled floor!).
      // 3) Post-save macrotask + bounded backoff [150ms, 450ms] re-verifies persisted chat[targetFloorId] WITHOUT
      //    ever letting [Prompt Template] pre-cloned stale Floor-(N-1) state or transient null-wipe during
      //    「重新处理变量」 roll back UI or pollute chat[targetFloorId]!
      const POST_MVU_RETRY_DELAYS = [150, 450];
      const schedulePostMvuAuthoritativeSync = ({
        aiFloorId,
        incomingStat,
        prevStatRef = null,
        scheduledEpoch,
        runMirror = false,
      }) => {
        const incomingCopy = incomingStat ? cloneJson(incomingStat) : null;
        const prevStatCopy = prevStatRef ? cloneJson(prevStatRef) : null;
        if (incomingCopy) {
          rememberPendingLatestFloorStat(aiFloorId, incomingCopy, prevStatCopy);
          refreshStatusBars(incomingCopy);
        }
        const runPersistedPass = async (retryIdx) => {
          if (destroyed || scheduledEpoch !== chatEpoch) return;
          if (runMirror) {
            await applyPendingMirrorIfNeeded();
            if (destroyed || scheduledEpoch !== chatEpoch) return;
          }
          const liveAiFloorId = resolveLatestAiFloorIndex();
          const targetFloorId = liveAiFloorId >= 0 ? liveAiFloorId : aiFloorId;
          const rawPersisted = targetFloorId >= 0 ? readFloorStatData(targetFloorId) : null;
          // Guard Model A pre-push timing AND #A-DIAG Accomplice #1 ([Prompt Template] pre-clone):
          // if rawPersisted still equals prevStatCopy while incomingCopy advanced, treat the new floor as
          // NOT yet persisted so we NEVER roll preTurnStatSnapshot or UI backward!
          const persistedIsStalePrev = Boolean(
            rawPersisted
            && prevStatCopy
            && incomingCopy
            && !isStatDifferent(rawPersisted, prevStatCopy)
            && isStatDifferent(incomingCopy, prevStatCopy),
          );
          const persistedStat = persistedIsStalePrev ? null : rawPersisted;
          if (persistedStat || targetFloorId < 0) {
            clearPendingLatestFloorStat(aiFloorId);
            clearPendingLatestFloorStat(targetFloorId);
            let finalStat = persistedStat || currentState() || incomingCopy;
            if (finalStat && hasUnbackfilledRoles(finalStat) && !isAwaitingMvuVariableUpdate(targetFloorId)) {
              const bf = await backfillCharacterLoadouts(false);
              if (destroyed || scheduledEpoch !== chatEpoch) return;
              finalStat = bf?.statData || (targetFloorId >= 0 ? readFloorStatData(targetFloorId) : null) || finalStat;
            }
            if (finalStat) {
              if (!runMirror || !incomingCopy || !isStatDifferent(finalStat, incomingCopy)) {
                lastCommittedStatData = cloneJson(finalStat);
                preTurnStatSnapshot = cloneJson(finalStat);
                if (targetFloorId >= 0) preTurnFloorId = targetFloorId;
              }
              refreshStatusBars(finalStat);
            }
            await syncWorldbook(false);
            return;
          }
          // Host has not finished persisting chat[targetFloorId].variables yet (or 「重新处理变量」 transiently
          // wiped chat[targetFloorId].variables[swipe].stat_data): keep rendering fresh incomingStat and NEVER
          // fall back to stale Floor-(N-1) currentState() or run backfill write onto an unwritten floor!
          if (incomingCopy) {
            rememberPendingLatestFloorStat(targetFloorId, incomingCopy, prevStatCopy);
            refreshStatusBars(incomingCopy);
          }
          await syncWorldbook(false);
          if (retryIdx < POST_MVU_RETRY_DELAYS.length && !destroyed && scheduledEpoch === chatEpoch) {
            scheduleTimeout(() => {
              runPersistedPass(retryIdx + 1).catch(() => {});
            }, POST_MVU_RETRY_DELAYS[retryIdx]);
          }
        };
        scheduleTimeout(() => {
          runPersistedPass(0).catch(() => {});
        }, 0);
      };

      onTavernEvent(mvu.events.VARIABLE_UPDATE_ENDED, (vars, secondArg) => {
        if (destroyed) return;
        const scheduledEpoch = chatEpoch;
        const incomingStat = (vars && typeof vars === 'object' && vars.stat_data && typeof vars.stat_data === 'object')
          ? vars.stat_data
          : null;
        const aiFloorId = resolveLatestAiFloorIndex();
        const dedupChatKey = resolveChatId() || '__ephemeral__';
        const dedupKey = aiFloorId >= 0 ? `${dedupChatKey}::${aiFloorId}` : '';
        if (dedupKey) {
          mvuInFlightFloorKeys.delete(dedupKey);
          mvuUpdatedFloorKeys.add(dedupKey);
        }
        const alreadySettled = Boolean(dedupKey && settledMessageIds.has(dedupKey));

        const legacyPrev = (secondArg && typeof secondArg === 'object' && secondArg.stat_data && typeof secondArg.stat_data === 'object')
          ? secondArg.stat_data
          : null;
        const prevStat = legacyPrev
          || preTurnStatSnapshot
          || findPreviousFloorStatData()
          || lastCommittedStatData;

        let syncSettled = false;
        let syncNoopAdvanced = false;
        let syncReport = null;
        let syncAssetReport = null;
        if (incomingStat && !alreadySettled) {
          syncReport = reconcileLiveHostStatDataInPlace(incomingStat, {
            settleReceipts: true,
            prevStatData: prevStat,
          });
          syncAssetReport = settleDueAssetIncomesInPlace(incomingStat);
          const didSettle = didReportSettle(syncReport) || Boolean(syncAssetReport?.changed);
          const genuinelyAdvancedNoop = Boolean(
            !didSettle
            && !syncReport.changed
            && !syncAssetReport?.changed
            && prevStat
            && isStatDifferent(incomingStat, prevStat)
            && !hasPendingSettlementReceipt(prevStat)
            && !hasPendingSettlementReceipt(incomingStat),
          );
          if (syncReport.changed || syncAssetReport?.changed || didSettle) {
            syncSettled = true;
            if (dedupKey) settledMessageIds.add(dedupKey);
            pendingMirrorSettlement = { incomingStat: cloneJson(incomingStat), report: syncReport, assetReport: syncAssetReport, floorId: aiFloorId };
            lastCommittedStatData = cloneJson(incomingStat);
            preTurnStatSnapshot = cloneJson(incomingStat);
            if (aiFloorId >= 0) preTurnFloorId = aiFloorId;
          } else if (genuinelyAdvancedNoop) {
            syncNoopAdvanced = true;
            if (dedupKey) settledMessageIds.add(dedupKey);
            lastCommittedStatData = cloneJson(incomingStat);
            preTurnStatSnapshot = cloneJson(incomingStat);
            if (aiFloorId >= 0) preTurnFloorId = aiFloorId;
          }
        }

        if (syncSettled) {
          schedulePostMvuAuthoritativeSync({
            aiFloorId,
            incomingStat,
            prevStatRef: prevStat,
            scheduledEpoch,
            runMirror: true,
          });
          return;
        }

        if (syncNoopAdvanced || (alreadySettled && incomingStat)) {
          // Normal story turn (time/node/innerThought updated, no receipts) OR manual 「重新处理变量」 re-run:
          // Refresh UI immediately & re-verify persisted floor in macrotask WITHOUT re-running receipt accounting!
          lastCommittedStatData = cloneJson(incomingStat);
          preTurnStatSnapshot = cloneJson(incomingStat);
          if (aiFloorId >= 0) preTurnFloorId = aiFloorId;
          schedulePostMvuAuthoritativeSync({
            aiFloorId,
            incomingStat,
            prevStatRef: prevStat,
            scheduledEpoch,
            runMirror: false,
          });
          return;
        }

        if (incomingStat) {
          rememberPendingLatestFloorStat(aiFloorId, incomingStat, prevStat);
          refreshStatusBars(incomingStat);
        }

        // Non-settled / missing incomingStat path: run async settlement with markFloorSettledOnNoop = false
        // so stale pre-save reads NEVER poison settledMessageIds or clobber preTurnStatSnapshot!
        Promise.resolve().then(async () => {
          if (destroyed || scheduledEpoch !== chatEpoch) return;
          await settleTurnPostMvu({
            incomingVars: vars && typeof vars === 'object' ? vars : null,
            secondArg,
            source: 'mvu-update-settlement',
            requireNewFloor: false,
            markFloorSettledOnNoop: false,
          });
        }).catch(() => {});
      });
    }
    return true;
  }

  function subscribeMvuEventsWhenReady(maxWaitMs = 30000) {
    if (tryBindMvuEventsNow()) return true;
    let cancelled = false;
    addDisposer(() => { cancelled = true; });

    // Track 1: TavernHelper waitGlobalInitialized('Mvu') when available
    const waitGlobal = typeof waitGlobalInitialized === 'function'
      ? waitGlobalInitialized
      : (typeof HOST.waitGlobalInitialized === 'function'
        ? HOST.waitGlobalInitialized
        : (typeof HOST.TavernHelper?.waitGlobalInitialized === 'function' ? HOST.TavernHelper.waitGlobalInitialized : null));
    if (typeof waitGlobal === 'function') {
      try {
        Promise.resolve(waitGlobal('Mvu')).then(() => {
          if (!cancelled && !destroyed) tryBindMvuEventsNow();
        }).catch(() => {});
      } catch {}
    }

    // Track 2: Bounded tracked timer poll up to maxWaitMs (default 30s), cleaned up in destroy()
    const deadline = Date.now() + Math.max(1000, Number(maxWaitMs) || 30000);
    const poll = () => {
      if (cancelled || destroyed || mvuHooksBound) return;
      if (tryBindMvuEventsNow()) return;
      if (Date.now() < deadline) {
        scheduleTimeout(poll, 250);
      }
    };
    scheduleTimeout(poll, 250);
    return false;
  }

  function installEventHooks() {
    // Phone unread badge listener — EXPLICITLY tracked in disposers (fixes blueprint leak!)
    const onPhoneUnread = ev => {
      const n = Number(ev?.detail?.count);
      if (Number.isFinite(n) && n >= 0) syncPhoneUnreadBadges(n);
    };
    onTarget(HOST, 'ks:phone-unread', onPhoneUnread);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:phone-unread', onPhoneUnread);

    // Stage v0.3.9 Global Safe Mode & Variant cross-script synchronization (Phone <-> Console, tracked in disposers!)
    const onExternalSafeMode = ev => {
      const detail = ev?.detail || {};
      if (safeText(detail.source).startsWith('console') || detail.source === 'lightbox') return;
      const rawVal = detail.enabled !== undefined ? detail.enabled : detail.safeMode;
      if (typeof rawVal === 'boolean' && rawVal !== getSafeMode()) {
        setSafeMode(rawVal, { silent: true, source: 'external' });
      }
    };
    onTarget(HOST, 'ks:safe-mode-changed', onExternalSafeMode);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:safe-mode-changed', onExternalSafeMode);

    const onExternalVariantChanged = ev => {
      const detail = ev?.detail || {};
      const src = safeText(detail.source).trim();
      if (src.startsWith('console') || src === 'lightbox-filmstrip') return;
      const cid = safeText(detail.charId || detail.roleId || '').trim();
      const vid = safeText(detail.variantId || detail.variant?.id || '').trim();
      if (!cid) return;
      const formArg = safeText(detail.formName || detail.form || '').trim();
      if (detail.manual === false || !vid) {
        resetCharacterVariantAuto(cid, formArg, { silent: true, source: 'external' });
      } else {
        selectCharacterVariant(cid, vid, { formName: formArg, manual: true, silent: true, source: 'external' });
      }
    };
    onTarget(HOST, 'ks:variant-changed', onExternalVariantChanged);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:variant-changed', onExternalVariantChanged);

    onTarget(HOST, 'storage', ev => {
      if (ev?.key !== SAFE_MODE_STORAGE_KEY) return;
      const nextVal = parseSafeModeStoredValue(ev.newValue);
      if (nextVal !== getSafeMode()) {
        setSafeMode(nextVal, { silent: true, source: 'storage' });
      }
    });

    // Close open variant popovers on Escape or outside click (tracked in disposers!)
    if (DOC) {
      onTarget(DOC, 'keydown', ev => {
        if (ev?.key !== 'Escape') return;
        queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => closeVariantPopover(root));
      });
      onTarget(DOC, 'click', ev => {
        const tgt = ev?.target;
        queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => {
          const popover = queryOne(root, '[data-field="variantPopover"]');
          if (!popover || popover.hidden) return;
          const insidePopover = tgt && findAncestor(tgt, n => n === popover || readDataAttr(n, 'data-ks-status-action', 'ksStatusAction') === 'toggle-variant-menu');
          if (!insidePopover) closeVariantPopover(root);
        });
      });
    }

    // Stage v0.4.1 Cloud Worldbook Shards Changed listener (tracked in disposers, zero leaks on destroy!)
    let wbShardRefreshTimer = 0;
    const clearWbShardRefreshTimer = () => {
      if (wbShardRefreshTimer) {
        clearTrackedTimeout(wbShardRefreshTimer);
        wbShardRefreshTimer = 0;
      }
    };
    addDisposer(clearWbShardRefreshTimer);
    const onWorldbookShardsChanged = () => {
      if (destroyed) return;
      invalidateWorldbookCache();
      clearWbShardRefreshTimer();
      wbShardRefreshTimer = scheduleTimeout(() => {
        wbShardRefreshTimer = 0;
        if (destroyed) return;
        refreshParsedCharacters(true).then(() => {
          if (destroyed) return;
          refreshStatusBars();
          const curOverlay = DOC && (DOC.getElementById ? DOC.getElementById(OVERLAY_ID) : queryOne(DOC, `#${OVERLAY_ID}`));
          if (curOverlay && (curOverlay.isConnected || curOverlay.parentNode !== null)) {
            const savedTop = captureOverlayScrollTop();
            if (activeOverlayKind === 'worldbook') openWorldbookConsole({ preserveScrollTop: savedTop });
            else if (activeOverlayKind === 'plot') openPlotConsole({ preserveScrollTop: savedTop });
          }
        }).catch(() => {});
      }, 30);
    };
    onTarget(HOST, 'ks:worldbook-shards-changed', onWorldbookShardsChanged);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:worldbook-shards-changed', onWorldbookShardsChanged);

    // Opening Lobby locked -> reload scoped visuals/IDB, immediately un-hide & hydrate Floor-0 status bar + sync worldbook
    const onOpeningLocked = ev => {
      const incomingStat = ev?.detail?.stat_data || null;
      loadCustomVisualConfig();
      refreshStatusBars(incomingStat);
      preloadVisualBlobs().then(n => {
        if (!destroyed && n > 0) refreshStatusBars(incomingStat);
      }).catch(() => {});
      syncWorldbook(true).catch(() => {});
    };
    onTarget(HOST, 'ks:opening-locked', onOpeningLocked);
    if (DOC && DOC !== HOST.document) onTarget(DOC, 'ks:opening-locked', onOpeningLocked);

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

    // Resize listener (close micro-edit popover + V030-UI-03 debounced active role rail visibility)
    let resizeRailTimer = null;
    const clearResizeRailTimer = () => {
      if (resizeRailTimer !== null) {
        try { (HOST.clearTimeout || clearTimeout)(resizeRailTimer); } catch {}
        activeTimers.delete(resizeRailTimer);
        resizeRailTimer = null;
      }
    };
    addDisposer(clearResizeRailTimer);
    onTarget(HOST, 'resize', () => {
      closeMicroEditPopover();
      clearResizeRailTimer();
      resizeRailTimer = scheduleTimeout(() => {
        resizeRailTimer = null;
        if (destroyed || !DOC) return;
        queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => {
          syncStatusRootOnResize(root);
        });
      }, 120);
    });

    // Page teardown listeners (#715 A#1: bind BOTH iframe window AND HOST so card switches tear down cleanly!)
    onTarget(HOST, 'pagehide', destroy);
    onTarget(HOST, 'unload', destroy);
    if (typeof window !== 'undefined' && window && window !== HOST) {
      onTarget(window, 'pagehide', destroy);
      onTarget(window, 'unload', destroy);
    }

    // MVU lifecycle events (async-safe for remote ESM 00_mvu_loader.js!)
    subscribeMvuEventsWhenReady(30000);

    // SillyTavern tavern_events (with liveContext().event_types + canonical string fallbacks!)
    const teRaw = globalThis.tavern_events || HOST.tavern_events || liveContext()?.event_types || HOST.event_types || {};
    const te = {
      CHAT_CHANGED: teRaw.CHAT_CHANGED || 'chat_id_changed',
      GENERATION_AFTER_COMMANDS: teRaw.GENERATION_AFTER_COMMANDS || 'generation_after_commands',
      GENERATION_STARTED: teRaw.GENERATION_STARTED || 'generation_started',
      MESSAGE_SENT: teRaw.MESSAGE_SENT || 'message_sent',
      CHARACTER_MESSAGE_RENDERED: teRaw.CHARACTER_MESSAGE_RENDERED || 'character_message_rendered',
      MESSAGE_RENDERED: teRaw.MESSAGE_RENDERED || 'message_rendered',
      MESSAGE_UPDATED: teRaw.MESSAGE_UPDATED || 'message_updated',
      MESSAGE_SWIPED: teRaw.MESSAGE_SWIPED || 'message_swiped',
      MESSAGE_EDITED: teRaw.MESSAGE_EDITED || 'message_edited',
      MESSAGE_DELETED: teRaw.MESSAGE_DELETED || 'message_deleted',
      GENERATION_ENDED: teRaw.GENERATION_ENDED || 'generation_ended',
    };
    if (te) {
      let renderDebounceTimer = 0;
      const clearRenderDebounceTimer = () => {
        if (renderDebounceTimer) {
          clearTrackedTimeout(renderDebounceTimer);
          renderDebounceTimer = 0;
        }
      };
      addDisposer(clearRenderDebounceTimer);
      const onRender = () => {
        if (destroyed) return;
        clearRenderDebounceTimer();
        renderDebounceTimer = scheduleTimeout(() => {
          renderDebounceTimer = 0;
          if (destroyed) return;
          refreshStatusBars();
          sanitizeWhisperSpeakers();
          detectRawStatusPlaceholder();
        }, 40);
      };
      const onPreGenAlign = async (_type, _options, dryRun) => {
        if (dryRun) return;
        const epoch = chatEpoch;
        try {
          const rep = await reconcileAndCommitLiveState({ settleReceipts: false, source: 'pregen-align' });
          if (destroyed || epoch !== chatEpoch) return;
          capturePreTurnSnapshot(rep?.statData || currentState());
        } catch {
          if (destroyed || epoch !== chatEpoch) return;
          capturePreTurnSnapshot();
        }
      };
      if (te.CHAT_CHANGED) {
        onTavernEvent(te.CHAT_CHANGED, async () => {
          chatEpoch += 1;
          const epoch = chatEpoch;
          ephemeralChatState = { transPrompt: null, plotBackup: null, stickyQueue: {} };
          closeOverlay();
          closeMicroEditPopover();
          closeLightbox();
          manualVariantLocks.clear();
          if (DOC) queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => closeVariantPopover(root));
          invalidateWorldbookCache();
          loadCustomVisualConfig();
          lastCommittedStatData = null;
          preTurnStatSnapshot = null;
          preTurnFloorId = -1;
          pendingMirrorSettlement = null;
          clearPendingLatestFloorStat();
          settledMessageIds.clear();
          mvuUpdatedFloorKeys.clear();
          mvuInFlightFloorKeys.clear();
          lastClickedRoleId = '';
          regexToastDismissed = false;
          await preloadVisualBlobs();
          if (destroyed || epoch !== chatEpoch) return;
          syncTransPromptInjection();
          await refreshParsedCharacters(true);
          if (destroyed || epoch !== chatEpoch) return;
          const bf = await backfillCharacterLoadouts(false);
          if (destroyed || epoch !== chatEpoch) return;
          const chatStat = bf?.statData || currentState();
          if (chatStat) {
            lastCommittedStatData = cloneJson(chatStat);
            preTurnStatSnapshot = cloneJson(chatStat);
          }
          refreshStatusBars(chatStat);
          await syncWorldbook(false);
        });
      }
      if (te.GENERATION_AFTER_COMMANDS) onTavernEvent(te.GENERATION_AFTER_COMMANDS, onPreGenAlign);
      if (te.GENERATION_STARTED) onTavernEvent(te.GENERATION_STARTED, onPreGenAlign);
      if (te.MESSAGE_SENT) {
        onTavernEvent(te.MESSAGE_SENT, async () => {
          const epoch = chatEpoch;
          const curAiFloor = resolveLatestAiFloorIndex();
          const dedupChatKey = resolveChatId() || '__ephemeral__';
          if (curAiFloor >= 0) settledMessageIds.delete(`${dedupChatKey}::${curAiFloor}`);
          try {
            const rep = await reconcileAndCommitLiveState({ settleReceipts: false, source: 'message-sent-align' });
            if (destroyed || epoch !== chatEpoch) return;
            capturePreTurnSnapshot(rep?.statData || currentState());
          } catch {
            if (destroyed || epoch !== chatEpoch) return;
            capturePreTurnSnapshot();
          }
          onRender();
        });
      }
      if (te.CHARACTER_MESSAGE_RENDERED) onTavernEvent(te.CHARACTER_MESSAGE_RENDERED, onRender);
      if (te.MESSAGE_RENDERED && te.MESSAGE_RENDERED !== te.CHARACTER_MESSAGE_RENDERED) {
        onTavernEvent(te.MESSAGE_RENDERED, onRender);
      }
      // AI-02: MESSAGE_UPDATED MUST NOT run pre-gen reconcile (avoids pruning climax receipts before settlement or clobbering preTurnStatSnapshot!)
      if (te.MESSAGE_UPDATED) onTavernEvent(te.MESSAGE_UPDATED, onRender);
      if (te.MESSAGE_SWIPED) {
        onTavernEvent(te.MESSAGE_SWIPED, () => {
          const floorId = resolveLatestAiFloorIndex();
          const dedupChatKey = resolveChatId() || '__ephemeral__';
          if (floorId >= 0) {
            const floorKey = `${dedupChatKey}::${floorId}`;
            settledMessageIds.delete(floorKey);
            mvuUpdatedFloorKeys.delete(floorKey);
            mvuInFlightFloorKeys.delete(floorKey);
          }
          clearPendingLatestFloorStat(floorId >= 0 ? floorId : null);
          onRender();
        });
      }
      if (te.MESSAGE_DELETED) {
        onTavernEvent(te.MESSAGE_DELETED, deletedIdx => {
          const dedupChatKey = resolveChatId() || '__ephemeral__';
          const prefix = `${dedupChatKey}::`;
          const delFloor = Number(deletedIdx);
          const hasFloorNum = Number.isInteger(delFloor) && delFloor >= 0;
          const pruneFloorSet = targetSet => {
            Array.from(targetSet.keys()).forEach(entry => {
              if (!entry.startsWith(prefix)) return;
              if (!hasFloorNum) {
                targetSet.delete(entry);
                return;
              }
              const floorNum = Number(entry.slice(prefix.length));
              if (!Number.isFinite(floorNum) || floorNum >= delFloor) {
                targetSet.delete(entry);
              }
            });
          };
          pruneFloorSet(settledMessageIds);
          pruneFloorSet(mvuUpdatedFloorKeys);
          pruneFloorSet(mvuInFlightFloorKeys);
          pendingMirrorSettlement = null;
          clearPendingLatestFloorStat();
          preTurnFloorId = -1;
          onRender();
        });
      }
      if (te.MESSAGE_EDITED) onTavernEvent(te.MESSAGE_EDITED, onRender);
      if (te.GENERATION_ENDED) {
        onTavernEvent(te.GENERATION_ENDED, () => {
          const scheduledEpoch = chatEpoch;
          tickTransPromptTurn();
          // Defer fallback settlement so MagVarUpdate's async VARIABLE_UPDATE_ENDED settles first without race;
          // Stage v0.3.8 Race #2 guard: NEVER pollute an unwritten AI floor (readFloorStatData === null with
          // <UpdateVariable> tag) by copying stale Floor-(N-1) state into chat[aiFloorId] via backfill/settle!
          scheduleTimeout(async () => {
            if (destroyed || scheduledEpoch !== chatEpoch) return;
            const aiFloorId = resolveLatestAiFloorIndex();
            if (isAwaitingMvuVariableUpdate(aiFloorId)) {
              refreshStatusBars();
              return;
            }
            await applyPendingMirrorIfNeeded();
            if (destroyed || scheduledEpoch !== chatEpoch) return;
            const res = await settleTurnPostMvu({
              source: 'generation-ended-settlement-fallback',
              requireNewFloor: true,
              markFloorSettledOnNoop: false,
            });
            if (destroyed || scheduledEpoch !== chatEpoch) return;
            if (res?.skipped || !res?.settledSomething) {
              if (!isAwaitingMvuVariableUpdate(aiFloorId)) {
                await backfillCharacterLoadouts(false);
              }
              if (destroyed || scheduledEpoch !== chatEpoch) return;
              refreshStatusBars();
              await syncWorldbook(false);
            }
          }, 900);
        });
      }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    chatEpoch += 1;
    mvuHooksBound = false;
    preTurnStatSnapshot = null;
    preTurnFloorId = -1;
    pendingMirrorSettlement = null;
    pendingLatestFloorStat = null;
    ephemeralChatState = { transPrompt: null, plotBackup: null, stickyQueue: {} };
    settledMessageIds.clear();
    mvuUpdatedFloorKeys.clear();
    mvuInFlightFloorKeys.clear();
    manualVariantLocks.clear();
    activeLightboxController = null;
    activeOverlayKind = '';
    lastCloudSyncFeedback = { text: '', isWarn: false, rawError: '', at: 0 };
    clearAllTrackedTimers();
    while (disposers.length) {
      const fn = disposers.pop();
      try { fn(); } catch {}
    }
    activeObservers.forEach(obs => {
      try { obs.disconnect?.(); } catch {}
    });
    activeObservers.clear();
    statusDomObserver = null;
    statusLazyObserver = null;
    statusResizeObserver = null;
    const urlApi = HOST.URL || URL;
    blobUrlMap.forEach(url => {
      try { urlApi?.revokeObjectURL?.(url); } catch {}
    });
    blobUrlMap.clear();
    closeOverlay();
    closeLightbox();
    closeMicroEditPopover();
    if (DOC) {
      queryAll(DOC, STATUS_ROOT_SELECTOR).forEach(root => {
        queryAll(root, '[data-field="portrait"], [data-field="portraitPrev"]').forEach(img => {
          try { img.__ksMediaCleanup?.(); } catch {}
          try { img.__ksPortraitCropCleanup?.(); } catch {}
        });
      });
      removeNode(DOC.getElementById ? DOC.getElementById(REGEX_TOAST_ID) : queryOne(DOC, `#${REGEX_TOAST_ID}`));
      removeNode(DOC.getElementById ? DOC.getElementById(STYLE_ID) : queryOne(DOC, `#${STYLE_ID}`));
    }
    if (!bridgeReleased) {
      bridgeReleased = true;
      try {
        if (typeof releaseKsMvuHostBridge === 'function') {
          releaseKsMvuHostBridge(HOST);
        } else if (typeof mvuBridge?.release === 'function') {
          mvuBridge.release();
        }
      } catch {}
    }
    if (HOST.__KS_CONSOLE__ === publicApi) {
      try { delete HOST.__KS_CONSOLE__; } catch { HOST.__KS_CONSOLE__ = null; }
    }
  }

  // =========================================================================
  // 18. Public API Surface & Bootstrap
  // =========================================================================
  function subscribeRegistryReadyIfNeeded() {
    if (isAuthoritativeRegistry(HOST.__KS_REGISTRY__)) return true;
    try {
      if (!Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
        HOST.__KS_REGISTRY_LISTENERS__ = [];
      } else {
        for (let i = HOST.__KS_REGISTRY_LISTENERS__.length - 1; i >= 0; i -= 1) {
          if (HOST.__KS_REGISTRY_LISTENERS__[i]?.__ksRegistryListenerOwner === 'ks-console') {
            HOST.__KS_REGISTRY_LISTENERS__.splice(i, 1);
          }
        }
      }
      let fired = false;
      const onRegistryReady = () => {
        if (fired || destroyed) return;
        fired = true;
        invalidateWorldbookCache();
        refreshParsedCharacters(false).then(async () => {
          if (destroyed) return;
          if (hasUnbackfilledRoles(currentState())) {
            await backfillCharacterLoadouts(false).catch(() => {});
          }
          if (destroyed) return;
          refreshStatusBars();
          syncWorldbook(false).catch(() => {});
        }).catch(() => {});
      };
      onRegistryReady.__ksRegistryListenerOwner = 'ks-console';
      HOST.__KS_REGISTRY_LISTENERS__.push(onRegistryReady);
      addDisposer(() => {
        fired = true;
        try {
          if (Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
            const idx = HOST.__KS_REGISTRY_LISTENERS__.indexOf(onRegistryReady);
            if (idx >= 0) HOST.__KS_REGISTRY_LISTENERS__.splice(idx, 1);
          }
        } catch {}
      });
    } catch {}
    return false;
  }

  const publicApi = {
    get version() {
      return safeText(getLiveRegistry()?.meta?.version, KS_CONSOLE_VERSION);
    },
    getLiveRegistry,
    // Worldbook (D-01 fixed + Stage 2.7 batch switcher + v0.4.1 cloud shard cache hook)
    resolveActiveWorldbookName,
    readWorldbookCached,
    invalidateWorldbookCache,
    getActiveWorldbookEntries,
    syncWorldbook,
    batchSetWorldbookMode,
    // Characters & Format v1
    refreshParsedCharacters,
    getParsedCharacters,
    getParsedCharacter,
    backfillCharacterLoadouts,
    switchCharacterForm,
    collectMergedRawForms,
    getVisibleFormsForRole: filterUnlockedForms,
    isCharacterSpoilerMasked,
    isCharacterDisguiseMasked,
    resolveConsoleMaskedDisplayName,
    getExcludedCharacterIds,
    // Event Reconciliation & D-11 Closure (Stage 1.5)
    reconcileLiveHostStatDataInPlace,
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
    // Micro-Edits & In-Place Inventory Controls (Stage 1.5)
    microEditWorldField,
    microEditPlayerMoney,
    microEditCharacterMetric,
    validateAttitudeFormat,
    toggleItemEquip,
    toggleItemStar,
    isHistoricalFloor,
    // Stage 3.1 / v0.3.4 Economy, World-Adaptive Assets, Passive Income, Legacy Cashout & Role Gifting
    settleDueAssetIncomes,
    toggleAssetStatus,
    giftInventoryItemToRole,
    openGiftItemModal,
    exchangeCurrencies,
    cashoutLegacyCredits,
    computeLegacyCreditCashout: (legacyCredits, primaryRate = null, opts = {}) => {
      const st = currentState();
      const econ = resolveEconomyHelper();
      const worldCfg = getWorldEntry(st?.世界?.作品ID);
      const effRate = primaryRate ?? econ.getCurrencyRate('primary', worldCfg, REG);
      return econ.computeLegacyCreditCashout(legacyCredits, effRate, opts);
    },
    previewCurrencyExchange: (params = {}) => {
      const st = currentState();
      return resolveEconomyHelper().previewCurrencyExchange({
        worldCfg: getWorldEntry(st?.世界?.作品ID),
        registry: REG,
        ...(params || {}),
      });
    },
    computeExchangeQuote: (params = {}) => {
      const st = currentState();
      const econ = resolveEconomyHelper();
      const fn = econ.computeExchangeQuote || econ.previewCurrencyExchange;
      return fn({
        worldCfg: getWorldEntry(st?.世界?.作品ID),
        registry: REG,
        ...(params || {}),
      });
    },
    computePortfolioCredits: (stat = null) => {
      const st = stat || currentState();
      return resolveEconomyHelper().computePortfolioCredits(st, getWorldEntry(st?.世界?.作品ID), REG);
    },
    // Custom Visuals, Dual-Domain Media, Lightbox & CSS url() Hardening (Stage 1.5 / Stage 2 / Stage 2.7)
    normalizeCustomImageUrl,
    safeCssBackgroundUrl,
    getCustomVisualConfig,
    setCustomVisualUrl,
    uploadCustomVisualBlob,
    exportVisualsConfig,
    importVisualsConfig,
    clearLocalVisualCache,
    clearCustomVisualUrls,
    resolveCharacterVisual,
    resolveRoleVisual: resolveCharacterVisual,
    resolvePlayerVisual,
    getPlayerVisualScopeKey,
    resolveChatId,
    getPrimaryCurrencyName,
    getSafeMode,
    setSafeMode,
    toggleSafeMode,
    getCharacterVariantCatalog: (charId, formName = '', options = {}) => {
      const opts = options && typeof options === 'object' ? options : {};
      const safeFlag = opts.safeMode !== undefined ? Boolean(opts.safeMode) : getSafeMode();
      return resolveMediaHelper().getCharacterVariantCatalog(charId, formName, { ...opts, safeMode: safeFlag }, REG);
    },
    resolveCharacterActiveVariant,
    selectCharacterVariant,
    resetCharacterVariantAuto,
    toggleCharacterMask,
    formatShortVariantLabel,
    openLightbox,
    openImageLightbox,
    closeLightbox,
    resolveStageMode,
    measureStageWidth,
    // Quick Options
    parseQuickOptions,
    getLatestQuickOptions,
    fillComposerInput,
    // Modals & Drawers
    openPlotConsole,
    openWorldbookConsole,
    openQuickOptions,
    openVisualsConsole,
    checkCloudUpdates,
    getCloudSyncSummary: summarizeCloudSyncStatus,
    closeOverlay,
    // Status Bar & Lifecycle
    refreshStatusBars,
    hydrateStatusBar,
    syncStatusRootBackdrop,
    dedupeRoleHeaderMeta,
    isRedundantHeaderText,
    ensureActiveRailPillVisible,
    sanitizeWhisperSpeakers,
    isMvuEventsBound: () => mvuHooksBound,
    getPreTurnSnapshot: () => (preTurnStatSnapshot ? cloneJson(preTurnStatSnapshot) : null),
    getStatusShellTemplate: () => STATUS_SHELL_TEMPLATE,
    getState: currentState,
    detectRawStatusPlaceholder,
    isRegexNoticeNeeded,
    destroy,
  };

  HOST.__KS_CONSOLE__ = publicApi;

  async function boot() {
    subscribeRegistryReadyIfNeeded();
    loadSafeModePreference();
    loadCustomVisualConfig();
    ensureStyles();
    installStatusObservers();
    installEventHooks();
    registerSlashCommands();
    registerTavernButtons();
    await preloadVisualBlobs();
    await refreshParsedCharacters(false);
    const bf = await backfillCharacterLoadouts(false);
    const bootStat = bf?.statData || currentState();
    if (bootStat) {
      lastCommittedStatData = cloneJson(bootStat);
      preTurnStatSnapshot = cloneJson(bootStat);
    }
    syncTransPromptInjection();
    refreshStatusBars();
    sanitizeWhisperSpeakers();
    detectRawStatusPlaceholder();
  }

  await boot();
})().catch(error => {
  console.error('[KinderSurprise] Console bootstrap failed', error);
});
