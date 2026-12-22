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
  // Eminence in Shadow: C02(301), LOC-001(308), Cid 详/略(330,331), Alpha 详/略(332,333), Nu 详/略(348,349), Rose 详/略(350,351)
  const entries = loadManifestWorldbookEntries([
    200, 201, 203, 220, 221, 224, 225, 250, 256,
    301, 308, 330, 331, 332, 333, 348, 349, 350, 351,
  ]);
  for (const e of entries) {
    if ([200, 203, 220, 225, 250, 301].includes(e.id)) e.enabled = true;
    if (e.id === 256 || e.id === 348 || e.id === 349) e.enabled = false;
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
      卡版本: '0.2.1',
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
    assert.equal(api.version, '0.2.1');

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
    assert.ok(statusRoot.querySelector('[data-field="roleExtensions"]').textContent.includes('反应釜属性'), '应渲染扩展特征芯片');
    assert.ok(statusRoot.querySelector('[data-field="roleAbilities"]').textContent.length > 4, '应渲染能力列表');
    assert.ok(statusRoot.querySelector('[data-field="roleGearList"]').textContent.length > 4, '应渲染角色装备列表');

    // UI-02: In Mainline Ch1, locked form 「灰姑娘」 (unlocks at Ch3) MUST be hidden!
    assert.equal(
      statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="灰姑娘"]'),
      null,
      'UI-02: 主线第 1 章必须隐藏尚未解锁的「灰姑娘」形态切换按钮',
    );

    // Advance to Ch3 (where 「灰姑娘」 unlocks per formUnlockChapters) -> verify dual-form switch via status bar button!
    const ch3Stat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    ch3Stat.世界.章节号 = 3;
    await env.HOST.Mvu.replaceMvuData({ stat_data: ch3Stat }, { type: 'message', message_id: 0 });
    api.hydrateStatusBar(statusRoot);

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
    已知信息: { wbProId: '350', wbLiteId: '351', 跨界来源世界: 'eminence-in-shadow' },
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
    assert.equal(api.version, '0.2.1');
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

test('02_ks_console.js (Stage 2.5 Round 1 QA P0/P1 回归 v0.2.1): 异步延迟 Mvu 高潮结算(AI-02)、防剧透/反术语、努力不误触(AI-01)、主角书禁启(AI-05)、私语ID替换(AI-07)与 UI-01/06/09', async () => {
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
      已知信息: { wbProId: '350', wbLiteId: '351' },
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
        已知信息: { wbProId: '350', wbLiteId: '351' },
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
