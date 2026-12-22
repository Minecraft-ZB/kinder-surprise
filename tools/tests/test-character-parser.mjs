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
const DEMO_CHAR_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'demo-hub', 'characters');

const LUNA_DETAIL_PATH = path.join(DEMO_CHAR_DIR, '0105_id105_DEMO-CHAR-LUNA-001_露娜_详.md');
const KAI_DETAIL_PATH = path.join(DEMO_CHAR_DIR, '0106_id106_DEMO-CHAR-KAI-001_凯尔_详.md');
const KAI_BRIEF_PATH = path.join(DEMO_CHAR_DIR, '0107_id107_DEMO-CHAR-KAI-001_凯尔_略.md');

const lunaDetailRaw = fs.readFileSync(LUNA_DETAIL_PATH, 'utf8');
const kaiDetailRaw = fs.readFileSync(KAI_DETAIL_PATH, 'utf8');
const kaiBriefRaw = fs.readFileSync(KAI_BRIEF_PATH, 'utf8');

test('角色ID正则与真实示例角色元信息解析（露娜详 / 凯尔详 / 凯尔略）', () => {
  assert.equal(KS_CHAR_ID_PATTERN.test('DEMO-CHAR-LUNA-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('DEMO-CHAR-KAI-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('ARK-CHAR-AMIYA-001'), true);
  assert.equal(KS_CHAR_ID_PATTERN.test('invalid_id'), false);

  const luna = parseCharacterFormatV1(lunaDetailRaw, {
    id: 105,
    comment: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜',
    keys: ['露娜', '星轨领航员', 'Luna'],
  });
  assert.equal(luna.isCharacterEntry, true);
  assert.equal(luna.formatVersion, 'v1');
  assert.equal(luna.archiveKind, 'detail');
  assert.equal(luna.meta.id, 'DEMO-CHAR-LUNA-001');
  assert.equal(luna.meta.workId, 'demo-hub');
  assert.equal(luna.meta.displayName, '露娜');
  assert.deepEqual(luna.meta.aliases, ['露娜', '星轨领航员', 'Luna']);
  assert.equal(luna.title, '露娜');
  assert.equal(luna.basicInfo.本名, '露娜·维斯帕');
  assert.equal(luna.basicInfo.代号, '星轨领航员');
  assert.equal(luna.basicInfo.阵营, '星穹航务署');
  assert.equal(luna.basicInfo.战力等级, 'T4 常规战斗级·中阶');

  const kaiDetail = parseCharacterFormatV1(kaiDetailRaw, {
    id: 106,
    comment: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔',
    keys: ['凯尔', '奇趣工坊长', '星装形态'],
  });
  assert.equal(kaiDetail.isCharacterEntry, true);
  assert.equal(kaiDetail.archiveKind, 'detail');
  assert.equal(kaiDetail.meta.id, 'DEMO-CHAR-KAI-001');
  assert.equal(kaiDetail.meta.multiForm, true);
  assert.deepEqual(kaiDetail.meta.forms, ['常服形态', '星装形态']);

  const kaiBrief = parseCharacterFormatV1(kaiBriefRaw, {
    id: 107,
    comment: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔',
    keys: ['凯尔', '奇趣工坊长', '星装形态'],
  });
  assert.equal(kaiBrief.isCharacterEntry, true);
  assert.equal(kaiBrief.archiveKind, 'brief');
  assert.equal(kaiBrief.meta.id, 'DEMO-CHAR-KAI-001');
  assert.ok(kaiBrief.appearanceSummary.外貌.length > 0, '略版外貌不应为空');
});

test('多行 "- " 列表分区永不返回空字符串（外貌/服装/武器/工具/物品/能力/经历/秘密/语言示例）', () => {
  const requiredSections = ['外貌', '服装', '武器', '工具', '物品', '能力', '经历', '秘密', '语言示例'];

  for (const [label, raw] of [['露娜', lunaDetailRaw], ['凯尔', kaiDetailRaw]]) {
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
    assert.ok(parsed.appearanceSummary.饰品.trim().length > 0, `${label} appearanceSummary.饰品 不应为空`);
    assert.ok(Object.keys(parsed.abilitiesMap).length >= 3, `${label} abilitiesMap 应映射出全部能力条目`);
  }
});

test('双层嵌套人际关系（target + 缩进四空格子项）解析正确', () => {
  const luna = parseCharacterFormatV1(lunaDetailRaw);
  assert.ok(luna.sections.relationships.length >= 2, '露娜应解析出至少 2 条人际关系');
  const kaiRel = luna.sections.relationships.find(r => r.target.includes('凯尔'));
  assert.ok(kaiRel, '露娜人际关系应包含目标「凯尔」');
  assert.ok(kaiRel.details.length >= 2, '凯尔关系应包含 2 条以上嵌套子项');
  assert.ok(kaiRel.details.some(d => d.includes('奇趣工坊')), '嵌套子项内容应保留');
  assert.ok(luna.relationshipClues['凯尔']?.includes('奇趣工坊'), 'relationshipClues 应汇总目标与嵌套说明');

  const kai = parseCharacterFormatV1(kaiDetailRaw);
  const lunaRel = kai.sections.relationships.find(r => r.target.includes('露娜'));
  assert.ok(lunaRel, '凯尔人际关系应包含目标「露娜」');
  assert.ok(lunaRel.details.length >= 2, '凯尔→露娜关系应保留多层嵌套子项');
});

test('世界观专属扩展字段（星轨适配率/星核共鸣等级/矿石病感染情况/源石技艺）无硬编码捕获', () => {
  const luna = parseCharacterFormatV1(lunaDetailRaw);
  assert.equal(luna.basicInfo.extensions['星轨适配率'], '92%（高阶共振）');

  const kai = parseCharacterFormatV1(kaiDetailRaw);
  assert.equal(kai.basicInfo.extensions['星核共鸣等级'], 'A级');

  // Synthetic cross-world card verifying zero core hardcoding for arbitrary world extensions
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

test('阶段差异分区剥离：基础 appearanceSummary 绝不泄露后期/星装形态剧透', () => {
  const kai = parseCharacterFormatV1(kaiDetailRaw);
  assert.ok(kai.stageDiff.includes('星穹构装'), 'parsed.stageDiff 应保留原始阶段差异信息');
  assert.ok(kai.stageDiff.includes('双段光刃重锤'), 'parsed.stageDiff 应包含阶段差异细节');

  const combinedAppearance = Object.values(kai.appearanceSummary).join(' ');
  assert.equal(combinedAppearance.includes('星穹构装'), false, 'appearanceSummary 严禁泄露阶段差异中的星穹构装');
  assert.equal(combinedAppearance.includes('双段光刃重锤'), false, 'appearanceSummary 严禁泄露阶段差异中的光刃重锤');
  assert.equal(combinedAppearance.includes('流光银金外骨骼'), false, 'appearanceSummary 严禁泄露外骨骼形态剧透');

  const strippedDirect = stripStageDiffSection(kaiDetailRaw);
  assert.equal(strippedDirect.includes('流光银金外骨骼'), false, 'stripStageDiffSection 应移除阶段差异内容');
  assert.ok(strippedDirect.includes('初始装备与背包:'), 'stripStageDiffSection 不应误删后续顶层分区');
  assert.ok(strippedDirect.includes('深灰防静电星纹工装夹克'), 'stripStageDiffSection 应完整保留基础服装');
});

test('双轨初始装备（轨道 2 — 露娜无 YAML 块时自然语言自动转换装备与背包）', () => {
  const luna = parseCharacterFormatV1(lunaDetailRaw);
  assert.equal(luna.initialLoadout.source, 'natural');
  assert.equal(luna.initialLoadout.金钱, undefined);

  const equipNames = Object.keys(luna.initialLoadout.装备);
  assert.ok(equipNames.includes('折光星盘杖'), '武器应自动转换为已装备武器：折光星盘杖');
  assert.ok(equipNames.includes('便携星尘信号刃'), '武器应自动转换为已装备武器：便携星尘信号刃');
  assert.equal(luna.initialLoadout.装备['折光星盘杖'].已装备, true);
  assert.equal(luna.initialLoadout.装备['折光星盘杖'].类型, '武器');
  assert.equal(luna.initialLoadout.装备['折光星盘杖'].品质, '精良');

  const bagNames = Object.keys(luna.initialLoadout.背包);
  assert.ok(bagNames.includes('便携星轨测绘仪'), '工具应自动转换为背包条目');
  assert.ok(bagNames.includes('航务署记录板与频段通讯器'), '工具应自动转换为背包条目');
  assert.ok(bagNames.includes('新旅人迎宾手册'), '物品应自动转换为背包条目');
  assert.ok(bagNames.includes('柠檬薄荷星糖铁盒'), '物品应自动转换为背包条目');
  assert.equal(luna.initialLoadout.背包['便携星轨测绘仪'].已装备, false);
  assert.equal(luna.initialLoadout.背包['便携星轨测绘仪'].类型, '工具');
  assert.equal(luna.initialLoadout.背包['便携星轨测绘仪'].品质, '普通');
  assert.equal(luna.initialLoadout.背包['新旅人迎宾手册'].类型, '物品');
  assert.equal(luna.initialLoadout.背包['新旅人迎宾手册'].品质, '普通');
});

test('双轨初始装备（轨道 1 — 凯尔含结构化 YAML 块时精确解析金钱/多币种/装备/背包/素材）', () => {
  const kai = parseCharacterFormatV1(kaiDetailRaw);
  assert.equal(kai.initialLoadout.source, 'yaml');
  assert.equal(kai.initialLoadout.金钱, 2400);
  assert.deepEqual(kai.initialLoadout.多币种, { star_coin: 3 });

  assert.ok(kai.initialLoadout.装备['工坊高频共振扳手'], '应解析装备：工坊高频共振扳手');
  assert.equal(kai.initialLoadout.装备['工坊高频共振扳手'].已装备, true);
  assert.equal(kai.initialLoadout.装备['工坊高频共振扳手'].估值, 600);
  assert.deepEqual(kai.initialLoadout.装备['工坊高频共振扳手'].标签, ['武器', '工程', '近战']);
  assert.ok(kai.initialLoadout.装备['工坊高频共振扳手'].效果['维修效率']);

  assert.ok(kai.initialLoadout.装备['防静电星纹工装夹克'], '应解析护甲装备');
  assert.equal(kai.initialLoadout.装备['防静电星纹工装夹克'].类型, '护甲');

  assert.ok(kai.initialLoadout.背包['便携棱镜焊枪'], '应解析背包工具');
  assert.equal(kai.initialLoadout.背包['便携棱镜焊枪'].已装备, false);
  assert.equal(kai.initialLoadout.背包['冰镇姜汁汽水']?.数量, 2);

  assert.ok(kai.initialLoadout.素材['高纯棱镜碎片'], '应解析素材条目');
  assert.equal(kai.initialLoadout.素材['高纯棱镜碎片'].数量, 3);
  assert.equal(kai.initialLoadout.素材['高纯棱镜碎片'].品质, '稀有');
});

test('放宽配对索引（detail || brief）：单详版有效、详略双版可切换、单略版有效、非角色条目被忽略', () => {
  const briefOnlySynthetic = {
    id: 199,
    comment: '[demo-hub][角色-略]DEMO-CHAR-GUEST-001 访客',
    content: `<角色档案_略>
元信息:
  人物ID: DEMO-CHAR-GUEST-001
  作品ID: demo-hub
  显示名: 访客
  档案版本: 缩略
# 访客
基本信息：
- 性别：女
外貌：
- 银白短发
</角色档案_略>`,
  };
  const nonCharLocation = {
    id: 101,
    comment: '[demo-hub][地点]DEMO-LOC-001 星穹中转站',
    content: '<地点>\n地点ID: DEMO-LOC-001\n# 星穹中转站\n</地点>',
  };

  const index = buildCharacterPairingIndex([
    nonCharLocation,
    { id: 105, comment: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜', content: lunaDetailRaw },
    { id: 106, comment: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔', content: kaiDetailRaw },
    { id: 107, comment: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔', content: kaiBriefRaw },
    briefOnlySynthetic,
  ]);

  assert.equal(index.has('DEMO-LOC-001'), false, '非角色地点条目不应进入角色配对索引');

  const lunaGroup = index.get('DEMO-CHAR-LUNA-001');
  assert.ok(lunaGroup, '单详版露娜应合法入表');
  assert.equal(lunaGroup.hasDetail, true);
  assert.equal(lunaGroup.hasBrief, false);
  assert.equal(lunaGroup.canSwitch, false);
  assert.equal(lunaGroup.primaryEntry.id, 105);

  const kaiGroup = index.get('DEMO-CHAR-KAI-001');
  assert.ok(kaiGroup, '详略双版凯尔应合并为同一角色组');
  assert.equal(kaiGroup.hasDetail, true);
  assert.equal(kaiGroup.hasBrief, true);
  assert.equal(kaiGroup.canSwitch, true);
  assert.equal(kaiGroup.detailEntry.id, 106);
  assert.equal(kaiGroup.briefEntry.id, 107);
  assert.equal(kaiGroup.multiForm, true);
  assert.deepEqual(kaiGroup.forms, ['常服形态', '星装形态']);

  const guestGroup = index.get('DEMO-CHAR-GUEST-001');
  assert.ok(guestGroup, '单略版角色也应合法入表');
  assert.equal(guestGroup.hasDetail, false);
  assert.equal(guestGroup.hasBrief, true);
  assert.equal(guestGroup.canSwitch, false);
  assert.equal(guestGroup.primaryEntry.id, 199);
});
