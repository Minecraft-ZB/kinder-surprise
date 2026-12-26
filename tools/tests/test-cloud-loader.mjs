import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {
  PROJECT_ROOT,
  createMockHost,
  mountHtml,
  loadZodSchemaInMock,
  runScriptInMockHost,
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  serializeCompactRegistry,
  hydrateCompactRegistry,
} from '../../src/scripts/shared/registry-hydrator.js';
import { getCompiledRegistrySnapshot } from '../../src/registry/index.mjs';
import { assembleCardFromSrc } from '../build.mjs';

const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const CLOUD_LOADER_TEMPLATE = fs.readFileSync(path.join(SRC_DIR, 'scripts', 'cloud-loader.template.js'), 'utf8');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');

function sha256Hex(text) {
  return crypto.createHash('sha256').update(Buffer.from(String(text), 'utf8')).digest('hex');
}

function compileCloudLoader(scriptKey, displayName, cardVersion = '0.4.0', verifyToken = '') {
  return CLOUD_LOADER_TEMPLATE
    .replaceAll('__KS_SCRIPT_KEY__', scriptKey)
    .replaceAll('__KS_DISPLAY_NAME__', displayName)
    .replaceAll('__KS_CARD_VERSION__', cardVersion)
    .replaceAll('__KS_VERIFY_TOKEN__', verifyToken);
}

function createInMemoryIndexedDb() {
  const databases = new Map();
  return {
    _databases: databases,
    open(name) {
      const req = {
        result: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };
      queueMicrotask(() => {
        let stores = databases.get(name);
        const isNew = !stores;
        if (!stores) {
          stores = new Map();
          databases.set(name, stores);
        }
        const db = {
          onversionchange: null,
          objectStoreNames: {
            contains: s => stores.has(s),
          },
          createObjectStore(s) {
            if (!stores.has(s)) stores.set(s, new Map());
          },
          close() {},
          transaction(storeList) {
            const names = Array.isArray(storeList) ? storeList : [storeList];
            names.forEach(s => { if (!stores.has(s)) stores.set(s, new Map()); });
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore(sName) {
                const map = stores.get(sName);
                return {
                  get(key) {
                    const gReq = { onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      const val = map.has(key) ? structuredClone(map.get(key)) : undefined;
                      gReq.onsuccess?.({ target: { result: val } });
                    });
                    return gReq;
                  },
                  put(val, key) {
                    map.set(key, structuredClone(val));
                    return {};
                  },
                  clear() {
                    map.clear();
                    return {};
                  },
                };
              },
            };
            setTimeout(() => { tx.oncomplete?.(); }, 0);
            return tx;
          },
        };
        req.result = db;
        if (isNew && typeof req.onupgradeneeded === 'function') {
          req.onupgradeneeded();
        }
        req.onsuccess?.();
      });
      return req;
    },
  };
}

function createCloudVmHost({
  hostname = '127.0.0.1',
  indexedDB = createInMemoryIndexedDb(),
  baseOverride = null,
  testExecutor = null,
  customFetch = null,
} = {}) {
  const lsMap = new Map();
  const toasts = { info: [], warning: [], error: [], success: [] };
  const host = {
    location: { hostname },
    localStorage: {
      getItem: k => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => { lsMap.set(k, String(v)); },
      removeItem: k => { lsMap.delete(k); },
    },
    indexedDB,
    toastr: {
      info: (m, t) => toasts.info.push({ m, t }),
      warning: (m, t) => toasts.warning.push({ m, t }),
      error: (m, t) => toasts.error.push({ m, t }),
      success: (m, t) => toasts.success.push({ m, t }),
    },
    crypto: globalThis.crypto,
    TextEncoder: globalThis.TextEncoder,
    AbortController: globalThis.AbortController,
    URL: globalThis.URL,
    Blob: globalThis.Blob,
    fetch: customFetch || globalThis.fetch,
    setTimeout,
    clearTimeout,
    console,
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Set,
    Map,
    Math,
    JSON,
    Promise,
    Uint8Array,
    Error,
    encodeURIComponent,
    unescape,
  };
  if (baseOverride !== null) host.__KS_CLOUD_BASE_OVERRIDE__ = baseOverride;
  if (testExecutor) host.__KS_CLOUD_TEST_EXECUTOR__ = testExecutor;
  host.window = host;
  host.parent = host;
  host.globalThis = host;
  return { host, toasts, lsMap };
}

function runLoaderInVm(host, loaderCode, filename = 'cloud-loader.js') {
  const ctx = vm.isContext(host) ? host : vm.createContext(host);
  new vm.Script(loaderCode, { filename }).runInContext(ctx);
}

async function waitForCondition(predicate, timeoutMs = 4000, stepMs = 15) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await new Promise(r => setTimeout(r, stepMs));
  }
  return Boolean(predicate());
}

function buildMockCloudBundle(version, {
  openingTag = 'OPENING_BODY',
  consoleTag = 'CONSOLE_BODY',
  coreExtra = {},
} = {}) {
  const coreObj = {
    schemaVersion: 1,
    meta: { version, defaultWorldId: 'silver-palace' },
    worldOrder: ['silver-palace'],
    ...coreExtra,
  };
  const spWorldObj = {
    id: 'silver-palace',
    name: '白银之城',
    version,
  };
  const coreText = JSON.stringify(coreObj);
  const spText = JSON.stringify(spWorldObj);
  const openingCode = `/* KS_OPENING_${version} */ globalThis.__RAN_OPENING__ = '${openingTag}';`;
  const consoleCode = `/* KS_CONSOLE_${version} */ globalThis.__RAN_CONSOLE__ = '${consoleTag}';`;

  const makeEntry = (file, txt, verifyToken) => {
    const sha = sha256Hex(txt);
    return {
      file,
      sha256: sha,
      shortHash: sha.slice(0, 8),
      bytes: Buffer.byteLength(txt, 'utf8'),
      verifyToken,
    };
  };

  const openSha = sha256Hex(openingCode).slice(0, 8);
  const consSha = sha256Hex(consoleCode).slice(0, 8);
  const coreSha = sha256Hex(coreText).slice(0, 8);
  const spSha = sha256Hex(spText).slice(0, 8);

  const openFile = `scripts/ks-opening.${openSha}.js`;
  const consFile = `scripts/ks-console.${consSha}.js`;
  const coreFile = `registry/core.${coreSha}.json`;
  const spFile = `registry/worlds/silver-palace.${spSha}.json`;

  const manifestObj = {
    schemaVersion: 1,
    version,
    generatedAt: `deterministic-${version}`,
    scripts: {
      opening: makeEntry(openFile, openingCode, `KS_OPENING_${version}`),
      console: makeEntry(consFile, consoleCode, `KS_CONSOLE_${version}`),
    },
    registry: {
      core: makeEntry(coreFile, coreText, 'schemaVersion'),
      worlds: {
        'silver-palace': makeEntry(spFile, spText, 'silver-palace'),
      },
    },
  };

  const files = {
    'manifest.json': JSON.stringify(manifestObj),
    [openFile]: openingCode,
    [consFile]: consoleCode,
    [coreFile]: coreText,
    [spFile]: spText,
  };
  return { manifestObj, files, openFile, consFile, coreFile, spFile };
}

