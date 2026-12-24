// KinderSurprise 统一非阻塞 MVU Host Bridge（D-04 根治模块）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

export const KS_MVU_BRIDGE_VERSION = '1.2.1';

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

export function installKsMvuHostBridge(hostRef, options = {}) {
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

export function releaseKsMvuHostBridge(hostRef) {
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

export function enqueueKsMvuMutation(fn, hostRef) {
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

export function uninstallKsMvuHostBridge(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__;
  if (bridge && typeof bridge.uninstall === 'function') {
    bridge.uninstall();
    return true;
  }
  return false;
}

export function getMvuDataSafe(opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.getMvuDataSafe(opts);
}

export function replaceMvuDataSafe(data, opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.replaceMvuDataSafe(data, opts);
}

export function flushChatSave(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.flushChatSave();
}
