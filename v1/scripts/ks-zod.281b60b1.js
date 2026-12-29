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
      info.跟随档案 = !raw || spec?.legacy?.includes(raw) || raw === 'Lv.' + spec?.level;
    } else if (spec && info.等待校准) {
      info.跟随档案 = !info.原值 || spec.legacy?.includes(info.原值);
      info.等待校准 = false;
    }
    const n = info.跟随档案 && spec ? role(id,rec,state,reg) : level(raw);
    rec.战力基准 = info.上次 = label(n);
    const offset = ({A:1,B:2,C:3,D:4,E:5,NO_AFFINITY:6})[grade] || 0;
    rec._战斗力 = label(Math.max(0,n - offset - (rec.战力折损 || 0)));
  }
  // 存档参与资格与秘典学习名单共用既有状态判断，旧同行标志不能盖过失效状态。
  function isUnavailableRole(record) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return true;
    const unavailable = /死亡|已死|已故|阵亡|消亡|消逝|沉睡|昏迷|封印|囚禁|附身控制|失联|失踪|下落不明/;
    return unavailable.test(String(record.生死状态 || ''))
      || Object.entries(record.即时状态 || {}).some(([key, value]) => value === true && unavailable.test(key));
  }
  return {level,clamp,caption,label,role,migrate,equipment,isUnavailableRole};
})();

const KS_SCHEMA_VERSION = '0.5.18';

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
    defaultMoney: 1500,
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

const 关系值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Number(value) : 0, -100, 100));
const 百分值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, 100));
const 资金值 = z.coerce.number().transform(value => clampNumber(Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0, 0, 999999999));
const 信用点数值 = z.coerce.number().transform(value => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const clamped = clampNumber(num, 0, 999999999);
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

const isUnavailableRole = KSScale.isUnavailableRole;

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

const affectionStageFor = value => {
  const stages = getAffectionStages();
  const score = clampNumber(Number.isFinite(Number(value)) ? Number(value) : 0, -100, 100);
  return stages.findLast(stage => score >= stage.min) ?? stages[Math.min(5, stages.length - 1)] ?? AFFECTION_STAGES[5];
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

const attitudeForAffection = value => normalizePlayerAttitude(affectionStageFor(value).attitude);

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

// 纯不动产资产条目（住房/店铺/载具）
const 不动产资产条目 = z.object({
  显示名: z.string().prefault(''),
  品质: z.string().prefault('稀有'),
  类型: z.string().prefault('住房'),
  资产分类: z.string().prefault(''),
  位置: z.string().prefault(''),
  状态: z.string().prefault('正常'),
  描述: z.string().prefault(''),
  估值: 资金值.prefault(0),
  估值币种: z.string().optional(),
  收益币种: z.string().prefault(''),
  周期收益: 资金值.prefault(0),
  收益周期天数: z.coerce.number().transform(v => clampNumber(Number.isFinite(Number(v)) && Number(v) >= 1 ? Math.round(Number(v)) : 7, 1, 365)).prefault(7),
  上次结算时间: z.string().prefault(''),
  累计收益: 资金值.prefault(0),
  标签: z.array(z.string()).prefault([]),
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
}).prefault({});

const 性爱日志条目 = z.object({
  时间: z.string().prefault(''),
  内容: z.string().prefault(''),
  结果: z.string().prefault(''),
  高潮次数: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : 0), 0, 999)).prefault(0),
}).prefault({});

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
  const raw = Number(reg?.meta?.defaultMoney);
  return Number.isFinite(raw) && raw >= 0 ? clampNumber(Math.round(raw), 0, 999999999) : 1500;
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
    chapterNum: Number.isFinite(Number(defaultChapter?.num)) ? clampNumber(Math.trunc(Number(defaultChapter.num)), 0, 999) : 2,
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
      out[id] = Number.isFinite(num) ? clampNumber(Math.round(num), 0, 999999999) : 0;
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
      卡版本: z.string().prefault('0.5.18'),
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
      章节号: z.coerce.number().transform(value => clampNumber(Math.trunc(Number.isFinite(Number(value)) ? Number(value) : worldMeta.chapterNum), 0, 999)).prefault(worldMeta.chapterNum),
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
        amount: z.number().int().positive().max(999999999),
        note: z.string(),
        createdAt: z.string(),
      })).optional(),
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
    const canParticipate = rec => !isUnavailableRole(rec) && rec.当前在场 === true && !rec.即时状态?.据点待命;
    Object.entries(roles).forEach(([id, record]) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return;
      const link = parseAffinityStatus(record.羁绊契合度);
      KSScale.migrate(id, record, state, getRegistry(), link.kind === 'unlinked' ? 'NO_AFFINITY' : link.grade);
      // 首次会合只以现场事实为准，不随结缘、回合或好感自动增长。
      const history = record.已知信息;
      if (canParticipate(record) && ['旅途伏笔', '远端初联', '据点待命'].includes(history?.接触进展)) {
        history.接触进展 = '已会合';
      }
    });
    if (pendingEvents && typeof pendingEvents === 'object' && !Array.isArray(pendingEvents)) {
      Object.keys(pendingEvents).forEach(key => {
        if (key.startsWith('高潮事件::')) {
          const targetId = key.slice('高潮事件::'.length);
          const target = roles[targetId];
          if (!targetId || !canParticipate(target)) {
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
            || !canParticipate(target)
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
