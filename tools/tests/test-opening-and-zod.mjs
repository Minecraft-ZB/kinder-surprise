import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROJECT_ROOT,
  createMockHost,
  mountHtml,
  applyStCustomClassPrefix,
  loadZodSchemaInMock,
  runScriptInMockHost,
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  KS_MVU_BRIDGE_VERSION,
  installKsMvuHostBridge,
  uninstallKsMvuHostBridge,
  releaseKsMvuHostBridge,
  enqueueKsMvuMutation,
} from '../../src/scripts/shared/mvu-bridge.js';
import {
  KS_MEDIA_PRIMARY_ORIGIN,
  KS_MEDIA_FALLBACK_ORIGIN,
  toFallbackMediaUrl,
  resolveImageCandidates,
  attachDualDomainImage,
  getCharacterPortraitUrl,
  getCharacterWidePortraitUrl,
  getCharacterAvatarCrop,
  getCharacterVariantCatalog,
  resolveAutoVariantId,
  resolveMaskToggledVariant,
} from '../../src/scripts/shared/media-helper.js';
import { KS_MEDIA_URLS } from '../../src/registry/media-urls.mjs';
import {
  KS_REGISTRY,
  KS_MAPS,
  getCompiledRegistrySnapshot,
  resolveWorldDefaultChapter,
} from '../../src/registry/index.mjs';
import { computeDueAssetIncome } from '../../src/scripts/shared/economy-helper.js';
import { validateWorldMaps, validateEconomySchema, validateDefaultChapterParity } from '../validate.mjs';

const ATTITUDE_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

// ============================================================================
// Part 1: 03_zod_schema.js — 9 Domains & D-02/D-05/D-06/D-08/D-09/D-10 Contracts
// ============================================================================
test('03_zod_schema.js: 9 大顶层域完整初始化、单源注册、默认白银之城与资金 1500（D-09）', async () => {
  const { Schema, registeredSchema, rawSource } = await loadZodSchemaInMock();
  assert.ok(Schema && typeof Schema.parse === 'function', 'Schema 必须可解析');
  assert.equal(registeredSchema, Schema, 'registerMvuSchema 必须注册同一个 Schema');
  assert.ok(rawSource.includes('registerMvuSchema'), '源码必须保留多镜像 registerMvuSchema 导入');
  assert.equal(/诺彭金币|以太结晶|起源碎片|御刃者契合度|核心水晶|已装配晶片/.test(rawSource), false, 'Zod Schema 不应残留蓝本专有名词');

  const state = Schema.parse({});
  const expectedDomains = ['元数据', '身份', '世界', '剧情状态', '角色状态', '持有', '能力', '世界线', '控制'];
  for (const domain of expectedDomains) {
    assert.ok(domain in state && typeof state[domain] === 'object', `缺少顶层域「${domain}」`);
  }

  // D-09: default money & Stage 3 4-world currencies
  assert.equal(state.持有.金钱, 1500, '默认持有.金钱必须为 1500 (D-09)');
  assert.equal(state.持有.多币种.cross_beacon, 10, '默认多币种必须包含 10 枚跨界信标 cross_beacon');
  assert.deepEqual(
    state.持有.多币种,
    KS_REGISTRY.currencies.defaultSpecialBalances,
    '挂载权威 KS_REGISTRY 时默认多币种必须包含全部 4 世界 12 种特殊币种默认余额',
  );
  assert.ok(Object.keys(state.持有.多币种).length >= 12, 'Stage 3 应至少注册 12 种特殊币种');
  assert.equal(state.元数据.框架, 'kinder-surprise');
  assert.equal(state.元数据.schema版本, 1);
  assert.equal(state.元数据.卡版本, '0.4.5');
  assert.equal(state.持有.标准信用点, 0, 'Stage 3.1: 默认持有.标准信用点必须为 0');

  // Verify fallback mode (without authoritative KS_REGISTRY) degrades gracefully to { cross_beacon: 10 }
  const { Schema: FallbackSchema } = await loadZodSchemaInMock({ mountRegistry: false });
  const fallbackState = FallbackSchema.parse({});
  assert.deepEqual(fallbackState.持有.多币种, { cross_beacon: 10 }, '无权威注册表回退模式下默认多币种应为 { cross_beacon: 10 }');
  assert.equal(fallbackState.元数据.卡版本, '0.4.5');
  assert.deepEqual(state.元数据.跨界嘉宾配置, {}, 'D-05: 跨界嘉宾配置默认对象');
  assert.deepEqual([...state.世界线.排除角色ID列表], [], 'Stage 2.8: 默认排除角色ID列表必须为空数组');
  assert.equal(state.世界线.排除后主线交接策略, '平滑交棒', 'Stage 2.8: 默认排除后主线交接策略必须为「平滑交棒」');
  assert.equal(state.控制.特殊角色情欲保护, undefined, 'v0.3.5 方案 2: 控制域不再包含已废除的 特殊角色情欲保护');
  assert.equal(state.控制.跨作品启用, true);
  assert.equal(state.世界.作品ID, 'silver-palace');
  assert.equal(state.世界.大版本, '白银之城');
});

test('03_zod_schema.js: D-02/D-05/D-06/D-08/非枚举作品ID/泛型托管与账本截断', async () => {
  const { Schema } = await loadZodSchemaInMock();

  const input = {
    元数据: {
      身份锁定: true,
      跨界嘉宾配置: {
        'ARK-CHAR-TEST-001': { enabled: true, sourceWorld: 'arknights-endfield' },
      },
    },
    世界: {
      作品ID: 'arknights-endfield',
      大版本: '明日方舟：终末地',
      模式: '主线',
    },
    持有: {
      金钱: 3200,
      标准信用点: 12.75,
      多币种: { lmd: 500, cross_beacon: 8 },
      资产: {
        四号谷地采矿站: {
          显示名: '四号谷地采矿站',
          资产分类: '自动化产线与协议配额',
          估值: 18000,
          状态: '正常营业',
          收益币种: 'primary',
          周期收益: 1200,
          收益周期天数: 7,
          上次结算时间: '星历152年4月1日',
          累计收益: 2400,
        },
      },
      _终端托管: {
        tx1: {
          chatKey: 'chat-1',
          messageId: 'msg-1',
          toId: 'SP-CHAR-CINDERELLA-001',
          toName: '灰姑娘',
          currencyId: 'primary',
          amount: 200,
          note: '事务所预付款',
          createdAt: '0001-01-01 09:00',
        },
      },
      _收支账本: Array.from({ length: 70 }, (_, i) => `账单-${i + 1}`),
    },
    角色状态: {
      'EIS-CHAR-CID-001': {
        显示名: '希德·卡盖诺',
        代号: '暗影',
        当前形态: '希德·卡盖诺',
        可用形态: ['希德·卡盖诺', '暗影', '吉米纳·塞涅', '约翰·史密斯'],
        多形态支持: '是',
        突破阶: '15',
        战力基准: 'T1 文明覆灭级·巅峰',
        羁绊契合度: 'A级（80）',
        专属装配: '99%导魔史莱姆武装',
        扩展特征: { 表里马甲: 'same_body', 测试数值: 99 },
        好感度: 42,
        信任度: 65,
        当前态度: '格式不合法的模糊态度',
        当前在场: true,
        已知信息: {
          wbProId: 330,
          wbLiteId: 331,
          isGuest: true,
          emptyVal: null,
          接触进展: '旅途伏笔',
        },
      },
    },
  };

  const parsed = Schema.parse(input);

  // Non-enum 作品ID
  assert.equal(parsed.世界.作品ID, 'arknights-endfield', '作品ID 不应被固定枚举限制');
  // D-05: 跨界嘉宾配置 preserved
  assert.equal(parsed.元数据.跨界嘉宾配置['ARK-CHAR-TEST-001']?.enabled, true, 'D-05: 跨界嘉宾配置应被保留');
  // D-06: 多形态支持 & 突破阶 clamped 0..10
  const cid = parsed.角色状态['EIS-CHAR-CID-001'];
  assert.equal(cid.多形态支持, true, 'D-06: 多形态支持应解析为布尔值');
  assert.equal(cid.突破阶, 10, 'D-06: 突破阶应被钳制到 0..10');
  // D-02: 已知信息 string coercion
  assert.equal(cid.已知信息.wbProId, '330', 'D-02: 已知信息数值应自动强转为字符串');
  assert.equal(cid.已知信息.isGuest, 'true', 'D-02: 已知信息布尔值应自动强转为字符串');
  assert.equal(cid.已知信息.emptyVal, '', 'D-02: 已知信息 null 应强转为空字符串');
  assert.equal(cid.已知信息.接触进展, '已会合', '在场角色接触进展应自动升级为已会合');
  assert.equal(cid.扩展特征.测试数值, '99', '扩展特征非字符串值应自动强转为字符串');
  // D-08: 5-segment attitude fallback
  assert.equal(ATTITUDE_RE.test(cid.当前态度), true, 'D-08: 非法态度应回退为标准 5 段式态度');
  assert.equal(cid._关系阶段, '熟知');
  assert.equal(cid._信任阶段, '深度信赖');
  assert.equal(cid.羁绊契合度, 'A 级（80）');
  // Generic escrow, decimal standard credit, periodic asset fields & Stage 3.1 ledger cap-60
  assert.equal(parsed.持有.标准信用点, 12.75, 'Stage 3.1: 持有.标准信用点必须保留精确小数 12.75');
  assert.equal(parsed.持有.资产['四号谷地采矿站']?.周期收益, 1200);
  assert.equal(parsed.持有.资产['四号谷地采矿站']?.收益周期天数, 7);
  assert.equal(parsed.持有.资产['四号谷地采矿站']?.资产分类, '自动化产线与协议配额');
  assert.equal(parsed.持有._终端托管.tx1.currencyId, 'primary');
  assert.equal(parsed.持有._收支账本.length, 60, 'Stage 3.1: _收支账本应保留最近 60 条');
  assert.equal(parsed.持有._收支账本[0], '账单-11');
});

test('03_zod_schema.js: D-10 自由模式保留性爱场景 & v0.3.5 方案 2 历史情欲保护锁旧存档静默兼容不锁死', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // D-10: Free mode preserves 性爱场景
  const freeIntimate = Schema.parse({
    控制: { 自由模式: true },
    世界: { 模式: '性爱场景' },
    剧情状态: { 章节可推进: true, 终止条件: '旧条件' },
  });
  assert.equal(freeIntimate.控制.自由模式, true);
  assert.equal(freeIntimate.世界.模式, '性爱场景', 'D-10: 自由模式下不得覆盖世界.模式 === 性爱场景');
  assert.equal(freeIntimate.剧情状态.章节可推进, false, '自由模式下应清空章节可推进');

  // Free mode with mainline normalizes to 自由模式
  const freeNormal = Schema.parse({
    控制: { 自由模式: true },
    世界: { 模式: '主线' },
  });
  assert.equal(freeNormal.世界.模式, '自由模式');

  // v0.3.5 Plan 2: Legacy saves carrying obsolete 特殊角色情欲保护 / 保护锁 parse with 0 ZodError, strip obsolete keys, and NEVER lock desire!
  const legacySave = Schema.parse({
    控制: { 特殊角色情欲保护: true },
    剧情状态: {
      待处理事件: {
        '高潮事件::SP-CHAR-KABOOM-001': true,
        '角色事件::SP-CHAR-KABOOM-001::des_first': true,
        '角色事件::SP-CHAR-KABOOM-001::aff_talk': true,
      },
    },
    角色状态: {
      'SP-CHAR-KABOOM-001': {
        显示名: '咯噔队长',
        当前在场: true,
        保护锁: true,
        情欲度: 85,
        即时状态: { 性爱进行中: true },
      },
    },
  });
  assert.equal(legacySave.控制.特殊角色情欲保护, undefined, '方案 2: 旧存档 控制.特殊角色情欲保护 应静默剥离');
  assert.equal(legacySave.角色状态['SP-CHAR-KABOOM-001'].保护锁, undefined, '方案 2: 旧存档 角色状态.*.保护锁 应静默剥离');
  assert.equal(legacySave.角色状态['SP-CHAR-KABOOM-001'].情欲度, 85, '方案 2: 旧存档角色情欲度不再被锁死');
  assert.equal(legacySave.角色状态['SP-CHAR-KABOOM-001']._情欲阶段, '炽烈沉溺');
  assert.equal(legacySave.角色状态['SP-CHAR-KABOOM-001'].即时状态.性爱进行中, true);
  assert.equal(legacySave.剧情状态.待处理事件['高潮事件::SP-CHAR-KABOOM-001'], true);
  assert.equal(legacySave.剧情状态.待处理事件['角色事件::SP-CHAR-KABOOM-001::des_first'], true);
  assert.equal(legacySave.剧情状态.待处理事件['角色事件::SP-CHAR-KABOOM-001::aff_talk'], true);
});

// ============================================================================
// Part 2: mvu-bridge.js — D-04 Idempotent Singleton & Non-Blocking Save
// ============================================================================
test('mvu-bridge.js (D-04): 单例幂等安装、默认非阻塞保存、显式 flushChatSave 与 __ksFallback 标记', async () => {
  const env = createMockHost({
    initialMvuData: { stat_data: { 元数据: { schema版本: 1 } } },
  });
  try {
    const b1 = installKsMvuHostBridge(env.HOST);
    const b2 = installKsMvuHostBridge(env.HOST);

    assert.equal(b1, b2, '重复调用 installKsMvuHostBridge 必须返回同一单例');
    assert.equal(b1.version, KS_MVU_BRIDGE_VERSION);
    assert.equal(env.HOST.Mvu.__ksHostBridgeInstalled, true, '必须标记 __ksHostBridgeInstalled');
    assert.equal(env.HOST.__KS_MVU_BRIDGE__, b1);

    // Default write is non-blocking (uses saveChatDebounced, does NOT invoke blocking saveChat)
    await b1.replaceMvuDataSafe({ stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 1800 } } }, { type: 'message', message_id: 0 });
    assert.equal(env.spies.saveChatCalls, 0, 'D-04: 默认写入不得同步阻塞调用全量 saveChat()');
    assert.ok(env.spies.saveChatDebouncedCalls >= 1, 'D-04: 默认写入应使用非阻塞防抖保存');

    // Explicit flushChatSave triggers saveChat()
    const flushed = await b1.flushChatSave();
    assert.equal(flushed, true);
    assert.equal(env.spies.saveChatCalls, 1, '显式 flushChatSave() 应触发 saveChat()');

    // { flush: true } option also triggers saveChat()
    await b1.replaceMvuDataSafe({ stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 2000 } } }, { type: 'message', message_id: 0, flush: true });
    assert.equal(env.spies.saveChatCalls, 2, 'flush: true 选项应触发即时 saveChat()');

    // Fallback marker when chat/Mvu has no stat_data
    const emptyEnv = createMockHost({ chat: [] });
    emptyEnv.HOST.Mvu = { getMvuData: () => null, replaceMvuData: async () => true };
    const bEmpty = installKsMvuHostBridge(emptyEnv.HOST);
    const fb = bEmpty.getMvuDataSafe({ type: 'message', message_id: 0 });
    assert.equal(fb.__ksFallback, true, '无数据时回退对象必须带有 __ksFallback: true 标记');
    assert.ok(fb.stat_data && typeof fb.stat_data === 'object');

    // Uninstall cleans up cleanly
    assert.equal(uninstallKsMvuHostBridge(env.HOST), true);
    assert.equal(env.HOST.__KS_MVU_BRIDGE__, undefined);
    assert.equal(env.HOST.Mvu.__ksHostBridgeInstalled, undefined);
    uninstallKsMvuHostBridge(emptyEnv.HOST);
    emptyEnv.cleanupAllTimers();
  } finally {
    env.cleanupAllTimers();
  }
});

test('mvu-bridge.js (Shift-Left 回归 #170 P0 #1): 调用方省略 envelope 字段时强制保留 initialized_lorebooks（数组/对象）与 schema', async () => {
  // Case A: Array initialized_lorebooks + schema preserved even when caller passes bare { stat_data }
  const envArr = createMockHost({
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      schema: { type: 'object', marker: 'arr-schema-v1' },
      stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 1500 } },
    },
  });
  // Case B: Object-map initialized_lorebooks preserved too
  const envObj = createMockHost({
    initialMvuData: {
      initialized_lorebooks: { KinderSurprise: [] },
      schema: { type: 'object', marker: 'obj-schema-v1' },
      stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 1500 } },
    },
  });

  try {
    const bArr = installKsMvuHostBridge(envArr.HOST);
    await bArr.replaceMvuDataSafe(
      { stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 2100 } } },
      { type: 'message', message_id: 0 },
    );
    const savedArr = envArr.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 });
    assert.ok(Array.isArray(savedArr.initialized_lorebooks) && savedArr.initialized_lorebooks.includes('KinderSurprise'), '数组形态 initialized_lorebooks 必须保留 KinderSurprise');
    assert.equal(savedArr.schema?.marker, 'arr-schema-v1', '调用方省略 schema 时必须保留原 schema');
    assert.equal(savedArr.stat_data.持有.金钱, 2100);
    assert.ok(envArr.chat[0].variables[0].initialized_lorebooks.includes('KinderSurprise'), 'chat[0].variables[0] 宿主持久槽必须保留 initialized_lorebooks');

    const bObj = installKsMvuHostBridge(envObj.HOST);
    await bObj.replaceMvuDataSafe(
      { stat_data: { 元数据: { schema版本: 1 }, 持有: { 金钱: 2200 } } },
      { type: 'message', message_id: 0 },
    );
    const savedObj = envObj.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 });
    assert.ok(savedObj.initialized_lorebooks && typeof savedObj.initialized_lorebooks === 'object' && 'KinderSurprise' in savedObj.initialized_lorebooks, '对象形态 initialized_lorebooks 必须保留 KinderSurprise');
    assert.equal(savedObj.schema?.marker, 'obj-schema-v1', '对象形态写入时必须保留原 schema');
    assert.equal(savedObj.stat_data.持有.金钱, 2200);

    uninstallKsMvuHostBridge(envArr.HOST);
    uninstallKsMvuHostBridge(envObj.HOST);
  } finally {
    envArr.cleanupAllTimers();
    envObj.cleanupAllTimers();
  }
});

