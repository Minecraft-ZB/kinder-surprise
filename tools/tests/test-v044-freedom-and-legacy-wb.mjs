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
  runScriptInMockHost,
  loadZodSchemaInMock,
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  KS_CLOUD_WB_STAMP_UID,
  ccv3EntryToTavernHelperEntry,
  classifyWorldbookEntryShard,
  createTavernHelperCloudStampEntry,
  parseCloudStampEntry,
} from '../../src/scripts/shared/worldbook-shard-codec.js';
import {
  KS_CLOUD_WB_VERSION,
  initCloudWorldbookMounter,
} from '../../src/scripts/shared/cloud-worldbook-mounter.js';
import { getCompiledRegistrySnapshot } from '../../src/registry/index.mjs';

const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const WB_MANIFEST_PATH = path.join(SRC_DIR, 'worldbook', 'manifest.json');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
const FIRST_MES_HTML = fs.readFileSync(path.join(SRC_DIR, 'card', 'first_mes.html'), 'utf8');
const CLOUD_LOADER_TEMPLATE = fs.readFileSync(path.join(SRC_DIR, 'scripts', 'cloud-loader.template.js'), 'utf8');

function sha256Hex(text) {
  return crypto.createHash('sha256').update(Buffer.from(String(text), 'utf8')).digest('hex');
}

function readWbTextById(uid) {
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const item = manifest.entries.find(e => Number(e.id) === Number(uid));
  assert.ok(item, `未在 worldbook/manifest.json 中找到 uid=${uid}`);
  return fs.readFileSync(path.join(SRC_DIR, item.contentFile), 'utf8');
}

function readWbEntryById(uid) {
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const item = manifest.entries.find(e => Number(e.id) === Number(uid));
  assert.ok(item, `未在 worldbook/manifest.json 中找到 uid=${uid}`);
  return {
    id: item.id,
    uid: item.id,
    name: item.comment,
    comment: item.comment,
    enabled: item.enabled,
    constant: item.constant,
    keys: structuredClone(item.keys || []),
    content: fs.readFileSync(path.join(SRC_DIR, item.contentFile), 'utf8'),
  };
}

function buildRealWorldbookShardMap(cardVersion = '0.4.4') {
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const entries = manifest.entries.map(item => {
    const content = fs.readFileSync(path.join(SRC_DIR, item.contentFile), 'utf8');
    const entry = {};
    for (const k of manifest.entryKeyOrder) {
      if (k === 'content') entry.content = content;
      else entry[k] = structuredClone(item[k]);
    }
    return entry;
  });

  const buckets = {
    core: [],
    'silver-palace': [],
    'eminence-in-shadow': [],
    'arknights-endfield': [],
    'mushoku-tensei': [],
  };
  for (const e of entries) {
    const cls = classifyWorldbookEntryShard(e);
    const bucket = cls.kind === 'world' ? cls.worldId : cls.kind;
    assert.ok(buckets[bucket], `未识别分片：uid=${e.id}`);
    buckets[bucket].push(e);
  }

  const toShard = (kind, worldId, list) => {
    const thEntries = list.map(ccv3EntryToTavernHelperEntry);
    const data = {
      schemaVersion: 1,
      kind,
      worldId,
      cardVersion,
      entryCount: thEntries.length,
      uids: thEntries.map(x => x.uid),
      entries: thEntries,
    };
    const text = JSON.stringify(data);
    const sha = sha256Hex(text);
    const file = kind === 'core'
      ? `worldbooks/core.${sha.slice(0, 8)}.json`
      : `worldbooks/worlds/${worldId}.${sha.slice(0, 8)}.json`;
    return {
      data,
      text,
      meta: {
        file,
        sha256: sha,
        shortHash: sha.slice(0, 8),
        bytes: Buffer.byteLength(text, 'utf8'),
        entryCount: thEntries.length,
        uids: data.uids,
        verifyToken: kind === 'core' ? '"kind":"core"' : `"worldId":"${worldId}"`,
      },
    };
  };

  const coreShard = toShard('core', null, buckets.core);
  const worldShards = {};
  for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
    worldShards[wid] = toShard('world', wid, buckets[wid]);
  }
  const wbManifestSection = {
    stampUid: KS_CLOUD_WB_STAMP_UID,
    core: coreShard.meta,
    worlds: Object.fromEntries(Object.entries(worldShards).map(([wid, s]) => [wid, s.meta])),
  };
  return { entries, buckets, coreShard, worldShards, wbManifestSection };
}

// Safe VM-based EJS renderer (zero new Function / eval!) matching ST-Prompt-Template semantics
function renderEjsInVm(template, ctx = {}) {
  const re = /<%([_\-=])?([\s\S]*?)([_\-])?%>/g;
  const code = ['let __out = "";'];
  let lastIdx = 0;
  let m;
  while ((m = re.exec(template)) !== null) {
    if (m.index > lastIdx) {
      let chunk = template.slice(lastIdx, m.index);
      if (m[1] === '_') chunk = chunk.replace(/[ \t]*$/, '');
      code.push(`__out += ${JSON.stringify(chunk)};`);
    }
    const tag = m[1];
    const expr = m[2];
    if (tag === '-' || tag === '=') {
      code.push(`__out += String((${expr.trim().replace(/;+\s*$/, '')}) ?? "");`);
    } else {
      code.push(expr);
    }
    lastIdx = re.lastIndex;
    if (m[3] === '-') {
      if (template[lastIdx] === '\r' && template[lastIdx + 1] === '\n') lastIdx += 2;
      else if (template[lastIdx] === '\n') lastIdx += 1;
    } else if (m[3] === '_') {
      const rest = template.slice(lastIdx);
      const ws = rest.match(/^[ \t]*\r?\n|^[ \t]*/);
      if (ws) lastIdx += ws[0].length;
    }
  }
  if (lastIdx < template.length) {
    code.push(`__out += ${JSON.stringify(template.slice(lastIdx))};`);
  }
  code.push('__out;');
  return vm.runInNewContext(`'use strict';\n${code.join('\n')}`, { ...ctx });
}

function createInMemoryIdbV2() {
  const databases = new Map();
  return {
    _databases: databases,
    open(name, version = 1) {
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        let rec = databases.get(name);
        const oldVersion = rec ? rec.version : 0;
        if (!rec) {
          rec = { version, stores: new Map() };
          databases.set(name, rec);
        }
        const needsUpgrade = version > oldVersion;
        if (needsUpgrade) rec.version = version;
        const db = {
          onversionchange: null,
          objectStoreNames: { contains: s => rec.stores.has(s) },
          createObjectStore(s) {
            if (!rec.stores.has(s)) rec.stores.set(s, new Map());
          },
          close() {},
          transaction(storeList) {
            const names = Array.isArray(storeList) ? storeList : [storeList];
            names.forEach(s => { if (!rec.stores.has(s)) rec.stores.set(s, new Map()); });
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore(sName) {
                const map = rec.stores.get(sName);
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
        if (needsUpgrade && typeof req.onupgradeneeded === 'function') {
          req.onupgradeneeded({ oldVersion, newVersion: version });
        }
        req.onsuccess?.();
      });
      return req;
    },
  };
}

async function waitForCondition(predicate, timeoutMs = 4000, stepMs = 15) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await new Promise(r => setTimeout(r, stepMs));
  }
  return Boolean(predicate());
}

