import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROJECT_ROOT,
  createMockHost,
  loadZodSchemaInMock,
  runScriptInMockHost,
  flushMicrotasks,
} from './_dom-mock.mjs';
import { validateReverseCrossWorldPools } from '../validate.mjs';
import * as registryMod from '../../src/registry/index.mjs';
import { KS_MEDIA_URLS } from '../../src/registry/media-urls.mjs';

const PHONE_SOURCE = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '04_ks_phone.js'), 'utf8');

const ATTITUDE_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

function makePhoneBaseStatData(overrides = {}) {
  const workId = overrides?.世界?.作品ID || 'silver-palace';
  const isEis = workId === 'eminence-in-shadow';
  const base = {
    元数据: {
      schema版本: 1,
      框架: 'kinder-surprise',
      卡版本: '0.4.5',
      身份锁定: true,
      最后更新: isEis ? '王国历-04-12 08:30' : '菲莉亚娜0年-01-01 09:00',
      跨界嘉宾配置: {},
    },
    身份: {
      姓名: '艾琳',
      性别与代词: '女',
      年龄或外观年龄: 20,
      性格: '敏锐',
      种族或出身: isEis ? '米德加尔魔剑士学园学生' : '白银城侦探',
      语言口音与称呼偏好: '',
      身份来历: '原作世界本地人',
      阵营: isEis ? '米德加尔魔剑士学园' : '数探事务所',
      生死状态: '存活',
      所在地点: isEis ? '米德加尔王都-魔剑士学园-正门广场' : '白银城-浮行之宫-授勋大厅',
      当前目标: '体验通讯终端全功能',
      开局设定摘要: '',
      外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
      已知信息: {},
      当前关系标签: {},
    },
    世界: isEis
      ? {
        作品ID: 'eminence-in-shadow',
        大版本: '想要成为影之实力者！',
        小版本: '想要成为影之实力者！ / 正篇 V1–V6',
        章节号: 2,
        章节名: '第1卷 · 魔剑士学园、阿莱克西亚诱拐与学园恐袭',
        地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都-魔剑士学园-正门广场' },
        时间点: '王国历-04-12 08:30',
        模式: '主线',
      }
      : {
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
      长期目标: '探索当前世界',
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
    角色状态: isEis
      ? {
        'EIS-CHAR-ALPHA-001': {
          显示名: '阿尔法',
          代号: '七影第一席',
          性别: '女',
          身份标签: '暗影庭园第一席',
          当前形态: '',
          可用形态: [],
          多形态支持: false,
          突破阶: 0,
          专属装配: '',
          扩展特征: {},
          保护锁: false,
          阵营: '暗影庭园',
          战力基准: 'T2 城市毁灭级·中阶',
          战力折损: 0,
          _战斗力: 'T2 城市毁灭级·中阶',
          羁绊契合度: '不适用',
          心里话: '',
          当前目标: '',
          当前在场: true,
          即时状态: {},
          好感度: 25,
          _关系阶段: '留意',
          信任度: 40,
          _信任阶段: '可靠同伴',
          情欲度: 0,
          _情欲阶段: '平静克制',
          当前态度: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
          生死状态: '存活',
          所在地点: '米德加尔王都-四越商会王都旗舰店',
          身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
          外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
          金钱: 500,
          多币种: {},
          资产: {},
          背包: { 装备: {}, 背包: {}, 素材: {} },
          初始装备已载入: true,
          私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
          性爱日志: {},
          已知信息: { wbProId: '332', wbLiteId: '333' },
          当前关系标签: {},
          详细版优先: false,
        },
      }
      : {
        'SP-CHAR-MUNIN-001': {
          显示名: '雾宁',
          代号: '乌鸦的利爪',
          性别: '女',
          身份标签: '双子侦探·姐',
          当前形态: '',
          可用形态: [],
          多形态支持: false,
          突破阶: 0,
          专属装配: '',
          扩展特征: {},
          保护锁: false,
          阵营: '数探事务所',
          战力基准: 'T3 战场王牌级·中阶',
          战力折损: 0,
          _战斗力: 'T3 战场王牌级·中阶',
          羁绊契合度: '不适用',
          心里话: '',
          当前目标: '',
          当前在场: true,
          即时状态: {},
          好感度: 25,
          _关系阶段: '留意',
          信任度: 40,
          _信任阶段: '可靠同伴',
          情欲度: 0,
          _情欲阶段: '平静克制',
          当前态度: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
          生死状态: '存活',
          所在地点: '白银城-浮行之宫-授勋大厅',
          身体资料: { 身高: '', 体重: '', 躯体特征: '', 特殊印记: '' },
          外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
          金钱: 1800,
          多币种: {},
          资产: {},
          背包: { 装备: {}, 背包: {}, 素材: {} },
          初始装备已载入: true,
          私密档案: { 性爱经验: '', 持久痕迹: '', _总高潮次数: 0 },
          性爱日志: {},
          已知信息: { wbProId: '220', wbLiteId: '221' },
          当前关系标签: {},
          详细版优先: false,
        },
      },
    持有: {
      金钱: 1500,
      多币种: { cross_beacon: 12 },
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
  return { ...base, ...overrides };
}

test('04_ks_phone.js (Stage 2): 双世界品牌自适应（白银讯机/盎司 vs 四越讯网/索尼）、7 大应用切换与 destroy 清理', async () => {
  // 1. Silver Palace branding: 白银讯机 / 盎司
  const envSp = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  const origFetch = envSp.HOST.fetch;
  try {
    envSp.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envSp);
    await flushMicrotasks(6);

    const phone = envSp.HOST.__KS_PHONE__;
    assert.ok(phone, 'HOST.__KS_PHONE__ 必须暴露');
    assert.equal(phone.version, '0.4.5');
    assert.equal(phone.getTerminalTitle(), '白银讯机', '白银之城终端名称必须自适应为「白银讯机」');

    phone.open();
    assert.equal(phone.getState().open, true, '终端应打开');

    const apps = ['messages', 'contacts', 'forum', 'bounty', 'gacha', 'wallpaper', 'settings'];
    for (const appId of apps) {
      phone.switchApp(appId);
      assert.equal(phone.getState().activeApp, appId, `应成功切换至应用：${appId}`);
      const overlay = envSp.document.getElementById('ks-phone-overlay');
      assert.ok(overlay && overlay.textContent.trim().length > 0, `应用 ${appId} 应渲染有效内容`);
    }
    assert.ok(envSp.document.getElementById('ks-phone-overlay').textContent.includes('白银讯机') || phone.getTerminalTitle() === '白银讯机');
    assert.equal(envSp.document._innerHtmlWriteCount, 0, '04_ks_phone.js 全程严禁写入 innerHTML');

    // Destroy & verify zero leaks
    phone.destroy();
    assert.equal(envSp.document.getElementById('ks-phone-overlay'), null, 'destroy() 应移除终端弹窗 DOM');
    assert.equal(envSp.document.getElementById('ks-phone-fab'), null, 'destroy() 应移除终端悬浮球 DOM');
    assert.equal(envSp.document.getElementById('ks-phone-style'), null, 'destroy() 应移除终端样式表');
    assert.equal(envSp.document.getListenerCount('keydown'), 0, 'destroy() 应移除 keydown 监听');
    assert.equal(envSp.HOST.getListenerCount('ks:state-updated'), 0, 'destroy() 应移除 ks:state-updated 监听');
    assert.equal(envSp.HOST.getListenerCount('pagehide'), 0, 'destroy() 应移除 pagehide 监听');
    assert.equal(envSp.getActiveEventListenerCount(), 0, 'destroy() 应注销全部 eventOn 监听器');
    assert.equal(envSp.HOST.fetch, origFetch, 'destroy() 应还原 HOST.fetch 包装器');
  } finally {
    envSp.HOST.__KS_PHONE__?.destroy?.();
    envSp.cleanupAllTimers();
  }

  // 2. Eminence in Shadow branding: 四越讯网 / 索尼
  const envEis = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData({ 世界: { 作品ID: 'eminence-in-shadow' } }) },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envEis);
    await flushMicrotasks(6);
    const phoneEis = envEis.HOST.__KS_PHONE__;
    assert.equal(phoneEis.getTerminalTitle(), '四越讯网', '影之实力者终端名称必须自适应为「四越讯网」');
    phoneEis.open();
    phoneEis.switchApp('bounty');
    assert.ok(envEis.document.getElementById('ks-phone-overlay').textContent.includes('索尼'), '影之实力者终端委托货币必须显示为「索尼」');
  } finally {
    envEis.HOST.__KS_PHONE__?.destroy?.();
    envEis.cleanupAllTimers();
  }
});

test('04_ks_phone.js: 私聊/群聊、表情包、转账托管与退款(_终端托管/_收支账本)、论坛发帖与白银委托接取领奖', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    phone.saveSettings({ llmMode: 'offline' });
    phone.open();

    // 1. Private message + sticker + group message
    const dmRes = await phone.sendMessage('SP-CHAR-MUNIN-001', '雾宁，浮行之宫的证物清单整理好了吗？');
    assert.equal(dmRes.ok, true, '私聊发送应成功');

    const stickers = phone.getStickers();
    assert.ok(Array.isArray(stickers) && stickers.length >= 12, '应内置至少 12 个无外链贴纸');
    const stkRes = await phone.sendSticker('SP-CHAR-MUNIN-001', stickers[0].id);
    assert.equal(stkRes.ok, true, '发送内置贴纸应成功');

    const grp = phone.createGroupChat('数探事务所外勤组', ['SP-CHAR-MUNIN-001', 'SP-CHAR-CINDERELLA-001']);
    assert.equal(grp.ok, true, '创建群聊应成功');
    const grpMsg = await phone.sendMessage(grp.chatKey, '大家准备出发前往莫格街。');
    assert.equal(grpMsg.ok, true, '群聊发言应成功');

    // 2. Transfer escrow & refund -> verifies 持有._终端托管 & 持有._收支账本 + Zod Schema!
    const txRes = await phone.sendTransfer({
      toId: 'SP-CHAR-MUNIN-001',
      currencyId: 'primary',
      amount: 300,
      note: '白银城线索情报费',
    });
    assert.equal(txRes.ok, true, '转账托管扣款应成功');
    const statAfterSend = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterSend.持有.金钱, 1200, '转出 300 盎司后余额应为 1200');
    assert.ok(statAfterSend.持有._终端托管?.[txRes.txId], '持有._终端托管 必须记录托管单');
    assert.equal(statAfterSend.持有._终端托管[txRes.txId].amount, 300);
    assert.ok(statAfterSend.持有._收支账本.some(l => l.includes('300')), '持有._收支账本 必须记录扣款');

    const refundRes = await phone.refundTransfer(txRes.chatKey, txRes.txId);
    assert.equal(refundRes.ok, true, '托管退款应成功');
    const statAfterRefund = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterRefund.持有.金钱, 1500, '退款后余额应完整退回 1500');
    assert.equal(statAfterRefund.持有._终端托管?.[txRes.txId], undefined, '退款后 _终端托管 应清除该笔托管');

    // 3. Forum post creation on Silver Palace Gazette board
    const postRes = phone.createForumPost({
      boardId: 'sp_gazette',
      title: '莫格街雾夜奇闻速报',
      content: '昨夜巡逻队员在钟塔下发现一枚奇怪的银质徽章。',
    });
    assert.equal(postRes.ok, true, '白银论坛发帖应成功');
    assert.ok(phone.getState().forum.posts.some(p => p.title === '莫格街雾夜奇闻速报'), '新帖应保存在论坛状态中');

    // 4. Bounty accept & reward claim (Silver Palace)
    const bounties = phone.getBounties('silver-palace');
    assert.ok(bounties.length >= 3, '应从注册表载入白银之城委托列表');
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

