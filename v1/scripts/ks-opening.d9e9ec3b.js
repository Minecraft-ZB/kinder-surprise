(() => {
  'use strict';

  const HOST = (typeof window !== 'undefined' && window.parent && window.parent !== window)
    ? window.parent
    : (typeof window !== 'undefined' ? window : globalThis);
  const DOC = HOST?.document || (typeof document !== 'undefined' ? document : null);

  const __KS_BUILD_MODE__ = 'cloud';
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

function createMonogramSvgDataUri(monogram, bg, accent) {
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

function buildReverseCrossWorldPools(activeWorldId, registry) {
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

function serializeCompactRegistry(fullRegistry) {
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

function hydrateCompactRegistry(core, worldsMap) {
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
const KS_REGISTRY = (typeof HOST !== 'undefined' && HOST && HOST.__KS_CLOUD_REGISTRY_PARTS__ ? Object.freeze(hydrateCompactRegistry(HOST.__KS_CLOUD_REGISTRY_PARTS__.core, HOST.__KS_CLOUD_REGISTRY_PARTS__.worlds)) : null);
  // KinderSurprise 统一非阻塞 MVU Host Bridge（D-04 根治模块）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

const KS_MVU_BRIDGE_VERSION = '1.2.1';

function _ksBridgeResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // 跨域隔离时回退当前窗口
    }
    return window;
  }
  return globalThis;
}

function _ksBridgeLiveContext(host, getContextFn) {
  if (typeof getContextFn === 'function') {
    try {
      const ctx = getContextFn();
      if (ctx && typeof ctx === 'object') return ctx;
    } catch {
      // 忽略外部上下文获取异常
    }
  }
  try {
    const ctx = host?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // 忽略宿主上下文读取异常
  }
  try {
    const ctx = host?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // 忽略备用上下文读取异常
  }
  return null;
}

function _ksBridgeResolveMvu(host, options) {
  if (options?.mvu && typeof options.mvu === 'object') return options.mvu;
  if (host?.Mvu && typeof host.Mvu === 'object') return host.Mvu;
  if (typeof globalThis !== 'undefined' && globalThis.Mvu && typeof globalThis.Mvu === 'object') {
    return globalThis.Mvu;
  }
  return null;
}

function _ksBridgeCloneClean(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  let cloned;
  try {
    if (typeof structuredClone === 'function') {
      cloned = structuredClone(value);
    } else {
      cloned = JSON.parse(JSON.stringify(value));
    }
  } catch {
    try {
      cloned = JSON.parse(JSON.stringify(value));
    } catch {
      cloned = Array.isArray(value) ? value.slice() : { ...value };
    }
  }
  if (cloned && typeof cloned === 'object' && '__ksFallback' in cloned) {
    delete cloned.__ksFallback;
  }
  return cloned;
}

function _ksBridgeNormalizeSwipe(message) {
  const raw = message?.swipe_id;
  if (raw === undefined || raw === null || raw === '') return 0;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

function _ksBridgeMsgIndex(context, option = {}) {
  const messages = Array.isArray(context?.chat) ? context.chat : [];
  if (messages.length === 0) return -1;
  const requested = option?.message_id;
  if (requested === undefined || requested === null || requested === 'latest') {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (!messages[i]?.is_system) return i;
    }
    return messages.length - 1;
  }
  const numeric = Number(requested);
  if (!Number.isInteger(numeric)) return -1;
  const resolved = numeric < 0 ? messages.length + numeric : numeric;
  return resolved >= 0 && resolved < messages.length ? resolved : -1;
}

function _ksBridgeReadMessageSlotRaw(message) {
  if (!message || typeof message !== 'object') return null;
  const swipe = _ksBridgeNormalizeSwipe(message);
  const slot = Array.isArray(message.variables)
    ? message.variables[swipe]
    : message.variables;
  return slot && typeof slot === 'object' && !Array.isArray(slot)
    ? slot
    : null;
}

function _ksBridgeGetStoredHostSlotRaw(context, option = {}) {
  if (!context || typeof context !== 'object') return null;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    const stored = metadata?.variables;
    return stored && typeof stored === 'object' && !Array.isArray(stored)
      ? stored
      : null;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  if (index < 0) return null;
  return _ksBridgeReadMessageSlotRaw(messages[index]);
}

function _ksBridgeMergeInitializedLorebooks(existingVal, incomingVal) {
  const hasExisting = existingVal !== undefined && existingVal !== null;
  const hasIncoming = incomingVal !== undefined && incomingVal !== null;
  if (!hasExisting) return hasIncoming ? _ksBridgeCloneClean(incomingVal) : undefined;
  if (!hasIncoming) return _ksBridgeCloneClean(existingVal);
  if (Array.isArray(existingVal) && Array.isArray(incomingVal)) {
    return [...new Set([...existingVal, ...incomingVal])];
  }
  if (typeof existingVal === 'object' && !Array.isArray(existingVal)
    && typeof incomingVal === 'object' && !Array.isArray(incomingVal)) {
    return { ..._ksBridgeCloneClean(existingVal), ..._ksBridgeCloneClean(incomingVal) };
  }
  return _ksBridgeCloneClean(incomingVal);
}

function _ksBridgePreserveEnvelope(cleaned, ...sources) {
  if (!cleaned || typeof cleaned !== 'object' || Array.isArray(cleaned)) return cleaned;
  let mergedLorebooks = cleaned.initialized_lorebooks;
  let preservedSchema = cleaned.schema;
  let preservedDisplayData = cleaned.display_data;
  let preservedDeltaData = cleaned.delta_data;

  for (const src of sources) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    if (src.initialized_lorebooks !== undefined && src.initialized_lorebooks !== null) {
      mergedLorebooks = _ksBridgeMergeInitializedLorebooks(src.initialized_lorebooks, mergedLorebooks);
    }
    if ((preservedSchema === undefined || preservedSchema === null)
      && src.schema !== undefined && src.schema !== null) {
      preservedSchema = _ksBridgeCloneClean(src.schema);
    }
    if ((preservedDisplayData === undefined || preservedDisplayData === null)
      && src.display_data && typeof src.display_data === 'object' && !Array.isArray(src.display_data)) {
      preservedDisplayData = _ksBridgeCloneClean(src.display_data);
    }
    if ((preservedDeltaData === undefined || preservedDeltaData === null)
      && src.delta_data && typeof src.delta_data === 'object' && !Array.isArray(src.delta_data)) {
      preservedDeltaData = _ksBridgeCloneClean(src.delta_data);
    }
  }

  if (mergedLorebooks !== undefined) {
    cleaned.initialized_lorebooks = mergedLorebooks;
  }
  if (preservedSchema !== undefined && preservedSchema !== null) {
    cleaned.schema = preservedSchema;
  }
  if (preservedDisplayData !== undefined && preservedDisplayData !== null) {
    cleaned.display_data = preservedDisplayData;
  }
  if (preservedDeltaData !== undefined && preservedDeltaData !== null) {
    cleaned.delta_data = preservedDeltaData;
  }
  return cleaned;
}

function _ksBridgeReadMessageSlot(message) {
  const slot = _ksBridgeReadMessageSlotRaw(message);
  return slot && slot.stat_data && typeof slot.stat_data === 'object'
    ? slot
    : null;
}

function _ksBridgeFindNearestStoredMessageData(context, startIndex) {
  const messages = Array.isArray(context?.chat) ? context.chat : [];
  const start = Math.min(messages.length - 1, Number.isInteger(startIndex) ? startIndex : messages.length - 1);
  for (let i = start; i >= 0; i -= 1) {
    if (messages[i]?.is_system) continue;
    const slot = _ksBridgeReadMessageSlot(messages[i]);
    if (slot && Object.keys(slot.stat_data).length > 0) return slot;
  }
  return null;
}

function _ksBridgeGetStoredHostData(context, option = {}) {
  if (!context || typeof context !== 'object') return null;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    const stored = metadata?.variables;
    return stored && typeof stored === 'object' && stored.stat_data && typeof stored.stat_data === 'object'
      ? stored
      : null;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  if (index < 0) return null;
  return _ksBridgeReadMessageSlot(messages[index]);
}

function _ksBridgeChatIdentity(context) {
  if (!context || typeof context !== 'object') return '';
  const meta = context.chatMetadata ?? context.chat_metadata;
  return String(
    meta?.chat_id
    ?? meta?.chatId
    ?? meta?.file_name
    ?? meta?.fileName
    ?? context.chatId
    ?? context.chat_id
    ?? (typeof context.getCurrentChatId === 'function' ? context.getCurrentChatId() : '')
    ?? '',
  );
}

function _ksBridgeCaptureTarget(host, request, getContextFn) {
  const req = request && typeof request === 'object' ? request : {};
  const context = _ksBridgeLiveContext(host, getContextFn);
  const scope = req.type === 'chat' ? 'chat' : 'message';
  const hasHostChat = Boolean(context && (scope === 'chat'
    ? (context.chatMetadata ?? context.chat_metadata)
    : (Array.isArray(context.chat) && context.chat.length > 0)));

  if (!hasHostChat) {
    const option = Object.freeze({ ...req, type: scope });
    return {
      scope,
      option,
      hasHostChat: false,
      assertCurrent() {},
    };
  }

  const chat = context.chat;
  const metadata = context.chatMetadata ?? context.chat_metadata;
  const index = scope === 'message' ? _ksBridgeMsgIndex(context, req) : -1;
  const message = scope === 'message' && index >= 0 ? chat[index] : null;
  const latestIndex = _ksBridgeMsgIndex(context, {});
  const latest = latestIndex >= 0 ? chat?.[latestIndex] : null;
  const option = Object.freeze(scope === 'chat'
    ? { ...req, type: 'chat' }
    : { ...req, type: 'message', message_id: index });
  const initialChatId = _ksBridgeChatIdentity(context);
  const initialCharId = context.characterId;
  const swipe = _ksBridgeNormalizeSwipe(message);
  const latestSwipe = _ksBridgeNormalizeSwipe(latest);
  const requestedId = req.message_id;
  const isRelativeTail = scope === 'message' && (
    requestedId === undefined
    || requestedId === null
    || requestedId === 'latest'
    || (Number.isInteger(Number(requestedId)) && Number(requestedId) < 0)
  );

  function assertCurrent() {
    const live = _ksBridgeLiveContext(host, getContextFn);
    if (!live) return;
    const liveMeta = live.chatMetadata ?? live.chat_metadata;
    const liveTailIdx = _ksBridgeMsgIndex(live, {});
    const liveTail = liveTailIdx >= 0 ? live.chat?.[liveTailIdx] : null;
    const stale = _ksBridgeChatIdentity(live) !== initialChatId
      || live.characterId !== initialCharId
      || (scope === 'chat' && (liveMeta !== metadata || !liveMeta))
      || (scope === 'message' && (
        live.chat !== chat
        || (isRelativeTail && (liveTail !== latest || _ksBridgeNormalizeSwipe(liveTail) !== latestSwipe))
        || !message
        || chat[index] !== message
        || _ksBridgeNormalizeSwipe(message) !== swipe
      ));
    if (stale) {
      const error = new Error('聊天、楼层或回复分支已切换，已取消过期的变量写入。');
      error.code = 'KS_STALE_TARGET';
      throw error;
    }
  }

  return { scope, option, hasHostChat: true, assertCurrent };
}

function _ksBridgeWriteHostSlot(context, stored, option) {
  if (!context || typeof context !== 'object') return false;
  if (option?.type === 'chat') {
    const metadata = context.chatMetadata ?? context.chat_metadata;
    if (metadata && typeof metadata === 'object') {
      metadata.variables = stored;
      return true;
    }
    return false;
  }
  const messages = Array.isArray(context.chat) ? context.chat : [];
  const index = _ksBridgeMsgIndex(context, option);
  const message = index >= 0 ? messages[index] : null;
  if (!message) return false;
  const swipe = _ksBridgeNormalizeSwipe(message);
  if (!Array.isArray(message.variables)) message.variables = [];
  const swipeCount = Math.max(1, Array.isArray(message.swipes) ? message.swipes.length : 1, swipe + 1);
  for (let slot = 0; slot < swipeCount; slot += 1) {
    if (!message.variables[slot] || typeof message.variables[slot] !== 'object') {
      message.variables[slot] = {};
    }
  }
  message.variables[swipe] = stored;
  return true;
}

function installKsMvuHostBridge(hostRef, options = {}) {
  const host = _ksBridgeResolveHost(hostRef);
  const getContextFn = typeof options?.getContext === 'function' ? options.getContext : null;
  const createFallbackStatData = typeof options?.createFallbackStatData === 'function'
    ? options.createFallbackStatData
    : () => ({});
  const debounceMs = Number.isFinite(Number(options?.debounceMs))
    ? Math.max(10, Math.trunc(Number(options.debounceMs)))
    : 120;

  const existing = host.__KS_MVU_BRIDGE__;
  if (existing && existing.installed === true && existing.version === KS_MVU_BRIDGE_VERSION) {
    const candidateMvu = _ksBridgeResolveMvu(host, options);
    if (candidateMvu && existing.mvu !== candidateMvu) {
      existing._attachMvu(candidateMvu);
    }
    existing._refCount = (existing._refCount || 1) + 1;
    return existing;
  }

  if (existing && typeof existing.uninstall === 'function') {
    try {
      existing.uninstall();
    } catch {
      // 忽略旧版本卸载异常
    }
  }

  let currentMvu = null;
  let origGet = null;
  let origReplace = null;
  let nativeGet = null;
  let nativeReplace = null;
  let pendingTimer = null;
  let pendingMetadataDirty = false;
  let installed = true;

  function clearPendingTimer() {
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  }

  function makeFallbackData() {
    let statData = {};
    try {
      const created = createFallbackStatData();
      if (created && typeof created === 'object' && !Array.isArray(created)) {
        statData = created;
      }
    } catch {
      statData = {};
    }
    return {
      stat_data: statData,
      display_data: {},
      delta_data: {},
      __ksFallback: true,
    };
  }

  function scheduleNonBlockingSave(context, scope) {
    if (!context || typeof context !== 'object') return;
    if (scope === 'chat') {
      pendingMetadataDirty = true;
      if (typeof context.saveMetadataDebounced === 'function') {
        try {
          context.saveMetadataDebounced();
        } catch {
          // 忽略防抖元数据保存异常
        }
      }
    }
    if (typeof context.saveChatDebounced === 'function') {
      try {
        context.saveChatDebounced();
        return;
      } catch {
        // 回退延迟保存
      }
    }
    if (typeof context.saveChat === 'function') {
      clearPendingTimer();
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const live = _ksBridgeLiveContext(host, getContextFn) || context;
        try {
          if (pendingMetadataDirty && typeof live?.saveMetadata === 'function') {
            pendingMetadataDirty = false;
            Promise.resolve(live.saveMetadata()).catch(() => {});
          }
          Promise.resolve(live?.saveChat?.()).catch(() => {});
        } catch {
          // 后台异步保存失败不中断交互
        }
      }, debounceMs);
      if (pendingTimer && typeof pendingTimer.unref === 'function') {
        pendingTimer.unref();
      }
    }
  }

  async function flushChatSaveImpl() {
    clearPendingTimer();
    const context = _ksBridgeLiveContext(host, getContextFn);
    if (!context || typeof context !== 'object') return false;
    let saved = false;
    if (pendingMetadataDirty && typeof context.saveMetadata === 'function') {
      pendingMetadataDirty = false;
      await context.saveMetadata();
      saved = true;
    }
    if (typeof context.saveChat === 'function') {
      await context.saveChat();
      saved = true;
    } else if (typeof context.saveChatDebounced === 'function') {
      context.saveChatDebounced();
      saved = true;
    }
    return saved;
  }

  function detachMvu() {
    if (!currentMvu) return;
    try {
      if (origGet !== null) currentMvu.getMvuData = origGet;
      if (origReplace !== null) currentMvu.replaceMvuData = origReplace;
      delete currentMvu.__ksHostBridgeInstalled;
      delete currentMvu.__ksBridgeRecord;
    } catch {
      // 忽略只读对象还原失败
    }
    currentMvu = null;
    origGet = null;
    origReplace = null;
    nativeGet = null;
    nativeReplace = null;
  }

  function getMvuDataImpl(option = {}) {
    const candidate = _ksBridgeResolveMvu(host, options);
    if (installed && candidate && candidate !== currentMvu) {
      attachMvu(candidate);
    }
    if (option?.type && option.type !== 'message' && option.type !== 'chat') {
      return nativeGet ? nativeGet(option) : makeFallbackData();
    }
    const context = _ksBridgeLiveContext(host, getContextFn);
    const stored = _ksBridgeGetStoredHostData(context, option);
    if (stored?.stat_data && typeof stored.stat_data === 'object') return stored;
    if (nativeGet) {
      try {
        const native = nativeGet(option);
        if (native?.stat_data && typeof native.stat_data === 'object') return native;
      } catch {
        // iframe helper 可能在初始化间隙抛出空聊天异常
      }
    }
    const reqId = option?.message_id;
    const isRelativeLatest = option?.type !== 'chat'
      && (reqId === undefined || reqId === null || reqId === 'latest');
    if (isRelativeLatest && context) {
      const latestIdx = _ksBridgeMsgIndex(context, option);
      const nearest = _ksBridgeFindNearestStoredMessageData(context, latestIdx - 1);
      if (nearest?.stat_data && typeof nearest.stat_data === 'object') return nearest;
    }
    return makeFallbackData();
  }

  async function replaceMvuDataImpl(data, request = {}) {
    const candidate = _ksBridgeResolveMvu(host, options);
    if (installed && candidate && candidate !== currentMvu) {
      attachMvu(candidate);
    }
    if (request?.type && request.type !== 'message' && request.type !== 'chat') {
      return nativeReplace ? (await nativeReplace(data, request)) : false;
    }
    const cleaned = _ksBridgeCloneClean(data);
    const target = _ksBridgeCaptureTarget(host, request, getContextFn);
    target.assertCurrent();

    const preserveEnvelope = request?.preserveEnvelope !== false;
    if (preserveEnvelope) {
      const preContext = _ksBridgeLiveContext(host, getContextFn);
      const existingHostSlot = _ksBridgeGetStoredHostSlotRaw(preContext, target.option);
      let existingNativeSlot = null;
      if (nativeGet) {
        try {
          existingNativeSlot = nativeGet(target.option);
        } catch {
          existingNativeSlot = null;
        }
      }
      _ksBridgePreserveEnvelope(cleaned, existingHostSlot, existingNativeSlot);
    }

    if (nativeReplace) {
      try {
        await nativeReplace(cleaned, target.option);
      } catch {
        // 原生写入失败时回退到同槽位宿主写入
      }
    }
    target.assertCurrent();

    const context = _ksBridgeLiveContext(host, getContextFn);
    if (target.hasHostChat && context) {
      const toWrite = _ksBridgeCloneClean(cleaned);
      if (preserveEnvelope) {
        const postNativeSlot = _ksBridgeGetStoredHostSlotRaw(context, target.option);
        _ksBridgePreserveEnvelope(toWrite, postNativeSlot);
      }
      _ksBridgeWriteHostSlot(context, toWrite, target.option);
    }
    target.assertCurrent();

    if (request?.flush === true) {
      await flushChatSaveImpl();
    } else if (context) {
      scheduleNonBlockingSave(context, target.scope);
    }
    target.assertCurrent();
    return true;
  }

  function attachMvu(mvuObj) {
    if (!mvuObj || typeof mvuObj !== 'object') return;
    if (currentMvu === mvuObj && mvuObj.__ksHostBridgeInstalled === true) return;
    if (currentMvu && currentMvu !== mvuObj) detachMvu();

    if (mvuObj.__ksHostBridgeInstalled === true && mvuObj.__ksBridgeRecord) {
      currentMvu = mvuObj;
      origGet = mvuObj.__ksBridgeRecord.origGet;
      origReplace = mvuObj.__ksBridgeRecord.origReplace;
      nativeGet = mvuObj.__ksBridgeRecord.nativeGet;
      nativeReplace = mvuObj.__ksBridgeRecord.nativeReplace;
      bridge.mvu = currentMvu;
      return;
    }

    currentMvu = mvuObj;
    origGet = mvuObj.getMvuData;
    origReplace = mvuObj.replaceMvuData;
    nativeGet = typeof origGet === 'function' ? origGet.bind(mvuObj) : null;
    nativeReplace = typeof origReplace === 'function' ? origReplace.bind(mvuObj) : null;

    mvuObj.getMvuData = option => getMvuDataImpl(option);
    mvuObj.replaceMvuData = (data, request) => replaceMvuDataImpl(data, request);

    try {
      Object.defineProperty(mvuObj, '__ksHostBridgeInstalled', {
        value: true,
        enumerable: false,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(mvuObj, '__ksBridgeRecord', {
        value: {
          version: KS_MVU_BRIDGE_VERSION,
          origGet,
          origReplace,
          nativeGet,
          nativeReplace,
        },
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      mvuObj.__ksHostBridgeInstalled = true;
    }
    bridge.mvu = currentMvu;
  }

  const bridge = {
    version: KS_MVU_BRIDGE_VERSION,
    host,
    mvu: null,
    _refCount: 1,
    get installed() {
      return installed;
    },
    isInstalled() {
      return installed;
    },
    _attachMvu: attachMvu,
    getMvuDataSafe: getMvuDataImpl,
    replaceMvuDataSafe: replaceMvuDataImpl,
    flushChatSave: flushChatSaveImpl,
    enqueueMutation(fn) {
      return enqueueKsMvuMutation(fn, host);
    },
    release() {
      if (!installed) return false;
      const next = Math.max(0, (Number(bridge._refCount) || 1) - 1);
      bridge._refCount = next;
      if (next <= 0) {
        bridge.uninstall();
        return true;
      }
      return false;
    },
    uninstall() {
      clearPendingTimer();
      pendingMetadataDirty = false;
      detachMvu();
      installed = false;
      bridge._refCount = 0;
      if (host.__KS_MVU_BRIDGE__ === bridge) {
        try {
          delete host.__KS_MVU_BRIDGE__;
        } catch {
          host.__KS_MVU_BRIDGE__ = undefined;
        }
      }
      if (host && typeof host === 'object' && '__KS_MVU_MUTATION_QUEUE__' in host) {
        try {
          delete host.__KS_MVU_MUTATION_QUEUE__;
        } catch {
          host.__KS_MVU_MUTATION_QUEUE__ = undefined;
        }
      }
    },
  };

  const initialMvu = _ksBridgeResolveMvu(host, options);
  if (initialMvu) {
    attachMvu(initialMvu);
  }

  try {
    Object.defineProperty(host, '__KS_MVU_BRIDGE__', {
      value: bridge,
      enumerable: false,
      configurable: true,
      writable: true,
    });
  } catch {
    host.__KS_MVU_BRIDGE__ = bridge;
  }

  return bridge;
}

function releaseKsMvuHostBridge(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__;
  if (!bridge) return false;
  if (typeof bridge.release === 'function') {
    return bridge.release();
  }
  if (typeof bridge.uninstall === 'function') {
    bridge.uninstall();
    return true;
  }
  return false;
}

function enqueueKsMvuMutation(fn, hostRef) {
  if (typeof fn !== 'function') {
    return Promise.reject(new TypeError('enqueueKsMvuMutation requires a function'));
  }
  const host = _ksBridgeResolveHost(hostRef);
  const prev = (host && host.__KS_MVU_MUTATION_QUEUE__ && typeof host.__KS_MVU_MUTATION_QUEUE__.then === 'function')
    ? host.__KS_MVU_MUTATION_QUEUE__
    : Promise.resolve();
  const run = prev.then(() => fn());
  const tail = run.then(() => undefined, () => undefined);
  if (host && typeof host === 'object') {
    try {
      Object.defineProperty(host, '__KS_MVU_MUTATION_QUEUE__', {
        value: tail,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      host.__KS_MVU_MUTATION_QUEUE__ = tail;
    }
  }
  return run;
}

function uninstallKsMvuHostBridge(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__;
  if (bridge && typeof bridge.uninstall === 'function') {
    bridge.uninstall();
    return true;
  }
  return false;
}

function getMvuDataSafe(opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.getMvuDataSafe(opts);
}

function replaceMvuDataSafe(data, opts = {}, hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.replaceMvuDataSafe(data, opts);
}

function flushChatSave(hostRef) {
  const host = _ksBridgeResolveHost(hostRef);
  const bridge = host?.__KS_MVU_BRIDGE__ || installKsMvuHostBridge(host);
  return bridge.flushChatSave();
}
  // 多世界双域图床媒体助手（主域 domestic -> 备域 CDN -> 纯色字母兜底）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖，纯安全 DOM 操作）。

const KS_MEDIA_PRIMARY_ORIGIN = 'https://pic.91qubaobao.com';
const KS_MEDIA_FALLBACK_ORIGIN = 'https://img.ghuaoi.cc.cd';

const _ksMediaFailTtlMs = 60000;
const _ksMediaPreferFallbackThreshold = 2;

function _ksMediaResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // 跨域隔离时回退当前窗口
    }
    return window;
  }
  return globalThis;
}

function _ksMediaGetCache(hostRef) {
  const host = _ksMediaResolveHost(hostRef);
  if (!host || typeof host !== 'object') {
    return {
      failedUrls: {},
      loadedUrls: {},
      primaryFailCount: 0,
      preferFallbackOrigin: false,
    };
  }
  if (!host.__KS_MEDIA_CACHE__ || typeof host.__KS_MEDIA_CACHE__ !== 'object') {
    const cache = {
      failedUrls: {},
      loadedUrls: {},
      primaryFailCount: 0,
      preferFallbackOrigin: false,
    };
    try {
      Object.defineProperty(host, '__KS_MEDIA_CACHE__', {
        value: cache,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      host.__KS_MEDIA_CACHE__ = cache;
    }
  }
  const cache = host.__KS_MEDIA_CACHE__;
  if (!cache.failedUrls || typeof cache.failedUrls !== 'object') cache.failedUrls = {};
  if (!cache.loadedUrls || typeof cache.loadedUrls !== 'object') cache.loadedUrls = {};
  if (!Number.isFinite(Number(cache.primaryFailCount))) cache.primaryFailCount = 0;
  cache.preferFallbackOrigin = Boolean(cache.preferFallbackOrigin);
  return cache;
}

function _ksMediaIsSafeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/["'()\\\s\u0000-\u001f]/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
    return false;
  }
  if (lower.startsWith('https://')) return true;
  if (lower.startsWith('http://localhost') || lower.startsWith('http://127.0.0.1')) return true;
  if (lower.startsWith('blob:')) return true;
  if (lower.startsWith('data:image/')) return true;
  return false;
}

function _ksMediaIsRecentlyFailed(cache, url, now) {
  const ts = Number(cache?.failedUrls?.[url] || 0);
  if (!ts) return false;
  if (now - ts > _ksMediaFailTtlMs) {
    delete cache.failedUrls[url];
    return false;
  }
  return true;
}

function toFallbackMediaUrl(url) {
  if (!_ksMediaIsSafeUrl(url)) return '';
  const trimmed = url.trim();
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;
  const fallbackPrefix = `${KS_MEDIA_FALLBACK_ORIGIN}/`;
  if (trimmed.startsWith(primaryPrefix)) {
    return `${fallbackPrefix}${trimmed.slice(primaryPrefix.length)}`;
  }
  if (trimmed.startsWith(fallbackPrefix)) {
    return `${primaryPrefix}${trimmed.slice(fallbackPrefix.length)}`;
  }
  return '';
}

function resolveImageCandidates(primaryUrl, hostRef) {
  if (!_ksMediaIsSafeUrl(primaryUrl)) return [];
  const trimmed = primaryUrl.trim();
  const altUrl = toFallbackMediaUrl(trimmed);
  const cache = _ksMediaGetCache(hostRef);
  const now = Date.now();

  let ordered = altUrl ? [trimmed, altUrl] : [trimmed];
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;

  if (altUrl && cache.preferFallbackOrigin && trimmed.startsWith(primaryPrefix)) {
    ordered = [altUrl, trimmed];
  } else if (altUrl) {
    const firstFailed = _ksMediaIsRecentlyFailed(cache, ordered[0], now);
    const secondFailed = _ksMediaIsRecentlyFailed(cache, ordered[1], now);
    if (firstFailed && !secondFailed) {
      ordered = [ordered[1], ordered[0]];
    }
  }

  const deduped = [];
  for (const candidate of ordered) {
    if (_ksMediaIsSafeUrl(candidate) && !deduped.includes(candidate)) {
      deduped.push(candidate);
    }
  }
  return deduped;
}

function attachDualDomainImage(imgEl, primaryUrl, options = {}) {
  if (!imgEl || typeof imgEl !== 'object') {
    return { candidates: [], state: 'monogram', cleanup() {} };
  }

  if (typeof imgEl.__ksMediaCleanup === 'function') {
    try {
      imgEl.__ksMediaCleanup();
    } catch {
      // 忽略旧监听清理异常
    }
  }

  if (!imgEl.dataset || typeof imgEl.dataset !== 'object') {
    try {
      imgEl.dataset = {};
    } catch {
      // 只读 dataset 忽略
    }
  }

  const hostRef = options.hostRef;
  const hideOnFail = options.hideOnFail !== false;
  const cache = _ksMediaGetCache(hostRef);
  const candidates = resolveImageCandidates(primaryUrl, hostRef);
  const token = (Number(imgEl.__ksMediaToken) || 0) + 1;
  imgEl.__ksMediaToken = token;

  if (options.alt !== undefined) {
    try {
      imgEl.alt = String(options.alt);
    } catch {
      // 忽略只读属性
    }
  }

  if (options.loading !== false && !imgEl.loading) {
    try {
      imgEl.loading = typeof options.loading === 'string' ? options.loading : 'lazy';
    } catch {
      // 忽略
    }
  }

  if (options.decoding !== false && !imgEl.decoding) {
    try {
      imgEl.decoding = typeof options.decoding === 'string' ? options.decoding : 'async';
    } catch {
      // 忽略
    }
  }

  function setMediaState(state) {
    try {
      if (imgEl.dataset) imgEl.dataset.ksMediaState = state;
      if (typeof imgEl.setAttribute === 'function') {
        imgEl.setAttribute('data-ks-media-state', state);
      }
    } catch {
      // 忽略
    }
  }

  function hideBrokenImg() {
    if (!hideOnFail) return;
    try {
      imgEl.hidden = true;
      if (imgEl.style) imgEl.style.display = 'none';
      if (typeof imgEl.removeAttribute === 'function') {
        imgEl.removeAttribute('src');
      } else {
        imgEl.src = '';
      }
    } catch {
      // 忽略
    }
  }

  if (candidates.length === 0) {
    setMediaState('monogram');
    hideBrokenImg();
    imgEl.__ksMediaCleanup = null;
    if (typeof options.onAllFailed === 'function') {
      options.onAllFailed(imgEl, primaryUrl);
    }
    return { candidates: [], state: 'monogram', cleanup() {} };
  }

  let idx = 0;
  let lastLoadEvent = null;
  let lastErrorEvent = null;
  let active = true;
  const fallbackPrefix = `${KS_MEDIA_FALLBACK_ORIGIN}/`;
  const primaryPrefix = `${KS_MEDIA_PRIMARY_ORIGIN}/`;

  function cleanup() {
    if (!active) return;
    active = false;
    if (typeof imgEl.removeEventListener === 'function') {
      imgEl.removeEventListener('load', onLoad);
      imgEl.removeEventListener('error', onError);
    }
    if (imgEl.onload === onLoad) imgEl.onload = null;
    if (imgEl.onerror === onError) imgEl.onerror = null;
    if (imgEl.__ksMediaCleanup === cleanup) imgEl.__ksMediaCleanup = null;
  }

  function onLoad(ev) {
    if (!active || imgEl.__ksMediaToken !== token) return;
    if (ev && ev === lastLoadEvent) return;
    lastLoadEvent = ev || null;

    if (imgEl.complete === true && typeof imgEl.naturalWidth === 'number' && imgEl.naturalWidth === 0) {
      onError(ev);
      return;
    }

    const currentUrl = candidates[idx] || '';
    if (currentUrl) {
      delete cache.failedUrls[currentUrl];
      cache.loadedUrls[currentUrl] = true;
      if (currentUrl.startsWith(primaryPrefix)) {
        cache.primaryFailCount = 0;
        cache.preferFallbackOrigin = false;
      }
    }

    const finalState = currentUrl.startsWith(fallbackPrefix) ? 'fallback' : 'loaded';
    setMediaState(finalState);
    if (typeof options.onLoaded === 'function') {
      options.onLoaded(currentUrl, imgEl, finalState);
    }
  }

  function onError(ev) {
    if (!active || imgEl.__ksMediaToken !== token) return;
    if (ev && ev === lastErrorEvent) return;
    lastErrorEvent = ev || null;

    const failedUrl = candidates[idx] || '';
    if (failedUrl) {
      cache.failedUrls[failedUrl] = Date.now();
      if (failedUrl.startsWith(primaryPrefix)) {
        cache.primaryFailCount = (Number(cache.primaryFailCount) || 0) + 1;
        if (cache.primaryFailCount >= _ksMediaPreferFallbackThreshold) {
          cache.preferFallbackOrigin = true;
        }
      }
    }

    idx += 1;
    if (idx < candidates.length) {
      const nextUrl = candidates[idx];
      setMediaState('fallback');
      imgEl.src = nextUrl;
      if (typeof options.onFallback === 'function') {
        options.onFallback(nextUrl, imgEl);
      }
      return;
    }

    cleanup();
    setMediaState('monogram');
    hideBrokenImg();
    if (typeof options.onAllFailed === 'function') {
      options.onAllFailed(imgEl, primaryUrl);
    }
  }

  imgEl.__ksMediaCleanup = cleanup;

  try {
    imgEl.hidden = false;
    if (imgEl.style && imgEl.style.display === 'none') {
      imgEl.style.display = '';
    }
  } catch {
    // 忽略
  }

  if (typeof imgEl.addEventListener === 'function') {
    imgEl.addEventListener('load', onLoad);
    imgEl.addEventListener('error', onError);
  }
  imgEl.onload = onLoad;
  imgEl.onerror = onError;

  const firstUrl = candidates[0];
  const initialState = firstUrl.startsWith(fallbackPrefix) ? 'fallback' : 'loaded';
  setMediaState(initialState);
  imgEl.src = firstUrl;

  return {
    candidates: candidates.slice(),
    state: initialState,
    cleanup,
  };
}

function _ksMediaNormalizeFormKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s·•・_\-—/\\()（）【】[\]「」『』《》〈〉:：,，.。!！?？'"“”‘’]/g, '');
}

function _ksMediaResolveRegistry(registry) {
  if (registry && typeof registry === 'object') return registry;
  if (typeof KS_REGISTRY !== 'undefined' && KS_REGISTRY && typeof KS_REGISTRY === 'object') {
    return KS_REGISTRY;
  }
  const host = _ksMediaResolveHost();
  return host?.__KS_REGISTRY__ || null;
}

function _ksMediaLookupCharacterRecord(charId, registry) {
  const id = typeof charId === 'string' ? charId.trim() : '';
  if (!id) return null;
  const reg = _ksMediaResolveRegistry(registry);
  if (!reg || typeof reg !== 'object') return null;
  if (reg.characters && typeof reg.characters === 'object' && reg.characters[id]) {
    return reg.characters[id];
  }
  if (Array.isArray(reg.protagonists)) {
    const pro = reg.protagonists.find(p => p && (p.id === id || p.charId === id)) || null;
    if (pro) {
      if (pro.charId && reg.characters && reg.characters[pro.charId]) {
        return { ...reg.characters[pro.charId], ...pro };
      }
      return pro;
    }
  }
  return null;
}

function _ksMediaLookupFormMapEntry(formMap, formName) {
  if (!formMap || typeof formMap !== 'object' || Array.isArray(formMap)) return null;
  const raw = typeof formName === 'string' ? formName.trim() : '';
  if (!raw) return null;

  if (Object.prototype.hasOwnProperty.call(formMap, raw)) {
    const val = typeof formMap[raw] === 'string' ? formMap[raw].trim() : '';
    return { key: raw, url: val };
  }

  const normTarget = _ksMediaNormalizeFormKey(raw);
  if (!normTarget) return null;

  const entries = Object.entries(formMap);
  for (const [k, v] of entries) {
    if (_ksMediaNormalizeFormKey(k) === normTarget) {
      return { key: k, url: typeof v === 'string' ? v.trim() : '' };
    }
  }

  let bestFuzzy = null;
  let bestLen = 0;
  for (const [k, v] of entries) {
    const url = typeof v === 'string' ? v.trim() : '';
    if (!url) continue;
    const normKey = _ksMediaNormalizeFormKey(k);
    if (normKey.length < 2 || normTarget.length < 2) continue;
    if (normKey.includes(normTarget) || normTarget.includes(normKey)) {
      const score = Math.min(normKey.length, normTarget.length);
      if (score > bestLen) {
        bestLen = score;
        bestFuzzy = { key: k, url };
      }
    }
  }
  return bestFuzzy;
}

function _ksMediaIsKnownDistinctForm(ch, formKey) {
  const normTarget = _ksMediaNormalizeFormKey(formKey);
  if (!normTarget || !ch || typeof ch !== 'object') return false;
  const defaultNorm = _ksMediaNormalizeFormKey(ch.defaultForm);
  if (defaultNorm && (defaultNorm === normTarget || defaultNorm.includes(normTarget) || normTarget.includes(defaultNorm))) {
    return false;
  }
  const known = [];
  if (Array.isArray(ch.forms)) {
    for (const f of ch.forms) {
      if (typeof f === 'string' && f.trim()) known.push(f.trim());
    }
  }
  if (ch.formPortraits && typeof ch.formPortraits === 'object') {
    for (const k of Object.keys(ch.formPortraits)) {
      if (k && k.trim()) known.push(k.trim());
    }
  }
  for (const k of known) {
    const nk = _ksMediaNormalizeFormKey(k);
    if (!nk) continue;
    if (nk === normTarget) return true;
    if (nk.length >= 2 && normTarget.length >= 2 && (nk.includes(normTarget) || normTarget.includes(nk))) {
      return true;
    }
  }
  return false;
}

function getCharacterPortraitUrl(charId, formName, registry) {
  const ch = _ksMediaLookupCharacterRecord(charId, registry);
  if (!ch || typeof ch !== 'object') return '';

  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formMap = ch.formPortraits && typeof ch.formPortraits === 'object' ? ch.formPortraits : null;

  let chosen = '';
  if (formKey && formMap && typeof formMap[formKey] === 'string' && formMap[formKey].trim()) {
    chosen = formMap[formKey].trim();
  } else if (!formKey && ch.defaultForm && formMap && typeof formMap[ch.defaultForm] === 'string' && formMap[ch.defaultForm].trim()) {
    chosen = formMap[ch.defaultForm].trim();
  } else if (typeof ch.portraitUrl === 'string' && ch.portraitUrl.trim()) {
    chosen = ch.portraitUrl.trim();
  } else if (typeof ch.avatarUrl === 'string' && ch.avatarUrl.trim()) {
    chosen = ch.avatarUrl.trim();
  }

  return _ksMediaIsSafeUrl(chosen) ? chosen : '';
}

function getCharacterWidePortraitUrl(charId, formName, registry) {
  const ch = _ksMediaLookupCharacterRecord(charId, registry);
  if (!ch || typeof ch !== 'object') return '';

  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formWideMap = ch.formPortraitsWide && typeof ch.formPortraitsWide === 'object'
    ? ch.formPortraitsWide
    : null;
  const hasWideMapEntries = Boolean(formWideMap && Object.keys(formWideMap).length > 0);
  const baseWide = typeof ch.portraitWideUrl === 'string' ? ch.portraitWideUrl.trim() : '';

  let chosen = '';
  if (formKey) {
    const hit = hasWideMapEntries ? _ksMediaLookupFormMapEntry(formWideMap, formKey) : null;
    if (hit) {
      chosen = hit.url;
    } else if (hasWideMapEntries && _ksMediaIsKnownDistinctForm(ch, formKey)) {
      chosen = '';
    } else {
      chosen = baseWide;
    }
  } else {
    const defaultHit = (hasWideMapEntries && ch.defaultForm)
      ? _ksMediaLookupFormMapEntry(formWideMap, ch.defaultForm)
      : null;
    if (defaultHit) {
      chosen = defaultHit.url;
    } else {
      chosen = baseWide;
    }
  }

  return _ksMediaIsSafeUrl(chosen) ? chosen : '';
}

function getCharacterAvatarCrop(charId, registry) {
  const id = typeof charId === 'string' ? charId.trim() : '';
  if (!id) return 'headshot';
  const reg = _ksMediaResolveRegistry(registry);
  let ch = reg?.characters?.[id];
  if (!ch && Array.isArray(reg?.protagonists)) {
    const pro = reg.protagonists.find(p => p && (p.id === id || p.charId === id)) || null;
    ch = pro && pro.avatarCrop ? pro : (pro?.charId ? reg?.characters?.[pro.charId] : pro);
  }
  return ch?.avatarCrop === 'splash' ? 'splash' : (ch?.avatarCrop === 'fullbody' ? 'fullbody' : 'headshot');
}

const _ksMediaIntimateGroups = new Set([
  'intimate_preview',
  'intimate_s1',
  'intimate_s2',
  'intimate_s3',
]);

function _ksMediaIsIntimateGroup(group) {
  return _ksMediaIntimateGroups.has(String(group || '').trim());
}

function _ksMediaIsVariantSafe(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.safe === false) return false;
  if (_ksMediaIsIntimateGroup(item.group)) return false;
  return true;
}

function _ksMediaResolveBaseVerticalForForm(ch, charId, formName, reg) {
  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const formMap = ch?.formPortraits && typeof ch.formPortraits === 'object' ? ch.formPortraits : null;
  if (formKey && formMap) {
    const hit = _ksMediaLookupFormMapEntry(formMap, formKey);
    if (hit && _ksMediaIsSafeUrl(hit.url)) return hit.url.trim();
  }
  return getCharacterPortraitUrl(charId, formKey, reg);
}

function getCharacterVariantCatalog(charId, formName, options = {}, registry) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedReg = _ksMediaResolveRegistry(registry || opts.registry);
  const ch = _ksMediaLookupCharacterRecord(charId, resolvedReg);
  if (!ch || typeof ch !== 'object') return [];

  const safeMode = Boolean(opts.safeMode);
  const includeDefault = opts.includeDefault !== false;
  const formKey = typeof formName === 'string' ? formName.trim() : '';
  const effectiveForm = formKey || (typeof ch.defaultForm === 'string' ? ch.defaultForm.trim() : '');
  const normEffectiveForm = _ksMediaNormalizeFormKey(effectiveForm);

  const rawVariants = Array.isArray(ch.portraitVariants) ? ch.portraitVariants : [];
  const filtered = [];
  const seenIds = new Set();
  let hasBaseMaskPair = false;

  for (const item of rawVariants) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || id === 'default' || seenIds.has(id)) continue;

    const rawScope = typeof item.formScope === 'string' ? item.formScope.trim() : '';
    if (rawScope) {
      const normScope = _ksMediaNormalizeFormKey(rawScope);
      if (!normEffectiveForm || normScope !== normEffectiveForm) continue;
    }

    const isSafe = _ksMediaIsVariantSafe(item);
    if (safeMode && !isSafe) continue;

    const vUrl = _ksMediaIsSafeUrl(item.v) ? item.v.trim() : '';
    const hUrl = _ksMediaIsSafeUrl(item.h) ? item.h.trim() : '';
    if (!vUrl && !hUrl) continue;

    const pairKey = typeof item.pairKey === 'string' ? item.pairKey.trim() : '';
    const masked = item.masked === true;
    if (pairKey === 'base' && masked) hasBaseMaskPair = true;

    seenIds.add(id);
    filtered.push({
      id,
      key: (typeof item.key === 'string' && item.key.trim()) ? item.key.trim() : id,
      label: (typeof item.label === 'string' && item.label.trim()) ? item.label.trim() : id,
      group: (typeof item.group === 'string' && item.group.trim()) ? item.group.trim() : 'wardrobe',
      safe: isSafe,
      masked,
      formScope: rawScope,
      pairKey,
      v: vUrl,
      h: hUrl,
      isDefault: false,
    });
  }

  const catalog = [];
  if (includeDefault) {
    const baseV = _ksMediaResolveBaseVerticalForForm(ch, charId, formKey, resolvedReg);
    const baseH = getCharacterWidePortraitUrl(charId, formKey, resolvedReg);
    if (baseV || baseH || filtered.length > 0) {
      catalog.push({
        id: 'default',
        key: 'base',
        label: '默认常服',
        group: 'base',
        safe: true,
        masked: false,
        formScope: effectiveForm,
        pairKey: hasBaseMaskPair ? 'base' : '',
        v: baseV,
        h: baseH,
        isDefault: true,
      });
    }
  }

  for (const entry of filtered) {
    catalog.push(entry);
  }
  return catalog;
}

function _ksMediaCollectActiveStateText(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === false || v === 0 || v === null || v === undefined || v === '') continue;
    parts.push(String(k));
    if (typeof v === 'string' && v.trim()) {
      parts.push(v.trim());
    }
  }
  return parts.join(' ');
}

function _ksMediaPickVariant(candidates, { safeMode = false, preferMasked = null } = {}) {
  const usable = (Array.isArray(candidates) ? candidates : []).filter((item) => {
    if (!item || typeof item !== 'object' || !item.id) return false;
    if (safeMode && !_ksMediaIsVariantSafe(item)) return false;
    return true;
  });
  if (usable.length === 0) return null;
  if (typeof preferMasked === 'boolean') {
    const exactMask = usable.find((item) => Boolean(item.masked) === preferMasked);
    if (exactMask) return exactMask;
  } else {
    const unmasked = usable.find((item) => item.masked !== true);
    if (unmasked) return unmasked;
  }
  return usable[0];
}

function _ksMediaHasPendingClimax(charId, plotState) {
  const pending = plotState?.待处理事件;
  if (!pending || typeof pending !== 'object') return false;
  const id = typeof charId === 'string' ? charId.trim() : '';
  for (const [k, v] of Object.entries(pending)) {
    if (!v) continue;
    const keyStr = String(k || '');
    if (!keyStr.includes('高潮')) continue;
    if (!id || keyStr.includes(id)) return true;
  }
  return false;
}

function resolveAutoVariantId(charId, roleState, worldState, catalog, options = {}) {
  const list = Array.isArray(catalog) ? catalog.filter((x) => x && typeof x === 'object' && x.id) : [];
  if (list.length === 0) return 'default';

  const opts = options && typeof options === 'object' ? options : {};
  const safeMode = Boolean(opts.safeMode);
  const preferMasked = typeof opts.preferMasked === 'boolean' ? opts.preferMasked : null;
  const defaultItem = list.find((x) => x.isDefault || x.id === 'default') || list[0];
  const defaultId = defaultItem.id;
  const pickOpts = { safeMode, preferMasked };

  const role = roleState && typeof roleState === 'object' ? roleState : {};
  const world = worldState && typeof worldState === 'object' ? worldState : {};
  const plotState = opts.plotState || world.剧情状态 || null;

  const rawDesire = Number(role.情欲度 ?? role.desire ?? 0);
  const desire = Number.isFinite(rawDesire) ? rawDesire : 0;
  const desireStage = String(role._情欲阶段 || role.desireStage || '').trim();
  const instant = role.即时状态 && typeof role.即时状态 === 'object' ? role.即时状态 : {};
  const instantText = _ksMediaCollectActiveStateText(instant);
  const worldMode = String(world.模式 ?? world.mode ?? '').trim();

  if (!safeMode) {
    const isClimaxOrAfterglow = Boolean(
      opts.isClimax
      || opts.isAfterglow
      || desire >= 100
      || desireStage.includes('高潮')
      || instant.高潮 === true
      || instant.高潮爆发 === true
      || instant.高潮余韵 === true
      || instant.余韵 === true
      || instant.climax === true
      || instant.afterglow === true
      || /(?:高潮|余韵|绝顶|失神|事后余温)/.test(instantText)
      || _ksMediaHasPendingClimax(charId, plotState),
    );
    if (isClimaxOrAfterglow) {
      for (const grp of ['intimate_s3', 'intimate_s2', 'intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }

    const isIntimateActive = Boolean(
      instant.性爱进行中 === true
      || instant.亲密进行中 === true
      || instant.sexInProgress === true
      || worldMode === '性爱场景'
      || worldMode === '亲密场景'
      || desire >= 70,
    );
    if (isIntimateActive) {
      for (const grp of ['intimate_s2', 'intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }

    if (desire >= 40) {
      for (const grp of ['intimate_s1', 'intimate_preview']) {
        const hit = _ksMediaPickVariant(list.filter((x) => x.group === grp), pickOpts);
        if (hit) return hit.id;
      }
    }
  }

  const safeList = list.filter((x) => _ksMediaIsVariantSafe(x) && !x.isDefault && x.id !== 'default');
  if (safeList.length > 0) {
    const locObj = world.地点 && typeof world.地点 === 'object' ? world.地点 : {};
    const ctxText = [
      locObj.显示名,
      locObj.name,
      role.所在地点,
      world.时间点,
      world.time,
      world.天气,
      world.季节,
      world.当前场景,
      instantText,
      opts.sceneText,
    ]
      .filter((v) => typeof v === 'string' && v.trim())
      .join(' ');

    if (ctxText) {
      const matchByKeys = (wantedKeys) => {
        for (const k of wantedKeys) {
          const hit = _ksMediaPickVariant(
            safeList.filter((x) => x.key === k || String(x.id || '').endsWith(`_${k}`)),
            { safeMode: true, preferMasked },
          );
          if (hit) return hit.id;
        }
        return '';
      };

      if (/(?:温泉|澡堂|浴池|浴室|沐浴|泡澡|水疗|浴后|洗浴|泡汤)/.test(ctxText)) {
        const hitId = matchByKeys(['bath', 'masked_bath']);
        if (hitId) return hitId;
      }
      if (/(?:清晨|刚起床|醒来|赖床|晨起|早起)/.test(ctxText)) {
        const hitId = matchByKeys(['wakeup', 'sleep', 'sleep_bed']);
        if (hitId) return hitId;
      }
      if (/(?:入睡|熟睡|睡眠|午睡|打盹|小憩|就寝|睡梦)/.test(ctxText)) {
        const hitId = matchByKeys(['sleep', 'sleep_bed', 'nap', 'nap_desk', 'nap_sun', 'wakeup']);
        if (hitId) return hitId;
      }
      if (/(?:冬季|冬夜|冬日|严冬|大雪|暴雪|降雪|雪地|雪原|积雪|寒冬|极地|风雪|冬雪)/.test(ctxText)) {
        const hitId = matchByKeys(['winter', 'winter_masked', 'mood_winter']);
        if (hitId) return hitId;
      }
      if (/(?:海滩|海边|泳池|游泳|海滨|沙滩|盛夏|夏日海|泳装|日光浴)/.test(ctxText)) {
        const hitId = matchByKeys(['summer']);
        if (hitId) return hitId;
      }
    }
  }

  return defaultId;
}

function resolveMaskToggledVariant(currentVariant, targetMasked, catalog) {
  const list = Array.isArray(catalog) ? catalog.filter((x) => x && typeof x === 'object' && x.id) : [];
  if (list.length === 0) return null;

  const cur = typeof currentVariant === 'string'
    ? (list.find((x) => x.id === currentVariant) || list[0])
    : (currentVariant && typeof currentVariant === 'object'
      ? (list.find((x) => x.id === currentVariant.id) || currentVariant)
      : list[0]);

  const wantMasked = typeof targetMasked === 'boolean' ? targetMasked : !Boolean(cur?.masked);

  // 1. Exact 1-to-1 pairKey toggle
  const curPairKey = typeof cur?.pairKey === 'string' ? cur.pairKey.trim() : '';
  if (curPairKey) {
    const paired = list.find(
      (item) => typeof item.pairKey === 'string'
        && item.pairKey.trim() === curPairKey
        && Boolean(item.masked) === wantMasked,
    );
    if (paired) return paired;
  }

  // 2. Smooth unpaired fallback within target mask state
  const targetPool = list.filter((item) => Boolean(item.masked) === wantMasked);
  if (targetPool.length === 0) return cur || list[0];

  const curSafe = _ksMediaIsVariantSafe(cur);
  const curGroup = String(cur?.group || '').trim();

  // 2a. Exact same group + same safety
  const sameGroupSameSafe = targetPool.find(
    (item) => String(item.group || '').trim() === curGroup && _ksMediaIsVariantSafe(item) === curSafe,
  );
  if (sameGroupSameSafe) return sameGroupSameSafe;

  // 2b. If current is intimate (unsafe), stay within intimate family if available
  if (!curSafe) {
    const intimateSame = targetPool.find((item) => !_ksMediaIsVariantSafe(item));
    if (intimateSame) return intimateSame;
  }

  // 2c. Prefer canonical base/default variant in target mask state
  const baseTarget = targetPool.find(
    (item) => item.pairKey === 'base' || item.isDefault || item.id === 'default' || item.group === 'base' || item.group === 'masked_sfw',
  );
  if (baseTarget) return baseTarget;

  // 2d. Prefer same safety status, then first available in target mask state
  const sameSafeFallback = targetPool.find((item) => _ksMediaIsVariantSafe(item) === curSafe);
  return sameSafeFallback || targetPool[0];
}
  // 多世界共享经济与资产换算助手（纯 ESM 零依赖，无 DOM 写操作）
// 兼容 Node >=22 ESM 直接导入与 tools/build.mjs 构建期 export 剥离内联注入。

const KS_ECONOMY_BENCHMARK = Object.freeze({
  id: 'standard_credit',
  name: '标准信用点',
  symbol: '◈',
  allowDecimal: true,
  maxDecimals: 4,
  crossBeaconCredits: 1000,
  benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
});

const KS_ECONOMY_MAX_BALANCE = 999999999;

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

function normalizeDecimalCredit(value, maxDecimals = 4) {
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

function formatCreditDisplay(value, maxDecimals = 4) {
  const dec = Number.isFinite(Number(maxDecimals))
    ? Math.max(0, Math.min(6, Math.trunc(Number(maxDecimals))))
    : 4;
  const normalized = normalizeDecimalCredit(value, dec);
  if (normalized === 0) return '0';
  if (dec === 0) return String(Math.round(normalized));
  return normalized.toFixed(dec).replace(/\.?0+$/, '');
}

function formatCurrencyAmount(amount, currencyDef = null, opts = {}) {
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

function listAllCurrencies(registry = null, activeWorldId = '') {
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

function getCurrencyRate(currencyId, worldCfg = null, registry = null) {
  const def = _ksEconResolveCurrencyDef(currencyId, worldCfg, registry);
  return def ? _ksEconPositiveNumber(def.creditRate, 0) : 0;
}

function convertToCredits(amount, currencyId = 'primary', worldCfg = null, registry = null) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const rate = getCurrencyRate(currencyId, worldCfg, registry);
  if (rate <= 0) return 0;
  return normalizeDecimalCredit(num * rate, KS_ECONOMY_BENCHMARK.maxDecimals);
}

function computePortfolioCredits(statData = {}, worldCfg = null, registry = null) {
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

function previewCurrencyExchange({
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

const computeExchangeQuote = previewCurrencyExchange;

function computeLegacyCreditCashout(legacyCredits, primaryRate, opts = {}) {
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

function parseGameTimeDays(timeStr) {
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

function computeDueAssetIncome(asset, currentGameTimeStr) {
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
  // CCv3 <-> TavernHelper WorldbookEntry 无损转换与云端世界书分片印章编解码器（v0.4.1 方案 A 第二期）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离内联（零 Node 专属依赖、100% 匹配 JS-Slash-Runner 4.13.0）。

const KS_CLOUD_WB_STAMP_UID = 16;
const KS_CLOUD_WB_STAMP_COMMENT = '[系统]云端世界书分片印章';

const KS_WB_IMPLICIT_KEYS = Object.freeze([
  'addMemo',
  'caseSensitive',
  'matchWholeWords',
  'useGroupScoring',
  'group',
  'groupOverride',
  'groupWeight',
  'automationId',
  'ignoreBudget',
  'outletName',
  'triggers',
  'matchPersonaDescription',
  'matchCharacterDescription',
  'matchCharacterPersonality',
  'matchCharacterDepthPrompt',
  'matchScenario',
  'matchCreatorNotes',
  'characterFilter',
]);

const _ksWbCodecSecondaryLogicList = Object.freeze(['and_any', 'not_all', 'not_any', 'and_all']);
const _ksWbCodecSecondaryLogicToNum = Object.freeze({
  and_any: 0,
  not_all: 1,
  not_any: 2,
  and_all: 3,
});

const _ksWbCodecPositionNumToType = Object.freeze({
  0: 'before_character_definition',
  1: 'after_character_definition',
  2: 'before_author_note',
  3: 'after_author_note',
  4: 'at_depth',
  5: 'before_example_messages',
  6: 'after_example_messages',
  7: 'outlet',
});

const _ksWbCodecPositionTypeToNum = Object.freeze({
  before_character_definition: 0,
  after_character_definition: 1,
  before_author_note: 2,
  after_author_note: 3,
  at_depth: 4,
  before_example_messages: 5,
  after_example_messages: 6,
  outlet: 7,
});

const _ksWbCodecRoleNumToName = Object.freeze(['system', 'user', 'assistant']);
const _ksWbCodecRoleNameToNum = Object.freeze({
  system: 0,
  user: 1,
  assistant: 2,
});

const _ksWbCodecDefaultEntryKeyOrder = Object.freeze([
  'id',
  'keys',
  'secondary_keys',
  'comment',
  'content',
  'constant',
  'selective',
  'insertion_order',
  'enabled',
  'position',
  'use_regex',
  'extensions',
]);

function _ksWbCodecCloneStringArray(arr) {
  return Array.isArray(arr) ? arr.map((item) => String(item)) : [];
}

function _ksWbCodecNormalizeCharacterFilter(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { isExclude: false, names: [], tags: [] };
  }
  return {
    isExclude: Boolean(raw.isExclude ?? raw.is_exclude),
    names: _ksWbCodecCloneStringArray(raw.names),
    tags: _ksWbCodecCloneStringArray(raw.tags),
  };
}

function _ksWbCodecSortPlainObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const out = {};
  const keys = Object.keys(obj).sort((a, b) => a.localeCompare(b));
  for (const k of keys) {
    const v = obj[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = _ksWbCodecSortPlainObject(v);
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) => (item && typeof item === 'object' && !Array.isArray(item)
        ? _ksWbCodecSortPlainObject(item)
        : item));
    } else {
      out[k] = v;
    }
  }
  return out;
}

function _ksWbCodecArrayEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function ccv3EntryToTavernHelperEntry(e) {
  const src = e && typeof e === 'object' ? e : {};
  const ext = src.extensions && typeof src.extensions === 'object' ? src.extensions : {};

  const strategyType = src.constant
    ? 'constant'
    : (ext.vectorized ? 'vectorized' : 'selective');

  const secLogicIdx = Number.isInteger(ext.selectiveLogic) ? ext.selectiveLogic : 0;
  const secLogic = _ksWbCodecSecondaryLogicList[secLogicIdx] || 'and_any';

  const posNum = typeof ext.position === 'number'
    ? ext.position
    : (src.position === 'before_char' ? 0 : 1);
  const posType = _ksWbCodecPositionNumToType[posNum] || 'after_character_definition';

  const roleIdx = Number.isInteger(ext.role) ? ext.role : 0;
  const roleName = _ksWbCodecRoleNumToName[roleIdx] || 'system';

  const probability = ext.useProbability === false
    ? 100
    : (typeof ext.probability === 'number' ? ext.probability : 100);

  const delayUntil = typeof ext.delay_until_recursion === 'number' && ext.delay_until_recursion > 0
    ? ext.delay_until_recursion
    : (ext.delay_until_recursion === true ? 1 : null);

  return {
    uid: Number(src.id),
    name: String(src.comment || ''),
    enabled: Boolean(src.enabled),
    strategy: {
      type: strategyType,
      keys: _ksWbCodecCloneStringArray(src.keys),
      keys_secondary: {
        logic: secLogic,
        keys: _ksWbCodecCloneStringArray(src.secondary_keys),
      },
      scan_depth: typeof ext.scan_depth === 'number' ? ext.scan_depth : 'same_as_global',
    },
    position: {
      type: posType,
      role: roleName,
      depth: typeof ext.depth === 'number' ? ext.depth : 4,
      order: typeof src.insertion_order === 'number' ? src.insertion_order : 100,
    },
    content: String(src.content || ''),
    probability,
    recursion: {
      prevent_incoming: Boolean(ext.exclude_recursion),
      prevent_outgoing: Boolean(ext.prevent_recursion),
      delay_until: delayUntil,
    },
    effect: {
      sticky: typeof ext.sticky === 'number' && ext.sticky > 0 ? ext.sticky : null,
      cooldown: typeof ext.cooldown === 'number' && ext.cooldown > 0 ? ext.cooldown : null,
      delay: typeof ext.delay === 'number' && ext.delay > 0 ? ext.delay : null,
    },
    addMemo: true,
    caseSensitive: ext.case_sensitive ?? null,
    matchWholeWords: ext.match_whole_words ?? null,
    useGroupScoring: Boolean(ext.use_group_scoring),
    group: String(ext.group ?? ''),
    groupOverride: Boolean(ext.group_override),
    groupWeight: typeof ext.group_weight === 'number' ? ext.group_weight : 100,
    automationId: String(ext.automation_id ?? ''),
    ignoreBudget: Boolean(ext.ignore_budget),
    outletName: String(ext.outlet_name ?? ''),
    triggers: _ksWbCodecCloneStringArray(ext.triggers),
    matchPersonaDescription: Boolean(ext.match_persona_description),
    matchCharacterDescription: Boolean(ext.match_character_description),
    matchCharacterPersonality: Boolean(ext.match_character_personality),
    matchCharacterDepthPrompt: Boolean(ext.match_character_depth_prompt),
    matchScenario: Boolean(ext.match_scenario),
    matchCreatorNotes: Boolean(ext.match_creator_notes),
    characterFilter: _ksWbCodecNormalizeCharacterFilter(ext.characterFilter ?? ext.character_filter),
  };
}

function tavernHelperEntryToCcv3Entry(thEntry, options = {}) {
  const src = thEntry && typeof thEntry === 'object' ? thEntry : {};
  const opts = options && typeof options === 'object' ? options : {};
  const strategy = src.strategy && typeof src.strategy === 'object' ? src.strategy : {};
  const keysSec = strategy.keys_secondary && typeof strategy.keys_secondary === 'object'
    ? strategy.keys_secondary
    : {};
  const pos = src.position && typeof src.position === 'object' ? src.position : {};
  const rec = src.recursion && typeof src.recursion === 'object' ? src.recursion : {};
  const eff = src.effect && typeof src.effect === 'object' ? src.effect : {};

  const strategyType = String(strategy.type || 'selective');
  const isConstant = strategyType === 'constant';
  const isVectorized = strategyType === 'vectorized';
  const secondaryKeys = _ksWbCodecCloneStringArray(keysSec.keys);
  const isSelective = typeof opts.selective === 'boolean'
    ? opts.selective
    : secondaryKeys.length > 0;

  const posNum = Object.prototype.hasOwnProperty.call(_ksWbCodecPositionTypeToNum, pos.type)
    ? _ksWbCodecPositionTypeToNum[pos.type]
    : 1;
  const topPosition = posNum === 0 ? 'before_char' : 'after_char';

  const roleNum = Object.prototype.hasOwnProperty.call(_ksWbCodecRoleNameToNum, pos.role)
    ? _ksWbCodecRoleNameToNum[pos.role]
    : 0;

  const secLogicNum = Object.prototype.hasOwnProperty.call(_ksWbCodecSecondaryLogicToNum, keysSec.logic)
    ? _ksWbCodecSecondaryLogicToNum[keysSec.logic]
    : 0;

  const scanDepth = typeof strategy.scan_depth === 'number' ? strategy.scan_depth : null;
  const delayUntil = typeof rec.delay_until === 'number' && rec.delay_until > 0
    ? rec.delay_until
    : false;
  const probability = typeof src.probability === 'number' ? src.probability : 100;
  const displayIndex = typeof opts.displayIndex === 'number'
    ? opts.displayIndex
    : (typeof src.uid === 'number' ? src.uid : 0);

  const extensions = {
    position: posNum,
    exclude_recursion: Boolean(rec.prevent_incoming),
    display_index: displayIndex,
    probability,
    useProbability: true,
    depth: typeof pos.depth === 'number' ? pos.depth : 4,
    selectiveLogic: secLogicNum,
    outlet_name: String(src.outletName ?? ''),
    group: String(src.group ?? ''),
    group_override: Boolean(src.groupOverride),
    group_weight: typeof src.groupWeight === 'number' ? src.groupWeight : 100,
    prevent_recursion: Boolean(rec.prevent_outgoing),
    delay_until_recursion: delayUntil,
    scan_depth: scanDepth,
    match_whole_words: src.matchWholeWords ?? null,
    use_group_scoring: Boolean(src.useGroupScoring),
    case_sensitive: src.caseSensitive ?? null,
    automation_id: String(src.automationId ?? ''),
    role: roleNum,
    vectorized: isVectorized,
    sticky: typeof eff.sticky === 'number' && eff.sticky > 0 ? eff.sticky : null,
    cooldown: typeof eff.cooldown === 'number' && eff.cooldown > 0 ? eff.cooldown : null,
    delay: typeof eff.delay === 'number' && eff.delay > 0 ? eff.delay : null,
    match_persona_description: Boolean(src.matchPersonaDescription),
    match_character_description: Boolean(src.matchCharacterDescription),
    match_character_personality: Boolean(src.matchCharacterPersonality),
    match_character_depth_prompt: Boolean(src.matchCharacterDepthPrompt),
    match_scenario: Boolean(src.matchScenario),
    match_creator_notes: Boolean(src.matchCreatorNotes),
    triggers: _ksWbCodecCloneStringArray(src.triggers),
    ignore_budget: Boolean(src.ignoreBudget),
  };

  const fields = {
    id: Number(src.uid),
    keys: _ksWbCodecCloneStringArray(strategy.keys),
    secondary_keys: secondaryKeys,
    comment: String(src.name || ''),
    content: String(src.content || ''),
    constant: isConstant,
    selective: isSelective,
    insertion_order: typeof pos.order === 'number' ? pos.order : 100,
    enabled: Boolean(src.enabled),
    position: topPosition,
    use_regex: opts.useRegex !== false,
    extensions,
  };

  const keyOrder = Array.isArray(opts.entryKeyOrder) && opts.entryKeyOrder.length > 0
    ? opts.entryKeyOrder
    : _ksWbCodecDefaultEntryKeyOrder;

  const ordered = {};
  for (const k of keyOrder) {
    if (Object.prototype.hasOwnProperty.call(fields, k)) {
      ordered[k] = fields[k];
    }
  }
  for (const k of Object.keys(fields)) {
    if (!Object.prototype.hasOwnProperty.call(ordered, k)) {
      ordered[k] = fields[k];
    }
  }
  return ordered;
}

function verifyLosslessWorldbookEntry(ccv3Entry, thEntry) {
  const diffs = [];
  if (!ccv3Entry || typeof ccv3Entry !== 'object') {
    return { ok: false, diffs: ['ccv3Entry must be an object'] };
  }
  if (!thEntry || typeof thEntry !== 'object') {
    return { ok: false, diffs: ['thEntry must be an object'] };
  }

  const expectedTh = ccv3EntryToTavernHelperEntry(ccv3Entry);
  const cmp = (field, actual, expected) => {
    if (actual !== expected) {
      diffs.push(`${field}: actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
    }
  };
  const cmpArr = (field, actual, expected) => {
    if (!_ksWbCodecArrayEqual(actual, expected)) {
      diffs.push(`${field}: actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
    }
  };

  cmp('uid', thEntry.uid, expectedTh.uid);
  cmp('name', thEntry.name, expectedTh.name);
  cmp('enabled', thEntry.enabled, expectedTh.enabled);
  cmp('content', thEntry.content, expectedTh.content);
  cmp('probability', thEntry.probability, expectedTh.probability);

  cmp('strategy.type', thEntry.strategy?.type, expectedTh.strategy.type);
  cmpArr('strategy.keys', thEntry.strategy?.keys, expectedTh.strategy.keys);
  cmp('strategy.keys_secondary.logic', thEntry.strategy?.keys_secondary?.logic, expectedTh.strategy.keys_secondary.logic);
  cmpArr('strategy.keys_secondary.keys', thEntry.strategy?.keys_secondary?.keys, expectedTh.strategy.keys_secondary.keys);
  cmp('strategy.scan_depth', thEntry.strategy?.scan_depth, expectedTh.strategy.scan_depth);

  cmp('position.type', thEntry.position?.type, expectedTh.position.type);
  cmp('position.role', thEntry.position?.role, expectedTh.position.role);
  cmp('position.depth', thEntry.position?.depth, expectedTh.position.depth);
  cmp('position.order', thEntry.position?.order, expectedTh.position.order);

  cmp('recursion.prevent_incoming', thEntry.recursion?.prevent_incoming, expectedTh.recursion.prevent_incoming);
  cmp('recursion.prevent_outgoing', thEntry.recursion?.prevent_outgoing, expectedTh.recursion.prevent_outgoing);
  cmp('recursion.delay_until', thEntry.recursion?.delay_until, expectedTh.recursion.delay_until);

  cmp('effect.sticky', thEntry.effect?.sticky, expectedTh.effect.sticky);
  cmp('effect.cooldown', thEntry.effect?.cooldown, expectedTh.effect.cooldown);
  cmp('effect.delay', thEntry.effect?.delay, expectedTh.effect.delay);

  cmp('addMemo', thEntry.addMemo, expectedTh.addMemo);
  cmp('caseSensitive', thEntry.caseSensitive, expectedTh.caseSensitive);
  cmp('matchWholeWords', thEntry.matchWholeWords, expectedTh.matchWholeWords);
  cmp('useGroupScoring', thEntry.useGroupScoring, expectedTh.useGroupScoring);
  cmp('group', thEntry.group, expectedTh.group);
  cmp('groupOverride', thEntry.groupOverride, expectedTh.groupOverride);
  cmp('groupWeight', thEntry.groupWeight, expectedTh.groupWeight);
  cmp('automationId', thEntry.automationId, expectedTh.automationId);
  cmp('ignoreBudget', thEntry.ignoreBudget, expectedTh.ignoreBudget);
  cmp('outletName', thEntry.outletName, expectedTh.outletName);
  cmpArr('triggers', thEntry.triggers, expectedTh.triggers);
  cmp('matchPersonaDescription', thEntry.matchPersonaDescription, expectedTh.matchPersonaDescription);
  cmp('matchCharacterDescription', thEntry.matchCharacterDescription, expectedTh.matchCharacterDescription);
  cmp('matchCharacterPersonality', thEntry.matchCharacterPersonality, expectedTh.matchCharacterPersonality);
  cmp('matchCharacterDepthPrompt', thEntry.matchCharacterDepthPrompt, expectedTh.matchCharacterDepthPrompt);
  cmp('matchScenario', thEntry.matchScenario, expectedTh.matchScenario);
  cmp('matchCreatorNotes', thEntry.matchCreatorNotes, expectedTh.matchCreatorNotes);

  const actualCf = _ksWbCodecNormalizeCharacterFilter(thEntry.characterFilter);
  const expectedCf = expectedTh.characterFilter;
  cmp('characterFilter.isExclude', actualCf.isExclude, expectedCf.isExclude);
  cmpArr('characterFilter.names', actualCf.names, expectedCf.names);
  cmpArr('characterFilter.tags', actualCf.tags, expectedCf.tags);

  // Inverse CCv3 round-trip check
  const roundTripped = tavernHelperEntryToCcv3Entry(thEntry, {
    displayIndex: ccv3Entry?.extensions?.display_index,
    selective: typeof ccv3Entry.selective === 'boolean' ? ccv3Entry.selective : undefined,
    useRegex: ccv3Entry.use_regex !== false,
  });
  const origExt = ccv3Entry.extensions && typeof ccv3Entry.extensions === 'object' ? ccv3Entry.extensions : {};
  const rtExt = roundTripped.extensions;

  cmp('ccv3.id', roundTripped.id, Number(ccv3Entry.id));
  cmp('ccv3.comment', roundTripped.comment, String(ccv3Entry.comment || ''));
  cmp('ccv3.content', roundTripped.content, String(ccv3Entry.content || ''));
  cmp('ccv3.constant', roundTripped.constant, Boolean(ccv3Entry.constant));
  cmp('ccv3.enabled', roundTripped.enabled, Boolean(ccv3Entry.enabled));
  cmp('ccv3.insertion_order', roundTripped.insertion_order, typeof ccv3Entry.insertion_order === 'number' ? ccv3Entry.insertion_order : 100);
  cmp('ccv3.position', roundTripped.position, ccv3Entry.position || (rtExt.position === 0 ? 'before_char' : 'after_char'));
  cmpArr('ccv3.keys', roundTripped.keys, _ksWbCodecCloneStringArray(ccv3Entry.keys));
  cmpArr('ccv3.secondary_keys', roundTripped.secondary_keys, _ksWbCodecCloneStringArray(ccv3Entry.secondary_keys));
  cmp('ccv3.extensions.position', rtExt.position, typeof origExt.position === 'number' ? origExt.position : (ccv3Entry.position === 'before_char' ? 0 : 1));
  cmp('ccv3.extensions.role', rtExt.role, Number.isInteger(origExt.role) ? origExt.role : 0);
  cmp('ccv3.extensions.depth', rtExt.depth, typeof origExt.depth === 'number' ? origExt.depth : 4);
  cmp('ccv3.extensions.selectiveLogic', rtExt.selectiveLogic, Number.isInteger(origExt.selectiveLogic) ? origExt.selectiveLogic : 0);
  cmp('ccv3.extensions.scan_depth', rtExt.scan_depth, typeof origExt.scan_depth === 'number' ? origExt.scan_depth : null);
  cmp('ccv3.extensions.exclude_recursion', rtExt.exclude_recursion, Boolean(origExt.exclude_recursion));
  cmp('ccv3.extensions.prevent_recursion', rtExt.prevent_recursion, Boolean(origExt.prevent_recursion));
  cmp('ccv3.extensions.case_sensitive', rtExt.case_sensitive, origExt.case_sensitive ?? null);
  cmp('ccv3.extensions.match_whole_words', rtExt.match_whole_words, origExt.match_whole_words ?? null);
  cmp('ccv3.extensions.use_group_scoring', rtExt.use_group_scoring, Boolean(origExt.use_group_scoring));
  cmp('ccv3.extensions.group', rtExt.group, String(origExt.group ?? ''));
  cmp('ccv3.extensions.group_override', rtExt.group_override, Boolean(origExt.group_override));
  cmp('ccv3.extensions.group_weight', rtExt.group_weight, typeof origExt.group_weight === 'number' ? origExt.group_weight : 100);
  cmp('ccv3.extensions.automation_id', rtExt.automation_id, String(origExt.automation_id ?? ''));
  cmp('ccv3.extensions.ignore_budget', rtExt.ignore_budget, Boolean(origExt.ignore_budget));
  cmp('ccv3.extensions.outlet_name', rtExt.outlet_name, String(origExt.outlet_name ?? ''));
  cmpArr('ccv3.extensions.triggers', rtExt.triggers, _ksWbCodecCloneStringArray(origExt.triggers));
  cmp('ccv3.extensions.match_persona_description', rtExt.match_persona_description, Boolean(origExt.match_persona_description));
  cmp('ccv3.extensions.match_character_description', rtExt.match_character_description, Boolean(origExt.match_character_description));
  cmp('ccv3.extensions.match_character_personality', rtExt.match_character_personality, Boolean(origExt.match_character_personality));
  cmp('ccv3.extensions.match_character_depth_prompt', rtExt.match_character_depth_prompt, Boolean(origExt.match_character_depth_prompt));
  cmp('ccv3.extensions.match_scenario', rtExt.match_scenario, Boolean(origExt.match_scenario));
  cmp('ccv3.extensions.match_creator_notes', rtExt.match_creator_notes, Boolean(origExt.match_creator_notes));

  return { ok: diffs.length === 0, diffs };
}

function classifyWorldbookEntryShard(entry) {
  if (!entry || typeof entry !== 'object') {
    return { kind: 'custom', worldId: null };
  }

  const contentFile = typeof entry.contentFile === 'string'
    ? entry.contentFile.replace(/\\/g, '/').trim()
    : '';
  if (contentFile) {
    if (/^worldbook\/core\//i.test(contentFile)) {
      return { kind: 'core', worldId: null };
    }
    const worldMatch = contentFile.match(/^worldbook\/worlds\/([^/]+)\//i);
    if (worldMatch && worldMatch[1]) {
      return { kind: 'world', worldId: worldMatch[1] };
    }
  }

  const uid = Number(entry.uid ?? entry.id);
  const label = String(entry.comment ?? entry.name ?? '').trim();

  if (uid === KS_CLOUD_WB_STAMP_UID || label === KS_CLOUD_WB_STAMP_COMMENT) {
    return { kind: 'stamp', worldId: null };
  }

  const tagMatch = label.match(/^\[([a-z][a-z0-9]*-[a-z0-9-]+)\]/);
  if (tagMatch && tagMatch[1]) {
    return { kind: 'world', worldId: tagMatch[1] };
  }

  if (Number.isInteger(uid) && uid >= 0 && uid <= 15) {
    return { kind: 'core', worldId: null };
  }

  return { kind: 'custom', worldId: null };
}

function buildCloudStampPayload({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) {
  return {
    schemaVersion: 1,
    cardVersion: String(cardVersion || '').trim(),
    mode: 'cloud-sharded',
    coreSha256: String(coreSha256 || '').trim().toLowerCase(),
    mountedWorlds: _ksWbCodecSortPlainObject(mountedWorlds),
  };
}

function createCcv3CloudStampEntry({
  cardVersion = '',
  coreSha256 = '',
  mountedWorlds = {},
  entryKeyOrder = null,
  displayIndex = 16,
} = {}) {
  const payload = buildCloudStampPayload({ cardVersion, coreSha256, mountedWorlds });
  const extensions = {
    position: 1,
    exclude_recursion: true,
    display_index: typeof displayIndex === 'number' ? displayIndex : 16,
    probability: 100,
    useProbability: true,
    depth: 4,
    selectiveLogic: 0,
    outlet_name: '',
    group: '',
    group_override: false,
    group_weight: 100,
    prevent_recursion: true,
    delay_until_recursion: false,
    scan_depth: null,
    match_whole_words: null,
    use_group_scoring: false,
    case_sensitive: null,
    automation_id: '',
    role: 0,
    vectorized: false,
    sticky: null,
    cooldown: null,
    delay: null,
    match_persona_description: false,
    match_character_description: false,
    match_character_personality: false,
    match_character_depth_prompt: false,
    match_scenario: false,
    match_creator_notes: false,
    triggers: [],
    ignore_budget: false,
  };

  const fields = {
    id: KS_CLOUD_WB_STAMP_UID,
    keys: [],
    secondary_keys: [],
    comment: KS_CLOUD_WB_STAMP_COMMENT,
    content: JSON.stringify(payload),
    constant: false,
    selective: true,
    insertion_order: 99999,
    enabled: false,
    position: 'after_char',
    use_regex: true,
    extensions,
  };

  const keyOrder = Array.isArray(entryKeyOrder) && entryKeyOrder.length > 0
    ? entryKeyOrder
    : _ksWbCodecDefaultEntryKeyOrder;

  const ordered = {};
  for (const k of keyOrder) {
    if (Object.prototype.hasOwnProperty.call(fields, k)) {
      ordered[k] = fields[k];
    }
  }
  for (const k of Object.keys(fields)) {
    if (!Object.prototype.hasOwnProperty.call(ordered, k)) {
      ordered[k] = fields[k];
    }
  }
  return ordered;
}

function createTavernHelperCloudStampEntry({
  cardVersion = '',
  coreSha256 = '',
  mountedWorlds = {},
} = {}) {
  return ccv3EntryToTavernHelperEntry(
    createCcv3CloudStampEntry({ cardVersion, coreSha256, mountedWorlds }),
  );
}

function parseCloudStampEntry(entryOrEntries) {
  let target = null;
  if (Array.isArray(entryOrEntries)) {
    target = entryOrEntries.find((item) => {
      if (!item || typeof item !== 'object') return false;
      const uid = Number(item.uid ?? item.id);
      const label = String(item.name ?? item.comment ?? '').trim();
      return uid === KS_CLOUD_WB_STAMP_UID || label === KS_CLOUD_WB_STAMP_COMMENT;
    }) || null;
  } else if (entryOrEntries && typeof entryOrEntries === 'object') {
    target = entryOrEntries;
  }

  if (!target || typeof target.content !== 'string' || !target.content.trim()) {
    return null;
  }

  try {
    const parsed = JSON.parse(target.content.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.schemaVersion !== 1 || parsed.mode !== 'cloud-sharded') return null;
    return {
      schemaVersion: 1,
      cardVersion: typeof parsed.cardVersion === 'string' ? parsed.cardVersion.trim() : '',
      mode: 'cloud-sharded',
      coreSha256: typeof parsed.coreSha256 === 'string' ? parsed.coreSha256.trim().toLowerCase() : '',
      mountedWorlds: parsed.mountedWorlds && typeof parsed.mountedWorlds === 'object' && !Array.isArray(parsed.mountedWorlds)
        ? { ...parsed.mountedWorlds }
        : {},
    };
  } catch {
    return null;
  }
}
  // KinderSurprise 云端世界书分片动态挂载与同步引擎（v0.4.1 方案 A 第二期）
// 兼容 Node >=22 ESM 直接导入与构建期 stripExportKeywords() 剥离内联（零第三方依赖、纯 DOM 模态确认）。

const KS_CLOUD_WB_VERSION = '0.4.4';

const _ksCwbDefaultStampUid = 16;
const _ksCwbDefaultStampComment = '[系统]云端世界书分片印章';
const _ksCwbDeferPrefix = 'ks_cloud_wb_defer::';
const _ksCwbManifestCacheTtlMs = 5000;
const _ksCwbCardSwitchedCode = 'KS_CLOUD_WB_CARD_SWITCHED';

function _ksCwbNextUpgradeId() {
  return `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function _ksCwbSafeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function _ksCwbIsPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function _ksCwbClone(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {
    // fallback below
  }
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return Array.isArray(value) ? value.slice() : { ...value };
  }
}

function _ksCwbResolveHost(hostRef) {
  if (hostRef && typeof hostRef === 'object') return hostRef;
  if (typeof window !== 'undefined' && window) {
    try {
      if (window.parent && window.parent !== window) return window.parent;
    } catch {
      // ignore cross-origin access
    }
    return window;
  }
  return globalThis;
}

function _ksCwbGetStContext(H) {
  try {
    const ctx = H?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  try {
    const ctx = H?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  try {
    const ctx = globalThis?.SillyTavern?.getContext?.();
    if (ctx && typeof ctx === 'object') return ctx;
  } catch {
    // ignore
  }
  return null;
}

function _ksCwbGetLocalStorage(H) {
  try {
    if (H?.localStorage && typeof H.localStorage.getItem === 'function') return H.localStorage;
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.getItem === 'function') {
      return localStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

function _ksCwbToast(H, type, msg) {
  try {
    const t = H?.toastr || globalThis?.toastr;
    if (t && typeof t[type] === 'function') {
      t[type](msg, 'KinderSurprise 世界书同步');
    }
  } catch {
    // ignore
  }
}

function _ksCwbResolveWbApi(H, overrideApi) {
  const custom = _ksCwbIsPlainObject(overrideApi) ? overrideApi : {};
  const thHost = _ksCwbIsPlainObject(H?.TavernHelper) ? H.TavernHelper : {};
  const thGlobal = _ksCwbIsPlainObject(globalThis?.TavernHelper) ? globalThis.TavernHelper : {};
  const pick = (name) => {
    if (typeof custom[name] === 'function') return custom[name].bind(custom);
    if (typeof thHost[name] === 'function') return thHost[name].bind(thHost);
    if (typeof H?.[name] === 'function') return H[name].bind(H);
    if (typeof thGlobal[name] === 'function') return thGlobal[name].bind(thGlobal);
    if (typeof globalThis?.[name] === 'function') return globalThis[name].bind(globalThis);
    return null;
  };
  return {
    getCharWorldbookNames: pick('getCharWorldbookNames'),
    getWorldbookNames: pick('getWorldbookNames'),
    getWorldbook: pick('getWorldbook'),
    updateWorldbookWith: pick('updateWorldbookWith'),
    replaceWorldbook: pick('replaceWorldbook'),
    createOrReplaceWorldbook: pick('createOrReplaceWorldbook'),
    rebindCharWorldbooks: pick('rebindCharWorldbooks'),
    getCharData: pick('getCharData'),
    getVariables: pick('getVariables'),
  };
}

function _ksCwbEntryList(raw) {
  if (Array.isArray(raw)) return raw;
  if (_ksCwbIsPlainObject(raw)) {
    if (Array.isArray(raw.entries)) return raw.entries;
    if (_ksCwbIsPlainObject(raw.entries)) return Object.values(raw.entries);
    return Object.values(raw);
  }
  return [];
}

function _ksCwbEntryUid(entry) {
  if (!entry || typeof entry !== 'object') return NaN;
  const n = Number(entry.uid ?? entry.id);
  return Number.isFinite(n) ? n : NaN;
}

function _ksCwbEntryEnabled(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (typeof entry.enabled === 'boolean') return entry.enabled;
  if (typeof entry.disable === 'boolean') return !entry.disable;
  return true;
}

function _ksCwbEntryKeys(entry) {
  if (!entry || typeof entry !== 'object') return [];
  if (Array.isArray(entry.strategy?.keys)) return entry.strategy.keys.map((k) => String(k ?? ''));
  if (Array.isArray(entry.keys)) return entry.keys.map((k) => String(k ?? ''));
  if (Array.isArray(entry.key)) return entry.key.map((k) => String(k ?? ''));
  return [];
}

function _ksCwbSortPlainObject(obj) {
  if (!_ksCwbIsPlainObject(obj)) return {};
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    out[k] = _ksCwbIsPlainObject(v) ? _ksCwbSortPlainObject(v) : _ksCwbClone(v);
  }
  return out;
}

function _ksCwbReadRawStampObj(entries, stampUid, stampComment) {
  const list = _ksCwbEntryList(entries);
  const target = list.find((item) => {
    if (!item || typeof item !== 'object') return false;
    const uid = _ksCwbEntryUid(item);
    const label = _ksCwbSafeText(item.name ?? item.comment).trim();
    return uid === stampUid || label === stampComment;
  });
  if (!target || typeof target.content !== 'string' || !target.content.trim()) return null;
  try {
    const parsed = JSON.parse(target.content.trim());
    return _ksCwbIsPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function _ksCwbResolveCodec(optionsCodec) {
  const c = _ksCwbIsPlainObject(optionsCodec) ? optionsCodec : {};
  const stampUid = typeof c.KS_CLOUD_WB_STAMP_UID === 'number'
    ? c.KS_CLOUD_WB_STAMP_UID
    : (typeof KS_CLOUD_WB_STAMP_UID === 'number' ? KS_CLOUD_WB_STAMP_UID : _ksCwbDefaultStampUid);
  const stampComment = typeof c.KS_CLOUD_WB_STAMP_COMMENT === 'string'
    ? c.KS_CLOUD_WB_STAMP_COMMENT
    : (typeof KS_CLOUD_WB_STAMP_COMMENT === 'string' ? KS_CLOUD_WB_STAMP_COMMENT : _ksCwbDefaultStampComment);

  const fallbackBuildPayload = ({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) => ({
    schemaVersion: 1,
    cardVersion: _ksCwbSafeText(cardVersion).trim(),
    mode: 'cloud-sharded',
    coreSha256: _ksCwbSafeText(coreSha256).trim().toLowerCase(),
    mountedWorlds: _ksCwbSortPlainObject(mountedWorlds),
  });

  const buildPayload = typeof c.buildCloudStampPayload === 'function'
    ? c.buildCloudStampPayload
    : (typeof buildCloudStampPayload === 'function' ? buildCloudStampPayload : fallbackBuildPayload);

  const fallbackCreateThStamp = ({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) => ({
    uid: stampUid,
    name: stampComment,
    enabled: false,
    strategy: {
      type: 'selective',
      keys: [],
      keys_secondary: { logic: 'and_any', keys: [] },
      scan_depth: 'same_as_global',
    },
    position: {
      type: 'after_character_definition',
      role: 'system',
      depth: 4,
      order: 99999,
    },
    content: JSON.stringify(buildPayload({ cardVersion, coreSha256, mountedWorlds })),
    probability: 100,
    recursion: {
      prevent_incoming: true,
      prevent_outgoing: true,
      delay_until: null,
    },
    effect: {
      sticky: null,
      cooldown: null,
      delay: null,
    },
    addMemo: true,
    caseSensitive: null,
    matchWholeWords: null,
    useGroupScoring: false,
    group: '',
    groupOverride: false,
    groupWeight: 100,
    automationId: '',
    ignoreBudget: false,
    outletName: '',
    triggers: [],
    matchPersonaDescription: false,
    matchCharacterDescription: false,
    matchCharacterPersonality: false,
    matchCharacterDepthPrompt: false,
    matchScenario: false,
    matchCreatorNotes: false,
    characterFilter: { isExclude: false, names: [], tags: [] },
  });

  const createThStamp = typeof c.createTavernHelperCloudStampEntry === 'function'
    ? c.createTavernHelperCloudStampEntry
    : (typeof createTavernHelperCloudStampEntry === 'function'
      ? createTavernHelperCloudStampEntry
      : fallbackCreateThStamp);

  const fallbackParseStamp = (entryOrEntries) => {
    let target = null;
    if (Array.isArray(entryOrEntries)) {
      target = entryOrEntries.find((item) => {
        if (!item || typeof item !== 'object') return false;
        const uid = _ksCwbEntryUid(item);
        const label = _ksCwbSafeText(item.name ?? item.comment).trim();
        return uid === stampUid || label === stampComment;
      }) || null;
    } else if (_ksCwbIsPlainObject(entryOrEntries)) {
      target = entryOrEntries;
    }
    if (!target || typeof target.content !== 'string' || !target.content.trim()) return null;
    try {
      const parsed = JSON.parse(target.content.trim());
      if (!_ksCwbIsPlainObject(parsed)) return null;
      if (parsed.schemaVersion !== 1 || parsed.mode !== 'cloud-sharded') return null;
      return {
        schemaVersion: 1,
        cardVersion: _ksCwbSafeText(parsed.cardVersion).trim(),
        mode: 'cloud-sharded',
        coreSha256: _ksCwbSafeText(parsed.coreSha256).trim().toLowerCase(),
        mountedWorlds: _ksCwbIsPlainObject(parsed.mountedWorlds) ? { ...parsed.mountedWorlds } : {},
        ...(parsed.legacy === true ? { legacy: true } : {}),
      };
    } catch {
      return null;
    }
  };

  const parseStamp = typeof c.parseCloudStampEntry === 'function'
    ? c.parseCloudStampEntry
    : (typeof parseCloudStampEntry === 'function' ? parseCloudStampEntry : fallbackParseStamp);

  return {
    stampUid,
    stampComment,
    buildPayload,
    createThStamp,
    parseStamp,
  };
}

function _ksCwbIsKinderSurpriseCard(info, expectedWorldbookName) {
  if (!info.hasIdentity) return true;
  const hay = [
    info.name,
    info.avatar,
    info.bookName,
    ...(Array.isArray(info.tags) ? info.tags : []),
  ]
    .map((x) => _ksCwbSafeText(x).trim())
    .filter(Boolean)
    .join(' ');
  if (/kindersurprise|kinder-surprise|多世界冒险/i.test(hay)) return true;
  if (expectedWorldbookName && info.bookName && info.bookName === expectedWorldbookName) return true;
  if (info.hasKsScript) return true;
  return false;
}

function _ksCwbCaptureCardIdentity(H, wbApi, expectedWorldbookName) {
  const ctx = _ksCwbGetStContext(H);
  let chid = null;
  if (ctx && ctx.characterId !== undefined && ctx.characterId !== null && ctx.characterId !== '') {
    chid = String(ctx.characterId);
  } else if (H && H.this_chid !== undefined && H.this_chid !== null && H.this_chid !== '') {
    chid = String(H.this_chid);
  }
  const charList = Array.isArray(ctx?.characters) ? ctx.characters : null;
  const chFromCtx = (charList && chid !== null)
    ? (charList[Number(chid)] || charList[chid] || null)
    : null;
  let charData = null;
  try {
    charData = typeof wbApi?.getCharData === 'function' ? wbApi.getCharData('current') : null;
  } catch {
    charData = null;
  }
  const name = _ksCwbSafeText(
    charData?.name || charData?.data?.name || chFromCtx?.name || chFromCtx?.data?.name || ctx?.name2 || '',
  ).trim();
  const avatar = _ksCwbSafeText(charData?.avatar || chFromCtx?.avatar || '').trim();
  const bookName = _ksCwbSafeText(
    charData?.data?.extensions?.world
    || charData?.data?.character_book?.name
    || chFromCtx?.data?.extensions?.world
    || chFromCtx?.data?.character_book?.name
    || '',
  ).trim();
  const tags = Array.isArray(charData?.data?.tags)
    ? charData.data.tags
    : (Array.isArray(chFromCtx?.data?.tags) ? chFromCtx.data.tags : []);
  const thExt = charData?.data?.extensions?.tavern_helper || chFromCtx?.data?.extensions?.tavern_helper;
  const scriptsList = Array.isArray(thExt?.scripts) ? thExt.scripts : [];
  const hasKsScript = scriptsList.some((s) => /KS_Opening|KS_Console|KS_Phone/i.test(_ksCwbSafeText(s?.name)));
  const hasIdentity = Boolean(chid !== null || name || avatar || bookName || hasKsScript);
  const info = { chid, name, avatar, bookName, tags, hasKsScript, hasIdentity };
  info.isKinderSurprise = _ksCwbIsKinderSurpriseCard(info, expectedWorldbookName);
  return info;
}

function _ksCwbIsSameCardLock(before, after) {
  if (!before || !after) return false;
  if (after.hasIdentity && !after.isKinderSurprise) return false;
  if (before.hasIdentity && !after.hasIdentity) return false;
  if (before.chid !== null && after.chid !== null && before.chid !== after.chid) return false;
  if (before.name && after.name && before.name !== after.name) return false;
  if (before.avatar && after.avatar && before.avatar !== after.avatar) return false;
  return true;
}

function _ksCwbMakeCardSwitchedError() {
  const err = new Error('检测到角色卡已切换，已中止云端世界书写入');
  err.code = _ksCwbCardSwitchedCode;
  return err;
}

function _ksCwbShowDomUpgradeModal(H, { wbName, dirtyEntries, candidates }) {
  const doc = H?.document || (typeof document !== 'undefined' ? document : null);
  if (!doc || !doc.body || typeof doc.createElement !== 'function') {
    return Promise.resolve('defer');
  }
  return new Promise((resolve) => {
    const existing = doc.getElementById?.('ks-cloud-wb-upgrade-modal');
    if (existing && existing.parentNode) {
      try {
        existing.parentNode.removeChild(existing);
      } catch {
        // ignore
      }
    }

    const overlay = doc.createElement('div');
    overlay.id = 'ks-cloud-wb-upgrade-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '云端世界书更新确认');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483000',
      'background:rgba(4,8,18,0.74)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
      'box-sizing:border-box',
    ].join(';');

    const card = doc.createElement('div');
    card.style.cssText = [
      'width:min(460px,100%)',
      'max-height:85vh',
      'overflow:auto',
      'background:#0f172a',
      'color:#e2e8f0',
      'border:1px solid rgba(94,234,212,0.36)',
      'border-radius:14px',
      'padding:18px 20px',
      'box-shadow:0 18px 48px rgba(0,0,0,0.55)',
      'font-family:system-ui,-apple-system,sans-serif',
      'font-size:13px',
      'line-height:1.55',
    ].join(';');

    const title = doc.createElement('div');
    title.textContent = '发现云端世界书更新（检测到手工修改词条）';
    title.style.cssText = 'font-size:15px;font-weight:700;color:#67e8f9;margin-bottom:8px;';

    const desc = doc.createElement('div');
    const shardLabels = candidates.map((c) => c.label).join('、');
    desc.textContent = `主世界书「${wbName}」的 ${shardLabels} 有新版可同步，其中检测到 ${dirtyEntries.length} 条官方词条的正文或关键词曾被手工修改。立即更新将覆写这些官方词条（您自建的非官方词条与各词条当前的启用状态均会完整保留），建议先导出备份。`;
    desc.style.cssText = 'color:#cbd5e1;margin-bottom:10px;';

    const list = doc.createElement('ul');
    list.style.cssText = 'margin:0 0 14px 18px;padding:0;color:#fde68a;font-size:12px;';
    dirtyEntries.slice(0, 8).forEach((item) => {
      const li = doc.createElement('li');
      li.textContent = `[UID ${item.uid}] ${item.name || '(未命名条目)'}`;
      list.appendChild(li);
    });
    if (dirtyEntries.length > 8) {
      const more = doc.createElement('li');
      more.textContent = `……以及另外 ${dirtyEntries.length - 8} 条已修改的官方词条`;
      list.appendChild(more);
    }

    const actions = doc.createElement('div');
    actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;margin-top:8px;';

    const deferBtn = doc.createElement('button');
    deferBtn.type = 'button';
    deferBtn.textContent = '暂不更新';
    deferBtn.dataset.ksCloudWbAction = 'defer';
    deferBtn.style.cssText = 'padding:7px 14px;border-radius:8px;border:1px solid rgba(148,163,184,0.4);background:#1e293b;color:#e2e8f0;cursor:pointer;font-size:13px;';

    const updateBtn = doc.createElement('button');
    updateBtn.type = 'button';
    updateBtn.textContent = '立即更新';
    updateBtn.dataset.ksCloudWbAction = 'update';
    updateBtn.style.cssText = 'padding:7px 14px;border-radius:8px;border:1px solid rgba(94,234,212,0.5);background:#0f766e;color:#f0fdfa;cursor:pointer;font-weight:600;font-size:13px;';

    let settled = false;
    const finish = (choice) => {
      if (settled) return;
      settled = true;
      try {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      } catch {
        // ignore
      }
      resolve(choice);
    };

    deferBtn.addEventListener('click', () => finish('defer'));
    updateBtn.addEventListener('click', () => finish('update'));
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) finish('defer');
    });

    actions.appendChild(deferBtn);
    actions.appendChild(updateBtn);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(list);
    card.appendChild(actions);
    overlay.appendChild(card);
    doc.body.appendChild(overlay);
  });
}

function initCloudWorldbookMounter(options = {}) {
  const opts = _ksCwbIsPlainObject(options) ? options : {};
  const H = _ksCwbResolveHost(opts.host);
  const codec = _ksCwbResolveCodec(opts.codec);
  const isOfflineBuild = Boolean(opts.isOfflineBuild === true);

  if (H.__KS_CLOUD_WB__ && typeof H.__KS_CLOUD_WB__.destroy === 'function') {
    try {
      H.__KS_CLOUD_WB__.destroy();
    } catch {
      // ignore cleanup error from previous instance
    }
  }

  let destroyed = false;
  let mutationChain = Promise.resolve();
  let cachedManifestMem = { manifest: null, source: '', version: '', at: 0 };

  const statusSnapshot = {
    mode: isOfflineBuild ? 'offline' : 'cloud',
    cloudMode: !isOfflineBuild,
    wbName: '',
    cardVersion: KS_CLOUD_WB_VERSION,
    coreSha256: '',
    mountedWorlds: {},
    mountedWorldIds: [],
    customEntryCount: 0,
    hasPendingUpdate: false,
    pendingModules: [],
    pendingReason: '',
    lastCheckedAt: 0,
    lastError: '',
  };

  function getRegistry() {
    if (typeof opts.getRegistry === 'function') {
      try {
        const reg = opts.getRegistry();
        if (_ksCwbIsPlainObject(reg)) return reg;
      } catch {
        // ignore
      }
    }
    if (_ksCwbIsPlainObject(H?.__KS_REGISTRY__)) return H.__KS_REGISTRY__;
    if (_ksCwbIsPlainObject(globalThis?.__KS_REGISTRY__)) return globalThis.__KS_REGISTRY__;
    return null;
  }

  function getDefaultWorldbookName() {
    const reg = getRegistry();
    return _ksCwbSafeText(reg?.meta?.worldbookName, 'KinderSurprise').trim() || 'KinderSurprise';
  }

  function getWorldDisplayName(worldId) {
    const reg = getRegistry();
    const w = reg?.worlds?.[worldId];
    if (w && typeof w.name === 'string' && w.name.trim()) return w.name.trim();
    const fallback = {
      'silver-palace': '白银之城',
      'eminence-in-shadow': '想要成为影之实力者！',
      'arknights-endfield': '明日方舟：终末地',
      'mushoku-tensei': '无职转生',
    };
    return fallback[worldId] || worldId;
  }

  function getCloudSync() {
    const src = _ksCwbIsPlainObject(opts.cloudSync) ? opts.cloudSync : H?.__KS_CLOUD_SYNC__;
    if (!src || typeof src !== 'object') return null;
    if (
      typeof src.fetchWorldbookShard !== 'function'
      && typeof src.readCachedWorldbookShard !== 'function'
      && typeof src.getManifest !== 'function'
    ) {
      return null;
    }
    return src;
  }

  function isCloudMode() {
    if (destroyed || isOfflineBuild) return false;
    return Boolean(getCloudSync());
  }

  function getWbApi() {
    return _ksCwbResolveWbApi(H, opts.tavernHelper);
  }

  function resolveActiveWorldId() {
    if (typeof opts.getActiveWorldId === 'function') {
      try {
        const w = _ksCwbSafeText(opts.getActiveWorldId()).trim();
        if (w) return w;
      } catch {
        // ignore
      }
    }
    try {
      const c = H?.__KS_CONSOLE__;
      if (typeof c?.getCurrentWorldId === 'function') {
        const w = _ksCwbSafeText(c.getCurrentWorldId()).trim();
        if (w) return w;
      }
    } catch {
      // ignore
    }
    try {
      const mvuData = H?.Mvu?.getMvuData?.({ type: 'message', message_id: 'latest' });
      const w = _ksCwbSafeText(mvuData?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    try {
      const wbApi = getWbApi();
      const vars = wbApi.getVariables?.({ type: 'message', message_id: 'latest' });
      const w = _ksCwbSafeText(vars?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    try {
      const ctx = _ksCwbGetStContext(H);
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      const w = _ksCwbSafeText(meta?.variables?.stat_data?.世界?.作品ID).trim();
      if (w) return w;
    } catch {
      // ignore
    }
    const reg = getRegistry();
    return _ksCwbSafeText(reg?.meta?.defaultWorldId, 'silver-palace').trim() || 'silver-palace';
  }

  function enqueueMutation(fn) {
    const run = mutationChain.then(fn, fn);
    mutationChain = run.then(() => {}, () => {});
    return run;
  }

  function assertCardLock(lockBefore, wbApi) {
    if (destroyed) {
      const err = new Error('云端世界书挂载器已卸载');
      err.code = _ksCwbCardSwitchedCode;
      throw err;
    }
    const nowLock = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
    if (!_ksCwbIsSameCardLock(lockBefore, nowLock)) {
      throw _ksCwbMakeCardSwitchedError();
    }
    return nowLock;
  }

  function extractValidManifest(raw) {
    const candidate = _ksCwbIsPlainObject(raw?.manifest) ? raw.manifest : raw;
    if (
      _ksCwbIsPlainObject(candidate)
      && _ksCwbIsPlainObject(candidate.worldbooks)
      && _ksCwbIsPlainObject(candidate.worldbooks.core)
      && _ksCwbIsPlainObject(candidate.worldbooks.worlds)
    ) {
      return candidate;
    }
    return null;
  }

  async function loadManifest({ force = false, providedManifest = null } = {}) {
    const provided = extractValidManifest(providedManifest);
    if (provided) {
      const version = _ksCwbSafeText(provided.version, KS_CLOUD_WB_VERSION).trim();
      cachedManifestMem = { manifest: provided, source: 'provided', version, at: Date.now() };
      return { manifest: provided, source: 'provided', version, fromCache: false };
    }

    const now = Date.now();
    if (!force && cachedManifestMem.manifest && (now - cachedManifestMem.at) < _ksCwbManifestCacheTtlMs) {
      return { ...cachedManifestMem, fromCache: true };
    }

    const sync = getCloudSync();
    if (!sync) {
      throw new Error('当前非云端模式，缺少 __KS_CLOUD_SYNC__');
    }

    if (typeof sync.getManifest === 'function') {
      try {
        const res = await sync.getManifest(Boolean(force));
        const m = extractValidManifest(res);
        if (m) {
          const source = _ksCwbSafeText(res?.source, 'cloud').trim();
          const version = _ksCwbSafeText(res?.version || m.version, KS_CLOUD_WB_VERSION).trim();
          cachedManifestMem = { manifest: m, source, version, at: Date.now() };
          return { manifest: m, source, version, fromCache: false };
        }
      } catch {
        // Fall through to cached manifest
      }
    }

    if (typeof sync.readCachedManifest === 'function') {
      const cachedRaw = await sync.readCachedManifest();
      const cachedM = extractValidManifest(cachedRaw);
      if (cachedM) {
        const version = _ksCwbSafeText(cachedM.version, KS_CLOUD_WB_VERSION).trim();
        cachedManifestMem = { manifest: cachedM, source: 'cache', version, at: Date.now() };
        return { manifest: cachedM, source: 'cache', version, fromCache: true };
      }
    }

    throw new Error('无法拉取云端世界书清单且本地无离线缓存');
  }

  async function loadShard(shardKey, shardMeta, version, { preferCacheOnError = true } = {}) {
    const sync = getCloudSync();
    if (!sync) throw new Error('缺少云端同步句柄');
    if (!_ksCwbIsPlainObject(shardMeta) || !shardMeta.file) {
      throw new Error(`分片元数据缺失: ${shardKey}`);
    }

    let preCachedSha = '';
    if (typeof sync.readCachedWorldbookShard === 'function') {
      try {
        const pre = await sync.readCachedWorldbookShard(shardKey);
        if (pre?.data && Array.isArray(pre.data.entries)) {
          preCachedSha = _ksCwbSafeText(pre.sha256).trim().toLowerCase();
        }
      } catch {
        // ignore pre-read error
      }
    }

    if (typeof sync.fetchWorldbookShard === 'function') {
      try {
        const res = await sync.fetchWorldbookShard(shardKey, shardMeta, version);
        const rec = res?.rec || res;
        if (rec?.data && Array.isArray(rec.data.entries)) {
          const sha256 = _ksCwbSafeText(rec.sha256 || shardMeta.sha256).trim().toLowerCase();
          return {
            rec,
            data: rec.data,
            sha256,
            shortHash: _ksCwbSafeText(rec.shortHash || shardMeta.shortHash || sha256.slice(0, 8)).trim(),
            source: _ksCwbSafeText(rec.source, 'cache').trim(),
            fromCache: Boolean(res?.upd === false || (preCachedSha && preCachedSha === sha256)),
          };
        }
      } catch (err) {
        if (!preferCacheOnError) throw err;
        // Fallback to cached shard in IDB when offline
        if (typeof sync.readCachedWorldbookShard === 'function') {
          const cached = await sync.readCachedWorldbookShard(shardKey);
          if (cached?.data && Array.isArray(cached.data.entries)) {
            const sha256 = _ksCwbSafeText(cached.sha256 || shardMeta.sha256).trim().toLowerCase();
            return {
              rec: cached,
              data: cached.data,
              sha256,
              shortHash: _ksCwbSafeText(cached.shortHash || sha256.slice(0, 8)).trim(),
              source: 'cache-fallback',
              fromCache: true,
            };
          }
        }
        throw err;
      }
    }

    if (typeof sync.readCachedWorldbookShard === 'function') {
      const cached = await sync.readCachedWorldbookShard(shardKey);
      if (cached?.data && Array.isArray(cached.data.entries)) {
        const sha256 = _ksCwbSafeText(cached.sha256 || shardMeta.sha256).trim().toLowerCase();
        return {
          rec: cached,
          data: cached.data,
          sha256,
          shortHash: _ksCwbSafeText(cached.shortHash || sha256.slice(0, 8)).trim(),
          source: 'cache',
          fromCache: true,
        };
      }
    }

    throw new Error(`分片下载失败且无离线缓存: ${shardKey}`);
  }

  async function ensureCoreBaselineCached(manifest, version) {
    const sync = getCloudSync();
    const coreMeta = manifest?.worldbooks?.core;
    if (!sync || !_ksCwbIsPlainObject(coreMeta) || !coreMeta.file) return false;
    try {
      const existing = typeof sync.readCachedWorldbookShard === 'function'
        ? await sync.readCachedWorldbookShard('core')
        : null;
      if (existing?.data && Array.isArray(existing.data.entries)) return true;
      if (typeof sync.fetchWorldbookShard === 'function') {
        await sync.fetchWorldbookShard('core', coreMeta, version || manifest.version || KS_CLOUD_WB_VERSION);
        return true;
      }
    } catch {
      // Best-effort baseline cache warm-up; never block or fail when offline
    }
    return false;
  }

  function inspectWorldbookState(entries, manifest) {
    const list = _ksCwbEntryList(entries);
    const stamp = codec.parseStamp(list);
    const wbManifest = manifest?.worldbooks || {};
    const stampUid = Number(wbManifest.stampUid ?? codec.stampUid);
    const rawStamp = _ksCwbReadRawStampObj(list, stampUid, codec.stampComment);
    const stampTopLegacy = Boolean(stamp?.legacy === true || rawStamp?.legacy === true);
    const coreMeta = wbManifest.core || { uids: [], entryCount: 16, sha256: '' };
    const worldsMap = _ksCwbIsPlainObject(wbManifest.worlds) ? wbManifest.worlds : {};

    const presentUids = new Set();
    for (const item of list) {
      const uid = _ksCwbEntryUid(item);
      if (Number.isFinite(uid)) presentUids.add(uid);
    }

    const coreUids = Array.isArray(coreMeta.uids) ? coreMeta.uids.map(Number).filter(Number.isFinite) : [];
    const allManagedUids = new Set([stampUid, ...coreUids]);
    const worldIds = Object.keys(worldsMap);
    for (const wid of worldIds) {
      const uList = Array.isArray(worldsMap[wid]?.uids) ? worldsMap[wid].uids : [];
      for (const u of uList) {
        const num = Number(u);
        if (Number.isFinite(num)) allManagedUids.add(num);
      }
    }

    let customEntryCount = 0;
    for (const item of list) {
      const uid = _ksCwbEntryUid(item);
      if (!Number.isFinite(uid) || !allManagedUids.has(uid)) {
        customEntryCount += 1;
      }
    }

    const corePresentCount = coreUids.filter((u) => presentUids.has(u)).length;
    const coreMounted = coreUids.length > 0 ? corePresentCount === coreUids.length : corePresentCount > 0;
    const coreInstalledSha = _ksCwbSafeText(stamp?.coreSha256).trim().toLowerCase();
    const coreLatestSha = _ksCwbSafeText(coreMeta.sha256).trim().toLowerCase();

    const worlds = {};
    const mountedWorldIds = [];
    const unmountedWorldIds = [];
    const effectiveMountedStampMap = {};

    for (const wid of worldIds) {
      const meta = worldsMap[wid] || {};
      const uids = Array.isArray(meta.uids) ? meta.uids.map(Number).filter(Number.isFinite) : [];
      const presentCount = uids.filter((u) => presentUids.has(u)).length;
      const allPresent = uids.length > 0 && presentCount === uids.length;
      const stampInfo = _ksCwbIsPlainObject(stamp?.mountedWorlds?.[wid]) ? stamp.mountedWorlds[wid] : null;
      const legacyDetected = allPresent && !stampInfo;
      const stampLegacy = Boolean(stampInfo?.legacy === true || stampTopLegacy);
      const latestSha = _ksCwbSafeText(meta.sha256).trim().toLowerCase();
      const installedSha = _ksCwbSafeText(stampInfo?.sha256).trim().toLowerCase();
      const unverifiedLegacy = Boolean(allPresent && (legacyDetected || stampLegacy || !installedSha));
      const shortHash = _ksCwbSafeText(
        unverifiedLegacy
          ? 'legacy'
          : (stampInfo?.shortHash || (installedSha ? installedSha.slice(0, 8) : '')),
      ).trim();
      const hasUpdate = Boolean(
        allPresent && (
          unverifiedLegacy
          || (latestSha && installedSha !== latestSha)
        ),
      );

      worlds[wid] = {
        id: wid,
        name: getWorldDisplayName(wid),
        mounted: allPresent,
        legacyDetected,
        stampLegacy,
        unverifiedLegacy,
        entryCount: presentCount,
        totalEntryCount: Number(meta.entryCount) || uids.length,
        sha256: unverifiedLegacy ? '' : installedSha,
        shortHash,
        latestSha256: latestSha,
        latestShortHash: _ksCwbSafeText(meta.shortHash || latestSha.slice(0, 8)).trim(),
        hasUpdate,
      };

      if (allPresent) {
        mountedWorldIds.push(wid);
        if (stampInfo && !stampLegacy && installedSha) {
          effectiveMountedStampMap[wid] = { ...stampInfo };
        } else {
          // 严禁对未验证旧分片伪造填入 latestSha！保持空 sha256 与 legacy: true 直到真正拉取云端正文验证落盘
          effectiveMountedStampMap[wid] = {
            sha256: '',
            shortHash: 'legacy',
            entryCount: presentCount,
            legacy: true,
          };
        }
      } else {
        unmountedWorldIds.push(wid);
      }
    }

    const allMountedWorldsLegacy = mountedWorldIds.length > 0
      && mountedWorldIds.every((wid) => worlds[wid]?.stampLegacy === true);
    const coreUnverifiedLegacy = Boolean(
      !stamp
      || stampTopLegacy
      || !coreInstalledSha
      || allMountedWorldsLegacy,
    );
    const coreHasUpdate = Boolean(
      coreMounted && (
        coreUnverifiedLegacy
        || (coreLatestSha && coreInstalledSha !== coreLatestSha)
      ),
    );

    return {
      stamp,
      stampUid,
      allManagedUids,
      customEntryCount,
      core: {
        mounted: coreMounted,
        unverifiedLegacy: coreUnverifiedLegacy,
        entryCount: corePresentCount,
        totalEntryCount: Number(coreMeta.entryCount) || coreUids.length,
        sha256: coreUnverifiedLegacy ? '' : coreInstalledSha,
        shortHash: coreUnverifiedLegacy ? 'legacy' : (coreInstalledSha ? coreInstalledSha.slice(0, 8) : ''),
        latestSha256: coreLatestSha,
        latestShortHash: _ksCwbSafeText(coreMeta.shortHash || coreLatestSha.slice(0, 8)).trim(),
        hasUpdate: coreHasUpdate,
      },
      worlds,
      mountedWorldIds,
      unmountedWorldIds,
      effectiveMountedStampMap,
    };
  }

  function computePendingModules(inspection) {
    if (!inspection) return [];
    const mods = [];
    if (inspection.core?.hasUpdate) mods.push('worldbook:core');
    for (const wid of (inspection.mountedWorldIds || [])) {
      if (inspection.worlds?.[wid]?.hasUpdate) mods.push(`worldbook:${wid}`);
    }
    return mods;
  }

  function updateStatusSnapshot(wbName, manifest, inspection, pendingOverride = null) {
    statusSnapshot.mode = isCloudMode() ? 'cloud' : 'offline';
    statusSnapshot.cloudMode = isCloudMode();
    if (wbName) statusSnapshot.wbName = wbName;
    if (manifest?.version) statusSnapshot.cardVersion = manifest.version;
    if (inspection) {
      statusSnapshot.coreSha256 = inspection.core.unverifiedLegacy ? '' : (inspection.core.sha256 || '');
      statusSnapshot.mountedWorlds = {};
      for (const wid of inspection.mountedWorldIds) {
        const w = inspection.worlds[wid];
        statusSnapshot.mountedWorlds[wid] = {
          sha256: w.unverifiedLegacy ? '' : (w.sha256 || ''),
          shortHash: w.shortHash || '',
          entryCount: w.entryCount,
          hasUpdate: Boolean(w.hasUpdate),
          unverifiedLegacy: Boolean(w.unverifiedLegacy),
        };
      }
      statusSnapshot.mountedWorldIds = [...inspection.mountedWorldIds];
      statusSnapshot.customEntryCount = inspection.customEntryCount;
    }
    if (pendingOverride && _ksCwbIsPlainObject(pendingOverride)) {
      statusSnapshot.hasPendingUpdate = Boolean(pendingOverride.hasPendingUpdate);
      statusSnapshot.pendingModules = Array.isArray(pendingOverride.pendingModules)
        ? [...pendingOverride.pendingModules]
        : [];
      statusSnapshot.pendingReason = _ksCwbSafeText(pendingOverride.pendingReason);
    } else if (inspection) {
      const mods = computePendingModules(inspection);
      statusSnapshot.hasPendingUpdate = mods.length > 0;
      statusSnapshot.pendingModules = mods;
      statusSnapshot.pendingReason = mods.length > 0
        ? (statusSnapshot.pendingReason === 'dirty-conflict' ? 'dirty-conflict' : 'outdated')
        : '';
    }
    statusSnapshot.lastCheckedAt = Date.now();
  }

  function mirrorStampMetadata(stampPayload, wbName) {
    try {
      const ctx = _ksCwbGetStContext(H);
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (_ksCwbIsPlainObject(meta)) {
        meta.ks_wb_meta = { ..._ksCwbClone(stampPayload), wbName };
      }
    } catch {
      // ignore read-only metadata
    }
    try {
      const ctx = _ksCwbGetStContext(H);
      const chid = ctx?.characterId;
      const ch = (Array.isArray(ctx?.characters) && chid !== undefined && chid !== null)
        ? ctx.characters[Number(chid)] || ctx.characters[chid]
        : null;
      if (_ksCwbIsPlainObject(ch?.data?.extensions)) {
        ch.data.extensions.ks_wb_meta = { ..._ksCwbClone(stampPayload), wbName };
      }
    } catch {
      // ignore read-only character extensions
    }
  }

  async function writeWorldbookAtomic(wbApi, wbName, lockBefore, transformEntries) {
    assertCardLock(lockBefore, wbApi);
    let resultEntries = null;

    if (typeof wbApi.updateWorldbookWith === 'function') {
      await wbApi.updateWorldbookWith(wbName, (liveEntries) => {
        assertCardLock(lockBefore, wbApi);
        const next = transformEntries(_ksCwbEntryList(liveEntries));
        resultEntries = next;
        return next;
      });
      return resultEntries;
    }

    const liveEntries = _ksCwbEntryList(await wbApi.getWorldbook?.(wbName));
    assertCardLock(lockBefore, wbApi);
    resultEntries = transformEntries(liveEntries);
    if (typeof wbApi.replaceWorldbook === 'function') {
      await wbApi.replaceWorldbook(wbName, resultEntries);
    } else if (typeof wbApi.createOrReplaceWorldbook === 'function') {
      await wbApi.createOrReplaceWorldbook(wbName, resultEntries);
    } else {
      throw new Error('酒馆助手缺少 updateWorldbookWith / replaceWorldbook 接口');
    }
    return resultEntries;
  }

  async function ensurePrimaryWorldbook(wbApi, manifest, lockBefore) {
    assertCardLock(lockBefore, wbApi);
    let primary = '';
    let additional = [];
    try {
      const bound = await wbApi.getCharWorldbookNames?.('current');
      primary = _ksCwbSafeText(bound?.primary).trim();
      if (Array.isArray(bound?.additional)) additional = [...bound.additional];
    } catch {
      primary = '';
    }

    let existingNames = null;
    try {
      const rawNames = await wbApi.getWorldbookNames?.();
      if (Array.isArray(rawNames)) existingNames = rawNames;
    } catch {
      existingNames = null;
    }

    const needsCreate = !primary || (existingNames !== null && !existingNames.includes(primary));
    if (!needsCreate && typeof wbApi.getWorldbook === 'function') {
      try {
        const raw = await wbApi.getWorldbook(primary);
        assertCardLock(lockBefore, wbApi);
        if (raw !== null && raw !== undefined) {
          return { wbName: primary, entries: _ksCwbEntryList(raw), autoCreated: false };
        }
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) throw err;
        // Fall through to auto-create
      }
    }

    // Auto-create primary worldbook from core shard + uid=16 stamp and rebind current card
    const targetName = primary || getDefaultWorldbookName();
    const coreShard = await loadShard('core', manifest.worldbooks.core, manifest.version, { preferCacheOnError: true });
    assertCardLock(lockBefore, wbApi);

    const stampPayload = codec.buildPayload({
      cardVersion: manifest.version || KS_CLOUD_WB_VERSION,
      coreSha256: coreShard.sha256,
      mountedWorlds: {},
    });
    const stampEntry = codec.createThStamp(stampPayload);
    const initialEntries = [..._ksCwbClone(coreShard.data.entries), stampEntry];

    if (typeof wbApi.createOrReplaceWorldbook === 'function') {
      await wbApi.createOrReplaceWorldbook(targetName, initialEntries);
    } else if (typeof wbApi.replaceWorldbook === 'function') {
      await wbApi.replaceWorldbook(targetName, initialEntries);
    } else {
      throw new Error('酒馆助手缺少 createOrReplaceWorldbook 接口，无法自动初始化主世界书');
    }

    assertCardLock(lockBefore, wbApi);
    if (typeof wbApi.rebindCharWorldbooks === 'function') {
      await wbApi.rebindCharWorldbooks('current', { primary: targetName, additional });
    }
    mirrorStampMetadata(stampPayload, targetName);
    return { wbName: targetName, entries: initialEntries, autoCreated: true };
  }

  function mergeShardsIntoEntries(liveEntries, {
    shardPackages,
    stampPayload,
    stampUid,
    activeWorldId,
  }) {
    const existingByUid = new Map();
    for (const item of liveEntries) {
      const uid = _ksCwbEntryUid(item);
      if (Number.isFinite(uid)) existingByUid.set(uid, item);
    }

    const replaceUids = new Set([stampUid]);
    const replacementByUid = new Map();
    const appendEntries = [];

    for (const pkg of shardPackages) {
      const { uids, entries, preserveEnabled, isInitialNonActiveWorld } = pkg;
      for (const u of uids) {
        const num = Number(u);
        if (Number.isFinite(num)) replaceUids.add(num);
      }
      for (const rawEntry of entries) {
        const cloned = _ksCwbClone(rawEntry);
        const uid = _ksCwbEntryUid(cloned);
        if (preserveEnabled && existingByUid.has(uid)) {
          cloned.enabled = _ksCwbEntryEnabled(existingByUid.get(uid));
        } else if (isInitialNonActiveWorld && pkg.worldId && pkg.worldId !== activeWorldId) {
          // Ensure non-active worlds mounted via gacha/prewarm never leak active chapters before syncWorldbook
          cloned.enabled = false;
        }
        if (existingByUid.has(uid)) {
          replacementByUid.set(uid, cloned);
        } else {
          appendEntries.push(cloned);
        }
      }
    }

    const nextEntries = [];
    const emittedUids = new Set();

    for (const item of liveEntries) {
      const uid = _ksCwbEntryUid(item);
      if (uid === stampUid) continue;
      if (Number.isFinite(uid) && replaceUids.has(uid)) {
        if (replacementByUid.has(uid) && !emittedUids.has(uid)) {
          nextEntries.push(replacementByUid.get(uid));
          emittedUids.add(uid);
        }
        continue;
      }
      // Preserve ALL other-world entries and ALL user custom entries untouched
      nextEntries.push(item);
      if (Number.isFinite(uid)) emittedUids.add(uid);
    }

    for (const [uid, entry] of replacementByUid.entries()) {
      if (!emittedUids.has(uid)) {
        nextEntries.push(entry);
        emittedUids.add(uid);
      }
    }
    for (const entry of appendEntries) {
      const uid = _ksCwbEntryUid(entry);
      if (!Number.isFinite(uid) || !emittedUids.has(uid)) {
        nextEntries.push(entry);
        if (Number.isFinite(uid)) emittedUids.add(uid);
      }
    }

    nextEntries.push(codec.createThStamp(stampPayload));
    return nextEntries;
  }

  async function notifyPostMutation(detail, { skipConsoleSync = false, lockBefore = null } = {}) {
    const wbApi = getWbApi();
    if (lockBefore) {
      const nowLock = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (!_ksCwbIsSameCardLock(lockBefore, nowLock)) return;
    }

    const consoleApi = H?.__KS_CONSOLE__;
    try {
      consoleApi?.invalidateWorldbookCache?.();
    } catch {
      // ignore
    }
    if (!skipConsoleSync) {
      try {
        if (typeof consoleApi?.refreshParsedCharacters === 'function') {
          await consoleApi.refreshParsedCharacters(true);
        }
      } catch {
        // ignore
      }
      try {
        if (typeof consoleApi?.syncWorldbook === 'function') {
          await consoleApi.syncWorldbook(true);
        }
      } catch {
        // ignore
      }
      try {
        if (typeof consoleApi?.reconcileMvuOutfitsAfterWorldbookUpgrade === 'function') {
          await consoleApi.reconcileMvuOutfitsAfterWorldbookUpgrade(detail);
        }
      } catch {
        // ignore
      }
    }

    try {
      const EventCtor = H?.CustomEvent || globalThis?.CustomEvent;
      if (typeof H?.dispatchEvent === 'function' && typeof EventCtor === 'function') {
        H.dispatchEvent(new EventCtor('ks:worldbook-shards-changed', { detail }));
      }
    } catch {
      // ignore
    }
  }

  async function detectSafeDirtyEntriesForShard(sync, liveEntries, shardKey, uids, installedSha, unverifiedLegacy) {
    // 严禁对未验证旧世界书或哈希不匹配基线执行脏比对，避免把旧版官方正文误判为玩家手改而阻断自愈
    if (unverifiedLegacy || !installedSha || typeof sync?.readCachedWorldbookShard !== 'function') {
      return [];
    }
    try {
      const prevCached = await sync.readCachedWorldbookShard(shardKey);
      const prevSha = _ksCwbSafeText(prevCached?.sha256).trim().toLowerCase();
      if (prevCached?.data?.entries && prevSha && prevSha === installedSha.toLowerCase()) {
        return detectDirtyEntries(liveEntries, prevCached.data.entries, uids)
          .map((item) => ({ ...item, shardKey }));
      }
    } catch {
      // ignore IDB read errors
    }
    return [];
  }

  async function prefetchWorldShards(worldIds, optionsArg = {}) {
    if (!isCloudMode()) {
      return { ok: true, mode: 'offline', skipped: true, prefetched: [], failed: [] };
    }
    const list = (Array.isArray(worldIds) ? worldIds : [worldIds])
      .map((w) => _ksCwbSafeText(w).trim())
      .filter(Boolean);
    const uniqueIds = [...new Set(list)];
    if (!uniqueIds.length) {
      return { ok: true, mode: 'cloud', prefetched: [], failed: [] };
    }
    try {
      const { manifest, version } = await loadManifest({ force: Boolean(optionsArg?.force) });
      const prefetched = [];
      const failed = [];
      for (const wid of uniqueIds) {
        const wMeta = manifest.worldbooks.worlds?.[wid];
        if (!wMeta) continue;
        try {
          await loadShard(`world:${wid}`, wMeta, version, { preferCacheOnError: true });
          prefetched.push(wid);
        } catch (err) {
          failed.push({ worldId: wid, error: _ksCwbSafeText(err?.message || err) });
        }
      }
      return { ok: failed.length === 0, mode: 'cloud', prefetched, failed };
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return { ok: false, mode: 'cloud', prefetched: [], failed: uniqueIds.map((w) => ({ worldId: w, error: msg })) };
    }
  }

  function ensureWorldsMounted(worldIds, optionsArg = {}) {
    if (!isCloudMode()) {
      return Promise.resolve({
        ok: true,
        mode: 'offline',
        skipped: true,
        mountedNow: [],
        alreadyMounted: [],
        failed: [],
      });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};
    const list = (Array.isArray(worldIds) ? worldIds : [worldIds])
      .map((w) => _ksCwbSafeText(w).trim())
      .filter(Boolean);
    const targetIds = [...new Set(list)];

    return enqueueMutation(async () => {
      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, reason: 'card-switched', mountedNow: [], alreadyMounted: [], failed: [] };
      }

      try {
        const { manifest, version, source } = await loadManifest({ force: Boolean(reqOpts.force) });
        assertCardLock(lockBefore, wbApi);

        const primaryRes = await ensurePrimaryWorldbook(wbApi, manifest, lockBefore);
        const wbName = primaryRes.wbName;
        const inspection = inspectWorldbookState(primaryRes.entries, manifest);
        const activeWorldId = resolveActiveWorldId();
        const sync = getCloudSync();
        const autoUpdateOn = typeof sync?.isAutoUpdateEnabled === 'function'
          ? sync.isAutoUpdateEnabled() !== false
          : true;
        const shouldSyncOutdated = reqOpts.syncOutdated !== false && (autoUpdateOn || reqOpts.syncOutdated === true);

        const alreadyMounted = [];
        const toMount = [];
        const outdatedWorldSet = new Set();
        const dirtyConflictModules = [];
        const failed = [];

        for (const wid of targetIds) {
          const wMeta = manifest.worldbooks.worlds?.[wid];
          if (!wMeta) {
            failed.push({ worldId: wid, error: `云端清单中不存在世界分片: ${wid}` });
            continue;
          }
          const wState = inspection.worlds[wid];
          if (wState?.mounted && !reqOpts.force) {
            if (shouldSyncOutdated && wState.hasUpdate) {
              const dirty = await detectSafeDirtyEntriesForShard(
                sync,
                primaryRes.entries,
                `world:${wid}`,
                wMeta.uids,
                wState.sha256,
                wState.unverifiedLegacy,
              );
              if (dirty.length > 0) {
                alreadyMounted.push(wid);
                dirtyConflictModules.push(`worldbook:${wid}`);
              } else {
                toMount.push(wid);
                outdatedWorldSet.add(wid);
              }
            } else {
              alreadyMounted.push(wid);
            }
          } else {
            toMount.push(wid);
          }
        }

        const needCoreHeal = !inspection.core.mounted;
        let needCoreUpgrade = false;
        if (inspection.core.mounted && shouldSyncOutdated && inspection.core.hasUpdate && manifest.worldbooks.core?.sha256) {
          const coreDirty = await detectSafeDirtyEntriesForShard(
            sync,
            primaryRes.entries,
            'core',
            manifest.worldbooks.core.uids,
            inspection.core.sha256,
            inspection.core.unverifiedLegacy,
          );
          if (coreDirty.length > 0) {
            dirtyConflictModules.push('worldbook:core');
          } else {
            needCoreUpgrade = true;
          }
        }

        if (!toMount.length && !needCoreHeal && !needCoreUpgrade && !primaryRes.autoCreated) {
          const remainingMods = computePendingModules(inspection);
          const hasPendingUpdate = Boolean(
            inspection.core.hasUpdate
            || Object.values(inspection.worlds).some((w) => w.hasUpdate)
            || dirtyConflictModules.length > 0,
          );
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate,
            pendingModules: remainingMods.length > 0 ? remainingMods : dirtyConflictModules,
            pendingReason: dirtyConflictModules.length > 0 ? 'dirty-conflict' : (remainingMods.length > 0 ? 'outdated' : ''),
          });
          await ensureCoreBaselineCached(manifest, version);
          return {
            ok: failed.length === 0,
            mode: 'cloud',
            wbName,
            mountedNow: [],
            alreadyMounted,
            failed,
            hasPendingUpdate,
            customEntryCount: inspection.customEntryCount,
            reason: failed.length ? failed.map((f) => f.error).join('; ') : '',
          };
        }

        const previousEntries = _ksCwbClone(primaryRes.entries);
        const shardPackages = [];
        const updatedModules = [];
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };
        let nextCoreSha = inspection.core.unverifiedLegacy ? '' : inspection.core.sha256;
        let coreMutated = false;

        if (needCoreHeal || needCoreUpgrade) {
          try {
            const coreLoaded = await loadShard(
              'core',
              manifest.worldbooks.core,
              version,
              { preferCacheOnError: needCoreHeal },
            );
            assertCardLock(lockBefore, wbApi);
            nextCoreSha = coreLoaded.sha256;
            shardPackages.push({
              kind: 'core',
              worldId: null,
              uids: manifest.worldbooks.core.uids || [],
              entries: coreLoaded.data.entries,
              preserveEnabled: true,
              isInitialNonActiveWorld: false,
            });
            updatedModules.push('worldbook:core');
            coreMutated = true;
          } catch (err) {
            if (err?.code === _ksCwbCardSwitchedCode || needCoreHeal) throw err;
            // 仅追平旧 core 且离线无新版缓存时不阻断正常开局，交由角标提示稍后同步
          }
        }

        const mountedNow = [];
        for (const wid of toMount) {
          const wMeta = manifest.worldbooks.worlds[wid];
          const wasMounted = Boolean(inspection.worlds[wid]?.mounted);
          const isOpportunisticUpgrade = wasMounted && outdatedWorldSet.has(wid) && !reqOpts.force;
          try {
            const loaded = await loadShard(
              `world:${wid}`,
              wMeta,
              version,
              { preferCacheOnError: !isOpportunisticUpgrade },
            );
            assertCardLock(lockBefore, wbApi);
            shardPackages.push({
              kind: 'world',
              worldId: wid,
              uids: wMeta.uids || [],
              entries: loaded.data.entries,
              preserveEnabled: wasMounted,
              isInitialNonActiveWorld: !wasMounted && wid !== activeWorldId,
            });
            nextMountedMap[wid] = {
              sha256: loaded.sha256,
              shortHash: loaded.shortHash,
              entryCount: loaded.data.entries.length,
              version,
            };
            mountedNow.push(wid);
            updatedModules.push(`worldbook:${wid}`);
          } catch (err) {
            if (err?.code === _ksCwbCardSwitchedCode) throw err;
            if (isOpportunisticUpgrade) {
              // 已挂载世界离线追平失败时优雅保留现有条目并保留待更新状态，绝不卡死开局
              alreadyMounted.push(wid);
            } else {
              failed.push({ worldId: wid, error: _ksCwbSafeText(err?.message || err) });
            }
          }
        }

        let finalEntries = primaryRes.entries;
        if (shardPackages.length > 0) {
          const stampPayload = codec.buildPayload({
            cardVersion: version || KS_CLOUD_WB_VERSION,
            coreSha256: nextCoreSha,
            mountedWorlds: nextMountedMap,
          });
          finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (liveEntries) => (
            mergeShardsIntoEntries(liveEntries, {
              shardPackages,
              stampPayload,
              stampUid: inspection.stampUid,
              activeWorldId,
            })
          ));
          mirrorStampMetadata(stampPayload, wbName);
        }

        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        const finalPending = computePendingModules(finalInspection);
        const hasPendingUpdate = Boolean(
          finalInspection.core.hasUpdate
          || Object.values(finalInspection.worlds).some((w) => w.hasUpdate)
          || dirtyConflictModules.length > 0,
        );
        updateStatusSnapshot(wbName, manifest, finalInspection, {
          hasPendingUpdate,
          pendingModules: finalPending.length > 0 ? finalPending : dirtyConflictModules,
          pendingReason: dirtyConflictModules.length > 0 ? 'dirty-conflict' : (finalPending.length > 0 ? 'outdated' : ''),
        });

        let upgradeId = '';
        if (mountedNow.length > 0 || coreMutated || primaryRes.autoCreated) {
          upgradeId = _ksCwbNextUpgradeId();
          await notifyPostMutation({
            action: outdatedWorldSet.size > 0 || coreMutated ? 'upgrade' : 'mount',
            upgradeId,
            wbName,
            mountedWorlds: mountedNow,
            updatedModules,
            previousEntries,
            nextEntries: _ksCwbClone(finalEntries),
            reason: _ksCwbSafeText(reqOpts.reason),
            source,
            customEntryCount: finalInspection.customEntryCount,
          }, {
            skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
            lockBefore,
          });
        }

        if (failed.length > 0) {
          const errSummary = failed.map((f) => `${getWorldDisplayName(f.worldId)}: ${f.error}`).join('；');
          statusSnapshot.lastError = errSummary;
          if (!reqOpts.silent) {
            _ksCwbToast(H, 'error', `世界书分片挂载失败：${errSummary}`);
          }
          return {
            ok: false,
            mode: 'cloud',
            wbName,
            mountedNow,
            alreadyMounted,
            failed,
            hasPendingUpdate,
            ...(upgradeId ? { upgradeId } : {}),
            reason: errSummary,
            customEntryCount: finalInspection.customEntryCount,
          };
        }

        statusSnapshot.lastError = '';
        await ensureCoreBaselineCached(manifest, version);
        return {
          ok: true,
          mode: 'cloud',
          wbName,
          mountedNow,
          alreadyMounted,
          failed: [],
          hasPendingUpdate,
          ...(upgradeId ? { upgradeId } : {}),
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return {
            ok: false,
            aborted: true,
            reason: 'card-switched',
            mountedNow: [],
            alreadyMounted: [],
            failed: [],
          };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        if (!reqOpts.silent) {
          _ksCwbToast(H, 'error', `云端世界书挂载失败：${msg}`);
        }
        return {
          ok: false,
          mode: 'cloud',
          reason: msg,
          mountedNow: [],
          alreadyMounted: [],
          failed: targetIds.map((w) => ({ worldId: w, error: msg })),
        };
      }
    });
  }

  async function mountWorld(worldId, optionsArg = {}) {
    const wid = _ksCwbSafeText(worldId).trim();
    const res = await ensureWorldsMounted(wid ? [wid] : [], optionsArg);
    return { ...res, worldId: wid };
  }

  async function mountAllWorlds(optionsArg = {}) {
    if (!isCloudMode()) {
      return { ok: true, mode: 'offline', skipped: true, mountedNow: [], alreadyMounted: [], failed: [] };
    }
    try {
      const { manifest } = await loadManifest({ force: Boolean(optionsArg?.force) });
      const allWorldIds = Object.keys(manifest.worldbooks.worlds || {});
      return ensureWorldsMounted(allWorldIds, { reason: 'mount-all', ...optionsArg });
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return { ok: false, mode: 'cloud', reason: msg, mountedNow: [], alreadyMounted: [], failed: [] };
    }
  }

  function unmountWorld(worldId, optionsArg = {}) {
    const wid = _ksCwbSafeText(worldId).trim();
    if (!isCloudMode()) {
      return Promise.resolve({ ok: false, mode: 'offline', worldId: wid, reason: '离线备份卡不支持卸载世界书分片' });
    }
    if (!wid) {
      return Promise.resolve({ ok: false, mode: 'cloud', worldId: '', reason: '缺少目标世界 ID' });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};

    return enqueueMutation(async () => {
      const activeWorldId = resolveActiveWorldId();
      if (wid === activeWorldId) {
        return { ok: false, mode: 'cloud', worldId: wid, reason: '当前游玩世界不可卸载' };
      }

      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, worldId: wid, reason: 'card-switched' };
      }

      try {
        const { manifest, version } = await loadManifest({ force: false });
        assertCardLock(lockBefore, wbApi);

        const wMeta = manifest.worldbooks.worlds?.[wid];
        if (!wMeta) {
          return { ok: false, mode: 'cloud', worldId: wid, reason: `未知世界分片: ${wid}` };
        }
        const removeUidSet = new Set((wMeta.uids || []).map(Number).filter(Number.isFinite));

        const bound = await wbApi.getCharWorldbookNames?.('current');
        const wbName = _ksCwbSafeText(bound?.primary).trim() || getDefaultWorldbookName();
        const rawEntries = await wbApi.getWorldbook?.(wbName);
        assertCardLock(lockBefore, wbApi);

        const inspection = inspectWorldbookState(rawEntries, manifest);
        if (!inspection.worlds[wid]?.mounted && !inspection.stamp?.mountedWorlds?.[wid]) {
          updateStatusSnapshot(wbName, manifest, inspection);
          return {
            ok: true,
            mode: 'cloud',
            wbName,
            worldId: wid,
            removedCount: 0,
            alreadyUnmounted: true,
            customEntryCount: inspection.customEntryCount,
          };
        }
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };
        delete nextMountedMap[wid];

        const stampPayload = codec.buildPayload({
          cardVersion: version || KS_CLOUD_WB_VERSION,
          coreSha256: inspection.core.unverifiedLegacy ? '' : inspection.core.sha256,
          mountedWorlds: nextMountedMap,
        });

        let removedCount = 0;
        const finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (liveEntries) => {
          const filtered = [];
          for (const item of liveEntries) {
            const uid = _ksCwbEntryUid(item);
            if (uid === inspection.stampUid) continue;
            if (Number.isFinite(uid) && removeUidSet.has(uid)) {
              removedCount += 1;
              continue;
            }
            // Preserve core entries, other mounted worlds, and ALL user custom entries
            filtered.push(item);
          }
          filtered.push(codec.createThStamp(stampPayload));
          return filtered;
        });

        mirrorStampMetadata(stampPayload, wbName);
        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        updateStatusSnapshot(wbName, manifest, finalInspection);

        await notifyPostMutation({
          action: 'unmount',
          wbName,
          unmountedWorldId: wid,
          removedCount,
          customEntryCount: finalInspection.customEntryCount,
        }, {
          skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
          lockBefore,
        });

        return {
          ok: true,
          mode: 'cloud',
          wbName,
          worldId: wid,
          removedCount,
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return { ok: false, aborted: true, worldId: wid, reason: 'card-switched' };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        return { ok: false, mode: 'cloud', worldId: wid, reason: msg };
      }
    });
  }

  function detectDirtyEntries(liveEntries, baselineEntries, uids) {
    const uidSet = new Set((uids || []).map(Number).filter(Number.isFinite));
    const baseByUid = new Map();
    for (const b of _ksCwbEntryList(baselineEntries)) {
      const u = _ksCwbEntryUid(b);
      if (Number.isFinite(u) && uidSet.has(u)) baseByUid.set(u, b);
    }
    const dirty = [];
    for (const cur of _ksCwbEntryList(liveEntries)) {
      const u = _ksCwbEntryUid(cur);
      if (!Number.isFinite(u) || !baseByUid.has(u)) continue;
      const base = baseByUid.get(u);
      const curContent = _ksCwbSafeText(cur.content);
      const baseContent = _ksCwbSafeText(base.content);
      const curKeys = JSON.stringify(_ksCwbEntryKeys(cur));
      const baseKeys = JSON.stringify(_ksCwbEntryKeys(base));
      if (curContent !== baseContent || curKeys !== baseKeys) {
        dirty.push({
          uid: u,
          name: _ksCwbSafeText(cur.name ?? cur.comment ?? base.name ?? base.comment).trim(),
        });
      }
    }
    return dirty;
  }

  function checkAndSyncMountedWorldbooks(optionsArg = {}) {
    if (!isCloudMode()) {
      return Promise.resolve({
        ok: true,
        mode: 'offline',
        skipped: true,
        updated: false,
        updatedModules: [],
        details: [],
      });
    }

    const reqOpts = _ksCwbIsPlainObject(optionsArg) ? optionsArg : {};
    const interactive = reqOpts.interactive !== false;
    const force = Boolean(reqOpts.force);

    return enqueueMutation(async () => {
      const wbApi = getWbApi();
      const lockBefore = _ksCwbCaptureCardIdentity(H, wbApi, getDefaultWorldbookName());
      if (lockBefore.hasIdentity && !lockBefore.isKinderSurprise) {
        return { ok: false, aborted: true, reason: 'card-switched', updated: false, updatedModules: [], details: [] };
      }

      let pendingModulesOnError = [];
      try {
        const { manifest, version, source } = await loadManifest({
          force,
          providedManifest: reqOpts.manifest || null,
        });
        assertCardLock(lockBefore, wbApi);

        const primaryRes = await ensurePrimaryWorldbook(wbApi, manifest, lockBefore);
        const wbName = primaryRes.wbName;
        const liveEntries = primaryRes.entries;
        const inspection = inspectWorldbookState(liveEntries, manifest);

        const candidates = [];
        const coreLatest = _ksCwbSafeText(manifest.worldbooks.core?.sha256).trim().toLowerCase();
        if (
          inspection.core.mounted
          && coreLatest
          && (force || inspection.core.hasUpdate)
        ) {
          candidates.push({
            kind: 'core',
            worldId: null,
            shardKey: 'core',
            moduleKey: 'worldbook:core',
            label: '核心规则',
            meta: manifest.worldbooks.core,
            installedSha: inspection.core.sha256,
            unverifiedLegacy: Boolean(inspection.core.unverifiedLegacy),
          });
        }

        for (const wid of inspection.mountedWorldIds) {
          const wState = inspection.worlds[wid];
          const wMeta = manifest.worldbooks.worlds?.[wid];
          if (!wMeta || !wState) continue;
          if (force || wState.hasUpdate) {
            candidates.push({
              kind: 'world',
              worldId: wid,
              shardKey: `world:${wid}`,
              moduleKey: `worldbook:${wid}`,
              label: wState.name,
              meta: wMeta,
              installedSha: wState.sha256,
              unverifiedLegacy: Boolean(wState.unverifiedLegacy),
            });
          }
        }

        pendingModulesOnError = candidates.map((c) => c.moduleKey);

        if (!candidates.length) {
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate: false,
            pendingModules: [],
            pendingReason: '',
          });
          await ensureCoreBaselineCached(manifest, version);
          return { ok: true, mode: 'cloud', updated: false, updatedModules: [], details: [] };
        }

        const targetCompositeHash = candidates
          .map((c) => `${c.shardKey}:${_ksCwbSafeText(c.meta.shortHash || c.meta.sha256?.slice(0, 8))}`)
          .sort()
          .join('|');
        const deferKey = `${_ksCwbDeferPrefix}${wbName}::${targetCompositeHash}`;
        const storage = _ksCwbGetLocalStorage(H);

        if (!force && !interactive && storage?.getItem?.(deferKey) === '1') {
          updateStatusSnapshot(wbName, manifest, inspection, {
            hasPendingUpdate: true,
            pendingModules: candidates.map((c) => c.moduleKey),
            pendingReason: statusSnapshot.pendingReason === 'dirty-conflict' ? 'dirty-conflict' : 'outdated',
          });
          return {
            ok: true,
            mode: 'cloud',
            updated: false,
            deferred: true,
            updatedModules: [],
            details: [],
          };
        }

        // Detect manually modified official entries ONLY against verified matching cached baseline
        const sync = getCloudSync();
        const dirtyEntries = [];
        for (const cand of candidates) {
          const found = await detectSafeDirtyEntriesForShard(
            sync,
            liveEntries,
            cand.shardKey,
            cand.meta.uids,
            cand.installedSha,
            cand.unverifiedLegacy,
          );
          for (const item of found) {
            dirtyEntries.push(item);
          }
        }
        assertCardLock(lockBefore, wbApi);

        if (dirtyEntries.length > 0 || reqOpts.requireConfirm === true) {
          const pendingReason = dirtyEntries.length > 0 ? 'dirty-conflict' : 'outdated';
          if (!interactive) {
            updateStatusSnapshot(wbName, manifest, inspection, {
              hasPendingUpdate: true,
              pendingModules: candidates.map((c) => c.moduleKey),
              pendingReason,
            });
            return {
              ok: true,
              mode: 'cloud',
              updated: false,
              needsConfirm: true,
              dirtyEntries,
              updatedModules: [],
              details: [],
            };
          }
          const confirmChoice = typeof opts.confirmUpgrade === 'function'
            ? await opts.confirmUpgrade({ wbName, targetHash: targetCompositeHash, dirtyEntries, candidates })
            : await _ksCwbShowDomUpgradeModal(H, { wbName, dirtyEntries, candidates });
          assertCardLock(lockBefore, wbApi);
          if (confirmChoice !== 'update' && confirmChoice !== true) {
            try {
              storage?.setItem?.(deferKey, '1');
            } catch {
              // ignore storage quota errors
            }
            updateStatusSnapshot(wbName, manifest, inspection, {
              hasPendingUpdate: true,
              pendingModules: candidates.map((c) => c.moduleKey),
              pendingReason,
            });
            return {
              ok: true,
              mode: 'cloud',
              updated: false,
              deferred: true,
              dirtyEntries,
              updatedModules: [],
              details: [],
            };
          }
        }

        const previousEntries = _ksCwbClone(liveEntries);
        const shardPackages = [];
        const updatedModules = [];
        const details = [];
        let nextCoreSha = inspection.core.unverifiedLegacy ? '' : inspection.core.sha256;
        const nextMountedMap = { ...inspection.effectiveMountedStampMap };

        for (const cand of candidates) {
          const loaded = await loadShard(cand.shardKey, cand.meta, version, { preferCacheOnError: false });
          assertCardLock(lockBefore, wbApi);
          shardPackages.push({
            kind: cand.kind,
            worldId: cand.worldId,
            uids: cand.meta.uids || [],
            entries: loaded.data.entries,
            preserveEnabled: true,
            isInitialNonActiveWorld: false,
          });
          if (cand.kind === 'core') {
            nextCoreSha = loaded.sha256;
          } else {
            nextMountedMap[cand.worldId] = {
              sha256: loaded.sha256,
              shortHash: loaded.shortHash,
              entryCount: loaded.data.entries.length,
              version,
            };
          }
          updatedModules.push(cand.moduleKey);
          details.push({
            key: cand.moduleKey,
            updated: true,
            version,
            shortHash: loaded.shortHash,
            source: loaded.source || source,
          });
        }

        const stampPayload = codec.buildPayload({
          cardVersion: version || KS_CLOUD_WB_VERSION,
          coreSha256: nextCoreSha,
          mountedWorlds: nextMountedMap,
        });

        const activeWorldId = resolveActiveWorldId();
        const finalEntries = await writeWorldbookAtomic(wbApi, wbName, lockBefore, (curEntries) => (
          mergeShardsIntoEntries(curEntries, {
            shardPackages,
            stampPayload,
            stampUid: inspection.stampUid,
            activeWorldId,
          })
        ));

        mirrorStampMetadata(stampPayload, wbName);
        try {
          storage?.removeItem?.(deferKey);
        } catch {
          // ignore
        }

        const finalInspection = inspectWorldbookState(finalEntries, manifest);
        const remainingPending = computePendingModules(finalInspection);
        updateStatusSnapshot(wbName, manifest, finalInspection, {
          hasPendingUpdate: remainingPending.length > 0,
          pendingModules: remainingPending,
          pendingReason: remainingPending.length > 0 ? 'outdated' : '',
        });

        const upgradeId = _ksCwbNextUpgradeId();
        await notifyPostMutation({
          action: 'upgrade',
          upgradeId,
          wbName,
          updatedModules,
          previousEntries,
          nextEntries: _ksCwbClone(finalEntries),
          customEntryCount: finalInspection.customEntryCount,
        }, {
          skipConsoleSync: Boolean(reqOpts.skipConsoleSync),
          lockBefore,
        });

        return {
          ok: true,
          mode: 'cloud',
          wbName,
          upgradeId,
          updated: updatedModules.length > 0,
          updatedModules,
          details,
          hasPendingUpdate: remainingPending.length > 0,
          customEntryCount: finalInspection.customEntryCount,
        };
      } catch (err) {
        if (err?.code === _ksCwbCardSwitchedCode) {
          return { ok: false, aborted: true, reason: 'card-switched', updated: false, updatedModules: [], details: [] };
        }
        const msg = _ksCwbSafeText(err?.message || err);
        statusSnapshot.lastError = msg;
        if (pendingModulesOnError.length > 0) {
          statusSnapshot.hasPendingUpdate = true;
          statusSnapshot.pendingModules = [...pendingModulesOnError];
          statusSnapshot.pendingReason = 'outdated';
        }
        return { ok: false, mode: 'cloud', reason: msg, updated: false, updatedModules: [], details: [] };
      }
    });
  }

  function getStatus() {
    const cloud = isCloudMode();
    return {
      ...statusSnapshot,
      mode: cloud ? 'cloud' : 'offline',
      cloudMode: cloud,
      isCloudMode: cloud,
      mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
      mountedWorldIds: [...statusSnapshot.mountedWorldIds],
      hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
      pendingModules: [...statusSnapshot.pendingModules],
      pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
    };
  }

  async function getDetailedStatus({ forceRefresh = false } = {}) {
    const activeWorldId = resolveActiveWorldId();
    if (!isCloudMode()) {
      const reg = getRegistry();
      const worldList = Array.isArray(reg?.worldList) ? reg.worldList : [];
      return {
        ok: true,
        cloudMode: false,
        isCloudMode: false,
        mode: 'offline',
        wbName: getDefaultWorldbookName(),
        version: _ksCwbSafeText(reg?.meta?.version, KS_CLOUD_WB_VERSION),
        activeWorldId,
        core: { mounted: true, unverifiedLegacy: false, entryCount: 16, totalEntryCount: 16, sha256: '', shortHash: '', latestSha256: '', hasUpdate: false },
        worlds: worldList.map((w) => ({
          id: w.id,
          worldId: w.id,
          name: w.name || getWorldDisplayName(w.id),
          mounted: true,
          isActive: w.id === activeWorldId,
          entryCount: 0,
          totalEntryCount: 0,
          sha256: '',
          shortHash: 'offline',
          latestSha256: '',
          latestShortHash: '',
          hasUpdate: false,
          legacyDetected: false,
          unverifiedLegacy: false,
        })),
        mountedWorlds: {},
        mountedWorldIds: worldList.map((w) => w.id),
        unmountedWorldIds: [],
        allMounted: true,
        customEntryCount: 0,
        hasPendingUpdate: false,
        pendingModules: [],
        pendingReason: '',
      };
    }

    try {
      const { manifest, version } = await loadManifest({ force: Boolean(forceRefresh) });
      const wbApi = getWbApi();
      let wbName = '';
      try {
        const bound = await wbApi.getCharWorldbookNames?.('current');
        wbName = _ksCwbSafeText(bound?.primary).trim();
      } catch {
        wbName = '';
      }
      wbName = wbName || getDefaultWorldbookName();
      let entries = [];
      try {
        entries = _ksCwbEntryList(await wbApi.getWorldbook?.(wbName));
      } catch {
        entries = [];
      }
      const inspection = inspectWorldbookState(entries, manifest);
      updateStatusSnapshot(wbName, manifest, inspection);

      const worldsList = Object.values(inspection.worlds).map((w) => ({
        ...w,
        worldId: w.id,
        isActive: w.id === activeWorldId,
      }));
      return {
        ok: true,
        cloudMode: true,
        isCloudMode: true,
        mode: 'cloud',
        wbName,
        version,
        activeWorldId,
        core: inspection.core,
        worlds: worldsList,
        mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
        mountedWorldIds: [...inspection.mountedWorldIds],
        unmountedWorldIds: [...inspection.unmountedWorldIds],
        allMounted: inspection.unmountedWorldIds.length === 0,
        customEntryCount: inspection.customEntryCount,
        hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
        pendingModules: [...statusSnapshot.pendingModules],
        pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
      };
    } catch (err) {
      const msg = _ksCwbSafeText(err?.message || err);
      statusSnapshot.lastError = msg;
      return {
        ok: false,
        cloudMode: true,
        isCloudMode: true,
        mode: 'cloud',
        wbName: statusSnapshot.wbName || getDefaultWorldbookName(),
        version: statusSnapshot.cardVersion,
        activeWorldId,
        reason: msg,
        worlds: [],
        mountedWorlds: _ksCwbClone(statusSnapshot.mountedWorlds),
        mountedWorldIds: [...statusSnapshot.mountedWorldIds],
        unmountedWorldIds: [],
        allMounted: false,
        customEntryCount: statusSnapshot.customEntryCount,
        hasPendingUpdate: Boolean(statusSnapshot.hasPendingUpdate),
        pendingModules: [...statusSnapshot.pendingModules],
        pendingReason: _ksCwbSafeText(statusSnapshot.pendingReason),
      };
    }
  }

  function destroy() {
    destroyed = true;
    try {
      const doc = H?.document || (typeof document !== 'undefined' ? document : null);
      const modal = doc?.getElementById?.('ks-cloud-wb-upgrade-modal');
      if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    } catch {
      // ignore
    }
    if (H && H.__KS_CLOUD_WB__ === api) {
      try {
        delete H.__KS_CLOUD_WB__;
      } catch {
        H.__KS_CLOUD_WB__ = undefined;
      }
    }
  }

  const api = {
    version: KS_CLOUD_WB_VERSION,
    isCloudMode,
    getStatus,
    getDetailedStatus,
    prefetchWorldShards,
    ensureWorldsMounted,
    mountWorld,
    mountAllWorlds,
    unmountWorld,
    checkAndSyncMountedWorldbooks,
    destroy,
  };

  if (H && typeof H === 'object') {
    H.__KS_CLOUD_WB__ = api;
  }
  return api;
}

  const KS_OPENING_VERSION = '0.4.4';

  function publishAuthoritativeRegistry(reg) {
    if (!reg || typeof reg !== 'object') return;
    try {
      if (HOST) HOST.__KS_REGISTRY__ = reg;
    } catch {
      // Read-only host environments safely skip exposing the registry cache.
    }
    try {
      globalThis.__KS_REGISTRY__ = reg;
    } catch {
      // Read-only globalThis safely skips.
    }
    const queues = [];
    try {
      if (HOST && Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
        queues.push(HOST.__KS_REGISTRY_LISTENERS__);
      }
    } catch {}
    try {
      if (
        Array.isArray(globalThis.__KS_REGISTRY_LISTENERS__)
        && globalThis.__KS_REGISTRY_LISTENERS__ !== HOST?.__KS_REGISTRY_LISTENERS__
      ) {
        queues.push(globalThis.__KS_REGISTRY_LISTENERS__);
      }
    } catch {}
    queues.forEach(queue => {
      const pending = queue.splice(0, queue.length);
      pending.forEach(fn => {
        if (typeof fn === 'function') {
          try {
            fn(reg);
          } catch {}
        }
      });
    });
  }

  // v0.4.0 Round 2 A-P1-1 + v0.4.1: Purge stale cloud handles when switching from a cloud card
  // to an offline backup card without page reload (strictly gated on __KS_BUILD_MODE__ === 'offline').
  if (typeof __KS_BUILD_MODE__ !== 'undefined' && __KS_BUILD_MODE__ === 'offline') {
    try {
      HOST?.__KS_CLOUD_WB__?.destroy?.();
    } catch {}
    const staleCloudKeys = [
      '__KS_CLOUD_SYNC__',
      '__KS_CLOUD_REGISTRY_PARTS__',
      '__KS_CLOUD_MANIFEST_PROMISE__',
      '__KS_CLOUD_WB__',
    ];
    [HOST, globalThis].forEach(scope => {
      if (!scope || typeof scope !== 'object') return;
      staleCloudKeys.forEach(key => {
        if (key in scope) {
          try {
            delete scope[key];
          } catch {
            try {
              scope[key] = undefined;
            } catch {}
          }
        }
      });
    });
  }

  function resolveAuthoritativeRegistry() {
    if (
      typeof KS_REGISTRY !== 'undefined'
      && KS_REGISTRY
      && typeof KS_REGISTRY === 'object'
      && Array.isArray(KS_REGISTRY.worldList)
      && KS_REGISTRY.worldList.length > 0
    ) {
      return KS_REGISTRY;
    }
    const cloudParts = HOST?.__KS_CLOUD_REGISTRY_PARTS__ || globalThis.__KS_CLOUD_REGISTRY_PARTS__ || null;
    const hydratorFn = typeof hydrateCompactRegistry === 'function'
      ? hydrateCompactRegistry
      : (typeof HOST?.__KS_REGISTRY_HYDRATOR__?.hydrateCompactRegistry === 'function'
        ? HOST.__KS_REGISTRY_HYDRATOR__.hydrateCompactRegistry
        : (typeof globalThis.hydrateCompactRegistry === 'function' ? globalThis.hydrateCompactRegistry : null));
    if (cloudParts && cloudParts.core && cloudParts.worlds && typeof hydratorFn === 'function') {
      try {
        const hydrated = hydratorFn(cloudParts.core, cloudParts.worlds);
        if (hydrated && typeof hydrated === 'object' && Array.isArray(hydrated.worldList) && hydrated.worldList.length > 0) {
          return hydrated;
        }
      } catch (err) {
        console.warn('[KinderSurprise] Cloud registry hydration failed:', err);
      }
    }
    if (HOST?.__KS_REGISTRY__ && Array.isArray(HOST.__KS_REGISTRY__.worldList) && HOST.__KS_REGISTRY__.worldList.length > 0) {
      return HOST.__KS_REGISTRY__;
    }
    if (globalThis.__KS_REGISTRY__ && Array.isArray(globalThis.__KS_REGISTRY__.worldList) && globalThis.__KS_REGISTRY__.worldList.length > 0) {
      return globalThis.__KS_REGISTRY__;
    }
    return null;
  }

  const AUTHORITATIVE_REGISTRY = resolveAuthoritativeRegistry();
  const HAS_COMPILED_REGISTRY = Boolean(AUTHORITATIVE_REGISTRY);

  if (AUTHORITATIVE_REGISTRY) {
    // Stage 3 / v0.4.0 single-source guarantee (offline compact & cloud parts hydration):
    // unconditionally publish authoritative registry and wake all queued listeners immediately.
    publishAuthoritativeRegistry(AUTHORITATIVE_REGISTRY);
  }

  // Clean up any prior hot-reloaded instance before initializing.
  if (HOST && HOST.__KS_OPENING__ && typeof HOST.__KS_OPENING__.destroy === 'function') {
    try {
      HOST.__KS_OPENING__.destroy();
    } catch (error) {
      console.warn('[KinderSurprise] Previous opening cleanup failed:', error);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. Constants & Defensive Fallback Registry (used only if unbuilt standalone)
  // ---------------------------------------------------------------------------
  const CARD_VERSION = KS_OPENING_VERSION;
  const STYLE_ID = 'ks-opening-style';
  const MOUNT_ID = 'ks-opening-mount';
  const ROOT_ID = 'ks-opening-root';
  const SHELL_ID = 'ks-opening-shell';
  const MODAL_OVERLAY_ID = 'ks-opening-modal-overlay';
  const SHELL_CLOSE_MARKER = '<!-- /ks-opening-shell -->';
  const CHAT_META_CONFIG_KEY = 'ks_opening_config_v1';
  const STORAGE_DRAFT_PREFIX = 'kinder-surprise:opening:draft:v1:';
  const STORAGE_LAST_CONFIG_KEY = 'kinder-surprise:opening:last-config:v1';
  const STORAGE_PRESETS_KEY = 'kinder-surprise:opening:presets:v1';
  const STORAGE_MY_PERSONA_KEY = 'kinder-surprise:opening:my-persona:v1';
  const PLAYER_VISUAL_KEY = '__KS_PLAYER__';
  const VISUAL_CONFIG_KEY = 'kinder-surprise:visuals:v1';
  const VISUAL_LOCAL_INDEX_KEY = 'kinder-surprise:visuals-local:v1';
  const VISUAL_IDB_NAME = 'ks_custom_visuals_db_v1';
  const VISUAL_IDB_STORE = 'images';
  const EQUIPMENT_SLOTS = Object.freeze(['主武器', '副武器', '身体', '头部', '饰品', '核心装置']);
  const ITEM_QUALITIES = Object.freeze(['普通', '精良', '稀有', '史诗', '传说']);
  const ASSET_STATUS_OPTIONS = Object.freeze(['正常营业', '自住', '停业修缮']);

  const PROTAGONIST_MODES = Object.freeze([
    Object.freeze({
      value: '存在且顶替',
      label: '存在且顶替',
      shortLabel: '顶替原位',
      desc: '以你的原创角色承接原著核心剧情位，原作同伴正常互动，避免剧情重心冲突。',
    }),
    Object.freeze({
      value: '扮演原著主角',
      label: '扮演原著主角',
      shortLabel: '扮演主角',
      desc: '直接扮演所选世界的原著预设主角本人，自动隐藏同名 NPC 条目并承接其人际圈。',
    }),
    Object.freeze({
      value: '存在且不顶替',
      label: '存在且不顶替',
      shortLabel: '并行共存',
      desc: '原著主角保留在原本位置，你以独立原创身份并行介入世界线，自由交汇。',
    }),
    Object.freeze({
      value: '不存在',
      label: '不存在',
      shortLabel: '主角缺席',
      desc: '该世界原著主角不登场，关键节点可由玩家或你指定的其他角色承担。',
    }),
  ]);

  const DEFAULT_AFFECTION_STAGES = Object.freeze([
    Object.freeze({
      min: -100,
      max: -91,
      name: '仇恨憎恶',
      attitude: '称呼：只以“敌人”指代；语气：压低声量、短句打断，句尾带明确拒绝；行为：当面阻止玩家同行，并在玩家靠近时举起武器；边界：玩家解释、示好或靠近时立即攻击或驱逐；变化原因：正文已经发生该角色认定玩家不可共存的敌对事件。',
    }),
    Object.freeze({
      min: -90,
      max: -71,
      name: '深恶痛绝',
      attitude: '称呼：只称“你”或以身份职务称呼；语气：语速放缓，回答前停顿后明确拒绝；行为：当面结束话题并离开，拒绝并排行动；边界：玩家单独接近或替该角色解释时立即制止；变化原因：正文已经发生该角色持续排斥玩家并拒绝和解的事件。',
    }),
    Object.freeze({
      min: -70,
      max: -51,
      name: '厌恶',
      attitude: '称呼：以身份或职务称呼玩家；语气：用短句回应，被打断时明显加重语气；行为：只处理必要事务，完成后立刻离开；边界：玩家谈私人话题或靠近时转身避开；变化原因：正文已经发生该角色对玩家形成稳定负面印象的事件。',
    }),
    Object.freeze({
      min: -50,
      max: -31,
      name: '反感',
      attitude: '称呼：以职位、种族或“你”称呼；语气：音量克制，先反问再作答，带明显怀疑；行为：只在任务需要时合作，并保持一臂以上距离；边界：玩家开亲密玩笑或越界提问时直接拒绝；变化原因：正文已经发生让该角色对玩家产生明确戒心的事件。',
    }),
    Object.freeze({
      min: -30,
      max: -11,
      name: '冷淡',
      attitude: '称呼：直呼玩家姓名；语气：平稳短句，回应后不主动续话；行为：只回答必要问题，不主动分享自己的计划；边界：玩家追问私人经历或依赖关系时结束话题；变化原因：正文尚未发生足以让该角色主动拉近距离的事件。',
    }),
    Object.freeze({
      min: -10,
      max: 10,
      name: '陌生',
      attitude: '称呼：只称“你”；语气：音量正常，问题简短，回答留有停顿；行为：只在当前场合需要时交流，不透露私人安排；边界：玩家询问私密信息或提出同行时先确认理由；变化原因：正文已经发生该角色与玩家首次正式接触的事件。',
    }),
    Object.freeze({
      min: 11,
      max: 30,
      name: '留意',
      attitude: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
    }),
    Object.freeze({
      min: 31,
      max: 50,
      name: '熟知',
      attitude: '称呼：直呼玩家姓名；语气：自然对话，遇到分歧时直接指出；行为：主动分享一项与当前任务有关的计划，并邀请玩家合作；边界：玩家替该角色做决定时当面拒绝；变化原因：正文已经发生双方多次可靠合作并建立基本信任的事件。',
    }),
    Object.freeze({
      min: 51,
      max: 70,
      name: '友善',
      attitude: '称呼：直呼玩家姓名；语气：语速放松，开心时加重尾音，不满时直接说明；行为：主动询问玩家状况，并在任务中先照顾玩家；边界：玩家越权替该角色承诺或索取时明确拒绝；变化原因：正文已经发生玩家稳定支持并成为可信伙伴的事件。',
    }),
    Object.freeze({
      min: 71,
      max: 90,
      name: '亲近',
      attitude: '称呼：直呼玩家姓名；语气：在普通对话中直接说出高兴、担心或不满，不再用客套话遮掩；行为：主动要求同行，遇险时先确认玩家安全；边界：玩家刻意疏远或试探感情时当场追问；变化原因：正文已经发生双方形成稳定特殊羁绊的事件。',
    }),
    Object.freeze({
      min: 91,
      max: 100,
      name: '亲密',
      attitude: '称呼：直呼玩家姓名；语气：用贴近的低声或放松笑声表达关心，也能直接说出害怕失去对方；行为：主动提出共同计划，遇到危险时优先拉回玩家；边界：玩家伤害或背叛时停止亲近，当面质问并拉开距离；变化原因：正文已经发生双方长期互相扶持并确认特殊关系的事件。',
    }),
  ]);

  const DEFAULT_TRUST_STAGES = Object.freeze([
    Object.freeze({ min: 0, max: 19, name: '戒备观望' }),
    Object.freeze({ min: 20, max: 39, name: '有限协作' }),
    Object.freeze({ min: 40, max: 59, name: '可靠同伴' }),
    Object.freeze({ min: 60, max: 79, name: '深度信赖' }),
    Object.freeze({ min: 80, max: 94, name: '生死相托' }),
    Object.freeze({ min: 95, max: 100, name: '绝对托付' }),
  ]);

  const COMBAT_TIERS = Object.freeze({
    T0: 'T0 星球灭绝级',
    T1: 'T1 文明覆灭级',
    T2: 'T2 城市毁灭级',
    T3: 'T3 战场王牌级',
    T4: 'T4 常规战斗级',
    T5: 'T5 准战斗级',
    T6: 'T6 无战力级',
    T7: 'T7 微弱战力级',
  });

  const ATTITUDE_FORMAT_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;

  const DEFAULT_FALLBACK_REGISTRY = Object.freeze({
    meta: Object.freeze({
      cardName: 'KinderSurprise',
      version: CARD_VERSION,
      worldbookName: 'KinderSurprise',
      namespace: 'ks',
      defaultMoney: 1500,
      defaultWorldId: 'silver-palace',
      terminalTitleFallback: '通讯终端',
      gachaAppTitle: '跨界结缘',
      defaultCurrencyName: '货币',
      defaultGachaTokenName: '跨界信标',
    }),
    worldList: Object.freeze([
      Object.freeze({
        id: 'silver-palace',
        name: '白银之城',
        shortName: '白银之城',
        version: '白银之城 / 公测 1.0',
        tagline: '液态白银与十二街区的维多利亚悬疑侦探都市',
        themeColor: '#94a3b8',
        accentColor: '#e2e8f0',
        idPrefix: 'SP',
        defaultChapter: 2,
        maxChapters: 3,
        terminalTitle: '白银讯机',
        sceneUrl: '',
        chapters: Object.freeze([
          Object.freeze({
            num: 1,
            id: 'SP-C01',
            title: '序章 浮行之宫授勋遇袭案',
            wbId: 200,
            defaultTime: '三年前 · 浮行之宫授勋日 19:30',
            defaultLocation: Object.freeze({
              id: 'SP-LOC-001',
              name: '白银城-浮行之宫-授勋大厅',
            }),
            summary: '三年前〈高点〉，双子侦探在浮行之宫授勋典礼遭遇突发袭击。',
          }),
          Object.freeze({
            num: 2,
            id: 'SP-C02',
            title: '第一章 · 焚尽灰姑娘',
            wbId: 201,
            defaultTime: '菲莉亚娜3年 · 秋 09:00',
            defaultLocation: Object.freeze({
              id: 'SP-LOC-002',
              name: '白银城-爵区-莫格街-数探事务所',
            }),
            summary: '菲莉亚娜3年秋，在莫格街数探事务所重启调查，揭开无名焦尸案与液态白银暗流。',
          }),
        ]),
        defaultLocation: Object.freeze({
          id: 'SP-LOC-002',
          name: '白银城-爵区-莫格街-数探事务所',
        }),
        defaultTime: '菲莉亚娜3年 · 秋 09:00',
        currency: Object.freeze({
          primaryName: '盎司',
          primarySymbol: 'Oz',
          specialCurrencies: Object.freeze([
            Object.freeze({ id: 'cross_beacon', name: '跨界信标', defaultAmount: 10 }),
          ]),
        }),
        protagonists: Object.freeze([
          Object.freeze({
            id: 'SP-CHAR-MUNIN-001',
            worldId: 'silver-palace',
            isCanon: true,
            charId: 'SP-CHAR-MUNIN-001',
            exclusiveTwinId: 'SP-CHAR-HUGIN-001',
            twinRole: 'sister',
            name: '雾宁',
            defaultName: '雾宁',
            roleLabel: '双子侦探·姐姐',
            gender: '女',
            age: 20,
            race: '人类',
            faction: '数探事务所',
            origin: '白银城·双子侦探',
            personality: '冷静敏锐、逻辑缜密、行动果断，重视兄妹羁绊与案件真相',
            goal: '查明浮行之宫授勋遇袭案与白银城液态白银异变背后的真相',
            summary: '白银城莫格街数探事务所双子侦探中的姐姐，常年与弟弟海基搭档勘破奇案。',
            publicCodename: '双子侦探·姐',
            publicIdentityTag: '数探事务所侦探',
            avatarCrop: 'headshot',
            starterEquipment: Object.freeze([
              Object.freeze({ 显示名: '银雕左轮手枪', 品质: '精良', 类型: '装备', 位置: '随身佩枪', 描述: '数探事务所配发的银雕左轮，握柄刻有细密防滑纹。', 已装备: true }),
              Object.freeze({ 显示名: '渡鸦手杖剑', 品质: '精良', 类型: '装备', 位置: '右手武器', 描述: '暗藏细刃的黑木手杖，兼顾仪态与近身防卫。', 已装备: true }),
            ]),
            starterBag: Object.freeze([
              Object.freeze({ 显示名: '便携液态白银反应釜', 品质: '精良', 类型: '道具', 位置: '随身背包', 描述: '用于现场检定液态白银残留与异常反应的便携仪器。' }),
              Object.freeze({ 显示名: '莫格街证物袋', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '内含放大镜、密封证物纸袋与炭笔勘查册。' }),
            ]),
            appearance: Object.freeze({
              外貌: '浅银白色长发泛着淡薰衣草冷调，齐眉分层碎刘海，右侧肩前垂落一大束精细打卷的螺旋长卷发；清透的冰蓝至天蓝色虹膜正中嵌着一粒醒目猩红圆点，下眼睑带琥珀橘红晕染，神情冷静自信，唇角常含一抹从容浅笑；身姿挺拔利落，举手投足透出维多利亚名侦探的优雅与克制气度',
              上装: '高立领炭黑银饰短款披肩外套，翻出亮紫罗兰色内衬，左肩饰银雕徽板与蓝色排穗肩章，内搭白色竖褶衬衫与炭黑紫翻领修身马甲',
              下装: '炭黑高腰细竖条纹紧身热裤，腰佩银扣皮带与银白滚边口袋，双腿全覆光泽感深黑半透连裤丝袜，右大腿系深棕黑色双环皮质战术腿环与左轮枪套，脚穿带银白搭扣的黑色复古细高跟短靴',
              饰品: '头戴绕银灰丝带与黄铜半圆扣、左侧探出深蓝紫羽毛簇的炭黑宽檐侦探礼帽，左耳垂细长蓝绿色圈形耳坠与银珠链，颈悬黑绳双片尖喙银吊坠，双手戴纯白色短手套，左腕扣着一枚银色蒸汽机械护腕仪表装置',
              其他: '',
            }),
          }),
          Object.freeze({
            id: 'SP-CHAR-HUGIN-001',
            worldId: 'silver-palace',
            isCanon: true,
            charId: 'SP-CHAR-HUGIN-001',
            exclusiveTwinId: 'SP-CHAR-MUNIN-001',
            twinRole: 'brother',
            name: '海基',
            defaultName: '海基',
            roleLabel: '双子侦探·弟弟',
            gender: '男',
            age: 20,
            race: '人类',
            faction: '数探事务所',
            origin: '白银城·双子侦探',
            personality: '沉着观察力强、务实护短，擅长现场勘查与协防断后',
            goal: '协助查明浮行之宫授勋遇袭案真相，守护事务所与白银城日常',
            summary: '白银城莫格街数探事务所双子侦探中的弟弟，沉稳务实，与姐姐雾宁配合默契。',
            publicCodename: '双子侦探·弟',
            publicIdentityTag: '数探事务所侦探',
            avatarCrop: 'headshot',
            starterEquipment: Object.freeze([
              Object.freeze({ 显示名: '双管防身左轮', 品质: '精良', 类型: '装备', 位置: '随身佩枪', 描述: '海基惯用的短管左轮，出枪干脆利落。', 已装备: true }),
              Object.freeze({ 显示名: '铜框单片勘查镜', 品质: '精良', 类型: '装备', 位置: '饰品栏', 描述: '可切换焦距观察微痕与液银结晶的单片眼镜。', 已装备: true }),
            ]),
            starterBag: Object.freeze([
              Object.freeze({ 显示名: '便携重力反应釜', 品质: '精良', 类型: '道具', 位置: '随身背包', 描述: '常备于风衣内袋的重力属性便携反应釜。' }),
              Object.freeze({ 显示名: '现场勘查记录本', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '密密麻麻记着线索草图与街区人脉联络方式。' }),
            ]),
            appearance: Object.freeze({
              外貌: '银灰短发与锐利沉稳眼眸的维多利亚青年男侦探',
              上装: '深色长款侦探风衣配马甲与浅色衬衫',
              下装: '深色修身西裤与皮质短靴',
              饰品: '银质袖扣与侦探胸徽',
              其他: '随身携带左轮配械与勘查记录本',
            }),
          }),
        ]),
      }),
    ]),
    characters: Object.freeze({
      'SP-CHAR-MUNIN-001': Object.freeze({
        id: 'SP-CHAR-MUNIN-001',
        worldId: 'silver-palace',
        name: '雾宁',
        codename: '双子侦探·姐',
        gender: '女',
        wbProId: 220,
        wbLiteId: 221,
        multiForm: false,
        defaultForm: '',
        forms: Object.freeze([]),
        exclusiveTwinId: 'SP-CHAR-HUGIN-001',
        faction: '数探事务所',
        tier: 'T4 常规战斗级·高阶',
        initialAffection: 25,
        initialTrust: 40,
        defaultPresence: true,
        avatarBg: '#475569',
        monogram: '雾',
        summary: '白银城数探事务所双子侦探姐姐，推理缜密且临场冷静。',
      }),
      'SP-CHAR-HUGIN-001': Object.freeze({
        id: 'SP-CHAR-HUGIN-001',
        worldId: 'silver-palace',
        name: '海基',
        codename: '双子侦探·弟',
        gender: '男',
        wbProId: 222,
        wbLiteId: 223,
        multiForm: false,
        defaultForm: '',
        forms: Object.freeze([]),
        exclusiveTwinId: 'SP-CHAR-MUNIN-001',
        faction: '数探事务所',
        tier: 'T4 常规战斗级·高阶',
        initialAffection: 25,
        initialTrust: 40,
        defaultPresence: false,
        avatarBg: '#334155',
        monogram: '海',
        summary: '白银城数探事务所双子侦探弟弟，务实冷静，擅长现场侦察。',
      }),
    }),
    affectionStages: DEFAULT_AFFECTION_STAGES,
    trustStages: DEFAULT_TRUST_STAGES,
  });

  const REGISTRY = AUTHORITATIVE_REGISTRY || DEFAULT_FALLBACK_REGISTRY;

  // ---------------------------------------------------------------------------
  // 2. General Utilities & Safe Registry Accessors
  // ---------------------------------------------------------------------------
  function safeText(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function clampInt(value, min, max, fallback) {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string' && value.trim() === '') return fallback;
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, Math.trunc(num)));
  }

  function cloneJson(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }

  function nowIso() {
    try {
      return new Date().toISOString();
    } catch {
      return '';
    }
  }

  function pad2(num) {
    return String(Math.max(0, Math.trunc(Number(num) || 0))).padStart(2, '0');
  }

  function escapeHtmlText(value) {
    return safeText(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stringifyStringRecord(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([key, value]) => {
      const k = safeText(key).trim();
      if (!k || value === undefined || value === null) return;
      out[k] = typeof value === 'string' ? value : String(value);
    });
    return out;
  }

  function getRegistryMeta() {
    const m = REGISTRY.meta || REGISTRY.KS_META || {};
    return {
      cardName: safeText(m.cardName || 'KinderSurprise'),
      version: safeText(m.version || CARD_VERSION),
      worldbookName: safeText(m.worldbookName || 'KinderSurprise'),
      namespace: safeText(m.namespace || 'ks'),
      defaultWorldId: safeText(m.defaultWorldId || 'silver-palace'),
      terminalTitleFallback: safeText(m.terminalTitleFallback || '通讯终端'),
      gachaAppTitle: safeText(m.gachaAppTitle || '跨界结缘'),
      defaultCurrencyName: safeText(m.defaultCurrencyName || '货币'),
      defaultGachaTokenName: safeText(m.defaultGachaTokenName || '跨界信标'),
      defaultMoney: Number.isFinite(Number(m.defaultMoney))
        ? Math.max(0, Math.round(Number(m.defaultMoney)))
        : 1500,
    };
  }

  function lookupFormMediaUrl(formMap, formName = '') {
    if (!formMap || typeof formMap !== 'object' || Array.isArray(formMap)) return '';
    const key = safeText(formName).trim();
    if (!key) return '';
    if (typeof formMap[key] === 'string' && formMap[key].trim()) {
      return formMap[key].trim();
    }
    const norm = s => safeText(s).replace(/[\s·・\-_()（）【】\[\]「」『』]/g, '').toLowerCase();
    const targetNorm = norm(key);
    if (!targetNorm) return '';
    for (const [k, v] of Object.entries(formMap)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      if (norm(k) === targetNorm) return v.trim();
    }
    return '';
  }

  function normalizePortraitKindValue(rawKind, rawCrop = '') {
    const kind = safeText(rawKind).trim().toLowerCase();
    if (kind === 'standing' || kind === 'headshot' || kind === 'splash') return kind;
    const crop = safeText(rawCrop).trim().toLowerCase();
    if (crop === 'splash') return 'splash';
    if (crop === 'fullbody') return 'standing';
    return 'headshot';
  }

  function normalizePortraitVariants(rawList) {
    if (!Array.isArray(rawList) || !rawList.length) return [];
    const out = [];
    rawList.forEach(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const vUrl = safeText(item.v || item.portraitUrl || '').trim();
      const hUrl = safeText(item.h || item.portraitWideUrl || '').trim();
      if (!vUrl && !hUrl) return;
      out.push({
        ...item,
        id: safeText(item.id || '').trim(),
        key: safeText(item.key || '').trim(),
        label: safeText(item.label || '').trim(),
        group: safeText(item.group || 'wardrobe').trim(),
        safe: item.safe !== false,
        masked: Boolean(item.masked),
        formScope: safeText(item.formScope || '').trim(),
        pairKey: safeText(item.pairKey || '').trim(),
        v: vUrl,
        h: hUrl,
      });
    });
    return out;
  }

  function resolvePortraitUrlSafe(charId, formName = '', explicitUrl = '') {
    const id = safeText(charId).trim();
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    if (ch && typeof ch === 'object') {
      const formUrl = lookupFormMediaUrl(ch.formPortraits, formName);
      if (formUrl) return formUrl;
      if (!formName && ch.defaultForm) {
        const defFormUrl = lookupFormMediaUrl(ch.formPortraits, ch.defaultForm);
        if (defFormUrl) return defFormUrl;
      }
      if (typeof ch.portraitUrl === 'string' && ch.portraitUrl.trim()) {
        return ch.portraitUrl.trim();
      }
    }
    if (id && typeof getCharacterPortraitUrl === 'function') {
      try {
        const resolved = safeText(getCharacterPortraitUrl(id, formName, REGISTRY)).trim();
        if (resolved) return resolved;
      } catch {}
    }
    const directExplicit = safeText(explicitUrl).trim();
    if (directExplicit) return directExplicit;
    if (ch && typeof ch === 'object' && typeof ch.avatarUrl === 'string' && ch.avatarUrl.trim()) {
      return ch.avatarUrl.trim();
    }
    return '';
  }

  function resolveWidePortraitUrlSafe(charId, formName = '', explicitWideUrl = '') {
    const id = safeText(charId).trim();
    const cleanForm = safeText(formName).trim();
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    if (id && typeof getCharacterWidePortraitUrl === 'function') {
      try {
        const resolved = safeText(getCharacterWidePortraitUrl(id, cleanForm, REGISTRY)).trim();
        if (resolved || ch) return resolved;
      } catch {}
    }
    if (ch && typeof ch === 'object') {
      const formWide = lookupFormMediaUrl(ch.formPortraitsWide, cleanForm);
      if (formWide) return formWide;
      if (!cleanForm && ch.defaultForm) {
        const defFormWide = lookupFormMediaUrl(ch.formPortraitsWide, ch.defaultForm);
        if (defFormWide) return defFormWide;
      }
      const hasWideMap = Boolean(ch.formPortraitsWide && typeof ch.formPortraitsWide === 'object' && Object.keys(ch.formPortraitsWide).length > 0);
      const knownForms = Array.isArray(ch.forms) ? ch.forms.map(f => safeText(typeof f === 'string' ? f : (f?.name || f?.id)).trim()).filter(Boolean) : [];
      const isDistinctUnmappedForm = Boolean(
        cleanForm
        && hasWideMap
        && knownForms.includes(cleanForm)
        && safeText(ch.defaultForm).trim()
        && cleanForm !== safeText(ch.defaultForm).trim(),
      );
      if (isDistinctUnmappedForm) return '';
      if (typeof ch.portraitWideUrl === 'string' && ch.portraitWideUrl.trim()) {
        return ch.portraitWideUrl.trim();
      }
    }
    return safeText(explicitWideUrl).trim();
  }

  function resolveAvatarUrlSafe(charId, formName = '', explicitAvatarUrl = '', fallbackPortraitUrl = '') {
    const id = safeText(charId).trim();
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    if (ch && typeof ch === 'object') {
      const formAv = lookupFormMediaUrl(ch.formAvatars, formName);
      if (formAv) return formAv;
      if (!formName && ch.defaultForm) {
        const defFormAv = lookupFormMediaUrl(ch.formAvatars, ch.defaultForm);
        if (defFormAv) return defFormAv;
      }
      const chAvatar = safeText(ch.avatarUrl).trim();
      const chPortrait = safeText(ch.portraitUrl).trim();
      const formPort = lookupFormMediaUrl(ch.formPortraits, formName);
      if (formPort && formPort !== chPortrait) {
        return formPort;
      }
      const hasDedicatedSplitAvatar = Boolean(chAvatar && chAvatar !== chPortrait);
      if (hasDedicatedSplitAvatar) {
        return chAvatar;
      }
      if (formPort) return formPort;
      if (chAvatar) return chAvatar;
    }
    const directExplicit = safeText(explicitAvatarUrl).trim();
    const directFallback = safeText(fallbackPortraitUrl).trim();
    if (directExplicit && directExplicit !== directFallback) return directExplicit;
    if (id && typeof getCharacterAvatarUrl === 'function') {
      try {
        const resolved = safeText(getCharacterAvatarUrl(id, formName, REGISTRY)).trim();
        if (resolved) return resolved;
      } catch {}
    }
    const portraitResolved = resolvePortraitUrlSafe(id, formName, directFallback || directExplicit);
    if (portraitResolved) return portraitResolved;
    return directExplicit;
  }

  function resolvePortraitKindSafe(charId, explicitKind = '', explicitCrop = '') {
    const id = safeText(charId).trim();
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    const rawKind = safeText(ch?.portraitKind || explicitKind).trim();
    if (rawKind === 'standing' || rawKind === 'headshot' || rawKind === 'splash') return rawKind;
    return normalizePortraitKindValue('', explicitCrop || ch?.avatarCrop || '');
  }

  function normalizeAvatarCropValue(rawCrop) {
    const val = safeText(rawCrop).trim();
    if (val === 'splash' || val === 'fullbody') return val;
    return 'headshot';
  }

  function resolveAvatarCropSafe(charId, explicitCrop = '', formName = '', resolvedAvatarUrl = '') {
    const id = safeText(charId).trim();
    const chars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const ch = id ? chars[id] : null;
    const cleanResolvedUrl = safeText(resolvedAvatarUrl).trim();
    const kind = resolvePortraitKindSafe(id, '', explicitCrop);

    // v0.3.6 R2-P1-03: When formAvatars resolves to a standing portrait (e.g. Ashley in SP Ch2),
    // promote crop to 'fullbody' (head-focused 50% 10% scale(1.4)); when switching to a dedicated
    // split headshot (e.g. Cinderella 600x600), return the base headshot crop cleanly.
    if (ch && typeof ch === 'object' && cleanResolvedUrl) {
      const chAvatar = safeText(ch.avatarUrl).trim();
      const chPortrait = safeText(ch.portraitUrl).trim();
      const formPortraitUrl = lookupFormMediaUrl(ch.formPortraits, formName)
        || (!formName && ch.defaultForm ? lookupFormMediaUrl(ch.formPortraits, ch.defaultForm) : '');
      const allFormPortraitUrls = (ch.formPortraits && typeof ch.formPortraits === 'object')
        ? Object.values(ch.formPortraits).map(v => safeText(v).trim()).filter(Boolean)
        : [];
      const matchesStandingPortrait = kind === 'standing' && (
        (formPortraitUrl && cleanResolvedUrl === formPortraitUrl)
        || (chPortrait && cleanResolvedUrl === chPortrait)
        || allFormPortraitUrls.includes(cleanResolvedUrl)
      );
      if (matchesStandingPortrait) {
        return 'fullbody';
      }
      if (chAvatar && chAvatar !== chPortrait && cleanResolvedUrl === chAvatar) {
        return normalizeAvatarCropValue(ch.avatarCrop || explicitCrop);
      }
    }

    if (id && typeof getCharacterAvatarCrop === 'function') {
      try {
        const crop = safeText(getCharacterAvatarCrop(id, REGISTRY)).trim();
        if (crop === 'splash' || crop === 'fullbody' || crop === 'headshot') return crop;
      } catch {}
    }
    const direct = safeText(explicitCrop).trim();
    if (direct === 'splash' || direct === 'fullbody' || direct === 'headshot') return direct;
    if (ch && (ch.avatarCrop === 'splash' || ch.avatarCrop === 'fullbody')) return ch.avatarCrop;
    return 'headshot';
  }

  // Economy helper wrappers (delegating to build-injected economy-helper.js with standalone fallback)
  function ecoNormalizeCredit(value, maxDecimals = 4) {
    if (typeof normalizeDecimalCredit === 'function') {
      try {
        return normalizeDecimalCredit(value, maxDecimals);
      } catch {}
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return 0;
    const clamped = Math.min(n, 999999999);
    const factor = Math.pow(10, clampInt(maxDecimals, 0, 6, 4));
    return Math.round((clamped + Number.EPSILON) * factor) / factor;
  }

  function fmtGroupedInt(value, fallback = 0) {
    const n = Number(value);
    const safe = Number.isFinite(n) ? Math.trunc(n) : Math.trunc(Number(fallback) || 0);
    const sign = safe < 0 ? '-' : '';
    const digits = String(Math.abs(safe));
    return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumberWithCommas(rawStr) {
    const str = safeText(rawStr).trim();
    if (!str) return '0';
    const match = str.match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!match) return str;
    const [, sign, intPart, fracPart] = match;
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fracPart ? `${sign}${grouped}.${fracPart}` : `${sign}${grouped}`;
  }

  function ecoFormatCredit(value, maxDecimals = 4) {
    if (typeof formatCreditDisplay === 'function') {
      try {
        return formatNumberWithCommas(formatCreditDisplay(value, maxDecimals));
      } catch {}
    }
    const dec = clampInt(maxDecimals, 0, 6, 4);
    const norm = ecoNormalizeCredit(value, dec);
    const plain = norm.toFixed(dec).replace(/\.?0+$/, '') || '0';
    return formatNumberWithCommas(plain);
  }

  function resolveUnifiedMonogram(displayName, fallback = '?') {
    const clean = safeText(displayName).trim();
    if (!clean) return fallback;
    const stripped = clean.replace(/^[\s"'「『【\[（(·・\-_]+/, '');
    const ch = (stripped || clean).slice(0, 1);
    return /[a-z]/i.test(ch) ? ch.toUpperCase() : (ch || fallback);
  }

  function formatCompanionTierLabel(rawTier) {
    const t = safeText(rawTier).trim();
    if (!t) return '';
    if (/^T[67]\b/i.test(t) || /无战力级/.test(t)) {
      return '平民 / 非战斗人员';
    }
    return t;
  }

  function ecoGetCurrencyRate(currencyId, world) {
    const cid = safeText(currencyId).trim();
    if (!cid) return 0;
    if (typeof getCurrencyRate === 'function') {
      try {
        const rate = Number(getCurrencyRate(cid, world, REGISTRY));
        if (Number.isFinite(rate) && rate > 0) return rate;
      } catch {}
    }
    if (cid === 'standard_credit') return 1;
    const cur = getWorldCurrency(world);
    if (cid === 'primary') return cur.primaryCreditRate;
    const matched = cur.specialCurrencies.find(sc => sc.id === cid);
    if (matched && matched.creditRate > 0) return matched.creditRate;
    if (cid === 'cross_beacon') {
      const bench = Number(REGISTRY?.economyBenchmark?.crossBeaconCredits);
      return Number.isFinite(bench) && bench > 0 ? bench : 1000;
    }
    for (const w of getWorldList()) {
      const sc = (w?.currency?.specialCurrencies || []).find(item => (item?.id || item?.key) === cid);
      const r = Number(sc?.creditRate);
      if (Number.isFinite(r) && r > 0) return r;
    }
    return 1;
  }

  function ecoConvertToCredits(amount, currencyId, world) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return 0;
    if (typeof convertToCredits === 'function') {
      try {
        return ecoNormalizeCredit(convertToCredits(n, currencyId, world, REGISTRY), 4);
      } catch {}
    }
    return ecoNormalizeCredit(n * ecoGetCurrencyRate(currencyId, world), 4);
  }

  function normalizeCustomImageUrl(rawUrl) {
    const trimmed = safeText(rawUrl).trim();
    if (!trimmed) return { ok: true, url: '' };
    if (/[\s"'<>`]/.test(trimmed)) {
      return { ok: false, url: '', error: '链接包含非法字符，请输入干净的 https:// 图片直链' };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') {
        return { ok: false, url: '', error: '仅支持 https:// 安全图片链接' };
      }
      return { ok: true, url: parsed.toString() };
    } catch {
      return { ok: false, url: '', error: '图片链接格式无效，需以 https:// 开头' };
    }
  }

  function isSafeVisualKey(key) {
    const k = safeText(key).trim();
    return Boolean(k) && k.length <= 160 && !['__proto__', 'constructor', 'prototype'].includes(k);
  }

  function getPlayerVisualScopeKey(worldId, playerName, explicitChatId = undefined) {
    const wid = safeText(worldId).trim();
    const pname = safeText(playerName).trim();
    if (!wid && !pname) return '';
    const cid = explicitChatId !== undefined ? safeText(explicitChatId).trim() : resolveChatId();
    return cid ? `${cid}::${wid}::${pname}` : `${wid}::${pname}`;
  }

  const DRAFT_VISUAL_ID_PREFIX = `local_${PLAYER_VISUAL_KEY}::draft_`;
  const uploadedDraftVisualIds = new Set();

  async function cleanupTemporaryDraftVisualIds(keepLocalId = '') {
    const keep = safeText(keepLocalId).trim();
    const toRemove = new Set();
    uploadedDraftVisualIds.forEach(id => {
      if (id && id !== keep) toRemove.add(id);
    });
    const localIdx = readConsoleVisualLocalIndex();
    let idxDirty = false;
    const urlApi = HOST?.URL || (typeof URL !== 'undefined' ? URL : null);
    for (const id of toRemove) {
      uploadedDraftVisualIds.delete(id);
      const oldUrl = openingBlobUrlMap.get(id);
      if (oldUrl) {
        try {
          urlApi?.revokeObjectURL?.(oldUrl);
        } catch {}
        openingBlobUrlMap.delete(id);
      }
      await deleteIdbVisualBlob(id);
      if (localIdx.items && Object.prototype.hasOwnProperty.call(localIdx.items, id)) {
        delete localIdx.items[id];
        idxDirty = true;
      }
    }
    if (idxDirty) {
      writeStorageJson(VISUAL_LOCAL_INDEX_KEY, localIdx);
    }
  }

  let openingVisualIdbPromise = null;
  const openingBlobUrlMap = new Map();
  const openingLocalFileMap = new Map();

  function openOpeningVisualIdb() {
    if (openingVisualIdbPromise) return openingVisualIdbPromise;
    const idb = HOST?.indexedDB || globalThis.indexedDB;
    if (!idb) return Promise.resolve(null);
    openingVisualIdbPromise = new Promise(resolve => {
      try {
        const req = idb.open(VISUAL_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VISUAL_IDB_STORE)) {
            db.createObjectStore(VISUAL_IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return openingVisualIdbPromise;
  }

  function revokeOpeningBlobUrls() {
    const urlApi = HOST?.URL || (typeof URL !== 'undefined' ? URL : null);
    if (urlApi && typeof urlApi.revokeObjectURL === 'function') {
      openingBlobUrlMap.forEach(objUrl => {
        try {
          urlApi.revokeObjectURL(objUrl);
        } catch {}
      });
    }
    openingBlobUrlMap.clear();
    openingLocalFileMap.clear();
  }

  async function readIdbVisualBlob(id) {
    const cleanId = safeText(id).trim();
    if (!cleanId) return null;
    if (openingLocalFileMap.has(cleanId)) return openingLocalFileMap.get(cleanId) || null;
    const db = await openOpeningVisualIdb();
    if (!db) return null;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readonly');
        const req = tx.objectStore(VISUAL_IDB_STORE).get(cleanId);
        req.onsuccess = () => resolve(req.result?.blob || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function putIdbVisualBlob(id, blob) {
    const cleanId = safeText(id).trim();
    if (!cleanId || !blob) return false;
    openingLocalFileMap.set(cleanId, blob);
    const urlApi = HOST?.URL || (typeof URL !== 'undefined' ? URL : null);
    if (urlApi && typeof urlApi.createObjectURL === 'function' && !openingBlobUrlMap.has(cleanId)) {
      try {
        openingBlobUrlMap.set(cleanId, urlApi.createObjectURL(blob));
      } catch {}
    }
    const db = await openOpeningVisualIdb();
    if (!db) return false;
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readwrite');
        tx.objectStore(VISUAL_IDB_STORE).put({ id: cleanId, blob, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('本地图片写入失败'));
      });
      return true;
    } catch {
      return false;
    }
  }

  async function deleteIdbVisualBlob(id) {
    const cleanId = safeText(id).trim();
    if (!cleanId) return false;
    openingLocalFileMap.delete(cleanId);
    const db = await openOpeningVisualIdb();
    if (!db) return false;
    try {
      await new Promise(resolve => {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readwrite');
        tx.objectStore(VISUAL_IDB_STORE).delete(cleanId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      return true;
    } catch {
      return false;
    }
  }

  async function hydrateLocalVisualBlobUrl(localId) {
    const id = safeText(localId).trim();
    if (!id) return '';
    if (openingBlobUrlMap.has(id)) return openingBlobUrlMap.get(id) || '';
    const db = await openOpeningVisualIdb();
    if (!db) return '';
    const urlApi = HOST?.URL || (typeof URL !== 'undefined' ? URL : null);
    if (!urlApi || typeof urlApi.createObjectURL !== 'function') return '';
    return new Promise(resolve => {
      try {
        const tx = db.transaction(VISUAL_IDB_STORE, 'readonly');
        const req = tx.objectStore(VISUAL_IDB_STORE).get(id);
        req.onsuccess = () => {
          const row = req.result;
          if (row && row.blob) {
            try {
              const objUrl = urlApi.createObjectURL(row.blob);
              openingBlobUrlMap.set(id, objUrl);
              resolve(objUrl);
              return;
            } catch {}
          }
          resolve('');
        };
        req.onerror = () => resolve('');
      } catch {
        resolve('');
      }
    });
  }

  function readConsoleVisualConfigRecord() {
    const raw = readStorageJson(VISUAL_CONFIG_KEY, null);
    const chars = (raw && typeof raw.characters === 'object' && raw.characters && !Array.isArray(raw.characters))
      ? { ...raw.characters }
      : {};
    const playerByScope = (raw && typeof raw.playerByScope === 'object' && raw.playerByScope && !Array.isArray(raw.playerByScope))
      ? { ...raw.playerByScope }
      : {};
    const playerLocalByScope = (raw && typeof raw.playerLocalByScope === 'object' && raw.playerLocalByScope && !Array.isArray(raw.playerLocalByScope))
      ? { ...raw.playerLocalByScope }
      : {};
    return {
      schemaVersion: 1,
      backgroundUrl: normalizeCustomImageUrl(raw?.backgroundUrl).ok ? normalizeCustomImageUrl(raw?.backgroundUrl).url : '',
      backgroundLocalId: safeText(raw?.backgroundLocalId).trim(),
      scrim: clampInt(raw?.scrim, 0, 85, 42),
      characters: chars,
      playerScope: safeText(raw?.playerScope).trim(),
      playerByScope,
      playerLocalByScope,
    };
  }

  function readConsoleVisualLocalIndex() {
    const raw = readStorageJson(VISUAL_LOCAL_INDEX_KEY, null);
    const items = (raw && typeof raw.items === 'object' && raw.items && !Array.isArray(raw.items))
      ? { ...raw.items }
      : {};
    return {
      schemaVersion: 1,
      items,
    };
  }

  async function uploadOpeningPlayerLocalBlob(file, sourceDraft = draft) {
    if (!file) return { ok: false, error: '未选择图片文件' };
    const d = sourceDraft || draft;
    const scopeKey = getPlayerVisualScopeKey(d?.worldId, d?.playerName || getHostUserName());
    const prevDraftId = safeText(d?.playerVisualLocalId).trim();
    const draftId = `${DRAFT_VISUAL_ID_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // Store in IDB under a draft-only ID first so pre-lock editing never leaks into other chats or canon protagonists.
    const savedIdb = await putIdbVisualBlob(draftId, file);
    if (savedIdb) {
      uploadedDraftVisualIds.add(draftId);
      if (prevDraftId && prevDraftId.startsWith(DRAFT_VISUAL_ID_PREFIX) && prevDraftId !== draftId) {
        uploadedDraftVisualIds.add(prevDraftId);
        await cleanupTemporaryDraftVisualIds(draftId);
      }
      const localIdx = readConsoleVisualLocalIndex();
      localIdx.items[draftId] = { id: draftId, slotKey: `${PLAYER_VISUAL_KEY}::draft`, scopeKey, updatedAt: Date.now() };
      writeStorageJson(VISUAL_LOCAL_INDEX_KEY, localIdx);
      return { ok: true, id: draftId, objectUrl: openingBlobUrlMap.get(draftId) || '' };
    }

    // Fallback when IndexedDB is unavailable (e.g. headless mock host): delegate scoped upload to Console if mounted.
    const consoleApi = HOST?.__KS_CONSOLE__;
    if (consoleApi && typeof consoleApi.uploadCustomVisualBlob === 'function') {
      try {
        const res = await consoleApi.uploadCustomVisualBlob(`${PLAYER_VISUAL_KEY}::portrait`, file, scopeKey);
        if (res && res.ok && res.id) {
          openingLocalFileMap.set(res.id, file);
          if (res.objectUrl) {
            openingBlobUrlMap.set(res.id, res.objectUrl);
          } else {
            const urlApi = HOST?.URL || (typeof URL !== 'undefined' ? URL : null);
            if (urlApi && typeof urlApi.createObjectURL === 'function') {
              try {
                openingBlobUrlMap.set(res.id, urlApi.createObjectURL(file));
              } catch {}
            }
          }
          return { ok: true, id: res.id, objectUrl: openingBlobUrlMap.get(res.id) || res.objectUrl || '' };
        }
      } catch {}
    }

    return { ok: false, error: '当前环境不支持 IndexedDB 本地图片存储，请改用 https:// 外链' };
  }

  async function syncPlayerVisualToConsoleStorage(sourceDraft, forceClear = false, statOverride = null) {
    const d = sourceDraft || draft;
    const isCanonPlay = normalizeIdentityMode(d?.identityMode, d?.protagonistMode) === 'canon';
    const consoleApi = HOST?.__KS_CONSOLE__;
    const resolvedWorldId = safeText(statOverride?.世界?.作品ID || d?.worldId).trim();
    const resolvedPlayerName = safeText(statOverride?.身份?.姓名 || d?.playerName || getHostUserName()).trim();
    const scopeKey = getPlayerVisualScopeKey(resolvedWorldId, resolvedPlayerName);
    const scopedIdbKey = scopeKey ? `${PLAYER_VISUAL_KEY}::${scopeKey}` : '';

    const clearCurrentScopeResidual = async (cfg) => {
      let touched = false;
      if (scopeKey && isSafeVisualKey(scopeKey)) {
        if (Object.prototype.hasOwnProperty.call(cfg.playerByScope, scopeKey)) {
          delete cfg.playerByScope[scopeKey];
          touched = true;
        }
        if (Object.prototype.hasOwnProperty.call(cfg.playerLocalByScope, scopeKey)) {
          const prevLocalId = safeText(cfg.playerLocalByScope[scopeKey]).trim();
          delete cfg.playerLocalByScope[scopeKey];
          if (prevLocalId) await deleteIdbVisualBlob(prevLocalId);
          touched = true;
        }
        if (scopedIdbKey && cfg.characters[scopedIdbKey]) {
          delete cfg.characters[scopedIdbKey];
          touched = true;
        }
        if (scopedIdbKey) {
          await deleteIdbVisualBlob(scopedIdbKey);
        }
        if (cfg.playerScope === scopeKey) {
          if (cfg.characters[PLAYER_VISUAL_KEY]) {
            delete cfg.characters[PLAYER_VISUAL_KEY].portraitUrl;
            delete cfg.characters[PLAYER_VISUAL_KEY].portraitLocalId;
            delete cfg.characters[PLAYER_VISUAL_KEY].avatarUrl;
            delete cfg.characters[PLAYER_VISUAL_KEY].avatarLocalId;
          }
          cfg.playerScope = '';
          touched = true;
        }
      }
      if (touched) {
        writeStorageJson(VISUAL_CONFIG_KEY, cfg);
        try {
          if (typeof consoleApi?.clearCustomVisual === 'function') {
            consoleApi.clearCustomVisual(PLAYER_VISUAL_KEY, scopeKey);
          } else if (typeof consoleApi?.setCustomVisualUrl === 'function') {
            consoleApi.setCustomVisualUrl('portrait', '', PLAYER_VISUAL_KEY, scopeKey);
            consoleApi.setCustomVisualUrl('avatar', '', PLAYER_VISUAL_KEY, scopeKey);
          }
        } catch {}
      }
      return touched;
    };

    const cfg = readConsoleVisualConfigRecord();
    if (forceClear) {
      await clearCurrentScopeResidual(cfg);
      await cleanupTemporaryDraftVisualIds('');
      return { ok: true, cleared: true, scopeKey };
    }

    const localId = safeText(d?.playerVisualLocalId).trim();
    const urlCheck = normalizeCustomImageUrl(d?.playerVisualUrl);
    const cleanUrl = urlCheck.ok ? urlCheck.url : '';

    // S31-P1-CUSTOM-PLAYER-VISUAL-LEAK: Canon protagonist or custom OC without custom visual must NEVER inherit another chat's visual.
    if (isCanonPlay || (!localId && !cleanUrl)) {
      const clearedResidual = await clearCurrentScopeResidual(cfg);
      await cleanupTemporaryDraftVisualIds('');
      return { ok: true, skipped: true, scopeKey, clearedResidual };
    }

    if (!scopeKey || !isSafeVisualKey(scopeKey)) {
      return { ok: true, skipped: true, scopeKey: '' };
    }

    if (localId) {
      const blob = await readIdbVisualBlob(localId);
      let boundLocalId = localId;
      if (blob && scopedIdbKey) {
        const storedScoped = await putIdbVisualBlob(scopedIdbKey, blob);
        if (storedScoped) {
          boundLocalId = scopedIdbKey;
          const localIdx = readConsoleVisualLocalIndex();
          localIdx.items[scopedIdbKey] = {
            id: scopedIdbKey,
            slotKey: `${PLAYER_VISUAL_KEY}::portrait`,
            scopeKey,
            updatedAt: Date.now(),
          };
          writeStorageJson(VISUAL_LOCAL_INDEX_KEY, localIdx);
        }
        if (typeof consoleApi?.uploadCustomVisualBlob === 'function') {
          try {
            const upRes = await consoleApi.uploadCustomVisualBlob(`${PLAYER_VISUAL_KEY}::portrait`, blob, scopeKey);
            if (upRes?.ok && upRes.id) {
              boundLocalId = upRes.id;
              if (upRes.objectUrl) openingBlobUrlMap.set(upRes.id, upRes.objectUrl);
            }
          } catch {}
        }
      }
      // #715 A#4: Delete temporary local___KS_PLAYER__::draft_* IDB keys after committing scoped key!
      if (localId.startsWith(DRAFT_VISUAL_ID_PREFIX) && boundLocalId !== localId) {
        uploadedDraftVisualIds.add(localId);
      }
      await cleanupTemporaryDraftVisualIds(boundLocalId);
      if (d && typeof d === 'object' && boundLocalId !== localId) {
        d.playerVisualLocalId = boundLocalId;
      }
      cfg.playerScope = scopeKey;
      delete cfg.playerByScope[scopeKey];
      cfg.playerLocalByScope[scopeKey] = boundLocalId;
      cfg.characters[scopedIdbKey] = { portraitLocalId: boundLocalId };
      cfg.characters[PLAYER_VISUAL_KEY] = {
        ...(cfg.characters[PLAYER_VISUAL_KEY] || {}),
        portraitLocalId: boundLocalId,
      };
      delete cfg.characters[PLAYER_VISUAL_KEY].portraitUrl;
      delete cfg.characters[PLAYER_VISUAL_KEY].avatarUrl;
      writeStorageJson(VISUAL_CONFIG_KEY, cfg);
    } else if (cleanUrl) {
      await cleanupTemporaryDraftVisualIds('');
      cfg.playerScope = scopeKey;
      cfg.playerByScope[scopeKey] = cleanUrl;
      delete cfg.playerLocalByScope[scopeKey];
      cfg.characters[scopedIdbKey] = { portraitUrl: cleanUrl };
      cfg.characters[PLAYER_VISUAL_KEY] = {
        ...(cfg.characters[PLAYER_VISUAL_KEY] || {}),
        portraitUrl: cleanUrl,
      };
      delete cfg.characters[PLAYER_VISUAL_KEY].portraitLocalId;
      delete cfg.characters[PLAYER_VISUAL_KEY].avatarLocalId;
      writeStorageJson(VISUAL_CONFIG_KEY, cfg);
      try {
        consoleApi?.setCustomVisualUrl?.('portrait', cleanUrl, PLAYER_VISUAL_KEY, scopeKey);
      } catch {}
    }

    try {
      if (HOST && typeof HOST.dispatchEvent === 'function' && typeof HOST.CustomEvent === 'function') {
        HOST.dispatchEvent(new HOST.CustomEvent('ks:visuals-updated', { detail: { charId: PLAYER_VISUAL_KEY, scopeKey } }));
      }
    } catch {}
    return { ok: true, scopeKey, localId, url: cleanUrl };
  }

  function resolvePlayerPreviewImageSrc(sourceDraft = draft) {
    const localId = safeText(sourceDraft?.playerVisualLocalId).trim();
    if (localId && openingBlobUrlMap.has(localId)) {
      return { src: openingBlobUrlMap.get(localId) || '', mode: 'local' };
    }
    const check = normalizeCustomImageUrl(sourceDraft?.playerVisualUrl);
    if (check.ok && check.url) {
      return { src: check.url, mode: 'url' };
    }
    if (localId) {
      return { src: '', mode: 'local-pending' };
    }
    return { src: '', mode: 'monogram' };
  }

  function attachSafeDualImage(imgEl, primaryUrl, options = {}) {
    const url = safeText(primaryUrl).trim();
    if (!imgEl || !url) {
      if (imgEl && imgEl.style) imgEl.style.display = 'none';
      if (imgEl) imgEl.hidden = true;
      if (typeof options.onAllFailed === 'function') options.onAllFailed(imgEl);
      return false;
    }
    if (typeof attachDualDomainImage === 'function') {
      try {
        const handle = attachDualDomainImage(imgEl, url, { hostRef: HOST, ...options });
        if (handle && typeof handle.cleanup === 'function') {
          uiDisposers.push(handle.cleanup);
        }
        return true;
      } catch {}
    }
    const handleFail = () => {
      if (imgEl.style) imgEl.style.display = 'none';
      imgEl.hidden = true;
      if (imgEl.dataset) imgEl.dataset.ksMediaState = 'monogram';
      if (typeof options.onAllFailed === 'function') options.onAllFailed(imgEl);
    };
    onUi(imgEl, 'error', handleFail, { once: true });
    imgEl.src = url;
    return true;
  }

  function resolveDefaultChapterNum(world) {
    const chapters = getWorldChapters(world);
    const preferred = clampInt(world?.defaultChapter, 1, 999, chapters[0].num);
    return chapters.some(c => c.num === preferred) ? preferred : chapters[0].num;
  }

  function resolveDefaultChapterObj(world, targetChapterNum = null) {
    const chapters = getWorldChapters(world);
    const num = Number(targetChapterNum);
    if (Number.isFinite(num) && num >= 1) {
      const exact = chapters.find(c => c.num === Math.trunc(num));
      if (exact) return exact;
    }
    const defNum = resolveDefaultChapterNum(world);
    return chapters.find(c => c.num === defNum) || chapters[0];
  }

  function getWorldList() {
    const list = Array.isArray(REGISTRY.worldList)
      ? REGISTRY.worldList
      : (Array.isArray(REGISTRY.KS_WORLD_LIST)
        ? REGISTRY.KS_WORLD_LIST
        : Object.values(REGISTRY.worlds || REGISTRY.KS_WORLDS || {}));
    if (list.length > 0) return list;
    return DEFAULT_FALLBACK_REGISTRY.worldList;
  }

  function getWorldById(worldId) {
    const worlds = getWorldList();
    const key = safeText(worldId).trim();
    if (key) {
      const direct = (REGISTRY.worlds && REGISTRY.worlds[key])
        || (REGISTRY.KS_WORLDS && REGISTRY.KS_WORLDS[key])
        || worlds.find(item => item && item.id === key);
      if (direct) return direct;
    }
    return worlds[0] || DEFAULT_FALLBACK_REGISTRY.worldList[0];
  }

  function getWorldChapters(world) {
    const raw = Array.isArray(world?.chapters) ? world.chapters : [];
    if (!raw.length) {
      const loc = normalizeWorldLocation(world?.defaultLocation, `${world?.name || '起点'}-初始区域`);
      return [{
        num: 1,
        id: `${safeText(world?.idPrefix || world?.id || 'WORLD').toUpperCase()}-C01`,
        title: '第一章 启程',
        wbId: null,
        defaultLocation: loc,
        defaultTime: safeText(world?.defaultTime || '').trim(),
        stage: '',
        summary: safeText(world?.tagline || '从起点展开新的故事。'),
      }];
    }
    return raw.map((ch, index) => {
      const num = clampInt(ch?.num ?? ch?.chapter ?? (index + 1), 1, 999, index + 1);
      const loc = normalizeWorldLocation(
        ch?.defaultLocation ?? ch?.location ?? world?.defaultLocation,
        `${world?.name || '世界'}-第${num}章起点`,
      );
      return {
        num,
        id: safeText(ch?.id || `${safeText(world?.idPrefix || world?.id || 'W').toUpperCase()}-C${pad2(num)}`),
        title: safeText(ch?.title || ch?.name || `第 ${num} 章`),
        wbId: ch?.wbId ?? null,
        stage: safeText(ch?.stage || '').trim(),
        defaultLocation: loc,
        defaultTime: safeText(ch?.defaultTime || ch?.timePoint || world?.defaultTime || '').trim(),
        summary: safeText(ch?.summary || ''),
      };
    });
  }

  function normalizeWorldLocation(loc, fallbackName) {
    if (loc && typeof loc === 'object') {
      return {
        id: safeText(loc.id || ''),
        name: safeText(loc.name || loc.显示名 || fallbackName || '初始地点'),
      };
    }
    const text = safeText(loc).trim();
    return {
      id: '',
      name: text || safeText(fallbackName || '初始地点'),
    };
  }

  function getWorldCurrency(world) {
    const meta = getRegistryMeta();
    const raw = world?.currency
      || (REGISTRY.currencies?.byWorld && REGISTRY.currencies.byWorld[world?.id])
      || (REGISTRY.currencies && REGISTRY.currencies[world?.id])
      || {};
    const specials = Array.isArray(raw.specialCurrencies) ? raw.specialCurrencies : [];
    const primaryRateRaw = Number(raw.primaryCreditRate);
    return {
      primaryName: safeText(raw.primaryName || raw.primary || meta.defaultCurrencyName || '货币'),
      primarySymbol: safeText(raw.primarySymbol || 'CR'),
      primaryCreditRate: Number.isFinite(primaryRateRaw) && primaryRateRaw > 0 ? primaryRateRaw : 1,
      specialCurrencies: specials.map(item => {
        const rateRaw = Number(item?.creditRate);
        return {
          id: safeText(item?.id || item?.key || '').trim(),
          name: safeText(item?.name || item?.label || item?.id || '').trim(),
          defaultAmount: clampInt(item?.defaultAmount ?? item?.defaultValue ?? item?.initialAmount ?? item?.default, 0, 999999999, 0),
          creditRate: Number.isFinite(rateRaw) && rateRaw > 0 ? rateRaw : 0,
        };
      }).filter(item => item.id),
    };
  }

  function normalizeFormName(rawForm) {
    if (typeof rawForm === 'string') return rawForm.trim();
    if (rawForm && typeof rawForm === 'object') {
      return safeText(rawForm.displayName || rawForm.label || rawForm.name || rawForm.shortLabel || rawForm.formId || rawForm.id).trim();
    }
    return '';
  }

  function normalizeCharForms(charDef) {
    if (!charDef) return [];
    const raw = charDef.forms;
    let list = [];
    if (Array.isArray(raw)) {
      list = raw.map(normalizeFormName).filter(Boolean);
    } else if (raw && typeof raw === 'object') {
      list = Object.values(raw).map(normalizeFormName).filter(Boolean);
    }
    return [...new Set(list)];
  }

  function resolveCanonicalFormName(charDef, requestedForm) {
    const forms = normalizeCharForms(charDef);
    const req = safeText(requestedForm).trim();
    if (req) {
      if (forms.includes(req)) return req;
      if (charDef?.forms && typeof charDef.forms === 'object' && !Array.isArray(charDef.forms)) {
        const byKey = charDef.forms[req];
        const canonical = normalizeFormName(byKey);
        if (canonical) return canonical;
      }
      if (!forms.length) return req;
    }
    const defForm = safeText(charDef?.defaultForm || charDef?.defaultFormName || '').trim();
    if (defForm) {
      if (forms.includes(defForm)) return defForm;
      if (charDef?.forms && typeof charDef.forms === 'object' && !Array.isArray(charDef.forms)) {
        const canonical = normalizeFormName(charDef.forms[defForm]);
        if (canonical) return canonical;
      }
      if (!forms.length) return defForm;
    }
    return forms[0] || '';
  }

  const INTERNAL_ROLE_TAG_RE = /^(?:详略配对|单详条目|单详档|详\+略双档|双形态|多形态|多马甲|凶手|暗影庭园盟主|前瞻席位|前瞻角色|教团|主角|5★限定|5★|4★|SSR|SR|R)$/i;
  const BANNED_PLAYER_TAG_SUBSTR_RE = /详略配对|单详条目|前四幕严禁|后期登基|Route\s*A|双子严格互斥|燃烧属性谐振输出/i;

  function sanitizePlayerRoleTags(rawTags, buildTags) {
    if (!Array.isArray(rawTags)) return [];
    const buildSet = new Set(Array.isArray(buildTags) ? buildTags.map(t => safeText(t).trim()) : []);
    return rawTags
      .map(t => safeText(t).trim())
      .filter(t => t && !buildSet.has(t) && !INTERNAL_ROLE_TAG_RE.test(t) && !BANNED_PLAYER_TAG_SUBSTR_RE.test(t));
  }

  function normalizeFormUnlockChapters(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([formName, chNum]) => {
      const k = safeText(formName).trim();
      const n = Number(chNum);
      if (k && Number.isFinite(n) && n >= 1) {
        out[k] = Math.trunc(n);
      }
    });
    return out;
  }

  function normalizePresenceByChapter(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.entries(raw).forEach(([chKey, flag]) => {
      const n = Number(chKey);
      if (Number.isFinite(n) && n >= 1) {
        out[Math.trunc(n)] = Boolean(flag);
      }
    });
    return out;
  }

  function normalizeCharacterDef(idKey, raw, fallbackWorldId = '') {
    if (!raw || typeof raw !== 'object') return null;
    const id = safeText(raw.id || raw.roleId || idKey).trim();
    if (!id) return null;
    const forms = normalizeCharForms(raw);
    const inferredWorld = safeText(raw.worldId || fallbackWorldId || '').trim() || inferWorldIdFromCharId(id);
    const cleanRoleTags = sanitizePlayerRoleTags(raw.roleTags, raw.buildTags);
    const roleTagStr = cleanRoleTags.join(' / ');
    const publicCodename = safeText(raw.publicCodename || '').trim();
    const publicIdentityTag = safeText(raw.publicIdentityTag || '').trim();
    const deadNum = (raw.deadFromChapter !== undefined && raw.deadFromChapter !== null && raw.deadFromChapter !== '')
      ? Number(raw.deadFromChapter)
      : NaN;
    const firstVisNum = (raw.firstVisibleChapter !== undefined && raw.firstVisibleChapter !== null && raw.firstVisibleChapter !== '')
      ? Number(raw.firstVisibleChapter)
      : NaN;
    return {
      id,
      worldId: inferredWorld,
      name: safeText(raw.displayName || raw.name || id).trim(),
      publicCodename,
      publicIdentityTag,
      openingDisplayName: safeText(raw.openingDisplayName || '').trim(),
      openingTagline: safeText(raw.openingTagline || '').trim(),
      openingSummary: safeText(raw.openingSummary || '').trim(),
      phoneGreeting: safeText(raw.phoneGreeting || '').trim(),
      codename: safeText(raw.codename || raw.codeName || raw.title || '').trim(),
      roleLabel: safeText(publicIdentityTag || raw.roleLabel || roleTagStr || raw.faction || '同行伙伴').trim(),
      gender: safeText(raw.gender || '').trim(),
      faction: safeText(raw.faction || '').trim(),
      tier: normalizeCombatTier(raw.tier || raw.combatPower || 'T4 常规战斗级·中阶'),
      wbProId: raw.wbProId ?? null,
      wbLiteId: raw.wbLiteId ?? null,
      multiForm: Boolean(raw.multiForm || forms.length > 1),
      defaultForm: resolveCanonicalFormName(raw, raw.defaultForm),
      forms,
      formUnlockChapters: normalizeFormUnlockChapters(raw.formUnlockChapters),
      defaultFormByChapter: (raw.defaultFormByChapter && typeof raw.defaultFormByChapter === 'object' && !Array.isArray(raw.defaultFormByChapter))
        ? { ...raw.defaultFormByChapter }
        : {},
      openingDisplayNameByChapter: (raw.openingDisplayNameByChapter && typeof raw.openingDisplayNameByChapter === 'object' && !Array.isArray(raw.openingDisplayNameByChapter))
        ? { ...raw.openingDisplayNameByChapter }
        : {},
      spoilerMaskUntilChapter: Number.isFinite(Number(raw.spoilerMaskUntilChapter)) && Number(raw.spoilerMaskUntilChapter) >= 1
        ? Math.trunc(Number(raw.spoilerMaskUntilChapter))
        : null,
      spoilerMaskChapters: Array.isArray(raw.spoilerMaskChapters)
        ? raw.spoilerMaskChapters.map(n => Number(n)).filter(n => Number.isFinite(n) && n >= 1).map(n => Math.trunc(n))
        : null,
      presenceByChapter: normalizePresenceByChapter(raw.presenceByChapter),
      firstVisibleChapter: Number.isFinite(firstVisNum) && firstVisNum >= 1 ? Math.trunc(firstVisNum) : null,
      deadFromChapter: Number.isFinite(deadNum) && deadNum >= 1 ? Math.trunc(deadNum) : null,
      formAppearanceOverrides: (raw.formAppearanceOverrides && typeof raw.formAppearanceOverrides === 'object' && !Array.isArray(raw.formAppearanceOverrides))
        ? { ...raw.formAppearanceOverrides }
        : null,
      avatarCrop: normalizeAvatarCropValue(raw.avatarCrop),
      portraitKind: normalizePortraitKindValue(raw.portraitKind, raw.avatarCrop),
      initialAffection: clampInt(raw.initialAffection ?? raw.starterDefaults?.affection, -100, 100, 20),
      initialTrust: clampInt(raw.initialTrust ?? raw.starterDefaults?.trust, 0, 100, 30),
      defaultDisabled: Boolean(raw.defaultDisabled),
      defaultPresence: raw.defaultPresence !== undefined ? Boolean(raw.defaultPresence) : undefined,
      exclusiveTwinId: safeText(raw.exclusiveTwinId || '').trim(),
      twinRole: safeText(raw.twinRole || '').trim(),
      avatarUrl: safeText(raw.avatarUrl || '').trim(),
      formAvatars: (raw.formAvatars && typeof raw.formAvatars === 'object' && !Array.isArray(raw.formAvatars))
        ? { ...raw.formAvatars }
        : {},
      portraitUrl: safeText(raw.portraitUrl || raw.avatarUrl || '').trim(),
      formPortraits: (raw.formPortraits && typeof raw.formPortraits === 'object' && !Array.isArray(raw.formPortraits))
        ? { ...raw.formPortraits }
        : {},
      portraitWideUrl: safeText(raw.portraitWideUrl || '').trim(),
      formPortraitsWide: (raw.formPortraitsWide && typeof raw.formPortraitsWide === 'object' && !Array.isArray(raw.formPortraitsWide))
        ? { ...raw.formPortraitsWide }
        : {},
      portraitVariants: normalizePortraitVariants(raw.portraitVariants),
      avatarBg: safeCssColor(raw.avatarBg || raw.accentColor, '#475569'),
      monogram: safeText(raw.monogram || (raw.displayName || raw.name || id).slice(0, 1)).trim() || '?',
      summary: safeText(raw.summary || raw.intro || '').trim(),
      goal: safeText(raw.goal || '').trim(),
    };
  }

  function isCharDeadAtChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (isFreeMode || !ch) return false;
    return ch.deadFromChapter !== null && ch.deadFromChapter !== undefined && Number(chapterNum) >= ch.deadFromChapter;
  }

  function isCharAvailableAtChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (!ch || ch.defaultDisabled) return false;
    if (isCharDeadAtChapter(ch, chapterNum, isFreeMode)) return false;
    if (!isFreeMode && ch.firstVisibleChapter !== null && ch.firstVisibleChapter !== undefined && Number(chapterNum) < ch.firstVisibleChapter) {
      return false;
    }
    return true;
  }

  function resolveDefaultFormForChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (!ch) return '';
    const chInt = clampInt(chapterNum, 1, 999, 1);
    if (!isFreeMode && ch.defaultFormByChapter && Object.prototype.hasOwnProperty.call(ch.defaultFormByChapter, chInt)) {
      const mapped = resolveCanonicalFormName(ch, ch.defaultFormByChapter[chInt]);
      if (mapped) return mapped;
    }
    const base = resolveCanonicalFormName(ch, ch.defaultForm);
    if (!isFreeMode && ch.formUnlockChapters && typeof ch.formUnlockChapters === 'object' && Object.keys(ch.formUnlockChapters).length > 0) {
      const allForms = normalizeCharForms(ch);
      const unlocked = allForms.filter(formName => {
        const req = Number(ch.formUnlockChapters[formName]);
        return !Number.isFinite(req) || req <= chInt;
      });
      if (unlocked.length > 0 && (!base || !unlocked.includes(base))) {
        return unlocked[0];
      }
    }
    return base;
  }

  function resolveDefaultPresenceForChapter(ch, chapterNum = 1, isFreeMode = false) {
    if (!isCharAvailableAtChapter(ch, chapterNum, isFreeMode)) return false;
    const chInt = clampInt(chapterNum, 1, 999, 1);
    if (!isFreeMode && ch.presenceByChapter && Object.prototype.hasOwnProperty.call(ch.presenceByChapter, chInt)) {
      return Boolean(ch.presenceByChapter[chInt]);
    }
    return ch.defaultPresence !== undefined ? Boolean(ch.defaultPresence) : undefined;
  }

  function getUnlockedFormsForChapter(ch, chapterNum = 1, isFreeMode = false) {
    const allForms = normalizeCharForms(ch);
    if (isFreeMode || allForms.length <= 1) return allForms;
    const chInt = clampInt(chapterNum, 1, 999, 1);
    const unlockMap = ch?.formUnlockChapters;
    if (unlockMap && typeof unlockMap === 'object' && Object.keys(unlockMap).length > 0) {
      const unlocked = allForms.filter(formName => {
        const req = Number(unlockMap[formName]);
        return !Number.isFinite(req) || req <= chInt;
      });
      if (unlocked.length > 0) return unlocked;
      const fallback = resolveDefaultFormForChapter(ch, chInt, isFreeMode);
      return fallback ? [fallback] : [allForms[0]];
    }
    const chOpeningName = (ch?.openingDisplayNameByChapter && Object.prototype.hasOwnProperty.call(ch.openingDisplayNameByChapter, chInt))
      ? safeText(ch.openingDisplayNameByChapter[chInt]).trim()
      : '';
    const implicitMask = Boolean(chOpeningName || ch?.openingDisplayName || ch?.openingTagline || (ch?.defaultForm && ch.defaultForm !== ch.name));
    if (implicitMask) {
      const fallback = resolveDefaultFormForChapter(ch, chInt, isFreeMode);
      return fallback ? [fallback] : [allForms[0]];
    }
    return allForms;
  }

  function resolveOpeningCharPresentation(ch, isFreeMode = false, chapterNum = 1) {
    const chInt = clampInt(chapterNum, 1, 999, 1);
    const rawUnlockedForms = getUnlockedFormsForChapter(ch, chInt, isFreeMode);
    const chapterMaskedName = (!isFreeMode && ch?.openingDisplayNameByChapter && Object.prototype.hasOwnProperty.call(ch.openingDisplayNameByChapter, chInt))
      ? safeText(ch.openingDisplayNameByChapter[chInt]).trim()
      : '';
    const hasScopedChapterMask = !isFreeMode && (
      (Array.isArray(ch?.spoilerMaskChapters) && ch.spoilerMaskChapters.length > 0 && ch.spoilerMaskChapters.includes(chInt))
      || (Number.isFinite(ch?.spoilerMaskUntilChapter) && chInt <= ch.spoilerMaskUntilChapter)
    );
    const maskActiveAtChapter = !isFreeMode && (
      Array.isArray(ch?.spoilerMaskChapters) && ch.spoilerMaskChapters.length > 0
        ? ch.spoilerMaskChapters.includes(chInt)
        : (Number.isFinite(ch?.spoilerMaskUntilChapter) ? chInt <= ch.spoilerMaskUntilChapter : true)
    );
    const rawGlobalOpeningName = safeText(ch?.openingDisplayName).trim();
    const globalOpeningNameUnlockCh = (rawGlobalOpeningName && ch?.formUnlockChapters && Object.prototype.hasOwnProperty.call(ch.formUnlockChapters, rawGlobalOpeningName))
      ? Number(ch.formUnlockChapters[rawGlobalOpeningName])
      : NaN;
    // Never apply a future-chapter persona alias before its unlock chapter (e.g. Ch4 disguised form during Ch1–Ch3).
    const isGlobalOpeningNameFutureLocked = Number.isFinite(globalOpeningNameUnlockCh) && globalOpeningNameUnlockCh > chInt;
    const effectiveOpeningNameOverride = !isFreeMode
      ? (chapterMaskedName || (maskActiveAtChapter && !isGlobalOpeningNameFutureLocked ? rawGlobalOpeningName : ''))
      : '';
    // Shift-Left V030-UI-01 symmetry: while a chapter-scoped disguise mask hides ch.name (e.g. Ch4 菲兹学长), lock forms to the disguised form so earlier/secret forms (e.g. 幼年) cannot spoil identity.
    const unlockedForms = (hasScopedChapterMask && effectiveOpeningNameOverride && effectiveOpeningNameOverride !== ch?.name && rawUnlockedForms.length > 1)
      ? [resolveDefaultFormForChapter(ch, chInt, isFreeMode) || rawUnlockedForms[0]]
      : rawUnlockedForms;
    const hasExplicitMask = !isFreeMode && Boolean(
      effectiveOpeningNameOverride
      || (maskActiveAtChapter && (ch?.openingTagline || ch?.openingSummary)),
    );
    const hasSpoilerMask = hasExplicitMask || (!isFreeMode && maskActiveAtChapter && Boolean(
      ch?.publicCodename && ch?.codename && ch.publicCodename !== ch.codename,
    ));
    const openingName = safeText(
      effectiveOpeningNameOverride
      || ch?.name
      || ch?.id,
    ).trim();
    const codename = !isFreeMode
      ? safeText(ch?.publicCodename || (hasExplicitMask ? '' : ch?.codename) || '').trim()
      : safeText(ch?.codename || ch?.publicCodename || '').trim();
    const identityTag = !isFreeMode
      ? safeText(ch?.publicIdentityTag || ch?.openingTagline || ch?.faction || '同行伙伴').trim()
      : safeText(ch?.publicIdentityTag || ch?.roleLabel || ch?.faction || '同行伙伴').trim();
    const normDedup = str => safeText(str).replace(/[\s·・\-_()（）【】\[\]「」『』]/g, '').toLowerCase();
    const openingNameNorm = normDedup(openingName);
    const codenameNorm = normDedup(codename);
    const isCodenameRedundant = !codenameNorm
      || openingNameNorm.includes(codenameNorm)
      || codenameNorm.includes(openingNameNorm);
    const titleText = hasExplicitMask
      ? openingName
      : (!isCodenameRedundant ? `${openingName} · ${codename}` : openingName);
    const rawSubLabel = !isFreeMode
      ? safeText(ch?.openingTagline || ch?.publicIdentityTag || ch?.faction || '自由身').trim()
      : safeText(ch?.publicIdentityTag || ch?.faction || '自由身').trim();
    const subParts = rawSubLabel
      .split(/\s*[·・\/｜|]\s*/)
      .map(s => s.trim())
      .filter(Boolean);
    const dedupedSubParts = [];
    const seenSubNorms = new Set([openingNameNorm, codenameNorm].filter(Boolean));
    subParts.forEach(part => {
      const pn = normDedup(part);
      if (!pn) return;
      if ([...seenSubNorms].some(prev => prev === pn || (prev.length >= 2 && pn.length >= 2 && (prev.includes(pn) || pn.includes(prev))))) {
        return;
      }
      seenSubNorms.add(pn);
      dedupedSubParts.push(part);
    });
    const subLabel = dedupedSubParts.length ? dedupedSubParts.join(' · ') : rawSubLabel;
    const rawSummaryText = hasExplicitMask
      ? safeText(ch?.openingSummary || '').trim()
      : safeText(ch?.summary || '').trim();
    const summaryText = (rawSummaryText && subLabel && normDedup(rawSummaryText) === normDedup(subLabel))
      ? ''
      : rawSummaryText;
    // #725 A-4: Unified avatar monogram rule (always first meaningful char of displayed openingName).
    const monogram = resolveUnifiedMonogram(openingName, ch?.monogram || '?');
    const showFormSelector = unlockedForms.length > 1;
    return {
      hasSpoilerMask,
      hasExplicitMask,
      openingName,
      codename,
      identityTag,
      titleText,
      subLabel,
      summaryText,
      monogram,
      unlockedForms,
      showFormSelector,
    };
  }

  function inferWorldIdFromCharId(charId) {
    const prefix = safeText(charId).split('-')[0].toUpperCase();
    const worlds = getWorldList();
    const matched = worlds.find(w => safeText(w?.idPrefix || w?.id).toUpperCase() === prefix);
    return matched ? matched.id : (worlds[0]?.id || getRegistryMeta().defaultWorldId || 'silver-palace');
  }

  function getAllCharacters() {
    const byId = new Map();
    const regChars = REGISTRY.characters || REGISTRY.KS_CHARACTERS;
    if (Array.isArray(regChars)) {
      regChars.forEach(item => {
        const norm = normalizeCharacterDef(item?.id, item);
        if (norm) byId.set(norm.id, norm);
      });
    } else if (regChars && typeof regChars === 'object') {
      Object.entries(regChars).forEach(([key, item]) => {
        const norm = normalizeCharacterDef(key, item);
        if (norm) byId.set(norm.id, norm);
      });
    }
    getWorldList().forEach(world => {
      const wc = world?.characters;
      if (Array.isArray(wc)) {
        wc.forEach(item => {
          const norm = normalizeCharacterDef(item?.id, item, world.id);
          if (norm && !byId.has(norm.id)) byId.set(norm.id, norm);
        });
      } else if (wc && typeof wc === 'object') {
        Object.entries(wc).forEach(([key, item]) => {
          const norm = normalizeCharacterDef(key, item, world.id);
          if (norm && !byId.has(norm.id)) byId.set(norm.id, norm);
        });
      }
    });
    return [...byId.values()];
  }

  function getCharactersForView(worldId, isFreeMode, excludeCharIds = '', chapterNum = 1) {
    const all = getAllCharacters();
    const excludedSet = new Set();
    if (Array.isArray(excludeCharIds) || excludeCharIds instanceof Set) {
      excludeCharIds.forEach(v => {
        const clean = safeText(v).trim();
        if (clean) excludedSet.add(clean);
      });
    } else {
      const single = safeText(excludeCharIds).trim();
      if (single) excludedSet.add(single);
    }
    return all.filter(ch => {
      if (excludedSet.has(ch.id)) return false;
      if (isFreeMode) return true;
      if (!isCharAvailableAtChapter(ch, chapterNum, false)) return false;
      return !ch.worldId || ch.worldId === worldId || ch.worldId === 'global' || ch.worldId === 'guest';
    });
  }

  function normalizeProtagonistPreset(item, fallbackId) {
    const isCustom = item.isCanon !== undefined
      ? !Boolean(item.isCanon)
      : (item.isCustom !== undefined ? Boolean(item.isCustom) : !item.charId);
    const appRaw = item.appearance;
    const appObj = (appRaw && typeof appRaw === 'object' && !Array.isArray(appRaw))
      ? {
        外貌: safeText(appRaw.外貌 || '').trim(),
        上装: safeText(appRaw.上装 || '').trim(),
        下装: safeText(appRaw.下装 || '').trim(),
        饰品: safeText(appRaw.饰品 || '').trim(),
        其他: safeText(appRaw.其他 || '').trim(),
      }
      : {
        外貌: safeText(appRaw || '').trim(),
        上装: safeText(item.outfitTop || '').trim(),
        下装: safeText(item.outfitBottom || '').trim(),
        饰品: safeText(item.outfitAccessory || '').trim(),
        其他: safeText(item.outfitOther || '').trim(),
      };
    const raceParts = [
      safeText(item.raceOrigin || '').trim(),
      !item.raceOrigin ? [safeText(item.race || '').trim(), safeText(item.faction || '').trim()].filter(Boolean).join(' · ') : '',
      !item.raceOrigin && !item.race ? safeText(item.origin || '').trim() : '',
    ].filter(Boolean);
    const resolvedCharId = safeText(item.charId || (!isCustom ? item.id : '') || '').trim();
    const regChars = REGISTRY.characters || REGISTRY.KS_CHARACTERS || {};
    const linkedChar = resolvedCharId && regChars && typeof regChars === 'object' ? regChars[resolvedCharId] : null;
    const resolvedPortraitUrl = safeText(
      linkedChar?.portraitUrl || item.portraitUrl || linkedChar?.avatarUrl || item.avatarUrl || '',
    ).trim();
    const resolvedPortraitWideUrl = safeText(
      linkedChar?.portraitWideUrl || item.portraitWideUrl || '',
    ).trim();
    const resolvedAvatarUrl = safeText(
      linkedChar?.avatarUrl || item.avatarUrl || '',
    ).trim();
    const resolvedCrop = normalizeAvatarCropValue(item.avatarCrop || linkedChar?.avatarCrop);
    const resolvedKind = normalizePortraitKindValue(item.portraitKind || linkedChar?.portraitKind, resolvedCrop);
    return {
      id: safeText(item.id || item.charId || fallbackId).trim(),
      charId: resolvedCharId,
      exclusiveTwinId: safeText(item.exclusiveTwinId || '').trim(),
      twinRole: safeText(item.twinRole || '').trim(),
      isPovPreset: Boolean(item.isPovPreset || item.povPreset),
      avatarUrl: resolvedAvatarUrl,
      portraitUrl: resolvedPortraitUrl,
      portraitWideUrl: resolvedPortraitWideUrl,
      formAvatars: (item.formAvatars && typeof item.formAvatars === 'object' && !Array.isArray(item.formAvatars))
        ? { ...item.formAvatars }
        : ((linkedChar?.formAvatars && typeof linkedChar.formAvatars === 'object' && !Array.isArray(linkedChar.formAvatars)) ? { ...linkedChar.formAvatars } : {}),
      formPortraits: (item.formPortraits && typeof item.formPortraits === 'object' && !Array.isArray(item.formPortraits))
        ? { ...item.formPortraits }
        : ((linkedChar?.formPortraits && typeof linkedChar.formPortraits === 'object' && !Array.isArray(linkedChar.formPortraits)) ? { ...linkedChar.formPortraits } : {}),
      formPortraitsWide: (item.formPortraitsWide && typeof item.formPortraitsWide === 'object' && !Array.isArray(item.formPortraitsWide))
        ? { ...item.formPortraitsWide }
        : ((linkedChar?.formPortraitsWide && typeof linkedChar.formPortraitsWide === 'object' && !Array.isArray(linkedChar.formPortraitsWide)) ? { ...linkedChar.formPortraitsWide } : {}),
      portraitVariants: normalizePortraitVariants(
        Array.isArray(item.portraitVariants) && item.portraitVariants.length
          ? item.portraitVariants
          : linkedChar?.portraitVariants,
      ),
      portraitKind: resolvedKind,
      name: safeText(item.name || item.displayName || '原著主角').trim(),
      defaultName: safeText(item.defaultName || item.displayName || item.name || '').trim(),
      roleLabel: safeText(item.roleLabel || (isCustom ? '默认模板' : '原著主角')).trim(),
      isCustom,
      isCanon: !isCustom,
      gender: safeText(item.gender || item.pronoun || '未指定').trim(),
      age: clampInt(item.age, 0, 9999, 18),
      raceOrigin: raceParts[0] || '',
      faction: safeText(item.faction || '').trim(),
      personality: safeText(item.personality || '').trim(),
      appearance: appObj.外貌,
      outfitTop: appObj.上装,
      outfitBottom: appObj.下装,
      outfitAccessory: appObj.饰品,
      outfitOther: appObj.其他,
      goal: safeText(item.goal || '').trim(),
      summary: safeText(item.summary || item.originSummary || '').trim(),
      avatarCrop: resolvedCrop,
      starterEquipment: item.starterEquipment || null,
      starterBag: item.starterBag || null,
    };
  }

  function getWorldProtagonists(world) {
    const list = [];
    const rawWorldList = Array.isArray(world?.protagonists) ? world.protagonists : [];
    rawWorldList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      list.push(normalizeProtagonistPreset(item, `${world?.id || 'w'}-protag-${idx + 1}`));
    });
    if (!list.length) {
      const regProtags = REGISTRY.protagonists || REGISTRY.KS_PROTAGONISTS;
      const arr = Array.isArray(regProtags)
        ? regProtags
        : (regProtags && typeof regProtags === 'object'
          ? (Array.isArray(regProtags[world?.id]) ? regProtags[world.id] : Object.values(regProtags))
          : []);
      arr.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        if (item.worldId && world?.id && item.worldId !== world.id) return;
        list.push(normalizeProtagonistPreset(item, `${world?.id || 'w'}-protag-${idx + 1}`));
      });
    }
    return list;
  }

  function safeCssColor(value, fallback = '#38bdf8') {
    const text = safeText(value).trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(text)) return text;
    if (/^(?:rgb|hsl)a?\(\s*[0-9.,%\s]+\)$/.test(text)) return text;
    return fallback;
  }

  function getAffectionStages() {
    const list = REGISTRY.affectionStages || REGISTRY.KS_AFFECTION_STAGES;
    return Array.isArray(list) && list.length ? list : DEFAULT_AFFECTION_STAGES;
  }

  function getTrustStages() {
    const list = REGISTRY.trustStages || REGISTRY.KS_TRUST_STAGES;
    return Array.isArray(list) && list.length ? list : DEFAULT_TRUST_STAGES;
  }

  function affectionStageFor(value) {
    const score = clampInt(value, -100, 100, 0);
    const stages = getAffectionStages();
    for (let i = stages.length - 1; i >= 0; i--) {
      if (score >= Number(stages[i].min)) return stages[i];
    }
    return stages[5] || stages[0] || DEFAULT_AFFECTION_STAGES[5];
  }

  function trustStageFor(value) {
    const score = clampInt(value, 0, 100, 0);
    const stages = getTrustStages();
    return stages.find(s => score >= Number(s.min) && score <= Number(s.max))
      || stages[0]
      || DEFAULT_TRUST_STAGES[0];
  }

  function ensureValidFiveSegmentAttitude(candidate, fallbackAttitude) {
    const text = safeText(candidate).trim().replace(/\s+/g, ' ');
    if (ATTITUDE_FORMAT_RE.test(text)) return text;
    const fb = safeText(fallbackAttitude).trim().replace(/\s+/g, ' ');
    if (ATTITUDE_FORMAT_RE.test(fb)) return fb;
    return DEFAULT_AFFECTION_STAGES[6].attitude;
  }

  function normalizeCombatTier(value, fallback = 'T4 常规战斗级·中阶') {
    const text = safeText(value).trim();
    const explicit = text.match(/^T([0-7])(?=\s|·|$)/i);
    if (explicit) {
      const base = COMBAT_TIERS[`T${explicit[1]}`] || COMBAT_TIERS.T4;
      const rank = text.match(/·(初阶|中阶|高阶|巅峰)/)?.[1] || '中阶';
      return `${base}·${rank}`;
    }
    return fallback;
  }

  // ---------------------------------------------------------------------------
  // 3. Host Context, Unified Non-Blocking MVU Bridge & Storage Helpers
  // ---------------------------------------------------------------------------
  function liveContext() {
    try {
      return HOST?.SillyTavern?.getContext?.() || null;
    } catch {
      return null;
    }
  }

  function getHostUserName() {
    const ctx = liveContext();
    const raw = safeText(ctx?.name1 || HOST?.name1 || '').trim();
    if (raw && raw !== '{{user}}') return raw;
    return '旅人';
  }

  // #715 A#3 + #731/#732: Unified chatId resolution; returns '' when unavailable (NEVER falls back to shared 'default'!).
  function resolveChatId() {
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
    return safeText(
      meta?.chat_id
      || meta?.chatId
      || meta?.file_name
      || meta?.fileName
      || ctx?.chatId
      || ctx?.chat_id
      || (typeof ctx?.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '')
      || '',
    ).trim();
  }

  function getDraftStorageKey() {
    const cid = resolveChatId();
    return cid ? `${STORAGE_DRAFT_PREFIX}${cid}` : '';
  }

  function getStorage() {
    try {
      return HOST?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch {
      return null;
    }
  }

  function readStorageJson(key, fallback = null) {
    try {
      const storage = getStorage();
      if (!storage) return fallback;
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      const storage = getStorage();
      if (!storage) return;
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or sandbox restrictions.
    }
  }

  function removeStorageItem(key) {
    try {
      getStorage()?.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  }

  function createMinimalFallbackBridge() {
    const readMvuInstance = () => HOST?.Mvu || globalThis.Mvu || null;
    const readHostSlot = (opts = {}) => {
      const ctx = liveContext();
      if (opts.type === 'chat') {
        const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
        return meta?.variables?.stat_data ? meta.variables : null;
      }
      const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
      const idx = opts.message_id === 'latest' || opts.message_id === undefined
        ? Math.max(0, chat.length - 1)
        : Number(opts.message_id);
      const msg = chat[idx];
      if (!msg) return null;
      const swipe = Number(msg.swipe_id ?? 0);
      const slot = Array.isArray(msg.variables) ? msg.variables[swipe] : msg.variables;
      return slot?.stat_data ? slot : null;
    };
    return {
      __ksFallback: true,
      getMvuDataSafe(opts = { type: 'message', message_id: 0 }) {
        const mvuInst = readMvuInstance();
        try {
          if (mvuInst && typeof mvuInst.getMvuData === 'function') {
            const res = mvuInst.getMvuData(opts);
            if (res && typeof res === 'object' && res.stat_data) return res;
          }
        } catch {}
        const hostSlot = readHostSlot(opts);
        if (hostSlot) return hostSlot;
        return {
          __ksFallback: true,
          stat_data: createBlankStatData(),
          display_data: {},
          delta_data: {},
        };
      },
      async replaceMvuDataSafe(data, opts = { type: 'message', message_id: 0 }) {
        const cloned = cloneJson(data);
        if (cloned && typeof cloned === 'object') {
          delete cloned.__ksFallback;
          const prevSlot = readHostSlot(opts);
          if (prevSlot && typeof prevSlot === 'object') {
            if (cloned.initialized_lorebooks === undefined && prevSlot.initialized_lorebooks !== undefined) {
              cloned.initialized_lorebooks = cloneJson(prevSlot.initialized_lorebooks);
            }
            if (cloned.schema === undefined && prevSlot.schema !== undefined) {
              cloned.schema = cloneJson(prevSlot.schema);
            }
          }
        }
        const mvuInst = readMvuInstance();
        let wroteNative = false;
        try {
          if (mvuInst && typeof mvuInst.replaceMvuData === 'function') {
            await mvuInst.replaceMvuData(cloned, opts);
            wroteNative = true;
          }
        } catch {}
        const ctx = liveContext();
        if (opts.type === 'chat') {
          const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
          if (meta && typeof meta === 'object') meta.variables = cloned;
          ctx?.saveMetadataDebounced?.();
        } else {
          const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
          const idx = opts.message_id === 'latest' || opts.message_id === undefined
            ? Math.max(0, chat.length - 1)
            : Number(opts.message_id);
          const msg = chat[idx];
          if (msg) {
            const swipe = Number(msg.swipe_id ?? 0);
            if (!Array.isArray(msg.variables)) msg.variables = [];
            msg.variables[swipe] = cloned;
          }
          if (!wroteNative || opts.flush) {
            ctx?.saveChatDebounced?.();
          }
        }
        if (opts.flush) {
          await this.flushChatSave();
        }
        return true;
      },
      async flushChatSave() {
        const ctx = liveContext();
        try {
          if (typeof ctx?.saveChat === 'function') {
            await ctx.saveChat();
            return true;
          }
          if (typeof ctx?.saveChatDebounced === 'function') {
            ctx.saveChatDebounced();
            return true;
          }
        } catch {}
        return false;
      },
    };
  }

  let activeBridge = null;
  let bridgeRefAcquired = false;

  function ensureMvuBridge() {
    if (
      bridgeRefAcquired
      && activeBridge
      && !activeBridge.__ksFallback
      && activeBridge.installed !== false
      && (!HOST || HOST.__KS_MVU_BRIDGE__ === activeBridge)
    ) {
      return activeBridge;
    }
    const installer = typeof installKsMvuHostBridge === 'function'
      ? installKsMvuHostBridge
      : (typeof HOST?.installKsMvuHostBridge === 'function'
        ? HOST.installKsMvuHostBridge
        : (typeof globalThis.installKsMvuHostBridge === 'function'
          ? globalThis.installKsMvuHostBridge
          : null));
    if (installer) {
      try {
        const installed = installer(HOST, {
          namespace: getRegistryMeta().namespace,
          createFallbackStatData: createBlankStatData,
        });
        if (installed && typeof installed.getMvuDataSafe === 'function') {
          activeBridge = installed;
          bridgeRefAcquired = true;
          return activeBridge;
        }
      } catch (error) {
        console.warn('[KinderSurprise] Shared MVU bridge install warning:', error);
      }
    }
    if (HOST && HOST.__KS_MVU_BRIDGE__ && typeof HOST.__KS_MVU_BRIDGE__.getMvuDataSafe === 'function') {
      activeBridge = HOST.__KS_MVU_BRIDGE__;
      return activeBridge;
    }
    if (!activeBridge) {
      activeBridge = createMinimalFallbackBridge();
    }
    return activeBridge;
  }

  function releaseOpeningMvuBridgeRef() {
    if (!bridgeRefAcquired) {
      activeBridge = null;
      return;
    }
    bridgeRefAcquired = false;
    try {
      if (typeof releaseKsMvuHostBridge === 'function') {
        releaseKsMvuHostBridge(HOST);
      } else if (typeof activeBridge?.release === 'function') {
        activeBridge.release();
      } else if (typeof HOST?.__KS_MVU_BRIDGE__?.release === 'function') {
        HOST.__KS_MVU_BRIDGE__.release();
      }
    } catch {}
    activeBridge = null;
  }

  function createBlankStatData() {
    const meta = getRegistryMeta();
    const world = getWorldById(meta.defaultWorldId);
    const chapter = resolveDefaultChapterObj(world);
    const multiCurrencies = buildInitialCurrencies(world);
    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: meta.version,
        身份锁定: false,
        最后更新: '',
        跨界嘉宾配置: {},
      },
      身份: {
        姓名: getHostUserName(),
        性别与代词: '未指定',
        年龄或外观年龄: 18,
        性格: '',
        种族或出身: '',
        语言口音与称呼偏好: '',
        身份来历: '原作世界本地人',
        阵营: '',
        生死状态: '存活',
        所在地点: chapter.defaultLocation.name,
        当前目标: '',
        开局设定摘要: '',
        外观与衣着: { 外貌: '', 上装: '', 下装: '', 饰品: '', 其他: '' },
        已知信息: {},
        当前关系标签: {},
      },
      世界: {
        作品ID: world.id,
        大版本: world.name || world.id,
        小版本: world.version || `${world.name || world.id} / v0.1`,
        章节号: chapter.num,
        章节名: chapter.title,
        地点: {
          id: chapter.defaultLocation.id,
          显示名: chapter.defaultLocation.name,
        },
        时间点: safeText(chapter.defaultTime || world.defaultTime || '0001-01-01 08:00'),
        模式: '主线',
      },
      剧情状态: {
        长期目标: '',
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
      角色状态: {},
      持有: {
        金钱: meta.defaultMoney,
        标准信用点: 0,
        多币种: multiCurrencies,
        资产: {},
        装备: {},
        背包: {},
        素材: {},
        _收支账本: [],
      },
      能力: {
        能力条目: {},
        当前限制: {},
      },
      世界线: {
        原著主角处理模式: '存在且不顶替',
        是否是原著主角: false,
        扮演原著主角ID: '',
        关键事件承担者: '原著主角与玩家共同推进',
        已发生世界线变化: {},
        无职前情洁净: false,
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
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Lifecycle Resource Registry (zero leaks on hot-reload / pagehide)
  // ---------------------------------------------------------------------------
  let destroyed = false;
  let lockBusy = false;
  let activeRoot = null;
  let activeMount = null;
  let cloudWbInstance = null;
  let lastPrewarmedWorldKey = '';
  let regexNoticeDismissed = false;
  let previewExpanded = false;
  let lockedPreviewExpanded = false;
  let depsPanelExpanded = null; // null = auto (collapsed when all ok, expanded if warnings)
  let presetBarExpanded = null; // null = auto (collapsed when 0 saved presets, expanded when user has presets or toggles)
  let presetDrawerOpen = false;
  let mvuEventsBound = false;
  let compFilterMode = 'selected'; // 'selected' | 'all'
  let compSearchQuery = '';
  let compWorldFilter = 'all';
  let excludeNpcSearch = '';
  let activeTipId = '';
  let customIdentityStash = null;
  const openAccordions = new Set();
  let lastOpeningPromptText = '';
  let activeToastMessage = '';
  let activeToastError = false;
  let toastTimerEntry = null;
  let activeModalClose = null;
  const disposers = [];
  const uiDisposers = [];
  const activeTimers = new Set();

  function addDisposer(fn) {
    if (typeof fn === 'function') disposers.push(fn);
  }

  function clearUiDisposers() {
    while (uiDisposers.length > 0) {
      const fn = uiDisposers.pop();
      try {
        fn();
      } catch {}
    }
  }

  function onUi(node, eventName, handler, options) {
    if (!node || typeof node.addEventListener !== 'function') return;
    node.addEventListener(eventName, handler, options);
    uiDisposers.push(() => {
      try {
        if (typeof node.removeEventListener === 'function') {
          node.removeEventListener(eventName, handler, options);
        }
      } catch {}
    });
  }

  function onGlobal(target, eventName, handler, options) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(eventName, handler, options);
    addDisposer(() => {
      try {
        if (typeof target.removeEventListener === 'function') {
          target.removeEventListener(eventName, handler, options);
        }
      } catch {}
    });
  }

  function bindHostEvent(eventName, handler) {
    if (!eventName) return;
    const eventOnFn = typeof eventOn === 'function'
      ? eventOn
      : (typeof HOST?.eventOn === 'function' ? HOST.eventOn : null);
    if (typeof eventOnFn !== 'function') return;
    try {
      const token = eventOnFn(eventName, handler);
      addDisposer(() => {
        try {
          if (typeof token === 'function') {
            token();
          } else if (token && typeof token.stop === 'function') {
            token.stop();
          } else if (typeof eventRemoveListener === 'function') {
            eventRemoveListener(eventName, handler);
          } else if (typeof HOST?.eventRemoveListener === 'function') {
            HOST.eventRemoveListener(eventName, handler);
          }
        } catch {}
      });
    } catch {}
  }

  function scheduleTimer(fn, delayMs) {
    if (destroyed) return null;
    const setTimerFn = typeof HOST?.setTimeout === 'function' ? HOST.setTimeout.bind(HOST) : setTimeout;
    const clearTimerFn = typeof HOST?.clearTimeout === 'function' ? HOST.clearTimeout.bind(HOST) : clearTimeout;
    const id = setTimerFn(() => {
      activeTimers.delete(entry);
      if (destroyed) return;
      try {
        fn();
      } catch (error) {
        console.warn('[KinderSurprise] Opening timer callback failed:', error);
      }
    }, delayMs);
    const entry = { id, clear: () => clearTimerFn(id) };
    activeTimers.add(entry);
    return entry;
  }

  function clearAllTimers() {
    activeTimers.forEach(entry => {
      try {
        entry.clear();
      } catch {}
    });
    activeTimers.clear();
  }

  // ---------------------------------------------------------------------------
  // 5. Draft & Runtime State Management
  // ---------------------------------------------------------------------------
  const SELF_MODE_MAX_DEFAULT_AFFECTION = 25;
  const SELF_MODE_MAX_DEFAULT_TRUST = 30;

  function resolveEffectiveDefaultAffinity(ch, identityMode = 'self') {
    const baseAff = clampInt(ch?.initialAffection, -100, 100, 20);
    const baseTrust = clampInt(ch?.initialTrust, 0, 100, 30);
    if (identityMode === 'canon') {
      return { affection: baseAff, trust: baseTrust };
    }
    return {
      affection: Math.min(baseAff, SELF_MODE_MAX_DEFAULT_AFFECTION),
      trust: Math.min(baseTrust, SELF_MODE_MAX_DEFAULT_TRUST),
    };
  }

  function enforceExclusiveGenderCounterparts(companionsMap, charsList = null, preferredId = '') {
    if (!companionsMap || typeof companionsMap !== 'object') return companionsMap;
    const chars = Array.isArray(charsList) ? charsList : getAllCharacters();
    const seenPairs = new Set();
    chars.forEach(ch => {
      if (!isExclusiveGenderCounterpart(ch)) return;
      const twinId = safeText(ch.exclusiveTwinId).trim();
      if (!twinId || twinId === ch.id) return;
      const pairKey = [ch.id, twinId].sort().join('|');
      if (seenPairs.has(pairKey)) return;
      seenPairs.add(pairKey);
      const a = companionsMap[ch.id];
      const b = companionsMap[twinId];
      if (a?.present && b?.present) {
        if (preferredId && preferredId === twinId) {
          companionsMap[ch.id] = { ...a, present: false };
        } else {
          companionsMap[twinId] = { ...b, present: false };
        }
      }
    });
    return companionsMap;
  }

  function syncCompanionDefaultsForIdentityMode(nextIdentityMode = 'self') {
    const mode = nextIdentityMode === 'canon' ? 'canon' : 'self';
    const chars = getAllCharacters();
    chars.forEach(ch => {
      const prev = draft.companions?.[ch.id];
      if (!prev || typeof prev !== 'object') return;
      const eff = resolveEffectiveDefaultAffinity(ch, mode);
      draft.companions[ch.id] = {
        ...prev,
        affection: prev.affectionCustomized ? prev.affection : eff.affection,
        trust: prev.trustCustomized ? prev.trust : eff.trust,
      };
    });
  }

  const SP_CH2_DEFAULT_COMPANIONS_SELF = Object.freeze([
    'SP-CHAR-MUNIN-001',
    'SP-CHAR-CINDERELLA-001',
    'SP-CHAR-ALF-001',
    'SP-CHAR-LORIN-001',
  ]);
  const SP_CH2_DEFAULT_COMPANIONS_CANON = Object.freeze([
    'SP-CHAR-CINDERELLA-001',
    'SP-CHAR-ALF-001',
    'SP-CHAR-LORIN-001',
  ]);

  function applySilverPalaceCh2FallbackPresence(map, chars, worldId, chapterNum, isFreeMode, identityMode) {
    if (isFreeMode || worldId !== 'silver-palace' || chapterNum !== 2) return;
    const spChars = chars.filter(c => c.worldId === 'silver-palace');
    const anyPresent = spChars.some(c => map[c.id]?.present && isCharAvailableAtChapter(c, 2, false));
    if (anyPresent) return;
    const candidateIds = identityMode === 'canon'
      ? SP_CH2_DEFAULT_COMPANIONS_CANON
      : SP_CH2_DEFAULT_COMPANIONS_SELF;
    const byId = new Map(spChars.map(c => [c.id, c]));
    candidateIds.forEach(cid => {
      const ch = byId.get(cid);
      if (!isCharAvailableAtChapter(ch, 2, false)) return;
      if (!map[cid] || map[cid].presentCustomized) return;
      map[cid] = {
        ...map[cid],
        present: true,
        autoDefaultedCh2: true,
      };
    });
  }

  function buildDefaultCompanionsState(worldId, isFreeMode, chapterNum = 1, identityMode = 'self') {
    const chars = getAllCharacters();
    const map = {};
    let pickedCount = 0;
    chars.forEach((ch, idx) => {
      const charWorld = ch.worldId === worldId ? null : getWorldById(ch.worldId);
      const effectiveChNum = ch.worldId === worldId
        ? chapterNum
        : resolveDefaultChapterNum(charWorld);
      const eligible = ch.worldId === worldId && isCharAvailableAtChapter(ch, effectiveChNum, isFreeMode);
      const resolvedPres = resolveDefaultPresenceForChapter(ch, effectiveChNum, isFreeMode);
      const defaultPres = eligible && (
        resolvedPres !== undefined
          ? Boolean(resolvedPres)
          : (idx === 0 && pickedCount === 0)
      );
      if (defaultPres) pickedCount += 1;
      const unlockedForms = getUnlockedFormsForChapter(ch, effectiveChNum, isFreeMode);
      const initForm = resolveDefaultFormForChapter(ch, effectiveChNum, isFreeMode);
      const effAff = resolveEffectiveDefaultAffinity(ch, identityMode);
      map[ch.id] = {
        present: defaultPres,
        form: unlockedForms.length && !unlockedForms.includes(initForm) ? unlockedForms[0] : initForm,
        affection: effAff.affection,
        trust: effAff.trust,
        affectionCustomized: false,
        trustCustomized: false,
        presentCustomized: false,
        autoDefaultedCh2: false,
      };
    });
    if (pickedCount === 0) {
      applySilverPalaceCh2FallbackPresence(map, chars, worldId, chapterNum, isFreeMode, identityMode);
    }
    enforceExclusiveGenderCounterparts(map, chars);
    return map;
  }

  function syncCompanionsForChapter(worldId, chapterNum, isFreeMode) {
    const chars = getAllCharacters().filter(c => c.worldId === worldId);
    const idMode = draft?.identityMode === 'canon' ? 'canon' : 'self';
    chars.forEach(ch => {
      const chapterDefaultForm = resolveDefaultFormForChapter(ch, chapterNum, isFreeMode);
      const effAff = resolveEffectiveDefaultAffinity(ch, idMode);
      const prev = draft.companions[ch.id] || {
        present: false,
        form: chapterDefaultForm,
        affection: effAff.affection,
        trust: effAff.trust,
        affectionCustomized: false,
        trustCustomized: false,
        presentCustomized: false,
        autoDefaultedCh2: false,
      };
      const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
      const preferredForm = prev.formCustomized && prev.form ? prev.form : chapterDefaultForm;
      const nextForm = unlockedForms.length && !unlockedForms.includes(preferredForm)
        ? unlockedForms[0]
        : preferredForm;
      let nextPresent = Boolean(prev.present);
      let nextAutoCh2 = Boolean(prev.autoDefaultedCh2);
      let nextPresentCustomized = Boolean(prev.presentCustomized);
      if (!isFreeMode && !isCharAvailableAtChapter(ch, chapterNum, false)) {
        nextPresent = false;
        nextAutoCh2 = false;
        nextPresentCustomized = false;
      } else if (!isFreeMode && ch.presenceByChapter && Object.prototype.hasOwnProperty.call(ch.presenceByChapter, chapterNum)) {
        nextPresent = Boolean(ch.presenceByChapter[chapterNum]);
        nextAutoCh2 = false;
      } else if (!isFreeMode && worldId === 'silver-palace' && chapterNum !== 2 && prev.autoDefaultedCh2 && !prev.presentCustomized) {
        nextPresent = false;
        nextAutoCh2 = false;
      }
      draft.companions[ch.id] = {
        ...prev,
        present: nextPresent,
        form: nextForm,
        presentCustomized: nextPresentCustomized,
        autoDefaultedCh2: nextAutoCh2,
      };
    });
    applySilverPalaceCh2FallbackPresence(draft.companions, chars, worldId, chapterNum, isFreeMode, idMode);
    enforceExclusiveGenderCounterparts(draft.companions, chars);
  }

  function isSiblingTwinProtagonist(protag) {
    const role = safeText(protag?.twinRole).trim().toLowerCase();
    return role === 'sister' || role === 'brother' || role === 'sibling' || role === 'twin';
  }

  function isExclusiveGenderCounterpart(protag) {
    return Boolean(protag && !protag.isCustom && safeText(protag.exclusiveTwinId).trim() && !isSiblingTwinProtagonist(protag));
  }

  function shouldAutoPairTwin(world, chapterNum = 1, isFreeMode = false, playedProtag = null, twinChar = null) {
    if (playedProtag && isExclusiveGenderCounterpart(playedProtag)) {
      return false;
    }
    if (twinChar) {
      const resolved = resolveDefaultPresenceForChapter(twinChar, chapterNum, isFreeMode);
      if (resolved !== undefined) return Boolean(resolved);
      if (playedProtag && !isSiblingTwinProtagonist(playedProtag)) return false;
    }
    if (isFreeMode) return true;
    return clampInt(chapterNum, 1, 999, 1) === 1;
  }

  function applyTwinSelectionRules(world, playedProtag) {
    if (!playedProtag || playedProtag.isCustom) return;
    const selfId = playedProtag.charId || playedProtag.id;
    if (selfId && draft.companions[selfId]) {
      draft.companions[selfId] = { ...draft.companions[selfId], present: false };
    }
    const twinId = safeText(playedProtag.exclusiveTwinId).trim();
    if (twinId) {
      const twinChar = getAllCharacters().find(c => c.id === twinId);
      const prev = draft.companions[twinId];
      const autoPair = shouldAutoPairTwin(world, draft.chapterNum, draft.playMode === 'free', playedProtag, twinChar);
      draft.companions[twinId] = {
        present: autoPair,
        form: resolveCanonicalFormName(twinChar, prev?.form || twinChar?.defaultForm || ''),
        affection: clampInt(prev?.affection, -100, 100, twinChar?.initialAffection ?? 30),
        trust: clampInt(prev?.trust, 0, 100, twinChar?.initialTrust ?? 50),
      };
    }
  }

  function getCanonProtagonistsForDisposition(world) {
    const protags = getWorldProtagonists(world);
    const canonWithChar = protags.filter(p => p.isCanon && (p.charId || p.id));
    const primary = canonWithChar.filter(p => !p.isPovPreset);
    return primary.length ? primary : canonWithChar;
  }

  function getWorldMapLocations(world, chapter) {
    const seen = new Set();
    const out = [];
    const addLoc = name => {
      const clean = safeText(name).trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    if (chapter?.defaultLocation?.name) addLoc(chapter.defaultLocation.name);
    if (world?.defaultLocation?.name) addLoc(world.defaultLocation.name);
    const maps = Array.isArray(world?.maps) ? world.maps : [];
    maps.forEach(m => {
      const nodes = Array.isArray(m?.nodes) ? m.nodes : [];
      nodes.forEach(n => {
        if (n?.name) addLoc(n.name);
      });
    });
    return out;
  }

  function isValidOpeningTimeSuffix(timeStr) {
    const clean = safeText(timeStr).trim();
    if (!clean) return true;
    return /(?:^|\s|·|-)([01]?\d|2[0-3]):[0-5]\d$/.test(clean);
  }

  function resolveWorldDefaultMoney(world) {
    const wDef = Number(world?.currency?.defaultMoney);
    if (Number.isFinite(wDef) && wDef >= 0) return Math.trunc(wDef);
    return getRegistryMeta().defaultMoney;
  }

  function seedInitialCurrenciesForWorld(world, existingMap = null) {
    const out = {};
    if (existingMap && typeof existingMap === 'object' && !Array.isArray(existingMap)) {
      Object.entries(existingMap).forEach(([k, v]) => {
        const key = safeText(k).trim();
        if (!key) return;
        out[key] = clampInt(v, 0, 999999999, 0);
      });
    }
    const currency = getWorldCurrency(world);
    currency.specialCurrencies.forEach(sc => {
      if (out[sc.id] === undefined) {
        out[sc.id] = clampInt(sc.defaultAmount, 0, 999999999, 0);
      }
    });
    if (out.cross_beacon === undefined) {
      out.cross_beacon = 10;
    }
    return out;
  }

  function normalizeIdentityMode(rawMode, legacyProtagMode) {
    if (rawMode === 'canon' || rawMode === 'self' || rawMode === 'custom') {
      return rawMode === 'canon' ? 'canon' : 'self';
    }
    return legacyProtagMode === '扮演原著主角' ? 'canon' : 'self';
  }

  function normalizeTransitionStyle(rawStyle) {
    const text = safeText(rawStyle).trim();
    if (text === '自由蝴蝶效应' || text === 'butterfly') return '自由蝴蝶效应';
    return '平滑交棒';
  }

  function getExcludedCharIdSet(inputDraft = draft, worldRef = null) {
    const d = inputDraft || draft;
    const world = worldRef || getWorldById(d?.worldId);
    const set = new Set();
    const isCanonPlay = normalizeIdentityMode(d?.identityMode, d?.protagonistMode) === 'canon';
    const protags = getWorldProtagonists(world);
    const playedProtag = isCanonPlay
      ? (protags.find(p => p.id === d?.playedProtagonistId) || null)
      : null;
    const playedCharId = playedProtag && !playedProtag.isCustom ? (playedProtag.charId || playedProtag.id) : '';
    // For same-person dual-gender protagonists (exclusiveTwinId without sibling twinRole), auto-exclude the unchosen variant.
    if (isCanonPlay && isExclusiveGenderCounterpart(playedProtag)) {
      const counterpartId = safeText(playedProtag.exclusiveTwinId).trim();
      if (counterpartId && counterpartId !== playedCharId) {
        set.add(counterpartId);
      }
    }

    const dispMap = d?.protagonistDispositions && typeof d.protagonistDispositions === 'object'
      ? d.protagonistDispositions
      : {};
    getCanonProtagonistsForDisposition(world).forEach(p => {
      const cid = p.charId || p.id;
      if (!cid || cid === playedCharId) return;
      if (dispMap[cid] === 'exclude') set.add(cid);
    });

    if (Array.isArray(d?.excludedNpcIds)) {
      d.excludedNpcIds.forEach(rawId => {
        const cid = safeText(rawId).trim();
        if (cid && cid !== playedCharId) set.add(cid);
      });
    }
    return set;
  }

  function getExcludedCharIds(inputDraft = draft) {
    return [...getExcludedCharIdSet(inputDraft)];
  }

  function deriveLegacyProtagonistMode(d, worldRef = null) {
    const world = worldRef || getWorldById(d?.worldId);
    if (normalizeIdentityMode(d?.identityMode, d?.protagonistMode) === 'canon') {
      return '扮演原著主角';
    }
    const canonProtags = getCanonProtagonistsForDisposition(world);
    if (!canonProtags.length) {
      return PROTAGONIST_MODES.some(m => m.value === d?.protagonistMode) ? d.protagonistMode : '存在且不顶替';
    }
    const dispMap = d?.protagonistDispositions && typeof d.protagonistDispositions === 'object'
      ? d.protagonistDispositions
      : {};
    const states = canonProtags.map(p => dispMap[p.charId || p.id] || 'keep');
    if (states.every(s => s === 'exclude')) return '不存在';
    if (states.every(s => s === 'keep')) return '存在且不顶替';
    if (states.some(s => s === 'replace')) return '存在且顶替';
    return '存在且不顶替';
  }

  function syncDraftWithExclusions(targetDraft = draft) {
    const world = getWorldById(targetDraft.worldId);
    const excludedSet = getExcludedCharIdSet(targetDraft, world);
    excludedSet.forEach(cid => {
      if (targetDraft.companions[cid]) {
        targetDraft.companions[cid] = { ...targetDraft.companions[cid], present: false };
      }
    });
    targetDraft.protagonistMode = deriveLegacyProtagonistMode(targetDraft, world);
  }

  const PERSONAL_PERSONA_KEYS = Object.freeze([
    'playerName',
    'gender',
    'age',
    'raceOrigin',
    'identityOrigin',
    'speechStyle',
    'personality',
    'appearance',
    'outfitTop',
    'outfitBottom',
    'outfitAccessory',
    'outfitOther',
    'playerVisualUrl',
    'playerVisualLocalId',
    'customAbilities',
    'customItems',
    'customEquipment',
    'customAssets',
  ]);

  function extractPersonalPersonaFields(sourceDraft) {
    const src = sourceDraft && typeof sourceDraft === 'object' ? sourceDraft : {};
    const urlCheck = normalizeCustomImageUrl(src.playerVisualUrl);
    return {
      playerName: safeText(src.playerName).trim(),
      gender: safeText(src.gender || '未指定').trim(),
      age: clampInt(src.age, 0, 9999, 18),
      raceOrigin: safeText(src.raceOrigin).trim(),
      identityOrigin: safeText(src.identityOrigin).trim(),
      speechStyle: safeText(src.speechStyle).trim(),
      personality: safeText(src.personality).trim(),
      appearance: safeText(src.appearance).trim(),
      outfitTop: safeText(src.outfitTop).trim(),
      outfitBottom: safeText(src.outfitBottom).trim(),
      outfitAccessory: safeText(src.outfitAccessory).trim(),
      outfitOther: safeText(src.outfitOther).trim(),
      playerVisualUrl: urlCheck.ok ? urlCheck.url : '',
      playerVisualLocalId: isSafeVisualKey(src.playerVisualLocalId) ? safeText(src.playerVisualLocalId).trim() : '',
      customAbilities: normalizeCustomAbilities(src.customAbilities, false),
      customItems: normalizeCustomItems(src.customItems, false),
      customEquipment: normalizeCustomEquipment(src.customEquipment, false),
      customAssets: normalizeCustomAssets(src.customAssets, false),
    };
  }

  function loadMyPersona() {
    const raw = readStorageJson(STORAGE_MY_PERSONA_KEY, null);
    if (!raw || typeof raw !== 'object') return null;
    const p = raw.persona && typeof raw.persona === 'object' ? raw.persona : raw;
    if (!safeText(p.playerName).trim() && !safeText(p.personality).trim() && !safeText(p.appearance).trim()) {
      return null;
    }
    return {
      schemaVersion: 1,
      updatedAt: safeText(raw.updatedAt || ''),
      persona: extractPersonalPersonaFields(p),
    };
  }

  function saveMyPersona(sourceDraft = draft) {
    const persona = extractPersonalPersonaFields(sourceDraft || draft);
    if (!persona.playerName) {
      return { ok: false, reason: '请先填写角色姓名再保存为本人常驻人设' };
    }
    const record = {
      schemaVersion: 1,
      updatedAt: nowIso(),
      persona,
    };
    writeStorageJson(STORAGE_MY_PERSONA_KEY, record);
    return { ok: true, persona: cloneJson(persona), data: cloneJson(record) };
  }

  function applyMyPersona() {
    const loaded = loadMyPersona();
    if (!loaded || !loaded.persona) {
      return { ok: false, reason: '尚未保存本人常驻人设' };
    }
    const p = loaded.persona;
    PERSONAL_PERSONA_KEYS.forEach(k => {
      if (k === 'customAbilities') {
        draft.customAbilities = normalizeCustomAbilities(p.customAbilities, false);
      } else if (k === 'customItems') {
        draft.customItems = normalizeCustomItems(p.customItems, false);
      } else if (k === 'customEquipment') {
        draft.customEquipment = normalizeCustomEquipment(p.customEquipment, false);
      } else if (k === 'customAssets') {
        draft.customAssets = normalizeCustomAssets(p.customAssets, false);
      } else {
        draft[k] = p[k];
      }
    });
    draft.identityMode = 'self';
    draft.protagonistMode = deriveLegacyProtagonistMode(draft);
    customIdentityStash = extractPersonalPersonaFields(draft);
    persistDraft();
    if (draft.playerVisualLocalId) {
      hydrateLocalVisualBlobUrl(draft.playerVisualLocalId).then(objUrl => {
        if (objUrl && !destroyed && activeMount && !isOpeningLocked()) {
          renderLobby();
        }
      });
    }
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true, persona: cloneJson(p), draft: cloneJson(draft) };
  }

  function clearMyPersona() {
    removeStorageItem(STORAGE_MY_PERSONA_KEY);
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true };
  }

  function ensureCloudWorldbookMounter() {
    if (typeof initCloudWorldbookMounter !== 'function') return HOST?.__KS_CLOUD_WB__ || null;
    if (cloudWbInstance && HOST?.__KS_CLOUD_WB__ === cloudWbInstance) return cloudWbInstance;
    try {
      const isOfflineBuild = typeof __KS_BUILD_MODE__ !== 'undefined' && __KS_BUILD_MODE__ === 'offline';
      cloudWbInstance = initCloudWorldbookMounter({
        host: HOST,
        getRegistry: () => AUTHORITATIVE_REGISTRY || REGISTRY,
        isOfflineBuild,
        getActiveWorldId: () => safeText(
          readCurrentMvuStatData()?.世界?.作品ID
          || draft?.worldId
          || getRegistryMeta().defaultWorldId,
        ).trim(),
      }) || HOST?.__KS_CLOUD_WB__ || null;
    } catch (error) {
      console.warn('[KinderSurprise] Cloud worldbook mounter init warning:', error);
    }
    return cloudWbInstance;
  }

  function getActiveCloudWb() {
    const wb = HOST?.__KS_CLOUD_WB__ || null;
    if (!wb || typeof wb.isCloudMode !== 'function') return null;
    try {
      return wb.isCloudMode() ? wb : null;
    } catch {
      return null;
    }
  }

  function collectRequiredWorldIdsForDraft(targetDraft = draft, targetStatData = null) {
    const ids = [];
    const add = rawId => {
      const clean = safeText(rawId).trim();
      if (clean && !ids.includes(clean)) ids.push(clean);
    };
    const d = targetDraft || draft;
    add(targetStatData?.世界?.作品ID || d?.worldId || getRegistryMeta().defaultWorldId);
    const charById = new Map(getAllCharacters().map(c => [c.id, c]));
    if (targetStatData && targetStatData.角色状态 && typeof targetStatData.角色状态 === 'object') {
      Object.entries(targetStatData.角色状态).forEach(([cid, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        const ch = charById.get(cid);
        if (ch?.worldId) add(ch.worldId);
        else if (entry?.已知信息?.来源世界) add(entry.已知信息.来源世界);
      });
      return ids;
    }
    if (d && d.playMode === 'free' && d.companions && typeof d.companions === 'object') {
      Object.entries(d.companions).forEach(([cid, sel]) => {
        if (!sel || !sel.present) return;
        const ch = charById.get(cid);
        if (ch?.worldId) add(ch.worldId);
      });
    }
    return ids;
  }

  function isCloudAutoUpdateEnabled() {
    try {
      if (typeof HOST?.__KS_CLOUD_SYNC__?.isAutoUpdateEnabled === 'function') {
        return HOST.__KS_CLOUD_SYNC__.isAutoUpdateEnabled() !== false;
      }
    } catch {}
    return true;
  }

  function triggerOpeningWorldPrewarm(worldId, reason = 'opening-prewarm', force = false) {
    if (destroyed) return;
    const wb = getActiveCloudWb();
    const wid = safeText(worldId).trim();
    if (!wb || !wid || typeof wb.ensureWorldsMounted !== 'function') return;
    const dedupKey = `${resolveChatId()}::${wid}`;
    if (!force && lastPrewarmedWorldKey === dedupKey) return;
    lastPrewarmedWorldKey = dedupKey;
    const syncOutdated = isCloudAutoUpdateEnabled();
    try {
      Promise.resolve(wb.ensureWorldsMounted([wid], { reason, silent: true, syncOutdated })).catch(() => {});
    } catch {}
  }

  function triggerCrossWorldPrefetch(worldId) {
    if (destroyed) return;
    const wb = getActiveCloudWb();
    const wid = safeText(worldId).trim();
    if (!wb || !wid || wid === draft?.worldId) return;
    if (typeof wb.prefetchWorldShards === 'function') {
      try {
        Promise.resolve(wb.prefetchWorldShards([wid])).catch(() => {});
      } catch {}
    }
  }

  function switchDraftWorld(nextWorld) {
    if (!nextWorld) return;
    const prevWorld = getWorldById(draft.worldId);
    const prevDefaultMoney = resolveWorldDefaultMoney(prevWorld);
    const nextProtags = getWorldProtagonists(nextWorld);
    const nextCanon = nextProtags.find(p => p.isCanon) || nextProtags[0] || null;
    const nextChapterNum = resolveDefaultChapterNum(nextWorld);
    draft.worldId = nextWorld.id;
    draft.chapterNum = nextChapterNum;
    draft.location = '';
    draft.startTime = '';
    if (!isMtCleanPrequelEligible(nextWorld.id, nextChapterNum, draft.identityMode === 'canon')) {
      draft.mtCleanPrequel = false;
    }
    draft.playedProtagonistId = nextCanon ? nextCanon.id : '';
    if (draft.initialMoney === prevDefaultMoney) {
      draft.initialMoney = resolveWorldDefaultMoney(nextWorld);
    }
    draft.initialCurrencies = seedInitialCurrenciesForWorld(nextWorld, draft.initialCurrencies);

    // Ensure canon protagonists of the newly selected world have valid dispositions.
    if (!draft.protagonistDispositions || typeof draft.protagonistDispositions !== 'object') {
      draft.protagonistDispositions = {};
    }
    getCanonProtagonistsForDisposition(nextWorld).forEach(p => {
      const cid = p.charId || p.id;
      if (cid && !draft.protagonistDispositions[cid]) {
        draft.protagonistDispositions[cid] = 'keep';
      }
    });

    const isFreeMode = draft.playMode === 'free';
    syncCompanionsForChapter(nextWorld.id, nextChapterNum, isFreeMode);
    syncDraftWithExclusions(draft);

    const excludedSet = getExcludedCharIdSet(draft, nextWorld);
    const nextWorldChars = getAllCharacters().filter(
      c => c.worldId === nextWorld.id && isCharAvailableAtChapter(c, nextChapterNum, isFreeMode) && !excludedSet.has(c.id),
    );
    const hasSelectedInWorld = nextWorldChars.some(c => draft.companions[c.id]?.present);
    if (!hasSelectedInWorld && nextWorldChars.length > 0) {
      let anyMarked = false;
      const idMode = draft.identityMode === 'canon' ? 'canon' : 'self';
      nextWorldChars.forEach(ch => {
        if (resolveDefaultPresenceForChapter(ch, nextChapterNum, isFreeMode) === true) {
          const eff = resolveEffectiveDefaultAffinity(ch, idMode);
          draft.companions[ch.id] = {
            ...(draft.companions[ch.id] || {}),
            present: true,
            form: resolveCanonicalFormName(ch, draft.companions[ch.id]?.form || ch.defaultForm),
            affection: clampInt(draft.companions[ch.id]?.affection, -100, 100, eff.affection),
            trust: clampInt(draft.companions[ch.id]?.trust, 0, 100, eff.trust),
          };
          anyMarked = true;
        }
      });
      if (!anyMarked) {
        const first = nextWorldChars[0];
        const effFirst = resolveEffectiveDefaultAffinity(first, idMode);
        draft.companions[first.id] = {
          ...(draft.companions[first.id] || {}),
          present: true,
          form: resolveCanonicalFormName(first, draft.companions[first.id]?.form || first.defaultForm),
          affection: clampInt(draft.companions[first.id]?.affection, -100, 100, effFirst.affection),
          trust: clampInt(draft.companions[first.id]?.trust, 0, 100, effFirst.trust),
        };
      }
      enforceExclusiveGenderCounterparts(draft.companions, nextWorldChars);
    }

    if (draft.identityMode === 'canon' && nextCanon) {
      applyTwinSelectionRules(nextWorld, nextCanon);
    }
    enforceExclusiveGenderCounterparts(draft.companions, nextWorldChars);
    draft.protagonistMode = deriveLegacyProtagonistMode(draft, nextWorld);
    triggerOpeningWorldPrewarm(nextWorld.id, 'opening-world-change', true);
  }

  function normalizeCustomAbilities(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const name = safeText(entry.name ?? entry.名称).trim();
      const desc = safeText(entry.desc ?? entry.说明).trim();
      if (!keepBlankRows && !name && !desc) return;
      out.push({ name, desc });
    });
    return out;
  }

  function normalizeCustomItems(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const name = safeText(entry.name ?? entry.显示名 ?? entry.名称).trim();
      const qty = clampInt(entry.qty ?? entry.count ?? entry.数量, 1, 999999, 1);
      const desc = safeText(entry.desc ?? entry.描述 ?? entry.说明).trim();
      if (!keepBlankRows && !name && !desc) return;
      out.push({ name, qty, desc });
    });
    return out;
  }

  function normalizeCustomEquipment(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const catalogId = safeText(entry.catalogId).trim();
      const name = safeText(entry.name ?? entry.显示名 ?? entry.名称).trim();
      const rawSlot = safeText(entry.slot ?? entry.位置).trim();
      const slot = EQUIPMENT_SLOTS.includes(rawSlot) ? rawSlot : (rawSlot || '主武器');
      const rawQuality = safeText(entry.quality ?? entry.品质).trim();
      const quality = ITEM_QUALITIES.includes(rawQuality) ? rawQuality : '精良';
      const value = clampInt(entry.value ?? entry.估值, 0, 999999999, 0);
      const description = safeText(entry.description ?? entry.desc ?? entry.描述 ?? entry.说明).trim();
      const equipped = entry.equipped !== undefined ? Boolean(entry.equipped) : (entry.已装备 !== false);
      if (!keepBlankRows && !name && !description && !catalogId) return;
      out.push({ catalogId, name, slot, quality, value, description, equipped });
    });
    return out;
  }

  function normalizeCustomAssets(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const catalogId = safeText(entry.catalogId).trim();
      const name = safeText(entry.name ?? entry.显示名 ?? entry.名称).trim();
      const category = safeText(entry.category ?? entry.资产分类).trim();
      const type = safeText(entry.type ?? entry.类型 ?? '房产').trim() || '房产';
      const location = safeText(entry.location ?? entry.位置).trim();
      const rawQuality = safeText(entry.quality ?? entry.品质).trim();
      const quality = ITEM_QUALITIES.includes(rawQuality) ? rawQuality : '精良';
      const value = clampInt(entry.value ?? entry.估值, 0, 999999999, 0);
      const rawStatus = safeText(entry.status ?? entry.状态).trim();
      const status = ASSET_STATUS_OPTIONS.includes(rawStatus) ? rawStatus : (rawStatus || '自住');
      const incomeCurrency = safeText(entry.incomeCurrency ?? entry.收益币种 ?? 'primary').trim() || 'primary';
      const periodicIncome = clampInt(entry.periodicIncome ?? entry.周期收益, 0, 999999999, 0);
      const periodDays = clampInt(entry.periodDays ?? entry.收益周期天数, 1, 365, 7);
      const description = safeText(entry.description ?? entry.desc ?? entry.描述 ?? entry.说明).trim();
      if (!keepBlankRows && !name && !description && !catalogId) return;
      out.push({
        catalogId,
        name,
        category,
        type,
        location,
        quality,
        value,
        status,
        incomeCurrency,
        periodicIncome,
        periodDays,
        description,
      });
    });
    return out;
  }

  function normalizeCustomRelations(raw, keepBlankRows = false) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, 24).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const charId = safeText(entry.charId).trim();
      const mode = entry.mode === 'character' || (!entry.mode && charId) ? 'character' : 'custom';
      const target = safeText(entry.target ?? entry.对象 ?? entry.name).trim();
      const desc = safeText(entry.desc ?? entry.说明 ?? entry.关系).trim();
      if (!keepBlankRows && !charId && !target && !desc) return;
      out.push({ mode, charId, target, desc });
    });
    return out;
  }

  function isMtCleanPrequelEligible(worldId, chapterNum, isCanonPlay = false) {
    return safeText(worldId).trim() === 'mushoku-tensei'
      && clampInt(chapterNum, 1, 999, 1) >= 4
      && !isCanonPlay;
  }

  function isMtCleanPrequelActive(d, worldId, chapterNum, isCanonPlay = false) {
    return isMtCleanPrequelEligible(worldId, chapterNum, isCanonPlay) && Boolean(d?.mtCleanPrequel);
  }

  function createDefaultDraft() {
    const defaultId = getRegistryMeta().defaultWorldId;
    const world = getWorldById(defaultId);
    const defaultChapterNum = resolveDefaultChapterNum(world);
    const protags = getWorldProtagonists(world);
    const canonProtag = protags.find(p => p.isCanon) || protags[0] || null;
    const defaultDispositions = {};
    getWorldList().forEach(w => {
      getCanonProtagonistsForDisposition(w).forEach(p => {
        const cid = p.charId || p.id;
        if (cid) defaultDispositions[cid] = 'keep';
      });
    });
    return {
      worldId: world.id,
      playMode: 'mainline', // 'mainline' | 'free'
      chapterNum: defaultChapterNum,
      location: '',
      startTime: '',
      identityMode: 'self', // 'self' | 'canon'
      protagonistMode: '存在且不顶替',
      protagonistDispositions: defaultDispositions,
      worldlineTransitionStyle: '平滑交棒', // '平滑交棒' | '自由蝴蝶效应'
      mtCleanPrequel: false,
      excludedNpcIds: [],
      playedProtagonistId: canonProtag ? canonProtag.id : '',
      keyEventBearer: '其他原作角色',
      playerName: getHostUserName(),
      gender: '未指定',
      age: 18,
      raceOrigin: '',
      faction: '',
      identityOrigin: '',
      speechStyle: '',
      personality: '',
      appearance: '',
      outfitTop: '',
      outfitBottom: '',
      outfitAccessory: '',
      outfitOther: '',
      playerVisualUrl: '',
      playerVisualLocalId: '',
      goal: '',
      summary: '',
      customOpeningScenario: '',
      customAbilities: [],
      customItems: [],
      customEquipment: [],
      customAssets: [],
      customRelations: [],
      includeStarterGear: true,
      initialMoney: resolveWorldDefaultMoney(world),
      initialCredits: 0,
      initialCurrencies: seedInitialCurrenciesForWorld(world, null),
      companions: buildDefaultCompanionsState(world.id, false, defaultChapterNum),
      crossWorldEnabled: true,
      autoSendOpening: true,
      detailLimit: 3,
    };
  }

  function normalizeDraft(raw) {
    const base = createDefaultDraft();
    if (!raw || typeof raw !== 'object') return base;
    const world = getWorldById(raw.worldId || base.worldId);
    const chapters = getWorldChapters(world);
    const playMode = raw.playMode === 'free' ? 'free' : 'mainline';
    const validChapterNums = chapters.map(c => c.num);
    const defaultCh = resolveDefaultChapterNum(world);
    const reqChapter = clampInt(raw.chapterNum, 1, 999, defaultCh);
    const chapterNum = validChapterNums.includes(reqChapter) ? reqChapter : defaultCh;

    const validProtagModes = PROTAGONIST_MODES.map(m => m.value);
    const legacyMode = validProtagModes.includes(raw.protagonistMode) ? raw.protagonistMode : base.protagonistMode;
    const hasExplicitIdentityMode = raw.identityMode === 'self' || raw.identityMode === 'custom' || raw.identityMode === 'canon';
    const identityMode = normalizeIdentityMode(hasExplicitIdentityMode ? raw.identityMode : '', legacyMode);

    const protags = getWorldProtagonists(world);
    const fallbackProtag = protags.find(p => p.isCanon) || protags[0] || null;
    const playedProtagonistId = protags.some(p => p.id === raw.playedProtagonistId)
      ? raw.playedProtagonistId
      : (fallbackProtag ? fallbackProtag.id : '');

    // Build per-protagonist dispositions (auto-migrating legacy protagonistMode when absent).
    const protagonistDispositions = { ...base.protagonistDispositions };
    if (raw.protagonistDispositions && typeof raw.protagonistDispositions === 'object') {
      Object.entries(raw.protagonistDispositions).forEach(([cid, disp]) => {
        if (disp === 'keep' || disp === 'replace' || disp === 'exclude') {
          protagonistDispositions[cid] = disp;
        }
      });
    } else if (validProtagModes.includes(raw.protagonistMode) && raw.protagonistMode !== '扮演原著主角') {
      const mapped = raw.protagonistMode === '不存在'
        ? 'exclude'
        : (raw.protagonistMode === '存在且不顶替' ? 'keep' : 'replace');
      getCanonProtagonistsForDisposition(world).forEach(p => {
        const cid = p.charId || p.id;
        if (cid) protagonistDispositions[cid] = mapped;
      });
    }

    const validAllCharIds = new Set(getAllCharacters().map(c => c.id));
    const excludedNpcIds = Array.isArray(raw.excludedNpcIds)
      ? [...new Set(raw.excludedNpcIds.map(v => safeText(v).trim()).filter(id => id && validAllCharIds.has(id)))]
      : [];
    const worldlineTransitionStyle = normalizeTransitionStyle(raw.worldlineTransitionStyle);

    const partialForExcl = {
      worldId: world.id,
      identityMode,
      playedProtagonistId,
      protagonistDispositions,
      excludedNpcIds,
    };
    const excludedSet = getExcludedCharIdSet(partialForExcl, world);

    const rawCompanions = raw.companions && typeof raw.companions === 'object' ? raw.companions : {};
    const isFreeMode = playMode === 'free';
    const companions = {};
    const allCharsNorm = getAllCharacters();
    allCharsNorm.forEach((ch, idx) => {
      const saved = rawCompanions[ch.id];
      const unavailableNow = !isFreeMode && !isCharAvailableAtChapter(ch, chapterNum, false);
      const excludedNow = excludedSet.has(ch.id);
      const eligible = ch.worldId === world.id && isCharAvailableAtChapter(ch, chapterNum, isFreeMode) && !excludedNow;
      const resolvedPres = resolveDefaultPresenceForChapter(ch, chapterNum, isFreeMode);
      const defaultPres = eligible && (
        resolvedPres !== undefined
          ? Boolean(resolvedPres)
          : (idx === 0)
      );
      const unlockedForms = getUnlockedFormsForChapter(ch, chapterNum, isFreeMode);
      const candidateForm = resolveCanonicalFormName(ch, saved?.form || ch.defaultForm);
      const safeForm = unlockedForms.length && !unlockedForms.includes(candidateForm)
        ? unlockedForms[0]
        : candidateForm;
      const effDefaults = resolveEffectiveDefaultAffinity(ch, identityMode);
      const savedHasAff = saved && typeof saved === 'object' && saved.affection !== undefined && saved.affection !== null && saved.affection !== '';
      const savedHasTrust = saved && typeof saved === 'object' && saved.trust !== undefined && saved.trust !== null && saved.trust !== '';
      const rawSavedAff = savedHasAff ? clampInt(saved.affection, -100, 100, effDefaults.affection) : effDefaults.affection;
      const rawSavedTrust = savedHasTrust ? clampInt(saved.trust, 0, 100, effDefaults.trust) : effDefaults.trust;
      const isLegacyUncustomizedSelfAff = identityMode !== 'canon'
        && !saved?.affectionCustomized
        && rawSavedAff === ch.initialAffection
        && ch.initialAffection > SELF_MODE_MAX_DEFAULT_AFFECTION;
      const isLegacyUncustomizedSelfTrust = identityMode !== 'canon'
        && !saved?.trustCustomized
        && rawSavedTrust === ch.initialTrust
        && ch.initialTrust > SELF_MODE_MAX_DEFAULT_TRUST;
      const finalAff = isLegacyUncustomizedSelfAff ? effDefaults.affection : rawSavedAff;
      const finalTrust = isLegacyUncustomizedSelfTrust ? effDefaults.trust : rawSavedTrust;
      const affCustomized = Boolean(
        saved?.affectionCustomized
        || (savedHasAff && !isLegacyUncustomizedSelfAff && finalAff !== effDefaults.affection && finalAff !== ch.initialAffection),
      );
      const trustCustomized = Boolean(
        saved?.trustCustomized
        || (savedHasTrust && !isLegacyUncustomizedSelfTrust && finalTrust !== effDefaults.trust && finalTrust !== ch.initialTrust),
      );
      companions[ch.id] = {
        present: (unavailableNow || excludedNow) ? false : (saved && typeof saved === 'object' ? Boolean(saved.present) : defaultPres),
        form: safeForm,
        affection: finalAff,
        trust: finalTrust,
        affectionCustomized: affCustomized,
        trustCustomized: trustCustomized,
        ...(saved?.presentCustomized && !unavailableNow && !excludedNow ? { presentCustomized: true } : {}),
        ...(saved?.autoDefaultedCh2 && !unavailableNow && !excludedNow ? { autoDefaultedCh2: true } : {}),
        ...(saved?.formCustomized ? { formCustomized: true } : {}),
      };
    });
    enforceExclusiveGenderCounterparts(companions, allCharsNorm);

    const initialMoney = clampInt(
      raw.initialMoney !== undefined ? raw.initialMoney : resolveWorldDefaultMoney(world),
      0,
      999999999,
      resolveWorldDefaultMoney(world),
    );
    const initialCredits = ecoNormalizeCredit(raw.initialCredits ?? 0, 4);
    const initialCurrencies = seedInitialCurrenciesForWorld(world, raw.initialCurrencies);
    const rawVisualUrlCheck = normalizeCustomImageUrl(raw.playerVisualUrl);
    const playerVisualUrl = rawVisualUrlCheck.ok ? rawVisualUrlCheck.url : '';
    const playerVisualLocalId = isSafeVisualKey(raw.playerVisualLocalId) ? safeText(raw.playerVisualLocalId).trim() : '';

    const normalized = {
      worldId: world.id,
      playMode,
      chapterNum,
      location: safeText(raw.location).trim(),
      startTime: safeText(raw.startTime).trim(),
      identityMode,
      protagonistMode: legacyMode,
      protagonistDispositions,
      worldlineTransitionStyle,
      mtCleanPrequel: isMtCleanPrequelEligible(world.id, chapterNum, identityMode === 'canon') && Boolean(raw.mtCleanPrequel),
      excludedNpcIds,
      playedProtagonistId,
      keyEventBearer: safeText(raw.keyEventBearer || base.keyEventBearer).trim(),
      playerName: safeText(raw.playerName !== undefined ? raw.playerName : base.playerName),
      gender: safeText(raw.gender || base.gender).trim(),
      age: clampInt(raw.age, 0, 9999, base.age),
      raceOrigin: safeText(raw.raceOrigin).trim(),
      faction: safeText(raw.faction).trim(),
      identityOrigin: safeText(raw.identityOrigin).trim(),
      speechStyle: safeText(raw.speechStyle).trim(),
      personality: safeText(raw.personality).trim(),
      appearance: safeText(raw.appearance).trim(),
      outfitTop: safeText(raw.outfitTop).trim(),
      outfitBottom: safeText(raw.outfitBottom).trim(),
      outfitAccessory: safeText(raw.outfitAccessory).trim(),
      outfitOther: safeText(raw.outfitOther).trim(),
      playerVisualUrl,
      playerVisualLocalId,
      goal: safeText(raw.goal).trim(),
      summary: safeText(raw.summary).trim(),
      customOpeningScenario: safeText(raw.customOpeningScenario).trim(),
      customAbilities: normalizeCustomAbilities(raw.customAbilities, false),
      customItems: normalizeCustomItems(raw.customItems, false),
      customEquipment: normalizeCustomEquipment(raw.customEquipment, false),
      customAssets: normalizeCustomAssets(raw.customAssets, false),
      customRelations: normalizeCustomRelations(raw.customRelations, false),
      includeStarterGear: raw.includeStarterGear !== false,
      initialMoney,
      initialCredits,
      initialCurrencies,
      companions,
      crossWorldEnabled: raw.crossWorldEnabled !== false,
      autoSendOpening: raw.autoSendOpening !== false,
      detailLimit: clampInt(raw.detailLimit, 1, 8, 3),
    };
    normalized.protagonistMode = deriveLegacyProtagonistMode(normalized, world);
    return normalized;
  }

  function loadInitialDraftForCurrentChat() {
    const draftKey = getDraftStorageKey();
    return normalizeDraft(draftKey ? readStorageJson(draftKey, null) : null);
  }

  let draft = loadInitialDraftForCurrentChat();
  let lastLockedSummary = null;

  function persistDraft() {
    const draftKey = getDraftStorageKey();
    if (!draftKey) return;
    writeStorageJson(draftKey, draft);
  }

  // ---------------------------------------------------------------------------
  // 5.5 Multi-Slot Cross-Chat Preset Library & Last Opening Config Snapshot
  // ---------------------------------------------------------------------------
  function generatePresetId() {
    const rand = Math.random().toString(36).slice(2, 8);
    return `preset-${Date.now()}-${rand}`;
  }

  function readPresetStore() {
    const raw = readStorageJson(STORAGE_PRESETS_KEY, null);
    const list = Array.isArray(raw?.presets) ? raw.presets : [];
    const seen = new Set();
    const presets = [];
    list.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = safeText(item.id).trim() || `preset-migrated-${idx + 1}`;
      if (seen.has(id)) return;
      seen.add(id);
      const name = safeText(item.name).trim() || `开局预设 ${idx + 1}`;
      const normDraft = normalizeDraft(item.draft || item);
      presets.push({
        id,
        name: name.slice(0, 48),
        createdAt: safeText(item.createdAt || nowIso()),
        updatedAt: safeText(item.updatedAt || item.createdAt || nowIso()),
        draft: normDraft,
      });
    });
    let selectedPresetId = safeText(raw?.selectedPresetId).trim();
    if (selectedPresetId && !presets.some(p => p.id === selectedPresetId)) {
      selectedPresetId = presets[0]?.id || '';
    }
    return {
      schemaVersion: 1,
      selectedPresetId,
      presets,
    };
  }

  function writePresetStore(store) {
    const payload = {
      schemaVersion: 1,
      selectedPresetId: safeText(store?.selectedPresetId).trim(),
      presets: Array.isArray(store?.presets) ? store.presets : [],
    };
    writeStorageJson(STORAGE_PRESETS_KEY, payload);
    return payload;
  }

  function formatPresetOptionLabel(preset) {
    const d = preset?.draft || {};
    const w = getWorldById(d.worldId);
    const worldName = safeText(w?.name || d.worldId || '未知世界');
    const ch = resolveDefaultChapterObj(w, d.chapterNum);
    const modePart = d.playMode === 'free'
      ? '自由模式'
      : safeText(ch?.title || `第 ${d.chapterNum || 1} 章`);
    return `${safeText(preset?.name || '未命名预设')} · ${worldName} · ${modePart}`;
  }

  function listPresets() {
    return cloneJson(readPresetStore());
  }

  const PRESET_NAME_MAX_LEN = 48;

  function normalizePresetNameKey(name) {
    return safeText(name).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function findPresetByName(store, name, excludeId = '') {
    const targetKey = normalizePresetNameKey(name);
    if (!targetKey) return null;
    const list = Array.isArray(store?.presets)
      ? store.presets
      : (Array.isArray(store) ? store : []);
    const skipId = safeText(excludeId).trim();
    return list.find(p => p && (!skipId || p.id !== skipId) && normalizePresetNameKey(p.name) === targetKey) || null;
  }

  function makeUniquePresetName(rawName, usedNameKeys, maxLen = PRESET_NAME_MAX_LEN) {
    const cap = clampInt(maxLen, 8, 200, PRESET_NAME_MAX_LEN);
    const keySet = new Set();
    if (usedNameKeys instanceof Set) {
      usedNameKeys.forEach(k => {
        const norm = normalizePresetNameKey(k);
        if (norm) keySet.add(norm);
      });
    } else if (Array.isArray(usedNameKeys)) {
      usedNameKeys.forEach(k => {
        const norm = normalizePresetNameKey(typeof k === 'object' && k ? k.name : k);
        if (norm) keySet.add(norm);
      });
    } else if (usedNameKeys && Array.isArray(usedNameKeys.presets)) {
      usedNameKeys.presets.forEach(p => {
        const norm = normalizePresetNameKey(p?.name);
        if (norm) keySet.add(norm);
      });
    }
    const baseClean = safeText(rawName).trim().replace(/\s+/g, ' ') || '开局预设';
    const base = baseClean.slice(0, cap).trim() || '开局预设';
    if (!keySet.has(normalizePresetNameKey(base))) {
      return base;
    }
    for (let n = 2; n <= 9999; n++) {
      const suffix = ` (${n})`;
      const maxBaseLen = Math.max(1, cap - suffix.length);
      const trimmedBase = base.slice(0, maxBaseLen).trimEnd() || base.slice(0, maxBaseLen);
      const candidate = `${trimmedBase}${suffix}`;
      if (!keySet.has(normalizePresetNameKey(candidate))) {
        return candidate;
      }
    }
    return `${base.slice(0, Math.max(1, cap - 5))} (${Date.now() % 1000})`.slice(0, cap);
  }

  function savePreset(name, sourceDraft = draft, options = {}) {
    const cleanName = safeText(name).trim().replace(/\s+/g, ' ').slice(0, PRESET_NAME_MAX_LEN);
    if (!cleanName) return { ok: false, reason: '预设名称不能为空' };
    const store = readPresetStore();
    const existing = findPresetByName(store, cleanName);
    const allowOverwrite = Boolean(options && options.allowOverwrite);
    const stamp = nowIso();
    if (existing) {
      if (!allowOverwrite) {
        return {
          ok: false,
          code: 'DUPLICATE_NAME',
          existingPresetId: existing.id,
          existingPresetName: existing.name,
          reason: `已存在同名预设「${existing.name}」，请覆盖原预设或换一个名称`,
        };
      }
      const idx = store.presets.findIndex(p => p.id === existing.id);
      store.presets[idx] = {
        ...store.presets[idx],
        name: cleanName,
        updatedAt: stamp,
        draft: normalizeDraft(sourceDraft || draft),
      };
      store.selectedPresetId = store.presets[idx].id;
      writePresetStore(store);
      return {
        ok: true,
        overwritten: true,
        preset: cloneJson(store.presets[idx]),
        store: cloneJson(store),
      };
    }
    const preset = {
      id: generatePresetId(),
      name: cleanName,
      createdAt: stamp,
      updatedAt: stamp,
      draft: normalizeDraft(sourceDraft || draft),
    };
    store.presets.push(preset);
    store.selectedPresetId = preset.id;
    writePresetStore(store);
    return { ok: true, overwritten: false, preset: cloneJson(preset), store: cloneJson(store) };
  }

  function overwritePreset(presetId = '', sourceDraft = draft) {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要覆盖的预设' };
    store.presets[idx] = {
      ...store.presets[idx],
      updatedAt: nowIso(),
      draft: normalizeDraft(sourceDraft || draft),
    };
    store.selectedPresetId = store.presets[idx].id;
    writePresetStore(store);
    return { ok: true, preset: cloneJson(store.presets[idx]), store: cloneJson(store) };
  }

  function renamePreset(presetId = '', newName = '') {
    const cleanName = safeText(newName).trim().replace(/\s+/g, ' ').slice(0, PRESET_NAME_MAX_LEN);
    if (!cleanName) return { ok: false, reason: '新的预设名称不能为空' };
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要重命名的预设' };
    const conflict = findPresetByName(store, cleanName, targetId);
    if (conflict) {
      return {
        ok: false,
        code: 'DUPLICATE_NAME',
        existingPresetId: conflict.id,
        existingPresetName: conflict.name,
        reason: `已存在同名预设「${conflict.name}」，请换一个名称`,
      };
    }
    store.presets[idx] = {
      ...store.presets[idx],
      name: cleanName,
      updatedAt: nowIso(),
    };
    writePresetStore(store);
    return { ok: true, preset: cloneJson(store.presets[idx]), store: cloneJson(store) };
  }

  function deletePreset(presetId = '') {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const idx = store.presets.findIndex(p => p.id === targetId);
    if (idx < 0) return { ok: false, reason: '未找到要删除的预设' };
    store.presets.splice(idx, 1);
    if (store.selectedPresetId === targetId) {
      store.selectedPresetId = store.presets[0]?.id || '';
    }
    writePresetStore(store);
    return { ok: true, deletedId: targetId, store: cloneJson(store) };
  }

  function applyPreset(presetId = '') {
    const store = readPresetStore();
    const targetId = safeText(presetId).trim() || store.selectedPresetId;
    const found = store.presets.find(p => p.id === targetId);
    if (!found) return { ok: false, reason: '未找到指定的预设' };
    store.selectedPresetId = found.id;
    writePresetStore(store);
    draft = normalizeDraft(found.draft);
    persistDraft();
    if (draft.playerVisualLocalId) {
      hydrateLocalVisualBlobUrl(draft.playerVisualLocalId).then(objUrl => {
        if (objUrl && !destroyed && activeMount && !isOpeningLocked()) renderLobby();
      });
    }
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true, preset: cloneJson(found), draft: cloneJson(draft) };
  }

  function readLastConfigSnapshot() {
    const saved = readStorageJson(STORAGE_LAST_CONFIG_KEY, null);
    if (!saved || typeof saved !== 'object') return null;
    if (saved.draft && typeof saved.draft === 'object') return saved;
    if (saved.worldId || saved.playMode || saved.chapterNum) return saved;
    return null;
  }

  function hasLastConfigSnapshot() {
    return Boolean(readLastConfigSnapshot());
  }

  function applyLastConfig() {
    const saved = readLastConfigSnapshot();
    if (!saved) return { ok: false, reason: '暂无上次开局记录可套用' };
    const source = (saved.draft && typeof saved.draft === 'object')
      ? saved.draft
      : {
        worldId: saved.worldId,
        playMode: saved.playMode,
        chapterNum: saved.chapterNum,
        protagonistMode: saved.protagonistMode,
        playedProtagonistId: saved.playedProtagonistId,
        mtCleanPrequel: Boolean(saved.mtCleanPrequel),
        crossWorldEnabled: saved.crossWorldEnabled,
        autoSendOpening: saved.autoSendOpening,
        detailLimit: saved.detailLimit,
        companions: saved.companions,
      };
    draft = normalizeDraft(source);
    persistDraft();
    if (draft.playerVisualLocalId) {
      hydrateLocalVisualBlobUrl(draft.playerVisualLocalId).then(objUrl => {
        if (objUrl && !destroyed && activeMount && !isOpeningLocked()) renderLobby();
      });
    }
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return { ok: true, draft: cloneJson(draft) };
  }

  function exportPresets(mode = 'all', presetId = '') {
    const store = readPresetStore();
    const stamp = nowIso();
    const meta = getRegistryMeta();
    let exportedList = [];
    if (mode === 'current') {
      const targetId = safeText(presetId).trim() || store.selectedPresetId;
      const found = store.presets.find(p => p.id === targetId);
      if (found) {
        exportedList = [cloneJson(found)];
      } else {
        const w = getWorldById(draft.worldId);
        exportedList = [{
          id: generatePresetId(),
          name: `${safeText(draft.playerName).trim() || '当前开局'} · ${safeText(w?.name || draft.worldId)}`,
          createdAt: stamp,
          updatedAt: stamp,
          draft: normalizeDraft(draft),
        }];
      }
    } else {
      exportedList = store.presets.length
        ? cloneJson(store.presets)
        : [{
          id: generatePresetId(),
          name: `${safeText(draft.playerName).trim() || '当前开局'}`,
          createdAt: stamp,
          updatedAt: stamp,
          draft: normalizeDraft(draft),
        }];
    }
    const payload = {
      format: 'kinder-surprise-opening-presets',
      schemaVersion: 1,
      appVersion: meta.version,
      exportedAt: stamp,
      presets: exportedList,
    };
    const dateTag = stamp.slice(0, 10) || 'backup';
    const filename = mode === 'current'
      ? `kinder-surprise-preset-${dateTag}.ks-opening-preset.json`
      : `kinder-surprise-presets-all-${dateTag}.ks-opening-preset.json`;
    return {
      ok: true,
      filename,
      payload,
      json: JSON.stringify(payload, null, 2),
    };
  }

  function importPresets(rawInput) {
    let parsed = rawInput;
    if (typeof rawInput === 'string') {
      try {
        parsed = JSON.parse(rawInput);
      } catch {
        return { ok: false, reason: '预设文件不是合法的 JSON 格式' };
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, reason: '预设文件内容为空或格式无效' };
    }

    let incomingItems = [];
    if (Array.isArray(parsed)) {
      incomingItems = parsed;
    } else if (Array.isArray(parsed.presets)) {
      incomingItems = parsed.presets;
    } else if (parsed.draft && typeof parsed.draft === 'object') {
      incomingItems = [parsed];
    } else if (parsed.worldId || parsed.playerName || parsed.playMode) {
      incomingItems = [{ name: parsed.name || '导入的开局预设', draft: parsed }];
    } else {
      return { ok: false, reason: '未在文件中找到可导入的开局预设条目' };
    }

    const store = readPresetStore();
    const existingIds = new Set(store.presets.map(p => p.id));
    const usedNameKeys = new Set(store.presets.map(p => normalizePresetNameKey(p.name)).filter(Boolean));
    const imported = [];
    const renamedNames = [];
    let renamedCount = 0;
    const stamp = nowIso();

    incomingItems.slice(0, 50).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const rawDraft = (item.draft && typeof item.draft === 'object') ? item.draft : item;
      const cleanDraft = normalizeDraft(rawDraft);
      const rawName = (safeText(item.name).trim().replace(/\s+/g, ' ') || `导入预设 ${idx + 1}`).slice(0, PRESET_NAME_MAX_LEN);
      const finalName = makeUniquePresetName(rawName, usedNameKeys, PRESET_NAME_MAX_LEN);
      usedNameKeys.add(normalizePresetNameKey(finalName));
      if (finalName !== rawName) {
        renamedCount += 1;
        renamedNames.push({ from: rawName, to: finalName });
      }
      let nextId = safeText(item.id).trim();
      if (!nextId || existingIds.has(nextId)) {
        nextId = generatePresetId();
      }
      existingIds.add(nextId);
      const entry = {
        id: nextId,
        name: finalName,
        createdAt: safeText(item.createdAt || stamp),
        updatedAt: stamp,
        draft: cleanDraft,
      };
      store.presets.push(entry);
      imported.push(entry);
    });

    if (!imported.length) {
      return { ok: false, reason: '文件中没有有效的开局预设条目' };
    }

    store.selectedPresetId = imported[0].id;
    writePresetStore(store);
    // H-06: Auto-load first imported preset into draft when requested so dropdown never desyncs.
    if (rawInput && typeof rawInput === 'object' && rawInput.__autoApply === false) {
      // Explicit caller opt-out
    } else if (imported.length === 1) {
      draft = normalizeDraft(imported[0].draft);
      persistDraft();
    }
    if (!destroyed && activeMount && !isOpeningLocked()) {
      renderLobby();
    }
    return {
      ok: true,
      importedCount: imported.length,
      renamedCount,
      renamedNames: cloneJson(renamedNames),
      presets: cloneJson(imported),
      store: cloneJson(store),
      message: renamedCount > 0
        ? `仅导入开局预设，不影响剧情进度（其中 ${renamedCount} 项因重名已自动顺延后缀）`
        : '仅导入开局预设，不影响剧情进度',
    };
  }

  function triggerJsonDownload(filename, jsonText) {
    if (!DOC || !HOST) return false;
    try {
      const BlobCtor = HOST.Blob || globalThis.Blob;
      const UrlApi = HOST.URL || globalThis.URL;
      if (typeof BlobCtor !== 'function' || typeof UrlApi?.createObjectURL !== 'function') return false;
      const blob = new BlobCtor([jsonText], { type: 'application/json;charset=utf-8' });
      const url = UrlApi.createObjectURL(blob);
      const anchor = DOC.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      const parent = DOC.body || DOC.documentElement;
      if (parent && typeof parent.appendChild === 'function') parent.appendChild(anchor);
      if (typeof anchor.click === 'function') anchor.click();
      scheduleTimer(() => {
        removeNode(anchor);
        try {
          UrlApi.revokeObjectURL(url);
        } catch {}
      }, 1000);
      return true;
    } catch {
      return false;
    }
  }

  async function copyTextToClipboard(text) {
    const content = safeText(text);
    if (!content) return false;
    try {
      if (HOST?.navigator?.clipboard && typeof HOST.navigator.clipboard.writeText === 'function') {
        await HOST.navigator.clipboard.writeText(content);
        return true;
      }
    } catch {}
    try {
      if (typeof navigator !== 'undefined' && navigator?.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(content);
        return true;
      }
    } catch {}
    try {
      if (DOC && typeof DOC.createElement === 'function' && typeof DOC.execCommand === 'function') {
        const tmp = DOC.createElement('textarea');
        tmp.value = content;
        tmp.setAttribute('readonly', 'readonly');
        if (tmp.style) {
          tmp.style.position = 'fixed';
          tmp.style.top = '0';
          tmp.style.left = '-9999px';
          tmp.style.bottom = 'auto';
          tmp.style.height = '1vh';
        }
        (DOC.body || DOC.documentElement)?.appendChild(tmp);
        tmp.select?.();
        const ok = Boolean(DOC.execCommand('copy'));
        removeNode(tmp);
        return ok;
      }
    } catch {}
    return false;
  }

  // ---------------------------------------------------------------------------
  // 5.6 Natural Spoiler-Free Opening Prompt Builder
  // ---------------------------------------------------------------------------
  function buildOpeningPromptText(inputDraft = draft, finalStatData = null) {
    const d = normalizeDraft(inputDraft || draft);
    const stat = (finalStatData && typeof finalStatData === 'object') ? finalStatData : null;
    const world = getWorldById(stat?.世界?.作品ID || d.worldId);
    const chapterNum = clampInt(stat?.世界?.章节号 ?? d.chapterNum, 1, 999, resolveDefaultChapterNum(world));
    const chapter = resolveDefaultChapterObj(world, chapterNum);
    const isFreeMode = stat ? Boolean(stat?.控制?.自由模式) : (d.playMode === 'free');
    const worldName = safeText(stat?.世界?.大版本 || world?.name || d.worldId);
    const locationName = safeText(
      stat?.世界?.地点?.显示名
      || stat?.身份?.所在地点
      || safeText(d.location).trim()
      || chapter?.defaultLocation?.name
      || world?.defaultLocation?.name
      || '初始地点',
    ).trim();
    const startTime = safeText(
      stat?.世界?.时间点
      || safeText(d.startTime).trim()
      || chapter?.defaultTime
      || world?.defaultTime
      || '',
    ).trim();
    const playerName = safeText(stat?.身份?.姓名 || d.playerName || getHostUserName()).trim() || '旅人';
    const gender = safeText(stat?.身份?.性别与代词 || d.gender).trim();
    const age = stat?.身份?.年龄或外观年龄 ?? d.age;
    const raceOrigin = safeText(stat?.身份?.种族或出身 || d.raceOrigin).trim();
    const faction = safeText(stat?.身份?.阵营 || d.faction).trim();
    const identityOrigin = safeText(
      stat?.身份?.身份来历
      || d.identityOrigin
      || (isFreeMode ? '跨界旅人' : '原作世界本地人'),
    ).trim();
    const speechStyle = safeText(stat?.身份?.语言口音与称呼偏好 || d.speechStyle).trim();
    const personality = safeText(stat?.身份?.性格 || d.personality).trim();
    const goal = safeText(stat?.身份?.当前目标 || d.goal).trim()
      || (isFreeMode ? '跨界自由探索并结识各方伙伴' : `在${locationName}展开调查与历练`);
    const appObj = stat?.身份?.外观与衣着 || {
      外貌: d.appearance,
      上装: d.outfitTop,
      下装: d.outfitBottom,
      饰品: d.outfitAccessory,
      其他: d.outfitOther,
    };
    const appearanceParts = [
      safeText(appObj.外貌).trim(),
      safeText(appObj.上装).trim() ? `上装为${safeText(appObj.上装).trim()}` : '',
      safeText(appObj.下装).trim() ? `下装为${safeText(appObj.下装).trim()}` : '',
      safeText(appObj.饰品).trim() ? `佩戴${safeText(appObj.饰品).trim()}` : '',
      safeText(appObj.其他).trim(),
    ].filter(Boolean);

    const isCanonPlay = stat
      ? Boolean(stat?.世界线?.是否是原著主角)
      : (normalizeIdentityMode(d.identityMode, d.protagonistMode) === 'canon');
    const protags = getWorldProtagonists(world);
    const playedProtag = isCanonPlay
      ? (protags.find(p => p.id === (stat?.世界线?.扮演原著主角ID || d.playedProtagonistId)) || null)
      : null;
    const playedCharId = playedProtag && !playedProtag.isCustom ? (playedProtag.charId || playedProtag.id) : '';
    const excludedSet = new Set(
      Array.isArray(stat?.世界线?.排除角色ID列表)
        ? stat.世界线.排除角色ID列表
        : getExcludedCharIds(d),
    );
    const transitionStyle = normalizeTransitionStyle(
      stat?.世界线?.排除后主线交接策略 || d.worldlineTransitionStyle,
    );

    const visibleChars = getCharactersForView(world.id, isFreeMode, playedCharId, chapterNum)
      .filter(ch => !excludedSet.has(ch.id));
    const visibleCharMap = new Map(visibleChars.map(c => [c.id, c]));

    let presentCompanionLabels = [];
    if (stat?.角色状态 && typeof stat.角色状态 === 'object') {
      presentCompanionLabels = Object.entries(stat.角色状态)
        .filter(([roleId, r]) => r && r.当前在场 && !excludedSet.has(roleId))
        .map(([roleId, r]) => formatLockedRoleLabel(roleId, r, isFreeMode, false, chapterNum))
        .filter(Boolean);
    } else {
      presentCompanionLabels = visibleChars
        .filter(ch => Boolean(d.companions[ch.id]?.present))
        .map(ch => resolveOpeningCharPresentation(ch, isFreeMode, chapterNum).openingName)
        .filter(Boolean);
    }

    const abilities = normalizeCustomAbilities(d.customAbilities, false).filter(a => a.name);
    const items = normalizeCustomItems(d.customItems, false).filter(i => i.name);
    const customEquip = normalizeCustomEquipment(d.customEquipment, false).filter(e => e.name);
    const customAssets = normalizeCustomAssets(d.customAssets, false).filter(a => a.name);
    const relations = normalizeCustomRelations(d.customRelations, false)
      .filter(rel => {
        if (rel.mode === 'character' && rel.charId) {
          if (excludedSet.has(rel.charId) || rel.charId === playedCharId) return false;
          const ch = visibleCharMap.get(rel.charId);
          return Boolean(ch);
        }
        return Boolean(rel.target);
      })
      .map(rel => {
        if (rel.mode === 'character' && rel.charId) {
          const ch = visibleCharMap.get(rel.charId);
          const pres = ch ? resolveOpeningCharPresentation(ch, isFreeMode, chapterNum) : null;
          return { target: pres?.openingName || rel.target || rel.charId, desc: rel.desc };
        }
        return { target: rel.target, desc: rel.desc };
      });
    const customScenario = safeText(d.customOpeningScenario).trim();

    const lines = [];
    const stageDesc = isFreeMode
      ? `《${worldName}》（自由漫游）`
      : `《${worldName}》· ${safeText(chapter?.title || `第 ${chapterNum} 章`)}`;
    lines.push(`请开启本次冒险的序幕：`);
    lines.push(`- 舞台与开局：${stageDesc}${startTime ? `，时间：${startTime}` : ''}，起始地点：${locationName}。`);

    const identityBits = [`姓名：${playerName}`];
    if (gender && gender !== '未指定' && gender !== '未设定' && gender !== '未知') {
      identityBits.push(`性别与代词：${gender}`);
    }
    if (Number.isFinite(Number(age)) && Number(age) > 0) {
      identityBits.push(`年龄：${Math.trunc(Number(age))} 岁`);
    }
    if (identityOrigin) identityBits.push(`来历：${identityOrigin}`);
    if (raceOrigin) identityBits.push(`出身：${raceOrigin}`);
    if (faction) identityBits.push(`阵营：${faction}`);
    lines.push(`- 主角身份：${identityBits.join('，')}。`);

    if (speechStyle) {
      lines.push(`- 语言口音与称呼偏好：${speechStyle}。`);
    }
    if (personality) {
      lines.push(`- 性格特征：${personality}。`);
    }
    if (appearanceParts.length) {
      lines.push(`- 外观与衣着：${appearanceParts.join('，')}。`);
    }
    if (goal) {
      lines.push(`- 当前目标：${goal}。`);
    }

    const currency = getWorldCurrency(world);
    const resolvedMoney = stat?.持有?.金钱 !== undefined
      ? clampInt(stat.持有.金钱, 0, 999999999, resolveWorldDefaultMoney(world))
      : clampInt(d.initialMoney, 0, 999999999, resolveWorldDefaultMoney(world));
    const defaultMoney = resolveWorldDefaultMoney(world);
    if (resolvedMoney !== defaultMoney) {
      lines.push(`- 初始资金：${resolvedMoney === 0 ? `身无分文（0 ${currency.primaryName}）` : `${fmtGroupedInt(resolvedMoney)} ${currency.primaryName}`}。`);
    }

    // Two-step protagonist positioning & per-protagonist dispositions
    const canonForDisp = getCanonProtagonistsForDisposition(world);
    const dispNotes = [];
    if (isCanonPlay) {
      dispNotes.push(`由我直接扮演${playedProtag?.defaultName || playerName}本人展开故事`);
    }
    canonForDisp.forEach(p => {
      const cid = p.charId || p.id;
      if (isCanonPlay && cid === playedCharId) return;
      if (excludedSet.has(cid)) return;
      const disp = d.protagonistDispositions?.[cid] || 'keep';
      const label = p.defaultName || p.name;
      if (disp === 'exclude') {
        dispNotes.push(`${label}在本存档世界线中自始不存在`);
      } else if (disp === 'keep') {
        dispNotes.push(`${label}照常存在并独立行动，与我自然交汇`);
      } else {
        dispNotes.push(`${label}的核心主角位由我顶替，本存档不安排其出场`);
      }
    });
    if (dispNotes.length) {
      lines.push(`- 主角定位：${dispNotes.join('；')}。`);
    }

    if (excludedSet.size > 0) {
      const excludedNames = [...excludedSet].map(cid => {
        const ch = getAllCharacters().find(c => c.id === cid);
        return ch ? resolveOpeningCharPresentation(ch, isFreeMode, chapterNum).openingName : cid;
      });
      const styleNote = transitionStyle === '自由蝴蝶效应'
        ? '不强行补位，由世界既有势力与我的行动自然推演蝴蝶效应'
        : '其原有核心剧情位由我或未剔除的其余角色自然承接，保证主线推进顺畅';
      lines.push(`- 世界线剔除与交接：${excludedNames.join('、')}在本存档中不存在、不登场、不提及（${transitionStyle}：${styleNote}）。`);
    }

    const mtCleanPrequelActive = stat
      ? Boolean(stat?.世界线?.无职前情洁净)
      : isMtCleanPrequelActive(d, world.id, chapterNum, isCanonPlay);
    if (mtCleanPrequelActive) {
      lines.push('- 世界线背景：本世界线第 3 章末归乡夜，艾莉丝仅因实力落差留信前往剑之圣地苦修，与鲁迪乌斯并未发生亲密越界关系。');
    }

    lines.push(
      presentCompanionLabels.length
        ? `- 初始同行伙伴：${presentCompanionLabels.join('、')}（开局即在场同行）。`
        : `- 初始同行伙伴：暂独自启程。`,
    );

    if (abilities.length) {
      const abText = abilities.map(a => (a.desc ? `${a.name}（${a.desc}）` : a.name)).join('；');
      lines.push(`- 自定义初始能力：${abText}。`);
    }
    if (customEquip.length) {
      const eqText = customEquip
        .map(eq => `${eq.name}（${eq.slot}·${eq.quality}${eq.equipped === false ? '·未装备' : ''}${eq.description ? `：${eq.description}` : ''}）`)
        .join('；');
      lines.push(`- 初始配置装备：${eqText}。`);
    }
    if (items.length) {
      const itemText = items
        .map(it => `${it.name}${it.qty > 1 ? ` ×${it.qty}` : ''}${it.desc ? `（${it.desc}）` : ''}`)
        .join('；');
      lines.push(`- 自定义随身物品：${itemText}。`);
    }
    if (customAssets.length) {
      const assetText = customAssets
        .map(a => `${a.name}（${a.category || a.type}·${a.status}${a.location ? `·${a.location}` : ''}${a.periodicIncome > 0 ? `·每${a.periodDays}天+${a.periodicIncome}${currency.primaryName}` : ''}）`)
        .join('；');
      lines.push(`- 初始名下资产：${assetText}。`);
    }
    if (relations.length) {
      const relText = relations
        .map(rel => (rel.desc ? `${rel.target}（${rel.desc}）` : rel.target))
        .join('；');
      lines.push(`- 初始人际关系：${relText}。`);
    }
    if (customScenario) {
      const terminatedScenario = /[。！？.!?…」』]$/.test(customScenario)
        ? customScenario
        : `${customScenario}。`;
      lines.push(`- 开场情景要求：${terminatedScenario}`);
    }

    lines.push(`请从「${locationName}」自然切入正文，贴合当前世界氛围与在场角色性格展开第一幕互动，并按当前章节进度自然铺陈，不要提前透露后续未发生的转折。`);
    return lines.join('\n');
  }

  // ---------------------------------------------------------------------------
  // 5.7 Read-Only Host Dependency Self-Check (ZERO host settings mutation!)
  // ---------------------------------------------------------------------------
  function checkHostDependencies() {
    const checks = [];

    // 1. Tavern Helper script running
    checks.push({
      id: 'tavern-helper',
      index: 1,
      label: '酒馆助手已运行',
      ok: true,
      detail: '开局引导与界面脚本已正常加载。',
      hint: '',
    });

    // 2. MVU plugin readiness
    const mvuReady = Boolean(HOST?.Mvu || globalThis.Mvu);
    checks.push({
      id: 'mvu',
      index: 2,
      label: '变量存档引擎就绪',
      ok: mvuReady,
      detail: mvuReady ? '已检测到角色卡变量引擎（MVU），可正常记录剧情进度。' : '尚未检测到变量存档引擎（MVU）。',
      hint: mvuReady ? '' : '请确认已安装并启用 MagVarUpdate（MVU）扩展，或稍等几秒加载完成后再锁定开局。',
    });

    // 3. Prompt Template & Character Worldbook binding (read-only)
    const worlds = getWorldList();
    const expectedWb = getRegistryMeta().worldbookName || 'KinderSurprise';
    const ctx = liveContext();
    const charList = Array.isArray(ctx?.characters) ? ctx.characters : null;
    const activeChar = (charList && ctx?.characterId !== undefined && ctx?.characterId !== null)
      ? charList[ctx.characterId]
      : null;

    let wbBound = Boolean(REGISTRY?.meta?.worldbookName && worlds.length > 0);
    let wbNameFound = '';
    const getWbNamesFn = typeof getCharWorldbookNames === 'function'
      ? getCharWorldbookNames
      : (typeof HOST?.TavernHelper?.getCharWorldbookNames === 'function'
        ? HOST.TavernHelper.getCharWorldbookNames
        : null);
    if (typeof getWbNamesFn === 'function') {
      try {
        const names = getWbNamesFn('current');
        wbNameFound = safeText(names?.primary).trim();
        if (wbNameFound) {
          wbBound = true;
        } else if (activeChar) {
          wbBound = false;
        }
      } catch {}
    } else if (activeChar) {
      wbNameFound = safeText(activeChar?.data?.extensions?.world || activeChar?.extensions?.world).trim();
      wbBound = Boolean(wbNameFound);
    }

    const templatePresent = Boolean(HOST?.EjsTemplate || globalThis.EjsTemplate || HOST?.STPromptTemplate);
    const liveBrowserWithChar = Boolean(activeChar && DOC?.getElementById?.('send_textarea'));
    const templateRequiredFailed = liveBrowserWithChar && !templatePresent;
    const wbAndTemplateOk = wbBound && !templateRequiredFailed;

    let wbDetail = wbNameFound
      ? `已绑定世界书「${wbNameFound}」`
      : (wbBound ? `世界书已就绪（含 ${worlds.length} 个故事世界）` : `未检测到角色主世界书「${expectedWb}」绑定`);
    if (templatePresent) {
      wbDetail += '，设定模板已就绪。';
    } else if (templateRequiredFailed) {
      wbDetail += '，尚未检测到提示词模板扩展。';
    } else {
      wbDetail += '。';
    }

    checks.push({
      id: 'worldbook-and-template',
      index: 3,
      label: '世界书与设定模板就绪',
      ok: wbAndTemplateOk,
      detail: wbDetail,
      hint: wbAndTemplateOk
        ? ''
        : '请确认 ST-Prompt-Template 扩展已启用，且当前角色卡已绑定主世界书（重新导入 PNG 角色卡即可自动绑定）。',
    });

    // 4. Local character regex read-only status (NEVER mutates host settings!)
    let regexOk = true;
    let regexDetail = '状态栏与界面渲染规则运行正常。';
    const getRegexesFn = typeof HOST?.TavernHelper?.getTavernRegexes === 'function'
      ? HOST.TavernHelper.getTavernRegexes
      : (typeof getTavernRegexes === 'function' ? getTavernRegexes : null);

    let regexCheckedViaApi = false;
    if (typeof getRegexesFn === 'function') {
      try {
        const list = getRegexesFn({ type: 'character' });
        if (Array.isArray(list) && list.length > 0) {
          regexCheckedViaApi = true;
          const enabledCount = list.filter(item => item && item.disabled !== true).length;
          regexOk = enabledCount > 0;
          regexDetail = regexOk
            ? `已启用 ${enabledCount}/${list.length} 条界面渲染规则。`
            : `检测到 ${list.length} 条界面渲染规则均未启用。`;
        }
      } catch {}
    }

    if (!regexCheckedViaApi && DOC) {
      const hasRenderedStatus = Boolean(
        DOC.querySelector?.('[data-ks-status-root], .ks-status-root, .custom-ks-status-root'),
      );
      const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
      const rawFloor0Text = safeText(floor0?.textContent || '');
      if (rawFloor0Text.includes('<StatusPlaceHolderImpl/>') && !hasRenderedStatus) {
        regexOk = false;
        regexDetail = '检测到未渲染的状态栏占位符，界面规则可能未生效。';
      } else if (hasRenderedStatus) {
        regexOk = true;
        regexDetail = '状态栏界面渲染正常。';
      }
    }

    checks.push({
      id: 'local-regex',
      index: 4,
      label: '界面渲染规则就绪',
      ok: regexOk,
      detail: regexDetail,
      hint: regexOk
        ? ''
        : '请在 SillyTavern「正则（Regex）」扩展中手动允许本角色卡的局部正则，然后刷新页面（本卡不会自动修改你的酒馆设置）。',
    });

    const passedCount = checks.filter(c => c.ok).length;
    return {
      allOk: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }

  function readCurrentMvuStatData() {
    const bridge = ensureMvuBridge();
    const attempts = [
      { type: 'message', message_id: 0 },
      { type: 'message', message_id: 'latest' },
      { type: 'chat' },
    ];
    for (const opts of attempts) {
      try {
        const res = bridge.getMvuDataSafe(opts);
        if (res && res.stat_data && typeof res.stat_data === 'object' && !res.__ksFallback) {
          return res.stat_data;
        }
      } catch {}
    }
    try {
      const fb = bridge.getMvuDataSafe({ type: 'message', message_id: 0 });
      if (fb && fb.stat_data) return fb.stat_data;
    } catch {}
    return null;
  }

  function isOpeningLocked() {
    const stat = readCurrentMvuStatData();
    if (stat?.元数据?.身份锁定 === true) return true;
    const ctx = liveContext();
    const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
    if (meta && meta[CHAT_META_CONFIG_KEY]?.locked === true) return true;
    return false;
  }

  // ---------------------------------------------------------------------------
  // 6. Zod-Valid 9-Domain Stat Data Builder (D-02, D-05, D-06, D-07, D-08, D-09, D-10)
  // ---------------------------------------------------------------------------
  function buildCompanionStatEntry(charDef, sel, contextInfo) {
    const isFreeMode = Boolean(contextInfo.isFreeMode);
    const chapterNum = clampInt(contextInfo.chapterNum, 1, 999, 1);
    const allForms = normalizeCharForms(charDef);
    const hasMultiForm = Boolean(charDef.multiForm || allForms.length > 1);
    const presentation = resolveOpeningCharPresentation(charDef, isFreeMode, chapterNum);
    const availableForms = presentation.unlockedForms;
    // D-07: Canonical display name for current form and chapter-unlocked available forms.
    const rawChosenForm = resolveCanonicalFormName(charDef, sel?.form || resolveDefaultFormForChapter(charDef, chapterNum, isFreeMode));
    const chosenForm = availableForms.length && !availableForms.includes(rawChosenForm)
      ? availableForms[0]
      : rawChosenForm;
    const affection = clampInt(sel?.affection, -100, 100, charDef.initialAffection);
    const trust = clampInt(sel?.trust, 0, 100, charDef.initialTrust);
    const affStage = affectionStageFor(affection);
    const trustStage = trustStageFor(trust);
    const baseTier = normalizeCombatTier(charDef.tier || 'T4 常规战斗级·中阶');
    const isPresent = sel?.present !== false;

    // D-02: Every value in 已知信息 MUST be a coerced string.
    const knownInfo = stringifyStringRecord({
      来源世界: charDef.worldId || contextInfo.worldId,
      开局状态: isPresent ? '开局同行在场' : '开局暂未同行',
      ...(charDef.wbProId !== null && charDef.wbProId !== undefined ? { 详档条目ID: String(charDef.wbProId) } : {}),
      ...(charDef.wbLiteId !== null && charDef.wbLiteId !== undefined ? { 略档条目ID: String(charDef.wbLiteId) } : {}),
    });

    return {
      显示名: presentation.hasExplicitMask ? presentation.openingName : charDef.name,
      代号: presentation.codename,
      性别: charDef.gender || '',
      身份标签: presentation.identityTag,
      当前形态: chosenForm,
      可用形态: availableForms,
      // D-06: Declared Zod fields for multi-form and breakthrough tier.
      多形态支持: hasMultiForm,
      突破阶: 0,
      专属装配: '',
      阵营: charDef.faction || '',
      战力基准: baseTier,
      战力折损: 0,
      _战斗力: baseTier,
      羁绊契合度: '不适用',
      扩展特征: {},
      心里话: '',
      当前目标: charDef.goal || '',
      当前在场: isPresent,
      即时状态: {},
      好感度: affection,
      _关系阶段: affStage.name,
      信任度: trust,
      _信任阶段: trustStage.name,
      情欲度: 0,
      _情欲阶段: '平静克制',
      // D-08: Strict 5-segment Zod-valid attitude string.
      当前态度: ensureValidFiveSegmentAttitude(sel?.attitude, affStage.attitude),
      生死状态: '存活',
      所在地点: isPresent ? contextInfo.locationName : '',
      身体资料: {
        身高: '',
        体重: '',
        躯体特征: '',
        特殊印记: '',
      },
      外观与衣着: {
        外貌: '',
        上装: '',
        下装: '',
        饰品: '',
        其他: '',
      },
      衣着覆写: {
        外貌: '',
        上装: '',
        下装: '',
        饰品: '',
        其他: '',
      },
      金钱: 0,
      多币种: {},
      资产: {},
      背包: { 装备: {}, 背包: {}, 素材: {} },
      初始装备已载入: false,
      私密档案: {
        性爱经验: '',
        持久痕迹: '',
        _总高潮次数: 0,
      },
      性爱日志: {},
      已知信息: knownInfo,
      当前关系标签: { [isPresent ? '开局同行伙伴' : '已知相识']: true },
      详细版优先: false,
    };
  }

  function buildInitialCurrencies(world, existingCurrencies, draftCurrencies = null) {
    const currency = getWorldCurrency(world);
    const out = {};
    const draftMap = (draftCurrencies && typeof draftCurrencies === 'object' && !Array.isArray(draftCurrencies))
      ? draftCurrencies
      : {};
    const existMap = (existingCurrencies && typeof existingCurrencies === 'object' && !Array.isArray(existingCurrencies))
      ? existingCurrencies
      : {};
    // Only write active world's specialCurrencies + cross_beacon (prevents cross-world currency bleed!).
    currency.specialCurrencies.forEach(item => {
      if (draftMap[item.id] !== undefined) {
        out[item.id] = clampInt(draftMap[item.id], 0, 999999999, item.defaultAmount);
      } else if (existMap[item.id] !== undefined) {
        out[item.id] = clampInt(existMap[item.id], 0, 999999999, item.defaultAmount);
      } else {
        out[item.id] = clampInt(item.defaultAmount, 0, 999999999, 0);
      }
    });
    if (out.cross_beacon === undefined) {
      if (draftMap.cross_beacon !== undefined) {
        out.cross_beacon = clampInt(draftMap.cross_beacon, 0, 999999999, 10);
      } else if (existMap.cross_beacon !== undefined) {
        out.cross_beacon = clampInt(existMap.cross_beacon, 0, 999999999, 10);
      } else {
        out.cross_beacon = 10;
      }
    }
    return out;
  }

  function normalizeStarterItemsRecord(rawItems, defaultType = '道具', isEquipped = false, sourceLabel = '开局随身') {
    const out = {};
    if (!rawItems) return out;
    const addOne = (rawKey, rawVal) => {
      if (typeof rawVal === 'string') {
        const name = safeText(rawVal).trim();
        if (!name) return;
        out[name] = {
          显示名: name,
          数量: 1,
          位置: isEquipped ? '随身装备' : '随身背包',
          描述: '',
          品质: '精良',
          类型: defaultType,
          标签: [],
          效果: {},
          估值: 0,
          已装备: Boolean(isEquipped),
          标星: false,
          来源: sourceLabel,
          剧情关键: false,
        };
        return;
      }
      if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) return;
      const name = safeText(rawVal.显示名 || rawVal.name || rawVal.title || rawKey).trim();
      const key = safeText(rawKey || rawVal.id || name).trim() || name;
      if (!key || !name) return;
      out[key] = {
        显示名: name,
        数量: clampInt(rawVal.数量 ?? rawVal.count ?? rawVal.qty, 1, 999999, 1),
        位置: safeText(rawVal.位置 ?? rawVal.slot ?? (isEquipped ? '随身装备' : '随身背包')).trim(),
        描述: safeText(rawVal.描述 ?? rawVal.desc ?? rawVal.description ?? '').trim(),
        品质: safeText(rawVal.品质 ?? rawVal.rarity ?? '精良').trim() || '精良',
        类型: safeText(rawVal.类型 ?? rawVal.type ?? defaultType).trim() || defaultType,
        标签: Array.isArray(rawVal.标签 ?? rawVal.tags) ? (rawVal.标签 ?? rawVal.tags).map(v => safeText(v).trim()).filter(Boolean) : [],
        效果: stringifyStringRecord(rawVal.效果 ?? rawVal.effects ?? {}),
        估值: clampInt(rawVal.估值 ?? rawVal.value, 0, 999999999, 0),
        已装备: rawVal.已装备 !== undefined ? Boolean(rawVal.已装备) : Boolean(isEquipped),
        标星: Boolean(rawVal.标星 ?? rawVal.starred ?? false),
        来源: safeText(rawVal.来源 ?? rawVal.source ?? sourceLabel).trim() || sourceLabel,
        剧情关键: Boolean(rawVal.剧情关键 ?? rawVal.keyItem ?? false),
      };
    };

    if (Array.isArray(rawItems)) {
      rawItems.forEach(item => {
        if (typeof item === 'string') {
          addOne(item, item);
        } else if (item && typeof item === 'object') {
          addOne(safeText(item.显示名 || item.name || item.id).trim(), item);
        }
      });
    } else if (typeof rawItems === 'object') {
      Object.entries(rawItems).forEach(([k, v]) => addOne(k, v));
    }
    return out;
  }

  function resolveStarterGearForDraft(world, d, playedProtagonist, existingEquip, existingBag) {
    const includeDefault = d?.includeStarterGear !== false;
    const protags = getWorldProtagonists(world);
    const customPreset = protags.find(p => p.isCustom) || null;
    const isCanonPlay = normalizeIdentityMode(d?.identityMode, d?.protagonistMode) === 'canon';
    const activePreset = (isCanonPlay && playedProtagonist)
      ? playedProtagonist
      : customPreset;

    const fallbackGearByWorld = world?.id === 'silver-palace'
      ? {
        equip: [
          { 显示名: '维多利亚防身短杖', 品质: '精良', 类型: '装备', 位置: '随身装备', 描述: '轻巧耐用的黑木防身短杖，街头夜行时的可靠依仗。', 已装备: true },
          { 显示名: '银壳怀表', 品质: '精良', 类型: '装备', 位置: '饰品栏', 描述: '走时精准的机械怀表，表盖内侧刻有街区刻度。', 已装备: true },
        ],
        bag: [
          { 显示名: '随身勘查记事本', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '夹着铅笔与白银城十二街区略图的皮面记事本。' },
        ],
      }
      : (world?.id === 'eminence-in-shadow'
        ? {
          equip: [
            { 显示名: '学园制式铁剑', 品质: '普通', 类型: '装备', 位置: '随身武器', 描述: '米德加尔魔剑士学园配发的标准魔力传导铁剑。', 已装备: true },
            { 显示名: '米德加尔学园徽章', 品质: '精良', 类型: '装备', 位置: '胸徽', 描述: '证明在籍魔剑士身份的银蓝纹章。', 已装备: true },
          ],
          bag: [
            { 显示名: '四越商会试用礼券', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '可在四越商会门市兑换日用品或点心的迎新礼券。' },
          ],
        }
        : {
          equip: [
            { 显示名: '旅人防身短刃', 品质: '普通', 类型: '装备', 位置: '随身装备', 描述: '轻便趁手的随身防身兵刃。', 已装备: true },
          ],
          bag: [
            { 显示名: '旅人随身手记', 品质: '普通', 类型: '道具', 位置: '随身背包', 描述: '用于记录行程、见闻与重要线索的皮面手记。' },
          ],
        });

    const rawEquip = activePreset?.starterEquipment && (Array.isArray(activePreset.starterEquipment) ? activePreset.starterEquipment.length > 0 : Object.keys(activePreset.starterEquipment).length > 0)
      ? activePreset.starterEquipment
      : fallbackGearByWorld.equip;
    const rawBag = activePreset?.starterBag && (Array.isArray(activePreset.starterBag) ? activePreset.starterBag.length > 0 : Object.keys(activePreset.starterBag).length > 0)
      ? activePreset.starterBag
      : fallbackGearByWorld.bag;

    const seededEquip = includeDefault ? normalizeStarterItemsRecord(rawEquip, '装备', true, '开局随身') : {};
    const seededBag = includeDefault ? normalizeStarterItemsRecord(rawBag, '道具', false, '开局随身') : {};

    return {
      previewEquipNames: Object.values(normalizeStarterItemsRecord(rawEquip, '装备', true, '开局随身')).map(x => x.显示名),
      previewBagNames: Object.values(normalizeStarterItemsRecord(rawBag, '道具', false, '开局随身')).map(x => x.显示名),
      装备: {
        ...seededEquip,
        ...(existingEquip && typeof existingEquip === 'object' && !Array.isArray(existingEquip) ? cloneJson(existingEquip) : {}),
      },
      背包: {
        ...seededBag,
        ...(existingBag && typeof existingBag === 'object' && !Array.isArray(existingBag) ? cloneJson(existingBag) : {}),
      },
    };
  }

  function buildStatData(inputDraft = draft, existingStat = null) {
    const d = normalizeDraft(inputDraft);
    const meta = getRegistryMeta();
    const world = getWorldById(d.worldId);
    const chapter = resolveDefaultChapterObj(world, d.chapterNum);
    const isFreeMode = d.playMode === 'free';
    const crossWorldEnabled = isFreeMode ? true : (d.crossWorldEnabled !== false);
    const resolvedPlayerName = safeText(d.playerName).trim() || getHostUserName();
    const customLocation = safeText(d.location).trim();
    const resolvedLocationName = customLocation || chapter.defaultLocation.name;
    const resolvedLocationId = customLocation
      ? `${world.id}:custom`
      : (chapter.defaultLocation.id || world.defaultLocation?.id || `${world.id}:chapter-${chapter.num}`);
    const resolvedTime = safeText(d.startTime).trim() || safeText(chapter.defaultTime || world.defaultTime || '0001-01-01 08:00');
    const resolvedIdentityOrigin = safeText(d.identityOrigin).trim() || (isFreeMode ? '跨界旅人' : '原作世界本地人');

    const isCanonPlay = normalizeIdentityMode(d.identityMode, d.protagonistMode) === 'canon';
    const legacyProtagMode = deriveLegacyProtagonistMode(d, world);
    const playedProtagonist = isCanonPlay
      ? getWorldProtagonists(world).find(p => p.id === d.playedProtagonistId) || null
      : null;
    const playedCharId = playedProtagonist && !playedProtagonist.isCustom
      ? (playedProtagonist.charId || playedProtagonist.id)
      : '';
    const twinPartnerId = playedProtagonist?.exclusiveTwinId || '';
    const twinPartnerDef = twinPartnerId ? getAllCharacters().find(c => c.id === twinPartnerId) : null;
    const isSiblingTwin = isSiblingTwinProtagonist(playedProtagonist);
    const twinAutoPair = Boolean(twinPartnerId && shouldAutoPairTwin(world, chapter.num, isFreeMode, playedProtagonist, twinPartnerDef));

    const excludedSet = getExcludedCharIdSet(d, world);
    const excludedIdList = [...excludedSet];
    const transitionStyle = normalizeTransitionStyle(d.worldlineTransitionStyle);

    const visibleChars = getCharactersForView(world.id, isFreeMode, playedCharId, chapter.num);
    const visibleCharMap = new Map(visibleChars.map(c => [c.id, c]));
    const nextRoles = {
      ...(existingStat?.角色状态 && typeof existingStat.角色状态 === 'object' ? cloneJson(existingStat.角色状态) : {}),
    };
    delete nextRoles.__player__;
    if (playedCharId) delete nextRoles[playedCharId];
    // AI-05 & Stage 2.8 & v0.4.2: Never keep chapter-unavailable (dead / firstVisibleChapter / defaultDisabled in Mainline) or worldline-excluded characters in 角色状态.
    getAllCharacters().forEach(ch => {
      if (excludedSet.has(ch.id) || (!isFreeMode && !isCharAvailableAtChapter(ch, chapter.num, false))) {
        delete nextRoles[ch.id];
      }
    });

    // D-05: Structured cross-world guest/companion config in 元数据.跨界嘉宾配置.
    const guestConfig = {};
    const scatteredSpots = {};
    const wbOverrides = { ...(existingStat?.控制?.世界书条目覆盖 || {}) };
    const effectiveIdentityMode = isCanonPlay ? 'canon' : 'self';
    const normalizedCompMap = { ...(d.companions || {}) };
    enforceExclusiveGenderCounterparts(normalizedCompMap, visibleChars);

    visibleChars.forEach(ch => {
      const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
      const unlockedForms = getUnlockedFormsForChapter(ch, chapter.num, isFreeMode);
      const effDefaults = resolveEffectiveDefaultAffinity(ch, effectiveIdentityMode);

      if (excludedSet.has(ch.id)) {
        guestConfig[ch.id] = {
          worldId: ch.worldId,
          displayName: ch.name,
          openingName: pres.openingName,
          present: false,
          excluded: true,
          form: unlockedForms[0] || resolveCanonicalFormName(ch, ch.defaultForm),
          affection: effDefaults.affection,
          trust: effDefaults.trust,
        };
        wbOverrides[ch.id] = 'off';
        delete nextRoles[ch.id];
        return;
      }

      const resolvedDefPres = resolveDefaultPresenceForChapter(ch, chapter.num, isFreeMode);
      const sel = normalizedCompMap[ch.id] || {
        present: (twinPartnerId && ch.id === twinPartnerId) ? twinAutoPair : Boolean(resolvedDefPres),
        form: resolveCanonicalFormName(ch, ch.defaultForm),
        affection: effDefaults.affection,
        trust: effDefaults.trust,
      };
      const rawCanonicalForm = resolveCanonicalFormName(ch, sel.form);
      const canonicalForm = unlockedForms.length && !unlockedForms.includes(rawCanonicalForm)
        ? unlockedForms[0]
        : rawCanonicalForm;
      const clampedAff = clampInt(sel.affection, -100, 100, effDefaults.affection);
      const clampedTrust = clampInt(sel.trust, 0, 100, effDefaults.trust);
      guestConfig[ch.id] = {
        worldId: ch.worldId,
        displayName: ch.name,
        openingName: pres.openingName,
        present: Boolean(sel.present),
        excluded: false,
        form: canonicalForm,
        affection: clampedAff,
        trust: clampedTrust,
      };
      const defaultFormCanon = resolveCanonicalFormName(ch, ch.defaultForm);
      const hasCustomStats = clampedAff !== effDefaults.affection
        || clampedTrust !== effDefaults.trust
        || (canonicalForm && defaultFormCanon && canonicalForm !== defaultFormCanon);

      if (sel.present) {
        const roleEntry = buildCompanionStatEntry(ch, { ...sel, form: canonicalForm, affection: clampedAff, trust: clampedTrust, present: true }, {
          worldId: world.id,
          chapterNum: chapter.num,
          isFreeMode,
          locationName: resolvedLocationName,
        });
        if (twinPartnerId && ch.id === twinPartnerId && isSiblingTwin) {
          roleEntry.当前关系标签 = { ...roleEntry.当前关系标签, 双子搭档: true };
          roleEntry.已知信息 = stringifyStringRecord({
            ...roleEntry.已知信息,
            双子关系: `与${playedProtagonist.defaultName || playedProtagonist.name}互为双子搭档`,
          });
        }
        nextRoles[ch.id] = roleEntry;
      } else {
        if (hasCustomStats) {
          // WYSIWYG Pillar B: persist user-customized affection/trust/form on non-present roles as folded non-present entry.
          nextRoles[ch.id] = buildCompanionStatEntry(ch, { ...sel, form: canonicalForm, affection: clampedAff, trust: clampedTrust, present: false }, {
            worldId: world.id,
            chapterNum: chapter.num,
            isFreeMode,
            locationName: '',
          });
        }
        if (isFreeMode) {
          const homeWorld = getWorldById(ch.worldId);
          scatteredSpots[ch.id] = homeWorld?.defaultLocation?.name || `${homeWorld?.name || ch.worldId}-未知区域`;
        }
      }
    });

    // Final safety guard: never allow exclusive gender counterparts (e.g. EF-CHAR-ENDMIN-F/M) to both be present in nextRoles.
    const seenExclusiveFinal = new Set();
    getAllCharacters().forEach(ch => {
      if (!isExclusiveGenderCounterpart(ch)) return;
      const twinId = safeText(ch.exclusiveTwinId).trim();
      if (!twinId || twinId === ch.id) return;
      const pairKey = [ch.id, twinId].sort().join('|');
      if (seenExclusiveFinal.has(pairKey)) return;
      seenExclusiveFinal.add(pairKey);
      if (nextRoles[ch.id]?.当前在场 && nextRoles[twinId]?.当前在场) {
        nextRoles[twinId] = { ...nextRoles[twinId], 当前在场: false, 所在地点: '' };
        if (guestConfig[twinId]) guestConfig[twinId].present = false;
      }
    });

    // Ensure excluded characters outside visibleChars (e.g. from another world or dead check) also get wbOverrides='off' & guestConfig metadata.
    excludedIdList.forEach(cid => {
      wbOverrides[cid] = 'off';
      if (!guestConfig[cid]) {
        const ch = getAllCharacters().find(c => c.id === cid);
        const pres = ch ? resolveOpeningCharPresentation(ch, isFreeMode, chapter.num) : null;
        guestConfig[cid] = {
          worldId: ch?.worldId || world.id,
          displayName: ch?.name || cid,
          openingName: pres?.openingName || ch?.name || cid,
          present: false,
          excluded: true,
        };
      }
    });

    const worldlineChanges = { ...(existingStat?.世界线?.已发生世界线变化 || {}) };
    if (playedProtagonist && twinPartnerId) {
      const selfLabel = playedProtagonist.defaultName || playedProtagonist.name;
      const twinLabel = twinPartnerDef?.name || twinPartnerId;
      const twinIsPresentNow = Boolean(nextRoles[twinPartnerId]?.当前在场);
      const twinExcluded = excludedSet.has(twinPartnerId);
      if (isSiblingTwin) {
        worldlineChanges['双子主角选择'] = twinExcluded
          ? `以${selfLabel}身份启程，${twinLabel}已从本存档世界线剔除`
          : (twinIsPresentNow
            ? `以${selfLabel}身份启程，${twinLabel}作为搭档同行`
            : `以${selfLabel}身份启程，${twinLabel}目前处于失联状态`);
      } else {
        worldlineChanges['原著主角选择'] = `以${selfLabel}身份启程，另一互斥形态/性别版本${twinLabel}已从本存档自动隐藏`;
      }
    }

    const canonForDisp = getCanonProtagonistsForDisposition(world);
    if (!isCanonPlay && canonForDisp.length > 0) {
      const dispSummaryParts = canonForDisp.map(p => {
        const cid = p.charId || p.id;
        const disp = d.protagonistDispositions?.[cid] || 'keep';
        const label = p.defaultName || p.name;
        if (disp === 'exclude') return `${label}（彻底剔除）`;
        if (disp === 'keep') return `${label}（照常存在）`;
        return `${label}（核心主角位由玩家顶替，本存档不出场）`;
      });
      worldlineChanges['原著主角去留'] = dispSummaryParts.join('；');
    }
    if (excludedIdList.length > 0) {
      const excludedNames = excludedIdList.map(cid => guestConfig[cid]?.openingName || guestConfig[cid]?.displayName || cid);
      worldlineChanges['剔除角色'] = `${excludedNames.join('、')}（本存档不存在，不登场、不提及）`;
      worldlineChanges['世界线衔接方式'] = transitionStyle;
    }
    const mtCleanPrequel = isMtCleanPrequelActive(d, world.id, chapter.num, isCanonPlay);
    if (mtCleanPrequel) {
      worldlineChanges['原著前情洁净'] = '第3章末归乡夜艾莉丝仅因战力落差留信赴剑之圣地苦修，与鲁迪乌斯未发生亲密越界关系';
    } else {
      delete worldlineChanges['原著前情洁净'];
    }

    const resolvedGoal = safeText(d.goal).trim()
      || (isFreeMode ? '跨界自由探索并结识各方伙伴' : `在${resolvedLocationName}展开调查与历练`);

    // UI-07 / AI-03 / #728 A-P1-04: Read FINAL present roles from nextRoles & deduplicate repeated location strings!
    const finalPresentNames = Object.entries(nextRoles)
      .filter(([roleId, r]) => r && r.当前在场 && !excludedSet.has(roleId))
      .map(([roleId, r]) => formatLockedRoleLabel(roleId, r, isFreeMode, false, chapter.num))
      .filter(Boolean);
    const roleIntro = d.raceOrigin ? `${d.raceOrigin}出身的${resolvedPlayerName}` : resolvedPlayerName;
    const compPhrase = finalPresentNames.length ? `与${finalPresentNames.join('、')}同行` : '独自启程';
    const scenePhrase = isFreeMode
      ? `自${resolvedLocationName}展开跨界游历`
      : `身处${resolvedLocationName}`;
    const goalForSummary = (!isFreeMode && resolvedLocationName && resolvedGoal.startsWith(`在${resolvedLocationName}`))
      ? `在此${resolvedGoal.slice(`在${resolvedLocationName}`.length)}`
      : resolvedGoal;
    const customScenarioNote = safeText(d.customOpeningScenario).trim();
    const autoNaturalSummary = customScenarioNote
      ? `${roleIntro}${scenePhrase}，${compPhrase}。开场情景：${customScenarioNote}`
      : `${roleIntro}${scenePhrase}，${compPhrase}，正准备${goalForSummary}。`;
    const baseSummary = safeText(d.summary).trim();
    const resolvedSummary = baseSummary
      ? (customScenarioNote && !baseSummary.includes(customScenarioNote) ? `${baseSummary} 开场情景：${customScenarioNote}` : baseSummary)
      : autoNaturalSummary;
    const starterGear = resolveStarterGearForDraft(world, d, playedProtagonist, existingStat?.持有?.装备, existingStat?.持有?.背包);

    // Stage 3.1: Merge custom initial equipment into 持有.装备 alongside default starterEquip.
    const mergedEquip = { ...starterGear.装备 };
    normalizeCustomEquipment(d.customEquipment, false).forEach(eq => {
      if (!eq.name) return;
      mergedEquip[eq.name] = {
        显示名: eq.name,
        数量: 1,
        位置: eq.slot || '主武器',
        描述: eq.description || '',
        品质: eq.quality || '精良',
        类型: '装备',
        标签: [eq.slot || '装备', '开局配置'].filter(Boolean),
        效果: {},
        估值: clampInt(eq.value, 0, 999999999, 0),
        已装备: eq.equipped !== false,
        标星: false,
        来源: '开局自设',
        剧情关键: false,
      };
    });

    // Stage 3.1: Merge custom initial assets into 持有.资产 (上次结算时间 strictly = resolvedTime to avoid premature payout!).
    const mergedAssets = { ...(existingStat?.持有?.资产 || {}) };
    const defaultAssetCategory = safeText(world?.assetPageConfig?.categories?.[0] || '房产与经营').trim();
    normalizeCustomAssets(d.customAssets, false).forEach(asset => {
      if (!asset.name) return;
      const catLabel = asset.category || defaultAssetCategory;
      mergedAssets[asset.name] = {
        显示名: asset.name,
        品质: asset.quality || '精良',
        类型: asset.type || '房产',
        资产分类: catLabel,
        位置: asset.location || resolvedLocationName,
        状态: asset.status || '自住',
        描述: asset.description || '',
        估值: clampInt(asset.value, 0, 999999999, 0),
        收益币种: safeText(asset.incomeCurrency || 'primary').trim() || 'primary',
        周期收益: clampInt(asset.periodicIncome, 0, 999999999, 0),
        收益周期天数: clampInt(asset.periodDays, 1, 365, 7),
        上次结算时间: resolvedTime,
        累计收益: 0,
        标签: [catLabel, '开局配置'].filter(Boolean),
      };
    });

    // Stage 2.7: Merge custom initial items into 持有.背包 alongside canon starterBag.
    const mergedBag = { ...starterGear.背包 };
    normalizeCustomItems(d.customItems, false).forEach(item => {
      if (!item.name) return;
      mergedBag[item.name] = {
        显示名: item.name,
        数量: clampInt(item.qty, 1, 999999, 1),
        位置: '随身背包',
        描述: item.desc || '',
        品质: '普通',
        类型: '道具',
        标签: ['自定义随身'],
        效果: {},
        估值: 0,
        已装备: false,
        标星: false,
        来源: '开局自设',
        剧情关键: false,
      };
    });

    // Stage 2.7: Merge custom initial abilities into 能力.能力条目.
    const mergedAbilities = { ...(existingStat?.能力?.能力条目 || {}) };
    normalizeCustomAbilities(d.customAbilities, false).forEach(ab => {
      if (!ab.name) return;
      mergedAbilities[ab.name] = {
        说明: ab.desc || ab.name,
        现实作用: ab.desc || '',
        使用条件: '',
        当前损耗: '',
      };
    });

    // Stage 2.7 + 2.8 Pillar C: Write valid custom initial relations into 身份.已知信息 (hard-filtering excluded/unavailable chars!).
    const mergedPlayerKnownInfo = { ...(existingStat?.身份?.已知信息 || {}) };
    normalizeCustomRelations(d.customRelations, false).forEach(rel => {
      let targetLabel = rel.target;
      let targetCharId = '';
      if (rel.mode === 'character' && rel.charId) {
        if (excludedSet.has(rel.charId) || rel.charId === playedCharId) return;
        const ch = visibleCharMap.get(rel.charId);
        if (!ch) return;
        targetCharId = ch.id;
        targetLabel = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num).openingName;
      }
      if (!targetLabel) return;
      const descText = rel.desc || '开局既有人际渊源';
      mergedPlayerKnownInfo[`初始关系·${targetLabel}`] = descText;
      if (targetCharId) {
        if (!nextRoles[targetCharId]) {
          const ch = visibleCharMap.get(targetCharId);
          if (ch) {
            const sel = d.companions[targetCharId] || {
              present: false,
              form: resolveCanonicalFormName(ch, ch.defaultForm),
              affection: ch.initialAffection,
              trust: ch.initialTrust,
            };
            nextRoles[targetCharId] = buildCompanionStatEntry(ch, { ...sel, present: false }, {
              locationName: resolvedLocationName,
              worldId: world.id,
              isFreeMode,
              chapterNum: chapter.num,
            });
          }
        }
        if (nextRoles[targetCharId]) {
          nextRoles[targetCharId].已知信息 = stringifyStringRecord({
            ...(nextRoles[targetCharId].已知信息 || {}),
            与玩家初始关系: descText,
          });
        }
      }
    });

    // Stage 2.8 Pillar A: WYSIWYG initialMoney (0..999999999, explicitly allows 0!);
    // Stage v0.3.4 Plan B (pure valuation ruler): Floor 0 always writes 持有.标准信用点 = 0 for Zod & legacy save compatibility.
    const resolvedMoney = clampInt(d.initialMoney, 0, 999999999, resolveWorldDefaultMoney(world));
    const resolvedCredits = 0;

    // D-10: Free mode preserves '性爱场景' if already active; on fresh opening uses '自由模式' or '主线'.
    const existingWorldMode = safeText(existingStat?.世界?.模式).trim();
    const resolvedWorldMode = isFreeMode
      ? (existingWorldMode === '性爱场景' ? '性爱场景' : '自由模式')
      : '主线';

    const stamp = nowIso();
    const chapterCode = chapter.id || `${safeText(world.idPrefix || world.id).toUpperCase()}-C${pad2(chapter.num)}`;

    return {
      元数据: {
        schema版本: 1,
        框架: 'kinder-surprise',
        卡版本: meta.version,
        身份锁定: true,
        最后更新: stamp,
        跨界嘉宾配置: guestConfig,
      },
      身份: {
        姓名: resolvedPlayerName,
        性别与代词: d.gender || '未指定',
        年龄或外观年龄: clampInt(d.age, 0, 9999, 18),
        性格: d.personality,
        种族或出身: d.raceOrigin,
        语言口音与称呼偏好: safeText(d.speechStyle || existingStat?.身份?.语言口音与称呼偏好).trim(),
        身份来历: resolvedIdentityOrigin,
        阵营: safeText(d.faction || existingStat?.身份?.阵营).trim(),
        生死状态: '存活',
        所在地点: resolvedLocationName,
        当前目标: resolvedGoal,
        开局设定摘要: resolvedSummary,
        外观与衣着: {
          外貌: d.appearance,
          上装: d.outfitTop,
          下装: d.outfitBottom,
          饰品: d.outfitAccessory,
          其他: d.outfitOther,
        },
        已知信息: stringifyStringRecord(mergedPlayerKnownInfo),
        当前关系标签: { ...(existingStat?.身份?.当前关系标签 || {}) },
      },
      世界: {
        作品ID: world.id,
        大版本: world.name || world.shortName || world.id,
        小版本: world.version || `${world.name || world.id} / v0.1`,
        章节号: chapter.num,
        章节名: isFreeMode ? '自由模式' : chapter.title,
        地点: {
          id: resolvedLocationId,
          显示名: resolvedLocationName,
        },
        时间点: resolvedTime,
        模式: resolvedWorldMode,
      },
      剧情状态: {
        长期目标: resolvedGoal,
        当前事件: isFreeMode ? '跨界自由漫游' : `${chapterCode}-E01`,
        当前节点: isFreeMode ? '自由开局' : `第 ${chapter.num} 章开局阶段`,
        下一节点: isFreeMode ? '' : `${chapterCode}-E02`,
        上一事件: '',
        上一节点: '',
        终止条件: '',
        章节可推进: false,
        章节推进依据: '',
        待处理事件: {},
        已完成角色事件: {},
        剧情触发器: { ...(existingStat?.剧情状态?.剧情触发器 || {}) },
      },
      角色状态: nextRoles,
      持有: {
        金钱: resolvedMoney,
        标准信用点: resolvedCredits,
        多币种: buildInitialCurrencies(world, existingStat?.持有?.多币种, d.initialCurrencies),
        资产: mergedAssets,
        装备: mergedEquip,
        背包: mergedBag,
        素材: { ...(existingStat?.持有?.素材 || {}) },
        _收支账本: Array.isArray(existingStat?.持有?._收支账本)
          ? existingStat.持有._收支账本.slice(-60)
          : [],
      },
      能力: {
        能力条目: mergedAbilities,
        当前限制: { ...(existingStat?.能力?.当前限制 || {}) },
      },
      世界线: {
        原著主角处理模式: legacyProtagMode,
        是否是原著主角: isCanonPlay,
        扮演原著主角ID: isCanonPlay ? playedCharId : '',
        关键事件承担者: legacyProtagMode === '不存在'
          ? (d.keyEventBearer || '其他原作角色')
          : (legacyProtagMode === '存在且不顶替' ? '原著主角与玩家共同推进' : '玩家'),
        排除角色ID列表: excludedIdList,
        排除后主线交接策略: transitionStyle,
        已发生世界线变化: worldlineChanges,
        无职前情洁净: mtCleanPrequel,
      },
      控制: {
        详细角色上限: clampInt(d.detailLimit, 1, 8, 3),
        自由模式: isFreeMode,
        散落地点: isFreeMode ? scatteredSpots : {},
        自由探索模式: false,
        后日谈模式: false,
        世界书条目覆盖: wbOverrides,
        手动固定详细角色: { ...(existingStat?.控制?.手动固定详细角色 || {}) },
        跨作品启用: crossWorldEnabled,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 7. Floor-0 Lock Transaction (MVU + Metadata + Worldbook + Floor Message + Event)
  // ---------------------------------------------------------------------------
  function formatLockedRoleLabel(roleId, roleEntry, isFreeMode = false, includeForm = false, chapterNum = 1) {
    if (!roleEntry || typeof roleEntry !== 'object') return '';
    const ch = getAllCharacters().find(item => item.id === roleId);
    if (ch) {
      const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapterNum);
      if (pres.hasExplicitMask) return pres.openingName;
    }
    const baseName = safeText(roleEntry.显示名 || roleId).trim();
    const formName = safeText(roleEntry.当前形态 || '').trim();
    if (includeForm && formName && formName !== baseName) {
      return `${baseName}（${formName}）`;
    }
    return baseName;
  }

  function buildLockedFloorMessageHtml(statData) {
    const worldName = escapeHtmlText(statData?.世界?.大版本 || statData?.世界?.作品ID || '白银之城');
    const isFreeMode = Boolean(statData?.控制?.自由模式);
    const chapterNum = clampInt(statData?.世界?.章节号, 1, 999, 1);
    const modeLabel = isFreeMode
      ? '自由模式'
      : `主线 · ${escapeHtmlText(statData?.世界?.章节名 || `第${chapterNum}章`)}`;
    const playerName = escapeHtmlText(statData?.身份?.姓名 || '旅人');
    const protagMode = escapeHtmlText(statData?.世界线?.原著主角处理模式 || '存在且不顶替');
    const companionNames = Object.entries(statData?.角色状态 || {})
      .filter(([, r]) => r && r.当前在场)
      .map(([roleId, r]) => escapeHtmlText(formatLockedRoleLabel(roleId, r, isFreeMode, false, chapterNum)))
      .filter(Boolean);
    const compSummary = companionNames.length ? companionNames.join('、') : '独自启程';
    const summaryLine = `开局已锁定｜${worldName}（${modeLabel}）｜主角：${playerName}（${protagMode}）｜同行：${compSummary}`;
    return `<div id="${SHELL_ID}" data-ks-locked="1"><span id="${MOUNT_ID}" data-ks-opening="1" data-ks-locked="1">${summaryLine}</span></div>${SHELL_CLOSE_MARKER}`;
  }

  async function updateFloorZeroMessage(statData) {
    const lockedBlock = buildLockedFloorMessageHtml(statData);
    const shellPattern = /<div\b[^>]*\bid=["']ks-opening-shell["'][^>]*>[\s\S]*?<\/div>\s*<!--\s*\/ks-opening-shell\s*-->/i;
    const ctx = liveContext();
    let currentText = '';
    if (Array.isArray(ctx?.chat) && ctx.chat[0]) {
      currentText = safeText(ctx.chat[0].mes ?? ctx.chat[0].message);
    } else if (typeof getChatMessages === 'function') {
      try {
        const list = getChatMessages(0);
        currentText = safeText(list?.[0]?.message);
      } catch {}
    }

    let nextText = lockedBlock;
    if (currentText) {
      if (shellPattern.test(currentText)) {
        nextText = currentText.replace(shellPattern, lockedBlock);
      } else if (currentText.includes('<StatusPlaceHolderImpl/>')) {
        nextText = `${lockedBlock}\n\n<StatusPlaceHolderImpl/>`;
      } else {
        nextText = `${lockedBlock}\n\n${currentText}`;
      }
    } else {
      nextText = `${lockedBlock}\n\n<StatusPlaceHolderImpl/>`;
    }

    const setChatMessagesFn = typeof setChatMessages === 'function'
      ? setChatMessages
      : (typeof HOST?.setChatMessages === 'function' ? HOST.setChatMessages : null);
    const setChatMessageFn = typeof setChatMessage === 'function'
      ? setChatMessage
      : (typeof HOST?.setChatMessage === 'function' ? HOST.setChatMessage : null);

    let editedViaHelper = false;
    if (setChatMessagesFn) {
      try {
        await setChatMessagesFn([{ message_id: 0, message: nextText }], { refresh: 'none' });
        editedViaHelper = true;
      } catch {}
    }
    if (!editedViaHelper && setChatMessageFn) {
      try {
        // Tavern Helper setChatMessage accepts (message, message_id, options)
        await setChatMessageFn(nextText, 0, { refresh: 'none' });
        editedViaHelper = true;
      } catch {
        try {
          await setChatMessageFn(0, nextText);
          editedViaHelper = true;
        } catch {}
      }
    }
    if (!editedViaHelper && Array.isArray(ctx?.chat) && ctx.chat[0]) {
      ctx.chat[0].mes = nextText;
    }
    return nextText;
  }

  function dispatchStateUpdatedEvent(detail) {
    if (!HOST || typeof HOST.dispatchEvent !== 'function') return;
    const emit = eventName => {
      try {
        const CustomEvt = HOST.CustomEvent || globalThis.CustomEvent;
        if (typeof CustomEvt === 'function') {
          HOST.dispatchEvent(new CustomEvt(eventName, { detail }));
          return;
        }
        const BaseEvt = HOST.Event || globalThis.Event;
        if (typeof BaseEvt === 'function') {
          const evt = new BaseEvt(eventName);
          evt.detail = detail;
          HOST.dispatchEvent(evt);
        }
      } catch {
        // Headless hosts without full EventTarget support safely ignore dispatch errors.
      }
    };
    emit('ks:state-updated');
    if (detail?.locked === true) {
      emit('ks:opening-locked');
    }
  }

  function closeActiveModal() {
    if (typeof activeModalClose === 'function') {
      const fn = activeModalClose;
      activeModalClose = null;
      try {
        fn();
      } catch {}
    }
    if (DOC) {
      const stale = DOC.getElementById?.(MODAL_OVERLAY_ID) || DOC.querySelector?.(`#${MODAL_OVERLAY_ID}`);
      if (stale) removeNode(stale);
    }
  }

  function dismissOpeningToast() {
    activeToastMessage = '';
    activeToastError = false;
    if (toastTimerEntry) {
      try {
        toastTimerEntry.clear();
      } catch {}
      activeTimers.delete(toastTimerEntry);
      toastTimerEntry = null;
    }
    const toastNode = byId(activeRoot, 'ks-opening-toast');
    if (toastNode) {
      toastNode.hidden = true;
      if (toastNode.style) toastNode.style.display = 'none';
      if (toastNode.classList && typeof toastNode.classList.remove === 'function') {
        toastNode.classList.remove('is-visible');
      }
      const msgSpan = byId(toastNode, 'ks-opening-toast-msg') || toastNode.querySelector?.('.ks-opening-toast-msg');
      if (msgSpan) msgSpan.textContent = '';
    }
    setStatusMessage('', false);
  }

  function showOpeningToast(message, isError = false, durationMs = 3600) {
    activeToastMessage = safeText(message).trim();
    activeToastError = Boolean(isError);
    if (toastTimerEntry) {
      try {
        toastTimerEntry.clear();
      } catch {}
      activeTimers.delete(toastTimerEntry);
      toastTimerEntry = null;
    }
    const toastNode = byId(activeRoot, 'ks-opening-toast');
    if (toastNode) {
      const msgSpan = byId(toastNode, 'ks-opening-toast-msg') || toastNode.querySelector?.('.ks-opening-toast-msg');
      if (msgSpan) msgSpan.textContent = activeToastMessage;
      else toastNode.textContent = activeToastMessage;
      toastNode.hidden = !activeToastMessage;
      if (toastNode.style) toastNode.style.display = activeToastMessage ? '' : 'none';
      if (toastNode.classList && typeof toastNode.classList.toggle === 'function') {
        toastNode.classList.toggle('is-error', activeToastError);
        toastNode.classList.toggle('is-visible', Boolean(activeToastMessage));
      }
    }
    setStatusMessage(activeToastMessage, activeToastError);
    if (activeToastMessage && durationMs > 0) {
      toastTimerEntry = scheduleTimer(() => {
        dismissOpeningToast();
      }, durationMs);
    }
  }

  function updateLivePreviewPanel() {
    const previewBox = byId(activeRoot, 'ks-opening-preview-text');
    if (!previewBox) return;
    const text = buildOpeningPromptText(draft, isOpeningLocked() ? readCurrentMvuStatData() : null);
    previewBox.value = text;
  }

  function openConfirmModal(options = {}) {
    return new Promise(resolve => {
      if (destroyed || !DOC) {
        resolve(false);
        return;
      }
      closeActiveModal();
      const title = safeText(options.title || '请确认操作');
      const message = safeText(options.message || '');
      const confirmLabel = safeText(options.confirmLabel || '确认');
      const cancelLabel = safeText(options.cancelLabel || '取消');
      const danger = Boolean(options.danger);
      const warning = Boolean(options.warning);

      const overlay = el('div', 'ks-opening-modal-overlay');
      overlay.id = MODAL_OVERLAY_ID;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');

      const dialog = el('div', 'ks-opening-modal-dialog');
      dialog.appendChild(el('h4', 'ks-opening-modal-title', title));
      if (message) dialog.appendChild(el('p', 'ks-opening-modal-desc', message));

      const btnRow = el('div', 'ks-opening-modal-actions');
      const cancelBtn = el('button', 'ks-opening-btn', cancelLabel);
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-ks-modal-action', 'cancel');

      const confirmToneCls = danger
        ? 'ks-opening-btn-danger'
        : (warning ? 'ks-opening-btn-warning' : 'ks-opening-btn-primary');
      const confirmBtn = el(
        'button',
        `ks-opening-btn ${confirmToneCls}`,
        confirmLabel,
      );
      confirmBtn.type = 'button';
      confirmBtn.setAttribute('data-ks-modal-action', 'confirm');

      let settled = false;
      const onKeyDown = ev => {
        if (ev?.key === 'Escape') finish(false);
      };
      const cleanup = () => {
        try {
          DOC.removeEventListener?.('keydown', onKeyDown);
        } catch {}
        removeNode(overlay);
      };
      const finish = value => {
        if (settled) return;
        settled = true;
        if (activeModalClose === closeOnAbort) activeModalClose = null;
        cleanup();
        resolve(Boolean(value));
      };
      const closeOnAbort = () => finish(false);
      activeModalClose = closeOnAbort;

      cancelBtn.addEventListener?.('click', () => finish(false));
      confirmBtn.addEventListener?.('click', () => finish(true));
      overlay.addEventListener?.('click', ev => {
        if (ev?.target === overlay) finish(false);
      });
      DOC.addEventListener?.('keydown', onKeyDown);

      appendAll(btnRow, [cancelBtn, confirmBtn]);
      dialog.appendChild(btnRow);
      overlay.appendChild(dialog);
      const mountTarget = DOC.body || activeRoot || DOC.documentElement;
      if (mountTarget) {
        mountTarget.appendChild(overlay);
        try {
          confirmBtn.focus?.();
        } catch {}
      } else {
        finish(false);
      }
    });
  }

  function openTextInputModal(options = {}) {
    return new Promise(resolve => {
      if (destroyed || !DOC) {
        resolve(null);
        return;
      }
      closeActiveModal();
      const title = safeText(options.title || '输入名称');
      const message = safeText(options.message || '');
      const initialValue = safeText(options.initialValue || '');
      const placeholder = safeText(options.placeholder || '请输入名称');
      const confirmLabel = safeText(options.confirmLabel || '保存');
      const cancelLabel = safeText(options.cancelLabel || '取消');

      const overlay = el('div', 'ks-opening-modal-overlay');
      overlay.id = MODAL_OVERLAY_ID;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');

      const dialog = el('div', 'ks-opening-modal-dialog');
      dialog.appendChild(el('h4', 'ks-opening-modal-title', title));
      if (message) dialog.appendChild(el('p', 'ks-opening-modal-desc', message));

      const input = el('input', 'ks-opening-input');
      input.type = 'text';
      input.id = 'ks-opening-modal-input';
      input.maxLength = 48;
      input.value = initialValue;
      input.placeholder = placeholder;
      dialog.appendChild(input);

      const errMsg = el('div', 'ks-opening-modal-error', '');
      dialog.appendChild(errMsg);

      const btnRow = el('div', 'ks-opening-modal-actions');
      const cancelBtn = el('button', 'ks-opening-btn', cancelLabel);
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-ks-modal-action', 'cancel');

      const confirmBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', confirmLabel);
      confirmBtn.type = 'button';
      confirmBtn.setAttribute('data-ks-modal-action', 'confirm');

      let settled = false;
      const onKeyDown = ev => {
        if (ev?.key === 'Escape') finish(null);
      };
      const cleanup = () => {
        try {
          DOC.removeEventListener?.('keydown', onKeyDown);
        } catch {}
        removeNode(overlay);
      };
      const finish = value => {
        if (settled) return;
        settled = true;
        if (activeModalClose === closeOnAbort) activeModalClose = null;
        cleanup();
        resolve(value);
      };
      const submit = () => {
        const clean = safeText(input.value).trim();
        if (!clean) {
          errMsg.textContent = '名称不能为空，请输入后再确认。';
          try {
            input.focus?.();
          } catch {}
          return;
        }
        finish(clean);
      };
      const closeOnAbort = () => finish(null);
      activeModalClose = closeOnAbort;

      cancelBtn.addEventListener?.('click', () => finish(null));
      confirmBtn.addEventListener?.('click', submit);
      input.addEventListener?.('keydown', ev => {
        if (ev?.key === 'Enter') {
          ev.preventDefault?.();
          submit();
        }
      });
      overlay.addEventListener?.('click', ev => {
        if (ev?.target === overlay) finish(null);
      });
      DOC.addEventListener?.('keydown', onKeyDown);

      appendAll(btnRow, [cancelBtn, confirmBtn]);
      dialog.appendChild(btnRow);
      overlay.appendChild(dialog);
      const mountTarget = DOC.body || activeRoot || DOC.documentElement;
      if (mountTarget) {
        mountTarget.appendChild(overlay);
        try {
          input.focus?.();
          input.select?.();
        } catch {}
      } else {
        finish(null);
      }
    });
  }

  function isHostCurrentlyGenerating() {
    const ctx = liveContext();
    if (ctx?.is_send_press === true || HOST?.is_send_press === true) return true;
    if (ctx?.streamingProcessor) return true;
    if (DOC?.body?.dataset?.generating === 'true') return true;
    const sendBtn = DOC?.getElementById?.('send_but') || DOC?.querySelector?.('#send_but');
    if (sendBtn?.classList && typeof sendBtn.classList.contains === 'function' && sendBtn.classList.contains('displayNone')) {
      return true;
    }
    return false;
  }

  async function deliverOpeningPrompt(promptText, options = {}) {
    const text = safeText(promptText).trim();
    if (!text) return { ok: false, reason: '开场引导词为空' };
    lastOpeningPromptText = text;
    if (!DOC) return { ok: false, reason: '宿主文档不可用' };

    const textarea = DOC.getElementById?.('send_textarea') || DOC.querySelector?.('#send_textarea');
    if (!textarea) {
      if (options.showMissingToast) {
        lockedPreviewExpanded = true;
        previewExpanded = true;
        if (isOpeningLocked()) renderLockedView(readCurrentMvuStatData());
        showOpeningToast('未检测到酒馆输入栏，已在下方展开开场引导词供复制。', true);
      }
      return { ok: false, reason: '未找到酒馆输入栏 #send_textarea', filled: false, sent: false };
    }

    const autoClickSend = options.autoClickSend === true;
    const existingText = safeText(textarea.value).trim();
    if (existingText) {
      const confirmed = await openConfirmModal({
        title: '替换输入栏现有内容？',
        message: '当前输入栏已有未发送内容，是否用生成的开场引导词替换？',
        confirmLabel: autoClickSend ? '替换并发送' : '替换并填入',
        cancelLabel: '保留原内容',
      });
      if (!confirmed) {
        lockedPreviewExpanded = true;
        previewExpanded = true;
        if (isOpeningLocked()) {
          renderLockedView(readCurrentMvuStatData());
        } else {
          renderLobby();
        }
        const copied = await copyTextToClipboard(text);
        showOpeningToast(
          copied
            ? '已保留输入栏原内容，开场引导词已展开预览并复制到剪贴板。'
            : '已保留输入栏原内容，开场引导词已展开在下方预览区。',
          false,
        );
        return { ok: false, cancelled: true, filled: false, sent: false, copied };
      }
    }

    textarea.value = text;
    try {
      const Evt = HOST?.Event || globalThis.Event;
      if (typeof Evt === 'function') {
        textarea.dispatchEvent?.(new Evt('input', { bubbles: true }));
        textarea.dispatchEvent?.(new Evt('change', { bubbles: true }));
      }
    } catch {}

    if (!autoClickSend) {
      showOpeningToast('开场引导词已填入酒馆输入栏，检查无误后可直接发送。', false);
      return { ok: true, filled: true, sent: false };
    }

    const sendBtn = DOC.getElementById?.('send_but') || DOC.querySelector?.('#send_but');
    const generating = isHostCurrentlyGenerating();
    if (!sendBtn || sendBtn.disabled || generating) {
      showOpeningToast(
        generating
          ? '酒馆当前正在生成回复，开场引导词已保留在输入栏中，请稍后点击发送。'
          : '发送按钮暂不可用，开场引导词已填入输入栏，请手动点击发送。',
        false,
      );
      return { ok: true, filled: true, sent: false, deferred: true };
    }

    try {
      if (typeof sendBtn.click === 'function') {
        sendBtn.click();
        showOpeningToast('开场已锁定并自动发送开场引导词，正在生成正文…', false);
        return { ok: true, filled: true, sent: true };
      }
    } catch {}

    showOpeningToast('开场引导词已填入输入栏，请手动点击发送。', false);
    return { ok: true, filled: true, sent: false };
  }

  async function lockOpening(overrideDraft = null, options = {}) {
    if (destroyed) return { ok: false, reason: '实例已卸载' };
    if (lockBusy) return { ok: false, reason: '正在锁定开局，请稍候…' };
    if (isOpeningLocked()) {
      renderLockedView(readCurrentMvuStatData());
      return { ok: true, alreadyLocked: true, stat_data: readCurrentMvuStatData() };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const candidate = overrideDraft ? normalizeDraft({ ...draft, ...overrideDraft }) : normalizeDraft(draft);
    if (!safeText(candidate.playerName).trim()) {
      setStatusMessage('请先填写主角姓名，再锁定开局。', true);
      focusControl('ks-char-name');
      return { ok: false, reason: '主角姓名不能为空' };
    }

    lockBusy = true;
    setLockButtonBusy(true);
    setStatusMessage('正在初始化变量并锁定 0 楼开局…', false);

    try {
      draft = candidate;
      const bridge = ensureMvuBridge();
      const targetOption = { type: 'message', message_id: 0 };
      const existingData = bridge.getMvuDataSafe({ type: 'message', message_id: 0 });
      const existingStat = existingData && !existingData.__ksFallback ? existingData.stat_data : null;
      const nextStatData = buildStatData(draft, existingStat);

      // v0.4.1 Hard Barrier & v0.4.4 Outdated Shard Auto-Sync: ensure primary world + all selected cross-world
      // companions' cloud worldbook shards are mounted AND up-to-date BEFORE locking Floor 0, syncing worldbooks,
      // backfilling loadouts, or auto-sending Floor 1 prompt.
      const cloudWb = getActiveCloudWb();
      if (cloudWb && typeof cloudWb.ensureWorldsMounted === 'function') {
        const requiredWorldIds = collectRequiredWorldIdsForDraft(draft, nextStatData);
        if (requiredWorldIds.length > 0) {
          const syncOutdated = isCloudAutoUpdateEnabled();
          setStatusMessage('正在挂载云端世界书分片，请稍候…', false);
          let mountRes = null;
          try {
            mountRes = await cloudWb.ensureWorldsMounted(requiredWorldIds, {
              reason: 'lock-opening-barrier',
              syncOutdated,
            });
          } catch (mountErr) {
            mountRes = { ok: false, error: safeText(mountErr?.message || mountErr || '网络异常') };
          }
          if (mountRes && mountRes.ok === false) {
            const detailMsg = safeText(mountRes.error || mountRes.reason || '无法从云端或本地缓存拉取所需世界书分片').trim();
            const failMsg = `云端世界书挂载失败（${detailMsg}），已中止锁定与自动发送首轮，请检查网络或切换已缓存世界后重试。`;
            showOpeningToast(failMsg, true, 6500);
            setStatusMessage(failMsg, true);
            return {
              ok: false,
              reason: failMsg,
              cloudWorldbookFailed: true,
              requiredWorldIds,
              mountResult: mountRes,
            };
          }
          if (syncOutdated && typeof cloudWb.checkAndSyncMountedWorldbooks === 'function') {
            try {
              const statusNow = typeof cloudWb.getStatus === 'function' ? cloudWb.getStatus() : null;
              const isDirtyOnly = statusNow?.pendingReason === 'dirty-conflict';
              const hasPendingUpdates = Boolean(
                !isDirtyOnly && (
                  mountRes?.hasPendingUpdate
                  || mountRes?.hasPendingUpdates
                  || (Array.isArray(mountRes?.outdatedWorlds) && mountRes.outdatedWorlds.length > 0)
                  || statusNow?.hasPendingUpdate
                  || statusNow?.hasPendingUpdates
                  || (Array.isArray(statusNow?.pendingModules) && statusNow.pendingModules.length > 0)
                  || Object.values(statusNow?.mountedWorlds || {}).some(w => w && w.hasUpdate)
                  || statusNow?.core?.hasUpdate
                  || Object.values(statusNow?.worlds || {}).some(w => w && w.hasUpdate)
                ),
              );
              if (hasPendingUpdates) {
                setStatusMessage('正在追平最新云端世界书分片，请稍候…', false);
                await cloudWb.checkAndSyncMountedWorldbooks({
                  interactive: false,
                  reason: 'lock-opening-sync-outdated',
                });
              }
            } catch (syncErr) {
              console.warn('[KinderSurprise] Opening worldbook outdated sync warning:', syncErr);
            }
          }
          setStatusMessage('正在初始化变量并锁定 0 楼开局…', false);
        }
      }

      // P0 #1: Preserve FULL MVU envelope (initialized_lorebooks, schema, etc.) so editing floor 0
      // NEVER triggers MagVarUpdate [InitVar] re-initialization wipe.
      const baseEnvelope = (existingData && typeof existingData === 'object' && !Array.isArray(existingData))
        ? cloneJson(existingData)
        : {};
      delete baseEnvelope.__ksFallback;
      const wbName = getRegistryMeta().worldbookName || 'KinderSurprise';
      const prevInitLb = baseEnvelope.initialized_lorebooks;
      let initializedLorebooks;
      if (Array.isArray(prevInitLb)) {
        initializedLorebooks = prevInitLb.includes(wbName) ? prevInitLb : [...prevInitLb, wbName];
      } else if (prevInitLb && typeof prevInitLb === 'object') {
        initializedLorebooks = { ...prevInitLb, [wbName]: prevInitLb[wbName] ?? [] };
      } else {
        initializedLorebooks = [wbName];
      }

      const nextMvuPayload = {
        ...baseEnvelope,
        initialized_lorebooks: initializedLorebooks,
        stat_data: nextStatData,
        display_data: cloneJson(baseEnvelope.display_data || {}),
        delta_data: cloneJson(baseEnvelope.delta_data || {}),
      };

      await bridge.replaceMvuDataSafe(nextMvuPayload, targetOption);

      const configSnapshot = {
        version: getRegistryMeta().version,
        locked: true,
        lockedAt: nextStatData.元数据.最后更新,
        worldId: nextStatData.世界.作品ID,
        playMode: nextStatData.控制.自由模式 ? 'free' : 'mainline',
        chapterNum: nextStatData.世界.章节号,
        identityMode: draft.identityMode,
        protagonistMode: nextStatData.世界线.原著主角处理模式,
        playedProtagonistId: nextStatData.世界线.扮演原著主角ID,
        excludedCharIds: cloneJson(nextStatData.世界线.排除角色ID列表 || []),
        worldlineTransitionStyle: nextStatData.世界线.排除后主线交接策略 || '平滑交棒',
        mtCleanPrequel: Boolean(nextStatData.世界线.无职前情洁净),
        crossWorldEnabled: nextStatData.控制.跨作品启用 !== false,
        autoSendOpening: draft.autoSendOpening !== false,
        detailLimit: nextStatData.控制.详细角色上限,
        companions: cloneJson(nextStatData.元数据.跨界嘉宾配置),
      };

      const ctx = liveContext();
      const meta = ctx?.chatMetadata ?? ctx?.chat_metadata;
      if (meta && typeof meta === 'object') {
        meta[CHAT_META_CONFIG_KEY] = cloneJson(configSnapshot);
        try {
          ctx?.saveMetadataDebounced?.();
        } catch {}
      }
      writeStorageJson(STORAGE_LAST_CONFIG_KEY, {
        ...configSnapshot,
        draft: cloneJson(draft),
      });
      const draftStorageKey = getDraftStorageKey();
      if (draftStorageKey) removeStorageItem(draftStorageKey);

      // Trigger initial worldbook sync, Character Format v1 loadout backfill, and status bar refresh.
      try {
        if (typeof HOST?.__KS_CONSOLE__?.syncWorldbook === 'function') {
          await HOST.__KS_CONSOLE__.syncWorldbook();
        }
      } catch (error) {
        console.warn('[KinderSurprise] Initial worldbook sync warning:', error);
      }

      let finalStatData = nextStatData;
      try {
        if (typeof HOST?.__KS_CONSOLE__?.backfillCharacterLoadouts === 'function') {
          await HOST.__KS_CONSOLE__.backfillCharacterLoadouts(false);
          const refreshed = readCurrentMvuStatData();
          if (refreshed && refreshed.元数据?.身份锁定 === true) {
            finalStatData = refreshed;
          }
        }
      } catch (error) {
        console.warn('[KinderSurprise] Initial character loadout backfill warning:', error);
      }

      // Stage 3.1: Sync scoped original protagonist avatar/portrait (worldId::playerName) to 02_ks_console before status bar refresh.
      try {
        await syncPlayerVisualToConsoleStorage(draft, false, finalStatData);
      } catch (error) {
        console.warn('[KinderSurprise] Player visual sync warning:', error);
      }

      try {
        HOST?.__KS_CONSOLE__?.refreshStatusBars?.(finalStatData);
      } catch {}

      await updateFloorZeroMessage(finalStatData);

      try {
        if (typeof bridge.flushChatSave === 'function') {
          await bridge.flushChatSave();
        }
      } catch (error) {
        console.warn('[KinderSurprise] Chat save flush warning:', error);
      }

      const openingPrompt = buildOpeningPromptText(draft, finalStatData);
      lastOpeningPromptText = openingPrompt;
      lastLockedSummary = { stat_data: finalStatData, config: configSnapshot, openingPrompt };
      renderLockedView(finalStatData);
      dispatchStateUpdatedEvent({
        source: 'opening',
        locked: true,
        stat_data: finalStatData,
        config: configSnapshot,
        openingPrompt,
      });

      // Stage 2.7: Deliver opening prompt to #send_textarea (and auto-click #send_but when enabled).
      let promptDelivery = { skipped: true };
      const shouldDeliver = opts.fromUi === true || opts.autoSend === true || opts.fillTextarea === true;
      if (shouldDeliver && !(opts.autoSend === false && opts.fromUi !== true && opts.fillTextarea !== true)) {
        const autoClickSend = opts.autoSend !== undefined
          ? Boolean(opts.autoSend)
          : (draft.autoSendOpening !== false);
        promptDelivery = await deliverOpeningPrompt(openingPrompt, {
          autoClickSend,
          showMissingToast: false,
        });
      }

      return {
        ok: true,
        stat_data: finalStatData,
        config: configSnapshot,
        openingPrompt,
        promptDelivery,
      };
    } catch (error) {
      console.error('[KinderSurprise] Opening lock failed:', error);
      setStatusMessage(`开局锁定失败：${safeText(error?.message || error)}`, true);
      return { ok: false, reason: safeText(error?.message || error) };
    } finally {
      lockBusy = false;
      setLockButtonBusy(false);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Safe DOM Helpers (100% createElement + textContent, zero markup parsing)
  // ---------------------------------------------------------------------------
  function el(tag, className = '', text = '') {
    const node = DOC.createElement(tag);
    if (className) node.className = className;
    if (text !== '' && text !== null && text !== undefined) {
      node.textContent = String(text);
    }
    return node;
  }

  function appendAll(parent, children) {
    if (!parent) return parent;
    children.forEach(child => {
      if (child === null || child === undefined || child === false) return;
      if (typeof child === 'string' || typeof child === 'number') {
        if (typeof DOC.createTextNode === 'function') {
          parent.appendChild(DOC.createTextNode(String(child)));
        } else {
          parent.appendChild(el('span', '', String(child)));
        }
      } else {
        parent.appendChild(child);
      }
    });
    return parent;
  }

  function clearNode(node) {
    if (!node) return;
    if (typeof node.removeChild === 'function') {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
      return;
    }
    if (typeof node.replaceChildren === 'function') {
      node.replaceChildren();
      return;
    }
    node.textContent = '';
  }

  function removeNode(node) {
    if (!node) return;
    if (typeof node.remove === 'function') {
      node.remove();
    } else if (node.parentNode && typeof node.parentNode.removeChild === 'function') {
      node.parentNode.removeChild(node);
    }
  }

  function byId(root, id) {
    if (!root) return null;
    if (typeof root.querySelector === 'function') {
      const found = root.querySelector(`#${id}`);
      if (found) return found;
    }
    return typeof DOC?.getElementById === 'function' ? DOC.getElementById(id) : null;
  }

  function focusControl(id) {
    const node = byId(activeRoot, id);
    if (node && typeof node.focus === 'function') {
      try {
        node.focus();
      } catch {}
    }
  }

  function setStatusMessage(message, isError = false) {
    const box = byId(activeRoot, 'ks-opening-status');
    if (!box) return;
    const text = safeText(message).trim();
    box.textContent = text;
    box.hidden = !text;
    if (box.classList && typeof box.classList.toggle === 'function') {
      box.classList.toggle('is-error', Boolean(isError));
    }
  }

  function setLockButtonBusy(busy) {
    const btn = byId(activeRoot, 'ks-opening-lock');
    if (!btn) return;
    btn.disabled = Boolean(busy);
    btn.textContent = busy ? '正在锁定并启程…' : '锁定开局并启程';
  }

  // ---------------------------------------------------------------------------
  // 9. Scoped CSS (strictly #ks-opening-root / .ks-opening-* prefixed, responsive)
  // ---------------------------------------------------------------------------
  const OPENING_CSS = `
#ks-opening-mount { display: block; width: 100%; max-width: 100%; }
#ks-opening-root, #ks-opening-root * { box-sizing: border-box; }
#ks-opening-root [hidden] { display: none !important; }
#ks-opening-root .ks-opening-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
#ks-opening-root {
  --ks-theme: #38bdf8;
  --ks-accent: #f59e0b;
  --ks-bg: #0b1120;
  --ks-surface: #111827;
  --ks-surface-alt: #172033;
  --ks-border: rgba(148, 163, 184, 0.22);
  --ks-text: #f1f5f9;
  --ks-muted: #94a3b8;
  --ks-danger: #f87171;
  --ks-success: #34d399;
  width: 100%;
  max-width: 100%;
  overflow-x: clip;
  color: var(--ks-text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 14px;
  line-height: 1.5;
  margin: 6px 0;
}
#ks-opening-root .ks-opening-shell {
  width: 100%;
  max-width: 100%;
  border-radius: 16px;
  border: 1px solid var(--ks-border);
  background: linear-gradient(155deg, #0b1120 0%, #10192d 55%, #0f172a 100%);
  box-shadow: 0 18px 42px rgba(2, 6, 23, 0.45);
  overflow: clip;
}
#ks-opening-root .ks-opening-header {
  position: relative;
  padding: 15px 18px 13px;
  border-radius: 15px 15px 0 0;
  border-bottom: 1px solid var(--ks-border);
  background:
    radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--ks-theme) 20%, transparent), transparent 48%),
    radial-gradient(circle at 10% 90%, color-mix(in srgb, var(--ks-accent) 14%, transparent), transparent 44%),
    rgba(15, 23, 42, 0.74);
}
#ks-opening-root .ks-opening-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
#ks-opening-root .ks-opening-title-group {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
#ks-opening-root .ks-opening-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-ver-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--ks-muted);
  white-space: nowrap;
}
#ks-opening-root .ks-opening-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-preset-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 26px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(30, 41, 59, 0.72);
  color: #e2e8f0;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
#ks-opening-root .ks-opening-preset-pill:hover,
#ks-opening-root .ks-opening-preset-pill[aria-expanded="true"] {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 16%, rgba(15, 23, 42, 0.92));
  color: #f8fafc;
}
#ks-opening-root .ks-opening-dep-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba(52, 211, 153, 0.34);
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease;
}
#ks-opening-root .ks-opening-dep-pill.is-warn {
  border-color: rgba(245, 158, 11, 0.48);
  background: rgba(245, 158, 11, 0.16);
  color: #fde68a;
}
#ks-opening-root .ks-opening-ribbon {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
#ks-opening-root .ks-opening-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.78);
  color: var(--ks-text);
  font-size: 12px;
  font-family: inherit;
  max-width: 100%;
  min-width: 0;
}
#ks-opening-root .ks-opening-chip.is-interactive {
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
}
#ks-opening-root .ks-opening-chip.is-interactive:hover,
#ks-opening-root .ks-opening-chip.is-interactive:focus-visible {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 16%, rgba(15, 23, 42, 0.9));
  outline: none;
}
#ks-opening-root .ks-opening-chip.is-money-chip {
  border-color: color-mix(in srgb, var(--ks-theme) 34%, var(--ks-border));
}
#ks-opening-root .ks-opening-chip-label {
  color: var(--ks-muted);
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-chip-val {
  color: #f8fafc;
  font-weight: 600;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-chip-cue {
  color: var(--ks-accent);
  font-size: 11px;
  margin-left: 1px;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: rgba(245, 158, 11, 0.12);
  border-bottom: 1px solid rgba(245, 158, 11, 0.34);
  color: #fde68a;
  font-size: 12.5px;
}
#ks-opening-root .ks-opening-notice-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-notice-close {
  flex-shrink: 0;
  border: 1px solid rgba(253, 230, 138, 0.4);
  background: transparent;
  color: #fde68a;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}
#ks-opening-root .ks-opening-body {
  padding: 14px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
#ks-opening-root .ks-opening-section {
  background: rgba(17, 24, 39, 0.72);
  border: 1px solid var(--ks-border);
  border-radius: 12px;
  padding: 14px 16px;
  min-width: 0;
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}
#ks-opening-root .ks-opening-section.is-flash,
#ks-opening-root .ks-opening-money-block.is-flash {
  border-color: var(--ks-theme);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ks-theme) 55%, transparent);
}
#ks-opening-root .ks-opening-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 11px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-sec-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: #f8fafc;
}
#ks-opening-root .ks-opening-sec-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 21px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--ks-theme) 40%, transparent);
}
#ks-opening-root .ks-opening-sec-hint {
  color: var(--ks-muted);
  font-size: 12px;
}
#ks-opening-root .ks-opening-tip-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.38);
  background: rgba(30, 41, 59, 0.78);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 700;
  font-family: inherit;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
#ks-opening-root .ks-opening-tip-btn::after {
  content: "";
  position: absolute;
  inset: -8px;
  border-radius: 999px;
}
#ks-opening-root .ks-opening-tip-btn:hover,
#ks-opening-root .ks-opening-tip-btn.is-open {
  border-color: var(--ks-theme);
  color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 16%, rgba(15, 23, 42, 0.9));
}
#ks-opening-root .ks-opening-tip-callout {
  margin: 0 0 10px;
  padding: 8px 11px;
  border-radius: 8px;
  border-left: 3px solid var(--ks-theme);
  background: rgba(15, 23, 42, 0.88);
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  border-right: 1px solid rgba(148, 163, 184, 0.16);
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-world-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
#ks-opening-root .ks-opening-world-card {
  text-align: left;
  width: 100%;
  min-width: 0;
  padding: 0;
  border-radius: 12px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.85);
  color: var(--ks-text);
  cursor: pointer;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
#ks-opening-root .ks-opening-world-visual {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 152px;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(148, 163, 184, 0.2), rgba(15, 23, 42, 0.94));
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
#ks-opening-root .ks-opening-world-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 25%;
}
#ks-opening-root .ks-opening-world-body {
  padding: 11px 13px 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
#ks-opening-root .ks-opening-world-card:hover {
  border-color: var(--ks-theme);
}
#ks-opening-root .ks-opening-world-card.is-selected {
  border-color: var(--ks-theme);
  box-shadow: 0 0 0 1px var(--ks-theme), 0 8px 20px rgba(2, 6, 23, 0.35);
  background: linear-gradient(145deg, rgba(56, 189, 248, 0.14), rgba(23, 32, 51, 0.92));
}
#ks-opening-root .ks-opening-world-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
#ks-opening-root .ks-opening-world-name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-world-selected-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--ks-theme);
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ks-theme) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--ks-theme) 40%, transparent);
  white-space: nowrap;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-world-tag {
  font-size: 12px;
  color: #cbd5e1;
  margin: 0;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
#ks-opening-root .ks-opening-world-meta-line {
  font-size: 11.5px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 8px;
  margin-bottom: 10px;
}
#ks-opening-root .ks-opening-preset-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  color: var(--ks-text);
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-card.is-selected {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.14);
}
#ks-opening-root .ks-opening-preset-meta {
  flex: 1;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-name {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-preset-role {
  font-size: 11.5px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.7);
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-mode-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 9px;
  margin-bottom: 11px;
}
#ks-opening-root .ks-opening-mode-btn {
  text-align: left;
  padding: 10px 13px;
  border-radius: 10px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  color: var(--ks-text);
  cursor: pointer;
  min-width: 0;
  font-family: inherit;
}
#ks-opening-root .ks-opening-mode-btn.is-active {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.14);
}
#ks-opening-root .ks-opening-mode-btn strong {
  display: block;
  font-size: 13.5px;
  margin-bottom: 2px;
}
#ks-opening-root .ks-opening-mode-btn small {
  display: block;
  color: var(--ks-muted);
  font-size: 11.5px;
}
#ks-opening-root .ks-opening-quote {
  margin-top: 10px;
  padding: 7px 11px;
  border-left: 2px solid color-mix(in srgb, var(--ks-theme) 68%, transparent);
  background: rgba(15, 23, 42, 0.45);
  border-radius: 0 7px 7px 0;
  color: #cbd5e1;
  font-size: 12px;
  line-height: 1.5;
}
#ks-opening-root .ks-opening-money-block {
  margin-top: 12px;
  padding: 11px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.52);
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}
#ks-opening-root .ks-opening-money-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-money-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.66);
}
#ks-opening-root .ks-opening-money-primary-left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 0;
}
#ks-opening-root .ks-opening-money-primary-right {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  margin-left: auto;
}
#ks-opening-root .ks-opening-money-unit {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-rate-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.28);
  background: rgba(14, 116, 144, 0.18);
  color: #bae6fd;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-quick-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-money-chip.is-active {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 22%, rgba(15, 23, 42, 0.94));
  color: #f8fafc;
}
#ks-opening-root .ks-opening-curr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  gap: 8px;
}
#ks-opening-root .ks-opening-curr-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.68);
  min-width: 0;
}
#ks-opening-root .ks-opening-curr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-curr-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e8f0;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-curr-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-gacha-card {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(167, 139, 250, 0.36);
  background: linear-gradient(135deg, rgba(109, 40, 217, 0.16), rgba(15, 23, 42, 0.8));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-gacha-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 210px;
}
#ks-opening-root .ks-opening-gacha-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-gacha-title {
  font-size: 13px;
  font-weight: 700;
  color: #ede9fe;
}
#ks-opening-root .ks-opening-gacha-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(196, 181, 253, 0.42);
  background: rgba(139, 92, 246, 0.22);
  color: #ddd6fe;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-gacha-sub {
  font-size: 11.5px;
  color: #c4b5fd;
  line-height: 1.4;
}
#ks-opening-root .ks-opening-gacha-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-ruler-note {
  font-size: 11px;
  color: #93c5fd;
  opacity: 0.92;
}
#ks-opening-root .ks-opening-persona-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--ks-theme) 28%, rgba(148, 163, 184, 0.2));
  background: rgba(15, 23, 42, 0.62);
  margin-bottom: 10px;
}
#ks-opening-root .ks-opening-persona-info {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #e2e8f0;
  min-width: 0;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-persona-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-step-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 10px 0 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-disp-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-disp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.56);
}
#ks-opening-root .ks-opening-disp-char {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
#ks-opening-root .ks-opening-seg-group {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 5px;
}
#ks-opening-root .ks-opening-seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(23, 32, 51, 0.78);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  font-family: inherit;
  white-space: nowrap;
  cursor: pointer;
}
#ks-opening-root .ks-opening-seg-btn.is-active {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 18%, rgba(15, 23, 42, 0.92));
  color: #f8fafc;
}
#ks-opening-root .ks-opening-seg-btn.is-active.is-danger {
  border-color: rgba(248, 113, 113, 0.55);
  background: rgba(185, 28, 28, 0.24);
  color: #fecaca;
}
#ks-opening-root .ks-opening-handover-box {
  margin-top: 9px;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid rgba(245, 158, 11, 0.28);
  background: rgba(245, 158, 11, 0.08);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-handover-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-worldline-toggle-box {
  margin-top: 9px;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--ks-theme) 28%, rgba(148, 163, 184, 0.24));
  background: rgba(15, 23, 42, 0.56);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  transition: border-color 0.16s ease, background 0.16s ease;
}
#ks-opening-root .ks-opening-worldline-toggle-box.is-checked {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 16%, rgba(15, 23, 42, 0.90));
}
#ks-opening-root .ks-opening-worldline-toggle-label {
  align-items: flex-start;
  min-width: 0;
  max-width: 100%;
  line-height: 1.35;
}
#ks-opening-root .ks-opening-worldline-toggle-title {
  min-width: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-worldline-toggle-desc {
  font-size: 12px;
  line-height: 1.45;
  color: #94a3b8;
  padding-left: 25px;
  min-width: 0;
  overflow-wrap: anywhere;
}
@media (max-width: 480px) {
  #ks-opening-root .ks-opening-worldline-toggle-box {
    padding: 8px 10px;
  }
  #ks-opening-root .ks-opening-worldline-toggle-desc {
    padding-left: 0;
    font-size: 11.5px;
  }
}
#ks-opening-root .ks-opening-npc-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
#ks-opening-root .ks-opening-npc-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(23, 32, 51, 0.72);
  color: #e2e8f0;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}
#ks-opening-root .ks-opening-npc-chip.is-excluded {
  border-color: rgba(248, 113, 113, 0.5);
  background: rgba(185, 28, 28, 0.2);
  color: #fca5a5;
  text-decoration: line-through;
}
#ks-opening-root .ks-opening-note {
  padding: 9px 11px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  font-size: 12px;
}
#ks-opening-root .ks-opening-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 10px;
}
#ks-opening-root .ks-opening-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
#ks-opening-root .ks-opening-field.is-wide {
  grid-column: 1 / -1;
}
#ks-opening-root .ks-opening-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-field-warn {
  font-size: 11.5px;
  color: #fcd34d;
  line-height: 1.4;
}
#ks-opening-root .ks-opening-input,
#ks-opening-root .ks-opening-select,
#ks-opening-root .ks-opening-textarea {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  padding: 7px 10px;
  font-size: 13px;
  font-family: inherit;
}
#ks-opening-root .ks-opening-select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 28px;
  background-image:
    linear-gradient(45deg, transparent 50%, #94a3b8 50%),
    linear-gradient(135deg, #94a3b8 50%, transparent 50%);
  background-position:
    calc(100% - 14px) 50%,
    calc(100% - 9px) 50%;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  cursor: pointer;
}
#ks-opening-root .ks-opening-textarea {
  resize: vertical;
  min-height: 60px;
}
#ks-opening-root .ks-opening-input:focus,
#ks-opening-root .ks-opening-select:focus,
#ks-opening-root .ks-opening-textarea:focus {
  outline: 2px solid var(--ks-theme);
  outline-offset: 1px;
  border-color: var(--ks-theme);
}
#ks-opening-root .ks-opening-select:disabled,
#ks-opening-root .ks-opening-input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
#ks-opening-root .ks-opening-input-narrow {
  width: 72px;
  text-align: center;
}
#ks-opening-root .ks-opening-input.ks-opening-money-input {
  width: 132px;
  flex: 0 0 132px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
#ks-opening-root .ks-opening-input.ks-opening-curr-input {
  width: 92px;
  flex: 0 0 92px;
  padding: 5px 8px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
#ks-opening-root input[type="checkbox"] {
  appearance: none !important;
  -webkit-appearance: none !important;
  -moz-appearance: none !important;
  position: relative;
  width: 16px;
  height: 16px;
  min-width: 16px;
  min-height: 16px;
  margin: 0;
  padding: 0;
  border-radius: 4px;
  border: 1.5px solid rgba(148, 163, 184, 0.52);
  background: rgba(15, 23, 42, 0.94) !important;
  background-image: none !important;
  box-shadow: none !important;
  filter: none !important;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}
#ks-opening-root input[type="checkbox"]::before,
#ks-opening-root input[type="checkbox"]:checked::before {
  content: none !important;
  display: none !important;
}
#ks-opening-root input[type="checkbox"]:checked {
  border-color: var(--ks-theme) !important;
  background: var(--ks-theme) !important;
  background-image: none !important;
}
#ks-opening-root input[type="checkbox"]::after {
  content: none;
  display: none;
}
#ks-opening-root input[type="checkbox"]:checked::after {
  content: "" !important;
  display: block !important;
  position: absolute;
  left: 50%;
  top: 46%;
  width: 4px;
  height: 8px;
  border: solid #082f49;
  border-width: 0 2px 2px 0;
  transform: translate(-50%, -50%) rotate(45deg);
}
#ks-opening-root input[type="checkbox"]:focus-visible {
  outline: 2px solid var(--ks-theme);
  outline-offset: 1px;
}
#ks-opening-root input[type="checkbox"]:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
#ks-opening-root .ks-opening-persona-footer {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed rgba(148, 163, 184, 0.22);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-persona-footer-hint {
  font-size: 11.5px;
  color: var(--ks-muted);
}
#ks-opening-root .ks-opening-accordion {
  margin-top: 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.42);
  overflow: hidden;
}
#ks-opening-root .ks-opening-acc-trigger {
  width: 100%;
  min-height: 38px;
  padding: 8px 12px;
  border: 0;
  background: transparent;
  color: #e2e8f0;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
}
#ks-opening-root .ks-opening-acc-trigger:hover {
  background: rgba(30, 41, 59, 0.42);
}
#ks-opening-root .ks-opening-acc-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#ks-opening-root .ks-opening-acc-right {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-acc-badge {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ks-muted);
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
}
#ks-opening-root .ks-opening-acc-chevron {
  font-size: 11px;
  color: var(--ks-muted);
  transition: transform 0.16s ease;
}
#ks-opening-root .ks-opening-accordion.is-open .ks-opening-acc-chevron {
  transform: rotate(180deg);
}
#ks-opening-root .ks-opening-acc-body {
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
#ks-opening-root .ks-opening-starter-box {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px dashed rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.5);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#ks-opening-root .ks-opening-starter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
#ks-opening-root .ks-opening-comp-toolbar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}
#ks-opening-root .ks-opening-comp-toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-comp-search {
  flex: 1 1 190px;
  min-width: 140px;
}
#ks-opening-root .ks-opening-comp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(270px, 100%), 1fr));
  gap: 10px;
}
#ks-opening-root .ks-opening-comp-card {
  border-radius: 11px;
  border: 1px solid var(--ks-border);
  background: rgba(23, 32, 51, 0.72);
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#ks-opening-root .ks-opening-comp-card.is-present {
  border-color: var(--ks-theme);
  background: rgba(56, 189, 248, 0.09);
}
#ks-opening-root .ks-opening-comp-card.is-excluded {
  opacity: 0.58;
  border-style: dashed;
  border-color: rgba(248, 113, 113, 0.42);
  background: rgba(15, 23, 42, 0.55);
}
#ks-opening-root .ks-opening-comp-head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
#ks-opening-root .ks-opening-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 9px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  color: #ffffff;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-avatar.is-sm {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  font-size: 13px;
}
#ks-opening-root .ks-opening-avatar-monogram {
  position: relative;
  z-index: 1;
  line-height: 1;
}
#ks-opening-root .ks-opening-avatar-img {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
#ks-opening-root .ks-opening-avatar-img[data-ks-crop="fullbody"] {
  object-position: 50% 10%;
  transform: scale(1.4);
  transform-origin: 50% 12%;
}
#ks-opening-root .ks-opening-avatar-img[data-ks-crop="splash"] {
  object-position: 50% 24%;
  transform: scale(1.62);
  transform-origin: 50% 28%;
}
#ks-opening-root .ks-opening-credit-est {
  font-size: 11.5px;
  font-weight: 600;
  color: #7dd3fc;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-wallet-total {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  background: rgba(14, 116, 144, 0.14);
  font-size: 12px;
  color: #bae6fd;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-player-visual-card {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.62);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  min-width: 0;
}
#ks-opening-root .ks-opening-canon-preview-card {
  margin: 0 0 10px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid color-mix(in srgb, var(--ks-theme) 34%, rgba(148, 163, 184, 0.22));
  background: linear-gradient(135deg, color-mix(in srgb, var(--ks-theme) 10%, rgba(15, 23, 42, 0.88)), rgba(15, 23, 42, 0.72));
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  min-width: 0;
}
#ks-opening-root .ks-opening-canon-portrait-frame {
  position: relative;
  width: 92px;
  height: 132px;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.96));
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-canon-portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
#ks-opening-root .ks-opening-canon-portrait-img[data-ks-portrait-kind="standing"],
#ks-opening-root .ks-opening-canon-portrait-img[data-ks-portrait-kind="splash"] {
  object-fit: contain;
  object-position: center center;
}
#ks-opening-root .ks-opening-canon-portrait-fallback {
  font-size: 24px;
  font-weight: 800;
  color: #e2e8f0;
  letter-spacing: 0.04em;
  user-select: none;
}
#ks-opening-root .ks-opening-canon-preview-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
#ks-opening-root .ks-opening-canon-preview-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-canon-preview-summary {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-pv-previews {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-pv-circle {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 999px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-weight: 700;
  font-size: 16px;
}
#ks-opening-root .ks-opening-pv-portrait {
  position: relative;
  width: 52px;
  height: 68px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: linear-gradient(160deg, rgba(14, 165, 233, 0.35), rgba(15, 23, 42, 0.92));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #e2e8f0;
  font-weight: 700;
  font-size: 15px;
}
#ks-opening-root .ks-opening-pv-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
#ks-opening-root .ks-opening-pv-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#ks-opening-root .ks-opening-pv-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-pv-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #f8fafc;
}
#ks-opening-root .ks-opening-pv-status {
  font-size: 11px;
  color: #94a3b8;
}
#ks-opening-root .ks-opening-pv-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-pv-err {
  font-size: 11.5px;
  color: #fca5a5;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-entry-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.56);
  min-width: 0;
}
#ks-opening-root .ks-opening-entry-top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#ks-opening-root .ks-opening-entry-top .ks-opening-select {
  flex: 1 1 180px;
  min-width: 0;
}
#ks-opening-root .ks-opening-subgrid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  min-width: 0;
}
#ks-opening-root .ks-opening-subgrid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  min-width: 0;
}
#ks-opening-root .ks-opening-mini-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
#ks-opening-root .ks-opening-mini-label {
  font-size: 11px;
  color: var(--ks-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
#ks-opening-root .ks-opening-badge-twin {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.25);
  border: 1px solid rgba(56, 189, 248, 0.45);
}
#ks-opening-root .ks-opening-badge-preview {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.4);
}
#ks-opening-root .ks-opening-badge-excluded {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  color: #fecaca;
  background: rgba(185, 28, 28, 0.24);
  border: 1px solid rgba(248, 113, 113, 0.45);
}
#ks-opening-root .ks-opening-comp-info {
  flex: 1;
  min-width: 0;
}
#ks-opening-root .ks-opening-comp-name {
  font-weight: 700;
  font-size: 13.5px;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-sub {
  font-size: 11.5px;
  color: var(--ks-muted);
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-pill-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
#ks-opening-root .ks-opening-comp-pill-toggle.is-checked {
  border-color: var(--ks-theme);
  background: color-mix(in srgb, var(--ks-theme) 20%, rgba(15, 23, 42, 0.9));
  color: #f8fafc;
}
#ks-opening-root .ks-opening-comp-pill-toggle input {
  margin: 0;
  accent-color: var(--ks-theme);
}
#ks-opening-root .ks-opening-comp-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
#ks-opening-root .ks-opening-comp-summary {
  font-size: 12px;
  color: #cbd5e1;
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-neg-hint {
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid rgba(245, 158, 11, 0.36);
  background: rgba(245, 158, 11, 0.1);
  color: #fde68a;
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-comp-range-hint {
  font-size: 11px;
  color: var(--ks-muted);
}
#ks-opening-root .ks-opening-comp-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}
#ks-opening-root .ks-opening-stepper {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 5px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.65);
}
#ks-opening-root .ks-opening-stepper-lbl {
  font-size: 11.5px;
  color: var(--ks-muted);
  padding: 0 2px;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-stepper-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 5px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(30, 41, 59, 0.88);
  color: #e2e8f0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}
#ks-opening-root .ks-opening-num-input {
  width: 52px;
  padding: 3px 4px;
  border-radius: 5px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(15, 23, 42, 0.94);
  color: #f8fafc;
  font-size: 12px;
  font-family: inherit;
  text-align: center;
}
#ks-opening-root .ks-opening-stage-tag {
  font-size: 11px;
  color: var(--ks-theme);
  padding: 0 3px;
  white-space: nowrap;
}
#ks-opening-root .ks-opening-comp-form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-comp-expand-btn {
  margin-top: 10px;
  width: 100%;
  padding: 8px 14px;
  white-space: normal;
  line-height: 1.35;
  text-align: center;
  border-style: dashed;
  border-color: rgba(148, 163, 184, 0.36);
  background: rgba(15, 23, 42, 0.45);
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-toggle-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #f8fafc;
  min-height: 28px;
}
#ks-opening-root .ks-opening-rule-list {
  display: flex;
  flex-direction: column;
}
#ks-opening-root .ks-opening-rule-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 0;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
#ks-opening-root .ks-opening-rule-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
#ks-opening-root .ks-opening-rule-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-footer {
  position: sticky;
  bottom: 0;
  z-index: 30;
  padding: 10px 18px;
  border-radius: 0 0 15px 15px;
  border-top: 1px solid rgba(148, 163, 184, 0.34);
  background: #0b1120 !important;
  background-color: #0b1120 !important;
  opacity: 1 !important;
  isolation: isolate;
  box-shadow: 0 -14px 32px rgba(2, 6, 23, 0.85);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#ks-opening-root .ks-opening-footer::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -18px;
  height: 18px;
  background: linear-gradient(to top, rgba(11, 17, 32, 0.94), rgba(11, 17, 32, 0));
  pointer-events: none;
}
#ks-opening-root .ks-opening-footer .ks-opening-btn {
  background: #1e293b;
}
#ks-opening-root .ks-opening-footer .ks-opening-btn-ghost {
  background: #141e33;
  border-color: rgba(148, 163, 184, 0.28);
}
#ks-opening-root .ks-opening-footer .ks-opening-btn-danger-ghost {
  background: #23141c;
  border-color: rgba(248, 113, 113, 0.38);
  color: #fca5a5;
}
#ks-opening-root #ks-opening-reset {
  margin-right: 10px;
}
#ks-opening-root .ks-opening-autosend-short {
  display: none;
}
#ks-opening-root .ks-opening-footer .ks-opening-btn-primary {
  border-color: var(--ks-theme);
  background: linear-gradient(135deg, var(--ks-theme), #0284c7);
  color: #082f49;
}
#ks-opening-root .ks-opening-status {
  font-size: 12px;
  color: #93c5fd;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-status.is-error {
  color: var(--ks-danger);
  font-weight: 600;
}
#ks-opening-root .ks-opening-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 7px 14px;
  border-radius: 9px;
  border: 1px solid var(--ks-border);
  background: rgba(30, 41, 59, 0.9);
  color: #f8fafc;
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  white-space: nowrap;
  cursor: pointer;
}
#ks-opening-root .ks-opening-btn-primary {
  border-color: var(--ks-theme);
  background: linear-gradient(135deg, var(--ks-theme), #0284c7);
  color: #082f49;
}
#ks-opening-root .ks-opening-btn-ghost {
  border-color: rgba(148, 163, 184, 0.22);
  background: transparent;
  color: #cbd5e1;
}
#ks-opening-root .ks-opening-btn-danger-ghost {
  border-color: rgba(248, 113, 113, 0.34);
  background: rgba(185, 28, 28, 0.12);
  color: #fca5a5;
}
#ks-opening-root .ks-opening-btn-danger,
#ks-opening-modal-overlay .ks-opening-btn-danger {
  border-color: rgba(248, 113, 113, 0.55);
  background: rgba(185, 28, 28, 0.85);
  color: #fef2f2;
}
#ks-opening-root .ks-opening-btn-sm {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 12px;
  border-radius: 7px;
}
#ks-opening-root .ks-opening-btn-xs {
  min-height: 26px;
  padding: 2px 8px;
  font-size: 11.5px;
  border-radius: 6px;
}
#ks-opening-root .ks-opening-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
#ks-opening-root .ks-opening-dep-bar {
  padding: 10px 16px;
  border-bottom: 1px solid var(--ks-border);
  background: rgba(15, 23, 42, 0.86);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-dep-bar.is-ok {
  background: rgba(16, 185, 129, 0.08);
  border-bottom-color: rgba(52, 211, 153, 0.26);
}
#ks-opening-root .ks-opening-dep-bar.is-warn {
  background: rgba(245, 158, 11, 0.12);
  border-bottom-color: rgba(245, 158, 11, 0.34);
}
#ks-opening-root .ks-opening-dep-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-dep-summary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e8f0;
  min-width: 0;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-dep-bar.is-ok .ks-opening-dep-summary { color: #6ee7b7; }
#ks-opening-root .ks-opening-dep-bar.is-warn .ks-opening-dep-summary { color: #fde68a; }
#ks-opening-root .ks-opening-dep-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  gap: 8px;
}
#ks-opening-root .ks-opening-dep-item {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.72);
  font-size: 12px;
  min-width: 0;
}
#ks-opening-root .ks-opening-dep-item.is-ok { border-color: rgba(52, 211, 153, 0.35); }
#ks-opening-root .ks-opening-dep-item.is-warn { border-color: rgba(245, 158, 11, 0.45); }
#ks-opening-root .ks-opening-dep-item-title {
  font-weight: 700;
  color: #f8fafc;
  margin-bottom: 2px;
}
#ks-opening-root .ks-opening-dep-item.is-ok .ks-opening-dep-item-title { color: #6ee7b7; }
#ks-opening-root .ks-opening-dep-item.is-warn .ks-opening-dep-item-title { color: #fde68a; }
#ks-opening-root .ks-opening-dep-item-detail {
  color: var(--ks-muted);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-dep-item-hint {
  margin-top: 4px;
  color: #fcd34d;
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-toast {
  margin: 10px 16px 0;
  padding: 8px 10px 8px 12px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(14, 116, 144, 0.22);
  color: #e0f2fe;
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  overflow-wrap: anywhere;
}
#ks-opening-root .ks-opening-toast-msg {
  flex: 1;
  min-width: 0;
}
#ks-opening-root .ks-opening-toast-close {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid rgba(224, 242, 254, 0.28);
  background: rgba(15, 23, 42, 0.45);
  color: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
#ks-opening-root .ks-opening-toast.is-error {
  border-color: rgba(248, 113, 113, 0.5);
  background: rgba(185, 28, 28, 0.22);
  color: #fecaca;
}
#ks-opening-root .ks-opening-dep-bar[hidden],
#ks-opening-root .ks-opening-preset-bar[hidden],
#ks-opening-root .ks-opening-toast[hidden] {
  display: none !important;
}
#ks-opening-root .ks-opening-preset-bar {
  background: rgba(17, 24, 39, 0.78);
  border: 1px solid var(--ks-border);
  border-radius: 11px;
  padding: 9px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-top {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-drawer {
  padding-top: 8px;
  border-top: 1px dashed rgba(148, 163, 184, 0.2);
}
#ks-opening-root .ks-opening-preset-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 0;
}
#ks-opening-root .ks-opening-preset-select {
  flex: 1 1 190px;
  min-width: 0;
}
#ks-opening-root .ks-opening-custom-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-custom-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-custom-row {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) minmax(150px, 2fr) auto;
  gap: 7px;
  align-items: center;
  min-width: 0;
}
#ks-opening-root .ks-opening-custom-row.is-item-row {
  grid-template-columns: minmax(100px, 1.1fr) 72px minmax(130px, 1.8fr) auto;
}
#ks-opening-root .ks-opening-rel-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.56);
}
#ks-opening-root .ks-opening-rel-row {
  display: grid;
  grid-template-columns: minmax(195px, 1.3fr) minmax(150px, 1.7fr) auto;
  gap: 7px;
  align-items: center;
  min-width: 0;
}
#ks-opening-root .ks-opening-rel-target-col {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
#ks-opening-root .ks-opening-preview-panel {
  border-top: 1px solid var(--ks-border);
  background: #0b1120;
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#ks-opening-root .ks-opening-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-preview-title {
  font-size: 13px;
  font-weight: 700;
  color: #e2e8f0;
}
#ks-opening-root .ks-opening-preview-area {
  width: 100%;
  min-height: 140px;
  max-height: 300px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.94);
  color: #e2e8f0;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.55;
  font-family: inherit;
  resize: vertical;
}
#ks-opening-root .ks-opening-footer-main {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-footer-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#ks-opening-root .ks-opening-autosend-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e8f0;
  cursor: pointer;
}
#ks-opening-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: auto;
  bottom: auto;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 99982;
  background: rgba(2, 6, 23, 0.76);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
}
#ks-opening-modal-overlay .ks-opening-modal-dialog {
  width: min(440px, calc(100vw - 32px));
  max-height: 82dvh;
  overflow-y: auto;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: linear-gradient(155deg, #0f172a 0%, #111827 100%);
  box-shadow: 0 22px 54px rgba(2, 6, 23, 0.65);
  padding: 18px;
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
}
#ks-opening-modal-overlay .ks-opening-modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}
#ks-opening-modal-overlay .ks-opening-modal-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #cbd5e1;
  overflow-wrap: anywhere;
}
#ks-opening-modal-overlay .ks-opening-input {
  width: 100%;
  box-sizing: border-box;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.36);
  background: rgba(15, 23, 42, 0.94);
  color: #f8fafc;
  padding: 9px 11px;
  font-size: 13.5px;
  font-family: inherit;
}
#ks-opening-modal-overlay .ks-opening-modal-error {
  min-height: 16px;
  font-size: 12px;
  color: #fca5a5;
}
#ks-opening-modal-overlay .ks-opening-modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
#ks-opening-modal-overlay .ks-opening-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 7px 14px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.92);
  color: #f8fafc;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
#ks-opening-modal-overlay .ks-opening-btn-primary {
  border-color: #38bdf8;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #082f49;
}
#ks-opening-root .ks-opening-btn-warning,
#ks-opening-modal-overlay .ks-opening-btn-warning {
  border-color: rgba(251, 191, 36, 0.82);
  background: rgba(146, 64, 14, 0.88);
  color: #fef3c7;
}
#ks-opening-root .ks-opening-btn-warning:hover,
#ks-opening-modal-overlay .ks-opening-btn-warning:hover {
  border-color: rgba(252, 211, 77, 0.95);
  background: rgba(180, 83, 9, 0.92);
  color: #fffbeb;
}
#ks-opening-root.is-locked .ks-opening-locked-card {
  padding: 15px 17px;
  border-radius: 14px;
  border: 1px solid rgba(52, 211, 153, 0.38);
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0.95));
  display: flex;
  flex-direction: column;
  gap: 11px;
}
#ks-opening-root.is-locked .ks-opening-locked-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
#ks-opening-root.is-locked .ks-opening-locked-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.42);
  color: #6ee7b7;
  font-size: 12px;
  font-weight: 700;
}
#ks-opening-root.is-locked .ks-opening-locked-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(175px, 100%), 1fr));
  gap: 8px;
}
#ks-opening-root.is-locked .ks-opening-locked-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
  min-width: 0;
}
#ks-opening-root.is-locked .ks-opening-locked-item span {
  display: block;
  font-size: 11.5px;
  color: var(--ks-muted);
}
#ks-opening-root.is-locked .ks-opening-locked-item strong {
  display: block;
  font-size: 13px;
  color: #f8fafc;
  overflow-wrap: anywhere;
}
@media (max-width: 640px) {
  #ks-opening-root .ks-opening-shell { border-radius: 10px; }
  #ks-opening-root .ks-opening-header { padding: 10px 12px 9px; border-radius: 9px 9px 0 0; }
  #ks-opening-root .ks-opening-header-top {
    flex-wrap: nowrap;
    gap: 6px;
    margin-bottom: 7px;
  }
  #ks-opening-root .ks-opening-title { font-size: 16px; white-space: nowrap; }
  #ks-opening-root .ks-opening-dep-pill { min-height: 24px; padding: 1px 8px; font-size: 11px; }
  #ks-opening-root .ks-opening-ribbon { gap: 5px; }
  #ks-opening-root .ks-opening-chip {
    padding: 3px 8px;
    font-size: 11.5px;
    max-width: 100%;
  }
  #ks-opening-root .ks-opening-chip-val {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  #ks-opening-root .ks-opening-body { padding: 0; gap: 0; }
  #ks-opening-root .ks-opening-preset-bar {
    border: none;
    border-radius: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    padding: 8px 12px;
    background: rgba(15, 23, 42, 0.58);
  }
  #ks-opening-root .ks-opening-section {
    border: none;
    border-radius: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.14);
    background: transparent;
    padding: 12px 12px;
  }
  #ks-opening-root .ks-opening-world-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  #ks-opening-root .ks-opening-world-visual { max-height: 120px; }
  #ks-opening-root .ks-opening-preset-top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 6px;
    align-items: center;
  }
  #ks-opening-root .ks-opening-preset-top .ks-opening-preset-select {
    order: -1;
    grid-column: 1 / -1;
    width: 100%;
    padding: 6px 28px 6px 9px;
    font-size: 12.5px;
  }
  #ks-opening-root .ks-opening-preset-top .ks-opening-btn {
    width: 100%;
    min-width: 0;
    min-height: 32px;
    padding: 4px 6px;
    font-size: 12px;
  }
  #ks-opening-root .ks-opening-preset-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    align-items: stretch;
  }
  #ks-opening-root .ks-opening-preset-select,
  #ks-opening-root #ks-preset-delete {
    grid-column: 1 / -1;
    width: 100%;
  }
  #ks-opening-root .ks-opening-preset-row .ks-opening-btn {
    width: 100%;
    min-width: 0;
    padding: 6px 8px;
    white-space: nowrap;
  }
  #ks-opening-root .ks-opening-custom-row,
  #ks-opening-root .ks-opening-custom-row.is-item-row,
  #ks-opening-root .ks-opening-rel-row,
  #ks-opening-root .ks-opening-player-visual-card,
  #ks-opening-root .ks-opening-subgrid-3,
  #ks-opening-root .ks-opening-subgrid-2 {
    grid-template-columns: 1fr;
  }
  #ks-opening-root .ks-opening-preview-panel { padding: 10px 12px; }
  #ks-opening-root .ks-opening-footer {
    padding: 8px 12px;
    border-radius: 0 0 9px 9px;
  }
  #ks-opening-root .ks-opening-footer-main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 6px;
  }
  #ks-opening-root .ks-opening-footer .ks-opening-actions {
    display: contents;
  }
  #ks-opening-root .ks-opening-footer-left {
    flex-wrap: nowrap;
    gap: 4px;
    min-width: 0;
  }
  #ks-opening-root .ks-opening-autosend-label {
    font-size: 12px;
    gap: 5px;
    white-space: nowrap;
  }
  #ks-opening-root .ks-opening-actions { width: 100%; }
  #ks-opening-root .ks-opening-btn { flex: 1 1 auto; min-height: 38px; white-space: nowrap; }
  #ks-opening-root .ks-opening-btn.ks-opening-btn-xs {
    flex: 0 0 auto;
    width: auto;
    min-height: 28px;
    padding: 3px 9px;
  }
  #ks-opening-root #ks-opening-reset,
  #ks-opening-root #ks-opening-preview-toggle {
    flex: 0 0 auto;
    min-height: 30px;
    padding: 4px 9px;
    font-size: 12px;
    margin-right: 0;
  }
  #ks-opening-root .ks-opening-autosend-full {
    display: none;
  }
  #ks-opening-root .ks-opening-autosend-short {
    display: inline;
  }
  #ks-opening-root #ks-opening-lock {
    grid-column: 1 / -1;
    width: 100%;
    min-height: 38px;
  }
  #ks-opening-root #ks-comp-expand-all {
    white-space: normal;
    line-height: 1.35;
    padding: 8px 14px;
  }
}
@media (max-width: 520px) {
  #ks-opening-root .ks-opening-header-top {
    flex-wrap: wrap;
    align-items: center;
    row-gap: 6px;
    column-gap: 8px;
  }
  #ks-opening-root .ks-opening-title-group {
    flex: 1 0 100%;
    min-width: 0;
    overflow: visible;
  }
  #ks-opening-root .ks-opening-header-actions {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
    gap: 6px;
  }
}
@media (max-width: 400px) {
  #ks-opening-root .ks-opening-header { padding: 8px 9px 8px; }
  #ks-opening-root .ks-opening-section { padding: 10px 9px; }
  #ks-opening-root .ks-opening-preset-bar { padding: 7px 9px; }
  #ks-opening-root .ks-opening-money-block,
  #ks-opening-root .ks-opening-gacha-card { padding: 8px 9px; }
  #ks-opening-root .ks-opening-footer { padding: 7px 9px; }
  #ks-opening-root .ks-opening-worldline-toggle-label { gap: 6px; font-size: 12px; letter-spacing: -0.02em; }
  #ks-opening-root .ks-opening-header-top { flex-wrap: wrap; row-gap: 5px; column-gap: 6px; }
  #ks-opening-root .ks-opening-title-group { flex: 1 0 100%; min-width: 0; overflow: visible; }
  #ks-opening-root .ks-opening-ver-tag { display: none; }
  #ks-opening-root .ks-opening-title { font-size: 14.5px; white-space: nowrap; }
  #ks-opening-root .ks-opening-header-actions { width: 100%; justify-content: flex-start; flex-wrap: wrap; gap: 5px; }
  #ks-opening-root .ks-opening-preset-pill,
  #ks-opening-root .ks-opening-dep-pill {
    padding: 1px 6px;
    font-size: 10.5px;
    flex-shrink: 0;
    white-space: nowrap;
  }
  #ks-opening-root .ks-opening-canon-preview-card {
    grid-template-columns: 74px minmax(0, 1fr);
    gap: 9px;
    padding: 8px 9px;
  }
  #ks-opening-root .ks-opening-canon-portrait-frame {
    width: 74px;
    height: 108px;
  }
  #ks-opening-root .ks-opening-comp-card { padding: 8px 9px; gap: 7px; }
  #ks-opening-root .ks-opening-comp-head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    column-gap: 8px;
    row-gap: 4px;
    align-items: center;
  }
  #ks-opening-root .ks-opening-comp-info { display: contents; }
  #ks-opening-root .ks-opening-comp-name {
    grid-column: 2;
    grid-row: 1;
    font-size: 13px;
    line-height: 1.3;
  }
  #ks-opening-root .ks-opening-comp-head > .ks-opening-comp-pill-toggle,
  #ks-opening-root .ks-opening-comp-head > button {
    grid-column: 3;
    grid-row: 1;
    padding: 2px 7px;
    min-height: 26px;
    font-size: 11px;
  }
  #ks-opening-root .ks-opening-comp-sub {
    grid-column: 1 / -1;
    grid-row: 2;
    font-size: 11.5px;
    line-height: 1.4;
  }
  #ks-opening-root #ks-rules-accordion .ks-opening-acc-trigger {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 8px 10px;
  }
  #ks-opening-root #ks-rules-accordion .ks-opening-acc-right {
    width: 100%;
    justify-content: space-between;
  }
  #ks-opening-root #ks-rules-accordion .ks-opening-acc-badge {
    white-space: normal;
    text-align: left;
    line-height: 1.35;
  }
  #ks-opening-root .ks-opening-footer-main { gap: 4px; }
  #ks-opening-root .ks-opening-footer-left { gap: 3px; }
  #ks-opening-root .ks-opening-autosend-label {
    font-size: 11px;
    gap: 4px;
    min-width: 0;
  }
  #ks-opening-root .ks-opening-footer .ks-opening-tip-btn {
    width: 16px;
    height: 16px;
    font-size: 10px;
    flex-shrink: 0;
  }
  #ks-opening-root .ks-opening-footer .ks-opening-btn,
  #ks-opening-root #ks-opening-reset,
  #ks-opening-root #ks-opening-preview-toggle {
    padding: 4px 6px;
    font-size: 11px;
  }
  #ks-opening-root #ks-opening-lock {
    padding: 8px 12px;
    font-size: 13px;
  }
}
`;

  function ensureStyles() {
    if (!DOC) return;
    const existing = typeof DOC.getElementById === 'function' ? DOC.getElementById(STYLE_ID) : null;
    if (existing) {
      if (existing.textContent !== OPENING_CSS) existing.textContent = OPENING_CSS;
      return;
    }
    const style = DOC.createElement('style');
    style.id = STYLE_ID;
    style.textContent = OPENING_CSS;
    const target = DOC.head || DOC.documentElement || DOC.body;
    if (target) target.appendChild(style);
  }

  function removeStyles() {
    if (!DOC) return;
    const existing = typeof DOC.getElementById === 'function'
      ? DOC.getElementById(STYLE_ID)
      : DOC.querySelector?.(`#${STYLE_ID}`);
    if (existing) removeNode(existing);
  }

  // ---------------------------------------------------------------------------
  // 10. Read-Only Regex Notice Detection (ZERO tampering with ST settings!)
  // ---------------------------------------------------------------------------
  function shouldShowRegexNotice() {
    if (regexNoticeDismissed || !DOC) return false;
    try {
      if (typeof HOST?.__KS_CONSOLE__?.isRegexNoticeNeeded === 'function') {
        return Boolean(HOST.__KS_CONSOLE__.isRegexNoticeNeeded());
      }
    } catch {}
    try {
      const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
      const rawText = safeText(floor0?.textContent || '');
      if (rawText.includes('<StatusPlaceHolderImpl/>')) return true;
    } catch {}
    return false;
  }

  // ---------------------------------------------------------------------------
  // 11. Lobby UI Rendering (pure DOM creation, fully responsive)
  // ---------------------------------------------------------------------------
  function findMountNode() {
    if (!DOC) return null;
    const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
    if (floor0) {
      const inFloor0 = floor0.querySelector?.(`#${MOUNT_ID}`)
        || floor0.querySelector?.('[data-ks-opening="1"]');
      if (inFloor0) return inFloor0;
    }
    return DOC.getElementById?.(MOUNT_ID)
      || DOC.querySelector?.(`#${MOUNT_ID}`)
      || DOC.querySelector?.('[data-ks-opening="1"]')
      || null;
  }

  function hideFallbackNotice() {
    if (!DOC) return;
    const shell = DOC.getElementById?.(SHELL_ID) || DOC.querySelector?.(`#${SHELL_ID}`);
    const floor0 = DOC.querySelector?.('.mes[mesid="0"] .mes_text');
    const seen = new Set();
    [shell, floor0].filter(Boolean).forEach(container => {
      const nodes = typeof container.querySelectorAll === 'function'
        ? [...container.querySelectorAll('.ks-fallback, .custom-ks-fallback')]
        : [
          container.querySelector?.('.ks-fallback'),
          container.querySelector?.('.custom-ks-fallback'),
        ].filter(Boolean);
      nodes.forEach(node => {
        if (!node || seen.has(node)) return;
        seen.add(node);
        node.hidden = true;
        if (node.style) node.style.display = 'none';
      });
    });
  }

  function makeField(labelText, control, wide = false, tipNode = null) {
    const wrap = el(tipNode ? 'div' : 'label', `ks-opening-field${wide ? ' is-wide' : ''}`);
    const lbl = el(tipNode ? 'div' : 'span', 'ks-opening-label');
    if (tipNode && control?.id) {
      const lblTag = el('label', '', labelText);
      lblTag.setAttribute('for', control.id);
      lbl.appendChild(lblTag);
      lbl.appendChild(tipNode);
    } else {
      lbl.textContent = labelText;
    }
    wrap.appendChild(lbl);
    wrap.appendChild(control);
    return wrap;
  }

  function makeInput(id, fieldName, value, placeholder = '', type = 'text') {
    const input = el('input', 'ks-opening-input');
    input.id = id;
    input.type = type;
    input.value = safeText(value);
    if (placeholder) input.placeholder = placeholder;
    input.setAttribute('data-ks-field', fieldName);
    return input;
  }

  function makeTextarea(id, fieldName, value, placeholder = '', rows = 2) {
    const area = el('textarea', 'ks-opening-textarea');
    area.id = id;
    area.rows = rows;
    area.value = safeText(value);
    if (placeholder) area.placeholder = placeholder;
    area.setAttribute('data-ks-field', fieldName);
    return area;
  }

  function closeAllTooltips(rootNode = activeRoot) {
    activeTipId = '';
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
    rootNode.querySelectorAll('[data-ks-tip-callout]').forEach(box => {
      box.hidden = true;
    });
    rootNode.querySelectorAll('[data-ks-tip-trigger]').forEach(btn => {
      btn.setAttribute('aria-expanded', 'false');
      if (btn.classList) btn.classList.remove('is-open');
    });
  }

  function makeTooltipPair(tipId, tipText, rootRefGetter) {
    const callout = el('div', 'ks-opening-tip-callout', tipText);
    callout.setAttribute('data-ks-tip-callout', tipId);
    callout.setAttribute('role', 'note');
    callout.hidden = activeTipId !== tipId;

    const btn = el('button', `ks-opening-tip-btn${activeTipId === tipId ? ' is-open' : ''}`, '?');
    btn.type = 'button';
    btn.setAttribute('data-ks-tip-trigger', tipId);
    btn.setAttribute('aria-label', '展开说明');
    btn.setAttribute('aria-expanded', activeTipId === tipId ? 'true' : 'false');
    onUi(btn, 'click', ev => {
      ev?.preventDefault?.();
      ev?.stopPropagation?.();
      const willOpen = activeTipId !== tipId;
      closeAllTooltips(rootRefGetter?.() || activeRoot);
      if (willOpen) {
        activeTipId = tipId;
        callout.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        if (btn.classList) btn.classList.add('is-open');
      }
    });
    return { btn, callout };
  }

  function makeSection(badgeText, titleText, hintText = '', id = '', tipCfg = null) {
    const sec = el('section', 'ks-opening-section');
    if (id) sec.id = id;
    const head = el('div', 'ks-opening-sec-head');
    const title = el('h3', 'ks-opening-sec-title');
    title.appendChild(el('span', 'ks-opening-sec-badge', badgeText));
    title.appendChild(el('span', '', titleText));
    let tipPair = null;
    if (tipCfg && tipCfg.id && tipCfg.text) {
      tipPair = makeTooltipPair(tipCfg.id, tipCfg.text, tipCfg.getRoot);
      title.appendChild(tipPair.btn);
    }
    head.appendChild(title);
    if (hintText) {
      head.appendChild(el('span', 'ks-opening-sec-hint', hintText));
    }
    sec.appendChild(head);
    if (tipPair) sec.appendChild(tipPair.callout);
    return sec;
  }

  function makeAccordion(key, titleText, badgeText, bodyBuilder, options = {}) {
    const isOpen = openAccordions.has(key);
    const wrap = el('div', `ks-opening-accordion${isOpen ? ' is-open' : ''}`);
    wrap.setAttribute('data-ks-accordion', key);
    if (options.id) wrap.id = options.id;

    const trigger = el('button', 'ks-opening-acc-trigger');
    trigger.type = 'button';
    trigger.setAttribute('data-ks-accordion-trigger', key);
    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    const left = el('span', 'ks-opening-acc-left');
    left.appendChild(el('span', '', titleText));
    const right = el('span', 'ks-opening-acc-right');
    const badgeEl = el('span', 'ks-opening-acc-badge', badgeText || '');
    badgeEl.hidden = !badgeText;
    const chevron = el('span', 'ks-opening-acc-chevron', '▾');
    appendAll(right, [badgeEl, chevron]);
    appendAll(trigger, [left, right]);

    const bodyEl = el('div', 'ks-opening-acc-body');
    bodyEl.setAttribute('data-ks-accordion-body', key);
    bodyEl.hidden = !isOpen;

    const setOpen = next => {
      const openFlag = Boolean(next);
      if (openFlag) openAccordions.add(key);
      else openAccordions.delete(key);
      bodyEl.hidden = !openFlag;
      trigger.setAttribute('aria-expanded', openFlag ? 'true' : 'false');
      if (wrap.classList) wrap.classList.toggle('is-open', openFlag);
    };

    const setBadge = text => {
      const clean = safeText(text).trim();
      badgeEl.textContent = clean;
      badgeEl.hidden = !clean;
    };

    onUi(trigger, 'click', () => setOpen(!openAccordions.has(key)));

    wrap.appendChild(trigger);
    wrap.appendChild(bodyEl);
    if (typeof bodyBuilder === 'function') {
      bodyBuilder(bodyEl, { setBadge, setOpen });
    }
    return { wrap, trigger, badgeEl, bodyEl, setOpen, setBadge };
  }

  function bindNumericDraftInput(inputEl, opts = {}, binder = onUi) {
    const min = Number.isFinite(opts.min) ? opts.min : 0;
    const max = Number.isFinite(opts.max) ? opts.max : 999999999;
    const fallback = Number.isFinite(opts.fallback) ? opts.fallback : min;
    binder(inputEl, 'input', () => {
      const raw = safeText(inputEl.value).trim();
      if (raw === '' || (min < 0 && raw === '-')) return;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return;
      const clamped = Math.max(min, Math.min(max, Math.trunc(parsed)));
      opts.onValid?.(clamped);
    });
    const commit = () => {
      const val = clampInt(inputEl.value, min, max, fallback);
      inputEl.value = String(val);
      opts.onValid?.(val);
      opts.onCommit?.(val);
    };
    binder(inputEl, 'blur', commit);
    binder(inputEl, 'change', commit);
    return inputEl;
  }

  function scrollAndFlashSection(targetId, accordionKey = '', focusId = '') {
    if (!activeRoot) return;
    if (accordionKey) {
      openAccordions.add(accordionKey);
      const acc = activeRoot.querySelector?.(`[data-ks-accordion="${accordionKey}"]`);
      if (acc) {
        if (acc.classList) acc.classList.add('is-open');
        const tr = acc.querySelector?.(`[data-ks-accordion-trigger="${accordionKey}"]`);
        const bd = acc.querySelector?.(`[data-ks-accordion-body="${accordionKey}"]`);
        if (tr) tr.setAttribute('aria-expanded', 'true');
        if (bd) bd.hidden = false;
      }
    }
    const target = byId(activeRoot, targetId);
    if (target) {
      try {
        target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      } catch {}
      if (target.classList) {
        target.classList.add('is-flash');
        scheduleTimer(() => {
          try {
            target.classList?.remove('is-flash');
          } catch {}
        }, 1100);
      }
    }
    if (focusId) {
      const ctrl = byId(activeRoot, focusId);
      if (ctrl && typeof ctrl.focus === 'function') {
        try {
          ctrl.focus();
          if (typeof ctrl.select === 'function') ctrl.select();
        } catch {}
      }
    }
  }

  function summarizeIdentityChip(world, playedProtag) {
    if (draft.identityMode === 'canon' && playedProtag) {
      return `扮演 · ${playedProtag.defaultName || playedProtag.name}`;
    }
    const canonList = getCanonProtagonistsForDisposition(world);
    let excludedN = 0;
    let replacedN = 0;
    canonList.forEach(p => {
      const cid = p.charId || p.id;
      const disp = draft.protagonistDispositions?.[cid] || 'keep';
      if (disp === 'exclude') excludedN += 1;
      else if (disp === 'replace') replacedN += 1;
    });
    if (excludedN > 0) return `自建 · 剔除 ${excludedN} 主角`;
    if (replacedN > 0) return '自建 · 承接主角位';
    return '自建 · 与主角共存';
  }

  function hasEditablePersonaContent(d) {
    if (!d || typeof d !== 'object') return false;
    const hostName = getHostUserName();
    const name = safeText(d.playerName).trim();
    const hasCustomName = Boolean(name && name !== hostName && name !== '旅人');
    const gender = safeText(d.gender).trim();
    const hasGender = Boolean(gender && gender !== '未指定' && gender !== '未设定' && gender !== '未知');
    const hasAge = Number.isFinite(Number(d.age)) && Math.trunc(Number(d.age)) !== 18;
    const hasText = [
      d.raceOrigin,
      d.personality,
      d.appearance,
      d.outfitTop,
      d.outfitBottom,
      d.outfitAccessory,
      d.outfitOther,
      d.speechStyle,
      d.playerVisualUrl,
      d.playerVisualLocalId,
    ].some(v => Boolean(safeText(v).trim()));
    return hasCustomName || hasGender || hasAge || hasText;
  }

  function buildOpeningToastNode() {
    const toast = el('div', `ks-opening-toast${activeToastError ? ' is-error' : ''}${activeToastMessage ? ' is-visible' : ''}`);
    toast.id = 'ks-opening-toast';
    toast.setAttribute('role', 'status');
    toast.hidden = !activeToastMessage;
    if (toast.style) toast.style.display = activeToastMessage ? '' : 'none';
    const msgSpan = el('span', 'ks-opening-toast-msg', activeToastMessage);
    msgSpan.id = 'ks-opening-toast-msg';
    const closeBtn = el('button', 'ks-opening-toast-close', '×');
    closeBtn.type = 'button';
    closeBtn.id = 'ks-opening-toast-close';
    closeBtn.setAttribute('aria-label', '关闭提示');
    onUi(closeBtn, 'click', () => dismissOpeningToast());
    appendAll(toast, [msgSpan, closeBtn]);
    if (activeToastMessage && !toastTimerEntry) {
      toastTimerEntry = scheduleTimer(() => dismissOpeningToast(), 3600);
    }
    return toast;
  }

  function formatHumanLockedIdentity(stat) {
    const name = safeText(stat?.身份?.姓名 || '旅人');
    const mode = safeText(stat?.世界线?.原著主角处理模式 || '');
    const excludedCount = Array.isArray(stat?.世界线?.排除角色ID列表) ? stat.世界线.排除角色ID列表.length : 0;
    if (mode === '扮演原著主角') return `${name} · 扮演原著主角`;
    if (excludedCount > 0) return `${name} · 自建角色（剔除 ${excludedCount} 位）`;
    if (mode === '存在且顶替') return `${name} · 自建角色（顶替主角戏份）`;
    if (mode === '存在且不顶替') return `${name} · 自建角色（与原著主角共存）`;
    if (mode === '不存在') return `${name} · 自建角色（主角缺席）`;
    return `${name} · 自建角色`;
  }

  function updateTopSummaryChips() {
    if (!activeRoot) return;
    const world = getWorldById(draft.worldId);
    const chapter = resolveDefaultChapterObj(world, draft.chapterNum);
    const currency = getWorldCurrency(world);
    const isFreeMode = draft.playMode === 'free';
    const protags = getWorldProtagonists(world);
    const playedProtag = draft.identityMode === 'canon'
      ? (protags.find(p => p.id === draft.playedProtagonistId && p.isCanon) || protags.find(p => p.isCanon) || null)
      : null;
    const playedCharId = playedProtag ? (playedProtag.charId || playedProtag.id) : '';
    const excludedSet = getExcludedCharIdSet(draft, world);
    const companions = getCharactersForView(world.id, isFreeMode, playedCharId, chapter.num);
    const selectedCompCount = companions.filter(ch => !excludedSet.has(ch.id) && draft.companions[ch.id]?.present).length;

    const setChip = (id, value) => {
      const node = byId(activeRoot, id);
      const valEl = node?.querySelector?.('.ks-opening-chip-val');
      if (valEl) valEl.textContent = value;
    };
    setChip('ks-chip-world', world.name || world.id);
    setChip('ks-chip-mode', isFreeMode ? '自由模式' : `主线 · ${chapter.title}`);
    setChip('ks-chip-identity', summarizeIdentityChip(world, playedProtag));
    setChip('ks-chip-money', `${fmtGroupedInt(clampInt(draft.initialMoney, 0, 999999999, resolveWorldDefaultMoney(world)))} ${currency.primaryName}`);
    setChip('ks-chip-companions', `${selectedCompCount} 位`);
  }

  function isPlaceholderDraftValue(key, value) {
    const text = safeText(value).trim();
    if (!text) return true;
    if (key === 'gender' && (text === '未指定' || text === '未设定' || text === '未知')) return true;
    if (key === 'playerName' && text === getHostUserName()) return true;
    return false;
  }

  function applyProtagonistPreset(preset, forceOverwrite = false) {
    if (!preset) return;
    const fill = (key, val) => {
      const next = safeText(val).trim();
      if (!next) return;
      if (forceOverwrite || isPlaceholderDraftValue(key, draft[key])) {
        draft[key] = next;
      }
    };
    if (!preset.isCustom) {
      fill('playerName', preset.defaultName || preset.name);
    }
    fill('gender', preset.gender);
    if (forceOverwrite || !draft.age || draft.age === 18) {
      draft.age = clampInt(preset.age, 0, 9999, 18);
    }
    fill('raceOrigin', preset.raceOrigin);
    fill('faction', preset.faction);
    fill('personality', preset.personality);
    fill('appearance', preset.appearance);
    fill('outfitTop', preset.outfitTop);
    fill('outfitBottom', preset.outfitBottom);
    fill('outfitAccessory', preset.outfitAccessory);
    fill('outfitOther', preset.outfitOther);
    fill('goal', preset.goal);
    fill('summary', preset.summary);
  }

  function buildAvatarNode(monogram, bgColor, portraitUrl, altText, avatarCrop = 'headshot', small = false) {
    const box = el('div', `ks-opening-avatar${small ? ' is-sm' : ''}`);
    if (box.style) box.style.background = safeCssColor(bgColor, '#475569');
    box.appendChild(el('span', 'ks-opening-avatar-monogram', monogram || '?'));
    const cleanUrl = safeText(portraitUrl).trim();
    if (cleanUrl) {
      const img = el('img', 'ks-opening-avatar-img');
      img.alt = safeText(altText || monogram || '');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      if (avatarCrop === 'fullbody' || avatarCrop === 'splash') {
        img.setAttribute('data-ks-crop', avatarCrop);
      }
      attachSafeDualImage(img, cleanUrl, {
        onAllFailed: () => {
          if (img.style) img.style.display = 'none';
          img.hidden = true;
        },
      });
      box.appendChild(img);
    }
    return box;
  }

  function buildWorldSceneBanner(world) {
    const banner = el('div', 'ks-opening-world-visual');
    const c1 = safeCssColor(world?.themeColor, '#475569');
    const c2 = safeCssColor(world?.accentColor, '#94a3b8');
    if (banner.style) {
      banner.style.background = `linear-gradient(135deg, ${c1}55 0%, #0f172a 60%, ${c2}33 100%)`;
    }
    const sceneUrlsObjFallback = (world?.sceneUrls && typeof world.sceneUrls === 'object' && !Array.isArray(world.sceneUrls))
      ? Object.values(world.sceneUrls).find(v => typeof v === 'string' && v.trim())
      : '';
    const sceneUrl = safeText(
      world?.sceneUrl
      || (Array.isArray(world?.sceneUrls) ? world.sceneUrls[0] : sceneUrlsObjFallback),
    ).trim();
    if (sceneUrl) {
      const img = el('img', 'ks-opening-world-img');
      img.alt = safeText(world?.name || world?.id || '');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      attachSafeDualImage(img, sceneUrl, {
        onAllFailed: () => {
          if (img.style) img.style.display = 'none';
          img.hidden = true;
        },
      });
      banner.appendChild(img);
    }
    return banner;
  }

  function renderLockedView(statData) {
    const mountNode = activeMount || findMountNode();
    if (!mountNode || !DOC) return false;
    activeMount = mountNode;
    clearUiDisposers();
    clearNode(mountNode);
    hideFallbackNotice();

    const meta = getRegistryMeta();
    const stat = statData || lastLockedSummary?.stat_data || readCurrentMvuStatData() || createBlankStatData();
    const world = getWorldById(stat?.世界?.作品ID);
    const currency = getWorldCurrency(world);
    const terminalLabel = safeText(world?.terminalTitle || meta.terminalTitleFallback || '通讯终端');
    const isFreeLocked = Boolean(stat?.控制?.自由模式);
    const lockedChapterNum = clampInt(stat?.世界?.章节号, 1, 999, 1);
    const presentRoles = Object.entries(stat?.角色状态 || {})
      .filter(([, r]) => r && r.当前在场)
      .map(([roleId, r]) => formatLockedRoleLabel(roleId, r, isFreeLocked, true, lockedChapterNum))
      .filter(Boolean);

    const root = el('div', 'ks-opening-root is-locked');
    root.id = ROOT_ID;
    root.setAttribute('data-ks-opening-root', '1');
    root.setAttribute('data-ks-locked', '1');
    if (root.style && typeof root.style.setProperty === 'function') {
      root.style.setProperty('--ks-theme', safeCssColor(world?.themeColor, '#38bdf8'));
      root.style.setProperty('--ks-accent', safeCssColor(world?.accentColor, '#f59e0b'));
    }

    const card = el('div', 'ks-opening-locked-card');
    const head = el('div', 'ks-opening-locked-head');
    head.appendChild(el('strong', '', `${world?.name || stat?.世界?.大版本 || '当前世界'} · 开局已锁定`));
    head.appendChild(el('span', 'ks-opening-locked-badge', '开局已就绪'));
    card.appendChild(head);

    const grid = el('div', 'ks-opening-locked-grid');
    const addCell = (label, value) => {
      const item = el('div', 'ks-opening-locked-item');
      item.appendChild(el('span', '', label));
      item.appendChild(el('strong', '', value));
      grid.appendChild(item);
    };
    const primaryMoneyVal = clampInt(stat?.持有?.金钱, 0, 999999999, resolveWorldDefaultMoney(world));
    const moneyParts = [`${fmtGroupedInt(primaryMoneyVal)} ${currency.primaryName}`];
    let lockedCashCr = ecoConvertToCredits(primaryMoneyVal, 'primary', world);
    const multiCurr = (stat?.持有?.多币种 && typeof stat.持有.多币种 === 'object') ? stat.持有.多币种 : {};
    const currNameMap = { cross_beacon: meta.defaultGachaTokenName || '跨界信标' };
    (currency.specialCurrencies || []).forEach(sc => {
      if (sc?.id) currNameMap[sc.id] = sc.name || sc.id;
    });
    const beaconVal = clampInt(multiCurr.cross_beacon, 0, 999999999, 10);
    Object.entries(multiCurr).forEach(([cid, amt]) => {
      if (cid === 'cross_beacon') return;
      const n = clampInt(amt, 0, 999999999, 0);
      if (n > 0) {
        moneyParts.push(`${currNameMap[cid] || cid} ${fmtGroupedInt(n)}`);
        lockedCashCr = ecoNormalizeCredit(lockedCashCr + ecoConvertToCredits(n, cid, world), 4);
      }
    });

    addCell('游玩模式', stat?.控制?.自由模式 ? '自由模式（跨界沙盒）' : `主线 · ${safeText(stat?.世界?.章节名 || '第 1 章')}`);
    addCell('主角身份', formatHumanLockedIdentity(stat));
    addCell('起始地点', safeText(stat?.世界?.地点?.显示名 || stat?.身份?.所在地点 || '初始地点'));
    addCell('起始时间', safeText(stat?.世界?.时间点 || '0001-01-01 08:00'));
    addCell('初始同行者', presentRoles.length ? presentRoles.join('、') : '独自启程');
    addCell('初始资金', `${moneyParts.join(' · ')}（≈ ${ecoFormatCredit(lockedCashCr)} ◈）`);
    addCell('初始抽卡券', `${currNameMap.cross_beacon || '跨界信标'} ${fmtGroupedInt(beaconVal)} 枚（仅用于结缘，不计入身家）`);
    const excludedIds = Array.isArray(stat?.世界线?.排除角色ID列表) ? stat.世界线.排除角色ID列表 : [];
    if (excludedIds.length > 0) {
      const guestMeta = stat?.元数据?.跨界嘉宾配置 || {};
      const exclNames = excludedIds.map(id => {
        const metaItem = guestMeta[id];
        if (metaItem?.openingName || metaItem?.displayName) return safeText(metaItem.openingName || metaItem.displayName);
        const ch = getAllCharacters().find(c => c.id === id);
        if (ch) return resolveOpeningCharPresentation(ch, isFreeLocked, lockedChapterNum).openingName;
        return id;
      });
      const styleLabel = normalizeTransitionStyle(stat?.世界线?.排除后主线交接策略);
      addCell('世界线剔除', `${exclNames.join('、')}（${styleLabel}）`);
    }
    if (stat?.世界线?.无职前情洁净 === true) {
      addCell('世界线前情', '原著前情洁净（无职·艾莉丝）');
    }
    addCell('跨界结缘池', stat?.控制?.跨作品启用 !== false ? '已启用' : '休眠中（纯原著）');
    card.appendChild(grid);

    const actions = el('div', 'ks-opening-actions');
    const addShortcut = (label, handler) => {
      const btn = el('button', 'ks-opening-btn', label);
      btn.type = 'button';
      onUi(btn, 'click', () => {
        try {
          handler();
        } catch {}
      });
      actions.appendChild(btn);
    };
    addShortcut('剧情控制台', () => HOST?.__KS_CONSOLE__?.openPlotConsole?.());
    addShortcut('世界书控制', () => HOST?.__KS_CONSOLE__?.openWorldbookConsole?.());
    addShortcut(terminalLabel, () => HOST?.__KS_PHONE__?.open?.());

    const liveCtx = liveContext();
    const chatCount = Array.isArray(liveCtx?.chat) ? liveCtx.chat.length : 0;
    if (chatCount <= 1) {
      const sendPromptBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', '填入/发送开场引导词');
      sendPromptBtn.type = 'button';
      sendPromptBtn.id = 'ks-opening-resend-prompt';
      sendPromptBtn.setAttribute('data-ks-action', 'send-opening-prompt');
      onUi(sendPromptBtn, 'click', () => {
        const promptText = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
        void deliverOpeningPrompt(promptText, {
          autoClickSend: draft.autoSendOpening !== false,
          showMissingToast: true,
        });
      });
      actions.appendChild(sendPromptBtn);
    }
    card.appendChild(actions);

    const lockedToast = buildOpeningToastNode();
    card.appendChild(lockedToast);

    if (lockedPreviewExpanded) {
      const previewPanel = el('div', 'ks-opening-preview-panel');
      previewPanel.id = 'ks-opening-preview-panel';
      const pHead = el('div', 'ks-opening-preview-head');
      pHead.appendChild(el('span', 'ks-opening-preview-title', '开场引导词预览'));
      const pBtns = el('div', 'ks-opening-actions');
      const copyBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '复制开场词');
      copyBtn.type = 'button';
      copyBtn.id = 'ks-opening-copy-prompt';
      onUi(copyBtn, 'click', async () => {
        const text = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
        const ok = await copyTextToClipboard(text);
        showOpeningToast(ok ? '已复制开场引导词到剪贴板。' : '当前浏览器限制自动复制，请在下方文本框手动全选复制。', !ok);
      });
      const closeBtn = el('button', 'ks-opening-btn ks-opening-btn-sm ks-opening-btn-ghost', '×');
      closeBtn.type = 'button';
      closeBtn.id = 'ks-opening-close-preview';
      closeBtn.setAttribute('aria-label', '关闭开场引导词预览');
      onUi(closeBtn, 'click', () => {
        lockedPreviewExpanded = false;
        renderLockedView(stat);
      });
      appendAll(pBtns, [copyBtn, closeBtn]);
      pHead.appendChild(pBtns);
      const pArea = el('textarea', 'ks-opening-preview-area');
      pArea.id = 'ks-opening-preview-text';
      pArea.readOnly = true;
      pArea.value = lastOpeningPromptText || buildOpeningPromptText(draft, stat);
      appendAll(previewPanel, [pHead, pArea]);
      card.appendChild(previewPanel);
    }

    root.appendChild(card);
    mountNode.appendChild(root);
    activeRoot = root;
    return true;
  }

  function renderLobby() {
    const mountNode = activeMount || findMountNode();
    if (!mountNode || !DOC) return false;
    activeMount = mountNode;

    if (isOpeningLocked()) {
      return renderLockedView(readCurrentMvuStatData());
    }

    clearUiDisposers();
    clearNode(mountNode);
    hideFallbackNotice();

    // Scoped disposer factory for partial re-render sections (prevents listener leaks!)
    const makeScopedRegistry = () => {
      const list = [];
      const clear = () => {
        while (list.length > 0) {
          const fn = list.pop();
          try {
            fn();
          } catch {}
        }
      };
      const on = (target, event, handler, options) => {
        if (!target || typeof target.addEventListener !== 'function') return;
        target.addEventListener(event, handler, options);
        list.push(() => {
          try {
            target.removeEventListener?.(event, handler, options);
          } catch {}
        });
      };
      uiDisposers.push(clear);
      return { on, clear };
    };

    const meta = getRegistryMeta();
    const worlds = getWorldList();
    const world = getWorldById(draft.worldId);
    const chapters = getWorldChapters(world);
    const chapter = resolveDefaultChapterObj(world, draft.chapterNum);
    const currency = getWorldCurrency(world);
    const isFreeMode = draft.playMode === 'free';
    const protags = getWorldProtagonists(world);
    const canonProtags = protags.filter(p => p.isCanon);
    const customOcTemplate = protags.find(p => p.isCustom) || null;
    const isCanonPlay = draft.identityMode === 'canon';
    const playedProtag = isCanonPlay
      ? (canonProtags.find(p => p.id === draft.playedProtagonistId) || canonProtags[0] || null)
      : null;
    const playedCharId = playedProtag ? (playedProtag.charId || playedProtag.id) : '';
    const twinPartnerId = playedProtag?.exclusiveTwinId || '';
    const isPlayedSiblingTwin = isSiblingTwinProtagonist(playedProtag);
    const isPlayedExclusiveCounterpart = isExclusiveGenderCounterpart(playedProtag);
    const excludedSet = getExcludedCharIdSet(draft, world);
    const hiddenViewCharIds = isPlayedExclusiveCounterpart
      ? [playedCharId, twinPartnerId].filter(Boolean)
      : playedCharId;
    const allViewChars = getCharactersForView(world.id, isFreeMode, hiddenViewCharIds, chapter.num);
    const selectedCompCount = allViewChars.filter(ch => !excludedSet.has(ch.id) && draft.companions[ch.id]?.present).length;
    const crossWorldEffective = isFreeMode ? true : (draft.crossWorldEnabled !== false);
    const defaultWorldMoney = resolveWorldDefaultMoney(world);

    const root = el('div', 'ks-opening-root');
    root.id = ROOT_ID;
    root.setAttribute('data-ks-opening-root', '1');
    root.setAttribute('data-ks-world', world.id);
    root.setAttribute('data-ks-mode', draft.playMode);
    if (root.style && typeof root.style.setProperty === 'function') {
      root.style.setProperty('--ks-theme', safeCssColor(world?.themeColor, '#38bdf8'));
      root.style.setProperty('--ks-accent', safeCssColor(world?.accentColor, '#f59e0b'));
    }

    onUi(DOC, 'keydown', ev => {
      if (ev?.key === 'Escape' && activeTipId) {
        closeAllTooltips(root);
      }
    });

    const getRootRef = () => root;
    const shell = el('div', 'ks-opening-shell');

    // --- Compact 2-Row Header + Header-Right Preset/Env Pills + 5 Interactive Summary Chips ---
    const depReport = checkHostDependencies();
    const isDepsOpen = depsPanelExpanded !== null ? Boolean(depsPanelExpanded) : !depReport.allOk;
    const presetStore = readPresetStore();
    const selectedPreset = presetStore.presets.find(p => p.id === presetStore.selectedPresetId) || null;
    const hasLastOpening = hasLastConfigSnapshot();
    const isPresetBarOpen = presetBarExpanded !== null ? Boolean(presetBarExpanded) : (presetStore.presets.length > 0);

    const header = el('header', 'ks-opening-header');
    const headerTop = el('div', 'ks-opening-header-top');
    const titleGroup = el('div', 'ks-opening-title-group');
    titleGroup.appendChild(el('h2', 'ks-opening-title', '多世界开局大厅'));
    titleGroup.appendChild(el('span', 'ks-opening-ver-tag', `v${meta.version}`));

    const headerActions = el('div', 'ks-opening-header-actions');
    const formatPresetPillLabel = open => (
      presetStore.presets.length > 0
        ? `预设库 (${presetStore.presets.length}) ${open ? '▴' : '▾'}`
        : `预设库 ${open ? '▴' : '▾'}`
    );
    const presetPill = el('button', 'ks-opening-preset-pill', formatPresetPillLabel(isPresetBarOpen));
    presetPill.type = 'button';
    presetPill.id = 'ks-opening-preset-toggle';
    presetPill.setAttribute('aria-expanded', isPresetBarOpen ? 'true' : 'false');

    const formatDepPillLabel = open => (
      depReport.allOk
        ? `✓ 环境就绪 ${depReport.passedCount}/${depReport.totalCount} ${open ? '▴' : '▾'}`
        : `⚠ 环境检查 ${depReport.passedCount}/${depReport.totalCount} ${open ? '▴' : '▾'}`
    );
    const depPill = el(
      'button',
      `ks-opening-dep-pill${depReport.allOk ? '' : ' is-warn'}`,
      formatDepPillLabel(isDepsOpen),
    );
    depPill.type = 'button';
    depPill.id = 'ks-opening-dep-toggle';
    depPill.setAttribute('aria-expanded', isDepsOpen ? 'true' : 'false');
    appendAll(headerActions, [presetPill, depPill]);
    appendAll(headerTop, [titleGroup, headerActions]);
    header.appendChild(headerTop);

    const ribbon = el('div', 'ks-opening-ribbon');
    const makeInteractiveChip = (id, label, value, onJump, options = {}) => {
      const chip = el('button', `ks-opening-chip is-interactive${options.money ? ' is-money-chip' : ''}`);
      chip.type = 'button';
      chip.id = id;
      chip.setAttribute('data-ks-summary-chip', options.key || id);
      chip.appendChild(el('span', 'ks-opening-chip-label', label));
      chip.appendChild(el('span', 'ks-opening-chip-val', value));
      if (options.cue) chip.appendChild(el('span', 'ks-opening-chip-cue', options.cue));
      onUi(chip, 'click', onJump);
      return chip;
    };
    appendAll(ribbon, [
      makeInteractiveChip('ks-chip-world', '世界', world.name || world.id, () => scrollAndFlashSection('ks-sec-world'), { key: 'world' }),
      makeInteractiveChip('ks-chip-mode', '模式', isFreeMode ? '自由模式' : `主线 · ${chapter.title}`, () => scrollAndFlashSection('ks-sec-mode'), { key: 'mode' }),
      makeInteractiveChip('ks-chip-identity', '身份', summarizeIdentityChip(world, playedProtag), () => scrollAndFlashSection('ks-sec-protag'), { key: 'identity' }),
      makeInteractiveChip(
        'ks-chip-money',
        '资金',
        `${fmtGroupedInt(clampInt(draft.initialMoney, 0, 999999999, defaultWorldMoney))} ${currency.primaryName}`,
        () => scrollAndFlashSection('ks-opening-money-block', '', 'ks-money-primary'),
        { key: 'money', money: true, cue: '✎' },
      ),
      makeInteractiveChip('ks-chip-companions', '同行', `${selectedCompCount} 位`, () => scrollAndFlashSection('ks-sec-companions'), { key: 'companions' }),
    ]);
    header.appendChild(ribbon);
    shell.appendChild(header);

    // --- Expandable Read-Only Host Dependency Details (collapsed by default when 4/4 healthy!) ---
    const depBar = el('div', `ks-opening-dep-bar ${depReport.allOk ? 'is-ok' : 'is-warn'}`);
    depBar.id = 'ks-opening-dep-bar';
    depBar.setAttribute('data-ks-deps-ok', depReport.allOk ? '1' : '0');
    depBar.hidden = !isDepsOpen;
    if (depBar.style) depBar.style.display = isDepsOpen ? '' : 'none';
    const depHead = el('div', 'ks-opening-dep-head');
    depHead.appendChild(el(
      'span',
      'ks-opening-dep-summary',
      depReport.allOk
        ? `✓ 环境检查通过（${depReport.passedCount}/${depReport.totalCount}）· 核心运行组件均已就绪。`
        : `⚠ 环境检查：${depReport.passedCount}/${depReport.totalCount} 项就绪，请查看下方提示。`,
    ));
    depBar.appendChild(depHead);
    const depList = el('div', 'ks-opening-dep-list');
    depReport.checks.forEach(item => {
      const cardItem = el('div', `ks-opening-dep-item ${item.ok ? 'is-ok' : 'is-warn'}`);
      cardItem.setAttribute('data-ks-dep-id', item.id);
      cardItem.appendChild(el('div', 'ks-opening-dep-item-title', `${item.ok ? '✓' : '⚠'} ${item.index}. ${item.label}`));
      cardItem.appendChild(el('div', 'ks-opening-dep-item-detail', item.detail));
      if (!item.ok && item.hint) {
        cardItem.appendChild(el('div', 'ks-opening-dep-item-hint', item.hint));
      }
      depList.appendChild(cardItem);
    });
    depBar.appendChild(depList);
    onUi(depPill, 'click', () => {
      const nextOpen = depBar.hidden;
      depsPanelExpanded = nextOpen;
      depBar.hidden = !nextOpen;
      if (depBar.style) depBar.style.display = nextOpen ? '' : 'none';
      depPill.textContent = formatDepPillLabel(nextOpen);
      depPill.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    });
    shell.appendChild(depBar);

    // --- In-Panel Dismissible Toast Banner ---
    const lobbyToast = buildOpeningToastNode();
    shell.appendChild(lobbyToast);

    // --- Non-Intrusive Regex Notice Banner (read-only hint, ZERO auto-tampering!) ---
    if (shouldShowRegexNotice()) {
      const notice = el('div', 'ks-opening-notice');
      notice.id = 'ks-opening-regex-notice';
      notice.setAttribute('role', 'status');
      notice.appendChild(el(
        'div',
        'ks-opening-notice-text',
        '提示：检测到本角色卡局部正则可能尚未开启。请在 SillyTavern 的「正则（Regex）」扩展中手动允许本角色局部正则后刷新页面。本卡不会自动改动你的扩展配置。',
      ));
      const dismissBtn = el('button', 'ks-opening-notice-close', '知道了');
      dismissBtn.type = 'button';
      onUi(dismissBtn, 'click', () => {
        regexNoticeDismissed = true;
        renderLobby();
      });
      notice.appendChild(dismissBtn);
      shell.appendChild(notice);
    }

    const body = el('div', 'ks-opening-body');

    // --- Compact Single-Row Preset Utility Strip (collapsed into header 预设库 ▾ when 0 presets!) ---
    const presetBar = el('section', 'ks-opening-preset-bar');
    presetBar.id = 'ks-opening-preset-bar';
    presetBar.hidden = !isPresetBarOpen;
    if (presetBar.style) presetBar.style.display = isPresetBarOpen ? '' : 'none';
    onUi(presetPill, 'click', () => {
      const nextOpen = presetBar.hidden;
      presetBarExpanded = nextOpen;
      presetBar.hidden = !nextOpen;
      if (presetBar.style) presetBar.style.display = nextOpen ? '' : 'none';
      presetPill.textContent = formatPresetPillLabel(nextOpen);
      presetPill.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    });
    const presetTop = el('div', 'ks-opening-preset-top');

    const applyLastBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '套用上次');
    applyLastBtn.type = 'button';
    applyLastBtn.id = 'ks-preset-apply-last';
    applyLastBtn.setAttribute('data-ks-preset-action', 'apply-last');
    applyLastBtn.disabled = !hasLastOpening;
    onUi(applyLastBtn, 'click', () => {
      const res = applyLastConfig();
      if (res.ok) showOpeningToast('已一键套用上次开局配置。', false);
      else showOpeningToast(res.reason || '暂无上次开局记录。', true);
    });

    const presetSelect = el('select', 'ks-opening-select ks-opening-preset-select');
    presetSelect.id = 'ks-preset-select';
    presetSelect.setAttribute('aria-label', '选择开局预设');
    if (!presetStore.presets.length) {
      const emptyOpt = el('option', '', '开局预设库（暂无已保存预设）');
      emptyOpt.value = '';
      presetSelect.appendChild(emptyOpt);
    } else {
      const placeholderOpt = el('option', '', `选择已保存预设（${presetStore.presets.length} 套）…`);
      placeholderOpt.value = '';
      presetSelect.appendChild(placeholderOpt);
      presetStore.presets.forEach(p => {
        const opt = el('option', '', formatPresetOptionLabel(p));
        opt.value = p.id;
        presetSelect.appendChild(opt);
      });
      presetSelect.value = selectedPreset ? selectedPreset.id : '';
    }
    onUi(presetSelect, 'change', () => {
      const chosenId = safeText(presetSelect.value).trim();
      if (!chosenId) return;
      const res = applyPreset(chosenId);
      if (res.ok) showOpeningToast(`已载入开局预设「${res.preset.name}」。`, false);
    });

    const makePresetBtn = (id, action, label, disabled, handler, extraCls = '') => {
      const btn = el('button', `ks-opening-btn ks-opening-btn-sm${extraCls ? ` ${extraCls}` : ''}`, label);
      btn.type = 'button';
      btn.id = id;
      btn.setAttribute('data-ks-preset-action', action);
      btn.disabled = Boolean(disabled);
      onUi(btn, 'click', handler);
      return btn;
    };

    const saveNewBtn = makePresetBtn('ks-preset-save-new', 'save-new', '保存', false, async () => {
      const defaultName = `${safeText(draft.playerName).trim() || '新开局'} · ${safeText(world.name || world.id)}`;
      let suggestedName = defaultName.slice(0, PRESET_NAME_MAX_LEN);
      while (true) {
        const name = await openTextInputModal({
          title: '保存为新开局预设',
          message: '将当前世界、主角档案、初始资金与同行者保存到跨聊天预设库。',
          initialValue: suggestedName,
          placeholder: '输入预设名称',
          confirmLabel: '保存预设',
        });
        if (!name) return;
        const res = savePreset(name, draft);
        if (res.ok) {
          renderLobby();
          showOpeningToast(`已保存新预设「${res.preset.name}」。`, false);
          return;
        }
        if (res.code === 'DUPLICATE_NAME') {
          const existingLabel = res.existingPresetName || name;
          const overwrite = await openConfirmModal({
            title: '已存在同名预设',
            message: `预设库中已存在同名预设「${existingLabel}」，可选择覆盖原预设或换一个新名字保存。`,
            confirmLabel: '覆盖同名预设',
            cancelLabel: '换个新名字',
            warning: true,
          });
          if (overwrite) {
            const ovRes = savePreset(name, draft, { allowOverwrite: true });
            if (ovRes.ok) {
              renderLobby();
              showOpeningToast(`已覆盖同名预设「${ovRes.preset.name}」。`, false);
            } else {
              showOpeningToast(ovRes.reason || '覆盖同名预设失败。', true);
            }
            return;
          }
          const curStore = readPresetStore();
          const usedKeys = new Set(curStore.presets.map(p => normalizePresetNameKey(p.name)).filter(Boolean));
          suggestedName = makeUniquePresetName(name, usedKeys, PRESET_NAME_MAX_LEN);
          continue;
        }
        showOpeningToast(res.reason || '保存预设失败。', true);
        return;
      }
    });

    const presetDrawer = el('div', 'ks-opening-preset-drawer');
    presetDrawer.id = 'ks-preset-manage-drawer';
    presetDrawer.hidden = !presetDrawerOpen;

    const manageBtn = el('button', 'ks-opening-btn ks-opening-btn-sm ks-opening-btn-ghost', presetDrawerOpen ? '管理 ▴' : '管理 ▾');
    manageBtn.type = 'button';
    manageBtn.id = 'ks-preset-manage-toggle';
    manageBtn.setAttribute('aria-expanded', presetDrawerOpen ? 'true' : 'false');
    onUi(manageBtn, 'click', () => {
      presetDrawerOpen = !presetDrawerOpen;
      presetDrawer.hidden = !presetDrawerOpen;
      manageBtn.textContent = presetDrawerOpen ? '管理 ▴' : '管理 ▾';
      manageBtn.setAttribute('aria-expanded', presetDrawerOpen ? 'true' : 'false');
    });

    const presetTip = makeTooltipPair(
      'preset-help',
      `已保存 ${presetStore.presets.length} 套跨聊天预设。预设仅记录开局配置（世界、章节、资金、捏人与同行者），不会影响已有聊天进度。`,
      getRootRef,
    );

    appendAll(presetTop, [applyLastBtn, presetSelect, saveNewBtn, manageBtn, presetTip.btn]);
    presetBar.appendChild(presetTop);
    presetBar.appendChild(presetTip.callout);

    const presetRow = el('div', 'ks-opening-preset-row');
    const reloadBtn = makePresetBtn('ks-preset-reload', 'reload', '重新载入', !selectedPreset, () => {
      if (!selectedPreset) return;
      const res = applyPreset(selectedPreset.id);
      if (res.ok) showOpeningToast(`已重新载入预设「${res.preset.name}」。`, false);
    });
    const overwriteBtn = makePresetBtn('ks-preset-overwrite', 'overwrite', '覆盖当前', !selectedPreset, async () => {
      if (!selectedPreset) return;
      const ok = await openConfirmModal({
        title: '覆盖当前预设',
        message: `确认用当前表单配置覆盖预设「${selectedPreset.name}」吗？`,
        confirmLabel: '确认覆盖',
      });
      if (!ok) return;
      const res = overwritePreset(selectedPreset.id, draft);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`已更新预设「${res.preset.name}」。`, false);
      }
    });
    const renameBtn = makePresetBtn('ks-preset-rename', 'rename', '重命名', !selectedPreset, async () => {
      if (!selectedPreset) return;
      let nextInitial = selectedPreset.name;
      let promptMsg = `为预设「${selectedPreset.name}」输入新的名称：`;
      while (true) {
        const nextName = await openTextInputModal({
          title: '重命名预设',
          message: promptMsg,
          initialValue: nextInitial,
          placeholder: '输入新名称',
          confirmLabel: '确认重命名',
        });
        if (!nextName) return;
        const res = renamePreset(selectedPreset.id, nextName);
        if (res.ok) {
          renderLobby();
          showOpeningToast(`预设已重命名为「${res.preset.name}」。`, false);
          return;
        }
        showOpeningToast(res.reason || '重命名失败。', true);
        if (res.code === 'DUPLICATE_NAME') {
          const curStore = readPresetStore();
          const usedKeys = new Set(
            curStore.presets.filter(p => p.id !== selectedPreset.id).map(p => normalizePresetNameKey(p.name)).filter(Boolean),
          );
          nextInitial = makeUniquePresetName(nextName, usedKeys, PRESET_NAME_MAX_LEN);
          promptMsg = `${res.reason}。已为你生成可用建议名：`;
          continue;
        }
        return;
      }
    });
    const exportOneBtn = makePresetBtn('ks-preset-export-one', 'export-current', '导出当前配置', false, () => {
      const exp = exportPresets('current', selectedPreset?.id || '');
      const downloaded = triggerJsonDownload(exp.filename, exp.json);
      showOpeningToast(
        downloaded ? `已导出当前开局配置：${exp.filename}` : '已生成当前配置 JSON（当前环境不支持自动下载）。',
        false,
      );
    });
    const exportAllBtn = makePresetBtn('ks-preset-export-all', 'export-all', presetStore.presets.length > 0 ? `全部备份 (${presetStore.presets.length})` : '全部备份', presetStore.presets.length === 0, () => {
      const exp = exportPresets('all');
      const downloaded = triggerJsonDownload(exp.filename, exp.json);
      showOpeningToast(
        downloaded ? `已备份全部预设（${exp.payload.presets.length} 套）：${exp.filename}` : '已生成全部预设备份 JSON。',
        false,
      );
    });
    if (presetStore.presets.length === 0) {
      exportAllBtn.title = '暂无已保存预设可备份';
    }
    const importFileInput = el('input');
    importFileInput.type = 'file';
    importFileInput.accept = '.json';
    importFileInput.id = 'ks-preset-import-file';
    importFileInput.hidden = true;
    if (importFileInput.style) importFileInput.style.display = 'none';
    onUi(importFileInput, 'change', async () => {
      const file = importFileInput.files?.[0];
      importFileInput.value = '';
      if (!file) return;
      try {
        const text = typeof file.text === 'function'
          ? await file.text()
          : await new Promise((resolve, reject) => {
            const Reader = HOST?.FileReader || globalThis.FileReader;
            if (typeof Reader !== 'function') {
              reject(new Error('浏览器不支持读取文件'));
              return;
            }
            const reader = new Reader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('读取预设文件失败'));
            reader.readAsText(file, 'utf-8');
          });
        const res = importPresets(text);
        if (res.ok) {
          const renameSuffix = res.renamedCount > 0 ? `，其中 ${res.renamedCount} 项因重名已自动顺延后缀` : '';
          showOpeningToast(
            res.importedCount === 1
              ? `已导入并套用预设「${res.presets[0].name}」${renameSuffix}（不影响已有剧情进度）。`
              : `已导入 ${res.importedCount} 套预设${renameSuffix}（不影响已有剧情进度）。`,
            false,
          );
        } else {
          showOpeningToast(`导入失败：${res.reason || '格式无效'}`, true);
        }
      } catch (err) {
        showOpeningToast(`导入失败：${safeText(err?.message || err)}`, true);
      }
    });
    const importBtn = makePresetBtn('ks-preset-import', 'import', '导入预设', false, () => {
      importFileInput.click?.();
    });
    const deleteBtn = makePresetBtn('ks-preset-delete', 'delete', '删除', !selectedPreset, async () => {
      if (!selectedPreset) return;
      const ok = await openConfirmModal({
        title: '删除预设',
        message: `确定永久删除开局预设「${selectedPreset.name}」吗？此操作不影响已有聊天存档。`,
        confirmLabel: '确认删除',
        danger: true,
      });
      if (!ok) return;
      const res = deletePreset(selectedPreset.id);
      if (res.ok) {
        renderLobby();
        showOpeningToast(`已删除预设「${selectedPreset.name}」。`, false);
      }
    }, 'ks-opening-btn-danger-ghost');

    appendAll(presetRow, [reloadBtn, overwriteBtn, renameBtn, exportOneBtn, exportAllBtn, importBtn, deleteBtn]);
    presetDrawer.appendChild(presetRow);
    presetBar.appendChild(presetDrawer);
    presetBar.appendChild(importFileInput);
    body.appendChild(presetBar);

    // --- Section 01: World Cartridge Selector ---
    const worldSec = makeSection('01', '选择世界', `${worlds.length} 个世界可用`, 'ks-sec-world');
    const worldGrid = el('div', 'ks-opening-world-grid');
    worldGrid.setAttribute('data-ks-world-count', String(worlds.length));
    worlds.forEach(w => {
      const wChapters = getWorldChapters(w);
      const wCurrency = getWorldCurrency(w);
      const wChars = getAllCharacters().filter(c => c.worldId === w.id);
      const isSelected = w.id === world.id;
      const cardBtn = el('button', `ks-opening-world-card${isSelected ? ' is-selected' : ''}`);
      cardBtn.type = 'button';
      cardBtn.setAttribute('data-ks-world-card', w.id);
      cardBtn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

      cardBtn.appendChild(buildWorldSceneBanner(w));

      const cardBody = el('div', 'ks-opening-world-body');
      const top = el('div', 'ks-opening-world-top');
      top.appendChild(el('span', 'ks-opening-world-name', w.name || w.id));
      if (isSelected) top.appendChild(el('span', 'ks-opening-world-selected-tag', '当前选择'));
      cardBody.appendChild(top);
      cardBody.appendChild(el('p', 'ks-opening-world-tag', w.tagline || '可插拔多世界故事舞台'));
      cardBody.appendChild(el(
        'div',
        'ks-opening-world-meta-line',
        `${wChapters.length} 章节 · ${wChars.length} 角色 · 货币 ${wCurrency.primaryName}(${wCurrency.primarySymbol})`,
      ));
      cardBtn.appendChild(cardBody);

      onUi(cardBtn, 'click', () => {
        if (draft.worldId === w.id) return;
        switchDraftWorld(w);
        persistDraft();
        renderLobby();
      });
      worldGrid.appendChild(cardBtn);
    });
    worldSec.appendChild(worldGrid);

    const worldSelect = el('select', 'ks-opening-select');
    worldSelect.id = 'ks-world-select';
    worldSelect.setAttribute('data-ks-field', 'worldId');
    worldSelect.setAttribute('aria-label', '选择世界卡带');
    worlds.forEach(w => {
      const opt = el('option', '', w.name || w.id);
      opt.value = w.id;
      worldSelect.appendChild(opt);
    });
    worldSelect.value = world.id;
    onUi(worldSelect, 'change', () => {
      const nextWorld = getWorldById(worldSelect.value);
      switchDraftWorld(nextWorld);
      persistDraft();
      renderLobby();
    });
    const worldSelectWrap = el('div', worlds.length <= 4 ? 'ks-opening-sr-only' : 'ks-opening-form-grid');
    if (worlds.length > 4) worldSelectWrap.style.marginTop = '10px';
    worldSelectWrap.appendChild(makeField('快速切换世界', worldSelect));
    worldSec.appendChild(worldSelectWrap);
    body.appendChild(worldSec);

    // --- Section 02: Play Mode, Starting Point & Initial Money / Multi-Currencies ---
    const modeSec = makeSection(
      '02',
      '游玩模式与开局起点',
      isFreeMode ? '跨界沙盒' : '主线推进',
      'ks-sec-mode',
      {
        id: 'mode-help',
        text: '主线模式按章节推进剧情并防剧透解锁形态；自由模式解除章节限制，可随时跨世界漫游并挑选全部世界伙伴。',
        getRoot: getRootRef,
      },
    );
    const modeRow = el('div', 'ks-opening-mode-row');
    const makeModeBtn = (modeVal, title, desc) => {
      const active = draft.playMode === modeVal;
      const btn = el('button', `ks-opening-mode-btn${active ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('data-ks-play-mode', modeVal);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.appendChild(el('strong', '', title));
      btn.appendChild(el('small', '', desc));
      onUi(btn, 'click', () => {
        if (draft.playMode === modeVal) return;
        draft.playMode = modeVal;
        if (modeVal === 'mainline') {
          syncCompanionsForChapter(world.id, draft.chapterNum, false);
        }
        if (draft.identityMode === 'canon' && playedProtag) {
          applyTwinSelectionRules(world, playedProtag);
        }
        syncDraftWithExclusions(draft, world);
        persistDraft();
        renderLobby();
      });
      return btn;
    };
    appendAll(modeRow, [
      makeModeBtn('mainline', '主线模式', '按章节推进剧情，支持推进与撤销'),
      makeModeBtn('free', '自由模式', '无章节锁，可跨界漫游并任选全世界伙伴'),
    ]);
    modeSec.appendChild(modeRow);

    const chapterGrid = el('div', 'ks-opening-form-grid');
    const chapterSelect = el('select', 'ks-opening-select');
    chapterSelect.id = 'ks-chapter-select';
    chapterSelect.setAttribute('data-ks-field', 'chapterNum');
    const formatChapterOptionLabel = ch => {
      const rawTitle = safeText(ch.title).trim();
      if (/^(?:序章|第\s*[0-9一二三四五六七八九十百]+\s*[章卷幕回])/.test(rawTitle)) {
        return rawTitle;
      }
      return `第 ${ch.num} 章 · ${rawTitle}`;
    };
    chapters.forEach(ch => {
      const opt = el('option', '', formatChapterOptionLabel(ch));
      opt.value = String(ch.num);
      chapterSelect.appendChild(opt);
    });
    chapterSelect.value = String(chapter.num);
    chapterSelect.disabled = isFreeMode;
    onUi(chapterSelect, 'change', () => {
      draft.chapterNum = clampInt(chapterSelect.value, 1, 999, resolveDefaultChapterNum(world));
      if (!isMtCleanPrequelEligible(world.id, draft.chapterNum, draft.identityMode === 'canon')) {
        draft.mtCleanPrequel = false;
      }
      syncCompanionsForChapter(world.id, draft.chapterNum, isFreeMode);
      if (draft.identityMode === 'canon' && playedProtag) {
        applyTwinSelectionRules(world, playedProtag);
      }
      syncDraftWithExclusions(draft, world);
      persistDraft();
      renderLobby();
    });
    const chapterField = makeField(isFreeMode ? '起始章节（自由模式不锁章）' : '起始章节', chapterSelect);
    const worldDefaultChNum = resolveDefaultChapterNum(world);
    if (!isFreeMode && world.id === 'silver-palace' && worldDefaultChNum === 2 && chapters.some(c => c.num === 1)) {
      const chHintText = chapter.num === 1
        ? '当前为三年前飞艇前传（序章）；推荐新玩家切回默认「第一章 · 菲莉亚娜3年」直入主线'
        : '推荐默认：第一章 · 菲莉亚娜3年（可切换序章体验三年前飞艇前传）';
      const chHint = el('div', 'ks-opening-note', chHintText);
      chHint.setAttribute('data-ks-chapter-hint', world.id);
      chapterField.appendChild(chHint);
    }
    chapterGrid.appendChild(chapterField);

    const mapLocations = getWorldMapLocations(world, chapter);
    const locDatalist = el('datalist');
    locDatalist.id = 'ks-location-datalist';
    mapLocations.forEach(loc => {
      const val = typeof loc === 'string' ? loc : safeText(loc?.name).trim();
      if (!val) return;
      const opt = el('option');
      opt.value = val;
      locDatalist.appendChild(opt);
    });
    const locationInput = makeInput(
      'ks-location-input',
      'location',
      draft.location,
      `默认：${chapter.defaultLocation.name}`,
    );
    locationInput.setAttribute('list', 'ks-location-datalist');
    onUi(locationInput, 'input', () => {
      draft.location = locationInput.value;
      persistDraft();
      updateLivePreviewPanel();
    });
    const locField = makeField('初始地点（可选）', locationInput);
    locField.appendChild(locDatalist);
    chapterGrid.appendChild(locField);

    // H-01: Editable Starting Time with gentle HH:mm hint
    const timeInput = makeInput(
      'ks-time-input',
      'startTime',
      draft.startTime,
      `默认：${chapter.defaultTime || '0001-01-01 08:00'}`,
    );
    const timeWarn = el('div', 'ks-opening-field-warn', '提示：建议以 HH:mm 结尾（如 09:30），方便后续时间推进识别。');
    timeWarn.id = 'ks-time-warn';
    timeWarn.hidden = isValidOpeningTimeSuffix(draft.startTime);
    onUi(timeInput, 'input', () => {
      draft.startTime = timeInput.value;
      timeWarn.hidden = isValidOpeningTimeSuffix(draft.startTime);
      persistDraft();
      updateLivePreviewPanel();
    });
    const timeField = makeField('起始时间（可选）', timeInput);
    timeField.appendChild(timeWarn);
    chapterGrid.appendChild(timeField);

    modeSec.appendChild(chapterGrid);

    if (chapter.summary && !isFreeMode) {
      modeSec.appendChild(el('div', 'ks-opening-quote', chapter.summary));
    }

    // Pillar A / #725 A-2: Plan B Aligned Primary Money Bar + Equal-Width Special Currencies + Standalone Gacha Card
    const moneyBlock = el('div', 'ks-opening-money-block');
    moneyBlock.id = 'ks-opening-money-block';
    const moneyHead = el('div', 'ks-opening-money-head');
    const moneyTitle = el('span', 'ks-opening-label');
    moneyTitle.appendChild(el('span', '', '初始资金与随身币种'));
    const moneyTip = makeTooltipPair(
      'money-help',
      '可自由调整开局持有资金，设为 0 可体验赤贫开局；1 ◈ ≈ 现实 1 元购买力，仅作跨世界通用估值与换汇标尺，不单独存余额。下方「初始抽卡券（跨界信标）」独立存放，不计入现金与总身家。',
      getRootRef,
    );
    moneyTitle.appendChild(moneyTip.btn);

    const moneyResetBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '恢复默认');
    moneyResetBtn.type = 'button';
    moneyResetBtn.id = 'ks-money-reset';
    appendAll(moneyHead, [moneyTitle, moneyResetBtn]);
    moneyBlock.appendChild(moneyHead);
    moneyBlock.appendChild(moneyTip.callout);

    const primaryRate = ecoGetCurrencyRate('primary', world);
    const moneyRow = el('div', 'ks-opening-money-row');
    const primaryLeft = el('div', 'ks-opening-money-primary-left');
    primaryLeft.appendChild(el('span', 'ks-opening-money-unit', `${currency.primaryName} (${currency.primarySymbol})`));
    primaryLeft.appendChild(el('span', 'ks-opening-rate-pill', `1 ${currency.primaryName} = ${ecoFormatCredit(primaryRate)} ◈`));

    const primaryRight = el('div', 'ks-opening-money-primary-right');
    const moneyInput = el('input', 'ks-opening-input ks-opening-money-input');
    moneyInput.id = 'ks-money-primary';
    moneyInput.type = 'number';
    moneyInput.min = '0';
    moneyInput.max = '999999999';
    moneyInput.value = String(clampInt(draft.initialMoney, 0, 999999999, defaultWorldMoney));
    moneyInput.setAttribute('data-ks-field', 'initialMoney');
    moneyInput.setAttribute('aria-label', `初始${currency.primaryName}`);
    const moneyCreditEst = el('span', 'ks-opening-credit-est');
    moneyCreditEst.setAttribute('data-ks-money-credit-est', '1');
    appendAll(primaryRight, [moneyInput, moneyCreditEst]);
    appendAll(moneyRow, [primaryLeft, primaryRight]);
    moneyBlock.appendChild(moneyRow);

    const quickPills = el('div', 'ks-opening-quick-pills');
    const quickVals = [
      { val: 0, label: '0（赤贫）' },
      { val: 1500, label: defaultWorldMoney === 1500 ? '1,500（默认）' : '1,500' },
      { val: 5000, label: defaultWorldMoney === 5000 ? '5,000（默认）' : '5,000' },
      { val: 20000, label: defaultWorldMoney === 20000 ? '20,000（默认）' : '20,000' },
    ];
    if (defaultWorldMoney > 0 && !quickVals.some(q => q.val === defaultWorldMoney)) {
      quickVals.splice(1, 0, { val: defaultWorldMoney, label: `${fmtGroupedInt(defaultWorldMoney)}（默认）` });
    }
    const quickChipRefs = [];
    const syncQuickMoneyChipState = () => {
      const curAmt = clampInt(draft.initialMoney, 0, 999999999, defaultWorldMoney);
      quickChipRefs.forEach(({ btn, val }) => {
        const matched = curAmt === val;
        if (btn.classList) btn.classList.toggle('is-active', matched);
        btn.setAttribute('aria-pressed', matched ? 'true' : 'false');
      });
    };

    const walletCreditTotalEl = el('div', 'ks-opening-wallet-total');
    walletCreditTotalEl.setAttribute('data-ks-wallet-credit-total', '1');
    const walletTotalMainEl = el('span', 'ks-opening-wallet-total-main');
    const walletRulerNoteEl = el('span', 'ks-opening-ruler-note', '1 ◈ ≈ 现实 1 元购买力标尺');
    appendAll(walletCreditTotalEl, [walletTotalMainEl, walletRulerNoteEl]);

    const currInputs = [];
    const refreshWalletCreditReadouts = () => {
      const primaryCr = ecoConvertToCredits(draft.initialMoney, 'primary', world);
      moneyCreditEst.textContent = `估值参考 ≈ ${ecoFormatCredit(primaryCr)} ◈`;
      syncQuickMoneyChipState();
      let cashCr = primaryCr;
      currInputs.forEach(({ def, estEl }) => {
        const amt = clampInt(
          draft.initialCurrencies?.[def.id] !== undefined ? draft.initialCurrencies[def.id] : def.defaultAmount,
          0,
          999999999,
          def.defaultAmount,
        );
        if (def.id === 'cross_beacon') {
          if (estEl) estEl.textContent = `可抽 ${fmtGroupedInt(amt)} 次 · 不计入身家`;
          return;
        }
        const cr = ecoConvertToCredits(amt, def.id, world);
        cashCr = ecoNormalizeCredit(cashCr + cr, 4);
        if (estEl) estEl.textContent = `估值参考 ≈ ${ecoFormatCredit(cr)} ◈`;
      });
      let assetsCr = 0;
      normalizeCustomAssets(draft.customAssets, false).forEach(asset => {
        if (asset && Number(asset.value) > 0) {
          assetsCr = ecoNormalizeCredit(assetsCr + ecoConvertToCredits(asset.value, 'primary', world), 4);
        }
      });
      const totalCr = ecoNormalizeCredit(cashCr + assetsCr, 4);
      walletTotalMainEl.textContent = assetsCr > 0
        ? `初始总身家估值 ≈ ${ecoFormatCredit(totalCr)} ◈（可用资金 ${ecoFormatCredit(cashCr)} ◈ ＋ 固定资产 ${ecoFormatCredit(assetsCr)} ◈；抽卡券不计入身家）`
        : `初始可用资金估值 ≈ ${ecoFormatCredit(cashCr)} ◈（抽卡券不计入现金与总身家）`;
    };

    bindNumericDraftInput(moneyInput, {
      min: 0,
      max: 999999999,
      fallback: defaultWorldMoney,
      onValid: val => {
        draft.initialMoney = val;
        persistDraft();
        refreshWalletCreditReadouts();
        updateTopSummaryChips();
        updateLivePreviewPanel();
      },
    });

    quickVals.forEach(preset => {
      const pBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost ks-opening-money-chip', preset.label);
      pBtn.type = 'button';
      pBtn.setAttribute('data-ks-money-preset', String(preset.val));
      onUi(pBtn, 'click', () => {
        draft.initialMoney = preset.val;
        moneyInput.value = String(preset.val);
        persistDraft();
        refreshWalletCreditReadouts();
        updateTopSummaryChips();
        updateLivePreviewPanel();
      });
      quickChipRefs.push({ btn: pBtn, val: preset.val });
      quickPills.appendChild(pBtn);
    });
    moneyBlock.appendChild(quickPills);

    // Dynamic active-world cash special currencies (equal-width grid with unit rates; cross_beacon split to standalone card!)
    const cashCurrDefs = [];
    let beaconDef = null;
    const seenCurrIds = new Set();
    (currency.specialCurrencies || []).forEach(sc => {
      const cid = safeText(sc?.id).trim();
      if (!cid || seenCurrIds.has(cid)) return;
      seenCurrIds.add(cid);
      const entry = {
        id: cid,
        name: safeText(sc.name || cid),
        defaultAmount: clampInt(sc.defaultAmount ?? sc.initialAmount ?? sc.default, 0, 999999999, 0),
      };
      if (cid === 'cross_beacon') beaconDef = entry;
      else cashCurrDefs.push(entry);
    });
    if (!beaconDef) {
      beaconDef = {
        id: 'cross_beacon',
        name: meta.defaultGachaTokenName || '跨界信标',
        defaultAmount: 10,
      };
    }

    if (cashCurrDefs.length > 0) {
      const currGrid = el('div', 'ks-opening-curr-grid');
      cashCurrDefs.forEach(sc => {
        const unitRate = ecoGetCurrencyRate(sc.id, world);
        const item = el('label', 'ks-opening-curr-item');
        const headRow = el('div', 'ks-opening-curr-head');
        headRow.appendChild(el('span', 'ks-opening-curr-label', sc.name));
        headRow.appendChild(el('span', 'ks-opening-rate-pill', `1 枚 = ${ecoFormatCredit(unitRate)} ◈`));
        const bodyRow = el('div', 'ks-opening-curr-body');
        const curVal = clampInt(
          draft.initialCurrencies?.[sc.id] !== undefined ? draft.initialCurrencies[sc.id] : sc.defaultAmount,
          0,
          999999999,
          sc.defaultAmount,
        );
        const cIn = el('input', 'ks-opening-input ks-opening-curr-input');
        cIn.type = 'number';
        cIn.min = '0';
        cIn.max = '999999999';
        cIn.value = String(curVal);
        cIn.setAttribute('data-ks-currency-id', sc.id);
        cIn.setAttribute('aria-label', `初始${sc.name}`);
        const estEl = el('span', 'ks-opening-credit-est');
        estEl.setAttribute('data-ks-curr-credit-est', sc.id);
        bindNumericDraftInput(cIn, {
          min: 0,
          max: 999999999,
          fallback: sc.defaultAmount,
          onValid: val => {
            if (!draft.initialCurrencies || typeof draft.initialCurrencies !== 'object') {
              draft.initialCurrencies = {};
            }
            draft.initialCurrencies[sc.id] = val;
            persistDraft();
            refreshWalletCreditReadouts();
            updateLivePreviewPanel();
          },
        });
        currInputs.push({ input: cIn, def: sc, estEl });
        appendAll(bodyRow, [cIn, estEl]);
        appendAll(item, [headRow, bodyRow]);
        currGrid.appendChild(item);
      });
      moneyBlock.appendChild(currGrid);
    }

    moneyBlock.appendChild(walletCreditTotalEl);

    // Standalone Tinted Gacha Ticket Card (cross_beacon strictly outside cash box!)
    const gachaCard = el('div', 'ks-opening-gacha-card');
    gachaCard.id = 'ks-opening-gacha-card';
    gachaCard.setAttribute('data-ks-gacha-card', '1');
    const gachaInfo = el('div', 'ks-opening-gacha-info');
    const gachaHead = el('div', 'ks-opening-gacha-head');
    gachaHead.appendChild(el('span', 'ks-opening-gacha-title', `初始抽卡券（${beaconDef.name}）`));
    gachaHead.appendChild(el('span', 'ks-opening-gacha-badge', '不计入现金与总身家'));
    gachaInfo.appendChild(gachaHead);
    gachaInfo.appendChild(el('div', 'ks-opening-gacha-sub', '1 枚 = 1 抽 · 仅用于小手机「跨界结缘」抽取伙伴与奇物'));
    const gachaCtrl = el('div', 'ks-opening-gacha-ctrl');
    const beaconCurVal = clampInt(
      draft.initialCurrencies?.cross_beacon !== undefined ? draft.initialCurrencies.cross_beacon : beaconDef.defaultAmount,
      0,
      999999999,
      beaconDef.defaultAmount,
    );
    const beaconIn = el('input', 'ks-opening-input ks-opening-curr-input');
    beaconIn.type = 'number';
    beaconIn.min = '0';
    beaconIn.max = '999999999';
    beaconIn.value = String(beaconCurVal);
    beaconIn.setAttribute('data-ks-currency-id', 'cross_beacon');
    beaconIn.setAttribute('aria-label', `初始抽卡券（${beaconDef.name}）`);
    const beaconEstEl = el('span', 'ks-opening-credit-est');
    beaconEstEl.setAttribute('data-ks-curr-credit-est', 'cross_beacon');
    bindNumericDraftInput(beaconIn, {
      min: 0,
      max: 999999999,
      fallback: beaconDef.defaultAmount,
      onValid: val => {
        if (!draft.initialCurrencies || typeof draft.initialCurrencies !== 'object') {
          draft.initialCurrencies = {};
        }
        draft.initialCurrencies.cross_beacon = val;
        persistDraft();
        refreshWalletCreditReadouts();
        updateLivePreviewPanel();
      },
    });
    currInputs.push({ input: beaconIn, def: beaconDef, estEl: beaconEstEl });
    appendAll(gachaCtrl, [beaconIn, el('span', 'ks-opening-curr-label', '枚'), beaconEstEl]);
    appendAll(gachaCard, [gachaInfo, gachaCtrl]);

    refreshWalletCreditReadouts();

    onUi(moneyResetBtn, 'click', () => {
      draft.initialMoney = defaultWorldMoney;
      draft.initialCredits = 0;
      moneyInput.value = String(defaultWorldMoney);
      draft.initialCurrencies = seedInitialCurrenciesForWorld(world, null);
      currInputs.forEach(({ input, def }) => {
        const v = draft.initialCurrencies[def.id] ?? def.defaultAmount;
        input.value = String(v);
      });
      persistDraft();
      refreshWalletCreditReadouts();
      updateTopSummaryChips();
      updateLivePreviewPanel();
      showOpeningToast('已恢复当前世界的默认初始资金与币种。', false);
    });

    modeSec.appendChild(moneyBlock);
    modeSec.appendChild(gachaCard);
    body.appendChild(modeSec);

    // --- Section 03: Two-Step Identity Mode ("扮演我自己" vs "扮演原著主角") & Worldline Exclusion ---
    let savePersonaBtnRef = null;
    let savePersonaHintRef = null;
    const refreshPersonaSaveState = () => {
      if (!savePersonaBtnRef) return;
      const canSave = hasEditablePersonaContent(draft);
      savePersonaBtnRef.disabled = !canSave;
      if (savePersonaHintRef) {
        savePersonaHintRef.textContent = canSave
          ? '已填写个人设定，可存为跨世界常驻人设，下次开局一键复用。'
          : '填写任意个人设定（如自定义姓名、出身、性格或外貌）后即可存为常驻人设。';
      }
    };
    const protagSec = makeSection(
      '03',
      '扮演身份与原著主角去留',
      isCanonPlay ? '代入原著主角' : '自建角色',
      'ks-sec-protag',
    );

    const identityRow = el('div', 'ks-opening-mode-row');
    const switchToSelf = () => {
      if (draft.identityMode === 'self') return;
      const prevPlayed = playedProtag;
      draft.identityMode = 'self';
      if (customIdentityStash) {
        Object.entries(customIdentityStash).forEach(([k, v]) => {
          draft[k] = v;
        });
      } else if (prevPlayed && draft.playerName === (prevPlayed.defaultName || prevPlayed.name)) {
        draft.playerName = getHostUserName();
      }
      syncCompanionDefaultsForIdentityMode('self');
      syncDraftWithExclusions(draft, world);
      draft.protagonistMode = deriveLegacyProtagonistMode(draft, world);
      persistDraft();
      renderLobby();
    };
    const switchToCanon = () => {
      if (draft.identityMode === 'canon') return;
      customIdentityStash = {
        ...extractPersonalPersonaFields(draft),
        faction: safeText(draft.faction),
        identityOrigin: safeText(draft.identityOrigin),
        goal: safeText(draft.goal),
        summary: safeText(draft.summary),
      };
      draft.identityMode = 'canon';
      draft.mtCleanPrequel = false;
      const chosen = canonProtags.find(p => p.id === draft.playedProtagonistId) || canonProtags[0] || null;
      if (chosen) {
        draft.playedProtagonistId = chosen.id;
        applyProtagonistPreset(chosen, true);
        applyTwinSelectionRules(world, chosen);
      }
      syncCompanionDefaultsForIdentityMode('canon');
      syncDraftWithExclusions(draft, world);
      draft.protagonistMode = '扮演原著主角';
      persistDraft();
      renderLobby();
    };

    const selfBtn = el('button', `ks-opening-mode-btn${!isCanonPlay ? ' is-active' : ''}`);
    selfBtn.type = 'button';
    selfBtn.setAttribute('data-ks-identity-mode', 'self');
    selfBtn.setAttribute('aria-pressed', !isCanonPlay ? 'true' : 'false');
    selfBtn.appendChild(el('strong', '', '扮演我自己的角色'));
    selfBtn.appendChild(el('small', '', '用自建角色或跨世界常驻人设开局，可逐个决定原著主角去留'));
    onUi(selfBtn, 'click', switchToSelf);

    const canonBtn = el('button', `ks-opening-mode-btn${isCanonPlay ? ' is-active' : ''}`);
    canonBtn.type = 'button';
    canonBtn.setAttribute('data-ks-identity-mode', 'canon');
    canonBtn.setAttribute('aria-pressed', isCanonPlay ? 'true' : 'false');
    canonBtn.appendChild(el('strong', '', '扮演原著主角'));
    canonBtn.appendChild(el('small', '', '代入本作主角或视角人物，自动载入原著初始档案与装备'));
    onUi(canonBtn, 'click', switchToCanon);

    appendAll(identityRow, [selfBtn, canonBtn]);
    protagSec.appendChild(identityRow);

    if (!isCanonPlay) {
      // Permanent Cross-World Persona Bar
      const savedPersona = loadMyPersona();
      const personaBar = el('div', 'ks-opening-persona-bar');
      personaBar.id = 'ks-persona-bar';
      const personaInfo = el('div', 'ks-opening-persona-info');
      personaInfo.appendChild(el(
        'span',
        '',
        savedPersona
          ? `常驻人设：${savedPersona.persona?.playerName || '已保存'}`
          : '常驻人设：未保存',
      ));
      const personaTip = makeTooltipPair(
        'persona-help',
        '仅保存姓名、性别、年龄、种族出身、性格、外貌衣着、说话习惯与口音等个人特征；切换世界也可一键复用，不会覆盖世界、章节、资金或同行者配置。',
        getRootRef,
      );
      personaInfo.appendChild(personaTip.btn);

      const personaActions = el('div', 'ks-opening-persona-actions');
      const applyPersonaBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '一键填入我的人设');
      applyPersonaBtn.type = 'button';
      applyPersonaBtn.id = 'ks-persona-apply';
      applyPersonaBtn.disabled = !savedPersona;
      onUi(applyPersonaBtn, 'click', () => {
        const res = applyMyPersona();
        if (res.ok) showOpeningToast(`已填入你的常驻人设「${res.persona.playerName || '旅人'}」。`, false);
        else showOpeningToast(res.reason || '尚未保存常驻人设。', true);
      });

      personaActions.appendChild(applyPersonaBtn);

      if (savedPersona) {
        const clearPersonaBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-danger-ghost', '清除');
        clearPersonaBtn.type = 'button';
        clearPersonaBtn.id = 'ks-persona-clear';
        onUi(clearPersonaBtn, 'click', async () => {
          const ok = await openConfirmModal({
            title: '清除常驻人设',
            message: '确定清除已保存的跨世界常驻人设吗？不会影响当前正在编辑的表单。',
            confirmLabel: '确认清除',
            danger: true,
          });
          if (!ok) return;
          clearMyPersona();
          renderLobby();
          showOpeningToast('已清除常驻人设。', false);
        });
        personaActions.appendChild(clearPersonaBtn);
      }

      if (customOcTemplate) {
        const ocTplBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '填入本世界职业模板');
        ocTplBtn.type = 'button';
        ocTplBtn.id = 'ks-apply-world-oc-template';
        onUi(ocTplBtn, 'click', () => {
          applyProtagonistPreset(customOcTemplate, true);
          persistDraft();
          renderLobby();
          showOpeningToast(`已填入「${world.name || world.id}」默认职业模板。`, false);
        });
        personaActions.appendChild(ocTplBtn);
      }

      appendAll(personaBar, [personaInfo, personaActions]);
      protagSec.appendChild(personaBar);
      protagSec.appendChild(personaTip.callout);

      // Stage 3.1: Compact Original Protagonist Avatar / Portrait Upload & HTTPS URL Card (__KS_PLAYER__)
      const pvCard = el('div', 'ks-opening-player-visual-card');
      pvCard.setAttribute('data-ks-opening-player-visual', '1');
      const pvPreviews = el('div', 'ks-opening-pv-previews');
      const playerMonogram = (safeText(draft.playerName).trim() || '我').slice(0, 1).toUpperCase();
      const pvCircle = el('div', 'ks-opening-pv-circle');
      pvCircle.setAttribute('data-ks-opening-pv-circle', '1');
      const pvPortrait = el('div', 'ks-opening-pv-portrait');
      pvPortrait.setAttribute('data-ks-opening-pv-portrait', '1');
      appendAll(pvPreviews, [pvCircle, pvPortrait]);

      const pvControls = el('div', 'ks-opening-pv-controls');
      const pvHead = el('div', 'ks-opening-pv-head');
      pvHead.appendChild(el('span', 'ks-opening-pv-title', '主角头像 / 立绘（确认启程后同步至角色卡与大图预览）'));
      const pvStatus = el('span', 'ks-opening-pv-status');
      pvHead.appendChild(pvStatus);

      const pvUrlIn = el('input', 'ks-opening-input');
      pvUrlIn.type = 'url';
      pvUrlIn.id = 'ks-opening-player-visual-url';
      pvUrlIn.placeholder = 'https://... 填写主角头像/立绘外链（可选）';
      pvUrlIn.value = safeText(draft.playerVisualUrl);
      pvUrlIn.setAttribute('data-ks-opening-player-url', '1');
      pvUrlIn.setAttribute('aria-label', '主角头像或立绘 HTTPS 外链');

      const pvErr = el('div', 'ks-opening-pv-err');
      pvErr.hidden = true;

      const pvFileIn = el('input');
      pvFileIn.type = 'file';
      pvFileIn.accept = 'image/*';
      pvFileIn.hidden = true;
      if (pvFileIn.style) pvFileIn.style.display = 'none';
      pvFileIn.setAttribute('aria-label', '选择本地主角头像或立绘');
      pvFileIn.setAttribute('data-ks-opening-player-file', '1');

      const pvUploadBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '选择本地头像/立绘');
      pvUploadBtn.type = 'button';
      pvUploadBtn.setAttribute('data-ks-opening-player-upload-btn', '1');
      onUi(pvUploadBtn, 'click', () => {
        try {
          pvFileIn.click?.();
        } catch {}
      });

      const pvClearBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '清除立绘');
      pvClearBtn.type = 'button';
      pvClearBtn.setAttribute('data-ks-opening-player-clear', '1');

      const renderPlayerVisualPreview = () => {
        const info = resolvePlayerPreviewImageSrc(draft);
        clearNode(pvCircle);
        clearNode(pvPortrait);
        const monoNow = (safeText(draft.playerName).trim() || playerMonogram || '我').slice(0, 1).toUpperCase();
        pvCircle.appendChild(el('span', '', monoNow));
        pvPortrait.appendChild(el('span', '', monoNow));
        if (info.src) {
          const cImg = el('img', 'ks-opening-pv-img');
          cImg.src = info.src;
          cImg.alt = '主角圆形头像预览';
          cImg.referrerPolicy = 'no-referrer';
          const pImg = el('img', 'ks-opening-pv-img');
          pImg.src = info.src;
          pImg.alt = '主角竖版立绘预览';
          pImg.referrerPolicy = 'no-referrer';
          onUi(cImg, 'error', () => { cImg.hidden = true; }, { once: true });
          onUi(pImg, 'error', () => { pImg.hidden = true; }, { once: true });
          pvCircle.appendChild(cImg);
          pvPortrait.appendChild(pImg);
        }
        if (info.mode === 'local') {
          pvStatus.textContent = '已载入本地头像/立绘';
        } else if (info.mode === 'local-pending') {
          pvStatus.textContent = '已绑定本地立绘（读取中…）';
        } else if (info.mode === 'url') {
          pvStatus.textContent = '已设置 https:// 外链立绘';
        } else {
          pvStatus.textContent = '当前：默认徽章';
        }
        pvClearBtn.disabled = !draft.playerVisualLocalId && !draft.playerVisualUrl;
      };

      onUi(pvFileIn, 'change', async () => {
        const file = pvFileIn.files?.[0];
        pvFileIn.value = '';
        if (!file) return;
        pvErr.hidden = true;
        const res = await uploadOpeningPlayerLocalBlob(file);
        if (!res.ok) {
          pvErr.textContent = res.error || '本地图片读取失败';
          pvErr.hidden = false;
          return;
        }
        draft.playerVisualLocalId = res.id;
        draft.playerVisualUrl = '';
        pvUrlIn.value = '';
        persistDraft();
        renderPlayerVisualPreview();
        refreshPersonaSaveState();
        showOpeningToast('已保存原创主角本地头像/立绘，确认启程后自动同步至角色卡与大图预览。', false);
      });

      const applyPvUrlValue = (showToastOnErr = false) => {
        const raw = safeText(pvUrlIn.value).trim();
        if (!raw) {
          draft.playerVisualUrl = '';
          pvErr.hidden = true;
          persistDraft();
          renderPlayerVisualPreview();
          return;
        }
        const check = normalizeCustomImageUrl(raw);
        if (!check.ok) {
          pvErr.textContent = check.error || '仅支持 https:// 图片链接';
          pvErr.hidden = false;
          if (showToastOnErr) showOpeningToast(pvErr.textContent, true);
          return;
        }
        pvErr.hidden = true;
        draft.playerVisualUrl = check.url;
        draft.playerVisualLocalId = '';
        persistDraft();
        renderPlayerVisualPreview();
        refreshPersonaSaveState();
      };
      onUi(pvUrlIn, 'change', () => applyPvUrlValue(false));
      onUi(pvUrlIn, 'blur', () => applyPvUrlValue(false));

      onUi(pvClearBtn, 'click', async () => {
        draft.playerVisualUrl = '';
        draft.playerVisualLocalId = '';
        pvUrlIn.value = '';
        pvErr.hidden = true;
        await syncPlayerVisualToConsoleStorage(draft, true);
        persistDraft();
        renderPlayerVisualPreview();
        refreshPersonaSaveState();
        showOpeningToast('已清除自定义主角头像/立绘。', false);
      });

      const pvActions = el('div', 'ks-opening-pv-actions');
      appendAll(pvActions, [pvUploadBtn, pvClearBtn, pvFileIn]);
      appendAll(pvControls, [pvHead, pvUrlIn, pvActions, pvErr]);
      appendAll(pvCard, [pvPreviews, pvControls]);
      protagSec.appendChild(pvCard);
      renderPlayerVisualPreview();

      if (draft.playerVisualLocalId && !openingBlobUrlMap.has(draft.playerVisualLocalId)) {
        hydrateLocalVisualBlobUrl(draft.playerVisualLocalId).then(objUrl => {
          if (objUrl && !destroyed) renderPlayerVisualPreview();
        });
      }
    } else if (canonProtags.length > 0) {
      // Canon Protagonist Avatar Cards ONLY (NO redundant visible dropdown, NO custom OC card mixed in!)
      const presetGrid = el('div', 'ks-opening-preset-grid');
      canonProtags.forEach(p => {
        const isSel = playedProtag && p.id === playedProtag.id;
        const pBtn = el('button', `ks-opening-preset-card${isSel ? ' is-selected' : ''}`);
        pBtn.type = 'button';
        pBtn.setAttribute('data-ks-protag-preset', p.id);
        pBtn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
        const pChar = getAllCharacters().find(c => c.id === (p.charId || p.id));
        const pForm = pChar ? resolveDefaultFormForChapter(pChar, chapter.num, isFreeMode) : '';
        const pAvatar = resolveAvatarUrlSafe(p.charId || p.id, pForm, p.avatarUrl, p.portraitUrl);
        const pCrop = resolveAvatarCropSafe(p.charId || p.id, p.avatarCrop || pChar?.avatarCrop, pForm, pAvatar);
        pBtn.appendChild(buildAvatarNode(
          resolveUnifiedMonogram(p.defaultName || p.name, pChar?.monogram || '?'),
          pChar?.avatarBg || world?.themeColor || '#475569',
          pAvatar,
          p.defaultName || p.name,
          pCrop,
        ));
        const pMeta = el('div', 'ks-opening-preset-meta');
        pMeta.appendChild(el('div', 'ks-opening-preset-name', p.name));
        const badgeSuffix = p.isPovPreset ? ' · 视角预设' : '';
        pMeta.appendChild(el('div', 'ks-opening-preset-role', `${p.roleLabel}${badgeSuffix}`));
        pBtn.appendChild(pMeta);
        onUi(pBtn, 'click', () => {
          draft.playedProtagonistId = p.id;
          applyProtagonistPreset(p, true);
          applyTwinSelectionRules(world, p);
          syncDraftWithExclusions(draft, world);
          persistDraft();
          renderLobby();
        });
        presetGrid.appendChild(pBtn);
      });
      protagSec.appendChild(presetGrid);

      // v0.3.6: Show selected canon protagonist's full standing portrait preview (portraitUrl) separate from small card avatar (avatarUrl).
      if (playedProtag) {
        const playedCharDef = getAllCharacters().find(c => c.id === (playedProtag.charId || playedProtag.id)) || null;
        const playedSafeForm = playedCharDef ? resolveDefaultFormForChapter(playedCharDef, chapter.num, isFreeMode) : '';
        const playedFullPortrait = resolvePortraitUrlSafe(
          playedProtag.charId || playedProtag.id,
          playedSafeForm,
          playedProtag.portraitUrl,
        );
        const playedPortraitKind = resolvePortraitKindSafe(
          playedProtag.charId || playedProtag.id,
          playedProtag.portraitKind,
          playedProtag.avatarCrop || playedCharDef?.avatarCrop,
        );
        if (playedFullPortrait) {
          const previewCard = el('div', 'ks-opening-canon-preview-card');
          previewCard.setAttribute('data-ks-canon-protag-preview', playedProtag.id);
          const frame = el('div', 'ks-opening-canon-portrait-frame');
          const fallbackMono = el(
            'span',
            'ks-opening-canon-portrait-fallback',
            resolveUnifiedMonogram(playedProtag.defaultName || playedProtag.name, playedCharDef?.monogram || '?'),
          );
          fallbackMono.hidden = true;
          if (fallbackMono.style) fallbackMono.style.display = 'none';
          const pImg = el('img', 'ks-opening-canon-portrait-img');
          pImg.alt = `${playedProtag.defaultName || playedProtag.name}立绘预览`;
          pImg.loading = 'lazy';
          pImg.decoding = 'async';
          pImg.referrerPolicy = 'no-referrer';
          pImg.draggable = false;
          pImg.setAttribute('data-ks-canon-portrait-img', playedProtag.id);
          pImg.setAttribute('data-ks-portrait-kind', playedPortraitKind);
          attachSafeDualImage(pImg, playedFullPortrait, {
            onAllFailed: () => {
              pImg.hidden = true;
              if (pImg.style) pImg.style.display = 'none';
              fallbackMono.hidden = false;
              if (fallbackMono.style) fallbackMono.style.display = '';
            },
          });
          appendAll(frame, [pImg, fallbackMono]);

          const pInfo = el('div', 'ks-opening-canon-preview-info');
          const pHead = el('div', 'ks-opening-canon-preview-head');
          pHead.appendChild(el('span', 'ks-opening-preset-name', playedProtag.defaultName || playedProtag.name));
          pHead.appendChild(el('span', 'ks-opening-pill', playedProtag.roleLabel || '原著主角'));
          pInfo.appendChild(pHead);
          const pBio = safeText(playedProtag.summary || playedCharDef?.summary || '').trim();
          if (pBio) pInfo.appendChild(el('p', 'ks-opening-canon-preview-summary', pBio));
          appendAll(previewCard, [frame, pInfo]);
          protagSec.appendChild(previewCard);
        }
      }

      if (playedProtag?.exclusiveTwinId) {
        const twinChar = getAllCharacters().find(c => c.id === playedProtag.exclusiveTwinId);
        const twinName = twinChar?.name || playedProtag.exclusiveTwinId;
        const selfDisplay = playedProtag.defaultName || playedProtag.name;
        if (isPlayedSiblingTwin) {
          const pairedNow = shouldAutoPairTwin(world, chapter.num, isFreeMode, playedProtag, twinChar);
          protagSec.appendChild(el(
            'div',
            'ks-opening-note',
            pairedNow
              ? `当前扮演「${selfDisplay}」，搭档「${twinName}」将在本章默认同行。`
              : `当前扮演「${selfDisplay}」，「${twinName}」在本章默认暂未同行。`,
          ));
        } else {
          protagSec.appendChild(el(
            'div',
            'ks-opening-note',
            `当前扮演「${selfDisplay}」，另一性别/互斥版本「${twinName}」将自动隐藏，避免同位角色冲突。`,
          ));
        }
      }
    }

    // Step 2: Per-Protagonist Disposition (handles 1 or 2+ canon protagonists generically across all worlds)
    const dispositionTargets = getCanonProtagonistsForDisposition(world).filter(p => {
      const cid = p.charId || p.id;
      if (isCanonPlay && playedCharId && cid === playedCharId) return false;
      if (isCanonPlay && isPlayedExclusiveCounterpart && twinPartnerId && cid === twinPartnerId) return false;
      return true;
    });
    if (dispositionTargets.length > 0) {
      const stepSub = el('div', 'ks-opening-step-subhead');
      const stepLbl = el('span', 'ks-opening-label');
      stepLbl.appendChild(el('span', '', '本作原著主角去留'));
      const dispTip = makeTooltipPair(
        'disp-help',
        '可对每位原著主角单独选择：照常存在（与你并存交汇）、由我顶替其戏份（核心主角位由你顶替，该主角在本存档不安排出场），或彻底剔除出本存档世界线（剔除后其世界书、通讯录、主动来信与出场均自动静默）。',
        getRootRef,
      );
      stepLbl.appendChild(dispTip.btn);
      stepSub.appendChild(stepLbl);
      protagSec.appendChild(stepSub);
      protagSec.appendChild(dispTip.callout);

      const dispList = el('div', 'ks-opening-disp-list');
      dispositionTargets.forEach(p => {
        const cid = p.charId || p.id;
        const currentDisp = draft.protagonistDispositions?.[cid] || 'keep';
        const row = el('div', 'ks-opening-disp-row');
        row.setAttribute('data-ks-protag-row', cid);

        const charBox = el('div', 'ks-opening-disp-char');
        const pChar = getAllCharacters().find(c => c.id === cid);
        const pForm = pChar ? resolveDefaultFormForChapter(pChar, chapter.num, isFreeMode) : '';
        const pAvatar = resolveAvatarUrlSafe(cid, pForm, p.avatarUrl, p.portraitUrl);
        const pCrop = resolveAvatarCropSafe(cid, p.avatarCrop || pChar?.avatarCrop, pForm, pAvatar);
        charBox.appendChild(buildAvatarNode(
          resolveUnifiedMonogram(p.defaultName || p.name, pChar?.monogram || '?'),
          pChar?.avatarBg || world?.themeColor || '#475569',
          pAvatar,
          p.defaultName || p.name,
          pCrop,
          true,
        ));
        const cText = el('div', 'ks-opening-preset-meta');
        cText.appendChild(el('div', 'ks-opening-preset-name', p.defaultName || p.name));
        cText.appendChild(el('div', 'ks-opening-preset-role', p.roleLabel));
        charBox.appendChild(cText);

        const segGroup = el('div', 'ks-opening-seg-group');
        [
          { val: 'keep', label: '照常存在', danger: false },
          { val: 'replace', label: '我顶替其戏份', danger: false },
          { val: 'exclude', label: '彻底剔除', danger: true },
        ].forEach(opt => {
          const active = currentDisp === opt.val;
          const sBtn = el(
            'button',
            `ks-opening-seg-btn${active ? ' is-active' : ''}${opt.danger ? ' is-danger' : ''}`,
            opt.label,
          );
          sBtn.type = 'button';
          sBtn.setAttribute('data-ks-protag-char', cid);
          sBtn.setAttribute('data-ks-protag-disposition', opt.val);
          sBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          onUi(sBtn, 'click', () => {
            if (!draft.protagonistDispositions || typeof draft.protagonistDispositions !== 'object') {
              draft.protagonistDispositions = {};
            }
            draft.protagonistDispositions[cid] = opt.val;
            syncDraftWithExclusions(draft, world);
            draft.protagonistMode = deriveLegacyProtagonistMode(draft, world);
            persistDraft();
            renderLobby();
          });
          segGroup.appendChild(sBtn);
        });

        appendAll(row, [charBox, segGroup]);
        dispList.appendChild(row);
      });
      protagSec.appendChild(dispList);
    }

    // Conditional Handover Strategy Box when any character is excluded
    const allCanonExcluded = dispositionTargets.length > 0 && dispositionTargets.every(
      p => (draft.protagonistDispositions?.[p.charId || p.id] || 'keep') === 'exclude',
    );
    if (excludedSet.size > 0) {
      const handoverBox = el('div', 'ks-opening-handover-box');
      handoverBox.id = 'ks-worldline-handover-box';
      const hRow = el('div', 'ks-opening-handover-row');
      const hLbl = el('span', 'ks-opening-label');
      hLbl.appendChild(el('span', '', `剔除后主线交接（已剔除 ${excludedSet.size} 位）`));
      const hTip = makeTooltipPair(
        'handover-help',
        '平滑交棒：被剔除角色的必备主线职责由你或合理在场角色自然接管，确保不卡关；自由蝴蝶效应：彻底放开，因角色缺席引发的剧情空白与连锁变数全由世界自由演化。',
        getRootRef,
      );
      hLbl.appendChild(hTip.btn);

      const hSeg = el('div', 'ks-opening-seg-group');
      [
        { val: '平滑交棒', label: '平滑交棒（推荐）' },
        { val: '自由蝴蝶效应', label: '自由蝴蝶效应' },
      ].forEach(st => {
        const active = normalizeTransitionStyle(draft.worldlineTransitionStyle) === st.val;
        const b = el('button', `ks-opening-seg-btn${active ? ' is-active' : ''}`, st.label);
        b.type = 'button';
        b.setAttribute('data-ks-worldline-style', st.val);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        onUi(b, 'click', () => {
          draft.worldlineTransitionStyle = st.val;
          persistDraft();
          renderLobby();
        });
        hSeg.appendChild(b);
      });
      appendAll(hRow, [hLbl, hSeg]);
      handoverBox.appendChild(hRow);
      handoverBox.appendChild(hTip.callout);

      if (allCanonExcluded) {
        const bearerInput = makeInput('ks-key-bearer', 'keyEventBearer', draft.keyEventBearer, '例如：其他原作角色 / 玩家');
        onUi(bearerInput, 'input', () => {
          draft.keyEventBearer = bearerInput.value;
          persistDraft();
          updateLivePreviewPanel();
        });
        handoverBox.appendChild(makeField('关键事件承担者', bearerInput));
      }
      protagSec.appendChild(handoverBox);
    }

    // Task 2C.1 (v0.4.4): Optional clean-prequel toggle for Mushoku Tensei Ch4+ (original character modes only)
    if (isMtCleanPrequelEligible(world.id, chapter.num, isCanonPlay)) {
      const cleanBox = el('div', 'ks-opening-worldline-toggle-box');
      cleanBox.id = 'ks-mt-clean-prequel-box';
      cleanBox.setAttribute('data-ks-worldline-toggle', 'mtCleanPrequel');

      const cleanLabel = el('label', 'ks-opening-toggle-label ks-opening-worldline-toggle-label');
      const cleanCheck = el('input');
      cleanCheck.type = 'checkbox';
      cleanCheck.id = 'ks-mt-clean-prequel-check';
      cleanCheck.setAttribute('data-ks-field', 'mtCleanPrequel');
      cleanCheck.checked = Boolean(draft.mtCleanPrequel);
      const cleanTitle = el('span', 'ks-opening-worldline-toggle-title', '原著前情洁净（无职·艾莉丝）');
      appendAll(cleanLabel, [cleanCheck, cleanTitle]);

      const cleanDesc = el(
        'div',
        'ks-opening-worldline-toggle-desc',
        '勾选后：第 3 章末艾莉丝仅因实力落差留信赴剑之圣地苦修，与鲁迪乌斯未发生亲密越界关系（默认关闭＝按原著）',
      );

      if (draft.mtCleanPrequel && cleanBox.classList) cleanBox.classList.add('is-checked');
      onUi(cleanCheck, 'change', () => {
        draft.mtCleanPrequel = Boolean(cleanCheck.checked);
        if (cleanBox.classList) cleanBox.classList.toggle('is-checked', draft.mtCleanPrequel);
        persistDraft();
        updateLivePreviewPanel();
      });

      appendAll(cleanBox, [cleanLabel, cleanDesc]);
      protagSec.appendChild(cleanBox);
    }

    // Collapsed Accordion: 进阶：剔除指定配角
    const canonProtagIds = new Set(getCanonProtagonistsForDisposition(world).map(p => p.charId || p.id));
    const excludableNpcs = allViewChars.filter(ch => !canonProtagIds.has(ch.id));
    const activeExcludedNpcCount = excludableNpcs.filter(ch => (draft.excludedNpcIds || []).includes(ch.id)).length;
    const npcExclScope = makeScopedRegistry();
    const npcExclAcc = makeAccordion(
      'exclude-npcs',
      '进阶：剔除指定配角',
      activeExcludedNpcCount > 0 ? `已剔除 ${activeExcludedNpcCount} 位` : '可选',
      bodyEl => {
        const npcSearch = el('input', 'ks-opening-input');
        npcSearch.type = 'search';
        npcSearch.id = 'ks-exclude-npc-search';
        npcSearch.placeholder = '按名字筛选配角…';
        npcSearch.value = excludeNpcSearch;
        const chipGrid = el('div', 'ks-opening-npc-chip-grid');

        const renderNpcChips = () => {
          npcExclScope.clear();
          clearNode(chipGrid);
          const q = excludeNpcSearch.trim().toLowerCase();
          const filtered = excludableNpcs.filter(ch => {
            if (!q) return true;
            const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
            const hay = `${pres.openingName} ${pres.subLabel}`.toLowerCase();
            return hay.includes(q);
          });
          if (!filtered.length) {
            chipGrid.appendChild(el('span', 'ks-opening-sec-hint', '没有匹配的配角。'));
            return;
          }
          filtered.forEach(ch => {
            const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
            const isExcl = (draft.excludedNpcIds || []).includes(ch.id);
            const chip = el('button', `ks-opening-npc-chip${isExcl ? ' is-excluded' : ''}`, isExcl ? `✕ ${pres.openingName}` : pres.openingName);
            chip.type = 'button';
            chip.setAttribute('data-ks-exclude-npc', ch.id);
            chip.setAttribute('aria-pressed', isExcl ? 'true' : 'false');
            npcExclScope.on(chip, 'click', () => {
              const cur = Array.isArray(draft.excludedNpcIds) ? [...draft.excludedNpcIds] : [];
              const idx = cur.indexOf(ch.id);
              if (idx >= 0) cur.splice(idx, 1);
              else cur.push(ch.id);
              draft.excludedNpcIds = cur;
              syncDraftWithExclusions(draft, world);
              persistDraft();
              renderLobby();
            });
            chipGrid.appendChild(chip);
          });
        };

        onUi(npcSearch, 'input', () => {
          excludeNpcSearch = npcSearch.value;
          renderNpcChips();
        });
        appendAll(bodyEl, [npcSearch, chipGrid]);
        renderNpcChips();
      },
      { id: 'ks-exclude-npc-accordion' },
    );
    protagSec.appendChild(npcExclAcc.wrap);
    body.appendChild(protagSec);

    // --- Section 04: Character Creator (Compact Core Grid + 5 Default-Closed Accordions) ---
    const charSec = makeSection('04', '主角档案与初始设定', '可留空自动补全', 'ks-sec-char');
    const charGrid = el('div', 'ks-opening-form-grid');

    const bindFieldInput = (node, key, onExtra = null) => {
      onUi(node, 'input', () => {
        draft[key] = node.value;
        persistDraft();
        refreshPersonaSaveState();
        onExtra?.();
        updateLivePreviewPanel();
      });
      return node;
    };

    const nameInput = bindFieldInput(makeInput('ks-char-name', 'playerName', draft.playerName, '输入角色姓名'), 'playerName');
    const genderInput = bindFieldInput(makeInput('ks-char-gender', 'gender', draft.gender, '男 / 女 / 自定义代词'), 'gender');
    const ageInput = makeInput('ks-char-age', 'age', String(draft.age), '18', 'number');
    ageInput.min = '0';
    ageInput.max = '9999';
    ageInput.style.maxWidth = '110px';
    bindNumericDraftInput(ageInput, {
      min: 0,
      max: 9999,
      fallback: 18,
      onValid: val => {
        draft.age = val;
        persistDraft();
        refreshPersonaSaveState();
        updateLivePreviewPanel();
      },
    });
    const raceInput = bindFieldInput(makeInput('ks-char-race', 'raceOrigin', draft.raceOrigin, '例如：人类 / 跨界旅人 / 见习骑士'), 'raceOrigin');
    const factionInput = bindFieldInput(makeInput('ks-char-faction', 'faction', draft.faction, '例如：数探事务所 / 自由身'), 'faction');
    const originDatalist = el('datalist');
    originDatalist.id = 'ks-origin-datalist';
    ['本地居民', '异界穿越者', '转生者', '跨界旅人'].forEach(label => {
      const opt = el('option');
      opt.value = label;
      originDatalist.appendChild(opt);
    });
    const originInput = bindFieldInput(makeInput('ks-char-origin-type', 'identityOrigin', draft.identityOrigin, '本地居民 / 异界穿越者 / 转生者'), 'identityOrigin');
    originInput.setAttribute('list', 'ks-origin-datalist');
    const originField = makeField('身份来历', originInput);
    originField.appendChild(originDatalist);
    const personalityInput = bindFieldInput(makeInput('ks-char-personality', 'personality', draft.personality, '例如：冷静务实、好奇心强'), 'personality');
    const goalInput = bindFieldInput(makeInput('ks-char-goal', 'goal', draft.goal, '例如：查明开局事件线索'), 'goal');

    appendAll(charGrid, [
      makeField('姓名 *', nameInput),
      makeField('性别与代词', genderInput),
      makeField('年龄', ageInput),
      makeField('种族或出身', raceInput),
      makeField('阵营', factionInput),
      originField,
      makeField('性格', personalityInput),
      makeField('当前目标', goalInput),
    ]);
    charSec.appendChild(charGrid);

    // Accordion 4.1: 外观与衣着 + 说话习惯 + 摘要
    const countFilledAppearance = () => [
      draft.appearance,
      draft.outfitTop,
      draft.outfitBottom,
      draft.outfitAccessory,
      draft.outfitOther,
      draft.speechStyle,
      draft.summary,
    ].filter(v => safeText(v).trim()).length;

    const appAcc = makeAccordion(
      'appearance',
      '外观、衣着与说话习惯',
      countFilledAppearance() > 0 ? `已填 ${countFilledAppearance()} 项` : '可选',
      (bodyEl, ctrl) => {
        const refreshAppBadge = () => {
          const n = countFilledAppearance();
          ctrl.setBadge(n > 0 ? `已填 ${n} 项` : '可选');
        };
        const g = el('div', 'ks-opening-form-grid');
        const appearanceArea = bindFieldInput(makeTextarea('ks-char-appearance', 'appearance', draft.appearance, '发色、瞳色、体型、气质特征等', 2), 'appearance', refreshAppBadge);
        const topInput = bindFieldInput(makeInput('ks-char-top', 'outfitTop', draft.outfitTop, '上装描述（可选）'), 'outfitTop', refreshAppBadge);
        const bottomInput = bindFieldInput(makeInput('ks-char-bottom', 'outfitBottom', draft.outfitBottom, '下装与鞋履（可选）'), 'outfitBottom', refreshAppBadge);
        const accessoryInput = bindFieldInput(makeInput('ks-char-accessory', 'outfitAccessory', draft.outfitAccessory, '饰品或徽章（可选）'), 'outfitAccessory', refreshAppBadge);
        const otherInput = bindFieldInput(makeInput('ks-char-other', 'outfitOther', draft.outfitOther, '随身特征或细节（可选）'), 'outfitOther', refreshAppBadge);
        const speechInput = bindFieldInput(makeInput('ks-char-speech', 'speechStyle', draft.speechStyle, '例如：礼貌冷静、希望伙伴直呼名字'), 'speechStyle', refreshAppBadge);
        const summaryArea = bindFieldInput(makeTextarea('ks-char-summary', 'summary', draft.summary, '留空将根据当前配置自动生成自然简介', 2), 'summary', refreshAppBadge);
        appendAll(g, [
          makeField('外貌特征', appearanceArea, true),
          makeField('上装', topInput),
          makeField('下装', bottomInput),
          makeField('饰品', accessoryInput),
          makeField('其他外观细节', otherInput),
          makeField('语言口音与称呼偏好', speechInput, true),
          makeField('开局设定摘要', summaryArea, true),
        ]);
        bodyEl.appendChild(g);
      },
    );
    charSec.appendChild(appAcc.wrap);

    // Accordion 4.2: 自定义开场情景
    const scenAcc = makeAccordion(
      'scenario',
      '自定义开场情景',
      safeText(draft.customOpeningScenario).trim() ? '已填' : '可选',
      (bodyEl, ctrl) => {
        const customScenarioArea = bindFieldInput(
          makeTextarea('ks-char-custom-scenario', 'customOpeningScenario', draft.customOpeningScenario, '可选：描述第一幕想切入的氛围、意外插曲或开场行动', 2),
          'customOpeningScenario',
          () => ctrl.setBadge(safeText(draft.customOpeningScenario).trim() ? '已填' : '可选'),
        );
        bodyEl.appendChild(makeField('第一幕切入情景', customScenarioArea, true));
      },
    );
    charSec.appendChild(scenAcc.wrap);

    // Accordion 4.3: 自定义初始能力 (H-08 partial re-render + auto-focus)
    if (!Array.isArray(draft.customAbilities)) draft.customAbilities = [];
    const abScope = makeScopedRegistry();
    const abAcc = makeAccordion(
      'abilities',
      '自定义初始能力',
      `${draft.customAbilities.length} 项`,
      (bodyEl, ctrl) => {
        const abHead = el('div', 'ks-opening-custom-head');
        abHead.appendChild(el('span', 'ks-opening-sec-hint', '将自动加入你的角色能力栏'));
        const addAbBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '+ 添加能力');
        addAbBtn.type = 'button';
        addAbBtn.id = 'ks-add-ability';
        addAbBtn.setAttribute('data-ks-add-custom', 'ability');
        abHead.appendChild(addAbBtn);
        const abList = el('div', 'ks-opening-custom-list');

        const renderAbilitiesList = (focusIdx = -1) => {
          abScope.clear();
          clearNode(abList);
          ctrl.setBadge(`${draft.customAbilities.length} 项`);
          draft.customAbilities.forEach((ab, idx) => {
            const row = el('div', 'ks-opening-custom-row');
            row.setAttribute('data-ks-ability-row', String(idx));
            const nIn = el('input', 'ks-opening-input');
            nIn.type = 'text';
            nIn.placeholder = '能力名称';
            nIn.value = safeText(ab.name);
            nIn.setAttribute('data-ks-ability-name', String(idx));
            abScope.on(nIn, 'input', () => {
              draft.customAbilities[idx] = { ...draft.customAbilities[idx], name: nIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            const dIn = el('input', 'ks-opening-input');
            dIn.type = 'text';
            dIn.placeholder = '能力效果与说明';
            dIn.value = safeText(ab.desc);
            dIn.setAttribute('data-ks-ability-desc', String(idx));
            abScope.on(dIn, 'input', () => {
              draft.customAbilities[idx] = { ...draft.customAbilities[idx], desc: dIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            const delBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '移除');
            delBtn.type = 'button';
            delBtn.setAttribute('data-ks-remove-ability', String(idx));
            abScope.on(delBtn, 'click', () => {
              draft.customAbilities.splice(idx, 1);
              persistDraft();
              renderAbilitiesList();
              updateLivePreviewPanel();
            });
            appendAll(row, [nIn, dIn, delBtn]);
            abList.appendChild(row);
            if (idx === focusIdx) {
              try {
                nIn.focus?.();
              } catch {}
            }
          });
        };

        onUi(addAbBtn, 'click', () => {
          draft.customAbilities.push({ name: '', desc: '' });
          persistDraft();
          renderAbilitiesList(draft.customAbilities.length - 1);
        });
        appendAll(bodyEl, [abHead, abList]);
        renderAbilitiesList();
      },
    );
    abAcc.wrap.setAttribute('data-ks-custom-block', 'abilities');
    charSec.appendChild(abAcc.wrap);

    // Accordion 4.3B: Stage 3.1 自定义初始装备（世界精选装备下拉 + 手动自定义，锁定合并写入 /持有/装备）
    if (!Array.isArray(draft.customEquipment)) draft.customEquipment = [];
    const equipScope = makeScopedRegistry();
    const worldEquipCatalog = Array.isArray(world?.starterEquipmentCatalog) ? world.starterEquipmentCatalog : [];
    const equipAcc = makeAccordion(
      'custom-equipment',
      '自定义初始装备',
      `${draft.customEquipment.length} 件`,
      (bodyEl, ctrl) => {
        const eqHead = el('div', 'ks-opening-custom-head');
        eqHead.appendChild(el('span', 'ks-opening-sec-hint', '可直接套用本世界精选装备预案，或选「＋ 自定义装备」手动微调'));
        const addEqBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '+ 添加装备');
        addEqBtn.type = 'button';
        addEqBtn.id = 'ks-add-equipment';
        addEqBtn.setAttribute('data-ks-add-custom', 'equipment');
        eqHead.appendChild(addEqBtn);
        const eqList = el('div', 'ks-opening-custom-list');

        const renderEquipList = (focusIdx = -1) => {
          equipScope.clear();
          clearNode(eqList);
          ctrl.setBadge(`${draft.customEquipment.length} 件`);
          draft.customEquipment.forEach((eq, idx) => {
            const card = el('div', 'ks-opening-entry-card');
            card.setAttribute('data-ks-equip-row', String(idx));

            const topRow = el('div', 'ks-opening-entry-top');
            const catSel = el('select', 'ks-opening-select');
            catSel.setAttribute('data-ks-equip-catalog', String(idx));
            catSel.setAttribute('aria-label', '选择当前世界精选装备或自定义');
            worldEquipCatalog.forEach(item => {
              const cid = safeText(item?.id).trim();
              if (!cid) return;
              const opt = el('option', '', `${safeText(item.name)}（${safeText(item.slot || '装备')} · ${safeText(item.quality || '精良')}）`);
              opt.value = cid;
              catSel.appendChild(opt);
            });
            const customOpt = el('option', '', '＋ 自定义装备（手动输入）');
            customOpt.value = '__custom__';
            catSel.appendChild(customOpt);
            const hasMatch = eq.catalogId && worldEquipCatalog.some(c => c.id === eq.catalogId);
            catSel.value = hasMatch ? eq.catalogId : '__custom__';

            const delBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '移除');
            delBtn.type = 'button';
            delBtn.setAttribute('data-ks-remove-equip', String(idx));
            equipScope.on(delBtn, 'click', () => {
              draft.customEquipment.splice(idx, 1);
              persistDraft();
              renderEquipList();
              updateLivePreviewPanel();
            });
            appendAll(topRow, [catSel, delBtn]);

            const grid1 = el('div', 'ks-opening-subgrid-3');
            const nameField = el('label', 'ks-opening-mini-field');
            nameField.appendChild(el('span', 'ks-opening-mini-label', '装备名称'));
            const nameIn = el('input', 'ks-opening-input');
            nameIn.type = 'text';
            nameIn.placeholder = '输入装备名称';
            nameIn.value = safeText(eq.name);
            nameIn.setAttribute('data-ks-equip-name', String(idx));
            equipScope.on(nameIn, 'input', () => {
              draft.customEquipment[idx] = { ...draft.customEquipment[idx], name: nameIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            nameField.appendChild(nameIn);

            const slotField = el('label', 'ks-opening-mini-field');
            slotField.appendChild(el('span', 'ks-opening-mini-label', '装备部位'));
            const slotSel = el('select', 'ks-opening-select');
            slotSel.setAttribute('data-ks-equip-slot', String(idx));
            EQUIPMENT_SLOTS.forEach(s => {
              const o = el('option', '', s);
              o.value = s;
              slotSel.appendChild(o);
            });
            slotSel.value = EQUIPMENT_SLOTS.includes(eq.slot) ? eq.slot : EQUIPMENT_SLOTS[0];
            equipScope.on(slotSel, 'change', () => {
              draft.customEquipment[idx] = { ...draft.customEquipment[idx], slot: slotSel.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            slotField.appendChild(slotSel);

            const qualField = el('label', 'ks-opening-mini-field');
            qualField.appendChild(el('span', 'ks-opening-mini-label', '品质'));
            const qualSel = el('select', 'ks-opening-select');
            qualSel.setAttribute('data-ks-equip-quality', String(idx));
            ITEM_QUALITIES.forEach(q => {
              const o = el('option', '', q);
              o.value = q;
              qualSel.appendChild(o);
            });
            qualSel.value = ITEM_QUALITIES.includes(eq.quality) ? eq.quality : '精良';
            equipScope.on(qualSel, 'change', () => {
              draft.customEquipment[idx] = { ...draft.customEquipment[idx], quality: qualSel.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            qualField.appendChild(qualSel);
            appendAll(grid1, [nameField, slotField, qualField]);

            const grid2 = el('div', 'ks-opening-subgrid-2');
            const valField = el('label', 'ks-opening-mini-field');
            const valHead = el('span', 'ks-opening-mini-label');
            valHead.appendChild(el('span', '', `估值（${currency.primaryName}）`));
            const valCrSpan = el('span', 'ks-opening-credit-est', `≈ ${ecoFormatCredit(ecoConvertToCredits(eq.value, 'primary', world))} ◈`);
            valHead.appendChild(valCrSpan);
            const valIn = el('input', 'ks-opening-input');
            valIn.type = 'number';
            valIn.min = '0';
            valIn.max = '999999999';
            valIn.value = String(clampInt(eq.value, 0, 999999999, 0));
            valIn.setAttribute('data-ks-equip-value', String(idx));
            bindNumericDraftInput(valIn, {
              min: 0,
              max: 999999999,
              fallback: 0,
              onValid: v => {
                draft.customEquipment[idx] = { ...draft.customEquipment[idx], value: v };
                valCrSpan.textContent = `≈ ${ecoFormatCredit(ecoConvertToCredits(v, 'primary', world))} ◈`;
                persistDraft();
                updateLivePreviewPanel();
              },
            }, equipScope.on);
            appendAll(valField, [valHead, valIn]);

            const descField = el('label', 'ks-opening-mini-field');
            descField.appendChild(el('span', 'ks-opening-mini-label', '装备描述'));
            const descIn = el('input', 'ks-opening-input');
            descIn.type = 'text';
            descIn.placeholder = '外观、来历或特点（可选）';
            descIn.value = safeText(eq.description);
            descIn.setAttribute('data-ks-equip-desc', String(idx));
            equipScope.on(descIn, 'input', () => {
              draft.customEquipment[idx] = { ...draft.customEquipment[idx], description: descIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            descField.appendChild(descIn);
            appendAll(grid2, [valField, descField]);

            const eqCheckLbl = el('label', 'ks-opening-toggle-label');
            const eqCheck = el('input');
            eqCheck.type = 'checkbox';
            eqCheck.checked = eq.equipped !== false;
            eqCheck.setAttribute('data-ks-equip-equipped', String(idx));
            equipScope.on(eqCheck, 'change', () => {
              draft.customEquipment[idx] = { ...draft.customEquipment[idx], equipped: Boolean(eqCheck.checked) };
              persistDraft();
              updateLivePreviewPanel();
            });
            eqCheckLbl.appendChild(eqCheck);
            eqCheckLbl.appendChild(el('span', '', '开局默认已装备'));

            equipScope.on(catSel, 'change', () => {
              const pickedId = catSel.value;
              const matched = worldEquipCatalog.find(c => c.id === pickedId);
              if (matched) {
                const nextSlot = EQUIPMENT_SLOTS.includes(matched.slot) ? matched.slot : '主武器';
                const nextQual = ITEM_QUALITIES.includes(matched.quality) ? matched.quality : '精良';
                const nextVal = clampInt(matched.value, 0, 999999999, 0);
                draft.customEquipment[idx] = {
                  catalogId: matched.id,
                  name: safeText(matched.name).trim(),
                  slot: nextSlot,
                  quality: nextQual,
                  value: nextVal,
                  description: safeText(matched.description).trim(),
                  equipped: matched.equipped !== false,
                };
              } else {
                draft.customEquipment[idx] = { ...draft.customEquipment[idx], catalogId: '__custom__' };
              }
              persistDraft();
              renderEquipList();
              updateLivePreviewPanel();
            });

            appendAll(card, [topRow, grid1, grid2, eqCheckLbl]);
            eqList.appendChild(card);
            if (idx === focusIdx) {
              try {
                nameIn.focus?.();
              } catch {}
            }
          });
        };

        onUi(addEqBtn, 'click', () => {
          draft.customEquipment.push({
            catalogId: '__custom__',
            name: '',
            slot: '主武器',
            quality: '精良',
            value: 0,
            description: '',
            equipped: true,
          });
          persistDraft();
          renderEquipList(draft.customEquipment.length - 1);
        });
        appendAll(bodyEl, [eqHead, eqList]);
        renderEquipList();
      },
    );
    equipAcc.wrap.setAttribute('data-ks-section', 'custom-equipment');
    equipAcc.wrap.setAttribute('data-ks-custom-block', 'equipment');
    charSec.appendChild(equipAcc.wrap);

    // Accordion 4.3C: Stage 3.1 初始房产、载具与经营资产（按世界预案 + 手动自定义，锁定写入 /持有/资产）
    if (!Array.isArray(draft.customAssets)) draft.customAssets = [];
    const assetScope = makeScopedRegistry();
    const worldAssetCatalog = Array.isArray(world?.starterAssetsCatalog) ? world.starterAssetsCatalog : [];
    const assetPageCfg = world?.assetPageConfig && typeof world.assetPageConfig === 'object' ? world.assetPageConfig : null;
    const assetCategories = Array.isArray(assetPageCfg?.categories) ? assetPageCfg.categories : [];
    const assetSectionTitle = safeText(assetPageCfg?.title).trim() || '初始房产、载具与经营资产';
    const assetAcc = makeAccordion(
      'custom-assets',
      assetSectionTitle,
      `${draft.customAssets.length} 项`,
      (bodyEl, ctrl) => {
        const asHead = el('div', 'ks-opening-custom-head');
        asHead.appendChild(el(
          'span',
          'ks-opening-sec-hint',
          safeText(assetPageCfg?.subtitle).trim() || '选择本世界资产预案或手动定制，周期收益将在游戏时间满周期后自动结算',
        ));
        const addAsBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '+ 添加资产');
        addAsBtn.type = 'button';
        addAsBtn.id = 'ks-add-asset';
        addAsBtn.setAttribute('data-ks-add-custom', 'asset');
        asHead.appendChild(addAsBtn);

        const catDatalist = el('datalist');
        catDatalist.id = 'ks-asset-category-datalist';
        assetCategories.forEach(c => {
          const opt = el('option');
          opt.value = safeText(c).trim();
          catDatalist.appendChild(opt);
        });
        bodyEl.appendChild(catDatalist);

        const asList = el('div', 'ks-opening-custom-list');
        const renderAssetsList = (focusIdx = -1) => {
          assetScope.clear();
          clearNode(asList);
          ctrl.setBadge(`${draft.customAssets.length} 项`);
          draft.customAssets.forEach((asset, idx) => {
            const card = el('div', 'ks-opening-entry-card');
            card.setAttribute('data-ks-asset-row', String(idx));

            const topRow = el('div', 'ks-opening-entry-top');
            const catSel = el('select', 'ks-opening-select');
            catSel.setAttribute('data-ks-asset-catalog', String(idx));
            catSel.setAttribute('aria-label', '选择当前世界精选资产预案或自定义');
            worldAssetCatalog.forEach(item => {
              const cid = safeText(item?.id).trim();
              if (!cid) return;
              const incTag = Number(item.periodicIncome) > 0
                ? ` · 每${clampInt(item.periodDays, 1, 365, 7)}天+${fmtGroupedInt(item.periodicIncome)}${currency.primaryName}`
                : '';
              const opt = el('option', '', `${safeText(item.name)}（${safeText(item.category || item.type || '资产')}${incTag}）`);
              opt.value = cid;
              catSel.appendChild(opt);
            });
            const customOpt = el('option', '', '＋ 自定义资产（手动输入）');
            customOpt.value = '__custom__';
            catSel.appendChild(customOpt);
            const hasMatch = asset.catalogId && worldAssetCatalog.some(c => c.id === asset.catalogId);
            catSel.value = hasMatch ? asset.catalogId : '__custom__';

            const delBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '移除');
            delBtn.type = 'button';
            delBtn.setAttribute('data-ks-remove-asset', String(idx));
            assetScope.on(delBtn, 'click', () => {
              draft.customAssets.splice(idx, 1);
              persistDraft();
              renderAssetsList();
              refreshWalletCreditReadouts();
              updateLivePreviewPanel();
            });
            appendAll(topRow, [catSel, delBtn]);

            const grid1 = el('div', 'ks-opening-subgrid-3');
            const nameField = el('label', 'ks-opening-mini-field');
            nameField.appendChild(el('span', 'ks-opening-mini-label', '资产名称'));
            const nameIn = el('input', 'ks-opening-input');
            nameIn.type = 'text';
            nameIn.placeholder = '房产、商铺或载具名称';
            nameIn.value = safeText(asset.name);
            nameIn.setAttribute('data-ks-asset-name', String(idx));
            assetScope.on(nameIn, 'input', () => {
              draft.customAssets[idx] = { ...draft.customAssets[idx], name: nameIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            nameField.appendChild(nameIn);

            const catField = el('label', 'ks-opening-mini-field');
            catField.appendChild(el('span', 'ks-opening-mini-label', '资产分类'));
            const catIn = el('input', 'ks-opening-input');
            catIn.type = 'text';
            catIn.setAttribute('list', 'ks-asset-category-datalist');
            catIn.placeholder = assetCategories[0] || '房产 / 商铺 / 载具';
            catIn.value = safeText(asset.category);
            catIn.setAttribute('data-ks-asset-category', String(idx));
            assetScope.on(catIn, 'input', () => {
              draft.customAssets[idx] = { ...draft.customAssets[idx], category: catIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            catField.appendChild(catIn);

            const locField = el('label', 'ks-opening-mini-field');
            locField.appendChild(el('span', 'ks-opening-mini-label', '位置'));
            const locIn = el('input', 'ks-opening-input');
            locIn.type = 'text';
            locIn.placeholder = chapter.defaultLocation?.name || '所在街区或地点';
            locIn.value = safeText(asset.location);
            locIn.setAttribute('data-ks-asset-location', String(idx));
            assetScope.on(locIn, 'input', () => {
              draft.customAssets[idx] = { ...draft.customAssets[idx], location: locIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            locField.appendChild(locIn);
            appendAll(grid1, [nameField, catField, locField]);

            const grid2 = el('div', 'ks-opening-subgrid-3');
            const valField = el('label', 'ks-opening-mini-field');
            const valHead = el('span', 'ks-opening-mini-label');
            valHead.appendChild(el('span', '', `估值（${currency.primaryName}）`));
            const valCrSpan = el('span', 'ks-opening-credit-est', `≈ ${ecoFormatCredit(ecoConvertToCredits(asset.value, 'primary', world))} ◈`);
            valCrSpan.setAttribute('data-ks-asset-credit-est', String(idx));
            valHead.appendChild(valCrSpan);
            const valIn = el('input', 'ks-opening-input');
            valIn.type = 'number';
            valIn.min = '0';
            valIn.max = '999999999';
            valIn.value = String(clampInt(asset.value, 0, 999999999, 0));
            valIn.setAttribute('data-ks-asset-value', String(idx));
            bindNumericDraftInput(valIn, {
              min: 0,
              max: 999999999,
              fallback: 0,
              onValid: v => {
                draft.customAssets[idx] = { ...draft.customAssets[idx], value: v };
                valCrSpan.textContent = `≈ ${ecoFormatCredit(ecoConvertToCredits(v, 'primary', world))} ◈`;
                persistDraft();
                refreshWalletCreditReadouts();
                updateLivePreviewPanel();
              },
            }, assetScope.on);
            appendAll(valField, [valHead, valIn]);

            const statusField = el('label', 'ks-opening-mini-field');
            statusField.appendChild(el('span', 'ks-opening-mini-label', '经营状态'));
            const statusSel = el('select', 'ks-opening-select');
            statusSel.setAttribute('data-ks-asset-status', String(idx));
            ASSET_STATUS_OPTIONS.forEach(st => {
              const o = el('option', '', st);
              o.value = st;
              statusSel.appendChild(o);
            });
            statusSel.value = ASSET_STATUS_OPTIONS.includes(asset.status) ? asset.status : '自住';
            assetScope.on(statusSel, 'change', () => {
              draft.customAssets[idx] = { ...draft.customAssets[idx], status: statusSel.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            statusField.appendChild(statusSel);

            const incField = el('label', 'ks-opening-mini-field');
            const incHead = el('span', 'ks-opening-mini-label');
            incHead.appendChild(el('span', '', `周期收益（${currency.primaryName}）`));
            const incCrSpan = el('span', 'ks-opening-credit-est', `≈ ${ecoFormatCredit(ecoConvertToCredits(asset.periodicIncome, asset.incomeCurrency || 'primary', world))} ◈`);
            incHead.appendChild(incCrSpan);
            const incIn = el('input', 'ks-opening-input');
            incIn.type = 'number';
            incIn.min = '0';
            incIn.max = '999999999';
            incIn.value = String(clampInt(asset.periodicIncome, 0, 999999999, 0));
            incIn.setAttribute('data-ks-asset-income', String(idx));
            bindNumericDraftInput(incIn, {
              min: 0,
              max: 999999999,
              fallback: 0,
              onValid: v => {
                draft.customAssets[idx] = { ...draft.customAssets[idx], periodicIncome: v };
                incCrSpan.textContent = `≈ ${ecoFormatCredit(ecoConvertToCredits(v, draft.customAssets[idx].incomeCurrency || 'primary', world))} ◈`;
                persistDraft();
                updateLivePreviewPanel();
              },
            }, assetScope.on);
            appendAll(incField, [incHead, incIn]);
            appendAll(grid2, [valField, statusField, incField]);

            const grid3 = el('div', 'ks-opening-subgrid-2');
            const periodField = el('label', 'ks-opening-mini-field');
            periodField.appendChild(el('span', 'ks-opening-mini-label', '结算周期（天）'));
            const periodIn = el('input', 'ks-opening-input');
            periodIn.type = 'number';
            periodIn.min = '1';
            periodIn.max = '365';
            periodIn.value = String(clampInt(asset.periodDays, 1, 365, 7));
            periodIn.setAttribute('data-ks-asset-period', String(idx));
            bindNumericDraftInput(periodIn, {
              min: 1,
              max: 365,
              fallback: 7,
              onValid: v => {
                draft.customAssets[idx] = { ...draft.customAssets[idx], periodDays: v };
                persistDraft();
                updateLivePreviewPanel();
              },
            }, assetScope.on);
            periodField.appendChild(periodIn);

            const descField = el('label', 'ks-opening-mini-field');
            descField.appendChild(el('span', 'ks-opening-mini-label', '资产简介'));
            const descIn = el('input', 'ks-opening-input');
            descIn.type = 'text';
            descIn.placeholder = '规模、格局、收益来源或特色（可选）';
            descIn.value = safeText(asset.description);
            descIn.setAttribute('data-ks-asset-desc', String(idx));
            assetScope.on(descIn, 'input', () => {
              draft.customAssets[idx] = { ...draft.customAssets[idx], description: descIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            descField.appendChild(descIn);
            appendAll(grid3, [periodField, descField]);

            assetScope.on(catSel, 'change', () => {
              const pickedId = catSel.value;
              const matched = worldAssetCatalog.find(c => c.id === pickedId);
              if (matched) {
                const nextStatus = ASSET_STATUS_OPTIONS.includes(matched.status) ? matched.status : '自住';
                const nextQual = ITEM_QUALITIES.includes(matched.quality) ? matched.quality : '精良';
                draft.customAssets[idx] = {
                  catalogId: matched.id,
                  name: safeText(matched.name).trim(),
                  category: safeText(matched.category || assetCategories[0] || '').trim(),
                  type: safeText(matched.type || '房产').trim() || '房产',
                  location: safeText(matched.location).trim(),
                  quality: nextQual,
                  value: clampInt(matched.value, 0, 999999999, 0),
                  status: nextStatus,
                  incomeCurrency: safeText(matched.incomeCurrency || 'primary').trim() || 'primary',
                  periodicIncome: clampInt(matched.periodicIncome, 0, 999999999, 0),
                  periodDays: clampInt(matched.periodDays, 1, 365, 7),
                  description: safeText(matched.description).trim(),
                };
              } else {
                draft.customAssets[idx] = { ...draft.customAssets[idx], catalogId: '__custom__' };
              }
              persistDraft();
              renderAssetsList();
              refreshWalletCreditReadouts();
              updateLivePreviewPanel();
            });

            appendAll(card, [topRow, grid1, grid2, grid3]);
            asList.appendChild(card);
            if (idx === focusIdx) {
              try {
                nameIn.focus?.();
              } catch {}
            }
          });
        };

        onUi(addAsBtn, 'click', () => {
          draft.customAssets.push({
            catalogId: '__custom__',
            name: '',
            category: assetCategories[0] || '',
            type: '房产',
            location: '',
            quality: '精良',
            value: 0,
            status: '自住',
            incomeCurrency: 'primary',
            periodicIncome: 0,
            periodDays: 7,
            description: '',
          });
          persistDraft();
          renderAssetsList(draft.customAssets.length - 1);
        });
        appendAll(bodyEl, [asHead, asList]);
        renderAssetsList();
      },
    );
    assetAcc.wrap.setAttribute('data-ks-section', 'custom-assets');
    assetAcc.wrap.setAttribute('data-ks-custom-block', 'assets');
    charSec.appendChild(assetAcc.wrap);

    // Accordion 4.4: 自定义随身物品 + Starter Gear Preview & Toggle (H-04 + H-08)
    if (!Array.isArray(draft.customItems)) draft.customItems = [];
    const itemScope = makeScopedRegistry();
    const itemAcc = makeAccordion(
      'items',
      '自定义随身物品',
      `${draft.customItems.length} 项`,
      (bodyEl, ctrl) => {
        const previewGear = resolveStarterGearForDraft(world, { ...draft, includeStarterGear: true }, playedProtag);
        const starterNames = [...previewGear.previewEquipNames, ...previewGear.previewBagNames];
        const starterBox = el('div', 'ks-opening-starter-box');
        const starterLabel = el('label', 'ks-opening-toggle-label');
        const starterCheck = el('input');
        starterCheck.type = 'checkbox';
        starterCheck.id = 'ks-include-starter-gear';
        starterCheck.setAttribute('data-ks-field', 'includeStarterGear');
        starterCheck.checked = draft.includeStarterGear !== false;
        onUi(starterCheck, 'change', () => {
          draft.includeStarterGear = Boolean(starterCheck.checked);
          persistDraft();
          updateLivePreviewPanel();
        });
        starterLabel.appendChild(starterCheck);
        starterLabel.appendChild(el('span', '', '携带本世界默认初始装备与随身包'));
        starterBox.appendChild(starterLabel);
        if (starterNames.length > 0) {
          const chips = el('div', 'ks-opening-starter-chips');
          starterNames.forEach(n => chips.appendChild(el('span', 'ks-opening-pill', n)));
          starterBox.appendChild(chips);
        }
        bodyEl.appendChild(starterBox);

        const itemHead = el('div', 'ks-opening-custom-head');
        itemHead.appendChild(el('span', 'ks-opening-sec-hint', '额外随身物品会与默认背包共存'));
        const addItemBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '+ 添加物品');
        addItemBtn.type = 'button';
        addItemBtn.id = 'ks-add-item';
        addItemBtn.setAttribute('data-ks-add-custom', 'item');
        itemHead.appendChild(addItemBtn);
        const itemList = el('div', 'ks-opening-custom-list');

        const renderItemsList = (focusIdx = -1) => {
          itemScope.clear();
          clearNode(itemList);
          ctrl.setBadge(`${draft.customItems.length} 项`);
          draft.customItems.forEach((it, idx) => {
            const row = el('div', 'ks-opening-custom-row is-item-row');
            row.setAttribute('data-ks-item-row', String(idx));
            const nIn = el('input', 'ks-opening-input');
            nIn.type = 'text';
            nIn.placeholder = '物品名称';
            nIn.value = safeText(it.name);
            nIn.setAttribute('data-ks-item-name', String(idx));
            itemScope.on(nIn, 'input', () => {
              draft.customItems[idx] = { ...draft.customItems[idx], name: nIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            const qIn = el('input', 'ks-opening-input');
            qIn.type = 'number';
            qIn.min = '1';
            qIn.placeholder = '数量';
            qIn.value = String(clampInt(it.qty, 1, 999999, 1));
            qIn.setAttribute('data-ks-item-qty', String(idx));
            bindNumericDraftInput(qIn, {
              min: 1,
              max: 999999,
              fallback: 1,
              onValid: val => {
                draft.customItems[idx] = { ...draft.customItems[idx], qty: val };
                persistDraft();
                updateLivePreviewPanel();
              },
            }, itemScope.on);
            const dIn = el('input', 'ks-opening-input');
            dIn.type = 'text';
            dIn.placeholder = '物品说明（可选）';
            dIn.value = safeText(it.desc);
            dIn.setAttribute('data-ks-item-desc', String(idx));
            itemScope.on(dIn, 'input', () => {
              draft.customItems[idx] = { ...draft.customItems[idx], desc: dIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });
            const delBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '移除');
            delBtn.type = 'button';
            delBtn.setAttribute('data-ks-remove-item', String(idx));
            itemScope.on(delBtn, 'click', () => {
              draft.customItems.splice(idx, 1);
              persistDraft();
              renderItemsList();
              updateLivePreviewPanel();
            });
            appendAll(row, [nIn, qIn, dIn, delBtn]);
            itemList.appendChild(row);
            if (idx === focusIdx) {
              try {
                nIn.focus?.();
              } catch {}
            }
          });
        };

        onUi(addItemBtn, 'click', () => {
          draft.customItems.push({ name: '', qty: 1, desc: '' });
          persistDraft();
          renderItemsList(draft.customItems.length - 1);
        });
        appendAll(bodyEl, [itemHead, itemList]);
        renderItemsList();
      },
    );
    itemAcc.wrap.setAttribute('data-ks-custom-block', 'items');
    charSec.appendChild(itemAcc.wrap);

    // Accordion 4.5: 自定义人际关系 (Pillar C: Dropdown Char Selector + Custom Fallback + Exclusion Warning)
    if (!Array.isArray(draft.customRelations)) draft.customRelations = [];
    const relScope = makeScopedRegistry();
    const availRelChars = allViewChars.filter(ch => !excludedSet.has(ch.id));
    const availRelCharMap = new Map(availRelChars.map(c => [c.id, c]));
    const relAcc = makeAccordion(
      'relations',
      '自定义初始人际关系',
      `${draft.customRelations.length} 项`,
      (bodyEl, ctrl) => {
        const relHead = el('div', 'ks-opening-custom-head');
        relHead.appendChild(el('span', 'ks-opening-sec-hint', '可直接选择已有角色，或选自定义手动输入人物'));
        const addRelBtn = el('button', 'ks-opening-btn ks-opening-btn-xs', '+ 添加关系');
        addRelBtn.type = 'button';
        addRelBtn.id = 'ks-add-relation';
        addRelBtn.setAttribute('data-ks-add-custom', 'relation');
        relHead.appendChild(addRelBtn);
        const relList = el('div', 'ks-opening-custom-list');

        const renderRelationsList = (focusIdx = -1) => {
          relScope.clear();
          clearNode(relList);
          ctrl.setBadge(`${draft.customRelations.length} 项`);
          draft.customRelations.forEach((rel, idx) => {
            const card = el('div', 'ks-opening-rel-card');
            card.setAttribute('data-ks-relation-row', String(idx));
            const row = el('div', 'ks-opening-rel-row');
            const targetCol = el('div', 'ks-opening-rel-target-col');

            const isCharMode = rel.mode === 'character' && Boolean(rel.charId);
            const isUnavailable = isCharMode && !availRelCharMap.has(rel.charId);

            const selEl = el('select', 'ks-opening-select');
            selEl.setAttribute('data-ks-relation-select', String(idx));
            selEl.setAttribute('aria-label', '选择关系对象');
            const blankOpt = el('option', '', '选择已有角色…');
            blankOpt.value = '';
            selEl.appendChild(blankOpt);

            if (isUnavailable) {
              const staleOpt = el('option', '', `${safeText(rel.target || rel.charId)}（当前不可用）`);
              staleOpt.value = rel.charId;
              selEl.appendChild(staleOpt);
            }

            if (isFreeMode) {
              const byWorld = new Map();
              availRelChars.forEach(ch => {
                const wid = ch.worldId || world.id;
                if (!byWorld.has(wid)) byWorld.set(wid, []);
                byWorld.get(wid).push(ch);
              });
              byWorld.forEach((list, wid) => {
                const wObj = getWorldById(wid);
                const group = el('optgroup');
                group.label = safeText(wObj?.name || wid);
                list.forEach(ch => {
                  const pres = resolveOpeningCharPresentation(ch, true, chapter.num);
                  const opt = el('option', '', `${pres.openingName} · ${pres.subLabel}`);
                  opt.value = ch.id;
                  group.appendChild(opt);
                });
                selEl.appendChild(group);
              });
            } else {
              availRelChars.forEach(ch => {
                const pres = resolveOpeningCharPresentation(ch, false, chapter.num);
                const opt = el('option', '', `${pres.openingName} · ${pres.subLabel}`);
                opt.value = ch.id;
                selEl.appendChild(opt);
              });
            }

            const customOpt = el('option', '', '＋ 自定义角色（手动输入）');
            customOpt.value = '__custom__';
            selEl.appendChild(customOpt);

            if (isCharMode) {
              selEl.value = rel.charId;
            } else if (rel.mode === 'custom' && (rel.target || rel._explicitCustom)) {
              selEl.value = '__custom__';
            } else {
              selEl.value = '';
            }

            const customIn = el('input', 'ks-opening-input');
            customIn.type = 'text';
            customIn.placeholder = '输入自定义对象姓名或称呼';
            customIn.value = safeText(rel.mode === 'custom' ? rel.target : '');
            customIn.setAttribute('data-ks-relation-custom-target', String(idx));
            customIn.setAttribute('data-ks-relation-target', String(idx));
            customIn.hidden = selEl.value !== '__custom__';

            relScope.on(selEl, 'change', () => {
              const chosen = safeText(selEl.value).trim();
              if (chosen === '__custom__') {
                draft.customRelations[idx] = {
                  mode: 'custom',
                  charId: '',
                  target: rel.mode === 'custom' ? safeText(rel.target) : '',
                  desc: safeText(rel.desc),
                  _explicitCustom: true,
                };
                customIn.hidden = false;
                persistDraft();
                updateLivePreviewPanel();
                try {
                  customIn.focus?.();
                } catch {}
                return;
              }
              if (!chosen) {
                draft.customRelations[idx] = { mode: 'custom', charId: '', target: '', desc: safeText(rel.desc) };
                customIn.hidden = true;
                persistDraft();
                updateLivePreviewPanel();
                return;
              }
              const ch = availRelCharMap.get(chosen);
              const pres = ch ? resolveOpeningCharPresentation(ch, isFreeMode, chapter.num) : null;
              draft.customRelations[idx] = {
                mode: 'character',
                charId: chosen,
                target: pres?.openingName || chosen,
                desc: safeText(rel.desc),
              };
              customIn.hidden = true;
              persistDraft();
              renderRelationsList();
              updateLivePreviewPanel();
            });

            relScope.on(customIn, 'input', () => {
              draft.customRelations[idx] = {
                mode: 'custom',
                charId: '',
                target: customIn.value,
                desc: safeText(draft.customRelations[idx]?.desc),
                _explicitCustom: true,
              };
              persistDraft();
              updateLivePreviewPanel();
            });

            appendAll(targetCol, [selEl, customIn]);

            const dIn = el('input', 'ks-opening-input');
            dIn.type = 'text';
            dIn.placeholder = '彼此渊源或关系说明';
            dIn.value = safeText(rel.desc);
            dIn.setAttribute('data-ks-relation-desc', String(idx));
            relScope.on(dIn, 'input', () => {
              draft.customRelations[idx] = { ...draft.customRelations[idx], desc: dIn.value };
              persistDraft();
              updateLivePreviewPanel();
            });

            const delBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '移除');
            delBtn.type = 'button';
            delBtn.setAttribute('data-ks-remove-relation', String(idx));
            relScope.on(delBtn, 'click', () => {
              draft.customRelations.splice(idx, 1);
              persistDraft();
              renderRelationsList();
              updateLivePreviewPanel();
            });

            appendAll(row, [targetCol, dIn, delBtn]);
            card.appendChild(row);
            if (isUnavailable) {
              card.appendChild(el('div', 'ks-opening-field-warn', '该角色在当前世界/章节不可用或已被剔除，锁定开局时将自动跳过此关系。'));
            }
            relList.appendChild(card);

            if (idx === focusIdx) {
              try {
                selEl.focus?.();
              } catch {}
            }
          });
        };

        onUi(addRelBtn, 'click', () => {
          draft.customRelations.push({ mode: 'custom', charId: '', target: '', desc: '' });
          persistDraft();
          renderRelationsList(draft.customRelations.length - 1);
        });
        appendAll(bodyEl, [relHead, relList]);
        renderRelationsList();
      },
    );
    relAcc.wrap.setAttribute('data-ks-custom-block', 'relations');
    charSec.appendChild(relAcc.wrap);

    if (!isCanonPlay) {
      const personaFooter = el('div', 'ks-opening-persona-footer');
      const personaFooterHint = el('span', 'ks-opening-persona-footer-hint', '');
      const savePersonaBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '存为我的常驻人设');
      savePersonaBtn.type = 'button';
      savePersonaBtn.id = 'ks-persona-save';
      onUi(savePersonaBtn, 'click', () => {
        const res = saveMyPersona(draft);
        if (res.ok) {
          renderLobby();
          showOpeningToast(`已保存常驻人设「${res.persona?.playerName || '旅人'}」，切换世界也可一键复用。`, false);
        } else {
          showOpeningToast(res.reason || '保存常驻人设失败。', true);
        }
      });
      savePersonaBtnRef = savePersonaBtn;
      savePersonaHintRef = personaFooterHint;
      refreshPersonaSaveState();
      appendAll(personaFooter, [personaFooterHint, savePersonaBtn]);
      charSec.appendChild(personaFooter);
    }

    body.appendChild(charSec);

    // --- Section 05: Starting Companions (Pillar B: Search, Compact Filter & Inline Affinity/Trust/Form) ---
    const compSec = makeSection(
      '05',
      '初始同行者',
      isFreeMode ? `跨世界可选 ${allViewChars.length} 位` : `已选 ${selectedCompCount} / ${allViewChars.length} 位`,
      'ks-sec-companions',
    );
    const compSecHint = compSec.querySelector?.('.ks-opening-sec-hint');

    const compToolbar = el('div', 'ks-opening-comp-toolbar');
    compToolbar.id = 'ks-comp-toolbar';
    const tbRow1 = el('div', 'ks-opening-comp-toolbar-row');

    const compSearch = el('input', 'ks-opening-input ks-opening-comp-search');
    compSearch.type = 'search';
    compSearch.id = 'ks-comp-search';
    compSearch.placeholder = '搜索伙伴名字或身份…';
    compSearch.value = compSearchQuery;

    const filterGroup = el('div', 'ks-opening-seg-group');
    const filterSelBtn = el('button', 'ks-opening-seg-btn', `仅看已选 (${selectedCompCount})`);
    filterSelBtn.type = 'button';
    filterSelBtn.setAttribute('data-ks-comp-filter', 'selected');
    const filterAllBtn = el('button', 'ks-opening-seg-btn', `展开全部 (${allViewChars.length})`);
    filterAllBtn.type = 'button';
    filterAllBtn.setAttribute('data-ks-comp-filter', 'all');
    appendAll(filterGroup, [filterSelBtn, filterAllBtn]);
    appendAll(tbRow1, [compSearch, filterGroup]);
    compToolbar.appendChild(tbRow1);

    const tbRow2 = el('div', 'ks-opening-comp-toolbar-row');
    const worldFilterGroup = el('div', 'ks-opening-seg-group');
    const worldFilterBtns = [];
    if (isFreeMode) {
      const mkWfBtn = (wid, label) => {
        const b = el('button', `ks-opening-seg-btn${compWorldFilter === wid ? ' is-active' : ''}`, label);
        b.type = 'button';
        b.setAttribute('data-ks-comp-world-filter', wid);
        worldFilterBtns.push({ btn: b, wid });
        worldFilterGroup.appendChild(b);
      };
      mkWfBtn('all', '全部世界');
      worlds.forEach(w => mkWfBtn(w.id, w.shortName || w.name || w.id));
    }
    const compBulkGroup = el('div', 'ks-opening-actions');
    const restoreDefaultBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '恢复本章默认');
    restoreDefaultBtn.type = 'button';
    restoreDefaultBtn.id = 'ks-comp-restore-default';
    const clearAllCompBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '清空已选');
    clearAllCompBtn.type = 'button';
    clearAllCompBtn.id = 'ks-comp-clear-all';
    appendAll(compBulkGroup, [restoreDefaultBtn, clearAllCompBtn]);
    appendAll(tbRow2, [worldFilterGroup, compBulkGroup]);
    compToolbar.appendChild(tbRow2);
    compToolbar.appendChild(el(
      'div',
      'ks-opening-comp-range-hint',
      isCanonPlay
        ? '可微调初始关系数值（好感 -100~100 · 信任 0~100）'
        : '自建主角模式下非亲友角色默认采用初识关系上限（好感 ≤25 · 信任 ≤30），可按需手动调高（好感 -100~100 · 信任 0~100）',
    ));
    compSec.appendChild(compToolbar);

    const compGrid = el('div', 'ks-opening-comp-grid');
    compGrid.id = 'ks-comp-grid';
    const compExpandSlot = el('div');
    compExpandSlot.id = 'ks-comp-expand-slot';
    appendAll(compSec, [compGrid, compExpandSlot]);

    const compScope = makeScopedRegistry();

    const syncCompanionFilterUi = () => {
      const selCountNow = allViewChars.filter(ch => !excludedSet.has(ch.id) && draft.companions[ch.id]?.present).length;
      const effectiveMode = (compFilterMode === 'selected' && selCountNow > 0) ? 'selected' : 'all';
      filterSelBtn.textContent = `仅看已选 (${selCountNow})`;
      filterAllBtn.textContent = `展开全部 (${allViewChars.length})`;
      if (filterSelBtn.classList) filterSelBtn.classList.toggle('is-active', effectiveMode === 'selected');
      if (filterAllBtn.classList) filterAllBtn.classList.toggle('is-active', effectiveMode === 'all');
      filterSelBtn.setAttribute('aria-pressed', effectiveMode === 'selected' ? 'true' : 'false');
      filterAllBtn.setAttribute('aria-pressed', effectiveMode === 'all' ? 'true' : 'false');
      if (compSecHint) {
        compSecHint.textContent = isFreeMode
          ? `已选 ${selCountNow} / 跨世界 ${allViewChars.length} 位`
          : `已选 ${selCountNow} / ${allViewChars.length} 位`;
      }
      worldFilterBtns.forEach(({ btn, wid }) => {
        if (btn.classList) btn.classList.toggle('is-active', compWorldFilter === wid);
      });
      return { selCountNow, effectiveMode };
    };

    const renderCompanionGrid = () => {
      compScope.clear();
      clearNode(compGrid);
      clearNode(compExpandSlot);

      const { selCountNow, effectiveMode } = syncCompanionFilterUi();
      const q = compSearchQuery.trim().toLowerCase();

      const worldScoped = isFreeMode && compWorldFilter !== 'all'
        ? allViewChars.filter(ch => ch.worldId === compWorldFilter)
        : allViewChars;

      let displayChars = worldScoped;
      if (q) {
        // STRICT spoiler-safe search: NEVER match hidden real name/codename/aliases/faction when masked!
        displayChars = worldScoped.filter(ch => {
          const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
          const safeHay = [
            pres.openingName,
            pres.titleText,
            pres.subLabel,
            pres.identityTag,
            pres.hasSpoilerMask ? '' : ch.faction,
          ].filter(Boolean).join(' ').toLowerCase();
          return safeHay.includes(q);
        });
      } else if (effectiveMode === 'selected') {
        displayChars = worldScoped.filter(ch => !excludedSet.has(ch.id) && draft.companions[ch.id]?.present);
      }

      if (!displayChars.length) {
        compGrid.appendChild(el(
          'div',
          'ks-opening-note',
          q ? `未找到与「${compSearchQuery.trim()}」匹配的伙伴。` : '当前筛选条件下暂无可选同行者，你将独自启程。',
        ));
      } else {
        displayChars.forEach(ch => {
          const isExcluded = excludedSet.has(ch.id);
          const pres = resolveOpeningCharPresentation(ch, isFreeMode, chapter.num);
          const chapterDefaultForm = resolveDefaultFormForChapter(ch, chapter.num, isFreeMode);
          const defaultUnlockedForm = pres.unlockedForms.length && !pres.unlockedForms.includes(chapterDefaultForm)
            ? pres.unlockedForms[0]
            : chapterDefaultForm;
          const effDefaults = resolveEffectiveDefaultAffinity(ch, draft.identityMode);
          const sel = draft.companions[ch.id] || {
            present: false,
            form: defaultUnlockedForm,
            affection: effDefaults.affection,
            trust: effDefaults.trust,
          };
          const rawForm = resolveCanonicalFormName(ch, sel.form);
          const currentForm = pres.unlockedForms.length && !pres.unlockedForms.includes(rawForm)
            ? pres.unlockedForms[0]
            : rawForm;

          const card = el(
            'div',
            `ks-opening-comp-card${isExcluded ? ' is-excluded' : (sel.present ? ' is-present' : '')}`,
          );
          card.setAttribute('data-ks-companion-card', ch.id);

          const head = el('div', 'ks-opening-comp-head');
          const avatarUrl = resolveAvatarUrlSafe(ch.id, currentForm, ch.avatarUrl, ch.portraitUrl);
          const avatarCrop = resolveAvatarCropSafe(ch.id, ch.avatarCrop, currentForm, avatarUrl);
          const avatarWrap = el('div');
          avatarWrap.appendChild(buildAvatarNode(pres.monogram, ch.avatarBg, avatarUrl, pres.openingName, avatarCrop));

          const info = el('div', 'ks-opening-comp-info');
          info.appendChild(el('div', 'ks-opening-comp-name', pres.titleText));
          const displayTier = formatCompanionTierLabel(ch.tier);
          const subLineText = [pres.subLabel, displayTier].filter(Boolean).join(' · ');
          info.appendChild(el('div', 'ks-opening-comp-sub', subLineText));
          appendAll(head, [avatarWrap, info]);

          if (isExcluded) {
            const restoreBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '恢复角色');
            restoreBtn.type = 'button';
            restoreBtn.setAttribute('data-ks-restore-excluded', ch.id);
            compScope.on(restoreBtn, 'click', () => {
              if (draft.protagonistDispositions?.[ch.id] === 'exclude') {
                draft.protagonistDispositions[ch.id] = 'keep';
              }
              if (Array.isArray(draft.excludedNpcIds)) {
                draft.excludedNpcIds = draft.excludedNpcIds.filter(id => id !== ch.id);
              }
              syncDraftWithExclusions(draft, world);
              draft.protagonistMode = deriveLegacyProtagonistMode(draft, world);
              persistDraft();
              renderLobby();
            });
            head.appendChild(restoreBtn);
            card.appendChild(head);
            const exTags = el('div', 'ks-opening-comp-tags');
            exTags.appendChild(el('span', 'ks-opening-badge-excluded', '已剔除出世界线'));
            card.appendChild(exTags);
            compGrid.appendChild(card);
            return;
          }

          const negAffHint = el('div', 'ks-opening-comp-neg-hint', '');
          negAffHint.setAttribute('data-ks-neg-aff-hint', ch.id);
          const syncNegAffHint = () => {
            const cur = draft.companions[ch.id] || sel;
            const curAff = clampInt(cur.affection, -100, 100, effDefaults.affection);
            const showHint = Boolean(cur.present) && curAff < 0;
            negAffHint.hidden = !showHint;
            if (negAffHint.style) negAffHint.style.display = showHint ? '' : 'none';
            if (showHint) {
              const stageName = affectionStageFor(curAff)?.name || '冷淡';
              negAffHint.textContent = `提示：该角色初始好感为负（${curAff} · ${stageName}），勾选同行将按「怀戒心暂且同行」开场；你也可直接调高上方好感/信任值。`;
            }
          };

          const pillToggle = el('label', `ks-opening-comp-pill-toggle${sel.present ? ' is-checked' : ''}`);
          const checkbox = el('input');
          checkbox.type = 'checkbox';
          checkbox.checked = Boolean(sel.present);
          checkbox.setAttribute('data-ks-companion-toggle', ch.id);
          const pillText = el('span', '', sel.present ? '同行 ✓' : '+ 同行');
          appendAll(pillToggle, [checkbox, pillText]);
          compScope.on(checkbox, 'change', () => {
            const checked = Boolean(checkbox.checked);
            draft.companions[ch.id] = {
              ...(draft.companions[ch.id] || sel),
              present: checked,
              presentCustomized: true,
              autoDefaultedCh2: false,
            };
            let switchedExclusiveCounterpart = false;
            if (checked && isExclusiveGenderCounterpart(ch)) {
              const twinId = safeText(ch.exclusiveTwinId).trim();
              if (twinId && draft.companions[twinId]?.present) {
                draft.companions[twinId] = { ...draft.companions[twinId], present: false };
                switchedExclusiveCounterpart = true;
              }
            }
            persistDraft();
            if (checked && ch.worldId && ch.worldId !== draft.worldId) {
              triggerCrossWorldPrefetch(ch.worldId);
            }
            if (switchedExclusiveCounterpart) {
              updateTopSummaryChips();
              updateLivePreviewPanel();
              renderCompanionGrid();
              showOpeningToast(`已选择「${pres.openingName}」同行，并自动取消互斥同位版本。`, false);
              return;
            }
            if (card.classList) card.classList.toggle('is-present', checked);
            if (pillToggle.classList) pillToggle.classList.toggle('is-checked', checked);
            pillText.textContent = checked ? '同行 ✓' : '+ 同行';
            syncNegAffHint();
            updateTopSummaryChips();
            updateLivePreviewPanel();
            syncCompanionFilterUi();
          });
          head.appendChild(pillToggle);
          card.appendChild(head);

          if ((twinPartnerId && isPlayedSiblingTwin && ch.id === twinPartnerId) || ch.defaultDisabled) {
            const tags = el('div', 'ks-opening-comp-tags');
            if (twinPartnerId && isPlayedSiblingTwin && ch.id === twinPartnerId) tags.appendChild(el('span', 'ks-opening-badge-twin', '双子搭档'));
            if (ch.defaultDisabled) tags.appendChild(el('span', 'ks-opening-badge-preview', '前瞻角色'));
            card.appendChild(tags);
          }

          if (pres.summaryText) {
            card.appendChild(el('p', 'ks-opening-comp-summary', pres.summaryText));
          }

          // Inline Editable Affinity & Trust Steppers (Pillar B)
          const statsRow = el('div', 'ks-opening-comp-stats');
          const resetCardBtn = el('button', 'ks-opening-btn ks-opening-btn-xs ks-opening-btn-ghost', '↺ 恢复默认');
          resetCardBtn.type = 'button';
          resetCardBtn.title = '恢复角色默认好感、信任与形态';
          resetCardBtn.setAttribute('aria-label', `恢复${pres.openingName}默认设置`);
          resetCardBtn.setAttribute('data-ks-companion-reset', ch.id);

          const syncCardResetState = () => {
            const cur = draft.companions[ch.id] || sel;
            const changed = cur.affection !== effDefaults.affection
              || cur.trust !== effDefaults.trust
              || (pres.showFormSelector && resolveCanonicalFormName(ch, cur.form) !== defaultUnlockedForm);
            resetCardBtn.hidden = !changed;
          };

          const makeStatStepper = (label, attrName, min, max, fallbackVal, initialVal, stageResolver, onChangeVal) => {
            const wrap = el('div', 'ks-opening-stepper');
            wrap.title = `${label}范围：${min} ~ ${max}`;
            wrap.appendChild(el('span', 'ks-opening-stepper-lbl', label));
            const minusBtn = el('button', 'ks-opening-stepper-btn', '−');
            minusBtn.type = 'button';
            minusBtn.setAttribute('aria-label', `${label}减少 5`);
            const numIn = el('input', 'ks-opening-num-input');
            numIn.type = 'number';
            numIn.min = String(min);
            numIn.max = String(max);
            numIn.value = String(initialVal);
            numIn.setAttribute(attrName, ch.id);
            numIn.setAttribute('aria-label', `${pres.openingName}初始${label}（范围 ${min} 到 ${max}）`);
            const plusBtn = el('button', 'ks-opening-stepper-btn', '+');
            plusBtn.type = 'button';
            plusBtn.setAttribute('aria-label', `${label}增加 5`);
            const stageTag = el('span', 'ks-opening-stage-tag', stageResolver(initialVal)?.name || '');

            const applyNum = nextVal => {
              const clamped = clampInt(nextVal, min, max, fallbackVal);
              numIn.value = String(clamped);
              stageTag.textContent = stageResolver(clamped)?.name || '';
              onChangeVal(clamped);
              syncCardResetState();
              syncNegAffHint();
              persistDraft();
              updateLivePreviewPanel();
            };

            compScope.on(minusBtn, 'click', () => applyNum(clampInt(numIn.value, min, max, fallbackVal) - 5));
            compScope.on(plusBtn, 'click', () => applyNum(clampInt(numIn.value, min, max, fallbackVal) + 5));
            bindNumericDraftInput(numIn, {
              min,
              max,
              fallback: fallbackVal,
              onValid: val => {
                stageTag.textContent = stageResolver(val)?.name || '';
                onChangeVal(val);
                syncCardResetState();
                syncNegAffHint();
                persistDraft();
                updateLivePreviewPanel();
              },
            }, compScope.on);

            appendAll(wrap, [minusBtn, numIn, plusBtn, stageTag]);
            return { wrap, numIn, stageTag };
          };

          const affCtrl = makeStatStepper(
            '好感',
            'data-ks-companion-affection',
            -100,
            100,
            effDefaults.affection,
            clampInt(sel.affection, -100, 100, effDefaults.affection),
            affectionStageFor,
            val => {
              draft.companions[ch.id] = { ...(draft.companions[ch.id] || sel), affection: val, affectionCustomized: true };
            },
          );
          const trustCtrl = makeStatStepper(
            '信任',
            'data-ks-companion-trust',
            0,
            100,
            effDefaults.trust,
            clampInt(sel.trust, 0, 100, effDefaults.trust),
            trustStageFor,
            val => {
              draft.companions[ch.id] = { ...(draft.companions[ch.id] || sel), trust: val, trustCustomized: true };
            },
          );
          appendAll(statsRow, [affCtrl.wrap, trustCtrl.wrap]);
          card.appendChild(statsRow);
          syncNegAffHint();
          card.appendChild(negAffHint);

          let formSelectRef = null;
          if (pres.showFormSelector) {
            const formRow = el('div', 'ks-opening-comp-form-row');
            const formSelect = el('select', 'ks-opening-select');
            formSelect.setAttribute('data-ks-companion-form', ch.id);
            formSelect.setAttribute('aria-label', `${pres.openingName}初始形态`);
            formSelect.style.width = 'auto';
            formSelect.style.flex = '1 1 130px';
            pres.unlockedForms.forEach(formName => {
              const opt = el('option', '', formName);
              opt.value = formName;
              formSelect.appendChild(opt);
            });
            formSelect.value = currentForm;
            compScope.on(formSelect, 'change', () => {
              const nextForm = resolveCanonicalFormName(ch, formSelect.value);
              draft.companions[ch.id] = { ...(draft.companions[ch.id] || sel), form: nextForm, formCustomized: true };
              persistDraft();
              clearNode(avatarWrap);
              const nextAvatarUrl = resolveAvatarUrlSafe(ch.id, nextForm, ch.avatarUrl, ch.portraitUrl);
              const nextAvatarCrop = resolveAvatarCropSafe(ch.id, ch.avatarCrop, nextForm, nextAvatarUrl);
              avatarWrap.appendChild(buildAvatarNode(
                pres.monogram,
                ch.avatarBg,
                nextAvatarUrl,
                pres.openingName,
                nextAvatarCrop,
              ));
              syncCardResetState();
              updateLivePreviewPanel();
            });
            formSelectRef = formSelect;
            appendAll(formRow, [formSelect, resetCardBtn]);
            card.appendChild(formRow);
          } else {
            statsRow.appendChild(resetCardBtn);
          }

          compScope.on(resetCardBtn, 'click', () => {
            draft.companions[ch.id] = {
              ...(draft.companions[ch.id] || sel),
              affection: effDefaults.affection,
              trust: effDefaults.trust,
              form: defaultUnlockedForm,
              affectionCustomized: false,
              trustCustomized: false,
              formCustomized: false,
            };
            affCtrl.numIn.value = String(effDefaults.affection);
            affCtrl.stageTag.textContent = affectionStageFor(effDefaults.affection)?.name || '';
            trustCtrl.numIn.value = String(effDefaults.trust);
            trustCtrl.stageTag.textContent = trustStageFor(effDefaults.trust)?.name || '';
            if (formSelectRef) {
              formSelectRef.value = defaultUnlockedForm;
              clearNode(avatarWrap);
              const resetAvatarUrl = resolveAvatarUrlSafe(ch.id, defaultUnlockedForm, ch.avatarUrl, ch.portraitUrl);
              const resetAvatarCrop = resolveAvatarCropSafe(ch.id, ch.avatarCrop, defaultUnlockedForm, resetAvatarUrl);
              avatarWrap.appendChild(buildAvatarNode(
                pres.monogram,
                ch.avatarBg,
                resetAvatarUrl,
                pres.openingName,
                resetAvatarCrop,
              ));
            }
            syncCardResetState();
            syncNegAffHint();
            persistDraft();
            updateLivePreviewPanel();
          });

          syncCardResetState();
          compGrid.appendChild(card);
        });
      }

      if (!q && effectiveMode === 'selected' && worldScoped.length > displayChars.length) {
        const hiddenCount = worldScoped.length - displayChars.length;
        if (hiddenCount > 0) {
          const expandBtn = el(
            'button',
            'ks-opening-btn ks-opening-comp-expand-btn',
            `+ 展开全部 ${worldScoped.length} 位伙伴（另有 ${hiddenCount} 位未选）`,
          );
          expandBtn.type = 'button';
          expandBtn.id = 'ks-comp-expand-all';
          compScope.on(expandBtn, 'click', () => {
            compFilterMode = 'all';
            renderCompanionGrid();
          });
          compExpandSlot.appendChild(expandBtn);
        }
      }
    };

    onUi(compSearch, 'input', () => {
      compSearchQuery = compSearch.value;
      renderCompanionGrid();
    });
    onUi(filterSelBtn, 'click', () => {
      compFilterMode = 'selected';
      renderCompanionGrid();
    });
    onUi(filterAllBtn, 'click', () => {
      compFilterMode = 'all';
      renderCompanionGrid();
    });
    worldFilterBtns.forEach(({ btn, wid }) => {
      onUi(btn, 'click', () => {
        compWorldFilter = wid;
        renderCompanionGrid();
      });
    });
    onUi(restoreDefaultBtn, 'click', () => {
      allViewChars.forEach(ch => {
        if (draft.companions[ch.id]) {
          draft.companions[ch.id] = { ...draft.companions[ch.id], formCustomized: false, presentCustomized: false };
        }
      });
      syncCompanionsForChapter(world.id, draft.chapterNum, isFreeMode);
      if (isCanonPlay && playedProtag) {
        applyTwinSelectionRules(world, playedProtag);
      }
      syncDraftWithExclusions(draft, world);
      persistDraft();
      updateTopSummaryChips();
      updateLivePreviewPanel();
      renderCompanionGrid();
      showOpeningToast('已恢复本章默认同行者配置。', false);
    });
    onUi(clearAllCompBtn, 'click', () => {
      allViewChars.forEach(ch => {
        if (draft.companions[ch.id]) {
          draft.companions[ch.id] = { ...draft.companions[ch.id], present: false };
        }
      });
      persistDraft();
      updateTopSummaryChips();
      updateLivePreviewPanel();
      renderCompanionGrid();
      showOpeningToast('已清空所有初始同行者，你将独自启程。', false);
    });

    renderCompanionGrid();
    body.appendChild(compSec);

    // --- Section 06: Advanced Rule Preferences (Collapsed Accordion, Flat Hairline Rows) ---
    const ctrlSec = el('section', 'ks-opening-section');
    ctrlSec.id = 'ks-sec-rules';
    const summarizeRulesBadge = () => {
      const cwEff = isFreeMode ? true : (draft.crossWorldEnabled !== false);
      return `${cwEff ? '允许跨界' : '仅限本世界'} · 精描档案上限 ${draft.detailLimit} 人`;
    };
    const rulesAcc = makeAccordion(
      'rules',
      '06 进阶规则偏好',
      summarizeRulesBadge(),
      (bodyEl, ctrl) => {
        const list = el('div', 'ks-opening-rule-list');

        // Row 1: Cross-World Pool
        const row1 = el('div', 'ks-opening-rule-row');
        const r1Left = el('div', 'ks-opening-rule-left');
        const crossLabel = el('label', 'ks-opening-toggle-label');
        const crossCheckbox = el('input');
        crossCheckbox.type = 'checkbox';
        crossCheckbox.id = 'ks-crossworld-switch';
        crossCheckbox.setAttribute('data-ks-field', 'crossWorldEnabled');
        crossCheckbox.checked = crossWorldEffective;
        crossCheckbox.disabled = isFreeMode;
        const crossText = el('span', '', isFreeMode ? '跨界结缘池（自由模式常开）' : `跨界结缘池（${crossWorldEffective ? '启用' : '休眠'}）`);
        appendAll(crossLabel, [crossCheckbox, crossText]);
        const cwTip = makeTooltipPair(
          'rule-crossworld',
          '开启时可在通讯终端抽取其他世界角色与奇物；关闭后保持纯原著单世界体验。自由模式下始终保持启用。',
          getRootRef,
        );
        appendAll(r1Left, [crossLabel, cwTip.btn]);
        row1.appendChild(r1Left);
        onUi(crossCheckbox, 'change', () => {
          draft.crossWorldEnabled = Boolean(crossCheckbox.checked);
          crossText.textContent = `跨界结缘池（${draft.crossWorldEnabled ? '启用' : '休眠'}）`;
          ctrl.setBadge(summarizeRulesBadge());
          persistDraft();
          updateLivePreviewPanel();
        });
        list.appendChild(row1);
        list.appendChild(cwTip.callout);

        // Row 2: Detail Limit (narrow 72px input)
        const row2 = el('div', 'ks-opening-rule-row');
        const r2Left = el('div', 'ks-opening-rule-left');
        const limitLabel = el('label', 'ks-opening-label', '详设角色上限（1~8）');
        limitLabel.setAttribute('for', 'ks-detail-limit');
        const limitTip = makeTooltipPair(
          'rule-detail-limit',
          '控制同时启用完整角色详细档案的数量上限，默认 3 人兼顾描写深度与上下文节省。开局后也可在控制台随时调整。',
          getRootRef,
        );
        appendAll(r2Left, [limitLabel, limitTip.btn]);
        const limitInput = makeInput('ks-detail-limit', 'detailLimit', String(draft.detailLimit), '3', 'number');
        limitInput.className = 'ks-opening-input ks-opening-input-narrow';
        limitInput.min = '1';
        limitInput.max = '8';
        bindNumericDraftInput(limitInput, {
          min: 1,
          max: 8,
          fallback: 3,
          onValid: val => {
            draft.detailLimit = val;
            ctrl.setBadge(summarizeRulesBadge());
            persistDraft();
          },
        });
        appendAll(row2, [r2Left, limitInput]);
        list.appendChild(row2);
        list.appendChild(limitTip.callout);

        bodyEl.appendChild(list);
      },
      { id: 'ks-rules-accordion' },
    );
    rulesAcc.wrap.style.marginTop = '0';
    ctrlSec.appendChild(rulesAcc.wrap);
    body.appendChild(ctrlSec);

    shell.appendChild(body);

    // --- Collapsible Opening Prompt Preview Panel (above sticky footer) ---
    if (previewExpanded) {
      const previewPanel = el('div', 'ks-opening-preview-panel');
      previewPanel.id = 'ks-opening-preview-panel';
      const pHead = el('div', 'ks-opening-preview-head');
      pHead.appendChild(el('span', 'ks-opening-preview-title', '开场引导词预览（实时生成）'));
      const pBtns = el('div', 'ks-opening-actions');
      const copyBtn = el('button', 'ks-opening-btn ks-opening-btn-sm', '复制开场词');
      copyBtn.type = 'button';
      copyBtn.id = 'ks-opening-copy-prompt';
      onUi(copyBtn, 'click', async () => {
        const text = buildOpeningPromptText(draft);
        const ok = await copyTextToClipboard(text);
        showOpeningToast(ok ? '已复制开场引导词到剪贴板。' : '当前浏览器限制自动复制，请在下方文本框手动复制。', !ok);
      });
      const closeBtn = el('button', 'ks-opening-btn ks-opening-btn-sm ks-opening-btn-ghost', '×');
      closeBtn.type = 'button';
      closeBtn.id = 'ks-opening-close-preview';
      closeBtn.setAttribute('aria-label', '关闭开场引导词预览');
      onUi(closeBtn, 'click', () => {
        previewExpanded = false;
        renderLobby();
      });
      appendAll(pBtns, [copyBtn, closeBtn]);
      pHead.appendChild(pBtns);
      const pArea = el('textarea', 'ks-opening-preview-area');
      pArea.id = 'ks-opening-preview-text';
      pArea.readOnly = true;
      pArea.value = buildOpeningPromptText(draft);
      appendAll(previewPanel, [pHead, pArea]);
      shell.appendChild(previewPanel);
    }

    // --- Sticky Bottom Action Bar (Single Primary CTA, Zero Static Lecture!) ---
    const footer = el('footer', 'ks-opening-footer');
    footer.id = 'ks-opening-footer';

    const status = el('div', 'ks-opening-status', '');
    status.id = 'ks-opening-status';
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    footer.appendChild(status);

    const autoSendTip = makeTooltipPair(
      'autosend-help',
      '勾选后，锁定开局会自动将开场引导词填入聊天下方输入栏并立即发送；若输入栏已有你写好的草稿，会先弹窗询问是否替换。',
      getRootRef,
    );
    footer.appendChild(autoSendTip.callout);

    const footerMain = el('div', 'ks-opening-footer-main');
    const footerLeft = el('div', 'ks-opening-footer-left');
    const autoSendLabel = el('label', 'ks-opening-autosend-label');
    const autoSendCheck = el('input');
    autoSendCheck.type = 'checkbox';
    autoSendCheck.id = 'ks-auto-send-switch';
    autoSendCheck.setAttribute('data-ks-field', 'autoSendOpening');
    autoSendCheck.checked = draft.autoSendOpening !== false;
    onUi(autoSendCheck, 'change', () => {
      draft.autoSendOpening = Boolean(autoSendCheck.checked);
      persistDraft();
    });
    autoSendLabel.appendChild(autoSendCheck);
    autoSendLabel.appendChild(el('span', 'ks-opening-autosend-full', '锁定后自动触发首轮剧情'));
    autoSendLabel.appendChild(el('span', 'ks-opening-autosend-short', '开局发首轮'));
    appendAll(footerLeft, [autoSendLabel, autoSendTip.btn]);

    const actions = el('div', 'ks-opening-actions');
    const resetBtn = el('button', 'ks-opening-btn ks-opening-btn-danger-ghost', '重置配置');
    resetBtn.type = 'button';
    resetBtn.id = 'ks-opening-reset';
    resetBtn.setAttribute('data-ks-action', 'reset');
    onUi(resetBtn, 'click', async () => {
      const ok = await openConfirmModal({
        title: '重置开局配置',
        message: '确定将本聊天的开局配置恢复为默认状态吗？已保存的预设库和常驻人设不会受影响。',
        confirmLabel: '确认重置',
        danger: true,
      });
      if (!ok) return;
      customIdentityStash = null;
      await cleanupTemporaryDraftVisualIds('');
      draft = createDefaultDraft();
      const draftKey = getDraftStorageKey();
      if (draftKey) removeStorageItem(draftKey);
      renderLobby();
      showOpeningToast('已重置为默认开局配置。', false);
    });

    const previewBtn = el('button', 'ks-opening-btn', '预览开场');
    previewBtn.type = 'button';
    previewBtn.id = 'ks-opening-preview-toggle';
    previewBtn.setAttribute('data-ks-action', 'toggle-preview');
    previewBtn.setAttribute('aria-expanded', previewExpanded ? 'true' : 'false');
    onUi(previewBtn, 'click', () => {
      previewExpanded = !previewExpanded;
      renderLobby();
    });

    const lockBtn = el('button', 'ks-opening-btn ks-opening-btn-primary', '锁定开局并启程');
    lockBtn.type = 'button';
    lockBtn.id = 'ks-opening-lock';
    lockBtn.setAttribute('data-ks-action', 'lock');
    onUi(lockBtn, 'click', () => {
      void lockOpening(null, { fromUi: true, autoSend: draft.autoSendOpening !== false });
    });

    appendAll(actions, [resetBtn, previewBtn, lockBtn]);
    appendAll(footerMain, [footerLeft, actions]);
    footer.appendChild(footerMain);
    shell.appendChild(footer);

    root.appendChild(shell);
    mountNode.appendChild(root);
    activeRoot = root;
    return true;
  }

  // ---------------------------------------------------------------------------
  // 12. Public API: mount, refresh, destroy, getState
  // ---------------------------------------------------------------------------
  function mount(targetNode = null) {
    if (destroyed || !DOC) return false;
    ensureStyles();
    ensureMvuBridge();
    const mountNode = targetNode || findMountNode();
    if (!mountNode) return false;
    activeMount = mountNode;
    const ok = renderLobby();
    if (ok && !isOpeningLocked() && draft?.worldId) {
      triggerOpeningWorldPrewarm(draft.worldId, 'opening-prewarm', false);
    }
    return ok;
  }

  function refresh() {
    if (destroyed || !DOC) return false;
    ensureStyles();
    ensureMvuBridge();
    const mountNode = findMountNode();
    if (!mountNode) return false;
    activeMount = mountNode;
    const ok = renderLobby();
    if (ok && !isOpeningLocked() && draft?.worldId) {
      triggerOpeningWorldPrewarm(draft.worldId, 'opening-prewarm', false);
    }
    return ok;
  }

  function setDraft(patch) {
    if (!patch || typeof patch !== 'object') return cloneJson(draft);
    const prevWorldId = draft?.worldId;
    const prevChapterNum = draft?.chapterNum;
    const prevPlayMode = draft?.playMode;
    const merged = { ...draft, ...patch };
    // Backward-compatible shim when caller supplies legacy protagonistMode without Stage 2.8 identityMode/dispositions
    if ('protagonistMode' in patch && !('identityMode' in patch) && !('protagonistDispositions' in patch)) {
      const targetWorld = getWorldById(merged.worldId);
      if (patch.protagonistMode === '扮演原著主角') {
        merged.identityMode = 'canon';
      } else {
        merged.identityMode = 'self';
        const mapped = patch.protagonistMode === '不存在'
          ? 'exclude'
          : (patch.protagonistMode === '存在且顶替' ? 'replace' : 'keep');
        const nextDisps = { ...(merged.protagonistDispositions || {}) };
        getCanonProtagonistsForDisposition(targetWorld).forEach(p => {
          const cid = p.charId || p.id;
          if (cid) nextDisps[cid] = mapped;
        });
        merged.protagonistDispositions = nextDisps;
      }
    }
    draft = normalizeDraft(merged);
    const chapterOrModeChanged = (
      draft.worldId !== prevWorldId
      || draft.chapterNum !== prevChapterNum
      || draft.playMode !== prevPlayMode
    );
    if (chapterOrModeChanged && !('companions' in patch)) {
      const nextWorld = getWorldById(draft.worldId);
      syncCompanionsForChapter(nextWorld.id, draft.chapterNum, draft.playMode === 'free');
      if (draft.identityMode === 'canon') {
        const playedProtag = getWorldProtagonists(nextWorld).find(p => p.id === draft.playedProtagonistId) || null;
        if (playedProtag) applyTwinSelectionRules(nextWorld, playedProtag);
      }
      syncDraftWithExclusions(draft, nextWorld);
    }
    persistDraft();
    if (!destroyed && activeMount) renderLobby();
    return cloneJson(draft);
  }

  function getState() {
    const locked = isOpeningLocked();
    const statData = readCurrentMvuStatData();
    return {
      version: getRegistryMeta().version,
      mounted: Boolean(activeRoot && activeMount),
      destroyed,
      locked,
      draft: cloneJson(draft),
      worlds: getWorldList().map(w => w.id),
      statData: statData ? cloneJson(statData) : null,
    };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    closeActiveModal();
    clearAllTimers();
    clearUiDisposers();
    while (disposers.length > 0) {
      const fn = disposers.pop();
      try {
        fn();
      } catch {}
    }
    if (activeRoot) {
      removeNode(activeRoot);
      activeRoot = null;
    }
    activeMount = null;
    revokeOpeningBlobUrls();
    removeStyles();
    releaseOpeningMvuBridgeRef();
    lastPrewarmedWorldKey = '';
    if (cloudWbInstance) {
      const wbToDestroy = cloudWbInstance;
      cloudWbInstance = null;
      try {
        if (typeof wbToDestroy.destroy === 'function') wbToDestroy.destroy();
      } catch {}
    }
    try {
      if (HOST && HOST.__KS_OPENING__ === publicApi) {
        delete HOST.__KS_OPENING__;
      }
    } catch {}
  }

  const publicApi = {
    version: getRegistryMeta().version,
    mount,
    refresh,
    destroy,
    getState,
    lockOpening,
    buildStatData,
    buildOpeningPromptText,
    setDraft,
    listPresets,
    normalizePresetNameKey,
    findPresetByName,
    makeUniquePresetName,
    savePreset,
    overwritePreset,
    renamePreset,
    deletePreset,
    applyPreset,
    applyLastConfig,
    exportPresets,
    importPresets,
    checkHostDependencies,
    saveMyPersona,
    applyMyPersona,
    loadMyPersona,
    getExcludedCharIds,
    getPlayerVisualScopeKey,
    resolveChatId,
    resolveDefaultChapterNum,
    resolveDefaultChapterObj,
    isCharAvailableAtChapter,
    isMtCleanPrequelEligible,
    collectRequiredWorldIdsForDraft,
    resolveAvatarUrlSafe,
    resolveAvatarCropSafe,
    resolvePortraitUrlSafe,
    resolveWidePortraitUrlSafe,
    resolvePortraitKindSafe,
  };

  // ---------------------------------------------------------------------------
  // 13. Bootstrap & Lifecycle Wiring
  // ---------------------------------------------------------------------------
  function bindMvuLifecycleEvents(mvuInst) {
    if (mvuEventsBound || !mvuInst?.events) return;
    mvuEventsBound = true;
    if (mvuInst.events.VARIABLE_INITIALIZED) {
      bindHostEvent(mvuInst.events.VARIABLE_INITIALIZED, () => {
        if (!destroyed && activeMount) refresh();
      });
    }
    if (mvuInst.events.VARIABLE_UPDATE_ENDED) {
      bindHostEvent(mvuInst.events.VARIABLE_UPDATE_ENDED, () => {
        if (!destroyed && activeMount && isOpeningLocked()) {
          renderLockedView(readCurrentMvuStatData());
        }
      });
    }
  }

  function installLifecycleWatchers() {
    if (typeof window !== 'undefined') {
      onGlobal(window, 'pagehide', destroy);
      onGlobal(window, 'unload', destroy);
    }
    if (HOST && HOST !== (typeof window !== 'undefined' ? window : null)) {
      onGlobal(HOST, 'pagehide', destroy);
      onGlobal(HOST, 'unload', destroy);
    }

    const ctxEvents = liveContext()?.event_types;
    const events = HOST?.tavern_events || globalThis.tavern_events || ctxEvents || {};
    const charRenderedEvt = events.CHARACTER_MESSAGE_RENDERED || 'character_message_rendered';
    const chatChangedEvt = events.CHAT_CHANGED || 'chat_id_changed';
    bindHostEvent(charRenderedEvt, () => {
      if (destroyed) return;
      scheduleTimer(() => {
        if (!destroyed && (!activeRoot || !activeRoot.isConnected)) {
          mount();
        }
      }, 0);
    });
    bindHostEvent(chatChangedEvt, () => {
      if (destroyed) return;
      closeActiveModal();
      customIdentityStash = null;
      dismissOpeningToast();
      regexNoticeDismissed = false;
      previewExpanded = false;
      lockedPreviewExpanded = false;
      depsPanelExpanded = null;
      presetBarExpanded = null;
      presetDrawerOpen = false;
      compSearchQuery = '';
      excludeNpcSearch = '';
      activeTipId = '';
      lastPrewarmedWorldKey = '';
      draft = loadInitialDraftForCurrentChat();
      activeRoot = null;
      activeMount = null;
      scheduleTimer(() => {
        if (!destroyed) mount();
      }, 80);
    });

    const mvuInst = HOST?.Mvu || globalThis.Mvu;
    bindMvuLifecycleEvents(mvuInst);

    const MutObs = HOST?.MutationObserver || globalThis.MutationObserver;
    const observeRoot = DOC?.getElementById?.('chat') || DOC?.body;
    if (typeof MutObs === 'function' && observeRoot && typeof observeRoot.appendChild === 'function') {
      try {
        const observer = new MutObs(() => {
          if (destroyed) return;
          if (activeRoot && activeRoot.isConnected) return;
          const node = findMountNode();
          if (node) {
            mount(node);
          }
        });
        observer.observe(observeRoot, { childList: true, subtree: true });
        addDisposer(() => {
          try {
            observer.disconnect();
          } catch {}
        });
      } catch {}
    }
  }

  function scheduleDeferredMount(attempt = 0) {
    if (destroyed || attempt >= 16) return;
    if (activeRoot && activeRoot.isConnected) return;
    if (mount()) return;
    scheduleTimer(() => scheduleDeferredMount(attempt + 1), 250);
  }

  function boot() {
    ensureMvuBridge();
    ensureCloudWorldbookMounter();
    ensureStyles();
    if (HOST) HOST.__KS_OPENING__ = publicApi;
    installLifecycleWatchers();

    const mountedImmediately = mount();
    if (!mountedImmediately) {
      scheduleDeferredMount(0);
    }

    // Background readiness check for async MVU initialization in real SillyTavern (supports Blob ESM scope via HOST).
    const waitGlobalFn = typeof waitGlobalInitialized === 'function'
      ? waitGlobalInitialized
      : (typeof HOST?.waitGlobalInitialized === 'function' ? HOST.waitGlobalInitialized : null);
    if (waitGlobalFn && !(HOST?.Mvu || globalThis.Mvu)) {
      Promise.resolve(waitGlobalFn('Mvu'))
        .then(() => {
          if (destroyed) return;
          ensureMvuBridge();
          bindMvuLifecycleEvents(HOST?.Mvu || globalThis.Mvu);
          if (activeMount) {
            if (isOpeningLocked()) {
              renderLockedView(readCurrentMvuStatData());
            } else {
              renderLobby();
            }
          }
        })
        .catch(() => {});
    }
  }

  boot();
})();
