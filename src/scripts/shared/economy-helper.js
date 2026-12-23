// 多世界共享经济与资产换算助手（纯 ESM 零依赖，无 DOM 写操作）
// 兼容 Node >=22 ESM 直接导入与 tools/build.mjs 构建期 export 剥离内联注入。

export const KS_ECONOMY_BENCHMARK = Object.freeze({
  id: 'standard_credit',
  name: '标准信用点',
  symbol: '◈',
  allowDecimal: true,
  maxDecimals: 4,
  crossBeaconCredits: 1000,
  benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
});

export const KS_ECONOMY_MAX_BALANCE = 999999999;

const _ksEconScale = 10000;
const _ksEconScaleBig = 10000n;

function _ksEconGcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1n;
}

function _ksEconScaledBigIntToCredit(unitsBig) {
  if (unitsBig <= 0n) return 0;
  const whole = unitsBig / _ksEconScaleBig;
  const frac = unitsBig % _ksEconScaleBig;
  return normalizeDecimalCredit(Number(whole) + Number(frac) / _ksEconScale, KS_ECONOMY_BENCHMARK.maxDecimals);
}

const _ksEconFallbackWorldRates = Object.freeze({
  'silver-palace': Object.freeze({
    primaryName: '盎司',
    primarySymbol: 'Oz',
    primaryCreditRate: 2,
    special: Object.freeze({
      antique_coin: Object.freeze({ name: '古董币', symbol: 'AC', creditRate: 4000 }),
      stocks: Object.freeze({ name: '证券', symbol: 'ST', creditRate: 2000 }),
      reactor_crystal: Object.freeze({ name: '反应晶', symbol: 'RC', creditRate: 1000 }),
    }),
  }),
  'eminence-in-shadow': Object.freeze({
    primaryName: '索尼',
    primarySymbol: 'Z',
    primaryCreditRate: 0.05,
    special: Object.freeze({
      mitsugoshi_note: Object.freeze({ name: '四越银票', symbol: 'MN', creditRate: 500 }),
      midgar_gold: Object.freeze({ name: '米德加尔金币', symbol: 'MG', creditRate: 5000 }),
      shadow_crest: Object.freeze({ name: '暗影密印', symbol: 'SC', creditRate: 2500 }),
    }),
  }),
  'arknights-endfield': Object.freeze({
    primaryName: '折金票',
    primarySymbol: 'T',
    primaryCreditRate: 1,
    special: Object.freeze({
      oroberyl: Object.freeze({ name: '嵌晶玉', symbol: 'OB', creditRate: 200 }),
      valley_bill: Object.freeze({ name: '谷地调度券', symbol: 'VB', creditRate: 50 }),
      wuling_bill: Object.freeze({ name: '武陵调度券', symbol: 'WB', creditRate: 50 }),
    }),
  }),
  'mushoku-tensei': Object.freeze({
    primaryName: '阿斯拉铜币',
    primarySymbol: 'Cu',
    primaryCreditRate: 5,
    special: Object.freeze({
      asura_large_copper: Object.freeze({ name: '阿斯拉大铜币', symbol: 'LC', creditRate: 50 }),
      asura_silver: Object.freeze({ name: '阿斯拉银币', symbol: 'Ag', creditRate: 500 }),
      asura_gold: Object.freeze({ name: '阿斯拉金币', symbol: 'Au', creditRate: 5000 }),
      millis_gold: Object.freeze({ name: '米里斯金币', symbol: 'MG', creditRate: 250 }),
      mana_crystal: Object.freeze({ name: '魔力结晶', symbol: 'MC', creditRate: 1000 }),
    }),
  }),
});

