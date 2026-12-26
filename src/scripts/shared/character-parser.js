// KinderSurprise 世界书标准人物格式 v1 解析器
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

export const KS_CHAR_ID_PATTERN = /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/;

const _ksCharDirectorMetaKeywordsSource = [
  '未到.{0,14}(?:幕|章|揭晓|真相)',
  '高幕',
  '真相揭晓',
  '仅写',
  '不提前',
  '严禁(?:提前|在|称|编造|杜撰|混淆|写成|自行|虚构|直出|误写|直破|凭空|剧透)',
  '切勿(?:提前|写成|误写成|编造|擅自|剧透)',
  '不可(?:提前|擅自|自行)',
  '不得(?:提前|擅自|编造)',
  '暂缺(?:完整|公测|1\\.0|国服|实机)',
  '严格(?:收于|锁至|止步|保密|留于|按阶段|隔离|限定)',
  '(?:详)?见(?:下方)?阶段差异',
  '阶段差异',
  '随(?:剧情|旅途)?阶段解锁',
  '写作提示',
  '导演注?',
  '叙事提示',
  'AI\\s*注',
  '模型注',
  '防剧透',
  '剧透锁',
  '未解锁前',
  '前期(?:切勿|严禁|公开身份)',
  '中文跑团禁止',
  '官方(?:英文|主线)?\\s*PV',
  '官方尚未公布',
  '单向伏笔',
  '保持克制留白',
  '里身份仅在',
  '战力(?:跃升至|升至|降至|等级|基准|评级)',
  '第\\d+[~～\\-—]?\\d*章(?:末|后|前|起|初|地球篇|静默期|尚为襁褓)',
  '实则暗藏肉眼不可见的',
  '待(?:官方|后续章节|实机|版本实装|实况)(?:补充|补全|揭晓|复核)',
  '标\\s*`?uncertain`?',
].join('|');

const _ksCharDirectorMetaInnerRe = new RegExp(`(?:^\\*{0,2}\\s*注[：:]|${_ksCharDirectorMetaKeywordsSource})`, 'iu');

export const KS_DIRECTOR_META_PAREN_RE = new RegExp(
  `[（(](?:\\*{0,2}\\s*注[：:]|[^（）()\\n]*(?:${_ksCharDirectorMetaKeywordsSource}))[^（）()\\n]*[）)]`,
  'iu',
);

export function hasDirectorMetaParen(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('(') < 0)) return false;
  if (KS_DIRECTOR_META_PAREN_RE.test(s)) return true;
  // Single-pass O(N) paren-stack scanner (handles balanced nested parens with zero quadratic backtracking)
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      if (depth === 0) start = i;
      depth += 1;
    } else if ((ch === '）' || ch === ')') && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const inner = s.slice(start + 1, i);
        if (_ksCharDirectorMetaInnerRe.test(inner)) return true;
        start = -1;
      }
    }
  }
  return false;
}

function _ksCharStripDirectorMetaParens(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('(') < 0)) return s;
  let out = '';
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      if (depth === 0) start = i;
      depth += 1;
    } else if ((ch === '）' || ch === ')') && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const whole = s.slice(start, i + 1);
        const inner = s.slice(start + 1, i);
        if (!_ksCharDirectorMetaInnerRe.test(inner)) {
          out += whole;
        }
        start = -1;
      }
    } else if (depth === 0) {
      out += ch;
    }
  }
  if (depth > 0 && start >= 0) {
    const tail = s.slice(start);
    if (!_ksCharDirectorMetaInnerRe.test(tail.slice(1))) {
      out += tail;
    }
  }
  return out;
}

function _ksCharNormalizeProfilePunctuation(text) {
  let s = _ksCharSafeText(text);
  if (!s) return '';
  s = s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*([。；;，,、！？!?])/g, '$1')
    .replace(/。+[；;]+/g, '；')
    .replace(/([！？!?])[；;]+/g, '$1 ')
    .replace(/[；;]+。+/g, '。')
    .replace(/[；;]{2,}/g, '；')
    .replace(/[，,、]+[；;]+/g, '；')
    .replace(/[；;]+[，,、]+/g, '；')
    .replace(/[，,、]+。/g, '。')
    .replace(/。{2,}/g, '。')
    .replace(/[，,、]{2,}/g, '，')
    .replace(/([（(])[；;，,、\s]+/g, '$1')
    .replace(/[；;，,、\s]+([）)])/g, '$1')
    .replace(/[（(]\s*[）)]/g, '')
    .replace(/^[\s；;，,、]+/, '')
    .replace(/[\s；;，,、]+$/, '')
    .trim();
  if (/^[。；;，,、.!?\-\s]+$/.test(s)) return '';
  return s;
}

export function sanitizePlayerFacingProfileText(text) {
  const raw = _ksCharSafeText(text).trim();
  if (!raw) return '';
  const noMeta = _ksCharStripDirectorMetaParens(raw);
  return _ksCharNormalizeProfilePunctuation(noMeta);
}

export function joinCleanProfileClauses(items) {
  const cleaned = [];
  for (const item of items || []) {
    const c = sanitizePlayerFacingProfileText(item)
      .replace(/[。；;，,、\s]+$/u, '')
      .trim();
    if (!c || _ksCharIsEmptyPlaceholder(c)) continue;
    if (cleaned.length > 0 && cleaned[cleaned.length - 1] === c) continue;
    cleaned.push(c);
  }
  if (!cleaned.length) return '';
  return _ksCharNormalizeProfilePunctuation(cleaned.join('；'));
}

const _ksCharStandardBasicKeys = new Set([
  '本名',
  '代号',
  '性别',
  '出身地',
  '生日',
  '种族',
  '身高',
  '年龄',
  '阵营',
  '身份定位',
  '战力等级',
]);

const _ksCharBasicKeyAliases = Object.freeze({
  姓名: '本名',
  年龄或外观年龄: '年龄',
  战力: '战力等级',
  战力基准: '战力等级',
});

const _ksCharStandardListSections = new Set([
  '外貌',
  '服装',
  '武器',
  '工具',
  '物品',
  '伙伴',
  '特点',
  '能力',
  '喜欢',
  '讨厌',
  '经历',
  '秘密',
  '语言示例',
  '备注',
]);

const _ksCharKnownTopHeadings = new Set([
  '元信息',
  '基本信息',
  '人际关系',
  '阶段差异',
  '阶段差异表',
  '初始装备与背包',
  ..._ksCharStandardListSections,
]);

function _ksCharSafeText(value) {
  return value === null || value === undefined ? '' : String(value);
}

function _ksCharNormalizeNewlines(text) {
  return _ksCharSafeText(text).replace(/\r\n?/g, '\n');
}

function _ksCharIndentOf(line) {
  const match = _ksCharSafeText(line).match(/^([ \t]*)/);
  if (!match) return 0;
  return match[1].replace(/\t/g, '  ').length;
}

function _ksCharUnquoteYaml(raw) {
  const s = _ksCharSafeText(raw).trim();
  if (!s) return '';
  if ((s.startsWith("'") && s.endsWith("'") && s.length >= 2)
    || (s.startsWith('"') && s.endsWith('"') && s.length >= 2)) {
    return s.slice(1, -1).replace(/''/g, "'").replace(/\\"/g, '"').trim();
  }
  return s;
}

function _ksCharStripNoteParen(label) {
  return _ksCharSafeText(label)
    .trim()
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .trim();
}

function _ksCharParseBool(raw, fallback = false) {
  if (typeof raw === 'boolean') return raw;
  const s = _ksCharUnquoteYaml(raw).toLowerCase();
  if (!s) return fallback;
  if (s === 'true' || s === '1' || s === 'yes' || s === '是' || s === '开启') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === '否' || s === '关闭') return false;
  return fallback;
}

function _ksCharNormalizeMoney(raw, fallback = 0) {
  const cleaned = _ksCharUnquoteYaml(raw).replace(/[,_\s]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(999999999, Math.trunc(n)));
}

function _ksCharSplitListValue(raw) {
  const s = _ksCharUnquoteYaml(raw);
  if (!s || s === '[]') return [];
  const inner = s.startsWith('[') && s.endsWith(']') ? s.slice(1, -1) : s;
  const parts = inner
    .split(/[、,，|]/)
    .map(item => _ksCharUnquoteYaml(item))
    .filter(Boolean);
  return [...new Set(parts)];
}

function _ksCharIsEmptyPlaceholder(text) {
  const s = _ksCharSafeText(text).trim();
  if (!s) return true;
  return /^(?:""|''|“”|无|暂无|没有|未记录|无。|暂无。|none|null|n\/a|-|—)$/i.test(s);
}