// ============================================================================
// Part 3: media-helper.js — Stage 2 Dual-Domain Fallback & Multi-Form Portraits
// ============================================================================
test('media-helper.js (Stage 2): 主/备双域名回退、2 次失败熔断切源、全失败单字回退与多马甲立绘解析', () => {
  const env = createMockHost();
  try {
    const primaryUrl = 'https://pic.91qubaobao.com/i/qxyLibmTCT0y.png';
    const expectedFallback = 'https://img.ghuaoi.cc.cd/i/qxyLibmTCT0y.png';

    assert.equal(KS_MEDIA_PRIMARY_ORIGIN, 'https://pic.91qubaobao.com');
    assert.equal(KS_MEDIA_FALLBACK_ORIGIN, 'https://img.ghuaoi.cc.cd');
    assert.equal(toFallbackMediaUrl(primaryUrl), expectedFallback, 'toFallbackMediaUrl 必须替换为备用域名');
    assert.equal(toFallbackMediaUrl('https://other.example.com/a.png'), '', '非主域名链接应返回空串');
    assert.deepEqual(resolveImageCandidates(primaryUrl, env.HOST), [primaryUrl, expectedFallback]);

    // Case A: Primary succeeds -> dataset.ksMediaState === 'loaded'
    const imgOk = env.document.createElement('img');
    const hOk = attachDualDomainImage(imgOk, primaryUrl, { hostRef: env.HOST });
    assert.equal(imgOk.src, primaryUrl);
    imgOk.dispatchEvent(new env.HOST.Event('load'));
    assert.equal(imgOk.dataset.ksMediaState, 'loaded', '主域名加载成功应标记 loaded');
    assert.equal(imgOk.hidden, false);
    hOk.cleanup();

    // Case B: Primary fails -> switches to img.ghuaoi.cc.cd and marks 'fallback' on load
    const urlB = 'https://pic.91qubaobao.com/i/SyHB1ho6x5wA.png';
    const imgFb = env.document.createElement('img');
    let fallbackEvents = 0;
    const hFb = attachDualDomainImage(imgFb, urlB, {
      hostRef: env.HOST,
      onFallback: () => { fallbackEvents++; },
    });
    assert.equal(imgFb.src, urlB);
    imgFb.dispatchEvent(new env.HOST.Event('error'));
    assert.equal(fallbackEvents, 1, '主链失败应触发 onFallback 回调');
    assert.equal(imgFb.src, 'https://img.ghuaoi.cc.cd/i/SyHB1ho6x5wA.png', '主链失败后必须自动切至备用域名');
    imgFb.dispatchEvent(new env.HOST.Event('load'));
    assert.equal(imgFb.dataset.ksMediaState, 'fallback', '备用域名加载成功应标记 fallback');
    hFb.cleanup();

    // Case C: 2nd primary failure trips circuit breaker -> preferFallbackOrigin === true
    const urlC = 'https://pic.91qubaobao.com/i/mY1BFCyv5XqG.png';
    const imgAllFail = env.document.createElement('img');
    let allFailedCalls = 0;
    const hFail = attachDualDomainImage(imgAllFail, urlC, {
      hostRef: env.HOST,
      onAllFailed: () => { allFailedCalls++; },
    });
    imgAllFail.dispatchEvent(new env.HOST.Event('error'));
    assert.equal(env.HOST.__KS_MEDIA_CACHE__?.preferFallbackOrigin, true, '连续 2 次主链失败后必须翻转 preferFallbackOrigin 熔断标记');
    assert.equal(imgAllFail.src, 'https://img.ghuaoi.cc.cd/i/mY1BFCyv5XqG.png');

    // Case D: Fallback also fails -> 'monogram' + hidden + display:none + src removed
    imgAllFail.dispatchEvent(new env.HOST.Event('error'));
    assert.equal(allFailedCalls, 1, '主备均失败必须触发 onAllFailed 回调');
    assert.equal(imgAllFail.dataset.ksMediaState, 'monogram', '全失败必须降级为 monogram 状态');
    assert.equal(imgAllFail.hidden, true, '全失败必须隐藏 <img> 防止破图图标');
    assert.equal(imgAllFail.style.display, 'none');
    assert.equal(imgAllFail.getAttribute('src'), null, '全失败必须移除 src 属性');
    hFail.cleanup();

    // After circuit breaker flips, new URLs try fallback origin FIRST!
    const urlD = 'https://pic.91qubaobao.com/i/46oJM91lEN7c.png';
    assert.deepEqual(
      resolveImageCandidates(urlD, env.HOST),
      ['https://img.ghuaoi.cc.cd/i/46oJM91lEN7c.png', urlD],
      'preferFallbackOrigin 开启后后续候选列表必须备链优先',
    );

    // Multi-form portrait resolution for Cid (4), Rose (2), Akane (2)
    const cidPortraits = ['希德·卡盖诺', '暗影', '吉米纳·塞涅', '约翰·史密斯'].map(
      f => getCharacterPortraitUrl('EIS-CHAR-CID-001', f, KS_REGISTRY),
    );
    assert.equal(new Set(cidPortraits).size, 4, '希德 4 个核心马甲必须映射 4 张独立立绘');
    for (const u of cidPortraits) {
      assert.ok(u.startsWith('https://pic.91qubaobao.com/i/'), `立绘地址应有效：${u}`);
    }

    const rosePortraits = ['萝丝·奥里亚纳', '编号666'].map(
      f => getCharacterPortraitUrl('EIS-CHAR-ROSE-001', f, KS_REGISTRY),
    );
    assert.equal(new Set(rosePortraits).size, 2, '萝丝双形态必须映射 2 张独立立绘');

    const akanePortraits = ['西野茜', '编号712'].map(
      f => getCharacterPortraitUrl('EIS-CHAR-AKANE-001', f, KS_REGISTRY),
    );
    assert.equal(new Set(akanePortraits).size, 2, '西野茜双形态必须映射 2 张独立立绘');

    // Shift-Left #219 UI-06: getCharacterAvatarCrop SSOT ('fullbody' for Eminence cutouts, 'headshot' for Silver Palace)
    assert.equal(getCharacterAvatarCrop('EIS-CHAR-CID-001', KS_REGISTRY), 'fullbody', 'UI-06: 影实全身立绘角色应返回 fullbody 裁剪');
    assert.equal(getCharacterAvatarCrop('EIS-CHAR-ALPHA-001', KS_REGISTRY), 'fullbody');
    assert.equal(getCharacterAvatarCrop('EIS-CHAR-ROSE-001', KS_REGISTRY), 'fullbody');
    assert.equal(getCharacterAvatarCrop('SP-CHAR-MUNIN-001', KS_REGISTRY), 'headshot', 'UI-06: 白银胸像立绘角色应返回 headshot');
    assert.equal(getCharacterAvatarCrop('SP-CHAR-CINDERELLA-001', KS_REGISTRY), 'headshot');
    // Stage 3.1 V030-UI-02: Endfield wide-splash 2048x2048 operators return 'splash'
    assert.equal(getCharacterAvatarCrop('EF-CHAR-YVONNE-001', KS_REGISTRY), 'splash', 'V030-UI-02: 终末地 2048x2048 干员立绘必须返回 splash 焦距裁剪');
    assert.equal(getCharacterAvatarCrop('EF-CHAR-ENDMIN-F-001', KS_REGISTRY), 'splash', 'V030-UI-02: 终末地女管理员必须返回 splash 焦距裁剪');
  } finally {
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Part 4: 01_ks_opening.js — Stage 2 Dual-World Lobby, Twin Exclusion, POV & Sleep
// ============================================================================
test('01_ks_opening.js (Stage 2): 双世界卡带、白银双子互斥、影实 4 视角预设、跨界休眠开关、0 楼锁定与 destroy 清理', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '白银访客',
  });
  let consoleSyncCalls = 0;
  let stateUpdatedEvents = 0;
  env.HOST.__KS_CONSOLE__ = {
    syncWorldbook: async () => { consoleSyncCalls++; },
  };
  env.HOST.addEventListener('ks:state-updated', () => { stateUpdatedEvents++; });

  const { Schema } = await loadZodSchemaInMock();

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks();

    // 1. Verify mounted API, style, zero innerHTML, and BOTH Stage 2 worlds
    assert.ok(env.HOST.__KS_OPENING__, 'HOST.__KS_OPENING__ 必须暴露');
    assert.ok(env.document.getElementById('ks-opening-style'), '应注入 #ks-opening-style');
    assert.equal(env.document._innerHtmlWriteCount, 0, '01_ks_opening.js 严禁写入 innerHTML');

    const root = env.document.getElementById('ks-opening-root');
    assert.ok(root, '应挂载到 #ks-opening-mount 并生成 #ks-opening-root');
    assert.equal(root.getAttribute('data-ks-world'), 'silver-palace', '默认首选世界必须为 silver-palace');
    assert.ok(env.document.querySelector('[data-ks-world-card="silver-palace"]'), '应渲染《白银之城》世界卡带');
    assert.ok(env.document.querySelector('[data-ks-world-card="eminence-in-shadow"]'), '应渲染《想要成为影之实力者！》世界卡带');

    // 2. Toggle play mode: mainline -> free -> mainline
    env.document.querySelector('[data-ks-play-mode="free"]').click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playMode, 'free');
    assert.equal(env.document.getElementById('ks-opening-root').getAttribute('data-ks-mode'), 'free');
    env.document.querySelector('[data-ks-play-mode="mainline"]').click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playMode, 'mainline');

    // 3. Silver Palace defaults to Ch2 (SP-C02); switch to Ch1 Prologue (SP-C01) to verify Twin Mutual Exclusion under 扮演原著主角
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.chapterNum, 2, 'v0.3.8: 白银之城默认入口章节应为第 2 章（第一章 · 焚尽灰姑娘）');
    const spChSelPrologue = env.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSelPrologue.value = '1';
    spChSelPrologue.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-identity-mode="canon"]').click();
    const muninPresetBtn = env.document.querySelector('[data-ks-protag-preset="SP-CHAR-MUNIN-001"]');
    const huginPresetBtn = env.document.querySelector('[data-ks-protag-preset="SP-CHAR-HUGIN-001"]');
    assert.ok(muninPresetBtn && huginPresetBtn, '白银之城扮演原著主角模式必须提供雾宁与海基双子预设');

    muninPresetBtn.click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playedProtagonistId, 'SP-CHAR-MUNIN-001');
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(env.document.querySelector('[data-ks-companion-card="SP-CHAR-MUNIN-001"]'), null, '扮演雾宁时绝不能在同行伙伴中重复渲染雾宁 NPC');
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.companions['SP-CHAR-HUGIN-001']?.present, true, '扮演雾宁时海基应自动作为双子搭档同行');

    // Re-query after re-render
    env.document.querySelector('[data-ks-protag-preset="SP-CHAR-HUGIN-001"]').click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playedProtagonistId, 'SP-CHAR-HUGIN-001');
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(env.document.querySelector('[data-ks-companion-card="SP-CHAR-HUGIN-001"]'), null, '扮演海基时绝不能在同行伙伴中重复渲染海基 NPC');
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.companions['SP-CHAR-MUNIN-001']?.present, true, '扮演海基时雾宁应自动作为双子搭档同行');

    // 4. Switch to Eminence in Shadow & verify all 4 canon/POV presets + Two-Step dispositions
    env.document.querySelector('[data-ks-world-card="eminence-in-shadow"]').click();
    assert.equal(env.document.getElementById('ks-opening-root').getAttribute('data-ks-world'), 'eminence-in-shadow');
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.chapterNum, 2, '影之实力者默认入口章节应为第 2 章（第1卷学园篇）');

    env.document.querySelector('[data-ks-identity-mode="canon"]').click();
    for (const povId of ['EIS-CHAR-CID-001', 'EIS-CHAR-ALPHA-001', 'EIS-CHAR-CLAIRE-001', 'EIS-CHAR-ALEXIA-001']) {
      assert.ok(
        env.document.querySelector(`[data-ks-protag-preset="${povId}"]`),
        `影之实力者必须渲染原著/视角预设：${povId}`,
      );
    }

    // Switch to Self mode & verify per-protagonist disposition pills (keep / replace / exclude)
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    for (const [disp, expectedLegacy] of [['replace', '存在且顶替'], ['keep', '存在且不顶替'], ['exclude', '不存在']]) {
      const dispBtn = env.document.querySelector(`[data-ks-protag-char="EIS-CHAR-CID-001"][data-ks-protag-disposition="${disp}"]`);
      assert.ok(dispBtn, `应渲染希德去留按钮：${disp}`);
      dispBtn.click();
      assert.equal(env.HOST.__KS_OPENING__.getState().draft.protagonistMode, expectedLegacy);
    }

    // Verify non-masked multi-form character (Cid) DOES expose form selector in Eminence Mainline
    env.document.querySelector('[data-ks-protag-char="EIS-CHAR-CID-001"][data-ks-protag-disposition="keep"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cidToggle = env.document.querySelector('[data-ks-companion-toggle="EIS-CHAR-CID-001"]');
    if (cidToggle && !cidToggle.checked) cidToggle.click();
    const cidFormSelect = env.document.querySelector('[data-ks-companion-form="EIS-CHAR-CID-001"]');
    assert.ok(cidFormSelect, '非防剧透遮罩的多形态角色希德在主线大厅应渲染形态选择器');
    cidFormSelect.value = '暗影';
    cidFormSelect.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.companions['EIS-CHAR-CID-001'].form, '暗影');

    // 5. Switch back to Silver Palace (Self mode), verify Cinderella is spoiler-masked in Mainline (selector hidden)
    //    and form selector IS exposed in Free Mode, then test Cross-World Pool sleep switch!
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    const cindToggle = env.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindToggle, '应渲染厄什栗同行者勾选框');
    if (!cindToggle.checked) cindToggle.click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.companions['SP-CHAR-CINDERELLA-001'].present, true);
    assert.equal(
      env.document.querySelector('[data-ks-companion-form="SP-CHAR-CINDERELLA-001"]'),
      null,
      'Shift-Left #170 P1 #3: 主线开局大厅必须隐藏防剧透遮罩角色（厄什栗）的形态下拉框，防止泄露「灰姑娘」',
    );

    // Free Mode exposes full form selector; switch back to Mainline afterwards
    env.document.querySelector('[data-ks-play-mode="free"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const freeCindForm = env.document.querySelector('[data-ks-companion-form="SP-CHAR-CINDERELLA-001"]');
    assert.ok(freeCindForm, '自由模式下应开放双形态角色完整形态选择器');
    freeCindForm.value = '厄什栗';
    freeCindForm.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-play-mode="mainline"]').click();

    // Uncheck Cross-World Pool sleep switch (纯原著模式 -> 控制.跨作品启用 = false)
    const cwSwitch = env.document.getElementById('ks-crossworld-switch');
    assert.ok(cwSwitch, '主线模式必须渲染跨界结缘池休眠开关 #ks-crossworld-switch');
    cwSwitch.checked = false;
    cwSwitch.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.crossWorldEnabled, false, '取消勾选后草稿 crossWorldEnabled 应为 false');

    // Fill player name & Lock Floor 0
    const nameInput = env.document.getElementById('ks-char-name');
    assert.ok(nameInput);
    nameInput.value = '艾琳';
    nameInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));

    const lockBtn = env.document.getElementById('ks-opening-lock');
    assert.ok(lockBtn, '应渲染锁定开局按钮');
    lockBtn.click();
    await flushMicrotasks(8);

    // Verify Zod compliance of written stat_data
    const mvuWritten = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 });
    assert.ok(mvuWritten?.stat_data, '锁定后必须写入 0 楼 MVU stat_data');
    const validated = Schema.parse(mvuWritten.stat_data);

    assert.equal(validated.元数据.身份锁定, true, '元数据.身份锁定 必须为 true');
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.ok(validated.元数据.跨界嘉宾配置 && typeof validated.元数据.跨界嘉宾配置 === 'object', 'D-05: 跨界嘉宾配置存在');
    assert.equal(validated.身份.姓名, '艾琳');
    assert.equal(validated.世界.作品ID, 'silver-palace');
    assert.equal(validated.持有.金钱, 1500, 'D-09: 初始资金必须为 1500');
    assert.equal(validated.持有.多币种.cross_beacon, 10, '应初始发放 10 枚跨界信标');
    assert.equal(validated.控制.跨作品启用, false, '关闭跨界开关锁定后 控制.跨作品启用 必须写入 false');
    assert.equal(validated.控制.特殊角色情欲保护, undefined, 'v0.3.5 方案 2: 不再写入已废除的 控制.特殊角色情欲保护');

    const cindStat = validated.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(cindStat, '灰姑娘应写入角色状态');
    assert.equal(cindStat.当前在场, true);
    assert.equal(cindStat.多形态支持, true, 'D-06: 多形态支持应为 true');
    assert.equal(typeof cindStat.突破阶, 'number', 'D-06: 突破阶应为数字');
    assert.equal(cindStat.当前形态, '厄什栗', 'D-07: 当前形态应使用规范显示名「厄什栗」');
    assert.equal(ATTITUDE_RE.test(cindStat.当前态度), true, 'D-08: 当前态度必须符合 5 段式');
    for (const [k, v] of Object.entries(cindStat.已知信息)) {
      assert.equal(typeof v, 'string', `D-02: 已知信息.${k} 必须为字符串`);
    }

    assert.ok(env.chatMetadata.ks_opening_config_v1?.locked === true, 'chatMetadata.ks_opening_config_v1 必须记录锁定状态');
    assert.ok(env.spies.saveChatCalls >= 1, '锁定 0 楼必须调用 flushChatSave 持久化');
    assert.ok(consoleSyncCalls >= 1, '锁定后应触发 HOST.__KS_CONSOLE__.syncWorldbook');
    assert.ok(stateUpdatedEvents >= 1, '锁定后应派发 ks:state-updated 事件');
    if (env.spies.setChatMessageCalls.length > 0) {
      const updatedMes = env.spies.setChatMessageCalls[0].message;
      assert.ok(updatedMes.includes('<!-- /ks-opening-shell -->'), '更新 0 楼消息时必须保留 <!-- /ks-opening-shell --> 闭合标记');
    }

    // 6. Verify destroy() cleans up listeners, style, DOM, and global reference
    env.HOST.__KS_OPENING__.destroy();
    assert.equal(env.HOST.__KS_OPENING__, undefined, 'destroy() 应清除 HOST.__KS_OPENING__');
    assert.equal(env.document.getElementById('ks-opening-style'), null, 'destroy() 应移除 #ks-opening-style');
    assert.equal(env.document.getElementById('ks-opening-root'), null, 'destroy() 应移除 #ks-opening-root');
    assert.equal(env.getActiveEventListenerCount(), 0, 'destroy() 应注销所有 eventOn 监听器');
    assert.equal(env.HOST.getListenerCount('pagehide'), 0, 'destroy() 应移除 pagehide 监听');
    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Shift-Left 回归 #170 P0 #1 + P1 #3): lockOpening 保留 initialized_lorebooks/schema、按章更新起始时间与开局选人防剧透', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '侦探测试员',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      schema: { type: 'object', marker: 'keep-mvu-schema' },
      stat_data: { 元数据: { schema版本: 1, 身份锁定: false } },
    },
  });
  const { Schema } = await loadZodSchemaInMock();

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);

    // 1. Verify Silver Palace Mainline Opening Lobby masks SP-CHAR-CINDERELLA-001 (厄什栗 / 莫格街数探事务所助手, ZERO 灰姑娘/蝼蚁的复仇!)
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindCard = env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindCard, '白银之城开局同伴列表应包含 SP-CHAR-CINDERELLA-001 卡片');
    const cindCardText = cindCard.textContent;
    assert.ok(cindCardText.includes('厄什栗'), 'P1 #3: 开局同伴卡片必须显示防剧透名称「厄什栗」');
    assert.ok(cindCardText.includes('莫格街数探事务所助手'), 'P1 #3: 开局同伴卡片应显示防剧透副标「莫格街数探事务所助手」');
    assert.equal(cindCardText.includes('灰姑娘'), false, 'P1 #3: 主线开局同伴卡片严禁泄露「灰姑娘」');
    assert.equal(cindCardText.includes('蝼蚁的复仇'), false, 'P1 #3: 主线开局同伴卡片严禁泄露「蝼蚁的复仇」');
    assert.equal(env.document.querySelector('[data-ks-companion-form="SP-CHAR-CINDERELLA-001"]'), null, 'P1 #3: 主线开局严禁渲染含「灰姑娘」选项的下拉框');

    // 2. Also verify Eminence in Shadow Ch4 defaultTime & anti-spoiler on Rose (no 编号666 leak)
    env.document.querySelector('[data-ks-world-card="eminence-in-shadow"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const roseCard = env.document.querySelector('[data-ks-companion-card="EIS-CHAR-ROSE-001"]');
    assert.ok(roseCard, '影之实力者开局同伴列表应包含萝丝卡片');
    assert.equal(roseCard.textContent.includes('编号666'), false, 'P1 #3: 影实主线开局萝丝卡片严禁泄露「编号666」');
    const eisChSelect = env.document.querySelector('select[data-ks-field="chapterNum"]');
    assert.ok(eisChSelect);
    eisChSelect.value = '4';
    eisChSelect.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.chapterNum, 4);

    // 3. Switch back to Silver Palace, select Ch2 (第一章 焚尽灰姑娘), enable 厄什栗 & Lock Floor 0
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();

    const spChSelect = env.document.querySelector('select[data-ks-field="chapterNum"]');
    assert.ok(spChSelect, '应渲染章节下拉框');
    spChSelect.value = '2';
    spChSelect.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.chapterNum, 2);

    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindToggle = env.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindToggle);
    if (!cindToggle.checked) cindToggle.click();

    const lockBtn = env.document.getElementById('ks-opening-lock');
    assert.ok(lockBtn);
    lockBtn.click();
    await flushMicrotasks(10);

    // 4. Assert P0 #1: Floor-0 MVU envelope preserves initialized_lorebooks (['KinderSurprise']) & schema!
    const mvuWritten = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 });
    assert.ok(mvuWritten?.stat_data, '锁定后必须写入 stat_data');
    assert.ok(
      Array.isArray(mvuWritten.initialized_lorebooks) && mvuWritten.initialized_lorebooks.includes('KinderSurprise'),
      'Shift-Left #170 P0 #1: lockOpening() 写入 0 楼 MVU 后必须保留 initialized_lorebooks: ["KinderSurprise"]，严禁触发 [InitVar] 清空覆写！',
    );
    assert.equal(mvuWritten.schema?.marker, 'keep-mvu-schema', 'Shift-Left #170 P0 #1: lockOpening() 必须保留原 MVU schema 对象');
    assert.equal(mvuWritten.__ksFallback, undefined, '持久化载荷严禁残留 __ksFallback 标记');
    assert.ok(
      Array.isArray(env.chat[0].variables[0].initialized_lorebooks)
        && env.chat[0].variables[0].initialized_lorebooks.includes('KinderSurprise'),
      'chat[0].variables[0] 必须同步保留 initialized_lorebooks',
    );

    // 5. Assert P1 #3: Ch2 defaultTime ('菲莉亚娜3年 · 秋 09:00') & location ('SP-LOC-002') + anti-spoiler locked summary
    const validated = Schema.parse(mvuWritten.stat_data);
    assert.equal(validated.世界.作品ID, 'silver-palace');
    assert.equal(validated.世界.章节号, 2);
    assert.equal(validated.世界.地点.id, 'SP-LOC-002');
    assert.ok(validated.世界.时间点.includes('菲莉亚娜3年'), `Shift-Left #170 P1 #3: 白银之城第 2 章起始时间应为菲莉亚娜3年，实际：${validated.世界.时间点}`);
    assert.equal(validated.世界.时间点.includes('三年前'), false, '第 2 章严禁错误沿用序章「三年前」时间点');
    assert.equal(validated.角色状态['SP-CHAR-CINDERELLA-001']?.当前形态, '厄什栗');
    assert.equal(validated.角色状态['SP-CHAR-CINDERELLA-001']?.多形态支持, true);

    const lockedRoot = env.document.getElementById('ks-opening-root');
    const lockedRootText = lockedRoot?.textContent || '';
    assert.ok(lockedRootText.includes('菲莉亚娜3年'), '锁定态摘要卡应展示第 2 章起始时间');
    assert.ok(lockedRootText.includes('厄什栗'), '锁定态摘要卡应展示防剧透名「厄什栗」');
    const lockedItems = lockedRoot?.querySelectorAll('.ks-opening-locked-item') || [];
    const companionCell = lockedItems.find(it => /同行|同伴/.test(it.textContent));
    assert.ok(companionCell, '锁定态摘要卡应包含同行角色摘要格');
    assert.ok(companionCell.textContent.includes('厄什栗'), '同行角色摘要格必须显示「厄什栗」');
    assert.equal(companionCell.textContent.includes('灰姑娘'), false, '同行角色摘要格严禁泄露「灰姑娘」');
    assert.equal(companionCell.textContent.includes('蝼蚁的复仇'), false, '同行角色摘要格严禁泄露「蝼蚁的复仇」');
    if (env.spies.setChatMessageCalls.length > 0) {
      // Strip official chapter title 「焚尽灰姑娘」 before asserting zero character spoiler leak
      const lockedMesWithoutChTitle = env.spies.setChatMessageCalls[0].message.replaceAll('焚尽灰姑娘', '');
      assert.equal(lockedMesWithoutChTitle.includes('灰姑娘'), false, '0 楼锁定消息除章节名外严禁泄露「灰姑娘」');
      assert.equal(lockedMesWithoutChTitle.includes('蝼蚁的复仇'), false, '0 楼锁定消息严禁泄露「蝼蚁的复仇」');
    }

    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Shift-Left 回归 #43): ST custom- 类前缀隐藏 .custom-ks-fallback 且锁定触发 Console 双轨自动装备回填', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const stPrefixedFirstMes = applyStCustomClassPrefix(firstMesHtml);
  assert.ok(stPrefixedFirstMes.includes('class="custom-ks-fallback"'), '前置条件：应模拟 ST DOMPurify custom- 类前缀');

  const spWbDir = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'silver-palace');
  const readWb = rel => fs.readFileSync(path.join(spWbDir, rel), 'utf8');
  const spEntries = [
    { uid: 200, id: 200, name: '[silver-palace][章节]SP-C01 序章 浮行之宫授勋遇袭案', comment: '[silver-palace][章节]SP-C01 序章 浮行之宫授勋遇袭案', enabled: true, constant: true, keys: [], content: readWb('chapters/0200_id200_SP-C01_序章_浮行之宫授勋遇袭案.md') },
    { uid: 224, id: 224, name: '[silver-palace][角色-详]SP-CHAR-CINDERELLA-001 灰姑娘', comment: '[silver-palace][角色-详]SP-CHAR-CINDERELLA-001 灰姑娘', enabled: false, constant: false, keys: ['灰姑娘', '厄什栗'], content: readWb('characters/0224_id224_SP-CHAR-CINDERELLA-001_灰姑娘_详.md') },
    { uid: 225, id: 225, name: '[silver-palace][角色-略]SP-CHAR-CINDERELLA-001 灰姑娘', comment: '[silver-palace][角色-略]SP-CHAR-CINDERELLA-001 灰姑娘', enabled: true, constant: false, keys: ['灰姑娘', '厄什栗'], content: readWb('characters/0225_id225_SP-CHAR-CINDERELLA-001_灰姑娘_略.md') },
    { uid: 250, id: 250, name: '[silver-palace][角色-详]SP-CHAR-KABOOM-001 咯噔队长', comment: '[silver-palace][角色-详]SP-CHAR-KABOOM-001 咯噔队长', enabled: true, constant: false, keys: ['咯噔队长', '丽萨'], content: readWb('characters/0250_id250_SP-CHAR-KABOOM-001_咯噔队长_详.md') },
  ];

  const env = createMockHost({
    firstMes: firstMesHtml,
    worldbookEntries: spEntries,
    userName: '联调侦探',
  });
  const { Schema } = await loadZodSchemaInMock();

  try {
    const mesWrap = env.document.createElement('div');
    mesWrap.className = 'mes';
    mesWrap.setAttribute('mesid', '0');
    const mesText = env.document.createElement('div');
    mesText.className = 'mes_text';
    mountHtml(mesText, stPrefixedFirstMes);
    mesWrap.appendChild(mesText);
    env.document.body.appendChild(mesWrap);
    env.document._innerHtmlWriteCount = 0;

    // Boot real Console first, then Opening
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);

    // Verify #43 Bug #4: .custom-ks-fallback MUST be hidden on mount!
    const fallbackNode = env.document.querySelector('.custom-ks-fallback');
    assert.ok(fallbackNode, '楼层 0 应存在模拟 ST 前缀后的 .custom-ks-fallback 节点');
    assert.ok(
      fallbackNode.hidden === true || fallbackNode.style.display === 'none',
      'Shift-Left #43-4: 挂载开局大厅后必须自动隐藏 ST 前缀的 .custom-ks-fallback',
    );

    // Enable BOTH Cinderella (Track 1 YAML, 金钱=420) & Captain Kaboom (Track 2 natural) and click Lock
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    for (const cid of ['SP-CHAR-CINDERELLA-001', 'SP-CHAR-KABOOM-001']) {
      const tgl = env.document.querySelector(`[data-ks-companion-toggle="${cid}"]`);
      assert.ok(tgl, `应渲染同行者勾选框：${cid}`);
      if (!tgl.checked) tgl.click();
    }

    const lockBtn = env.document.getElementById('ks-opening-lock');
    assert.ok(lockBtn);
    lockBtn.click();
    await flushMicrotasks(12);

    const stat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(stat);

    const kaboom = validated.角色状态['SP-CHAR-KABOOM-001'];
    assert.ok(kaboom, '锁定后必须写入咯噔队长');
    assert.equal(kaboom.初始装备已载入, true, 'Shift-Left #43-2: 开局锁定后咯噔队长必须自动完成 Track 2 初始装备回填');
    assert.ok(Object.keys(kaboom.背包.装备).length >= 2, '咯噔队长 Track 2 武器应自动写入 角色状态.背包.装备');
    assert.ok(Object.keys(kaboom.背包.背包).length >= 2, '咯噔队长 Track 2 工具应自动写入 角色状态.背包.背包');
    assert.ok(kaboom.外观与衣着.外貌.length > 10, '咯噔队长多行外貌应自动回填');

    const cind = validated.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(cind, '锁定后必须写入灰姑娘');
    assert.equal(cind.初始装备已载入, true, 'Shift-Left #43-2: 开局锁定后灰姑娘必须自动完成 Track 1 初始装备回填');
    assert.equal(cind.金钱, 420, 'Shift-Left #43-2: 灰姑娘 Track 1 YAML 金钱 === 420 必须自动回填');
    assert.ok(Object.keys(cind.背包.装备).length >= 1, '灰姑娘 Track 1 装备应自动写入');
    assert.equal(cind.外观与衣着.外貌.includes('第五幕'), false, '灰姑娘外观严禁泄露阶段差异剧透');

    assert.equal(env.document._innerHtmlWriteCount, 0, '联调全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage 2.9/3 QA 回归 v0.3.0): 未指定性别填充、死去女王禁现、Ch2 双子失联、Turn-1 初始装备、按章解锁形态与零作者术语', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();
  const JARGON_RE = /详略配对|单详条目|Route\s*A|双子严格互斥|前四幕严禁|后期登基|多马甲|凶手/;

  // Scenario A: Silver Palace Ch1 -> Ch2 (雾宁 gender overwrite from 未指定, Auguria Ch1 present vs Ch2 absent, starter gear, formUnlockChapters)
  const envSp = createMockHost({
    firstMes: firstMesHtml,
    userName: '测试访客',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });
  try {
    mountHtml(envSp.document.body, firstMesHtml);
    envSp.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', envSp);
    await flushMicrotasks(6);

    // Raw world slugs must NOT appear in #ks-world-select option labels (UI-12)
    const worldSelectText = envSp.document.getElementById('ks-world-select')?.textContent || '';
    assert.equal(/\(silver-palace\)|\(eminence-in-shadow\)/.test(worldSelectText), false, 'UI-12: 世界下拉框不得暴露内部 slug');

    // Default Ch2 (SP-C02): SP-CHAR-AUGURIA-001 (deadFromChapter: 2) MUST already be absent!
    envSp.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(
      envSp.document.querySelector('[data-ks-companion-card="SP-CHAR-AUGURIA-001"]'),
      null,
      'v0.3.8 / AI-05: 白银之城默认第 2 章起奥古莉亚三世已故（deadFromChapter: 2），严禁出现在同伴选择区',
    );

    // Switch to Ch1 Prologue (SP-C01) -> SP-CHAR-AUGURIA-001 IS present in Ch1!
    const spChSel1 = envSp.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSel1.value = '1';
    spChSel1.dispatchEvent(new envSp.HOST.Event('change', { bubbles: true }));
    envSp.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.ok(
      envSp.document.querySelector('[data-ks-companion-card="SP-CHAR-AUGURIA-001"]'),
      'AI-05: 白银之城序章（Ch1）中奥古莉亚三世尚在世，应可出现在同伴区',
    );

    // Switch back to Ch2 -> SP-CHAR-AUGURIA-001 MUST disappear again!
    const spChSel = envSp.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSel.value = '2';
    spChSel.dispatchEvent(new envSp.HOST.Event('change', { bubbles: true }));
    envSp.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(
      envSp.document.querySelector('[data-ks-companion-card="SP-CHAR-AUGURIA-001"]'),
      null,
      'AI-05: 切回白银之城第 2 章后奥古莉亚三世必须再次消失',
    );

    // UI-08: Set draft gender explicitly to '未指定', then choose 扮演原著主角 -> 雾宁 -> gender MUST become '女'!
    const genderInput = envSp.document.querySelector('[data-ks-field="gender"]');
    if (genderInput) {
      genderInput.value = '未指定';
      genderInput.dispatchEvent(new envSp.HOST.Event('input', { bubbles: true }));
    }
    envSp.document.querySelector('[data-ks-identity-mode="canon"]').click();
    envSp.document.querySelector('[data-ks-protag-preset="SP-CHAR-MUNIN-001"]').click();
    const afterMuninDraft = envSp.HOST.__KS_OPENING__.getState().draft;
    assert.equal(afterMuninDraft.gender, '女', 'UI-08: 当原性别为「未指定」时选择扮演雾宁必须立即覆盖填充为「女」');
    assert.equal(afterMuninDraft.playerName, '雾宁');

    // Shift-Left #244 R2-AI-03: Zero internal ' · 双子互斥' badge suffix in Opening DOM,
    // AND playing 雾宁 in Ch2 Mainline MUST keep twin 海基 absent (present === false),
    // while Ch1 Prologue auto-pairs 海基 (present === true)!
    assert.equal(
      envSp.document.getElementById('ks-opening-root').textContent.includes('双子互斥'),
      false,
      'R2-AI-03: 开局大厅 DOM 严禁出现内部术语「双子互斥」',
    );
    assert.equal(
      afterMuninDraft.companions['SP-CHAR-HUGIN-001']?.present,
      false,
      'R2-AI-03: 白银之城 Ch2 主线扮演雾宁时，双子弟弟海基处于失联口径，默认不得自动在场！',
    );

    // Briefly switch back to Ch1 Prologue to verify Ch1 auto-pairs twin 海基 -> then return to Ch2 (海基 returns absent!)
    const chSelR2 = envSp.document.querySelector('select[data-ks-field="chapterNum"]');
    chSelR2.value = '1';
    chSelR2.dispatchEvent(new envSp.HOST.Event('change', { bubbles: true }));
    assert.equal(
      envSp.HOST.__KS_OPENING__.getState().draft.companions['SP-CHAR-HUGIN-001']?.present,
      true,
      'R2-AI-03: 白银之城 Ch1 序章扮演雾宁时，海基应自动作为序章搭档同行',
    );
    const chSelBack2 = envSp.document.querySelector('select[data-ks-field="chapterNum"]');
    chSelBack2.value = '2';
    chSelBack2.dispatchEvent(new envSp.HOST.Event('change', { bubbles: true }));
    assert.equal(
      envSp.HOST.__KS_OPENING__.getState().draft.companions['SP-CHAR-HUGIN-001']?.present,
      false,
      'R2-AI-03: 从 Ch1 切回 Ch2 主线后，海基必须自动恢复离场/失联状态',
    );

    // Enable 厄什栗 (Cinderella) in Ch2 Mainline & Lock
    envSp.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindTgl = envSp.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindTgl);
    if (!cindTgl.checked) cindTgl.click();

    envSp.document.getElementById('ks-opening-lock').click();
    await flushMicrotasks(10);

    const spValidated = Schema.parse(envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(spValidated.元数据.卡版本, '0.4.5');
    assert.equal(spValidated.身份.性别与代词, '女', 'UI-08: 锁定后雾宁性别必须为「女」而非「未指定」');
    assert.equal(spValidated.角色状态['SP-CHAR-AUGURIA-001'], undefined, 'AI-05: Ch2 锁定后奥古莉亚三世严禁写入 角色状态');
    assert.equal(
      Boolean(spValidated.角色状态['SP-CHAR-HUGIN-001']?.当前在场),
      false,
      'R2-AI-03: 白银 Ch2 主线扮演雾宁锁定后，海基严禁作为在场同伴出现在 角色状态 中！',
    );
    assert.ok(Object.keys(spValidated.持有.装备).length >= 1, 'UI-08: 雾宁开局 Turn-1 持有.装备 必须非空');
    assert.ok(Object.keys(spValidated.持有.背包).length >= 1, 'UI-08: 雾宁开局 Turn-1 持有.背包 必须非空');

    // UI-02 / AI-03: Ch2 Mainline 可用形态 filtered by formUnlockChapters + zero jargon in 身份标签 / 开局设定摘要
    const cindStat = spValidated.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.deepEqual([...cindStat.可用形态], ['厄什栗'], 'UI-02: 白银 Ch2 主线厄什栗可用形态必须按 formUnlockChapters 过滤，严禁提前解锁「灰姑娘」');
    assert.equal(JARGON_RE.test(cindStat.身份标签), false, `AI-03: 身份标签不得含作者术语/剧透：${cindStat.身份标签}`);
    assert.equal(JARGON_RE.test(cindStat.代号), false, `AI-03: 代号不得含剧透：${cindStat.代号}`);
    assert.equal(JARGON_RE.test(spValidated.身份.开局设定摘要), false, `UI-07: 开局设定摘要不得含作者术语：${spValidated.身份.开局设定摘要}`);
    assert.equal(spValidated.身份.开局设定摘要.includes('主角处理：'), false, 'UI-07: 开局设定摘要应为自然世界观文案，不得直出原始配置键值');
  } finally {
    envSp.HOST.__KS_OPENING__?.destroy?.();
    envSp.cleanupAllTimers();
  }

  // Scenario B: Eminence in Shadow Ch2 Custom OC (UI-06 fullbody crop, starter gear, formUnlockChapters on Cid & Rose)
  const envEis = createMockHost({
    firstMes: firstMesHtml,
    userName: '米德加见习骑士',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });
  try {
    mountHtml(envEis.document.body, firstMesHtml);
    envEis.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', envEis);
    await flushMicrotasks(6);

    envEis.document.querySelector('[data-ks-world-card="eminence-in-shadow"]').click();
    envEis.document.querySelector('[data-ks-identity-mode="self"]').click();
    envEis.document.querySelector('[data-ks-protag-char="EIS-CHAR-CID-001"][data-ks-protag-disposition="keep"]')?.click();
    envEis.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    // UI-06: Eminence companion portraits carry data-ks-crop="fullbody"
    const cidImg = envEis.document.querySelector('[data-ks-companion-card="EIS-CHAR-CID-001"] img');
    assert.ok(cidImg, '影实同伴卡应渲染希德头像 <img>');
    assert.equal(cidImg.getAttribute('data-ks-crop'), 'fullbody', 'UI-06: 影实全身立绘同伴缩略图必须标记 data-ks-crop="fullbody"');

    // Enable Cid & Rose in Ch2 Mainline & Lock
    for (const id of ['EIS-CHAR-CID-001', 'EIS-CHAR-ROSE-001']) {
      const tgl = envEis.document.querySelector(`[data-ks-companion-toggle="${id}"]`);
      assert.ok(tgl, `应存在同伴勾选框：${id}`);
      if (!tgl.checked) tgl.click();
    }
    envEis.document.getElementById('ks-opening-lock').click();
    await flushMicrotasks(10);

    const eisValidated = Schema.parse(envEis.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(eisValidated.世界.作品ID, 'eminence-in-shadow');
    assert.equal(eisValidated.世界.章节号, 2);
    assert.ok(Object.keys(eisValidated.持有.装备).length >= 1, 'UI-08: 自定义 OC 开局 Turn-1 持有.装备 必须非空');
    assert.ok(Object.keys(eisValidated.持有.背包).length >= 1, 'UI-08: 自定义 OC 开局 Turn-1 持有.背包 必须非空');
    assert.deepEqual(
      [...eisValidated.角色状态['EIS-CHAR-CID-001'].可用形态],
      ['希德·卡盖诺', '暗影'],
      'UI-02: 影实 Ch2 主线希德可用形态应仅解锁前两态，隐藏 V2–V6 马甲',
    );
    assert.deepEqual(
      [...eisValidated.角色状态['EIS-CHAR-ROSE-001'].可用形态],
      ['萝丝·奥里亚纳'],
      'UI-02: 影实 Ch2 主线萝丝可用形态不得提前暴露「编号666」',
    );
    for (const [id, rec] of Object.entries(eisValidated.角色状态)) {
      assert.equal(JARGON_RE.test(rec.身份标签), false, `AI-03: ${id} 身份标签含禁用作者术语：${rec.身份标签}`);
    }
    assert.equal(envEis.document._innerHtmlWriteCount, 0);
  } finally {
    envEis.HOST.__KS_OPENING__?.destroy?.();
    envEis.cleanupAllTimers();
  }
});

