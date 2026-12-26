// 多世界注册表精简序列化与运行时水合器（v0.4.0 方案 A）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离内联（零 Node 专属依赖、纯确定性衍生）。

const _ksHydrateOptionalStage3Fields = Object.freeze([
  'twinRole',
  'exclusiveTwinId',
  'firstVisibleChapter',
  'openingDisplayNameByChapter',
  'defaultFormByChapter',
  'formAppearanceOverrides',
  'spoilerMaskChapters',
  'spoilerMaskUntilChapter',
  'openingMask',
  'openingMaskUntilChapter',
]);

function _ksHydrateDeepFreeze(value) {
  if (!value || typeof value !== 'object') return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) {
    _ksHydrateDeepFreeze(value[key]);
  }
  return value;
}

function _ksHydrateClonePlain(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(_ksHydrateClonePlain);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = _ksHydrateClonePlain(v);
  }
  return out;
}

function _ksHydrateEncodeSafeSvgDataUri(svg) {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
  return `data:image/svg+xml,${encoded}`;
}

export function createMonogramSvgDataUri(monogram, bg, accent) {
  const glyph = String(monogram || '?').slice(0, 2);
  const bgHex = String(bg || '#0ea5e9');
  const accentHex = String(accent || '#38bdf8');
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">',
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0%" stop-color="${bgHex}"/>`,
    `<stop offset="100%" stop-color="${accentHex}"/>`,
    '</linearGradient></defs>',
    '<rect width="128" height="128" rx="28" fill="url(#g)"/>',
    '<circle cx="102" cy="26" r="30" fill="#ffffff" fill-opacity="0.14"/>',
    '<circle cx="24" cy="108" r="22" fill="#0f172a" fill-opacity="0.18"/>',
    `<text x="64" y="79" text-anchor="middle" font-size="56" font-weight="700" fill="#ffffff" font-family="sans-serif">${glyph}</text>`,
    '</svg>',
  ].join('');
  return _ksHydrateEncodeSafeSvgDataUri(svg);
}

function _ksHydrateNormalizeAvatarCrop(value) {
  return value === 'splash' ? 'splash' : (value === 'fullbody' ? 'fullbody' : 'headshot');
}

function _ksHydrateNormalizePortraitKind(value, avatarCrop) {
  if (value === 'standing' || value === 'headshot' || value === 'splash') return value;
  const crop = _ksHydrateNormalizeAvatarCrop(avatarCrop);
  if (crop === 'splash') return 'splash';
  if (crop === 'fullbody') return 'standing';
  return 'headshot';
}

function _ksHydrateNormalizeUrlString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function _ksHydrateNormalizeStringMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const trimmed = _ksHydrateNormalizeUrlString(v);
    if (trimmed) out[k] = trimmed;
  }
  return out;
}

function _ksHydrateNormalizeOptionalNumberMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const num = Number(v);
    if (Number.isFinite(num)) out[k] = num;
  }
  return out;
}

function _ksHydratePickOptionalStage3Fields(primary, fallback = null) {
  const out = {};
  for (const key of _ksHydrateOptionalStage3Fields) {
    const val = primary?.[key] !== undefined ? primary[key] : fallback?.[key];
    if (val !== undefined) {
      out[key] = _ksHydrateClonePlain(val);
    }
  }
  return out;
}

