// 健达奇趣蛋（KinderSurprise）世界书标准人物格式 v1 解析器
// 兼容 Node >=22 ESM 直接导入与构建期 export 剥离注入（无 Node 专属依赖）。

export const KS_CHAR_ID_PATTERN = /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/;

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
  return /^(?:""|''|“”|无|暂无|没有|无。|暂无。|none|null|n\/a|-|—)$/i.test(s);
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
    const clean = _ksCharSafeText(rawBullet).trim();
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name = colonIdx > 0 ? clean.slice(0, colonIdx).trim() : clean;
    const desc = colonIdx > 0 ? clean.slice(colonIdx + 1).trim() : clean;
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
  return (items || [])
    .map(s => _ksCharSafeText(s).trim().replace(/[。；;]+$/, '').trim())
    .filter(Boolean)
    .join('；');
}

function _ksCharBuildAppearanceSummary(sections) {
  const appearanceLines = (sections.外貌 || []).filter(item => !_ksCharIsEmptyPlaceholder(item));
  const outfitLines = (sections.服装 || []).filter(item => !_ksCharIsEmptyPlaceholder(item));

  const top = [];
  const bottom = [];
  const accessory = [];
  const other = [];

  for (const raw of outfitLines) {
    const line = _ksCharSafeText(raw).trim();
    if (!line) continue;
    const explicitTop = line.match(/^(?:上装|上衣|外套)[：:]\s*(.+)$/);
    if (explicitTop) {
      top.push(explicitTop[1].trim());
      continue;
    }
    const explicitBottom = line.match(/^(?:下装|裤装|裙装|鞋靴|下身)[：:]\s*(.+)$/);
    if (explicitBottom) {
      bottom.push(explicitBottom[1].trim());
      continue;
    }
    const explicitAcc = line.match(/^(?:饰品|配饰|首饰|头饰|装饰)[：:]\s*(.+)$/);
    if (explicitAcc) {
      accessory.push(explicitAcc[1].trim());
      continue;
    }
    const explicitOther = line.match(/^(?:其他|其它|随身)[：:]\s*(.+)$/);
    if (explicitOther) {
      other.push(explicitOther[1].trim());
      continue;
    }

    if (/(?:上装|上衣|外套|衬衫|夹克|大衣|风衣|披风|斗篷|制服|长袍|胸甲|战衣|背心|卫衣|毛衣|马甲|旗袍|内衬)/.test(line)) {
      top.push(line);
    } else if (/(?:下装|长裤|短裤|工装裤|裤|短裙|长裙|百褶裙|裙|长袜|短袜|袜|鞋|靴|护腿|腿环)/.test(line)) {
      bottom.push(line);
    } else if (/(?:饰品|配饰|耳环|耳饰|项链|胸针|徽章|挂坠|发卡|发饰|手套|护腕|手环|戒指|眼镜|围巾|腰带|帽子|头冠|冠环|领结|丝带|腕表)/.test(line)) {
      accessory.push(line);
    } else {
      other.push(line);
    }
  }

  return {
    外貌: _ksCharJoinClauses(appearanceLines),
    上装: _ksCharJoinClauses(top),
    下装: _ksCharJoinClauses(bottom),
    饰品: _ksCharJoinClauses(accessory),
    其他: _ksCharJoinClauses(other),
  };
}

function _ksCharBuildAbilitiesMap(sections) {
  const map = {};

  function addAbilityEntry(rawBullet, categoryPrefix = '') {
    const clean = _ksCharSafeText(rawBullet).trim();
    if (_ksCharIsEmptyPlaceholder(clean)) return;
    const colonIdx = clean.search(/[:：]/);
    let name;
    let desc;
    if (colonIdx > 0 && colonIdx <= 32) {
      name = clean.slice(0, colonIdx).trim();
      desc = clean.slice(colonIdx + 1).trim();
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
    const fullDesc = categoryPrefix && name !== categoryPrefix
      ? `[${categoryPrefix}] ${desc || clean}`
      : (desc || clean);
    map[key] = {
      说明: fullDesc,
      现实作用: desc || clean,
      使用条件: condMatch ? condMatch[1].trim() : '遵循当前世界规则与体能消耗',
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
          if (val) basicInfo[mappedKey] = val;
        } else if (val) {
          basicInfo.extensions[rawKey] = val;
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

  const protectedDesire = _ksCharParseBool(
    rawMeta['保护锁'] ?? rawMeta['情欲保护'] ?? rawMeta['特殊情欲保护'],
    false,
  );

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
    protectedDesire,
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

  const appearanceSummary = _ksCharBuildAppearanceSummary(sections);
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
        protectedDesire: parsed.meta.protectedDesire,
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
    if (parsed.meta.protectedDesire) {
      group.protectedDesire = true;
    }
  }

  for (const group of Object.values(byId)) {
    group.primaryEntry = group.detailEntry || group.briefEntry;
    group.primaryParsed = group.detailParsed || group.briefParsed;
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