test('Stage 3.1 (v0.3.1): 4 源版本一致 + 0004 冻结基线校验、4 世界 statusBarConfig/经济契约、maps[] 槽位注册与 validateWorldMaps 异常拦截', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
  const cardJson = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'card.json'), 'utf8'));
  const initVarMd = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'core', 'variables', '0004_id4_世界初始设定.md'),
    'utf8',
  );
  const initVerMatch = initVarMd.match(/卡版本\s*:\s*['"]?([0-9]+\.[0-9]+\.[0-9]+)['"]?/);
  const { Schema } = await loadZodSchemaInMock();
  const parsedEmpty = Schema.parse({});

  // Gate A (v0.3.8): ALL 5 sources match 0.3.8 (incl. updated 0004 [InitVar] aligned to Silver Palace Ch2 SP-C02)
  assert.equal(pkg.version, '0.4.5', 'package.json 版本必须为 0.4.5');
  assert.equal(cardJson.data.character_version, '0.4.5', 'card.json 版本必须为 0.4.5');
  assert.equal(KS_REGISTRY.meta.version, '0.4.5', 'KS_REGISTRY.meta.version 必须为 0.4.5');
  assert.equal(parsedEmpty.元数据.卡版本, '0.4.5', 'Zod 元数据.卡版本 prefault 必须为 0.4.5');
  assert.ok(initVerMatch && /^\d+\.\d+\.\d+$/.test(initVerMatch[1]), '0004 [InitVar] 卡版本必须为合法 semver');
  assert.equal(initVerMatch[1], '0.4.5', 'v0.4.5 0004 [InitVar] 卡版本必须同步为 0.4.5');
  for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
    assert.equal(
      KS_REGISTRY.worlds[wid]?.statusBarConfig?.showBondAffinity,
      false,
      `Stage 3.1: 世界 ${wid} statusBarConfig.showBondAffinity 必须为 false`,
    );
  }
  assert.deepEqual(validateEconomySchema(getCompiledRegistrySnapshot()).errors, [], 'Stage 3.1: 四世界经济标尺与目录必须通过 validateEconomySchema');

  // 4-world maps[] slots & KS_MAPS
  const spMaps = KS_REGISTRY.worlds['silver-palace']?.maps;
  const eisMaps = KS_REGISTRY.worlds['eminence-in-shadow']?.maps;
  const efMaps = KS_REGISTRY.worlds['arknights-endfield']?.maps;
  const mtMaps = KS_REGISTRY.worlds['mushoku-tensei']?.maps;
  assert.ok(Array.isArray(spMaps) && spMaps.some(m => m.id === 'SP-MAP-001'), 'silver-palace 必须注册 SP-MAP-001');
  assert.ok(Array.isArray(eisMaps) && eisMaps.some(m => m.id === 'EIS-MAP-001'), 'eminence-in-shadow 必须注册 EIS-MAP-001');
  assert.ok(Array.isArray(efMaps) && efMaps.some(m => m.id === 'EF-MAP-001') && efMaps.some(m => m.id === 'EF-MAP-002'), 'arknights-endfield 必须注册 EF-MAP-001 与 EF-MAP-002');
  assert.ok(Array.isArray(mtMaps) && mtMaps.some(m => m.id === 'MT-MAP-001'), 'mushoku-tensei 必须注册 MT-MAP-001');
  for (const mapId of ['SP-MAP-001', 'EIS-MAP-001', 'EF-MAP-001', 'EF-MAP-002', 'MT-MAP-001']) {
    assert.ok(KS_MAPS[mapId], `KS_MAPS 必须汇总 ${mapId}`);
  }

  const snapshot = getCompiledRegistrySnapshot();
  const validRes = validateWorldMaps(snapshot);
  assert.deepEqual(validRes.errors, [], '官方注册表 4 世界地图必须通过 validateWorldMaps');
  assert.ok(validRes.mapCount >= 5, `官方 4 世界地图数应 >= 5，实际 ${validRes.mapCount}`);

  // Invalid map scenarios must all be blocked
  const missingMaps = structuredClone(snapshot);
  delete missingMaps.worldList[0].maps;
  assert.ok(validateWorldMaps(missingMaps).errors.length >= 1, '缺少 maps 数组必须报错');

  const badKind = structuredClone(snapshot);
  badKind.worldList[0].maps[0].kind = 'unsupported_kind';
  assert.ok(validateWorldMaps(badKind).errors.length >= 1, '非法地图 kind 必须报错');

  const badUrl = structuredClone(snapshot);
  badUrl.worldList[0].maps[0].assetUrl = 'https://static.wikia.nocookie.net/leak.png';
  assert.ok(validateWorldMaps(badUrl).errors.length >= 1, '禁链 wikia.nocookie assetUrl 必须报错');

  const unapprovedHost = structuredClone(snapshot);
  unapprovedHost.worldList[0].maps[0].assetUrl = 'https://random-cdn.example.com/map.png';
  assert.ok(validateWorldMaps(unapprovedHost).errors.length >= 1, '未授权域名 assetUrl 必须报错');

  const badLocalPath = structuredClone(snapshot);
  badLocalPath.worldList[0].maps[0].assetUrl = 'G:/local/secret.png';
  assert.ok(validateWorldMaps(badLocalPath).errors.length >= 1, '本地盘符路径 assetUrl 必须报错');

  const danglingEdge = structuredClone(snapshot);
  danglingEdge.worldList[0].maps[0].edges[0].to = 'NON-EXISTENT-NODE';
  assert.ok(validateWorldMaps(danglingEdge).errors.length >= 1, '连线引用不存在节点必须报错');
});

// ============================================================================
// Part 5: Stage 2.7 (v0.2.3) Opening Lobby Upgrades — Presets, Auto-Send,
//         Read-Only Dependency Self-Check & 4 Custom Character Creation Blocks
// ============================================================================
test('01_ks_opening.js (Stage 2.7 v0.2.3): 多槽位预设库 CRUD/导入导出净化、跨新对话套用上次开局与只读依赖自检栏', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '预设测试旅人',
  });
  const sharedLocalStorage = env.HOST.localStorage;
  const extBefore = JSON.stringify(env.stContext.extensionSettings);

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);

    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5', 'HOST.__KS_OPENING__.version 必须为 0.4.5');
    for (const fnName of [
      'buildOpeningPromptText',
      'listPresets',
      'savePreset',
      'overwritePreset',
      'renamePreset',
      'deletePreset',
      'applyPreset',
      'applyLastConfig',
      'exportPresets',
      'importPresets',
      'checkHostDependencies',
    ]) {
      assert.equal(typeof api[fnName], 'function', `HOST.__KS_OPENING__ 必须暴露 ${fnName}()`);
    }

    assert.ok(env.document.getElementById('ks-preset-select'), '开局大厅必须渲染多槽位预设下拉框 #ks-preset-select');
    assert.ok(env.document.getElementById('ks-preset-apply-last'), '开局大厅必须渲染一键套用上次开局按钮 #ks-preset-apply-last');

    // 1. Read-only Host Dependency Self-Check: 4/4 healthy when MVU present, MVU warning when absent, ZERO host mutations!
    const healthyDeps = api.checkHostDependencies();
    assert.equal(healthyDeps.totalCount, 4, '依赖自检栏必须包含精确 4 项检查');
    assert.equal(healthyDeps.allOk, true, '宿主完整就绪时 4 项自检必须全绿');
    assert.equal(healthyDeps.passedCount, 4);
    assert.equal(JSON.stringify(env.stContext.extensionSettings), extBefore, 'checkHostDependencies 必须严格只读，不得修改宿主 extensionSettings');

    const savedMvu = env.HOST.Mvu;
    env.HOST.Mvu = undefined;
    const missingMvuDeps = api.checkHostDependencies();
    assert.equal(missingMvuDeps.allOk, false, '缺少 HOST.Mvu 时自检 allOk 必须为 false');
    const mvuItem = missingMvuDeps.checks.find(c => c.id === 'mvu');
    assert.equal(mvuItem?.ok, false, '缺少 HOST.Mvu 时 mvu 检查项必须报警告');
    assert.ok(mvuItem?.hint.length > 5, '缺少 MVU 时必须给出清晰的人话引导提示');
    env.HOST.Mvu = savedMvu;
    assert.equal(JSON.stringify(env.stContext.extensionSettings), extBefore, '只读自检全程不得写入任何宿主设置');

    // 2. Preset Library CRUD: save -> overwrite -> rename -> export -> delete -> import (with dirty input sanitization) -> apply
    api.setDraft({
      worldId: 'eminence-in-shadow',
      playMode: 'mainline',
      chapterNum: 3,
      playerName: '夜影见习生',
      speechStyle: '克制礼貌、常以敬语称呼前辈',
      customOpeningScenario: '傍晚细雨落进米德加尔剑道馆的走廊。',
      customAbilities: [{ name: '月影听风', desc: '借呼吸声辨识十步内敌人剑路' }],
      customItems: [{ name: '银纹剑鞘护符', qty: 2, desc: '家传压阵护符' }],
      customRelations: [{ target: '萝丝·奥里亚纳', desc: '曾在学园剑术公开课上切磋过一回合' }],
      autoSendOpening: true,
    });

    const saveRes = api.savePreset('影实学园开局');
    assert.equal(saveRes.ok, true, 'savePreset 应成功');
    const presetId = saveRes.preset.id;
    assert.equal(api.listPresets().presets.length, 1);

    // Overwrite with updated playerName & playMode
    api.setDraft({ playerName: '夜影客卿', playMode: 'free' });
    const ovRes = api.overwritePreset(presetId);
    assert.equal(ovRes.ok, true, 'overwritePreset 应成功');
    assert.equal(ovRes.preset.draft.playerName, '夜影客卿');
    assert.equal(ovRes.preset.draft.playMode, 'free');

    // Rename
    const renRes = api.renamePreset(presetId, '影实自由漫游预设');
    assert.equal(renRes.ok, true, 'renamePreset 应成功');
    assert.equal(renRes.preset.name, '影实自由漫游预设');

    // Export current & all
    const expOne = api.exportPresets('current', presetId);
    assert.equal(expOne.ok, true);
    assert.equal(expOne.payload.format, 'kinder-surprise-opening-presets');
    assert.equal(expOne.payload.schemaVersion, 1);
    assert.equal(expOne.payload.appVersion, '0.4.5');
    assert.equal(expOne.payload.presets.length, 1);

    const expAll = api.exportPresets('all');
    assert.equal(expAll.ok, true);
    assert.equal(expAll.payload.presets.length, 1);

    // Delete
    const delRes = api.deletePreset(presetId);
    assert.equal(delRes.ok, true, 'deletePreset 应成功');
    assert.equal(api.listPresets().presets.length, 0);

    // Import valid exported JSON + dirty/untrusted preset payload -> verify normalizeDraft sanitization!
    const impValid = api.importPresets(expOne.json);
    assert.equal(impValid.ok, true, 'importPresets 应成功导入合法备份 JSON');
    assert.equal(impValid.importedCount, 1);

    const dirtyPayload = JSON.stringify({
      presets: [
        {
          name: '脏数据测试预设',
          draft: {
            worldId: 'non-existent-world-xyz',
            chapterNum: 999,
            detailLimit: 99,
            age: 9999,
            playerName: '净化测试者',
            customItems: [{ name: '测试物件', qty: -5, desc: '负数数量应被钳制' }],
          },
        },
      ],
    });
    const impDirty = api.importPresets(dirtyPayload);
    assert.equal(impDirty.ok, true, 'importPresets 应接收并经 normalizeDraft 净化异常值');
    const sanitizedDraft = impDirty.presets[0].draft;
    assert.equal(sanitizedDraft.worldId, 'silver-palace', '非法 worldId 必须被 normalizeDraft 净化回合法默认世界');
    assert.ok(sanitizedDraft.detailLimit >= 1 && sanitizedDraft.detailLimit <= 8, '越界 detailLimit 必须被钳制到 1..8');
    assert.ok(sanitizedDraft.customItems[0].qty >= 1, '非法负数物品数量必须被钳制为 >= 1');

    assert.equal(api.importPresets('{invalid-json').ok, false, '非法 JSON 必须被拒绝');

    // Apply restored valid preset & lock Floor 0 so STORAGE_LAST_CONFIG_KEY captures full draft!
    const restoredId = impValid.presets[0].id;
    const applyRes = api.applyPreset(restoredId);
    assert.equal(applyRes.ok, true);
    assert.equal(api.getState().draft.worldId, 'eminence-in-shadow');
    assert.equal(api.getState().draft.playerName, '夜影客卿');
    assert.equal(api.getState().draft.speechStyle, '克制礼貌、常以敬语称呼前辈');

    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true, '锁定开局应成功并写入上次开局快照');
    assert.equal(env.document._innerHtmlWriteCount, 0);
    api.destroy();
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 3. Spin up a brand-new chat sharing the SAME localStorage -> verify applyLastConfig() restores full draft!
  const envNewChat = createMockHost({
    firstMes: firstMesHtml,
    userName: '新对话初始名',
    localStorage: sharedLocalStorage,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'brand-new-chat-002' },
  });
  try {
    mountHtml(envNewChat.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envNewChat);
    await flushMicrotasks(6);

    const api2 = envNewChat.HOST.__KS_OPENING__;
    assert.ok(api2.listPresets().presets.length >= 2, '新对话应继承 localStorage 持久化的多槽位预设库');

    const lastRes = api2.applyLastConfig();
    assert.equal(lastRes.ok, true, '新对话调用 applyLastConfig() 必须成功还原完整上次开局草稿');
    assert.equal(lastRes.draft.worldId, 'eminence-in-shadow');
    assert.equal(lastRes.draft.playMode, 'free');
    assert.equal(lastRes.draft.playerName, '夜影客卿');
    assert.equal(lastRes.draft.speechStyle, '克制礼貌、常以敬语称呼前辈');
    assert.equal(lastRes.draft.customOpeningScenario, '傍晚细雨落进米德加尔剑道馆的走廊。');
    assert.equal(lastRes.draft.customAbilities[0]?.name, '月影听风');
    assert.equal(lastRes.draft.customItems[0]?.name, '银纹剑鞘护符');
    assert.equal(lastRes.draft.customRelations[0]?.target, '萝丝·奥里亚纳');
    assert.equal(envNewChat.document._innerHtmlWriteCount, 0);
  } finally {
    envNewChat.HOST.__KS_OPENING__?.destroy?.();
    envNewChat.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage 2.7 v0.2.3): 开场引导词自动发送/非空输入栏弹窗防覆写/0楼补发按钮 与 4 项自定义建卡入库 Zod v0.2.3', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();

  const attachHostComposer = env => {
    const textarea = env.document.createElement('textarea');
    textarea.id = 'send_textarea';
    textarea.value = '';
    const events = { input: 0, change: 0, sendClicks: 0 };
    textarea.addEventListener('input', () => { events.input++; });
    textarea.addEventListener('change', () => { events.change++; });

    const sendBtn = env.document.createElement('button');
    sendBtn.id = 'send_but';
    sendBtn.addEventListener('click', () => { events.sendClicks++; });

    env.document.body.appendChild(textarea);
    env.document.body.appendChild(sendBtn);
    return { textarea, sendBtn, events };
  };

  // --------------------------------------------------------------------------
  // Scenario A: Non-empty #send_textarea cancel guard -> locked fallback button -> confirm replace & send
  //             + ALL 4 custom character blocks -> Zod v0.2.3 compliant MVU stat_data!
  // --------------------------------------------------------------------------
  const envA = createMockHost({
    firstMes: firstMesHtml,
    userName: '白银侦探',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });
  try {
    mountHtml(envA.document.body, firstMesHtml);
    const composer = attachHostComposer(envA);
    envA.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', envA);
    await flushMicrotasks(6);
    const api = envA.HOST.__KS_OPENING__;

    // Configure Silver Palace Ch2 Mainline + 厄什栗 + ALL 4 custom character creation blocks
    const spChSel = envA.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSel.value = '2';
    spChSel.dispatchEvent(new envA.HOST.Event('change', { bubbles: true }));

    envA.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindTgl = envA.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    if (cindTgl && !cindTgl.checked) cindTgl.click();

    const speechInput = envA.document.getElementById('ks-char-speech');
    assert.ok(speechInput, '必须渲染语言口音与称呼偏好输入框 #ks-char-speech');
    speechInput.value = '语气温和、带一点古典推理腔，习惯让助手直呼侦探';
    speechInput.dispatchEvent(new envA.HOST.Event('input', { bubbles: true }));

    const scenarioInput = envA.document.getElementById('ks-char-custom-scenario');
    assert.ok(scenarioInput, '必须渲染自定义开场情景输入框 #ks-char-custom-scenario');
    scenarioInput.value = '细雨敲打莫格街百叶窗，一封未署名的银蜡信函刚刚塞进门缝。';
    scenarioInput.dispatchEvent(new envA.HOST.Event('input', { bubbles: true }));

    api.setDraft({
      playerName: '林维尔',
      customAbilities: [
        { name: '微痕推理', desc: '通过衣料灰尘与墨迹反推来访者近期行踪' },
      ],
      customItems: [
        { name: '黄铜放大镜', qty: 1, desc: '刻有旧事务所编号的便携放大镜' },
        { name: '加密密电簿', qty: 2, desc: '记录港口货船班次的暗码本' },
      ],
      customRelations: [
        { target: '劳伦', desc: '三年前合作侦破钟塔失窃案的老交情' },
      ],
      autoSendOpening: true,
    });

    // Verify preview panel toggle & spoiler-free buildOpeningPromptText()
    const previewToggle = envA.document.getElementById('ks-opening-preview-toggle');
    assert.ok(previewToggle, '必须渲染预览开场词按钮 #ks-opening-preview-toggle');
    previewToggle.click();
    const previewTextEl = envA.document.getElementById('ks-opening-preview-text');
    assert.ok(previewTextEl, '点击预览按钮应展开 #ks-opening-preview-panel 与 #ks-opening-preview-text');
    const promptPreview = previewTextEl.value;
    assert.equal(promptPreview, api.buildOpeningPromptText(), '预览区文本应与 buildOpeningPromptText() 完全一致');
    assert.ok(promptPreview.includes('林维尔'), '开场引导词应包含主角姓名');
    assert.ok(promptPreview.includes('厄什栗'), '开场引导词应使用防剧透名「厄什栗」');
    assert.ok(promptPreview.includes('微痕推理'), '开场引导词应包含自定义初始能力');
    assert.ok(promptPreview.includes('黄铜放大镜'), '开场引导词应包含自定义随身物品');
    assert.ok(promptPreview.includes('劳伦'), '开场引导词应包含初始人际关系');
    assert.ok(promptPreview.includes('银蜡信函'), '开场引导词应包含自定义开场情景');
    const promptWithoutChTitle = promptPreview.replaceAll('焚尽灰姑娘', '');
    assert.equal(/灰姑娘|蝼蚁的复仇|凶手|5★限定|详略配对/.test(promptWithoutChTitle), false, '开场引导词严禁泄露后期剧透或作者术语');

    // Pre-fill #send_textarea with user draft to test non-overwrite in-panel confirm modal!
    composer.textarea.value = '玩家自己提前输入的内容，绝对不要无声覆盖';
    const lockPromise = api.lockOpening(null, { autoSend: true });
    await flushMicrotasks(8);

    const modalOverlay = envA.document.getElementById('ks-opening-modal-overlay');
    assert.ok(modalOverlay, '当 #send_textarea 非空时必须弹出自定义确认弹窗 #ks-opening-modal-overlay（禁用 window.confirm）');
    const cancelBtn = modalOverlay.querySelector('[data-ks-modal-action="cancel"]');
    assert.ok(cancelBtn);
    cancelBtn.click();

    const lockRes = await lockPromise;
    assert.equal(lockRes.ok, true);
    assert.equal(lockRes.promptDelivery.cancelled, true, '取消覆写时 promptDelivery.cancelled 应为 true');
    assert.equal(composer.textarea.value, '玩家自己提前输入的内容，绝对不要无声覆盖', '取消弹窗必须完整保留输入栏原内容');
    assert.equal(composer.events.sendClicks, 0, '取消覆写时严禁点击 #send_but');
    assert.ok(envA.document.getElementById('ks-opening-preview-panel'), '取消覆写后应在锁定态展开预览区供玩家手动复制');

    // Verify Floor-0 MVU stat_data with ALL 4 custom blocks passes Zod v0.2.3!
    const rawStat = envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(rawStat);
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.身份.语言口音与称呼偏好, '语气温和、带一点古典推理腔，习惯让助手直呼侦探');
    assert.ok(validated.身份.开局设定摘要.includes('银蜡信函'), '开局设定摘要应吸收自定义开场情景');
    assert.ok(validated.能力.能力条目['微痕推理'], '自定义初始能力必须写入 能力.能力条目');
    assert.equal(validated.能力.能力条目['微痕推理'].说明, '通过衣料灰尘与墨迹反推来访者近期行踪');
    assert.ok(validated.持有.背包['黄铜放大镜'], '自定义随身物品「黄铜放大镜」必须写入 持有.背包');
    assert.equal(validated.持有.背包['加密密电簿']?.数量, 2, '自定义随身物品数量应精确保留');
    assert.ok(Object.keys(validated.持有.背包).length >= 3, '自定义随身物品必须与原著默认初始背包共存而非覆盖清空');
    assert.equal(typeof validated.身份.已知信息['初始关系·劳伦'], 'string', 'D-02: 自定义初始人际关系必须以字符串形式写入 身份.已知信息');
    assert.ok(validated.身份.已知信息['初始关系·劳伦'].includes('钟塔失窃案'));

    // Locked Floor-0 fallback button (#ks-opening-resend-prompt) when chat.length <= 1 -> confirm replace & send!
    const resendBtn = envA.document.getElementById('ks-opening-resend-prompt');
    assert.ok(resendBtn, 'chat.length <= 1 时锁定摘要卡必须渲染补发按钮 #ks-opening-resend-prompt');
    resendBtn.click();
    await flushMicrotasks(4);

    const resendModal = envA.document.getElementById('ks-opening-modal-overlay');
    assert.ok(resendModal, '点击补发按钮且输入栏仍非空时应再次弹出确认弹窗');
    resendModal.querySelector('[data-ks-modal-action="confirm"]').click();
    await flushMicrotasks(6);

    assert.ok(composer.textarea.value.includes('林维尔') && composer.textarea.value.includes('银蜡信函'), '确认替换后应将完整开场引导词填入 #send_textarea');
    assert.ok(composer.events.input >= 1 && composer.events.change >= 1, '填入 #send_textarea 必须派发 input 与 change 事件');
    assert.equal(composer.events.sendClicks, 1, '确认替换并发送后应精确点击一次 #send_but');
    assert.equal(envA.document._innerHtmlWriteCount, 0);

    // destroy() must clean modal overlay if any + listeners
    api.destroy();
    assert.equal(envA.document.getElementById('ks-opening-modal-overlay'), null);
  } finally {
    envA.HOST.__KS_OPENING__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Scenario B: Empty #send_textarea with autoSend: false (fills ONLY) vs autoSend: true (fills + clicks #send_but)
  // --------------------------------------------------------------------------
  for (const autoSendFlag of [false, true]) {
    const envB = createMockHost({ firstMes: firstMesHtml, userName: '自动发送测试' });
    try {
      mountHtml(envB.document.body, firstMesHtml);
      const composer = attachHostComposer(envB);
      await runScriptInMockHost('src/scripts/01_ks_opening.js', envB);
      await flushMicrotasks(6);

      const autoSwitch = envB.document.getElementById('ks-auto-send-switch');
      assert.ok(autoSwitch, '开局大厅必须渲染自动发送开关 #ks-auto-send-switch');
      assert.equal(autoSwitch.checked, true, '自动发送开关默认必须开启');
      autoSwitch.checked = autoSendFlag;
      autoSwitch.dispatchEvent(new envB.HOST.Event('change', { bubbles: true }));

      const res = await envB.HOST.__KS_OPENING__.lockOpening(null, {
        autoSend: autoSendFlag,
        fillTextarea: true,
      });
      assert.equal(res.ok, true);
      assert.equal(res.promptDelivery.filled, true, `autoSend=${autoSendFlag} 时应填入 #send_textarea`);
      assert.ok(composer.textarea.value.includes('请开启本次冒险的序幕'));
      assert.ok(composer.events.input >= 1 && composer.events.change >= 1);
      if (autoSendFlag) {
        assert.equal(res.promptDelivery.sent, true, 'autoSend=true 且输入栏为空、宿主空闲时必须自动点击发送');
        assert.equal(composer.events.sendClicks, 1);
      } else {
        assert.equal(res.promptDelivery.sent, false, 'autoSend=false 时仅填入输入栏，严禁点击发送');
        assert.equal(composer.events.sendClicks, 0);
      }
      assert.equal(envB.document._innerHtmlWriteCount, 0);
    } finally {
      envB.HOST.__KS_OPENING__?.destroy?.();
      envB.cleanupAllTimers();
    }
  }
});

test('01_ks_opening.js (Stage 2.7 Round 2 Shift-Left 回归): V023-UI-01 移动端预设网格单行按钮、V023-UI-06 零裸 MVU 路径与 V023-AI-02 情景句号自动补齐', async () => {
  const openingSource = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '01_ks_opening.js'), 'utf8');
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');

  // 1. V023-UI-01: Base .ks-opening-btn white-space: nowrap + @media (max-width: 640px) 2-col grid & flex: 1 1 auto
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-btn\s*\{[^}]*white-space\s*:\s*nowrap/is.test(openingSource),
    'V023-UI-01: #ks-opening-root .ks-opening-btn 必须声明 white-space: nowrap 防止按钮竖向折行',
  );
  const mobileMediaMatch = openingSource.match(/@media\s*\(max-width\s*:\s*640px\)\s*\{([\s\S]*?)\n\}/i);
  assert.ok(mobileMediaMatch, 'V023-UI-01: 应存在 @media (max-width: 640px) 移动端样式块');
  const mobileCss = mobileMediaMatch[1];
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-preset-row\s*\{[^}]*grid-template-columns\s*:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/is.test(mobileCss),
    'V023-UI-01: 移动端 .ks-opening-preset-row 必须使用 2 列均衡网格 repeat(2, minmax(0, 1fr))',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-btn\s*\{[^}]*flex\s*:\s*1\s+1\s+auto/is.test(mobileCss),
    'V023-UI-01: 移动端 .ks-opening-btn 必须使用 flex: 1 1 auto（禁止裸 flex: 1 导致文字换行挤压）',
  );

  // 2. V023-UI-06 & V023-AI-02: Zero exposed internal MVU paths in mounted Lobby UI + auto-append trailing '。'
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '回归测试旅人',
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);
    const api = env.HOST.__KS_OPENING__;

    const lobbyText = env.document.getElementById('ks-opening-root')?.textContent || '';
    for (const rawPath of [
      '控制.跨作品启用',
      '控制.特殊角色情欲保护',
      '能力.能力条目',
      '身份.已知信息',
      '世界线.原著主角处理模式',
      'MVU 身份、能力与背包域',
    ]) {
      assert.equal(lobbyText.includes(rawPath), false, `V023-UI-06: 开局大厅玩家面标签严禁暴露内部字段路径「${rawPath}」`);
    }

    // V023-AI-02: Auto-append '。' when customOpeningScenario omits trailing punctuation, without doubling when present
    const promptNoPunct = api.buildOpeningPromptText({
      ...api.getState().draft,
      customOpeningScenario: '清晨细雨斜打莫格街玻璃窗，桌案上刚摊开初勘抄件',
    });
    assert.ok(
      promptNoPunct.includes('- 开场情景要求：清晨细雨斜打莫格街玻璃窗，桌案上刚摊开初勘抄件。'),
      'V023-AI-02: 自定义开场情景缺少结尾标点时必须自动补齐「。」',
    );

    const promptWithPunct = api.buildOpeningPromptText({
      ...api.getState().draft,
      customOpeningScenario: '钟楼恰在此时敲响三下！',
    });
    assert.ok(
      promptWithPunct.includes('- 开场情景要求：钟楼恰在此时敲响三下！'),
      'V023-AI-02: 已有结尾标点时应原样保留',
    );
    assert.equal(promptWithPunct.includes('！。'), false, 'V023-AI-02: 已有结尾标点时严禁重复拼接句号');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Part 6: Stage 2.8 (v0.2.4) Full WYSIWYG, Play-Myself (my-persona:v1),
