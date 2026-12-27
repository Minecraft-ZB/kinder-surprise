(async () => {
  'use strict';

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

const _ksCharDirectorMetaKeywordsSource = [
  '未到.{0,14}(?:幕|章|揭晓|真相)',
  '高幕',
  '真相揭晓',
  '仅写',
  '不提前',
  '严禁(?:提前|在|称|编造|杜撰|混淆|写成|自行|虚构|直出|误写|直破|凭空|剧透)',
  '切勿(?:提前|写成|误写成|编造|擅自|剧透)',
  '不可(?:提前|擅自|自行)',
  '不得(?:提前|擅自|编造)',
  '暂缺(?:完整|公测|1\\.0|国服|实机)',
  '严格(?:收于|锁至|止步|保密|留于|按阶段|隔离|限定)',
  '(?:详)?见(?:下方)?阶段差异',
  '阶段差异',
  '随(?:剧情|旅途)?阶段解锁',
  '写作提示',
  '导演注?',
  '叙事提示',
  'AI\\s*注',
  '模型注',
  '防剧透',
  '剧透锁',
  '未解锁前',
  '前期(?:切勿|严禁|公开身份)',
  '中文跑团禁止',
  '官方(?:英文|主线)?\\s*PV',
  '官方尚未公布',
  '单向伏笔',
  '保持克制留白',
  '里身份仅在',
  '战力(?:跃升至|升至|降至|等级|基准|评级)',
  '第\\d+[~～\\-—]?\\d*章(?:末|后|前|起|初|地球篇|静默期|尚为襁褓)',
  '实则暗藏肉眼不可见的',
  '待(?:官方|后续章节|实机|版本实装|实况)(?:补充|补全|揭晓|复核)',
  '标\\s*`?uncertain`?',
].join('|');

const _ksCharDirectorMetaInnerRe = new RegExp(`(?:^\\*{0,2}\\s*注[：:]|${_ksCharDirectorMetaKeywordsSource})`, 'iu');

const KS_DIRECTOR_META_PAREN_RE = new RegExp(
  `[（(](?:\\*{0,2}\\s*注[：:]|[^（）()\\n]*(?:${_ksCharDirectorMetaKeywordsSource}))[^（）()\\n]*[）)]`,
  'iu',
);

function hasDirectorMetaParen(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('(') < 0)) return false;
  if (KS_DIRECTOR_META_PAREN_RE.test(s)) return true;
  // Single-pass O(N) paren-stack scanner (handles balanced nested parens with zero quadratic backtracking)
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      if (depth === 0) start = i;
      depth += 1;
    } else if ((ch === '）' || ch === ')') && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const inner = s.slice(start + 1, i);
        if (_ksCharDirectorMetaInnerRe.test(inner)) return true;
        start = -1;
      }
    }
  }
  return false;
}

function _ksCharStripDirectorMetaParens(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('(') < 0)) return s;
  let out = '';
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      if (depth === 0) start = i;
      depth += 1;
    } else if ((ch === '）' || ch === ')') && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const whole = s.slice(start, i + 1);
        const inner = s.slice(start + 1, i);
        if (!_ksCharDirectorMetaInnerRe.test(inner)) {
          out += whole;
        }
        start = -1;
      }
    } else if (depth === 0) {
      out += ch;
    }
  }
  if (depth > 0 && start >= 0) {
    const tail = s.slice(start);
    if (!_ksCharDirectorMetaInnerRe.test(tail.slice(1))) {
      out += tail;
    }
  }
  return out;
}

function _ksCharNormalizeProfilePunctuation(text) {
  let s = _ksCharSafeText(text);
  if (!s) return '';
  s = s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*([。；;，,、！？!?])/g, '$1')
    .replace(/。+[；;]+/g, '；')
    .replace(/([！？!?])[；;]+/g, '$1 ')
    .replace(/[；;]+。+/g, '。')
    .replace(/[；;]{2,}/g, '；')
    .replace(/[，,、]+[；;]+/g, '；')
    .replace(/[；;]+[，,、]+/g, '；')
    .replace(/[，,、]+。/g, '。')
    .replace(/。{2,}/g, '。')
    .replace(/[，,、]{2,}/g, '，')
    .replace(/([（(])[；;，,、\s]+/g, '$1')
    .replace(/[；;，,、\s]+([）)])/g, '$1')
    .replace(/[（(]\s*[）)]/g, '')
    .replace(/^[\s；;，,、]+/, '')
    .replace(/[\s；;，,、]+$/, '')
    .trim();
  if (/^[。；;，,、.!?\-\s]+$/.test(s)) return '';
  return s;
}

function sanitizePlayerFacingProfileText(text) {
  const raw = _ksCharSafeText(text).trim();
  if (!raw) return '';
  const noMeta = _ksCharStripDirectorMetaParens(raw);
  return _ksCharNormalizeProfilePunctuation(noMeta);
}

function joinCleanProfileClauses(items) {
  const cleaned = [];
  for (const item of items || []) {
    const c = sanitizePlayerFacingProfileText(item)
      .replace(/[。；;，,、\s]+$/u, '')
      .trim();
    if (!c || _ksCharIsEmptyPlaceholder(c)) continue;
    if (cleaned.length > 0 && cleaned[cleaned.length - 1] === c) continue;
    cleaned.push(c);
  }
  if (!cleaned.length) return '';
  return _ksCharNormalizeProfilePunctuation(cleaned.join('；'));
}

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
  return /^(?:""|''|“”|无|暂无|没有|未记录|无。|暂无。|none|null|n\/a|-|—)$/i.test(s);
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

  for (const bucketKey of ['装备', '背包', '素材']) {
    for (const item of Object.values(out[bucketKey])) {
      if (item && typeof item === 'object') {
        item.描述 = sanitizePlayerFacingProfileText(item.描述);
        if (item.位置) item.位置 = sanitizePlayerFacingProfileText(item.位置);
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
    const clean = sanitizePlayerFacingProfileText(rawBullet);
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name = colonIdx > 0 ? clean.slice(0, colonIdx).trim() : clean;
    const desc = colonIdx > 0 ? sanitizePlayerFacingProfileText(clean.slice(colonIdx + 1)) : clean;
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
  return joinCleanProfileClauses(items);
}

const _ksCharAppearanceSlotKeys = Object.freeze(['外貌', '上装', '下装', '饰品', '其他']);

const _ksCharTopKwRe = /(?:上装|上衣|外套|衬衫|衬衣|夹克|大衣|风衣|披风|斗篷|披肩|制服|长袍|法袍|旅袍|长衫|棉衫|开衫|胸甲|轻甲|皮甲|护臂|战衣|战服|战斗衣|背心|卫衣|毛衣|(?<![」』”表里])马甲|旗袍|内衬|礼服|礼裙|抹胸|婚纱|洋装|病服|吊带|训练服|学徒装|西装|白大褂|小丑装|魔导铠|套裙|短袍|短衣|便装)/;
const _ksCharBottomKwRe = /(?:下装|长裤|短裤|七分裤|工装裤|骑行长裤|旅裤|裤装|白裤|裤|短裙|长裙|百褶裙|常裙|裙装|及膝裙|裙摆|裙|长袜|短袜|高筒袜|连裤袜|吊袜带|丝袜|黑丝|袜|高跟鞋|凉鞋|软鞋|皮鞋|礼鞋|鞋|战靴|短靴|长靴|旅靴|骑士靴|旧靴|护胫靴|靴|护腿|护胫|腿环|下肢金属板甲|板甲)/;
const _ksCharAccKwRe = /(?:饰品|配饰|耳环|耳饰|耳坠|项链|颈链|颈圈|项圈|胸针|徽章|挂坠|吊坠|发卡|发夹|发饰|发箍|手套|护腕|手环|手镯|戒指|印戒|眼镜|墨镜|面具|围巾|腰带|腰包|帽子|礼帽|魔女帽|猎人帽|头冠|铁冠|冠环|领结|领扣|丝带|腕表|听诊器|魔杖|银杖|短杖|手杖|护符|绷带|创可贴|扑克牌|魔导义手|义手|臂带|鞋垫|刺剑|单刃剑|旧剑|凤雅龙剑|双佩|长剑|短刃|酒壶|笔记本|钢笔|数码相机|图纸|炭笔|怀表|帽饰)/;
const _ksCharAppearanceKwRe = /(?:长发|短发|卷发|直发|碎发|波波头|马尾|刘海|发色|红发|银发|金发|黑发|绿发|白发|乱发|呆毛|削发|剪短|蓄起|虹膜|眼瞳|眼眸|双眸|大眼|蓝眸|红眼|竖瞳|泪痣|美人痣|精灵耳|虎牙|胡茬|络腮胡|面庞|面容|脸颊|左颊|光纹|身量|体态|身形|剪影|枯瘦|健美|高挑|肤色|嘴唇|外貌蜕变|摘下面具|摘下墨镜|解除男装|双手健全|无魔眼|失焦)/;
const _ksCharPlotActionNoiseRe = /(?:阵亡|腰斩|死亡|消亡|复活|结婚|成婚|迎娶|诞下|生下|接纳|斩杀|秒杀|击败|拜入|救出|救回|救母|潜入|遭.*下药|遇袭|暴走|烧死|伏诛|收押|离城|辞去|归顺|逃亡|弑父|背叛|欺凌|相救|结伴|清剿|坦白|告别|远走|休眠|停滞|病危|救命|引荐|监测|领旨|放倒|试探|排演|撤离|铺进|打入|夺回|拿下|挤兑|绝地反杀|顶撞|熟睡|对练|营救|拒婚|宣判|加冕|改革|警告|拆穿|毒计|决战|荣列|误判|留信|切磋|获封|获赐|驰援|斩断|无言谢幕|严禁活体|不以实体|仅存墓碑|对外保密|宽慰|嘱托|路标|定罪|审出|逼问|摊牌|结盟|阻断|挽留|挂念|心结|阴谋|诡计|真结局|误导|假死|窃取|递送|相称|交流|推进|试验|启用|顶替|连胜|揭面|封存|痛失)/;

function _ksCharEnsureBalancedParens(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('）') < 0 && s.indexOf('(') < 0 && s.indexOf(')') < 0)) {
    return s;
  }
  const chars = [...s];
  const cnStack = [];
  const enStack = [];
  const dropIdx = new Set();

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === '（') {
      cnStack.push(i);
    } else if (ch === '）') {
      if (cnStack.length > 0) cnStack.pop();
      else dropIdx.add(i);
    } else if (ch === '(') {
      enStack.push(i);
    } else if (ch === ')') {
      if (enStack.length > 0) enStack.pop();
      else dropIdx.add(i);
    }
  }

  // If any opening paren remained unclosed, trim from the earliest unclosed paren to end (if tail fragment) or remove unmatched opener
  const earliestUnclosed = Math.min(
    cnStack.length > 0 ? cnStack[0] : chars.length,
    enStack.length > 0 ? enStack[0] : chars.length,
  );
  if (earliestUnclosed < chars.length) {
    // Drop the truncated unclosed paren tail cleanly
    for (let i = earliestUnclosed; i < chars.length; i += 1) {
      dropIdx.add(i);
    }
  }

  if (dropIdx.size === 0) return s;
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    if (!dropIdx.has(i)) out += chars[i];
  }
  return out.replace(/[\s；;，,、]+$/, '').trim();
}

function _ksCharSplitTopLevel(text, sepRe) {
  const s = _ksCharSafeText(text);
  const parts = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(' || ch === '「' || ch === '『' || ch === '《' || ch === '“') depth += 1;
    else if ((ch === '）' || ch === ')' || ch === '」' || ch === '』' || ch === '》' || ch === '”') && depth > 0) depth -= 1;
    if (depth === 0 && sepRe.test(ch)) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function _ksCharBuildFormMeta(forms) {
  const list = Array.isArray(forms) ? forms.map((f) => _ksCharSafeText(f).trim()).filter(Boolean) : [];
  const shadowRe = /^(?:暗影|阿尔法|贝塔|伽玛|德尔塔|伊普西隆|泽塔|伊塔|努|维多利亚|编号[0-9μ]+|白袍秘员|灰姑娘|狂剑王|古吸血鬼|迷宫重甲|老鲁迪)/;
  let shadowForm = '';
  let publicForm = '';
  const items = list.map((name, idx) => {
    const stems = new Set([name]);
    const parts = name.split(/[·/／\s]+/).filter(Boolean);
    for (const part of parts) {
      if (part.length >= 2) stems.add(part);
    }
    const numMatch = name.match(/^编号([0-9μ]+)$/);
    if (numMatch) stems.add(numMatch[1]);
    if (name.length === 4 && !name.includes('·') && !/^编号/.test(name)) {
      stems.add(name.slice(0, 2));
    }
    if (name.endsWith('学长') && name.length >= 4) stems.add(name.slice(0, -2));
    if (name.endsWith('秘员') && name.length >= 4) stems.add(name.slice(0, -2));
    if (name.startsWith('拉诺亚')) stems.add('拉诺亚');
    if (name.includes('迷宫重甲')) stems.add('重甲');
    if (name === '摘面具') {
      stems.add('摘下面具');
    }
    if (name === '白面具') {
      stems.add('纯白微笑面具');
      stems.add('微笑面具');
    }
    if (name === '成年') {
      stems.add('成年战备');
      stems.add('贝卡利特与成年');
    }
    const isShadow = shadowRe.test(name);
    if (isShadow && !shadowForm) shadowForm = name;
    if (!isShadow && !publicForm) publicForm = name;
    return {
      name,
      idx,
      isShadow,
      stems: [...stems].sort((a, b) => b.length - a.length),
    };
  });
  if (!shadowForm && items.length >= 2) {
    shadowForm = items[1].name;
  }
  if (!publicForm && items.length >= 1) {
    publicForm = items[0].name;
  }
  return { list, items, shadowForm, publicForm };
}

function _ksCharMatchFormFromTag(rawTag, formMeta) {
  const tag = _ksCharSafeText(rawTag).trim();
  if (!tag || !formMeta?.items?.length) return '';
  for (const item of formMeta.items) {
    if (item.name === tag) return item.name;
  }
  for (const item of formMeta.items) {
    for (const stem of item.stems) {
      if (stem.length >= 2 && (tag === stem || tag.includes(stem) || stem.includes(tag))) {
        return item.name;
      }
    }
  }
  if (/^(?:暗影|暗影行动|战斗|庭园|异世界庭园|隐秘|觉醒|黑史莱姆)/.test(tag)) {
    return formMeta.shadowForm || '';
  }
  if (/^(?:学园|表世界|表世界校医|校医|地球|四越|四越日常|潜入学园|日常|公开|常规)/.test(tag)) {
    return formMeta.publicForm || '';
  }
  if (/^(?:纯白长袍|白袍|泽塔隐秘)/.test(tag)) {
    const white = formMeta.items.find((it) => it.name.includes('白袍'));
    return white ? white.name : (formMeta.shadowForm || '');
  }
  return '';
}

function _ksCharStripLeadingWearVerb(text) {
  return _ksCharSafeText(text)
    .trim()
    .replace(/^(?:常|平日|初期|可切换为|切换为|改换|换作|换穿|换上|必配|身着|敞穿|外披|居家穿|外出护卫穿|穿|着|配|裹|披|借穿|驾|则)(?=\S)/, '')
    .trim();
}

function _ksCharClassifyOutfitSlot(rawLine) {
  const line = _ksCharSafeText(rawLine).trim();
  if (!line) return { slot: '其他', body: '' };
  const explicitTop = line.match(/^(?:上装|上衣|外套)[：:]\s*(.+)$/);
  if (explicitTop) return { slot: '上装', body: explicitTop[1].trim() };
  const explicitBottom = line.match(/^(?:下装|裤装|裙装|鞋靴|下身)[：:]\s*(.+)$/);
  if (explicitBottom) return { slot: '下装', body: explicitBottom[1].trim() };
  const explicitAcc = line.match(/^(?:饰品|配饰|首饰|头饰|装饰)[：:]\s*(.+)$/);
  if (explicitAcc) return { slot: '饰品', body: explicitAcc[1].trim() };
  const explicitOther = line.match(/^(?:其他|其它|随身)[：:]\s*(.+)$/);
  if (explicitOther) return { slot: '其他', body: explicitOther[1].trim() };

  if (/(?:上装|上衣|外套|衬衫|夹克|大衣|风衣|披风|斗篷|制服|长袍|胸甲|战衣|背心|卫衣|毛衣|马甲|旗袍|内衬)/.test(line)) {
    return { slot: '上装', body: line };
  }
  if (/(?:下装|长裤|短裤|工装裤|裤|短裙|长裙|百褶裙|裙|长袜|短袜|袜|鞋|靴|护腿|腿环)/.test(line)) {
    return { slot: '下装', body: line };
  }
  if (/(?:饰品|配饰|耳环|耳饰|项链|胸针|徽章|挂坠|发卡|发饰|手套|护腕|手环|戒指|眼镜|围巾|腰带|帽子|头冠|冠环|领结|丝带|腕表)/.test(line)) {
    return { slot: '饰品', body: line };
  }
  return { slot: '其他', body: line };
}

function _ksCharBuildAppearanceSummary(sections) {
  const appearanceLines = (sections.外貌 || [])
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));
  const outfitLines = (sections.服装 || [])
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));

  const buckets = { 上装: [], 下装: [], 饰品: [], 其他: [] };
  for (const line of outfitLines) {
    const { slot, body } = _ksCharClassifyOutfitSlot(line);
    const cleanBody = sanitizePlayerFacingProfileText(body);
    if (cleanBody && !_ksCharIsEmptyPlaceholder(cleanBody)) {
      buckets[slot].push(cleanBody);
    }
  }

  return {
    外貌: joinCleanProfileClauses(appearanceLines),
    上装: joinCleanProfileClauses(buckets.上装),
    下装: joinCleanProfileClauses(buckets.下装),
    饰品: joinCleanProfileClauses(buckets.饰品),
    其他: joinCleanProfileClauses(buckets.其他),
  };
}

function _ksCharParseInlineFormAppearances(sections, formMeta) {
  const perForm = {};
  const slotHadTagged = {};
  const sharedSlots = { 外貌: [], 上装: [], 下装: [], 饰品: [], 其他: [] };

  for (const name of formMeta.list) {
    perForm[name] = { 外貌: [], 上装: [], 下装: [], 饰品: [], 其他: [] };
    slotHadTagged[name] = { 外貌: false, 上装: false, 下装: false, 饰品: false, 其他: false };
  }
  const anySlotTagged = { 外貌: false, 上装: false, 下装: false, 饰品: false, 其他: false };

  function pushInlineClause(slot, rawClause) {
    let clause = sanitizePlayerFacingProfileText(rawClause);
    if (!clause || _ksCharIsEmptyPlaceholder(clause)) return;

    // 1. Check inline parenthetical form swap e.g. （迷宫重甲期换...） / （战斗态换作...） / （幼年及魔大陆期着...）
    const parenSwapRe = /[（(]([^）)\n]{1,18}?)(?:期|态)(?:换作|换穿|换上|换|着|穿|改换)([^）)\n]+)[）)]/g;
    let swapped = false;
    clause = clause.replace(parenSwapRe, (whole, tagPart, outfitPart) => {
      let target = _ksCharMatchFormFromTag(tagPart, formMeta);
      if (!target && tagPart.includes('及')) {
        for (const sub of tagPart.split(/[及与、]/)) {
          target = _ksCharMatchFormFromTag(sub.trim(), formMeta);
          if (target) break;
        }
      }
      if (!target) return whole;
      swapped = true;
      const cleanPart = sanitizePlayerFacingProfileText(outfitPart);
      if (cleanPart) {
        perForm[target][slot].push(cleanPart);
        slotHadTagged[target][slot] = true;
        anySlotTagged[slot] = true;
      }
      return '';
    });
    if (swapped) {
      clause = sanitizePlayerFacingProfileText(clause);
      if (!clause) return;
    }

    // 2. Check explicit switch clause e.g. 切换为暗影态时以流体史莱姆瞬间重塑为...风衣与...战靴
    const switchMatch = clause.match(/^(?:切换为|变身为|转为)([\u4e00-\u9fa5A-Za-z0-9·μ]{1,10}?)(?:态时|态|时)(.*)$/);
    if (switchMatch) {
      const target = _ksCharMatchFormFromTag(switchMatch[1], formMeta);
      const rest = sanitizePlayerFacingProfileText(switchMatch[2]);
      if (target && rest) {
        anySlotTagged[slot] = true;
        const cleanRest = rest.replace(/[。.]$/, '').trim();
        const coatBootSplit = cleanRest.match(/^(.+?(?:风衣|大衣|长袍|斗篷|战衣|制服|外套))[与和及](.+?(?:战靴|长靴|短靴|皮鞋|靴|鞋|护腿|长裤|短裤))$/);
        if (coatBootSplit && slot === '饰品') {
          perForm[target].上装.push(sanitizePlayerFacingProfileText(coatBootSplit[1]));
          perForm[target].下装.push(sanitizePlayerFacingProfileText(coatBootSplit[2]));
          slotHadTagged[target].上装 = true;
          slotHadTagged[target].下装 = true;
          anySlotTagged.上装 = true;
          anySlotTagged.下装 = true;
        } else {
          const targetSlot = slot === '饰品' && _ksCharTopKwRe.test(cleanRest) ? '上装' : slot;
          perForm[target][targetSlot].push(cleanRest);
          slotHadTagged[target][targetSlot] = true;
          anySlotTagged[targetSlot] = true;
        }
        return;
      }
    }

    // 3. Check `<tag>态...` prefix
    const stateMatch = clause.match(/^([\u4e00-\u9fa5A-Za-z0-9·μ]{1,10}?)态(.*)$/);
    if (stateMatch) {
      const target = _ksCharMatchFormFromTag(stateMatch[1], formMeta);
      const rest = _ksCharStripLeadingWearVerb(sanitizePlayerFacingProfileText(stateMatch[2]));
      if (target && rest) {
        perForm[target][slot].push(rest);
        slotHadTagged[target][slot] = true;
        anySlotTagged[slot] = true;
        return;
      }
    }

    // 4. Check domain/context prefixes (表世界 / 四越日常 / 潜入学园时 / 执行...隐秘任务时 / 公开露面时 / 唯有在...摘下面具时)
    const contextMatchers = [
      { re: /^(?:表世界(?:校医态)?|四越日常|在四越柜台|潜入学园时|白天潜入[^，；]{0,12}时)(.*)$/, tag: '表世界' },
      { re: /^执行[^，；]{0,12}隐秘任务时(.*)$/, tag: '白袍' },
      { re: /^公开露面时(.*)$/, tag: '白面具' },
      { re: /^唯有在[^，；]{0,16}摘下面具时[，,]?(?:才)?(.*)$/, tag: '摘面具' },
    ];
    for (const cm of contextMatchers) {
      const m = clause.match(cm.re);
      if (m) {
        const target = _ksCharMatchFormFromTag(cm.tag, formMeta);
        const rest = _ksCharStripLeadingWearVerb(sanitizePlayerFacingProfileText(m[1]));
        if (target && rest) {
          perForm[target][slot].push(rest);
          slotHadTagged[target][slot] = true;
          anySlotTagged[slot] = true;
          return;
        }
      }
    }

    sharedSlots[slot].push(clause);
  }

  for (const rawApp of sections.外貌 || []) {
    const subClauses = _ksCharSplitTopLevel(rawApp, /[；;]/);
    for (const sub of subClauses) {
      pushInlineClause('外貌', sub);
    }
  }

  for (const rawOutfit of sections.服装 || []) {
    const { slot, body } = _ksCharClassifyOutfitSlot(rawOutfit);
    const subClauses = _ksCharSplitTopLevel(body, /[；;]/);
    for (const sub of subClauses) {
      pushInlineClause(slot, sub);
    }
  }

  return { perForm, slotHadTagged, sharedSlots, anySlotTagged };
}

function _ksCharParseStageDiffBullets(stageDiff) {
  const text = _ksCharNormalizeNewlines(stageDiff).trim();
  if (!text) return [];
  const lines = text.split('\n');
  const bullets = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^[-*•]\s+/.test(trimmed) && _ksCharIndentOf(line) <= 2) {
      bullets.push(trimmed.replace(/^[-*•]\s+/, '').trim());
    } else if (bullets.length > 0) {
      bullets[bullets.length - 1] = `${bullets[bullets.length - 1]} ${trimmed}`.trim();
    } else {
      bullets.push(trimmed);
    }
  }
  return bullets;
}

function _ksCharMatchStageBulletToForm(bullet, formMeta) {
  const s = _ksCharSafeText(bullet).trim();
  if (!s || !formMeta?.items?.length) return null;

  let colonIdx = -1;
  let depth = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') depth += 1;
    else if ((ch === '）' || ch === ')') && depth > 0) depth -= 1;
    else if (depth === 0 && (ch === '：' || ch === ':')) {
      colonIdx = i;
      break;
    }
  }
  const header = colonIdx > 0 ? s.slice(0, colonIdx).trim() : s.slice(0, 48);
  const body = colonIdx > 0 ? s.slice(colonIdx + 1).trim() : s;

  for (const item of formMeta.items) {
    for (const stem of item.stems) {
      if (stem.length >= 2 && header.includes(stem)) {
        return { formName: item.name, header, body };
      }
    }
  }

  const quotedAliasMatches = body.match(/(?:启用|顶替|领号|化名|改换|以)(?:初代)?[「『“]([^」』”]{2,20})[」』”]/g) || [];
  for (const qm of quotedAliasMatches) {
    const inner = qm.match(/[「『“]([^」』”]+)[」』”]/)?.[1] || '';
    const matched = _ksCharMatchFormFromTag(inner.replace(/[（(][^）)]*[）)]/g, '').trim(), formMeta);
    if (matched) {
      return { formName: matched, header, body };
    }
  }

  return null;
}

function _ksCharClassifyAttireAtom(atom, out) {
  const clean = _ksCharStripLeadingWearVerb(atom);
  if (!clean || clean.length < 2 || _ksCharPlotActionNoiseRe.test(clean)) return;

  // Split explicit `<top>与/和/配<bottom/acc>` pair when sides clearly belong to different buckets
  const pairMatch = clean.match(/^(.+?)(?:与|和|配)(.+)$/);
  if (pairMatch) {
    const left = pairMatch[1].trim();
    const right = pairMatch[2].trim();
    const leftTop = _ksCharTopKwRe.test(left);
    const leftBot = _ksCharBottomKwRe.test(left);
    const rightTop = _ksCharTopKwRe.test(right);
    const rightBot = _ksCharBottomKwRe.test(right);
    const rightAcc = _ksCharAccKwRe.test(right);
    if (leftTop && rightBot && !rightTop) {
      out.上装.push(left);
      out.下装.push(right);
      return;
    }
    if ((leftTop || leftBot) && rightAcc && !rightTop && !rightBot) {
      if (leftTop) out.上装.push(left);
      else out.下装.push(left);
      out.饰品.push(right);
      return;
    }
    if (leftBot && rightBot && !leftTop && !rightTop) {
      out.下装.push(clean);
      return;
    }
  }

  if (_ksCharTopKwRe.test(clean) && !/下肢金属板甲/.test(clean)) {
    out.上装.push(clean);
  } else if (_ksCharBottomKwRe.test(clean)) {
    out.下装.push(clean);
  } else if (_ksCharAccKwRe.test(clean) && !/摘下|卸下/.test(clean)) {
    out.饰品.push(clean);
  }
}

function _ksCharExtractVisualClausesFromStageBody(body) {
  const out = {
    外貌: [],
    上装: [],
    下装: [],
    饰品: [],
    其他: [],
    removedFlags: new Set(),
  };
  const cleanBody = sanitizePlayerFacingProfileText(body).replace(/\*\*/g, '');
  if (!cleanBody) return out;

  if (/摘下墨镜|卸下墨镜|解除男装/.test(cleanBody)) out.removedFlags.add('glasses');
  if (/摘下面具|卸下面具/.test(cleanBody)) out.removedFlags.add('mask');

  const sentences = _ksCharSplitTopLevel(cleanBody, /[。；;]/);
  for (const sentence of sentences) {
    const trimmedSent = sentence.trim();
    if (!trimmedSent) continue;

    const morphIdx = trimmedSent.indexOf('外貌蜕变为');
    const targetSentence = morphIdx >= 0 ? trimmedSent.slice(morphIdx + '外貌蜕变为'.length) : trimmedSent;

    const pieces = _ksCharSplitTopLevel(targetSentence, /[，,]/);
    for (let pi = 0; pi < pieces.length; pi += 1) {
      const piece = pieces[pi].trim();
      if (!piece || piece.length < 2) continue;

      // 1. Always split `、` lists first so mixed visual + wear-verb lists (e.g. `灰白乱发、眼窝深陷枯瘦、花白络腮胡、裹破旧褐紫斗篷` or `敞穿深褐宽毛领短夹克、白色高领露脐短衣、黑双排扣短裤与皮革护腿`) preserve every item!
      const subItems = _ksCharSplitTopLevel(piece, /[、]/);
      const hasMultiSub = subItems.length > 1;
      let pieceStartedWithWearVerb = /^(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)/.test(piece);
      if (hasMultiSub && pieceStartedWithWearVerb) {
        for (const sub of subItems) {
          const trimmedTail = sub.replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫)[\s\S]*$/, '').trim();
          _ksCharClassifyAttireAtom(trimmedTail, out);
        }
        continue;
      }

      // 2. Single or mixed sub-items: inspect each `、` sub-item when there are multiple visual/wear tokens
      if (hasMultiSub) {
        let handledAny = false;
        for (const rawSub of subItems) {
          const sub = rawSub
            .replace(/^(?:洞窟暴雨夜相认后|转移坠落耗尽魔力致|重逢儿子并锁定塞妮丝位置后)/, '')
            .replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫)[\s\S]*$/, '')
            .trim();
          if (!sub || sub.length < 2) continue;
          if (/^(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)/.test(sub)) {
            _ksCharClassifyAttireAtom(sub, out);
            handledAny = true;
            continue;
          }
          if (/^(?:摘下|卸下)/.test(sub)) {
            out.外貌.push(sub);
            handledAny = true;
            continue;
          }
          if (_ksCharPlotActionNoiseRe.test(sub)) continue;
          const isApp = _ksCharAppearanceKwRe.test(sub);
          const isTop = _ksCharTopKwRe.test(sub) && !/下肢金属板甲/.test(sub);
          const isBot = _ksCharBottomKwRe.test(sub);
          const isAcc = _ksCharAccKwRe.test(sub);
          if (isApp && !isTop && !isBot) {
            out.外貌.push(sub);
            handledAny = true;
          } else if (isTop || isBot || isAcc) {
            _ksCharClassifyAttireAtom(sub, out);
            handledAny = true;
          }
        }
        if (handledAny) continue;
      }

      // 3. Explicit wear-verb phrase inside a single comma piece (e.g. `换穿雪姬所赠西装启用...`, `披小丑装与扑克牌启用...`, `居家穿绿扣短披肩配白色长裙`)
      const wearVerbIdx = piece.search(/(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)(?=\S)/);
      if (wearVerbIdx >= 0 && !/递送/.test(piece)) {
        const afterWear = piece
          .slice(wearVerbIdx)
          .replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫|并当众|后封存|逐一|救出)[\s\S]*$/, '')
          .trim();
        if (afterWear.length >= 3 && (_ksCharTopKwRe.test(afterWear) || _ksCharBottomKwRe.test(afterWear))) {
          const wearSubs = _ksCharSplitTopLevel(afterWear, /[、]/);
          for (const ws of wearSubs) {
            _ksCharClassifyAttireAtom(ws, out);
          }
          continue;
        }
      }

      // 4. Explicit footwear / bottom clause like `踏燃烧琥珀红水晶高跟鞋`
      const footMatch = piece.match(/^(?:踏|足蹬|配)([^，。；（）()]{2,28}(?:高跟鞋|水晶高跟鞋|骑士靴|过膝靴|短靴|长靴|软鞋|白靴|凉鞋|旧靴|护腿|短裤|长裤|七分裤|板甲))/);
      if (footMatch) {
        out.下装.push(footMatch[1].trim());
        continue;
      }

      // 5. Explicit accessory/gear clause (hats, crowns, glasses, staves, collars, swords, prosthetics, cards)
      const accMatch = piece.match(/(?:斜戴|佩戴|佩|戴|手持|左右腰双佩|双佩|帽饰改为|装|捡起)(?:标志性)?[^，。；（）()]{0,36}?(?:铁冠|头冠|魔女帽|墨镜|太阳眼镜|微笑面具|面具|发箍|银杖|短杖|魔杖|旧剑|凤雅龙剑|宽带|项圈|魔导义手|义手|扑克牌|绷带|创可贴)[」』”]?((?:[与和及][^，。；（）()]{2,20})?)/);
      if (accMatch && !/摘下|卸下/.test(piece)) {
        const accClean = _ksCharEnsureBalancedParens(accMatch[0].replace(/^(?:.*?捡起|.*?装)/, '').trim());
        if (accClean && !_ksCharPlotActionNoiseRe.test(accClean)) {
          out.饰品.push(accClean);
        }
        continue;
      }

      if (_ksCharPlotActionNoiseRe.test(piece)) continue;

      const cleanedPiece = piece.replace(/^(?:洞窟暴雨夜相认后|转移坠落耗尽魔力致|重逢儿子并锁定塞妮丝位置后)/, '').trim();
      const hasApp = _ksCharAppearanceKwRe.test(cleanedPiece);
      const hasTop = _ksCharTopKwRe.test(cleanedPiece) && !/下肢金属板甲/.test(cleanedPiece);
      const hasBot = _ksCharBottomKwRe.test(cleanedPiece);
      const hasAcc = _ksCharAccKwRe.test(cleanedPiece);

      if (hasApp && !hasTop && !hasBot) {
        out.外貌.push(cleanedPiece);
      } else if (hasTop || hasBot || hasAcc) {
        _ksCharClassifyAttireAtom(cleanedPiece, out);
      }
    }
  }

  return out;
}

function _ksCharBigramOverlapRatio(shortText, baseText) {
  const a = _ksCharSafeText(shortText).replace(/[\s，。；、（）()「」]/g, '');
  const b = _ksCharSafeText(baseText).replace(/[\s，。；、（）()「」]/g, '');
  if (a.length < 2 || b.length < 2) return 0;
  let hits = 0;
  const total = a.length - 1;
  for (let i = 0; i < total; i += 1) {
    if (b.includes(a.slice(i, i + 2))) hits += 1;
  }
  return total > 0 ? hits / total : 0;
}

function _ksCharFilterRemovedClauses(text, removedFlags) {
  const s = sanitizePlayerFacingProfileText(text);
  if (!s || !removedFlags || removedFlags.size === 0) return s;
  const parts = _ksCharSplitTopLevel(s, /[；;]/);
  const kept = parts.filter((p) => {
    if (removedFlags.has('glasses') && /(?:太阳眼镜|墨镜)/.test(p)) return false;
    if (removedFlags.has('mask') && /(?:纯白(?:色|微笑)?面具|遮掩容貌)/.test(p) && !/摘下面具/.test(p)) return false;
    return true;
  });
  return joinCleanProfileClauses(kept);
}

function _ksCharBuildFormAppearances(sections, stageDiff, forms, baseSummary) {
  const formMeta = _ksCharBuildFormMeta(forms);
  if (formMeta.list.length <= 1) return {};

  const inlineRes = _ksCharParseInlineFormAppearances(sections, formMeta);
  const stageBullets = _ksCharParseStageDiffBullets(stageDiff);
  const stageByForm = {};

  for (const bullet of stageBullets) {
    const matched = _ksCharMatchStageBulletToForm(bullet, formMeta);
    if (!matched) continue;
    const extracted = _ksCharExtractVisualClausesFromStageBody(matched.body);
    if (!stageByForm[matched.formName]) {
      stageByForm[matched.formName] = extracted;
    } else {
      const target = stageByForm[matched.formName];
      for (const k of _ksCharAppearanceSlotKeys) {
        target[k].push(...extracted[k]);
      }
      for (const flag of extracted.removedFlags) {
        target.removedFlags.add(flag);
      }
    }
  }

  const formAppearances = {};
  for (const formName of formMeta.list) {
    const inlineSlots = inlineRes.perForm[formName];
    const inlineTagged = inlineRes.slotHadTagged[formName];
    const stageSlots = stageByForm[formName] || null;
    const removedFlags = stageSlots?.removedFlags || new Set();

    const resolved = {};
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (inlineRes.anySlotTagged[slot]) {
        if (inlineTagged[slot]) {
          // For 外貌, preserve shared base traits + form-specific traits;
          // for attire slots (上装/下装/饰品/其他), form-specific clauses replace the other form's attire cleanly!
          resolved[slot] = slot === '外貌'
            ? joinCleanProfileClauses([...inlineRes.sharedSlots[slot], ...inlineSlots[slot]])
            : joinCleanProfileClauses(inlineSlots[slot]);
        } else if (inlineRes.sharedSlots[slot].length > 0) {
          resolved[slot] = joinCleanProfileClauses(inlineRes.sharedSlots[slot]);
        } else {
          resolved[slot] = '';
        }
      } else {
        resolved[slot] = baseSummary[slot] || '';
      }
    }

    if (stageSlots) {
      const stageApp = joinCleanProfileClauses(stageSlots.外貌);
      const stageTop = joinCleanProfileClauses(stageSlots.上装);
      const stageBot = joinCleanProfileClauses(stageSlots.下装);
      const stageAcc = joinCleanProfileClauses(stageSlots.饰品);
      const stageOther = joinCleanProfileClauses(stageSlots.其他);

      // Detect whether this stage bullet is merely summarizing the character's ALREADY-detailed base appearanceSummary
      const topOverlap = stageTop && resolved.上装 ? _ksCharBigramOverlapRatio(stageTop, resolved.上装) : 0;
      const appOverlap = stageApp && resolved.外貌 ? _ksCharBigramOverlapRatio(stageApp, resolved.外貌) : 0;
      const isBaseSummaryEcho = (
        removedFlags.size === 0
        && ((topOverlap >= 0.48 && resolved.上装.length >= stageTop.length)
          || (appOverlap >= 0.48 && (!stageTop || topOverlap >= 0.35)))
      );

      if (!isBaseSummaryEcho) {
        const isSilhouetteOnly = Boolean(stageApp && /剪影/.test(stageApp));
        const isMajorOverhaul = isSilhouetteOnly || Boolean(stageApp && (stageTop || stageBot));

        if (stageApp && !inlineTagged.外貌) {
          const hasCoreFaceOrHair = /(?:发|发色|剪短|蓄起|剪影|波波头|马尾|面庞|眼眸|虹膜|眼瞳|蓝眸|红眼|竖瞳|枯瘦)/.test(stageApp);
          if ((!hasCoreFaceOrHair || stageApp.length < 12) && resolved.外貌) {
            const baseParts = _ksCharSplitTopLevel(resolved.外貌, /[；;]/);
            const nonConflicting = stageApp.length < 12
              ? baseParts.filter((p) => !/(?:卷发|长发|短发|波波头)/.test(p))
              : [baseParts[0] || ''];
            resolved.外貌 = joinCleanProfileClauses([stageApp, ...nonConflicting]);
          } else {
            resolved.外貌 = stageApp;
          }
        } else if (removedFlags.size > 0) {
          resolved.外貌 = _ksCharFilterRemovedClauses(resolved.外貌, removedFlags);
        }

        if (stageTop) {
          resolved.上装 = stageTop;
        } else if (isSilhouetteOnly) {
          resolved.上装 = '';
        }

        if (stageBot) {
          resolved.下装 = stageBot;
        } else if (isMajorOverhaul && !inlineTagged.下装) {
          resolved.下装 = '';
        }

        if (stageAcc) {
          resolved.饰品 = stageAcc;
        } else if (isMajorOverhaul && !inlineTagged.饰品) {
          resolved.饰品 = '';
        } else if (removedFlags.size > 0) {
          const filteredAcc = _ksCharFilterRemovedClauses(resolved.饰品, removedFlags);
          resolved.饰品 = removedFlags.has('mask')
            ? joinCleanProfileClauses(['摘下纯白微笑面具', filteredAcc])
            : filteredAcc;
        }

        if (stageOther) {
          resolved.其他 = stageOther;
        } else if (isMajorOverhaul && !inlineTagged.其他) {
          resolved.其他 = '';
        }
      }
    }

    if (formName === '摘面具' && resolved.饰品 && /(?:纯白(?:色|微笑)?面具)/.test(resolved.饰品) && !/摘下/.test(resolved.饰品)) {
      const strippedAcc = _ksCharFilterRemovedClauses(resolved.饰品, new Set(['mask']));
      resolved.饰品 = joinCleanProfileClauses(['摘下纯白微笑面具', strippedAcc]);
    }

    formAppearances[formName] = {
      外貌: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.外貌)),
      上装: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.上装)),
      下装: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.下装)),
      饰品: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.饰品)),
      其他: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.其他)),
    };
  }

  return formAppearances;
}

function _ksCharLookupFormEntry(mapObj, activeForm) {
  if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return null;
  const target = _ksCharSafeText(activeForm).trim();
  if (!target) return null;
  if (Object.prototype.hasOwnProperty.call(mapObj, target) && mapObj[target] && typeof mapObj[target] === 'object') {
    return mapObj[target];
  }
  const lower = target.toLowerCase();
  for (const [k, v] of Object.entries(mapObj)) {
    if (!v || typeof v !== 'object') continue;
    if (String(k).trim().toLowerCase() === lower) return v;
  }
  return null;
}

function _ksCharNormalizeSlotValue(val) {
  const cleaned = sanitizePlayerFacingProfileText(val);
  return _ksCharIsEmptyPlaceholder(cleaned) ? '' : cleaned;
}

function resolveCharacterFormAppearance(
  parsedOrProfile,
  activeForm = '',
  regFormOverrides = null,
  runtimeOverride = null,
) {
  const src = parsedOrProfile && typeof parsedOrProfile === 'object' ? parsedOrProfile : {};
  const summarySrc = src.appearanceSummary && typeof src.appearanceSummary === 'object'
    ? src.appearanceSummary
    : null;

  const base = {
    外貌: _ksCharNormalizeSlotValue(summarySrc?.外貌 ?? src.appearance ?? src.外貌 ?? ''),
    上装: _ksCharNormalizeSlotValue(summarySrc?.上装 ?? src.outfitTop ?? src.上装 ?? ''),
    下装: _ksCharNormalizeSlotValue(summarySrc?.下装 ?? src.outfitBottom ?? src.下装 ?? ''),
    饰品: _ksCharNormalizeSlotValue(summarySrc?.饰品 ?? src.outfitAccessory ?? src.饰品 ?? ''),
    其他: _ksCharNormalizeSlotValue(summarySrc?.其他 ?? src.outfitOther ?? src.其他 ?? ''),
  };

  const formKey = _ksCharSafeText(activeForm).trim();
  const parsedFormMap = src.formAppearances && typeof src.formAppearances === 'object'
    ? src.formAppearances
    : (src.primaryParsed?.formAppearances || src.detailParsed?.formAppearances || null);
  const parsedFormEntry = _ksCharLookupFormEntry(parsedFormMap, formKey);

  const resolved = { ...base };
  if (parsedFormEntry) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (Object.prototype.hasOwnProperty.call(parsedFormEntry, slot)) {
        resolved[slot] = _ksCharNormalizeSlotValue(parsedFormEntry[slot]);
      }
    }
  }

  const regEntry = _ksCharLookupFormEntry(regFormOverrides, formKey);
  if (regEntry) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (Object.prototype.hasOwnProperty.call(regEntry, slot)) {
        resolved[slot] = _ksCharNormalizeSlotValue(regEntry[slot]);
      } else if (slot === '其他') {
        resolved.其他 = '';
      }
    }
  }

  let isOverridden = false;
  if (runtimeOverride && typeof runtimeOverride === 'object' && !Array.isArray(runtimeOverride)) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (!Object.prototype.hasOwnProperty.call(runtimeOverride, slot)) continue;
      const rawVal = _ksCharSafeText(runtimeOverride[slot]).trim();
      if (!rawVal) continue;
      const cleanVal = _ksCharNormalizeSlotValue(rawVal);
      if (cleanVal) {
        resolved[slot] = cleanVal;
        isOverridden = true;
      }
    }
  }

  const hasSubItems = Boolean(resolved.上装 || resolved.下装 || resolved.饰品 || resolved.其他);
  let fallbackOutfit = '';
  if (!hasSubItems && !parsedFormEntry && !regEntry) {
    const rawOutfitLines = Array.isArray(src.sections?.服装)
      ? src.sections.服装
      : (Array.isArray(src.outfitLines) ? src.outfitLines : []);
    fallbackOutfit = joinCleanProfileClauses(rawOutfitLines);
  }

  return {
    外貌: resolved.外貌,
    上装: resolved.上装,
    下装: resolved.下装,
    饰品: resolved.饰品,
    其他: resolved.其他,
    hasSubItems,
    fallbackOutfit,
    isOverridden,
  };
}

function _ksCharBuildAbilitiesMap(sections) {
  const map = {};

  function addAbilityEntry(rawBullet, categoryPrefix = '') {
    const clean = sanitizePlayerFacingProfileText(rawBullet);
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name;
    let desc;
    if (colonIdx > 0 && colonIdx <= 32) {
      name = sanitizePlayerFacingProfileText(clean.slice(0, colonIdx));
      desc = sanitizePlayerFacingProfileText(clean.slice(colonIdx + 1));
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
    const fullDesc = sanitizePlayerFacingProfileText(
      categoryPrefix && name !== categoryPrefix
        ? `[${categoryPrefix}] ${desc || clean}`
        : (desc || clean),
    );
    map[key] = {
      说明: fullDesc,
      现实作用: sanitizePlayerFacingProfileText(desc || clean),
      使用条件: condMatch ? sanitizePlayerFacingProfileText(condMatch[1]) : '遵循当前世界规则与体能消耗',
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
          if (val) basicInfo[mappedKey] = sanitizePlayerFacingProfileText(val) || val;
        } else if (val) {
          const cleanExtVal = sanitizePlayerFacingProfileText(val);
          if (cleanExtVal) basicInfo.extensions[rawKey] = cleanExtVal;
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

  // Sanitize player-facing 外貌 / 服装 lines (preserving non-empty lore parens while stripping AI director meta-parens)
  sections.外貌 = sections.外貌
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));
  sections.服装 = sections.服装
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));

  const appearanceSummary = _ksCharBuildAppearanceSummary(sections);
  const formAppearances = _ksCharBuildFormAppearances(sections, stageDiff, forms, appearanceSummary);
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
    formAppearances,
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
    group.formAppearances = (
      group.detailParsed?.formAppearances && Object.keys(group.detailParsed.formAppearances).length > 0
        ? group.detailParsed.formAppearances
        : (group.briefParsed?.formAppearances || {})
    );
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

  const KS_PHONE_VERSION = '0.4.5';
  const VERSION = KS_PHONE_VERSION;
  const HOLD_CONFIRM_MS = 650;
  const LONG_PRESS_MS = 500;
  const LLM_TIMEOUT_MS = 35000;
  const STARRED_MEMORY_CAP = 8;
  const AUTO_MEMORY_CAP = 24;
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
  const LS_SAFE_MODE_KEY = 'kinder-surprise:safe-mode:v1';
  const IDB_NAME = 'ks_custom_visuals_db_v1';
  const IDB_STORE = 'images';
  const BUTTON_LABEL = '通讯终端';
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
      version: '0.4.5',
      worldbookName: 'KinderSurprise',
      namespace: 'ks',
      defaultWorldId: 'silver-palace',
      terminalTitleFallback: '通讯终端',
      gachaAppTitle: '跨界结缘',
      defaultCurrencyName: '货币',
      defaultGachaTokenName: '跨界信标',
      defaultMoney: 1500,
    },
    worlds: {
      'silver-palace': {
        id: 'silver-palace',
        name: '白银之城',
        shortName: '白银之城',
        version: '白银之城 / 公测 1.0',
        terminalTitle: '白银讯机',
        walletAppName: '爵区银库账簿',
        themeColor: '#94a3b8',
        accentColor: '#38bdf8',
        defaultChapter: 2,
        defaultLocation: { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' },
        defaultTime: '菲莉亚娜3年 · 秋 09:00',
        currency: {
          primaryName: '盎司',
          primarySymbol: 'Oz',
          primaryCreditRate: 1,
          specialCurrencies: [
            { id: 'cross_beacon', name: '跨界信标', creditRate: 1000, defaultAmount: 10 },
          ],
        },
        assetPageConfig: {
          title: '爵区地产、事务所与载具',
          subtitle: '白银城名下房产、商铺产业与液银座驾台账',
          categories: ['房产与事务所', '商铺与产业', '载具与股权'],
        },
        priceGuide: [
          { tier: '日常餐饮', item: '街头热饮与简餐', localPrice: '15~40 盎司', creditEstimate: '15~40 ◈', note: '莫格街与爵区平价餐馆' },
          { tier: '旅宿出行', item: '旅馆单晚 / 马车通行', localPrice: '80~220 盎司', creditEstimate: '80~220 ◈', note: '按区域安全度浮动' },
          { tier: '侦探补给', item: '照明与常规调查耗材', localPrice: '50~200 盎司', creditEstimate: '50~200 ◈', note: '液银灯油、卷宗与药膏' },
          { tier: '制式武装', item: '银工左轮 / 战术外套', localPrice: '600~2,500 盎司', creditEstimate: '600~2,500 ◈', note: '精工定制另计' },
          { tier: '载具大件', item: '液银摩托 / 私人马车', localPrice: '6,000~20,000 盎司', creditEstimate: '6,000~20,000 ◈', note: '含保养牌照' },
          { tier: '不动产业', item: '爵区事务所 / 商业铺面', localPrice: '45,000~180,000 盎司', creditEstimate: '45,000~180,000 ◈', note: '可产生周期经营收益' },
        ],
        characters: {
          'SP-CHAR-MUNIN-001': {
            id: 'SP-CHAR-MUNIN-001',
            worldId: 'silver-palace',
            name: '雾宁',
            displayName: '雾宁',
            codename: '侦探',
            gender: '女',
            wbProId: 220,
            wbLiteId: 221,
            forms: [],
            faction: '数探事务所',
            tier: 'T4 常规战斗级·中阶',
            initialAffection: 20,
            initialTrust: 30,
            avatarBg: '#64748b',
            monogram: '雾',
            greeting: '讯机线路已接通，白银城的线索已经整理完毕。',
          },
        },
        forumBoards: [
          {
            id: 'sp-morning-post',
            name: '白银晨报与爵区动态',
            desc: '白银城爵区动态与街巷传闻',
            starterPosts: [
              { id: 'sp-post-1', boardId: 'sp-morning-post', author: '白银晨报编辑部', authorId: '', title: '白银城爵区与莫格街秋日巡查简报', body: '各爵区液银灯塔已完成秋季巡检，莫格街商铺与事务所通行顺畅，请旅人留意晚间街区通告。', likes: 12, createdAt: '菲莉亚娜3年 · 秋 08:40' },
            ],
          },
        ],
        bountyPools: [
          { id: 'SP-BNT-001', title: '爵区液银信标核验', difficulty: '简单', reward: { money: 400, currencies: { cross_beacon: 1 } }, description: '协助数探事务所核对街区通讯信标并回报读数。' },
        ],
        crossWorldPool: {
          characters: [
            { id: 'SP-CW-CINDERELLA', charId: 'SP-CHAR-CINDERELLA-001', originWorldId: 'silver-palace', originWorldName: '白银之城', name: '厄什栗 · 灰姑娘', displayName: '厄什栗', rarity: 'SSR', type: 'character', multiForm: true, defaultForm: '厄什栗', forms: ['厄什栗', '灰姑娘'], faction: '数探事务所', description: '来自白银之城的跨界结缘探员。' },
          ],
          curios: [
            { id: 'SP-CURIO-LANTERN', originWorldId: 'silver-palace', originWorldName: '白银之城', name: '便携液银提灯', rarity: 'SR', type: 'equipment', slot: '装备', itemType: '饰品', quality: '精良', value: 500, quantity: 1, description: '以液银微光驱散迷雾的便携侦探提灯。' },
            { id: 'SP-CURIO-BADGE', originWorldId: 'silver-palace', originWorldName: '白银之城', name: '数探事务所备忘笺', rarity: 'R', type: 'item', slot: '背包', itemType: '补给', quality: '普通', value: 150, quantity: 2, description: '带有防伪暗纹的便携调查记事本。' },
          ],
        },
      },
      'eminence-in-shadow': {
        id: 'eminence-in-shadow',
        name: '想要成为影之实力者！',
        shortName: '影之实力者',
        version: '影之实力者 / LN V1–V6',
        terminalTitle: '四越讯网',
        walletAppName: '四越财账',
        themeColor: '#a855f7',
        accentColor: '#e11d48',
        defaultLocation: { id: 'EIS-LOC-001', name: '米德加尔王国-王都-魔剑士学园' },
        defaultTime: '0001-01-01 08:00',
        currency: {
          primaryName: '索尼',
          primarySymbol: 'ZN',
          primaryCreditRate: 0.05,
          specialCurrencies: [
            { id: 'cross_beacon', name: '跨界信标', creditRate: 1000, defaultAmount: 10 },
          ],
        },
        assetPageConfig: {
          title: '王都房产、四越商号与股权',
          subtitle: '米德加尔名下宅邸、商会分店与隐秘据点台账',
          categories: ['王都宅邸与据点', '商铺与四越份额', '马车与特殊资产'],
        },
        characters: {
          'EIS-CHAR-ALPHA-001': {
            id: 'EIS-CHAR-ALPHA-001',
            worldId: 'eminence-in-shadow',
            name: '阿尔法',
            displayName: '阿尔法',
            codename: '七影第一席',
            gender: '女',
            wbProId: 332,
            wbLiteId: 333,
            forms: [],
            faction: '暗影庭园',
            tier: 'T2 战略威慑级·中阶',
            initialAffection: 20,
            initialTrust: 30,
            avatarBg: '#7c3aed',
            monogram: '阿',
            greeting: '四越讯网加密信道已接通，随时可以汇报最新动向。',
          },
        },
        forumBoards: [
          {
            id: 'eis-capital-rumor',
            name: '王都传闻',
            desc: '米德加尔王都与四越商会公开情报',
            starterPosts: [
              { id: 'eis-post-1', boardId: 'eis-capital-rumor', author: '四越商会通告', authorId: '', title: '四越商会新一季新品上架米德加尔总店', body: '欢迎各位前往王都主街体验最新款便携工艺品与茶点。', likes: 15, createdAt: '0001-01-01 08:15' },
            ],
          },
        ],
        bountyPools: [
          { id: 'EIS-BNT-001', title: '王都外围魔力异常巡检', difficulty: '普通', reward: { money: 450, currencies: { cross_beacon: 1 } }, description: '协助四越商会外勤核查王都西门附近的魔力波动记录。' },
        ],
        crossWorldPool: {
          characters: [
            { id: 'EIS-CW-ALPHA', charId: 'EIS-CHAR-ALPHA-001', originWorldId: 'eminence-in-shadow', originWorldName: '想要成为影之实力者！', name: '阿尔法 · 七影第一席', displayName: '阿尔法', rarity: 'SSR', type: 'character', faction: '暗影庭园', description: '来自影之实力者世界的暗影庭园总指挥。' },
          ],
          curios: [
            { id: 'EIS-CURIO-SLIME', originWorldId: 'eminence-in-shadow', originWorldName: '想要成为影之实力者！', name: '高纯史莱姆武装囊', rarity: 'SR', type: 'equipment', slot: '装备', itemType: '武器', quality: '精良', value: 600, quantity: 1, description: '极高魔力传导率的黑色史莱姆通用武装模块。' },
            { id: 'EIS-CURIO-CHOCO', originWorldId: 'eminence-in-shadow', originWorldName: '想要成为影之实力者！', name: '四越商会特制礼盒', rarity: 'R', type: 'item', slot: '背包', itemType: '补给', quality: '普通', value: 180, quantity: 2, description: '米德加尔王都热销的四越精制可可与香茶礼盒。' },
          ],
        },
      },
    },
    affectionStages: FALLBACK_AFFECTION_STAGES,
    trustStages: FALLBACK_TRUST_STAGES,
    desireStages: FALLBACK_DESIRE_STAGES,
  });

  function isAuthoritativeRegistry(cand) {
    if (!cand || typeof cand !== 'object') return false;
    const list = cand.worldList || cand.KS_WORLD_LIST;
    if (Array.isArray(list) && list.length > 0) return true;
    const worlds = cand.worlds || cand.KS_WORLDS;
    if (worlds && typeof worlds === 'object' && !Array.isArray(worlds) && Object.keys(worlds).length > 0) return true;
    return false;
  }

  function hasAuthoritativeRegistry() {
    return isAuthoritativeRegistry(HOST.__KS_REGISTRY__)
      || isAuthoritativeRegistry(globalThis.__KS_REGISTRY__)
      || (typeof KS_REGISTRY !== 'undefined' && isAuthoritativeRegistry(KS_REGISTRY));
  }

  function getRegistry() {
    if (isAuthoritativeRegistry(HOST.__KS_REGISTRY__)) return HOST.__KS_REGISTRY__;
    if (isAuthoritativeRegistry(globalThis.__KS_REGISTRY__)) return globalThis.__KS_REGISTRY__;
    if (typeof KS_REGISTRY !== 'undefined' && isAuthoritativeRegistry(KS_REGISTRY)) return KS_REGISTRY;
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
        chars.forEach(c => { if (c?.id && !out[c.id]) out[c.id] = { workId: w.id, worldId: c.worldId || w.id, ...c }; });
      } else if (chars && typeof chars === 'object') {
        Object.entries(chars).forEach(([k, v]) => {
          if (v && typeof v === 'object' && !out[v.id || k]) {
            out[v.id || k] = { id: v.id || k, workId: w.id, worldId: v.worldId || w.id, ...v };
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
    return '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：通过通讯终端完成初次联络并建立合作意向。';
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
    { id: 'wallet', name: '钱包与账单', short: '钱包', icon: '◈', iconType: 'wallet-svg', color: '#eab308', defaultPage: 0 },
    { id: 'forum', name: '社区论坛', short: '论坛', icon: '🌐', color: '#a78bfa', defaultPage: 0 },
    { id: 'bounty', name: '委托板', short: '委托', icon: '📋', color: '#f59e0b', defaultPage: 0 },
    { id: 'gacha', name: '跨界结缘', short: '结缘', icon: '✦', color: '#f472b6', defaultPage: 0 },
    { id: 'wallpaper', name: '壁纸与桌面', short: '壁纸', icon: '🎨', color: '#2dd4bf', defaultPage: 0 },
    { id: 'settings', name: '终端设置', short: '设置', icon: '⚙️', color: '#94a3b8', defaultPage: 0 },
  ]);

  function createWalletSvgIcon(size = 22) {
    const px = Math.max(12, Math.round(Number(size) || 22));
    if (!DOC || typeof DOC.createElementNS !== 'function') {
      return h('span', { text: '◈', style: { color: '#facc15', fontWeight: '700', fontSize: `${px}px` } });
    }
    const NS = 'http://www.w3.org/2000/svg';
    const svg = DOC.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(px));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ks-p-svg-icon');
    const addNode = (tag, attrs) => {
      const el = DOC.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    };
    addNode('rect', { x: 2.5, y: 5, width: 19, height: 14, rx: 3 });
    addNode('path', { d: 'M15.5 10h6v4h-6a2 2 0 0 1 0-4z' });
    addNode('polygon', { points: '8.5,9.2 11.2,12 8.5,14.8 5.8,12', fill: 'currentColor', stroke: 'none' });
    return svg;
  }

  // Strict CSS url() sanitizer for local IDB wallpapers (blocks quotes, parens, backslashes, whitespace, javascript:, external http)
  function sanitizeImageUrl(raw) {
    const s = safeText(raw).trim();
    if (!s) return '';
    if (/["'()\\\s\r\n<>]/.test(s)) return '';
    if (/^(?:javascript|vbscript|file):/i.test(s)) return '';
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    if (/^blob:[a-zA-Z0-9:/._-]+$/i.test(s)) return s;
    return '';
  }

  function getApprovedMediaOrigins() {
    const origins = [];
    if (typeof KS_MEDIA_PRIMARY_ORIGIN === 'string' && KS_MEDIA_PRIMARY_ORIGIN) origins.push(KS_MEDIA_PRIMARY_ORIGIN);
    if (typeof KS_MEDIA_FALLBACK_ORIGIN === 'string' && KS_MEDIA_FALLBACK_ORIGIN) origins.push(KS_MEDIA_FALLBACK_ORIGIN);
    const mh = getRegistry()?.mediaHosts;
    if (mh?.primary) origins.push(String(mh.primary));
    if (mh?.fallback) origins.push(String(mh.fallback));
    return [...new Set(origins.map(o => o.replace(/\/+$/, '')).filter(Boolean))];
  }

  // Approved dual-domain portrait/media URL sanitizer (SSOT origins from media-helper / KS_REGISTRY.mediaHosts)
  function sanitizePortraitUrl(raw) {
    const s = safeText(raw).trim();
    if (!s) return '';
    if (/["'()\\\s\r\n<>]/.test(s)) return '';
    const origins = getApprovedMediaOrigins();
    for (let i = 0; i < origins.length; i += 1) {
      const prefix = `${origins[i]}/i/`;
      if (s.startsWith(prefix) && /^[A-Za-z0-9._-]+$/.test(s.slice(prefix.length))) {
        return s;
      }
    }
    return sanitizeImageUrl(s);
  }

  function lookupFormMediaUrl(map, formName) {
    if (!map || typeof map !== 'object') return '';
    const key = safeText(formName).trim();
    if (!key) return '';
    if (typeof map[key] === 'string' && map[key].trim()) return map[key].trim();
    const norm = key.toLowerCase().replace(/[\s·•・\-_/()（）]+/g, '');
    for (const [k, v] of Object.entries(map)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      const kNorm = safeText(k).trim().toLowerCase().replace(/[\s·•・\-_/()（）]+/g, '');
      if (kNorm && kNorm === norm) return v.trim();
    }
    return '';
  }

  function toSafeCssBgUrl(raw) {
    const clean = sanitizePortraitUrl(raw);
    if (!clean || /["'()\\\s<>{}`\u0000-\u001f\u007f]/.test(clean)) return '';
    return `url("${clean}")`;
  }

  function resolveSafeFormForMedia(charOrId, formName = '', stat = null) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const regChar = charId ? getRegCharactersMap()[charId] : null;
    const requested = safeText(formName || (isObj ? (charOrId.currentForm || charOrId.defaultForm) : '')).trim();
    if (!regChar) return requested;
    const liveStat = stat || getLiveStatData();
    if (isFreeModeActive(liveStat)) {
      return requested || safeText(regChar.defaultForm || '').trim();
    }
    const unlockMap = regChar.formUnlockChapters && typeof regChar.formUnlockChapters === 'object'
      ? regChar.formUnlockChapters
      : null;
    const chNum = getCurrentChapterNum(liveStat);
    const isLockedByChapter = f => {
      if (!f || !unlockMap) return false;
      const req = Number(unlockMap[f]);
      return Number.isFinite(req) && req > chNum;
    };
    const mvuForms = Array.isArray(liveStat?.角色状态?.[charId]?.可用形态)
      ? liveStat.角色状态[charId].可用形态.map(f => safeText(f).trim()).filter(f => f && !isLockedByChapter(f))
      : [];
    const unlockedForms = getUnlockedFormsForChar(regChar, liveStat, '');
    const allowedSet = new Set([...unlockedForms, ...mvuForms]);
    if (requested && !isLockedByChapter(requested)) {
      if (!allowedSet.size || allowedSet.has(requested)) return requested;
    }
    const chDefaultMap = regChar.defaultFormByChapter && typeof regChar.defaultFormByChapter === 'object'
      ? regChar.defaultFormByChapter
      : null;
    const chDefaultRaw = chDefaultMap ? safeText(chDefaultMap[chNum] || chDefaultMap[String(chNum)] || '').trim() : '';
    const safeChDefault = chDefaultRaw && !isLockedByChapter(chDefaultRaw) && (!allowedSet.size || allowedSet.has(chDefaultRaw))
      ? chDefaultRaw
      : '';
    const safeDefault = !isLockedByChapter(regChar.defaultForm) ? safeText(regChar.defaultForm || '').trim() : '';
    return safeText(safeChDefault || unlockedForms[0] || safeDefault || '').trim();
  }

  function resolvePortraitKind(charOrId) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const regChar = charId ? getRegCharactersMap()[charId] : null;
    const explicit = safeText((isObj ? charOrId.portraitKind : '') || regChar?.portraitKind || '').trim();
    if (explicit === 'standing' || explicit === 'headshot' || explicit === 'splash') return explicit;
    const crop = resolveAvatarCropMode(charId, isObj ? (charOrId.avatarCrop || '') : '');
    if (crop === 'splash') return 'splash';
    if (crop === 'fullbody') return 'standing';
    return 'headshot';
  }

  function resolveDualDomainAvatarUrl(charOrId, formName = '', stat = null) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const regChar = charId ? getRegCharactersMap()[charId] : null;
    const activeForm = resolveSafeFormForMedia(charOrId, formName, stat);
    const customAvt = isObj && charOrId.customAvatar ? sanitizePortraitUrl(charOrId.customAvatar) : '';
    if (customAvt) return customAvt;
    const formAvt = (activeForm && isObj && lookupFormMediaUrl(charOrId.formAvatars, activeForm))
      || (activeForm && lookupFormMediaUrl(regChar?.formAvatars, activeForm))
      || '';
    const cleanFormAvt = sanitizePortraitUrl(formAvt);
    if (cleanFormAvt) return cleanFormAvt;
    if (activeForm) {
      const formPortraitHit = (isObj && lookupFormMediaUrl(charOrId.formPortraits, activeForm))
        || lookupFormMediaUrl(regChar?.formPortraits, activeForm)
        || '';
      const cleanFormPortrait = sanitizePortraitUrl(formPortraitHit);
      const regDefForm = safeText(regChar?.defaultForm || '').trim();
      const baseAvatarSameAsPortrait = !regChar?.avatarUrl || regChar.avatarUrl === regChar.portraitUrl;
      if (cleanFormPortrait && (baseAvatarSameAsPortrait || (regDefForm && activeForm !== regDefForm))) {
        return cleanFormPortrait;
      }
    }
    const direct = (isObj && charOrId.avatarUrl)
      || regChar?.avatarUrl
      || '';
    const sanitized = sanitizePortraitUrl(direct);
    if (sanitized) return sanitized;
    return resolveDualDomainPortraitUrl(charOrId, activeForm, stat);
  }

  function resolveDualDomainPortraitUrl(charOrId, formName = '', stat = null) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const regChar = charId ? getRegCharactersMap()[charId] : null;
    const activeForm = resolveSafeFormForMedia(charOrId, formName, stat);
    const direct = (activeForm && isObj && lookupFormMediaUrl(charOrId.formPortraits, activeForm))
      || (activeForm && lookupFormMediaUrl(regChar?.formPortraits, activeForm))
      || (isObj && charOrId.portraitUrl)
      || regChar?.portraitUrl
      || '';
    const sanitizedDirect = sanitizePortraitUrl(direct);
    if (sanitizedDirect) return sanitizedDirect;
    const reg = getRegistry();
    if (charId && typeof getCharacterPortraitUrl === 'function') {
      try {
        const hit = sanitizePortraitUrl(getCharacterPortraitUrl(charId, activeForm, reg));
        if (hit) return hit;
      } catch {}
    }
    return sanitizePortraitUrl((isObj && (charOrId.customAvatar || charOrId.avatarUrl)) || regChar?.avatarUrl || '');
  }

  function resolveDualDomainWidePortraitUrl(charOrId, formName = '', stat = null) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const regChar = charId ? getRegCharactersMap()[charId] : null;
    const activeForm = resolveSafeFormForMedia(charOrId, formName, stat);
    const objWideMap = isObj && charOrId.formPortraitsWide && typeof charOrId.formPortraitsWide === 'object'
      ? charOrId.formPortraitsWide
      : null;
    const regWideMap = regChar?.formPortraitsWide && typeof regChar.formPortraitsWide === 'object'
      ? regChar.formPortraitsWide
      : null;
    const hasExplicitFormWideMap = Boolean(
      (objWideMap && Object.keys(objWideMap).length > 0)
      || (regWideMap && Object.keys(regWideMap).length > 0),
    );

    if (activeForm) {
      const formWideHit = lookupFormMediaUrl(objWideMap, activeForm) || lookupFormMediaUrl(regWideMap, activeForm);
      const cleanFormWide = sanitizePortraitUrl(formWideHit);
      if (cleanFormWide) return cleanFormWide;
      if (hasExplicitFormWideMap) {
        const hasExplicitEmpty = Boolean(
          (objWideMap && Object.prototype.hasOwnProperty.call(objWideMap, activeForm) && !safeText(objWideMap[activeForm]).trim())
          || (regWideMap && Object.prototype.hasOwnProperty.call(regWideMap, activeForm) && !safeText(regWideMap[activeForm]).trim()),
        );
        const activeVertical = (isObj && lookupFormMediaUrl(charOrId.formPortraits, activeForm))
          || lookupFormMediaUrl(regChar?.formPortraits, activeForm)
          || '';
        const defaultVertical = safeText((isObj ? charOrId.portraitUrl : '') || regChar?.portraitUrl || '').trim();
        const activeFormDiffersFromDefault = Boolean(activeVertical && defaultVertical && activeVertical !== defaultVertical);
        const regDefaultForm = safeText(regChar?.defaultForm || '').trim();
        if (hasExplicitEmpty || activeFormDiffersFromDefault || (regDefaultForm && activeForm !== regDefaultForm)) {
          return '';
        }
      }
    }

    const reg = getRegistry();
    if (charId && typeof getCharacterWidePortraitUrl === 'function') {
      try {
        const helperWide = sanitizePortraitUrl(getCharacterWidePortraitUrl(charId, activeForm, reg));
        if (helperWide) return helperWide;
      } catch {}
    }

    return sanitizePortraitUrl((isObj && charOrId.portraitWideUrl) || regChar?.portraitWideUrl || '');
  }

  function getPreferredLightboxVariant(wideUrl = '', verticalUrl = '') {
    const cleanWide = sanitizePortraitUrl(wideUrl);
    const cleanVert = sanitizePortraitUrl(verticalUrl);
    if (cleanWide && !cleanVert) return 'wide';
    if (!cleanWide || cleanWide === cleanVert) return 'vertical';
    const vw = Number(HOST?.innerWidth || DOC?.documentElement?.clientWidth || 0);
    const vh = Number(HOST?.innerHeight || DOC?.documentElement?.clientHeight || 0);
    if (vw > 0 && (vw <= 640 || (vh > 0 && vh > vw))) return 'vertical';
    return vw >= 720 ? 'wide' : 'vertical';
  }

  function extractVariantId(input) {
    if (input && typeof input === 'object') {
      return safeText(input.id || input.variantId || '').trim();
    }
    return safeText(input).trim();
  }

  function formatShortVariantLabel(rawLabel, displayName = '', variant = null) {
    const original = safeText(rawLabel).trim();
    if (!original) return '';
    if (variant?.isDefault || variant?.id === 'default' || original === '默认常服') return original;
    let out = original;
    const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regChar = variant?.charId ? getRegCharactersMap()[variant.charId] : null;
    const nameCandidates = [];
    const addName = n => {
      const clean = safeText(n).trim();
      if (clean && clean.length >= 2 && !nameCandidates.includes(clean)) nameCandidates.push(clean);
    };
    addName(displayName);
    if (regChar) {
      addName(regChar.displayName);
      addName(regChar.name);
      addName(regChar.openingDisplayName);
      if (Array.isArray(regChar.aliases)) regChar.aliases.forEach(addName);
    }
    if (safeText(displayName).includes('管理员') || safeText(original).startsWith('女管理员')) {
      addName('女管理员');
      addName('管理员');
    }
    nameCandidates.sort((a, b) => b.length - a.length);
    for (const nm of nameCandidates) {
      const re = new RegExp(`^${escapeRe(nm)}(?:\\s*[（(][^）)]{1,14}[）)])?\\s*[·•・\\-—/:：]\\s*`);
      if (re.test(out)) {
        out = out.replace(re, '').trim();
        break;
      }
    }
    if (out === original) {
      out = out.replace(/^[^·•・\-—/:：\s]{2,10}(?:\s*[（(][^）)]{1,10}[）)])?\s*[·•・]\s*/, '').trim();
    }
    out = out
      .replace(/^(?:(?:戴|摘)(?:假)?面具?\s*[·•・\-—/:：\s]*)/, '')
      .replace(/(?:浴后)(?:戴|摘)(?:假)?面具?/, '$1')
      .replace(/\s*[（(](?:戴|摘)?(?:假)?面具?[）)]\s*$/, '')
      .trim();
    return out || original;
  }

  const INTIMATE_VARIANT_GROUPS = new Set([
    'intimate_preview',
    'intimate_s1',
    'intimate_s2',
    'intimate_s3',
  ]);
  const variantLockMap = Object.create(null);

  function isVariantEntrySafe(item) {
    if (!item || typeof item !== 'object') return false;
    if (item.safe === false) return false;
    if (INTIMATE_VARIANT_GROUPS.has(safeText(item.group).trim())) return false;
    return true;
  }

  function isMultiFormCharacter(charId) {
    const id = safeText(charId).trim();
    const regChar = id ? getRegCharactersMap()[id] : null;
    return Boolean(
      regChar?.multiForm
      || (Array.isArray(regChar?.forms) && regChar.forms.length > 1)
      || (regChar?.formPortraits && Object.keys(regChar.formPortraits).length > 1),
    );
  }

  function makeVariantLockKey(charId, formName = '') {
    const cid = safeText(resolveChatId()).trim() || 'default';
    const id = safeText(charId).trim();
    const fk = isMultiFormCharacter(id) ? safeText(formName).trim() : '';
    return `${cid}::${id}::${fk}`;
  }

  function clearAllVariantLocks() {
    Object.keys(variantLockMap).forEach(k => { delete variantLockMap[k]; });
  }

  function clearCharVariantLocks(charId) {
    const id = safeText(charId).trim();
    if (!id) return;
    const token = `::${id}::`;
    Object.keys(variantLockMap).forEach(k => {
      if (k.includes(token)) delete variantLockMap[k];
    });
  }

  function parseSafeModeStorageValue(raw) {
    if (raw === true || raw === 1) return true;
    if (raw === false || raw === 0) return false;
    const s = safeText(raw).trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'on' || s === 'yes';
  }

  function readSafeMode() {
    try {
      const cb = consoleBridge();
      if (cb && typeof cb.getSafeMode === 'function') {
        return Boolean(cb.getSafeMode());
      }
    } catch {}
    try {
      const ls = HOST.localStorage || globalThis.localStorage;
      if (ls && typeof ls.getItem === 'function') {
        const stored = ls.getItem(LS_SAFE_MODE_KEY);
        if (stored !== null && stored !== undefined) {
          return parseSafeModeStorageValue(stored);
        }
      }
    } catch {}
    return false;
  }

  function dispatchPhoneHostEvent(name, detail = {}) {
    const targets = [];
    if (HOST && typeof HOST.dispatchEvent === 'function') targets.push(HOST);
    if (DOC && DOC !== HOST && DOC !== HOST.document && typeof DOC.dispatchEvent === 'function') targets.push(DOC);
    targets.forEach(t => {
      try {
        if (typeof HOST.CustomEvent === 'function') {
          t.dispatchEvent(new HOST.CustomEvent(name, { detail }));
        } else if (typeof CustomEvent === 'function') {
          t.dispatchEvent(new CustomEvent(name, { detail }));
        } else {
          t.dispatchEvent({ type: name, detail });
        }
      } catch {}
    });
  }

  function getSafeVariantCatalog(charOrId, formName = '', stat = null, opts = {}) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    if (!charId) return [];
    const liveStat = stat || getLiveStatData();
    const safeForm = resolveSafeFormForMedia(charOrId, formName, liveStat);
    const safeMode = typeof opts.safeMode === 'boolean' ? opts.safeMode : readSafeMode();
    const includeDefault = opts.includeDefault !== false;
    const reg = getRegistry();

    let rawList = [];
    if (typeof getCharacterVariantCatalog === 'function') {
      try {
        const res = getCharacterVariantCatalog(charId, safeForm, { safeMode, includeDefault }, reg);
        if (Array.isArray(res)) rawList = res;
      } catch {}
    }

    const baseV = resolveDualDomainPortraitUrl(charOrId, safeForm, liveStat);
    const baseH = resolveDualDomainWidePortraitUrl(charOrId, safeForm, liveStat);

    const out = [];
    const seen = new Set();
    rawList.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const id = safeText(item.id).trim();
      if (!id || seen.has(id)) return;
      const safe = isVariantEntrySafe(item);
      if (safeMode && !safe) return;
      const isDef = Boolean(item.isDefault || id === 'default');
      const vUrl = sanitizePortraitUrl(item.v || (isDef ? baseV : ''));
      const hUrl = sanitizePortraitUrl(item.h || (isDef ? baseH : ''));
      if (!vUrl && !hUrl && !isDef) return;
      seen.add(id);
      out.push({
        id,
        key: safeText(item.key || id).trim(),
        label: safeText(item.label || (isDef ? '默认常服' : id)).trim(),
        group: safeText(item.group || (isDef ? 'base' : 'wardrobe')).trim(),
        safe,
        masked: item.masked === true,
        formScope: safeText(item.formScope || safeForm).trim(),
        pairKey: safeText(item.pairKey || '').trim(),
        v: vUrl,
        h: hUrl,
        isDefault: isDef,
      });
    });

    if (includeDefault && !out.length && (baseV || baseH)) {
      out.push({
        id: 'default',
        key: 'base',
        label: '默认常服',
        group: 'base',
        safe: true,
        masked: false,
        formScope: safeForm,
        pairKey: '',
        v: baseV,
        h: baseH,
        isDefault: true,
      });
    }
    return out;
  }

  function purgeUnsafeVariantLocks(stat = null) {
    const liveStat = stat || getLiveStatData();
    Object.entries(variantLockMap).forEach(([lockKey, varId]) => {
      const parts = lockKey.split('::');
      const charId = parts[1] || '';
      const formName = parts.slice(2).join('::');
      if (!charId || !varId) {
        delete variantLockMap[lockKey];
        return;
      }
      const safeCat = getSafeVariantCatalog(charId, formName, liveStat, { safeMode: true, includeDefault: true });
      if (!safeCat.some(v => v.id === varId && isVariantEntrySafe(v))) {
        delete variantLockMap[lockKey];
      }
    });
  }

  function resolveActiveContactVariant(charOrId, formName = '', stat = null, opts = {}) {
    const isObj = charOrId && typeof charOrId === 'object';
    const charId = safeText(isObj ? (charOrId.charId || charOrId.id) : charOrId).trim();
    const liveStat = stat || getLiveStatData();
    const safeForm = resolveSafeFormForMedia(charOrId, formName, liveStat);
    const safeMode = typeof opts.safeMode === 'boolean' ? opts.safeMode : readSafeMode();
    const catalog = getSafeVariantCatalog(charOrId, safeForm, liveStat, { safeMode, includeDefault: true });
    if (!catalog.length) {
      return {
        catalog: [],
        activeVariant: null,
        activeVariantId: 'default',
        safeForm,
        safeMode,
        isManual: false,
        hasMaskToggle: false,
      };
    }

    const lockKey = makeVariantLockKey(charId, safeForm);
    let candidateId = '';
    let isManual = false;

    const localManualId = safeText(variantLockMap[lockKey] || '').trim();
    if (localManualId) {
      if (catalog.some(v => v.id === localManualId)) {
        candidateId = localManualId;
        isManual = true;
      } else {
        delete variantLockMap[lockKey];
      }
    }

    if (!candidateId) {
      try {
        const cb = consoleBridge();
        let consoleVarId = '';
        const mvuForm = safeText(liveStat?.角色状态?.[charId]?.当前形态 || '').trim();
        if (cb && typeof cb.resolveCharacterActiveVariant === 'function') {
          const candidateForms = [];
          const rawCandidates = (safeForm && isMultiFormCharacter(charId))
            ? [safeForm]
            : [safeForm, mvuForm, ''];
          rawCandidates.forEach(f => {
            const key = safeText(f || '').trim();
            if (!candidateForms.includes(key)) candidateForms.push(key);
          });
          for (const fArg of candidateForms) {
            const cRes = cb.resolveCharacterActiveVariant(charId, null, fArg, liveStat);
            if (cRes && cRes.isManualLocked === true && cRes.activeVariant?.id) {
              consoleVarId = safeText(cRes.activeVariant.id).trim();
              break;
            }
          }
        } else if (typeof cb?.getActiveVariantId === 'function') {
          consoleVarId = safeText(cb.getActiveVariantId(charId, safeForm || mvuForm)).trim();
        } else if (typeof cb?.getSelectedVariantId === 'function') {
          consoleVarId = safeText(cb.getSelectedVariantId(charId, safeForm || mvuForm)).trim();
        }
        if (consoleVarId && catalog.some(v => v.id === consoleVarId)) {
          candidateId = consoleVarId;
          isManual = true;
        }
      } catch {}
    }

    if (!candidateId && typeof resolveAutoVariantId === 'function') {
      try {
        const roleState = liveStat?.角色状态?.[charId] || {};
        const worldState = liveStat?.世界 || {};
        const autoId = safeText(resolveAutoVariantId(charId, roleState, worldState, catalog, {
          safeMode,
          plotState: liveStat?.剧情状态 || null,
        })).trim();
        if (autoId && catalog.some(v => v.id === autoId)) {
          candidateId = autoId;
        }
      } catch {}
    }

    const activeVariant = catalog.find(v => v.id === candidateId)
      || catalog.find(v => v.isDefault || v.id === 'default')
      || catalog[0];
    const hasMaskToggle = catalog.some(v => v.masked === true) && catalog.length >= 2;
    return {
      catalog,
      activeVariant,
      activeVariantId: activeVariant.id,
      safeForm,
      safeMode,
      isManual,
      hasMaskToggle,
    };
  }

  function syncOpenLightboxToSafeCatalog(stat = null) {
    if (!uiState.portraitLightbox || !uiState.portraitLightbox.charId) return;
    const lb = uiState.portraitLightbox;
    const liveStat = stat || getLiveStatData();
    const info = resolveActiveContactVariant(lb.charId, lb.formName || '', liveStat);
    if (!info.catalog.length) return;
    const matched = info.catalog.find(v => v.id === lb.activeVariantId) || info.activeVariant || info.catalog[0];
    if (!matched) return;
    lb.activeVariantId = matched.id;
    lb.wideUrl = sanitizePortraitUrl(matched.h || '');
    lb.verticalUrl = sanitizePortraitUrl(matched.v || '');
    const pref = lb.activeVariant === 'wide' || lb.activeVariant === 'vertical'
      ? lb.activeVariant
      : getPreferredLightboxVariant(lb.wideUrl, lb.verticalUrl);
    if (pref === 'wide' && lb.wideUrl) {
      lb.activeVariant = 'wide';
      lb.url = lb.wideUrl;
    } else if (lb.verticalUrl) {
      lb.activeVariant = 'vertical';
      lb.url = lb.verticalUrl;
    } else if (lb.wideUrl) {
      lb.activeVariant = 'wide';
      lb.url = lb.wideUrl;
    }
  }

  let syncingSafeModeFlag = false;
  function setSafeMode(nextValue, { fromExternal = false } = {}) {
    const enabled = Boolean(nextValue);
    if (!fromExternal) {
      try {
        const ls = HOST.localStorage || globalThis.localStorage;
        if (ls && typeof ls.setItem === 'function') {
          ls.setItem(LS_SAFE_MODE_KEY, enabled ? 'true' : 'false');
        }
      } catch {}
    }
    if (!fromExternal && !syncingSafeModeFlag) {
      syncingSafeModeFlag = true;
      try {
        const cb = consoleBridge();
        if (cb && typeof cb.setSafeMode === 'function') {
          cb.setSafeMode(enabled);
        }
      } catch {} finally {
        syncingSafeModeFlag = false;
      }
    }
    if (enabled) {
      purgeUnsafeVariantLocks();
    }
    if (typeof uiState === 'object' && uiState) {
      syncOpenLightboxToSafeCatalog();
    }
    if (!fromExternal) {
      dispatchPhoneHostEvent('ks:safe-mode-changed', { safeMode: enabled, enabled, source: 'phone' });
    }
    if (typeof uiState === 'object' && uiState?.open) {
      renderPhone();
    }
    return enabled;
  }

  function toggleSafeMode() {
    return setSafeMode(!readSafeMode());
  }

  function selectContactVariant(charId, formName = '', variantId = '', { stat = null, notifyConsole = true } = {}) {
    const id = safeText(charId).trim();
    if (!id) return { ok: false, error: '无效角色 ID' };
    const liveStat = stat || getLiveStatData();
    const safeForm = resolveSafeFormForMedia(id, formName, liveStat);
    const safeMode = readSafeMode();
    const catalog = getSafeVariantCatalog(id, safeForm, liveStat, { safeMode, includeDefault: true });
    const lockKey = makeVariantLockKey(id, safeForm);
    const wantedId = extractVariantId(variantId);
    const mvuForm = safeText(liveStat?.角色状态?.[id]?.当前形态 || '').trim();
    const consoleForm = safeForm || mvuForm;

    if (!wantedId) {
      if (isMultiFormCharacter(id)) {
        delete variantLockMap[lockKey];
      } else {
        clearCharVariantLocks(id);
      }
      if (notifyConsole) {
        try {
          const cb = consoleBridge();
          if (cb && typeof cb.resetCharacterVariantAuto === 'function') {
            cb.resetCharacterVariantAuto(id, consoleForm, { source: 'phone', silent: true });
          }
        } catch {}
      }
      const info = resolveActiveContactVariant(id, safeForm, liveStat);
      if (uiState.portraitLightbox && uiState.portraitLightbox.charId === id) {
        uiState.portraitLightbox.activeVariantId = info.activeVariantId;
        syncOpenLightboxToSafeCatalog(liveStat);
      }
      if (notifyConsole) {
        dispatchPhoneHostEvent('ks:variant-changed', { charId: id, formName: consoleForm, variantId: '', resetAuto: true, manual: false, source: 'phone' });
      }
      if (uiState.open) renderPhone();
      return { ok: true, variantId: info.activeVariantId, isManual: false, variant: info.activeVariant };
    }

    const picked = catalog.find(v => v.id === wantedId);
    if (!picked) {
      return { ok: false, error: safeMode ? '安全模式下禁止切换至私密立绘' : '未找到目标立绘变体' };
    }
    variantLockMap[lockKey] = picked.id;
    if (uiState.portraitLightbox && uiState.portraitLightbox.charId === id) {
      uiState.portraitLightbox.activeVariantId = picked.id;
      syncOpenLightboxToSafeCatalog(liveStat);
    }
    if (notifyConsole) {
      try {
        const cb = consoleBridge();
        if (cb && typeof cb.selectCharacterVariant === 'function') {
          cb.selectCharacterVariant(id, picked.id, { formName: consoleForm, manual: true, silent: true, source: 'phone' });
        } else if (cb && typeof cb.setCharacterVariant === 'function') {
          cb.setCharacterVariant(id, picked.id, consoleForm);
        }
      } catch {}
      dispatchPhoneHostEvent('ks:variant-changed', { charId: id, formName: consoleForm, variantId: picked.id, manual: true, source: 'phone' });
    }
    if (uiState.open) renderPhone();
    return { ok: true, variantId: picked.id, isManual: true, variant: picked };
  }

  function toggleContactVariantMask(charId, formName = '', currentVariantOrId = null, stat = null) {
    const id = safeText(charId).trim();
    if (!id) return { ok: false, error: '无效角色 ID' };
    const liveStat = stat || getLiveStatData();
    const info = resolveActiveContactVariant(id, formName, liveStat);
    if (!info.catalog.length || !info.hasMaskToggle) {
      return { ok: false, error: '当前角色不支持面具切换' };
    }
    const cur = currentVariantOrId
      ? (typeof currentVariantOrId === 'string'
        ? (info.catalog.find(v => v.id === currentVariantOrId) || info.activeVariant)
        : currentVariantOrId)
      : info.activeVariant;
    const targetMasked = !Boolean(cur?.masked);
    let nextVar = null;
    if (typeof resolveMaskToggledVariant === 'function') {
      try {
        nextVar = resolveMaskToggledVariant(cur, targetMasked, info.catalog);
      } catch {}
    }
    if (!nextVar) {
      nextVar = info.catalog.find(v => Boolean(v.masked) === targetMasked) || info.catalog[0];
    }
    if (!nextVar || !nextVar.id) return { ok: false, error: '未找到对应面具态立绘' };
    return selectContactVariant(id, info.safeForm, nextVar.id, { stat: liveStat });
  }

  const renderMediaCleanups = [];
  function flushRenderMediaCleanups() {
    while (renderMediaCleanups.length) {
      try { renderMediaCleanups.pop()?.(); } catch {}
    }
  }

  function resolveAvatarCropMode(charId, explicitCrop = '') {
    if (explicitCrop === 'splash' || explicitCrop === 'fullbody' || explicitCrop === 'headshot') return explicitCrop;
    const id = safeText(charId).trim();
    const regChar = id ? getRegCharactersMap()[id] : null;
    if (regChar?.avatarCrop === 'splash' || regChar?.avatarCrop === 'fullbody' || regChar?.avatarCrop === 'headshot') {
      return regChar.avatarCrop;
    }
    if (id && typeof getCharacterAvatarCrop === 'function') {
      try {
        const mode = getCharacterAvatarCrop(id, getRegistry());
        if (mode === 'splash' || mode === 'fullbody' || mode === 'headshot') return mode;
      } catch {}
    }
    return 'headshot';
  }

  function isFreeModeActive(stat = null) {
    const s = stat || getLiveStatData();
    return Boolean(s?.控制?.自由模式 === true || safeText(s?.世界?.模式).trim() === '自由');
  }

  function getCurrentChapterNum(stat = null) {
    const s = stat || getLiveStatData();
    const raw = Number(s?.世界?.章节号);
    if (Number.isFinite(raw) && Math.trunc(raw) > 0) return Math.trunc(raw);
    const w = getActiveWorld(s);
    const defCh = Math.trunc(Number(w?.defaultChapter) || 1);
    return defCh > 0 ? defCh : 1;
  }

  function sanitizePlayerFacingText(raw) {
    const s = safeText(raw).trim();
    if (!s) return '';
    const worldIds = Object.keys(getRegWorldsMap());
    let cleaned = s
      .replace(/(?:详略配对|单详条目|多马甲|5★限定|5★|4★|前瞻席位|Route\s*A)/gi, '');
    if (worldIds.length) {
      const escapedIds = worldIds.map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      cleaned = cleaned.replace(new RegExp(`\\((?:${escapedIds})\\)`, 'gi'), '');
    }
    cleaned = cleaned
      .replace(/[｜|、，,·\s]{2,}/g, ' · ')
      .replace(/^[｜|、，,·\s]+|[｜|、，,·\s]+$/g, '')
      .trim();
    if (/^(?:凶手|前期公开身份.*)$/.test(cleaned)) return '';
    return cleaned;
  }

  function getUnlockedFormsForChar(charInfo, stat = null, activeForm = '') {
    const rawForms = Array.isArray(charInfo?.forms)
      ? charInfo.forms.map(f => (typeof f === 'string' ? f.trim() : safeText(f?.name || f?.显示名).trim())).filter(Boolean)
      : [];
    const uniqForms = [...new Set(rawForms)];
    if (!uniqForms.length) return [];
    if (isFreeModeActive(stat)) return uniqForms;
    const unlockMap = charInfo?.formUnlockChapters && typeof charInfo.formUnlockChapters === 'object'
      ? charInfo.formUnlockChapters
      : null;
    if (!unlockMap) return uniqForms;
    const chNum = getCurrentChapterNum(stat);
    const filtered = uniqForms.filter(formName => {
      const req = Number(unlockMap[formName]);
      if (Number.isFinite(req) && req > chNum) return false;
      return true;
    });
    if (filtered.length) return filtered;
    return [uniqForms[0]];
  }

  function isStandingPortraitAvatar(charId, resolvedUrl) {
    const url = safeText(resolvedUrl).trim();
    const id = safeText(charId).trim();
    if (!url || !id) return false;
    const regChar = getRegCharactersMap()[id];
    if (!regChar || regChar.portraitKind !== 'standing') return false;
    const standingUrls = new Set();
    const addStanding = u => {
      const clean = sanitizePortraitUrl(u);
      if (clean) standingUrls.add(clean);
    };
    addStanding(regChar.portraitUrl);
    if (regChar.formPortraits && typeof regChar.formPortraits === 'object') {
      Object.values(regChar.formPortraits).forEach(addStanding);
    }
    if (standingUrls.has(url)) return true;
    if (typeof toFallbackMediaUrl === 'function') {
      const alt = toFallbackMediaUrl(url);
      if (alt && standingUrls.has(alt)) return true;
    }
    return false;
  }

  function createPortraitAvatarEl({
    charId = '',
    name = '',
    formName = '',
    avatarBg = '#38bdf8',
    monogram = '',
    avatarUrl = '',
    portraitUrl = '',
    avatarCrop = '',
    sizePx = 38,
    radiusPx = 12,
    fontSizePx = 15,
    presenceClass = '',
  } = {}) {
    const label = safeText(monogram || safeText(name).trim().slice(0, 1) || '?');
    const url = sanitizePortraitUrl(avatarUrl)
      || resolveDualDomainAvatarUrl({ id: charId, currentForm: formName, portraitUrl }, formName);
    const standingAvatar = isStandingPortraitAvatar(charId, url);
    const cropMode = standingAvatar ? 'fullbody' : resolveAvatarCropMode(charId, avatarCrop);
    const monoSpan = h('span', { className: 'ks-p-avatar-mono', text: label });
    const clipChildren = [monoSpan];
    if (url) {
      const imgEl = h('img', {
        className: 'ks-p-avatar-img',
        alt: safeText(name || charId || '角色立绘'),
        loading: 'lazy',
        dataset: standingAvatar ? { ksCrop: cropMode, ksAvatarStanding: '1' } : { ksCrop: cropMode },
      });
      const showLoaded = () => {
        imgEl.style.display = 'block';
        monoSpan.style.display = 'none';
      };
      const showFallback = () => {
        imgEl.style.display = 'none';
        monoSpan.style.display = '';
      };
      if (typeof attachDualDomainImage === 'function') {
        const handle = attachDualDomainImage(imgEl, url, {
          hostRef: HOST,
          alt: safeText(name || charId || '角色立绘'),
          onLoaded: showLoaded,
          onAllFailed: showFallback,
        });
        if (handle && typeof handle.cleanup === 'function') {
          renderMediaCleanups.push(handle.cleanup);
        }
      } else {
        imgEl.addEventListener('load', () => {
          if (imgEl.naturalWidth > 0 || !('naturalWidth' in imgEl)) showLoaded();
        });
        let triedAlt = false;
        imgEl.addEventListener('error', () => {
          if (!triedAlt && typeof toFallbackMediaUrl === 'function') {
            const alt = toFallbackMediaUrl(url);
            if (alt && alt !== url) {
              triedAlt = true;
              imgEl.src = alt;
              return;
            }
          }
          showFallback();
        });
        imgEl.src = url;
      }
      clipChildren.push(imgEl);
    }
    const children = [h('div', { className: 'ks-p-avatar-clip' }, clipChildren)];
    if (presenceClass) {
      children.push(h('span', { className: `ks-p-presence${presenceClass}` }));
    }
    return h('div', {
      className: 'ks-p-avatar',
      style: {
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        borderRadius: `${radiusPx}px`,
        fontSize: `${fontSizePx}px`,
        backgroundColor: safeText(avatarBg || '#38bdf8'),
      },
    }, children);
  }

  function createGachaPortraitShowcaseEl({
    charId = '',
    name = '',
    formName = '',
    monogram = '',
    portraitUrl = '',
    avatarUrl = '',
    portraitKind = '',
    avatarCrop = '',
    rarity = 'SSR',
  } = {}) {
    const label = safeText(monogram || safeText(name).trim().slice(0, 1) || '?');
    const url = resolveDualDomainPortraitUrl({ id: charId, currentForm: formName, portraitUrl, avatarUrl }, formName)
      || sanitizePortraitUrl(portraitUrl)
      || sanitizePortraitUrl(avatarUrl);
    const cropMode = resolveAvatarCropMode(charId, avatarCrop);
    const kind = resolvePortraitKind({ id: charId, portraitKind, avatarCrop: cropMode });
    const monoSpan = h('span', { className: 'ks-p-gacha-showcase-mono', text: label });
    const children = [monoSpan];
    if (url) {
      const imgEl = h('img', {
        className: 'ks-p-gacha-portrait-img',
        alt: safeText(name || charId || '角色立绘'),
        loading: 'lazy',
        dataset: { ksCrop: cropMode, ksPortraitKind: kind },
      });
      const showLoaded = () => {
        imgEl.style.display = 'block';
        monoSpan.style.display = 'none';
      };
      const showFallback = () => {
        imgEl.style.display = 'none';
        monoSpan.style.display = '';
      };
      if (typeof attachDualDomainImage === 'function') {
        const handle = attachDualDomainImage(imgEl, url, {
          hostRef: HOST,
          alt: safeText(name || charId || '角色立绘'),
          onLoaded: showLoaded,
          onAllFailed: showFallback,
        });
        if (handle && typeof handle.cleanup === 'function') {
          renderMediaCleanups.push(handle.cleanup);
        }
      } else {
        imgEl.addEventListener('load', () => {
          if (imgEl.naturalWidth > 0 || !('naturalWidth' in imgEl)) showLoaded();
        });
        imgEl.addEventListener('error', showFallback);
        imgEl.src = url;
      }
      children.push(imgEl);
    }
    const rarityClass = rarity === 'SSR' ? ' is-ssr' : (rarity === 'SR' ? ' is-sr' : '');
    return h('div', { className: `ks-p-gacha-showcase${rarityClass}`, dataset: { ksGachaShowcase: charId || '1' } }, children);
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
  let idbPromise = null;
  let idbDbRef = null;

  function closeVisualDb() {
    try { idbDbRef?.close?.(); } catch {}
    idbDbRef = null;
    idbPromise = null;
  }

  function openVisualDb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(resolve => {
      try {
        const idb = HOST.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
        if (!idb || typeof idb.open !== 'function') {
          idbPromise = null;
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
        req.onsuccess = () => {
          const db = req.result;
          idbDbRef = db;
          try {
            db.onclose = () => { if (idbDbRef === db) { idbDbRef = null; idbPromise = null; } };
            db.onversionchange = () => { closeVisualDb(); };
          } catch {}
          resolve(db);
        };
        req.onerror = () => {
          idbPromise = null;
          resolve(null);
        };
      } catch {
        idbPromise = null;
        resolve(null);
      }
    });
    return idbPromise;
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

  function cloudWorldbookBridge() {
    return HOST.__KS_CLOUD_WB__ || null;
  }

  function isCloudWorldbookMountActive(wb = cloudWorldbookBridge()) {
    return Boolean(
      wb
      && typeof wb.ensureWorldsMounted === 'function'
      && (typeof wb.isCloudMode !== 'function' || wb.isCloudMode()),
    );
  }

  function helperHost() {
    return HOST.TavernHelper || globalThis.TavernHelper || HOST;
  }

  function getActiveWorld(stat = null) {
    const s = stat || getLiveStatData();
    const worlds = getRegWorldsMap();
    const defaultId = safeText(getRegMeta()?.defaultWorldId || Object.keys(worlds)[0] || 'silver-palace').trim();
    const id = safeText(s?.世界?.作品ID || '').trim() || defaultId;
    return worlds[id] || worlds[defaultId] || Object.values(worlds)[0] || FALLBACK_REGISTRY.worlds['silver-palace'];
  }

  function getActiveWorkId(stat = null) {
    return safeText(getActiveWorld(stat)?.id || getRegMeta()?.defaultWorldId || 'silver-palace').trim();
  }

  function getTerminalTitle(stat = null) {
    const w = getActiveWorld(stat);
    return safeText(w?.terminalTitle || getRegMeta()?.terminalTitleFallback || BUTTON_LABEL).trim() || '通讯终端';
  }

  function getWalletAppTitle(stat = null) {
    const w = getActiveWorld(stat);
    return safeText(w?.walletAppName || '钱包与账单').trim() || '钱包与账单';
  }

  function getAppDisplayMeta(app, stat = null) {
    if (!app) return { name: '', short: '' };
    if (app.id === 'wallet') {
      const full = getWalletAppTitle(stat);
      return { name: full, short: '钱包' };
    }
    return { name: app.name, short: app.short };
  }

  // Economy Helper Bridge (consumes injected economy-helper functions with exact standalone fallbacks)
  function econGetBenchmark() {
    if (typeof KS_ECONOMY_BENCHMARK !== 'undefined' && KS_ECONOMY_BENCHMARK && typeof KS_ECONOMY_BENCHMARK === 'object') {
      return KS_ECONOMY_BENCHMARK;
    }
    const regB = getRegistry()?.economyBenchmark;
    if (regB && typeof regB === 'object') return regB;
    return {
      id: 'standard_credit',
      name: '标准信用点',
      symbol: '◈',
      allowDecimal: true,
      maxDecimals: 4,
      crossBeaconCredits: 1000,
      benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
    };
  }

  function econNormalizeCredit(value, maxDecimals = 4) {
    if (typeof normalizeDecimalCredit === 'function') {
      try { return normalizeDecimalCredit(value, maxDecimals); } catch {}
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return 0;
    const dec = clamp(Math.trunc(Number(maxDecimals) || 4), 0, 6);
    const factor = 10 ** dec;
    return Math.min(TX_MAX_AMOUNT, Math.round(n * factor) / factor);
  }

  function econFormatCredit(value, maxDecimals = 4) {
    if (typeof formatCreditDisplay === 'function') {
      try { return formatCreditDisplay(value, maxDecimals); } catch {}
    }
    const norm = econNormalizeCredit(value, maxDecimals);
    if (norm === 0) return '0';
    return norm.toFixed(clamp(Math.trunc(Number(maxDecimals) || 4), 0, 6)).replace(/\.?0+$/, '');
  }

  function econFormatCreditGrouped(value, maxDecimals = 4) {
    const raw = econFormatCredit(value, maxDecimals);
    const parts = safeText(raw).split('.');
    const intPart = Number(parts[0] || 0);
    const grouped = Number.isFinite(intPart) ? intPart.toLocaleString('en-US') : (parts[0] || '0');
    return parts[1] ? `${grouped}.${parts[1]}` : grouped;
  }

  function econFormatAmount(amount, currencyDef, opts = {}) {
    if (typeof formatCurrencyAmount === 'function') {
      try { return formatCurrencyAmount(amount, currencyDef, opts); } catch {}
    }
    if (currencyDef?.allowDecimal || currencyDef?.isStandardCredit || currencyDef?.id === 'standard_credit') {
      return econFormatCredit(amount);
    }
    const n = Math.max(0, Math.round(Number(amount) || 0));
    return opts.locale === false ? String(n) : n.toLocaleString('en-US');
  }

  function econListAllCurrencies(stat = null) {
    const reg = getRegistry();
    const activeW = getActiveWorkId(stat);
    if (typeof listAllCurrencies === 'function') {
      try {
        const res = listAllCurrencies(reg, activeW);
        if (Array.isArray(res) && res.length) return res;
      } catch {}
    }
    const bench = econGetBenchmark();
    const out = [{
      id: 'standard_credit',
      name: bench.name || '标准信用点',
      symbol: bench.symbol || '◈',
      worldId: '',
      worldName: '跨界基准',
      creditRate: 1,
      allowDecimal: true,
      isPrimary: false,
      isStandardCredit: true,
      isCrossBeacon: false,
    }];
    const seen = new Set(['standard_credit']);
    const worldsMap = getRegWorldsMap();
    const orderedWorlds = [
      worldsMap[activeW],
      ...Object.values(worldsMap).filter(w => w && w.id !== activeW),
    ].filter(Boolean);
    orderedWorlds.forEach(w => {
      const cur = w.currency || {};
      const isActive = w.id === activeW;
      const wSlug = safeText(w.id).trim().replace(/[^a-zA-Z0-9_]/g, '_');
      const pId = isActive ? 'primary' : `primary_${wSlug}`;
      if (!seen.has(pId)) {
        seen.add(pId);
        out.push({
          id: pId,
          name: safeText(cur.primaryName || cur.primary || '货币').trim(),
          symbol: safeText(cur.primarySymbol || 'CR').trim(),
          worldId: w.id,
          worldName: safeText(w.name || w.id).trim(),
          creditRate: Math.max(0.0001, Number(cur.primaryCreditRate) || 1),
          allowDecimal: false,
          isPrimary: isActive,
          isStandardCredit: false,
          isCrossBeacon: false,
        });
      }
      (Array.isArray(cur.specialCurrencies) ? cur.specialCurrencies : []).forEach(sc => {
        const sid = safeText(sc?.id).trim();
        if (!sid || seen.has(sid)) return;
        seen.add(sid);
        out.push({
          id: sid,
          name: safeText(sc.name || sid).trim(),
          symbol: safeText(sc.symbol || sc.name || sid).trim(),
          worldId: sid === 'cross_beacon' ? '' : w.id,
          worldName: sid === 'cross_beacon' ? '跨界通用' : safeText(w.name || w.id).trim(),
          creditRate: Math.max(0.0001, Number(sc.creditRate) || (sid === 'cross_beacon' ? (bench.crossBeaconCredits || 1000) : 1)),
          allowDecimal: Boolean(sc.allowDecimal),
          isPrimary: false,
          isStandardCredit: false,
          isCrossBeacon: sid === 'cross_beacon',
        });
      });
    });
    if (!seen.has('cross_beacon')) {
      out.push({
        id: 'cross_beacon',
        name: safeText(getRegMeta()?.defaultGachaTokenName || '跨界信标').trim(),
        symbol: 'CB',
        worldId: '',
        worldName: '跨界通用',
        creditRate: bench.crossBeaconCredits || 1000,
        allowDecimal: false,
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: true,
      });
    }
    return out;
  }

  function econGetRate(currencyId, stat = null) {
    const reg = getRegistry();
    const world = getActiveWorld(stat);
    if (typeof getCurrencyRate === 'function') {
      try {
        const r = Number(getCurrencyRate(currencyId, world, reg));
        if (Number.isFinite(r) && r > 0) return r;
      } catch {}
    }
    const list = econListAllCurrencies(stat);
    const hit = list.find(c => c.id === currencyId || c.name === currencyId);
    return hit ? Math.max(0.0001, Number(hit.creditRate) || 1) : 1;
  }

  function econComputePortfolio(stat = null) {
    const s = stat || getLiveStatData();
    const world = getActiveWorld(s);
    const reg = getRegistry();
    const primaryBalFallback = getWalletBalance(TX_PLAYER, 'primary', s);
    const primaryRateFallback = econGetRate('primary', s);
    const beaconAmtFallback = getWalletBalance(TX_PLAYER, 'cross_beacon', s);
    const beaconRateFallback = econGetRate('cross_beacon', s);
    if (typeof computePortfolioCredits === 'function') {
      try {
        const res = computePortfolioCredits(s, world, reg);
        if (res && typeof res === 'object') {
          // Plan B strict invariant: cashCredits & totalCredits NEVER include cross_beacon
          const assetsCredits = econNormalizeCredit(res.assetsCredits ?? res.assetCredits ?? 0);
          const cashCredits = econNormalizeCredit(
            res.cashCredits ?? res.liquidWithoutBeaconCredits ?? res.liquidCredits ?? 0,
          );
          const totalCredits = econNormalizeCredit(cashCredits + assetsCredits);
          const primaryCredits = econNormalizeCredit(res.primaryCredits ?? (primaryBalFallback * primaryRateFallback));
          const legacyStandardCredits = econNormalizeCredit(res.legacyStandardCredits ?? res.standardCredits ?? (s?.持有?.标准信用点 ?? 0));
          const crossBeaconAmount = Math.max(0, Math.round(Number(res.crossBeaconAmount ?? beaconAmtFallback) || 0));
          const crossBeaconCredits = econNormalizeCredit(res.crossBeaconCredits ?? (crossBeaconAmount * beaconRateFallback));
          const specialWithoutBeaconCredits = econNormalizeCredit(
            res.specialWithoutBeaconCredits ?? Math.max(0, cashCredits - primaryCredits - legacyStandardCredits),
          );
          return {
            totalCredits,
            cashCredits,
            liquidCredits: cashCredits,
            liquidWithoutBeaconCredits: cashCredits,
            assetsCredits,
            primaryCredits,
            legacyStandardCredits,
            standardCredits: legacyStandardCredits,
            specialWithoutBeaconCredits,
            crossBeaconAmount,
            crossBeaconCredits,
            breakdown: res.items || res.breakdown || null,
          };
        }
        if (Number.isFinite(Number(res))) {
          const val = econNormalizeCredit(res);
          return {
            totalCredits: val,
            cashCredits: val,
            liquidCredits: val,
            liquidWithoutBeaconCredits: val,
            assetsCredits: 0,
            primaryCredits: econNormalizeCredit(primaryBalFallback * primaryRateFallback),
            legacyStandardCredits: econNormalizeCredit(s?.持有?.标准信用点 ?? 0),
            standardCredits: econNormalizeCredit(s?.持有?.标准信用点 ?? 0),
            specialWithoutBeaconCredits: 0,
            crossBeaconAmount: beaconAmtFallback,
            crossBeaconCredits: econNormalizeCredit(beaconAmtFallback * beaconRateFallback),
            breakdown: null,
          };
        }
      } catch {}
    }
    const primaryCredits = econNormalizeCredit(primaryBalFallback * primaryRateFallback);
    const legacyStandardCredits = econNormalizeCredit(s?.持有?.标准信用点 ?? 0);
    let specialWithoutBeaconCredits = 0;
    Object.entries(s?.持有?.多币种 || {}).forEach(([cid, val]) => {
      if (!cid || cid === 'cross_beacon' || cid === 'standard_credit') return;
      const n = Math.max(0, Number(val) || 0);
      if (n > 0) specialWithoutBeaconCredits = econNormalizeCredit(specialWithoutBeaconCredits + n * econGetRate(cid, s));
    });
    const cashCredits = econNormalizeCredit(primaryCredits + specialWithoutBeaconCredits + legacyStandardCredits);
    let assetsCredits = 0;
    Object.values(s?.持有?.资产 || {}).forEach(asset => {
      const v = Math.max(0, Number(asset?.估值) || 0);
      if (v > 0) {
        const vRate = econGetRate(safeText(asset?.估值币种 || 'primary').trim() || 'primary', s) || primaryRateFallback;
        assetsCredits = econNormalizeCredit(assetsCredits + v * vRate);
      }
    });
    return {
      totalCredits: econNormalizeCredit(cashCredits + assetsCredits),
      cashCredits,
      liquidCredits: cashCredits,
      liquidWithoutBeaconCredits: cashCredits,
      assetsCredits,
      primaryCredits,
      legacyStandardCredits,
      standardCredits: legacyStandardCredits,
      specialWithoutBeaconCredits,
      crossBeaconAmount: beaconAmtFallback,
      crossBeaconCredits: econNormalizeCredit(beaconAmtFallback * beaconRateFallback),
      breakdown: null,
    };
  }

  function econGcdInt(a, b) {
    let x = Math.abs(Math.trunc(Number(a) || 0));
    let y = Math.abs(Math.trunc(Number(b) || 0));
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x || 1;
  }

  function econComputeLegacyCreditCashout(legacyCredits, primaryRate, opts = {}) {
    const credits = econNormalizeCredit(legacyCredits);
    const rate = Number(primaryRate) > 0 ? Number(primaryRate) : 1;
    const tgtBal = Math.max(0, Math.round(Number(opts?.targetBalance) || 0));
    const maxBal = Math.max(1, Math.round(Number(opts?.maxBalance) || TX_MAX_AMOUNT));
    if (typeof computeLegacyCreditCashout === 'function') {
      try {
        const res = computeLegacyCreditCashout(credits, rate, { targetBalance: tgtBal, maxBalance: maxBal });
        if (res && typeof res === 'object') {
          const outAmt = Math.max(0, Math.round(Number(res.outputPrimary ?? res.outputAmount ?? res.creditedPrimary ?? res.primaryAmount ?? res.units ?? 0) || 0));
          return {
            ...res,
            ok: res.ok !== undefined ? Boolean(res.ok) : outAmt > 0,
            legacyCredits: credits,
            primaryRate: rate,
            outputPrimary: outAmt,
            outputAmount: outAmt,
            creditedPrimary: outAmt,
            remainderCredits: Number(res.remainderCredits) || 0,
          };
        }
      } catch {}
    }
    if (credits <= 0) {
      return { ok: false, error: '当前没有可折现的旧版留存信用点', legacyCredits: 0, primaryRate: rate, outputPrimary: 0, outputAmount: 0, creditedPrimary: 0, remainderCredits: 0, roundedUpBonusCredits: 0 };
    }
    const outputAmount = Math.max(1, Math.ceil((credits / rate) - 1e-9));
    if (tgtBal + outputAmount > maxBal) {
      return { ok: false, error: `折现后主货币将超过余额上限（${maxBal.toLocaleString('en-US')}）`, legacyCredits: credits, primaryRate: rate, outputPrimary: 0, outputAmount: 0, creditedPrimary: 0, remainderCredits: credits, roundedUpBonusCredits: 0 };
    }
    const exactValue = econNormalizeCredit(outputAmount * rate);
    const roundedUpBonusCredits = econNormalizeCredit(Math.max(0, exactValue - credits));
    return {
      ok: true,
      legacyCredits: credits,
      primaryRate: rate,
      outputPrimary: outputAmount,
      outputAmount,
      creditedPrimary: outputAmount,
      remainderCredits: 0,
      roundedUpBonusCredits,
      clearedAll: true,
    };
  }

  function econPreviewExchange({ fromCurrencyId, toCurrencyId, inputAmount, stat = null, availableBalance = undefined, targetBalance = undefined }) {
    const s = stat || getLiveStatData();
    const world = getActiveWorld(s);
    const reg = getRegistry();
    const avail = availableBalance !== undefined ? availableBalance : getWalletBalance(TX_PLAYER, fromCurrencyId, s);
    const tgtBal = targetBalance !== undefined ? targetBalance : getWalletBalance(TX_PLAYER, toCurrencyId, s);
    const rawNum = Number(inputAmount);
    if (!Number.isFinite(rawNum) || rawNum <= 0) {
      return { ok: false, error: '请输入大于 0 的兑换数量' };
    }
    if (rawNum > TX_MAX_AMOUNT) {
      return { ok: false, error: `单次兑换数量不能超过 ${TX_MAX_AMOUNT.toLocaleString('en-US')}` };
    }
    if (typeof previewCurrencyExchange === 'function') {
      try {
        const res = previewCurrencyExchange({
          fromCurrencyId,
          toCurrencyId,
          inputAmount: rawNum,
          worldCfg: world,
          registry: reg,
          availableBalance: avail,
          targetBalance: tgtBal,
          maxBalance: TX_MAX_AMOUNT,
        });
        if (res && typeof res === 'object') {
          if (res.ok && (!Number.isFinite(Number(res.outputAmount)) || Number(res.outputAmount) < 0 || Number(tgtBal) + Number(res.outputAmount) > TX_MAX_AMOUNT)) {
            return { ok: false, error: `兑换后余额将超过上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}），请减少兑换数量` };
          }
          return res;
        }
      } catch {}
    }
    const all = econListAllCurrencies(s);
    const fromCur = all.find(c => c.id === fromCurrencyId) || resolveCurrency(fromCurrencyId, s);
    const toCur = all.find(c => c.id === toCurrencyId) || resolveCurrency(toCurrencyId, s);
    if (!fromCur || !toCur) return { ok: false, error: '未识别的币种' };
    if (fromCur.id === toCur.id) return { ok: false, error: '源币种与目标币种不能相同' };
    const reqNormalized = fromCur.allowDecimal ? econNormalizeCredit(rawNum) : Math.floor(rawNum);
    if (reqNormalized <= 0) return { ok: false, error: '整数币种兑换数量至少为 1' };
    if (reqNormalized > avail + 1e-9) return { ok: false, error: `${fromCur.name} 余额不足（当前 ${econFormatAmount(avail, fromCur, { useGrouping: true })}）` };
    const fromRate = Math.max(0.0001, Number(fromCur.creditRate) || econGetRate(fromCur.id, s));
    const toRate = Math.max(0.0001, Number(toCur.creditRate) || econGetRate(toCur.id, s));
    let actualDebit = reqNormalized;
    let remainderInput = 0;
    let outputAmount = 0;
    const changeCredits = 0;
    if (toCur.allowDecimal) {
      outputAmount = econNormalizeCredit((reqNormalized * fromRate) / toRate);
    } else if (fromCur.allowDecimal) {
      const rawCredits = econNormalizeCredit(reqNormalized * fromRate);
      outputAmount = Math.floor((rawCredits + 1e-9) / toRate);
      if (outputAmount <= 0) {
        return { ok: false, error: `输入数额不足以兑换 1 ${toCur.name}（需至少 ${econFormatCreditGrouped(toRate)} ◈）` };
      }
      const neededCredits = econNormalizeCredit(outputAmount * toRate);
      actualDebit = econNormalizeCredit(neededCredits / fromRate);
      remainderInput = econNormalizeCredit(Math.max(0, reqNormalized - actualDebit));
    } else {
      // Plan B strict integer-to-integer exact GCD exchange: deduct max exact-divisible units, keep remainder in source, changeCredits = 0!
      const fScaled = Math.max(1, Math.round(fromRate * 10000));
      const tScaled = Math.max(1, Math.round(toRate * 10000));
      const g = econGcdInt(fScaled, tScaled);
      const stepFrom = Math.max(1, Math.round(tScaled / g));
      const stepTo = Math.max(1, Math.round(fScaled / g));
      const batches = Math.floor(reqNormalized / stepFrom);
      if (batches <= 0) {
        return { ok: false, error: `至少需要 ${stepFrom.toLocaleString('en-US')} ${fromCur.name} 才能整兑 ${stepTo.toLocaleString('en-US')} ${toCur.name}` };
      }
      actualDebit = batches * stepFrom;
      outputAmount = batches * stepTo;
      remainderInput = Math.max(0, reqNormalized - actualDebit);
    }
    if (!Number.isFinite(outputAmount) || outputAmount <= 0 || Number(tgtBal) + outputAmount > TX_MAX_AMOUNT) {
      return { ok: false, error: `兑换后 ${toCur.name} 将超过余额上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}），请减少兑换数量` };
    }
    const creditValue = econNormalizeCredit(actualDebit * fromRate);
    const isCrossWorld = Boolean(fromCur.worldId && toCur.worldId && fromCur.worldId !== toCur.worldId);
    const isMultiHop = Boolean(!fromCur.isStandardCredit && !toCur.isStandardCredit && (isCrossWorld || fromCur.isCrossBeacon || toCur.isCrossBeacon));
    const rateText = formatBenchmarkScaleLine(fromCur, toCur, fromRate, toRate, 0);
    const remSuffix = remainderInput > 0 ? `（保留原币零头 ${econFormatAmount(remainderInput, fromCur, { useGrouping: true })}）` : '';
    const ledgerLine = `${econFormatAmount(actualDebit, fromCur, { useGrouping: true })} ${fromCur.name} → ${econFormatAmount(outputAmount, toCur, { useGrouping: true })} ${toCur.name}${remSuffix}`;
    return {
      ok: true,
      error: '',
      fromCurrency: fromCur,
      toCurrency: toCur,
      fromCreditRate: fromRate,
      toCreditRate: toRate,
      requestedInput: reqNormalized,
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

  function formatBenchmarkScaleLine(fromCur, toCur, fromRateOverride = 0, toRateOverride = 0, creditValue = 0, stat = null) {
    const fName = safeText(fromCur?.name || fromCur?.id || '源币种').trim();
    const tName = safeText(toCur?.name || toCur?.id || '目标币种').trim();
    const fRate = Number(fromRateOverride) > 0 ? Number(fromRateOverride) : econGetRate(fromCur?.id || 'primary', stat);
    const tRate = Number(toRateOverride) > 0 ? Number(toRateOverride) : econGetRate(toCur?.id || 'cross_beacon', stat);
    let core;
    if (fromCur?.isStandardCredit || fromCur?.id === 'standard_credit') {
      core = `1 ${tName} = ${econFormatCreditGrouped(tRate)} ◈`;
    } else if (toCur?.isStandardCredit || toCur?.id === 'standard_credit') {
      core = `1 ${fName} = ${econFormatCreditGrouped(fRate)} ◈`;
    } else if (fRate >= tRate) {
      core = `1 ${fName} = ${econFormatCreditGrouped(fRate)} ◈ = ${econFormatCreditGrouped(fRate / tRate)} ${tName}`;
    } else {
      core = `1 ${tName} = ${econFormatCreditGrouped(tRate)} ◈ = ${econFormatCreditGrouped(tRate / fRate)} ${fName}`;
    }
    return Number(creditValue) > 0
      ? `${core}（本笔约合 ${econFormatCreditGrouped(creditValue)} ◈）`
      : core;
  }

  function getDefaultExchangePair(statOverride = null, allCurrenciesOverride = null) {
    const stat = statOverride || getLiveStatData();
    const activeW = getActiveWorkId(stat);
    const list = Array.isArray(allCurrenciesOverride) && allCurrenciesOverride.length
      ? allCurrenciesOverride
      : econListAllCurrencies(stat);
    const hasCurrency = id => list.some(c => c.id === id && !c.isStandardCredit && c.id !== 'standard_credit');
    if (activeW === 'mushoku-tensei' && hasCurrency('asura_silver')) {
      return { fromId: 'primary', toId: 'asura_silver' };
    }
    if (hasCurrency('cross_beacon')) {
      return { fromId: 'primary', toId: 'cross_beacon' };
    }
    const fallbackTarget = list.find(c => c.id !== 'primary' && !c.isStandardCredit && c.id !== 'standard_credit');
    return { fromId: 'primary', toId: fallbackTarget?.id || 'cross_beacon' };
  }

  function econParseGameDaysFallback(timeStr) {
    const s = safeText(timeStr).trim();
    if (!s) return null;
    const iso = s.match(/(\d{1,4})-(\d{1,2})-(\d{1,2})/);
    if (iso) {
      const y = Number(iso[1]);
      const m = Number(iso[2]);
      const d = Number(iso[3]);
      return { cal: 'gregorian', days: y * 365 + (m - 1) * 30 + d, suffix: s.slice(iso.index + iso[0].length) };
    }
    const cn = s.match(/([^\d\s]{0,8})(\d{1,4})年\s*(\d{1,2})月\s*(\d{1,2})日/);
    if (cn) {
      const era = cn[1] || 'cn';
      const y = Number(cn[2]);
      const m = Number(cn[3]);
      const d = Number(cn[4]);
      return { cal: `era:${era}`, days: y * 365 + (m - 1) * 30 + d, suffix: s.slice(cn.index + cn[0].length) };
    }
    const dayOnly = s.match(/第\s*(\d+)\s*天/);
    if (dayOnly) {
      return { cal: 'day', days: Number(dayOnly[1]), suffix: s.slice(dayOnly.index + dayOnly[0].length) };
    }
    return null;
  }

  function econComputeDueAssetIncome(asset, currentGameTimeStr) {
    if (typeof computeDueAssetIncome === 'function') {
      try { return computeDueAssetIncome(asset, currentGameTimeStr); } catch {}
    }
    if (!asset || typeof asset !== 'object') return { duePeriods: 0, totalIncome: 0, nextSettledTime: '', daysElapsed: 0, periodDays: 7 };
    const status = safeText(asset.状态 || '').trim();
    if (status && status !== '正常营业' && status !== '正常') {
      return { duePeriods: 0, totalIncome: 0, nextSettledTime: safeText(asset.上次结算时间 || ''), daysElapsed: 0, periodDays: Math.max(1, Math.round(Number(asset.收益周期天数) || 7)) };
    }
    const periodIncome = Math.max(0, Number(asset.周期收益) || 0);
    const periodDays = clamp(Math.round(Number(asset.收益周期天数) || 7), 1, 365);
    if (periodIncome <= 0) return { duePeriods: 0, totalIncome: 0, nextSettledTime: safeText(asset.上次结算时间 || ''), daysElapsed: 0, periodDays };
    const lastStr = safeText(asset.上次结算时间 || '').trim();
    const curStr = safeText(currentGameTimeStr || '').trim();
    if (!lastStr || !curStr || lastStr === curStr) {
      return { duePeriods: 0, totalIncome: 0, nextSettledTime: lastStr || curStr, daysElapsed: 0, periodDays };
    }
    const a = econParseGameDaysFallback(lastStr);
    const b = econParseGameDaysFallback(curStr);
    if (!a || !b || a.cal !== b.cal) {
      return { duePeriods: 0, totalIncome: 0, nextSettledTime: lastStr, daysElapsed: 0, periodDays };
    }
    const daysElapsed = Math.max(0, b.days - a.days);
    const duePeriods = Math.floor(daysElapsed / periodDays);
    if (duePeriods < 1) {
      return { duePeriods: 0, totalIncome: 0, nextSettledTime: lastStr, daysElapsed, periodDays };
    }
    const totalIncome = Math.round(duePeriods * periodIncome);
    const advDays = a.days + duePeriods * periodDays;
    let nextSettledTime = curStr;
    if (a.cal === 'gregorian') {
      const y = Math.floor(advDays / 365);
      const rem = advDays - y * 365;
      const m = Math.floor(rem / 30) + 1;
      const d = (rem % 30) || 1;
      nextSettledTime = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}${b.suffix || ''}`;
    } else if (a.cal === 'day') {
      nextSettledTime = `第${advDays}天${b.suffix || ''}`;
    }
    return { duePeriods, totalIncome, nextSettledTime, daysElapsed, periodDays };
  }

  function getGachaAppTitle() {
    return safeText(getRegMeta()?.gachaAppTitle || '跨界结缘').trim() || '跨界结缘';
  }

  function isCrossWorldPoolEnabled(stat = null) {
    const s = stat || getLiveStatData();
    return s?.控制?.跨作品启用 !== false;
  }

  function getWorldCurrencies(stat = null, workIdOverride = '') {
    const worldsMap = getRegWorldsMap();
    const world = workIdOverride && worldsMap[workIdOverride]
      ? worldsMap[workIdOverride]
      : getActiveWorld(stat);
    const cur = world?.currency || FALLBACK_REGISTRY.worlds['silver-palace'].currency;
    const primary = {
      id: 'primary',
      key: 'primary',
      name: safeText(cur.primaryName || getRegMeta()?.defaultCurrencyName || '货币').trim(),
      symbol: safeText(cur.primarySymbol || 'CR').trim(),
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
    if (!specials.some(c => c.id === 'cross_beacon')) {
      specials.push({
        id: 'cross_beacon',
        key: 'cross_beacon',
        name: safeText(getRegMeta()?.defaultGachaTokenName || '跨界信标').trim(),
        symbol: 'CB',
        isPrimary: false,
        defaultAmount: 10,
      });
    }
    return { primary, specials, all: [primary, ...specials] };
  }

  function resolveCurrency(rawIdOrName, stat = null) {
    const { primary, specials } = getWorldCurrencies(stat);
    const q = safeText(rawIdOrName).trim();
    const bench = econGetBenchmark();
    if (q === 'standard_credit' || q === '标准信用点' || q === (bench.symbol || '◈') || q === bench.name) {
      return {
        id: 'standard_credit',
        key: 'standard_credit',
        name: bench.name || '标准信用点',
        symbol: bench.symbol || '◈',
        creditRate: 1,
        allowDecimal: true,
        isPrimary: false,
        isStandardCredit: true,
        defaultAmount: 0,
      };
    }
    if (!q || q === 'primary' || q === '金钱' || q === 'credits' || q === primary.name || q === primary.symbol) {
      return {
        ...primary,
        creditRate: econGetRate('primary', stat),
        allowDecimal: false,
        isStandardCredit: false,
      };
    }
    const found = specials.find(c => c.id === q || c.name === q || c.symbol === q);
    if (found) {
      return {
        ...found,
        creditRate: econGetRate(found.id, stat),
        allowDecimal: false,
        isStandardCredit: false,
      };
    }
    const globalHit = econListAllCurrencies(stat).find(c => c.id === q || c.name === q || c.symbol === q);
    if (globalHit) {
      return {
        id: globalHit.id,
        key: globalHit.id,
        name: globalHit.name,
        symbol: globalHit.symbol,
        worldId: globalHit.worldId || '',
        worldName: globalHit.worldName || '',
        creditRate: Math.max(0.0001, Number(globalHit.creditRate) || 1),
        allowDecimal: Boolean(globalHit.allowDecimal),
        isPrimary: Boolean(globalHit.isPrimary && (!globalHit.worldId || globalHit.worldId === getActiveWorkId(stat))),
        isStandardCredit: Boolean(globalHit.isStandardCredit || globalHit.id === 'standard_credit'),
        defaultAmount: 0,
      };
    }
    // Allow custom currency id cleanly (no hardcoded enum!)
    return {
      id: q,
      key: q,
      name: q,
      symbol: q,
      creditRate: 1,
      allowDecimal: false,
      isPrimary: false,
      isStandardCredit: false,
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
    const worlds = getRegWorldsMap();
    const defId = safeText(getRegMeta()?.defaultWorldId || 'silver-palace').trim();
    const world = worlds[defId] || Object.values(worlds)[0] || FALLBACK_REGISTRY.worlds['silver-palace'];
    const defMoney = getDefaultMoney();
    const specialMap = { cross_beacon: 10 };
    (world?.currency?.specialCurrencies || []).forEach(c => {
      if (c?.id) specialMap[c.id] = Math.max(0, Math.trunc(Number(c.defaultAmount) || 0));
    });
    const defaultChapterNum = Math.max(1, Math.trunc(Number(world?.defaultChapter) || 1));
    const defaultChapterObj = (Array.isArray(world?.chapters) && world.chapters.find(c => Number(c?.num) === defaultChapterNum))
      || world?.chapters?.[0]
      || null;
    const fallbackLoc = defaultChapterObj?.defaultLocation || world?.defaultLocation || { id: 'SP-LOC-002', name: '白银城-爵区-莫格街-数探事务所' };
    const fallbackTime = defaultChapterObj?.defaultTime || world?.defaultTime || '菲莉亚娜3年 · 秋 09:00';
    const fallbackChapterTitle = safeText(
      defaultChapterObj?.title || (world?.id === 'silver-palace' ? '第一章 · 焚尽灰姑娘' : '序章'),
    ).trim();
    return {
      元数据: { schema版本: 1, 框架: 'kinder-surprise', 卡版本: VERSION, 身份锁定: false, 最后更新: '', 跨界嘉宾配置: {} },
      身份: { 姓名: '旅人', 性别与代词: '中', 年龄或外观年龄: 18, 所在地点: fallbackLoc.name || '白银城-爵区-莫格街-数探事务所', 当前目标: '' },
      世界: {
        作品ID: world?.id || 'silver-palace',
        大版本: world?.name || '白银之城',
        小版本: world?.version || '白银之城 / 公测 1.0',
        章节号: defaultChapterNum,
        章节名: fallbackChapterTitle,
        地点: { id: fallbackLoc.id || 'SP-LOC-002', 显示名: fallbackLoc.name || '白银城-爵区-莫格街-数探事务所' },
        时间点: fallbackTime,
        模式: '主线',
      },
      剧情状态: { 长期目标: '', 当前事件: '', 当前节点: '', 待处理事件: {}, 已完成角色事件: {}, 剧情触发器: {} },
      角色状态: {},
      持有: { 金钱: defMoney, 标准信用点: 0, 多币种: specialMap, 资产: {}, 装备: {}, 背包: {}, 素材: {}, _收支账本: [] },
      能力: { 能力条目: {}, 当前限制: {} },
      世界线: { 原著主角处理模式: '存在且不顶替', 是否是原著主角: false, 扮演原著主角ID: '', 关键事件承担者: '原著主角与玩家共同推进', 已发生世界线变化: {}, 排除角色ID列表: [], 排除后主线交接策略: '平滑交棒' },
      控制: { 详细角色上限: 3, 自由模式: false, 散落地点: {}, 自由探索模式: false, 后日谈模式: false, 世界书条目覆盖: {}, 手动固定详细角色: {}, 跨作品启用: true },
    };
  }

  let fallbackStatCache = null;

  function ensureHoldingShape(stat) {
    if (!stat || typeof stat !== 'object') return;
    if (!stat.持有 || typeof stat.持有 !== 'object') {
      stat.持有 = {
        金钱: getDefaultMoney(),
        标准信用点: 0,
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
    stat.持有.标准信用点 = econNormalizeCredit(stat.持有.标准信用点 ?? 0);
    if (!stat.持有.多币种 || typeof stat.持有.多币种 !== 'object') {
      stat.持有.多币种 = buildDefaultMultiCurrencyMap(stat);
    }
    if (!stat.持有.资产 || typeof stat.持有.资产 !== 'object') stat.持有.资产 = {};
    if (!stat.持有.背包 || typeof stat.持有.背包 !== 'object') stat.持有.背包 = {};
    if (!stat.持有.素材 || typeof stat.持有.素材 !== 'object') stat.持有.素材 = {};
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

  let chatEpoch = 0;
  let localMvuMutationQueue = Promise.resolve();
  const inFlightActions = new Set();

  function isActionBusy(actionKey) {
    return inFlightActions.has(actionKey);
  }

  async function withActionLock(actionKey, fn) {
    if (inFlightActions.has(actionKey)) {
      return { ok: false, busy: true, error: '操作处理中，请稍候…' };
    }
    inFlightActions.add(actionKey);
    if (uiState.open) renderPhone();
    try {
      return await fn();
    } finally {
      inFlightActions.delete(actionKey);
      if (uiState.open && !isDestroyed) renderPhone();
    }
  }

  function enqueuePhoneMvu(taskFn) {
    if (typeof enqueueKsMvuMutation === 'function') {
      return enqueueKsMvuMutation(taskFn, HOST);
    }
    if (HOST.__KS_MVU_BRIDGE__ && typeof HOST.__KS_MVU_BRIDGE__.enqueueMutation === 'function') {
      return HOST.__KS_MVU_BRIDGE__.enqueueMutation(taskFn);
    }
    const run = localMvuMutationQueue.then(() => taskFn(), () => taskFn());
    localMvuMutationQueue = run.then(() => {}, () => {});
    return run;
  }

  async function commitPhoneStatChanges(mutator, options = {}) {
    if (typeof mutator !== 'function') return { ok: false, error: '无效的状态修改器' };
    const source = options.source || 'phone';
    const expectedEpoch = options.chatEpoch !== undefined ? options.chatEpoch : chatEpoch;

    return enqueuePhoneMvu(async () => {
      if (isDestroyed || expectedEpoch !== chatEpoch) {
        return { ok: false, stale: true, error: '当前会话已切换，已取消过期写入' };
      }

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
          if (isDestroyed || expectedEpoch !== chatEpoch) {
            return { ok: false, stale: true, error: '当前会话已切换，已取消过期写入' };
          }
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
    });
  }

  function getWalletBalance(ownerId = TX_PLAYER, currencyIdOrName = 'primary', statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const cur = resolveCurrency(currencyIdOrName, stat);
    const holder = ownerId === TX_PLAYER ? stat?.持有 : stat?.角色状态?.[ownerId];
    if (!holder || typeof holder !== 'object') {
      return ownerId === TX_PLAYER ? (cur.isStandardCredit ? 0 : cur.defaultAmount) : 0;
    }
    if (cur.isStandardCredit || cur.id === 'standard_credit') {
      return econNormalizeCredit(holder.标准信用点 ?? 0);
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
    holding._收支账本 = holding._收支账本.slice(-60);
  }

  function cleanPhoneProfileFieldText(raw) {
    let s = safeText(raw).trim();
    if (!s) return '';
    if (typeof sanitizePlayerFacingProfileText === 'function') {
      try {
        s = safeText(sanitizePlayerFacingProfileText(s)).trim();
      } catch {}
    }
    s = s
      .replace(/。；+/g, '；')
      .replace(/；。+/g, '。')
      .replace(/；{2,}/g, '；')
      .replace(/，；+/g, '；')
      .replace(/；，+/g, '；')
      .replace(/([。！？!?])[；;]+/g, '$1')
      .replace(/^[；;，,、\s]+|[；;，,、\s]+$/g, '')
      .trim();
    if (/^[。．.；;，,、!！?？\s]+$/.test(s)) return '';
    return s;
  }

  function joinPhoneProfileClauses(items) {
    const arr = Array.isArray(items) ? items : [items];
    if (typeof joinCleanProfileClauses === 'function') {
      try {
        const joined = safeText(joinCleanProfileClauses(arr)).trim();
        if (joined) return cleanPhoneProfileFieldText(joined);
      } catch {}
    }
    const cleaned = arr
      .map(v => cleanPhoneProfileFieldText(v).replace(/[。．.；;，,、\s]+$/u, '').trim())
      .filter(v => v && v !== '未记录' && v !== '无' && v !== '暂无');
    return cleanPhoneProfileFieldText(cleaned.join('；'));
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
    const activeWorld = getActiveWorld(s);
    const locName = safeText(s?.世界?.地点?.显示名 || s?.身份?.所在地点 || activeWorld?.defaultLocation?.name || '当前地点').trim();
    const originWorldId = safeText(opts.originWorldId || charInfo?.originWorldId || charInfo?.worldId || charInfo?.workId || '').trim();
    const contactStage = safeText(opts.contactStage || (present ? '已会合' : '远端初联')).trim();

    // D-02: Coerce EVERY value in 已知信息 to String
    const rawKnown = {
      来源: opts.sourceLabel || '跨界结缘',
      接触进展: contactStage,
      ...(originWorldId ? { 跨界来源: originWorldId, 来源世界: originWorldId } : {}),
      ...(charInfo?.wbProId !== undefined && charInfo?.wbProId !== null ? { wbProId: charInfo.wbProId } : {}),
      ...(charInfo?.wbLiteId !== undefined && charInfo?.wbLiteId !== null ? { wbLiteId: charInfo.wbLiteId } : {}),
      ...(opts.poolId ? { 结缘池: opts.poolId } : {}),
      ...(opts.extraKnown && typeof opts.extraKnown === 'object' ? opts.extraKnown : {}),
    };
    const knownInfo = coerceStringRecord(rawKnown);

    // D-06: Declared Zod fields 多形态支持 & 突破阶
    const breakthrough = clamp(Math.trunc(Number(opts.breakthrough ?? charInfo?.breakthrough ?? 0) || 0), 0, 10);
    const instantStatus = opts.instantStatus && typeof opts.instantStatus === 'object'
      ? { ...opts.instantStatus }
      : (present ? { 随行同伴: true } : { 据点待命: true });
    const assignedLocation = safeText(opts.locationOverride || (present ? locName : '远端待命')).trim();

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
      心里话: safeText(opts.innerThoughtOverride || charInfo?.phoneGreeting || '初抵异界，先静观其变。').trim(),
      当前目标: safeText(opts.goalOverride || (present ? '与玩家一同行动' : '通过终端保持联络')).trim(),
      当前在场: present,
      即时状态: instantStatus,
      好感度: affection,
      _关系阶段: affStage.name,
      信任度: trust,
      _信任阶段: trustStage.name,
      情欲度: desire,
      _情欲阶段: desireStage.name,
      // D-08: Strict 5-segment Zod-valid attitude
      当前态度: buildZodValidAttitude(affection, opts.attitudeReason || `通过${opts.sourceLabel || '跨界结缘'}建立初次联络`),
      生死状态: '存活',
      所在地点: assignedLocation,
      身体资料: {
        身高: safeText(charInfo?.height || '').trim(),
        体重: safeText(charInfo?.weight || '').trim(),
        躯体特征: safeText(charInfo?.bodyFeature || '').trim(),
        特殊印记: safeText(charInfo?.specialMark || '').trim(),
      },
      外观与衣着: {
        外貌: cleanPhoneProfileFieldText(
          (charInfo?.appearance && typeof charInfo.appearance === 'object' ? charInfo.appearance.外貌 : charInfo?.appearance)
          || charInfo?.外观与衣着?.外貌
          || '',
        ),
        上装: cleanPhoneProfileFieldText(
          charInfo?.topWear
          || (charInfo?.appearance && typeof charInfo.appearance === 'object' ? charInfo.appearance.上装 : '')
          || charInfo?.外观与衣着?.上装
          || '',
        ),
        下装: cleanPhoneProfileFieldText(
          charInfo?.bottomWear
          || (charInfo?.appearance && typeof charInfo.appearance === 'object' ? charInfo.appearance.下装 : '')
          || charInfo?.外观与衣着?.下装
          || '',
        ),
        饰品: cleanPhoneProfileFieldText(
          charInfo?.accessory
          || (charInfo?.appearance && typeof charInfo.appearance === 'object' ? charInfo.appearance.饰品 : '')
          || charInfo?.外观与衣着?.饰品
          || '',
        ),
        其他: cleanPhoneProfileFieldText(
          charInfo?.otherWear
          || (charInfo?.appearance && typeof charInfo.appearance === 'object' ? charInfo.appearance.其他 : '')
          || charInfo?.外观与衣着?.其他
          || '',
        ),
      },
      衣着覆写: {
        外貌: cleanPhoneProfileFieldText(opts?.outfitOverride?.外貌 || charInfo?.衣着覆写?.外貌 || ''),
        上装: cleanPhoneProfileFieldText(opts?.outfitOverride?.上装 || charInfo?.衣着覆写?.上装 || ''),
        下装: cleanPhoneProfileFieldText(opts?.outfitOverride?.下装 || charInfo?.衣着覆写?.下装 || ''),
        饰品: cleanPhoneProfileFieldText(opts?.outfitOverride?.饰品 || charInfo?.衣着覆写?.饰品 || ''),
        其他: cleanPhoneProfileFieldText(opts?.outfitOverride?.其他 || charInfo?.衣着覆写?.其他 || ''),
      },
      金钱: 0,
      多币种: {},
      资产: {},
      背包: { 装备: {}, 背包: {}, 素材: {} },
      初始装备已载入: false,
      扩展特征: coerceStringRecord(charInfo?.extensions || {}),
      私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
      性爱日志: {},
      已知信息: knownInfo,
      当前关系标签: { [opts.relTag || '跨界同伴']: true },
      详细版优先: false,
    };
  }

  // =========================================================================
  // 5. PERSISTENT STATE: SETTINGS (4-MODE LLM), WALLPAPER/DESKTOP, GACHA & PROACTIVE
  // =========================================================================
  function normalizeLlmMode(rawMode) {
    const m = safeText(rawMode).trim().toLowerCase();
    if (m === 'host' || m === 'raw_main') return 'raw_main';
    if (m === 'preset_main') return 'preset_main';
    if (m === 'custom' || m === 'custom_api') return 'custom_api';
    if (m === 'offline') return 'offline';
    return '';
  }

  function defaultSettings() {
    return {
      llmMode: 'raw_main', // 'raw_main' | 'preset_main' | 'custom_api' | 'offline'
      presetName: '',      // '' = follow current ST preset
      customEndpoint: '',
      customModel: '',
      customApiKey: '',
      temperature: 0.85,
      maxTokens: 600,
      injectWorldbookDigest: true,
      autoSyncToStory: true,
      allowProactive: true,
      proactiveGlobalEnabled: true,
    };
  }

  function loadSettings() {
    const base = defaultSettings();
    try {
      const raw = readStorage(LS_API_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const normMode = normalizeLlmMode(parsed.llmMode);
          if (normMode) base.llmMode = normMode;
          base.presetName = safeText(parsed.presetName || '').trim();
          base.customEndpoint = safeText(parsed.customEndpoint || '').trim();
          base.customModel = safeText(parsed.customModel || '').trim();
          base.customApiKey = safeText(parsed.customApiKey || '');
          base.temperature = clamp(parsed.temperature ?? 0.85, 0, 2);
          base.maxTokens = clamp(Math.round(Number(parsed.maxTokens) || 600), 100, 4096);
          base.injectWorldbookDigest = parsed.injectWorldbookDigest !== false;
          base.autoSyncToStory = parsed.autoSyncToStory !== false;
          base.allowProactive = parsed.allowProactive !== false;
          base.proactiveGlobalEnabled = parsed.proactiveGlobalEnabled !== undefined
            ? Boolean(parsed.proactiveGlobalEnabled)
            : base.allowProactive;
        }
      }
    } catch {}
    return base;
  }

  let phoneSettings = loadSettings();

  function saveSettings(patch = {}) {
    const next = { ...phoneSettings };
    if (patch.llmMode !== undefined) {
      const normMode = normalizeLlmMode(patch.llmMode);
      if (!normMode) return { ok: false, error: `不支持的驱动模式：${patch.llmMode}` };
      next.llmMode = normMode;
    }
    if (patch.presetName !== undefined) next.presetName = safeText(patch.presetName).trim();
    const rawEndpoint = patch.customEndpoint !== undefined ? patch.customEndpoint : patch.apiUrl;
    if (rawEndpoint !== undefined) {
      const epRaw = safeText(rawEndpoint).trim();
      if (!epRaw) {
        next.customEndpoint = '';
      } else {
        const check = sanitizeApiEndpoint(epRaw);
        if (!check.ok) return { ok: false, error: check.error };
        next.customEndpoint = check.url;
      }
    }
    const rawModel = patch.customModel !== undefined ? patch.customModel : patch.apiModel;
    if (rawModel !== undefined) next.customModel = safeText(rawModel).trim();
    const rawKey = patch.customApiKey !== undefined ? patch.customApiKey : patch.apiKey;
    if (rawKey !== undefined) next.customApiKey = safeText(rawKey);
    if (patch.temperature !== undefined) next.temperature = clamp(patch.temperature, 0, 2);
    if (patch.maxTokens !== undefined) next.maxTokens = clamp(Math.round(Number(patch.maxTokens) || 600), 100, 4096);
    if (patch.injectWorldbookDigest !== undefined) next.injectWorldbookDigest = Boolean(patch.injectWorldbookDigest);
    if (patch.autoSyncToStory !== undefined) next.autoSyncToStory = Boolean(patch.autoSyncToStory);
    if (patch.allowProactive !== undefined) {
      next.allowProactive = Boolean(patch.allowProactive);
      if (patch.proactiveGlobalEnabled === undefined) next.proactiveGlobalEnabled = next.allowProactive;
    }
    if (patch.proactiveGlobalEnabled !== undefined) {
      next.proactiveGlobalEnabled = Boolean(patch.proactiveGlobalEnabled);
      next.allowProactive = next.proactiveGlobalEnabled;
    }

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
    const order = [];
    APP_CATALOG.forEach(a => {
      pages[a.id] = a.defaultPage;
      order.push(a.id);
    });
    return {
      desktopMode: 'free',
      defaultPage: 0,
      page2Enabled: false,
      appPages: pages,
      appOrder: order,
    };
  }

  function normalizeAppOrder(rawOrder) {
    const validIds = APP_CATALOG.map(a => a.id);
    const out = [];
    if (Array.isArray(rawOrder)) {
      rawOrder.forEach(id => {
        if (validIds.includes(id) && !out.includes(id)) out.push(id);
      });
    }
    validIds.forEach(id => { if (!out.includes(id)) out.push(id); });
    return out;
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
            base.desktopLayout.desktopMode = 'free';
            base.desktopLayout.defaultPage = parsed.desktopLayout.defaultPage === 1 ? 1 : 0;
            base.desktopLayout.page2Enabled = parsed.desktopLayout.page2Enabled === true;
            base.desktopLayout.appOrder = normalizeAppOrder(parsed.desktopLayout.appOrder);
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
    if (wallpaperPrefs.desktopLayout && typeof wallpaperPrefs.desktopLayout === 'object') {
      wallpaperPrefs.desktopLayout.desktopMode = 'free';
    }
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

  function defaultProactiveState() {
    return {
      checkInterval: 3,
      triggerProbability: 35,
      contactCooldownTurns: 4,
      skipUnreadThreads: true,
      affectionWeight: 1,
      dndEnabled: false,
      dndStartHour: 23,
      dndEndHour: 7,
      contactFilterMode: 'exclude', // 'exclude' | 'allow'
      contactFilterIds: [],
      lastCheckTurn: -1,
      lastContactTurn: {},
    };
  }

  function normalizeProactiveState(raw) {
    const base = defaultProactiveState();
    if (!raw || typeof raw !== 'object') return base;
    base.checkInterval = clamp(Math.trunc(Number(raw.checkInterval ?? 3) || 3), 1, 50);
    base.triggerProbability = clamp(Math.round(Number(raw.triggerProbability ?? 35) * 100) / 100, 0, 100);
    base.contactCooldownTurns = clamp(Math.trunc(Number(raw.contactCooldownTurns ?? 4) || 0), 0, 50);
    base.skipUnreadThreads = raw.skipUnreadThreads !== false;
    base.affectionWeight = clamp(Number(raw.affectionWeight ?? 1) || 0, 0, 5);
    base.dndEnabled = Boolean(raw.dndEnabled);
    base.dndStartHour = clamp(Math.trunc(Number(raw.dndStartHour ?? 23) || 0), 0, 23);
    base.dndEndHour = clamp(Math.trunc(Number(raw.dndEndHour ?? 7) || 0), 0, 23);
    base.contactFilterMode = raw.contactFilterMode === 'allow' ? 'allow' : 'exclude';
    base.contactFilterIds = Array.isArray(raw.contactFilterIds)
      ? [...new Set(raw.contactFilterIds.map(x => safeText(x).trim()).filter(Boolean))]
      : [];
    base.lastCheckTurn = (raw.lastCheckTurn === undefined || raw.lastCheckTurn === null || raw.lastCheckTurn === '')
      ? -1
      : Math.max(-1, Math.trunc(Number(raw.lastCheckTurn)));
    base.lastContactTurn = raw.lastContactTurn && typeof raw.lastContactTurn === 'object' ? deepClone(raw.lastContactTurn) : {};
    return base;
  }

  function normalizeGachaRates(raw, fallback = { SSR: 5, SR: 20, R: 75, wishDirectRate: 55 }) {
    const fb = {
      SSR: Math.max(0, Number(fallback?.SSR ?? 5) || 0),
      SR: Math.max(0, Number(fallback?.SR ?? 20) || 0),
      R: Math.max(0, Number(fallback?.R ?? 75) || 0),
      wishDirectRate: clamp(Number(fallback?.wishDirectRate ?? 55), 0, 100),
    };
    let ssr = clamp(Number(raw?.SSR ?? raw?.ssr ?? fb.SSR), 0, 1000);
    let sr = clamp(Number(raw?.SR ?? raw?.sr ?? fb.SR), 0, 1000);
    let r = clamp(Number(raw?.R ?? raw?.r ?? fb.R), 0, 1000);
    if (ssr + sr + r <= 0) {
      ssr = fb.SSR || 5;
      sr = fb.SR || 20;
      r = fb.R || 75;
    }
    const wishDirectRaw = raw?.wishDirectRate ?? raw?.wishRate ?? fb.wishDirectRate;
    const wishDirectRate = Number(clamp(Number(wishDirectRaw), 0, 100).toFixed(2));
    const total = ssr + sr + r;
    return {
      SSR: Number(ssr.toFixed(2)),
      SR: Number(sr.toFixed(2)),
      R: Number(r.toFixed(2)),
      wishDirectRate,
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

  function resolveChatId() {
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata ?? null;
    const candidates = [
      meta?.chat_id,
      meta?.file_name,
      ctx?.chatId,
      ctx?.chat_id,
      (() => { try { return typeof HOST.getCurrentChatId === 'function' ? HOST.getCurrentChatId() : ''; } catch { return ''; } })(),
      (() => { try { return typeof getCurrentChatId === 'function' ? getCurrentChatId() : ''; } catch { return ''; } })(),
    ];
    for (const raw of candidates) {
      const clean = safeText(raw || '').trim();
      if (clean && clean !== 'default' && clean !== 'default-chat') return clean;
    }
    return '';
  }

  function getChatFallbackKey() {
    const cid = resolveChatId();
    return cid ? `${LS_CHAT_FALLBACK_PREFIX}${cid}` : '';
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
        sharedPityEnabled: true,
        pity: 0,
        srPity: 0,
        pityByGroup: {},
        pityByPool: {},
        wishTargets: {},
        totalPulls: 0,
        history: [],
        deployedCharIds: [],
      },
      gachaRates: loadPersistedGachaRates(),
      proactive: defaultProactiveState(),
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
        const fbKey = getChatFallbackKey();
        if (fbKey) {
          const lsRaw = readStorage(fbKey);
          if (lsRaw) raw = JSON.parse(lsRaw);
        }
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
          sharedPityEnabled: raw.gacha?.sharedPityEnabled !== false,
          pity: Math.max(0, Math.trunc(Number(raw.gacha?.pity) || 0)),
          srPity: Math.max(0, Math.trunc(Number(raw.gacha?.srPity) || 0)),
          pityByGroup: raw.gacha?.pityByGroup && typeof raw.gacha.pityByGroup === 'object' ? deepClone(raw.gacha.pityByGroup) : {},
          pityByPool: raw.gacha?.pityByPool && typeof raw.gacha.pityByPool === 'object' ? deepClone(raw.gacha.pityByPool) : {},
          wishTargets: raw.gacha?.wishTargets && typeof raw.gacha.wishTargets === 'object' ? deepClone(raw.gacha.wishTargets) : {},
          totalPulls: Math.max(0, Math.trunc(Number(raw.gacha?.totalPulls) || 0)),
          history: Array.isArray(raw.gacha?.history) ? deepClone(raw.gacha.history) : [],
          deployedCharIds: Array.isArray(raw.gacha?.deployedCharIds) ? [...raw.gacha.deployedCharIds] : [],
        },
        gachaRates: {
          ...loadPersistedGachaRates(),
          ...(raw.gachaRates && typeof raw.gachaRates === 'object' ? deepClone(raw.gachaRates) : {}),
        },
        proactive: normalizeProactiveState(raw.proactive),
        pendingStorySync: Array.isArray(raw.pendingStorySync) ? deepClone(raw.pendingStorySync) : [],
        reconciledMsgHashes: Array.isArray(raw.reconciledMsgHashes) ? [...raw.reconciledMsgHashes] : [],
      };
    } else {
      phoneState = base;
    }
    // Keep global wallpaperPrefs authoritative; never let legacy per-chat desktopLayout overwrite user global preferences
    phoneState.desktopLayout = deepClone(wallpaperPrefs.desktopLayout);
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
    const fbKey = getChatFallbackKey();
    if (fbKey) {
      writeStorage(fbKey, JSON.stringify(snapshot));
    }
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

  function getExcludedCharacterIds(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const ids = new Set();
    const wlList = stat?.世界线?.排除角色ID列表;
    if (Array.isArray(wlList)) {
      wlList.forEach(raw => {
        const id = safeText(raw).trim();
        if (id) ids.add(id);
      });
    }
    const guestCfg = stat?.元数据?.跨界嘉宾配置;
    if (guestCfg && typeof guestCfg === 'object') {
      Object.entries(guestCfg).forEach(([cid, entry]) => {
        const id = safeText(cid).trim();
        if (id && entry && typeof entry === 'object' && entry.excluded === true) {
          ids.add(id);
        }
      });
    }
    return [...ids];
  }

  function getExcludedIdSet(statOverride = null) {
    return new Set(getExcludedCharacterIds(statOverride));
  }

  function isCharacterExcluded(charId, statOverride = null) {
    const id = safeText(charId).trim();
    if (!id) return false;
    return getExcludedIdSet(statOverride).has(id);
  }

  function getReplacedAbsentCanonIdSet(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const out = new Set();
    const wl = stat?.世界线 && typeof stat.世界线 === 'object' ? stat.世界线 : {};
    const mvuRoles = stat?.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
    const world = getActiveWorld(stat);
    const protags = Array.isArray(world?.protagonists) ? world.protagonists : [];
    const canonWithChar = protags.filter(p => p && p.isCanon !== false && !p.isCustom && (p.charId || p.id));
    const primaryCanons = canonWithChar.filter(p => !p.isPovPreset);
    const targetCanons = primaryCanons.length ? primaryCanons : canonWithChar;
    const regChars = getRegCharactersMap();

    const isPresentInSave = cid => Boolean(cid && Object.prototype.hasOwnProperty.call(mvuRoles, cid));

    // 1. Parse explicit 世界线.已发生世界线变化.原著主角去留 (e.g. "海基（核心主角位由玩家顶替，本存档不出场）")
    const wlChanges = wl.已发生世界线变化 && typeof wl.已发生世界线变化 === 'object' ? wl.已发生世界线变化 : {};
    const dispText = safeText(wlChanges['原著主角去留'] || '').trim();
    const explicitMentioned = new Set();
    if (dispText) {
      dispText.split(/[；;\n]+/).map(s => s.trim()).filter(Boolean).forEach(seg => {
        const absentMatch = /(?:本存档不出场|本存档不安排其出场|由玩家顶替|彻底剔除|本存档不存在)/.test(seg);
        const keepMatch = /照常存在/.test(seg);
        const namePart = seg.split(/[（(]/)[0].trim();
        if (!namePart) return;
        const matched = targetCanons.filter(p => {
          const cid = safeText(p.charId || p.id).trim();
          const rc = regChars[cid];
          const names = [
            p.defaultName,
            p.name,
            safeText(p.name || '').split(/[（(]/)[0].trim(),
            rc?.displayName,
            rc?.name,
            rc?.显示名,
          ].map(v => safeText(v).trim()).filter(Boolean);
          return names.includes(namePart);
        });
        matched.forEach(p => {
          const cid = safeText(p.charId || p.id).trim();
          if (!cid) return;
          explicitMentioned.add(cid);
          if (absentMatch && !keepMatch && !isPresentInSave(cid)) {
            out.add(cid);
          }
        });
      });
    }

    // 2. Fallback: under 原著主角处理模式 === '存在且顶替' (non-canon player), any primary canon protagonist
    //    not in stat.角色状态 and not explicitly marked '照常存在' is absent in this save.
    if (safeText(wl.原著主角处理模式).trim() === '存在且顶替' && wl.是否是原著主角 !== true) {
      targetCanons.forEach(p => {
        const cid = safeText(p.charId || p.id).trim();
        if (!cid || explicitMentioned.has(cid)) return;
        if (!isPresentInSave(cid)) {
          out.add(cid);
        }
      });
    }

    // 3. When playing as a canon protagonist, hide self & non-sibling mutually exclusive twin if not in stat.角色状态
    const playedId = safeText(wl.扮演原著主角ID || '').trim();
    if (wl.是否是原著主角 === true && playedId) {
      if (!isPresentInSave(playedId)) out.add(playedId);
      const playedDef = protags.find(p => safeText(p?.charId || p?.id).trim() === playedId);
      const twinId = safeText(playedDef?.exclusiveTwinId || '').trim();
      if (twinId && !isPresentInSave(twinId) && !playedDef?.twinRole) {
        out.add(twinId);
      }
    }

    return out;
  }

  function getExcludedCharacterNames(excludedSet, stat = null) {
    const names = new Set();
    if (!excludedSet || !excludedSet.size) return names;
    const regChars = getRegCharactersMap();
    const guestCfg = stat?.元数据?.跨界嘉宾配置 && typeof stat.元数据.跨界嘉宾配置 === 'object'
      ? stat.元数据.跨界嘉宾配置
      : {};
    excludedSet.forEach(cid => {
      const info = regChars[cid];
      if (info && typeof info === 'object') {
        [info.displayName, info.name, info.显示名].forEach(n => {
          const clean = safeText(n).trim();
          if (clean) names.add(clean);
        });
      }
      const g = guestCfg[cid];
      if (g && typeof g === 'object') {
        [g.openingName, g.displayName, g.name].forEach(n => {
          const clean = safeText(n).trim();
          if (clean) names.add(clean);
        });
      }
    });
    return names;
  }

  function isBountyExcluded(bounty, excludedSet, excludedNames) {
    if (!bounty || typeof bounty !== 'object' || !excludedSet || !excludedSet.size) return false;
    const directIds = [bounty.issuerId, bounty.charId, bounty.contactId]
      .map(v => safeText(v).trim())
      .filter(Boolean);
    if (directIds.some(id => excludedSet.has(id))) return true;
    const issuerRaw = safeText(bounty.issuer || '').trim();
    if (issuerRaw && excludedNames && excludedNames.size) {
      const issuerBase = issuerRaw.split(/[（(]/)[0].trim();
      if (issuerBase && excludedNames.has(issuerBase)) return true;
      if (excludedNames.has(issuerRaw)) return true;
    }
    return false;
  }

  function filterRecommendedCharList(list, excludedSet, excludedNames) {
    if (!Array.isArray(list)) return [];
    if (!excludedSet || !excludedSet.size) return [...list];
    return list.filter(item => {
      if (typeof item === 'string') {
        const s = item.trim();
        return Boolean(s) && !excludedSet.has(s) && !(excludedNames && excludedNames.has(s));
      }
      if (item && typeof item === 'object') {
        const id = safeText(item.id || item.charId || '').trim();
        const name = safeText(item.name || item.displayName || '').trim();
        if (id && excludedSet.has(id)) return false;
        if (name && excludedNames && excludedNames.has(name)) return false;
      }
      return true;
    });
  }

  function getUnreadCount() {
    if (!phoneState) loadPhoneState();
    const excludedSet = getExcludedIdSet();
    let total = 0;
    Object.values(phoneState.chats || {}).forEach(c => {
      if (c && excludedSet.has(safeText(c.id).trim())) return;
      total += Math.max(0, Math.trunc(Number(c?.unread) || 0));
    });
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
    const excludedSet = getExcludedIdSet(stat);
    const absentCanonSet = getReplacedAbsentCanonIdSet(stat);
    const map = new Map();

    const ensureEntry = id => {
      const key = safeText(id).trim();
      if (!key || key === TX_PLAYER || key.startsWith('$') || excludedSet.has(key) || absentCanonSet.has(key)) return null;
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
          avatarCrop: 'headshot',
          avatarUrl: '',
          formAvatars: {},
          portraitUrl: '',
          formPortraits: {},
          portraitWideUrl: '',
          formPortraitsWide: {},
          portraitVariants: [],
          portraitKind: 'headshot',
          customAvatar: '',
          appearance: '',
          outfit: '',
          abilities: [],
          relationships: [],
          extensions: {},
          attitude: '',
          greeting: '',
          phoneGreeting: '',
          formUnlockChapters: null,
          inMvu: false,
          source: 'registry',
        });
      }
      return map.get(key);
    };

    const freeMode = isFreeModeActive(stat);
    const mvuRolesEarly = stat?.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
    const DEAD_STATUS_RE = /死亡|已死|已故|阵亡|消亡|失联|封印|沉睡/;
    const wlChangesRaw = stat?.世界线?.已发生世界线变化;
    const wlChangesText = (() => {
      if (!wlChangesRaw) return '';
      if (typeof wlChangesRaw === 'string') return wlChangesRaw;
      if (Array.isArray(wlChangesRaw)) return wlChangesRaw.map(v => safeText(v)).join(' ');
      if (typeof wlChangesRaw === 'object') {
        return Object.entries(wlChangesRaw).map(([k, v]) => `${safeText(k)} ${safeText(v)}`).join(' ');
      }
      return '';
    })();
    const paulSurvivedInWorldline = Boolean(
      wlChangesText
      && /保罗/.test(wlChangesText)
      && /(?:生还|存活|救下|获救|活下来|未战死|免于战死)/.test(wlChangesText),
    );

    // Source 1: KS_REGISTRY characters
    const regChars = getRegCharactersMap();
    Object.entries(regChars).forEach(([cid, info]) => {
      const entry = ensureEntry(cid);
      if (!entry || !info) return;
      const chNum = getCurrentChapterNum(stat);
      const byChName = (!freeMode && info.openingDisplayNameByChapter && typeof info.openingDisplayNameByChapter === 'object')
        ? safeText(info.openingDisplayNameByChapter[chNum] || info.openingDisplayNameByChapter[String(chNum)] || '').trim()
        : '';
      const canonDisplay = safeText(info.displayName || info.name || info.显示名 || '').trim();
      const openAlias = safeText(info.openingDisplayName || '').trim();
      const canonFormUnlockCh = (canonDisplay && info.formUnlockChapters && typeof info.formUnlockChapters === 'object')
        ? Number(info.formUnlockChapters[canonDisplay])
        : NaN;
      const isCanonIdentityLocked = Boolean(
        !freeMode
        && openAlias
        && openAlias !== canonDisplay
        && Number.isFinite(canonFormUnlockCh)
        && canonFormUnlockCh > chNum,
      );
      const isSpoilerMasked = !freeMode && (
        Boolean(byChName)
        || isCanonIdentityLocked
        || (Array.isArray(info.spoilerMaskChapters) && info.spoilerMaskChapters.includes(chNum))
        || (Number.isFinite(Number(info.spoilerMaskUntilChapter)) && chNum <= Number(info.spoilerMaskUntilChapter))
        || (info.openingMask === true && Number.isFinite(Number(info.openingMaskUntilChapter)) && chNum <= Number(info.openingMaskUntilChapter) && !Array.isArray(info.spoilerMaskChapters))
      );
      const maskedDisplayName = byChName || (isSpoilerMasked ? openAlias : '');
      entry.name = safeText(
        maskedDisplayName || canonDisplay || entry.name,
      ).trim();
      entry.spoilerMasked = isSpoilerMasked;
      const rawCodename = (!freeMode && info.publicCodename !== undefined)
        ? safeText(info.publicCodename).trim()
        : sanitizePlayerFacingText(info.codename || info.代号 || '');
      entry.codename = rawCodename === entry.name ? '' : rawCodename;
      entry.workId = safeText(info.worldId || info.workId || entry.workId).trim();
      entry.worldId = entry.workId;
      entry.identity = safeText(
        (!freeMode && info.publicIdentityTag)
          ? info.publicIdentityTag
          : sanitizeContactFactionLabel(info.publicIdentityTag || info.identity || info.faction || '', entry, info, freeMode),
      ).trim();
      const rawRegFaction = (!freeMode && isSpoilerMasked && info.publicIdentityTag)
        ? info.publicIdentityTag
        : (info.faction || info.publicIdentityTag || '');
      entry.faction = sanitizeContactFactionLabel(rawRegFaction, entry, info, freeMode);
      entry.tier = safeText(info.tier || '').trim();
      const mvuRecEarly = (mvuRolesEarly[cid] && typeof mvuRolesEarly[cid] === 'object') ? mvuRolesEarly[cid] : null;
      const mvuLifeText = safeText(mvuRecEarly?.生死状态 || '').trim();
      const mvuExplicitDead = Boolean(mvuLifeText && DEAD_STATUS_RE.test(mvuLifeText));
      const mvuAliveOverride = Boolean(
        mvuRecEarly
        && !mvuExplicitDead
        && (mvuLifeText === '存活' || mvuRecEarly.当前在场 === true),
      );
      const worldlineSurvivedOverride = Boolean(
        cid === 'MT-CHAR-PAUL-001' && paulSurvivedInWorldline && !mvuExplicitDead,
      );
      if (
        !freeMode
        && Number.isFinite(Number(info.deadFromChapter))
        && Number(info.deadFromChapter) > 0
        && chNum >= Number(info.deadFromChapter)
        && !mvuAliveOverride
        && !worldlineSurvivedOverride
      ) {
        entry.unavailable = true;
      }
      if (!freeMode && Number.isFinite(Number(info.firstVisibleChapter)) && Number(info.firstVisibleChapter) > chNum && !Object.prototype.hasOwnProperty.call(mvuRolesEarly, cid)) {
        entry.unavailable = true;
        entry.notYetIntroduced = true;
      }
      entry.affection = Number(info.initialAffection ?? 0) || 0;
      entry.affectionStage = affectionStageFor(entry.affection).name;
      entry.trust = Number(info.initialTrust ?? 0) || 0;
      entry.trustStage = trustStageFor(entry.trust).name;
      entry.formUnlockChapters = info.formUnlockChapters && typeof info.formUnlockChapters === 'object' ? { ...info.formUnlockChapters } : null;
      entry.forms = getUnlockedFormsForChar(info, stat, safeText(info.defaultForm || '').trim());
      entry.multiForm = entry.forms.length > 1;
      const chDefaultForm = (!freeMode && info.defaultFormByChapter && typeof info.defaultFormByChapter === 'object')
        ? safeText(info.defaultFormByChapter[chNum] || info.defaultFormByChapter[String(chNum)] || '').trim()
        : '';
      const preferredForm = chDefaultForm || safeText(info.defaultForm || '').trim();
      entry.currentForm = (entry.forms.length && preferredForm && entry.forms.includes(preferredForm))
        ? preferredForm
        : safeText(entry.forms[0] || preferredForm || '').trim();
      entry.avatarBg = safeText(info.avatarBg || '#38bdf8').trim();
      entry.avatarCrop = resolveAvatarCropMode(cid, info.avatarCrop || '');
      entry.monogram = maskedDisplayName
        ? maskedDisplayName.slice(0, 1)
        : safeText(info.monogram || entry.name.slice(0, 1)).trim();
      entry.avatarUrl = sanitizePortraitUrl(info.avatarUrl || info.portraitUrl || '');
      entry.portraitUrl = sanitizePortraitUrl(info.portraitUrl || info.avatarUrl || '');
      entry.portraitKind = resolvePortraitKind(info);
      const unlockedFormSet = new Set(entry.forms || []);
      const filterFormMap = rawMap => {
        if (!rawMap || typeof rawMap !== 'object') return {};
        const outMap = {};
        Object.entries(rawMap).forEach(([fk, fv]) => {
          if (!freeMode && entry.formUnlockChapters) {
            const req = Number(entry.formUnlockChapters[fk]);
            if (Number.isFinite(req) && req > chNum) return;
          }
          if (isSpoilerMasked && unlockedFormSet.size && !unlockedFormSet.has(fk)) return;
          const cleanUrl = sanitizePortraitUrl(fv);
          if (cleanUrl) outMap[fk] = cleanUrl;
        });
        return outMap;
      };
      entry.formAvatars = filterFormMap(info.formAvatars);
      entry.formPortraits = filterFormMap(info.formPortraits);
      entry.formPortraitsWide = filterFormMap(info.formPortraitsWide);
      entry.portraitWideUrl = resolveDualDomainWidePortraitUrl({
        id: cid,
        currentForm: entry.currentForm,
        portraitUrl: entry.portraitUrl,
        portraitWideUrl: info.portraitWideUrl || '',
        formPortraits: entry.formPortraits,
        formPortraitsWide: entry.formPortraitsWide,
      }, entry.currentForm, stat);
      entry.portraitVariants = getSafeVariantCatalog(cid, entry.currentForm, stat, {
        safeMode: readSafeMode(),
        includeDefault: false,
      });
      // UI-02 / AI-03: NEVER fall back to third-person wiki summary! Only use explicit spoiler-free phoneGreeting / greeting.
      const cleanGreet = safeText(info.phoneGreeting || info.greeting || '').trim();
      entry.phoneGreeting = cleanGreet;
      entry.greeting = cleanGreet;
      entry.source = 'registry';
    });

    // Source 2: Console parsed characters (Character Format v1 — supports both Console profile & raw parser shape)
    const parsedOutfitSlotsByCid = new Map();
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
        const regInfo = regChars[cid] || null;
        if (!entry.spoilerMasked) {
          entry.name = safeText(p.displayName || p.name || p.meta?.displayName || p.title?.replace(/^#\s*/, '') || entry.name).trim();
        }
        if (freeMode || (!entry.spoilerMasked && (!regInfo || regInfo.publicCodename === undefined))) {
          const parsedCode = sanitizePlayerFacingText(p.codename || bi.代号 || entry.codename);
          entry.codename = parsedCode === entry.name ? '' : parsedCode;
        }
        entry.workId = safeText(p.workId || p.worldId || p.meta?.workId || entry.workId).trim();
        entry.worldId = entry.workId;
        const parsedFaction = safeText(p.faction || bi.阵营 || '').trim();
        if (parsedFaction && (freeMode || !entry.spoilerMasked)) {
          const cleanParsedFaction = sanitizeContactFactionLabel(parsedFaction, entry, regInfo, freeMode);
          if (cleanParsedFaction && (freeMode || (!/表\s*[=＝：:]|里\s*[=＝：:]|前期|后期|公开身份|复仇者/.test(parsedFaction) && !entry.faction))) {
            entry.faction = cleanParsedFaction;
          }
        }
        if (freeMode || (!entry.spoilerMasked && !regInfo?.publicIdentityTag)) {
          const parsedIdent = sanitizeContactFactionLabel(p.identityTag || bi.身份定位 || '', entry, regInfo, freeMode);
          if (parsedIdent && (freeMode || !/表\s*[=＝：:]|里\s*[=＝：:]|前期|后期|公开身份|复仇者/.test(parsedIdent))) {
            entry.identity = parsedIdent;
          }
        }
        entry.tier = safeText(p.powerTier || bi.战力等级 || entry.tier).trim();
        const formsList = Array.isArray(p.forms) && p.forms.length ? p.forms : (Array.isArray(p.meta?.forms) ? p.meta.forms : []);
        if (formsList.length) {
          entry.forms = getUnlockedFormsForChar({ forms: formsList, formUnlockChapters: entry.formUnlockChapters || regInfo?.formUnlockChapters }, stat, entry.currentForm);
          entry.multiForm = entry.forms.length > 1;
          if (!entry.currentForm) entry.currentForm = safeText(p.defaultForm || entry.forms[0]);
        }
        if (p.appearanceSummary?.外貌) {
          const cleanParsedApp = cleanPhoneProfileFieldText(p.appearanceSummary.外貌);
          if (cleanParsedApp) entry.appearance = cleanParsedApp;
        }
        const parsedSlots = {
          上装: cleanPhoneProfileFieldText(p.appearanceSummary?.上装 || ''),
          下装: cleanPhoneProfileFieldText(p.appearanceSummary?.下装 || ''),
          饰品: cleanPhoneProfileFieldText(p.appearanceSummary?.饰品 || ''),
          其他: cleanPhoneProfileFieldText(p.appearanceSummary?.其他 || ''),
        };
        parsedOutfitSlotsByCid.set(cid, parsedSlots);
        const parsedOutfitJoined = joinPhoneProfileClauses([parsedSlots.上装, parsedSlots.下装, parsedSlots.饰品, parsedSlots.其他]);
        if (parsedOutfitJoined) entry.outfit = parsedOutfitJoined;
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
      if (c.name && !entry.spoilerMasked) entry.name = safeText(c.name).trim();
      if (c.codename && !entry.spoilerMasked) entry.codename = safeText(c.codename).trim();
      if (c.faction && !entry.spoilerMasked) entry.faction = safeText(c.faction).trim();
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
      const regInfo = regChars[cid] || null;
      entry.inMvu = true;
      entry.source = 'mvu';
      if (rec.显示名) {
        const mvuName = safeText(rec.显示名).trim();
        const unmaskedCanon = regInfo ? safeText(regInfo.displayName || regInfo.name || '').trim() : '';
        if (!(entry.spoilerMasked && unmaskedCanon && mvuName === unmaskedCanon)) {
          entry.name = mvuName;
        }
      }
      if (rec.代号 && !entry.spoilerMasked) entry.codename = safeText(rec.代号).trim();
      if (rec.阵营 && !entry.spoilerMasked) entry.faction = safeText(rec.阵营).trim();
      if (rec.身份标签 && !entry.spoilerMasked) entry.identity = safeText(rec.身份标签).trim();
      if (rec._战斗力 || rec.战力基准) entry.tier = safeText(rec._战斗力 || rec.战力基准).trim();
      if (Number.isFinite(Number(rec.好感度))) entry.affection = clamp(Number(rec.好感度), -100, 100);
      entry.affectionStage = safeText(rec._关系阶段 || affectionStageFor(entry.affection).name).trim();
      if (Number.isFinite(Number(rec.信任度))) entry.trust = clamp(Math.round(Number(rec.信任度)), 0, 100);
      entry.trustStage = safeText(rec._信任阶段 || trustStageFor(entry.trust).name).trim();
      entry.present = rec.当前在场 === true;
      entry.unavailable = Boolean(entry.unavailable || /死亡|已死|已故|阵亡|消亡|失联|封印|沉睡/.test(safeText(rec.生死状态)));
      if (rec.当前形态) entry.currentForm = safeText(rec.当前形态).trim();
      const mergedRawForms = [
        ...(Array.isArray(entry.forms) ? entry.forms : []),
        ...(Array.isArray(regInfo?.forms) ? regInfo.forms : []),
        ...(Array.isArray(rec.可用形态) ? rec.可用形态 : []),
      ];
      if (mergedRawForms.length) {
        entry.forms = getUnlockedFormsForChar({
          forms: mergedRawForms,
          formUnlockChapters: entry.formUnlockChapters || regInfo?.formUnlockChapters,
        }, stat, '');
      }
      if (entry.forms.length && (!entry.currentForm || !entry.forms.includes(entry.currentForm))) {
        entry.currentForm = entry.forms[0];
      }
      entry.multiForm = entry.forms.length > 1;
      if (regInfo) {
        const finalUnlockedSet = new Set(entry.forms || []);
        const finalChNum = getCurrentChapterNum(stat);
        const filterFinalMap = rawMap => {
          if (!rawMap || typeof rawMap !== 'object') return {};
          const out = {};
          Object.entries(rawMap).forEach(([fk, fv]) => {
            if (!freeMode && entry.formUnlockChapters) {
              const req = Number(entry.formUnlockChapters[fk]);
              if (Number.isFinite(req) && req > finalChNum) return;
            }
            if (entry.spoilerMasked && finalUnlockedSet.size && !finalUnlockedSet.has(fk)) return;
            const cleanUrl = sanitizePortraitUrl(fv);
            if (cleanUrl) out[fk] = cleanUrl;
          });
          return out;
        };
        entry.formAvatars = filterFinalMap(regInfo.formAvatars);
        entry.formPortraits = filterFinalMap(regInfo.formPortraits);
        entry.formPortraitsWide = filterFinalMap(regInfo.formPortraitsWide);
      }
      entry.portraitWideUrl = resolveDualDomainWidePortraitUrl(entry, entry.currentForm, stat);
      entry.portraitVariants = getSafeVariantCatalog(cid, entry.currentForm, stat, {
        safeMode: readSafeMode(),
        includeDefault: false,
      });
      if (entry.codename === entry.name) entry.codename = '';
      const liveAppearance = cleanPhoneProfileFieldText(rec.衣着覆写?.外貌 || rec.外观与衣着?.外貌 || '');
      if (liveAppearance) entry.appearance = liveAppearance;
      const outfitSlotKeys = ['上装', '下装', '饰品', '其他'];
      const hasMvuOutfit = outfitSlotKeys.some(k => Boolean(cleanPhoneProfileFieldText(rec.外观与衣着?.[k] || '')));
      const hasOverrideOutfit = outfitSlotKeys.some(k => Boolean(cleanPhoneProfileFieldText(rec.衣着覆写?.[k] || '')));
      if (hasOverrideOutfit || hasMvuOutfit) {
        const parsedSlots = parsedOutfitSlotsByCid.get(cid) || null;
        const liveOutfitClauses = outfitSlotKeys
          .map(k => cleanPhoneProfileFieldText(
            rec.衣着覆写?.[k]
            || rec.外观与衣着?.[k]
            || (!hasMvuOutfit ? (parsedSlots?.[k] || '') : '')
            || '',
          ))
          .filter(Boolean);
        const liveOutfitJoined = joinPhoneProfileClauses(liveOutfitClauses);
        if (liveOutfitJoined) entry.outfit = liveOutfitJoined;
      }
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
        `刚刚路过街区集市看到件挺有意思的小物件，等你忙完一起去看看？`,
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

  function listAvailablePresets() {
    const th = helperHost();
    const ctx = liveContext();
    const set = new Set();
    const addNames = raw => {
      if (Array.isArray(raw)) {
        raw.forEach(item => {
          const s = typeof item === 'string' ? item.trim() : safeText(item?.name || item?.title).trim();
          if (s) set.add(s);
        });
      } else if (raw && typeof raw === 'object') {
        Object.keys(raw).forEach(k => {
          const s = safeText(k).trim();
          if (s) set.add(s);
        });
      }
    };
    let loaded = '';
    try {
      const fn = th?.getPresetNames || (typeof getPresetNames === 'function' ? getPresetNames : HOST.getPresetNames);
      if (typeof fn === 'function') addNames(fn());
    } catch {}
    try {
      const fnL = th?.getLoadedPresetName || (typeof getLoadedPresetName === 'function' ? getLoadedPresetName : HOST.getLoadedPresetName);
      if (typeof fnL === 'function') loaded = safeText(fnL()).trim();
    } catch {}
    try {
      const pmOai = ctx?.getPresetManager?.('openai');
      if (pmOai) {
        addNames(pmOai.getAllPresets?.());
        if (!loaded) loaded = safeText(pmOai.getSelectedPresetName?.()).trim();
      }
    } catch {}
    try {
      const pmCur = ctx?.getPresetManager?.();
      if (pmCur) {
        addNames(pmCur.getAllPresets?.());
        if (!loaded) loaded = safeText(pmCur.getSelectedPresetName?.()).trim();
      }
    } catch {}
    try {
      addNames(ctx?.chatCompletionSettings?.preset_names);
      if (!loaded) loaded = safeText(ctx?.chatCompletionSettings?.preset_settings_openai || '').trim();
    } catch {}
    if (loaded) set.add(loaded);
    const names = [...set];
    return { names, loaded, supported: names.length > 0 };
  }

  function setLlmMode(mode, extra = {}) {
    const norm = normalizeLlmMode(mode);
    if (!norm) return { ok: false, error: `不支持的驱动模式：${mode}` };
    const res = saveSettings({ ...extra, llmMode: norm });
    if (res.ok && uiState.open) renderPhone();
    return res;
  }

  const activeLlmTimers = new Set();

  function withLlmTimeout(promise, timeoutMs = LLM_TIMEOUT_MS, label = '终端回复') {
    const ms = Math.max(50, Math.trunc(Number(timeoutMs) || LLM_TIMEOUT_MS));
    let timerId = null;
    const setT = typeof setTimeout === 'function' ? setTimeout : hostSetTimeout;
    const clearT = typeof clearTimeout === 'function' ? clearTimeout : hostClearTimeout;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timerId = setT(() => {
          activeLlmTimers.delete(timerId);
          const durLabel = ms >= 1000 ? `${Math.round(ms / 1000)}s` : `${ms}ms`;
          reject(new Error(`${label}请求超时（${durLabel}）`));
        }, ms);
        activeLlmTimers.add(timerId);
      }),
    ]).finally(() => {
      if (timerId !== null) {
        activeLlmTimers.delete(timerId);
        try { clearT(timerId); } catch {}
      }
    });
  }

  async function callPhoneLlm({ systemPrompt = '', userPrompt = '', contact = null, kind = 'dm', groupName = '', postTitle = '', userText = '', timeoutMs = LLM_TIMEOUT_MS } = {}) {
    const mode = normalizeLlmMode(phoneSettings.llmMode) || 'raw_main';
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

    let lastError = '';

    // Mode 3: custom_api (OpenAI-compatible endpoint)
    if (mode === 'custom_api') {
      const check = sanitizeApiEndpoint(phoneSettings.customEndpoint);
      const model = safeText(phoneSettings.customModel).trim();
      if (!check.ok || !model) {
        const note = check.error || '自定义 API 未配置模型名，已回退离线回复。';
        showToast(`⚠️ ${note}`, true);
        return {
          ok: true,
          mode: 'offline-fallback',
          text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
          error: note,
          note,
        };
      }
      const endpoint = /\/chat\/completions$/i.test(check.url)
        ? check.url
        : (/\/v\d+(?:beta)?$/i.test(check.url) ? `${check.url}/chat/completions` : `${check.url}/v1/chat/completions`);
      const fetchFn = HOST.fetch || globalThis.fetch;
      if (typeof fetchFn === 'function') {
        try {
          const resp = await withLlmTimeout(fetchFn(endpoint, {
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
          }), timeoutMs, '自定义接口');
          if (resp && resp.ok) {
            const data = await withLlmTimeout(resp.json(), timeoutMs, '自定义接口解析');
            const txt = safeText(data?.choices?.[0]?.message?.content || data?.content?.[0]?.text || '').trim();
            if (txt) return { ok: true, mode: 'custom_api', text: txt };
            lastError = '自定义接口返回空正文';
          } else {
            lastError = `自定义接口返回 HTTP ${resp?.status ?? '异常'}`;
          }
        } catch (err) {
          lastError = safeText(err?.message || err || '自定义接口请求失败');
        }
      } else {
        lastError = '当前环境未提供 fetch 接口';
      }
      const note = `自定义接口失败（${lastError || '网络不可达'}），已自动回退离线回复。`;
      showToast(`⚠️ ${note}`, true);
      return {
        ok: true,
        mode: 'offline-fallback',
        text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
        error: lastError,
        note,
      };
    }

    const th = helperHost();
    const genRaw = th?.generateRaw || (typeof generateRaw === 'function' ? generateRaw : HOST.generateRaw);
    const genMain = th?.generate || (typeof generate === 'function' ? generate : HOST.generate);

    // Mode 2: preset_main (TavernHelper.generate with optional selected preset)
    if (mode === 'preset_main' && typeof genMain === 'function') {
      try {
        const cfg = {
          user_input: `${PHONE_REQ_MARKER}\n${userPrompt}`,
          should_stream: false,
          injects: [{ role: 'system', content: fullSystem, position: 'in_chat', depth: 0, should_scan: false }],
        };
        const chosenPreset = safeText(phoneSettings.presetName || '').trim();
        if (chosenPreset && chosenPreset !== '__current__' && chosenPreset !== 'in_use') {
          cfg.preset_name = chosenPreset;
        }
        const out = await withLlmTimeout(genMain(cfg), timeoutMs, '预设直连');
        if (typeof out === 'string' && out.trim()) return { ok: true, mode: 'preset_main', text: out.trim() };
        lastError = '预设接口返回空正文';
      } catch (err) {
        lastError = safeText(err?.message || err || '预设接口调用异常');
      }
    }

    // Mode 1: raw_main (Direct TavernHelper.generateRaw without mainline preset bloat)
    try {
      if (typeof genRaw === 'function') {
        const out = await withLlmTimeout(genRaw({
          ordered_prompts: [
            { role: 'system', content: fullSystem },
            { role: 'user', content: userPrompt },
          ],
          should_stream: false,
        }), timeoutMs, '主接口直连');
        if (typeof out === 'string' && out.trim()) return { ok: true, mode: 'raw_main', text: out.trim() };
        lastError = lastError || '主接口返回空正文';
      }
      if (mode !== 'preset_main' && typeof genMain === 'function') {
        const out = await withLlmTimeout(genMain({
          user_input: `${fullSystem}\n\n${userPrompt}`,
          should_stream: false,
        }), timeoutMs, '宿主接口');
        if (typeof out === 'string' && out.trim()) return { ok: true, mode: 'preset_main', text: out.trim() };
        lastError = lastError || '宿主接口返回空正文';
      }
    } catch (err) {
      lastError = safeText(err?.message || err || '宿主接口调用异常');
    }

    // Graceful offline fallback with visible error notification when an active LLM call failed
    if (lastError) {
      showToast(`⚠️ 终端回复异常：${lastError}（已回退离线回复）`, true);
    }
    return {
      ok: true,
      mode: 'offline-fallback',
      text: generateOfflineReply({ contact, userText: userText || userPrompt, kind, groupName, postTitle }),
      ...(lastError ? { error: lastError, note: lastError } : {}),
    };
  }

  // =========================================================================
  // 9. APP 1 ENGINE: MESSAGES, GROUPS, STICKERS, ESCROW TRANSFER, MEMORY, SYNC
  // =========================================================================
  function ensureDmThread(roleId, stat = null) {
    if (!phoneState) loadPhoneState();
    const id = safeText(roleId).trim();
    if (!id || isCharacterExcluded(id, stat)) return null;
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
    const stat = getLiveStatData();
    const excludedSet = getExcludedIdSet(stat);
    const cleanName = safeText(name).trim() || '通讯小队群聊';
    const uniqMembers = [...new Set((Array.isArray(memberIds) ? memberIds : []).map(x => safeText(x).trim()).filter(x => x && x !== TX_PLAYER && !excludedSet.has(x)))];
    if (uniqMembers.length < 1) {
      return { ok: false, error: '请至少选择 1 位联系人加入群聊。' };
    }
    const groupId = uid('grp');
    const chatKey = `group:${groupId}`;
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

  function ensureThreadMemories(thread) {
    if (!thread || typeof thread !== 'object') return { starred: [], auto: [], autoMemoryPaused: false };
    if (!thread.memories || typeof thread.memories !== 'object') {
      thread.memories = { starred: [], auto: [], autoMemoryPaused: false };
    }
    if (!Array.isArray(thread.memories.starred)) thread.memories.starred = [];
    if (!Array.isArray(thread.memories.auto)) thread.memories.auto = [];
    thread.memories.autoMemoryPaused = Boolean(thread.memories.autoMemoryPaused);
    return thread.memories;
  }

  function isRememberableMessage(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.type === 'transfer' || msg.type === 'system' || msg.sender === 'system') return false;
    return true;
  }

  function rememberMessage(chatKeyOrRoleId, msgId, options = {}) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const { thread, chatKey } = resolved;
    const mem = ensureThreadMemories(thread);
    const bucket = options.bucket === 'auto' ? 'auto' : 'starred';
    const cap = bucket === 'auto' ? AUTO_MEMORY_CAP : STARRED_MEMORY_CAP;

    let text = safeText(options.text || '').trim();
    let sourceMessageId = '';
    let senderName = safeText(options.senderName || '').trim();

    if (msgId) {
      const msg = (thread.messages || []).find(m => m && m.id === msgId);
      if (!msg) return { ok: false, error: '未找到该条消息' };
      if (!isRememberableMessage(msg)) {
        return { ok: false, error: '转账卡片与系统消息不支持加入记忆。' };
      }
      sourceMessageId = msg.id;
      senderName = senderName || safeText(msg.senderName || '').trim();
      text = text || safeText(msg.text || '').trim();
    }
    if (!text) return { ok: false, error: '记忆内容不能为空' };

    const list = mem[bucket];
    const existing = sourceMessageId ? list.find(e => e.sourceMessageId === sourceMessageId) : null;
    let entry;
    if (existing) {
      existing.text = text.slice(0, 220);
      existing.updatedAt = getGameTimeLabel();
      entry = existing;
    } else {
      entry = {
        id: uid(bucket === 'auto' ? 'amem' : 'smem'),
        bucket,
        text: text.slice(0, 220),
        sourceMessageId,
        senderName: senderName || '会话记录',
        createdAt: getGameTimeLabel(),
      };
      list.push(entry);
      if (list.length > cap) {
        mem[bucket] = list.slice(-cap);
      }
    }
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, chatKey, entry: deepClone(entry), memories: getThreadMemories(chatKey) };
  }

  function getThreadMemories(chatKeyOrRoleId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { starred: [], auto: [], autoMemoryPaused: false, summary: '' };
    const mem = ensureThreadMemories(resolved.thread);
    return {
      starred: deepClone(mem.starred),
      auto: deepClone(mem.auto),
      autoMemoryPaused: Boolean(mem.autoMemoryPaused),
      summary: safeText(resolved.thread.memorySummary || ''),
    };
  }

  function editThreadMemory(chatKeyOrRoleId, bucket, memId, nextText) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const clean = safeText(nextText).trim();
    if (!clean) return { ok: false, error: '记忆内容不能为空' };
    const mem = ensureThreadMemories(resolved.thread);
    const list = bucket === 'auto' ? mem.auto : mem.starred;
    const item = list.find(e => e.id === memId);
    if (!item) return { ok: false, error: '未找到该记忆条目' };
    item.text = clean.slice(0, 220);
    item.updatedAt = getGameTimeLabel();
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, entry: deepClone(item) };
  }

  function deleteThreadMemory(chatKeyOrRoleId, bucket, memId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const mem = ensureThreadMemories(resolved.thread);
    const key = bucket === 'auto' ? 'auto' : 'starred';
    const before = mem[key].length;
    mem[key] = mem[key].filter(e => e.id !== memId);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: before !== mem[key].length, removed: before - mem[key].length };
  }

  function setAutoMemoryPaused(chatKeyOrRoleId, paused) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const mem = ensureThreadMemories(resolved.thread);
    mem.autoMemoryPaused = Boolean(paused);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, autoMemoryPaused: mem.autoMemoryPaused };
  }

  function clearThreadMemories(chatKeyOrRoleId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const mem = ensureThreadMemories(resolved.thread);
    mem.starred = [];
    mem.auto = [];
    resolved.thread.memorySummary = '';
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true };
  }

  function deleteMessage(chatKeyOrRoleId, msgId) {
    const resolved = resolveThread(chatKeyOrRoleId);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const { thread, chatKey } = resolved;
    const idx = (thread.messages || []).findIndex(m => m && m.id === msgId);
    if (idx < 0) return { ok: false, error: '未找到要删除的消息' };
    const [removed] = thread.messages.splice(idx, 1);

    // Automatically remove any linked memory entries (sourceMessageId === msgId)
    const mem = ensureThreadMemories(thread);
    const sBefore = mem.starred.length;
    const aBefore = mem.auto.length;
    mem.starred = mem.starred.filter(e => e.sourceMessageId !== msgId);
    mem.auto = mem.auto.filter(e => e.sourceMessageId !== msgId);
    const removedMemoryCount = (sBefore - mem.starred.length) + (aBefore - mem.auto.length);

    if (removed && removed.sender !== 'user' && thread.unread > 0) {
      thread.unread = Math.max(0, Math.min(thread.unread, thread.messages.filter(m => m.sender !== 'user' && m.sender !== 'system').length));
    }
    if (uiState.msgContextMenu && uiState.msgContextMenu.msgId === msgId) {
      uiState.msgContextMenu = null;
    }
    savePhoneState();
    emitUnreadIfChanged();
    if (uiState.open) renderPhone();
    return { ok: true, chatKey, deletedMsgId: msgId, removedMemoryCount };
  }

  function buildThreadMemoryContext(thread) {
    const mem = ensureThreadMemories(thread);
    const parts = [];
    if (thread?.memorySummary) parts.push(`摘要：${thread.memorySummary}`);
    if (mem.starred.length) {
      parts.push(`星标记忆：${mem.starred.map(e => `${e.senderName}:${e.text}`).join('；')}`);
    }
    if (mem.auto.length) {
      parts.push(`自动摘录：${mem.auto.slice(-6).map(e => `${e.senderName}:${e.text}`).join('；')}`);
    }
    return parts.join('\n');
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

  async function pushPhoneSyncToStory(summaryText, kindLabel = '通讯终端') {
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
      // Keep at most the latest 6 终端同步::* keys so prompt injection stays concise without touching climax/role/foreshadow keys
      const syncKeys = Object.keys(stat.剧情状态.待处理事件).filter(k => k.startsWith('终端同步::'));
      if (syncKeys.length > 6) {
        syncKeys.slice(0, syncKeys.length - 6).forEach(oldKey => { delete stat.剧情状态.待处理事件[oldKey]; });
      }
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

  async function autoSettleEscrowFromReply(chatKey, replyText) {
    const raw = safeText(replyText);
    const match = raw.match(/\[?\s*已确认收款(?:[:：]\s*([a-zA-Z0-9_-]+))?\s*\]?/);
    if (!match) return null;
    const explicitTxId = safeText(match[1] || '').trim();
    if (explicitTxId && phoneState?.transfers?.[explicitTxId]?.status === 'pending') {
      return acceptTransfer(chatKey, explicitTxId);
    }
    const resolved = resolveThread(chatKey);
    if (!resolved) return null;
    const msgs = resolved.thread.messages || [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i];
      if (m && m.type === 'transfer' && m.txId && phoneState?.transfers?.[m.txId]?.status === 'pending') {
        return acceptTransfer(resolved.chatKey, m.txId);
      }
    }
    return null;
  }

  async function sendMessage(chatKeyOrRoleId, text, options = {}) {
    const epoch = chatEpoch;
    const stat = getLiveStatData();
    const resolved = resolveThread(chatKeyOrRoleId, stat);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const clean = safeText(text).trim();
    if (!clean) return { ok: false, error: '消息不能为空' };
    if (uiState.dmSendingByChat[resolved.chatKey]) {
      return { ok: false, busy: true, error: '对方正在回复上一条消息，请稍候…' };
    }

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
    uiState.shouldScrollThreadToBottom = true;
    savePhoneState();
    if (uiState.open) renderPhone();

    let replyMsg = null;
    let settledTransfer = null;
    if (options.triggerReply !== false) {
      uiState.dmSendingByChat[resolved.chatKey] = true;
      uiState.shouldScrollThreadToBottom = true;
      if (uiState.open) renderPhone();
      try {
        const targetId = resolved.isGroup ? (resolved.thread.memberIds?.[0] || '') : resolved.id;
        const contact = findContact(targetId, stat) || { id: targetId, name: resolved.thread.title };
        const historySnippet = resolved.thread.messages.slice(-6).map(m => `${m.senderName}: ${m.text}`).join('\n');
        const memContext = buildThreadMemoryContext(resolved.thread);
        const llmRes = await callPhoneLlm({
          systemPrompt: `你是角色「${contact.name}」${contact.faction ? `（${contact.faction}）` : ''}。请以第一人称自然简短回复便携终端消息（1~2句）。若同意收下玩家发起的待收款转账，可在句尾附带 [已确认收款]。${memContext ? `\n${memContext}` : ''}`,
          userPrompt: `近期对话：\n${historySnippet}\n请直接输出回复正文：`,
          contact,
          kind: resolved.isGroup ? 'group' : 'dm',
          groupName: resolved.isGroup ? resolved.thread.title : '',
          userText: clean,
          ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
        });
        if (isDestroyed || epoch !== chatEpoch) {
          return { ok: false, stale: true, error: '会话已切换，已丢弃过期回复' };
        }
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
          // Auto-extract memory if not paused
          const mem = ensureThreadMemories(resolved.thread);
          if (!mem.autoMemoryPaused && safeText(replyMsg.text).trim().length >= 8) {
            mem.auto.push({
              id: uid('amem'),
              bucket: 'auto',
              text: safeText(replyMsg.text).trim().slice(0, 120),
              sourceMessageId: replyMsg.id,
              senderName: contact.name,
              createdAt: getGameTimeLabel(stat),
            });
            if (mem.auto.length > AUTO_MEMORY_CAP) mem.auto = mem.auto.slice(-AUTO_MEMORY_CAP);
          }
          const isViewing = uiState.open && uiState.activeApp === 'messages' && uiState.openChatKey === resolved.chatKey;
          if (!isViewing) {
            resolved.thread.unread = (Number(resolved.thread.unread) || 0) + 1;
          }
          uiState.shouldScrollThreadToBottom = true;
          savePhoneState();
          emitUnreadIfChanged();
          // Auto-settle pending escrow transfer when NPC reply includes [已确认收款]
          settledTransfer = await autoSettleEscrowFromReply(resolved.chatKey, replyMsg.text);
          if (isDestroyed || epoch !== chatEpoch) {
            return { ok: false, stale: true, error: '会话已切换，已取消过期同步' };
          }
          // AI-06 fix: autoSyncToStory defaults to syncing normal UI DM turns unless explicitly opted out
          if (phoneSettings.autoSyncToStory && options.syncToStory !== false) {
            await pushPhoneSyncToStory(`${playerName}向${contact.name}发消息“${clean.slice(0, 40)}”，对方回复“${llmRes.text.slice(0, 40)}”`, '终端对话');
          }
        }
      } finally {
        if (epoch === chatEpoch) {
          delete uiState.dmSendingByChat[resolved.chatKey];
          uiState.shouldScrollThreadToBottom = true;
          if (uiState.open && !isDestroyed) renderPhone();
        }
      }
    }
    return { ok: true, chatKey: resolved.chatKey, userMessage: userMsg, replyMessage: replyMsg, settledTransfer };
  }

  async function sendSticker(chatKeyOrRoleId, stickerIdOrTag, options = {}) {
    const stk = BUILTIN_STICKERS.find(s => s.id === stickerIdOrTag || s.tag === stickerIdOrTag) || BUILTIN_STICKERS[0];
    return sendMessage(chatKeyOrRoleId, `[表情:${stk.tag}]`, { ...options, type: 'sticker', stickerId: stk.id });
  }

  function getCurrentLastFloor() {
    const ctx = liveContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    return Math.max(0, chat.length - 1);
  }

  function parseGameHour(timeStr) {
    const m = safeText(timeStr).match(/(\d{1,2}):(\d{2})/);
    if (!m) return 8;
    return clamp(parseInt(m[1], 10), 0, 23);
  }

  function isHourInDndWindow(hour, startHour, endHour) {
    const hVal = clamp(Math.trunc(Number(hour) || 0), 0, 23);
    const sVal = clamp(Math.trunc(Number(startHour) || 0), 0, 23);
    const eVal = clamp(Math.trunc(Number(endHour) || 0), 0, 23);
    if (sVal === eVal) return hVal === sVal;
    if (sVal < eVal) return hVal >= sVal && hVal < eVal;
    // Cross-midnight range, e.g. 23 -> 7 blocks 23, 0, 1, 2, 3, 4, 5, 6
    return hVal >= sVal || hVal < eVal;
  }

  function getProactiveSettings() {
    if (!phoneState) loadPhoneState();
    phoneState.proactive = normalizeProactiveState(phoneState.proactive);
    return {
      globalEnabled: phoneSettings.proactiveGlobalEnabled !== false,
      ...deepClone(phoneState.proactive),
    };
  }

  function saveProactiveSettings(patch = {}) {
    if (!phoneState) loadPhoneState();
    if (patch.globalEnabled !== undefined) {
      saveSettings({ proactiveGlobalEnabled: Boolean(patch.globalEnabled) });
    }
    phoneState.proactive = normalizeProactiveState({
      ...phoneState.proactive,
      ...patch,
    });
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, settings: getProactiveSettings() };
  }

  function evaluateProactiveEligibility(options = {}) {
    if (!phoneState) loadPhoneState();
    const cfg = getProactiveSettings();
    const stat = options.stat || getLiveStatData();
    const turnRaw = options.currentTurn !== undefined ? options.currentTurn : options.turnIndex;
    const turn = (turnRaw !== undefined && turnRaw !== null && Number.isFinite(Number(turnRaw)))
      ? Math.max(0, Math.trunc(Number(turnRaw)))
      : getCurrentLastFloor();
    const timeStr = options.gameTime || options.currentTime || getGameTimeLabel(stat);
    const hour = (options.hour !== undefined && options.hour !== null && Number.isFinite(Number(options.hour)))
      ? clamp(Math.trunc(Number(options.hour)), 0, 23)
      : parseGameHour(timeStr);
    const targetRoleId = safeText(options.roleId || options.contactId || '').trim();

    if (!cfg.globalEnabled) {
      return { eligible: false, reason: 'global_disabled', hour, turn, triggerProbability: cfg.triggerProbability, candidates: [] };
    }
    if (cfg.dndEnabled && isHourInDndWindow(hour, cfg.dndStartHour, cfg.dndEndHour)) {
      return { eligible: false, reason: 'dnd_window', hour, turn, triggerProbability: cfg.triggerProbability, candidates: [] };
    }
    if (!options.ignoreInterval && cfg.lastCheckTurn >= 0 && (turn - cfg.lastCheckTurn) < cfg.checkInterval) {
      return { eligible: false, reason: 'interval_not_reached', hour, turn, triggerProbability: cfg.triggerProbability, candidates: [] };
    }

    const excludedSet = getExcludedIdSet(stat);
    const absentCanonSet = getReplacedAbsentCanonIdSet(stat);
    if (targetRoleId && (excludedSet.has(targetRoleId) || absentCanonSet.has(targetRoleId))) {
      return {
        eligible: false,
        reason: excludedSet.has(targetRoleId) ? 'excluded_from_worldline' : 'replaced_protagonist_absent',
        hour,
        turn,
        triggerProbability: cfg.triggerProbability,
        candidates: [],
      };
    }

    const filterSet = new Set(cfg.contactFilterIds || []);
    const contacts = getMergedContacts(stat);
    const reasonsById = {};
    const candidates = [];

    contacts.forEach(c => {
      if (excludedSet.has(c.id)) { reasonsById[c.id] = 'excluded_from_worldline'; return; }
      if (absentCanonSet.has(c.id)) { reasonsById[c.id] = 'replaced_protagonist_absent'; return; }
      if (c.unavailable) { reasonsById[c.id] = 'unavailable'; return; }
      if (cfg.contactFilterMode === 'exclude' && filterSet.has(c.id)) { reasonsById[c.id] = 'filtered_out'; return; }
      if (cfg.contactFilterMode === 'allow' && !filterSet.has(c.id)) { reasonsById[c.id] = 'filtered_out'; return; }
      const dm = phoneState.chats?.[c.id];
      if (cfg.skipUnreadThreads && dm && Number(dm.unread) > 0) { reasonsById[c.id] = 'unread_skipped'; return; }
      const lastT = cfg.lastContactTurn?.[c.id];
      if (lastT !== undefined && cfg.contactCooldownTurns > 0 && (turn - Number(lastT)) < cfg.contactCooldownTurns) {
        reasonsById[c.id] = 'cooldown';
        return;
      }
      const weight = Number((1 + (cfg.affectionWeight > 0 ? (Math.max(0, c.affection) / 100) * cfg.affectionWeight : 0)).toFixed(3));
      candidates.push({ id: c.id, name: c.name, affection: c.affection, weight });
    });

    if (targetRoleId) {
      const matched = candidates.find(c => c.id === targetRoleId);
      if (!matched) {
        return {
          eligible: false,
          reason: reasonsById[targetRoleId] || 'contact_not_found',
          hour,
          turn,
          triggerProbability: cfg.triggerProbability,
          candidates: [],
        };
      }
      return {
        eligible: true,
        reason: 'ok',
        hour,
        turn,
        triggerProbability: cfg.triggerProbability,
        candidates: [matched],
      };
    }

    return {
      eligible: candidates.length > 0,
      reason: candidates.length ? 'ok' : 'no_eligible_contacts',
      hour,
      turn,
      triggerProbability: cfg.triggerProbability,
      candidates,
    };
  }

  function pruneStaleProactiveMessages(currentLastFloorOverride = null) {
    if (!phoneState) loadPhoneState();
    const lastFloor = currentLastFloorOverride !== null && currentLastFloorOverride !== undefined
      ? Math.max(0, Math.trunc(Number(currentLastFloorOverride)))
      : getCurrentLastFloor();
    let prunedCount = 0;

    const pruneThread = thread => {
      if (!thread || !Array.isArray(thread.messages)) return;
      const kept = [];
      const removedIds = new Set();
      let removedUnread = 0;
      thread.messages.forEach(m => {
        if (m && m.isProactive === true && Number.isFinite(Number(m.sourceFloor)) && Number(m.sourceFloor) > lastFloor) {
          prunedCount += 1;
          removedIds.add(m.id);
          removedUnread += 1;
        } else {
          kept.push(m);
        }
      });
      if (removedIds.size) {
        thread.messages = kept;
        const mem = ensureThreadMemories(thread);
        mem.starred = mem.starred.filter(e => !removedIds.has(e.sourceMessageId));
        mem.auto = mem.auto.filter(e => !removedIds.has(e.sourceMessageId));
        thread.unread = Math.max(0, (Number(thread.unread) || 0) - removedUnread);
      }
    };

    Object.values(phoneState.chats || {}).forEach(pruneThread);
    Object.values(phoneState.groups || {}).forEach(pruneThread);

    if (prunedCount > 0) {
      savePhoneState();
      emitUnreadIfChanged(true);
      if (uiState.open) renderPhone();
    }
    return { ok: true, lastFloor, prunedCount, unreadCount: getUnreadCount() };
  }

  async function triggerProactiveMessage(roleIdOrOpts = '', options = {}) {
    return withActionLock('proactive-trigger', async () => {
      const epoch = chatEpoch;
      if (!phoneState) loadPhoneState();
      let roleId = '';
      let opts = options && typeof options === 'object' ? { ...options } : {};
      if (roleIdOrOpts && typeof roleIdOrOpts === 'object') {
        opts = { ...roleIdOrOpts, ...opts };
        roleId = safeText(opts.roleId || opts.contactId || '').trim();
      } else {
        roleId = safeText(roleIdOrOpts || '').trim();
      }
      const stat = getLiveStatData();
      const excludedSet = getExcludedIdSet(stat);
      if (roleId && excludedSet.has(roleId)) {
        return { ok: false, blocked: true, reason: 'excluded_from_worldline', error: '该角色已从当前世界线剔除，无法发来消息' };
      }
      const scopedContacts = getProactiveSettingsContacts(stat);
      const allAvailContacts = getMergedContacts(stat).filter(c => !c.unavailable && !c.notYetIntroduced && !excludedSet.has(c.id));
      const contacts = scopedContacts.length ? scopedContacts : allAvailContacts;
      if (opts.respectRules) {
        const elig = evaluateProactiveEligibility({ roleId, stat, ignoreInterval: Boolean(opts.ignoreInterval) });
        if (!elig.eligible) return { ok: false, blocked: true, reason: elig.reason };
        if (!roleId && elig.candidates.length) {
          const totalW = elig.candidates.reduce((s, c) => s + c.weight, 0);
          let r = Math.random() * (totalW || 1);
          for (const cand of elig.candidates) {
            r -= cand.weight;
            if (r <= 0) { roleId = cand.id; break; }
          }
        }
      }
      const chosen = (roleId && (contacts.find(c => c.id === roleId) || allAvailContacts.find(c => c.id === roleId))) || contacts[0];
      if (!chosen) return { ok: false, error: '暂无可发来消息的联系人' };
      const dm = ensureDmThread(chosen.id, stat);
      const llmRes = await callPhoneLlm({
        systemPrompt: `你是角色「${chosen.name}」，请主动给玩家发一条简短自然的便携终端消息（1~2句）。`,
        userPrompt: `当前地点：${safeText(stat?.世界?.地点?.显示名 || getActiveWorld(stat)?.defaultLocation?.name || '当前地点')}，请主动打个招呼或分享一个小发现。`,
        contact: chosen,
        kind: 'proactive',
      });
      if (isDestroyed || epoch !== chatEpoch) {
        return { ok: false, stale: true, error: '会话已切换，已丢弃过期主动来信' };
      }
      const sourceFloor = (opts.sourceFloor !== undefined && opts.sourceFloor !== null && Number.isFinite(Number(opts.sourceFloor)))
        ? Math.max(0, Math.trunc(Number(opts.sourceFloor)))
        : getCurrentLastFloor();
      const msg = {
        id: uid('in'),
        sender: chosen.id,
        senderName: chosen.name,
        type: 'text',
        text: llmRes.text || generateOfflineReply({ contact: chosen, kind: 'proactive' }),
        time: getGameTimeLabel(stat),
        isProactive: true,
        sourceFloor,
      };
      dm.messages.push(msg);
      dm.lastActive = Date.now();
      const isViewing = uiState.open && uiState.activeApp === 'messages' && uiState.openChatKey === dm.chatKey;
      if (!isViewing) {
        dm.unread = (Number(dm.unread) || 0) + 1;
      }
      phoneState.proactive = normalizeProactiveState(phoneState.proactive);
      phoneState.proactive.lastCheckTurn = sourceFloor;
      phoneState.proactive.lastContactTurn[chosen.id] = sourceFloor;
      savePhoneState();
      emitUnreadIfChanged();
      showToast(`✉ ${chosen.name} 发来了一条新消息`);
      if (uiState.open) renderPhone();
      return { ok: true, chatKey: dm.chatKey, message: msg, sourceFloor, unreadCount: getUnreadCount() };
    });
  }

  // 650ms Hold-to-Transfer Review & Anti-Misclick Confirmation (pure timer, zero biometrics)
  let transferHoldTimer = null;
  let transferHoldInterval = null;

  function clearTransferHoldTimers() {
    if (transferHoldTimer) {
      hostClearTimeout(transferHoldTimer);
      transferHoldTimer = null;
    }
    if (transferHoldInterval) {
      try {
        if (typeof HOST.clearInterval === 'function') HOST.clearInterval(transferHoldInterval);
        else clearInterval(transferHoldInterval);
      } catch {}
      transferHoldInterval = null;
    }
  }

  function openTransferReview({ chatKey = '', threadId = '', toId = '', recipientId: rawRecipientId = '', currencyId = 'primary', amount = 0, note = '' } = {}) {
    if (!phoneState) loadPhoneState();
    const stat = getLiveStatData();
    const amt = Math.trunc(Number(amount));
    if (!Number.isSafeInteger(amt) || amt <= 0 || amt > TX_MAX_AMOUNT) {
      return { ok: false, error: '转账金额必须为大于 0 的整数' };
    }
    const effectiveTo = safeText(toId || rawRecipientId).trim();
    const targetKey = chatKey || threadId || (effectiveTo ? `dm:${effectiveTo}` : '');
    const resolved = resolveThread(targetKey, stat);
    if (!resolved) return { ok: false, error: '未找到目标会话' };
    const recipientId = resolved.isGroup ? safeText(effectiveTo || resolved.thread.memberIds?.[0] || '').trim() : resolved.id;
    if (!recipientId || recipientId === TX_PLAYER) return { ok: false, error: '请选择有效的收款角色' };
    const contact = findContact(recipientId, stat);
    const cur = resolveCurrency(currencyId, stat);
    const snapshotBalance = getWalletBalance(TX_PLAYER, cur.id, stat);
    if (snapshotBalance < amt) {
      return { ok: false, error: `${cur.name}余额不足（当前 ${snapshotBalance}）` };
    }
    clearTransferHoldTimers();
    uiState.transferReview = {
      chatKey: resolved.chatKey,
      toId: recipientId,
      toName: safeText(contact?.name || recipientId).trim(),
      currencyId: cur.id,
      currencyName: cur.name,
      amount: amt,
      note: safeText(note).replace(/[\[\]\r\n｜|]+/g, ' ').trim().slice(0, 60),
      snapshotBalance,
      holding: false,
      progress: 0,
      startedAt: 0,
      error: '',
    };
    if (uiState.open) renderPhone();
    return { ok: true, review: { ...uiState.transferReview } };
  }

  function updateTransferProgressBarDom(pct) {
    try {
      const overlay = DOC?.getElementById?.(OVERLAY_ID);
      const fill = overlay?.querySelector?.('[data-ks-transfer-progress="1"]');
      if (fill) fill.style.width = `${clamp(pct, 0, 100)}%`;
    } catch {}
  }

  function cancelTransferHold() {
    clearTransferHoldTimers();
    if (uiState.transferReview) {
      uiState.transferReview.holding = false;
      uiState.transferReview.progress = 0;
      uiState.transferReview.startedAt = 0;
      updateTransferProgressBarDom(0);
    }
    return { ok: true, cancelled: true, holding: false, progress: 0 };
  }

  async function confirmTransferNow() {
    clearTransferHoldTimers();
    const rev = uiState.transferReview;
    if (!rev) return { ok: false, error: '当前没有待核对的转账单' };
    rev.holding = false;
    const liveBalance = getWalletBalance(TX_PLAYER, rev.currencyId);
    if (liveBalance !== rev.snapshotBalance) {
      const prevSnap = rev.snapshotBalance;
      rev.progress = 0;
      rev.error = `余额已变化（核对时 ${prevSnap} → 当前 ${liveBalance}），已拦截提交，请重新核对后再次按住确认。`;
      rev.snapshotBalance = liveBalance;
      showToast(rev.error, true);
      if (uiState.open) renderPhone();
      return {
        ok: false,
        balanceChanged: true,
        snapshotBalance: prevSnap,
        currentBalance: liveBalance,
        error: rev.error,
      };
    }
    const res = await sendTransfer({
      chatKey: rev.chatKey,
      toId: rev.toId,
      currencyId: rev.currencyId,
      amount: rev.amount,
      note: rev.note,
    });
    if (res.ok) {
      uiState.transferReview = null;
      uiState.showTransferDrawer = false;
      showToast(`✅ 已转出托管 ${rev.amount} ${rev.currencyName}`);
      if (uiState.open) renderPhone();
    } else {
      rev.progress = 0;
      rev.error = res.error || '转账失败';
      showToast(rev.error, true);
      if (uiState.open) renderPhone();
    }
    return res;
  }

  function startTransferHold(reviewSpec = null) {
    if (reviewSpec && typeof reviewSpec === 'object') {
      const opened = openTransferReview(reviewSpec);
      if (!opened.ok) return opened;
    }
    const rev = uiState.transferReview;
    if (!rev) return { ok: false, error: '当前没有待核对的转账单' };
    clearTransferHoldTimers();
    rev.holding = true;
    rev.progress = 0;
    rev.error = '';
    rev.startedAt = Date.now();
    const setInt = typeof HOST.setInterval === 'function' ? HOST.setInterval.bind(HOST) : setInterval;
    transferHoldInterval = setInt(() => {
      if (!uiState.transferReview || !uiState.transferReview.holding) {
        clearTransferHoldTimers();
        return;
      }
      const elapsed = Date.now() - uiState.transferReview.startedAt;
      const pct = Math.min(100, Math.round((elapsed / HOLD_CONFIRM_MS) * 100));
      uiState.transferReview.progress = pct;
      updateTransferProgressBarDom(pct);
    }, 45);
    transferHoldTimer = hostSetTimeout(() => {
      if (uiState.transferReview && uiState.transferReview.holding) {
        uiState.transferReview.progress = 100;
        updateTransferProgressBarDom(100);
        confirmTransferNow().catch(() => {});
      }
    }, HOLD_CONFIRM_MS);
    return { ok: true, holding: true, holdMs: HOLD_CONFIRM_MS, snapshotBalance: rev.snapshotBalance };
  }

  // Transfer + Escrow + Accept + Refund (writes MVU 持有._终端托管 & 持有._收支账本)
  async function sendTransfer({ chatKey = '', toId = '', currencyId = 'primary', amount = 0, note = '' } = {}) {
    return withActionLock('transfer-send', async () => {
      const epoch = chatEpoch;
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
          failReason = `${cur.name}余额不足（当前 ${curBal.toLocaleString('en-US')}）`;
          return false;
        }
        if (cur.isPrimary) {
          s.持有.金钱 = Math.max(0, curBal - amt);
        } else {
          s.持有.多币种[cur.id] = Math.max(0, curBal - amt);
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
        appendLedger(s.持有, `向 ${toName} 转出托管 -${amt.toLocaleString('en-US')} ${cur.name}${cleanNote ? `（${cleanNote}）` : ''}`, s);
        return true;
      }, { source: 'phone-transfer-send', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) {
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
        text: `[转账: ${amt.toLocaleString('en-US')} ${cur.name}${cleanNote ? `｜${cleanNote}` : ''}｜待收款]`,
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
    });
  }

  async function settleTransfer(chatKeyOrRoleId, txId, action = 'accept') {
    return withActionLock(`tx:${txId}`, async () => {
      const epoch = chatEpoch;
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
          if (cur.isPrimary) s.持有.金钱 = Math.min(TX_MAX_AMOUNT, curBal + tx.amount);
          else s.持有.多币种[cur.id] = Math.min(TX_MAX_AMOUNT, curBal + tx.amount);
          appendLedger(s.持有, `托管退回 +${tx.amount.toLocaleString('en-US')} ${cur.name}（原收款方：${tx.toName}）`, s);
        } else {
          if (!s.角色状态 || typeof s.角色状态 !== 'object') s.角色状态 = {};
          if (!s.角色状态[tx.toId] || typeof s.角色状态[tx.toId] !== 'object') {
            const contact = findContact(tx.toId, s) || { id: tx.toId, name: tx.toName };
            s.角色状态[tx.toId] = buildZodCharacterRecord(contact, { sourceLabel: '终端转账建立档案', present: false }, s);
          }
          const targetRole = s.角色状态[tx.toId];
          if (cur.isPrimary) {
            targetRole.金钱 = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(Number(targetRole.金钱) || 0)) + tx.amount);
          } else {
            if (!targetRole.多币种 || typeof targetRole.多币种 !== 'object') targetRole.多币种 = {};
            targetRole.多币种[cur.id] = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(Number(targetRole.多币种[cur.id]) || 0)) + tx.amount);
          }
          appendLedger(s.持有, `${tx.toName} 已收下托管款 ${tx.amount.toLocaleString('en-US')} ${cur.name}`, s);
        }
        delete holds[txId];
        if (Object.keys(holds).length === 0) delete s.持有._终端托管;
        return true;
      }, { source: `phone-transfer-${action}`, refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) {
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
          m.text = `[转账: ${tx.amount.toLocaleString('en-US')} ${cur.name}${tx.note ? `｜${tx.note}` : ''}｜${statusLabel}]`;
        }
        resolved.thread.messages.push({
          id: uid('txsys'),
          sender: 'system',
          senderName: '系统',
          type: 'system',
          text: action === 'refund'
            ? `已退还向 ${tx.toName} 发起的 ${tx.amount.toLocaleString('en-US')} ${cur.name} 转账（资金已原路退回）。`
            : `${tx.toName} 已收下 ${tx.amount.toLocaleString('en-US')} ${cur.name} 转账。`,
          time: nowTime,
        });
      }
      savePhoneState();
      showToast(action === 'refund' ? `已退还 ${tx.amount.toLocaleString('en-US')} ${cur.name}` : `${tx.toName} 已确认收款`);
      if (uiState.open) renderPhone();
      return { ok: true, txId, status: tx.status, transfer: { ...tx }, balance: getWalletBalance(TX_PLAYER, cur.id) };
    });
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
                  authorId: safeText(c.authorId || '').trim(),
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
                authorId: safeText(p.authorId || '').trim(),
                recommendedCharIds: Array.isArray(p.recommendedCharIds) ? [...p.recommendedCharIds] : (Array.isArray(p.recommendedCharacters) ? [...p.recommendedCharacters] : []),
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
    const stat = getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    if (phoneState.forum.seededWorldIds.includes(wId)) return;
    const { starterPosts } = getRegistryForumData(wId, false);
    const existingIds = new Set(phoneState.forum.posts.map(p => p.id));
    starterPosts.forEach(p => {
      if (!existingIds.has(p.id)) phoneState.forum.posts.push(p);
    });
    if (!phoneState.forum.moments.length) {
      const contacts = getMergedContacts(stat);
      const first = contacts[0];
      const activeLoc = safeText(stat?.世界?.地点?.显示名 || getActiveWorld(stat)?.defaultLocation?.name || '当前据点');
      phoneState.forum.moments.push({
        id: `mom_init_${wId}`,
        workId: wId,
        author: first?.name || getTerminalTitle(),
        authorId: first?.id || '',
        body: '便携终端朋友圈频道已联通！随时记录旅途见闻与同伴动态。',
        location: activeLoc,
        likes: 5,
        liked: false,
        comments: [],
        createdAt: getGameTimeLabel(stat),
      });
    }
    phoneState.forum.seededWorldIds.push(wId);
  }

  function getForumPosts(workId = null, crossWorld = false, statOverride = null) {
    if (!phoneState) loadPhoneState();
    const stat = statOverride || getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    seedWorldForumData(wId);
    const excludedSet = getExcludedIdSet(stat);
    const excludedNames = getExcludedCharacterNames(excludedSet, stat);
    const isExcludedAuthor = (aidRaw, authorRaw) => {
      if (!excludedSet.size) return false;
      const aid = safeText(aidRaw || '').trim();
      if (aid === TX_PLAYER) return false;
      if (aid && excludedSet.has(aid)) return true;
      const aName = safeText(authorRaw || '').trim();
      if (aName && excludedNames.has(aName)) return true;
      return false;
    };
    return (phoneState.forum.posts || [])
      .filter(p => {
        if (!p || typeof p !== 'object') return false;
        if (!crossWorld && p.workId && p.workId !== wId) return false;
        if (isExcludedAuthor(p.authorId, p.author)) return false;
        return true;
      })
      .map(p => ({
        ...p,
        recommendedCharIds: filterRecommendedCharList(p.recommendedCharIds, excludedSet, excludedNames),
        comments: Array.isArray(p.comments)
          ? p.comments.filter(c => !isExcludedAuthor(c?.authorId, c?.author))
          : [],
      }));
  }

  function getMoments(workId = null, crossWorld = false, statOverride = null) {
    if (!phoneState) loadPhoneState();
    const stat = statOverride || getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    seedWorldForumData(wId);
    const excludedSet = getExcludedIdSet(stat);
    const excludedNames = getExcludedCharacterNames(excludedSet, stat);
    const isExcludedAuthor = (aidRaw, authorRaw) => {
      if (!excludedSet.size) return false;
      const aid = safeText(aidRaw || '').trim();
      if (aid === TX_PLAYER) return false;
      if (aid && excludedSet.has(aid)) return true;
      const aName = safeText(authorRaw || '').trim();
      if (aName && excludedNames.has(aName)) return true;
      return false;
    };
    return (phoneState.forum.moments || [])
      .filter(m => {
        if (!m || typeof m !== 'object') return false;
        if (!crossWorld && m.workId && m.workId !== wId) return false;
        if (isExcludedAuthor(m.authorId, m.author)) return false;
        return true;
      })
      .map(m => ({
        ...m,
        comments: Array.isArray(m.comments)
          ? m.comments.filter(c => !isExcludedAuthor(c?.authorId, c?.author))
          : [],
      }));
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
  function formatGroupedNumbersInText(raw) {
    const str = safeText(raw);
    if (!str) return '';
    return str.replace(/\b(\d{4,})\b/g, (match, digits, offset, full) => {
      const prev = offset > 0 ? full[offset - 1] : '';
      const next = offset + match.length < full.length ? full[offset + match.length] : '';
      if (prev === '.' || prev === '-' || next === '.' || next === '-') return match;
      const n = Number(digits);
      return Number.isFinite(n) ? n.toLocaleString('en-US') : match;
    });
  }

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
      if (typeof rawReward === 'string' && rawReward.trim()) out.label = formatGroupedNumbersInText(rawReward.trim());
    } else if (typeof rawReward === 'number' && Number.isFinite(rawReward)) {
      out.money = Math.max(0, Math.round(rawReward));
    } else if (typeof rawReward === 'string') {
      const m = rawReward.match(/(\d[\d,]*)/);
      if (m) out.money = Math.max(0, Math.round(Number(m[1].replace(/,/g, ''))));
      out.label = formatGroupedNumbersInText(rawReward.trim());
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
      if (out.money > 0) parts.push(`${out.money.toLocaleString('en-US')} ${primary.name}`);
      Object.entries(out.currencies).forEach(([cid, n]) => {
        parts.push(`${n.toLocaleString('en-US')} ${resolveCurrency(cid, stat).name}`);
      });
      out.label = parts.join(' + ') || '荣誉奖励';
    } else {
      out.label = formatGroupedNumbersInText(out.label);
    }
    return out;
  }

  function getRegistryBounties(workId = null) {
    const reg = getRegistry();
    const wId = workId || getActiveWorkId();
    const worldsMap = getRegWorldsMap();
    const world = worldsMap[wId];
    let list = Array.isArray(world?.bountyPools) ? world.bountyPools : null;
    if (!list) {
      const top = reg.bountyPools || reg.KS_BOUNTY_POOLS;
      if (Array.isArray(top)) {
        list = top.filter(b => (!b.workId && !b.worldId) || b.workId === wId || b.worldId === wId);
      } else if (top && typeof top === 'object' && Array.isArray(top[wId])) {
        list = top[wId];
      }
    }
    if (!list || !list.length) {
      const fbWorld = FALLBACK_REGISTRY.worlds[wId] || (!world ? FALLBACK_REGISTRY.worlds['silver-palace'] : null);
      list = fbWorld?.bountyPools || [];
    }
    return list;
  }

  function seedWorldBounties(workId = null) {
    if (!phoneState) return;
    const stat = getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    const list = getRegistryBounties(wId);
    list.forEach((raw, idx) => {
      const id = safeText(raw.id || `${wId.toUpperCase()}-BNT-${String(idx + 1).padStart(3, '0')}`).trim();
      const issuer = safeText(raw.issuer || '');
      const issuerId = safeText(raw.issuerId || raw.charId || raw.contactId || '').trim();
      const location = safeText(raw.location || '');
      const recommendedCharIds = Array.isArray(raw.recommendedCharIds)
        ? [...raw.recommendedCharIds]
        : (Array.isArray(raw.recommendedCharacters) ? [...raw.recommendedCharacters] : []);
      if (!phoneState.bounties.items[id]) {
        phoneState.bounties.items[id] = {
          id,
          workId: safeText(raw.worldId || raw.workId || wId),
          title: safeText(raw.title || id),
          difficulty: safeText(raw.difficulty || '普通'),
          issuer,
          issuerId,
          location,
          recommendedCharIds,
          description: safeText(raw.description || raw.desc || ''),
          reward: normalizeBountyReward(raw.reward, stat, raw),
          status: 'available', // 'available' | 'active' | 'completed' | 'claimed'
          acceptedAt: '',
          completedAt: '',
          claimedAt: '',
        };
      } else {
        const cur = phoneState.bounties.items[id];
        if (!cur.issuer && issuer) cur.issuer = issuer;
        if (!cur.issuerId && issuerId) cur.issuerId = issuerId;
        if (!cur.location && location) cur.location = location;
        if (!Array.isArray(cur.recommendedCharIds) && recommendedCharIds.length) {
          cur.recommendedCharIds = recommendedCharIds;
        }
      }
    });
    if (!phoneState.bounties.seededWorldIds.includes(wId)) {
      phoneState.bounties.seededWorldIds.push(wId);
    }
  }

  function getBounties(workId = null, statOverride = null) {
    if (!phoneState) loadPhoneState();
    const stat = statOverride || getLiveStatData();
    const wId = workId || getActiveWorkId(stat);
    seedWorldBounties(wId);
    const excludedSet = getExcludedIdSet(stat);
    const excludedNames = getExcludedCharacterNames(excludedSet, stat);
    return Object.values(phoneState.bounties.items)
      .filter(b => {
        if (!b || (workId && b.workId !== wId)) return false;
        if (excludedSet.size && isBountyExcluded(b, excludedSet, excludedNames)) return false;
        return true;
      })
      .map(b => (
        Array.isArray(b.recommendedCharIds) && b.recommendedCharIds.length && excludedSet.size
          ? { ...b, recommendedCharIds: filterRecommendedCharList(b.recommendedCharIds, excludedSet, excludedNames) }
          : b
      ));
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
    return withActionLock(`bounty-claim:${bountyId}`, async () => {
      const epoch = chatEpoch;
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
          s.持有.金钱 = Math.min(TX_MAX_AMOUNT, getWalletBalance(TX_PLAYER, 'primary', s) + reward.money);
        }
        Object.entries(reward.currencies || {}).forEach(([cid, delta]) => {
          const n = Math.max(0, Math.trunc(Number(delta) || 0));
          if (n <= 0) return;
          const cur = resolveCurrency(cid, s);
          if (cur.isPrimary) {
            s.持有.金钱 = Math.min(TX_MAX_AMOUNT, getWalletBalance(TX_PLAYER, 'primary', s) + n);
          } else {
            s.持有.多币种[cur.id] = Math.min(TX_MAX_AMOUNT, getWalletBalance(TX_PLAYER, cur.id, s) + n);
          }
        });
        appendLedger(s.持有, `委托达成「${item.title}」奖励入账：${reward.label}`, s);
        return true;
      }, { source: 'phone-bounty-claim', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) {
        return { ok: false, error: commitRes.error || '委托奖励入账失败' };
      }

      item.status = 'claimed';
      item.completedAt = item.completedAt || getGameTimeLabel(stat);
      item.claimedAt = getGameTimeLabel(stat);
      savePhoneState();
      showToast(`已领取委托奖励：${reward.label}`);
      if (uiState.open) renderPhone();
      return {
        ok: true,
        bounty: deepClone(item),
        reward,
        balance: getWalletBalance(TX_PLAYER, primary.id),
      };
    });
  }

  // =========================================================================
  // 12. APP 5 ENGINE: CROSS-WORLD GACHA / 跨界结缘 (REVERSE POOL + WISH-TRACK + SHARED PITY + ARRIVAL MODES)
  // =========================================================================
  async function setCrossWorldPoolEnabled(enabled) {
    const nextVal = Boolean(enabled);
    const res = await commitPhoneStatChanges(s => {
      if (!s.控制 || typeof s.控制 !== 'object') s.控制 = {};
      s.控制.跨作品启用 = nextVal;
      return true;
    }, { source: 'phone-cross-world-toggle', refreshStatus: true });
    if (!res.ok) return { ok: false, error: res.error || '更新跨界结缘池状态失败' };
    showToast(nextVal ? '✨ 已重新开启跨界结缘池' : '🌙 已将跨界结缘池设为休眠（纯原著模式）');
    if (uiState.open) renderPhone();
    return { ok: true, enabled: nextVal };
  }

  function collectReverseCrossWorldSources(activeWorldId) {
    const reg = getRegistry();
    const worldsMap = getRegWorldsMap();
    const allCharsMap = getRegCharactersMap();
    const excludedSet = getExcludedIdSet();
    const chars = [];
    const curios = [];
    const seenCharKeys = new Set();
    const seenCurioKeys = new Set();

    const addChar = (raw, fallbackOriginId, fallbackOriginName) => {
      if (!raw || typeof raw !== 'object') return;
      const originId = safeText(raw.originWorldId || raw.worldId || raw.workId || fallbackOriginId).trim();
      if (!originId || originId === activeWorldId) return;
      const cid = safeText(raw.charId || raw.targetId || raw.id).trim();
      if (!cid || seenCharKeys.has(cid) || excludedSet.has(cid)) return;
      seenCharKeys.add(cid);
      const regChar = allCharsMap[cid] || null;
      const originWorld = worldsMap[originId] || FALLBACK_REGISTRY.worlds[originId] || null;
      const originName = safeText(raw.originWorldName || originWorld?.name || fallbackOriginName || originId).trim();
      const displayName = safeText(raw.displayName || regChar?.displayName || regChar?.name || raw.name || cid).trim();
      const rawRarity = safeText(raw.rarity || 'SSR').toUpperCase();
      const rarity = rawRarity.startsWith('SR') ? 'SR' : 'SSR';
      chars.push({
        id: safeText(raw.id || `CW-${cid}`).trim(),
        charId: cid,
        originWorldId: originId,
        originWorldName: originName,
        name: safeText(raw.name || `${displayName}${originName ? ` · ${originName}` : ''}`).trim(),
        displayName,
        rarity,
        kind: 'character',
        type: 'character',
        faction: safeText(raw.faction || regChar?.faction || '').trim(),
        tier: safeText(raw.tier || regChar?.tier || '').trim(),
        multiForm: Boolean(raw.multiForm ?? regChar?.multiForm ?? ((regChar?.forms?.length || 0) > 1)),
        defaultForm: safeText(raw.defaultForm || regChar?.defaultForm || regChar?.forms?.[0] || '').trim(),
        forms: Array.isArray(raw.forms) && raw.forms.length ? [...raw.forms] : (Array.isArray(regChar?.forms) ? [...regChar.forms] : []),
        avatarUrl: sanitizePortraitUrl(regChar?.avatarUrl || raw.avatarUrl || raw.portraitUrl || regChar?.portraitUrl || ''),
        formAvatars: (regChar?.formAvatars && typeof regChar.formAvatars === 'object' && Object.keys(regChar.formAvatars).length)
          ? { ...regChar.formAvatars }
          : (raw.formAvatars && typeof raw.formAvatars === 'object' ? { ...raw.formAvatars } : {}),
        portraitUrl: sanitizePortraitUrl(regChar?.portraitUrl || raw.portraitUrl || regChar?.avatarUrl || raw.avatarUrl || ''),
        formPortraits: (regChar?.formPortraits && typeof regChar.formPortraits === 'object' && Object.keys(regChar.formPortraits).length)
          ? { ...regChar.formPortraits }
          : (raw.formPortraits && typeof raw.formPortraits === 'object' ? { ...raw.formPortraits } : {}),
        portraitWideUrl: sanitizePortraitUrl(regChar?.portraitWideUrl || raw.portraitWideUrl || ''),
        formPortraitsWide: (regChar?.formPortraitsWide && typeof regChar.formPortraitsWide === 'object' && Object.keys(regChar.formPortraitsWide).length)
          ? { ...regChar.formPortraitsWide }
          : (raw.formPortraitsWide && typeof raw.formPortraitsWide === 'object' ? { ...raw.formPortraitsWide } : {}),
        portraitKind: resolvePortraitKind({ id: cid, portraitKind: regChar?.portraitKind || raw.portraitKind || '' }),
        wbProId: raw.wbProId ?? regChar?.wbProId ?? null,
        wbLiteId: raw.wbLiteId ?? regChar?.wbLiteId ?? null,
        avatarBg: safeText(raw.avatarBg || regChar?.avatarBg || originWorld?.themeColor || '#38bdf8').trim(),
        description: safeText(raw.description || raw.desc || regChar?.summary || `来自「${originName}」的跨界结缘伙伴。`).trim(),
      });
    };

    const addCurio = (raw, fallbackOriginId, fallbackOriginName) => {
      if (!raw || typeof raw !== 'object') return;
      const originId = safeText(raw.originWorldId || raw.worldId || raw.workId || fallbackOriginId).trim();
      if (!originId || originId === activeWorldId) return;
      const itemId = safeText(raw.id || raw.name).trim();
      if (!itemId || seenCurioKeys.has(itemId)) return;
      seenCurioKeys.add(itemId);
      const originWorld = worldsMap[originId] || FALLBACK_REGISTRY.worlds[originId] || null;
      const originName = safeText(raw.originWorldName || originWorld?.name || fallbackOriginName || originId).trim();
      const rawRarity = safeText(raw.rarity || 'R').toUpperCase();
      const rarity = rawRarity.startsWith('SSR') ? 'SSR' : (rawRarity.startsWith('SR') ? 'SR' : 'R');
      const rawType = safeText(raw.type || raw.kind || 'item').toLowerCase();
      curios.push({
        ...raw,
        id: itemId,
        originWorldId: originId,
        originWorldName: originName,
        rarity,
        kind: rawType === 'currency' ? 'currency' : 'item',
        type: rawType,
        slot: safeText(raw.slot || (rawType === 'equipment' ? '装备' : (rawType === 'material' ? '素材' : '背包'))),
        description: safeText(raw.description || raw.desc || `来自「${originName}」的跨界奇物。`).trim(),
      });
    };

    const ingestSourceBlock = (src, wIdHint = '', wNameHint = '') => {
      if (!src || typeof src !== 'object') return;
      const originId = safeText(src.originWorldId || src.worldId || src.id || wIdHint).trim();
      const originName = safeText(src.originWorldName || src.worldName || src.name || wNameHint).trim();
      if (Array.isArray(src.characters)) src.characters.forEach(c => addChar(c, originId, originName));
      if (Array.isArray(src.curios)) src.curios.forEach(it => addCurio(it, originId, originName));
      if (Array.isArray(src.items)) {
        src.items.forEach(it => {
          if (isPoolCharacterItem(it)) addChar(it, originId, originName);
          else addCurio(it, originId, originName);
        });
      }
    };

    // 1. Primary source: KS_REGISTRY.crossWorldSources
    const cwTop = reg.crossWorldSources || reg.KS_CROSS_WORLD_SOURCES;
    if (Array.isArray(cwTop)) {
      cwTop.forEach(block => ingestSourceBlock(block));
    } else if (cwTop && typeof cwTop === 'object') {
      Object.entries(cwTop).forEach(([k, block]) => ingestSourceBlock(block, k, worldsMap[k]?.name || ''));
    }

    // 2. Per-world crossWorldPool declarations across all registered worlds
    Object.values(worldsMap).forEach(w => {
      if (!w || w.id === activeWorldId) return;
      if (w.crossWorldPool) ingestSourceBlock(w.crossWorldPool, w.id, w.name);
      // Fallback: if a registered world has characters but no explicit crossWorldPool.characters, include non-disabled chars
      if (!chars.some(c => c.originWorldId === w.id) && w.characters) {
        const list = Array.isArray(w.characters) ? w.characters : Object.values(w.characters);
        list.filter(c => c && !c.defaultDisabled).slice(0, 8).forEach(c => addChar(c, w.id, w.name));
      }
    });

    // 3. Minimal fallback if only 1 world exists in an isolated unit mock
    if (!chars.length && !curios.length) {
      Object.values(FALLBACK_REGISTRY.worlds).forEach(w => {
        if (w.id !== activeWorldId && w.crossWorldPool) ingestSourceBlock(w.crossWorldPool, w.id, w.name);
      });
    }

    return { chars, curios };
  }

  function getRegistryGachaPools(workId = null) {
    const reg = getRegistry();
    const wId = workId || getActiveWorkId();
    const allCharsMap = getRegCharactersMap();
    const pools = [];
    const filterReverseItems = items => (Array.isArray(items) ? items : []).filter(it => {
      if (!it || typeof it !== 'object') return false;
      const origin = safeText(it.originWorldId || it.worldId || it.workId || '').trim();
      if (origin && origin === wId) return false;
      const cid = safeText(it.charId || it.targetId || '').trim();
      if (cid && allCharsMap[cid]) {
        const chOrigin = safeText(allCharsMap[cid].worldId || allCharsMap[cid].workId || '').trim();
        if (chOrigin && chOrigin === wId) return false;
      }
      return true;
    });

    const pushPool = raw => {
      if (!raw || typeof raw !== 'object') return;
      const pid = safeText(raw.id || 'cross_character_up').trim();
      if (pools.some(p => p.id === pid)) return;
      const hardPity = Math.max(2, Math.trunc(Number(raw.hardPity ?? raw.pityHard ?? 10) || 10));
      const softPityStart = clamp(Math.trunc(Number(raw.softPityStart ?? Math.max(1, hardPity - 3)) || 7), 1, hardPity);
      const wishDefault = clamp(Number(raw.wishConfig?.defaultDirectRate ?? 55), 0, 100);
      const dupRates = raw.duplicateConversion?.rates || {};
      const filteredItems = filterReverseItems(raw.items);
      if (!filteredItems.length) return;
      pools.push({
        id: pid,
        name: safeText(raw.name || raw.title || '跨界结缘池'),
        subtitle: safeText(raw.subtitle || ''),
        workId: wId,
        pityGroup: safeText(raw.pityGroup || 'ks_cross_world_shared').trim(),
        currency: safeText(raw.currencyId || raw.currency || 'cross_beacon').trim(),
        cost: Math.max(1, Math.trunc(Number(raw.cost ?? 1) || 1)),
        tenCost: Math.max(1, Math.trunc(Number(raw.tenPullCost ?? raw.tenCost ?? ((raw.cost || 1) * 10)) || 10)),
        softPityStart,
        hardPity,
        pityHard: hardPity,
        wishConfig: {
          enabled: raw.wishConfig?.enabled !== false,
          defaultDirectRate: wishDefault,
        },
        duplicateConversion: {
          currencyId: safeText(raw.duplicateConversion?.currencyId || 'primary').trim(),
          rates: {
            SSR: Math.max(0, Math.round(Number(dupRates.SSR ?? 800) || 800)),
            SR: Math.max(0, Math.round(Number(dupRates.SR ?? 300) || 300)),
            R: Math.max(0, Math.round(Number(dupRates.R ?? 100) || 100)),
          },
        },
        defaultWeights: normalizeGachaRates(
          { ...(raw.defaultRates || raw.defaultWeights || raw.weights || { SSR: 5, SR: 20, R: 75 }), wishDirectRate: wishDefault },
          { SSR: 5, SR: 20, R: 75, wishDirectRate: wishDefault },
        ),
        items: filteredItems,
      });
    };

    // 1. Prefer registry's buildReverseCrossWorldPools(wId, reg) if present
    const builderFn = typeof buildReverseCrossWorldPools === 'function'
      ? buildReverseCrossWorldPools
      : (typeof reg.buildReverseCrossWorldPools === 'function' ? reg.buildReverseCrossWorldPools : null);
    if (builderFn) {
      try {
        const built = builderFn(wId, reg);
        if (Array.isArray(built)) built.forEach(pushPool);
      } catch {}
    }

    // 2. Dynamic runtime reverse cross-world pool synthesis (strictly originWorldId !== activeWorldId!)
    if (!pools.length) {
      const { chars, curios } = collectReverseCrossWorldSources(wId);
      const otherWorldIds = [...new Set([...chars, ...curios].map(x => x.originWorldId).filter(Boolean))];
      const otherWorldNames = [...new Set([...chars, ...curios].map(x => x.originWorldName).filter(Boolean))];
      const fallbackOriginId = otherWorldIds[0] || Object.keys(getRegWorldsMap()).find(id => id !== wId) || 'cross-world';
      const fallbackOriginName = otherWorldNames[0] || '异界来客';
      const primaryName = getWorldCurrencies(null, wId).primary.name;
      const voucherFiller = {
        id: `CW-VOUCHER-${fallbackOriginId}`,
        originWorldId: fallbackOriginId,
        originWorldName: fallbackOriginName,
        name: `跨界汇兑凭证（${primaryName}）`,
        rarity: 'R',
        type: 'currency',
        kind: 'currency',
        currencyId: 'primary',
        amount: 250,
        value: 250,
        quantity: 1,
        description: `可直接在当前世界兑换 250 ${primaryName} 的跨界通行汇票。`,
      };
      const srCurios = curios.filter(c => c.rarity === 'SR');
      const rCurios = curios.filter(c => c.rarity === 'R');
      const ssrCurios = curios.filter(c => c.rarity === 'SSR');

      // Pool 1: cross_character_up ("跨界角色 UP 池")
      const charUpItems = [
        ...chars,
        ...(srCurios.length ? srCurios : curios.slice(0, 3)),
        ...(rCurios.length ? rCurios : [voucherFiller]),
      ];
      if (!charUpItems.some(it => it.rarity === 'R')) charUpItems.push(voucherFiller);
      pushPool({
        id: 'cross_character_up',
        name: '跨界角色 UP 池',
        subtitle: `定向召唤异界同伴（来源：${otherWorldNames.join(' / ') || '异界'}）`,
        pityGroup: 'ks_cross_world_shared',
        currencyId: 'cross_beacon',
        cost: 1,
        tenPullCost: 10,
        softPityStart: 7,
        hardPity: 10,
        defaultRates: { SSR: 5, SR: 20, R: 75 },
        wishConfig: { enabled: true, defaultDirectRate: 55 },
        duplicateConversion: { currencyId: 'primary', rates: { SSR: 800, SR: 300, R: 100 } },
        items: charUpItems,
      });

      // Pool 2: cross_curio_mixed ("跨界奇物综合池") — balanced representation across ALL non-active worlds
      const pickBalancedPerWorld = (items, perWorldCap) => {
        const counts = new Map();
        const picked = [];
        items.forEach(it => {
          const oid = safeText(it.originWorldId || '').trim() || '_';
          const n = counts.get(oid) || 0;
          if (n < perWorldCap) {
            counts.set(oid, n + 1);
            picked.push(it);
          }
        });
        return picked;
      };
      const featuredCurios = ssrCurios.length
        ? ssrCurios
        : pickBalancedPerWorld(srCurios, 1).map(it => ({ ...it, id: `${it.id}-EX`, rarity: 'SSR', quality: '传说' }));
      const featuredChars = pickBalancedPerWorld(chars, 2);
      const curioMixedItems = [
        ...featuredCurios,
        ...featuredChars,
        ...curios,
        voucherFiller,
      ];
      pushPool({
        id: 'cross_curio_mixed',
        name: '跨界奇物综合池',
        subtitle: `跨界武装、奇物与旅伴综合结缘（来源：${otherWorldNames.join(' / ') || '异界'}）`,
        pityGroup: 'ks_cross_world_shared',
        currencyId: 'cross_beacon',
        cost: 1,
        tenPullCost: 10,
        softPityStart: 7,
        hardPity: 10,
        defaultRates: { SSR: 5, SR: 20, R: 75 },
        wishConfig: { enabled: true, defaultDirectRate: 55 },
        duplicateConversion: { currencyId: 'primary', rates: { SSR: 800, SR: 300, R: 100 } },
        items: curioMixedItems,
      });
    }

    return pools;
  }

  function getActiveCrossWorldPools(workId = null) {
    return getRegistryGachaPools(workId);
  }

  function getWishStorageKey(pool) {
    return `${pool.workId || getActiveWorkId()}::${pool.id}`;
  }

  function getSavedWishTargetId(pool) {
    if (!phoneState?.gacha?.wishTargets) return '';
    const scoped = safeText(phoneState.gacha.wishTargets[getWishStorageKey(pool)] || '').trim();
    if (scoped) return scoped;
    const legacy = safeText(phoneState.gacha.wishTargets[pool.id] || '').trim();
    if (legacy && (pool.items || []).some(it => it.id === legacy || it.charId === legacy)) {
      return legacy;
    }
    return '';
  }

  function getActiveGachaPool(poolId = '') {
    const pools = getRegistryGachaPools();
    if (poolId) {
      const found = pools.find(p => p.id === poolId);
      if (found) return found;
    }
    return pools[0];
  }

  function isPoolCharacterItem(item) {
    if (!item || typeof item !== 'object') return false;
    const rawKind = safeText(item.kind || item.type || '').toLowerCase();
    return rawKind === 'character'
      || Boolean(item.charId)
      || /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/.test(safeText(item.id));
  }

  function getPoolWishCandidates(pool) {
    const items = Array.isArray(pool?.items) ? pool.items : [];
    const featured = items.filter(it => isPoolCharacterItem(it) || safeText(it.rarity).toUpperCase().startsWith('SSR'));
    return featured.length ? featured : items;
  }

  function getPityBucket(pool) {
    if (!phoneState) loadPhoneState();
    const g = phoneState.gacha;
    if (!g.pityByGroup || typeof g.pityByGroup !== 'object') g.pityByGroup = {};
    if (!g.pityByPool || typeof g.pityByPool !== 'object') g.pityByPool = {};
    const shared = g.sharedPityEnabled !== false;
    if (shared) {
      const gKey = pool.pityGroup || pool.id;
      if (!g.pityByGroup[gKey]) g.pityByGroup[gKey] = { pity: Number(g.pity) || 0, srPity: Number(g.srPity) || 0 };
      return g.pityByGroup[gKey];
    }
    if (!g.pityByPool[pool.id]) g.pityByPool[pool.id] = { pity: 0, srPity: 0 };
    return g.pityByPool[pool.id];
  }

  function setSharedPityEnabled(enabled) {
    if (!phoneState) loadPhoneState();
    phoneState.gacha.sharedPityEnabled = Boolean(enabled);
    savePhoneState();
    if (uiState.open) renderPhone();
    return { ok: true, sharedPityEnabled: phoneState.gacha.sharedPityEnabled };
  }

  function setWishTarget(poolId, targetId = '', wishDirectRate = undefined) {
    if (uiState.gachaSettling) {
      return { ok: false, locked: true, error: '结缘结算进行中，定轨配置已暂时锁定。' };
    }
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    if (!phoneState.gacha.wishTargets || typeof phoneState.gacha.wishTargets !== 'object') {
      phoneState.gacha.wishTargets = {};
    }
    if (wishDirectRate !== undefined && wishDirectRate !== null && wishDirectRate !== '') {
      const rateSave = saveGachaRates({ wishDirectRate }, pool.id);
      if (!rateSave.ok) return rateSave;
    }
    const cleanTarget = safeText(targetId).trim();
    const wKey = getWishStorageKey(pool);
    if (!cleanTarget) {
      delete phoneState.gacha.wishTargets[wKey];
      delete phoneState.gacha.wishTargets[pool.id];
      savePhoneState();
      if (uiState.open) renderPhone();
      const odds = computeNextPullOdds(pool.id);
      return { ok: true, poolId: pool.id, wishTargetId: '', wishDirectRate: odds.wishDirectRate, odds };
    }
    const candidates = getPoolWishCandidates(pool);
    const matched = candidates.find(it => it.id === cleanTarget || it.charId === cleanTarget || it.name === cleanTarget || it.displayName === cleanTarget);
    if (!matched) return { ok: false, error: '当前卡池未找到该定轨目标' };
    const resolvedId = safeText(matched.charId || matched.id).trim();
    phoneState.gacha.wishTargets[wKey] = resolvedId;
    savePhoneState();
    showToast(`🎯 已定轨「${matched.displayName || matched.name}」`);
    if (uiState.open) renderPhone();
    const odds = computeNextPullOdds(pool.id);
    return { ok: true, poolId: pool.id, wishTargetId: resolvedId, wishDirectRate: odds.wishDirectRate, odds };
  }

  function getGachaRates(poolId = '') {
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    const pid = pool.id;
    const saved = phoneState.gachaRates?.[pid] || phoneState.gachaRates?._default || null;
    return normalizeGachaRates(saved || pool.defaultWeights, pool.defaultWeights);
  }

  function computeNextPullOdds(poolId = '') {
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    const rates = getGachaRates(pool.id);
    const bucket = getPityBucket(pool);
    const currentPity = Math.max(0, Math.trunc(Number(bucket.pity) || 0));
    const currentSrPity = Math.max(0, Math.trunc(Number(bucket.srPity) || 0));
    const nextPull = currentPity + 1;
    const hardPity = pool.hardPity;
    const softPityStart = pool.softPityStart;
    const baseSsrProb = rates.pct.SSR / 100;
    const baseSrProb = rates.pct.SR / 100;
    const baseRProb = rates.pct.R / 100;

    let effectiveSsrProb = baseSsrProb;
    if (nextPull >= hardPity) {
      effectiveSsrProb = 1;
    } else if (nextPull >= softPityStart && hardPity > softPityStart) {
      const ramp = (nextPull - softPityStart + 1) / (hardPity - softPityStart + 1);
      effectiveSsrProb = Math.min(1, baseSsrProb + (1 - baseSsrProb) * ramp);
    }

    let effectiveSrProb = 0;
    let effectiveRProb = 0;
    const remain = Math.max(0, 1 - effectiveSsrProb);
    if (currentSrPity + 1 >= 10) {
      effectiveSrProb = remain;
      effectiveRProb = 0;
    } else {
      const lowSum = baseSrProb + baseRProb;
      if (lowSum > 0) {
        effectiveSrProb = remain * (baseSrProb / lowSum);
        effectiveRProb = remain * (baseRProb / lowSum);
      } else {
        effectiveSrProb = 0;
        effectiveRProb = remain;
      }
    }

    const wishTargetId = getSavedWishTargetId(pool);
    const wishItem = wishTargetId
      ? (pool.items || []).find(it => it.id === wishTargetId || it.charId === wishTargetId)
      : null;
    const wishDirectRate = rates.wishDirectRate;
    const ssrPoolItems = (pool.items || []).filter(it => safeText(it.rarity).toUpperCase().startsWith('SSR'));
    let wishTargetHitProb = 0;
    if (wishItem) {
      const directProb = effectiveSsrProb * (wishDirectRate / 100);
      const otherSsr = ssrPoolItems.filter(it => it !== wishItem);
      const fallbackProb = otherSsr.length === 0 ? effectiveSsrProb * (1 - wishDirectRate / 100) : 0;
      wishTargetHitProb = Math.min(1, directProb + fallbackProb);
    }

    return {
      poolId: pool.id,
      poolName: pool.name,
      pityGroup: pool.pityGroup,
      sharedPityEnabled: phoneState.gacha.sharedPityEnabled !== false,
      currentPity,
      nextPullNumber: nextPull,
      softPityStart,
      hardPity,
      inSoftPity: nextPull >= softPityStart && nextPull < hardPity,
      isHardPityNext: nextPull >= hardPity,
      baseSsrPct: rates.pct.SSR,
      effectiveSsrPct: Number((effectiveSsrProb * 100).toFixed(2)),
      effectiveSrPct: Number((effectiveSrProb * 100).toFixed(2)),
      effectiveRPct: Number((effectiveRProb * 100).toFixed(2)),
      wishTargetId,
      wishTargetName: wishItem ? safeText(wishItem.displayName || wishItem.name) : '',
      wishDirectRate,
      wishTargetHitPct: Number((wishTargetHitProb * 100).toFixed(2)),
    };
  }

  function saveGachaRates(rates, poolId = '') {
    if (uiState.gachaSettling) {
      return { ok: false, locked: true, error: '结缘结算进行中，概率面板已暂时锁定。' };
    }
    if (!phoneState) loadPhoneState();
    const pool = getActiveGachaPool(poolId);
    const pid = pool.id;
    const existing = getGachaRates(pid);
    const mergedInput = {
      SSR: rates?.SSR ?? rates?.ssr ?? existing.SSR,
      SR: rates?.SR ?? rates?.sr ?? existing.SR,
      R: rates?.R ?? rates?.r ?? existing.R,
      wishDirectRate: rates?.wishDirectRate ?? rates?.wishRate ?? existing.wishDirectRate,
    };
    const normalized = normalizeGachaRates(mergedInput, pool.defaultWeights);
    if (!phoneState.gachaRates || typeof phoneState.gachaRates !== 'object') phoneState.gachaRates = {};
    phoneState.gachaRates[pid] = {
      SSR: normalized.SSR,
      SR: normalized.SR,
      R: normalized.R,
      wishDirectRate: normalized.wishDirectRate,
    };
    if (!poolId) {
      phoneState.gachaRates._default = { ...phoneState.gachaRates[pid] };
    }
    uiState.rateDraft = {
      poolId: pid,
      SSR: normalized.SSR,
      SR: normalized.SR,
      R: normalized.R,
      wishDirectRate: normalized.wishDirectRate,
      dirty: false,
    };
    persistGachaRatesToLocal(phoneState.gachaRates);
    savePhoneState();
    showToast(`🎲 已保存概率（SSR ${normalized.pct.SSR}% / SR ${normalized.pct.SR}% / R ${normalized.pct.R}% · 定轨 ${normalized.wishDirectRate}%）`);
    if (uiState.open) renderPhone();
    return { ok: true, poolId: pid, rates: normalized };
  }

  // Anti-misclick: ONLY fills form draft inputs (dirty = true), does NOT save or persist until user clicks Save!
  function resetGachaRateForm(poolId = '') {
    if (uiState.gachaSettling) {
      return { ok: false, locked: true, error: '结缘结算进行中，概率面板已暂时锁定。' };
    }
    const pool = getActiveGachaPool(poolId);
    const def = pool.defaultWeights;
    uiState.rateDraft = {
      poolId: pool.id,
      SSR: def.SSR,
      SR: def.SR,
      R: def.R,
      wishDirectRate: def.wishDirectRate,
      dirty: true,
    };
    showToast('已恢复默认数值到表单（尚未保存，请点击「保存概率」生效）');
    if (uiState.open) renderPhone();
    return { ok: true, poolId: pool.id, draft: { ...uiState.rateDraft }, dirty: true, persisted: false };
  }

  function resetGachaRates(poolId = '') {
    const pool = getActiveGachaPool(poolId);
    return saveGachaRates(pool.defaultWeights, pool.id);
  }

  function rollSingleFromPool(pool, rates, forceMinRarity = '', ownedCharSet = new Set(), primaryName = '货币') {
    const g = phoneState.gacha;
    const bucket = getPityBucket(pool);
    const odds = computeNextPullOdds(pool.id);

    bucket.pity = (Number(bucket.pity) || 0) + 1;
    bucket.srPity = (Number(bucket.srPity) || 0) + 1;
    g.totalPulls = (Number(g.totalPulls) || 0) + 1;

    let rarity = 'R';
    if (odds.isHardPityNext || forceMinRarity === 'SSR') {
      rarity = 'SSR';
    } else if (forceMinRarity === 'SR' || bucket.srPity >= 10) {
      const ssrChance = odds.effectiveSsrPct / 100;
      rarity = Math.random() < ssrChance ? 'SSR' : 'SR';
    } else {
      const roll = Math.random() * 100;
      if (roll < odds.effectiveSsrPct) rarity = 'SSR';
      else if (roll < odds.effectiveSsrPct + odds.effectiveSrPct) rarity = 'SR';
      else rarity = 'R';
    }

    if (rarity === 'SSR') {
      bucket.pity = 0;
      bucket.srPity = 0;
    } else if (rarity === 'SR') {
      bucket.srPity = 0;
    }
    // Mirror active bucket into legacy top-level fields
    g.pity = bucket.pity;
    g.srPity = bucket.srPity;

    const items = Array.isArray(pool.items) ? pool.items : [];
    const byRarity = r => items.filter(it => safeText(it.rarity).toUpperCase().startsWith(r));
    let poolBucket = byRarity(rarity);
    if (!poolBucket.length) poolBucket = byRarity('SR');
    if (!poolBucket.length) poolBucket = byRarity('SSR');
    if (!poolBucket.length) poolBucket = items;

    // Wish-Track resolution on SSR hit
    const wishTargetId = getSavedWishTargetId(pool);
    const wishItem = wishTargetId
      ? poolBucket.find(it => it.id === wishTargetId || it.charId === wishTargetId)
      : null;
    let picked = null;
    let wishHit = false;
    if (rarity === 'SSR' && wishItem) {
      if (Math.random() * 100 < rates.wishDirectRate) {
        picked = wishItem;
        wishHit = true;
      } else {
        const others = poolBucket.filter(it => it !== wishItem);
        picked = others.length ? others[Math.floor(Math.random() * others.length)] : wishItem;
        wishHit = picked === wishItem;
      }
    }
    if (!picked) {
      picked = poolBucket[Math.floor(Math.random() * poolBucket.length)] || {
        id: `ks_prize_${rarity}`,
        name: `跨界${rarity}纪念物`,
        rarity,
        kind: 'item',
        desc: '来自跨界结缘的纪念物。',
      };
    }

    const rawKind = safeText(picked.kind || picked.type || 'item').toLowerCase();
    const isChar = isPoolCharacterItem(picked);
    const charId = isChar ? safeText(picked.charId || picked.id).trim() : '';
    const originWorldId = safeText(picked.originWorldId || picked.worldId || '').trim();
    const originWorldName = safeText(picked.originWorldName || getRegWorldsMap()[originWorldId]?.name || originWorldId).trim();
    const pickedAvatarUrl = isChar
      ? (resolveDualDomainAvatarUrl({ id: charId, defaultForm: picked.defaultForm || '', avatarUrl: picked.avatarUrl || '', portraitUrl: picked.portraitUrl || '' }, picked.defaultForm || '') || sanitizePortraitUrl(picked.avatarUrl || picked.portraitUrl || ''))
      : sanitizePortraitUrl(picked.avatarUrl || picked.portraitUrl || '');
    const pickedPortraitUrl = isChar
      ? (resolveDualDomainPortraitUrl({ id: charId, defaultForm: picked.defaultForm || '', portraitUrl: picked.portraitUrl || '', avatarUrl: picked.avatarUrl || '' }, picked.defaultForm || '') || sanitizePortraitUrl(picked.portraitUrl || picked.avatarUrl || ''))
      : sanitizePortraitUrl(picked.portraitUrl || picked.avatarUrl || '');
    const pickedPortraitKind = resolvePortraitKind({ id: charId, portraitKind: picked.portraitKind || '' });

    // Duplicate & Full-Pool Conversion check
    const allPoolCharIds = [...new Set(items.filter(isPoolCharacterItem).map(it => safeText(it.charId || it.id).trim()).filter(Boolean))];
    const allPoolCharsOwned = allPoolCharIds.length > 0 && allPoolCharIds.every(cid => ownedCharSet.has(cid));
    if (isChar && (ownedCharSet.has(charId) || allPoolCharsOwned)) {
      const compCurId = pool.duplicateConversion?.currencyId || 'primary';
      const compAmount = Number(pool.duplicateConversion?.rates?.[rarity] ?? (rarity === 'SSR' ? 800 : rarity === 'SR' ? 300 : 100));
      const baseName = safeText(picked.displayName || picked.name || charId);
      return {
        pullId: uid('pull'),
        poolId: pool.id,
        id: safeText(picked.id || uid('dup')),
        charId,
        originWorldId,
        originWorldName,
        avatarUrl: pickedAvatarUrl,
        portraitUrl: pickedPortraitUrl,
        portraitKind: pickedPortraitKind,
        name: `${baseName}（${allPoolCharsOwned ? '满池' : '重复'}折算 +${compAmount} ${primaryName}）`,
        displayName: baseName,
        convertedFromName: baseName,
        rarity,
        kind: 'currency',
        type: 'currency',
        originalKind: 'character',
        isDuplicateConversion: true,
        isFullPoolConversion: allPoolCharsOwned,
        wishHit,
        slot: '背包',
        desc: allPoolCharsOwned
          ? `卡池角色已全部持有，自动折算补偿 ${compAmount} ${primaryName}。`
          : `已持有「${baseName}」，自动折算补偿 ${compAmount} ${primaryName}。`,
        quality: rarity === 'SSR' ? '传说' : (rarity === 'SR' ? '精良' : '普通'),
        quantity: 1,
        effects: {},
        value: compAmount,
        currencyId: compCurId,
        amount: compAmount,
        compensationAmount: compAmount,
        deployed: false,
        time: getGameTimeLabel(),
      };
    }

    return {
      pullId: uid('pull'),
      poolId: pool.id,
      id: safeText(picked.id || uid('item')),
      charId,
      originWorldId,
      originWorldName,
      avatarUrl: pickedAvatarUrl,
      portraitUrl: pickedPortraitUrl,
      portraitKind: pickedPortraitKind,
      name: safeText(picked.name || picked.displayName || picked.id),
      displayName: safeText(picked.displayName || picked.name || picked.id),
      rarity,
      kind: isChar ? 'character' : (rawKind === 'currency' ? 'currency' : 'item'),
      wishHit,
      isDuplicateConversion: false,
      isFullPoolConversion: false,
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
    const preStat = getLiveStatData();
    if (!isCrossWorldPoolEnabled(preStat)) {
      return { ok: false, sleeping: true, error: '纯原著模式：跨界结缘池当前已休眠，请先开启「跨作品启用」后再结缘。' };
    }
    if (uiState.gachaSettling) {
      return { ok: false, busy: true, error: '上一次结缘结算尚未完成，请稍候。' };
    }
    uiState.gachaSettling = true;
    if (uiState.open) renderPhone();
    try {
      const n = count === 10 ? 10 : Math.max(1, Math.min(10, Math.trunc(Number(count) || 1)));
      const pool = getActiveGachaPool(options.poolId || '');
      const epoch = chatEpoch;
      const stat = getLiveStatData();
      const cur = resolveCurrency(pool.currency, stat);
      const primaryName = getWorldCurrencies(stat).primary.name;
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
          if (cur.isPrimary) s.持有.金钱 = Math.max(0, bal - cost);
          else s.持有.多币种[cur.id] = Math.max(0, bal - cost);
          appendLedger(s.持有, `跨界结缘「${pool.name}」${n}连 -${cost} ${cur.name}`, s);
          return true;
        }, { source: 'phone-gacha-pull', refreshStatus: true, chatEpoch: epoch });
        if (!deductRes.ok || isDestroyed || epoch !== chatEpoch) {
          return { ok: false, error: failReason || deductRes.error || '跨界信标扣除失败' };
        }
      }

      const freshStat = getLiveStatData();
      const ownedCharSet = new Set(
        Object.keys(freshStat?.角色状态 && typeof freshStat.角色状态 === 'object' ? freshStat.角色状态 : {})
          .filter(k => k && !k.startsWith('$') && k !== TX_PLAYER),
      );

      const pulls = [];
      for (let i = 0; i < n; i += 1) {
        const forceMin = (n === 10 && i === 9 && !pulls.some(p => p.rarity === 'SSR' || p.rarity === 'SR')) ? 'SR' : '';
        const rolled = rollSingleFromPool(pool, rates, forceMin, ownedCharSet, primaryName);
        if (rolled.kind === 'character' && rolled.charId) {
          ownedCharSet.add(rolled.charId);
        }
        pulls.push(rolled);
      }

      // Credit non-character items, currency vouchers, AND duplicate/full-pool conversions into MVU
      const nonCharPulls = pulls.filter(p => p.kind !== 'character');
      if (nonCharPulls.length) {
        await commitPhoneStatChanges(s => {
          ensureHoldingShape(s);
          if (!s.持有.背包 || typeof s.持有.背包 !== 'object') s.持有.背包 = {};
          nonCharPulls.forEach(p => {
            if (p.kind === 'currency' && p.amount > 0) {
              const rewardCur = resolveCurrency(p.currencyId || 'primary', s);
              if (rewardCur.isPrimary) s.持有.金钱 = Math.min(TX_MAX_AMOUNT, getWalletBalance(TX_PLAYER, 'primary', s) + p.amount);
              else s.持有.多币种[rewardCur.id] = Math.min(TX_MAX_AMOUNT, getWalletBalance(TX_PLAYER, rewardCur.id, s) + p.amount);
              if (p.isDuplicateConversion) {
                appendLedger(s.持有, `跨界结缘${p.isFullPoolConversion ? '满池' : '重复'}折算「${p.convertedFromName || p.displayName}」+${p.amount.toLocaleString('en-US')} ${rewardCur.name}`, s);
              } else {
                appendLedger(s.持有, `跨界汇兑凭证 +${p.amount.toLocaleString('en-US')} ${rewardCur.name}`, s);
              }
            } else {
              const targetBucketName = ['装备', '素材', '背包'].includes(p.slot) ? p.slot : '背包';
              if (!s.持有[targetBucketName] || typeof s.持有[targetBucketName] !== 'object') s.持有[targetBucketName] = {};
              const bucket = s.持有[targetBucketName];
              const bagKey = p.name;
              const prev = bucket[bagKey];
              const addQty = Math.max(1, Math.trunc(Number(p.quantity) || 1));
              if (prev && typeof prev === 'object') {
                prev.数量 = Math.min(TX_MAX_AMOUNT, Math.max(1, Math.trunc(Number(prev.数量) || 1)) + addQty);
              } else {
                bucket[bagKey] = {
                  显示名: p.name,
                  数量: addQty,
                  位置: '随身',
                  描述: p.desc,
                  品质: p.quality,
                  类型: p.type,
                  标签: ['跨界结缘', ...(p.originWorldName ? [p.originWorldName] : [])],
                  效果: p.effects || {},
                  估值: p.value,
                  已装备: false,
                  标星: p.rarity === 'SSR',
                  来源: `跨界结缘·${pool.name}`,
                  剧情关键: false,
                };
              }
            }
          });
          return true;
        }, { source: 'phone-gacha-rewards', refreshStatus: true, chatEpoch: epoch });
      }

      if (isDestroyed || epoch !== chatEpoch) {
        return { ok: false, stale: true, error: '会话已切换，已丢弃过期结缘结果' };
      }

      phoneState.gacha.history = [...pulls.slice().reverse(), ...(phoneState.gacha.history || [])].slice(0, 100);
      uiState.lastGachaPulls = pulls;
      savePhoneState();
      if (uiState.open) renderPhone();

      // Scheme A Phase 2 (v0.4.1): silently pre-mount origin worldbook shards for drawn cross-world characters/curios
      try {
        const wb = cloudWorldbookBridge();
        if (isCloudWorldbookMountActive(wb)) {
          const regWorlds = getRegWorldsMap();
          const hasRegWorlds = Object.keys(regWorlds).length > 0;
          const regChars = getRegCharactersMap();
          const drawOriginWorldIds = [...new Set(
            pulls
              .map(p => safeText(
                p?.originWorldId
                || p?.worldId
                || (p?.charId ? (regChars[p.charId]?.worldId || regChars[p.charId]?.workId) : ''),
              ).trim())
              .filter(wid => wid && (!hasRegWorlds || Boolean(regWorlds[wid]))),
          )];
          if (drawOriginWorldIds.length) {
            Promise.resolve(wb.ensureWorldsMounted(drawOriginWorldIds, { reason: 'phone-gacha-draw', silent: true }))
              .then(res => {
                if (isDestroyed || epoch !== chatEpoch || res?.aborted) return;
                const cb = consoleBridge();
                if (cb && typeof cb.syncWorldbook === 'function') {
                  return cb.syncWorldbook(true);
                }
              })
              .catch(() => {});
          }
        }
      } catch {}

      const nextOdds = computeNextPullOdds(pool.id);
      return {
        ok: true,
        poolId: pool.id,
        pityGroup: pool.pityGroup,
        sharedPityEnabled: phoneState.gacha.sharedPityEnabled !== false,
        count: n,
        cost,
        currencyId: cur.id,
        currencyName: cur.name,
        remainingCurrency: getWalletBalance(TX_PLAYER, cur.id),
        pity: nextOdds.currentPity,
        odds: nextOdds,
        rates,
        pulls,
      };
    } finally {
      uiState.gachaSettling = false;
      if (uiState.open) renderPhone();
    }
  }

  const ARRIVAL_MODES = Object.freeze({
    dm_intro: {
      id: 'dm_intro',
      label: '发初联私信',
      present: false,
      contactStage: '远端初联',
      locationOverride: '跨界信号端',
      instantStatus: { 远端联络中: true },
      goalOverride: '通过通讯终端与玩家建立初次跨界联络',
    },
    story_foreshadow: {
      id: 'story_foreshadow',
      label: '埋旅途伏笔',
      present: false,
      contactStage: '旅途伏笔',
      locationOverride: '未知行踪',
      instantStatus: { 伏笔待触发: true },
      goalOverride: '在当前世界的旅途节点中自然与玩家相遇',
    },
    base_standby: {
      id: 'base_standby',
      label: '据点待命',
      present: false,
      contactStage: '据点待命',
      locationOverride: '据点待命',
      instantStatus: { 据点待命: true },
      goalOverride: '在安全据点整备待命，随时响应召唤',
    },
    join_now: {
      id: 'join_now',
      label: '一键随行入队',
      present: true,
      contactStage: '已会合',
      locationOverride: '',
      instantStatus: { 随行同伴: true },
      goalOverride: '与玩家并肩行动',
    },
  });

  async function deployCrossWorldCharacter(itemOrCharId, arrivalMode = 'dm_intro', opts = {}) {
    const isObjEarly = itemOrCharId && typeof itemOrCharId === 'object';
    const lockCharId = safeText(isObjEarly ? (itemOrCharId.charId || itemOrCharId.id) : itemOrCharId).trim();
    if (!lockCharId) return { ok: false, error: '无效的角色标识' };
    return withActionLock(`gacha-deploy:${lockCharId}`, async () => {
      const epoch = chatEpoch;
      if (!phoneState) loadPhoneState();
      const stat = getLiveStatData();
      const isObj = isObjEarly;
      const rawCharId = lockCharId;

      const modeKey = ARRIVAL_MODES[arrivalMode] ? arrivalMode : (opts.present ? 'join_now' : 'dm_intro');
      const modeCfg = ARRIVAL_MODES[modeKey];

      const regChars = getRegCharactersMap();
      const regInfo = regChars[rawCharId] || null;
      const contactInfo = findContact(rawCharId, stat);
      const activeWorld = getActiveWorld(stat);
      const originWorldId = safeText(
        (isObj ? itemOrCharId.originWorldId : '')
        || regInfo?.worldId
        || regInfo?.workId
        || contactInfo?.workId
        || activeWorld?.id
        || 'silver-palace',
      ).trim();
      const originWorldName = safeText(
        (isObj ? itemOrCharId.originWorldName : '')
        || getRegWorldsMap()[originWorldId]?.name
        || originWorldId,
      ).trim();

      const mergedInfo = {
        id: rawCharId,
        ...(regInfo || {}),
        ...(contactInfo || {}),
        name: safeText(regInfo?.displayName || regInfo?.name || contactInfo?.name || (isObj ? (itemOrCharId.displayName || itemOrCharId.name) : rawCharId)).trim(),
        workId: originWorldId,
        originWorldId,
        forms: (Array.isArray(regInfo?.forms) && regInfo.forms.length ? regInfo.forms : (contactInfo?.forms || [])),
        multiForm: Boolean(regInfo?.multiForm || contactInfo?.multiForm || (regInfo?.forms?.length > 1)),
        defaultForm: safeText(regInfo?.defaultForm || contactInfo?.currentForm || regInfo?.forms?.[0] || '').trim(),
        avatarUrl: sanitizePortraitUrl((isObj ? itemOrCharId.avatarUrl : '') || regInfo?.avatarUrl || contactInfo?.avatarUrl || regInfo?.portraitUrl || ''),
        portraitUrl: sanitizePortraitUrl((isObj ? itemOrCharId.portraitUrl : '') || regInfo?.portraitUrl || contactInfo?.portraitUrl || regInfo?.avatarUrl || ''),
        portraitWideUrl: sanitizePortraitUrl((isObj ? itemOrCharId.portraitWideUrl : '') || regInfo?.portraitWideUrl || contactInfo?.portraitWideUrl || ''),
        wbProId: regInfo?.wbProId ?? (isObj ? itemOrCharId.wbProId : null) ?? null,
        wbLiteId: regInfo?.wbLiteId ?? (isObj ? itemOrCharId.wbLiteId : null) ?? null,
        appearance: (isObj && itemOrCharId.appearance) || contactInfo?.appearance || regInfo?.appearance || '',
        topWear: (isObj && itemOrCharId.topWear) || contactInfo?.topWear || regInfo?.topWear || '',
        bottomWear: (isObj && itemOrCharId.bottomWear) || contactInfo?.bottomWear || regInfo?.bottomWear || '',
        accessory: (isObj && itemOrCharId.accessory) || contactInfo?.accessory || regInfo?.accessory || '',
        otherWear: (isObj && itemOrCharId.otherWear) || contactInfo?.otherWear || regInfo?.otherWear || '',
      };

      let createdRecord = null;
      let isUpgrade = false;
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s); // Fixes D-09: ensures defaultMoney = 1500, never 0!
        if (!s.角色状态 || typeof s.角色状态 !== 'object') s.角色状态 = {};
        const existing = s.角色状态[rawCharId];
        if (existing && typeof existing === 'object') {
          isUpgrade = true;
          existing.突破阶 = clamp((Number(existing.突破阶) || 0) + 1, 0, 10);
          existing.多形态支持 = Boolean(existing.多形态支持 || mergedInfo.multiForm);
          existing.当前在场 = modeCfg.present;
          existing.即时状态 = { ...modeCfg.instantStatus };
          if (modeCfg.locationOverride) existing.所在地点 = modeCfg.locationOverride;
          else existing.所在地点 = safeText(s?.世界?.地点?.显示名 || activeWorld?.defaultLocation?.name || existing.所在地点);
          existing.已知信息 = coerceStringRecord({
            ...(existing.已知信息 || {}),
            结缘来源: '跨界结缘复抽突破',
            接触进展: modeCfg.contactStage,
            跨界来源: originWorldId,
            跨界来源世界: originWorldName,
            到访方式: modeCfg.label,
            ...(mergedInfo.wbProId !== null ? { wbProId: mergedInfo.wbProId } : {}),
            ...(mergedInfo.wbLiteId !== null ? { wbLiteId: mergedInfo.wbLiteId } : {}),
          });
          createdRecord = deepClone(existing);
        } else {
          const rec = buildZodCharacterRecord(mergedInfo, {
            sourceLabel: '跨界结缘',
            poolId: isObj ? itemOrCharId.poolId : getActiveGachaPool().id,
            present: modeCfg.present,
            originWorldId,
            contactStage: modeCfg.contactStage,
            locationOverride: modeCfg.locationOverride,
            instantStatus: modeCfg.instantStatus,
            goalOverride: modeCfg.goalOverride,
            innerThoughtOverride: '初抵异界，先静观其变。',
            extraKnown: {
              跨界来源: originWorldId,
              跨界来源世界: originWorldName,
              到访方式: modeCfg.label,
            },
            breakthrough: opts.breakthrough ?? 0,
            attitudeReason: `通过跨界结缘（${modeCfg.label}）与来自${originWorldName}的同伴建立联络`,
          }, s);
          rec.金钱 = 0; // Cross-world characters ALWAYS start with 0 local currency
          s.角色状态[rawCharId] = rec;
          createdRecord = deepClone(rec);
        }

        if (modeKey === 'story_foreshadow') {
          if (!s.剧情状态 || typeof s.剧情状态 !== 'object') {
            s.剧情状态 = { 长期目标: '', 当前事件: '', 当前节点: '', 待处理事件: {}, 已完成角色事件: {}, 剧情触发器: {} };
          }
          if (!s.剧情状态.待处理事件 || typeof s.剧情状态.待处理事件 !== 'object' || Array.isArray(s.剧情状态.待处理事件)) {
            s.剧情状态.待处理事件 = {};
          }
          s.剧情状态.待处理事件[`跨界伏笔::${rawCharId}`] = `来自「${originWorldName}」的「${mergedInfo.name}」已在旅途前方留下跨界踪迹，可在合适场景自然触发初遇。`;
        }
        return true;
      }, { source: 'phone-gacha-deploy', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) {
        return { ok: false, error: commitRes.error || '角色状态写入失败' };
      }

      if (!phoneState.gacha.deployedCharIds.includes(rawCharId)) {
        phoneState.gacha.deployedCharIds.push(rawCharId);
      }
      (phoneState.gacha.history || []).forEach(h => {
        if (h && (h.charId === rawCharId || (isObj && h.pullId && h.pullId === itemOrCharId.pullId))) {
          h.deployed = true;
          h.arrivalMode = modeKey;
        }
      });
      const introText = safeText(mergedInfo.phoneGreeting || mergedInfo.greeting || '').trim()
        || `信号已跨界接通，我是来自「${originWorldName}」的${mergedInfo.name}。很高兴与你在「${safeText(activeWorld?.name || '此界')}」建立联络。`;
      phoneState.contacts[rawCharId] = {
        id: rawCharId,
        name: mergedInfo.name,
        codename: mergedInfo.codename || '',
        faction: mergedInfo.faction || '',
        avatarUrl: mergedInfo.avatarUrl || '',
        portraitUrl: mergedInfo.portraitUrl || '',
        portraitWideUrl: mergedInfo.portraitWideUrl || '',
        greeting: introText,
      };

      const dm = ensureDmThread(rawCharId);
      let introMessage = null;
      if (modeKey === 'dm_intro' && dm) {
        introMessage = {
          id: uid('cw_dm'),
          sender: rawCharId,
          senderName: mergedInfo.name,
          type: 'text',
          text: introText,
          time: getGameTimeLabel(stat),
          isProactive: false,
        };
        dm.messages.push(introMessage);
        dm.unread = (Number(dm.unread) || 0) + 1;
        dm.lastActive = Date.now();
      }

      savePhoneState();
      emitUnreadIfChanged();

      // Scheme A Phase 2 (v0.4.1): await mounting origin worldbook shard before loadout backfill & worldbook sync
      const wb = cloudWorldbookBridge();
      const regWorlds = getRegWorldsMap();
      const hasRegWorlds = Object.keys(regWorlds).length > 0;
      const mountTargetWorldId = originWorldId && (!hasRegWorlds || Boolean(regWorlds[originWorldId]))
        ? originWorldId
        : '';
      let mountRes = null;
      let worldbookMounted = true;
      if (mountTargetWorldId && isCloudWorldbookMountActive(wb)) {
        try {
          mountRes = await wb.ensureWorldsMounted([mountTargetWorldId], { reason: 'phone-gacha-deploy', silent: true });
          if (mountRes && mountRes.ok === false && !mountRes.skipped) {
            worldbookMounted = false;
          }
        } catch {
          worldbookMounted = false;
        }
      }
      if (isDestroyed || epoch !== chatEpoch) {
        return { ok: false, stale: true, error: '会话已切换，已取消过期同步' };
      }

      // Refresh Console worldbook & force-backfill character's initial appearance/equipment across all arrival modes (local 金钱 stays 0!)
      const cb = consoleBridge();
      try {
        if (cb && typeof cb.backfillCharacterLoadouts === 'function') {
          await cb.backfillCharacterLoadouts(true);
        }
        if (cb && typeof cb.syncWorldbook === 'function') {
          await cb.syncWorldbook(true);
        }
      } catch {}

      if (isDestroyed || epoch !== chatEpoch) {
        return { ok: false, stale: true, error: '会话已切换，已取消过期同步' };
      }

      await pushPhoneSyncToStory(
        `通过跨界结缘以「${modeCfg.label}」方式引入来自「${originWorldName}」的「${mergedInfo.name}」（${rawCharId}）`,
        '跨界结缘',
      );
      const deployToast = worldbookMounted
        ? `✦ 「${mergedInfo.name}」已完成跨界结缘（${modeCfg.label}）`
        : `✦ 「${mergedInfo.name}」已完成跨界结缘（${modeCfg.label}）（原世界书暂未缓存，联网后将自动补全档案与装备）`;
      showToast(deployToast);
      if (uiState.open) renderPhone();

      return {
        ok: true,
        charId: rawCharId,
        arrivalMode: modeKey,
        arrivalLabel: modeCfg.label,
        originWorldId,
        worldbookMounted,
        isUpgrade,
        introMessage,
        record: createdRecord,
        statCommitted: true,
      };
    });
  }

  async function deployGachaCharacter(itemOrCharId, opts = {}) {
    const mode = opts?.arrivalMode || (opts?.present === true ? 'join_now' : 'dm_intro');
    return deployCrossWorldCharacter(itemOrCharId, mode, opts);
  }

  // =========================================================================
  // 12.5 APP 8 ENGINE: WALLET, EXCHANGE, ASSETS SETTLEMENT, LEDGER & QUICK GIFT
  // =========================================================================
  function getWalletSummary(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const world = getActiveWorld(stat);
    const { primary, specials } = getWorldCurrencies(stat);
    const primaryBalance = getWalletBalance(TX_PLAYER, 'primary', stat);
    const primaryRate = econGetRate('primary', stat);
    const primaryCredits = econNormalizeCredit(primaryBalance * primaryRate);
    const standardCredit = getWalletBalance(TX_PLAYER, 'standard_credit', stat);
    const beaconMeta = resolveCurrency('cross_beacon', stat);
    const crossBeaconBalance = getWalletBalance(TX_PLAYER, 'cross_beacon', stat);
    const crossBeaconRate = econGetRate('cross_beacon', stat);
    const specialBalances = specials
      .filter(sc => sc && sc.id !== 'cross_beacon' && sc.id !== 'standard_credit')
      .map(sc => {
        const balance = getWalletBalance(TX_PLAYER, sc.id, stat);
        const creditRate = econGetRate(sc.id, stat);
        return {
          ...sc,
          balance,
          creditRate,
          credits: econNormalizeCredit(balance * creditRate),
        };
      });
    const knownIds = new Set(['primary', 'standard_credit', 'cross_beacon', ...specialBalances.map(s => s.id)]);
    const allCurMap = new Map(econListAllCurrencies(stat).map(c => [c.id, c]));
    const foreignBalances = Object.entries(stat?.持有?.多币种 || {})
      .filter(([cid, val]) => !knownIds.has(cid) && Number(val) > 0)
      .map(([cid, val]) => {
        const meta = allCurMap.get(cid) || resolveCurrency(cid, stat);
        const balance = Math.max(0, Math.round(Number(val) || 0));
        const creditRate = econGetRate(cid, stat);
        return {
          id: cid,
          name: meta.name || cid,
          symbol: meta.symbol || cid,
          worldName: meta.worldName || '',
          balance,
          creditRate,
          credits: econNormalizeCredit(balance * creditRate),
        };
      });
    const portfolio = econComputePortfolio(stat);
    const assetsObj = stat?.持有?.资产 && typeof stat.持有.资产 === 'object' ? stat.持有.资产 : {};
    const curTime = getGameTimeLabel(stat);
    let dueAssetsCount = 0;
    Object.values(assetsObj).forEach(asset => {
      if (!asset || typeof asset !== 'object') return;
      const calc = econComputeDueAssetIncome(asset, curTime);
      if (calc && calc.duePeriods >= 1 && calc.totalIncome > 0) dueAssetsCount += 1;
    });
    return {
      worldId: world?.id || getActiveWorkId(stat),
      worldName: safeText(world?.name || '').trim(),
      walletTitle: getWalletAppTitle(stat),
      primary: { ...primary, balance: primaryBalance, creditRate: primaryRate, credits: primaryCredits },
      standardCredit,
      legacyStandardCredit: standardCredit,
      standardCreditDisplay: econFormatCredit(standardCredit),
      crossBeacon: {
        id: 'cross_beacon',
        name: beaconMeta.name || '跨界信标',
        symbol: beaconMeta.symbol || '✦',
        balance: crossBeaconBalance,
        creditRate: crossBeaconRate,
        credits: econNormalizeCredit(crossBeaconBalance * crossBeaconRate),
      },
      specialBalances,
      foreignBalances,
      portfolio,
      dueAssetsCount,
    };
  }

  function previewPhoneCurrencyExchange({ fromCurrencyId = 'primary', toCurrencyId = '', inputAmount = 0 } = {}, statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const defPair = getDefaultExchangePair(stat);
    const fromId = safeText(fromCurrencyId).trim() || defPair.fromId;
    const toId = safeText(toCurrencyId).trim() || (fromId === defPair.toId ? 'primary' : defPair.toId);
    return econPreviewExchange({
      fromCurrencyId: fromId,
      toCurrencyId: toId,
      inputAmount,
      stat,
      availableBalance: getWalletBalance(TX_PLAYER, fromId, stat),
      targetBalance: getWalletBalance(TX_PLAYER, toId, stat),
    });
  }

  function formatExchangeToastDetail(res) {
    const p = res?.preview && typeof res.preview === 'object' ? res.preview : res;
    if (p && p.fromCurrency && p.toCurrency && Number(p.actualDebit) > 0 && Number(p.outputAmount) > 0) {
      const remPart = Number(p.remainderInput) > 0
        ? `（保留零头 ${econFormatAmount(p.remainderInput, p.fromCurrency, { useGrouping: true })} ${p.fromCurrency.name}）`
        : '';
      return `实扣 ${econFormatAmount(p.actualDebit, p.fromCurrency, { useGrouping: true })} ${p.fromCurrency.name} → +${econFormatAmount(p.outputAmount, p.toCurrency, { useGrouping: true })} ${p.toCurrency.name}${remPart}`;
    }
    const rawLine = safeText(res?.preview?.ledgerLine || res?.ledgerLine || res?.summary || '').replace(/^\[换汇\]\s*/, '').trim();
    return rawLine || '已更新余额';
  }

  async function exchangeCurrencies({ fromCurrencyId = 'primary', toCurrencyId = '', inputAmount = 0 } = {}) {
    return withActionLock('wallet-exchange', async () => {
      const epoch = chatEpoch;
      const statNow = getLiveStatData();
      const defPair = getDefaultExchangePair(statNow);
      const fromId = safeText(fromCurrencyId).trim() || defPair.fromId;
      const toId = safeText(toCurrencyId).trim() || (fromId === defPair.toId ? 'primary' : defPair.toId);
      const cb = consoleBridge();
      if (cb && typeof cb.exchangeCurrencies === 'function') {
        try {
          const res = await cb.exchangeCurrencies({ fromCurrencyId: fromId, toCurrencyId: toId, inputAmount });
          if (isDestroyed || epoch !== chatEpoch) {
            return { ok: false, stale: true, error: '当前会话已切换，已取消过期兑换提示' };
          }
          if (res && typeof res === 'object') {
            if (res.ok) {
              showToast(`兑换成功：${formatExchangeToastDetail(res)}`);
              if (uiState.open) renderPhone();
            } else if (res.error) {
              showToast(res.error, true);
            }
            return res;
          }
          return { ok: false, error: '换汇返回结果异常' };
        } catch (err) {
          const msg = err?.message || String(err) || '换汇失败';
          showToast(msg, true);
          return { ok: false, error: msg };
        }
      }

      let finalPreview = null;
      let errMsg = '';
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const preview = previewPhoneCurrencyExchange({ fromCurrencyId: fromId, toCurrencyId: toId, inputAmount }, s);
        if (!preview || !preview.ok) {
          errMsg = preview?.error || '兑换参数无效';
          return false;
        }
        finalPreview = preview;
        const activeW = getActiveWorkId(s);
        const debitCur = preview.fromCurrency || resolveCurrency(fromId, s);
        const creditCur = preview.toCurrency || resolveCurrency(toId, s);
        const isDebitPrimary = Boolean(debitCur.isPrimary && (!debitCur.worldId || debitCur.worldId === activeW));
        const isCreditPrimary = Boolean(creditCur.isPrimary && (!creditCur.worldId || creditCur.worldId === activeW));
        const isDebitStd = Boolean(debitCur.isStandardCredit || debitCur.id === 'standard_credit');
        const isCreditStd = Boolean(creditCur.isStandardCredit || creditCur.id === 'standard_credit');

        const nextTargetBal = getWalletBalance(TX_PLAYER, isCreditStd ? 'standard_credit' : (isCreditPrimary ? 'primary' : creditCur.id), s) + Number(preview.outputAmount || 0);
        if (!Number.isFinite(nextTargetBal) || nextTargetBal > TX_MAX_AMOUNT) {
          errMsg = `兑换后 ${creditCur.name} 将超过余额上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}），请减少兑换数量`;
          return false;
        }

        if (isDebitStd) {
          s.持有.标准信用点 = econNormalizeCredit(Math.max(0, getWalletBalance(TX_PLAYER, 'standard_credit', s) - preview.actualDebit));
        } else if (isDebitPrimary) {
          s.持有.金钱 = Math.max(0, Math.round(getWalletBalance(TX_PLAYER, 'primary', s) - preview.actualDebit));
        } else {
          s.持有.多币种[debitCur.id] = Math.max(0, Math.round(getWalletBalance(TX_PLAYER, debitCur.id, s) - preview.actualDebit));
        }

        if (isCreditStd) {
          s.持有.标准信用点 = Math.min(TX_MAX_AMOUNT, econNormalizeCredit(getWalletBalance(TX_PLAYER, 'standard_credit', s) + preview.outputAmount));
        } else if (isCreditPrimary) {
          s.持有.金钱 = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(getWalletBalance(TX_PLAYER, 'primary', s) + preview.outputAmount)));
        } else {
          s.持有.多币种[creditCur.id] = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(getWalletBalance(TX_PLAYER, creditCur.id, s) + preview.outputAmount)));
        }

        // Plan B invariant: integer-to-integer exchange NEVER resurrects 持有.标准信用点 via changeCredits
        const line = safeText(preview.ledgerLine || `${econFormatAmount(preview.actualDebit, debitCur, { useGrouping: true })} ${debitCur.name} → ${econFormatAmount(preview.outputAmount, creditCur, { useGrouping: true })} ${creditCur.name}`);
        appendLedger(s.持有, line.startsWith('[换汇]') ? line : `[换汇] ${line}`, s);
        return true;
      }, { source: 'phone-wallet-exchange', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || !finalPreview || isDestroyed || epoch !== chatEpoch) {
        const msg = errMsg || commitRes.error || '兑换失败';
        if (!isDestroyed && epoch === chatEpoch) showToast(msg, true);
        return { ok: false, error: msg };
      }
      showToast(`兑换成功：${formatExchangeToastDetail(finalPreview)}`);
      if (uiState.open) renderPhone();
      return { ok: true, ...finalPreview };
    });
  }

  async function cashoutLegacyStandardCredit() {
    return withActionLock('legacy-cashout', async () => {
      const epoch = chatEpoch;
      let cashoutCalc = null;
      let primaryName = '主货币';
      let errMsg = '';
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const legacyAmt = getWalletBalance(TX_PLAYER, 'standard_credit', s);
        const { primary } = getWorldCurrencies(s);
        primaryName = primary.name || '主货币';
        const primaryRate = econGetRate('primary', s);
        const curPrimaryBal = getWalletBalance(TX_PLAYER, 'primary', s);
        const calc = econComputeLegacyCreditCashout(legacyAmt, primaryRate, { targetBalance: curPrimaryBal, maxBalance: TX_MAX_AMOUNT });
        if (!calc || !calc.ok || !(calc.outputAmount > 0)) {
          errMsg = calc?.error || '当前没有可折现的旧版留存信用点';
          return false;
        }
        if (curPrimaryBal + calc.outputAmount > TX_MAX_AMOUNT) {
          errMsg = `折现后 ${primaryName} 将超过余额上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}）`;
          return false;
        }
        cashoutCalc = calc;
        s.持有.标准信用点 = 0;
        s.持有.金钱 = Math.min(TX_MAX_AMOUNT, curPrimaryBal + calc.outputAmount);
        const bonusNote = Number(calc.roundedUpBonusCredits) > 0 ? '（尾差已自动向上补整清零）' : '';
        appendLedger(
          s.持有,
          `[换汇] 旧版留存信用点 ${econFormatCreditGrouped(legacyAmt)} ◈ 一键折现 → +${calc.outputAmount.toLocaleString('en-US')} ${primaryName}${bonusNote}`,
          s,
        );
        return true;
      }, { source: 'phone-legacy-credit-cashout', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || !cashoutCalc || isDestroyed || epoch !== chatEpoch) {
        const msg = errMsg || commitRes.error || '一键折现失败';
        if (!isDestroyed && epoch === chatEpoch) showToast(msg, true);
        return { ok: false, error: msg };
      }
      const bonusSuffix = Number(cashoutCalc.roundedUpBonusCredits) > 0 ? '（小数尾差已自动补整清零）' : '';
      showToast(`折现完成：${econFormatCreditGrouped(cashoutCalc.legacyCredits)} ◈ → +${cashoutCalc.outputAmount.toLocaleString('en-US')} ${primaryName}${bonusSuffix}`);
      if (uiState.open) renderPhone();
      return { ok: true, ...cashoutCalc, primaryName };
    });
  }

  async function toggleAssetStatus(assetKey) {
    const key = safeText(assetKey).trim();
    if (!key) return { ok: false, error: '无效资产标识' };
    return withActionLock(`asset-toggle:${key}`, async () => {
      const epoch = chatEpoch;
      let nextStatus = '';
      let assetName = key;
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const asset = s.持有.资产?.[key];
        if (!asset || typeof asset !== 'object') return false;
        assetName = safeText(asset.显示名 || asset.名称 || key);
        const cur = safeText(asset.状态 || '正常营业').trim();
        nextStatus = (cur === '停业修缮' || cur === '停业') ? '正常营业' : '停业修缮';
        asset.状态 = nextStatus;
        return true;
      }, { source: 'phone-asset-toggle', refreshStatus: true, chatEpoch: epoch });
      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) return { ok: false, error: commitRes.error || '未找到目标资产' };
      showToast(`「${assetName}」状态已切换为：${nextStatus}`);
      if (uiState.open) renderPhone();
      return { ok: true, assetKey: key, status: nextStatus };
    });
  }

  async function settleDueAssetIncomes(options = {}) {
    return withActionLock('asset-settle', async () => {
      const epoch = chatEpoch;
      const cb = consoleBridge();
      if (cb && typeof cb.settleDueAssetIncomes === 'function') {
        try {
          const res = await cb.settleDueAssetIncomes(options);
          if (isDestroyed || epoch !== chatEpoch) {
            return { ok: false, stale: true, error: '会话已切换' };
          }
          if (res && typeof res === 'object') {
            const cnt = Number(res.settledCount ?? res.count ?? 0);
            if (cnt > 0) showToast(`已结算 ${cnt} 项资产到期收益`);
            else if (!options.silent) showToast('当前暂无已到期可结算的资产收益');
            if (uiState.open) renderPhone();
            return res;
          }
          return { ok: false, error: '资产结算返回异常' };
        } catch (err) {
          const msg = err?.message || String(err) || '资产结算失败';
          if (!options.silent) showToast(msg, true);
          return { ok: false, error: msg };
        }
      }

      const settledItems = [];
      const totalByCurrency = {};
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const assets = s.持有.资产 && typeof s.持有.资产 === 'object' ? s.持有.资产 : {};
        const curTime = getGameTimeLabel(s);
        let any = false;
        Object.entries(assets).forEach(([key, asset]) => {
          if (!asset || typeof asset !== 'object') return;
          const st = safeText(asset.状态 || '正常营业').trim();
          if (st !== '正常营业' && st !== '正常') return;
          if (!(Number(asset.周期收益) > 0)) return;
          const calc = econComputeDueAssetIncome(asset, curTime);
          if (!calc || calc.duePeriods < 1 || !(calc.totalIncome > 0)) return;
          const curIdRaw = safeText(asset.收益币种 || 'primary').trim() || 'primary';
          const cur = resolveCurrency(curIdRaw, s);
          if (cur.isStandardCredit || cur.id === 'standard_credit') {
            s.持有.标准信用点 = Math.min(TX_MAX_AMOUNT, econNormalizeCredit((Number(s.持有.标准信用点) || 0) + calc.totalIncome));
          } else if (cur.isPrimary) {
            s.持有.金钱 = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(getWalletBalance(TX_PLAYER, 'primary', s) + calc.totalIncome)));
          } else {
            s.持有.多币种[cur.id] = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round(getWalletBalance(TX_PLAYER, cur.id, s) + calc.totalIncome)));
          }
          asset.上次结算时间 = calc.nextSettledTime || curTime;
          asset.累计收益 = Math.min(TX_MAX_AMOUNT, Math.max(0, Math.round((Number(asset.累计收益) || 0) + calc.totalIncome)));
          const name = safeText(asset.显示名 || asset.名称 || key);
          const amtText = econFormatAmount(calc.totalIncome, cur, { useGrouping: true });
          appendLedger(s.持有, `[资产收益] ${name} 结算 ${calc.duePeriods} 期 +${amtText} ${cur.name}`, s);
          settledItems.push({ assetKey: key, name, duePeriods: calc.duePeriods, totalIncome: calc.totalIncome, currencyId: cur.id, currencyName: cur.name, nextSettledTime: asset.上次结算时间 });
          totalByCurrency[cur.id] = (totalByCurrency[cur.id] || 0) + calc.totalIncome;
          any = true;
        });
        return any;
      }, { source: 'phone-asset-settle', refreshStatus: true, chatEpoch: epoch });

      if (isDestroyed || epoch !== chatEpoch) {
        return { ok: false, stale: true, error: '会话已切换' };
      }
      if (commitRes.ok && settledItems.length > 0) {
        showToast(`已结算 ${settledItems.length} 项资产到期收益`);
        if (uiState.open) renderPhone();
        return { ok: true, settledCount: settledItems.length, items: settledItems, totalByCurrency };
      }
      if (!options.silent) showToast('当前暂无已到期可结算的资产收益');
      return { ok: true, settledCount: 0, items: [], totalByCurrency: {} };
    });
  }

  function classifyLedgerEntry(line) {
    const s = safeText(line);
    if (/\[换汇\]|换汇|兑换|汇兑/.test(s)) return 'exchange';
    if (/\[资产收益\]|资产收益|商铺收益|租金|分红/.test(s)) return 'asset_income';
    if (/\[赠礼\]|赠予|赠礼/.test(s)) return 'gift';
    if (/(?:^|\s)\+\d|入账|奖励|退回|收款|折算/.test(s)) return 'income';
    if (/(?:^|\s)-\d|转出|结缘|扣除|支出|购买/.test(s)) return 'expense';
    return 'other';
  }

  function getFilteredLedgerEntries(category = 'all', statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const rawList = Array.isArray(stat?.持有?._收支账本) ? stat.持有._收支账本.slice(-60) : [];
    const entries = rawList
      .map((raw, idx) => ({ raw: safeText(raw), category: classifyLedgerEntry(raw), index: idx }))
      .reverse();
    if (!category || category === 'all') return entries;
    return entries.filter(e => e.category === category);
  }

  function sanitizeContactFactionLabel(rawFaction, contact = null, regInfo = null, freeMode = false) {
    if (!freeMode && contact?.spoilerMasked) {
      const pub = safeText(regInfo?.publicIdentityTag || contact?.identity || '').trim();
      if (pub) {
        const cleanPub = sanitizeContactFactionLabel(pub, null, null, false);
        if (cleanPub) return cleanPub;
      }
    }
    let text = safeText(rawFaction || '').trim();
    if (!text) return '';
    if (!freeMode) {
      if (/表\s*[=＝：:]/.test(text)) {
        const pubMatch = text.match(/表\s*[=＝：:]\s*([^;；\n]+)/);
        text = pubMatch ? pubMatch[1].trim() : '';
      }
      text = text.replace(/(?:^|[\s/／|｜;；，,·]+)里\s*[=＝：:][^;；\n]*/g, '').trim();
      if (/[（(][^）)]*(?:前期|公开身份|表面身份|隐藏|后期|真身|实为)[^）)]*[）)]\s*[/／]/.test(text)) {
        text = text.split(/[/／]/)[0].trim();
      }
      text = text.replace(/[（(][^）)]*(?:前期公开身份|前期|后期|公开身份|表面身份|隐藏身份|真身|第\s*\d+\s*章起?)[^）)]*[）)]/g, '').trim();
      text = text.replace(/\s*[/／]\s*(?:砾区复仇者|暗影庭园[^/／]*|迪亚波罗斯教团[^/／]*)\s*$/g, '').trim();
    }
    text = sanitizePlayerFacingText(text);
    text = text.replace(/\s*[/／]\s*$/g, '').replace(/^\s*[/／]\s*/g, '').trim();
    return text;
  }

  function sanitizeGiftTargetSubLabel(rawIdentity, contact = null) {
    const raw = safeText(rawIdentity || '').trim();
    if (!raw) return '';
    let text = raw;
    if (/表\s*[=＝：:]/.test(text)) {
      const pubMatch = text.match(/表\s*[=＝：:]\s*([^/／|｜;；\n]+)/);
      text = pubMatch ? pubMatch[1].trim() : '';
    }
    text = text
      .replace(/(?:^|[\s/／|｜;；，,·]+)里\s*[=＝：:][^/／|｜;；\n]*/g, '')
      .trim();
    if (/[（(][^）)]*(?:前期|公开身份|表面身份|隐藏|后期|真身|实为)[^）)]*[）)]\s*[/／]/.test(text)) {
      text = text.split(/[/／]/)[0].trim();
    }
    text = text
      .replace(/[（(][^）)]*(?:前期公开身份|前期|后期|公开身份|表面身份|隐藏身份|真身|第\s*\d+\s*章起?)[^）)]*[）)]/g, '')
      .replace(/\s*[/／]\s*砾区复仇者\s*$/g, '')
      .trim();
    text = sanitizePlayerFacingText(text);
    if (!text) return '';
    if (/表\s*[=＝：:]|里\s*[=＝：:]|暗影庭园|迪亚波罗斯|教团|七影|希露菲|灰姑娘|编号\s*666|666态|凶手|砾区复仇者/.test(text)) {
      return '';
    }
    if (contact && text === contact.name) return '';
    const maxLen = 32;
    if (text.length <= maxLen) return text;
    const trimmed = text.slice(0, maxLen - 1).replace(/[（(\[【·/／、，,\s]+$/, '');
    return `${trimmed || text.slice(0, maxLen - 1)}…`;
  }

  function getGiftTargetContacts(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const activeW = getActiveWorkId(stat);
    const mvuRoles = stat?.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
    const excludedSet = getExcludedIdSet(stat);
    const absentCanonSet = getReplacedAbsentCanonIdSet(stat);
    return getMergedContacts(stat).filter(c => {
      if (!c || !c.id) return false;
      if (excludedSet.has(c.id) || absentCanonSet.has(c.id)) return false;
      if (c.unavailable) return false;
      const cWorld = safeText(c.worldId || c.workId || '').trim();
      const inActiveWorld = Boolean(cWorld && cWorld === activeW);
      const inCurrentSaveMvu = Boolean(c.inMvu || Object.prototype.hasOwnProperty.call(mvuRoles, c.id));
      return inActiveWorld || inCurrentSaveMvu;
    });
  }

  function listPlayerGiftableItems(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const out = [];
    ['背包', '素材'].forEach(bucket => {
      const map = stat?.持有?.[bucket];
      if (!map || typeof map !== 'object') return;
      Object.entries(map).forEach(([key, item]) => {
        if (!item || typeof item !== 'object') return;
        const qty = Math.max(0, Math.trunc(Number(item.数量 ?? item.quantity ?? 1) || 0));
        if (qty <= 0) return;
        out.push({
          ref: `${bucket}::${key}`,
          bucket,
          itemKey: key,
          name: safeText(item.显示名 || item.名称 || item.name || key).trim(),
          quantity: qty,
          quality: safeText(item.品质 || item.quality || '').trim(),
          description: safeText(item.描述 || item.description || '').trim(),
        });
      });
    });
    return out;
  }

  async function giftInventoryItemToRole({ bucket = '背包', itemKey = '', targetRoleId = '', quantity = 1, note = '' } = {}) {
    return withActionLock('wallet-gift', async () => {
      const epoch = chatEpoch;
      const bkt = bucket === '素材' ? '素材' : '背包';
      const key = safeText(itemKey).trim();
      const roleId = safeText(targetRoleId).trim();
      const qty = Math.max(1, Math.trunc(Number(quantity) || 1));
      const cleanNote = safeText(note).trim().slice(0, 80);
      if (!key) return { ok: false, error: '请选择要赠予的物品' };
      if (!roleId) return { ok: false, error: '请选择收礼角色' };
      if (isCharacterExcluded(roleId)) return { ok: false, error: '该角色已从当前世界线剔除，无法赠礼' };

      const cb = consoleBridge();
      if (cb && typeof cb.giftInventoryItemToRole === 'function') {
        try {
          const res = await cb.giftInventoryItemToRole({ bucket: bkt, itemKey: key, targetRoleId: roleId, quantity: qty, note: cleanNote });
          if (isDestroyed || epoch !== chatEpoch) {
            return { ok: false, stale: true, error: '会话已切换' };
          }
          if (res && typeof res === 'object') {
            if (res.ok) {
              showToast(`已赠予 ${safeText(res.targetName || roleId)} ${safeText(res.itemName || key)}×${qty}`);
              if (uiState.open) renderPhone();
            } else if (res.error) {
              showToast(res.error, true);
            }
            return res;
          }
          return { ok: false, error: '赠礼返回异常' };
        } catch (err) {
          const msg = err?.message || String(err) || '赠礼失败';
          showToast(msg, true);
          return { ok: false, error: msg };
        }
      }

      let itemName = key;
      let targetName = roleId;
      let errMsg = '';
      const commitRes = await commitPhoneStatChanges(s => {
        ensureHoldingShape(s);
        const srcMap = s.持有[bkt];
        const srcItem = srcMap?.[key];
        if (!srcItem || typeof srcItem !== 'object') {
          errMsg = '背包中未找到该物品';
          return false;
        }
        const curQty = Math.max(0, Math.trunc(Number(srcItem.数量 ?? 1) || 0));
        if (qty > curQty) {
          errMsg = `数量不足（当前仅有 ${curQty} 件）`;
          return false;
        }
        itemName = safeText(srcItem.显示名 || srcItem.名称 || srcItem.name || key).trim();
        const contact = findContact(roleId, s);
        targetName = safeText(contact?.name || s.角色状态?.[roleId]?.显示名 || roleId);

        // 1. Deduct from player
        const remain = curQty - qty;
        if (remain <= 0) delete srcMap[key];
        else srcItem.数量 = remain;

        // 2. Credit to target character bag
        if (!s.角色状态 || typeof s.角色状态 !== 'object') s.角色状态 = {};
        if (!s.角色状态[roleId] || typeof s.角色状态[roleId] !== 'object') {
          s.角色状态[roleId] = buildZodCharacterRecord(contact || { id: roleId, name: targetName }, { present: Boolean(contact?.present) }, s);
        }
        const rec = s.角色状态[roleId];
        if (!rec.背包 || typeof rec.背包 !== 'object') rec.背包 = { 背包: {}, 素材: {} };
        if (!rec.背包[bkt] || typeof rec.背包[bkt] !== 'object') rec.背包[bkt] = {};
        const existing = rec.背包[bkt][key];
        if (existing && typeof existing === 'object') {
          existing.数量 = Math.min(TX_MAX_AMOUNT, Math.max(1, Math.trunc(Number(existing.数量) || 0) + qty));
        } else {
          rec.背包[bkt][key] = { ...deepClone(srcItem), 数量: qty };
        }

        // 3. Append [赠礼] ledger entry
        appendLedger(s.持有, `[赠礼] 赠予 ${targetName} ${itemName}×${qty}${cleanNote ? `（${cleanNote}）` : ''}`, s);

        // 4. Push 终端同步::gift_* pending event (Zod-valid Record<string, string | boolean>) for 0008 mainline narrative reaction
        if (!s.剧情状态 || typeof s.剧情状态 !== 'object') {
          s.剧情状态 = { 长期目标: '', 当前事件: '', 当前节点: '', 待处理事件: {}, 已完成角色事件: {}, 剧情触发器: {} };
        }
        if (!s.剧情状态.待处理事件 || typeof s.剧情状态.待处理事件 !== 'object' || Array.isArray(s.剧情状态.待处理事件)) {
          s.剧情状态.待处理事件 = {};
        }
        const slug = safeText(roleId).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 24) || 'role';
        const evtKey = `终端同步::gift_${slug}_${Date.now()}`;
        s.剧情状态.待处理事件[evtKey] = `玩家通过通讯终端向「${targetName}」赠予了「${itemName}×${qty}」${cleanNote ? `，并附言：“${cleanNote}”` : ''}（${getGameTimeLabel(s)}）。`;
        const syncKeys = Object.keys(s.剧情状态.待处理事件).filter(k => k.startsWith('终端同步::'));
        if (syncKeys.length > 6) {
          syncKeys.slice(0, syncKeys.length - 6).forEach(oldKey => { delete s.剧情状态.待处理事件[oldKey]; });
        }
        return true;
      }, { source: 'phone-wallet-gift', refreshStatus: true, chatEpoch: epoch });

      if (!commitRes.ok || isDestroyed || epoch !== chatEpoch) {
        const msg = errMsg || commitRes.error || '赠予失败';
        if (!isDestroyed && epoch === chatEpoch) showToast(msg, true);
        return { ok: false, error: msg };
      }
      showToast(`已赠予 ${targetName} ${itemName}×${qty}`);
      if (uiState.open) renderPhone();
      return { ok: true, bucket: bkt, itemKey: key, itemName, targetRoleId: roleId, targetName, quantity: qty, note: cleanNote };
    });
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
      const excludedSet = getExcludedIdSet();
      const excludedNames = getExcludedCharacterNames(excludedSet);
      const fRe = /<ks_forum_seed\b([^>]*)(?:\/>|>([\s\S]*?)<\/ks_forum_seed>)/gi;
      let fm;
      while ((fm = fRe.exec(raw)) !== null) {
        const attrs = parseAttrs(fm[1]);
        const seedAuthorId = safeText(attrs.author_id || '').trim();
        const seedAuthorName = safeText(attrs.author || '').trim();
        if (seedAuthorId && excludedSet.has(seedAuthorId)) continue;
        if (seedAuthorName && excludedNames.has(seedAuthorName)) continue;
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
          authorId: seedAuthorId,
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
        const attrId = safeText(attrs.id || '').trim();
        const attrFrom = safeText(attrs.from || '').trim();
        if (attrId && excludedSet.has(attrId)) continue;
        if (attrFrom && (excludedSet.has(attrFrom) || excludedNames.has(attrFrom))) continue;
        const hash = `${attrs.from || ''}:${body.slice(0, 40)}`;
        if (seenMsgs.has(hash)) continue;
        seenMsgs.add(hash);
        const contacts = getMergedContacts();
        const found = contacts.find(c => c.id === attrs.id || c.name === attrs.from || c.id === attrs.from);
        const roleId = found?.id || attrs.id || attrs.from || 'story_contact';
        if (excludedSet.has(safeText(roleId).trim())) continue;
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
#${FAB_ID}.is-opening-hidden { display: none !important; }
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
  height: min(860px, calc(100vh - 24px)); height: min(860px, calc(100dvh - 24px));
  max-width: 100vw; max-height: 100vh; max-height: 100dvh; border-radius: 28px;
  border: 1px solid rgba(148,163,184,0.28); background: #0f172a;
  box-shadow: 0 24px 60px rgba(0,0,0,0.65); overflow: hidden;
  display: flex; flex-direction: column; position: relative;
  animation: ks-p-pop 0.18s ease-out;
}
@media (max-width: 767px) {
  #${FAB_ID} {
    top: calc(100vh - 196px); top: calc(100dvh - 196px);
    right: 10px; left: auto; bottom: auto;
    padding: 7px 11px; font-size: 12px;
  }
  #${OVERLAY_ID} { padding: 0; }
  #${OVERLAY_ID} .ks-p-device {
    width: 100vw; height: 100vh; height: 100dvh;
    max-width: 100vw; max-height: 100vh; max-height: 100dvh;
    border-radius: 0; border: none;
  }
}
@media (max-width: 480px) {
  #${FAB_ID} {
    top: calc(100vh - 198px); top: calc(100dvh - 198px);
    right: 0; left: auto; bottom: auto;
    width: 38px; min-width: 38px; max-width: 40px; height: 38px;
    padding: 0 3px 0 6px; gap: 0;
    justify-content: center;
    border-radius: 19px 0 0 19px; border-right: none;
    background: rgba(15,23,42,0.88); opacity: 0.92;
    box-shadow: -4px 6px 18px rgba(2,6,23,0.45);
  }
  #${FAB_ID}:hover, #${FAB_ID}:active { opacity: 1; transform: none; }
  #${FAB_ID} .ks-p-fab-icon { font-size: 16px; line-height: 1; }
  #${FAB_ID} .ks-p-fab-label { display: none; }
  #${FAB_ID} .ks-p-fab-badge {
    position: absolute; top: -5px; left: -5px;
    min-width: 16px; height: 16px; padding: 0 4px; font-size: 10px;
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
  white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis;
}
#${OVERLAY_ID} .ks-p-statusbar .ks-p-pill { max-width: 140px; }
#${OVERLAY_ID} .ks-p-pill.is-wide {
  max-width: 100%; white-space: normal; word-break: break-word;
  line-height: 1.35; border-radius: 10px; padding: 5px 10px;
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
#${OVERLAY_ID} .ks-p-app-label { font-size: 11px; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 80px; }
#${OVERLAY_ID} .ks-p-svg-icon { width: 22px; height: 22px; display: block; color: #facc15; }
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
  flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 12px 12px 56px;
  display: flex; flex-direction: column; gap: 10px;
}
#${OVERLAY_ID} .ks-p-memory-dock {
  max-height: 40%; overflow-y: auto; flex-shrink: 0;
  padding: 6px 10px; background: rgba(15,23,42,0.94);
  border-bottom: 1px solid rgba(148,163,184,0.22);
}
#${OVERLAY_ID} .ks-p-memory-dock .ks-p-card {
  padding: 8px 10px; gap: 6px;
}
#${OVERLAY_ID} .ks-p-memory-dock .ks-p-textarea {
  min-height: 40px; padding: 5px 8px; font-size: 12px;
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
#${OVERLAY_ID} .ks-p-select {
  appearance: none; -webkit-appearance: none;
  padding-right: 28px; cursor: pointer;
  background-color: rgba(15,23,42,0.88);
  background-image:
    linear-gradient(45deg, transparent 50%, #94a3b8 50%),
    linear-gradient(135deg, #94a3b8 50%, transparent 50%);
  background-position:
    calc(100% - 15px) calc(50% - 1px),
    calc(100% - 10px) calc(50% - 1px);
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
}
#${OVERLAY_ID} .ks-p-textarea { min-height: 62px; resize: vertical; }
#${OVERLAY_ID} .ks-p-avatar {
  width: 38px; height: 38px; border-radius: 12px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; font-weight: 700;
  color: #fff; font-size: 15px; position: relative; background-size: cover; background-position: center;
  overflow: visible;
}
#${OVERLAY_ID} .ks-p-avatar-clip {
  position: relative; width: 100%; height: 100%; border-radius: inherit;
  overflow: hidden; display: flex; align-items: center; justify-content: center;
}
#${OVERLAY_ID} .ks-p-avatar-mono {
  display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;
  border-radius: inherit;
}
#${OVERLAY_ID} .ks-p-avatar-img {
  position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover;
  object-position: center top; border-radius: inherit; display: block;
}
#${OVERLAY_ID} .ks-p-avatar-img[data-ks-crop="fullbody"],
#${OVERLAY_ID} .ks-p-gacha-portrait-img[data-ks-crop="fullbody"] {
  object-position: center top;
  transform: scale(2.15);
  transform-origin: 50% 14%;
}
#${OVERLAY_ID} .ks-p-avatar-img[data-ks-crop="fullbody"][data-ks-avatar-standing="1"] {
  object-fit: cover;
  object-position: 50% 10%;
  transform: scale(1.4);
  transform-origin: 50% 12%;
}
#${OVERLAY_ID} .ks-p-avatar img[data-ks-crop="splash"],
#${OVERLAY_ID} .ks-p-avatar-img[data-ks-crop="splash"] {
  object-fit: cover;
  object-position: 50% 18%;
  transform: scale(1.65);
  transform-origin: 50% 18%;
}
#${OVERLAY_ID} .ks-p-gacha-showcase {
  position: relative; width: 84px; height: 108px; flex-shrink: 0;
  border-radius: 12px; overflow: hidden;
  background: radial-gradient(circle at 50% 24%, rgba(56,189,248,0.16), rgba(15,23,42,0.96) 78%);
  border: 1px solid rgba(148,163,184,0.32);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 20px rgba(2,6,23,0.45);
}
#${OVERLAY_ID} .ks-p-gacha-showcase.is-ssr {
  border-color: rgba(245,158,11,0.7);
  background: radial-gradient(circle at 50% 20%, rgba(245,158,11,0.22), rgba(15,23,42,0.96) 78%);
}
#${OVERLAY_ID} .ks-p-gacha-showcase.is-sr {
  border-color: rgba(168,85,247,0.65);
  background: radial-gradient(circle at 50% 20%, rgba(168,85,247,0.22), rgba(15,23,42,0.96) 78%);
}
#${OVERLAY_ID} .ks-p-gacha-portrait-img {
  position: absolute; top: 0; left: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: center top; display: block;
}
#${OVERLAY_ID} .ks-p-gacha-portrait-img[data-ks-portrait-kind="standing"] {
  object-fit: cover; object-position: 50% 8%; transform: none;
}
#${OVERLAY_ID} .ks-p-contact-portrait-stage {
  position: relative; width: 100%; height: 268px; border-radius: 14px; overflow: hidden;
  background: #0f172a; border: 1px solid rgba(148,163,184,0.28);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; padding: 0;
}
#${OVERLAY_ID} .ks-p-contact-portrait-stage::before {
  content: ""; position: absolute; inset: -20px; z-index: 0; pointer-events: none;
  background: var(--ks-contact-portrait-bg, radial-gradient(circle at 50% 24%, rgba(56,189,248,0.16), rgba(15,23,42,0.94) 78%)) center/cover no-repeat;
  filter: blur(18px) brightness(0.44) saturate(1.15);
}
#${OVERLAY_ID} .ks-p-contact-portrait-img {
  position: relative; z-index: 1; width: auto; height: 100%; max-width: 100%;
  object-fit: contain; object-position: center top; display: block;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%);
}
#${OVERLAY_ID} .ks-p-contact-portrait-hint {
  position: absolute; right: 8px; bottom: 8px; z-index: 2; pointer-events: none;
  padding: 3px 8px; border-radius: 999px; font-size: 11px; color: #e2e8f0;
  background: rgba(15,23,42,0.76); border: 1px solid rgba(148,163,184,0.34);
}
#${OVERLAY_ID}[data-ks-safe-mode="true"] [data-ks-safe="false"] {
  display: none !important;
}
#${OVERLAY_ID} [data-ks-phone-lightbox="1"] [hidden],
[data-ks-phone-lightbox="1"] [hidden] {
  display: none !important;
}
#${OVERLAY_ID} .ks-p-lightbox {
  position: absolute; inset: 0; z-index: 60;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 14px; gap: 8px; background: rgba(2,6,23,0.94);
}
#${OVERLAY_ID} .ks-p-lightbox-header {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  width: 100%; max-width: 720px; flex-wrap: nowrap;
}
#${OVERLAY_ID} .ks-p-lightbox-controls {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  width: 100%; max-width: 720px; flex-wrap: wrap;
}
#${OVERLAY_ID} .ks-p-lightbox-chip {
  padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
  border: 1px solid rgba(148,163,184,0.34); background: rgba(15,23,42,0.86);
  color: #cbd5e1; cursor: pointer; white-space: nowrap;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
#${OVERLAY_ID} .ks-p-lightbox-chip.is-safe-on {
  background: rgba(16,185,129,0.22); border-color: rgba(52,211,153,0.65); color: #d1fae5;
}
#${OVERLAY_ID} .ks-p-lightbox-chip.is-mask-on {
  background: rgba(56,189,248,0.24); border-color: rgba(56,189,248,0.62); color: #e0f2fe;
}
#${OVERLAY_ID} .ks-p-lightbox-toggle {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px; border-radius: 999px;
  background: rgba(15,23,42,0.86); border: 1px solid rgba(148,163,184,0.34);
  flex-shrink: 0;
}
#${OVERLAY_ID} .ks-p-lightbox-tab {
  padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 600;
  border: none; background: transparent; color: #cbd5e1; cursor: pointer;
  white-space: nowrap; transition: background 0.16s ease, color 0.16s ease;
}
#${OVERLAY_ID} .ks-p-lightbox-tab.is-active {
  background: rgba(56,189,248,0.28); color: #f8fafc;
  box-shadow: inset 0 0 0 1px rgba(56,189,248,0.58);
}
#${OVERLAY_ID} .ks-p-lightbox-img {
  max-width: 96%; max-height: calc(100% - 108px); width: auto; height: auto;
  object-fit: contain; border-radius: 12px; display: block;
  box-shadow: 0 20px 54px rgba(0,0,0,0.65);
}
#${OVERLAY_ID} .ks-p-lightbox.has-filmstrip .ks-p-lightbox-img {
  max-height: calc(100% - 196px);
}
#${OVERLAY_ID} .ks-p-lightbox-filmstrip {
  width: 100%; max-width: 720px; padding: 6px 8px; border-radius: 12px;
  background: rgba(15,23,42,0.86); border: 1px solid rgba(148,163,184,0.24);
  overflow-x: auto; overflow-y: hidden; flex-shrink: 0;
  scrollbar-width: thin; scrollbar-color: rgba(148,163,184,0.34) transparent;
}
#${OVERLAY_ID} .ks-p-lightbox-filmstrip-track {
  display: flex; align-items: stretch; gap: 6px; width: max-content; min-width: 100%;
}
#${OVERLAY_ID} .ks-p-lightbox-thumb {
  position: relative; width: 68px; flex: 0 0 68px; padding: 3px; border-radius: 9px;
  border: 1px solid rgba(148,163,184,0.28); background: rgba(15,23,42,0.92);
  color: #cbd5e1; cursor: pointer; display: flex; flex-direction: column; gap: 3px;
  align-items: center; text-align: center;
}
#${OVERLAY_ID} .ks-p-lightbox-thumb.is-active {
  border-color: rgba(56,189,248,0.9); background: rgba(56,189,248,0.18); color: #f8fafc;
  box-shadow: 0 0 0 1px rgba(56,189,248,0.45);
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-media {
  position: relative; width: 60px; height: 54px; border-radius: 6px; overflow: hidden;
  background: rgba(30,41,59,0.9); flex-shrink: 0;
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-img {
  width: 100%; height: 100%; object-fit: cover; object-position: 50% 14%; display: block;
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-badges {
  position: absolute; top: 2px; right: 2px; display: flex; flex-wrap: nowrap;
  gap: 2px; pointer-events: none; z-index: 2;
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-badge {
  padding: 1px 4px; border-radius: 999px;
  font-size: 9px; font-weight: 700; line-height: 1.2; color: #f8fafc;
  background: rgba(15,23,42,0.82); border: 1px solid rgba(148,163,184,0.4);
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-badge.is-masked {
  background: rgba(14,116,144,0.88); border-color: rgba(56,189,248,0.65);
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-badge.is-intimate {
  background: rgba(159,18,57,0.88); border-color: rgba(251,113,133,0.68);
}
#${OVERLAY_ID} .ks-p-lightbox-thumb-label {
  width: 100%; font-size: 10px; line-height: 1.2; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap;
}
#${OVERLAY_ID} .ks-p-gacha-showcase-mono {
  font-size: 28px; font-weight: 700; color: #e2e8f0;
}
#${OVERLAY_ID} .ks-p-cta-full {
  width: 100%; display: flex; align-items: center; justify-content: center; text-align: center;
}
#${OVERLAY_ID} .ks-p-typing-bubble {
  padding: 7px 11px; border-radius: 14px; font-size: 12px; color: #94a3b8; font-style: italic;
  background: rgba(30,41,59,0.72); border: 1px dashed rgba(56,189,248,0.38);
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
  position: absolute; top: 46px; bottom: auto; left: 50%; right: auto; z-index: 50;
  transform: translateX(-50%); width: fit-content; max-width: calc(100% - 28px);
  padding: 7px 13px; border-radius: 12px; background: rgba(15,23,42,0.96);
  border: 1px solid rgba(56,189,248,0.5); color: #f8fafc; font-size: 12px;
  text-align: center; box-shadow: 0 10px 26px rgba(0,0,0,0.45); pointer-events: none;
}
#${OVERLAY_ID} .ks-p-toast.is-err { border-color: rgba(248,113,113,0.65); color: #fecaca; }
@media (min-width: 768px) {
  #${OVERLAY_ID} .ks-p-toast {
    top: 4px; padding: 5px 11px; font-size: 11.5px; line-height: 1.3;
    max-width: calc(100% - 16px); border-radius: 10px;
  }
}
#${OVERLAY_ID} .ks-p-footer-nav {
  display: flex; justify-content: center; padding: 6px; background: rgba(15,23,42,0.92);
  border-top: 1px solid rgba(148,163,184,0.14); flex-shrink: 0;
}
#${OVERLAY_ID} .ks-p-wallet-scroll {
  padding: 8px 12px 24px; gap: 7px;
}
#${OVERLAY_ID} .ks-p-wallet-scroll .ks-p-select,
#${OVERLAY_ID} .ks-p-wallet-scroll .ks-p-input {
  padding: 5px 9px; font-size: 12.5px;
}
#${OVERLAY_ID} .ks-p-wallet-scroll .ks-p-select {
  padding-right: 28px;
}
#${OVERLAY_ID} .ks-p-wallet-metric {
  display: flex; flex-direction: column; gap: 1px; padding: 5px 9px;
  border-radius: 10px; background: rgba(15,23,42,0.62); border: 1px solid rgba(148,163,184,0.18);
  flex: 0 0 auto; min-width: 0;
}
#${OVERLAY_ID} .ks-p-wallet-val { font-size: 15px; font-weight: 700; color: #f8fafc; word-break: break-word; }
#${OVERLAY_ID} .ks-p-wallet-val.is-gold { color: #fcd34d; }
#${OVERLAY_ID} .ks-p-wallet-val.is-cyan { color: #7dd3fc; }
#${OVERLAY_ID} .ks-p-exchange-preview {
  padding: 6px 9px; border-radius: 10px; background: rgba(15,23,42,0.78);
  border: 1px solid rgba(56,189,248,0.32); font-size: 11.5px; line-height: 1.35;
  display: flex; flex-direction: column; gap: 2px;
}
#${OVERLAY_ID} .ks-p-price-row {
  display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;
  padding: 6px 0; border-bottom: 1px dashed rgba(148,163,184,0.16); font-size: 12px;
}
#${OVERLAY_ID} .ks-p-price-row:last-child { border-bottom: none; padding-bottom: 0; }
#${OVERLAY_ID} .ks-p-ledger-row {
  display: flex; align-items: flex-start; gap: 8px; padding: 7px 9px;
  border-radius: 10px; background: rgba(15,23,42,0.58); border: 1px solid rgba(148,163,184,0.14);
  font-size: 12px; line-height: 1.4; word-break: break-word;
}
#${OVERLAY_ID} .ks-p-app-tile.is-dragging {
  outline: 2px dashed #38bdf8; border-radius: 14px; background: rgba(56,189,248,0.14);
}
#${OVERLAY_ID} .ks-p-tile-reorders {
  display: flex; gap: 3px; margin-top: 2px;
}
#${OVERLAY_ID} .ks-p-mini-btn {
  border: 1px solid rgba(148,163,184,0.3); background: rgba(15,23,42,0.85);
  color: #cbd5e1; border-radius: 6px; padding: 1px 5px; font-size: 10px; cursor: pointer;
}
#${OVERLAY_ID} .ks-p-hold-btn {
  position: relative; overflow: hidden; width: 100%; padding: 10px 12px;
  border-radius: 12px; border: 1px solid rgba(251,191,36,0.65);
  background: rgba(180,83,9,0.55); color: #fff; font-weight: 700; font-size: 13px;
  cursor: pointer; user-select: none; touch-action: none;
}
#${OVERLAY_ID} .ks-p-hold-fill {
  position: absolute; top: 0; left: 0; bottom: 0; width: 0%;
  background: linear-gradient(90deg, rgba(245,158,11,0.55), rgba(34,197,94,0.72));
  transition: width 40ms linear; pointer-events: none;
}
#${OVERLAY_ID} .ks-p-hold-label { position: relative; z-index: 2; }
#${OVERLAY_ID} .ks-p-msg-menu {
  display: inline-flex; gap: 6px; padding: 5px 8px; border-radius: 10px;
  background: rgba(15,23,42,0.96); border: 1px solid rgba(56,189,248,0.45);
  box-shadow: 0 8px 20px rgba(0,0,0,0.45); margin-top: 3px;
}
#${OVERLAY_ID} .ks-p-msg-more {
  border: none; background: transparent; color: #94a3b8; cursor: pointer;
  padding: 0 4px; font-size: 12px; line-height: 1;
}
#${OVERLAY_ID} .ks-p-msg-more:hover, #${OVERLAY_ID} .ks-p-msg-more:focus { color: #38bdf8; }
@media (max-width: 375px) {
  #${OVERLAY_ID} .ks-p-statusbar { padding: 8px 10px 6px; gap: 4px; }
  #${OVERLAY_ID} .ks-p-home { padding: 10px; gap: 8px; }
  #${OVERLAY_ID} .ks-p-statusbar .ks-p-pill { max-width: 112px; padding: 2px 7px; font-size: 10px; }
  #${OVERLAY_ID} .ks-p-app-icon { width: 48px; height: 48px; font-size: 21px; }
  #${OVERLAY_ID} .ks-p-app-label { font-size: 10.5px; max-width: 74px; }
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
    activeApp: 'home', // 'home' | 'messages' | 'contacts' | 'wallet' | 'forum' | 'bounty' | 'gacha' | 'wallpaper' | 'settings'
    desktopPage: wallpaperPrefs.desktopLayout.defaultPage || 0,
    freeDragEditMode: false,
    draggingAppId: '',
    walletTab: 'overview', // 'overview' | 'assets' | 'ledger' | 'guide'
    exchangeFromId: 'primary',
    exchangeToId: '',
    exchangeAmount: '',
    ledgerFilter: 'all', // 'all' | 'income' | 'expense' | 'exchange' | 'asset_income' | 'gift'
    giftItemRef: '',
    giftItemKey: '',
    giftTargetId: '',
    giftQty: '1',
    giftNote: '',
    openChatKey: '',
    dmSendingByChat: {},
    shouldScrollThreadToBottom: false,
    msgFilter: 'all',
    showGroupCreator: false,
    groupDraftName: '',
    groupSelectedIds: new Set(),
    showStickerPicker: false,
    showTransferDrawer: false,
    transferReview: null,
    showMemoryPanel: false,
    memoryTab: 'starred',
    editingMemoryKey: '',
    msgContextMenu: null,
    showProactivePanel: false,
    proactiveContactSearch: '',
    contactFilter: 'world',
    contactSearch: '',
    inspectContactId: '',
    portraitLightbox: null,
    forumTab: 'forum', // 'forum' | 'moments'
    forumBoardFilter: 'all',
    forumCrossWorld: false,
    showPostComposer: false,
    bountyTab: 'available',
    gachaTab: 'pull', // 'pull' | 'rates' | 'history'
    gachaPoolId: '',
    gachaSettling: false,
    lastGachaPulls: [],
    rateDraft: null,
    worldbookDigestPreview: '',
    toastText: '',
    toastErr: false,
  };

  let toastTimer = null;
  let longPressTimer = null;
  const bootTimers = new Set();
  const disposers = [];

  function scheduleBootTimer(fn, ms) {
    const id = hostSetTimeout(() => {
      bootTimers.delete(id);
      if (!isDestroyed) {
        try { fn(); } catch {}
      }
    }, ms);
    bootTimers.add(id);
    return id;
  }

  function clearLongPressTimer() {
    if (longPressTimer) {
      hostClearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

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
    const termTitle = getTerminalTitle(stat);
    const { primary } = getWorldCurrencies(stat);
    const bal = getWalletBalance(TX_PLAYER, 'primary', stat);
    const clock = formatShortClock(getGameTimeLabel(stat));
    const llmMode = normalizeLlmMode(phoneSettings.llmMode) || 'raw_main';
    const llmLabelMap = { raw_main: '主接口', preset_main: '预设', custom_api: '副API', offline: '离线' };
    const llmTitleMap = {
      raw_main: '当前 AI 驱动：主接口直连（点击可前往设置切换）',
      preset_main: '当前 AI 驱动：指定酒馆预设（点击可前往设置切换）',
      custom_api: '当前 AI 驱动：自定义副 API（点击可前往设置切换）',
      offline: '当前 AI 驱动：离线本地模式（点击可前往设置切换）',
    };
    const llmLabel = llmLabelMap[llmMode] || '主接口';

    return h('div', { className: 'ks-p-statusbar' }, [
      h('div', { className: 'ks-p-row' }, [
        h('span', { text: clock, style: { fontWeight: '700' }, title: getGameTimeLabel(stat) }),
        h('span', { className: 'ks-p-pill is-accent', dataset: { ksTerminalBrand: '1' }, text: termTitle, title: safeText(world?.name || termTitle) }),
      ]),
      h('div', { className: 'ks-p-row' }, [
        h('span', { className: 'ks-p-pill is-gold', text: `${bal.toLocaleString('en-US')} ${primary.name}` }),
        h('button', {
          className: 'ks-p-pill',
          dataset: { ksStatusLlmBadge: '1' },
          style: { cursor: 'pointer' },
          title: llmTitleMap[llmMode] || '点击前往终端设置',
          text: llmLabel,
          onClick: () => switchApp('settings'),
        }),
        h('button', {
          className: 'ks-p-icon-btn',
          text: '✕',
          title: `关闭${termTitle}`,
          dataset: { ksAction: 'close' },
          onClick: () => closePhone(),
        }),
      ]),
    ]);
  }

  function getOrderedApps() {
    const order = normalizeAppOrder(wallpaperPrefs.desktopLayout.appOrder);
    return order.map(id => APP_CATALOG.find(a => a.id === id)).filter(Boolean);
  }

  function renderAppTile(app, unreadCount, opts = {}) {
    const stat = opts.stat || null;
    const disp = getAppDisplayMeta(app, stat);
    const badge = app.id === 'messages' && unreadCount > 0
      ? h('span', { className: 'ks-p-badge', text: String(unreadCount > 99 ? '99+' : unreadCount) })
      : null;
    const isDragging = opts.draggable && uiState.draggingAppId === app.id;
    const iconBox = app.iconType === 'wallet-svg'
      ? h('div', { className: 'ks-p-app-icon', style: { borderColor: app.color, color: app.color } }, [createWalletSvgIcon()])
      : h('div', { className: 'ks-p-app-icon', style: { borderColor: app.color }, text: app.icon });
    const btn = h('button', {
      className: `ks-p-app-tile${isDragging ? ' is-dragging' : ''}`,
      title: disp.name,
      draggable: opts.draggable ? 'true' : undefined,
      style: opts.style || undefined,
      dataset: { ksApp: app.id, ksDesktopTile: 'free' },
      onClick: () => {
        if (opts.draggable && uiState.draggingAppId && uiState.draggingAppId !== app.id) {
          const order = normalizeAppOrder(wallpaperPrefs.desktopLayout.appOrder);
          const targetIdx = order.indexOf(app.id);
          moveDesktopApp(uiState.draggingAppId, targetIdx);
          uiState.draggingAppId = '';
          return;
        }
        switchApp(app.id);
      },
      onKeydown: e => {
        if (!opts.draggable) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault?.();
          moveDesktopApp(app.id, 'prev');
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault?.();
          moveDesktopApp(app.id, 'next');
        }
      },
    }, [
      iconBox,
      h('span', { className: 'ks-p-app-label', text: disp.short }),
      badge,
    ]);

    if (opts.draggable) {
      btn.addEventListener('dragstart', e => {
        uiState.draggingAppId = app.id;
        try { e.dataTransfer?.setData?.('text/plain', app.id); } catch {}
      });
      btn.addEventListener('dragover', e => { try { e.preventDefault?.(); } catch {} });
      btn.addEventListener('drop', e => {
        try { e.preventDefault?.(); } catch {}
        const srcId = uiState.draggingAppId || e.dataTransfer?.getData?.('text/plain') || '';
        uiState.draggingAppId = '';
        if (srcId && srcId !== app.id) {
          const order = normalizeAppOrder(wallpaperPrefs.desktopLayout.appOrder);
          moveDesktopApp(srcId, order.indexOf(app.id));
        }
      });
      btn.addEventListener('dragend', () => { uiState.draggingAppId = ''; });
      btn.addEventListener('touchstart', () => {
        clearLongPressTimer();
        longPressTimer = hostSetTimeout(() => {
          uiState.draggingAppId = uiState.draggingAppId === app.id ? '' : app.id;
          showToast(uiState.draggingAppId ? `已选中「${app.short}」，轻点目标位置完成换位` : '已取消移动');
          if (uiState.open) renderPhone();
        }, 420);
      });
      btn.addEventListener('touchend', () => clearLongPressTimer());
      btn.addEventListener('touchcancel', () => clearLongPressTimer());
    }

    if (opts.draggable && uiState.freeDragEditMode) {
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } }, [
        btn,
        h('div', { className: 'ks-p-tile-reorders' }, [
          h('button', { className: 'ks-p-mini-btn', text: '◀', title: '前移', onClick: () => moveDesktopApp(app.id, 'prev') }),
          h('button', { className: 'ks-p-mini-btn', text: '▶', title: '后移', onClick: () => moveDesktopApp(app.id, 'next') }),
        ]),
      ]);
    }
    return btn;
  }

  function formatHomeChapterDisplay(stat) {
    const chNum = Math.trunc(Number(stat?.世界?.章节号) || 0);
    const chName = safeText(stat?.世界?.章节名 || '').trim();
    if (chNum > 0 && chName) {
      if (/^(?:序章|终章|尾声|番外|第\s*[\d零一二三四五六七八九十百千]+\s*[章卷幕回节篇话])/.test(chName)) {
        return chName;
      }
      return `第 ${chNum} 章 · ${chName}`;
    }
    if (chName) return chName;
    if (chNum > 0) return `第 ${chNum} 章`;
    return '序章';
  }

  function renderHome(stat) {
    const unread = getUnreadCount();
    const world = getActiveWorld(stat);
    const { specials } = getWorldCurrencies(stat);
    const desktopMode = 'free';
    const page2Enabled = wallpaperPrefs.desktopLayout.page2Enabled === true;
    const activePage = page2Enabled ? (uiState.desktopPage === 1 ? 1 : 0) : 0;
    const appPages = wallpaperPrefs.desktopLayout.appPages || {};
    const orderedApps = getOrderedApps();

    const homeEl = h('div', {
      className: 'ks-p-home',
      dataset: { ksDesktopPage: String(activePage), ksDesktopMode: desktopMode },
    });
    applyWallpaperStyle(homeEl);

    // Sleek single-line home toolbar (contextual page label avoids repeating status-bar terminal badge)
    const toolbarLabel = page2Enabled
      ? `自由桌面 · 第 ${activePage + 1} 页`
      : '自由桌面 · 全部应用';
    const toolbar = h('div', { className: 'ks-p-row-between', dataset: { ksHomeToolbar: '1' } }, [
      h('span', {
        className: 'ks-p-pill',
        dataset: { ksHomePageLabel: '1' },
        text: toolbarLabel,
        style: { maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      }),
      h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-icon-btn',
          text: uiState.freeDragEditMode ? '✓ 完成' : '⇅ 排序',
          title: '开启拖拽/方向键重排应用图标',
          onClick: () => { uiState.freeDragEditMode = !uiState.freeDragEditMode; uiState.draggingAppId = ''; renderPhone(); },
        }),
        h('button', {
          className: 'ks-p-icon-btn',
          dataset: { ksAction: 'reset-desktop-layout' },
          text: '↺ 重置排序',
          title: '重置默认图标排序与布局',
          onClick: () => { resetDesktopLayout(); showToast('已重置默认桌面布局'); },
        }),
      ]),
    ]);

    const dockIds = ['messages', 'contacts', 'wallet', 'settings'];
    const dockIdSet = new Set(dockIds);
    const inSortMode = Boolean(uiState.freeDragEditMode);
    const dedupeDockFromGrid = !inSortMode;

    // Free-Drag Desktop (Dual Pages + Drag/Touch/Keyboard Reorder)
    let swipeStartX = 0;
    homeEl.addEventListener('pointerdown', e => { swipeStartX = Number(e?.clientX) || 0; });
    homeEl.addEventListener('pointerup', e => {
      if (!page2Enabled || uiState.freeDragEditMode) return;
      const dx = (Number(e?.clientX) || 0) - swipeStartX;
      if (dx < -45 && uiState.desktopPage === 0) setDesktopPage(1);
      else if (dx > 45 && uiState.desktopPage === 1) setDesktopPage(0);
    });

    const visibleApps = inSortMode
      ? (page2Enabled
        ? orderedApps.filter(a => (appPages[a.id] ?? a.defaultPage) === activePage)
        : orderedApps)
      : (page2Enabled
        ? orderedApps.filter(a => {
          const p = appPages[a.id] ?? a.defaultPage;
          if (p !== activePage) return false;
          return activePage === 1 || !dockIdSet.has(a.id);
        })
        : orderedApps.filter(a => !dockIdSet.has(a.id)));
    const visibleIdSet = new Set(visibleApps.map(a => a.id));
    const activeDockIds = dockIds.filter(id => !visibleIdSet.has(id));
    const dock = inSortMode
      ? h('div', {
        className: 'ks-p-muted',
        dataset: { ksSortModeHint: '1' },
        style: { textAlign: 'center', fontSize: '11px', padding: '4px 8px' },
        text: '排序模式：8 个应用均可拖动或点 ◀ / ▶ 调整顺序（完成后底栏固定消息/通讯录/钱包/设置）',
      })
      : (activeDockIds.length
        ? h('div', { className: 'ks-p-dock', dataset: { ksHomeDock: '1' } }, activeDockIds.map(id => {
          const app = APP_CATALOG.find(a => a.id === id);
          return app ? renderAppTile(app, unread, { stat }) : null;
        }))
        : null);
    const activeOdds = computeNextPullOdds(uiState.gachaPoolId || '');

    // Plan B Home widget: hide 0-balance secondary currencies & visually separate gacha ticket badge from cash
    const positiveHomeSpecials = specials
      .filter(c => c && c.id !== 'cross_beacon' && c.id !== 'standard_credit')
      .map(c => ({ ...c, balance: getWalletBalance(TX_PLAYER, c.id, stat) }))
      .filter(c => c.balance > 0);
    const beaconMetaHome = resolveCurrency('cross_beacon', stat);
    const beaconBalHome = getWalletBalance(TX_PLAYER, 'cross_beacon', stat);

    const topWidget = activePage === 0
      ? h('div', { className: 'ks-p-widget', dataset: { ksHomeWorldWidget: '1' } }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: safeText(world?.name || '白银之城'), style: { fontSize: '15px' } }),
          h('span', { className: 'ks-p-muted', dataset: { ksHomeChapterLabel: '1' }, text: formatHomeChapterDisplay(stat) }),
        ]),
        h('div', { className: 'ks-p-muted', style: { marginTop: '4px' }, text: `📍 ${safeText(stat?.世界?.地点?.显示名 || world?.defaultLocation?.name || '当前地点')}` }),
        positiveHomeSpecials.length
          ? h('div', { className: 'ks-p-row', dataset: { ksHomeCashChips: '1' }, style: { marginTop: '7px' } }, positiveHomeSpecials.map(c =>
            h('span', { className: 'ks-p-pill', text: `${c.name}: ${c.balance.toLocaleString('en-US')}` }),
          ))
          : null,
        h('div', {
          className: 'ks-p-row-between',
          dataset: { ksHomeBeaconRow: '1' },
          style: {
            marginTop: '7px', paddingTop: '6px',
            borderTop: '1px dashed rgba(148,163,184,0.18)',
          },
        }, [
          h('span', {
            className: 'ks-p-pill',
            dataset: { ksHomeBeaconPill: '1' },
            style: {
              background: 'rgba(168,85,247,0.18)',
              borderColor: 'rgba(192,132,252,0.45)',
              color: '#e9d5ff',
            },
            text: `✦ 抽卡券（${beaconMetaHome.name || '跨界信标'}）: ${beaconBalHome.toLocaleString('en-US')} 枚`,
          }),
          h('button', {
            className: 'ks-p-mini-btn',
            dataset: { ksAction: 'home-goto-gacha' },
            text: '去结缘 →',
            onClick: () => switchApp('gacha'),
          }),
        ]),
      ])
      : h('div', { className: 'ks-p-widget' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: `${getTerminalTitle(stat)} · 扩展桌面`, style: { fontSize: '14px' } }),
          h('span', { className: 'ks-p-pill is-accent', text: `结缘保底 ${activeOdds.currentPity}/${activeOdds.hardPity}` }),
        ]),
        h('div', { className: 'ks-p-muted', style: { marginTop: '6px' }, text: `待同步主线记录：${phoneState.pendingStorySync.length} 条｜未读消息：${unread} 条` }),
      ]);

    const grid = h('div', {
      className: 'ks-p-app-grid',
      dataset: { ksHomeDockDeduped: dedupeDockFromGrid ? '1' : '0' },
    }, visibleApps.map(a => renderAppTile(a, unread, { stat, draggable: true })));

    const page2AppCount = orderedApps.filter(a => (appPages[a.id] ?? a.defaultPage) === 1).length;
    const showPager = page2Enabled && (page2AppCount > 0 || uiState.freeDragEditMode || activePage === 1);
    const pager = showPager
      ? h('div', { className: 'ks-p-pager' }, [
        h('button', { className: 'ks-p-icon-btn', text: '◀', title: '桌面第1页', onClick: () => setDesktopPage(0) }),
        h('button', { className: `ks-p-dot${activePage === 0 ? ' is-active' : ''}`, title: '第1页', onClick: () => setDesktopPage(0) }),
        h('button', { className: `ks-p-dot${activePage === 1 ? ' is-active' : ''}`, title: '第2页', onClick: () => setDesktopPage(1) }),
        h('button', { className: 'ks-p-icon-btn', text: '▶', title: '桌面第2页', onClick: () => setDesktopPage(1) }),
      ])
      : null;

    homeEl.appendChild(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [toolbar, topWidget, grid]));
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

  function getProactiveSettingsContacts(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const activeW = getActiveWorkId(stat);
    const mvuRoles = stat?.角色状态 && typeof stat.角色状态 === 'object' ? stat.角色状态 : {};
    const dmChats = phoneState?.chats && typeof phoneState.chats === 'object' ? phoneState.chats : {};
    const excludedSet = getExcludedIdSet(stat);
    const absentCanonSet = getReplacedAbsentCanonIdSet(stat);
    return getMergedContacts(stat).filter(c => {
      if (!c || !c.id) return false;
      if (excludedSet.has(c.id) || absentCanonSet.has(c.id)) return false;
      if (c.notYetIntroduced || c.unavailable) return false;
      const cWorld = safeText(c.worldId || c.workId || '').trim();
      const inActiveWorld = Boolean(cWorld && cWorld === activeW);
      const inCurrentSaveMvu = Boolean(c.inMvu || Object.prototype.hasOwnProperty.call(mvuRoles, c.id));
      const chatRec = dmChats[c.id];
      const hasExistingChat = Boolean(chatRec && Array.isArray(chatRec.messages) && chatRec.messages.length > 0);
      return inActiveWorld || inCurrentSaveMvu || hasExistingChat;
    });
  }

  // Shared Proactive Incoming Messaging Rules Card (rendered in BOTH Messages & Settings)
  function renderProactiveSettingsCard(stat) {
    const cfg = getProactiveSettings();
    const contacts = getProactiveSettingsContacts(stat);
    const searchQ = safeText(uiState.proactiveContactSearch || '').trim().toLowerCase();
    const filteredContacts = contacts.filter(c => {
      if (!searchQ) return true;
      const safeSub = sanitizeGiftTargetSubLabel(c.identity || c.faction, c);
      return `${c.name} ${safeSub} ${c.id}`.toLowerCase().includes(searchQ);
    });
    const filterSet = new Set(cfg.contactFilterIds || []);

    return h('div', { className: 'ks-p-card', dataset: { ksProactivePanel: '1' } }, [
      h('strong', { text: '✉ 主动来信精细化规则' }),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, [
        h('input', {
          type: 'checkbox',
          checked: cfg.globalEnabled,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => { saveProactiveSettings({ globalEnabled: Boolean(e.target.checked) }); },
        }),
        h('span', { style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' }, text: '全局主动来信总开关' }),
      ]),
      h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
        h('span', { text: '检查间隔（回合）' }),
        h('input', {
          className: 'ks-p-input', type: 'number', min: '1', max: '50', value: String(cfg.checkInterval), style: { width: '74px' },
          onChange: e => { saveProactiveSettings({ checkInterval: Number(e.target.value) }); },
        }),
      ]),
      h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
        h('span', { text: '触发概率（0-100%）' }),
        h('input', {
          className: 'ks-p-input', type: 'number', min: '0', max: '100', value: String(cfg.triggerProbability), style: { width: '74px' },
          onChange: e => { saveProactiveSettings({ triggerProbability: Number(e.target.value) }); },
        }),
      ]),
      h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
        h('span', { text: '单角色冷却（回合）' }),
        h('input', {
          className: 'ks-p-input', type: 'number', min: '0', max: '50', value: String(cfg.contactCooldownTurns), style: { width: '74px' },
          onChange: e => { saveProactiveSettings({ contactCooldownTurns: Number(e.target.value) }); },
        }),
      ]),
      h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
        h('span', { text: '好感度权重系数（0-5）' }),
        h('input', {
          className: 'ks-p-input', type: 'number', min: '0', max: '5', step: '0.5', value: String(cfg.affectionWeight), style: { width: '74px' },
          onChange: e => { saveProactiveSettings({ affectionWeight: Number(e.target.value) }); },
        }),
      ]),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, [
        h('input', {
          type: 'checkbox',
          checked: cfg.skipUnreadThreads,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => { saveProactiveSettings({ skipUnreadThreads: Boolean(e.target.checked) }); },
        }),
        h('span', { style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' }, text: '跳过已有未读消息的会话' }),
      ]),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, [
        h('input', {
          type: 'checkbox',
          checked: cfg.dndEnabled,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => { saveProactiveSettings({ dndEnabled: Boolean(e.target.checked) }); },
        }),
        h('span', { style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' }, text: '启用游戏内免打扰时段（支持跨午夜，如 23→7）' }),
      ]),
      cfg.dndEnabled
        ? h('div', { className: 'ks-p-row', style: { fontSize: '12px' } }, [
          h('span', { text: '起' }),
          h('input', {
            className: 'ks-p-input', type: 'number', min: '0', max: '23', value: String(cfg.dndStartHour), style: { width: '64px' },
            onChange: e => { saveProactiveSettings({ dndStartHour: Number(e.target.value) }); },
          }),
          h('span', { text: '时 — 止' }),
          h('input', {
            className: 'ks-p-input', type: 'number', min: '0', max: '23', value: String(cfg.dndEndHour), style: { width: '64px' },
            onChange: e => { saveProactiveSettings({ dndEndHour: Number(e.target.value) }); },
          }),
          h('span', { text: '时' }),
        ])
        : null,
      h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
        h('span', { text: '联系人名单模式' }),
        h('div', { className: 'ks-p-tabs' }, [
          h('button', {
            className: `ks-p-tab${cfg.contactFilterMode === 'exclude' ? ' is-active' : ''}`,
            text: '黑名单排除',
            onClick: () => saveProactiveSettings({ contactFilterMode: 'exclude' }),
          }),
          h('button', {
            className: `ks-p-tab${cfg.contactFilterMode === 'allow' ? ' is-active' : ''}`,
            text: '仅白名单允许',
            onClick: () => saveProactiveSettings({ contactFilterMode: 'allow' }),
          }),
        ]),
      ]),
      h('div', {
        className: 'ks-p-muted',
        dataset: { ksProactiveFilterHint: '1' },
        style: { fontSize: '11.5px', lineHeight: '1.35' },
        text: cfg.contactFilterMode === 'allow'
          ? '当前为白名单模式：只有勾选的角色才会主动给你发消息。'
          : '当前为黑名单模式：勾选的角色将不会主动给你发消息。',
      }),
      h('input', {
        className: 'ks-p-input',
        placeholder: '搜索联系人过滤名单…',
        value: uiState.proactiveContactSearch,
        onInput: e => { uiState.proactiveContactSearch = e.target.value; renderPhone(); },
      }),
      h('div', {
        style: { display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '110px', overflowY: 'auto' },
        dataset: { ksProactiveContactList: '1' },
      },
      filteredContacts.length
        ? filteredContacts.map(c => {
          const safeSub = sanitizeGiftTargetSubLabel(c.identity || c.faction, c);
          return h('label', {
            className: 'ks-p-row',
            dataset: { ksProactiveContactId: c.id },
            style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' },
          }, [
            h('input', {
              type: 'checkbox',
              checked: filterSet.has(c.id),
              style: { flexShrink: '0', marginTop: '2px' },
              onChange: e => {
                const nextSet = new Set(cfg.contactFilterIds || []);
                if (e.target.checked) nextSet.add(c.id);
                else nextSet.delete(c.id);
                saveProactiveSettings({ contactFilterIds: [...nextSet] });
              },
            }),
            h('span', {
              style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' },
              text: safeSub ? `${c.name}（${safeSub}）` : c.name,
            }),
          ]);
        })
        : [h('div', { className: 'ks-p-muted', text: '当前世界暂无可匹配的活跃联系人。' })]),
    ]);
  }

  // --- App 1: Messages UI ---
  function renderMessagesApp(stat) {
    const excludedSet = getExcludedIdSet(stat);
    if (uiState.openChatKey && uiState.openChatKey.startsWith('dm:') && excludedSet.has(uiState.openChatKey.slice(3))) {
      uiState.openChatKey = '';
    }
    if (uiState.openChatKey) return renderMessageThread(stat);

    // Strictly scoped to active-world + introduced/available + recruited/chatted cross-world guests (prevents V034-LIVE-BUG-01 / A-P0-1)
    const contacts = getProactiveSettingsContacts(stat);
    // Ensure starter contacts appear in chat list if already messaged, plus quick start
    const threads = [
      ...Object.values(phoneState.chats || {})
        .filter(c => c && !excludedSet.has(safeText(c.id).trim()))
        .map(c => ({ ...c, isGroup: false })),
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
          onClick: () => { uiState.showGroupCreator = !uiState.showGroupCreator; uiState.showProactivePanel = false; renderPhone(); },
        }),
        h('button', {
          className: 'ks-p-btn is-ghost',
          dataset: { ksAction: 'toggle-proactive-settings' },
          text: '来信设置',
          onClick: () => { uiState.showProactivePanel = !uiState.showProactivePanel; uiState.showGroupCreator = false; renderPhone(); },
        }),
        h('button', {
          className: 'ks-p-btn is-amber',
          dataset: { ksAction: 'trigger-proactive' },
          disabled: isActionBusy('proactive-trigger'),
          text: '触发来信',
          title: '触发角色主动发来终端消息',
          onClick: () => { triggerProactiveMessage(); },
        }),
      ]),
    ]));

    if (uiState.showProactivePanel) {
      scroll.appendChild(renderProactiveSettingsCard(stat));
    }

    // Group creator panel
    if (uiState.showGroupCreator) {
      const nameInput = h('input', {
        className: 'ks-p-input',
        placeholder: '输入群聊名称（如：同行行动小队）',
        value: uiState.groupDraftName,
        onInput: e => { uiState.groupDraftName = e.target.value; },
      });
      const memberChecks = contacts.map(c => {
        const checked = uiState.groupSelectedIds.has(c.id);
        const safeSub = sanitizeGiftTargetSubLabel(c.identity || c.faction, c);
        return h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, [
          h('input', {
            type: 'checkbox',
            checked,
            style: { flexShrink: '0', marginTop: '2px' },
            onChange: e => {
              if (e.target.checked) uiState.groupSelectedIds.add(c.id);
              else uiState.groupSelectedIds.delete(c.id);
            },
          }),
          h('span', {
            style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' },
            text: safeSub ? `${c.name}（${safeSub}）` : c.name,
          }),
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
      scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksEmptyMsgQuickStart: '1' } }, [
        h('div', { className: 'ks-p-muted', text: '还没有对话记录。点击下方伙伴直接开始私聊，或点击「触发来信」触发主动消息。' }),
        h('div', { className: 'ks-p-row' }, contacts.slice(0, 4).map(c => h('button', {
          className: 'ks-p-btn is-ghost',
          dataset: { ksQuickDmId: c.id },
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
            uiState.shouldScrollThreadToBottom = true;
            markThreadRead(t.chatKey);
            renderPhone();
          },
        }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('div', { className: 'ks-p-row' }, [
              t.isGroup
                ? h('div', {
                  className: 'ks-p-avatar',
                  style: { backgroundColor: '#6366f1' },
                  text: '群',
                })
                : createPortraitAvatarEl({
                  charId: t.id,
                  name: contact?.name || t.title,
                  formName: contact?.currentForm || '',
                  avatarBg: contact?.avatarBg || '#6366f1',
                  monogram: contact?.monogram || t.title.slice(0, 1),
                  avatarUrl: contact?.customAvatar || resolveDualDomainAvatarUrl(contact || { id: t.id }, contact?.currentForm || '', stat),
                  portraitUrl: contact?.portraitUrl || '',
                  avatarCrop: contact?.avatarCrop || '',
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
    const isSending = Boolean(uiState.dmSendingByChat[chatKey]);
    const scroll = h('div', { className: 'ks-p-scroll', dataset: { ksChatScroll: '1' } });

    // UI-05: Independently scrollable compact Memory Manager sheet docked cleanly above .ks-p-scroll
    let memoryDock = null;
    if (uiState.showMemoryPanel) {
      const mem = ensureThreadMemories(thread);
      let memSummaryVal = thread.memorySummary || '';
      let newStarVal = '';
      const activeBucket = uiState.memoryTab === 'auto' ? 'auto' : 'starred';
      const items = activeBucket === 'auto' ? mem.auto : mem.starred;

      memoryDock = h('div', { className: 'ks-p-memory-dock', dataset: { ksMemoryDock: '1' } }, [
        h('div', { className: 'ks-p-card', dataset: { ksMemoryManager: '1' } }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('strong', { text: '🧠 会话记忆管理' }),
            h('button', { className: 'ks-p-icon-btn', text: '收起', onClick: () => { uiState.showMemoryPanel = false; renderPhone(); } }),
          ]),
          h('div', { className: 'ks-p-tabs' }, [
            h('button', {
              className: `ks-p-tab${activeBucket === 'starred' ? ' is-active' : ''}`,
              text: `⭐ 星标记忆 (${mem.starred.length}/${STARRED_MEMORY_CAP})`,
              onClick: () => { uiState.memoryTab = 'starred'; renderPhone(); },
            }),
            h('button', {
              className: `ks-p-tab${activeBucket === 'auto' ? ' is-active' : ''}`,
              text: `📝 自动摘录 (${mem.auto.length}/${AUTO_MEMORY_CAP})`,
              onClick: () => { uiState.memoryTab = 'auto'; renderPhone(); },
            }),
          ]),
          h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '12px' } }, [
            h('input', {
              type: 'checkbox',
              checked: mem.autoMemoryPaused,
              onChange: e => { setAutoMemoryPaused(chatKey, Boolean(e.target.checked)); },
            }),
            h('span', { text: '暂停本会话自动摘录记忆' }),
          ]),
          activeBucket === 'starred'
            ? h('div', { className: 'ks-p-row' }, [
              h('div', { style: { flex: '1' } }, [h('input', {
                className: 'ks-p-input',
                placeholder: '手动新增一条星标记忆…',
                onInput: e => { newStarVal = e.target.value; },
              })]),
              h('button', {
                className: 'ks-p-btn',
                text: '+ 添加',
                onClick: () => {
                  if (!newStarVal.trim()) return;
                  rememberMessage(chatKey, '', { bucket: 'starred', text: newStarVal.trim(), senderName: '手动备注' });
                },
              }),
            ])
            : null,
          ...(items.length ? items.map(entry => {
            const editKey = `${activeBucket}:${entry.id}`;
            const isEditing = uiState.editingMemoryKey === editKey;
            let editDraft = entry.text;
            return h('div', { className: 'ks-p-card', style: { padding: '7px 9px', background: 'rgba(15,23,42,0.7)' } }, [
              isEditing
                ? h('div', { className: 'ks-p-row' }, [
                  h('div', { style: { flex: '1' } }, [h('input', { className: 'ks-p-input', value: editDraft, onInput: e => { editDraft = e.target.value; } })]),
                  h('button', { className: 'ks-p-mini-btn', text: '保存', onClick: () => { editThreadMemory(chatKey, activeBucket, entry.id, editDraft); uiState.editingMemoryKey = ''; renderPhone(); } }),
                  h('button', { className: 'ks-p-mini-btn', text: '取消', onClick: () => { uiState.editingMemoryKey = ''; renderPhone(); } }),
                ])
                : h('div', { className: 'ks-p-row-between' }, [
                  h('span', { style: { fontSize: '12px', flex: '1' }, text: `${entry.senderName}：${entry.text}` }),
                  h('div', { className: 'ks-p-row' }, [
                    h('button', { className: 'ks-p-mini-btn', text: '改', onClick: () => { uiState.editingMemoryKey = editKey; renderPhone(); } }),
                    h('button', { className: 'ks-p-mini-btn', text: '删', onClick: () => { deleteThreadMemory(chatKey, activeBucket, entry.id); } }),
                  ]),
                ]),
            ]);
          }) : [h('div', { className: 'ks-p-muted', text: '暂无记忆条目（长按或右键消息可点「记住这条」）。' })]),
          h('textarea', {
            className: 'ks-p-textarea',
            placeholder: '会话总摘要（自动注入终端回复上下文）…',
            value: memSummaryVal,
            onInput: e => { memSummaryVal = e.target.value; },
          }),
          h('div', { className: 'ks-p-row' }, [
            h('button', {
              className: 'ks-p-btn',
              text: '保存摘要',
              onClick: () => { setThreadMemory(chatKey, memSummaryVal); showToast('已保存会话记忆摘要'); },
            }),
            h('button', {
              className: 'ks-p-btn is-danger',
              text: '清空全部记忆',
              onClick: () => { clearThreadMemories(chatKey); showToast('已清空本会话记忆'); },
            }),
          ]),
        ]),
      ]);
    }

    // Messages (with 500ms long-press, right-click contextmenu & accessible ⋯ for regular messages ONLY)
    (thread.messages || []).forEach(m => {
      const isUser = m.sender === 'user';
      const isSys = m.sender === 'system' || m.type === 'system';
      const canRemember = isRememberableMessage(m);
      const wrap = h('div', {
        className: `ks-p-bubble-wrap${isUser ? ' is-user' : ''}${isSys ? ' is-sys' : ''}`,
        dataset: { ksMsgId: m.id, ksMsgType: m.type || 'text' },
      });
      if (!isSys) {
        const metaRow = h('div', { className: 'ks-p-row', style: { gap: '4px' } }, [
          h('span', { className: 'ks-p-muted', text: `${m.senderName} · ${formatShortClock(m.time)}` }),
          canRemember
            ? h('button', {
              className: 'ks-p-msg-more',
              text: '⋯',
              title: '消息操作（记住这条 / 删除）',
              dataset: { ksMsgMenuTrigger: m.id },
              onClick: e => {
                e.stopPropagation?.();
                uiState.msgContextMenu = (uiState.msgContextMenu?.msgId === m.id) ? null : { chatKey, msgId: m.id };
                renderPhone();
              },
            })
            : null,
        ]);
        wrap.appendChild(metaRow);
      }

      const attachContextTriggers = targetEl => {
        if (!canRemember || !targetEl) return;
        targetEl.addEventListener('contextmenu', e => {
          e.preventDefault?.();
          uiState.msgContextMenu = { chatKey, msgId: m.id };
          renderPhone();
        });
        targetEl.addEventListener('pointerdown', () => {
          clearLongPressTimer();
          longPressTimer = hostSetTimeout(() => {
            uiState.msgContextMenu = { chatKey, msgId: m.id };
            renderPhone();
          }, LONG_PRESS_MS);
        });
        ['pointerup', 'pointercancel', 'pointerleave', 'pointermove'].forEach(evt => {
          targetEl.addEventListener(evt, () => clearLongPressTimer());
        });
      };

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
              h('button', { className: 'ks-p-btn is-danger', disabled: isActionBusy(`tx:${tx.id}`), text: '撤回转账', onClick: () => { refundTransfer(chatKey, tx.id); } }),
            ])
            : null,
        ]);
        wrap.appendChild(card);
      } else if (m.type === 'sticker') {
        const stk = BUILTIN_STICKERS.find(s => s.id === m.stickerId) || BUILTIN_STICKERS.find(s => m.text.includes(s.tag)) || BUILTIN_STICKERS[0];
        const bubble = h('div', {
          className: 'ks-p-bubble',
          style: { background: stk.bg, borderColor: stk.color, textAlign: 'center', minWidth: '78px' },
        }, [
          h('div', { text: stk.glyph, style: { fontSize: '28px', lineHeight: '1.2' } }),
          h('div', { text: stk.tag, style: { fontSize: '11px', color: stk.color } }),
        ]);
        attachContextTriggers(bubble);
        wrap.appendChild(bubble);
      } else {
        const bubble = h('div', { className: 'ks-p-bubble', text: m.text });
        attachContextTriggers(bubble);
        wrap.appendChild(bubble);
      }

      if (canRemember && uiState.msgContextMenu?.chatKey === chatKey && uiState.msgContextMenu?.msgId === m.id) {
        wrap.appendChild(h('div', { className: 'ks-p-msg-menu', dataset: { ksMsgMenu: m.id } }, [
          h('button', {
            className: 'ks-p-mini-btn',
            dataset: { ksAction: 'remember-msg' },
            text: '⭐ 记住这条',
            onClick: () => {
              const res = rememberMessage(chatKey, m.id);
              uiState.msgContextMenu = null;
              if (res.ok) showToast('⭐ 已加入本会话星标记忆');
              else showToast(res.error, true);
            },
          }),
          h('button', {
            className: 'ks-p-mini-btn',
            dataset: { ksAction: 'delete-msg' },
            text: '🗑 删除',
            onClick: () => {
              deleteMessage(chatKey, m.id);
              showToast('已删除消息及关联记忆');
            },
          }),
          h('button', {
            className: 'ks-p-mini-btn',
            text: '关闭',
            onClick: () => { uiState.msgContextMenu = null; renderPhone(); },
          }),
        ]));
      }
      scroll.appendChild(wrap);
    });

    if (isSending) {
      scroll.appendChild(h('div', { className: 'ks-p-bubble-wrap', dataset: { ksTypingIndicator: '1' } }, [
        h('div', { className: 'ks-p-typing-bubble', text: '对方正在输入…' }),
      ]));
    }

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

    // 650ms Hold-to-Transfer Review Sheet
    if (uiState.transferReview && uiState.transferReview.chatKey === chatKey) {
      const rev = uiState.transferReview;
      const holdBtn = h('button', {
        type: 'button',
        className: 'ks-p-hold-btn',
        dataset: { ksAction: 'hold-transfer-confirm' },
      }, [
        h('span', { className: 'ks-p-hold-fill', dataset: { ksTransferProgress: '1' }, style: { width: `${rev.progress || 0}%` } }),
        h('span', { className: 'ks-p-hold-label', text: '长按 0.65 秒确认转出托管（防误触）' }),
      ]);
      const startHoldEvt = e => { e.preventDefault?.(); startTransferHold(); };
      const cancelHoldEvt = () => { cancelTransferHold(); };
      holdBtn.addEventListener('pointerdown', startHoldEvt);
      holdBtn.addEventListener('touchstart', startHoldEvt);
      ['pointerup', 'pointerleave', 'pointercancel', 'touchend', 'touchcancel', 'blur'].forEach(ev => {
        holdBtn.addEventListener(ev, cancelHoldEvt);
      });
      holdBtn.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault?.();
          startTransferHold();
        }
      });
      holdBtn.addEventListener('keyup', e => {
        if (e.key === 'Enter' || e.key === ' ') cancelTransferHold();
      });

      composer.appendChild(h('div', { className: 'ks-p-card', dataset: { ksTransferReview: '1' } }, [
        h('strong', { text: '🔒 转账核对单（需连续按住 650ms）' }),
        h('div', { className: 'ks-p-muted', text: `收款方：${rev.toName} ｜ 金额：${rev.amount} ${rev.currencyName}` }),
        rev.note ? h('div', { className: 'ks-p-muted', text: `备注：${rev.note}` }) : null,
        h('div', { className: 'ks-p-muted', text: `核对快照余额：${rev.snapshotBalance} ${rev.currencyName}` }),
        rev.error ? h('div', { className: 'ks-p-warn', text: rev.error }) : null,
        holdBtn,
        h('button', {
          className: 'ks-p-btn is-ghost',
          text: '返回修改 / 取消',
          onClick: () => { cancelTransferHold(); uiState.transferReview = null; renderPhone(); },
        }),
      ]));
    } else if (uiState.showTransferDrawer) {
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
            text: '下一步：核对转账',
            onClick: () => {
              const res = openTransferReview({ chatKey, toId: selTarget, currencyId: selCur, amount: Number(amtVal), note: noteVal });
              if (!res.ok) showToast(res.error, true);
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
      h('button', { className: 'ks-p-icon-btn', text: '😊', title: '表情包', disabled: isSending, onClick: () => { uiState.showStickerPicker = !uiState.showStickerPicker; uiState.showTransferDrawer = false; renderPhone(); } }),
      h('button', { className: 'ks-p-icon-btn', text: '💰', title: '转账托管', disabled: isSending, onClick: () => { uiState.showTransferDrawer = !uiState.showTransferDrawer; uiState.showStickerPicker = false; renderPhone(); } }),
      h('div', { style: { flex: '1', minWidth: '0' } }, [inputEl]),
      h('button', {
        className: 'ks-p-btn',
        disabled: isSending,
        dataset: { ksAction: 'send-dm' },
        text: isSending ? '发送中…' : '发送',
        onClick: () => { if (!isSending && inputEl.value.trim()) sendMessage(chatKey, inputEl.value); },
      }),
    ]));

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader(thread.title, [
        h('button', { className: 'ks-p-icon-btn', text: '🧠 记忆', onClick: () => { uiState.showMemoryPanel = !uiState.showMemoryPanel; renderPhone(); } }),
        h('button', { className: 'ks-p-icon-btn', text: '🔄 同步', onClick: () => { syncThreadToStory(chatKey); } }),
      ], () => { uiState.openChatKey = ''; renderPhone(); }),
      memoryDock,
      scroll,
      composer,
    ]);
  }

  // --- App 2: Contacts UI ---
  function renderContactsApp(stat) {
    const absentCanonSet = getReplacedAbsentCanonIdSet(stat);
    const allContacts = getMergedContacts(stat).filter(c => !c.notYetIntroduced && !c.unavailable && !absentCanonSet.has(c.id));
    const activeW = getActiveWorkId(stat);
    const freeMode = isFreeModeActive(stat);
    const regChars = getRegCharactersMap();
    const worldContactsCount = allContacts.filter(c => c.workId === activeW || c.inMvu).length;
    const presentContactsCount = allContacts.filter(c => c.present).length;

    const resolveContactDisplayFaction = c => (
      sanitizeContactFactionLabel(c.faction || c.identity || '', c, regChars[c.id], freeMode) || '旅人'
    );
    const shouldShowContactForm = c => Boolean(
      c.currentForm
      && !c.spoilerMasked
      && c.currentForm !== c.name
      && !c.name.includes(c.currentForm),
    );

    if (uiState.inspectContactId) {
      const c = allContacts.find(x => x.id === uiState.inspectContactId);
      if (!c) {
        uiState.inspectContactId = '';
      } else {
        const inspectFaction = resolveContactDisplayFaction(c) || '独立旅人';
        const showFormPill = shouldShowContactForm(c);
        const variantInfo = resolveActiveContactVariant(c, c.currentForm, stat);
        const activeVariantEntry = variantInfo.activeVariant;
        const inspectAvatarUrl = c.customAvatar || resolveDualDomainAvatarUrl(c, c.currentForm, stat);
        const inspectPortraitUrl = sanitizePortraitUrl(activeVariantEntry?.v || '')
          || resolveDualDomainPortraitUrl(c, c.currentForm, stat);
        const inspectWideUrl = sanitizePortraitUrl(activeVariantEntry?.h || '')
          || resolveDualDomainWidePortraitUrl(c, c.currentForm, stat);
        const showStandingPortrait = Boolean(
          inspectPortraitUrl
          && (inspectPortraitUrl !== inspectAvatarUrl || resolvePortraitKind(c) === 'standing' || inspectWideUrl || variantInfo.catalog.length >= 2),
        );
        const inspectAvatar = createPortraitAvatarEl({
          charId: c.id,
          name: c.name,
          formName: c.currentForm,
          avatarBg: c.avatarBg,
          monogram: c.monogram,
          avatarUrl: inspectAvatarUrl,
          portraitUrl: inspectPortraitUrl,
          avatarCrop: c.avatarCrop || '',
          sizePx: 54,
          radiusPx: 14,
          fontSizePx: 20,
        });
        inspectAvatar.style.flexShrink = '0';
        let contactPortraitStage = null;
        if (showStandingPortrait) {
          let activePortraitSrc = inspectPortraitUrl;
          const lightboxBaseTitle = `${c.name}${showFormPill ? ` · ${c.currentForm}` : ''}`;
          const portraitTitle = `${lightboxBaseTitle} · 立绘`;
          const varIdx = Math.max(0, variantInfo.catalog.findIndex(v => v.id === variantInfo.activeVariantId));
          const hintLabel = variantInfo.catalog.length >= 2
            ? `⤢ 大图 · ${varIdx + 1}/${variantInfo.catalog.length}`
            : '⤢ 大图';
          const pImg = h('img', {
            className: 'ks-p-contact-portrait-img',
            alt: portraitTitle,
            loading: 'lazy',
            dataset: {
              ksContactPortraitImg: c.id,
              ksPortraitKind: resolvePortraitKind(c),
              ksVariantId: variantInfo.activeVariantId,
            },
          });
          contactPortraitStage = h('button', {
            type: 'button',
            className: 'ks-p-contact-portrait-stage',
            title: '点击查看大图',
            dataset: {
              ksContactPortrait: c.id,
              ksPortraitFit: 'feathered-contain',
              ksVariantId: variantInfo.activeVariantId,
            },
            onClick: () => {
              const liveInfo = resolveActiveContactVariant(c, c.currentForm, getLiveStatData());
              const liveActive = liveInfo.activeVariant;
              const verticalUrl = sanitizePortraitUrl(
                liveActive && liveActive.id === variantInfo.activeVariantId
                  ? (activePortraitSrc || liveActive.v || inspectPortraitUrl)
                  : (liveActive?.v || inspectPortraitUrl),
              );
              const wideUrl = sanitizePortraitUrl(liveActive?.h || inspectWideUrl);
              const preferredVariant = getPreferredLightboxVariant(wideUrl, verticalUrl);
              const primaryUrl = preferredVariant === 'wide' ? (wideUrl || verticalUrl) : (verticalUrl || wideUrl);
              if (!primaryUrl) return;
              const cb = consoleBridge();
              if (cb && typeof cb.openImageLightbox === 'function') {
                cb.openImageLightbox({
                  url: primaryUrl,
                  wideUrl,
                  verticalUrl,
                  preferredVariant,
                  title: lightboxBaseTitle,
                  charId: c.id,
                  roleId: c.id,
                  formName: liveInfo.safeForm,
                  form: liveInfo.safeForm,
                  catalog: liveInfo.catalog,
                  activeVariantId: liveInfo.activeVariantId,
                  safeMode: liveInfo.safeMode,
                  onSelectVariant: nextVar => {
                    const nextVarId = extractVariantId(nextVar);
                    if (!nextVarId) return;
                    selectContactVariant(c.id, liveInfo.safeForm, nextVarId, {
                      stat: getLiveStatData(),
                      notifyConsole: false,
                    });
                  },
                });
                return;
              }
              uiState.portraitLightbox = {
                charId: c.id,
                formName: liveInfo.safeForm,
                url: primaryUrl,
                wideUrl,
                verticalUrl,
                activeVariant: preferredVariant,
                preferredVariant,
                activeVariantId: liveInfo.activeVariantId,
                title: lightboxBaseTitle,
              };
              renderPhone();
            },
          }, [
            pImg,
            h('span', { className: 'ks-p-contact-portrait-hint', text: hintLabel }),
          ]);
          const applyStageBg = url => {
            const safeBg = toSafeCssBgUrl(url);
            try {
              if (contactPortraitStage?.style?.setProperty) {
                if (safeBg) contactPortraitStage.style.setProperty('--ks-contact-portrait-bg', safeBg);
                else contactPortraitStage.style.removeProperty('--ks-contact-portrait-bg');
              } else if (contactPortraitStage?.style) {
                contactPortraitStage.style['--ks-contact-portrait-bg'] = safeBg;
              }
            } catch {}
          };
          applyStageBg(inspectPortraitUrl);
          if (typeof attachDualDomainImage === 'function') {
            const handle = attachDualDomainImage(pImg, inspectPortraitUrl, {
              hostRef: HOST,
              alt: portraitTitle,
              onLoaded: loadedUrl => {
                if (loadedUrl) {
                  activePortraitSrc = loadedUrl;
                  applyStageBg(loadedUrl);
                }
              },
              onFallback: nextUrl => {
                if (nextUrl) {
                  activePortraitSrc = nextUrl;
                  applyStageBg(nextUrl);
                }
              },
              onAllFailed: () => {
                applyStageBg('');
                if (contactPortraitStage) contactPortraitStage.style.display = 'none';
              },
            });
            if (handle && typeof handle.cleanup === 'function') renderMediaCleanups.push(handle.cleanup);
          } else {
            pImg.src = inspectPortraitUrl;
          }
        }
        const scroll = h('div', { className: 'ks-p-scroll' }, [
          h('div', { className: 'ks-p-card' }, [
            h('div', { className: 'ks-p-row', style: { flexWrap: 'nowrap', alignItems: 'flex-start', width: '100%' } }, [
              inspectAvatar,
              h('div', { style: { flex: '1 1 auto', minWidth: '0', overflowWrap: 'anywhere' } }, [
                h('strong', { text: `${c.name}${c.codename ? ` · ${c.codename}` : ''}`, style: { fontSize: '16px', overflowWrap: 'anywhere' } }),
                h('div', { className: 'ks-p-muted', style: { overflowWrap: 'anywhere', lineHeight: '1.35' }, text: `${inspectFaction}${c.tier ? `｜${c.tier}` : ''}` }),
              ]),
            ]),
            contactPortraitStage,
            h('div', { className: 'ks-p-row' }, [
              h('span', { className: 'ks-p-pill is-accent', text: `好感 ${c.affection}（${c.affectionStage}）` }),
              h('span', { className: 'ks-p-pill', text: `信任 ${c.trust}（${c.trustStage}）` }),
              showFormPill ? h('span', { className: 'ks-p-pill is-gold', text: `形态：${c.currentForm}` }) : null,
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
                    clearCharVariantLocks(c.id);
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
                uiState.shouldScrollThreadToBottom = true;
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
      if (uiState.contactFilter === 'world' && c.workId !== activeW && !c.inMvu) return false;
      if (uiState.contactSearch) {
        const q = uiState.contactSearch.toLowerCase();
        const searchFaction = resolveContactDisplayFaction(c);
        return `${c.name} ${c.codename} ${searchFaction}`.toLowerCase().includes(q);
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
      h('div', { className: 'ks-p-tabs', dataset: { ksContactTabs: '1' } }, [
        { k: 'world', label: `当前世界 (${worldContactsCount})` },
        { k: 'present', label: `当前在场 (${presentContactsCount})` },
        { k: 'all', label: `全部 (${allContacts.length})` },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.contactFilter === t.k ? ' is-active' : ''}`,
        dataset: { ksContactTab: t.k },
        text: t.label,
        onClick: () => { uiState.contactFilter = t.k; renderPhone(); },
      }))),
      ...filtered.map(c => {
        const displayFaction = resolveContactDisplayFaction(c);
        const showFormInSubtitle = shouldShowContactForm(c);
        const avatar = createPortraitAvatarEl({
          charId: c.id,
          name: c.name,
          formName: c.currentForm,
          avatarBg: c.avatarBg,
          monogram: c.monogram,
          avatarUrl: c.customAvatar || resolveDualDomainAvatarUrl(c, c.currentForm, stat),
          portraitUrl: c.portraitUrl || '',
          avatarCrop: c.avatarCrop || '',
          presenceClass: c.present ? ' is-online' : (!c.unavailable ? ' is-standby' : ''),
        });
        avatar.style.flexShrink = '0';
        return h('div', { className: 'ks-p-card', dataset: { ksContactCard: c.id } }, [
          h('div', {
            className: 'ks-p-row',
            dataset: { ksContactHeader: '1' },
            style: { flexWrap: 'nowrap', alignItems: 'flex-start', width: '100%' },
          }, [
            avatar,
            h('div', { style: { flex: '1 1 auto', minWidth: '0', overflowWrap: 'anywhere' } }, [
              h('div', {
                text: `${c.name}${c.codename ? ` · ${c.codename}` : ''}`,
                style: { fontWeight: '600', fontSize: '14px', overflowWrap: 'anywhere' },
              }),
              h('div', {
                className: 'ks-p-muted',
                style: { overflowWrap: 'anywhere', lineHeight: '1.35' },
                text: `${displayFaction}｜${c.affectionStage}(${c.affection})｜${c.trustStage}${showFormInSubtitle ? `｜${c.currentForm}` : ''}`,
              }),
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
                uiState.shouldScrollThreadToBottom = true;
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

      const posts = getForumPosts(wId, uiState.forumCrossWorld, stat).filter(p => {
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
      const moments = getMoments(wId, uiState.forumCrossWorld, stat);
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
      renderAppHeader('社区论坛'),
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
          h('span', { className: 'ks-p-pill is-accent is-wide', text: `奖励：${formatGroupedNumbersInText(b.reward?.label || '')}` }),
          b.status === 'available'
            ? h('button', { className: 'ks-p-btn', text: '接取委托', onClick: () => acceptBounty(b.id) })
            : (b.status === 'active' || b.status === 'completed'
              ? h('button', { className: 'ks-p-btn is-amber', disabled: isActionBusy(`bounty-claim:${b.id}`), text: b.status === 'completed' ? '领取奖励' : '标记完成并领奖', onClick: () => claimBountyReward(b.id) })
              : h('span', { className: 'ks-p-muted', text: '✅ 已领奖' })),
        ]),
      ])) : [h('div', { className: 'ks-p-card ks-p-muted', text: '当前分类暂无委托条目。' })]),
    ]);

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader('委托板'),
      scroll,
    ]);
  }

  // --- App 5: Cross-World Gacha / 跨界结缘 UI (Reverse Pool + Sleep Toggle + Wish-Track + 4 Arrival Modes) ---
  function renderGachaApp(stat) {
    const crossEnabled = isCrossWorldPoolEnabled(stat);
    const pools = getRegistryGachaPools(getActiveWorkId(stat));
    const pool = getActiveGachaPool(uiState.gachaPoolId || pools[0]?.id);
    uiState.gachaPoolId = pool.id;
    const cur = resolveCurrency(pool.currency, stat);
    const bal = getWalletBalance(TX_PLAYER, cur.id, stat);
    const savedRates = getGachaRates(pool.id);
    const odds = computeNextPullOdds(pool.id);
    const settling = Boolean(uiState.gachaSettling);
    if (!uiState.rateDraft || uiState.rateDraft.poolId !== pool.id) {
      uiState.rateDraft = {
        poolId: pool.id,
        SSR: savedRates.SSR,
        SR: savedRates.SR,
        R: savedRates.R,
        wishDirectRate: savedRates.wishDirectRate,
        dirty: false,
      };
    }
    const previewRates = normalizeGachaRates(uiState.rateDraft, pool.defaultWeights);

    const scroll = h('div', { className: 'ks-p-scroll' });

    if (!crossEnabled) {
      scroll.appendChild(h('div', { className: 'ks-p-warn', dataset: { ksCrossWorldSleepBanner: '1' } }, [
        h('div', { style: { fontWeight: '700', marginBottom: '4px' }, text: '🌙 纯原著模式：跨界结缘池已休眠' }),
        h('div', { style: { marginBottom: '8px' }, text: '当前存档已关闭「跨作品启用」，跨界结缘暂停抽卡以保持纯粹单世界体验。' }),
        h('button', {
          className: 'ks-p-btn is-amber',
          dataset: { ksAction: 'enable-cross-world' },
          text: '✨ 重新开启跨界结缘池',
          onClick: async () => { await setCrossWorldPoolEnabled(true); },
        }),
      ]));
    }

    // Multi-Pool Switcher + Shared Pity Toggle
    scroll.appendChild(h('div', { className: 'ks-p-row-between' }, [
      h('div', { className: 'ks-p-tabs' }, pools.map(p => h('button', {
        className: `ks-p-tab${pool.id === p.id ? ' is-active' : ''}`,
        dataset: { ksGachaPool: p.id },
        text: p.name,
        onClick: () => {
          uiState.gachaPoolId = p.id;
          uiState.rateDraft = null;
          renderPhone();
        },
      }))),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '11px' } }, [
        h('input', {
          type: 'checkbox',
          checked: phoneState.gacha.sharedPityEnabled !== false,
          onChange: e => { setSharedPityEnabled(Boolean(e.target.checked)); },
        }),
        h('span', { text: '共享保底' }),
      ]),
    ]));

    scroll.appendChild(h('div', { className: 'ks-p-row-between' }, [
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'pull', label: '✦ 结缘台' },
        { k: 'rates', label: '🎚️ 概率调节' },
        { k: 'history', label: `📜 记录 (${phoneState.gacha.history.length})` },
      ].map(t => h('button', {
        className: `ks-p-tab${uiState.gachaTab === t.k ? ' is-active' : ''}`,
        dataset: { ksGachaTab: t.k },
        text: t.label,
        onClick: () => { uiState.gachaTab = t.k; renderPhone(); },
      }))),
      h('div', { className: 'ks-p-row', style: { gap: '5px' } }, [
        h('span', { className: 'ks-p-pill is-gold', text: `${cur.name}: ${bal.toLocaleString('en-US')}` }),
        h('button', {
          className: 'ks-p-mini-btn',
          dataset: { ksAction: 'goto-wallet-exchange' },
          title: '前往钱包兑换跨界信标',
          text: '+ 兑换信标',
          onClick: () => {
            uiState.walletTab = 'overview';
            uiState.exchangeFromId = 'primary';
            uiState.exchangeToId = 'cross_beacon';
            uiState.exchangeAmount = '';
            switchApp('wallet');
          },
        }),
      ]),
    ]));

    if (uiState.gachaTab === 'rates') {
      const makeSliderRow = (tier, label, color) => {
        const val = Number(uiState.rateDraft[tier]) || 0;
        return h('div', { className: 'ks-p-card' }, [
          h('div', { className: 'ks-p-row-between' }, [
            h('strong', { text: label, style: { color } }),
            h('span', { className: 'ks-p-pill is-wide', text: `权重 ${val} → 概率 ${previewRates.pct[tier]}%` }),
          ]),
          h('div', { className: 'ks-p-row' }, [
            h('input', {
              type: 'range', min: '0', max: '200', step: '1', value: String(Math.min(200, val)),
              disabled: settling, style: { flex: '1' }, dataset: { ksRateSlider: tier },
              onInput: e => { uiState.rateDraft[tier] = Number(e.target.value); uiState.rateDraft.dirty = true; renderPhone(); },
            }),
            h('input', {
              className: 'ks-p-input', type: 'number', min: '0', max: '1000', value: String(val),
              disabled: settling, style: { width: '76px' }, dataset: { ksRateInput: tier },
              onInput: e => { uiState.rateDraft[tier] = Number(e.target.value) || 0; uiState.rateDraft.dirty = true; renderPhone(); },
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
        h('div', { className: 'ks-p-muted', text: `实时归一化：SSR ${previewRates.pct.SSR}% ｜ SR ${previewRates.pct.SR}% ｜ R ${previewRates.pct.R}% ｜ 定轨直达 ${previewRates.wishDirectRate}%` }),
        uiState.rateDraft.dirty
          ? h('div', { className: 'ks-p-warn', text: '当前表单有未保存更改（点击「恢复默认」仅回填表单，需点击「保存概率」后才生效）。' })
          : null,
        bar,
      ]));
      scroll.appendChild(makeSliderRow('SSR', 'SSR（传说 / 角色）', '#fbbf24'));
      scroll.appendChild(makeSliderRow('SR', 'SR（稀有 / 精良）', '#c084fc'));
      scroll.appendChild(makeSliderRow('R', 'R（常规 / 补给）', '#38bdf8'));
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: '🎯 心愿定轨直达率（0–100%）', style: { color: '#34d399' } }),
          h('span', { className: 'ks-p-pill', text: `${previewRates.wishDirectRate}%` }),
        ]),
        h('input', {
          className: 'ks-p-input', type: 'number', min: '0', max: '100', step: '0.01',
          disabled: settling, value: String(uiState.rateDraft.wishDirectRate ?? 55),
          dataset: { ksRateInput: 'wishDirectRate' },
          onInput: e => {
            uiState.rateDraft.wishDirectRate = clamp(Math.round((Number(e.target.value) || 0) * 100) / 100, 0, 100);
            uiState.rateDraft.dirty = true;
            renderPhone();
          },
        }),
      ]));
      scroll.appendChild(h('div', { className: 'ks-p-row' }, [
        h('button', {
          className: 'ks-p-btn',
          disabled: settling,
          dataset: { ksAction: 'save-gacha-rates' },
          text: '💾 保存概率',
          onClick: () => {
            saveGachaRates({
              SSR: uiState.rateDraft.SSR,
              SR: uiState.rateDraft.SR,
              R: uiState.rateDraft.R,
              wishDirectRate: uiState.rateDraft.wishDirectRate,
            }, pool.id);
          },
        }),
        h('button', {
          className: 'ks-p-btn is-ghost',
          disabled: settling,
          dataset: { ksAction: 'reset-gacha-rates' },
          text: '↺ 恢复默认',
          onClick: () => { resetGachaRateForm(pool.id); },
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
              h('div', { className: 'ks-p-row' }, [
                item.kind === 'character'
                  ? createPortraitAvatarEl({
                    charId: item.charId || item.id,
                    name: item.displayName || item.name,
                    avatarUrl: item.avatarUrl || resolveDualDomainAvatarUrl({ id: item.charId || item.id }, item.defaultForm || '', stat),
                    portraitUrl: item.portraitUrl || '',
                    sizePx: 34,
                    radiusPx: 10,
                    fontSizePx: 14,
                  })
                  : null,
                h('strong', { text: `[${item.rarity}] ${item.name}` }),
              ]),
              h('span', { className: 'ks-p-muted', text: formatShortClock(item.time) }),
            ]),
            item.kind === 'character'
              ? h('div', { className: 'ks-p-row' }, [
                h('button', { className: 'ks-p-btn is-ghost', disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), text: '初联私信', onClick: () => { deployCrossWorldCharacter(item, 'dm_intro'); } }),
                h('button', { className: 'ks-p-btn is-ghost', disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), text: '埋伏笔', onClick: () => { deployCrossWorldCharacter(item, 'story_foreshadow'); } }),
                h('button', { className: 'ks-p-btn is-ghost', disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), text: '待命', onClick: () => { deployCrossWorldCharacter(item, 'base_standby'); } }),
                h('button', { className: 'ks-p-btn is-amber', disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), text: item.deployed ? '突破入队' : '随行入队', onClick: () => { deployCrossWorldCharacter(item, 'join_now'); } }),
              ])
              : null,
          ]));
        });
      }
    } else {
      // Pull stage with Wish-Track + Live Next-Pull Odds
      const wishCandidates = getPoolWishCandidates(pool);
      const wishSelect = h('select', {
        className: 'ks-p-select',
        dataset: { ksWishSelect: pool.id },
        value: odds.wishTargetId,
        onChange: e => { setWishTarget(pool.id, e.target.value); },
      }, [
        h('option', { value: '', text: '未定轨（常规随机）' }),
        ...wishCandidates.map(it => {
          const val = safeText(it.charId || it.id);
          const opt = h('option', { value: val, text: `🎯 ${it.displayName || it.name} [${it.rarity}]` });
          if (val === odds.wishTargetId) opt.selected = true;
          return opt;
        }),
      ]);

      const activeW = getActiveWorkId(stat);
      const worldsMap = getRegWorldsMap();
      const coveredOriginNames = [...new Set(
        (Array.isArray(pool.items) ? pool.items : [])
          .filter(it => it && typeof it === 'object')
          .map(it => {
            const oid = safeText(it.originWorldId || it.worldId || it.workId || '').trim();
            if (!oid || oid === activeW) return '';
            return safeText(it.originWorldName || worldsMap[oid]?.name || '').trim();
          })
          .filter(Boolean),
      )];

      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: pool.name, style: { fontSize: '15px' } }),
          h('span', { className: 'ks-p-pill is-accent', text: `${odds.sharedPityEnabled ? '共享' : '独立'}保底 ${odds.currentPity}/${odds.hardPity}` }),
        ]),
        coveredOriginNames.length
          ? h('div', {
            className: 'ks-p-pill is-wide',
            dataset: { ksCrossWorldCoverage: '1' },
            text: `当前收录异界：${coveredOriginNames.join(' · ').replace(/([！？]) · /g, '$1·')}（已自动排除本世界）`,
          })
          : null,
        h('div', {
          className: 'ks-p-muted',
          dataset: { ksGachaPityRule: '1' },
          style: { fontSize: '11.5px', lineHeight: '1.35' },
          text: odds.hardPity > 10
            ? `保底规则：每 10 抽必出 SR 及以上；第 ${odds.softPityStart} 抽起 SSR 概率递增，满 ${odds.hardPity} 抽必出 SSR；勾选「共享保底」时双池共用计数；抽中角色可一键加入通讯录或随行入队，奇物自动入包。`
            : `保底规则：第 ${odds.softPityStart} 抽起 SSR 概率递增，满 ${odds.hardPity} 抽必出 SSR（十连必出金）；勾选「共享保底」时双池共用计数；抽中角色可一键加入通讯录或随行入队，奇物自动入包。`,
        }),
        h('div', {
          className: 'ks-p-muted',
          dataset: { ksNextOdds: '1' },
          text: `下一抽实际概率：SSR ${odds.effectiveSsrPct}%${odds.isHardPityNext ? '（硬保底！）' : (odds.inSoftPity ? '（软保底递增）' : '')} ｜ SR ${odds.effectiveSrPct}% ｜ R ${odds.effectiveRPct}%`,
        }),
        odds.wishTargetId
          ? h('div', { className: 'ks-p-pill is-accent is-wide', dataset: { ksWishOddsPill: '1' }, text: `🎯 定轨「${odds.wishTargetName}」下一抽直达率：${odds.wishTargetHitPct}%（出金时 ${odds.wishDirectRate}% 直达）` })
          : null,
        h('div', { className: 'ks-p-row' }, [
          h('span', { className: 'ks-p-muted', text: '心愿定轨：' }),
          h('div', { style: { flex: '1' } }, [wishSelect]),
        ]),
        h('div', { className: 'ks-p-row' }, [
          h('button', {
            className: 'ks-p-btn',
            disabled: settling || !crossEnabled,
            dataset: { ksAction: 'gacha-pull-1' },
            text: `1连结缘（${pool.cost} ${cur.name}）`,
            onClick: async () => {
              const res = await performGachaPull(1, { poolId: pool.id });
              if (!res.ok) showToast(res.error, true);
            },
          }),
          h('button', {
            className: 'ks-p-btn is-amber',
            disabled: settling || !crossEnabled,
            dataset: { ksAction: 'gacha-pull-10' },
            text: `10连结缘（${pool.tenCost} ${cur.name}）`,
            onClick: async () => {
              const res = await performGachaPull(10, { poolId: pool.id });
              if (!res.ok) showToast(res.error, true);
            },
          }),
        ]),
      ]));

      if (uiState.lastGachaPulls.length) {
        scroll.appendChild(h('strong', { text: '本次结缘结果', style: { fontSize: '13px' } }));
        uiState.lastGachaPulls.forEach(item => {
          const border = item.rarity === 'SSR' ? '#f59e0b' : (item.rarity === 'SR' ? '#a855f7' : 'rgba(148,163,184,0.25)');
          if (item.kind === 'character') {
            scroll.appendChild(h('div', { className: 'ks-p-card', style: { borderColor: border, gap: '8px' } }, [
              h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '12px' } }, [
                createGachaPortraitShowcaseEl({
                  charId: item.charId || item.id,
                  name: item.displayName || item.name,
                  formName: item.defaultForm || '',
                  portraitUrl: item.portraitUrl || resolveDualDomainPortraitUrl({ id: item.charId || item.id }, item.defaultForm || '', stat),
                  avatarUrl: item.avatarUrl || '',
                  portraitKind: item.portraitKind || '',
                  rarity: item.rarity,
                }),
                h('div', { style: { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '6px' } }, [
                  h('div', { className: 'ks-p-row-between' }, [
                    h('strong', { text: `${item.rarity === 'SSR' ? '🌟' : '💜'} [${item.rarity}] ${item.name}`, style: { fontSize: '14px' } }),
                    h('span', { className: 'ks-p-pill is-accent', text: item.originWorldName || '跨界角色' }),
                  ]),
                  item.desc ? h('div', { className: 'ks-p-muted', text: item.desc }) : null,
                ]),
              ]),
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' }, dataset: { ksArrivalModes: item.charId || item.id } }, [
                h('div', { className: 'ks-p-row' }, [
                  h('button', { className: 'ks-p-btn is-ghost', style: { flex: '1' }, disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), dataset: { ksArrivalMode: 'dm_intro' }, text: '发初联私信', onClick: () => { deployCrossWorldCharacter(item, 'dm_intro'); } }),
                  h('button', { className: 'ks-p-btn is-ghost', style: { flex: '1' }, disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), dataset: { ksArrivalMode: 'story_foreshadow' }, text: '埋旅途伏笔', onClick: () => { deployCrossWorldCharacter(item, 'story_foreshadow'); } }),
                  h('button', { className: 'ks-p-btn is-ghost', style: { flex: '1' }, disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`), dataset: { ksArrivalMode: 'base_standby' }, text: '据点待命', onClick: () => { deployCrossWorldCharacter(item, 'base_standby'); } }),
                ]),
                h('button', {
                  className: 'ks-p-btn is-amber ks-p-cta-full',
                  disabled: isActionBusy(`gacha-deploy:${item.charId || item.id}`),
                  dataset: { ksArrivalMode: 'join_now' },
                  text: item.deployed ? '突破入队' : '一键随行入队',
                  onClick: () => { deployCrossWorldCharacter(item, 'join_now'); },
                }),
              ]),
            ]));
          } else {
            scroll.appendChild(h('div', { className: 'ks-p-card', style: { borderColor: border } }, [
              h('div', { className: 'ks-p-row-between' }, [
                h('strong', { text: `${item.rarity === 'SSR' ? '🌟' : item.rarity === 'SR' ? '💜' : '🔹'} [${item.rarity}] ${item.name}` }),
                h('span', { className: 'ks-p-pill', text: item.isDuplicateConversion ? '重复折算' : '跨界奇物' }),
              ]),
              item.desc ? h('div', { className: 'ks-p-muted', text: item.desc }) : null,
            ]));
          }
        });
      }
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader(getGachaAppTitle()),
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

    // Local file upload stored offline in current browser
    const fileInput = h('input', {
      type: 'file',
      accept: 'image/*',
      dataset: { ksWallpaperFileInput: '1' },
      style: { display: 'none' },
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
          showToast('已保存本地自定义壁纸（离线保存在当前浏览器）');
          renderPhone();
        };
        reader.readAsDataURL(file);
      },
    });

    const isCustomWallpaper = wallpaperPrefs.mode === 'custom' && Boolean(wallpaperPrefs.customPreviewUrl);
    scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksCustomWallpaperCard: '1' } }, [
      h('strong', { text: '本地自定义壁纸（离线保存在当前浏览器，无外链）' }),
      h('div', {
        className: 'ks-p-muted',
        dataset: { ksWallpaperStatus: '1' },
        text: isCustomWallpaper
          ? '当前：已启用本地自定义壁纸（支持 PNG/JPG/WEBP/GIF，最大 4MB）'
          : '当前：使用预设壁纸（支持上传 PNG/JPG/WEBP/GIF，最大 4MB）',
      }),
      fileInput,
      h('div', { className: 'ks-p-row', style: { gap: '8px' } }, [
        h('button', {
          className: 'ks-p-btn',
          dataset: { ksAction: 'pick-local-wallpaper' },
          text: isCustomWallpaper ? '＋ 更换本地壁纸' : '＋ 选择本地壁纸',
          onClick: () => {
            try { fileInput.value = ''; } catch {}
            fileInput.click?.();
          },
        }),
        wallpaperPrefs.mode === 'custom'
          ? h('button', {
            className: 'ks-p-btn is-danger',
            dataset: { ksAction: 'clear-local-wallpaper' },
            text: '清除壁纸',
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
      ]),
    ]));

    // Desktop Layout Customization
    const page2Enabled = wallpaperPrefs.desktopLayout.page2Enabled === true;
    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('div', { className: 'ks-p-row-between' }, [
        h('strong', { text: '桌面布局设置' }),
        h('button', {
          className: 'ks-p-btn is-ghost',
          dataset: { ksAction: 'reset-desktop-layout' },
          text: '↺ 重置默认布局',
          onClick: () => { resetDesktopLayout(); showToast('已恢复默认桌面布局'); },
        }),
      ]),
      h('label', { className: 'ks-p-row', style: { cursor: 'pointer', fontSize: '13px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, [
        h('input', {
          type: 'checkbox',
          checked: page2Enabled,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => {
            wallpaperPrefs.desktopLayout.page2Enabled = Boolean(e.target.checked);
            if (!wallpaperPrefs.desktopLayout.page2Enabled) uiState.desktopPage = 0;
            saveWallpaperPrefs();
            renderPhone();
          },
        }),
        h('span', { style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' }, text: '启用双页分页（关闭则全部应用合一页）' }),
      ]),
      ...getOrderedApps().map(app => {
        const disp = getAppDisplayMeta(app);
        const curPage = wallpaperPrefs.desktopLayout.appPages[app.id] ?? app.defaultPage;
        const rowLabel = app.iconType === 'wallet-svg'
          ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', color: app.color } }, [
            createWalletSvgIcon(14),
            h('span', { style: { color: '#f8fafc' }, text: disp.name }),
          ])
          : h('span', { text: `${app.icon} ${disp.name}` });
        return h('div', { className: 'ks-p-row-between', style: { fontSize: '12px' } }, [
          rowLabel,
          h('div', { className: 'ks-p-row' }, [
            h('button', { className: 'ks-p-mini-btn', text: '↑', title: '上移', onClick: () => moveDesktopApp(app.id, 'prev') }),
            h('button', { className: 'ks-p-mini-btn', text: '↓', title: '下移', onClick: () => moveDesktopApp(app.id, 'next') }),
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
      renderAppHeader('壁纸与桌面'),
      scroll,
    ]);
  }

  // --- App 8: Wallet, Exchange, Exclusive Assets, Ledger & Quick Gift UI ---
  function renderWalletApp(stat) {
    const world = getActiveWorld(stat);
    const activeW = getActiveWorkId(stat);
    const summary = getWalletSummary(stat);
    const scroll = h('div', { className: 'ks-p-scroll ks-p-wallet-scroll' });

    scroll.appendChild(h('div', { className: 'ks-p-tabs' }, [
      { k: 'overview', label: '钱袋与兑换' },
      { k: 'assets', label: summary.dueAssetsCount > 0 ? `专属资产 (${summary.dueAssetsCount}待领)` : '专属资产' },
      { k: 'ledger', label: '收支账单' },
      { k: 'guide', label: '物价与送礼' },
    ].map(t => h('button', {
      className: `ks-p-tab${uiState.walletTab === t.k ? ' is-active' : ''}`,
      dataset: { ksWalletTab: t.k },
      text: t.label,
      onClick: () => { uiState.walletTab = t.k; renderPhone(); },
    }))));

    if (uiState.walletTab === 'assets') {
      const assetCfg = world?.assetPageConfig || {
        title: '名下资产与经营产业',
        subtitle: '名下不动产、商铺与载具台账',
        categories: ['房产与据点', '商铺与产业', '载具与股权'],
      };
      const assetsObj = stat?.持有?.资产 && typeof stat.持有.资产 === 'object' ? stat.持有.资产 : {};
      const entries = Object.entries(assetsObj).filter(([, a]) => a && typeof a === 'object');
      const curTime = getGameTimeLabel(stat);
      const primaryRate = econGetRate('primary', stat);

      scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksWalletAssetsHead: '1' } }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: safeText(assetCfg.title || '专属资产'), style: { fontSize: '14px' } }),
          h('button', {
            className: `ks-p-btn${summary.dueAssetsCount > 0 ? ' is-amber' : ' is-ghost'}`,
            disabled: isActionBusy('asset-settle'),
            dataset: { ksAction: 'settle-assets' },
            text: summary.dueAssetsCount > 0 ? `结算到期收益 (${summary.dueAssetsCount})` : '结算已到期收益',
            onClick: async () => { await settleDueAssetIncomes(); },
          }),
        ]),
        assetCfg.subtitle ? h('div', { className: 'ks-p-muted', text: safeText(assetCfg.subtitle) }) : null,
        h('div', { className: 'ks-p-muted', text: `名下资产共 ${entries.length} 项 ｜ 资产折合估值：${econFormatCreditGrouped(summary.portfolio.assetsCredits)} ◈` }),
      ]));

      if (!entries.length) {
        scroll.appendChild(h('div', { className: 'ks-p-card ks-p-muted', text: '当前名下暂无登记资产。可在开局或剧情中置办房产、商铺与载具。' }));
      } else {
        const categories = Array.isArray(assetCfg.categories) && assetCfg.categories.length ? [...assetCfg.categories] : [];
        const grouped = new Map();
        categories.forEach(cat => grouped.set(cat, []));
        entries.forEach(([key, asset]) => {
          const catRaw = safeText(asset.资产分类 || asset.分类 || asset.类型 || '').trim();
          const matchedCat = categories.find(c => c === catRaw || (catRaw && c.includes(catRaw))) || (catRaw || '其他资产');
          if (!grouped.has(matchedCat)) grouped.set(matchedCat, []);
          grouped.get(matchedCat).push([key, asset]);
        });

        grouped.forEach((groupList, catTitle) => {
          if (!groupList.length) return;
          scroll.appendChild(h('strong', { text: `${catTitle}（${groupList.length}）`, style: { fontSize: '12.5px', color: '#94a3b8', marginTop: '2px' } }));
          groupList.forEach(([key, asset]) => {
            const name = safeText(asset.显示名 || asset.名称 || key);
            const loc = safeText(asset.位置 || asset.地点 || '').trim();
            const valLocal = Math.max(0, Math.round(Number(asset.估值) || 0));
            const valCurId = safeText(asset.估值币种 || 'primary').trim() || 'primary';
            const valCur = resolveCurrency(valCurId, stat);
            const valRate = econGetRate(valCurId, stat) || primaryRate;
            const valCredit = econNormalizeCredit(valLocal * valRate);
            const periodInc = Math.max(0, Number(asset.周期收益) || 0);
            const status = safeText(asset.状态 || (periodInc > 0 ? '正常营业' : '自住')).trim();
            const isPaused = status === '停业修缮' || status === '停业';
            const isOperatingAsset = periodInc > 0 || status === '正常营业' || status === '停业修缮' || status === '停业';
            const periodDays = clamp(Math.round(Number(asset.收益周期天数) || 7), 1, 365);
            const incCur = resolveCurrency(safeText(asset.收益币种 || 'primary').trim() || 'primary', stat);
            const cumInc = Math.max(0, Math.round(Number(asset.累计收益) || 0));
            const due = econComputeDueAssetIncome(asset, curTime);

            scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksAssetCard: key } }, [
              h('div', { className: 'ks-p-row-between' }, [
                h('strong', { text: name, style: { fontSize: '13.5px' } }),
                h('span', { className: `ks-p-pill${isPaused ? '' : ' is-accent'}`, text: status }),
              ]),
              loc ? h('div', { className: 'ks-p-muted', text: `📍 ${loc}` }) : null,
              h('div', { className: 'ks-p-row' }, [
                h('span', { className: 'ks-p-pill is-gold is-wide', text: `估值 ${valLocal.toLocaleString('en-US')} ${valCur.name || summary.primary.name}（≈ ${econFormatCreditGrouped(valCredit)} ◈）` }),
                periodInc > 0
                  ? h('span', { className: 'ks-p-pill is-accent is-wide', text: `每 ${periodDays} 天 +${econFormatAmount(periodInc, incCur, { useGrouping: true })} ${incCur.name}` })
                  : h('span', { className: 'ks-p-pill', text: '自用/无周期收益' }),
              ]),
              periodInc > 0
                ? h('div', { className: 'ks-p-muted', text: `累计收益：${cumInc.toLocaleString('en-US')} ${incCur.name}${due.duePeriods > 0 ? ` ｜ 待结算 ${due.duePeriods} 期（+${econFormatAmount(due.totalIncome, incCur, { useGrouping: true })} ${incCur.name}）` : ''}` })
                : null,
              asset.描述 ? h('div', { className: 'ks-p-muted', text: safeText(asset.描述) }) : null,
              isOperatingAsset
                ? h('div', { className: 'ks-p-row' }, [
                  h('button', {
                    className: `ks-p-btn ${isPaused ? '' : 'is-ghost'}`,
                    disabled: isActionBusy(`asset-toggle:${key}`),
                    dataset: { ksAction: 'toggle-asset-status', ksAssetKey: key },
                    text: isPaused ? '恢复营业' : '暂停营业',
                    onClick: async () => { await toggleAssetStatus(key); },
                  }),
                ])
                : null,
            ]));
          });
        });
      }
    } else if (uiState.walletTab === 'ledger') {
      const filters = [
        { k: 'all', label: '全部' },
        { k: 'income', label: '收入' },
        { k: 'expense', label: '支出' },
        { k: 'exchange', label: '换汇' },
        { k: 'asset_income', label: '资产收益' },
        { k: 'gift', label: '赠礼' },
      ];
      scroll.appendChild(h('div', { className: 'ks-p-tabs' }, filters.map(f => h('button', {
        className: `ks-p-tab${uiState.ledgerFilter === f.k ? ' is-active' : ''}`,
        dataset: { ksLedgerFilter: f.k },
        text: f.label,
        onClick: () => { uiState.ledgerFilter = f.k; renderPhone(); },
      }))));

      const entries = getFilteredLedgerEntries(uiState.ledgerFilter, stat);
      const catBadgeMap = {
        income: { label: '收入', cls: 'is-accent' },
        expense: { label: '支出', cls: '' },
        exchange: { label: '换汇', cls: 'is-gold' },
        asset_income: { label: '资产', cls: 'is-accent' },
        gift: { label: '赠礼', cls: 'is-gold' },
        other: { label: '记录', cls: '' },
      };
      if (!entries.length) {
        scroll.appendChild(h('div', { className: 'ks-p-card ks-p-muted', text: '当前筛选下暂无收支账单记录（最多保留最近 60 条）。' }));
      } else {
        scroll.appendChild(h('div', { className: 'ks-p-muted', text: `共 ${entries.length} 条流水（按最新倒序，上限 60 条）` }));
        entries.forEach(item => {
          const badge = catBadgeMap[item.category] || catBadgeMap.other;
          scroll.appendChild(h('div', { className: 'ks-p-ledger-row', dataset: { ksLedgerCategory: item.category } }, [
            h('span', { className: `ks-p-pill ${badge.cls}`, text: badge.label, style: { flexShrink: '0' } }),
            h('span', { text: item.raw, style: { flex: '1', minWidth: '0' } }),
          ]));
        });
      }
    } else if (uiState.walletTab === 'guide') {
      const priceGuide = Array.isArray(world?.priceGuide) ? world.priceGuide : [];
      scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksPriceGuide: '1' } }, [
        h('strong', { text: `📊 ${safeText(world?.name || '本世界')} 6 档物价速查表` }),
        ...(priceGuide.length
          ? priceGuide.map(row => h('div', { className: 'ks-p-price-row' }, [
            h('div', { style: { flex: '1', minWidth: '0' } }, [
              h('div', { style: { fontWeight: '600', color: '#f8fafc' }, text: `${safeText(row.tier)} · ${safeText(row.item)}` }),
              row.note ? h('div', { className: 'ks-p-muted', text: safeText(row.note), style: { fontSize: '11px' } }) : null,
            ]),
            h('div', { style: { textAlign: 'right', flexShrink: '0' } }, [
              h('div', { style: { color: '#fcd34d', fontWeight: '600' }, text: safeText(row.localPrice) }),
              row.creditEstimate ? h('div', { className: 'ks-p-muted', text: safeText(row.creditEstimate), style: { fontSize: '11px' } }) : null,
            ]),
          ]))
          : [h('div', { className: 'ks-p-muted', text: '当前世界暂无内置物价参考。' })]),
      ]));

      const allWorlds = Object.values(getRegWorldsMap());
      const bench = econGetBenchmark();
      scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksWorldRatesCard: '1' } }, [
        h('strong', { text: `四世界主货币汇率对照（1 ${bench.symbol || '◈'} ≈ 1 元标尺）` }),
        h('div', { className: 'ks-p-muted', text: safeText(bench.benchmarkNote || '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）') }),
        ...allWorlds.map(w => {
          const pName = safeText(w?.currency?.primaryName || w?.currency?.primary || '货币');
          const pSym = safeText(w?.currency?.primarySymbol || '');
          const rate = Math.max(0.0001, Number(w?.currency?.primaryCreditRate) || 1);
          return h('div', { className: 'ks-p-price-row' }, [
            h('span', { text: `${safeText(w.name)} · ${pName}${pSym ? ` (${pSym})` : ''}` }),
            h('span', { className: 'ks-p-pill is-accent', text: `1 ${pName} = ${econFormatCreditGrouped(rate)} ◈` }),
          ]);
        }),
        h('div', { className: 'ks-p-price-row' }, [
          h('span', { text: '跨界通用 · 跨界信标（抽卡券）' }),
          h('span', { className: 'ks-p-pill is-gold', text: `1 跨界信标 = ${econFormatCreditGrouped(bench.crossBeaconCredits || 1000)} ◈` }),
        ]),
      ]));

      // Quick Backpack Gift (strictly active world + recruited MVU chars, zero spoiler factions)
      const giftItems = listPlayerGiftableItems(stat);
      const contacts = getGiftTargetContacts(stat);
      if (giftItems.length && !giftItems.some(it => it.ref === uiState.giftItemRef)) {
        uiState.giftItemRef = giftItems[0].ref;
        uiState.giftItemKey = giftItems[0].itemKey;
      } else if (!giftItems.length) {
        uiState.giftItemRef = '';
        uiState.giftItemKey = '';
      }
      if (contacts.length && !contacts.some(c => c.id === uiState.giftTargetId)) {
        uiState.giftTargetId = contacts[0].id;
      } else if (!contacts.length) {
        uiState.giftTargetId = '';
      }
      const chosenItem = giftItems.find(it => it.ref === uiState.giftItemRef) || giftItems[0] || null;

      scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksQuickGift: '1' } }, [
        h('strong', { text: '🎁 背包快捷送礼（直通角色行囊与主线演出）' }),
        giftItems.length && contacts.length
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '7px' } }, [
            h('select', {
              className: 'ks-p-select',
              dataset: { ksGiftItem: '1' },
              value: uiState.giftItemRef,
              onChange: e => {
                uiState.giftItemRef = e.target.value;
                uiState.giftItemKey = e.target.value.split('::').slice(1).join('::');
                uiState.giftQty = '1';
                renderPhone();
              },
            }, giftItems.map(it => {
              const opt = h('option', { value: it.ref, text: `[${it.bucket}] ${it.name} ×${it.quantity}${it.quality ? `（${it.quality}）` : ''}` });
              if (it.ref === uiState.giftItemRef) opt.selected = true;
              return opt;
            })),
            h('select', {
              className: 'ks-p-select',
              dataset: { ksGiftTarget: '1' },
              value: uiState.giftTargetId,
              onChange: e => { uiState.giftTargetId = e.target.value; },
            }, contacts.map(c => {
              const sub = sanitizeGiftTargetSubLabel(c.identity, c);
              const opt = h('option', { value: c.id, text: sub ? `${c.name}（${sub}）` : c.name });
              if (c.id === uiState.giftTargetId) opt.selected = true;
              return opt;
            })),
            h('div', { className: 'ks-p-row' }, [
              h('input', {
                className: 'ks-p-input',
                type: 'number',
                min: '1',
                max: String(chosenItem?.quantity || 1),
                value: String(clamp(Math.trunc(Number(uiState.giftQty) || 1), 1, chosenItem?.quantity || 1)),
                style: { width: '88px' },
                dataset: { ksGiftQty: '1' },
                onInput: e => { uiState.giftQty = e.target.value; },
              }),
              h('div', { style: { flex: '1', minWidth: '120px' } }, [
                h('input', {
                  className: 'ks-p-input',
                  placeholder: '赠礼附言（可选，如：路过给你带的）',
                  value: uiState.giftNote,
                  dataset: { ksGiftNote: '1' },
                  onInput: e => { uiState.giftNote = e.target.value; },
                }),
              ]),
            ]),
            h('button', {
              className: 'ks-p-btn is-amber',
              disabled: isActionBusy('wallet-gift'),
              dataset: { ksAction: 'confirm-gift' },
              text: '确认赠予并同步主线',
              onClick: async () => {
                const ref = uiState.giftItemRef || giftItems[0]?.ref || '';
                const [bucket, ...rest] = ref.split('::');
                const itemKey = rest.join('::');
                const res = await giftInventoryItemToRole({
                  bucket,
                  itemKey,
                  targetRoleId: uiState.giftTargetId || contacts[0]?.id || '',
                  quantity: Number(uiState.giftQty) || 1,
                  note: uiState.giftNote,
                });
                if (res.ok) {
                  uiState.giftNote = '';
                  uiState.giftQty = '1';
                }
              },
            }),
          ])
          : h('div', { className: 'ks-p-muted', text: !giftItems.length ? '当前背包与素材栏暂无可赠予物品。' : '当前暂无可选收礼联系人。' }),
      ]));
    } else {
      // Tab 1 (Plan B Pure-Benchmark): Block 1 本世界钱袋 + Block 2 跨界抽卡券独立栏 + Block 3 货币兑换
      const positiveSpecials = summary.specialBalances.filter(sc => Number(sc.balance) > 0);
      const positiveForeigns = summary.foreignBalances.filter(fc => Number(fc.balance) > 0);
      const hasPositiveChips = positiveSpecials.length > 0 || positiveForeigns.length > 0;

      // Block 1: Current World Wallet (NO 0 ◈ standard credit box; 1-second exact mental math)
      scroll.appendChild(h('div', { className: 'ks-p-card', style: { gap: '5px', padding: '8px 10px' }, dataset: { ksWalletSummary: '1' } }, [
        h('div', { className: 'ks-p-row-between' }, [
          h('strong', { text: `${summary.walletTitle} · 本世界钱袋`, style: { fontSize: '13.5px' } }),
          h('span', { className: 'ks-p-pill', text: summary.worldName || activeW }),
        ]),
        h('div', { className: 'ks-p-wallet-metric', dataset: { ksWalletPrimary: '1' } }, [
          h('span', { className: 'ks-p-muted', style: { fontSize: '11px' }, text: `主货币（${summary.primary.name}）` }),
          h('span', {
            className: 'ks-p-wallet-val is-gold',
            style: { fontSize: '16px', lineHeight: '1.15' },
            text: `${summary.primary.balance.toLocaleString('en-US')} ${summary.primary.name}`,
          }),
          h('span', {
            className: 'ks-p-muted',
            dataset: { ksWalletPrimaryRef: '1' },
            style: { fontSize: '11px', marginTop: '1px' },
            text: `估值参考 ≈ ${econFormatCreditGrouped(summary.primary.credits)} ◈（1 ◈ ≈ 1 元标尺）`,
          }),
        ]),
        h('div', {
          className: 'ks-p-pill is-accent is-wide',
          dataset: { ksWalletPortfolio: '1' },
          style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1px 0', padding: '4px 9px' },
        }, [
          h('span', { style: { whiteSpace: 'nowrap' }, text: `总身家估值 ≈ ${econFormatCreditGrouped(summary.portfolio.totalCredits)} ◈` }),
          h('span', { style: { whiteSpace: 'nowrap' }, text: `（可用资金 ${econFormatCreditGrouped(summary.portfolio.cashCredits)} ◈` }),
          h('span', { style: { whiteSpace: 'nowrap' }, text: ` ＋ 固定资产 ${econFormatCreditGrouped(summary.portfolio.assetsCredits)} ◈）` }),
        ]),
        hasPositiveChips
          ? h('div', { className: 'ks-p-row', dataset: { ksWalletChips: '1' } }, [
            ...positiveSpecials.map(sc => h('span', {
              className: 'ks-p-pill is-wide',
              text: `${sc.name} ${sc.balance.toLocaleString('en-US')}（≈ ${econFormatCreditGrouped(sc.credits)} ◈）`,
            })),
            ...positiveForeigns.map(fc => h('span', {
              className: 'ks-p-pill is-gold is-wide',
              text: `${fc.name} ${fc.balance.toLocaleString('en-US')}（≈ ${econFormatCreditGrouped(fc.credits)} ◈）`,
            })),
          ])
          : h('div', {
            className: 'ks-p-muted',
            dataset: { ksWalletZeroChips: '1' },
            style: { fontSize: '11.5px' },
            text: '其他本世界筹码与外币当前余额均为 0',
          }),
        summary.standardCredit > 0
          ? h('div', {
            className: 'ks-p-row-between',
            dataset: { ksLegacyCreditBar: '1' },
            style: {
              padding: '7px 9px', borderRadius: '10px', gap: '8px', flexWrap: 'wrap',
              background: 'rgba(56,189,248,0.1)', border: '1px dashed rgba(56,189,248,0.42)',
            },
          }, [
            h('span', {
              dataset: { ksWalletCredit: '1' },
              style: { fontSize: '12px', color: '#bae6fd' },
              text: `旧版留存信用点：${econFormatCreditGrouped(summary.standardCredit)} ◈`,
            }),
            h('button', {
              className: 'ks-p-btn is-ghost',
              disabled: isActionBusy('legacy-cashout'),
              dataset: { ksAction: 'liquidate-legacy-credit' },
              text: '一键折现为主货币',
              onClick: async () => {
                await cashoutLegacyStandardCredit();
              },
            }),
          ])
          : null,
      ]));

      // Block 2: Dedicated Cross-World Gacha Ticket Card (excluded from cash & net worth; plain local-currency price ref)
      const formatBeaconLocalPriceReference = () => {
        const beaconRate = Math.max(0.0001, Number(summary?.crossBeacon?.creditRate) || 1000);
        const primaryRate = Math.max(0.0001, Number(summary?.primary?.creditRate) || 1);
        const primaryName = safeText(summary?.primary?.name || '主货币');
        const primaryPerBeacon = beaconRate / primaryRate;
        const primaryStr = Math.abs(primaryPerBeacon - Math.round(primaryPerBeacon)) < 1e-6
          ? Math.round(primaryPerBeacon).toLocaleString('en-US')
          : econFormatCreditGrouped(primaryPerBeacon);
        const creditStr = `${econFormatCreditGrouped(beaconRate)} ◈`;
        const altParts = [];
        (Array.isArray(summary?.specialBalances) ? summary.specialBalances : []).forEach(sc => {
          if (!sc || sc.isCrossBeacon || sc.isStandardCredit) return;
          if (!(Number(sc.balance) > 0 || Number(sc.defaultAmount) > 0)) return;
          const r = Number(sc.creditRate) || 0;
          if (r <= primaryRate || r > beaconRate) return;
          const perBeacon = beaconRate / r;
          if (Math.abs(perBeacon - Math.round(perBeacon)) < 1e-6 && Math.round(perBeacon) >= 1) {
            altParts.push(`${Math.round(perBeacon).toLocaleString('en-US')} ${sc.name}/枚`);
          }
        });
        if (altParts.length) {
          return `兑换参考：${primaryStr} ${primaryName}/枚（或 ${altParts[0]} · ${creditStr}）`;
        }
        return `兑换参考：${primaryStr} ${primaryName}/枚（${creditStr}）`;
      };
      const beaconPriceRef = formatBeaconLocalPriceReference();
      scroll.appendChild(h('div', { className: 'ks-p-card', style: { padding: '7px 10px' }, dataset: { ksWalletBeacon: '1' } }, [
        h('div', { className: 'ks-p-row-between', style: { alignItems: 'center', gap: '8px', flexWrap: 'nowrap' } }, [
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0', flex: '1 1 auto' } }, [
            h('strong', {
              dataset: { ksWalletBeaconCount: '1' },
              style: { fontSize: '13px', color: '#e9d5ff' },
              text: `✦ ${summary.crossBeacon.name}（抽卡券）：${summary.crossBeacon.balance.toLocaleString('en-US')} 枚`,
            }),
            h('span', {
              className: 'ks-p-muted',
              dataset: { ksWalletBeaconRef: '1' },
              style: { fontSize: '11px', lineHeight: '1.35' },
              text: `用于「跨界结缘」抽卡 · 不计入现金与总身家 · ${beaconPriceRef}`,
            }),
          ]),
          h('button', {
            className: 'ks-p-btn',
            dataset: { ksAction: 'goto-gacha' },
            style: { flexShrink: '0' },
            text: '去结缘 →',
            onClick: () => switchApp('gacha'),
          }),
        ]),
      ]));

      // Block 3: Currency Exchange (pure-benchmark direct scaling; standard_credit excluded except legacy >0 source)
      const allCurrencies = econListAllCurrencies(stat);
      const defPair = getDefaultExchangePair(stat, allCurrencies);
      const hasLegacyStd = summary.standardCredit > 0;
      const sourceOptions = allCurrencies.filter(c => {
        if (c.isStandardCredit || c.id === 'standard_credit') return hasLegacyStd;
        const bal = getWalletBalance(TX_PLAYER, c.id, stat);
        const isActiveCur = c.isCrossBeacon || c.id === 'primary' || c.worldId === activeW;
        return bal > 0 || isActiveCur || c.id === uiState.exchangeFromId;
      });
      if (!sourceOptions.some(c => c.id === uiState.exchangeFromId)) {
        uiState.exchangeFromId = sourceOptions.some(c => c.id === defPair.fromId)
          ? defPair.fromId
          : (sourceOptions[0]?.id || 'primary');
      }
      const targetOptions = allCurrencies.filter(
        c => !c.isStandardCredit && c.id !== 'standard_credit' && c.id !== uiState.exchangeFromId,
      );
      if (!uiState.exchangeToId || !targetOptions.some(c => c.id === uiState.exchangeToId) || uiState.exchangeToId === uiState.exchangeFromId) {
        const preferred = uiState.exchangeFromId === 'standard_credit'
          ? 'primary'
          : (defPair.toId !== uiState.exchangeFromId ? defPair.toId : 'primary');
        const nextTo = targetOptions.find(c => c.id === preferred) || targetOptions[0];
        uiState.exchangeToId = nextTo?.id || 'cross_beacon';
      }
      const fromCur = allCurrencies.find(c => c.id === uiState.exchangeFromId) || resolveCurrency(uiState.exchangeFromId, stat);
      const toCur = allCurrencies.find(c => c.id === uiState.exchangeToId) || resolveCurrency(uiState.exchangeToId, stat);
      const fromBal = getWalletBalance(TX_PLAYER, fromCur.id, stat);
      const isTicketTarget = Boolean(toCur && (toCur.isCrossBeacon || toCur.id === 'cross_beacon'));
      let ticketQuickWarn = '';

      const computeTicketQuickBuyQuote = targetTickets => {
        const qty = Math.max(1, Math.trunc(Number(targetTickets) || 1));
        const fromRate = Math.max(0.0001, Number(fromCur?.creditRate) || 1);
        const toRate = Math.max(0.0001, Number(toCur?.creditRate) || 1000);
        const toBal = Math.max(0, Math.trunc(Number(getWalletBalance(TX_PLAYER, toCur.id, stat)) || 0));
        const targetRoom = Math.max(0, TX_MAX_AMOUNT - toBal);
        const rawNeeded = (qty * toRate) / fromRate;
        let neededInput = fromCur.allowDecimal
          ? econNormalizeCredit(rawNeeded)
          : Math.max(1, Math.ceil(rawNeeded - 1e-9));
        const quotePreview = previewPhoneCurrencyExchange({
          fromCurrencyId: fromCur.id,
          toCurrencyId: toCur.id,
          inputAmount: neededInput,
        }, stat);
        if (quotePreview && quotePreview.ok && Number(quotePreview.actualDebit) > 0 && Number(quotePreview.outputAmount) >= qty) {
          neededInput = quotePreview.actualDebit;
        }
        const actualTickets = quotePreview && quotePreview.ok
          ? Math.max(qty, Math.trunc(Number(quotePreview.outputAmount) || qty))
          : Math.max(qty, Math.floor(((neededInput * fromRate) + 1e-9) / toRate));
        const targetCapExceeded = actualTickets > targetRoom
          || Boolean(quotePreview && !quotePreview.ok && /上限|溢出/.test(safeText(quotePreview.error)));
        const maxInput = fromCur.allowDecimal ? econNormalizeCredit(fromBal) : Math.floor(fromBal);
        const maxPreview = maxInput > 0
          ? previewPhoneCurrencyExchange({
            fromCurrencyId: fromCur.id,
            toCurrencyId: toCur.id,
            inputAmount: maxInput,
          }, stat)
          : null;
        const maxTicketsByBal = maxPreview && maxPreview.ok
          ? Math.max(0, Math.trunc(Number(maxPreview.outputAmount) || 0))
          : (maxInput > 0 && targetCapExceeded
            ? Math.min(targetRoom, Math.max(0, Math.floor(((maxInput * fromRate) + 1e-9) / toRate)))
            : 0);
        const affordable = !targetCapExceeded
          && neededInput <= fromBal + 1e-9
          && Boolean(quotePreview && quotePreview.ok && Number(quotePreview.outputAmount) >= qty);
        return {
          qty,
          neededInput,
          actualTickets,
          maxTickets: maxTicketsByBal,
          targetRoom,
          targetCapExceeded,
          affordable,
        };
      };

      const previewContainer = h('div', { className: 'ks-p-exchange-preview', dataset: { ksExchangePreview: '1' } });
      const updateExchangePreviewDom = () => {
        clearEl(previewContainer);
        if (ticketQuickWarn) {
          previewContainer.appendChild(h('div', {
            dataset: { ksTicketQuickWarn: '1' },
            style: { color: '#fca5a5', fontWeight: '600' },
            text: `⚠ ${ticketQuickWarn}`,
          }));
          const scaleLine = formatBenchmarkScaleLine(fromCur, toCur, fromCur.creditRate, toCur.creditRate, 0, stat);
          previewContainer.appendChild(h('div', { className: 'ks-p-muted', text: `汇率标尺：${scaleLine}` }));
          return;
        }
        const rawAmt = safeText(uiState.exchangeAmount).trim();
        if (!rawAmt) {
          const scaleLine = formatBenchmarkScaleLine(fromCur, toCur, fromCur.creditRate, toCur.creditRate, 0, stat);
          previewContainer.appendChild(h('div', { className: 'ks-p-muted', text: `汇率标尺：${scaleLine}` }));
          previewContainer.appendChild(h('div', {
            className: 'ks-p-muted',
            text: isTicketTarget
              ? '点「+1 / +3 / +10 枚」或输入数量实时预览精准换算（不吞零头）。'
              : '输入兑换数量或点「一半 / 最大」实时预览精准换算（不吞零头）。',
          }));
          return;
        }
        const p = previewPhoneCurrencyExchange({
          fromCurrencyId: uiState.exchangeFromId,
          toCurrencyId: uiState.exchangeToId,
          inputAmount: Number(rawAmt),
        }, stat);
        if (!p || !p.ok) {
          previewContainer.appendChild(h('div', { style: { color: '#fca5a5' }, text: `⚠ ${safeText(p?.error || '无法换算')}` }));
          return;
        }
        const remNote = Number(p.remainderInput) > 0
          ? `（保留原币零头 ${econFormatAmount(p.remainderInput, p.fromCurrency, { useGrouping: true })}）`
          : '';
        previewContainer.appendChild(h('div', {
          style: { color: '#7dd3fc', fontWeight: '600' },
          text: `实际扣款 ${econFormatAmount(p.actualDebit, p.fromCurrency, { useGrouping: true })} ${p.fromCurrency.name} → 预计到账 ${econFormatAmount(p.outputAmount, p.toCurrency, { useGrouping: true })} ${p.toCurrency.name}${remNote}`,
        }));
        const scaleWithVal = formatBenchmarkScaleLine(
          p.fromCurrency,
          p.toCurrency,
          p.fromCreditRate || p.fromCurrency?.creditRate,
          p.toCreditRate || p.toCurrency?.creditRate,
          p.valueCredits ?? p.creditValue ?? 0,
          stat,
        );
        previewContainer.appendChild(h('div', { className: 'ks-p-muted', text: `汇率标尺：${scaleWithVal}` }));
      };
      updateExchangePreviewDom();

      const amountInput = h('input', {
        className: 'ks-p-input',
        type: 'number',
        min: '0',
        step: fromCur.allowDecimal ? 'any' : '1',
        placeholder: `输入数量（可用 ${econFormatAmount(fromBal, fromCur, { useGrouping: true })}）`,
        value: safeText(uiState.exchangeAmount),
        dataset: { ksExchangeAmount: '1' },
        onInput: e => {
          ticketQuickWarn = '';
          uiState.exchangeAmount = e.target.value;
          updateExchangePreviewDom();
        },
      });

      const canSwapPair = !(fromCur.isStandardCredit || fromCur.id === 'standard_credit');
      scroll.appendChild(h('div', { className: 'ks-p-card', style: { gap: '5px', padding: '8px 10px' }, dataset: { ksWalletExchange: '1' } }, [
        h('div', { className: 'ks-p-row-between', style: { gap: '8px' } }, [
          h('strong', { text: '⇄ 货币兑换', style: { fontSize: '13.5px', whiteSpace: 'nowrap' } }),
          h('button', {
            className: 'ks-p-btn is-ghost',
            dataset: { ksAction: 'swap-exchange-pair' },
            style: { padding: '4px 9px', fontSize: '11.5px' },
            text: '⇅ 互换方向',
            disabled: !canSwapPair,
            title: canSwapPair ? '互换转出与换入币种' : '旧版留存信用点仅支持单向折现',
            onClick: () => {
              if (!canSwapPair) return;
              const prevFrom = uiState.exchangeFromId;
              const prevTo = uiState.exchangeToId;
              uiState.exchangeFromId = prevTo;
              uiState.exchangeToId = prevFrom;
              uiState.exchangeAmount = '';
              renderPhone();
            },
          }),
        ]),
        h('div', { className: 'ks-p-muted', style: { fontSize: '11px', lineHeight: '1.25' }, text: '本世界换零 · 跨世界直换 · 兑抽卡券（1\u00A0◈\u00A0≈\u00A01\u00A0元汇率标尺）' }),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('div', { className: 'ks-p-muted', style: { fontSize: '11px', lineHeight: '1.2' }, text: '转出币种：' }),
          h('select', {
            className: 'ks-p-select',
            dataset: { ksExchangeFrom: '1' },
            value: uiState.exchangeFromId,
            onChange: e => {
              uiState.exchangeFromId = e.target.value;
              if (uiState.exchangeToId === uiState.exchangeFromId) {
                const nextAlt = allCurrencies.find(c => !c.isStandardCredit && c.id !== 'standard_credit' && c.id !== uiState.exchangeFromId && c.id === 'primary')
                  || allCurrencies.find(c => !c.isStandardCredit && c.id !== 'standard_credit' && c.id !== uiState.exchangeFromId);
                uiState.exchangeToId = nextAlt?.id || 'cross_beacon';
              }
              uiState.exchangeAmount = '';
              renderPhone();
            },
          }, sourceOptions.map(c => {
            const bal = getWalletBalance(TX_PLAYER, c.id, stat);
            const isStd = c.isStandardCredit || c.id === 'standard_credit';
            const tag = c.worldName && !isStd && !c.isCrossBeacon ? `·${c.worldName}` : '';
            const labelName = isStd ? '旧版留存信用点' : c.name;
            const opt = h('option', { value: c.id, text: `${labelName}（余额 ${econFormatAmount(bal, c, { useGrouping: true })}${isStd ? ' ◈' : ''}）${tag}` });
            if (c.id === uiState.exchangeFromId) opt.selected = true;
            return opt;
          })),
        ]),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('div', { className: 'ks-p-muted', style: { fontSize: '11px', lineHeight: '1.2' }, text: '换入币种：' }),
          h('select', {
            className: 'ks-p-select',
            dataset: { ksExchangeTo: '1' },
            value: uiState.exchangeToId,
            onChange: e => {
              uiState.exchangeToId = e.target.value;
              renderPhone();
            },
          }, targetOptions.map(c => {
            const tag = c.worldName && !c.isCrossBeacon ? `·${c.worldName}` : '';
            const opt = h('option', { value: c.id, text: `${c.name}（1 = ${econFormatCreditGrouped(c.creditRate)} ◈）${tag}` });
            if (c.id === uiState.exchangeToId) opt.selected = true;
            return opt;
          })),
        ]),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('div', { className: 'ks-p-muted', style: { fontSize: '11px', lineHeight: '1.2' }, text: '兑换数量：' }),
          h('div', { className: 'ks-p-row', style: { gap: '6px' } }, [
            h('div', { style: { flex: '1', minWidth: '132px' } }, [amountInput]),
            h('button', {
              className: 'ks-p-btn is-ghost',
              dataset: { ksAction: 'exchange-half' },
              style: { padding: '5px 9px' },
              text: '一半',
              onClick: () => {
                ticketQuickWarn = '';
                const half = fromCur.allowDecimal ? econNormalizeCredit(fromBal / 2) : Math.floor(fromBal / 2);
                uiState.exchangeAmount = half > 0 ? String(half) : '';
                amountInput.value = uiState.exchangeAmount;
                updateExchangePreviewDom();
              },
            }),
            h('button', {
              className: 'ks-p-btn is-ghost',
              dataset: { ksAction: 'exchange-max' },
              style: { padding: '5px 9px' },
              text: '最大',
              onClick: () => {
                ticketQuickWarn = '';
                uiState.exchangeAmount = fromBal > 0 ? String(fromCur.allowDecimal ? econNormalizeCredit(fromBal) : Math.floor(fromBal)) : '';
                amountInput.value = uiState.exchangeAmount;
                updateExchangePreviewDom();
              },
            }),
          ]),
          isTicketTarget
            ? h('div', {
              className: 'ks-p-row',
              dataset: { ksTicketQuickRow: '1' },
              style: { gap: '5px', alignItems: 'center', marginTop: '3px' },
            }, [
              h('span', { className: 'ks-p-muted', style: { fontSize: '11px', whiteSpace: 'nowrap' }, text: '按枚直购：' }),
              ...[1, 3, 10].map(q => {
                const quote = computeTicketQuickBuyQuote(q);
                return h('button', {
                  className: 'ks-p-btn is-ghost',
                  dataset: { ksAction: 'exchange-ticket-qty', ksTicketQty: String(q) },
                  style: {
                    padding: '3px 8px',
                    fontSize: '11.5px',
                    opacity: quote.affordable ? '1' : '0.72',
                  },
                  title: quote.actualTickets > q
                    ? `最小整手兑换 ${quote.actualTickets.toLocaleString('en-US')} 枚（需 ${econFormatAmount(quote.neededInput, fromCur, { useGrouping: true })} ${fromCur.name}）`
                    : `兑换 ${quote.actualTickets.toLocaleString('en-US')} 枚（需 ${econFormatAmount(quote.neededInput, fromCur, { useGrouping: true })} ${fromCur.name}）`,
                  text: `+${q} 枚`,
                  onClick: () => {
                    const liveQuote = computeTicketQuickBuyQuote(q);
                    if (!liveQuote.affordable) {
                      if (liveQuote.targetCapExceeded && liveQuote.neededInput <= fromBal + 1e-9) {
                        ticketQuickWarn = liveQuote.targetRoom <= 0
                          ? `目标币种「${toCur.name}」已达持有上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}），无法继续兑换`
                          : `目标币种「${toCur.name}」临近持有上限（${TX_MAX_AMOUNT.toLocaleString('en-US')}），最多还可再兑换 ${liveQuote.targetRoom.toLocaleString('en-US')} 枚`;
                      } else {
                        const needLabel = `${econFormatAmount(liveQuote.neededInput, fromCur, { useGrouping: true })} ${fromCur.name}`;
                        ticketQuickWarn = `当前余额最多可兑换 ${liveQuote.maxTickets.toLocaleString('en-US')} 枚（兑换 ${liveQuote.actualTickets} 枚需 ${needLabel}）`;
                      }
                      updateExchangePreviewDom();
                      showToast(ticketQuickWarn, true);
                      return;
                    }
                    ticketQuickWarn = '';
                    uiState.exchangeAmount = String(liveQuote.neededInput);
                    amountInput.value = uiState.exchangeAmount;
                    updateExchangePreviewDom();
                  },
                });
              }),
            ])
            : null,
        ]),
        previewContainer,
        h('button', {
          className: 'ks-p-btn is-amber',
          disabled: isActionBusy('wallet-exchange'),
          dataset: { ksAction: 'confirm-exchange' },
          text: '⇄ 确认兑换',
          onClick: async () => {
            const res = await exchangeCurrencies({
              fromCurrencyId: uiState.exchangeFromId,
              toCurrencyId: uiState.exchangeToId,
              inputAmount: Number(uiState.exchangeAmount),
            });
            if (res.ok) {
              uiState.exchangeAmount = '';
              renderPhone();
            }
          },
        }),
      ]));
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, [
      renderAppHeader(summary.walletTitle),
      scroll,
    ]);
  }

  // --- App 7: Settings UI (4-Mode LLM Driver + Preset Picker + Proactive Rules + D-01 Digest) ---
  function renderSettingsApp() {
    const stat = getLiveStatData();
    const scroll = h('div', { className: 'ks-p-scroll' });
    const curMode = normalizeLlmMode(phoneSettings.llmMode) || 'raw_main';
    let epDraft = phoneSettings.customEndpoint || '';
    let modelDraft = phoneSettings.customModel || '';
    let keyDraft = phoneSettings.customApiKey || '';

    const modeDesc = {
      raw_main: '直连当前主接口（轻量模式），跳过主线冗长预设，响应快、省 Token。',
      preset_main: '按指定酒馆预设生成（未指定时自动跟随当前激活的酒馆预设）。',
      custom_api: '使用 OpenAI 兼容副 API 独立驱动终端回复，不影响主线上下文。',
      offline: '零外部网络请求，使用内置角色模板即时回复，适合断网体验或自动化测试。',
    };

    scroll.appendChild(h('div', { className: 'ks-p-card' }, [
      h('strong', { text: 'AI 连接 · 4 模式独立驱动' }),
      h('div', { className: 'ks-p-tabs' }, [
        { k: 'raw_main', label: '① 主接口直连' },
        { k: 'preset_main', label: '② 指定酒馆预设' },
        { k: 'custom_api', label: '③ 自定义副 API' },
        { k: 'offline', label: '④ 离线本地模式' },
      ].map(m => h('button', {
        className: `ks-p-tab${curMode === m.k ? ' is-active' : ''}`,
        dataset: { ksLlmMode: m.k },
        text: m.label,
        onClick: () => {
          setLlmMode(m.k);
          showToast(`已切换驱动模式：${m.label}`);
        },
      }))),
      h('div', { className: 'ks-p-muted', text: modeDesc[curMode] || '' }),
    ]));

    if (curMode === 'preset_main') {
      const presetInfo = listAvailablePresets();
      const selectEl = h('select', {
        className: 'ks-p-select',
        dataset: { ksPresetSelect: '1' },
        value: phoneSettings.presetName || '',
        onChange: e => {
          saveSettings({ presetName: e.target.value });
          showToast(e.target.value ? `已指定酒馆预设：${e.target.value}` : '已设为跟随当前酒馆预设');
        },
      }, [
        h('option', { value: '', text: `跟随当前酒馆预设${presetInfo.loaded ? `（${presetInfo.loaded}）` : ''}` }),
        ...presetInfo.names.map(name => {
          const opt = h('option', { value: name, text: name });
          if (name === phoneSettings.presetName) opt.selected = true;
          return opt;
        }),
      ]);
      scroll.appendChild(h('div', { className: 'ks-p-card' }, [
        h('strong', { text: '选择酒馆预设' }),
        selectEl,
        !presetInfo.supported
          ? h('div', { className: 'ks-p-muted', text: '提示：当前宿主未暴露预设列表，已自动回退为「跟随当前酒馆预设」。' })
          : null,
      ]));
    }

    if (curMode === 'custom_api') {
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

    // Proactive Messaging Rules (also accessible directly inside Settings!)
    scroll.appendChild(renderProactiveSettingsCard(stat));

    // Context digest & Sync switches
    scroll.appendChild(h('div', { className: 'ks-p-card', dataset: { ksContextSyncCard: '1' } }, [
      h('strong', { text: '上下文摘要与同步选项' }),
      h('label', {
        className: 'ks-p-row',
        style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' },
      }, [
        h('input', {
          type: 'checkbox',
          checked: phoneSettings.injectWorldbookDigest,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => { saveSettings({ injectWorldbookDigest: Boolean(e.target.checked) }); },
        }),
        h('span', {
          style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' },
          text: '注入当前启用的世界书背景摘要（让终端对话贴合最新剧情）',
        }),
      ]),
      h('label', {
        className: 'ks-p-row',
        style: { cursor: 'pointer', fontSize: '12px', flexWrap: 'nowrap', alignItems: 'flex-start' },
      }, [
        h('input', {
          type: 'checkbox',
          checked: phoneSettings.autoSyncToStory,
          style: { flexShrink: '0', marginTop: '2px' },
          onChange: e => { saveSettings({ autoSyncToStory: Boolean(e.target.checked) }); },
        }),
        h('span', {
          style: { minWidth: '0', flex: '1 1 auto', overflowWrap: 'anywhere', lineHeight: '1.35' },
          text: '允许手机对话同步影响主线剧情与状态',
        }),
      ]),
      h('button', {
        className: 'ks-p-btn is-ghost',
        text: '≡ 预览当前启用的世界书摘要',
        onClick: async () => {
          const d = await getActiveWorldbookDigest();
          uiState.worldbookDigestPreview = d || '（当前未检测到启用的世界书正文条目）';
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
            showToast('已重置本局通讯终端数据');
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
  let lastTrackedContextKey = '';

  function resetWalletTransientUiState() {
    uiState.walletTab = 'overview';
    uiState.exchangeFromId = 'primary';
    uiState.exchangeToId = '';
    uiState.exchangeAmount = '';
    uiState.ledgerFilter = 'all';
    uiState.giftItemRef = '';
    uiState.giftItemKey = '';
    uiState.giftTargetId = '';
    uiState.giftQty = '1';
    uiState.giftNote = '';
  }

  function syncActiveContextReset(statOverride = null) {
    const stat = statOverride || getLiveStatData();
    const cid = resolveChatId();
    const wId = getActiveWorkId(stat);
    const nextKey = `${cid}::${wId}`;
    if (lastTrackedContextKey && lastTrackedContextKey !== nextKey) {
      resetWalletTransientUiState();
      uiState.openChatKey = '';
      uiState.inspectContactId = '';
      uiState.portraitLightbox = null;
      clearAllVariantLocks();
      uiState.gachaPoolId = '';
      uiState.lastGachaPulls = [];
      uiState.rateDraft = null;
    }
    lastTrackedContextKey = nextKey;
  }

  function renderPhone() {
    if (!DOC || !DOC.body) return;
    if (!phoneState) loadPhoneState();
    ensureStyleInjected();

    let overlay = DOC.getElementById?.(OVERLAY_ID);
    if (!uiState.open) {
      flushRenderMediaCleanups();
      if (overlay) removeEl(overlay);
      return;
    }

    flushRenderMediaCleanups();
    const stat = getLiveStatData();
    syncActiveContextReset(stat);

    const currentSafeMode = readSafeMode();
    const safeModeAttr = currentSafeMode ? 'true' : 'false';
    if (!overlay) {
      overlay = h('div', { id: OVERLAY_ID, dataset: { activeApp: uiState.activeApp, ksSafeMode: safeModeAttr } });
      overlay.addEventListener('click', e => {
        if (e.target === overlay) closePhone();
      });
      DOC.body.appendChild(overlay);
    } else if (overlay.dataset) {
      overlay.dataset.activeApp = uiState.activeApp;
      overlay.dataset.ksSafeMode = safeModeAttr;
    } else {
      overlay.setAttribute?.('data-active-app', uiState.activeApp);
      overlay.setAttribute?.('data-ks-safe-mode', safeModeAttr);
    }

    clearEl(overlay);

    let bodyNode;
    switch (uiState.activeApp) {
      case 'messages': bodyNode = renderMessagesApp(stat); break;
      case 'contacts': bodyNode = renderContactsApp(stat); break;
      case 'wallet': bodyNode = renderWalletApp(stat); break;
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
          text: '━━ 返回桌面 ━━',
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

    if (uiState.portraitLightbox && (uiState.portraitLightbox.url || uiState.portraitLightbox.wideUrl || uiState.portraitLightbox.verticalUrl || uiState.portraitLightbox.charId)) {
      const lbState = uiState.portraitLightbox;
      const lbSafeMode = readSafeMode();
      let lbCatalog = [];
      let curVarEntry = null;
      let lbHasMaskToggle = false;
      if (lbState.charId) {
        const varInfo = resolveActiveContactVariant(lbState.charId, lbState.formName || '', stat, { safeMode: lbSafeMode });
        lbCatalog = varInfo.catalog;
        lbHasMaskToggle = varInfo.hasMaskToggle;
        curVarEntry = lbCatalog.find(v => v.id === lbState.activeVariantId) || varInfo.activeVariant || lbCatalog[0] || null;
        if (curVarEntry) {
          lbState.activeVariantId = curVarEntry.id;
          lbState.wideUrl = sanitizePortraitUrl(curVarEntry.h || '');
          lbState.verticalUrl = sanitizePortraitUrl(curVarEntry.v || '');
        }
      }
      const cleanWide = sanitizePortraitUrl(lbState.wideUrl || '');
      const cleanVert = sanitizePortraitUrl(lbState.verticalUrl || (!cleanWide ? (lbState.url || '') : ''));
      const fallbackUrl = sanitizePortraitUrl(lbState.url || '');
      const hasDualVariants = Boolean(cleanWide && cleanVert && cleanWide !== cleanVert);
      const activeVariant = hasDualVariants
        ? (lbState.activeVariant === 'wide' || lbState.activeVariant === 'vertical'
          ? lbState.activeVariant
          : getPreferredLightboxVariant(cleanWide, cleanVert))
        : (cleanWide && !cleanVert ? 'wide' : 'vertical');
      const lbUrl = activeVariant === 'wide'
        ? (cleanWide || cleanVert || fallbackUrl)
        : (cleanVert || cleanWide || fallbackUrl);
      if (lbUrl) {
        const baseTitle = safeText(lbState.title || '角色立绘').replace(/\s*[·•]\s*立绘\s*$/, '').trim() || '角色立绘';
        const varLabelPart = curVarEntry && !curVarEntry.isDefault && curVarEntry.label ? ` · ${curVarEntry.label}` : '';
        const orientPart = hasDualVariants ? (activeVariant === 'wide' ? ' · 横版 CG' : ' · 竖版立绘') : '';
        const lbTitle = `${baseTitle}${varLabelPart}${orientPart}`;
        const lbImg = h('img', {
          className: 'ks-p-lightbox-img',
          alt: lbTitle,
          dataset: {
            ksPhoneLightboxImg: '1',
            ksLightboxVariant: activeVariant,
            ksVariantId: curVarEntry?.id || 'default',
          },
        });
        if (typeof attachDualDomainImage === 'function') {
          const handle = attachDualDomainImage(lbImg, lbUrl, {
            hostRef: HOST,
            alt: lbTitle,
            loading: 'eager',
            decoding: 'async',
          });
          if (handle && typeof handle.cleanup === 'function') renderMediaCleanups.push(handle.cleanup);
        } else {
          lbImg.src = lbUrl;
        }
        const closeLb = () => { uiState.portraitLightbox = null; renderPhone(); };
        const switchLbVariant = nextVariant => {
          if (!hasDualVariants || !uiState.portraitLightbox) return;
          const nextUrl = nextVariant === 'wide' ? cleanWide : cleanVert;
          if (!nextUrl) return;
          uiState.portraitLightbox.activeVariant = nextVariant;
          uiState.portraitLightbox.url = nextUrl;
          renderPhone();
        };
        const variantToggleBar = hasDualVariants
          ? h('div', {
            className: 'ks-p-lightbox-toggle',
            role: 'tablist',
            'aria-label': '立绘比例切换',
            dataset: { ksPhoneLightboxToggle: '1' },
          }, [
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': activeVariant === 'wide' ? 'true' : 'false',
              className: `ks-p-lightbox-tab${activeVariant === 'wide' ? ' is-active' : ''}`,
              dataset: { ksLightboxVariant: 'wide' },
              text: '横版 CG',
              onClick: e => { e.stopPropagation?.(); switchLbVariant('wide'); },
            }),
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': activeVariant === 'vertical' ? 'true' : 'false',
              className: `ks-p-lightbox-tab${activeVariant === 'vertical' ? ' is-active' : ''}`,
              dataset: { ksLightboxVariant: 'vertical' },
              text: '竖版立绘',
              onClick: e => { e.stopPropagation?.(); switchLbVariant('vertical'); },
            }),
          ])
          : null;
        const safeModeBtn = h('button', {
          type: 'button',
          className: `ks-p-lightbox-chip${lbSafeMode ? ' is-safe-on' : ''}`,
          'aria-pressed': lbSafeMode ? 'true' : 'false',
          dataset: { ksAction: 'toggle-phone-safe-mode' },
          text: lbSafeMode ? '🛡 安全模式: 开' : '🛡 安全模式',
          onClick: e => { e.stopPropagation?.(); toggleSafeMode(); },
        });
        const maskBtn = lbHasMaskToggle && lbState.charId
          ? h('button', {
            type: 'button',
            className: `ks-p-lightbox-chip${curVarEntry?.masked ? ' is-mask-on' : ''}`,
            'aria-pressed': curVarEntry?.masked ? 'true' : 'false',
            dataset: { ksAction: 'toggle-phone-lightbox-mask' },
            text: curVarEntry?.masked ? '面具: 戴' : '面具: 摘',
            onClick: e => {
              e.stopPropagation?.();
              toggleContactVariantMask(lbState.charId, lbState.formName || '', curVarEntry, getLiveStatData());
            },
          })
          : null;
        const hasFilmstrip = lbCatalog.length >= 2;
        const filmstripEl = hasFilmstrip
          ? h('div', {
            className: 'ks-p-lightbox-filmstrip',
            dataset: { ksPhoneLightboxFilmstrip: '1' },
          }, [
            h('div', { className: 'ks-p-lightbox-filmstrip-track' }, lbCatalog.map(vItem => {
              const isAct = curVarEntry ? vItem.id === curVarEntry.id : false;
              const thumbUrl = sanitizePortraitUrl(vItem.v || vItem.h || '');
              const tImg = h('img', {
                className: 'ks-p-lightbox-thumb-img',
                alt: vItem.label,
                loading: 'lazy',
                decoding: 'async',
              });
              if (thumbUrl) {
                if (typeof attachDualDomainImage === 'function') {
                  const th = attachDualDomainImage(tImg, thumbUrl, {
                    hostRef: HOST,
                    alt: vItem.label,
                    loading: 'lazy',
                    decoding: 'async',
                  });
                  if (th && typeof th.cleanup === 'function') renderMediaCleanups.push(th.cleanup);
                } else {
                  tImg.src = thumbUrl;
                }
              }
              const badgeNodes = [];
              if (!vItem.safe) {
                badgeNodes.push(h('span', { className: 'ks-p-lightbox-thumb-badge is-intimate', dataset: { ksSafe: 'false' }, text: '私密' }));
              }
              if (vItem.masked) {
                badgeNodes.push(h('span', { className: 'ks-p-lightbox-thumb-badge is-masked', text: '面具' }));
              }
              const badgesWrap = badgeNodes.length
                ? h('div', { className: 'ks-p-lightbox-thumb-badges' }, badgeNodes)
                : null;
              const shortLabel = formatShortVariantLabel(vItem.label, baseTitle, { ...vItem, charId: lbState.charId });
              return h('button', {
                type: 'button',
                className: `ks-p-lightbox-thumb${isAct ? ' is-active' : ''}`,
                title: vItem.label,
                'aria-current': isAct ? 'true' : 'false',
                dataset: {
                  ksLightboxThumbId: vItem.id,
                  ksSafe: vItem.safe ? 'true' : 'false',
                },
                onClick: e => {
                  e.stopPropagation?.();
                  selectContactVariant(lbState.charId, lbState.formName || '', vItem.id, { stat: getLiveStatData() });
                },
              }, [
                h('div', { className: 'ks-p-lightbox-thumb-media' }, [tImg, badgesWrap]),
                h('span', { className: 'ks-p-lightbox-thumb-label', text: shortLabel }),
              ]);
            })),
          ])
          : null;
        const lbEl = h('div', {
          className: `ks-p-lightbox${hasFilmstrip ? ' has-filmstrip' : ''}`,
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': lbTitle,
          dataset: {
            ksPhoneLightbox: '1',
            ksLightboxVariant: activeVariant,
            ksSafeMode: lbSafeMode ? 'true' : 'false',
            ksVariantId: curVarEntry?.id || 'default',
          },
          onClick: e => { if (e.target === lbEl) closeLb(); },
        }, [
          h('div', { className: 'ks-p-lightbox-header' }, [
            h('strong', { text: lbTitle, style: { fontSize: '14px', color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: '0', flex: '1' } }),
            h('button', { type: 'button', className: 'ks-p-icon-btn', dataset: { ksAction: 'close-phone-lightbox' }, text: '✕ 关闭', onClick: closeLb }),
          ]),
          h('div', { className: 'ks-p-lightbox-controls' }, [
            safeModeBtn,
            maskBtn,
            variantToggleBar,
          ]),
          lbImg,
          filmstripEl,
        ]);
        overlay.appendChild(lbEl);
      } else {
        uiState.portraitLightbox = null;
      }
    }

    // Auto-scroll active DM/Group thread to bottom after open, send, or AI reply render
    if (uiState.activeApp === 'messages' && uiState.openChatKey && uiState.shouldScrollThreadToBottom) {
      uiState.shouldScrollThreadToBottom = false;
      const doScroll = () => {
        try {
          const chatScroll = DOC?.getElementById?.(OVERLAY_ID)?.querySelector?.('[data-ks-chat-scroll="1"]');
          if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight || 0;
        } catch {}
      };
      doScroll();
      if (typeof HOST.requestAnimationFrame === 'function') {
        HOST.requestAnimationFrame(doScroll);
      }
    }
  }

  let openingLockedByEvent = false;

  function isOpeningPreLockActive(statOverride = null) {
    if (!DOC) return false;
    const stat = statOverride || getLiveStatData();
    if (stat?.元数据?.身份锁定 === true) return false;
    if (openingLockedByEvent) return false;
    const openingEl = DOC.getElementById?.('ks-opening-root');
    if (!openingEl) return false;
    if (openingEl.isConnected === false) return false;
    if (openingEl.hidden === true) return false;
    if (openingEl.classList?.contains?.('is-locked')) return false;
    if (openingEl.dataset?.ksLocked === 'true' || openingEl.getAttribute?.('data-ks-locked') === 'true') return false;
    if (openingEl.querySelector?.('.ks-opening-locked')) return false;
    if (openingEl.style?.display === 'none' || openingEl.style?.visibility === 'hidden') return false;
    try {
      if (typeof HOST.getComputedStyle === 'function') {
        const cs = HOST.getComputedStyle(openingEl);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      }
    } catch {}
    return true;
  }

  function syncFabOpeningVisibility(statOverride = null) {
    if (!DOC) return false;
    const fab = DOC.getElementById?.(FAB_ID);
    if (!fab) return false;
    const hidden = isOpeningPreLockActive(statOverride);
    const alreadyHidden = Boolean(
      fab.classList?.contains?.('is-opening-hidden')
      && fab.style?.display === 'none'
      && (fab.dataset?.ksOpeningHidden === '1' || fab.getAttribute?.('data-ks-opening-hidden') === '1'),
    );
    const alreadyShown = Boolean(
      !fab.classList?.contains?.('is-opening-hidden')
      && fab.style?.display !== 'none'
      && (fab.dataset?.ksOpeningHidden === '0' || fab.getAttribute?.('data-ks-opening-hidden') === '0'),
    );
    if ((hidden && alreadyHidden) || (!hidden && alreadyShown)) return hidden;
    try { fab.classList?.toggle?.('is-opening-hidden', hidden); } catch {}
    try { fab.style.display = hidden ? 'none' : ''; } catch {}
    try {
      if (fab.dataset) fab.dataset.ksOpeningHidden = hidden ? '1' : '0';
      fab.setAttribute?.('data-ks-opening-hidden', hidden ? '1' : '0');
      fab.setAttribute?.('aria-hidden', hidden ? 'true' : 'false');
    } catch {}
    return hidden;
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
      syncFabOpeningVisibility();
      return;
    }
    const fab = h('button', {
      id: FAB_ID,
      type: 'button',
      'aria-label': BUTTON_LABEL,
      title: BUTTON_LABEL,
      onClick: () => togglePhone(),
    }, [
      h('span', { className: 'ks-p-fab-icon', 'aria-hidden': 'true', text: '📱' }),
      h('span', { className: 'ks-p-fab-label', text: BUTTON_LABEL }),
    ]);
    DOC.body.appendChild(fab);
    updateFabBadge();
    syncFabOpeningVisibility();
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
    uiState.portraitLightbox = null;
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
    if (appId !== 'contacts') {
      uiState.inspectContactId = '';
      uiState.portraitLightbox = null;
    }
    if (uiState.open) renderPhone();
    return { ok: true, activeApp: uiState.activeApp };
  }

  function setDesktopMode(mode) {
    if (mode !== 'free') {
      return { ok: false, error: '风车桌面已移除，当前统一使用自由桌面' };
    }
    wallpaperPrefs.desktopLayout.desktopMode = 'free';
    uiState.freeDragEditMode = false;
    uiState.draggingAppId = '';
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, desktopMode: 'free' };
  }

  function moveDesktopApp(appId, directionOrIndex) {
    if (!APP_CATALOG.some(a => a.id === appId)) return { ok: false, error: '无效应用 ID' };
    const order = normalizeAppOrder(wallpaperPrefs.desktopLayout.appOrder);
    const curIdx = order.indexOf(appId);
    if (curIdx < 0) return { ok: false, error: '未找到目标应用' };
    let targetIdx = curIdx;
    if (directionOrIndex === 'prev' || directionOrIndex === 'left' || directionOrIndex === 'up') {
      targetIdx = Math.max(0, curIdx - 1);
    } else if (directionOrIndex === 'next' || directionOrIndex === 'right' || directionOrIndex === 'down') {
      targetIdx = Math.min(order.length - 1, curIdx + 1);
    } else if (Number.isInteger(Number(directionOrIndex))) {
      targetIdx = clamp(Math.trunc(Number(directionOrIndex)), 0, order.length - 1);
    }
    if (targetIdx !== curIdx) {
      order.splice(curIdx, 1);
      order.splice(targetIdx, 0, appId);
    }
    wallpaperPrefs.desktopLayout.appOrder = order;
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, appId, index: targetIdx, appOrder: [...order] };
  }

  function resetDesktopLayout() {
    const def = defaultDesktopLayout();
    def.desktopMode = 'free';
    wallpaperPrefs.desktopLayout = def;
    uiState.desktopPage = 0;
    uiState.freeDragEditMode = false;
    uiState.draggingAppId = '';
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, desktopLayout: deepClone(wallpaperPrefs.desktopLayout) };
  }

  function setDesktopPage(page) {
    uiState.desktopPage = page === 1 ? 1 : 0;
    if (uiState.desktopPage === 1) wallpaperPrefs.desktopLayout.page2Enabled = true;
    wallpaperPrefs.desktopLayout.defaultPage = uiState.desktopPage;
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, desktopPage: uiState.desktopPage };
  }

  function setAppDesktopPage(appId, page) {
    if (!APP_CATALOG.some(a => a.id === appId)) return { ok: false, error: '无效应用 ID' };
    const nextPage = page === 1 ? 1 : 0;
    wallpaperPrefs.desktopLayout.appPages[appId] = nextPage;
    if (nextPage === 1) wallpaperPrefs.desktopLayout.page2Enabled = true;
    saveWallpaperPrefs();
    if (uiState.open) renderPhone();
    return { ok: true, appId, page: nextPage };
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
  function resetAllChatTransientState() {
    clearTransferHoldTimers();
    clearLongPressTimer();
    fallbackStatCache = null;
    openingLockedByEvent = false;
    resetWalletTransientUiState();
    uiState.openChatKey = '';
    uiState.inspectContactId = '';
    uiState.portraitLightbox = null;
    clearAllVariantLocks();
    uiState.dmSendingByChat = {};
    uiState.shouldScrollThreadToBottom = false;
    uiState.showGroupCreator = false;
    uiState.groupDraftName = '';
    uiState.groupSelectedIds.clear();
    uiState.showStickerPicker = false;
    uiState.showTransferDrawer = false;
    uiState.transferReview = null;
    uiState.showMemoryPanel = false;
    uiState.editingMemoryKey = '';
    uiState.msgContextMenu = null;
    uiState.showProactivePanel = false;
    uiState.proactiveContactSearch = '';
    uiState.contactFilter = 'world';
    uiState.contactSearch = '';
    uiState.showPostComposer = false;
    uiState.gachaPoolId = '';
    uiState.gachaSettling = false;
    uiState.lastGachaPulls = [];
    uiState.rateDraft = null;
    uiState.worldbookDigestPreview = '';
    inFlightActions.clear();
  }

  function removeTavernEventFallback(evt, fn) {
    try {
      const offFn = typeof eventRemoveListener === 'function'
        ? eventRemoveListener
        : (HOST.eventRemoveListener || globalThis.eventRemoveListener || liveContext()?.eventSource?.removeListener);
      if (typeof offFn === 'function') offFn(evt, fn);
    } catch {}
  }

  function registerPhoneButton() {
    try {
      const onEvt = typeof eventOn === 'function' ? eventOn : (HOST.eventOn || globalThis.eventOn);
      const getBtnEvt = typeof getButtonEvent === 'function' ? getButtonEvent : (HOST.getButtonEvent || globalThis.getButtonEvent);
      const onBtn = typeof eventOnButton === 'function' ? eventOnButton : (HOST.eventOnButton || globalThis.eventOnButton);
      const handler = () => togglePhone();
      if (typeof onEvt === 'function' && typeof getBtnEvt === 'function') {
        const evtName = getBtnEvt(BUTTON_LABEL);
        const d = onEvt(evtName, handler);
        if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
        else if (typeof d === 'function') disposers.push(d);
        else disposers.push(() => removeTavernEventFallback(evtName, handler));
      } else if (typeof onBtn === 'function') {
        const d = onBtn(BUTTON_LABEL, handler);
        if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
        else if (typeof d === 'function') disposers.push(d);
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
              wallet: 'wallet', 钱包: 'wallet', 账单: 'wallet', 资产: 'wallet', 换汇: 'wallet',
              forum: 'forum', 论坛: 'forum', 朋友圈: 'forum',
              bounty: 'bounty', 委托: 'bounty',
              gacha: 'gacha', 结缘: 'gacha', 跨界结缘: 'gacha', 抽卡: 'gacha',
              wallpaper: 'wallpaper', 壁纸: 'wallpaper',
              settings: 'settings', 设置: 'settings',
            };
            const targetApp = map[v] || 'home';
            if (HOST?.__KS_PHONE__ && typeof HOST.__KS_PHONE__.open === 'function') {
              HOST.__KS_PHONE__.open(targetApp);
            } else if (!isDestroyed) {
              openPhone(targetApp);
            }
            return '';
          },
          helpString: '打开或切换多世界便携通讯终端（消息/通讯录/钱包与账单/论坛/委托/跨界结缘/桌面/AI设置）',
        }));
      }
    } catch {}
  }

  function bindRuntimeEvents() {
    const ctxEvents = liveContext()?.event_types || null;
    const mvuEvents = (HOST.Mvu || globalThis.Mvu)?.events || null;
    const events = (typeof tavern_events !== 'undefined' ? tavern_events : null)
      || HOST.tavern_events
      || globalThis.tavern_events
      || ctxEvents
      || {
        CHAT_CHANGED: 'chat_id_changed',
        MESSAGE_RECEIVED: 'message_received',
        GENERATION_ENDED: 'generation_ended',
        MESSAGE_SWIPED: 'message_swiped',
        MESSAGE_DELETED: 'message_deleted',
        MESSAGE_EDITED: 'message_edited',
        MESSAGE_UPDATED: 'message_updated',
      };
    const onEvt = typeof eventOn === 'function' ? eventOn : (HOST.eventOn || globalThis.eventOn);
    const onOpeningLocked = () => {
      openingLockedByEvent = true;
      syncActiveContextReset();
      syncFabOpeningVisibility();
      emitUnreadIfChanged(true);
      if (uiState.open) renderPhone();
    };
    const onOpeningMounted = () => {
      if (getLiveStatData()?.元数据?.身份锁定 !== true) {
        openingLockedByEvent = false;
      }
      syncFabOpeningVisibility();
    };
    const onStateUpdated = () => {
      syncActiveContextReset();
      syncFabOpeningVisibility();
      emitUnreadIfChanged();
      if (uiState.open) renderPhone();
    };
    if (typeof onEvt === 'function' && events) {
      const boundNames = new Set();
      const bind = (evt, fn) => {
        if (!evt || boundNames.has(evt)) return;
        boundNames.add(evt);
        try {
          const d = onEvt(evt, fn);
          if (d && typeof d.stop === 'function') disposers.push(() => d.stop());
          else if (typeof d === 'function') disposers.push(d);
          else disposers.push(() => removeTavernEventFallback(evt, fn));
        } catch {}
      };
      bind(events.CHAT_CHANGED || 'chat_id_changed', () => {
        chatEpoch += 1;
        resetAllChatTransientState();
        phoneState = null;
        loadPhoneState();
        syncActiveContextReset();
        pruneStaleProactiveMessages();
        reconcileStoryTags();
        emitUnreadIfChanged(true);
        syncFabOpeningVisibility();
        scheduleBootTimer(() => syncFabOpeningVisibility(), 120);
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_RECEIVED, () => {
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      bind(events.GENERATION_ENDED, () => {
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_SWIPED, () => {
        pruneStaleProactiveMessages();
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_DELETED || 'message_deleted', () => {
        pruneStaleProactiveMessages();
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_EDITED || 'message_edited', () => {
        pruneStaleProactiveMessages();
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      bind(events.MESSAGE_UPDATED || ctxEvents?.MESSAGE_UPDATED || 'message_updated', () => {
        reconcileStoryTags();
        syncFabOpeningVisibility();
        if (uiState.open) renderPhone();
      });
      const onMvuVars = () => {
        syncActiveContextReset();
        syncFabOpeningVisibility();
        emitUnreadIfChanged();
        if (uiState.open) renderPhone();
      };
      [
        mvuEvents?.VARIABLE_INITIALIZED,
        mvuEvents?.VARIABLE_UPDATE_ENDED,
        events.VARIABLE_INITIALIZED,
        events.VARIABLE_UPDATE_ENDED,
        'VARIABLE_INITIALIZED',
        'VARIABLE_UPDATE_ENDED',
        'mvu_variable_initialized',
        'mvu_variable_update_ended',
      ].forEach(ev => bind(ev, onMvuVars));
      bind('ks:opening-locked', onOpeningLocked);
      bind('ks:opening-mounted', onOpeningMounted);
    }

    const onSafeModeExternal = e => {
      if (isDestroyed || syncingSafeModeFlag) return;
      const detail = e?.detail && typeof e.detail === 'object' ? e.detail : null;
      if (detail?.source === 'phone') return;
      const nextVal = detail && ('safeMode' in detail || 'enabled' in detail)
        ? Boolean(detail.safeMode ?? detail.enabled)
        : readSafeMode();
      setSafeMode(nextVal, { fromExternal: true });
    };
    const onVariantExternal = e => {
      if (isDestroyed) return;
      const detail = e?.detail && typeof e.detail === 'object' ? e.detail : null;
      if (!detail || detail.source === 'phone') return;
      const cid = safeText(detail.charId || detail.roleId).trim();
      if (!cid) return;
      const fName = safeText(detail.formName || detail.form || '').trim();
      const nextVid = extractVariantId(detail.variantId || detail.variant);
      if (detail.resetAuto || detail.manual === false || !nextVid) {
        clearCharVariantLocks(cid);
      } else {
        const safeForm = resolveSafeFormForMedia(cid, fName, getLiveStatData());
        variantLockMap[makeVariantLockKey(cid, safeForm)] = nextVid;
      }
      syncOpenLightboxToSafeCatalog();
      if (uiState.open) renderPhone();
    };
    const onStorageSync = e => {
      if (isDestroyed) return;
      if (e && e.key && e.key !== LS_SAFE_MODE_KEY) return;
      setSafeMode(readSafeMode(), { fromExternal: true });
    };
    const onWorldbookShardsChanged = () => {
      if (isDestroyed) return;
      if (uiState.open) renderPhone();
    };

    const onKeyDown = e => {
      if (!uiState.open) return;
      if (e?.key === 'Escape') {
        try { e.preventDefault?.(); } catch {}
        if (uiState.portraitLightbox) {
          uiState.portraitLightbox = null;
          renderPhone();
        } else if (uiState.openChatKey) {
          uiState.openChatKey = '';
          renderPhone();
        } else if (uiState.activeApp !== 'home') {
          switchApp('home');
        } else {
          closePhone();
        }
      } else if ((e?.key === 'ArrowLeft' || e?.key === 'ArrowRight') && uiState.portraitLightbox?.charId) {
        const lb = uiState.portraitLightbox;
        const info = resolveActiveContactVariant(lb.charId, lb.formName || '', getLiveStatData());
        if (info.catalog.length >= 2) {
          try { e.preventDefault?.(); } catch {}
          const curIdx = Math.max(0, info.catalog.findIndex(v => v.id === lb.activeVariantId));
          const delta = e.key === 'ArrowLeft' ? -1 : 1;
          const nextIdx = (curIdx + delta + info.catalog.length) % info.catalog.length;
          selectContactVariant(lb.charId, lb.formName || '', info.catalog[nextIdx].id, { stat: getLiveStatData() });
        }
      }
    };
    if (DOC && typeof DOC.addEventListener === 'function') {
      DOC.addEventListener('keydown', onKeyDown);
      DOC.addEventListener('ks:opening-locked', onOpeningLocked);
      DOC.addEventListener('ks:opening-mounted', onOpeningMounted);
      const bindVariantEventsOnDoc = Boolean(DOC !== HOST.document);
      if (bindVariantEventsOnDoc) {
        DOC.addEventListener('ks:safe-mode-changed', onSafeModeExternal);
        DOC.addEventListener('ks:safe-mode', onSafeModeExternal);
        DOC.addEventListener('ks:variant-changed', onVariantExternal);
        DOC.addEventListener('ks:portrait-variant-changed', onVariantExternal);
      }
      disposers.push(() => {
        try {
          DOC.removeEventListener('keydown', onKeyDown);
          DOC.removeEventListener('ks:opening-locked', onOpeningLocked);
          DOC.removeEventListener('ks:opening-mounted', onOpeningMounted);
          if (bindVariantEventsOnDoc) {
            DOC.removeEventListener('ks:safe-mode-changed', onSafeModeExternal);
            DOC.removeEventListener('ks:safe-mode', onSafeModeExternal);
            DOC.removeEventListener('ks:variant-changed', onVariantExternal);
            DOC.removeEventListener('ks:portrait-variant-changed', onVariantExternal);
          }
        } catch {}
      });
    }

    if (HOST && typeof HOST.addEventListener === 'function') {
      HOST.addEventListener('ks:state-updated', onStateUpdated);
      HOST.addEventListener('ks:form-changed', onStateUpdated);
      HOST.addEventListener('ks:worldbook-shards-changed', onWorldbookShardsChanged);
      HOST.addEventListener('ks:opening-locked', onOpeningLocked);
      HOST.addEventListener('ks:opening-mounted', onOpeningMounted);
      HOST.addEventListener('ks:safe-mode-changed', onSafeModeExternal);
      HOST.addEventListener('ks:safe-mode', onSafeModeExternal);
      HOST.addEventListener('ks:variant-changed', onVariantExternal);
      HOST.addEventListener('ks:portrait-variant-changed', onVariantExternal);
      HOST.addEventListener('storage', onStorageSync);
      disposers.push(() => {
        try {
          HOST.removeEventListener('ks:state-updated', onStateUpdated);
          HOST.removeEventListener('ks:form-changed', onStateUpdated);
          HOST.removeEventListener('ks:worldbook-shards-changed', onWorldbookShardsChanged);
          HOST.removeEventListener('ks:opening-locked', onOpeningLocked);
          HOST.removeEventListener('ks:opening-mounted', onOpeningMounted);
          HOST.removeEventListener('ks:safe-mode-changed', onSafeModeExternal);
          HOST.removeEventListener('ks:safe-mode', onSafeModeExternal);
          HOST.removeEventListener('ks:variant-changed', onVariantExternal);
          HOST.removeEventListener('ks:portrait-variant-changed', onVariantExternal);
          HOST.removeEventListener('storage', onStorageSync);
        } catch {}
      });
    }

    try {
      const MO = HOST.MutationObserver || globalThis.MutationObserver;
      const obsTarget = DOC?.getElementById?.('chat') || DOC?.body;
      if (typeof MO === 'function' && obsTarget) {
        const observer = new MO(mutations => {
          if (isDestroyed) return;
          if (Array.isArray(mutations) && mutations.every(m => m?.target?.id === FAB_ID)) return;
          syncFabOpeningVisibility();
        });
        observer.observe(obsTarget, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'data-ks-locked'],
        });
        disposers.push(() => { try { observer.disconnect(); } catch {} });
      }
    } catch {}

    const bindUnload = target => {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('pagehide', destroy);
      target.addEventListener('unload', destroy);
      disposers.push(() => {
        try {
          target.removeEventListener('pagehide', destroy);
          target.removeEventListener('unload', destroy);
        } catch {}
      });
    };
    if (typeof window !== 'undefined') bindUnload(window);
    if (HOST && (typeof window === 'undefined' || HOST !== window)) bindUnload(HOST);
  }

  let isDestroyed = false;
  let phonePublicApi = null;

  function destroy() {
    if (isDestroyed) return;
    isDestroyed = true;
    chatEpoch += 1;
    lastTrackedContextKey = '';
    resetAllChatTransientState();
    uiState.open = false;

    flushRenderMediaCleanups();
    const clearLlmT = typeof clearTimeout === 'function' ? clearTimeout : hostClearTimeout;
    activeLlmTimers.forEach(t => { try { clearLlmT(t); } catch {} });
    activeLlmTimers.clear();
    if (toastTimer) {
      hostClearTimeout(toastTimer);
      toastTimer = null;
    }
    bootTimers.forEach(id => { hostClearTimeout(id); });
    bootTimers.clear();
    while (disposers.length) {
      try { disposers.pop()?.(); } catch {}
    }

    uninstallFetchToolUnwrapBridge();
    closeVisualDb();

    try {
      if (typeof releaseKsMvuHostBridge === 'function') releaseKsMvuHostBridge(HOST);
      else if (mvuBridge && typeof mvuBridge.release === 'function') mvuBridge.release();
    } catch {}

    try {
      if (HOST && (!phonePublicApi || HOST.__KS_PHONE__ === phonePublicApi)) {
        delete HOST.__KS_PHONE__;
      }
    } catch {}

    try { removeEl(DOC?.getElementById?.(OVERLAY_ID)); } catch {}
    try { removeEl(DOC?.getElementById?.(FAB_ID)); } catch {}
    try { removeEl(DOC?.getElementById?.(STYLE_ID)); } catch {}
    purgeStalePhoneRegistryListeners();
  }

  // One-shot authoritative KS_REGISTRY readiness handshake (handles arbitrary script boot order & cloud hot-reload)
  const REGISTRY_LISTENER_OWNER = 'ks-phone';
  let registryListenerConsumed = false;
  function purgeStalePhoneRegistryListeners() {
    try {
      const q = HOST?.__KS_REGISTRY_LISTENERS__;
      if (!Array.isArray(q)) return;
      for (let i = q.length - 1; i >= 0; i--) {
        if (q[i] && q[i].__ksRegistryListenerOwner === REGISTRY_LISTENER_OWNER) {
          q.splice(i, 1);
        }
      }
    } catch {}
  }

  function registerAuthoritativeRegistryListener() {
    purgeStalePhoneRegistryListeners();
    if (hasAuthoritativeRegistry()) {
      registryListenerConsumed = true;
      return false;
    }
    const removeSelf = fn => {
      try {
        const q = HOST?.__KS_REGISTRY_LISTENERS__;
        if (!Array.isArray(q)) return;
        const idx = q.indexOf(fn);
        if (idx >= 0) q.splice(idx, 1);
      } catch {}
    };
    const onRegistryReady = reg => {
      if (isDestroyed || registryListenerConsumed) {
        removeSelf(onRegistryReady);
        return;
      }
      if (reg && !isAuthoritativeRegistry(reg) && !hasAuthoritativeRegistry()) return;
      registryListenerConsumed = true;
      removeSelf(onRegistryReady);
      fallbackStatCache = null;
      uiState.gachaPoolId = '';
      uiState.rateDraft = null;
      try {
        const wId = getActiveWorkId();
        if (phoneState) {
          const { starterPosts } = getRegistryForumData(wId, false);
          const existingIds = new Set((phoneState.forum?.posts || []).map(p => p.id));
          starterPosts.forEach(p => {
            if (p?.id && !existingIds.has(p.id)) phoneState.forum.posts.push(p);
          });
          seedWorldBounties(wId);
        }
      } catch {}
      reconcileStoryTags();
      emitUnreadIfChanged(true);
      syncFabOpeningVisibility();
      if (uiState.open) renderPhone();
    };
    onRegistryReady.__ksRegistryListenerOwner = REGISTRY_LISTENER_OWNER;
    try {
      if (!Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
        HOST.__KS_REGISTRY_LISTENERS__ = [];
      }
      if (!HOST.__KS_REGISTRY_LISTENERS__.includes(onRegistryReady)) {
        HOST.__KS_REGISTRY_LISTENERS__.push(onRegistryReady);
      }
      disposers.push(() => {
        registryListenerConsumed = true;
        removeSelf(onRegistryReady);
      });
      return true;
    } catch {
      return false;
    }
  }

  // Bootstrap
  installFetchToolUnwrapBridge();
  loadPhoneState();
  syncActiveContextReset();
  reconcileStoryTags();
  registerPhoneButton();
  registerPhoneSlashCommand();
  bindRuntimeEvents();
  mountFab();
  emitUnreadIfChanged(true);
  registerAuthoritativeRegistryListener();
  scheduleBootTimer(() => syncFabOpeningVisibility(), 180);
  scheduleBootTimer(() => syncFabOpeningVisibility(), 700);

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
  phonePublicApi = {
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
        version: VERSION,
        open: uiState.open,
        activeApp: uiState.activeApp,
        walletTab: uiState.walletTab,
        desktopPage: uiState.desktopPage,
        desktopMode: 'free',
        desktopLayout: deepClone(wallpaperPrefs.desktopLayout),
        terminalTitle: getTerminalTitle(),
        crossWorldEnabled: isCrossWorldPoolEnabled(),
        llmMode: normalizeLlmMode(phoneSettings.llmMode) || 'raw_main',
        unreadCount: getUnreadCount(),
        rateDraft: uiState.rateDraft ? { ...uiState.rateDraft } : null,
        gachaSettling: Boolean(uiState.gachaSettling),
      };
    },
    reloadState: () => {
      phoneSettings = loadSettings();
      wallpaperPrefs = loadWallpaperPrefs();
      loadPhoneState();
      if (uiState.open) renderPhone();
      return HOST.__KS_PHONE__.getState();
    },
    // App 1: Messages, Hold-to-Transfer, Memory & Proactive
    sendMessage,
    sendSticker,
    createGroupChat,
    setThreadDraft,
    setThreadMemory,
    rememberMessage,
    deleteMessage,
    getThreadMemories,
    editThreadMemory,
    deleteThreadMemory,
    setAutoMemoryPaused,
    clearThreadMemories,
    sendTransfer,
    openTransferReview,
    startTransferHold,
    cancelTransferHold,
    confirmTransferNow,
    acceptTransfer,
    refundTransfer,
    settleTransfer,
    autoSettleEscrowFromReply,
    getUnlockedFormsForChar,
    triggerProactiveMessage,
    getProactiveSettings,
    getProactiveSettingsContacts,
    saveProactiveSettings,
    evaluateProactiveEligibility,
    pruneStaleProactiveMessages,
    syncThreadToStory,
    pushPhoneSyncToStory,
    getUnreadCount,
    getStickers: () => BUILTIN_STICKERS,
    // App 2: Contacts & Worldline Exclusion
    getContacts: () => getMergedContacts(),
    getExcludedCharacterIds,
    // App 8: Wallet, Bidirectional Exchange, Assets Settlement, Ledger Filter & Quick Gift
    getWalletAppTitle,
    getWalletSummary,
    getGiftTargetContacts,
    sanitizeGiftTargetSubLabel,
    previewCurrencyExchange: previewPhoneCurrencyExchange,
    exchangeCurrencies,
    cashoutLegacyStandardCredit,
    toggleAssetStatus,
    settleDueAssetIncomes,
    getFilteredLedgerEntries,
    giftInventoryItemToRole,
    // App 3: Forum & Moments
    getForumPosts,
    getMoments,
    createForumPost,
    createMoment,
    likeForumItem,
    commentForumItem,
    // App 4: Bounty
    getBounties,
    acceptBounty,
    claimBountyReward,
    // App 5: Cross-World Gacha (Reverse Pool + Sleep Toggle + Wish-Track + Shared Pity + 4 Arrival Modes)
    getGachaPools: workId => getRegistryGachaPools(workId),
    getActiveCrossWorldPools,
    hasAuthoritativeRegistry,
    isCrossWorldPoolEnabled,
    setCrossWorldPoolEnabled,
    getGachaRates,
    saveGachaRates,
    resetGachaRates,
    resetGachaRateForm,
    setSharedPityEnabled,
    setWishTarget,
    computeNextPullOdds,
    performGachaPull,
    deployCrossWorldCharacter,
    deployGachaCharacter,
    // App 6: Wallpaper & Dual Desktop (Free-Drag)
    getTerminalTitle,
    getWallpapers: () => WALLPAPER_PRESETS,
    setWallpaper,
    setDesktopMode,
    moveDesktopApp,
    resetDesktopLayout,
    setDesktopPage,
    setAppDesktopPage,
    // App 7: Settings (4-Mode LLM) & Worldbook Digest
    getSettings: getPublicSettings,
    saveSettings,
    setLlmMode,
    listAvailablePresets,
    getActiveWorldbookDigest,
    exportBackupJson,
    resetPhoneState,
    reconcileStoryTags,
    // Sanitizers, Media & Lifecycle
    isOpeningPreLockActive,
    syncFabOpeningVisibility,
    sanitizeImageUrl,
    sanitizePortraitUrl,
    resolvePortraitKind,
    resolveDualDomainAvatarUrl,
    resolveDualDomainPortraitUrl,
    resolveDualDomainWidePortraitUrl,
    getPreferredLightboxVariant,
    getSafeMode: readSafeMode,
    setSafeMode,
    toggleSafeMode,
    getSafeVariantCatalog,
    resolveActiveContactVariant,
    selectContactVariant,
    toggleContactVariantMask,
    resolveChatId,
    sanitizeApiEndpoint,
    destroy,
  };
  HOST.__KS_PHONE__ = phonePublicApi;
})().catch(error => {
  console.error('[KinderSurprise] Phone terminal bootstrap failed', error);
});
