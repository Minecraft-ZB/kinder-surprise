// KinderSurprise 多世界单一权威数据注册表（Single Authoritative Registry）
// 统一派生官方世界卡带、双域图床主机、角色元数据、货币、地图、论坛、委托、逆向跨界结缘池与状态阶梯。

import { KS_MEDIA_HOSTS } from './media-urls.mjs';
import { SILVER_PALACE_WORLD } from './worlds/silver-palace.mjs';
import { EMINENCE_IN_SHADOW_WORLD } from './worlds/eminence-in-shadow.mjs';
import { ARKNIGHTS_ENDFIELD_WORLD } from './worlds/arknights-endfield.mjs';
import { MUSHOKU_TENSEI_WORLD } from './worlds/mushoku-tensei.mjs';

function deepFreeze(value) {
  if (!value || typeof value !== 'object') return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }
  return value;
}

function encodeSafeSvgDataUri(svg) {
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
  return encodeSafeSvgDataUri(svg);
}

function clonePlainData(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(clonePlainData);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = clonePlainData(v);
  }
  return out;
}

function normalizeAvatarCrop(value) {
  return value === 'splash' ? 'splash' : (value === 'fullbody' ? 'fullbody' : 'headshot');
}

function normalizePortraitKind(value, avatarCrop) {
  if (value === 'standing' || value === 'headshot' || value === 'splash') return value;
  const crop = normalizeAvatarCrop(avatarCrop);
  if (crop === 'splash') return 'splash';
  if (crop === 'fullbody') return 'standing';
  return 'headshot';
}

function normalizeUrlString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeStringMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const trimmed = normalizeUrlString(v);
    if (trimmed) out[k] = trimmed;
  }
  return out;
}

function normalizePortraitVariants(value) {
  if (!Array.isArray(value) || value.length === 0) return [];
  const out = [];
  const seenIds = new Set();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const id = normalizeUrlString(item.id);
    const v = normalizeUrlString(item.v);
    const h = normalizeUrlString(item.h);
    if (!id || (!v && !h) || seenIds.has(id)) continue;
    seenIds.add(id);
    out.push({
      id,
      key: normalizeUrlString(item.key) || id,
      label: normalizeUrlString(item.label) || id,
      group: normalizeUrlString(item.group) || 'wardrobe',
      safe: item.safe !== false,
      masked: item.masked === true,
      formScope: normalizeUrlString(item.formScope),
      pairKey: normalizeUrlString(item.pairKey),
      v,
      h,
    });
  }
  return out;
}

function resolveSplitVisualFields(entry, ref = null) {
  const avatarCrop = normalizeAvatarCrop(entry?.avatarCrop || ref?.avatarCrop);
  const rawAvatarUrl = normalizeUrlString(entry?.avatarUrl);
  const rawPortraitUrl = normalizeUrlString(entry?.portraitUrl);
  const rawPortraitWideUrl = normalizeUrlString(entry?.portraitWideUrl);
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
    portraitKind = normalizePortraitKind(entry?.portraitKind ?? ref.portraitKind, avatarCrop);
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
    portraitKind = normalizePortraitKind(
      entry?.portraitKind ?? (hasCustomPortraitOverride ? undefined : ref?.portraitKind),
      avatarCrop,
    );
  }

  const formPortraits = entry?.formPortraits && typeof entry.formPortraits === 'object'
    ? normalizeStringMap(entry.formPortraits)
    : (ref?.formPortraits ? { ...ref.formPortraits } : {});
  const formAvatars = entry?.formAvatars && typeof entry.formAvatars === 'object'
    ? normalizeStringMap(entry.formAvatars)
    : (ref?.formAvatars ? { ...ref.formAvatars } : {});
  const formPortraitsWide = entry?.formPortraitsWide && typeof entry.formPortraitsWide === 'object'
    ? normalizeStringMap(entry.formPortraitsWide)
    : (ref?.formPortraitsWide ? { ...ref.formPortraitsWide } : {});

  let portraitWideUrl = rawPortraitWideUrl;
  if (!portraitWideUrl && ref) {
    if (!hasCustomPortraitOverride) {
      portraitWideUrl = normalizeUrlString(ref.portraitWideUrl);
    } else if (ref.formPortraits && ref.formPortraitsWide) {
      for (const [fKey, fUrl] of Object.entries(ref.formPortraits)) {
        if (fUrl === rawPortraitUrl && ref.formPortraitsWide[fKey]) {
          portraitWideUrl = normalizeUrlString(ref.formPortraitsWide[fKey]);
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

function normalizeOptionalNumberMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const num = Number(v);
    if (Number.isFinite(num)) out[k] = num;
  }
  return out;
}

function normalizeOptionalBoolMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = Boolean(v);
  }
  return out;
}