function _ksHydrateResolveSplitVisualFields(entry, ref = null) {
  const avatarCrop = _ksHydrateNormalizeAvatarCrop(entry?.avatarCrop || ref?.avatarCrop);
  const rawAvatarUrl = _ksHydrateNormalizeUrlString(entry?.avatarUrl);
  const rawPortraitUrl = _ksHydrateNormalizeUrlString(entry?.portraitUrl);
  const rawPortraitWideUrl = _ksHydrateNormalizeUrlString(entry?.portraitWideUrl);
  const refHasSplit = Boolean(ref && ref.avatarUrl && ref.portraitUrl && ref.avatarUrl !== ref.portraitUrl);
  const isLegacyUnSplitRefCopy = Boolean(
    refHasSplit
    && !rawAvatarUrl
    && (!rawPortraitUrl || rawPortraitUrl === ref.avatarUrl),
  );

  let avatarUrl = '';
  let portraitUrl = '';
  let portraitKind = '';
  let hasCustomPortraitOverride = false;

  if (isLegacyUnSplitRefCopy) {
    avatarUrl = ref.avatarUrl;
    portraitUrl = ref.portraitUrl;
    portraitKind = _ksHydrateNormalizePortraitKind(entry?.portraitKind ?? ref.portraitKind, avatarCrop);
  } else {
    hasCustomPortraitOverride = Boolean(
      ref
      && rawPortraitUrl
      && rawPortraitUrl !== ref.portraitUrl
      && rawPortraitUrl !== ref.avatarUrl,
    );
    portraitUrl = rawPortraitUrl || ref?.portraitUrl || rawAvatarUrl || ref?.avatarUrl || '';
    avatarUrl = rawAvatarUrl
      || (hasCustomPortraitOverride ? rawPortraitUrl : '')
      || ref?.avatarUrl
      || portraitUrl
      || '';
    portraitKind = _ksHydrateNormalizePortraitKind(
      entry?.portraitKind ?? (hasCustomPortraitOverride ? undefined : ref?.portraitKind),
      avatarCrop,
    );
  }

  const formPortraits = entry?.formPortraits && typeof entry.formPortraits === 'object'
    ? _ksHydrateNormalizeStringMap(entry.formPortraits)
    : (ref?.formPortraits ? { ...ref.formPortraits } : {});
  const formAvatars = entry?.formAvatars && typeof entry.formAvatars === 'object'
    ? _ksHydrateNormalizeStringMap(entry.formAvatars)
    : (ref?.formAvatars ? { ...ref.formAvatars } : {});
  const formPortraitsWide = entry?.formPortraitsWide && typeof entry.formPortraitsWide === 'object'
    ? _ksHydrateNormalizeStringMap(entry.formPortraitsWide)
    : (ref?.formPortraitsWide ? { ...ref.formPortraitsWide } : {});

  let portraitWideUrl = rawPortraitWideUrl;
  if (!portraitWideUrl && ref) {
    if (!hasCustomPortraitOverride) {
      portraitWideUrl = _ksHydrateNormalizeUrlString(ref.portraitWideUrl);
    } else if (ref.formPortraits && ref.formPortraitsWide) {
      for (const [fKey, fUrl] of Object.entries(ref.formPortraits)) {
        if (fUrl === rawPortraitUrl && ref.formPortraitsWide[fKey]) {
          portraitWideUrl = _ksHydrateNormalizeUrlString(ref.formPortraitsWide[fKey]);
          break;
        }
      }
    }
  }

  return {
    avatarUrl,
    portraitUrl,
    portraitWideUrl,
    formAvatars,
    formPortraits,
    formPortraitsWide,
    portraitKind,
    avatarCrop,
  };
}

function _ksHydrateCompressStrings(value, primaryPrefix, token) {
  if (typeof value === 'string') {
    if (primaryPrefix && value.startsWith(primaryPrefix)) {
      return `${token}${value.slice(primaryPrefix.length)}`;
    }
    return value;
  }
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => _ksHydrateCompressStrings(item, primaryPrefix, token));
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = _ksHydrateCompressStrings(v, primaryPrefix, token);
  }
  return out;
}

function _ksHydrateExpandStrings(value, primaryPrefix, token) {
  if (typeof value === 'string') {
    if (token && primaryPrefix && value.startsWith(token)) {
      return `${primaryPrefix}${value.slice(token.length)}`;
    }
    return value;
  }
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => _ksHydrateExpandStrings(item, primaryPrefix, token));
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = _ksHydrateExpandStrings(v, primaryPrefix, token);
  }
  return out;
}

