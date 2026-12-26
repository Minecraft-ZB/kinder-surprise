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
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  KS_CLOUD_WB_STAMP_UID,
  KS_CLOUD_WB_STAMP_COMMENT,
  KS_WB_IMPLICIT_KEYS,
  ccv3EntryToTavernHelperEntry,
  tavernHelperEntryToCcv3Entry,
  verifyLosslessWorldbookEntry,
  classifyWorldbookEntryShard,
  createCcv3CloudStampEntry,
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
const CLOUD_LOADER_TEMPLATE = fs.readFileSync(path.join(SRC_DIR, 'scripts', 'cloud-loader.template.js'), 'utf8');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');

function sha256Hex(text) {
  return crypto.createHash('sha256').update(Buffer.from(String(text), 'utf8')).digest('hex');
}

function loadFullCcv3WorldbookEntries() {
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
  return { manifest, entries };
}

function buildRealWorldbookShardMap(cardVersion = '0.4.1') {
  const { entries } = loadFullCcv3WorldbookEntries();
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
    assert.ok(buckets[bucket], `未识别的世界书分片归属：uid=${e.id} -> ${JSON.stringify(cls)}`);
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

function createFakeCloudSyncFromShards(shardPack, { delayMs = 0, version = '0.4.1', onFetch = null } = {}) {
  const manifest = {
    schemaVersion: 1,
    version,
    worldbooks: shardPack.wbManifestSection,
  };
  const cache = new Map();
  const resolveShard = key => (
    key === 'core'
      ? shardPack.coreShard
      : (key.startsWith('world:') ? shardPack.worldShards[key.slice('world:'.length)] : shardPack.worldShards[key])
  );
  return {
    getManifest: async () => ({ manifest, source: '127.0.0.1', version }),
    readCachedManifest: async () => ({ manifest, source: '127.0.0.1', version }),
    readCachedWorldbookShard: async key => (cache.has(key) ? structuredClone(cache.get(key)) : null),
    fetchWorldbookShard: async (key, entryMeta) => {
      if (typeof onFetch === 'function') {
        const custom = await onFetch(key, entryMeta);
        if (custom !== undefined) return custom;
      }
      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
      const shard = resolveShard(key);
      assert.ok(shard, `未找到模拟世界书分片：${key}`);
      const rec = {
        ...shard.meta,
        key,
        version,
        source: '127.0.0.1',
        data: structuredClone(shard.data),
      };
      cache.set(key, rec);
      return rec;
    },
    getStatus: () => ({ mode: 'cloud', version, source: '127.0.0.1', shortHash: 'abcd1234' }),
    checkNow: async () => ({ ok: true, updated: false, version, shortHash: 'abcd1234', source: '127.0.0.1' }),
    _cache: cache,
  };
}

function createVersionedInMemoryIndexedDb({ seedV1 = false } = {}) {
  const databases = new Map();
  if (seedV1) {
    const stores = new Map([
      ['bundles', new Map([['__legacy_v1_marker__', { code: '/* v0.4.0 kept */', sha256: 'deadbeef' }]])],
      ['registry', new Map()],
      ['meta', new Map()],
    ]);
    databases.set('ksCloudCacheV1', { version: 1, stores });
  }
  return {
    _databases: databases,
    open(name, version = 1) {
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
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
// Test 1: 394/394 CCv3 <-> TavernHelper lossless mapping + id=5 role:'user'/depth:1 + uid=16 0-Token stamp
// ============================================================================
test('v0.4.1 断言①: 全量 394/394 条目 CCv3 <-> TavernHelper 无损编解码（含全部 18 项 _ImplicitKeys、id=5 role:user/depth:1 与 uid=16 0-Token 印章）', () => {
  const { manifest, entries } = loadFullCcv3WorldbookEntries();
  assert.equal(entries.length, 394, '源世界书总数必须为 394 条');
  assert.equal(KS_CLOUD_WB_VERSION, '0.4.3');

  const counts = { core: 0, 'silver-palace': 0, 'eminence-in-shadow': 0, 'arknights-endfield': 0, 'mushoku-tensei': 0 };
  const seenUids = new Set();

  for (const ccv3 of entries) {
    assert.equal(seenUids.has(ccv3.id), false, `世界书 UID 重复：${ccv3.id}`);
    seenUids.add(ccv3.id);

    const cls = classifyWorldbookEntryShard(ccv3);
    const shard = cls.kind === 'world' ? cls.worldId : cls.kind;
    counts[shard] = (counts[shard] || 0) + 1;

    const th = ccv3EntryToTavernHelperEntry(ccv3);
    for (const implicitKey of KS_WB_IMPLICIT_KEYS) {
      assert.equal(
        Object.prototype.hasOwnProperty.call(th, implicitKey),
        true,
        `uid=${ccv3.id} 转换后的 TH 条目必须显式保留 _ImplicitKeys.${implicitKey}`,
      );
    }

    const diffRes = verifyLosslessWorldbookEntry(ccv3, th);
    assert.equal(diffRes.ok, true, `uid=${ccv3.id} 无损往返校验失败：${(diffRes.diffs || []).join('; ')}`);

    const back = tavernHelperEntryToCcv3Entry(th, { entryKeyOrder: manifest.entryKeyOrder });
    assert.equal(back.id, ccv3.id);
    assert.equal(back.content, ccv3.content);
    assert.equal(back.enabled, ccv3.enabled);
    assert.equal(back.constant, ccv3.constant);

    if (ccv3.id === 5) {
      assert.equal(th.position.type, 'at_depth', 'id=5 必须映射为 position.type === "at_depth"');
      assert.equal(th.position.role, 'user', 'id=5 必须精准保留 position.role === "user"');
      assert.equal(th.position.depth, 1, 'id=5 必须精准保留 position.depth === 1');
    }
  }

  assert.deepEqual(counts, {
    core: 16,
    'silver-palace': 65,
    'eminence-in-shadow': 91,
    'arknights-endfield': 114,
    'mushoku-tensei': 108,
  }, '394 条世界书分片计数必须精确匹配 16+65+91+114+108');
  assert.equal(seenUids.size, 394);

  // Verify uid=16 0-Token disabled cloud stamp (both CCv3 & TavernHelper forms)
  const fakeSha = sha256Hex('core-v041');
  const ccv3Stamp = createCcv3CloudStampEntry({
    cardVersion: '0.4.1',
    coreSha256: fakeSha,
    mountedWorlds: { 'silver-palace': 'abcd1234' },
    entryKeyOrder: manifest.entryKeyOrder,
  });
  assert.equal(ccv3Stamp.id, KS_CLOUD_WB_STAMP_UID);
  assert.equal(ccv3Stamp.comment, KS_CLOUD_WB_STAMP_COMMENT);
  assert.equal(ccv3Stamp.enabled, false, 'uid=16 印章必须 enabled === false（0 Token）');
  assert.equal(ccv3Stamp.constant, false, 'uid=16 印章必须 constant === false');
  assert.equal(ccv3Stamp.selective, true, 'uid=16 印章必须 selective === true');
  assert.deepEqual(ccv3Stamp.keys, [], 'uid=16 印章必须 keys === []');

  const thStamp = createTavernHelperCloudStampEntry({
    cardVersion: '0.4.1',
    coreSha256: fakeSha,
    mountedWorlds: { 'silver-palace': 'abcd1234' },
  });
  assert.equal(thStamp.uid, 16);
  assert.equal(thStamp.enabled, false);
  assert.equal(thStamp.strategy.type, 'selective');
  assert.deepEqual(thStamp.strategy.keys, []);

  const parsedStamp = parseCloudStampEntry([thStamp]);
  assert.deepEqual(parsedStamp, {
    schemaVersion: 1,
    cardVersion: '0.4.1',
    mode: 'cloud-sharded',
    coreSha256: fakeSha,
    mountedWorlds: { 'silver-palace': 'abcd1234' },
  });
});

// ============================================================================
// Test 2: Opening Lobby prewarm + lockOpening() hard barrier + syncWorldbook SP-C02 + starter loadout
// ============================================================================
test('v0.4.1 断言②: 开局大厅冷启预热 + lockOpening() 硬屏障等待白银分片挂载 + syncWorldbook 启用 SP-C02 并解析初始装备', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const initial17Entries = [
    ...shardPack.coreShard.data.entries,
    createTavernHelperCloudStampEntry({
      cardVersion: '0.4.1',
      coreSha256: shardPack.coreShard.meta.sha256,
      mountedWorlds: {},
    }),
  ];
  const firstMesHtml = fs.readFileSync(path.join(SRC_DIR, 'card', 'first_mes.html'), 'utf8');

  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '云端开局旅人',
    worldbookEntries: initial17Entries,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-opening-barrier' },
  });
  // Seed valid KinderSurprise card identity so card-switch double-lock recognizes current card
  env.stContext.characterId = 0;
  env.stContext.characters = [{
    name: 'KinderSurprise',
    avatar: 'KinderSurprise.png',
    data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
  }];

  const fetchedShardKeys = [];
  env.HOST.__KS_CLOUD_SYNC__ = createFakeCloudSyncFromShards(shardPack, {
    delayMs: 35,
    version: '0.4.1',
    onFetch: key => { fetchedShardKeys.push(key); },
  });

  try {
    mountHtml(env.document.body, firstMesHtml);
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    mountHtml(mes0, STATUS_SHELL_HTML);
    chatBox.appendChild(mes0);
    env.document.body.appendChild(chatBox);

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    assert.ok(env.HOST.__KS_CLOUD_WB__, '01_ks_opening.js 在云端模式下必须挂载 HOST.__KS_CLOUD_WB__');
    assert.equal(env.HOST.__KS_CLOUD_WB__.isCloudMode(), true);

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);

    // Lock opening -> MUST hit hard barrier waiting for silver-palace (65 entries) to mount!
    const lockRes = await env.HOST.__KS_OPENING__.lockOpening(null, { autoSend: false });
    assert.equal(lockRes?.ok, true, `断言②: lockOpening() 等待白银分片挂载完成后必须成功锁定 0 楼，实际：${JSON.stringify(lockRes)}`);
    await flushMicrotasks(10);

    const wbAfter = await env.HOST.getWorldbook('KinderSurprise');
    assert.equal(wbAfter.length, 16 + 1 + 65, `断言②: 锁定白银开局后世界书应包含 16 core + 1 stamp + 65 白银 = 82 条，实际 ${wbAfter.length}`);
    assert.ok(fetchedShardKeys.includes('world:silver-palace'), '必须拉取 world:silver-palace 分片');

    const spC02 = wbAfter.find(e => Number(e.uid ?? e.id) === 201);
    const spC01 = wbAfter.find(e => Number(e.uid ?? e.id) === 200);
    assert.equal(spC02?.enabled, true, '断言②: syncWorldbook 必须启用默认第 2 章 SP-C02 (uid=201)');
    assert.equal(spC01?.enabled, false, '断言②: 非当前章 SP-C01 (uid=200) 必须保持关闭');

    const stampAfter = parseCloudStampEntry(wbAfter);
    assert.equal(stampAfter?.mountedWorlds?.['silver-palace']?.sha256, shardPack.worldShards['silver-palace'].meta.sha256);

    // Console parses starter character from mounted cloud worldbook & backfills loadout!
    const consoleApi = env.HOST.__KS_CONSOLE__;
    const bfRes = await consoleApi.backfillCharacterLoadouts(true);
    const statAfter = bfRes?.statData || env.chat[0].variables[0].stat_data;
    assert.equal(statAfter.角色状态['SP-CHAR-MUNIN-001']?.初始装备已载入, true, '断言②: 云端挂载白银世界书后 Console 必须成功解析并回填雾宁初始装备');
  } finally {
    env.HOST.__KS_CLOUD_WB__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 3: Crossover Gacha & Plot Console world-switch incremental mount (non-active chapters disabled!)
// ============================================================================
test('v0.4.1 断言③: 跨界结缘与剧情控制台切世界增量挂载第 2/3 世界分片（非活跃世界全部条目首挂强制 enabled:false 防串章）', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const startEntries = [
    ...shardPack.coreShard.data.entries,
    createTavernHelperCloudStampEntry({
      cardVersion: '0.4.1',
      coreSha256: shardPack.coreShard.meta.sha256,
      mountedWorlds: { 'silver-palace': shardPack.worldShards['silver-palace'].meta.sha256 },
    }),
    ...shardPack.worldShards['silver-palace'].data.entries,
  ];

  let activeWorldId = 'silver-palace';
  const env = createMockHost({
    worldbookEntries: startEntries,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-incremental-mount' },
  });
  env.stContext.characterId = 0;
  env.stContext.characters = [{
    name: 'KinderSurprise',
    avatar: 'KinderSurprise.png',
    data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
  }];
  env.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();
  env.HOST.__KS_CLOUD_SYNC__ = createFakeCloudSyncFromShards(shardPack, { version: '0.4.1' });

  const mounter = initCloudWorldbookMounter({
    host: env.HOST,
    getActiveWorldId: () => activeWorldId,
  });

  try {
    // 1. Crossover Gacha pulls a guest from arknights-endfield while playing silver-palace!
    const gachaRes = await mounter.ensureWorldsMounted(['arknights-endfield'], { reason: 'phone-gacha-draw', silent: true });
    assert.equal(gachaRes.ok, true, '断言③: 跨界结缘增量挂载终末地世界分片必须成功');
    const wbAfterEf = await env.HOST.getWorldbook('KinderSurprise');
    assert.equal(wbAfterEf.length, 16 + 1 + 65 + 114, `增量挂载终末地后应为 196 条，实际 ${wbAfterEf.length}`);

    const efUidSet = new Set(shardPack.worldShards['arknights-endfield'].data.uids);
    const mountedEfEntries = wbAfterEf.filter(e => efUidSet.has(Number(e.uid ?? e.id)));
    assert.equal(mountedEfEntries.length, 114);
    assert.equal(
      mountedEfEntries.every(e => e.enabled === false),
      true,
      '断言③: 非活跃世界（终末地）首挂的全部 114 条目（含章节）必须强制 enabled === false 防串章',
    );

    // 2. Plot Console world switch to mushoku-tensei -> incremental mount of 3rd shard!
    activeWorldId = 'mushoku-tensei';
    const switchRes = await mounter.ensureWorldsMounted(['mushoku-tensei'], { reason: 'plot-world-switch' });
    assert.equal(switchRes.ok, true, '断言③: 剧情控制台切换至无职转生增量挂载必须成功');
    const wbAfterMt = await env.HOST.getWorldbook('KinderSurprise');
    assert.equal(wbAfterMt.length, 16 + 1 + 65 + 114 + 108, `再挂无职转生后应为 304 条，实际 ${wbAfterMt.length}`);

    const stamp = parseCloudStampEntry(wbAfterMt);
    assert.deepEqual(
      Object.keys(stamp.mountedWorlds).sort(),
      ['arknights-endfield', 'mushoku-tensei', 'silver-palace'],
      'uid=16 印章必须精准记录全部 3 个已挂载世界分片',
    );
  } finally {
    mounter.destroy();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 4: 100% preservation of player custom entry uid:999001 across mount, update & unmount + active unmount block
// ============================================================================
test('v0.4.1 断言④: 玩家自建词条 (uid:999001) 在挂载/热更/卸载全生命周期 100% 保留 + 严禁卸载当前活跃世界', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const customEntry = {
    uid: 999001,
    name: '玩家自建专属规则',
    enabled: true,
    strategy: { type: 'constant', keys: [], keys_secondary: { logic: 'and_any', keys: [] }, scan_depth: 'same_as_global' },
    position: { type: 'after_character_definition', role: 'system', depth: 4, order: 500 },
    content: '这是玩家手工编写的私房设定，绝不可被云端同步覆写或删除。',
    probability: 100,
    recursion: { prevent_incoming: false, prevent_outgoing: false, delay_until: null },
    effect: { sticky: null, cooldown: null, delay: null },
  };
  const startEntries = [
    ...shardPack.coreShard.data.entries,
    createTavernHelperCloudStampEntry({
      cardVersion: '0.4.1',
      coreSha256: shardPack.coreShard.meta.sha256,
      mountedWorlds: {},
    }),
    structuredClone(customEntry),
  ];

  const env = createMockHost({
    worldbookEntries: startEntries,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-custom-entry-preserve' },
  });
  env.stContext.characterId = 0;
  env.stContext.characters = [{
    name: 'KinderSurprise',
    avatar: 'KinderSurprise.png',
    data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
  }];
  env.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();

  // Prepare an updated v0.4.2 EIS shard to test hot-update preservation
  const shardPackV2 = buildRealWorldbookShardMap('0.4.2');
  shardPackV2.worldShards['eminence-in-shadow'].data.entries[0].content += '\n<!-- hot-updated-v042 -->';
  const v2Text = JSON.stringify(shardPackV2.worldShards['eminence-in-shadow'].data);
  const v2Sha = sha256Hex(v2Text);
  shardPackV2.worldShards['eminence-in-shadow'].text = v2Text;
  shardPackV2.worldShards['eminence-in-shadow'].meta.sha256 = v2Sha;
  shardPackV2.worldShards['eminence-in-shadow'].meta.shortHash = v2Sha.slice(0, 8);
  shardPackV2.worldShards['eminence-in-shadow'].meta.bytes = Buffer.byteLength(v2Text, 'utf8');
  shardPackV2.wbManifestSection.worlds['eminence-in-shadow'] = shardPackV2.worldShards['eminence-in-shadow'].meta;

  let activePack = shardPack;
  const syncV1 = createFakeCloudSyncFromShards(shardPack, { version: '0.4.1' });
  const syncV2 = createFakeCloudSyncFromShards(shardPackV2, { version: '0.4.2' });
  env.HOST.__KS_CLOUD_SYNC__ = {
    getManifest: (...a) => (activePack === shardPackV2 ? syncV2.getManifest(...a) : syncV1.getManifest(...a)),
    readCachedManifest: (...a) => (activePack === shardPackV2 ? syncV2.readCachedManifest(...a) : syncV1.readCachedManifest(...a)),
    readCachedWorldbookShard: (...a) => (activePack === shardPackV2 ? syncV2.readCachedWorldbookShard(...a) : syncV1.readCachedWorldbookShard(...a)),
    fetchWorldbookShard: (...a) => (activePack === shardPackV2 ? syncV2.fetchWorldbookShard(...a) : syncV1.fetchWorldbookShard(...a)),
    getStatus: () => ({ mode: 'cloud', version: activePack === shardPackV2 ? '0.4.2' : '0.4.1' }),
    checkNow: async () => ({ ok: true }),
  };

  const mounter = initCloudWorldbookMounter({
    host: env.HOST,
    getActiveWorldId: () => 'silver-palace',
  });

  const assertCustomIntact = async stageLabel => {
    const wb = await env.HOST.getWorldbook('KinderSurprise');
    const hit = wb.find(e => Number(e.uid ?? e.id) === 999001);
    assert.ok(hit, `断言④(${stageLabel}): 玩家自建词条 uid=999001 严禁丢失`);
    assert.equal(hit.content, customEntry.content, `断言④(${stageLabel}): 玩家自建词条正文必须逐字保留`);
    assert.equal(hit.enabled, true, `断言④(${stageLabel}): 玩家自建词条 enabled 必须保留`);
    return wb;
  };

  try {
    // 1. Mount silver-palace & eminence-in-shadow
    assert.equal((await mounter.ensureWorldsMounted(['silver-palace', 'eminence-in-shadow'])).ok, true);
    await assertCustomIntact('挂载双世界后');

    // 2. Hot-update eminence-in-shadow to v0.4.2
    activePack = shardPackV2;
    const updRes = await mounter.checkAndSyncMountedWorldbooks({ interactive: false, force: true });
    assert.equal(updRes.ok, true);
    assert.ok(updRes.updatedModules.includes('worldbook:eminence-in-shadow'), '热更应同步更新 worldbook:eminence-in-shadow');
    const wbAfterUpd = await assertCustomIntact('热更影实分片后');
    const updatedFirstEis = wbAfterUpd.find(e => Number(e.uid ?? e.id) === shardPackV2.worldShards['eminence-in-shadow'].data.uids[0]);
    assert.ok((updatedFirstEis?.content || '').includes('hot-updated-v042'));

    // 3. Active-world unmount MUST be rejected!
    const blockActive = await mounter.unmountWorld('silver-palace');
    assert.equal(blockActive.ok, false, '断言④: 严禁卸载当前活跃游玩世界 silver-palace');
    assert.ok(String(blockActive.reason || blockActive.message || '').includes('不可卸载'));
    await assertCustomIntact('拒绝卸载活跃世界后');

    // 4. Non-active unmount removes ONLY EIS entries while preserving Silver Palace + core + stamp + uid:999001!
    const unmountEis = await mounter.unmountWorld('eminence-in-shadow');
    assert.equal(unmountEis.ok, true, '卸载非活跃世界影实应成功');
    const wbAfterUnmount = await assertCustomIntact('卸载非活跃世界后');
    assert.equal(wbAfterUnmount.length, 16 + 1 + 1 + 65, `卸载影实后应精准剩 16 core + 1 stamp + 1 自建 + 65 白银 = 83 条，实际 ${wbAfterUnmount.length}`);
  } finally {
    mounter.destroy();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 5: Async mid-download card-switch double-lock safely aborts with ZERO writes
// ============================================================================
test('v0.4.1 断言⑤: 异步下载中途切换角色卡双锁拦截安全中止（对目标世界书与另一张卡严格 0 写入）', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const startEntries = [
    ...shardPack.coreShard.data.entries,
    createTavernHelperCloudStampEntry({
      cardVersion: '0.4.1',
      coreSha256: shardPack.coreShard.meta.sha256,
      mountedWorlds: {},
    }),
  ];

  const env = createMockHost({
    worldbookEntries: startEntries,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-card-switch-lock' },
  });
  // Add a second unrelated card's worldbook to prove ZERO collateral writes
  await env.HOST.createOrReplaceWorldbook('XenobladeWorld', [{ uid: 1, name: 'XB 词条', content: '勿动', enabled: true }]);
  env.spies.createOrReplaceWorldbookCalls.length = 0;

  env.stContext.characterId = 0;
  env.stContext.characters = [
    { name: 'KinderSurprise', avatar: 'KinderSurprise.png', data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } } },
    { name: 'XenobladeWorld', avatar: 'XenobladeWorld.png', data: { name: 'XenobladeWorld', extensions: { world: 'XenobladeWorld' } } },
  ];
  env.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();

  let releaseDownload = null;
  const downloadStarted = new Promise(resolve => {
    env.HOST.__KS_CLOUD_SYNC__ = createFakeCloudSyncFromShards(shardPack, {
      version: '0.4.1',
      onFetch: async key => {
        if (key === 'world:silver-palace') {
          resolve();
          await new Promise(r => { releaseDownload = r; });
        }
        return undefined;
      },
    });
  });

  const mounter = initCloudWorldbookMounter({
    host: env.HOST,
    getActiveWorldId: () => 'silver-palace',
  });

  try {
    const mountPromise = mounter.mountWorld('silver-palace');
    await downloadStarted;

    // Mid-download: user switches ST to XenobladeWorld!
    env.stContext.characterId = 1;
    await env.HOST.rebindCharWorldbooks('current', { primary: 'XenobladeWorld', additional: [] });
    releaseDownload();

    const res = await mountPromise;
    assert.equal(res.ok, false, '断言⑤: 下载中途切卡必须中止挂载');
    assert.equal(res.aborted, true, '断言⑤: 中止结果必须标记 aborted: true');
    assert.equal(res.reason, 'card-switched', `断言⑤: 中止原因应为 card-switched，实际：${res.reason}`);
    assert.equal(env.spies.updateWorldbookCalls.length, 0, '断言⑤: 切卡中止期间 updateWorldbookWith 写入次数必须严格为 0');
    assert.equal(env.spies.replaceWorldbookCalls.length, 0, '断言⑤: 切卡中止期间 replaceWorldbook 写入次数必须严格为 0');
    assert.equal(env.spies.createOrReplaceWorldbookCalls.length, 0, '断言⑤: 切卡中止期间 createOrReplaceWorldbook 写入次数必须严格为 0');
    assert.equal((await env.HOST.getWorldbook('XenobladeWorld')).length, 1, '另一张卡 XenobladeWorld 必须毫发无损');
    assert.equal((await env.HOST.getWorldbook('KinderSurprise')).length, 17, 'KinderSurprise 世界书必须保持原样未半写污染');
  } finally {
    mounter.destroy();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 6: Full network-offline fallback mounting worldbook shards from IDB ksCloudCacheV1 v2 + manifestFull
// ============================================================================
test('v0.4.1 断言⑥: 全断网降级（IDB ksCloudCacheV1 v1->v2 无损升级 + worldbooks 库 + meta/manifestFull 离线挂载已缓存世界 & 阻断未缓存世界）', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const coreReg = JSON.stringify({ schemaVersion: 1, meta: { version: '0.4.1', defaultWorldId: 'silver-palace' }, worldOrder: ['silver-palace'] });
  const spReg = JSON.stringify({ id: 'silver-palace', name: '白银之城' });
  const openCode = '/* KS_OPEN_041 */ globalThis.__OPEN_041__ = 1;';

  const mk = (file, txt, verifyToken) => {
    const sha = sha256Hex(txt);
    return { file, sha256: sha, shortHash: sha.slice(0, 8), bytes: Buffer.byteLength(txt, 'utf8'), verifyToken };
  };
  const openFile = `scripts/ks-opening.${sha256Hex(openCode).slice(0, 8)}.js`;
  const coreRegFile = `registry/core.${sha256Hex(coreReg).slice(0, 8)}.json`;
  const spRegFile = `registry/worlds/silver-palace.${sha256Hex(spReg).slice(0, 8)}.json`;

  const manifestObj = {
    schemaVersion: 1,
    version: '0.4.1',
    generatedAt: 'det-0.4.1',
    scripts: { opening: mk(openFile, openCode, 'KS_OPEN_041') },
    registry: { core: mk(coreRegFile, coreReg, 'schemaVersion'), worlds: { 'silver-palace': mk(spRegFile, spReg, 'silver-palace') } },
    worldbooks: shardPack.wbManifestSection,
  };
  const files = {
    'manifest.json': JSON.stringify(manifestObj),
    [openFile]: openCode,
    [coreRegFile]: coreReg,
    [spRegFile]: spReg,
    [shardPack.coreShard.meta.file]: shardPack.coreShard.text,
    [shardPack.worldShards['silver-palace'].meta.file]: shardPack.worldShards['silver-palace'].text,
    [shardPack.worldShards['eminence-in-shadow'].meta.file]: shardPack.worldShards['eminence-in-shadow'].text,
  };

  let offline = false;
  const server = http.createServer((req, res) => {
    if (offline) {
      res.writeHead(503);
      res.end('Offline');
      return;
    }
    const rel = (req.url || '').replace(/^\/+/, '');
    if (Object.prototype.hasOwnProperty.call(files, rel)) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(files[rel]);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const loaderCode = CLOUD_LOADER_TEMPLATE
    .replaceAll('__KS_SCRIPT_KEY__', 'opening')
    .replaceAll('__KS_DISPLAY_NAME__', '开局引擎')
    .replaceAll('__KS_CARD_VERSION__', '0.4.1')
    .replaceAll('__KS_VERIFY_TOKEN__', 'KS_OPEN_041');

  const createLoaderVmHost = (idb) => {
    const lsMap = new Map();
    const h = {
      location: { hostname: '127.0.0.1' },
      localStorage: { getItem: k => lsMap.get(k) ?? null, setItem: (k, v) => lsMap.set(k, String(v)) },
      indexedDB: idb,
      toastr: { info: () => {}, warning: () => {}, error: () => {}, success: () => {} },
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
    h.window = h;
    h.parent = h;
    h.globalThis = h;
    return h;
  };

  try {
    // 1. Seed a v1 IDB database and boot Loader -> upgrades v1 -> v2 preserving legacy key + persists meta/manifestFull + caches silver-palace shard!
    const sharedIdb = createVersionedInMemoryIndexedDb({ seedV1: true });
    let ranOnline = false;
    const h1 = createLoaderVmHost(sharedIdb);
    h1.__KS_CLOUD_TEST_EXECUTOR__ = () => { ranOnline = true; };
    new vm.Script(loaderCode, { filename: 'wb-loader-online.js' }).runInContext(vm.createContext(h1));
    assert.equal(await waitForCondition(() => ranOnline, 4000), true, '在线首次启动 Loader 必须成功');

    // Verify v1 -> v2 upgrade preserved legacy bundle key & added 'worldbooks' store + persisted meta/manifestFull!
    const idbRec = sharedIdb._databases.get('ksCloudCacheV1');
    assert.equal(idbRec.version, 2, '断言⑥: IndexedDB ksCloudCacheV1 必须升级至版本 2');
    assert.equal(idbRec.stores.has('worldbooks'), true, '断言⑥: IDB v2 必须创建 worldbooks 对象库');
    assert.ok(idbRec.stores.get('bundles').has('__legacy_v1_marker__'), '断言⑥: IDB v1->v2 升级严禁丢失旧版 bundles 键');
    const cachedManifestOnline = await h1.__KS_CLOUD_SYNC__.readCachedManifest();
    assert.equal(cachedManifestOnline?.version, '0.4.1', '断言⑥: pullM 必须将完整清单持久化至 meta/manifestFull');

    // Prefetch ONLY silver-palace while online (leave eminence-in-shadow uncached!)
    const preEnv = createMockHost({ worldbookEntries: [...shardPack.coreShard.data.entries] });
    preEnv.HOST.__KS_CLOUD_SYNC__ = h1.__KS_CLOUD_SYNC__;
    preEnv.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();
    const preMounter = initCloudWorldbookMounter({ host: preEnv.HOST, getActiveWorldId: () => 'silver-palace' });
    await preMounter.prefetchWorldShards(['silver-palace']);
    preMounter.destroy();
    preEnv.cleanupAllTimers();
    assert.ok(idbRec.stores.get('worldbooks').has('world:silver-palace'), '预热后 worldbooks 仓库应缓存 world:silver-palace');

    // 2. Cut ALL network (HTTP 503) -> fresh Loader + fresh Mounter MUST mount cached silver-palace offline & reject uncached EIS!
    offline = true;
    let ranOffline = false;
    const h2 = createLoaderVmHost(sharedIdb);
    h2.__KS_CLOUD_TEST_EXECUTOR__ = () => { ranOffline = true; };
    new vm.Script(loaderCode, { filename: 'wb-loader-offline.js' }).runInContext(vm.createContext(h2));
    assert.equal(await waitForCondition(() => ranOffline, 4000), true, '全断网时 Loader 应从 IDB 缓存热启');
    await h2.__KS_CLOUD_SYNC__.whenIdle();

    const offEnv = createMockHost({
      worldbookEntries: [
        ...shardPack.coreShard.data.entries,
        createTavernHelperCloudStampEntry({ cardVersion: '0.4.1', coreSha256: shardPack.coreShard.meta.sha256, mountedWorlds: {} }),
      ],
    });
    offEnv.stContext.characterId = 0;
    offEnv.stContext.characters = [{
      name: 'KinderSurprise',
      avatar: 'KinderSurprise.png',
      data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
    }];
    offEnv.HOST.__KS_CLOUD_SYNC__ = h2.__KS_CLOUD_SYNC__;
    offEnv.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();

    const offMounter = initCloudWorldbookMounter({ host: offEnv.HOST, getActiveWorldId: () => 'silver-palace' });
    try {
      const spOffline = await offMounter.mountWorld('silver-palace');
      assert.equal(spOffline.ok, true, '断言⑥: 全断网下已缓存的 silver-palace 分片必须经 IDB manifestFull + worldbooks 仓库挂载成功');
      assert.equal((await offEnv.HOST.getWorldbook('KinderSurprise')).length, 16 + 1 + 65);

      const eisOffline = await offMounter.mountWorld('eminence-in-shadow');
      assert.equal(eisOffline.ok, false, '断言⑥: 全断网下未缓存的 eminence-in-shadow 必须安全返回 ok:false 阻断屏障');
    } finally {
      offMounter.destroy();
      offEnv.cleanupAllTimers();
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

// ============================================================================
// Test 7: Mobile 390px Lightbox paired .ks-lightbox-nav-pair + .ks-cloud-sync-result highlight
// ============================================================================
test('v0.4.1 断言⑦: 移动端 390px 灯箱 [‹ 上一张]/[下一张 ›] 成对 .ks-lightbox-nav-pair 布局与 .ks-cloud-sync-result 弹窗高亮反馈', async () => {
  // 1. Static dual-source CSS contract in status-bar-shell.html & 02_ks_console.js
  const consoleSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '02_ks_console.js'), 'utf8');
  for (const [name, src] of [['status-bar-shell.html', STATUS_SHELL_HTML], ['02_ks_console.js', consoleSrc]]) {
    assert.ok(
      /\.ks-lightbox-nav-pair,\.custom-ks-lightbox-nav-pair\{[^}]*display:inline-flex[^}]*white-space:nowrap[^}]*flex:0 0 auto/.test(src),
      `断言⑦(${name}): 必须声明 .ks-lightbox-nav-pair/.custom-ks-lightbox-nav-pair (inline-flex + white-space:nowrap + flex:0 0 auto)`,
    );
    assert.ok(
      src.includes('.ks-lightbox-nav-pair[hidden],.custom-ks-lightbox-nav-pair[hidden]{display:none!important}'),
      `断言⑦(${name}): 必须声明 .ks-lightbox-nav-pair[hidden] 硬隐藏规则`,
    );
    assert.ok(
      src.includes('.ks-cloud-sync-result,.custom-ks-cloud-sync-result')
      && src.includes('.ks-cloud-sync-result.is-warn,.custom-ks-cloud-sync-result.is-warn'),
      `断言⑦(${name}): 必须双写 .ks-cloud-sync-result 与 .is-warn 高亮反馈样式`,
    );
  }

  // 2. Runtime DOM verification on 390x844 mobile viewport
  const baseStat = {
    元数据: { schema版本: 1, 卡版本: '0.4.3', 身份锁定: true, 当前世界ID: 'arknights-endfield', 跨界嘉宾配置: { 启用: false, 嘉宾名单: [] } },
    世界: { 作品ID: 'arknights-endfield', 大版本: '明日方舟：终末地', 小版本: '明日方舟：终末地', 章节号: 1, 章节名: '第一章 · 谷地唤醒', 地点: { id: 'EF-LOC-001', 显示名: '帝江号' }, 时间点: '10:00', 模式: '自由' },
    主角: { 身份模式: '自建', 姓名: '终端旅人', 性别: '男', 外貌简述: '旅人', 持有: { 金钱: 1500, 装备: {}, 背包: {}, 资产: {} } },
    持有: { 金钱: 1500, 装备: {}, 背包: {}, 素材: {}, 资产: {}, 特殊货币: { cross_beacon: 10 }, _收支账本: [] },
    剧情状态: { 当前节点: '舰桥巡检', 关键事件: [], 待处理事件: {}, 线索列表: [], 章节推进历史: [] },
    角色状态: {
      'EF-CHAR-ENDMIN-F-001': { 显示名: '女管理员', 当前形态: '常态', 当前在场: true, 初始装备已载入: true, 好感度: 50, 信任度: 55, 情欲度: 10, 心里话: '准备就绪。', 已知信息: {}, 即时状态: {} },
    },
    关系网: {},
    控制: { 原著主角处理模式: '存在且不顶替', 排除角色ID列表: [], 排除后主线交接策略: '主角顺位接管' },
    通讯: { 联系人: {}, 消息记录: {}, 论坛帖子: [], 赏金任务: [] },
  };

  const env = createMockHost({
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-mobile-lightbox-navpair' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) }];
  env.HOST.innerWidth = 390;
  env.HOST.innerHeight = 844;

  try {
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;

    // Multi-item lightbox -> .ks-lightbox-nav-pair visible & pairs BOTH prev + next buttons!
    const cat = api.getCharacterVariantCatalog('EF-CHAR-ENDMIN-F-001', '', { safeMode: false });
    api.openImageLightbox({ title: '女管理员', charId: 'EF-CHAR-ENDMIN-F-001', catalog: cat, activeVariantId: 'default' });
    const lbMulti = env.document.getElementById('ks-lightbox-overlay');
    const navPair = lbMulti?.querySelector('.ks-lightbox-nav-pair');
    assert.ok(navPair, '断言⑦: 灯箱工具栏必须渲染成对容器 .ks-lightbox-nav-pair');
    assert.equal(navPair.hidden, false, '多图灯箱 .ks-lightbox-nav-pair 必须可见');
    const prevBtn = navPair.querySelector('[data-ks-lightbox-action="prev"]');
    const nextBtn = navPair.querySelector('[data-ks-lightbox-action="next"]');
    assert.ok(prevBtn && nextBtn, '断言⑦: .ks-lightbox-nav-pair 内部必须成对包裹 [‹ 上一张] 与 [下一张 ›]');
    api.closeLightbox();

    // Single-image lightbox -> .ks-lightbox-nav-pair hidden!
    api.openImageLightbox({ title: '单图测试', url: 'https://pic.91qubaobao.com/i/0119069a-d48e-4e92-a26d-02956422284e.webp' });
    const lbSingle = env.document.getElementById('ks-lightbox-overlay');
    const singleNavPair = lbSingle?.querySelector('.ks-lightbox-nav-pair');
    assert.ok(singleNavPair && singleNavPair.hidden === true, '断言⑦: 单图灯箱 .ks-lightbox-nav-pair 必须 hidden === true');
    api.closeLightbox();

    // Plot Console .ks-cloud-sync-result highlight (success vs warning)
    let nextReply = { ok: true, updated: false, version: '0.4.3', shortHash: '1234abcd', source: 'ks.ghuaoi.cc.cd', updatedModules: [], reloaded: [] };
    env.HOST.__KS_CLOUD_SYNC__ = {
      getStatus: () => ({ mode: 'cache', version: '0.4.3', shortHash: '1234abcd', source: 'ks.ghuaoi.cc.cd' }),
      checkNow: async () => nextReply,
    };
    api.openPlotConsole();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-plot-action="check-cloud-update"]').click();
    await flushMicrotasks(4);
    const okResultEl = env.document.querySelector('.ks-cloud-sync-result');
    assert.ok(okResultEl && (okResultEl.textContent || '').includes('0.4.3'), `断言⑦: 点击检查云端更新后 .ks-cloud-sync-result 必须高亮显示版本反馈，实际：${okResultEl?.textContent}`);
    assert.equal(okResultEl.classList.contains('is-warn'), false, '成功反馈不应添加 is-warn');

    nextReply = { ok: false, error: 'manifest.json失败(ks.ghuaoi.cc.cd:Failed to fetch|fastly.jsdelivr.net:Failed to fetch)' };
    env.document.querySelector('[data-ks-plot-action="check-cloud-update"]').click();
    await flushMicrotasks(4);
    const warnResultEl = env.document.querySelector('.ks-cloud-sync-result');
    const warnText = warnResultEl?.textContent || '';
    assert.ok(
      warnResultEl && warnText.includes('离线') && !warnText.includes('Failed to fetch|'),
      `断言⑦: 离线网络异常必须展示大白话提示且不直接吐出英文管道串，实际：${warnText}`,
    );
    const rawDetailTitle = warnResultEl.title || warnResultEl.getAttribute('title') || '';
    assert.ok(
      rawDetailTitle.includes('Failed to fetch'),
      `断言⑦: 原始多源报错明细应折叠保留在 title 提示中，实际：${rawDetailTitle}`,
    );
    assert.equal(warnResultEl.classList.contains('is-warn'), true, '断言⑦: 失败/异常反馈必须挂载 is-warn 警示高亮类');
    api.closeOverlay();
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    delete env.HOST.__KS_CLOUD_SYNC__;
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 8: [A-P1-1 Shift-Left] Stale v0.4.0 IDB cache bypassed by v0.4.1 Loader (+ offline fallback + 0.4.2 0ms cache)
// ============================================================================
test('v0.4.1 断言⑧: [A-P1-1 回归] 存量 v0.4.0 IDB 缓存升级 v0.4.1 必须绕过旧缓存直拉新版（全断网降级兜底弹警告），0.4.2>=0.4.1 仍 0ms 秒开', async () => {
  const shardPack = buildRealWorldbookShardMap('0.4.1');
  const mkAsset = (file, txt, verifyToken) => {
    const sha = sha256Hex(txt);
    return {
      file,
      sha256: sha,
      shortHash: sha.slice(0, 8),
      bytes: Buffer.byteLength(txt, 'utf8'),
      verifyToken,
    };
  };

  const makeRelease = ver => {
    const tag = `KS_VER_${ver.replace(/\./g, '_')}`;
    const openCode = `/* KS_OPEN_MARKER ${tag} */ globalThis.__KS_RAN_VER__ = '${ver}';`;
    const coreRegObj = {
      schemaVersion: 1,
      meta: { version: ver, defaultWorldId: 'silver-palace' },
      worldOrder: ['silver-palace'],
    };
    const spRegObj = { id: 'silver-palace', name: '白银之城', version: ver };
    const coreRegTxt = JSON.stringify(coreRegObj);
    const spRegTxt = JSON.stringify(spRegObj);
    const openFile = `scripts/ks-opening.${sha256Hex(openCode).slice(0, 8)}.js`;
    const coreFile = `registry/core.${sha256Hex(coreRegTxt).slice(0, 8)}.json`;
    const spFile = `registry/worlds/silver-palace.${sha256Hex(spRegTxt).slice(0, 8)}.json`;
    const openMeta = mkAsset(openFile, openCode, 'KS_OPEN_MARKER');
    const coreMeta = mkAsset(coreFile, coreRegTxt, 'schemaVersion');
    const spMeta = mkAsset(spFile, spRegTxt, 'silver-palace');
    const manifestObj = {
      schemaVersion: 1,
      version: ver,
      generatedAt: `det-${ver}`,
      scripts: { opening: openMeta },
      registry: { core: coreMeta, worlds: { 'silver-palace': spMeta } },
      worldbooks: shardPack.wbManifestSection,
    };
    return {
      ver,
      tag,
      openCode,
      coreRegObj,
      spRegObj,
      openMeta,
      coreMeta,
      spMeta,
      manifestObj,
      files: {
        'manifest.json': JSON.stringify(manifestObj),
        [openFile]: openCode,
        [coreFile]: coreRegTxt,
        [spFile]: spRegTxt,
      },
    };
  };

  const rel040 = makeRelease('0.4.0');
  const rel041 = makeRelease('0.4.1');
  const rel042 = makeRelease('0.4.2');
  const rel0410 = makeRelease('0.4.10');
  const releaseByVer = {
    '0.4.0': rel040,
    '0.4.1': rel041,
    '0.4.2': rel042,
    '0.4.10': rel0410,
  };

  const seedIdbRelease = (rel, dbVersion) => {
    const idb = createVersionedInMemoryIndexedDb({ seedV1: false });
    const now = Date.now() - 60000;
    const bundlesMap = new Map([[
      'opening',
      { ...rel.openMeta, key: 'opening', version: rel.ver, source: '127.0.0.1', savedAt: now, code: rel.openCode },
    ]]);
    const registryMap = new Map([
      ['core', { ...rel.coreMeta, key: 'core', version: rel.ver, source: '127.0.0.1', savedAt: now, data: structuredClone(rel.coreRegObj) }],
      ['world:silver-palace', { ...rel.spMeta, key: 'world:silver-palace', version: rel.ver, source: '127.0.0.1', savedAt: now, data: structuredClone(rel.spRegObj) }],
    ]);
    const stores = new Map([
      ['bundles', bundlesMap],
      ['registry', registryMap],
      ['meta', new Map()],
    ]);
    if (dbVersion >= 2) stores.set('worldbooks', new Map());
    idb._databases.set('ksCloudCacheV1', { version: dbVersion, stores });
    return idb;
  };

  let activeServerVer = '0.4.1';
  let serverDelayMs = 0;
  let serverRequestCount = 0;
  const server = http.createServer((req, res) => {
    serverRequestCount += 1;
    const respond = () => {
      if (activeServerVer === 'offline') {
        res.writeHead(503);
        res.end('Offline');
        return;
      }
      const rel = releaseByVer[activeServerVer];
      const relPath = (req.url || '').replace(/^\/+/, '');
      if (rel && Object.prototype.hasOwnProperty.call(rel.files, relPath)) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(rel.files[relPath]);
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    };
    if (serverDelayMs > 0) setTimeout(respond, serverDelayMs);
    else respond();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const freshTemplate = fs.readFileSync(path.join(SRC_DIR, 'scripts', 'cloud-loader.template.js'), 'utf8');
  const buildLoader = cardVersion => freshTemplate
    .replaceAll('__KS_SCRIPT_KEY__', 'opening')
    .replaceAll('__KS_DISPLAY_NAME__', '开局引擎')
    .replaceAll('__KS_CARD_VERSION__', cardVersion)
    .replaceAll('__KS_VERIFY_TOKEN__', 'KS_OPEN_MARKER');

  const createVmHost = (idb, warningsArr) => {
    const lsMap = new Map();
    const h = {
      location: { hostname: '127.0.0.1' },
      localStorage: {
        getItem: k => lsMap.get(k) ?? null,
        setItem: (k, v) => lsMap.set(k, String(v)),
        removeItem: k => lsMap.delete(k),
      },
      indexedDB: idb,
      toastr: {
        info: () => {},
        warning: m => warningsArr.push(String(m || '')),
        error: () => {},
        success: () => {},
      },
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
    h.window = h;
    h.parent = h;
    h.globalThis = h;
    return h;
  };

  try {
    // 8A: Online upgrade — IDB v1 seeded with v0.4.0, booted by v0.4.1 Loader -> MUST bypass stale v0.4.0 & run v0.4.1!
    activeServerVer = '0.4.1';
    serverDelayMs = 0;
    const idbA = seedIdbRelease(rel040, 1);
    const warningsA = [];
    const executedA = [];
    const hA = createVmHost(idbA, warningsA);
    hA.__KS_CLOUD_TEST_EXECUTOR__ = src => { executedA.push(src); };
    new vm.Script(buildLoader('0.4.1'), { filename: 'loader-a-p1-1-online.js' }).runInContext(vm.createContext(hA));
    assert.equal(await waitForCondition(() => executedA.length > 0, 4000), true, '断言⑧(8A): 在线升级必须拉取并执行 v0.4.1');
    await hA.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(executedA.length, 1, '断言⑧(8A): 不得先执行旧版 v0.4.0 脚本再切新版');
    assert.ok(executedA[0].includes(rel041.tag), `断言⑧(8A): 首启必须直接运行 v0.4.1 脚本，实际：${executedA[0].slice(0, 80)}`);
    assert.equal(executedA[0].includes(rel040.tag), false, '断言⑧(8A): 严禁执行过期的 v0.4.0 旧脚本');
    assert.equal(hA.__KS_CLOUD_SYNC__.getStatus().version, '0.4.1');
    assert.equal(hA.__KS_CLOUD_SYNC__.getStatus().mode, 'initial');
    assert.equal(hA.__KS_CLOUD_REGISTRY_PARTS__?.core?.meta?.version, '0.4.1');
    assert.equal(idbA._databases.get('ksCloudCacheV1').version, 2, '断言⑧(8A): IDB 必须无损升级至 v2');
    assert.equal(idbA._databases.get('ksCloudCacheV1').stores.has('worldbooks'), true);

    // 8B: Offline fallback — IDB v1 seeded with v0.4.0, booted by v0.4.1 Loader with all origins 503 -> falls back to cached v0.4.0 + warning toast!
    activeServerVer = 'offline';
    serverDelayMs = 0;
    const idbB = seedIdbRelease(rel040, 1);
    const warningsB = [];
    const executedB = [];
    const hB = createVmHost(idbB, warningsB);
    hB.__KS_CLOUD_TEST_EXECUTOR__ = src => { executedB.push(src); };
    new vm.Script(buildLoader('0.4.1'), { filename: 'loader-a-p1-1-offline.js' }).runInContext(vm.createContext(hB));
    assert.equal(await waitForCondition(() => executedB.length > 0, 4000), true, '断言⑧(8B): 全断网时应兜底回退执行本地 v0.4.0 缓存');
    await hB.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(executedB.length, 1);
    assert.ok(executedB[0].includes(rel040.tag), '断言⑧(8B): 离线兜底必须回退执行本地缓存 v0.4.0');
    assert.equal(hB.__KS_CLOUD_SYNC__.getStatus().mode, 'fallback', '断言⑧(8B): 离线兜底模式必须标记为 fallback');
    assert.ok(warningsB.length >= 1, '断言⑧(8B): 离线兜底回退旧缓存时必须弹出 warning 提示');
    assert.equal(hB.__KS_CLOUD_REGISTRY_PARTS__?.core?.meta?.version, '0.4.0');

    // 8C: Newer cloud hotfix preserved — IDB v2 seeded with v0.4.2 (>= CV 0.4.1) -> 0ms cache boot before delayed server replies!
    activeServerVer = '0.4.2';
    serverDelayMs = 200;
    serverRequestCount = 0;
    const idbC = seedIdbRelease(rel042, 2);
    const warningsC = [];
    const executedC = [];
    const hC = createVmHost(idbC, warningsC);
    const startedC = Date.now();
    hC.__KS_CLOUD_TEST_EXECUTOR__ = src => { executedC.push({ src, elapsedMs: Date.now() - startedC }); };
    new vm.Script(buildLoader('0.4.1'), { filename: 'loader-a-p1-1-newer-cache.js' }).runInContext(vm.createContext(hC));
    assert.equal(await waitForCondition(() => executedC.length > 0, 4000), true, '断言⑧(8C): 0.4.2 >= 0.4.1 必须命中 0ms 缓存秒开');
    assert.ok(executedC[0].src.includes(rel042.tag), '断言⑧(8C): 缓存秒开必须执行已缓存的 0.4.2 新版');
    assert.equal(hC.__KS_CLOUD_SYNC__.getStatus().mode, 'cache', '断言⑧(8C): 0.4.2 >= 0.4.1 必须走 cache 分支');
    assert.equal(hC.__KS_CLOUD_SYNC__.getStatus().version, '0.4.2');
    assert.ok(executedC[0].elapsedMs < 180, `断言⑧(8C): 0ms 缓存秒开不得阻塞等待 200ms 服务端响应，实际 ${executedC[0].elapsedMs}ms`);
    assert.equal(hC.__KS_CLOUD_REGISTRY_PARTS__?.core?.meta?.version, '0.4.2');
    await hC.__KS_CLOUD_SYNC__.whenIdle();

    // 8D: Multi-digit semver numeric compare — IDB v2 seeded with v0.4.2, booted by CV='0.4.10' -> numeric 2 < 10 MUST bypass stale cache!
    activeServerVer = '0.4.10';
    serverDelayMs = 0;
    const idbD = seedIdbRelease(rel042, 2);
    const warningsD = [];
    const executedD = [];
    const hD = createVmHost(idbD, warningsD);
    hD.__KS_CLOUD_TEST_EXECUTOR__ = src => { executedD.push(src); };
    new vm.Script(buildLoader('0.4.10'), { filename: 'loader-a-p1-1-semver-numeric.js' }).runInContext(vm.createContext(hD));
    assert.equal(await waitForCondition(() => executedD.length > 0, 4000), true, '断言⑧(8D): 多位版本号 0.4.10 > 0.4.2 必须按数值段比对并拉取 0.4.10');
    await hD.__KS_CLOUD_SYNC__.whenIdle();
    assert.equal(executedD.length, 1);
    assert.ok(executedD[0].includes(rel0410.tag), '断言⑧(8D): cmpV 必须按数值比较（10 > 2）绕过旧版 0.4.2');
    assert.equal(hD.__KS_CLOUD_SYNC__.getStatus().version, '0.4.10');
    assert.equal(hD.__KS_CLOUD_SYNC__.getStatus().mode, 'initial');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

// ============================================================================
// Test 9: [A-P1-2 Shift-Left] Dirty uid:200 -> manual check defer -> auto stays deferred -> 2nd manual check re-opens modal & updates
// ============================================================================
test('v0.4.1 断言⑨: [A-P1-2 回归] 手改官方词条 uid:200 -> 首次手动检查选暂不更新 -> 自动同步仍静默 -> 二次手动检查重弹确认窗并完成更新且 100% 保留自建 uid:999001', async () => {
  const shardPackV1 = buildRealWorldbookShardMap('0.4.1');
  const shardPackV2 = buildRealWorldbookShardMap('0.4.2');

  // Mutate remote v0.4.2 silver-palace uid:200 to simulate an official cloud update
  const remoteSp200 = shardPackV2.worldShards['silver-palace'].data.entries.find(e => Number(e.uid ?? e.id) === 200);
  assert.ok(remoteSp200, '断言⑨前置: 白银分片必须包含 uid=200 官方词条');
  remoteSp200.content += '\n<!-- official-v042-sp-c01-update -->';
  const v2Text = JSON.stringify(shardPackV2.worldShards['silver-palace'].data);
  const v2Sha = sha256Hex(v2Text);
  shardPackV2.worldShards['silver-palace'].text = v2Text;
  shardPackV2.worldShards['silver-palace'].meta.sha256 = v2Sha;
  shardPackV2.worldShards['silver-palace'].meta.shortHash = v2Sha.slice(0, 8);
  shardPackV2.worldShards['silver-palace'].meta.bytes = Buffer.byteLength(v2Text, 'utf8');
  shardPackV2.wbManifestSection.worlds['silver-palace'] = shardPackV2.worldShards['silver-palace'].meta;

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

  // Start live worldbook at v0.4.1 with player manual edit on official uid:200 + custom uid:999001
  const liveSpEntries = structuredClone(shardPackV1.worldShards['silver-palace'].data.entries);
  const liveSp200 = liveSpEntries.find(e => Number(e.uid ?? e.id) === 200);
  liveSp200.content += '\n【玩家手工魔改注释：需先导出备份】';
  liveSp200.enabled = true;

  const v1SpMeta = shardPackV1.worldShards['silver-palace'].meta;
  const startEntries = [
    ...shardPackV1.coreShard.data.entries,
    createTavernHelperCloudStampEntry({
      cardVersion: '0.4.1',
      coreSha256: shardPackV1.coreShard.meta.sha256,
      mountedWorlds: {
        'silver-palace': {
          sha256: v1SpMeta.sha256,
          shortHash: v1SpMeta.shortHash,
          entryCount: v1SpMeta.entryCount,
          version: '0.4.1',
        },
      },
    }),
    ...liveSpEntries,
    structuredClone(customEntry),
  ];

  const env = createMockHost({
    worldbookEntries: startEntries,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v041-defer-recheck-regression' },
  });
  env.stContext.characterId = 0;
  env.stContext.characters = [{
    name: 'KinderSurprise',
    avatar: 'KinderSurprise.png',
    data: { name: 'KinderSurprise', extensions: { world: 'KinderSurprise' } },
  }];
  env.HOST.__KS_REGISTRY__ = getCompiledRegistrySnapshot();

  // Shared IDB-like shard cache seeded with the v0.4.1 baseline so detectDirtyEntries catches uid:200
  const sharedShardCache = new Map([[
    'world:silver-palace',
    {
      ...v1SpMeta,
      key: 'world:silver-palace',
      version: '0.4.1',
      source: '127.0.0.1',
      data: structuredClone(shardPackV1.worldShards['silver-palace'].data),
    },
  ]]);

  const v2Manifest = {
    schemaVersion: 1,
    version: '0.4.2',
    worldbooks: shardPackV2.wbManifestSection,
  };

  const resolveV2Shard = key => (
    key === 'core'
      ? shardPackV2.coreShard
      : (key.startsWith('world:') ? shardPackV2.worldShards[key.slice('world:'.length)] : shardPackV2.worldShards[key])
  );

  env.HOST.__KS_CLOUD_SYNC__ = {
    getManifest: async () => ({ manifest: v2Manifest, source: '127.0.0.1', version: '0.4.2' }),
    readCachedManifest: async () => v2Manifest,
    readCachedWorldbookShard: async key => (sharedShardCache.has(key) ? structuredClone(sharedShardCache.get(key)) : null),
    fetchWorldbookShard: async key => {
      const shard = resolveV2Shard(key);
      assert.ok(shard, `未找到 v0.4.2 模拟世界书分片：${key}`);
      const rec = {
        ...shard.meta,
        key,
        version: '0.4.2',
        source: '127.0.0.1',
        data: structuredClone(shard.data),
      };
      sharedShardCache.set(key, rec);
      return { rec, upd: true };
    },
    getStatus: () => ({ mode: 'cloud', version: '0.4.2', source: '127.0.0.1', shortHash: v2Sha.slice(0, 8) }),
    checkNow: async (o = {}) => env.HOST.__KS_CLOUD_WB__.checkAndSyncMountedWorldbooks({
      manifest: v2Manifest,
      source: '127.0.0.1',
      version: '0.4.2',
      interactive: o?.interactive !== false,
    }),
  };

  const storage = env.HOST.localStorage;
  const findDeferKey = () => {
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && k.startsWith('ks_cloud_wb_defer::KinderSurprise::')) return k;
    }
    return null;
  };

  const mounter = initCloudWorldbookMounter({
    host: env.HOST,
    getActiveWorldId: () => 'silver-palace',
  });

  try {
    // 1. First manual checkNow (interactive: true) -> modal MUST appear -> user clicks 「暂不更新」 (defer)
    const check1Promise = env.HOST.__KS_CLOUD_SYNC__.checkNow({ interactive: true });
    assert.equal(
      await waitForCondition(() => Boolean(env.document.getElementById('ks-cloud-wb-upgrade-modal')), 3000),
      true,
      '断言⑨(Step 1): 检测到手改官方词条 uid:200 时首次手动检查必须弹出 DOM 确认窗',
    );
    const modal1 = env.document.getElementById('ks-cloud-wb-upgrade-modal');
    assert.ok((modal1.textContent || '').includes('UID 200'), `确认窗必须列出被手工修改的 UID 200，实际：${modal1.textContent}`);
    const deferBtn = modal1.querySelector('[data-ks-cloud-wb-action="defer"]');
    assert.ok(deferBtn, '确认窗必须包含「暂不更新」按钮');
    deferBtn.click();

    const res1 = await check1Promise;
    assert.equal(res1.ok, true);
    assert.equal(res1.updated, false);
    assert.equal(res1.deferred, true, '断言⑨(Step 1): 点击暂不更新后应返回 deferred: true');
    assert.ok(res1.dirtyEntries?.some(d => d.uid === 200), 'dirtyEntries 必须包含 uid=200');
    assert.equal(Boolean(env.document.getElementById('ks-cloud-wb-upgrade-modal')), false, '点击后确认窗应立即销毁');

    const deferKey = findDeferKey();
    assert.ok(deferKey, '断言⑨(Step 1): 选择暂不更新后必须写入 deferKey');
    assert.equal(storage.getItem(deferKey), '1');

    // Verify uid:200 & custom uid:999001 untouched after defer
    const wbAfterDefer = await env.HOST.getWorldbook('KinderSurprise');
    assert.ok(wbAfterDefer.find(e => Number(e.uid ?? e.id) === 200)?.content.includes('玩家手工魔改注释'));
    assert.equal(wbAfterDefer.find(e => Number(e.uid ?? e.id) === 999001)?.content, customEntry.content);

    // 2. Non-interactive auto check MUST still respect deferKey (no nagging!)
    const resAuto = await mounter.checkAndSyncMountedWorldbooks({
      manifest: v2Manifest,
      source: '127.0.0.1',
      version: '0.4.2',
      interactive: false,
    });
    assert.equal(resAuto.ok, true);
    assert.equal(resAuto.updated, false);
    assert.equal(resAuto.deferred, true, '断言⑨(Step 2): 非交互自动检查仍须尊重 deferKey 避免打扰');
    assert.equal(Boolean(env.document.getElementById('ks-cloud-wb-upgrade-modal')), false);

    // 3. Second manual checkNow (interactive: true) MUST ignore deferKey & re-open modal -> click 「立即更新」!
    const check2Promise = env.HOST.__KS_CLOUD_SYNC__.checkNow({ interactive: true });
    assert.equal(
      await waitForCondition(() => Boolean(env.document.getElementById('ks-cloud-wb-upgrade-modal')), 3000),
      true,
      '断言⑨(Step 3): 用户手动二次点击「检查云端更新」(interactive:true) 必须忽略 deferKey 重弹 DOM 确认窗',
    );
    const modal2 = env.document.getElementById('ks-cloud-wb-upgrade-modal');
    assert.ok((modal2.textContent || '').includes('UID 200'), '二次弹出的确认窗必须继续列出 UID 200');
    const updateBtn = modal2.querySelector('[data-ks-cloud-wb-action="update"]');
    assert.ok(updateBtn, '二次确认窗必须包含「立即更新」按钮');
    updateBtn.click();

    const res2 = await check2Promise;
    assert.equal(res2.ok, true, `断言⑨(Step 3): 点击立即更新后同步必须成功，实际：${JSON.stringify(res2)}`);
    assert.equal(res2.updated, true, '断言⑨(Step 3): 二次手动确认后 updated 必须为 true');
    assert.ok(res2.updatedModules.includes('worldbook:silver-palace'), 'updatedModules 必须包含 worldbook:silver-palace');
    assert.equal(Boolean(env.document.getElementById('ks-cloud-wb-upgrade-modal')), false, '更新后确认窗必须移除');
    assert.equal(storage.getItem(deferKey), null, '断言⑨(Step 3): 完成更新后必须清除 deferKey');

    // Verify uid:200 updated (preserving enabled:true), stamp updated, and custom uid:999001 100% preserved!
    const wbFinal = await env.HOST.getWorldbook('KinderSurprise');
    const final200 = wbFinal.find(e => Number(e.uid ?? e.id) === 200);
    assert.ok(final200 && final200.content.includes('official-v042-sp-c01-update'), '断言⑨(Step 3): uid=200 必须已同步为 v0.4.2 新正文');
    assert.equal(final200.content.includes('玩家手工魔改注释'), false, '断言⑨(Step 3): 确认覆写后旧手工注释应已被新版替换');
    assert.equal(final200.enabled, true, '断言⑨(Step 3): 同步官方词条时必须完整保留玩家当前 enabled 状态');

    const finalCustom = wbFinal.find(e => Number(e.uid ?? e.id) === 999001);
    assert.ok(finalCustom, '断言⑨(Step 3): 玩家自建词条 uid=999001 严禁丢失');
    assert.equal(finalCustom.content, customEntry.content, '断言⑨(Step 3): 玩家自建词条正文必须 100% 逐字保留');
    assert.equal(finalCustom.enabled, true);

    const finalStamp = parseCloudStampEntry(wbFinal);
    assert.equal(finalStamp?.mountedWorlds?.['silver-palace']?.sha256, v2Sha, '印章必须更新至 v0.4.2 分片哈希');
  } finally {
    mounter.destroy();
    env.cleanupAllTimers();
  }
});
