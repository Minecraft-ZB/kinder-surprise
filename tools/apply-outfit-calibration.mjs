#!/usr/bin/env node
/**
 * KinderSurprise v0.4.3 — 四世界女角色 3D 建模服饰三端幂等同步脚本
 *
 * 将权威只读校准源（ks-outfit-calibration-v1）全量同步到三端（绝不按 status 跳过任何条目）：
 *   1. 世界书详版（src/worldbook/worlds/<world>/characters/*_详.md）的 外貌 / 服装 / 多形态 阶段差异
 *   2. 世界书略版（src/worldbook/worlds/<world>/characters/*_略.md）的 外貌 / 服装（严格遵守表里身份略卡防剧透）
 *   3. 世界注册表（src/registry/worlds/<world>.mjs）的 characters[].appearance、
 *      characters[].formAppearanceOverrides（15 位多形态 / 31 套）与匹配 protagonists[].appearance
 *
 * 用法：
 *   node tools/apply-outfit-calibration.mjs               # 应用同步（幂等）
 *   node tools/apply-outfit-calibration.mjs --check       # 只读漂移检查（0 漂移返回 0，否则返回 1）
 *   node tools/apply-outfit-calibration.mjs --input <fp>  # 指定校准 JSON 路径
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCharacterFormatV1, hasDirectorMetaParen } from '../src/scripts/shared/character-parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEFAULT_CALIBRATION_PATH = path.resolve(
  ROOT_DIR,
  '..',
  '..',
  'other',
  'work-libraries',
  '角色辨识审查',
  'outfit-3d-calibration-v042.json',
);

const WORLD_IDS = Object.freeze([
  'silver-palace',
  'arknights-endfield',
  'eminence-in-shadow',
  'mushoku-tensei',
]);

// 表世界伪装略卡（防剧透 B1-06：略版只展示公开伪装形态，绝不泄露暗影庭园里身份）
const BRIEF_PUBLIC_FORM_BY_CHAR_ID = Object.freeze({
  'EIS-CHAR-BETA-001': '夏目香织',
  'EIS-CHAR-GAMMA-001': '露娜',
  'EIS-CHAR-EPSILON-001': '希龙',
  'EIS-CHAR-NU-001': '妮可莱塔',
});

// 声明式防剧透净词覆写层（绝不修改只读校准源 JSON；导出供测试套复用）
export const CALIBRATION_ANTI_SPOILER_OVERRIDES = Object.freeze({
  'EIS-CHAR-MU-001': Object.freeze({
    recommended: Object.freeze({
      top: Object.freeze([
        ['表世界校医态外披雪白硬挺翻领医师白大褂', '外披雪白硬挺翻领医师白大褂'],
      ]),
    }),
    forms: Object.freeze({
      缪: Object.freeze({
        top: Object.freeze([
          ['表世界校医态外披雪白硬挺翻领医师白大褂', '外披雪白硬挺翻领医师白大褂'],
        ]),
      }),
    }),
  }),
  'EIS-CHAR-NU-001': Object.freeze({
    forms: Object.freeze({
      妮可莱塔: Object.freeze({
        appearance: Object.freeze([
          ['潜伏校园时则可盘起丸子头瞬间切换朴素学生感', '走访校园时则可盘起丸子头瞬间切换朴素学生感'],
        ]),
        accessory: Object.freeze([
          ['潜伏专用平光圆框眼镜', '素雅平光圆框眼镜'],
        ]),
      }),
    }),
  }),
});

export function applyCalibrationAntiSpoilerBlock(charId, block, formName = null) {
  if (!block || typeof block !== 'object') return block;
  const spec = CALIBRATION_ANTI_SPOILER_OVERRIDES[charId];
  const rules = formName ? spec?.forms?.[formName] : spec?.recommended;
  if (!rules) return block;
  const replaceAll = (text, pairs) => {
    let out = String(text ?? '');
    for (const [from, to] of pairs) {
      out = out.replaceAll(from, to);
    }
    return out;
  };
  const next = { ...block };
  if (Array.isArray(rules.appearance) && Array.isArray(block.appearance)) {
    next.appearance = block.appearance.map((line) => replaceAll(line, rules.appearance));
  }
  for (const field of ['top', 'bottom', 'accessory']) {
    if (Array.isArray(rules[field]) && typeof block[field] === 'string') {
      next[field] = replaceAll(block[field], rules[field]);
    }
  }
  return next;
}

const FORM_REF_BULLET_HEADER = '- 形态外观参考：';

function stripTrailingPunct(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .replace(/[。；;，,、\s]+$/u, '')
    .trim();
}

function ensureTerminalPeriod(text) {
  const clean = stripTrailingPunct(text);
  if (!clean) return '';
  return /[。！？!?]$/.test(clean) ? clean : `${clean}。`;
}

function checkParenBalance(text) {
  let cn = 0;
  let en = 0;
  for (const ch of String(text || '')) {
    if (ch === '（') cn += 1;
    else if (ch === '）') cn -= 1;
    else if (ch === '(') en += 1;
    else if (ch === ')') en -= 1;
    if (cn < 0 || en < 0) return false;
  }
  return cn === 0 && en === 0;
}

function assertCleanCopy(label, text) {
  const str = String(text ?? '');
  if (!str) throw new Error(`[校准源异常] ${label} 为空`);
  if (hasDirectorMetaParen(str)) {
    throw new Error(`[校准源异常] ${label} 含 AI 导演元指令括号: ${str}`);
  }
  if (/。；|；。|；；|（）|\(\)/.test(str)) {
    throw new Error(`[校准源异常] ${label} 含非法标点组合: ${str}`);
  }
  if (!checkParenBalance(str)) {
    throw new Error(`[校准源异常] ${label} 括号不平衡: ${str}`);
  }
}

function toAppearanceRecord(block, labelPrefix) {
  const appLines = Array.isArray(block?.appearance)
    ? block.appearance.map(stripTrailingPunct).filter(Boolean)
    : [];
  const top = stripTrailingPunct(block?.top);
  const bottom = stripTrailingPunct(block?.bottom);
  const accessory = stripTrailingPunct(block?.accessory);
  assertCleanCopy(`${labelPrefix}.appearance`, appLines.join('；'));
  assertCleanCopy(`${labelPrefix}.top`, top);
  assertCleanCopy(`${labelPrefix}.bottom`, bottom);
  assertCleanCopy(`${labelPrefix}.accessory`, accessory);
  return {
    appearanceLines: appLines,
    外貌: appLines.join('；'),
    上装: top,
    下装: bottom,
    饰品: accessory,
    其他: '',
  };
}

function jsSingleQuote(str) {
  const escaped = String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return `'${escaped}'`;
}

function jsObjectKey(key) {
  return /^[A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*$/.test(key)
    ? key
    : jsSingleQuote(key);
}

function formatAppearanceObjectJs(rec, baseIndent) {
  const inner = `${baseIndent}  `;
  return [
    `Object.freeze({`,
    `${inner}外貌: ${jsSingleQuote(rec.外貌)},`,
    `${inner}上装: ${jsSingleQuote(rec.上装)},`,
    `${inner}下装: ${jsSingleQuote(rec.下装)},`,
    `${inner}饰品: ${jsSingleQuote(rec.饰品)},`,
    `${inner}其他: '',`,
    `${baseIndent}})`,
  ].join('\n');
}

function formatFormOverridesJs(formsMap, baseIndent) {
  const formIndent = `${baseIndent}  `;
  const fieldIndent = `${baseIndent}    `;
  const lines = ['Object.freeze({'];
  for (const [formName, rec] of Object.entries(formsMap)) {
    lines.push(`${formIndent}${jsObjectKey(formName)}: Object.freeze({`);
    lines.push(`${fieldIndent}外貌: ${jsSingleQuote(rec.外貌)},`);
    lines.push(`${fieldIndent}上装: ${jsSingleQuote(rec.上装)},`);
    lines.push(`${fieldIndent}下装: ${jsSingleQuote(rec.下装)},`);
    lines.push(`${fieldIndent}饰品: ${jsSingleQuote(rec.饰品)},`);
    lines.push(`${fieldIndent}其他: '',`);
    lines.push(`${formIndent}}),`);
  }
  lines.push(`${baseIndent}})`);
  return lines.join('\n');
}

/**
 * 替换 Markdown 角色档案中的顶层列表分区（外貌： / 服装：），完整保留前后其余内容。
 */
