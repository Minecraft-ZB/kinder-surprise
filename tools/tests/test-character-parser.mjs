import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KS_CHAR_ID_PATTERN,
  parseCharacterFormatV1,
  stripStageDiffSection,
  buildCharacterPairingIndex,
} from '../../src/scripts/shared/character-parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const SP_CHAR_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'silver-palace', 'characters');
const EIS_CHAR_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'eminence-in-shadow', 'characters');
const EF_CHAR_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'arknights-endfield', 'characters');
const MT_CHAR_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'mushoku-tensei', 'characters');
const WB_MANIFEST_PATH = path.join(PROJECT_ROOT, 'src', 'worldbook', 'manifest.json');

const MUNIN_DETAIL_PATH = path.join(SP_CHAR_DIR, '0220_id220_SP-CHAR-MUNIN-001_雾宁_详.md');
const MUNIN_BRIEF_PATH = path.join(SP_CHAR_DIR, '0221_id221_SP-CHAR-MUNIN-001_雾宁_略.md');
const CIND_DETAIL_PATH = path.join(SP_CHAR_DIR, '0224_id224_SP-CHAR-CINDERELLA-001_灰姑娘_详.md');
const CIND_BRIEF_PATH = path.join(SP_CHAR_DIR, '0225_id225_SP-CHAR-CINDERELLA-001_灰姑娘_略.md');
const KABOOM_DETAIL_PATH = path.join(SP_CHAR_DIR, '0250_id250_SP-CHAR-KABOOM-001_咯噔队长_详.md');
const CID_DETAIL_PATH = path.join(EIS_CHAR_DIR, '0330_id330_EIS-CHAR-CID-001_希德·卡盖诺_详.md');
const CID_BRIEF_PATH = path.join(EIS_CHAR_DIR, '0331_id331_EIS-CHAR-CID-001_希德·卡盖诺_略.md');
const NU_DETAIL_PATH = path.join(EIS_CHAR_DIR, '0348_id348_EIS-CHAR-NU-001_努_详.md');
const NU_BRIEF_PATH = path.join(EIS_CHAR_DIR, '0349_id349_EIS-CHAR-NU-001_努_略.md');

const muninDetailRaw = fs.readFileSync(MUNIN_DETAIL_PATH, 'utf8');
const muninBriefRaw = fs.readFileSync(MUNIN_BRIEF_PATH, 'utf8');
const cindDetailRaw = fs.readFileSync(CIND_DETAIL_PATH, 'utf8');
const cindBriefRaw = fs.readFileSync(CIND_BRIEF_PATH, 'utf8');
const kaboomDetailRaw = fs.readFileSync(KABOOM_DETAIL_PATH, 'utf8');
const cidDetailRaw = fs.readFileSync(CID_DETAIL_PATH, 'utf8');
const cidBriefRaw = fs.readFileSync(CID_BRIEF_PATH, 'utf8');
const nuDetailRaw = fs.readFileSync(NU_DETAIL_PATH, 'utf8');
const nuBriefRaw = fs.readFileSync(NU_BRIEF_PATH, 'utf8');

