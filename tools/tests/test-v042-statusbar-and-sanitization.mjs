import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  PROJECT_ROOT,
  createMockHost,
  mountHtml,
  runScriptInMockHost,
  loadZodSchemaInMock,
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  hasDirectorMetaParen,
  sanitizePlayerFacingProfileText,
  joinCleanProfileClauses,
  parseCharacterFormatV1,
  buildCharacterPairingIndex,
  resolveCharacterFormAppearance,
} from '../../src/scripts/shared/character-parser.js';
import { getCompiledRegistrySnapshot } from '../../src/registry/index.mjs';

const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const WB_MANIFEST_PATH = path.join(SRC_DIR, 'worldbook', 'manifest.json');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
const FIRST_MES_HTML = fs.readFileSync(path.join(SRC_DIR, 'card', 'first_mes.html'), 'utf8');
const UGLY_PUNCT_RE = /。；|；。|；；|，；|；，/;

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

function makeBaseStat(worldId = 'silver-palace', chapterNum = 2, mode = '主线') {
  const worldNames = {
    'silver-palace': '白银之城',
    'mushoku-tensei': '无职转生',
  };
  return {
    元数据: {
      schema版本: 1,
      卡版本: '0.4.2',
      身份锁定: true,
      当前世界ID: worldId,
      跨界嘉宾配置: { 启用: false, 嘉宾名单: [] },
    },
    世界: {
      作品ID: worldId,
      大版本: worldNames[worldId] || worldId,
      小版本: worldNames[worldId] || worldId,
      章节号: chapterNum,
      章节名: chapterNum === 2 ? '第一章 · 焚尽灰姑娘' : `第${chapterNum}章`,
      地点: { id: 'SP-LOC-001', 显示名: '白银城-爵区-莫格街-数探事务所' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: mode,
    },
    身份: {
      姓名: '侦探搭档',
      身份模式: '自创角色',
      性别与代词: '男',
      所在地点: '白银城-爵区-莫格街-数探事务所',
    },
    持有: {
      金钱: 1500,
      多币种: { cross_beacon: 10 },
      装备: {},
      背包: {},
      素材: {},
      资产: {},
      _收支账本: [],
    },
    剧情状态: {
      当前节点: '事务所晨间整理',
      关键事件: [],
      待处理事件: {},
      线索列表: [],
      章节推进历史: [],
    },
    角色状态: {},
    关系网: {},
    控制: {
      自由模式: mode === '自由模式',
      原著主角处理模式: '存在且不顶替',
      排除角色ID列表: [],
      排除后主线交接策略: '主角顺位接管',
    },
    通讯: { 联系人: {}, 消息记录: {}, 论坛帖子: [], 赏金任务: [] },
  };
}

function makeRoleState(overrides = {}) {
  return {
    显示名: '雾宁',
    代号: '银羽侦探',
    当前形态: '常态',
    可用形态: ['常态'],
    多形态支持: false,
    当前在场: true,
    初始装备已载入: true,
    好感度: 45,
    信任度: 50,
    情欲度: 10,
    当前态度: '合作信任（温和友善 · 保持分寸 · 愿意协同调查）',
    心里话: '案件的线索已经逐渐明朗了。',
    外貌与衣着: undefined,
    外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    衣着覆写: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    已知信息: {},
    即时状态: {},
    背包: { 装备: {}, 背包: {}, 素材: {} },
    ...overrides,
  };
}

function buildLegacyV041StatusHtml() {
  // Replace the v0.4.2 Option A appearanceOutfit section with the exact legacy v0.4.1 structure
  // (duplicate [data-field="roleOutfit"] banner + 4-column grid, NO .ks-status-outfit-grid / NO outfit micro-edit)
  const legacySection = [
    '<section class="ks-status-section">',
    '<h4>外貌与衣着</h4>',
    '<div class="ks-status-detail-grid">',
    '<div class="ks-status-detail"><span>外貌</span><p data-field="roleAppearance">暂无记录</p></div>',
    '<div class="ks-status-detail"><span>服装</span><p data-field="roleOutfit">暂无记录</p></div>',
    '</div>',
    '<div class="ks-status-outfit-strip">',
    '<div><span>上装</span><b data-field="outfitTop">未记录</b></div>',
    '<div><span>下装</span><b data-field="outfitBottom">未记录</b></div>',
    '<div><span>饰品</span><b data-field="outfitAccessory">未记录</b></div>',
    '<div><span>其他</span><b data-field="outfitOther">未记录</b></div>',
    '</div>',
    '</section>',
  ].join('');
  const replaced = STATUS_SHELL_HTML.replace(
    /<section class="ks-status-section" data-ks-section="appearanceOutfit">[\s\S]*?<\/section>/,
    legacySection,
  );
  assert.notEqual(replaced, STATUS_SHELL_HTML, '测试夹具构造失败：未在 status-bar-shell.html 中匹配到 appearanceOutfit 分区');
  assert.ok(replaced.includes('data-field="roleOutfit"'));
  assert.equal(replaced.includes('data-ks-micro-edit="outfit"'), false);
  return replaced;
}

// ============================================================================
// Test 1: Option A «外貌与衣着» + Smart Empty Hide & span2 + Minimal NPC fallback + Legacy v0.4.1 In-Place Upgrade
// ============================================================================
test('v0.4.2 断言①: 方案 A「外貌与衣着」去重复/2×2 网格/空其他自动隐藏+3格 span2/极简 NPC 回退/存量 v0.4.1 楼层免重导原地热升级', async () => {
  // 1. Static HTML & CSS contract in status-bar-shell.html
  assert.equal(STATUS_SHELL_HTML.includes('data-field="roleOutfit"'), false, 'status-bar-shell.html 必须彻底移除重复通栏 data-field="roleOutfit"');
  assert.ok(STATUS_SHELL_HTML.includes('data-field="roleOutfitGrid"'), 'status-bar-shell.html 必须包含 data-field="roleOutfitGrid"');
  assert.ok(STATUS_SHELL_HTML.includes('data-ks-micro-edit="outfit"'), 'status-bar-shell.html 必须包含外貌衣着微编辑按钮 data-ks-micro-edit="outfit"');
  assert.ok(STATUS_SHELL_HTML.includes('data-field="roleOutfitVariantBadge"'), 'status-bar-shell.html 必须包含立绘变体徽章节点');
  assert.ok(STATUS_SHELL_HTML.includes('data-field="roleOutfitOverrideBadge"'), 'status-bar-shell.html 必须包含已微调徽章节点');
  assert.ok(STATUS_SHELL_HTML.includes('.ks-status-outfit-grid,.custom-ks-status-outfit-grid'));
  assert.ok(STATUS_SHELL_HTML.includes('.ks-status-detail--span2'));

  const minimalNpcWb = {
    id: 98001,
    uid: 98001,
    name: '[silver-palace][角色]SP-CHAR-MINIMAL-001 街角报童 详',
    comment: '[silver-palace][角色]SP-CHAR-MINIMAL-001 街角报童 详',
    enabled: true,
    constant: false,
    keys: ['街角报童'],
    content: [
      '基本信息:',
      '  角色ID: SP-CHAR-MINIMAL-001',
      '  姓名: 街角报童',
      '  阵营: 白银城平民',
      '外貌:',
      '- 满脸雀斑的少年，背着鼓鼓囊囊的帆布报袋。',
      '服装:',
      '- 一身洗得发白的粗呢工作装与磨破边缘的鸭舌帽。',
    ].join('\n'),
  };

  const stat = makeBaseStat('silver-palace', 2, '主线');
  stat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleState({
      显示名: '雾宁',
      代号: '银羽侦探',
      当前在场: true,
      外观与衣着: {
        外貌: '旧版 v0.4.1 缓存外观',
        上装: '旧版 v0.4.1 上装',
        下装: '旧版 v0.4.1 黑色百褶短裙与过膝袜',
        饰品: '旧版 v0.4.1 饰品',
        其他: '',
      },
    }),
    'SP-CHAR-FOURCELL-001': makeRoleState({
      显示名: '四格测试员',
      代号: '全槽位测试',
      当前在场: true,
      外观与衣着: {
        外貌: '利落短发与琥珀眼眸。',
        上装: '藏青双排扣风衣',
        下装: '深灰西装长裤与牛津皮鞋',
        饰品: '黄铜怀表与圆框眼镜',
        其他: '腰间常备折叠雨伞与皮革公文包',
      },
      衣着覆写: {
        外貌: '利落短发与琥珀眼眸。',
        上装: '藏青双排扣风衣',
        下装: '深灰西装长裤与牛津皮鞋',
        饰品: '黄铜怀表与圆框眼镜',
        其他: '腰间常备折叠雨伞与皮革公文包',
      },
    }),
    'SP-CHAR-MINIMAL-001': makeRoleState({
      显示名: '街角报童',
      代号: '极简NPC',
      当前在场: true,
    }),
  };

  const env = createMockHost({
    worldbookEntries: [readWbEntryById(220), minimalNpcWb],
    initialMvuData: { stat_data: structuredClone(stat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: buildLegacyV041StatusHtml(), variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 },
    ],
  });

  try {
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mesLegacy = env.document.createElement('div');
    mesLegacy.className = 'mes';
    mesLegacy.setAttribute('mesid', '0');
    mountHtml(mesLegacy, buildLegacyV041StatusHtml());
    const mesLatest = env.document.createElement('div');
    mesLatest.className = 'mes';
    mesLatest.setAttribute('mesid', '1');
    mountHtml(mesLatest, STATUS_SHELL_HTML);
    chatBox.appendChild(mesLegacy);
    chatBox.appendChild(mesLatest);
    env.document.body.appendChild(chatBox);

    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.2');

    // Mirror CSS verified in #ks-console-style
    const consoleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(consoleCss.includes('.ks-status-outfit-grid,.custom-ks-status-outfit-grid'), '#ks-console-style 必须镜像方案 A 网格样式');
    assert.ok(consoleCss.includes('.ks-status-detail--span2'), '#ks-console-style 必须镜像 .ks-status-detail--span2 样式');

    const latestRoot = mesLatest.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(latestRoot);
    latestRoot.querySelector('[data-ks-tab="roles"]').click();

    // 1A. 3-cell character (Munin): roleOutfit absent, other hidden, fallback hidden, 3rd visible sub-cell spans 2 columns, old v0.4.1 skirt replaced by v0.4.2 3D black shorts!
    latestRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    assert.equal(latestRoot.querySelector('[data-field="roleOutfit"]'), null, '方案 A 严禁残留重复通栏 [data-field="roleOutfit"]');
    const topCell = latestRoot.querySelector('[data-ks-outfit-cell="top"]');
    const bottomCell = latestRoot.querySelector('[data-ks-outfit-cell="bottom"]');
    const accCell = latestRoot.querySelector('[data-ks-outfit-cell="accessory"]');
    const otherCell = latestRoot.querySelector('[data-ks-outfit-cell="other"]');
    const fallbackCell = latestRoot.querySelector('[data-ks-outfit-cell="fallbackOutfit"]');
    assert.equal(topCell.hidden, false);
    assert.equal(bottomCell.hidden, false);
    assert.equal(accCell.hidden, false);
    assert.equal(otherCell.hidden, true, '空/无记录的「其他」格必须自动 hidden');
    assert.equal(fallbackCell.hidden, true, '存在分项子格时 fallbackOutfit 必须保持隐藏（0% 重复）');
    const span2Count3 = [topCell, bottomCell, accCell, otherCell].filter(c => c.classList.contains('ks-status-detail--span2')).length;
    assert.equal(span2Count3, 1, '3 项可见子格（奇数）必须自动为末格添加 .ks-status-detail--span2 消除空洞');
    assert.equal(accCell.classList.contains('ks-status-detail--span2'), true, '第 3 项「饰品」应自动跨双列');
    assert.ok(latestRoot.querySelector('[data-field="outfitBottom"]').textContent.includes('黑色短裤'), 'v0.4.1 旧存档热更新后应立刻显示雾宁新版黑色短裤下装');

    // 1B. 4-cell character: all 4 visible & ZERO .ks-status-detail--span2
    latestRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-FOURCELL-001"]').click();
    assert.equal(otherCell.hidden, false, '非空「其他」格应正常展示');
    assert.equal(fallbackCell.hidden, true);
    const span2Count4 = [topCell, bottomCell, accCell, otherCell].filter(c => c.classList.contains('ks-status-detail--span2')).length;
    assert.equal(span2Count4, 0, '4 项可见子格（偶数）不应保留 .ks-status-detail--span2');

    // 1C. Minimal NPC (single-paragraph outfit with no sub-slot breakdown): zero duplicate roleOutfit, odd-count span2 & resolveCharacterFormAppearance fallbackOutfit!
    latestRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MINIMAL-001"]').click();
    assert.equal(latestRoot.querySelector('[data-field="roleOutfit"]'), null);
    const minimalVisibleSubs = [topCell, bottomCell, accCell, otherCell].filter(c => !c.hidden);
    assert.ok(minimalVisibleSubs.length >= 1 || fallbackCell.hidden === false, '极简配角必须至少渲染 1 个衣着格或通栏回退格');
    if (minimalVisibleSubs.length % 2 === 1) {
      assert.equal(
        minimalVisibleSubs[minimalVisibleSubs.length - 1].classList.contains('ks-status-detail--span2'),
        true,
        '极简配角奇数可见衣着格必须自动 span2 铺满无空洞',
      );
    }
    const pureFallbackApp = resolveCharacterFormAppearance({
      appearance: '满脸雀斑的少年。',
      outfitLines: ['一身洗得发白的粗呢工作装与鸭舌帽。'],
    });
    assert.equal(pureFallbackApp.hasSubItems, false, '无分项子格时 hasSubItems 必须为 false');
    assert.equal(pureFallbackApp.fallbackOutfit, '一身洗得发白的粗呢工作装与鸭舌帽', '无分项子格时 fallbackOutfit 必须自动回退为整段清洗文案');

    // 1D. Legacy v0.4.1 floor DOM auto-upgraded in-place with ZERO innerHTML!
    const legacyRoot = mesLegacy.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(legacyRoot);
    legacyRoot.querySelector('[data-ks-tab="roles"]').click();
    legacyRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    assert.equal(legacyRoot.querySelector('[data-field="roleOutfit"]'), null, '存量 v0.4.1 旧楼层热更新后必须原地移除 [data-field="roleOutfit"]');
    assert.ok(legacyRoot.querySelector('[data-field="roleOutfitGrid"]'), '存量 v0.4.1 旧楼层必须原地升级出 .ks-status-outfit-grid');
    assert.ok(legacyRoot.querySelector('[data-ks-micro-edit="outfit"]'), '存量 v0.4.1 旧楼层必须原地补齐 ✎ 外貌衣着微编辑按钮');
    assert.ok(legacyRoot.querySelector('[data-field="roleOutfitVariantBadge"]'), '存量 v0.4.1 旧楼层必须补齐立绘变体徽章');
    assert.ok(legacyRoot.querySelector('[data-field="roleOutfitOverrideBadge"]'), '存量 v0.4.1 旧楼层必须补齐已微调徽章');
    assert.ok(legacyRoot.querySelector('[data-field="outfitBottom"]').textContent.includes('黑色连裤丝袜（黑丝）'), '旧楼层原地升级后必须同步展示雾宁黑丝下装');
    assert.equal(env.document._innerHtmlWriteCount, 0, '方案 A 水合与旧楼层原地热升级必须严格 0 innerHTML');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 2: ✎ Outfit Micro-Edit Modal + Zod v0.4.2 衣着覆写 + Reset Default + Historical Read-Only Block
// ============================================================================
test('v0.4.2 断言②: ✎ 外貌衣着微编辑纯 DOM 弹窗保存（Zod 衣着覆写 + 已微调徽章）、恢复原档默认与历史楼层只读拦截', async () => {
  // 2A. Zod v0.4.2 schema backward-compat + persistence for 衣着覆写
  const { Schema } = await loadZodSchemaInMock();
  const parsedLegacyRole = Schema.parse({
    元数据: { 卡版本: '0.4.2' },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        当前形态: '常态',
      },
    },
  });
  assert.deepEqual(
    parsedLegacyRole.角色状态['SP-CHAR-MUNIN-001'].衣着覆写,
    { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    'Zod v0.4.2 必须为旧档角色无损 prefault 5 键空 衣着覆写',
  );
  const parsedCustom = Schema.parse({
    元数据: { 卡版本: '0.4.2' },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        当前形态: '常态',
        衣着覆写: { 上装: '雨夜米色针织毛衣', 其他: '手捧热可可' },
      },
    },
  });
  assert.equal(parsedCustom.角色状态['SP-CHAR-MUNIN-001'].衣着覆写.上装, '雨夜米色针织毛衣');
  assert.equal(parsedCustom.角色状态['SP-CHAR-MUNIN-001'].衣着覆写.其他, '手捧热可可');
  assert.equal(parsedCustom.角色状态['SP-CHAR-MUNIN-001'].衣着覆写.下装, '');

  // 2B. Runtime DOM modal save / reset / historical floor block
  const stat = makeBaseStat('silver-palace', 2, '主线');
  stat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleState({ 显示名: '雾宁', 代号: '银羽侦探', 当前在场: true }),
  };

  const env = createMockHost({
    worldbookEntries: [readWbEntryById(220)],
    initialMvuData: { stat_data: structuredClone(stat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 },
    ],
  });

  try {
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mesHist = env.document.createElement('div');
    mesHist.className = 'mes';
    mesHist.setAttribute('mesid', '0');
    mountHtml(mesHist, STATUS_SHELL_HTML);
    const mesLatest = env.document.createElement('div');
    mesLatest.className = 'mes';
    mesLatest.setAttribute('mesid', '1');
    mountHtml(mesLatest, STATUS_SHELL_HTML);
    chatBox.appendChild(mesHist);
    chatBox.appendChild(mesLatest);
    env.document.body.appendChild(chatBox);

    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;

    const latestRoot = mesLatest.querySelector('.ks-status-root[data-ks-status="1"]');
    const histRoot = mesHist.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(histRoot);
    api.hydrateStatusBar(latestRoot);

    latestRoot.querySelector('[data-ks-tab="roles"]').click();
    latestRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    const overrideBadge = latestRoot.querySelector('[data-field="roleOutfitOverrideBadge"]');
    assert.equal(overrideBadge.hidden, true, '未微调时「已微调」徽章必须隐藏');

    // Click ✎ on latest floor -> modal opens!
    const editBtnLatest = latestRoot.querySelector('[data-ks-micro-edit="outfit"]');
    assert.ok(editBtnLatest, '必须渲染 [data-ks-micro-edit="outfit"] 按钮');
    editBtnLatest.click();
    await flushMicrotasks(4);

    const form = env.document.querySelector('[data-ks-outfit-edit-form="SP-CHAR-MUNIN-001"]');
    assert.ok(form, '点击 ✎ 必须打开纯 DOM 外貌衣着微编辑弹窗');
    const topInput = form.querySelector('[data-ks-outfit-input="上装"]');
    const otherInput = form.querySelector('[data-ks-outfit-input="其他"]');
    assert.ok(topInput && otherInput);
    topInput.value = '深蓝暗纹维多利亚礼服上衣';
    otherInput.value = '左襟别着一朵白山茶胸针';
    env.document.querySelector('[data-ks-outfit-action="save"]').click();
    await flushMicrotasks(8);

    const afterSaveStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data;
    assert.equal(afterSaveStat.角色状态['SP-CHAR-MUNIN-001'].衣着覆写.上装, '深蓝暗纹维多利亚礼服上衣');
    assert.equal(afterSaveStat.角色状态['SP-CHAR-MUNIN-001'].衣着覆写.其他, '左襟别着一朵白山茶胸针');
    assert.equal(afterSaveStat.角色状态['SP-CHAR-MUNIN-001'].外观与衣着.上装, '深蓝暗纹维多利亚礼服上衣');
    assert.equal(overrideBadge.hidden, false, '保存覆写后必须展示「已微调」徽章');
    assert.equal(latestRoot.querySelector('[data-ks-outfit-cell="other"]').hidden, false, '写入非空「其他」后该格必须立即可见');
    assert.ok(latestRoot.querySelector('[data-field="outfitTop"]').textContent.includes('深蓝暗纹维多利亚礼服上衣'));

    // Re-open modal & click 「恢复原档默认」 -> clears 衣着覆写 & restores 3D default!
    editBtnLatest.click();
    await flushMicrotasks(4);
    env.document.querySelector('[data-ks-outfit-action="reset"]').click();
    await flushMicrotasks(8);

    const afterResetStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data;
    assert.deepEqual(
      afterResetStat.角色状态['SP-CHAR-MUNIN-001'].衣着覆写,
      { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
      '点击「恢复原档默认」必须清空 5 键 衣着覆写',
    );
    assert.equal(overrideBadge.hidden, true, '恢复原档默认后「已微调」徽章必须隐藏');
    assert.equal(latestRoot.querySelector('[data-ks-outfit-cell="other"]').hidden, true, '恢复原档默认后空「其他」格必须重新隐藏');
    assert.ok(latestRoot.querySelector('[data-field="outfitTop"]').textContent.includes('披肩短斗篷外套'));

    // Historical floor (mesid="0") MUST disable button AND block outfit edit modal!
    histRoot.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(histRoot.getAttribute('data-ks-readonly'), 'true', '历史楼层根节点必须标记 data-ks-readonly="true"');
    const editBtnHist = histRoot.querySelector('[data-ks-micro-edit="outfit"]');
    assert.ok(editBtnHist);
    assert.equal(editBtnHist.disabled, true, '历史楼层 ✎ 按钮必须置灰禁用');
    const toastCountBefore = env.spies.toasts.length;
    editBtnHist.click();
    const directHistRes = api.openOutfitMicroEditModal('SP-CHAR-MUNIN-001', editBtnHist, { sourceRoot: histRoot });
    await flushMicrotasks(4);
    assert.equal(directHistRes, null, '历史只读楼层调用 openOutfitMicroEditModal 必须直接返回 null');
    assert.equal(
      Boolean(env.document.querySelector('[data-ks-outfit-edit-form]')),
      false,
      '历史只读楼层点击 ✎ 严禁打开外貌衣着微编辑弹窗',
    );
    assert.ok(
      env.spies.toasts.slice(toastCountBefore).some(t => String(t.message || '').includes('历史楼层')),
      '历史只读楼层拦截应弹出只读提示',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 3: Director Meta-Parenthetical Scrub & Zero 。； Across ALL 275 Character Entries (149 Chars) + Registry
// ============================================================================
test('v0.4.2 断言③: AI 导演括号元指令剥离（保留正常服装/设定括号）与全库 275 份角色档案（149 角色）0 导演括号 / 0 。；门禁', () => {
  // 3A. Unit checks: strips director meta-parens, preserves normal costume/lore parens, kills 。；
  const dirtySample = [
    '深褐色长靴（靴内垫着厚软布衬垫）（未到高幕真相揭晓前仅写微动作与鞋履细节，不提前解释病因）。',
    '高腰修身包臀黑色短裤，内搭微透肤色质感的黑色连裤丝袜（黑丝）（日常助手态暂缺完整全身立绘细部，高幕觉醒形态严格收于下方阶段差异）。',
    '头戴炭黑宽檐侦探礼帽（绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇）（写作提示：高幕觉醒变化见阶段差异）。',
  ];
  assert.equal(hasDirectorMetaParen('（未到高幕真相揭晓前仅写微动作与鞋履细节，不提前解释病因）'), true);
  assert.equal(hasDirectorMetaParen('（日常助手态暂缺完整全身立绘细部，高幕觉醒形态严格收于下方阶段差异）'), true);
  assert.equal(hasDirectorMetaParen('（绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇）'), false);
  assert.equal(hasDirectorMetaParen('（靴内垫着厚软布衬垫）'), false);
  assert.equal(hasDirectorMetaParen('（黑丝）'), false);

  const cleanedJoined = joinCleanProfileClauses(dirtySample);
  assert.equal(hasDirectorMetaParen(cleanedJoined), false, `清洗后不得残留导演括号：${cleanedJoined}`);
  assert.equal(UGLY_PUNCT_RE.test(cleanedJoined), false, `joinCleanProfileClauses 严禁产生 。；/；； 病句：${cleanedJoined}`);
  assert.ok(cleanedJoined.includes('（靴内垫着厚软布衬垫）'), '必须保留正常设定括号（靴内垫着厚软布衬垫）');
  assert.ok(cleanedJoined.includes('（黑丝）'), '必须保留正常服装括号（黑丝）');
  assert.ok(cleanedJoined.includes('（绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇）'), '必须保留正常礼帽描写括号');
  assert.equal(sanitizePlayerFacingProfileText('动作利落规整。；下装：黑色短裤。；；').includes('。；'), false);

  // 3B. Real 0224 Cinderella check
  const wb224 = readWbEntryById(224);
  const parsed224 = parseCharacterFormatV1(wb224.content, { id: 224, name: wb224.name });
  const cindCombined = Object.values(parsed224.appearanceSummary || {}).join('\n');
  assert.equal(hasDirectorMetaParen(cindCombined), false, `0224 厄什栗玩家面外观严禁含导演括号：${cindCombined}`);
  assert.equal(UGLY_PUNCT_RE.test(cindCombined), false, `0224 厄什栗玩家面外观严禁含 。；：${cindCombined}`);
  assert.ok(cindCombined.includes('厚软布衬垫'), '0224 厄什栗正常鞋履细节描写必须完整保留');

  // 3C. Full corpus sweep across ALL 275 character worldbook entries (149 characters) + KS_REGISTRY!
  const wbManifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const charEntries = wbManifest.entries
    .filter(e => String(e.contentFile || '').includes('/characters/'))
    .map(e => ({
      id: e.id,
      comment: e.comment,
      contentFile: e.contentFile,
      content: fs.readFileSync(path.join(SRC_DIR, e.contentFile), 'utf8'),
    }));
  assert.equal(charEntries.length, 275, `四世界角色世界书档案应为 275 份，实际 ${charEntries.length}`);

  const pairingIndex = buildCharacterPairingIndex(charEntries);
  assert.equal(Object.keys(pairingIndex).length, 149, '角色配对索引应精确覆盖 149 名角色');

  const metaViolations = [];
  const punctViolations = [];
  const inspectText = (label, text) => {
    const s = String(text || '');
    if (!s) return;
    if (hasDirectorMetaParen(s)) metaViolations.push(`${label}: ${s.slice(0, 140)}`);
    if (UGLY_PUNCT_RE.test(s)) punctViolations.push(`${label}: ${s.slice(0, 140)}`);
  };

  for (const entry of charEntries) {
    const parsed = parseCharacterFormatV1(entry.content, { id: entry.id, name: entry.comment });
    for (const [k, v] of Object.entries(parsed.appearanceSummary || {})) {
      inspectText(`wb#${entry.id}.appearanceSummary.${k}`, v);
    }
    inspectText(`wb#${entry.id}.sections.外貌`, parsed.sections?.外貌);
    inspectText(`wb#${entry.id}.sections.服装`, parsed.sections?.服装);
    for (const [k, v] of Object.entries(parsed.basicInfo?.extensions || {})) {
      inspectText(`wb#${entry.id}.extensions.${k}`, v);
    }
    for (const [k, v] of Object.entries(parsed.abilitiesMap || {})) {
      inspectText(`wb#${entry.id}.abilities.${k}`, v);
    }
    for (const group of ['equip', 'backpack', 'materials']) {
      for (const [k, item] of Object.entries(parsed.initialLoadout?.[group] || {})) {
        inspectText(`wb#${entry.id}.loadout.${group}.${k}`, item?.描述 || item?.名称 || '');
      }
    }
    const rels = parsed.relationshipClues;
    if (Array.isArray(rels)) {
      for (const rel of rels) {
        inspectText(`wb#${entry.id}.rel.${rel.target}`, Array.isArray(rel.notes) ? rel.notes.join('；') : rel.summary);
      }
    } else if (rels && typeof rels === 'object') {
      for (const [rk, rv] of Object.entries(rels)) {
        const relTxt = typeof rv === 'string' ? rv : (Array.isArray(rv?.notes) ? rv.notes.join('；') : JSON.stringify(rv || ''));
        inspectText(`wb#${entry.id}.rel.${rk}`, relTxt);
      }
    }
    for (const [formName, formApp] of Object.entries(parsed.formAppearances || {})) {
      for (const [fk, fv] of Object.entries(formApp || {})) {
        inspectText(`wb#${entry.id}.formAppearances.${formName}.${fk}`, fv);
      }
    }
  }

  const reg = getCompiledRegistrySnapshot();
  for (const [cid, ch] of Object.entries(reg.characters || {})) {
    for (const [formName, formApp] of Object.entries(ch.formAppearanceOverrides || {})) {
      for (const [fk, fv] of Object.entries(formApp || {})) {
        inspectText(`reg.${cid}.formAppearanceOverrides.${formName}.${fk}`, fv);
      }
    }
  }
  for (const [wid, w] of Object.entries(reg.worlds || {})) {
    for (const protag of w.protagonists || []) {
      for (const [fk, fv] of Object.entries(protag.appearance || {})) {
        inspectText(`reg.${wid}.protagonist.${protag.id}.appearance.${fk}`, fv);
      }
    }
  }

  assert.deepEqual(metaViolations, [], `全库玩家面存在导演元指令括号残留（${metaViolations.length} 处）：\n${metaViolations.slice(0, 8).join('\n')}`);
  assert.deepEqual(punctViolations, [], `全库玩家面存在 。；/；； 标点拼接残留（${punctViolations.length} 处）：\n${punctViolations.slice(0, 8).join('\n')}`);
});

// ============================================================================
// Test 4: SP-C01 Airship Timeline Isolation (Cinderella Hidden in Mainline SP-C01, Present in SP-C02 & Free Mode)
// ============================================================================
test('v0.4.2 断言④: SP-C01 浮行之宫时间线隔离（主线序章仅 5 位在场可选、厄什栗严禁出现与写入 0 楼；SP-C02 保持默认在场；自由模式开放）', async () => {
  const reg = getCompiledRegistrySnapshot();
  const cindReg = reg.characters['SP-CHAR-CINDERELLA-001'];
  assert.equal(cindReg.firstVisibleChapter, 2, 'SP-CHAR-CINDERELLA-001.firstVisibleChapter 必须为 2 (SP-C02)');
  assert.deepEqual(cindReg.formUnlockChapters, { 厄什栗: 2, 灰姑娘: 3 }, 'SP-CHAR-CINDERELLA-001.formUnlockChapters 必须为 { 厄什栗: 2, 灰姑娘: 3 }');

  const expectedSpC01Ids = [
    'SP-CHAR-AUGURIA-001',
    'SP-CHAR-FELIANA-001',
    'SP-CHAR-HUGIN-001',
    'SP-CHAR-MUNIN-001',
    'SP-CHAR-PARAFFIN-001',
  ];
  const actualSpC01Ids = Object.values(reg.characters)
    .filter(c => c.worldId === 'silver-palace' && !c.defaultDisabled && (c.firstVisibleChapter == null || c.firstVisibleChapter <= 1))
    .map(c => c.id)
    .sort();
  assert.deepEqual(actualSpC01Ids, expectedSpC01Ids, '白银之城 SP-C01 可见角色必须严格限定为 5 位三年前飞艇序章角色');

  const { Schema } = await loadZodSchemaInMock();

  // 4A. Mainline SP-C01 (Chapter 1) picker & Floor 0 lock -> strictly excludes Cinderella, Afu, Lauren!
  const envC01 = createMockHost({
    firstMes: FIRST_MES_HTML,
    userName: '三年前飞艇宾客',
    initialMvuData: { stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.2', 身份锁定: false } } },
  });
  try {
    mountHtml(envC01.document.body, FIRST_MES_HTML);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envC01);
    await flushMicrotasks(8);
    const openingApi = envC01.HOST.__KS_OPENING__;
    assert.equal(openingApi.version, '0.4.2');

    // Default SP-C02 (Chapter 2) MUST have Cinderella present & selectable!
    assert.equal(openingApi.getState().draft.chapterNum, 2);
    envC01.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.ok(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'), '默认 SP-C02 必须展示厄什栗同行卡片');
    assert.equal(openingApi.getState().draft.companions['SP-CHAR-CINDERELLA-001']?.present, true, '默认 SP-C02 厄什栗必须默认在场');

    // Switch to SP-C01 (Chapter 1 Prologue) in Mainline!
    const chSel = envC01.document.querySelector('select[data-ks-field="chapterNum"]');
    chSel.value = '1';
    chSel.dispatchEvent(new envC01.HOST.Event('change', { bubbles: true }));
    envC01.document.querySelector('[data-ks-comp-filter="all"]')?.click();

    const spC01Cards = envC01.document.querySelectorAll('[data-ks-companion-card]')
      .map(el => el.getAttribute('data-ks-companion-card'))
      .sort();
    assert.deepEqual(spC01Cards, expectedSpC01Ids, `主线 SP-C01 同行选择器必须严格仅展示 5 位飞艇序章角色，实际：${spC01Cards.join(', ')}`);
    assert.equal(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'), null, '主线 SP-C01 严禁渲染厄什栗');
    assert.equal(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-AFU-001"]'), null, '主线 SP-C01 严禁渲染阿芙');
    assert.equal(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-LAUREN-001"]'), null, '主线 SP-C01 严禁渲染劳伦');

    // Free Mode toggle in SP-C01 re-opens Cinderella; switching back to Mainline hides her again!
    envC01.document.querySelector('[data-ks-play-mode="free"]').click();
    envC01.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.ok(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'), '自由模式在 SP-C01 下应解除时间线门控开放厄什栗');
    envC01.document.querySelector('[data-ks-play-mode="mainline"]').click();
    envC01.document.querySelector('[data-ks-comp-filter="all"]')?.click();
    assert.equal(envC01.document.querySelector('[data-ks-companion-card="SP-CHAR-CINDERELLA-001"]'), null, '切回主线 SP-C01 后厄什栗必须再次严格隐藏');

    // Lock SP-C01 Floor 0 -> Cinderella MUST NOT exist in 角色状态!
    const lockResC01 = await openingApi.lockOpening(null, { autoSend: false });
    assert.equal(lockResC01?.ok, true);
    const statC01 = Schema.parse(envC01.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statC01.世界.章节号, 1);
    assert.equal(statC01.角色状态['SP-CHAR-CINDERELLA-001'], undefined, '主线 SP-C01 锁定后 Floor 0 角色状态严禁写入厄什栗');
    assert.equal(statC01.角色状态['SP-CHAR-AFU-001'], undefined, '主线 SP-C01 锁定后 Floor 0 角色状态严禁写入阿芙');
    assert.ok(statC01.角色状态['SP-CHAR-AUGURIA-001']?.当前在场 === true, '主线 SP-C01 锁定后奥古莉亚三世应在场');
    assert.ok(statC01.角色状态['SP-CHAR-HUGIN-001']?.当前在场 === true, '主线 SP-C01 锁定后海基应在场');
  } finally {
    envC01.HOST.__KS_OPENING__?.destroy?.();
    envC01.cleanupAllTimers();
  }

  // 4B. Default SP-C02 (Chapter 2) Mainline lock -> Cinderella IS default present with 衣着覆写!
  const envC02 = createMockHost({
    firstMes: FIRST_MES_HTML,
    userName: '莫格街搭档',
    initialMvuData: { stat_data: { 元数据: { schema版本: 1, 卡版本: '0.4.2', 身份锁定: false } } },
  });
  try {
    mountHtml(envC02.document.body, FIRST_MES_HTML);
    await runScriptInMockHost('src/scripts/01_ks_opening.js', envC02);
    await flushMicrotasks(8);
    const lockResC02 = await envC02.HOST.__KS_OPENING__.lockOpening(null, { autoSend: false });
    assert.equal(lockResC02?.ok, true);
    const statC02 = Schema.parse(envC02.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statC02.世界.章节号, 2);
    const cindC02 = statC02.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(cindC02 && cindC02.当前在场 === true, '默认 SP-C02 锁定后厄什栗必须默认在场');
    assert.equal(cindC02.当前形态, '厄什栗');
    assert.deepEqual([...cindC02.可用形态], ['厄什栗']);
    assert.deepEqual(cindC02.衣着覆写, { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' });
  } finally {
    envC02.HOST.__KS_OPENING__?.destroy?.();
    envC02.cleanupAllTimers();
  }
});

// ============================================================================
// Test 5: Sticky Rail + Scroll Fade CSS + Multi-Form Outfit Sync + Variant Badge + Munin 3D Outfit
// ============================================================================
test('v0.4.2 断言⑤: 吸顶角色轨与滚边柔隐 CSS、希露菲/艾莉丝/灰姑娘多形态外貌衣着联动、立绘变体徽章（安全模式自动隐藏）与雾宁 3D 黑短裤黑丝服饰', async () => {
  // 5A. Verify Sticky Role Rail + Scroll Edge Fade + Preserved 360x800 Bottom Lock in BOTH status-bar-shell.html & 02_ks_console.js
  const consoleSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '02_ks_console.js'), 'utf8');
  for (const [label, cssSrc] of [['status-bar-shell.html', STATUS_SHELL_HTML], ['02_ks_console.js', consoleSrc]]) {
    assert.ok(
      /\.ks-status-relation-rail,\.custom-ks-status-relation-rail\{[^}]*position:sticky[^}]*top:-1px[^}]*z-index:16/.test(cssSrc)
      || /\[data-ks-status="1"\]\s+\.ks-status-relation-rail[^{]*\{[^}]*position:sticky!important[^}]*top:-1px!important[^}]*z-index:16!important/.test(cssSrc),
      `断言⑤(${label}): 必须声明 Round 2 实心零漏缝吸顶角色轨 position:sticky;top:-1px;z-index:16`,
    );
    assert.ok(
      cssSrc.includes('background:#0b1120') && cssSrc.includes('white-space:normal'),
      `断言⑤(${label}): 必须声明实心不透明 #0b1120 吸顶底色与抗 pre-wrap 的 white-space:normal`,
    );
    assert.ok(
      cssSrc.includes('.ks-status-relation-rail::after,.custom-ks-status-relation-rail::after')
      || cssSrc.includes('.ks-status-relation-rail::after'),
      `断言⑤(${label}): 必须声明吸顶角色轨底缘 ::after 柔和渐隐帘幕`,
    );
    assert.ok(
      cssSrc.includes('flex-wrap:nowrap') && cssSrc.includes('flex:1 1 0%'),
      `断言⑤(${label}): 必须声明 .ks-status-sec-head 不折行与 .ks-status-sec-title-group flex:1 1 0% 锁住右上角 [✎]`,
    );
    assert.ok(
      cssSrc.includes('scroll-padding-top:44px') && cssSrc.includes('mask-image:linear-gradient(180deg,'),
      `断言⑤(${label}): 必须声明 .ks-status-scroll 边缘柔隐与 scroll-padding-top`,
    );
    assert.ok(
      cssSrc.includes('calc(100dvh - 274px)'),
      `断言⑤(${label}): 必须完整保留 v0.4.1 360×800 窄屏底栏 4 Tab 锁底规则 calc(100dvh - 274px)`,
    );
  }

  // 5B. Direct parser verification of multi-form appearances (Sylphy / Eris / Cinderella)
  const reg = getCompiledRegistrySnapshot();
  const wbSylphy = readWbEntryById(542);
  const wbEris = readWbEntryById(546);
  const wbCind = readWbEntryById(224);
  const wbMunin = readWbEntryById(220);

  const pSylphy = parseCharacterFormatV1(wbSylphy.content, { id: 542, name: wbSylphy.name });
  const sylChild = resolveCharacterFormAppearance(pSylphy, '幼年', reg.characters['MT-CHAR-SYLPHY-001']?.formAppearanceOverrides);
  const sylFitz = resolveCharacterFormAppearance(pSylphy, '菲兹学长', reg.characters['MT-CHAR-SYLPHY-001']?.formAppearanceOverrides);
  const sylMarried = resolveCharacterFormAppearance(pSylphy, '婚后', reg.characters['MT-CHAR-SYLPHY-001']?.formAppearanceOverrides);
  assert.notEqual(
    JSON.stringify([sylChild.外貌, sylChild.上装, sylChild.饰品]),
    JSON.stringify([sylFitz.外貌, sylFitz.上装, sylFitz.饰品]),
    '希露菲叶特「幼年」与「菲兹学长」形态外貌/衣着必须明显区分',
  );
  assert.notEqual(
    JSON.stringify([sylFitz.外貌, sylFitz.上装, sylFitz.饰品]),
    JSON.stringify([sylMarried.外貌, sylMarried.上装, sylMarried.饰品]),
    '希露菲叶特「菲兹学长」与「婚后」形态外貌/衣着必须明显区分',
  );

  // 5C. Runtime Status Bar check: Munin 3D outfit, non-default variant badge + safeMode hide, and live switchCharacterForm!
  const freeStat = makeBaseStat('silver-palace', 3, '自由模式');
  freeStat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleState({ 显示名: '雾宁', 代号: '银羽侦探', 当前在场: true }),
    'SP-CHAR-CINDERELLA-001': makeRoleState({
      显示名: '厄什栗',
      代号: '砾区助手',
      当前形态: '厄什栗',
      可用形态: ['厄什栗', '灰姑娘'],
      多形态支持: true,
      当前在场: true,
    }),
    'MT-CHAR-SYLPHY-001': makeRoleState({
      显示名: '希露菲叶特',
      代号: '菲兹学长',
      当前形态: '幼年',
      可用形态: ['幼年', '菲兹学长', '婚后'],
      多形态支持: true,
      当前在场: true,
    }),
    'MT-CHAR-ERIS-001': makeRoleState({
      显示名: '艾莉丝·伯雷亚斯·格雷拉特',
      代号: '狂剑王',
      当前形态: '少年旅途',
      可用形态: ['少年旅途', '狂剑王'],
      多形态支持: true,
      当前在场: true,
    }),
  };

  const env = createMockHost({
    worldbookEntries: [wbMunin, wbCind, wbSylphy, wbEris],
    initialMvuData: { stat_data: structuredClone(freeStat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(freeStat) }], swipe_id: 0 },
    ],
  });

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
    const root = mes0.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();

    // 1. Munin 3D canon outfit verification (black shorts + semi-sheer black pantyhose + right thigh holster strap!)
    root.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    const muninApp = root.querySelector('[data-field="roleAppearance"]').textContent;
    const muninTop = root.querySelector('[data-field="outfitTop"]').textContent;
    const muninBottom = root.querySelector('[data-field="outfitBottom"]').textContent;
    const muninAcc = root.querySelector('[data-field="outfitAccessory"]').textContent;
    assert.ok(muninApp.includes('浅银白色长发') && muninApp.includes('猩红圆点'), `雾宁外貌应匹配 3D 实锤描述，实际：${muninApp}`);
    assert.ok(muninTop.includes('亮紫罗兰内衬') && muninTop.includes('白色竖褶衬衫'), `雾宁上装应匹配 3D 描述，实际：${muninTop}`);
    assert.ok(muninBottom.includes('高腰修身包臀黑色短裤'), `雾宁下装必须包含高腰修身包臀黑色短裤，实际：${muninBottom}`);
    assert.ok(muninBottom.includes('黑色连裤丝袜（黑丝）'), `雾宁下装必须包含微透黑色连裤丝袜（黑丝），实际：${muninBottom}`);
    assert.ok(muninBottom.includes('深色皮革战术腿环与枪套绑带'), `雾宁下装必须包含右大腿战术腿环与枪套绑带，实际：${muninBottom}`);
    assert.ok(muninAcc.includes('绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇'), `雾宁饰品必须完整保留礼帽描写括号，实际：${muninAcc}`);

    // 2. Non-default portrait variant badge (visible when !isDefault & !safeMode; hidden on default or safeMode!)
    const variantBadge = root.querySelector('[data-field="roleOutfitVariantBadge"]');
    api.setSafeMode(false);
    api.hydrateStatusBar(root);
    assert.equal(variantBadge.hidden, true, '默认常服立绘时立绘变体徽章必须隐藏');

    const muninCat = api.getCharacterVariantCatalog('SP-CHAR-MUNIN-001', '', { safeMode: false });
    const formalVar = muninCat.find(v => v.id === 'sp_munin_formal') || muninCat.find(v => !v.isDefault && v.id !== 'default');
    assert.ok(formalVar, '雾宁应存在非默认立绘变体（如 sp_munin_formal）用于徽章回归');
    api.selectCharacterVariant('SP-CHAR-MUNIN-001', formalVar.id);
    api.hydrateStatusBar(root);
    assert.equal(variantBadge.hidden, false, '切换至非默认立绘变体时必须展示 [当前立绘：...] 徽章');
    assert.ok(
      (variantBadge.textContent || '').startsWith('当前立绘：') && !variantBadge.textContent.includes('雾宁·'),
      `立绘徽章应以「当前立绘：」开头并精简前导角色名，实际：${variantBadge.textContent}`,
    );

    // Private/NSFW variant shows badge when safeMode=false, and automatically hides back to default when safeMode=true!
    const safeCatIds = new Set(api.getCharacterVariantCatalog('SP-CHAR-MUNIN-001', '', { safeMode: true }).map(v => v.id));
    const nsfwVar = muninCat.find(v => !safeCatIds.has(v.id));
    assert.ok(nsfwVar, '雾宁应存在安全模式受控私密变体（如 sp_munin_undress / sp_munin_nsfw）用于老板键隐藏回归');
    api.selectCharacterVariant('SP-CHAR-MUNIN-001', nsfwVar.id);
    api.hydrateStatusBar(root);
    assert.equal(variantBadge.hidden, false, '非安全模式切换至私密变体时必须展示立绘变体徽章');
    api.setSafeMode(true);
    api.hydrateStatusBar(root);
    assert.equal(variantBadge.hidden, true, '开启老板键（安全模式）时私密变体回退默认立绘，徽章必须自动隐藏');
    api.setSafeMode(false);
    api.resetCharacterVariantAuto('SP-CHAR-MUNIN-001');
    api.hydrateStatusBar(root);
    assert.equal(variantBadge.hidden, true, '恢复自动默认立绘后变体徽章必须重新隐藏');

    const snapshotRoleOutfitDom = () => ({
      app: root.querySelector('[data-field="roleAppearance"]').textContent,
      top: root.querySelector('[data-field="outfitTop"]').textContent,
      bottom: root.querySelector('[data-field="outfitBottom"]').textContent,
      acc: root.querySelector('[data-field="outfitAccessory"]').textContent,
    });

    // 3. Multi-form sync: Sylphy (幼年 -> 菲兹学长 -> 婚后)
    root.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-SYLPHY-001"]').click();
    const syl1 = snapshotRoleOutfitDom();
    await api.switchCharacterForm('MT-CHAR-SYLPHY-001', '菲兹学长');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);
    const syl2 = snapshotRoleOutfitDom();
    await api.switchCharacterForm('MT-CHAR-SYLPHY-001', '婚后');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);
    const syl3 = snapshotRoleOutfitDom();
    assert.notEqual(JSON.stringify(syl1), JSON.stringify(syl2), '希露菲切换「幼年 -> 菲兹学长」必须联动刷新外貌与衣着');
    assert.notEqual(JSON.stringify(syl2), JSON.stringify(syl3), '希露菲切换「菲兹学长 -> 婚后」必须联动刷新外貌与衣着');
    const sylMvuApp = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['MT-CHAR-SYLPHY-001'].外观与衣着;
    assert.equal(sylMvuApp.外貌, syl3.app, '切形态后（无自定义衣着覆写时）必须同步更新 MVU 外观与衣着');

    // 4. Multi-form sync: Eris (少年旅途 -> 狂剑王)
    root.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-ERIS-001"]').click();
    const eris1 = snapshotRoleOutfitDom();
    await api.switchCharacterForm('MT-CHAR-ERIS-001', '狂剑王');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);
    const eris2 = snapshotRoleOutfitDom();
    assert.notEqual(JSON.stringify(eris1), JSON.stringify(eris2), '艾莉丝切换「少年旅途 -> 狂剑王」必须联动刷新外貌与衣着');

    // 5. Multi-form sync: Cinderella (厄什栗 -> 灰姑娘 -> 厄什栗)
    root.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    const cind1 = snapshotRoleOutfitDom();
    await api.switchCharacterForm('SP-CHAR-CINDERELLA-001', '灰姑娘');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);
    const cind2 = snapshotRoleOutfitDom();
    assert.notEqual(JSON.stringify(cind1), JSON.stringify(cind2), '厄什栗切换至「灰姑娘」必须联动刷新觉醒态外貌与衣着');
    assert.equal(hasDirectorMetaParen(JSON.stringify(cind2)), false, '灰姑娘形态外观严禁残留导演括号');
    assert.equal(UGLY_PUNCT_RE.test(JSON.stringify(cind2)), false, '灰姑娘形态外观严禁残留 。；');
    await api.switchCharacterForm('SP-CHAR-CINDERELLA-001', '厄什栗');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);
    const cind3 = snapshotRoleOutfitDom();
    assert.deepEqual(cind3, cind1, '从「灰姑娘」切回「厄什栗」必须准确还原助手态外观与衣着');

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 6: [Wave 3 Hotfix #1173] v0.4.1 -> v0.4.2 Hot-Reload Anti-Zombie-Listener & Scoped .mes_text Sticky Override
// ============================================================================
test('v0.4.2 断言⑥: [Wave 3 热更防僵尸回归] v0.4.1 -> v0.4.2 免重导热重载彻底清除旧版僵尸监听器、守住雾宁 3D 下装与厄什栗零导演括号，并压过 .mes_text 旧内联样式', async () => {
  const wbMunin = readWbEntryById(220);
  const wbCind = readWbEntryById(224);

  const staleV041Stat = makeBaseStat('silver-palace', 2, '主线');
  staleV041Stat.元数据.卡版本 = '0.4.1';
  staleV041Stat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleState({
      显示名: '雾宁',
      代号: '银羽侦探',
      当前在场: true,
      外观与衣着: {
        外貌: '旧版 v0.4.1 缓存外貌',
        上装: '旧版 v0.4.1 披肩短斗篷',
        下装: '维多利亚侦探制式修身深色下装与外勤长靴',
        饰品: '旧版 v0.4.1 礼帽',
        其他: '',
      },
    }),
    'SP-CHAR-CINDERELLA-001': makeRoleState({
      显示名: '厄什栗',
      代号: '砾区助手',
      当前形态: '厄什栗',
      可用形态: ['厄什栗'],
      多形态支持: true,
      当前在场: true,
      外观与衣着: {
        外貌: '旧版厄什栗外貌。；待刷新',
        上装: '旧版上装',
        下装: '旧版下装',
        饰品: '长靴（靴内垫着厚软布衬垫）（未到高幕真相揭晓前仅写微动作与鞋履细节，不提前解释病因）。；旧版残留',
        其他: '',
      },
    }),
  };

  const legacyHtml = buildLegacyV041StatusHtml();
  const env = createMockHost({
    worldbookEntries: [wbMunin, wbCind],
    initialMvuData: { stat_data: structuredClone(staleV041Stat) },
    chat: [
      {
        name: 'KinderSurprise',
        is_user: false,
        mes: legacyHtml,
        variables: [{ stat_data: structuredClone(staleV041Stat) }],
        swipe_id: 0,
      },
    ],
  });

  try {
    // 1. Simulate a live v0.4.1 Floor 0 inside .mes > .mes_text with inline scoped <style> & pre-hydrated rail pills carrying v0.4.1 zombie click closures!
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    const mesText = env.document.createElement('div');
    mesText.className = 'mes_text';

    const legacyInlineStyle = env.document.createElement('style');
    legacyInlineStyle.textContent = '.mes_text .custom-ks-status-relation-rail{position:relative;top:auto}.mes_text .ks-status-relation-rail{position:relative}';
    mesText.appendChild(legacyInlineStyle);

    mountHtml(mesText, legacyHtml);
    mes0.appendChild(mesText);
    chatBox.appendChild(mes0);
    env.document.body.appendChild(chatBox);

    const legacyRootBefore = mesText.querySelector('.ks-status-root[data-ks-status="1"]');
    assert.ok(legacyRootBefore, '前置夹具必须包含旧版 v0.4.1 状态栏根节点');
    assert.ok(legacyRootBefore.querySelector('[data-field="roleOutfit"]'), '热更新前旧楼层应包含 v0.4.1 [data-field="roleOutfit"]');

    // Pre-populate v0.4.1 rail pills with the EXACT same role IDs (triggers canReuseInPlace if instance guard is missing!)
    // and attach anonymous v0.4.1 zombie listeners that revert DOM back to stale v0.4.1 text on click!
    const railItemsHost = legacyRootBefore.querySelector('.ks-status-rail-items, [data-field="roleRail"], .ks-status-relation-rail');
    assert.ok(railItemsHost, '前置夹具必须包含角色切换轨容器');
    const scrollBoxBefore = legacyRootBefore.querySelector('.ks-status-scroll');
    if (scrollBoxBefore) scrollBoxBefore.scrollTop = 96;
    railItemsHost.scrollLeft = 28;

    let zombieRailClicks = 0;
    let zombieTabClicks = 0;
    for (const [rid, label] of [['SP-CHAR-MUNIN-001', '雾宁'], ['SP-CHAR-CINDERELLA-001', '厄什栗']]) {
      const pill = env.document.createElement('button');
      pill.type = 'button';
      pill.className = 'ks-rail-item';
      pill.setAttribute('data-ks-role-id', rid);
      pill.textContent = label;
      pill.addEventListener('click', () => {
        zombieRailClicks += 1;
        const botEl = legacyRootBefore.querySelector('[data-field="outfitBottom"]');
        if (botEl) botEl.textContent = '维多利亚侦探制式修身深色下装与外勤长靴';
        const accEl = legacyRootBefore.querySelector('[data-field="outfitAccessory"]');
        if (accEl) accEl.textContent = '（未到高幕真相揭晓前仅写微动作与鞋履细节，不提前解释病因）。；僵尸旧文案';
        const dupEl = legacyRootBefore.querySelector('[data-field="roleOutfit"]');
        if (dupEl) dupEl.textContent = '维多利亚侦探制式修身深色下装';
      });
      railItemsHost.appendChild(pill);
    }
    legacyRootBefore.querySelectorAll('[data-ks-tab]').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => { zombieTabClicks += 1; });
    });

    // Simulate active v0.4.1 __KS_CONSOLE__ instance prior to hot-reload
    let oldConsoleDestroyCalled = false;
    env.HOST.__KS_CONSOLE__ = {
      version: '0.4.1',
      destroy() { oldConsoleDestroyCalled = true; },
    };

    // 2. Hot-load v0.4.2 02_ks_console.js WITHOUT rebuilding Floor 0 from scratch!
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(12);

    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(oldConsoleDestroyCalled, true, '热加载 v0.4.2 必须先清理旧版 v0.4.1 控制台实例');
    assert.equal(api.version, '0.4.2');

    const rootAfter = mesText.querySelector('.ks-status-root[data-ks-status="1"]');
    assert.ok(rootAfter, '热更新后 Floor 0 状态栏根节点必须继续存在');
    assert.notEqual(rootAfter, legacyRootBefore, '跨版本热重载必须 clone-replace 根节点以原子清除全部 v0.4.1 匿名僵尸监听器');
    assert.equal(rootAfter.querySelector('[data-field="roleOutfit"]'), null, '热更新后旧重复 [data-field="roleOutfit"] 必须彻底移除');
    assert.ok(rootAfter.querySelector('[data-field="roleOutfitGrid"]'), '热更新后必须原地升级为方案 A 网格');

    // 3. Click roles tab & both Munin + Ashley rail pills -> ZERO zombie closures may fire!
    rootAfter.querySelector('[data-ks-tab="roles"]').click();
    await flushMicrotasks(4);

    const muninPill = rootAfter.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]');
    const ashleyPill = rootAfter.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]');
    assert.ok(muninPill && ashleyPill, '热更新后角色切换轨必须包含雾宁与厄什栗按钮');

    muninPill.click();
    await flushMicrotasks(4);
    assert.equal(zombieRailClicks, 0, '断言⑥(P0): 点击雾宁胶囊严禁触发任何 v0.4.1 僵尸闭包');
    assert.equal(zombieTabClicks, 0, '断言⑥(P0): 点击标签页严禁触发任何 v0.4.1 僵尸闭包');
    const muninBottom1 = rootAfter.querySelector('[data-field="outfitBottom"]')?.textContent || '';
    assert.ok(
      muninBottom1.includes('高腰修身包臀黑色短裤') && muninBottom1.includes('黑色连裤丝袜（黑丝）'),
      `断言⑥(P0): 点击雾宁后必须保持 v0.4.2 3D 黑短裤+黑丝下装，实际：${muninBottom1}`,
    );
    assert.equal(
      muninBottom1.includes('维多利亚侦探制式修身深色下装'),
      false,
      '断言⑥(P0): 点击雾宁严禁回退为 v0.4.1 旧下装文案',
    );

    ashleyPill.click();
    await flushMicrotasks(4);
    assert.equal(zombieRailClicks, 0, '断言⑥(P0): 点击厄什栗胶囊严禁触发任何 v0.4.1 僵尸闭包');
    const ashleyGridText = rootAfter.querySelector('[data-field="roleOutfitGrid"]')?.textContent || '';
    const ashleyBottomText = rootAfter.querySelector('[data-field="outfitBottom"]')?.textContent || '';
    const ashleyAccText = rootAfter.querySelector('[data-field="outfitAccessory"]')?.textContent || '';
    assert.equal(hasDirectorMetaParen(ashleyGridText), false, `断言⑥(P0): 点击厄什栗后严禁泄露导演括号，实际：${ashleyGridText}`);
    assert.equal(UGLY_PUNCT_RE.test(ashleyGridText), false, `断言⑥(P0): 点击厄什栗后严禁残留 。；，实际：${ashleyGridText}`);
    assert.ok(ashleyBottomText.includes('厚软布衬垫') || ashleyGridText.includes('厚软布衬垫'), `断言⑥(P0): 厄什栗下装/衣着必须保留正常鞋履衬垫描写，实际：${ashleyBottomText}`);
    assert.ok(ashleyAccText.includes('绷带') || ashleyAccText.includes('创可贴'), `断言⑥(P0): 厄什栗饰品必须干净呈现常规饰品描写，实际：${ashleyAccText}`);

    // Click Munin a second time to verify stable toggling
    rootAfter.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    await flushMicrotasks(4);
    assert.equal(zombieRailClicks, 0);
    assert.ok((rootAfter.querySelector('[data-field="outfitBottom"]')?.textContent || '').includes('高腰修身包臀黑色短裤'));

    // 4. Verify #ks-console-style carries high-specificity .mes_text / [data-ks-status="1"] position:sticky!important override!
    const consoleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(
      /(\.mes_text\s+|\[data-ks-status="1"\]\s+)[^\{]*\.(?:custom-)?ks-status-relation-rail[^\{]*\{[^}]*position\s*:\s*sticky\s*!important/i.test(consoleCss),
      '断言⑥(P1): #ks-console-style 必须包含高优先级 .mes_text / [data-ks-status="1"] 吸顶规则（position: sticky !important），彻底压过旧版 Regex #1 内联 position: relative',
    );
    assert.ok(
      /(\.mes_text\s+|\[data-ks-status="1"\]\s+)[^\{]*\.(?:custom-)?ks-status-relation-rail[^\{]*\{[^}]*top\s*:\s*-1px\s*!important/i.test(consoleCss),
      '断言⑥(P1): #ks-console-style 吸顶规则必须包含 top: -1px !important（封死亚像素漏缝）',
    );
    assert.ok(
      /(\.mes_text\s+|\[data-ks-status="1"\]\s+)[^\{]*\.(?:custom-)?ks-status-relation-rail[^\{]*\{[^}]*z-index\s*:\s*16\s*!important/i.test(consoleCss),
      '断言⑥(P1): #ks-console-style 吸顶规则必须包含 z-index: 16 !important',
    );
    assert.ok(
      /(\.mes_text\s+|\[data-ks-status="1"\]\s+)[^\{]*\.(?:custom-)?ks-status-outfit-grid/i.test(consoleCss),
      '断言⑥(P1): #ks-console-style 必须包含高优先级方案 A .ks-status-outfit-grid 覆盖规则',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0, '免重导热重载防僵尸升级全程必须严格 0 innerHTML');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 7: [Wave 4 R2 #1196 S-P1-1 & S-P2-1] Partial 衣着覆写 Per-Field MVU Merge on Form Switch + Zod Null-Safe Coalescing
// ============================================================================
test('v0.4.2 断言⑦: [Wave 4 R2 S-P1-1/S-P2-1] 部分衣着覆写切形态逐字段合并回写 MVU 外观与衣着（保留自定义上装、其余4栏切至婚后零墨镜残留）+ Zod null 兜底防崩', async () => {
  // 7A. Zod [S-P2-1] null / non-object / null-subfield coalescing on 外观与衣着 & 衣着覆写
  const { Schema } = await loadZodSchemaInMock();
  const parsedNullObj = Schema.parse({
    元数据: { 卡版本: '0.4.2' },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        当前形态: '常态',
        外观与衣着: null,
        衣着覆写: null,
      },
    },
  });
  assert.deepEqual(
    parsedNullObj.角色状态['SP-CHAR-MUNIN-001'].外观与衣着,
    { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    'S-P2-1: 外观与衣着: null 必须无痛回落 5 空键对象（0 ZodError）',
  );
  assert.deepEqual(
    parsedNullObj.角色状态['SP-CHAR-MUNIN-001'].衣着覆写,
    { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    'S-P2-1: 衣着覆写: null 必须无痛回落 5 空键对象（0 ZodError）',
  );

  const parsedNullFields = Schema.parse({
    元数据: { 卡版本: '0.4.2' },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        当前形态: '常态',
        衣着覆写: { 外貌: null, 上装: 'x', 下装: null, 饰品: undefined, 其他: null },
      },
    },
  });
  assert.deepEqual(
    parsedNullFields.角色状态['SP-CHAR-MUNIN-001'].衣着覆写,
    { 外貌: '', 上装: 'x', 下装: '', 饰品: '', 其他: '' },
    'S-P2-1: 衣着覆写 子字段为 null 时必须安全归空串并保留合法字符串值',
  );

  // 7B. [S-P1-1] Partial 衣着覆写 (上装 only) + switchCharacterForm('MT-CHAR-SYLPHY-001', '婚后') -> per-field merge!
  const wbSylphy = readWbEntryById(542);
  const freeStat = makeBaseStat('mushoku-tensei', 5, '自由模式');
  freeStat.角色状态 = {
    'MT-CHAR-SYLPHY-001': makeRoleState({
      显示名: '希露菲叶特',
      代号: '菲兹学长',
      当前形态: '菲兹学长',
      可用形态: ['幼年', '菲兹学长', '婚后'],
      多形态支持: true,
      当前在场: true,
      外观与衣着: {
        外貌: '菲兹学长短白发配墨镜旧态',
        上装: '自定义星纹短外套',
        下装: '拉诺亚男装长裤',
        饰品: '旧态黑框墨镜',
        其他: '',
      },
      衣着覆写: {
        外貌: '',
        上装: '自定义星纹短外套',
        下装: '',
        饰品: '',
        其他: '',
      },
    }),
  };

  const env = createMockHost({
    worldbookEntries: [wbSylphy],
    initialMvuData: { stat_data: structuredClone(freeStat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(freeStat) }], swipe_id: 0 },
    ],
  });

  try {
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    mountHtml(mes0, STATUS_SHELL_HTML);
    chatBox.appendChild(mes0);
    env.document.body.appendChild(chatBox);

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    const root = mes0.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    root.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-SYLPHY-001"]').click();

    await api.switchCharacterForm('MT-CHAR-SYLPHY-001', '婚后');
    await flushMicrotasks(6);
    api.hydrateStatusBar(root);

    const mvuSyl = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['MT-CHAR-SYLPHY-001'];
    assert.equal(mvuSyl.当前形态, '婚后');
    assert.equal(mvuSyl.衣着覆写.上装, '自定义星纹短外套', 'S-P1-1: 切形态必须完整保留玩家已微调的 衣着覆写.上装');
    assert.equal(mvuSyl.外观与衣着.上装, '自定义星纹短外套', 'S-P1-1: MVU 外观与衣着.上装 必须合并保留玩家自定义上装');
    assert.equal(
      mvuSyl.外观与衣着.外貌.includes('旧态'),
      false,
      `S-P1-1: 部分覆写不得把 MVU 外观与衣着.外貌 冻结在菲兹旧态，实际：${mvuSyl.外观与衣着.外貌}`,
    );
    assert.equal(
      mvuSyl.外观与衣着.饰品.includes('旧态黑框墨镜'),
      false,
      `S-P1-1: 部分覆写不得把 MVU 外观与衣着.饰品 冻结在菲兹旧墨镜，实际：${mvuSyl.外观与衣着.饰品}`,
    );
    assert.equal(
      mvuSyl.外观与衣着.下装.includes('拉诺亚男装长裤'),
      false,
      `S-P1-1: 部分覆写不得把 MVU 外观与衣着.下装 冻结在菲兹旧男装长裤，实际：${mvuSyl.外观与衣着.下装}`,
    );
    // MVU 外观与衣着 & Status Bar DOM MUST stay 100% synced!
    assert.equal(root.querySelector('[data-field="roleAppearance"]').textContent, mvuSyl.外观与衣着.外貌);
    assert.equal(root.querySelector('[data-field="outfitTop"]').textContent, '自定义星纹短外套');
    assert.equal(root.querySelector('[data-field="outfitBottom"]').textContent, mvuSyl.外观与衣着.下装);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 8: [Wave 4 R2 #1196 S-P1-2 / W-P2-1 / Ardashir / PE-P2-1] 10k-Paren ReDoS <50ms, Rudeus 前世, Ardashir & Phone Outfit Sync
// ============================================================================
test('v0.4.2 断言⑧: [Wave 4 R2] 10,000 未闭合括号 ReDoS <50ms、章节剧透括号拦截、鲁迪前世零回退泄露、阿达希尔双形态解析与通讯录 outfit 覆写同步', async () => {
  // 8A. [S-P1-2] 10,000 unclosed left-parens ReDoS guard (< 50ms) + chapter-spoiler meta-paren detection
  const payload10k = `${'（'.repeat(10000)}未到高幕`;
  const t0 = performance.now();
  const hasMeta10k = hasDirectorMetaParen(payload10k);
  const sanitized10k = sanitizePlayerFacingProfileText(payload10k);
  const elapsedMs = performance.now() - t0;
  assert.equal(hasMeta10k, false, '未闭合左括号不应误判为闭合导演括号');
  assert.equal(typeof sanitized10k, 'string');
  assert.ok(elapsedMs < 50, `S-P1-2: 10,000 未闭合左括号 ReDoS 耗时必须 < 50ms，实际 ${elapsedMs.toFixed(2)}ms`);

  for (const spoiler of [
    '（第5章地球篇后多了一台数码相机）',
    '（第4章末获约翰·史密斯亲手治愈消退）',
    '（实则暗藏肉眼不可见的古代精灵遗物「魔剑遁形」）',
    '（第5章静默期改低马尾搭左肩、眼神失焦安静）',
    '（第7章末尚为襁褓幼婴）',
  ]) {
    assert.equal(hasDirectorMetaParen(spoiler), true, `必须拦截章节剧透/暗藏元注括号：${spoiler}`);
    assert.equal(sanitizePlayerFacingProfileText(`常规描写${spoiler}`), '常规描写');
  }
  for (const keep of ['（黑丝）', '（靴内垫着厚软布衬垫）', '（绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇）', '（AIC）']) {
    assert.equal(hasDirectorMetaParen(keep), false, `严禁误杀正常服装/设定括号：${keep}`);
    assert.equal(sanitizePlayerFacingProfileText(`描写${keep}`), `描写${keep}`);
  }

  // 8B. [W-P2-1] Rudeus 前世 MUST NOT leak 拉诺亚魔导大学 / 傲慢的水龙王 via fallbackOutfit!
  const reg = getCompiledRegistrySnapshot();
  const wbRudeus = readWbEntryById(540);
  const parsedRudeus = parseCharacterFormatV1(wbRudeus.content, { id: 540, name: wbRudeus.name });
  const rudeusPast = resolveCharacterFormAppearance(
    parsedRudeus,
    '前世',
    reg.characters['MT-CHAR-RUDEUS-001']?.formAppearanceOverrides,
  );
  assert.equal(
    rudeusPast.fallbackOutfit,
    '',
    `W-P2-1: 鲁迪乌斯「前世」形态 fallbackOutfit 必须为空串，不得回退泄露拉诺亚/水龙王服装，实际：${rudeusPast.fallbackOutfit}`,
  );
  assert.equal(
    JSON.stringify(rudeusPast).includes('拉诺亚魔导大学') || JSON.stringify(rudeusPast).includes('傲慢的水龙王'),
    false,
    `W-P2-1: 鲁迪乌斯「前世」严禁混入转生后装束，实际：${JSON.stringify(rudeusPast)}`,
  );

  // 8C. Ardashir (EF-CHAR-ARDASHIR-001, uid=484) dual-form parsing (耶尔什旅人 / 阿达希尔)
  const wbArdashir = readWbEntryById(484);
  const parsedArdashir = parseCharacterFormatV1(wbArdashir.content, { id: 484, name: wbArdashir.name });
  assert.ok(
    Array.isArray(parsedArdashir.meta?.forms)
      && parsedArdashir.meta.forms.includes('耶尔什旅人')
      && parsedArdashir.meta.forms.includes('阿达希尔'),
    `阿达希尔元信息必须声明双形态 [耶尔什旅人, 阿达希尔]，实际：${JSON.stringify(parsedArdashir.meta?.forms)}`,
  );
  assert.ok(
    parsedArdashir.formAppearances && Object.keys(parsedArdashir.formAppearances).length >= 1,
    '阿达希尔 formAppearances 必须成功解析多形态外观',
  );

  // 8D. [PE-P2-1] Phone getMergedContacts() syncs entry.outfit with 衣着覆写 > 外观与衣着!
  const wbMunin = readWbEntryById(220);
  const phoneStat = makeBaseStat('silver-palace', 2, '主线');
  phoneStat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleState({
      显示名: '雾宁',
      代号: '银羽侦探',
      当前在场: true,
      外观与衣着: {
        外貌: '浅银白色长发',
        上装: '原炭黑短斗篷',
        下装: '高腰修身包臀黑色短裤与黑色连裤丝袜（黑丝）',
        饰品: '炭黑宽檐侦探礼帽',
        其他: '',
      },
      衣着覆写: {
        外貌: '',
        上装: '雨夜米色高领毛衣',
        下装: '',
        饰品: '',
        其他: '怀中揣着黄铜怀表',
      },
    }),
  };
  const envPhone = createMockHost({
    worldbookEntries: [wbMunin],
    initialMvuData: { stat_data: structuredClone(phoneStat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(phoneStat) }], swipe_id: 0 },
    ],
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envPhone);
    await flushMicrotasks(8);
    const phoneApi = envPhone.HOST.__KS_PHONE__;
    assert.equal(phoneApi.version, '0.4.2');
    const contacts = phoneApi.getContacts();
    const muninContact = contacts.find(c => c.id === 'SP-CHAR-MUNIN-001');
    assert.ok(muninContact, '通讯录必须包含雾宁联系人');
    const outfitStr = String(muninContact.outfit || '');
    assert.ok(outfitStr.includes('雨夜米色高领毛衣'), `PE-P2-1: 通讯录 entry.outfit 必须反映 衣着覆写.上装，实际：${outfitStr}`);
    assert.ok(outfitStr.includes('怀中揣着黄铜怀表'), `PE-P2-1: 通讯录 entry.outfit 必须反映 衣着覆写.其他，实际：${outfitStr}`);
    assert.ok(outfitStr.includes('高腰修身包臀黑色短裤'), `PE-P2-1: 通讯录 entry.outfit 未覆写栏目应回落 外观与衣着，实际：${outfitStr}`);
    assert.equal(outfitStr.includes('原炭黑短斗篷'), false, `PE-P2-1: 已覆写上装不应继续残留旧上装，实际：${outfitStr}`);
    assert.equal(UGLY_PUNCT_RE.test(outfitStr), false, `PE-P2-1: 通讯录 entry.outfit 不得含 。；，实际：${outfitStr}`);
  } finally {
    envPhone.HOST.__KS_PHONE__?.destroy?.();
    envPhone.cleanupAllTimers();
  }
});