test('04_ks_phone.js (Stage 2 反向跨界结缘池): 双世界池隔离、休眠模式拦截、概率持久化与 4 档渐进登场（D-02/D-06/D-07/D-08/D-09）', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // Static reverse-pool validator gate
  const revCheck = validateReverseCrossWorldPools(registryMod);
  assert.deepEqual(revCheck.errors, [], 'validateReverseCrossWorldPools 必须 0 报错');

  // Intentionally omit 持有.金钱 on initial stat to deterministically verify D-09 fallback === 1500!
  const sparseStat = makePhoneBaseStatData();
  delete sparseStat.持有.金钱;

  const env = createMockHost({
    initialMvuData: { stat_data: sparseStat },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;

    // 1. Reverse Cross-World Pool isolation in Silver Palace -> ONLY the 3 OTHER worlds (0 silver-palace)!
    const spPools = phone.getGachaPools('silver-palace');
    assert.equal(spPools.length, 2, '白银之城反向跨界池应包含 2 个池（角色 UP + 奇物综合）');
    for (const pool of spPools) {
      assert.ok(pool.items.length > 0);
      const origins = new Set();
      for (const item of pool.items) {
        assert.notEqual(item.originWorldId, 'silver-palace', `白银之城跨界池严禁混入本世界条目：${item.id}`);
        origins.add(item.originWorldId);
      }
      for (const peerWorld of ['eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
        assert.ok(origins.has(peerWorld), `白银之城 ${pool.id} 必须包含来自异界 ${peerWorld} 的条目`);
      }
    }

    // Also verify inverse direction: Eminence in Shadow -> ONLY the 3 OTHER worlds (0 eminence-in-shadow)!
    const eisPools = phone.getGachaPools('eminence-in-shadow');
    assert.equal(eisPools.length, 2, '影之实力者反向跨界池应包含 2 个池');
    for (const pool of eisPools) {
      assert.ok(pool.items.length > 0);
      const origins = new Set();
      for (const item of pool.items) {
        assert.notEqual(item.originWorldId, 'eminence-in-shadow', `影之实力者跨界池严禁混入本世界条目：${item.id}`);
        origins.add(item.originWorldId);
      }
      for (const peerWorld of ['silver-palace', 'arknights-endfield', 'mushoku-tensei']) {
        assert.ok(origins.has(peerWorld), `影之实力者 ${pool.id} 必须包含来自异界 ${peerWorld} 的条目`);
      }
    }

    // 2. Sleep Mode: setCrossWorldPoolEnabled(false) blocks performGachaPull cleanly without consuming cross_beacon!
    assert.equal(phone.isCrossWorldPoolEnabled(), true);
    const sleepRes = await phone.setCrossWorldPoolEnabled(false);
    assert.equal(sleepRes.ok, true);
    assert.equal(phone.isCrossWorldPoolEnabled(), false);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.控制.跨作品启用, false);
    const blockedPull = await phone.performGachaPull(1, { poolId: 'cross_character_up' });
    assert.equal(blockedPull.ok, false, '跨界池休眠时必须拦截抽卡请求');
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.多币种.cross_beacon, 12, '休眠拦截不得扣除跨界信标');

    // Re-enable cross-world pool
    const wakeRes = await phone.setCrossWorldPoolEnabled(true);
    assert.equal(wakeRes.ok, true);
    assert.equal(phone.isCrossWorldPoolEnabled(), true);

    // 3. Visual probability tuning persistence across reload & full reboot
    const saveRes = phone.saveGachaRates({ SSR: 60, SR: 30, R: 10 }, 'cross_character_up');
    assert.equal(saveRes.ok, true);
    assert.equal(saveRes.rates.SSR, 60);

    phone.reloadState();
    assert.equal(phone.getGachaRates('cross_character_up').SSR, 60, '重载后自定义 SSR 权重必须保留');

    phone.destroy();
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone2 = env.HOST.__KS_PHONE__;
    assert.equal(phone2.getGachaRates('cross_character_up').SSR, 60, '跨实例重启后自定义结缘概率必须持久化恢复');

    // 4. ALL 4 gradual arrival modes (dm_intro / story_foreshadow / base_standby / join_now)
    //    Deployed BEFORE random pull so D-09 sparse-wallet fallback === 1500 is 100% deterministic!
    const d1 = await phone2.deployCrossWorldCharacter('EIS-CHAR-BETA-001', 'dm_intro');
    assert.equal(d1.ok, true, '模式 1（dm_intro 发初联私信）部署应成功');

    const d2 = await phone2.deployCrossWorldCharacter('EIS-CHAR-DELTA-001', 'story_foreshadow');
    assert.equal(d2.ok, true, '模式 2（story_foreshadow 埋旅途伏笔）部署应成功');

    const d3 = await phone2.deployCrossWorldCharacter('EIS-CHAR-AURORA-001', 'base_standby');
    assert.equal(d3.ok, true, '模式 3（base_standby 据点待命）部署应成功');

    const d4 = await phone2.deployCrossWorldCharacter('EIS-CHAR-CID-001', 'join_now');
    assert.equal(d4.ok, true, '模式 4（join_now 一键随行入队）部署应成功');

    const rawStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const validated = Schema.parse(rawStat);

    // D-09: default money fallback === 1500 (never 0)
    assert.equal(validated.持有.金钱, 1500, 'D-09: 钱包缺失时的默认资金回退必须为 1500');

    // Mode 1: dm_intro
    const beta = validated.角色状态['EIS-CHAR-BETA-001'];
    assert.equal(beta.当前在场, false, 'dm_intro 不得强制立即在场');
    assert.equal(beta.已知信息.接触进展, '远端初联');
    assert.equal(beta.即时状态.远端联络中, true);
    assert.equal(beta.金钱, 0, '跨界角色本地金钱必须初始化为 0');

    // Mode 2: story_foreshadow
    const delta = validated.角色状态['EIS-CHAR-DELTA-001'];
    assert.equal(delta.当前在场, false, 'story_foreshadow 不得强制立即在场');
    assert.equal(delta.已知信息.接触进展, '旅途伏笔');
    assert.equal(delta.即时状态.伏笔待触发, true);
    assert.equal(delta.金钱, 0, '跨界角色本地金钱必须初始化为 0');

    // Mode 3: base_standby
    const aurora = validated.角色状态['EIS-CHAR-AURORA-001'];
    assert.equal(aurora.当前在场, false, 'base_standby 不得强制立即在场');
    assert.equal(aurora.已知信息.接触进展, '据点待命');
    assert.equal(aurora.即时状态.据点待命, true);
    assert.equal(aurora.金钱, 0, '跨界角色本地金钱必须初始化为 0');

    // Mode 4: join_now (Cid — multi-form 6 disguises + D-02/D-06/D-07/D-08)
    const cid = validated.角色状态['EIS-CHAR-CID-001'];
    assert.equal(cid.当前在场, true, 'join_now 必须立即在场随行');
    assert.equal(cid.已知信息.接触进展, '已会合');
    assert.equal(cid.金钱, 0, '跨界角色本地金钱必须初始化为 0');
    for (const [k, v] of Object.entries(rawStat.角色状态['EIS-CHAR-CID-001'].已知信息)) {
      assert.equal(typeof v, 'string', `D-02: 部署写入的原始 已知信息.${k} 必须已强转为字符串`);
    }
    assert.equal(cid.多形态支持, true, 'D-06: 希德部署后 多形态支持 必须为 true');
    assert.equal(cid.突破阶, 0, 'D-06: 初次部署 突破阶 应为 0');
    assert.equal(cid.当前形态, '希德·卡盖诺', 'D-07: 当前形态必须为规范显示名「希德·卡盖诺」');
    assert.equal([...cid.可用形态].length, 6, 'D-07: 希德应保留 6 个规范马甲形态');
    assert.equal(ATTITUDE_RE.test(rawStat.角色状态['EIS-CHAR-CID-001'].当前态度), true, 'D-08: 部署生成的原始当前态度必须严格符合 5 段式');

    // Re-deploying same character increments 突破阶 (D-06)
    const dupDeploy = await phone2.deployCrossWorldCharacter('EIS-CHAR-CID-001', 'join_now');
    assert.equal(dupDeploy.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['EIS-CHAR-CID-001'].突破阶, 1, 'D-06: 重复部署同一角色应使 突破阶 +1');

    // 5. Perform pull (consumes cross_beacon) + deterministic 100% SSR pull
    const pullRes = await phone2.performGachaPull(1, { poolId: 'cross_character_up' });
    assert.equal(pullRes.ok, true, '跨界结缘单抽应成功');
    assert.equal(pullRes.pulls.length, 1);
    assert.equal(pullRes.remainingCurrency, 11, '12 枚跨界信标抽 1 次后应剩 11 枚');
    assert.notEqual(pullRes.pulls[0].originWorldId, 'silver-palace', '白银之城抽出的跨界结果必须来自其他 3 部异界，严禁抽出本世界条目');

    phone2.saveGachaRates({ SSR: 100, SR: 0, R: 0 }, 'cross_character_up');
    const ssrPull = await phone2.performGachaPull(1, { poolId: 'cross_character_up' });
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
        { id: 203, comment: '[silver-palace][地点]SP-LOC-001 浮行之宫与白银宫空域', enabled: true, content: '浮行之宫是白银城上空的巨型飞艇授勋礼堂。' },
        { id: 220, comment: '[silver-palace][角色-详]SP-CHAR-MUNIN-001 雾宁', enabled: true, content: '雾宁是数探事务所的双子侦探姐姐。' },
      ];
    },
  };
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const digest = await env.HOST.__KS_PHONE__.getActiveWorldbookDigest();
    assert.ok(consoleCalls >= 1, 'D-01: 终端必须通过 HOST.__KS_CONSOLE__.getActiveWorldbookEntries 获取世界书条目');
    assert.ok(typeof digest === 'string' && digest.length > 0, 'D-01: 摘要字符串必须非空');
    assert.ok(digest.includes('浮行之宫') || digest.includes('雾宁'), 'D-01: 摘要必须包含真实启用条目内容');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 1.5 Deliverable 3): 心愿定轨/共享保底/100%确定性重复折算/防误触恢复默认与结算锁定', async () => {
  const { Schema } = await loadZodSchemaInMock();
  const ownedCrossStat = makePhoneBaseStatData();
  // Pre-own EIS-CHAR-ALPHA-001 in silver-palace so wish-targeting her at 100% guarantees deterministic SSR duplicate conversion!
  ownedCrossStat.角色状态['EIS-CHAR-ALPHA-001'] = {
    ...ownedCrossStat.角色状态['SP-CHAR-MUNIN-001'],
    显示名: '阿尔法',
    代号: '七影第一席',
    阵营: '暗影庭园',
    已知信息: { wbProId: '332', wbLiteId: '333', 跨界来源世界: 'eminence-in-shadow' },
  };
  ownedCrossStat.持有.多币种.cross_beacon = 20;

  const env = createMockHost({
    initialMvuData: { stat_data: ownedCrossStat },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');

    // 1. Multi-pool registry loaded (cross_character_up + cross_curio_mixed sharing pityGroup)
    const pools = phone.getGachaPools('silver-palace');
    assert.ok(pools.some(p => p.id === 'cross_character_up'), '应载入跨界角色 UP 池');
    assert.ok(pools.some(p => p.id === 'cross_curio_mixed'), '应载入跨界奇物综合池');

    // 2. Wish-track + wishDirectRate (default 55, 2-decimal validation) + computeNextPullOdds
    const defaultOdds = phone.computeNextPullOdds('cross_character_up');
    assert.equal(defaultOdds.wishDirectRate, 55, '默认定轨直达率应为 55%');
    const wishRes = phone.setWishTarget('cross_character_up', 'EIS-CHAR-ALPHA-001', 62.55);
    assert.equal(wishRes.ok, true);
    assert.equal(wishRes.wishTargetId, 'EIS-CHAR-ALPHA-001');
    assert.equal(wishRes.wishDirectRate, 62.55, '定轨直达率应保留 2 位小数精度');
    const wishOdds = phone.computeNextPullOdds('cross_character_up');
    assert.equal(wishOdds.wishTargetId, 'EIS-CHAR-ALPHA-001');
    assert.ok(wishOdds.wishTargetHitPct > 0, '设定定轨目标后下一抽目标命中率必须 > 0');

    // 3. Multi-pool shared pity across pityGroup 'ks_cross_world_shared'
    phone.setSharedPityEnabled(true);
    phone.saveGachaRates({ SSR: 0, SR: 0, R: 100 }, 'cross_curio_mixed');
    const rPull = await phone.performGachaPull(1, { poolId: 'cross_curio_mixed' });
    assert.equal(rPull.ok, true);
    assert.equal(rPull.pulls[0].rarity, 'R');
    const upOddsShared = phone.computeNextPullOdds('cross_character_up');
    assert.equal(upOddsShared.sharedPityEnabled, true);
    assert.equal(upOddsShared.currentPity, 1, '开启共享保底后，在 A 池抽卡必须推进同 pityGroup B 池保底计数');

    phone.setSharedPityEnabled(false);
    const upOddsIsolated = phone.computeNextPullOdds('cross_character_up');
    assert.equal(upOddsIsolated.sharedPityEnabled, false);
    assert.equal(upOddsIsolated.currentPity, 0, '关闭共享保底后各池保底应独立计数');
    phone.setSharedPityEnabled(true);

    // 4. 100% Deterministic Duplicate Conversion:
    //    SSR=100% + wishDirectRate=100% targeting owned EIS-CHAR-ALPHA-001 -> guaranteed +800 primary!
    phone.setWishTarget('cross_character_up', 'EIS-CHAR-ALPHA-001', 100);
    phone.saveGachaRates({ SSR: 100, SR: 0, R: 0 }, 'cross_character_up');
    const moneyBeforeDup = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    const dupPull = await phone.performGachaPull(1, { poolId: 'cross_character_up' });
    assert.equal(dupPull.ok, true);
    assert.equal(dupPull.pulls[0].rarity, 'SSR');
    assert.equal(dupPull.pulls[0].charId, 'EIS-CHAR-ALPHA-001', '定轨直达率 100% 应必中定轨角色阿尔法');
    const statAfterDup = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterDup.持有.金钱, moneyBeforeDup + 800, '重复已拥有 SSR 角色必须按 800 主货币折算入账');
    assert.ok(statAfterDup.持有._收支账本.some(line => line.includes('800')), '重复折算必须写入 _收支账本');

    // 5. Anti-misclick: resetGachaRateForm ONLY fills draft (dirty=true, persisted=false) until explicit Save!
    phone.saveGachaRates({ SSR: 40, SR: 30, R: 30 }, 'cross_curio_mixed');
    const resetDraft = phone.resetGachaRateForm('cross_curio_mixed');
    assert.equal(resetDraft.ok, true);
    assert.equal(resetDraft.dirty, true);
    assert.equal(resetDraft.persisted, false, '点击恢复默认严禁直接持久化');
    assert.equal(phone.getGachaRates('cross_curio_mixed').SSR, 40, '未点击保存前已持久化的概率必须保持原值 40');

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
    const pendingPull = phone.performGachaPull(1, { poolId: 'cross_curio_mixed' });
    await flushMicrotasks(3);
    assert.equal(phone.getState().gachaSettling, true, '结缘结算期间 gachaSettling 必须为 true');
    const lockedSave = phone.saveGachaRates({ SSR: 10, SR: 20, R: 70 }, 'cross_curio_mixed');
    assert.equal(lockedSave.ok, false, '结缘结算期间必须锁定概率保存');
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
      { name: '侦探', is_user: true, mes: '楼层1', variables: [{ stat_data: makePhoneBaseStatData() }], swipe_id: 0 },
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
    const rev1 = phone.openTransferReview({ toId: 'SP-CHAR-MUNIN-001', currencyId: 'primary', amount: 250, note: '防误触取消测试' });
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
    phone.openTransferReview({ toId: 'SP-CHAR-MUNIN-001', currencyId: 'primary', amount: 250, note: '余额漂移测试' });
    const mutatedStat = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data;
    mutatedStat.持有.金钱 = 1100;
    await env.HOST.Mvu.replaceMvuData({ stat_data: mutatedStat }, { type: 'message', message_id: 2 });
    const driftRes = await phone.confirmTransferNow();
    assert.equal(driftRes.ok, false, '余额发生漂移时必须阻断确认转账');
    assert.equal(driftRes.balanceChanged, true);

    // 3. Fresh review + confirm succeeds with _终端托管 escrow & refund
    phone.openTransferReview({ toId: 'SP-CHAR-MUNIN-001', currencyId: 'primary', amount: 200, note: '正式确认转账' });
    const okTx = await phone.confirmTransferNow();
    assert.equal(okTx.ok, true, '无漂移确认转账应成功');
    const statAfterTx = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data);
    assert.equal(statAfterTx.持有.金钱, 900);
    assert.ok(statAfterTx.持有._终端托管?.[okTx.txId]);
    const refRes = await phone.refundTransfer(okTx.chatKey, okTx.txId);
    assert.equal(refRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 2 }).stat_data.持有.金钱, 1100);

    // 4. "记住这条" chat memory: regular messages OK, transfer messages rejected, cap 8 starred, cascade delete!
    const txMsgId = okTx.message?.id || okTx.messageId;
    if (txMsgId) {
      const badRem = phone.rememberMessage('SP-CHAR-MUNIN-001', txMsgId);
      assert.equal(badRem.ok, false, '转账卡片必须被禁止加入记住这条记忆');
    }

    const sentMsgIds = [];
    for (let i = 1; i <= 10; i++) {
      const mRes = await phone.sendMessage('SP-CHAR-MUNIN-001', `重要案件线索条目 #${i}`);
      assert.equal(mRes.ok, true);
      const userMsgId = mRes.userMessage?.id || mRes.message?.id;
      if (userMsgId) sentMsgIds.push(userMsgId);
    }
    assert.ok(sentMsgIds.length >= 9, '应成功发送测试消息');
    for (const mid of sentMsgIds) {
      phone.rememberMessage('SP-CHAR-MUNIN-001', mid);
    }
    const memAfterCap = phone.getThreadMemories('SP-CHAR-MUNIN-001');
    assert.ok(memAfterCap.starred.length <= 8 && memAfterCap.starred.length >= 1, '星标记忆必须严格受上限 8 条约束');

    // Cascade delete: deleting source message removes linked memory entry!
    const linkedMem = memAfterCap.starred.find(m => m.sourceMessageId);
    assert.ok(linkedMem, '星标记忆应记录 sourceMessageId');
    const delRes = phone.deleteMessage('SP-CHAR-MUNIN-001', linkedMem.sourceMessageId);
    assert.equal(delRes.ok, true);
    assert.ok(delRes.removedMemoryCount >= 1, '删除源消息必须级联删除关联记忆');
    assert.equal(
      phone.getThreadMemories('SP-CHAR-MUNIN-001').starred.some(m => m.sourceMessageId === linkedMem.sourceMessageId),
      false,
      '关联记忆必须已从星标列表移除',
    );

    phone.setAutoMemoryPaused('SP-CHAR-MUNIN-001', true);
    assert.equal(phone.getThreadMemories('SP-CHAR-MUNIN-001').autoMemoryPaused, true);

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
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 12, currentTurn: 5, ignoreInterval: true }).reason, 'global_disabled');

    phone.saveProactiveSettings({ globalEnabled: true });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 23, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 23:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 2, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 02:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 6, currentTurn: 5, ignoreInterval: true }).reason, 'dnd_window', '跨午夜免打扰 23..7 必须拦截 06:00');
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 12, currentTurn: 5, ignoreInterval: true }).eligible, true, '12:00 不在免打扰时段应允许主动来信');

    phone.saveProactiveSettings({ contactFilterMode: 'exclude', contactFilterIds: ['SP-CHAR-MUNIN-001'] });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 12, currentTurn: 5, ignoreInterval: true }).reason, 'filtered_out');
    phone.saveProactiveSettings({ contactFilterMode: 'allow', contactFilterIds: ['SP-CHAR-MUNIN-001'] });
    assert.equal(phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 12, currentTurn: 5, ignoreInterval: true }).eligible, true);

    phone.saveProactiveSettings({ skipUnreadThreads: true });
    const proRes = await phone.triggerProactiveMessage('SP-CHAR-MUNIN-001', { sourceFloor: 2, respectRules: false });
    assert.equal(proRes.ok, true);
    const evalUnread = phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-MUNIN-001', hour: 12, currentTurn: 10, ignoreInterval: true });
    assert.equal(evalUnread.eligible, false, '存在未读来信且开启 skipUnreadThreads 时应跳过重复骚扰');

    const pruneRes = phone.pruneStaleProactiveMessages(1);
    assert.equal(pruneRes.ok, true);
    assert.ok(pruneRes.prunedCount >= 1, '楼层回退至 1 后应自动清理 sourceFloor=2 的过时主动来信');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 1.5 -> v0.3.3): 统一自由桌面持久化/旧风车拦截 与 4 模式独立 LLM 驱动', async () => {
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  // Pre-seed legacy 'host' mode to verify auto-migration -> 'raw_main'
  env.HOST.localStorage.setItem('kinder-surprise:phone:api:v1', JSON.stringify({ llmMode: 'host' }));
  env.HOST.getPresetNames = () => ['默认预设', '白银悬疑预设'];
  const extBefore = JSON.stringify(env.stContext.extensionSettings);

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;

    // 1. Legacy 'host' migrated -> 'raw_main'
    assert.equal(phone.getSettings().llmMode, 'raw_main', '旧版 host 模式必须自动迁移为 raw_main');

    // 2. Unified Free Desktop (v0.3.3): windmill rejected without mutating 'free'; Free-Drag reorder persists & resets
    phone.open();
    phone.switchApp('home');
    const wmRes = phone.setDesktopMode('windmill');
    assert.equal(wmRes.ok, false, 'v0.3.3: setDesktopMode("windmill") 必须返回 ok:false');
    assert.equal(wmRes.error, '风车桌面已移除，当前统一使用自由桌面');
    assert.equal(phone.getState().desktopMode, 'free', '拒绝 windmill 后 desktopMode 必须保持 free');
    assert.equal(env.document.querySelectorAll('.ks-p-windmill-blade').length, 0, 'v0.3.3: 主屏严禁渲染风车叶片');

    phone.reloadState();
    assert.equal(phone.getState().desktopMode, 'free', 'reloadState() 后桌面模式必须恒为 free');

    const freeRes = phone.setDesktopMode('free');
    assert.equal(freeRes.ok, true);
    assert.equal(freeRes.desktopMode, 'free');
    const layoutBefore = [...phone.getState().desktopLayout.appOrder];
    phone.moveDesktopApp('gacha', 0);
    const layoutMoved = [...phone.getState().desktopLayout.appOrder];
    assert.equal(layoutMoved[0], 'gacha', '自由桌面移动应用顺序应立即生效');
    assert.notDeepEqual(layoutMoved, layoutBefore);

    phone.resetDesktopLayout();
    assert.deepEqual([...phone.getState().desktopLayout.appOrder], layoutBefore, '重置默认布局应恢复原始应用顺序');

    // 3. 4-Mode Independent LLM Driver
    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('raw_main').ok, true);
    await phone.sendMessage('SP-CHAR-MUNIN-001', '测试主接口直连');
    assert.ok(env.spies.generateCalls.some(c => c.type === 'generateRaw'), 'raw_main 必须调用 TavernHelper.generateRaw');

    const presets = phone.listAvailablePresets();
    assert.equal(presets.supported, true);
    assert.deepEqual([...presets.names], ['默认预设', '白银悬疑预设'], '应正确拉取宿主预设列表');
    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('preset_main', { presetName: '白银悬疑预设' }).ok, true);
    await phone.sendMessage('SP-CHAR-MUNIN-001', '测试指定酒馆预设');
    assert.ok(env.spies.generateCalls.some(c => c.type === 'generate'), 'preset_main 必须调用 TavernHelper.generate');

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

    env.spies.generateCalls.length = 0;
    assert.equal(phone.setLlmMode('offline').ok, true);
    const offRes = await phone.sendMessage('SP-CHAR-MUNIN-001', '离线测试');
    assert.equal(offRes.ok, true);
    assert.equal(env.spies.generateCalls.length, 0, 'offline 模式不得触发任何外部 LLM 调用');

    assert.equal(env.document._innerHtmlWriteCount, 0, '全程零 innerHTML 写入');
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 3 QA P0/P1 回归 v0.3.0): autoSyncToStory、发送中锁与错误吐司、[已确认收款]自动结清、防剧透问候/心里话与 UI-03/04/05/06/10/12', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // --------------------------------------------------------------------------
  // 1. AI-06 / UI-10: autoSyncToStory default UI send, in-flight lock + typing indicator,
  //    LLM failure visible error toast, and [已确认收款] automatic escrow settlement!
  // --------------------------------------------------------------------------
  let releasePendingReply;
  let shouldRejectNext = false;
  let nextReplyText = '收到你的消息了！';

  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
  });
  // Override TavernHelper.generateRaw so we can control pending / reject / [已确认收款] replies deterministically!
  const controlledGenerateRaw = async () => {
    if (shouldRejectNext) {
      shouldRejectNext = false;
      throw new Error('Mock LLM 504 Timeout');
    }
    if (releasePendingReply === 'WAIT') {
      await new Promise(resolve => { releasePendingReply = resolve; });
    }
    return nextReplyText;
  };
  env.HOST.TavernHelper.generateRaw = controlledGenerateRaw;
  env.HOST.generateRaw = controlledGenerateRaw;

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    phone.setLlmMode('raw_main');
    phone.open();
    phone.switchApp('messages');
    // Open Munin's DM thread view so renderMessageThread() renders live typing indicator
    const openMuninBtn = env.document.querySelectorAll('#ks-phone-overlay button').find(b => b.textContent.includes('雾宁'));
    assert.ok(openMuninBtn, '消息列表应渲染雾宁快捷私聊入口');
    openMuninBtn.click();

    // (a) In-flight lock + typing indicator while reply is pending, AND default autoSyncToStory pushes 终端同步::*
    releasePendingReply = 'WAIT';
    nextReplyText = '案卷我已经放进莫格街抽屉了。';
    const sendPromise = phone.sendMessage('SP-CHAR-MUNIN-001', '雾宁，证物袋放哪里了？');
    // Check immediately via microtask (0ms) so clamped mock timers never fire the 35s LLM timeout prematurely
    await Promise.resolve();

    assert.ok(env.document.querySelector('[data-ks-typing-indicator="1"]'), 'UI-10: 发送期间必须渲染 [data-ks-typing-indicator="1"] 输入中气泡');
    const dupAttempt = await phone.sendMessage('SP-CHAR-MUNIN-001', '并发重复点击测试');
    assert.equal(dupAttempt.ok, false, 'AI-06: 同会话发送中锁必须拦截并发重复发送');
    assert.equal(dupAttempt.busy, true);

    releasePendingReply();
    const sendRes = await sendPromise;
    assert.equal(sendRes.ok, true);
    const statAfterSend = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    const syncKeys = Object.keys(statAfterSend.剧情状态?.待处理事件 || {}).filter(k => k.startsWith('终端同步::'));
    assert.ok(syncKeys.length >= 1, 'AI-06: 默认 UI 私聊发送必须触发 autoSyncToStory 并写入 终端同步::* 待处理事件');

    // (b) LLM error surfaces visible error toast instead of swallowing silently
    shouldRejectNext = true;
    await phone.sendMessage('SP-CHAR-MUNIN-001', '触发超时报错测试');
    const toastNode = env.document.querySelector('.ks-p-toast');
    assert.ok(toastNode && toastNode.textContent.trim().length > 0, 'AI-06: LLM 失败时必须通过 .ks-p-toast 展示可见错误提示');

    // (c) [已确认收款] automatic escrow settlement -> credits NPC 角色状态[id].金钱 & clears _终端托管 & appends _收支账本!
    const muninMoneyBefore = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['SP-CHAR-MUNIN-001'].金钱;
    const txRes = await phone.sendTransfer({
      toId: 'SP-CHAR-MUNIN-001',
      currencyId: 'primary',
      amount: 200,
      note: '线人报酬',
    });
    assert.equal(txRes.ok, true);
    assert.ok(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有._终端托管?.[txRes.txId]);

    nextReplyText = '好，这笔线人费我收下了。[已确认收款]';
    const ackRes = await phone.sendMessage('SP-CHAR-MUNIN-001', '钱转你了，查收一下');
    assert.equal(ackRes.ok, true);

    const statAfterAck = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(statAfterAck.持有._终端托管?.[txRes.txId], undefined, 'AI-06: NPC 回复 [已确认收款] 后必须自动清除 _终端托管 对应单据');
    assert.equal(statAfterAck.角色状态['SP-CHAR-MUNIN-001'].金钱, muninMoneyBefore + 200, 'AI-06: 自动结清后 NPC 金钱必须精确入账 +200');
    assert.ok(statAfterAck.持有._收支账本.some(l => l.includes('200') || l.includes('收款') || l.includes('雾宁')), 'AI-06: 自动结清必须记录到 _收支账本');

    // ------------------------------------------------------------------------
    // 2. UI-02 / AI-03: Spoiler-free phoneGreeting (NEVER wiki bio), clean cross-world 心里话, Mainline form gating
    // ------------------------------------------------------------------------
    const deployRes = await phone.deployCrossWorldCharacter('EIS-CHAR-BETA-001', 'dm_intro');
    assert.equal(deployRes.ok, true);
    const betaRec = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.角色状态['EIS-CHAR-BETA-001'];
    assert.equal(betaRec.心里话, '初抵异界，先静观其变。', 'AI-03: 新召唤跨界角色心里话应为简短世界观内心独白，严禁灌入百科简介');
    assert.equal(betaRec.心里话.includes('七影'), false);

    // Contacts view renders spoiler-free greetings & hides locked forms / author jargon
    phone.switchApp('contacts');
    const contactsText = env.document.getElementById('ks-phone-overlay')?.textContent || '';
    assert.equal(/详略配对|单详条目|前四幕严禁|后期登基|蝼蚁的复仇/.test(contactsText), false, 'UI-02/AI-03: 通讯录严禁泄露作者术语或后期剧透');

    // ------------------------------------------------------------------------
    // 3. UI-10 & UI-R2-03: All 7 apps on Free Desktop Page 1 (balanced 4+3 grid)
    //    AND .ks-p-pager hidden when Page 2 has 0 apps (appears once an app moves to Page 2)
    // ------------------------------------------------------------------------
    phone.setDesktopMode('free');
    phone.switchApp('home');
    const page1AppBtns = env.document.querySelectorAll('.ks-p-app-tile, [data-ks-app-open]');
    assert.ok(page1AppBtns.length >= 7, `UI-10: 自由桌面第 1 页默认应展示全部 7 个应用图标（4+3 均衡排布），实际 ${page1AppBtns.length}`);
    assert.equal(
      env.document.querySelector('.ks-p-pager'),
      null,
      'UI-R2-03: 当第 2 页无应用且非编辑态时，自由桌面分页点 .ks-p-pager 应自动隐藏',
    );
    phone.setAppDesktopPage('settings', 1);
    assert.ok(
      env.document.querySelector('.ks-p-pager'),
      'UI-R2-03: 将应用移至第 2 页后，自由桌面分页点 .ks-p-pager 应自动显示',
    );
    phone.resetDesktopLayout();

    // ------------------------------------------------------------------------
    // 4. UI-06: Eminence fullbody crop on contacts (deployed Beta) & Gacha SSR 84x108 showcase after pull!
    // ------------------------------------------------------------------------
    phone.switchApp('contacts');
    const contactFullbodyImgs = env.document.querySelectorAll('img[data-ks-crop="fullbody"]');
    assert.ok(contactFullbodyImgs.length >= 1, 'UI-06: 通讯录中已召唤的影实角色头像必须带有 data-ks-crop="fullbody"');

    phone.switchApp('gacha');
    phone.setWishTarget('cross_character_up', 'EIS-CHAR-CID-001', 100);
    phone.saveGachaRates({ SSR: 100, SR: 0, R: 0 }, 'cross_character_up');
    const ssrShowcasePull = await phone.performGachaPull(1, { poolId: 'cross_character_up' });
    assert.equal(ssrShowcasePull.ok, true);
    assert.ok(env.document.querySelector('.ks-p-gacha-showcase'), 'UI-06: SSR 抽卡结果必须渲染 .ks-p-gacha-showcase 独立展示框');
    assert.ok(
      env.document.querySelector('.ks-p-gacha-showcase img[data-ks-crop="fullbody"]'),
      'UI-06: 白银之城跨界结缘池展示影实 SSR 角色立绘框必须带有 data-ks-crop="fullbody"',
    );

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }

  // --------------------------------------------------------------------------
  // 5. UI-03 / UI-R2-01 / UI-R2-02 / UI-05 / UI-06 / UI-12 static CSS & copy guards on 04_ks_phone.js
  // --------------------------------------------------------------------------
  assert.ok(
    /calc\(100dvh\s*-\s*196px\)/.test(PHONE_SOURCE) && /bottom\s*:\s*auto/.test(PHONE_SOURCE),
    'UI-03: 移动端 #ks-phone-fab 必须上移至 calc(100dvh - 196px) 且 bottom: auto 避开 ST 底部快捷栏',
  );
  const toastMatch = PHONE_SOURCE.match(/\.ks-p-toast\s*\{([^}]+)\}/i);
  assert.ok(toastMatch, 'V031-UI-02: 04_ks_phone.js 必须声明 .ks-p-toast 规则块');
  const toastCss = toastMatch[1];
  assert.ok(
    /top\s*:\s*46px\b/i.test(toastCss)
      && /bottom\s*:\s*auto\b/i.test(toastCss)
      && /left\s*:\s*50%/i.test(toastCss)
      && /right\s*:\s*auto\b/i.test(toastCss)
      && /pointer-events\s*:\s*none\b/i.test(toastCss)
      && !/top\s*:\s*96px\b/i.test(toastCss),
    'Phase 3: .ks-p-toast 必须锚定在顶部安全区（top: 46px; bottom: auto; left: 50%; right: auto; pointer-events: none），彻底避开底部汇率文字与子页签栏',
  );
  const selectMatch = PHONE_SOURCE.match(/#\$\{OVERLAY_ID\}\s+\.ks-p-select\s*\{([^}]+)\}/i);
  assert.ok(selectMatch, 'P2-UX-31-02: 04_ks_phone.js 必须为 .ks-p-select 声明独立自定义下拉箭头规则块');
  const selectCss = selectMatch[1];
  assert.ok(
    /appearance\s*:\s*none\b/i.test(selectCss)
      && /padding-right\s*:\s*28px\b/i.test(selectCss)
      && /linear-gradient\s*\(/i.test(selectCss),
    'P2-UX-31-02: .ks-p-select 必须包含 appearance: none、padding-right: 28px 与纯 CSS linear-gradient 下拉箭头',
  );
  assert.ok(
    /\.ks-p-memory-dock[^{]*\{[^}]*max-height\s*:\s*40%/is.test(PHONE_SOURCE),
    'UI-05: .ks-p-memory-dock 必须限制 max-height: 40% 并独立停靠滚动',
  );
  assert.ok(
    /\.ks-p-memory-dock\s+\.ks-p-textarea[^{]*\{[^}]*min-height\s*:\s*40px/is.test(PHONE_SOURCE),
    'UI-R2-02: .ks-p-memory-dock .ks-p-textarea 必须紧缩至 min-height: 40px 避免底部操作按钮裁切',
  );
  assert.ok(
    /\.ks-p-gacha-showcase[^{]*\{[^}]*(?:84px|108px)/is.test(PHONE_SOURCE)
      && PHONE_SOURCE.includes('84px') && PHONE_SOURCE.includes('108px'),
    'UI-06: 跨界结缘 SSR 展示卡必须使用 84×108px 独立暗玻璃立绘框 (.ks-p-gacha-showcase)',
  );
  assert.ok(PHONE_SOURCE.includes('撤回转账'), 'UI-12: 转账撤回按钮文案必须为「撤回转账」');
  assert.equal(PHONE_SOURCE.includes('退还托管'), false, 'UI-12: 源码中不得残留旧文案「退还托管」');

  // Stage 2.9 P2-UX-04: Narrow-mobile @media (max-width: 480px) docks #ks-phone-fab compactly on right edge without obstructing prose!
  const narrowFabMedia = PHONE_SOURCE.match(/@media\s*\(max-width\s*:\s*480px\)\s*\{([\s\S]*?)\n\}/i);
  assert.ok(narrowFabMedia, 'P2-UX-04: 04_ks_phone.js 必须声明 @media (max-width: 480px) 窄屏悬浮球贴边样式');
  const narrowFabCss = narrowFabMedia[1];
  assert.ok(
    /top\s*:\s*calc\(100dvh\s*-\s*198px\)/i.test(narrowFabCss)
      && /right\s*:\s*0\b/i.test(narrowFabCss)
      && /bottom\s*:\s*auto\b/i.test(narrowFabCss),
    'P2-UX-04: <=480px #ks-phone-fab 必须右贴边停靠（right: 0; top: calc(100dvh - 198px); bottom: auto）',
  );
  assert.ok(
    /\.ks-p-fab-label\s*\{\s*display\s*:\s*none/i.test(narrowFabCss),
    'P2-UX-04: <=480px 窄屏应折叠 .ks-p-fab-label 文字仅保留紧凑图标贴边钮',
  );
});

test('04_ks_phone.js (Stage 2.8 v0.2.4): 世界线剔除全模块过滤（通讯录/主动来信/论坛与动态/委托板）与开局锁定前隐藏移动端悬浮球', async () => {
  // 1. Worldline exclusion filtering across Contacts, Proactive, Forum/Moments, and Bounty Board
  const stat = makePhoneBaseStatData();
  stat.世界线.排除角色ID列表 = ['SP-CHAR-HUGIN-001', 'SP-CHAR-CINDERELLA-001'];
  stat.元数据.跨界嘉宾配置 = {
    'SP-CHAR-KABOOM-001': { excluded: true, displayName: '咯噔队长' },
  };
  // Even if an excluded role record lingers in 角色状态, Phone MUST filter it out!
  stat.角色状态['SP-CHAR-HUGIN-001'] = {
    ...stat.角色状态['SP-CHAR-MUNIN-001'],
    显示名: '海基',
    代号: '乌鸦之喙',
    已知信息: { wbProId: '222', wbLiteId: '223' },
  };

  const env = createMockHost({
    initialMvuData: { stat_data: stat },
  });
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    assert.equal(typeof phone.getExcludedCharacterIds, 'function');
    assert.equal(typeof phone.getForumPosts, 'function');
    assert.equal(typeof phone.getMoments, 'function');
    assert.equal(typeof phone.isOpeningPreLockActive, 'function');
    assert.equal(typeof phone.syncFabOpeningVisibility, 'function');

    const excludedIds = [...phone.getExcludedCharacterIds()];
    assert.ok(excludedIds.includes('SP-CHAR-HUGIN-001'), '应从 世界线.排除角色ID列表 识别 SP-CHAR-HUGIN-001');
    assert.ok(excludedIds.includes('SP-CHAR-CINDERELLA-001'), '应从 世界线.排除角色ID列表 识别 SP-CHAR-CINDERELLA-001');
    assert.ok(excludedIds.includes('SP-CHAR-KABOOM-001'), '应从 元数据.跨界嘉宾配置[*].excluded 识别 SP-CHAR-KABOOM-001');

    // Contacts must NOT contain any excluded character (while keeping non-excluded Munin)
    const contacts = phone.getContacts();
    const contactIds = contacts.map(c => c.id);
    assert.ok(contactIds.includes('SP-CHAR-MUNIN-001'), '未剔除的雾宁应保留在通讯录中');
    for (const exId of ['SP-CHAR-HUGIN-001', 'SP-CHAR-CINDERELLA-001', 'SP-CHAR-KABOOM-001']) {
      assert.equal(contactIds.includes(exId), false, `已剔除角色 ${exId} 严禁出现在手机通讯录中`);
    }

    // Proactive messaging must block excluded characters with reason: 'excluded_from_worldline'
    phone.saveProactiveSettings({ globalEnabled: true, dndEnabled: false, contactFilterMode: 'exclude', contactFilterIds: [] });
    const evalEx = phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-HUGIN-001', hour: 12, currentTurn: 5, ignoreInterval: true });
    assert.equal(evalEx.eligible, false);
    assert.equal(evalEx.reason, 'excluded_from_worldline', '被剔除角色主动来信评估必须返回 excluded_from_worldline');

    const trigEx = await phone.triggerProactiveMessage('SP-CHAR-HUGIN-001', { sourceFloor: 1, respectRules: false });
    assert.equal(trigEx.ok, false);
    assert.equal(trigEx.blocked, true);
    assert.equal(trigEx.reason, 'excluded_from_worldline', '即使 respectRules=false 也必须阻断被剔除角色主动发信');

    // Forum & Moments filter out excluded authors
    const posts = phone.getForumPosts('silver-palace');
    for (const p of posts) {
      assert.equal(excludedIds.includes(p.authorId), false, `论坛帖子 ${p.id} 不得保留已剔除作者 ${p.authorId}`);
      assert.equal(['海基', '厄什栗', '灰姑娘', '咯噔队长'].includes(p.authorName), false, `论坛帖子不得残留已剔除角色名 ${p.authorName}`);
    }
    const moments = phone.getMoments('silver-palace');
    for (const m of moments) {
      assert.equal(excludedIds.includes(m.authorId), false, `动态 ${m.id} 不得保留已剔除作者 ${m.authorId}`);
    }

    // Bounty Board filters excluded issuers & recommendedCharIds
    const bounties = phone.getBounties('silver-palace');
    for (const b of bounties) {
      assert.equal(excludedIds.includes(b.issuerId), false, `委托 ${b.id} 不得保留已剔除发布人 ${b.issuerId}`);
      for (const recId of b.recommendedCharIds || []) {
        assert.equal(excludedIds.includes(recId), false, `委托 ${b.id} 推荐同伴列表不得包含已剔除角色 ${recId}`);
      }
    }
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }

  // 2. Pre-Lock Mobile FAB Hiding: hidden while unlocked #ks-opening-root is mounted, restored on ks:opening-locked!
  const preLockStat = makePhoneBaseStatData();
  preLockStat.元数据.身份锁定 = false;
  const envFab = createMockHost({
    initialMvuData: { stat_data: preLockStat },
  });
  try {
    const openingRoot = envFab.document.createElement('div');
    openingRoot.id = 'ks-opening-root';
    envFab.document.body.appendChild(openingRoot);
    envFab.document._innerHtmlWriteCount = 0;

    await runScriptInMockHost('src/scripts/04_ks_phone.js', envFab);
    await flushMicrotasks(6);
    const phoneFab = envFab.HOST.__KS_PHONE__;
    const fabEl = envFab.document.getElementById('ks-phone-fab');
    assert.ok(fabEl, '应挂载 #ks-phone-fab 节点');
    assert.equal(fabEl.getAttribute('aria-label'), '通讯终端', 'P2-UX-04: 窄屏折叠文字标签时 #ks-phone-fab 必须提供 aria-label="通讯终端"');
    assert.equal(phoneFab.isOpeningPreLockActive(), true, '开局未锁且 #ks-opening-root 在场时 isOpeningPreLockActive() 必须为 true');
    assert.equal(fabEl.classList.contains('is-opening-hidden'), true, '开局锁定前必须给 #ks-phone-fab 添加 .is-opening-hidden');
    assert.equal(fabEl.getAttribute('data-ks-opening-hidden'), '1', '开局锁定前必须标记 data-ks-opening-hidden="1"');

    // Lock Floor 0 & emit ks:opening-locked -> FAB immediately restores!
    const lockedStat = envFab.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    lockedStat.元数据.身份锁定 = true;
    await envFab.HOST.Mvu.replaceMvuData({ stat_data: lockedStat }, { type: 'message', message_id: 0 });
    openingRoot.classList.add('is-locked');
    envFab.HOST.dispatchEvent(new envFab.HOST.CustomEvent('ks:opening-locked', { detail: { locked: true } }));
    await flushMicrotasks(6);

    assert.equal(phoneFab.isOpeningPreLockActive(), false, '锁定后 isOpeningPreLockActive() 必须变为 false');
    assert.equal(fabEl.classList.contains('is-opening-hidden'), false, 'ks:opening-locked 后必须立即恢复 #ks-phone-fab 显示');
    assert.equal(fabEl.getAttribute('data-ks-opening-hidden'), '0', '锁定恢复后 data-ks-opening-hidden 应为 "0"');
    assert.equal(envFab.document._innerHtmlWriteCount, 0);
  } finally {
    envFab.HOST.__KS_PHONE__?.destroy?.();
    envFab.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 3 v0.3.0): 四世界全覆盖动态反向跨界抽卡池（0 本世界泄露 + 全部 3 部异界贡献角色与奇物）与 4 世界终端自适应', async () => {
  const ALL_WORLDS = ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei'];

  // 1. Static & registry-level buildReverseCrossWorldPools check across ALL 4 worlds
  const staticCheck = validateReverseCrossWorldPools(registryMod);
  assert.deepEqual(staticCheck.errors, [], `validateReverseCrossWorldPools 必须 0 报错：${staticCheck.errors.join('; ')}`);

  for (const worldId of ALL_WORLDS) {
    const peerWorlds = ALL_WORLDS.filter(w => w !== worldId);
    const regPools = registryMod.buildReverseCrossWorldPools(worldId, registryMod.KS_REGISTRY);
    assert.equal(regPools.length, 2, `${worldId}: buildReverseCrossWorldPools 必须产出 2 个池`);

    const env = createMockHost({
      initialMvuData: {
        stat_data: makePhoneBaseStatData({
          世界: {
            作品ID: worldId,
            大版本: registryMod.KS_REGISTRY.worlds[worldId].name,
            小版本: registryMod.KS_REGISTRY.worlds[worldId].versionLabel || '',
            章节号: 1,
            章节名: registryMod.KS_REGISTRY.worlds[worldId].chapters[0].title,
            地点: { id: 'LOC-TEST', 显示名: '测试据点' },
            时间点: '0001-01-01 09:00',
            模式: '主线',
          },
          角色状态: {},
        }),
      },
    });
    try {
      await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
      await flushMicrotasks(6);
      const phone = env.HOST.__KS_PHONE__;
      assert.equal(phone.version, '0.4.5');
      assert.equal(typeof phone.getActiveCrossWorldPools, 'function', 'HOST.__KS_PHONE__ 必须暴露 getActiveCrossWorldPools()');

      const title = phone.getTerminalTitle();
      assert.ok(typeof title === 'string' && title.trim().length > 0, `${worldId}: 应返回有效终端名称`);

      const livePools = phone.getActiveCrossWorldPools(worldId);
      assert.equal(livePools.length, 2, `${worldId}: getActiveCrossWorldPools 必须返回 2 个跨界池`);
      const charPool = livePools.find(p => p.id === 'cross_character_up');
      const curioPool = livePools.find(p => p.id === 'cross_curio_mixed');
      assert.ok(charPool && curioPool, `${worldId}: 必须包含 cross_character_up 与 cross_curio_mixed`);

      for (const [poolLabel, pool] of [['角色UP池', charPool], ['奇物综合池', curioPool]]) {
        const originSet = new Set();
        assert.ok(pool.items.length > 0, `${worldId} ${poolLabel} 不能为空`);
        for (const item of pool.items) {
          assert.notEqual(item.originWorldId, worldId, `${worldId} ${poolLabel} 严禁泄露本世界条目 ${item.id}`);
          if (item.charId && registryMod.KS_REGISTRY.characters[item.charId]) {
            assert.notEqual(
              registryMod.KS_REGISTRY.characters[item.charId].worldId,
              worldId,
              `${worldId} ${poolLabel} 角色 ${item.charId} 所属世界不得为当前世界`,
            );
          }
          if (item.originWorldId && ALL_WORLDS.includes(item.originWorldId)) {
            originSet.add(item.originWorldId);
          }
        }
        for (const peer of peerWorlds) {
          assert.ok(originSet.has(peer), `${worldId} ${poolLabel} 必须真实包含异界 ${peer} 的条目`);
        }
      }

      // Verify curioPool contains non-character curios from all 3 peer worlds too!
      const curioOrigins = new Set(
        curioPool.items
          .filter(it => it.type !== 'character' && ALL_WORLDS.includes(it.originWorldId))
          .map(it => it.originWorldId),
      );
      for (const peer of peerWorlds) {
        assert.ok(curioOrigins.has(peer), `${worldId} 奇物综合池必须包含来自异界 ${peer} 的非角色奇物条目`);
      }

      // Stage 3 Round 2 (P2-UX-30-02): Gacha UI renders [data-ks-cross-world-coverage="1"] listing ALL 3 peer world names and ZERO active world name!
      phone.open();
      phone.switchApp('gacha');
      await flushMicrotasks(4);
      const coverageEl = env.document.querySelector('[data-ks-cross-world-coverage="1"]');
      assert.ok(coverageEl, `${worldId}: 跨界结缘主页必须渲染 [data-ks-cross-world-coverage="1"] 异界收录徽标`);
      const coverageText = coverageEl.textContent || '';
      assert.ok(coverageText.includes('当前收录异界：'), `${worldId}: 异界收录徽标应包含「当前收录异界：」提示`);
      const activeWorldName = registryMod.KS_REGISTRY.worlds[worldId].name;
      assert.equal(
        coverageText.includes(activeWorldName),
        false,
        `P2-UX-30-02: ${worldId} 异界收录徽标严禁混入本世界名「${activeWorldName}」`,
      );
      for (const peer of peerWorlds) {
        const peerName = registryMod.KS_REGISTRY.worlds[peer].name;
        assert.ok(
          coverageText.includes(peerName),
          `P2-UX-30-02: ${worldId} 异界收录徽标必须直显异界名「${peerName}」，实际：${coverageText}`,
        );
      }

      assert.equal(env.document._innerHtmlWriteCount, 0);
    } finally {
      env.HOST.__KS_PHONE__?.destroy?.();
      env.cleanupAllTimers();
    }
  }
});

test('04_ks_phone.js (Stage 3.1 v0.3.1): 旧 7 应用迁移至 8 应用 4+4 网格、8 叶片风车、4 世界钱包自适应标题与 4 子页签经济闭环', async () => {
  const { Schema } = await loadZodSchemaInMock();

  // 1. Verify all 4 world-adaptive wallet app titles + Endfield V030-UI-02 splash avatar crop!
  const expectedWalletTitles = [
    ['silver-palace', '爵区银库账簿'],
    ['eminence-in-shadow', '四越财账'],
    ['arknights-endfield', '协议资金台账'],
    ['mushoku-tensei', '商会钱袋与账本'],
  ];
  for (const [wid, expectedTitle] of expectedWalletTitles) {
    const envW = createMockHost({
      initialMvuData: {
        stat_data: makePhoneBaseStatData({
          世界: {
            作品ID: wid,
            大版本: registryMod.KS_REGISTRY.worlds[wid].name,
            小版本: registryMod.KS_REGISTRY.worlds[wid].version || '',
            章节号: 1,
            章节名: registryMod.KS_REGISTRY.worlds[wid].chapters[0].title,
            地点: { id: 'LOC-W', 显示名: '测试点' },
            时间点: '0001-01-01 09:00',
            模式: '主线',
          },
          角色状态: wid === 'arknights-endfield'
            ? {
              'EF-CHAR-YVONNE-001': {
                显示名: '伊冯',
                当前在场: true,
                好感度: 40,
                信任度: 50,
                情欲度: 0,
                已知信息: {},
              },
            }
            : {},
        }),
      },
    });
    try {
      await runScriptInMockHost('src/scripts/04_ks_phone.js', envW);
      await flushMicrotasks(6);
      const phoneW = envW.HOST.__KS_PHONE__;
      assert.equal(phoneW.getWalletAppTitle(), expectedTitle, `${wid} 钱包应用标题必须自适应为「${expectedTitle}」`);

      if (wid === 'arknights-endfield') {
        phoneW.open();
        phoneW.switchApp('contacts');
        await flushMicrotasks(4);
        const splashImgs = envW.document.querySelectorAll('.ks-p-avatar-img[data-ks-crop="splash"]');
        assert.ok(splashImgs.length >= 1, 'V030-UI-02: 终末地通讯录头像必须透传 data-ks-crop="splash"');
      }
    } finally {
      envW.HOST.__KS_PHONE__?.destroy?.();
      envW.cleanupAllTimers();
    }
  }

  // 2. Legacy 7-app saved layout migration -> 8-app (4+4) + 8-blade windmill + Wallet 4 sub-tabs full closure!
  const eisWalletStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'eminence-in-shadow',
      大版本: '想要成为影之实力者！',
      小版本: '想要成为影之实力者！ / 正篇 V1–V6',
      章节号: 2,
      章节名: '第1卷 · 米德加尔魔剑士学园篇',
      地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都' },
      时间点: '2026-03-08 10:00',
      模式: '主线',
    },
    持有: {
      金钱: 30000,
      标准信用点: 0,
      多币种: { mitsugoshi_note: 2, midgar_gold: 0, shadow_crest: 0, cross_beacon: 10 },
      资产: {
        四越商会王都加盟商铺: {
          显示名: '四越商会王都加盟商铺',
          资产分类: '四越商铺与股权',
          品质: '稀有',
          类型: '商铺',
          位置: '米德加尔王都商业街',
          状态: '正常营业',
          描述: '热门巧克力与护肤品专营店',
          估值: 1800000,
          收益币种: 'primary',
          周期收益: 18000,
          收益周期天数: 7,
          上次结算时间: '2026-03-01 09:00',
          累计收益: 0,
          标签: ['四越商会'],
        },
      },
      装备: {},
      背包: {
        四越限定黑巧礼盒: {
          显示名: '四越限定黑巧礼盒', 数量: 2, 位置: '随身', 描述: '四越商会冬季限定手制黑巧',
          品质: '精良', 类型: '道具', 标签: ['甜点'], 效果: {}, 估值: 1500,
          已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
        },
      },
      素材: {},
      _收支账本: [
        ...Array.from({ length: 62 }, (_, i) => `[支出] 日常消费 #${i + 1}`),
        '[收入] 委托赏金 +500 索尼',
      ],
    },
    角色状态: {
      'EIS-CHAR-ALPHA-001': {
        显示名: '阿尔法',
        代号: '七影第一席',
        当前在场: true,
        好感度: 50,
        信任度: 60,
        情欲度: 0,
        背包: { 装备: {}, 背包: {}, 素材: {} },
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: eisWalletStat },
  });
  // Pre-seed legacy 7-app saved drag order WITHOUT 'wallet' inside LS_WALLPAPER_KEY!
  env.HOST.localStorage.setItem(
    'kinder-surprise:phone:wallpaper:v1',
    JSON.stringify({
      desktopLayout: {
        appOrder: ['gacha', 'messages', 'contacts', 'forum', 'bounty', 'wallpaper', 'settings'],
      },
    }),
  );

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(6);
    const phone = env.HOST.__KS_PHONE__;

    // Legacy 7-app order migrated -> preserves 7 positions + appends 'wallet' at index 7 (8 apps total!)
    const migratedOrder = [...phone.getState().desktopLayout.appOrder];
    assert.equal(migratedOrder.length, 8, '旧 7 应用保存布局必须平滑迁移补入第 8 应用 wallet');
    assert.deepEqual(
      migratedOrder,
      ['gacha', 'messages', 'contacts', 'forum', 'bounty', 'wallpaper', 'settings', 'wallet'],
      '迁移必须完整保留原 7 应用顺序并将 wallet 补入第 8 槽',
    );

    // Unified 8-app (4+4) free desktop renders with sleek single-line toolbar & ZERO windmill nodes!
    phone.open();
    phone.switchApp('home');
    assert.equal(env.document.querySelectorAll('.ks-p-windmill-stage').length, 0);
    assert.equal(env.document.querySelectorAll('.ks-p-windmill-blade').length, 0);
    const homeBar = env.document.querySelector('[data-ks-home-toolbar="1"]');
    assert.ok(homeBar, 'v0.3.3: 主屏必须渲染极简单行工具栏 [data-ks-home-toolbar="1"]');
    assert.ok(homeBar.textContent.includes('排序') && homeBar.textContent.includes('重置'), '主屏工具栏必须保留「排序」与「重置」按钮');
    assert.equal(homeBar.textContent.includes('风车'), false, '主屏工具栏严禁残留「风车」文案');

    // Open Wallet App -> test ALL 4 sub-tabs ('overview', 'assets', 'ledger', 'guide')!
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    for (const tabKey of ['overview', 'assets', 'ledger', 'guide']) {
      const btn = env.document.querySelector(`[data-ks-wallet-tab="${tabKey}"]`);
      assert.ok(btn, `钱包应用必须渲染子页签按钮：${tabKey}`);
    }

    // Sub-tab 1 (overview): exact decimal exchange 15 索尼 -> 0.75 ◈!
    const exRes = await phone.exchangeCurrencies({
      fromCurrencyId: 'primary',
      toCurrencyId: 'standard_credit',
      inputAmount: 15,
    });
    assert.equal(exRes.ok, true);
    const afterEx = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(afterEx.持有.金钱, 29985, '15 索尼换信用点后余额应为 29,985 索尼');
    assert.equal(afterEx.持有.标准信用点, 0.75, '15 索尼必须精确换得 0.75 ◈');
    assert.ok(env.document.querySelector('[data-ks-wallet-credit="1"]')?.textContent.includes('0.75'));

    // Sub-tab 2 (assets): settle due 7-day shop income (+18,000 Sony) & verify 2nd run is idempotent!
    env.document.querySelector('[data-ks-wallet-tab="assets"]').click();
    assert.ok(env.document.body.textContent.includes('四越商会王都加盟商铺'));
    const settleRes1 = await phone.settleDueAssetIncomes();
    assert.equal(settleRes1.ok, true);
    assert.equal(settleRes1.settledCount, 1);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱, 47985);
    const settleRes2 = await phone.settleDueAssetIncomes();
    assert.equal(settleRes2.settledCount, 0, '小手机资产二次结算必须严格幂等（0 重发）');

    const togRes = await phone.toggleAssetStatus('四越商会王都加盟商铺');
    assert.equal(togRes.ok, true);
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.资产['四越商会王都加盟商铺'].状态, '停业修缮');

    // Sub-tab 4 (guide): renders 6-tier priceGuide + executes atomic quick gift!
    env.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    assert.ok(env.document.body.textContent.includes('热饭') || env.document.body.textContent.includes('物价'), '物价与送礼页签应展示当前世界 6 档物价速查表');
    const giftRes = await phone.giftInventoryItemToRole({
      bucket: '背包',
      itemKey: '四越限定黑巧礼盒',
      targetRoleId: 'EIS-CHAR-ALPHA-001',
      quantity: 1,
      note: '给七影首席的慰劳礼',
    });
    assert.equal(giftRes.ok, true);
    const afterGift = Schema.parse(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data);
    assert.equal(afterGift.持有.背包['四越限定黑巧礼盒']?.数量, 1, '赠出 1 件后玩家背包剩余应为 1');
    assert.equal(afterGift.角色状态['EIS-CHAR-ALPHA-001'].背包.背包['四越限定黑巧礼盒']?.数量, 1, '阿尔法背包应入账 1 盒黑巧');
    assert.ok(Object.keys(afterGift.剧情状态.待处理事件).some(k => k.startsWith('终端同步::gift_')), '小手机赠礼必须同步写入 终端同步::gift_*');

    // Sub-tab 3 (ledger): cap-60 retention + ALL 6 category filter pills!
    assert.equal(afterGift.持有._收支账本.length, 60, '账本上限必须精确保持 60 条');
    env.document.querySelector('[data-ks-wallet-tab="ledger"]').click();
    const expectedFilterMatches = [
      ['all', '[赠礼]'],
      ['income', '[收入]'],
      ['expense', '[支出]'],
      ['exchange', '[换汇]'],
      ['asset_income', '[资产收益]'],
      ['gift', '[赠礼]'],
    ];
    for (const [fKey, expectedTag] of expectedFilterMatches) {
      const fBtn = env.document.querySelector(`[data-ks-ledger-filter="${fKey}"]`);
      assert.ok(fBtn, `收支账单必须渲染分类筛选芯片：${fKey}`);
      fBtn.click();
      assert.ok(
        env.document.body.textContent.includes(expectedTag),
        `筛选分类 ${fKey} 后页面应显示包含 ${expectedTag} 的账单流水`,
      );
    }

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 3.1 Round 2 S31-P1 & S31-P2): 钱包送礼按世界收口/零表里剧透/Ch4菲兹防回退/跨聊重置页签 与 8叶片风车6字终端名零截断', async () => {
  // --------------------------------------------------------------------------
  // Sub-case A: Eminence Ch2 四越财账 gift dropdown — 0 un-summoned cross-world leaks & 0 表＝/里＝/暗影庭园/教团/666 leaks!
  // --------------------------------------------------------------------------
  const eisStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'eminence-in-shadow',
      大版本: '想要成为影之实力者！',
      小版本: '想要成为影之实力者！ / 正篇 V1–V6',
      章节号: 2,
      章节名: '第1卷 · 米德加尔魔剑士学园篇',
      地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都' },
      时间点: '入学第1年-春季 08:30',
      模式: '主线',
    },
    持有: {
      金钱: 30000,
      标准信用点: 0,
      多币种: { cross_beacon: 10 },
      资产: {},
      装备: {},
      背包: {
        四越限定巧克力: {
          显示名: '四越限定巧克力', 数量: 3, 位置: '随身', 描述: '王都流行甜点',
          品质: '普通', 类型: '道具', 标签: ['甜点'], 效果: {}, 估值: 500,
          已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
        },
      },
      素材: {},
      _收支账本: [],
    },
    角色状态: {
      'EIS-CHAR-CID-001': { 显示名: '希德·卡盖诺', 当前在场: true, 好感度: 30, 信任度: 40, 情欲度: 0, 已知信息: {} },
      // One legitimately summoned cross-world guest (Munin) SHOULD be allowed!
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 40, 信任度: 50, 情欲度: 0, 已知信息: { 跨界来源世界: 'silver-palace' } },
    },
  });

  const envEis = createMockHost({
    initialMvuData: { stat_data: eisStat },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 's31-gift-eis' },
  });
  // Inject a Console mock exposing raw faction with 表＝/里＝ to ensure Phone never leaks raw faction into gift dropdown!
  envEis.HOST.__KS_CONSOLE__ = {
    getParsedCharacters: () => [
      { id: 'EIS-CHAR-CID-001', displayName: '希德·卡盖诺', faction: '表＝卡盖诺男爵家 / 里＝暗影庭园首领' },
      { id: 'EIS-CHAR-ROSE-001', displayName: '萝丝·奥里亚纳', faction: '表＝米德加尔学生会 / 里＝暗影庭园编号666' },
    ],
  };

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envEis);
    await flushMicrotasks(6);
    const phoneEis = envEis.HOST.__KS_PHONE__;
    phoneEis.open();
    phoneEis.switchApp('wallet');
    envEis.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    await flushMicrotasks(4);

    const giftSel = envEis.document.querySelector('[data-ks-gift-target="1"]');
    assert.ok(giftSel, '物价与送礼页签必须渲染受赠角色下拉框 [data-ks-gift-target="1"]');
    const giftOpts = giftSel.querySelectorAll('option');
    assert.ok(giftOpts.length >= 5, '影实本世界角色应正常列出');

    const optIds = giftOpts.map(o => o.value);
    assert.ok(optIds.includes('SP-CHAR-MUNIN-001'), '已真实入队当前存档的跨界角色雾宁应允许送礼');
    for (const leakedId of ['SP-CHAR-CINDERELLA-001', 'EF-CHAR-PERLICA-001', 'EF-CHAR-YVONNE-001', 'MT-CHAR-RUDEUS-001', 'MT-CHAR-SYLPHY-001']) {
      assert.equal(optIds.includes(leakedId), false, `S31-P1: 影实送礼下拉严禁泄露未入队跨界角色 ${leakedId}`);
    }
    for (const opt of giftOpts) {
      const txt = opt.textContent || '';
      assert.equal(
        /表＝|里＝|暗影庭园|迪亚波罗斯|教团|七影|编号666|灰姑娘|希露菲/.test(txt),
        false,
        `S31-P1: 影实 Ch2 送礼下拉选项严禁包含表里/阵营/后期剧透：「${txt}」`,
      );
    }

    // --------------------------------------------------------------------------
    // Sub-case B: Switch chat/world -> Mushoku Ch4 Fitz mask preserved (0 希露菲!) + walletTab auto-reset -> 'overview'!
    // --------------------------------------------------------------------------
    const mtCh4Stat = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 4,
        章节名: '第 4 章 · 拉诺亚魔导大学篇',
        地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
        时间点: '甲龙历422年-春季 09:00',
        模式: '主线',
      },
      持有: {
        金钱: 300,
        标准信用点: 0,
        多币种: { asura_silver: 2, cross_beacon: 10 },
        资产: {},
        装备: {},
        背包: {
          夏利亚热奶茶: {
            显示名: '夏利亚热奶茶', 数量: 1, 位置: '随身', 描述: '暖手饮品',
            品质: '普通', 类型: '道具', 标签: ['饮品'], 效果: {}, 估值: 4,
            已装备: false, 标星: false, 来源: '测试', 剧情关键: false,
          },
        },
        素材: {},
        _收支账本: [],
      },
      角色状态: {
        'MT-CHAR-SYLPHY-001': {
          显示名: '希露菲叶特',
          当前形态: '菲兹学长',
          当前在场: true,
          好感度: 45,
          信任度: 50,
          情欲度: 0,
          已知信息: {},
        },
      },
    });
    // Console returns raw unmasked 0542 profile to prove Phone Source 2 protects spoilerMasked!
    envEis.HOST.__KS_CONSOLE__ = {
      getParsedCharacters: () => [
        { id: 'MT-CHAR-SYLPHY-001', displayName: '希露菲叶特', faction: '表＝爱丽儿派 / 里＝布耶纳村' },
      ],
    };
    envEis.chatMetadata.chat_id = 's31-gift-mt-ch4';
    envEis.stContext.chatId = 's31-gift-mt-ch4';
    await envEis.HOST.Mvu.replaceMvuData({ stat_data: mtCh4Stat }, { type: 'message', message_id: 0 });
    envEis.stContext.eventSource.emit(envEis.HOST.tavern_events?.CHAT_CHANGED || 'chat_changed', 's31-gift-mt-ch4');
    phoneEis.switchApp('wallet');
    await flushMicrotasks(6);

    // Wallet tab MUST have auto-reset from 'guide' back to 'overview' on chat/world switch!
    const overviewBtnAfterSwitch = envEis.document.querySelector('[data-ks-wallet-tab="overview"]');
    assert.ok(overviewBtnAfterSwitch?.classList.contains('is-active'), 'S31-P1: 跨聊天/切世界后钱包子页签必须自动复位为 overview');

    // Open guide & contacts in Mushoku Ch4 -> MT-CHAR-SYLPHY-001 MUST display 「菲兹学长」 with ZERO 「希露菲」!
    envEis.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    await flushMicrotasks(4);
    const mtGiftOpt = envEis.document.querySelector('[data-ks-gift-target="1"] option[value="MT-CHAR-SYLPHY-001"]');
    assert.ok(mtGiftOpt, '无职 Ch4 送礼下拉应包含 MT-CHAR-SYLPHY-001');
    assert.ok(mtGiftOpt.textContent.includes('菲兹学长'), `无职 Ch4 送礼下拉必须显示「菲兹学长」，实际：${mtGiftOpt.textContent}`);
    assert.equal(mtGiftOpt.textContent.includes('希露菲'), false, `无职 Ch4 送礼下拉严禁被 Source 2 覆盖回「希露菲」，实际：${mtGiftOpt.textContent}`);

    phoneEis.switchApp('contacts');
    await flushMicrotasks(4);
    const contactsText = envEis.document.body.textContent || '';
    assert.ok(contactsText.includes('菲兹学长'), '无职 Ch4 通讯录必须显示「菲兹学长」');
    assert.equal(contactsText.includes('希露菲'), false, '无职 Ch4 通讯录严禁泄露「希露菲」');

    // Ch6 deceased Paul (deadFromChapter: 6) MUST be excluded from gift targets!
    const mtCh6Stat = structuredClone(mtCh4Stat);
    mtCh6Stat.世界.章节号 = 6;
    const ch6Targets = phoneEis.getGiftTargetContacts(mtCh6Stat).map(c => c.id);
    assert.equal(ch6Targets.includes('MT-CHAR-PAUL-001'), false, '无职 Ch6 送礼目标列表必须过滤已故角色保罗');

    // --------------------------------------------------------------------------
    // Sub-case C: v0.3.3 Round 2 (V033-UI-04) — Statusbar keeps 6-char terminal title; Home toolbar displays page state (0 duplicate badge, 0 windmill DOM)!
    // --------------------------------------------------------------------------
    phoneEis.switchApp('home');
    await flushMicrotasks(4);
    assert.equal(envEis.document.querySelectorAll('.ks-p-windmill-stage').length, 0, 'v0.3.3: 主屏严禁存在 .ks-p-windmill-stage');
    assert.equal(envEis.document.querySelector('[data-ks-windmill-hub-title="1"]'), null, 'v0.3.3: 主屏严禁残留旧风车中心毂节点');
    const mtStatusBar = envEis.document.querySelector('.ks-p-statusbar');
    const mtHomePageLabel = envEis.document.querySelector('[data-ks-home-toolbar="1"] [data-ks-home-page-label="1"]');
    assert.ok(mtStatusBar && mtStatusBar.textContent.includes('魔导通讯水晶'), 'v0.3.3: 无职转生顶栏状态条必须完整展示「魔导通讯水晶」');
    assert.ok(mtHomePageLabel && /自由桌面\s*·\s*(?:第 1 页|全部应用)/.test(mtHomePageLabel.textContent), `v0.3.3: 主屏单行工具栏左侧应展示桌面页态而非重复终端名，实际：${mtHomePageLabel?.textContent}`);

    // Verify Endfield 6-char terminal title 「帝江通讯终端」 in status bar & page state in toolbar!
    const efHubStat = structuredClone(mtCh4Stat);
    efHubStat.世界.作品ID = 'arknights-endfield';
    efHubStat.世界.大版本 = '明日方舟：终末地';
    efHubStat.世界.章节号 = 2;
    await envEis.HOST.Mvu.replaceMvuData({ stat_data: efHubStat }, { type: 'message', message_id: 0 });
    envEis.stContext.eventSource.emit('chat_id_changed', 's31-hub-ef');
    phoneEis.switchApp('home');
    await flushMicrotasks(4);
    const efStatusBar = envEis.document.querySelector('.ks-p-statusbar');
    const efHomePageLabel = envEis.document.querySelector('[data-ks-home-toolbar="1"] [data-ks-home-page-label="1"]');
    assert.ok(efStatusBar && efStatusBar.textContent.includes('帝江通讯终端'), 'v0.3.3: 终末地顶栏状态条必须完整展示「帝江通讯终端」');
    assert.equal(efHomePageLabel?.textContent.includes('帝江通讯终端'), false, 'V033-UI-04: 主屏工具栏左侧严禁与顶栏重复展示终端名');
    assert.equal(envEis.document._innerHtmlWriteCount, 0);
  } finally {
    envEis.HOST.__KS_PHONE__?.destroy?.();
    envEis.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage 3.1 Round 2 V031-AI-01 & P1-UX-31-01): firstVisibleChapter 通讯录/送礼防剧透门控 + 钱包自住非经营资产隐藏营业按钮', async () => {
  const mtCh4Stat = makePhoneBaseStatData({
    世界: {
      作品ID: 'mushoku-tensei',
      大版本: '无职转生',
      小版本: '无职转生 / LN V01–V26',
      章节号: 4,
      章节名: '第四章 拉诺亚魔法大学篇',
      地点: { id: 'MT-LOC-004', 显示名: '魔法都市夏利亚' },
      时间点: '甲龙历422年 · 冬 11:00',
      模式: '主线',
    },
    控制: {
      自由模式: false,
      剧情锁定: false,
      特殊角色情欲保护: true,
      性爱场景: false,
    },
    持有: {
      金钱: 300,
      背包: {
        蜂蜜糖果盒: {
          显示名: '蜂蜜糖果盒',
          数量: 2,
          位置: '随身',
          描述: '魔法都市夏利亚甜品店的礼盒',
          品质: '普通',
          类型: '道具',
          标签: ['礼物'],
          效果: {},
          估值: 12,
          已装备: false,
          标星: false,
          来源: '测试',
          剧情关键: false,
        },
      },
      资产: {
        四冠街临街茶点铺: {
          显示名: '四冠街临街茶点铺',
          资产分类: '商铺与公司证券',
          品质: '稀有',
          类型: '商铺',
          位置: '魔法都市夏利亚-商业街',
          状态: '正常营业',
          描述: '定期分红的经营性店铺',
          估值: 1800,
          收益币种: 'primary',
          周期收益: 180,
          收益周期天数: 7,
          上次结算时间: '0422-12-01 11:00',
          累计收益: 360,
          标签: ['经营资产'],
        },
        爵区单身公寓: {
          显示名: '爵区单身公寓',
          资产分类: '事务所与爵区地产',
          品质: '精良',
          类型: '房产',
          位置: '魔法都市夏利亚-住宅区',
          状态: '自住',
          描述: '个人居住公寓，无对外收益',
          估值: 1200,
          收益币种: 'primary',
          周期收益: 0,
          收益周期天数: 7,
          上次结算时间: '0422-12-01 11:00',
          累计收益: 0,
          标签: ['房产'],
        },
        黑色双马蒸汽轿厢车: {
          显示名: '黑色双马蒸汽轿厢车',
          资产分类: '私人载具与马车',
          品质: '精良',
          类型: '载具',
          位置: '夏利亚马厩',
          状态: '自住',
          描述: '私人出行代步车厢',
          估值: 600,
          收益币种: 'primary',
          周期收益: 0,
          收益周期天数: 7,
          上次结算时间: '0422-12-01 11:00',
          累计收益: 0,
          标签: ['载具'],
        },
      },
    },
    角色状态: {
      'MT-CHAR-SYLPHY-001': {
        显示名: '希露菲叶特',
        当前形态: '菲兹学长',
        当前在场: true,
        好感度: 45,
        信任度: 50,
        情欲度: 0,
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(mtCh4Stat) },
  });
  env.chatMetadata.chat_id = 's31-r2-mt-ch4';
  env.stContext.chatId = 's31-r2-mt-ch4';
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    phone.open();

    // 1. V031-AI-01: Mushoku Ch4 Mainline MUST omit unborn MT-CHAR-LUCIE-001 (firstVisibleChapter: 5) from BOTH Contacts & Wallet Gift dropdown!
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const ch4ContactsText = env.document.body.textContent || '';
    assert.equal(
      ch4ContactsText.includes('露西'),
      false,
      'V031-AI-01: 无职 Ch4 主线通讯录严禁出现尚未出生的女儿「露西」(firstVisibleChapter: 5)',
    );

    phone.switchApp('wallet');
    await flushMicrotasks(4);
    env.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    await flushMicrotasks(4);
    const ch4GiftSel = env.document.querySelector('[data-ks-gift-target="1"]');
    assert.ok(ch4GiftSel && ch4GiftSel.querySelectorAll('option').length >= 3, '无职 Ch4 钱包送礼下拉 [data-ks-gift-target="1"] 必须存在且包含本世界可赠角色');
    assert.equal(
      ch4GiftSel.querySelector('option[value="MT-CHAR-LUCIE-001"]'),
      null,
      'V031-AI-01: 无职 Ch4 主线钱包送礼下拉 [data-ks-gift-target="1"] 严禁包含 MT-CHAR-LUCIE-001',
    );
    assert.equal(
      phone.getGiftTargetContacts(mtCh4Stat).some(c => c.id === 'MT-CHAR-LUCIE-001'),
      false,
      'V031-AI-01: getGiftTargetContacts(Ch4 主线) 必须过滤 MT-CHAR-LUCIE-001',
    );

    // 2. P1-UX-31-01: Phone Wallet assets sub-tab MUST omit toggle button on non-operating 自住 assets (周期收益=0), while keeping it on operating assets (周期收益>0)!
    env.document.querySelector('[data-ks-wallet-tab="assets"]').click();
    await flushMicrotasks(4);
    const opCard = env.document.querySelector('[data-ks-asset-card="四冠街临街茶点铺"]');
    assert.ok(opCard, '钱包资产子页签必须渲染经营资产卡「四冠街临街茶点铺」');
    const opBtn = opCard.querySelector('[data-ks-action="toggle-asset-status"]');
    assert.ok(opBtn, 'P1-UX-31-01: 周期收益>0 的经营资产必须在钱包中渲染营业状态切换钮');
    assert.equal(opBtn.textContent, '暂停营业');

    for (const selfUseKey of ['爵区单身公寓', '黑色双马蒸汽轿厢车']) {
      const card = env.document.querySelector(`[data-ks-asset-card="${selfUseKey}"]`);
      assert.ok(card, `钱包资产子页签必须渲染自住资产卡「${selfUseKey}」`);
      assert.equal(
        card.querySelector('[data-ks-action="toggle-asset-status"]'),
        null,
        `P1-UX-31-01: 周期收益=0 且状态为自住的「${selfUseKey}」严禁渲染「暂停营业/恢复营业」按钮`,
      );
      const cardText = card.textContent || '';
      assert.equal(cardText.includes('暂停营业'), false, `自住资产「${selfUseKey}」不得包含「暂停营业」文案`);
      assert.equal(cardText.includes('恢复营业'), false, `自住资产「${selfUseKey}」不得包含「恢复营业」文案`);
    }

    // 3. Ch5 Mainline MUST restore MT-CHAR-LUCIE-001 in BOTH Contacts & Wallet Gift dropdown!
    const mtCh5Stat = structuredClone(mtCh4Stat);
    mtCh5Stat.世界.章节号 = 5;
    mtCh5Stat.世界.当前章节 = '第五章 迷宫都市与新生命篇';
    assert.equal(
      phone.getGiftTargetContacts(mtCh5Stat).some(c => c.id === 'MT-CHAR-LUCIE-001'),
      true,
      'V031-AI-01: 无职 Ch5 主线应恢复 MT-CHAR-LUCIE-001 为可赠礼对象',
    );
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh5Stat }, { type: 'message', message_id: 0 });
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    assert.ok(
      (env.document.body.textContent || '').includes('露西'),
      'V031-AI-01: 无职 Ch5 主线通讯录应恢复显示「露西」',
    );
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    env.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    await flushMicrotasks(4);
    assert.ok(
      env.document.querySelector('[data-ks-gift-target="1"] option[value="MT-CHAR-LUCIE-001"]'),
      'V031-AI-01: 无职 Ch5 主线钱包送礼下拉应包含 MT-CHAR-LUCIE-001',
    );

    // 4. Ch4 Free Mode MUST also unlock MT-CHAR-LUCIE-001!
    const mtCh4FreeStat = structuredClone(mtCh4Stat);
    mtCh4FreeStat.控制.自由模式 = true;
    assert.equal(
      phone.getGiftTargetContacts(mtCh4FreeStat).some(c => c.id === 'MT-CHAR-LUCIE-001'),
      true,
      'V031-AI-01: 无职 Ch4 自由模式应解除 firstVisibleChapter 门控并包含 MT-CHAR-LUCIE-001',
    );
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh4FreeStat }, { type: 'message', message_id: 0 });
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    env.document.querySelector('[data-ks-wallet-tab="guide"]').click();
    await flushMicrotasks(4);
    assert.ok(
      env.document.querySelector('[data-ks-gift-target="1"] option[value="MT-CHAR-LUCIE-001"]'),
      'V031-AI-01: 无职 Ch4 自由模式钱包送礼下拉应包含 MT-CHAR-LUCIE-001',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.3 Shift-Left): 彻底移除风车桌面（0 DOM/0 CSS/0 残留文案、单行工具栏、壁纸与设置页无风车、双源老存档自动归一 free、8 应用排序分页完整与 setDesktopMode 契约）', async () => {
  // 1. Static source CSS guard: 0 .ks-p-windmill- CSS rules in 04_ks_phone.js
  assert.equal(/\.ks-p-windmill-/i.test(PHONE_SOURCE), false, 'v0.3.3: 04_ks_phone.js 源码严禁残留任何 .ks-p-windmill- CSS 规则');
  assert.equal(/ks-p-windmill-spin|ks-p-windmill-counter/i.test(PHONE_SOURCE), false, 'v0.3.3: 04_ks_phone.js 源码严禁残留风车动画 @keyframes');

  // 2. Dual-source legacy save compatibility: pre-seed desktopMode: 'windmill' in BOTH localStorage AND chatMetadata!
  const legacyOrder = ['wallet', 'messages', 'contacts', 'forum', 'bounty', 'gacha', 'wallpaper', 'settings'];
  const env = createMockHost({
    initialMvuData: { stat_data: makePhoneBaseStatData() },
    chatMetadata: {
      world_info: 'KinderSurprise',
      chat_id: 'v033-legacy-windmill-chat',
      ks_phone_state: {
        schemaVersion: 1,
        desktopLayout: {
          desktopMode: 'windmill',
          enablePagination: true,
          appOrder: legacyOrder,
        },
      },
    },
  });
  env.HOST.localStorage.setItem(
    'kinder-surprise:phone:wallpaper:v1',
    JSON.stringify({
      presetId: 'aurora-glass',
      desktopLayout: {
        desktopMode: 'windmill',
        enablePagination: true,
        appOrder: legacyOrder,
      },
    }),
  );

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');

    // Cold boot silently normalizes legacy 'windmill' -> 'free' without throwing and preserves 8-app order!
    assert.equal(phone.getState().desktopMode, 'free', '冷启动必须将历史 localStorage/chatMetadata 的 desktopMode:"windmill" 静默归一化为 "free"');
    assert.equal(phone.getState().desktopLayout.desktopMode, 'free');
    assert.deepEqual([...phone.getState().desktopLayout.appOrder], legacyOrder, '归一化时必须完整保留 8 应用排序');

    // reloadState() also keeps normalized 'free'
    phone.reloadState();
    assert.equal(phone.getState().desktopMode, 'free', 'reloadState() 后仍必须恒为 "free"');

    // Injected <style> has ZERO .ks-p-windmill- rules
    phone.open();
    phone.switchApp('home');
    await flushMicrotasks(4);
    const styleEl = env.document.getElementById('ks-phone-style')
      || env.document.querySelectorAll('style').find(s => (s.textContent || '').includes('ks-p-device'));
    assert.ok(styleEl, '应注入小手机全局 <style>');
    assert.equal(/\.ks-p-windmill-/i.test(styleEl.textContent || ''), false, 'v0.3.3: 注入的 <style> 必须 0 处 .ks-p-windmill- CSS');

    // 3. Home screen: 0 windmill nodes, sleek single-line toolbar with contextual page state + ⇅ 排序 + ↺ 重置, 0 风车桌面/缓慢旋转 copy
    assert.equal(env.document.querySelectorAll('.ks-p-windmill-stage').length, 0);
    assert.equal(env.document.querySelectorAll('.ks-p-windmill-blade').length, 0);
    assert.equal(env.document.querySelectorAll('[data-ks-desktop-mode-btn="windmill"]').length, 0);
    const statusBar = env.document.querySelector('.ks-p-statusbar');
    assert.ok(statusBar && statusBar.textContent.includes('白银讯机'), '顶栏状态条应完整保留当前世界终端名「白银讯机」');
    const toolbar = env.document.querySelector('[data-ks-home-toolbar="1"]');
    assert.ok(toolbar, '主屏必须渲染单行工具栏 [data-ks-home-toolbar="1"]');
    const pageLabelEl = toolbar.querySelector('[data-ks-home-page-label="1"]');
    assert.equal(pageLabelEl?.textContent, '自由桌面 · 全部应用', 'Phase 3: 默认单页模式 (page2Enabled=false) 时主屏工具栏左侧应显示「自由桌面 · 全部应用」');
    const toolbarText = toolbar.textContent || '';
    assert.ok(toolbarText.includes('⇅ 排序') && toolbarText.includes('↺ 重置'), `单行工具栏右侧必须保留「⇅ 排序」与「↺ 重置排序」，实际：${toolbarText}`);
    assert.equal(toolbarText.includes('风车桌面'), false, '主屏工具栏严禁出现「风车桌面」');
    assert.equal(toolbarText.includes('缓慢旋转'), false, '主屏工具栏严禁出现「缓慢旋转」');
    const homeFullText = env.document.body.textContent || '';
    assert.equal(homeFullText.includes('风车桌面'), false);
    assert.equal(homeFullText.includes('缓慢旋转'), false);

    // Switch to page 2 -> [data-ks-home-page-label="1"] switches to 「自由桌面 · 第 2 页」
    phone.setDesktopPage(1);
    await flushMicrotasks(2);
    assert.equal(
      env.document.querySelector('[data-ks-home-page-label="1"]')?.textContent,
      '自由桌面 · 第 2 页',
      'V033-UI-04: 切换至第 2 页后工具栏页态必须同步更新为「自由桌面 · 第 2 页」',
    );
    phone.setDesktopPage(0);

    // 4. Wallpaper app (`桌面布局设置`) & Settings app: ZERO 风车桌面, full 8-app reorder / pagination / reset preserved!
    phone.switchApp('wallpaper');
    await flushMicrotasks(4);
    const wallpaperText = env.document.body.textContent || '';
    assert.ok(wallpaperText.includes('桌面布局设置'), '壁纸页桌面布局卡片标题必须更新为「桌面布局设置」');
    assert.equal(wallpaperText.includes('双形态桌面模式'), false, '壁纸页严禁残留旧标题「双形态桌面模式」');
    assert.equal(wallpaperText.includes('风车桌面'), false, '壁纸页严禁残留「风车桌面」按钮或文案');
    assert.equal(env.document.querySelectorAll('[data-ks-desktop-mode-btn="windmill"]').length, 0);
    assert.ok(wallpaperText.includes('↺ 重置默认布局'), '壁纸页必须保留「↺ 重置默认布局」按钮');
    assert.ok(wallpaperText.includes('启用双页分页（关闭则全部应用合一页）'), '壁纸页必须保留双页分页开关');
    assert.ok(wallpaperText.includes('↑') && wallpaperText.includes('↓') && wallpaperText.includes('第 1 页') && wallpaperText.includes('第 2 页'), '壁纸页必须完整保留 ↑ / ↓ / 第 1 页 / 第 2 页 排布控制');

    // Toggle pagination off -> v0.3.5 B2-08 Apple Dock dedup: top 4 non-Dock grid + bottom 4 Dock = 8 unique apps with ZERO overlap!
    const pageToggle = env.document.querySelector('input[type="checkbox"]');
    assert.ok(pageToggle, '应存在双页分页复选框');
    pageToggle.checked = false;
    pageToggle.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    phone.switchApp('home');
    await flushMicrotasks(4);
    const singleGridTiles = env.document.querySelectorAll('.ks-p-app-grid .ks-p-app-tile');
    const singleDockTiles = env.document.querySelectorAll('.ks-p-dock .ks-p-app-tile');
    assert.equal(singleGridTiles.length, 4, 'B2-08: 关闭分页后主网格应精确展示 4 枚非 Dock 应用（与底栏零重复）');
    assert.equal(singleDockTiles.length, 4, 'B2-08: 底部 Dock 应固定展示 4 枚核心应用');
    const unionAppIds = new Set([...singleGridTiles, ...singleDockTiles].map(el => el.getAttribute('data-ks-app-id') || el.textContent.trim()));
    assert.equal(unionAppIds.size, 8, 'B2-08: 上 4 格主网格 + 下 4 格底栏 Dock 必须完整涵盖全部 8 枚唯一应用且零重复');

    // Settings app also has ZERO 风车桌面 button/text
    phone.switchApp('settings');
    await flushMicrotasks(4);
    const settingsText = env.document.body.textContent || '';
    assert.equal(settingsText.includes('风车桌面'), false, '设置页严禁残留「风车桌面」按钮或文案');
    assert.equal(env.document.querySelectorAll('[data-ks-desktop-mode-btn="windmill"]').length, 0);

    // 5. setDesktopMode API contract
    const okFree = phone.setDesktopMode('free');
    assert.equal(okFree.ok, true);
    assert.equal(okFree.desktopMode, 'free');
    const badWm = phone.setDesktopMode('windmill');
    assert.equal(badWm.ok, false);
    assert.equal(badWm.error, '风车桌面已移除，当前统一使用自由桌面');
    assert.equal(phone.getState().desktopMode, 'free', '调用 setDesktopMode("windmill") 绝不能污染当前 "free" 状态');
    const badOther = phone.setDesktopMode('radial');
    assert.equal(badOther.ok, false);
    assert.equal(phone.getState().desktopMode, 'free');

    // resetDesktopLayout keeps desktopMode === 'free' and restores default 8-app order
    phone.resetDesktopLayout();
    assert.equal(phone.getState().desktopMode, 'free');
    assert.equal(phone.getState().desktopLayout.appOrder.length, 8);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.3 Round 2 Shift-Left): 清零「双桌面」/IDB/接口黑话 + 本地壁纸可见选图钮 + 360px 复选框同行 + 主动来信名单防跨界与未来剧透 + 工具栏三态页标', async () => {
  // 1. V033-UI-01 / P1-UX-33-01: Zero residual 「双桌面」 across entire 04_ks_phone.js!
  assert.equal(PHONE_SOURCE.includes('双桌面'), false, 'V033-UI-01: 04_ks_phone.js 全文件严禁残留任何「双桌面」旧文案');

  // 2. Silver Palace Ch1 with 1 enlisted cross-world guest (EIS-CHAR-ALPHA-001) + 1 existing private chat (EF-CHAR-PERLICA-001)
  const spCh1Stat = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 1,
      章节名: '序章 浮行之宫授勋遇袭案',
      地点: { id: 'SP-LOC-001', 显示名: '白银城-浮行之宫' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      'EIS-CHAR-ALPHA-001': { 显示名: '阿尔法', 当前在场: true, 好感度: 40, 信任度: 45, 情欲度: 0, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spCh1Stat) },
    chatMetadata: {
      world_info: 'KinderSurprise',
      chat_id: 'v033-r2-sp-ch1',
      ks_phone_state: {
        schemaVersion: 1,
        chats: {
          'EF-CHAR-PERLICA-001': {
            messages: [{ id: 'm1', sender: 'npc', senderName: '佩丽卡', text: '跨界通讯连通。', ts: 1 }],
          },
        },
      },
    },
  });

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(typeof phone.getProactiveSettingsContacts, 'function', 'HOST.__KS_PHONE__ 必须导出 getProactiveSettingsContacts()');
    phone.open();

    // A. V033-UI-04 / Phase 3: default page2Enabled:false -> 「自由桌面 · 全部应用」; setDesktopPage(1) auto-enables page 2 -> 「自由桌面 · 第 2 页」 -> page 0 -> 「自由桌面 · 第 1 页」!
    phone.switchApp('home');
    await flushMicrotasks(4);
    assert.ok(env.document.querySelector('.ks-p-statusbar')?.textContent.includes('白银讯机'));
    assert.equal(env.document.querySelector('[data-ks-home-page-label="1"]')?.textContent, '自由桌面 · 全部应用');
    phone.setDesktopPage(1);
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-home-page-label="1"]')?.textContent, '自由桌面 · 第 2 页');
    phone.setDesktopPage(0);
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-home-page-label="1"]')?.textContent, '自由桌面 · 第 1 页');

    // B. P1-UX-33-02 & V033-UI-01: Wallpaper app header 「壁纸与桌面」, footer 「━━ 返回桌面 ━━」, visible local picker button + hidden file input + zero 「IDB」 jargon!
    phone.switchApp('wallpaper');
    await flushMicrotasks(4);
    const wpText = env.document.body.textContent || '';
    assert.ok(wpText.includes('壁纸与桌面'), 'V033-UI-01: 壁纸页标题必须为「壁纸与桌面」');
    assert.equal(wpText.includes('双桌面'), false, 'V033-UI-01: 壁纸页及底栏严禁出现「双桌面」');
    assert.ok(env.document.querySelector('.ks-p-footer-nav')?.textContent.includes('━━ 返回桌面 ━━'), 'V033-UI-01: 子应用底栏返回按钮必须为「━━ 返回桌面 ━━」');
    assert.ok(wpText.includes('离线保存在当前浏览器，无外链'), 'P1-UX-33-02: 本地壁纸卡片必须改用大白话「离线保存在当前浏览器，无外链」');
    assert.equal(/\bIDB\b/.test(wpText), false, 'P1-UX-33-02: 壁纸页玩家面严禁暴露开发缩写 IDB');

    const fileInput = env.document.querySelector('[data-ks-wallpaper-file-input="1"]');
    const pickBtn = env.document.querySelector('[data-ks-action="pick-local-wallpaper"]');
    const wpStatus = env.document.querySelector('[data-ks-wallpaper-status="1"]');
    assert.ok(fileInput && fileInput.style.display === 'none', 'P1-UX-33-02: 原始文件框必须隐藏 (display:none) 免疫酒馆样式吞没');
    assert.ok(pickBtn && pickBtn.textContent.includes('本地壁纸'), 'P1-UX-33-02: 必须渲染肉眼可见的样式化按钮 [data-ks-action="pick-local-wallpaper"]');
    assert.ok(wpStatus && wpStatus.textContent.trim().length > 0, 'P1-UX-33-02: 必须渲染 [data-ks-wallpaper-status="1"] 壁纸状态提示');
    let fileInputClicks = 0;
    const origClick = fileInput.click.bind(fileInput);
    fileInput.click = () => { fileInputClicks += 1; return origClick(); };
    pickBtn.click();
    assert.equal(fileInputClicks, 1, 'P1-UX-33-02: 点击 [data-ks-action="pick-local-wallpaper"] 必须转发触发隐藏文件框 click()');

    // Toggle pagination off in wallpaper -> Home page label becomes 「自由桌面 · 全部应用」!
    const pageCheckbox = env.document.querySelector('input[type="checkbox"]');
    pageCheckbox.checked = false;
    pageCheckbox.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    phone.switchApp('home');
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-home-page-label="1"]')?.textContent, '自由桌面 · 全部应用', 'V033-UI-04: 关闭分页后主屏工具栏页态必须显示「自由桌面 · 全部应用」');

    // C. V033-UI-02 / V033-UI-03 / P2-UX-33-03: Settings app proactive contacts layout + spoiler/world filter + zero TavernHelper jargon!
    phone.switchApp('settings');
    await flushMicrotasks(4);
    const setText = env.document.body.textContent || '';
    assert.equal(setText.includes('双桌面'), false);
    assert.ok(env.document.querySelector('.ks-p-footer-nav')?.textContent.includes('━━ 返回桌面 ━━'));
    assert.equal(/TavernHelper\.generate/i.test(setText), false, 'P2-UX-33-03: 设置页 AI 模式说明严禁暴露 TavernHelper.generateRaw / TavernHelper.generate 术语');

    // V033-UI-02: Every proactive contact checkbox <label> enforces nowrap + flex-start, checkbox flexShrink:'0', span minWidth:'0' + overflowWrap:'anywhere'
    const contactListBox = env.document.querySelector('[data-ks-proactive-contact-list="1"]');
    assert.ok(contactListBox, '设置页必须渲染 [data-ks-proactive-contact-list="1"]');
    const contactRows = contactListBox.querySelectorAll('label[data-ks-proactive-contact-id]');
    assert.ok(contactRows.length >= 3, '白银 Ch1 主动来信名单应列出本世界与已入局跨界角色');
    for (const row of contactRows) {
      assert.equal(row.style.flexWrap, 'nowrap', 'V033-UI-02: 联系人勾选行 <label> 必须强制 flexWrap: nowrap 防 360px 断行');
      assert.equal(row.style.alignItems, 'flex-start', 'V033-UI-02: 联系人勾选行 <label> 必须 alignItems: flex-start');
      const cb = row.querySelector('input[type="checkbox"]');
      const sp = row.querySelector('span');
      assert.equal(cb?.style.flexShrink, '0', 'V033-UI-02: 复选框必须 flexShrink: 0');
      assert.equal(sp?.style.minWidth, '0', 'V033-UI-02: 文本 <span> 必须 minWidth: 0');
      assert.equal(sp?.style.overflowWrap, 'anywhere', 'V033-UI-02: 文本 <span> 必须 overflowWrap: anywhere');
    }

    // V033-UI-03 (Silver Palace Ch1): 0 unvisited Mushoku spoilers (露西 / 塞妮丝), while enlisted Alpha & chatted Perlica ARE allowed!
    const spProactiveIds = phone.getProactiveSettingsContacts(spCh1Stat).map(c => c.id);
    assert.ok(spProactiveIds.includes('SP-CHAR-MUNIN-001'), '白银 Ch1 主动来信名单应包含本世界角色雾宁');
    assert.ok(spProactiveIds.includes('EIS-CHAR-ALPHA-001'), 'V033-UI-03: 已真实进入 stat.角色状态 的跨界角色阿尔法应允许出现在名单中');
    assert.ok(spProactiveIds.includes('EF-CHAR-PERLICA-001'), 'V033-UI-03: 已有私聊记录的跨界角色佩丽卡应允许出现在名单中');
    assert.equal(spProactiveIds.includes('MT-CHAR-LUCIE-001'), false, 'V033-UI-03: 白银 Ch1 严禁泄露未入局的无职未来角色露西 (MT-CHAR-LUCIE-001)');
    assert.equal(spProactiveIds.includes('MT-CHAR-ZENITH-001'), false, 'V033-UI-03: 白银 Ch1 严禁泄露未入局的无职角色塞妮丝 (MT-CHAR-ZENITH-001)');
    const listTextSp = contactListBox.textContent || '';
    assert.equal(listTextSp.includes('露西'), false, 'V033-UI-03: 白银 Ch1 设置页 DOM 严禁出现「露西」');
    assert.equal(listTextSp.includes('塞妮丝'), false, 'V033-UI-03: 白银 Ch1 设置页 DOM 严禁出现「塞妮丝」');

    // V033-UI-03 (Mushoku Ch4 Mainline): unborn Lucie filtered out & Fitz mask preserved (0 希露菲)!
    const mtCh4Stat = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 4,
        章节名: '第四章 拉诺亚魔法大学篇',
        地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
        时间点: '甲龙历422年 · 冬 11:00',
        模式: '主线',
      },
      控制: { 自由模式: false, 剧情锁定: false, 特殊角色情欲保护: true, 性爱场景: false },
      角色状态: {
        'MT-CHAR-SYLPHY-001': { 显示名: '希露菲叶特', 当前形态: '菲兹学长', 当前在场: true, 好感度: 45, 信任度: 50, 情欲度: 0, 已知信息: {} },
      },
    });
    const mtCh4Contacts = phone.getProactiveSettingsContacts(mtCh4Stat);
    assert.equal(mtCh4Contacts.some(c => c.id === 'MT-CHAR-LUCIE-001'), false, 'V033-UI-03: 无职 Ch4 主线主动来信名单严禁包含未出生露西');
    const fitzEntry = mtCh4Contacts.find(c => c.id === 'MT-CHAR-SYLPHY-001');
    assert.ok(fitzEntry && fitzEntry.name.includes('菲兹'), `V033-UI-03: 无职 Ch4 主动来信名单必须以菲兹学长遮罩展示，实际：${fitzEntry?.name}`);
    assert.equal(fitzEntry.name.includes('希露菲'), false, 'V033-UI-03: 无职 Ch4 主动来信名单严禁泄露「希露菲」真名');

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.4 方案 B 纯标尺钱包 + V033R2-UI-01/02): 3区块同屏1秒心算/0信用点隐身/抽卡券分栏跳结缘/旧存档一键折现/智能兑换配对与互换 + 设置页nowrap/去D-01/雾宁不截末字', async () => {
  // 1. Fresh Silver Palace save (标准信用点 === 0, cross_beacon === 10, zero-balance specials)
  const spFresh = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 1,
      章节名: '序章 浮行之宫授勋遇袭案',
      地点: { id: 'SP-LOC-001', 显示名: '白银城-浮行之宫' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    持有: {
      金钱: 1500,
      标准信用点: 0,
      多币种: { stocks: 0, antique_coin: 0, cross_beacon: 10 },
      资产: {},
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spFresh) },
  });
  env.chatMetadata.chat_id = 'v034-plan-b-sp';
  env.stContext.chatId = 'v034-plan-b-sp';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    phone.open();

    // A. Plan B Block 1 (本世界钱袋): no 「标准信用点（◈）：0」 card, 1-sec mental math 3,000 ◈ excluding beacons, 0-balance specials collapsed!
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const summaryCard = env.document.querySelector('[data-ks-wallet-summary="1"]');
    assert.ok(summaryCard, '方案 B: 钱包概览必须渲染区块一 [data-ks-wallet-summary="1"]');
    const sumText = summaryCard.textContent || '';
    assert.equal(env.document.querySelector('[data-ks-legacy-credit-bar="1"]'), null, '标准信用点===0 时旧版留存迁移条必须彻底隐身');
    assert.equal(/标准信用点[（(]◈[）)]\s*[:：]\s*0/.test(sumText), false, '方案 B: 严禁再渲染「标准信用点（◈）：0」卡片');
    assert.ok(sumText.includes('1,500') && /估值参考\s*≈\s*3,000\s*◈/.test(sumText), `主货币必须带「估值参考 ≈ 3,000 ◈」，实际：${sumText}`);
    assert.ok(/总身家估值\s*≈\s*3,000\s*◈/.test(sumText) && /可用资金\s*3,000\s*◈/.test(sumText) && /固定资产\s*0\s*◈/.test(sumText), `总身家汇总条必须满足同屏 1 秒心算且不含抽卡券，实际：${sumText}`);
    assert.equal(/13,?000/.test(sumText), false, '总身家严禁把 10 枚抽卡券 (10,000 ◈) 计入现金或总身家');
    assert.equal(/古董币\s*[:：]\s*0|证券\s*[:：]\s*0/.test(sumText), false, '余额为 0 的特殊货币不得噪音平铺');

    // B. Plan B Block 2 (跨界抽卡券独立栏) + 去结缘 → jump to gacha!
    const beaconCard = env.document.querySelector('[data-ks-wallet-beacon="1"]');
    assert.ok(beaconCard, '方案 B: 钱包概览必须渲染区块二 [data-ks-wallet-beacon="1"]');
    const beaconText = beaconCard.textContent || '';
    assert.ok(beaconText.includes('跨界信标（抽卡券）') && beaconText.includes('10') && beaconText.includes('不计入现金与总身家'), `抽卡券独立栏文案不完整：${beaconText}`);
    const gotoGachaBtn = beaconCard.querySelector('[data-ks-action="goto-gacha"]');
    assert.ok(gotoGachaBtn && gotoGachaBtn.textContent.includes('去结缘'), '抽卡券栏必须渲染「去结缘 →」按钮');
    gotoGachaBtn.click();
    await flushMicrotasks(2);
    assert.equal(env.document.getElementById('ks-phone-overlay')?.getAttribute('data-active-app'), 'gacha', '点击「去结缘 →」必须直跳跨界结缘 App');

    // Return to wallet -> C. Plan B Block 3 (⇄ 货币兑换): no standard_credit in dropdowns, smart default pair (primary -> cross_beacon), swap button, deduped ruler preview!
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const exCard = env.document.querySelector('[data-ks-wallet-exchange="1"]');
    assert.ok(exCard && exCard.textContent.includes('⇄ 货币兑换'), '方案 B / Phase 3: 必须渲染区块三「⇄ 货币兑换」（单色符号替代系统 Emoji）');
    const fromSel = exCard.querySelector('[data-ks-exchange-from="1"]');
    const toSel = exCard.querySelector('[data-ks-exchange-to="1"]');
    assert.ok(fromSel && toSel);
    assert.equal(fromSel.querySelector('option[value="standard_credit"]'), null, '标准信用点===0 时转出下拉框严禁包含 standard_credit');
    assert.equal(toSel.querySelector('option[value="standard_credit"]'), null, '转入下拉框永久严禁包含 standard_credit');
    assert.equal(fromSel.value, 'primary', '白银之城默认转出币种应为 primary (盎司)');
    assert.equal(toSel.value, 'cross_beacon', '单主币世界默认转入币种应为 cross_beacon (跨界信标)');

    // Swap direction button (⇅ 互换方向)
    const swapBtn = exCard.querySelector('[data-ks-action="swap-exchange-pair"]');
    assert.ok(swapBtn && swapBtn.textContent.includes('互换方向'), '必须渲染「⇅ 互换方向」按钮');
    swapBtn.click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-exchange-from="1"]')?.value, 'cross_beacon', '点击互换方向后转出应变为 cross_beacon');
    assert.equal(env.document.querySelector('[data-ks-exchange-to="1"]')?.value, 'primary', '点击互换方向后转入应变为 primary');

    // Cross-world preview: 1500 Oz -> 60000 Sony, plain-language ruler & ZERO 「经标准信用点中转」 jargon!
    const fromSel2 = env.document.querySelector('[data-ks-exchange-from="1"]');
    const toSel2 = env.document.querySelector('[data-ks-exchange-to="1"]');
    fromSel2.value = 'primary';
    fromSel2.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    toSel2.value = 'primary_eminence_in_shadow';
    toSel2.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    const amtIn = env.document.querySelector('[data-ks-wallet-exchange="1"] input[type="number"]');
    amtIn.value = '1500';
    amtIn.dispatchEvent(new env.HOST.Event('input', { bubbles: true }));
    const exText = env.document.querySelector('[data-ks-wallet-exchange="1"]')?.textContent || '';
    assert.ok(exText.includes('60,000') && exText.includes('汇率标尺'), `跨界预览应显示 60,000 索尼与清晰汇率标尺，实际：${exText}`);
    assert.equal(/经标准信用点中转|中转/.test(exText), false, `兑换预览严禁残留「中转」黑话，实际：${exText}`);

    // D. Legacy save migration bar (标准信用点 === 10) -> 一键折现为主货币 (+5 Oz -> 1505, legacy credit -> 0, bar disappears!)
    const spLegacy = structuredClone(spFresh);
    spLegacy.持有.标准信用点 = 10;
    await env.HOST.Mvu.replaceMvuData({ stat_data: spLegacy }, { type: 'message', message_id: 0 });
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const legacyBar = env.document.querySelector('[data-ks-legacy-credit-bar="1"]');
    assert.ok(legacyBar && legacyBar.textContent.includes('10'), '旧存档标准信用点>0 时必须渲染旧版留存迁移条');
    assert.ok(env.document.querySelector('[data-ks-exchange-from="1"] option[value="standard_credit"]'), '旧存档标准信用点>0 时转出框应临时允许选择留存信用点折现');
    assert.equal(env.document.querySelector('[data-ks-exchange-to="1"] option[value="standard_credit"]'), null, '转入框任何情况下均不得允许新换入 standard_credit');
    const liqBtn = legacyBar.querySelector('[data-ks-action="liquidate-legacy-credit"]');
    assert.ok(liqBtn && liqBtn.textContent.includes('一键折现为主货币'));
    liqBtn.click();
    await flushMicrotasks(6);
    const afterLiq = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(afterLiq.持有.金钱, 1505, '10 ◈ 一键折现为白银盎司 (2◈/Oz) 应精确到账 +5 盎司 (1500 -> 1505)');
    assert.equal(afterLiq.持有.标准信用点, 0, '一键折现后旧版标准信用点必须归零');
    assert.equal(env.document.querySelector('[data-ks-legacy-credit-bar="1"]'), null, '归零后旧版留存迁移条必须立即消失');

    // E. Mushoku smart default exchange pair: 阿斯拉铜币 (primary) -> 阿斯拉银币 (asura_silver)!
    const mtStat = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 2,
        章节名: '第二章 魔大陆求生篇',
        地点: { id: 'MT-LOC-002', 显示名: '魔大陆' },
        时间点: '甲龙历417年 · 春 09:00',
        模式: '主线',
      },
      持有: { 金钱: 300, 标准信用点: 0, 多币种: { asura_silver: 1, cross_beacon: 10 }, 资产: {} },
    });
    env.chatMetadata.chat_id = 'v034-plan-b-mt';
    env.stContext.chatId = 'v034-plan-b-mt';
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtStat }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit(env.HOST.tavern_events?.CHAT_CHANGED || 'chat_changed', 'v034-plan-b-mt');
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    assert.equal(env.document.querySelector('[data-ks-exchange-from="1"]')?.value, 'primary');
    assert.equal(env.document.querySelector('[data-ks-exchange-to="1"]')?.value, 'asura_silver', '无职转生多本地币种世界默认兑换对必须为 阿斯拉铜币 -> 阿斯拉银币');

    // F. V033R2-UI-01 & V033R2-UI-02: Settings context-sync checkboxes nowrap + zero 「D-01 接口」 + Munin full subtitle not truncated!
    env.chatMetadata.chat_id = 'v034-plan-b-sp-back';
    env.stContext.chatId = 'v034-plan-b-sp-back';
    await env.HOST.Mvu.replaceMvuData({ stat_data: structuredClone(spFresh) }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit(env.HOST.tavern_events?.CHAT_CHANGED || 'chat_changed', 'v034-plan-b-sp-back');
    phone.switchApp('settings');
    await flushMicrotasks(4);
    const ctxSyncCard = env.document.querySelector('[data-ks-context-sync-card="1"]');
    assert.ok(ctxSyncCard, '设置页必须渲染 [data-ks-context-sync-card="1"]');
    const ctxLabels = ctxSyncCard.querySelectorAll('label');
    assert.ok(ctxLabels.length >= 2, '上下文摘要与同步选项卡片应包含至少 2 枚勾选框');
    for (const lb of ctxLabels) {
      assert.equal(lb.style.flexWrap, 'nowrap', 'V033R2-UI-01: 设置页上下文勾选行必须 flexWrap: nowrap');
      assert.equal(lb.style.alignItems, 'flex-start', 'V033R2-UI-01: 设置页上下文勾选行必须 alignItems: flex-start');
      const cb = lb.querySelector('input[type="checkbox"]');
      assert.equal(cb?.style.flexShrink, '0', 'V033R2-UI-01: 复选框必须 flexShrink: 0');
    }
    const settingsText = env.document.body.textContent || '';
    assert.equal(/D-01\s*接口|调用控制台\s*D-01/i.test(settingsText), false, 'V033R2-UI-01: 设置页严禁暴露「调用控制台 D-01 接口」开发术语');
    const muninRow = env.document.querySelector('label[data-ks-proactive-contact-id="SP-CHAR-MUNIN-001"]');
    assert.ok(muninRow, '白银设置页主动来信名单应包含雾宁');
    assert.ok(
      muninRow.textContent.includes('侦探'),
      `V033R2-UI-02: 雾宁副标必须完整保留末字「侦探」不得截断为「侦」，实际：${muninRow.textContent}`,
    );

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.4 Phase 3 对抗永久回归): 消息空态 0 跨界剧透、CHAT_CHANGED 清理 lastGachaPulls/防串档、移除裸 catch 双扣、副币 ≈ X ◈ 1秒心算、小数旧信用点折现与结缘 + 兑换信标/保底说明', async () => {
  const spCh2 = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    持有: {
      金钱: 1500,
      标准信用点: 12.75,
      多币种: { stocks: 0, antique_coin: 0, cross_beacon: 10 },
      资产: {},
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spCh2) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-p3-phone-chat-1' },
  });
  env.stContext.chatId = 'v034-p3-phone-chat-1';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    phone.open();

    // 1. P0 Empty Messages screen (V034-LIVE-BUG-01): ZERO cross-world spoilers (露西 / 塞妮丝 / MT-CHAR-*)!
    phone.switchApp('messages');
    await flushMicrotasks(4);
    const quickCard = env.document.querySelector('[data-ks-empty-msg-quick-start="1"]');
    assert.ok(quickCard, '消息空态应渲染快捷私聊推荐卡片 [data-ks-empty-msg-quick-start="1"]');
    const quickText = quickCard.textContent || '';
    assert.ok(quickText.includes('雾宁'), '白银 Ch2 消息空态推荐应包含本世界角色雾宁');
    assert.equal(quickText.includes('露西'), false, 'V034-LIVE-BUG-01 (P0): 白银消息空态严禁泄露无职角色「露西」');
    assert.equal(quickText.includes('塞妮丝'), false, 'V034-LIVE-BUG-01 (P0): 白银消息空态严禁泄露无职角色「塞妮丝」');

    // 2. P1 Gacha pity rule & + 兑换信标 jump button + P0 CHAT_CHANGED clears lastGachaPulls!
    phone.switchApp('gacha');
    await flushMicrotasks(4);
    assert.ok(env.document.querySelector('[data-ks-gacha-pity-rule="1"]'), '结缘页必须展示保底规则说明 [data-ks-gacha-pity-rule="1"]');
    const toWalletBtn = env.document.querySelector('[data-ks-action="goto-wallet-exchange"]');
    assert.ok(toWalletBtn && toWalletBtn.textContent.includes('兑换信标'), '结缘页跨界信标旁必须渲染「+ 兑换信标」快捷回跳按钮');

    const pullRes = await phone.performGachaPull(1);
    assert.equal(pullRes.ok, true);
    assert.ok((env.document.body.textContent || '').includes('本次结缘'), '抽卡后结缘页应展示本次结缘结果');

    toWalletBtn.click();
    await flushMicrotasks(2);
    assert.equal(env.document.getElementById('ks-phone-overlay')?.getAttribute('data-active-app'), 'wallet', '点击「+ 兑换信标」必须直跳钱包应用');

    // Switch chat via 'chat_id_changed' -> lastGachaPulls MUST be cleared (ZERO cross-chat pull bleed!)
    env.chatMetadata.chat_id = 'v034-p3-phone-chat-2';
    env.stContext.chatId = 'v034-p3-phone-chat-2';
    env.stContext.eventSource.emit('chat_id_changed', 'v034-p3-phone-chat-2');
    await flushMicrotasks(4);
    phone.switchApp('gacha');
    await flushMicrotasks(4);
    assert.equal((env.document.body.textContent || '').includes('本次结缘'), false, 'A#2 (P0): chat_id_changed 切聊后必须清空 lastGachaPulls 杜绝跨聊残留抽卡结果');

    // 3. P0 No bare catch {} double-deduction: when delegated Console.exchangeCurrencies throws KS_STALE_TARGET, Phone returns ok:false & NEVER deducts locally!
    const moneyBeforeFail = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    env.HOST.__KS_CONSOLE__ = {
      exchangeCurrencies: async () => { throw new Error('KS_STALE_TARGET'); },
    };
    const failEx = await phone.exchangeCurrencies({
      fromCurrencyId: 'primary',
      toCurrencyId: 'cross_beacon',
      inputAmount: 500,
    });
    assert.equal(failEx.ok, false, 'A#8 (P0): 委派 Console 抛错时必须直接返回 ok:false，严禁裸 catch 降级本地二次扣款');
    assert.equal(env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱, moneyBeforeFail, '委派失败后玩家余额严禁被本地二次扣减');
    env.HOST.__KS_CONSOLE__ = undefined;

    // 4. P1 Legacy fractional cashout (12.75 ◈ -> +7 Oz, 持有.标准信用点 === 0)
    assert.equal(typeof phone.cashoutLegacyStandardCredit, 'function', 'HOST.__KS_PHONE__ 必须导出 cashoutLegacyStandardCredit()');
    const cashRes = await phone.cashoutLegacyStandardCredit();
    assert.equal(cashRes.ok, true);
    const afterCash = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data;
    assert.equal(afterCash.持有.金钱, moneyBeforeFail + 7, '12.75 ◈ 按 2◈/Oz 向上补整折现必须到账 +7 盎司');
    assert.equal(afterCash.持有.标准信用点, 0, '折现后旧版标准信用点必须彻底归零');

    // 5. P1 Sub-currency 1-sec mental math in Mushoku (100 Cu = 500 ◈ + 4 Silver = ≈ 2,000 ◈ -> Total 2,500 ◈)
    const mtMath = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 4,
        章节名: '第四章 拉诺亚魔法大学篇',
        地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
        时间点: '甲龙历422年 · 冬 11:00',
        模式: '主线',
      },
      持有: { 金钱: 100, 标准信用点: 0, 多币种: { asura_silver: 4, cross_beacon: 10 }, 资产: {} },
    });
    env.chatMetadata.chat_id = 'v034-p3-mt-math';
    env.stContext.chatId = 'v034-p3-mt-math';
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtMath }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-p3-mt-math');
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const mtSumText = env.document.querySelector('[data-ks-wallet-summary="1"]')?.textContent || '';
    assert.ok(mtSumText.includes('阿斯拉银币') && /2,000\s*◈/.test(mtSumText), `A-P1-1: 无职副币胶囊必须同行标出 ≈ 2,000 ◈ 估值支持 1 秒心算，实际：${mtSumText}`);
    assert.ok(/2,500\s*◈/.test(mtSumText), `总身家应为 500 + 2,000 = 2,500 ◈，实际：${mtSumText}`);

    // Home screen hides 0-balance specials & displays already-prefixed chapter title cleanly (NO double prefix!)
    phone.switchApp('home');
    await flushMicrotasks(4);
    const chapterLabel = env.document.querySelector('[data-ks-home-chapter-label="1"]')?.textContent || '';
    assert.equal(chapterLabel, '第四章 拉诺亚魔法大学篇', `自带章节前缀的章节名应直接展示不得叠拼「第 4 章 · 第四章」，实际：${chapterLabel}`);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.4 Round 3 Shift-Left 回归): 通讯录默认本世界与全页签防剧透、被顶替不出场原著主角海基全链路过滤、无矛盾结缘保底与去向说明、主屏章节去双前缀、千分位委托领奖解析与桌面钱包/360px/设置去彩标', async () => {
  const spReplacedStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    世界线: {
      原著主角处理模式: '存在且顶替',
      是否是原著主角: false,
      扮演原著主角ID: '',
      关键事件承担者: '玩家',
      已发生世界线变化: {
        原著主角去留: '海基（核心主角位由玩家顶替，本存档不出场）',
      },
      排除角色ID列表: [],
      排除后主线交接策略: '平滑交棒',
    },
    持有: {
      金钱: 1500,
      标准信用点: 0,
      多币种: { stocks: 0, antique_coin: 0, cross_beacon: 10 },
      资产: {},
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 25, 信任度: 30, 情欲度: 0, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spReplacedStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-r3-phone-sp' },
  });
  env.stContext.chatId = 'v034-r3-phone-sp';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    phone.open();

    // 1. A2 / R2-A-P2-1: Home screen chapter display removes double prefix ('第一章 · 焚尽灰姑娘', NEVER '第 2 章 · 第一章 · 焚尽灰姑娘')!
    const homeCh1 = env.document.querySelector('[data-ks-home-chapter-label="1"]')?.textContent || '';
    assert.equal(homeCh1, '第一章 · 焚尽灰姑娘', `R2-A-P2-1: 主屏章节名自带「第一章」前缀时严禁叠拼「第 2 章 · 」，实际：${homeCh1}`);
    assert.equal(homeCh1.includes('第 2 章'), false);

    // 2. R2-A-P1-1: Contacts App defaults to 'world' (当前世界), NOT 'all', showing ONLY active-world contacts!
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const activeTab = env.document.querySelector('[data-ks-contact-tab].is-active');
    assert.equal(activeTab?.getAttribute('data-ks-contact-tab'), 'world', 'R2-A-P1-1: 通讯录默认激活页签必须为「当前世界」(world)');
    const worldContactsText = env.document.body.textContent || '';
    assert.ok(worldContactsText.includes('雾宁'), '当前世界页签应展示白银角色雾宁');
    assert.equal(worldContactsText.includes('鲁迪乌斯'), false, 'R2-A-P1-1: 默认当前世界页签严禁泄露无职角色鲁迪乌斯');
    assert.equal(worldContactsText.includes('佩丽卡'), false, 'R2-A-P1-1: 默认当前世界页签严禁泄露终末地角色佩丽卡');
    assert.equal(worldContactsText.includes('海基'), false, 'R2-A2: 本存档不出场的被顶替原著主角海基必须从通讯录(当前世界)过滤');

    // Switch to 'all' tab: Hugin STILL filtered out!
    env.document.querySelector('[data-ks-contact-tab="all"]').click();
    await flushMicrotasks(2);
    assert.equal((env.document.body.textContent || '').includes('海基'), false, 'R2-A2: 通讯录「全部」页签也必须过滤本存档不出场的海基');

    // 3. R2-A2: Hugin filtered across Messages empty quick-start, Proactive settings, Gift targets & proactive eligibility!
    phone.switchApp('messages');
    await flushMicrotasks(4);
    const emptyQuickText = env.document.querySelector('[data-ks-empty-msg-quick-start="1"]')?.textContent || '';
    assert.ok(emptyQuickText.includes('雾宁'), '消息空态快捷私聊应保留在场角色雾宁');
    assert.equal(emptyQuickText.includes('海基'), false, 'audit-newcomer-e2e / R2-A2: 消息空态快捷私聊严禁列出本存档不出场的「海基」');

    const proactiveIds = phone.getProactiveSettingsContacts().map(c => c.id);
    assert.equal(proactiveIds.includes('SP-CHAR-HUGIN-001'), false, 'R2-A2: 主动来信名单严禁包含本存档不出场的海基');
    const giftIds = phone.getGiftTargetContacts().map(c => c.id);
    assert.equal(giftIds.includes('SP-CHAR-HUGIN-001'), false, 'R2-A2: 赠礼候选名单严禁包含本存档不出场的海基');
    const eligTargeted = phone.evaluateProactiveEligibility({ roleId: 'SP-CHAR-HUGIN-001', ignoreInterval: true });
    assert.equal(eligTargeted.eligible, false, 'R2-A2: 主动来信触发门控必须拒绝本存档不出场的海基');
    assert.equal(eligTargeted.reason, 'replaced_protagonist_absent', 'R2-A2: 主动来信拒绝原因应明确为 replaced_protagonist_absent');
    const eligPool = phone.evaluateProactiveEligibility({ ignoreInterval: true });
    assert.equal(
      (eligPool.candidates || []).some(c => c.id === 'SP-CHAR-HUGIN-001'),
      false,
      'R2-A2: 主动来信候选池严禁包含本存档不出场的海基',
    );

    // 4. R2-A-P1-2: Gacha pity rule has ZERO contradiction ('每 10 抽 SR+' + '满 10 抽 SSR') and states reward destination!
    phone.switchApp('gacha');
    await flushMicrotasks(4);
    const pityText = env.document.querySelector('[data-ks-gacha-pity-rule="1"]')?.textContent || '';
    assert.ok(pityText.includes('第 7 抽起') && pityText.includes('满 10 抽必出 SSR'), `R2-A-P1-2: 标准 10 抽池应准确写明第 7 抽起递增、满 10 抽必出 SSR，实际：${pityText}`);
    assert.equal(
      pityText.includes('每 10 抽必出 SR 及以上') && pityText.includes('满 10 抽必出 SSR'),
      false,
      `R2-A-P1-2: 严禁再出现「每 10 抽必出 SR 及以上」与「满 10 抽必出 SSR」自相矛盾文案，实际：${pityText}`,
    );
    assert.ok(pityText.includes('通讯录') && pityText.includes('入队'), `R2-A-P1-2: 保底规则应说明抽中角色去向（通讯录/入队），实际：${pityText}`);

    // 5. R2-A-P2-2/3/4: Bounty board grouped numbers, 落石帮 (0 Stonefall Syndicate), and normalizeBountyReward('1,350 盎司') === 1350!
    phone.switchApp('bounty');
    await flushMicrotasks(4);
    const bountyText = env.document.body.textContent || '';
    assert.ok(bountyText.includes('落石帮'), 'R2-A-P2-3: 委托板 SP-BNT-003 应显示译名「落石帮」');
    assert.equal(/Stonefall\s+Syndicate/i.test(bountyText), false, 'R2-A-P2-3: 委托板严禁残存未译英文 Stonefall Syndicate');
    assert.ok(bountyText.includes('2,000 证券') && bountyText.includes('1,350 盎司'), `R2-A-P2-3: 委托板赏金必须统一千分位逗号，实际：${bountyText}`);

    // Trigger savePhoneState() via accepting SP-BNT-005, then inject a legacy string reward with comma ('1,350 盎司') to verify normalizeBountyReward parses 1350 (NEVER truncated at ',' to 1!)
    const accRes = phone.acceptBounty('SP-BNT-005');
    assert.equal(accRes.ok, true, 'SP-BNT-005 应成功接取并落盘');
    const persistedKey = Object.keys(env.chatMetadata).find(k => env.chatMetadata[k]?.bounties?.items);
    assert.ok(persistedKey, 'chatMetadata 中应存在持久化手机状态');
    env.chatMetadata[persistedKey].bounties.items['SP-BNT-COMMA-STR'] = {
      id: 'SP-BNT-COMMA-STR',
      workId: 'silver-palace',
      title: '千分位字符串赏金回归验证',
      difficulty: '进阶',
      issuer: '古科',
      description: '验证 normalizeBountyReward 解析逗号千分位字符串',
      reward: '1,350 盎司',
      status: 'active',
    };
    phone.reloadState();
    const moneyBeforeClaim = env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱;
    const claimRes = await phone.claimBountyReward('SP-BNT-COMMA-STR');
    assert.equal(claimRes.ok, true, '千分位字符串赏金委托应成功领奖');
    assert.equal(
      env.HOST.Mvu.getMvuData({ type: 'message', message_id: 0 }).stat_data.持有.金钱,
      moneyBeforeClaim + 1350,
      'R2-A-P2-3: normalizeBountyReward("1,350 盎司") 必须精确到账 +1350（严禁被逗号截断成 +1）',
    );

    // 6. R2-A-P2-2 & R2-A-P2-4: Desktop 860px height / .ks-p-wallet-scroll / desktop toast top:4px / portfolio nowrap / Settings zero 🔍
    const phoneCss = env.document.getElementById('ks-phone-style')?.textContent || '';
    assert.ok(/\.ks-p-device\s*\{[^}]*height\s*:\s*min\(860px/is.test(phoneCss), 'R2-A-P2-2: 桌面 .ks-p-device 高度上限应扩至 860px 确保钱包完整露出确认兑换');
    assert.ok(phoneCss.includes('.ks-p-wallet-scroll'), 'R2-A-P2-2: 应包含钱包专属紧凑排版样式 .ks-p-wallet-scroll');
    assert.ok(/@media\s*\(min-width\s*:\s*768px\)\s*\{[^}]*\.ks-p-toast\s*\{[^}]*top\s*:\s*4px/is.test(phoneCss), 'R2-A-P2-4: 桌面端 Toast 应锚定 top: 4px 避开子标题');

    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const portfolioNode = env.document.querySelector('[data-ks-wallet-portfolio="1"]');
    assert.ok(portfolioNode, '钱包页应渲染 [data-ks-wallet-portfolio="1"]');
    const fixedAssetSpan = portfolioNode.querySelectorAll('span').find(s => (s.textContent || '').includes('固定资产'));
    assert.ok(fixedAssetSpan && fixedAssetSpan.style.whiteSpace === 'nowrap', 'R2-A-P2-4: 「固定资产」片段必须设 whiteSpace: nowrap 防止 360px 断词为「固定资/产」');

    phone.switchApp('settings');
    await flushMicrotasks(4);
    const settingsText = env.document.body.textContent || '';
    assert.ok(settingsText.includes('≡ 预览当前启用的世界书摘要'), 'R2-A-P2-4: 设置页世界书预览按钮应使用单色符号「≡」');
    assert.equal(settingsText.includes('🔍'), false, 'R2-A-P2-4: 设置页严禁残存彩色放大镜 emoji 🔍');

    // 7. Positive control & chat_id_changed reset:
    //    (a) chat_id_changed resets Contacts filter back from 'all' -> 'world' & 'all' still filters unborn Lucie at Mushoku Ch4!
    //    (b) Unprefixed chapter title still receives '第 3 章 · ' prefix; '照常存在' retains Hugin!
    const mtCh4 = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 4,
        章节名: '旧塔迷踪',
        地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
        时间点: '甲龙历422年 · 冬 11:00',
        模式: '主线',
      },
      角色状态: {
        'MT-CHAR-SYLPHY-001': { 显示名: '菲兹学长', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      },
    });
    env.chatMetadata.chat_id = 'v034-r3-phone-mt';
    env.stContext.chatId = 'v034-r3-phone-mt';
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh4 }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-r3-phone-mt');
    await flushMicrotasks(4);

    phone.switchApp('home');
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-home-chapter-label="1"]')?.textContent, '第 4 章 · 旧塔迷踪', '无前缀章节名仍应自动补齐「第 4 章 · 」');

    phone.switchApp('contacts');
    await flushMicrotasks(4);
    assert.equal(
      env.document.querySelector('[data-ks-contact-tab].is-active')?.getAttribute('data-ks-contact-tab'),
      'world',
      'R2-A-P1-1: chat_id_changed 切聊后通讯录必须重置回默认「当前世界」(world)',
    );
    env.document.querySelector('[data-ks-contact-tab="all"]').click();
    await flushMicrotasks(2);
    assert.equal((env.document.body.textContent || '').includes('露西'), false, 'R2-A-P1-1: 通讯录「全部」页签在无职 Ch4 严禁泄露未出生露西');

    // Positive control: when 原著主角去留 marks '照常存在', Hugin IS retained!
    const spKeepHugin = structuredClone(spReplacedStat);
    spKeepHugin.世界线.已发生世界线变化.原著主角去留 = '海基（照常存在）';
    env.chatMetadata.chat_id = 'v034-r3-phone-sp-keep';
    env.stContext.chatId = 'v034-r3-phone-sp-keep';
    await env.HOST.Mvu.replaceMvuData({ stat_data: spKeepHugin }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-r3-phone-sp-keep');
    await flushMicrotasks(4);
    assert.equal(
      phone.getProactiveSettingsContacts().some(c => c.id === 'SP-CHAR-HUGIN-001'),
      true,
      '正对照：当原著主角去留标注「海基（照常存在）」时必须正常保留海基',
    );
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.4 Round 3 R3-A-P1-1 Shift-Left 永久回归): 通讯录全 4 世界防剧透脱敏（白银 Ch2 厄什栗/Ch3 解锁、无职 Ch4 菲兹/七星、终末地 Ch3 耶尔什旅人）、去作者元标注与卡片头部 flexWrap:nowrap', async () => {
  const spCh2 = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 25, 信任度: 30, 情欲度: 0, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spCh2) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v034-r3-p1-contacts-sp2' },
  });
  env.stContext.chatId = 'v034-r3-p1-contacts-sp2';
  // Inject verbatim frozen-worldbook spoiler faction string via Console Source 2 bridge!
  env.HOST.__KS_CONSOLE__ = {
    getParsedCharacters: () => ({
      'SP-CHAR-CINDERELLA-001': {
        id: 'SP-CHAR-CINDERELLA-001',
        name: '灰姑娘',
        displayName: '灰姑娘',
        faction: '数探事务所（前期公开身份）/ 砾区复仇者',
        abilities: [],
      },
    }),
  };

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    phone.open();

    // 1. Silver Palace Ch2: SP-CHAR-CINDERELLA-001 MUST display as 厄什栗 + 莫格街数探事务所 (ZERO 灰姑娘 / 前期公开身份 / 砾区复仇者 / duplicate ｜厄什栗)!
    phone.switchApp('contacts');
    await flushMicrotasks(4);

    const headers = env.document.querySelectorAll('[data-ks-contact-header="1"]');
    assert.ok(headers.length >= 2, `通讯录列表应渲染至少 2 张角色卡头部，实际：${headers.length}`);
    for (const hdr of headers) {
      assert.equal(hdr.style.flexWrap, 'nowrap', 'R3-A-P1-1: 所有通讯录卡片头部 [data-ks-contact-header="1"] 必须强制 flexWrap: nowrap');
      assert.equal(hdr.children[0]?.style.flexShrink, '0', 'R3-A-P1-1: 通讯录卡片头像必须设 flexShrink: 0 防止被挤压');
      assert.equal(hdr.children[1]?.style.minWidth, '0', 'R3-A-P1-1: 通讯录卡片右侧文字容器必须设 minWidth: 0 防止长副标顶掉整列');
      assert.equal(hdr.children[1]?.style.overflowWrap, 'anywhere', 'R3-A-P1-1: 通讯录卡片右侧文字容器必须设 overflowWrap: anywhere');
    }

    const cindCard = env.document.querySelector('[data-ks-contact-card="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindCard, '白银 Ch2 通讯录（当前世界）应展示 SP-CHAR-CINDERELLA-001 卡片');
    const cindCardText = cindCard.textContent || '';
    assert.ok(cindCardText.includes('厄什栗'), `R3-A-P1-1: 白银 Ch2 列表卡展示名必须脱敏为「厄什栗」，实际：${cindCardText}`);
    assert.ok(cindCardText.includes('莫格街数探事务所'), `R3-A-P1-1: 白银 Ch2 列表卡公开副标应为「莫格街数探事务所」，实际：${cindCardText}`);
    for (const leaked of ['灰姑娘', '前期公开身份', '砾区复仇者', '｜厄什栗', '| 厄什栗']) {
      assert.equal(cindCardText.includes(leaked), false, `R3-A-P1-1: 白银 Ch2 通讯录列表卡严禁泄露或重复「${leaked}」，实际：${cindCardText}`);
    }

    // Open inspect detail page for SP-CHAR-CINDERELLA-001 -> equally spoiler-safe & nowrap!
    const inspectBtn = cindCard.querySelectorAll('button').find(b => (b.textContent || '').includes('档案'));
    assert.ok(inspectBtn, '角色卡应包含「📄 档案」按钮');
    inspectBtn.click();
    await flushMicrotasks(2);
    const detailText = env.document.body.textContent || '';
    assert.ok(detailText.includes('档案 · 厄什栗'), `R3-A-P1-1: 详情页标题必须为「档案 · 厄什栗」，实际：${detailText}`);
    assert.ok(detailText.includes('莫格街数探事务所'), `R3-A-P1-1: 详情页阵营副标应为「莫格街数探事务所」，实际：${detailText}`);
    for (const leaked of ['灰姑娘', '前期公开身份', '砾区复仇者', '形态：厄什栗', '形态：灰姑娘']) {
      assert.equal(detailText.includes(leaked), false, `R3-A-P1-1: 白银 Ch2 详情页严禁泄露「${leaked}」，实际：${detailText}`);
    }

    // 2. Silver Palace Ch3: SP-CHAR-CINDERELLA-001 unlocks 「灰姑娘」, STILL stripping author meta-annotations!
    const spCh3 = structuredClone(spCh2);
    spCh3.世界.章节号 = 3;
    spCh3.世界.章节名 = '第二章 · 灰烬余温';
    env.chatMetadata.chat_id = 'v034-r3-p1-contacts-sp3';
    env.stContext.chatId = 'v034-r3-p1-contacts-sp3';
    await env.HOST.Mvu.replaceMvuData({ stat_data: spCh3 }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-r3-p1-contacts-sp3');
    await flushMicrotasks(4);
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const cindCh3Text = env.document.querySelector('[data-ks-contact-card="SP-CHAR-CINDERELLA-001"]')?.textContent || '';
    assert.ok(cindCh3Text.includes('灰姑娘'), `R3-A-P1-1: 白银 Ch3 应正常解锁真名「灰姑娘」，实际：${cindCh3Text}`);
    assert.equal(cindCh3Text.includes('前期公开身份'), false, `R3-A-P1-1: 解锁后仍严禁暴露作者元标注「前期公开身份」，实际：${cindCh3Text}`);

    // 3. Mushoku Tensei Ch4: Fitz (MT-CHAR-SYLPHY-001) & Silent Sevenstar (MT-CHAR-NANAHOSHI-001) spoiler-masked!
    const mtCh4 = makePhoneBaseStatData({
      世界: {
        作品ID: 'mushoku-tensei',
        大版本: '无职转生',
        小版本: '无职转生 / LN V01–V26',
        章节号: 4,
        章节名: '第四章 拉诺亚魔法大学篇',
        地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
        时间点: '甲龙历422年 · 冬 11:00',
        模式: '主线',
      },
      角色状态: {},
    });
    env.chatMetadata.chat_id = 'v034-r3-p1-contacts-mt4';
    env.stContext.chatId = 'v034-r3-p1-contacts-mt4';
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh4 }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-r3-p1-contacts-mt4');
    await flushMicrotasks(4);
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const sylText = env.document.querySelector('[data-ks-contact-card="MT-CHAR-SYLPHY-001"]')?.textContent || '';
    assert.ok(sylText.includes('菲兹学长'), `R3-A-P1-1: 无职 Ch4 通讯录必须将希露菲脱敏为「菲兹学长」，实际：${sylText}`);
    assert.equal(sylText.includes('希露菲'), false, `R3-A-P1-1: 无职 Ch4 严禁泄露真名「希露菲」，实际：${sylText}`);
    assert.equal(sylText.includes('｜菲兹学长'), false, `R3-A-P1-1: 无职 Ch4 严禁重复拼接「｜菲兹学长」，实际：${sylText}`);

    const nanaText = env.document.querySelector('[data-ks-contact-card="MT-CHAR-NANAHOSHI-001"]')?.textContent || '';
    assert.ok(nanaText.includes('塞伦特·塞文斯塔'), `R3-A-P1-1: 无职 Ch4 通讯录必须将七星脱敏为「塞伦特·塞文斯塔」，实际：${nanaText}`);
    assert.equal(nanaText.includes('七星静香'), false, `R3-A-P1-1: 无职 Ch4 严禁泄露真名「七星静香」，实际：${nanaText}`);

    // 4. Arknights: Endfield Ch3: Ardashir (EF-CHAR-ARDASHIR-001) masked as 「耶尔什旅人」!
    const efCh3 = makePhoneBaseStatData({
      世界: {
        作品ID: 'arknights-endfield',
        大版本: '明日方舟：终末地',
        小版本: '明日方舟：终末地 / 公测 1.0–1.7',
        章节号: 3,
        章节名: '第二章 · 武陵风云',
        地点: { id: 'EF-LOC-003', 显示名: '武陵' },
        时间点: '塔罗斯历 0152年 · 武陵 09:00',
        模式: '主线',
      },
      角色状态: {},
    });
    env.chatMetadata.chat_id = 'v034-r3-p1-contacts-ef3';
    env.stContext.chatId = 'v034-r3-p1-contacts-ef3';
    await env.HOST.Mvu.replaceMvuData({ stat_data: efCh3 }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v034-r3-p1-contacts-ef3');
    await flushMicrotasks(4);
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const ardText = env.document.querySelector('[data-ks-contact-card="EF-CHAR-ARDASHIR-001"]')?.textContent || '';
    assert.ok(ardText.includes('耶尔什旅人'), `R3-A-P1-1: 终末地 Ch3 通讯录必须将阿达希尔脱敏为「耶尔什旅人」，实际：${ardText}`);
    assert.equal(ardText.includes('阿达希尔'), false, `R3-A-P1-1: 终末地 Ch3 严禁泄露真名「阿达希尔」，实际：${ardText}`);
    assert.equal(ardText.includes('｜耶尔什旅人'), false, `R3-A-P1-1: 终末地 Ch3 严禁重复拼接「｜耶尔什旅人」，实际：${ardText}`);

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.5 Shift-Left 永久回归): 方案 2 零情欲锁残留、B2-08 单页/排序/双页苹果 Dock 去重 与 B2-10 四世界直白本币抽卡券单价及 [+1/+3/+10 枚] 反算与余额不足提示', async () => {
  // 1. Plan 2: ZERO desire-lock leftovers in 04_ks_phone.js source
  for (const banned of ['protectedDesire', 'desireProtected', '保护锁', '特殊角色情欲保护']) {
    assert.equal(PHONE_SOURCE.includes(banned), false, `方案 2: 04_ks_phone.js 源码严禁残存「${banned}」`);
  }

  // 2. B2-08 (Single-page / Sort mode / Dual-page Dock dedup) + B2-10 (4-world plain ticket price ref + [+1/+3/+10 枚] quick-buy!)
  const spStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    控制: { 自由模式: false, 跨作品启用: true, 特殊角色情欲保护: true },
    持有: { 金钱: 1500, 标准信用点: 0, 多币种: { stocks: 0, antique_coin: 0, cross_beacon: 10 }, 资产: {} },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 保护锁: true, 好感度: 30, 信任度: 30, 情欲度: 10, 已知信息: {} },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-phone-b2-08-10' },
  });
  env.stContext.chatId = 'v035-phone-b2-08-10';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    phone.open();
    await flushMicrotasks(4);

    // A. B2-08 Default Single-page: 4 non-Dock tiles in .ks-p-app-grid + 4 Dock tiles in .ks-p-dock = 8 unique, 0 intersection!
    const gridEl = env.document.querySelector('.ks-p-app-grid');
    const dockEl = env.document.querySelector('[data-ks-home-dock="1"]');
    assert.equal(gridEl?.getAttribute('data-ks-home-dock-deduped'), '1', 'B2-08: 默认单页模式必须标记 data-ks-home-dock-deduped="1"');
    assert.ok(dockEl, 'B2-08: 默认单页模式必须渲染底部 Dock [data-ks-home-dock="1"]');
    const gridTiles = gridEl.querySelectorAll('.ks-p-app-tile');
    const dockTiles = dockEl.querySelectorAll('.ks-p-app-tile');
    assert.equal(gridTiles.length, 4, `B2-08: 默认单页上方主网格必须恰好 4 格，实际：${gridTiles.length}`);
    assert.equal(dockTiles.length, 4, `B2-08: 默认单页底部 Dock 必须恰好 4 格，实际：${dockTiles.length}`);
    const gridLabels = gridTiles.map(t => t.textContent.trim());
    const dockLabels = dockTiles.map(t => t.textContent.trim());
    for (const dl of dockLabels) {
      assert.equal(gridLabels.includes(dl), false, `B2-08: 底栏 Dock 应用「${dl}」严禁在上方主网格重复渲染`);
    }
    assert.equal(new Set([...gridLabels, ...dockLabels]).size, 8, 'B2-08: 上 4 + 下 4 必须覆盖全部 8/8 应用');

    // Entering Sort mode: grid expands to ALL 8 apps & Dock hides (0 duplicate!)
    const sortBtn = env.document.querySelectorAll('[data-ks-home-toolbar="1"] button').find(b => (b.textContent || '').includes('排序'));
    assert.ok(sortBtn, '主屏工具栏应存在「排序」按钮');
    sortBtn.click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelectorAll('.ks-p-app-grid .ks-p-app-tile').length, 8, 'B2-08: 排序模式下主网格应展示全部 8 枚应用便于重排');
    assert.equal(env.document.querySelector('[data-ks-home-dock="1"]'), null, 'B2-08: 排序模式下应隐藏底部 Dock 避免重复');
    // Exit sort mode -> back to 4 + 4
    const doneSortBtn = env.document.querySelectorAll('[data-ks-home-toolbar="1"] button').find(b => (b.textContent || '').includes('完成') || (b.textContent || '').includes('排序'));
    doneSortBtn.click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelectorAll('.ks-p-app-grid .ks-p-app-tile').length, 4, '退出排序后必须恢复上 4 格主网格');
    assert.equal(env.document.querySelectorAll('[data-ks-home-dock="1"] .ks-p-app-tile').length, 4, '退出排序后必须恢复下 4 格 Dock');

    // Dual-page pagination mode: Page 0 & Page 1 have ZERO overlap with active Dock!
    phone.switchApp('wallpaper');
    await flushMicrotasks(2);
    const dualChk = env.document.querySelector('input[type="checkbox"]');
    dualChk.checked = true;
    dualChk.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    phone.switchApp('home');
    await flushMicrotasks(2);
    for (const pageIdx of [0, 1]) {
      phone.setDesktopPage(pageIdx);
      await flushMicrotasks(2);
      const pGrid = env.document.querySelectorAll('.ks-p-app-grid .ks-p-app-tile').map(t => t.textContent.trim());
      const pDock = env.document.querySelectorAll('[data-ks-home-dock="1"] .ks-p-app-tile').map(t => t.textContent.trim());
      for (const dl of pDock) {
        assert.equal(pGrid.includes(dl), false, `B2-08: 双页第 ${pageIdx + 1} 页底栏应用「${dl}」不得与主网格重复`);
      }
    }

    // B. B2-10: Silver Palace plain ticket price ref (500 盎司/枚) + [+1 枚] [+3 枚] [+10 枚] quick-buy + insufficient balance warning!
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const spRefText = env.document.querySelector('[data-ks-wallet-beacon-ref="1"]')?.textContent || '';
    assert.ok(spRefText.includes('500 盎司/枚') && spRefText.includes('1,000 ◈'), `B2-10: 白银钱包抽卡券参考价必须直白显示「500 盎司/枚（1,000 ◈）」，实际：${spRefText}`);

    const quickRow = env.document.querySelector('[data-ks-ticket-quick-row="1"]');
    assert.ok(quickRow, 'B2-10: 目标币种选中跨界信标时必须渲染 [data-ks-ticket-quick-row="1"]');
    const btn1 = env.document.querySelector('[data-ks-ticket-qty="1"]');
    const btn3 = env.document.querySelector('[data-ks-ticket-qty="3"]');
    const btn10 = env.document.querySelector('[data-ks-ticket-qty="10"]');
    assert.ok(btn1 && btn3 && btn10, 'B2-10: 必须渲染 [+1 枚] [+3 枚] [+10 枚] 三枚快捷按钮');

    btn1.click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-exchange-amount="1"]')?.value, '500', 'B2-10: 白银点击 [+1 枚] 必须精确反算为 500 盎司');
    assert.equal(env.document.querySelector('[data-ks-ticket-quick-warn="1"]'), null, '余额充足时不应展示不足警告');

    btn3.click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-exchange-amount="1"]')?.value, '1500', 'B2-10: 白银点击 [+3 枚] 必须精确反算为 1500 盎司');

    // Balance is 1,500 Oz (max 3 tickets) -> clicking [+10 枚] MUST NOT fail silently; shows max affordable count (3 枚)!
    btn10.click();
    await flushMicrotasks(2);
    const warnEl = env.document.querySelector('[data-ks-ticket-quick-warn="1"]');
    assert.ok(warnEl && warnEl.textContent.includes('当前余额最多可兑换 3 枚'), `B2-10: 余额不足点击 [+10 枚] 必须明确提示「当前余额最多可兑换 3 枚」，实际：${warnEl?.textContent}`);

    // C. B2-10 across all remaining 3 worlds (EIS / EF / MT) + Mushoku Silver reverse calc!
    const worldPriceFixtures = [
      {
        wid: 'eminence-in-shadow', name: '想要成为影之实力者！', money: 30000, multi: { cross_beacon: 10 },
        expectParts: ['20,000 索尼/枚', '1,000 ◈'],
      },
      {
        wid: 'arknights-endfield', name: '明日方舟：终末地', money: 2500, multi: { cross_beacon: 10 },
        expectParts: ['1,000 折金票/枚', '1,000 ◈'],
      },
      {
        wid: 'mushoku-tensei', name: '无职转生', money: 300, multi: { asura_silver: 4, cross_beacon: 10 },
        expectParts: ['200 阿斯拉铜币/枚', '2 阿斯拉银币/枚', '1,000 ◈'],
      },
    ];
    for (const fx of worldPriceFixtures) {
      const st = makePhoneBaseStatData({
        世界: { 作品ID: fx.wid, 大版本: fx.name, 章节号: 2, 章节名: '测试章', 地点: { id: 'LOC', 显示名: '测试地' }, 时间点: '第1年 09:00', 模式: '主线' },
        持有: { 金钱: fx.money, 标准信用点: 0, 多币种: fx.multi, 资产: {} },
      });
      const cid = `v035-b210-${fx.wid}`;
      env.chatMetadata.chat_id = cid;
      env.stContext.chatId = cid;
      await env.HOST.Mvu.replaceMvuData({ stat_data: st }, { type: 'message', message_id: 0 });
      env.stContext.eventSource.emit('chat_id_changed', cid);
      await flushMicrotasks(4);
      phone.switchApp('wallet');
      await flushMicrotasks(4);
      const refText = env.document.querySelector('[data-ks-wallet-beacon-ref="1"]')?.textContent || '';
      for (const part of fx.expectParts) {
        assert.ok(refText.includes(part), `B2-10 (${fx.wid}): 抽卡券参考价必须包含「${part}」，实际：${refText}`);
      }
    }

    // Mushoku Tensei active: switch from=asura_silver (balance 4), to=cross_beacon -> [+1 枚] = 2 Silver, [+3 枚] warns max 2 枚!
    const fromSel = env.document.querySelector('[data-ks-exchange-from="1"]');
    const toSel = env.document.querySelector('[data-ks-exchange-to="1"]');
    fromSel.value = 'asura_silver';
    fromSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    toSel.value = 'cross_beacon';
    toSel.dispatchEvent(new env.HOST.Event('change', { bubbles: true }));
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-ticket-qty="1"]').click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-exchange-amount="1"]')?.value, '2', 'B2-10: 无职选阿斯拉银币点击 [+1 枚] 必须精确反算为 2 银币');
    env.document.querySelector('[data-ks-ticket-qty="3"]').click();
    await flushMicrotasks(2);
    const mtWarn = env.document.querySelector('[data-ks-ticket-quick-warn="1"]')?.textContent || '';
    assert.ok(mtWarn.includes('当前余额最多可兑换 2 枚'), `B2-10: 无职 4 银币点击 [+3 枚] 必须提示最多可换 2 枚，实际：${mtWarn}`);

    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.5 Round 2 Shift-Left 回归): A-P1-02 空 stat_data 保留双子主角、#814 A-P2-02 高面额金币按枚直购 title 对齐 actualTickets 与 A-P2-03 区分目标 10 亿持有上限与源币余额不足', async () => {
  // 1. A-P1-02: Booting Phone with empty stat_data ({}) defaults to '存在且不顶替' -> BOTH 雾宁 & 海基 retained in Contacts!
  const envEmpty = createMockHost({
    initialMvuData: { stat_data: {} },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-r2-phone-empty' },
  });
  envEmpty.stContext.chatId = 'v035-r2-phone-empty';
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envEmpty);
    await flushMicrotasks(8);
    const phoneEmpty = envEmpty.HOST.__KS_PHONE__;
    phoneEmpty.open();
    phoneEmpty.switchApp('contacts');
    await flushMicrotasks(4);
    const contactsText = envEmpty.document.body.textContent || '';
    assert.ok(contactsText.includes('雾宁'), 'A-P1-02: 空 stat_data 下小手机通讯录必须正常保留雾宁');
    assert.ok(contactsText.includes('海基'), 'A-P1-02: 空 stat_data 下小手机通讯录默认共存不得误隐藏海基');
    assert.equal(envEmpty.document._innerHtmlWriteCount, 0);
  } finally {
    envEmpty.HOST.__KS_PHONE__?.destroy?.();
    envEmpty.cleanupAllTimers();
  }

  // 2. #814 A-P2-02 (asura_gold 1 coin = 5 tickets -> title matches actualTickets=5) & A-P2-03 (target 999,999,999 cap warning vs insufficient balance!)
  const mtCapStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'mushoku-tensei',
      大版本: '无职转生',
      小版本: '无职转生 / LN V01–V26',
      章节号: 4,
      章节名: '第四章 拉诺亚魔法大学篇',
      地点: { id: 'MT-LOC-004', 显示名: '拉诺亚魔法大学' },
      时间点: '甲龙历422年 · 冬 11:00',
      模式: '主线',
    },
    持有: {
      金钱: 50000,
      标准信用点: 0,
      多币种: { asura_gold: 10, asura_silver: 100, cross_beacon: 10 },
      资产: {},
    },
  });
  const envCap = createMockHost({
    initialMvuData: { stat_data: structuredClone(mtCapStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v035-r2-phone-cap' },
  });
  envCap.stContext.chatId = 'v035-r2-phone-cap';
  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', envCap);
    await flushMicrotasks(8);
    const phone = envCap.HOST.__KS_PHONE__;
    phone.open();
    phone.switchApp('wallet');
    await flushMicrotasks(4);

    // #814 A-P2-02: Select asura_gold -> cross_beacon (1 gold = 5,000 ◈ = 5 tickets) -> [+1 枚] title MUST say '5 枚' (NOT '兑换 1 枚')!
    const fromSel = envCap.document.querySelector('[data-ks-exchange-from="1"]');
    const toSel = envCap.document.querySelector('[data-ks-exchange-to="1"]');
    fromSel.value = 'asura_gold';
    fromSel.dispatchEvent(new envCap.HOST.Event('change', { bubbles: true }));
    toSel.value = 'cross_beacon';
    toSel.dispatchEvent(new envCap.HOST.Event('change', { bubbles: true }));
    await flushMicrotasks(2);

    const btn1Gold = envCap.document.querySelector('[data-ks-ticket-qty="1"]');
    assert.ok(btn1Gold, '应渲染 [+1 枚] 快捷按钮');
    const title1 = btn1Gold.getAttribute('title') || '';
    assert.ok(title1.includes('5 枚') && title1.includes('1 阿斯拉金币'), `#814 A-P2-02: 高面额阿斯拉金币 [+1 枚] title 必须写明真实预计到账 5 枚，实际：${title1}`);
    assert.equal(title1.includes('兑换 1 枚'), false, `#814 A-P2-02: 严禁误标「兑换 1 枚」，实际：${title1}`);

    // #814 A-P2-03 Case A: cross_beacon = 999,999,998 (targetRoom = 1) with abundant primary balance -> clicking [+3 枚] warns target cap (NOT '当前余额最多可兑换 0 枚')!
    const nearCap = structuredClone(mtCapStat);
    nearCap.持有.多币种.cross_beacon = 999999998;
    await envCap.HOST.Mvu.replaceMvuData({ stat_data: nearCap }, { type: 'message', message_id: 0 });
    envCap.chatMetadata.chat_id = 'v035-r2-phone-cap-near';
    envCap.stContext.chatId = 'v035-r2-phone-cap-near';
    envCap.stContext.eventSource.emit('chat_id_changed', 'v035-r2-phone-cap-near');
    await flushMicrotasks(4);
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const toSelNear = envCap.document.querySelector('[data-ks-exchange-to="1"]');
    toSelNear.value = 'cross_beacon';
    toSelNear.dispatchEvent(new envCap.HOST.Event('change', { bubbles: true }));
    await flushMicrotasks(2);

    envCap.document.querySelector('[data-ks-ticket-qty="3"]').click();
    await flushMicrotasks(2);
    const nearWarn = envCap.document.querySelector('[data-ks-ticket-quick-warn="1"]')?.textContent || '';
    assert.ok(nearWarn.includes('持有上限') && nearWarn.includes('最多还可再兑换 1 枚'), `#814 A-P2-03: 临近 999,999,999 上限时必须明确提示目标持有上限与还可再兑换 1 枚，实际：${nearWarn}`);
    assert.equal(nearWarn.includes('当前余额最多可兑换 0 枚'), false, '#814 A-P2-03: 严禁误报「当前余额最多可兑换 0 枚」');

    // #814 A-P2-03 Case B: cross_beacon = 999,999,999 (targetRoom = 0) -> clicking [+1 枚] warns '已达持有上限' (NOT '当前余额最多可兑换 0 枚')!
    const fullCap = structuredClone(mtCapStat);
    fullCap.持有.多币种.cross_beacon = 999999999;
    await envCap.HOST.Mvu.replaceMvuData({ stat_data: fullCap }, { type: 'message', message_id: 0 });
    envCap.chatMetadata.chat_id = 'v035-r2-phone-cap-full';
    envCap.stContext.chatId = 'v035-r2-phone-cap-full';
    envCap.stContext.eventSource.emit('chat_id_changed', 'v035-r2-phone-cap-full');
    await flushMicrotasks(4);
    phone.switchApp('wallet');
    await flushMicrotasks(4);
    const toSelFull = envCap.document.querySelector('[data-ks-exchange-to="1"]');
    toSelFull.value = 'cross_beacon';
    toSelFull.dispatchEvent(new envCap.HOST.Event('change', { bubbles: true }));
    await flushMicrotasks(2);

    envCap.document.querySelector('[data-ks-ticket-qty="1"]').click();
    await flushMicrotasks(2);
    const fullWarn = envCap.document.querySelector('[data-ks-ticket-quick-warn="1"]')?.textContent || '';
    assert.ok(fullWarn.includes('已达持有上限'), `#814 A-P2-03: 满上限 999,999,999 时必须提示「已达持有上限」，实际：${fullWarn}`);
    assert.equal(fullWarn.includes('当前余额最多可兑换 0 枚'), false, '#814 A-P2-03: 满上限时严禁误报「当前余额最多可兑换 0 枚」');

    assert.equal(envCap.document._innerHtmlWriteCount, 0);
  } finally {
    envCap.HOST.__KS_PHONE__?.destroy?.();
    envCap.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.6/v0.3.7 Shift-Left 永久回归): 通讯录/消息头像与档案大图/抽卡立绘分家 及白银 Ch2 严禁泄露灰姑娘高幕图', async () => {
  const spCh2 = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      'SP-CHAR-CINDERELLA-001': {
        显示名: '厄什栗',
        当前形态: '厄什栗',
        可用形态: ['厄什栗'],
        当前在场: true,
        好感度: 20,
        信任度: 25,
        情欲度: 0,
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(spCh2) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v036-phone-split' },
  });
  env.stContext.chatId = 'v036-phone-split';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    phone.open();

    const spP = KS_MEDIA_URLS['silver-palace'].portraits;
    const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
    const muninHdV = spP['hd-sp_munin-v.webp'];
    const ashleyHdV = spP['hd-sp_ashley-v.webp'];
    const cindHdV = spP['hd-sp_cinderella-v.webp'];
    const cindHdH = spW['hd-sp_cinderella-h.webp'];
    const cindAvt = spP['03-cinderella-ashley.webp'];

    // 1. Munin avatar vs portrait split
    const muninAvt = phone.resolveDualDomainAvatarUrl('SP-CHAR-MUNIN-001');
    const muninPrt = phone.resolveDualDomainPortraitUrl('SP-CHAR-MUNIN-001');
    assert.ok(muninAvt && muninPrt && muninAvt !== muninPrt, 'v0.3.7: 便携终端雾宁 avatarUrl 与 portraitUrl 必须分家');
    assert.equal(muninPrt, muninHdV, `雾宁立绘应指向 hd-sp_munin-v.webp，实际：${muninPrt}`);

    // 2. Ch2 Mainline spoiler lock on SP-CHAR-CINDERELLA-001: NEVER exposes Cinderella v/h/flame avatar across resolvers, contacts list, or detail portrait!
    const cindCh2Prt = phone.resolveDualDomainPortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const cindCh2Avt = phone.resolveDualDomainAvatarUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const cindCh2Wide = phone.resolveDualDomainWidePortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    assert.equal(cindCh2Prt, ashleyHdV, `白银 Ch2 小手机必须锁定蓝发厄什栗立绘 hd-sp_ashley-v.webp，实际：${cindCh2Prt}`);
    assert.equal(cindCh2Wide, spW['hd-sp_ashley-h.webp'], `白银 Ch2 小手机横版必须锁定厄什栗 hd-sp_ashley-h.webp，实际：${cindCh2Wide}`);
    assert.notEqual(cindCh2Prt, cindHdV, '白银 Ch2 小手机严禁返回灰姑娘竖版立绘');
    assert.notEqual(cindCh2Wide, cindHdH, '白银 Ch2 小手机严禁返回灰姑娘横版 CG');
    assert.notEqual(cindCh2Avt, cindAvt, '白银 Ch2 小手机严禁返回火焰灰姑娘头像');

    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const cindCard = env.document.querySelector('[data-ks-contact-card="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindCard, '通讯录应渲染 SP-CHAR-CINDERELLA-001');
    const inspectBtn = cindCard.querySelectorAll('button').find(b => (b.textContent || '').includes('档案'));
    inspectBtn.click();
    await flushMicrotasks(2);
    for (const img of env.document.querySelectorAll('#ks-phone-overlay img')) {
      const src = String(img.src || '');
      assert.notEqual(src, cindHdV, `Ch2 档案详情页严禁暴露灰姑娘竖版立绘，命中：${src}`);
      assert.notEqual(src, cindHdH, `Ch2 档案详情页严禁暴露灰姑娘横版 CG，命中：${src}`);
    }
    const detailStageImg = env.document.querySelector('[data-ks-contact-portrait] img');
    if (detailStageImg) {
      assert.equal(String(detailStageImg.src || ''), ashleyHdV, `Ch2 档案详情大图应展示蓝发厄什栗立绘，实际：${detailStageImg.src}`);
    }

    // 3. Ch3 unlock -> 灰姑娘 switches portrait to hd-sp_cinderella-v.webp, wide to hd-sp_cinderella-h.webp, AND avatar to 03-cinderella-ashley.webp!
    const spCh3 = structuredClone(spCh2);
    spCh3.世界.章节号 = 3;
    env.chatMetadata.chat_id = 'v037-phone-split-ch3';
    env.stContext.chatId = 'v037-phone-split-ch3';
    await env.HOST.Mvu.replaceMvuData({ stat_data: spCh3 }, { type: 'message', message_id: 0 });
    env.stContext.eventSource.emit('chat_id_changed', 'v037-phone-split-ch3');
    await flushMicrotasks(4);
    assert.equal(cindCh2Avt, ashleyHdV, `R2-P1-03: Ch2 掩码态厄什栗小头像应为 hd-sp_ashley-v.webp，实际：${cindCh2Avt}`);
    const cindCh3Prt = phone.resolveDualDomainPortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const cindCh3Wide = phone.resolveDualDomainWidePortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const cindCh3Avt = phone.resolveDualDomainAvatarUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    assert.equal(cindCh3Prt, cindHdV, 'Ch3 解锁后灰姑娘竖版立绘应切换至 hd-sp_cinderella-v.webp');
    assert.equal(cindCh3Wide, cindHdH, 'Ch3 解锁后灰姑娘横版立绘应切换至 hd-sp_cinderella-h.webp');
    assert.equal(cindCh3Avt, cindAvt, `R2-P1-03: Ch3 解锁后灰姑娘小头像应切为 03-cinderella-ashley.webp，实际：${cindCh3Avt}`);
    assert.notEqual(cindCh3Avt, cindCh3Prt, '灰姑娘形态下小头像与高清立绘必须分家');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.6 Round 2 Shift-Left 回归): R2-P1-01 Ch2 脏档强锁厄什栗与同局切自由/推 Ch3 解封、R2-P1-03 竖版小头像 fullbody 特写 与 #856 v036-A-P2-1 档案立绘环境光虚化与灯箱', async () => {
  // 1. R2-P1-01 dirty Ch2 save: even if MVU contains 当前形态:'灰姑娘' & 可用形态:['厄什栗','灰姑娘'], Phone Ch2 Mainline MUST clamp to 厄什栗 (ZERO Cinderella HD leak)!
  const dirtyCh2 = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    控制: { 自由模式: false, 跨作品启用: true },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      'SP-CHAR-CINDERELLA-001': {
        显示名: '厄什栗',
        当前形态: '灰姑娘',
        可用形态: ['厄什栗', '灰姑娘'],
        当前在场: true,
        好感度: 20,
        信任度: 25,
        情欲度: 0,
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { stat_data: structuredClone(dirtyCh2) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v036-r2-phone-dirty' },
  });
  env.stContext.chatId = 'v036-r2-phone-dirty';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    phone.open();

    const spP = KS_MEDIA_URLS['silver-palace'].portraits;
    const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
    const muninHdV = spP['hd-sp_munin-v.webp'];
    const muninHdH = spW['hd-sp_munin-h.webp'];
    const ashleyHdV = spP['hd-sp_ashley-v.webp'];
    const cindHdV = spP['hd-sp_cinderella-v.webp'];

    // Dirty Ch2 save MUST still clamp portrait & avatar to 厄什栗 (ZERO Cinderella leak!)
    const dirtyPrt = phone.resolveDualDomainPortraitUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    const dirtyAvt = phone.resolveDualDomainAvatarUrl('SP-CHAR-CINDERELLA-001', '灰姑娘');
    assert.equal(dirtyPrt, ashleyHdV, `R2-P1-01: Ch2 脏档小手机必须强锁蓝发厄什栗立绘 hd-sp_ashley-v.webp，实际：${dirtyPrt}`);
    assert.notEqual(dirtyPrt, cindHdV, 'R2-P1-01: Ch2 脏档小手机严禁泄露灰姑娘竖版立绘');
    assert.equal(dirtyAvt, ashleyHdV, `R2-P1-03: Ch2 厄什栗小头像应走 hd-sp_ashley-v.webp，实际：${dirtyAvt}`);

    // R2-P1-03: Ch2 Contacts card avatar carries data-ks-crop="fullbody" + data-ks-avatar-standing="1"
    phone.switchApp('contacts');
    await flushMicrotasks(4);
    const cindCard = env.document.querySelector('[data-ks-contact-card="SP-CHAR-CINDERELLA-001"]');
    assert.ok(cindCard, '通讯录应渲染 SP-CHAR-CINDERELLA-001');
    const cindAvtImg = cindCard.querySelector('img');
    assert.ok(cindAvtImg && String(cindAvtImg.src || '') === ashleyHdV, 'Ch2 通讯录厄什栗头像应加载 hd-sp_ashley-v.webp');
    assert.equal(cindAvtImg.getAttribute('data-ks-crop'), 'fullbody', 'R2-P1-03: 通讯录竖版小头像必须设 data-ks-crop="fullbody"');
    assert.equal(cindAvtImg.getAttribute('data-ks-avatar-standing'), '1', 'R2-P1-03: 通讯录竖版小头像必须设 data-ks-avatar-standing="1"');

    // #856 [v036-A-P2-1]: Layout A contact portrait stage CSS (ambient blur + feather mask) & click-to-lightbox closure!
    const phoneCss = env.document.getElementById('ks-phone-style')?.textContent || '';
    assert.ok(
      phoneCss.includes('--ks-contact-portrait-bg') && /blur\(18px\)/i.test(phoneCss) && /mask-image\s*:\s*linear-gradient/i.test(phoneCss),
      '#856 v036-A-P2-1: #ks-phone-style 必须包含档案立绘环境虚化 --ks-contact-portrait-bg (blur 18px) 与左右柔边 mask-image',
    );
    const muninCard = env.document.querySelector('[data-ks-contact-card="SP-CHAR-MUNIN-001"]');
    muninCard.querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    const stageEl = env.document.querySelector('[data-ks-contact-portrait]');
    assert.ok(stageEl, '#856 v036-A-P2-1: 雾宁档案详情页必须渲染立绘舞台 [data-ks-contact-portrait]');
    assert.ok(
      String(stageEl.style.getPropertyValue?.('--ks-contact-portrait-bg') || stageEl.style['--ks-contact-portrait-bg'] || '').includes(muninHdV),
      '#856 v036-A-P2-1: 档案立绘舞台必须写入 --ks-contact-portrait-bg 模糊底变量',
    );
    stageEl.click();
    await flushMicrotasks(2);
    const lightbox = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.ok(lightbox, '#856 v036-A-P2-1: 点击档案立绘舞台必须弹出灯箱 [data-ks-phone-lightbox="1"]');
    assert.equal(lightbox.getAttribute('role'), 'dialog');
    assert.equal(lightbox.getAttribute('aria-modal'), 'true');
    assert.equal(String(lightbox.querySelector('img')?.src || ''), muninHdH, 'v0.3.7 桌面端终端兜底灯箱首展应加载雾宁横版 CG');
    const toggleVertBtn = lightbox.querySelector('[data-ks-phone-lightbox-toggle="1"] [data-ks-lightbox-variant="vertical"]');
    assert.ok(toggleVertBtn, 'v0.3.7 终端内置兜底灯箱必须渲染「竖版立绘」切换胶囊');
    toggleVertBtn.click();
    await flushMicrotasks(2);
    assert.equal(
      String(env.document.querySelector('[data-ks-phone-lightbox="1"] img')?.src || ''),
      muninHdV,
      '点击「竖版立绘」后终端灯箱必须立即切换为雾宁竖版立绘',
    );

    // Switching app cleans up lightbox cleanly!
    phone.switchApp('home');
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-phone-lightbox="1"]'), null, '切出应用后灯箱必须自动销毁');

    // 2. R2-P1-01 Mid-chat unlock on frozen ['厄什栗'] -> toggle Free Mode AND advance to Ch3 both unlock ['厄什栗', '灰姑娘']!
    const frozenStat = structuredClone(dirtyCh2);
    frozenStat.角色状态['SP-CHAR-CINDERELLA-001'].当前形态 = '厄什栗';
    frozenStat.角色状态['SP-CHAR-CINDERELLA-001'].可用形态 = ['厄什栗'];
    await env.HOST.Mvu.replaceMvuData({ stat_data: frozenStat }, { type: 'message', message_id: 0 });
    const cCh2 = phone.getContacts().find(c => c.id === 'SP-CHAR-CINDERELLA-001');
    assert.equal(cCh2.forms.includes('灰姑娘'), false, 'Ch2 冻结态通讯录角色 forms 不得含灰姑娘');

    const freeUnlockStat = structuredClone(frozenStat);
    freeUnlockStat.控制.自由模式 = true;
    freeUnlockStat.世界.模式 = '自由模式';
    await env.HOST.Mvu.replaceMvuData({ stat_data: freeUnlockStat }, { type: 'message', message_id: 0 });
    const cFree = phone.getContacts().find(c => c.id === 'SP-CHAR-CINDERELLA-001');
    assert.ok(cFree.forms.includes('灰姑娘') && cFree.multiForm === true, `R2-P1-01: 同局切自由模式后小手机通讯录必须自动解封灰姑娘，实际：${JSON.stringify(cFree.forms)}`);

    const ch3UnlockStat = structuredClone(frozenStat);
    ch3UnlockStat.世界.章节号 = 3;
    await env.HOST.Mvu.replaceMvuData({ stat_data: ch3UnlockStat }, { type: 'message', message_id: 0 });
    const cCh3 = phone.getContacts().find(c => c.id === 'SP-CHAR-CINDERELLA-001');
    assert.ok(cCh3.forms.includes('灰姑娘') && cCh3.multiForm === true, `R2-P1-01: 同局推进至 Ch3 后小手机通讯录必须自动解封灰姑娘，实际：${JSON.stringify(cCh3.forms)}`);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.7 Shift-Left 永久回归): 双端横图防剧透透传(无职幼年希露菲/Ch4菲兹/白面具七星/影实表里双形态)与终端灯箱(Console 委托 + 内置兜底双图切换/手机首展竖版/单图隐藏切换条)', async () => {
  const spP = KS_MEDIA_URLS['silver-palace'].portraits;
  const spW = KS_MEDIA_URLS['silver-palace'].portraitsWide;
  const mtP = KS_MEDIA_URLS['mushoku-tensei'].portraits;
  const mtW = KS_MEDIA_URLS['mushoku-tensei'].portraitsWide;
  const eisW = KS_MEDIA_URLS['eminence-in-shadow'].portraitsWide;

  // 1. Mobile (390px) Phone fallback lightbox defaults to vertical, switches to wide; single-art (Rex) hides toggle bar; Console delegation passes wideUrl + verticalUrl!
  const spStat = makePhoneBaseStatData({
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      'SP-CHAR-REX-001': { 显示名: '雷可司', 当前在场: true, 好感度: 20, 信任度: 20, 情欲度: 0, 已知信息: {} },
    },
  });
  const env = createMockHost({
    innerWidth: 390,
    initialMvuData: { stat_data: structuredClone(spStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v037-phone-dual-lb' },
  });
  env.stContext.chatId = 'v037-phone-dual-lb';

  try {
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    assert.equal(typeof phone.resolveDualDomainWidePortraitUrl, 'function');
    assert.equal(typeof phone.getPreferredLightboxVariant, 'function');

    // Mobile (390px) preference -> vertical!
    assert.equal(phone.getPreferredLightboxVariant(spW['hd-sp_munin-h.webp'], spP['hd-sp_munin-v.webp']), 'vertical', '手机端(390px)首选变体必须为 vertical');
    phone.open();
    phone.switchApp('contacts');
    await flushMicrotasks(4);

    // Open Munin detail -> click portrait -> Phone fallback lightbox opens in 'vertical', toggles to 'wide'!
    const muninCard = env.document.querySelector('[data-ks-contact-card="SP-CHAR-MUNIN-001"]');
    muninCard.querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    let lb = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.ok(lb && lb.getAttribute('data-ks-lightbox-variant') === 'vertical', '手机端内置灯箱首展必须为 vertical');
    assert.equal(lb.querySelector('img')?.src, spP['hd-sp_munin-v.webp']);
    const wideTab = lb.querySelector('[data-ks-phone-lightbox-toggle="1"] [data-ks-lightbox-variant="wide"]');
    assert.ok(wideTab, '双图角色内置灯箱必须展示 [横版 CG] 胶囊');
    wideTab.click();
    await flushMicrotasks(2);
    lb = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.equal(lb.getAttribute('data-ks-lightbox-variant'), 'wide');
    assert.equal(lb.querySelector('img')?.src, spW['hd-sp_munin-h.webp'], '点击 [横版 CG] 必须立即切为雾宁横版 CG');

    // Console delegation check: desktop (1440px) delegates wideUrl + verticalUrl + preferredVariant='wide' to HOST.__KS_CONSOLE__.openImageLightbox!
    env.HOST.innerWidth = 1440;
    const delegatedCalls = [];
    env.HOST.__KS_CONSOLE__ = {
      openImageLightbox(payload) {
        delegatedCalls.push(payload);
        return { ok: true };
      },
    };
    phone.switchApp('home');
    phone.switchApp('contacts');
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-card="SP-CHAR-MUNIN-001"]').querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    assert.equal(delegatedCalls.length, 1, '存在 Console openImageLightbox 时小手机必须优先委托调用');
    assert.equal(delegatedCalls[0].wideUrl, spW['hd-sp_munin-h.webp']);
    assert.equal(delegatedCalls[0].verticalUrl, spP['hd-sp_munin-v.webp']);
    assert.equal(delegatedCalls[0].preferredVariant, 'wide', '桌面端(1440px)委托灯箱 preferredVariant 必须为 wide');
    delete env.HOST.__KS_CONSOLE__;

    // 2. Mushoku Tensei Ch1 vs Ch4 + single-art standing character (Rudeus & Ch1 Child Sylphy) hides Phone lightbox toggle bar + EIS dual-form spoiler guards!
    const mtCh1 = makePhoneBaseStatData({
      世界: { 作品ID: 'mushoku-tensei', 大版本: '无职转生', 小版本: '无职转生', 章节号: 1, 章节名: '第一章', 地点: { id: 'MT-LOC-001', 显示名: '布耶纳村' }, 时间点: '甲龙历407年', 模式: '主线' },
      控制: { 自由模式: false, 跨作品启用: true },
      角色状态: {
        'MT-CHAR-SYLPHY-001': { 显示名: '希露菲叶特', 当前形态: '婚后', 可用形态: ['幼年', '菲兹学长', '婚后'], 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
        'MT-CHAR-RUDEUS-001': { 显示名: '鲁迪乌斯', 当前形态: '幼年', 可用形态: ['幼年'], 当前在场: true, 好感度: 25, 信任度: 25, 情欲度: 0, 已知信息: {} },
      },
    });
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh1 }, { type: 'message', message_id: 0 });
    assert.equal(phone.resolveDualDomainPortraitUrl('MT-CHAR-SYLPHY-001', '婚后'), mtP['hd-mt_sylphiette-v.webp'], '无职 Ch1 小手机必须强锁绿发幼年高清竖图');
    assert.equal(phone.resolveDualDomainWidePortraitUrl('MT-CHAR-SYLPHY-001', '婚后'), mtW['hd-mt_sylphiette-h.webp'], '无职 Ch1 小手机幼年希露菲只能显示幼年横图（零白发泄漏）');
    assert.equal(phone.resolveDualDomainWidePortraitUrl('MT-CHAR-RUDEUS-001', '幼年'), '', '单图男角色鲁迪乌斯必须返回空横版');

    // Open single-art standing character (Rudeus) in Phone fallback lightbox -> NO [data-ks-phone-lightbox-toggle="1"] bar!
    phone.switchApp('home');
    phone.switchApp('contacts');
    await flushMicrotasks(2);
    const rudCard = env.document.querySelector('[data-ks-contact-card="MT-CHAR-RUDEUS-001"]');
    assert.ok(rudCard, '无职通讯录应渲染单图立绘角色 MT-CHAR-RUDEUS-001');
    rudCard.querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    const rudStage = env.document.querySelector('[data-ks-contact-portrait]');
    assert.ok(rudStage, '鲁迪乌斯(standing 单图)档案页应渲染 [data-ks-contact-portrait]');
    rudStage.click();
    await flushMicrotasks(2);
    const rudLb = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.ok(rudLb, '单图立绘角色鲁迪乌斯应能打开内置兜底灯箱');
    assert.equal(rudLb.querySelector('[data-ks-phone-lightbox-toggle="1"]'), null, '单图角色内置灯箱必须自动隐藏 [横版 CG]/[竖版立绘] 切换条');
    assert.equal(rudLb.querySelector('img')?.src, mtP['01a-rudeus-child.png']);
    rudLb.querySelector('[data-ks-action="close-phone-lightbox"]').click();

    const mtCh4 = structuredClone(mtCh1);
    mtCh4.世界.章节号 = 4;
    mtCh4.角色状态['MT-CHAR-NANAHOSHI-001'] = { 显示名: '七星静香', 当前形态: '摘面具', 可用形态: ['白面具', '摘面具'], 当前在场: true, 好感度: 10, 信任度: 15, 情欲度: 0, 已知信息: {} };
    await env.HOST.Mvu.replaceMvuData({ stat_data: mtCh4 }, { type: 'message', message_id: 0 });
    assert.equal(phone.resolveDualDomainWidePortraitUrl('MT-CHAR-SYLPHY-001', '婚后'), mtW['hd-mt_sylphiette_fitz-h.webp'], '无职 Ch4 小手机希露菲必须锁定菲兹学长横版（严禁泄露婚后）');
    assert.equal(phone.resolveDualDomainWidePortraitUrl('MT-CHAR-NANAHOSHI-001', '摘面具'), mtW['hd-mt_nanahoshi_masked-h.webp'], '无职 Ch4 小手机七星必须锁定白面具横版（严禁泄露摘面具）');

    const eisFree = makePhoneBaseStatData({
      世界: { 作品ID: 'eminence-in-shadow', 大版本: '影之实力者', 小版本: '影之实力者', 章节号: 5, 章节名: '自由', 地点: { id: 'EIS-LOC-001', 显示名: '米德加尔王都' }, 时间点: '王国历', 模式: '自由模式' },
      控制: { 自由模式: true, 跨作品启用: true },
      角色状态: {
        'EIS-CHAR-ROSE-001': { 显示名: '萝丝·奥里亚纳', 当前形态: '萝丝·奥里亚纳', 可用形态: ['萝丝·奥里亚纳', '编号666'], 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      },
    });
    await env.HOST.Mvu.replaceMvuData({ stat_data: eisFree }, { type: 'message', message_id: 0 });
    assert.equal(phone.resolveDualDomainWidePortraitUrl('EIS-CHAR-ROSE-001', '萝丝·奥里亚纳'), eisW['hd-eis_rose-h.webp']);
    assert.equal(phone.resolveDualDomainWidePortraitUrl('EIS-CHAR-ROSE-001', '编号666'), eisW['hd-eis_rose_666-h.webp']);

    // 3. Stage v0.3.8 (#953 组⑤ / #945): Fallback lightbox Escape closes ONLY lightbox first, second Escape closes phone overlay!
    const spEscStat = makePhoneBaseStatData({
      角色状态: {
        'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 30, 信任度: 30, 情欲度: 0, 已知信息: {} },
      },
    });
    await env.HOST.Mvu.replaceMvuData({ stat_data: spEscStat }, { type: 'message', message_id: 0 });
    phone.switchApp('home');
    phone.switchApp('contacts');
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-card="SP-CHAR-MUNIN-001"]').querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    assert.ok(env.document.querySelector('[data-ks-phone-lightbox="1"]'), '兜底灯箱必须已打开');
    assert.ok(env.document.getElementById('ks-phone-overlay'), '手机浮层必须已打开');

    // First Escape closes ONLY the fallback lightbox, keeping phone overlay open in contacts!
    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.querySelector('[data-ks-phone-lightbox="1"]')), false, 'v0.3.8 组⑤: 兜底灯箱打开时按 Escape 必须优先关闭灯箱');
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), true, 'v0.3.8 组⑤: 首次 Escape 仅关闭灯箱，严禁误关整机浮层');

    // Second Escape returns from contacts app to home desktop (keeping phone open)!
    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), true, 'v0.3.8 组⑤: 二次 Escape 从通讯录返回手机桌面');

    // Third Escape from home closes the phone overlay cleanly!
    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), false, 'v0.3.8 组⑤: 桌面态按 Escape 应正常关闭整机浮层');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.9 永久回归 · #1004 组①⑤⑥): Console↔Phone 安全模式双向同步 + Ch2 厄什栗防剧透隔离 + [⤢大图] 委托透传与独立兜底灯箱胶片条/面具/安全模式/3段Escape', async () => {
  const baseStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-爵区-莫格街-数探事务所' },
      时间点: '菲莉亚娜3年 · 秋 09:30',
      模式: '主线',
    },
    角色状态: {
      'SP-CHAR-CINDERELLA-001': {
        显示名: '厄什栗',
        当前形态: '厄什栗',
        可用形态: ['厄什栗', '灰姑娘'],
        当前在场: true,
        好感度: 40,
        信任度: 45,
        情欲度: 0,
        已知信息: {},
      },
      'EF-CHAR-ENDMIN-F-001': {
        显示名: '女管理员',
        当前在场: true,
        好感度: 55,
        信任度: 60,
        情欲度: 80,
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v039-phone-variants' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) }];

  // Mount lightweight Console stub to verify bidirectional Safe Mode sync & [⤢ 大图] delegation
  let stubConsoleSafe = false;
  const stubConsoleSafeSetCalls = [];
  const stubLightboxCalls = [];
  env.HOST.__KS_CONSOLE__ = {
    getSafeMode: () => stubConsoleSafe,
    setSafeMode: val => {
      stubConsoleSafe = Boolean(val);
      stubConsoleSafeSetCalls.push(stubConsoleSafe);
      return stubConsoleSafe;
    },
    openImageLightbox: opts => {
      stubLightboxCalls.push(opts);
      return { ok: true };
    },
  };

  try {
    env.document._innerHtmlWriteCount = 0;
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phone = env.HOST.__KS_PHONE__;
    assert.equal(phone.version, '0.4.5');
    phone.open();
    await flushMicrotasks(2);

    // 1. Group ⑤: Ch2 mainline Ashley catalog in Phone has ONLY sp_ashley_* (0 sp_cinderella_* leak!)
    const ashleyPhoneCat = phone.getSafeVariantCatalog('SP-CHAR-CINDERELLA-001', '灰姑娘', baseStat, { safeMode: false });
    assert.equal(ashleyPhoneCat.some(v => v.id.startsWith('sp_cinderella')), false, '组⑤: 白银 Ch2 主线通讯录严禁向厄什栗泄露灰姑娘形态变体');

    // 2. Group ①: Console -> Phone Safe Mode sync drops locked unsafe variant immediately!
    phone.selectContactVariant('EF-CHAR-ENDMIN-F-001', '', 'ef_endministrator_f_s2_unmasked');
    assert.equal(phone.resolveActiveContactVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_s2_unmasked');

    stubConsoleSafe = true;
    env.HOST.dispatchEvent(new env.HOST.CustomEvent('ks:safe-mode-changed', {
      detail: { enabled: true, safeMode: true, source: 'console' },
    }));
    await flushMicrotasks(2);
    assert.equal(phone.getSafeMode(), true, '组①: Console 开启老板键必须实时同步到 Phone');
    assert.equal(env.document.getElementById('ks-phone-overlay')?.getAttribute('data-ks-safe-mode'), 'true');
    assert.equal(
      phone.resolveActiveContactVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.safe,
      true,
      '组①: Console 开启老板键后 Phone 已锁定的私密图必须秒退 SFW',
    );

    // Phone -> Console Safe Mode sync
    phone.setSafeMode(false);
    await flushMicrotasks(2);
    assert.equal(phone.getSafeMode(), false);
    assert.equal(stubConsoleSafe, false, '组①: Phone 关闭老板键必须双向同步至 Console');
    assert.equal(stubConsoleSafeSetCalls.at(-1), false);
    assert.equal(
      env.HOST.localStorage.getItem('kinder-surprise:safe-mode:v1'),
      'false',
      '组①/B-P2-1: localStorage[\'kinder-surprise:safe-mode:v1\'] 必须统一写入 \'false\'',
    );

    // 3. Group ⑥a: Contacts [⤢ 大图] delegates full multi-variant payload to HOST.__KS_CONSOLE__.openImageLightbox
    phone.switchApp('contacts');
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-card="EF-CHAR-ENDMIN-F-001"]').querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);

    assert.equal(stubLightboxCalls.length, 1, '组⑥: 存在 Console 时点通讯录立绘应委托 HOST.__KS_CONSOLE__.openImageLightbox');
    const delegated = stubLightboxCalls[0];
    assert.equal(delegated.charId, 'EF-CHAR-ENDMIN-F-001');
    assert.equal(delegated.catalog?.length, 20, '组⑥: 委托灯箱应透传完整 20 条女管理员目录');
    assert.equal(typeof delegated.onSelectVariant, 'function', '组⑥: 委托灯箱必须透传 onSelectVariant 反向同步回调');
    delegated.onSelectVariant('ef_endministrator_f_alt');
    assert.equal(phone.resolveActiveContactVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.id, 'ef_endministrator_f_alt');

    // 4. Group ⑥b: Standalone Fallback Phone Lightbox (NO Console) -> Filmstrip + Mask + Safe Mode + 3-step Escape!
    delete env.HOST.__KS_CONSOLE__;
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    const lb1 = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.ok(lb1, '组⑥: 无 Console 时应打开独立兜底灯箱');
    const strip = lb1.querySelector('[data-ks-phone-lightbox-filmstrip="1"]');
    assert.ok(strip, '组⑥: 独立兜底灯箱必须渲染底部缩略图胶片条');
    const thumbs = strip.querySelectorAll('.ks-p-lightbox-thumb');
    assert.equal(thumbs.length, 20, '组⑥: 独立兜底灯箱非安全模式下应展示 20 张缩略图');
    for (const im of strip.querySelectorAll('img')) {
      assert.equal(im.getAttribute('loading'), 'lazy', '组⑥: 独立灯箱缩略图必须 loading="lazy"');
      assert.equal(im.getAttribute('decoding'), 'async', '组⑥: 独立灯箱缩略图必须 decoding="async"');
    }

    // Select unsafe s2 thumb -> toggle mask -> toggles precisely to s2_masked!
    lb1.querySelector('[data-ks-lightbox-thumb-id="ef_endministrator_f_s2_unmasked"]').click();
    await flushMicrotasks(2);
    assert.equal(env.document.querySelector('[data-ks-phone-lightbox="1"]')?.dataset?.ksVariantId, 'ef_endministrator_f_s2_unmasked');
    env.document.querySelector('[data-ks-action="toggle-phone-lightbox-mask"]').click();
    await flushMicrotasks(2);
    const lbMasked = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.equal(lbMasked?.dataset?.ksVariantId, 'ef_endministrator_f_s2_masked', '组⑥: 独立灯箱面具按钮必须精准互切至 ef_endministrator_f_s2_masked');
    assert.equal(lbMasked.querySelector('[data-ks-action="toggle-phone-lightbox-mask"]')?.getAttribute('aria-pressed'), 'true');

    // Toggle Boss Key inside standalone fallback lightbox -> shrinks filmstrip to 13 SFW thumbs & rolls back from s2_masked!
    lbMasked.querySelector('[data-ks-action="toggle-phone-safe-mode"]').click();
    await flushMicrotasks(2);
    const lbSafe = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.equal(phone.getSafeMode(), true);
    assert.equal(lbSafe?.dataset?.ksSafeMode, 'true');
    assert.equal(lbSafe.querySelectorAll('.ks-p-lightbox-thumb').length, 13, '组⑥: 独立灯箱开老板键后缩略图胶片条必须实时缩减为 13 张 SFW');
    assert.equal(lbSafe.querySelectorAll('.ks-p-lightbox-thumb[data-ks-safe="false"]').length, 0);
    assert.equal(phone.resolveActiveContactVariant('EF-CHAR-ENDMIN-F-001')?.activeVariant?.safe, true);

    // 3-step Escape cascade still 100% preserved!
    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.querySelector('[data-ks-phone-lightbox="1"]')), false, 'Escape 1 必须优先仅关兜底灯箱');
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), true, 'Escape 1 严禁误关手机浮层');

    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), true, 'Escape 2 从通讯录退回主桌面');

    env.document.dispatchEvent(new env.HOST.Event('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushMicrotasks(2);
    assert.equal(Boolean(env.document.getElementById('ks-phone-overlay')), false, 'Escape 3 关闭手机浮层');
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.cleanupAllTimers();
  }
});