function replaceTopListSection(mdText, sectionTitle, newBullets) {
  const lines = mdText.replace(/\r\n?/g, '\n').split('\n');
  const headerRe = new RegExp(`^${sectionTitle}[：:]\\s*$`);
  const startIdx = lines.findIndex((line) => headerRe.test(line));
  if (startIdx < 0) {
    throw new Error(`找不到顶层分区「${sectionTitle}：」`);
  }

  let endIdx = startIdx + 1;
  while (endIdx < lines.length) {
    const line = lines[endIdx];
    const trimmed = line.trim();
    if (!trimmed) break;
    if (/^<\/角色档案_[详略]>$/.test(trimmed)) break;
    if (!line.startsWith(' ') && !line.startsWith('\t') && !trimmed.startsWith('-') && /^[^\s:：#][^:：]{0,24}[：:]/.test(trimmed)) {
      break;
    }
    endIdx += 1;
  }

  const nextLines = [
    ...lines.slice(0, startIdx + 1),
    ...newBullets,
    ...lines.slice(endIdx),
  ];
  return nextLines.join('\n');
}

/**
 * 在多形态详版（或含阶段差异的略版）的「阶段差异：」中幂等写入/刷新「- 形态外观参考：」子块，
 * 100% 保留原有全部剧情阶段描述、台词参考与防剧透说明。
 */
function upsertStageDiffFormReference(mdText, formsMap, isBrief) {
  const lines = mdText.replace(/\r\n?/g, '\n').split('\n');
  const formRefLines = [
    FORM_REF_BULLET_HEADER,
    ...Object.entries(formsMap).map(([formName, rec]) => (
      `  - ${formName}：外貌：${rec.外貌}；上装：${rec.上装}；下装：${rec.下装}；饰品：${rec.饰品}。`
    )),
  ];

  const stageHeaderIdx = lines.findIndex((line) => /^阶段差异[：:]\s*$/.test(line));
  if (stageHeaderIdx < 0) {
    if (isBrief) return lines.join('\n');
    // 若详版尚无「阶段差异：」（如 0348 努），插入在「初始装备与背包:」或闭合标签之前
    let insertAt = lines.findIndex((line) => /^初始装备与背包[：:]/.test(line));
    if (insertAt < 0) {
      insertAt = lines.findIndex((line) => /^<\/角色档案_详>\s*$/.test(line.trim()));
    }
    if (insertAt < 0) insertAt = lines.length;
    const prefix = lines.slice(0, insertAt);
    while (prefix.length > 0 && prefix[prefix.length - 1] === '') prefix.pop();
    const suffix = lines.slice(insertAt);
    const needTrailingBlank = suffix.length > 0 && !/^<\/角色档案_详>\s*$/.test(suffix[0].trim());
    return [
      ...prefix,
      '',
      '阶段差异：',
      ...formRefLines,
      ...(needTrailingBlank ? [''] : []),
      ...suffix,
    ].join('\n');
  }

  // 找到「阶段差异：」分区结束行
  let stageEndIdx = stageHeaderIdx + 1;
  while (stageEndIdx < lines.length) {
    const line = lines[stageEndIdx];
    const trimmed = line.trim();
    if (!trimmed) break;
    if (/^<\/角色档案_[详略]>$/.test(trimmed)) break;
    if (!line.startsWith(' ') && !line.startsWith('\t') && !trimmed.startsWith('-') && /^[^\s:：#][^:：]{0,24}[：:]/.test(trimmed)) {
      break;
    }
    stageEndIdx += 1;
  }

  // 若是 0551 塞妮丝略卡，保持其简洁双阶段条目与形态外观一致
  if (isBrief) {
    const cleanStageBullets = Object.entries(formsMap).map(([formName, rec]) => {
      if (formName === '常态') {
        return `- 常态（第1~2章）：${rec.外貌}，着${rec.上装}，配${rec.下装}。`;
      }
      if (formName === '静默期') {
        return `- 静默期（第5~7章）：${rec.外貌}，着${rec.上装}，配${rec.下装}，获救后永久失语不可开口。`;
      }
      return `- ${formName}：${rec.外貌}；上装：${rec.上装}；下装：${rec.下装}；饰品：${rec.饰品}。`;
    });
    return [
      ...lines.slice(0, stageHeaderIdx + 1),
      ...cleanStageBullets,
      ...lines.slice(stageEndIdx),
    ].join('\n');
  }

  // 检查是否已存在幂等锚点「- 形态外观参考：」
  let refStart = -1;
  for (let i = stageHeaderIdx + 1; i < stageEndIdx; i += 1) {
    if (lines[i] === FORM_REF_BULLET_HEADER) {
      refStart = i;
      break;
    }
  }

  if (refStart >= 0) {
    let refEnd = refStart + 1;
    while (refEnd < stageEndIdx && /^  - /.test(lines[refEnd])) {
      refEnd += 1;
    }
    return [
      ...lines.slice(0, refStart),
      ...formRefLines,
      ...lines.slice(refEnd),
    ].join('\n');
  }

  return [
    ...lines.slice(0, stageEndIdx),
    ...formRefLines,
    ...lines.slice(stageEndIdx),
  ].join('\n');
}

function updateCharacterMarkdown(rawText, appearanceRec, formsMap, isBrief) {
  let next = rawText.replace(/\r\n?/g, '\n');
  const appBullets = appearanceRec.appearanceLines.map((line) => `- ${ensureTerminalPeriod(line)}`);
  const outfitBullets = [
    `- 上装：${ensureTerminalPeriod(appearanceRec.上装)}`,
    `- 下装：${ensureTerminalPeriod(appearanceRec.下装)}`,
    `- 饰品：${ensureTerminalPeriod(appearanceRec.饰品)}`,
  ];
  next = replaceTopListSection(next, '外貌', appBullets);
  next = replaceTopListSection(next, '服装', outfitBullets);
  if (formsMap && Object.keys(formsMap).length > 0) {
    next = upsertStageDiffFormReference(next, formsMap, isBrief);
  }
  return next;
}

/**
 * 轻量 JS 词法跳过工具：安全越过字符串字面量、模板字符串与注释。
 */
function skipJsTriviaAndStrings(src, idx) {
  const n = src.length;
  const ch = src[idx];
  const next = src[idx + 1];
  if (ch === "'" || ch === '"') {
    let j = idx + 1;
    while (j < n) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === ch) return j + 1;
      j += 1;
    }
    return n;
  }
  if (ch === '`') {
    let j = idx + 1;
    while (j < n) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === '`') return j + 1;
      j += 1;
    }
    return n;
  }
  if (ch === '/' && next === '/') {
    const nl = src.indexOf('\n', idx + 2);
    return nl < 0 ? n : nl + 1;
  }
  if (ch === '/' && next === '*') {
    const end = src.indexOf('*/', idx + 2);
    return end < 0 ? n : end + 2;
  }
  return -1;
}

