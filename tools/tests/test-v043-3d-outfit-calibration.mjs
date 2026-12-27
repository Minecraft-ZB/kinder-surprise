import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  PROJECT_ROOT,
  createMockHost,
  mountHtml,
  runScriptInMockHost,
  flushMicrotasks,
} from './_dom-mock.mjs';
import {
  hasDirectorMetaParen,
  parseCharacterFormatV1,
  buildCharacterPairingIndex,
  resolveCharacterFormAppearance,
} from '../../src/scripts/shared/character-parser.js';
import { getCompiledRegistrySnapshot } from '../../src/registry/index.mjs';
import {
  serializeCompactRegistry,
  hydrateCompactRegistry,
} from '../../src/scripts/shared/registry-hydrator.js';
import {
  CALIBRATION_ANTI_SPOILER_OVERRIDES,
  applyCalibrationAntiSpoilerBlock,
} from '../apply-outfit-calibration.mjs';

const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const WB_MANIFEST_PATH = path.join(SRC_DIR, 'worldbook', 'manifest.json');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
const UGLY_PUNCT_RE = /。；|；。|；；|，；|；，/;

// Canonical 107 calibrated female characters across all 4 worlds (19 + 30 + 33 + 25 = 107)
const CALIBRATED_107_FEMALE_IDS = Object.freeze([
  // silver-palace (19)
  'SP-CHAR-MUNIN-001', 'SP-CHAR-CINDERELLA-001', 'SP-CHAR-REDROSE-001', 'SP-CHAR-GRATIA-001',
  'SP-CHAR-CYNTHIA-001', 'SP-CHAR-TINSLEY-001', 'SP-CHAR-MORGANE-001', 'SP-CHAR-ALF-001',
  'SP-CHAR-BENTHAM-001', 'SP-CHAR-FIRTHO-001', 'SP-CHAR-KABOOM-001', 'SP-CHAR-CORDELIA-001',
  'SP-CHAR-FEYS-001', 'SP-CHAR-GUCIA-001', 'SP-CHAR-SUSAN-001', 'SP-CHAR-BUNSEN-001',
  'SP-CHAR-FELIANA-001', 'SP-CHAR-AUGURIA-001', 'SP-CHAR-BRYONY-001',
  // arknights-endfield (30)
  'EF-CHAR-ENDMIN-F-001', 'EF-CHAR-PERLICA-001', 'EF-CHAR-CHENQIANYU-001', 'EF-CHAR-GILBERTA-001',
  'EF-CHAR-AVYWENNA-001', 'EF-CHAR-LAEVATAIN-001', 'EF-CHAR-EMBER-001', 'EF-CHAR-YVONNE-001',
  'EF-CHAR-LASTRITE-001', 'EF-CHAR-XAIHI-001', 'EF-CHAR-ARCLIGHT-001', 'EF-CHAR-ZHUANGFANGYI-001',
  'EF-CHAR-TANGTANG-001', 'EF-CHAR-KAY-001', 'EF-CHAR-ESTELLA-001', 'EF-CHAR-ROSSI-001',
  'EF-CHAR-ARDELIA-001', 'EF-CHAR-SI-001', 'EF-CHAR-NEFARITH-001', 'EF-CHAR-FIONA-001',
  'EF-CHAR-ARCANE-001', 'EF-CHAR-MIFU-001', 'EF-CHAR-TYPHOEUS-001', 'EF-CHAR-LIINO-001',
  'EF-CHAR-MIMINO-001', 'EF-CHAR-SNOWSHINE-001', 'EF-CHAR-PURRCHENA-001', 'EF-CHAR-FLUORITE-001',
  'EF-CHAR-AKEKURI-001', 'EF-CHAR-WARFARIN-001',
  // eminence-in-shadow (33)
  'EIS-CHAR-ALPHA-001', 'EIS-CHAR-BETA-001', 'EIS-CHAR-GAMMA-001', 'EIS-CHAR-DELTA-001',
  'EIS-CHAR-EPSILON-001', 'EIS-CHAR-ZETA-001', 'EIS-CHAR-ETA-001', 'EIS-CHAR-ROSE-001',
  'EIS-CHAR-NU-001', 'EIS-CHAR-VICTORIA-001', 'EIS-CHAR-AKANE-001', 'EIS-CHAR-LAMBDA-001',
  'EIS-CHAR-CLAIRE-001', 'EIS-CHAR-ALEXIA-001', 'EIS-CHAR-IRIS-001', 'EIS-CHAR-AURORA-001',
  'EIS-CHAR-YUKIME-001', 'EIS-CHAR-BEATRIX-001', 'EIS-CHAR-SHERRY-001', 'EIS-CHAR-ANNEROSE-001',
  'EIS-CHAR-CHRISTINA-001', 'EIS-CHAR-ELISABETH-001', 'EIS-CHAR-KAI-001', 'EIS-CHAR-OMEGA-001',
  'EIS-CHAR-NINA-001', 'EIS-CHAR-NO664-001', 'EIS-CHAR-NO665-001', 'EIS-CHAR-MU-001',
  'EIS-CHAR-PI-001', 'EIS-CHAR-MARY-001', 'EIS-CHAR-MARIE-001', 'EIS-CHAR-KANADE-001',
  'EIS-CHAR-LALANOA-001',
  // mushoku-tensei (25)
  'MT-CHAR-SYLPHY-001', 'MT-CHAR-ROXY-001', 'MT-CHAR-ERIS-001', 'MT-CHAR-ZENITH-001',
  'MT-CHAR-LILIA-001', 'MT-CHAR-NORN-001', 'MT-CHAR-AISHA-001', 'MT-CHAR-GHISLAINE-001',
  'MT-CHAR-ELINALISE-001', 'MT-CHAR-NANAHOSHI-001', 'MT-CHAR-KISHIRIKA-001', 'MT-CHAR-ARIEL-001',
  'MT-CHAR-ATOFE-001', 'MT-CHAR-LUCIE-001', 'MT-CHAR-SARA-001', 'MT-CHAR-LINIA-001',
  'MT-CHAR-PURSENA-001', 'MT-CHAR-ISOLTE-001', 'MT-CHAR-NINA-001', 'MT-CHAR-REIDA-001',
  'MT-CHAR-JULIE-001', 'MT-CHAR-LARA-001', 'MT-CHAR-LILY-001', 'MT-CHAR-CHRISTINA-001',
  'MT-CHAR-PLAYBACKMIKO-001',
]);

