(() => {
'use strict';
  // 四个入口共用，旧阶只在读入时解释。缺少分片时保留原值，等注册表就绪再校准。
const KSScale = (() => {
  const clamp = n => Math.max(0, Math.min(30, Math.trunc(Number(n) || 0)));
  function level(value) {
    const text = String(value ?? '').trim();
    const old = text.match(/^T([0-7])\b/i);
    if (old) {
      const rank = ['初阶','中阶','高阶','巅峰'].findIndex(r => text.includes(r));
      return clamp((7 - Number(old[1])) * 4 + (rank < 0 ? 1 : rank));
    }
    return clamp(text.match(/^(?:Lv\.?\s*)?(\d+)/i)?.[1]);
  }
  const label = n => 'Lv.' + level(n);
  const caption = v => ['未受训','受过训练','身经百战','独当一面','一方强者','超凡强者','巅峰强者'][[1,5,10,15,20,25].filter(n => level(v) >= n).length];
  function equipment(rec) {
    return Object.entries(rec?.装备 || {}).filter(([,v]) => v?.已装备 && !v.损坏 && v.数量 !== 0).map(([k,v]) => v.显示名 || k);
  }
  function role(id, rec, state, reg) {
    const spec = reg?.characters?.[id]?.combat;
    const form = rec.当前形态;
    const same = reg?.characters?.[id]?.worldId === state?.世界?.作品ID;
    const chapter = same && spec?.chapters?.[state?.世界?.章节号];
    const current = spec?.forms?.[form];
    let base = current ?? (same ? chapter : undefined) ?? spec?.level ?? 0;
    if (current === spec?.level && chapter) base = chapter;
    for (const gear of [rec.专属装配, ...equipment(rec.背包)]) {
      if (gear && Object.hasOwn(spec?.gear || {},gear)) base = Math.max(base,spec.gear[gear]);
    }
    return base;
  }
  function migrate(id, rec, state, reg, grade = '') {
    const spec = reg?.characters?.[id]?.combat;
    const raw = rec.战力基准 || rec._战斗力 || '';
    const info = rec.战力迁移 ??= {原值:raw, 原输出:rec._战斗力 || '', 上次:'', 跟随档案:false};
    const fresh = !info.上次 || raw !== info.上次;
    if (fresh) {
      info.等待校准 = !spec && (!raw || /^T[0-7]/.test(raw));
      const formLevels = Object.values(spec?.forms || {}).map(v => 'Lv.' + v);
      info.跟随档案 = !raw || spec?.legacy?.includes(raw) || raw === 'Lv.' + spec?.level || formLevels.includes(raw);
    } else if (spec && info.等待校准) {
      info.跟随档案 = !info.原值 || spec.legacy?.includes(info.原值);
      info.等待校准 = false;
    }
    const n = info.跟随档案 && spec ? role(id,rec,state,reg) : level(raw);
    rec.战力基准 = info.上次 = label(n);
    const offset = ({A:1,B:2,C:3,D:4,E:5,NO_AFFINITY:6})[grade] || 0;
    const limitPenalty = clamp(rec?.力量受限?.折损等级);
    rec._战斗力 = label(Math.max(0,n - offset - (rec.战力折损 || 0) - limitPenalty));
  }
  // 存档参与资格与秘典学习名单共用既有状态判断，旧同行标志不能盖过失效状态。
  const UNAVAILABLE_RE = /死亡|已死|已故|阵亡|消亡|消逝|沉睡|昏迷|封印|囚禁|失联|失踪|下落不明|原身空壳|离魂空壳|意识空壳|空壳静止/;
  const DEAD_RE = /死亡|已死|已故|阵亡|消亡|消逝/;
  const SHELL_RE = /原身空壳|离魂空壳|意识空壳|空壳静止/;
  const ABSENT_RE = /失联|失踪|下落不明|封印|沉睡|囚禁/;
  const INCAP_NO_SHELL_RE = /昏迷|沉睡|封印|囚禁/;
  const isShellObj = o => !!(o && typeof o === 'object' && (o.isShell === true || o.shell === true || o.原身空壳 === true || o.kind === 'shell' || o.type === 'shell' || o.mode === 'shell'));
  const resolveCtrl = e => {
    const raw = String(e?.bind?.操控者 || '').trim();
    if (!raw || raw === '施加者' || raw === '施术者') return String(e?.caster || e?.owner || '').trim();
    if (raw === '自身' || raw === '肉身' || raw === '状态持有者') return String(e?.owner || '').trim();
    return raw;
  };
  function rolePresence(stat, roleId, tactics) {
    const rawId = String(roleId || '').trim();
    const id = rawId === '__player__' ? '玩家' : rawId;
    const t = tactics || stat?.能力?.战术 || null;
    const statuses = Array.isArray(t?.statuses) ? t.statuses : [];
    const bindings = Array.isArray(t?.activeBindings) ? t.activeBindings : [];
    const rec = id && id !== '玩家' && stat?.角色状态 && Object.hasOwn(stat.角色状态, id) ? stat.角色状态[id] : null;
    const lifeText = String(rec?.生死状态 || '');
    const instant = rec?.即时状态 && typeof rec.即时状态 === 'object' ? rec.即时状态 : {};
    const isDead = id === '玩家'
      ? t?.playerDead?.confirmedDeath === true || statuses.some(e => e && ['玩家', '__player__'].includes(String(e.owner || '').trim()) && e.name === '确认死亡')
      : DEAD_RE.test(lifeText)
        || statuses.some(e => e && String(e.owner || '').trim() === id && e.name === '确认死亡')
        || Object.entries(instant).some(([k, v]) => v === true && DEAD_RE.test(k));
    const bindStatus = (!isDead && id)
      ? statuses.find(e => e && String(e.owner || '').trim() === id && e.bind && typeof e.bind === 'object' && resolveCtrl(e) !== id)
      : null;
    const bindRow = (!isDead && !bindStatus && id)
      ? bindings.find(b => {
        if (!b || typeof b !== 'object') return false;
        const bid = String(b.bodyId || b.targetId || b.id || '').trim();
        if (bid !== id || isShellObj(b)) return false;
        if (b.kind === 'powerBoost' || b.mode === 'powerBoost' || b.type === 'powerBoost') return false;
        const cid = String(b.controllerId || b.操控者 || '').trim();
        return !!(cid && cid !== id);
      })
      : null;
    const hasTacticalBind = !!(bindStatus || bindRow);
    const isPossessed = !isDead && (hasTacticalBind || instant.附身控制 === true);
    const shellFlag = (!!id && statuses.some(e => e && (
        (String(e.owner || '').trim() === id && (Boolean(e.shellOf) || isShellObj(e) || SHELL_RE.test(String(e.name || e.kind || ''))))
        || (e.bind?.原身空壳 && String(e.caster || '').trim() === id && String(e.owner || '').trim() !== id)
      )))
      || (!!id && bindings.some(b => b && typeof b === 'object' && String(b.bodyId || b.targetId || b.id || '').trim() === id && isShellObj(b)))
      || SHELL_RE.test(lifeText)
      || Object.entries(instant).some(([k, v]) => v === true && SHELL_RE.test(k));
    const isShell = !isDead && !isPossessed && shellFlag;
    const controllerId = hasTacticalBind
      ? (bindStatus ? (resolveCtrl(bindStatus) || id) : String(bindRow.controllerId || bindRow.操控者 || id).trim())
      : id;
    const controllerName = bindStatus?.bind?.附身名称
      || bindRow?.controllerName
      || (controllerId === '玩家'
        ? String(stat?.身份?.姓名 || '玩家')
        : String(stat?.角色状态?.[controllerId]?.显示名 || controllerId));
    const bodyPresent = id === '玩家'
      ? !isDead
      : !!(rec?.当前在场 === true
        && instant.据点待命 !== true
        && !isDead
        && !ABSENT_RE.test(lifeText)
        && !Object.entries(instant).some(([k, v]) => v === true && ABSENT_RE.test(k)));
    const canAct = bodyPresent && !isDead && !isShell
      && !INCAP_NO_SHELL_RE.test(lifeText)
      && !Object.entries(instant).some(([k, v]) => v === true && INCAP_NO_SHELL_RE.test(k));
    return { bodyPresent, canAct, controllerId, controllerName, isShell, isPossessed, isDead };
  }
  function isUnavailableRole(record, stat, roleId) {
    if (stat && roleId) {
      const p = rolePresence(stat, roleId);
      return p.isDead || !p.bodyPresent || !p.canAct;
    }
    if (!record || typeof record !== 'object' || Array.isArray(record)) return true;
    return UNAVAILABLE_RE.test(String(record.生死状态 || ''))
      || Object.entries(record.即时状态 || {}).some(([key, value]) => value === true && UNAVAILABLE_RE.test(key));
  }
  return {level,clamp,caption,label,role,migrate,equipment,rolePresence,isUnavailableRole};
})();

const KS_SCHEMA_VERSION = '0.7.20';

const MVU_ZOD_SOURCES = Object.freeze([
  'https://cdn.jsdelivr.net/gh/StageDog/tavern_resource@0.3.451/dist/util/mvu_zod.js',
  'https://fastly.jsdelivr.net/gh/StageDog/tavern_resource@0.3.451/dist/util/mvu_zod.js',
  'https://gcore.jsdelivr.net/gh/StageDog/tavern_resource@0.3.451/dist/util/mvu_zod.js',
  'https://testingcf.jsdelivr.net/gh/StageDog/tavern_resource@0.3.451/dist/util/mvu_zod.js',
  'https://jsdelivr.b-cdn.net/gh/StageDog/tavern_resource@0.3.451/dist/util/mvu_zod.js',
]);

const MINIMAL_FALLBACK_REGISTRY = Object.freeze({
  meta: Object.freeze({
    version: KS_SCHEMA_VERSION,
    defaultWorldId: 'silver-palace',
    defaultMoney: 18000,
  }),
  currencies: Object.freeze({
    defaultSpecialBalances: Object.freeze({ cross_beacon: 10 }),
  }),
});

const resolveHostRef = () => {
  try {
    if (typeof window !== 'undefined' && window) {
      return window.parent && window.parent !== window ? window.parent : window;
    }
  } catch {
    // ignore cross-origin window.parent access errors
  }
  return typeof globalThis !== 'undefined' && globalThis ? globalThis : {};
};

const HOST = resolveHostRef();

if (HOST && typeof HOST.__KS_ZOD_CLEANUP__ === 'function') {
  try {
    HOST.__KS_ZOD_CLEANUP__();
  } catch {
    // ignore previous cleanup error during hot reload
  }
}

let disposed = false;

const hasAuthoritativeRegistry = reg => Boolean(
  reg
  && typeof reg === 'object'
  && (
    (Array.isArray(reg.worldList) && reg.worldList.length > 0)
    || (reg.worlds && typeof reg.worlds === 'object' && Object.keys(reg.worlds).length > 0)
  ),
);

const hasUsableRegistry = reg => Boolean(
  reg && typeof reg === 'object' && Object.keys(reg).length > 0,
);

const getRegistry = () => {
  const hostReg = HOST?.__KS_REGISTRY__;
  if (hasAuthoritativeRegistry(hostReg)) return hostReg;
  const globalReg = typeof globalThis !== 'undefined' ? globalThis.__KS_REGISTRY__ : null;
  if (hasAuthoritativeRegistry(globalReg)) return globalReg;
  if (hasUsableRegistry(hostReg)) return hostReg;
  if (hasUsableRegistry(globalReg)) return globalReg;
  return MINIMAL_FALLBACK_REGISTRY;
};

const clampNumber = (value, min, max) => (
  typeof _ !== 'undefined' && _ && typeof _.clamp === 'function'
    ? _.clamp(value, min, max)
    : Math.min(max, Math.max(min, value))
);

const KS_MAX_SAFE_MONEY = Number.MAX_SAFE_INTEGER;
const KS_MAX_SAFE_CREDIT = Math.floor(Number.MAX_SAFE_INTEGER / 10000);
const 关系值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Number(value) : 0, -100, 100));
const 百分值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, 100));
const 资金值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, KS_MAX_SAFE_MONEY));
const 信用点数值 = z.coerce.number().transform(value => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const clamped = clampNumber(num, 0, KS_MAX_SAFE_CREDIT);
  return Math.round(clamped * 10000 + 1e-9) / 10000;
});
const 布尔值 = z.preprocess(value => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value > 0 : false;
  const text = String(value ?? '').trim().toLowerCase();
  if (/未同行|不同行|未随行|不随行|未在场|不在场|离场|离队|未到场|未出现|未登场|未陪同|不在队伍中|据点待命|缺席|未装备|未穿戴|未标星/.test(text)) return false;
  if (
    /^(?:true|1|yes|y|on|是|在场|当前在场|已到场|已出现|已登场|同行|随行|陪同|队伍中|在队伍中|已装备|已穿戴|已标星)$/i.test(text)
    || /(?:当前在场|已到场|已出现|已登场|同行|随行|陪同|队伍中)/i.test(text)
  ) {
    return true;
  }
  if (
    /^(?:false|0|no|n|off|否|不在|不在场|未在场|离场|已离场|离队|缺席|未出现|未登场)$/i.test(text)
    || /(?:不在场|未在场|已离场|离队|缺席|未出现|未登场)/i.test(text)
  ) {
    return false;
  }
  return false;
}, z.boolean());

