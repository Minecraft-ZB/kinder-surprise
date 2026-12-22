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
} from '../../src/scripts/shared/mvu-bridge.js';
import {
  KS_REGISTRY,
  KS_MAPS,
  getCompiledRegistrySnapshot,
} from '../../src/registry/index.mjs';
import { validateWorldMaps } from '../validate.mjs';

const ATTITUDE_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

// ============================================================================
// Part 1: 03_zod_schema.js — 9 Domains & D-02/D-05/D-06/D-08/D-09/D-10 Contracts
// ============================================================================
test('03_zod_schema.js: 9 大顶层域完整初始化、单源注册与默认资金 1500（D-09）', async () => {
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

  // D-09: default money & currencies
  assert.equal(state.持有.金钱, 1500, '默认持有.金钱必须为 1500 (D-09)');
  assert.deepEqual(state.持有.多币种, { star_coin: 0, prism_shard: 0, wish_ticket: 10 });
  assert.equal(state.元数据.框架, 'kinder-surprise');
  assert.equal(state.元数据.schema版本, 1);
  assert.deepEqual(state.元数据.跨界嘉宾配置, {}, 'D-05: 跨界嘉宾配置默认对象');
  assert.equal(state.控制.特殊角色情欲保护, true, '特殊角色情欲保护默认开启');
  assert.equal(state.控制.跨作品启用, true);
  assert.equal(state.世界.作品ID, 'demo-hub');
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
      多币种: { lmd: 500, star_coin: 4 },
      _终端托管: {
        tx1: {
          chatKey: 'chat-1',
          messageId: 'msg-1',
          toId: 'DEMO-CHAR-KAI-001',
          toName: '凯尔',
          currencyId: 'star_coin',
          amount: 2,
          note: '工坊预付款',
          createdAt: '0001-01-01 09:00',
        },
      },
      _收支账本: Array.from({ length: 15 }, (_, i) => `账单-${i + 1}`),
    },
    角色状态: {
      'DEMO-CHAR-KAI-001': {
        显示名: '凯尔',
        代号: '奇趣工坊长',
        当前形态: '常服形态',
        可用形态: ['常服形态', '星装形态'],
        多形态支持: '是',
        突破阶: '15',
        战力基准: 'T3 战场王牌级·初阶',
        羁绊契合度: 'A级（80）',
        专属装配: '星核共振模块',
        扩展特征: { 星核共鸣等级: 'A级', 测试数值: 99 },
        好感度: 42,
        信任度: 65,
        当前态度: '格式不合法的模糊态度',
        当前在场: true,
        已知信息: {
          wbProId: 106,
          wbLiteId: 107,
          isGuest: false,
          emptyVal: null,
          接触进展: '旅途伏笔',
        },
      },
    },
  };

  const parsed = Schema.parse(input);

  // Non-enum 作品ID
  assert.equal(parsed.世界.作品ID, 'arknights-endfield', '作品ID 不应被 7 作品枚举限制');
  // D-05: 跨界嘉宾配置 preserved
  assert.equal(parsed.元数据.跨界嘉宾配置['ARK-CHAR-TEST-001']?.enabled, true, 'D-05: 跨界嘉宾配置应被保留');
  // D-06: 多形态支持 & 突破阶 clamped 0..10
  const kai = parsed.角色状态['DEMO-CHAR-KAI-001'];
  assert.equal(kai.多形态支持, true, 'D-06: 多形态支持应解析为布尔值');
  assert.equal(kai.突破阶, 10, 'D-06: 突破阶应被钳制到 0..10');
  // D-02: 已知信息 string coercion
  assert.equal(kai.已知信息.wbProId, '106', 'D-02: 已知信息数值应自动强转为字符串');
  assert.equal(kai.已知信息.isGuest, 'false', 'D-02: 已知信息布尔值应自动强转为字符串');
  assert.equal(kai.已知信息.emptyVal, '', 'D-02: 已知信息 null 应强转为空字符串');
  assert.equal(kai.已知信息.接触进展, '已会合', '在场角色接触进展应自动升级为已会合');
  assert.equal(kai.扩展特征.测试数值, '99', '扩展特征非字符串值应自动强转为字符串');
  // D-08: 5-segment attitude fallback
  assert.equal(ATTITUDE_RE.test(kai.当前态度), true, 'D-08: 非法态度应回退为标准 5 段式态度');
  assert.equal(kai._关系阶段, '熟知');
  assert.equal(kai._信任阶段, '深度信赖');
  assert.equal(kai.羁绊契合度, 'A 级（80）');
  // Generic escrow & ledger cap-10
  assert.equal(parsed.持有._终端托管.tx1.currencyId, 'star_coin');
  assert.equal(parsed.持有._收支账本.length, 10, '_收支账本应仅保留最近 10 条');
  assert.equal(parsed.持有._收支账本[0], '账单-6');
});