function _ksEconWorldSlug(worldId) {
  return String(worldId || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
}

function _ksEconForeignPrimaryId(worldId) {
  const slug = _ksEconWorldSlug(worldId);
  return slug ? `primary_${slug}` : '';
}

function _ksEconPositiveNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function _ksEconExtractWorlds(registry, worldCfg) {
  const worlds = [];
  const seen = new Set();
  const pushWorld = w => {
    if (!w || typeof w !== 'object') return;
    const id = String(w.id || '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    worlds.push(w);
  };
  if (worldCfg && typeof worldCfg === 'object') pushWorld(worldCfg);
  if (Array.isArray(registry?.worldList)) {
    for (const w of registry.worldList) pushWorld(w);
  }
  if (registry?.worlds && typeof registry.worlds === 'object') {
    for (const w of Object.values(registry.worlds)) pushWorld(w);
  }
  return worlds;
}

function _ksEconResolveActiveWorld(registry, activeWorldId, worldCfg) {
  const targetId = String(
    activeWorldId
    || worldCfg?.id
    || registry?.meta?.defaultWorldId
    || 'silver-palace',
  ).trim();
  if (worldCfg && typeof worldCfg === 'object' && (!worldCfg.id || worldCfg.id === targetId)) {
    return worldCfg;
  }
  if (registry?.worlds && registry.worlds[targetId]) {
    return registry.worlds[targetId];
  }
  if (Array.isArray(registry?.worldList)) {
    const found = registry.worldList.find(w => w?.id === targetId);
    if (found) return found;
  }
  return worldCfg || null;
}

function _ksEconCrossBeaconCredits(registry) {
  return _ksEconPositiveNumber(
    registry?.economyBenchmark?.crossBeaconCredits,
    KS_ECONOMY_BENCHMARK.crossBeaconCredits,
  );
}

function _ksEconPrimaryRateForWorld(world) {
  if (!world || typeof world !== 'object') return 1;
  const cur = world.currency;
  const direct = _ksEconPositiveNumber(cur?.primaryCreditRate ?? cur?.creditRate, 0);
  if (direct > 0) return direct;
  const fb = _ksEconFallbackWorldRates[String(world.id || '').trim()];
  if (fb && fb.primaryCreditRate > 0) return fb.primaryCreditRate;
  return 1;
}

function _ksEconSpecialRate(sc, worldId, registry) {
  const direct = _ksEconPositiveNumber(sc?.creditRate, 0);
  if (direct > 0) return direct;
  const id = String(sc?.id || '').trim();
  if (id === 'cross_beacon') return _ksEconCrossBeaconCredits(registry);
  const regEntry = registry?.currencies?.byId?.[id];
  const fromReg = _ksEconPositiveNumber(regEntry?.creditRate, 0);
  if (fromReg > 0) return fromReg;
  const fbWorld = _ksEconFallbackWorldRates[String(worldId || '').trim()];
  if (fbWorld?.special?.[id]?.creditRate > 0) return fbWorld.special[id].creditRate;
  for (const fb of Object.values(_ksEconFallbackWorldRates)) {
    if (fb?.special?.[id]?.creditRate > 0) return fb.special[id].creditRate;
  }
  return 1;
}

export function normalizeDecimalCredit(value, maxDecimals = 4) {
  const raw = typeof value === 'string' ? value.trim() : value;
  if (raw === '' || raw === null || raw === undefined) return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const dec = Number.isFinite(Number(maxDecimals))
    ? Math.max(0, Math.min(6, Math.trunc(Number(maxDecimals))))
    : 4;
  if (dec === 0) return Math.round(num);
  const factor = 10 ** dec;
  const scaled = num * factor;
  if (Math.abs(scaled) >= 1e15) {
    const fixed = Number(num.toFixed(dec));
    return fixed <= 0 ? 0 : fixed;
  }
  const rounded = Math.round(scaled + 1e-9) / factor;
  return rounded <= 0 ? 0 : rounded;
}

export function formatCreditDisplay(value, maxDecimals = 4) {
  const dec = Number.isFinite(Number(maxDecimals))
    ? Math.max(0, Math.min(6, Math.trunc(Number(maxDecimals))))
    : 4;
  const normalized = normalizeDecimalCredit(value, dec);
  if (normalized === 0) return '0';
  if (dec === 0) return String(Math.round(normalized));
  return normalized.toFixed(dec).replace(/\.?0+$/, '');
}

export function formatCurrencyAmount(amount, currencyDef = null, opts = {}) {
  const allowDecimal = Boolean(
    currencyDef?.allowDecimal === true
    || currencyDef?.id === KS_ECONOMY_BENCHMARK.id
    || currencyDef?.isStandardCredit === true,
  );
  const maxDecimals = currencyDef?.maxDecimals ?? opts?.maxDecimals ?? KS_ECONOMY_BENCHMARK.maxDecimals;
  let formatted;
  if (allowDecimal) {
    const rawStr = formatCreditDisplay(amount, maxDecimals);
    if (opts?.useGrouping) {
      const parts = rawStr.split('.');
      const grouped = Number(parts[0] || 0).toLocaleString('en-US');
      formatted = parts[1] ? `${grouped}.${parts[1]}` : grouped;
    } else {
      formatted = rawStr;
    }
  } else {
    const num = Number(amount);
    const intVal = Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
    formatted = opts?.useGrouping ? intVal.toLocaleString('en-US') : String(intVal);
  }
  if (opts?.withName && currencyDef?.name) {
    return `${formatted} ${currencyDef.name}`;
  }
  if (opts?.withSymbol && currencyDef?.symbol) {
    return `${formatted} ${currencyDef.symbol}`;
  }
  return formatted;
}

export function listAllCurrencies(registry = null, activeWorldId = '') {
  const resolvedActiveId = String(
    activeWorldId || registry?.meta?.defaultWorldId || 'silver-palace',
  ).trim();
  const worlds = _ksEconExtractWorlds(registry, null);
  const activeWorld = worlds.find(w => w.id === resolvedActiveId) || worlds[0] || null;
  const effectiveActiveId = activeWorld?.id || resolvedActiveId;
  const otherWorlds = worlds.filter(w => w.id !== effectiveActiveId);

  const result = [];
  const seen = new Set();
  const pushCurrency = item => {
    if (!item || !item.id || seen.has(item.id)) return;
    seen.add(item.id);
    result.push(item);
  };

  // 1. Standard Credit benchmark (decimal)
  pushCurrency({
    id: KS_ECONOMY_BENCHMARK.id,
    name: String(registry?.economyBenchmark?.name || KS_ECONOMY_BENCHMARK.name),
    symbol: String(registry?.economyBenchmark?.symbol || KS_ECONOMY_BENCHMARK.symbol),
    worldId: 'global',
    worldName: '通用标尺',
    creditRate: 1,
    allowDecimal: true,
    maxDecimals: KS_ECONOMY_BENCHMARK.maxDecimals,
    isPrimary: false,
    isStandardCredit: true,
    isCrossBeacon: false,
    isActiveWorld: true,
  });

  // 2. Active world primary + special currencies
  const pushWorldCurrencies = (world, isActive) => {
    if (!world || typeof world !== 'object') return;
    const wId = String(world.id || '').trim();
    const wName = String(world.name || world.shortName || wId || '当前世界').trim();
    const cur = world.currency || {};
    const primaryName = String(cur.primaryName || cur.primary || _ksEconFallbackWorldRates[wId]?.primaryName || '货币').trim();
    const primarySymbol = String(cur.primarySymbol || _ksEconFallbackWorldRates[wId]?.primarySymbol || '').trim();
    const primaryRate = _ksEconPrimaryRateForWorld(world);
    const primaryId = isActive ? 'primary' : _ksEconForeignPrimaryId(wId);
    if (primaryId) {
      pushCurrency({
        id: primaryId,
        name: primaryName,
        symbol: primarySymbol,
        worldId: wId,
        worldName: wName,
        creditRate: primaryRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: Boolean(isActive),
      });
    }
    const specials = Array.isArray(cur.specialCurrencies) ? cur.specialCurrencies : [];
    for (const sc of specials) {
      const scId = String(sc?.id || '').trim();
      if (!scId || scId === 'cross_beacon' || scId === KS_ECONOMY_BENCHMARK.id) continue;
      pushCurrency({
        id: scId,
        name: String(sc?.name || scId).trim(),
        symbol: String(sc?.symbol || '').trim(),
        worldId: sc?.worldId || wId,
        worldName: wName,
        creditRate: _ksEconSpecialRate(sc, wId, registry),
        allowDecimal: Boolean(sc?.allowDecimal === true),
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: Boolean(isActive),
      });
    }
  };

  if (activeWorld) {
    pushWorldCurrencies(activeWorld, true);
  } else {
    const fb = _ksEconFallbackWorldRates[effectiveActiveId];
    if (fb) {
      pushCurrency({
        id: 'primary',
        name: fb.primaryName,
        symbol: fb.primarySymbol,
        worldId: effectiveActiveId,
        worldName: effectiveActiveId,
        creditRate: fb.primaryCreditRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: true,
      });
      for (const [scId, sc] of Object.entries(fb.special || {})) {
        pushCurrency({
          id: scId,
          name: sc.name,
          symbol: sc.symbol || '',
          worldId: effectiveActiveId,
          worldName: effectiveActiveId,
          creditRate: sc.creditRate,
          allowDecimal: false,
          isPrimary: false,
          isStandardCredit: false,
          isCrossBeacon: false,
          isActiveWorld: true,
        });
      }
    }
  }

  // 3. Other worlds primary + special currencies
  for (const w of otherWorlds) {
    pushWorldCurrencies(w, false);
  }

  // Also include any extra registry.currencies.byId entries not yet listed
  const byId = registry?.currencies?.byId;
  if (byId && typeof byId === 'object') {
    for (const [id, sc] of Object.entries(byId)) {
      if (!id || id === 'cross_beacon' || id === KS_ECONOMY_BENCHMARK.id || seen.has(id)) continue;
      const wId = String(sc?.worldId || 'global').trim();
      const wObj = registry?.worlds?.[wId];
      pushCurrency({
        id,
        name: String(sc?.name || id).trim(),
        symbol: String(sc?.symbol || '').trim(),
        worldId: wId,
        worldName: String(wObj?.name || wId).trim(),
        creditRate: _ksEconSpecialRate(sc, wId, registry),
        allowDecimal: Boolean(sc?.allowDecimal === true),
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === effectiveActiveId,
      });
    }
  }

  // 4. Cross-world beacon
  const beaconReg = registry?.currencies?.byId?.cross_beacon;
  pushCurrency({
    id: 'cross_beacon',
    name: String(beaconReg?.name || registry?.meta?.defaultGachaTokenName || '跨界信标').trim(),
    symbol: String(beaconReg?.symbol || '✦').trim(),
    worldId: 'cross-world',
    worldName: '跨界通用',
    creditRate: _ksEconCrossBeaconCredits(registry),
    allowDecimal: false,
    isPrimary: false,
    isStandardCredit: false,
    isCrossBeacon: true,
    isActiveWorld: true,
  });

  return result;
}

function _ksEconResolveCurrencyDef(currencyId, worldCfg = null, registry = null) {
  const raw = String(currencyId ?? '').trim();
  const activeWorld = _ksEconResolveActiveWorld(registry, worldCfg?.id, worldCfg);
  const activeWorldId = String(activeWorld?.id || worldCfg?.id || registry?.meta?.defaultWorldId || 'silver-palace').trim();

  // Build effective registry view including standalone worldCfg if not in registry
  let effectiveReg = registry;
  if (worldCfg && typeof worldCfg === 'object') {
    const hasInReg = Boolean(
      registry?.worlds?.[worldCfg.id]
      || (Array.isArray(registry?.worldList) && registry.worldList.some(w => w?.id === worldCfg.id)),
    );
    if (!hasInReg) {
      const existingList = Array.isArray(registry?.worldList) ? registry.worldList : [];
      effectiveReg = {
        ...(registry && typeof registry === 'object' ? registry : {}),
        worlds: {
          ...(registry?.worlds && typeof registry.worlds === 'object' ? registry.worlds : {}),
          ...(worldCfg.id ? { [worldCfg.id]: worldCfg } : {}),
        },
        worldList: [worldCfg, ...existingList],
      };
    }
  }

  const all = listAllCurrencies(effectiveReg, activeWorldId);

  if (!raw || raw === 'primary' || raw === '金钱') {
    return all.find(c => c.id === 'primary') || null;
  }
  if (raw === KS_ECONOMY_BENCHMARK.id || raw === KS_ECONOMY_BENCHMARK.name || raw === KS_ECONOMY_BENCHMARK.symbol) {
    return all.find(c => c.isStandardCredit) || null;
  }
  if (raw === 'cross_beacon' || raw === '跨界信标') {
    return all.find(c => c.isCrossBeacon) || null;
  }

  // Exact ID match
  const exact = all.find(c => c.id === raw);
  if (exact) return exact;

  // Support `primary:<worldId>` or `primary_<activeWorldSlug>` aliasing active world primary
  const primaryColon = raw.match(/^primary[:_](.+)$/);
  if (primaryColon) {
    const suffix = primaryColon[1].trim();
    if (suffix === activeWorldId || suffix === _ksEconWorldSlug(activeWorldId)) {
      return all.find(c => c.id === 'primary') || null;
    }
    const foreignMatch = all.find(c => c.isPrimary && (c.worldId === suffix || _ksEconWorldSlug(c.worldId) === suffix));
    if (foreignMatch) return foreignMatch;
  }

  // Fallback by currency Chinese display name
  const byName = all.find(c => c.name === raw);
  if (byName) return byName;

  // Fallback from static official world table if caller passed bare id without registry
  for (const [wId, fb] of Object.entries(_ksEconFallbackWorldRates)) {
    if (raw === fb.primaryName) {
      return {
        id: wId === activeWorldId ? 'primary' : _ksEconForeignPrimaryId(wId),
        name: fb.primaryName,
        symbol: fb.primarySymbol,
        worldId: wId,
        worldName: wId,
        creditRate: fb.primaryCreditRate,
        allowDecimal: false,
        isPrimary: true,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === activeWorldId,
      };
    }
    if (fb.special?.[raw]) {
      const sc = fb.special[raw];
      return {
        id: raw,
        name: sc.name,
        symbol: sc.symbol || '',
        worldId: wId,
        worldName: wId,
        creditRate: sc.creditRate,
        allowDecimal: false,
        isPrimary: false,
        isStandardCredit: false,
        isCrossBeacon: false,
        isActiveWorld: wId === activeWorldId,
      };
    }
  }

  return null;
}

export function getCurrencyRate(currencyId, worldCfg = null, registry = null) {
  const def = _ksEconResolveCurrencyDef(currencyId, worldCfg, registry);
  return def ? _ksEconPositiveNumber(def.creditRate, 0) : 0;
}

export function convertToCredits(amount, currencyId = 'primary', worldCfg = null, registry = null) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const rate = getCurrencyRate(currencyId, worldCfg, registry);
  if (rate <= 0) return 0;
  return normalizeDecimalCredit(num * rate, KS_ECONOMY_BENCHMARK.maxDecimals);
}

export function computePortfolioCredits(statData = {}, worldCfg = null, registry = null) {
  const holding = statData?.持有 && typeof statData.持有 === 'object' ? statData.持有 : {};
  const activeWorldId = String(
    worldCfg?.id || statData?.世界?.作品ID || registry?.meta?.defaultWorldId || 'silver-palace',
  ).trim();
  const activeWorld = _ksEconResolveActiveWorld(registry, activeWorldId, worldCfg);

  const primaryDef = _ksEconResolveCurrencyDef('primary', activeWorld, registry);
  const primaryRate = primaryDef?.creditRate || 1;
  const primaryAmount = Number.isFinite(Number(holding.金钱)) && Number(holding.金钱) > 0
    ? Math.round(Number(holding.金钱))
    : 0;
  const primaryCredits = normalizeDecimalCredit(primaryAmount * primaryRate);

  const legacyStandardCredits = normalizeDecimalCredit(holding.标准信用点);
  const standardCredits = legacyStandardCredits;

  const items = [];
  items.push({
    kind: 'primary',
    id: 'primary',
    name: primaryDef?.name || '主货币',
    symbol: primaryDef?.symbol || '',
    amount: primaryAmount,
    creditRate: primaryRate,
    credits: primaryCredits,
    allowDecimal: false,
  });

  if (legacyStandardCredits > 0) {
    items.push({
      kind: 'standard_credit',
      id: KS_ECONOMY_BENCHMARK.id,
      name: KS_ECONOMY_BENCHMARK.name,
      symbol: KS_ECONOMY_BENCHMARK.symbol,
      amount: legacyStandardCredits,
      creditRate: 1,
      credits: legacyStandardCredits,
      allowDecimal: true,
    });
  }

  let specialWithoutBeaconCredits = 0;
  let crossBeaconAmount = 0;
  let crossBeaconCredits = 0;
  const multiMap = holding.多币种 && typeof holding.多币种 === 'object' ? holding.多币种 : {};
  for (const [curId, rawVal] of Object.entries(multiMap)) {
    if (!curId || curId === KS_ECONOMY_BENCHMARK.id) continue;
    const amt = Number.isFinite(Number(rawVal)) && Number(rawVal) > 0 ? Math.round(Number(rawVal)) : 0;
    if (amt <= 0) continue;
    const def = _ksEconResolveCurrencyDef(curId, activeWorld, registry);
    const rate = def?.creditRate || 0;
    const credits = rate > 0 ? normalizeDecimalCredit(amt * rate) : 0;
    if (curId === 'cross_beacon') {
      crossBeaconAmount = amt;
      crossBeaconCredits = credits;
    } else {
      specialWithoutBeaconCredits = normalizeDecimalCredit(specialWithoutBeaconCredits + credits);
    }
    items.push({
      kind: curId === 'cross_beacon' ? 'cross_beacon' : 'special',
      id: curId,
      name: def?.name || curId,
      symbol: def?.symbol || '',
      amount: amt,
      creditRate: rate,
      credits,
      allowDecimal: false,
    });
  }

  let assetsCount = 0;
  let assetsLocalValue = 0;
  let assetsCredits = 0;
  const assetsMap = holding.资产 && typeof holding.资产 === 'object' ? holding.资产 : {};
  for (const [assetKey, asset] of Object.entries(assetsMap)) {
    if (!asset || typeof asset !== 'object') continue;
    assetsCount += 1;
    const val = Number.isFinite(Number(asset.估值)) && Number(asset.估值) > 0 ? Math.round(Number(asset.估值)) : 0;
    const valCurId = String(asset.估值币种 || 'primary').trim() || 'primary';
    const valRate = getCurrencyRate(valCurId, activeWorld, registry) || primaryRate;
    const credits = normalizeDecimalCredit(val * valRate);
    assetsLocalValue += val;
    assetsCredits = normalizeDecimalCredit(assetsCredits + credits);
    items.push({
      kind: 'asset',
      id: assetKey,
      name: String(asset.显示名 || assetKey),
      symbol: primaryDef?.symbol || '',
      amount: val,
      creditRate: valRate,
      credits,
      allowDecimal: false,
    });
  }

  // 方案 B 纯标尺口径：cross_beacon 属于抽卡券，严格不计入现金与总身家。
  const specialCredits = specialWithoutBeaconCredits;
  const cashCredits = normalizeDecimalCredit(
    primaryCredits + specialWithoutBeaconCredits + legacyStandardCredits,
  );
  const liquidCredits = cashCredits;
  const liquidWithoutBeaconCredits = cashCredits;
  const totalCredits = normalizeDecimalCredit(cashCredits + assetsCredits);

  return {
    totalCredits,
    cashCredits,
    liquidCredits,
    liquidWithoutBeaconCredits,
    primaryAmount,
    primaryCredits,
    legacyStandardCredits,
    standardCredits,
    specialCredits,
    specialWithoutBeaconCredits,
    crossBeaconAmount,
    crossBeaconCredits,
    assetsCount,
    assetsLocalValue,
    assetsCredits,
    items,
  };
}

function _ksEconRateToScaledBigInt(rate) {
  const scaled = Math.round(Number(rate) * _ksEconScale);
  return scaled > 0 ? BigInt(scaled) : 0n;
}

function _ksEconBuildRateText(fromCur, toCur, isMultiHop) {
  const fRate = fromCur.creditRate;
  const tRate = toCur.creditRate;
  if (isMultiHop) {
    if (fRate >= tRate) {
      return `1 ${fromCur.name} = ${formatCreditDisplay(fRate)} ◈ = ${formatCreditDisplay(fRate / tRate, 4)} ${toCur.name}`;
    }
    return `${formatCreditDisplay(tRate / fRate, 4)} ${fromCur.name} = ${formatCreditDisplay(tRate)} ◈ = 1 ${toCur.name}`;
  }
  if (fRate >= tRate) {
    return `1 ${fromCur.name} = ${formatCreditDisplay(fRate / tRate, 4)} ${toCur.name}`;
  }
  return `${formatCreditDisplay(tRate / fRate, 4)} ${fromCur.name} = 1 ${toCur.name}`;
}

export function previewCurrencyExchange({
  fromCurrencyId,
  toCurrencyId,
  inputAmount,
  worldCfg = null,
  registry = null,
  availableBalance,
  targetBalance,
  maxBalance = KS_ECONOMY_MAX_BALANCE,
} = {}) {
  const fromCurrency = _ksEconResolveCurrencyDef(fromCurrencyId, worldCfg, registry);
  const toCurrency = _ksEconResolveCurrencyDef(toCurrencyId, worldCfg, registry);
  const fromCreditRate = fromCurrency ? _ksEconPositiveNumber(fromCurrency.creditRate, 0) : 0;
  const toCreditRate = toCurrency ? _ksEconPositiveNumber(toCurrency.creditRate, 0) : 0;

  const fail = error => ({
    ok: false,
    error,
    fromCurrency,
    toCurrency,
    fromCreditRate,
    toCreditRate,
    requestedInput: 0,
    actualDebit: 0,
    remainderInput: 0,
    outputAmount: 0,
    changeCredits: 0,
    creditValue: 0,
    valueCredits: 0,
    rateText: fromCurrency && toCurrency
      ? _ksEconBuildRateText(
        fromCurrency,
        toCurrency,
        Boolean(!fromCurrency.isStandardCredit && !toCurrency.isStandardCredit && fromCurrency.worldId !== toCurrency.worldId),
      )
      : '',
    isCrossWorld: Boolean(
      fromCurrency && toCurrency
      && !fromCurrency.isStandardCredit && !toCurrency.isStandardCredit
      && fromCurrency.worldId !== toCurrency.worldId,
    ),
    isMultiHop: Boolean(
      fromCurrency && toCurrency
      && !fromCurrency.isStandardCredit && !toCurrency.isStandardCredit
      && fromCurrency.worldId !== toCurrency.worldId,
    ),
    ledgerLine: '',
  });

  if (!fromCurrency) return fail('未识别的源币种');
  if (!toCurrency) return fail('未识别的目标币种');
  if (fromCurrency.id === toCurrency.id) return fail('源币种与目标币种不能相同');

  const fromRateU = _ksEconRateToScaledBigInt(fromCurrency.creditRate);
  const toRateU = _ksEconRateToScaledBigInt(toCurrency.creditRate);
  if (fromRateU <= 0n || toRateU <= 0n) return fail('币种汇率配置无效');

  const rawMax = Number(maxBalance);
  const effectiveMaxBalance = Number.isFinite(rawMax) && rawMax > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawMax))
    : KS_ECONOMY_MAX_BALANCE;
  const effectiveMaxBig = BigInt(effectiveMaxBalance);

  const rawNum = Number(typeof inputAmount === 'string' ? inputAmount.trim() : inputAmount);
  if (!Number.isFinite(rawNum) || rawNum <= 0) {
    return fail('请输入大于 0 的兑换数量');
  }
  if (rawNum > KS_ECONOMY_MAX_BALANCE) {
    return fail(`单次兑换数量不能超过 ${KS_ECONOMY_MAX_BALANCE.toLocaleString('en-US')}`);
  }

  const requestedInput = fromCurrency.allowDecimal
    ? normalizeDecimalCredit(rawNum, KS_ECONOMY_BENCHMARK.maxDecimals)
    : Math.floor(rawNum);

  if (requestedInput <= 0 || !Number.isFinite(requestedInput)) {
    return fail(fromCurrency.allowDecimal ? '请输入大于 0 的有效信用点数额' : '整数币种至少需要输入 1 单位');
  }

  if (availableBalance !== undefined && availableBalance !== null) {
    const availNum = Number(availableBalance);
    const avail = Number.isFinite(availNum) && availNum > 0
      ? (fromCurrency.allowDecimal
        ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, availNum), KS_ECONOMY_BENCHMARK.maxDecimals)
        : Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(availNum)))
      : 0;
    if (requestedInput > avail) {
      return fail(`可用 ${fromCurrency.name} 余额不足（当前 ${formatCurrencyAmount(avail, fromCurrency)}）`);
    }
  }

  const hasTargetBalance = targetBalance !== undefined && targetBalance !== null;
  const rawTargetNum = hasTargetBalance ? Number(targetBalance) : 0;
  const safeTargetInt = Number.isFinite(rawTargetNum) && rawTargetNum > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawTargetNum))
    : 0;
  const safeTargetDec = Number.isFinite(rawTargetNum) && rawTargetNum > 0
    ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawTargetNum), KS_ECONOMY_BENCHMARK.maxDecimals)
    : 0;

  const isCrossWorld = Boolean(
    !fromCurrency.isStandardCredit
    && !toCurrency.isStandardCredit
    && fromCurrency.worldId !== toCurrency.worldId,
  );
  const isMultiHop = isCrossWorld;
  const rateText = _ksEconBuildRateText(fromCurrency, toCurrency, isMultiHop);

  let actualDebit = 0;
  let remainderInput = 0;
  let outputAmount = 0;
  const changeCredits = 0;
  let creditValue = 0;

  if (toCurrency.allowDecimal) {
    // Any currency -> Standard Credit (decimal)
    actualDebit = requestedInput;
    remainderInput = 0;
    const totalCreditsU = fromCurrency.allowDecimal
      ? (BigInt(Math.round(actualDebit * _ksEconScale)) * fromRateU) / _ksEconScaleBig
      : BigInt(actualDebit) * fromRateU;
    const outScaled = (totalCreditsU * _ksEconScaleBig + (toRateU / 2n)) / toRateU;
    const maxOutScaled = effectiveMaxBig * _ksEconScaleBig;
    if (outScaled > maxOutScaled) {
      return fail(`兑换金额超过上限 ${effectiveMaxBalance.toLocaleString('en-US')} ${toCurrency.name}，请减少兑换数量`);
    }
    outputAmount = _ksEconScaledBigIntToCredit(outScaled);
    if (hasTargetBalance && normalizeDecimalCredit(safeTargetDec + outputAmount, KS_ECONOMY_BENCHMARK.maxDecimals) > effectiveMaxBalance) {
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}，请减少兑换数量`);
    }
    creditValue = _ksEconScaledBigIntToCredit(totalCreditsU);
  } else if (fromCurrency.allowDecimal) {
    // Standard Credit (decimal) -> Integer currency
    const inputScaled = BigInt(Math.round(requestedInput * _ksEconScale));
    const totalCreditsU = (inputScaled * fromRateU) / _ksEconScaleBig;
    const maxUnitsBig = totalCreditsU / toRateU;
    if (maxUnitsBig < 1n) {
      const minNeeded = normalizeDecimalCredit(Number(toRateU) / Number(fromRateU), KS_ECONOMY_BENCHMARK.maxDecimals);
      return fail(`数额不足以兑换 1 ${toCurrency.name}（至少需要 ${formatCreditDisplay(minNeeded)} ${fromCurrency.name}）`);
    }
    if (maxUnitsBig > effectiveMaxBig || (hasTargetBalance && BigInt(safeTargetInt) + maxUnitsBig > effectiveMaxBig)) {
      const room = Math.max(0, effectiveMaxBalance - (hasTargetBalance ? safeTargetInt : 0));
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}（当前最多还可兑入 ${room.toLocaleString('en-US')} ${toCurrency.name}）`);
    }
    outputAmount = Number(maxUnitsBig);
    const costU = maxUnitsBig * toRateU;
    const debitScaled = (costU * _ksEconScaleBig + fromRateU - 1n) / fromRateU;
    actualDebit = _ksEconScaledBigIntToCredit(debitScaled);
    remainderInput = normalizeDecimalCredit(requestedInput - actualDebit, KS_ECONOMY_BENCHMARK.maxDecimals);
    creditValue = _ksEconScaledBigIntToCredit(costU);
  } else {
    // Plan B pure-ruler Integer -> Integer exact divisible lot exchange (GCD, zero changeCredits resurrection!)
    const reqBig = BigInt(requestedInput);
    const g = _ksEconGcdBigInt(fromRateU, toRateU);
    const stepFromBig = toRateU / g;
    const stepToBig = fromRateU / g;
    const lotsBig = reqBig / stepFromBig;
    if (lotsBig < 1n) {
      return fail(
        `数量不足 1 笔整额兑换（至少需要 ${stepFromBig.toString()} ${fromCurrency.name}，可兑 ${stepToBig.toString()} ${toCurrency.name}）`,
      );
    }
    const outputAmountBig = lotsBig * stepToBig;
    if (outputAmountBig > effectiveMaxBig || (hasTargetBalance && BigInt(safeTargetInt) + outputAmountBig > effectiveMaxBig)) {
      const room = Math.max(0, effectiveMaxBalance - (hasTargetBalance ? safeTargetInt : 0));
      return fail(`入账后将超过 ${toCurrency.name} 上限 ${effectiveMaxBalance.toLocaleString('en-US')}（当前最多还可兑入 ${room.toLocaleString('en-US')} ${toCurrency.name}）`);
    }
    const actualDebitBig = lotsBig * stepFromBig;
    const costU = outputAmountBig * toRateU;
    actualDebit = Number(actualDebitBig);
    remainderInput = Number(reqBig - actualDebitBig);
    outputAmount = Number(outputAmountBig);
    creditValue = _ksEconScaledBigIntToCredit(costU);
  }

  const remainderSuffix = remainderInput > 0
    ? `（留存 ${formatCurrencyAmount(remainderInput, fromCurrency)} ${fromCurrency.name}）`
    : '';
  const ledgerLine = `[换汇] ${formatCurrencyAmount(actualDebit, fromCurrency)} ${fromCurrency.name} -> ${formatCurrencyAmount(outputAmount, toCurrency)} ${toCurrency.name}${remainderSuffix}`;

  return {
    ok: true,
    error: '',
    fromCurrency,
    toCurrency,
    fromCreditRate,
    toCreditRate,
    requestedInput,
    actualDebit,
    remainderInput,
    outputAmount,
    changeCredits,
    creditValue,
    valueCredits: creditValue,
    rateText,
    isCrossWorld,
    isMultiHop,
    ledgerLine,
  };
}