function _ksCharParseInlineFlowMap(raw) {
  const s = _ksCharSafeText(raw).trim();
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  const inner = s.slice(1, -1).trim();
  const map = {};
  if (!inner) return map;
  const entries = [];
  let cur = '';
  let quote = '';
  let bracketDepth = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === quote && inner[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '[' || ch === '{') bracketDepth += 1;
    else if (ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
    if ((ch === ',' || ch === '，') && bracketDepth === 0) {
      entries.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) entries.push(cur.trim());
  for (const part of entries) {
    const colonIdx = part.search(/[:：]/);
    if (colonIdx <= 0) continue;
    const k = _ksCharUnquoteYaml(part.slice(0, colonIdx));
    const v = part.slice(colonIdx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

function _ksCharExtractStageDiff(text) {
  const normalized = _ksCharNormalizeNewlines(text);
  const lines = normalized.split('\n');
  const kept = [];
  const stageChunks = [];
  let skipping = false;
  let stageIndent = 0;
  let stageHeadingLevel = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = _ksCharIndentOf(line);

    if (!skipping) {
      const mdStage = line.match(/^([ \t]*)(#{1,6})\s*阶段差异(?:表)?(?:[：:]\s*(.*))?$/);
      const plainStage = line.match(/^([ \t]*)阶段差异(?:表)?(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/);
      if (mdStage) {
        skipping = true;
        stageIndent = _ksCharIndentOf(mdStage[1]);
        stageHeadingLevel = mdStage[2].length;
        if (mdStage[3]?.trim()) stageChunks.push(mdStage[3].trim());
        continue;
      }
      if (plainStage) {
        skipping = true;
        stageIndent = _ksCharIndentOf(plainStage[1]);
        stageHeadingLevel = 0;
        if (plainStage[2]?.trim()) stageChunks.push(plainStage[2].trim());
        continue;
      }
      kept.push(line);
      continue;
    }

    if (/^<\/[A-Za-z0-9_\u4e00-\u9fa5-]+>$/.test(trimmed)) {
      skipping = false;
      kept.push(line);
      continue;
    }

    if (trimmed) {
      const mdHeading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (mdHeading) {
        if (stageHeadingLevel === 0 || mdHeading[1].length <= stageHeadingLevel) {
          skipping = false;
          kept.push(line);
          continue;
        }
      }

      const isBullet = /^[-*•]\s*/.test(trimmed);
      if (!isBullet && indent <= stageIndent) {
        const headerMatch = trimmed.match(/^([^:：\n]{1,36})[：:][ \t]*(.*)$/);
        if (headerMatch) {
          const cleanHead = _ksCharStripNoteParen(headerMatch[1]);
          const tail = headerMatch[2].trim();
          const looksLikeTopSection = _ksCharKnownTopHeadings.has(cleanHead)
            || (!tail || tail === '{}' || tail === '[]' || tail === '|' || tail === '>');
          if (looksLikeTopSection) {
            skipping = false;
            kept.push(line);
            continue;
          }
        }
      }
    }

    stageChunks.push(line);
  }

  return {
    stripped: kept.join('\n'),
    stageDiff: stageChunks.join('\n').trim(),
  };
}

export function stripStageDiffSection(text) {
  return _ksCharExtractStageDiff(text).stripped;
}

function _ksCharStripXmlWrapper(raw) {
  const normalized = _ksCharNormalizeNewlines(raw).trim();
  let wrapperKind = null;
  const openMatch = normalized.match(/^<(角色档案_详|角色档案_略)(?:\s+[^>]*)?>\s*\n?/);
  let body = normalized;
  if (openMatch) {
    wrapperKind = openMatch[1] === '角色档案_略' ? 'brief' : 'detail';
    body = body.slice(openMatch[0].length);
    const closeRe = new RegExp(`\\s*<\\/${openMatch[1]}>\\s*$`);
    body = body.replace(closeRe, '');
  } else {
    const anyNonCharTag = normalized.match(/^<(章节|地点|连线|规则|资源)(?:\s+[^>]*)?>/);
    if (anyNonCharTag) {
      wrapperKind = 'non-character';
    }
  }
  return { wrapperKind, body };
}

function _ksCharExtractMetaBlock(body) {
  const lines = body.split('\n');
  const rawMeta = {};
  const bodyWithoutMeta = [];
  let inMeta = false;
  let metaIndent = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = _ksCharIndentOf(line);

    if (!inMeta) {
      const m = line.match(/^([ \t]*)元信息[：:][ \t]*$/);
      if (m) {
        inMeta = true;
        metaIndent = _ksCharIndentOf(m[1]);
        continue;
      }
      bodyWithoutMeta.push(line);
      continue;
    }

    if (!trimmed) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }
    if (trimmed.startsWith('#')) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }
    if (indent <= metaIndent && !/^[-*]\s+/.test(trimmed)) {
      inMeta = false;
      bodyWithoutMeta.push(line);
      continue;
    }

    const kv = trimmed.replace(/^[-*]\s+/, '').match(/^([^:：]+)[：:][ \t]*(.*)$/);
    if (kv) {
      const k = _ksCharStripNoteParen(kv[1]);
      rawMeta[k] = _ksCharUnquoteYaml(kv[2]);
    }
  }

  return { rawMeta, bodyWithoutMeta: bodyWithoutMeta.join('\n') };
}

function _ksCharExtractLoadoutYamlBlock(body) {
  const fenced = body.match(/(?:^|\n)#{1,6}\s*初始装备与背包[^\n]*\n[\s\S]*?```(?:ya?ml)?\s*\n([\s\S]*?)```/i);
  if (fenced) {
    return {
      yaml: fenced[1],
      bodyWithoutLoadout: body.replace(fenced[0], '\n'),
    };
  }

  const lines = body.split('\n');
  const startIdx = lines.findIndex(line => /^[ \t]*(?:#{1,6}\s*)?初始装备与背包(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/.test(line));
  if (startIdx < 0) return { yaml: '', bodyWithoutLoadout: body };

  const startMatch = lines[startIdx].match(/^([ \t]*)(?:#{1,6}\s*)?初始装备与背包(?:[（(][^）)]*[）)])?[：:][ \t]*(.*)$/);
  const headerIndent = _ksCharIndentOf(startMatch?.[1] || '');
  const inlineTail = (startMatch?.[2] || '').trim();
  if (inlineTail === '{}') {
    return { yaml: '', bodyWithoutLoadout: body };
  }

  let endIdx = lines.length;
  const blockLines = [];
  for (let i = startIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      blockLines.push(line);
      continue;
    }
    const indent = _ksCharIndentOf(line);
    if (indent <= headerIndent) {
      endIdx = i;
      break;
    }
    blockLines.push(line);
  }

  const nonEmptyIndents = blockLines
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => _ksCharIndentOf(l));
  const minIndent = nonEmptyIndents.length ? Math.min(...nonEmptyIndents) : 0;
  const yaml = blockLines
    .map(l => {
      const expanded = l.replace(/\t/g, '  ');
      return expanded.length >= minIndent ? expanded.slice(minIndent) : expanded;
    })
    .join('\n')
    .trim();

  const remaining = [...lines.slice(0, startIdx), ...lines.slice(endIdx)].join('\n');
  return { yaml, bodyWithoutLoadout: remaining };
}

function _ksCharCreateHeldItem(name, bucket, overrides = {}) {
  const isEquip = bucket === '装备';
  const isMat = bucket === '素材';
  return {
    显示名: _ksCharSafeText(overrides.显示名 || name).trim(),
    数量: Math.max(1, Math.trunc(Number(overrides.数量 ?? 1) || 1)),
    位置: _ksCharSafeText(overrides.位置 ?? '').trim(),
    描述: _ksCharSafeText(overrides.描述 ?? '').trim(),
    品质: _ksCharSafeText(overrides.品质 || (isEquip ? '精良' : '普通')).trim(),
    类型: _ksCharSafeText(overrides.类型 || (isEquip ? '装备' : isMat ? '素材' : '道具')).trim(),
    标签: Array.isArray(overrides.标签) ? overrides.标签.slice() : [],
    效果: overrides.效果 && typeof overrides.效果 === 'object' ? { ...overrides.效果 } : {},
    估值: _ksCharNormalizeMoney(overrides.估值 ?? 0, 0),
    已装备: typeof overrides.已装备 === 'boolean' ? overrides.已装备 : isEquip,
    标星: Boolean(overrides.标星),
    来源: _ksCharSafeText(overrides.来源 || '初始携带').trim(),
    剧情关键: Boolean(overrides.剧情关键),
  };
}

function _ksCharApplyItemProperty(item, key, valRaw) {
  if (!item || !key) return;
  if (key === '标签') {
    item.标签 = _ksCharSplitListValue(valRaw);
  } else if (key === '数量') {
    const qty = Number(_ksCharUnquoteYaml(valRaw));
    item.数量 = Number.isFinite(qty) && qty >= 1 ? Math.trunc(qty) : 1;
  } else if (key === '估值') {
    item.估值 = _ksCharNormalizeMoney(valRaw, 0);
  } else if (key === '已装备' || key === '标星' || key === '剧情关键') {
    item[key] = _ksCharParseBool(valRaw, item[key]);
  } else if (key === '效果') {
    const flow = _ksCharParseInlineFlowMap(valRaw);
    if (flow) {
      for (const [ek, ev] of Object.entries(flow)) {
        item.效果[ek] = _ksCharUnquoteYaml(ev);
      }
    }
  } else {
    item[key] = _ksCharUnquoteYaml(valRaw);
  }
}

function _ksCharParseLoadoutYaml(yamlText) {
  if (!yamlText || !yamlText.trim()) return null;
  const out = {
    source: 'yaml',
    装备: {},
    背包: {},
    素材: {},
  };
  let hasMoney = false;
  let hasCurrencies = false;
  const currencies = {};

  const lines = yamlText.split('\n');
  let topSection = '';
  let sectionIndent = -1;
  let currentItem = null;
  let itemIndent = -1;
  let currentSubKey = '';
  let subIndent = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = _ksCharIndentOf(rawLine);

    if (currentSubKey === '标签' && indent > subIndent && /^[-*]\s+/.test(trimmed) && currentItem) {
      const tag = _ksCharUnquoteYaml(trimmed.replace(/^[-*]\s+/, ''));
      if (tag && !currentItem.标签.includes(tag)) currentItem.标签.push(tag);
      continue;
    }

    const colonIdx = trimmed.search(/[:：]/);
    if (colonIdx <= 0) continue;
    const key = _ksCharUnquoteYaml(trimmed.slice(0, colonIdx).replace(/^[-*]\s+/, ''));
    const valRaw = trimmed.slice(colonIdx + 1).trim();
    if (!key) continue;

    if (indent === 0) {
      currentItem = null;
      itemIndent = -1;
      currentSubKey = '';
      subIndent = -1;
      sectionIndent = 0;

      if (key === '金钱') {
        out.金钱 = _ksCharNormalizeMoney(valRaw, 0);
        hasMoney = true;
        topSection = '';
      } else if (key === '多币种' || key === '特殊货币' || key === '硬通货') {
        const flow = _ksCharParseInlineFlowMap(valRaw);
        if (flow) {
          for (const [ck, cv] of Object.entries(flow)) {
            currencies[ck] = _ksCharNormalizeMoney(cv, 0);
            hasCurrencies = true;
          }
          topSection = '';
        } else {
          topSection = valRaw === '{}' ? '' : '多币种';
        }
      } else if (key === '装备' || key === '背包' || key === '素材') {
        topSection = valRaw === '{}' ? '' : key;
      } else {
        topSection = '';
      }
      continue;
    }

    if (topSection === '多币种' && indent > sectionIndent) {
      currencies[key] = _ksCharNormalizeMoney(valRaw, 0);
      hasCurrencies = true;
      continue;
    }

    if (topSection === '装备' || topSection === '背包' || topSection === '素材') {
      if (itemIndent < 0 || indent <= itemIndent) {
        itemIndent = indent;
        currentSubKey = '';
        subIndent = -1;
        currentItem = _ksCharCreateHeldItem(key, topSection);
        const flow = _ksCharParseInlineFlowMap(valRaw);
        if (flow) {
          for (const [pk, pv] of Object.entries(flow)) {
            _ksCharApplyItemProperty(currentItem, pk, pv);
          }
        } else if (valRaw && valRaw !== '{}') {
          currentItem.描述 = _ksCharUnquoteYaml(valRaw);
        }
        out[topSection][key] = currentItem;
        continue;
      }

      if (currentItem && currentSubKey === '效果' && indent > subIndent) {
        currentItem.效果[key] = _ksCharUnquoteYaml(valRaw);
        continue;
      }

      if (currentItem && indent > itemIndent) {
        if (key === '效果') {
          const flow = _ksCharParseInlineFlowMap(valRaw);
          if (flow) {
            for (const [ek, ev] of Object.entries(flow)) {
              currentItem.效果[ek] = _ksCharUnquoteYaml(ev);
            }
            currentSubKey = '';
            subIndent = -1;
          } else {
            currentSubKey = valRaw === '{}' ? '' : '效果';
            subIndent = indent;
          }
          continue;
        }
        if (key === '标签' && !valRaw) {
          currentSubKey = '标签';
          subIndent = indent;
          continue;
        }
        currentSubKey = '';
        subIndent = -1;
        _ksCharApplyItemProperty(currentItem, key, valRaw);
      }
    }
  }

  for (const bucketKey of ['装备', '背包', '素材']) {
    for (const item of Object.values(out[bucketKey])) {
      if (item && typeof item === 'object') {
        item.描述 = sanitizePlayerFacingProfileText(item.描述);
        if (item.位置) item.位置 = sanitizePlayerFacingProfileText(item.位置);
      }
    }
  }

  if (hasCurrencies) out.多币种 = currencies;

  const hasData = hasMoney
    || hasCurrencies
    || Object.keys(out.装备).length > 0
    || Object.keys(out.背包).length > 0
    || Object.keys(out.素材).length > 0;
  return hasData ? out : null;
}

function _ksCharParseNaturalLoadout(sections) {
  const 装备 = {};
  const 背包 = {};
  const 素材 = {};

  function addUniqueItem(bucketObj, rawBullet, bucketName, itemType, quality, equipped, tag) {
    const clean = sanitizePlayerFacingProfileText(rawBullet);
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name = colonIdx > 0 ? clean.slice(0, colonIdx).trim() : clean;
    const desc = colonIdx > 0 ? sanitizePlayerFacingProfileText(clean.slice(colonIdx + 1)) : clean;
    if (!name || _ksCharIsEmptyPlaceholder(name)) return;
    if (name.length > 40) {
      name = name.slice(0, 40).trim();
    }
    let key = name;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(bucketObj, key)) {
      key = `${name}_${suffix}`;
      suffix += 1;
    }
    bucketObj[key] = _ksCharCreateHeldItem(name, bucketName, {
      显示名: name,
      数量: 1,
      位置: equipped ? '随身装备' : '随身背包',
      描述: desc || name,
      品质: quality,
      类型: itemType,
      标签: [tag],
      已装备: equipped,
      来源: '角色档案自然语言推断',
    });
  }

  for (const w of sections.武器 || []) {
    addUniqueItem(装备, w, '装备', '武器', '精良', true, '初始武器');
  }
  for (const t of sections.工具 || []) {
    addUniqueItem(背包, t, '背包', '工具', '普通', false, '初始工具');
  }
  for (const item of sections.物品 || []) {
    addUniqueItem(背包, item, '背包', '物品', '普通', false, '初始物品');
  }

  const hasItems = Object.keys(装备).length > 0 || Object.keys(背包).length > 0;
  return {
    source: hasItems ? 'natural' : 'none',
    装备,
    背包,
    素材,
  };
}

function _ksCharJoinClauses(items) {
  return joinCleanProfileClauses(items);
}

const _ksCharAppearanceSlotKeys = Object.freeze(['外貌', '上装', '下装', '饰品', '其他']);

const _ksCharTopKwRe = /(?:上装|上衣|外套|衬衫|衬衣|夹克|大衣|风衣|披风|斗篷|披肩|制服|长袍|法袍|旅袍|长衫|棉衫|开衫|胸甲|轻甲|皮甲|护臂|战衣|战服|战斗衣|背心|卫衣|毛衣|(?<![」』”表里])马甲|旗袍|内衬|礼服|礼裙|抹胸|婚纱|洋装|病服|吊带|训练服|学徒装|西装|白大褂|小丑装|魔导铠|套裙|短袍|短衣|便装)/;
const _ksCharBottomKwRe = /(?:下装|长裤|短裤|七分裤|工装裤|骑行长裤|旅裤|裤装|白裤|裤|短裙|长裙|百褶裙|常裙|裙装|及膝裙|裙摆|裙|长袜|短袜|高筒袜|连裤袜|吊袜带|丝袜|黑丝|袜|高跟鞋|凉鞋|软鞋|皮鞋|礼鞋|鞋|战靴|短靴|长靴|旅靴|骑士靴|旧靴|护胫靴|靴|护腿|护胫|腿环|下肢金属板甲|板甲)/;
const _ksCharAccKwRe = /(?:饰品|配饰|耳环|耳饰|耳坠|项链|颈链|颈圈|项圈|胸针|徽章|挂坠|吊坠|发卡|发夹|发饰|发箍|手套|护腕|手环|手镯|戒指|印戒|眼镜|墨镜|面具|围巾|腰带|腰包|帽子|礼帽|魔女帽|猎人帽|头冠|铁冠|冠环|领结|领扣|丝带|腕表|听诊器|魔杖|银杖|短杖|手杖|护符|绷带|创可贴|扑克牌|魔导义手|义手|臂带|鞋垫|刺剑|单刃剑|旧剑|凤雅龙剑|双佩|长剑|短刃|酒壶|笔记本|钢笔|数码相机|图纸|炭笔|怀表|帽饰)/;
const _ksCharAppearanceKwRe = /(?:长发|短发|卷发|直发|碎发|波波头|马尾|刘海|发色|红发|银发|金发|黑发|绿发|白发|乱发|呆毛|削发|剪短|蓄起|虹膜|眼瞳|眼眸|双眸|大眼|蓝眸|红眼|竖瞳|泪痣|美人痣|精灵耳|虎牙|胡茬|络腮胡|面庞|面容|脸颊|左颊|光纹|身量|体态|身形|剪影|枯瘦|健美|高挑|肤色|嘴唇|外貌蜕变|摘下面具|摘下墨镜|解除男装|双手健全|无魔眼|失焦)/;
const _ksCharPlotActionNoiseRe = /(?:阵亡|腰斩|死亡|消亡|复活|结婚|成婚|迎娶|诞下|生下|接纳|斩杀|秒杀|击败|拜入|救出|救回|救母|潜入|遭.*下药|遇袭|暴走|烧死|伏诛|收押|离城|辞去|归顺|逃亡|弑父|背叛|欺凌|相救|结伴|清剿|坦白|告别|远走|休眠|停滞|病危|救命|引荐|监测|领旨|放倒|试探|排演|撤离|铺进|打入|夺回|拿下|挤兑|绝地反杀|顶撞|熟睡|对练|营救|拒婚|宣判|加冕|改革|警告|拆穿|毒计|决战|荣列|误判|留信|切磋|获封|获赐|驰援|斩断|无言谢幕|严禁活体|不以实体|仅存墓碑|对外保密|宽慰|嘱托|路标|定罪|审出|逼问|摊牌|结盟|阻断|挽留|挂念|心结|阴谋|诡计|真结局|误导|假死|窃取|递送|相称|交流|推进|试验|启用|顶替|连胜|揭面|封存|痛失)/;

function _ksCharEnsureBalancedParens(text) {
  const s = _ksCharSafeText(text);
  if (!s || (s.indexOf('（') < 0 && s.indexOf('）') < 0 && s.indexOf('(') < 0 && s.indexOf(')') < 0)) {
    return s;
  }
  const chars = [...s];
  const cnStack = [];
  const enStack = [];
  const dropIdx = new Set();

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === '（') {
      cnStack.push(i);
    } else if (ch === '）') {
      if (cnStack.length > 0) cnStack.pop();
      else dropIdx.add(i);
    } else if (ch === '(') {
      enStack.push(i);
    } else if (ch === ')') {
      if (enStack.length > 0) enStack.pop();
      else dropIdx.add(i);
    }
  }

  // If any opening paren remained unclosed, trim from the earliest unclosed paren to end (if tail fragment) or remove unmatched opener
  const earliestUnclosed = Math.min(
    cnStack.length > 0 ? cnStack[0] : chars.length,
    enStack.length > 0 ? enStack[0] : chars.length,
  );
  if (earliestUnclosed < chars.length) {
    // Drop the truncated unclosed paren tail cleanly
    for (let i = earliestUnclosed; i < chars.length; i += 1) {
      dropIdx.add(i);
    }
  }

  if (dropIdx.size === 0) return s;
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    if (!dropIdx.has(i)) out += chars[i];
  }
  return out.replace(/[\s；;，,、]+$/, '').trim();
}

function _ksCharSplitTopLevel(text, sepRe) {
  const s = _ksCharSafeText(text);
  const parts = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(' || ch === '「' || ch === '『' || ch === '《' || ch === '“') depth += 1;
    else if ((ch === '）' || ch === ')' || ch === '」' || ch === '』' || ch === '》' || ch === '”') && depth > 0) depth -= 1;
    if (depth === 0 && sepRe.test(ch)) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function _ksCharBuildFormMeta(forms) {
  const list = Array.isArray(forms) ? forms.map((f) => _ksCharSafeText(f).trim()).filter(Boolean) : [];
  const shadowRe = /^(?:暗影|阿尔法|贝塔|伽玛|德尔塔|伊普西隆|泽塔|伊塔|努|维多利亚|编号[0-9μ]+|白袍秘员|灰姑娘|狂剑王|古吸血鬼|迷宫重甲|老鲁迪)/;
  let shadowForm = '';
  let publicForm = '';
  const items = list.map((name, idx) => {
    const stems = new Set([name]);
    const parts = name.split(/[·/／\s]+/).filter(Boolean);
    for (const part of parts) {
      if (part.length >= 2) stems.add(part);
    }
    const numMatch = name.match(/^编号([0-9μ]+)$/);
    if (numMatch) stems.add(numMatch[1]);
    if (name.length === 4 && !name.includes('·') && !/^编号/.test(name)) {
      stems.add(name.slice(0, 2));
    }
    if (name.endsWith('学长') && name.length >= 4) stems.add(name.slice(0, -2));
    if (name.endsWith('秘员') && name.length >= 4) stems.add(name.slice(0, -2));
    if (name.startsWith('拉诺亚')) stems.add('拉诺亚');
    if (name.includes('迷宫重甲')) stems.add('重甲');
    if (name === '摘面具') {
      stems.add('摘下面具');
    }
    if (name === '白面具') {
      stems.add('纯白微笑面具');
      stems.add('微笑面具');
    }
    if (name === '成年') {
      stems.add('成年战备');
      stems.add('贝卡利特与成年');
    }
    const isShadow = shadowRe.test(name);
    if (isShadow && !shadowForm) shadowForm = name;
    if (!isShadow && !publicForm) publicForm = name;
    return {
      name,
      idx,
      isShadow,
      stems: [...stems].sort((a, b) => b.length - a.length),
    };
  });
  if (!shadowForm && items.length >= 2) {
    shadowForm = items[1].name;
  }
  if (!publicForm && items.length >= 1) {
    publicForm = items[0].name;
  }
  return { list, items, shadowForm, publicForm };
}

function _ksCharMatchFormFromTag(rawTag, formMeta) {
  const tag = _ksCharSafeText(rawTag).trim();
  if (!tag || !formMeta?.items?.length) return '';
  for (const item of formMeta.items) {
    if (item.name === tag) return item.name;
  }
  for (const item of formMeta.items) {
    for (const stem of item.stems) {
      if (stem.length >= 2 && (tag === stem || tag.includes(stem) || stem.includes(tag))) {
        return item.name;
      }
    }
  }
  if (/^(?:暗影|暗影行动|战斗|庭园|异世界庭园|隐秘|觉醒|黑史莱姆)/.test(tag)) {
    return formMeta.shadowForm || '';
  }
  if (/^(?:学园|表世界|表世界校医|校医|地球|四越|四越日常|潜入学园|日常|公开|常规)/.test(tag)) {
    return formMeta.publicForm || '';
  }
  if (/^(?:纯白长袍|白袍|泽塔隐秘)/.test(tag)) {
    const white = formMeta.items.find((it) => it.name.includes('白袍'));
    return white ? white.name : (formMeta.shadowForm || '');
  }
  return '';
}

function _ksCharStripLeadingWearVerb(text) {
  return _ksCharSafeText(text)
    .trim()
    .replace(/^(?:常|平日|初期|可切换为|切换为|改换|换作|换穿|换上|必配|身着|敞穿|外披|居家穿|外出护卫穿|穿|着|配|裹|披|借穿|驾|则)(?=\S)/, '')
    .trim();
}

function _ksCharClassifyOutfitSlot(rawLine) {
  const line = _ksCharSafeText(rawLine).trim();
  if (!line) return { slot: '其他', body: '' };
  const explicitTop = line.match(/^(?:上装|上衣|外套)[：:]\s*(.+)$/);
  if (explicitTop) return { slot: '上装', body: explicitTop[1].trim() };
  const explicitBottom = line.match(/^(?:下装|裤装|裙装|鞋靴|下身)[：:]\s*(.+)$/);
  if (explicitBottom) return { slot: '下装', body: explicitBottom[1].trim() };
  const explicitAcc = line.match(/^(?:饰品|配饰|首饰|头饰|装饰)[：:]\s*(.+)$/);
  if (explicitAcc) return { slot: '饰品', body: explicitAcc[1].trim() };
  const explicitOther = line.match(/^(?:其他|其它|随身)[：:]\s*(.+)$/);
  if (explicitOther) return { slot: '其他', body: explicitOther[1].trim() };

  if (/(?:上装|上衣|外套|衬衫|夹克|大衣|风衣|披风|斗篷|制服|长袍|胸甲|战衣|背心|卫衣|毛衣|马甲|旗袍|内衬)/.test(line)) {
    return { slot: '上装', body: line };
  }
  if (/(?:下装|长裤|短裤|工装裤|裤|短裙|长裙|百褶裙|裙|长袜|短袜|袜|鞋|靴|护腿|腿环)/.test(line)) {
    return { slot: '下装', body: line };
  }
  if (/(?:饰品|配饰|耳环|耳饰|项链|胸针|徽章|挂坠|发卡|发饰|手套|护腕|手环|戒指|眼镜|围巾|腰带|帽子|头冠|冠环|领结|丝带|腕表)/.test(line)) {
    return { slot: '饰品', body: line };
  }
  return { slot: '其他', body: line };
}

function _ksCharBuildAppearanceSummary(sections) {
  const appearanceLines = (sections.外貌 || [])
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));
  const outfitLines = (sections.服装 || [])
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));

  const buckets = { 上装: [], 下装: [], 饰品: [], 其他: [] };
  for (const line of outfitLines) {
    const { slot, body } = _ksCharClassifyOutfitSlot(line);
    const cleanBody = sanitizePlayerFacingProfileText(body);
    if (cleanBody && !_ksCharIsEmptyPlaceholder(cleanBody)) {
      buckets[slot].push(cleanBody);
    }
  }

  return {
    外貌: joinCleanProfileClauses(appearanceLines),
    上装: joinCleanProfileClauses(buckets.上装),
    下装: joinCleanProfileClauses(buckets.下装),
    饰品: joinCleanProfileClauses(buckets.饰品),
    其他: joinCleanProfileClauses(buckets.其他),
  };
}