// ============================================================================
// Test 1: P0 Fake-Stamp & Stampless Victim Worldbook Self-Healing + Genuine Dirty Conflict
// ============================================================================
test('v0.4.4 场景①: 无印章老书 & 伪造 legacy:true 假印章受害世界书自愈（零误报、更新 uid=220、清 legacy 标记、100% 保留 uid:999001）+ 真实手改冲突置 hasPendingUpdate/dirty-conflict', async () => {
  assert.equal(KS_CLOUD_WB_VERSION, '0.4.4');
  const shardPack = buildRealWorldbookShardMap('0.4.4');
  const spLatestSha = shardPack.worldShards['silver-palace'].meta.sha256;
  const spLatestShort = shardPack.worldShards['silver-palace'].meta.shortHash;
  const coreLatestSha = shardPack.coreShard.meta.sha256;

  const customEntry = {
    uid: 999001,
    name: '[玩家自建]测试私设词条',
    enabled: true,
    strategy: { type: 'constant', keys: [], keys_secondary: { logic: 'and_any', keys: [] }, scan_depth: 'same_as_global' },
    position: { type: 'after_character_definition', role: 'system', depth: 4, order: 500 },
    content: '玩家手写私设，严禁覆盖或误删',
    probability: 100,
    recursion: { prevent_incoming: false, prevent_outgoing: false, delay_until: null },
    effect: { sticky: null, cooldown: null, delay: null },
  };

  const makeAll394WithOldMunin = () => {
    const all394 = [
      ...structuredClone(shardPack.coreShard.data.entries),
      ...structuredClone(shardPack.worldShards['silver-palace'].data.entries),
      ...structuredClone(shardPack.worldShards['eminence-in-shadow'].data.entries),
      ...structuredClone(shardPack.worldShards['arknights-endfield'].data.entries),
      ...structuredClone(shardPack.worldShards['mushoku-tensei'].data.entries),
    ];
    const munin = all394.find(e => Number(e.uid) === 220);
    assert.ok(munin, '394 条世界书必须含 uid=220 雾宁详版');
    munin.content = munin.content.replace(
      /- 下装：[^\n]+/,
      '- 下装：维多利亚侦探制式修身深色下装与外勤长靴。',
    );
    assert.ok(munin.content.includes('维多利亚侦探制式修身深色下装与外勤长靴'));
    return all394;
  };

  const makeFakeSync = (pack, { preSeedNewInIdb = true, version = '0.4.4' } = {}) => {
    const manifest = { schemaVersion: 1, version, worldbooks: pack.wbManifestSection };
    const idbCache = new Map();
    const resolveShard = key => (
      key === 'core'
        ? pack.coreShard
        : (key.startsWith('world:') ? pack.worldShards[key.slice('world:'.length)] : pack.worldShards[key])
    );
    if (preSeedNewInIdb) {
      for (const [wid, s] of Object.entries(pack.worldShards)) {
        idbCache.set(`world:${wid}`, { ...s.meta, key: `world:${wid}`, version, source: '127.0.0.1', data: structuredClone(s.data) });
      }
      idbCache.set('core', { ...pack.coreShard.meta, key: 'core', version, source: '127.0.0.1', data: structuredClone(pack.coreShard.data) });
    }
    return {
      isAutoUpdateEnabled: () => true,
      getManifest: async () => ({ manifest, source: '127.0.0.1', version }),
      readCachedManifest: async () => manifest,
      readCachedWorldbookShard: async key => (idbCache.has(key) ? structuredClone(idbCache.get(key)) : null),
      fetchWorldbookShard: async key => {
        const s = resolveShard(key);
        const rec = { ...s.meta, key, version, source: '127.0.0.1', data: structuredClone(s.data) };
        idbCache.set(key, rec);
        return { rec, upd: true };
      },
      _cache: idbCache,
    };
  };

  // --- Scenario 1A: Stampless 394-entry legacy book + custom uid:999001 ---
  const env1A = createMockHost({
    worldbookEntries: [...makeAll394WithOldMunin(), structuredClone(customEntry)],
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v044-stampless-heal' },
  });
  env1A.stContext.characterId = 0;
  env1A.stContext.characters = [{ name: 'KinderSurprise', avatar: 'KinderSurprise.png', data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } } }];
  env1A.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();
  env1A.HOST.__KS_CLOUD_SYNC__ = makeFakeSync(shardPack, { preSeedNewInIdb: true });
  const mounter1A = initCloudWorldbookMounter({ host: env1A.HOST, getActiveWorldId: () => 'silver-palace' });

  try {
    const det1A = await mounter1A.getDetailedStatus({ forceRefresh: true });
    const spDet1A = det1A.worlds.find(w => w.id === 'silver-palace');
    assert.equal(spDet1A?.hasUpdate, true, '1A: 无印章老书白银世界必须判定 hasUpdate === true');
    assert.equal(spDet1A?.unverifiedLegacy, true, '1A: 无印章老书白银世界必须判定 unverifiedLegacy === true');
    assert.equal(det1A.core.hasUpdate, true, '1A: 无印章老书 core 必须判定 hasUpdate === true');
    assert.equal(det1A.core.unverifiedLegacy, true, '1A: 无印章老书 core 必须判定 unverifiedLegacy === true');

    const syncRes1A = await mounter1A.checkAndSyncMountedWorldbooks({ interactive: false });
    assert.equal(syncRes1A.ok, true);
    assert.equal(syncRes1A.updated, true, '1A: 无印章老书自动同步必须真正写入新版分片');
    assert.notEqual(syncRes1A.needsConfirm, true, '1A: 无印章老书即便 IDB 已预缓存新版也严禁误报脏条目冲突');

    const wbAfter1A = await env1A.HOST.getWorldbook('KinderSurprise');
    const muninAfter1A = wbAfter1A.find(e => Number(e.uid) === 220);
    assert.ok(muninAfter1A.content.includes('紧身热裤') && muninAfter1A.content.includes('深黑半透连裤丝袜'), '1A: uid=220 雾宁详版必须升级为新版黑丝热裤下装');
    assert.equal(muninAfter1A.content.includes('维多利亚侦探制式修身深色下装'), false);

    const rawStamp1A = wbAfter1A.find(e => Number(e.uid) === 16);
    assert.ok(rawStamp1A && rawStamp1A.enabled === false, '1A: 必须补写禁用态 uid=16 真印章');
    const rawStampJson1A = JSON.parse(rawStamp1A.content);
    assert.equal(Object.prototype.hasOwnProperty.call(rawStampJson1A, 'legacy'), false, '1A: 新印章顶层严禁残留 legacy 字段');
    assert.equal(Object.prototype.hasOwnProperty.call(rawStampJson1A.mountedWorlds['silver-palace'] || {}, 'legacy'), false, '1A: 新印章分片对象严禁残留 legacy 字段');
    assert.equal(rawStampJson1A.mountedWorlds['silver-palace']?.sha256, spLatestSha);
    assert.equal(rawStampJson1A.coreSha256, coreLatestSha);

    const customAfter1A = wbAfter1A.find(e => Number(e.uid) === 999001);
    assert.ok(customAfter1A && customAfter1A.content === customEntry.content && customAfter1A.enabled === true, '1A: 玩家自建 uid=999001 必须 100% 完好保留');
  } finally {
    mounter1A.destroy();
    env1A.cleanupAllTimers();
  }

  // --- Scenario 1B: Victim book with forged v0.4.1-v0.4.3 legacy:true + latestSha stamp + pre-cached new shard in IDB ---
  const forgedStampEntry = createTavernHelperCloudStampEntry({
    cardVersion: '0.4.3',
    coreSha256: coreLatestSha,
    mountedWorlds: Object.fromEntries(
      Object.entries(shardPack.worldShards).map(([wid, s]) => [
        wid,
        { sha256: s.meta.sha256, shortHash: s.meta.shortHash, entryCount: s.meta.entryCount, version: '0.4.3', legacy: true },
      ]),
    ),
  });
  const env1B = createMockHost({
    worldbookEntries: [...makeAll394WithOldMunin(), forgedStampEntry, structuredClone(customEntry)],
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v044-forged-legacy-stamp-heal' },
  });
  env1B.stContext.characterId = 0;
  env1B.stContext.characters = [{ name: 'KinderSurprise', avatar: 'KinderSurprise.png', data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } } }];
  env1B.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();
  env1B.HOST.__KS_CLOUD_SYNC__ = makeFakeSync(shardPack, { preSeedNewInIdb: true });
  const mounter1B = initCloudWorldbookMounter({ host: env1B.HOST, getActiveWorldId: () => 'silver-palace' });

  try {
    const det1B = await mounter1B.getDetailedStatus({ forceRefresh: true });
    const spDet1B = det1B.worlds.find(w => w.id === 'silver-palace');
    assert.equal(spDet1B?.hasUpdate, true, '1B: 含 legacy:true 假印章（即使伪造了最新 latestSha）也必须判定 hasUpdate === true');
    assert.equal(spDet1B?.unverifiedLegacy, true, '1B: 含 legacy:true 假印章必须判定 unverifiedLegacy === true');

    const ensRes1B = await mounter1B.ensureWorldsMounted(['silver-palace'], { syncOutdated: true });
    assert.equal(ensRes1B.ok, true, `1B: ensureWorldsMounted(syncOutdated:true) 必须成功自愈，实际：${JSON.stringify(ensRes1B)}`);

    const wbAfter1B = await env1B.HOST.getWorldbook('KinderSurprise');
    const muninAfter1B = wbAfter1B.find(e => Number(e.uid) === 220);
    assert.ok(muninAfter1B.content.includes('紧身热裤') && muninAfter1B.content.includes('深黑半透连裤丝袜'), '1B: ensureWorldsMounted 必须把假印章受害书的 uid=220 替换为新版黑丝热裤');

    const rawStampJson1B = JSON.parse(wbAfter1B.find(e => Number(e.uid) === 16).content);
    assert.equal(Object.prototype.hasOwnProperty.call(rawStampJson1B.mountedWorlds['silver-palace'] || {}, 'legacy'), false, '1B: 自愈后白银印章必须彻底清除 legacy 字段');
    assert.equal(rawStampJson1B.mountedWorlds['silver-palace']?.sha256, spLatestSha);

    const customAfter1B = wbAfter1B.find(e => Number(e.uid) === 999001);
    assert.ok(customAfter1B && customAfter1B.content === customEntry.content && customAfter1B.enabled === true, '1B: 玩家自建 uid=999001 必须 100% 完好保留');
  } finally {
    mounter1B.destroy();
    env1B.cleanupAllTimers();
  }

  // --- Scenario 1C: Genuine manual edit on a VERIFIED non-legacy stamp -> interactive:false refuses overwrite & sets hasPendingUpdate + dirty-conflict ---
  const oldPack = buildRealWorldbookShardMap('0.4.3');
  const oldSp200 = oldPack.worldShards['silver-palace'].data.entries.find(e => Number(e.uid) === 200);
  oldSp200.content += '\n<!-- baseline-v043 -->';
  const oldSpText = JSON.stringify(oldPack.worldShards['silver-palace'].data);
  const oldSpSha = sha256Hex(oldSpText);
  oldPack.worldShards['silver-palace'].text = oldSpText;
  oldPack.worldShards['silver-palace'].meta.sha256 = oldSpSha;
  oldPack.worldShards['silver-palace'].meta.shortHash = oldSpSha.slice(0, 8);
  oldPack.worldShards['silver-palace'].meta.bytes = Buffer.byteLength(oldSpText, 'utf8');

  const liveSpWithPlayerEdit = structuredClone(oldPack.worldShards['silver-palace'].data.entries);
  const edited200 = liveSpWithPlayerEdit.find(e => Number(e.uid) === 200);
  edited200.content += '\n【玩家在已验证印章上真实手工改写正文】';

  const verifiedStamp = createTavernHelperCloudStampEntry({
    cardVersion: '0.4.3',
    coreSha256: coreLatestSha,
    mountedWorlds: {
      'silver-palace': { sha256: oldSpSha, shortHash: oldSpSha.slice(0, 8), entryCount: 65, version: '0.4.3' },
    },
  });

  const env1C = createMockHost({
    worldbookEntries: [...structuredClone(shardPack.coreShard.data.entries), verifiedStamp, ...liveSpWithPlayerEdit, structuredClone(customEntry)],
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v044-genuine-dirty-conflict' },
  });
  env1C.stContext.characterId = 0;
  env1C.stContext.characters = [{ name: 'KinderSurprise', avatar: 'KinderSurprise.png', data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } } }];
  env1C.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();
  const sync1C = makeFakeSync(shardPack, { preSeedNewInIdb: false });
  // Seed IDB with the exact verified oldSpSha baseline so detectSafeDirtyEntriesForShard matches installedSha!
  sync1C._cache.set('world:silver-palace', {
    ...oldPack.worldShards['silver-palace'].meta,
    key: 'world:silver-palace',
    version: '0.4.3',
    source: '127.0.0.1',
    data: structuredClone(oldPack.worldShards['silver-palace'].data),
  });
  env1C.HOST.__KS_CLOUD_SYNC__ = sync1C;
  const mounter1C = initCloudWorldbookMounter({ host: env1C.HOST, getActiveWorldId: () => 'silver-palace' });

  try {
    const res1C = await mounter1C.checkAndSyncMountedWorldbooks({ interactive: false });
    assert.equal(res1C.ok, true);
    assert.equal(res1C.updated, false, '1C: 已验证印章上玩家确实手改官方词条时，非交互模式必须拒绝静默覆盖');
    assert.equal(res1C.needsConfirm, true, '1C: 必须返回 needsConfirm === true');
    const st1C = mounter1C.getStatus();
    assert.equal(st1C.hasPendingUpdate, true, '1C: 发生真实手改冲突后 getStatus().hasPendingUpdate 必须为 true');
    assert.equal(st1C.pendingReason, 'dirty-conflict', `1C: pendingReason 必须为 'dirty-conflict'，实际：${st1C.pendingReason}`);
    const wb1C = await env1C.HOST.getWorldbook('KinderSurprise');
    assert.ok(wb1C.find(e => Number(e.uid) === 200)?.content.includes('玩家在已验证印章上真实手工改写正文'), '1C: 玩家手工编辑必须原样保留');
  } finally {
    mounter1C.destroy();
    env1C.cleanupAllTimers();
  }
});

