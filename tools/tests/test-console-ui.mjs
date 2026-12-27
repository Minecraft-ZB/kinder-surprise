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

import { KS_MEDIA_URLS } from '../../src/registry/media-urls.mjs';

const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const WB_MANIFEST = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'worldbook', 'manifest.json'), 'utf8'));
const STATUS_SHELL_HTML = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
const CONSOLE_SOURCE = fs.readFileSync(path.join(SRC_DIR, 'scripts', '02_ks_console.js'), 'utf8');

function loadManifestWorldbookEntries(ids) {
  const wanted = new Set(ids);
  return WB_MANIFEST.entries
    .filter(e => wanted.has(e.id))
    .map(e => ({
      uid: e.id,
      id: e.id,
      name: e.comment,
      comment: e.comment,
      enabled: e.enabled !== false,
      constant: e.constant === true,
      keys: Array.isArray(e.keys) ? [...e.keys] : [],
      secondary_keys: Array.isArray(e.secondary_keys) ? [...e.secondary_keys] : [],
      selective: e.selective === true,
      content: fs.readFileSync(path.join(SRC_DIR, e.contentFile), 'utf8'),
    }));
}

function buildStage2WorldbookEntries() {
  // Real Stage 2.5 dual-world subset:
  // Silver Palace: C01(200), C02(201), LOC-001(203), Munin 详/略(220,221), Cinderella 详/略(224,225), Kaboom 详(250), Bunsen 详(256, defaultDisabled)
  // Eminence in Shadow: C02(301), LOC-001(308), Cid 详/略(330,331), Alpha 详/略(332,333), Rose 详/略(346,347), Nu 详/略(348,349), Victoria 详/略(350,351)
  const entries = loadManifestWorldbookEntries([
    200, 201, 203, 220, 221, 224, 225, 250, 256,
    301, 308, 330, 331, 332, 333, 346, 347, 348, 349, 350, 351,
  ]);
  for (const e of entries) {
    if ([200, 203, 220, 225, 250, 301].includes(e.id)) e.enabled = true;
    if (e.id === 256 || e.id === 346 || e.id === 347 || e.id === 348 || e.id === 349) e.enabled = false;
  }
  return entries;
}

function makeRoleStub(overrides = {}) {
  return {
    显示名: '',
    代号: '',
    性别: '女',
    身份标签: '',
    当前形态: '',
    可用形态: [],
    多形态支持: false,
    突破阶: 0,
    专属装配: '',
    扩展特征: {},
    保护锁: false,
    阵营: '',
    战力基准: 'T4 常规战斗级·中阶',
    战力折损: 0,
    _战斗力: 'T4 常规战斗级·中阶',
    羁绊契合度: '不适用',
    心里话: '',
    当前目标: '',
    当前在场: true,
    即时状态: {},
    好感度: 20,
    _关系阶段: '留意',
    信任度: 30,
    _信任阶段: '有限协作',
    情欲度: 0,
    _情欲阶段: '平静克制',
    当前态度: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
    生死状态: '存活',
    所在地点: '白银城-浮行之宫-授勋大厅',
    身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
    外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
    金钱: 0,
    多币种: {},
    资产: {},
    背包: { 装备: {}, 背包: {}, 素材: {} },
    初始装备已载入: false,
    私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
    性爱日志: {},
    已知信息: {},
    当前关系标签: {},
    详细版优先: false,
    ...overrides,
  };
}

function buildInitialStatData() {
  return {
    元数据: {
      schema版本: 1,
      框架: 'kinder-surprise',
      卡版本: '0.4.5',
      身份锁定: true,
      最后更新: '菲莉亚娜0年-01-01 09:00',
      跨界嘉宾配置: {},
    },
    身份: {
      姓名: '艾琳',
      性别与代词: '女',
      年龄或外观年龄: 20,
      性格: '冷静务实',
      种族或出身: '白银城侦探',
      语言口音与称呼偏好: '',
      身份来历: '原作世界本地人',
      阵营: '数探事务所',
      生死状态: '存活',
      所在地点: '白银城-浮行之宫-授勋大厅',
      当前目标: '调查浮行之宫遇袭案',
      开局设定摘要: '受邀重返白银城的侦探',
      外观与衣着: { 外貌: '黑发蓝眸', 上装: '深蓝侦探风衣', 下装: '长裤', 饰品: '银质徽章', 其他: '' },
      已知信息: {},
      当前关系标签: {},
    },
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城 / 公测 1.0',
      章节号: 1,
      章节名: '序章 浮行之宫授勋遇袭案',
      地点: { id: 'SP-LOC-001', 显示名: '白银城-浮行之宫-授勋大厅' },
      时间点: '菲莉亚娜0年-01-01 09:00',
      模式: '主线',
    },
    剧情状态: {
      长期目标: '查明浮行之宫遇袭案与失窃白银之谜',
      当前事件: '抵达浮行之宫',
      当前节点: '授勋前夕',
      下一节点: '莫格街数探事务所',
      上一事件: '',
      上一节点: '',
      终止条件: '完成浮行之宫初查并抵达莫格街',
      章节可推进: true,
      章节推进依据: '已完成授勋大厅勘查',
      待处理事件: {},
      已完成角色事件: {},
      剧情触发器: {},
    },
    角色状态: {
      'SP-CHAR-KABOOM-001': makeRoleStub({
        显示名: '咯噔队长',
        代号: '扳手与童谣',
        性别: '女',
        身份标签: '小队队长',
        保护锁: false,
        阵营: '联合矿物公司（咯噔小队）',
        战力基准: 'T4 常规战斗级·中阶',
        _战斗力: 'T4 常规战斗级·中阶',
        心里话: '爵区那几座老极锥又该咯噔作响啦！',
        当前目标: '巡检极锥线路',
        已知信息: { wbProId: '250' },
      }),
      'SP-CHAR-CINDERELLA-001': makeRoleStub({
        显示名: '灰姑娘',
        代号: '数探事务所文书助手',
        性别: '女',
        身份标签: '莫格街数探事务所助手',
        当前形态: '厄什栗',
        可用形态: ['厄什栗', '灰姑娘'],
        多形态支持: true,
        阵营: '数探事务所',
        战力基准: 'T3 战场王牌级·中阶',
        _战斗力: 'T3 战场王牌级·中阶',
        心里话: '今天的账目和失窃白银档案还得核对一遍。',
        当前目标: '整理事务所文书',
        好感度: 15,
        信任度: 25,
        已知信息: { wbProId: '224', wbLiteId: '225' },
      }),
    },
    持有: {
      金钱: 1500,
      多币种: { cross_beacon: 10 },
      资产: {},
      装备: {},
      背包: {},
      素材: {},
      _收支账本: [],
    },
    能力: { 能力条目: {}, 当前限制: {} },
    世界线: {
      原著主角处理模式: '存在且顶替',
      是否是原著主角: false,
      扮演原著主角ID: '',
      关键事件承担者: '玩家',
      已发生世界线变化: {},
    },
    控制: {
      详细角色上限: 3,
      自由模式: false,
      散落地点: {},
      自由探索模式: false,
      后日谈模式: false,
      世界书条目覆盖: {},
      手动固定详细角色: {},
      跨作品启用: true,
      特殊角色情欲保护: true,
    },
  };
}

test('02_ks_console.js (D-01 回归): getActiveWorldbookEntries 显式传入 KinderSurprise 并返回启用条目', async () => {
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);

    env.spies.getWorldbookCalls.length = 0;
    const entries = await env.HOST.__KS_CONSOLE__.getActiveWorldbookEntries(true);
    assert.ok(env.spies.getWorldbookCalls.length >= 1, '必须调用 getWorldbook');
    assert.equal(env.spies.getWorldbookCalls[0], 'KinderSurprise', 'D-01: 必须将世界书名 KinderSurprise 作为首参传入');
    assert.ok(Array.isArray(entries) && entries.length >= 3, 'D-01: 必须返回非空已启用世界书条目列表');
    assert.equal(entries.every(e => e.enabled !== false), true, '返回条目应均为已启用状态');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (D-03 回归): syncTransPromptInjection 严格只调用 injectPrompts 或 setExtensionPrompt 之一', async () => {
  const envA = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(6);

    envA.spies.injectPromptsCalls.length = 0;
    envA.spies.setExtensionPromptCalls.length = 0;

    const res = envA.HOST.__KS_CONSOLE__.activateTransPrompt({
      fromLabel: '序章',
      toLabel: '自由探索',
      turns: 3,
    });
    assert.equal(res.active, true);
    const totalA = envA.spies.injectPromptsCalls.length + envA.spies.setExtensionPromptCalls.length;
    assert.equal(totalA, 1, 'D-03: 两套 API 同时存在时必须严格仅调用其中 1 套（禁止双重注入）');
    assert.equal(envA.spies.injectPromptsCalls.length, 1);
    assert.equal(envA.spies.setExtensionPromptCalls.length, 0);
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.cleanupAllTimers();
  }

  const envB = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  envB.HOST.injectPrompts = undefined;
  envB.HOST.TavernHelper.injectPrompts = undefined;
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envB);
    await flushMicrotasks(6);

    envB.spies.injectPromptsCalls.length = 0;
    envB.spies.setExtensionPromptCalls.length = 0;

    const resB = envB.HOST.__KS_CONSOLE__.syncTransPromptInjection({
      fromLabel: 'A',
      toLabel: 'B',
      remainingTurns: 2,
      content: '过渡测试提示',
    });
    assert.equal(resB.active, true);
    const totalB = envB.spies.injectPromptsCalls.length + envB.spies.setExtensionPromptCalls.length;
    assert.equal(totalB, 1, 'D-03: 回退 setExtensionPrompt 时调用次数也必须严格等于 1');
    assert.equal(envB.spies.setExtensionPromptCalls.length, 1);
  } finally {
    envB.HOST.__KS_CONSOLE__?.destroy?.();
    envB.cleanupAllTimers();
  }
});

test('02_ks_console.js: 状态栏水合、Character Format v1 字段、双轨自动装填、双形态切换(D-07)与原地微编辑', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);

    const api = env.HOST.__KS_CONSOLE__;
    assert.ok(api, 'HOST.__KS_CONSOLE__ 必须暴露');
    assert.equal(api.version, '0.4.5');

    // Run backfill and verify BOTH Track 2 (Kaboom) & Track 1 (Cinderella) produce Zod-compliant loadouts
    await api.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);

    const liveStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(liveStat);

    // Track 2: Captain Kaboom
    const kaboomRec = validated.角色状态['SP-CHAR-KABOOM-001'];
    assert.equal(kaboomRec.初始装备已载入, true, '咯噔队长应标记 初始装备已载入 = true');
    assert.ok(kaboomRec.扩展特征['反应釜属性']?.includes('辐射'), '咯噔队长世界专属扩展特征应回填到 MVU');
    assert.ok(kaboomRec.外观与衣着.外貌.length > 10, '咯噔队长多行外貌应回填到 Zod 外观与衣着.外貌');
    assert.ok(Object.keys(kaboomRec.背包.装备).length >= 2, '咯噔队长 Track 2 武器应自动写入 角色状态.背包.装备');
    assert.ok(Object.keys(kaboomRec.背包.背包).length >= 2, '咯噔队长 Track 2 工具应自动写入 角色状态.背包.背包');

    // Track 1: Cinderella (YAML 金钱=420 + 装备 + 无阶段差异剧透)
    const cindRec = validated.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.equal(cindRec.初始装备已载入, true, '灰姑娘应标记 初始装备已载入 = true');
    assert.equal(cindRec.金钱, 420, '灰姑娘 Track 1 YAML 金钱应精确回填 420');
    assert.ok(Object.keys(cindRec.背包.装备).length >= 1, '灰姑娘 Track 1 装备应写入 角色状态.背包.装备');
    assert.equal(cindRec.外观与衣着.外貌.includes('第五幕'), false, '灰姑娘外观与衣着不得泄露阶段差异剧透');

    // Status bar hydration & 4 tabs switching
    const statusRoot = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    assert.ok(statusRoot, '状态栏根节点应存在');
    api.hydrateStatusBar(statusRoot);

    for (const tab of ['overview', 'roles', 'inventory', 'plot']) {
      const tabBtn = statusRoot.querySelector(`[data-ks-tab="${tab}"]`);
      assert.ok(tabBtn, `应存在状态栏页签按钮：${tab}`);
      tabBtn.click();
      assert.equal(statusRoot.getAttribute('data-tab'), tab, `点击页签应切换到 ${tab}`);
    }

    // Switch to roles tab & select Cinderella to verify Character Format v1 fields + dual-form switch (D-07)
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    const cindRailBtn = statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindRailBtn, '角色导览栏应渲染灰姑娘切换按钮');
    cindRailBtn.click();

    assert.ok(statusRoot.querySelector('[data-field="roleCodename"]').textContent.includes('事务所文书助手'), 'UI-02/AI-03: 主线第1~2章应渲染防剧透公开代号');
    assert.equal(statusRoot.querySelector('[data-field="roleCodename"]').textContent.includes('蝼蚁的复仇'), false, 'UI-02: 主线前期严禁在代号区泄露「蝼蚁的复仇」');
    assert.ok(statusRoot.querySelector('[data-field="roleAppearance"]').textContent.length > 10, '应渲染角色多行外貌');
    assert.equal(statusRoot.querySelector('[data-field="roleAppearance"]').textContent.includes('第五幕'), false, '状态栏外貌不得泄露阶段差异');
    assert.ok(statusRoot.querySelector('[data-field="roleAbilities"]').textContent.length > 4, '应渲染能力列表');
    assert.ok(statusRoot.querySelector('[data-field="roleGearList"]').textContent.length > 4, '应渲染角色装备列表');

    // UI-02: In Mainline Ch1, locked form 「灰姑娘」 (unlocks at Ch3) MUST be hidden!
    assert.equal(
      statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]'),
      null,
      'UI-02: 主线第 1 章必须隐藏尚未解锁的「灰姑娘」形态切换按钮',
    );

    // Advance to Ch3 (where 「灰姑娘」 unlocks per formUnlockChapters) -> verify extension chip + dual-form switch via status bar button!
    const ch3Stat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch3Stat.世界.章节号 = 3;
    await env.HOST.Mvu.replaceMvuData({ stat_data: ch3Stat }, { type: 'message', message_id: 0 });
    api.hydrateStatusBar(statusRoot);
    assert.ok(statusRoot.querySelector('[data-field="roleExtensions"]').textContent.includes('反应釜属性'), '第 3 章解锁后应渲染白银世界扩展特征芯片「反应釜属性」');

    const cindFormBtn = statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]');
    assert.ok(cindFormBtn, '第 3 章解锁后灰姑娘双形态栏应渲染「灰姑娘」切换按钮');
    cindFormBtn.click();
    await flushMicrotasks(6);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'].当前形态, '灰姑娘', 'D-07: 切换形态应写入规范显示名「灰姑娘」');

    // Switch back via API
    await api.switchCharacterForm('SP-CHAR-CINDERELLA-001', '厄什栗');
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'].当前形态, '厄什栗');

    // Inline micro-edit (location, money, affection, 5-segment attitude validation)
    const locRes = await api.microEditWorldField('location', '白银城-莫格街-数探事务所');
    assert.equal(locRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.世界.地点.显示名, '白银城-莫格街-数探事务所');

    const moneyRes = await api.microEditPlayerMoney(2200);
    assert.equal(moneyRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱, 2200);

    const affRes = await api.microEditCharacterMetric('SP-CHAR-KABOOM-001', 'affection', 55);
    assert.equal(affRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-KABOOM-001'].好感度, 55);

    const badAttRes = await api.microEditCharacterMetric('SP-CHAR-KABOOM-001', 'attitude', '随便写的非法态度');
    assert.equal(badAttRes.ok, false, '非 5 段式态度微编辑应被校验拒绝');

    assert.equal(env.document._innerHtmlWriteCount, 0, '02_ks_console.js 全程严禁写入 innerHTML');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2 新增): 多马甲立绘同步、多世界 syncWorldbook 隔离、前瞻 defaultDisabled 保护与跨界回填资金归零护栏', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const stat = buildInitialStatData();

  // Add cross-world Cid (Track 1 YAML with 1500 local money in EIS, 6 disguises) & Rose (2 forms) & Alpha into silver-palace!
  stat.角色状态['EIS-CHAR-CID-001'] = makeRoleStub({
    显示名: '希德·卡盖诺',
    代号: '暗影',
    性别: '男',
    当前形态: '希德·卡盖诺',
    可用形态: ['希德·卡盖诺', '暗影', '吉米纳·塞涅', '约翰·史密斯', '铃木霍普', '开膛手杰克'],
    多形态支持: true,
    战力基准: 'T1 文明覆灭级·巅峰',
    _战斗力: 'T1 文明覆灭级·巅峰',
    金钱: 0,
    初始装备已载入: false,
    已知信息: { wbProId: '330', wbLiteId: '331', 跨界来源世界: 'eminence-in-shadow' },
  });
  stat.角色状态['EIS-CHAR-ROSE-001'] = makeRoleStub({
    显示名: '萝丝·奥里亚纳',
    代号: '编号666',
    当前形态: '萝丝·奥里亚纳',
    可用形态: ['萝丝·奥里亚纳', '编号666'],
    多形态支持: true,
    初始装备已载入: true,
    已知信息: { wbProId: '346', wbLiteId: '347', 跨界来源世界: 'eminence-in-shadow' },
  });
  stat.角色状态['EIS-CHAR-ALPHA-001'] = makeRoleStub({
    显示名: '阿尔法',
    代号: '七影第一席',
    当前在场: true,
    初始装备已载入: true,
    已知信息: { wbProId: '332', wbLiteId: '333', 跨界来源世界: 'eminence-in-shadow' },
  });

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: stat },
  });

  const formChangedEvents = [];
  env.HOST.addEventListener('ks:form-changed', ev => { formChangedEvents.push(ev.detail); });

  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;

    // 1. Cross-world backfill money guard:
    //    EIS-CHAR-CID-001 backfilled while active world is silver-palace MUST load own gear (漆黑史莱姆魔剑)
    //    while keeping local 金钱 === 0 (MUST NOT import 1500 EIS Sony currency into Silver Palace Ounces)!
    await api.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);
    const afterBackfill = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    const cidRec = afterBackfill.角色状态['EIS-CHAR-CID-001'];
    assert.equal(cidRec.初始装备已载入, true, '跨界角色希德应完成自身初始装备回填');
    assert.ok(cidRec.背包.装备['漆黑史莱姆魔剑'], '跨界角色希德应携带自身标志装备「漆黑史莱姆魔剑」');
    assert.equal(cidRec.金钱, 0, 'Stage 2 跨界货币护栏：异界角色跨入白银之城时本地资金必须保持 0（严禁直接带入原世界 1500 索尼）');

    // 2. Multi-form disguise portrait sync: Cid (希德·卡盖诺 -> 暗影 -> 约翰·史密斯) & Rose (萝丝·奥里亚纳 -> 编号666)
    const rCidShadow = await api.switchCharacterForm('EIS-CHAR-CID-001', '暗影');
    assert.equal(rCidShadow.ok, true);
    assert.equal(rCidShadow.form, '暗影');
    assert.ok(rCidShadow.portraitUrl.startsWith('https://pic.91qubaobao.com/i/'));

    const rCidJohn = await api.switchCharacterForm('EIS-CHAR-CID-001', '约翰·史密斯');
    assert.equal(rCidJohn.ok, true);
    assert.equal(rCidJohn.form, '约翰·史密斯');
    assert.notEqual(rCidJohn.portraitUrl, rCidShadow.portraitUrl, '切换希德马甲「暗影」->「约翰·史密斯」必须返回对应独立立绘 URL');

    const rRoseBase = await api.switchCharacterForm('EIS-CHAR-ROSE-001', '萝丝·奥里亚纳');
    const rRose666 = await api.switchCharacterForm('EIS-CHAR-ROSE-001', '编号666');
    assert.equal(rRose666.ok, true);
    assert.notEqual(rRose666.portraitUrl, rRoseBase.portraitUrl, '切换萝丝形态「萝丝·奥里亚纳」->「编号666」必须同步更新立绘 URL');
    assert.ok(formChangedEvents.some(e => e.charId === 'EIS-CHAR-CID-001' && e.form === '约翰·史密斯' && e.portraitUrl === rCidJohn.portraitUrl));

    // 3. Multi-world syncWorldbook isolation:
    //    Active world = silver-palace -> SP C01(200) ON, inactive EIS C02(301) & EIS LOC(308) OFF,
    //    upcoming preview SP-CHAR-BUNSEN-001(256, defaultDisabled) stays OFF,
    //    while summoned cross-world Alpha (332 or 333) is ENABLED!
    const syncRes = await api.syncWorldbook({ force: true });
    assert.equal(syncRes.ok, true);
    const syncedEntries = await env.HOST.getWorldbook('KinderSurprise');
    const byId = Object.fromEntries(syncedEntries.map(e => [e.id, e]));

    assert.equal(byId[200].enabled, true, '当前世界白银之城第1章条目必须保持启用');
    assert.equal(byId[301].enabled, false, '非当前世界影之实力者章节条目(301)必须自动隔离关闭');
    assert.equal(byId[308].enabled, false, '非当前世界影之实力者地点条目(308)必须自动隔离关闭');
    assert.equal(byId[256].enabled, false, '1.1 前瞻角色绊生(SP-CHAR-BUNSEN-001, defaultDisabled)在未召唤时必须保持关闭');
    assert.equal(
      byId[332].enabled === true || byId[333].enabled === true,
      true,
      '已召唤入队的跨界角色阿尔法(EIS-CHAR-ALPHA-001)必须自动启用详版或略版世界书条目',
    );
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js: 剧情控制台推章/撤销、世界书控制(detail||brief 与上限)、快捷选项、CSS url() 硬化与 destroy 清理', async () => {
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
    chat: [
      {
        name: 'KinderSurprise',
        is_user: false,
        mes: '欢迎回到白银城。\n<ks_options>\n1. 前往莫格街数探事务所\n2. 请咯噔队长检查极锥线路\n3. 查看白银讯机委托板\n</ks_options>',
        variables: [{ stat_data: buildInitialStatData() }],
        swipe_id: 0,
      },
    ],
  });
  const extBefore = JSON.stringify(env.stContext.extensionSettings);

  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;

    // 1. Plot Console: open modal, advance chapter, and undo
    api.openPlotConsole();
    assert.ok(env.document.querySelector('[id^="ks-console-overlay"], .ks-modal-backdrop, .ks-console-overlay'), '剧情控制台弹窗应打开');
    const advRes = await api.advancePlotChapter();
    assert.equal(advRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.世界.章节号, 2, '推章应将章节号推进至 2');
    const undoRes = await api.undoLastPlotJump();
    assert.equal(undoRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.世界.章节号, 1, '撤销推章应恢复至第 1 章');
    api.closeOverlay();

    // 2. Worldbook Console: detail || brief pairing, syncWorldbook, limit slider
    api.openWorldbookConsole();
    await flushMicrotasks(8);
    const wbOverlayText = env.document.body.textContent;
    assert.ok(wbOverlayText.includes('咯噔队长') && (wbOverlayText.includes('厄什栗') || wbOverlayText.includes('灰姑娘')), '世界书控制台应展示单详版咯噔队长与详略双版角色');
    const limitSlider = env.document.querySelector('input[type="range"]');
    assert.ok(limitSlider, '世界书控制台应渲染详细角色上限滑块');
    limitSlider.value = '5';
    limitSlider.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    await flushMicrotasks(8);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.控制.详细角色上限, 5, '调整详细角色上限滑块应写入 MVU 控制.详细角色上限');
    const syncRes = await api.syncWorldbook({ force: true });
    assert.equal(syncRes.ok, true, '世界书同步应成功');
    api.closeOverlay();

    // 3. Quick Options Drawer: extracts <ks_options> from latest message
    const parsedOpts = api.getLatestQuickOptions();
    assert.equal(parsedOpts.length, 3, '应从最新 AI 楼层提取出 3 条快捷选项');
    const firstOptText = typeof parsedOpts[0] === 'string' ? parsedOpts[0] : parsedOpts[0]?.text;
    assert.ok(firstOptText?.includes('数探事务所'), '首条快捷选项文本应包含「数探事务所」');
    api.openQuickOptions();
    assert.ok(env.document.body.textContent.includes('前往莫格街数探事务所'), '快捷选项抽屉应展示提取出的选项');
    api.closeOverlay();

    // 4. Security: ZERO ensureCardRegexAllowed / character_allowed_regex tampering
    assert.equal(/ensureCardRegexAllowed|character_allowed_regex/.test(CONSOLE_SOURCE), false, '02_ks_console.js 严禁包含 ensureCardRegexAllowed 或 character_allowed_regex');
    assert.equal(JSON.stringify(env.stContext.extensionSettings), extBefore, '运行时严禁私自篡改 extensionSettings');

    // 5. CSS url() Hardening: rejects quotes, parens, backslashes, javascript:
    assert.equal(api.normalizeCustomImageUrl('https://example.com/a"b.png').ok, false, 'CSS url() 必须拒绝双引号');
    assert.equal(api.normalizeCustomImageUrl('https://example.com/a)b.png').ok, false, 'CSS url() 必须拒绝右括号');
    assert.equal(api.normalizeCustomImageUrl("https://example.com/a'b.png").ok, false, 'CSS url() 必须拒绝单引号');
    assert.equal(api.normalizeCustomImageUrl('javascript:alert(1)').ok, false, 'CSS url() 必须拒绝 javascript: 协议');
    assert.equal(api.safeCssBackgroundUrl('https://example.com/a");background:red').length, 0, '恶意 url() 逃逸必须返回空串');
    assert.equal(api.normalizeCustomImageUrl('https://example.com/clean-avatar.png').ok, true, '合法 https 图片链接应放行');

    // 6. Lifecycle: ks:phone-unread listener registered & cleanly removed by destroy()
    assert.ok(env.HOST.getListenerCount('ks:phone-unread') >= 1, '运行期间应监听 ks:phone-unread');
    api.destroy();
    assert.equal(env.HOST.getListenerCount('ks:phone-unread'), 0, 'destroy() 必须彻底移除 ks:phone-unread 监听器');
    assert.equal(env.HOST.getListenerCount('pagehide'), 0, 'destroy() 必须移除 pagehide 监听器');
    assert.equal(env.getActiveEventListenerCount(), 0, 'destroy() 必须注销全部 eventOn 监听器');
    assert.equal(env.HOST.__KS_CONSOLE__, undefined, 'destroy() 必须清空 HOST.__KS_CONSOLE__');
    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Shift-Left 回归 #43): ST custom- 类前缀状态栏水合/页签高亮/UI切换 与 ks:state-updated 自动装备回填', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const stPrefixedStatusHtml = applyStCustomClassPrefix(STATUS_SHELL_HTML);
  assert.ok(stPrefixedStatusHtml.includes('class="custom-ks-status-root"'), '前置条件：状态栏根类名应带 custom- 前缀');
  assert.equal(stPrefixedStatusHtml.includes('class="ks-status-root"'), false, '前置条件：不应残留未加前缀的 ks-status-root');

  const initialStat = buildInitialStatData();
  const preLockStat = structuredClone(initialStat);
  preLockStat.角色状态 = {};

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: preLockStat },
  });

  try {
    mountHtml(env.document.body, stPrefixedStatusHtml);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);

    const api = env.HOST.__KS_CONSOLE__;
    assert.ok(api);

    // 1. Verify #43 Bug #1: refreshStatusBars hydrates .custom-ks-status-root (count >= 1)
    assert.equal(env.document.querySelectorAll('.ks-status-root').length, 0, 'DOM 中不存在裸 .ks-status-root');
    const statusRoot = env.document.querySelector('.custom-ks-status-root[data-ks-status="1"]');
    assert.ok(statusRoot, 'DOM 中应存在 ST 前缀后的 .custom-ks-status-root');

    const hydratedCount = api.refreshStatusBars();
    assert.ok(hydratedCount >= 1, 'Shift-Left #43-1: refreshStatusBars() 必须识别并水合 .custom-ks-status-root');
    assert.equal(statusRoot.getAttribute('data-ks-hydrated'), '1');
    assert.equal(statusRoot.querySelector('[data-field="playerName"]').textContent, '艾琳', '应水合真实玩家姓名而非占位文本');
    assert.ok(statusRoot.querySelector('[data-field="location"]').textContent.includes('授勋大厅'), '应水合真实地点而非占位文本');

    // 2. Verify #43 Bug #2: ks:state-updated auto-backfills newly added un-backfilled roles!
    await env.HOST.Mvu.replaceMvuData({ stat_data: initialStat }, { type: 'message', message_id: 0 });
    env.HOST.dispatchEvent(new env.HOST.CustomEvent('ks:state-updated', { detail: { source: 'test-lock' } }));
    await flushMicrotasks(12);

    const afterAutoBackfill = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(afterAutoBackfill.角色状态['SP-CHAR-KABOOM-001'].初始装备已载入, true, 'Shift-Left #43-2: ks:state-updated 应自动回填咯噔队长 Track 2 初始装备');
    assert.ok(Object.keys(afterAutoBackfill.角色状态['SP-CHAR-KABOOM-001'].背包.装备).length >= 2);
    assert.equal(afterAutoBackfill.角色状态['SP-CHAR-CINDERELLA-001'].初始装备已载入, true, 'Shift-Left #43-2: ks:state-updated 应自动回填灰姑娘 Track 1 初始装备');
    assert.equal(afterAutoBackfill.角色状态['SP-CHAR-CINDERELLA-001'].金钱, 420, 'Shift-Left #43-2: 灰姑娘 YAML 金钱 === 420 应自动回填');

    // 3. Verify clicking ST-prefixed .custom-ks-status-tab switches tab, aria-selected, and custom-is-active!
    api.refreshStatusBars();
    const rolesTab = statusRoot.querySelector('.custom-ks-status-tab[data-ks-tab="roles"]');
    const overviewTab = statusRoot.querySelector('.custom-ks-status-tab[data-ks-tab="overview"]');
    assert.ok(rolesTab && overviewTab, '应存在 ST 前缀后的 .custom-ks-status-tab 按钮');
    rolesTab.click();
    assert.equal(statusRoot.getAttribute('data-tab'), 'roles', '点击 .custom-ks-status-tab 应切换到 roles 页签');
    assert.equal(rolesTab.getAttribute('aria-selected'), 'true');
    assert.equal(rolesTab.classList.contains('custom-is-active'), true, 'Shift-Left #43-1: 激活页签必须同步添加 custom-is-active');
    assert.equal(overviewTab.classList.contains('custom-is-active'), false, '非激活页签必须移除 custom-is-active');

    // Select Cinderella on prefixed status bar & verify Character Format v1 + Ch3 dual-form button click
    const ch3Prefixed = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch3Prefixed.世界.章节号 = 3;
    await env.HOST.Mvu.replaceMvuData({ stat_data: ch3Prefixed }, { type: 'message', message_id: 0 });
    api.refreshStatusBars();
    const cindRail = statusRoot.querySelector('[data-ks-role-id="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindRail, 'roles 页签导览栏应渲染灰姑娘');
    cindRail.click();
    assert.ok(statusRoot.querySelector('[data-field="roleCodename"]').textContent.length > 0);

    const cindFormBtn = statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]');
    assert.ok(cindFormBtn, 'ST 前缀状态栏在第 3 章应渲染双形态切换按钮');
    cindFormBtn.click();
    await flushMicrotasks(8);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'].当前形态, '灰姑娘');

    // 4. Verify clicking ST-prefixed toggle-ui button toggles data-ui-visible
    const toggleUiBtn = statusRoot.querySelector('[data-ks-status-action="toggle-ui"]');
    assert.ok(toggleUiBtn);
    assert.equal(statusRoot.getAttribute('data-ui-visible'), 'true');
    toggleUiBtn.click();
    assert.equal(statusRoot.getAttribute('data-ui-visible'), 'false', '点击 toggle-ui 应切换为纯立绘欣赏模式');
    toggleUiBtn.click();
    assert.equal(statusRoot.getAttribute('data-ui-visible'), 'true', '再次点击 toggle-ui 应恢复状态栏');

    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 1.5 P0 事件对账): 高潮排队/手动降欲剪枝/里程碑单回合上限/回执结算/D-11同回合离场/单调情欲防偷降', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const base = buildInitialStatData();
  // Use unprotected adult characters (Munin & Cinderella) for desire/climax reconciliation checks
  base.角色状态['SP-CHAR-MUNIN-001'] = makeRoleStub({
    显示名: '雾宁',
    代号: '乌鸦的利爪',
    保护锁: false,
    好感度: 25,
    信任度: 40,
    已知信息: { wbProId: '220', wbLiteId: '221' },
  });

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: base },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.reconcileLiveHostStatDataInPlace, 'function');

    const mockEventTables = {
      roleEvents: {
        'SP-CHAR-MUNIN-001': [
          { key: 'ms_tea', title: '莫格街茶叙', condition: { minAffection: 15, requirePresent: true }, promptHint: '约茶' },
          { key: 'ms_case', title: '卷宗复盘', condition: { minTrust: 20, requirePresent: true }, promptHint: '复盘' },
        ],
        'SP-CHAR-CINDERELLA-001': [
          { key: 'ms_ledger', title: '核对白银账册', condition: { minAffection: 10, requirePresent: true }, promptHint: '对账' },
        ],
      },
      milestones: [],
    };

    // 1. Pre-gen: milestone enqueues at most 1 per turn when no climax
    const stat1 = structuredClone(base);
    api.reconcileLiveHostStatDataInPlace(stat1, { settleReceipts: false, eventTables: mockEventTables });
    const queuedRoleKeys = Object.keys(stat1.剧情状态.待处理事件).filter(k => k.startsWith('角色事件::'));
    assert.equal(queuedRoleKeys.length, 1, '无高潮事件时每回合最多排队 1 条角色专属事件');

    // 2. Pre-gen: climax (情欲度 >= 100) auto-enqueues with absolute priority over role milestones
    const stat2 = structuredClone(base);
    stat2.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 100;
    api.reconcileLiveHostStatDataInPlace(stat2, { settleReceipts: false, eventTables: mockEventTables });
    assert.equal(stat2.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'], true, '情欲度 >= 100 必须自动入队高潮事件');
    assert.equal(
      Object.keys(stat2.剧情状态.待处理事件).filter(k => k.startsWith('角色事件::')).length,
      0,
      '存在高潮事件时不得同回合竞争排队角色里程碑',
    );

    // 3. Manual lower prune: lowering desire below 100 prunes pending climax with ZERO _总高潮次数 increment
    stat2.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 55;
    api.reconcileLiveHostStatDataInPlace(stat2, { settleReceipts: false, isManualEdit: true, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(stat2.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'], undefined, '手动调低情欲后应剪枝高潮待处理事件');
    assert.equal(stat2.角色状态['SP-CHAR-MUNIN-001'].私密档案._总高潮次数, 0, '手动调低绝不能误增 _总高潮次数');

    // 4. Receipt settlement (sex mode -> desire drops to 25; normal mode -> desire drops to 10)
    const prevSex = structuredClone(base);
    prevSex.世界.模式 = '性爱场景';
    prevSex.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 100;
    prevSex.角色状态['SP-CHAR-MUNIN-001'].即时状态 = { 性爱进行中: true };
    prevSex.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'] = true;

    const currSex = structuredClone(prevSex);
    delete currSex.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'];
    api.reconcileLiveHostStatDataInPlace(currSex, { settleReceipts: true, prevStatData: prevSex, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currSex.角色状态['SP-CHAR-MUNIN-001'].私密档案._总高潮次数, 1, '移除高潮回执必须使 _总高潮次数 +1');
    assert.equal(currSex.角色状态['SP-CHAR-MUNIN-001'].情欲度, 25, '性爱场景下高潮结算后情欲度应回落至 25');

    // 5. D-11 Same-Turn Departure Race: BOTH roles flip 当前在场 = false on the same turn they remove receipts!
    const prevD11 = structuredClone(base);
    prevD11.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 100;
    prevD11.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'] = true;
    prevD11.剧情状态.待处理事件['角色事件::SP-CHAR-CINDERELLA-001::ms_ledger'] = true;

    const currD11 = structuredClone(prevD11);
    delete currD11.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'];
    delete currD11.剧情状态.待处理事件['角色事件::SP-CHAR-CINDERELLA-001::ms_ledger'];
    currD11.角色状态['SP-CHAR-MUNIN-001'].当前在场 = false;
    currD11.角色状态['SP-CHAR-CINDERELLA-001'].当前在场 = false;

    api.reconcileLiveHostStatDataInPlace(currD11, { settleReceipts: true, prevStatData: prevD11, eventTables: { roleEvents: {}, milestones: [] } });
    const parsedD11 = Schema.parse(currD11);
    assert.equal(parsedD11.角色状态['SP-CHAR-MUNIN-001'].私密档案._总高潮次数, 1, 'D-11: 同回合离场不得吞掉高潮计数结算');
    assert.equal(parsedD11.角色状态['SP-CHAR-MUNIN-001'].情欲度, 10, 'D-11: 非性爱场景同回合离场高潮后情欲度应回落至 10');
    assert.equal(parsedD11.剧情状态.已完成角色事件['SP-CHAR-CINDERELLA-001::ms_ledger'], true, 'D-11: 同回合离场不得吞掉角色事件完成标记');

    // 6. Monotonic Desire Anti-Drop Guard: AI arbitrary desire drop blocked when !isManualEdit & no climax settled
    const prevDes = structuredClone(base);
    prevDes.角色状态['SP-CHAR-CINDERELLA-001'].情欲度 = 72;
    const currDrop = structuredClone(prevDes);
    currDrop.角色状态['SP-CHAR-CINDERELLA-001'].情欲度 = 30;
    api.reconcileLiveHostStatDataInPlace(currDrop, { settleReceipts: true, prevStatData: prevDes, isManualEdit: false, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currDrop.角色状态['SP-CHAR-CINDERELLA-001'].情欲度, 72, '单调情欲护栏必须拦截 AI 无故偷降情欲度');

    const currManualDrop = structuredClone(prevDes);
    currManualDrop.角色状态['SP-CHAR-CINDERELLA-001'].情欲度 = 30;
    api.reconcileLiveHostStatDataInPlace(currManualDrop, { settleReceipts: true, prevStatData: prevDes, isManualEdit: true, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currManualDrop.角色状态['SP-CHAR-CINDERELLA-001'].情欲度, 30, '用户手动编辑允许主动降低情欲度');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 1.5 Deliverable 7): 全屏缩放灯箱、物品检索/筛选/穿戴/标星置顶 与 历史楼层只读护栏', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const stPrefixedStatusHtml = applyStCustomClassPrefix(STATUS_SHELL_HTML);

  const statWithItems = buildInitialStatData();
  statWithItems.持有.装备 = {
    白银折光怀表: {
      显示名: '白银折光怀表', 数量: 1, 位置: '随身', 描述: '高精度侦探勘查怀表',
      品质: '传说', 类型: '饰品', 标签: ['侦查'], 效果: {}, 估值: 1200,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  statWithItems.持有.背包 = {
    便携滤水壶: {
      显示名: '便携滤水壶', 数量: 2, 位置: '随身', 描述: '外勤净水补给器',
      品质: '普通', 类型: '工具', 标签: ['补给'], 效果: {}, 估值: 80,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  statWithItems.持有.素材 = {
    高纯液态白银瓶: {
      显示名: '高纯液态白银瓶', 数量: 3, 位置: '随身', 描述: '白银城特产核心素材',
      品质: '稀有', 类型: '素材', 标签: ['炼金'], 效果: {}, 估值: 220,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: statWithItems },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '0楼开局', variables: [{ stat_data: structuredClone(statWithItems) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: '1楼最新', variables: [{ stat_data: structuredClone(statWithItems) }], swipe_id: 0 },
    ],
  });

  try {
    for (const mesId of ['0', '1']) {
      const mesEl = env.document.createElement('div');
      mesEl.className = 'mes';
      mesEl.setAttribute('mesid', mesId);
      mountHtml(mesEl, stPrefixedStatusHtml);
      env.document.body.appendChild(mesEl);
    }
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;

    const roots = env.document.querySelectorAll('[data-ks-status="1"]');
    assert.equal(roots.length, 2);
    const histRoot = roots[0];
    const latestRoot = roots[1];
    api.hydrateStatusBar(histRoot);
    api.hydrateStatusBar(latestRoot);

    // 1. Historical-Floor Read-Only Guard
    assert.equal(api.isHistoricalFloor(histRoot), true, '0楼在2楼对话中必须判定为历史楼层');
    assert.equal(api.isHistoricalFloor(latestRoot), false, '最新楼层必须可编辑');
    assert.equal(histRoot.getAttribute('data-ks-readonly'), 'true', '历史楼层必须标记 data-ks-readonly="true"');
    assert.equal(histRoot.querySelector('[data-field="readonlyBadge"]').hidden, false, '历史楼层必须显示只读徽标');
    assert.equal(latestRoot.querySelector('[data-field="readonlyBadge"]').hidden, true, '最新楼层不得显示只读徽标');

    const histRolesTab = histRoot.querySelector('[data-ks-tab="roles"]');
    histRolesTab.click();
    assert.equal(histRoot.getAttribute('data-tab'), 'roles', '历史楼层仍应允许切换状态栏页签');

    histRoot.querySelector('[data-ks-tab="inventory"]').click();
    const histEquipBtn = histRoot.querySelector('[data-ks-item-action="toggle-equip"]');
    if (histEquipBtn) {
      histEquipBtn.click();
      await flushMicrotasks(4);
      assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.持有.装备['白银折光怀表'].已装备, false, '历史楼层点击穿戴按钮不得篡改最新楼层 MVU');
    }

    // 2. Fullscreen Zoomable Lightbox (open, zoom 0.5x..3.0x, next/prev, Escape close)
    const lb = api.openLightbox({ source: 'portrait', roleId: 'SP-CHAR-CINDERELLA-001' });
    assert.ok(lb && lb.ok, 'openLightbox 必须成功打开灯箱');
    assert.ok(env.document.getElementById('ks-lightbox-overlay'), '#ks-lightbox-overlay 应挂载到 DOM');
    assert.equal(lb.getZoom(), 1);
    lb.setZoom(2.25);
    assert.equal(lb.getZoom(), 2.25);
    lb.setZoom(9);
    assert.equal(lb.getZoom(), 3, '缩放上限应钳制在 3.0x');
    lb.setZoom(0.1);
    assert.equal(lb.getZoom(), 0.5, '缩放下限应钳制在 0.5x');
    lb.next();
    lb.prev();
    env.document.dispatchEvent(new env.HOST.Event('keydown', { bubbles: true, key: 'Escape' }));
    assert.equal(env.document.getElementById('ks-lightbox-overlay'), null, '按 Escape 必须关闭灯箱');

    const zoomBtn = histRoot.querySelector('[data-ks-status-action="open-lightbox"]');
    assert.ok(zoomBtn, '历史楼层仍应提供灯箱放大入口');
    zoomBtn.click();
    assert.ok(env.document.getElementById('ks-lightbox-overlay'), '历史楼层点击放大按钮仍可正常打开灯箱');
    api.closeLightbox();

    // 3. In-place Equip/Star + Pin Starred to Top + Search/Filter on Latest Floor
    latestRoot.querySelector('[data-ks-tab="inventory"]').click();
    const eqRes = await api.toggleItemEquip('白银折光怀表', { ownerType: 'player', bucket: '装备' });
    assert.equal(eqRes.ok, true);
    assert.equal(eqRes.equipped, true);

    const starRes = await api.toggleItemStar('高纯液态白银瓶', { ownerType: 'player', bucket: '素材' });
    assert.equal(starRes.ok, true);
    assert.equal(starRes.starred, true);

    const validatedAfter = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(validatedAfter.持有.装备['白银折光怀表'].已装备, true, '穿戴状态必须持久化至 MVU 且通过 Zod');
    assert.equal(validatedAfter.持有.素材['高纯液态白银瓶'].标星, true, '标星状态必须持久化至 MVU 且通过 Zod');

    api.hydrateStatusBar(latestRoot);
    const renderedInvItems = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.ok(renderedInvItems.length >= 3, '持有页签应渲染全部 3 件物品');
    assert.ok(renderedInvItems[0].textContent.includes('高纯液态白银瓶'), '标星物品必须置顶排序');
    assert.equal(renderedInvItems[0].getAttribute('data-ks-starred'), 'true');

    const searchInput = latestRoot.querySelector('[data-ks-inv-search="1"]');
    assert.ok(searchInput, '应渲染物品检索输入框');
    searchInput.value = '怀表';
    searchInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const filteredBySearch = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.equal(filteredBySearch.length, 1, '关键词「怀表」应筛选出 1 件匹配物品');
    assert.ok(filteredBySearch[0].textContent.includes('白银折光怀表'));

    searchInput.value = '';
    searchInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const starredChip = latestRoot.querySelector('[data-ks-inv-filter="starred"]');
    assert.ok(starredChip, '应渲染已标星筛选芯片');
    starredChip.click();
    const filteredStarred = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.equal(filteredStarred.length, 1, '已标星筛选应仅保留标星物品');
    assert.ok(filteredStarred[0].textContent.includes('高纯液态白银瓶'));

    assert.equal(env.document._innerHtmlWriteCount, 0, 'Deliverable 7 全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.9 QA P0/P1 回归 v0.2.5): 异步延迟 Mvu 高潮结算(AI-02)、防剧透/反术语、努力不误触(AI-01)、主角书禁启(AI-05)、私语ID替换(AI-07)与 UI-01/06/09', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // --------------------------------------------------------------------------
  // 1. AI-02 P0: Delayed async HOST.Mvu boot + boolean 2nd arg + MESSAGE_UPDATED non-clobber + 0 double-counting
  // --------------------------------------------------------------------------
  const eisStat = buildInitialStatData();
  eisStat.世界 = {
    作品ID: 'eminence-in-shadow',
    大版本: '想要成为影之实力者！',
    小版本: '想要成为影之实力者！ / 正篇 V1–V6',
    章节号: 2,
    章节名: '第1卷 · 米德加尔魔剑士学园篇',
    地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
    时间点: '入学第1年-春季 08:30',
    模式: '主线',
  };
  eisStat.角色状态 = {
    'EIS-CHAR-CID-001': makeRoleStub({
      显示名: '希德·卡盖诺',
      代号: '卡盖诺家次子',
      性别: '男',
      当前形态: '希德·卡盖诺',
      可用形态: ['希德·卡盖诺', '暗影', '吉米纳·塞涅', '约翰·史密斯', '铃木霍普', '开膛手杰克'],
      多形态支持: true,
      初始装备已载入: true,
      已知信息: { wbProId: '330', wbLiteId: '331' },
    }),
    'EIS-CHAR-ROSE-001': makeRoleStub({
      显示名: '萝丝·奥里亚纳',
      代号: '学园学生会长',
      当前形态: '萝丝·奥里亚纳',
      可用形态: ['萝丝·奥里亚纳', '编号666'],
      多形态支持: true,
      情欲度: 100,
      初始装备已载入: true,
      私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
      已知信息: { wbProId: '346', wbLiteId: '347' },
    }),
  };
  eisStat.剧情状态.待处理事件 = { '高潮事件::EIS-CHAR-ROSE-001': true };

  const envAsync = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(eisStat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '楼层0', variables: [{ stat_data: structuredClone(eisStat) }], swipe_id: 0 },
    ],
  });

  // Simulate async 00_mvu_loader.js: detach HOST.Mvu BEFORE booting 02_ks_console.js!
  const savedMvu = envAsync.HOST.Mvu;
  envAsync.HOST.Mvu = undefined;

  try {
    mountHtml(envAsync.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envAsync);
    await flushMicrotasks(4);

    const api = envAsync.HOST.__KS_CONSOLE__;
    assert.equal(api.isMvuEventsBound(), false, 'AI-02 前置条件：异步 Mvu 尚未就绪时 isMvuEventsBound() 应为 false');

    // Inject HOST.Mvu 30ms later (simulating remote ESM bundle load) & verify polling binds events!
    await new Promise(r => setTimeout(r, 30));
    envAsync.HOST.Mvu = savedMvu;
    await new Promise(r => setTimeout(r, 45));
    await flushMicrotasks(6);
    assert.equal(api.isMvuEventsBound(), true, 'AI-02: 异步延迟注入 HOST.Mvu 后必须自动订阅 VARIABLE_UPDATE_ENDED');

    // Trigger pre-turn snapshot via message_sent
    envAsync.stContext.eventSource.emit('message_sent', 0);
    await flushMicrotasks(6);
    assert.ok(api.getPreTurnSnapshot()?.剧情状态?.待处理事件?.['高潮事件::EIS-CHAR-ROSE-001'] === true, 'AI-02: preTurnSnapshot 应保留高潮待处理事件');

    // Simulate AI floor 1 arriving: removes 高潮事件::EIS-CHAR-ROSE-001 & lowers 情欲度 -> 10
    const aiReplyStat = structuredClone(eisStat);
    delete aiReplyStat.剧情状态.待处理事件['高潮事件::EIS-CHAR-ROSE-001'];
    aiReplyStat.角色状态['EIS-CHAR-ROSE-001'].情欲度 = 10;
    envAsync.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      mes: '萝丝在余韵中渐渐平复呼吸。',
      variables: [{ stat_data: structuredClone(aiReplyStat) }],
      swipe_id: 0,
    });
    await envAsync.HOST.Mvu.replaceMvuData({ stat_data: structuredClone(aiReplyStat) }, { type: 'message', message_id: 1 });

    // Emit MESSAGE_UPDATED first — MUST NOT clobber preTurnSnapshot or swallow receipt!
    envAsync.stContext.eventSource.emit('message_updated', 1);
    await flushMicrotasks(4);

    // Emit MagVarUpdate's REAL VARIABLE_UPDATE_ENDED signature: (variables, out_is_updated: boolean)!
    const mvuPayload = envAsync.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 });
    envAsync.stContext.eventSource.emit(envAsync.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, mvuPayload, true);
    await flushMicrotasks(8);

    const settledNormal = Schema.parse(envAsync.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(settledNormal.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数, 1, 'AI-02: 真实布尔第 2 参 VARIABLE_UPDATE_ENDED 必须将 _总高潮次数 从 0 推进至 1');
    assert.equal(settledNormal.角色状态['EIS-CHAR-ROSE-001'].情欲度, 10, 'AI-02: 主线高潮结算后情欲度应为 10');

    // Also emit GENERATION_ENDED and wait past deferred fallback timer -> MUST NOT double-increment!
    envAsync.stContext.eventSource.emit('generation_ended', 1);
    await new Promise(r => setTimeout(r, 45));
    await flushMicrotasks(6);
    assert.equal(
      envAsync.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数,
      1,
      'AI-02: 同楼层 GENERATION_ENDED 兜底绝不能重复累加 _总高潮次数',
    );

    // Sex scene climax settlement drops desire to 25 (floor 2)
    const prevSexStat = structuredClone(settledNormal);
    prevSexStat.世界.模式 = '性爱场景';
    prevSexStat.角色状态['EIS-CHAR-ROSE-001'].情欲度 = 100;
    prevSexStat.角色状态['EIS-CHAR-ROSE-001'].即时状态 = { 性爱进行中: true };
    prevSexStat.剧情状态.待处理事件['高潮事件::EIS-CHAR-ROSE-001'] = true;
    await envAsync.HOST.Mvu.replaceMvuData({ stat_data: structuredClone(prevSexStat) }, { type: 'message', message_id: 1 });
    envAsync.stContext.eventSource.emit('message_sent', 1);
    await flushMicrotasks(6);

    const sexReplyStat = structuredClone(prevSexStat);
    delete sexReplyStat.剧情状态.待处理事件['高潮事件::EIS-CHAR-ROSE-001'];
    sexReplyStat.角色状态['EIS-CHAR-ROSE-001'].情欲度 = 15;
    envAsync.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      mes: '性爱场景余韵。',
      variables: [{ stat_data: structuredClone(sexReplyStat) }],
      swipe_id: 0,
    });
    await envAsync.HOST.Mvu.replaceMvuData({ stat_data: structuredClone(sexReplyStat) }, { type: 'message', message_id: 2 });
    envAsync.stContext.eventSource.emit(envAsync.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, envAsync.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }), true);
    await flushMicrotasks(8);
    const settledSex = Schema.parse(envAsync.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data);
    assert.equal(settledSex.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数, 2, 'AI-02: 第 2 次高潮应递增至 2');
    assert.equal(settledSex.角色状态['EIS-CHAR-ROSE-001'].情欲度, 25, 'AI-02: 性爱场景高潮结算后情欲度应回落至 25');

    // ------------------------------------------------------------------------
    // 2. UI-02 / UI-06 / UI-07 / UI-09: Status Bar Cid form gating (Ch2), fullbody crop, Lightbox caption & opaque backdrop
    // ------------------------------------------------------------------------
    const statusRoot = envAsync.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    const chDisplayText = statusRoot.querySelector('[data-field="chapter"]')?.textContent || '';
    assert.equal(/第2章\s*·\s*第1卷/.test(chDisplayText), false, `UI-07: 章节标题不得重复拼接前缀：${chDisplayText}`);

    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EIS-CHAR-CID-001"]').click();
    const cidFormButtons = statusRoot.querySelectorAll('[data-field="roleFormBar"] button[data-ks-form-target]').map(b => b.getAttribute('data-ks-form-target'));
    assert.deepEqual(cidFormButtons, ['希德·卡盖诺', '暗影'], 'UI-02: 影实 Ch2 主线状态栏仅允许显示已解锁的希德前 2 态');
    const attitudeText = statusRoot.querySelector('[data-field="characterAttitude"]').textContent;
    assert.equal(attitudeText.includes('变化原因：'), false, 'UI-07: 状态栏当前态度应提炼为自然展示，不直出「变化原因：」模板标签');
    assert.equal(attitudeText.includes('玩家'), false, 'UI-R2-03: 状态栏当前态度展示应将「玩家」替换为世界观内「对方」');
    assert.ok(attitudeText.includes('对方'), 'UI-R2-03: 状态栏当前态度应包含自然称谓「对方」');
    assert.equal(statusRoot.querySelector('[data-field="avatar"]')?.getAttribute('data-ks-crop'), 'fullbody', 'UI-06: 影实角色头像必须设置 data-ks-crop="fullbody"');

    // Lightbox omits tautological （希德·卡盖诺） when form === displayName
    const lbCid = api.openLightbox({ source: 'portrait', roleId: 'EIS-CHAR-CID-001' });
    assert.equal(lbCid.ok, true);
    const lbCaption = envAsync.document.getElementById('ks-lightbox-overlay')?.textContent || '';
    assert.equal(lbCaption.includes('希德·卡盖诺（希德·卡盖诺）'), false, 'UI-09: 灯箱标题在形态名与显示名相同时不得重复括号后缀');
    api.closeLightbox();

    // ------------------------------------------------------------------------
    // 3. AI-01: "努力修炼" MUST NOT promote EIS-CHAR-NU-001 (uid:348) in syncWorldbook()
    // ------------------------------------------------------------------------
    envAsync.chat.push({
      name: '旅人',
      is_user: true,
      mes: '希德今天也在魔剑士学园努力修炼基础剑术，绝不懈怠！',
      variables: [],
      swipe_id: 0,
    });
    await api.syncWorldbook({ force: true });
    const wbAfterNuli = await envAsync.HOST.getWorldbook('KinderSurprise');
    const nu348 = wbAfterNuli.find(e => e.id === 348);
    assert.ok(nu348);
    assert.equal(nu348.enabled, false, 'AI-01: 对话出现「努力修炼」严禁将 uid:348（努·详）提升启用！');

    // ------------------------------------------------------------------------
    // 4. AI-07: sanitizeWhisperSpeakers() replaces raw SP-CHAR-* / EIS-CHAR-* with Chinese display names
    // ------------------------------------------------------------------------
    const w1 = envAsync.document.createElement('span');
    w1.className = 'ks-whisper-speaker';
    w1.textContent = 'EIS-CHAR-ALPHA-001';
    const w2 = envAsync.document.createElement('span');
    w2.className = 'custom-ks-whisper-speaker';
    w2.textContent = 'SP-CHAR-CINDERELLA-001';
    envAsync.document.body.appendChild(w1);
    envAsync.document.body.appendChild(w2);

    const replaced = api.sanitizeWhisperSpeakers(envAsync.document, settledSex);
    assert.equal(replaced, 2, 'AI-07: sanitizeWhisperSpeakers 应替换 2 处原始角色 ID');
    assert.equal(w1.textContent, '阿尔法', 'AI-07: EIS-CHAR-ALPHA-001 应替换为「阿尔法」');
    assert.equal(w2.textContent, '厄什栗', 'AI-07: 主线前期 SP-CHAR-CINDERELLA-001 应替换为防剧透名「厄什栗」');
  } finally {
    envAsync.HOST.__KS_CONSOLE__?.destroy?.();
    envAsync.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // 5. AI-05: Played protagonist WB entries (扮演原著主角ID = SP-CHAR-MUNIN-001) disabled in syncWorldbook()
  // --------------------------------------------------------------------------
  const muninPlayStat = buildInitialStatData();
  muninPlayStat.世界线.原著主角处理模式 = '扮演原著主角';
  muninPlayStat.世界线.是否是原著主角 = true;
  muninPlayStat.世界线.扮演原著主角ID = 'SP-CHAR-MUNIN-001';
  const envProtag = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: muninPlayStat },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envProtag);
    await flushMicrotasks(8);
    await envProtag.HOST.__KS_CONSOLE__.syncWorldbook({ force: true });
    const wbProtag = await envProtag.HOST.getWorldbook('KinderSurprise');
    assert.equal(wbProtag.find(e => e.id === 220)?.enabled, false, 'AI-05: 扮演雾宁时 uid:220（雾宁·详）必须关闭');
    assert.equal(wbProtag.find(e => e.id === 221)?.enabled, false, 'AI-05: 扮演雾宁时 uid:221（雾宁·略）必须关闭');
  } finally {
    envProtag.HOST.__KS_CONSOLE__?.destroy?.();
    envProtag.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // 6. UI-01 & UI-09 static CSS guards on 02_ks_console.js
  // --------------------------------------------------------------------------
  assert.ok(
    /\.ks-rail-item[^{]*\{[^}]*flex\s*:\s*0\s+0\s+auto[^}]*white-space\s*:\s*nowrap/is.test(CONSOLE_SOURCE)
      || /\.ks-rail-item[^{]*\{[^}]*white-space\s*:\s*nowrap[^}]*flex\s*:\s*0\s+0\s+auto/is.test(CONSOLE_SOURCE),
    'UI-01: .ks-rail-item 必须声明 flex: 0 0 auto 与 white-space: nowrap 防止垂直香肠胶囊塌陷',
  );
  assert.ok(
    /\.ks-status-rail-items[^{]*\{[^}]*flex-wrap\s*:\s*nowrap/is.test(CONSOLE_SOURCE),
    'UI-01: .ks-status-rail-items 必须声明 flex-wrap: nowrap 横向滚动',
  );
  assert.ok(
    /\.ks-lightbox-overlay[^{]*\{[^}]*rgba\([^)]*0?\.96\)/is.test(CONSOLE_SOURCE),
    'UI-09: .ks-lightbox-overlay 必须使用 0.96 不透明摄影棚暗幕背景防底层透字',
  );
  assert.ok(
    /\.ks-status-rail-items::-webkit-scrollbar[^{]*\{[^}]*height\s*:\s*4px/is.test(CONSOLE_SOURCE)
      || /\.custom-ks-status-rail-items::-webkit-scrollbar[^{]*\{[^}]*height\s*:\s*4px/is.test(CONSOLE_SOURCE),
    'UI-R2-03: .ks-status-rail-items 必须声明 4px 半透明 ::-webkit-scrollbar 避免 Windows 粗灰滚动条挤压头像',
  );
});

test('02_ks_console.js (Stage 2.5 Round 2 QA P0 R2-AI-01): MagVarUpdate 双时序高潮结算（Model A 落盘前同步就地结算 + Model B 克隆后 GENERATION_ENDED 兜底）与零重复累加', async () => {
  const { Schema } = await loadZodSchemaInMock();

  const makeClimaxEisStat = () => {
    const s = buildInitialStatData();
    s.世界 = {
      作品ID: 'eminence-in-shadow',
      大版本: '想要成为影之实力者！',
      小版本: '想要成为影之实力者！ / 正篇 V1–V6',
      章节号: 2,
      章节名: '第1卷 · 米德加尔魔剑士学园篇',
      地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
      时间点: '入学第1年-春季 08:30',
      模式: '主线',
    };
    s.角色状态 = {
      'EIS-CHAR-ROSE-001': makeRoleStub({
        显示名: '萝丝·奥里亚纳',
        代号: '学园学生会长',
        当前形态: '萝丝·奥里亚纳',
        可用形态: ['萝丝·奥里亚纳'],
        多形态支持: true,
        情欲度: 100,
        初始装备已载入: true,
        私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
        已知信息: { wbProId: '346', wbLiteId: '347' },
      }),
    };
    s.剧情状态.待处理事件 = { '高潮事件::EIS-CHAR-ROSE-001': true };
    return s;
  };

  // --------------------------------------------------------------------------
  // Model A: Real MagVarUpdate pre-save timing — VARIABLE_UPDATE_ENDED(draftVars, true)
  //          fires BEFORE chat[N] is saved while Mvu.getMvuData('latest') still returns stale chat[N-1]!
  // --------------------------------------------------------------------------
  const floor0Stat = makeClimaxEisStat();
  const envA = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(floor0Stat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '楼层0', variables: [{ stat_data: structuredClone(floor0Stat) }], swipe_id: 0 },
    ],
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(8);
    const api = envA.HOST.__KS_CONSOLE__;
    assert.equal(api.isMvuEventsBound(), true);

    // Pre-turn snapshot captured on message_sent
    envA.stContext.eventSource.emit('message_sent', 0);
    await flushMicrotasks(6);

    // Build draftVars (AI removed 高潮事件::EIS-CHAR-ROSE-001 & set 情欲度 = 10),
    // WITHOUT pushing chat[1] or saving to Mvu yet -> Mvu.getMvuData('latest') STILL returns stale chat[0]!
    const draftVars = { stat_data: structuredClone(floor0Stat) };
    delete draftVars.stat_data.剧情状态.待处理事件['高潮事件::EIS-CHAR-ROSE-001'];
    draftVars.stat_data.角色状态['EIS-CHAR-ROSE-001'].情欲度 = 10;

    // Emit VARIABLE_UPDATE_ENDED synchronously BEFORE chat[1] exists
    envA.stContext.eventSource.emit(envA.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, draftVars, true);

    // Assert SYNCHRONOUS in-place mutation BEFORE any await or disk write!
    assert.equal(
      draftVars.stat_data.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数,
      1,
      'R2-AI-01 Model A: VARIABLE_UPDATE_ENDED 必须在 await 前同步就地将 draftVars._总高潮次数 递增至 1',
    );
    assert.equal(draftVars.stat_data.角色状态['EIS-CHAR-ROSE-001'].情欲度, 10, 'R2-AI-01 Model A: 主线高潮结算后情欲度应为 10');
    assert.equal(
      envA.chat[0].variables[0].stat_data.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数,
      0,
      'R2-AI-01 Model A: 历史楼层 chat[0] 绝不能被误篡改',
    );

    // Now simulate MagVarUpdate persisting draftVars onto chat[1] & emitting GENERATION_ENDED
    envA.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      mes: 'AI 楼层1回复',
      variables: [structuredClone(draftVars)],
      swipe_id: 0,
    });
    await envA.HOST.Mvu.replaceMvuData(structuredClone(draftVars), { type: 'message', message_id: 1 });
    envA.stContext.eventSource.emit('generation_ended', 1);
    await new Promise(r => setTimeout(r, 50));
    await flushMicrotasks(6);

    const finalA = Schema.parse(envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(
      finalA.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数,
      1,
      'R2-AI-01 Model A: GENERATION_ENDED 兜底必须幂等短路，严禁重复累加为 2',
    );
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Model B: Detached clone timing — VARIABLE_UPDATE_ENDED mutates a discarded clone,
  //          and host later persists un-settled chat[1] -> GENERATION_ENDED fallback settles 0 -> 1!
  // --------------------------------------------------------------------------
  const floor0B = makeClimaxEisStat();
  const envB = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(floor0B) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '楼层0', variables: [{ stat_data: structuredClone(floor0B) }], swipe_id: 0 },
    ],
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envB);
    await flushMicrotasks(8);

    envB.stContext.eventSource.emit('message_sent', 0);
    await flushMicrotasks(6);

    // Host emits VARIABLE_UPDATE_ENDED on a detached clone that gets thrown away
    const rawUnsettled = { stat_data: structuredClone(floor0B) };
    delete rawUnsettled.stat_data.剧情状态.待处理事件['高潮事件::EIS-CHAR-ROSE-001'];
    rawUnsettled.stat_data.角色状态['EIS-CHAR-ROSE-001'].情欲度 = 10;
    const discardedClone = structuredClone(rawUnsettled);

    envB.stContext.eventSource.emit(envB.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, discardedClone, true);
    assert.equal(discardedClone.stat_data.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数, 1);

    // Host persists the un-settled copy (with _总高潮次数 still 0!) onto chat[1], then fires GENERATION_ENDED
    envB.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      mes: 'AI 楼层1回复（未落盘克隆）',
      variables: [structuredClone(rawUnsettled)],
      swipe_id: 0,
    });
    await envB.HOST.Mvu.replaceMvuData(structuredClone(rawUnsettled), { type: 'message', message_id: 1 });
    assert.equal(envB.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数, 0);

    envB.stContext.eventSource.emit('generation_ended', 1);
    await new Promise(r => setTimeout(r, 50));
    await flushMicrotasks(8);

    const finalB = Schema.parse(envB.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(
      finalB.角色状态['EIS-CHAR-ROSE-001'].私密档案._总高潮次数,
      1,
      'R2-AI-01 Model B: 当宿主丢弃克隆对象后，GENERATION_ENDED 兜底/镜像回写必须将 chat[1]._总高潮次数 补齐至 1',
    );
    assert.equal(finalB.角色状态['EIS-CHAR-ROSE-001'].情欲度, 10);
  } finally {
    envB.HOST.__KS_CONSOLE__?.destroy?.();
    envB.cleanupAllTimers();
  }
});

// ============================================================================
// Stage 2.7 (v0.2.3) Console Upgrades & Pure UI Fixes (Task 2)
// ============================================================================
test('02_ks_console.js (Stage 2.7 v0.2.3): 世界书一键批量切换（auto/detail/brief）、本世界作用域隔离、详版确认弹窗与单详版降级', async () => {
  const entries = buildStage2WorldbookEntries();
  // Ensure EIS entries start disabled while SP entries are mixed
  for (const e of entries) {
    if (e.id >= 300) e.enabled = false;
  }
  const stat = buildInitialStatData();
  // Add Munin as present in SP so we test multiple paired SP chars (Munin 220/221, Cinderella 224/225) + detail-only Kaboom (250) + defaultDisabled Bunsen (256)
  stat.角色状态['SP-CHAR-MUNIN-001'] = makeRoleStub({
    显示名: '雾宁',
    代号: '乌鸦的利爪',
    当前在场: true,
    初始装备已载入: true,
    已知信息: { wbProId: '220', wbLiteId: '221' },
  });

  const env = createMockHost({
    worldbookEntries: entries,
    initialMvuData: { stat_data: stat },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(typeof api.batchSetWorldbookMode, 'function');

    // 1. batchSetWorldbookMode('brief'): paired SP chars -> detail:false, brief:true; detail-only Kaboom(250) stays enabled;
    //    defaultDisabled Bunsen(256) stays disabled; inactive world EIS (330/331/346/347) completely untouched!
    const briefRes = await api.batchSetWorldbookMode('brief');
    assert.equal(briefRes.ok, true);
    assert.equal(briefRes.mode, 'brief');
    assert.equal(briefRes.workId, 'silver-palace');
    assert.ok(briefRes.affectedCharIds.includes('SP-CHAR-MUNIN-001'));
    assert.ok(briefRes.affectedCharIds.includes('SP-CHAR-CINDERELLA-001'));
    assert.equal(briefRes.affectedCharIds.some(id => id.startsWith('EIS-CHAR-')), false, '批量切换严禁影响非当前世界角色');
    assert.equal(briefRes.affectedCharIds.includes('SP-CHAR-BUNSEN-001'), false, '未召唤的 defaultDisabled 前瞻角色不得被批量纳入');

    const wbAfterBrief = Object.fromEntries((await env.HOST.getWorldbook('KinderSurprise')).map(e => [e.id, e]));
    assert.equal(wbAfterBrief[220].enabled, false, '雾宁详版(220)在全部简略后必须关闭');
    assert.equal(wbAfterBrief[221].enabled, true, '雾宁略版(221)在全部简略后必须启用');
    assert.equal(wbAfterBrief[224].enabled, false, '灰姑娘详版(224)在全部简略后必须关闭');
    assert.equal(wbAfterBrief[225].enabled, true, '灰姑娘略版(225)在全部简略后必须启用');
    assert.equal(wbAfterBrief[250].enabled, true, '单详版角色咯噔队长(250)在全部简略时必须平滑保留启用，不误关');
    assert.equal(wbAfterBrief[256].enabled, false, '前瞻角色绊生(256)必须保持关闭');
    assert.equal(wbAfterBrief[330].enabled, false, '非当前世界希德详版(330)必须保持隔离关闭');
    assert.equal(wbAfterBrief[331].enabled, false, '非当前世界希德略版(331)必须保持隔离关闭');
    assert.equal(wbAfterBrief[346].enabled, false, '非当前世界萝丝详版(346)必须保持隔离关闭');

    // 2. Worldbook Console UI toolbar: click [data-ks-wb-batch="detail"] -> in-modal confirm -> accept -> paired SP detail:true, brief:false!
    api.openWorldbookConsole();
    await flushMicrotasks(8);
    const batchBar = env.document.querySelector('[data-ks-wb-batch-bar="1"]');
    assert.ok(batchBar, '世界书控制台必须渲染批量切换工具栏 [data-ks-wb-batch-bar="1"]');
    const detailBtn = batchBar.querySelector('[data-ks-wb-batch="detail"]');
    assert.ok(detailBtn);
    detailBtn.click();

    const confirmDialog = env.document.querySelector('[data-ks-confirm-dialog="wb-batch-detail"]');
    assert.ok(confirmDialog, '点击「本世界全部详版」必须弹出弹窗内二次确认框（禁止 window.confirm）');
    assert.ok(confirmDialog.textContent.includes('上下文长度'), '详版二次确认框必须提示上下文长度风险');

    confirmDialog.querySelector('[data-ks-confirm-accept="1"]').click();
    await flushMicrotasks(10);

    const wbAfterDetail = Object.fromEntries((await env.HOST.getWorldbook('KinderSurprise')).map(e => [e.id, e]));
    assert.equal(wbAfterDetail[220].enabled, true, '确认全部详版后雾宁详版(220)必须启用');
    assert.equal(wbAfterDetail[221].enabled, false, '确认全部详版后雾宁略版(221)必须关闭');
    assert.equal(wbAfterDetail[224].enabled, true, '确认全部详版后灰姑娘详版(224)必须启用');
    assert.equal(wbAfterDetail[225].enabled, false, '确认全部详版后灰姑娘略版(225)必须关闭');
    assert.equal(wbAfterDetail[250].enabled, true, '单详版咯噔队长(250)保持启用');
    assert.equal(wbAfterDetail[256].enabled, false, '未召唤前瞻角色绊生(256)仍保持关闭');
    assert.equal(wbAfterDetail[330].enabled, false, '非当前世界希德(330)严禁被「本世界全部详版」开启');
    assert.equal(wbAfterDetail[346].enabled, false, '非当前世界萝丝(346)严禁被「本世界全部详版」开启');

    // 3. Click [data-ks-wb-batch="auto"] -> clears active-world overrides & restores automatic management
    const autoBtn = env.document.querySelector('[data-ks-wb-batch="auto"]');
    assert.ok(autoBtn);
    autoBtn.click();
    await flushMicrotasks(10);

    const overridesAfterAuto = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.控制.世界书条目覆盖 || {};
    assert.equal(overridesAfterAuto['SP-CHAR-MUNIN-001'], undefined, '全部自动后应清除本世界角色手动覆盖');
    assert.equal(overridesAfterAuto['SP-CHAR-CINDERELLA-001'], undefined);
    api.closeOverlay();
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.7 v0.2.3): 图床配置导入导出（安全白名单/不含本地二进制）与本机缓存/外链双独立清空', async () => {
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;

    for (const fn of ['exportVisualsConfig', 'importVisualsConfig', 'clearLocalVisualCache', 'clearCustomVisualUrls']) {
      assert.equal(typeof api[fn], 'function', `HOST.__KS_CONSOLE__ 必须暴露 ${fn}()`);
    }

    // Seed BOTH custom external URLs AND local IndexedDB blobs!
    assert.equal(api.setCustomVisualUrl('background', 'https://cdn.example.com/sp-bg.png').ok, true);
    assert.equal(api.setCustomVisualUrl('portrait', 'https://cdn.example.com/cind.png', 'SP-CHAR-CINDERELLA-001').ok, true);
    const bgBlobRes = await api.uploadCustomVisualBlob('background', new Blob(['fake-bg-bytes'], { type: 'image/png' }));
    const muninBlobRes = await api.uploadCustomVisualBlob('SP-CHAR-MUNIN-001::portrait', new Blob(['fake-munin-bytes'], { type: 'image/png' }));
    assert.equal(bgBlobRes.ok, true);
    assert.equal(muninBlobRes.ok, true);

    // 1. exportVisualsConfig(): exports ONLY external URLs (ZERO blob:, ZERO data:, ZERO LocalId binary data!)
    const exported = api.exportVisualsConfig();
    assert.equal(exported.schemaVersion, 1);
    assert.equal(exported.format, 'ks-visuals-config');
    assert.equal(exported.backgroundUrl, 'https://cdn.example.com/sp-bg.png');
    assert.equal(exported.characters['SP-CHAR-CINDERELLA-001']?.portraitUrl, 'https://cdn.example.com/cind.png');
    const serializedExport = JSON.stringify(exported);
    assert.equal(/blob:|data:image|LocalId|fake-bg-bytes|fake-munin-bytes/.test(serializedExport), false, '导出图床配置严禁包含本地 IndexedDB 二进制或 blob: 链接');

    // 2. importVisualsConfig(): rejects unsafe protocols (javascript:, data:, file:, non-local http:, CSS injection)
    const allUnsafe = api.importVisualsConfig(JSON.stringify({
      backgroundUrl: 'javascript:alert(1)',
      characters: {
        'SP-CHAR-CINDERELLA-001': {
          avatarUrl: 'data:image/png;base64,iVBORw0KGgo=',
          portraitUrl: 'file:///C:/secret.png',
        },
        'SP-CHAR-KABOOM-001': {
          avatarUrl: 'http://evil.example.com/a.png',
          portraitUrl: 'https://good.example.com/a")b.png',
        },
      },
    }));
    assert.equal(allUnsafe.ok, false, '全量非法协议/注入链接导入必须被拦截');
    assert.equal(allUnsafe.appliedCount, 0);
    assert.equal(allUnsafe.rejectedCount, 5);

    // Mixed import: accepts https://, http://localhost, http://127.0.0.1 while rejecting javascript:
    const mixedImport = api.importVisualsConfig(JSON.stringify({
      scrim: 55,
      backgroundUrl: 'https://safe.example.com/new-bg.webp',
      characters: {
        'SP-CHAR-CINDERELLA-001': {
          avatarUrl: 'http://localhost:8000/cind-avatar.png',
          portraitUrl: 'http://127.0.0.1:8000/cind-portrait.png',
        },
        'SP-CHAR-KABOOM-001': {
          portraitUrl: 'javascript:void(0)',
        },
      },
    }));
    assert.equal(mixedImport.ok, true, '混合导入应放行合法 https/localhost/127.0.0.1 并仅拦截非法链接');
    assert.equal(mixedImport.appliedCount, 3);
    assert.equal(mixedImport.rejectedCount, 1);
    assert.equal(api.getCustomVisualConfig().backgroundUrl, 'https://safe.example.com/new-bg.webp');
    assert.equal(api.getCustomVisualConfig().characters['SP-CHAR-CINDERELLA-001'].avatarUrl, 'http://localhost:8000/cind-avatar.png');
    assert.equal(api.getCustomVisualConfig().characters['SP-CHAR-CINDERELLA-001'].portraitUrl, 'http://127.0.0.1:8000/cind-portrait.png');
    assert.equal(api.getCustomVisualConfig().characters['SP-CHAR-KABOOM-001'], undefined);

    // 3. Open Visuals Console UI toolbar -> clearLocalVisualCache clears IndexedDB ONLY, preserving external URLs!
    api.openVisualsConsole();
    const toolbar = env.document.querySelector('[data-ks-visuals-toolbar="1"]');
    assert.ok(toolbar, '自定义立绘弹窗必须渲染 [data-ks-visuals-toolbar="1"] 工具栏');
    toolbar.querySelector('[data-ks-visuals-action="clear-local"]').click();
    const clearLocalDialog = env.document.querySelector('[data-ks-confirm-dialog="visuals-clear-local"]');
    assert.ok(clearLocalDialog, '清空本机图片缓存必须弹出弹窗内二次确认框');
    clearLocalDialog.querySelector('[data-ks-confirm-accept="1"]').click();
    await flushMicrotasks(8);

    const cfgAfterClearLocal = api.getCustomVisualConfig();
    assert.equal(cfgAfterClearLocal.backgroundLocalId, '', '清空本机缓存后 backgroundLocalId 必须清空');
    assert.equal(cfgAfterClearLocal.characters['SP-CHAR-MUNIN-001']?.portraitLocalId, undefined, '清空本机缓存后角色本地 blob ID 必须清空');
    assert.equal(cfgAfterClearLocal.backgroundUrl, 'https://safe.example.com/new-bg.webp', '清空本机缓存绝不能误删自定义外链');
    assert.equal(cfgAfterClearLocal.characters['SP-CHAR-CINDERELLA-001']?.portraitUrl, 'http://127.0.0.1:8000/cind-portrait.png', '清空本机缓存必须保留角色自定义外链');

    // 4. Re-upload a local blob, then clearCustomVisualUrls via UI -> clears external URLs ONLY, preserving local blob & built-in defaults!
    const muninAvatarBlob = await api.uploadCustomVisualBlob('SP-CHAR-MUNIN-001::avatar', new Blob(['keep-me'], { type: 'image/png' }));
    assert.equal(muninAvatarBlob.ok, true);
    api.openVisualsConsole();
    env.document.querySelector('[data-ks-visuals-action="clear-urls"]').click();
    const clearUrlsDialog = env.document.querySelector('[data-ks-confirm-dialog="visuals-clear-urls"]');
    assert.ok(clearUrlsDialog, '清空所有自定义外链必须弹出弹窗内二次确认框');
    clearUrlsDialog.querySelector('[data-ks-confirm-accept="1"]').click();
    await flushMicrotasks(8);

    const cfgAfterClearUrls = api.getCustomVisualConfig();
    assert.equal(cfgAfterClearUrls.backgroundUrl, '', '清空自定义外链后背景外链必须归空');
    assert.equal(cfgAfterClearUrls.characters['SP-CHAR-CINDERELLA-001'], undefined, '清空自定义外链后角色外链记录必须清除');
    assert.ok(cfgAfterClearUrls.characters['SP-CHAR-MUNIN-001']?.avatarLocalId, '清空自定义外链绝不能误删本机 IndexedDB 图片缓存');

    // Built-in dual-domain registry portrait remains intact after clearing custom URLs
    const cindVisual = api.resolveCharacterVisual('SP-CHAR-CINDERELLA-001', { displayName: '灰姑娘', workId: 'silver-palace' }, '厄什栗');
    assert.ok(cindVisual.registryPortraitUrl.startsWith('https://pic.91qubaobao.com/i/'), '清空自定义外链后内置双域名默认立绘必须完整保留');
    api.closeOverlay();
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.7 v0.2.3): V022-UI-01 真实 0224 灰姑娘 / 0346 萝丝折叠区纯 UI 遮罩与零数据篡改 + V022-UI-02 咩咩预设 CoT/反引号快捷选项过滤', async () => {
  const verbatim0224 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', 'characters', '0224_id224_SP-CHAR-CINDERELLA-001_灰姑娘_详.md'),
    'utf8',
  );
  const verbatim0346 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'eminence-in-shadow', 'characters', '0346_id346_EIS-CHAR-ROSE-001_萝丝·奥里亚纳_详.md'),
    'utf8',
  );

  // --------------------------------------------------------------------------
  // Part 1: V022-UI-01 on real verbatim 0224 Cinderella (Silver Palace Mainline Ch2 vs Ch3)
  // --------------------------------------------------------------------------
  const spCh2Stat = buildInitialStatData();
  spCh2Stat.世界.章节号 = 2;
  spCh2Stat.世界.章节名 = '第一章 焚尽灰姑娘';
  const envSp = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: spCh2Stat },
  });
  try {
    mountHtml(envSp.document.body, STATUS_SHELL_HTML);
    envSp.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envSp);
    await flushMicrotasks(10);
    const api = envSp.HOST.__KS_CONSOLE__;
    await api.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);

    // Pre-check (v0.3.5 B1-06): Real 0224 backfill stays clean public 厄什栗 (ZERO 石中流火之谜 leak!)
    const statAfterBackfill = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(
      Boolean(statAfterBackfill.角色状态['SP-CHAR-CINDERELLA-001'].背包.装备['石中流火之谜']),
      false,
      'B1-06: 净化后的 0224 回填严禁将「石中流火之谜」写入 Ch2 初始装备',
    );
    assert.ok(
      statAfterBackfill.角色状态['SP-CHAR-CINDERELLA-001'].背包.装备['便携折叠裁纸刀'],
      'B1-06: 0224 应回填公开表层物品「便携折叠裁纸刀」',
    );
    // Defense-in-depth V022-UI-01: Even if a legacy save / AI injects 「石中流火之谜」 into MVU, Console pure-UI mask MUST still shield it without mutating MVU!
    statAfterBackfill.角色状态['SP-CHAR-CINDERELLA-001'].背包.装备['石中流火之谜'] = {
      显示名: '石中流火之谜', 类型: '武器', 品质: '史诗', 数量: 1, 已装备: false, 描述: '高幕火焰武装',
    };
    await envSp.HOST.Mvu.replaceMvuData({ stat_data: statAfterBackfill }, { type: 'message', message_id: 0 });
    const statBeforeMask = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.ok(statBeforeMask.角色状态['SP-CHAR-CINDERELLA-001'].背包.装备['石中流火之谜']);
    const statSnapshotBefore = JSON.stringify(statBeforeMask);

    assert.equal(api.isCharacterSpoilerMasked('SP-CHAR-CINDERELLA-001'), true, 'V022-UI-01: 白银 Ch2 主线灰姑娘必须触发折叠区剧透遮罩');

    const statusRoot = envSp.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();

    const extText = statusRoot.querySelector('[data-field="roleExtensions"]').textContent;
    const appText = statusRoot.querySelector('[data-field="roleAppearance"]').textContent;
    assert.equal(statusRoot.querySelector('[data-field="roleOutfit"]'), null, 'v0.4.2 方案 A: 旧重复通栏 [data-field="roleOutfit"] 必须彻底移除');
    const outfitText = [
      statusRoot.querySelector('[data-field="outfitTop"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitBottom"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitAccessory"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitOther"]')?.textContent || '',
      statusRoot.querySelector('[data-field="roleOutfitFallback"]')?.textContent || '',
      statusRoot.querySelector('[data-field="roleOutfitGrid"]')?.textContent || '',
    ].join('\n');
    const abText = statusRoot.querySelector('[data-field="roleAbilities"]').textContent;
    const gearText = statusRoot.querySelector('[data-field="roleGearList"]').textContent;
    const relText = statusRoot.querySelector('[data-field="roleRelationships"]').textContent;
    const belowFoldCombined = [extText, appText, outfitText, abText, gearText, relText].join('\n');

    // v0.3.5 B1-06: 0224 反应釜属性带「高幕觉醒变化见阶段差异」元说明，Ch2 纯 UI 遮罩会同时屏蔽该含剧透词芯片，严禁泄露任何高幕剧透
    for (const forbidden of ['动机身份', '凶手', '5★限定', '石中流火之谜', '觉醒形态', '高幕觉醒', '红蔷薇', '前四幕严禁']) {
      assert.equal(belowFoldCombined.includes(forbidden), false, `V022-UI-01: 白银 Ch2 主线折叠区严禁泄露剧透词「${forbidden}」`);
    }
    const lockedBadges = statusRoot.querySelectorAll('.ks-tag-locked[data-ks-spoiler-masked="1"]');
    assert.ok(lockedBadges.length >= 1, 'V022-UI-01: 存在被遮罩项时必须渲染柔和的「随剧情推进解锁」提示徽章');
    assert.ok(lockedBadges.some(b => b.textContent.includes('随剧情推进解锁')));

    // Zero mutation proof: MVU stat_data AND verbatim 0224 worldbook are 100% untouched!
    const statAfterMask = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(JSON.stringify(statAfterMask), statSnapshotBefore, 'V022-UI-01: 纯 UI 遮罩严禁修改任何 MVU statData');
    const wb224After = (await envSp.HOST.getWorldbook('KinderSurprise')).find(e => e.id === 224);
    assert.equal(wb224After.content, verbatim0224, 'V022-UI-01: 纯 UI 遮罩严禁篡改世界书 0224 原文');

    // Unlock in Ch3 -> full content renders unmasked!
    const ch3Stat = structuredClone(statAfterMask);
    ch3Stat.世界.章节号 = 3;
    await envSp.HOST.Mvu.replaceMvuData({ stat_data: ch3Stat }, { type: 'message', message_id: 0 });
    assert.equal(api.isCharacterSpoilerMasked('SP-CHAR-CINDERELLA-001'), false, 'V022-UI-01: 推进至第 3 章后灰姑娘应自动解除折叠区遮罩');
    api.hydrateStatusBar(statusRoot);
    const unlockedCombined = [
      statusRoot.querySelector('[data-field="roleAbilities"]').textContent,
      statusRoot.querySelector('[data-field="roleGearList"]').textContent,
      statusRoot.querySelector('[data-field="roleRelationships"]').textContent,
    ].join('\n');
    assert.ok(unlockedCombined.includes('石中流火之谜'), 'V022-UI-01: 解锁后应完整展示「石中流火之谜」');
    assert.ok(unlockedCombined.includes('红蔷薇'), 'V022-UI-01: 解锁后应完整展示「红蔷薇」关系线索');
    assert.equal(envSp.document._innerHtmlWriteCount, 0);
  } finally {
    envSp.HOST.__KS_CONSOLE__?.destroy?.();
    envSp.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Part 2: V022-UI-01 on real verbatim 0346 Rose (Eminence Mainline Ch2 vs Free Mode)
  //         + V022-UI-02 parseQuickOptions CoT & Backtick Filter (咩咩预设 fixture -> exact 4 options!)
  // --------------------------------------------------------------------------
  const eisCh2Stat = buildInitialStatData();
  eisCh2Stat.世界 = {
    作品ID: 'eminence-in-shadow',
    大版本: '想要成为影之实力者！',
    小版本: '想要成为影之实力者！ / 正篇 V1–V6',
    章节号: 2,
    章节名: '第1卷 · 米德加尔魔剑士学园篇',
    地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
    时间点: '入学第1年-春季 08:30',
    模式: '主线',
  };
  eisCh2Stat.角色状态 = {
    'EIS-CHAR-ROSE-001': makeRoleStub({
      显示名: '萝丝·奥里亚纳',
      代号: '学园学生会长',
      当前形态: '萝丝·奥里亚纳',
      可用形态: ['萝丝·奥里亚纳'],
      多形态支持: true,
      初始装备已载入: false,
      已知信息: { wbProId: '346', wbLiteId: '347' },
    }),
  };

  // Real 咩咩预设-style AI message with CoT tags (<story_driver>, <lore_search>, <parallel_line_drive>, <thinking>),
  // fenced code block, and inline backticked `<ks_options>` citations BEFORE the single real 4-option block!
  const miemiePresetMessage = [
    '<story_driver>',
    '本轮推进检查：注意文末按协议输出 `<ks_options>` 供玩家选择，不要遗漏。',
    '内部草稿模拟（严禁当成正式选项抽出）：',
    '<ks_options>',
    '1. 假草稿选项A：内部CoT推演草稿',
    '2. 假草稿选项B：绝不能拼入快捷抽屉',
    '</ks_options>',
    '</story_driver>',
    '<lore_search>',
    '检索到世界书条款提及 `<ks_options>` 规范与示例：',
    '<ks_options>',
    '1. 假检索选项C：世界书引用示例',
    '</ks_options>',
    '</lore_search>',
    '<parallel_line_drive>',
    '后台暗线推进：暂不触发。',
    '</parallel_line_drive>',
    '<thinking>',
    '检查输出清单：正文 -> `<ks_options>` -> `<UpdateVariable>`。',
    '</thinking>',
    '```xml',
    '<ks_options>',
    '1. 假代码块选项D：Markdown示例',
    '</ks_options>',
    '```',
    '正午的微风吹过米德加尔学园演武场（正文里偶发提及 `<ks_options>` 格式字样也不应干扰）。',
    '<ks_options>',
    '1. 与萝丝会长约定放学后切磋细剑术',
    '2. 前往学园图书塔查阅奥里亚纳王国文献',
    '3. 去四越商会分店打听最新巧克力上架消息',
    '4. 打开四越讯网查看今日悬赏委托',
    '</ks_options>',
    '<UpdateVariable>[{"op":"replace","path":"/世界/时间点","value":"入学第1年-春季 12:30"}]</UpdateVariable>',
  ].join('\n');

  const envEis = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: eisCh2Stat },
    chat: [
      {
        name: 'KinderSurprise',
        is_user: false,
        mes: miemiePresetMessage,
        variables: [{ stat_data: structuredClone(eisCh2Stat) }],
        swipe_id: 0,
      },
    ],
  });
  try {
    mountHtml(envEis.document.body, STATUS_SHELL_HTML);
    envEis.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envEis);
    await flushMicrotasks(10);
    const api = envEis.HOST.__KS_CONSOLE__;
    await api.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);

    const roseStatSnapshot = JSON.stringify(envEis.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(api.isCharacterSpoilerMasked('EIS-CHAR-ROSE-001'), true, 'V022-UI-01: 影实 Ch2 主线萝丝必须触发折叠区剧透遮罩');

    const statusRoot = envEis.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EIS-CHAR-ROSE-001"]').click();

    assert.equal(statusRoot.querySelector('[data-field="roleOutfit"]'), null, 'v0.4.2 方案 A: 旧重复通栏 [data-field="roleOutfit"] 必须彻底移除');
    const roseBelowFold = [
      statusRoot.querySelector('[data-field="roleExtensions"]').textContent,
      statusRoot.querySelector('[data-field="roleAppearance"]').textContent,
      statusRoot.querySelector('[data-field="roleOutfitGrid"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitTop"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitBottom"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitAccessory"]')?.textContent || '',
      statusRoot.querySelector('[data-field="roleAbilities"]').textContent,
      statusRoot.querySelector('[data-field="roleGearList"]').textContent,
      statusRoot.querySelector('[data-field="roleRelationships"]').textContent,
    ].join('\n');

    assert.ok(roseBelowFold.includes('米德加尔') || roseBelowFold.includes('王室细身刺剑'), 'V022-UI-01: 萝丝前期学园公开信息应正常显示');
    for (const forbidden of ['666态', '编号666', '后期流亡', '入庭后', '559', '664号']) {
      assert.equal(roseBelowFold.includes(forbidden), false, `V022-UI-01: 影实 Ch2 主线萝丝折叠区严禁泄露剧透词「${forbidden}」`);
    }
    assert.ok(statusRoot.querySelectorAll('.ks-tag-locked[data-ks-spoiler-masked="1"]').length >= 1, 'V022-UI-01: 萝丝被遮罩区应渲染「随剧情推进解锁」徽章');
    assert.equal(JSON.stringify(envEis.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data), roseStatSnapshot, 'V022-UI-01: 萝丝纯 UI 遮罩严禁修改 MVU statData');
    const wb346After = (await envEis.HOST.getWorldbook('KinderSurprise')).find(e => e.id === 346);
    assert.equal(wb346After.content, verbatim0346, 'V022-UI-01: 纯 UI 遮罩严禁篡改世界书 0346 原文');

    // Free Mode disables masking and reveals full Rose profile!
    const freeStat = envEis.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    freeStat.控制.自由模式 = true;
    freeStat.世界.模式 = '自由模式';
    await envEis.HOST.Mvu.replaceMvuData({ stat_data: freeStat }, { type: 'message', message_id: 0 });
    assert.equal(api.isCharacterSpoilerMasked('EIS-CHAR-ROSE-001'), false, 'V022-UI-01: 自由模式下应解除萝丝折叠区遮罩');
    api.hydrateStatusBar(statusRoot);
    const roseFreeText = [
      statusRoot.querySelector('[data-field="roleOutfitGrid"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitTop"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitBottom"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitAccessory"]')?.textContent || '',
      statusRoot.querySelector('[data-field="roleRelationships"]').textContent,
    ].join('\n');
    assert.ok(roseFreeText.includes('666态') || roseFreeText.includes('664号'), 'V022-UI-01: 自由模式下应完整展示萝丝全量档案');

    // V022-UI-02: parseQuickOptions & getLatestQuickOptions extract EXACTLY 4 real options (NEVER 8!)
    const directParsed = [...api.parseQuickOptions(miemiePresetMessage)];
    const latestParsed = [...api.getLatestQuickOptions()];
    const expectedFour = [
      '与萝丝会长约定放学后切磋细剑术',
      '前往学园图书塔查阅奥里亚纳王国文献',
      '去四越商会分店打听最新巧克力上架消息',
      '打开四越讯网查看今日悬赏委托',
    ];
    assert.deepEqual(directParsed, expectedFour, 'V022-UI-02: parseQuickOptions 必须过滤全部 CoT/代码块/反引号引用，仅提取真实 4 条选项');
    assert.deepEqual(latestParsed, expectedFour, 'V022-UI-02: getLatestQuickOptions 必须返回精确 4 条选项（绝不能膨胀为 8 条）');

    // Linear-time ReDoS safety on 12,000-char adversarial CoT + nested tags payload
    const adversarialCot = '<story_driver>' + '`<ks_options>` '.repeat(400) + '</story_driver>'
      + '<ks_options>'.repeat(200) + 'a'.repeat(4000)
      + '<ks_options>\n1. 线性时间真实选项一\n2. 线性时间真实选项二\n</ks_options>';
    const t0 = performance.now();
    const advOut = [...api.parseQuickOptions(adversarialCot)];
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 50, `V022-UI-02: parseQuickOptions 对抗输入耗时 ${elapsed.toFixed(2)}ms 不得超过 50ms`);
    assert.deepEqual(advOut, ['线性时间真实选项一', '线性时间真实选项二']);

    assert.equal(envEis.document._innerHtmlWriteCount, 0);
  } finally {
    envEis.HOST.__KS_CONSOLE__?.destroy?.();
    envEis.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.7 Round 2 Shift-Left 回归): V023-UI-02/03/04/05/07 与 V023-AI-01 弹窗防剧透、关闭按钮防换行、能力去重、Markdown 剥离、萝丝后期关系遮罩与本世界置顶排序', async () => {
  // 1. V023-UI-03: Static CSS guard preventing modal header 「关闭」 button vertical wrapping on 390px/360px
  assert.ok(
    /\.ks-modal-header\s+\.ks-btn\s*\{[^}]*white-space\s*:\s*nowrap[^}]*flex-shrink\s*:\s*0/is.test(CONSOLE_SOURCE)
      || /\.ks-modal-header\s+\.ks-btn\s*\{[^}]*flex-shrink\s*:\s*0[^}]*white-space\s*:\s*nowrap/is.test(CONSOLE_SOURCE),
    'V023-UI-03: .ks-modal-header .ks-btn 必须声明 white-space:nowrap 与 flex-shrink:0 防止移动端关闭按钮竖向换行',
  );
  assert.ok(
    /\.ks-modal-titles\s*\{[^}]*min-width\s*:\s*0[^}]*flex\s*:\s*1\s+1\s+auto/is.test(CONSOLE_SOURCE),
    'V023-UI-03: .ks-modal-titles 必须声明 min-width:0 与 flex:1 1 auto 防止挤占关闭按钮',
  );

  // 2. V023-UI-02 (masking in BOTH openWorldbookConsole & openVisualsConsole) + V023-UI-07 (active-world-first sorting) + V023-UI-04 (ability dedupe)
  // Intentionally place inactive EIS entries BEFORE active SP entries so active-world-first sorting is genuinely proven!
  const mixedWbEntries = buildStage2WorldbookEntries().sort((a, b) => b.id - a.id);
  const spCh2Stat = buildInitialStatData();
  spCh2Stat.世界.章节号 = 2;
  spCh2Stat.世界.章节名 = '第一章 焚尽灰姑娘';
  spCh2Stat.能力.能力条目 = {
    微尘痕迹辨析: {
      说明: '通过鞋底灰尘与墨渍反推来访者近三小时行踪',
      现实作用: '通过鞋底灰尘与墨渍反推来访者近三小时行踪',
      使用条件: '',
      当前损耗: '',
    },
  };

  const envSp = createMockHost({
    worldbookEntries: mixedWbEntries,
    initialMvuData: { stat_data: spCh2Stat },
  });
  try {
    mountHtml(envSp.document.body, STATUS_SHELL_HTML);
    envSp.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envSp);
    await flushMicrotasks(10);
    const api = envSp.HOST.__KS_CONSOLE__;
    assert.equal(typeof api.resolveConsoleMaskedDisplayName, 'function');

    // (a) V023-UI-02 + V023-UI-07 in openWorldbookConsole (SP Ch2 Mainline)
    api.openWorldbookConsole();
    await flushMicrotasks(8);
    const wbOverlay = envSp.document.querySelector('.ks-overlay');
    const cindWbRow = wbOverlay?.querySelector('.ks-wb-row[data-ks-wb-char="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindWbRow, '世界书控制台应渲染厄什栗角色配对行');
    assert.ok(cindWbRow.textContent.includes('厄什栗'), 'V023-UI-02: 世界书控制台在白银 Ch2 主线必须显示防剧透名「厄什栗」');
    assert.equal(cindWbRow.textContent.includes('灰姑娘'), false, 'V023-UI-02: 世界书控制台角色行在白银 Ch2 主线严禁泄露「灰姑娘」');
    assert.equal(cindWbRow.textContent.includes('SP-CHAR-CINDERELLA-001'), false, 'V023-UI-02: 世界书控制台角色行在白银 Ch2 主线严禁泄露剧透 ID');
    assert.ok(cindWbRow.textContent.includes('角色档案'), 'V023-UI-02: 被遮罩角色副标应替换为中性「角色档案」');
    const wbModalWithoutChTitle = (wbOverlay?.textContent || '').replaceAll('焚尽灰姑娘', '');
    assert.equal(wbModalWithoutChTitle.includes('灰姑娘'), false, 'V023-UI-02: 世界书控制台除章节名「焚尽灰姑娘」外严禁泄露「灰姑娘」');
    assert.equal(wbModalWithoutChTitle.includes('SP-CHAR-CINDERELLA-001'), false, 'V023-UI-02: 世界书控制台全文严禁泄露剧透 ID SP-CHAR-CINDERELLA-001');

    const wbCharRows = wbOverlay.querySelectorAll('.ks-wb-row[data-ks-wb-char]');
    assert.ok(wbCharRows.length >= 6, '世界书控制台应渲染双世界角色配对行');
    let seenInactiveWorld = false;
    let activeRowCount = 0;
    let inactiveRowCount = 0;
    for (const row of wbCharRows) {
      const cid = row.getAttribute('data-ks-wb-char') || '';
      if (cid.startsWith('SP-CHAR-')) {
        activeRowCount++;
        assert.equal(seenInactiveWorld, false, `V023-UI-07: 本世界角色「${cid}」必须排在所有非当前世界角色之前`);
      } else if (cid.startsWith('EIS-CHAR-')) {
        inactiveRowCount++;
        seenInactiveWorld = true;
      }
    }
    assert.ok(activeRowCount >= 3 && inactiveRowCount >= 3, '应同时验证本世界与异世界角色排序');
    api.closeOverlay();

    // (b) V023-UI-02 + V023-UI-07 in openVisualsConsole (SP Ch2 Mainline)
    api.openVisualsConsole();
    await flushMicrotasks(6);
    const visualsOverlay = envSp.document.querySelector('.ks-overlay');
    const cindVisualRow = visualsOverlay?.querySelector('[data-ks-visual-char="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindVisualRow, '立绘管理弹窗应渲染厄什栗配置行');
    assert.ok(cindVisualRow.textContent.includes('厄什栗'), 'V023-UI-02: 立绘管理弹窗必须显示「厄什栗」');
    assert.equal(cindVisualRow.textContent.includes('灰姑娘'), false, 'V023-UI-02: 立绘管理弹窗在白银 Ch2 主线严禁泄露「灰姑娘」');

    const visualCharIds = visualsOverlay.querySelectorAll('[data-ks-visual-char]').map(n => n.getAttribute('data-ks-visual-char'));
    let seenEisVisual = false;
    for (const cid of visualCharIds) {
      if (cid.startsWith('SP-CHAR-')) {
        assert.equal(seenEisVisual, false, `V023-UI-07: 立绘管理弹窗中本世界角色 ${cid} 必须排在异世界角色之前`);
      } else if (cid.startsWith('EIS-CHAR-')) {
        seenEisVisual = true;
      }
    }
    api.closeOverlay();

    // (c) Unlock in Free Mode -> BOTH openWorldbookConsole & openVisualsConsole reveal 「灰姑娘」!
    const freeSp = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    freeSp.控制.自由模式 = true;
    freeSp.世界.模式 = '自由模式';
    await envSp.HOST.Mvu.replaceMvuData({ stat_data: freeSp }, { type: 'message', message_id: 0 });

    api.openWorldbookConsole();
    await flushMicrotasks(8);
    const wbFreeText = envSp.document.querySelector('.ks-overlay')?.textContent || '';
    assert.ok(wbFreeText.includes('灰姑娘') && wbFreeText.includes('SP-CHAR-CINDERELLA-001'), 'V023-UI-02: 自由模式下世界书控制台应恢复完整显示「灰姑娘」与原 ID');
    api.closeOverlay();

    api.openVisualsConsole();
    await flushMicrotasks(6);
    const cindVisualFree = envSp.document.querySelector('[data-ks-visual-char="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindVisualFree?.textContent.includes('灰姑娘'), 'V023-UI-02: 自由模式下立绘管理弹窗应恢复显示「灰姑娘」');
    api.closeOverlay();

    // (d) V023-UI-04: Deduplicate identical abData.现实作用 === abData.说明 in Status Bar abilities!
    const statusRoot = envSp.document.querySelector('.ks-status-root[data-ks-status="1"]');
    const roleStat = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    roleStat.角色状态['SP-CHAR-KABOOM-001'].能力 = {
      极锥故障听诊: {
        说明: '敲击管壁即可辨别气压阀卡滞位置',
        现实作用: '敲击管壁即可辨别气压阀卡滞位置',
      },
    };
    await envSp.HOST.Mvu.replaceMvuData({ stat_data: roleStat }, { type: 'message', message_id: 0 });
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-KABOOM-001"]').click();
    const roleAbText = statusRoot.querySelector('[data-field="roleAbilities"]')?.textContent || '';
    const dupPhrase = '敲击管壁即可辨别气压阀卡滞位置';
    assert.ok(roleAbText.includes(dupPhrase), 'V023-UI-04: 应渲染测试能力说明文本');
    assert.equal(roleAbText.split(dupPhrase).length - 1, 1, 'V023-UI-04: 相同文本的「说明」与「现实作用」严禁重复拼接显示两次');
    assert.equal(roleAbText.includes(`${dupPhrase} · ${dupPhrase}`), false, 'V023-UI-04: 严禁出现「说明 · 相同现实作用」重复串');
    assert.equal(envSp.document._innerHtmlWriteCount, 0);
  } finally {
    envSp.HOST.__KS_CONSOLE__?.destroy?.();
    envSp.cleanupAllTimers();
  }

  // 3. V023-UI-05 (strip literal ** on display) + V023-AI-01 (mask Rose Ch2 late-arc relations to 随剧情推进解锁, 0346 unmutated)
  const verbatim0346 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'eminence-in-shadow', 'characters', '0346_id346_EIS-CHAR-ROSE-001_萝丝·奥里亚纳_详.md'),
    'utf8',
  );
  assert.ok(verbatim0346.includes('**完全未将希德与暗影串联为同一人**'), '前置条件：真实 0346 原文含 Markdown 加粗标记 **');
  assert.ok(verbatim0346.includes('赐予新生与力量、拯救王国的至高救赎者'), '前置条件：真实 0346 原文含后期暗影救赎关系');

  const eisCh2Stat = buildInitialStatData();
  eisCh2Stat.世界 = {
    作品ID: 'eminence-in-shadow',
    大版本: '想要成为影之实力者！',
    小版本: '想要成为影之实力者！ / 正篇 V1–V6',
    章节号: 2,
    章节名: '第1卷 · 米德加尔魔剑士学园篇',
    地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
    时间点: '入学第1年-春季 08:30',
    模式: '主线',
  };
  eisCh2Stat.角色状态 = {
    'EIS-CHAR-ROSE-001': makeRoleStub({
      显示名: '萝丝·奥里亚纳',
      代号: '学园学生会长',
      当前形态: '萝丝·奥里亚纳',
      可用形态: ['萝丝·奥里亚纳'],
      多形态支持: true,
      初始装备已载入: true,
      已知信息: { wbProId: '346', wbLiteId: '347' },
    }),
  };

  const envRose = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: eisCh2Stat },
  });
  try {
    mountHtml(envRose.document.body, STATUS_SHELL_HTML);
    envRose.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envRose);
    await flushMicrotasks(10);
    const api = envRose.HOST.__KS_CONSOLE__;

    const statusRoot = envRose.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EIS-CHAR-ROSE-001"]').click();

    const relBox = statusRoot.querySelector('[data-field="roleRelationships"]');
    const relText = relBox?.textContent || '';
    assert.equal(relText.includes('**'), false, 'V023-UI-05: 渲染后的关系线索文本严禁出现裸露的 Markdown ** 加粗符号');
    for (const spoilerToken of ['赐予新生', '拯救王国', '至高救赎者', '暗影大人', '宗教般的感恩', '截至第6卷']) {
      assert.equal(relText.includes(spoilerToken), false, `V023-AI-01: 影实 Ch2 萝丝人际关系线索严禁泄露后期剧透「${spoilerToken}」`);
    }
    const maskedBadges = relBox.querySelectorAll('.ks-tag-locked[data-ks-spoiler-masked="1"]');
    assert.ok(maskedBadges.length >= 1 && maskedBadges.some(b => b.textContent.includes('随剧情推进解锁')), 'V023-AI-01: 萝丝后期关系线索必须遮罩为「随剧情推进解锁」');

    // Even in Free Mode (unmasked), literal ** must STILL be stripped cleanly on display while 0346 stays 100% untouched!
    const freeRose = envRose.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    freeRose.控制.自由模式 = true;
    freeRose.世界.模式 = '自由模式';
    await envRose.HOST.Mvu.replaceMvuData({ stat_data: freeRose }, { type: 'message', message_id: 0 });
    api.hydrateStatusBar(statusRoot);
    const relFreeText = statusRoot.querySelector('[data-field="roleRelationships"]')?.textContent || '';
    assert.equal(relFreeText.includes('**'), false, 'V023-UI-05: 自由模式展示完整文本时同样必须剥离裸 Markdown ** 标记');
    assert.ok(relFreeText.includes('完全未将希德与暗影串联为同一人'), 'V023-UI-05: 剥离 ** 后正文语义必须完整保留');

    const wb346After = (await envRose.HOST.getWorldbook('KinderSurprise')).find(e => e.id === 346);
    assert.equal(wb346After.content, verbatim0346, 'V023-UI-05/V023-AI-01: 纯展示层处理严禁篡改世界书 0346 原文');
    assert.equal(envRose.document._innerHtmlWriteCount, 0);
  } finally {
    envRose.HOST.__KS_CONSOLE__?.destroy?.();
    envRose.cleanupAllTimers();
  }
});

// ============================================================================
// Stage 2.8 (v0.2.4) Console Exclusion Cascade, Pre-Lock Hide & V023R2-UI-01
// ============================================================================
test('02_ks_console.js (Stage 2.8 v0.2.4): 世界线剔除级联（世界书强关+批量跳过复活+状态栏/立绘过滤+WB标记）、0楼锁定前隐藏状态栏与 V023R2-UI-01 断句连词守卫', async () => {
  // 1. Worldline exclusion cascade across syncWorldbook, batchSetWorldbookMode, Status Bar, Visuals Console & Worldbook Console
  const wbEntries = buildStage2WorldbookEntries();
  // Start with Munin (220/221) and Cinderella (224/225) explicitly ENABLED to prove syncWorldbook forcibly turns them OFF!
  for (const e of wbEntries) {
    if ([220, 221, 224, 225, 250].includes(e.id)) e.enabled = true;
  }
  const exStat = buildInitialStatData();
  exStat.世界线.排除角色ID列表 = ['SP-CHAR-MUNIN-001'];
  exStat.世界线.排除后主线交接策略 = '平滑交棒';
  exStat.元数据.跨界嘉宾配置 = {
    'SP-CHAR-CINDERELLA-001': { excluded: true, openingName: '厄什栗', displayName: '灰姑娘' },
  };
  exStat.角色状态['SP-CHAR-MUNIN-001'] = makeRoleStub({
    显示名: '雾宁',
    代号: '乌鸦的利爪',
    当前在场: true,
    已知信息: { wbProId: '220', wbLiteId: '221' },
  });

  const envEx = createMockHost({
    worldbookEntries: wbEntries,
    initialMvuData: { stat_data: exStat },
  });
  try {
    mountHtml(envEx.document.body, STATUS_SHELL_HTML);
    envEx.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envEx);
    await flushMicrotasks(10);
    const api = envEx.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.getExcludedCharacterIds, 'function');

    const excluded = [...api.getExcludedCharacterIds()];
    assert.ok(excluded.includes('SP-CHAR-MUNIN-001'), 'getExcludedCharacterIds 应包含 世界线.排除角色ID列表 中的雾宁');
    assert.ok(excluded.includes('SP-CHAR-CINDERELLA-001'), 'getExcludedCharacterIds 应包含 跨界嘉宾配置[*].excluded 中的灰姑娘');

    // (a) syncWorldbook() forcibly disables BOTH wbProId & wbLiteId for every excluded ID!
    await api.syncWorldbook({ force: true });
    const wbAfterSync = Object.fromEntries((await envEx.HOST.getWorldbook('KinderSurprise')).map(e => [e.id, e]));
    assert.equal(wbAfterSync[220].enabled, false, 'syncWorldbook 必须强关已剔除角色雾宁详版(220)');
    assert.equal(wbAfterSync[221].enabled, false, 'syncWorldbook 必须强关已剔除角色雾宁略版(221)');
    assert.equal(wbAfterSync[224].enabled, false, 'syncWorldbook 必须强关已剔除角色灰姑娘详版(224)');
    assert.equal(wbAfterSync[225].enabled, false, 'syncWorldbook 必须强关已剔除角色灰姑娘略版(225)');
    assert.equal(wbAfterSync[250].enabled, true, '未剔除角色咯噔队长(250)应正常保持启用');

    // (b) batchSetWorldbookMode('detail' / 'brief' / 'auto') MUST SKIP excluded IDs and NEVER resurrect them!
    for (const mode of ['detail', 'brief', 'auto']) {
      const bRes = await api.batchSetWorldbookMode(mode);
      assert.equal(bRes.ok, true);
      assert.equal(bRes.affectedCharIds.includes('SP-CHAR-MUNIN-001'), false, `batchSetWorldbookMode(${mode}) 严禁纳入已剔除角色雾宁`);
      assert.equal(bRes.affectedCharIds.includes('SP-CHAR-CINDERELLA-001'), false, `batchSetWorldbookMode(${mode}) 严禁纳入已剔除角色灰姑娘`);
      const wbNow = Object.fromEntries((await envEx.HOST.getWorldbook('KinderSurprise')).map(e => [e.id, e]));
      assert.equal(wbNow[220].enabled, false, `batchSetWorldbookMode(${mode}) 严禁复活雾宁(220)`);
      assert.equal(wbNow[221].enabled, false, `batchSetWorldbookMode(${mode}) 严禁复活雾宁(221)`);
      assert.equal(wbNow[224].enabled, false, `batchSetWorldbookMode(${mode}) 严禁复活灰姑娘(224)`);
      assert.equal(wbNow[225].enabled, false, `batchSetWorldbookMode(${mode}) 严禁复活灰姑娘(225)`);
    }

    // (c) Status Bar role rail omits excluded IDs
    const statusRoot = envEx.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]'), null, '状态栏角色导览栏严禁渲染已剔除角色雾宁');
    assert.equal(statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]'), null, '状态栏角色导览栏严禁渲染已剔除角色灰姑娘');
    assert.ok(statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-KABOOM-001"]'), '状态栏应正常保留未剔除角色咯噔队长');

    // (d) openVisualsConsole() omits excluded IDs
    api.openVisualsConsole();
    await flushMicrotasks(6);
    assert.equal(envEx.document.querySelector('[data-ks-visual-char="SP-CHAR-MUNIN-001"]'), null, '立绘管理弹窗必须过滤已剔除角色雾宁');
    assert.equal(envEx.document.querySelector('[data-ks-visual-char="SP-CHAR-CINDERELLA-001"]'), null, '立绘管理弹窗必须过滤已剔除角色灰姑娘');
    assert.ok(envEx.document.querySelector('[data-ks-visual-char="SP-CHAR-KABOOM-001"]'), '立绘管理弹窗应保留未剔除角色咯噔队长');
    api.closeOverlay();

    // (e) openWorldbookConsole() marks excluded characters with 「已剔除出世界线」 badge
    api.openWorldbookConsole();
    await flushMicrotasks(8);
    const muninWbRow = envEx.document.querySelector('.ks-wb-row[data-ks-wb-char="SP-CHAR-MUNIN-001"]');
    assert.ok(muninWbRow, '世界书控制台应展示已剔除角色行以便手动审阅');
    assert.ok(
      muninWbRow.querySelector('.ks-tag-excluded, [data-ks-wb-excluded-badge="1"]')
        && muninWbRow.textContent.includes('已剔除出世界线'),
      '世界书控制台必须给已剔除角色打上「已剔除出世界线」徽标',
    );
    api.closeOverlay();
    assert.equal(envEx.document._innerHtmlWriteCount, 0);
  } finally {
    envEx.HOST.__KS_CONSOLE__?.destroy?.();
    envEx.cleanupAllTimers();
  }

  // 2. Pre-lock Floor-0 Placeholder Status Bar hidden while unlocked #ks-opening-root is mounted, revealed on ks:opening-locked!
  const preLockStat = buildInitialStatData();
  preLockStat.元数据.身份锁定 = false;
  const envPre = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: preLockStat },
  });
  try {
    const floor0Mes = envPre.document.createElement('div');
    floor0Mes.className = 'mes';
    floor0Mes.setAttribute('mesid', '0');
    const openingRoot = envPre.document.createElement('div');
    openingRoot.id = 'ks-opening-root';
    floor0Mes.appendChild(openingRoot);
    mountHtml(floor0Mes, STATUS_SHELL_HTML);
    envPre.document.body.appendChild(floor0Mes);
    envPre.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envPre);
    await flushMicrotasks(8);

    const floor0Status = floor0Mes.querySelector('.ks-status-root[data-ks-status="1"]');
    assert.ok(floor0Status);
    assert.equal(floor0Status.hidden, true, '开局锁定前 0 楼占位状态栏必须 hidden === true');
    assert.equal(floor0Status.style.display, 'none', '开局锁定前 0 楼占位状态栏必须 display: none');
    assert.equal(floor0Status.getAttribute('data-ks-prelock-hidden'), '1', '应打上 data-ks-prelock-hidden="1" 标记');

    // Lock opening & dispatch ks:opening-locked -> status bar immediately reveals & hydrates!
    const lockedStat = envPre.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    lockedStat.元数据.身份锁定 = true;
    await envPre.HOST.Mvu.replaceMvuData({ stat_data: lockedStat }, { type: 'message', message_id: 0 });
    openingRoot.classList.add('is-locked');
    envPre.HOST.dispatchEvent(new envPre.HOST.CustomEvent('ks:opening-locked', { detail: { locked: true } }));
    await flushMicrotasks(8);

    assert.equal(floor0Status.hidden, false, 'ks:opening-locked 后 0 楼状态栏必须自动恢复可见');
    assert.notEqual(floor0Status.style.display, 'none');
    assert.equal(floor0Status.getAttribute('data-ks-prelock-hidden'), null, '恢复可见后应移除 data-ks-prelock-hidden 属性');
    assert.equal(floor0Status.querySelector('[data-field="playerName"]').textContent, '艾琳', '恢复后应立即水合真实主角姓名');
    assert.equal(envPre.document._innerHtmlWriteCount, 0);
  } finally {
    envPre.HOST.__KS_CONSOLE__?.destroy?.();
    envPre.cleanupAllTimers();
  }

  // 3. V023R2-UI-01: Rose Ch2 relationship masking has ZERO dangling leading conjunctions (e.g. 「却绝不知道…」) while 0346 stays verbatim!
  const verbatim0346 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'eminence-in-shadow', 'characters', '0346_id346_EIS-CHAR-ROSE-001_萝丝·奥里亚纳_详.md'),
    'utf8',
  );
  const roseStat = buildInitialStatData();
  roseStat.世界 = {
    作品ID: 'eminence-in-shadow',
    大版本: '想要成为影之实力者！',
    小版本: '想要成为影之实力者！ / 正篇 V1–V6',
    章节号: 2,
    章节名: '第1卷 · 米德加尔魔剑士学园篇',
    地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
    时间点: '入学第1年-春季 08:30',
    模式: '主线',
  };
  roseStat.角色状态 = {
    'EIS-CHAR-ROSE-001': makeRoleStub({
      显示名: '萝丝·奥里亚纳',
      代号: '学园学生会长',
      当前形态: '萝丝·奥里亚纳',
      可用形态: ['萝丝·奥里亚纳'],
      多形态支持: true,
      初始装备已载入: true,
      已知信息: { wbProId: '346', wbLiteId: '347' },
    }),
  };
  const envRose = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: roseStat },
  });
  try {
    mountHtml(envRose.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envRose);
    await flushMicrotasks(10);
    const api = envRose.HOST.__KS_CONSOLE__;
    const statusRoot = envRose.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EIS-CHAR-ROSE-001"]').click();

    const relBox = statusRoot.querySelector('[data-field="roleRelationships"]');
    const relDescs = relBox.querySelectorAll('.ks-list-row-desc').map(n => n.textContent.trim());
    assert.equal(relBox.textContent.includes('却绝不知道'), false, 'V023R2-UI-01: 影实 Ch2 萝丝关系遮罩严禁残留断句残片「却绝不知道」');
    for (const desc of relDescs) {
      assert.equal(
        /^[，,、；;：:\s]*(?:却|但|但是|然而|不过|并且|而且|且)[，,、\s]*/.test(desc),
        false,
        `V023R2-UI-01: 关系线索展示句不得以悬空连词开头：「${desc}」`,
      );
    }
    assert.ok(relBox.querySelectorAll('.ks-tag-locked[data-ks-spoiler-masked="1"]').length >= 1, '被遮罩的后期关系应显示「随剧情推进解锁」');
    const wb346After = (await envRose.HOST.getWorldbook('KinderSurprise')).find(e => e.id === 346);
    assert.equal(wb346After.content, verbatim0346, 'V023R2-UI-01: 世界书 0346 原文必须 100% 未被修改');
  } finally {
    envRose.HOST.__KS_CONSOLE__?.destroy?.();
    envRose.cleanupAllTimers();
  }
});

// ============================================================================
// Stage 2.9 (v0.2.5) Tasks 1, 2 & 3 — Multi-Floor Role Switch P0 Fix,
// Clear Role/Player Portraits + Lightbox + Visuals, World-Adaptive Status Bar
// ============================================================================
test('02_ks_console.js (Stage 2.9 v0.2.5 Task 1 P0): 多楼层角色切换防回弹、独立 per-root 状态、原地复用导览栏(scrollLeft 保留)与 MutationObserver 零自激', async () => {
  const floor0Stat = buildInitialStatData();
  floor0Stat.世界.章节号 = 2;
  floor0Stat.世界.章节名 = '第一章 焚尽灰姑娘';
  floor0Stat.角色状态 = {
    'SP-CHAR-CINDERELLA-001': makeRoleStub({
      显示名: '灰姑娘',
      代号: '数探事务所文书助手',
      当前形态: '厄什栗',
      可用形态: ['厄什栗'],
      当前在场: true,
      初始装备已载入: true,
      好感度: 40,
      已知信息: { wbProId: '224', wbLiteId: '225' },
    }),
    'SP-CHAR-ALF-001': makeRoleStub({
      显示名: '阿芙',
      代号: '第49号女仆',
      当前在场: true,
      初始装备已载入: true,
      好感度: 30,
      已知信息: {},
    }),
  };

  const floor2Stat = structuredClone(floor0Stat);
  floor2Stat.角色状态['SP-CHAR-FASSO-001'] = makeRoleStub({
    显示名: '法索',
    代号: '莫格街街角医师',
    性别: '男',
    当前在场: true,
    初始装备已载入: true,
    好感度: 22,
    已知信息: {},
  });
  floor2Stat.角色状态['SP-CHAR-LAUREN-001'] = makeRoleStub({
    显示名: '劳伦',
    代号: '环河警局警长',
    性别: '男',
    当前在场: true,
    初始装备已载入: true,
    好感度: 18,
    已知信息: {},
  });

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(floor2Stat) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '0楼开局', variables: [{ stat_data: structuredClone(floor0Stat) }], swipe_id: 0 },
      { name: '侦探', is_user: true, mes: '1楼用户行动', variables: [{ stat_data: structuredClone(floor0Stat) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: '2楼最新回复', variables: [{ stat_data: structuredClone(floor2Stat) }], swipe_id: 0 },
    ],
  });

  try {
    for (const mesId of ['0', '2']) {
      const mesEl = env.document.createElement('div');
      mesEl.className = 'mes';
      mesEl.setAttribute('mesid', mesId);
      mountHtml(mesEl, STATUS_SHELL_HTML);
      env.document.body.appendChild(mesEl);
    }
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');

    const roots = env.document.querySelectorAll('.ks-status-root[data-ks-status="1"]');
    assert.equal(roots.length, 2);
    const root0 = roots[0];
    const root2 = roots[1];
    api.refreshStatusBars();

    root0.querySelector('[data-ks-tab="roles"]').click();
    root2.querySelector('[data-ks-tab="roles"]').click();

    const rail2 = root2.querySelector('[data-field="relationRail"]');
    assert.ok(rail2, '2楼状态栏应渲染角色导览栏');
    const rail2BtnsBefore = rail2.querySelectorAll('.ks-rail-item');
    assert.equal(rail2BtnsBefore.length, 4, '2楼应渲染全部 4 名角色按钮');
    rail2.scrollLeft = 84;

    // Rapidly click through all 4 roles on Floor 2, landing on SP-CHAR-FASSO-001
    for (const rid of ['SP-CHAR-ALF-001', 'SP-CHAR-FASSO-001', 'SP-CHAR-LAUREN-001', 'SP-CHAR-FASSO-001']) {
      const btn = root2.querySelector(`.ks-rail-item[data-ks-role-id="${rid}"]`);
      assert.ok(btn, `2楼应存在角色切换按钮 ${rid}`);
      btn.click();
      assert.equal(root2.getAttribute('data-ks-selected-role'), rid, `点击 ${rid} 后 2楼 data-ks-selected-role 必须立刻切换`);
    }

    // Trigger a FULL multi-floor refreshStatusBars() (traversing Floor 0 -> Floor 2!)
    api.refreshStatusBars();
    assert.equal(
      root2.getAttribute('data-ks-selected-role'),
      'SP-CHAR-FASSO-001',
      'Task 1 P0: 全量 refreshStatusBars() 遍历 0 楼后绝不能将 2 楼选中角色回弹覆盖！',
    );
    assert.ok(root2.querySelector('[data-field="name"]').textContent.includes('法索'), '2楼详情区必须保持在「法索」');
    assert.equal(root0.getAttribute('data-ks-selected-role'), 'SP-CHAR-CINDERELLA-001', '0楼必须独立保留自身选中的角色');

    // Click SP-CHAR-ALF-001 on Floor 0 -> Floor 0 switches independently without disturbing Floor 2!
    root0.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-ALF-001"]').click();
    api.refreshStatusBars();
    assert.equal(root0.getAttribute('data-ks-selected-role'), 'SP-CHAR-ALF-001', '0楼点击阿芙应独立切到阿芙');
    assert.equal(root2.getAttribute('data-ks-selected-role'), 'SP-CHAR-FASSO-001', '0楼切换角色后 2楼仍必须牢牢锁在「法索」');

    // Differential in-place .ks-rail-item reuse & scrollLeft preservation!
    const rail2BtnsAfter = rail2.querySelectorAll('.ks-rail-item');
    assert.equal(rail2BtnsAfter.length, 4);
    for (let i = 0; i < 4; i++) {
      assert.equal(rail2BtnsAfter[i], rail2BtnsBefore[i], `Task 1 P0: 第 ${i} 枚 .ks-rail-item 节点必须原地复用，严禁 clearNode 重建`);
    }
    assert.equal(rail2.scrollLeft, 84, 'Task 1 P0: 原地复用导览栏必须原样保留 rail.scrollLeft === 84');

    // MutationObserver self-trigger guard: mutations strictly inside [data-ks-hydrated="1"] MUST schedule 0 refresh timers!
    assert.equal(root2.getAttribute('data-ks-hydrated'), '1');
    const timersBeforeInternalMut = env.spies.activeTimeouts.size;
    const dummyChip = env.document.createElement('span');
    for (const obs of env.spies.mutationObservers) {
      obs._trigger([{ type: 'childList', target: rail2, addedNodes: [dummyChip], removedNodes: [] }]);
    }
    assert.equal(
      env.spies.activeTimeouts.size,
      timersBeforeInternalMut,
      'Task 1 P0: 已水合状态栏 [data-ks-hydrated="1"] 内部 DOM 变更绝不能自激触发 90ms 刷新循环',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.9 v0.2.5 Task 2): 清晰角色/主角立绘展框、扮演雾宁官图解析、__KS_PLAYER__ 自定义覆写导入导出清空与灯箱', async () => {
  const muninPlayStat = buildInitialStatData();
  muninPlayStat.身份.姓名 = '雾宁';
  muninPlayStat.世界线.原著主角处理模式 = '扮演原著主角';
  muninPlayStat.世界线.是否是原著主角 = true;
  muninPlayStat.世界线.扮演原著主角ID = 'SP-CHAR-MUNIN-001';

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: muninPlayStat },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(typeof api.resolvePlayerVisual, 'function', 'HOST.__KS_CONSOLE__ 必须暴露 resolvePlayerVisual()');

    // 1. Playing SP-CHAR-MUNIN-001 resolves official dual-domain Munin portrait
    const canonVis = api.resolvePlayerVisual();
    assert.equal(canonVis.source, 'canon', '扮演原著主角雾宁时 resolvePlayerVisual.source 必须为 canon');
    assert.equal(canonVis.hasPortrait, true);
    assert.equal(canonVis.isDualDomain, true);
    assert.ok(canonVis.portraitUrl.startsWith('https://pic.91qubaobao.com/i/'), `应解析到雾宁官方图床立绘：${canonVis.portraitUrl}`);

    // 2. Overview [data-field="playerPortrait"] & Roles [data-field="roleShowcasePortrait"] hydrate cleanly
    const statusRoot = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(statusRoot);
    const playerImg = statusRoot.querySelector('[data-field="playerPortrait"]');
    assert.ok(playerImg, '概览页签应包含 [data-field="playerPortrait"]');
    assert.equal(playerImg.hidden, false, '扮演雾宁时主角立绘 <img> 必须显示');
    assert.equal(playerImg.src, canonVis.portraitUrl, '概览主角立绘 src 必须与雾宁官图一致');

    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(statusRoot.querySelector('[data-field="roleShowcasePortrait"]'), null, 'Stage v0.3.2 方案 A: 角色页不得再包含冗余 [data-field="roleShowcasePortrait"]');
    assert.equal(statusRoot.querySelector('.ks-status-role-portrait-box'), null, 'Stage v0.3.2 方案 A: 角色页不得再包含 .ks-status-role-portrait-box');
    const roleAvatarImg = statusRoot.querySelector('.ks-status-avatar-frame [data-field="avatar"]');
    assert.ok(roleAvatarImg && roleAvatarImg.hidden === false, 'Stage v0.3.2 方案 A: 姓名旁 48×48 头像 [data-field="avatar"] 必须保留并显示');
    const backdropImg = statusRoot.querySelector('[data-field="portrait"]');
    assert.ok(backdropImg && backdropImg.hidden === false, 'Stage v0.3.2 方案 A: 角色页通透大背景立绘 [data-field="portrait"] 必须可见');
    const firstRoleSrc = backdropImg.src;
    assert.ok(firstRoleSrc.startsWith('https://pic.91qubaobao.com/i/'), '角色大背景立绘应加载当前角色真实双域名立绘');

    // Switch role -> full-backdrop portrait & 48x48 avatar swap immediately
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    assert.notEqual(backdropImg.src, firstRoleSrc, '切换角色后大背景立绘 [data-field="portrait"] 必须即时切换为对应角色立绘');

    // 3. Lightbox opens real Player portrait (「雾宁 · 主角立绘」) instead of blank SVG 「身份徽章」!
    const lbPlayer = api.openLightbox({ source: 'player' });
    assert.equal(lbPlayer.ok, true);
    const lbOverlay = env.document.getElementById('ks-lightbox-overlay');
    assert.ok(lbOverlay);
    assert.ok(
      lbOverlay.textContent.includes('雾宁 · 主角立绘') || lbOverlay.textContent.includes('雾宁 · 默认常服'),
      `灯箱主角项标题必须为雾宁主角/多立绘标题，实际：${lbOverlay.textContent}`,
    );
    assert.equal(lbOverlay.textContent.includes('身份徽章'), false, '有真实主角立绘时灯箱不得退化为「身份徽章」');
    const lbImg = lbOverlay.querySelector('img');
    assert.ok(
      lbImg && lbImg.src === canonVis.portraitWideUrl,
      `v0.3.7 桌面端灯箱首展应为雾宁横版 CG (${canonVis.portraitWideUrl})，实际：${lbImg?.src}`,
    );
    const lbVertBtn = lbOverlay.querySelector('[data-ks-lightbox-variant="vertical"]');
    assert.ok(lbVertBtn, '双图角色灯箱必须渲染「竖版立绘」切换胶囊');
    lbVertBtn.click();
    assert.equal(lbImg.src, canonVis.portraitUrl, '点击「竖版立绘」后灯箱 <img> 必须即时切换为雾宁竖版立绘');
    api.closeLightbox();

    // 4. Visuals Console __KS_PLAYER__ custom HTTPS override -> export/import (blocking javascript:) -> clearCustomVisualUrls reverts to Munin!
    api.openVisualsConsole();
    const playerSec = env.document.querySelector('[data-ks-visual-player-section="1"]');
    assert.ok(playerSec, '自定义立绘弹窗顶部必须渲染 [data-ks-visual-player-section="1"]');
    const playerInput = playerSec.querySelector('[data-ks-visual-player-input="1"]');
    const playerSaveBtn = playerSec.querySelector('[data-ks-visual-player-save="1"]');
    assert.ok(playerInput && playerSaveBtn);
    playerInput.value = 'https://cdn.example.com/custom-munin-hero.png';
    playerSaveBtn.click();

    const customVis = api.resolvePlayerVisual();
    assert.equal(customVis.source, 'custom', '__KS_PLAYER__ 自定义外链必须优先覆盖官图');
    assert.equal(customVis.portraitUrl, 'https://cdn.example.com/custom-munin-hero.png');

    const exported = api.exportVisualsConfig();
    assert.equal(exported.characters['__KS_PLAYER__']?.portraitUrl, 'https://cdn.example.com/custom-munin-hero.png', '导出图床配置必须包含 __KS_PLAYER__ 自定义外链');

    const badImport = api.importVisualsConfig(JSON.stringify({
      characters: { __KS_PLAYER__: { portraitUrl: 'javascript:alert(1)' } },
    }));
    assert.equal(badImport.ok, false, '导入 __KS_PLAYER__ 恶意 javascript: 协议必须被拦截');

    const goodImport = api.importVisualsConfig(JSON.stringify({
      characters: { __KS_PLAYER__: { portraitUrl: 'https://cdn.example.com/imported-player-hero.webp' } },
    }));
    assert.equal(goodImport.ok, true);
    assert.equal(api.resolvePlayerVisual().portraitUrl, 'https://cdn.example.com/imported-player-hero.webp');

    // Clear custom external URLs -> cleanly reverts to official Munin canon portrait!
    api.clearCustomVisualUrls();
    const revertedVis = api.resolvePlayerVisual();
    assert.equal(revertedVis.source, 'canon', 'clearCustomVisualUrls() 后应自动回退至雾宁官方立绘');
    assert.equal(revertedVis.portraitUrl, canonVis.portraitUrl);
    api.closeOverlay();
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 2.9/3 Task 3): 四世界状态栏自适应隐藏（bondAffinity/空白专属装配/空白特殊印记/空扩展特征）与非空即时显露', async () => {
  for (const [workId, workName, roleId, roleName] of [
    ['silver-palace', '白银之城', 'SP-CHAR-TEST-EMPTY-001', '见习文书'],
    ['eminence-in-shadow', '想要成为影之实力者！', 'EIS-CHAR-TEST-EMPTY-001', '学园学员'],
    ['arknights-endfield', '明日方舟：终末地', 'EF-CHAR-TEST-EMPTY-001', '外勤干员'],
    ['mushoku-tensei', '无职转生', 'MT-CHAR-TEST-EMPTY-001', '拉诺亚学员'],
  ]) {
    const stat = buildInitialStatData();
    stat.世界.作品ID = workId;
    stat.世界.大版本 = workName;
    stat.角色状态 = {
      [roleId]: makeRoleStub({
        显示名: roleName,
        当前在场: true,
        初始装备已载入: true,
        羁绊契合度: '不适用',
        专属装配: '',
        身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
        扩展特征: {},
      }),
    };

    const env = createMockHost({
      worldbookEntries: buildStage2WorldbookEntries(),
      initialMvuData: { stat_data: stat },
    });
    try {
      mountHtml(env.document.body, STATUS_SHELL_HTML);
      await runScriptInMockHost('src/scripts/02_ks_console.js', env);
      await flushMicrotasks(8);
      const api = env.HOST.__KS_CONSOLE__;
      const statusRoot = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
      api.hydrateStatusBar(statusRoot);
      statusRoot.querySelector('[data-ks-tab="roles"]').click();

      const bondEl = statusRoot.querySelector('[data-ks-detail="bondAffinity"]');
      const gearEl = statusRoot.querySelector('[data-ks-detail="signatureGear"]');
      const markEl = statusRoot.querySelector('[data-ks-detail="specialMark"]');
      const traitsSec = statusRoot.querySelector('[data-ks-section="extraTraits"]');
      assert.ok(bondEl && gearEl && markEl && traitsSec, `${workId}: 状态栏必须包含全部世界自适应隐藏容器`);

      assert.equal(bondEl.hidden, true, `${workId}: statusBarConfig.showBondAffinity=false 时 bondAffinity 必须隐藏`);
      assert.equal(gearEl.hidden, true, `${workId}: 空白专属装配必须自动隐藏`);
      assert.equal(markEl.hidden, true, `${workId}: 空白特殊印记必须自动隐藏`);
      assert.equal(traitsSec.hidden, true, `${workId}: 空扩展特征分区必须自动隐藏`);

      // Populate non-blank 专属装配, 特殊印记, and 扩展特征 -> immediately revealed while bondAffinity remains hidden!
      const populated = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
      populated.角色状态[roleId].专属装配 = '秘银便携怀表';
      populated.角色状态[roleId].身体资料.特殊印记 = '左腕淡银印纹';
      populated.角色状态[roleId].扩展特征 = { 反应釜属性: '重力' };
      await env.HOST.Mvu.replaceMvuData({ stat_data: populated }, { type: 'message', message_id: 0 });
      api.hydrateStatusBar(statusRoot);

      assert.equal(gearEl.hidden, false, `${workId}: 填入非空专属装配后 signatureGear 必须即时显露`);
      assert.equal(markEl.hidden, false, `${workId}: 填入非空特殊印记后 specialMark 必须即时显露`);
      assert.equal(traitsSec.hidden, false, `${workId}: 存在有效扩展特征芯片后 extraTraits 分区必须即时显露`);
      assert.equal(bondEl.hidden, true, `${workId}: showBondAffinity=false 的世界仍必须保持 bondAffinity 隐藏`);
      assert.equal(env.document._innerHtmlWriteCount, 0);
    } finally {
      env.HOST.__KS_CONSOLE__?.destroy?.();
      env.cleanupAllTimers();
    }
  }
});

test('02_ks_console.js (Stage 2.9 Round 2 Shift-Left 回归): V025-UI-01 本地选图按钮免疫 ST 隐藏与输入框防纵轴拉伸、P2-UX-29-01 去黑话与 V025-UI-02/03 模板排版', async () => {
  // 1. V025-UI-02 & V025-UI-03 static guards on status-bar-shell.html
  assert.ok(
    /\.ks-status-meter\s*\{[^}]*white-space\s*:\s*nowrap/i.test(STATUS_SHELL_HTML),
    'V025-UI-02: .ks-status-meter 必须声明 white-space:nowrap 防止信任度与编辑铅笔 [✎] 孤立换行',
  );
  assert.equal(
    STATUS_SHELL_HTML.includes('ks-status-role-portrait-box') || STATUS_SHELL_HTML.includes('roleShowcasePortrait'),
    false,
    'Stage v0.3.2 方案 A: status-bar-shell.html 必须彻底移除冗余 .ks-status-role-portrait-box 与 roleShowcasePortrait',
  );
  assert.ok(
    STATUS_SHELL_HTML.includes('ks-status-avatar-frame') && STATUS_SHELL_HTML.includes('data-ks-player-portrait-box="1"'),
    'Stage v0.3.2 方案 A: status-bar-shell.html 必须保留 48×48 .ks-status-avatar-frame 与概览页 [data-ks-player-portrait-box="1"]',
  );

  // 2. V025-UI-01 / P1-UX-29-01 / P2-UX-29-01 runtime Visuals Console verification
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;

    // Style guard: ensureStyles() injects .ks-section-box>.ks-input { flex:0 0 auto } preventing 160px vertical stretch
    const consoleStyleEl = env.document.getElementById('ks-console-style');
    assert.ok(consoleStyleEl, '应注入 #ks-console-style 样式表');
    assert.ok(
      /\.ks-section-box\s*>\s*\.ks-input[^{]*\{[^}]*flex\s*:\s*0\s+0\s+auto/i.test(consoleStyleEl.textContent),
      'V025-UI-01: ensureStyles() 必须包含 .ks-section-box>.ks-input { flex:0 0 auto } 防止列排 flex 纵轴拉伸为 160px',
    );

    api.openVisualsConsole();
    await flushMicrotasks(6);
    const overlay = env.document.querySelector('.ks-overlay');
    assert.ok(overlay, '自定义立绘与状态栏背景弹窗应打开');

    // P2-UX-29-01: Zero developer jargon ks_custom_visuals_db_v1 in player-facing modal text
    assert.equal(
      overlay.textContent.includes('ks_custom_visuals_db_v1'),
      false,
      'P2-UX-29-01: 自定义立绘弹窗玩家面文案严禁暴露底层存储名 ks_custom_visuals_db_v1',
    );

    // Every <input type="file"> inside Visuals Console MUST be explicitly hidden (immune to ST global CSS hide)
    const fileInputs = overlay.querySelectorAll('input[type="file"]');
    assert.ok(fileInputs.length >= 4, `视觉弹窗应包含导入/主角/背景/角色隐藏文件域，实际 ${fileInputs.length} 个`);
    for (const fi of fileInputs) {
      assert.ok(
        fi.hidden === true || fi.style.display === 'none',
        'V025-UI-01: 弹窗内每个 <input type="file"> 必须显式隐藏并改由可见 <button type="button"> 代理触发',
      );
    }

    // Visible <button type="button"> upload triggers in player, background & character sections
    const playerUploadBtn = overlay.querySelector('[data-ks-visual-player-upload-btn="1"]');
    const bgUploadBtn = overlay.querySelector('[data-ks-visual-bg-upload-btn="1"]');
    const roleUploadBtns = overlay.querySelectorAll('[data-ks-visual-role-upload-btn]');
    assert.ok(playerUploadBtn && playerUploadBtn.tagName === 'BUTTON' && playerUploadBtn.getAttribute('type') === 'button' && !playerUploadBtn.hidden, '主角区必须渲染可见的 <button type="button" data-ks-visual-player-upload-btn="1">');
    assert.ok(bgUploadBtn && bgUploadBtn.tagName === 'BUTTON' && bgUploadBtn.getAttribute('type') === 'button' && !bgUploadBtn.hidden, '背景区必须渲染可见的 <button type="button" data-ks-visual-bg-upload-btn="1">');
    assert.ok(roleUploadBtns.length >= 2, '角色区必须为角色行渲染可见的 <button type="button" data-ks-visual-role-upload-btn>');
    for (const rb of roleUploadBtns) {
      assert.equal(rb.tagName, 'BUTTON');
      assert.equal(rb.getAttribute('type'), 'button');
      assert.ok(!rb.hidden && rb.style.display !== 'none', '角色区上传按钮必须可见');
    }

    // Clicking visible upload buttons genuinely triggers paired hidden <input type="file">.click()!
    const playerFileInput = overlay.querySelector('[data-ks-visual-player-file="1"]');
    const bgFileInput = overlay.querySelector('[data-ks-visual-bg-file="1"]');
    assert.ok(playerFileInput && bgFileInput, '主角与背景隐藏文件输入节点应存在');
    let playerFileClicks = 0;
    let bgFileClicks = 0;
    playerFileInput.addEventListener('click', () => { playerFileClicks++; });
    bgFileInput.addEventListener('click', () => { bgFileClicks++; });

    playerUploadBtn.click();
    bgUploadBtn.click();
    assert.equal(playerFileClicks, 1, 'V025-UI-01: 点击主角区上传按钮必须触发对应 <input type="file">.click()');
    assert.equal(bgFileClicks, 1, 'V025-UI-01: 点击背景区上传按钮必须触发对应 <input type="file">.click()');

    // Player & background URL inputs must declare type="url"
    const playerUrlInput = overlay.querySelector('[data-ks-visual-player-input="1"]');
    const bgUrlInput = overlay.querySelector('[data-ks-visual-bg-input="1"]');
    assert.ok(playerUrlInput && bgUrlInput);
    assert.equal(playerUrlInput.getAttribute('type'), 'url', 'V025-UI-01: 主角外链输入框必须声明 type="url"');
    assert.equal(bgUrlInput.getAttribute('type'), 'url', 'V025-UI-01: 背景外链输入框必须声明 type="url"');

    api.closeOverlay();
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

// ============================================================================
// Stage 3 (v0.3.0) — Endfield Dual-Gender Portrait/Exclusion & Mushoku Ch4 Fitz Mask
// ============================================================================
test('02_ks_console.js (Stage 3 v0.3.0): 终末地女管理员官图与男管理员互斥强关 + 无职第4章菲兹学长防剧透遮罩（含 Ch1/Ch4/Ch5 与 0542 原文零篡改）', async () => {
  // --------------------------------------------------------------------------
  // Sub-case A: Arknights: Endfield — Playing EF-CHAR-ENDMIN-F-001 + excluding EF-CHAR-ENDMIN-M-001 + Yvonne V030-UI-04 badge dedup
  // --------------------------------------------------------------------------
  const efWbEntries = loadManifestWorldbookEntries([400, 401, 436, 437, 438, 439, 440, 441, 454, 455, 482, 483]);
  for (const e of efWbEntries) {
    if ([436, 437, 438, 439, 440, 441, 454, 455].includes(e.id)) e.enabled = true;
  }
  const efStat = buildInitialStatData();
  efStat.身份.姓名 = '管理员';
  efStat.世界 = {
    作品ID: 'arknights-endfield',
    大版本: '明日方舟：终末地',
    小版本: '明日方舟：终末地 / 公测 1.0–1.7',
    章节号: 2,
    章节名: '第一章 · 四号谷地开拓篇',
    地点: { id: 'EF-LOC-002', 显示名: '四号谷地-枢纽区-枢纽基地' },
    时间点: '塔罗斯历 0152年 · 四号谷地应急 09:30',
    模式: '主线',
  };
  efStat.世界线 = {
    原著主角处理模式: '扮演原著主角',
    是否是原著主角: true,
    扮演原著主角ID: 'EF-CHAR-ENDMIN-F-001',
    关键事件承担者: '玩家',
    已发生世界线变化: { 原著主角选择: '以管理员身份启程，另一互斥形态/性别版本管理员（男）已从本存档自动隐藏' },
    排除角色ID列表: ['EF-CHAR-ENDMIN-M-001'],
    排除后主线交接策略: '平滑交棒',
  };
  efStat.控制.世界书条目覆盖 = { 'EF-CHAR-ENDMIN-M-001': 'off' };
  efStat.角色状态 = {
    'EF-CHAR-PERLICA-001': makeRoleStub({
      显示名: '佩丽卡',
      代号: '终末地工业监督',
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '440', wbLiteId: '441' },
    }),
    'EF-CHAR-YVONNE-001': makeRoleStub({
      显示名: '伊冯',
      代号: '特种技术部研究员',
      身份标签: '终末地特种技术部研究员',
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '454', wbLiteId: '455' },
    }),
    // Deliberately inject excluded male Endministrator to prove Status Bar & Visuals Console STILL filter it out!
    'EF-CHAR-ENDMIN-M-001': makeRoleStub({
      显示名: '管理员（男）',
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '438', wbLiteId: '439' },
    }),
  };

  const envEf = createMockHost({
    worldbookEntries: efWbEntries,
    initialMvuData: { stat_data: efStat },
  });
  try {
    mountHtml(envEf.document.body, STATUS_SHELL_HTML);
    envEf.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envEf);
    await flushMicrotasks(10);
    const apiEf = envEf.HOST.__KS_CONSOLE__;

    // 1. Overview player portrait resolves official Female Endministrator v0.3.7 HD vertical portrait (+ official avatar + HD wide CG)!
    const expectedEfPortrait = KS_MEDIA_URLS['arknights-endfield'].portraits['hd-ef_endministrator_f-v.webp'];
    const expectedEfWide = KS_MEDIA_URLS['arknights-endfield'].portraitsWide['hd-ef_endministrator_f-h.webp'];
    assert.ok(expectedEfPortrait?.startsWith('https://pic.91qubaobao.com/i/'));
    const playerVis = apiEf.resolvePlayerVisual();
    assert.equal(playerVis.source, 'canon', '扮演终末地女管理员时 resolvePlayerVisual.source 必须为 canon');
    assert.equal(playerVis.hasPortrait, true);
    assert.equal(playerVis.portraitUrl, expectedEfPortrait, '终末地女管理员必须精准解析到 hd-ef_endministrator_f-v.webp 高清竖版立绘');
    assert.equal(playerVis.portraitWideUrl, expectedEfWide, '终末地女管理员必须同步解析到 hd-ef_endministrator_f-h.webp 高清横版 CG');

    const statusRoot = envEf.document.querySelector('.ks-status-root[data-ks-status="1"]');
    apiEf.hydrateStatusBar(statusRoot);
    const playerImg = statusRoot.querySelector('[data-field="playerPortrait"]');
    assert.ok(playerImg && playerImg.hidden === false, '概览页签主角立绘必须可见');
    assert.equal(playerImg.src, expectedEfPortrait, '概览页签主角立绘必须渲染女管理员高清竖版立绘');

    // 2. syncWorldbook() forcibly disables BOTH played female (436/437) AND excluded male (438/439)!
    await apiEf.syncWorldbook({ force: true });
    const efWbAfter = Object.fromEntries((await envEf.HOST.getWorldbook('KinderSurprise')).map(e => [e.id, e]));
    assert.equal(efWbAfter[436].enabled, false, '扮演女管理员时 436（详）必须关闭');
    assert.equal(efWbAfter[437].enabled, false, '扮演女管理员时 437（略）必须关闭');
    assert.equal(efWbAfter[438].enabled, false, '互斥男管理员 438（详）必须被强关');
    assert.equal(efWbAfter[439].enabled, false, '互斥男管理员 439（略）必须被强关');
    assert.equal(efWbAfter[440].enabled === true || efWbAfter[441].enabled === true, true, '同行佩丽卡应正常启用详/略世界书');

    // 3. Status Bar role rail & openVisualsConsole() omit excluded EF-CHAR-ENDMIN-M-001 + V030-UI-04 Yvonne badge dedup!
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EF-CHAR-ENDMIN-M-001"]'), null, '状态栏角色导览严禁渲染已互斥的男管理员');
    assert.ok(statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EF-CHAR-PERLICA-001"]'), '状态栏应正常渲染佩丽卡');
    const yvonneRail = statusRoot.querySelector('.ks-rail-item[data-ks-role-id="EF-CHAR-YVONNE-001"]');
    assert.ok(yvonneRail, '状态栏应渲染伊冯');
    yvonneRail.click();
    const yvonneCodeEl = statusRoot.querySelector('[data-field="roleCodename"]');
    const yvonneRoleEl = statusRoot.querySelector('[data-field="characterRoles"]');
    assert.equal(yvonneCodeEl.hidden, true, 'V030-UI-04: 伊冯短代号「特种技术部研究员」被身份标签完整包含时必须隐藏去重');
    assert.equal(yvonneRoleEl.textContent.trim(), '终末地特种技术部研究员', 'V030-UI-04: 伊冯应仅保留信息更完整的「终末地特种技术部研究员」徽章');
    assert.equal(
      statusRoot.querySelector('[data-field="characterSubtitle"]').textContent.includes('特种技术部研究员'),
      false,
      'V030-UI-04: 已去重的短代号不得回流副标题重复展示',
    );
    assert.equal(typeof apiEf.ensureActiveRailPillVisible, 'function', 'V030-UI-03: 必须导出 ensureActiveRailPillVisible()');

    apiEf.openVisualsConsole();
    await flushMicrotasks(6);
    assert.equal(envEf.document.querySelector('[data-ks-visual-char="EF-CHAR-ENDMIN-M-001"]'), null, '立绘管理弹窗必须过滤已互斥的男管理员');
    apiEf.closeOverlay();
    assert.equal(envEf.document._innerHtmlWriteCount, 0);
  } finally {
    envEf.HOST.__KS_CONSOLE__?.destroy?.();
    envEf.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Sub-case B: Mushoku Tensei — MT-CHAR-SYLPHY-001 Ch4 Fitz Mask vs Ch1 vs Ch5/Free + verbatim 0542 untouched
  // --------------------------------------------------------------------------
  const verbatim0542 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'mushoku-tensei', 'characters', '0542_id542_MT-CHAR-SYLPHY-001_希露菲叶特_详.md'),
    'utf8',
  );
  const mtWbEntries = loadManifestWorldbookEntries([500, 503, 504, 540, 541, 542, 543, 548, 549, 568, 569]);
  const mtStatCh4 = buildInitialStatData();
  mtStatCh4.世界 = {
    作品ID: 'mushoku-tensei',
    大版本: '无职转生',
    小版本: '无职转生 / LN V01–V26',
    章节号: 4,
    章节名: '第 4 章 · 拉诺亚魔导大学篇',
    地点: { id: 'MT-LOC-004', 显示名: '魔法都市夏利亚-拉诺亚魔法大学-正门与中庭' },
    时间点: '甲龙历422年-春季 09:00',
    模式: '主线',
  };
  mtStatCh4.角色状态 = {
    'MT-CHAR-RUDEUS-001': makeRoleStub({
      显示名: '鲁迪乌斯·格雷拉特',
      代号: '泥沼的鲁迪乌斯',
      性别: '男',
      当前形态: '拉诺亚魔导大学',
      可用形态: ['幼年', '前世', '拉诺亚魔导大学', '成年', '老鲁迪'],
      多形态支持: true,
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '540', wbLiteId: '541' },
    }),
    'MT-CHAR-SYLPHY-001': makeRoleStub({
      显示名: '希露菲叶特',
      代号: '无咏唱魔术师',
      身份标签: '无咏唱魔术师 · 守护术师',
      当前形态: '菲兹学长',
      可用形态: ['幼年', '菲兹学长', '婚后'],
      多形态支持: true,
      当前在场: true,
      初始装备已载入: false,
      已知信息: { wbProId: '542', wbLiteId: '543' },
    }),
    'MT-CHAR-NANAHOSHI-001': makeRoleStub({
      显示名: '七星静香',
      代号: '沉默的七星',
      当前形态: '白面具',
      可用形态: ['白面具', '摘面具'],
      多形态支持: true,
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '568', wbLiteId: '569' },
    }),
  };

  const envMt = createMockHost({
    worldbookEntries: mtWbEntries,
    initialMvuData: { stat_data: mtStatCh4 },
  });
  try {
    mountHtml(envMt.document.body, STATUS_SHELL_HTML);
    envMt.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', envMt);
    await flushMicrotasks(10);
    const apiMt = envMt.HOST.__KS_CONSOLE__;
    await apiMt.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);

    // 1. Ch4 Mainline: Fitz mask active across Status Bar, WB Console, Visuals Console & below-the-fold DOM!
    assert.equal(apiMt.isCharacterSpoilerMasked('MT-CHAR-SYLPHY-001'), true, '无职 Ch4 主线希露菲必须处于菲兹防剧透遮罩态');
    assert.equal(
      apiMt.resolveConsoleMaskedDisplayName('MT-CHAR-SYLPHY-001'),
      '菲兹学长',
      '无职 Ch4 主线 resolveConsoleMaskedDisplayName 必须返回「菲兹学长」而非代号/真名',
    );

    const statusRoot = envMt.document.querySelector('.ks-status-root[data-ks-status="1"]');
    apiMt.hydrateStatusBar(statusRoot);
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    const sylRail = statusRoot.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylRail, '状态栏导览栏应渲染 MT-CHAR-SYLPHY-001');
    sylRail.click();

    const headerName = statusRoot.querySelector('[data-field="name"]').textContent;
    assert.ok(headerName.includes('菲兹学长'), `Ch4 主线状态栏角色名必须显示「菲兹学长」，实际：${headerName}`);
    assert.equal(headerName.includes('希露菲'), false, `Ch4 主线状态栏角色名严禁泄露「希露菲」，实际：${headerName}`);

    // Stage 3 Round 2 (V030-UI-01 / P2-UX-30-01): Ch4 Fitz disguise restricts visible forms STRICTLY to ['菲兹学长'] & hides roleFormBar (ZERO [幼年] or [婚后]!)
    const liveCh4Stat = envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(apiMt.isCharacterDisguiseMasked('MT-CHAR-SYLPHY-001', liveCh4Stat), true, 'V030-UI-01: 无职 Ch4 主线希露菲必须判定为主动身份伪装期');
    assert.deepEqual(
      [...apiMt.getVisibleFormsForRole('MT-CHAR-SYLPHY-001', ['幼年', '菲兹学长', '婚后'], liveCh4Stat, '菲兹学长')],
      ['菲兹学长'],
      'V030-UI-01: 无职 Ch4 主线 getVisibleFormsForRole(MT-CHAR-SYLPHY-001) 必须严格仅返回 ["菲兹学长"]',
    );
    assert.deepEqual(
      [...apiMt.getVisibleFormsForRole('MT-CHAR-NANAHOSHI-001', ['白面具', '摘面具'], liveCh4Stat, '白面具')],
      ['白面具'],
      'V030-UI-01: 无职 Ch4 主线塞伦特伪装期必须仅返回 ["白面具"]',
    );
    const sylFormBarCh4 = statusRoot.querySelector('[data-field="roleFormBar"]');
    assert.equal(sylFormBarCh4.hidden, true, 'V030-UI-01: Ch4 主线菲兹学长仅剩单一伪装态时必须隐藏 [data-field="roleFormBar"]');
    assert.equal(
      statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="幼年"]'),
      null,
      'V030-UI-01: Ch4 主线菲兹学长形态栏严禁渲染会泄密绿发真身的 [幼年] 按钮',
    );
    assert.equal(
      statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="婚后"]'),
      null,
      'V030-UI-01: Ch4 主线形态切换栏严禁提前暴露「婚后」按钮',
    );

    // Stage 3 Round 2 (V030-UI-04): Fitz header badge substring deduplication (no [无咏唱魔术师] + [无咏唱魔术师 · 守护术师] duplication!)
    assert.equal(
      statusRoot.querySelector('[data-field="roleCodename"]').hidden,
      true,
      'V030-UI-04: 菲兹学长短代号「无咏唱魔术师」被「无咏唱魔术师 · 守护术师」完整包含时必须隐藏去重',
    );
    assert.equal(
      statusRoot.querySelector('[data-field="characterRoles"]').textContent.trim(),
      '无咏唱魔术师 · 守护术师',
      'V030-UI-04: 菲兹学长头部应仅保留完整徽章「无咏唱魔术师 · 守护术师」',
    );

    // Stage 3 Round 2 (V030-UI-01): Non-disguised Ch4 Rudeus STILL preserves multi-form switching ['幼年', '前世', '拉诺亚魔导大学']!
    assert.equal(apiMt.isCharacterDisguiseMasked('MT-CHAR-RUDEUS-001', liveCh4Stat), false, 'Ch4 鲁迪并非身份伪装角色');
    assert.deepEqual(
      [...apiMt.getVisibleFormsForRole('MT-CHAR-RUDEUS-001', ['幼年', '前世', '拉诺亚魔导大学', '成年', '老鲁迪'], liveCh4Stat, '拉诺亚魔导大学')],
      ['幼年', '前世', '拉诺亚魔导大学'],
      'V030-UI-01: Ch4 主线鲁迪乌斯必须完整保留 3 态切换且不泄露成年/老鲁迪',
    );
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-RUDEUS-001"]').click();
    assert.equal(statusRoot.querySelector('[data-field="roleFormBar"]').hidden, false, 'Ch4 鲁迪形态栏必须保持可见');
    const rudFormBtns = statusRoot.querySelectorAll('[data-field="roleFormBar"] button[data-ks-form-target]').map(b => b.getAttribute('data-ks-form-target'));
    assert.deepEqual(rudFormBtns, ['幼年', '前世', '拉诺亚魔导大学'], 'V030-UI-01: 状态栏鲁迪 Ch4 形态按钮必须精确为 3 项');
    // Click back to Fitz for remaining Ch4 below-the-fold checks
    statusRoot.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-SYLPHY-001"]').click();

    assert.equal(statusRoot.querySelector('[data-field="roleOutfit"]'), null, 'v0.4.2 方案 A: 旧重复通栏 [data-field="roleOutfit"] 必须彻底移除');
    const belowFoldCh4 = [
      statusRoot.querySelector('[data-field="roleExtensions"]').textContent,
      statusRoot.querySelector('[data-field="roleAppearance"]').textContent,
      statusRoot.querySelector('[data-field="roleOutfitGrid"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitTop"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitBottom"]')?.textContent || '',
      statusRoot.querySelector('[data-field="outfitAccessory"]')?.textContent || '',
      statusRoot.querySelector('[data-field="roleAbilities"]').textContent,
      statusRoot.querySelector('[data-field="roleGearList"]').textContent,
      statusRoot.querySelector('[data-field="roleRelationships"]').textContent,
    ].join('\n');
    for (const forbidden of [
      '希露菲叶特', '希露菲', '青梅竹马', '婚后', '女扮男装',
      '草绿色', '幼年鲁迪', '菲兹伪装期', '童年救赎者', '一生挚爱',
      '旧识身份', '严禁提前点破', '严禁提前揭晓', '亲祖母', '血缘关系',
      '女儿露西', '与鲁迪相认', '接纳进家门', '居家期',
    ]) {
      assert.equal(belowFoldCh4.includes(forbidden), false, `Ch4 主线希露菲折叠区严禁泄露「${forbidden}」`);
    }
    // Defense-in-depth: 0542 itself is now B1-06 purified; if AI/legacy MVU leaks a spoiler item into 背包.装备, Console pure-UI mask STILL displays 「随剧情推进解锁」!
    const leakTestStat = envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    leakTestStat.角色状态['MT-CHAR-SYLPHY-001'].背包 = leakTestStat.角色状态['MT-CHAR-SYLPHY-001'].背包 || { 装备: {}, 背包: {}, 素材: {} };
    leakTestStat.角色状态['MT-CHAR-SYLPHY-001'].背包.装备 = {
      ...(leakTestStat.角色状态['MT-CHAR-SYLPHY-001'].背包.装备 || {}),
      布耶纳村绿发发带: { 显示名: '布耶纳村绿发发带', 类型: '饰品', 数量: 1, 已装备: false, 描述: '希露菲与鲁迪青梅竹马纪念物' },
    };
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: leakTestStat }, { type: 'message', message_id: 0 });
    apiMt.hydrateStatusBar(statusRoot);
    assert.equal(statusRoot.querySelector('[data-field="roleGearList"]').textContent.includes('希露菲'), false, '注入剧透装备后纯 UI 遮罩仍严禁泄露「希露菲」');
    assert.ok(
      statusRoot.querySelectorAll('.ks-tag-locked[data-ks-spoiler-masked="1"]').length >= 1,
      'Ch4 主线存在剧透项被纯 UI 遮罩时必须展示「随剧情推进解锁」徽标',
    );

    // Worldbook Console & Visuals Console in Ch4 Mainline also display 「菲兹学长」 (ZERO 「希露菲」!)
    apiMt.openWorldbookConsole();
    await flushMicrotasks(8);
    const sylWbRow = envMt.document.querySelector('.ks-wb-row[data-ks-wb-char="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylWbRow && sylWbRow.textContent.includes('菲兹学长'), `Ch4 世界书控制台行必须显示「菲兹学长」，实际：${sylWbRow?.textContent}`);
    assert.equal(sylWbRow.textContent.includes('希露菲'), false, 'Ch4 世界书控制台行严禁泄露「希露菲」');
    apiMt.closeOverlay();

    apiMt.openVisualsConsole();
    await flushMicrotasks(6);
    const sylVisRow = envMt.document.querySelector('[data-ks-visual-char="MT-CHAR-SYLPHY-001"]');
    assert.ok(sylVisRow && sylVisRow.textContent.includes('菲兹学长'), `Ch4 立绘管理弹窗行必须显示「菲兹学长」，实际：${sylVisRow?.textContent}`);
    assert.equal(sylVisRow.textContent.includes('希露菲'), false, 'Ch4 立绘管理弹窗行严禁泄露「希露菲」');
    apiMt.closeOverlay();

    // 2. Ch1 Mainline: Childhood stage shows 「希露菲叶特」 while still gating 「菲兹学长」/「婚后」 forms!
    const ch1Stat = envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch1Stat.世界.章节号 = 1;
    ch1Stat.世界.章节名 = '第 1 章 · 布耶纳村与洛琪希的教导';
    ch1Stat.角色状态['MT-CHAR-SYLPHY-001'].当前形态 = '幼年';
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: ch1Stat }, { type: 'message', message_id: 0 });
    assert.equal(apiMt.resolveConsoleMaskedDisplayName('MT-CHAR-SYLPHY-001'), '希露菲叶特', 'Ch1 幼年期应显示本名「希露菲叶特」');
    apiMt.hydrateStatusBar(statusRoot);
    assert.ok(statusRoot.querySelector('[data-field="name"]').textContent.includes('希露菲叶特'));
    assert.equal(statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="菲兹学长"]'), null, 'Ch1 严禁提前暴露「菲兹学长」形态按钮');
    assert.equal(statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="婚后"]'), null, 'Ch1 严禁提前暴露「婚后」形态按钮');

    // 3. Ch5 Mainline & Free Mode: Mask lifts cleanly & ALL 3 forms (幼年/菲兹学长/婚后) unlock!
    const ch5Stat = envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch5Stat.世界.章节号 = 5;
    ch5Stat.世界.章节名 = '第 5 章 · 贝卡利特迷宫与家庭新章';
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: ch5Stat }, { type: 'message', message_id: 0 });
    assert.equal(apiMt.isCharacterSpoilerMasked('MT-CHAR-SYLPHY-001'), false, 'Ch5 主线起应解除希露菲菲兹遮罩');
    assert.equal(apiMt.resolveConsoleMaskedDisplayName('MT-CHAR-SYLPHY-001'), '希露菲叶特');
    assert.deepEqual(
      [...apiMt.getVisibleFormsForRole('MT-CHAR-SYLPHY-001', ['幼年', '菲兹学长', '婚后'], ch5Stat, '婚后')],
      ['幼年', '菲兹学长', '婚后'],
      'V030-UI-01: Ch5 主线解封后希露菲必须解锁全部 3 种形态',
    );
    apiMt.hydrateStatusBar(statusRoot);
    assert.equal(statusRoot.querySelector('[data-field="roleFormBar"]').hidden, false, 'Ch5 解封后希露菲形态切换栏必须重新显露');
    const sylFormsCh5 = statusRoot.querySelectorAll('[data-field="roleFormBar"] button[data-ks-form-target]').map(b => b.getAttribute('data-ks-form-target'));
    assert.deepEqual(sylFormsCh5, ['幼年', '菲兹学长', '婚后'], 'Ch5 状态栏希露菲必须渲染全部 3 枚形态按钮');

    // Free Mode at Ch4 ALSO unlocks all 3 forms!
    const ch4FreeStat = envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch4FreeStat.世界.章节号 = 4;
    ch4FreeStat.控制.自由模式 = true;
    ch4FreeStat.世界.模式 = '自由模式';
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: ch4FreeStat }, { type: 'message', message_id: 0 });
    assert.deepEqual(
      [...apiMt.getVisibleFormsForRole('MT-CHAR-SYLPHY-001', ['幼年', '菲兹学长', '婚后'], ch4FreeStat, '菲兹学长')],
      ['幼年', '菲兹学长', '婚后'],
      'V030-UI-01: 自由模式下希露菲必须解锁全部 3 种形态',
    );

    // Verbatim 0542 worldbook text MUST remain 100% unmutated!
    const wb542After = (await envMt.HOST.getWorldbook('KinderSurprise')).find(e => e.id === 542);
    assert.equal(wb542After.content, verbatim0542, '纯 UI 遮罩严禁篡改世界书 0542 希露菲原文档案');
    assert.equal(envMt.document._innerHtmlWriteCount, 0);
  } finally {
    envMt.HOST.__KS_CONSOLE__?.destroy?.();
    envMt.cleanupAllTimers();
  }
});

// ============================================================================
// Stage 3.1 (v0.3.1) — World-Adaptive Assets Page, Idempotent Auto/Manual
// Passive Income, Atomic Backpack Gift, Exchange & V030-UI-02 Splash Crop
// ============================================================================
test('02_ks_console.js (Stage 3.1 v0.3.1): 状态栏专属资产页/身家◈估值、自动/手动周期收租幂等、背包赠礼原子闭环、零吞零头换汇与 V030-UI-02 splash 透传', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // --------------------------------------------------------------------------
  // Sub-case A: Silver Palace Assets Page, Portfolio ◈, Toggle Status, 7d Auto/Manual Income Idempotency,
  //             Zero-Swallowing Exchange, Atomic Gift & Historical-Floor Read-Only Guard
  // --------------------------------------------------------------------------
  const stat0 = buildInitialStatData();
  stat0.世界.时间点 = '菲莉亚娜3年9月1日 09:00';
  stat0.持有.金钱 = 1500;
  stat0.持有.标准信用点 = 12.75;
  stat0.持有.多币种 = { stocks: 1, cross_beacon: 10 };
  stat0.持有.背包 = {
    银纹怀表链: {
      显示名: '银纹怀表链', 数量: 2, 位置: '随身', 描述: '精工打磨的银质怀表链',
      品质: '精良', 类型: '道具', 标签: ['礼物'], 效果: {}, 估值: 120,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  stat0.持有.资产 = {
    四冠街临街茶点铺: {
      显示名: '四冠街临街茶点铺',
      资产分类: '商铺与公司证券',
      品质: '稀有',
      类型: '商铺',
      位置: '白银城-四冠街',
      状态: '正常营业',
      描述: '每日午茶客流稳定的临街小铺',
      估值: 32000,
      收益币种: 'primary',
      周期收益: 520,
      收益周期天数: 7,
      上次结算时间: '菲莉亚娜3年9月1日 09:00',
      累计收益: 0,
      标签: ['经营资产'],
    },
    爵区单身公寓: {
      显示名: '爵区单身公寓',
      资产分类: '事务所与爵区地产',
      品质: '精良',
      类型: '住房',
      位置: '白银城-爵区',
      状态: '自住',
      描述: '安静整洁的侦探私宅',
      估值: 18000,
      收益币种: 'primary',
      周期收益: 0,
      收益周期天数: 7,
      上次结算时间: '菲莉亚娜3年9月1日 09:00',
      累计收益: 0,
      标签: ['房产'],
    },
  };

  // Floor 1 advances game time by +7 days (due 1 period = 520 Oz!)
  const stat1 = structuredClone(stat0);
  stat1.世界.时间点 = '菲莉亚娜3年9月8日 10:00';

  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(stat1) },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '0楼历史', variables: [{ stat_data: structuredClone(stat0) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: '1楼最新', variables: [{ stat_data: structuredClone(stat1) }], swipe_id: 0 },
    ],
  });

  try {
    for (const mesId of ['0', '1']) {
      const mesEl = env.document.createElement('div');
      mesEl.className = 'mes';
      mesEl.setAttribute('mesid', mesId);
      mountHtml(mesEl, STATUS_SHELL_HTML);
      env.document.body.appendChild(mesEl);
    }
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    for (const fn of ['settleDueAssetIncomes', 'toggleAssetStatus', 'giftInventoryItemToRole', 'exchangeCurrencies', 'computePortfolioCredits']) {
      assert.equal(typeof api[fn], 'function', `HOST.__KS_CONSOLE__ 必须导出 ${fn}()`);
    }

    const roots = env.document.querySelectorAll('.ks-status-root[data-ks-status="1"]');
    const histRoot = roots[0];
    const latestRoot = roots[1];
    api.hydrateStatusBar(histRoot);
    api.hydrateStatusBar(latestRoot);

    // 1. Inventory tab renders world-adaptive Assets Page, Portfolio ◈ summary, and decimal 标准信用点 (12.75 ◈)!
    latestRoot.querySelector('[data-ks-tab="inventory"]').click();
    assert.ok(latestRoot.querySelector('[data-field="currencies"]').textContent.includes('12.75'), '货币区必须精确显示 12.75 ◈ 标准信用点');
    const portfolioText = latestRoot.querySelector('[data-field="portfolioSummary"]').textContent;
    assert.ok(portfolioText.includes('◈'), '必须渲染总身家 ◈ 估值摘要');
    assert.equal(latestRoot.querySelector('[data-field="assetsSectionTitle"]').textContent.trim(), '爵区地产、商铺与载具', '专属资产区标题必须自适应白银之城 assetPageConfig');
    const assetGroupsText = latestRoot.querySelector('[data-field="assetGroups"]').textContent;
    assert.ok(assetGroupsText.includes('商铺与公司证券') && assetGroupsText.includes('四冠街临街茶点铺'), '资产分组应渲染经营商铺');
    assert.ok(assetGroupsText.includes('事务所与爵区地产') && assetGroupsText.includes('爵区单身公寓'), '资产分组应渲染房产');

    // Historical floor read-only guard on asset toggle & gift buttons!
    histRoot.querySelector('[data-ks-tab="inventory"]').click();
    const histGiftBtn = histRoot.querySelector('.ks-inv-gift-btn');
    assert.ok(!histGiftBtn || histGiftBtn.hidden === true || histGiftBtn.disabled === true, '历史楼层赠予按钮必须隐藏或禁用');
    const histToggleBtns = histRoot.querySelectorAll('.ks-asset-toggle-btn');
    for (const tb of histToggleBtns) {
      assert.equal(tb.disabled, true, '历史楼层资产状态切换按钮必须禁用');
    }

    // 2. Manual 7-day passive income settlement + strict idempotency on 2nd run (0 double payout!)
    const settle1 = await api.settleDueAssetIncomes({ source: 'test-manual' });
    assert.equal(settle1.ok, true);
    assert.equal(settle1.settledCount, 1, '跨 7 天应精确结算 1 项到期资产');
    const afterSettle1 = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(afterSettle1.持有.金钱, 2020, '结算 520 盎司后 持有.金钱 应为 1500 + 520 = 2020');
    assert.equal(afterSettle1.持有.资产['四冠街临街茶点铺'].累计收益, 520);
    assert.equal(afterSettle1.持有.资产['四冠街临街茶点铺'].上次结算时间, '菲莉亚娜3年9月8日 09:00');
    assert.ok(afterSettle1.持有._收支账本.some(l => l.includes('[资产收益]') && l.includes('520')), '账本应记录 [资产收益] 流水');

    const settle2 = await api.settleDueAssetIncomes({ source: 'test-idempotent' });
    assert.equal(settle2.settledCount, 0, '同一时间戳二次触发必须严格幂等（0 重复发钱）');
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.持有.金钱, 2020);

    // 3. Toggle asset status 正常营业 <-> 停业修缮 (stopped asset earns ZERO even after +14 days!)
    const togOff = await api.toggleAssetStatus('四冠街临街茶点铺', '停业修缮');
    assert.equal(togOff.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.持有.资产['四冠街临街茶点铺'].状态, '停业修缮');
    const togOn = await api.toggleAssetStatus('四冠街临街茶点铺', '正常营业');
    assert.equal(togOn.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.持有.资产['四冠街临街茶点铺'].状态, '正常营业');

    // 4. VARIABLE_UPDATE_ENDED Model A synchronous passive-income auto-settlement (+7 more days -> 9月15日!)
    const draftVars = { stat_data: structuredClone(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data) };
    draftVars.stat_data.世界.时间点 = '菲莉亚娜3年9月15日 11:00';
    env.stContext.eventSource.emit(env.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, draftVars, true);
    assert.equal(draftVars.stat_data.持有.金钱, 2540, 'VARIABLE_UPDATE_ENDED 应同步自动结算第 2 期 +520 盎司（2020 -> 2540）');
    assert.equal(draftVars.stat_data.持有.资产['四冠街临街茶点铺'].累计收益, 1040);

    // 5. v0.3.4 Phase 3 Plan B exact GCD cross-world exchange (7 盎司 -> 2 阿斯拉铜币, debit 5 盎司, remainder 2 盎司, ZERO legacy credit resurrection!)
    const exRes = await api.exchangeCurrencies({
      fromCurrencyId: 'primary',
      toCurrencyId: 'primary_mushoku_tensei',
      inputAmount: 7,
    });
    assert.equal(exRes.ok, true);
    const afterEx = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(afterEx.持有.金钱, 2015, '7 盎司按 GCD 整手换 2 铜币应实扣 5 盎司（2020 - 5 = 2015，余留 2 盎司）');
    assert.equal(afterEx.持有.标准信用点, 12.75, 'Plan B 整转整严禁改变或复活标准信用点（保持 12.75）');
    assert.equal(afterEx.持有.多币种.primary_mushoku_tensei, 2, '换得的 2 枚阿斯拉铜币应记入多币种');
    assert.ok(afterEx.持有._收支账本.some(l => l.includes('[换汇]')), '换汇必须记入 [换汇] 账本');

    // 6. Atomic backpack gift: player 银纹怀表链 (2 -> 1 -> 0 removed) -> target role bag + [赠礼] ledger + 终端同步::gift_*!
    const giftRes = await api.giftInventoryItemToRole({
      bucket: '背包',
      itemKey: '银纹怀表链',
      targetRoleId: 'SP-CHAR-KABOOM-001',
      quantity: 2,
      note: '巡检辛苦啦',
    });
    assert.equal(giftRes.ok, true);
    const afterGift = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(afterGift.持有.背包['银纹怀表链'], undefined, '全数赠出后玩家背包中该物品应自动删除');
    assert.equal(afterGift.角色状态['SP-CHAR-KABOOM-001'].背包.背包['银纹怀表链']?.数量, 2, '受赠角色背包必须增加精确数量 2');
    assert.ok(afterGift.持有._收支账本.some(l => l.includes('[赠礼]') && l.includes('银纹怀表链')), '赠礼必须记入 [赠礼] 账本');
    assert.ok(
      Object.keys(afterGift.剧情状态.待处理事件).some(k => k.startsWith('终端同步::gift_')),
      '赠礼必须写入 终端同步::gift_* 待处理事件以同步正文叙事',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Sub-case B: V030-UI-02 Endfield data-ks-crop="splash" + Mushoku Ch4 Fitz Gift Modal Anti-Spoiler
  // --------------------------------------------------------------------------
  const efSplashStat = buildInitialStatData();
  efSplashStat.世界 = {
    作品ID: 'arknights-endfield',
    大版本: '明日方舟：终末地',
    小版本: '明日方舟：终末地 / 公测 1.0–1.7',
    章节号: 2,
    章节名: '第一章 · 四号谷地开拓篇',
    地点: { id: 'EF-LOC-002', 显示名: '四号谷地-枢纽区-枢纽基地' },
    时间点: '星历152年4月1日 09:00',
    模式: '主线',
  };
  efSplashStat.世界线.扮演原著主角ID = 'EF-CHAR-ENDMIN-F-001';
  efSplashStat.世界线.是否是原著主角 = true;
  efSplashStat.角色状态 = {
    'EF-CHAR-YVONNE-001': makeRoleStub({ 显示名: '伊冯', 当前在场: true, 初始装备已载入: true }),
  };
  const envSplash = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([401, 436, 437, 454, 455]),
    initialMvuData: { stat_data: efSplashStat },
  });
  try {
    mountHtml(envSplash.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envSplash);
    await flushMicrotasks(8);
    const rootEf = envSplash.document.querySelector('.ks-status-root[data-ks-status="1"]');
    envSplash.HOST.__KS_CONSOLE__.hydrateStatusBar(rootEf);
    assert.equal(
      rootEf.querySelector('[data-field="playerPortrait"]')?.getAttribute('data-ks-crop'),
      'splash',
      'V030-UI-02: 终末地概览主角小框必须设置 data-ks-crop="splash"',
    );
    rootEf.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(
      rootEf.querySelector('.ks-rail-item[data-ks-role-id="EF-CHAR-YVONNE-001"] .ks-rail-avatar-img')?.getAttribute('data-ks-crop'),
      'splash',
      'V030-UI-02: 终末地极小圆形导览头像必须透传 data-ks-crop="splash"',
    );
    assert.equal(
      rootEf.querySelector('[data-field="avatar"]')?.getAttribute('data-ks-crop'),
      'splash',
      'V030-UI-02: 终末地 48px 角色方头像必须透传 data-ks-crop="splash"',
    );
  } finally {
    envSplash.HOST.__KS_CONSOLE__?.destroy?.();
    envSplash.cleanupAllTimers();
  }

  // Mushoku Ch4 Gift Modal respects Fitz anti-spoiler mask (displays 「菲兹学长」, ZERO 「希露菲」!)
  const mtGiftStat = buildInitialStatData();
  mtGiftStat.世界 = {
    作品ID: 'mushoku-tensei',
    大版本: '无职转生',
    小版本: '无职转生 / LN V01–V26',
    章节号: 4,
    章节名: '第 4 章 · 拉诺亚魔导大学篇',
    地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
    时间点: '甲龙历422年3月1日 09:00',
    模式: '主线',
  };
  mtGiftStat.持有.背包 = {
    热可可点心盒: {
      显示名: '热可可点心盒', 数量: 1, 位置: '随身', 描述: '夏利亚甜品店的热卖点心',
      品质: '普通', 类型: '道具', 标签: ['食物'], 效果: {}, 估值: 10,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  mtGiftStat.角色状态 = {
    'MT-CHAR-SYLPHY-001': makeRoleStub({
      显示名: '希露菲叶特',
      当前形态: '菲兹学长',
      可用形态: ['菲兹学长'],
      当前在场: true,
      初始装备已载入: true,
      已知信息: { wbProId: '542', wbLiteId: '543' },
    }),
  };
  const envMtGift = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([503, 542, 543]),
    initialMvuData: { stat_data: mtGiftStat },
  });
  try {
    mountHtml(envMtGift.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envMtGift);
    await flushMicrotasks(8);
    const rootMt = envMtGift.document.querySelector('.ks-status-root[data-ks-status="1"]');
    envMtGift.HOST.__KS_CONSOLE__.hydrateStatusBar(rootMt);
    rootMt.querySelector('[data-ks-tab="inventory"]').click();
    const giftBtn = rootMt.querySelector('.ks-inv-gift-btn[data-ks-item-action="gift-item"]');
    assert.ok(giftBtn, '最新楼层背包物品行必须渲染「赠予」按钮 .ks-inv-gift-btn');
    giftBtn.click();
    await flushMicrotasks(4);
    const giftOverlayText = envMtGift.document.querySelector('.ks-overlay')?.textContent || '';
    assert.ok(giftOverlayText.includes('菲兹学长'), 'Ch4 赠礼弹窗受赠列表必须显示防剧透名「菲兹学长」');
    assert.equal(giftOverlayText.includes('希露菲'), false, 'Ch4 赠礼弹窗严禁泄露真名「希露菲」');
    assert.equal(giftOverlayText.includes('露西'), false, 'Ch4 赠礼弹窗严禁提前列出未出场角色「露西」(firstVisibleChapter: 5)');
    envMtGift.HOST.__KS_CONSOLE__.closeOverlay();
  } finally {
    envMtGift.HOST.__KS_CONSOLE__?.destroy?.();
    envMtGift.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 3.1 Round 2 S31-P0 & S31-P1): Turn 1 ISO 自动锚定 + microEdit(+8天)收租幂等 与 主角立绘作用域隔离防跨聊劫持', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // --------------------------------------------------------------------------
  // Sub-case A: S31-P0-ASSET-TIME-ANCHOR — Seasonal narrative + dateless asset -> Turn 1 ISO -> microEdit +8d!
  // --------------------------------------------------------------------------
  const anchorStat = buildInitialStatData();
  anchorStat.世界.时间点 = '菲莉亚娜3年 · 秋 09:00';
  anchorStat.持有.金钱 = 1500;
  anchorStat.持有.资产 = {
    四冠街临街茶点铺: {
      显示名: '四冠街临街茶点铺',
      资产分类: '商铺与公司证券',
      品质: '稀有',
      类型: '商铺',
      位置: '白银城-四冠街',
      状态: '正常营业',
      描述: '午茶客流稳定的临街小铺',
      估值: 32000,
      收益币种: 'primary',
      周期收益: 520,
      收益周期天数: 7,
      上次结算时间: '菲莉亚娜3年 · 秋 09:00',
      累计收益: 0,
      标签: ['经营资产'],
    },
    莫格街数探事务所: {
      显示名: '莫格街数探事务所',
      资产分类: '事务所与爵区地产',
      品质: '稀有',
      类型: '商铺',
      位置: '白银城-莫格街',
      状态: '正常营业',
      描述: '初始时间尚无精确日期的侦探事务所',
      估值: 25000,
      收益币种: 'primary',
      周期收益: 350,
      收益周期天数: 7,
      上次结算时间: '三年前 · 浮行之宫授勋日 19:30',
      累计收益: 0,
      标签: ['经营资产'],
    },
  };

  const envA = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(anchorStat) },
  });
  try {
    mountHtml(envA.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(8);
    const apiA = envA.HOST.__KS_CONSOLE__;
    const statusRoot = envA.document.querySelector('.ks-status-root[data-ks-status="1"]');

    // Turn 1: AI normalizes time to ISO '0003-09-15 09:15' -> VARIABLE_UPDATE_ENDED auto-anchors dateless asset with 0 premature payout!
    const turn1Vars = { stat_data: structuredClone(anchorStat) };
    turn1Vars.stat_data.世界.时间点 = '0003-09-15 09:15';
    envA.stContext.eventSource.emit(envA.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, turn1Vars, true);
    assert.equal(turn1Vars.stat_data.持有.金钱, 1500, 'S31-P0: Turn 1 ISO 规范化锚定时严禁提前发钱');
    assert.equal(
      turn1Vars.stat_data.持有.资产['莫格街数探事务所'].上次结算时间,
      '0003-09-15 09:15',
      'S31-P0: 无日期旧串资产在 Turn 1 ISO 到达后必须自动锚定基准时间',
    );
    await envA.HOST.Mvu.replaceMvuData(turn1Vars, { type: 'message', message_id: 0 });
    apiA.hydrateStatusBar(statusRoot);

    // Advance +8 days via microEditWorldField('time', '0003-09-23 09:15') -> settle button lights up immediately!
    const editRes = await apiA.microEditWorldField('time', '0003-09-23 09:15');
    assert.equal(editRes.ok, true);
    statusRoot.querySelector('[data-ks-tab="inventory"]').click();
    const settleBtn = statusRoot.querySelector('[data-ks-action="settle-assets"]');
    assert.ok(settleBtn && settleBtn.hidden === false, 'S31-P0: 推进 +8 天后状态栏一键领取资产收益按钮必须立即点亮');

    // Claim income -> BOTH assets pay accurately (+520 + 350 = +870), 2nd claim is strictly 0!
    const claim1 = await apiA.settleDueAssetIncomes({ source: 's31-p0-test' });
    assert.equal(claim1.ok, true);
    assert.equal(claim1.settledCount, 2, '两项资产跨 8 天均应准确结算 1 期');
    const afterClaim = Schema.parse(envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(afterClaim.持有.金钱, 2370, '1500 + 520 + 350 = 2370 盎司');
    assert.equal(afterClaim.持有.资产['四冠街临街茶点铺'].累计收益, 520);
    assert.equal(afterClaim.持有.资产['莫格街数探事务所'].累计收益, 350);

    const claim2 = await apiA.settleDueAssetIncomes({ source: 's31-p0-idempotent' });
    assert.equal(claim2.settledCount, 0, '二次触发收租必须严格幂等（0 重发）');
    assert.equal(envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱, 2370);
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Sub-case B: S31-P1-CUSTOM-PLAYER-VISUAL-LEAK — Scoped playerByScope isolation & Canon priority
  // --------------------------------------------------------------------------
  const envScope = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([200, 400, 436, 437]),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envScope);
    await flushMicrotasks(8);
    const apiS = envScope.HOST.__KS_CONSOLE__;
    assert.equal(typeof apiS.getPlayerVisualScopeKey, 'function', 'HOST.__KS_CONSOLE__ 必须导出 getPlayerVisualScopeKey()');

    const spGuState = buildInitialStatData();
    spGuState.身份.姓名 = '顾怀安';
    spGuState.世界.作品ID = 'silver-palace';
    spGuState.世界线.是否是原著主角 = false;
    spGuState.世界线.扮演原著主角ID = '';
    const guScope = apiS.getPlayerVisualScopeKey(spGuState);
    assert.equal(guScope, 'silver-palace::顾怀安');

    const setRes = apiS.setCustomVisualUrl('portrait', 'https://cdn.example.com/gu-huaian.png', '__KS_PLAYER__', guScope);
    assert.equal(setRes.ok, true);

    // 1. Silver Palace 「顾怀安」 -> custom URL!
    const visGu = apiS.resolvePlayerVisual(spGuState);
    assert.equal(visGu.source, 'custom');
    assert.equal(visGu.portraitUrl, 'https://cdn.example.com/gu-huaian.png');

    // 2. Endfield Canon Female Endministrator -> official portrait + splash crop (ZERO hijack!)
    const efEndminState = buildInitialStatData();
    efEndminState.身份.姓名 = '管理员';
    efEndminState.世界.作品ID = 'arknights-endfield';
    efEndminState.世界线.是否是原著主角 = true;
    efEndminState.世界线.扮演原著主角ID = 'EF-CHAR-ENDMIN-F-001';
    const visEndmin = apiS.resolvePlayerVisual(efEndminState);
    assert.equal(visEndmin.source, 'canon', '原著女管理员绝不能被他聊自定义主角立绘覆盖');
    assert.equal(visEndmin.portraitUrl, KS_MEDIA_URLS['arknights-endfield'].portraits['hd-ef_endministrator_f-v.webp']);
    assert.equal(visEndmin.crop, 'splash');

    // 3. Mushoku OC 「林川」 (no custom visual in its scope) -> monogram fallback (ZERO leak!)
    const mtLinState = buildInitialStatData();
    mtLinState.身份.姓名 = '林川';
    mtLinState.世界.作品ID = 'mushoku-tensei';
    mtLinState.世界线.是否是原著主角 = false;
    mtLinState.世界线.扮演原著主角ID = '';
    const visLin = apiS.resolvePlayerVisual(mtLinState);
    assert.equal(visLin.hasPortrait, false, '无职原创角色林川未配置立绘时必须回退首字徽章，严禁串图');

    // 4. Back to Silver Palace 「顾怀安」 -> custom URL intact!
    const visGuAgain = apiS.resolvePlayerVisual(spGuState);
    assert.equal(visGuAgain.source, 'custom');
    assert.equal(visGuAgain.portraitUrl, 'https://cdn.example.com/gu-huaian.png');
  } finally {
    envScope.HOST.__KS_CONSOLE__?.destroy?.();
    envScope.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage 3.1 Round 2 V031-UI-01 & P1-UX-31-01): 动态资产/赠礼样式防 DOMPurify 孤岛化 + 自住非经营资产隐藏营业按钮 + firstVisibleChapter 赠礼门控', async () => {
  // --------------------------------------------------------------------------
  // Sub-case A: V031-UI-01 (#ks-console-style dynamic CSS) & P1-UX-31-01 (operating vs 自住 assets)
  // --------------------------------------------------------------------------
  const assetStat = buildInitialStatData();
  assetStat.世界.时间点 = '0003-09-15 09:30';
  assetStat.持有.金钱 = 1500;
  assetStat.持有.资产 = {
    莫格街数探事务所: {
      显示名: '莫格街数探事务所',
      资产分类: '事务所与爵区地产',
      品质: '稀有',
      类型: '商铺',
      位置: '白银城-莫格街',
      状态: '正常营业',
      描述: '承接白银城委托调查的经营性事务所',
      估值: 25000,
      收益币种: 'primary',
      周期收益: 350,
      收益周期天数: 7,
      上次结算时间: '0003-09-15 09:30',
      累计收益: 700,
      标签: ['经营资产'],
    },
    黑色双马蒸汽轿厢车: {
      显示名: '黑色双马蒸汽轿厢车',
      资产分类: '私人载具与马车',
      品质: '精良',
      类型: '载具',
      位置: '白银城-莫格街车库',
      状态: '自住',
      描述: '私人出行使用的双马蒸汽轿厢车',
      估值: 4800,
      收益币种: 'primary',
      周期收益: 0,
      收益周期天数: 7,
      上次结算时间: '0003-09-15 09:30',
      累计收益: 0,
      标签: ['载具'],
    },
    爵区单身公寓: {
      显示名: '爵区单身公寓',
      资产分类: '事务所与爵区地产',
      品质: '精良',
      类型: '房产',
      位置: '白银城-下爵区',
      状态: '自住',
      描述: '个人起居住所，无对外经营流水',
      估值: 12000,
      收益币种: 'primary',
      周期收益: 0,
      收益周期天数: 7,
      上次结算时间: '0003-09-15 09:30',
      累计收益: 0,
      标签: ['房产'],
    },
  };

  const envCss = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: structuredClone(assetStat) },
  });
  try {
    mountHtml(envCss.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envCss);
    await flushMicrotasks(8);

    const styleEl = envCss.document.getElementById('ks-console-style');
    assert.ok(styleEl, 'V031-UI-01: 必须向 head 注入 #ks-console-style 全局样式表');
    const styleCss = styleEl.textContent || '';

    const requiredSelectors = [
      '.ks-asset-groups',
      '.ks-asset-group',
      '.ks-asset-group-title',
      '.ks-asset-card',
      '.ks-asset-card-meta',
      '.ks-asset-meta-item',
      '.ks-asset-toggle-btn',
      '.ks-asset-settle-btn',
      '.ks-inv-gift-btn',
    ];
    for (const sel of requiredSelectors) {
      assert.ok(
        styleCss.includes(sel),
        `V031-UI-01: #ks-console-style 必须显式声明动态节点选择器 ${sel}（防止 DOMPurify .custom- 前缀孤岛化）`,
      );
    }

    assert.ok(
      /\.ks-asset-toggle-btn[^{]*\{[^}]*appearance\s*:\s*none/i.test(styleCss),
      'V031-UI-01: .ks-asset-toggle-btn 必须声明 appearance:none 消除浏览器默认白底按钮',
    );
    assert.ok(
      /\.ks-asset-settle-btn[^{]*\{[^}]*appearance\s*:\s*none/i.test(styleCss),
      'V031-UI-01: .ks-asset-settle-btn 必须声明 appearance:none',
    );
    assert.ok(
      /\.ks-inv-gift-btn[^{]*\{[^}]*appearance\s*:\s*none/i.test(styleCss),
      'V031-UI-01: .ks-inv-gift-btn 必须声明 appearance:none',
    );
    const metaMatch = styleCss.match(/\.ks-asset-card-meta\s*\{([^}]+)\}/i);
    assert.ok(metaMatch, 'V031-UI-01: #ks-console-style 必须声明 .ks-asset-card-meta 规则块');
    assert.ok(/display\s*:\s*flex/i.test(metaMatch[1]), 'V031-UI-01: .ks-asset-card-meta 必须声明 display:flex');
    assert.ok(/gap\s*:/i.test(metaMatch[1]), 'V031-UI-01: .ks-asset-card-meta 必须声明 gap 避免字段粘连');

    const root = envCss.document.querySelector('.ks-status-root[data-ks-status="1"]');
    envCss.HOST.__KS_CONSOLE__.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="inventory"]').click();

    const opCard = root.querySelector('.ks-asset-card[data-ks-asset-key="莫格街数探事务所"]');
    assert.ok(opCard, '经营性资产「莫格街数探事务所」必须渲染 .ks-asset-card');
    const opToggle = opCard.querySelector('.ks-asset-toggle-btn');
    assert.ok(opToggle, 'P1-UX-31-01: 存在周期收益的经营资产必须渲染 .ks-asset-toggle-btn');
    assert.equal(opToggle.textContent, '暂停营业');
    assert.ok(opCard.querySelectorAll('.ks-asset-meta-item').length >= 3, '经营资产卡片必须渲染多枚 .ks-asset-meta-item 胶囊');

    const carCard = root.querySelector('.ks-asset-card[data-ks-asset-key="黑色双马蒸汽轿厢车"]');
    assert.ok(carCard, '私人载具「黑色双马蒸汽轿厢车」必须渲染 .ks-asset-card');
    assert.equal(
      carCard.querySelector('.ks-asset-toggle-btn'),
      null,
      'P1-UX-31-01: 周期收益=0 且状态为「自住」的私人载具严禁渲染「暂停营业/恢复营业」按钮',
    );

    const aptCard = root.querySelector('.ks-asset-card[data-ks-asset-key="爵区单身公寓"]');
    assert.ok(aptCard, '个人房产「爵区单身公寓」必须渲染 .ks-asset-card');
    assert.equal(
      aptCard.querySelector('.ks-asset-toggle-btn'),
      null,
      'P1-UX-31-01: 周期收益=0 且状态为「自住」的个人住宅严禁渲染「暂停营业/恢复营业」按钮',
    );
    assert.equal(envCss.document._innerHtmlWriteCount, 0);
  } finally {
    envCss.HOST.__KS_CONSOLE__?.destroy?.();
    envCss.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Sub-case B: firstVisibleChapter gift modal gate (Ch4 Mainline hides 露西; Ch5 Mainline & Free Mode show 露西)
  // --------------------------------------------------------------------------
  const mtGateStat = buildInitialStatData();
  mtGateStat.世界.作品ID = 'mushoku-tensei';
  mtGateStat.世界.大版本 = '无职转生';
  mtGateStat.世界.章节号 = 4;
  mtGateStat.世界.当前章节 = '第四章 拉诺亚魔法大学篇';
  mtGateStat.控制.自由模式 = false;
  mtGateStat.持有.背包 = {
    木雕护身符: {
      显示名: '木雕护身符', 数量: 2, 位置: '随身', 描述: '手工雕刻的小挂饰',
      品质: '普通', 类型: '道具', 标签: ['礼物'], 效果: {}, 估值: 15,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  const envMtGate = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([503, 542, 543]),
    initialMvuData: { stat_data: structuredClone(mtGateStat) },
  });
  try {
    mountHtml(envMtGate.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envMtGate);
    await flushMicrotasks(8);
    const apiGate = envMtGate.HOST.__KS_CONSOLE__;
    const rootGate = envMtGate.document.querySelector('.ks-status-root[data-ks-status="1"]');

    const openGiftAndInspect = async () => {
      apiGate.hydrateStatusBar(rootGate);
      rootGate.querySelector('[data-ks-tab="inventory"]').click();
      const btn = rootGate.querySelector('.ks-inv-gift-btn[data-ks-item-action="gift-item"]');
      assert.ok(btn, '应渲染 .ks-inv-gift-btn');
      btn.click();
      await flushMicrotasks(4);
      const overlay = envMtGate.document.querySelector('.ks-overlay');
      const sel = overlay?.querySelector('[data-ks-gift-target="1"]');
      const values = sel ? sel.querySelectorAll('option').map(o => o.value) : [];
      const text = overlay?.textContent || '';
      apiGate.closeOverlay();
      return { values, text };
    };

    // Ch4 Mainline: alive characters (deadFromChapter: null) MUST be kept, while Lucie (firstVisibleChapter: 5) MUST be filtered out!
    const ch4 = await openGiftAndInspect();
    assert.ok(
      ch4.values.length >= 5 && ch4.values.includes('MT-CHAR-ROXY-001'),
      `无职 Ch4 主线赠礼弹窗必须保留 deadFromChapter=null 的在世角色（防 Number(null)===0 误杀全员），实际候选数=${ch4.values.length}`,
    );
    assert.equal(ch4.values.includes('MT-CHAR-LUCIE-001'), false, '无职 Ch4 主线赠礼下拉必须过滤 MT-CHAR-LUCIE-001');
    assert.equal(ch4.text.includes('露西'), false, '无职 Ch4 主线模式赠礼弹窗必须过滤未出场角色露西 (firstVisibleChapter: 5)');

    // Ch5 Mainline: Lucie MUST appear!
    const ch5Stat = structuredClone(mtGateStat);
    ch5Stat.世界.章节号 = 5;
    await envMtGate.HOST.Mvu.replaceMvuData({ stat_data: ch5Stat }, { type: 'message', message_id: 0 });
    const ch5 = await openGiftAndInspect();
    assert.ok(ch5.values.includes('MT-CHAR-LUCIE-001') && ch5.text.includes('露西'), '无职 Ch5 主线模式赠礼弹窗应恢复显示露西');

    // Ch6 Mainline: deceased Paul (deadFromChapter: 6) MUST be filtered out while Lucie stays visible!
    const ch6Stat = structuredClone(mtGateStat);
    ch6Stat.世界.章节号 = 6;
    await envMtGate.HOST.Mvu.replaceMvuData({ stat_data: ch6Stat }, { type: 'message', message_id: 0 });
    const ch6 = await openGiftAndInspect();
    assert.equal(ch6.values.includes('MT-CHAR-PAUL-001'), false, '无职 Ch6 主线赠礼下拉必须过滤已故角色保罗 (deadFromChapter: 6)');
    assert.ok(ch6.values.includes('MT-CHAR-LUCIE-001'), '无职 Ch6 主线赠礼下拉应保留露西');

    // Ch4 Free Mode: Lucie MUST appear!
    const ch4FreeStat = structuredClone(mtGateStat);
    ch4FreeStat.控制.自由模式 = true;
    await envMtGate.HOST.Mvu.replaceMvuData({ stat_data: ch4FreeStat }, { type: 'message', message_id: 0 });
    const ch4Free = await openGiftAndInspect();
    assert.ok(ch4Free.values.includes('MT-CHAR-LUCIE-001') && ch4Free.text.includes('露西'), '无职 Ch4 自由模式应解除章节剧透门控并显示露西');
  } finally {
    envMtGate.HOST.__KS_CONSOLE__?.destroy?.();
    envMtGate.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.2 任务二方案A + 任务三头部去重): 方案A大背景立绘 DOMPurify 免疫样式/页签切换/双层过渡/多楼层零回弹 + 雾宁/佩丽卡/互异身份去重', async () => {
  // --------------------------------------------------------------------------
  // 1. Option A HTML shell contract
  // --------------------------------------------------------------------------
  assert.equal(STATUS_SHELL_HTML.includes('.ks-status-role-portrait-box'), false, '方案 A: status-bar-shell.html 严禁残留 .ks-status-role-portrait-box');
  assert.equal(STATUS_SHELL_HTML.includes('roleShowcasePortrait'), false, '方案 A: status-bar-shell.html 严禁残留 roleShowcasePortrait');
  assert.ok(STATUS_SHELL_HTML.includes('ks-status-avatar-frame'), '方案 A: 必须保留姓名旁 48×48 头像框 .ks-status-avatar-frame');
  assert.ok(STATUS_SHELL_HTML.includes('data-ks-player-portrait-box="1"'), '方案 A: 必须保留概览页 88×116 主角立绘小框');

  // --------------------------------------------------------------------------
  // 2. Runtime Option A backdrop engine + multi-floor 0 bounce-back + #ks-console-style DOMPurify rules + Task 3 dedupeRoleHeaderMeta
  // --------------------------------------------------------------------------
  const stat = buildInitialStatData();
  stat.世界.作品ID = 'silver-palace';
  stat.世界.大版本 = '白银之城';
  stat.世界.章节号 = 2;
  stat.身份.姓名 = '海基';
  stat.世界线.是否是原著主角 = true;
  stat.世界线.扮演原著主角ID = 'SP-CHAR-HUGIN-001';
  stat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleStub({
      显示名: '雾宁',
      称号: '数探事务所侦探',
      势力: '数探事务所 (S.T.A.T.S.)',
      身份标签: '数探事务所 (S.T.A.T.S.) 侦探',
      当前在场: true,
      初始装备已载入: true,
    }),
    'SP-CHAR-CINDERELLA-001': makeRoleStub({
      显示名: '灰姑娘',
      称号: '镜廊访客',
      势力: '白银城',
      当前在场: true,
      初始装备已载入: true,
    }),
  };

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([220, 224]),
    initialMvuData: { stat_data: structuredClone(stat) },
  });
  // Add a 2nd assistant floor so we verify multi-floor backdrop independence (0 bounce-back!)
  env.chat.push({
    is_user: false,
    is_system: false,
    mes: '楼层 1 叙事内容',
    swipe_id: 0,
    variables: [{ stat_data: structuredClone(stat) }],
  });

  try {
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    mountHtml(mes0, STATUS_SHELL_HTML);
    env.document.body.appendChild(mes0);

    const mes1 = env.document.createElement('div');
    mes1.className = 'mes';
    mes1.setAttribute('mesid', '1');
    mountHtml(mes1, STATUS_SHELL_HTML);
    env.document.body.appendChild(mes1);

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.dedupeRoleHeaderMeta, 'function', 'HOST.__KS_CONSOLE__ 必须导出 dedupeRoleHeaderMeta()');
    assert.equal(typeof api.syncStatusRootBackdrop, 'function', 'HOST.__KS_CONSOLE__ 必须导出 syncStatusRootBackdrop()');

    // A. #ks-console-style DOMPurify-immune CSS guards
    const styleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(styleCss.includes('[data-ks-has-portrait="true"]'), '方案 A: #ks-console-style 必须包含 [data-ks-has-portrait="true"] 属性选择器');
    assert.ok(
      /\[data-ks-has-portrait="true"\][^{]*\[data-field="portrait"\][^{]*\{[^}]*opacity\s*:\s*1\b/i.test(styleCss),
      '方案 A: #ks-console-style 必须将激活态 [data-field="portrait"] 设为 opacity:1',
    );
    assert.ok(styleCss.includes('.ks-status-portrait-scrim'), '方案 A: #ks-console-style 必须包含 .ks-status-portrait-scrim 轻蒙版规则');
    assert.ok(styleCss.includes('.ks-portrait-layer-prev'), '方案 A: #ks-console-style 必须包含 .ks-portrait-layer-prev 双层淡出规则');
    assert.ok(
      /\[data-ui-visible="false"\][^{]*\.ks-status-portrait-scrim[^{]*\{[^}]*opacity\s*:\s*0\b/i.test(styleCss)
        && /\[data-ui-visible="false"\][^{]*\[data-field="portrait"\][^{]*\{[^}]*object-fit\s*:\s*contain/i.test(styleCss),
      '方案 A: #ks-console-style 必须包含纯欣赏模式 [data-ui-visible="false"] 的 scrim opacity:0 与 object-fit:contain',
    );

    // B. Backdrop sync on hydrate, tab switch (overview <-> roles), dual-layer portraitPrev crossfade, zero worldScene clash, 0 bounce-back!
    const root0 = mes0.querySelector('.ks-status-root[data-ks-status="1"]');
    const root1 = mes1.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root0);
    api.hydrateStatusBar(root1);

    const stage1 = root1.querySelector('[data-field="portraitStage"]');
    const curr1 = root1.querySelector('[data-field="portrait"]');
    const prev1 = root1.querySelector('[data-field="portraitPrev"]');
    assert.ok(stage1 && curr1 && prev1, '状态栏舞台必须包含 portraitStage / portrait / portraitPrev');

    // Overview tab: Hugin canon player portrait active -> data-ks-has-portrait="true" & worldScene backgroundImage cleared!
    assert.equal(root1.getAttribute('data-ks-has-portrait'), 'true', '概览页有主角立绘时必须设置 data-ks-has-portrait="true"');
    assert.equal(stage1.style.backgroundImage || '', '', '单人背景立绘激活时必须清空 portraitStage.style.backgroundImage 防止世界群像底图打架');
    const overviewSrc = curr1.src;
    assert.ok(overviewSrc.startsWith('https://pic.91qubaobao.com/i/'), '概览页大背景立绘应加载海基主角官图');
    curr1.onload?.({});
    await flushMicrotasks(2);

    // Switch root1 -> roles tab -> Munin portrait waits for decode before crossfade (v0.4.2 R2 A-P1-2)!
    root1.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(root1.getAttribute('data-ks-has-portrait'), 'true');
    assert.equal(stage1.style.backgroundImage || '', '', '切至角色页后 portraitStage.style.backgroundImage 仍必须为空');
    root1.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    const muninSrc = curr1.src;
    assert.notEqual(muninSrc, overviewSrc, '从 overview 切至 roles 后大背景立绘必须实时切为当前同伴（雾宁）立绘');
    assert.equal(curr1.style.opacity, '0', 'A-P1-2 Wait-for-Decode: 新立绘未解码完成前 curr1 必须置 opacity=0 抑制旧 GPU 位图残留');
    assert.equal(prev1.hidden, false, 'A-P1-2: 解码期间 prev1 必须继续承接上一张可见立绘');
    assert.equal(prev1.classList.contains('is-fading-out'), false, 'A-P1-2: 新图 onload 前 prev1 严禁提前启动淡出');
    curr1.onload?.({});
    await flushMicrotasks(2);
    assert.equal(curr1.style.opacity || '', '', 'A-P1-2: 雾宁立绘 onload 后必须立即显露 curr1');
    assert.equal(prev1.classList.contains('is-fading-out'), true, 'A-P1-2: 雾宁立绘 onload 后 prev1 必须启动 .is-fading-out 淡出');

    // Live DOM check on real SP-CHAR-MUNIN-001: Task 3 zero-duplicate header & hidden subtitle!
    const liveMuninCodename = root1.querySelector('[data-field="roleCodename"]')?.textContent || '';
    const liveMuninRoleTag = root1.querySelector('[data-field="characterRoles"]')?.textContent || '';
    const liveMuninSub = root1.querySelector('[data-field="characterSubtitle"]');
    const nonEmptyMuninPills = [liveMuninCodename, liveMuninRoleTag].filter(Boolean);
    assert.equal(nonEmptyMuninPills.length, 1, `雾宁真实渲染主标题行仅应保留 1 枚非空胶囊，实际：${JSON.stringify(nonEmptyMuninPills)}`);
    assert.equal(liveMuninSub?.hidden, true, '雾宁无独立副标题信息时 [data-field="characterSubtitle"] 必须 hidden=true（零重复、零空白行）');

    // Switch role on root1 from Munin to Cinderella -> Wait-for-Decode pre-hold + post-onload crossfade; root0 stays unaffected!
    const root0SrcBefore = root0.querySelector('[data-field="portrait"]').src;
    root1.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    const cindySrc = curr1.src;
    assert.notEqual(cindySrc, muninSrc, '切换为灰姑娘后大背景立绘必须切换为灰姑娘立绘');
    assert.equal(stage1.style.backgroundImage || '', '', '切换角色后仍必须保持 portraitStage.style.backgroundImage 清空');
    assert.equal(prev1.hidden, false, '切换角色大背景立绘时 [data-field="portraitPrev"] 必须承接雾宁立绘');
    assert.equal(prev1.src, muninSrc, '[data-field="portraitPrev"] 必须承接上一张立绘 URL 做平滑淡出');
    assert.equal(curr1.style.opacity, '0', 'A-P1-2: 灰姑娘立绘 onload 前 curr1 必须抑制旧位图');
    assert.equal(prev1.classList.contains('is-fading-out'), false, 'A-P1-2: 灰姑娘立绘 onload 前 prev1 保持稳态不提前淡出');
    curr1.onload?.({});
    await flushMicrotasks(2);
    assert.equal(curr1.style.opacity || '', '', 'A-P1-2: 灰姑娘立绘 onload 后立即显露 curr1');
    assert.equal(prev1.classList.contains('is-fading-out'), true, '[data-field="portraitPrev"] 在新图 onload 后必须带有 .is-fading-out 淡出类');

    // Multi-floor isolation: root0 did NOT bounce or get hijacked by root1's switch!
    assert.equal(root0.querySelector('[data-field="portrait"]').src, root0SrcBefore, '楼层 1 切角色时楼层 0 大背景立绘必须保持独立零回弹');

    // Switch root1 back to overview tab -> backdrop reverts to player portrait (Hugin) and holds Cinderella until decode!
    root1.querySelector('[data-ks-tab="overview"]').click();
    assert.equal(curr1.src, overviewSrc, '从 roles 切回 overview 后大背景立绘必须实时切回主角立绘');
    assert.equal(prev1.src, cindySrc, '切回 overview 时 portraitPrev 应承接刚离开的灰姑娘立绘平滑淡出');
    curr1.onload?.({});
    await flushMicrotasks(2);
    assert.equal(prev1.classList.contains('is-fading-out'), true);
    assert.equal(stage1.style.backgroundImage || '', '');

    // C. Task 3 dedupeRoleHeaderMeta unit matrix (雾宁 3-way dup / 佩丽卡 V031-UI-03 / 阿尔法 distinct multi-identities / all-empty fallback)
    const muninMeta = api.dedupeRoleHeaderMeta({
      displayName: '雾宁',
      codename: '数探事务所侦探',
      identityTag: '数探事务所 (S.T.A.T.S.) 侦探',
      faction: '数探事务所 (S.T.A.T.S.)',
    });
    const muninPills = [muninMeta.headerCodename, muninMeta.headerRoleTag].filter(Boolean);
    assert.deepEqual(muninPills, ['数探事务所 (S.T.A.T.S.) 侦探'], '雾宁 3 连重复必须收敛为唯一更完整标签「数探事务所 (S.T.A.T.S.) 侦探」');
    assert.equal(muninMeta.characterSubtitle, '');
    assert.equal(muninMeta.subtitleHidden, true);

    const perlicaMeta = api.dedupeRoleHeaderMeta({
      displayName: '佩丽卡',
      codename: '终末地监督',
      identityTag: '终末地工业监督 · 发言人',
      faction: '终末地工业',
    });
    const perlicaPills = [perlicaMeta.headerCodename, perlicaMeta.headerRoleTag].filter(Boolean);
    assert.deepEqual(perlicaPills, ['终末地工业监督 · 发言人'], 'V031-UI-03: 佩丽卡嵌套重复称号必须收敛为唯一标签「终末地工业监督 · 发言人」');
    assert.equal(perlicaMeta.characterSubtitle, '');
    assert.equal(perlicaMeta.subtitleHidden, true);

    const alphaMeta = api.dedupeRoleHeaderMeta({
      displayName: '阿尔法',
      codename: '七影首席',
      identityTag: '四越商会会长',
      faction: '暗影庭园',
    });
    assert.equal(alphaMeta.headerCodename, '七影首席', '真正互异的双身份主称号必须完整保留');
    assert.equal(alphaMeta.headerRoleTag, '四越商会会长', '真正互异的双身份次标签必须完整保留');
    assert.equal(alphaMeta.characterSubtitle, '暗影庭园', '未被主标题覆盖的独立势力必须保留在副标题');
    assert.equal(alphaMeta.subtitleHidden, false);

    const emptyMeta = api.dedupeRoleHeaderMeta({
      displayName: '无名旅人',
      codename: '',
      identityTag: '',
      faction: '',
    });
    assert.equal(emptyMeta.characterSubtitle, '旅途同伴', '全空元信息应优雅回退「旅途同伴」');
    assert.equal(emptyMeta.subtitleHidden, false);

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.2 Round 2 V032-UI-01..04): topbar-before-stageBody DOM 契约 + 双端 CSS 构图/对比度/纯赏图单放大钮/窄屏徽章防孤字守卫', async () => {
  const env = createMockHost({
    worldbookEntries: buildStage2WorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(6);

    const root = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    assert.ok(root, '必须成功挂载 .ks-status-root[data-ks-status="1"]');

    // 1. V032-UI-01: DOM order & nesting — .ks-status-topbar strictly BEFORE [data-ks-stage-body="1"], and [data-field="portraitStage"] strictly INSIDE it!
    const topbar = root.querySelector('.ks-status-topbar');
    const stageBody = root.querySelector('.ks-status-stage-body[data-ks-stage-body="1"]');
    assert.ok(topbar && stageBody, 'V032-UI-01: 状态栏必须包含 .ks-status-topbar 与 .ks-status-stage-body[data-ks-stage-body="1"]');
    const directKids = root.childNodes.filter(n => n.nodeType === 1);
    const topbarIdx = directKids.indexOf(topbar);
    const stageBodyIdx = directKids.indexOf(stageBody);
    assert.ok(topbarIdx >= 0 && stageBodyIdx > topbarIdx, `V032-UI-01: .ks-status-topbar (${topbarIdx}) 必须位于 [data-ks-stage-body="1"] (${stageBodyIdx}) 之前，杜绝顶栏压脸`);
    const portraitStage = stageBody.querySelector('[data-field="portraitStage"]');
    assert.ok(portraitStage, 'V032-UI-01: [data-field="portraitStage"] 必须严格位于 [data-ks-stage-body="1"] 内部');
    assert.equal(topbar.querySelector('[data-field="portraitStage"]'), null, 'V032-UI-01: [data-field="portraitStage"] 不得位于 topbar 内');
    assert.ok(stageBody.querySelector('[data-field="portraitZoomHint"]'), 'V032-UI-03: 模板需声明 [data-field="portraitZoomHint"]');

    const consoleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(consoleCss.length > 500, '必须向 head 注入 #ks-console-style 全局样式表');

    // Dual-side parity audit across BOTH status-bar-shell.html AND #ks-console-style (DOMPurify-immune mirror)
    for (const [label, cssText] of [
      ['status-bar-shell.html', STATUS_SHELL_HTML],
      ['02_ks_console.js #ks-console-style', consoleCss],
    ]) {
      // V032-UI-01: stage-body + 3 crop object-positions + collapsed hide rule
      assert.ok(
        cssText.includes('[data-ks-stage-body="1"]') && cssText.includes('.ks-status-stage-body'),
        `V032-UI-01 (${label}): 必须声明 [data-ks-stage-body="1"] 与 .ks-status-stage-body 样式`,
      );
      assert.ok(
        /\[data-ks-portrait-crop="fullbody"\][^{]*\{[^}]*object-position\s*:\s*50%\s+0%/i.test(cssText),
        `V032-UI-01 / Phase 3 (${label}): fullbody 构图必须设为 object-position: 50% 0% 防顶部切头`,
      );
      assert.ok(
        /\[data-ks-portrait-crop="splash"\][^{]*\{[^}]*object-position\s*:\s*50%\s+10%/i.test(cssText),
        `V032-UI-01 (${label}): splash 构图必须设为 object-position: 50% 10%`,
      );
      assert.ok(
        /\[data-ks-portrait-crop="headshot"\][^{]*\{[^}]*object-position\s*:\s*50%\s+12%/i.test(cssText),
        `V032-UI-01 (${label}): headshot 构图必须设为 object-position: 50% 12%`,
      );
      assert.ok(
        /\[data-collapsed="true"\][^{]*\.ks-status-stage-body[^{]*\{[^}]*display\s*:\s*none/i.test(cssText),
        `V032-UI-01 (${label}): 折叠态 [data-collapsed="true"] 必须隐藏 .ks-status-stage-body`,
      );

      // V032-UI-02: active rail deep cyan glass + attitude soft backing + <=720px .60 opacity boost
      assert.ok(
        /\.ks-rail-item\.is-active[^{]*\{[^}]*rgba\(12,\s*45,\s*72,\s*\.86\)/i.test(cssText),
        `V032-UI-02 (${label}): .ks-rail-item.is-active 必须使用深青玻璃实底 rgba(12,45,72,.86)`,
      );
      assert.ok(
        /\.ks-status-attitude[^{]*\{[^}]*padding\s*:\s*6px\s+9px[^}]*background\s*:\s*rgba\((?:11,\s*17,\s*32,\s*\.76|15,\s*23,\s*42,\s*\.46)\)/i.test(cssText)
          && /\.ks-status-attitude[^{]*\{[^}]*background\s*:\s*rgba\(11,\s*17,\s*32,\s*\.76\)/i.test(cssText),
        `V032-UI-02 / Phase 3 (${label}): .ks-status-attitude 必须具备 padding:6px 9px 与高可读 rgba(11,17,32,.76) 内衬底`,
      );
      const media720 = cssText.match(/@media\s*\(max-width\s*:\s*720px\)\s*\{([^\n]+)\}/i);
      assert.ok(
        media720 && /rgba\(11,\s*17,\s*32,\s*\.82\)/i.test(media720[1]),
        `V032-UI-02 / Phase 3 (${label}): @media (max-width:720px) 关闭 backdrop-filter 时必须将卡片不透明度提升至 rgba(11,17,32,.82)`,
      );

      // V032-UI-03: pure-art mode MUST force-hide .ks-status-portrait-zoom-hint & [data-field="portraitZoomHint"]
      assert.ok(
        /\[data-ui-visible="false"\][^{]*\.ks-status-portrait-zoom-hint[^{]*\[data-field="portraitZoomHint"\][^{]*\{[^}]*display\s*:\s*none\s*!important/i.test(cssText),
        `V032-UI-03 (${label}): 纯赏图 [data-ui-visible="false"] 下必须强制 display:none!important 隐藏 .ks-status-portrait-zoom-hint 与 [data-field="portraitZoomHint"]`,
      );

      // V032-UI-04: <=480px .ks-status-role 10.5px anti-orphan wrap
      const media480 = cssText.match(/@media\s*\(max-width\s*:\s*480px\)\s*\{([^\n]+)\}/i);
      assert.ok(
        media480 && /\.ks-status-role[^{]*\{[^}]*font-size\s*:\s*10\.5px/i.test(media480[1]),
        `V032-UI-04 (${label}): @media (max-width:480px) 必须声明 .ks-status-role { font-size:10.5px } 防止 390px 徽章孤字换行`,
      );
    }

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.4 方案 B 纯标尺同口径 + V032-AI-01 态度/心里话纯 UI 遮罩): 0信用点隐身/旧存档留存/抽卡券分栏/身家剔除抽卡券 + 零篡改 MVU 剧透词过滤', async () => {
  // --------------------------------------------------------------------------
  // Sub-case A: Plan B pure-ruler status bar (0 credit hidden vs legacy >0 shown, cross_beacon gacha pill, cash/total excluding gacha!)
  // --------------------------------------------------------------------------
  const freshStat = buildInitialStatData();
  freshStat.世界.作品ID = 'silver-palace';
  freshStat.世界.大版本 = '白银之城';
  freshStat.世界.章节号 = 1;
  freshStat.控制.自由模式 = false;
  freshStat.持有.金钱 = 1500;
  freshStat.持有.标准信用点 = 0;
  freshStat.持有.多币种 = { stocks: 0, antique_coin: 0, cross_beacon: 10 };
  freshStat.持有.资产 = {};
  freshStat.角色状态 = {
    'SP-CHAR-CINDERELLA-001': makeRoleStub({
      显示名: '灰姑娘',
      当前在场: true,
      初始装备已载入: true,
      当前态度: '表面客气疏离。她暗中盯着活体提银与砾区工厂的去向。',
      心里话: '绝不能让人发现双子禁忌手术和活体实验的真相！',
    }),
  };

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([224]),
    initialMvuData: { stat_data: structuredClone(freshStat) },
  });

  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.computeExchangeQuote, 'function', 'HOST.__KS_CONSOLE__ 必须导出 computeExchangeQuote 别名');

    const root = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);

    // 1. Plan B fresh save (标准信用点 === 0)
    root.querySelector('[data-ks-tab="inventory"]').click();
    const curBox = root.querySelector('[data-field="currencies"]');
    const curText = curBox?.textContent || '';
    assert.equal(curBox.querySelector('[data-ks-legacy-credit="1"]'), null, '方案 B: 标准信用点===0 时严禁渲染标准信用点胶囊');
    assert.equal(curBox.querySelector('[data-ks-currency-id="standard_credit"]'), null);
    assert.ok(/1,?500/.test(curText) && /3,?000\s*◈/.test(curText), `主货币旁必须显示 ≈ 3,000 ◈ 参考估值，实际：${curText}`);
    assert.equal(curText.includes('古董币'), false, '方案 B: 余额为 0 的特殊货币不得噪音展示');
    const gachaPill = curBox.querySelector('.ks-currency-gacha');
    assert.ok(gachaPill && gachaPill.textContent.includes('抽卡券') && gachaPill.textContent.includes('10'), '方案 B: 跨界信标必须使用 .ks-currency-gacha 独立抽卡券样式');

    const portText = root.querySelector('[data-field="portfolioSummary"]')?.textContent || '';
    assert.ok(/3,?000\s*◈/.test(portText) && portText.includes('不含抽卡券'), `总身家估值必须严格剔除 10 枚抽卡券（3,000 ◈ 而非 13,000 ◈），实际：${portText}`);
    assert.equal(/13,?000/.test(portText), false, '总身家严禁混入抽卡券 10,000 ◈');

    // 2. Plan B legacy save (标准信用点 === 12.75 & stocks === 2)
    const legacyStat = structuredClone(freshStat);
    legacyStat.持有.标准信用点 = 12.75;
    legacyStat.持有.多币种 = { stocks: 2, antique_coin: 0, cross_beacon: 10 };
    await env.HOST.Mvu.replaceMvuData({ stat_data: legacyStat }, { type: 'message', message_id: 0 });
    api.hydrateStatusBar(root);
    const legacyPill = curBox.querySelector('[data-ks-legacy-credit="1"]');
    assert.ok(legacyPill && legacyPill.textContent.includes('旧版留存') && legacyPill.textContent.includes('12.75'), '旧存档标准信用点>0 时应显示柔和留存胶囊');
    assert.ok(curBox.textContent.includes('证券') || curBox.textContent.includes('2'), '余额>0 的特殊货币应正常显示');
    const legacyPortText = root.querySelector('[data-field="portfolioSummary"]')?.textContent || '';
    assert.ok(/7,?012\.75\s*◈/.test(legacyPortText), `含 12.75 旧信用点 + 2 证券(4000◈) + 1500盎司(3000◈) 总身家必须为 7,012.75 ◈（仍不含抽卡券），实际：${legacyPortText}`);

    // 3. V032-AI-01: Pure-UI spoiler mask on characterAttitude & innerThought (ZERO MVU source mutation!)
    root.querySelector('[data-ks-tab="roles"]').click();
    const attText = root.querySelector('[data-field="characterAttitude"]')?.textContent || '';
    const thoughtText = root.querySelector('[data-field="innerThought"]')?.textContent || '';
    for (const forbidden of ['活体实验', '活体提银', '砾区工厂', '双子禁忌手术']) {
      assert.equal(attText.includes(forbidden), false, `V032-AI-01: 剧透遮罩态下 characterAttitude 严禁泄露「${forbidden}」，实际：${attText}`);
      assert.equal(thoughtText.includes(forbidden), false, `V032-AI-01: 剧透遮罩态下 innerThought 严禁泄露「${forbidden}」，实际：${thoughtText}`);
    }
    assert.ok(attText.includes('表面客气疏离'), `V032-AI-01: 非剧透干净句应予以保留，实际：${attText}`);
    assert.ok(thoughtText.includes('随剧情推进解锁'), `V032-AI-01: 全句含剧透词的心里话应优雅遮罩为「随剧情推进解锁」，实际：${thoughtText}`);

    // Verify MVU source data was NEVER mutated!
    const liveMvuRole = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(liveMvuRole.当前态度.includes('活体提银'), 'V032-AI-01: 遮罩必须为纯 UI 层，绝不篡改 MVU 源数据 当前态度');
    assert.ok(liveMvuRole.心里话.includes('双子禁忌手术'), 'V032-AI-01: 遮罩必须为纯 UI 层，绝不篡改 MVU 源数据 心里话');

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.4 Phase 3 对抗永久回归): syncWorldbook 主线拦截未出生露西与退场角色、clearLocalVisualCache 保留 phone_wp_*、多楼层防串选与用户发话后最新AI仍可编辑、阿尔法段词根去重与 .custom-ks-* 三保险', async () => {
  // 1. syncWorldbook Mainline gating: Mushoku Ch4 disables unborn Lucie (582/583), Endfield Ch4 disables deceased Ruanyi (488/489)
  const mtCh4 = buildInitialStatData();
  mtCh4.世界.作品ID = 'mushoku-tensei';
  mtCh4.世界.大版本 = '无职转生';
  mtCh4.世界.章节号 = 4;
  mtCh4.控制.自由模式 = false;
  mtCh4.角色状态 = {};
  const wbMt = loadManifestWorldbookEntries([503, 542, 543, 582, 583]);
  const envWb = createMockHost({
    worldbookEntries: wbMt,
    initialMvuData: { stat_data: mtCh4 },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-p3-wb-gate' },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envWb);
    await flushMicrotasks(8);
    await envWb.HOST.__KS_CONSOLE__.syncWorldbook();
    const afterMt = envWb.worldbooks.get('KinderSurprise') || [];
    for (const uid of [582, 583]) {
      const e = afterMt.find(x => Number(x.uid) === uid);
      assert.ok(e, `应存在世界书条目 ${uid}`);
      assert.equal(e.enabled, false, `WB-A#1: 无职 Ch4 主线未入队角色露西 (${uid}) 必须被 syncWorldbook 强关`);
    }
  } finally {
    envWb.HOST.__KS_CONSOLE__?.destroy?.();
    envWb.cleanupAllTimers();
  }

  const efCh4 = buildInitialStatData();
  efCh4.世界.作品ID = 'arknights-endfield';
  efCh4.世界.大版本 = '明日方舟：终末地';
  efCh4.世界.章节号 = 4;
  efCh4.控制.自由模式 = false;
  efCh4.角色状态 = {};
  const wbEf = loadManifestWorldbookEntries([400, 488, 489]);
  const envEf = createMockHost({
    worldbookEntries: wbEf,
    initialMvuData: { stat_data: efCh4 },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-p3-wb-ef' },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envEf);
    await flushMicrotasks(8);
    await envEf.HOST.__KS_CONSOLE__.syncWorldbook();
    const afterEf = envEf.worldbooks.get('KinderSurprise') || [];
    for (const uid of [488, 489]) {
      const e = afterEf.find(x => Number(x.uid) === uid);
      assert.ok(e, `应存在世界书条目 ${uid}`);
      assert.equal(e.enabled, false, `WB-A#1: 终末地 Ch4 已退场角色 (${uid}, deadFromChapter:4) 必须被 syncWorldbook 强关`);
    }
  } finally {
    envEf.HOST.__KS_CONSOLE__?.destroy?.();
    envEf.cleanupAllTimers();
  }

  // 2. clearLocalVisualCache preserves phone_wp_* & persona_* keys in shared IDB + multi-floor read-only + Alpha segment dedupe + .custom-ks-* triple insurance + cashoutLegacyCredits!
  const idbStore = new Map([
    ['local_background_1', 'data:image/png;base64,AAA'],
    ['local___KS_PLAYER__::chat1', 'data:image/png;base64,BBB'],
    ['local_SP-CHAR-MUNIN-001', 'data:image/png;base64,CCC'],
    ['phone_wp_custom_1', 'data:image/png;base64,KEEP_PHONE'],
    ['persona_avatar_1', 'data:image/png;base64,KEEP_PERSONA'],
  ]);
  const makeReq = resultFn => {
    const req = { result: undefined, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = resultFn();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
      }
    });
    return req;
  };
  const fakeIdb = {
    open: () => makeReq(() => ({
      objectStoreNames: { contains: () => true },
      createObjectStore: () => {},
      transaction: () => {
        const tx = {
          oncomplete: null,
          onerror: null,
          objectStore: () => ({
            getAllKeys: () => makeReq(() => [...idbStore.keys()]),
            delete: key => makeReq(() => { idbStore.delete(key); return undefined; }),
            clear: () => { throw new Error('clearLocalVisualCache 严禁调用 store.clear() 误删小手机壁纸'); },
          }),
        };
        setTimeout(() => tx.oncomplete?.(), 5);
        return tx;
      },
    })),
  };

  const statMulti = buildInitialStatData();
  statMulti.持有.金钱 = 1500;
  statMulti.持有.标准信用点 = 12.75;
  statMulti.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleStub({ 显示名: '雾宁', 当前在场: true, 初始装备已载入: true }),
    'SP-CHAR-CINDERELLA-001': makeRoleStub({ 显示名: '灰姑娘', 当前在场: true, 初始装备已载入: true }),
  };
  const env2 = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([220, 224]),
    initialMvuData: { stat_data: structuredClone(statMulti) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-p3-multi-idb' },
  });
  env2.HOST.indexedDB = fakeIdb;
  // Floor 0 = old AI, Floor 1 = latest AI, Floor 2 = trailing User message (must NOT lock Floor 1 AI!)
  env2.chat.push({ is_user: false, is_system: false, mes: 'AI floor 1', swipe_id: 0, variables: [{ stat_data: structuredClone(statMulti) }] });
  env2.chat.push({ is_user: true, is_system: false, mes: 'User message floor 2' });

  try {
    for (const mid of ['0', '1']) {
      const m = env2.document.createElement('div');
      m.className = 'mes';
      m.setAttribute('mesid', mid);
      mountHtml(m, STATUS_SHELL_HTML);
      env2.document.body.appendChild(m);
    }
    await runScriptInMockHost('src/scripts/02_ks_console.js', env2);
    await flushMicrotasks(8);
    const api = env2.HOST.__KS_CONSOLE__;

    // A. clearLocalVisualCache deletes ONLY Console keys & keeps phone_wp_* / persona_* intact!
    await api.clearLocalVisualCache();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(idbStore.has('local_background_1'), false, '应清理 Console 背景键');
    assert.equal(idbStore.has('local___KS_PLAYER__::chat1'), false, '应清理 Console 主角立绘键');
    assert.equal(idbStore.has('local_SP-CHAR-MUNIN-001'), false, '应清理 Console 角色立绘键');
    assert.equal(idbStore.get('phone_wp_custom_1'), 'data:image/png;base64,KEEP_PHONE', 'A#4: clearLocalVisualCache 严禁误删小手机壁纸 phone_wp_*');
    assert.equal(idbStore.get('persona_avatar_1'), 'data:image/png;base64,KEEP_PERSONA', 'A#4: clearLocalVisualCache 严禁误删常驻人设 persona_*');

    // B. Multi-floor read-only (trailing User floor 2 MUST NOT lock latest AI floor 1; old AI floor 0 stays read-only!)
    const roots = env2.document.querySelectorAll('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(roots[0]);
    api.hydrateStatusBar(roots[1]);
    assert.equal(roots[0].getAttribute('data-ks-readonly'), 'true', '历史 AI 楼层 0 必须锁定只读');
    assert.equal(roots[1].getAttribute('data-ks-readonly'), 'false', 'A#9: 用户发话后最新 AI 楼层 1 仍必须保持可编辑');

    // Clicking role on historical floor 0 MUST NOT hijack latest floor 1's selected role!
    roots[1].querySelector('[data-ks-tab="roles"]').click();
    roots[1].querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    roots[0].querySelector('[data-ks-tab="roles"]').click();
    roots[0].querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    api.hydrateStatusBar(roots[1]);
    assert.ok((roots[1].querySelector('[data-field="name"]')?.textContent || '').includes('雾宁'), '历史楼层点选角色严禁串改最新楼层选中角色');

    // C. Segment-root deduplication on Alpha ('七影第一席' + '暗影庭园 · 第一席' -> '暗影庭园 · 七影第一席', no duplicate 第一席!)
    const alphaMerged = api.dedupeRoleHeaderMeta({
      displayName: '阿尔法',
      codename: '七影第一席',
      identityTag: '暗影庭园 · 第一席',
      faction: '暗影庭园',
    });
    const alphaJoined = [alphaMerged.headerCodename, alphaMerged.headerRoleTag].filter(Boolean).join(' / ');
    assert.equal((alphaJoined.match(/第一席/g) || []).length, 1, `阿尔法词根段去重后「第一席」仅可出现 1 次，实际：${alphaJoined}`);
    assert.ok(alphaJoined.includes('暗影庭园') && alphaJoined.includes('七影第一席'), `应保留合并后的「暗影庭园 · 七影第一席」，实际：${alphaJoined}`);

    // D. #ks-console-style DOMPurify triple-insurance rules
    const css = env2.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(/\[data-ks-has-portrait="true"\][^{]*\.ks-status-avatar-frame[^{]*\{[^}]*display\s*:\s*none/i.test(css), '有背景立绘时必须隐藏冗余方头像');
    assert.ok(/rgba\(11,\s*17,\s*32,\s*\.76\)/i.test(css), '玻璃卡片不透明度必须提至 .76');
    assert.ok(css.includes('.custom-ks-status-section') && css.includes('.ks-btn-danger'), '#ks-console-style 必须包含 .custom-ks-* 与 .ks-btn-danger');

    // E. cashoutLegacyCredits zeroes fractional 12.75 ◈ -> +7 Oz!
    const cashRes = await api.cashoutLegacyCredits();
    assert.equal(cashRes.ok, true);
    const afterCash = env2.HOST.Mvu.getMvuData({ type: 'message', message_id: 'latest' }).stat_data;
    assert.equal(afterCash.持有.金钱, 1507, '12.75 ◈ 一键折现应得 +7 盎司 (1500 -> 1507)');
    assert.equal(afterCash.持有.标准信用点, 0, '折现后旧版标准信用点必须彻底清零');
    assert.equal(env2.document._innerHtmlWriteCount, 0);
  } finally {
    env2.HOST.__KS_CONSOLE__?.destroy?.();
    env2.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.4 Round 3 Shift-Left 回归): 剧情页 SP-C02-E01/泛化章号对齐章节展示名、主币胶囊去叠字（盎司 1,500）与动态 protectedDesireUntilChapter 推章/自由模式同步重算保护锁', async () => {
  // Part A: Silver Palace Ch2 plot event display alignment (A2 / P2-R2-01) + primary currency pill no duplicate unit (P2-R2-02)
  const spStat = buildInitialStatData();
  spStat.世界 = {
    作品ID: 'silver-palace',
    大版本: '白银之城',
    小版本: '白银之城',
    章节号: 2,
    章节名: '第一章 · 焚尽灰姑娘',
    地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街-数探事务所' },
    时间点: '菲莉亚娜3年 · 秋 09:00',
    模式: '主线',
  };
  spStat.剧情状态 = {
    ...(spStat.剧情状态 || {}),
    当前事件: 'SP-C02-E01',
    当前节点: '第 2 章开局阶段',
    上一事件: 'SP-C01-E01',
    长期目标: '追查灰姑娘焚烧迷案',
  };
  spStat.持有 = {
    金钱: 1500,
    标准信用点: 0,
    多币种: { stocks: 0, antique_coin: 0, cross_beacon: 10 },
    装备: {},
    背包: {},
    材料: {},
    资产: {},
  };

  const envSp = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([200, 201, 220]),
    initialMvuData: { stat_data: structuredClone(spStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-r3-sp-console' },
  });
  try {
    mountHtml(envSp.document.body, STATUS_SHELL_HTML);
    envSp.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', envSp);
    await flushMicrotasks(8);
    const apiSp = envSp.HOST.__KS_CONSOLE__;
    const root = envSp.document.querySelector('.ks-status-root[data-ks-status="1"]');
    apiSp.hydrateStatusBar(root);

    // 1. P2-R2-02: Primary currency pill renders '盎司' + '1,500' + '≈ 3,000 ◈' (ZERO duplicate '盎司 1,500 盎司'!)
    const primaryPill = root.querySelector('[data-field="currencies"] .ks-currency-primary');
    assert.ok(primaryPill, '概览/持有货币栏必须渲染主币胶囊 .ks-currency-primary');
    const lblText = (primaryPill.querySelector('.ks-currency-label')?.textContent || '').trim();
    const valText = (primaryPill.querySelector('.ks-currency-value')?.textContent || '').trim();
    const refText = (primaryPill.querySelector('.ks-currency-ref')?.textContent || '').trim();
    assert.equal(lblText, '盎司', '主币标签应为「盎司」');
    assert.equal(valText, '1,500', `P2-R2-02: 主币数值区应仅展示千分位数字「1,500」不得叠字，实际：${valText}`);
    assert.ok(/3,000\s*◈/.test(refText), `主币折算标尺应展示 ≈ 3,000 ◈，实际：${refText}`);
    assert.equal(((primaryPill.textContent || '').match(/盎司/g) || []).length, 1, `P2-R2-02: 主币胶囊全文仅可出现 1 次「盎司」，实际：${primaryPill.textContent}`);

    // 2. A2 / P2-R2-01: Plot tab maps SP-C02-E01 (with generic '第 2 章开局阶段' 当前节点) -> '第一章 · 焚尽灰姑娘 · 开局阶段' and SP-C01-E01 -> '序章'!
    root.querySelector('[data-ks-tab="plot"]').click();
    const evText = (root.querySelector('[data-field="event"]')?.textContent || '').trim();
    const lastEvText = (root.querySelector('[data-field="lastEvent"]')?.textContent || '').trim();
    assert.ok(evText.includes('第一章 · 焚尽灰姑娘') && evText.includes('开局阶段'), `A2 / P2-R2-01: SP-C02-E01 应映射为当前章节展示名「第一章 · 焚尽灰姑娘 · 开局阶段」，实际：${evText}`);
    assert.equal(evText.includes('SP-C02-E01'), false, '剧情页严禁裸露机器编号 SP-C02-E01');
    assert.equal(evText.includes('第 2 章'), false, `A2 / P2-R2-01: 剧情页当前事件不得与「第一章 · 焚尽灰姑娘」产生「第 2 章」序号错位，实际：${evText}`);
    assert.ok(lastEvText.includes('序章') && !lastEvText.includes('SP-C01-E01'), `上一事件 SP-C01-E01 应映射为「序章」，实际：${lastEvText}`);

    // Direct generic '第 2 章开局阶段' as 当前事件 also aligns to chapter display name
    const genericStat = envSp.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    genericStat.剧情状态.当前事件 = '第 2 章开局阶段';
    await envSp.HOST.Mvu.replaceMvuData({ stat_data: genericStat }, { type: 'message', message_id: 0 });
    apiSp.hydrateStatusBar(root);
    const evGeneric = (root.querySelector('[data-field="event"]')?.textContent || '').trim();
    assert.ok(evGeneric.includes('第一章 · 焚尽灰姑娘') && !evGeneric.includes('第 2 章'), `泛化章号「第 2 章开局阶段」应自动对齐为「第一章 · 焚尽灰姑娘 · 开局阶段」，实际：${evGeneric}`);
    assert.equal(envSp.document._innerHtmlWriteCount, 0);
  } finally {
    envSp.HOST.__KS_CONSOLE__?.destroy?.();
    envSp.cleanupAllTimers();
  }

  // Part B (v0.3.5 Plan 2): Legacy save carrying stale 特殊角色情欲保护:true / 保护锁:true is silently ignored & NEVER blocks desire edits!
  const mtStat = buildInitialStatData();
  mtStat.世界 = {
    作品ID: 'mushoku-tensei',
    大版本: '无职转生',
    小版本: '无职转生 / LN V01–V26',
    章节号: 4,
    章节名: '第四章 拉诺亚魔法大学篇',
    地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
    时间点: '甲龙历422年 · 冬 11:00',
    模式: '主线',
  };
  mtStat.控制.自由模式 = false;
  mtStat.控制.特殊角色情欲保护 = true;
  mtStat.角色状态 = {
    'MT-CHAR-SYLPHY-001': makeRoleStub({ 显示名: '希露菲叶特', 当前在场: true, 保护锁: true, 情欲度: 0, 初始装备已载入: true }),
    'MT-CHAR-LUCIE-001': makeRoleStub({ 显示名: '露西', 当前在场: true, 保护锁: true, 情欲度: 0, 初始装备已载入: true }),
    'EF-CHAR-MARTIN-001': makeRoleStub({ 显示名: '马丁', 当前在场: true, 保护锁: true, 情欲度: 0, 初始装备已载入: true }),
  };

  const envMt = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([503, 542, 543, 582, 583]),
    initialMvuData: { stat_data: structuredClone(mtStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-plan2-mt-desire' },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envMt);
    await flushMicrotasks(8);
    const apiMt = envMt.HOST.__KS_CONSOLE__;

    // All roles allow natural desire editing even when legacy save carries 保护锁:true & 特殊角色情欲保护:true
    const editCh4 = await apiMt.microEditCharacterMetric('MT-CHAR-SYLPHY-001', 'desire', 40);
    assert.equal(editCh4.ok, true, 'v0.3.5 方案 2: 移除情欲保护锁后 Ch4 主线希露菲情欲编辑应自然放行');
    assert.equal(envMt.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['MT-CHAR-SYLPHY-001'].情欲度, 40);

    await apiMt.jumpToChapter({ chapter: 5 });
    const editLucieCh5 = await apiMt.microEditCharacterMetric('MT-CHAR-LUCIE-001', 'desire', 30);
    assert.equal(editLucieCh5.ok, true, 'v0.3.5 方案 2: 含旧 保护锁:true 的角色不再被拦截');
    const editMartinCh5 = await apiMt.microEditCharacterMetric('EF-CHAR-MARTIN-001', 'desire', 35);
    assert.equal(editMartinCh5.ok, true);

    await apiMt.toggleFreeMode(true);
    assert.equal((await apiMt.microEditCharacterMetric('MT-CHAR-SYLPHY-001', 'desire', 45)).ok, true);
  } finally {
    envMt.HOST.__KS_CONSOLE__?.destroy?.();
    envMt.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.5 方案 2 永久回归): 全文件零情欲保护锁残留、旧档残锁水合无「受保护锁」且情欲 100 正常触发高潮入队', async () => {
  const consoleSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '02_ks_console.js'), 'utf8');
  for (const banned of ['isDesireProtected', 'syncDynamicDesireLocksInPlace', 'desireProtected', '受保护锁', '特殊角色情欲保护', '保护锁']) {
    assert.equal(consoleSrc.includes(banned), false, `方案 2: 02_ks_console.js 源码严禁残存「${banned}」`);
  }

  const legacyStat = buildInitialStatData();
  legacyStat.控制.特殊角色情欲保护 = true;
  legacyStat.角色状态 = {
    'MT-CHAR-LUCIE-001': makeRoleStub({ 显示名: '露西', 当前在场: true, 保护锁: true, 情欲度: 25, 初始装备已载入: true }),
  };
  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([582, 583]),
    initialMvuData: { stat_data: legacyStat },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-console-plan2-climax' },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');

    const root = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    const roleText = root.textContent || '';
    assert.equal(roleText.includes('受保护锁'), false, '方案 2: 状态栏角色页严禁渲染「受保护锁」文案');

    const res100 = await api.microEditCharacterMetric('MT-CHAR-LUCIE-001', 'desire', 100);
    assert.equal(res100.ok, true, '方案 2: 情欲微编辑至 100 必须放行');
    const live = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(live.角色状态['MT-CHAR-LUCIE-001'].情欲度, 100);
    assert.equal(live.剧情状态.待处理事件['高潮事件::MT-CHAR-LUCIE-001'], true, '方案 2: 情欲达到 100 后应正常触发 高潮事件 入队');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.5 Round 2 Shift-Left 回归): A-P1-01 情欲微编辑前后端闭环、A-P1-02 空态默认共存、A-P1-03 旧档「不适用」首次水合重算与 #812 A-P2-01 窄屏不换行', async () => {
  // 1. A-P1-01 & #812 A-P2-01 static template checks on real src/ui/templates/status-bar-shell.html
  assert.ok(
    STATUS_SHELL_HTML.includes('data-ks-micro-edit="desire"'),
    'A-P1-01: status-bar-shell.html 角色页第 3 行情欲值必须渲染 [data-ks-micro-edit="desire"] 编辑按钮',
  );
  assert.equal(
    /<[^>]*\bks-status-meter-spacer\b/.test(STATUS_SHELL_HTML),
    false,
    'A-P1-01: status-bar-shell.html HTML 模板节点严禁残存占位的 ks-status-meter-spacer 元素',
  );
  assert.ok(
    /\.ks-status-inline-edit\s*\{[^}]*flex-wrap\s*:\s*nowrap/i.test(STATUS_SHELL_HTML),
    '#812 A-P2-01: .ks-status-inline-edit 必须声明 flex-wrap:nowrap 防止 390px 剧情页当前目标 [✎] 掉孤行',
  );

  // 2. A-P1-01 runtime click-to-popover + A-P1-03 raw v0.3.4 legacy save (_情欲阶段: '不适用', 保护锁: true) first-hydration check!
  const legacyV034Stat = buildInitialStatData();
  legacyV034Stat.控制.特殊角色情欲保护 = true;
  legacyV034Stat.角色状态 = {
    'MT-CHAR-LUCIE-001': makeRoleStub({
      显示名: '露西',
      当前在场: true,
      保护锁: true,
      情欲度: 0,
      _情欲阶段: '不适用',
      初始装备已载入: true,
    }),
    'SP-CHAR-KABOOM-001': makeRoleStub({
      显示名: '咯噔队长',
      当前在场: true,
      保护锁: true,
      情欲度: 35,
      _情欲阶段: '不适用',
      初始装备已载入: true,
    }),
  };
  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([250, 582, 583]),
    initialMvuData: { stat_data: legacyV034Stat },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-r2-console-ap1' },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    const root = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    assert.equal(root.querySelectorAll('.ks-status-meter-spacer').length, 0, 'A-P1-01: DOM 中严禁存在 .ks-status-meter-spacer 占位节点');

    // Select Lucie (情欲度: 0, stale _情欲阶段: '不适用') -> MUST render 平静克制, NEVER 不适用!
    root.querySelector('.ks-rail-item[data-ks-role-id="MT-CHAR-LUCIE-001"]').click();
    const desireText0 = root.querySelector('[data-field="characterDesire"]')?.textContent || '';
    assert.ok(desireText0.includes('平静克制'), `A-P1-03: 旧档 0 (不适用) 首次水合必须实时重算为「平静克制」，实际：${desireText0}`);
    assert.equal(desireText0.includes('不适用'), false, `A-P1-03: 首次水合绝不可显示「不适用」，实际：${desireText0}`);

    // Select Kaboom (情欲度: 35, stale _情欲阶段: '不适用') -> MUST render 心绪微澜, NEVER 不适用!
    root.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-KABOOM-001"]').click();
    const desireText35 = root.querySelector('[data-field="characterDesire"]')?.textContent || '';
    assert.ok(desireText35.includes('心绪微澜'), `A-P1-03: 旧档 35 (不适用) 首次水合必须实时重算为「心绪微澜」，实际：${desireText35}`);
    assert.equal(desireText35.includes('不适用'), false);

    // Click real template [data-ks-micro-edit="desire"] button -> opens popover with title '调整情欲值' & 0~100 numeric input!
    const desireEditBtn = root.querySelector('[data-ks-micro-edit="desire"]');
    assert.ok(desireEditBtn, 'A-P1-01: 水合后的状态栏必须存在可点击的 [data-ks-micro-edit="desire"] 按钮');
    desireEditBtn.click();
    await flushMicrotasks(4);
    const popover = env.document.querySelector('.ks-popover');
    assert.ok(popover, 'A-P1-01: 点击 [data-ks-micro-edit="desire"] 必须弹出 .ks-popover 微编辑浮层');
    assert.ok((popover.textContent || '').includes('调整情欲值'), `A-P1-01: 情欲微编辑弹窗标题必须包含「调整情欲值」，实际：${popover.textContent}`);
    assert.ok((popover.textContent || '').includes('0 ~ 100'), 'A-P1-01: 情欲微编辑弹窗必须标明 0 ~ 100 范围');
    const popInput = popover.querySelector('input[type="number"]');
    assert.ok(popInput, 'A-P1-01: 情欲微编辑弹窗必须包含 type="number" 输入框');
    popInput.value = '62';
    const saveBtn = popover.querySelectorAll('button').find(b => (b.textContent || '').trim() === '保存');
    assert.ok(saveBtn, '情欲微编辑弹窗应包含「保存」按钮');
    saveBtn.click();
    await flushMicrotasks(6);
    assert.equal(
      env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-KABOOM-001'].情欲度,
      62,
      'A-P1-01: 点击保存后应真实写入新情欲值 62',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 3. A-P1-02: Console empty/fallback stat_data aligns to '存在且不顶替' + '原著主角与玩家共同推进'
  const envEmpty = createMockHost({
    worldbookEntries: [],
    initialMvuData: { stat_data: {} },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-r2-console-empty' },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envEmpty);
    await flushMicrotasks(6);
    const st = envEmpty.HOST.__KS_CONSOLE__.getState();
    assert.equal(st.世界线?.原著主角处理模式, '存在且不顶替', 'A-P1-02: Console 空态默认 原著主角处理模式 必须为「存在且不顶替」');
    assert.equal(st.世界线?.关键事件承担者, '原著主角与玩家共同推进', 'A-P1-02: Console 空态默认 关键事件承担者 必须为「原著主角与玩家共同推进」');
  } finally {
    envEmpty.HOST.__KS_CONSOLE__?.destroy?.();
    envEmpty.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.6/v0.3.7 Shift-Left 永久回归): 头像/立绘分家、resolveRoleVisual 厄什栗↔灰姑娘精准切换、Ch2 严禁泄露灰姑娘高幕图、布局 A 双写 CSS 与视觉台独立重置 avatar/portrait', async () => {
  // 1. Layout A dual-written CSS in BOTH status-bar-shell.html AND injected #ks-console-style (.ks-* + .custom-ks-*)
  for (const [label, css] of [['status-bar-shell.html', STATUS_SHELL_HTML]]) {
    assert.ok(css.includes('.ks-status-root') && css.includes('.custom-ks-status-root'), `${label} 必须双写 .ks-status-root 与 .custom-ks-status-root`);
    assert.ok(css.includes('feathered-contain'), `${label} 必须声明 Layout A feathered-contain 规则`);
    assert.ok(/object-fit\s*:\s*contain/i.test(css), `${label} 必须包含 object-fit: contain`);
    assert.ok(/mask-image\s*:\s*linear-gradient/i.test(css), `${label} 必须包含柔边 mask-image`);
    assert.ok(css.includes('--ks-portrait-edge-bg') && /blur\(22px\)/i.test(css), `${label} 必须包含同源模糊暗底 --ks-portrait-edge-bg 与 blur(22px)`);
    assert.ok(/\[data-ui-visible="false"\]/.test(css) && /min-height\s*:\s*480px/i.test(css), `${label} 必须包含纯赏图无裁切拉高规则 (480px)`);
  }

  // 2. Runtime Silver Palace Ch2 spoiler lock -> Ch3 厄什栗 -> 灰姑娘 -> 厄什栗 + Visuals Console independent avatar/portrait custom & reset!
  const spStat = buildInitialStatData();
  spStat.世界 = {
    作品ID: 'silver-palace',
    大版本: '白银之城',
    小版本: '白银之城',
    章节号: 2,
    章节名: '第一章 · 焚尽灰姑娘',
    地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
    时间点: '菲莉亚娜3年 · 秋 09:00',
    模式: '主线',
  };
  spStat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleStub({ 显示名: '雾宁', 当前在场: true, 初始装备已载入: true }),
    'SP-CHAR-CINDERELLA-001': makeRoleStub({
      显示名: '厄什栗',
      当前形态: '灰姑娘', // Deliberately test spoiler-lock clamp in Ch2 Mainline!
      可用形态: ['厄什栗', '灰姑娘'],
      多形态支持: true,
      当前在场: true,
      初始装备已载入: true,
    }),
  };

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([220, 224]),
    initialMvuData: { stat_data: structuredClone(spStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v036-console-split' },
  });
  try {
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.resolveRoleVisual, 'function', 'HOST.__KS_CONSOLE__ 必须导出 resolveRoleVisual()');

    // Verify injected #ks-console-style mirrors Layout A dual-written CSS!
    const styleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(styleCss.includes('.ks-status-root') && styleCss.includes('.custom-ks-status-root'), '#ks-console-style 必须双写 .ks-* 与 .custom-ks-*');
    assert.ok(styleCss.includes('feathered-contain') && /object-fit\s*:\s*contain/i.test(styleCss) && /mask-image\s*:\s*linear-gradient/i.test(styleCss), '#ks-console-style 必须镜像布局 A 柔边 contain 规则');
    assert.ok(styleCss.includes('--ks-portrait-edge-bg') && /blur\(22px\)/i.test(styleCss) && /\[data-ui-visible="false"\]/.test(styleCss), '#ks-console-style 必须镜像同源模糊暗底与纯赏图无裁切规则');

    const spP = KS_MEDIA_URLS['silver-palace'].portraits;
    const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
    const muninHdV = spP['hd-sp_munin-v.webp'];
    const muninHdH = spW['hd-sp_munin-h.webp'];
    const ashleyHdV = spP['hd-sp_ashley-v.webp'];
    const ashleyHdH = spW['hd-sp_ashley-h.webp'];
    const cindHdV = spP['hd-sp_cinderella-v.webp'];
    const cindHdH = spW['hd-sp_cinderella-h.webp'];
    const cindAvt = spP['03-cinderella-ashley.webp'];

    // Munin avatar !== portrait, portraitKind === 'standing', plus wide CG!
    const muninVis = api.resolveRoleVisual('SP-CHAR-MUNIN-001');
    assert.notEqual(muninVis.avatarUrl, muninVis.portraitUrl, 'v0.3.7: 雾宁 resolveRoleVisual 头像与立绘必须分家');
    assert.equal(muninVis.portraitUrl, muninHdV, `雾宁竖版立绘应为 hd-sp_munin-v.webp，实际：${muninVis.portraitUrl}`);
    assert.equal(muninVis.portraitWideUrl, muninHdH, `雾宁横版立绘应为 hd-sp_munin-h.webp，实际：${muninVis.portraitWideUrl}`);
    assert.equal(muninVis.portraitKind, 'standing');

    // Ch2 Mainline spoiler lock on SP-CHAR-CINDERELLA-001: hides 灰姑娘 form & NEVER exposes Cinderella v/h/avatar!
    const cindCh2Vis = api.resolveRoleVisual('SP-CHAR-CINDERELLA-001', null, '灰姑娘');
    assert.equal(cindCh2Vis.portraitUrl, ashleyHdV, `Ch2 剧透遮罩期必须锁定蓝发厄什栗竖版立绘，实际：${cindCh2Vis.portraitUrl}`);
    assert.equal(cindCh2Vis.portraitWideUrl, ashleyHdH, `Ch2 剧透遮罩期必须锁定蓝发厄什栗横版 CG，实际：${cindCh2Vis.portraitWideUrl}`);
    assert.notEqual(cindCh2Vis.portraitUrl, cindHdV, 'Ch2 剧透遮罩期严禁返回灰姑娘高幕竖版立绘');
    assert.notEqual(cindCh2Vis.portraitWideUrl, cindHdH, 'Ch2 剧透遮罩期严禁返回灰姑娘高幕横版 CG');
    assert.equal(cindCh2Vis.avatarUrl, ashleyHdV, `R2-P1-03: Ch2 掩码态厄什栗小头像应走蓝发 hd-sp_ashley-v.webp，实际：${cindCh2Vis.avatarUrl}`);
    assert.equal(cindCh2Vis.avatarCrop, 'fullbody', 'R2-P1-03: 竖版立绘小头像必须自动设为 fullbody 面部裁切');

    const root = env.document.querySelector('.ks-status-root[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    root.querySelector('.ks-rail-item[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    assert.equal(root.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]'), null, 'Ch2 剧透遮罩期必须隐藏灰姑娘形态切换按钮');
    for (const img of root.querySelectorAll('img')) {
      const src = String(img.src || '');
      assert.notEqual(src, cindHdV, `Ch2 状态栏 DOM 严禁暴露灰姑娘竖版立绘，命中：${src}`);
      assert.notEqual(src, cindHdH, `Ch2 状态栏 DOM 严禁暴露灰姑娘横版 CG，命中：${src}`);
      assert.notEqual(src, cindAvt, `Ch2 状态栏 DOM 严禁暴露火焰灰姑娘头像，命中：${src}`);
    }

    // Advance to Ch3 -> 厄什栗 -> 灰姑娘 -> 厄什栗 switches portraitUrl, portraitWideUrl & formAvatars cleanly!
    const ch3Stat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch3Stat.世界.章节号 = 3;
    ch3Stat.角色状态['SP-CHAR-CINDERELLA-001'].当前形态 = '厄什栗';
    await env.HOST.Mvu.replaceMvuData({ stat_data: ch3Stat }, { type: 'message', message_id: 0 });
    const vAshley = api.resolveRoleVisual('SP-CHAR-CINDERELLA-001', null, '厄什栗');
    assert.ok(vAshley.portraitUrl === ashleyHdV && vAshley.portraitWideUrl === ashleyHdH && vAshley.avatarUrl === ashleyHdV && vAshley.avatarCrop === 'fullbody');

    await api.switchCharacterForm('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const vCind = api.resolveRoleVisual('SP-CHAR-CINDERELLA-001', null, '灰姑娘');
    assert.equal(vCind.portraitUrl, cindHdV, `Ch3 切换为「灰姑娘」后 portraitUrl 必须切换至 hd-sp_cinderella-v.webp，实际：${vCind.portraitUrl}`);
    assert.equal(vCind.portraitWideUrl, cindHdH, `Ch3 切换为「灰姑娘」后 portraitWideUrl 必须切换至 hd-sp_cinderella-h.webp，实际：${vCind.portraitWideUrl}`);
    assert.equal(vCind.avatarUrl, cindAvt, `R2-P1-03: 切换为「灰姑娘」后小头像应切为 03-cinderella-ashley.webp，实际：${vCind.avatarUrl}`);
    assert.notEqual(vCind.avatarUrl, vCind.portraitUrl, '灰姑娘形态下 avatarUrl 与 portraitUrl 必须分家');
    assert.equal(vCind.avatarCrop, 'headshot', 'R2-P1-03: 灰姑娘 600x600 头像应自动恢复 headshot');

    await api.switchCharacterForm('SP-CHAR-CINDERELLA-001', '厄什栗');
    const vBack = api.resolveRoleVisual('SP-CHAR-CINDERELLA-001', null, '厄什栗');
    assert.ok(vBack.portraitUrl === ashleyHdV && vBack.portraitWideUrl === ashleyHdH && vBack.avatarUrl === ashleyHdV && vBack.avatarCrop === 'fullbody', '切回「厄什栗」后双端立绘与头像裁切必须精确恢复');

    // Visuals Console: independent custom avatar vs portrait & independent resets NEVER clobber each other!
    api.openVisualsConsole();
    await flushMicrotasks(6);
    assert.ok(env.document.querySelector('[data-ks-visual-slot="portrait"]'), '视觉控制台必须渲染独立「立绘」槽位 [data-ks-visual-slot="portrait"]');
    assert.ok(env.document.querySelector('[data-ks-visual-slot="avatar"]'), '视觉控制台必须渲染独立「头像」槽位 [data-ks-visual-slot="avatar"]');
    api.closeOverlay();

    const customAvt = 'https://pic.91qubaobao.com/i/customAvt01.webp';
    const customPrt = 'https://pic.91qubaobao.com/i/customPrt01.webp';
    assert.equal(api.setCustomVisualUrl('avatar', customAvt, 'SP-CHAR-MUNIN-001').ok, true);
    assert.equal(api.setCustomVisualUrl('portrait', customPrt, 'SP-CHAR-MUNIN-001').ok, true);
    let mNow = api.resolveRoleVisual('SP-CHAR-MUNIN-001');
    assert.equal(mNow.avatarUrl, customAvt, '自定义头像应独立生效');
    assert.equal(mNow.portraitUrl, customPrt, '自定义立绘应独立生效');

    // Reset ONLY avatar -> portrait MUST remain customPrt!
    assert.equal(api.setCustomVisualUrl('avatar', '', 'SP-CHAR-MUNIN-001').ok, true);
    mNow = api.resolveRoleVisual('SP-CHAR-MUNIN-001');
    assert.equal(mNow.avatarUrl, muninVis.avatarUrl, '独立重置头像应恢复雾宁内置头像');
    assert.equal(mNow.portraitUrl, customPrt, '独立重置头像严禁踩踏自定义立绘');

    // Re-set avatar, then reset ONLY portrait -> avatar MUST remain customAvt!
    assert.equal(api.setCustomVisualUrl('avatar', customAvt, 'SP-CHAR-MUNIN-001').ok, true);
    assert.equal(api.setCustomVisualUrl('portrait', '', 'SP-CHAR-MUNIN-001').ok, true);
    mNow = api.resolveRoleVisual('SP-CHAR-MUNIN-001');
    assert.equal(mNow.portraitUrl, muninVis.portraitUrl, '独立重置立绘应恢复雾宁内置立绘');
    assert.equal(mNow.avatarUrl, customAvt, '独立重置立绘严禁踩踏自定义头像');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.6 Round 2 Shift-Left 回归): R2-P1-01 冻结旧档同局切自由/跳 Ch3 解封灰姑娘与 Ch2 禁切、R2-P1-02 390px 锁底与单色 ⤢ 放大、#859 A-P2-01 控制字符拦截与 #860 A-P2-01 去重', async () => {
  // 1. R2-P1-02 & #858 P2-3 static template checks on status-bar-shell.html
  assert.ok(STATUS_SHELL_HTML.includes('⤢ 放大'), '#858 P2-3: 纯赏图放大按钮必须使用单色符号「⤢ 放大」');
  assert.equal(STATUS_SHELL_HTML.includes('🔍 放大'), false, '#858 P2-3: 纯赏图放大按钮严禁残存彩色 emoji「🔍 放大」');
  assert.ok(
    /calc\(100dvh\s*-\s*210px\)/i.test(STATUS_SHELL_HTML) && /text-overflow\s*:\s*ellipsis/i.test(STATUS_SHELL_HTML),
    'R2-P1-02: status-bar-shell.html 必须包含 @media (max-width:480px) Flexbox 锁底 calc(100dvh - 210px) 与时间行单行省略规则',
  );

  // 2. R2-P1-01 Case A: Frozen Ch2 ['厄什栗'] -> Ch2 switchCharacterForm('灰姑娘') REJECTED -> toggleFreeMode(true) IMMEDIATELY unlocks ['厄什栗', '灰姑娘']!
  const makeFrozenCh2 = () => {
    const s = buildInitialStatData();
    s.世界 = {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '三年前 · 浮行之宫授勋日 19:30',
      模式: '主线',
    };
    s.控制.自由模式 = false;
    s.角色状态 = {
      'SP-CHAR-CINDERELLA-001': makeRoleStub({
        显示名: '厄什栗',
        当前形态: '厄什栗',
        可用形态: ['厄什栗'],
        多形态支持: false,
        当前在场: true,
        初始装备已载入: true,
      }),
    };
    return s;
  };

  const envA = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([224]),
    initialMvuData: { stat_data: makeFrozenCh2() },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v036-r2-console-free-unlock' },
  });
  try {
    mountHtml(envA.document.body, STATUS_SHELL_HTML);
    envA.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(8);
    const apiA = envA.HOST.__KS_CONSOLE__;

    // R2-P1-02 mirrored CSS in #ks-console-style
    const consoleCss = envA.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(/calc\(100dvh\s*-\s*210px\)/i.test(consoleCss), 'R2-P1-02: #ks-console-style 必须双写镜像 calc(100dvh - 210px) Flexbox 锁底规则');
    assert.ok(consoleCss.includes('.custom-ks-status-time') && /text-overflow\s*:\s*ellipsis/i.test(consoleCss), 'R2-P1-02: #ks-console-style 必须镜像时间行单行省略规则');

    // Ch2 Mainline: switchCharacterForm('灰姑娘') MUST be rejected with ZERO MVU mutation!
    const denied = await apiA.switchCharacterForm('SP-CHAR-CINDERELLA-001', '灰姑娘');
    assert.equal(denied.ok, false, 'R2-P1-01: 白银 Ch2 主线剧透期调用 switchCharacterForm("灰姑娘") 必须拒绝');
    assert.equal(
      envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'].当前形态,
      '厄什栗',
      'R2-P1-01: 被拒绝后 MVU 当前形态严禁被篡改',
    );

    // Same-chat toggleFreeMode(true) -> IMMEDIATELY unlocks ['厄什栗', '灰姑娘']!
    await apiA.toggleFreeMode(true);
    await flushMicrotasks(4);
    const afterFree = envA.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(Array.isArray(afterFree.可用形态) && afterFree.可用形态.includes('灰姑娘'), `R2-P1-01: 同局 toggleFreeMode(true) 必须立即解封「灰姑娘」到 可用形态，实际：${JSON.stringify(afterFree.可用形态)}`);
    assert.equal(afterFree.多形态支持, true);
    const rootA = envA.document.querySelector('.ks-status-root[data-ks-status="1"]');
    apiA.hydrateStatusBar(rootA);
    rootA.querySelector('[data-ks-tab="roles"]').click();
    assert.ok(rootA.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]'), 'R2-P1-01: 解封后状态栏形态栏必须立即渲染「灰姑娘」按钮');
    const swFree = await apiA.switchCharacterForm('SP-CHAR-CINDERELLA-001', '灰姑娘');
    assert.equal(swFree.ok, true, 'R2-P1-01: 切入自由模式后 switchCharacterForm("灰姑娘") 必须放行');

    // #859 A-P2-01: normalizeCustomImageUrl rejects ASCII control chars (\x00, \x07)
    assert.equal(apiA.normalizeCustomImageUrl('https://pic.91qubaobao.com/i/a\x00b.webp').ok, false, '#859 A-P2-01: 必须拦截含 \\x00 控制字符的图片链接');
    assert.equal(apiA.normalizeCustomImageUrl('https://pic.91qubaobao.com/i/a\x07b.webp').ok, false, '#859 A-P2-01: 必须拦截含 \\x07 控制字符的图片链接');

    // #860 A-P2-01: dedupeRoleHeaderMeta drops contained faction segment duplication (数探事务所)
    const dedupSp = apiA.dedupeRoleHeaderMeta({
      displayName: '厄什栗',
      codename: '事务所文书助手',
      identityTag: '莫格街数探事务所',
      faction: '数探事务所',
      origin: '砾区',
    });
    const combinedHead = [dedupSp.headerCodename, dedupSp.headerRoleTag, dedupSp.subtitle].filter(Boolean).join(' | ');
    assert.equal((combinedHead.match(/数探事务所/g) || []).length, 1, `#860 A-P2-01: 头卡「数探事务所」仅可出现 1 次，实际：${combinedHead}`);
    assert.equal(envA.document._innerHtmlWriteCount, 0);
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // 3. R2-P1-01 Case B: Frozen Ch2 ['厄什栗'] -> jumpToChapter('silver-palace', 3) IMMEDIATELY unlocks ['厄什栗', '灰姑娘']!
  const envB = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([224]),
    initialMvuData: { stat_data: makeFrozenCh2() },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v036-r2-console-ch3-unlock' },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envB);
    await flushMicrotasks(8);
    const apiB = envB.HOST.__KS_CONSOLE__;
    await apiB.jumpToChapter('silver-palace', 3);
    await flushMicrotasks(4);
    const afterCh3 = envB.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-CINDERELLA-001'];
    assert.ok(Array.isArray(afterCh3.可用形态) && afterCh3.可用形态.includes('灰姑娘'), `R2-P1-01: jumpToChapter("silver-palace", 3) 必须立即解封「灰姑娘」，实际：${JSON.stringify(afterCh3.可用形态)}`);
    assert.equal((await apiB.switchCharacterForm('SP-CHAR-CINDERELLA-001', '灰姑娘')).ok, true, '跳 Ch3 后 switchCharacterForm("灰姑娘") 必须成功');
  } finally {
    envB.HOST.__KS_CONSOLE__?.destroy?.();
    envB.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.7 Shift-Left 永久回归 A): 双端舞台引擎（cinema-wide/layout-a/mobile-hero）、男角色回退、横版失效降级竖版、ResizeObserver 1440↔390 互切、DOMPurify custom- 前缀与 #ks-console-style 三保险镜像', async () => {
  const spP = KS_MEDIA_URLS['silver-palace'].portraits;
  const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
  const stat = buildInitialStatData();
  stat.世界 = {
    作品ID: 'silver-palace',
    大版本: '白银之城',
    小版本: '白银之城',
    章节号: 2,
    章节名: '第一章 · 焚尽灰姑娘',
    地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
    时间点: '菲莉亚娜3年 · 秋 09:00',
    模式: '主线',
  };
  stat.角色状态 = {
    'SP-CHAR-MUNIN-001': makeRoleStub({ 显示名: '雾宁', 当前在场: true, 初始装备已载入: true }),
    'SP-CHAR-HUGIN-001': makeRoleStub({ 显示名: '海基', 当前在场: true, 初始装备已载入: true }),
    'SP-CHAR-REX-001': makeRoleStub({ 显示名: '雷可司', 当前在场: true, 初始装备已载入: true }),
  };

  const env = createMockHost({
    innerWidth: 1440,
    worldbookEntries: loadManifestWorldbookEntries([220, 222, 228]),
    initialMvuData: { stat_data: structuredClone(stat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v037-console-stage-engine' },
  });
  try {
    // Mount DOMPurify custom- prefixed status bar shell to prove DOMPurify resilience!
    mountHtml(env.document.body, applyStCustomClassPrefix(STATUS_SHELL_HTML));
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.4.5');
    assert.equal(typeof api.openImageLightbox, 'function', 'HOST.__KS_CONSOLE__ 必须导出 openImageLightbox');
    assert.equal(typeof api.resolveStageMode, 'function', 'HOST.__KS_CONSOLE__ 必须导出 resolveStageMode');

    // 1. Verify #ks-console-style triple-insurance dual-written CSS for cinema-wide (#923/#924 Round 2: 76% 16%, 53%, .86, 1280x800 lock-footer, breathing meters, 4px low-glare scrollbar) & mobile-hero
    const styleCss = env.document.getElementById('ks-console-style')?.textContent || '';
    assert.ok(
      styleCss.includes('[data-ks-stage-mode="cinema-wide"]') && styleCss.includes('.custom-ks-status-root[data-ks-stage-mode="cinema-wide"]'),
      '#ks-console-style 必须双写镜像 cinema-wide 规则',
    );
    assert.ok(/object-position\s*:\s*76%\s+16%/i.test(styleCss), '#924 [A-P1-01]: #ks-console-style 必须镜像 cinema-wide 右锚点 76% 16%');
    assert.ok(
      /min-height\s*:\s*min\(440px\s*,\s*calc\(100dvh\s*-\s*390px\)\)/i.test(styleCss)
      && /max-height\s*:\s*min\(480px\s*,\s*calc\(100dvh\s*-\s*390px\)\)/i.test(styleCss),
      '#924 [A-P1-02]: #ks-console-style 必须镜像 1280x800 视口自适应锁底 min(440px, calc(100dvh - 390px)) / max-height: min(480px, calc(100dvh - 390px))',
    );
    assert.ok(/width\s*:\s*53%\s*;\s*max-width\s*:\s*53%/i.test(styleCss), '#ks-console-style 必须镜像 cinema-wide 53% 左栏');
    assert.ok(
      styleCss.includes(':not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-scroll')
      && styleCss.includes(':not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-scroll'),
      '#ks-console-style 必须镜像 inventory/plot 页签豁免',
    );
    assert.ok(/linear-gradient\(90deg\s*,\s*rgba\(7,11,22,\.86\)/i.test(styleCss), '#ks-console-style 必须镜像左侧定向渐变 (.86 -> 0)');
    assert.ok(/grid-template-columns\s*:\s*repeat\(3\s*,\s*minmax\(0\s*,\s*1fr\)\)/i.test(styleCss), '#ks-console-style 必须镜像一行三列紧凑指标');
    assert.ok(/font-size\s*:\s*10\.5px/i.test(styleCss) && /font-size\s*:\s*9\.5px/i.test(styleCss), '#924 [A-P2-01]: #ks-console-style 必须镜像 10.5px/9.5px 指标呼吸感字号');
    assert.ok(/rgba\(148,163,184,\.16\)/.test(styleCss) && /width\s*:\s*4px/.test(styleCss), '#924 [A-P2-02]: #ks-console-style 必须镜像 4px 低干扰极细滚动条');
    assert.ok(
      styleCss.includes('[data-ks-stage-mode="mobile-hero"]') && styleCss.includes('.custom-ks-role-mobile-hero') && /height\s*:\s*204px/i.test(styleCss),
      '#ks-console-style 必须双写镜像 mobile-hero 204px 透明赏图视窗',
    );

    const root = env.document.querySelector('[data-ks-status="1"]');
    assert.ok(root, '应挂载 DOMPurify custom- 前缀状态栏');
    const stageEl = root.querySelector('[data-field="portraitStage"]');

    // 2. Real-ST #905/#906 column-width Shift-Left matrix:
    //    - 1440x900 (ST chat_width=50% -> rootW=599px) -> cinema-wide / layout-a!
    //    - 1280x800 (ST chat_width=50% -> rootW=519px) -> cinema-wide!
    //    - 1920x1080 (rootW=839px) -> cinema-wide!
    //    - 390x844 (rootW=267px) -> mobile-hero!
    //    - 1440x900 ultra-narrow container (rootW=420px < 480) -> mobile-hero!
    root.clientWidth = 599;
    if (stageEl) stageEl.clientWidth = 599;
    env.HOST.innerWidth = 1440;
    assert.equal(api.resolveStageMode(root, stageEl, true).stageMode, 'cinema-wide', '#905/#906: ST 1440x900 实机列宽 rootW=599px 必须命中 cinema-wide');
    assert.equal(api.resolveStageMode(root, stageEl, false).stageMode, 'layout-a', '#905/#906: ST 1440x900 无横图角色 rootW=599px 必须回退 layout-a');

    root.clientWidth = 519;
    if (stageEl) stageEl.clientWidth = 519;
    env.HOST.innerWidth = 1280;
    assert.equal(api.resolveStageMode(root, stageEl, true).stageMode, 'cinema-wide', '#905/#906: ST 1280x800 实机列宽 rootW=519px 必须命中 cinema-wide');

    root.clientWidth = 420;
    if (stageEl) stageEl.clientWidth = 420;
    env.HOST.innerWidth = 1440;
    assert.equal(api.resolveStageMode(root, stageEl, true).stageMode, 'mobile-hero', '#905/#906: 极窄容器 rootW=420px (<480) 必须安全降级 mobile-hero');

    // Hydrate at real ST 1440x900 column width (rootW=599px)
    root.clientWidth = 599;
    if (stageEl) stageEl.clientWidth = 599;
    env.HOST.innerWidth = 1440;

    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    const currImg = root.querySelector('[data-field="portrait"]');

    // Desktop ST 1440x900 (rootW=599) female with wide CG -> cinema-wide + 16:9 wide URL + cleared edge backdrop var!
    root.querySelector('[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'cinema-wide', '桌面端(1440/rootW=599)雾宁应切换至 cinema-wide 宽屏舞台');
    assert.equal(currImg.src, spW['hd-sp_munin-h.webp'], `cinema-wide 应加载雾宁横版 CG，实际：${currImg.src}`);
    assert.equal(stageEl.style.getPropertyValue('--ks-portrait-edge-bg'), '', 'cinema-wide 必须清空 --ks-portrait-edge-bg 模糊底变量');

    // 3. Desktop (>=720px, rootW=599) male / single-art characters (Hugin & Rex) -> automatic fallback to layout-a!
    root.querySelector('[data-ks-role-id="SP-CHAR-HUGIN-001"]').click();
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'layout-a', '桌面端男角色海基无横版图必须自动回退 layout-a');
    assert.equal(currImg.getAttribute('data-ks-portrait-fit'), 'feathered-contain', 'layout-a 回退必须启用 feathered-contain');
    assert.equal(currImg.src, spP['02-hugin-detective.webp'], '海基应加载官图立绘');

    root.querySelector('[data-ks-role-id="SP-CHAR-REX-001"]').click();
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'layout-a', '桌面端男角色雷可司无横版图必须自动回退 layout-a');
    assert.equal(currImg.src, spP['05-rex.webp'], '雷可司应加载官图立绘');

    // 4. ResizeObserver 1440(599px) -> 390(267px) -> mobile-hero forces 2:3 vertical portrait (NEVER wide CG!) + Hero click opens vertical lightbox + 纯赏 hides UI!
    root.querySelector('[data-ks-role-id="SP-CHAR-MUNIN-001"]').click();
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'cinema-wide');
    assert.ok(env.spies.resizeObservers.length >= 1, '状态栏水合必须挂载 ResizeObserver');
    const ro = env.spies.resizeObservers[env.spies.resizeObservers.length - 1];

    root.clientWidth = 267;
    if (stageEl) stageEl.clientWidth = 267;
    env.HOST.innerWidth = 390;
    ro._trigger(root, { width: 267, height: 640 });
    await new Promise(r => setTimeout(r, 110));
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'mobile-hero', '容器缩至手机实机 390/267px 时 ResizeObserver 必须立即切为 mobile-hero');
    assert.equal(currImg.src, spP['hd-sp_munin-v.webp'], `mobile-hero 必须强制加载 2:3 竖版立绘（严禁塞入横版图），实际：${currImg.src}`);

    const mobileHero = root.querySelector('[data-ks-mobile-hero="1"]');
    assert.ok(mobileHero, 'mobile-hero 透明赏图视窗 [data-ks-mobile-hero="1"] 必须存在');
    mobileHero.click();
    const lbMob = env.document.getElementById('ks-lightbox-overlay');
    assert.ok(lbMob, '点击手机 Hero 透明视窗必须打开全屏灯箱');
    assert.equal(lbMob.getAttribute('data-ks-lightbox-active-variant'), 'vertical', '手机端(390px)点击 Hero 打开灯箱应默认首展竖版立绘');
    assert.equal(lbMob.querySelector('img')?.src, spP['hd-sp_munin-v.webp']);
    api.closeLightbox();

    const pureArtBtn = mobileHero.querySelector('[data-ks-status-action="toggle-ui"]');
    assert.ok(pureArtBtn, '手机 Hero 视窗必须含「纯赏」按钮');
    pureArtBtn.click();
    assert.equal(root.getAttribute('data-ui-visible'), 'false', '点击「纯赏」必须切换至 data-ui-visible="false"');
    root.querySelector('[data-ks-status-action="toggle-ui"]')?.click();
    assert.equal(root.getAttribute('data-ui-visible'), 'true', '恢复面板后 data-ui-visible 应回到 true');

    // Grow back 390(267px) -> 1920(839px) -> restores cinema-wide + wide CG!
    root.clientWidth = 839;
    if (stageEl) stageEl.clientWidth = 839;
    env.HOST.innerWidth = 1920;
    ro._trigger(root, { width: 839, height: 520 });
    await new Promise(r => setTimeout(r, 110));
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'cinema-wide', '宽屏恢复 1920/839px 后必须切回 cinema-wide');
    assert.equal(currImg.src, spW['hd-sp_munin-h.webp'], '切回 cinema-wide 后必须重新加载横版 CG');

    // 5. Wide dual-domain failure auto-downgrades to layout-a + 2:3 vertical portrait (either primary or fallback CDN origin)!
    currImg.dispatchEvent(new env.HOST.Event('error')); // primary fails -> fallback CDN
    assert.ok(currImg.src.startsWith('https://img.ghuaoi.cc.cd/i/'), '横版主域失败应先切备域 CDN');
    currImg.dispatchEvent(new env.HOST.Event('error')); // fallback fails -> auto downgrade to layout-a + vertical!
    assert.equal(root.getAttribute('data-ks-stage-mode'), 'layout-a', '横版双域全失效时必须自动降级为 layout-a');
    const muninVertPath = new URL(spP['hd-sp_munin-v.webp']).pathname;
    assert.ok(
      currImg.src === spP['hd-sp_munin-v.webp'] || currImg.src === `https://img.ghuaoi.cc.cd${muninVertPath}`,
      `横版降级后必须无缝回落至 2:3 竖版立绘（主/备双域均允许），实际：${currImg.src}`,
    );

    // 6. Custom portrait URL suppresses official wide CG (NEVER clobbers user's custom art!)
    const customUrl = 'https://pic.91qubaobao.com/i/customMuninV037.webp';
    assert.equal(api.setCustomVisualUrl('portrait', customUrl, 'SP-CHAR-MUNIN-001').ok, true);
    const customMunin = api.resolveRoleVisual('SP-CHAR-MUNIN-001');
    assert.equal(customMunin.portraitUrl, customUrl);
    assert.equal(customMunin.portraitWideUrl, '', '用户配置自定义立绘时必须抑制官方横版 CG');
    assert.equal(env.document._innerHtmlWriteCount, 0);

    // 7. destroy() cleanly disconnects ResizeObserver!
    api.destroy();
    assert.equal(env.spies.resizeObservers.every(o => o.connected === false), true, 'destroy() 必须彻底 disconnect() 全部 ResizeObserver');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.7 Shift-Left 永久回归 B): 跨世界防剧透(无职Ch1-3幼年希露菲专属横竖图/Ch4菲兹零婚后/白面具七星零摘面具/影实表里双形态)与 openImageLightbox 双图切换/单图隐藏/非法协议拦截', async () => {
  const mtP = KS_MEDIA_URLS['mushoku-tensei'].portraits;
  const mtW = KS_MEDIA_URLS['mushoku-tensei'].portraitsWide;
  const eisP = KS_MEDIA_URLS['eminence-in-shadow'].portraits;
  const eisW = KS_MEDIA_URLS['eminence-in-shadow'].portraitsWide;
  const spP = KS_MEDIA_URLS['silver-palace'].portraits;
  const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;

  // 1. Mushoku Tensei Ch1 Mainline: child green-hair Sylphy -> ZERO white-hair wide/vertical CG, desktop uses the child-only wide portrait.
  const mtCh1Stat = buildInitialStatData();
  mtCh1Stat.世界 = {
    作品ID: 'mushoku-tensei',
    大版本: '无职转生',
    小版本: '无职转生',
    章节号: 1,
    章节名: '第一章 · 布耶纳村的幼年时光',
    地点: { id: 'MT-LOC-001', 显示名: '布耶纳村' },
    时间点: '甲龙历407年',
    模式: '主线',
  };
  mtCh1Stat.角色状态 = {
    'MT-CHAR-SYLPHY-001': makeRoleStub({ 显示名: '希露菲叶特', 当前形态: '', 可用形态: ['幼年'], 当前在场: true, 初始装备已载入: true }),
    'MT-CHAR-RUDEUS-001': makeRoleStub({ 显示名: '鲁迪乌斯', 当前形态: '少年期', 可用形态: ['少年期'], 当前在场: true, 初始装备已载入: true }),
  };

  const envMt = createMockHost({
    innerWidth: 1440,
    worldbookEntries: loadManifestWorldbookEntries([540, 542]),
    initialMvuData: { stat_data: structuredClone(mtCh1Stat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v037-mt-spoiler' },
  });
  try {
    mountHtml(envMt.document.body, STATUS_SHELL_HTML);
    await runScriptInMockHost('src/scripts/02_ks_console.js', envMt);
    await flushMicrotasks(8);
    const apiMt = envMt.HOST.__KS_CONSOLE__;
    const rootMt = envMt.document.querySelector('[data-ks-status="1"]');
    rootMt.clientWidth = 1080;

    const sylCh1 = apiMt.resolveRoleVisual('MT-CHAR-SYLPHY-001', null, '婚后');
    assert.equal(sylCh1.portraitUrl, mtP['hd-mt_sylphiette-v.webp'], `无职 Ch1 希露菲必须强锁绿发幼年高清竖图，实际：${sylCh1.portraitUrl}`);
    assert.equal(sylCh1.portraitWideUrl, mtW['hd-mt_sylphiette-h.webp'], '无职 Ch1–3 只能显示幼年横图，严禁泄露白发形态');

    apiMt.hydrateStatusBar(rootMt);
    rootMt.querySelector('[data-ks-tab="roles"]').click();
    rootMt.querySelector('[data-ks-role-id="MT-CHAR-SYLPHY-001"]').click();
    assert.equal(rootMt.getAttribute('data-ks-stage-mode'), 'cinema-wide', '无职 Ch1 幼年希露菲有专属横图，桌面端应显示宽屏舞台');
    assert.equal(rootMt.querySelector('[data-field="portrait"]')?.src, mtW['hd-mt_sylphiette-h.webp']);

    // Rudeus (male single-art) -> layout-a
    rootMt.querySelector('[data-ks-role-id="MT-CHAR-RUDEUS-001"]').click();
    assert.equal(rootMt.getAttribute('data-ks-stage-mode'), 'layout-a', '无职鲁迪乌斯(男角色)桌面端必须回退 layout-a');

    // Advance to Ch4: Sylphy locks to 菲兹学长 (ZERO 婚后 leak!) & Nanahoshi locks to 白面具 (ZERO 摘面具 leak!)
    const ch4Stat = structuredClone(mtCh1Stat);
    ch4Stat.世界.章节号 = 4;
    ch4Stat.角色状态['MT-CHAR-SYLPHY-001'].当前形态 = '婚后';
    ch4Stat.角色状态['MT-CHAR-SYLPHY-001'].可用形态 = ['幼年', '菲兹学长', '婚后'];
    ch4Stat.角色状态['MT-CHAR-NANAHOSHI-001'] = makeRoleStub({
      显示名: '七星静香',
      当前形态: '摘面具',
      可用形态: ['白面具', '摘面具'],
      当前在场: true,
      初始装备已载入: true,
    });
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: ch4Stat }, { type: 'message', message_id: 0 });

    const sylCh4 = apiMt.resolveRoleVisual('MT-CHAR-SYLPHY-001', null, '婚后');
    assert.equal(sylCh4.portraitUrl, mtP['hd-mt_sylphiette_fitz-v.webp'], `无职 Ch4 希露菲必须强锁菲兹学长竖版，实际：${sylCh4.portraitUrl}`);
    assert.equal(sylCh4.portraitWideUrl, mtW['hd-mt_sylphiette_fitz-h.webp'], '无职 Ch4 希露菲必须强锁菲兹学长横版（严禁泄露婚后横版）');
    assert.notEqual(sylCh4.portraitWideUrl, mtW['hd-mt_sylphiette_married-h.webp']);

    const nanaCh4 = apiMt.resolveRoleVisual('MT-CHAR-NANAHOSHI-001', null, '摘面具');
    assert.equal(nanaCh4.portraitUrl, mtP['hd-mt_nanahoshi_masked-v.webp'], `无职 Ch4 七星静香必须强锁白面具竖版，实际：${nanaCh4.portraitUrl}`);
    assert.equal(nanaCh4.portraitWideUrl, mtW['hd-mt_nanahoshi_masked-h.webp'], '无职 Ch4 七星静香必须强锁白面具横版（严禁泄露摘面具）');
    assert.notEqual(nanaCh4.portraitWideUrl, mtW['hd-mt_nanahoshi-h.webp']);

    // 2. EIS surface vs Shadow Garden forms (Beta & Rose)
    const eisStat = buildInitialStatData();
    eisStat.世界 = { 作品ID: 'eminence-in-shadow', 大版本: '影之实力者', 小版本: '影之实力者', 章节号: 5, 章节名: '自由', 地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都' }, 时间点: '王国历', 模式: '自由模式' };
    eisStat.控制.自由模式 = true;
    await envMt.HOST.Mvu.replaceMvuData({ stat_data: eisStat }, { type: 'message', message_id: 0 });
    const betaSg = apiMt.resolveRoleVisual('EIS-CHAR-BETA-001', null, '贝塔');
    const betaPub = apiMt.resolveRoleVisual('EIS-CHAR-BETA-001', null, '夏目香织');
    assert.equal(betaSg.portraitWideUrl, eisW['hd-eis_beta-h.webp']);
    assert.equal(betaPub.portraitWideUrl, eisW['hd-eis_beta_natsume-h.webp']);
    assert.notEqual(betaSg.portraitWideUrl, betaPub.portraitWideUrl);
    const rosePub = apiMt.resolveRoleVisual('EIS-CHAR-ROSE-001', null, '萝丝·奥里亚纳');
    const rose666 = apiMt.resolveRoleVisual('EIS-CHAR-ROSE-001', null, '编号666');
    assert.equal(rosePub.portraitWideUrl, eisW['hd-eis_rose-h.webp']);
    assert.equal(rose666.portraitWideUrl, eisW['hd-eis_rose_666-h.webp']);

    // 3. openImageLightbox: Desktop default wide + caption dedup (#924 [v037-P2-1]) + toggle + zoom reset; Mobile default vertical; Single-art hidden bar; Illegal protocols & control chars blocked!
    envMt.HOST.innerWidth = 1440;
    const lbDesk = apiMt.openImageLightbox({
      wideUrl: spW['hd-sp_munin-h.webp'],
      verticalUrl: spP['hd-sp_munin-v.webp'],
      title: '雾宁 · 立绘',
    });
    assert.ok(lbDesk && lbDesk.ok && lbDesk.hasDualVariants(), '双图 openImageLightbox 必须启用双形态切换');
    assert.equal(lbDesk.getVariant(), 'wide', '桌面端(1440px) openImageLightbox 必须默认展示横版 CG');
    const ovDesk = envMt.document.getElementById('ks-lightbox-overlay');
    const capDesk = ovDesk.querySelector('.ks-lightbox-caption');
    assert.equal(capDesk?.textContent, '雾宁 · 横版 CG', `#924 [v037-P2-1]: 双图灯箱标题必须剥离冗余「· 立绘」，避免「雾宁 · 立绘 · 横版 CG」叠词，实际：${capDesk?.textContent}`);
    const vBarDesk = ovDesk.querySelector('[data-ks-lightbox-variants="1"]');
    assert.equal(vBarDesk.hidden, false, '双图灯箱必须显示 [横版 CG] / [竖版立绘] 切换条');
    assert.equal(ovDesk.querySelector('img').src, spW['hd-sp_munin-h.webp']);
    lbDesk.setZoom(1.5);
    assert.equal(lbDesk.getZoom(), 1.5);
    ovDesk.querySelector('[data-ks-lightbox-variant="vertical"]').click();
    assert.equal(lbDesk.getVariant(), 'vertical', '点击「竖版立绘」后应立即切至 vertical');
    assert.equal(capDesk?.textContent, '雾宁 · 竖版立绘', `#924 [v037-P2-1]: 切竖版后灯箱标题应为「雾宁 · 竖版立绘」，实际：${capDesk?.textContent}`);
    assert.equal(ovDesk.querySelector('img').src, spP['hd-sp_munin-v.webp']);
    assert.equal(lbDesk.getZoom(), 1, '切换横/竖变体后缩放必须重置为 100%');
    ovDesk.querySelector('[data-ks-lightbox-variant="wide"]').click();
    assert.equal(ovDesk.querySelector('img').src, spW['hd-sp_munin-h.webp']);
    lbDesk.close();

    // Mobile default -> vertical
    envMt.HOST.innerWidth = 390;
    const lbMob = apiMt.openImageLightbox({
      wideUrl: spW['hd-sp_munin-h.webp'],
      verticalUrl: spP['hd-sp_munin-v.webp'],
      title: '雾宁 · 手机预览',
    });
    assert.equal(lbMob.getVariant(), 'vertical', '手机端(390px) openImageLightbox 必须默认展示竖版立绘');
    assert.equal(envMt.document.querySelector('#ks-lightbox-overlay img').src, spP['hd-sp_munin-v.webp']);
    lbMob.close();

    // Single-art -> variant toggle bar automatically hidden!
    envMt.HOST.innerWidth = 1440;
    const lbSingle = apiMt.openImageLightbox({
      verticalUrl: spP['05-rex.webp'],
      wideUrl: '',
      title: '雷可司',
    });
    assert.ok(lbSingle && lbSingle.ok);
    assert.equal(lbSingle.hasDualVariants(), false);
    assert.equal(envMt.document.querySelector('#ks-lightbox-overlay [data-ks-lightbox-variants="1"]').hidden, true, '单图角色灯箱必须自动隐藏切换条');
    lbSingle.close();

    // Illegal protocols & ASCII control chars (incl. data:image/ with \x00/\x1f/\x7f) rejected!
    assert.equal(apiMt.openImageLightbox({ url: 'javascript:alert(1)', title: 'XSS' }), null, 'openImageLightbox 必须拦截 javascript: 协议');
    assert.equal(apiMt.openImageLightbox({ wideUrl: 'file:///etc/passwd', verticalUrl: 'https://pic.91qubaobao.com/i/a\x00b.webp' }), null, 'openImageLightbox 必须拦截 file: 与 \\x00 控制字符链接');
    assert.equal(apiMt.openImageLightbox({ url: 'data:image/png;base64,abc\x1fdef' }), null, '#924: pickSafeLightboxUrl 必须拦截含 \\x1f 控制字符的 data:image/ 载荷');
    assert.equal(apiMt.openImageLightbox({ url: 'data:image/png;base64,abc\x7fdef' }), null, '#924: pickSafeLightboxUrl 必须拦截含 \\x7f DEL 字符的 data:image/ 载荷');
    assert.equal(envMt.document.getElementById('ks-lightbox-overlay'), null, '非法协议拦截后不得挂载灯箱 DOM');
  } finally {
    envMt.HOST.__KS_CONSOLE__?.destroy?.();
    envMt.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.8 Shift-Left 永久回归 A · #953 组①+④): 常规剧情回合 genuinelyAdvancedNoop (19:30→19:35 + 3名在场角色心里话) 立即刷新 DOM 且多角色胶囊切换全部展示最新心里话', async () => {
  const makeFloorStat = (timeStr, thoughts) => {
    const s = buildInitialStatData();
    s.世界 = {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 1,
      章节名: '序章 · 浮行之宫授勋遇袭案',
      地点: { id: 'SP-LOC-001', 显示名: '白银城-浮行之宫-授勋大厅' },
      时间点: timeStr,
      模式: '主线',
    };
    s.剧情状态.当前节点 = timeStr.includes('19:35') ? '授勋大厅察觉蜡油异味与巡检空档' : '第 1 章开局阶段';
    s.角色状态 = {
      'SP-CHAR-MUNIN-001': makeRoleStub({ 显示名: '雾宁', 当前在场: true, 初始装备已载入: true, 心里话: thoughts.munin }),
      'SP-CHAR-CINDERELLA-001': makeRoleStub({ 显示名: '厄什栗', 当前形态: '厄什栗', 可用形态: ['厄什栗'], 当前在场: true, 初始装备已载入: true, 心里话: thoughts.ashley }),
      'SP-CHAR-REDROSE-001': makeRoleStub({ 显示名: '红蔷薇', 当前在场: true, 初始装备已载入: true, 心里话: thoughts.redrose }),
    };
    return s;
  };

  const floor0Stat = makeFloorStat('三年前 · 浮行之宫授勋日 19:30', { munin: '', ashley: '', redrose: '' });
  const floor2StalePreClone = structuredClone(floor0Stat);
  const floor2New1935 = makeFloorStat('三年前 · 浮行之宫授勋日 19:35', {
    munin: '蜡油味道不对劲，先盯住东侧廊柱后的侍者。',
    ashley: '厅里人太多了，我得抓紧把账单清单递到后廊。',
    redrose: '这批受邀名流里混进了三个生面孔，真有趣。',
  });

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([200, 220, 224, 226]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(floor0Stat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v038-mvu-sync-noop' },
  });
  // Build chat[0] (Floor 0), chat[1] (user), chat[2] (AI floor with [Prompt Template] pre-cloned stale 19:30!)
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(floor0Stat) }];
  env.chat.push({ name: '玩家', is_user: true, mes: '环顾大厅，观察异常细节。' });
  env.chat.push({
    name: 'KinderSurprise',
    is_user: false,
    swipe_id: 0,
    mes: '灯火摇曳间，你嗅到一丝刺鼻蜡油味。<UpdateVariable><JSONPatch>[{"op":"replace","path":"/世界/时间点","value":"三年前 · 浮行之宫授勋日 19:35"}]</JSONPatch></UpdateVariable>',
    variables: [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(floor2StalePreClone) }],
  });

  try {
    const chatContainer = env.document.createElement('div');
    chatContainer.id = 'chat';
    const mes0 = env.document.createElement('div');
    mes0.className = 'mes';
    mes0.setAttribute('mesid', '0');
    mountHtml(mes0, STATUS_SHELL_HTML);
    const mes2 = env.document.createElement('div');
    mes2.className = 'mes';
    mes2.setAttribute('mesid', '2');
    mountHtml(mes2, STATUS_SHELL_HTML);
    chatContainer.appendChild(mes0);
    chatContainer.appendChild(mes2);
    env.document.body.appendChild(chatContainer);

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    const root0 = mes0.querySelector('[data-ks-status="1"]');
    const root2 = mes2.querySelector('[data-ks-status="1"]');
    api.hydrateStatusBar(root0);
    api.hydrateStatusBar(root2);
    root2.querySelector('[data-ks-tab="roles"]').click();

    // Before MVU finishes, Floor 2 still shows pre-cloned 19:30
    assert.ok((root2.querySelector('[data-field="time"]')?.textContent || '').includes('19:30'));

    // Fire VARIABLE_UPDATE_STARTED -> VARIABLE_UPDATE_ENDED (genuinelyAdvancedNoop=true: only time/node/3 inner thoughts changed, zero receipts!)
    // Note: chat[2].variables[0] STILL holds stale 19:30 synchronously during VARIABLE_UPDATE_ENDED (exact #A-DIAG timing)!
    const incomingVars = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(floor2New1935) };
    const prevVars = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(floor0Stat) };
    env.HOST.eventEmit(env.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    env.HOST.eventEmit(env.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, incomingVars, prevVars);

    // 1. Immediately after VARIABLE_UPDATE_ENDED (zero waiting), Floor 2 DOM MUST show 19:35 and fresh thought (NEVER '本轮心里话尚未更新')!
    const timeNow = root2.querySelector('[data-field="time"]')?.textContent || '';
    assert.ok(timeNow.includes('19:35'), `组①: genuinelyAdvancedNoop 回合必须立即刷新 DOM 时间点至 19:35，实际：${timeNow}`);
    const thoughtImmediate = root2.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.equal(thoughtImmediate.includes('本轮心里话尚未更新'), false, `组①: 严禁残留「本轮心里话尚未更新」，实际：${thoughtImmediate}`);
    assert.match(thoughtImmediate, /蜡油味道不对劲|账单清单递到后廊|三个生面孔/, `组①: 当前激活角色胶囊心里话应即时更新，实际：${thoughtImmediate}`);

    // 2. Host persists chat[2].variables[0] slightly later -> macrotask sync must keep Floor 2 at 19:35 and Floor 0 untouched at 19:30!
    env.chat[2].variables[0] = structuredClone(incomingVars);
    await new Promise(r => setTimeout(r, 40));
    await flushMicrotasks(6);
    assert.ok((root2.querySelector('[data-field="time"]')?.textContent || '').includes('19:35'));
    assert.ok((root0.querySelector('[data-field="time"]')?.textContent || '').includes('19:30'), 'Floor 0 历史楼层严禁被 Floor 2 刷新污染');

    // 3. Group ④: Switch role pills across ALL 3 present characters (1st/2nd/3rd) -> EVERY pill shows its exact fresh Turn-1 thought!
    const muninPill = root2.querySelector('[data-ks-role-id="SP-CHAR-MUNIN-001"]');
    const ashleyPill = root2.querySelector('[data-ks-role-id="SP-CHAR-CINDERELLA-001"]');
    const redrosePill = root2.querySelector('[data-ks-role-id="SP-CHAR-REDROSE-001"]');
    assert.ok(muninPill && ashleyPill && redrosePill, '状态栏角色轨应完整渲染全部 3 位在场角色胶囊');

    muninPill.click();
    const thought1 = root2.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.ok(thought1.includes('蜡油味道不对劲'), `组④: 切至雾宁必须显示其最新心里话，实际：${thought1}`);
    assert.equal(thought1.includes('本轮心里话尚未更新'), false);

    ashleyPill.click();
    const thought2 = root2.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.ok(thought2.includes('账单清单递到后廊'), `组④: 切至厄什栗必须显示其最新心里话，实际：${thought2}`);
    assert.equal(thought2.includes('本轮心里话尚未更新'), false);

    redrosePill.click();
    const thought3 = root2.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.ok(thought3.includes('三个生面孔'), `组④: 切至红蔷薇必须显示其最新心里话，实际：${thought3}`);
    assert.equal(thought3.includes('本轮心里话尚未更新'), false);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.8 Shift-Left 永久回归 B · #953 组②+③): 手动「重新处理变量」(stat_data置空+123ms重建空白DOM+高潮/资产零双算) 与 GENERATION_ENDED 抢跑竞态(空楼层+预克隆19:30双路径防污染)', async () => {
  // --------------------------------------------------------------------------
  // Sub-case A (组②): Manual 「重新处理变量」 on an ALREADY-SETTLED floor!
  //   - Floor 2 already settled climax (+1 -> total 1) & asset income;
  //   - Reprocess triggers VARIABLE_UPDATE_STARTED -> wipes chat[2].variables[0].stat_data = undefined
  //     -> emits VARIABLE_UPDATE_ENDED(19:48 + new thought + same climax receipt)
  //     -> +123ms later replaces Floor 2 DOM with blank unhydrated .ks-status-root & emits MESSAGE_RENDERED!
  // --------------------------------------------------------------------------
  const makeReprocStat = (timeStr, thought, climaxCount, pendingClimax) => {
    const s = buildInitialStatData();
    s.世界 = {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-爵区-莫格街-数探事务所' },
      时间点: timeStr,
      模式: '主线',
    };
    s.角色状态 = {
      'SP-CHAR-MUNIN-001': makeRoleStub({
        显示名: '雾宁',
        当前在场: true,
        初始装备已载入: true,
        情欲度: pendingClimax ? 100 : 35,
        私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: climaxCount },
        心里话: thought,
      }),
    };
    if (pendingClimax) {
      s.剧情状态.待处理事件 = { '高潮事件::SP-CHAR-MUNIN-001': true };
    }
    return s;
  };

  // Floor 0 has pending climax receipt; Turn 1 AI removes receipt -> settles _总高潮次数 0 -> 1!
  const f0Reproc = makeReprocStat('菲莉亚娜3年 · 秋 09:00', '', 0, true);
  const f2First = makeReprocStat('菲莉亚娜3年 · 秋 09:30', '首轮结算后的雾宁心里话。', 0, false);
  const f2Reprocessed = makeReprocStat('菲莉亚娜3年 · 秋 09:48', '手动重新处理变量后的最新心里话！', 1, false);

  const envA = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([201, 220]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(f0Reproc) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v038-reprocess-case' },
  });
  envA.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(f0Reproc) }];
  envA.chat.push({ name: '玩家', is_user: true, mes: '继续调查' });
  envA.chat.push({
    name: 'KinderSurprise',
    is_user: false,
    swipe_id: 0,
    mes: '案情推进。<UpdateVariable><JSONPatch>[]</JSONPatch></UpdateVariable>',
    variables: [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(f0Reproc) }],
  });

  try {
    const chatBox = envA.document.createElement('div');
    chatBox.id = 'chat';
    const mes2 = envA.document.createElement('div');
    mes2.className = 'mes';
    mes2.setAttribute('mesid', '2');
    mountHtml(mes2, STATUS_SHELL_HTML);
    chatBox.appendChild(mes2);
    envA.document.body.appendChild(chatBox);

    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(8);
    const apiA = envA.HOST.__KS_CONSOLE__;
    const root2Initial = mes2.querySelector('[data-ks-status="1"]');
    apiA.hydrateStatusBar(root2Initial);

    // First Turn settlement -> settles climax receipt once (0 -> 1) and marks Floor 2 in settledMessageIds
    const vars1 = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(f2First) };
    envA.HOST.eventEmit(envA.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    envA.HOST.eventEmit(envA.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, vars1, { stat_data: structuredClone(f0Reproc) });
    assert.equal(vars1.stat_data.角色状态['SP-CHAR-MUNIN-001'].私密档案._总高潮次数, 1, '首次结算应将 _总高潮次数 从 0 累增至 1');
    envA.chat[2].variables[0] = structuredClone(vars1);
    await new Promise(r => setTimeout(r, 30));

    // Manual 「重新处理变量」 on SAME already-settled Floor 2:
    // 1) VARIABLE_UPDATE_STARTED & MagVarUpdate transiently wipes chat[2].variables[0].stat_data = undefined!
    envA.HOST.eventEmit(envA.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    envA.chat[2].variables[0] = { initialized_lorebooks: ['KinderSurprise'], stat_data: undefined };
    const vars2 = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(f2Reprocessed) };
    envA.HOST.eventEmit(envA.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, vars2, { stat_data: structuredClone(f0Reproc) });

    // Must NOT double-count climax on already-settled floor (stays 1, NOT 2)!
    assert.equal(vars2.stat_data.角色状态['SP-CHAR-MUNIN-001'].私密档案._总高潮次数, 1, '组②: 手动「重新处理变量」严禁在已结算楼层重复累加 _总高潮次数');

    // 2) +123ms later (exact #A-DIAG timing), ST replaces .mes[mesid="2"] with a brand-new blank .ks-status-root & fires message_rendered while stat_data is STILL undefined!
    await new Promise(r => setTimeout(r, 125));
    while (mes2.firstChild) mes2.removeChild(mes2.firstChild);
    mountHtml(mes2, STATUS_SHELL_HTML);
    envA.HOST.eventEmit('message_rendered', 2);
    await new Promise(r => setTimeout(r, 70));
    await flushMicrotasks(6);

    const rebuiltRoot2 = mes2.querySelector('[data-ks-status="1"]');
    rebuiltRoot2.querySelector('[data-ks-tab="roles"]').click();
    const reprocTime = rebuiltRoot2.querySelector('[data-field="time"]')?.textContent || '';
    const reprocThought = rebuiltRoot2.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.ok(reprocTime.includes('09:48'), `组②: 「重新处理变量」重建空白 DOM 后必须精准水合 09:48，实际：${reprocTime}`);
    assert.ok(reprocThought.includes('手动重新处理变量后的最新心里话'), `组②: 重建 DOM 后必须呈现最新心里话而非空白，实际：${reprocThought}`);
    assert.equal(reprocThought.includes('本轮心里话尚未更新'), false);
  } finally {
    envA.HOST.__KS_CONSOLE__?.destroy?.();
    envA.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Sub-case B (组③): GENERATION_ENDED fires BEFORE VARIABLE_UPDATE_ENDED (>900ms slow MVU!)
  //   Tests BOTH (3a) empty chat[2].variables=[] AND (3b) [Prompt Template] pre-cloned stale 19:30!
  // --------------------------------------------------------------------------
  for (const mode of ['empty-floor', 'prompt-template-preclone']) {
    const base1930 = makeReprocStat('三年前 · 浮行之宫授勋日 19:30', '', 0, false);
    // Mark unbackfilled so any premature backfill write would be caught immediately!
    base1930.角色状态['SP-CHAR-MUNIN-001'].初始装备已载入 = false;
    const delayed1935 = makeReprocStat('三年前 · 浮行之宫授勋日 19:35', `慢速MVU延迟落盘心里话(${mode})`, 0, false);

    const envB = createMockHost({
      worldbookEntries: loadManifestWorldbookEntries([200, 220]),
      initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(base1930) },
      chatMetadata: { world_info: 'KinderSurprise', chat_id: `v038-race-${mode}` },
    });
    envB.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(base1930) }];
    envB.chat.push({ name: '玩家', is_user: true, mes: '前进' });
    envB.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      swipe_id: 0,
      mes: '慢速响应内容。<UpdateVariable><JSONPatch>[{"op":"replace","path":"/世界/时间点","value":"三年前 · 浮行之宫授勋日 19:35"}]</JSONPatch></UpdateVariable>',
      variables: mode === 'empty-floor'
        ? []
        : [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(base1930) }],
    });

    try {
      const chatBox = envB.document.createElement('div');
      chatBox.id = 'chat';
      const mes2 = envB.document.createElement('div');
      mes2.className = 'mes';
      mes2.setAttribute('mesid', '2');
      mountHtml(mes2, STATUS_SHELL_HTML);
      chatBox.appendChild(mes2);
      envB.document.body.appendChild(chatBox);

      await runScriptInMockHost('src/scripts/02_ks_console.js', envB);
      await flushMicrotasks(8);
      const apiB = envB.HOST.__KS_CONSOLE__;
      const root2 = mes2.querySelector('[data-ks-status="1"]');
      apiB.hydrateStatusBar(root2);

      // Spy on replaceMvuData to confirm 900ms fallback writes ZERO times onto awaiting chat[2]!
      let prematureWrites = 0;
      const origReplace = envB.HOST.Mvu.replaceMvuData;
      envB.HOST.Mvu.replaceMvuData = async (...args) => {
        prematureWrites++;
        return origReplace(...args);
      };

      // Emit GENERATION_ENDED and wait 1050ms (> 900ms fallback timer!)
      envB.HOST.eventEmit('generation_ended');
      await new Promise(r => setTimeout(r, 1050));
      await flushMicrotasks(4);

      assert.equal(prematureWrites, 0, `组③(${mode}): 等待 MVU 期间 900ms 兜底严禁抢跑写入 chat[2]，实际写入 ${prematureWrites} 次`);
      if (mode === 'empty-floor') {
        assert.equal(envB.chat[2].variables.length, 0, '组③(empty-floor): chat[2].variables 严禁被 0 楼旧快照提前污染');
      } else {
        assert.equal(
          envB.chat[2].variables[0].stat_data.角色状态['SP-CHAR-MUNIN-001'].初始装备已载入,
          false,
          '组③(prompt-template-preclone): 预克隆旧 19:30 副本严禁被 900ms 回填提前覆写',
        );
      }

      // Restore replaceMvuData & emit delayed VARIABLE_UPDATE_ENDED -> DOM MUST immediately render 19:35 + fresh thought!
      envB.HOST.Mvu.replaceMvuData = origReplace;
      const delayedVars = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(delayed1935) };
      envB.HOST.eventEmit(envB.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, delayedVars, { stat_data: structuredClone(base1930) });
      envB.chat[2].variables = [structuredClone(delayedVars)];
      await new Promise(r => setTimeout(r, 30));
      await flushMicrotasks(4);

      root2.querySelector('[data-ks-tab="roles"]').click();
      assert.ok((root2.querySelector('[data-field="time"]')?.textContent || '').includes('19:35'), `组③(${mode}): 延迟 MVU 事件到达后时间点必须精准刷新为 19:35`);
      assert.ok(
        (root2.querySelector('[data-field="innerThought"]')?.textContent || '').includes(`慢速MVU延迟落盘心里话(${mode})`),
        `组③(${mode}): 延迟 MVU 事件到达后心里话必须精准刷新`,
      );
    } finally {
      envB.HOST.__KS_CONSOLE__?.destroy?.();
      envB.cleanupAllTimers();
    }
  }
});

test('02_ks_console.js (Stage v0.3.8 Round 2 永久回归 · #966/#970): [A-P1-01] 预克隆未落盘窗口双路径连点3角色胶囊零回弹 + [B-P2-1] mvuInFlightFloorKeys 30s TTL防常驻锁死 + [A-P2-1/B-P2-3] 厄什栗Ch2公开提及红蔷薇零误裁且剧透语境与静态关系仍严密遮罩', async () => {
  const makeCh2Stat = (timeStr, thoughts, { backfillDone = true } = {}) => {
    const s = buildInitialStatData();
    s.元数据.卡版本 = '0.4.5';
    s.元数据.当前世界ID = 'silver-palace';
    s.世界 = {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-爵区-莫格街-数探事务所' },
      时间点: timeStr,
      模式: '主线',
    };
    s.剧情状态.当前节点 = timeStr.includes('09:15') ? '莫格街事务所首轮案卷核查' : '第一章开局';
    s.角色状态 = {
      'SP-CHAR-MUNIN-001': makeRoleStub({ 显示名: '雾宁', 当前在场: true, 初始装备已载入: backfillDone, 心里话: thoughts.munin }),
      'SP-CHAR-CINDERELLA-001': makeRoleStub({ 显示名: '厄什栗', 当前形态: '厄什栗', 可用形态: ['厄什栗'], 当前在场: true, 初始装备已载入: backfillDone, 心里话: thoughts.ashley }),
      'SP-CHAR-REDROSE-001': makeRoleStub({ 显示名: '红蔷薇', 当前在场: true, 初始装备已载入: backfillDone, 心里话: thoughts.redrose }),
    };
    return s;
  };

  const stale0900 = makeCh2Stat('菲莉亚娜3年 · 秋 09:00', { munin: '', ashley: '', redrose: '' });
  const fresh0915 = makeCh2Stat('菲莉亚娜3年 · 秋 09:15', {
    munin: '莫格街案卷刚摊开，先核对焦尸检验记录。',
    ashley: '楼下的红蔷薇女士刚才递来一张账单，得先收进抽屉里。',
    redrose: '事务所的门铃响了三声，看来他们已经接手这桩案子。',
  });

  // --------------------------------------------------------------------------
  // Part A ([A-P1-01]) + Part B ([A-P2-1 / B-P2-3])
  // --------------------------------------------------------------------------
  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([201, 220, 224, 226]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(stale0900) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v038-r2-from-override-and-rose' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(stale0900) }];
  env.chat.push({ name: '玩家', is_user: true, mes: '核查焦尸案卷并询问在场同伴。' });
  // Deliberately keep chat[2].variables[0] as STALE [Prompt Template] pre-clone (09:00, blank inner thoughts)!
  env.chat.push({
    name: 'KinderSurprise',
    is_user: false,
    swipe_id: 0,
    mes: '雾宁推来焦尸案卷，楼下传来访客声。<UpdateVariable><JSONPatch>[{"op":"replace","path":"/世界/时间点","value":"菲莉亚娜3年 · 秋 09:15"}]</JSONPatch></UpdateVariable>',
    variables: [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(stale0900) }],
  });

  try {
    const chatBox = env.document.createElement('div');
    chatBox.id = 'chat';
    const mes2 = env.document.createElement('div');
    mes2.className = 'mes';
    mes2.setAttribute('mesid', '2');
    mountHtml(mes2, STATUS_SHELL_HTML);
    chatBox.appendChild(mes2);
    env.document.body.appendChild(chatBox);

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    const root2 = mes2.querySelector('[data-ks-status="1"]');
    api.hydrateStatusBar(root2);
    root2.querySelector('[data-ks-tab="roles"]').click();

    const assertAll3PillsFresh = (rootEl, phaseLabel) => {
      const checks = [
        ['SP-CHAR-MUNIN-001', '莫格街案卷刚摊开，先核对焦尸检验记录'],
        ['SP-CHAR-CINDERELLA-001', '楼下的红蔷薇女士刚才递来一张账单'],
        ['SP-CHAR-REDROSE-001', '事务所的门铃响了三声'],
        // Click back to verify fromOverride survives repeated switches (not consumed on 1st click!)
        ['SP-CHAR-MUNIN-001', '莫格街案卷刚摊开，先核对焦尸检验记录'],
        ['SP-CHAR-CINDERELLA-001', '楼下的红蔷薇女士刚才递来一张账单'],
      ];
      for (const [roleId, expectedSnippet] of checks) {
        const pill = rootEl.querySelector(`[data-ks-role-id="${roleId}"]`);
        assert.ok(pill, `${phaseLabel}: 应渲染角色胶囊 ${roleId}`);
        pill.click();
        const thought = rootEl.querySelector('[data-field="innerThought"]')?.textContent || '';
        assert.equal(
          thought.includes('本轮心里话尚未更新'),
          false,
          `${phaseLabel} (${roleId}): 预克隆未落盘窗口内点击胶囊严禁回弹为「本轮心里话尚未更新」，实际：${thought}`,
        );
        assert.ok(
          thought.includes(expectedSnippet),
          `${phaseLabel} (${roleId}): 应保持最新心里话片段「${expectedSnippet}」，实际：${thought}`,
        );
      }
    };

    // Path 1: VARIABLE_UPDATE_ENDED fired while chat[2].variables[0] STILL holds stale 09:00 pre-clone!
    const incomingVars = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(fresh0915) };
    const prevVars = { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(stale0900) };
    env.HOST.eventEmit(env.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    env.HOST.eventEmit(env.HOST.Mvu.events.VARIABLE_UPDATE_ENDED, incomingVars, prevVars);

    assert.equal(env.chat[2].variables[0].stat_data.世界.时间点, '菲莉亚娜3年 · 秋 09:00', '前提校验：chat[2].variables[0] 此时仍未落盘');
    assertAll3PillsFresh(root2, 'A-P1-01 Path1(VARIABLE_UPDATE_ENDED未落盘窗口)');

    // [A-P2-1 / B-P2-3] On Ch2, Ashley's public mention of 红蔷薇 is preserved, while her static Ch2 secret relationship with 红蔷薇 remains masked!
    const ashleyRelText = root2.querySelector('[data-field="roleRelationships"]')?.textContent || '';
    assert.equal(ashleyRelText.includes('红蔷薇'), false, `A-P2-1: 厄什栗 Ch2 静态秘密关系「红蔷薇」仍须严密遮罩，实际：${ashleyRelText}`);
    assert.ok(ashleyRelText.includes('随剧情推进解锁'), `A-P2-1: 厄什栗 Ch2 遮罩关系行应显示「随剧情推进解锁」，实际：${ashleyRelText}`);

    // Path 2: Host wipes & rebuilds blank DOM on Floor 2 and emits MESSAGE_RENDERED while chat[2].variables[0] STILL holds stale 09:00!
    mes2.children.length = 0;
    mountHtml(mes2, STATUS_SHELL_HTML);
    env.HOST.eventEmit('message_rendered', 2);
    await flushMicrotasks(4);
    const root2Rebuilt = mes2.querySelector('[data-ks-status="1"]');
    assert.ok(root2Rebuilt, 'MESSAGE_RENDERED 应能重建并水合 Floor 2 状态栏');
    root2Rebuilt.querySelector('[data-ks-tab="roles"]').click();
    assertAll3PillsFresh(root2Rebuilt, 'A-P1-01 Path2(MESSAGE_RENDERED pendingFloorState未落盘窗口)');

    // [A-P2-1 / B-P2-3] Real spoiler context mentioning 红蔷薇 + 灰姑娘 / 石中流火 MUST STILL be masked on Ch2!
    const spoilerStat = structuredClone(fresh0915);
    spoilerStat.角色状态['SP-CHAR-CINDERELLA-001'].心里话 = '雨夜桥头红蔷薇暗中放行，灰姑娘与石中流火之谜绝不能被发现。';
    api.hydrateStatusBar(root2Rebuilt, spoilerStat);
    root2Rebuilt.querySelector('[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    const maskedThought = root2Rebuilt.querySelector('[data-field="innerThought"]')?.textContent || '';
    assert.equal(maskedThought.includes('雨夜桥头红蔷薇暗中放行'), false, `A-P2-1: 红蔷薇真实剧透语境必须被屏蔽，实际：${maskedThought}`);
    assert.equal(maskedThought.includes('灰姑娘'), false, `A-P2-1: 灰姑娘剧透词必须被屏蔽，实际：${maskedThought}`);
    assert.equal(maskedThought.includes('石中流火之谜'), false, `A-P2-1: 石中流火之谜剧透词必须被屏蔽，实际：${maskedThought}`);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // Part C ([B-P2-1]): mvuInFlightFloorKeys 30s TTL auto-expiry + MESSAGE_DELETED Map prune
  // --------------------------------------------------------------------------
  const origDateNow = Date.now;
  let fakeNow = origDateNow.call(Date);
  const ttlFloor0Stat = makeCh2Stat('菲莉亚娜3年 · 秋 09:00', {
    munin: '开局已就绪。',
    ashley: '账本齐备。',
    redrose: '静观其变。',
  }, { backfillDone: true });
  const ttlFloor2Stat = makeCh2Stat('菲莉亚娜3年 · 秋 09:20', {
    munin: '先确认物证袋是否封口。',
    ashley: '账本我已按日期理好。',
    redrose: '今晚雾气会很重。',
  }, { backfillDone: false });

  const envTtl = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([201, 220, 224, 226]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(ttlFloor0Stat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v038-r2-in-flight-ttl' },
  });
  envTtl.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(ttlFloor0Stat) }];
  // Expose outer Date into vm sandbox so Date.now() inside 02_ks_console.js tracks fakeNow deterministically
  envTtl.HOST.Date = Date;
  let replaceCalls = 0;
  const origNativeReplace = envTtl.HOST.Mvu.replaceMvuData.bind(envTtl.HOST.Mvu);
  envTtl.HOST.Mvu.replaceMvuData = async (...args) => {
    replaceCalls += 1;
    return origNativeReplace(...args);
  };

  try {
    Date.now = () => fakeNow;
    await runScriptInMockHost('src/scripts/02_ks_console.js', envTtl);
    await flushMicrotasks(8);
    replaceCalls = 0;

    // Push Floor 1 (user) + Floor 2 (AI with backfillDone:false & NO <UpdateVariable> tag) AFTER boot
    envTtl.chat.push({ name: '玩家', is_user: true, mes: '检查装备清单。' });
    envTtl.chat.push({
      name: 'KinderSurprise',
      is_user: false,
      swipe_id: 0,
      mes: '桌上摊开着几份普通物证登记表。',
      variables: [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(ttlFloor2Stat) }],
    });

    // 1. Trigger VARIABLE_UPDATE_STARTED without ever firing VARIABLE_UPDATE_ENDED (host crash simulation)
    envTtl.HOST.eventEmit(envTtl.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    fakeNow += 5000; // Still well inside 30s TTL
    envTtl.HOST.eventEmit('generation_ended');
    await new Promise(r => setTimeout(r, 980));
    await flushMicrotasks(6);
    assert.equal(replaceCalls, 0, 'B-P2-1: 30s TTL 内处于 MVU in-flight 期间应保持兜底锁写，不得提前回填');
    assert.equal(
      envTtl.chat[2].variables[0].stat_data.角色状态['SP-CHAR-MUNIN-001'].初始装备已载入,
      false,
      'B-P2-1: TTL 未过期前不得提前写入初始装备',
    );

    // 2. Advance clock past 30s TTL -> stale in-flight lock MUST auto-expire so fallback backfill resumes cleanly!
    fakeNow += 31000;
    envTtl.HOST.eventEmit('generation_ended');
    await new Promise(r => setTimeout(r, 980));
    await flushMicrotasks(8);
    assert.ok(replaceCalls >= 1, `B-P2-1: 超过 30s TTL 后陈旧 in-flight 锁必须自动释放并允许兜底回填，实际写入 ${replaceCalls} 次`);
    assert.equal(
      envTtl.chat[2].variables[0].stat_data.角色状态['SP-CHAR-MUNIN-001'].初始装备已载入,
      true,
      'B-P2-1: TTL 释放后角色初始装备回填应正常完成',
    );

    // 3. Re-mark in-flight and verify MESSAGE_DELETED safely prunes Map via .keys() without throwing!
    envTtl.HOST.eventEmit(envTtl.HOST.Mvu.events.VARIABLE_UPDATE_STARTED);
    assert.doesNotThrow(() => envTtl.HOST.eventEmit('message_deleted', 2), 'B-P2-1: MESSAGE_DELETED 清理 Map 型 mvuInFlightFloorKeys 不得抛错');
  } finally {
    Date.now = origDateNow;
    envTtl.HOST.__KS_CONSOLE__?.destroy?.();
    envTtl.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.9 永久回归 · #1004 组①②④⑥⑦): 安全模式(老板键)0延迟强退与持久化 + ‹1/N›胶囊/分组选单/手动锁释放 + 女管理员舞台面具互切 + 灯箱懒加载胶片条与P2-2镜像样式', async () => {
  const s0 = buildInitialStatData();
  s0.元数据.卡版本 = '0.4.5';
  s0.元数据.当前世界ID = 'arknights-endfield';
  s0.世界 = {
    作品ID: 'arknights-endfield',
    大版本: '明日方舟：终末地',
    小版本: '明日方舟：终末地',
    章节号: 1,
    章节名: '第一章 · 谷地唤醒',
    地点: { id: 'EF-LOC-001', 显示名: '四号谷地-帝江号舰桥' },
    时间点: '新历 · 10:00',
    模式: '自由',
  };
  s0.角色状态 = {
    'EF-CHAR-ENDMIN-F-001': makeRoleStub({ 显示名: '女管理员', 当前在场: true, 初始装备已载入: true, 情欲度: 10, 心里话: '舰桥终端读数稳定。' }),
    'SP-CHAR-CINDERELLA-001': makeRoleStub({ 显示名: '厄什栗', 当前形态: '厄什栗', 可用形态: ['厄什栗', '灰姑娘'], 当前在场: true, 初始装备已载入: true, 情欲度: 80, 心里话: '茶水已经备好了。' }),
  };

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([201, 224, 225, 400, 436, 437]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(s0) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v039-console-variants-chat-a' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(s0) }];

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
    assert.equal(api.version, '0.4.5');

    const root = mes0.querySelector('[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();
    root.querySelector('[data-ks-role-id="EF-CHAR-ENDMIN-F-001"]').click();

    // 1. Group ② & ④: Stage ‹ 1/N › capsule + mask toggle visible for EF-CHAR-ENDMIN-F-001
    const capsule = root.querySelector('[data-field="variantCapsule"]');
    const counter = root.querySelector('[data-field="variantCounter"]');
    const maskBtn = root.querySelector('[data-field="maskToggleBtn"]');
    assert.ok(capsule && capsule.hidden === false, '组②: 多差分女管理员必须显示 ‹1/N› 立绘切换胶囊');
    assert.equal(counter?.textContent, '1/20', `组②: 非安全模式下女管理员应显示 1/20，实际：${counter?.textContent}`);
    assert.ok(maskBtn && maskBtn.hidden === false, '组④: 女管理员舞台必须自动显示一键面具开关');
    assert.equal(maskBtn.getAttribute('aria-pressed'), 'false');

    // Cycle next -> prev -> prev (wrap to 20/20) -> reset auto
    root.querySelector('[data-ks-status-action="variant-next"]').click();
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '2/20', '点击 › 应切至 2/20');
    root.querySelector('[data-ks-status-action="variant-prev"]').click();
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '1/20', '点击 ‹ 应退回 1/20');
    root.querySelector('[data-ks-status-action="variant-prev"]').click();
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '20/20', '1/20 点 ‹ 应循环绕回 20/20');
    root.querySelector('[data-ks-status-action="variant-reset-auto"]').click();
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '1/20', '点「恢复自动」应释放手动锁并回归默认槽位 1/20');

    // Stage one-click mask toggle on base (default <-> ef_endministrator_f_masked) and intimate s2 pair
    maskBtn.click();
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_masked', '组④: 常态点面具必须切至 ef_endministrator_f_masked');
    assert.equal(maskBtn.getAttribute('aria-pressed'), 'true');
    assert.ok((maskBtn.textContent || '').includes('戴'));
    maskBtn.click();
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'default', '组④: 再次点面具必须精准切回 default');
    assert.equal(maskBtn.getAttribute('aria-pressed'), 'false');

    // 2. Group ①: Manually lock unsafe s2 -> open popover -> trigger Boss Key -> 0ms rollback to SFW + localStorage + event!
    const lockRes = api.selectCharacterVariant('EF-CHAR-ENDMIN-F-001', 'ef_endministrator_f_s2_unmasked');
    assert.equal(lockRes.ok, true);
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_s2_unmasked');
    // Mask toggle on s2 pair works cleanly!
    maskBtn.click();
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_s2_masked', '组④: s2 私密态点面具必须精准切至 ef_endministrator_f_s2_masked');

    // Open grouped variant menu popover -> verify all 3 groups appear when safeMode=false
    root.querySelector('[data-ks-status-action="toggle-variant-menu"]').click();
    const popover = root.querySelector('[data-field="variantPopover"]');
    assert.ok(popover && popover.hidden === false, '组②: 点击胶囊中央应展开立绘分组选单浮层');
    const popTextOpen = popover.textContent || '';
    assert.ok(popTextOpen.includes('常服 / 衣柜') && popTextOpen.includes('心情互动') && popTextOpen.includes('私密进阶'), '非安全模式下选单应完整呈现三大分组');
    assert.ok(popover.querySelectorAll('[data-ks-safe="false"]').length >= 1, '非安全模式下应包含私密变体项');

    const safeEvents = [];
    env.HOST.addEventListener('ks:safe-mode-changed', ev => safeEvents.push(ev.detail));

    // Click topbar Boss Key (安全模式)
    root.querySelector('[data-ks-status-action="toggle-safe-mode"]').click();
    assert.equal(api.getSafeMode(), true, '组①: 点击顶栏老板键后 getSafeMode 必须为 true');
    assert.equal(env.HOST.localStorage.getItem('kinder-surprise:safe-mode:v1'), 'true', '组①: 老板键状态必须持久化至 kinder-surprise:safe-mode:v1');
    assert.equal(root.getAttribute('data-ks-safe-mode'), 'true', '组①: 状态栏根节点必须挂 data-ks-safe-mode="true"');
    assert.equal(safeEvents.length, 1);
    assert.equal(safeEvents[0]?.enabled, true);

    // Locked unsafe s2 MUST have been instantly rolled back to SFW & unsafe selection rejected!
    const afterSafeInfo = api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001');
    assert.equal(afterSafeInfo?.activeVariant?.safe, true, '组①: 开启老板键后已手动锁定的私密图必须 0 延迟回落 SFW 常服');
    assert.equal(afterSafeInfo?.isManualLocked, false, '组①: 被老板键拦截的私密手动锁必须同步清除');
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '1/13', '组①: 开启老板键后女管理员胶囊总数应即时缩减为 13 条 SFW');
    assert.equal((popover.textContent || '').includes('私密进阶'), false, '组①: 安全模式下选单浮层严禁显示「私密进阶」分组');
    assert.equal(popover.querySelectorAll('[data-ks-safe="false"]').length, 0, '组①: 安全模式下选单浮层严禁残存任何 safe=false 选项');
    assert.equal(api.selectCharacterVariant('EF-CHAR-ENDMIN-F-001', 'ef_endministrator_f_s2_unmasked').ok, false, '组①: 安全模式下手动选择私密变体必须被拦截');

    // Turn Boss Key OFF -> full catalog restored
    root.querySelector('[data-ks-status-action="toggle-safe-mode"]').click();
    assert.equal(api.getSafeMode(), false);
    assert.equal(env.HOST.localStorage.getItem('kinder-surprise:safe-mode:v1'), 'false');
    assert.equal(root.querySelector('[data-field="variantCounter"]')?.textContent, '1/20');

    // 3. Group ②: Per-chat/form lock isolation + form change & chat switch release
    root.querySelector('[data-ks-role-id="SP-CHAR-CINDERELLA-001"]').click();
    const ashleyAuto = api.resolveCharacterActiveVariant('SP-CHAR-CINDERELLA-001', null, '厄什栗');
    assert.equal(ashleyAuto?.activeVariant?.group, 'intimate_s2', '组③联动: 情欲度 80 非安全模式下厄什栗应自动命中 intimate_s2');
    api.selectCharacterVariant('SP-CHAR-CINDERELLA-001', 'sp_ashley_winter', { formName: '厄什栗' });
    assert.equal(api.resolveCharacterActiveVariant('SP-CHAR-CINDERELLA-001', null, '厄什栗')?.isManualLocked, true);
    // Switching form to 灰姑娘 isolates lock cleanly and exposes only 7 灰姑娘 entries
    const cindInfo = api.resolveCharacterActiveVariant('SP-CHAR-CINDERELLA-001', null, '灰姑娘');
    assert.equal(cindInfo?.catalog?.length, 7, '灰姑娘目录应为 1 默认 + 6 变体 = 7');
    assert.equal(cindInfo?.isManualLocked, false, '组②: 切换形态不得沿用旧形态手动锁');
    // Switching chat releases previous chat's manual locks automatically!
    env.chatMetadata.chat_id = 'v039-console-variants-chat-b';
    env.HOST.eventEmit('chat_id_changed');
    assert.equal(api.resolveCharacterActiveVariant('SP-CHAR-CINDERELLA-001', null, '厄什栗')?.isManualLocked, false, '组②: 切换聊天后旧聊天手动锁必须自动隔离/释放');

    // 4. Group ⑥: Fullscreen Lightbox bottom lazy-loaded Filmstrip + reverse sync + Boss Key + Mask toggle inside Lightbox
    const pickedVariants = [];
    const lbCatalog = api.getCharacterVariantCatalog('EF-CHAR-ENDMIN-F-001', '', { safeMode: false });
    const lbRes = api.openImageLightbox({
      title: '女管理员',
      charId: 'EF-CHAR-ENDMIN-F-001',
      formName: '',
      catalog: lbCatalog,
      activeVariantId: 'default',
      onSelectVariant: v => {
        pickedVariants.push(typeof v === 'string' ? v : v?.id);
      },
    });
    assert.equal(lbRes?.ok, true, '组⑥: 多差分全屏灯箱 openImageLightbox 必须返回 ok: true');
    const lbOverlay = env.document.getElementById('ks-lightbox-overlay');
    assert.ok(lbOverlay, '组⑥: 多差分全屏灯箱 DOM 必须成功挂载');
    const strip = lbOverlay.querySelector('[data-ks-lightbox-filmstrip="1"]');
    assert.ok(strip && strip.hidden === false, '组⑥: 底部横向缩略图胶片条必须显示');
    const thumbs = lbOverlay.querySelectorAll('[data-ks-lightbox-thumb="1"]');
    assert.equal(thumbs.length, 20, '组⑥: 非安全模式下女管理员灯箱胶片条应含 20 张缩略图');
    for (const im of strip.querySelectorAll('img')) {
      assert.equal(im.getAttribute('loading'), 'lazy', '组⑥: 胶片条缩略图必须强制 loading="lazy"');
      assert.equal(im.getAttribute('decoding'), 'async', '组⑥: 胶片条缩略图必须强制 decoding="async"');
    }
    // Click 2nd thumb (ef_endministrator_f_alt) -> reverse syncs to status bar!
    thumbs[1].click();
    assert.equal(pickedVariants.at(-1), 'ef_endministrator_f_alt', '组⑥: 点击胶片条缩略图必须触发 onSelectVariant 回调');
    assert.equal(thumbs[1].getAttribute('aria-current'), 'true', '组⑥: 当前激活缩略图必须标 aria-current="true"');
    assert.equal(api.resolveCharacterActiveVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_alt', '组⑥: 灯箱点缩略图必须反向同步到状态栏');

    // Lightbox mask toggle switches alt -> alt_masked cleanly!
    const lbMaskBtn = lbOverlay.querySelector('[data-ks-lightbox-action="toggle-mask"]');
    assert.ok(lbMaskBtn && lbMaskBtn.hidden === false, '组⑥: 女管理员灯箱顶栏必须显示面具按钮');
    lbMaskBtn.click();
    assert.equal(pickedVariants.at(-1), 'ef_endministrator_f_alt_masked', '组⑥: 灯箱内点面具必须精准切换至 ef_endministrator_f_alt_masked');
    assert.equal(lbMaskBtn.getAttribute('aria-pressed'), 'true');

    // Lightbox Boss Key live-filters filmstrip from 20 down to 13 SFW thumbs!
    lbOverlay.querySelector('[data-ks-lightbox-action="toggle-safe-mode"]').click();
    assert.equal(api.getSafeMode(), true);
    assert.equal(lbOverlay.getAttribute('data-ks-safe-mode'), 'true');
    const safeThumbs = lbOverlay.querySelectorAll('[data-ks-lightbox-thumb="1"]');
    assert.equal(safeThumbs.length, 13, '组⑥: 灯箱内开老板键必须实时将胶片条缩减为 13 张 SFW 缩略图');
    assert.equal(lbOverlay.querySelectorAll('[data-ks-lightbox-thumb="1"][data-ks-safe="false"]').length, 0);
    api.closeLightbox();

    // 5. Group ⑦: Triple-insurance #ks-console-style mirror includes v0.3.9 + P2-2 14px fade mask & zero innerHTML
    const styleEl = env.document.getElementById('ks-console-style');
    const cssText = styleEl?.textContent || '';
    for (const token of ['data-ks-safe-mode="true"', '.ks-variant-stage-dock', '.ks-lightbox-filmstrip', 'calc(100% - 14px)']) {
      assert.ok(cssText.includes(token), `组⑦: #ks-console-style 三保险镜像必须包含 ${token}`);
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js (Stage v0.3.9 Round 2 永久回归 · #1022): A-P1-2 formatShortVariantLabel(婚后希露菲14项前6字0撞名/女管理员20项0前缀) + A-P1-1/A-P2-1安全钮第2位与选单头去叠词 + A-P2-2/B-P2-3竖屏默认竖版与双角标 + A-P1-01恢复自动广播', async () => {
  const s0 = buildInitialStatData();
  s0.元数据.卡版本 = '0.4.5';
  s0.元数据.当前世界ID = 'mushoku-tensei';
  s0.世界 = {
    作品ID: 'mushoku-tensei',
    大版本: '无职转生',
    小版本: '无职转生',
    章节号: 5,
    章节名: '第五章 · 家族新篇',
    地点: { id: 'MT-LOC-001', 显示名: '拉诺亚魔法大学-宅邸' },
    时间点: '甲龙历 422 年 · 10:00',
    模式: '自由',
  };
  s0.角色状态 = {
    'MT-CHAR-SYLPHY-001': makeRoleStub({ 显示名: '希露菲叶特', 当前形态: '婚后', 可用形态: ['幼年', '菲兹学长', '婚后'], 当前在场: true, 初始装备已载入: true, 情欲度: 10, 心里话: '今天家里很安静。' }),
    'EF-CHAR-ENDMIN-F-001': makeRoleStub({ 显示名: '女管理员', 当前在场: true, 初始装备已载入: true, 情欲度: 10, 心里话: '系统参数一切正常。' }),
  };

  const env = createMockHost({
    worldbookEntries: loadManifestWorldbookEntries([436, 437, 542, 543]),
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(s0) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v039-r2-console-guards' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(s0) }];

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
    const root = mes0.querySelector('[data-ks-status="1"]');
    api.hydrateStatusBar(root);
    root.querySelector('[data-ks-tab="roles"]').click();

    // 1. A-P1-1: safeModeBtn is strictly the 2nd button inside .ks-status-quick-actions!
    const quickBtns = Array.from(root.querySelectorAll('.ks-status-quick-actions > button'));
    assert.equal(quickBtns[1]?.getAttribute('data-field'), 'safeModeBtn', 'A-P1-1: safeModeBtn 必须前置位于 .ks-status-quick-actions 第 2 位');

    // 2. A-P1-2 & A-P2-1: Married Sylphy 14 variants have ZERO role/form prefix redundancy, 14/14 distinct 8-char prefixes (SFW 6-char 0 collisions) & concise popover header
    const sylphyCat = api.getCharacterVariantCatalog('MT-CHAR-SYLPHY-001', '婚后', { safeMode: false });
    assert.equal(sylphyCat.length, 14, '婚后希露菲应有 14 条目录项');
    const sylphyFullSet = new Set();
    const sylphyPrefix8 = new Set();
    const sylphySfwPrefix6 = new Set();
    for (const item of sylphyCat) {
      const shortLbl = api.formatShortVariantLabel(item.label, '希露菲叶特', item);
      assert.ok(shortLbl.length > 0, `shortLabel 不得为空：${item.id}`);
      assert.equal(/^(?:希露菲|婚后)[·\-]/.test(shortLbl), false, `A-P1-2: 婚后希露菲短标不得残留角色/形态前缀：${shortLbl}`);
      assert.equal(sylphyFullSet.has(shortLbl), false, `A-P1-2: 婚后希露菲选单短标不得重名：「${shortLbl}」`);
      sylphyFullSet.add(shortLbl);
      const p8 = shortLbl.slice(0, 8);
      assert.equal(sylphyPrefix8.has(p8), false, `A-P1-2: 婚后希露菲选单短标前 8 字撞名：「${p8}」(完整短标：${shortLbl})`);
      sylphyPrefix8.add(p8);
      if (item.safe !== false) {
        const p6 = shortLbl.slice(0, 6);
        assert.equal(sylphySfwPrefix6.has(p6), false, `A-P1-2: 婚后希露菲常服/心情短标前 6 字撞名：「${p6}」(完整短标：${shortLbl})`);
        sylphySfwPrefix6.add(p6);
      }
    }

    root.querySelector('[data-ks-role-id="MT-CHAR-SYLPHY-001"]').click();
    root.querySelector('[data-ks-status-action="toggle-variant-menu"]').click();
    const popTitle = root.querySelector('[data-field="variantPopoverTitle"]')?.textContent || '';
    assert.equal(popTitle, '希露菲叶特 (14)', `A-P2-1: 分组选单标题应精简为「希露菲叶特 (14)」，实际：${popTitle}`);
    assert.equal(popTitle.includes('· 立绘'), false, 'A-P2-1: 分组选单标题不得包含冗余「· 立绘」');

    // Verify Endministrator-F 20 items have 0 redundant role prefix & mobileMaskToggleBtn uses compact copy
    const endminCat = api.getCharacterVariantCatalog('EF-CHAR-ENDMIN-F-001', '', { safeMode: false });
    assert.equal(endminCat.length, 20);
    for (const item of endminCat) {
      const shortLbl = api.formatShortVariantLabel(item.label, '女管理员', item);
      assert.equal(/^(?:女管理员|管理员)[·\-]/.test(shortLbl), false, `A-P1-2: 女管理员短标不得残留角色前缀：${shortLbl}`);
    }
    root.querySelector('[data-ks-role-id="EF-CHAR-ENDMIN-F-001"]').click();
    const mobMaskBtn = root.querySelector('[data-field="mobileMaskToggleBtn"]');
    assert.ok(mobMaskBtn && (mobMaskBtn.textContent === '面具:摘' || mobMaskBtn.textContent === '面具:戴'), `A-P1-1: 手机端面具按钮应使用紧凑文案，实际：${mobMaskBtn?.textContent}`);

    // 3. A-P2-2 & B-P2-3: Portrait viewport (390x844) defaults to vertical, deduped title, dual badges [私密]+[面具]
    env.HOST.innerWidth = 390;
    env.HOST.innerHeight = 844;
    const lbPortRes = api.openImageLightbox({
      title: '女管理员 · 立绘',
      charId: 'EF-CHAR-ENDMIN-F-001',
      catalog: endminCat,
      activeVariantId: 'default',
    });
    assert.equal(lbPortRes?.ok, true);
    const lbPort = env.document.getElementById('ks-lightbox-overlay');
    assert.equal(lbPort?.getAttribute('data-ks-lightbox-active-variant'), 'vertical', 'A-P2-2: 390x844 竖屏灯箱默认应落 vertical（竖版立绘）');
    const lbTitleText = lbPort.querySelector('.ks-lightbox-title')?.textContent || lbPort.textContent || '';
    assert.equal(lbTitleText.includes('· 立绘'), false, `A-P2-2: 委托/目录灯箱标题严禁残存「· 立绘」叠词，实际：${lbTitleText}`);
    const dualBadgeThumbs = Array.from(lbPort.querySelectorAll('.ks-lightbox-thumb-badges')).filter(
      box => box.querySelector('.is-intimate') && box.querySelector('.is-masked'),
    );
    assert.ok(dualBadgeThumbs.length >= 4, `B-P2-3: 女管理员胶片条应有 >=4 张同时展示 [私密]+[面具] 双角标，实际：${dualBadgeThumbs.length}`);
    api.closeLightbox();

    // Desktop 1440x900 still defaults to wide
    env.HOST.innerWidth = 1440;
    env.HOST.innerHeight = 900;
    api.openImageLightbox({ title: '女管理员', charId: 'EF-CHAR-ENDMIN-F-001', catalog: endminCat, activeVariantId: 'default' });
    assert.equal(env.document.getElementById('ks-lightbox-overlay')?.getAttribute('data-ks-lightbox-active-variant'), 'wide', '桌面 1440x900 灯箱应默认落 wide（横版 CG）');
    api.closeLightbox();

    // 4. A-P1-01: resetCharacterVariantAuto broadcasts { resetAuto: true, manual: false }
    const variantEvents = [];
    env.HOST.addEventListener('ks:variant-changed', ev => variantEvents.push(ev.detail));
    api.selectCharacterVariant('EF-CHAR-ENDMIN-F-001', 'ef_endministrator_f_alt');
    api.resetCharacterVariantAuto('EF-CHAR-ENDMIN-F-001');
    const lastVarEv = variantEvents.at(-1);
    assert.equal(lastVarEv?.resetAuto, true, 'A-P1-01: resetCharacterVariantAuto 广播必须带 resetAuto: true');
    assert.equal(lastVarEv?.manual, false, 'A-P1-01: resetCharacterVariantAuto 广播必须带 manual: false');

    // 5. A-P1-1 / A-P2-1 / B-P2-3: #ks-console-style triple-insurance mirror assertions
    const cssText = env.document.getElementById('ks-console-style')?.textContent || '';
    for (const token of [
      '.ks-variant-popover-head,.custom-ks-variant-popover-head{display:flex;flex-wrap:nowrap',
      'calc(100% - 12px)',
      '.ks-lightbox-thumb-badges,.custom-ks-lightbox-thumb-badges',
      'to right,#000 calc(100% - 14px)',
    ]) {
      assert.ok(cssText.includes(token), `Round 2 #ks-console-style 必须镜像样式片段：${token}`);
    }
    assert.ok(/@media\s*\(max-width:480px\)[\s\S]*\.ks-role-mobile-hero-actions[\s\S]*flex-wrap:nowrap/.test(cssText), 'A-P1-1: #ks-console-style <=480px 必须包含 .ks-role-mobile-hero-actions flex-wrap:nowrap');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});
