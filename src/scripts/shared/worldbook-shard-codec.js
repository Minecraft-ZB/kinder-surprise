// CCv3 <-> TavernHelper WorldbookEntry 无损转换与云端世界书分片印章编解码器（v0.4.1 方案 A 第二期）
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离内联（零 Node 专属依赖、100% 匹配 JS-Slash-Runner 4.13.0）。

export const KS_CLOUD_WB_STAMP_UID = 16;
export const KS_CLOUD_WB_STAMP_COMMENT = '[系统]云端世界书分片印章';

export const KS_WB_IMPLICIT_KEYS = Object.freeze([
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

export function ccv3EntryToTavernHelperEntry(e) {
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

export function tavernHelperEntryToCcv3Entry(thEntry, options = {}) {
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

export function verifyLosslessWorldbookEntry(ccv3Entry, thEntry) {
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

export function classifyWorldbookEntryShard(entry) {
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

export function buildCloudStampPayload({ cardVersion = '', coreSha256 = '', mountedWorlds = {} } = {}) {
  return {
    schemaVersion: 1,
    cardVersion: String(cardVersion || '').trim(),
    mode: 'cloud-sharded',
    coreSha256: String(coreSha256 || '').trim().toLowerCase(),
    mountedWorlds: _ksWbCodecSortPlainObject(mountedWorlds),
  };
}

export function createCcv3CloudStampEntry({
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

export function createTavernHelperCloudStampEntry({
  cardVersion = '',
  coreSha256 = '',
  mountedWorlds = {},
} = {}) {
  return ccv3EntryToTavernHelperEntry(
    createCcv3CloudStampEntry({ cardVersion, coreSha256, mountedWorlds }),
  );
}

export function parseCloudStampEntry(entryOrEntries) {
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