// ============================================================================
// Test 2: Old-Save MVU 外观与衣着 3-Way Diff Silent Hot-Migration + Topbar .ks-wb-pending-dot Badge
// ============================================================================
test('v0.4.4 场景②: 老存档 MVU 外观与衣着三方比对无感热迁移（未改旧下装自动升黑丝、剧情换装晚礼服 100% 保留、手动衣着覆写跳过）+ 顶栏世界书 .ks-wb-pending-dot 角标', async () => {
  const wb220New = readWbEntryById(220);
  const wb224New = readWbEntryById(224);
  const wb220Old = structuredClone(wb220New);
  wb220Old.content = wb220Old.content.replace(
    /- 下装：[^\n]+/,
    '- 下装：维多利亚侦探制式修身深色下装与外勤长靴。',
  );
  const wb224Old = structuredClone(wb224New);

  const stat = {
    元数据: { schema版本: 1, 卡版本: '0.4.4', 身份锁定: true, 当前世界ID: 'silver-palace', 跨界嘉宾配置: { 启用: false, 嘉宾名单: [] } },
    世界: { 作品ID: 'silver-palace', 大版本: '白银之城', 小版本: '白银之城', 章节号: 2, 章节名: '第一章 · 焚尽灰姑娘', 地点: { id: 'SP-LOC-001', 显示名: '白银城-爵区-莫格街-数探事务所' }, 时间点: '菲莉亚娜3年 · 秋 20:00', 模式: '主线' },
    身份: { 姓名: '旅人', 身份模式: '自创角色', 性别与代词: '男', 所在地点: '白银城-爵区-莫格街-数探事务所' },
    持有: { 金钱: 1500, 多币种: { cross_beacon: 10 }, 装备: {}, 背包: {}, 素材: {}, 资产: {}, _收支账本: [] },
    剧情状态: { 当前节点: '事务所晚宴前夕', 关键事件: [], 待处理事件: {}, 线索列表: [], 章节推进历史: [] },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        代号: '银羽侦探',
        当前形态: '常态',
        可用形态: ['常态'],
        多形态支持: false,
        当前在场: true,
        初始装备已载入: true,
        好感度: 55,
        信任度: 60,
        情欲度: 10,
        当前态度: '合作信任（温和友善 · 保持分寸 · 愿意协同调查）',
        心里话: '晚宴快开始了。',
        外观与衣着: {
          外貌: '浅银白色长发泛着淡薰衣草冷调',
          上装: '星夜丝绒露肩晚礼服长袍', // Mid-story outfit change -> MUST NOT be overwritten!
          下装: '维多利亚侦探制式修身深色下装与外勤长靴', // Unedited old default -> MUST auto-migrate to v0.4.4!
          饰品: '',
          其他: '',
        },
        衣着覆写: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        已知信息: {},
        即时状态: {},
        背包: { 装备: {}, 背包: {}, 素材: {} },
      },
      'SP-CHAR-CINDERELLA-001': {
        显示名: '厄什栗',
        代号: '砾区助手',
        当前形态: '厄什栗',
        可用形态: ['厄什栗'],
        多形态支持: true,
        当前在场: true,
        初始装备已载入: true,
        好感度: 50,
        信任度: 55,
        情欲度: 5,
        当前态度: '合作信任（温和友善 · 保持分寸 · 愿意协同调查）',
        心里话: '整理案卷中。',
        外观与衣着: {
          外貌: '旧外貌保持不变',
          上装: '玩家手锁的绒毛居家睡衣',
          下装: '旧下装保持不变',
          饰品: '旧饰品保持不变',
          其他: '',
        },
        衣着覆写: { 外貌: '', 上装: '玩家手锁的绒毛居家睡衣', 下装: '', 饰品: '', 其他: '' }, // Manual override -> MUST skip!
        已知信息: {},
        即时状态: {},
        背包: { 装备: {}, 背包: {}, 素材: {} },
      },
    },
    关系网: {},
    控制: { 自由模式: false, 原著主角处理模式: '存在且不顶替', 排除角色ID列表: [], 排除后主线交接策略: '主角顺位接管' },
    通讯: { 联系人: {}, 消息记录: {}, 论坛帖子: [], 赏金任务: [] },
  };

  const env = createMockHost({
    worldbookEntries: [wb220New, wb224New],
    initialMvuData: { stat_data: structuredClone(stat) },
    chat: [{ name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 }],
  });

  // Mock cloud-wb pending status for topbar badge test
  let wbPendingState = {
    cloudMode: true,
    hasPendingUpdate: true,
    pendingReason: 'dirty-conflict',
    pendingModules: ['worldbook:silver-palace'],
    mountedWorlds: { 'silver-palace': { mounted: true, hasUpdate: true } },
  };
  env.HOST.__KS_CLOUD_WB__ = {
    isCloudMode: () => true,
    getStatus: () => ({ ...wbPendingState }),
    getDetailedStatus: async () => ({ ok: true, ...wbPendingState, worlds: [] }),
    checkAndSyncMountedWorldbooks: async () => ({ ok: true, updated: false, needsConfirm: true, updatedModules: [], details: [] }),
  };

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
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.4');

    const root = mes0.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);

    // Explicitly invoke 3-way diff migration with old vs new worldbook entries
    await api.reconcileMvuOutfitsAfterWorldbookUpgrade({
      previousEntries: [wb220Old, wb224Old],
      nextEntries: [wb220New, wb224New],
      updatedModules: ['worldbook:silver-palace'],
      upgradeId: 'test-v044-scene2-reconcile',
    });
    await flushMicrotasks(6);

    const afterStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const muninAfter = afterStat.角色状态['SP-CHAR-MUNIN-001'];
    const ashleyAfter = afterStat.角色状态['SP-CHAR-CINDERELLA-001'];

    // ① Unedited old Munin bottom auto-migrated to v0.4.4 black shorts + black pantyhose!
    assert.ok(
      muninAfter.外观与衣着.下装.includes('紧身热裤') && muninAfter.外观与衣着.下装.includes('深黑半透连裤丝袜'),
      `场景②①: 雾宁未改旧下装必须原地热迁移为新版黑丝热裤，实际：${muninAfter.外观与衣着.下装}`,
    );
    // ② Mid-story outfit change (晚礼服) preserved 100% untouched!
    assert.equal(
      muninAfter.外观与衣着.上装,
      '星夜丝绒露肩晚礼服长袍',
      `场景②②: 剧情中已换装的晚礼服上装必须 100% 原样保留，实际：${muninAfter.外观与衣着.上装}`,
    );
    // ③ Manual 衣着覆写 role (Ashley) strictly skipped!
    assert.equal(ashleyAfter.衣着覆写.上装, '玩家手锁的绒毛居家睡衣');
    assert.equal(ashleyAfter.外观与衣着.下装, '旧下装保持不变', '场景②③: 启用了手动衣着覆写的角色必须严格跳过不覆写');

    // ④ Topbar 「世界书」 button .ks-wb-pending-dot badge appears on pending & clears once caught up!
    api.syncWorldbookPendingBadges(root);
    const wbBtn = root.querySelector('[data-ks-status-action="open-worldbook"]');
    assert.ok(wbBtn, '顶栏必须存在世界书按钮');
    const dotPending = wbBtn.querySelector('.ks-wb-pending-dot');
    assert.ok(dotPending && dotPending.hidden === false, '场景②④: hasPendingUpdate=true 时顶栏世界书按钮必须挂出可见 .ks-wb-pending-dot 角标');
    assert.equal(wbBtn.getAttribute('data-ks-pending-update'), '1');

    wbPendingState = {
      cloudMode: true,
      hasPendingUpdate: false,
      pendingReason: '',
      pendingModules: [],
      mountedWorlds: { 'silver-palace': { mounted: true, hasUpdate: false } },
    };
    api.syncWorldbookPendingBadges(root);
    const dotCleared = wbBtn.querySelector('.ks-wb-pending-dot');
    assert.equal(Boolean(dotCleared && dotCleared.hidden === false), false, '场景②④: 追平后顶栏 .ks-wb-pending-dot 角标必须自动隐藏或移除');
    assert.notEqual(wbBtn.getAttribute('data-ks-pending-update'), '1');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    delete env.HOST.__KS_CLOUD_WB__;
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 3: 《无职转生》「原著前情洁净（无职·艾莉丝）」Full Chain (Opening + Zod + 0004 + 0003 + 0503~0506)
// ============================================================================
test('v0.4.4 场景③: 《无职转生》原著前情洁净（无职·艾莉丝）全链路（开局开关条件/重置/落盘 + Zod 兼容 + 0004 + 0003/0503~0506 动态 EJS）', async () => {
  // 3A. 0004 & Zod schema contract
  const initVarMd = readWbTextById(4);
  assert.ok(/卡版本\s*:\s*['"]?0\.4\.4['"]?/.test(initVarMd), '0004 卡版本必须为 0.4.4');
  assert.ok(/无职前情洁净\s*:\s*false/.test(initVarMd), '0004 世界线必须声明 无职前情洁净: false');

  const { Schema } = await loadZodSchemaInMock();
  const legacyParsed = Schema.parse({});
  assert.equal(legacyParsed.元数据.卡版本, '0.4.4');
  assert.equal(legacyParsed.世界线.无职前情洁净, false, 'Zod 旧存档缺省 世界线.无职前情洁净 必须自动补 false');
  const enabledParsed = Schema.parse({ 世界线: { 无职前情洁净: true } });
  assert.equal(enabledParsed.世界线.无职前情洁净, true, 'Zod 显式 世界线.无职前情洁净: true 必须完整保留');

  // 3B. Opening Lobby UI gating, world-switch reset & Floor 0 lock
  const env = createMockHost({
    firstMes: FIRST_MES_HTML,
    userName: '异界剑客',
    initialMvuData: { stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.4', 身份锁定: false } } },
  });
  try {
    mountHtml(env.document.body, FIRST_MES_HTML);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const openingApi = env.HOST.__KS_OPENING__;
    assert.equal(openingApi.version, '0.4.4');

    // Silver Palace (default) -> switch MUST NOT be shown
    assert.equal(env.document.getElementById('ks-mt-clean-prequel-box'), null, '白银之城下严禁展示无职前情洁净开关');

    // Switch to Mushoku Tensei (defaults to Ch4, self mode) -> switch MUST appear!
    env.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    assert.equal(openingApi.getState().draft.chapterNum, 4);
    assert.ok(env.document.getElementById('ks-mt-clean-prequel-box'), '无职 Ch4 非扮演原著主角必须展示 #ks-mt-clean-prequel-box');

    // Switch to Ch3 (< 4) -> switch MUST hide!
    const chSel3 = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel3.value = '3';
    chSel3.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(env.document.getElementById('ks-mt-clean-prequel-box'), null, '无职第 3 章（<4）必须隐藏无职前情洁净开关');

    // Switch back to Ch4 & select 扮演原著主角 (canon) -> switch MUST hide!
    const chSel4 = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel4.value = '4';
    chSel4.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-identity-mode="canon"]').click();
    assert.equal(env.document.getElementById('ks-mt-clean-prequel-box'), null, '无职 Ch4 扮演原著主角模式下必须隐藏无职前情洁净开关');

    // Switch back to self mode -> visible -> check it -> switch away to silver-palace -> auto-resets false!
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    const chk = env.document.getElementById('ks-mt-clean-prequel-check');
    assert.ok(chk && chk.checked === false);
    chk.checked = true;
    chk.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(openingApi.getState().draft.mtCleanPrequel, true);

    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    assert.equal(openingApi.getState().draft.mtCleanPrequel, false, '切回其他世界时 mtCleanPrequel 必须自动归 false');
    assert.equal(env.document.getElementById('ks-mt-clean-prequel-box'), null);

    // Switch back to mushoku-tensei Ch4 self, enable switch & lock Floor 0 -> stat_data.世界线.无职前情洁净 === true!
    env.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    const chk2 = env.document.getElementById('ks-mt-clean-prequel-check');
    chk2.checked = true;
    chk2.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const lockRes = await openingApi.lockOpening(null, { autoSend: false });
    assert.equal(lockRes?.ok, true);
    const lockedStat = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(lockedStat.世界.作品ID, 'mushoku-tensei');
    assert.equal(lockedStat.世界线.无职前情洁净, true, '勾选无职前情洁净锁定 0 楼后 世界线.无职前情洁净 必须写入 true');
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 3C. Real EJS evaluation on 0003 & 0503~0506 (zero-overhead when off or non-MT!)
  const wb0003 = readWbTextById(3);
  const r0003Off = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei', 章节号: 4 }, 世界线: { 无职前情洁净: false } }) });
  const r0003Empty = renderEjsInVm(wb0003, {});
  const r0003SpTrue = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'silver-palace', 章节号: 4 }, 世界线: { 无职前情洁净: true } }) });
  const r0003MtCh2DirtyTrue = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei', 章节号: 2 }, 世界线: { 无职前情洁净: true } }) });
  const r0003MtCh4True = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei', 章节号: 4 }, 世界线: { 无职前情洁净: true } }) });
  const r0003MtTrue = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei' }, 世界线: { 无职前情洁净: true } }) });

  assert.equal(r0003Off, r0003Empty, '0003 关闭无职前情洁净时应与空态严格 0 字符差异');
  assert.equal(r0003SpTrue, r0003Off, '0003 在非无职世界（白银之城）即便标志为 true 也必须严格 0 字符增量');
  assert.equal(r0003MtCh2DirtyTrue, r0003Off, 'W-P2-1: 0003 在无职第 2 章脏档 无职前情洁净:true 下严禁提前输出第 3 章末剧透（严格 0 字符增量）');
  assert.ok(r0003MtCh4True.length > r0003Off.length, '0003 在无职第 4 章开启无职前情洁净时必须精准注入前情洁净裁定');
  assert.ok(r0003MtCh4True.includes('艾莉丝') && r0003MtCh4True.includes('从未发生'), '0003 第 4 章注入裁定必须明确艾莉丝与鲁迪从未发生越界亲密关系');
  assert.equal(r0003MtTrue, r0003MtCh4True, '0003 缺省章节号时应兼容放行输出前情洁净裁定');
  assert.equal(r0003MtTrue.includes('<%'), false);

  for (const uid of [503, 504, 505, 506]) {
    const tpl = readWbTextById(uid);
    const outOff = renderEjsInVm(tpl, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei' }, 世界线: { 无职前情洁净: false } }) });
    const outNoFn = renderEjsInVm(tpl, {});
    const outOn = renderEjsInVm(tpl, { ksReadStatData: () => ({ 世界: { 作品ID: 'mushoku-tensei' }, 世界线: { 无职前情洁净: true } }) });
    assert.equal(outOff, outNoFn, `0${uid} 关闭态与无函数空态输出必须一致`);
    assert.equal(outOn.includes('<%'), false, `0${uid} 渲染后严禁残留 <% EJS 标签`);
    assert.ok(outOn.length > outOff.length, `0${uid} 开启无职前情洁净时必须精准注入裁定`);
    assert.ok(outOn.includes('艾莉丝') && /从未发生|无越界|无任何越界/.test(outOn), `0${uid} 开启无职前情洁净后必须包含艾莉丝洁净裁定`);
  }
});