// Canonical 15 multi-form female characters with 31 total forms
const CALIBRATED_15_MULTIFORM_SPECS = Object.freeze({
  'SP-CHAR-CINDERELLA-001': ['厄什栗', '灰姑娘'],
  'EIS-CHAR-BETA-001': ['贝塔', '夏目香织'],
  'EIS-CHAR-GAMMA-001': ['伽玛', '露娜'],
  'EIS-CHAR-EPSILON-001': ['伊普西隆', '希龙'],
  'EIS-CHAR-ROSE-001': ['萝丝·奥里亚纳', '编号666'],
  'EIS-CHAR-NU-001': ['努', '妮可莱塔'],
  'EIS-CHAR-AKANE-001': ['西野茜', '编号712'],
  'EIS-CHAR-NINA-001': ['妮娜', '白袍秘员'],
  'EIS-CHAR-MU-001': ['缪', '编号μ'],
  'EIS-CHAR-MARY-001': ['吸血鬼猎人·玛丽', '古吸血鬼·玛丽'],
  'MT-CHAR-SYLPHY-001': ['幼年', '菲兹学长', '婚后'],
  'MT-CHAR-ROXY-001': ['家庭教师', '魔大教授'],
  'MT-CHAR-ERIS-001': ['少年旅途', '狂剑王'],
  'MT-CHAR-ZENITH-001': ['常态', '静默期'],
  'MT-CHAR-NANAHOSHI-001': ['白面具', '摘面具'],
});

function loadAllCharWorldbooks() {
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  return manifest.entries
    .filter(e => String(e.contentFile || '').includes('/characters/'))
    .map(e => ({
      id: e.id,
      uid: e.id,
      name: e.comment,
      comment: e.comment,
      enabled: e.enabled,
      constant: e.constant,
      keys: structuredClone(e.keys || []),
      contentFile: e.contentFile,
      content: fs.readFileSync(path.join(SRC_DIR, e.contentFile), 'utf8'),
    }));
}

function normalizeTextForParity(text) {
  return String(text || '')
    .trim()
    .replace(/[。；;\s]+$/u, '');
}