function _ksCharParseInlineFormAppearances(sections, formMeta) {
  const perForm = {};
  const slotHadTagged = {};
  const sharedSlots = { 外貌: [], 上装: [], 下装: [], 饰品: [], 其他: [] };

  for (const name of formMeta.list) {
    perForm[name] = { 外貌: [], 上装: [], 下装: [], 饰品: [], 其他: [] };
    slotHadTagged[name] = { 外貌: false, 上装: false, 下装: false, 饰品: false, 其他: false };
  }
  const anySlotTagged = { 外貌: false, 上装: false, 下装: false, 饰品: false, 其他: false };

  function pushInlineClause(slot, rawClause) {
    let clause = sanitizePlayerFacingProfileText(rawClause);
    if (!clause || _ksCharIsEmptyPlaceholder(clause)) return;

    // 1. Check inline parenthetical form swap e.g. （迷宫重甲期换...） / （战斗态换作...） / （幼年及魔大陆期着...）
    const parenSwapRe = /[（(]([^）)\n]{1,18}?)(?:期|态)(?:换作|换穿|换上|换|着|穿|改换)([^）)\n]+)[）)]/g;
    let swapped = false;
    clause = clause.replace(parenSwapRe, (whole, tagPart, outfitPart) => {
      let target = _ksCharMatchFormFromTag(tagPart, formMeta);
      if (!target && tagPart.includes('及')) {
        for (const sub of tagPart.split(/[及与、]/)) {
          target = _ksCharMatchFormFromTag(sub.trim(), formMeta);
          if (target) break;
        }
      }
      if (!target) return whole;
      swapped = true;
      const cleanPart = sanitizePlayerFacingProfileText(outfitPart);
      if (cleanPart) {
        perForm[target][slot].push(cleanPart);
        slotHadTagged[target][slot] = true;
        anySlotTagged[slot] = true;
      }
      return '';
    });
    if (swapped) {
      clause = sanitizePlayerFacingProfileText(clause);
      if (!clause) return;
    }

    // 2. Check explicit switch clause e.g. 切换为暗影态时以流体史莱姆瞬间重塑为...风衣与...战靴
    const switchMatch = clause.match(/^(?:切换为|变身为|转为)([\u4e00-\u9fa5A-Za-z0-9·μ]{1,10}?)(?:态时|态|时)(.*)$/);
    if (switchMatch) {
      const target = _ksCharMatchFormFromTag(switchMatch[1], formMeta);
      const rest = sanitizePlayerFacingProfileText(switchMatch[2]);
      if (target && rest) {
        anySlotTagged[slot] = true;
        const cleanRest = rest.replace(/[。.]$/, '').trim();
        const coatBootSplit = cleanRest.match(/^(.+?(?:风衣|大衣|长袍|斗篷|战衣|制服|外套))[与和及](.+?(?:战靴|长靴|短靴|皮鞋|靴|鞋|护腿|长裤|短裤))$/);
        if (coatBootSplit && slot === '饰品') {
          perForm[target].上装.push(sanitizePlayerFacingProfileText(coatBootSplit[1]));
          perForm[target].下装.push(sanitizePlayerFacingProfileText(coatBootSplit[2]));
          slotHadTagged[target].上装 = true;
          slotHadTagged[target].下装 = true;
          anySlotTagged.上装 = true;
          anySlotTagged.下装 = true;
        } else {
          const targetSlot = slot === '饰品' && _ksCharTopKwRe.test(cleanRest) ? '上装' : slot;
          perForm[target][targetSlot].push(cleanRest);
          slotHadTagged[target][targetSlot] = true;
          anySlotTagged[targetSlot] = true;
        }
        return;
      }
    }

    // 3. Check `<tag>态...` prefix
    const stateMatch = clause.match(/^([\u4e00-\u9fa5A-Za-z0-9·μ]{1,10}?)态(.*)$/);
    if (stateMatch) {
      const target = _ksCharMatchFormFromTag(stateMatch[1], formMeta);
      const rest = _ksCharStripLeadingWearVerb(sanitizePlayerFacingProfileText(stateMatch[2]));
      if (target && rest) {
        perForm[target][slot].push(rest);
        slotHadTagged[target][slot] = true;
        anySlotTagged[slot] = true;
        return;
      }
    }

    // 4. Check domain/context prefixes (表世界 / 四越日常 / 潜入学园时 / 执行...隐秘任务时 / 公开露面时 / 唯有在...摘下面具时)
    const contextMatchers = [
      { re: /^(?:表世界(?:校医态)?|四越日常|在四越柜台|潜入学园时|白天潜入[^，；]{0,12}时)(.*)$/, tag: '表世界' },
      { re: /^执行[^，；]{0,12}隐秘任务时(.*)$/, tag: '白袍' },
      { re: /^公开露面时(.*)$/, tag: '白面具' },
      { re: /^唯有在[^，；]{0,16}摘下面具时[，,]?(?:才)?(.*)$/, tag: '摘面具' },
    ];
    for (const cm of contextMatchers) {
      const m = clause.match(cm.re);
      if (m) {
        const target = _ksCharMatchFormFromTag(cm.tag, formMeta);
        const rest = _ksCharStripLeadingWearVerb(sanitizePlayerFacingProfileText(m[1]));
        if (target && rest) {
          perForm[target][slot].push(rest);
          slotHadTagged[target][slot] = true;
          anySlotTagged[slot] = true;
          return;
        }
      }
    }

    sharedSlots[slot].push(clause);
  }

  for (const rawApp of sections.外貌 || []) {
    const subClauses = _ksCharSplitTopLevel(rawApp, /[；;]/);
    for (const sub of subClauses) {
      pushInlineClause('外貌', sub);
    }
  }

  for (const rawOutfit of sections.服装 || []) {
    const { slot, body } = _ksCharClassifyOutfitSlot(rawOutfit);
    const subClauses = _ksCharSplitTopLevel(body, /[；;]/);
    for (const sub of subClauses) {
      pushInlineClause(slot, sub);
    }
  }

  return { perForm, slotHadTagged, sharedSlots, anySlotTagged };
}