const 可选文本值 = z.preprocess(
  value => (value === null || value === undefined ? '' : String(value).trim()),
  z.string(),
);
const 可选形态列表 = z.preprocess(
  value => {
    if (value === null || value === undefined || value === '') return [];
    const list = Array.isArray(value) ? value : String(value).split(/[、,，/|]/);
    return [...new Set(list.map(item => String(item ?? '').trim()).filter(Boolean))];
  },
  z.array(z.string()),
);

const AFFECTION_STAGES = Object.freeze([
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
    max: 69,
    name: '友善',
    attitude: '称呼：直呼玩家姓名；语气：语速放松，开心时加重尾音，不满时直接说明；行为：主动询问玩家状况，并在任务中先照顾玩家；边界：玩家越权替该角色承诺或索取时明确拒绝；变化原因：正文已经发生玩家稳定支持并成为可信伙伴的事件。',
  }),
  Object.freeze({
    min: 70,
    max: 84,
    name: '心动',
    attitude: '称呼：直呼玩家姓名；语气：说话放柔并主动留意对方情绪，偶尔流露偏袒与挂念；行为：优先确认玩家安危，愿寻找独处契机拉近距离；边界：玩家刻意疏远或冷落时流露失落并试探追问；变化原因：正文已经发生令该角色对玩家心生情愫的事件。',
  }),
  Object.freeze({
    min: 85,
    max: 94,
    name: '深爱',
    attitude: '称呼：直呼玩家姓名；语气：温柔笃定，不再用客套话遮掩挂念与爱意；行为：毫不犹豫站在玩家身侧，遇到危险时优先护住玩家并主动提出共同计划；边界：玩家伤害或背叛时停止亲近并当面质问；变化原因：正文已经发生双方心意相通并确认深厚情感的事件。',
  }),
  Object.freeze({
    min: 95,
    max: 100,
    name: '羁绊永恒',
    attitude: '称呼：直呼玩家姓名；语气：贴近的低声与放松笑意里带着毫无保留的托付，直言珍视彼此；行为：视玩家为无可替代的生命同行者，事事与对方商量并始终并肩；边界：玩家触及原则底线或背叛承诺时正面摊牌；变化原因：正文已经发生双方长期相守并确立不可动摇羁绊的事件。',
  }),
]);