function assertCleanPlayerText(label, text) {
  const s = String(text || '');
  assert.equal(hasDirectorMetaParen(s), false, `${label} 严禁含导演元指令括号：${s.slice(0, 120)}`);
  assert.equal(UGLY_PUNCT_RE.test(s), false, `${label} 严禁含 。；/；； 病句：${s.slice(0, 120)}`);
  const openCn = (s.match(/（/g) || []).length;
  const closeCn = (s.match(/）/g) || []).length;
  const openEn = (s.match(/\(/g) || []).length;
  const closeEn = (s.match(/\)/g) || []).length;
  assert.equal(openCn, closeCn, `${label} 中文括号失衡 (${openCn}/${closeCn})：${s.slice(0, 120)}`);
  assert.equal(openEn, closeEn, `${label} 英文括号失衡 (${openEn}/${closeEn})：${s.slice(0, 120)}`);
}

// ============================================================================
// Test 1: 107/107 3-End Parity (_详.md <-> _略.md <-> KS_REGISTRY.characters & protagonists + Compact Hydrator)
// ============================================================================
test('v0.4.3 断言①: 全量 107/107 女角色三端原子同步（_详.md <-> _略.md <-> 注册表 characters/protagonists + 紧凑水合无损，0 导演括号/0 。；/0 失衡括号）', () => {
  assert.equal(CALIBRATED_107_FEMALE_IDS.length, 107);
  const reg = getCompiledRegistrySnapshot();
  assert.equal(reg.meta.version, '0.4.4', 'KS_REGISTRY.meta.version 必须升级至 0.4.4');

  // Verify compact serialization -> hydration preserves all appearance & formAppearanceOverrides losslessly!
  const compact = serializeCompactRegistry(reg);
  const hydrated = hydrateCompactRegistry(compact.core, compact.worlds);
  assert.deepEqual(hydrated, reg, '紧凑注册表水合结果必须与编译态 KS_REGISTRY 100% deepEqual（含全部 107 项 appearance 与 15 项 formAppearanceOverrides）');

  const charEntries = loadAllCharWorldbooks();
  assert.equal(charEntries.length, 275, `四世界角色世界书条目数应保持 275，实际 ${charEntries.length}`);
  const pairing = buildCharacterPairingIndex(charEntries);

  // Build protagonist lookup map across all 4 worlds
  const protagById = new Map();
  for (const world of Object.values(reg.worlds || {})) {
    for (const p of world.protagonists || []) {
      if (p?.id) protagById.set(p.id, p);
    }
  }

  let pairedBriefChecked = 0;
  let protagChecked = 0;

  for (const charId of CALIBRATED_107_FEMALE_IDS) {
    const regChar = reg.characters?.[charId];
    assert.ok(regChar, `注册表缺少已校准角色：${charId}`);
    assert.ok(regChar.appearance && typeof regChar.appearance === 'object', `注册表 ${charId} 缺少 appearance 对象`);

    const pair = pairing[charId];
    assert.ok(pair && pair.detailParsed, `世界书缺少 ${charId} 详版档案`);
    const detApp = pair.detailParsed.appearanceSummary || {};

    for (const slot of ['外貌', '上装', '下装', '饰品']) {
      const regVal = normalizeTextForParity(regChar.appearance[slot]);
      const detVal = normalizeTextForParity(detApp[slot]);
      assert.ok(regVal.length >= 6, `${charId} 注册表 appearance.${slot} 不得为空或过短：${regVal}`);
      assert.ok(detVal.length >= 6, `${charId} _详.md appearanceSummary.${slot} 不得为空或过短：${detVal}`);
      assert.equal(
        detVal,
        regVal,
        `${charId} _详.md 与注册表 appearance.${slot} 漂移！\n  详版: ${detVal}\n  注册表: ${regVal}`,
      );
      assertCleanPlayerText(`reg.${charId}.appearance.${slot}`, regChar.appearance[slot]);
      assertCleanPlayerText(`wb-detail.${charId}.${slot}`, detApp[slot]);
    }
    assert.equal(normalizeTextForParity(regChar.appearance.其他), '', `${charId} 注册表 appearance.其他 应保持空串防重复`);

    // Compact hydrated registry must preserve exact appearance
    assert.deepEqual(hydrated.characters[charId]?.appearance, regChar.appearance, `${charId} 紧凑水合后 appearance 不一致`);

    // If paired _略.md exists, verify brief parity (4 surface-world spoiler-shielded briefs align to public disguise form; other 90/94 align to detail/registry!)
    const surfaceBriefFormMap = {
      'EIS-CHAR-BETA-001': '夏目香织',
      'EIS-CHAR-GAMMA-001': '露娜',
      'EIS-CHAR-EPSILON-001': '希龙',
      'EIS-CHAR-NU-001': '妮可莱塔',
    };
    if (pair.briefParsed) {
      pairedBriefChecked += 1;
      const briefApp = pair.briefParsed.appearanceSummary || {};
      const expectedBriefObj = surfaceBriefFormMap[charId]
        ? regChar.formAppearanceOverrides?.[surfaceBriefFormMap[charId]]
        : regChar.appearance;
      assert.ok(expectedBriefObj, `${charId} 略版比对基线缺失`);
      for (const slot of ['外貌', '上装', '下装', '饰品']) {
        const briefVal = normalizeTextForParity(briefApp[slot]);
        const expVal = normalizeTextForParity(expectedBriefObj[slot]);
        assert.ok(briefVal.length >= 6, `${charId} _略.md ${slot} 不得为空或过短：${briefVal}`);
        assert.equal(
          briefVal,
          expVal,
          `${charId} _略.md ${slot} 与预期基线漂移！\n  略版: ${briefVal}\n  预期: ${expVal}`,
        );
        assertCleanPlayerText(`wb-brief.${charId}.${slot}`, briefApp[slot]);
      }
    }

    // If character also has a canon protagonist preset (e.g. SP-CHAR-MUNIN-001, EF-CHAR-ENDMIN-F-001), assert 100% parity!
    if (protagById.has(charId)) {
      protagChecked += 1;
      const protag = protagById.get(charId);
      assert.ok(protag.appearance, `原著主角预设 ${charId} 必须包含 appearance`);
      for (const slot of ['外貌', '上装', '下装', '饰品']) {
        assert.equal(
          normalizeTextForParity(protag.appearance[slot]),
          normalizeTextForParity(regChar.appearance[slot]),
          `原著主角预设 ${charId}.appearance.${slot} 必须与 characters.${charId}.appearance.${slot} 100% 一致`,
        );
      }
    }
  }

  assert.ok(pairedBriefChecked >= 50, `应覆盖全部配对 _略.md 校验，实际检查 ${pairedBriefChecked} 份`);
  assert.ok(protagChecked >= 2, `应覆盖原著主角预设一致性校验（含雾宁/女管理员等），实际检查 ${protagChecked} 份`);
});

