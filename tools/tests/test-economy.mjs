import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KS_ECONOMY_BENCHMARK,
  KS_ECONOMY_MAX_BALANCE,
  normalizeDecimalCredit,
  formatCreditDisplay,
  formatCurrencyAmount,
  listAllCurrencies,
  getCurrencyRate,
  convertToCredits,
  computePortfolioCredits,
  previewCurrencyExchange,
  computeExchangeQuote,
  computeLegacyCreditCashout,
  parseGameTimeDays,
  computeDueAssetIncome,
} from '../../src/scripts/shared/economy-helper.js';
import {
  KS_REGISTRY,
  getCompiledRegistrySnapshot,
} from '../../src/registry/index.mjs';
import { validateEconomySchema } from '../validate.mjs';

test('economy-helper.js: 标准信用点(◈)精确小数规整、去尾零格式化与 4 世界经济契约门禁', () => {
  assert.equal(KS_ECONOMY_BENCHMARK.id, 'standard_credit');
  assert.equal(KS_ECONOMY_BENCHMARK.symbol, '◈');
  assert.equal(KS_ECONOMY_BENCHMARK.allowDecimal, true);
  assert.equal(KS_ECONOMY_BENCHMARK.maxDecimals, 4);
  assert.equal(KS_ECONOMY_BENCHMARK.crossBeaconCredits, 1000);

  // Float noise elimination & trailing-zero stripping
  assert.equal(normalizeDecimalCredit(0.1 + 0.2), 0.3, '0.1 + 0.2 必须精确规整为 0.3（零浮点噪点）');
  assert.equal(formatCreditDisplay(0.1 + 0.2), '0.3');
  assert.equal(formatCreditDisplay(0.75), '0.75');
  assert.equal(formatCreditDisplay(12.5), '12.5');
  assert.equal(formatCreditDisplay(2.0), '2');
  assert.equal(formatCreditDisplay(0.05), '0.05');
  assert.equal(formatCreditDisplay(0.123456), '0.1235', '最多保留 4 位有效小数');
  assert.equal(formatCreditDisplay(-10), '0', '负数应安全规整为 0');
  assert.equal(formatCreditDisplay(''), '0');
  assert.equal(formatCreditDisplay(null), '0');

  assert.equal(
    formatCurrencyAmount(12.5, { id: 'standard_credit', name: '标准信用点', symbol: '◈', allowDecimal: true }, { withSymbol: true }),
    '12.5 ◈',
  );
  assert.equal(
    formatCurrencyAmount(30000, { id: 'primary', name: '索尼', symbol: 'Z', allowDecimal: false }, { useGrouping: true, withName: true }),
    '30,000 索尼',
  );

  // Full 4-world economy contract check
  const snapshot = getCompiledRegistrySnapshot();
  const ecoGate = validateEconomySchema(snapshot);
  assert.deepEqual(ecoGate.errors, [], `validateEconomySchema 必须 0 报错：${ecoGate.errors.join('; ')}`);

  // Verify 4-world primary rates & defaultMoney anchors
  const expectedPrimary = [
    ['silver-palace', '盎司', 2, 1500, 3000],
    ['eminence-in-shadow', '索尼', 0.05, 30000, 1500],
    ['arknights-endfield', '折金票', 1, 1500, 1500],
    ['mushoku-tensei', '阿斯拉铜币', 5, 300, 1500],
  ];
  for (const [wid, expectedName, expectedRate, expectedDefMoney, expectedCredits] of expectedPrimary) {
    const world = KS_REGISTRY.worlds[wid];
    assert.ok(world, `缺少世界 ${wid}`);
    assert.equal(world.currency.primaryName, expectedName, `${wid} 主币名称应为 ${expectedName}`);
    assert.equal(getCurrencyRate('primary', world, KS_REGISTRY), expectedRate, `${wid} 主币汇率应为 ${expectedRate} ◈`);
    assert.equal(world.defaultMoney, expectedDefMoney, `${wid} 默认初始资金应为 ${expectedDefMoney}`);
    assert.equal(convertToCredits(expectedDefMoney, 'primary', world, KS_REGISTRY), expectedCredits, `${wid} 初始资金必须精确折合 ${expectedCredits} ◈`);
  }

  // listAllCurrencies dedupes all 4 worlds + standard_credit + cross_beacon
  const allCurs = listAllCurrencies(KS_REGISTRY, 'mushoku-tensei');
  assert.ok(allCurs.length >= 18, `全币种名录应包含 4 世界全部币种 + 信用点 + 信标，实际 ${allCurs.length}`);
  assert.equal(new Set(allCurs.map(c => c.id)).size, allCurs.length, '全币种名录 ID 必须严格唯一');
  assert.ok(allCurs.some(c => c.id === 'standard_credit' && c.allowDecimal === true));
  assert.ok(allCurs.some(c => c.id === 'cross_beacon' && c.creditRate === 1000));
});