const PLATONIC_HIGH_AFFECTION_STAGES = Object.freeze([
  Object.freeze({
    min: 70,
    max: 84,
    name: '知己',
    attitude: '称呼：直呼玩家姓名；语气：熟稔爽朗、不端架子，说实话不绕弯子；行为：默契深厚、彼此照应，遇事主动搭手并分享要紧判断；边界：玩家越权替该角色做决定时直截了当说清楚；变化原因：正文已经发生双方多次并肩配合、建立深厚默契的事件。',
  }),
  Object.freeze({
    min: 85,
    max: 94,
    name: '莫逆之交',
    attitude: '称呼：直呼玩家姓名；语气：推心置腹、坦荡直率，护短时毫不客气；行为：毫不犹豫替玩家兜底撑腰，遇险优先替对方挡下麻烦并肩作战；边界：玩家踩到做人底线或隐瞒要命实情时当面骂醒；变化原因：正文已经发生双方共渡难关、建立过硬交情的事件。',
  }),
  Object.freeze({
    min: 95,
    max: 100,
    name: '生死之交',
    attitude: '称呼：直呼玩家姓名；语气：沉稳笃定、无需多言便心照不宣，全无客套见外；行为：过命袍泽、无条件托付后背，关键时刻愿拿性命替玩家断后开路；边界：玩家刻意自我牺牲或背弃共同誓言时强硬拦下；变化原因：正文已经发生双方多次同生共死、缔结过命情谊的事件。',
  }),
]);

const ROMANCE_PREF_OPTIONS = Object.freeze(['异性优先', '仅女性', '仅男性', '全员可恋爱']);
const ROMANTIC_TAG_RE = /恋人|伴侣|夫妻|爱人|暧昧/;

const normalizeRomancePref = value => {
  const s = String(value ?? '').trim();
  return ROMANCE_PREF_OPTIONS.includes(s) ? s : '异性优先';
};

const parseBinaryGender = raw => {
  const s = String(raw ?? '').trim();
  if (!s || /非二元|中性|无性别|双性|未知|未设定|保密|非人/.test(s)) return '';
  const hasFemale = /女|她|\bfemale\b|\bwoman\b|\bgirl\b|\bshe\b/i.test(s);
  const hasMale = /男|他|\bmale\b|\bman\b|\bboy\b|\bhe\b/i.test(s);
  if (hasFemale && !hasMale) return '女';
  if (hasMale && !hasFemale) return '男';
  if (/^女/.test(s)) return '女';
  if (/^男/.test(s)) return '男';
  return '';
};

const hasRomanticRelationTag = relTags => {
  if (!relTags || typeof relTags !== 'object' || Array.isArray(relTags)) return false;
  if (relTags.恋人 || relTags.伴侣 || relTags.夫妻 || relTags.爱人 || relTags.暧昧) return true;
  return Object.entries(relTags).some(([k, v]) => v === true && ROMANTIC_TAG_RE.test(k));
};

const isRomanceTrack = (record, state = null, roleId = '', reg = getRegistry()) => {
  if (hasRomanticRelationTag(record?.当前关系标签)) return true;
  const pref = normalizeRomancePref(state?.控制?.恋爱偏好);
  if (pref === '全员可恋爱') return true;
  const npcGender = parseBinaryGender(record?.性别) || parseBinaryGender(reg?.characters?.[roleId]?.gender);
  if (pref === '仅女性') return npcGender === '女';
  if (pref === '仅男性') return npcGender === '男';
  const playerGender = parseBinaryGender(state?.身份?.性别与代词 || state?.身份?.性别);
  if (!playerGender) return true;
  return playerGender === '男' ? npcGender === '女' : npcGender === '男';
};

const TRUST_STAGES = Object.freeze([
  Object.freeze({ min: 0, max: 19, name: '戒备观望' }),
  Object.freeze({ min: 20, max: 39, name: '有限协作' }),
  Object.freeze({ min: 40, max: 59, name: '可靠同伴' }),
  Object.freeze({ min: 60, max: 79, name: '深度信赖' }),
  Object.freeze({ min: 80, max: 94, name: '生死相托' }),
  Object.freeze({ min: 95, max: 100, name: '绝对托付' }),
]);

const DESIRE_STAGES = Object.freeze([
  Object.freeze({ min: 0, max: 19, name: '平静克制' }),
  Object.freeze({ min: 20, max: 39, name: '心绪微澜' }),
  Object.freeze({ min: 40, max: 59, name: '暧昧升温' }),
  Object.freeze({ min: 60, max: 79, name: '情动难抑' }),
  Object.freeze({ min: 80, max: 94, name: '炽烈沉溺' }),
  Object.freeze({ min: 95, max: 99, name: '濒临失守' }),
  Object.freeze({ min: 100, max: 100, name: '高潮爆发' }),
]);

const UNAVAILABLE_ROLE_RE = /死亡|已死|已故|阵亡|消亡|消逝|沉睡|昏迷|封印|囚禁|失联|失踪|下落不明|原身空壳|离魂空壳|意识空壳|空壳静止/;
const isUnavailableRole = (record, state = null, roleId = '') => {
  const rolePresenceFn = (typeof HOST?.KSScale?.rolePresence === 'function' && HOST.KSScale.rolePresence)
    || (typeof KSScale !== 'undefined' && typeof KSScale?.rolePresence === 'function' && KSScale.rolePresence)
    || null;
  if (rolePresenceFn && state && roleId) {
    const pres = rolePresenceFn(state, roleId, state?.能力?.战术);
    if (pres && typeof pres.canAct === 'boolean') return !pres.canAct;
  }
  const tac = state?.能力?.战术;
  if (tac && typeof tac === 'object' && roleId) {
    const statuses = Array.isArray(tac.statuses) ? tac.statuses : [];
    if (statuses.some(e => e && typeof e === 'object' && e.owner === roleId && (e.name === '确认死亡' || e.shellOf))) {
      return true;
    }
    const bindings = Array.isArray(tac.activeBindings) ? tac.activeBindings : [];
    if (bindings.some(b => b && typeof b === 'object' && b.bodyId === roleId && b.isShell)) {
      return true;
    }
  }
  const scaleFn = (typeof HOST?.KSScale?.isUnavailableRole === 'function' && HOST.KSScale.isUnavailableRole)
    || (typeof KSScale !== 'undefined' && typeof KSScale?.isUnavailableRole === 'function' && KSScale.isUnavailableRole)
    || null;
  if (scaleFn) return Boolean(scaleFn(record));
  if (!record || typeof record !== 'object' || Array.isArray(record)) return true;
  if (UNAVAILABLE_ROLE_RE.test(String(record.生死状态 || ''))) return true;
  const imm = record.即时状态;
  if (imm && typeof imm === 'object' && !Array.isArray(imm)) {
    if (Object.entries(imm).some(([k, v]) => v === true && UNAVAILABLE_ROLE_RE.test(k))) return true;
  }
  return false;
};

const ATTITUDE_FORMAT_RE = /^称呼：.+；语气：.+；行为：.+；边界：.+；变化原因：.+$/;
const VAGUE_ATTITUDE_RE = /(?:普通称呼|熟悉而不过分亲昵的称呼|亲近但符合性格的称呼|带有私人情感的称呼|独特昵称|只属于双方的称呼|最自然的亲密称呼|更自然的称呼|符合身份与场合的称呼|生疏称呼|疏离或贬低的称呼|拒绝用正常称呼|愿意表达真实情绪)/;
const INDETERMINATE_ATTITUDE_RE = /(?:(?:若|如(?:果)?)(?:正文|设定|档案|资料|剧情)?(?:中|里)?(?:已经|已)?(?:出现|存在|有)(?:过)?(?:专属昵称|昵称|亲近称谓|称呼)|(?:正文|设定|档案|资料|剧情)(?:中|里)?(?:已经|已)出现[^；。]{0,24}(?:昵称|称谓|称呼)[^；。]{0,24}(?:则|就|再|才)?(?:使用|改用|采用)|(?:有|出现)(?:专属)?昵称(?:时|后)[^；。]{0,16}(?:使用|改用|采用|称呼)|必要时|视情况|视情形|按需|酌情)/;
const REDUNDANT_ATTITUDE_NOTE_RE = /[，,](?:不使用|不加|不用|不叫|避免|避开|不以)[^；。]*/g;