function _ksCharParseStageDiffBullets(stageDiff) {
  const text = _ksCharNormalizeNewlines(stageDiff).trim();
  if (!text) return [];
  const lines = text.split('\n');
  const bullets = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^[-*•]\s+/.test(trimmed) && _ksCharIndentOf(line) <= 2) {
      bullets.push(trimmed.replace(/^[-*•]\s+/, '').trim());
    } else if (bullets.length > 0) {
      bullets[bullets.length - 1] = `${bullets[bullets.length - 1]} ${trimmed}`.trim();
    } else {
      bullets.push(trimmed);
    }
  }
  return bullets;
}

function _ksCharMatchStageBulletToForm(bullet, formMeta) {
  const s = _ksCharSafeText(bullet).trim();
  if (!s || !formMeta?.items?.length) return null;

  let colonIdx = -1;
  let depth = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') depth += 1;
    else if ((ch === '）' || ch === ')') && depth > 0) depth -= 1;
    else if (depth === 0 && (ch === '：' || ch === ':')) {
      colonIdx = i;
      break;
    }
  }
  const header = colonIdx > 0 ? s.slice(0, colonIdx).trim() : s.slice(0, 48);
  const body = colonIdx > 0 ? s.slice(colonIdx + 1).trim() : s;

  for (const item of formMeta.items) {
    for (const stem of item.stems) {
      if (stem.length >= 2 && header.includes(stem)) {
        return { formName: item.name, header, body };
      }
    }
  }

  const quotedAliasMatches = body.match(/(?:启用|顶替|领号|化名|改换|以)(?:初代)?[「『“]([^」』”]{2,20})[」』”]/g) || [];
  for (const qm of quotedAliasMatches) {
    const inner = qm.match(/[「『“]([^」』”]+)[」』”]/)?.[1] || '';
    const matched = _ksCharMatchFormFromTag(inner.replace(/[（(][^）)]*[）)]/g, '').trim(), formMeta);
    if (matched) {
      return { formName: matched, header, body };
    }
  }

  return null;
}