test('economy-helper.js: 无职转生整数十进制互换（阿斯拉铜币/大铜币/银币/金币/米里斯金币，零吞余数）', () => {
  const mtWorld = KS_REGISTRY.worlds['mushoku-tensei'];

  // Verify Mushoku decimal rates
  assert.equal(getCurrencyRate('primary', mtWorld, KS_REGISTRY), 5);
  assert.equal(getCurrencyRate('asura_large_copper', mtWorld, KS_REGISTRY), 50);
  assert.equal(getCurrencyRate('asura_silver', mtWorld, KS_REGISTRY), 500);
  assert.equal(getCurrencyRate('asura_gold', mtWorld, KS_REGISTRY), 5000);
  assert.equal(getCurrencyRate('millis_gold', mtWorld, KS_REGISTRY), 250);
  assert.equal(getCurrencyRate('mana_crystal', mtWorld, KS_REGISTRY), 1000);

  // 250 铜币 -> 2 银币: actualDebit = 200, remainderInput = 50, changeCredits = 0!
  const copperToSilver = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'asura_silver',
    inputAmount: 250,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
    availableBalance: 300,
  });
  assert.equal(copperToSilver.ok, true);
  assert.equal(copperToSilver.outputAmount, 2, '250 铜币应精确兑换 2 枚阿斯拉银币');
  assert.equal(copperToSilver.actualDebit, 200, '实扣应为精确 200 铜币（严禁多扣）');
  assert.equal(copperToSilver.remainderInput, 50, '余留 50 铜币必须原样退回钱包（零吞零头）');
  assert.equal(copperToSilver.changeCredits, 0);
  assert.equal(copperToSilver.isCrossWorld, false);

  // 1 阿斯拉金币 -> 10 阿斯拉银币 -> 20 米里斯金币 -> 100 大铜币 -> 1000 铜币
  const goldToSilver = previewCurrencyExchange({
    fromCurrencyId: 'asura_gold',
    toCurrencyId: 'asura_silver',
    inputAmount: 1,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(goldToSilver.ok, true);
  assert.equal(goldToSilver.outputAmount, 10);
  assert.equal(goldToSilver.actualDebit, 1);

  const goldToMillis = previewCurrencyExchange({
    fromCurrencyId: 'asura_gold',
    toCurrencyId: 'millis_gold',
    inputAmount: 1,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(goldToMillis.ok, true);
  assert.equal(goldToMillis.outputAmount, 20);

  const largeCopperToCopper = previewCurrencyExchange({
    fromCurrencyId: 'asura_large_copper',
    toCurrencyId: 'primary',
    inputAmount: 3,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(largeCopperToCopper.ok, true);
  assert.equal(largeCopperToCopper.outputAmount, 30);

  // Insufficient input for 1 unit (e.g. 99 copper -> silver) must cleanly fail with guidance
  const tooSmall = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'asura_silver',
    inputAmount: 99,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(tooSmall.ok, false);
  assert.ok(tooSmall.error.includes('100'), `不足 1 银币应提示至少需要 100 铜币，实际：${tooSmall.error}`);
});

test('economy-helper.js: 跨世界双跳换汇、零吞零头返 ◈ 与总身家 computePortfolioCredits', () => {
  const eisWorld = KS_REGISTRY.worlds['eminence-in-shadow'];
  const spWorld = KS_REGISTRY.worlds['silver-palace'];

  // 15 索尼 -> 0.75 ◈ & 250 索尼 -> 12.5 ◈ (exact BigInt decimal math!)
  const z15 = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'standard_credit',
    inputAmount: 15,
    worldCfg: eisWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(z15.ok, true);
  assert.equal(z15.actualDebit, 15);
  assert.equal(z15.outputAmount, 0.75, '15 索尼必须精确换得 0.75 ◈');
  assert.equal(z15.changeCredits, 0);

  const z250 = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'standard_credit',
    inputAmount: 250,
    worldCfg: eisWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(z250.ok, true);
  assert.equal(z250.outputAmount, 12.5, '250 索尼必须精确换得 12.5 ◈');

  // 1,000 ◈ -> 1 跨界信标; 1,500 ◈ -> 1 跨界信标 (debit 1000, remainder 500 ◈)
  const crToBeaconExact = previewCurrencyExchange({
    fromCurrencyId: 'standard_credit',
    toCurrencyId: 'cross_beacon',
    inputAmount: 1000,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(crToBeaconExact.ok, true);
  assert.equal(crToBeaconExact.outputAmount, 1);
  assert.equal(crToBeaconExact.actualDebit, 1000);
  assert.equal(crToBeaconExact.remainderInput, 0);

  const crToBeaconRem = previewCurrencyExchange({
    fromCurrencyId: 'standard_credit',
    toCurrencyId: 'cross_beacon',
    inputAmount: 1500,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(crToBeaconRem.ok, true);
  assert.equal(crToBeaconRem.outputAmount, 1);
  assert.equal(crToBeaconRem.actualDebit, 1000);
  assert.equal(crToBeaconRem.remainderInput, 500);

  // Cross-world multi-hop (v0.3.4 Phase 3 Plan B exact GCD lot — ZERO legacy credit resurrection!):
  // 盎司 (2 ◈) <-> 阿斯拉铜币 (5 ◈): gcd(2,5)=1 => 最小整手 5 盎司 = 2 阿斯拉铜币！
  // 4 盎司不足 1 整手拒绝；7 盎司 -> 2 铜币，实扣 5 盎司，原币余留 2 盎司，changeCredits === 0！
  const oz4TooSmall = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'primary_mushoku_tensei',
    inputAmount: 4,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
    availableBalance: 10,
  });
  assert.equal(oz4TooSmall.ok, false, 'Plan B 整转整：4 盎司不足 1 整手 (5 盎司 = 2 铜币) 必须安全拦截，严禁凭空复活标准信用点');

  const ozToCopper = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'primary_mushoku_tensei',
    inputAmount: 7,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
    availableBalance: 10,
  });
  assert.equal(ozToCopper.ok, true);
  assert.equal(ozToCopper.isCrossWorld, true);
  assert.equal(ozToCopper.isMultiHop, true);
  assert.equal(ozToCopper.outputAmount, 2, '7 盎司按 GCD 整手精确兑 2 阿斯拉铜币 (10 ◈)');
  assert.equal(ozToCopper.actualDebit, 5, '实扣 5 盎司 (10 ◈)');
  assert.equal(ozToCopper.remainderInput, 2, '原币余留 2 盎司不扣');
  assert.equal(ozToCopper.changeCredits, 0, 'Plan B 整转整严禁产生 changeCredits 复活标准信用点');
  assert.ok(ozToCopper.ledgerLine.includes('[换汇]') && ozToCopper.ledgerLine.includes('2'));

  // Guard checks: insufficient balance & same-currency rejection
  const overBal = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'standard_credit',
    inputAmount: 500,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
    availableBalance: 200,
  });
  assert.equal(overBal.ok, false, '超出可用余额必须拦截');
  const sameCur = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'primary',
    inputAmount: 10,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(sameCur.ok, false, '同币种互换必须拦截');

  // computePortfolioCredits (v0.3.4 Plan B): primary + legacy decimal standard_credit + special (WITHOUT cross_beacon) + assets
  const portfolio = computePortfolioCredits({
    世界: { 作品ID: 'silver-palace' },
    持有: {
      金钱: 1500, // 3000 ◈
      标准信用点: 12.75, // 12.75 ◈ (legacy)
      多币种: { stocks: 2, cross_beacon: 3 }, // stocks: 4000 ◈; cross_beacon: 3000 ◈ (excluded from cash/total!)
      资产: {
        莫格街数探事务所: { 显示名: '莫格街数探事务所', 估值: 25000, 状态: '正常营业' }, // 50000 ◈
      },
    },
  }, spWorld, KS_REGISTRY);
  assert.equal(portfolio.primaryCredits, 3000);
  assert.equal(portfolio.legacyStandardCredits, 12.75);
  assert.equal(portfolio.standardCredits, 12.75);
  assert.equal(portfolio.specialWithoutBeaconCredits, 4000);
  assert.equal(portfolio.specialCredits, 4000);
  assert.equal(portfolio.cashCredits, 7012.75);
  assert.equal(portfolio.liquidCredits, 7012.75);
  assert.equal(portfolio.liquidWithoutBeaconCredits, 7012.75);
  assert.equal(portfolio.crossBeaconAmount, 3);
  assert.equal(portfolio.crossBeaconCredits, 3000);
  assert.equal(portfolio.assetsCredits, 50000);
  assert.equal(portfolio.totalCredits, 57012.75);
});

test('economy-helper.js: 资产周期自动收租（parseGameTimeDays 与 computeDueAssetIncome 幂等/余数天数/停业/坏日期防护）', () => {
  // Calendar parsers across all supported formats
  assert.ok(parseGameTimeDays('2026-03-01 09:00')?.ok === true);
  assert.ok(parseGameTimeDays('2024-02-29')?.ok === true, '闰年 2 月 29 日合法');
  assert.equal(parseGameTimeDays('2025-02-29'), null, '平年 2 月 29 日必须安全判空');
  assert.ok(parseGameTimeDays('菲莉亚娜3年9月14日 08:30')?.calendar === 'era:菲莉亚娜');
  assert.ok(parseGameTimeDays('甲龙历422年3月1日')?.calendar === 'era:甲龙历');
  assert.ok(parseGameTimeDays('星历152-04-01')?.calendar === 'era:星历');
  assert.equal(parseGameTimeDays('冒险第15天 10:00')?.days, 15);
  assert.equal(parseGameTimeDays('模糊的某天下午'), null);

  const shop = {
    显示名: '四冠街临街茶点铺',
    状态: '正常营业',
    收益币种: 'primary',
    周期收益: 520,
    收益周期天数: 7,
    上次结算时间: '菲莉亚娜3年9月1日 09:00',
  };

  // 1. Exact 7 days elapsed -> 1 period (520), nextSettledTime advances to 9月8日
  const due7 = computeDueAssetIncome(shop, '菲莉亚娜3年9月8日 12:00');
  assert.equal(due7.ok, true);
  assert.equal(due7.duePeriods, 1);
  assert.equal(due7.totalIncome, 520);
  assert.equal(due7.remainderDays, 0);
  assert.equal(due7.nextSettledTime, '菲莉亚娜3年9月8日 09:00');

  // 2. Same-timestamp re-run AFTER updating 上次结算时间 -> strictly duePeriods === 0 (anti-double-payout!)
  const rerunSame = computeDueAssetIncome({ ...shop, 上次结算时间: due7.nextSettledTime }, '菲莉亚娜3年9月8日 12:00');
  assert.equal(rerunSame.duePeriods, 0, '同一时间戳二次结算必须严格返回 duePeriods === 0');
  assert.equal(rerunSame.totalIncome, 0);

  // 3. 14 days elapsed -> 2 periods (1040)
  const due14 = computeDueAssetIncome(shop, '菲莉亚娜3年9月15日 09:00');
  assert.equal(due14.duePeriods, 2);
  assert.equal(due14.totalIncome, 1040);
  assert.equal(due14.remainderDays, 0);
  assert.equal(due14.nextSettledTime, '菲莉亚娜3年9月15日 09:00');

  // 4. 10 days elapsed -> 1 period paid + 3 remainder days retained (nextSettledTime = 9月8日, NOT 9月11日!)
  const due10 = computeDueAssetIncome(shop, '菲莉亚娜3年9月11日 18:00');
  assert.equal(due10.duePeriods, 1);
  assert.equal(due10.totalIncome, 520);
  assert.equal(due10.remainderDays, 3, '不足一整周期的 3 天余数必须保留');
  assert.equal(due10.nextSettledTime, '菲莉亚娜3年9月8日 09:00', '结算推进基准点必须保留余数天数');
  // 4 more days later (9月15日 = 9月8日 + 7天) -> triggers next period cleanly!
  const afterRemainder = computeDueAssetIncome({ ...shop, 上次结算时间: due10.nextSettledTime }, '菲莉亚娜3年9月15日 09:00');
  assert.equal(afterRemainder.duePeriods, 1, '保留余数天数后第 14 天应准确触发下一期');

  // 5. 「停业修缮」 pays ZERO
  const closedRes = computeDueAssetIncome({ ...shop, 状态: '停业修缮' }, '菲莉亚娜3年9月20日 09:00');
  assert.equal(closedRes.duePeriods, 0);
  assert.equal(closedRes.totalIncome, 0);
  assert.equal(closedRes.reason, 'status_not_operating');

  // 6. Unparseable date or calendar mismatch safely returns duePeriods === 0
  const badDate = computeDueAssetIncome(shop, '不知名黄昏时分');
  assert.equal(badDate.duePeriods, 0);
  assert.equal(badDate.reason, 'unparseable_time');
  const mismatchCal = computeDueAssetIncome(shop, '甲龙历422年9月20日');
  assert.equal(mismatchCal.duePeriods, 0);
  assert.equal(mismatchCal.reason, 'calendar_mismatch');
});

test('economy-helper.js (Stage 3.1 Round 2 S31-P0-ASSET-TIME-ANCHOR): 季节叙事时间解析、Era↔ISO 同轴 8 天收租与无日期旧串 needsTimeAnchor', () => {
  // 1. Seasonal narrative date parsing across worlds
  const spAutumn = parseGameTimeDays('菲莉亚娜3年 · 秋 09:00');
  assert.ok(spAutumn && spAutumn.ok, '应解析白银之城季节叙事时间「菲莉亚娜3年 · 秋 09:00」');
  assert.equal(spAutumn.calendar, 'era:菲莉亚娜');
  assert.equal(spAutumn.year, 3);
  assert.equal(spAutumn.month, 9);
  assert.equal(spAutumn.day, 15);

  const mtSpring = parseGameTimeDays('甲龙历422年-春季 09:00');
  assert.ok(mtSpring && mtSpring.ok && mtSpring.calendar === 'era:甲龙历' && mtSpring.year === 422 && mtSpring.month === 3);

  const eisSpring = parseGameTimeDays('入学第1年-春季 08:30');
  assert.ok(eisSpring && eisSpring.ok && eisSpring.year === 1 && eisSpring.month === 3);

  // Dateless narrative strings MUST remain null
  for (const dateless of [
    '塔罗斯历 0152年 · 帝江号冷启动 08:00',
    '三年前 · 浮行之宫授勋日 19:30',
    '未知时间',
    '深夜',
  ]) {
    assert.equal(parseGameTimeDays(dateless), null, `无明确日期串必须安全判空：${dateless}`);
  }

  // 2. Era <-> ISO same-timeline bridge: 「菲莉亚娜3年 · 秋 09:00」 vs 「0003-09-15 09:15」 (0 days) & 「0003-09-23 09:15」 (8 days -> duePeriods=1!)
  const seasonalShop = {
    显示名: '四冠街临街茶点铺',
    状态: '正常营业',
    收益币种: 'primary',
    周期收益: 520,
    收益周期天数: 7,
    上次结算时间: '菲莉亚娜3年 · 秋 09:00',
  };
  const sameDayIso = computeDueAssetIncome(seasonalShop, '0003-09-15 09:15');
  assert.equal(sameDayIso.duePeriods, 0);
  assert.equal(sameDayIso.daysElapsed, 0);
  assert.equal(sameDayIso.needsTimeAnchor, false, '可比对同日 Era↔ISO 无需抢锚');

  const plus8DaysIso = computeDueAssetIncome(seasonalShop, '0003-09-23 09:15');
  assert.equal(plus8DaysIso.ok, true);
  assert.equal(plus8DaysIso.daysElapsed, 8, '菲莉亚娜3年·秋(9/15) 至 0003-09-23 必须准确算出 8 天差');
  assert.equal(plus8DaysIso.duePeriods, 1, '跨 8 天应准确结算 1 期周期收益');
  assert.equal(plus8DaysIso.totalIncome, 520);
  assert.equal(plus8DaysIso.remainderDays, 1, '跨 8 天应保留 1 天余数');
  assert.equal(plus8DaysIso.nextSettledTime, '0003-09-22 09:15', '推进后的结算基准应平滑规范化为 ISO 0003-09-22 09:15');

  // Re-run after advancing nextSettledTime -> 0 double payout!
  const rerunIso = computeDueAssetIncome({ ...seasonalShop, 上次结算时间: plus8DaysIso.nextSettledTime }, '0003-09-23 09:15');
  assert.equal(rerunIso.duePeriods, 0);
  assert.equal(rerunIso.totalIncome, 0);

  // 3. Dateless/empty 上次结算时间 against parseable ISO current time -> explicit needsTimeAnchor: true, duePeriods: 0!
  const datelessAsset = {
    显示名: '四号谷地自动化采矿节点',
    状态: '正常营业',
    收益币种: 'primary',
    周期收益: 1200,
    收益周期天数: 7,
    上次结算时间: '塔罗斯历 0152年 · 帝江号冷启动 08:00',
  };
  const needAnchorRes = computeDueAssetIncome(datelessAsset, '0152-04-01 09:00');
  assert.equal(needAnchorRes.ok, true);
  assert.equal(needAnchorRes.duePeriods, 0, '无日期旧串首次锚定时严禁提前发钱');
  assert.equal(needAnchorRes.totalIncome, 0);
  assert.equal(needAnchorRes.needsTimeAnchor, true, '无日期旧串面对可解析当前时间必须返回 needsTimeAnchor: true');
  assert.equal(needAnchorRes.anchorTime, '0152-04-01 09:00');

  // Non-operating asset does NOT request anchor
  const closedAnchor = computeDueAssetIncome({ ...datelessAsset, 状态: '停业修缮' }, '0152-04-01 09:00');
  assert.equal(closedAnchor.needsTimeAnchor, false);
});

test('economy-helper.js (Stage v0.3.4 方案 B 纯标尺契约): 抽卡券彻底踢出现金/总身家、独立返回 crossBeacon 与 computeExchangeQuote 纯标尺汇率文案', () => {
  assert.ok(
    KS_ECONOMY_BENCHMARK.benchmarkNote.includes('仅作通用估值与汇率标尺')
      && KS_ECONOMY_BENCHMARK.benchmarkNote.includes('非独立余额账户'),
    `KS_ECONOMY_BENCHMARK.benchmarkNote 必须说明纯标尺口径，实际：${KS_ECONOMY_BENCHMARK.benchmarkNote}`,
  );
  assert.equal(computeExchangeQuote, previewCurrencyExchange, 'computeExchangeQuote 必须导出为 previewCurrencyExchange 别名');

  // 1. All 4 worlds: cross_beacon = 99 MUST NEVER pollute cashCredits / liquidCredits / totalCredits!
  for (const wid of ['silver-palace', 'eminence-in-shadow', 'arknights-endfield', 'mushoku-tensei']) {
    const wCfg = KS_REGISTRY.worlds[wid];
    const baseMoney = Number(wCfg.currency.defaultMoney);
    const p10 = computePortfolioCredits({
      世界: { 作品ID: wid },
      持有: { 金钱: baseMoney, 标准信用点: 0, 多币种: { cross_beacon: 10 }, 资产: {} },
    }, wCfg, KS_REGISTRY);
    const p99 = computePortfolioCredits({
      世界: { 作品ID: wid },
      持有: { 金钱: baseMoney, 标准信用点: 0, 多币种: { cross_beacon: 99 }, 资产: {} },
    }, wCfg, KS_REGISTRY);
    assert.equal(p10.cashCredits, p99.cashCredits, `${wid}: 跨界信标数量变化绝不能影响 cashCredits`);
    assert.equal(p10.liquidCredits, p99.liquidCredits, `${wid}: 跨界信标数量变化绝不能影响 liquidCredits`);
    assert.equal(p10.totalCredits, p99.totalCredits, `${wid}: 跨界信标数量变化绝不能影响 totalCredits`);
    assert.equal(p10.legacyStandardCredits, 0);
    assert.equal(p10.crossBeaconAmount, 10);
    assert.equal(p10.crossBeaconCredits, 10000);
    assert.equal(p99.crossBeaconAmount, 99);
    assert.equal(p99.crossBeaconCredits, 99000);
  }

  // 2. previewCurrencyExchange / computeExchangeQuote Plan B fields & plain-language ruler rateText (ZERO 「中转」 jargon!)
  const spWorld = KS_REGISTRY.worlds['silver-palace'];
  const mtWorld = KS_REGISTRY.worlds['mushoku-tensei'];

  const spToEis = computeExchangeQuote({
    fromCurrencyId: 'primary',
    toCurrencyId: 'primary_eminence_in_shadow',
    inputAmount: 1500,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(spToEis.ok, true);
  assert.equal(spToEis.outputAmount, 60000);
  assert.equal(spToEis.fromCreditRate, 2);
  assert.equal(spToEis.toCreditRate, 0.05);
  assert.equal(spToEis.valueCredits, 3000);
  assert.equal(spToEis.valueCredits, spToEis.creditValue);
  assert.equal(/中转|经标准信用点/.test(spToEis.rateText), false, `rateText 严禁残留「中转」黑话，实际：${spToEis.rateText}`);
  assert.ok(spToEis.rateText.includes('◈') && spToEis.rateText.includes('索尼'), `rateText 应为清晰直算标尺，实际：${spToEis.rateText}`);

  const spToBeacon = computeExchangeQuote({
    fromCurrencyId: 'primary',
    toCurrencyId: 'cross_beacon',
    inputAmount: 500,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(spToBeacon.ok, true);
  assert.equal(spToBeacon.outputAmount, 1);
  assert.equal(spToBeacon.fromCreditRate, 2);
  assert.equal(spToBeacon.toCreditRate, 1000);
  assert.equal(spToBeacon.valueCredits, 1000);
  assert.equal(/中转|经标准信用点/.test(spToBeacon.rateText), false);

  const mtCuToAg = computeExchangeQuote({
    fromCurrencyId: 'primary',
    toCurrencyId: 'asura_silver',
    inputAmount: 100,
    worldCfg: mtWorld,
    registry: KS_REGISTRY,
  });
  assert.equal(mtCuToAg.ok, true);
  assert.equal(mtCuToAg.outputAmount, 1);
  assert.equal(mtCuToAg.fromCreditRate, 5);
  assert.equal(mtCuToAg.toCreditRate, 500);
  assert.equal(mtCuToAg.valueCredits, 500);
  assert.equal(/中转|经标准信用点/.test(mtCuToAg.rateText), false);
});

test('economy-helper.js (Stage v0.3.4 Phase 3 对抗边界): 防 BigInt(Infinity)/超上限崩溃、目标余额溢出防蒸发、GCD 零复活信用点与 computeLegacyCreditCashout 小数尾数清零', () => {
  assert.equal(KS_ECONOMY_MAX_BALANCE, 999999999);
  const spWorld = KS_REGISTRY.worlds['silver-palace'];

  // 1. Non-finite / negative / >999,999,999 inputs MUST return ok:false WITHOUT throwing BigInt(Infinity)!
  for (const badInput of [Infinity, -Infinity, NaN, -5, 0, 1e12, KS_ECONOMY_MAX_BALANCE + 1]) {
    const res = previewCurrencyExchange({
      fromCurrencyId: 'primary',
      toCurrencyId: 'primary_eminence_in_shadow',
      inputAmount: badInput,
      worldCfg: spWorld,
      registry: KS_REGISTRY,
    });
    assert.equal(res.ok, false, `异常输入 ${String(badInput)} 必须安全拦截且不抛异常`);
  }

  // 2. Target balance overflow protection (200,000 antique coins -> 16B Zeni > 999,999,999 MUST reject to prevent wealth evaporation!)
  const overflowRes = previewCurrencyExchange({
    fromCurrencyId: 'antique_coin',
    toCurrencyId: 'primary_eminence_in_shadow',
    inputAmount: 200000,
    worldCfg: spWorld,
    registry: KS_REGISTRY,
    availableBalance: 200000,
    targetBalance: 0,
    maxBalance: KS_ECONOMY_MAX_BALANCE,
  });
  assert.equal(overflowRes.ok, false, '入账超出 999,999,999 上限必须直接拒绝以防财富蒸发');

  const nearCapOverflow = previewCurrencyExchange({
    fromCurrencyId: 'primary',
    toCurrencyId: 'primary_eminence_in_shadow',
    inputAmount: 100, // 4,000 Zeni
    worldCfg: spWorld,
    registry: KS_REGISTRY,
    availableBalance: 1000,
    targetBalance: KS_ECONOMY_MAX_BALANCE - 1000,
    maxBalance: KS_ECONOMY_MAX_BALANCE,
  });
  assert.equal(nearCapOverflow.ok, false, '目标当前余额 + 预计到账 > maxBalance 时必须拒绝');

  // 3. computeLegacyCreditCashout: ceiling division zeroes fractional tail cleanly (eliminating <1 primary-unit deadlock!)
  const cashSp = computeLegacyCreditCashout(12.75, 2);
  assert.equal(cashSp.ok, true);
  assert.equal(cashSp.outputPrimary, 7, '12.75 ◈ 按 2 ◈/盎司向上补整必须得 7 盎司');
  assert.equal(cashSp.remainderCredits, 0, '清零折现后 remainderCredits 必须严格为 0');

  const cashTiny = computeLegacyCreditCashout(0.01, 5);
  assert.equal(cashTiny.ok, true);
  assert.equal(cashTiny.outputPrimary, 1, '0.01 ◈ 不足 1 阿斯拉铜币 (5◈) 时向上补整得 1 铜币彻底消除死锁');
  assert.equal(cashTiny.remainderCredits, 0);

  const cashOverflow = computeLegacyCreditCashout(10, 2, {
    targetBalance: KS_ECONOMY_MAX_BALANCE - 2,
    maxBalance: KS_ECONOMY_MAX_BALANCE,
  });
  assert.equal(cashOverflow.ok, false, '折现入账超过 maxBalance 时必须拦截');
});