export const computeExchangeQuote = previewCurrencyExchange;

export function computeLegacyCreditCashout(legacyCredits, primaryRate, opts = {}) {
  const rawCredits = Number(typeof legacyCredits === 'string' ? legacyCredits.trim() : legacyCredits);
  const rate = _ksEconPositiveNumber(primaryRate, 0);
  const fail = error => ({
    ok: false,
    error,
    inputCredits: Number.isFinite(rawCredits) && rawCredits > 0 ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawCredits), KS_ECONOMY_BENCHMARK.maxDecimals) : 0,
    debitCredits: 0,
    outputPrimary: 0,
    remainderCredits: Number.isFinite(rawCredits) && rawCredits > 0 ? normalizeDecimalCredit(Math.min(KS_ECONOMY_MAX_BALANCE, rawCredits), KS_ECONOMY_BENCHMARK.maxDecimals) : 0,
    roundedUpBonusCredits: 0,
    creditValue: 0,
  });

  if (!Number.isFinite(rawCredits) || rawCredits <= 0) {
    return fail('当前没有可折现的旧版留存信用点');
  }
  if (rawCredits > KS_ECONOMY_MAX_BALANCE) {
    return fail(`旧版留存信用点超出上限 ${KS_ECONOMY_MAX_BALANCE.toLocaleString('en-US')}`);
  }
  const inputCredits = normalizeDecimalCredit(rawCredits, KS_ECONOMY_BENCHMARK.maxDecimals);
  if (inputCredits <= 0) {
    return fail('当前没有可折现的旧版留存信用点');
  }
  if (rate <= 0) {
    return fail('主货币汇率配置无效');
  }

  const rawMax = Number(opts?.maxBalance);
  const effectiveMaxBalance = Number.isFinite(rawMax) && rawMax > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(rawMax))
    : KS_ECONOMY_MAX_BALANCE;
  const effectiveMaxBig = BigInt(effectiveMaxBalance);
  const hasTarget = opts?.targetBalance !== undefined && opts?.targetBalance !== null;
  const targetInt = hasTarget && Number.isFinite(Number(opts.targetBalance)) && Number(opts.targetBalance) > 0
    ? Math.min(KS_ECONOMY_MAX_BALANCE, Math.floor(Number(opts.targetBalance)))
    : 0;

  const creditsU = BigInt(Math.round(inputCredits * _ksEconScale));
  const rateU = _ksEconRateToScaledBigInt(rate);
  if (rateU <= 0n) return fail('主货币汇率配置无效');

  const outputPrimaryBig = (creditsU + rateU - 1n) / rateU;
  if (outputPrimaryBig > effectiveMaxBig || (hasTarget && BigInt(targetInt) + outputPrimaryBig > effectiveMaxBig)) {
    return fail(`折现后将超过主货币上限 ${effectiveMaxBalance.toLocaleString('en-US')}`);
  }

  const exactOutCreditsU = outputPrimaryBig * rateU;
  const bonusU = exactOutCreditsU > creditsU ? exactOutCreditsU - creditsU : 0n;
  const outputPrimary = Number(outputPrimaryBig);
  const roundedUpBonusCredits = _ksEconScaledBigIntToCredit(bonusU);

  return {
    ok: true,
    error: '',
    inputCredits,
    debitCredits: inputCredits,
    outputPrimary,
    remainderCredits: 0,
    roundedUpBonusCredits,
    creditValue: inputCredits,
  };
}