export function buildReverseCrossWorldPools(activeWorldId, registry) {
  const reg = registry && typeof registry === 'object' ? registry : {};
  const currentWorldId = String(activeWorldId || reg?.meta?.defaultWorldId || 'silver-palace').trim();
  const tokenName = reg?.meta?.defaultGachaTokenName || '跨界信标';
  const sourcesObj = reg?.crossWorldSources && typeof reg.crossWorldSources === 'object'
    ? reg.crossWorldSources
    : {};

  const otherChars = [];
  const otherCurios = [];

  for (const [srcWorldId, src] of Object.entries(sourcesObj)) {
    if (!src || typeof src !== 'object') continue;
    const worldId = src.worldId || srcWorldId;
    if (worldId === currentWorldId) continue;

    for (const ch of (Array.isArray(src.characters) ? src.characters : [])) {
      const origin = ch.originWorldId || worldId;
      if (origin === currentWorldId) continue;
      otherChars.push({
        ...ch,
        type: 'character',
        originWorldId: origin,
        originWorldName: ch.originWorldName || src.worldName || origin,
      });
    }

    for (const curio of (Array.isArray(src.curios) ? src.curios : [])) {
      const origin = curio.originWorldId || worldId;
      if (origin === currentWorldId) continue;
      otherCurios.push({
        ...curio,
        originWorldId: origin,
        originWorldName: curio.originWorldName || src.worldName || origin,
      });
    }
  }

  const sharedBase = {
    worldId: 'cross-world',
    activeWorldId: currentWorldId,
    currencyId: 'cross_beacon',
    currencyName: tokenName,
    cost: 1,
    tenPullCost: 10,
    pityGroup: 'ks_cross_world_shared',
    softPityStart: 7,
    hardPity: 10,
    pityHard: 10,
    defaultRates: {
      SSR: 5,
      SR: 20,
      R: 75,
    },
    wishConfig: {
      enabled: true,
      defaultDirectRate: 55,
    },
    duplicateConversion: {
      currencyId: 'primary',
      rates: {
        SSR: 800,
        SR: 300,
        R: 100,
      },
    },
  };

  return [
    {
      ...sharedBase,
      id: 'cross_character_up',
      poolKind: 'character_up',
      name: '跨界角色 UP 池',
      subtitle: '仅收录非当前世界的跨界同行伙伴与异界器物',
      items: [
        ...otherChars,
        ...otherCurios,
      ],
    },
    {
      ...sharedBase,
      id: 'cross_curio_mixed',
      poolKind: 'curio_mixed',
      name: '跨界奇物综合池',
      subtitle: '汇聚异界奇物装备、秘宝补给与跨界同行伙伴',
      items: [
        ...otherCurios,
        ...otherChars,
      ],
    },
  ];
}