function _ksCharClassifyAttireAtom(atom, out) {
  const clean = _ksCharStripLeadingWearVerb(atom);
  if (!clean || clean.length < 2 || _ksCharPlotActionNoiseRe.test(clean)) return;

  // Split explicit `<top>与/和/配<bottom/acc>` pair when sides clearly belong to different buckets
  const pairMatch = clean.match(/^(.+?)(?:与|和|配)(.+)$/);
  if (pairMatch) {
    const left = pairMatch[1].trim();
    const right = pairMatch[2].trim();
    const leftTop = _ksCharTopKwRe.test(left);
    const leftBot = _ksCharBottomKwRe.test(left);
    const rightTop = _ksCharTopKwRe.test(right);
    const rightBot = _ksCharBottomKwRe.test(right);
    const rightAcc = _ksCharAccKwRe.test(right);
    if (leftTop && rightBot && !rightTop) {
      out.上装.push(left);
      out.下装.push(right);
      return;
    }
    if ((leftTop || leftBot) && rightAcc && !rightTop && !rightBot) {
      if (leftTop) out.上装.push(left);
      else out.下装.push(left);
      out.饰品.push(right);
      return;
    }
    if (leftBot && rightBot && !leftTop && !rightTop) {
      out.下装.push(clean);
      return;
    }
  }

  if (_ksCharTopKwRe.test(clean) && !/下肢金属板甲/.test(clean)) {
    out.上装.push(clean);
  } else if (_ksCharBottomKwRe.test(clean)) {
    out.下装.push(clean);
  } else if (_ksCharAccKwRe.test(clean) && !/摘下|卸下/.test(clean)) {
    out.饰品.push(clean);
  }
}

function _ksCharExtractVisualClausesFromStageBody(body) {
  const out = {
    外貌: [],
    上装: [],
    下装: [],
    饰品: [],
    其他: [],
    removedFlags: new Set(),
  };
  const cleanBody = sanitizePlayerFacingProfileText(body).replace(/\*\*/g, '');
  if (!cleanBody) return out;

  if (/摘下墨镜|卸下墨镜|解除男装/.test(cleanBody)) out.removedFlags.add('glasses');
  if (/摘下面具|卸下面具/.test(cleanBody)) out.removedFlags.add('mask');

  const sentences = _ksCharSplitTopLevel(cleanBody, /[。；;]/);
  for (const sentence of sentences) {
    const trimmedSent = sentence.trim();
    if (!trimmedSent) continue;

    const morphIdx = trimmedSent.indexOf('外貌蜕变为');
    const targetSentence = morphIdx >= 0 ? trimmedSent.slice(morphIdx + '外貌蜕变为'.length) : trimmedSent;

    const pieces = _ksCharSplitTopLevel(targetSentence, /[，,]/);
    for (let pi = 0; pi < pieces.length; pi += 1) {
      const piece = pieces[pi].trim();
      if (!piece || piece.length < 2) continue;

      // 1. Always split `、` lists first so mixed visual + wear-verb lists (e.g. `灰白乱发、眼窝深陷枯瘦、花白络腮胡、裹破旧褐紫斗篷` or `敞穿深褐宽毛领短夹克、白色高领露脐短衣、黑双排扣短裤与皮革护腿`) preserve every item!
      const subItems = _ksCharSplitTopLevel(piece, /[、]/);
      const hasMultiSub = subItems.length > 1;
      let pieceStartedWithWearVerb = /^(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)/.test(piece);
      if (hasMultiSub && pieceStartedWithWearVerb) {
        for (const sub of subItems) {
          const trimmedTail = sub.replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫)[\s\S]*$/, '').trim();
          _ksCharClassifyAttireAtom(trimmedTail, out);
        }
        continue;
      }

      // 2. Single or mixed sub-items: inspect each `、` sub-item when there are multiple visual/wear tokens
      if (hasMultiSub) {
        let handledAny = false;
        for (const rawSub of subItems) {
          const sub = rawSub
            .replace(/^(?:洞窟暴雨夜相认后|转移坠落耗尽魔力致|重逢儿子并锁定塞妮丝位置后)/, '')
            .replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫)[\s\S]*$/, '')
            .trim();
          if (!sub || sub.length < 2) continue;
          if (/^(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)/.test(sub)) {
            _ksCharClassifyAttireAtom(sub, out);
            handledAny = true;
            continue;
          }
          if (/^(?:摘下|卸下)/.test(sub)) {
            out.外貌.push(sub);
            handledAny = true;
            continue;
          }
          if (_ksCharPlotActionNoiseRe.test(sub)) continue;
          const isApp = _ksCharAppearanceKwRe.test(sub);
          const isTop = _ksCharTopKwRe.test(sub) && !/下肢金属板甲/.test(sub);
          const isBot = _ksCharBottomKwRe.test(sub);
          const isAcc = _ksCharAccKwRe.test(sub);
          if (isApp && !isTop && !isBot) {
            out.外貌.push(sub);
            handledAny = true;
          } else if (isTop || isBot || isAcc) {
            _ksCharClassifyAttireAtom(sub, out);
            handledAny = true;
          }
        }
        if (handledAny) continue;
      }

      // 3. Explicit wear-verb phrase inside a single comma piece (e.g. `换穿雪姬所赠西装启用...`, `披小丑装与扑克牌启用...`, `居家穿绿扣短披肩配白色长裙`)
      const wearVerbIdx = piece.search(/(?:居家穿|外出护卫穿|换穿|换上|改换|身着|敞穿|外披|穿|着|披|裹|驾)(?=\S)/);
      if (wearVerbIdx >= 0 && !/递送/.test(piece)) {
        const afterWear = piece
          .slice(wearVerbIdx)
          .replace(/(?:启用|顶替|再战|决战|参战|活跃|执教|并随夫|并当众|后封存|逐一|救出)[\s\S]*$/, '')
          .trim();
        if (afterWear.length >= 3 && (_ksCharTopKwRe.test(afterWear) || _ksCharBottomKwRe.test(afterWear))) {
          const wearSubs = _ksCharSplitTopLevel(afterWear, /[、]/);
          for (const ws of wearSubs) {
            _ksCharClassifyAttireAtom(ws, out);
          }
          continue;
        }
      }

      // 4. Explicit footwear / bottom clause like `踏燃烧琥珀红水晶高跟鞋`
      const footMatch = piece.match(/^(?:踏|足蹬|配)([^，。；（）()]{2,28}(?:高跟鞋|水晶高跟鞋|骑士靴|过膝靴|短靴|长靴|软鞋|白靴|凉鞋|旧靴|护腿|短裤|长裤|七分裤|板甲))/);
      if (footMatch) {
        out.下装.push(footMatch[1].trim());
        continue;
      }

      // 5. Explicit accessory/gear clause (hats, crowns, glasses, staves, collars, swords, prosthetics, cards)
      const accMatch = piece.match(/(?:斜戴|佩戴|佩|戴|手持|左右腰双佩|双佩|帽饰改为|装|捡起)(?:标志性)?[^，。；（）()]{0,36}?(?:铁冠|头冠|魔女帽|墨镜|太阳眼镜|微笑面具|面具|发箍|银杖|短杖|魔杖|旧剑|凤雅龙剑|宽带|项圈|魔导义手|义手|扑克牌|绷带|创可贴)[」』”]?((?:[与和及][^，。；（）()]{2,20})?)/);
      if (accMatch && !/摘下|卸下/.test(piece)) {
        const accClean = _ksCharEnsureBalancedParens(accMatch[0].replace(/^(?:.*?捡起|.*?装)/, '').trim());
        if (accClean && !_ksCharPlotActionNoiseRe.test(accClean)) {
          out.饰品.push(accClean);
        }
        continue;
      }

      if (_ksCharPlotActionNoiseRe.test(piece)) continue;

      const cleanedPiece = piece.replace(/^(?:洞窟暴雨夜相认后|转移坠落耗尽魔力致|重逢儿子并锁定塞妮丝位置后)/, '').trim();
      const hasApp = _ksCharAppearanceKwRe.test(cleanedPiece);
      const hasTop = _ksCharTopKwRe.test(cleanedPiece) && !/下肢金属板甲/.test(cleanedPiece);
      const hasBot = _ksCharBottomKwRe.test(cleanedPiece);
      const hasAcc = _ksCharAccKwRe.test(cleanedPiece);

      if (hasApp && !hasTop && !hasBot) {
        out.外貌.push(cleanedPiece);
      } else if (hasTop || hasBot || hasAcc) {
        _ksCharClassifyAttireAtom(cleanedPiece, out);
      }
    }
  }

  return out;
}