test('角色ID正则与 Stage 2 五份旗舰角色元信息解析（雾宁/灰姑娘/咯噔队长/希德/努）', () => {
  assert.equal(KS_CHAR_ID_PATTERN.test('SP-CHAR-MUNIN-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('SP-CHAR-CINDERELLA-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('SP-CHAR-KABOOM-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('EIS-CHAR-CID-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('EIS-CHAR-NU-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('ARK-CHAR-AMIYA-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('invalid_id'), false);

  const munin = parseCharacterFormatV1(muninDetailRaw, {
    id: 220,
    comment: '[silver-palace][角色-详]SP-CHAR-MUNIN-001 雾宁',
    keys: ['雾宁', '女侦探', '乌鸦的利爪'],
  });
  assert.equal(munin.isCharacterEntry, true);
  assert.equal(munin.formatVersion, 'v1');
  assert.equal(munin.archiveKind, 'detail');
  assert.equal(munin.meta.id, 'SP-CHAR-MUNIN-001');
  assert.equal(munin.meta.workId, 'silver-palace');
  assert.equal(munin.meta.displayName, '雾宁');
  assert.ok(munin.meta.aliases.includes('雾宁') && munin.meta.aliases.includes('Munin'));
  assert.equal(munin.basicInfo.本名, '雾宁');
  assert.ok(munin.basicInfo.阵营.includes('数探事务所'));

  const muninBrief = parseCharacterFormatV1(muninBriefRaw, {
    id: 221,
    comment: '[silver-palace][角色-略]SP-CHAR-MUNIN-001 雾宁',
  });
  assert.equal(muninBrief.isCharacterEntry, true);
  assert.equal(muninBrief.archiveKind, 'brief');
  assert.equal(muninBrief.meta.id, 'SP-CHAR-MUNIN-001');
  assert.ok(muninBrief.appearanceSummary.外貌.length > 0, '雾宁略版外貌不应为空');

  const cind = parseCharacterFormatV1(cindDetailRaw, {
    id: 224,
    comment: '[silver-palace][角色-详]SP-CHAR-CINDERELLA-001 灰姑娘',
  });
  assert.equal(cind.isCharacterEntry, true);
  assert.equal(cind.meta.id, 'SP-CHAR-CINDERELLA-001');
  assert.equal(cind.meta.workId, 'silver-palace');
  assert.equal(cind.meta.multiForm, true);
  assert.deepEqual(cind.meta.forms, ['厄什栗', '灰姑娘']);

  const kaboom = parseCharacterFormatV1(kaboomDetailRaw, {
    id: 250,
    comment: '[silver-palace][角色-详]SP-CHAR-KABOOM-001 咯噔队长',
  });
  assert.equal(kaboom.isCharacterEntry, true);
  assert.equal(kaboom.archiveKind, 'detail');
  assert.equal(kaboom.meta.id, 'SP-CHAR-KABOOM-001');
  assert.equal(kaboom.meta.displayName, '咯噔队长');

  const cid = parseCharacterFormatV1(cidDetailRaw, {
    id: 330,
    comment: '[eminence-in-shadow][角色-详]EIS-CHAR-CID-001 希德·卡盖诺',
  });
  assert.equal(cid.isCharacterEntry, true);
  assert.equal(cid.meta.id, 'EIS-CHAR-CID-001');
  assert.equal(cid.meta.workId, 'eminence-in-shadow');
  assert.equal(cid.meta.multiForm, true);
  assert.deepEqual(cid.meta.forms, ['希德·卡盖诺', '暗影', '吉米纳·塞涅', '约翰·史密斯', '铃木霍普', '开膛手杰克']);

  const cidBrief = parseCharacterFormatV1(cidBriefRaw, {
    id: 331,
    comment: '[eminence-in-shadow][角色-略]EIS-CHAR-CID-001 希德·卡盖诺',
  });
  assert.equal(cidBrief.isCharacterEntry, true);
  assert.equal(cidBrief.archiveKind, 'brief');
  assert.equal(cidBrief.meta.id, 'EIS-CHAR-CID-001');

  const nu = parseCharacterFormatV1(nuDetailRaw, {
    id: 348,
    comment: '[eminence-in-shadow][角色-详]EIS-CHAR-NU-001 努',
  });
  assert.equal(nu.isCharacterEntry, true);
  assert.equal(nu.meta.id, 'EIS-CHAR-NU-001');
  assert.equal(nu.meta.displayName, '努');
  assert.equal(nu.meta.multiForm, true);
  assert.deepEqual(nu.meta.forms, ['努', '妮可莱塔']);

  // Shift-Left #219 AI-01: 1-char CJK "努" and <=2-char ASCII "Nu" are strictly forbidden even with selective:true;
  // manifest entries 348/349 must use unambiguous triggers (incl. regex /\bNu\b/) with selective: false.
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const nuManifestEntries = manifest.entries.filter(e => String(e.comment || '').includes('EIS-CHAR-NU-001'));
  assert.equal(nuManifestEntries.length, 2, 'manifest.json 应包含努的详/略 2 条记录');
  for (const entry of nuManifestEntries) {
    assert.equal(entry.keys.includes('努'), false, `AI-01: 条目 ${entry.id} 严禁包含裸单字主关键词「努」`);
    assert.equal(entry.keys.includes('Nu'), false, `AI-01: 条目 ${entry.id} 严禁包含裸两字母主关键词「Nu」`);
    assert.ok(entry.keys.includes('妮可莱塔'), `条目 ${entry.id} 应包含无歧义关键词「妮可莱塔」`);
    assert.ok(entry.keys.includes('第十三号'), `条目 ${entry.id} 应包含无歧义关键词「第十三号」`);
    assert.ok(entry.keys.includes('/\\bNu\\b/i'), `条目 ${entry.id} 应使用忽略大小写的单词边界正则 /\\bNu\\b/i`);
    assert.equal(entry.selective, false, `条目 ${entry.id} 使用无歧义触发词后应为 selective: false`);
  }

  // Shift-Left #219 AI-08: Cid detail profile reinforces Shadow first-person 「吾」 voice anchor
  assert.ok(cidDetailRaw.includes('吾名暗影') || cidDetailRaw.includes('「吾」'), 'AI-08: 希德详版必须强化暗影形态「吾」自称语音锚点');
});

test('多行 "- " 列表分区永不返回空字符串（外貌/服装/武器/工具/物品/能力/经历/秘密/语言示例）', () => {
  const requiredSections = ['外貌', '服装', '武器', '工具', '物品', '能力', '经历', '秘密', '语言示例'];
  const fixtures = [
    ['雾宁', muninDetailRaw],
    ['灰姑娘', cindDetailRaw],
    ['咯噔队长', kaboomDetailRaw],
    ['希德·卡盖诺', cidDetailRaw],
    ['努', nuDetailRaw],
  ];

  for (const [label, raw] of fixtures) {
    const parsed = parseCharacterFormatV1(raw);
    for (const sec of requiredSections) {
      assert.ok(
        Array.isArray(parsed.sections[sec]) && parsed.sections[sec].length > 0,
        `${label} 的多行列表分区「${sec}」不应为空`,
      );
      for (const item of parsed.sections[sec]) {
        assert.ok(typeof item === 'string' && item.trim().length > 0, `${label}.${sec} 不应包含空项`);
        assert.equal(/<\/角色档案_[详略]>/.test(item), false, `${label}.${sec} 不应泄露闭合标签：${item}`);
      }
    }
    for (const item of parsed.sections.备注 || []) {
      assert.equal(/<\/角色档案_[详略]>/.test(item), false, `${label}.备注 不应泄露闭合标签：${item}`);
    }
    assert.ok(parsed.appearanceSummary.外貌.trim().length > 0, `${label} appearanceSummary.外貌 不应为空`);
    assert.ok(parsed.appearanceSummary.上装.trim().length > 0, `${label} appearanceSummary.上装 不应为空`);
    assert.ok(parsed.appearanceSummary.下装.trim().length > 0, `${label} appearanceSummary.下装 不应为空`);
    // v0.3.5 B1-06: 0224 灰姑娘前台净化为纯公开「厄什栗」文书助手态（1 条公开能力，高幕燃烧战技收归阶段差异）
    const minAbilities = label === '灰姑娘' ? 1 : 2;
    assert.ok(Object.keys(parsed.abilitiesMap).length >= minAbilities, `${label} abilitiesMap 应映射出公开能力条目`);
  }
});

test('双层嵌套人际关系（target + 缩进子项）在双世界旗舰档案中解析正确', () => {
  const munin = parseCharacterFormatV1(muninDetailRaw);
  assert.ok(munin.sections.relationships.length >= 4, '雾宁应解析出至少 4 条人际关系');
  const huginRel = munin.sections.relationships.find(r => r.target.includes('海基'));
  assert.ok(huginRel, '雾宁人际关系应包含双胞胎弟弟「海基」');
  assert.ok(huginRel.details.length >= 2, '海基关系应包含 2 条以上嵌套子项');
  assert.ok(huginRel.details.some(d => d.includes('双胞胎')), '嵌套子项内容应完整保留');
  assert.ok(munin.relationshipClues['海基']?.includes('乌鸦之喙'), 'relationshipClues 应汇总目标与嵌套说明');

  const cid = parseCharacterFormatV1(cidDetailRaw);
  assert.ok(cid.sections.relationships.length >= 5, '希德应解析出至少 5 条人际关系');
  const alphaRel = cid.sections.relationships.find(r => r.target.includes('阿尔法'));
  assert.ok(alphaRel, '希德人际关系应包含「阿尔法」');
  assert.ok(alphaRel.summary.includes('第一席') || alphaRel.details.some(d => d.includes('七影')), '应保留阿尔法关系说明');

  const nu = parseCharacterFormatV1(nuDetailRaw);
  const gammaRel = nu.sections.relationships.find(r => r.target.includes('伽玛'));
  assert.ok(gammaRel, '努人际关系应包含直属上司「伽玛」');
});

test('双世界专属扩展字段（反应釜属性/动机身份/魔力与史莱姆适配/表里马甲 + 第三方合成扩展）无硬编码捕获', () => {
  const munin = parseCharacterFormatV1(muninDetailRaw);
  assert.ok(munin.basicInfo.extensions['反应釜属性']?.includes('重力'), '白银之城角色应自动捕获「反应釜属性」');
  assert.ok(munin.basicInfo.extensions['动机身份']?.includes('英雄'), '白银之城角色应自动捕获「动机身份」');
  assert.equal(munin.basicInfo.extensions['稀有度'], undefined, 'AI-03: 玩家面基础档案不应包含「稀有度/5★」抽卡元术语');

  const cid = parseCharacterFormatV1(cidDetailRaw);
  assert.ok(cid.basicInfo.extensions['魔力与史莱姆适配'], '影之实力者角色应自动捕获「魔力与史莱姆适配」');
  assert.ok(cid.basicInfo.extensions['表里马甲'], '影之实力者角色应自动捕获「表里马甲」');

  // Synthetic third-world card verifying zero core hardcoding for arbitrary world extensions & extraAbilities
  const synthetic = `
<角色档案_详>
元信息:
  人物ID: ARK-CHAR-TEST-001
  作品ID: arknights-endfield
  显示名: 测试干员
  检索别名: 测试干员, 代号测试
  档案版本: 详细
  首次可见: 第1章

# 测试干员

基本信息：
- 本名：测试干员
- 代号：测试者
- 性别：女
- 矿石病感染情况：体表无结晶，血液源石结晶密度 0.12u/L（非感染者）
- 液态白银亲和度：高阶（适配）

外貌：
- 黑色短发，琥珀色眼瞳。

服装：
- 上装：深灰机能风外套。

能力：
- 战术指挥：擅长多小队协同调度。

源石技艺：
- 脉冲屏障：展开定向源石护盾抵御冲击波；使用条件：需持有标准法杖。
</角色档案_详>
`;
  const parsed = parseCharacterFormatV1(synthetic);
  assert.equal(parsed.isCharacterEntry, true);
  assert.equal(parsed.meta.workId, 'arknights-endfield');
  assert.ok(parsed.basicInfo.extensions['矿石病感染情况']?.includes('0.12u/L'), '应自动捕获矿石病感染情况到 extensions');
  assert.ok(parsed.basicInfo.extensions['液态白银亲和度']?.includes('高阶'), '应自动捕获任意世界扩展键到 extensions');
  assert.ok(Array.isArray(parsed.sections.extraAbilities['源石技艺']) && parsed.sections.extraAbilities['源石技艺'].length === 1, '应捕获世界专属能力分区「源石技艺」');
  assert.ok(parsed.abilitiesMap['脉冲屏障'], 'extraAbilities 中的能力也应并入 abilitiesMap');
  assert.ok(parsed.abilitiesMap['脉冲屏障'].说明.includes('[源石技艺]'), 'extraAbilities 说明应保留来源分区标签');
});

test('阶段差异分区剥离：灰姑娘与希德的基础 appearanceSummary 绝不泄露后期幕段剧透', () => {
  // 1. Silver Palace: Cinderella (厄什栗 / 灰姑娘)
  const cind = parseCharacterFormatV1(cindDetailRaw);
  assert.ok(cind.stageDiff.length > 100, '灰姑娘 parsed.stageDiff 应保留原始阶段差异信息');
  const cindAppCombined = Object.values(cind.appearanceSummary).join(' ');
  const cindStripped = stripStageDiffSection(cindDetailRaw);
  assert.ok(cindStripped.includes('初始装备与背包:'), 'stripStageDiffSection 不应误删后续顶层 YAML 块');
  assert.ok(cindStripped.includes('外貌：') && cindStripped.includes('服装：'), 'stripStageDiffSection 应完整保留基础外貌与服装');
  const cindStageContentLines = cind.stageDiff.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('<%'));
  assert.ok(cindStageContentLines.length >= 3, '灰姑娘阶段差异应包含多条阶段内容行');
  for (const line of cindStageContentLines) {
    assert.equal(cindStripped.includes(line), false, `stripStageDiffSection 必须完整剥离阶段差异正文行：${line.slice(0, 32)}`);
  }
  assert.equal(cindAppCombined.includes('第五幕'), false, '灰姑娘基础 appearanceSummary 严禁泄露第五幕剧透');

  // 2. Eminence in Shadow: Cid (希德·卡盖诺 / 暗影)
  const cid = parseCharacterFormatV1(cidDetailRaw);
  assert.ok(cid.stageDiff.includes('All Range Atomic'), '希德 parsed.stageDiff 应保留阶段差异信息');
  assert.ok(cid.stageDiff.includes('林德布尔姆圣域'), '希德 parsed.stageDiff 应保留后续章节差异');
  const cidAppCombined = Object.values(cid.appearanceSummary).join(' ');
  assert.equal(cidAppCombined.includes('All Range Atomic'), false, '希德基础 appearanceSummary 严禁泄露后期招式/幕段剧透');
  assert.equal(cidAppCombined.includes('林德布尔姆圣域'), false, '希德基础 appearanceSummary 严禁泄露第2卷圣域剧透');
  const cidStripped = stripStageDiffSection(cidDetailRaw);
  const cidStageLines = cid.stageDiff.split('\n').map(l => l.trim()).filter(Boolean);
  assert.ok(cidStageLines.length >= 5, '希德阶段差异应包含多章差异条目');
  for (const line of cidStageLines) {
    assert.equal(cidStripped.includes(line), false, `stripStageDiffSection 必须完整移除阶段差异行：${line.slice(0, 32)}`);
  }
  assert.equal(cidStripped.includes('披小丑装与扑克牌启用初代'), false, 'stripStageDiffSection 应移除第7章阶段差异内容');
  assert.ok(cidStripped.includes('初始装备与背包:'), 'stripStageDiffSection 不应误删希德的初始装备 YAML 块');
  assert.ok(cidStripped.includes('米德加尔魔剑士学园'), 'stripStageDiffSection 应保留基础学园制服描写');
});

test('双轨初始装备（轨道 2 — 咯噔队长与努无 YAML 块时自然语言自动转换装备与背包）', () => {
  // Silver Palace Track 2: Captain Kaboom
  const kaboom = parseCharacterFormatV1(kaboomDetailRaw);
  assert.equal(kaboom.initialLoadout.source, 'natural');
  assert.equal(kaboom.initialLoadout.金钱, undefined);

  const kaboomEquip = Object.keys(kaboom.initialLoadout.装备);
  assert.ok(kaboomEquip.length >= 2, '咯噔队长武器应自动转换为已装备条目');
  for (const name of kaboomEquip) {
    assert.equal(kaboom.initialLoadout.装备[name].已装备, true, `轨道 2 武器「${name}」必须已装备`);
    assert.equal(kaboom.initialLoadout.装备[name].类型, '武器');
  }
  const kaboomBag = Object.keys(kaboom.initialLoadout.背包);
  assert.ok(kaboomBag.length >= 2, '咯噔队长工具/物品应自动转换为背包条目');
  for (const name of kaboomBag) {
    assert.equal(kaboom.initialLoadout.背包[name].已装备, false);
    assert.equal(kaboom.initialLoadout.背包[name].品质, '普通');
  }

  // Eminence in Shadow Track 2: Nu
  const nu = parseCharacterFormatV1(nuDetailRaw);
  assert.equal(nu.initialLoadout.source, 'natural');
  assert.equal(nu.initialLoadout.金钱, undefined);
  assert.ok(nu.initialLoadout.装备['史莱姆暗杀黑刃']?.已装备 === true, '努的武器应自动转为已装备');
  assert.ok(Object.keys(nu.initialLoadout.背包).length >= 2, '努的易容化妆箱与杂物袋应自动转为背包条目');
});

test('双轨初始装备（轨道 1 — 雾宁/灰姑娘/希德含结构化 YAML 块时精确解析金钱/多币种/装备/背包/素材）', () => {
  // Silver Palace Track 1: Munin
  const munin = parseCharacterFormatV1(muninDetailRaw);
  assert.equal(munin.initialLoadout.source, 'yaml');
  assert.equal(munin.initialLoadout.金钱, 1800);
  assert.ok(munin.initialLoadout.装备['银雕渡鸦手杖剑']?.已装备 === true, '雾宁应解析出已装备武器：银雕渡鸦手杖剑');
  assert.ok(munin.initialLoadout.装备['特制侦探火铳'], '雾宁应解析出副武器：特制侦探火铳');
  assert.ok(munin.initialLoadout.背包['腕载银色蒸汽仪表'], '雾宁应解析出背包工具');
  assert.ok(munin.initialLoadout.素材['高纯液态白银瓶'], '雾宁应解析出素材条目');

  // Silver Palace Track 1: Cinderella
  const cind = parseCharacterFormatV1(cindDetailRaw);
  assert.equal(cind.initialLoadout.source, 'yaml');
  assert.equal(cind.initialLoadout.金钱, 420);
  assert.ok(Object.keys(cind.initialLoadout.装备).length >= 1, '灰姑娘应解析出初始装备');

  // Eminence in Shadow Track 1: Cid (v0.3.5 B1-03: aligned to 30,000 Sony)
  const cid = parseCharacterFormatV1(cidDetailRaw);
  assert.equal(cid.initialLoadout.source, 'yaml');
  assert.equal(cid.initialLoadout.金钱, 30000);
  assert.deepEqual(cid.initialLoadout.多币种, { mitsugoshi_note: 2, shadow_crest: 1 });
  assert.ok(cid.initialLoadout.装备['漆黑史莱姆魔剑']?.已装备 === true, '希德应解析出漆黑史莱姆魔剑');
  assert.ok(cid.initialLoadout.背包['四越高级扑克牌'], '希德应解析出背包物品');
  assert.ok(cid.initialLoadout.素材['高纯度史莱姆核心液'], '希德应解析出素材条目');
});

test('Stage 3 / v0.3.9 全量 275 份四世界角色档案批量解析与放宽配对索引（detail || brief）', () => {
  const spFiles = fs.readdirSync(SP_CHAR_DIR).filter(f => f.endsWith('.md')).sort();
  const eisFiles = fs.readdirSync(EIS_CHAR_DIR).filter(f => f.endsWith('.md')).sort();
  const efFiles = fs.readdirSync(EF_CHAR_DIR).filter(f => f.endsWith('.md')).sort();
  const mtFiles = fs.readdirSync(MT_CHAR_DIR).filter(f => f.endsWith('.md')).sort();
  assert.equal(spFiles.length, 45, '白银之城 characters/ 必须包含精确 45 份档案');
  assert.equal(eisFiles.length, 68, '影之实力者 characters/ 必须包含精确 68 份档案');
  assert.equal(efFiles.length, 88, '明日方舟：终末地 characters/ 必须包含精确 88 份档案');
  assert.equal(mtFiles.length, 74, '无职转生 characters/ 必须包含精确 74 份档案');

  const allEntries = [];
  let track1Count = 0;
  let track2Count = 0;

  for (const [worldId, dir, files] of [
    ['silver-palace', SP_CHAR_DIR, spFiles],
    ['eminence-in-shadow', EIS_CHAR_DIR, eisFiles],
    ['arknights-endfield', EF_CHAR_DIR, efFiles],
    ['mushoku-tensei', MT_CHAR_DIR, mtFiles],
  ]) {
    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      const idMatch = file.match(/_id(\d+)_/);
      const id = idMatch ? Number(idMatch[1]) : 0;
      const parsed = parseCharacterFormatV1(content, { id, comment: file });

      assert.equal(parsed.isCharacterEntry, true, `${worldId}/${file} 必须被解析为有效角色档案`);
      assert.equal(KS_CHAR_ID_PATTERN.test(parsed.meta.id), true, `${worldId}/${file} 人物ID不合规：${parsed.meta.id}`);
      assert.equal(parsed.meta.workId, worldId, `${worldId}/${file} 作品ID必须为 ${worldId}`);
      assert.ok(parsed.appearanceSummary.外貌.trim().length > 0, `${worldId}/${file} appearanceSummary.外貌 不得为空`);

      for (const [secKey, list] of Object.entries(parsed.sections)) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (typeof item === 'string') {
            assert.equal(/<\/角色档案_[详略]>/.test(item), false, `${worldId}/${file} 分区 ${secKey} 泄露闭合标签`);
          }
        }
      }

      if (parsed.archiveKind === 'detail') {
        if (parsed.initialLoadout.source === 'yaml') track1Count++;
        else track2Count++;
      }

      allEntries.push({ id, comment: `[${worldId}][角色-${parsed.archiveKind === 'detail' ? '详' : '略'}]${parsed.meta.id} ${parsed.meta.displayName}`, content });
    }
  }

  assert.equal(allEntries.length, 275, '全量四世界角色档案总数必须为 275');
  assert.ok(track1Count >= 40 && track2Count >= 40, `双轨覆盖不足：Track1=${track1Count}, Track2=${track2Count}`);

  // Add non-character entry and synthetic brief-only guest to verify relaxed pairing rules
  const nonCharLocation = {
    id: 203,
    comment: '[silver-palace][地点]SP-LOC-001 浮行之宫与白银宫空域',
    content: '<地点>\n地点ID: SP-LOC-001\n# 浮行之宫与白银宫空域\n</地点>',
  };
  const briefOnlySynthetic = {
    id: 999,
    comment: '[silver-palace][角色-略]SP-CHAR-GUEST-999 访客',
    content: `<角色档案_略>
元信息:
  人物ID: SP-CHAR-GUEST-999
  作品ID: silver-palace
  显示名: 访客
  档案版本: 缩略
# 访客
基本信息：
- 性别：女
外貌：
- 银灰短发
</角色档案_略>`,
  };

  const index = buildCharacterPairingIndex([nonCharLocation, ...allEntries, briefOnlySynthetic]);
  assert.equal(index.has('SP-LOC-001'), false, '非角色地点条目不应进入角色配对索引');
  assert.equal(Object.keys(index).length, 150, '275 份真实四世界角色档案（149 组）+ 1 份合成单略版角色应共索引 150 组');

  // Verify new Stage 3 flagship pairings: Endfield Endministrator F/M + Si, Mushoku Rudeus/Sylphy/Paul
  assert.equal(index.get('EF-CHAR-ENDMIN-F-001')?.canSwitch, true);
  assert.equal(index.get('EF-CHAR-ENDMIN-M-001')?.canSwitch, true);
  assert.equal(index.get('EF-CHAR-SI-001')?.canSwitch, true);
  assert.equal(index.get('MT-CHAR-RUDEUS-001')?.canSwitch, true);
  assert.equal(index.get('MT-CHAR-RUDEUS-001')?.forms.length, 5);
  assert.equal(index.get('MT-CHAR-SYLPHY-001')?.canSwitch, true);
  assert.equal(index.get('MT-CHAR-SYLPHY-001')?.forms.length, 3);
  assert.equal(index.get('MT-CHAR-PAUL-001')?.canSwitch, true);

  // Detail-only character: Captain Kaboom
  const kaboomGroup = index.get('SP-CHAR-KABOOM-001');
  assert.ok(kaboomGroup, '单详版咯噔队长应合法入表');
  assert.equal(kaboomGroup.hasDetail, true);
  assert.equal(kaboomGroup.hasBrief, false);
  assert.equal(kaboomGroup.canSwitch, false);
  assert.equal(kaboomGroup.primaryEntry.id, 250);

  // Paired characters: Munin, Cinderella, Cid, Nu
  const muninGroup = index.get('SP-CHAR-MUNIN-001');
  assert.equal(muninGroup.hasDetail, true);
  assert.equal(muninGroup.hasBrief, true);
  assert.equal(muninGroup.canSwitch, true);
  assert.equal(muninGroup.detailEntry.id, 220);
  assert.equal(muninGroup.briefEntry.id, 221);

  const cidGroup = index.get('EIS-CHAR-CID-001');
  assert.equal(cidGroup.canSwitch, true);
  assert.equal(cidGroup.multiForm, true);
  assert.equal(cidGroup.forms.length, 6);

  const nuGroup = index.get('EIS-CHAR-NU-001');
  assert.equal(nuGroup.canSwitch, true);
  assert.equal(nuGroup.detailEntry.id, 348);
  assert.equal(nuGroup.briefEntry.id, 349);

  // Brief-only synthetic character
  const guestGroup = index.get('SP-CHAR-GUEST-999');
  assert.ok(guestGroup, '单略版角色也应合法入表');
  assert.equal(guestGroup.hasDetail, false);
  assert.equal(guestGroup.hasBrief, true);
  assert.equal(guestGroup.canSwitch, false);
  assert.equal(guestGroup.primaryEntry.id, 999);
});