export function serializeCompactRegistry(fullRegistry) {
  if (!fullRegistry || typeof fullRegistry !== 'object') {
    throw new Error('serializeCompactRegistry requires a valid registry object');
  }

  const urlPrefixToken = '@i/';
  const mediaHosts = _ksHydrateClonePlain(fullRegistry.mediaHosts || {
    primary: 'https://pic.91qubaobao.com',
    fallback: 'https://img.ghuaoi.cc.cd',
  });
  const primaryOrigin = String(mediaHosts.primary || 'https://pic.91qubaobao.com').replace(/\/+$/, '');
  const primaryPrefix = `${primaryOrigin}/i/`;

  const worldOrder = Array.isArray(fullRegistry.worldList) && fullRegistry.worldList.length > 0
    ? fullRegistry.worldList.map((w) => w?.id).filter(Boolean)
    : Object.keys(fullRegistry.worlds || {});

  const fullWorldsObj = fullRegistry.worlds && typeof fullRegistry.worlds === 'object'
    ? fullRegistry.worlds
    : {};
  const worldSpecialCurrencyIds = new Set();
  for (const wId of worldOrder) {
    const w = fullWorldsObj[wId];
    const specials = Array.isArray(w?.currency?.specialCurrencies) ? w.currency.specialCurrencies : [];
    for (const sc of specials) {
      if (sc?.id) worldSpecialCurrencyIds.add(sc.id);
    }
  }

  const rawDefaultBalances = fullRegistry.currencies?.defaultSpecialBalances || {};
  const defaultSpecialBalances = {
    cross_beacon: Number(rawDefaultBalances.cross_beacon ?? 10),
  };
  for (const [scId, amount] of Object.entries(rawDefaultBalances)) {
    if (!worldSpecialCurrencyIds.has(scId) && defaultSpecialBalances[scId] === undefined) {
      defaultSpecialBalances[scId] = Number(amount || 0);
    }
  }

  const meta = _ksHydrateClonePlain(fullRegistry.meta || {});
  const economyBenchmark = _ksHydrateClonePlain(fullRegistry.economyBenchmark || {});
  const existingCrossBeacon = fullRegistry.currencies?.byId?.cross_beacon;
  const crossBeaconCurrency = existingCrossBeacon && existingCrossBeacon.worldId === 'cross-world'
    ? _ksHydrateClonePlain(existingCrossBeacon)
    : {
      id: 'cross_beacon',
      name: meta.defaultGachaTokenName || '跨界信标',
      defaultAmount: Number(defaultSpecialBalances.cross_beacon ?? 10),
      creditRate: Number(economyBenchmark.crossBeaconCredits ?? 1000),
      worldId: 'cross-world',
    };

  const vf = fullRegistry.visualFallbacks || {};
  const defaultSvgGenerated = createMonogramSvgDataUri('界', '#0ea5e9', '#6366f1');
  const visualDefaults = {
    defaultAccent: vf.defaultAccent || '#38bdf8',
    defaultAccent2: vf.defaultAccent2 || '#f59e0b',
    defaultPortraitBg: vf.defaultPortraitBg || 'linear-gradient(160deg, #0f172a 0%, #1e293b 48%, #0c4a6e 100%)',
    defaultAvatarMonogram: '界',
    defaultAvatarBg: '#0ea5e9',
    defaultAvatarAccent: '#6366f1',
    ...(vf.defaultAvatarSvg && vf.defaultAvatarSvg !== defaultSvgGenerated
      ? { defaultAvatarSvg: vf.defaultAvatarSvg }
      : {}),
  };

  const core = {
    schemaVersion: 1,
    urlPrefixToken,
    meta,
    economyBenchmark,
    mediaHosts,
    defaultSpecialBalances,
    crossBeaconCurrency,
    wallpapers: _ksHydrateClonePlain(Array.isArray(vf.wallpapers) ? vf.wallpapers : []),
    visualDefaults,
    affectionStages: _ksHydrateClonePlain(Array.isArray(fullRegistry.affectionStages) ? fullRegistry.affectionStages : []),
    trustStages: _ksHydrateClonePlain(Array.isArray(fullRegistry.trustStages) ? fullRegistry.trustStages : []),
    desireStages: _ksHydrateClonePlain(Array.isArray(fullRegistry.desireStages) ? fullRegistry.desireStages : []),
    combatTiers: _ksHydrateClonePlain(fullRegistry.combatTiers || {}),
    combatTierRanks: _ksHydrateClonePlain(Array.isArray(fullRegistry.combatTierRanks) ? fullRegistry.combatTierRanks : []),
    worldOrder,
  };

  const compactWorlds = {};
  for (const wId of worldOrder) {
    const wSrc = fullWorldsObj[wId];
    if (!wSrc || typeof wSrc !== 'object') continue;
    const clonedWorld = _ksHydrateClonePlain(wSrc);

    const charById = {};
    if (Array.isArray(clonedWorld.characters)) {
      for (const ch of clonedWorld.characters) {
        if (ch && ch.id) charById[ch.id] = ch;
      }
    }

    if (Array.isArray(clonedWorld.protagonists)) {
      clonedWorld.protagonists = clonedWorld.protagonists.map((p) => {
        if (!p || typeof p !== 'object') return p;
        const refChar = p.charId ? charById[p.charId] : null;
        if (Array.isArray(p.portraitVariants)) {
          const refVariants = Array.isArray(refChar?.portraitVariants) ? refChar.portraitVariants : [];
          if (
            (!p.charId && p.portraitVariants.length === 0)
            || (refChar && JSON.stringify(p.portraitVariants) === JSON.stringify(refVariants))
          ) {
            const trimmed = { ...p };
            delete trimmed.portraitVariants;
            return trimmed;
          }
        }
        return p;
      });
    }

    if (Array.isArray(clonedWorld.characters)) {
      clonedWorld.characters = clonedWorld.characters.map((ch) => {
        if (ch && typeof ch === 'object' && Array.isArray(ch.portraitVariants) && ch.portraitVariants.length === 0) {
          const trimmed = { ...ch };
          delete trimmed.portraitVariants;
          return trimmed;
        }
        return ch;
      });
    }

    compactWorlds[wId] = _ksHydrateCompressStrings(clonedWorld, primaryPrefix, urlPrefixToken);
  }

  return { core, worlds: compactWorlds };
}