// ============================================================================
// Pure Civil Calendar Math (supports Year 0..9999 without JS Date 1900 quirk)
// ============================================================================
function _ksEconIsValidYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const maxDays = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDays;
}

function _ksEconYmdToDays(year, month, day) {
  let y = Math.trunc(year);
  const m = Math.trunc(month);
  const d = Math.trunc(day);
  if (m <= 2) y -= 1;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function _ksEconDaysToYmd(days) {
  const z = Math.trunc(days) + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  if (m <= 2) y += 1;
  return { year: y, month: m, day: d };
}

function _ksEconPad(n, width = 2) {
  return String(Math.max(0, Math.trunc(n))).padStart(width, '0');
}

function _ksEconFormatAdvancedTime(parsed, addedDays) {
  const nextDays = parsed.days + addedDays;
  const suffix = parsed.timeSuffix ? ` ${parsed.timeSuffix}` : '';
  if (parsed.format === 'day') {
    const prefix = parsed.dayPrefix || '';
    const unit = parsed.dayUnit || '天';
    return `${prefix}第${nextDays}${unit}${suffix}`;
  }
  const { year, month, day } = _ksEconDaysToYmd(nextDays);
  if (parsed.format === 'iso') {
    const yearStr = _ksEconPad(year, parsed.yearWidth || 4);
    const head = parsed.era ? `${parsed.era}${parsed.eraSep || ''}` : '';
    return `${head}${yearStr}-${_ksEconPad(month, 2)}-${_ksEconPad(day, 2)}${suffix}`;
  }
  if (parsed.format === 'cn') {
    return `${year}年${month}月${day}日${suffix}`;
  }
  const eraHead = `${parsed.era || ''}${parsed.eraYearPrefix || ''}`;
  return `${eraHead}${year}年${month}月${day}日${suffix}`;
}

const _ksEconSeasonMonthMap = Object.freeze({
  春: 3,
  夏: 6,
  秋: 9,
  冬: 12,
});

function _ksEconAreCalendarsComparable(prev, curr) {
  if (!prev || !curr) return false;
  if (prev.calendar === curr.calendar) return true;
  const prevIsEra = typeof prev.calendar === 'string' && prev.calendar.startsWith('era:');
  const currIsEra = typeof curr.calendar === 'string' && curr.calendar.startsWith('era:');
  const prevIsYmd = prev.calendar === 'ymd';
  const currIsYmd = curr.calendar === 'ymd';
  if ((prevIsEra && currIsYmd) || (prevIsYmd && currIsEra)) {
    if (Number.isInteger(prev.year) && Number.isInteger(curr.year)) {
      return Math.abs(prev.year - curr.year) <= 5;
    }
  }
  return false;
}

export function parseGameTimeDays(timeStr) {
  const raw = String(timeStr ?? '').trim();
  if (!raw) return null;

  // 1. Standard ISO: YYYY-MM-DD[ HH:mm[:ss]]
  const isoMatch = raw.match(/^(\d{1,5})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (_ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: 'ymd',
        era: '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        yearWidth: isoMatch[1].length,
        timeSuffix: isoMatch[4] || '',
        format: 'iso',
        raw,
      };
    }
  }

  // 2. Era + ISO: e.g. 甲龙历 420-03-15 or 星历152-04-01
  const eraIsoMatch = raw.match(/^([\u4e00-\u9fa5A-Za-z·]+?)(\s*)(\d{1,5})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (eraIsoMatch) {
    const era = eraIsoMatch[1].trim();
    const year = Number(eraIsoMatch[3]);
    const month = Number(eraIsoMatch[4]);
    const day = Number(eraIsoMatch[5]);
    if (era && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: `era:${era}`,
        era,
        eraSep: eraIsoMatch[2] || '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        yearWidth: eraIsoMatch[3].length,
        timeSuffix: eraIsoMatch[6] || '',
        format: 'iso',
        raw,
      };
    }
  }

  // 3. Bare Chinese date: YYYY年M月D日[ HH:mm]
  const cnMatch = raw.match(/^(\d{1,5})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (cnMatch) {
    const year = Number(cnMatch[1]);
    const month = Number(cnMatch[2]);
    const day = Number(cnMatch[3]);
    if (_ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: 'ymd',
        era: '',
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: cnMatch[4] || '',
        format: 'cn',
        raw,
      };
    }
  }

  // 4. World Era Chinese date: 菲莉亚娜3年9月14日 / 甲龙历420年3月15日 / 星历第2年4月1日
  const eraCnMatch = raw.match(/^([\u4e00-\u9fa5A-Za-z·]+?)\s*(第|K)?(\d{1,5})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (eraCnMatch) {
    const era = eraCnMatch[1].trim();
    const eraYearPrefix = eraCnMatch[2] || '';
    const year = Number(eraCnMatch[3]);
    const month = Number(eraCnMatch[4]);
    const day = Number(eraCnMatch[5]);
    if (era && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: `era:${era}`,
        era,
        eraYearPrefix,
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: eraCnMatch[6] || '',
        format: 'era',
        raw,
      };
    }
  }

  // 4b. Narrative seasonal date: e.g. 菲莉亚娜3年 · 秋 09:00 / 甲龙历422年-春季 09:00 / 入学第1年-春季 08:30
  const seasonMatch = raw.match(
    /^([\u4e00-\u9fa5A-Za-z·]{0,24}?)\s*(第|K)?(\d{1,5})\s*年[^\r\n]{0,48}?(春|夏|秋|冬)(?:[^\r\n]{0,48}?(\d{1,2}:\d{2}(?::\d{2})?))?/,
  );
  if (seasonMatch) {
    const era = seasonMatch[1].trim();
    const eraYearPrefix = seasonMatch[2] || '';
    const year = Number(seasonMatch[3]);
    const seasonChar = seasonMatch[4];
    const month = _ksEconSeasonMonthMap[seasonChar] || 0;
    const day = 15;
    if (month >= 1 && _ksEconIsValidYmd(year, month, day)) {
      return {
        ok: true,
        calendar: era ? `era:${era}` : 'ymd',
        era,
        eraYearPrefix,
        isSeasonal: true,
        season: seasonChar,
        days: _ksEconYmdToDays(year, month, day),
        year,
        month,
        day,
        timeSuffix: seasonMatch[5] || '',
        format: era ? 'era' : 'cn',
        raw,
      };
    }
  }

  // 5. Day counter: 第N天 / 第N日 (with optional leading label)
  const dayMatch = raw.match(/^(.*?)第\s*(\d{1,7})\s*(天|日)(?:\s*(\d{1,2}:\d{2}(?::\d{2})?))?/);
  if (dayMatch) {
    const dayNum = Number(dayMatch[2]);
    if (Number.isFinite(dayNum) && dayNum >= 0) {
      return {
        ok: true,
        calendar: 'day',
        era: '',
        dayPrefix: dayMatch[1] || '',
        dayUnit: dayMatch[3] || '天',
        days: Math.trunc(dayNum),
        timeSuffix: dayMatch[4] || '',
        format: 'day',
        raw,
      };
    }
  }

  return null;
}

