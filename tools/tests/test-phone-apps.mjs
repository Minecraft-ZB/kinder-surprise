import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMockHost,
  loadZodSchemaInMock,
  runScriptInMockHost,
  flushMicrotasks,
} from './_dom-mock.mjs';

const ATTITUDE_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

function makePhoneBaseStatData(overrides = {}) {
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
      性格: '敏锐',
      种族或出身: '跨界旅人',
      语言口音与称呼偏好: '',
      身份来历: '原作世界本地人',
      阵营: '星穹中转站',
      生死状态: '存活',
      所在地点: '奇趣试验场-星穹中转站-迎宾广场',
      当前目标: '体验奇趣终端全功能',
      开局设定摘要: '',
      外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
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
      时间点: '0001-01-01 08:30',
      模式: '主线',
    },
    剧情状态: {
      长期目标: '探索中转站',
      当前事件: '',
      当前节点: '',
      下一节点: '',
      上一事件: '',
      上一节点: '',
      终止条件: '',
      章节可推进: false,
      章节推进依据: '',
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
        所在地点: '奇趣试验场-星穹中转站-迎宾广场',
        身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
        外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        金钱: 500,
        多币种: {},
        资产: {},
        背包: { 装备: {}, 背包: {}, 素材: {} },
        初始装备已载入: true,
        私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
        性爱日志: {},
        已知信息: { wbProId: '105' },
        当前关系标签: {},
        详细版优先: false,
      },
    },
    持有: {
      金钱: 1500,
      多币种: { star_coin: 2, prism_shard: 1, wish_ticket: 12 },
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
    ...overrides,
  };
}

