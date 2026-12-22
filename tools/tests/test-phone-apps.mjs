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
