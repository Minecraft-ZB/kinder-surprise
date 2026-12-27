// KinderSurprise 云端世界书分片动态挂载与同步引擎（v0.4.1 方案 A 第二期）
// 兼容 Node >=22 ESM 直接导入与构建期 stripExportKeywords() 剥离内联（零第三方依赖、纯 DOM 模态确认）。

export const KS_CLOUD_WB_VERSION = '0.4.5';

const _ksCwbDefaultStampUid = 16;
const _ksCwbDefaultStampComment = '[系统]云端世界书分片印章';
const _ksCwbDeferPrefix = 'ks_cloud_wb_defer::';
const _ksCwbManifestCacheTtlMs = 5000;
const _ksCwbCardSwitchedCode = 'KS_CLOUD_WB_CARD_SWITCHED';

function _ksCwbNextUpgradeId() {
  return `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function _ksCwbSafeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function _ksCwbIsPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function _ksCwbClone(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {
    // fallback below
  }
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return Array.isArray(value) ? value.slice() : { ...value };
  }
}

function _ksCwbResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // ignore cross-origin access
    }
    return window;
  }
  return globalThis;
}

function _ksCwbGetStContext(H) {
  try {
    const ctx = H?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  try {
    const ctx = H?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  try {
    const ctx = globalThis?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  return null;
}

function _ksCwbGetLocalStorage(H) {
  try {
    if (H?.localStorage && typeof H.localStorage.getItem === 'function') return H.localStorage;
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.getItem === 'function') {
      return localStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

function _ksCwbToast(H, type, msg) {
  try {
    const t = H?.toastr || globalThis?.toastr;
    if (t && typeof t[type] === 'function') {
      t[type](msg, 'KinderSurprise 世界书同步');
    }
  } catch {
    // ignore
  }
}

function _ksCwbResolveWbApi(H, overrideApi) {
  const custom = _ksCwbIsPlainObject(overrideApi) ? overrideApi : {};
  const thHost = _ksCwbIsPlainObject(H?.TavernHelper) ? H.TavernHelper : {};
  const thGlobal = _ksCwbIsPlainObject(globalThis?.TavernHelper) ? globalThis.TavernHelper : {};
  const pick = (name) => {
    if (typeof custom[name] === 'function') return custom[name].bind(custom);
    if (typeof thHost[name] === 'function') return thHost[name].bind(thHost);
    if (typeof H?.[name] === 'function') return H[name].bind(H);
    if (typeof thGlobal[name] === 'function') return thGlobal[name].bind(thGlobal);
    if (typeof globalThis?.[name] === 'function') return globalThis[name].bind(globalThis);
    return null;
  };
  return {
    getCharWorldbookNames: pick('getCharWorldbookNames'),
    getWorldbookNames: pick('getWorldbookNames'),
    getWorldbook: pick('getWorldbook'),
    updateWorldbookWith: pick('updateWorldbookWith'),
    replaceWorldbook: pick('replaceWorldbook'),
    createOrReplaceWorldbook: pick('createOrReplaceWorldbook'),
    rebindCharWorldbooks: pick('rebindCharWorldbooks'),
    getCharData: pick('getCharData'),
    getVariables: pick('getVariables'),
  };
}

function _ksCwbEntryList(raw) {
  if (Array.isArray(raw)) return raw;
  if (_ksCwbIsPlainObject(raw)) {
    if (Array.isArray(raw.entries)) return raw.entries;
    if (_ksCwbIsPlainObject(raw.entries)) return Object.values(raw.entries);
    return Object.values(raw);
  }
  return [];
}

function _ksCwbEntryUid(entry) {
  if (!entry || typeof entry !== 'object') return NaN;
  const n = Number(entry.uid ?? entry.id);
  return Number.isFinite(n) ? n : NaN;
}

function _ksCwbEntryEnabled(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (typeof entry.enabled === 'boolean') return entry.enabled;
  if (typeof entry.disable === 'boolean') return !entry.disable;
  return true;
}

function _ksCwbEntryKeys(entry) {
  if (!entry || typeof entry !== 'object') return [];
  if (Array.isArray(entry.strategy?.keys)) return entry.strategy.keys.map((k) => String(k ?? ''));
  if (Array.isArray(entry.keys)) return entry.keys.map((k) => String(k ?? ''));
  if (Array.isArray(entry.key)) return entry.key.map((k) => String(k ?? ''));
  return [];
}

function _ksCwbSortPlainObject(obj) {
  if (!_ksCwbIsPlainObject(obj)) return {};
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    out[k] = _ksCwbIsPlainObject(v) ? _ksCwbSortPlainObject(v) : _ksCwbClone(v);
  }
  return out;
}

function _ksCwbReadRawStampObj(entries, stampUid, stampComment) {
  const list = _ksCwbEntryList(entries);
  const target = list.find((item) => {
    if (!item || typeof item !== 'object') return false;
    const uid = _ksCwbEntryUid(item);
    const label = _ksCwbSafeText(item.name ?? item.comment).trim();
    return uid === stampUid || label === stampComment;
  });
  if (!target || typeof target.content !== 'string' || !target.content.trim()) return null;
  try {
    const parsed = JSON.parse(target.content.trim());
    return _ksCwbIsPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function _ksCwbResolveCodec(optionsCodec) {
  const c = _ksCwbIsPlainObject(optionsCodec) ? optionsCodec : {};
  const stampUid = typeof c.KS_CLOUD_WB_STAMP_UID === 'number'
    ? c.KS_CLOUD_WB_STAMP_UID
    : (typeof KS_CLOUD_WB_STAMP_UID === 'number' ? KS_CLOUD_WB_STAMP_UID : _ksCwbDefaultStampUid);
  const stampComment = typeof c.KS_CLOUD_WB_STAMP_COMMENT === 'string'
    ? c.KS_CLOUD_WB_STAMP_COMMENT
    : (typeof KS_CLOUD_WB_STAMP_COMMENT === 'string' ? KS_CLOUD_WB_STAMP_COMMENT : _ksCwbDefaultStampComment);

  const fallbackBuildPayload = ({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) => ({
    schemaVersion: 1,
    cardVersion: _ksCwbSafeText(cardVersion).trim(),
    mode: 'cloud-sharded',
    coreSha256: _ksCwbSafeText(coreSha256).trim().toLowerCase(),
    mountedWorlds: _ksCwbSortPlainObject(mountedWorlds),
  });

  const buildPayload = typeof c.buildCloudStampPayload === 'function'
    ? c.buildCloudStampPayload
    : (typeof buildCloudStampPayload === 'function' ? buildCloudStampPayload : fallbackBuildPayload);

  const fallbackCreateThStamp = ({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) => ({
    uid: stampUid,
    name: stampComment,
    enabled: false,
    strategy: {
      type: 'selective',
      keys: [],
      keys_secondary: { logic: 'and_any', keys: [] },
      scan_depth: 'same_as_global',
    },
    position: {
      type: 'after_character_definition',
      role: 'system',
      depth: 4,
      order: 99999,
    },
    content: JSON.stringify(buildPayload({ cardVersion, coreSha256, mountedWorlds })),
    probability: 100,
    recursion: {
      prevent_incoming: true,
      prevent_outgoing: true,
      delay_until: null,
    },
    effect: {
      sticky: null,
      cooldown: null,
      delay: null,
    },
    addMemo: true,
    caseSensitive: null,
    matchWholeWords: null,
    useGroupScoring: false,
    group: '',
    groupOverride: false,
    groupWeight: 100,
    automationId: '',
    ignoreBudget: false,
    outletName: '',
    triggers: [],
    matchPersonaDescription: false,
    matchCharacterDescription: false,
    matchCharacterPersonality: false,
    matchCharacterDepthPrompt: false,
    matchScenario: false,
    matchCreatorNotes: false,
    characterFilter: { isExclude: false, names: [], tags: [] },
  });

  const createThStamp = typeof c.createTavernHelperCloudStampEntry === 'function'
    ? c.createTavernHelperCloudStampEntry
    : (typeof createTavernHelperCloudStampEntry === 'function'
      ? createTavernHelperCloudStampEntry
      : fallbackCreateThStamp);

  const fallbackParseStamp = (entryOrEntries) => {
    let target = null;
    if (Array.isArray(entryOrEntries)) {
      target = entryOrEntries.find((item) => {
        if (!item || typeof item !== 'object') return false;
        const uid = _ksCwbEntryUid(item);
        const label = _ksCwbSafeText(item.name ?? item.comment).trim();
        return uid === stampUid || label === stampComment;
      }) || null;
    } else if (_ksCwbIsPlainObject(entryOrEntries)) {
      target = entryOrEntries;
    }
    if (!target || typeof target.content !== 'string' || !target.content.trim()) return null;
    try {
      const parsed = JSON.parse(target.content.trim());
      if (!_ksCwbIsPlainObject(parsed)) return null;
      if (parsed.schemaVersion !== 1 || parsed.mode !== 'cloud-sharded') return null;
      return {
        schemaVersion: 1,
        cardVersion: _ksCwbSafeText(parsed.cardVersion).trim(),
        mode: 'cloud-sharded',
        coreSha256: _ksCwbSafeText(parsed.coreSha256).trim().toLowerCase(),
        mountedWorlds: _ksCwbIsPlainObject(parsed.mountedWorlds) ? { ...parsed.mountedWorlds } : {},
        ...(parsed.legacy === true ? { legacy: true } : {}),
      };
    } catch {
      return null;
    }
  };

  const parseStamp = typeof c.parseCloudStampEntry === 'function'
    ? c.parseCloudStampEntry
    : (typeof parseCloudStampEntry === 'function' ? parseCloudStampEntry : fallbackParseStamp);

  return {
    stampUid,
    stampComment,
    buildPayload,
    createThStamp,
    parseStamp,
  };
}

function _ksCwbIsKinderSurpriseCard(info, expectedWorldbookName) {
  if (!info.hasIdentity) return true;
  const hay = [
    info.name,
    info.avatar,
    info.bookName,
    ...(Array.isArray(info.tags) ? info.tags : []),
  ]
    .map((x) => _ksCwbSafeText(x).trim())
    .filter(Boolean)
    .join(' ');
  if (/kindersurprise|kinder-surprise|多世界冒险/i.test(hay)) return true;
  if (expectedWorldbookName && info.bookName && info.bookName === expectedWorldbookName) return true;
  if (info.hasKsScript) return true;
  return false;
}

function _ksCwbCaptureCardIdentity(H, wbApi, expectedWorldbookName) {
  const ctx = _ksCwbGetStContext(H);
  let chid = null;
  if (ctx && ctx.characterId !== undefined && ctx.characterId !== null && ctx.characterId !== '') {
    chid = String(ctx.characterId);
  } else if (H && H.this_chid !== undefined && H.this_chid !== null && H.this_chid !== '') {
    chid = String(H.this_chid);
  }
  const charList = Array.isArray(ctx?.characters) ? ctx.characters : null;
  const chFromCtx = (charList && chid !== null)
    ? (charList[Number(chid)] || charList[chid] || null)
    : null;
  let charData = null;
  try {
    charData = typeof wbApi?.getCharData === 'function' ? wbApi.getCharData('current') : null;
  } catch {
    charData = null;
  }
  const name = _ksCwbSafeText(
    charData?.name || charData?.data?.name || chFromCtx?.name || chFromCtx?.data?.name || ctx?.name2 || '',
  ).trim();
  const avatar = _ksCwbSafeText(charData?.avatar || chFromCtx?.avatar || '').trim();
  const bookName = _ksCwbSafeText(
    charData?.data?.extensions?.world
    || charData?.data?.character_book?.name
    || chFromCtx?.data?.extensions?.world
    || chFromCtx?.data?.character_book?.name
    || '',
  ).trim();
  const tags = Array.isArray(charData?.data?.tags)
    ? charData.data.tags
    : (Array.isArray(chFromCtx?.data?.tags) ? chFromCtx.data.tags : []);
  const thExt = charData?.data?.extensions?.tavern_helper || chFromCtx?.data?.extensions?.tavern_helper;
  const scriptsList = Array.isArray(thExt?.scripts) ? thExt.scripts : [];
  const hasKsScript = scriptsList.some((s) => /KS_Opening|KS_Console|KS_Phone/i.test(_ksCwbSafeText(s?.name)));
  const hasIdentity = Boolean(chid !== null || name || avatar || bookName || hasKsScript);
  const info = { chid, name, avatar, bookName, tags, hasKsScript, hasIdentity };
  info.isKinderSurprise = _ksCwbIsKinderSurpriseCard(info, expectedWorldbookName);
  return info;
}

function _ksCwbIsSameCardLock(before, after) {
  if (!before || !after) return false;
  if (after.hasIdentity && !after.isKinderSurprise) return false;
  if (before.hasIdentity && !after.hasIdentity) return false;
  if (before.chid !== null && after.chid !== null && before.chid !== after.chid) return false;
  if (before.name && after.name && before.name !== after.name) return false;
  if (before.avatar && after.avatar && before.avatar !== after.avatar) return false;
  return true;
}

function _ksCwbMakeCardSwitchedError() {
  const err = new Error('检测到角色卡已切换，已中止云端世界书写入');
  err.code = _ksCwbCardSwitchedCode;
  return err;
}

function _ksCwbShowDomUpgradeModal(H, { wbName, dirtyEntries, candidates }) {
  const doc = H?.document || (typeof document !== 'undefined' ? document : null);
  if (!doc || !doc.body || typeof doc.createElement !== 'function') {
    return Promise.resolve('defer');
  }
  return new Promise((resolve) => {
    const existing = doc.getElementById?.('ks-cloud-wb-upgrade-modal');
    if (existing && existing.parentNode) {
      try {
        existing.parentNode.removeChild(existing);
      } catch {
        // ignore
      }
    }

    const overlay = doc.createElement('div');
    overlay.id = 'ks-cloud-wb-upgrade-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '云端世界书更新确认');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483000',
      'background:rgba(4,8,18,0.74)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
      'box-sizing:border-box',
    ].join(';');

    const card = doc.createElement('div');
    card.style.cssText = [
      'width:min(460px,100%)',
      'max-height:85vh',
      'overflow:auto',
      'background:#0f172a',
      'color:#e2e8f0',
      'border:1px solid rgba(94,234,212,0.36)',
      'border-radius:14px',
      'padding:18px 20px',
      'box-shadow:0 18px 48px rgba(0,0,0,0.55)',
      'font-family:system-ui,-apple-system,sans-serif',
      'font-size:13px',
      'line-height:1.55',
    ].join(';');

    const title = doc.createElement('div');
    title.textContent = '发现云端世界书更新（检测到手工修改词条）';
    title.style.cssText = 'font-size:15px;font-weight:700;color:#67e8f9;margin-bottom:8px;';

    const desc = doc.createElement('div');
    const shardLabels = candidates.map((c) => c.label).join('、');
    desc.textContent = `主世界书「${wbName}」的 ${shardLabels} 有新版可同步，其中检测到 ${dirtyEntries.length} 条官方词条的正文或关键词曾被手工修改。立即更新将覆写这些官方词条（您自建的非官方词条与各词条当前的启用状态均会完整保留），建议先导出备份。`;
    desc.style.cssText = 'color:#cbd5e1;margin-bottom:10px;';

    const list = doc.createElement('ul');
    list.style.cssText = 'margin:0 0 14px 18px;padding:0;color:#fde68a;font-size:12px;';
    dirtyEntries.slice(0, 8).forEach((item) => {
      const li = doc.createElement('li');
      li.textContent = `[UID ${item.uid}] ${item.name || '(未命名条目)'}`;
      list.appendChild(li);
    });
    if (dirtyEntries.length > 8) {
      const more = doc.createElement('li');
      more.textContent = `……以及另外 ${dirtyEntries.length - 8} 条已修改的官方词条`;
      list.appendChild(more);
    }

    const actions = doc.createElement('div');
    actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;margin-top:8px;';

    const deferBtn = doc.createElement('button');
    deferBtn.type = 'button';
    deferBtn.textContent = '暂不更新';
    deferBtn.dataset.ksCloudWbAction = 'defer';
    deferBtn.style.cssText = 'padding:7px 14px;border-radius:8px;border:1px solid rgba(148,163,184,0.4);background:#1e293b;color:#e2e8f0;cursor:pointer;font-size:13px;';

    const updateBtn = doc.createElement('button');
    updateBtn.type = 'button';
    updateBtn.textContent = '立即更新';
    updateBtn.dataset.ksCloudWbAction = 'update';
    updateBtn.style.cssText = 'padding:7px 14px;border-radius:8px;border:1px solid rgba(94,234,212,0.5);background:#0f766e;color:#f0fdfa;cursor:pointer;font-weight:600;font-size:13px;';

    let settled = false;
    const finish = (choice) => {
      if (settled) return;
      settled = true;
      try {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      } catch {
        // ignore
      }
      resolve(choice);
    };

    deferBtn.addEventListener('click', () => finish('defer'));
    updateBtn.addEventListener('click', () => finish('update'));
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) finish('defer');
    });

    actions.appendChild(deferBtn);
    actions.appendChild(updateBtn);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(list);
    card.appendChild(actions);
    overlay.appendChild(card);
    doc.body.appendChild(overlay);
  });
}

export function initCloudWorldbookMounter(options = {}) {
  const opts = _ksCwbIsPlainObject(options) ? options : {};
  const H = _ksCwbResolveHost(opts.host);
  const codec = _ksCwbResolveCodec(opts.codec);
  const isOfflineBuild = Boolean(opts.isOfflineBuild === true);

  if (H.__KS_CLOUD_WB__ && typeof H.__KS_CLOUD_WB__.destroy === 'function') {
    try {
      H.__KS_CLOUD_WB__.destroy();
    } catch {
      // ignore cleanup error from previous instance
    }
  }

  let destroyed = false;
  let mutationChain = Promise.resolve();
  let cachedManifestMem = { manifest: null, source: '', version: '', at: 0 };

  const statusSnapshot = {
    mode: isOfflineBuild ? 'offline' : 'cloud',
    cloudMode: !isOfflineBuild,
    wbName: '',
    cardVersion: KS_CLOUD_WB_VERSION,
    coreSha256: '',
    mountedWorlds: {},
    mountedWorldIds: [],
    customEntryCount: 0,
    hasPendingUpdate: false,
    pendingModules: [],
    pendingReason: '',
    lastCheckedAt: 0,
    lastError: '',
  };

  function getRegistry() {
    if (typeof opts.getRegistry === 'function') {
      try {
        const reg = opts.getRegistry();
        if (_ksCwbIsPlainObject(reg)) return reg;
      } catch {
        // ignore
      }
    }
    if (_ksCwbIsPlainObject(H?.__KS_REGISTRY__)) return H.__KS_REGISTRY__;
    if (_ksCwbIsPlainObject(globalThis?.__KS_REGISTRY__)) return globalThis.__KS_REGISTRY__;
    return null;
  }

  function getDefaultWorldbookName() {
    const reg = getRegistry();
    return _ksCwbSafeText(reg?.meta?.worldbookName, 'KinderSurprise').trim() || 'KinderSurprise';
  }

  function getWorldDisplayName(worldId) {
    const reg = getRegistry();
    const w = reg?.worlds?.[worldId];
    if (w && typeof w.name === 'string' && w.name.trim()) return w.name.trim();
    const fallback = {
      'silver-palace': '白银之城',
      'eminence-in-shadow': '想要成为影之实力者！',
      'arknights-endfield': '明日方舟：终末地',
      'mushoku-tensei': '无职转生',
    };
    return fallback[worldId] || worldId;
  }

  function getCloudSync() {
    const src = _ksCwbIsPlainObject(opts.cloudSync) ? opts.cloudSync : H?.__KS_CLOUD_SYNC__;
    if (!src || typeof src !== 'object') return null;
    if (
      typeof src.fetchWorldbookShard !== 'function'
      && typeof src.readCachedWorldbookShard !== 'function'
      && typeof src.getManifest !== 'function'
    ) {
      return null;
    }
    return src;
  }

  function isCloudMode() {
    if (destroyed || isOfflineBuild) return false;
    return Boolean(getCloudSync());
  }

  function getWbApi() {
    return _ksCwbResolveWbApi(H, opts.tavernHelper);
  }

  function resolveActiveWorldId() {
    if (typeof opts.getActiveWorldId === 'function') {
      try {
        const w = _ksCwbSafeText(opts.getActiveWorldId()).trim();
        if (w) return w;
      } catch {
        // ignore
      }
    }
    try {
      const c = H?.__KS_CONSOLE__;
      if (typeof c?.getCurrentWorldId === 'function') {
        const w = _ksCwbSafeText(c.getCurrentWorldId()).trim();
        if (w) return w;
      }
    } catch {
      // ignore
    }
    try {
      const mvuData = H?.Mvu?.getMvuData?.({ type: 'message', message_id: 'latest' });
      const w = _ksCwbSafeText(mvuData?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    try {
      const wbApi = getWbApi();
      const vars = wbApi.getVariables?.({ type: 'message', message_id: 'latest' });
      const w = _ksCwbSafeText(vars?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    try {
      const ctx = _ksCwbGetStContext(H);
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      const w = _ksCwbSafeText(meta?.variables?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    const reg = getRegistry();
    return _ksCwbSafeText(reg?.meta?.defaultWorldId, 'silver-palace').trim() || 'silver-palace';
  }

  function enqueueMutation(fn) {
    const run = mutationChain.then(fn, fn);
    mutationChain = run.then(() => {}, () => {});
    return run;
  }

  function assertCardLock(lockBefore, wbApi) {
    if (destroyed) {
      const err = new Error('云端世界书挂载器已卸载');
      err.code = _ksCwbCardSwitchedCode;
      throw err;
    }
    const nowLock = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
    if (!_ksCwbIsSameCardLock(lockBefore, nowLock)) {
      throw _ksCwbMakeCardSwitchedError();
    }
    return nowLock;
  }

  function extractValidManifest(raw) {
    const candidate = _ksCwbIsPlainObject(raw?.manifest) ? raw.manifest : raw;
    if (
      _ksCwbIsPlainObject(candidate)
      && _ksCwbIsPlainObject(candidate.worldbooks)
      && _ksCwbIsPlainObject(candidate.worldbooks.core)
      && _ksCwbIsPlainObject(candidate.worldbooks.worlds)
    ) {
      return candidate;
    }
    return null;
  }

  async function loadManifest({ force = false, providedManifest = null } = {}) {
    const provided = extractValidManifest(providedManifest);
    if (provided) {
      const version = _ksCwbSafeText(provided.version, KS_CLOUD_WB_VERSION).trim();
      cachedManifestMem = { manifest: provided, source: 'provided', version, at: Date.now() };
      return { manifest: provided, source: 'provided', version, fromCache: false };
    }

    const now = Date.now();
    if (!force && cachedManifestMem.manifest && (now - cachedManifestMem.at) < _ksCwbManifestCacheTtlMs) {
      return { ...cachedManifestMem, fromCache: true };
    }

    const sync = getCloudSync();
    if (!sync) {
      throw new Error('当前非云端模式，缺少 __KS_CLOUD_SYNC__');
    }

    if (typeof sync.getManifest === 'function') {
      try {
        const res = await sync.getManifest(Boolean(force));
        const m = extractValidManifest(res);
        if (m) {
          const source = _ksCwbSafeText(res?.source, 'cloud').trim();
          const version = _ksCwbSafeText(res?.version || m.version, KS_CLOUD_WB_VERSION).trim();
          cachedManifestMem = { manifest: m, source, version, at: Date.now() };
          return { manifest: m, source, version, fromCache: false };
        }
      } catch {
        // Fall through to cached manifest
      }
    }

    if (typeof sync.readCachedManifest === 'function') {
      const cachedRaw = await sync.readCachedManifest();
      const cachedM = extractValidManifest(cachedRaw);
      if (cachedM) {
        const version = _ksCwbSafeText(cachedM.version, KS_CLOUD_WB_VERSION).trim();
        cachedManifestMem = { manifest: cachedM, source: 'cache', version, at: Date.now() };
        return { manifest: cachedM, source: 'cache', version, fromCache: true };
      }
    }

    throw new Error('无法拉取云端世界书清单且本地无离线缓存');
  }

  async function loadShard(shardKey, shardMeta, version, { preferCacheOnError = true } = {}) {
    const sync = getCloudSync();
    if (!sync) throw new Error('缺少云端同步句柄');
    if (!_ksCwbIsPlainObject(shardMeta) || !shardMeta.file) {
      throw new Error(`分片元数据缺失: ${shardKey}`);
    }

    let preCachedSha = '';
    if (typeof sync.readCachedWorldbookShard === 'function') {
      try {
        const pre = await sync.readCachedWorldbookShard(shardKey);
        if (pre?.data && Array.isArray(pre.data.entries)) {
          preCachedSha = _ksCwbSafeText(pre.sha256).trim().toLowerCase();
        }
      } catch {
        // ignore pre-read error
      }
    }

    if (typeof sync.fetchWorldbookShard === 'function') {
      try {
        const res = await sync.fetchWorldbookShard(shardKey, shardMeta, version);
        const rec = res?.rec || res;
        if (rec?.data && Array.isArray(rec.data.entries)) {
          const sha256 = _ksCwbSafeText(rec.sha256 || shardMeta.sha256).trim().toLowerCase();
          return {
            rec,
            data: rec.data,
            sha256,
            shortHash: _ksCwbSafeText(rec.shortHash || shardMeta.shortHash || sha256.slice(0, 8)).trim(),
            source: _ksCwbSafeText(rec.source, 'cache').trim(),
            fromCache: Boolean(res?.upd === false || (preCachedSha && preCachedSha === sha256)),
          };
        }
      } catch (err) {
        if (!preferCacheOnError) throw err;
        // Fallback to cached shard in IDB when offline
        if (typeof sync.readCachedWorldbookShard === 'function') {
          const cached = await sync.readCachedWorldbookShard(shardKey);
          if (cached?.data && Array.isArray(cached.data.entries)) {
            const sha256 = _ksCwbSafeText(cached.sha256 || shardMeta.sha256).trim().toLowerCase();
            return {
              rec: cached,
              data: cached.data,
              sha256,
              shortHash: _ksCwbSafeText(cached.shortHash || sha256.slice(0, 8)).trim(),
              source: 'cache-fallback',
              fromCache: true,
            };
          }
        }
        throw err;
      }
    }

    if (typeof sync.readCachedWorldbookShard === 'function') {
      const cached = await sync.readCachedWorldbookShard(shardKey);
      if (cached?.data && Array.isArray(cached.data.entries)) {
        const sha256 = _ksCwbSafeText(cached.sha256 || shardMeta.sha256).trim().toLowerCase();
        return {
          rec: cached,
          data: cached.data,
          sha256,
          shortHash: _ksCwbSafeText(cached.shortHash || sha256.slice(0, 8)).trim(),
          source: 'cache',
          fromCache: true,
        };
      }
    }

    throw new Error(`分片下载失败且无离线缓存: ${shardKey}`);
  }

  async function ensureCoreBaselineCached(manifest, version) {
    const sync = getCloudSync();
    const coreMeta = manifest?.worldbooks?.core;
    if (!sync || !_ksCwbIsPlainObject(coreMeta) || !coreMeta.file) return false;
    try {
      const existing = typeof sync.readCachedWorldbookShard === 'function'
        ? await sync.readCachedWorldbookShard('core')
        : null;
      if (existing?.data && Array.isArray(existing.data.entries)) return true;
      if (typeof sync.fetchWorldbookShard === 'function') {
        await sync.fetchWorldbookShard('core', coreMeta, version || manifest.version || KS_CLOUD_WB_VERSION);
        return true;
      }
    } catch {
      // Best-effort baseline cache warm-up; never block or fail when offline
    }
    return false;
  }

  function inspectWorldbookState(entries, manifest) {
    const list = _ksCwbEntryList(entries);
    const stamp = codec.parseStamp(list);
    const wbManifest = manifest?.worldbooks || {};
    const stampUid = Number(wbManifest.stampUid ?? codec.stampUid);
    const rawStamp = _ksCwbReadRawStampObj(list, stampUid, codec.stampComment);
    const stampTopLegacy = Boolean(stamp?.legacy === true || rawStamp?.legacy === true);
    const coreMeta = wbManifest.core || { uids: [], entryCount: 16, sha256: '' };
    const worldsMap = _ksCwbIsPlainObject(wbManifest.worlds) ? wbManifest.worlds : {};

    const presentUids = new Set();
    for (const item of list) {
      const uid = _ksCwbEntryUid(item);
      if (Number.isFinite(uid)) presentUids.add(uid);
    }

    const coreUids = Array.isArray(coreMeta.uids) ? coreMeta.uids.map(Number).filter(Number.isFinite) : [];
    const allManagedUids = new Set([stampUid, ...coreUids]);
    const worldIds = Object.keys(worldsMap);
    for (const wid of worldIds) {
      const uList = Array.isArray(worldsMap[wid]?.uids) ? worldsMap[wid].uids : [];
      for (const u of uList) {
        const num = Number(u);
        if (Number.isFinite(num)) allManagedUids.add(num);
      }
    }

    let customEntryCount = 0;
    for (const item of list) {
      const uid = _ksCwbEntryUid(item);
      if (!Number.isFinite(uid) || !allManagedUids.has(uid)) {
        customEntryCount += 1;
      }
    }

    const corePresentCount = coreUids.filter((u) => presentUids.has(u)).length;
    const coreMounted = coreUids.length > 0 ? corePresentCount === coreUids.length : corePresentCount > 0;
    const coreInstalledSha = _ksCwbSafeText(stamp?.coreSha256).trim().toLowerCase();
    const coreLatestSha = _ksCwbSafeText(coreMeta.sha256).trim().toLowerCase();

    const worlds = {};
    const mountedWorldIds = [];
    const unmountedWorldIds = [];
    const effectiveMountedStampMap = {};

    for (const wid of worldIds) {
      const meta = worldsMap[wid] || {};
      const uids = Array.isArray(meta.uids) ? meta.uids.map(Number).filter(Number.isFinite) : [];
      const presentCount = uids.filter((u) => presentUids.has(u)).length;
      const allPresent = uids.length > 0 && presentCount === uids.length;
      const stampInfo = _ksCwbIsPlainObject(stamp?.mountedWorlds?.[wid]) ? stamp.mountedWorlds[wid] : null;
      const legacyDetected = allPresent && !stampInfo;
      const stampLegacy = Boolean(stampInfo?.legacy === true || stampTopLegacy);
      const latestSha = _ksCwbSafeText(meta.sha256).trim().toLowerCase();
      const installedSha = _ksCwbSafeText(stampInfo?.sha256).trim().toLowerCase();
      const unverifiedLegacy = Boolean(allPresent && (legacyDetected || stampLegacy || !installedSha));
      const shortHash = _ksCwbSafeText(
        unverifiedLegacy
          ? 'legacy'
          : (stampInfo?.shortHash || (installedSha ? installedSha.slice(0, 8) : '')),
      ).trim();
      const hasUpdate = Boolean(
        allPresent && (
          unverifiedLegacy
          || (latestSha && installedSha !== latestSha)
        ),
      );

      worlds[wid] = {
        id: wid,
        name: getWorldDisplayName(wid),
        mounted: allPresent,
        legacyDetected,
        stampLegacy,
        unverifiedLegacy,
        entryCount: presentCount,
        totalEntryCount: Number(meta.entryCount) || uids.length,
        sha256: unverifiedLegacy ? '' : installedSha,
        shortHash,
        latestSha256: latestSha,
        latestShortHash: _ksCwbSafeText(meta.shortHash || latestSha.slice(0, 8)).trim(),
        hasUpdate,
      };

      if (allPresent) {
        mountedWorldIds.push(wid);
        if (stampInfo && !stampLegacy && installedSha) {
          effectiveMountedStampMap[wid] = { ...stampInfo };
        } else {
          // 严禁对未验证旧分片伪造填入 latestSha！保持空 sha256 与 legacy: true 直到真正拉取云端正文验证落盘
          effectiveMountedStampMap[wid] = {
            sha256: '',
            shortHash: 'legacy',
            entryCount: presentCount,
            legacy: true,
          };
        }
      } else {
        unmountedWorldIds.push(wid);
      }
    }

    const allMountedWorldsLegacy = mountedWorldIds.length > 0
      && mountedWorldIds.every((wid) => worlds[wid]?.stampLegacy === true);
    const coreUnverifiedLegacy = Boolean(
      !stamp
      || stampTopLegacy
      || !coreInstalledSha
      || allMountedWorldsLegacy,
    );
    const coreHasUpdate = Boolean(
      coreMounted && (
        coreUnverifiedLegacy
        || (coreLatestSha && coreInstalledSha !== coreLatestSha)
      ),
    );

    return {
      stamp,
      stampUid,
      allManagedUids,
      customEntryCount,
      core: {
        mounted: coreMounted,
        unverifiedLegacy: coreUnverifiedLegacy,
        entryCount: corePresentCount,
        totalEntryCount: Number(coreMeta.entryCount) || coreUids.length,
        sha256: coreUnverifiedLegacy ? '' : coreInstalledSha,
        shortHash: coreUnverifiedLegacy ? 'legacy' : (coreInstalledSha ? coreInstalledSha.slice(0, 8) : ''),
        latestSha256: coreLatestSha,
        latestShortHash: _ksCwbSafeText(coreMeta.shortHash || coreLatestSha.slice(0, 8)).trim(),
        hasUpdate: coreHasUpdate,
      },
      worlds,
      mountedWorldIds,
      unmountedWorldIds,
      effectiveMountedStampMap,
    };
  }

  function computePendingModules(inspection) {
    if (!inspection) return [];
    const mods = [];
    if (inspection.core?.hasUpdate) mods.push('worldbook:core');
    for (const wid of (inspection.mountedWorldIds || [])) {
      if (inspection.worlds?.[wid]?.hasUpdate) mods.push(`worldbook:${wid}`);
    }
    return mods;
  }

  function updateStatusSnapshot(wbName, manifest, inspection, pendingOverride = null) {
    statusSnapshot.mode = isCloudMode() ? 'cloud' : 'offline';
    statusSnapshot.cloudMode = isCloudMode();
    if (wbName) statusSnapshot.wbName = wbName;
    if (manifest?.version) statusSnapshot.cardVersion = manifest.version;
    if (inspection) {
      statusSnapshot.coreSha256 = inspection.core.unverifiedLegacy ? '' : (inspection.core.sha256 || '');
      statusSnapshot.mountedWorlds = {};
      for (const wid of inspection.mountedWorldIds) {
        const w = inspection.worlds[wid];
        statusSnapshot.mountedWorlds[wid] = {
          sha256: w.unverifiedLegacy ? '' : (w.sha256 || ''),
          shortHash: w.shortHash || '',
          entryCount: w.entryCount,
          hasUpdate: Boolean(w.hasUpdate),
          unverifiedLegacy: Boolean(w.unverifiedLegacy),
        };
      }
      statusSnapshot.mountedWorldIds = [...inspection.mountedWorldIds];
      statusSnapshot.customEntryCount = inspection.customEntryCount;
    }
    if (pendingOverride && _ksCwbIsPlainObject(pendingOverride)) {
      statusSnapshot.hasPendingUpdate = Boolean(pendingOverride.hasPendingUpdate);
      statusSnapshot.pendingModules = Array.isArray(pendingOverride.pendingModules)
        ? [...pendingOverride.pendingModules]
        : [];
      statusSnapshot.pendingReason = _ksCwbSafeText(pendingOverride.pendingReason);
    } else if (inspection) {
      const mods = computePendingModules(inspection);
      statusSnapshot.hasPendingUpdate = mods.length > 0;
      statusSnapshot.pendingModules = mods;
      statusSnapshot.pendingReason = mods.length > 0
        ? (statusSnapshot.pendingReason === 'dirty-conflict' ? 'dirty-conflict' : 'outdated')
        : '';
    }
    statusSnapshot.lastCheckedAt = Date.now();
  }

  function mirrorStampMetadata(stampPayload, wbName) {
    try {
      const ctx = _ksCwbGetStContext(H);
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (_ksCwbIsPlainObject(meta)) {
        meta.ks_wb_meta = { ..._ksCwbClone(stampPayload), wbName };
      }
    } catch {
      // ignore read-only metadata
    }
    try {
      const ctx = _ksCwbGetStContext(H);
      const chid = ctx?.characterId;
      const ch = (Array.isArray(ctx?.characters) && chid !== undefined && chid !== null)
        ? ctx.characters[Number(chid)] || ctx.characters[chid]
        : null;
      if (_ksCwbIsPlainObject(ch?.data?.extensions)) {
        ch.data.extensions.ks_wb_meta = { ..._ksCwbClone(stampPayload), wbName };
      }
    } catch {
      // ignore read-only character extensions
    }
  }

  async function writeWorldbookAtomic(wbApi, wbName, lockBefore, transformEntries) {
    assertCardLock(lockBefore, wbApi);
    let resultEntries = null;

    if (typeof wbApi.updateWorldbookWith === 'function') {
      await wbApi.updateWorldbookWith(wbName, (liveEntries) => {
        assertCardLock(lockBefore, wbApi);
        const next = transformEntries(_ksCwbEntryList(liveEntries));
        resultEntries = next;
        return next;
      });
      return resultEntries;
    }

    const liveEntries = _ksCwbEntryList(await wbApi.getWorldbook?.(wbName));
    assertCardLock(lockBefore, wbApi);
    resultEntries = transformEntries(liveEntries);
    if (typeof wbApi.replaceWorldbook === 'function') {
      await wbApi.replaceWorldbook(wbName, resultEntries);
    } else if (typeof wbApi.createOrReplaceWorldbook === 'function') {
      await wbApi.createOrReplaceWorldbook(wbName, resultEntries);
    } else {
      throw new Error('酒馆助手缺少 updateWorldbookWith / replaceWorldbook 接口');
    }
    return resultEntries;
  }

  async function ensurePrimaryWorldbook(wbApi, manifest, lockBefore) {
    assertCardLock(lockBefore, wbApi);
    let primary = '';
    let additional = [];
    try {
      const bound = await wbApi.getCharWorldbookNames?.('current');
      primary = _ksCwbSafeText(bound?.primary).trim();
      if (Array.isArray(bound?.additional)) additional = [...bound.additional];
    } catch {
      primary = '';
    }

    let existingNames = null;
    try {
      const rawNames = await wbApi.getWorldbookNames?.();
      if (Array.isArray(rawNames)) existingNames = rawNames;
    } catch {
      existingNames = null;
    }

    const needsCreate = !primary || (existingNames !== null && !existingNames.includes(primary));
    if (!needsCreate && typeof wbApi.getWorldbook === 'function') {
      try {
        const raw = await wbApi.getWorldbook(primary);
        assertCardLock(lockBefore, wbApi);
        if (raw !== null && raw !== undefined) {
          return { wbName: primary, entries: _ksCwbEntryList(raw), autoCreated: false };
        }
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) throw err;
        // Fall through to auto-create
      }
    }

    // Auto-create primary worldbook from core shard + uid=16 stamp and rebind current card
    const targetName = primary || getDefaultWorldbookName();
    const coreShard = await loadShard('core', manifest.worldbooks.core, manifest.version, { preferCacheOnError: true });
    assertCardLock(lockBefore, wbApi);

    const stampPayload = codec.buildPayload({
      cardVersion: manifest.version || KS_CLOUD_WB_VERSION,
      coreSha256: coreShard.sha256,
      mountedWorlds: {},
    });
    const stampEntry = codec.createThStamp(stampPayload);
    const initialEntries = [..._ksCwbClone(coreShard.data.entries), stampEntry];

    if (typeof wbApi.createOrReplaceWorldbook === 'function') {
      await wbApi.createOrReplaceWorldbook(targetName, initialEntries);
    } else if (typeof wbApi.replaceWorldbook === 'function') {
      await wbApi.replaceWorldbook(targetName, initialEntries);
    } else {
      throw new Error('酒馆助手缺少 createOrReplaceWorldbook 接口，无法自动初始化主世界书');
    }

    assertCardLock(lockBefore, wbApi);
    if (typeof wbApi.rebindCharWorldbooks === 'function') {
      await wbApi.rebindCharWorldbooks('current', { primary: targetName, additional });
    }
    mirrorStampMetadata(stampPayload, targetName);
    return { wbName: targetName, entries: initialEntries, autoCreated: true };
  }

  function mergeShardsIntoEntries(liveEntries, {
    shardPackages,
    stampPayload,
    stampUid,
    activeWorldId,
  }) {
    const existingByUid = new Map();
    for (const item of liveEntries) {
      const uid = _ksCwbEntryUid(item);
      if (Number.isFinite(uid)) existingByUid.set(uid, item);
    }

    const replaceUids = new Set([stampUid]);
    const replacementByUid = new Map();
    const appendEntries = [];

    for (const pkg of shardPackages) {
      const { uids, entries, preserveEnabled, isInitialNonActiveWorld } = pkg;
      for (const u of uids) {
        const num = Number(u);
        if (Number.isFinite(num)) replaceUids.add(num);
      }
      for (const rawEntry of entries) {
        const cloned = _ksCwbClone(rawEntry);
        const uid = _ksCwbEntryUid(cloned);
        if (preserveEnabled && existingByUid.has(uid)) {
          cloned.enabled = _ksCwbEntryEnabled(existingByUid.get(uid));
        } else if (isInitialNonActiveWorld && pkg.worldId && pkg.worldId !== activeWorldId) {
          // Ensure non-active worlds mounted via gacha/prewarm never leak active chapters before syncWorldbook
          cloned.enabled = false;
        }
        if (existingByUid.has(uid)) {
          replacementByUid.set(uid, cloned);
        } else {
          appendEntries.push(cloned);
        }
      }
    }

    const nextEntries = [];
    const emittedUids = new Set();

    for (const item of liveEntries) {
      const uid = _ksCwbEntryUid(item);
      if (uid === stampUid) continue;
      if (Number.isFinite(uid) && replaceUids.has(uid)) {
        if (replacementByUid.has(uid) && !emittedUids.has(uid)) {
          nextEntries.push(replacementByUid.get(uid));
          emittedUids.add(uid);
        }
        continue;
      }
      // Preserve ALL other-world entries and ALL user custom entries untouched
      nextEntries.push(item);
      if (Number.isFinite(uid)) emittedUids.add(uid);
    }

    for (const [uid, entry] of replacementByUid.entries()) {
      if (!emittedUids.has(uid)) {
        nextEntries.push(entry);
        emittedUids.add(uid);
      }
    }
    for (const entry of appendEntries) {
      const uid = _ksCwbEntryUid(entry);
      if (!Number.isFinite(uid) || !emittedUids.has(uid)) {
        nextEntries.push(entry);
        if (Number.isFinite(uid)) emittedUids.add(uid);
      }
    }

    nextEntries.push(codec.createThStamp(stampPayload));
    return nextEntries;
  }

  async function notifyPostMutation(detail, { skipConsoleSync = false, lockBefore = null } = {}) {
    const wbApi = getWbApi();
    if (lockBefore) {
      const nowLock = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (!_ksCwbIsSameCardLock(lockBefore, nowLock)) return;
    }

    const consoleApi = H?.__KS_CONSOLE__;
    try {
      consoleApi?.invalidateWorldbookCache?.();
    } catch {
      // ignore
    }
    if (!skipConsoleSync) {
      try {
        if (typeof consoleApi?.refreshParsedCharacters === 'function') {
          await consoleApi.refreshParsedCharacters(true);
        }
      } catch {
        // ignore
      }
      try {
        if (typeof consoleApi?.syncWorldbook === 'function') {
          await consoleApi.syncWorldbook(true);
        }
      } catch {
        // ignore
      }
      try {
        if (typeof consoleApi?.reconcileMvuOutfitsAfterWorldbookUpgrade === 'function') {
          await consoleApi.reconcileMvuOutfitsAfterWorldbookUpgrade(detail);
        }
      } catch {
        // ignore
      }
    }

    try {
      const EventCtor = H?.CustomEvent || globalThis?.CustomEvent;
      if (typeof H?.dispatchEvent === 'function' && typeof EventCtor === 'function') {
        H.dispatchEvent(new EventCtor('ks:worldbook-shards-changed', { detail }));
      }
    } catch {
      // ignore
    }
  }

  async function detectSafeDirtyEntriesForShard(sync, liveEntries, shardKey, uids, installedSha, unverifiedLegacy) {
    // 严禁对未验证旧世界书或哈希不匹配基线执行脏比对，避免把旧版官方正文误判为玩家手改而阻断自愈
    if (unverifiedLegacy || !installedSha || typeof sync?.readCachedWorldbookShard !== 'function') {
      return [];
    }
    try {
      const prevCached = await sync.readCachedWorldbookShard(shardKey);
      const prevSha = _ksCwbSafeText(prevCached?.sha256).trim().toLowerCase();
      if (prevCached?.data?.entries && prevSha && prevSha === installedSha.toLowerCase()) {
        return detectDirtyEntries(liveEntries, prevCached.data.entries, uids)
          .map((item) => ({ ...item, shardKey }));
      }
    } catch {
      // ignore IDB read errors
    }
    return [];
  }

  async function prefetchWorldShards(worldIds, optionsArg = {}) {
    if (!isCloudMode()) {
      return { ok: true, mode: 'offline', skipped: true, prefetched: [], failed: [] };
    }
    const list = (Array.isArray(worldIds) ? worldIds : [worldIds])
      .map((w) => _ksCwbSafeText(w).trim())
      .filter(Boolean);
    const uniqueIds = [...new Set(list)];
    if (!uniqueIds.length) {
      return { ok: true, mode: 'cloud', prefetched: [], failed: [] };
    }
    try {
      const { manifest, version } = await loadManifest({ force: Boolean(optionsArg?.force) });
      const prefetched = [];
      const failed = [];
      for (const wid of uniqueIds) {
        const wMeta = manifest.worldbooks.worlds?.[wid];
        if (!wMeta) continue;
        try {
          await loadShard(`world:${wid}`, wMeta, version, { preferCacheOnError: true });
          prefetched.push(wid);
        } catch (err) {
          failed.push({ worldId: wid, error: _ksCwbSafeText(err?.message || err) });
        }
      }
      return { ok: failed.length === 0, mode: 'cloud', prefetched, failed };
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return { ok: false, mode: 'cloud', prefetched: [], failed: uniqueIds.map((w) => ({ worldId: w, error: msg })) };
    }
  }

  function ensureWorldsMounted(worldIds, optionsArg = {}) {
    if (!isCloudMode()) {
      return Promise.resolve({
        ok: true,
        mode: 'offline',
        skipped: true,
        mountedNow: [],
        alreadyMounted: [],
        failed: [],
      });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};
    const list = (Array.isArray(worldIds) ? worldIds : [worldIds])
      .map((w) => _ksCwbSafeText(w).trim())
      .filter(Boolean);
    const targetIds = [...new Set(list)];

    return enqueueMutation(async () => {
      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, reason: 'card-switched', mountedNow: [], alreadyMounted: [], failed: [] };
      }

      try {
        const { manifest, version, source } = await loadManifest({ force: Boolean(reqOpts.force) });
        assertCardLock(lockBefore, wbApi);

        const primaryRes = await ensurePrimaryWorldbook(wbApi, manifest, lockBefore);
        const wbName = primaryRes.wbName;
        const inspection = inspectWorldbookState(primaryRes.entries, manifest);
        const activeWorldId = resolveActiveWorldId();
        const sync = getCloudSync();
        const autoUpdateOn = typeof sync?.isAutoUpdateEnabled === 'function'
          ? sync.isAutoUpdateEnabled() !== false
          : true;
        const shouldSyncOutdated = reqOpts.syncOutdated !== false && (autoUpdateOn || reqOpts.syncOutdated === true);

        const alreadyMounted = [];
        const toMount = [];
        const outdatedWorldSet = new Set();
        const dirtyConflictModules = [];
        const failed = [];

        for (const wid of targetIds) {
          const wMeta = manifest.worldbooks.worlds?.[wid];
          if (!wMeta) {
            failed.push({ worldId: wid, error: `云端清单中不存在世界分片: ${wid}` });
            continue;
          }
          const wState = inspection.worlds[wid];
          if (wState?.mounted && !reqOpts.force) {
            if (shouldSyncOutdated && wState.hasUpdate) {
              const dirty = await detectSafeDirtyEntriesForShard(
                sync,
                primaryRes.entries,
                `world:${wid}`,
                wMeta.uids,
                wState.sha256,
                wState.unverifiedLegacy,
              );
              if (dirty.length > 0) {
                alreadyMounted.push(wid);
                dirtyConflictModules.push(`worldbook:${wid}`);
              } else {
                toMount.push(wid);
                outdatedWorldSet.add(wid);
              }
            } else {
              alreadyMounted.push(wid);
            }
          } else {
            toMount.push(wid);
          }
        }

        const needCoreHeal = !inspection.core.mounted;
        let needCoreUpgrade = false;
        if (inspection.core.mounted && shouldSyncOutdated && inspection.core.hasUpdate && manifest.worldbooks.core?.sha256) {
          const coreDirty = await detectSafeDirtyEntriesForShard(
            sync,
            primaryRes.entries,
            'core',
            manifest.worldbooks.core.uids,
            inspection.core.sha256,
            inspection.core.unverifiedLegacy,
          );
          if (coreDirty.length > 0) {
            dirtyConflictModules.push('worldbook:core');
          } else {
            needCoreUpgrade = true;
          }
        }

        if (!toMount.length && !needCoreHeal && !needCoreUpgrade && !primaryRes.autoCreated) {
          const remainingMods = computePendingModules(inspection);
          const hasPendingUpdate = Boolean(
            inspection.core.hasUpdate
            || Object.values(inspection.worlds).some((w) => w.hasUpdate)
            || dirtyConflictModules.length > 0,
          );
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate,
            pendingModules: remainingMods.length > 0 ? remainingMods : dirtyConflictModules,
            pendingReason: dirtyConflictModules.length > 0 ? 'dirty-conflict' : (remainingMods.length > 0 ? 'outdated' : ''),
          });
          await ensureCoreBaselineCached(manifest, version);
          return {
            ok: failed.length === 0,
            mode: 'cloud',
            wbName,
            mountedNow: [],
            alreadyMounted,
            failed,
            hasPendingUpdate,
            customEntryCount: inspection.customEntryCount,
            reason: failed.length ? failed.map((f) => f.error).join('; ') : '',
          };
        }

        const previousEntries = _ksCwbClone(primaryRes.entries);
        const shardPackages = [];
        const updatedModules = [];
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };
        let nextCoreSha = inspection.core.unverifiedLegacy ? '' : inspection.core.sha256;
        let coreMutated = false;

        if (needCoreHeal || needCoreUpgrade) {
          try {
            const coreLoaded = await loadShard(
              'core',
              manifest.worldbooks.core,
              version,
              { preferCacheOnError: needCoreHeal },
            );
            assertCardLock(lockBefore, wbApi);
            nextCoreSha = coreLoaded.sha256;
            shardPackages.push({
              kind: 'core',
              worldId: null,
              uids: manifest.worldbooks.core.uids || [],
              entries: coreLoaded.data.entries,
              preserveEnabled: true,
              isInitialNonActiveWorld: false,
            });
            updatedModules.push('worldbook:core');
            coreMutated = true;
          } catch (err) {
            if (err?.code === _ksCwbCardSwitchedCode || needCoreHeal) throw err;
            // 仅追平旧 core 且离线无新版缓存时不阻断正常开局，交由角标提示稍后同步
          }
        }

        const mountedNow = [];
        for (const wid of toMount) {
          const wMeta = manifest.worldbooks.worlds[wid];
          const wasMounted = Boolean(inspection.worlds[wid]?.mounted);
          const isOpportunisticUpgrade = wasMounted && outdatedWorldSet.has(wid) && !reqOpts.force;
          try {
            const loaded = await loadShard(
              `world:${wid}`,
              wMeta,
              version,
              { preferCacheOnError: !isOpportunisticUpgrade },
            );
            assertCardLock(lockBefore, wbApi);
            shardPackages.push({
              kind: 'world',
              worldId: wid,
              uids: wMeta.uids || [],
              entries: loaded.data.entries,
              preserveEnabled: wasMounted,
              isInitialNonActiveWorld: !wasMounted && wid !== activeWorldId,
            });
            nextMountedMap[wid] = {
              sha256: loaded.sha256,
              shortHash: loaded.shortHash,
              entryCount: loaded.data.entries.length,
              version,
            };
            mountedNow.push(wid);
            updatedModules.push(`worldbook:${wid}`);
          } catch (err) {
            if (err?.code === _ksCwbCardSwitchedCode) throw err;
            if (isOpportunisticUpgrade) {
              // 已挂载世界离线追平失败时优雅保留现有条目并保留待更新状态，绝不卡死开局
              alreadyMounted.push(wid);
            } else {
              failed.push({ worldId: wid, error: _ksCwbSafeText(err?.message || err) });
            }
          }
        }

        let finalEntries = primaryRes.entries;
        if (shardPackages.length > 0) {
          const stampPayload = codec.buildPayload({
            cardVersion: version || KS_CLOUD_WB_VERSION,
            coreSha256: nextCoreSha,
            mountedWorlds: nextMountedMap,
          });
          finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (liveEntries) => (
            mergeShardsIntoEntries(liveEntries, {
              shardPackages,
              stampPayload,
              stampUid: inspection.stampUid,
              activeWorldId,
            })
          ));
          mirrorStampMetadata(stampPayload, wbName);
        }

        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        const finalPending = computePendingModules(finalInspection);
        const hasPendingUpdate = Boolean(
          finalInspection.core.hasUpdate
          || Object.values(finalInspection.worlds).some((w) => w.hasUpdate)
          || dirtyConflictModules.length > 0,
        );
        updateStatusSnapshot(wbName, manifest, finalInspection, {
          hasPendingUpdate,
          pendingModules: finalPending.length > 0 ? finalPending : dirtyConflictModules,
          pendingReason: dirtyConflictModules.length > 0 ? 'dirty-conflict' : (finalPending.length > 0 ? 'outdated' : ''),
        });

        let upgradeId = '';
        if (mountedNow.length > 0 || coreMutated || primaryRes.autoCreated) {
          upgradeId = _ksCwbNextUpgradeId();
          await notifyPostMutation({
            action: outdatedWorldSet.size > 0 || coreMutated ? 'upgrade' : 'mount',
            upgradeId,
            wbName,
            mountedWorlds: mountedNow,
            updatedModules,
            previousEntries,
            nextEntries: _ksCwbClone(finalEntries),
            reason: _ksCwbSafeText(reqOpts.reason),
            source,
            customEntryCount: finalInspection.customEntryCount,
          }, {
            skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
            lockBefore,
          });
        }

        if (failed.length > 0) {
          const errSummary = failed.map((f) => `${getWorldDisplayName(f.worldId)}: ${f.error}`).join('；');
          statusSnapshot.lastError = errSummary;
          if (!reqOpts.silent) {
            _ksCwbToast(H, 'error', `世界书分片挂载失败：${errSummary}`);
          }
          return {
            ok: false,
            mode: 'cloud',
            wbName,
            mountedNow,
            alreadyMounted,
            failed,
            hasPendingUpdate,
            ...(upgradeId ? { upgradeId } : {}),
            reason: errSummary,
            customEntryCount: finalInspection.customEntryCount,
          };
        }

        statusSnapshot.lastError = '';
        await ensureCoreBaselineCached(manifest, version);
        return {
          ok: true,
          mode: 'cloud',
          wbName,
          mountedNow,
          alreadyMounted,
          failed: [],
          hasPendingUpdate,
          ...(upgradeId ? { upgradeId } : {}),
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return {
            ok: false,
            aborted: true,
            reason: 'card-switched',
            mountedNow: [],
            alreadyMounted: [],
            failed: [],
          };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        if (!reqOpts.silent) {
          _ksCwbToast(H, 'error', `云端世界书挂载失败：${msg}`);
        }
        return {
          ok: false,
          mode: 'cloud',
          reason: msg,
          mountedNow: [],
          alreadyMounted: [],
          failed: targetIds.map((w) => ({ worldId: w, error: msg })),
        };
      }
    });
  }

  async function mountWorld(worldId, optionsArg = {}) {
    const wid = _ksCwbSafeText(worldId).trim();
    const res = await ensureWorldsMounted(wid ? [wid] : [], optionsArg);
    return { ...res, worldId: wid };
  }

  async function mountAllWorlds(optionsArg = {}) {
    if (!isCloudMode()) {
      return { ok: true, mode: 'offline', skipped: true, mountedNow: [], alreadyMounted: [], failed: [] };
    }
    try {
      const { manifest } = await loadManifest({ force: Boolean(optionsArg?.force) });
      const allWorldIds = Object.keys(manifest.worldbooks.worlds || {});
      return ensureWorldsMounted(allWorldIds, { reason: 'mount-all', ...optionsArg });
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return { ok: false, mode: 'cloud', reason: msg, mountedNow: [], alreadyMounted: [], failed: [] };
    }
  }

  function unmountWorld(worldId, optionsArg = {}) {
    const wid = _ksCwbSafeText(worldId).trim();
    if (!isCloudMode()) {
      return Promise.resolve({ ok: false, mode: 'offline', worldId: wid, reason: '离线备份卡不支持卸载世界书分片' });
    }
    if (!wid) {
      return Promise.resolve({ ok: false, mode: 'cloud', worldId: '', reason: '缺少目标世界 ID' });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};

    return enqueueMutation(async () => {
      const activeWorldId = resolveActiveWorldId();
      if (wid === activeWorldId) {
        return { ok: false, mode: 'cloud', worldId: wid, reason: '当前游玩世界不可卸载' };
      }

      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, worldId: wid, reason: 'card-switched' };
      }

      try {
        const { manifest, version } = await loadManifest({ force: false });
        assertCardLock(lockBefore, wbApi);

        const wMeta = manifest.worldbooks.worlds?.[wid];
        if (!wMeta) {
          return { ok: false, mode: 'cloud', worldId: wid, reason: `未知世界分片: ${wid}` };
        }
        const removeUidSet = new Set((wMeta.uids || []).map(Number).filter(Number.isFinite));

        const bound = await wbApi.getCharWorldbookNames?.('current');
        const wbName = _ksCwbSafeText(bound?.primary).trim() || getDefaultWorldbookName();
        const rawEntries = await wbApi.getWorldbook?.(wbName);
        assertCardLock(lockBefore, wbApi);

        const inspection = inspectWorldbookState(rawEntries, manifest);
        if (!inspection.worlds[wid]?.mounted && !inspection.stamp?.mountedWorlds?.[wid]) {
          updateStatusSnapshot(wbName, manifest, inspection);
          return {
            ok: true,
            mode: 'cloud',
            wbName,
            worldId: wid,
            removedCount: 0,
            alreadyUnmounted: true,
            customEntryCount: inspection.customEntryCount,
          };
        }
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };
        delete nextMountedMap[wid];

        const stampPayload = codec.buildPayload({
          cardVersion: version || KS_CLOUD_WB_VERSION,
          coreSha256: inspection.core.unverifiedLegacy ? '' : inspection.core.sha256,
          mountedWorlds: nextMountedMap,
        });

        let removedCount = 0;
        const finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (liveEntries) => {
          const filtered = [];
          for (const item of liveEntries) {
            const uid = _ksCwbEntryUid(item);
            if (uid === inspection.stampUid) continue;
            if (Number.isFinite(uid) && removeUidSet.has(uid)) {
              removedCount += 1;
              continue;
            }
            // Preserve core entries, other mounted worlds, and ALL user custom entries
            filtered.push(item);
          }
          filtered.push(codec.createThStamp(stampPayload));
          return filtered;
        });

        mirrorStampMetadata(stampPayload, wbName);
        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        updateStatusSnapshot(wbName, manifest, finalInspection);

        await notifyPostMutation({
          action: 'unmount',
          wbName,
          unmountedWorldId: wid,
          removedCount,
          customEntryCount: finalInspection.customEntryCount,
        }, {
          skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
          lockBefore,
        });

        return {
          ok: true,
          mode: 'cloud',
          wbName,
          worldId: wid,
          removedCount,
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return { ok: false, aborted: true, worldId: wid, reason: 'card-switched' };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        return { ok: false, mode: 'cloud', worldId: wid, reason: msg };
      }
    });
  }

  function detectDirtyEntries(liveEntries, baselineEntries, uids) {
    const uidSet = new Set((uids || []).map(Number).filter(Number.isFinite));
    const baseByUid = new Map();
    for (const b of _ksCwbEntryList(baselineEntries)) {
      const u = _ksCwbEntryUid(b);
      if (Number.isFinite(u) && uidSet.has(u)) baseByUid.set(u, b);
    }
    const dirty = [];
    for (const cur of _ksCwbEntryList(liveEntries)) {
      const u = _ksCwbEntryUid(cur);
      if (!Number.isFinite(u) || !baseByUid.has(u)) continue;
      const base = baseByUid.get(u);
      const curContent = _ksCwbSafeText(cur.content);
      const baseContent = _ksCwbSafeText(base.content);
      const curKeys = JSON.stringify(_ksCwbEntryKeys(cur));
      const baseKeys = JSON.stringify(_ksCwbEntryKeys(base));
      if (curContent !== baseContent || curKeys !== baseKeys) {
        dirty.push({
          uid: u,
          name: _ksCwbSafeText(cur.name ?? cur.comment ?? base.name ?? base.comment).trim(),
        });
      }
    }
    return dirty;
  }

  function checkAndSyncMountedWorldbooks(optionsArg = {}) {
    if (!isCloudMode()) {
      return Promise.resolve({
        ok: true,
        mode: 'offline',
        skipped: true,
        updated: false,
        updatedModules: [],
        details: [],
      });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};
    const interactive = reqOpts.interactive !== false;
    const force = Boolean(reqOpts.force);

    return enqueueMutation(async () => {
      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, reason: 'card-switched', updated: false, updatedModules: [], details: [] };
      }

      let pendingModulesOnError = [];
      try {
        const { manifest, version, source } = await loadManifest({
          force,
          providedManifest: reqOpts.manifest || null,
        });
        assertCardLock(lockBefore, wbApi);

        const primaryRes = await ensurePrimaryWorldbook(wbApi, manifest, lockBefore);
        const wbName = primaryRes.wbName;
        const liveEntries = primaryRes.entries;
        const inspection = inspectWorldbookState(liveEntries, manifest);

        const candidates = [];
        const coreLatest = _ksCwbSafeText(manifest.worldbooks.core?.sha256).trim().toLowerCase();
        if (
          inspection.core.mounted
          && coreLatest
          && (force || inspection.core.hasUpdate)
        ) {
          candidates.push({
            kind: 'core',
            worldId: null,
            shardKey: 'core',
            moduleKey: 'worldbook:core',
            label: '核心规则',
            meta: manifest.worldbooks.core,
            installedSha: inspection.core.sha256,
            unverifiedLegacy: Boolean(inspection.core.unverifiedLegacy),
          });
        }

        for (const wid of inspection.mountedWorldIds) {
          const wState = inspection.worlds[wid];
          const wMeta = manifest.worldbooks.worlds?.[wid];
          if (!wMeta || !wState) continue;
          if (force || wState.hasUpdate) {
            candidates.push({
              kind: 'world',
              worldId: wid,
              shardKey: `world:${wid}`,
              moduleKey: `worldbook:${wid}`,
              label: wState.name,
              meta: wMeta,
              installedSha: wState.sha256,
              unverifiedLegacy: Boolean(wState.unverifiedLegacy),
            });
          }
        }

        pendingModulesOnError = candidates.map((c) => c.moduleKey);

        if (!candidates.length) {
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate: false,
            pendingModules: [],
            pendingReason: '',
          });
          await ensureCoreBaselineCached(manifest, version);
          return { ok: true, mode: 'cloud', updated: false, updatedModules: [], details: [] };
        }

        const targetCompositeHash = candidates
          .map((c) => `${c.shardKey}:${_ksCwbSafeText(c.meta.shortHash || c.meta.sha256?.slice(0, 8))}`)
          .sort()
          .join('|');
        const deferKey = `${_ksCwbDeferPrefix}${wbName}::${targetCompositeHash}`;
        const storage = _ksCwbGetLocalStorage(H);

        if (!force && !interactive && storage?.getItem?.(deferKey) === '1') {
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate: true,
            pendingModules: candidates.map((c) => c.moduleKey),
            pendingReason: statusSnapshot.pendingReason === 'dirty-conflict' ? 'dirty-conflict' : 'outdated',
          });
          return {
            ok: true,
            mode: 'cloud',
            updated: false,
            deferred: true,
            updatedModules: [],
            details: [],
          };
        }

        // Detect manually modified official entries ONLY against verified matching cached baseline
        const sync = getCloudSync();
        const dirtyEntries = [];
        for (const cand of candidates) {
          const found = await detectSafeDirtyEntriesForShard(
            sync,
            liveEntries,
            cand.shardKey,
            cand.meta.uids,
            cand.installedSha,
            cand.unverifiedLegacy,
          );
          for (const item of found) {
            dirtyEntries.push(item);
          }
        }
        assertCardLock(lockBefore, wbApi);

        if (dirtyEntries.length > 0 || reqOpts.requireConfirm === true) {
          const pendingReason = dirtyEntries.length > 0 ? 'dirty-conflict' : 'outdated';
          if (!interactive) {
            updateStatusSnapshot(wbName, manifest, inspection, {
              hasPendingUpdate: true,
              pendingModules: candidates.map((c) => c.moduleKey),
              pendingReason,
            });
            return {
              ok: true,
              mode: 'cloud',
              updated: false,
              needsConfirm: true,
              dirtyEntries,
              updatedModules: [],
              details: [],
            };
          }
          const confirmChoice = typeof opts.confirmUpgrade === 'function'
            ? await opts.confirmUpgrade({ wbName, targetHash: targetCompositeHash, dirtyEntries, candidates })
            : await _ksCwbShowDomUpgradeModal(H, { wbName, dirtyEntries, candidates });
          assertCardLock(lockBefore, wbApi);
          if (confirmChoice !== 'update' && confirmChoice !== true) {
            try {
              storage?.setItem?.(deferKey, '1');
            } catch {
              // ignore storage quota errors
            }
            updateStatusSnapshot(wbName, manifest, inspection, {
              hasPendingUpdate: true,
              pendingModules: candidates.map((c) => c.moduleKey),
              pendingReason,
            });
            return {
              ok: true,
              mode: 'cloud',
              updated: false,
              deferred: true,
              dirtyEntries,
              updatedModules: [],
              details: [],
            };
          }
        }

        const previousEntries = _ksCwbClone(liveEntries);
        const shardPackages = [];
        const updatedModules = [];
        const details = [];
        let nextCoreSha = inspection.core.unverifiedLegacy ? '' : inspection.core.sha256;
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };

        for (const cand of candidates) {
          const loaded = await loadShard(cand.shardKey, cand.meta, version, { preferCacheOnError: false });
          assertCardLock(lockBefore, wbApi);
          shardPackages.push({
            kind: cand.kind,
            worldId: cand.worldId,
            uids: cand.meta.uids || [],
            entries: loaded.data.entries,
            preserveEnabled: true,
            isInitialNonActiveWorld: false,
          });
          if (cand.kind === 'core') {
            nextCoreSha = loaded.sha256;
          } else {
            nextMountedMap[cand.worldId] = {
              sha256: loaded.sha256,
              shortHash: loaded.shortHash,
              entryCount: loaded.data.entries.length,
              version,
            };
          }
          updatedModules.push(cand.moduleKey);
          details.push({
            key: cand.moduleKey,
            updated: true,
            version,
            shortHash: loaded.shortHash,
            source: loaded.source || source,
          });
        }

        const stampPayload = codec.buildPayload({
          cardVersion: version || KS_CLOUD_WB_VERSION,
          coreSha256: nextCoreSha,
          mountedWorlds: nextMountedMap,
        });

        const activeWorldId = resolveActiveWorldId();
        const finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (curEntries) => (
          mergeShardsIntoEntries(curEntries, {
            shardPackages,
            stampPayload,
            stampUid: inspection.stampUid,
            activeWorldId,
          })
        ));

        mirrorStampMetadata(stampPayload, wbName);
        try {
          storage?.removeItem?.(deferKey);
        } catch {
          // ignore
        }

        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        const remainingPending = computePendingModules(finalInspection);
        updateStatusSnapshot(wbName, manifest, finalInspection, {
          hasPendingUpdate: remainingPending.length > 0,
          pendingModules: remainingPending,
          pendingReason: remainingPending.length > 0 ? 'outdated' : '',
        });

        const upgradeId = _ksCwbNextUpgradeId();
        await notifyPostMutation({
          action: 'upgrade',
          upgradeId,
          wbName,
          updatedModules,
          previousEntries,
          nextEntries: _ksCwbClone(finalEntries),
          customEntryCount: finalInspection.customEntryCount,
        }, {
          skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
          lockBefore,
        });

        return {
          ok: true,
          mode: 'cloud',
          wbName,
          upgradeId,
          updated: updatedModules.length > 0,
          updatedModules,
          details,
          hasPendingUpdate: remainingPending.length > 0,
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return { ok: false, aborted: true, reason: 'card-switched', updated: false, updatedModules: [], details: [] };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        if (pendingModulesOnError.length > 0) {
          statusSnapshot.hasPendingUpdate = true;
          statusSnapshot.pendingModules = [...pendingModulesOnError];
          statusSnapshot.pendingReason = 'outdated';
        }
        return { ok: false, mode: 'cloud', reason: msg, updated: false, updatedModules: [], details: [] };
      }
    });
  }

  function getStatus() {
    const cloud = isCloudMode();
    return {
      ...statusSnapshot,
      mode: cloud ? 'cloud' : 'offline',
      cloudMode: cloud,
      isCloudMode: cloud,
      mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
      mountedWorldIds: [...statusSnapshot.mountedWorldIds],
      hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
      pendingModules: [...statusSnapshot.pendingModules],
      pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
    };
  }

  async function getDetailedStatus({ forceRefresh = false } = {}) {
    const activeWorldId = resolveActiveWorldId();
    if (!isCloudMode()) {
      const reg = getRegistry();
      const worldList = Array.isArray(reg?.worldList) ? reg.worldList : [];
      return {
        ok: true,
        cloudMode: false,
        isCloudMode: false,
        mode: 'offline',
        wbName: getDefaultWorldbookName(),
        version: _ksCwbSafeText(reg?.meta?.version, KS_CLOUD_WB_VERSION),
        activeWorldId,
        core: { mounted: true, unverifiedLegacy: false, entryCount: 16, totalEntryCount: 16, sha256: '', shortHash: '', latestSha256: '', hasUpdate: false },
        worlds: worldList.map((w) => ({
          id: w.id,
          worldId: w.id,
          name: w.name || getWorldDisplayName(w.id),
          mounted: true,
          isActive: w.id === activeWorldId,
          entryCount: 0,
          totalEntryCount: 0,
          sha256: '',
          shortHash: 'offline',
          latestSha256: '',
          latestShortHash: '',
          hasUpdate: false,
          legacyDetected: false,
          unverifiedLegacy: false,
        })),
        mountedWorlds: {},
        mountedWorldIds: worldList.map((w) => w.id),
        unmountedWorldIds: [],
        allMounted: true,
        customEntryCount: 0,
        hasPendingUpdate: false,
        pendingModules: [],
        pendingReason: '',
      };
    }

    try {
      const { manifest, version } = await loadManifest({ force: Boolean(forceRefresh) });
      const wbApi = getWbApi();
      let wbName = '';
      try {
        const bound = await wbApi.getCharWorldbookNames?.('current');
        wbName = _ksCwbSafeText(bound?.primary).trim();
      } catch {
        wbName = '';
      }
      wbName = wbName || getDefaultWorldbookName();
      let entries = [];
      try {
        entries = _ksCwbEntryList(await wbApi.getWorldbook?.(wbName));
      } catch {
        entries = [];
      }
      const inspection = inspectWorldbookState(entries, manifest);
      updateStatusSnapshot(wbName, manifest, inspection);

      const worldsList = Object.values(inspection.worlds).map((w) => ({
        ...w,
        worldId: w.id,
        isActive: w.id === activeWorldId,
      }));
      return {
        ok: true,
        cloudMode: true,
        isCloudMode: true,
        mode: 'cloud',
        wbName,
        version,
        activeWorldId,
        core: inspection.core,
        worlds: worldsList,
        mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
        mountedWorldIds: [...inspection.mountedWorldIds],
        unmountedWorldIds: [...inspection.unmountedWorldIds],
        allMounted: inspection.unmountedWorldIds.length === 0,
        customEntryCount: inspection.customEntryCount,
        hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
        pendingModules: [...statusSnapshot.pendingModules],
        pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
      };
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return {
        ok: false,
        cloudMode: true,
        isCloudMode: true,
        mode: 'cloud',
        wbName: statusSnapshot.wbName || getDefaultWorldbookName(),
        version: statusSnapshot.cardVersion,
        activeWorldId,
        reason: msg,
        worlds: [],
        mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
        mountedWorldIds: [...statusSnapshot.mountedWorldIds],
        unmountedWorldIds: [],
        allMounted: false,
        customEntryCount: statusSnapshot.customEntryCount,
        hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
        pendingModules: [...statusSnapshot.pendingModules],
        pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
      };
    }
  }

  function destroy() {
    destroyed = true;
    try {
      const doc = H?.document || (typeof document !== 'undefined' ? document : null);
      const modal = doc?.getElementById?.('ks-cloud-wb-upgrade-modal');
      if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    } catch {
      // ignore
    }
    if (H && H.__KS_CLOUD_WB__ === api) {
      try {
        delete H.__KS_CLOUD_WB__;
      } catch {
        H.__KS_CLOUD_WB__ = undefined;
      }
    }
  }

  const api = {
    version: KS_CLOUD_WB_VERSION,
    isCloudMode,
    getStatus,
    getDetailedStatus,
    prefetchWorldShards,
    ensureWorldsMounted,
    mountWorld,
    mountAllWorlds,
    unmountWorld,
    checkAndSyncMountedWorldbooks,
    destroy,
  };

  if (H && typeof H === 'object') {
    H.__KS_CLOUD_WB__ = api;
  }
  return api;
}