// ============================================================================
// Test 2: 15/15 Multi-Form (31/31 Forms) Full Hydration + Status Bar & Phone Sync
// ============================================================================
test('v0.4.3 断言②: 15/15 多形态角色（31/31 套形态）formAppearanceOverrides 全量水合与状态栏/通讯终端双端切形态同步', async () => {
  const reg = getCompiledRegistrySnapshot();
  const compact = serializeCompactRegistry(reg);
  const hydrated = hydrateCompactRegistry(compact.core, compact.worlds);
  const charEntries = loadAllCharWorldbooks();
  const pairing = buildCharacterPairingIndex(charEntries);

  const mfIds = Object.keys(CALIBRATED_15_MULTIFORM_SPECS);
  assert.equal(mfIds.length, 15, '多形态女角色校准数必须精确为 15 人');
  let totalFormsVerified = 0;

  for (const [charId, expectedForms] of Object.entries(CALIBRATED_15_MULTIFORM_SPECS)) {
    const regChar = reg.characters?.[charId];
    assert.ok(regChar, `注册表缺少多形态角色 ${charId}`);
    const overrides = regChar.formAppearanceOverrides;
    assert.ok(overrides && typeof overrides === 'object', `${charId} 必须配置 formAppearanceOverrides`);
    assert.deepEqual(
      hydrated.characters?.[charId]?.formAppearanceOverrides,
      overrides,
      `${charId} 紧凑水合后 formAppearanceOverrides 必须 100% 完整保留`,
    );

    const parsed = pairing[charId]?.detailParsed;
    assert.ok(parsed, `世界书缺少多形态角色 ${charId} 详版`);

    const resolvedFingerprints = new Set();
    for (const formName of expectedForms) {
      totalFormsVerified += 1;
      const formObj = overrides[formName];
      assert.ok(formObj && typeof formObj === 'object', `${charId} formAppearanceOverrides 缺少形态「${formName}」`);
      const resolved = resolveCharacterFormAppearance(parsed, formName, overrides, null);
      for (const slot of ['外貌', '上装', '下装', '饰品']) {
        const expectedVal = normalizeTextForParity(formObj[slot]);
        const resolvedVal = normalizeTextForParity(resolved[slot]);
        assert.ok(expectedVal.length >= 6, `${charId}[${formName}].${slot} 必须包含完整细腻描写，实际：${expectedVal}`);
        assert.equal(resolvedVal, expectedVal, `${charId}[${formName}] resolveCharacterFormAppearance.${slot} 必须命中 formAppearanceOverrides`);
        assertCleanPlayerText(`formOverride.${charId}[${formName}].${slot}`, formObj[slot]);
      }
      assert.equal(resolved.fallbackOutfit, '', `${charId}[${formName}] 存在分项子格时 fallbackOutfit 必须为空`);
      resolvedFingerprints.add(JSON.stringify([resolved.外貌, resolved.上装, resolved.下装, resolved.饰品]));
    }
    assert.equal(
      resolvedFingerprints.size,
      expectedForms.length,
      `${charId} 的 ${expectedForms.length} 套形态外观与衣着必须互不相同`,
    );
  }
  assert.equal(totalFormsVerified, 31, `15 位多形态女角色形态总数必须精确为 31 套，实际 ${totalFormsVerified}`);

  // Live runtime test: Status Bar (02_ks_console.js) + Phone (04_ks_phone.js) sync on form switch
  // for Sylphy (幼年/菲兹学长/婚后), Cinderella (厄什栗/灰姑娘), and Beta (贝塔/夏目香织)!
  const wbSylphy = charEntries.find(e => e.id === 542);
  const wbCind = charEntries.find(e => e.id === 224);
  const wbBeta = charEntries.find(e => e.id === 334);
  assert.ok(wbSylphy && wbCind && wbBeta);

  const makeRole = (displayName, currentForm, forms) => ({
    显示名: displayName,
    代号: displayName,
    当前形态: currentForm,
    可用形态: forms,
    多形态支持: true,
    当前在场: true,
    初始装备已载入: true,
    好感度: 55,
    信任度: 60,
    情欲度: 10,
    当前态度: '合作信任（温和友善 · 保持分寸 · 愿意协同调查）',
    心里话: '准备出发。',
    外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    衣着覆写: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    已知信息: {},
    即时状态: {},
    背包: { 装备: {}, 背包: {}, 素材: {} },
  });

  const stat = {
    元数据: { schema版本: 1, 卡版本: '0.4.4', 身份锁定: true, 当前世界ID: 'mushoku-tensei', 跨界嘉宾配置: { 启用: true, 嘉宾名单: ['SP-CHAR-CINDERELLA-001', 'EIS-CHAR-BETA-001'] } },
    世界: { 作品ID: 'mushoku-tensei', 大版本: '无职转生', 小版本: '无职转生', 章节号: 5, 章节名: '第五章 · 家族新篇', 地点: { id: 'MT-LOC-001', 显示名: '拉诺亚魔法大学-宅邸' }, 时间点: '甲龙历 422 年 · 10:00', 模式: '自由模式' },
    身份: { 姓名: '旅人', 身份模式: '自创角色', 性别与代词: '男', 所在地点: '拉诺亚魔法大学-宅邸' },
    持有: { 金钱: 1500, 多币种: { cross_beacon: 10 }, 装备: {}, 背包: {}, 素材: {}, 资产: {}, _收支账本: [] },
    剧情状态: { 当前节点: '宅邸整备', 关键事件: [], 待处理事件: {}, 线索列表: [], 章节推进历史: [] },
    角色状态: {
      'MT-CHAR-SYLPHY-001': makeRole('希露菲叶特', '菲兹学长', ['幼年', '菲兹学长', '婚后']),
      'SP-CHAR-CINDERELLA-001': makeRole('厄什栗', '厄什栗', ['厄什栗', '灰姑娘']),
      'EIS-CHAR-BETA-001': makeRole('贝塔', '贝塔', ['贝塔', '夏目香织']),
    },
    关系网: {},
    控制: { 自由模式: true, 原著主角处理模式: '存在且不顶替', 排除角色ID列表: [], 排除后主线交接策略: '主角顺位接管' },
    通讯: { 联系人: {}, 消息记录: {}, 论坛帖子: [], 赏金任务: [] },
  };

  const env = createMockHost({
    worldbookEntries: [wbSylphy, wbCind, wbBeta],
    initialMvuData: { stat_data: structuredClone(stat) },
    chat: [{ name: 'KinderSurprise', is_user: false, mes: STATUS_SHELL_HTML, variables: [{ stat_data: structuredClone(stat) }], swipe_id: 0 }],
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
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(10);

    const consoleApi = env.HOST.__KS_CONSOLE__;
    const phoneApi = env.HOST.__KS_PHONE__;
    assert.equal(consoleApi.version, '0.4.4');
    assert.equal(phoneApi.version, '0.4.4');

    const root = mes0.querySelector('.ks-status-root[data-ks-status="1"]');
    consoleApi.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();

    const verifyLiveFormSync = async (charId, formName) => {
      root.querySelector(`.ks-rail-item[data-ks-role-id="${charId}"]`).click();
      await consoleApi.switchCharacterForm(charId, formName);
      await flushMicrotasks(6);
      consoleApi.hydrateStatusBar(root);

      const expected = reg.characters[charId].formAppearanceOverrides[formName];
      const domApp = normalizeTextForParity(root.querySelector('[data-field="roleAppearance"]').textContent);
      const domTop = normalizeTextForParity(root.querySelector('[data-field="outfitTop"]').textContent);
      const domBottom = normalizeTextForParity(root.querySelector('[data-field="outfitBottom"]').textContent);
      const domAcc = normalizeTextForParity(root.querySelector('[data-field="outfitAccessory"]').textContent);
      assert.equal(domApp, normalizeTextForParity(expected.外貌), `${charId}[${formName}] 状态栏外貌不匹配`);
      assert.equal(domTop, normalizeTextForParity(expected.上装), `${charId}[${formName}] 状态栏上装不匹配`);
      assert.equal(domBottom, normalizeTextForParity(expected.下装), `${charId}[${formName}] 状态栏下装不匹配`);
      assert.equal(domAcc, normalizeTextForParity(expected.饰品), `${charId}[${formName}] 状态栏饰品不匹配`);

      const contact = phoneApi.getContacts().find(c => c.id === charId);
      assert.ok(contact, `通讯录必须包含 ${charId}`);
      assert.equal(normalizeTextForParity(contact.appearance), normalizeTextForParity(expected.外貌), `${charId}[${formName}] 通讯录外貌未同步`);
      const phoneOutfit = String(contact.outfit || '');
      assert.ok(phoneOutfit.includes(normalizeTextForParity(expected.上装)), `${charId}[${formName}] 通讯录服装未同步上装`);
      assert.ok(phoneOutfit.includes(normalizeTextForParity(expected.下装)), `${charId}[${formName}] 通讯录服装未同步下装`);
      assert.ok(phoneOutfit.includes(normalizeTextForParity(expected.饰品)), `${charId}[${formName}] 通讯录服装未同步饰品`);
    };

    await verifyLiveFormSync('MT-CHAR-SYLPHY-001', '幼年');
    await verifyLiveFormSync('MT-CHAR-SYLPHY-001', '婚后');
    await verifyLiveFormSync('SP-CHAR-CINDERELLA-001', '灰姑娘');
    await verifyLiveFormSync('SP-CHAR-CINDERELLA-001', '厄什栗');
    await verifyLiveFormSync('EIS-CHAR-BETA-001', '夏目香织');
    await verifyLiveFormSync('EIS-CHAR-BETA-001', '贝塔');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Test 3: Canon Spot Assertions (诀 / 庄方宜 / 阿芙 / 菲奥娜 / 古科性别女 / 0355 & 0361 & 0570)
// ============================================================================
test('v0.4.3 断言③: 重点实锤角色点检（诀/庄方宜详略零打架、阿芙露背女仆白丝、菲奥娜褐肤雀斑银灰发、古科女性别勘误与 0355/0361/0570 工具物品清零）', () => {
  const reg = getCompiledRegistrySnapshot();
  const charEntries = loadAllCharWorldbooks();
  const pairing = buildCharacterPairingIndex(charEntries);

  // 1. 终末地·诀 (EF-CHAR-ARCANE-001): 超高开衩 + 过膝; _略.md ZERO 长裤!
  const jueReg = reg.characters['EF-CHAR-ARCANE-001'];
  const juePair = pairing['EF-CHAR-ARCANE-001'];
  assert.ok(jueReg?.appearance?.下装.includes('超高开衩') && jueReg.appearance.下装.includes('过膝'), `诀下装必须含超高开衩与过膝袜，实际：${jueReg?.appearance?.下装}`);
  assert.ok(juePair?.detailParsed?.appearanceSummary?.下装.includes('超高开衩'));
  if (juePair?.brief) {
    assert.equal(/特勤长裤|长裤/.test(juePair.brief.content), false, `诀 _略.md 严禁残留旧脑补「长裤/特勤长裤」：\n${juePair.brief.content}`);
  }

  // 2. 终末地·庄方宜 (EF-CHAR-ZHUANGFANGYI-001): 阔腿长裤; _略.md ZERO 长裙!
  const zfyReg = reg.characters['EF-CHAR-ZHUANGFANGYI-001'];
  const zfyPair = pairing['EF-CHAR-ZHUANGFANGYI-001'];
  assert.ok(zfyReg?.appearance?.下装.includes('阔腿长裤'), `庄方宜下装必须含阔腿长裤，实际：${zfyReg?.appearance?.下装}`);
  assert.ok(zfyPair?.detailParsed?.appearanceSummary?.下装.includes('阔腿长裤'));
  if (zfyPair?.brief) {
    assert.equal(/长裙/.test(zfyPair.brief.content), false, `庄方宜 _略.md 严禁残留旧脑补「长裙」：\n${zfyPair.brief.content}`);
  }

  // 3. 白银·阿芙 (SP-CHAR-ALF-001): 大露背 + 女仆 + 连裤白丝
  const alfReg = reg.characters['SP-CHAR-ALF-001'];
  assert.ok(alfReg?.appearance?.上装.includes('大露背') && alfReg.appearance.上装.includes('女仆'), `阿芙上装必须含大露背女仆，实际：${alfReg?.appearance?.上装}`);
  assert.ok(alfReg?.appearance?.下装.includes('纯白色') && alfReg.appearance.下装.includes('连裤丝袜'), `阿芙下装必须含纯白色连裤白丝，实际：${alfReg?.appearance?.下装}`);

  // 4. 终末地·菲奥娜 (EF-CHAR-FIONA-001): 褐/古铜肤 + 雀斑 + 银灰/灰白发
  const fionaReg = reg.characters['EF-CHAR-FIONA-001'];
  const fionaApp = String(fionaReg?.appearance?.外貌 || '');
  assert.ok(/褐|古铜/.test(fionaApp) && fionaApp.includes('雀斑') && /银灰|灰白/.test(fionaApp), `菲奥娜外貌必须含褐/古铜肤、雀斑与银灰/灰白发，实际：${fionaApp}`);

  // 5. 白银·古科 (SP-CHAR-GUCIA-001): Canon female gender fix + pleated mini-skirt + Roman strap boots
  const guciaReg = reg.characters['SP-CHAR-GUCIA-001'];
  const guciaWb = charEntries.find(e => e.id === 253);
  assert.ok(guciaReg && guciaWb);
  assert.equal(guciaReg.gender, '女', `古科注册表 gender 必须修正为 '女'，实际：${guciaReg.gender}`);
  const guciaParsed = parseCharacterFormatV1(guciaWb.content, guciaWb);
  assert.equal(guciaParsed.basicInfo?.性别, '女', `0253 古科 _详.md 性别必须修正为 '女'，实际：${guciaParsed.basicInfo?.性别}`);
  assert.equal(/- 性别[：:]\s*男/.test(guciaWb.content), false, '0253 古科严禁残留「性别：男」');
  assert.equal(/他不会替|他所追寻/.test(guciaWb.content), false, '0253 古科严禁残留指代本人的男性代词「他」');
  assert.ok(guciaReg.appearance.下装.includes('百褶短裙') && guciaReg.appearance.下装.includes('罗马绑带'), `古科下装必须含百褶短裙与罗马绑带凉鞋短靴，实际：${guciaReg.appearance.下装}`);

  // 6. Task 3.2: 0355 (Claire), 0361 (Aurora), 0570 (Orsted) 工具 & 物品 ZERO director/chapter meta-parens!
  for (const uid of [355, 361, 570]) {
    const entry = charEntries.find(e => e.id === uid);
    assert.ok(entry, `未找到 uid=${uid} 角色世界书`);
    const parsed = parseCharacterFormatV1(entry.content, entry);
    for (const secKey of ['工具', '物品']) {
      for (const line of parsed.sections?.[secKey] || []) {
        assertCleanPlayerText(`wb#${uid}.sections.${secKey}`, line);
      }
    }
    for (const bucket of ['装备', '背包', '素材']) {
      for (const [itemName, itemObj] of Object.entries(parsed.initialLoadout?.[bucket] || {})) {
        assertCleanPlayerText(`wb#${uid}.loadout.${bucket}.${itemName}`, itemObj?.描述 || '');
      }
    }
  }

  // 7. v0.4.4 Task 4.2: Declarative anti-spoiler override helper (Mu & Nu) matches live registry & worldbooks!
  assert.ok(CALIBRATION_ANTI_SPOILER_OVERRIDES['EIS-CHAR-MU-001']);
  assert.ok(CALIBRATION_ANTI_SPOILER_OVERRIDES['EIS-CHAR-NU-001']);
  const muSanitized = applyCalibrationAntiSpoilerBlock('EIS-CHAR-MU-001', {
    top: '表世界校医态外披雪白硬挺翻领医师白大褂',
  });
  assert.equal(muSanitized.top, '外披雪白硬挺翻领医师白大褂');
  const nuSanitized = applyCalibrationAntiSpoilerBlock('EIS-CHAR-NU-001', {
    appearance: ['潜伏校园时则可盘起丸子头瞬间切换朴素学生感'],
    accessory: '潜伏专用平光圆框眼镜',
  }, '妮可莱塔');
  assert.equal(nuSanitized.appearance[0].includes('潜伏'), false);
  assert.equal(nuSanitized.accessory, '素雅平光圆框眼镜');
  assert.equal(String(reg.characters['EIS-CHAR-MU-001']?.appearance?.上装 || '').includes('表世界校医态'), false);
  assert.equal(String(reg.characters['EIS-CHAR-NU-001']?.formAppearanceOverrides?.['妮可莱塔']?.饰品 || '').includes('潜伏'), false);
});

// ============================================================================
// Test 4: Idempotency Check (tools/apply-outfit-calibration.mjs --check)
// ============================================================================
test('v0.4.3 断言④: tools/apply-outfit-calibration.mjs 语法合规且 --check 幂等校验 0 漂移', () => {
  const scriptPath = path.join(PROJECT_ROOT, 'tools', 'apply-outfit-calibration.mjs');
  assert.equal(fs.existsSync(scriptPath), true, '必须存在 tools/apply-outfit-calibration.mjs 幂等同步脚本');

  const syn = spawnSync(process.execPath, ['--check', scriptPath], { encoding: 'utf8' });
  assert.equal(syn.status, 0, `apply-outfit-calibration.mjs 语法检查失败：${syn.stderr}`);

  // Locate optional external read-only calibration JSON via repo-relative resolution (zero hardcoded local paths!)
  const relCalibrationJson = path.resolve(
    PROJECT_ROOT,
    '..',
    '..',
    'other',
    'work-libraries',
    '角色辨识审查',
    'outfit-3d-calibration-v042.json',
  );
  if (fs.existsSync(relCalibrationJson)) {
    const chk = spawnSync(process.execPath, [scriptPath, '--check'], {
      cwd: PROJECT_ROOT,
      encoding: 'utf8',
    });
    assert.equal(
      chk.status,
      0,
      `apply-outfit-calibration.mjs --check 必须报告 0 漂移（退出码 0），实际 exit=${chk.status}:\n${chk.stdout}\n${chk.stderr}`,
    );
  }
});