function normalizeDeadFromChapter(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.trunc(num) : null;
}

function normalizeStarterContainer(value) {
  if (!value || typeof value !== 'object') return null;
  return clonePlainData(value);
}

function normalizeStatusBarConfig(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { showBondAffinity: false };
  }
  return {
    ...clonePlainData(value),
    showBondAffinity: value.showBondAffinity === true,
  };
}

export function resolveWorldDefaultChapter(world) {
  const chapters = Array.isArray(world?.chapters) ? world.chapters : [];
  if (!chapters.length) return null;
  const defNum = Number(world?.defaultChapter);
  if (Number.isFinite(defNum)) {
    const matched = chapters.find((ch) => Number(ch?.num) === defNum);
    if (matched) return matched;
  }
  return chapters[0];
}

const OPTIONAL_STAGE3_FIELDS = Object.freeze([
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

function pickOptionalStage3Fields(primary, fallback = null) {
  const out = {};
  for (const key of OPTIONAL_STAGE3_FIELDS) {
    const val = primary?.[key] !== undefined ? primary[key] : fallback?.[key];
    if (val !== undefined) {
      out[key] = clonePlainData(val);
    }
  }
  return out;
}

const REGISTERED_WORLDS = [
  SILVER_PALACE_WORLD,
  EMINENCE_IN_SHADOW_WORLD,
  ARKNIGHTS_ENDFIELD_WORLD,
  MUSHOKU_TENSEI_WORLD,
];

export const KS_META = deepFreeze({
  cardName: 'KinderSurprise',
  displayName: '多世界冒险系统',
  version: '0.4.2',
  worldbookName: 'KinderSurprise',
  namespace: 'ks',
  defaultMoney: 1500,
  defaultWorldId: 'silver-palace',
  terminalTitleFallback: '通讯终端',
  gachaAppTitle: '跨界结缘',
  defaultCurrencyName: '货币',
  defaultGachaTokenName: '跨界信标',
});

export const KS_ECONOMY_BENCHMARK = deepFreeze({
  id: 'standard_credit',
  name: '标准信用点',
  symbol: '◈',
  allowDecimal: true,
  maxDecimals: 4,
  crossBeaconCredits: 1000,
  benchmarkNote: '1 ◈ ≈ 现实 1 元购买力（仅作通用估值与汇率标尺，非独立余额账户）',
});

const worldsMap = {};
const normalizedWorldList = [];
const mapsMap = {};
const protagonistsList = [];
const charactersMap = {};
const currencyById = {};
const currencyByWorld = {};
const defaultSpecialBalances = {
  cross_beacon: 10,
};
const forumBoardsList = [];
const bountyPoolsList = [];
const worldThemes = {};
const characterMonograms = {};
const eventTablesByWorld = {};
const mergedRoleEvents = {};
const mergedMilestones = [];
const crossWorldSourcesMap = {};

for (const world of REGISTERED_WORLDS) {
  const resolvedDefaultMoney = Number.isFinite(Number(world.defaultMoney))
    ? Number(world.defaultMoney)
    : (Number.isFinite(Number(world.currency?.defaultMoney))
      ? Number(world.currency.defaultMoney)
      : KS_META.defaultMoney);
  const normalizedCurrency = world.currency && typeof world.currency === 'object'
    ? {
      ...world.currency,
      defaultMoney: resolvedDefaultMoney,
    }
    : world.currency;
  const normalizedWorldChars = [];
  if (Array.isArray(world.characters)) {
    for (const ch of world.characters) {
      const buildTags = Array.isArray(ch.buildTags) ? [...ch.buildTags] : [];
      const buildTagSet = new Set(buildTags);
      const roleTags = Array.isArray(ch.roleTags)
        ? ch.roleTags.filter(tag => !buildTagSet.has(tag))
        : [];
      const starterEquipment = normalizeStarterContainer(ch.starterEquipment);
      const starterBag = normalizeStarterContainer(ch.starterBag);
      const visual = resolveSplitVisualFields(ch);
      const portraitVariants = normalizePortraitVariants(ch.portraitVariants);
      const normalized = {
        ...ch,
        worldId: ch.worldId || world.id,
        avatarUrl: visual.avatarUrl,
        portraitUrl: visual.portraitUrl,
        portraitWideUrl: visual.portraitWideUrl,
        formAvatars: visual.formAvatars,
        formPortraits: visual.formPortraits,
        formPortraitsWide: visual.formPortraitsWide,
        portraitVariants,
        portraitKind: visual.portraitKind,
        forms: Array.isArray(ch.forms) ? [...ch.forms] : [],
        defaultForm: ch.defaultForm || '',
        roleTags,
        buildTags,
        publicCodename: ch.publicCodename || '',
        publicIdentityTag: ch.publicIdentityTag || '',
        openingDisplayName: ch.openingDisplayName || '',
        openingTagline: ch.openingTagline || '',
        openingSummary: ch.openingSummary || '',
        phoneGreeting: ch.phoneGreeting || '',
        formUnlockChapters: normalizeOptionalNumberMap(ch.formUnlockChapters),
        presenceByChapter: normalizeOptionalBoolMap(ch.presenceByChapter),
        deadFromChapter: normalizeDeadFromChapter(ch.deadFromChapter),
        avatarCrop: visual.avatarCrop,
        ...(starterEquipment !== null ? { starterEquipment } : {}),
        ...(starterBag !== null ? { starterBag } : {}),
        ...pickOptionalStage3Fields(ch),
      };
      charactersMap[normalized.id] = normalized;
      normalizedWorldChars.push(normalized);
      const bg = normalized.avatarBg || world.themeColor || '#38bdf8';
      const accent = world.accentColor || '#f59e0b';
      const monogram = normalized.monogram || String(normalized.displayName || normalized.name || '?').slice(0, 1);
      characterMonograms[normalized.id] = {
        id: normalized.id,
        monogram,
        bg,
        accent,
        svgDataUri: createMonogramSvgDataUri(monogram, bg, accent),
      };
    }
  }

  const normalizedWorldProtags = [];
  if (Array.isArray(world.protagonists)) {
    for (const p of world.protagonists) {
      const refChar = p.charId ? charactersMap[p.charId] : null;
      const buildTags = Array.isArray(p.buildTags)
        ? [...p.buildTags]
        : (Array.isArray(refChar?.buildTags) ? [...refChar.buildTags] : []);
      const starterEquipment = normalizeStarterContainer(p.starterEquipment ?? refChar?.starterEquipment);
      const starterBag = normalizeStarterContainer(p.starterBag ?? refChar?.starterBag);
      const visual = resolveSplitVisualFields(p, refChar);
      const portraitVariants = Array.isArray(p.portraitVariants)
        ? normalizePortraitVariants(p.portraitVariants)
        : (Array.isArray(refChar?.portraitVariants) ? clonePlainData(refChar.portraitVariants) : []);
      const normalizedProtag = {
        ...p,
        worldId: p.worldId || world.id,
        avatarUrl: visual.avatarUrl,
        portraitUrl: visual.portraitUrl,
        portraitWideUrl: visual.portraitWideUrl,
        formAvatars: visual.formAvatars,
        formPortraits: visual.formPortraits,
        formPortraitsWide: visual.formPortraitsWide,
        portraitVariants,
        portraitKind: visual.portraitKind,
        publicCodename: p.publicCodename ?? refChar?.publicCodename ?? '',
        publicIdentityTag: p.publicIdentityTag ?? refChar?.publicIdentityTag ?? '',
        openingDisplayName: p.openingDisplayName ?? refChar?.openingDisplayName ?? '',
        openingTagline: p.openingTagline ?? refChar?.openingTagline ?? '',
        openingSummary: p.openingSummary ?? refChar?.openingSummary ?? '',
        phoneGreeting: p.phoneGreeting ?? refChar?.phoneGreeting ?? '',
        formUnlockChapters: p.formUnlockChapters
          ? normalizeOptionalNumberMap(p.formUnlockChapters)
          : (refChar ? { ...refChar.formUnlockChapters } : {}),
        presenceByChapter: p.presenceByChapter
          ? normalizeOptionalBoolMap(p.presenceByChapter)
          : (refChar ? { ...refChar.presenceByChapter } : {}),
        deadFromChapter: p.deadFromChapter !== undefined
          ? normalizeDeadFromChapter(p.deadFromChapter)
          : (refChar ? refChar.deadFromChapter : null),
        avatarCrop: visual.avatarCrop,
        buildTags,
        ...(starterEquipment !== null ? { starterEquipment } : {}),
        ...(starterBag !== null ? { starterBag } : {}),
        ...pickOptionalStage3Fields(p, refChar),
      };
      protagonistsList.push(normalizedProtag);
      normalizedWorldProtags.push(normalizedProtag);
    }
  }

  const defaultChapterObj = resolveWorldDefaultChapter(world);
  const resolvedDefaultChapter = Number.isFinite(Number(defaultChapterObj?.num))
    ? Number(defaultChapterObj.num)
    : (Number.isFinite(Number(world.defaultChapter)) ? Number(world.defaultChapter) : 1);
  const resolvedDefaultTime = world.defaultTime || defaultChapterObj?.defaultTime || '';
  const resolvedDefaultLocation = world.defaultLocation && typeof world.defaultLocation === 'object'
    ? clonePlainData(world.defaultLocation)
    : (defaultChapterObj?.defaultLocation && typeof defaultChapterObj.defaultLocation === 'object'
      ? clonePlainData(defaultChapterObj.defaultLocation)
      : null);

  const normalizedWorld = {
    ...world,
    defaultChapter: resolvedDefaultChapter,
    defaultTime: resolvedDefaultTime,
    ...(resolvedDefaultLocation ? { defaultLocation: resolvedDefaultLocation } : {}),
    defaultMoney: resolvedDefaultMoney,
    currency: normalizedCurrency,
    sceneUrls: world.sceneUrls && typeof world.sceneUrls === 'object' ? clonePlainData(world.sceneUrls) : {},
    statusBarConfig: normalizeStatusBarConfig(world.statusBarConfig),
    characters: normalizedWorldChars,
    protagonists: normalizedWorldProtags,
  };
  worldsMap[world.id] = normalizedWorld;
  normalizedWorldList.push(normalizedWorld);

  if (Array.isArray(world.maps)) {
    for (const m of world.maps) {
      if (m && typeof m === 'object' && m.id) {
        mapsMap[m.id] = { ...m, worldId: m.worldId || world.id };
      }
    }
  }

  if (normalizedCurrency) {
    currencyByWorld[world.id] = normalizedCurrency;
    if (Array.isArray(normalizedCurrency.specialCurrencies)) {
      for (const sc of normalizedCurrency.specialCurrencies) {
        if (!currencyById[sc.id]) {
          currencyById[sc.id] = { ...sc, worldId: world.id };
        }
        if (defaultSpecialBalances[sc.id] === undefined) {
          defaultSpecialBalances[sc.id] = Number(sc.defaultAmount || 0);
        }
      }
    }
  }

  if (Array.isArray(world.forumBoards)) {
    for (const board of world.forumBoards) {
      forumBoardsList.push({ ...board, worldId: board.worldId || world.id });
    }
  }

  if (Array.isArray(world.bountyPools)) {
    for (const bounty of world.bountyPools) {
      bountyPoolsList.push({ ...bounty, worldId: bounty.worldId || world.id });
    }
  }

  worldThemes[world.id] = {
    accent: world.themeColor || '#38bdf8',
    accent2: world.accentColor || '#f59e0b',
    glow: 'rgba(56, 189, 248, 0.36)',
    gradient: `linear-gradient(135deg, #0f172a 0%, ${world.themeColor || '#38bdf8'}33 55%, #0b1120 100%)`,
  };

  const tables = world.eventTables || { roleEvents: {}, milestones: [] };
  eventTablesByWorld[world.id] = tables;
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
  currencyById.cross_beacon = {
    id: 'cross_beacon',
    name: KS_META.defaultGachaTokenName,
    defaultAmount: 10,
    creditRate: KS_ECONOMY_BENCHMARK.crossBeaconCredits,
    worldId: 'cross-world',
  };
}

for (const world of REGISTERED_WORLDS) {
  const poolSrc = world.crossWorldPool && typeof world.crossWorldPool === 'object'
    ? world.crossWorldPool
    : { characters: [], curios: [] };

  const normalizedChars = (Array.isArray(poolSrc.characters) ? poolSrc.characters : []).map(item => {
    const charId = item.charId || item.targetId || item.id || '';
    const ref = charactersMap[charId] || null;
    const forms = Array.isArray(item.forms)
      ? [...item.forms]
      : (Array.isArray(ref?.forms) ? [...ref.forms] : []);
    const visual = resolveSplitVisualFields(item, ref);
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
        ? normalizeOptionalNumberMap(item.formUnlockChapters)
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
      ...pickOptionalStage3Fields(item, ref),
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

  crossWorldSourcesMap[world.id] = {
    worldId: world.id,
    worldName: world.name,
    characters: normalizedChars,
    curios: normalizedCurios,
  };
}

export const KS_WORLDS = deepFreeze(worldsMap);
export const KS_WORLD_LIST = deepFreeze(normalizedWorldList);
export const KS_MAPS = deepFreeze(mapsMap);
export const KS_PROTAGONISTS = deepFreeze(protagonistsList);
export const KS_CHARACTERS = deepFreeze(charactersMap);
export const KS_CURRENCIES = deepFreeze({
  byId: currencyById,
  byWorld: currencyByWorld,
  defaultSpecialBalances,
});
export const KS_FORUM_BOARDS = deepFreeze(forumBoardsList);
export const KS_BOUNTY_POOLS = deepFreeze(bountyPoolsList);
export const KS_CROSS_WORLD_SOURCES = deepFreeze(crossWorldSourcesMap);

export const KS_VISUAL_FALLBACKS = deepFreeze({
  defaultAccent: '#38bdf8',
  defaultAccent2: '#f59e0b',
  defaultAvatarSvg: createMonogramSvgDataUri('界', '#0ea5e9', '#6366f1'),
  defaultPortraitBg: 'linear-gradient(160deg, #0f172a 0%, #1e293b 48%, #0c4a6e 100%)',
  worldThemes,
  characterMonograms,
  wallpapers: [
    {
      id: 'ks-wp-aurora',
      name: '星穹极光',
      css: 'linear-gradient(155deg, #091326 0%, #12325b 45%, #0d4f6c 80%, #1e1b4b 100%)',
    },
    {
      id: 'ks-wp-amber',
      name: '星辉琥珀',
      css: 'linear-gradient(155deg, #1c1311 0%, #451a03 45%, #78350f 80%, #1f2937 100%)',
    },
    {
      id: 'ks-wp-mint',
      name: '澄空薄荷',
      css: 'linear-gradient(155deg, #062126 0%, #0f4c5c 50%, #155e75 82%, #0f172a 100%)',
    },
    {
      id: 'ks-wp-dusk',
      name: '暮色长桥',
      css: 'linear-gradient(155deg, #1a1033 0%, #3b1d5e 48%, #701a75 80%, #1e1b4b 100%)',
    },
    {
      id: 'ks-wp-slate',
      name: '霜灰夜航',
      css: 'linear-gradient(155deg, #0f172a 0%, #1e293b 52%, #334155 85%, #020617 100%)',
    },
    {
      id: 'ks-wp-sakura',
      name: '微光绯霞',
      css: 'linear-gradient(155deg, #271022 0%, #5b1f48 48%, #831843 82%, #1f1635 100%)',
    },
  ],
});

// 11 级好感度阶梯（严格匹配 Zod 5 段式态度格式：称呼；语气；行为；边界；变化原因）
export const KS_AFFECTION_STAGES = deepFreeze([
  {
    min: -100,
    max: -91,
    name: '仇恨憎恶',
    attitude: '称呼：只以“敌人”指代；语气：压低声量、短句打断，句尾带明确拒绝；行为：当面阻止玩家同行，并在玩家靠近时举起武器；边界：玩家解释、示好或靠近时立即攻击或驱逐；变化原因：正文已经发生该角色认定玩家不可共存的敌对事件。',
  },
  {
    min: -90,
    max: -71,
    name: '深恶痛绝',
    attitude: '称呼：只称“你”或以身份职务称呼；语气：语速放缓，回答前停顿后明确拒绝；行为：当面结束话题并离开，拒绝并排行动；边界：玩家单独接近或替该角色解释时立即制止；变化原因：正文已经发生该角色持续排斥玩家并拒绝和解的事件。',
  },
  {
    min: -70,
    max: -51,
    name: '厌恶',
    attitude: '称呼：以身份或职务称呼玩家；语气：用短句回应，被打断时明显加重语气；行为：只处理必要事务，完成后立刻离开；边界：玩家谈私人话题或靠近时转身避开；变化原因：正文已经发生该角色对玩家形成稳定负面印象的事件。',
  },
  {
    min: -50,
    max: -31,
    name: '反感',
    attitude: '称呼：以职位、种族或“你”称呼；语气：音量克制，先反问再作答，带明显怀疑；行为：只在任务需要时合作，并保持一臂以上距离；边界：玩家开亲密玩笑或越界提问时直接拒绝；变化原因：正文已经发生让该角色对玩家产生明确戒心的事件。',
  },
  {
    min: -30,
    max: -11,
    name: '冷淡',
    attitude: '称呼：直呼玩家姓名；语气：平稳短句，回应后不主动续话；行为：只回答必要问题，不主动分享自己的计划；边界：玩家追问私人经历或依赖关系时结束话题；变化原因：正文尚未发生足以让该角色主动拉近距离的事件。',
  },
  {
    min: -10,
    max: 10,
    name: '陌生',
    attitude: '称呼：只称“你”；语气：音量正常，问题简短，回答留有停顿；行为：只在当前场合需要时交流，不透露私人安排；边界：玩家询问私密信息或提出同行时先确认理由；变化原因：正文已经发生该角色与玩家首次正式接触的事件。',
  },
  {
    min: 11,
    max: 30,
    name: '留意',
    attitude: '称呼：直呼玩家姓名；语气：平稳交流，关键处主动追问一句；行为：愿意完成一次有限合作，并在事后观察玩家反应；边界：玩家索取重要秘密或要求站队时保留答复；变化原因：正文已经发生该角色确认玩家值得继续观察的具体事件。',
  },
  {
    min: 31,
    max: 50,
    name: '熟知',
    attitude: '称呼：直呼玩家姓名；语气：自然对话，遇到分歧时直接指出；行为：主动分享一项与当前任务有关的计划，并邀请玩家合作；边界：玩家替该角色做决定时当面拒绝；变化原因：正文已经发生双方多次可靠合作并建立基本信任的事件。',
  },
  {
    min: 51,
    max: 70,
    name: '友善',
    attitude: '称呼：直呼玩家姓名；语气：语速放松，开心时加重尾音，不满时直接说明；行为：主动询问玩家状况，并在任务中先照顾玩家；边界：玩家越权替该角色承诺或索取时明确拒绝；变化原因：正文已经发生玩家稳定支持并成为可信伙伴的事件。',
  },
  {
    min: 71,
    max: 90,
    name: '亲近',
    attitude: '称呼：直呼玩家姓名；语气：在普通对话中直接说出高兴、担心或不满，不再用客套话遮掩；行为：主动要求同行，遇险时先确认玩家安全；边界：玩家刻意疏远或试探感情时当场追问；变化原因：正文已经发生双方形成稳定特殊羁绊的事件。',
  },
  {
    min: 91,
    max: 100,
    name: '亲密',
    attitude: '称呼：直呼玩家姓名；语气：用贴近的低声或放松笑声表达关心，也能直接说出害怕失去对方；行为：主动提出共同计划，遇到危险时优先拉回玩家；边界：玩家伤害或背叛时停止亲近，当面质问并拉开距离；变化原因：正文已经发生双方长期互相扶持并确认特殊关系的事件。',
  },
]);

export const KS_TRUST_STAGES = deepFreeze([
  { min: 0, max: 19, name: '戒备观望' },
  { min: 20, max: 39, name: '有限协作' },
  { min: 40, max: 59, name: '可靠同伴' },
  { min: 60, max: 79, name: '深度信赖' },
  { min: 80, max: 94, name: '生死相托' },
  { min: 95, max: 100, name: '绝对托付' },
]);

export const KS_DESIRE_STAGES = deepFreeze([
  { min: 0, max: 19, name: '平静克制' },
  { min: 20, max: 39, name: '心绪微澜' },
  { min: 40, max: 59, name: '暧昧升温' },
  { min: 60, max: 79, name: '情动难抑' },
  { min: 80, max: 94, name: '炽烈沉溺' },
  { min: 95, max: 99, name: '濒临失守' },
  { min: 100, max: 100, name: '高潮爆发' },
]);

export const KS_COMBAT_TIERS = deepFreeze({
  T0: 'T0 星球灭绝级·巅峰',
  T1: 'T1 文明覆灭级·巅峰',
  T2: 'T2 城市毁灭级·巅峰',
  T3: 'T3 战场王牌级·巅峰',
  T4: 'T4 常规战斗级·巅峰',
  T5: 'T5 准战斗级·巅峰',
  T6: 'T6 无战力级·巅峰',
  T7: 'T7 微弱战力级·巅峰',
});

export const KS_COMBAT_TIER_RANKS = deepFreeze(['初阶', '中阶', '高阶', '巅峰']);

/**
 * @typedef {Object} KsMilestoneCondition
 * @property {number} [minAffection]
 * @property {number} [minTrust]
 * @property {number} [minDesire]
 * @property {boolean} [requirePresent]
 *
 * @typedef {Object} KsMilestoneEntry
 * @property {string} key
 * @property {string} title
 * @property {KsMilestoneCondition} condition
 * @property {string} promptHint
 *
 * @typedef {Object} KsEventTables
 * @property {Record<string, KsMilestoneEntry[]>} roleEvents
 * @property {KsMilestoneEntry[]} milestones
 * @property {Record<string, { roleEvents: Record<string, KsMilestoneEntry[]>, milestones: KsMilestoneEntry[] }>} byWorld
 */

/** @type {Readonly<KsEventTables>} */
export const KS_EVENT_TABLES = deepFreeze({
  roleEvents: mergedRoleEvents,
  milestones: mergedMilestones,
  byWorld: eventTablesByWorld,
});

export function buildReverseCrossWorldPools(activeWorldId, registry = KS_REGISTRY) {
  const reg = registry && typeof registry === 'object' ? registry : KS_REGISTRY;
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

export const KS_GACHA_POOLS = deepFreeze(
  buildReverseCrossWorldPools(KS_META.defaultWorldId, {
    meta: KS_META,
    crossWorldSources: KS_CROSS_WORLD_SOURCES,
    characters: KS_CHARACTERS,
  }),
);

export const KS_REGISTRY = deepFreeze({
  meta: KS_META,
  economyBenchmark: KS_ECONOMY_BENCHMARK,
  mediaHosts: KS_MEDIA_HOSTS,
  worlds: KS_WORLDS,
  worldList: KS_WORLD_LIST,
  maps: KS_MAPS,
  protagonists: KS_PROTAGONISTS,
  characters: KS_CHARACTERS,
  currencies: KS_CURRENCIES,
  forumBoards: KS_FORUM_BOARDS,
  bountyPools: KS_BOUNTY_POOLS,
  gachaPools: KS_GACHA_POOLS,
  crossWorldSources: KS_CROSS_WORLD_SOURCES,
  visualFallbacks: KS_VISUAL_FALLBACKS,
  affectionStages: KS_AFFECTION_STAGES,
  trustStages: KS_TRUST_STAGES,
  desireStages: KS_DESIRE_STAGES,
  combatTiers: KS_COMBAT_TIERS,
  combatTierRanks: KS_COMBAT_TIER_RANKS,
  eventTables: KS_EVENT_TABLES,
});

export function getCompiledRegistrySnapshot() {
  return JSON.parse(JSON.stringify(KS_REGISTRY));
}