// ============================================================================
// Test 4: 0003 / 0012 Four-World Freedom Charter Rendering
// ============================================================================
test('v0.4.4 场景④: 0003 自定义身份绝对优先硬条款 & 0012 存在且不顶替三轨自由度精准渲染（其余主角模式 0 误渲染）', () => {
  const wb0003 = readWbTextById(3);
  const out0003 = renderEjsInVm(wb0003, { ksReadStatData: () => ({ 世界: { 作品ID: 'silver-palace' }, 世界线: {} }) });
  assert.ok(out0003.includes('玩家自定义身份绝对优先') && out0003.includes('严禁锁死出身'), '0003 必须包含不锁出身 / 自定义身份绝对优先硬条款');

  const wb0012 = readWbTextById(12);
  const outKeep = renderEjsInVm(wb0012, {
    ksReadStatData: () => ({ 世界线: { 原著主角处理模式: '存在且不顶替' } }),
  });
  assert.ok(
    outKeep.includes('轨 1') && outKeep.includes('轨 2') && outKeep.includes('轨 3'),
    '0012 在「存在且不顶替」下必须完整渲染轨 1 / 轨 2 / 轨 3 三轨自由度',
  );
  assert.ok(outKeep.includes('边缘化原著主角') && outKeep.includes('接管核心舞台'), '0012 轨 3 必须显式允许边缘化原著主角并接管核心舞台');

  for (const mode of ['扮演原著主角', '存在且顶替', '不存在']) {
    const outOther = renderEjsInVm(wb0012, {
      ksReadStatData: () => ({ 世界线: { 原著主角处理模式: mode } }),
    });
    assert.equal(outOther.includes('边缘化原著主角'), false, `0012 在「${mode}」模式下严禁误渲染存在且不顶替三轨自由度块`);
    assert.equal(outOther.includes('<%'), false);
  }
});