const getAffectionStages = () => {
  const list = getRegistry()?.affectionStages;
  return Array.isArray(list) && list.length > 0 ? list : AFFECTION_STAGES;
};

const getTrustStages = () => {
  const list = getRegistry()?.trustStages;
  return Array.isArray(list) && list.length > 0 ? list : TRUST_STAGES;
};

const getDesireStages = () => {
  const list = getRegistry()?.desireStages;
  return Array.isArray(list) && list.length > 0 ? list : DESIRE_STAGES;
};

const getPlatonicAffectionStages = () => {
  const list = getRegistry()?.platonicAffectionStages;
  return Array.isArray(list) && list.length > 0 ? list : PLATONIC_HIGH_AFFECTION_STAGES;
};

const affectionStageFor = (value, opts = null) => {
  const score = clampNumber(Number.isFinite(Number(value)) ? Number(value) : 0, -100, 100);
  const isRomance = opts && typeof opts === 'object'
    ? (typeof opts.isRomance === 'boolean' ? opts.isRomance : isRomanceTrack(opts.record, opts.state, opts.roleId, opts.registry || getRegistry()))
    : true;
  if (!isRomance && score >= 70) {
    const pStages = getPlatonicAffectionStages();
    return pStages.findLast(stage => score >= stage.min) ?? pStages[0] ?? PLATONIC_HIGH_AFFECTION_STAGES[0];
  }
  const stages = getAffectionStages();
  return stages.findLast(stage => score >= stage.min) ?? stages[Math.min(5, stages.length - 1)] ?? AFFECTION_STAGES[5];
};

const isBuiltInStageAttitude = value => {
  const text = String(value ?? '').trim();
  if (!text) return true;
  const all = [...AFFECTION_STAGES, ...getAffectionStages(), ...PLATONIC_HIGH_AFFECTION_STAGES, ...getPlatonicAffectionStages()];
  return all.some(s => String(s?.attitude ?? '').trim() === text);
};

const trustStageFor = value => {
  const stages = getTrustStages();
  const score = clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, 100);
  return stages.find(stage => score >= stage.min && score <= stage.max) ?? stages[0] ?? TRUST_STAGES[0];
};

const desireStageFor = value => {
  const stages = getDesireStages();
  const score = clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, 100);
  return stages.find(stage => score >= stage.min && score <= stage.max) ?? stages[0] ?? DESIRE_STAGES[0];
};

const normalizePlayerAttitude = (value, fallback = '') => {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ').replace(
    /^(称呼：)([^；]+)(；)/,
    (_, label, appellation, tail) => `${label}${appellation.replace(REDUNDANT_ATTITUDE_NOTE_RE, '')}${tail}`,
  );
  return ATTITUDE_FORMAT_RE.test(text) && !VAGUE_ATTITUDE_RE.test(text) && !INDETERMINATE_ATTITUDE_RE.test(text)
    ? text
    : String(fallback ?? '').trim();
};

const attitudeForAffection = (value, opts = null) => normalizePlayerAttitude(affectionStageFor(value, opts).attitude);

const NON_APPLICABLE_AFFINITY = '不适用';
const NO_AFFINITY_STATUS = '无链接';
const AFFINITY_GRADE_BOUNDS = Object.freeze({
  S: Object.freeze({ min: 90, max: 100 }),
  A: Object.freeze({ min: 75, max: 89 }),
  B: Object.freeze({ min: 60, max: 74 }),
  C: Object.freeze({ min: 40, max: 59 }),
  D: Object.freeze({ min: 20, max: 39 }),
  E: Object.freeze({ min: 0, max: 19 }),
});

const affinityGradeFromScore = score => {
  const value = Number(score);
  if (!Number.isFinite(value)) return '';
  return Object.entries(AFFINITY_GRADE_BOUNDS)
    .find(([, range]) => value >= range.min && value <= range.max)?.[0] ?? '';
};

const parseAffinityStatus = value => {
  const text = String(value ?? '').trim();
  if (!text || /^不适用$/.test(text)) return { kind: 'not-applicable', grade: '', score: null };
  if (/^(?:无链接|无契合度|无羁绊链接|断连|断开共鸣)$/.test(text)) {
    return { kind: 'unlinked', grade: '', score: null };
  }
  const compactMatch = text.match(/([SABCDE])\s*级\s*[（(]\s*(?:当前\s*)?(\d{1,3})\s*[)）]/i);
  const scoreMatch = compactMatch || text.match(/(?:当前|契合度|共鸣度|信赖度)\s*[：:]?\s*(\d{1,3})/);
  const claimedGrade = compactMatch?.[1]?.toUpperCase()
    || text.match(/(?:^|[；;\s])([SABCDE])\s*级(?=\s|（|\()/i)?.[1]?.toUpperCase()
    || '';
  const score = scoreMatch
    ? clampNumber(Math.trunc(Number(scoreMatch[compactMatch ? 2 : 1])), 0, 100)
    : (AFFINITY_GRADE_BOUNDS[claimedGrade]?.min ?? null);
  if (score === null) return { kind: 'not-applicable', grade: '', score: null };
  const grade = affinityGradeFromScore(score) || claimedGrade;
  if (!grade) return { kind: 'not-applicable', grade: '', score: null };
  return { kind: 'linked', grade, score };
};

const normalizeAffinityStatus = value => {
  const parsed = parseAffinityStatus(value);
  if (parsed.kind === 'unlinked') return NO_AFFINITY_STATUS;
  if (parsed.kind !== 'linked') return NON_APPLICABLE_AFFINITY;
  return `${parsed.grade} 级（${parsed.score}）`;
};

// 通用背包/装备/素材条目
const 持有条目 = z.object({
  显示名: z.string().prefault(''),
  数量: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 1), 0, 999999)).prefault(1),
  位置: z.string().prefault(''),
  描述: z.string().prefault(''),
  品质: z.string().prefault('普通'),
  类型: z.string().prefault('道具'),
  标签: z.array(z.string()).prefault([]),
  效果: z.record(z.string(), z.string()).prefault({}),
  估值: 资金值.prefault(0),
  参考估值: 资金值.optional(),
  手动估值: 布尔值.optional(),
  跨界绑定: 布尔值.optional(),
  来源世界: z.string().optional(),
  来源角色: z.string().optional(),
  共鸣角色: z.string().optional(),
  礼匣编号: z.string().optional(),
  稀有度: z.string().optional(),
  落地方式: z.string().optional(),
  技能定义: z.record(z.string(),z.unknown()).optional(),
  已装备: 布尔值.prefault(false),
  积木: z.array(z.record(z.string(),z.unknown())).optional(),
  构型布局: z.array(z.array(z.number())).optional(),
  性质: z.string().optional(),
  损坏: 布尔值.optional(),
  标星: 布尔值.prefault(false),
  来源: z.string().prefault(''),
  剧情关键: 布尔值.prefault(false),
}).prefault({});

// 纯不动产资产条目（住房/店铺/载具，支持自有与租住据点）
const 不动产资产条目 = z.object({
  显示名: z.string().prefault(''),
  所属世界: z.string().optional(),
  品质: z.string().prefault('稀有'),
  类型: z.string().prefault('住房'),
  资产分类: z.string().prefault(''),
  持有方式: z.enum(['自有', '租住']).prefault('自有'),
  房东: z.string().optional(),
  月租: 资金值.optional(),
  买断参考价: 资金值.optional(),
  格局摘要: z.string().optional(),
  周期维护费: 资金值.optional(),
  位置: z.string().prefault(''),
  状态: z.string().prefault('正常'),
  描述: z.string().prefault(''),
  估值: 资金值.prefault(0),
  估值币种: z.string().optional(),
  收益币种: z.string().prefault(''),
  周期收益: 资金值.prefault(0),
  收益周期天数: z.coerce.number().transform(v => clampNumber(Number.isFinite(Number(v)) && Number(v) >= 1 ? Math.round(Number(v)) : 7, 1, 365)).prefault(7),
  上次结算时间: z.string().prefault(''),
  上次收益结算时间: z.string().optional(),
  收益余天: z.coerce.number().transform(v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.trunc(Number(v)) : 0)).optional(),
  上次维护结算时间: z.string().optional(),
  维护余天: z.coerce.number().transform(v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.trunc(Number(v)) : 0)).optional(),
  累计收益: 资金值.prefault(0),
  欠缴余额: 资金值.optional(),
  余天: z.coerce.number().transform(v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.trunc(Number(v)) : 0)).optional(),
  标签: z.array(z.string()).prefault([]),
}).prefault({});

