// 多世界双域图床媒体助手（主域 domestic -> 备域 CDN -> 纯色字母兜底）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖，纯安全 DOM 操作）。

export const KS_MEDIA_PRIMARY_ORIGIN = 'https://pic.91qubaobao.com';
export const KS_MEDIA_FALLBACK_ORIGIN = 'https://img.ghuaoi.cc.cd';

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

export function toFallbackMediaUrl(url) {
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

export function resolveImageCandidates(primaryUrl, hostRef) {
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

export function attachDualDomainImage(imgEl, primaryUrl, options = {}) {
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

export function getCharacterPortraitUrl(charId, formName, registry) {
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

export function getCharacterWidePortraitUrl(charId, formName, registry) {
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

export function getCharacterAvatarCrop(charId, registry) {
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