function _ksCharBigramOverlapRatio(shortText, baseText) {
  const a = _ksCharSafeText(shortText).replace(/[\s，。；、（）()「」]/g, '');
  const b = _ksCharSafeText(baseText).replace(/[\s，。；、（）()「」]/g, '');
  if (a.length < 2 || b.length < 2) return 0;
  let hits = 0;
  const total = a.length - 1;
  for (let i = 0; i < total; i += 1) {
    if (b.includes(a.slice(i, i + 2))) hits += 1;
  }
  return total > 0 ? hits / total : 0;
}

function _ksCharFilterRemovedClauses(text, removedFlags) {
  const s = sanitizePlayerFacingProfileText(text);
  if (!s || !removedFlags || removedFlags.size === 0) return s;
  const parts = _ksCharSplitTopLevel(s, /[；;]/);
  const kept = parts.filter((p) => {
    if (removedFlags.has('glasses') && /(?:太阳眼镜|墨镜)/.test(p)) return false;
    if (removedFlags.has('mask') && /(?:纯白(?:色|微笑)?面具|遮掩容貌)/.test(p) && !/摘下面具/.test(p)) return false;
    return true;
  });
  return joinCleanProfileClauses(kept);
}

function _ksCharBuildFormAppearances(sections, stageDiff, forms, baseSummary) {
  const formMeta = _ksCharBuildFormMeta(forms);
  if (formMeta.list.length <= 1) return {};

  const inlineRes = _ksCharParseInlineFormAppearances(sections, formMeta);
  const stageBullets = _ksCharParseStageDiffBullets(stageDiff);
  const stageByForm = {};

  for (const bullet of stageBullets) {
    const matched = _ksCharMatchStageBulletToForm(bullet, formMeta);
    if (!matched) continue;
    const extracted = _ksCharExtractVisualClausesFromStageBody(matched.body);
    if (!stageByForm[matched.formName]) {
      stageByForm[matched.formName] = extracted;
    } else {
      const target = stageByForm[matched.formName];
      for (const k of _ksCharAppearanceSlotKeys) {
        target[k].push(...extracted[k]);
      }
      for (const flag of extracted.removedFlags) {
        target.removedFlags.add(flag);
      }
    }
  }

  const formAppearances = {};
  for (const formName of formMeta.list) {
    const inlineSlots = inlineRes.perForm[formName];
    const inlineTagged = inlineRes.slotHadTagged[formName];
    const stageSlots = stageByForm[formName] || null;
    const removedFlags = stageSlots?.removedFlags || new Set();

    const resolved = {};
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (inlineRes.anySlotTagged[slot]) {
        if (inlineTagged[slot]) {
          // For 外貌, preserve shared base traits + form-specific traits;
          // for attire slots (上装/下装/饰品/其他), form-specific clauses replace the other form's attire cleanly!
          resolved[slot] = slot === '外貌'
            ? joinCleanProfileClauses([...inlineRes.sharedSlots[slot], ...inlineSlots[slot]])
            : joinCleanProfileClauses(inlineSlots[slot]);
        } else if (inlineRes.sharedSlots[slot].length > 0) {
          resolved[slot] = joinCleanProfileClauses(inlineRes.sharedSlots[slot]);
        } else {
          resolved[slot] = '';
        }
      } else {
        resolved[slot] = baseSummary[slot] || '';
      }
    }

    if (stageSlots) {
      const stageApp = joinCleanProfileClauses(stageSlots.外貌);
      const stageTop = joinCleanProfileClauses(stageSlots.上装);
      const stageBot = joinCleanProfileClauses(stageSlots.下装);
      const stageAcc = joinCleanProfileClauses(stageSlots.饰品);
      const stageOther = joinCleanProfileClauses(stageSlots.其他);

      // Detect whether this stage bullet is merely summarizing the character's ALREADY-detailed base appearanceSummary
      const topOverlap = stageTop && resolved.上装 ? _ksCharBigramOverlapRatio(stageTop, resolved.上装) : 0;
      const appOverlap = stageApp && resolved.外貌 ? _ksCharBigramOverlapRatio(stageApp, resolved.外貌) : 0;
      const isBaseSummaryEcho = (
        removedFlags.size === 0
        && ((topOverlap >= 0.48 && resolved.上装.length >= stageTop.length)
          || (appOverlap >= 0.48 && (!stageTop || topOverlap >= 0.35)))
      );

      if (!isBaseSummaryEcho) {
        const isSilhouetteOnly = Boolean(stageApp && /剪影/.test(stageApp));
        const isMajorOverhaul = isSilhouetteOnly || Boolean(stageApp && (stageTop || stageBot));

        if (stageApp && !inlineTagged.外貌) {
          const hasCoreFaceOrHair = /(?:发|发色|剪短|蓄起|剪影|波波头|马尾|面庞|眼眸|虹膜|眼瞳|蓝眸|红眼|竖瞳|枯瘦)/.test(stageApp);
          if ((!hasCoreFaceOrHair || stageApp.length < 12) && resolved.外貌) {
            const baseParts = _ksCharSplitTopLevel(resolved.外貌, /[；;]/);
            const nonConflicting = stageApp.length < 12
              ? baseParts.filter((p) => !/(?:卷发|长发|短发|波波头)/.test(p))
              : [baseParts[0] || ''];
            resolved.外貌 = joinCleanProfileClauses([stageApp, ...nonConflicting]);
          } else {
            resolved.外貌 = stageApp;
          }
        } else if (removedFlags.size > 0) {
          resolved.外貌 = _ksCharFilterRemovedClauses(resolved.外貌, removedFlags);
        }

        if (stageTop) {
          resolved.上装 = stageTop;
        } else if (isSilhouetteOnly) {
          resolved.上装 = '';
        }

        if (stageBot) {
          resolved.下装 = stageBot;
        } else if (isMajorOverhaul && !inlineTagged.下装) {
          resolved.下装 = '';
        }

        if (stageAcc) {
          resolved.饰品 = stageAcc;
        } else if (isMajorOverhaul && !inlineTagged.饰品) {
          resolved.饰品 = '';
        } else if (removedFlags.size > 0) {
          const filteredAcc = _ksCharFilterRemovedClauses(resolved.饰品, removedFlags);
          resolved.饰品 = removedFlags.has('mask')
            ? joinCleanProfileClauses(['摘下纯白微笑面具', filteredAcc])
            : filteredAcc;
        }

        if (stageOther) {
          resolved.其他 = stageOther;
        } else if (isMajorOverhaul && !inlineTagged.其他) {
          resolved.其他 = '';
        }
      }
    }

    if (formName === '摘面具' && resolved.饰品 && /(?:纯白(?:色|微笑)?面具)/.test(resolved.饰品) && !/摘下/.test(resolved.饰品)) {
      const strippedAcc = _ksCharFilterRemovedClauses(resolved.饰品, new Set(['mask']));
      resolved.饰品 = joinCleanProfileClauses(['摘下纯白微笑面具', strippedAcc]);
    }

    formAppearances[formName] = {
      外貌: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.外貌)),
      上装: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.上装)),
      下装: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.下装)),
      饰品: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.饰品)),
      其他: _ksCharEnsureBalancedParens(sanitizePlayerFacingProfileText(resolved.其他)),
    };
  }

  return formAppearances;
}