// 固定收支条目（房租 / 员工月薪 / 职业进账 / 委托分红 / 其他）
const 固定收支条目 = z.object({
  显示名: z.string().prefault(''),
  所属世界: z.string().optional(),
  分类: z.enum(['房租', '员工月薪', '职业进账', '委托分红', '其他']).prefault('其他'),
  方向: z.enum(['收入', '支出']).prefault('支出'),
  金额: 资金值.prefault(0),
  币种: z.string().prefault('primary'),
  周期天数: z.coerce.number().transform(v => (Number.isFinite(Number(v)) && Number(v) >= 1 ? Math.round(Number(v)) : 30)).prefault(30),
  关联对象: z.string().optional(),
  备注: z.string().optional(),
  上次结算时间: z.string().optional(),
  欠缴余额: 资金值.optional(),
  余天: z.coerce.number().transform(v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.trunc(Number(v)) : 0)).optional(),
  启用: 布尔值.prefault(true),
}).prefault({});

const 角色背包 = z.object({
  装备: z.record(z.string(), 持有条目).prefault({}),
  背包: z.record(z.string(), 持有条目).prefault({}),
  素材: z.record(z.string(), 持有条目).prefault({}),
}).prefault({});

const 能力条目 = z.object({
  说明: z.string().prefault(''),
  现实作用: z.string().prefault(''),
  使用条件: z.string().prefault(''),
  当前损耗: z.string().prefault(''),
}).prefault({});

const 剧情触发器条目 = z.object({
  类型: z.string().prefault('倒计时'),
  标题: z.string().prefault(''),
  内容: z.string().prefault(''),
  相关角色: z.string().prefault(''),
  目标时间: z.string().prefault(''),
  倒计时: z.string().prefault(''),
  状态: z.string().prefault('倒计时中'),
  挂起原因: z.string().prefault(''),
  恢复条件: z.string().prefault(''),
  怀孕阶段: z.string().prefault(''),
  预计分娩: z.string().prefault(''),
  孩子父亲: z.string().prefault(''),
  备注: z.string().prefault(''),
}).prefault({});

const 身体资料 = z.object({
  身高: z.string().prefault(''),
  体重: z.string().prefault(''),
  躯体特征: z.string().prefault(''),
  特殊印记: z.string().prefault(''),
}).prefault({});

const 外观文本字段 = z.preprocess(
  value => (typeof value === 'string' ? value : ''),
  z.string(),
).prefault('');

const 外观与衣着 = z.preprocess(
  value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {}),
  z.object({
    外貌: 外观文本字段,
    上装: 外观文本字段,
    下装: 外观文本字段,
    饰品: 外观文本字段,
    其他: 外观文本字段,
  }),
).prefault({});

const 私密档案 = z.object({
  性爱经验: z.string().prefault(''),
  持久痕迹: z.string().prefault(''),
  _总高潮次数: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 0), 0, 9999)).prefault(0),
  _本场高潮次数: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 0), 0, 99)).prefault(0),
}).prefault({});

const 性爱日志条目 = z.object({
  时间: z.string().prefault(''),
  内容: z.string().prefault(''),
  结果: z.string().prefault(''),
  高潮次数: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 0), 0, 999)).prefault(0),
}).prefault({});

const 力量受限封禁列表 = z.preprocess(value => {
  if (Array.isArray(value)) {
    return value.map(item => String(item ?? '').trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed.split(/[、,，;；\n]+/).map(s => s.trim()).filter(Boolean) : [];
  }
  return [];
}, z.array(z.string())).prefault([]);

const 力量受限 = z.preprocess(
  value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {}),
  z.object({
    状态: 可选文本值.prefault(''),
    折损等级: z.coerce.number().transform(v => clampNumber(Math.trunc(Number.isFinite(Number(v)) ? Number(v) : 0), 0, 30)).prefault(0),
    封禁技能: 力量受限封禁列表,
    原因: 可选文本值.prefault(''),
  }),
).prefault({});

const 角色状态Schema = z.object({
  显示名: z.string().prefault(''),
  代号: z.string().prefault(''),
  性别: z.string().prefault(''),
  身份标签: z.string().prefault(''),
  当前形态: 可选文本值.prefault(''),
  可用形态: 可选形态列表.prefault([]),
  多形态支持: 布尔值.prefault(false),
  突破阶: z.coerce.number().transform(v => clampNumber(Math.trunc(Number.isFinite(Number(v)) ? Number(v) : 0), 0, 10)).prefault(0),
  专属装配: 可选文本值.prefault(''),
  扩展特征: z.record(z.string(), z.preprocess(v => (v === null || v === undefined ? '' : String(v)), z.string())).prefault({}),
  阵营: z.string().prefault(''),
  战力基准: z.string().prefault(''),
  战力迁移: z.record(z.string(),z.union([z.string(),z.boolean()])).optional(),
  战力折损: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 0), 0, 31)).prefault(0),
  力量受限,
  _战斗力: z.string().prefault(''),
  羁绊契合度: z.string().transform(value => normalizeAffinityStatus(value)).prefault('不适用'),
  心里话: z.string().prefault(''),
  当前目标: z.string().prefault(''),
  年龄或外观年龄: z.union([z.number(), z.string()]).optional(),
  年龄: z.union([z.number(), z.string()]).optional(),
  外观年龄: z.union([z.number(), z.string()]).optional(),
  年龄固定: z.boolean().optional(),
  种族: z.string().optional(),
  当前在场: 布尔值.prefault(false),
    敌对: 布尔值.optional(),
    同行: 布尔值.optional(),
    队伍成员: 布尔值.optional(),
    杂兵组: z.string().optional(),
  即时状态: z.record(z.string(), z.boolean()).prefault({}),
  好感度: 关系值.prefault(0),
  _关系阶段: z.string().prefault('陌生'),
  信任度: 百分值.prefault(0),
  _信任阶段: z.string().prefault('戒备观望'),
  情欲度: 百分值.prefault(0),
  _情欲阶段: z.string().prefault('平静克制'),
  当前态度: z.string().prefault(''),
  生死状态: z.string().prefault('未知'),
  所在地点: z.string().prefault(''),
  身体资料,
  外观与衣着,
  衣着覆写: 外观与衣着,
  金钱: 资金值.prefault(0),
  多币种: z.record(z.string(), 资金值).prefault({}),
  资产: z.record(z.string(), 不动产资产条目).prefault({}),
  背包: 角色背包,
  初始装备已载入: 布尔值.prefault(false),
  私密档案,
  性爱日志: z.record(z.string(), 性爱日志条目).prefault({}),
  已知信息: z.record(z.string(), z.preprocess(v => (v === null || v === undefined ? '' : String(v)), z.string())).prefault({}),
  当前关系标签: z.record(z.string(), z.boolean()).prefault({}),
  详细版优先: z.boolean().prefault(false),
}).prefault({});

const 角色状态 = 角色状态Schema.transform(entry => {
  const affinity = normalizeAffinityStatus(entry.羁绊契合度);
  const affection = clampNumber(Number.isFinite(Number(entry.好感度)) ? Number(entry.好感度) : 0, -100, 100);
  const affectionStage = affectionStageFor(affection);
  const trust = clampNumber(Number.isFinite(Number(entry.信任度)) ? Math.round(Number(entry.信任度)) : 0, 0, 100);
  const desire = clampNumber(Number.isFinite(Number(entry.情欲度)) ? Math.round(Number(entry.情欲度)) : 0, 0, 100);
  return {
    ...entry,
    羁绊契合度: affinity,
    好感度: affection,
    _关系阶段: affectionStage.name,
    信任度: trust,
    _信任阶段: trustStageFor(trust).name,
    情欲度: desire,
    _情欲阶段: desireStageFor(desire).name,
    当前态度: normalizePlayerAttitude(entry.当前态度, attitudeForAffection(affection)),
  };
});