function findMatchingDelimiter(src, openIdx, openCh, closeCh) {
  let depth = 0;
  let i = openIdx;
  while (i < src.length) {
    const jumped = skipJsTriviaAndStrings(src, i);
    if (jumped > 0) { i = jumped; continue; }
    if (src[i] === openCh) depth += 1;
    else if (src[i] === closeCh) {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  throw new Error(`未找到匹配的闭合分隔符 ${closeCh}（起始索引 ${openIdx}）`);
}

function findNamedArraySpan(src, propName) {
  const re = new RegExp(`(^|\\n)([ \\t]*)${propName}:\\s*(?:Object\\.freeze\\s*\\(\\s*)?\\[`, 'g');
  const m = re.exec(src);
  if (!m) throw new Error(`注册表文件中未找到 ${propName} 数组`);
  const bracketIdx = m.index + m[0].length - 1;
  const closeIdx = findMatchingDelimiter(src, bracketIdx, '[', ']');
  return { start: bracketIdx + 1, end: closeIdx };
}

function listTopLevelObjectsInArray(src, span) {
  const objs = [];
  let i = span.start;
  while (i < span.end) {
    const jumped = skipJsTriviaAndStrings(src, i);
    if (jumped > 0) { i = jumped; continue; }
    if (src[i] === '{') {
      const closeIdx = findMatchingDelimiter(src, i, '{', '}');
      objs.push({ start: i, end: closeIdx + 1 });
      i = closeIdx + 1;
      continue;
    }
    i += 1;
  }
  return objs;
}

/**
 * 在单个对象字面量文本（不含外层 Object.freeze）内替换或插入顶层属性（appearance / formAppearanceOverrides）。
 */
function upsertTopLevelPropertyInObject(objText, propName, valueJs, anchorPropNames) {
  // 扫描对象内顶层键（depth === 1）
  let depth = 0;
  let i = 0;
  const propSpans = new Map();
  let defaultPropIndent = '      ';

  while (i < objText.length) {
    const jumped = skipJsTriviaAndStrings(objText, i);
    if (jumped > 0) { i = jumped; continue; }
    const ch = objText[i];
    if (ch === '{' || ch === '[' || ch === '(') {
      depth += 1;
      i += 1;
      continue;
    }
    if (ch === '}' || ch === ']' || ch === ')') {
      depth -= 1;
      i += 1;
      continue;
    }
    if (depth === 1 && (i === 0 || objText[i - 1] === '\n')) {
      const lineEnd = objText.indexOf('\n', i);
      const lineSlice = objText.slice(i, lineEnd < 0 ? objText.length : lineEnd);
      const km = lineSlice.match(/^([ \t]*)([A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*)\s*:/);
      if (km) {
        const indent = km[1];
        const key = km[2];
        defaultPropIndent = indent;
        // 找到该属性的结尾（直到顶层逗号或对象闭括号）
        let j = i + km[0].length;
        let d = 1;
        while (j < objText.length) {
          const j2 = skipJsTriviaAndStrings(objText, j);
          if (j2 > 0) { j = j2; continue; }
          const c2 = objText[j];
          if (c2 === '{' || c2 === '[' || c2 === '(') d += 1;
          else if (c2 === '}' || c2 === ']' || c2 === ')') {
            d -= 1;
            if (d === 0) break;
          } else if (c2 === ',' && d === 1) {
            j += 1;
            break;
          }
          j += 1;
        }
        propSpans.set(key, { start: i, end: j, indent });
        i = j;
        continue;
      }
    }
    i += 1;
  }

  const existing = propSpans.get(propName);
  if (existing) {
    const rendered = `${existing.indent}${propName}: ${formatWithIndent(valueJs, existing.indent)},`;
    return objText.slice(0, existing.start) + rendered + objText.slice(existing.end);
  }

  for (const anchor of anchorPropNames) {
    const span = propSpans.get(anchor);
    if (span) {
      const rendered = `${span.indent}${propName}: ${formatWithIndent(valueJs, span.indent)},\n`;
      return objText.slice(0, span.start) + rendered + objText.slice(span.start);
    }
  }

  const closeBraceIdx = objText.lastIndexOf('}');
  const beforeClose = objText.slice(0, closeBraceIdx).replace(/[ \t]*$/, '');
  const needNewline = beforeClose.endsWith('\n') ? '' : '\n';
  const rendered = `${needNewline}${defaultPropIndent}${propName}: ${formatWithIndent(valueJs, defaultPropIndent)},\n`;
  return beforeClose + rendered + objText.slice(closeBraceIdx);
}

function formatWithIndent(builderOrStr, indent) {
  return typeof builderOrStr === 'function' ? builderOrStr(indent) : builderOrStr;
}

function extractTopLevelStringProp(objText, propName) {
  const re = new RegExp(`^([ \\t]*)${propName}:\\s*'([^']*)'`, 'm');
  const m = objText.match(re);
  return m ? m[2] : '';
}

function updateWorldRegistrySource(rawSrc, worldRecordsMap) {
  let src = rawSrc.replace(/\r\n?/g, '\n');

  const applyToArray = (arrayName, isProtagArray) => {
    const span = findNamedArraySpan(src, arrayName);
    const objs = listTopLevelObjectsInArray(src, span);
    const edits = [];

    for (const obj of objs) {
      const objText = src.slice(obj.start, obj.end);
      const id = extractTopLevelStringProp(objText, 'id');
      const charId = extractTopLevelStringProp(objText, 'charId') || id;
      const calRec = worldRecordsMap.get(charId);
      if (!calRec) continue;

      let updated = objText;
      updated = upsertTopLevelPropertyInObject(
        updated,
        'appearance',
        (indent) => formatAppearanceObjectJs(calRec.recommended, indent),
        isProtagArray ? ['starterEquipment', 'starterBag', 'summary'] : ['summary', 'phoneGreeting', 'goal'],
      );

      if (!isProtagArray && Object.keys(calRec.forms).length > 0) {
        updated = upsertTopLevelPropertyInObject(
          updated,
          'formAppearanceOverrides',
          (indent) => formatFormOverridesJs(calRec.forms, indent),
          ['formAvatars', 'formPortraits', 'appearance', 'summary'],
        );
      }

      if (updated !== objText) {
        edits.push({ start: obj.start, end: obj.end, replacement: updated });
      }
    }

    // 从后往前替换避免偏移错位
    for (let k = edits.length - 1; k >= 0; k -= 1) {
      const e = edits[k];
      src = src.slice(0, e.start) + e.replacement + src.slice(e.end);
    }
    return edits.length;
  };

  applyToArray('protagonists', true);
  applyToArray('characters', false);
  return src;
}

function indexCharacterWorldbooks() {
  const byId = new Map();
  for (const wId of WORLD_IDS) {
    const dir = path.join(ROOT_DIR, 'src', 'worldbook', 'worlds', wId, 'characters');
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
      const fullPath = path.join(dir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = parseCharacterFormatV1(raw, { comment: `[${wId}] ${file}` });
      const cid = parsed.meta?.id;
      if (!cid) continue;
      if (!byId.has(cid)) byId.set(cid, {});
      byId.get(cid)[parsed.archiveKind] = {
        path: fullPath,
        relPath: path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/'),
        file,
        raw,
        parsed,
      };
    }
  }
  return byId;
}

function parseCliArgs(argv) {
  let checkOnly = false;
  let inputPath = DEFAULT_CALIBRATION_PATH;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check' || arg === '--dry-run') {
      checkOnly = true;
    } else if (arg === '--input' && argv[i + 1]) {
      inputPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--input=')) {
      inputPath = path.resolve(arg.slice('--input='.length));
    }
  }
  return { checkOnly, inputPath };
}

export function runCalibrationSync({ checkOnly = false, inputPath = DEFAULT_CALIBRATION_PATH } = {}) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`找不到校准数据源文件: ${inputPath}`);
  }
  const calRaw = fs.readFileSync(inputPath, 'utf8').replace(/^\uFEFF/, '');
  const cal = JSON.parse(calRaw);
  if (cal?.schemaVersion !== 'ks-outfit-calibration-v1' || !cal.worlds) {
    throw new Error(`校准源 schema 不匹配: ${cal?.schemaVersion}`);
  }

  const wbById = indexCharacterWorldbooks();
  const changedFiles = [];
  const stats = {
    totalRecords: 0,
    multiFormChars: 0,
    totalForms: 0,
    detailUpdated: 0,
    briefUpdated: 0,
    registryUpdated: 0,
  };

  for (const wId of WORLD_IDS) {
    const arr = Array.isArray(cal.worlds[wId]) ? cal.worlds[wId] : [];
    const worldRecordsMap = new Map();

    for (const r of arr) {
      const cid = r.charId;
      stats.totalRecords += 1;
      const rec = toAppearanceRecord(
        applyCalibrationAntiSpoilerBlock(cid, r.recommended),
        `${cid}.recommended`,
      );
      const formsMap = {};
      if (r.forms && typeof r.forms === 'object') {
        const fkeys = Object.keys(r.forms);
        if (fkeys.length > 0) {
          stats.multiFormChars += 1;
          for (const fk of fkeys) {
            formsMap[fk] = toAppearanceRecord(
              applyCalibrationAntiSpoilerBlock(cid, r.forms[fk], fk),
              `${cid}.forms.${fk}`,
            );
            stats.totalForms += 1;
          }
        }
      }
      worldRecordsMap.set(cid, { charId: cid, name: r.name, recommended: rec, forms: formsMap });

      const wbPair = wbById.get(cid);
      if (!wbPair?.detail) {
        throw new Error(`缺少详版世界书文件: ${cid}`);
      }

      // 端 1：世界书详版
      const detailNext = updateCharacterMarkdown(wbPair.detail.raw, rec, formsMap, false);
      const detailOrigLf = wbPair.detail.raw.replace(/\r\n?/g, '\n');
      if (detailNext !== detailOrigLf || wbPair.detail.raw.includes('\r')) {
        changedFiles.push(wbPair.detail.relPath);
        stats.detailUpdated += 1;
        if (!checkOnly) {
          fs.writeFileSync(wbPair.detail.path, detailNext, 'utf8');
        }
      }

      // 端 2：世界书略版（凡存在配对略版）
      if (wbPair.brief) {
        const briefPublicForm = BRIEF_PUBLIC_FORM_BY_CHAR_ID[cid];
        const briefRec = briefPublicForm && formsMap[briefPublicForm] ? formsMap[briefPublicForm] : rec;
        const briefNext = updateCharacterMarkdown(wbPair.brief.raw, briefRec, formsMap, true);
        const briefOrigLf = wbPair.brief.raw.replace(/\r\n?/g, '\n');
        if (briefNext !== briefOrigLf || wbPair.brief.raw.includes('\r')) {
          changedFiles.push(wbPair.brief.relPath);
          stats.briefUpdated += 1;
          if (!checkOnly) {
            fs.writeFileSync(wbPair.brief.path, briefNext, 'utf8');
          }
        }
      }
    }

    // 端 3：世界注册表
    const regPath = path.join(ROOT_DIR, 'src', 'registry', 'worlds', `${wId}.mjs`);
    const regRel = path.relative(ROOT_DIR, regPath).replace(/\\/g, '/');
    const regRaw = fs.readFileSync(regPath, 'utf8');
    const regNext = updateWorldRegistrySource(regRaw, worldRecordsMap);
    const regOrigLf = regRaw.replace(/\r\n?/g, '\n');
    if (regNext !== regOrigLf || regRaw.includes('\r')) {
      changedFiles.push(regRel);
      stats.registryUpdated += 1;
      if (!checkOnly) {
        fs.writeFileSync(regPath, regNext, 'utf8');
      }
    }
  }

  return { checkOnly, changedFiles, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseCliArgs(process.argv.slice(2));
  const res = runCalibrationSync(args);
  if (args.checkOnly) {
    if (res.changedFiles.length > 0) {
      console.error(`[apply-outfit-calibration] 发现 ${res.changedFiles.length} 份文件与 3D 服饰校准源存在漂移：`);
      for (const f of res.changedFiles) console.error(`  - ${f}`);
      process.exit(1);
    }
    console.log(
      `[apply-outfit-calibration] --check 通过：${res.stats.totalRecords} 位女角色 / ${res.stats.multiFormChars} 位多形态（${res.stats.totalForms} 套）三端 0 漂移。`,
    );
  } else {
    console.log(
      `[apply-outfit-calibration] 同步完成：处理 ${res.stats.totalRecords} 位女角色 / ${res.stats.multiFormChars} 位多形态（${res.stats.totalForms} 套），变更 ${res.changedFiles.length} 份文件（详版 ${res.stats.detailUpdated}、略版 ${res.stats.briefUpdated}、注册表 ${res.stats.registryUpdated}）。`,
    );
  }
}