export function computeDueAssetIncome(asset, currentGameTimeStr) {
  const safeAsset = asset && typeof asset === 'object' ? asset : {};
  const status = String(safeAsset.状态 || '').trim();
  const incomeCurrency = String(safeAsset.收益币种 || 'primary').trim() || 'primary';
  const periodIncome = Number.isFinite(Number(safeAsset.周期收益)) && Number(safeAsset.周期收益) > 0
    ? Math.round(Number(safeAsset.周期收益))
    : 0;
  const periodDays = Number.isFinite(Number(safeAsset.收益周期天数)) && Number(safeAsset.收益周期天数) >= 1
    ? Math.round(Number(safeAsset.收益周期天数))
    : 0;
  const lastSettledRaw = String(safeAsset.上次结算时间 || '').trim();
  const currRaw = String(currentGameTimeStr ?? '').trim();

  const emptyResult = (reason, extra = {}) => ({
    ok: false,
    reason,
    duePeriods: 0,
    totalIncome: 0,
    daysElapsed: 0,
    remainderDays: 0,
    needsTimeAnchor: false,
    anchorTime: '',
    incomeCurrency,
    periodIncome,
    periodDays,
    lastSettledTime: lastSettledRaw,
    nextSettledTime: lastSettledRaw,
    ...extra,
  });

  if (status !== '正常营业' && status !== '正常') {
    return emptyResult('status_not_operating');
  }
  if (periodIncome <= 0 || periodDays <= 0) {
    return emptyResult('no_periodic_income');
  }

  const parsedCurr = parseGameTimeDays(currRaw);
  if (!parsedCurr) {
    return emptyResult(!lastSettledRaw ? 'missing_last_settled_time' : 'unparseable_time');
  }

  if (!lastSettledRaw) {
    return emptyResult('missing_last_settled_time', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  const parsedLast = parseGameTimeDays(lastSettledRaw);
  if (!parsedLast) {
    return emptyResult('unparseable_last_settled_time', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  if (!_ksEconAreCalendarsComparable(parsedLast, parsedCurr)) {
    return emptyResult('calendar_mismatch', {
      ok: true,
      needsTimeAnchor: true,
      anchorTime: currRaw,
      nextSettledTime: currRaw,
    });
  }

  const daysElapsed = parsedCurr.days - parsedLast.days;
  if (daysElapsed < periodDays) {
    return {
      ok: true,
      reason: daysElapsed < 0 ? 'time_reversed' : 'not_due_yet',
      duePeriods: 0,
      totalIncome: 0,
      daysElapsed: Math.max(0, daysElapsed),
      remainderDays: Math.max(0, daysElapsed),
      needsTimeAnchor: false,
      anchorTime: '',
      incomeCurrency,
      periodIncome,
      periodDays,
      lastSettledTime: lastSettledRaw,
      nextSettledTime: lastSettledRaw,
    };
  }

  const duePeriods = Math.floor(daysElapsed / periodDays);
  const advancedDays = duePeriods * periodDays;
  const remainderDays = daysElapsed - advancedDays;
  const totalIncome = duePeriods * periodIncome;
  const nextSettledTime = parsedLast.calendar === parsedCurr.calendar
    ? _ksEconFormatAdvancedTime(parsedLast, advancedDays)
    : _ksEconFormatAdvancedTime(parsedCurr, -remainderDays);

  return {
    ok: true,
    reason: 'due',
    duePeriods,
    totalIncome,
    daysElapsed,
    remainderDays,
    needsTimeAnchor: false,
    anchorTime: '',
    incomeCurrency,
    periodIncome,
    periodDays,
    lastSettledTime: lastSettledRaw,
    nextSettledTime,
  };
}