const resolveDefaultMoney = (reg = getRegistry()) => {
  const worldId = String(reg?.meta?.defaultWorldId ?? '').trim() || 'silver-palace';
  const world = reg?.worlds?.[worldId]
    || (Array.isArray(reg?.worldList) ? reg.worldList.find(w => w?.id === worldId) : null);
  const worldRaw = Number(world?.currency?.defaultMoney ?? world?.defaultMoney);
  if (Number.isFinite(worldRaw) && worldRaw >= 0) return clampNumber(Math.round(worldRaw), 0, KS_MAX_SAFE_MONEY);
  const raw = Number(reg?.meta?.defaultMoney);
  return Number.isFinite(raw) && raw >= 0 ? clampNumber(Math.round(raw), 0, KS_MAX_SAFE_MONEY) : 18000;
};

const resolveDefaultWorldMeta = (reg = getRegistry()) => {
  const worldId = String(reg?.meta?.defaultWorldId ?? '').trim() || 'silver-palace';
  const world = reg?.worlds?.[worldId]
    || (Array.isArray(reg?.worldList) ? reg.worldList.find(w => w?.id === worldId) : null)
    || null;
  const chapters = Array.isArray(world?.chapters) ? world.chapters : [];
  const rawDefaultChapter = world?.defaultChapter;
  const preferredChapterNum = (rawDefaultChapter !== null && rawDefaultChapter !== undefined && rawDefaultChapter !== '')
    ? Number(rawDefaultChapter)
    : NaN;
  const defaultChapter = (Number.isFinite(preferredChapterNum)
    ? chapters.find(c => Number(c?.num) === preferredChapterNum)
    : null) || chapters[0] || null;
  const locId = String(defaultChapter?.defaultLocation?.id || world?.defaultLocation?.id || 'SP-LOC-002').trim() || 'SP-LOC-002';
  const locName = String(defaultChapter?.defaultLocation?.name || world?.defaultLocation?.name || '白银城-爵区-莫格街-数探事务所').trim() || '白银城-爵区-莫格街-数探事务所';
  const defaultTime = String(defaultChapter?.defaultTime || world?.defaultTime || '菲莉亚娜3年 · 秋 09:00').trim() || '菲莉亚娜3年 · 秋 09:00';
  return {
    worldId,
    worldName: String(world?.name || '白银之城').trim() || '白银之城',
    worldVersion: String(world?.version || '白银之城 / 公测 1.0').trim() || '白银之城 / 公测 1.0',
    chapterNum: Number.isFinite(Number(defaultChapter?.num)) ? Math.max(0, Math.trunc(Number(defaultChapter.num))) : 2,
    chapterName: String(defaultChapter?.title || '第一章 · 焚尽灰姑娘').trim() || '第一章 · 焚尽灰姑娘',
    locId,
    locName,
    defaultTime,
  };
};

const resolveDefaultSpecialBalances = (reg = getRegistry()) => {
  const src = reg?.currencies?.defaultSpecialBalances;
  const out = { cross_beacon: 10 };
  if (src && typeof src === 'object' && !Array.isArray(src)) {
    for (const [key, val] of Object.entries(src)) {
      const id = String(key ?? '').trim();
      if (!id) continue;
      const num = Number(val);
      out[id] = Number.isFinite(num) ? clampNumber(Math.round(num), 0, KS_MAX_SAFE_MONEY) : 0;
    }
  }
  if (out.cross_beacon === undefined) out.cross_beacon = 10;
  return out;
};

const buildBaseSchema = (reg = getRegistry()) => {
  const worldMeta = resolveDefaultWorldMeta(reg);
  const defaultMoney = resolveDefaultMoney(reg);
  const defaultSpecialBalances = resolveDefaultSpecialBalances(reg);
  return z.object({
    元数据: z.object({
      schema版本: z.coerce.number().prefault(1),
      框架: z.string().prefault('kinder-surprise'),
      卡版本: z.string().prefault('0.7.20'),
      身份锁定: z.boolean().prefault(false),
      最后更新: z.string().prefault(''),
      跨界嘉宾配置: z.record(z.string(), z.any()).prefault({}),
      跨界结算: z.object({
        branch:z.string(),items:z.array(z.array(z.string())),roles:z.array(z.string()),paid:z.boolean(),
      }).optional(),
    }).prefault({}),
    身份: z.object({
      姓名: z.string().prefault(''),
      性别与代词: z.string().prefault('男'),
      年龄固定: z.boolean().optional(),
      年龄或外观年龄: z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Number(value) : 18, 0, 9999)).prefault(18),
      性格: z.string().prefault(''),
      种族或出身: z.string().prefault(''),
      语言口音与称呼偏好: z.string().prefault(''),
      身份来历: z.string().prefault('原作世界本地人'),
      阵营: z.string().prefault(''),
      生死状态: z.string().prefault('存活'),
      所在地点: z.string().prefault(worldMeta.locName),
      当前目标: z.string().prefault(''),
      开局设定摘要: z.string().prefault(''),
      外观与衣着,
      已知信息: z.record(z.string(), z.preprocess(v => (v === null || v === undefined ? '' : String(v)), z.string())).prefault({}),
      当前关系标签: z.record(z.string(), z.boolean()).prefault({}),
    }).prefault({}),
    世界: z.object({
      作品ID: z.string().trim().min(1).prefault(worldMeta.worldId),
      大版本: z.string().prefault(worldMeta.worldName),
      小版本: z.string().prefault(worldMeta.worldVersion),
      章节号: z.coerce.number().transform(value => (Number.isFinite(Number(value)) ? Math.max(0, Math.trunc(Number(value))) : worldMeta.chapterNum)).prefault(worldMeta.chapterNum),
      章节名: z.string().prefault(worldMeta.chapterName),
      地点: z.object({
        id: z.string().prefault(worldMeta.locId),
        显示名: z.string().prefault(worldMeta.locName),
      }).prefault({}),
      时间点: z.string().prefault(worldMeta.defaultTime),
      _纪年: z.object({ 起点:z.string(), 已过整年:z.number() }).optional(),
      模式: z.enum(['主线', '自由探索', '后日谈', '自由模式', '性爱场景']).prefault('主线'),
    }).prefault({}),
    信标记录: z.array(z.object({
      key:z.string(), label:z.string(), amount:z.number(), floor:z.number(), branch:z.string(),
      currencies:z.record(z.string(),z.number()).optional(),
    })).optional(),
    剧情状态: z.object({
      长期目标: z.string().prefault(''),
      当前事件: z.string().prefault(''),
      当前节点: z.string().prefault(''),
      下一节点: z.string().prefault(''),
      上一事件: z.string().prefault(''),
      上一节点: z.string().prefault(''),
      终止条件: z.string().prefault(''),
      章节可推进: 布尔值.prefault(false),
      章节推进依据: z.string().prefault(''),
      待处理事件: z.record(z.string(), z.union([z.boolean(), z.string()])).prefault({}),
      已完成角色事件: z.record(z.string(), 布尔值).prefault({}),
      剧情触发器: z.record(z.string(), 剧情触发器条目).prefault({}),
    }).prefault({}),
    角色状态: z.record(z.string(), 角色状态).prefault({}),
    持有: z.object({
      金钱: 资金值.prefault(defaultMoney),
      标准信用点: 信用点数值.prefault(0),
      多币种: z.record(z.string(), 资金值).prefault(defaultSpecialBalances),
      资产: z.record(z.string(), 不动产资产条目).prefault({}),
      固定收支: z.record(z.string(), 固定收支条目).optional(),
      装备: z.record(z.string(), 持有条目).prefault({}),
      背包: z.record(z.string(), 持有条目).prefault({}),
      素材: z.record(z.string(), 持有条目).prefault({}),
      // Only active player debits. This map is never exposed to the story model.
      _终端托管: z.record(z.string(), z.object({
        chatKey: z.string(),
        messageId: z.string(),
        toId: z.string(),
        toName: z.string(),
        currencyId: z.string().trim().min(1),
        amount: z.number().int().positive().max(KS_MAX_SAFE_MONEY),
        note: z.string(),
        createdAt: z.string(),
      })).optional(),
      _已结算跳时事件: z.union([z.array(z.record(z.string(), z.unknown())), z.record(z.string(), z.unknown())]).optional(),
      _收支账本: z.array(z.string()).transform(list => list.slice(-60)).prefault([]),
    }).prefault({}),
    能力: z.object({
      战术: z.record(z.string(),z.unknown()).optional(),
      技能草案: z.record(z.string(),z.unknown()).optional(),
      能力条目: z.record(z.string(), 能力条目).prefault({}),
      当前限制: z.record(z.string(), z.boolean()).prefault({}),
    }).prefault({}),
    世界线: z.object({
      原著主角处理模式: z.enum(['存在且顶替', '扮演原著主角', '存在且不顶替', '不存在']).prefault('存在且不顶替'),
      是否是原著主角: z.boolean().prefault(false),
      扮演原著主角ID: z.string().prefault(''),
      关键事件承担者: z.string().prefault('原著主角与玩家共同推进'),
      已发生世界线变化: z.record(z.string(), z.string()).prefault({}),
      排除角色ID列表: z.array(z.string()).prefault([]),
      排除后主线交接策略: z.enum(['平滑交棒', '自由蝴蝶效应']).prefault('平滑交棒'),
      无职前情洁净: z.boolean().prefault(false),
      冻结世界: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
      最近重返锚点: z.record(z.string(), z.unknown()).optional(),
      历史边界: z.record(z.string(), z.unknown()).optional(),
    }).prefault({}),
    控制: z.object({
      详细角色上限: z.coerce.number().transform(value => clampNumber(Math.round(Number.isFinite(Number(value)) ? Number(value) : 3), 1, 8)).prefault(3),
      自由模式: z.boolean().prefault(false),
      散落地点: z.record(z.string(), z.string()).prefault({}),
      自由探索模式: z.boolean().prefault(false),
      后日谈模式: z.boolean().prefault(false),
      世界书条目覆盖: z.record(z.string(), z.string()).prefault({}),
      手动固定详细角色: z.record(z.string(), z.boolean()).prefault({}),
      跨作品启用: z.boolean().prefault(true),
      恋爱偏好: z.preprocess(value => normalizeRomancePref(value), z.enum(ROMANCE_PREF_OPTIONS)).prefault('异性优先'),
    }).prefault({}),
  });
};