// ============================================================================
// Test 5: Four-World Content Regressions (0529 / 0540 / 0503 / 0201 / 0202 / 0216 / 0422 / 0319 / 0386 / 0387 / 0349)
// ============================================================================
test('v0.4.4 场景⑤: 四世界内容回归（0529 解封保罗/艾莉丝/双口径、0540 鲁迪底色与轨3锚点、0503 贝卡利特与剑之圣地直通、白银/终末地/影实三轨与 0202 逻辑修复、0386/0387/0349 净词）', () => {
  const wb0529 = readWbTextById(529);
  assert.ok(wb0529.includes('保罗') && wb0529.includes('合法存活') && wb0529.includes('强行写死'), '0529 必须解封保罗生还跨章存活');
  assert.ok(wb0529.includes('剑之圣地') && /通信|切磋|邀约/.test(wb0529), '0529 必须解封艾莉丝剑之圣地主动互动');
  assert.ok(wb0529.includes('MF Books') && /Web/.test(wb0529), '0529 必须放行鲁迪前世 LN + Web 双口径');

  const wb0540 = readWbTextById(540);
  assert.ok(wb0540.includes('MF Books') && /Web/.test(wb0540) && wb0540.includes('兄长年幼女儿'), '0540 必须并列 MF Books 文库版与 Web 原版双口径前世黑历史');
  assert.ok(/见强即馁|见人强己便失干劲/.test(wb0540) && wb0540.includes('二线'), '0540 必须包含轨 3 见强即馁退居二线防 OOC 锚点');

  const wb0503 = readWbTextById(503);
  assert.ok(wb0503.includes('贝卡利特') && wb0503.includes('洛琪希') && wb0503.includes('保罗'), '0503 必须打通外派贝卡利特抢救洛琪希与保罗通道');
  assert.ok(wb0503.includes('剑之圣地') && wb0503.includes('艾莉丝'), '0503 必须打通通信或亲赴剑之圣地切磋艾莉丝通道');

  for (const uid of [201, 202, 216, 422, 319]) {
    const txt = readWbTextById(uid);
    assert.ok(/三轨|轨 3|轨3|边缘化/.test(txt), `0${uid} 必须挂载三轨自由度 / 轨 3 规则`);
  }

  const wb0202 = readWbTextById(202);
  assert.ok(wb0202.includes('尸检') && /身份掉包|假死/.test(wb0202), '0202 必须修复《死体苏生之谜》法医尸检/掉包切入逻辑');
  assert.ok(/协查|智取|交涉/.test(wb0202), '0202 必须以查证/智取交涉替代生硬打女仆桥段');
  for (const name of ['菲莉亚娜女王', '库拉蒂', '馨西亚二世', '汀思黎', '摩戈', '边沁', '梭闪', '考狄莱', '菲斯', '绊生']) {
    assert.ok(wb0202.includes(name), `0202 必须开放白银群像女角色「${name}」交汇通道`);
  }

  const wb0386 = readWbTextById(386);
  const wb0387 = readWbTextById(387);
  const wb0349 = readWbTextById(349);
  assert.equal(wb0386.includes('表世界校医态'), false, '0386 缪详版必须已去除「表世界校医态」');
  assert.equal(wb0387.includes('表世界校医态'), false, '0387 缪略版必须已去除「表世界校医态」');
  assert.equal(wb0349.includes('潜伏'), false, '0349 努略版必须已柔化去除「潜伏」剧透词');

  // [W-P1-1] Mushoku brief cards 0547 (Eris brief) & 0549 (Paul brief) anti-deadlock permanent guard!
  const wb0547 = readWbTextById(547);
  assert.equal(wb0547.includes('主线严禁提前出场'), false, 'W-P1-1: 0547 艾莉丝略卡严禁残留「主线严禁提前出场」死锁条款');
  assert.ok(
    wb0547.includes('剑之圣地') && /通信|切磋|邀约/.test(wb0547),
    'W-P1-1: 0547 艾莉丝略卡必须明确开放剑之圣地主动通信/切磋互动',
  );
  const wb0549 = readWbTextById(549);
  assert.ok(
    wb0549.includes('贝卡利特') && wb0549.includes('救下保罗') && /正常存活|合法存活/.test(wb0549),
    'W-P1-1: 0549 保罗略卡严禁无条件写死第 6 章不可出场，必须包含贝卡利特救下保罗后第 6~7 章正常存活分支',
  );
});