//         Multi-Protagonist/NPC Exclusion Cascade & H-01..H-07 Fixes
// ============================================================================
test('01_ks_opening.js (Stage 2.8 v0.2.4): 全面所见即能改（0元/自定义资金、本世界多币种、同伴防剧透搜索与行内好感信任、下拉+自定义关系、H-01..H-07）', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();

  // Sub-case A: Penniless 0-money start + active-world special currencies + #ks-money-reset + spoiler-safe search + inline affinity/trust + dropdown/custom relations + H-01..H-07
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '测试旅人',
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);
    const api = env.HOST.__KS_OPENING__;

    // 1. Pillar A: Initial Money (0 penniless & 3000 custom & #ks-money-reset) + active-world-only special currencies!
    const spCurrencyInputs = env.document.querySelectorAll('[data-ks-currency-id]');
    const spCurrencyIds = spCurrencyInputs.map(el => el.getAttribute('data-ks-currency-id'));
    assert.ok(spCurrencyIds.includes('cross_beacon'), '白银之城应展示跨界信标币种');
    assert.equal(spCurrencyIds.includes('mitsugoshi_note'), false, '白银之城严禁混入影之实力者专属币种 mitsugoshi_note');

    const moneyIn = env.document.getElementById('ks-money-primary');
    assert.ok(moneyIn, '必须渲染初始资金输入框 #ks-money-primary');
    // H-05 clampInt: empty string '' must fall back safely (never become 0 unintentionally unless explicitly '0')
    moneyIn.value = '';
    moneyIn.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(api.getState().draft.initialMoney, 1500, 'H-05: 空字符串输入经 clampInt 必须安全回退为默认 1500');

    moneyIn.value = '3000';
    moneyIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.equal(api.getState().draft.initialMoney, 3000, '自定义初始资金 3000 应实时写入草稿');

    env.document.getElementById('ks-money-reset').click();
    assert.equal(api.getState().draft.initialMoney, 1500, '#ks-money-reset 必须恢复默认初始资金 1500');

    // Explicit 0 penniless start!
    const moneyInAfterReset = env.document.getElementById('ks-money-primary');
    moneyInAfterReset.value = '0';
    moneyInAfterReset.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.equal(api.getState().draft.initialMoney, 0, '显式输入 0 元身无分文开局必须精确保留为 0');

    const beaconIn = env.document.querySelector('[data-ks-currency-id="cross_beacon"]');
    beaconIn.value = '25';
    beaconIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.equal(api.getState().draft.initialCurrencies.cross_beacon, 25);

    // 2. Pillar B: Companion spoiler-safe search + selected/all filter + inline affection/trust!
    const spChSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSel.value = '2';
    spChSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    // Search for hidden spoiler name 「灰姑娘」 MUST return 0 matches for SP-CHAR-CINDERELLA-001!
    const compSearch = env.document.getElementById('ks-comp-search');
    assert.ok(compSearch, '必须渲染同伴搜索框 #ks-comp-search');
    compSearch.value = '灰姑娘';
    compSearch.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.equal(
      env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'),
      null,
      'Pillar B 防剧透搜索：在白银 Ch2 主线搜索隐藏名「灰姑娘」严禁匹配出厄什栗卡片！',
    );

    // Search for public name 「厄什栗」 DOES match!
    compSearch.value = '厄什栗';
    compSearch.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.ok(
      env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'),
      'Pillar B 防剧透搜索：搜索公开名「厄什栗」应精准命中卡片',
    );
    compSearch.value = '';
    compSearch.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));

    // Switch to 'all', select 厄什栗, edit inline affection=45 & trust=60
    env.document.querySelector('[data-ks-comp-filter="all"]').click();
    const cindTgl = env.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    if (!cindTgl.checked) cindTgl.click();

    // Switch back to 'selected' filter -> only selected companions shown!
    env.document.querySelector('[data-ks-comp-filter="selected"]').click();
    assert.ok(env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'));

    const affInput = env.document.querySelector('[data-ks-companion-affection="SP-CHAR-CINDERELLA-001"]');
    const trustInput = env.document.querySelector('[data-ks-companion-trust="SP-CHAR-CINDERELLA-001"]');
    assert.ok(affInput && trustInput, '同行者卡片必须渲染行内好感度与信任度控件');
    affInput.value = '45';
    affInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    trustInput.value = '60';
    trustInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.equal(api.getState().draft.companions['SP-CHAR-CINDERELLA-001'].affection, 45);
    assert.equal(api.getState().draft.companions['SP-CHAR-CINDERELLA-001'].trust, 60);

    // 3. Pillar C: Relations dropdown (existing char) + __custom__ manual target!
    const addRelBtn = env.document.getElementById('ks-add-relation');
    assert.ok(addRelBtn);
    addRelBtn.click();
    const relSel0 = env.document.querySelector('[data-ks-relation-select="0"]');
    assert.ok(relSel0, '关系行 0 必须渲染角色下拉框 [data-ks-relation-select="0"]');
    assert.equal(relSel0.textContent.includes('灰姑娘'), false, 'Pillar C 关系下拉框在白银 Ch2 主线严禁泄露「灰姑娘」');
    assert.ok(relSel0.textContent.includes('厄什栗'), 'Pillar C 关系下拉框应显示防剧透名「厄什栗」');
    relSel0.value = 'SP-CHAR-CINDERELLA-001';
    relSel0.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const relDesc0 = env.document.querySelector('[data-ks-relation-desc="0"]');
    if (relDesc0) {
      relDesc0.value = '一同整理过旧档案室的默契搭档';
      relDesc0.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    }

    addRelBtn.click();
    const relSel1 = env.document.querySelector('[data-ks-relation-select="1"]');
    relSel1.value = '__custom__';
    relSel1.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const customTarget1 = env.document.querySelector('[data-ks-relation-custom-target="1"]');
    assert.ok(customTarget1 && customTarget1.hidden === false, '选择 __custom__ 后必须显示自定义对象输入框');
    customTarget1.value = '老钟表匠格雷';
    customTarget1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const relDesc1 = env.document.querySelector('[data-ks-relation-desc="1"]');
    if (relDesc1) {
      relDesc1.value = '曾借给我一把旧怀表钥匙的邻街老人';
      relDesc1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    }

    // 4. H-01..H-07: #ks-time-input, #ks-char-faction, #ks-char-origin-type, #ks-include-starter-gear=false, #ks-opening-reset confirm modal
    const timeIn = env.document.getElementById('ks-time-input');
    const factionIn = env.document.getElementById('ks-char-faction');
    const originIn = env.document.getElementById('ks-char-origin-type');
    const starterGearChk = env.document.getElementById('ks-include-starter-gear');
    assert.ok(timeIn && factionIn && originIn && starterGearChk, 'H-01..H-04 控件必须全部渲染');

    timeIn.value = '菲莉亚娜3年 · 深秋 21:45';
    timeIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    factionIn.value = '独立调查人';
    factionIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    originIn.value = '异界穿越者';
    originIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    starterGearChk.checked = false;
    starterGearChk.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    // Test #ks-opening-reset confirm modal (Cancel preserves all edits!)
    env.document.getElementById('ks-opening-reset').click();
    await flushMicrotasks(2);
    const resetModal = env.document.getElementById('ks-opening-modal-overlay');
    assert.ok(resetModal, 'H-07: 点击重置必须弹出自定义确认弹窗 #ks-opening-modal-overlay');
    resetModal.querySelector('[data-ks-modal-action="cancel"]').click();
    await flushMicrotasks(2);
    assert.equal(api.getState().draft.initialMoney, 0, '取消重置后当前草稿配置必须完整保留');

    // Lock Floor 0 & validate Zod v0.2.4 output!
    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    const validated = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);

    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.持有.金钱, 0, 'Pillar A: 0 元身无分文开局必须精确写入 持有.金钱 === 0（不得回退为 1500）');
    assert.equal(validated.持有.多币种.cross_beacon, 25, 'Pillar A: 自定义多币种数量必须精确写入');
    assert.equal(validated.世界.时间点, '菲莉亚娜3年 · 深秋 21:45', 'H-01: 自定义起始时间必须写入 世界.时间点');
    assert.equal(validated.身份.阵营, '独立调查人', 'H-02: 自定义阵营必须写入 身份.阵营');
    assert.equal(validated.身份.身份来历, '异界穿越者', 'H-02: 自定义身份来历必须写入 身份.身份来历');
    assert.equal(Object.keys(validated.持有.装备).length, 0, 'H-03: 取消勾选默认初始装备后 持有.装备 必须为空');
    assert.equal(Object.keys(validated.持有.背包).length, 0, 'H-03: 取消勾选默认初始装备且无自定义物品时 持有.背包 必须为空');
    assert.equal(validated.角色状态['SP-CHAR-CINDERELLA-001']?.好感度, 45, 'Pillar B: 同伴行内好感度 45 必须写入 MVU');
    assert.equal(validated.角色状态['SP-CHAR-CINDERELLA-001']?.信任度, 60, 'Pillar B: 同伴行内信任度 60 必须写入 MVU');
    assert.ok(
      validated.角色状态['SP-CHAR-CINDERELLA-001']?.已知信息?.['与玩家初始关系']?.includes('旧档案室'),
      'Pillar C: 选择已有角色的初始关系必须双向镜像写入 角色状态[charId].已知信息["与玩家初始关系"]',
    );
    assert.ok(
      validated.身份.已知信息['初始关系·老钟表匠格雷']?.includes('怀表钥匙'),
      'Pillar C: __custom__ 手动关系必须写入 身份.已知信息',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage 2.8 v0.2.4): 跨世界本人常驻人设(my-persona:v1)与多主角/配角逐个世界线剔除全链路（含 Zod/预设/上次开局与 ks:opening-locked）', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();

  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '旅人初号',
  });
  const sharedLocalStorage = env.HOST.localStorage;
  let openingLockedEvents = 0;
  env.HOST.addEventListener('ks:opening-locked', () => { openingLockedEvents++; });

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);
    const api = env.HOST.__KS_OPENING__;
    for (const fn of ['saveMyPersona', 'applyMyPersona', 'loadMyPersona', 'getExcludedCharIds']) {
      assert.equal(typeof api[fn], 'function', `HOST.__KS_OPENING__ 必须暴露 ${fn}()`);
    }

    // 1. Cross-world my-persona:v1: saves ONLY personal identity fields & preserves target world/chapter/money/companions!
    api.setDraft({
      worldId: 'silver-palace',
      chapterNum: 1,
      playerName: '沈澄',
      gender: '男',
      age: 23,
      personality: '冷静少言、观察细致',
      speechStyle: '语句利落，习惯直呼同伴名字',
      customAbilities: [{ name: '银纹鉴识', desc: '辨认金属与魔力残留痕迹' }],
      customItems: [{ name: '乌木钢笔', qty: 1, desc: '常驻随身物件' }],
    });
    const saveP = api.saveMyPersona();
    assert.equal(saveP.ok, true, 'saveMyPersona() 必须成功保存到 localStorage');
    assert.equal(api.loadMyPersona()?.persona?.playerName, '沈澄');

    // Switch world to Eminence in Shadow Ch3, customize money & companions, then applyMyPersona()
    env.document.querySelector('[data-ks-world-card="eminence-in-shadow"]').click();
    const eisChSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    eisChSel.value = '3';
    eisChSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    api.setDraft({ playerName: '临时改名', initialMoney: 4200 });

    const applyP = api.applyMyPersona();
    assert.equal(applyP.ok, true, '跨世界调用 applyMyPersona() 必须成功');
    const afterApplyDraft = api.getState().draft;
    assert.equal(afterApplyDraft.playerName, '沈澄', '常驻人设应还原个人姓名');
    assert.equal(afterApplyDraft.speechStyle, '语句利落，习惯直呼同伴名字', '常驻人设应还原说话习惯');
    assert.equal(afterApplyDraft.customAbilities[0]?.name, '银纹鉴识', '常驻人设应还原个人能力');
    assert.equal(afterApplyDraft.worldId, 'eminence-in-shadow', '常驻人设绝不能覆盖目标世界');
    assert.equal(afterApplyDraft.chapterNum, 3, '常驻人设绝不能覆盖目标章节');
    assert.equal(afterApplyDraft.initialMoney, 4200, '常驻人设绝不能覆盖目标世界资金配置');

    // 2. Multi-Protagonist Exclusion in Silver Palace Ch2 (Self mode):
    //    Case 2a: Exclude Hugin, keep Munin + 平滑交棒
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    const spChSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    spChSel.value = '2';
    spChSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    env.document.querySelector('[data-ks-protag-char="SP-CHAR-MUNIN-001"][data-ks-protag-disposition="keep"]').click();
    env.document.querySelector('[data-ks-protag-char="SP-CHAR-HUGIN-001"][data-ks-protag-disposition="exclude"]').click();
    assert.deepEqual([...api.getExcludedCharIds()], ['SP-CHAR-HUGIN-001'], '仅剔除海基时排除列表应精确为 [SP-CHAR-HUGIN-001]');
    assert.equal(api.getState().draft.worldlineTransitionStyle, '平滑交棒');

    // Verify Hugin is dimmed (.is-excluded) in Sec 05 & hidden from Sec 04 Relations dropdown!
    env.document.querySelector('[data-ks-comp-filter="all"]').click();
    const huginCompCard = env.document.querySelector('[data-ks-companion-card="SP-CHAR-HUGIN-001"]');
    assert.ok(huginCompCard && huginCompCard.classList.contains('is-excluded'), '被剔除主角海基在同伴区必须以 .is-excluded 灰显');

    env.document.getElementById('ks-add-relation').click();
    const relSel = env.document.querySelector('[data-ks-relation-select="0"]');
    assert.equal(relSel.textContent.includes('海基'), false, '被剔除角色海基必须从初始人际关系下拉框中彻底隐藏');

    //    Case 2b: Exclude BOTH Munin & Hugin + exclude NPC Captain Kaboom + switch handover -> 自由蝴蝶效应!
    env.document.querySelector('[data-ks-protag-char="SP-CHAR-MUNIN-001"][data-ks-protag-disposition="exclude"]').click();
    const kaboomChip = env.document.querySelector('[data-ks-exclude-npc="SP-CHAR-KABOOM-001"]');
    assert.ok(kaboomChip, '进阶折叠区必须渲染配角剔除按钮 [data-ks-exclude-npc="SP-CHAR-KABOOM-001"]');
    kaboomChip.click();
    env.document.querySelector('[data-ks-worldline-style="自由蝴蝶效应"]').click();

    const excludedNow = [...api.getExcludedCharIds()];
    for (const id of ['SP-CHAR-MUNIN-001', 'SP-CHAR-HUGIN-001', 'SP-CHAR-KABOOM-001']) {
      assert.ok(excludedNow.includes(id), `排除列表应包含 ${id}`);
    }

    // Save preset & verify exclusions persist in preset
    const savedExPreset = api.savePreset('白银全剔除蝴蝶局');
    assert.equal(savedExPreset.ok, true);
    assert.equal(savedExPreset.preset.draft.worldlineTransitionStyle, '自由蝴蝶效应');
    assert.ok(savedExPreset.preset.draft.excludedNpcIds.includes('SP-CHAR-KABOOM-001'));

    // Lock Floor 0 & validate full Zod v0.2.4 exclusion contract!
    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    assert.ok(openingLockedEvents >= 1, '锁定后必须派发 ks:opening-locked 事件供 Console/Phone 协同响应');

    const rawStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(rawStat);
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.世界线.排除后主线交接策略, '自由蝴蝶效应', 'Zod 世界线.排除后主线交接策略必须精确写入「自由蝴蝶效应」');
    for (const id of ['SP-CHAR-MUNIN-001', 'SP-CHAR-HUGIN-001', 'SP-CHAR-KABOOM-001']) {
      assert.ok(validated.世界线.排除角色ID列表.includes(id), `世界线.排除角色ID列表必须包含 ${id}`);
      assert.equal(validated.控制.世界书条目覆盖[id], 'off', `控制.世界书条目覆盖[${id}] 必须写入 "off"`);
      assert.equal(validated.元数据.跨界嘉宾配置[id]?.excluded, true, `元数据.跨界嘉宾配置[${id}].excluded 必须为 true`);
      assert.equal(validated.角色状态[id], undefined, `已剔除角色 ${id} 严禁写入 角色状态`);
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
    api.destroy();
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 3. Fresh chat restores excluded IDs & handover strategy via applyLastConfig()!
  const envFresh = createMockHost({
    firstMes: firstMesHtml,
    userName: '新对话旅人',
    localStorage: sharedLocalStorage,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'excl-restore-chat-02' },
  });
  try {
    mountHtml(envFresh.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envFresh);
    await flushMicrotasks(6);
    const api2 = envFresh.HOST.__KS_OPENING__;
    const lastRes = api2.applyLastConfig();
    assert.equal(lastRes.ok, true);
    assert.equal(lastRes.draft.worldlineTransitionStyle, '自由蝴蝶效应');
    const restoredExcluded = [...api2.getExcludedCharIds()];
    for (const id of ['SP-CHAR-MUNIN-001', 'SP-CHAR-HUGIN-001', 'SP-CHAR-KABOOM-001']) {
      assert.ok(restoredExcluded.includes(id), `新对话 applyLastConfig() 必须完整恢复剔除角色 ${id}`);
    }
    assert.equal(envFresh.document._innerHtmlWriteCount, 0);
  } finally {
    envFresh.HOST.__KS_OPENING__?.destroy?.();
    envFresh.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage 2.8 Round 2 Shift-Left 回归): V024-UI-01/02 移动端双行预设/吸底栏与实心不透明防透字 + V024-AI-01 锁定前后开场引导词逐字节一致', async () => {
  const openingSource = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '01_ks_opening.js'), 'utf8');
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');

  const mobileMediaMatch = openingSource.match(/@media\s*\(max-width\s*:\s*640px\)\s*\{([\s\S]*?)\n\}/i);
  assert.ok(mobileMediaMatch, '应存在 @media (max-width: 640px) 移动端样式块');
  const mobileCss = mobileMediaMatch[1];

  // 1. V024-UI-01 / P1-UX-02: Compact 2-row mobile preset-top, #ks-preset-delete full-span (NOT #ks-preset-import), 2-row compact sticky footer
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-preset-top\s*\{[^}]*display\s*:\s*grid[^}]*grid-template-columns\s*:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)\s+auto/is.test(mobileCss),
    'V024-UI-01: 移动端 .ks-opening-preset-top 必须采用 2 行网格（grid-template-columns: minmax(0, 1fr) ×3 auto）',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-preset-top\s+\.ks-opening-preset-select\s*\{[^}]*order\s*:\s*-1[^}]*grid-column\s*:\s*1\s*\/\s*-1/is.test(mobileCss),
    'V024-UI-01: 移动端预设下拉框必须置顶并占满首行（order: -1; grid-column: 1 / -1）',
  );
  assert.ok(
    /#ks-preset-delete\s*\{[^}]*grid-column\s*:\s*1\s*\/\s*-1/is.test(mobileCss),
    'V024-UI-01: 管理抽屉中 #ks-preset-delete 必须独占整行（grid-column: 1 / -1）以消除半行留白',
  );
  assert.equal(
    /#ks-preset-import[^{]*\{[^}]*grid-column\s*:\s*1\s*\/\s*-1/is.test(mobileCss),
    false,
    'V024-UI-01: #ks-preset-import 不得设置 grid-column: 1 / -1（否则会造成对称错位留白）',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-footer-main\s*\{[^}]*display\s*:\s*grid[^}]*grid-template-columns\s*:\s*minmax\(0,\s*1fr\)\s+auto\s+auto/is.test(mobileCss)
      && /#ks-opening-root\s+#ks-opening-lock\s*\{[^}]*grid-column\s*:\s*1\s*\/\s*-1/is.test(mobileCss),
    'V024-UI-01: 移动端 .ks-opening-footer 必须采用紧凑 2 行网格（首行自动发送+重置+预览，次行主 CTA 占满）',
  );

  // 2. V024-UI-02 / P1-UX-01: 100% solid opaque #0b1120 footer (zero translucent bleed), compact .ks-opening-btn-xs, wrapped #ks-comp-expand-all
  const footerBlockMatch = openingSource.match(/#ks-opening-root\s+\.ks-opening-footer\s*\{([^}]*)\}/i);
  assert.ok(footerBlockMatch, '应存在 #ks-opening-root .ks-opening-footer 样式规则');
  const footerCss = footerBlockMatch[1];
  assert.ok(
    /background\s*:\s*#0b1120\s*!important/i.test(footerCss) && /opacity\s*:\s*1\s*!important/i.test(footerCss),
    'V024-UI-02: #ks-opening-root .ks-opening-footer 必须使用实心不透明背景 #0b1120 !important 与 opacity: 1 !important',
  );
  assert.equal(/backdrop-filter/i.test(footerCss), false, 'V024-UI-02: 底部吸底栏不得使用半透 backdrop-filter 导致透字');
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-footer\s+\.ks-opening-btn-ghost\s*\{[^}]*background\s*:\s*#141e33/is.test(openingSource),
    'V024-UI-02: 底部栏次级按钮 .ks-opening-btn-ghost 必须使用实心背景 #141e33 防底字穿透',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-btn\.ks-opening-btn-xs\s*\{[^}]*flex\s*:\s*0\s+0\s+auto[^}]*width\s*:\s*auto/is.test(mobileCss),
    'V024-UI-02: 移动端 .ks-opening-btn.ks-opening-btn-xs 必须保持 flex: 0 0 auto; width: auto（严禁被拉成整行空条）',
  );
  assert.ok(
    /#ks-opening-root\s+#ks-comp-expand-all\s*\{[^}]*white-space\s*:\s*normal/is.test(mobileCss),
    'V024-UI-02: 移动端 #ks-comp-expand-all 必须允许 white-space: normal 自动折行',
  );

  // 2b. V024R2-UI-01: @media (max-width: 400px) narrow-360px overlap guard (header ver-tag hidden + compact footer tip-btn)
  const narrowMediaMatch = openingSource.match(/@media\s*\(max-width\s*:\s*400px\)\s*\{([\s\S]*?)\n\}/i);
  assert.ok(narrowMediaMatch, 'V024R2-UI-01: 应存在 @media (max-width: 400px) 超窄屏防重叠样式块');
  const narrowCss = narrowMediaMatch[1];
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-ver-tag\s*\{[^}]*display\s*:\s*none/is.test(narrowCss),
    'V024R2-UI-01: <=400px 超窄屏必须隐藏 .ks-opening-ver-tag，避免标题版本号与环境就绪徽章重叠',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-footer\s+\.ks-opening-tip-btn\s*\{[^}]*width\s*:\s*16px[^}]*height\s*:\s*16px/is.test(narrowCss),
    'V024R2-UI-01: <=400px 超窄屏必须紧凑化 .ks-opening-footer .ks-opening-tip-btn（16×16px）避免与重置按钮碰撞',
  );

  // 3. Mounted DOM checks: companion card reset label === '↺ 恢复默认' + V024-AI-01 byte-for-byte pre-lock === post-lock prompt parity!
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '逐字节一致旅人',
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(6);
    const api = env.HOST.__KS_OPENING__;

    // Select a companion in Sec 05 & verify its compact reset button text is 「↺ 恢复默认」
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindTgl = env.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    if (cindTgl && !cindTgl.checked) cindTgl.click();
    const cindCard = env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindCard, '应渲染厄什栗同伴卡片');
    const resetBtns = cindCard.querySelectorAll('button.ks-opening-btn-xs');
    assert.ok(
      resetBtns.some(b => b.textContent.trim() === '↺ 恢复默认'),
      'V024-UI-02: 同伴卡片重置按钮文案必须为清晰紧凑的「↺ 恢复默认」',
    );

    // V024-AI-01: Empty draft.goal -> pre-lock buildOpeningPromptText(draft) === post-lock buildOpeningPromptText(draft, finalStatData) byte-for-byte!
    api.setDraft({ goal: '' });
    assert.equal(api.getState().draft.goal, '', '前置条件：draft.goal 必须为空');
    const preLockPrompt = api.buildOpeningPromptText(api.getState().draft);
    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    const postLockPrompt = api.buildOpeningPromptText(api.getState().draft, lockRes.stat_data);

    assert.equal(
      preLockPrompt,
      postLockPrompt,
      'V024-AI-01: draft.goal 为空时，锁定前预览开场词与锁定后基于 finalStatData 生成的开场词必须逐字节完全一致',
    );
    assert.equal(
      preLockPrompt,
      lockRes.openingPrompt,
      'V024-AI-01: 锁定前预览开场词必须与 lockOpening() 实际发送的 openingPrompt 逐字节完全一致',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Part 7: Stage 3 (v0.3.0) — KS_REGISTRY Single-Copy Out-of-Order Handshake,
//         4-World Opening Lobby, Endfield Dual-Gender Exclusion & Mushoku Tensei
// ============================================================================
test('Stage 3 (v0.3.0): KS_REGISTRY 单份去重与乱序启动握手（03/02/04 先于 01 启动零空壳污染 + 01 挂载后全部自动唤醒）', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '乱序握手旅人',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: {
        元数据: { schema版本: 1, 卡版本: '0.3.0', 身份锁定: false },
        世界: { 作品ID: 'arknights-endfield', 大版本: '明日方舟：终末地', 章节号: 1, 模式: '主线' },
        控制: { 跨作品启用: true, 特殊角色情欲保护: true },
      },
    },
  });

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    // 1. Boot 03_zod_schema.js, 02_ks_console.js, 04_ks_phone.js BEFORE 01_ks_opening.js (NO HOST.__KS_REGISTRY__!)
    assert.equal(env.HOST.__KS_REGISTRY__, undefined, '前置条件：HOST.__KS_REGISTRY__ 初始必须未定义');

    const zodHandle = await loadZodSchemaInMock({ host: env.HOST, mountRegistry: false });
    await runScriptInMockHost('src/scripts/02_ks_console.js', env, { mountRegistry: false });
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env, { mountRegistry: false });
    await flushMicrotasks(8);

    // Zero fallback stub pollution on HOST.__KS_REGISTRY__!
    assert.equal(
      env.HOST.__KS_REGISTRY__,
      undefined,
      'Shift-Left Stage 3: 03/02/04 抢先启动时严禁向 HOST.__KS_REGISTRY__ 写入残缺兜底空壳',
    );
    assert.ok(
      Array.isArray(env.HOST.__KS_REGISTRY_LISTENERS__) && env.HOST.__KS_REGISTRY_LISTENERS__.length >= 3,
      `03/02/04 均须向 HOST.__KS_REGISTRY_LISTENERS__ 登记唤醒回调，实际 ${env.HOST.__KS_REGISTRY_LISTENERS__?.length || 0} 个`,
    );

    // Verify 03_zod_schema.js initially registered fallback schema ({ cross_beacon: 10 })
    assert.equal(zodHandle.registeredSchemas.length, 1, '01 启动前 03_zod_schema.js 应先注册 1 次兜底 Schema');
    assert.deepEqual(zodHandle.getRegisteredSchema().parse({}).持有.多币种, { cross_beacon: 10 });

    // 2. Now boot 01_ks_opening.js -> publishes authoritative 4-world KS_REGISTRY & wakes ALL 3 subscribers!
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(12);

    const authReg = env.HOST.__KS_REGISTRY__;
    assert.ok(authReg && authReg.meta?.version === '0.4.5', '01_ks_opening.js 必须向 HOST.__KS_REGISTRY__ 发布权威 v0.4.5 注册表');
    assert.equal(authReg.worldList?.length, 4, '权威 KS_REGISTRY 必须包含 4 个正式世界');

    // (a) 03_zod_schema.js woken -> rebuilt & re-registered authoritative schema (all 12 currencies + MT-CHAR-LUCIE-001 protection)
    assert.ok(zodHandle.registeredSchemas.length >= 2, '01 发布权威注册表后 03_zod_schema.js 必须自动重编译并再次调用 registerMvuSchema');
    const upgradedSchema = zodHandle.getRegisteredSchema();
    const upgradedDefaults = upgradedSchema.parse({});
    assert.deepEqual(
      upgradedDefaults.持有.多币种,
      KS_REGISTRY.currencies.defaultSpecialBalances,
      '唤醒后的权威 Zod Schema 必须立即切换为 4 世界完整多币种默认表',
    );
    const lucieCheck = upgradedSchema.parse({
      控制: { 特殊角色情欲保护: true },
      角色状态: {
        'MT-CHAR-LUCIE-001': { 显示名: '露西·格雷拉特', 当前在场: true, 保护锁: true, 情欲度: 88, 即时状态: { 性爱进行中: true } },
      },
    });
    assert.equal(lucieCheck.控制.特殊角色情欲保护, undefined, 'v0.3.5 方案 2: 权威 Zod Schema 静默剥离旧 特殊角色情欲保护');
    assert.equal(lucieCheck.角色状态['MT-CHAR-LUCIE-001'].情欲度, 88, 'v0.3.5 方案 2: 权威 Zod Schema 不再强制归零情欲度');
    assert.equal(lucieCheck.角色状态['MT-CHAR-LUCIE-001']._情欲阶段, '炽烈沉溺');

    // (b) 02_ks_console.js woken -> live registry proxy resolves all 4 worlds & v0.3.4
    const consoleApi = env.HOST.__KS_CONSOLE__;
    assert.equal(consoleApi.version, '0.4.5');
    assert.equal(consoleApi.getLiveRegistry()?.worldList?.length, 4, '唤醒后 02_ks_console.js 必须通过 getLiveRegistry() 读取 4 世界权威表');

    // (c) 04_ks_phone.js woken -> cross-world pools for arknights-endfield populated with ALL 3 peer worlds!
    const phoneApi = env.HOST.__KS_PHONE__;
    const efPools = phoneApi.getActiveCrossWorldPools('arknights-endfield');
    assert.equal(efPools.length, 2, '唤醒后 04_ks_phone.js 必须刷新出终末地双跨界池');
    const efCharPool = efPools.find(p => p.id === 'cross_character_up');
    const peerWorlds = new Set(efCharPool.items.map(it => it.originWorldId).filter(Boolean));
    assert.equal(peerWorlds.has('arknights-endfield'), false, '终末地跨界池严禁混入本世界角色');
    for (const peer of ['silver-palace', 'eminence-in-shadow', 'mushoku-tensei']) {
      assert.ok(peerWorlds.has(peer), `唤醒后终末地跨界池必须包含友世界 ${peer}`);
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage 3 (v0.3.0): 4 世界卡带、终末地双性别管理员互斥（非双子标签）与无职转生多形态/第4章菲兹遮罩/保罗死期/露西情欲保护', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();

  // --------------------------------------------------------------------------
  // Scenario A: 4-World Lobby Cards + Arknights: Endfield Dual-Gender Mutual Exclusion
  // --------------------------------------------------------------------------
  const envEf = createMockHost({
    firstMes: firstMesHtml,
    userName: '终末地管理员测试',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.3.0', 身份锁定: false } },
    },
  });
  try {
    mountHtml(envEf.document.body, firstMesHtml);
    envEf.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', envEf);
    await flushMicrotasks(8);
    const apiEf = envEf.HOST.__KS_OPENING__;

    // All 4 official worlds rendered with data-ks-world-count="4"
    const worldGrid = envEf.document.querySelector('[data-ks-world-count]');
    assert.equal(worldGrid?.getAttribute('data-ks-world-count'), '4', '开局大厅必须声明 data-ks-world-count="4"');
    for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
      assert.ok(envEf.document.querySelector(`[data-ks-world-card="${wid}"]`), `应渲染正式世界卡带：${wid}`);
    }

    // Switch to Arknights: Endfield
    envEf.document.querySelector('[data-ks-world-card="arknights-endfield"]').click();
    assert.equal(envEf.document.getElementById('ks-opening-root').getAttribute('data-ks-world'), 'arknights-endfield');
    const efCurrIds = envEf.document.querySelectorAll('[data-ks-currency-id]').map(el => el.getAttribute('data-ks-currency-id'));
    for (const cid of ['oroberyl', 'valley_bill', 'wuling_bill', 'cross_beacon']) {
      assert.ok(efCurrIds.includes(cid), `终末地开局多币种应包含 ${cid}`);
    }
    assert.equal(efCurrIds.includes('mitsugoshi_note'), false, '终末地严禁混入影实币种');
    assert.equal(efCurrIds.includes('asura_gold'), false, '终末地严禁混入无职币种');

    // Canon mode -> choose Female Endministrator (EF-CHAR-ENDMIN-F-001) -> auto-excludes Male Endministrator (EF-CHAR-ENDMIN-M-001)
    envEf.document.querySelector('[data-ks-identity-mode="canon"]').click();
    const efFemaleBtn = envEf.document.querySelector('[data-ks-protag-preset="EF-CHAR-ENDMIN-F-001"]');
    const efMaleBtn = envEf.document.querySelector('[data-ks-protag-preset="EF-CHAR-ENDMIN-M-001"]');
    assert.ok(efFemaleBtn && efMaleBtn, '终末地扮演原著主角模式必须渲染女/男双性别管理员预设');
    efFemaleBtn.click();

    assert.equal(apiEf.getState().draft.playedProtagonistId, 'EF-CHAR-ENDMIN-F-001');
    assert.ok(
      [...apiEf.getExcludedCharIds()].includes('EF-CHAR-ENDMIN-M-001'),
      '选择女管理员时男管理员 EF-CHAR-ENDMIN-M-001 必须自动纳入排除列表',
    );
    envEf.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(
      envEf.document.querySelector('[data-ks-companion-card="EF-CHAR-ENDMIN-F-001"]'),
      null,
      '扮演女管理员时同伴区不得重复出现女管理员',
    );
    assert.equal(
      envEf.document.querySelector('[data-ks-companion-card="EF-CHAR-ENDMIN-M-001"]'),
      null,
      '扮演女管理员时互斥男管理员严禁作为同伴/双子搭档出现在同伴区',
    );

    // Stage 3 Round 2 (V030-AI-01): buildOpeningPromptText() skips excluded counterpart (ZERO contradictory 「管理员照常存在」!)
    const efPrompt = apiEf.buildOpeningPromptText();
    assert.ok(efPrompt.includes('由我直接扮演管理员本人展开故事'), 'V030-AI-01: 扮演女管理员开场词应包含直接扮演主角声明');
    assert.equal(efPrompt.includes('管理员照常存在'), false, 'V030-AI-01: 互斥剔除男管理员后开场词严禁出现矛盾的「管理员照常存在」');
    assert.ok(efPrompt.includes('世界线剔除与交接'), 'V030-AI-01: 应保留精准的世界线剔除与交接声明');

    // Stage 3 Round 2 (V030-AI-02): #ks-chapter-select across ALL 4 worlds has ZERO duplicated 「第 N 章 · 第 N 章」 prefix!
    for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
      envEf.document.querySelector(`[data-ks-world-card="${wid}"]`).click();
      const chOpts = envEf.document.querySelectorAll('select[data-ks-field="chapterNum"] option').map(o => o.textContent.trim());
      assert.ok(chOpts.length >= 2, `${wid} 应渲染章节选项`);
      for (const lbl of chOpts) {
        assert.equal(
          /第\s*\d+\s*章\s*·\s*第\s*\d+\s*章/.test(lbl),
          false,
          `V030-AI-02: ${wid} 章节下拉严禁重复拼接前缀：「${lbl}」`,
        );
      }
      if (wid === 'mushoku-tensei') {
        assert.ok(
          chOpts.some(l => l === '第 4 章 · 拉诺亚魔导大学篇'),
          `V030-AI-02: 无职转生第 4 章选项应清晰显示为「第 4 章 · 拉诺亚魔导大学篇」，实际：${chOpts.join(' | ')}`,
        );
      }
    }
    // Restore Endfield + Canon Female Endministrator before locking
    envEf.document.querySelector('[data-ks-world-card="arknights-endfield"]').click();
    envEf.document.querySelector('[data-ks-identity-mode="canon"]').click();
    envEf.document.querySelector('[data-ks-protag-preset="EF-CHAR-ENDMIN-F-001"]').click();

    // Lock Floor 0 & verify Zod output: uses 原著主角选择 (NEVER 双子主角选择!), excludes EF-CHAR-ENDMIN-M-001!
    const efLockRes = await apiEf.lockOpening(null, { autoSend: false });
    assert.equal(efLockRes.ok, true);
    const efStat = Schema.parse(envEf.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(efStat.世界.作品ID, 'arknights-endfield');
    assert.equal(efStat.世界线.扮演原著主角ID, 'EF-CHAR-ENDMIN-F-001');
    assert.equal(
      efStat.世界线.已发生世界线变化['双子主角选择'],
      undefined,
      '终末地同人双性别管理员严禁误用白银双子的「双子主角选择」世界线标签',
    );
    assert.ok(
      typeof efStat.世界线.已发生世界线变化['原著主角选择'] === 'string'
        && efStat.世界线.已发生世界线变化['原著主角选择'].includes('互斥'),
      '终末地扮演女管理员应写入「原著主角选择」互斥形态说明',
    );
    assert.ok(efStat.世界线.排除角色ID列表.includes('EF-CHAR-ENDMIN-M-001'), '世界线.排除角色ID列表必须包含 EF-CHAR-ENDMIN-M-001');
    assert.equal(efStat.控制.世界书条目覆盖['EF-CHAR-ENDMIN-M-001'], 'off', '控制.世界书条目覆盖[EF-CHAR-ENDMIN-M-001] 必须写入 "off"');
    assert.equal(efStat.角色状态['EF-CHAR-ENDMIN-M-001'], undefined, '互斥男管理员严禁写入 角色状态');
    assert.equal(envEf.document._innerHtmlWriteCount, 0);
  } finally {
    envEf.HOST.__KS_OPENING__?.destroy?.();
    envEf.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Scenario B: Mushoku Tensei — Default Ch4, Rudeus Multi-Stage Forms, Sylphy Ch4 Fitz Mask vs Ch1 vs Ch5/Free,
  //             Paul deadFromChapter: 6, and Lucie protectedDesire in Zod
  // --------------------------------------------------------------------------
  const envMt = createMockHost({
    firstMes: firstMesHtml,
    userName: '六面世界旅人',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.3.0', 身份锁定: false } },
    },
  });
  try {
    mountHtml(envMt.document.body, firstMesHtml);
    envMt.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', envMt);
    await flushMicrotasks(8);
    const apiMt = envMt.HOST.__KS_OPENING__;

    // Select Mushoku Tensei -> default chapter is 4 (拉诺亚魔导大学篇)!
    envMt.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    assert.equal(envMt.document.getElementById('ks-opening-root').getAttribute('data-ks-world'), 'mushoku-tensei');
    assert.equal(apiMt.getState().draft.chapterNum, 4, '无职转生默认入口章节必须为第 4 章（拉诺亚魔导大学篇）');

    const mtCurrIds = envMt.document.querySelectorAll('[data-ks-currency-id]').map(el => el.getAttribute('data-ks-currency-id'));
    for (const cid of ['asura_gold', 'millis_gold', 'mana_crystal', 'cross_beacon']) {
      assert.ok(mtCurrIds.includes(cid), `无职转生开局多币种应包含 ${cid}`);
    }

    // Switch to Self mode so Rudeus, Sylphy, Paul are all inspectable as companions
    envMt.document.querySelector('[data-ks-identity-mode="self"]').click();
    envMt.document.querySelector('[data-ks-protag-char="MT-CHAR-RUDEUS-001"][data-ks-protag-disposition="keep"]')?.click();
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    // 1. Ch4 Mainline: Rudeus defaults to 「拉诺亚魔导大学」 with NO 「成年」/「老鲁迪」 leak!
    const rudToggle4 = envMt.document.querySelector('[data-ks-companion-toggle="MT-CHAR-RUDEUS-001"]');
    if (rudToggle4 && !rudToggle4.checked) rudToggle4.click();
    assert.equal(apiMt.getState().draft.companions['MT-CHAR-RUDEUS-001']?.form, '拉诺亚魔导大学', 'Ch4 主线鲁迪默认形态必须为「拉诺亚魔导大学」');
    const rudFormSel4 = envMt.document.querySelector('[data-ks-companion-form="MT-CHAR-RUDEUS-001"]');
    assert.ok(rudFormSel4, 'Ch4 主线鲁迪应渲染按章过滤的形态下拉框');
    const rudOpts4 = rudFormSel4.querySelectorAll('option').map(o => o.value);
    assert.ok(rudOpts4.includes('拉诺亚魔导大学') && rudOpts4.includes('幼年'), 'Ch4 鲁迪可选形态应含幼年与拉诺亚魔导大学');
    assert.equal(rudOpts4.includes('成年'), false, 'Ch4 鲁迪严禁提前暴露 Ch5 才解锁的「成年」形态');
    assert.equal(rudOpts4.includes('老鲁迪'), false, 'Ch4 鲁迪严禁提前暴露 Ch6 才解锁的「老鲁迪」形态');

    // 2. Ch4 Mainline: Sylphy displays as 「菲兹学长」, ZERO 「希露菲叶特」/「婚后」, and V030-UI-01 hides 「幼年」 form selector!
    const sylCard4 = envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylCard4, 'Ch4 主线应渲染希露菲卡片（伪装为菲兹学长）');
    assert.ok(sylCard4.textContent.includes('菲兹学长'), 'Ch4 主线希露菲卡片必须显示「菲兹学长」');
    assert.equal(sylCard4.textContent.includes('希露菲叶特'), false, 'Ch4 主线希露菲卡片严禁泄露「希露菲叶特」');
    assert.equal(sylCard4.textContent.includes('婚后'), false, 'Ch4 主线希露菲卡片严禁泄露「婚后」');
    const sylToggle4 = envMt.document.querySelector('[data-ks-companion-toggle="MT-CHAR-SYLPHY-001"]');
    if (sylToggle4 && !sylToggle4.checked) sylToggle4.click();
    assert.equal(
      envMt.document.querySelector('[data-ks-companion-form="MT-CHAR-SYLPHY-001"]'),
      null,
      'V030-UI-01: 无职 Ch4 主线开局大厅必须隐藏菲兹学长形态下拉框，严禁暴露「幼年」或「婚后」',
    );
    assert.equal(
      sylCard4.textContent.includes('幼年'),
      false,
      'V030-UI-01: Ch4 主线菲兹学长同伴卡严禁暴露「幼年」选项',
    );

    const compSearch = envMt.document.getElementById('ks-comp-search');
    compSearch.value = '希露菲叶特';
    compSearch.dispatchEvent(new envMt.HOST.Event('input', { bubbles: true }));
    assert.equal(
      envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"]'),
      null,
      'Ch4 主线在同伴区搜索隐藏真名「希露菲叶特」严禁匹配出菲兹学长卡片',
    );
    compSearch.value = '菲兹';
    compSearch.dispatchEvent(new envMt.HOST.Event('input', { bubbles: true }));
    assert.ok(envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"]'), 'Ch4 搜索公开名「菲兹」应精准命中卡片');
    compSearch.value = '';
    compSearch.dispatchEvent(new envMt.HOST.Event('input', { bubbles: true }));
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    // 3. Switch to Ch1 Mainline -> Rudeus falls back to 「幼年」; Sylphy shows 「希露菲叶特」 (NO 「菲兹学长」/「婚后」)!
    const chSel1 = envMt.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel1.value = '1';
    chSel1.dispatchEvent(new envMt.HOST.Event('change', { bubbles: true }));
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    assert.equal(apiMt.getState().draft.companions['MT-CHAR-RUDEUS-001']?.form, '幼年', 'Ch1 主线鲁迪必须自动回落为「幼年」');
    const rudOpts1 = envMt.document.querySelector('[data-ks-companion-form="MT-CHAR-RUDEUS-001"]')?.querySelectorAll('option').map(o => o.value) || [];
    assert.ok(rudOpts1.includes('幼年'), 'Ch1 鲁迪应解锁「幼年」');
    assert.equal(rudOpts1.includes('拉诺亚魔导大学'), false, 'Ch1 鲁迪严禁提前解锁「拉诺亚魔导大学」');
    assert.equal(rudOpts1.includes('成年'), false, 'Ch1 鲁迪严禁提前解锁「成年」');

    const sylCard1 = envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylCard1, 'Ch1 主线应渲染幼年希露菲叶特卡片');
    assert.ok(sylCard1.textContent.includes('希露菲叶特'), 'Ch1 主线希露菲应正常显示童年本名「希露菲叶特」');
    assert.equal(sylCard1.textContent.includes('菲兹学长'), false, 'Ch1 主线严禁提前泄露 Ch4 伪装名「菲兹学长」');
    assert.equal(sylCard1.textContent.includes('婚后'), false, 'Ch1 主线严禁提前泄露「婚后」');

    // 4. Switch to Ch5 Mainline -> Rudeus unlocks 「成年」, Sylphy reveals 「希露菲叶特」 & 「婚后」, Paul still alive!
    const chSel5 = envMt.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel5.value = '5';
    chSel5.dispatchEvent(new envMt.HOST.Event('change', { bubbles: true }));
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    const rudOpts5 = envMt.document.querySelector('[data-ks-companion-form="MT-CHAR-RUDEUS-001"]')?.querySelectorAll('option').map(o => o.value) || [];
    assert.ok(rudOpts5.includes('成年'), 'Ch5 主线鲁迪应解锁「成年」形态');
    assert.equal(rudOpts5.includes('老鲁迪'), false, 'Ch5 主线鲁迪仍不得泄露「老鲁迪」');
    const sylCard5 = envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylCard5?.textContent.includes('希露菲叶特'), 'Ch5 主线希露菲遮罩解除，应显示「希露菲叶特」');
    assert.ok(envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-PAUL-001"]'), 'Ch5 迷宫篇保罗尚在世，同伴区应可见');

    // 5. Switch to Ch6 & Ch7 Mainline -> Paul (deadFromChapter: 6) MUST vanish! Free Mode restores Paul!
    for (const deadCh of ['6', '7']) {
      const chSelDead = envMt.document.querySelector('select[data-ks-field="chapterNum"]');
      chSelDead.value = deadCh;
      chSelDead.dispatchEvent(new envMt.HOST.Event('change', { bubbles: true }));
      envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();
      assert.equal(
        envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-PAUL-001"]'),
        null,
        `Ch${deadCh} 主线保罗已故（deadFromChapter: 6），严禁出现在同伴选择区`,
      );
    }

    // Free Mode restores Paul & unlocks ALL 3 Sylphy forms (幼年/菲兹学长/婚后)!
    envMt.document.querySelector('[data-ks-play-mode="free"]').click();
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.ok(envMt.document.querySelector('[data-ks-companion-card="MT-CHAR-PAUL-001"]'), '自由模式下保罗应恢复可选');
    const sylToggleFree = envMt.document.querySelector('[data-ks-companion-toggle="MT-CHAR-SYLPHY-001"]');
    if (sylToggleFree && !sylToggleFree.checked) sylToggleFree.click();
    const sylFreeOpts = envMt.document.querySelector('[data-ks-companion-form="MT-CHAR-SYLPHY-001"]')?.querySelectorAll('option').map(o => o.value) || [];
    assert.deepEqual(sylFreeOpts, ['幼年', '菲兹学长', '婚后'], 'V030-UI-01: 自由模式下希露菲应解锁全部 3 种形态');

    // Also verify Ch4 Mainline lock writes MT-CHAR-SYLPHY-001.可用形态 === ['菲兹学长'] while Rudeus keeps 3 forms!
    envMt.document.querySelector('[data-ks-play-mode="mainline"]').click();
    const chSelBack4 = envMt.document.querySelector('select[data-ks-field="chapterNum"]');
    chSelBack4.value = '4';
    chSelBack4.dispatchEvent(new envMt.HOST.Event('change', { bubbles: true }));
    envMt.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    for (const cid of ['MT-CHAR-RUDEUS-001', 'MT-CHAR-SYLPHY-001']) {
      const tgl = envMt.document.querySelector(`[data-ks-companion-toggle="${cid}"]`);
      if (tgl && !tgl.checked) tgl.click();
    }
    const ch4PreviewLock = await apiMt.lockOpening(null, { autoSend: false });
    assert.equal(ch4PreviewLock.ok, true);
    const ch4Validated = Schema.parse(ch4PreviewLock.stat_data);
    assert.deepEqual(
      [...ch4Validated.角色状态['MT-CHAR-SYLPHY-001'].可用形态],
      ['菲兹学长'],
      'V030-UI-01: 无职 Ch4 主线锁定后菲兹学长 可用形态 必须严格收口为 ["菲兹学长"]',
    );
    assert.deepEqual(
      [...ch4Validated.角色状态['MT-CHAR-RUDEUS-001'].可用形态],
      ['幼年', '前世', '拉诺亚魔导大学'],
      'V030-UI-01: 无职 Ch4 主线鲁迪乌斯必须保留 3 态切换 ["幼年", "前世", "拉诺亚魔导大学"]',
    );

    // Verify Ch6 Mainline lock in a fresh lobby omits deceased Paul (deadFromChapter: 6)!
    const envMtCh6 = createMockHost({
      firstMes: firstMesHtml,
      userName: '六面终章测试',
      initialMvuData: {
        initialized_lorebooks: ['KinderSurprise'],
        stat_data: { 元数据: { schema版本: 1, 卡版本: '0.3.0', 身份锁定: false } },
      },
    });
    try {
      mountHtml(envMtCh6.document.body, firstMesHtml);
      await runScriptInMockHost('src/scripts/01_ks_opening.js', envMtCh6);
      await flushMicrotasks(8);
      envMtCh6.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
      const chSel6 = envMtCh6.document.querySelector('select[data-ks-field="chapterNum"]');
      chSel6.value = '6';
      chSel6.dispatchEvent(new envMtCh6.HOST.Event('change', { bubbles: true }));
      const mtLockRes = await envMtCh6.HOST.__KS_OPENING__.lockOpening(null, { autoSend: false });
      assert.equal(mtLockRes.ok, true);
      const mtValidated = Schema.parse(envMtCh6.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
      assert.equal(mtValidated.世界.作品ID, 'mushoku-tensei');
      assert.equal(mtValidated.世界.章节号, 6);
      assert.equal(mtValidated.角色状态['MT-CHAR-PAUL-001'], undefined, 'Ch6 主线锁定后已故角色保罗严禁写入 角色状态');
    } finally {
      envMtCh6.HOST.__KS_OPENING__?.destroy?.();
      envMtCh6.cleanupAllTimers();
    }

    // 6. v0.3.5 Plan 2: Legacy save carrying 特殊角色情欲保护 / 保护锁 on MT-CHAR-LUCIE-001 parses with 0 ZodError & strips obsolete lock!
    const lucieLegacy = Schema.parse({
      世界: { 作品ID: 'mushoku-tensei', 大版本: '无职转生', 章节号: 6, 模式: '主线' },
      控制: { 特殊角色情欲保护: true },
      剧情状态: {
        待处理事件: {
          '高潮事件::MT-CHAR-LUCIE-001': true,
          '角色事件::MT-CHAR-LUCIE-001::des_bad': true,
          '角色事件::MT-CHAR-LUCIE-001::aff_story': true,
        },
      },
      角色状态: {
        'MT-CHAR-LUCIE-001': {
          显示名: '露西·格雷拉特',
          当前在场: true,
          保护锁: true,
          情欲度: 95,
          即时状态: { 性爱进行中: true },
        },
      },
    });
    assert.equal(lucieLegacy.控制.特殊角色情欲保护, undefined);
    assert.equal(lucieLegacy.角色状态['MT-CHAR-LUCIE-001'].保护锁, undefined);
    assert.equal(lucieLegacy.角色状态['MT-CHAR-LUCIE-001'].情欲度, 95, 'v0.3.5 方案 2: 移除情欲保护锁后旧档不再强制归零');
    assert.equal(lucieLegacy.角色状态['MT-CHAR-LUCIE-001'].即时状态.性爱进行中, true);
    assert.equal(lucieLegacy.剧情状态.待处理事件['角色事件::MT-CHAR-LUCIE-001::aff_story'], true);
    assert.equal(envMt.document._innerHtmlWriteCount, 0);
  } finally {
    envMt.HOST.__KS_OPENING__?.destroy?.();
    envMt.cleanupAllTimers();
  }
});