const finalizeState = state => {
  if (state.控制.自由模式 || state.世界.模式 === '自由模式') {
    Object.assign(state.控制, { 自由模式: true, 跨作品启用: true, 后日谈模式: false, 自由探索模式: false });
    if (state.世界.模式 !== '性爱场景') {
      state.世界.模式 = '自由模式';
    }
    Object.assign(state.剧情状态, { 章节可推进: false, 章节推进依据: '', 终止条件: '' });
  }
  const roles = state?.角色状态;
  if (roles && typeof roles === 'object' && !Array.isArray(roles)) {
    delete roles.__player__;
    const pendingEvents = state?.剧情状态?.待处理事件;
    const canParticipate = (rec, roleId = '') => !isUnavailableRole(rec, state, roleId) && rec.当前在场 === true && !rec.即时状态?.据点待命;
    Object.entries(roles).forEach(([id, record]) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return;
      const reg = getRegistry();
      const romanceFlag = isRomanceTrack(record, state, id, reg);
      const trackStage = affectionStageFor(record.好感度, { isRomance: romanceFlag });
      record._关系阶段 = trackStage.name;
      if (!record.当前态度 || isBuiltInStageAttitude(record.当前态度)) {
        record.当前态度 = normalizePlayerAttitude(trackStage.attitude, trackStage.attitude);
      }
      const link = parseAffinityStatus(record.羁绊契合度);
      KSScale.migrate(id, record, state, reg, link.kind === 'unlinked' ? 'NO_AFFINITY' : link.grade);
      // 首次会合只以现场事实为准，不随结缘、回合或好感自动增长。
      const history = record.已知信息;
      if (canParticipate(record, id) && ['旅途伏笔', '远端初联', '据点待命'].includes(history?.接触进展)) {
        history.接触进展 = '已会合';
      }
    });
    if (pendingEvents && typeof pendingEvents === 'object' && !Array.isArray(pendingEvents)) {
      Object.keys(pendingEvents).forEach(key => {
        if (key.startsWith('高潮事件::')) {
          const targetId = key.slice('高潮事件::'.length);
          const target = roles[targetId];
          if (!targetId || !canParticipate(target, targetId)) {
            delete pendingEvents[key];
          }
          return;
        }
        if (key.startsWith('角色事件::')) {
          const rest = key.slice('角色事件::'.length);
          const sep = rest.indexOf('::');
          const targetId = sep > 0 ? rest.slice(0, sep) : '';
          const eventKey = sep > 0 ? rest.slice(sep + 2) : '';
          const target = roles[targetId];
          if (
            !targetId
            || !eventKey
            || !target
            || typeof target !== 'object'
            || !canParticipate(target, targetId)
          ) {
            delete pendingEvents[key];
          }
        }
      });
    }
  }
  const identity = state?.身份;
  if (identity && typeof identity === 'object' && !Array.isArray(identity)) {
    delete identity.身体资料;
    delete identity.私密档案;
    delete identity.性爱日志;
  }
  const holding = state?.持有;
  if (holding && typeof holding === 'object' && !Array.isArray(holding)) {
    if (Object.hasOwn(holding, '固定收支')) {
      if (!holding.固定收支 || typeof holding.固定收支 !== 'object' || Array.isArray(holding.固定收支) || Object.keys(holding.固定收支).length === 0) {
        delete holding.固定收支;
      }
    }
    if (Object.hasOwn(holding, '_已结算跳时事件')) {
      const sj = holding._已结算跳时事件;
      const isEmptyArr = Array.isArray(sj) && sj.length === 0;
      const isEmptyObj = sj && typeof sj === 'object' && !Array.isArray(sj) && Object.keys(sj).length === 0;
      if (!sj || typeof sj !== 'object' || isEmptyArr || isEmptyObj) {
        delete holding._已结算跳时事件;
      }
    }
  }
  const worldline = state?.世界线;
  if (worldline && typeof worldline === 'object' && !Array.isArray(worldline)) {
    const stripNestedFrozen = entry => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
      delete entry.冻结世界;
      if (entry.世界线 && typeof entry.世界线 === 'object') delete entry.世界线.冻结世界;
      if (entry.worldline && typeof entry.worldline === 'object') delete entry.worldline.冻结世界;
      if (entry.worldlineSnapshot && typeof entry.worldlineSnapshot === 'object') delete entry.worldlineSnapshot.冻结世界;
    };
    if (worldline.冻结世界 && typeof worldline.冻结世界 === 'object' && !Array.isArray(worldline.冻结世界)) {
      const keys = Object.keys(worldline.冻结世界);
      if (keys.length === 0) {
        delete worldline.冻结世界;
      } else {
        keys.forEach(k => stripNestedFrozen(worldline.冻结世界[k]));
      }
    } else if (Object.hasOwn(worldline, '冻结世界')) {
      delete worldline.冻结世界;
    }
    if (worldline.最近重返锚点 && typeof worldline.最近重返锚点 === 'object' && !Array.isArray(worldline.最近重返锚点)) {
      if (Object.keys(worldline.最近重返锚点).length === 0) delete worldline.最近重返锚点;
    } else if (Object.hasOwn(worldline, '最近重返锚点')) {
      delete worldline.最近重返锚点;
    }
    if (worldline.历史边界 && typeof worldline.历史边界 === 'object' && !Array.isArray(worldline.历史边界)) {
      if (Object.keys(worldline.历史边界).length === 0) delete worldline.历史边界;
    } else if (Object.hasOwn(worldline, '历史边界')) {
      delete worldline.历史边界;
    }
  }
  return state;
};