function _ksCharLookupFormEntry(mapObj, activeForm) {
  if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return null;
  const target = _ksCharSafeText(activeForm).trim();
  if (!target) return null;
  if (Object.prototype.hasOwnProperty.call(mapObj, target) && mapObj[target] && typeof mapObj[target] === 'object') {
    return mapObj[target];
  }
  const lower = target.toLowerCase();
  for (const [k, v] of Object.entries(mapObj)) {
    if (!v || typeof v !== 'object') continue;
    if (String(k).trim().toLowerCase() === lower) return v;
  }
  return null;
}

function _ksCharNormalizeSlotValue(val) {
  const cleaned = sanitizePlayerFacingProfileText(val);
  return _ksCharIsEmptyPlaceholder(cleaned) ? '' : cleaned;
}

export function resolveCharacterFormAppearance(
  parsedOrProfile,
  activeForm = '',
  regFormOverrides = null,
  runtimeOverride = null,
) {
  const src = parsedOrProfile && typeof parsedOrProfile === 'object' ? parsedOrProfile : {};
  const summarySrc = src.appearanceSummary && typeof src.appearanceSummary === 'object'
    ? src.appearanceSummary
    : null;

  const base = {
    外貌: _ksCharNormalizeSlotValue(summarySrc?.外貌 ?? src.appearance ?? src.外貌 ?? ''),
    上装: _ksCharNormalizeSlotValue(summarySrc?.上装 ?? src.outfitTop ?? src.上装 ?? ''),
    下装: _ksCharNormalizeSlotValue(summarySrc?.下装 ?? src.outfitBottom ?? src.下装 ?? ''),
    饰品: _ksCharNormalizeSlotValue(summarySrc?.饰品 ?? src.outfitAccessory ?? src.饰品 ?? ''),
    其他: _ksCharNormalizeSlotValue(summarySrc?.其他 ?? src.outfitOther ?? src.其他 ?? ''),
  };

  const formKey = _ksCharSafeText(activeForm).trim();
  const parsedFormMap = src.formAppearances && typeof src.formAppearances === 'object'
    ? src.formAppearances
    : (src.primaryParsed?.formAppearances || src.detailParsed?.formAppearances || null);
  const parsedFormEntry = _ksCharLookupFormEntry(parsedFormMap, formKey);

  const resolved = { ...base };
  if (parsedFormEntry) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (Object.prototype.hasOwnProperty.call(parsedFormEntry, slot)) {
        resolved[slot] = _ksCharNormalizeSlotValue(parsedFormEntry[slot]);
      }
    }
  }

  const regEntry = _ksCharLookupFormEntry(regFormOverrides, formKey);
  if (regEntry) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (Object.prototype.hasOwnProperty.call(regEntry, slot)) {
        resolved[slot] = _ksCharNormalizeSlotValue(regEntry[slot]);
      } else if (slot === '其他') {
        resolved.其他 = '';
      }
    }
  }

  let isOverridden = false;
  if (runtimeOverride && typeof runtimeOverride === 'object' && !Array.isArray(runtimeOverride)) {
    for (const slot of _ksCharAppearanceSlotKeys) {
      if (!Object.prototype.hasOwnProperty.call(runtimeOverride, slot)) continue;
      const rawVal = _ksCharSafeText(runtimeOverride[slot]).trim();
      if (!rawVal) continue;
      const cleanVal = _ksCharNormalizeSlotValue(rawVal);
      if (cleanVal) {
        resolved[slot] = cleanVal;
        isOverridden = true;
      }
    }
  }

  const hasSubItems = Boolean(resolved.上装 || resolved.下装 || resolved.饰品 || resolved.其他);
  let fallbackOutfit = '';
  if (!hasSubItems && !parsedFormEntry && !regEntry) {
    const rawOutfitLines = Array.isArray(src.sections?.服装)
      ? src.sections.服装
      : (Array.isArray(src.outfitLines) ? src.outfitLines : []);
    fallbackOutfit = joinCleanProfileClauses(rawOutfitLines);
  }

  return {
    外貌: resolved.外貌,
    上装: resolved.上装,
    下装: resolved.下装,
    饰品: resolved.饰品,
    其他: resolved.其他,
    hasSubItems,
    fallbackOutfit,
    isOverridden,
  };
}

function _ksCharBuildAbilitiesMap(sections) {
  const map = {};

  function addAbilityEntry(rawBullet, categoryPrefix = '') {
    const clean = sanitizePlayerFacingProfileText(rawBullet);
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name;
    let desc;
    if (colonIdx > 0 && colonIdx <= 32) {
      name = sanitizePlayerFacingProfileText(clean.slice(0, colonIdx));
      desc = sanitizePlayerFacingProfileText(clean.slice(colonIdx + 1));
    } else if (categoryPrefix) {
      name = categoryPrefix;
      desc = clean;
    } else {
      name = clean.slice(0, 24).trim();
      desc = clean;
    }
    if (!name) return;
    let key = name;
    let idx = 2;
    while (Object.prototype.hasOwnProperty.call(map, key)) {
      key = `${name}_${idx}`;
      idx += 1;
    }
    const condMatch = desc.match(/(?:使用条件|条件|限制|代价)[：:]\s*([^；。]+)/);
    const fullDesc = sanitizePlayerFacingProfileText(
      categoryPrefix && name !== categoryPrefix
        ? `[${categoryPrefix}] ${desc || clean}`
        : (desc || clean),
    );
    map[key] = {
      说明: fullDesc,
      现实作用: sanitizePlayerFacingProfileText(desc || clean),
      使用条件: condMatch ? sanitizePlayerFacingProfileText(condMatch[1]) : '遵循当前世界规则与体能消耗',
      当前损耗: '无',
    };
  }

  for (const item of sections.能力 || []) {
    addAbilityEntry(item, '');
  }
  for (const [catName, list] of Object.entries(sections.extraAbilities || {})) {
    for (const item of list) {
      addAbilityEntry(item, catName);
    }
  }
  return map;
}

function _ksCharBuildRelationshipClues(relationships) {
  const clues = {};
  for (const rel of relationships || []) {
    if (!rel?.target) continue;
    const combined = _ksCharJoinClauses([rel.summary, ...(rel.details || [])]);
    clues[rel.target] = combined || rel.target;
  }
  return clues;
}

function _ksCharResolveEntryKeys(entryMeta) {
  if (!entryMeta || typeof entryMeta !== 'object') return [];
  const raw = [
    ...(Array.isArray(entryMeta.keys) ? entryMeta.keys : []),
    ...(Array.isArray(entryMeta.key) ? entryMeta.key : []),
    ...(Array.isArray(entryMeta.strategy?.keys) ? entryMeta.strategy.keys : []),
    ...(Array.isArray(entryMeta.secondary_keys) ? entryMeta.secondary_keys : []),
    ...(Array.isArray(entryMeta.keysecondary) ? entryMeta.keysecondary : []),
  ];
  return raw.map(k => _ksCharSafeText(k).trim()).filter(Boolean);
}