// ============================================================================
// Part 8: Stage 3.1 (v0.3.1) — Opening Lobby 3 Upgrades (Original Visuals,
//         Custom Initial Equipment & Assets, Live ◈ Conversion & Credits)
// ============================================================================
test('01_ks_opening.js (Stage 3.1 v0.3.1): 原创主角立绘(__KS_PLAYER__)、精选+自定义装备与资产入库、实时 ◈ 折算、初始信用点与预设/本人人设往返', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();

  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '创世旅人',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });
  const sharedLocalStorage = env.HOST.localStorage;
  const consoleVisualCalls = [];
  env.HOST.__KS_CONSOLE__ = {
    syncWorldbook: async () => {},
    refreshStatusBars: () => 1,
    setCustomVisualUrl: (slot, url, charId) => {
      consoleVisualCalls.push({ slot, url, charId });
      return { ok: true };
    },
  };

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5');

    // 1. Live ◈ conversion across Eminence (30000 default Sony -> 1,500 ◈; 35 Sony -> 1.75 ◈) & Mushoku (300 Cu -> 1,500 ◈)
    env.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    assert.equal(api.getState().draft.initialMoney, 300, '无职转生默认初始资金必须为 300 阿斯拉铜币 (= 1,500 ◈)');

    env.document.querySelector('[data-ks-world-card="eminence-in-shadow"]').click();
    assert.equal(api.getState().draft.initialMoney, 30000, '影实默认初始资金必须升级为 30,000 索尼 (= 1,500 ◈)');
    const moneyIn = env.document.getElementById('ks-money-primary');
    moneyIn.value = '35';
    moneyIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const creditEstEl = env.document.querySelector('[data-ks-money-credit-est="1"]');
    assert.ok(creditEstEl && creditEstEl.textContent.includes('1.75'), `影实输入 35 索尼应实时折算为 1.75 ◈，实际：${creditEstEl?.textContent}`);
    env.document.getElementById('ks-money-reset')?.click();

    // Check Endfield splash crop in companion grid (V030-UI-02)
    env.document.querySelector('[data-ks-world-card="arknights-endfield"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const efPerlicaImg = env.document.querySelector('[data-ks-companion-card="EF-CHAR-PERLICA-001"] img');
    assert.ok(efPerlicaImg, '终末地同伴卡应渲染佩丽卡头像');
    assert.equal(efPerlicaImg.getAttribute('data-ks-crop'), 'splash', 'V030-UI-02: 开局大厅终末地同伴头像必须透传 data-ks-crop="splash"');

    // 2. Switch to Silver Palace (Self mode) to exercise all 3 Stage 3.1 character-creation upgrades!
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();

    // (a) Original Protagonist Avatar/Portrait card: visible upload button, hidden file input, HTTPS URL -> __KS_PLAYER__
    const pvCard = env.document.querySelector('[data-ks-opening-player-visual="1"]');
    const pvUploadBtn = env.document.querySelector('[data-ks-opening-player-upload-btn="1"]');
    const pvFileIn = env.document.querySelector('[data-ks-opening-player-file="1"]');
    const pvUrlIn = env.document.querySelector('[data-ks-opening-player-url="1"]');
    assert.ok(pvCard && pvUploadBtn && pvFileIn && pvUrlIn, '扮演自己模式必须渲染原创主角头像/立绘卡与全套控件');
    assert.equal(pvUploadBtn.tagName, 'BUTTON');
    assert.ok(!pvUploadBtn.hidden && pvUploadBtn.style.display !== 'none', '上传按钮必须可见');
    assert.ok(pvFileIn.hidden === true || pvFileIn.style.display === 'none', '底层 <input type="file"> 必须显式隐藏防 ST 全局样式吞噬');

    let fileClicks = 0;
    pvFileIn.addEventListener('click', () => { fileClicks++; });
    pvUploadBtn.click();
    assert.equal(fileClicks, 1, '点击可见上传按钮必须触发底层文件选择框');

    pvUrlIn.value = 'https://cdn.example.com/my-custom-detective.png';
    pvUrlIn.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(api.getState().draft.playerVisualUrl, 'https://cdn.example.com/my-custom-detective.png');

    // (b) v0.3.4 Plan B: #ks-initial-credits REMOVED (◈ is pure ruler only), wallet total shows ◈ valuation without gacha tickets!
    assert.equal(env.document.getElementById('ks-initial-credits'), null, 'v0.3.4 方案 B: 开局大厅严禁再渲染 #ks-initial-credits 独立信用点输入框');
    const totalWalletEl = env.document.querySelector('[data-ks-wallet-credit-total="1"]');
    assert.ok(totalWalletEl && totalWalletEl.textContent.includes('◈'), '应实时展示初始钱包折算总值 ◈');

    // (c) Custom Initial Equipment: 1 catalog pick + 1 manual __custom__ entry!
    const eqSection = env.document.querySelector('[data-ks-section="custom-equipment"]');
    assert.ok(eqSection, '必须渲染自定义初始装备折叠区 [data-ks-section="custom-equipment"]');
    env.document.getElementById('ks-add-equipment').click();
    const eqCat0 = env.document.querySelector('[data-ks-equip-catalog="0"]');
    assert.ok(eqCat0, '装备行 0 应渲染世界精选下拉框');
    const firstCatalogEq = KS_REGISTRY.worlds['silver-palace'].starterEquipmentCatalog[0];
    eqCat0.value = firstCatalogEq.id;
    eqCat0.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    assert.equal(api.getState().draft.customEquipment[0].name, firstCatalogEq.name);

    env.document.getElementById('ks-add-equipment').click();
    const eqCat1 = env.document.querySelector('[data-ks-equip-catalog="1"]');
    eqCat1.value = '__custom__';
    eqCat1.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const eqName1 = env.document.querySelector('[data-ks-equip-name="1"]');
    eqName1.value = '手工刻纹折光罗盘';
    eqName1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const eqVal1 = env.document.querySelector('[data-ks-equip-value="1"]');
    eqVal1.value = '640';
    eqVal1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));

    // (d) Custom Initial Assets: 1 catalog pick (with periodic income) + 1 manual __custom__ entry!
    const asSection = env.document.querySelector('[data-ks-section="custom-assets"]');
    assert.ok(asSection, '必须渲染初始房产/载具/资产折叠区 [data-ks-section="custom-assets"]');
    env.document.getElementById('ks-add-asset').click();
    const asCat0 = env.document.querySelector('[data-ks-asset-catalog="0"]');
    assert.ok(asCat0, '资产行 0 应渲染世界资产预案下拉框');
    const incomeAsset = KS_REGISTRY.worlds['silver-palace'].starterAssetsCatalog.find(a => a.periodicIncome > 0);
    assert.ok(incomeAsset);
    asCat0.value = incomeAsset.id;
    asCat0.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    env.document.getElementById('ks-add-asset').click();
    const asCat1 = env.document.querySelector('[data-ks-asset-catalog="1"]');
    asCat1.value = '__custom__';
    asCat1.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const asName1 = env.document.querySelector('[data-ks-asset-name="1"]');
    asName1.value = '河岸秘密档案室';
    asName1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const asVal1 = env.document.querySelector('[data-ks-asset-value="1"]');
    asVal1.value = '18000';
    asVal1.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));

    // Save preset & saveMyPersona -> verify round-trip fields!
    const presetRes = api.savePreset('白银资产装备测试档');
    assert.equal(presetRes.ok, true);
    assert.equal(presetRes.preset.draft.customEquipment.length, 2);
    assert.equal(presetRes.preset.draft.customAssets.length, 2);
    assert.equal(presetRes.preset.draft.playerVisualUrl, 'https://cdn.example.com/my-custom-detective.png');

    const personaRes = api.saveMyPersona();
    assert.equal(personaRes.ok, true);
    assert.equal(api.loadMyPersona()?.persona?.playerVisualUrl, 'https://cdn.example.com/my-custom-detective.png');

    // Lock Floor 0 & verify Zod v0.3.1 compliance + zero premature Floor-0 asset payout!
    const promptBeforeLock = api.buildOpeningPromptText();
    assert.ok(promptBeforeLock.includes('手工刻纹折光罗盘'), '开场引导词应涵盖自定义初始装备');
    assert.ok(promptBeforeLock.includes(incomeAsset.name) && promptBeforeLock.includes('河岸秘密档案室'), '开场引导词应涵盖初始资产摘要');

    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    const validated = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.持有.标准信用点, 0, 'v0.3.4 方案 B: 0 楼新开局落盘 /持有/标准信用点 必须恒为 0');
    assert.ok(validated.持有.装备[firstCatalogEq.name], '精选初始装备必须写入 /持有/装备');
    assert.ok(validated.持有.装备['手工刻纹折光罗盘'], '手动自定义初始装备必须写入 /持有/装备');
    assert.ok(validated.持有.资产[incomeAsset.name], '精选经营资产必须写入 /持有/资产');
    assert.ok(validated.持有.资产['河岸秘密档案室'], '手动自定义资产必须写入 /持有/资产');
    assert.equal(
      validated.持有.资产[incomeAsset.name].上次结算时间,
      validated.世界.时间点,
      '锁定开局时所有资产 上次结算时间 必须精确对齐 finalStatData.世界.时间点',
    );
    assert.equal(
      computeDueAssetIncome(validated.持有.资产[incomeAsset.name], validated.世界.时间点).duePeriods,
      0,
      '0 楼刚锁定时经营资产严禁提前触发周期收租',
    );
    assert.ok(
      consoleVisualCalls.some(c => c.charId === '__KS_PLAYER__' && c.url === 'https://cdn.example.com/my-custom-detective.png'),
      '锁定后必须将原创主角自定义立绘同步给 Console __KS_PLAYER__',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
    api.destroy();
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }

  // Verify fresh chat applyLastConfig() & applyMyPersona() restore Stage 3.1 fields cleanly!
  const envFresh = createMockHost({
    firstMes: firstMesHtml,
    userName: '新对话旅人',
    localStorage: sharedLocalStorage,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'stage31-restore-02' },
  });
  try {
    mountHtml(envFresh.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envFresh);
    await flushMicrotasks(6);
    const api2 = envFresh.HOST.__KS_OPENING__;
    const last = api2.applyLastConfig();
    assert.equal(last.ok, true);
    assert.equal(last.draft.playerVisualUrl, 'https://cdn.example.com/my-custom-detective.png');
    assert.equal(last.draft.customEquipment.length, 2);
    assert.equal(last.draft.customAssets.length, 2);
    assert.equal(envFresh.document._innerHtmlWriteCount, 0);
  } finally {
    envFresh.HOST.__KS_OPENING__?.destroy?.();
    envFresh.cleanupAllTimers();
  }
});