const createMvuSchema = (reg = getRegistry()) => z.preprocess(
  value => (!value || typeof value !== 'object' || Array.isArray(value) ? {} : value),
  buildBaseSchema(reg),
).transform(finalizeState);

const initialRegistry = getRegistry();
const initialHadAuthoritative = hasAuthoritativeRegistry(initialRegistry);

let activeSchema = createMvuSchema(initialRegistry);
let domReadyFired = false;
let registryRefreshApplied = initialHadAuthoritative;
let registerLoaderPromise = null;
let lastRegisteredSchema = null;

const publishGlobalSchema = schema => {
  if (typeof globalThis !== 'undefined' && globalThis) {
    globalThis.__KS_ZOD_SCHEMA__ = schema;
  }
};

publishGlobalSchema(activeSchema);

const getSyncRegisterMvuSchema = () => {
  if (typeof registerMvuSchema === 'function') return registerMvuSchema;
  if (typeof globalThis !== 'undefined' && typeof globalThis.registerMvuSchema === 'function') {
    return globalThis.registerMvuSchema;
  }
  if (HOST && typeof HOST.__KS_REGISTER_MVU_SCHEMA__ === 'function') {
    return HOST.__KS_REGISTER_MVU_SCHEMA__;
  }
  return null;
};

const waitForMvu = async (timeout = 60000) => {
  const started = Date.now();
  while (!disposed && Date.now() - started < timeout) {
    const host = resolveHostRef();
    const hasRegisterFn = typeof registerVariableSchema === 'function'
      || (typeof globalThis !== 'undefined' && typeof globalThis.registerVariableSchema === 'function')
      || (host && typeof host.registerVariableSchema === 'function');
    if (host && host.Mvu && hasRegisterFn) return host.Mvu;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  if (disposed) return null;
  throw new Error('MVU initialization timeout');
};

const fetchWithTimeout = async (url, timeoutMs = 10000) => {
  if (typeof AbortController !== 'function') {
    return fetch(url, { cache: 'force-cache' });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'force-cache', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const loadRegisterMvuSchemaFromMirrors = async () => {
  const errors = [];
  for (const source of MVU_ZOD_SOURCES) {
    if (disposed) return null;
    try {
      const response = await fetchWithTimeout(source, 10000);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const origin = new URL(source).origin;
      const text = (await response.text()).replaceAll('https://testingcf.jsdelivr.net', origin);
      const blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      try {
        const mod = await import(blobUrl);
        if (mod && typeof mod.registerMvuSchema === 'function') {
          return mod.registerMvuSchema;
        }
        throw new Error('registerMvuSchema missing');
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    } catch (error) {
      errors.push(`${source}: ${String(error)}`);
    }
  }
  throw new Error(`MVU Zod load failed: ${errors.join(' | ')}`);
};

const ensureRegisterMvuSchemaAsync = () => {
  if (disposed) return Promise.resolve(null);
  const syncFn = getSyncRegisterMvuSchema();
  if (syncFn) return Promise.resolve(syncFn);
  if (registerLoaderPromise) return registerLoaderPromise;
  if (
    typeof fetch !== 'function'
    || typeof Blob !== 'function'
    || typeof URL !== 'function'
    || typeof URL.createObjectURL !== 'function'
  ) {
    return Promise.resolve(null);
  }
  registerLoaderPromise = (async () => {
    const mvu = await waitForMvu(60000);
    if (disposed || !mvu) return null;
    const fn = await loadRegisterMvuSchemaFromMirrors();
    if (disposed || typeof fn !== 'function') return null;
    if (HOST && typeof HOST === 'object') {
      HOST.__KS_REGISTER_MVU_SCHEMA__ = fn;
    }
    return fn;
  })().catch(error => {
    registerLoaderPromise = null;
    if (!disposed && typeof console !== 'undefined' && console && typeof console.error === 'function') {
      console.error('[KS_Zod] registerMvuSchema load failed:', error);
    }
    return null;
  });
  return registerLoaderPromise;
};

const registerActiveSchema = () => {
  if (disposed) return;
  const schemaToRegister = activeSchema;
  const syncFn = getSyncRegisterMvuSchema();
  if (syncFn) {
    try {
      syncFn(schemaToRegister);
      lastRegisteredSchema = schemaToRegister;
      return;
    } catch (error) {
      if (HOST && HOST.__KS_REGISTER_MVU_SCHEMA__ === syncFn) {
        try {
          delete HOST.__KS_REGISTER_MVU_SCHEMA__;
        } catch {
          HOST.__KS_REGISTER_MVU_SCHEMA__ = undefined;
        }
      } else {
        throw error;
      }
    }
  }
  ensureRegisterMvuSchemaAsync().then(loadedFn => {
    if (disposed || typeof loadedFn !== 'function') return;
    if (lastRegisteredSchema !== activeSchema) {
      try {
        const res = loadedFn(activeSchema);
        lastRegisteredSchema = activeSchema;
        if (res && typeof res.catch === 'function') {
          res.catch(err => {
            if (!disposed && typeof console !== 'undefined' && console && typeof console.warn === 'function') {
              console.warn('[KinderSurprise Zod] async schema registration failed:', err);
            }
          });
        }
      } catch (err) {
        if (typeof console !== 'undefined' && console && typeof console.warn === 'function') {
          console.warn('[KinderSurprise Zod] async schema registration failed:', err);
        }
      }
    }
  });
};

const refreshSchemaOnRegistryReady = incomingReg => {
  if (disposed || registryRefreshApplied) return;
  const reg = hasAuthoritativeRegistry(incomingReg) ? incomingReg : getRegistry();
  if (!hasAuthoritativeRegistry(reg)) return;
  registryRefreshApplied = true;
  activeSchema = createMvuSchema(reg);
  publishGlobalSchema(activeSchema);
  if (domReadyFired) {
    registerActiveSchema();
  }
};

refreshSchemaOnRegistryReady.__ksZodListener = true;

const cleanup = () => {
  if (disposed) return;
  disposed = true;
  registerLoaderPromise = null;
  if (HOST && typeof HOST === 'object') {
    if (Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
      HOST.__KS_REGISTRY_LISTENERS__ = HOST.__KS_REGISTRY_LISTENERS__.filter(
        fn => fn !== refreshSchemaOnRegistryReady && !(fn && fn.__ksZodListener === true),
      );
    }
    if (HOST.__KS_ZOD_CLEANUP__ === cleanup) {
      try {
        delete HOST.__KS_ZOD_CLEANUP__;
      } catch {
        HOST.__KS_ZOD_CLEANUP__ = undefined;
      }
    }
  }
};

if (HOST && typeof HOST === 'object') {
  HOST.__KS_ZOD_CLEANUP__ = cleanup;
}

if (!initialHadAuthoritative && HOST && typeof HOST === 'object') {
  if (!Array.isArray(HOST.__KS_REGISTRY_LISTENERS__)) {
    HOST.__KS_REGISTRY_LISTENERS__ = [];
  } else {
    HOST.__KS_REGISTRY_LISTENERS__ = HOST.__KS_REGISTRY_LISTENERS__.filter(
      fn => !(fn && fn.__ksZodListener === true),
    );
  }
  HOST.__KS_REGISTRY_LISTENERS__.push(refreshSchemaOnRegistryReady);
}

const bootZodSchema = () => {
  if (disposed) return;
  domReadyFired = true;
  if (!registryRefreshApplied && hasAuthoritativeRegistry(getRegistry())) {
    registryRefreshApplied = true;
    activeSchema = createMvuSchema(getRegistry());
    publishGlobalSchema(activeSchema);
  }
  registerActiveSchema();
};

if (typeof $ === 'function') {
  $(bootZodSchema);
} else {
  bootZodSchema();
}

})();