export function parseCharacterFormatV1(rawContent, entryMeta = {}) {
  const source = _ksCharNormalizeNewlines(rawContent);
  const { wrapperKind, body: unwrapped } = _ksCharStripXmlWrapper(source);
  const { stripped: bodyNoStage, stageDiff } = _ksCharExtractStageDiff(unwrapped);
  const { rawMeta, bodyWithoutMeta } = _ksCharExtractMetaBlock(bodyNoStage);
  const { yaml: loadoutYaml, bodyWithoutLoadout } = _ksCharExtractLoadoutYamlBlock(bodyWithoutMeta);

  const lines = bodyWithoutLoadout.split('\n');
  let title = '';
  const basicInfo = {
    本名: '',
    代号: '',
    性别: '',
    出身地: '',
    生日: '',
    种族: '',
    身高: '',
    年龄: '',
    阵营: '',
    身份定位: '',
    战力等级: '',
    extensions: {},
  };

  const sections = {
    外貌: [],
    服装: [],
    武器: [],
    工具: [],
    物品: [],
    伙伴: [],
    特点: [],
    能力: [],
    喜欢: [],
    讨厌: [],
    经历: [],
    秘密: [],
    语言示例: [],
    备注: [],
    extraAbilities: {},
    relationships: [],
  };

  let currentSection = '';
  let relLevel1Indent = null;
  let currentRel = null;
  let hasBasicInfoSection = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 标题 # 角色名
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1 && !title) {
      title = h1[1].trim();
      currentSection = '';
      continue;
    }

    const indent = _ksCharIndentOf(line);
    const isBullet = /^[-*•]\s*/.test(trimmed);

    // 识别顶层分区标题（支持 Markdown ## 标题 或 行首 名称：）
    if (!isBullet && indent === 0) {
      const mdSec = trimmed.match(/^#{2,6}\s+(.+?)[：:]?\s*$/);
      if (mdSec) {
        const cleanSec = _ksCharStripNoteParen(mdSec[1]);
        if (cleanSec) {
          currentSection = cleanSec;
          if (cleanSec === '基本信息') hasBasicInfoSection = true;
          if (cleanSec === '人际关系') {
            relLevel1Indent = null;
            currentRel = null;
          }
          continue;
        }
      }

      const plainSec = trimmed.match(/^([^:：\n]{1,36})[：:][ \t]*(.*)$/);
      if (plainSec) {
        const cleanSec = _ksCharStripNoteParen(plainSec[1]);
        const inlineVal = plainSec[2].trim();
        const isKnownSec = cleanSec === '基本信息'
          || cleanSec === '人际关系'
          || _ksCharStandardListSections.has(cleanSec);
        const looksLikeCustomSection = !inlineVal && cleanSec.length >= 2 && cleanSec.length <= 20;

        if (isKnownSec || looksLikeCustomSection) {
          currentSection = cleanSec;
          if (cleanSec === '基本信息') {
            hasBasicInfoSection = true;
          } else if (cleanSec === '人际关系') {
            relLevel1Indent = null;
            currentRel = null;
          } else if (inlineVal && !_ksCharIsEmptyPlaceholder(inlineVal)) {
            if (_ksCharStandardListSections.has(cleanSec)) {
              sections[cleanSec].push(inlineVal);
            } else {
              if (!sections.extraAbilities[cleanSec]) sections.extraAbilities[cleanSec] = [];
              sections.extraAbilities[cleanSec].push(inlineVal);
            }
          }
          continue;
        }
      }
    }

    if (!currentSection) continue;

    if (currentSection === '基本信息') {
      const cleanedLine = trimmed.replace(/^[-*•]\s*/, '');
      const kv = cleanedLine.match(/^([^:：]+)[：:][ \t]*(.*)$/);
      if (kv) {
        const rawKey = _ksCharStripNoteParen(kv[1]);
        const val = _ksCharUnquoteYaml(kv[2]);
        if (!rawKey) continue;
        const mappedKey = _ksCharBasicKeyAliases[rawKey] || rawKey;
        if (_ksCharStandardBasicKeys.has(mappedKey)) {
          if (val) basicInfo[mappedKey] = sanitizePlayerFacingProfileText(val) || val;
        } else if (val) {
          const cleanExtVal = sanitizePlayerFacingProfileText(val);
          if (cleanExtVal) basicInfo.extensions[rawKey] = cleanExtVal;
        }
      }
      continue;
    }

    if (currentSection === '人际关系') {
      if (isBullet) {
        const content = trimmed.replace(/^[-*•]\s*/, '').trim();
        if (!content || _ksCharIsEmptyPlaceholder(content)) continue;
        if (relLevel1Indent === null) {
          relLevel1Indent = indent;
        }
        if (indent > relLevel1Indent && currentRel) {
          currentRel.details.push(content);
        } else {
          if (indent < relLevel1Indent) relLevel1Indent = indent;
          const colonIdx = content.search(/[:：]/);
          const target = colonIdx > 0 ? content.slice(0, colonIdx).trim() : content;
          const summary = colonIdx > 0 ? content.slice(colonIdx + 1).trim() : '';
          if (target) {
            currentRel = { target, summary, details: [] };
            sections.relationships.push(currentRel);
          }
        }
      } else if (currentRel) {
        currentRel.details.push(trimmed);
      }
      continue;
    }

    // 标准多行列表分区 或 世界观专属扩展能力分区（如 源石技艺）
    const targetList = _ksCharStandardListSections.has(currentSection)
      ? sections[currentSection]
      : (sections.extraAbilities[currentSection] || (sections.extraAbilities[currentSection] = []));

    if (isBullet) {
      const bulletText = trimmed.replace(/^[-*•]\s*/, '').trim();
      if (!_ksCharIsEmptyPlaceholder(bulletText)) {
        targetList.push(bulletText);
      }
    } else if (targetList.length > 0 && indent > 0) {
      targetList[targetList.length - 1] = `${targetList[targetList.length - 1]} ${trimmed}`.trim();
    } else if (!_ksCharIsEmptyPlaceholder(trimmed)) {
      targetList.push(trimmed);
    }
  }

  // 解析元信息与条目回退元数据
  const entryComment = _ksCharSafeText(entryMeta?.comment || entryMeta?.name).trim();
  const entryKeys = _ksCharResolveEntryKeys(entryMeta);

  const commentCharId = entryComment.match(/([A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48})/)?.[1] || '';
  const keyCharId = entryKeys.find(k => KS_CHAR_ID_PATTERN.test(k)) || '';
  const resolvedId = _ksCharSafeText(rawMeta['人物ID'] || commentCharId || keyCharId).trim();

  const commentWorkId = entryComment.match(/^\[([a-z0-9_-]+)\]/i)?.[1] || '';
  const resolvedWorkId = _ksCharSafeText(
    rawMeta['作品ID']
    || (commentWorkId && commentWorkId !== '本体' && commentWorkId !== '系统' ? commentWorkId : '')
    || (resolvedId ? resolvedId.split('-')[0].toLowerCase() : ''),
  ).trim();

  const resolvedDisplayName = _ksCharSafeText(
    rawMeta['显示名'] || title || basicInfo.本名 || basicInfo.代号,
  ).trim();

  const aliases = _ksCharSplitListValue(rawMeta['检索别名'] || rawMeta['别名'] || '');
  const forms = _ksCharSplitListValue(rawMeta['多形态'] || rawMeta['可用形态'] || '');
  const explicitMultiForm = _ksCharParseBool(rawMeta['多形态支持'], false);
  const multiForm = explicitMultiForm || forms.length > 1;

  const rawArchiveVersion = _ksCharSafeText(rawMeta['档案版本']).trim();
  let archiveKind = wrapperKind === 'brief' || wrapperKind === 'detail' ? wrapperKind : 'detail';
  if (rawArchiveVersion) {
    if (/略|简|brief/i.test(rawArchiveVersion)) archiveKind = 'brief';
    else if (/详|detail/i.test(rawArchiveVersion)) archiveKind = 'detail';
  } else if (/(?:角色[-·]略|_略(?:\.md)?$|略版)/i.test(entryComment)) {
    archiveKind = 'brief';
  }

  const rawPriority = _ksCharSafeText(rawMeta['详细优先']).trim();
  let detailPriority = false;
  if (rawPriority) {
    if (/^\d+$/.test(rawPriority)) detailPriority = Number(rawPriority);
    else detailPriority = _ksCharParseBool(rawPriority, false);
  }

  const meta = {
    id: resolvedId,
    workId: resolvedWorkId,
    displayName: resolvedDisplayName,
    aliases,
    archiveVersion: rawArchiveVersion || (archiveKind === 'brief' ? '缩略' : '详细'),
    firstVisible: _ksCharSafeText(rawMeta['首次可见']).trim(),
    detailPriority,
    multiForm,
    forms,
  };

  const commentIndicatesChar = /\[角色[-·](?:详|略)\]/.test(entryComment);
  const isCharacterEntry = wrapperKind !== 'non-character' && Boolean(
    wrapperKind === 'detail'
    || wrapperKind === 'brief'
    || KS_CHAR_ID_PATTERN.test(resolvedId)
    || Boolean(rawMeta['人物ID'])
    || commentIndicatesChar
    || (Boolean(title) && hasBasicInfoSection),
  );

  const hasV1Shape = Boolean(rawMeta['人物ID']) || (Boolean(title) && hasBasicInfoSection);
  const formatVersion = hasV1Shape ? 'v1' : 'legacy';

  // Sanitize player-facing 外貌 / 服装 lines (preserving non-empty lore parens while stripping AI director meta-parens)
  sections.外貌 = sections.外貌
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));
  sections.服装 = sections.服装
    .map((item) => sanitizePlayerFacingProfileText(item))
    .filter((item) => !_ksCharIsEmptyPlaceholder(item));

  const appearanceSummary = _ksCharBuildAppearanceSummary(sections);
  const formAppearances = _ksCharBuildFormAppearances(sections, stageDiff, forms, appearanceSummary);
  const abilitiesMap = _ksCharBuildAbilitiesMap(sections);
  const relationshipClues = _ksCharBuildRelationshipClues(sections.relationships);

  const yamlLoadout = _ksCharParseLoadoutYaml(loadoutYaml);
  const initialLoadout = yamlLoadout || _ksCharParseNaturalLoadout(sections);

  return {
    isCharacterEntry,
    formatVersion,
    archiveKind,
    meta,
    title,
    basicInfo,
    sections,
    appearanceSummary,
    formAppearances,
    abilitiesMap,
    relationshipClues,
    stageDiff,
    initialLoadout,
  };
}

export function buildCharacterPairingIndex(entries) {
  const list = Array.isArray(entries)
    ? entries
    : (entries && typeof entries === 'object' ? Object.values(entries) : []);

  const byId = {};

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const parsed = parseCharacterFormatV1(entry.content, entry);
    if (!parsed.isCharacterEntry) continue;
    const charId = parsed.meta.id;
    if (!charId) continue;

    if (!byId[charId]) {
      byId[charId] = {
        id: charId,
        workId: parsed.meta.workId,
        displayName: parsed.meta.displayName || parsed.title || charId,
        aliases: [...parsed.meta.aliases],
        hasDetail: false,
        hasBrief: false,
        detailEntry: null,
        briefEntry: null,
        detailParsed: null,
        briefParsed: null,
        primaryEntry: null,
        primaryParsed: null,
        canSwitch: false,
        multiForm: false,
        forms: [],
        firstVisible: parsed.meta.firstVisible,
        detailPriority: parsed.meta.detailPriority,
      };
    }

    const group = byId[charId];
    if (parsed.archiveKind === 'brief') {
      group.hasBrief = true;
      group.briefEntry = entry;
      group.briefParsed = parsed;
    } else {
      group.hasDetail = true;
      group.detailEntry = entry;
      group.detailParsed = parsed;
    }

    if (parsed.meta.workId && !group.workId) group.workId = parsed.meta.workId;
    if (parsed.meta.displayName && (parsed.archiveKind === 'detail' || !group.displayName)) {
      group.displayName = parsed.meta.displayName;
    }
    if (parsed.meta.aliases.length > 0) {
      group.aliases = [...new Set([...group.aliases, ...parsed.meta.aliases])];
    }
    if (parsed.meta.forms.length > 0) {
      group.forms = [...new Set([...group.forms, ...parsed.meta.forms])];
    }
    if (parsed.meta.multiForm || group.forms.length > 1) {
      group.multiForm = true;
    }
    if (parsed.meta.firstVisible && !group.firstVisible) {
      group.firstVisible = parsed.meta.firstVisible;
    }
    if (parsed.meta.detailPriority) {
      group.detailPriority = parsed.meta.detailPriority;
    }
  }

  for (const group of Object.values(byId)) {
    group.primaryEntry = group.detailEntry || group.briefEntry;
    group.primaryParsed = group.detailParsed || group.briefParsed;
    group.formAppearances = (
      group.detailParsed?.formAppearances && Object.keys(group.detailParsed.formAppearances).length > 0
        ? group.detailParsed.formAppearances
        : (group.briefParsed?.formAppearances || {})
    );
    group.canSwitch = Boolean(group.hasDetail && group.hasBrief);
  }

  Object.defineProperties(byId, {
    get: {
      value: id => byId[id],
      enumerable: false,
    },
    has: {
      value: id => Object.prototype.hasOwnProperty.call(byId, id),
      enumerable: false,
    },
    list: {
      get: () => Object.values(byId),
      enumerable: false,
    },
  });

  return byId;
}