test('01_ks_opening.js + 02_ks_console.js (Stage 3.1 Round 2 S31-P1-CUSTOM-PLAYER-VISUAL-LEAK): 主角自定义立绘按 worldId::playerName 作用域严格隔离、不串原著女管理员与他界原创角色', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const customGuUrl = 'https://cdn.example.com/sp-gu-huaian-portrait.png';

  // Shared localStorage across 4 sequential chats!
  const envA = createMockHost({
    firstMes: firstMesHtml,
    userName: '顾怀安',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-scope-chat-A' },
  });
  const sharedLs = envA.HOST.localStorage;

  // Chat A: Silver Palace Self mode 「顾怀安」 sets custom HTTPS portrait & locks!
  try {
    mountHtml(envA.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envA);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(8);

    const openA = envA.HOST.__KS_OPENING__;
    const conA = envA.HOST.__KS_CONSOLE__;
    assert.equal(openA.getPlayerVisualScopeKey('silver-palace', '顾怀安'), 's31-scope-chat-A::silver-palace::顾怀安');

    envA.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    envA.document.querySelector('[data-ks-identity-mode="self"]').click();
    openA.setDraft({ playerName: '顾怀安', playerVisualUrl: customGuUrl });
    const lockA = await openA.lockOpening(null, { autoSend: false });
    assert.equal(lockA.ok, true);
    await flushMicrotasks(6);

    const visA = conA.resolvePlayerVisual();
    assert.equal(visA.source, 'custom', '聊天 A 顾怀安必须解析到自身自定义立绘');
    assert.equal(visA.portraitUrl, customGuUrl);
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.HOST.__KS_OPENING__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // Chat B: Arknights: Endfield Canon mode Female Endministrator -> MUST use official dual-domain portrait + splash crop (ZERO Gu Huaian leak!)
  const envB = createMockHost({
    firstMes: firstMesHtml,
    userName: '管理员',
    localStorage: sharedLs,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-scope-chat-B' },
  });
  try {
    mountHtml(envB.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envB);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envB);
    await flushMicrotasks(8);

    const openB = envB.HOST.__KS_OPENING__;
    const conB = envB.HOST.__KS_CONSOLE__;
    envB.document.querySelector('[data-ks-world-card="arknights-endfield"]').click();
    envB.document.querySelector('[data-ks-identity-mode="canon"]').click();
    envB.document.querySelector('[data-ks-protag-preset="EF-CHAR-ENDMIN-F-001"]').click();
    const lockB = await openB.lockOpening(null, { autoSend: false });
    assert.equal(lockB.ok, true);
    await flushMicrotasks(6);

    const visB = conB.resolvePlayerVisual();
    assert.equal(visB.source, 'canon', 'S31-P1: 聊天 B 扮演终末地女管理员绝不能被聊天 A 自定义立绘劫持，必须走官图');
    assert.equal(visB.hasPortrait, true);
    assert.notEqual(visB.portraitUrl, customGuUrl, '严禁串出聊天 A 顾怀安立绘');
    assert.equal(visB.crop, 'splash', '终末地女管理员官图必须保持 crop === "splash"');
  } finally {
    envB.HOST.__KS_CONSOLE__?.destroy?.();
    envB.HOST.__KS_OPENING__?.destroy?.();
    envB.cleanupAllTimers();
  }

  // Chat C: Mushoku Tensei Self mode 「林川」 WITHOUT custom visual -> MUST fall back to monogram (ZERO Gu Huaian leak!)
  const envC = createMockHost({
    firstMes: firstMesHtml,
    userName: '林川',
    localStorage: sharedLs,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-scope-chat-C' },
  });
  try {
    mountHtml(envC.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envC);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envC);
    await flushMicrotasks(8);

    const openC = envC.HOST.__KS_OPENING__;
    const conC = envC.HOST.__KS_CONSOLE__;
    assert.equal(openC.getState().draft.playerVisualUrl, '', '新聊天开局草稿预览绝不能被他聊全局立绘污染');
    envC.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    envC.document.querySelector('[data-ks-identity-mode="self"]').click();
    openC.setDraft({ playerName: '林川', playerVisualUrl: '' });
    const lockC = await openC.lockOpening(null, { autoSend: false });
    assert.equal(lockC.ok, true);
    await flushMicrotasks(6);

    const visC = conC.resolvePlayerVisual();
    assert.equal(visC.hasPortrait, false, 'S31-P1: 聊天 C 无职原创角色林川未传图时必须回退首字徽章，严禁串出顾怀安立绘');
    assert.notEqual(visC.portraitUrl, customGuUrl);
  } finally {
    envC.HOST.__KS_CONSOLE__?.destroy?.();
    envC.HOST.__KS_OPENING__?.destroy?.();
    envC.cleanupAllTimers();
  }

  // Chat D (Same world + Same player name 「顾怀安」, DIFFERENT chat_id) -> MUST NOT inherit Chat A's custom portrait!
  const envSameNameOtherChat = createMockHost({
    firstMes: firstMesHtml,
    userName: '顾怀安',
    localStorage: sharedLs,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-scope-chat-D-other' },
    initialMvuData: {
      stat_data: {
        元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: true },
        身份: { 姓名: '顾怀安' },
        世界: { 作品ID: 'silver-palace', 大版本: '白银之城', 章节号: 1, 模式: '主线' },
        世界线: { 是否是原著主角: false, 扮演原著主角ID: '' },
      },
    },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envSameNameOtherChat);
    await flushMicrotasks(6);
    const visOther = envSameNameOtherChat.HOST.__KS_CONSOLE__.resolvePlayerVisual();
    assert.equal(visOther.hasPortrait, false, 'v0.3.4 Phase 3: 同世界同名但不同 chatId 的新聊天严禁串用他聊自定义立绘');
  } finally {
    envSameNameOtherChat.HOST.__KS_CONSOLE__?.destroy?.();
    envSameNameOtherChat.cleanupAllTimers();
  }

  // Chat A Revisited (same chat_id 's31-scope-chat-A'): scoped visual MUST still be intact!
  const envBack = createMockHost({
    firstMes: firstMesHtml,
    userName: '顾怀安',
    localStorage: sharedLs,
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-scope-chat-A' },
    initialMvuData: {
      stat_data: {
        元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: true },
        身份: { 姓名: '顾怀安' },
        世界: { 作品ID: 'silver-palace', 大版本: '白银之城', 章节号: 1, 模式: '主线' },
        世界线: { 是否是原著主角: false, 扮演原著主角ID: '' },
      },
    },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envBack);
    await flushMicrotasks(6);
    const visBack = envBack.HOST.__KS_CONSOLE__.resolvePlayerVisual();
    assert.equal(visBack.source, 'custom', '切回白银之城顾怀安时其专属作用域立绘必须完好保留');
    assert.equal(visBack.portraitUrl, customGuUrl);
  } finally {
    envBack.HOST.__KS_CONSOLE__?.destroy?.();
    envBack.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage v0.3.2 任务一): 开局预设库彻底防重名（savePreset 拦截/原地覆盖、renamePreset 冲突拦截/自身微调、importPresets 自动顺延 <=48 字、历史重名兼容）', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '预设测试者',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });

  // 1. Legacy compatibility: pre-seed 2 historical duplicate-named presets -> readPresetStore() MUST NOT silently delete either!
  const STORAGE_PRESETS_KEY = 'kinder-surprise:opening:presets:v1';
  env.HOST.localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify({
    schemaVersion: 1,
    selectedPresetId: 'legacy-dup-1',
    presets: [
      { id: 'legacy-dup-1', name: '历史同名局', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', draft: { worldId: 'silver-palace', playerName: '旧档一' } },
      { id: 'legacy-dup-2', name: '历史同名局', createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z', draft: { worldId: 'mushoku-tensei', playerName: '旧档二' } },
    ],
  }));

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5');

    // Exported pure helpers check
    for (const fnName of ['normalizePresetNameKey', 'findPresetByName', 'makeUniquePresetName']) {
      assert.equal(typeof api[fnName], 'function', `HOST.__KS_OPENING__ 必须导出 ${fnName}()`);
    }
    assert.equal(api.normalizePresetNameKey('  Alpha   Hero  '), 'alpha hero');
    assert.equal(api.normalizePresetNameKey('白银   开局'), '白银 开局');

    const long48 = '超长开局预设名称'.repeat(6); // exact 48 chars
    assert.equal(long48.length, 48);
    const uniqueLong = api.makeUniquePresetName(long48, new Set([long48]), 48);
    assert.ok(uniqueLong.endsWith(' (2)'), `48 字重名应追加 (2) 后缀，实际：${uniqueLong}`);
    assert.ok(uniqueLong.length <= 48, `顺延后名称长度必须严格 <= 48，实际：${uniqueLong.length}`);

    // Historical duplicate presets preserved untouched
    const initialStore = api.listPresets();
    assert.equal(initialStore.presets.length, 2, 'readPresetStore() 严禁静默删除历史存量重名预设');
    assert.deepEqual(initialStore.presets.map(p => p.id), ['legacy-dup-1', 'legacy-dup-2']);

    // 2. savePreset duplicate block (whitespace + ASCII case-insensitive) & explicit allowOverwrite in-place update
    api.setDraft({ worldId: 'silver-palace', playerName: '初版顾怀安', initialMoney: 1800 });
    const s1 = api.savePreset('  Alpha   Run  ');
    assert.equal(s1.ok, true);
    assert.equal(s1.overwritten, false);
    assert.equal(s1.preset.name, 'Alpha Run');
    const origId = s1.preset.id;
    const origCreatedAt = s1.preset.createdAt;
    const countAfterS1 = api.listPresets().presets.length;
    assert.equal(countAfterS1, 3);

    // Colliding saves without allowOverwrite MUST reject with code: 'DUPLICATE_NAME'
    for (const dupInput of ['Alpha Run', '  alpha   run ', 'ALPHA RUN']) {
      const dupRes = api.savePreset(dupInput, { worldId: 'silver-palace', playerName: '不应写入' });
      assert.equal(dupRes.ok, false, `重名保存「${dupInput}」默认必须被拒绝`);
      assert.equal(dupRes.code, 'DUPLICATE_NAME');
      assert.equal(dupRes.existingPresetId, origId);
      assert.equal(dupRes.existingPresetName, 'Alpha Run');
      assert.equal(api.listPresets().presets.length, countAfterS1, '拒绝重名后列表数量必须不变');
    }

    // Explicit { allowOverwrite: true } overwrites in-place keeping id & createdAt and unchanged list length!
    api.setDraft({ worldId: 'arknights-endfield', playerName: '覆盖版管理员', initialMoney: 2600 });
    const ovRes = api.savePreset('  alpha   run ', null, { allowOverwrite: true });
    assert.equal(ovRes.ok, true, '显式 allowOverwrite: true 必须允许原地覆盖');
    assert.equal(ovRes.overwritten, true);
    assert.equal(ovRes.preset.id, origId, '原地覆盖必须保留原 preset.id');
    assert.equal(ovRes.preset.createdAt, origCreatedAt, '原地覆盖必须保留原 preset.createdAt');
    assert.equal(ovRes.preset.draft.playerName, '覆盖版管理员');
    assert.equal(api.listPresets().presets.length, countAfterS1, '原地覆盖后预设列表数量必须严格不变');

    // 3. renamePreset conflict rejection vs self case/whitespace adjustment
    const s2 = api.savePreset('白银调查局');
    assert.equal(s2.ok, true);
    const conflictRen = api.renamePreset(s2.preset.id, 'ALPHA   run');
    assert.equal(conflictRen.ok, false, 'renamePreset 严禁将其他预设重命名为已有预设名');
    assert.equal(conflictRen.code, 'DUPLICATE_NAME');
    assert.equal(conflictRen.existingPresetId, origId);

    const selfRen = api.renamePreset(origId, '  Alpha   RUN  ');
    assert.equal(selfRen.ok, true, 'renamePreset 必须允许对自身做大小写或空格微调');
    assert.equal(selfRen.preset.id, origId);
    assert.equal(selfRen.preset.name, 'Alpha RUN');

    // 4. importPresets deduplicates BOTH against existing store AND intra-batch duplicates, caps <= 48 chars, never overwrites existing!
    const impRes = api.importPresets({
      presets: [
        { name: '白银调查局', draft: { worldId: 'silver-palace', playerName: '导入冲突版' } },
        { name: '批次同名组', draft: { worldId: 'eminence-in-shadow', playerName: '批次一' } },
        { name: '  批次同名组  ', draft: { worldId: 'eminence-in-shadow', playerName: '批次二' } },
        { name: '批次同名组', draft: { worldId: 'eminence-in-shadow', playerName: '批次三' } },
        { name: long48, draft: { worldId: 'mushoku-tensei', playerName: '长名一' } },
        { name: long48, draft: { worldId: 'mushoku-tensei', playerName: '长名二' } },
      ],
    });
    assert.equal(impRes.ok, true, 'importPresets 批量导入必须成功');
    assert.equal(impRes.importedCount, 6);
    assert.equal(impRes.renamedCount, 4, '应精确有 4 条重名导入被自动顺延后缀');
    assert.equal(Array.isArray(impRes.renamedNames) && impRes.renamedNames.length, 4);

    const importedNames = impRes.presets.map(p => p.name);
    assert.equal(importedNames[0], '白银调查局 (2)', '库内已有同名预设时导入必须自动顺延为 (2)');
    assert.equal(importedNames[1], '批次同名组');
    assert.equal(importedNames[2], '批次同名组 (2)', '批次内第 2 个同名预设必须顺延为 (2)');
    assert.equal(importedNames[3], '批次同名组 (3)', '批次内第 3 个同名预设必须顺延为 (3)');
    assert.equal(importedNames[4], long48);
    assert.ok(importedNames[5].endsWith(' (2)') && importedNames[5].length <= 48, `48 字重名导入必须截断基名并保留 (2)，长度 <= 48，实际：${importedNames[5]}`);

    // Verify original '白银调查局' was NOT overwritten by import!
    const storeFinal = api.listPresets();
    const origSilver = storeFinal.presets.find(p => p.id === s2.preset.id);
    assert.ok(origSilver && origSilver.name === '白银调查局');
    assert.notEqual(origSilver.draft.playerName, '导入冲突版', 'importPresets 严禁覆盖原有同名预设');

    // 5. V032-UI-05: Duplicate-preset confirm modal MUST style 「覆盖同名预设」 with amber .ks-opening-btn-warning (NOT .ks-opening-btn-primary)!
    const openingSource = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '01_ks_opening.js'), 'utf8');
    assert.ok(
      /#ks-opening-modal-overlay\s+\.ks-opening-btn-warning\s*\{[^}]*rgba\(146,\s*64,\s*14,\s*0\.88\)[^}]*#fef3c7/is.test(openingSource),
      'V032-UI-05: 01_ks_opening.js 必须声明 #ks-opening-modal-overlay .ks-opening-btn-warning 深琥珀高对比警示按钮样式',
    );
    const saveNewBtn = env.document.getElementById('ks-preset-save-new');
    assert.ok(saveNewBtn, '开局大厅必须渲染 #ks-preset-save-new 保存按钮');
    saveNewBtn.click();
    await flushMicrotasks(4);
    const textModal = env.document.getElementById('ks-opening-modal-overlay');
    assert.ok(textModal, '点击保存应打开输入预设名弹窗 #ks-opening-modal-overlay');
    const nameInput = textModal.querySelector('input');
    assert.ok(nameInput, '预设名输入弹窗应包含 <input>');
    nameInput.value = '白银调查局';
    textModal.querySelector('[data-ks-modal-action="confirm"]').click();
    await flushMicrotasks(6);

    const dupModal = env.document.getElementById('ks-opening-modal-overlay');
    assert.ok(dupModal && dupModal.textContent.includes('已存在同名预设'), '输入已有预设名后必须弹出重名确认弹窗');
    const overwriteBtn = dupModal.querySelector('[data-ks-modal-action="confirm"]');
    const renameBtn = dupModal.querySelector('[data-ks-modal-action="cancel"]');
    assert.ok(overwriteBtn && overwriteBtn.textContent.includes('覆盖同名预设'), '重名确认弹窗主操作按钮文案必须为「覆盖同名预设」');
    assert.equal(
      overwriteBtn.classList.contains('ks-opening-btn-warning'),
      true,
      'V032-UI-05: 「覆盖同名预设」按钮必须挂载 .ks-opening-btn-warning 琥珀警示类',
    );
    assert.equal(
      overwriteBtn.classList.contains('ks-opening-btn-primary'),
      false,
      'V032-UI-05: 「覆盖同名预设」按钮严禁挂载常规青色 .ks-opening-btn-primary',
    );
    assert.ok(renameBtn && renameBtn.textContent.includes('换个新名字'));
    assert.equal(renameBtn.classList.contains('ks-opening-btn-warning'), false, '「换个新名字」安全按钮不得挂载警示类');

    // Click 「换个新名字」 -> reopens input modal with unique (3) suggestion, then cancel cleanly
    renameBtn.click();
    await flushMicrotasks(6);
    const retryModal = env.document.getElementById('ks-opening-modal-overlay');
    const retryInput = retryModal?.querySelector('input');
    assert.ok(retryInput && /白银调查局\s*\(\d+\)/.test(retryInput.value), `点击「换个新名字」必须预填唯一顺延建议名，实际：${retryInput?.value}`);
    retryModal.querySelector('[data-ks-modal-action="cancel"]').click();
    await flushMicrotasks(4);

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('01_ks_opening.js (Stage v0.3.4 方案 B 纯标尺对齐): 移除 #ks-initial-credits、抽卡券不计入初始身家、资产估值实时联动与 0 楼标准信用点恒写 0', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '方案B测试旅人',
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.5', 身份锁定: false } },
    },
  });

  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5');

    // 1. #ks-initial-credits & [data-ks-field="initialCredits"] strictly removed!
    assert.equal(env.document.getElementById('ks-initial-credits'), null, '方案 B: 不得渲染 #ks-initial-credits');
    assert.equal(env.document.querySelector('[data-ks-field="initialCredits"]'), null, '方案 B: 不得渲染 [data-ks-field="initialCredits"]');

    // 2. Cross beacon clearly labeled as 初始抽卡券（跨界信标） & changing 10 -> 99 does NOT change 3,000 ◈ initial net worth!
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    const lobbyText = env.document.body.textContent || '';
    assert.ok(lobbyText.includes('初始抽卡券（跨界信标）'), '方案 B: 跨界信标输入项必须清晰标为「初始抽卡券（跨界信标）」');
    assert.ok(lobbyText.includes('不计入现金与总身家'), '方案 B: 跨界信标必须注明「不计入现金与总身家」');

    const totalEl = env.document.querySelector('[data-ks-wallet-credit-total="1"]');
    assert.ok(totalEl && /3,?000\s*◈/.test(totalEl.textContent), `白银默认 1,500 盎司初始身家应为 3,000 ◈（不含 10 抽卡券），实际：${totalEl?.textContent}`);

    const beaconIn = env.document.querySelector('[data-ks-currency-id="cross_beacon"]');
    assert.ok(beaconIn, '应存在 cross_beacon 抽卡券输入框');
    beaconIn.value = '99';
    beaconIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    assert.ok(/3,?000\s*◈/.test(totalEl.textContent), `将抽卡券改为 99 枚后初始身家仍必须保持 3,000 ◈，实际：${totalEl.textContent}`);

    // 3. Adding a 30,000 Oz custom asset (+60,000 ◈) immediately updates total net worth -> 63,000 ◈!
    env.document.getElementById('ks-add-asset').click();
    const asCat0 = env.document.querySelector('[data-ks-asset-catalog="0"]');
    asCat0.value = '__custom__';
    asCat0.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const asName0 = env.document.querySelector('[data-ks-asset-name="0"]');
    asName0.value = '爵区私宅';
    asName0.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const asVal0 = env.document.querySelector('[data-ks-asset-value="0"]');
    asVal0.value = '30000';
    asVal0.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const totalAfterAsset = env.document.querySelector('[data-ks-wallet-credit-total="1"]')?.textContent || '';
    assert.ok(/63,?000\s*◈/.test(totalAfterAsset), `新增 30,000 盎司资产后初始总身家必须实时联动至 63,000 ◈，实际：${totalAfterAsset}`);

    // 4. Even if legacy draft injected non-zero initialCredits, Floor 0 lock strictly writes 持有.标准信用点 === 0 & prompt omits 标准信用点!
    api.setDraft({ initialCredits: 55.5 });
    const promptText = api.buildOpeningPromptText();
    assert.equal(promptText.includes('标准信用点'), false, '方案 B: 开场引导词不得再提及「标准信用点」独立余额');
    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    const validated = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.持有.标准信用点, 0, '方案 B: 0 楼落盘 持有.标准信用点 必须恒为 0');
    assert.equal(validated.持有.多币种.cross_beacon, 99);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.4 Phase 3 (A 类 P0/P1 永久回归): mvu-bridge 引用计数与串行锁、Zod 估值币种/protectedDesireUntilChapter、终末地 30/30 与白银论坛时间戳、开局 4/4 默认折叠/独立抽卡券卡/原创初识好感上限', async () => {
  // 1. mvu-bridge.js: ref-counted releaseKsMvuHostBridge() + serial FIFO enqueueKsMvuMutation()
  const origGet = () => ({ stat_data: {} });
  const origReplace = async () => {};
  const fakeHost = { Mvu: { getMvuData: origGet, replaceMvuData: origReplace } };
  const b1 = installKsMvuHostBridge(fakeHost);
  const b2 = installKsMvuHostBridge(fakeHost);
  assert.equal(b1, b2, 'idempotent singleton bridge');
  assert.notEqual(fakeHost.Mvu.getMvuData, origGet);
  assert.equal(releaseKsMvuHostBridge(fakeHost), false, '引用计数 2 -> 1 时不得提前卸载 HOST.Mvu 包装');
  assert.notEqual(fakeHost.Mvu.getMvuData, origGet);
  assert.equal(releaseKsMvuHostBridge(fakeHost), true, '引用计数归零时必须自动卸载并还原原始 HOST.Mvu');
  assert.equal(fakeHost.Mvu.getMvuData, origGet);
  assert.equal(fakeHost.Mvu.replaceMvuData, origReplace);

  const execOrder = [];
  const p1 = enqueueKsMvuMutation(async () => {
    await new Promise(r => setTimeout(r, 15));
    execOrder.push('first');
    return 1;
  }, fakeHost);
  const p2 = enqueueKsMvuMutation(async () => {
    execOrder.push('second-throws');
    throw new Error('simulated-failure');
  }, fakeHost);
  const p3 = enqueueKsMvuMutation(async () => {
    execOrder.push('third');
    return 3;
  }, fakeHost);
  assert.equal(await p1, 1);
  await assert.rejects(p2, /simulated-failure/);
  assert.equal(await p3, 3);
  assert.deepEqual(execOrder, ['first', 'second-throws', 'third'], 'enqueueKsMvuMutation 必须严格串行且异常绝不阻塞后续队列');

  // 2. 03_zod_schema.js: 不动产资产条目 optional 估值币种 + dynamic protectedDesireUntilChapter
  const { Schema } = await loadZodSchemaInMock();
  const assetParsed = Schema.parse({
    持有: {
      资产: {
        拉诺亚商铺: { 显示名: '拉诺亚商铺', 估值: 20, 估值币种: 'asura_silver', 状态: '正常营业' },
      },
    },
  });
  assert.equal(assetParsed.持有.资产['拉诺亚商铺'].估值币种, 'asura_silver', 'Zod 不动产资产条目必须保留可选字段 估值币种');

  // v0.3.5 Plan 2: Legacy saves carrying 特殊角色情欲保护 & 保护锁 never lock desire in any chapter
  const mtCh4Desire = Schema.parse({
    世界: { 作品ID: 'mushoku-tensei', 章节号: 4 },
    控制: { 特殊角色情欲保护: true },
    角色状态: {
      'MT-CHAR-RUDEUS-001': { 显示名: '鲁迪乌斯', 当前在场: true, 保护锁: true, 情欲度: 65, 即时状态: { 性爱进行中: true } },
      'MT-CHAR-LUCIE-001': { 显示名: '露西', 当前在场: true, 保护锁: true, 情欲度: 50, 即时状态: { 性爱进行中: true } },
    },
  });
  assert.equal(mtCh4Desire.控制.特殊角色情欲保护, undefined);
  assert.equal(mtCh4Desire.角色状态['MT-CHAR-RUDEUS-001'].情欲度, 65, 'v0.3.5 方案 2: 移除情欲保护锁后 Ch4 保持自然情欲值');
  assert.equal(mtCh4Desire.角色状态['MT-CHAR-LUCIE-001'].情欲度, 50, 'v0.3.5 方案 2: 移除情欲保护锁后旧档不再强制归零');

  // 3. Registry checks: Endfield 44/44 + mutual exclusion, Silver Palace forum timestamps <= 09:00, Mushoku metadata fixes
  const efChars = Object.values(KS_REGISTRY.characters).filter(c => c.worldId === 'arknights-endfield');
  assert.equal(efChars.length, 44, '终末地必须完整注册全部 44 名配对角色');
  for (const newId of [
    'EF-CHAR-ARDASHIR-001',
    'EF-CHAR-NEFARITH-001',
    'EF-CHAR-RUANYI-001',
    'EF-CHAR-ANDRE-001',
    'EF-CHAR-MARTIN-001',
    'EF-CHAR-FIONA-001',
  ]) {
    assert.ok(KS_REGISTRY.characters[newId], `终末地注册表必须包含补登角色 ${newId}`);
  }
  assert.equal(KS_REGISTRY.characters['EF-CHAR-ARDASHIR-001'].openingDisplayName, '耶尔什旅人');
  assert.equal(KS_REGISTRY.characters['EF-CHAR-MARTIN-001'].protectedDesire, undefined, 'v0.3.5 方案 2: 注册表不再含 protectedDesire');
  assert.equal(KS_REGISTRY.characters['EF-CHAR-RUANYI-001'].deadFromChapter, 4);
  assert.equal(KS_REGISTRY.characters['EF-CHAR-ENDMIN-M-001'].defaultPresence, false, '终末地男管理员默认不在场防双绿点冲突');

  const spAllPosts = (KS_REGISTRY.worlds['silver-palace']?.forumBoards || []).flatMap(b => b.starterPosts || []);
  const spPost2 = spAllPosts.find(p => p.id === 'SP-POST-002');
  assert.ok(spPost2, '白银之城 forumBoards 应存在 SP-POST-002');
  assert.equal(String(spPost2.timeLabel || spPost2.time || '').includes('09:05'), false, 'SP-POST-002 严禁再出现未来时间戳 09:05');
  for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
    const boards = KS_REGISTRY.worlds[wid]?.forumBoards || [];
    for (const board of boards) {
      for (const post of (board.starterPosts || [])) {
        for (const item of [post, ...(post.comments || [])]) {
          const hm = String(item.timeLabel || item.time || '').match(/(\d{2}):(\d{2})/);
          if (hm) {
            const mins = Number(hm[1]) * 60 + Number(hm[2]);
            assert.ok(mins <= 9 * 60, `${wid} 预设贴/评论 ${item.id || post.id} 时间 ${hm[0]} 必须 <= 09:00`);
          }
        }
      }
    }
  }
  assert.equal(KS_REGISTRY.characters['MT-CHAR-GHISLAINE-001'].firstVisibleChapter, 2);
  assert.equal(KS_REGISTRY.characters['MT-CHAR-ARIEL-001'].age, 18);
  assert.equal(KS_REGISTRY.characters['MT-CHAR-RUDEUS-001'].protectedDesireUntilChapter, undefined, 'v0.3.5 方案 2: 注册表不再含 protectedDesireUntilChapter');

  // 4. 01_ks_opening.js Phase 3: 4/4 dep-bar collapsed by default, independent #ks-opening-gacha-card, self-mode affection cap <=25 / trust <=30, Endfield F/M mutex!
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '原创测试者',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-p3-opening-test' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;

    const depBar = env.document.getElementById('ks-opening-dep-bar');
    const depPill = env.document.querySelector('.ks-opening-dep-pill');
    assert.ok(depBar && depBar.hidden === true, 'Phase 3 A-1: 4/4 自检全通过时 #ks-opening-dep-bar 必须默认折叠 (hidden=true)');
    assert.ok(depPill && depPill.textContent.includes('4/4'), '顶栏应渲染可点击的 4/4 环境就绪胶囊');

    const gachaCard = env.document.getElementById('ks-opening-gacha-card');
    assert.ok(gachaCard && gachaCard.textContent.includes('跨界信标'), 'Phase 3 A-2: 必须渲染独立抽卡券卡片 #ks-opening-gacha-card');

    // Original protagonist (self mode) in Silver Palace Ch1 -> non-family starter companion affection <= 25 & trust <= 30
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    env.document.querySelector('[data-ks-identity-mode="self"]').click();
    const lockSelf = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockSelf.ok, true);
    const statSelf = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    for (const [cid, rec] of Object.entries(statSelf.角色状态 || {})) {
      if (rec && typeof rec === 'object') {
        assert.ok(Number(rec.好感度) <= 25, `原创主角初识同行角色 ${cid} 好感度应 <= 25，实际：${rec.好感度}`);
        assert.ok(Number(rec.信任度) <= 30, `原创主角初识同行角色 ${cid} 信任度应 <= 30，实际：${rec.信任度}`);
      }
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.4 Round 3 (Shift-Left 永久回归): 01 窄屏 <=520px 顶栏防裁字/去复选框双折线/精描档案上限、03 动态 protectedDesireUntilChapter 优先解锁与永久锁牢、白银委托板落石帮与千分位', async () => {
  // 1. 01_ks_opening.js Round 3 CSS & copy guards (R2-A-1 & R2-A-2)
  const openingSource = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '01_ks_opening.js'), 'utf8');
  const media520Match = openingSource.match(/@media\s*\(max-width\s*:\s*520px\)\s*\{([\s\S]*?)\n\}/i);
  assert.ok(media520Match, 'R2-A-1: 01_ks_opening.js 必须声明 @media (max-width: 520px) 窄屏换行块防止 390px/360px 裁断主标题');
  const css520 = media520Match[1];
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-header-top\s*\{[^}]*flex-wrap\s*:\s*wrap/is.test(css520),
    'R2-A-1: <=520px 顶栏 .ks-opening-header-top 必须启用 flex-wrap: wrap',
  );
  assert.ok(
    /#ks-opening-root\s+\.ks-opening-title-group\s*\{[^}]*flex\s*:\s*1\s+0\s+100%[^}]*overflow\s*:\s*visible/is.test(css520),
    'R2-A-1: <=520px .ks-opening-title-group 必须独占首行 (flex: 1 0 100%; overflow: visible) 完整展示「多世界开局大厅」',
  );
  assert.ok(
    /#ks-opening-root\s+input\[type="checkbox"\]::before,\s*#ks-opening-root\s+input\[type="checkbox"\]:checked::before\s*\{[^}]*content\s*:\s*none\s*!important[^}]*display\s*:\s*none\s*!important/is.test(openingSource),
    'R2-A-2: 自定义暗色复选框必须屏蔽 ::before 与 :checked::before 根除双折线 W 杂影',
  );
  assert.equal(openingSource.includes('详设上限'), false, 'R2-A-2: 06 摘要文案不得残存内部词「详设上限」');
  assert.ok(openingSource.includes('精描档案上限'), 'R2-A-2: 06 摘要文案应使用玩家语言「精描档案上限」');

  // Verify mounted runtime lobby badge text & injected style
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: 'Round3检验者',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-r3-opening' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const rootText = env.document.getElementById('ks-opening-root')?.textContent || '';
    assert.ok(rootText.includes('精描档案上限'), 'R2-A-2: 挂载后的开局大厅 06 摘要应展示「精描档案上限」');
    assert.equal(rootText.includes('详设上限'), false, 'R2-A-2: 挂载后的开局大厅不得展示「详设上限」');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 2. 03_zod_schema.js v0.3.5 Plan 2: Legacy saves carrying stale 保护锁:true & 特殊角色情欲保护:true strip cleanly & stay unlocked!
  const { Schema } = await loadZodSchemaInMock();
  const staleLegacy = Schema.parse({
    世界: { 作品ID: 'mushoku-tensei', 章节号: 4, 模式: '主线' },
    控制: { 特殊角色情欲保护: true, 自由模式: false },
    角色状态: {
      'MT-CHAR-SYLPHY-001': { 显示名: '希露菲叶特', 当前在场: true, 保护锁: true, 情欲度: 60 },
      'MT-CHAR-LUCIE-001': { 显示名: '露西', 当前在场: true, 保护锁: true, 情欲度: 50 },
      'EF-CHAR-MARTIN-001': { 显示名: '马丁', 当前在场: true, 保护锁: true, 情欲度: 50 },
      'CUSTOM-CHAR-WARD-001': { 显示名: '自建角色', 当前在场: true, 保护锁: true, 情欲度: 45 },
    },
  });
  assert.equal(staleLegacy.控制.特殊角色情欲保护, undefined, '方案 2: 旧存档 特殊角色情欲保护 必须静默剥离');
  for (const [cid, expectedDesire] of [
    ['MT-CHAR-SYLPHY-001', 60],
    ['MT-CHAR-LUCIE-001', 50],
    ['EF-CHAR-MARTIN-001', 50],
    ['CUSTOM-CHAR-WARD-001', 45],
  ]) {
    assert.equal(staleLegacy.角色状态[cid].保护锁, undefined, `方案 2: ${cid} 旧 保护锁 键必须静默剥离`);
    assert.equal(staleLegacy.角色状态[cid].情欲度, expectedDesire, `方案 2: ${cid} 情欲度应自然保留`);
  }

  // 3. silver-palace.mjs R2-A-P2-3: Stonefall Syndicate -> 落石帮 & thousands separators on bounty rewards
  const spBounties = KS_REGISTRY.worlds['silver-palace']?.bountyPools || [];
  const bnt3 = spBounties.find(b => b.id === 'SP-BNT-003');
  assert.ok(bnt3, '白银委托池应存在 SP-BNT-003');
  assert.ok(String(bnt3.description || '').includes('落石帮'), 'R2-A-P2-3: SP-BNT-003 必须译为「落石帮」');
  for (const b of spBounties) {
    assert.equal(
      /Stonefall\s+Syndicate/i.test(`${b.title || ''} ${b.description || ''} ${b.issuer || ''}`),
      false,
      `R2-A-P2-3: 白银委托 ${b.id} 严禁残存未译英文「Stonefall Syndicate」`,
    );
  }
  const bntById = Object.fromEntries(spBounties.map(b => [b.id, b]));
  assert.ok(String(bntById['SP-BNT-002']?.reward || '').includes('2,000 证券'), `SP-BNT-002 赏金应含千分位 2,000 证券，实际：${bntById['SP-BNT-002']?.reward}`);
  assert.ok(String(bntById['SP-BNT-005']?.reward || '').includes('1,350 盎司'), `SP-BNT-005 赏金应含千分位 1,350 盎司，实际：${bntById['SP-BNT-005']?.reward}`);
  assert.ok(String(bntById['SP-BNT-006']?.reward || '').includes('1,200 盎司'), `SP-BNT-006 赏金应含千分位 1,200 盎司，实际：${bntById['SP-BNT-006']?.reward}`);
});