async function startLocalCloudServer(handler) {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

// ============================================================================
// Test 1 (Group ①): registry-hydrator.js compact serialization + 100% lossless hydration
// ============================================================================
test('v0.4.0 组①: registry-hydrator.js 紧凑序列化 (<800KB / core<15KB / 零裸图床前缀 / 零预编码SVG) 与 100% deepStrictEqual 水合等价', () => {
  const fullSnapshot = getCompiledRegistrySnapshot();
  const compact = serializeCompactRegistry(fullSnapshot);

  assert.ok(compact && compact.core && compact.worlds, 'serializeCompactRegistry 必须返回 { core, worlds }');
  const coreJson = JSON.stringify(compact.core);
  const worldEntries = Object.entries(compact.worlds);
  assert.equal(worldEntries.length, 4, '紧凑序列化必须精准产出 4 份世界分片');

  const coreBytes = Buffer.byteLength(coreJson, 'utf8');
  let totalBytes = coreBytes;
  const allSerializedParts = [coreJson];
  for (const [wid, wData] of worldEntries) {
    const wJson = JSON.stringify(wData);
    const wBytes = Buffer.byteLength(wJson, 'utf8');
    assert.ok(wBytes > 1024, `世界分片 ${wid} 不能为空`);
    totalBytes += wBytes;
    allSerializedParts.push(wJson);
  }

  assert.ok(coreBytes < 15 * 1024, `组①: core.json 体积必须 < 15 KB，实际 ${coreBytes} B`);
  assert.ok(totalBytes < 800 * 1024, `组①: core + 4 世界分片总压缩体积必须 < 800 KB（含 107 位 3D 服饰与 15 人 31 形态覆写），实际 ${totalBytes} B`);

  const combinedText = allSerializedParts.join('\n');
  assert.equal(combinedText.includes('https://pic.91qubaobao.com/i/'), false, '组①: 紧凑序列化结果严禁残留裸主域图床前缀 https://pic.91qubaobao.com/i/');
  assert.equal(combinedText.includes('data:image/svg+xml'), false, '组①: 紧凑序列化结果严禁残留预编码 SVG data URI');

  const hydrated = hydrateCompactRegistry(compact.core, compact.worlds);
  assert.deepStrictEqual(hydrated, fullSnapshot, '组①: hydrateCompactRegistry(core, worlds) 必须与完整注册表快照 100% 深度等价');
  assert.equal(Object.isFrozen(hydrated), true, '水合产物顶层必须深度冻结');
  assert.equal(Object.isFrozen(hydrated.characters), true, '水合产物 characters 必须深度冻结');
});

// ============================================================================
// Test 2 (Group ②): Multi-source 503 failover + 5-second single-flight manifest.json dedup
// ============================================================================
test('v0.4.0 组②: 云端 Loader 主源 503 自动切换备源 + 5 秒跨 Loader 单飞 manifest.json 复用', async () => {
  const bundle = buildMockCloudBundle('0.4.0');
  const hits = { primary: {}, backup: {} };

  const srv = await startLocalCloudServer((req, res) => {
    const urlPath = (req.url || '').replace(/^\/+/, '');
    if (urlPath.startsWith('primary/')) {
      const rel = urlPath.slice('primary/'.length);
      hits.primary[rel] = (hits.primary[rel] || 0) + 1;
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Service Unavailable');
      return;
    }
    if (urlPath.startsWith('backup/')) {
      const rel = urlPath.slice('backup/'.length);
      hits.backup[rel] = (hits.backup[rel] || 0) + 1;
      if (Object.prototype.hasOwnProperty.call(bundle.files, rel)) {
        res.writeHead(200, { 'Content-Type': rel.endsWith('.json') ? 'application/json' : 'text/javascript' });
        res.end(bundle.files[rel]);
        return;
      }
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const executed = [];
    const { host, toasts } = createCloudVmHost({
      baseOverride: [`${srv.origin}/primary`, `${srv.origin}/backup`],
      testExecutor: (src, key) => {
        executed.push({ key, src });
      },
    });

    runLoaderInVm(host, compileCloudLoader('opening', '开局与世界引擎', '0.4.0', 'KS_OPENING_0.4.0'), 'opening-loader.js');
    runLoaderInVm(host, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'), 'console-loader.js');

    const ok = await waitForCondition(() => executed.length === 2, 4000);
    assert.equal(ok, true, `组②: opening 与 console 双 Loader 均应经备源成功执行，实际执行 ${executed.length} 个`);
    assert.ok(hits.primary['manifest.json'] >= 1, '应先尝试主源 manifest.json');
    assert.equal(hits.backup['manifest.json'], 1, `组②: 并发双 Loader 在 5 秒单飞窗口内仅应请求 1 次备源 manifest.json，实际 ${hits.backup['manifest.json']} 次`);
    assert.equal(host.__KS_CLOUD_REGISTRY_PARTS__?.core?.meta?.version, '0.4.0', 'opening Loader 必须水合并挂载 __KS_CLOUD_REGISTRY_PARTS__');
    assert.ok(host.__KS_CLOUD_REGISTRY_PARTS__?.worlds?.['silver-palace'], '必须挂载世界分片 silver-palace');
    assert.equal(toasts.error.length, 0, '备源兜底成功时不应弹出错误提示');
  } finally {
    await srv.close();
  }
});

// ============================================================================
// Test 3 (Group ③): SHA-256 tamper rejection (primary tampered -> backup ok; all tampered -> refuse + error)
// ============================================================================
test('v0.4.0 组③: SHA-256 篡改拦截（主源篡改自动切换健康备源；全源篡改坚决拒执行并弹 error）', async () => {
  const bundle = buildMockCloudBundle('0.4.0');
  let mode = 'primary-tampered';

  const srv = await startLocalCloudServer((req, res) => {
    const urlPath = (req.url || '').replace(/^\/+/, '');
    const isPrimary = urlPath.startsWith('primary/');
    const rel = urlPath.replace(/^(?:primary|backup)\//, '');
    if (!Object.prototype.hasOwnProperty.call(bundle.files, rel)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    let body = bundle.files[rel];
    if (rel === bundle.consFile) {
      if (mode === 'primary-tampered' && isPrimary) {
        body = `${body}\n/* EVIL_TAMPERED_BYTE */`;
      } else if (mode === 'all-tampered') {
        body = `${body}\n/* ALL_MIRRORS_TAMPERED */`;
      }
    }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(body);
  });

  try {
    // Sub-case A: Primary tampered -> backup succeeds
    const execA = [];
    const { host: hostA, toasts: toastsA } = createCloudVmHost({
      baseOverride: {
        manifestBases: [`${srv.origin}/backup`],
        assetBases: [`${srv.origin}/primary`, `${srv.origin}/backup`],
      },
      testExecutor: (src, key) => execA.push({ key, src }),
    });
    runLoaderInVm(hostA, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'), 'console-a.js');
    assert.equal(await waitForCondition(() => execA.length === 1, 4000), true, '组③A: 主源脚本被篡改后必须自动回退至健康备源并执行');
    assert.equal(execA[0].src.includes('EVIL_TAMPERED_BYTE'), false, '组③A: 执行脚本严禁包含主源篡改内容');
    assert.equal(toastsA.error.length, 0);

    // Sub-case B: ALL sources tampered -> refuses execution + error toast
    mode = 'all-tampered';
    const execB = [];
    const { host: hostB, toasts: toastsB } = createCloudVmHost({
      baseOverride: {
        manifestBases: [`${srv.origin}/backup`],
        assetBases: [`${srv.origin}/primary`, `${srv.origin}/backup`],
      },
      testExecutor: (src, key) => execB.push({ key, src }),
    });
    runLoaderInVm(hostB, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'), 'console-b.js');
    assert.equal(await waitForCondition(() => toastsB.error.length >= 1, 4000), true, '组③B: 全源 SHA-256 篡改时必须触发 toastr.error 报错');
    assert.equal(execB.length, 0, '组③B: 全源 SHA-256 校验失败严禁执行任何脚本');
    assert.equal(hostB.__KS_CLOUD_SYNC__?.getStatus()?.scripts?.console?.loadMode, 'error');
  } finally {
    await srv.close();
  }
});

// ============================================================================
// Test 4 (Group ④): IndexedDB ksCloudCacheV1 0ms Cache-First + Offline fallback + SWR + checkNow opening-first reload
// ============================================================================
test('v0.4.0 组④: IndexedDB ksCloudCacheV1 0ms 缓存热启 + 全源断网降级去重提示 + 后台 SWR + checkNow 先重载 opening 再重载其余模块', async () => {
  const bundleV040 = buildMockCloudBundle('0.4.0', { openingTag: 'OPEN_040', consoleTag: 'CONS_040' });
  const bundleV041 = buildMockCloudBundle('0.4.1', { openingTag: 'OPEN_041', consoleTag: 'CONS_041' });
  let activeMode = 'v040';

  const srv = await startLocalCloudServer((req, res) => {
    if (activeMode === 'offline') {
      res.writeHead(503);
      res.end('Offline');
      return;
    }
    const rel = (req.url || '').replace(/^\/+/, '');
    const active = activeMode === 'v041' ? bundleV041 : bundleV040;
    if (Object.prototype.hasOwnProperty.call(active.files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(active.files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const sharedIdb = createInMemoryIndexedDb();

    // 1. Cold start -> populates ksCloudCacheV1 with v0.4.0
    const coldExec = [];
    const { host: hostCold } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (src, key) => coldExec.push({ key, src }),
    });
    runLoaderInVm(hostCold, compileCloudLoader('opening', '开局与世界引擎', '0.4.0', 'KS_OPENING_0.4.0'));
    runLoaderInVm(hostCold, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'));
    assert.equal(await waitForCondition(() => coldExec.length === 2, 4000), true, '冷启动应缓存并执行 v0.4.0 opening + console');
    assert.equal(hostCold.__KS_CLOUD_SYNC__.getStatus().scripts.opening.loadMode, 'initial');

    // 2. Full-offline 0ms Cache-First hot start -> executes immediately from cache + single deduplicated offline warning!
    activeMode = 'offline';
    const offlineExec = [];
    const { host: hostOffline, toasts: toastsOffline } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (src, key) => offlineExec.push({ key, src }),
    });
    runLoaderInVm(hostOffline, compileCloudLoader('opening', '开局与世界引擎', '0.4.0', 'KS_OPENING_0.4.0'));
    runLoaderInVm(hostOffline, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'));
    assert.equal(await waitForCondition(() => offlineExec.length === 2, 4000), true, '组④: 全源断网下必须从 IndexedDB 缓存热启执行全部模块');
    await hostOffline.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(toastsOffline.warning.length, 1, `组④: 全源断网双 Loader 降级提示必须去重仅弹 1 次，实际 ${toastsOffline.warning.length} 次`);
    assert.ok(toastsOffline.warning[0].m.includes('离线缓存模式'), `离线降级文案异常：${toastsOffline.warning[0].m}`);

    // 3. Background SWR detects v0.4.1 -> caches silently + checkNow({ forceReload: true }) reloads opening BEFORE console!
    activeMode = 'v041';
    const swrExec = [];
    const { host: hostSwr, toasts: toastsSwr } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (src, key) => swrExec.push({ key, src }),
    });
    runLoaderInVm(hostSwr, compileCloudLoader('opening', '开局与世界引擎', '0.4.0', 'KS_OPENING_0.4.0'));
    runLoaderInVm(hostSwr, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'));
    assert.equal(await waitForCondition(() => swrExec.length === 2, 4000), true, '热启动必须立刻运行本地缓存 v0.4.0');
    assert.equal(swrExec.every(x => x.src.includes('0.4.0')), true, '热启动首批运行必须是缓存版 v0.4.0');

    await hostSwr.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(toastsSwr.info.length, 1, '后台 SWR 静默缓存新版 v0.4.1 后应去重轻提示 1 次');
    assert.ok(toastsSwr.info[0].m.includes('v0.4.1'));

    // Trigger manual checkNow({ forceReload: true }) -> MUST reload opening strictly BEFORE console!
    const reloadOrder = [];
    hostSwr.__KS_CLOUD_TEST_EXECUTOR__ = (src, key) => {
      reloadOrder.push({ key, hasV041: src.includes('0.4.1') });
    };
    const checkRes = await hostSwr.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(checkRes.ok, true);
    assert.equal(checkRes.updated, true);
    assert.equal(checkRes.version, '0.4.1');
    assert.deepEqual([...checkRes.reloaded], ['opening', 'console'], `组④: checkNow 热重载必须严格先重载 opening 再重载 console，实际：${JSON.stringify(checkRes.reloaded)}`);
    assert.deepEqual(reloadOrder.map(x => x.key), ['opening', 'console']);
    assert.equal(reloadOrder.every(x => x.hasV041), true);
    assert.equal(hostSwr.__KS_CLOUD_REGISTRY_PARTS__?.core?.meta?.version, '0.4.1', 'checkNow 必须同步更新 __KS_CLOUD_REGISTRY_PARTS__ 至 v0.4.1');

    // Idempotent second checkNow -> updated: false, reloaded: []
    const secondCheck = await hostSwr.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(secondCheck.ok, true);
    assert.equal(secondCheck.updated, false, '重复调用 checkNow 应幂等返回 updated: false');
    assert.deepEqual([...secondCheck.reloaded], []);
  } finally {
    await srv.close();
  }
});

// ============================================================================
// Test 5 (Group ⑤): Security boundary (non-localhost ignores hooks + zero 91qubaobao / eval / new Function)
// ============================================================================
test('v0.4.0 组⑤: 云端安全边界（非 localhost/127.0.0.1 强忽略测试覆盖钩子 + Loader/Hydrator 零 91qubaobao.com / eval / new Function）', async () => {
  // 1. Static security checks on cloud-loader.template.js & registry-hydrator.js
  const hydratorSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', 'shared', 'registry-hydrator.js'), 'utf8');
  for (const [label, src] of [
    ['cloud-loader.template.js', CLOUD_LOADER_TEMPLATE],
    ['registry-hydrator.js', hydratorSrc],
  ]) {
    assert.equal(/\beval\s*\(/.test(src), false, `组⑤: ${label} 严禁使用 eval()`);
    assert.equal(/\bnew\s+Function\b/.test(src), false, `组⑤: ${label} 严禁使用 new Function`);
    assert.equal(/\.innerHTML\b/.test(src), false, `组⑤: ${label} 严禁使用 innerHTML`);
    assert.equal(/奇趣/.test(src), false, `组⑤: ${label} 严禁包含「奇趣」`);
  }
  assert.equal(CLOUD_LOADER_TEMPLATE.includes('91qubaobao.com'), false, '组⑤: cloud-loader.template.js 严禁硬编码 91qubaobao.com');
  assert.ok(Buffer.byteLength(CLOUD_LOADER_TEMPLATE, 'utf8') < 11 * 1024, 'cloud-loader.template.js 单壳模板体积必须 < 11 KB');

  // 2. Runtime non-localhost host MUST ignore __KS_CLOUD_BASE_OVERRIDE__ and __KS_CLOUD_TEST_EXECUTOR__!
  const fetchedUrls = [];
  let testExecutorCalled = 0;
  const { host, toasts } = createCloudVmHost({
    hostname: 'sillytavern.example.com',
    baseOverride: 'http://127.0.0.1:59999/evil',
    testExecutor: () => { testExecutorCalled += 1; },
    customFetch: async url => {
      fetchedUrls.push(String(url));
      throw new Error('blocked-in-test');
    },
  });

  runLoaderInVm(host, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_0.4.0'), 'non-local.js');
  assert.equal(await waitForCondition(() => toasts.error.length >= 1, 4000), true, '非本机域名拉取失败应进入错误分支');
  assert.ok(fetchedUrls.length >= 2, '应尝试内置官方多源地址');
  assert.equal(fetchedUrls.some(u => u.includes('127.0.0.1:59999')), false, `组⑤: 非 localhost 域名严禁采用 __KS_CLOUD_BASE_OVERRIDE__，实际请求：${fetchedUrls.join(', ')}`);
  assert.ok(fetchedUrls[0].startsWith('https://ks.ghuaoi.cc.cd/v1/manifest.json'), `组⑤: 非本机域名首源必须走官方 ks.ghuaoi.cc.cd，实际：${fetchedUrls[0]}`);
  assert.equal(testExecutorCalled, 0, '组⑤: 非 localhost 域名严禁执行 __KS_CLOUD_TEST_EXECUTOR__');
});

// ============================================================================
// Test 6 (Group ⑥): 03_zod_schema.js pure async IIFE + 5-mirror failover + HOST.__KS_ZOD_CLEANUP__ zero-leak hot reload
// ============================================================================
test('v0.4.0 组⑥: 03_zod_schema.js 无顶层 import 异步 IIFE + 5 镜像故障切换 + HOST.__KS_ZOD_CLEANUP__ 热重载 0 泄漏', async () => {
  const rawZod = fs.readFileSync(path.join(SRC_DIR, 'scripts', '03_zod_schema.js'), 'utf8');
  assert.equal(/^\s*import\s+/m.test(rawZod), false, '组⑥: 03_zod_schema.js 严禁包含顶层 ESM import 语句');
  assert.equal(/^\s*export\s+/m.test(rawZod), false, '组⑥: 03_zod_schema.js 严禁包含顶层 ESM export 语句');
  for (const mirrorHost of [
    'cdn.jsdelivr.net',
    'fastly.jsdelivr.net',
    'gcore.jsdelivr.net',
    'testingcf.jsdelivr.net',
    'jsdelivr.b-cdn.net',
  ]) {
    assert.ok(rawZod.includes(mirrorHost), `组⑥: 03_zod_schema.js 必须内置镜像源 ${mirrorHost}`);
  }

  // 1. Hot-reload zero-leak check via HOST.__KS_ZOD_CLEANUP__
  const sharedHost = {};
  await loadZodSchemaInMock({ host: sharedHost, mountRegistry: false });
  assert.equal(typeof sharedHost.__KS_ZOD_CLEANUP__, 'function', '03_zod_schema.js 必须注册 HOST.__KS_ZOD_CLEANUP__');
  assert.equal(sharedHost.__KS_REGISTRY_LISTENERS__?.length, 1, '首次冷加载应挂载 1 个 __KS_REGISTRY_LISTENERS__');

  await loadZodSchemaInMock({ host: sharedHost, mountRegistry: false });
  assert.equal(sharedHost.__KS_REGISTRY_LISTENERS__?.length, 1, '组⑥: 热重载二次执行必须自动清理旧监听器，保持严格 1 个（0 泄漏）');

  sharedHost.__KS_ZOD_CLEANUP__();
  assert.equal(sharedHost.__KS_REGISTRY_LISTENERS__?.length, 0, '组⑥: 调用 __KS_ZOD_CLEANUP__ 后监听器数组必须彻底清零');
  assert.equal(sharedHost.__KS_ZOD_CLEANUP__, undefined, '调用 __KS_ZOD_CLEANUP__ 后句柄应自动摘除');

  // 2. 5-mirror failover check: mirrors 1..4 fail with 503, mirror 5 (jsdelivr.b-cdn.net) succeeds & registers schema!
  const triedMirrors = [];
  let mirror5Schema = null;
  const blobPayloads = new Map();
  let blobSeq = 0;

  const mirrorHost = {
    Mvu: { events: {} },
    registerVariableSchema: () => {},
  };
  const origMirrorHook = globalThis.__KS_TEST_MIRROR5_CAPTURE__;
  globalThis.__KS_TEST_MIRROR5_CAPTURE__ = s => { mirror5Schema = s; };
  try {
    const res = await loadZodSchemaInMock({
      host: mirrorHost,
      mountRegistry: true,
      registerMvuSchema: undefined, // force async mirror loader path!
      sandboxOverrides: {
        fetch: async url => {
          const u = String(url);
          triedMirrors.push(u);
          if (triedMirrors.length < 5) {
            return { ok: false, status: 503, text: async () => 'mirror down' };
          }
          return {
            ok: true,
            status: 200,
            text: async () => 'export function registerMvuSchema(schema) { globalThis.__KS_TEST_MIRROR5_CAPTURE__(schema); }',
          };
        },
        Blob: class MockBlob {
          constructor(parts) { this._text = parts.join(''); }
        },
        URL: Object.assign(function MockURL(input, base) { return new URL(input, base); }, {
          createObjectURL(blob) {
            const dataUrl = `data:text/javascript;charset=utf-8,${encodeURIComponent(blob._text)}`;
            blobPayloads.set(dataUrl, ++blobSeq);
            return dataUrl;
          },
          revokeObjectURL(u) {
            blobPayloads.delete(u);
          },
        }),
      },
    });
    assert.ok(res.sandbox.__KS_ZOD_SCHEMA__, 'IIFE 必须发布 globalThis.__KS_ZOD_SCHEMA__');
    const registered = await waitForCondition(() => Boolean(mirror5Schema), 4000);
    assert.equal(registered, true, '组⑥: 前 4 个镜像失败后第 5 镜像 (jsdelivr.b-cdn.net) 必须成功接管并注册 Schema');
    assert.equal(triedMirrors.length, 5, `组⑥: 应按序尝试全部 5 个镜像源，实际尝试 ${triedMirrors.length} 次`);
    assert.ok(triedMirrors[4].includes('jsdelivr.b-cdn.net'), `第 5 次回退必须命中 jsdelivr.b-cdn.net，实际：${triedMirrors[4]}`);
    assert.equal(typeof mirrorHost.__KS_REGISTER_MVU_SCHEMA__, 'function', '成功后应缓存 HOST.__KS_REGISTER_MVU_SCHEMA__');
    assert.equal(blobPayloads.size, 0, '加载完毕后 finally 必须 revokeObjectURL 零泄漏');
    mirrorHost.__KS_ZOD_CLEANUP__?.();
  } finally {
    if (origMirrorHook === undefined) delete globalThis.__KS_TEST_MIRROR5_CAPTURE__;
    else globalThis.__KS_TEST_MIRROR5_CAPTURE__ = origMirrorHook;
  }
});

// ============================================================================
// Test 7 (Group ⑦): v0.3.9 P2 lightbox mask button hidden + CSS [hidden] + checkCloudUpdates & /ks-cloud-update
// ============================================================================
test('v0.4.0 组⑦: v0.3.9 P2 回归（洛琪希/伊冯灯箱面具按钮 hidden===true + 双源 [hidden] CSS + 女管理员可切换）与 检查云端更新 / /ks-cloud-update 双模式反馈', async () => {
  const snap = getCompiledRegistrySnapshot();
  const baseStat = {
    元数据: { schema版本: 1, 卡版本: '0.4.3', 身份锁定: true, 当前世界ID: 'mushoku-tensei', 跨界嘉宾配置: { 启用: false, 嘉宾名单: [] } },
    世界: {
      作品ID: 'mushoku-tensei',
      大版本: '无职转生',
      小版本: '无职转生',
      章节号: 5,
      章节名: '第五章 · 家族新篇',
      地点: { id: 'MT-LOC-001', 显示名: '拉诺亚魔法大学-宅邸' },
      时间点: '甲龙历 422 年 · 10:00',
      模式: '自由',
    },
    主角: { 身份模式: '自建', 姓名: '云端旅人', 性别: '男', 外貌简述: '旅人', 持有: { 金钱: 1500, 装备: {}, 背包: {}, 资产: {} } },
    持有: { 金钱: 1500, 装备: {}, 背包: {}, 素材: {}, 资产: {}, 特殊货币: { cross_beacon: 10 }, _收支账本: [] },
    剧情状态: { 当前节点: '宅邸休憩', 关键事件: [], 待处理事件: {}, 线索列表: [], 章节推进历史: [] },
    角色状态: {
      'MT-CHAR-ROXY-001': { 显示名: '洛琪希', 当前形态: '常态', 当前在场: true, 初始装备已载入: true, 好感度: 50, 信任度: 55, 情欲度: 10, 心里话: '魔导书整理好了。', 已知信息: {}, 即时状态: {} },
      'EF-CHAR-YVONNE-001': { 显示名: '伊冯', 当前形态: '常态', 当前在场: true, 初始装备已载入: true, 好感度: 50, 信任度: 55, 情欲度: 10, 心里话: '实验数据一切正常。', 已知信息: {}, 即时状态: {} },
      'EF-CHAR-ENDMIN-F-001': { 显示名: '女管理员', 当前形态: '常态', 当前在场: true, 初始装备已载入: true, 好感度: 50, 信任度: 55, 情欲度: 10, 心里话: '协议校验完毕。', 已知信息: {}, 即时状态: {} },
    },
    关系网: {},
    控制: { 原著主角处理模式: '存在且不顶替', 排除角色ID列表: [], 排除后主线交接策略: '主角顺位接管' },
    通讯: { 联系人: {}, 消息记录: {}, 论坛帖子: [], 赏金任务: [] },
  };

  const env = createMockHost({
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v040-p2-mask-and-cloud-sync' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) }];

  try {
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    mountHtml(mes0, STATUS_SHELL_HTML);
    chatBox.appendChild(mes0);
    env.document.body.appendChild(chatBox);

    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.3');

    // 1. P2 Lightbox mask button hidden for Roxy & Yvonne (no masked variants), visible & toggleable for Endministrator-F!
    for (const [cid, name] of [['MT-CHAR-ROXY-001', '洛琪希'], ['EF-CHAR-YVONNE-001', '伊冯']]) {
      const cat = api.getCharacterVariantCatalog(cid, '', { safeMode: false });
      assert.ok(cat.length >= 2, `${name} 应为多差分角色`);
      const res = api.openImageLightbox({ title: name, charId: cid, catalog: cat, activeVariantId: 'default' });
      assert.equal(res?.ok, true);
      const lb = env.document.getElementById('ks-lightbox-overlay');
      const maskBtn = lb.querySelector('[data-ks-lightbox-action="toggle-mask"]');
      assert.ok(maskBtn, '灯箱内应挂载面具按钮节点');
      assert.equal(maskBtn.hidden, true, `组⑦(v0.3.9 P2): 无面具角色 ${name} 灯箱面具按钮必须严格 hidden === true`);
      api.closeLightbox();
    }

    const endminCat = api.getCharacterVariantCatalog('EF-CHAR-ENDMIN-F-001', '', { safeMode: false });
    api.openImageLightbox({ title: '女管理员', charId: 'EF-CHAR-ENDMIN-F-001', catalog: endminCat, activeVariantId: 'default' });
    const lbEndmin = env.document.getElementById('ks-lightbox-overlay');
    const endminMaskBtn = lbEndmin.querySelector('[data-ks-lightbox-action="toggle-mask"]');
    assert.equal(endminMaskBtn.hidden, false, '组⑦(v0.3.9 P2): 女管理员灯箱面具按钮必须可见 (hidden === false)');
    endminMaskBtn.click();
    assert.equal(endminMaskBtn.getAttribute('aria-pressed'), 'true', '点击女管理员灯箱面具按钮应切换至戴面具态');
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_masked');
    api.closeLightbox();

    // Dual-source CSS [hidden] hard-hide guarantee in both status-bar-shell.html & #ks-console-style!
    const consoleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    const hiddenRule = '.ks-lightbox-mask-btn[hidden],.custom-ks-lightbox-mask-btn[hidden]{display:none!important}';
    assert.ok(STATUS_SHELL_HTML.includes(hiddenRule), '组⑦: status-bar-shell.html 必须包含灯箱面具按钮 [hidden] 硬隐藏规则');
    assert.ok(consoleCss.includes(hiddenRule), '组⑦: #ks-console-style 必须同步镜像灯箱面具按钮 [hidden] 硬隐藏规则');

    // 2. Offline mode vs Cloud mode feedback for 「检查云端更新」 button & /ks-cloud-update slash command
    const cloudSlashCmd = env.spies.slashCommands.get('ks-cloud-update');
    assert.ok(cloudSlashCmd, '组⑦: 必须注册斜杠命令 /ks-cloud-update');

    // 2a. Offline mode (HOST.__KS_CLOUD_SYNC__ absent)
    delete env.HOST.__KS_CLOUD_SYNC__;
    const offRes = await api.checkCloudUpdates();
    assert.equal(offRes.ok, true);
    assert.equal(offRes.mode, 'offline');
    assert.equal(offRes.updated, false);
    assert.ok(offRes.message.includes('离线全量备份卡'));

    api.openPlotConsole();
    await flushMicrotasks(2);
    const plotModalOffline = env.document.querySelector('.ks-modal, .ks-overlay');
    assert.ok(plotModalOffline && (plotModalOffline.textContent || '').includes('离线备份卡'), '离线模式剧情控制台应显示「离线备份卡」徽标');
    const cloudBtnOffline = env.document.querySelector('[data-ks-plot-action="check-cloud-update"]');
    assert.ok(cloudBtnOffline, '剧情控制台必须渲染「检查云端更新」按钮');
    api.closeOverlay();

    // 2b. Cloud mode (HOST.__KS_CLOUD_SYNC__ present) -> checkNow called via button & /ks-cloud-update!
    let checkNowCalls = 0;
    let nextCheckReply = {
      ok: true,
      updated: true,
      version: '0.4.3',
      shortHash: 'abcd1234',
      source: 'ks.ghuaoi.cc.cd',
      updatedModules: ['opening', 'console'],
      reloaded: ['opening', 'console'],
    };
    env.HOST.__KS_CLOUD_SYNC__ = {
      getStatus: () => ({
        mode: 'cache',
        version: '0.4.0',
        shortHash: '11223344',
        source: 'ks.ghuaoi.cc.cd',
        scripts: { console: { version: '0.4.0', shortHash: '11223344', source: 'ks.ghuaoi.cc.cd', mode: 'cache' } },
      }),
      checkNow: async opts => {
        checkNowCalls += 1;
        assert.equal(opts?.forceReload, true, '手动检查更新必须传 forceReload: true');
        return nextCheckReply;
      },
    };

    const cloudUpdRes = await api.checkCloudUpdates();
    assert.equal(cloudUpdRes.ok, true);
    assert.equal(cloudUpdRes.mode, 'cloud');
    assert.equal(cloudUpdRes.updated, true);
    assert.ok(cloudUpdRes.message.includes('v0.4.3'), `云端更新反馈应包含新版号，实际：${cloudUpdRes.message}`);

    nextCheckReply = { ok: true, updated: false, version: '0.4.3', shortHash: 'abcd1234', source: 'ks.ghuaoi.cc.cd', updatedModules: [], reloaded: [] };
    api.openPlotConsole();
    await flushMicrotasks(2);
    const plotModalCloud = env.document.querySelector('.ks-modal, .ks-overlay');
    assert.ok(plotModalCloud && (plotModalCloud.textContent || '').includes('云端同步'), '云端模式剧情控制台应显示「云端同步」徽标');
    env.document.querySelector('[data-ks-plot-action="check-cloud-update"]').click();
    await flushMicrotasks(4);
    assert.equal(checkNowCalls, 2, '点击剧情控制台「检查云端更新」按钮必须触发 HOST.__KS_CLOUD_SYNC__.checkNow');
    api.closeOverlay();

    // Invoke /ks-cloud-update slash command forwarder!
    const cmdFn = cloudSlashCmd.callback || cloudSlashCmd;
    cmdFn();
    await flushMicrotasks(4);
    assert.equal(checkNowCalls, 3, '执行 /ks-cloud-update 斜杠命令必须触发 checkCloudUpdates -> checkNow');
    assert.equal(snap.meta.version, '0.4.3');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    delete env.HOST.__KS_CLOUD_SYNC__;
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Round 2 Shift-Left Regressions (#1092): A-P1-1a, A-P1-1b, A-P1-2, B-P2-1/2/3
// ============================================================================
function buildFourScriptCloudBundle(version, {
  worldRevision = 'rev1',
  openingBody = '/* KS_OPENING_4 */ globalThis.__OPEN__ = 1;',
  consoleBody = '/* KS_CONSOLE_4 */ globalThis.__CONS__ = 1;',
  zodBody = '/* KS_ZOD_4 */ globalThis.__ZOD__ = 1;',
  phoneBody = '/* KS_PHONE_4 */ globalThis.__PHONE__ = 1;',
} = {}) {
  const coreObj = {
    schemaVersion: 1,
    meta: { version, defaultWorldId: 'silver-palace' },
    worldOrder: ['silver-palace'],
  };
  const spObj = {
    id: 'silver-palace',
    name: '白银之城',
    version,
    revision: worldRevision,
  };
  const coreText = JSON.stringify(coreObj);
  const spText = JSON.stringify(spObj);
  const makeEntry = (file, txt, verifyToken) => {
    const sha = sha256Hex(txt);
    return {
      file,
      sha256: sha,
      shortHash: sha.slice(0, 8),
      bytes: Buffer.byteLength(txt, 'utf8'),
      verifyToken,
    };
  };
  const openFile = `scripts/ks-opening.${sha256Hex(openingBody).slice(0, 8)}.js`;
  const consFile = `scripts/ks-console.${sha256Hex(consoleBody).slice(0, 8)}.js`;
  const zodFile = `scripts/ks-zod.${sha256Hex(zodBody).slice(0, 8)}.js`;
  const phoneFile = `scripts/ks-phone.${sha256Hex(phoneBody).slice(0, 8)}.js`;
  const coreFile = `registry/core.${sha256Hex(coreText).slice(0, 8)}.json`;
  const spFile = `registry/worlds/silver-palace.${sha256Hex(spText).slice(0, 8)}.json`;

  const manifestObj = {
    schemaVersion: 1,
    version,
    generatedAt: `det-${version}-${worldRevision}`,
    scripts: {
      opening: makeEntry(openFile, openingBody, 'KS_OPENING_4'),
      console: makeEntry(consFile, consoleBody, 'KS_CONSOLE_4'),
      zod: makeEntry(zodFile, zodBody, 'KS_ZOD_4'),
      phone: makeEntry(phoneFile, phoneBody, 'KS_PHONE_4'),
    },
    registry: {
      core: makeEntry(coreFile, coreText, 'schemaVersion'),
      worlds: {
        'silver-palace': makeEntry(spFile, spText, 'silver-palace'),
      },
    },
  };
  return {
    manifestObj,
    files: {
      'manifest.json': JSON.stringify(manifestObj),
      [openFile]: openingBody,
      [consFile]: consoleBody,
      [zodFile]: zodBody,
      [phoneFile]: phoneBody,
      [coreFile]: coreText,
      [spFile]: spText,
    },
  };
}

// Test 8 (Round 2 A-P1-1a): Detached iframe realm recovery + stale S.cp clear + parent fetch binding
test('v0.4.0 Round 2 (A-P1-1a): 切卡 Detached Iframe 恢复（父窗 H.fetch/setTimeout 兜底 + 清理陈旧挂死 S.cp + 刷新版本号）', async () => {
  const b040 = buildFourScriptCloudBundle('0.4.0', { worldRevision: 'r1' });
  const b041 = buildFourScriptCloudBundle('0.4.1', { worldRevision: 'r2' });
  let active = b040;

  const srv = await startLocalCloudServer((req, res) => {
    const rel = (req.url || '').replace(/^\/+/, '');
    if (Object.prototype.hasOwnProperty.call(active.files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(active.files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    let parentFetchCalls = 0;
    const sharedIdb = createInMemoryIndexedDb();
    const { host: parentHost } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      customFetch: (u, o) => {
        parentFetchCalls += 1;
        return globalThis.fetch(u, o);
      },
    });

    const createIframeRealm = (detachedFlagRef) => {
      const iframeWin = {
        parent: parentHost,
        location: { hostname: '127.0.0.1' },
        fetch: (...args) => {
          if (detachedFlagRef.detached) {
            throw new Error('Document is not fully active');
          }
          return globalThis.fetch(...args);
        },
        setTimeout: (...args) => {
          if (detachedFlagRef.detached) throw new Error('Detached iframe setTimeout');
          return setTimeout(...args);
        },
        clearTimeout,
        AbortController: globalThis.AbortController,
        URL: globalThis.URL,
        Blob: globalThis.Blob,
        TextEncoder: globalThis.TextEncoder,
        crypto: globalThis.crypto,
        console,
        Date,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        Set,
        Map,
        Math,
        JSON,
        Promise,
        Uint8Array,
        Error,
        encodeURIComponent,
        unescape,
      };
      iframeWin.window = iframeWin;
      iframeWin.globalThis = iframeWin;
      return iframeWin;
    };

    const execLog = [];
    parentHost.__KS_CLOUD_TEST_EXECUTOR__ = (src, key) => execLog.push(key);

    // 1. Mount Realm 1 (v0.4.0)
    const realm1Flag = { detached: false };
    const realm1 = createIframeRealm(realm1Flag);
    runLoaderInVm(realm1, compileCloudLoader('opening', '开局与世界引擎', '0.4.0', 'KS_OPENING_4'), 'r1-open.js');
    runLoaderInVm(realm1, compileCloudLoader('console', '多世界控制台', '0.4.0', 'KS_CONSOLE_4'), 'r1-cons.js');
    assert.equal(await waitForCondition(() => execLog.length === 2, 4000), true, 'Realm 1 应成功加载 opening + console');
    assert.equal(parentHost.__KS_CLOUD_SYNC__.getStatus().cardVersion, '0.4.0');

    // 2. Detach Realm 1 + leave behind a hung stale S.cp promise!
    realm1Flag.detached = true;
    parentHost.__KS_CLOUD_STATE__.cp = new Promise(() => {});

    // 3. Switch card -> mount Realm 2 (v0.4.1) against SAME parentHost
    active = b041;
    const realm2Flag = { detached: false };
    const realm2 = createIframeRealm(realm2Flag);
    runLoaderInVm(realm2, compileCloudLoader('opening', '开局与世界引擎', '0.4.1', 'KS_OPENING_4'), 'r2-open.js');
    runLoaderInVm(realm2, compileCloudLoader('console', '多世界控制台', '0.4.1', 'KS_CONSOLE_4'), 'r2-cons.js');
    assert.equal(await waitForCondition(() => execLog.length >= 4, 4000), true, 'Realm 2 重挂载应立即可用');

    assert.equal(parentHost.__KS_CLOUD_STATE__.cp, null, 'A-P1-1a: 重挂载必须清除陈旧挂死的 S.cp');
    assert.equal(parentHost.__KS_CLOUD_SYNC__.getStatus().cardVersion, '0.4.1', 'A-P1-1a: 重挂载必须刷新 cardVersion 至 0.4.1');

    // 4. Calling checkNow() after Realm 1 is detached MUST succeed via parentHost.fetch!
    parentFetchCalls = 0;
    const checkRes = await parentHost.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(checkRes.ok, true, 'A-P1-1a: Realm 1 销毁后 checkNow 必须借常驻父窗 H.fetch 正常成功');
    assert.equal(checkRes.version, '0.4.1');
    assert.ok(parentFetchCalls >= 1, 'A-P1-1a: 必须优先调用父窗 H.fetch 而非已卸载 iframe fetch');
  } finally {
    await srv.close();
  }
});

// Test 9 (Round 2 A-P1-1b): Cloud -> Offline card switch without F5 purges all 3 stale cloud handles
test('v0.4.0 Round 2 (A-P1-1b): 云端卡切离线备份卡免 F5 防串卡（编译态 __KS_BUILD_MODE__="offline" 清空 3 项残留云端句柄并发布离线权威注册表）', async () => {
  const { card: offlineCard } = await assembleCardFromSrc(SRC_DIR, { mode: 'offline' });
  const offlineOpeningScript = (offlineCard?.data?.extensions?.tavern_helper?.scripts || []).find(
    s => String(s.content || '').includes('__KS_BUILD_MODE__'),
  );
  assert.ok(offlineOpeningScript, '离线卡编译产物必须包含带 __KS_BUILD_MODE__ 的 01_ks_opening.js');
  assert.ok(offlineOpeningScript.content.includes("const __KS_BUILD_MODE__ = 'offline';"), '离线卡 opening 脚本必须注入 __KS_BUILD_MODE__ = "offline"');

  const firstMesHtml = fs.readFileSync(path.join(SRC_DIR, 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '离线防串卡旅人',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v040-r2-offline-purge' },
  });
  // Seed stale cloud handles on HOST as if user switched from cloud card without reloading page!
  env.HOST.__KS_CLOUD_SYNC__ = { getStatus: () => ({ mode: 'cloud' }), checkNow: async () => ({ ok: true }) };
  env.HOST.__KS_CLOUD_REGISTRY_PARTS__ = { core: { stale: true }, worlds: {} };
  env.HOST.__KS_CLOUD_MANIFEST_PROMISE__ = { ts: Date.now(), promise: Promise.resolve({}) };

  try {
    mountHtml(env.document.body, firstMesHtml);
    const vmCtx = vm.createContext(env.HOST);
    new vm.Script(offlineOpeningScript.content, { filename: 'offline-01_ks_opening.js' }).runInContext(vmCtx);
    await flushMicrotasks(8);

    assert.equal(env.HOST.__KS_CLOUD_SYNC__, undefined, 'A-P1-1b: 离线卡启动必须清空残留 HOST.__KS_CLOUD_SYNC__');
    assert.equal(env.HOST.__KS_CLOUD_REGISTRY_PARTS__, undefined, 'A-P1-1b: 离线卡启动必须清空残留 HOST.__KS_CLOUD_REGISTRY_PARTS__');
    assert.equal(env.HOST.__KS_CLOUD_MANIFEST_PROMISE__, undefined, 'A-P1-1b: 离线卡启动必须清空残留 HOST.__KS_CLOUD_MANIFEST_PROMISE__');
    assert.equal(env.HOST.__KS_REGISTRY__?.meta?.version, '0.4.3', 'A-P1-1b: 离线卡必须正常水合并发布 0.4.3 权威注册表');
    assert.equal(Object.keys(env.HOST.__KS_REGISTRY__?.characters || {}).length, 149, 'A-P1-1b: 离线水合注册表必须包含全部 149 名角色');
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// Test 10 (Round 2 A-P1-2): Registry-only world shard hot update reloads ALL 4 mounted modules (opening first!)
test('v0.4.0 Round 2 (A-P1-2): 纯注册表世界分片热更（4 脚本哈希不变）必须按 opening 居首全量联动重载全部 4 模块', async () => {
  const bRev1 = buildFourScriptCloudBundle('0.4.0', { worldRevision: 'rev1' });
  const bRev2 = buildFourScriptCloudBundle('0.4.0', { worldRevision: 'rev2' });
  // Confirm script hashes are 100% identical while ONLY silver-palace shard changed!
  for (const k of ['opening', 'console', 'zod', 'phone']) {
    assert.equal(bRev1.manifestObj.scripts[k].sha256, bRev2.manifestObj.scripts[k].sha256);
  }
  assert.notEqual(bRev1.manifestObj.registry.worlds['silver-palace'].sha256, bRev2.manifestObj.registry.worlds['silver-palace'].sha256);

  let active = bRev1;
  const srv = await startLocalCloudServer((req, res) => {
    const rel = (req.url || '').replace(/^\/+/, '');
    if (Object.prototype.hasOwnProperty.call(active.files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(active.files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const mounted = [];
    const { host } = createCloudVmHost({
      baseOverride: srv.origin,
      testExecutor: (_src, key) => mounted.push(key),
    });

    runLoaderInVm(host, compileCloudLoader('opening', '开局', '0.4.0', 'KS_OPENING_4'));
    runLoaderInVm(host, compileCloudLoader('console', '控制台', '0.4.0', 'KS_CONSOLE_4'));
    runLoaderInVm(host, compileCloudLoader('zod', 'Zod', '0.4.0', 'KS_ZOD_4'));
    runLoaderInVm(host, compileCloudLoader('phone', '终端', '0.4.0', 'KS_PHONE_4'));
    assert.equal(await waitForCondition(() => mounted.length === 4, 4000), true, '全部 4 模块应初始加载完毕');
    assert.equal(host.__KS_CLOUD_REGISTRY_PARTS__?.worlds?.['silver-palace']?.revision, 'rev1');

    // Switch server to registry-shard-only update (rev2) and trigger checkNow!
    active = bRev2;
    const reloadTrace = [];
    host.__KS_CLOUD_TEST_EXECUTOR__ = (_src, key) => {
      reloadTrace.push({ key, rev: host.__KS_CLOUD_REGISTRY_PARTS__?.worlds?.['silver-palace']?.revision });
    };
    const res = await host.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(res.ok, true);
    assert.equal(res.updated, true);
    assert.ok([...res.updatedModules].includes('registry:silver-palace'), 'updatedModules 应记录 registry:silver-palace');
    assert.deepEqual(
      [...res.reloaded],
      ['opening', 'console', 'zod', 'phone'],
      `A-P1-2: 纯世界分片变更必须按 opening 居首联动重载全部 4 模块，实际：${JSON.stringify(res.reloaded)}`,
    );
    assert.deepEqual(reloadTrace.map(x => x.key), ['opening', 'console', 'zod', 'phone']);
    assert.equal(reloadTrace.every(x => x.rev === 'rev2'), true, 'A-P1-2: 重载 opening 前必须已写入最新 rev2 分片至 __KS_CLOUD_REGISTRY_PARTS__');
  } finally {
    await srv.close();
  }
});

// Test 11 (Round 2 B-P2-1 / B-P2-2 / B-P2-3): Fallback recovery, deterministic opening shortHash, Zod 0 unhandledRejection
test('v0.4.0 Round 2 (B-P2-1/2/3): 联网恢复清除过时 fallback + 逆序挂载 shortHash 确定性锚定 opening + Zod 异步注册抛错/reject 0 unhandledRejection', async () => {
  const b040 = buildFourScriptCloudBundle('0.4.0', { worldRevision: 'det1' });
  let offline = false;

  const srv = await startLocalCloudServer((req, res) => {
    if (offline) {
      res.writeHead(503);
      res.end('Offline');
      return;
    }
    const rel = (req.url || '').replace(/^\/+/, '');
    if (Object.prototype.hasOwnProperty.call(b040.files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(b040.files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const sharedIdb = createInMemoryIndexedDb();
    const expectedOpenHash = b040.manifestObj.scripts.opening.shortHash;
    assert.notEqual(expectedOpenHash, b040.manifestObj.scripts.phone.shortHash, '前提：opening 与 phone 哈希必须不同以验证确定性');

    // 1. B-P2-2: Mount 4 shells in REVERSE order (phone -> zod -> console -> opening) -> shortHash MUST anchor to opening!
    const execRev = [];
    const { host: hostRev } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (_s, k) => execRev.push(k),
    });
    runLoaderInVm(hostRev, compileCloudLoader('phone', '终端', '0.4.0', 'KS_PHONE_4'));
    runLoaderInVm(hostRev, compileCloudLoader('zod', 'Zod', '0.4.0', 'KS_ZOD_4'));
    runLoaderInVm(hostRev, compileCloudLoader('console', '控制台', '0.4.0', 'KS_CONSOLE_4'));
    runLoaderInVm(hostRev, compileCloudLoader('opening', '开局', '0.4.0', 'KS_OPENING_4'));
    assert.equal(await waitForCondition(() => execRev.length === 4, 4000), true);
    assert.equal(hostRev.__KS_CLOUD_SYNC__.getStatus().shortHash, expectedOpenHash, 'B-P2-2: 逆序挂载后 getStatus().shortHash 必须确定性锚定 opening');
    const detCheck = await hostRev.__KS_CLOUD_SYNC__.checkNow({ forceReload: false });
    assert.equal(detCheck.shortHash, expectedOpenHash, 'B-P2-2: checkNow().shortHash 必须确定性锚定 opening');

    // 2. B-P2-1: Offline fallback -> reconnect same version -> checkNow restores all 'fallback' to 'cache' & resets S.no=0!
    offline = true;
    const execOff = [];
    const { host: hostOff } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (_s, k) => execOff.push(k),
    });
    runLoaderInVm(hostOff, compileCloudLoader('opening', '开局', '0.4.0', 'KS_OPENING_4'));
    runLoaderInVm(hostOff, compileCloudLoader('console', '控制台', '0.4.0', 'KS_CONSOLE_4'));
    runLoaderInVm(hostOff, compileCloudLoader('zod', 'Zod', '0.4.0', 'KS_ZOD_4'));
    runLoaderInVm(hostOff, compileCloudLoader('phone', '终端', '0.4.0', 'KS_PHONE_4'));
    assert.equal(await waitForCondition(() => execOff.length === 4, 4000), true);
    await hostOff.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(hostOff.__KS_CLOUD_SYNC__.getStatus().scripts.opening.loadMode, 'fallback');
    assert.equal(hostOff.__KS_CLOUD_SYNC__.getStatus().scripts.console.loadMode, 'fallback');
    assert.equal(hostOff.__KS_CLOUD_STATE__.no, 1);

    offline = false;
    const recoverRes = await hostOff.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(recoverRes.ok, true);
    assert.equal(recoverRes.updated, false);
    const stAfter = hostOff.__KS_CLOUD_SYNC__.getStatus();
    for (const k of ['opening', 'console', 'zod', 'phone']) {
      assert.equal(stAfter.scripts[k].loadMode, 'cache', `B-P2-1: 联网复检同版本后 ${k} 过时 fallback 必须恢复为 cache`);
    }
    assert.equal(stAfter.mode, 'cache');
    assert.equal(hostOff.__KS_CLOUD_STATE__.no, 0, 'B-P2-1: 联网恢复后必须复位离线提示去重标记 S.no = 0');
  } finally {
    await srv.close();
  }

  // 3. B-P2-3: 03_zod_schema.js async loadedFn sync throw AND async reject -> ZERO unhandledRejection!
  const unhandled = [];
  const onUnhandled = err => unhandled.push(err);
  process.on('unhandledRejection', onUnhandled);
  try {
    for (const [label, fnCode] of [
      ['sync-throw', 'export function registerMvuSchema() { throw new Error("sync-boom-test"); }'],
      ['async-reject', 'export function registerMvuSchema() { return Promise.reject(new Error("async-boom-test")); }'],
    ]) {
      const warns = [];
      const h = { Mvu: { events: {} }, registerVariableSchema: () => {} };
      await loadZodSchemaInMock({
        host: h,
        mountRegistry: true,
        registerMvuSchema: undefined,
        sandboxOverrides: {
          console: { ...console, warn: (...a) => warns.push(a.join(' ')) },
          fetch: async () => ({ ok: true, status: 200, text: async () => fnCode }),
          Blob: class MockBlob { constructor(parts) { this._text = parts.join(''); } },
          URL: Object.assign(function MockURL(input, base) { return new URL(input, base); }, {
            createObjectURL: blob => `data:text/javascript;charset=utf-8,${encodeURIComponent(blob._text)}`,
            revokeObjectURL: () => {},
          }),
        },
      });
      assert.equal(await waitForCondition(() => warns.some(w => w.includes('async schema registration failed')), 4000), true, `B-P2-3(${label}): 异步注册异常应被安全捕获并记 warn`);
      await new Promise(r => setTimeout(r, 40));
      h.__KS_ZOD_CLEANUP__?.();
    }
    assert.equal(unhandled.length, 0, `B-P2-3: Zod 异步注册同步抛错与异步 reject 均必须产生 0 次 unhandledRejection，实际：${unhandled.length}`);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

// ============================================================================
// Test 12 (v0.4.3 Task 3.1): Semver anti-downgrade guard (cV(v, S.v) >= 0)
// ============================================================================
test('v0.4.3 Task 3.1: 云端清单语义版本防降级守卫（边缘返回过期 v0.4.0 清单拒降级不覆写缓存；同版 0.4.3 哈希变更仍正常热更新）', async () => {
  const b043Rev1 = buildFourScriptCloudBundle('0.4.3', {
    worldRevision: 'rev1',
    openingBody: '/* KS_OPENING_4 V043_REV1 */ globalThis.__OPEN_VER__ = "0.4.3-r1";',
  });
  const b040Stale = buildFourScriptCloudBundle('0.4.0', {
    worldRevision: 'stale-edge',
    openingBody: '/* KS_OPENING_4 V040_STALE */ globalThis.__OPEN_VER__ = "0.4.0-stale";',
  });
  const b043Rev2 = buildFourScriptCloudBundle('0.4.3', {
    worldRevision: 'rev2',
    openingBody: '/* KS_OPENING_4 V043_REV2 */ globalThis.__OPEN_VER__ = "0.4.3-r2";',
  });

  let active = b043Rev1;
  const srv = await startLocalCloudServer((req, res) => {
    const rel = (req.url || '').replace(/^\/+/, '');
    if (Object.prototype.hasOwnProperty.call(active.files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(active.files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const sharedIdb = createInMemoryIndexedDb();
    const execLog = [];
    const { host } = createCloudVmHost({
      indexedDB: sharedIdb,
      baseOverride: srv.origin,
      testExecutor: (src, key) => execLog.push({ key, src }),
    });

    // 1. Initial boot on v0.4.3 rev1
    runLoaderInVm(host, compileCloudLoader('opening', '开局与世界引擎', '0.4.3', 'KS_OPENING_4'), 'anti-dg-open.js');
    runLoaderInVm(host, compileCloudLoader('console', '多世界控制台', '0.4.3', 'KS_CONSOLE_4'), 'anti-dg-cons.js');
    assert.equal(await waitForCondition(() => execLog.length === 2, 4000), true, '首次启动 v0.4.3 必须加载 opening 与 console');
    assert.equal(host.__KS_CLOUD_SYNC__.getStatus().version, '0.4.3');
    const cachedBefore = await host.__KS_CLOUD_SYNC__.readCachedManifest();
    assert.equal(cachedBefore?.version, '0.4.3');

    // 2. Edge CDN returns stale v0.4.0 manifest -> checkNow MUST refuse downgrade (updated: false, S.v === '0.4.3', cache intact, 0 stale exec)!
    active = b040Stale;
    const execCountBeforeStale = execLog.length;
    const staleRes = await host.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(staleRes.ok, true, '过期边缘清单应安全返回 ok: true 而不抛致命错误');
    assert.equal(staleRes.updated, false, 'Task 3.1: 边缘返回旧版 v0.4.0 清单时 updated 必须为 false（禁止降级）');
    assert.equal(staleRes.version, '0.4.3', `Task 3.1: 返回版本必须保持 0.4.3，实际：${staleRes.version}`);
    assert.deepEqual([...(staleRes.updatedModules || [])], [], 'Task 3.1: 拒降级时 updatedModules 必须为空');
    assert.deepEqual([...(staleRes.reloaded || [])], [], 'Task 3.1: 拒降级时 reloaded 必须为空');
    assert.equal(host.__KS_CLOUD_SYNC__.getStatus().version, '0.4.3', 'Task 3.1: S.v 严禁被旧版清单倒退降级');
    assert.equal(execLog.length, execCountBeforeStale, 'Task 3.1: 严禁执行任何旧版 v0.4.0 脚本');
    const cachedAfterStale = await host.__KS_CLOUD_SYNC__.readCachedManifest();
    assert.equal(cachedAfterStale?.version, '0.4.3', 'Task 3.1: 严禁使用旧版 v0.4.0 清单覆盖 IDB meta/manifestFull');

    // 3. Same-version 0.4.3 rev2 with new script/registry sha256 -> cV(0.4.3, 0.4.3) === 0 MUST allow normal hot-update!
    active = b043Rev2;
    const rev2Res = await host.__KS_CLOUD_SYNC__.checkNow({ forceReload: true });
    assert.equal(rev2Res.ok, true);
    assert.equal(rev2Res.updated, true, 'Task 3.1: 同版本号 0.4.3 发生哈希更新时必须允许正常热更新');
    assert.equal(rev2Res.version, '0.4.3');
    assert.ok((rev2Res.updatedModules || []).includes('opening'), '同版本哈希更新必须更新 opening 模块');
    assert.ok((rev2Res.reloaded || []).includes('opening'), '同版本哈希更新必须重载 opening 模块');
    assert.ok(
      execLog.slice(execCountBeforeStale).some(x => x.key === 'opening' && x.src.includes('V043_REV2')),
      '同版本哈希热更新后必须实际执行新版 V043_REV2 代码',
    );
  } finally {
    await srv.close();
  }
});