test('04_ks_phone.js: 打开终端并遍历切换全部 7 大应用（零 innerHTML）与 destroy 彻底清理', async () => {
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  const origFetch = env.HOST.fetch;
  try {
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);

    const phone = env.HOST.__KS_PHONE__;
    assert.ok(phone, 'HOST.__KS_PHONE__ 必须暴露');

    phone.open();
    assert.equal(phone.getState().open, true, '终端应打开');

    const apps = ['messages', 'contacts', 'forum', 'bounty', 'gacha', 'wallpaper', 'settings'];
    for (const appId of apps) {
      phone.switchApp(appId);
      assert.equal(phone.getState().activeApp, appId, `应成功切换至应用：${appId}`);
      const overlay = env.document.getElementById('ks-phone-overlay');
      assert.ok(overlay && overlay.textContent.trim().length > 0, `应用 ${appId} 应渲染有效内容`);
    }

    assert.equal(env.document._innerHtmlWriteCount, 0, '04_ks_phone.js 全程严禁写入 innerHTML');

    // Destroy & verify zero leaks
    phone.destroy();
    assert.equal(env.document.getElementById('ks-phone-overlay'), null, 'destroy() 应移除终端弹窗 DOM');
    assert.equal(env.document.getElementById('ks-phone-fab'), null, 'destroy() 应移除终端悬浮球 DOM');
    assert.equal(env.document.getElementById('ks-phone-style'), null, 'destroy() 应移除终端样式表');
    assert.equal(env.document.getListenerCount('keydown'), 0, 'destroy() 应移除 keydown 监听');
    assert.equal(env.HOST.getListenerCount('ks:state-updated'), 0, 'destroy() 应移除 ks:state-updated 监听');
    assert.equal(env.HOST.getListenerCount('pagehide'), 0, 'destroy() 应移除 pagehide 监听');
    assert.equal(env.getActiveEventListenerCount(), 0, 'destroy() 应注销全部 eventOn 监听器');
    assert.equal(env.HOST.fetch, origFetch, 'destroy() 应还原 HOST.fetch 包装器');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js: 私聊/群聊、表情包、转账托管与退款(_终端托管/_收支账本)、论坛发帖与委托接取领奖', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    // Use offline mode so message replies work deterministically with zero external LLM
    phone.saveSettings({ llmMode: 'offline' });
    phone.open();

    // 1. Private message + sticker + group message
    const dmRes = await phone.sendMessage('DEMO-CHAR-LUNA-001', '露娜早安，中转站今天人多吗？');
    assert.equal(dmRes.ok, true, '私聊发送应成功');

    const stickers = phone.getStickers();
    assert.ok(Array.isArray(stickers) && stickers.length >= 12, '应内置至少 12 个无外链贴纸');
    const stkRes = await phone.sendSticker('DEMO-CHAR-LUNA-001', stickers[0].id);
    assert.equal(stkRes.ok, true, '发送内置贴纸应成功');

    const grp = phone.createGroupChat('中转站小队', ['DEMO-CHAR-LUNA-001', 'DEMO-CHAR-KAI-001']);
    assert.equal(grp.ok, true, '创建群聊应成功');
    const grpMsg = await phone.sendMessage(grp.chatKey, '大家准备好出发了吗？');
    assert.equal(grpMsg.ok, true, '群聊发言应成功');

    // 2. Transfer escrow & refund -> verifies 持有._终端托管 & 持有._收支账本 + Zod Schema!
    const txRes = await phone.sendTransfer({
      toId: 'DEMO-CHAR-LUNA-001',
      currencyId: 'primary',
      amount: 300,
      note: '测试热茶代购',
    });
    assert.equal(txRes.ok, true, '转账托管扣款应成功');
    const statAfterSend = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterSend.持有.金钱, 1200, '转出 300 后余额应为 1200');
    assert.ok(statAfterSend.持有._终端托管?.[txRes.txId], '持有._终端托管 必须记录托管单');
    assert.equal(statAfterSend.持有._终端托管[txRes.txId].amount, 300);
    assert.ok(statAfterSend.持有._收支账本.some(l => l.includes('300')), '持有._收支账本 必须记录扣款');

    const refundRes = await phone.refundTransfer(txRes.chatKey, txRes.txId);
    assert.equal(refundRes.ok, true, '托管退款应成功');
    const statAfterRefund = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterRefund.持有.金钱, 1500, '退款后余额应完整退回 1500');
    assert.equal(statAfterRefund.持有._终端托管?.[txRes.txId], undefined, '退款后 _终端托管 应清除该笔托管');

    // 3. Forum post creation
    const postRes = phone.createForumPost({
      boardId: 'demo_plaza',
      title: '迎宾广场测试打卡贴',
      content: '星穹中转站的风景真不错！',
    });
    assert.equal(postRes.ok, true, '论坛发帖应成功');
    assert.ok(phone.getState().forum.posts.some(p => p.title === '迎宾广场测试打卡贴'), '新帖应保存在论坛状态中');

    // 4. Bounty accept & reward claim
    const bounties = phone.getBounties('demo-hub');
    assert.ok(bounties.length >= 3, '应从注册表载入 3 条奇趣试验场委托');
    const b0 = bounties[0];
    const accRes = phone.acceptBounty(b0.id);
    assert.equal(accRes.ok, true, '接取委托应成功');
    const claimRes = await phone.claimBountyReward(b0.id);
    assert.equal(claimRes.ok, true, '领取委托奖励应成功');
    const statAfterBounty = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.ok(statAfterBounty.持有.金钱 > 1500, '领取委托奖励后持有.金钱应增加');
    assert.ok(statAfterBounty.持有._收支账本.some(l => l.includes('委托达成')), '_收支账本 应记录委托奖励入账');
    const dupClaim = await phone.claimBountyReward(b0.id);
    assert.equal(dupClaim.ok, false, '同一委托严禁重复领奖');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js: 奇趣盲盒可视化概率持久化、抽卡与角色部署（验证 D-02/D-06/D-07/D-08/D-09）', async () => {
  const { Schema } = await loadZodSchemaInMock();
  // Intentionally omit 持有.金钱 on initial stat to ALSO verify D-09 fallback === 1500 (never 0)!
  const sparseStat = makePhoneBaseStatData();
  delete sparseStat.持有.金钱;

  const env = createMockHost({
    initialMvuData: { stat_data: sparseStat },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;

    // 1. Update SSR/SR/R weights via visual tuning API & persist
    const saveRes = phone.saveGachaRates({ SSR: 60, SR: 30, R: 10 }, 'demo_surprise_box');
    assert.equal(saveRes.ok, true);
    assert.equal(saveRes.rates.SSR, 60);
    assert.equal(saveRes.rates.SR, 30);
    assert.equal(saveRes.rates.R, 10);

    // Reload phone state & verify custom rates persist
    phone.reloadState();
    const afterReload = phone.getGachaRates('demo_surprise_box');
    assert.equal(afterReload.SSR, 60, '重载后自定义 SSR 概率权重必须持久化保留');
    assert.equal(afterReload.SR, 30, '重载后自定义 SR 概率权重必须持久化保留');
    assert.equal(afterReload.R, 10, '重载后自定义 R 概率权重必须持久化保留');

    // Full script re-mount sharing the same localStorage & chatMetadata
    phone.destroy();
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone2 = env.HOST.__KS_PHONE__;
    const afterReboot = phone2.getGachaRates('demo_surprise_box');
    assert.equal(afterReboot.SSR, 60, '跨实例重启后自定义盲盒概率必须从持久化恢复');

    // 2. Deploy character DEMO-CHAR-KAI-001 FIRST on sparse stat (before any random gacha voucher can add bonus)
    //    to verify D-02/D-06/D-07/D-08/D-09 deterministically via real Zod Schema!
    const deployRes = await phone2.deployGachaCharacter('DEMO-CHAR-KAI-001', { present: true });
    assert.equal(deployRes.ok, true, '盲盒角色部署应成功');

    const rawStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(rawStat);
    const kai = validated.角色状态['DEMO-CHAR-KAI-001'];
    assert.ok(kai, '部署后角色状态必须包含 DEMO-CHAR-KAI-001');

    // D-02: ALL 已知信息 values strictly strings before & after Zod
    for (const [k, v] of Object.entries(rawStat.角色状态['DEMO-CHAR-KAI-001'].已知信息)) {
      assert.equal(typeof v, 'string', `D-02: 部署写入的原始 已知信息.${k} 必须已强转为字符串`);
    }
    // D-06: 多形态支持 & 突破阶
    assert.equal(kai.多形态支持, true, 'D-06: 凯尔部署后 多形态支持 必须为 true');
    assert.equal(kai.突破阶, 0, 'D-06: 初次部署 突破阶 应为 0');
    // D-07: Canonical display names
    assert.equal(kai.当前形态, '常服形态', 'D-07: 当前形态必须为规范显示名「常服形态」');
    assert.deepEqual([...kai.可用形态], ['常服形态', '星装形态'], 'D-07: 可用形态必须为规范显示名列表');
    // D-08: 5-segment 当前态度
    assert.equal(ATTITUDE_RE.test(rawStat.角色状态['DEMO-CHAR-KAI-001'].当前态度), true, 'D-08: 部署生成的原始当前态度必须严格符合 5 段式');
    // D-09: default money fallback === 1500 (never 0, 100% deterministic)
    assert.equal(validated.持有.金钱, 1500, 'D-09: 钱包缺失时的默认资金回退必须为 1500，绝不能清零');

    // Re-deploying same character increments 突破阶 (D-06)
    const dupDeploy = await phone2.deployGachaCharacter('DEMO-CHAR-KAI-001', { present: true });
    assert.equal(dupDeploy.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['DEMO-CHAR-KAI-001'].突破阶, 1, 'D-06: 重复部署同一角色应使 突破阶 +1');

    // 3. Perform pull (consumes wish_ticket) and deterministically verify primary currency voucher bonus accounting
    const moneyBeforePull = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    const pullRes = await phone2.performGachaPull(1, { poolId: 'demo_surprise_box' });
    assert.equal(pullRes.ok, true, '盲盒单抽应成功');
    assert.equal(pullRes.pulls.length, 1);
    assert.equal(pullRes.remainingCurrency, 11, '12 张奇趣盲盒券抽 1 次后应剩 11 张');
    const primaryVoucherBonus = pullRes.pulls.reduce(
      (sum, p) => sum + ((p.kind === 'currency' || p.type === 'currency') && p.currencyId === 'primary' ? (Number(p.amount) || 0) : 0),
      0,
    );
    const moneyAfterPull = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    assert.equal(moneyAfterPull, moneyBeforePull + primaryVoucherBonus, '抽卡后钱包余额必须精确等于抽前余额加主货币礼券奖励');

    // 4. Deterministically verify custom rates drive actual RNG (100% SSR -> guaranteed SSR)
    phone2.saveGachaRates({ SSR: 100, SR: 0, R: 0 }, 'demo_surprise_box');
    const ssrPull = await phone2.performGachaPull(1, { poolId: 'demo_surprise_box' });
    assert.equal(ssrPull.ok, true);
    assert.equal(ssrPull.pulls[0].rarity, 'SSR', '自定义概率 SSR=100% 时必须 100% 抽出 SSR');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (D-01 消费端): getActiveWorldbookDigest 读取 Console 返回的真实启用世界书条目', async () => {
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  let consoleCalls = 0;
  env.HOST.__KS_CONSOLE__ = {
    async getActiveWorldbookEntries() {
      consoleCalls++;
      return [
        { id: 101, comment: '[demo-hub][地点]DEMO-LOC-001 星穹中转站', enabled: true, content: '迎宾广场是跨界旅人抵达星穹中转站的第一站。' },
        { id: 105, comment: '[demo-hub][角色-详]DEMO-CHAR-LUNA-001 露娜', enabled: true, content: '露娜是星穹航务署的一线领航员。' },
      ];
    },
  };
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const digest = await env.HOST.__KS_PHONE__.getActiveWorldbookDigest();
    assert.ok(consoleCalls >= 1, 'D-01: 终端必须通过 HOST.__KS_CONSOLE__.getActiveWorldbookEntries 获取世界书条目');
    assert.ok(typeof digest === 'string' && digest.length > 0, 'D-01: 摘要字符串必须非空');
    assert.ok(digest.includes('星穹中转站') || digest.includes('迎宾广场') || digest.includes('露娜'), 'D-01: 摘要必须包含真实启用条目内容');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 1.5 Deliverable 3): 心愿定轨/共享保底/重复折算/防误触恢复默认与结算锁定', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const ownedBothStat = makePhoneBaseStatData();
  // Add Kai alongside Luna so demo_companion_box has ALL SSR characters owned (100% deterministic duplicate conversion!)
  ownedBothStat.角色状态['DEMO-CHAR-KAI-001'] = {
    ...ownedBothStat.角色状态['DEMO-CHAR-LUNA-001'],
    显示名: '凯尔',
    代号: '奇趣工坊长',
    性别: '男',
    当前形态: '常服形态',
    可用形态: ['常服形态', '星装形态'],
    多形态支持: true,
    阵营: '奇趣工坊',
  };
  ownedBothStat.持有.多币种.wish_ticket = 20;

  const env = createMockHost({
    initialMvuData: { stat_data: ownedBothStat },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.1.1');

    // 1. Multi-pool registry loaded (demo_surprise_box + demo_companion_box sharing pityGroup)
    const pools = phone.getGachaPools();
    assert.ok(pools.some(p => p.id === 'demo_surprise_box'), '应载入奇趣试验盲盒');
    assert.ok(pools.some(p => p.id === 'demo_companion_box'), '应载入星穹同行盲盒');

    // 2. Wish-track + wishDirectRate (default 55, 2-decimal validation) + computeNextPullOdds
    const defaultOdds = phone.computeNextPullOdds('demo_companion_box');
    assert.equal(defaultOdds.wishDirectRate, 55, '默认定轨直达率应为 55%');
    const wishRes = phone.setWishTarget('demo_companion_box', 'DEMO-CHAR-KAI-001', 62.55);
    assert.equal(wishRes.ok, true);
    assert.equal(wishRes.wishTargetId, 'DEMO-CHAR-KAI-001');
    assert.equal(wishRes.wishDirectRate, 62.55, '定轨直达率应保留 2 位小数精度');
    const wishOdds = phone.computeNextPullOdds('demo_companion_box');
    assert.equal(wishOdds.wishTargetId, 'DEMO-CHAR-KAI-001');
    assert.ok(wishOdds.wishTargetHitPct > 0, '设定定轨目标后下一抽目标命中率必须 > 0');

    // 3. Multi-pool shared pity across pityGroup 'demo_shared_standard'
    phone.setSharedPityEnabled(true);
    phone.saveGachaRates({ SSR: 0, SR: 0, R: 100 }, 'demo_surprise_box');
    const rPull = await phone.performGachaPull(1, { poolId: 'demo_surprise_box' });
    assert.equal(rPull.ok, true);
    assert.equal(rPull.pulls[0].rarity, 'R');
    const companionOddsShared = phone.computeNextPullOdds('demo_companion_box');
    assert.equal(companionOddsShared.sharedPityEnabled, true);
    assert.equal(companionOddsShared.currentPity, 1, '开启共享保底后，在 A 池抽卡必须推进同 pityGroup B 池保底计数');

    phone.setSharedPityEnabled(false);
    const companionOddsIsolated = phone.computeNextPullOdds('demo_companion_box');
    assert.equal(companionOddsIsolated.sharedPityEnabled, false);
    assert.equal(companionOddsIsolated.currentPity, 0, '关闭共享保底后各池保底应独立计数');
    phone.setSharedPityEnabled(true);

    // 4. Duplicate / full-pool conversion: all SSR characters in demo_companion_box are owned -> SSR pull credits +800 primary!
    phone.saveGachaRates({ SSR: 100, SR: 0, R: 0 }, 'demo_companion_box');
    const moneyBeforeDup = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    const dupPull = await phone.performGachaPull(1, { poolId: 'demo_companion_box' });
    assert.equal(dupPull.ok, true);
    assert.equal(dupPull.pulls[0].rarity, 'SSR');
    const statAfterDup = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterDup.持有.金钱, moneyBeforeDup + 800, '重复/满池 SSR 角色必须按 800 主货币折算入账');
    assert.ok(statAfterDup.持有._收支账本.some(line => line.includes('800')), '重复折算必须写入 _收支账本');

    // 5. Anti-misclick: resetGachaRateForm ONLY fills draft (dirty=true, persisted=false) until explicit Save!
    phone.saveGachaRates({ SSR: 40, SR: 30, R: 30 }, 'demo_surprise_box');
    const resetDraft = phone.resetGachaRateForm('demo_surprise_box');
    assert.equal(resetDraft.ok, true);
    assert.equal(resetDraft.dirty, true);
    assert.equal(resetDraft.persisted, false, '点击恢复默认严禁直接持久化');
    assert.equal(phone.getGachaRates('demo_surprise_box').SSR, 40, '未点击保存前已持久化的概率必须保持原值 40');

    // 6. Settling lock: gachaSettling === true blocks saveGachaRates mid-settlement
    let releaseReplace;
    const bridge = env.HOST.__KS_MVU_BRIDGE__;
    const origReplaceSafe = bridge.replaceMvuDataSafe.bind(bridge);
    let intercepted = false;
    bridge.replaceMvuDataSafe = async (data, opts) => {
      if (!intercepted) {
        intercepted = true;
        await new Promise(resolve => { releaseReplace = resolve; });
      }
      return origReplaceSafe(data, opts);
    };
    const pendingPull = phone.performGachaPull(1, { poolId: 'demo_surprise_box' });
    await flushMicrotasks(3);
    assert.equal(phone.getState().gachaSettling, true, '盲盒结算期间 gachaSettling 必须为 true');
    const lockedSave = phone.saveGachaRates({ SSR: 10, SR: 20, R: 70 }, 'demo_surprise_box');
    assert.equal(lockedSave.ok, false, '盲盒结算期间必须锁定概率保存');
    assert.equal(lockedSave.locked, true);
    releaseReplace();
    await pendingPull;
    bridge.replaceMvuDataSafe = origReplaceSafe;
    assert.equal(phone.getState().gachaSettling, false, '结算完成后 gachaSettling 应自动解锁');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 1.5 Deliverable 4): 650ms 长按防误触转账、记住这条记忆管理与精细化主动来信规则', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
    chat: [
      { name: 'KinderSurprise', is_user: false, mes: '楼层0', variables: [{ stat_data: makePhoneBaseStatData() }], swipe_id: 0 },
      { name: '旅人', is_user: true, mes: '楼层1', variables: [{ stat_data: makePhoneBaseStatData() }], swipe_id: 0 },
      { name: 'KinderSurprise', is_user: false, mes: '楼层2', variables: [{ stat_data: makePhoneBaseStatData() }], swipe_id: 0 },
    ],
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    phone.setLlmMode('offline');
    phone.open();

    // 1. 650ms Hold-to-Transfer: early cancel leaves balance untouched
    const rev1 = phone.openTransferReview({ toId: 'DEMO-CHAR-LUNA-001', currencyId: 'primary', amount: 250, note: '防误触取消测试' });
    assert.equal(rev1.ok, true);
    const hold1 = phone.startTransferHold();
    assert.equal(hold1.ok, true);
    assert.equal(hold1.holdMs, 650, '长按确认阈值必须为 650ms');
    assert.equal(hold1.holding, true);
    const cancel1 = phone.cancelTransferHold();
    assert.equal(cancel1.ok, true);
    assert.equal(cancel1.cancelled, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data.持有.金钱, 1500, '松手取消不得扣款');

    // 2. Balance drift between opening review & confirm blocks submit
    phone.openTransferReview({ toId: 'DEMO-CHAR-LUNA-001', currencyId: 'primary', amount: 250, note: '余额漂移测试' });
    const mutatedStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data;
    mutatedStat.持有.金钱 = 1100;
    await env.HOST.Mvu.replaceMvuData({ stat_data: mutatedStat }, { type: 'message', message_id: 2 });
    const driftRes = await phone.confirmTransferNow();
    assert.equal(driftRes.ok, false, '余额发生漂移时必须阻断确认转账');
    assert.equal(driftRes.balanceChanged, true);

    // 3. Fresh review + confirm succeeds with _终端托管 escrow & refund
    phone.openTransferReview({ toId: 'DEMO-CHAR-LUNA-001', currencyId: 'primary', amount: 200, note: '正式确认转账' });
    const okTx = await phone.confirmTransferNow();
    assert.equal(okTx.ok, true, '无漂移确认转账应成功');
    const statAfterTx = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data);
    assert.equal(statAfterTx.持有.金钱, 900);
    assert.ok(statAfterTx.持有._终端托管?.[okTx.txId]);
    const refRes = await phone.refundTransfer(okTx.chatKey, okTx.txId);
    assert.equal(refRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data.持有.金钱, 1100);

    // 4. "记住这条" chat memory: regular messages OK, transfer messages rejected, cap 8 starred / 24 auto, cascade delete!
    const txMsgId = okTx.message?.id || okTx.messageId;
    if (txMsgId) {
      const badRem = phone.rememberMessage('DEMO-CHAR-LUNA-001', txMsgId);
      assert.equal(badRem.ok, false, '转账卡片必须被禁止加入记住这条记忆');
    }

    const sentMsgIds = [];
    for (let i = 1; i <= 10; i++) {
      const mRes = await phone.sendMessage('DEMO-CHAR-LUNA-001', `重要约定条目 #${i}`);
      assert.equal(mRes.ok, true);
      const userMsgId = mRes.userMessage?.id || mRes.message?.id;
      if (userMsgId) sentMsgIds.push(userMsgId);
    }
    assert.ok(sentMsgIds.length >= 9, '应成功发送测试消息');
    for (const mid of sentMsgIds) {
      phone.rememberMessage('DEMO-CHAR-LUNA-001', mid);
    }
    const memAfterCap = phone.getThreadMemories('DEMO-CHAR-LUNA-001');
    assert.ok(memAfterCap.starred.length <= 8 && memAfterCap.starred.length >= 1, '星标记忆必须严格受上限 8 条约束');

    // Cascade delete: deleting source message removes linked memory entry!
    const linkedMem = memAfterCap.starred.find(m => m.sourceMessageId);
    assert.ok(linkedMem, '星标记忆应记录 sourceMessageId');
    const delRes = phone.deleteMessage('DEMO-CHAR-LUNA-001', linkedMem.sourceMessageId);
    assert.equal(delRes.ok, true);
    assert.ok(delRes.removedMemoryCount >= 1, '删除源消息必须级联删除关联记忆');
    assert.equal(
      phone.getThreadMemories('DEMO-CHAR-LUNA-001').starred.some(m => m.sourceMessageId === linkedMem.sourceMessageId),
      false,
      '关联记忆必须已从星标列表移除',
    );

    // Pause auto-extract & clear memory
    phone.setAutoMemoryPaused('DEMO-CHAR-LUNA-001', true);
    assert.equal(phone.getThreadMemories('DEMO-CHAR-LUNA-001').autoMemoryPaused, true);

    // 5. Fine-grained proactive messaging rules (global toggle, cross-midnight DND 23..7, filter exclude/allow, floor prune)
    phone.saveProactiveSettings({
      globalEnabled: false,
      checkInterval: 1,
      triggerProbability: 100,
      contactCooldownTurns: 2,
      skipUnreadThreads: false,
      dndEnabled: true,
      dndStartHour: 23,
      dndEndHour: 7,
      contactFilterMode: 'exclude',
      contactFilterIds: [],
    });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 12, currentTurn: 5, ignoreInterval: true }).reason, 'global_disabled');

    phone.saveProactiveSettings({ globalEnabled: true });
    // Cross-midnight DND 23..7 blocks 23:00, 02:00, 06:00 and allows 12:00!
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 23, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 23:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 2, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 02:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 6, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 06:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 12, currentTurn: 5, ignoreInterval: true }).eligible, true, '12:00 不在免打扰时段应允许主动来信');

    // Contact filter exclude vs allow
    phone.saveProactiveSettings({ contactFilterMode: 'exclude', contactFilterIds: ['DEMO-CHAR-LUNA-001'] });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 12, currentTurn: 5, ignoreInterval: true }).reason, 'filtered_out');
    phone.saveProactiveSettings({ contactFilterMode: 'allow', contactFilterIds: ['DEMO-CHAR-LUNA-001'] });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 12, currentTurn: 5, ignoreInterval: true }).eligible, true);

    // Enable skipUnreadThreads & trigger proactive message tied to floor 2 -> unread skip blocks immediate repeat, then prune on floor delete (lastFloor=1)
    phone.saveProactiveSettings({ skipUnreadThreads: true });
    const proRes = await phone.triggerProactiveMessage('DEMO-CHAR-LUNA-001', { sourceFloor: 2, respectRules: false });
    assert.equal(proRes.ok, true);
    const evalUnread = phone.evaluateProactiveEligibility({ roleId: 'DEMO-CHAR-LUNA-001', hour: 12, currentTurn: 10, ignoreInterval: true });
    assert.equal(evalUnread.eligible, false, '存在未读来信且开启 skipUnreadThreads 时应跳过重复骚扰');

    const pruneRes = phone.pruneStaleProactiveMessages(1);
    assert.equal(pruneRes.ok, true);
    assert.ok(pruneRes.prunedCount >= 1, '楼层回退至 1 后应自动清理 sourceFloor=2 的过时主动来信');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 1.5 Deliverables 5 & 6): 自由/风车双桌面持久化 与 4 模式独立 LLM 驱动', async () => {
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  // Pre-seed legacy 'host' mode to verify auto-migration -> 'raw_main'
  env.HOST.localStorage.setItem('kinder-surprise:phone:api:v1', JSON.stringify({ llmMode: 'host' }));
  // Provide SillyTavern host preset names for preset_main dropdown test
  env.HOST.getPresetNames = () => ['默认预设', '奇趣剧情预设'];
  const extBefore = JSON.stringify(env.stContext.extensionSettings);

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;

    // 1. Legacy 'host' migrated -> 'raw_main'
    assert.equal(phone.getSettings().llmMode, 'raw_main', '旧版 host 模式必须自动迁移为 raw_main');

    // 2. Dual Desktop: Windmill mode renders 7 blades & persists; Free-Drag reorder persists & resets
    phone.open();
    phone.switchApp('home');
    const wmRes = phone.setDesktopMode('windmill');
    assert.equal(wmRes.ok, true);
    assert.equal(phone.getState().desktopMode, 'windmill');
    const blades = env.document.querySelectorAll('.ks-p-windmill-blade');
    assert.equal(blades.length, 7, '风车桌面必须渲染全部 7 枚独立应用叶片按钮');

    phone.reloadState();
    assert.equal(phone.getState().desktopMode, 'windmill', '风车桌面模式必须持久化保留');

    phone.setDesktopMode('free');
    const layoutBefore = [...phone.getState().desktopLayout.appOrder];
    phone.moveDesktopApp('gacha', 0);
    const layoutMoved = [...phone.getState().desktopLayout.appOrder];
    assert.equal(layoutMoved[0], 'gacha', '自由桌面移动应用顺序应立即生效');
    assert.notDeepEqual(layoutMoved, layoutBefore);

    phone.resetDesktopLayout();
    assert.deepEqual([...phone.getState().desktopLayout.appOrder], layoutBefore, '重置默认布局应恢复原始应用顺序');

    // 3. 4-Mode Independent LLM Driver
    // Mode 1: raw_main -> generateRaw
    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('raw_main').ok, true);
    await phone.sendMessage('DEMO-CHAR-LUNA-001', '测试主接口直连');
    assert.ok(env.spies.generateCalls.some(c => c.type === 'generateRaw'), 'raw_main 必须调用 TavernHelper.generateRaw');

    // Mode 2: preset_main -> listAvailablePresets() + generate
    const presets = phone.listAvailablePresets();
    assert.equal(presets.supported, true);
    assert.deepEqual([...presets.names], ['默认预设', '奇趣剧情预设'], '应正确拉取宿主预设列表');
    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('preset_main', { presetName: '奇趣剧情预设' }).ok, true);
    await phone.sendMessage('DEMO-CHAR-LUNA-001', '测试指定酒馆预设');
    assert.ok(env.spies.generateCalls.some(c => c.type === 'generate'), 'preset_main 必须调用 TavernHelper.generate');

    // Mode 3: custom_api -> enforces HTTPS / localhost, never writes key to ST extensionSettings or backup
    assert.equal(phone.sanitizeApiEndpoint('http://evil.example.com/v1').ok, false, 'custom_api 必须拒绝非本地 http://');
    assert.equal(phone.sanitizeApiEndpoint('https://api.example.com/v1').ok, true, 'custom_api 应放行 https://');
    assert.equal(phone.sanitizeApiEndpoint('http://127.0.0.1:11434/v1').ok, true, 'custom_api 应放行 localhost/127.0.0.1');
    const customSave = phone.setLlmMode('custom_api', {
      customEndpoint: 'https://api.example.com/v1/chat/completions',
      customModel: 'test-model',
      customApiKey: 'test-dummy-token-value',
    });
    assert.equal(customSave.ok, true);
    assert.equal(JSON.stringify(env.stContext.extensionSettings), extBefore, '严禁将副 API 密钥写入酒馆全局 extensionSettings');
    const backupText = phone.exportBackupJson();
    assert.equal(backupText.includes('test-dummy-token-value'), false, '导出备份 JSON 严禁明文包含副 API 密钥');

    // Mode 4: offline -> zero external generate/generateRaw calls
    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('offline').ok, true);
    const offRes = await phone.sendMessage('DEMO-CHAR-LUNA-001', '离线测试');
    assert.equal(offRes.ok, true);
    assert.equal(env.spies.generateCalls.length, 0, 'offline 模式不得触发任何外部 LLM 调用');

    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});