test('Stage v0.3.5 角色世界书永久护栏（方案 2 零情欲锁 + B1-03 影实索尼校准 + B1-06 防剧透净化 + B1-10 关键词收敛）', () => {
  // 1. Plan 2: ALL 275 character .md files across 4 worlds have ZERO 保护锁 / 特殊角色情欲保护 / protectedDesire
  const charDirs = [SP_CHAR_DIR, EIS_CHAR_DIR, EF_CHAR_DIR, MT_CHAR_DIR];
  let totalCharFiles = 0;
  for (const dir of charDirs) {
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
      totalCharFiles += 1;
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.equal(/保护锁|特殊角色情欲保护|protectedDesire/i.test(raw), false, `方案 2: 角色档案 ${file} 严禁残存情欲保护锁条款`);
      const parsed = parseCharacterFormatV1(raw);
      assert.equal(Object.prototype.hasOwnProperty.call(parsed.meta, 'protectedDesire'), false, `v0.3.5 R2 (#814 A-P2-01): ${file} 解析结果 meta 严禁再挂载已移除的 protectedDesire 字段`);
      assert.equal(parsed.meta.protectedDesire, undefined);
    }
  }
  assert.equal(totalCharFiles, 275, '四世界角色档案总数必须为 275');
  const parserSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'character-parser.js'), 'utf8');
  assert.equal(parserSrc.includes('protectedDesire'), false, 'v0.3.5 R2 (#814 A-P2-01): character-parser.js 严禁残存 protectedDesire 死代码');

  // 2. B1-03: Eminence in Shadow Track-1 Sony scale alignment
  const readChar = (dir, name) => fs.readFileSync(path.join(dir, name), 'utf8');
  const claire = parseCharacterFormatV1(readChar(EIS_CHAR_DIR, '0355_id355_EIS-CHAR-CLAIRE-001_克莱尔·卡盖诺_详.md'));
  const alexia = parseCharacterFormatV1(readChar(EIS_CHAR_DIR, '0357_id357_EIS-CHAR-ALEXIA-001_阿莱克西亚·米德加尔_详.md'));
  const gamma = parseCharacterFormatV1(readChar(EIS_CHAR_DIR, '0336_id336_EIS-CHAR-GAMMA-001_伽玛_详.md'));
  assert.equal(claire.initialLoadout.金钱, 44000, 'B1-03: 克莱尔初始金钱应对齐索尼尺度 44000');
  assert.equal(claire.initialLoadout.装备['镶红宝石家族长剑']?.估值, 85000, 'B1-03: 克莱尔长剑估值应精确对齐注册表 85000 索尼');
  assert.equal(alexia.initialLoadout.金钱, 90000, 'B1-03: 阿莱克西亚初始金钱应对齐索尼尺度 90000');
  assert.equal(alexia.initialLoadout.装备['王女制式宽柄长剑']?.估值, 120000, 'B1-03: 阿莱克西亚宽柄长剑估值应精确对齐注册表 120000 索尼');
  assert.equal(gamma.initialLoadout.金钱, 400000, 'B1-03: 伽玛初始金钱应对齐索尼尺度 400000');

  // 3. B1-06: High-sensitivity brief/detail purification
  const cindBrief = readChar(SP_CHAR_DIR, '0225_id225_SP-CHAR-CINDERELLA-001_灰姑娘_略.md');
  for (const leak of ['灰姑娘', '凶手', '燃烧', '石中流火', '砾区复仇者', 'UVW', '沃什']) {
    assert.equal(cindBrief.includes(leak), false, `B1-06: 0225 厄什栗略卡严禁泄露「${leak}」`);
  }
  const cindDetail = parseCharacterFormatV1(cindDetailRaw);
  assert.equal(Boolean(cindDetail.initialLoadout.装备['石中流火之谜']), false, 'B1-06: 0224 初始装备与背包严禁提前回填「石中流火之谜」');

  const sylphyBrief = readChar(MT_CHAR_DIR, '0543_id543_MT-CHAR-SYLPHY-001_希露菲叶特_略.md');
  for (const leak of ['希露菲', '青梅竹马', '女扮男装', '布耶纳村']) {
    assert.equal(sylphyBrief.includes(leak), false, `B1-06: 0543 菲兹学长略卡严禁泄露「${leak}」`);
  }
  const betaBrief = readChar(EIS_CHAR_DIR, '0335_id335_EIS-CHAR-BETA-001_贝塔_略.md');
  assert.equal(/贝塔|七影|暗影庭园/.test(betaBrief), false, 'B1-06: 0335 夏目香织略卡严禁泄露里身份');
  const pelicaBrief = readChar(EF_CHAR_DIR, '0441_id441_EF-CHAR-PERLICA-001_佩丽卡_略.md');
  assert.equal(pelicaBrief.includes('十年前相遇'), false, 'B1-06: 0441 佩丽卡略卡严禁泄露十年前相遇过往');

  // 4. B1-10: Keyword convergence & missing alias completion in manifest.json
  const manifest = JSON.parse(fs.readFileSync(WB_MANIFEST_PATH, 'utf8'));
  const byId = Object.fromEntries(manifest.entries.map(e => [e.id, e]));
  assert.ok(byId[348].keys.includes('/\\bNu\\b/i') && byId[349].keys.includes('/\\bNu\\b/i'), 'B1-10: 348/349 必须使用 /\\bNu\\b/i');
  assert.ok(byId[482].keys.includes('/\\bSi\\b/i') && byId[483].keys.includes('/\\bSi\\b/i'), 'B1-10: 482/483 必须使用 /\\bSi\\b/i');
  assert.ok(byId[228].keys.includes('/\\bRex\\b/i') && !byId[228].keys.includes('Rex'), 'B1-10: 228 必须收敛裸 Rex 为 /\\bRex\\b/i');
  assert.equal(byId[260].keys.includes('石蜡'), false, 'B1-10: 260 严禁保留宽泛裸词「石蜡」');
  assert.ok(byId[260].keys.includes('蜡烛面袭击者'), 'B1-10: 260 应补齐别名「蜡烛面袭击者」');
  assert.ok(byId[259].keys.includes('UVW厂主') && byId[261].keys.includes('罗姆'), 'B1-10: 259/261 应补齐别名');
  assert.ok(byId[568].keys.includes('塞伦特') && byId[568].keys.includes('白面具'), 'B1-10: 568 应补齐塞伦特/白面具');
  assert.ok(byId[570].keys.includes('龙神'), 'B1-10: 570 应补齐别名「龙神」');
  for (const genericAdminKey of ['管理员', '终末地管理员', 'Endmin', 'Endministrator']) {
    assert.equal(byId[436].keys.includes(genericAdminKey), false, `B1-10: 436 女管理员不得包含共用泛词「${genericAdminKey}」`);
    assert.equal(byId[438].keys.includes(genericAdminKey), false, `B1-10: 438 男管理员不得包含共用泛词「${genericAdminKey}」`);
  }
});