export function hydrateCompactRegistry(core, worldsMap) {
  if (!core || typeof core !== 'object') {
    throw new Error('hydrateCompactRegistry requires a valid core object');
  }

  const urlPrefixToken = typeof core.urlPrefixToken === 'string' && core.urlPrefixToken
    ? core.urlPrefixToken
    : '@i/';
  const mediaHosts = _ksHydrateClonePlain(core.mediaHosts || {
    primary: 'https://pic.91qubaobao.com',
    fallback: 'https://img.ghuaoi.cc.cd',
  });
  const primaryOrigin = String(mediaHosts.primary || 'https://pic.91qubaobao.com').replace(/\/+$/, '');
  const primaryPrefix = `${primaryOrigin}/i/`;

  const inputWorldsById = {};
  if (Array.isArray(worldsMap)) {
    for (const w of worldsMap) {
      if (w && typeof w === 'object' && w.id) {
        inputWorldsById[w.id] = w;
      }
    }
  } else if (worldsMap && typeof worldsMap === 'object') {
    for (const [k, w] of Object.entries(worldsMap)) {
      if (w && typeof w === 'object') {
        inputWorldsById[w.id || k] = w;
      }
    }
  }

  const orderedIds = [];
  const seenWorldIds = new Set();
  const coreOrder = Array.isArray(core.worldOrder) ? core.worldOrder : [];
  for (const wId of coreOrder) {
    if (wId && inputWorldsById[wId] && !seenWorldIds.has(wId)) {
      seenWorldIds.add(wId);
      orderedIds.push(wId);
    }
  }
  for (const wId of Object.keys(inputWorldsById)) {
    if (!seenWorldIds.has(wId)) {
      seenWorldIds.add(wId);
      orderedIds.push(wId);
    }
  }

  const meta = _ksHydrateClonePlain(core.meta || {});
  const economyBenchmark = _ksHydrateClonePlain(core.economyBenchmark || {});

  const worlds = {};
  const worldList = [];
  const maps = {};
  const protagonists = [];
  const characters = {};
  const currencyById = {};
  const currencyByWorld = {};
  const defaultSpecialBalances = _ksHydrateClonePlain(core.defaultSpecialBalances || { cross_beacon: 10 });
  const forumBoards = [];
  const bountyPools = [];
  const worldThemes = {};
  const characterMonograms = {};
  const eventTablesByWorld = {};
  const mergedRoleEvents = {};
  const mergedMilestones = [];
  const crossWorldSources = {};

  for (const wId of orderedIds) {
    const expandedWorld = _ksHydrateExpandStrings(inputWorldsById[wId], primaryPrefix, urlPrefixToken);
    const worldId = expandedWorld.id || wId;

    const hydratedChars = [];
    if (Array.isArray(expandedWorld.characters)) {
      for (const ch of expandedWorld.characters) {
        if (!ch || typeof ch !== 'object') continue;
        const hydratedChar = Object.prototype.hasOwnProperty.call(ch, 'portraitVariants')
          ? ch
          : { ...ch, portraitVariants: [] };
        characters[hydratedChar.id] = hydratedChar;
        hydratedChars.push(hydratedChar);

        const bg = hydratedChar.avatarBg || expandedWorld.themeColor || '#38bdf8';
        const accent = expandedWorld.accentColor || '#f59e0b';
        const monogram = hydratedChar.monogram || String(hydratedChar.displayName || hydratedChar.name || '?').slice(0, 1);
        characterMonograms[hydratedChar.id] = {
          id: hydratedChar.id,
          monogram,
          bg,
          accent,
          svgDataUri: createMonogramSvgDataUri(monogram, bg, accent),
        };
      }
    }
    expandedWorld.characters = hydratedChars;

    const hydratedProtags = [];
    if (Array.isArray(expandedWorld.protagonists)) {
      for (const p of expandedWorld.protagonists) {
        if (!p || typeof p !== 'object') continue;
        const refChar = p.charId ? characters[p.charId] : null;
        const hydratedProtag = Object.prototype.hasOwnProperty.call(p, 'portraitVariants')
          ? p
          : {
            ...p,
            portraitVariants: Array.isArray(refChar?.portraitVariants)
              ? _ksHydrateClonePlain(refChar.portraitVariants)
              : [],
          };
        protagonists.push(hydratedProtag);
        hydratedProtags.push(hydratedProtag);
      }
    }
    expandedWorld.protagonists = hydratedProtags;

    worlds[worldId] = expandedWorld;
    worldList.push(expandedWorld);

    if (Array.isArray(expandedWorld.maps)) {
      for (const m of expandedWorld.maps) {
        if (m && typeof m === 'object' && m.id) {
          maps[m.id] = { ...m, worldId: m.worldId || worldId };
        }
      }
    }

    if (expandedWorld.currency && typeof expandedWorld.currency === 'object') {
      currencyByWorld[worldId] = expandedWorld.currency;
      if (Array.isArray(expandedWorld.currency.specialCurrencies)) {
        for (const sc of expandedWorld.currency.specialCurrencies) {
          if (!sc || !sc.id) continue;
          if (!currencyById[sc.id]) {
            currencyById[sc.id] = { ...sc, worldId };
          }
          if (defaultSpecialBalances[sc.id] === undefined) {
            defaultSpecialBalances[sc.id] = Number(sc.defaultAmount || 0);
          }
        }
      }
    }

    if (Array.isArray(expandedWorld.forumBoards)) {
      for (const board of expandedWorld.forumBoards) {
        forumBoards.push({ ...board, worldId: board.worldId || worldId });
      }
    }

    if (Array.isArray(expandedWorld.bountyPools)) {
      for (const bounty of expandedWorld.bountyPools) {
        bountyPools.push({ ...bounty, worldId: bounty.worldId || worldId });
      }
    }

    worldThemes[worldId] = {
      accent: expandedWorld.themeColor || '#38bdf8',
      accent2: expandedWorld.accentColor || '#f59e0b',
      glow: 'rgba(56, 189, 248, 0.36)',
      gradient: `linear-gradient(135deg, #0f172a 0%, ${expandedWorld.themeColor || '#38bdf8'}33 55%, #0b1120 100%)`,
    };

    const tables = expandedWorld.eventTables || { roleEvents: {}, milestones: [] };
    eventTablesByWorld[worldId] = tables;
    if (tables.roleEvents && typeof tables.roleEvents === 'object') {
      Object.assign(mergedRoleEvents, tables.roleEvents);
    }
    if (Array.isArray(tables.milestones)) {
      for (const m of tables.milestones) {
        mergedMilestones.push(m);
      }
    }
  }

  if (!currencyById.cross_beacon) {
    currencyById.cross_beacon = _ksHydrateClonePlain(core.crossBeaconCurrency || {
      id: 'cross_beacon',
      name: meta.defaultGachaTokenName || '跨界信标',
      defaultAmount: 10,
      creditRate: economyBenchmark.crossBeaconCredits ?? 1000,
      worldId: 'cross-world',
    });
  }

  for (const world of worldList) {
    const poolSrc = world.crossWorldPool && typeof world.crossWorldPool === 'object'
      ? world.crossWorldPool
      : { characters: [], curios: [] };

    const normalizedChars = (Array.isArray(poolSrc.characters) ? poolSrc.characters : []).map((item) => {
      const charId = item.charId || item.targetId || item.id || '';
      const ref = characters[charId] || null;
      const forms = Array.isArray(item.forms)
        ? [...item.forms]
        : (Array.isArray(ref?.forms) ? [...ref.forms] : []);
      const visual = _ksHydrateResolveSplitVisualFields(item, ref);
      return {
        ...item,
        id: item.id || `CROSS-${charId}`,
        type: 'character',
        rarity: item.rarity || 'SSR',
        charId,
        targetId: item.targetId || charId,
        originWorldId: item.originWorldId || world.id,
        originWorldName: item.originWorldName || world.name,
        name: item.name || ref?.name || ref?.displayName || charId,
        displayName: item.displayName || ref?.displayName || ref?.name || charId,
        faction: item.faction || ref?.faction || '',
        tier: item.tier || ref?.tier || 'T4 常规战斗级·中阶',
        multiForm: typeof item.multiForm === 'boolean' ? item.multiForm : Boolean(ref?.multiForm || forms.length > 1),
        defaultForm: item.defaultForm || ref?.defaultForm || (forms[0] || ''),
        forms,
        formAvatars: visual.formAvatars,
        formPortraits: visual.formPortraits,
        formPortraitsWide: visual.formPortraitsWide,
        formUnlockChapters: item.formUnlockChapters
          ? _ksHydrateNormalizeOptionalNumberMap(item.formUnlockChapters)
          : (ref ? { ...ref.formUnlockChapters } : {}),
        avatarUrl: visual.avatarUrl,
        portraitUrl: visual.portraitUrl,
        portraitWideUrl: visual.portraitWideUrl,
        portraitKind: visual.portraitKind,
        avatarCrop: visual.avatarCrop,
        publicCodename: item.publicCodename ?? ref?.publicCodename ?? '',
        publicIdentityTag: item.publicIdentityTag ?? ref?.publicIdentityTag ?? '',
        openingDisplayName: item.openingDisplayName ?? ref?.openingDisplayName ?? '',
        openingTagline: item.openingTagline ?? ref?.openingTagline ?? '',
        openingSummary: item.openingSummary ?? ref?.openingSummary ?? '',
        phoneGreeting: item.phoneGreeting ?? ref?.phoneGreeting ?? '',
        ..._ksHydratePickOptionalStage3Fields(item, ref),
        wbProId: item.wbProId ?? ref?.wbProId ?? null,
        wbLiteId: item.wbLiteId ?? ref?.wbLiteId ?? null,
        description: item.description || ref?.summary || '',
      };
    });

    const normalizedCurios = (Array.isArray(poolSrc.curios) ? poolSrc.curios : []).map((item, idx) => ({
      ...item,
      id: item.id || `${world.idPrefix || world.id.toUpperCase()}-CURIO-${idx + 1}`,
      type: item.type || (item.slot === '装备' ? 'equipment' : item.slot === '素材' ? 'material' : 'item'),
      rarity: item.rarity || 'R',
      originWorldId: item.originWorldId || world.id,
      originWorldName: item.originWorldName || world.name,
      slot: item.slot || (item.type === 'equipment' ? '装备' : item.type === 'material' ? '素材' : '背包'),
      quality: item.quality || (item.rarity === 'SSR' ? '传说' : item.rarity === 'SR' ? '稀有' : '普通'),
      quantity: Number.isFinite(Number(item.quantity)) ? Math.max(1, Math.trunc(Number(item.quantity))) : 1,
      value: Number.isFinite(Number(item.value)) ? Math.max(0, Math.trunc(Number(item.value))) : 200,
      effects: item.effects && typeof item.effects === 'object' ? { ...item.effects } : {},
      description: item.description || '',
    }));

    crossWorldSources[world.id] = {
      worldId: world.id,
      worldName: world.name,
      characters: normalizedChars,
      curios: normalizedCurios,
    };
  }

  const vd = core.visualDefaults || {};
  const visualFallbacks = {
    defaultAccent: vd.defaultAccent || '#38bdf8',
    defaultAccent2: vd.defaultAccent2 || '#f59e0b',
    defaultAvatarSvg: vd.defaultAvatarSvg || createMonogramSvgDataUri(
      vd.defaultAvatarMonogram || '界',
      vd.defaultAvatarBg || '#0ea5e9',
      vd.defaultAvatarAccent || '#6366f1',
    ),
    defaultPortraitBg: vd.defaultPortraitBg || 'linear-gradient(160deg, #0f172a 0%, #1e293b 48%, #0c4a6e 100%)',
    worldThemes,
    characterMonograms,
    wallpapers: _ksHydrateClonePlain(Array.isArray(core.wallpapers) ? core.wallpapers : []),
  };

  const gachaPools = buildReverseCrossWorldPools(meta.defaultWorldId, {
    meta,
    crossWorldSources,
    characters,
  });

  const hydrated = {
    meta,
    economyBenchmark,
    mediaHosts,
    worlds,
    worldList,
    maps,
    protagonists,
    characters,
    currencies: {
      byId: currencyById,
      byWorld: currencyByWorld,
      defaultSpecialBalances,
    },
    forumBoards,
    bountyPools,
    gachaPools,
    crossWorldSources,
    visualFallbacks,
    affectionStages: _ksHydrateClonePlain(Array.isArray(core.affectionStages) ? core.affectionStages : []),
    trustStages: _ksHydrateClonePlain(Array.isArray(core.trustStages) ? core.trustStages : []),
    desireStages: _ksHydrateClonePlain(Array.isArray(core.desireStages) ? core.desireStages : []),
    combatTiers: _ksHydrateClonePlain(core.combatTiers || {}),
    combatTierRanks: _ksHydrateClonePlain(Array.isArray(core.combatTierRanks) ? core.combatTierRanks : []),
    eventTables: {
      roleEvents: mergedRoleEvents,
      milestones: mergedMilestones,
      byWorld: eventTablesByWorld,
    },
  };

  return _ksHydrateDeepFreeze(hydrated);
}