test('Stage v0.3.5 (Shift-Left 永久回归): 方案 2 全域情欲保护锁清零（注册表/开局/Zod/0004）与 B2-02 默认自建共存模式', async () => {
  // 1. Plan 2: ZERO protectedDesire / protectedDesireUntilChapter across ALL 149 registered characters!
  const allChars = Object.values(KS_REGISTRY.characters);
  assert.equal(allChars.length, 149, '四世界注册表应包含 149 名角色');
  for (const c of allChars) {
    assert.equal(Object.prototype.hasOwnProperty.call(c, 'protectedDesire'), false, `方案 2: 角色 ${c.id} 严禁残存 protectedDesire`);
    assert.equal(Object.prototype.hasOwnProperty.call(c, 'protectedDesireUntilChapter'), false, `方案 2: 角色 ${c.id} 严禁残存 protectedDesireUntilChapter`);
  }

  // 2. 0004 [InitVar]: v0.4.5, default 存在且不顶替, 排除角色ID列表, ZERO 特殊角色情欲保护!
  const initVarMd = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'core', 'variables', '0004_id4_世界初始设定.md'),
    'utf8',
  );
  assert.equal(initVarMd.includes('特殊角色情欲保护'), false, '方案 2: 0004 [InitVar] 严禁残存 特殊角色情欲保护');
  assert.ok(/卡版本\s*:\s*['"]?0\.4\.5['"]?/.test(initVarMd), '0004 [InitVar] 卡版本必须为 0.4.5');
  assert.ok(/原著主角处理模式\s*:\s*存在且不顶替/.test(initVarMd), 'B2-02: 0004 [InitVar] 默认原著主角处理模式应为 存在且不顶替');
  assert.ok(initVarMd.includes('排除角色ID列表') && initVarMd.includes('排除后主线交接策略'), 'B1-01: 0004 [InitVar] 应包含排除角色列表与交接策略字段');

  // 3. 01_ks_opening.js Plan 2 + B2-02 (Default Self + Coexist, Reset keeps Coexist, Legacy preset with specialDesireProtection imports silently!)
  const openingSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '01_ks_opening.js'), 'utf8');
  for (const banned of ['ks-protection-switch', 'specialDesireProtection', 'protectedDesire', '特殊角色情欲保护', '情欲保护开', '情欲保护关']) {
    assert.equal(openingSrc.includes(banned), false, `方案 2: 01_ks_opening.js 源码严禁残存「${banned}」`);
  }

  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '共存旅人',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-b2-02-default-coexist' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5');

    // Plan 2 DOM checks
    assert.equal(env.document.getElementById('ks-protection-switch'), null, '方案 2: 开局大厅严禁渲染 #ks-protection-switch');
    assert.equal(env.document.querySelector('[data-ks-field="specialDesireProtection"]'), null, '方案 2: 开局大厅严禁渲染 specialDesireProtection 控件');
    const lobbyText = env.document.getElementById('ks-opening-root')?.textContent || '';
    assert.equal(/特殊角色情欲保护|情欲保护开|情欲保护关/.test(lobbyText), false, '方案 2: 开局大厅全文严禁出现情欲保护文案');

    // B2-02 Default identity = self + coexist ('存在且不顶替' / all canon dispositions === 'keep')
    const initDraft = api.getState().draft;
    assert.equal(initDraft.identityMode, 'self', 'B2-02: 默认身份模式必须为自建原创 (self)');
    assert.equal(initDraft.protagonistMode, '存在且不顶替', 'B2-02: 默认原著主角处理模式必须为「存在且不顶替」(与原著主角共存)');
    for (const [cid, disp] of Object.entries(initDraft.protagonistDispositions || {})) {
      assert.equal(disp, 'keep', `B2-02: 默认开局原著主角 ${cid} 去留必须为 keep (照常存在)，实际：${disp}`);
    }
    assert.ok(lobbyText.includes('共存'), 'B2-02: 顶栏/身份摘要应直观展示「共存」状态');
    const promptDefault = api.buildOpeningPromptText();
    assert.ok(promptDefault.includes('照常存在'), `B2-02: 默认开场引导词应体现原著主角照常存在共存，实际：${promptDefault}`);

    // Legacy draft carrying specialDesireProtection: true is silently ignored; Reset restores coexist!
    api.setDraft({ specialDesireProtection: true, protagonistMode: '存在且顶替' });
    env.document.getElementById('ks-opening-reset').click();
    await flushMicrotasks(2);
    env.document.querySelector('#ks-opening-modal-overlay [data-ks-modal-action="confirm"]').click();
    await flushMicrotasks(4);
    assert.equal(api.getState().draft.protagonistMode, '存在且不顶替', 'B2-02: 点击重置配置后默认仍必须恢复「存在且不顶替」(与原著主角共存)');

    // Lock Floor 0 -> Zod valid, 世界线.原著主角处理模式 === '存在且不顶替', ZERO 特殊角色情欲保护 / 保护锁!
    const lockRes = await api.lockOpening(null, { autoSend: false });
    assert.equal(lockRes.ok, true);
    const rawStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(Object.prototype.hasOwnProperty.call(rawStat.控制 || {}, '特殊角色情欲保护'), false, '方案 2: 0 楼落盘严禁写入 控制.特殊角色情欲保护');
    for (const [cid, rec] of Object.entries(rawStat.角色状态 || {})) {
      assert.equal(Object.prototype.hasOwnProperty.call(rec || {}, '保护锁'), false, `方案 2: 0 楼落盘角色 ${cid} 严禁写入 保护锁`);
    }
    const validated = Schema.parse(rawStat);
    assert.equal(validated.元数据.卡版本, '0.4.5');
    assert.equal(validated.世界线.原著主角处理模式, '存在且不顶替', 'B2-02: 0 楼落盘默认应写入 世界线.原著主角处理模式 === 存在且不顶替');
    assert.deepEqual([...validated.世界线.排除角色ID列表], []);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.5 Round 2 (Shift-Left 永久回归): A-P1-02 Zod/0012 空态默认共存与共同推进 + #813 W-P2-01 0501 零情欲保护残留', async () => {
  // 1. A-P1-02: Zod Schema.parse({}) & Schema.parse({ 世界线: {} }) default to '存在且不顶替' + '原著主角与玩家共同推进' (with & without KS_REGISTRY)
  for (const mountRegistry of [true, false]) {
    const { Schema } = await loadZodSchemaInMock({ mountRegistry });
    for (const input of [{}, { 世界线: {} }]) {
      const parsed = Schema.parse(input);
      assert.equal(
        parsed.世界线.原著主角处理模式,
        '存在且不顶替',
        `A-P1-02 (mountRegistry=${mountRegistry}): Zod 默认 世界线.原著主角处理模式 必须为「存在且不顶替」`,
      );
      assert.equal(
        parsed.世界线.关键事件承担者,
        '原著主角与玩家共同推进',
        `A-P1-02 (mountRegistry=${mountRegistry}): Zod 默认 世界线.关键事件承担者 必须为「原著主角与玩家共同推进」`,
      );
    }
    const explicit = Schema.parse({ 世界线: { 原著主角处理模式: '存在且顶替', 关键事件承担者: '玩家' } });
    assert.equal(explicit.世界线.原著主角处理模式, '存在且顶替', '显式覆写「存在且顶替」应正常保留');
    assert.equal(explicit.世界线.关键事件承担者, '玩家', '显式覆写「玩家」应正常保留');
  }

  // 2. A-P1-02: 0012_id12_世界观与角色行为规则.md empty 世界线 falls back to '存在且不顶替' (and 是否是原著主角:true -> '扮演原著主角')!
  const rule0012 = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'core', 'plot', '0012_id12_世界观与角色行为规则.md'),
    'utf8',
  );
  const renderEjs = (template, ctx) => {
    const code = ['let __out = "";'];
    const re = /<%([_=-]?)([\s\S]*?)([_-]?)%>/g;
    let last = 0;
    let m;
    while ((m = re.exec(template)) !== null) {
      if (m.index > last) code.push(`__out += ${JSON.stringify(template.slice(last, m.index))};`);
      if (m[1] === '-' || m[1] === '=') code.push(`__out += String((${m[2].trim().replace(/;+\s*$/, '')}) ?? "");`);
      else code.push(m[2]);
      last = re.lastIndex;
    }
    if (last < template.length) code.push(`__out += ${JSON.stringify(template.slice(last))};`);
    code.push('return __out;');
    // eslint-disable-next-line no-new-func
    return new Function(...Object.keys(ctx), `'use strict';\n${code.join('\n')}`)(...Object.values(ctx));
  };
  const out0012Empty = renderEjs(rule0012, { ksReadStatData: () => ({ 世界线: {} }) });
  assert.ok(out0012Empty.includes('存在且不顶替'), `A-P1-02: 0012 空世界线必须回退「存在且不顶替」，实际：${out0012Empty.slice(0, 300)}`);
  assert.equal(out0012Empty.includes('当前原著主角处理模式：存在且顶替'), false);

  const out0012Canon = renderEjs(rule0012, { ksReadStatData: () => ({ 世界线: { 是否是原著主角: true } }) });
  assert.ok(out0012Canon.includes('扮演原著主角'), 'A-P1-02: 0012 在 是否是原著主角===true 且模式缺省时应正常回退「扮演原著主角」');

  // 3. #813 W-P2-01: 0501_id501_MT-C02_第2章_罗亚城与转移事件前夜.md has ZERO 情欲保护 / 保护锁 remnants!
  const ch0501 = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'mushoku-tensei', 'chapters', '0501_id501_MT-C02_第2章_罗亚城与转移事件前夜.md'),
    'utf8',
  );
  assert.equal(/情欲保护|保护锁/.test(ch0501), false, '#813 W-P2-01: 0501 严禁残存「情欲保护」或「保护锁」旧措辞');
});