// ============================================================================
// Test 6: cloud-loader.template.js Edge-Case Guards (Missing Version, getManifest Anti-Downgrade, Auto WB Sync)
// ============================================================================
test('v0.4.4 场景⑥: cloud-loader.template.js 边角守卫（缺失/空 version 畸形清单拒收、getManifest 防降级回退 IDB 高版本、冷启与 SWR 自动触发世界书同步）', async () => {
  const openCode = '/* KS_OPEN_044 */ globalThis.__OPEN_044__ = 1;';
  const coreReg = JSON.stringify({ schemaVersion: 1, meta: { version: '0.4.4', defaultWorldId: 'silver-palace' }, worldOrder: ['silver-palace'] });
  const spReg = JSON.stringify({ id: 'silver-palace', name: '白银之城' });
  const mk = (file, txt, verifyToken) => {
    const sha = sha256Hex(txt);
    return { file, sha256: sha, shortHash: sha.slice(0, 8), bytes: Buffer.byteLength(txt, 'utf8'), verifyToken };
  };
  const openFile = `scripts/ks-opening.${sha256Hex(openCode).slice(0, 8)}.js`;
  const coreFile = `registry/core.${sha256Hex(coreReg).slice(0, 8)}.json`;
  const spFile = `registry/worlds/silver-palace.${sha256Hex(spReg).slice(0, 8)}.json`;

  const makeManifest = ver => ({
    schemaVersion: 1,
    ...(ver !== undefined ? { version: ver } : {}),
    generatedAt: `det-${ver || 'missing'}`,
    scripts: { opening: mk(openFile, openCode, 'KS_OPEN_044') },
    registry: { core: mk(coreFile, coreReg, 'schemaVersion'), worlds: { 'silver-palace': mk(spFile, spReg, 'silver-palace') } },
  });

  let manifestMode = 'valid-0.4.4';
  const assetFiles = { [openFile]: openCode, [coreFile]: coreReg, [spFile]: spReg };
  const server = http.createServer((req, res) => {
    const rel = (req.url || '').replace(/^\/+/, '');
    if (rel === 'manifest.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      if (manifestMode === 'missing-ver') res.end(JSON.stringify(makeManifest(undefined)));
      else if (manifestMode === 'empty-ver') res.end(JSON.stringify(makeManifest('   ')));
      else if (manifestMode === 'stale-0.4.0') res.end(JSON.stringify(makeManifest('0.4.0')));
      else res.end(JSON.stringify(makeManifest('0.4.4')));
      return;
    }
    if (Object.prototype.hasOwnProperty.call(assetFiles, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(assetFiles[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const loaderSrc = CLOUD_LOADER_TEMPLATE
    .replaceAll('__KS_SCRIPT_KEY__', 'opening')
    .replaceAll('__KS_DISPLAY_NAME__', '开局引擎')
    .replaceAll('__KS_CARD_VERSION__', '0.4.4')
    .replaceAll('__KS_VERIFY_TOKEN__', 'KS_OPEN_044');

  const createVmHost = (idb, { wbSpy = null } = {}) => {
    const lsMap = new Map();
    const errors = [];
    const h = {
      location: { hostname: '127.0.0.1' },
      localStorage: { getItem: k => lsMap.get(k) ?? null, setItem: (k, v) => lsMap.set(k, String(v)), removeItem: k => lsMap.delete(k) },
      indexedDB: idb,
      toastr: { info: () => {}, warning: () => {}, error: m => errors.push(String(m || '')), success: () => {} },
      crypto: globalThis.crypto,
      TextEncoder: globalThis.TextEncoder,
      AbortController: globalThis.AbortController,
      URL: globalThis.URL,
      Blob: globalThis.Blob,
      fetch: globalThis.fetch,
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
      __KS_CLOUD_BASE_OVERRIDE__: origin,
    };
    if (wbSpy) h.__KS_CLOUD_WB__ = { checkAndSyncMountedWorldbooks: wbSpy };
    h.window = h;
    h.parent = h;
    h.globalThis = h;
    return { host: h, errors };
  };

  try {
    // 6A. Missing version & whitespace-only version MUST be rejected (throw error, NEVER fall back to CV!)
    for (const badMode of ['missing-ver', 'empty-ver']) {
      manifestMode = badMode;
      const idbBad = createInMemoryIdbV2();
      const { host: hBad, errors: errsBad } = createVmHost(idbBad);
      let ranBad = false;
      hBad.__KS_CLOUD_TEST_EXECUTOR__ = () => { ranBad = true; };
      new vm.Script(loaderSrc, { filename: `loader-${badMode}.js` }).runInContext(vm.createContext(hBad));
      assert.equal(
        await waitForCondition(() => errsBad.length > 0, 3000),
        true,
        `场景⑥A(${badMode}): 缺失或空白 version 的畸形 manifest.json 必须报错拒收`,
      );
      assert.equal(ranBad, false, `场景⑥A(${badMode}): 畸形清单绝不可静默回退 CV 并执行脚本`);
      await assert.rejects(
        () => hBad.__KS_CLOUD_SYNC__.getManifest(true),
        /version|无效|失败/i,
        `场景⑥A(${badMode}): getManifest(true) 必须显式抛错`,
      );
    }

    // 6B. Cold boot on valid 0.4.4 -> triggers CW().checkAndSyncMountedWorldbooks (loader-init)
    //     + getManifest(true) against stale 0.4.0 falls back to cached 0.4.4 from IDB!
    manifestMode = 'valid-0.4.4';
    const sharedIdb = createInMemoryIdbV2();
    const wbSyncCallsInit = [];
    const { host: hInit } = createVmHost(sharedIdb, {
      wbSpy: async opts => {
        wbSyncCallsInit.push(opts);
        return { ok: true, updated: false, updatedModules: [], details: [] };
      },
    });
    let ranInit = false;
    hInit.__KS_CLOUD_TEST_EXECUTOR__ = () => { ranInit = true; };
    new vm.Script(loaderSrc, { filename: 'loader-init-044.js' }).runInContext(vm.createContext(hInit));
    assert.equal(await waitForCondition(() => ranInit, 4000), true, '场景⑥C: 0.4.4 冷启必须成功');
    await hInit.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(
      await waitForCondition(() => wbSyncCallsInit.length >= 1, 2000),
      true,
      '场景⑥C: 冷启在 autoUpdate 开启时必须自动触发 CW().checkAndSyncMountedWorldbooks',
    );
    assert.equal(wbSyncCallsInit[0].interactive, false);

    // Switch origin to stale 0.4.0 -> getManifest(true) MUST fall back to IDB cached 0.4.4 (never downgrade!)
    manifestMode = 'stale-0.4.0';
    const gmRes = await hInit.__KS_CLOUD_SYNC__.getManifest(true);
    assert.equal(gmRes?.manifest?.version, '0.4.4', `场景⑥B: getManifest 遇过期 0.4.0 节点必须回退 IDB 缓存的 0.4.4 清单，实际：${gmRes?.manifest?.version}`);
    assert.equal(gmRes?.version, '0.4.4');

    // Without cached IDB manifest, getManifest(true) against stale 0.4.0 MUST reject!
    const emptyIdb = createInMemoryIdbV2();
    const { host: hEmpty } = createVmHost(emptyIdb);
    new vm.Script(loaderSrc, { filename: 'loader-stale-no-cache.js' }).runInContext(vm.createContext(hEmpty));
    await flushMicrotasks(6);
    await assert.rejects(
      () => hEmpty.__KS_CLOUD_SYNC__.getManifest(true),
      /过旧|降级|失败/,
      '场景⑥B: 无合法缓存时遇低版本 0.4.0 节点必须拒绝降级并抛错',
    );

    // 6C. Warm cache boot SWR (same 0.4.4 hashes!) MUST ALSO auto-trigger CW().checkAndSyncMountedWorldbooks!
    manifestMode = 'valid-0.4.4';
    const wbSyncCallsSwr = [];
    const { host: hSwr } = createVmHost(sharedIdb, {
      wbSpy: async opts => {
        wbSyncCallsSwr.push(opts);
        return { ok: true, updated: false, updatedModules: [], details: [] };
      },
    });
    let ranSwr = false;
    hSwr.__KS_CLOUD_TEST_EXECUTOR__ = () => { ranSwr = true; };
    new vm.Script(loaderSrc, { filename: 'loader-swr-044.js' }).runInContext(vm.createContext(hSwr));
    assert.equal(await waitForCondition(() => ranSwr, 4000), true, '场景⑥C: 热缓存启动必须成功');
    await hSwr.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(
      await waitForCondition(() => wbSyncCallsSwr.length >= 1, 2000),
      true,
      '场景⑥C: 热启 SWR 即使脚本哈希未变也必须自动触发 CW().checkAndSyncMountedWorldbooks',
    );
    assert.equal(wbSyncCallsSwr[0].interactive, false);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

// ============================================================================
// Test 7: [Wave 4 R2 #1296 OPEN-P1-1/S-P1-1 & OPEN-P2-1] Real 01_ks_opening.js lockOpening() x Real initCloudWorldbookMounter Cross-Module Integration
// ============================================================================
test('v0.4.4 场景⑦: [Wave 4 R2 真实跨模块联调] 真实 01_ks_opening.js lockOpening(无职Ch4) × 真实 initCloudWorldbookMounter 自动追平残留过期白银假章分片 + Ch4->Ch3 归零 mtCleanPrequel', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.4');
  const spLatestSha = shardPack.worldShards['silver-palace'].meta.sha256;
  const mtLatestSha = shardPack.worldShards['mushoku-tensei'].meta.sha256;
  const coreLatestSha = shardPack.coreShard.meta.sha256;

  // Build initial worldbook containing core(16) + outdated silver-palace(65, old Munin bottom) + forged legacy:true stamp + custom uid:999001!
  const outdatedSpEntries = structuredClone(shardPack.worldShards['silver-palace'].data.entries);
  const oldMunin = outdatedSpEntries.find(e => Number(e.uid) === 220);
  assert.ok(oldMunin);
  oldMunin.content = oldMunin.content.replace(
    /- 下装：[^\n]+/,
    '- 下装：维多利亚侦探制式修身深色下装与外勤长靴。',
  );
  const forgedSpLegacyStamp = createTavernHelperCloudStampEntry({
    cardVersion: '0.4.3',
    coreSha256: coreLatestSha,
    mountedWorlds: {
      'silver-palace': {
        sha256: spLatestSha,
        shortHash: spLatestSha.slice(0, 8),
        entryCount: 65,
        version: '0.4.3',
        legacy: true,
      },
    },
  });
  const customEntry = {
    uid: 999001,
    name: '[玩家自建]跨模块联调私设',
    enabled: true,
    strategy: { type: 'constant', keys: [], keys_secondary: { logic: 'and_any', keys: [] }, scan_depth: 'same_as_global' },
    position: { type: 'after_character_definition', role: 'system', depth: 4, order: 500 },
    content: '跨模块联调自建词条，严禁覆盖或删除',
    probability: 100,
    recursion: { prevent_incoming: false, prevent_outgoing: false, delay_until: null },
    effect: { sticky: null, cooldown: null, delay: null },
  };

  const env = createMockHost({
    firstMes: FIRST_MES_HTML,
    userName: '跨模块联调旅人',
    worldbookEntries: [
      ...structuredClone(shardPack.coreShard.data.entries),
      forgedSpLegacyStamp,
      ...outdatedSpEntries,
      structuredClone(customEntry),
    ],
    initialMvuData: { stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.4', 身份锁定: false } } },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v044-r2-opening-mounter-cross-module' },
  });
  env.stContext.characterId = 0;
  env.stContext.characters = [{
    name: 'KinderSurprise',
    avatar: 'KinderSurprise.png',
    data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
  }];

  // Wire ONLY __KS_CLOUD_SYNC__ (do NOT mock __KS_CLOUD_WB__ — 01_ks_opening.js boots REAL initCloudWorldbookMounter!)
  const manifest = { schemaVersion: 1, version: '0.4.4', worldbooks: shardPack.wbManifestSection };
  const idbShardCache = new Map();
  const resolveShard = key => (
    key === 'core'
      ? shardPack.coreShard
      : (key.startsWith('world:') ? shardPack.worldShards[key.slice('world:'.length)] : shardPack.worldShards[key])
  );
  env.HOST.__KS_CLOUD_SYNC__ = {
    isAutoUpdateEnabled: () => true,
    getManifest: async () => ({ manifest, source: '127.0.0.1', version: '0.4.4' }),
    readCachedManifest: async () => manifest,
    readCachedWorldbookShard: async key => (idbShardCache.has(key) ? structuredClone(idbShardCache.get(key)) : null),
    fetchWorldbookShard: async key => {
      const s = resolveShard(key);
      assert.ok(s, `未找到模拟分片：${key}`);
      const rec = { ...s.meta, key, version: '0.4.4', source: '127.0.0.1', data: structuredClone(s.data) };
      idbShardCache.set(key, rec);
      return { rec, upd: true };
    },
  };

  try {
    mountHtml(env.document.body, FIRST_MES_HTML);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(10);

    const openingApi = env.HOST.__KS_OPENING__;
    const realCloudWb = env.HOST.__KS_CLOUD_WB__;
    assert.ok(realCloudWb && realCloudWb.isCloudMode() === true, '01_ks_opening.js 必须真实挂载 initCloudWorldbookMounter 实例');
    assert.equal(realCloudWb.version, '0.4.4');

    // Switch to Mushoku Tensei Ch4 (self mode) so requiredWorldIds ONLY contains 'mushoku-tensei' (NOT 'silver-palace'!)
    env.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    assert.equal(openingApi.getState().draft.worldId, 'mushoku-tensei');
    assert.equal(openingApi.getState().draft.chapterNum, 4);

    // [OPEN-P2-1] Check mtCleanPrequel on Ch4 -> switch to Ch3 -> draft.mtCleanPrequel MUST reset to false immediately (and stay false back on Ch4!)
    const chk4 = env.document.getElementById('ks-mt-clean-prequel-check');
    assert.ok(chk4, '无职 Ch4 自创角色必须展示 #ks-mt-clean-prequel-check');
    chk4.checked = true;
    chk4.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(openingApi.getState().draft.mtCleanPrequel, true);

    const chSelTo3 = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSelTo3.value = '3';
    chSelTo3.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(openingApi.getState().draft.mtCleanPrequel, false, 'OPEN-P2-1: 无职 Ch4 勾选前情洁净后切至 Ch3，draft.mtCleanPrequel 必须立即归零为 false');

    const chSelBack4 = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSelBack4.value = '4';
    chSelBack4.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(openingApi.getState().draft.mtCleanPrequel, false, 'OPEN-P2-1: 从 Ch3 切回 Ch4 不得复活旧勾选状态');

    // [OPEN-P1-1 / S-P1-1] Execute real lockOpening() on Mushoku Ch4!
    // Must mount mushoku-tensei AND inspect real cloudWb.getStatus() -> auto-catch-up outdated silver-palace legacy shard!
    const lockRes = await openingApi.lockOpening(null, { autoSend: false });
    assert.equal(lockRes?.ok, true, `场景⑦: lockOpening() 必须成功，实际：${JSON.stringify(lockRes)}`);
    await flushMicrotasks(10);

    const wbAfter = await env.HOST.getWorldbook('KinderSurprise');
    const muninAfter = wbAfter.find(e => Number(e.uid) === 220);
    assert.ok(
      muninAfter && muninAfter.content.includes('紧身热裤') && muninAfter.content.includes('深黑半透连裤丝袜'),
      'OPEN-P1-1/S-P1-1: 无职 Ch4 lockOpening() 必须经真实 getStatus() 识别残留过期白银假章并自动追平 uid=220 为新版黑丝热裤',
    );
    assert.equal(muninAfter.content.includes('维多利亚侦探制式修身深色下装'), false);

    const rawStamp = JSON.parse(wbAfter.find(e => Number(e.uid) === 16).content);
    assert.equal(Object.prototype.hasOwnProperty.call(rawStamp.mountedWorlds['silver-palace'] || {}, 'legacy'), false, '追平后白银印章严禁残留 legacy 字段');
    assert.equal(rawStamp.mountedWorlds['silver-palace']?.sha256, spLatestSha);
    assert.equal(rawStamp.mountedWorlds['mushoku-tensei']?.sha256, mtLatestSha);

    const customAfter = wbAfter.find(e => Number(e.uid) === 999001);
    assert.ok(customAfter && customAfter.content === customEntry.content && customAfter.enabled === true, '自建 uid=999001 必须 100% 保留');
    assert.equal(realCloudWb.getStatus().hasPendingUpdate, false, 'OPEN-P1-1/S-P1-1: 全部追平完成后真实 cloudWb.getStatus().hasPendingUpdate 必须为 false');
  } finally {
    env.HOST.__KS_CLOUD_WB__?.destroy?.();
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});
