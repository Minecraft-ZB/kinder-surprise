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

const DEMO_WB_DIR = path.join(PROJECT_ROOT, 'src', 'worldbook', 'worlds', 'demo-hub');
const STATUS_SHELL_HTML = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
const CONSOLE_SOURCE = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '02_ks_console.js'), 'utf8');

function buildDemoWorldbookEntries() {
  const read = rel => fs.readFileSync(path.join(DEMO_WB_DIR, rel), 'utf8');
  return [
    {
      uid: 100,
      id: 100,
      name: '[demo-hub][章节]DEMO-C01 初抵中转站',
      comment: '[demo-hub][章节]DEMO-C01 初抵中转站',
      enabled: true,
      constant: true,
      keys: [],
      content: read('chapters/0100_id100_DEMO-C01_初抵中转站.md'),
    },
    {
      uid: 101,
      id: 101,
      name: '[demo-hub][地点]DEMO-LOC-001 星穹中转站',
      comment: '[demo-hub][地点]DEMO-LOC-001 星穹中转站',
      enabled: true,
      constant: false,
      keys: ['星穹中转站', '迎宾广场', '奇趣试验场'],
      content: read('locations/0101_id101_DEMO-LOC-001_星穹中转站.md'),
    },
    {
      uid: 105,
      id: 105,
      name: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜',
      comment: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜',
      enabled: true,
      constant: false,
      keys: ['露娜', '星轨领航员', 'Luna'],
      content: read('characters/0105_id105_DEMO-CHAR-LUNA-001_露娜_详.md'),
    },
    {
      uid: 106,
      id: 106,
      name: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔',
      comment: '[demo-hub][角色-详]DEMO-CHAR-KAI-001 凯尔',
      enabled: false,
      constant: false,
      keys: ['凯尔', '奇趣工坊长', '星装形态'],
      content: read('characters/0106_id106_DEMO-CHAR-KAI-001_凯尔_详.md'),
    },
    {
      uid: 107,
      id: 107,
      name: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔',
      comment: '[demo-hub][角色-略]DEMO-CHAR-KAI-001 凯尔',
      enabled: true,
      constant: false,
      keys: ['凯尔', '奇趣工坊长', '星装形态'],
      content: read('characters/0107_id107_DEMO-CHAR-KAI-001_凯尔_略.md'),
    },
  ];
}