test('04_ks_phone.js (Stage v0.3.9 Round 2 永久回归 · #1022 真Console+真Phone联调): A-P1-01恢复自动防假锁 + A-P1-02三处桥接与对象载荷 + B-P2-1/2统一存储与同文档零双绑 + A-P1-2/A-P2-2/B-P2-3竖屏与双角标', async () => {
  const baseStat = makePhoneBaseStatData({
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-爵区-莫格街-数探事务所' },
      时间点: '菲莉亚娜3年 · 秋 09:30',
      模式: '主线',
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        当前形态: '常态',
        当前在场: true,
        好感度: 50,
        信任度: 55,
        情欲度: 10,
        已知信息: {},
      },
      'EF-CHAR-ENDMIN-F-001': {
        显示名: '女管理员',
        当前在场: true,
        好感度: 55,
        信任度: 60,
        情欲度: 10,
        已知信息: {},
      },
    },
  });

  const env = createMockHost({
    initialMvuData: { initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) },
    chatMetadata: { world_info: 'KinderSurprise', chat_id: 'v039-r2-cross-script-sync' },
  });
  env.chat[0].variables = [{ initialized_lorebooks: ['KinderSurprise'], stat_data: structuredClone(baseStat) }];

  try {
    env.document._innerHtmlWriteCount = 0;

    // 1. Boot REAL 02_ks_console.js first and lock Munin to sp_munin_alt BEFORE Phone boots (A-P1-02 cold sync!)
    await runScriptInMockHost('src/scripts/02_ks_console.js', env);
    await flushMicrotasks(8);
    const consoleApi = env.HOST.__KS_CONSOLE__;
    assert.ok(consoleApi, '真实 02_ks_console.js 必须挂载 HOST.__KS_CONSOLE__');
    const preLock = consoleApi.selectCharacterVariant('SP-CHAR-MUNIN-001', 'sp_munin_alt');
    assert.equal(preLock.ok, true);

    // Boot REAL 04_ks_phone.js in the SAME host!
    await runScriptInMockHost('src/scripts/04_ks_phone.js', env);
    await flushMicrotasks(8);
    const phoneApi = env.HOST.__KS_PHONE__;
    assert.ok(phoneApi, '真实 04_ks_phone.js 必须挂载 HOST.__KS_PHONE__');

    // A-P1-02 Bridge #3: Cold-start read via cb.resolveCharacterActiveVariant inherits Console manual lock!
    const coldMunin = phoneApi.resolveActiveContactVariant('SP-CHAR-MUNIN-001');
    assert.equal(coldMunin?.activeVariant?.id, 'sp_munin_alt', 'A-P1-02: Phone 冷启动必须通过 cb.resolveCharacterActiveVariant 继承 Console 手动锁 sp_munin_alt');
    assert.equal(coldMunin?.isManual, true);

    // A-P1-02 Bridge #1 & #2: selectContactVariant accepts OBJECT { id } (0 "[object Object]") & writes Console via cb.selectCharacterVariant!
    const objWrite = phoneApi.selectContactVariant('SP-CHAR-MUNIN-001', '', { id: 'sp_munin_mood_winter' });
    assert.equal(objWrite?.ok, true, 'A-P1-02: selectContactVariant 必须兼容对象 { id } 入参');
    assert.equal(objWrite?.variantId, 'sp_munin_mood_winter');
    assert.equal(
      consoleApi.resolveCharacterActiveVariant('SP-CHAR-MUNIN-001', null, '常态')?.activeVariant?.id,
      'sp_munin_mood_winter',
      'A-P1-02: Phone 切换变体必须直接通过 cb.selectCharacterVariant 同步至 Console',
    );

    // Delegated Console Lightbox from Phone Contacts: clean title (0 "· 立绘") + clicking thumb fires onSelectVariant(variantObj) back to Phone!
    phoneApi.open();
    phoneApi.switchApp('contacts');
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-card="SP-CHAR-MUNIN-001"]').querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    const realLb = env.document.getElementById('ks-lightbox-overlay');
    assert.ok(realLb, '真实 Console 灯箱必须由 Phone 委托打开');
    const realLbTitle = realLb.querySelector('.ks-lightbox-title')?.textContent || '';
    assert.equal(realLbTitle.includes('· 立绘'), false, `A-P2-2: Phone 委托 Console 灯箱标题不得含「· 立绘」叠词，实际：${realLbTitle}`);
    const thumbBtns = realLb.querySelectorAll('[data-ks-lightbox-thumb="1"]');
    assert.ok(thumbBtns.length >= 2);
    thumbBtns[1].click();
    await flushMicrotasks(2);
    const consoleAfterLb = consoleApi.resolveCharacterActiveVariant('SP-CHAR-MUNIN-001', null, '常态')?.activeVariant?.id;
    const phoneAfterLb = phoneApi.resolveActiveContactVariant('SP-CHAR-MUNIN-001')?.activeVariant?.id;
    assert.equal(phoneAfterLb, consoleAfterLb, 'A-P1-02: 委托灯箱点击缩略图传入对象后 Console 与 Phone 必须精准一致同步');
    consoleApi.closeLightbox();

    // 2. A-P1-01: Console resetCharacterVariantAuto clears Phone lock cleanly (ZERO false lock on 'default'!) -> desire=80 advances BOTH to sp_munin_s2!
    consoleApi.resetCharacterVariantAuto('SP-CHAR-MUNIN-001');
    await flushMicrotasks(2);
    assert.equal(phoneApi.resolveActiveContactVariant('SP-CHAR-MUNIN-001')?.isManual, false, 'A-P1-01: Console 恢复自动广播后 Phone 必须彻底清除本地锁而非假锁 default');

    const hotStat = structuredClone(baseStat);
    hotStat.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 80;
    await env.HOST.Mvu.replaceMvuData({ stat_data: hotStat }, { type: 'message', message_id: 0 });
    await flushMicrotasks(2);
    assert.equal(consoleApi.resolveCharacterActiveVariant('SP-CHAR-MUNIN-001', null, '常态')?.activeVariant?.id, 'sp_munin_s2', 'A-P1-01: 雾宁情欲升至 80 后 Console 应自动切至 sp_munin_s2');
    assert.equal(phoneApi.resolveActiveContactVariant('SP-CHAR-MUNIN-001')?.activeVariant?.id, 'sp_munin_s2', 'A-P1-01: 雾宁情欲升至 80 后 Phone 应同步自动切至 sp_munin_s2（无假锁拦截）');

    // 3. B-P2-1 & B-P2-2: Unified 'true'/'false' storage, ZERO redundant localStorage write on fromExternal, ZERO duplicate same-doc event dispatch!
    let lsWrites = 0;
    const origSetItem = env.HOST.localStorage.setItem.bind(env.HOST.localStorage);
    env.HOST.localStorage.setItem = (k, v) => {
      if (k === 'kinder-surprise:safe-mode:v1') lsWrites += 1;
      return origSetItem(k, v);
    };
    const safeDispatches = [];
    env.HOST.addEventListener('ks:safe-mode-changed', ev => safeDispatches.push(ev.detail));

    phoneApi.setSafeMode(true);
    assert.equal(env.HOST.localStorage.getItem('kinder-surprise:safe-mode:v1'), 'true', 'B-P2-1: Phone 老板键开启必须统一写入 \'true\'');
    assert.equal(consoleApi.getSafeMode(), true);
    phoneApi.setSafeMode(false);
    assert.equal(env.HOST.localStorage.getItem('kinder-surprise:safe-mode:v1'), 'false', 'B-P2-1: Phone 老板键关闭必须统一写入 \'false\'');

    // fromExternal: true MUST write localStorage 0 times!
    lsWrites = 0;
    phoneApi.setSafeMode(true, { fromExternal: true });
    assert.equal(lsWrites, 0, 'B-P2-1: Phone 处理外部安全模式事件 (fromExternal:true) 严禁冗余写盘 localStorage');
    phoneApi.setSafeMode(false, { fromExternal: true });
    assert.equal(lsWrites, 0);

    // Same-document (DOC === HOST.document) Phone dispatch fires ONCE on HOST (zero duplicate DOC dispatch)!
    consoleApi.destroy();
    const docSafeDispatches = [];
    env.document.addEventListener('ks:safe-mode-changed', ev => docSafeDispatches.push(ev.detail));
    safeDispatches.length = 0;
    phoneApi.setSafeMode(true);
    const phoneOnlyDispatches = safeDispatches.filter(d => d?.source === 'phone');
    assert.equal(phoneOnlyDispatches.length, 1, `B-P2-2: 同文档下 Phone 自身派发 ks:safe-mode-changed 必须严格仅触发 1 次，实际 ${phoneOnlyDispatches.length} 次`);
    assert.equal(docSafeDispatches.filter(d => d?.source === 'phone').length, 0, 'B-P2-2: DOC === HOST.document 时 Phone 严禁向 DOC 重复双发');
    phoneApi.setSafeMode(false);

    // 4. A-P1-2 / A-P2-2 / B-P2-3: Standalone fallback lightbox on 390x844 -> vertical default, short labels, >=4 dual badges!
    env.HOST.innerWidth = 390;
    env.HOST.innerHeight = 844;
    phoneApi.switchApp('home');
    phoneApi.switchApp('contacts');
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-card="EF-CHAR-ENDMIN-F-001"]').querySelectorAll('button').find(b => (b.textContent || '').includes('档案')).click();
    await flushMicrotasks(2);
    env.document.querySelector('[data-ks-contact-portrait]').click();
    await flushMicrotasks(2);
    const fbLb = env.document.querySelector('[data-ks-phone-lightbox="1"]');
    assert.ok(fbLb);
    assert.equal(fbLb.dataset.ksLightboxVariant, 'vertical', 'A-P2-2: 390x844 独立兜底灯箱应默认落 vertical（竖版立绘）');
    for (const lblEl of fbLb.querySelectorAll('.ks-p-lightbox-thumb-label')) {
      assert.equal(/^(?:女管理员|管理员)[·\-]/.test(lblEl.textContent || ''), false, `A-P1-2: 独立灯箱缩略图标签不得残留角色名前缀：${lblEl.textContent}`);
    }
    const fbDual = Array.from(fbLb.querySelectorAll('.ks-p-lightbox-thumb-badges')).filter(
      b => b.querySelector('.is-intimate') && b.querySelector('.is-masked'),
    );
    assert.ok(fbDual.length >= 4, `B-P2-3: 独立灯箱女管理员应有 >=4 张 [私密]+[面具] 双角标并列，实际：${fbDual.length}`);
    assert.equal(env.document._innerHtmlWriteCount, 0);
  } finally {
    env.HOST.__KS_PHONE__?.destroy?.();
    env.HOST.__KS_CONSOLE__?.destroy?.();
    env.cleanupAllTimers();
  }
});