test('Stage v0.3.6/v0.3.7 (Shift-Left 永久回归): 头像/立绘分家注册表（雾宁/厄什栗/灰姑娘高清双端与主角继承）、01 开局小头像与扮演雾宁立绘预览及 Ch2 防剧透拦截灰姑娘高幕图', async () => {
  const spPortraits = KS_MEDIA_URLS['silver-palace'].portraits;
  const spWide = KS_MEDIA_URLS['silver-palace'].portraitsWide;
  const muninHdV = spPortraits['hd-sp_munin-v.webp'];
  const muninHdH = spWide['hd-sp_munin-h.webp'];
  const ashleyHdV = spPortraits['hd-sp_ashley-v.webp'];
  const ashleyHdH = spWide['hd-sp_ashley-h.webp'];
  const cindHdV = spPortraits['hd-sp_cinderella-v.webp'];
  const cindHdH = spWide['hd-sp_cinderella-h.webp'];
  const cindOfficialAvt = spPortraits['03-cinderella-ashley.webp'];

  // 1. Registry avatar/portrait split, dual-HD wide URLs & protagonist inheritance
  const munin = KS_REGISTRY.characters['SP-CHAR-MUNIN-001'];
  const cind = KS_REGISTRY.characters['SP-CHAR-CINDERELLA-001'];
  assert.ok(munin && cind, '白银注册表必须包含雾宁与灰姑娘');
  assert.ok(munin.avatarUrl && munin.portraitUrl, '雾宁必须同时配置 avatarUrl 与 portraitUrl');
  assert.notEqual(munin.avatarUrl, munin.portraitUrl, 'v0.3.7: SP-CHAR-MUNIN-001 avatarUrl 与 portraitUrl 必须分家');
  assert.equal(munin.portraitUrl, muninHdV, `雾宁竖版立绘应指向 hd-sp_munin-v.webp，实际：${munin.portraitUrl}`);
  assert.equal(munin.portraitWideUrl, muninHdH, `雾宁横版立绘应指向 hd-sp_munin-h.webp，实际：${munin.portraitWideUrl}`);
  assert.equal(munin.portraitKind, 'standing', '雾宁 portraitKind 必须为 standing');

  assert.ok(cind.avatarUrl && cind.portraitUrl, '厄什栗/灰姑娘必须同时配置 avatarUrl 与 portraitUrl');
  assert.equal(cind.avatarUrl, ashleyHdV, 'v0.3.7: 厄什栗表层默认 avatarUrl 必须指向全新蓝发紫瞳 hd-sp_ashley-v.webp（严防火焰头像剧透）');
  assert.equal(cind.portraitUrl, ashleyHdV, 'v0.3.7: 厄什栗表层默认 portraitUrl 必须指向 hd-sp_ashley-v.webp');
  assert.equal(cind.portraitWideUrl, ashleyHdH, 'v0.3.7: 厄什栗表层默认 portraitWideUrl 必须指向 hd-sp_ashley-h.webp');
  assert.equal(cind.portraitKind, 'standing', 'SP-CHAR-CINDERELLA-001 portraitKind 必须为 standing');
  assert.equal(cind.formPortraits?.['厄什栗'], ashleyHdV, '厄什栗形态竖版立绘必须指向 hd-sp_ashley-v.webp');
  assert.equal(cind.formPortraits?.['灰姑娘'], cindHdV, '灰姑娘形态竖版立绘必须指向 hd-sp_cinderella-v.webp');
  assert.equal(cind.formPortraitsWide?.['厄什栗'], ashleyHdH, '厄什栗形态横版立绘必须指向 hd-sp_ashley-h.webp');
  assert.equal(cind.formPortraitsWide?.['灰姑娘'], cindHdH, '灰姑娘形态横版立绘必须指向 hd-sp_cinderella-h.webp');
  assert.equal(cind.formAvatars?.['灰姑娘'], cindOfficialAvt, '灰姑娘解锁态头像必须保留 03-cinderella-ashley.webp（零孤儿）');
  assert.notEqual(cind.formPortraits['厄什栗'], cind.formPortraits['灰姑娘'], '厄什栗与灰姑娘双形态立绘必须不同');

  const muninProtag = (KS_REGISTRY.worlds['silver-palace']?.protagonists || []).find(p => p.charId === 'SP-CHAR-MUNIN-001');
  assert.ok(muninProtag, '白银主角预设应存在关联 SP-CHAR-MUNIN-001 的扮演雾宁条目');
  assert.equal(muninProtag.avatarUrl, munin.avatarUrl, '扮演雾宁主角预设必须自动继承雾宁 avatarUrl');
  assert.equal(muninProtag.portraitUrl, munin.portraitUrl, '扮演雾宁主角预设必须自动继承雾宁 portraitUrl');
  assert.equal(muninProtag.portraitWideUrl, munin.portraitWideUrl, '扮演雾宁主角预设必须自动继承雾宁 portraitWideUrl');
  assert.equal(muninProtag.portraitKind, 'standing', '扮演雾宁主角预设必须自动继承 portraitKind === standing');

  // 2. 01_ks_opening.js runtime: Canon Munin portrait preview uses hd-sp_munin-v.webp, Ch2 NEVER exposes Cinderella HD/avatar!
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '视觉分家测试',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v037-opening-split' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(api.version, '0.4.5');

    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    const chSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel.value = '2';
    chSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    // Canon protagonist mode -> Munin preview card shows full standing portraitUrl!
    env.document.querySelector('[data-ks-identity-mode="canon"]').click();
    env.document.querySelector('[data-ks-protag-preset="SP-CHAR-MUNIN-001"]').click();
    await flushMicrotasks(2);
    const previewImg = env.document.querySelector('[data-ks-canon-portrait-img]');
    assert.ok(previewImg, 'v0.3.7: 扮演原著主角模式必须渲染完整立绘预览图 [data-ks-canon-portrait-img]');
    assert.equal(String(previewImg.src || ''), muninHdV, `扮演雾宁立绘预览应指向 hd-sp_munin-v.webp，实际：${previewImg.src}`);

    // Ch2 Mainline spoiler guard: ZERO Cinderella vertical/wide/flame avatar anywhere in Opening Lobby DOM!
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    await flushMicrotasks(2);
    const allImgs = env.document.querySelectorAll('#ks-opening-root img');
    assert.ok(allImgs.length >= 2, '开局大厅应渲染角色图片');
    for (const img of allImgs) {
      const src = String(img.src || '');
      assert.notEqual(src, cindHdV, `v0.3.7 防剧透: 白银 Ch2 开局大厅严禁暴露灰姑娘竖版立绘，命中：${src}`);
      assert.notEqual(src, cindHdH, `v0.3.7 防剧透: 白银 Ch2 开局大厅严禁暴露灰姑娘横版立绘，命中：${src}`);
      assert.notEqual(src, cindOfficialAvt, `v0.3.7 防剧透: 白银 Ch2 开局大厅严禁暴露火焰灰姑娘头像，命中：${src}`);
    }
    const cindCardImg = env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"] img');
    assert.ok(cindCardImg, '白银 Ch2 同伴卡应渲染厄什栗小头像');
    assert.equal(
      String(cindCardImg.src || ''),
      ashleyHdV,
      `R2-P1-03 / v0.3.7: 白银 Ch2 掩码态厄什栗同伴小头像必须使用蓝发 hd-sp_ashley-v.webp 防剧透，实际：${cindCardImg.src}`,
    );
    assert.equal(cindCardImg.getAttribute('data-ks-crop'), 'fullbody', 'R2-P1-03: 竖版立绘小头像必须设置 data-ks-crop="fullbody" 聚焦面部特写');

    // Free Mode switching Cinderella form -> switches avatar to 03-cinderella-ashley.webp (headshot)
    env.document.querySelector('[data-ks-play-mode="free"]').click();
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    const cindFreeToggle = env.document.querySelector('[data-ks-companion-toggle="SP-CHAR-CINDERELLA-001"]');
    if (cindFreeToggle && !cindFreeToggle.checked) cindFreeToggle.click();
    const cindFormSel = env.document.querySelector('[data-ks-companion-form="SP-CHAR-CINDERELLA-001"]');
    if (cindFormSel) {
      cindFormSel.value = '灰姑娘';
      cindFormSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
      const cindFreeImg = env.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"] img');
      assert.equal(String(cindFreeImg?.src || ''), cindOfficialAvt, `自由态切换灰姑娘后小头像应切为 03-cinderella-ashley.webp，实际：${cindFreeImg?.src}`);
      assert.notEqual(cindFreeImg?.getAttribute('data-ks-crop'), 'fullbody', '切换为 600x600 独立头像后应恢复 headshot 裁切');
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.7 (Shift-Left 永久回归): getCharacterWidePortraitUrl 精确/别名/防跨形态泄漏 + 四世界双端高清/多形态/7位NO_AVATAR补全与开局大厅防剧透裁切', async () => {
  const snapshot = getCompiledRegistrySnapshot();
  const spP = KS_MEDIA_URLS['silver-palace'].portraits;
  const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
  const eisP = KS_MEDIA_URLS['eminence-in-shadow'].portraits;
  const eisW = KS_MEDIA_URLS['eminence-in-shadow'].portraitsWide;
  const efP = KS_MEDIA_URLS['arknights-endfield'].portraits;
  const efW = KS_MEDIA_URLS['arknights-endfield'].portraitsWide;
  const mtP = KS_MEDIA_URLS['mushoku-tensei'].portraits;
  const mtW = KS_MEDIA_URLS['mushoku-tensei'].portraitsWide;

  // 1. getCharacterWidePortraitUrl: exact match, normalized/alias match, default, single-art fallback '', cross-form anti-leak
  assert.equal(getCharacterWidePortraitUrl('SP-CHAR-MUNIN-001', '', snapshot), spW['hd-sp_munin-h.webp']);
  assert.equal(getCharacterWidePortraitUrl('SP-CHAR-CINDERELLA-001', '厄什栗', snapshot), spW['hd-sp_ashley-h.webp']);
  assert.equal(getCharacterWidePortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘', snapshot), spW['hd-sp_cinderella-h.webp']);
  assert.equal(getCharacterWidePortraitUrl('EIS-CHAR-ROSE-001', '编号666', snapshot), eisW['hd-eis_rose_666-h.webp']);
  assert.equal(getCharacterWidePortraitUrl('EIS-CHAR-ROSE-001', '编号 666', snapshot), eisW['hd-eis_rose_666-h.webp'], '别名空格规范化必须命中编号666横版');
  assert.equal(getCharacterWidePortraitUrl('EIS-CHAR-ROSE-001', '萝丝奥里亚纳', snapshot), eisW['hd-eis_rose-h.webp'], '去中间点别名必须命中萝丝·奥里亚纳横版');
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-SYLPHY-001', '菲兹学长', snapshot), mtW['hd-mt_sylphiette_fitz-h.webp']);
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-SYLPHY-001', '菲兹', snapshot), mtW['hd-mt_sylphiette_fitz-h.webp'], '短别名「菲兹」必须命中菲兹学长横版');
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-SYLPHY-001', '婚后', snapshot), mtW['hd-mt_sylphiette_married-h.webp']);

  // Single-art / male characters MUST return ''
  for (const maleId of ['SP-CHAR-HUGIN-001', 'SP-CHAR-REX-001', 'MT-CHAR-RUDEUS-001', 'EIS-CHAR-CID-001', 'EF-CHAR-ENDMIN-M-001']) {
    assert.equal(getCharacterWidePortraitUrl(maleId, '', snapshot), '', `男角色/单图角色 ${maleId} 必须返回空字符串`);
  }

  // Each form must use its own art. Only child Sylphy has a new wide portrait. Silent Zenith still has none.
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-SYLPHY-001', '幼年', snapshot), mtW['hd-mt_sylphiette-h.webp'], '防跨形态泄漏：幼年绿发希露菲只用幼年横版');
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-SYLPHY-001', '', snapshot), mtW['hd-mt_sylphiette_fitz-h.webp'], '空形态名走 defaultForm("菲兹学长") 命中菲兹横版（Ch1-3 防剧透由 defaultFormByChapter 强制传入 "幼年"）');
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-ZENITH-001', '静默期', snapshot), '', '防跨形态泄漏：静默期塞妮丝必须返回空横版');
  assert.equal(getCharacterWidePortraitUrl('MT-CHAR-ZENITH-001', '常态', snapshot), mtW['hd-mt_zenith-h.webp'], '常态塞妮丝必须返回常态横版 CG');

  // Unsafe URL in synthetic registry MUST be rejected
  const unsafeReg = { characters: { 'X-BAD': { portraitWideUrl: 'javascript:alert(1)' } } };
  assert.equal(getCharacterWidePortraitUrl('X-BAD', '', unsafeReg), '', '非法协议 portraitWideUrl 必须被拒绝并返回空串');

  // 2. All 4 worlds: NO_AVATAR upgrades (7 female characters) & multi-form dual-HD contracts
  const noAvatarChecks = [
    ['SP-CHAR-AUGURIA-001', spP['hd-sp_auguria_iii-v.webp'], spW['hd-sp_auguria_iii-h.webp']],
    ['SP-CHAR-FELIANA-001', spP['hd-sp_feliana-v.webp'], spW['hd-sp_feliana-h.webp']],
    ['EIS-CHAR-NU-001', eisP['hd-eis_nu-v.webp'], eisW['hd-eis_nu-h.webp']],
    ['EIS-CHAR-LAMBDA-001', eisP['hd-eis_lambda-v.webp'], eisW['hd-eis_lambda-h.webp']],
    ['EIS-CHAR-CHRISTINA-001', eisP['hd-eis_christina-v.webp'], eisW['hd-eis_christina-h.webp']],
    ['EF-CHAR-NEFARITH-001', efP['hd-ef_nefarith-v.webp'], efW['hd-ef_nefarith-h.webp']],
    ['EF-CHAR-FIONA-001', efP['hd-ef_fiona-v.webp'], efW['hd-ef_fiona-h.webp']],
  ];
  for (const [cid, expV, expH] of noAvatarChecks) {
    const ch = snapshot.characters[cid];
    assert.ok(ch, `缺少新补全角色 ${cid}`);
    assert.equal(ch.avatarUrl, expV, `${cid} 补全 avatarUrl 必须指向竖版高清图`);
    assert.equal(ch.portraitUrl, expV, `${cid} portraitUrl 必须指向竖版高清图`);
    assert.equal(ch.portraitWideUrl, expH, `${cid} portraitWideUrl 必须指向横版高清 CG`);
    assert.equal(ch.avatarCrop, 'fullbody', `${cid} 补全竖版头像必须声明 avatarCrop="fullbody"`);
    assert.equal(ch.portraitKind, 'standing', `${cid} portraitKind 必须为 standing`);
  }

  // EIS 5 surface/Shadow Garden dual-identity pairs strictly isolated across avatar/portrait/wide
  const eisPairs = [
    ['EIS-CHAR-BETA-001', '贝塔', '夏目香织', eisP['hd-eis_beta-v.webp'], eisW['hd-eis_beta-h.webp'], eisP['hd-eis_beta_natsume-v.webp'], eisW['hd-eis_beta_natsume-h.webp']],
    ['EIS-CHAR-GAMMA-001', '伽玛', '露娜', eisP['hd-eis_gamma-v.webp'], eisW['hd-eis_gamma-h.webp'], eisP['hd-eis_gamma_luna-v.webp'], eisW['hd-eis_gamma_luna-h.webp']],
    ['EIS-CHAR-EPSILON-001', '伊普西隆', '希龙', eisP['hd-eis_epsilon-v.webp'], eisW['hd-eis_epsilon-h.webp'], eisP['hd-eis_epsilon_shiron-v.webp'], eisW['hd-eis_epsilon_shiron-h.webp']],
    ['EIS-CHAR-ROSE-001', '萝丝·奥里亚纳', '编号666', eisP['hd-eis_rose-v.webp'], eisW['hd-eis_rose-h.webp'], eisP['hd-eis_rose_666-v.webp'], eisW['hd-eis_rose_666-h.webp']],
    ['EIS-CHAR-AKANE-001', '西野茜', '编号712', eisP['hd-eis_akane-v.webp'], eisW['hd-eis_akane-h.webp'], eisP['hd-eis_akane_712-v.webp'], eisW['hd-eis_akane_712-h.webp']],
  ];
  for (const [cid, fA, fB, vA, hA, vB, hB] of eisPairs) {
    const ch = snapshot.characters[cid];
    assert.equal(ch.formPortraits?.[fA], vA, `${cid}[${fA}] 竖版不匹配`);
    assert.equal(ch.formPortraitsWide?.[fA], hA, `${cid}[${fA}] 横版不匹配`);
    assert.equal(ch.formPortraits?.[fB], vB, `${cid}[${fB}] 竖版不匹配`);
    assert.equal(ch.formPortraitsWide?.[fB], hB, `${cid}[${fB}] 横版不匹配`);
    assert.notEqual(vA, vB, `${cid} 表里双形态竖版必须互异`);
    assert.notEqual(hA, hB, `${cid} 表里双形态横版必须互异`);
  }

  // Endfield Perlica splash avatar + HD v/h
  const perlica = snapshot.characters['EF-CHAR-PERLICA-001'];
  assert.equal(perlica.avatarUrl, efP['03-perlica.png']);
  assert.equal(perlica.avatarCrop, 'splash');
  assert.equal(perlica.portraitUrl, efP['hd-ef_perlica-v.webp']);
  assert.equal(perlica.portraitWideUrl, efW['hd-ef_perlica-h.webp']);

  // Mushoku Tensei 4 multi-form heroines (Sylphy 3 forms, Roxy 2, Eris 2, Nanahoshi 2)
  const sylphy = snapshot.characters['MT-CHAR-SYLPHY-001'];
  assert.equal(sylphy.avatarUrl, mtP['02a-sylphiette-child.png']);
  assert.equal(sylphy.formAvatars['幼年'], mtP['02a-sylphiette-child.png']);
  assert.notEqual(sylphy.portraitUrl, sylphy.avatarUrl);
  assert.equal(sylphy.portraitUrl, mtP['hd-mt_sylphiette-v.webp']);
  assert.equal(sylphy.portraitWideUrl, mtW['hd-mt_sylphiette-h.webp']);
  assert.equal(sylphy.formPortraits['幼年'], mtP['hd-mt_sylphiette-v.webp']);
  assert.equal(sylphy.formPortraits['菲兹学长'], mtP['hd-mt_sylphiette_fitz-v.webp']);
  assert.equal(sylphy.formPortraits['婚后'], mtP['hd-mt_sylphiette_married-v.webp']);
  assert.equal(sylphy.formPortraitsWide['菲兹学长'], mtW['hd-mt_sylphiette_fitz-h.webp']);
  assert.equal(sylphy.formPortraitsWide['婚后'], mtW['hd-mt_sylphiette_married-h.webp']);
  assert.equal(sylphy.formPortraitsWide['幼年'], mtW['hd-mt_sylphiette-h.webp']);

  const roxy = snapshot.characters['MT-CHAR-ROXY-001'];
  assert.equal(roxy.formPortraits['家庭教师'], mtP['hd-mt_roxy-v.webp']);
  assert.equal(roxy.formPortraitsWide['家庭教师'], mtW['hd-mt_roxy-h.webp']);
  assert.equal(roxy.formPortraits['魔大教授'], mtP['hd-mt_roxy_s3-v.webp']);
  assert.equal(roxy.formPortraitsWide['魔大教授'], mtW['hd-mt_roxy_s3-h.webp']);

  const eris = snapshot.characters['MT-CHAR-ERIS-001'];
  assert.equal(eris.formPortraits['少年旅途'], mtP['hd-mt_eris_child-v.webp']);
  assert.equal(eris.formPortraitsWide['少年旅途'], mtW['hd-mt_eris_child-h.webp']);
  assert.equal(eris.formPortraits['狂剑王'], mtP['hd-mt_eris-v.webp']);
  assert.equal(eris.formPortraitsWide['狂剑王'], mtW['hd-mt_eris-h.webp']);

  const nanahoshi = snapshot.characters['MT-CHAR-NANAHOSHI-001'];
  assert.equal(nanahoshi.formPortraits['白面具'], mtP['hd-mt_nanahoshi_masked-v.webp']);
  assert.equal(nanahoshi.formPortraitsWide['白面具'], mtW['hd-mt_nanahoshi_masked-h.webp']);
  assert.equal(nanahoshi.formPortraits['摘面具'], mtP['hd-mt_nanahoshi-v.webp']);
  assert.equal(nanahoshi.formPortraitsWide['摘面具'], mtW['hd-mt_nanahoshi-h.webp']);

  // 3. Opening Lobby (01_ks_opening.js) runtime: resolveWidePortraitUrlSafe + Mushoku Ch1 vs Ch4 Sylphy & SP Ch1 Auguria fullbody
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '四世界双端开局测试',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v037-opening-4worlds' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    assert.equal(typeof api.resolveWidePortraitUrlSafe, 'function', 'HOST.__KS_OPENING__ 必须导出 resolveWidePortraitUrlSafe');
    assert.equal(api.resolveWidePortraitUrlSafe('MT-CHAR-SYLPHY-001', '幼年'), mtW['hd-mt_sylphiette-h.webp'], '开局大厅只能返回希露菲的幼年横图');
    assert.equal(api.resolveWidePortraitUrlSafe('MT-CHAR-SYLPHY-001', '菲兹学长'), mtW['hd-mt_sylphiette_fitz-h.webp']);
    assert.equal(api.resolveWidePortraitUrlSafe('SP-CHAR-REX-001', ''), '');

    // SP Ch1: Auguria III visible with fullbody crop on HD portrait avatar
    env.document.querySelector('[data-ks-world-card="silver-palace"]').click();
    const chSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel.value = '1';
    chSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    await flushMicrotasks(2);
    const augImg = env.document.querySelector('[data-ks-companion-card="SP-CHAR-AUGURIA-001"] img');
    assert.ok(augImg && augImg.src === spP['hd-sp_auguria_iii-v.webp'], `白银 Ch1 奥古莉亚三世应展示新补竖版立绘头像，实际：${augImg?.src}`);
    assert.equal(augImg.getAttribute('data-ks-crop'), 'fullbody', '奥古莉亚三世竖版立绘头像必须应用 fullbody 裁切');

    // Mushoku Tensei Ch1: Sylphy MUST show green-hair 02a (ZERO Fitz/Married leak!)
    env.document.querySelector('[data-ks-world-card="mushoku-tensei"]').click();
    const mtChSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    mtChSel.value = '1';
    mtChSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    await flushMicrotasks(2);
    const sylphyCh1Img = env.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"] img');
    assert.ok(sylphyCh1Img && sylphyCh1Img.src === mtP['02a-sylphiette-child.png'], `无职 Ch1 希露菲必须展示绿发幼年官图 02a，实际：${sylphyCh1Img?.src}`);
    assert.notEqual(sylphyCh1Img.src, mtP['hd-mt_sylphiette_fitz-v.webp'], '无职 Ch1 严禁泄露白发菲兹立绘');

    // Mushoku Tensei Ch4: re-query live select after Ch1 re-render -> Sylphy defaults to Fitz (ZERO Married leak!)
    const mtChSel4 = env.document.querySelector('select[data-ks-field="chapterNum"]');
    mtChSel4.value = '4';
    mtChSel4.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    await flushMicrotasks(2);
    const sylphyCh4Img = env.document.querySelector('[data-ks-companion-card="MT-CHAR-SYLPHY-001"] img');
    assert.ok(sylphyCh4Img && sylphyCh4Img.src === mtP['02b-sylphiette-fitz.png'], `无职 Ch4 希露菲同伴头像应展示菲兹学长 02b，实际：${sylphyCh4Img?.src}`);
    assert.notEqual(sylphyCh4Img.src, mtP['02c-sylphiette-married.png'], '无职 Ch4 严禁泄露婚后头像');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.8 Shift-Left 永久回归 (#953 组⑤): mvu-bridge v1.2.1 负索引 -1 解析、显式楼层并发写入零误抛 KS_STALE_TARGET 与 display_data/delta_data 保留', async () => {
  assert.equal(KS_MVU_BRIDGE_VERSION, '1.2.1', 'mvu-bridge 版本应升级至 1.2.1');
  const env = createMockHost({
    chatMetadata: { chat_id: 'v038-bridge-neg-idx' },
    initialMvuData: {
      initialized_lorebooks: ['KinderSurprise'],
      schema: { version: 1 },
      display_data: { 世界: { 时间点: '菲莉亚娜3年 · 秋 09:00' } },
      delta_data: { 世界: { 时间点: '09:00 -> 09:05' } },
      stat_data: { 元数据: { 卡版本: '0.4.5' }, 世界: { 时间点: '09:00' } },
    },
  });
  // Add Floor 1 (user) & Floor 2 (assistant) with distinct variables
  env.chat.push({ name: '玩家', is_user: true, mes: '走吧' });
  env.chat.push({
    name: 'KinderSurprise',
    is_user: false,
    swipe_id: 0,
    mes: '好的',
    variables: [{
      initialized_lorebooks: ['KinderSurprise'],
      display_data: { 世界: { 时间点: '09:10' } },
      delta_data: { 世界: { 时间点: '09:00 -> 09:10' } },
      stat_data: { 元数据: { 卡版本: '0.4.5' }, 世界: { 时间点: '09:10' } },
    }],
  });

  let appendTailDuringNativeReplace = false;
  const origNativeReplace = env.HOST.Mvu.replaceMvuData.bind(env.HOST.Mvu);
  env.HOST.Mvu.replaceMvuData = async (data, opts) => {
    const res = await origNativeReplace(data, opts);
    if (appendTailDuringNativeReplace) {
      env.chat.push({ name: '玩家', is_user: true, mes: `并发新增楼层 ${env.chat.length}` });
    }
    return res;
  };

  installKsMvuHostBridge(env.HOST, {
    getContext: () => env.stContext,
    mvu: env.HOST.Mvu,
  });
  try {
    // 1. Negative index -1 reads & writes chat[chat.length - 1] cleanly without KS_STALE_TARGET!
    const negRead = env.HOST.Mvu.getMvuData({ type: 'message', message_id: -1 });
    assert.equal(negRead?.stat_data?.世界?.时间点, '09:10', '负索引 message_id=-1 必须精准读取尾楼层 chat[2]');
    const negWrite = await env.HOST.Mvu.replaceMvuData(
      { stat_data: { 元数据: { 卡版本: '0.4.5' }, 世界: { 时间点: '09:15' } } },
      { type: 'message', message_id: -1 },
    );
    assert.equal(negWrite, true, '负索引 message_id=-1 写入必须成功');
    assert.equal(env.chat[2].variables[0].stat_data.世界.时间点, '09:15', '负索引写入应落盘到 chat[2]');
    assert.deepEqual(env.chat[2].variables[0].display_data, { 世界: { 时间点: '09:10' } }, 'mvu-bridge 必须保留宿主 display_data');
    assert.deepEqual(env.chat[2].variables[0].delta_data, { 世界: { 时间点: '09:00 -> 09:10' } }, 'mvu-bridge 必须保留宿主 delta_data');
    assert.deepEqual(env.chat[2].variables[0].initialized_lorebooks, ['KinderSurprise'], 'mvu-bridge 必须保留 initialized_lorebooks');

    // 2. Explicit non-negative message_id=0 concurrent mutation succeeds even when a new tail message is appended mid-flight!
    appendTailDuringNativeReplace = true;
    const explicitPromise = enqueueKsMvuMutation(
      () => env.HOST.Mvu.replaceMvuData(
        { stat_data: { 元数据: { 卡版本: '0.4.5' }, 世界: { 时间点: '09:01' } } },
        { type: 'message', message_id: 0 },
      ),
      env.HOST,
    );
    assert.equal(await explicitPromise, true, '显式非负楼层 message_id=0 在写入中途有新尾楼层追加时仍应成功落盘，不得误抛 KS_STALE_TARGET');
    assert.equal(env.chat[0].variables[0].stat_data.世界.时间点, '09:01');
    assert.equal(env.chat.length, 4, '应已模拟写入中途并发追加新尾楼层');

    // 3. Relative tail ('latest' / -1) STILL rejects with KS_STALE_TARGET if tail changes mid-flight!
    await assert.rejects(
      () => enqueueKsMvuMutation(
        () => env.HOST.Mvu.replaceMvuData(
          { stat_data: { 世界: { 时间点: '99:99' } } },
          { type: 'message', message_id: -1 },
        ),
        env.HOST,
      ),
      err => err && err.code === 'KS_STALE_TARGET',
      '相对尾楼层(-1/latest)在写入中途队尾变更后仍须安全抛出 KS_STALE_TARGET',
    );
  } finally {
    appendTailDuringNativeReplace = false;
    uninstallKsMvuHostBridge(env.HOST);
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.8 Shift-Left 永久回归 (#953 组⑥): 白银默认第2章 SP-C02（Zod/0004/注册表/开局大厅全链路一致）、Ch2禁现奥古莉亚与失联海基、序章可选切回及 validateDefaultChapterParity 正反门禁', async () => {
  const snapshot = getCompiledRegistrySnapshot();
  const initVarMd = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'core', 'variables', '0004_id4_世界初始设定.md'),
    'utf8',
  );

  // 1. Registry 4-world defaultChapter & resolveWorldDefaultChapter contracts
  const spWorld = snapshot.worlds['silver-palace'];
  assert.equal(spWorld.defaultChapter, 2, '白银之城 defaultChapter 必须为 2（第一章 · 焚尽灰姑娘）');
  assert.equal(resolveWorldDefaultChapter(spWorld)?.id, 'SP-C02');
  assert.equal(spWorld.defaultLocation?.id, 'SP-LOC-002');
  assert.equal(spWorld.defaultTime, '菲莉亚娜3年 · 秋 09:00');
  assert.ok(spWorld.chapters.some(c => c.id === 'SP-C01' && c.num === 1 && c.wbId === 200), 'SP-C01 序章(num:1, wbId:200)必须完整保留');
  assert.ok(spWorld.chapters.some(c => c.id === 'SP-C02' && c.num === 2 && c.wbId === 201), 'SP-C02 第一章(num:2, wbId:201)必须完整保留');
  assert.equal(snapshot.worlds['arknights-endfield'].defaultChapter, 1, '终末地保持 defaultChapter === 1');
  assert.equal(snapshot.worlds['eminence-in-shadow'].defaultChapter, 2, '影之实力者保持 defaultChapter === 2');
  assert.equal(snapshot.worlds['mushoku-tensei'].defaultChapter, 4, '无职转生保持 defaultChapter === 4');

  // 2. 03_zod_schema.js BOTH registry-backed AND cold-start (mountRegistry: false) default to SP-C02 / SP-LOC-002 / 菲莉亚娜3年 · 秋 09:00
  for (const mountRegistry of [true, false]) {
    const { Schema } = await loadZodSchemaInMock({ mountRegistry });
    const parsed = Schema.parse({});
    assert.equal(parsed.元数据.卡版本, '0.4.5');
    assert.equal(parsed.世界.作品ID, 'silver-palace');
    assert.equal(parsed.世界.章节号, 2, `mountRegistry=${mountRegistry}: Zod 默认章节号必须为 2`);
    assert.equal(parsed.世界.章节名, '第一章 · 焚尽灰姑娘');
    assert.equal(parsed.世界.地点.id, 'SP-LOC-002');
    assert.equal(parsed.世界.时间点, '菲莉亚娜3年 · 秋 09:00');
  }

  // 3. validateDefaultChapterParity positive & negative gates!
  const parityOk = validateDefaultChapterParity(snapshot, initVarMd);
  assert.deepEqual(parityOk.errors, [], `真实 v0.3.8 快照与 0004 必须 0 错误通过 validateDefaultChapterParity：${parityOk.errors.join('; ')}`);
  assert.equal(parityOk.checkedWorlds, 4);

  const badSnapSp1 = structuredClone(snapshot);
  badSnapSp1.worlds['silver-palace'].defaultChapter = 1;
  badSnapSp1.worldList.find(w => w.id === 'silver-palace').defaultChapter = 1;
  assert.ok(validateDefaultChapterParity(badSnapSp1, initVarMd).errors.length >= 1, 'validateDefaultChapterParity 必须拦截白银退回 defaultChapter=1');

  const badInitVar = initVarMd.replace(/章节号\s*:\s*2/, '章节号: 1').replace(/SP-LOC-002/, 'SP-LOC-001');
  assert.ok(validateDefaultChapterParity(snapshot, badInitVar).errors.length >= 1, 'validateDefaultChapterParity 必须拦截 0004 章节号/地点漂移');

  // 4. Opening Lobby (01_ks_opening.js): Ch2 default, hint badge, ZERO Auguria III & Hugin in Ch2 default companions, Ch2 Ashley mask intact, Ch1 switch reveals Auguria III
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '白银默认章测试',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v038-sp-default-ch2' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_OPENING__;
    const initDraft = api.getState().draft;
    assert.equal(initDraft.worldId, 'silver-palace');
    assert.equal(initDraft.chapterNum, 2, '开局大厅白银之城默认选中第 2 章（SP-C02）');
    assert.ok(env.document.querySelector('[data-ks-chapter-hint="silver-palace"]'), '白银主线下应展示默认第一章提示胶囊');
    assert.notEqual(initDraft.companions['SP-CHAR-AUGURIA-001']?.present, true, '白银 Ch2 默认同行严禁塞入已故奥古莉亚三世');
    assert.notEqual(initDraft.companions['SP-CHAR-HUGIN-001']?.present, true, '白银 Ch2 默认同行严禁塞入失联双子海基');
    assert.equal(initDraft.companions['SP-CHAR-CINDERELLA-001']?.form, '厄什栗', '白银 Ch2 厄什栗默认形态必须锁定表层防剧透');

    // Switch to SP-C01 Prologue -> Auguria III appears!
    const chSel = env.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel.value = '1';
    chSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    env.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.ok(env.document.querySelector('[data-ks-companion-card="SP-CHAR-AUGURIA-001"]'), '切回序章 SP-C01 后奥古莉亚三世必须可选');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage v0.3.9 Shift-Left 永久回归 (#1004 组③④⑤⑦): media-helper 方案A自动匹配 + 女管理员6对面具互切 + 儿童安全/防剧透formScope隔离 + 开局portraitVariants透传与P2-1默认占位符', async () => {
  const snap = getCompiledRegistrySnapshot();

  // 1. Group ③: Plan A auto-matching on EF-CHAR-ENDMIN-F-001 & SP-CHAR-CINDERELLA-001 (3 desire tiers + climax + 5 SFW scenes + no-hit fallback + safeMode hard cap)
  const ashleyCatAll = getCharacterVariantCatalog('SP-CHAR-CINDERELLA-001', '厄什栗', { safeMode: false }, snap);
  const ashleyCatSafe = getCharacterVariantCatalog('SP-CHAR-CINDERELLA-001', '厄什栗', { safeMode: true }, snap);
  assert.equal(ashleyCatAll.length, 14, '厄什栗全量目录应为 1 默认 + 13 变体 = 14');
  assert.ok(ashleyCatSafe.length < ashleyCatAll.length && ashleyCatSafe.every(v => v.safe === true), '安全模式目录必须剔除全部 safe:false 条目');

  // Desire 0–39 (ordinary scene) -> slot 0 ('default')
  assert.equal(
    resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 25, 即时状态: {} }, { 地点: { 显示名: '莫格街事务所' }, 时间点: '菲莉亚娜3年 · 秋 10:00' }, ashleyCatAll, { safeMode: false }),
    'default',
    '组③: 情欲度 0–39 且无明确场景词必须稳停槽位 0 (default)',
  );
  // Desire 40–69 -> intimate_s1 (or intimate_preview fallback)
  const pickS1 = resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 55, 即时状态: {} }, { 地点: { 显示名: '书房' } }, ashleyCatAll, { safeMode: false });
  assert.equal(ashleyCatAll.find(v => v.id === pickS1)?.group, 'intimate_s1', `组③: 情欲度 40–69 应命中 intimate_s1，实际：${pickS1}`);
  // Desire 70–99 or 性爱场景 -> intimate_s2
  const pickS2 = resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 78, 即时状态: {} }, { 地点: { 显示名: '卧室' } }, ashleyCatAll, { safeMode: false });
  assert.equal(ashleyCatAll.find(v => v.id === pickS2)?.group, 'intimate_s2', `组③: 情欲度 70–99 应命中 intimate_s2，实际：${pickS2}`);
  const pickSexMode = resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 20, 即时状态: {} }, { 模式: '性爱场景' }, ashleyCatAll, { safeMode: false });
  assert.equal(ashleyCatAll.find(v => v.id === pickSexMode)?.group, 'intimate_s2', `组③: 模式=性爱场景 应命中 intimate_s2，实际：${pickSexMode}`);
  // Climax / afterglow / pending climax receipt -> intimate_s3
  const pickS3Climax = resolveAutoVariantId(
    'SP-CHAR-CINDERELLA-001',
    { 情欲度: 30, 即时状态: { 高潮余韵: true } },
    { 地点: { 显示名: '卧室' } },
    ashleyCatAll,
    { safeMode: false },
  );
  assert.equal(ashleyCatAll.find(v => v.id === pickS3Climax)?.group, 'intimate_s3', `组③: 高潮/余韵应命中 intimate_s3，实际：${pickS3Climax}`);
  const pickS3Receipt = resolveAutoVariantId(
    'SP-CHAR-CINDERELLA-001',
    { 情欲度: 20, 即时状态: {} },
    { 地点: { 显示名: '卧室' } },
    ashleyCatAll,
    { safeMode: false, plotState: { 待处理事件: { '高潮事件::SP-CHAR-CINDERELLA-001': true } } },
  );
  assert.equal(ashleyCatAll.find(v => v.id === pickS3Receipt)?.group, 'intimate_s3', `组③: 待处理高潮回执应命中 intimate_s3，实际：${pickS3Receipt}`);
  // Safe mode overrides even climax/desire=100 back to SFW ('default')!
  assert.equal(
    resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 100, 即时状态: { 高潮: true } }, { 模式: '性爱场景' }, ashleyCatAll, { safeMode: true }),
    'default',
    '组③: 安全模式开启时即使情欲 100+高潮也必须硬阻断全部私密差分回落 default',
  );
  // 5 gentle SFW scene keywords (winter / bath / summer / sleep / wakeup)
  assert.equal(resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 10 }, { 地点: { 显示名: '露天温泉浴池' } }, ashleyCatAll, { safeMode: true }), 'sp_ashley_bath', '组③: 温泉/浴池应温和命中 bath');
  assert.equal(resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 10 }, { 天气: '暴雪', 季节: '冬季' }, ashleyCatAll, { safeMode: true }), 'sp_ashley_winter', '组③: 冬季/暴雪应温和命中 winter');
  assert.equal(resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 10 }, { 地点: { 显示名: '盛夏海滩泳池' } }, ashleyCatAll, { safeMode: true }), 'sp_ashley_summer', '组③: 海滩/盛夏应温和命中 summer');
  assert.equal(resolveAutoVariantId('SP-CHAR-CINDERELLA-001', { 情欲度: 10 }, { 当前场景: '深夜入睡就寝' }, ashleyCatAll, { safeMode: true }), 'sp_ashley_sleep_bed', '组③: 入睡/就寝应温和命中 sleep_bed');
  const endminCatAll = getCharacterVariantCatalog('EF-CHAR-ENDMIN-F-001', '', { safeMode: false }, snap);
  assert.equal(resolveAutoVariantId('EF-CHAR-ENDMIN-F-001', { 情欲度: 10 }, { 时间点: '清晨刚起床' }, endminCatAll, { safeMode: true }), 'ef_endministrator_f_wakeup', '组③: 清晨/刚起床应温和命中 wakeup');

  // 2. Group ④: EF-CHAR-ENDMIN-F-001 ALL 6 pairKey round-trips + 5 unpaired smooth fallbacks (zero deadlock/null!)
  assert.equal(endminCatAll.length, 20, '女管理员全量目录应为 1 默认 + 19 变体 = 20');
  const expectedPairs = [
    ['default', 'ef_endministrator_f_masked', 'base'],
    ['ef_endministrator_f_alt', 'ef_endministrator_f_alt_masked', 'alt'],
    ['ef_endministrator_f_bath', 'ef_endministrator_f_masked_bath', 'bath'],
    ['ef_endministrator_f_nsfw', 'ef_endministrator_f_s1_masked', 's1'],
    ['ef_endministrator_f_s2_unmasked', 'ef_endministrator_f_s2_masked', 's2'],
    ['ef_endministrator_f_s3_unmasked', 'ef_endministrator_f_s3_masked', 's3'],
  ];
  for (const [unmaskedId, maskedId, pk] of expectedPairs) {
    const toMasked = resolveMaskToggledVariant(unmaskedId, true, endminCatAll);
    assert.equal(toMasked?.id, maskedId, `组④: pairKey=${pk} 戴面具应由 ${unmaskedId} 精准切至 ${maskedId}`);
    assert.equal(toMasked?.masked, true);
    const backUnmasked = resolveMaskToggledVariant(toMasked, false, endminCatAll);
    assert.equal(backUnmasked?.id, unmaskedId, `组④: pairKey=${pk} 摘面具应由 ${maskedId} 精准切回 ${unmaskedId}`);
    assert.equal(backUnmasked?.masked, false);
  }
  const unpairedCases = [
    ['ef_endministrator_f_lounge', true],
    ['ef_endministrator_f_summer', true],
    ['ef_endministrator_f_winter_masked', false],
    ['ef_endministrator_f_collar', false],
    ['ef_endministrator_f_undress', false],
  ];
  for (const [startId, wantMasked] of unpairedCases) {
    const fallback = resolveMaskToggledVariant(startId, wantMasked, endminCatAll);
    assert.ok(fallback && fallback.id && fallback.id !== startId, `组④: 非成对图 ${startId} 切面具(${wantMasked}) 必须平滑回落到合法有效变体，不得死锁或空图`);
    assert.equal(Boolean(fallback.masked), wantMasked, `组④: 非成对图 ${startId} 回落目标应满足 masked=${wantMasked}`);
    assert.ok(fallback.v || fallback.h, `组④: 非成对图 ${startId} 回落目标必须有有效外链`);
  }

  // 3. Group ⑤: Child-safety & anti-spoiler formScope isolation across Silver Palace, Mushoku Tensei & Eminence in Shadow
  const cindCat = getCharacterVariantCatalog('SP-CHAR-CINDERELLA-001', '灰姑娘', { safeMode: false }, snap);
  assert.equal(ashleyCatAll.filter(v => !v.isDefault).length, 13, '厄什栗应精准挂载 13 条变体');
  assert.equal(ashleyCatAll.some(v => v.id.startsWith('sp_cinderella')), false, '组⑤: 厄什栗目录严禁混入 sp_cinderella* 变体');
  assert.equal(cindCat.filter(v => !v.isDefault).length, 6, '灰姑娘应精准挂载 6 条变体');
  assert.equal(cindCat.some(v => v.id.startsWith('sp_ashley')), false, '组⑤: 灰姑娘目录严禁混入 sp_ashley* 变体');

  assert.deepEqual(getCharacterVariantCatalog('MT-CHAR-SYLPHY-001', '幼年', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤儿童安全: 希露菲「幼年」形态严禁露出任何成年/私密变体');
  assert.deepEqual(getCharacterVariantCatalog('MT-CHAR-SYLPHY-001', '菲兹学长', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤防剧透: 希露菲「菲兹学长」形态严禁露出任何婚后变体');
  assert.equal(getCharacterVariantCatalog('MT-CHAR-SYLPHY-001', '婚后', { safeMode: false }, snap).filter(v => !v.isDefault).length, 13, '希露菲「婚后」应完整提供 13 条变体');

  assert.deepEqual(getCharacterVariantCatalog('MT-CHAR-ERIS-001', '少年旅途', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤儿童安全: 艾莉丝「少年旅途」形态严禁露出任何成年/私密变体');
  assert.equal(getCharacterVariantCatalog('MT-CHAR-ERIS-001', '狂剑王', { safeMode: false }, snap).filter(v => !v.isDefault).length, 13, '艾莉丝「狂剑王」应完整提供 13 条变体');

  assert.deepEqual(getCharacterVariantCatalog('MT-CHAR-NANAHOSHI-001', '白面具', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤防剧透: 七星「白面具」形态严禁露出摘面具变体');
  assert.equal(getCharacterVariantCatalog('MT-CHAR-NANAHOSHI-001', '摘面具', { safeMode: false }, snap).filter(v => !v.isDefault).length, 3, '七星「摘面具」应完整提供 3 条变体');

  // Eminence in Shadow disguise isolation
  assert.deepEqual(getCharacterVariantCatalog('EIS-CHAR-BETA-001', '夏目香织', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤影实伪装隔离: 贝塔「夏目香织」伪装态不混入贝塔本尊变体');
  assert.equal(getCharacterVariantCatalog('EIS-CHAR-BETA-001', '贝塔', { safeMode: false }, snap).filter(v => !v.isDefault).length, 13);
  assert.deepEqual(getCharacterVariantCatalog('EIS-CHAR-GAMMA-001', '露娜', { safeMode: false }, snap).filter(v => !v.isDefault).map(v => v.id), ['eis_gamma_formal'], '组⑤影实伪装隔离: 伽玛「露娜」仅露 formal');
  assert.deepEqual(getCharacterVariantCatalog('EIS-CHAR-EPSILON-001', '希龙', { safeMode: false }, snap).filter(v => !v.isDefault).map(v => v.id), ['eis_epsilon_formal'], '组⑤影实伪装隔离: 伊普西隆「希龙」仅露 formal');
  assert.deepEqual(getCharacterVariantCatalog('EIS-CHAR-ROSE-001', '编号666', { safeMode: false }, snap).map(v => v.id), ['default'], '组⑤影实伪装隔离: 萝丝「编号666」不混入王女萝丝变体');

  // 4. Group ⑦: 01_ks_opening.js portraitVariants passthrough + P2-1 compact "默认：" placeholder (zero "留空默认：")
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: 'v039开局校验',
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v039-opening-variants-p21' },
  });
  try {
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);
    const regPublished = env.HOST.__KS_REGISTRY__;
    assert.equal(regPublished?.meta?.version, '0.4.5');
    const pubEndmin = regPublished?.characters?.['EF-CHAR-ENDMIN-F-001'];
    assert.equal(pubEndmin?.portraitVariants?.length, 19, '01_ks_opening.js 发布的权威注册表必须无损透传女管理员 19 条 portraitVariants');
    assert.equal(pubEndmin.portraitVariants.some(v => v.safe === false), true, '透传 portraitVariants 必须保留 safe:false');
    assert.equal(pubEndmin.portraitVariants.some(v => v.masked === true && v.pairKey === 'base'), true, '透传 portraitVariants 必须保留 masked/pairKey');

    const locInput = env.document.getElementById('ks-location-input');
    const timeInput = env.document.getElementById('ks-time-input');
    assert.ok(locInput && locInput.placeholder.startsWith('默认：'), `组⑦(P2-1): 初始地点占位符应以「默认：」开头，实际：${locInput?.placeholder}`);
    assert.ok(timeInput && timeInput.placeholder.startsWith('默认：'), `组⑦(P2-1): 起始时间占位符应以「默认：」开头，实际：${timeInput?.placeholder}`);
    assert.equal(locInput.placeholder.includes('留空默认：'), false, 'P2-1: 初始地点占位符不得残存「留空默认：」');
    assert.equal(timeInput.placeholder.includes('留空默认：'), false, 'P2-1: 起始时间占位符不得残存「留空默认：」');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.cleanupAllTimers();
  }
});