function buildInitialStatData() {
  return {
    元数据: {
      schema版本: 1,
      框架: 'kinder-surprise',
      卡版本: '0.1.0',
      身份锁定: true,
      最后更新: '0001-01-01 08:00',
      跨界嘉宾配置: {},
    },
    身份: {
      姓名: '艾琳',
      性别与代词: '女',
      年龄或外观年龄: 20,
      性格: '冷静务实',
      种族或出身: '跨界旅人',
      语言口音与称呼偏好: '',
      身份来历: '原作世界本地人',
      阵营: '星穹中转站',
      生死状态: '存活',
      所在地点: '奇趣试验场-星穹中转站-迎宾广场',
      当前目标: '探索星穹中转站',
      开局设定摘要: '初抵奇趣试验场的旅人',
      外观与衣着: { 外貌: '黑发蓝眸', 上装: '深蓝旅装', 下装: '长裤', 饰品: '访客徽章', 其他: '' },
      已知信息: {},
      当前关系标签: {},
    },
    世界: {
      作品ID: 'demo-hub',
      大版本: '奇趣试验场',
      小版本: '奇趣试验场 / v0.1',
      章节号: 1,
      章节名: '第一章 初抵中转站',
      地点: { id: 'DEMO-LOC-001', 显示名: '奇趣试验场-星穹中转站-迎宾广场' },
      时间点: '0001-01-01 08:00',
      模式: '主线',
    },
    剧情状态: {
      长期目标: '探索星穹中转站',
      当前事件: '抵达迎宾广场',
      当前节点: '初见露娜',
      下一节点: '前往奇趣工坊',
      上一事件: '',
      上一节点: '',
      终止条件: '完成中转站登记并结识同伴',
      章节可推进: true,
      章节推进依据: '已完成登记',
      待处理事件: {},
      已完成角色事件: {},
      剧情触发器: {},
    },
    角色状态: {
      'DEMO-CHAR-LUNA-001': {
        显示名: '露娜',
        代号: '星轨领航员',
        性别: '女',
        身份标签: '领航员',
        当前形态: '',
        可用形态: [],
        多形态支持: false,
        突破阶: 0,
        专属装配: '',
        扩展特征: {},
        保护锁: false,
        阵营: '星穹航务署',
        战力基准: 'T4 常规战斗级·中阶',
        战力折损: 0,
        _战斗力: 'T4 常规战斗级·中阶',
        羁绊契合度: '不适用',
        心里话: '希望新旅人能顺利适应中转站。',
        当前目标: '引导旅人完成登记',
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
        所在地点: '奇趣试验场-星穹中转站-迎宾广场',
        身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
        外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        金钱: 0,
        多币种: {},
        资产: {},
        背包: { 装备: {}, 背包: {}, 素材: {} },
        初始装备已载入: false,
        私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
        性爱日志: {},
        已知信息: { wbProId: '105' },
        当前关系标签: {},
        详细版优先: false,
      },
      'DEMO-CHAR-KAI-001': {
        显示名: '凯尔',
        代号: '奇趣工坊长',
        性别: '男',
        身份标签: '工坊长',
        当前形态: '常服形态',
        可用形态: ['常服形态', '星装形态'],
        多形态支持: true,
        突破阶: 0,
        专属装配: '星核共振模块',
        扩展特征: {},
        保护锁: false,
        阵营: '奇趣工坊',
        战力基准: 'T3 战场王牌级·初阶',
        战力折损: 0,
        _战斗力: 'T3 战场王牌级·初阶',
        羁绊契合度: '不适用',
        心里话: '新终端的散热还得再测一轮。',
        当前目标: '调校星装共振组件',
        当前在场: true,
        即时状态: {},
        好感度: 15,
        _关系阶段: '留意',
        信任度: 25,
        _信任阶段: '有限协作',
        情欲度: 0,
        _情欲阶段: '平静克制',
        当前态度: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
        生死状态: '存活',
        所在地点: '奇趣试验场-星穹中转站-迎宾广场',
        身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
        外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        金钱: 0,
        多币种: {},
        资产: {},
        背包: { 装备: {}, 背包: {}, 素材: {} },
        初始装备已载入: false,
        私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
        性爱日志: {},
        已知信息: { wbProId: '106', wbLiteId: '107' },
        当前关系标签: {},
        详细版优先: false,
      },
    },
    持有: {
      金钱: 1500,
      多币种: { star_coin: 0, prism_shard: 0, wish_ticket: 10 },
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
    worldbookEntries: buildDemoWorldbookEntries(),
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
  // Case A: Both APIs exist -> ONLY injectPrompts called (count === 1, setExtensionPrompt === 0)
  const envA = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', envA);
    await flushMicrotasks(6);

    envA.spies.injectPromptsCalls.length = 0;
    envA.spies.setExtensionPromptCalls.length = 0;

    const res = envA.HOST.__KS_CONSOLE__.activateTransPrompt({
      fromLabel: '第1章',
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

  // Case B: injectPrompts unavailable -> ONLY setExtensionPrompt called (count === 1)
  const envB = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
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
    worldbookEntries: buildDemoWorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    // Mount real status-bar-shell.html
    mountHtml(env.document.body, STATUS_SHELL_HTML);
    env.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(10);

    const api = env.HOST.__KS_CONSOLE__;
    assert.ok(api, 'HOST.__KS_CONSOLE__ 必须暴露');

    // Run backfill and verify BOTH Track 2 (Luna) & Track 1 (Kai) produce Zod-compliant loadouts
    await api.backfillCharacterLoadouts(true);
    await flushMicrotasks(6);

    const liveStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(liveStat);

    // Luna Track 2 backfill (weapons -> 装备, tools/items -> 背包)
    const lunaRec = validated.角色状态['DEMO-CHAR-LUNA-001'];
    assert.equal(lunaRec.初始装备已载入, true, '露娜应标记 初始装备已载入 = true');
    assert.ok(lunaRec.扩展特征['星轨适配率']?.includes('92%'), '露娜世界专属扩展特征应回填到 MVU');
    assert.ok(lunaRec.外观与衣着.外貌.includes('银蓝齐肩短发'), '露娜多行外貌应回填到 Zod 外观与衣着.外貌');
    assert.ok(lunaRec.背包.装备['折光星盘杖']?.已装备 === true, '露娜 Track 2 武器应自动写入 角色状态.背包.装备');
    assert.ok(lunaRec.背包.背包['便携星轨测绘仪'], '露娜 Track 2 工具应自动写入 角色状态.背包.背包');

    // Kai Track 1 backfill (YAML 金钱/多币种/装备/背包/素材)
    const kaiRec = validated.角色状态['DEMO-CHAR-KAI-001'];
    assert.equal(kaiRec.初始装备已载入, true, '凯尔应标记 初始装备已载入 = true');
    assert.equal(kaiRec.金钱, 2400, '凯尔 Track 1 金钱应精确回填 2400');
    assert.equal(kaiRec.多币种.star_coin, 3, '凯尔 Track 1 多币种应精确回填 star_coin=3');
    assert.ok(kaiRec.背包.装备['工坊高频共振扳手'], '凯尔 Track 1 装备应写入 角色状态.背包.装备');
    assert.ok(kaiRec.背包.素材['高纯棱镜碎片']?.数量 === 3, '凯尔 Track 1 素材应写入 角色状态.背包.素材');
    assert.equal(kaiRec.外观与衣着.外貌.includes('星穹构装'), false, '凯尔外观与衣着不得泄露阶段差异剧透');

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

    // Switch to roles tab & select Kai to verify Character Format v1 fields + dual-form switch (D-07)
    statusRoot.querySelector('[data-ks-tab="roles"]').click();
    const kaiRailBtn = statusRoot.querySelector('.ks-rail-item[data-ks-role-id="DEMO-CHAR-KAI-001"]');
    assert.ok(kaiRailBtn, '角色导览栏应渲染凯尔切换按钮');
    kaiRailBtn.click();

    assert.ok(statusRoot.querySelector('[data-field="roleCodename"]').textContent.includes('奇趣工坊长'), '应渲染角色代号');
    assert.ok(statusRoot.querySelector('[data-field="roleAppearance"]').textContent.includes('深栗色短发'), '应渲染角色多行外貌');
    assert.equal(statusRoot.querySelector('[data-field="roleAppearance"]').textContent.includes('星穹构装'), false, '状态栏外貌不得泄露阶段差异');
    assert.ok(statusRoot.querySelector('[data-field="roleExtensions"]').textContent.includes('星核共鸣等级'), '应渲染扩展特征芯片');
    assert.ok(statusRoot.querySelector('[data-field="roleAbilities"]').textContent.includes('棱镜构装改造'), '应渲染能力列表');
    assert.ok(statusRoot.querySelector('[data-field="roleRelationships"]').textContent.includes('露娜'), '应渲染人际关系线索');
    assert.ok(statusRoot.querySelector('[data-field="roleGearList"]').textContent.includes('工坊高频共振扳手'), '应渲染角色装备列表');

    // Dual-form switch via status bar button (常服形态 -> 星装形态)
    const starFormBtn = statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="星装形态"]');
    assert.ok(starFormBtn, '凯尔双形态栏应渲染「星装形态」切换按钮');
    starFormBtn.click();
    await flushMicrotasks(6);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['DEMO-CHAR-KAI-001'].当前形态, '星装形态', 'D-07: 切换形态应写入规范显示名「星装形态」');

    // Switch back via API
    await api.switchCharacterForm('DEMO-CHAR-KAI-001', '常服形态');
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['DEMO-CHAR-KAI-001'].当前形态, '常服形态');

    // Inline micro-edit (location, money, affection, 5-segment attitude validation)
    const locRes = await api.microEditWorldField('location', '奇趣试验场-奇趣集市');
    assert.equal(locRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.世界.地点.显示名, '奇趣试验场-奇趣集市');

    const moneyRes = await api.microEditPlayerMoney(2200);
    assert.equal(moneyRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱, 2200);

    const affRes = await api.microEditCharacterMetric('DEMO-CHAR-LUNA-001', 'affection', 55);
    assert.equal(affRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['DEMO-CHAR-LUNA-001'].好感度, 55);

    const badAttRes = await api.microEditCharacterMetric('DEMO-CHAR-LUNA-001', 'attitude', '随便写的非法态度');
    assert.equal(badAttRes.ok, false, '非 5 段式态度微编辑应被校验拒绝');

    assert.equal(env.document._innerHtmlWriteCount, 0, '02_ks_console.js 全程严禁写入 innerHTML');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('02_ks_console.js: 剧情控制台推章/撤销、世界书控制(detail||brief 与上限)、快捷选项、CSS url() 硬化与 destroy 清理', async () => {
  const env = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
    chat: [
      {
        name: 'KinderSurprise',
        is_user: false,
        mes: '欢迎来到星穹中转站。\n<ks_options>\n1. 去奇趣工坊拜访凯尔\n2. 请露娜带路参观迎宾广场\n3. 查看奇趣终端委托板\n</ks_options>',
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
    assert.ok(wbOverlayText.includes('露娜') && wbOverlayText.includes('凯尔'), '世界书控制台应展示单详版露娜与详略双版凯尔');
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
    assert.ok(firstOptText?.includes('奇趣工坊'), '首条快捷选项文本应包含「奇趣工坊」');
    api.openQuickOptions();
    assert.ok(env.document.body.textContent.includes('去奇趣工坊拜访凯尔'), '快捷选项抽屉应展示提取出的选项');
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
  // Start with empty 角色状态 at boot (just like real ST before Opening Lock!)
  const preLockStat = structuredClone(initialStat);
  preLockStat.角色状态 = {};

  const env = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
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
    assert.ok(statusRoot.querySelector('[data-field="location"]').textContent.includes('迎宾广场'), '应水合真实地点而非占位文本');

    // 2. Verify #43 Bug #2: ks:state-updated auto-backfills newly added un-backfilled roles!
    await env.HOST.Mvu.replaceMvuData({ stat_data: initialStat }, { type: 'message', message_id: 0 });
    env.HOST.dispatchEvent(new env.HOST.CustomEvent('ks:state-updated', { detail: { source: 'test-lock' } }));
    await flushMicrotasks(12);

    const afterAutoBackfill = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(afterAutoBackfill.角色状态['DEMO-CHAR-LUNA-001'].初始装备已载入, true, 'Shift-Left #43-2: ks:state-updated 应自动回填露娜初始装备');
    assert.ok(afterAutoBackfill.角色状态['DEMO-CHAR-LUNA-001'].背包.装备['折光星盘杖']?.已装备 === true);
    assert.equal(afterAutoBackfill.角色状态['DEMO-CHAR-KAI-001'].初始装备已载入, true, 'Shift-Left #43-2: ks:state-updated 应自动回填凯尔初始装备');
    assert.equal(afterAutoBackfill.角色状态['DEMO-CHAR-KAI-001'].金钱, 2400, 'Shift-Left #43-2: 凯尔 YAML 金钱 === 2400 应自动回填');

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

    // Select Kai on prefixed status bar & verify Character Format v1 + dual-form button click
    const kaiRail = statusRoot.querySelector('[data-ks-role-id="DEMO-CHAR-KAI-001"]');
    assert.ok(kaiRail, 'roles 页签导览栏应渲染凯尔');
    kaiRail.click();
    assert.ok(statusRoot.querySelector('[data-field="roleCodename"]').textContent.includes('奇趣工坊长'));
    assert.ok(statusRoot.querySelector('[data-field="roleGearList"]').textContent.includes('工坊高频共振扳手'));

    const starBtn = statusRoot.querySelector('[data-field="roleFormBar"] button[data-ks-form-target="星装形态"]');
    assert.ok(starBtn, 'ST 前缀状态栏中应渲染双形态切换按钮');
    starBtn.click();
    await flushMicrotasks(8);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['DEMO-CHAR-KAI-001'].当前形态, '星装形态');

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
  const env = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
    initialMvuData: { stat_data: buildInitialStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const api = env.HOST.__KS_CONSOLE__;
    assert.equal(api.version, '0.1.1');
    assert.equal(typeof api.reconcileLiveHostStatDataInPlace, 'function');

    const mockEventTables = {
      roleEvents: {
        'DEMO-CHAR-LUNA-001': [
          { key: 'ms_tea', title: '观星茶叙', condition: { minAffection: 15, requirePresent: true }, promptHint: '约茶' },
          { key: 'ms_map', title: '星图校准', condition: { minTrust: 20, requirePresent: true }, promptHint: '校准' },
        ],
        'DEMO-CHAR-KAI-001': [
          { key: 'ms_forge', title: '工坊调校', condition: { minAffection: 10, requirePresent: true }, promptHint: '锻造' },
        ],
      },
      milestones: [],
    };

    // 1. Pre-gen: milestone enqueues at most 1 per turn when no climax
    const stat1 = buildInitialStatData();
    api.reconcileLiveHostStatDataInPlace(stat1, { settleReceipts: false, eventTables: mockEventTables });
    const queuedRoleKeys = Object.keys(stat1.剧情状态.待处理事件).filter(k => k.startsWith('角色事件::'));
    assert.equal(queuedRoleKeys.length, 1, '无高潮事件时每回合最多排队 1 条角色专属事件');

    // 2. Pre-gen: climax (情欲度 >= 100) auto-enqueues with absolute priority over role milestones
    const stat2 = buildInitialStatData();
    stat2.角色状态['DEMO-CHAR-LUNA-001'].情欲度 = 100;
    api.reconcileLiveHostStatDataInPlace(stat2, { settleReceipts: false, eventTables: mockEventTables });
    assert.equal(stat2.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'], true, '情欲度 >= 100 必须自动入队高潮事件');
    assert.equal(
      Object.keys(stat2.剧情状态.待处理事件).filter(k => k.startsWith('角色事件::')).length,
      0,
      '存在高潮事件时不得同回合竞争排队角色里程碑',
    );

    // 3. Manual lower prune: lowering desire below 100 prunes pending climax with ZERO _总高潮次数 increment
    stat2.角色状态['DEMO-CHAR-LUNA-001'].情欲度 = 55;
    api.reconcileLiveHostStatDataInPlace(stat2, { settleReceipts: false, isManualEdit: true, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(stat2.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'], undefined, '手动调低情欲后应剪枝高潮待处理事件');
    assert.equal(stat2.角色状态['DEMO-CHAR-LUNA-001'].私密档案._总高潮次数, 0, '手动调低绝不能误增 _总高潮次数');

    // 4. Receipt settlement (sex mode -> desire drops to 25; normal mode -> desire drops to 10)
    const prevSex = buildInitialStatData();
    prevSex.世界.模式 = '性爱场景';
    prevSex.角色状态['DEMO-CHAR-LUNA-001'].情欲度 = 100;
    prevSex.角色状态['DEMO-CHAR-LUNA-001'].即时状态 = { 性爱进行中: true };
    prevSex.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'] = true;

    const currSex = structuredClone(prevSex);
    delete currSex.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'];
    api.reconcileLiveHostStatDataInPlace(currSex, { settleReceipts: true, prevStatData: prevSex, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currSex.角色状态['DEMO-CHAR-LUNA-001'].私密档案._总高潮次数, 1, '移除高潮回执必须使 _总高潮次数 +1');
    assert.equal(currSex.角色状态['DEMO-CHAR-LUNA-001'].情欲度, 25, '性爱场景下高潮结算后情欲度应回落至 25');

    // 5. D-11 Same-Turn Departure Race: BOTH roles flip 当前在场 = false on the same turn they remove receipts!
    const prevD11 = buildInitialStatData();
    prevD11.角色状态['DEMO-CHAR-LUNA-001'].情欲度 = 100;
    prevD11.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'] = true;
    prevD11.剧情状态.待处理事件['角色事件::DEMO-CHAR-KAI-001::ms_forge'] = true;

    const currD11 = structuredClone(prevD11);
    delete currD11.剧情状态.待处理事件['高潮事件::DEMO-CHAR-LUNA-001'];
    delete currD11.剧情状态.待处理事件['角色事件::DEMO-CHAR-KAI-001::ms_forge'];
    currD11.角色状态['DEMO-CHAR-LUNA-001'].当前在场 = false;
    currD11.角色状态['DEMO-CHAR-KAI-001'].当前在场 = false;

    api.reconcileLiveHostStatDataInPlace(currD11, { settleReceipts: true, prevStatData: prevD11, eventTables: { roleEvents: {}, milestones: [] } });
    const parsedD11 = Schema.parse(currD11);
    assert.equal(parsedD11.角色状态['DEMO-CHAR-LUNA-001'].私密档案._总高潮次数, 1, 'D-11: 同回合离场不得吞掉高潮计数结算');
    assert.equal(parsedD11.角色状态['DEMO-CHAR-LUNA-001'].情欲度, 10, 'D-11: 非性爱场景同回合离场高潮后情欲度应回落至 10');
    assert.equal(parsedD11.剧情状态.已完成角色事件['DEMO-CHAR-KAI-001::ms_forge'], true, 'D-11: 同回合离场不得吞掉角色事件完成标记');

    // 6. Monotonic Desire Anti-Drop Guard: AI arbitrary desire drop blocked when !isManualEdit & no climax settled
    const prevDes = buildInitialStatData();
    prevDes.角色状态['DEMO-CHAR-KAI-001'].情欲度 = 72;
    const currDrop = structuredClone(prevDes);
    currDrop.角色状态['DEMO-CHAR-KAI-001'].情欲度 = 30;
    api.reconcileLiveHostStatDataInPlace(currDrop, { settleReceipts: true, prevStatData: prevDes, isManualEdit: false, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currDrop.角色状态['DEMO-CHAR-KAI-001'].情欲度, 72, '单调情欲护栏必须拦截 AI 无故偷降情欲度');

    const currManualDrop = structuredClone(prevDes);
    currManualDrop.角色状态['DEMO-CHAR-KAI-001'].情欲度 = 30;
    api.reconcileLiveHostStatDataInPlace(currManualDrop, { settleReceipts: true, prevStatData: prevDes, isManualEdit: true, eventTables: { roleEvents: {}, milestones: [] } });
    assert.equal(currManualDrop.角色状态['DEMO-CHAR-KAI-001'].情欲度, 30, '用户手动编辑允许主动降低情欲度');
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
    星轨折光罗盘: {
      显示名: '星轨折光罗盘', 数量: 1, 位置: '随身', 描述: '高精度跨界导航罗盘',
      品质: '传说', 类型: '饰品', 标签: ['导航'], 效果: {}, 估值: 1200,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  statWithItems.持有.背包 = {
    便携滤水壶: {
      显示名: '便携滤水壶', 数量: 2, 位置: '随身', 描述: '野外净水补给器',
      品质: '普通', 类型: '工具', 标签: ['补给'], 效果: {}, 估值: 80,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };
  statWithItems.持有.素材 = {
    高纯棱镜碎片: {
      显示名: '高纯棱镜碎片', 数量: 3, 位置: '随身', 描述: '工坊锻造用核心碎片',
      品质: '稀有', 类型: '素材', 标签: ['锻造'], 效果: {}, 估值: 220,
      已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
    },
  };

  const env = createMockHost({
    worldbookEntries: buildDemoWorldbookEntries(),
    initialMvuData: { stat_data: statWithItems },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '0楼开局', variables: [{ stat_data: structuredClone(statWithItems) }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: '1楼最新', variables: [{ stat_data: structuredClone(statWithItems) }], swipe_id: 0 },
    ],
  });

  try {
    // Mount 2 floors: floor 0 (historical) and floor 1 (latest), both ST custom- prefixed!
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

    // Historical floor still allows tab switching & Lightbox
    const histRolesTab = histRoot.querySelector('[data-ks-tab="roles"]');
    histRolesTab.click();
    assert.equal(histRoot.getAttribute('data-tab'), 'roles', '历史楼层仍应允许切换状态栏页签');

    // Historical floor blocks equip/star mutation buttons
    histRoot.querySelector('[data-ks-tab="inventory"]').click();
    const histEquipBtn = histRoot.querySelector('[data-ks-item-action="toggle-equip"]');
    if (histEquipBtn) {
      histEquipBtn.click();
      await flushMicrotasks(4);
      assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data.持有.装备['星轨折光罗盘'].已装备, false, '历史楼层点击穿戴按钮不得篡改最新楼层 MVU');
    }

    // 2. Fullscreen Zoomable Lightbox (open, zoom 0.5x..3.0x, next/prev, Escape close)
    const lb = api.openLightbox({ source: 'portrait', roleId: 'DEMO-CHAR-LUNA-001' });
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

    // Also test triggering Lightbox via status bar button click
    const zoomBtn = histRoot.querySelector('[data-ks-status-action="open-lightbox"]');
    assert.ok(zoomBtn, '历史楼层仍应提供灯箱放大入口');
    zoomBtn.click();
    assert.ok(env.document.getElementById('ks-lightbox-overlay'), '历史楼层点击放大按钮仍可正常打开灯箱');
    api.closeLightbox();

    // 3. In-place Equip/Star + Pin Starred to Top + Search/Filter on Latest Floor
    latestRoot.querySelector('[data-ks-tab="inventory"]').click();
    const eqRes = await api.toggleItemEquip('星轨折光罗盘', { ownerType: 'player', bucket: '装备' });
    assert.equal(eqRes.ok, true);
    assert.equal(eqRes.equipped, true);

    const starRes = await api.toggleItemStar('高纯棱镜碎片', { ownerType: 'player', bucket: '素材' });
    assert.equal(starRes.ok, true);
    assert.equal(starRes.starred, true);

    const validatedAfter = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 1 }).stat_data);
    assert.equal(validatedAfter.持有.装备['星轨折光罗盘'].已装备, true, '穿戴状态必须持久化至 MVU 且通过 Zod');
    assert.equal(validatedAfter.持有.素材['高纯棱镜碎片'].标星, true, '标星状态必须持久化至 MVU 且通过 Zod');

    // Verify starred item is pinned FIRST in rendered inventory items
    api.hydrateStatusBar(latestRoot);
    const renderedInvItems = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.ok(renderedInvItems.length >= 3, '持有页签应渲染全部 3 件物品');
    assert.ok(renderedInvItems[0].textContent.includes('高纯棱镜碎片'), '标星物品必须置顶排序');
    assert.equal(renderedInvItems[0].getAttribute('data-ks-starred'), 'true');

    // Search input filters to matching keyword
    const searchInput = latestRoot.querySelector('[data-ks-inv-search="1"]');
    assert.ok(searchInput, '应渲染物品检索输入框');
    searchInput.value = '罗盘';
    searchInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const filteredBySearch = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.equal(filteredBySearch.length, 1, '关键词「罗盘」应筛选出 1 件匹配物品');
    assert.ok(filteredBySearch[0].textContent.includes('星轨折光罗盘'));

    // Clear search and test starred filter chip
    searchInput.value = '';
    searchInput.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const starredChip = latestRoot.querySelector('[data-ks-inv-filter="starred"]');
    assert.ok(starredChip, '应渲染已标星筛选芯片');
    starredChip.click();
    const filteredStarred = latestRoot.querySelectorAll('[data-field="inventoryItems"] .ks-inv-item');
    assert.equal(filteredStarred.length, 1, '已标星筛选应仅保留标星物品');
    assert.ok(filteredStarred[0].textContent.includes('高纯棱镜碎片'));

    assert.equal(env.document._innerHtmlWriteCount, 0, 'Deliverable 7 全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});