test('03_zod_schema.js: D-10 自由模式保留性爱场景 & 可配置特殊角色情欲保护锁', async () => {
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

  // Configurable 特殊角色情欲保护: ON locks protected role
  const lockedState = Schema.parse({
    控制: { 特殊角色情欲保护: true },
    剧情状态: {
      待处理事件: {
        '高潮事件::PROTECTED-001': true,
        '角色事件::PROTECTED-001::des_first': true,
        '角色事件::PROTECTED-001::aff_talk': true,
      },
    },
    角色状态: {
      'PROTECTED-001': {
        显示名: '受保护角色',
        当前在场: true,
        保护锁: true,
        情欲度: 85,
        即时状态: { 性爱进行中: true },
      },
    },
  });
  assert.equal(lockedState.角色状态['PROTECTED-001'].情欲度, 0, '保护开启时受保护角色情欲度必须归零');
  assert.equal(lockedState.角色状态['PROTECTED-001']._情欲阶段, '不适用');
  assert.equal(lockedState.角色状态['PROTECTED-001'].即时状态.性爱进行中, false);
  assert.equal(lockedState.剧情状态.待处理事件['高潮事件::PROTECTED-001'], undefined);
  assert.equal(lockedState.剧情状态.待处理事件['角色事件::PROTECTED-001::des_first'], undefined);
  assert.equal(lockedState.剧情状态.待处理事件['角色事件::PROTECTED-001::aff_talk'], true, '非情欲事件应保留');

  // Configurable 特殊角色情欲保护: OFF unlocks protected role
  const unlockedState = Schema.parse({
    控制: { 特殊角色情欲保护: false },
    角色状态: {
      'PROTECTED-001': {
        显示名: '受保护角色',
        当前在场: true,
        保护锁: true,
        情欲度: 85,
      },
    },
  });
  assert.equal(unlockedState.角色状态['PROTECTED-001'].情欲度, 85, '关闭特殊角色情欲保护后应允许正常情欲值');
  assert.equal(unlockedState.角色状态['PROTECTED-001']._情欲阶段, '炽烈沉溺');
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

// ============================================================================
// Part 3: 01_ks_opening.js — Headless DOM Mount, Controls, Lock & Destroy
// ============================================================================
test('01_ks_opening.js: 挂载渲染 demo-hub、模式与主角切换、同行者选择、0 楼锁定写入 Zod 合规数据与 destroy 清理', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const env = createMockHost({
    firstMes: firstMesHtml,
    userName: '星穹旅人',
  });
  let consoleSyncCalls = 0;
  let stateUpdatedEvents = 0;
  env.HOST.__KS_CONSOLE__ = {
    syncWorldbook: async () => { consoleSyncCalls++; },
  };
  env.HOST.addEventListener('ks:state-updated', () => { stateUpdatedEvents++; });

  const { Schema } = await loadZodSchemaInMock();

  try {
    // Mount real first_mes.html into document body
    mountHtml(env.document.body, firstMesHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks();

    // 1. Verify mounted API, style, zero innerHTML, and dynamic demo-hub rendering
    assert.ok(env.HOST.__KS_OPENING__, 'HOST.__KS_OPENING__ 必须暴露');
    assert.ok(env.document.getElementById('ks-opening-style'), '应注入 #ks-opening-style');
    assert.equal(env.document._innerHtmlWriteCount, 0, '01_ks_opening.js 严禁写入 innerHTML');

    const root = env.document.getElementById('ks-opening-root');
    assert.ok(root, '应挂载到 #ks-opening-mount 并生成 #ks-opening-root');
    assert.equal(root.getAttribute('data-ks-world'), 'demo-hub');
    assert.ok(env.document.querySelector('[data-ks-world-card="demo-hub"]'), '应动态渲染 demo-hub 世界卡带');
    assert.ok(root.textContent.includes('奇趣试验场'), '大厅应展示奇趣试验场标题');

    // 2. Toggle play mode: mainline -> free -> mainline
    const freeBtn = env.document.querySelector('[data-ks-play-mode="free"]');
    assert.ok(freeBtn, '应渲染自由模式按钮');
    freeBtn.click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playMode, 'free');
    assert.equal(env.document.getElementById('ks-opening-root').getAttribute('data-ks-mode'), 'free');

    const mainBtn = env.document.querySelector('[data-ks-play-mode="mainline"]');
    assert.ok(mainBtn, '应渲染主线模式按钮');
    mainBtn.click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.playMode, 'mainline');

    // 3. Test all 4 protagonist modes
    for (const mode of ['存在且顶替', '扮演原著主角', '存在且不顶替', '不存在']) {
      const pmBtn = env.document.querySelector(`[data-ks-protagonist-mode="${mode}"]`);
      assert.ok(pmBtn, `应渲染主角处理模式按钮：${mode}`);
      pmBtn.click();
      assert.equal(env.HOST.__KS_OPENING__.getState().draft.protagonistMode, mode);
    }
    // Switch back to 存在且顶替 so both Luna & Kai appear as companions
    env.document.querySelector('[data-ks-protagonist-mode="存在且顶替"]').click();

    // 4. Toggle companions (enable Kai alongside Luna, pick Kai form '星装形态')
    const kaiToggle = env.document.querySelector('[data-ks-companion-toggle="DEMO-CHAR-KAI-001"]');
    assert.ok(kaiToggle, '应渲染凯尔同行者勾选框');
    if (!kaiToggle.checked) kaiToggle.click();
    assert.equal(env.HOST.__KS_OPENING__.getState().draft.companions['DEMO-CHAR-KAI-001'].present, true);

    const kaiFormSelect = env.document.querySelector('[data-ks-companion-form="DEMO-CHAR-KAI-001"]');
    assert.ok(kaiFormSelect, '双形态角色凯尔应渲染形态选择器');
    kaiFormSelect.value = '星装形态';
    kaiFormSelect.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));

    // Fill player name
    const nameInput = env.document.getElementById('ks-char-name');
    assert.ok(nameInput);
    nameInput.value = '艾琳';
    nameInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));

    // 5. Submit floor-0 lock
    const lockBtn = env.document.getElementById('ks-opening-lock');
    assert.ok(lockBtn, '应渲染锁定开局按钮');
    lockBtn.click();
    await flushMicrotasks(8);

    // Verify Zod compliance of written stat_data
    const mvuWritten = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 });
    assert.ok(mvuWritten?.stat_data, '锁定后必须写入 0 楼 MVU stat_data');
    const validated = Schema.parse(mvuWritten.stat_data);

    assert.equal(validated.元数据.身份锁定, true, '元数据.身份锁定 必须为 true');
    assert.ok(validated.元数据.跨界嘉宾配置 && typeof validated.元数据.跨界嘉宾配置 === 'object', 'D-05: 跨界嘉宾配置存在');
    assert.equal(validated.身份.姓名, '艾琳');
    assert.equal(validated.世界.作品ID, 'demo-hub');
    assert.equal(validated.持有.金钱, 1500, 'D-09: 初始资金必须为 1500');
    assert.equal(validated.控制.特殊角色情欲保护, true);

    const kaiStat = validated.角色状态['DEMO-CHAR-KAI-001'];
    assert.ok(kaiStat, '凯尔应写入角色状态');
    assert.equal(kaiStat.当前在场, true);
    assert.equal(kaiStat.多形态支持, true, 'D-06: 多形态支持应为 true');
    assert.equal(typeof kaiStat.突破阶, 'number', 'D-06: 突破阶应为数字');
    assert.equal(kaiStat.当前形态, '星装形态', 'D-07: 当前形态应使用规范显示名');
    assert.equal(ATTITUDE_RE.test(kaiStat.当前态度), true, 'D-08: 当前态度必须符合 5 段式');
    for (const [k, v] of Object.entries(kaiStat.已知信息)) {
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

test('01_ks_opening.js (Shift-Left 回归 #43): 真实酒馆 custom- 类前缀隐藏 .custom-ks-fallback 且锁定触发 Console 自动装备回填', async () => {
  const firstMesHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'first_mes.html'), 'utf8');
  const stPrefixedFirstMes = applyStCustomClassPrefix(firstMesHtml);
  assert.ok(stPrefixedFirstMes.includes('class="custom-ks-fallback"'), '前置条件：应模拟 ST DOMPurify custom- 类前缀');

  const demoWbDir = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'demo-hub');
  const readWb = rel => fs.readFileSync(path.join(demoWbDir, rel), 'utf8');
  const demoEntries = [
    { uid: 100, id: 100, name: '[demo-hub][章节]DEMO-C01 初抵中转站', comment: '[demo-hub][章节]DEMO-C01 初抵中转站', enabled: true, constant: true, keys: [], content: readWb('chapters/0100_id100_DEMO-C01_初抵中转站.md') },
    { uid: 105, id: 105, name: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜', comment: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜', enabled: true, constant: false, keys: ['露娜', '星轨领航员', 'Luna'], content: readWb('characters/0105_id105_DEMO-CHAR-LUNA-001_露娜_详.md') },
    { uid: 106, id: 106, name: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔', comment: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔', enabled: false, constant: false, keys: ['凯尔', '奇趣工坊长', '星装形态'], content: readWb('characters/0106_id106_DEMO-CHAR-KAI-001_凯尔_详.md') },
    { uid: 107, id: 107, name: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔', comment: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔', enabled: true, constant: false, keys: ['凯尔', '奇趣工坊长', '星装形态'], content: readWb('characters/0107_id107_DEMO-CHAR-KAI-001_凯尔_略.md') },
  ];

  const env = createMockHost({
    firstMes: firstMesHtml,
    worldbookEntries: demoEntries,
    userName: '联调旅人',
  });
  const { Schema } = await loadZodSchemaInMock();

  try {
    // Wrap prefixed floor-0 HTML inside ST's .mes[mesid="0"] .mes_text structure
    const mesWrap = env.document.createElement('div');
    mesWrap.className = 'mes';
    mesWrap.setAttribute('mesid', '0');
    const mesText = env.document.createElement('div');
    mesText.className = 'mes_text';
    mountHtml(mesText, stPrefixedFirstMes);
    mesWrap.appendChild(mesText);
    env.document.body.appendChild(mesWrap);
    env.document._innerHtmlWriteCount = 0;

    // Boot real Console first (just like live ST where Console boots before user locks floor 0)
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    // Boot real Opening next
    await runScriptInMockHost('src/scripts/01_ks_opening.js', env);
    await flushMicrotasks(8);

    // Verify #43 Bug #4: .custom-ks-fallback MUST be hidden on mount!
    const fallbackNode = env.document.querySelector('.custom-ks-fallback');
    assert.ok(fallbackNode, '楼层 0 应存在模拟 ST 前缀后的 .custom-ks-fallback 节点');
    assert.ok(
      fallbackNode.hidden === true || fallbackNode.style.display === 'none',
      'Shift-Left #43-4: 挂载开局大厅后必须自动隐藏 ST 前缀的 .custom-ks-fallback',
    );

    // Enable Kai alongside Luna and click Lock
    const kaiToggle = env.document.querySelector('[data-ks-companion-toggle="DEMO-CHAR-KAI-001"]');
    assert.ok(kaiToggle);
    if (!kaiToggle.checked) kaiToggle.click();

    const lockBtn = env.document.getElementById('ks-opening-lock');
    assert.ok(lockBtn);
    lockBtn.click();
    await flushMicrotasks(12);

    // Verify #43 Bug #2: Opening Lock -> Console auto-backfill populated BOTH Luna (Track 2) & Kai (Track 1, 金钱=2400)!
    const stat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(stat);

    const luna = validated.角色状态['DEMO-CHAR-LUNA-001'];
    assert.ok(luna, '锁定后必须写入露娜');
    assert.equal(luna.初始装备已载入, true, 'Shift-Left #43-2: 开局锁定后露娜必须自动完成初始装备回填');
    assert.ok(luna.背包.装备['折光星盘杖']?.已装备 === true, '露娜 Track 2 武器应自动写入 角色状态.背包.装备');
    assert.ok(luna.背包.背包['便携星轨测绘仪'], '露娜 Track 2 工具应自动写入 角色状态.背包.背包');
    assert.ok(luna.扩展特征['星轨适配率']?.includes('92%'), '露娜扩展特征应自动回填');
    assert.ok(luna.外观与衣着.外貌.includes('银蓝齐肩短发'), '露娜多行外貌应自动回填');

    const kai = validated.角色状态['DEMO-CHAR-KAI-001'];
    assert.ok(kai, '锁定后必须写入凯尔');
    assert.equal(kai.初始装备已载入, true, 'Shift-Left #43-2: 开局锁定后凯尔必须自动完成初始装备回填');
    assert.equal(kai.金钱, 2400, 'Shift-Left #43-2: 凯尔 Track 1 YAML 金钱 === 2400 必须自动回填');
    assert.equal(kai.多币种.star_coin, 3, '凯尔 Track 1 多币种 star_coin === 3 必须自动回填');
    assert.ok(kai.背包.装备['工坊高频共振扳手'], '凯尔 Track 1 装备应自动写入');
    assert.ok(kai.背包.素材['高纯棱镜碎片']?.数量 === 3, '凯尔 Track 1 素材应自动写入');
    assert.equal(kai.外观与衣着.外貌.includes('星穹构装'), false, '凯尔外观严禁泄露阶段差异剧透');

    assert.equal(env.document._innerHtmlWriteCount, 0, '联调全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_OPENING__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('Stage 1.5 (v0.1.1): 4 源版本一致校验、世界 maps[] 槽位注册与 validateWorldMaps 异常拦截', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
  const cardJson = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'card', 'card.json'), 'utf8'));
  const initVarMd = fs.readFileSync(
    path.join(PROJECT_ROOT, 'src', 'worldbook', 'core', 'variables', '0004_id4_世界初始设定.md'),
    'utf8',
  );
  const initVerMatch = initVarMd.match(/卡版本\s*:\s*['"]?([0-9]+\.[0-9]+\.[0-9]+)['"]?/);
  const { Schema } = await loadZodSchemaInMock();
  const parsedEmpty = Schema.parse({});

  assert.equal(pkg.version, '0.1.1', 'package.json 版本必须为 0.1.1');
  assert.equal(cardJson.data.character_version, '0.1.1', 'card.json 版本必须为 0.1.1');
  assert.equal(KS_REGISTRY.meta.version, '0.1.1', 'KS_REGISTRY.meta.version 必须为 0.1.1');
  assert.equal(initVerMatch?.[1], '0.1.1', '0004 [InitVar] 卡版本必须为 0.1.1');
  assert.equal(parsedEmpty.元数据.卡版本, '0.1.1', 'Zod 元数据.卡版本 prefault 必须为 0.1.1');

  // Deliverable 2: World maps[] slot & KS_MAPS
  const demoMaps = KS_REGISTRY.worlds['demo-hub']?.maps;
  assert.ok(Array.isArray(demoMaps) && demoMaps.length >= 1, 'demo-hub 必须包含 maps[] 数组槽位');
  const map0 = demoMaps.find(m => m.id === 'DEMO-MAP-001');
  assert.ok(map0, 'demo-hub.maps 应包含 DEMO-MAP-001');
  assert.equal(map0.kind, 'topology');
  assert.ok(Array.isArray(map0.nodes) && map0.nodes.length >= 2);
  assert.ok(Array.isArray(map0.edges) && map0.edges.length >= 1);
  assert.ok(KS_MAPS['DEMO-MAP-001'], 'KS_MAPS 必须汇总 DEMO-MAP-001');

  const snapshot = getCompiledRegistrySnapshot();
  const validRes = validateWorldMaps(snapshot);
  assert.deepEqual(validRes.errors, [], '官方注册表地图必须通过 validateWorldMaps');
  assert.ok(validRes.mapCount >= 1);

  // Invalid map scenarios must all be blocked
  const missingMaps = structuredClone(snapshot);
  delete missingMaps.worldList[0].maps;
  assert.ok(validateWorldMaps(missingMaps).errors.length >= 1, '缺少 maps 数组必须报错');

  const badKind = structuredClone(snapshot);
  badKind.worldList[0].maps[0].kind = 'unsupported_kind';
  assert.ok(validateWorldMaps(badKind).errors.length >= 1, '非法地图 kind 必须报错');

  const badUrl = structuredClone(snapshot);
  badUrl.worldList[0].maps[0].assetUrl = 'https://pic.91qubaobao.com/leak.png';
  assert.ok(validateWorldMaps(badUrl).errors.length >= 1, '禁链 assetUrl 必须报错');

  const badLocalPath = structuredClone(snapshot);
  badLocalPath.worldList[0].maps[0].assetUrl = 'G:/local/secret.png';
  assert.ok(validateWorldMaps(badLocalPath).errors.length >= 1, '本地盘符路径 assetUrl 必须报错');

  const danglingEdge = structuredClone(snapshot);
  danglingEdge.worldList[0].maps[0].edges[0].to = 'NON-EXISTENT-NODE';
  assert.ok(validateWorldMaps(danglingEdge).errors.length >= 1, '连线引用不存在节点必须报错');
});
