/**
 * KinderSurprise（多世界角色卡框架）离线全量质量与安全门禁（纯 Node.js ESM，零第三方依赖）。
 * 八道硬门禁全部通过才返回退出码 0，并输出清晰的中文汇总表：
 *   Gate A: 清单与结构门禁（CCv3 / worldbook 绑定 / 12 正则 / 5 助手脚本 / 零残余占位符 / 单份 KS_REGISTRY 注入门禁 / 四源版本一致 / 4 世界注册与 maps+经济基准契约校验）
 *   Gate B: JS 语法与安全门禁（0 High：5 份汇编脚本编译 + 零危险 DOM/eval/通配符 postMessage/静默改正则 + 单源 MVU + 零异度残留 + 外部图床白名单 + 零私密路径/密钥）
 *   Gate C: CSS 前缀污染门禁（禁止裸 .loading-details / .thinking-description / .shimmer-effect / @keyframes shimmer）
 *   Gate D: 世界书角色标准格式 v1 与防误触发关键词门禁（元信息 / detail||brief / 多行外貌服装 / 双轨装备 / 严禁裸单字汉字与≤2字母ASCII主键 / 禁止副本兜底函数）
 *   Gate E: 离线 EJS 渲染测试（零依赖 EJS 解释器执行 0010 公共函数 + 全部 EJS 条目，校验 0001 压缩 YAML 伪只读键 & 0005-0008 空闲 0 Token & 零 ST 宏陷阱 & detached-this 活跃夹具 & 0003 世界线剔除 0 开销夹具）
 *   Gate F: 正则编译与 ReDoS 静态/对抗审计（12 条正则全量编译 + 嵌套量词静态扫描 + 5000 字恶意输入 <50ms + #5/#9 嵌套 div 开局壳洁净剥离）
 *   Gate G: 去「奇趣」/Demo 清零与玩家面防剧透去行话门禁（全量 src/ 与组装卡 JSON 零「奇趣」/demo-hub/DEMO-* + 玩家面注册表零作者行话与剧透词）
 *   Gate H: 双域图床、角色双端立绘分家、零孤儿键与反向跨界池门禁（portraits/portraitsWide/scenes 三桶双域唯一 + 全角色 avatarUrl/portraitUrl/portraitWideUrl/form* 白名单与 portraitKind 枚举 + 零孤儿键校验 + 4 世界反向跨界结缘池零本世界泄漏）
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { isDeepStrictEqual } from 'node:util';
import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assembleCardFromSrc, buildCard, buildWorldbook, DEFAULT_PATHS, ROOT_DIR } from './build.mjs';
import { verifyLocalCloudDir } from './publish-cloud.mjs';
import {
  KS_CLOUD_WB_STAMP_UID,
  KS_CLOUD_WB_STAMP_COMMENT,
  KS_WB_IMPLICIT_KEYS,
  ccv3EntryToTavernHelperEntry,
  verifyLosslessWorldbookEntry,
  parseCloudStampEntry,
} from '../src/scripts/shared/worldbook-shard-codec.js';
import {
  hasDirectorMetaParen,
  sanitizePlayerFacingProfileText,
  parseCharacterFormatV1,
  resolveCharacterFormAppearance,
} from '../src/scripts/shared/character-parser.js';

const __filename = fileURLToPath(import.meta.url);

const TEXT_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.json', '.md', '.txt', '.html', '.htm', '.css', '.svg', '.yaml', '.yml',
]);

const SINGLE_SOURCE_MVU_URL = 'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js';

const XENOBLADE_LEFTOVERS = [
  { label: 'xbw-', pattern: /xbw-/i },
  { label: '__XBW_', pattern: /__XBW_/i },
  { label: 'xenoblade-world:', pattern: /xenoblade-world:/i },
  { label: 'wikia.nocookie', pattern: /wikia\.nocookie/i },
  { label: '诺彭金币', pattern: /诺彭金币/ },
  { label: '核心水晶', pattern: /核心水晶/ },
  { label: '御刃者契合度', pattern: /御刃者契合度/ },
  { label: 'aegis_whisper', pattern: /aegis_whisper/i },
  { label: 'monado_vision', pattern: /monado_vision/i },
];

export const PRIMARY_MEDIA_URL_RE = /^https:\/\/pic\.91qubaobao\.com\/i\/[A-Za-z0-9_-]+\.(?:png|jpg|jpeg|webp|gif)$/i;
export const APPROVED_MEDIA_URL_RE = /^https:\/\/(?:pic\.91qubaobao\.com|img\.ghuaoi\.cc\.cd)\/i\/[A-Za-z0-9_-]+\.(?:png|jpg|jpeg|webp|gif)$/i;

export const ALLOWED_PORTRAIT_KINDS = Object.freeze(['standing', 'headshot', 'splash']);
const ALLOWED_PORTRAIT_KIND_SET = new Set(ALLOWED_PORTRAIT_KINDS);

export const REQUIRED_OFFICIAL_WORLD_IDS = Object.freeze([
  'silver-palace',
  'eminence-in-shadow',
  'arknights-endfield',
  'mushoku-tensei',
]);

const STAGE3_MEDIA_MIN_COUNTS = Object.freeze({
  'silver-palace': Object.freeze({ portraits: 22, scenes: 4 }),
  'eminence-in-shadow': Object.freeze({ portraits: 26, scenes: 3 }),
  'arknights-endfield': Object.freeze({ portraits: 24, scenes: 4 }),
  'mushoku-tensei': Object.freeze({ portraits: 34, scenes: 3 }),
});

const COMPILED_REGISTRY_DECL_RE = /\bconst\s+KS_REGISTRY\s*=\s*Object\.freeze\s*\(/g;
const HYDRATE_CALL_RE = /\bhydrateCompactRegistry\s*\(/g;
const CLOUD_FORBIDDEN_HOST_RE = /91qubaobao\.com/i;
const CLOUD_LOADER_PLACEHOLDER_RE = /__KS_(?:SCRIPT_KEY|DISPLAY_NAME|CARD_VERSION|VERIFY_TOKEN)__/;
const CLOUD_CARD_JSON_MAX_BYTES = 400 * 1024;
const CLOUD_CARD_PNG_MAX_BYTES = 1_000_000;
const CLOUD_LOADERS_TOTAL_MAX_BYTES = 44 * 1024;
const CLOUD_LOADER_SINGLE_MAX_BYTES = 11 * 1024;
const OFFLINE_CARD_PNG_MAX_BYTES = Math.floor(15.0 * 1024 * 1024);
const REQUIRED_CLOUD_SCRIPT_KEYS = Object.freeze(['opening', 'console', 'zod', 'phone']);
const EXPECTED_CLOUD_WB_EMBEDDED_COUNT = 17;
const EXPECTED_CLOUD_WB_CORE_COUNT = 16;
const EXPECTED_CLOUD_WB_SHARD_COUNTS = Object.freeze({
  core: 16,
  'silver-palace': 65,
  'eminence-in-shadow': 91,
  'arknights-endfield': 114,
  'mushoku-tensei': 108,
});
const EXPECTED_CLOUD_WB_TOTAL_COUNT = 394;
const NATIVE_BLOCKING_DIALOG_RE = /\b(?:window|globalThis|self)\s*\.\s*(?:confirm|alert|prompt)\s*\(/;

const EXTERNAL_IMAGE_URL_RE = /https?:\/\/[^\s"'`<>)\]}]+\.(?:png|jpe?g|webp|gif|bmp|avif)(?:[?#][^\s"'`<>)\]}]*)?/gi;
const MEDIA_SSOT_FILES = new Set([
  'src/registry/media-urls.mjs',
  'src/scripts/shared/media-helper.js',
]);

const DE_QIQU_AND_DEMO_RULES = [
  { label: '禁词「奇趣」', pattern: /奇趣/ },
  { label: 'Demo 世界残留 demo-hub', pattern: /\bdemo-hub\b/i },
  { label: 'Demo 条目残留 DEMO-CHAR-', pattern: /\bDEMO-CHAR-/ },
  { label: 'Demo 条目残留 DEMO-LOC-', pattern: /\bDEMO-LOC-/ },
  { label: 'Demo 条目残留 DEMO-MAP-', pattern: /\bDEMO-MAP-/ },
  { label: 'Demo 条目残留 DEMO-EDGE-/RULE-/RES-/BNT-/GACHA-/C01', pattern: /\bDEMO-(?:EDGE|RULE|RES|BNT|GACHA|C01)\b/ },
];

const ST_REGEX_KEY_RE = /^\/[\s\S]+\/[dgimsuvy]*$/;
const BARE_SINGLE_CJK_RE = /^[\u4e00-\u9fff]$/;
const BARE_SHORT_ASCII_RE = /^[A-Za-z]{1,2}$/;

const PLAYER_FACING_JARGON_RULES = [
  { label: '详略配对', pattern: /详略配对/ },
  { label: '单详条目', pattern: /单详条目/ },
  { label: '前四幕严禁', pattern: /前四幕严禁/ },
  { label: '后期登基', pattern: /后期登基/ },
  { label: 'Route A', pattern: /Route\s*A/i },
  { label: '双子严格互斥', pattern: /双子严格互斥/ },
  { label: '燃烧属性谐振输出', pattern: /燃烧属性谐振输出/ },
];

/**
 * 校验单条世界书条目的主关键词卫生（Shift-Left AI-01）：
 * - 即使 selective=true，亦严禁裸单字汉字（/^[\u4e00-\u9fff]$/）与裸 1~2 字母 ASCII（/^[A-Za-z]{1,2}$/）主键；
 * - 允许显式正则键（如 /\bNu\b/）；
 * - 其他单字符非正则主键仍须 selective=true 且具备非空 secondary_keys。
 */
export function validateWorldbookEntryKeys(entry) {
  const errors = [];
  const comment = String(entry?.comment || '');
  const primaryKeys = Array.isArray(entry?.keys)
    ? entry.keys
    : (Array.isArray(entry?.key) ? entry.key : []);
  const secondaryKeys = Array.isArray(entry?.secondary_keys)
    ? entry.secondary_keys.filter((k) => String(k ?? '').trim().length > 0)
    : [];
  const isSelective = entry?.selective === true;

  for (const rawKey of primaryKeys) {
    const trimmed = String(rawKey ?? '').trim();
    if (!trimmed) continue;
    if (ST_REGEX_KEY_RE.test(trimmed)) continue;

    if (BARE_SINGLE_CJK_RE.test(trimmed)) {
      errors.push(
        `[防误触发-AI01] 世界书条目 id=${entry?.id} (${comment}) 禁止裸单字汉字主键 "${trimmed}"（即使 selective=true 亦可能因中文无词边界误触发，请改用无歧义多字称谓或边界正则）`
      );
      continue;
    }

    if (BARE_SHORT_ASCII_RE.test(trimmed)) {
      errors.push(
        `[防误触发-AI01] 世界书条目 id=${entry?.id} (${comment}) 禁止裸 1~2 字母 ASCII 主键 "${trimmed}"（请改用边界正则如 /\\b${trimmed}\\b/ 或更长无歧义关键词）`
      );
      continue;
    }

    const codepointLen = [...trimmed].length;
    if (codepointLen === 1 && !(isSelective && secondaryKeys.length > 0)) {
      errors.push(
        `[防误触发] 世界书条目 id=${entry?.id} (${comment}) 存在无二级词保护的单字主键 "${trimmed}"（须设为 selective=true 且提供非空 secondary_keys）`
      );
    }
  }

  return errors;
}

/**
 * 校验全量世界的 Route-A 章节世界书条目 comment 均包含 KS_REGISTRY 中对应的防剧透 chapter.title（Shift-Left R2-AI-02）。
 */
export function validateChapterWorldbookComments(registrySnapshot, wbEntries) {
  const errors = [];
  let checkedChapters = 0;
  const entryById = new Map((Array.isArray(wbEntries) ? wbEntries : []).map((e) => [e?.id, e]));
  const worldList = Array.isArray(registrySnapshot?.worldList) ? registrySnapshot.worldList : [];

  for (let wi = 0; wi < worldList.length; wi++) {
    const world = worldList[wi];
    const wId = world?.id || `worldList[${wi}]`;
    const chapters = Array.isArray(world?.chapters) ? world.chapters : [];

    for (let ci = 0; ci < chapters.length; ci++) {
      const ch = chapters[ci];
      const chId = ch?.id || `chapters[${ci}]`;
      const expectedTitle = String(ch?.title || '').trim();
      const wbId = ch?.wbId;
      checkedChapters++;

      if (wbId === undefined || wbId === null) {
        errors.push(`[章节标题一致-R2AI02] 世界 "${wId}" 章节 ${chId} 缺少 wbId`);
        continue;
      }
      const entry = entryById.get(wbId);
      if (!entry) {
        errors.push(`[章节标题一致-R2AI02] 世界 "${wId}" 章节 ${chId} 引用的世界书 wbId=${wbId} 不存在`);
        continue;
      }
      const comment = String(entry.comment || '');
      if (!expectedTitle) {
        errors.push(`[章节标题一致-R2AI02] 世界 "${wId}" 章节 ${chId} (wbId=${wbId}) 的注册表 title 为空`);
        continue;
      }
      if (!comment.includes(expectedTitle)) {
        errors.push(
          `[章节标题一致-R2AI02] 世界 "${wId}" 章节 ${chId} (wbId=${wbId}) 世界书 comment=${JSON.stringify(comment)} 未包含注册表防剧透标题 ${JSON.stringify(expectedTitle)}`
        );
      }
    }
  }

  return { errors, checkedChapters };
}

/**
 * 校验注册表中面向玩家的文案字段（Shift-Left AI-03），拦截内部作者行话与剧透提示词。
 */
export function validatePlayerFacingRegistryCopy(registrySnapshot) {
  const errors = [];
  let checkedFields = 0;

  const inspectText = (fieldPath, rawVal) => {
    if (typeof rawVal !== 'string' || rawVal.length === 0) return;
    checkedFields++;
    for (const rule of PLAYER_FACING_JARGON_RULES) {
      if (rule.pattern.test(rawVal)) {
        errors.push(
          `[防剧透/去行话-AI03] ${fieldPath} 命中禁用词 "${rule.label}"（内容: ${JSON.stringify(rawVal.slice(0, 80))}）`
        );
      }
    }
  };

  const inspectCharacter = (basePath, ch) => {
    if (!ch || typeof ch !== 'object') return;
    inspectText(`${basePath}.publicCodename`, ch.publicCodename);
    inspectText(`${basePath}.publicIdentityTag`, ch.publicIdentityTag);
    inspectText(`${basePath}.phoneGreeting`, ch.phoneGreeting);
    if (Array.isArray(ch.roleTags)) {
      for (let ti = 0; ti < ch.roleTags.length; ti++) {
        inspectText(`${basePath}.roleTags[${ti}]`, ch.roleTags[ti]);
      }
    } else {
      inspectText(`${basePath}.roleTags`, ch.roleTags);
    }
  };

  const seenCharIds = new Set();
  const worldList = Array.isArray(registrySnapshot?.worldList) ? registrySnapshot.worldList : [];
  for (let wi = 0; wi < worldList.length; wi++) {
    const world = worldList[wi];
    const wId = world?.id || `worldList[${wi}]`;

    if (Array.isArray(world?.chapters)) {
      for (let ci = 0; ci < world.chapters.length; ci++) {
        const chp = world.chapters[ci];
        inspectText(`worlds.${wId}.chapters[${ci}].title`, chp?.title);
      }
    }

    if (Array.isArray(world?.characters)) {
      for (let ci = 0; ci < world.characters.length; ci++) {
        const ch = world.characters[ci];
        const cid = ch?.id || `characters[${ci}]`;
        seenCharIds.add(cid);
        inspectCharacter(`worlds.${wId}.characters.${cid}`, ch);
      }
    }

    if (Array.isArray(world?.protagonists)) {
      for (let pi = 0; pi < world.protagonists.length; pi++) {
        const p = world.protagonists[pi];
        inspectText(`worlds.${wId}.protagonists[${pi}].summary`, p?.summary);
      }
    }
  }

  if (registrySnapshot?.characters && typeof registrySnapshot.characters === 'object') {
    for (const [cid, ch] of Object.entries(registrySnapshot.characters)) {
      if (seenCharIds.has(cid)) continue;
      inspectCharacter(`characters.${cid}`, ch);
    }
  }

  return { errors, checkedFields };
}

const PRIVACY_AND_SECRET_RULES = [
  { label: '本地用户路径 (C:\\Users\\...)', pattern: /[A-Za-z]:\\Users\\/i },
  { label: '本地用户路径 (C:/Users/...)', pattern: /[A-Za-z]:\/Users\//i },
  { label: '本地工程绝对路径 (G:\\AntiGravity\\...)', pattern: /G:\\AntiGravity\\/i },
  { label: '本地工程绝对路径 (G:/AntiGravity/...)', pattern: /G:\/AntiGravity\//i },
  { label: 'GitHub PAT 密钥 (ghp_)', pattern: /\bghp_[A-Za-z0-9_]{6,}/ },
  { label: 'GitHub OAuth 密钥 (gho_)', pattern: /\bgho_[A-Za-z0-9_]{6,}/ },
  { label: 'API Secret Key (sk-)', pattern: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}/ },
  { label: 'Google API Key (AIza)', pattern: /\bAIza[0-9A-Za-z_-]{6,}/ },
];

const FORBIDDEN_CODE_RULES = [
  { label: 'innerHTML', pattern: /(?:\.\s*innerHTML\b|\[\s*['"]innerHTML['"]\s*\])/ },
  { label: 'outerHTML', pattern: /(?:\.\s*outerHTML\b|\[\s*['"]outerHTML['"]\s*\])/ },
  { label: 'insertAdjacentHTML', pattern: /\binsertAdjacentHTML\s*\(/ },
  { label: 'document.write', pattern: /\bdocument\s*\.\s*write(?:ln)?\s*\(/ },
  { label: 'eval()', pattern: /(?<![.\w$])eval\s*\(/ },
  { label: 'new Function()', pattern: /\bnew\s+Function\s*\(/ },
  { label: "postMessage(..., '*')", pattern: /\bpostMessage\s*\([^;\n)]*,\s*['"]\*['"]\s*\)/ },
  { label: 'ensureCardRegexAllowed', pattern: /\bensureCardRegexAllowed\b/ },
  { label: 'character_allowed_regex', pattern: /\bcharacter_allowed_regex\b/ },
];

const CSS_POLLUTION_RULES = [
  { label: '裸选择器 .loading-details', pattern: /(?<![A-Za-z0-9_-])\.loading-details(?![A-Za-z0-9_-])/ },
  { label: '裸选择器 .thinking-description', pattern: /(?<![A-Za-z0-9_-])\.thinking-description(?![A-Za-z0-9_-])/ },
  { label: '裸选择器 .shimmer-effect', pattern: /(?<![A-Za-z0-9_-])\.shimmer-effect(?![A-Za-z0-9_-])/ },
  { label: '裸动画 @keyframes shimmer', pattern: /@keyframes\s+shimmer\b/ },
];

const HTML_BARE_CLASS_RE = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const BARE_FORBIDDEN_CLASS_TOKENS = new Set(['loading-details', 'thinking-description', 'shimmer-effect']);

function relToRoot(absPath) {
  return path.relative(ROOT_DIR, absPath).replace(/\\/g, '/');
}

const ROOT_TRACKABLE_DOTFILES = new Set(['.gitignore', '.gitattributes', '.env.example', 'LICENSE']);

function collectRootTrackableFiles(rootDir) {
  if (!fs.existsSync(rootDir)) return [];
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  const out = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example') || name.endsWith('.log')) {
      continue;
    }
    const ext = path.extname(name).toLowerCase();
    if (TEXT_EXTENSIONS.has(ext) || ROOT_TRACKABLE_DOTFILES.has(name)) {
      out.push(path.join(rootDir, name));
    }
  }
  return out;
}

function collectTextFiles(dirPath, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  const stat = fs.statSync(dirPath);
  if (stat.isFile()) {
    const ext = path.extname(dirPath).toLowerCase();
    if (TEXT_EXTENSIONS.has(ext)) out.push(dirPath);
    return out;
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectTextFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext)) {
        out.push(full);
      }
    }
  }
  return out;
}

function findLineNumber(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

/**
 * 保留换行符与字符串/正则字面量，精准剥离 JS 单行与块级注释，避免误报注释中的说明文字。
 */
function stripJsComments(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  let lastNonWsToken = '';

  const canStartRegex = (tok) =>
    tok === '' ||
    '([,{;:=!&|?+-*%^~<>'.includes(tok) ||
    tok === 'return' ||
    tok === 'case' ||
    tok === 'typeof' ||
    tok === 'void' ||
    tok === 'delete' ||
    tok === 'in' ||
    tok === 'of' ||
    tok === 'instanceof' ||
    tok === 'throw' ||
    tok === 'new' ||
    tok === '=>';

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';

    // Single or double quoted string
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        const c = source[i];
        out += c;
        i++;
        if (c === '\\' && i < len) {
          out += source[i];
          i++;
        } else if (c === quote) {
          break;
        }
      }
      lastNonWsToken = 'STR';
      continue;
    }

    // Template literal (preserve contents intact for security checks)
    if (ch === '`') {
      out += ch;
      i++;
      while (i < len) {
        const c = source[i];
        out += c;
        i++;
        if (c === '\\' && i < len) {
          out += source[i];
          i++;
        } else if (c === '`') {
          break;
        }
      }
      lastNonWsToken = 'TPL';
      continue;
    }

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Block comment (preserve newlines for accurate line numbers)
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len) {
        if (source[i] === '*' && i + 1 < len && source[i + 1] === '/') {
          i += 2;
          break;
        }
        if (source[i] === '\n') out += '\n';
        i++;
      }
      continue;
    }

    // Regex literal
    if (ch === '/' && canStartRegex(lastNonWsToken)) {
      out += ch;
      i++;
      let inClass = false;
      while (i < len) {
        const c = source[i];
        out += c;
        i++;
        if (c === '\\' && i < len) {
          out += source[i];
          i++;
        } else if (c === '[') {
          inClass = true;
        } else if (c === ']') {
          inClass = false;
        } else if (c === '/' && !inClass) {
          break;
        } else if (c === '\n') {
          break;
        }
      }
      lastNonWsToken = 'REGEX';
      continue;
    }

    // Identifiers / keywords
    if (/[A-Za-z_$]/.test(ch)) {
      let ident = ch;
      i++;
      while (i < len && /[A-Za-z0-9_$]/.test(source[i])) {
        ident += source[i];
        i++;
      }
      out += ident;
      lastNonWsToken = ident;
      continue;
    }

    // Arrow =>
    if (ch === '=' && next === '>') {
      out += '=>';
      i += 2;
      lastNonWsToken = '=>';
      continue;
    }

    out += ch;
    if (!/\s/.test(ch)) {
      lastNonWsToken = ch;
    }
    i++;
  }

  return out;
}

function stripHtmlAndCssComments(source) {
  return source
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function runNodeCheck(filePath) {
  try {
    execFileSync(process.execPath, ['--check', filePath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true, error: null };
  } catch (err) {
    const stderr = (err.stderr || err.message || '').toString().trim();
    return { ok: false, error: stderr };
  }
}

function isLikelyEsm(jsCode) {
  const stripped = stripJsComments(jsCode);
  return /^\s*(?:import\s+(?:['"]|[\w*{])|export\s+(?:default\b|const\b|let\b|var\b|function\b|async\s+function\b|class\b|\{))/m.test(
    stripped
  );
}

/**
 * 解析 SillyTavern 正则字符串（`/pattern/flags` 或裸模式字符串）。
 */
export function compileStRegex(findRegex) {
  if (typeof findRegex !== 'string' || findRegex.length === 0) {
    throw new Error('findRegex 必须为非空字符串');
  }
  if (findRegex.startsWith('/')) {
    const lastSlash = findRegex.lastIndexOf('/');
    if (lastSlash > 0) {
      const pattern = findRegex.slice(1, lastSlash);
      const flags = findRegex.slice(lastSlash + 1);
      if (/^[dgimsuvy]*$/.test(flags)) {
        return {
          regex: new RegExp(pattern, flags),
          pattern,
          flags,
        };
      }
    }
  }
  return {
    regex: new RegExp(findRegex, 'g'),
    pattern: findRegex,
    flags: 'g',
  };
}

/**
 * 静态检测危险嵌套量词 / 前瞻内嵌套量词（ReDoS 静态审计）。
 */
function auditRegexStaticRedos(pattern) {
  const issues = [];

  // Strip escaped chars and character classes [...] so inner chars don't confuse group scanning
  let clean = '';
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\') {
      if (!inClass) clean += '\\' + (pattern[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
      clean += '[]';
      continue;
    }
    if (ch === ']' && inClass) {
      inClass = false;
      continue;
    }
    if (!inClass) clean += ch;
  }

  // 1) Direct stacked unbounded quantifiers like ++, **, +*, *+ (excluding lazy ??)
  if (/(?<!\\)[+*]\s*[+*]/.test(clean)) {
    issues.push('存在直接堆叠的无界量词（如 ++ / ** / *+）');
  }

  // 2) Scan parenthesized groups: flag groups containing unbounded quantifiers followed by an outer unbounded quantifier,
  //    EXCEPT clearly disjoint quoted-attribute alternations like (?:"..."|'...'|[^'">])*
  const stack = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '(') {
      const isLookaround = clean.slice(i, i + 3) === '(?=' || clean.slice(i, i + 3) === '(?!';
      stack.push({ start: i, isLookaround });
    } else if (ch === ')' && stack.length > 0) {
      const grp = stack.pop();
      const body = clean.slice(grp.start + 1, i);
      const after = clean.slice(i + 1);
      const outerQuant = /^([+*]|\{\d+,\s*\})/.exec(after);
      const innerHasWildcardQuant = /(?:(?<!\\)\.[+*]|\\s[+*]|\[\][+*])/.test(body);

      if (grp.isLookaround && /\([^()]*[+*][^()]*\)[+*]/.test(body)) {
        issues.push(`前瞻断言内部存在嵌套无界量词: ${clean.slice(grp.start, Math.min(clean.length, i + 8)).slice(0, 80)}`);
      } else if (outerQuant && innerHasWildcardQuant) {
        // Allow strictly disjoint quoted-attribute / single-char alternation groups: (?:"[]*"|'[]*'|[])*
        const isDisjointAttrGroup = /^\?:(?:"\[\]\*"\|'\[\]\*'|\[\]\|?)+$/.test(body);
        // Allow provably O(N) tempered single-char tag guard whose only inner \s* is anchored between literal <\/tag and > (disjoint whitespace intervals)
        const isAnchoredTemperedTagGuard =
          /^\?:\(\?!<(?:\\\d+|\\k<[^>]+>|[A-Za-z_][A-Za-z0-9_:-]*)>\|<\\\/(?:\\\d+|\\k<[^>]+>|[A-Za-z_][A-Za-z0-9_:-]*)\\s\*>\)\[\]$/.test(
            body
          );
        if (!isDisjointAttrGroup && !isAnchoredTemperedTagGuard) {
          issues.push(`重复分组内部含无界量词（潜在 ReDoS）: ${clean.slice(grp.start, Math.min(clean.length, i + 4)).slice(0, 80)}`);
        }
      }
    }
  }

  return issues;
}

/**
 * 轻量级零依赖 EJS 编译器与沙箱求值器（支持 <% %>, <%_ _%>, <%- %>, <%= %>, <%# %>, <%%, -%>, @@generate_before）。
 */
function stripPromptTemplateDirectives(raw) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let start = 0;
  while (start < lines.length && /^\s*@@[A-Za-z0-9_-]+(?:\s.*)?$/.test(lines[start])) {
    start++;
  }
  return lines.slice(start).join('\n');
}

function inspectEjsMacroTraps(templateText) {
  const traps = [];
  const tagRe = /<%(%|#|-|=|_)?([\s\S]*?)([-_])?%>/g;
  let m;
  while ((m = tagRe.exec(templateText)) !== null) {
    if (m[1] === '%') continue; // literal <%%
    const body = m[2] || '';
    const macroIdx = body.search(/\{\{|\}\}/);
    if (macroIdx !== -1) {
      const absIdx = m.index + macroIdx;
      traps.push({
        line: findLineNumber(templateText, absIdx),
        snippet: body.slice(Math.max(0, macroIdx - 12), macroIdx + 24).replace(/\n/g, '\\n'),
      });
    }
  }
  return traps;
}

function compileEjsTemplate(rawTemplate) {
  const source = stripPromptTemplateDirectives(rawTemplate);
  const tagRe = /(<%%)|<%([#\-=_])?([\s\S]*?)([-_])?%>/g;
  const tokens = [];
  let cursor = 0;
  let match;

  while ((match = tagRe.exec(source)) !== null) {
    if (match.index > cursor) {
      tokens.push({ type: 'text', value: source.slice(cursor, match.index) });
    }
    if (match[1] === '<%%') {
      tokens.push({ type: 'text', value: '<%' });
    } else {
      tokens.push({
        type: 'tag',
        prefix: match[2] || '',
        body: match[3] || '',
        suffix: match[4] || '',
      });
    }
    cursor = tagRe.lastIndex;
  }
  if (cursor < source.length) {
    tokens.push({ type: 'text', value: source.slice(cursor) });
  }

  // Apply EJS whitespace slurping (<%_ trims preceding line whitespace, _%> trims following whitespace, -%> trims one newline)
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type !== 'tag') continue;
    if (tok.prefix === '_' && i > 0 && tokens[i - 1].type === 'text') {
      tokens[i - 1].value = tokens[i - 1].value.replace(/[ \t]*$/, '');
    }
    if (tok.suffix === '_' && i + 1 < tokens.length && tokens[i + 1].type === 'text') {
      tokens[i + 1].value = tokens[i + 1].value.replace(/^[ \t]*\r?\n/, '').replace(/^[ \t]*/, '');
    } else if (tok.suffix === '-' && i + 1 < tokens.length && tokens[i + 1].type === 'text') {
      tokens[i + 1].value = tokens[i + 1].value.replace(/^\r?\n/, '');
    }
  }

  let js = 'let __out = "";\nconst __append = (v) => { if (v !== undefined && v !== null) __out += String(v); };\n';
  js += 'const __escapeHtml = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\'/g, "&#39;");\n';

  for (const tok of tokens) {
    if (tok.type === 'text') {
      if (tok.value.length > 0) {
        js += `;__append(${JSON.stringify(tok.value)});\n`;
      }
      continue;
    }
    if (tok.prefix === '#') {
      continue;
    }
    if (tok.prefix === '-') {
      const expr = tok.body.trim().replace(/;+\s*$/, '');
      js += `;__append(${expr});\n`;
    } else if (tok.prefix === '=') {
      const expr = tok.body.trim().replace(/;+\s*$/, '');
      js += `;__append(__escapeHtml(${expr}));\n`;
    } else {
      js += `${tok.body}\n`;
    }
  }

  js += 'return __out;\n';
  return js;
}

const ALLOWED_MAP_KINDS = new Set(['clean', 'labeled', 'topology']);

const FORBIDDEN_MAP_ASSET_URL_RULES = [
  { label: '外部图床 wikia.nocookie', pattern: /wikia\.nocookie/i },
  { label: '危险协议 javascript:', pattern: /javascript\s*:/i },
  { label: '危险协议 vbscript:', pattern: /vbscript\s*:/i },
  { label: '本地 file: 协议', pattern: /^file\s*:/i },
  { label: '本地盘符绝对路径 (C:\\ / G:\\)', pattern: /(?<![A-Za-z])[A-Za-z]:[\\/]/ },
];

/**
 * 校验注册表中每个世界的 `maps: []` 槽位契约（Stage 1.5 Deliverable 2）。
 * @param {object} registrySnapshot
 * @returns {{ errors: string[], worldCount: number, mapCount: number }}
 */
export function validateWorldMaps(registrySnapshot) {
  const errors = [];
  const worldList = registrySnapshot?.worldList;
  if (!Array.isArray(worldList) || worldList.length === 0) {
    errors.push('[地图槽位] KS_REGISTRY.worldList 必须为非空数组');
    return { errors, worldCount: 0, mapCount: 0 };
  }

  let mapCount = 0;
  const mergedMaps = registrySnapshot?.maps && typeof registrySnapshot.maps === 'object' && !Array.isArray(registrySnapshot.maps)
    ? registrySnapshot.maps
    : null;

  for (let wi = 0; wi < worldList.length; wi++) {
    const world = worldList[wi];
    const wLabel = String(world?.id || `worldList[${wi}]`);

    if (!Array.isArray(world?.maps)) {
      errors.push(`[地图槽位] 世界 "${wLabel}" 缺少必填数组字段 maps`);
      continue;
    }
    if (world.maps.length === 0) {
      errors.push(`[地图槽位] 世界 "${wLabel}" 的 maps 数组不能为空（至少需声明 1 张地图/拓扑槽位）`);
      continue;
    }

    const seenMapIds = new Set();
    for (let mi = 0; mi < world.maps.length; mi++) {
      const m = world.maps[mi];
      const mCtx = `世界 "${wLabel}" maps[${mi}]`;
      if (!m || typeof m !== 'object' || Array.isArray(m)) {
        errors.push(`[地图槽位] ${mCtx} 必须为普通对象`);
        continue;
      }

      mapCount++;
      const mapId = typeof m.id === 'string' ? m.id.trim() : '';
      if (!mapId) {
        errors.push(`[地图槽位] ${mCtx} 缺少非空字符串 id`);
      } else if (seenMapIds.has(mapId)) {
        errors.push(`[地图槽位] 世界 "${wLabel}" 出现重复的地图 id: "${mapId}"`);
      } else {
        seenMapIds.add(mapId);
        if (mergedMaps && !Object.prototype.hasOwnProperty.call(mergedMaps, mapId)) {
          errors.push(`[地图槽位] 地图 "${mapId}" 未同步汇总到 KS_REGISTRY.maps`);
        }
      }

      const mapLabel = mapId ? `${mCtx}(${mapId})` : mCtx;

      if (typeof m.name !== 'string' || m.name.trim().length === 0) {
        errors.push(`[地图槽位] ${mapLabel} 缺少非空字符串 name`);
      }

      if (typeof m.kind !== 'string' || !ALLOWED_MAP_KINDS.has(m.kind)) {
        errors.push(
          `[地图槽位] ${mapLabel} kind 非法: ${JSON.stringify(m.kind)}（仅允许 clean | labeled | topology）`
        );
      }

      if (typeof m.assetUrl !== 'string') {
        errors.push(`[地图槽位] ${mapLabel} assetUrl 必须为字符串`);
      } else if (m.assetUrl.trim().length > 0) {
        const trimmedUrl = m.assetUrl.trim();
        for (const rule of FORBIDDEN_MAP_ASSET_URL_RULES) {
          if (rule.pattern.test(trimmedUrl)) {
            errors.push(`[地图槽位] ${mapLabel} assetUrl 命中禁用规则 ${rule.label}: ${JSON.stringify(m.assetUrl)}`);
          }
        }
        if (/^https?:\/\//i.test(trimmedUrl) && !APPROVED_MEDIA_URL_RE.test(trimmedUrl)) {
          errors.push(
            `[地图槽位] ${mapLabel} assetUrl 必须使用已批准的个人图床 /i/ 地址（pic.91qubaobao.com 或 img.ghuaoi.cc.cd），实际: ${JSON.stringify(m.assetUrl)}`
          );
        }
      }

      const nodeIds = new Set();
      if (!Array.isArray(m.nodes)) {
        errors.push(`[地图槽位] ${mapLabel} nodes 必须为数组`);
      } else {
        for (let ni = 0; ni < m.nodes.length; ni++) {
          const node = m.nodes[ni];
          const nCtx = `${mapLabel}.nodes[${ni}]`;
          if (!node || typeof node !== 'object' || Array.isArray(node)) {
            errors.push(`[地图槽位] ${nCtx} 必须为对象`);
            continue;
          }
          const nodeId = typeof node.id === 'string' ? node.id.trim() : '';
          const nodeName = typeof node.name === 'string' ? node.name.trim() : '';
          if (!nodeId) {
            errors.push(`[地图槽位] ${nCtx} 缺少非空字符串 id`);
          } else if (nodeIds.has(nodeId)) {
            errors.push(`[地图槽位] ${mapLabel} 出现重复节点 id: "${nodeId}"`);
          } else {
            nodeIds.add(nodeId);
          }
          if (!nodeName) {
            errors.push(`[地图槽位] ${nCtx} 缺少非空字符串 name`);
          }
        }
      }

      if (!Array.isArray(m.edges)) {
        errors.push(`[地图槽位] ${mapLabel} edges 必须为数组`);
      } else {
        for (let ei = 0; ei < m.edges.length; ei++) {
          const edge = m.edges[ei];
          const eCtx = `${mapLabel}.edges[${ei}]`;
          if (!edge || typeof edge !== 'object' || Array.isArray(edge)) {
            errors.push(`[地图槽位] ${eCtx} 必须为对象`);
            continue;
          }
          const fromId = typeof edge.from === 'string' ? edge.from.trim() : '';
          const toId = typeof edge.to === 'string' ? edge.to.trim() : '';
          if (!fromId || !nodeIds.has(fromId)) {
            errors.push(`[地图槽位] ${eCtx} from 引用了不存在的节点 id: ${JSON.stringify(edge.from)}`);
          }
          if (!toId || !nodeIds.has(toId)) {
            errors.push(`[地图槽位] ${eCtx} to 引用了不存在的节点 id: ${JSON.stringify(edge.to)}`);
          }
        }
      }

      if (typeof m.attribution !== 'string') {
        errors.push(`[地图槽位] ${mapLabel} attribution 必须为字符串`);
      }
    }
  }

  return { errors, worldCount: worldList.length, mapCount };
}

/**
 * 校验 Stage 3.1 跨世界统一经济标尺（economyBenchmark）与全部 4 部正式世界的货币汇率、钱包名、资产页面配置、物价表及开局装备/资产预案契约。
 * @param {object} registrySnapshot
 */
export function validateEconomySchema(registrySnapshot) {
  const errors = [];
  let priceGuideTotal = 0;
  let equipmentTotal = 0;
  let assetsTotal = 0;

  const bench = registrySnapshot?.economyBenchmark;
  if (!bench || typeof bench !== 'object' || Array.isArray(bench)) {
    errors.push('[经济基准] KS_REGISTRY 缺少必填对象 economyBenchmark');
  } else {
    if (bench.id !== 'standard_credit') {
      errors.push(`[经济基准] economyBenchmark.id 必须为 "standard_credit"，实际为 ${JSON.stringify(bench.id)}`);
    }
    if (bench.symbol !== '◈') {
      errors.push(`[经济基准] economyBenchmark.symbol 必须为 "◈"，实际为 ${JSON.stringify(bench.symbol)}`);
    }
    if (bench.allowDecimal !== true) {
      errors.push(`[经济基准] economyBenchmark.allowDecimal 必须为 true，实际为 ${JSON.stringify(bench.allowDecimal)}`);
    }
    if (bench.crossBeaconCredits !== 1000) {
      errors.push(`[经济基准] economyBenchmark.crossBeaconCredits 必须为 1000，实际为 ${JSON.stringify(bench.crossBeaconCredits)}`);
    }
    if (typeof bench.name !== 'string' || bench.name.trim().length === 0) {
      errors.push('[经济基准] economyBenchmark.name 必须为非空字符串');
    }
  }

  const worldList = Array.isArray(registrySnapshot?.worldList) ? registrySnapshot.worldList : [];
  const worldsById = new Map(worldList.filter((w) => w?.id).map((w) => [w.id, w]));

  for (const requiredWorldId of REQUIRED_OFFICIAL_WORLD_IDS) {
    const world = worldsById.get(requiredWorldId) || registrySnapshot?.worlds?.[requiredWorldId];
    if (!world || typeof world !== 'object') {
      errors.push(`[经济配置] 缺少正式世界 "${requiredWorldId}"，无法校验经济契约`);
      continue;
    }

    const wCtx = `世界 "${requiredWorldId}"`;

    // 1. currency.primaryCreditRate > 0 & specialCurrencies[].creditRate > 0
    const cur = world.currency;
    if (!cur || typeof cur !== 'object') {
      errors.push(`[经济配置] ${wCtx} 缺少 currency 对象`);
    } else {
      if (typeof cur.primaryCreditRate !== 'number' || !Number.isFinite(cur.primaryCreditRate) || cur.primaryCreditRate <= 0) {
        errors.push(`[经济配置] ${wCtx} currency.primaryCreditRate 必须为 > 0 的有限数值，实际为 ${JSON.stringify(cur.primaryCreditRate)}`);
      }
      if (!Array.isArray(cur.specialCurrencies) || cur.specialCurrencies.length === 0) {
        errors.push(`[经济配置] ${wCtx} currency.specialCurrencies 必须为非空数组`);
      } else {
        for (let si = 0; si < cur.specialCurrencies.length; si++) {
          const sc = cur.specialCurrencies[si];
          const scLabel = `${wCtx} specialCurrencies[${si}](${sc?.id || '?'})`;
          if (!sc || typeof sc !== 'object') {
            errors.push(`[经济配置] ${scLabel} 必须为对象`);
            continue;
          }
          if (typeof sc.creditRate !== 'number' || !Number.isFinite(sc.creditRate) || sc.creditRate <= 0) {
            errors.push(`[经济配置] ${scLabel} creditRate 必须为 > 0 的有限数值，实际为 ${JSON.stringify(sc.creditRate)}`);
          } else if (sc.id === 'cross_beacon' && sc.creditRate !== 1000) {
            errors.push(`[经济配置] ${scLabel} cross_beacon.creditRate 必须为 1000，实际为 ${JSON.stringify(sc.creditRate)}`);
          }
        }
      }
    }

    // 2. walletAppName
    if (typeof world.walletAppName !== 'string' || world.walletAppName.trim().length === 0) {
      errors.push(`[经济配置] ${wCtx} 缺少非空字符串 walletAppName`);
    }

    // 3. assetPageConfig
    const apc = world.assetPageConfig;
    if (!apc || typeof apc !== 'object' || Array.isArray(apc)) {
      errors.push(`[经济配置] ${wCtx} 缺少对象 assetPageConfig`);
    } else {
      if (typeof apc.title !== 'string' || apc.title.trim().length === 0) {
        errors.push(`[经济配置] ${wCtx} assetPageConfig.title 必须为非空字符串`);
      }
      if (typeof apc.subtitle !== 'string' || apc.subtitle.trim().length === 0) {
        errors.push(`[经济配置] ${wCtx} assetPageConfig.subtitle 必须为非空字符串`);
      }
      if (
        !Array.isArray(apc.categories) ||
        apc.categories.length === 0 ||
        apc.categories.some((c) => typeof c !== 'string' || c.trim().length === 0)
      ) {
        errors.push(`[经济配置] ${wCtx} assetPageConfig.categories 必须为非空字符串数组`);
      }
    }

    // 4. priceGuide (>= 6 tiers)
    if (!Array.isArray(world.priceGuide) || world.priceGuide.length < 6) {
      errors.push(
        `[经济配置] ${wCtx} priceGuide 至少需包含 6 档物价，实际 ${Array.isArray(world.priceGuide) ? world.priceGuide.length : typeof world.priceGuide}`
      );
    } else {
      priceGuideTotal += world.priceGuide.length;
      for (let pi = 0; pi < world.priceGuide.length; pi++) {
        const row = world.priceGuide[pi];
        const rCtx = `${wCtx} priceGuide[${pi}]`;
        if (!row || typeof row !== 'object') {
          errors.push(`[经济配置] ${rCtx} 必须为对象`);
          continue;
        }
        if (typeof row.tier !== 'string' || !row.tier.trim()) {
          errors.push(`[经济配置] ${rCtx} 缺少非空 tier`);
        }
        if (typeof row.item !== 'string' || !row.item.trim()) {
          errors.push(`[经济配置] ${rCtx} 缺少非空 item`);
        }
        if (typeof row.localPrice !== 'string' || !row.localPrice.trim()) {
          errors.push(`[经济配置] ${rCtx} 缺少非空 localPrice`);
        }
        const validEst =
          (typeof row.creditEstimate === 'string' && row.creditEstimate.trim().length > 0) ||
          (typeof row.creditEstimate === 'number' && Number.isFinite(row.creditEstimate) && row.creditEstimate > 0);
        if (!validEst) {
          errors.push(`[经济配置] ${rCtx} 缺少有效 creditEstimate`);
        }
      }
    }

    // 5. starterEquipmentCatalog (>= 6 items)
    if (!Array.isArray(world.starterEquipmentCatalog) || world.starterEquipmentCatalog.length < 6) {
      errors.push(
        `[经济配置] ${wCtx} starterEquipmentCatalog 至少需包含 6 件装备预案，实际 ${Array.isArray(world.starterEquipmentCatalog) ? world.starterEquipmentCatalog.length : typeof world.starterEquipmentCatalog}`
      );
    } else {
      equipmentTotal += world.starterEquipmentCatalog.length;
      const seenEqIds = new Set();
      for (let ei = 0; ei < world.starterEquipmentCatalog.length; ei++) {
        const eq = world.starterEquipmentCatalog[ei];
        const eCtx = `${wCtx} starterEquipmentCatalog[${ei}]`;
        if (!eq || typeof eq !== 'object') {
          errors.push(`[经济配置] ${eCtx} 必须为对象`);
          continue;
        }
        const eqId = typeof eq.id === 'string' ? eq.id.trim() : '';
        if (!eqId) {
          errors.push(`[经济配置] ${eCtx} 缺少非空 id`);
        } else if (seenEqIds.has(eqId)) {
          errors.push(`[经济配置] ${eCtx} 存在重复 id "${eqId}"`);
        } else {
          seenEqIds.add(eqId);
        }
        if (typeof eq.name !== 'string' || !eq.name.trim()) {
          errors.push(`[经济配置] ${eCtx} 缺少非空 name`);
        }
        if (typeof eq.slot !== 'string' || !eq.slot.trim()) {
          errors.push(`[经济配置] ${eCtx} 缺少非空 slot`);
        }
        if (typeof eq.value !== 'number' || !Number.isFinite(eq.value) || eq.value < 0) {
          errors.push(`[经济配置] ${eCtx} value 必须为非负有限数值，实际为 ${JSON.stringify(eq.value)}`);
        }
      }
    }

    // 6. starterAssetsCatalog (>= 4 assets)
    if (!Array.isArray(world.starterAssetsCatalog) || world.starterAssetsCatalog.length < 4) {
      errors.push(
        `[经济配置] ${wCtx} starterAssetsCatalog 至少需包含 4 套资产预案，实际 ${Array.isArray(world.starterAssetsCatalog) ? world.starterAssetsCatalog.length : typeof world.starterAssetsCatalog}`
      );
    } else {
      assetsTotal += world.starterAssetsCatalog.length;
      const seenAssetIds = new Set();
      for (let ai = 0; ai < world.starterAssetsCatalog.length; ai++) {
        const asset = world.starterAssetsCatalog[ai];
        const aCtx = `${wCtx} starterAssetsCatalog[${ai}]`;
        if (!asset || typeof asset !== 'object') {
          errors.push(`[经济配置] ${aCtx} 必须为对象`);
          continue;
        }
        const aId = typeof asset.id === 'string' ? asset.id.trim() : '';
        if (!aId) {
          errors.push(`[经济配置] ${aCtx} 缺少非空 id`);
        } else if (seenAssetIds.has(aId)) {
          errors.push(`[经济配置] ${aCtx} 存在重复 id "${aId}"`);
        } else {
          seenAssetIds.add(aId);
        }
        if (typeof asset.name !== 'string' || !asset.name.trim()) {
          errors.push(`[经济配置] ${aCtx} 缺少非空 name`);
        }
        if (typeof asset.category !== 'string' || !asset.category.trim()) {
          errors.push(`[经济配置] ${aCtx} 缺少非空 category`);
        }
        if (typeof asset.type !== 'string' || !asset.type.trim()) {
          errors.push(`[经济配置] ${aCtx} 缺少非空 type`);
        }
        if (typeof asset.value !== 'number' || !Number.isFinite(asset.value) || asset.value < 0) {
          errors.push(`[经济配置] ${aCtx} value 必须为非负有限数值，实际为 ${JSON.stringify(asset.value)}`);
        }
        if (
          typeof asset.periodicIncome !== 'number' ||
          !Number.isFinite(asset.periodicIncome) ||
          asset.periodicIncome < 0
        ) {
          errors.push(`[经济配置] ${aCtx} periodicIncome 必须为非负有限数值，实际为 ${JSON.stringify(asset.periodicIncome)}`);
        }
        if (typeof asset.periodDays !== 'number' || !Number.isFinite(asset.periodDays) || asset.periodDays < 1) {
          errors.push(`[经济配置] ${aCtx} periodDays 必须为 >= 1 的有限数值，实际为 ${JSON.stringify(asset.periodDays)}`);
        }
      }
    }
  }

  return {
    errors,
    worldCount: REQUIRED_OFFICIAL_WORLD_IDS.length,
    priceGuideTotal,
    equipmentTotal,
    assetsTotal,
  };
}

function extractInitVarCardVersion(initVarContent) {
  const m = String(initVarContent || '').match(
    /^[ \t]*卡版本\s*[:：]\s*(?:'([^'\r\n]+)'|"([^"\r\n]+)"|([^\s#\r\n]+))/m
  );
  if (!m) return '';
  return String(m[1] ?? m[2] ?? m[3] ?? '').trim();
}

function stripYamlScalarQuotes(raw) {
  const trimmed = String(raw ?? '').trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function extractInitVarWorldDefaults(initVarContent) {
  const lines = String(initVarContent || '').split(/\r?\n/);
  const result = {
    worldId: '',
    chapterNum: null,
    chapterName: '',
    locationId: '',
    locationName: '',
    timePoint: '',
  };
  let inWorld = false;
  let inLocation = false;

  for (const line of lines) {
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue;
    const indentMatch = line.match(/^([ \t]*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    const trimmed = line.trim();

    if (indent === 0) {
      inWorld = /^世界\s*[:：]\s*$/.test(trimmed);
      inLocation = false;
      continue;
    }
    if (!inWorld) continue;

    if (indent <= 2) {
      inLocation = false;
      const kv = trimmed.match(/^([^:：]+?)\s*[:：]\s*(.*)$/);
      if (!kv) continue;
      const key = kv[1].trim();
      const val = stripYamlScalarQuotes(kv[2]);
      if (key === '作品ID') result.worldId = val;
      else if (key === '章节号') {
        const n = Number(val);
        result.chapterNum = Number.isFinite(n) ? Math.trunc(n) : null;
      } else if (key === '章节名') result.chapterName = val;
      else if (key === '时间点') result.timePoint = val;
      else if (key === '地点' && !val) inLocation = true;
      continue;
    }

    if (inLocation) {
      const kv = trimmed.match(/^([^:：]+?)\s*[:：]\s*(.*)$/);
      if (!kv) continue;
      const key = kv[1].trim();
      const val = stripYamlScalarQuotes(kv[2]);
      if (key === 'id') result.locationId = val;
      else if (key === '显示名') result.locationName = val;
    }
  }

  return result;
}

function normalizeChapterTitleForCompare(title) {
  return String(title || '').replace(/[\s·•・\-—:：]+/g, '').trim();
}

/**
 * 校验各世界 defaultChapter / defaultTime / defaultLocation 与 chapters[] 的一致性，
 * 以及 0004_id4_世界初始设定.md ([InitVar]) 与默认世界默认章节的一致性（含白银之城默认第 2 章 SP-C02 门禁）。
 */
export function validateDefaultChapterParity(registrySnapshot, initVarContent = '') {
  const errors = [];
  let checkedWorlds = 0;

  const worldList = Array.isArray(registrySnapshot?.worldList) ? registrySnapshot.worldList : [];
  for (const world of worldList) {
    if (!world || typeof world !== 'object') continue;
    checkedWorlds++;
    const wId = world.id || '(unknown)';
    const chapters = Array.isArray(world.chapters) ? world.chapters : [];
    if (!chapters.length) {
      errors.push(`[默认章节] 世界 "${wId}" 缺少 chapters 数组`);
      continue;
    }
    const defNum = Number(world.defaultChapter);
    if (!Number.isFinite(defNum) || defNum < 1) {
      errors.push(`[默认章节] 世界 "${wId}" 的 defaultChapter 非法: ${JSON.stringify(world.defaultChapter)}`);
      continue;
    }
    const matched = chapters.find((ch) => Number(ch?.num) === defNum);
    if (!matched) {
      errors.push(
        `[默认章节] 世界 "${wId}" 的 defaultChapter=${defNum} 未匹配任何 chapters[].num（可用: ${chapters.map((c) => c?.num).join(',')}）`
      );
      continue;
    }
    if (world.defaultLocation?.id && matched.defaultLocation?.id && world.defaultLocation.id !== matched.defaultLocation.id) {
      errors.push(
        `[默认章节] 世界 "${wId}" defaultLocation.id (${world.defaultLocation.id}) 与默认章节 #${defNum} (${matched.defaultLocation.id}) 不一致`
      );
    }
    if (world.defaultTime && matched.defaultTime && world.defaultTime !== matched.defaultTime) {
      errors.push(
        `[默认章节] 世界 "${wId}" defaultTime (${world.defaultTime}) 与默认章节 #${defNum} (${matched.defaultTime}) 不一致`
      );
    }
    if (wId === 'silver-palace') {
      if (defNum !== 2) {
        errors.push(`[默认章节] 白银之城 (silver-palace) defaultChapter 应为 2 (SP-C02)，实际为 ${defNum}`);
      }
      const spC01 = chapters.find((c) => c?.id === 'SP-C01' && Number(c?.num) === 1 && Number(c?.wbId) === 200);
      const spC02 = chapters.find((c) => c?.id === 'SP-C02' && Number(c?.num) === 2 && Number(c?.wbId) === 201);
      if (!spC01) {
        errors.push('[默认章节] 白银之城必须保留序章 SP-C01 (num: 1, wbId: 200) 供玩家自由切换');
      }
      if (!spC02) {
        errors.push('[默认章节] 白银之城缺少默认第一章 SP-C02 (num: 2, wbId: 201)');
      }
    }
  }

  const defaultWorldId = String(registrySnapshot?.meta?.defaultWorldId || 'silver-palace').trim();
  const defaultWorld = registrySnapshot?.worlds?.[defaultWorldId] || worldList.find((w) => w?.id === defaultWorldId) || null;
  if (initVarContent && defaultWorld) {
    const initWorld = extractInitVarWorldDefaults(initVarContent);
    const defCh = (Array.isArray(defaultWorld.chapters) ? defaultWorld.chapters : []).find(
      (c) => Number(c?.num) === Number(defaultWorld.defaultChapter)
    );
    if (initWorld.worldId && initWorld.worldId !== defaultWorld.id) {
      errors.push(
        `[初始设定一致] 0004_InitVar 世界.作品ID (${initWorld.worldId}) 与默认世界 (${defaultWorld.id}) 不一致`
      );
    }
    if (initWorld.chapterNum === null) {
      errors.push('[初始设定一致] 0004_InitVar 缺少可解析的 世界.章节号');
    } else if (initWorld.chapterNum !== Number(defaultWorld.defaultChapter)) {
      errors.push(
        `[初始设定一致] 0004_InitVar 世界.章节号 (${initWorld.chapterNum}) 与默认世界 "${defaultWorld.id}" defaultChapter (${defaultWorld.defaultChapter}) 不一致`
      );
    }
    const expectedLocId = defaultWorld.defaultLocation?.id || defCh?.defaultLocation?.id || '';
    if (expectedLocId && initWorld.locationId !== expectedLocId) {
      errors.push(
        `[初始设定一致] 0004_InitVar 世界.地点.id (${initWorld.locationId || '(空)'}) 与默认章节地点 (${expectedLocId}) 不一致`
      );
    }
    const expectedTime = defaultWorld.defaultTime || defCh?.defaultTime || '';
    if (expectedTime && initWorld.timePoint !== expectedTime) {
      errors.push(
        `[初始设定一致] 0004_InitVar 世界.时间点 (${initWorld.timePoint || '(空)'}) 与默认章节时间 (${expectedTime}) 不一致`
      );
    }
    const expectedTitle = defCh?.title || '';
    if (
      expectedTitle &&
      initWorld.chapterName &&
      normalizeChapterTitleForCompare(initWorld.chapterName) !== normalizeChapterTitleForCompare(expectedTitle)
    ) {
      errors.push(
        `[初始设定一致] 0004_InitVar 世界.章节名 (${initWorld.chapterName}) 与默认章节标题 (${expectedTitle}) 不一致`
      );
    }
  }

  return { errors, checkedWorlds };
}

/**
 * 校验编译后全卡 5 份 Tavern Helper 脚本中 `const KS_REGISTRY = Object.freeze(` 恰好出现 1 次且仅位于 `01_ks_opening.js`（Shift-Left 单份注册表去重门禁）。
 * @param {Array<{ id?: string, name?: string, content?: string }>} thScripts
 * @param {{ scripts?: Array<{ id?: string, name?: string, contentFile?: string }> } | null} scriptsManifest
 */
export function validateSingleRegistryInjection(thScripts, scriptsManifest = null) {
  const errors = [];
  const scripts = Array.isArray(thScripts) ? thScripts : [];
  const manifestById = new Map();
  const manifestByName = new Map();
  for (const item of Array.isArray(scriptsManifest?.scripts) ? scriptsManifest.scripts : []) {
    if (item?.id) manifestById.set(item.id, item.contentFile || '');
    if (item?.name) manifestByName.set(item.name, item.contentFile || '');
  }

  const matchedScripts = [];
  let totalOccurrences = 0;

  for (let i = 0; i < scripts.length; i++) {
    const sc = scripts[i];
    const code = stripJsComments(String(sc?.content || ''));
    COMPILED_REGISTRY_DECL_RE.lastIndex = 0;
    const matches = code.match(COMPILED_REGISTRY_DECL_RE);
    const count = matches ? matches.length : 0;
    if (count > 0) {
      totalOccurrences += count;
      const contentFile = manifestById.get(sc?.id) || manifestByName.get(sc?.name) || '';
      matchedScripts.push({
        index: i,
        id: sc?.id || '',
        name: sc?.name || `script[${i}]`,
        contentFile,
        count,
      });
    }
  }

  if (totalOccurrences === 0) {
    errors.push(
      '[KS_REGISTRY单份去重] 编译后全卡脚本未检测到 const KS_REGISTRY = Object.freeze(（必须仅在 01_ks_opening.js 出现恰好 1 次）'
    );
  } else if (totalOccurrences !== 1 || matchedScripts.length !== 1) {
    const detail = matchedScripts
      .map((s) => `${s.contentFile || s.name} (${s.count}次)`)
      .join(', ');
    errors.push(
      `[KS_REGISTRY单份去重] 编译后全卡脚本中 const KS_REGISTRY = Object.freeze( 应恰好出现 1 次且仅在 01_ks_opening.js，实际共 ${totalOccurrences} 次: ${detail}`
    );
  } else {
    const only = matchedScripts[0];
    const isOpeningByFile = only.contentFile
      ? path.posix.basename(only.contentFile) === '01_ks_opening.js'
      : String(only.name || '') === 'KS_Opening';
    if (!isOpeningByFile) {
      errors.push(
        `[KS_REGISTRY单份去重] 唯一注入 const KS_REGISTRY = Object.freeze( 的脚本必须为 01_ks_opening.js，实际为 ${only.contentFile || only.name}`
      );
    }
  }

  return {
    errors,
    totalOccurrences,
    ownerScript: matchedScripts.length === 1 ? (matchedScripts[0].contentFile || matchedScripts[0].name) : '',
    matchedScripts,
  };
}

export const ALLOWED_VARIANT_GROUPS = Object.freeze([
  'wardrobe',
  'wardrobe_alt',
  'wardrobe_alluring',
  'moment_mood',
  'masked_sfw',
  'intimate_preview',
  'intimate_s1',
  'intimate_s2',
  'intimate_s3',
]);
const ALLOWED_VARIANT_GROUP_SET = new Set(ALLOWED_VARIANT_GROUPS);
const INTIMATE_VARIANT_GROUP_SET = new Set([
  'intimate_preview',
  'intimate_s1',
  'intimate_s2',
  'intimate_s3',
]);
const ENDMIN_REQUIRED_MASK_PAIR_KEYS = Object.freeze(['base', 'alt', 'bath', 's1', 's2', 's3']);

/**
 * 校验四世界双域图床注册模块 `src/registry/media-urls.mjs`（portraits 竖版/官图 + portraitsWide 16:9 横版高清 + scenes 场景 + 可选 variant 桶，主域正则 + 备域推导 + 全局唯一性 + 零撞名）。
 */
export function validateStage2MediaUrls(mediaMod) {
  const errors = [];
  const hosts = mediaMod?.KS_MEDIA_HOSTS;
  const urls = mediaMod?.KS_MEDIA_URLS;

  if (!hosts || hosts.primary !== 'https://pic.91qubaobao.com' || hosts.fallback !== 'https://img.ghuaoi.cc.cd') {
    errors.push(
      `[图床配置] KS_MEDIA_HOSTS 必须声明 primary="https://pic.91qubaobao.com" 与 fallback="https://img.ghuaoi.cc.cd"`
    );
  }
  if (!urls || typeof urls !== 'object') {
    errors.push('[图床配置] src/registry/media-urls.mjs 缺少对象导出 KS_MEDIA_URLS');
    return { errors, portraitCount: 0, widePortraitCount: 0, sceneCount: 0, totalCount: 0, worldCounts: {} };
  }

  let portraitCount = 0;
  let widePortraitCount = 0;
  let sceneCount = 0;
  const seenUrls = new Map();
  const worldCounts = {};

  for (const requiredWorld of REQUIRED_OFFICIAL_WORLD_IDS) {
    if (!Object.prototype.hasOwnProperty.call(urls, requiredWorld)) {
      errors.push(`[图床配置] KS_MEDIA_URLS 缺少必填正式世界 "${requiredWorld}"`);
    }
  }

  const requiredBuckets = [
    ['portraits', 'portrait'],
    ['portraitsWide', 'wide'],
    ['scenes', 'scene'],
  ];
  const optionalBuckets = [
    ['variantPortraits', 'portrait'],
    ['variantPortraitsWide', 'wide'],
  ];

  for (const [worldId, group] of Object.entries(urls)) {
    if (!group || typeof group !== 'object') {
      errors.push(`[图床配置] KS_MEDIA_URLS["${worldId}"] 必须为对象`);
      continue;
    }
    worldCounts[worldId] = { portraits: 0, portraitsWide: 0, scenes: 0 };
    const seenKeysInWorld = new Map();
    const activeBuckets = [
      ...requiredBuckets,
      ...optionalBuckets.filter(([bName]) => Object.prototype.hasOwnProperty.call(group, bName)),
    ];
    for (const [bucketName, counterKey] of activeBuckets) {
      const map = group[bucketName];
      if (!map || typeof map !== 'object' || Array.isArray(map)) {
        errors.push(`[图床配置] KS_MEDIA_URLS["${worldId}"].${bucketName} 必须为对象`);
        continue;
      }
      for (const [fileKey, urlVal] of Object.entries(map)) {
        const ctx = `${worldId}.${bucketName}["${fileKey}"]`;
        if (seenKeysInWorld.has(fileKey)) {
          errors.push(`[图床撞名] 世界 "${worldId}" 存在重复资源键 "${fileKey}"：${seenKeysInWorld.get(fileKey)} 与 ${ctx}`);
        } else {
          seenKeysInWorld.set(fileKey, ctx);
        }
        if (counterKey === 'portrait') {
          portraitCount++;
          worldCounts[worldId].portraits++;
        } else if (counterKey === 'wide') {
          widePortraitCount++;
          worldCounts[worldId].portraitsWide++;
        } else {
          sceneCount++;
          worldCounts[worldId].scenes++;
        }

        if (typeof urlVal !== 'string' || !PRIMARY_MEDIA_URL_RE.test(urlVal)) {
          errors.push(
            `[图床URL] ${ctx} 不符合主域格式 ^https://pic.91qubaobao.com/i/<name>.<ext>$: ${JSON.stringify(urlVal)}`
          );
          continue;
        }
        if (hosts?.primary && hosts?.fallback) {
          const fallbackUrl = urlVal.replace(hosts.primary, hosts.fallback);
          if (!APPROVED_MEDIA_URL_RE.test(fallbackUrl)) {
            errors.push(`[图床URL] ${ctx} 推导的备域双链不合法: ${JSON.stringify(fallbackUrl)}`);
          }
        }
        if (seenUrls.has(urlVal)) {
          errors.push(`[图床URL] 重复的图片 URL (${urlVal})：${seenUrls.get(urlVal)} 与 ${ctx}`);
        } else {
          seenUrls.set(urlVal, ctx);
        }
      }
    }

    const minSpec = STAGE3_MEDIA_MIN_COUNTS[worldId];
    if (minSpec) {
      if (worldCounts[worldId].portraits < minSpec.portraits) {
        errors.push(
          `[图床数量] 世界 "${worldId}" 竖版/立绘数不足：期望 >= ${minSpec.portraits}，实际 ${worldCounts[worldId].portraits}`
        );
      }
      if (worldCounts[worldId].portraitsWide < 1) {
        errors.push(
          `[图床数量] 世界 "${worldId}" 横版立绘桶 portraitsWide 不能为空（期望 >= 1，实际 ${worldCounts[worldId].portraitsWide}）`
        );
      }
      if (worldCounts[worldId].scenes < minSpec.scenes) {
        errors.push(
          `[图床数量] 世界 "${worldId}" 场景图数不足：期望 >= ${minSpec.scenes}，实际 ${worldCounts[worldId].scenes}`
        );
      }
    }
  }

  const totalCount = portraitCount + widePortraitCount + sceneCount;
  if (portraitCount < 106) {
    errors.push(
      `[图床数量] 4 世界注册竖版/官图立绘总数不足：期望 >= 106（白银 22 + 影实 26 + 终末地 24 + 无职 34），实际 ${portraitCount}`
    );
  }
  if (widePortraitCount < REQUIRED_OFFICIAL_WORLD_IDS.length) {
    errors.push(
      `[图床数量] 4 世界注册横版立绘总数不足：期望 >= ${REQUIRED_OFFICIAL_WORLD_IDS.length}，实际 ${widePortraitCount}`
    );
  }
  if (sceneCount < 14) {
    errors.push(
      `[图床数量] 4 世界注册场景图总数不足：期望 >= 14（白银 4 + 影实 3 + 终末地 4 + 无职 3），实际 ${sceneCount}`
    );
  }
  if (totalCount < 120) {
    errors.push(`[图床数量] 4 世界注册媒体总数不足：期望 >= 120，实际 ${totalCount}`);
  }

  return { errors, portraitCount, widePortraitCount, sceneCount, totalCount, worldCounts };
}

export const validateMediaUrls = validateStage2MediaUrls;

/**
 * 校验 KS_MEDIA_URLS 零孤儿键门禁：
 * 扫描 `src/registry/worlds/*.mjs`（剥离注释后）对全部 `portraits` / `portraitsWide` / `scenes` 键的引用，
 * 并可选交叉核对编译后 `registrySnapshot`，拦截任何未被世界注册表引用的僵尸/旧试点孤儿键。
 */
export function validateMediaOrphans(mediaMod, { worldsDir, registrySnapshot = null } = {}) {
  const errors = [];
  let checkedKeys = 0;
  let orphanCount = 0;

  const urls = mediaMod?.KS_MEDIA_URLS;
  if (!urls || typeof urls !== 'object') {
    errors.push('[图床孤儿] 缺少 KS_MEDIA_URLS 对象');
    return { errors, checkedKeys, orphanCount };
  }

  const resolvedWorldsDir = worldsDir || path.join(DEFAULT_PATHS.srcDir, 'registry', 'worlds');
  if (!fs.existsSync(resolvedWorldsDir)) {
    errors.push(`[图床孤儿] 找不到世界注册表目录: ${relToRoot(resolvedWorldsDir)}`);
    return { errors, checkedKeys, orphanCount };
  }

  const worldSources = new Map();
  let allWorldsSource = '';
  const mjsFiles = fs
    .readdirSync(resolvedWorldsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.mjs'))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  for (const fileName of mjsFiles) {
    const worldId = fileName.slice(0, -'.mjs'.length);
    const raw = fs.readFileSync(path.join(resolvedWorldsDir, fileName), 'utf8');
    const stripped = stripJsComments(raw);
    worldSources.set(worldId, stripped);
    allWorldsSource += `\n${stripped}`;
  }

  const snapText = registrySnapshot && typeof registrySnapshot === 'object'
    ? JSON.stringify(registrySnapshot)
    : null;

  for (const [worldId, group] of Object.entries(urls)) {
    if (!group || typeof group !== 'object') continue;
    const targetSrc = worldSources.has(worldId) ? worldSources.get(worldId) : allWorldsSource;
    const srcLabel = worldSources.has(worldId)
      ? `src/registry/worlds/${worldId}.mjs`
      : 'src/registry/worlds/*.mjs';

    for (const bucketName of ['portraits', 'portraitsWide', 'scenes', 'variantPortraits', 'variantPortraitsWide']) {
      const map = group[bucketName];
      if (!map || typeof map !== 'object' || Array.isArray(map)) continue;
      for (const [fileKey, urlVal] of Object.entries(map)) {
        checkedKeys++;
        const isReferencedInSource =
          targetSrc.includes(`'${fileKey}'`) ||
          targetSrc.includes(`"${fileKey}"`) ||
          targetSrc.includes(`\`${fileKey}\``);
        if (!isReferencedInSource) {
          orphanCount++;
          errors.push(
            `[图床孤儿键] KS_MEDIA_URLS["${worldId}"].${bucketName}["${fileKey}"] 未在 ${srcLabel} 中被引用（禁止残留未用/旧试点孤儿键）`
          );
          continue;
        }
        if (snapText !== null && typeof urlVal === 'string' && urlVal && !snapText.includes(urlVal)) {
          orphanCount++;
          errors.push(
            `[图床孤儿URL] KS_MEDIA_URLS["${worldId}"].${bucketName}["${fileKey}"] 未出现在编译后 KS_REGISTRY 快照中（疑似死代码引用）`
          );
        }
      }
    }
  }

  return { errors, checkedKeys, orphanCount };
}

/**
 * 校验 KS_REGISTRY 中所有角色、主角预设与跨界池角色的头像/双端立绘分家字段：
 * - avatarUrl / portraitUrl / portraitWideUrl / formAvatars[*] / formPortraits[*] / formPortraitsWide[*] 凡非空均必须符合双域图床白名单（APPROVED_MEDIA_URL_RE）；
 * - portraitKind 仅允许 'standing' | 'headshot' | 'splash'。
 * @param {object} registrySnapshot
 */
export function validateRegistryCharacterVisuals(registrySnapshot) {
  const errors = [];
  let checkedCharacters = 0;
  let checkedUrls = 0;
  let standingCount = 0;
  let splitAvatarPortraitCount = 0;
  let wideCharacterCount = 0;

  if (!registrySnapshot || typeof registrySnapshot !== 'object') {
    errors.push('[角色视觉] KS_REGISTRY 快照缺失或非法');
    return { errors, checkedCharacters, checkedUrls, standingCount, splitAvatarPortraitCount, wideCharacterCount };
  }

  const checkUrlField = (ctx, value) => {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value !== 'string') {
      errors.push(`[角色视觉] ${ctx} 必须为字符串 URL，实际类型: ${typeof value}`);
      return '';
    }
    const trimmed = value.trim();
    if (!trimmed) return '';
    checkedUrls++;
    if (!APPROVED_MEDIA_URL_RE.test(trimmed)) {
      errors.push(
        `[角色视觉] ${ctx} 不符合双域图床白名单 (pic.91qubaobao.com / img.ghuaoi.cc.cd /i/*): ${JSON.stringify(value)}`
      );
    }
    return trimmed;
  };

  const checkFormUrlMap = (ctx, mapObj) => {
    let nonEmptyCount = 0;
    if (mapObj === undefined || mapObj === null) return 0;
    if (typeof mapObj !== 'object' || Array.isArray(mapObj)) {
      errors.push(`[角色视觉] ${ctx} 必须为普通对象映射`);
      return 0;
    }
    for (const [formName, urlVal] of Object.entries(mapObj)) {
      const checked = checkUrlField(`${ctx}[${JSON.stringify(formName)}]`, urlVal);
      if (checked) nonEmptyCount++;
    }
    return nonEmptyCount;
  };

  const checkCharacterRecord = (ctx, ch, { requireKind = true, countAsChar = true } = {}) => {
    if (!ch || typeof ch !== 'object') {
      errors.push(`[角色视觉] ${ctx} 必须为对象`);
      return;
    }
    if (countAsChar) checkedCharacters++;

    const av = checkUrlField(`${ctx}.avatarUrl`, ch.avatarUrl);
    const pt = checkUrlField(`${ctx}.portraitUrl`, ch.portraitUrl);
    const pw = checkUrlField(`${ctx}.portraitWideUrl`, ch.portraitWideUrl);
    checkFormUrlMap(`${ctx}.formAvatars`, ch.formAvatars);
    checkFormUrlMap(`${ctx}.formPortraits`, ch.formPortraits);
    const wideFormCount = checkFormUrlMap(`${ctx}.formPortraitsWide`, ch.formPortraitsWide);

    if (Array.isArray(ch.portraitVariants)) {
      for (let vi = 0; vi < ch.portraitVariants.length; vi++) {
        const vItem = ch.portraitVariants[vi];
        if (!vItem || typeof vItem !== 'object') {
          errors.push(`[角色视觉] ${ctx}.portraitVariants[${vi}] 必须为对象`);
          continue;
        }
        const vLabel = vItem.id || `#${vi}`;
        checkUrlField(`${ctx}.portraitVariants[${vLabel}].v`, vItem.v);
        checkUrlField(`${ctx}.portraitVariants[${vLabel}].h`, vItem.h);
      }
    }

    if (countAsChar && av && pt && av !== pt) {
      splitAvatarPortraitCount++;
    }
    if (countAsChar && (pw || wideFormCount > 0)) {
      wideCharacterCount++;
    }

    const kind = ch.portraitKind;
    if (kind === undefined || kind === null || kind === '') {
      if (requireKind) {
        errors.push(`[角色视觉] ${ctx} 缺少必填字段 portraitKind（仅允许 ${ALLOWED_PORTRAIT_KINDS.join(' | ')}）`);
      }
    } else if (typeof kind !== 'string' || !ALLOWED_PORTRAIT_KIND_SET.has(kind)) {
      errors.push(
        `[角色视觉] ${ctx}.portraitKind 非法: ${JSON.stringify(kind)}（仅允许 ${ALLOWED_PORTRAIT_KINDS.join(' | ')}）`
      );
    } else if (countAsChar && kind === 'standing') {
      standingCount++;
    }
  };

  const seenWorldCharIds = new Set();
  const worldList = Array.isArray(registrySnapshot.worldList) ? registrySnapshot.worldList : [];
  for (let wi = 0; wi < worldList.length; wi++) {
    const world = worldList[wi];
    const wId = world?.id || `worldList[${wi}]`;

    const chars = Array.isArray(world?.characters) ? world.characters : [];
    for (let ci = 0; ci < chars.length; ci++) {
      const ch = chars[ci];
      const cid = ch?.id || `characters[${ci}]`;
      seenWorldCharIds.add(cid);
      checkCharacterRecord(`worlds.${wId}.characters.${cid}`, ch, { requireKind: true, countAsChar: true });
    }

    const protagonists = Array.isArray(world?.protagonists) ? world.protagonists : [];
    for (let pi = 0; pi < protagonists.length; pi++) {
      const pro = protagonists[pi];
      const pid = pro?.id || pro?.charId || `protagonists[${pi}]`;
      checkCharacterRecord(`worlds.${wId}.protagonists.${pid}`, pro, {
        requireKind: Boolean(pro?.charId),
        countAsChar: false,
      });
    }
  }

  if (registrySnapshot.characters && typeof registrySnapshot.characters === 'object') {
    for (const [cid, ch] of Object.entries(registrySnapshot.characters)) {
      checkCharacterRecord(`characters.${cid}`, ch, {
        requireKind: true,
        countAsChar: !seenWorldCharIds.has(cid),
      });
    }
  }

  if (registrySnapshot.crossWorldSources && typeof registrySnapshot.crossWorldSources === 'object') {
    for (const [wId, src] of Object.entries(registrySnapshot.crossWorldSources)) {
      const cwChars = Array.isArray(src?.characters) ? src.characters : [];
      for (let ci = 0; ci < cwChars.length; ci++) {
        const ch = cwChars[ci];
        const cid = ch?.charId || ch?.id || `characters[${ci}]`;
        checkCharacterRecord(`crossWorldSources.${wId}.characters.${cid}`, ch, {
          requireKind: true,
          countAsChar: false,
        });
      }
    }
  }

  return { errors, checkedCharacters, checkedUrls, standingCount, splitAvatarPortraitCount, wideCharacterCount };
}

/**
 * 校验 Stage 3 四世界反向跨界池静态约束：
 * - 注册表必须挂载全部 4 部正式世界（silver-palace / eminence-in-shadow / arknights-endfield / mushoku-tensei）；
 * - 对每一部世界 w 调用 buildReverseCrossWorldPools(w, registry)：0 条 originWorldId === w 泄漏，且其余 3 部世界均真实贡献角色与奇物。
 */
export function validateReverseCrossWorldPools(registryMod) {
  const errors = [];
  const registry = typeof registryMod?.getCompiledRegistrySnapshot === 'function'
    ? registryMod.getCompiledRegistrySnapshot()
    : registryMod?.KS_REGISTRY;
  const worldList = Array.isArray(registry?.worldList) ? registry.worldList : [];
  const worldIds = new Set(worldList.map((w) => w?.id).filter(Boolean));

  if (worldList.length < REQUIRED_OFFICIAL_WORLD_IDS.length) {
    errors.push(
      `[跨界池] KS_REGISTRY.worldList 至少需注册 ${REQUIRED_OFFICIAL_WORLD_IDS.length} 部正式世界，实际 ${worldList.length}`
    );
  }
  for (const requiredWorld of REQUIRED_OFFICIAL_WORLD_IDS) {
    if (!worldIds.has(requiredWorld)) {
      errors.push(`[跨界池] KS_REGISTRY.worldList 缺少必填正式世界 "${requiredWorld}"`);
    }
  }

  if (typeof registryMod?.buildReverseCrossWorldPools !== 'function') {
    errors.push('[跨界池] src/registry/index.mjs 缺少导出函数 buildReverseCrossWorldPools(activeWorldId)');
    return { errors, worldCount: worldList.length, checkedItems: 0, peerWorldCount: 0 };
  }

  let checkedItems = 0;
  const peerWorldCount = Math.max(0, worldIds.size - 1);

  for (const world of worldList) {
    const activeId = world?.id;
    if (!activeId) continue;

    let rawPools;
    try {
      rawPools = registryMod.buildReverseCrossWorldPools(activeId, registry);
    } catch (err) {
      errors.push(`[跨界池] buildReverseCrossWorldPools("${activeId}") 执行抛错: ${err.message}`);
      continue;
    }

    const pools = Array.isArray(rawPools)
      ? rawPools
      : (rawPools && typeof rawPools === 'object' ? Object.values(rawPools) : []);

    if (pools.length < 2) {
      errors.push(`[跨界池] 世界 "${activeId}" 的反向跨界池数量不足：期望 >= 2（UP池 + 奇物综合池），实际 ${pools.length}`);
      continue;
    }

    let worldItemCount = 0;
    const charOrigins = new Set();
    const curioOrigins = new Set();

    for (let pi = 0; pi < pools.length; pi++) {
      const pool = pools[pi];
      const poolId = pool?.id || `pool[${pi}]`;
      const items = Array.isArray(pool?.items)
        ? pool.items
        : (Array.isArray(pool?.entries) ? pool.entries : []);
      if (items.length === 0) {
        errors.push(`[跨界池] 世界 "${activeId}" 池 "${poolId}" 条目为空`);
        continue;
      }
      for (let ii = 0; ii < items.length; ii++) {
        const item = items[ii];
        worldItemCount++;
        checkedItems++;
        const origin = String(item?.originWorldId || item?.worldId || '').trim();
        if (!origin) {
          errors.push(`[跨界池] 世界 "${activeId}" 池 "${poolId}" items[${ii}] 缺少 originWorldId`);
        } else if (origin === activeId) {
          errors.push(
            `[跨界池] 世界 "${activeId}" 池 "${poolId}" items[${ii}] (${item?.id || item?.name || '?'}) 违反反向过滤规则：originWorldId === "${activeId}"`
          );
        } else if (!worldIds.has(origin)) {
          errors.push(
            `[跨界池] 世界 "${activeId}" 池 "${poolId}" items[${ii}] 引用了未注册的 originWorldId="${origin}"`
          );
        } else {
          if (item?.type === 'character') {
            charOrigins.add(origin);
          } else {
            curioOrigins.add(origin);
          }
        }
      }
    }

    if (worldItemCount === 0) {
      errors.push(`[跨界池] 世界 "${activeId}" 反向跨界池总条目数为 0`);
    }

    for (const otherId of worldIds) {
      if (otherId === activeId) continue;
      if (!charOrigins.has(otherId)) {
        errors.push(
          `[跨界池] 世界 "${activeId}" 的反向跨界池缺少来自 "${otherId}" 的角色贡献（其余 ${peerWorldCount} 部世界均须贡献角色）`
        );
      }
      if (!curioOrigins.has(otherId)) {
        errors.push(
          `[跨界池] 世界 "${activeId}" 的反向跨界池缺少来自 "${otherId}" 的奇物贡献（其余 ${peerWorldCount} 部世界均须贡献奇物）`
        );
      }
    }
  }

  return { errors, worldCount: worldList.length, checkedItems, peerWorldCount };
}

function extractZodSchemaCardVersion(zodSource) {
  const m = String(zodSource || '').match(
    /卡版本\s*:\s*[^,\r\n;]*?\.(?:prefault|default)\(\s*['"]([^'"\r\n]+)['"]\s*\)/
  );
  return m ? String(m[1] || '').trim() : '';
}

function parseSemverTuple(ver) {
  const m = String(ver || '').trim().match(/^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareSemver(a, b) {
  const ta = parseSemverTuple(a);
  const tb = parseSemverTuple(b);
  if (!ta || !tb) return null;
  for (let i = 0; i < 3; i++) {
    if (ta[i] !== tb[i]) return ta[i] < tb[i] ? -1 : 1;
  }
  return 0;
}

/**
 * 校验 v0.3.9 多差分立绘（portraitVariants）全部 5 项 Gate H 硬门禁：
 * 1) 结构、唯一 ID、合法 group 与双域白名单 URL；
 * 2) 全部 intimate_s1/s2/s3/intimate_preview 严格 safe === false（老板键零漏网）；
 * 3) SP-CHAR-CINDERELLA-001 的 sp_ashley / sp_cinderella 严格按 '厄什栗' / '灰姑娘' formScope 隔离；
 * 4) MT-CHAR-SYLPHY-001 ('婚后') / MT-CHAR-ERIS-001 ('狂剑王') / MT-CHAR-NANAHOSHI-001 ('摘面具') 严格防幼年与防剧透隔离；
 * 5) EF-CHAR-ENDMIN-F-001 全部 6 组面具 pairKey ('base'/'alt'/'bath'/'s1'/'s2'/'s3') 完整成对且 collar/undress 对齐 masked:true。
 */
export function validatePortraitVariants(registrySnapshot) {
  const errors = [];
  let variantCharacterCount = 0;
  let totalVariants = 0;
  let unsafeVariants = 0;
  let maskedVariants = 0;

  if (!registrySnapshot || typeof registrySnapshot !== 'object') {
    errors.push('[多立绘门禁] KS_REGISTRY 快照缺失或非法');
    return { errors, variantCharacterCount, totalVariants, unsafeVariants, maskedVariants };
  }

  const charsObj = registrySnapshot.characters && typeof registrySnapshot.characters === 'object'
    ? registrySnapshot.characters
    : {};

  for (const [cid, ch] of Object.entries(charsObj)) {
    if (!ch || typeof ch !== 'object') continue;
    const variants = Array.isArray(ch.portraitVariants) ? ch.portraitVariants : [];
    if (variants.length === 0) continue;

    variantCharacterCount++;
    const seenIds = new Set();
    const charForms = Array.isArray(ch.forms) ? ch.forms.map((f) => String(f || '').trim()).filter(Boolean) : [];

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const ctx = `characters.${cid}.portraitVariants[${v?.id || i}]`;
      if (!v || typeof v !== 'object') {
        errors.push(`[多立绘结构] ${ctx} 必须为对象`);
        continue;
      }
      totalVariants++;

      const id = typeof v.id === 'string' ? v.id.trim() : '';
      if (!id) {
        errors.push(`[多立绘结构] ${ctx} 缺少必填字段 id`);
      } else if (seenIds.has(id)) {
        errors.push(`[多立绘撞名] characters.${cid} 存在重复变体 id="${id}"`);
      } else {
        seenIds.add(id);
      }

      const group = typeof v.group === 'string' ? v.group.trim() : '';
      if (!ALLOWED_VARIANT_GROUP_SET.has(group)) {
        errors.push(`[多立绘结构] ${ctx} 的 group="${group}" 非法（允许: ${ALLOWED_VARIANT_GROUPS.join('|')}）`);
      }

      if (typeof v.safe !== 'boolean') {
        errors.push(`[多立绘结构] ${ctx} 缺少布尔字段 safe`);
      }
      if (typeof v.masked !== 'boolean') {
        errors.push(`[多立绘结构] ${ctx} 缺少布尔字段 masked`);
      }
      if (v.safe === false) unsafeVariants++;
      if (v.masked === true) maskedVariants++;

      // Gate H Rule 5: All intimate_s1/s2/s3/intimate_preview MUST strictly have safe === false
      if (INTIMATE_VARIANT_GROUP_SET.has(group) && v.safe !== false) {
        errors.push(`[老板键零漏网] ${ctx} 属于私密分组 "${group}"，safe 必须严格为 false（实际: ${JSON.stringify(v.safe)}）`);
      }

      // URLs must be valid dual-domain approved URLs and at least one present
      const vUrl = typeof v.v === 'string' ? v.v.trim() : '';
      const hUrl = typeof v.h === 'string' ? v.h.trim() : '';
      if (!vUrl && !hUrl) {
        errors.push(`[多立绘URL] ${ctx} 缺少有效的竖版 v 或横版 h 图床 URL`);
      }
      if (vUrl && !APPROVED_MEDIA_URL_RE.test(vUrl)) {
        errors.push(`[多立绘URL] ${ctx}.v 不符合双域图床白名单: ${JSON.stringify(vUrl)}`);
      }
      if (hUrl && !APPROVED_MEDIA_URL_RE.test(hUrl)) {
        errors.push(`[多立绘URL] ${ctx}.h 不符合双域图床白名单: ${JSON.stringify(hUrl)}`);
      }

      // FormScope validity check against declared forms
      const scope = typeof v.formScope === 'string' ? v.formScope.trim() : '';
      if (scope && charForms.length > 0 && !charForms.includes(scope)) {
        errors.push(
          `[多立绘形态] ${ctx} 的 formScope="${scope}" 未在 characters.${cid}.forms (${JSON.stringify(charForms)}) 中声明`
        );
      }
    }
  }

  // Gate H Rule 2: SP-CHAR-CINDERELLA-001 strict formScope isolation ('厄什栗' vs '灰姑娘')
  if (Object.prototype.hasOwnProperty.call(charsObj, 'SP-CHAR-CINDERELLA-001')) {
    const cindy = charsObj['SP-CHAR-CINDERELLA-001'];
    const cVariants = Array.isArray(cindy?.portraitVariants) ? cindy.portraitVariants : [];
    const ashleyUrls = new Set();
    const cindyUrls = new Set();
    let ashleyCount = 0;
    let cindyCount = 0;

    if (cVariants.length === 0) {
      errors.push('[灰姑娘防剧透门禁] SP-CHAR-CINDERELLA-001 缺少 v0.3.9 portraitVariants（期望按 厄什栗 / 灰姑娘 分柜隔离）');
    }
    for (const v of cVariants) {
      const id = String(v?.id || '');
      const scope = String(v?.formScope || '').trim();
      if (scope !== '厄什栗' && scope !== '灰姑娘') {
        errors.push(`[灰姑娘防剧透门禁] SP-CHAR-CINDERELLA-001 变体 "${id}" 必须声明 formScope 为 '厄什栗' 或 '灰姑娘'（实际: ${JSON.stringify(scope)}）`);
        continue;
      }
      if (/sp_ashley/i.test(id) && scope !== '厄什栗') {
        errors.push(`[灰姑娘防剧透门禁] sp_ashley 变体 "${id}" 严禁挂载到非 '厄什栗' 形态（实际: "${scope}"）`);
      }
      if (/sp_cinderella/i.test(id) && scope !== '灰姑娘') {
        errors.push(`[灰姑娘防剧透门禁] sp_cinderella 变体 "${id}" 严禁挂载到非 '灰姑娘' 形态（实际: "${scope}"）`);
      }
      if (scope === '厄什栗') {
        ashleyCount++;
        if (v.v) ashleyUrls.add(v.v);
        if (v.h) ashleyUrls.add(v.h);
      } else {
        cindyCount++;
        if (v.v) cindyUrls.add(v.v);
        if (v.h) cindyUrls.add(v.h);
      }
    }
    if (cVariants.length > 0 && (ashleyCount === 0 || cindyCount === 0)) {
      errors.push(`[灰姑娘防剧透门禁] SP-CHAR-CINDERELLA-001 需同时具备 '厄什栗' (${ashleyCount}) 与 '灰姑娘' (${cindyCount}) 独立分柜变体`);
    }
    for (const u of ashleyUrls) {
      if (cindyUrls.has(u)) {
        errors.push(`[灰姑娘防剧透门禁] SP-CHAR-CINDERELLA-001 的 '厄什栗' 与 '灰姑娘' 分柜存在共用 URL 泄露: ${u}`);
      }
    }
  }

  // Gate H Rule 3: MT-CHAR-SYLPHY-001 ('婚后'), MT-CHAR-ERIS-001 ('狂剑王'), MT-CHAR-NANAHOSHI-001 ('摘面具') strict adult/spoiler scope
  const strictSingleFormGuards = [
    {
      charId: 'MT-CHAR-SYLPHY-001',
      requiredScope: '婚后',
      label: '希露菲幼年/菲兹隔离门禁',
      forbiddenHint: '幼年 / 菲兹学长',
    },
    {
      charId: 'MT-CHAR-ERIS-001',
      requiredScope: '狂剑王',
      label: '艾莉丝幼年隔离门禁',
      forbiddenHint: '少年旅途',
    },
    {
      charId: 'MT-CHAR-NANAHOSHI-001',
      requiredScope: '摘面具',
      label: '七星白面具防剧透门禁',
      forbiddenHint: '白面具',
    },
  ];
  for (const guard of strictSingleFormGuards) {
    if (!Object.prototype.hasOwnProperty.call(charsObj, guard.charId)) continue;
    const ch = charsObj[guard.charId];
    const vars = Array.isArray(ch?.portraitVariants) ? ch.portraitVariants : [];
    if (vars.length === 0) {
      errors.push(`[${guard.label}] ${guard.charId} 缺少 v0.3.9 portraitVariants（必须严格挂载至 formScope="${guard.requiredScope}"）`);
      continue;
    }
    for (const v of vars) {
      const scope = String(v?.formScope || '').trim();
      if (scope !== guard.requiredScope) {
        errors.push(
          `[${guard.label}] ${guard.charId} 变体 "${v?.id}" 的 formScope 必须严格为 "${guard.requiredScope}"，严禁向 ${guard.forbiddenHint} 或空作用域泄露（实际: ${JSON.stringify(scope)}）`
        );
      }
    }
  }

  // Gate H Rule 4: EF-CHAR-ENDMIN-F-001 all 6 mask pairKey pairs complete & valid
  if (Object.prototype.hasOwnProperty.call(charsObj, 'EF-CHAR-ENDMIN-F-001')) {
    const endmin = charsObj['EF-CHAR-ENDMIN-F-001'];
    const eVars = Array.isArray(endmin?.portraitVariants) ? endmin.portraitVariants : [];
    if (eVars.length === 0) {
      errors.push('[女管理员面具门禁] EF-CHAR-ENDMIN-F-001 缺少 v0.3.9 portraitVariants（期望 6 组面具成对 pairKey）');
    } else {
      const byPairKey = new Map();
      for (const v of eVars) {
        const pk = typeof v?.pairKey === 'string' ? v.pairKey.trim() : '';
        if (pk) {
          if (!byPairKey.has(pk)) byPairKey.set(pk, []);
          byPairKey.get(pk).push(v);
        }
        if (v?.id === 'ef_endministrator_f_collar' && v.masked !== true) {
          errors.push('[女管理员面具门禁] ef_endministrator_f_collar 实图佩戴黑色假面，masked 必须为 true');
        }
        if (v?.id === 'ef_endministrator_f_undress') {
          if (v.masked !== true) {
            errors.push('[女管理员面具门禁] ef_endministrator_f_undress 实图佩戴黑色假面，masked 必须为 true');
          }
          if (v.safe !== false) {
            errors.push('[女管理员面具门禁] ef_endministrator_f_undress 属于私密变体，safe 必须为 false');
          }
        }
      }

      for (const pk of ENDMIN_REQUIRED_MASK_PAIR_KEYS) {
        const groupItems = byPairKey.get(pk) || [];
        const hasMasked = groupItems.some((x) => x.masked === true);
        const hasUnmasked = pk === 'base'
          ? Boolean(endmin?.portraitUrl && endmin?.portraitWideUrl)
          : groupItems.some((x) => x.masked === false);
        if (!hasMasked || !hasUnmasked) {
          errors.push(
            `[女管理员面具门禁] EF-CHAR-ENDMIN-F-001 缺少完整成对 pairKey="${pk}"（unmasked=${hasUnmasked}, masked=${hasMasked}）`
          );
        }
        const expectSafe = pk === 'base' || pk === 'alt' || pk === 'bath';
        for (const item of groupItems) {
          if (item.safe !== expectSafe) {
            errors.push(
              `[女管理员面具门禁] EF-CHAR-ENDMIN-F-001 pairKey="${pk}" 变体 "${item.id}" 的 safe 应为 ${expectSafe}（实际: ${item.safe}）`
            );
          }
        }
      }
    }
  }

  return { errors, variantCharacterCount, totalVariants, unsafeVariants, maskedVariants };
}

/**
 * 校验精简注册表序列化与水合器 100% 深度等价门禁（v0.4.0 方案 A Shift-Left）。
 */
export function validateRegistryHydration(registrySnapshot, hydratorMod) {
  const errors = [];
  let coreBytes = 0;
  let worldsTotalBytes = 0;
  let totalCompactBytes = 0;

  if (!registrySnapshot || typeof registrySnapshot !== 'object') {
    errors.push('[注册表水合] 缺少有效 KS_REGISTRY 快照');
    return { errors, coreBytes, worldsTotalBytes, totalCompactBytes };
  }
  if (
    !hydratorMod ||
    typeof hydratorMod.serializeCompactRegistry !== 'function' ||
    typeof hydratorMod.hydrateCompactRegistry !== 'function'
  ) {
    errors.push('[注册表水合] src/scripts/shared/registry-hydrator.js 缺少 serializeCompactRegistry / hydrateCompactRegistry 导出');
    return { errors, coreBytes, worldsTotalBytes, totalCompactBytes };
  }

  try {
    const { core, worlds } = hydratorMod.serializeCompactRegistry(registrySnapshot);
    const coreStr = JSON.stringify(core);
    coreBytes = Buffer.byteLength(coreStr, 'utf8');
    if (coreBytes >= 15 * 1024) {
      errors.push(`[注册表水合] core 体积超预算: ${coreBytes} B（要求 < 15,360 B）`);
    }
    if (coreStr.includes('data:image/svg+xml')) {
      errors.push('[注册表水合] core 不应包含预编码 SVG data-URI 字符串');
    }

    const parsedWorlds = {};
    for (const [wId, wObj] of Object.entries(worlds || {})) {
      const wStr = JSON.stringify(wObj);
      worldsTotalBytes += Buffer.byteLength(wStr, 'utf8');
      if (wStr.includes('https://pic.91qubaobao.com/i/')) {
        errors.push(`[注册表水合] 世界分片 "${wId}" 存在未压缩的 https://pic.91qubaobao.com/i/ 前缀`);
      }
      if (wStr.includes('data:image/svg+xml')) {
        errors.push(`[注册表水合] 世界分片 "${wId}" 不应包含预编码 SVG data-URI 字符串`);
      }
      parsedWorlds[wId] = JSON.parse(wStr);
    }

    totalCompactBytes = coreBytes + worldsTotalBytes;
    if (totalCompactBytes >= 600 * 1024) {
      errors.push(`[注册表水合] 精简注册表总计超预算: ${totalCompactBytes} B（要求 < 614,400 B）`);
    }

    const hydrated = hydratorMod.hydrateCompactRegistry(JSON.parse(coreStr), parsedWorlds);
    if (!Object.isFrozen(hydrated)) {
      errors.push('[注册表水合] hydrateCompactRegistry 输出未经过 deepFreeze');
    }
    const hydratedPlain = JSON.parse(JSON.stringify(hydrated));
    if (!isDeepStrictEqual(hydratedPlain, registrySnapshot)) {
      errors.push('[注册表水合] hydrateCompactRegistry(core, worlds) 与 getCompiledRegistrySnapshot() 深度比对存在差异');
    }
  } catch (err) {
    errors.push(`[注册表水合] 执行精简/水合校验异常: ${err.message}`);
  }

  return { errors, coreBytes, worldsTotalBytes, totalCompactBytes };
}

const BAD_PROFILE_PUNCT_RE = /。；|；。|；；/;
const SP_C01_ALLOWED_FIRST_VISIBLE_IDS = new Set([
  'SP-CHAR-MUNIN-001',
  'SP-CHAR-HUGIN-001',
  'SP-CHAR-AUGURIA-001',
  'SP-CHAR-FELIANA-001',
  'SP-CHAR-PARAFFIN-001',
]);

/**
 * 校验全量 275 份角色档案（149 角色）与注册表玩家面外观/衣着：
 * 1. 0 处 AI 导演元指令括号泄露（hasDirectorMetaParen === false）；
 * 2. 0 处 `。；` / `；。` / `；；` 标点拼接病句；
 * 3. 四世界 `firstVisibleChapter` 与世界书 `首次可见` 100% 一致，且 `SP-CHAR-CINDERELLA-001` 严守 `firstVisibleChapter === 2` 与 `formUnlockChapters['厄什栗'] === 2`。
 */
export function validatePlayerFacingProfilesAndTimeline(wbEntries, registrySnapshot) {
  const errors = [];
  let entriesChecked = 0;
  let fieldsChecked = 0;
  let formAppearancesChecked = 0;
  let timelineChecked = 0;
  let directorParenHits = 0;
  let badPunctHits = 0;
  let unbalancedParenHits = 0;
  const charIdsSeen = new Set();

  // [S-P1-2] Linear-time ReDoS guard: 10,000 unclosed left-parens MUST finish in < 50ms!
  const adversarialUnclosedCn = `${'（'.repeat(10000)}未到高幕`;
  const adversarialUnclosedEn = `${'('.repeat(10000)}阶段差异`;
  const tReDos0 = performance.now();
  hasDirectorMetaParen(adversarialUnclosedCn);
  sanitizePlayerFacingProfileText(adversarialUnclosedCn);
  hasDirectorMetaParen(adversarialUnclosedEn);
  sanitizePlayerFacingProfileText(adversarialUnclosedEn);
  const redosMs = performance.now() - tReDos0;
  if (redosMs >= 50) {
    errors.push(
      `[玩家面导演括号ReDoS] 10,000 个未闭合左括号对抗输入耗时 ${redosMs.toFixed(1)}ms >= 50ms（存在指数/二次回溯风险）`
    );
  }

  // [W-P2 / S-P1-2] Sentinel check: chapter-spoiler meta-parens MUST be caught while normal costume/lore parens stay clean!
  const mustCatchChapterSpoilers = [
    '（第5章地球篇后多了一台数码相机）',
    '（第4章末获约翰·史密斯亲手治愈消退）',
    '（实则暗藏肉眼不可见的古代精灵遗物「魔剑遁形」）',
    '（第5章静默期改低马尾搭左肩、眼神失焦安静）',
    '（第7章末尚为襁褓幼婴）',
  ];
  for (const sample of mustCatchChapterSpoilers) {
    if (!hasDirectorMetaParen(sample)) {
      errors.push(`[玩家面导演括号规则退化] hasDirectorMetaParen 漏拦章节剧透括号样例: ${sample}`);
    }
  }
  const mustPreserveNormalParens = [
    '（黑丝）',
    '（靴内垫着厚软布衬垫）',
    '（绕银灰丝带与黄铜半圆扣，左侧探出深蓝紫羽毛簇）',
    '（AIC）',
  ];
  for (const sample of mustPreserveNormalParens) {
    if (hasDirectorMetaParen(sample)) {
      errors.push(`[玩家面导演括号误伤] hasDirectorMetaParen 误杀正常服装/设定括号样例: ${sample}`);
    }
  }

  const inspectText = (label, rawVal) => {
    if (typeof rawVal !== 'string' || rawVal.length === 0) return;
    fieldsChecked++;
    if (hasDirectorMetaParen(rawVal)) {
      directorParenHits++;
      errors.push(`[玩家面导演括号] ${label} 泄露 AI 导演元指令括号: ${JSON.stringify(rawVal.slice(0, 96))}`);
    }
    if (BAD_PROFILE_PUNCT_RE.test(rawVal)) {
      badPunctHits++;
      errors.push(`[玩家面标点病句] ${label} 存在非法拼接标点（。；/；。/；；）: ${JSON.stringify(rawVal.slice(0, 96))}`);
    }
    const openCn = (rawVal.match(/（/g) || []).length;
    const closeCn = (rawVal.match(/）/g) || []).length;
    const openEn = (rawVal.match(/\(/g) || []).length;
    const closeEn = (rawVal.match(/\)/g) || []).length;
    if (openCn !== closeCn || openEn !== closeEn) {
      unbalancedParenHits++;
      errors.push(
        `[玩家面括号失衡] ${label} 存在未闭合括号（中文 ${openCn}/${closeCn}，英文 ${openEn}/${closeEn}）: ${JSON.stringify(rawVal.slice(0, 96))}`
      );
    }
  };

  const regChars = registrySnapshot?.characters && typeof registrySnapshot.characters === 'object'
    ? registrySnapshot.characters
    : {};

  for (const entry of Array.isArray(wbEntries) ? wbEntries : []) {
    if (!entry || typeof entry !== 'object') continue;
    const parsed = parseCharacterFormatV1(entry.content, entry);
    if (!parsed.isCharacterEntry) continue;
    entriesChecked++;
    const cid = parsed.meta?.id || `id=${entry.id}`;
    if (parsed.meta?.id) charIdsSeen.add(parsed.meta.id);
    const kind = parsed.archiveKind || 'detail';
    const prefix = `wb.${cid}(${kind})`;

    for (const [slot, val] of Object.entries(parsed.appearanceSummary || {})) {
      inspectText(`${prefix}.appearanceSummary.${slot}`, val);
    }
    for (let i = 0; i < (parsed.sections?.外貌?.length || 0); i++) {
      inspectText(`${prefix}.sections.外貌[${i}]`, parsed.sections.外貌[i]);
    }
    for (let i = 0; i < (parsed.sections?.服装?.length || 0); i++) {
      inspectText(`${prefix}.sections.服装[${i}]`, parsed.sections.服装[i]);
    }
    for (const [extKey, extVal] of Object.entries(parsed.basicInfo?.extensions || {})) {
      inspectText(`${prefix}.basicInfo.extensions.${extKey}`, extVal);
    }
    for (const [abKey, abObj] of Object.entries(parsed.abilitiesMap || {})) {
      inspectText(`${prefix}.abilitiesMap.${abKey}.说明`, abObj?.说明);
      inspectText(`${prefix}.abilitiesMap.${abKey}.现实作用`, abObj?.现实作用);
      inspectText(`${prefix}.abilitiesMap.${abKey}.使用条件`, abObj?.使用条件);
    }
    for (const bucket of ['装备', '背包', '素材']) {
      for (const [itemKey, itemObj] of Object.entries(parsed.initialLoadout?.[bucket] || {})) {
        inspectText(`${prefix}.initialLoadout.${bucket}.${itemKey}.描述`, itemObj?.描述);
      }
    }
    for (const [relKey, relVal] of Object.entries(parsed.relationshipClues || {})) {
      inspectText(`${prefix}.relationshipClues.${relKey}`, relVal);
    }

    const regChar = parsed.meta?.id ? regChars[parsed.meta.id] : null;
    for (const [formName, formObj] of Object.entries(parsed.formAppearances || {})) {
      formAppearancesChecked++;
      for (const [slot, val] of Object.entries(formObj || {})) {
        inspectText(`${prefix}.formAppearances[${formName}].${slot}`, val);
      }
      const resolved = resolveCharacterFormAppearance(
        parsed,
        formName,
        regChar?.formAppearanceOverrides || null,
        null
      );
      for (const slot of ['外貌', '上装', '下装', '饰品', '其他', 'fallbackOutfit']) {
        inspectText(`${prefix}.resolvedForm[${formName}].${slot}`, resolved[slot]);
      }
    }

    if (regChar && Number.isInteger(regChar.firstVisibleChapter)) {
      timelineChecked++;
      const fvRaw = String(parsed.meta?.firstVisible || '').trim();
      const fvMatch = fvRaw.match(/第\s*(\d+)\s*章/);
      const wbCh = fvMatch ? Number(fvMatch[1]) : null;
      if (wbCh !== regChar.firstVisibleChapter) {
        errors.push(
          `[时间线一致] ${cid}(${kind}) 注册表 firstVisibleChapter=${regChar.firstVisibleChapter} 与世界书 首次可见=${JSON.stringify(fvRaw)} 不一致`
        );
      }
    }
  }

  // Registry player-facing appearance & formAppearanceOverrides scan
  const worldList = Array.isArray(registrySnapshot?.worldList) ? registrySnapshot.worldList : [];
  for (const world of worldList) {
    const wId = world?.id || 'unknown';
    for (const ch of Array.isArray(world?.characters) ? world.characters : []) {
      const cid = ch?.id || 'unknown';
      if (ch?.appearance && typeof ch.appearance === 'object') {
        for (const [slot, val] of Object.entries(ch.appearance)) {
          inspectText(`reg.worlds.${wId}.characters.${cid}.appearance.${slot}`, val);
        }
      }
      if (ch?.formAppearanceOverrides && typeof ch.formAppearanceOverrides === 'object') {
        for (const [formName, fObj] of Object.entries(ch.formAppearanceOverrides)) {
          if (!fObj || typeof fObj !== 'object') continue;
          for (const [slot, val] of Object.entries(fObj)) {
            inspectText(`reg.worlds.${wId}.characters.${cid}.formAppearanceOverrides[${formName}].${slot}`, val);
          }
        }
      }
      if (wId === 'silver-palace' && ch?.firstVisibleChapter === 1 && !SP_C01_ALLOWED_FIRST_VISIBLE_IDS.has(cid)) {
        errors.push(
          `[SP-C01时间线防剧透] 白银之城非序章角色 ${cid} (${ch?.displayName || ch?.name || ''}) 不得设为 firstVisibleChapter=1`
        );
      }
    }
    for (let pi = 0; pi < (world?.protagonists?.length || 0); pi++) {
      const p = world.protagonists[pi];
      if (p?.appearance && typeof p.appearance === 'object') {
        for (const [slot, val] of Object.entries(p.appearance)) {
          inspectText(`reg.worlds.${wId}.protagonists[${pi}].appearance.${slot}`, val);
        }
      }
      if (p?.formAppearanceOverrides && typeof p.formAppearanceOverrides === 'object') {
        for (const [formName, fObj] of Object.entries(p.formAppearanceOverrides)) {
          if (!fObj || typeof fObj !== 'object') continue;
          for (const [slot, val] of Object.entries(fObj)) {
            inspectText(`reg.worlds.${wId}.protagonists[${pi}].formAppearanceOverrides[${formName}].${slot}`, val);
          }
        }
      }
    }
  }

  // Explicit sentinel: SP-CHAR-CINDERELLA-001 (厄什栗) must never leak into SP-C01 (chapter 1)
  const cind = regChars['SP-CHAR-CINDERELLA-001'];
  if (!cind) {
    errors.push('[SP-C01时间线防剧透] 注册表缺少 SP-CHAR-CINDERELLA-001');
  } else {
    if (cind.firstVisibleChapter !== 2) {
      errors.push(
        `[SP-C01时间线防剧透] SP-CHAR-CINDERELLA-001 firstVisibleChapter 必须为 2（实际为 ${JSON.stringify(cind.firstVisibleChapter)}）`
      );
    }
    if (cind.formUnlockChapters?.['厄什栗'] !== 2) {
      errors.push(
        `[SP-C01时间线防剧透] SP-CHAR-CINDERELLA-001 formUnlockChapters['厄什栗'] 必须为 2（实际为 ${JSON.stringify(cind.formUnlockChapters?.['厄什栗'])}）`
      );
    }
  }

  return {
    errors,
    entriesChecked,
    characterCount: charIdsSeen.size,
    fieldsChecked,
    formAppearancesChecked,
    timelineChecked,
    directorParenHits,
    badPunctHits,
    unbalancedParenHits,
    redosMs,
  };
}

/**
 * 校验云端轻卡内嵌世界书（严格 17 条：id 0..15 核心规则 + id=16 禁用 0-Token 云端分片印章）。
 */
export function validateCloudEmbeddedWorldbook(
  wbEntries,
  {
    cardVersion = '0.4.2',
    expectedCoreSha256 = null,
    sourceEntriesById = null,
    labelPrefix = '[云端世界书]',
  } = {}
) {
  const errors = [];
  let stamp = null;
  let coreVerifiedCount = 0;

  if (!Array.isArray(wbEntries)) {
    errors.push(`${labelPrefix} data.character_book.entries 必须为数组`);
    return { errors, stamp, embeddedCount: 0, coreVerifiedCount };
  }

  if (wbEntries.length !== EXPECTED_CLOUD_WB_EMBEDDED_COUNT) {
    errors.push(
      `${labelPrefix} 云端轻卡内嵌世界书条目数必须严格为 ${EXPECTED_CLOUD_WB_EMBEDDED_COUNT}（16条核心 id 0..15 + 1条 id=16 印章），实际为 ${wbEntries.length}`
    );
  }

  const seenIds = new Set();
  const coreEntries = [];
  const stampEntries = [];

  for (let i = 0; i < wbEntries.length; i++) {
    const entry = wbEntries[i];
    const uid = Number(entry?.id);
    if (!Number.isInteger(uid)) {
      errors.push(`${labelPrefix} entries[${i}] 缺少合法整数 id: ${JSON.stringify(entry?.id)}`);
      continue;
    }
    if (seenIds.has(uid)) {
      errors.push(`${labelPrefix} 检测到重复条目 id=${uid}`);
      continue;
    }
    seenIds.add(uid);

    if (uid === KS_CLOUD_WB_STAMP_UID) {
      stampEntries.push(entry);
    } else if (uid >= 0 && uid <= 15) {
      coreEntries.push(entry);
    } else {
      errors.push(
        `${labelPrefix} 发现非核心/非印章条目 id=${uid} (${entry?.comment || ''})，云端卡严禁内嵌世界分片词条`
      );
    }
  }

  const missingCoreIds = [];
  for (let id = 0; id < EXPECTED_CLOUD_WB_CORE_COUNT; id++) {
    if (!seenIds.has(id)) missingCoreIds.push(id);
  }
  if (missingCoreIds.length > 0) {
    errors.push(`${labelPrefix} 缺少核心规则条目 id: [${missingCoreIds.join(', ')}]`);
  }
  if (coreEntries.length !== EXPECTED_CLOUD_WB_CORE_COUNT) {
    errors.push(`${labelPrefix} 核心规则条目数应为 ${EXPECTED_CLOUD_WB_CORE_COUNT}，实际为 ${coreEntries.length}`);
  }

  if (sourceEntriesById && sourceEntriesById.size > 0) {
    for (const coreEntry of coreEntries) {
      const srcEntry = sourceEntriesById.get(Number(coreEntry.id));
      if (!srcEntry) {
        errors.push(`${labelPrefix} 核心条目 id=${coreEntry.id} 在源码世界书中不存在`);
        continue;
      }
      const check = verifyLosslessWorldbookEntry(srcEntry, ccv3EntryToTavernHelperEntry(coreEntry));
      if (!check.ok) {
        errors.push(
          `${labelPrefix} 核心条目 id=${coreEntry.id} (${coreEntry.comment || ''}) 与源码世界书存在差异: ${check.diffs.slice(0, 5).join('; ')}`
        );
      } else {
        coreVerifiedCount++;
      }
    }
  }

  if (stampEntries.length !== 1) {
    errors.push(`${labelPrefix} 必须恰好包含 1 条 id=${KS_CLOUD_WB_STAMP_UID} 云端分片印章条目，实际为 ${stampEntries.length}`);
  } else {
    const stampEntry = stampEntries[0];
    if (String(stampEntry.comment || '').trim() !== KS_CLOUD_WB_STAMP_COMMENT) {
      errors.push(
        `${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章 comment 须为 "${KS_CLOUD_WB_STAMP_COMMENT}"，实际为 ${JSON.stringify(stampEntry.comment)}`
      );
    }
    if (stampEntry.enabled !== false) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章必须 enabled === false（实际为 ${JSON.stringify(stampEntry.enabled)}）`);
    }
    if (stampEntry.constant !== false) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章必须 constant === false（实际为 ${JSON.stringify(stampEntry.constant)}）`);
    }
    if (stampEntry.selective !== true) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章必须 selective === true（实际为 ${JSON.stringify(stampEntry.selective)}）`);
    }
    if (!Array.isArray(stampEntry.keys) || stampEntry.keys.length !== 0) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章必须 keys.length === 0（0-Token 铁律），实际为 ${JSON.stringify(stampEntry.keys)}`);
    }
    if (CLOUD_FORBIDDEN_HOST_RE.test(String(stampEntry.content || ''))) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章严禁包含 91qubaobao.com`);
    }

    const parsedStamp = parseCloudStampEntry(stampEntry);
    if (!parsedStamp) {
      errors.push(`${labelPrefix} id=${KS_CLOUD_WB_STAMP_UID} 印章 content 解析失败或 schemaVersion/mode 不合法`);
    } else {
      stamp = parsedStamp;
      const ver = String(cardVersion || '').trim();
      if (parsedStamp.mode !== 'cloud-sharded') {
        errors.push(`${labelPrefix} 印章 mode 必须为 "cloud-sharded"，实际为 ${JSON.stringify(parsedStamp.mode)}`);
      }
      if (ver && parsedStamp.cardVersion !== ver) {
        errors.push(`${labelPrefix} 印章 cardVersion (${parsedStamp.cardVersion}) 与卡版本 (${ver}) 不一致`);
      }
      if (!/^[0-9a-f]{64}$/.test(parsedStamp.coreSha256)) {
        errors.push(`${labelPrefix} 印章 coreSha256 格式无效: ${JSON.stringify(parsedStamp.coreSha256)}`);
      } else if (expectedCoreSha256 && parsedStamp.coreSha256 !== String(expectedCoreSha256).trim().toLowerCase()) {
        errors.push(
          `${labelPrefix} 印章 coreSha256 (${parsedStamp.coreSha256}) 与云端 manifest.worldbooks.core.sha256 (${expectedCoreSha256}) 不一致`
        );
      }
      if (
        !parsedStamp.mountedWorlds ||
        typeof parsedStamp.mountedWorlds !== 'object' ||
        Array.isArray(parsedStamp.mountedWorlds) ||
        Object.keys(parsedStamp.mountedWorlds).length !== 0
      ) {
        errors.push(`${labelPrefix} 初始云端轻卡印章 mountedWorlds 必须为空对象 {}，实际为 ${JSON.stringify(parsedStamp.mountedWorlds)}`);
      }
    }
  }

  return { errors, stamp, embeddedCount: wbEntries.length, coreVerifiedCount };
}

/**
 * 校验 v0.4.2 云端轻卡产物（17条卡内世界书 + <1 MB PNG + dist/cloud/ 14份哈希资产与 394/394 世界书分片无损并集）及可选离线备份卡。
 */
export function validateCloudArtifacts({
  distDir = DEFAULT_PATHS.distDir,
  cardVersion = '0.4.2',
  registrySnapshot = null,
  hydratorMod = null,
  scriptsManifest = null,
  sourceCharacterBook = null,
} = {}) {
  const errors = [];
  let cloudJsonBytes = 0;
  let cloudPngBytes = 0;
  let loadersTotalBytes = 0;
  let cloudFilesCount = 0;
  let offlineChecked = false;
  let offlinePngBytes = 0;
  let cloudEmbeddedWbCount = 0;
  let cloudCardStamp = null;
  let worldbookShardCount = 0;
  let worldbookUnionCount = 0;
  let worldbookLosslessCount = 0;
  const cloudLoaderScripts = [];
  const cloudBundleScripts = [];

  const ver = String(cardVersion || '').trim();
  const cloudJsonPath = path.join(distDir, `KinderSurprise-v${ver}.json`);
  const cloudPngPath = path.join(distDir, `KinderSurprise-v${ver}.png`);
  const cloudDir = path.join(distDir, 'cloud');
  const sourceWbEntries = Array.isArray(sourceCharacterBook?.entries) ? sourceCharacterBook.entries : null;
  const sourceEntriesById = sourceWbEntries
    ? new Map(sourceWbEntries.map((e) => [Number(e?.id), e]))
    : null;

  if (!fs.existsSync(cloudJsonPath)) {
    errors.push(`[云端产物] 缺少云端角色卡 JSON: ${relToRoot(cloudJsonPath)}`);
  } else {
    const jsonBuf = fs.readFileSync(cloudJsonPath);
    cloudJsonBytes = jsonBuf.length;
    if (cloudJsonBytes >= CLOUD_CARD_JSON_MAX_BYTES) {
      errors.push(`[云端体积] 云端卡 JSON 超过 400 KB 硬预算: ${cloudJsonBytes} B（要求 < ${CLOUD_CARD_JSON_MAX_BYTES} B）`);
    }
    try {
      const cloudCard = JSON.parse(jsonBuf.toString('utf8'));
      const cVer = String(cloudCard?.data?.character_version || '').trim();
      if (cVer !== ver) {
        errors.push(`[云端产物] 云端卡 character_version (${cVer}) 与当前版本 (${ver}) 不一致`);
      }
      const cExtWorld = cloudCard?.data?.extensions?.world;
      const cWbName = cloudCard?.data?.character_book?.name;
      if (cExtWorld !== 'KinderSurprise' || cWbName !== 'KinderSurprise') {
        errors.push(
          `[云端世界书] 云端卡世界书绑定须为 "KinderSurprise"，实际 extensions.world=${JSON.stringify(cExtWorld)}, character_book.name=${JSON.stringify(cWbName)}`
        );
      }
      const embeddedWbAudit = validateCloudEmbeddedWorldbook(cloudCard?.data?.character_book?.entries, {
        cardVersion: ver,
        sourceEntriesById,
        labelPrefix: '[云端卡内世界书]',
      });
      cloudEmbeddedWbCount = embeddedWbAudit.embeddedCount;
      cloudCardStamp = embeddedWbAudit.stamp;
      errors.push(...embeddedWbAudit.errors);

      const scripts = cloudCard?.data?.extensions?.tavern_helper?.scripts ?? [];
      if (scripts.length !== 5) {
        errors.push(`[云端产物] 云端卡脚本数应为 5，实际为 ${scripts.length}`);
      }
      let loaderCount = 0;
      for (const sc of scripts) {
        const name = String(sc?.name || '');
        const code = String(sc?.content || '');
        if (name.toUpperCase() === 'MVU') {
          const trimmed = code.trim();
          if (
            trimmed !== `import '${SINGLE_SOURCE_MVU_URL}';` &&
            trimmed !== `import "${SINGLE_SOURCE_MVU_URL}";`
          ) {
            errors.push('[云端产物] 云端卡 MVU 脚本违反单源 MagVarUpdate 铁律');
          }
          continue;
        }
        loaderCount++;
        const bytes = Buffer.byteLength(code, 'utf8');
        loadersTotalBytes += bytes;
        cloudLoaderScripts.push({ name, content: code });
        if (bytes >= CLOUD_LOADER_SINGLE_MAX_BYTES) {
          errors.push(`[云端体积] 云端 Loader "${name}" 超过 11 KB 硬预算: ${bytes} B（要求 < ${CLOUD_LOADER_SINGLE_MAX_BYTES} B）`);
        }

        if (CLOUD_FORBIDDEN_HOST_RE.test(code)) {
          errors.push(`[云端红线] 云端 Loader "${name}" 严禁包含 91qubaobao.com`);
        }
        const ph = code.match(CLOUD_LOADER_PLACEHOLDER_RE) || code.match(/\/\*\s*__KS_INJECT_[A-Z0-9_]+__\s*\*\//);
        if (ph) {
          errors.push(`[云端产物] 云端 Loader "${name}" 残留未替换占位符: ${ph[0]}`);
        }
        const stripped = stripJsComments(code);
        for (const rule of FORBIDDEN_CODE_RULES) {
          if (rule.pattern.test(stripped)) {
            errors.push(`[云端安全-High] 云端 Loader "${name}" 命中禁用模式 ${rule.label}`);
          }
        }
        for (const rule of PRIVACY_AND_SECRET_RULES) {
          if (rule.pattern.test(code)) {
            errors.push(`[云端隐私/密钥] 云端 Loader "${name}" 命中 ${rule.label}`);
          }
        }
      }
      if (loaderCount !== 4) {
        errors.push(`[云端产物] 云端卡业务 Loader 数量应为 4，实际为 ${loaderCount}`);
      }
      if (loadersTotalBytes >= CLOUD_LOADERS_TOTAL_MAX_BYTES) {
        errors.push(`[云端体积] 4 份云端 Loader 合计超 44 KB 硬预算: ${loadersTotalBytes} B（要求 < ${CLOUD_LOADERS_TOTAL_MAX_BYTES} B）`);
      }
    } catch (err) {
      errors.push(`[云端产物] 解析 ${relToRoot(cloudJsonPath)} 失败: ${err.message}`);
    }
  }

  if (!fs.existsSync(cloudPngPath)) {
    errors.push(`[云端产物] 缺少云端角色卡 PNG: ${relToRoot(cloudPngPath)}`);
  } else {
    cloudPngBytes = fs.statSync(cloudPngPath).size;
    if (cloudPngBytes >= CLOUD_CARD_PNG_MAX_BYTES) {
      errors.push(`[云端体积] 云端卡 PNG 超过 1,000,000 B (< 1 MB) 硬预算: ${cloudPngBytes} B（要求 < ${CLOUD_CARD_PNG_MAX_BYTES} B）`);
    }
  }

  // Verify dist/cloud/ manifest, all 14 hashed files, SHA-256/bytes/verifyToken, zero orphans, _headers, index.html, registry hydration & 394/394 worldbook lossless union
  if (!fs.existsSync(cloudDir)) {
    errors.push(`[云端目录] 缺少云端静态发布目录: ${relToRoot(cloudDir)}`);
  } else {
    try {
      const localCheck = verifyLocalCloudDir(cloudDir);
      const manifest = localCheck.manifest;
      const entries = localCheck.entries || [];
      cloudFilesCount = entries.length;

      if (String(manifest?.version || '').trim() !== ver) {
        errors.push(`[云端清单] dist/cloud/v1/manifest.json version (${manifest?.version}) 与当前版本 (${ver}) 不一致`);
      }
      const scriptKeys = Object.keys(manifest?.scripts || {});
      if (scriptKeys.length !== 4 || !REQUIRED_CLOUD_SCRIPT_KEYS.every((k) => scriptKeys.includes(k))) {
        errors.push(`[云端清单] manifest.scripts 必须恰好包含 4 项 (${REQUIRED_CLOUD_SCRIPT_KEYS.join(',')})，实际: ${scriptKeys.join(',')}`);
      }
      const worldKeys = Object.keys(manifest?.registry?.worlds || {});
      for (const reqW of REQUIRED_OFFICIAL_WORLD_IDS) {
        if (!worldKeys.includes(reqW)) {
          errors.push(`[云端清单] manifest.registry.worlds 缺少世界分片 "${reqW}"`);
        }
      }
      const expectedCloudAssetCount =
        4 + 1 + REQUIRED_OFFICIAL_WORLD_IDS.length + 1 + REQUIRED_OFFICIAL_WORLD_IDS.length;
      if (entries.length !== expectedCloudAssetCount) {
        errors.push(
          `[云端清单] 期望 ${expectedCloudAssetCount} 份哈希资产（4脚本+1核心注册表+4世界注册表+1核心世界书+4世界世界书），实际为 ${entries.length}`
        );
      }

      // Verify ks-opening.<sha8>.js is the UNIQUE cloud script running hydrateCompactRegistry
      const v1Dir = path.join(cloudDir, 'v1');
      const hydratorUsers = [];
      for (const sKey of REQUIRED_CLOUD_SCRIPT_KEYS) {
        const entry = manifest?.scripts?.[sKey];
        if (!entry?.file) continue;
        const absFile = path.join(v1Dir, entry.file);
        if (!fs.existsSync(absFile)) continue;
        const code = fs.readFileSync(absFile, 'utf8');
        cloudBundleScripts.push({ key: sKey, file: entry.file, content: code });
        const stripped = stripJsComments(code);
        HYDRATE_CALL_RE.lastIndex = 0;
        const hydMatches = stripped.match(HYDRATE_CALL_RE);
        if (hydMatches && hydMatches.length > 0) {
          hydratorUsers.push({ key: sKey, file: entry.file, count: hydMatches.length });
        }
        if (sKey !== 'opening') {
          COMPILED_REGISTRY_DECL_RE.lastIndex = 0;
          if (COMPILED_REGISTRY_DECL_RE.test(stripped)) {
            errors.push(`[云端去重] 非 opening 云端脚本 ${entry.file} 禁止声明 const KS_REGISTRY = Object.freeze(`);
          }
        } else {
          if (!stripped.includes('__KS_CLOUD_REGISTRY_PARTS__')) {
            errors.push(`[云端去重] 云端脚本 ${entry.file} 未通过 HOST.__KS_CLOUD_REGISTRY_PARTS__ 水合注册表`);
          }
          if (Buffer.byteLength(code, 'utf8') > 900 * 1024) {
            errors.push(`[云端去重] 云端脚本 ${entry.file} 体积异常 (${Buffer.byteLength(code, 'utf8')} B)，疑似误将完整注册表硬编码入脚本`);
          }
        }
      }
      if (hydratorUsers.length !== 1 || hydratorUsers[0].key !== 'opening') {
        const desc = hydratorUsers.map((x) => `${x.key}:${x.file}(${x.count})`).join(', ') || '无';
        errors.push(`[云端水合唯一] 仅允许 ks-opening.<sha8>.js 唯一调用 hydrateCompactRegistry，实际: ${desc}`);
      }

      // Verify _headers, index.html & manifest.json policies (including /v1/worldbooks/* immutable + CORS & zero 91qubaobao.com)
      const manifestRaw = fs.readFileSync(path.join(v1Dir, 'manifest.json'), 'utf8');
      if (CLOUD_FORBIDDEN_HOST_RE.test(manifestRaw)) {
        errors.push('[云端红线] dist/cloud/v1/manifest.json 严禁包含 91qubaobao.com');
      }
      const headersRaw = fs.readFileSync(path.join(cloudDir, '_headers'), 'utf8');
      if (CLOUD_FORBIDDEN_HOST_RE.test(headersRaw)) {
        errors.push('[云端红线] dist/cloud/_headers 严禁包含 91qubaobao.com');
      }
      if (!/Access-Control-Allow-Origin:\s*\*/i.test(headersRaw)) {
        errors.push('[云端Headers] dist/cloud/_headers 缺少 Access-Control-Allow-Origin: *');
      }
      if (!/\/v1\/manifest\.json/.test(headersRaw) || !/max-age=60/.test(headersRaw)) {
        errors.push('[云端Headers] dist/cloud/_headers 缺少 /v1/manifest.json 的 max-age=60 缓存策略');
      }
      if (!/immutable/i.test(headersRaw)) {
        errors.push('[云端Headers] dist/cloud/_headers 缺少哈希资源的 immutable 缓存策略');
      }
      const wbHeadersBlockMatch = headersRaw.match(/(?:^|\n)\/v1\/worldbooks\/\*\s*\r?\n([\s\S]*?)(?=\r?\n\/|\s*$)/);
      if (!wbHeadersBlockMatch) {
        errors.push('[云端Headers] dist/cloud/_headers 缺少 /v1/worldbooks/* 路由策略');
      } else {
        const wbBlock = wbHeadersBlockMatch[1];
        if (!/Access-Control-Allow-Origin:\s*\*/i.test(wbBlock)) {
          errors.push('[云端Headers] dist/cloud/_headers 的 /v1/worldbooks/* 缺少 Access-Control-Allow-Origin: *');
        }
        if (!/immutable/i.test(wbBlock)) {
          errors.push('[云端Headers] dist/cloud/_headers 的 /v1/worldbooks/* 缺少 immutable 缓存策略');
        }
      }
      const indexRaw = fs.readFileSync(path.join(cloudDir, 'index.html'), 'utf8');
      if (CLOUD_FORBIDDEN_HOST_RE.test(indexRaw)) {
        errors.push('[云端红线] dist/cloud/index.html 严禁包含 91qubaobao.com');
      }
      if (!indexRaw.includes('manifest.json')) {
        errors.push('[云端首页] dist/cloud/index.html 缺少 manifest.json 入口说明');
      }
      if (!indexRaw.includes('worldbooks/')) {
        errors.push('[云端首页] dist/cloud/index.html 缺少 worldbooks/ 世界书分片清单说明');
      }

      // End-to-end hydration check of actual dist/cloud/v1/registry/*.json files against registrySnapshot
      if (registrySnapshot && hydratorMod && typeof hydratorMod.hydrateCompactRegistry === 'function') {
        const corePath = path.join(v1Dir, manifest.registry.core.file);
        const coreObj = JSON.parse(fs.readFileSync(corePath, 'utf8'));
        const worldsObj = {};
        for (const [wId, wEntry] of Object.entries(manifest.registry.worlds)) {
          worldsObj[wId] = JSON.parse(fs.readFileSync(path.join(v1Dir, wEntry.file), 'utf8'));
        }
        const hydratedFromCloud = hydratorMod.hydrateCompactRegistry(coreObj, worldsObj);
        if (!isDeepStrictEqual(JSON.parse(JSON.stringify(hydratedFromCloud)), registrySnapshot)) {
          errors.push('[云端水合一致] dist/cloud/v1/registry/* 实盘 JSON 水合结果与 KS_REGISTRY 快照不一致');
        }
      }

      // Cloud Worldbook Shard Lossless Union Gate: core (16) + 4 worlds (65+91+114+108) === 394, 0 missing/dup UIDs, 394/394 lossless
      const wbManifest = manifest?.worldbooks;
      if (!wbManifest || typeof wbManifest !== 'object' || Array.isArray(wbManifest)) {
        errors.push('[云端世界书分片] manifest.json 缺少 worldbooks 对象字段');
      } else {
        if (wbManifest.stampUid !== KS_CLOUD_WB_STAMP_UID) {
          errors.push(`[云端世界书分片] manifest.worldbooks.stampUid 须为 ${KS_CLOUD_WB_STAMP_UID}，实际为 ${JSON.stringify(wbManifest.stampUid)}`);
        }
        const coreWbMeta = wbManifest.core;
        const worldsWbMeta = wbManifest.worlds;
        if (!coreWbMeta || typeof coreWbMeta !== 'object') {
          errors.push('[云端世界书分片] manifest.worldbooks.core 缺失');
        } else if (cloudCardStamp) {
          const manifestCoreSha = String(coreWbMeta.sha256 || '').trim().toLowerCase();
          if (!manifestCoreSha || cloudCardStamp.coreSha256 !== manifestCoreSha) {
            errors.push(
              `[云端世界书印章] 云端卡 id=16 印章 coreSha256 (${cloudCardStamp.coreSha256}) 与 manifest.worldbooks.core.sha256 (${manifestCoreSha}) 不一致`
            );
          }
        }
        if (!worldsWbMeta || typeof worldsWbMeta !== 'object' || Array.isArray(worldsWbMeta)) {
          errors.push('[云端世界书分片] manifest.worldbooks.worlds 缺失');
        } else {
          const wbWorldKeys = Object.keys(worldsWbMeta);
          for (const reqW of REQUIRED_OFFICIAL_WORLD_IDS) {
            if (!wbWorldKeys.includes(reqW)) {
              errors.push(`[云端世界书分片] manifest.worldbooks.worlds 缺少世界分片 "${reqW}"`);
            }
          }
          if (wbWorldKeys.length !== REQUIRED_OFFICIAL_WORLD_IDS.length) {
            errors.push(
              `[云端世界书分片] manifest.worldbooks.worlds 世界数量应为 ${REQUIRED_OFFICIAL_WORLD_IDS.length}，实际为 ${wbWorldKeys.length}`
            );
          }
        }

        const shardSpecs = [
          {
            key: 'core',
            kind: 'core',
            worldId: null,
            meta: coreWbMeta,
            expectedCount: EXPECTED_CLOUD_WB_SHARD_COUNTS.core,
          },
          ...REQUIRED_OFFICIAL_WORLD_IDS.map((wid) => ({
            key: wid,
            kind: 'world',
            worldId: wid,
            meta: worldsWbMeta?.[wid],
            expectedCount: EXPECTED_CLOUD_WB_SHARD_COUNTS[wid],
          })),
        ];

        const unionByUid = new Map();
        let totalShardEntries = 0;

        for (const spec of shardSpecs) {
          if (!spec.meta || typeof spec.meta.file !== 'string' || !spec.meta.file.trim()) {
            errors.push(`[云端世界书分片] 分片 "${spec.key}" 缺少有效 manifest 文件声明`);
            continue;
          }
          const absShard = path.join(v1Dir, spec.meta.file);
          if (!fs.existsSync(absShard)) {
            errors.push(`[云端世界书分片] 分片文件不存在: v1/${spec.meta.file}`);
            continue;
          }
          worldbookShardCount++;
          let shardObj;
          try {
            shardObj = JSON.parse(fs.readFileSync(absShard, 'utf8'));
          } catch (err) {
            errors.push(`[云端世界书分片] 解析 v1/${spec.meta.file} 失败: ${err.message}`);
            continue;
          }

          if (shardObj?.schemaVersion !== 1) {
            errors.push(`[云端世界书分片] ${spec.key} schemaVersion 须为 1，实际为 ${JSON.stringify(shardObj?.schemaVersion)}`);
          }
          if (shardObj?.kind !== spec.kind) {
            errors.push(`[云端世界书分片] ${spec.key} kind 须为 "${spec.kind}"，实际为 ${JSON.stringify(shardObj?.kind)}`);
          }
          if (shardObj?.worldId !== spec.worldId) {
            errors.push(`[云端世界书分片] ${spec.key} worldId 须为 ${JSON.stringify(spec.worldId)}，实际为 ${JSON.stringify(shardObj?.worldId)}`);
          }
          if (String(shardObj?.cardVersion || '').trim() !== ver) {
            errors.push(`[云端世界书分片] ${spec.key} cardVersion (${shardObj?.cardVersion}) 与当前版本 (${ver}) 不一致`);
          }
          if (!Array.isArray(shardObj?.entries) || !Array.isArray(shardObj?.uids)) {
            errors.push(`[云端世界书分片] ${spec.key} 缺少数组字段 entries 或 uids`);
            continue;
          }
          if (shardObj.entryCount !== shardObj.entries.length) {
            errors.push(`[云端世界书分片] ${spec.key} entryCount (${shardObj.entryCount}) 与 entries.length (${shardObj.entries.length}) 不一致`);
          }
          if (shardObj.uids.length !== shardObj.entries.length) {
            errors.push(`[云端世界书分片] ${spec.key} uids.length (${shardObj.uids.length}) 与 entries.length (${shardObj.entries.length}) 不一致`);
          }
          if (spec.meta.entryCount !== shardObj.entries.length) {
            errors.push(`[云端世界书分片] ${spec.key} manifest.entryCount (${spec.meta.entryCount}) 与分片 entries.length (${shardObj.entries.length}) 不一致`);
          }
          if (!Array.isArray(spec.meta.uids) || !isDeepStrictEqual(spec.meta.uids, shardObj.uids)) {
            errors.push(`[云端世界书分片] ${spec.key} manifest.uids 与分片 uids 不一致`);
          }
          if (shardObj.entries.length !== spec.expectedCount) {
            errors.push(`[云端世界书分片] ${spec.key} 条目数应严格为 ${spec.expectedCount}，实际为 ${shardObj.entries.length}`);
          }

          const entryUids = shardObj.entries.map((e) => Number(e?.uid));
          if (!isDeepStrictEqual(shardObj.uids, entryUids)) {
            errors.push(`[云端世界书分片] ${spec.key} uids 清单与 entries[].uid 顺序/内容不一致`);
          }

          for (const thEntry of shardObj.entries) {
            totalShardEntries++;
            const uid = Number(thEntry?.uid);
            if (!Number.isInteger(uid)) {
              errors.push(`[云端世界书分片] ${spec.key} 存在非法非整数 uid: ${JSON.stringify(thEntry?.uid)}`);
              continue;
            }
            if (uid === KS_CLOUD_WB_STAMP_UID) {
              errors.push(`[云端世界书分片] ${spec.key} 不得包含 id=${KS_CLOUD_WB_STAMP_UID} 分片印章条目`);
              continue;
            }
            if (unionByUid.has(uid)) {
              errors.push(
                `[云端世界书分片] 检测到重复 UID=${uid}（重复出现在 "${spec.key}" 与 "${unionByUid.get(uid).shardKey}"）`
              );
              continue;
            }
            for (const implicitKey of KS_WB_IMPLICIT_KEYS) {
              if (!Object.prototype.hasOwnProperty.call(thEntry, implicitKey)) {
                errors.push(`[云端世界书隐式键] ${spec.key} UID=${uid} 缺失 TavernHelper 驼峰隐式键 "${implicitKey}"`);
                break;
              }
            }
            unionByUid.set(uid, { shardKey: spec.key, thEntry });
          }
        }

        worldbookUnionCount = unionByUid.size;
        if (totalShardEntries !== EXPECTED_CLOUD_WB_TOTAL_COUNT || unionByUid.size !== EXPECTED_CLOUD_WB_TOTAL_COUNT) {
          errors.push(
            `[云端世界书并集] 5 份分片总条目/唯一 UID 必须严格为 ${EXPECTED_CLOUD_WB_TOTAL_COUNT}（16+65+91+114+108），实际总计 ${totalShardEntries}、唯一 ${unionByUid.size}`
          );
        }

        const uid5Entry = unionByUid.get(5)?.thEntry || null;
        if (!uid5Entry) {
          errors.push('[云端世界书哨兵] 并集中缺少 id=5 在场监视器条目');
        } else if (
          uid5Entry.position?.type !== 'at_depth' ||
          uid5Entry.position?.role !== 'user' ||
          uid5Entry.position?.depth !== 1
        ) {
          errors.push(
            `[云端世界书哨兵] id=5 在场监视器位置映射失真：actual={type:${JSON.stringify(uid5Entry.position?.type)}, role:${JSON.stringify(uid5Entry.position?.role)}, depth:${JSON.stringify(uid5Entry.position?.depth)}}，期望 {type:"at_depth", role:"user", depth:1}`
          );
        }

        if (sourceEntriesById) {
          if (sourceEntriesById.size !== EXPECTED_CLOUD_WB_TOTAL_COUNT) {
            errors.push(
              `[云端世界书并集] 源码编译世界书条目数 (${sourceEntriesById.size}) 与期望并集总数 (${EXPECTED_CLOUD_WB_TOTAL_COUNT}) 不一致`
            );
          }
          const missingUids = [];
          const extraUids = [];
          for (const srcUid of sourceEntriesById.keys()) {
            if (!unionByUid.has(srcUid)) missingUids.push(srcUid);
          }
          for (const shardUid of unionByUid.keys()) {
            if (!sourceEntriesById.has(shardUid)) extraUids.push(shardUid);
          }
          if (missingUids.length > 0) {
            errors.push(`[云端世界书并集] 缺失 ${missingUids.length} 个源码 UID: [${missingUids.slice(0, 15).join(', ')}${missingUids.length > 15 ? ', ...' : ''}]`);
          }
          if (extraUids.length > 0) {
            errors.push(`[云端世界书并集] 存在 ${extraUids.length} 个多余未知 UID: [${extraUids.slice(0, 15).join(', ')}${extraUids.length > 15 ? ', ...' : ''}]`);
          }

          for (const [srcUid, srcEntry] of sourceEntriesById.entries()) {
            const matched = unionByUid.get(srcUid);
            if (!matched) continue;
            const lossless = verifyLosslessWorldbookEntry(srcEntry, matched.thEntry);
            if (!lossless.ok) {
              errors.push(
                `[云端世界书无损] UID=${srcUid} (${srcEntry.comment || ''}) 在分片 "${matched.shardKey}" 中存在 ${lossless.diffs.length} 项字段差异: ${lossless.diffs.slice(0, 5).join('; ')}`
              );
            } else {
              worldbookLosslessCount++;
            }
          }
        }
      }
    } catch (err) {
      errors.push(`[云端目录] ${err.message}`);
    }
  }

  // Optional offline backup card check (mandatory whenever present in dist/)
  const offlineJsonPath = path.join(distDir, `KinderSurprise-v${ver}-offline.json`);
  const offlinePngPath = path.join(distDir, `KinderSurprise-v${ver}-offline.png`);
  if (fs.existsSync(offlineJsonPath) || fs.existsSync(offlinePngPath)) {
    offlineChecked = true;
    if (!fs.existsSync(offlineJsonPath)) {
      errors.push(`[离线备份卡] 存在 PNG 但缺少对应 JSON: ${relToRoot(offlineJsonPath)}`);
    } else {
      try {
        const offCard = JSON.parse(fs.readFileSync(offlineJsonPath, 'utf8'));
        const offVer = String(offCard?.data?.character_version || '').trim();
        if (offVer !== ver) {
          errors.push(`[离线备份卡] character_version (${offVer}) 与当前版本 (${ver}) 不一致`);
        }
        const offWbCount = offCard?.data?.character_book?.entries?.length ?? 0;
        if (offWbCount !== EXPECTED_CLOUD_WB_TOTAL_COUNT) {
          errors.push(`[离线备份卡] 内嵌世界书条目数必须保持全量 ${EXPECTED_CLOUD_WB_TOTAL_COUNT}，实际为 ${offWbCount}`);
        }
        const offScripts = offCard?.data?.extensions?.tavern_helper?.scripts ?? [];
        const offSingleAudit = validateSingleRegistryInjection(offScripts, scriptsManifest);
        for (const e of offSingleAudit.errors) {
          errors.push(`[离线备份卡] ${e}`);
        }
        for (const sc of offScripts) {
          const unresolved = String(sc?.content || '').match(/\/\*\s*__KS_INJECT_[A-Z0-9_]+__\s*\*\//);
          if (unresolved) {
            errors.push(`[离线备份卡] 脚本 "${sc.name}" 残留未替换占位符: ${unresolved[0]}`);
          }
        }
      } catch (err) {
        errors.push(`[离线备份卡] 解析 ${relToRoot(offlineJsonPath)} 失败: ${err.message}`);
      }
    }
    if (!fs.existsSync(offlinePngPath)) {
      errors.push(`[离线备份卡] 存在 JSON 但缺少对应 PNG: ${relToRoot(offlinePngPath)}`);
    } else {
      offlinePngBytes = fs.statSync(offlinePngPath).size;
      if (offlinePngBytes >= OFFLINE_CARD_PNG_MAX_BYTES) {
        errors.push(`[离线体积] 离线备份卡 PNG 超过 15.0 MB 预算: ${offlinePngBytes} B`);
      }
    }
  }

  return {
    errors,
    cloudJsonBytes,
    cloudPngBytes,
    loadersTotalBytes,
    cloudFilesCount,
    cloudEmbeddedWbCount,
    worldbookShardCount,
    worldbookUnionCount,
    worldbookLosslessCount,
    offlineChecked,
    offlinePngBytes,
    cloudLoaderScripts,
    cloudBundleScripts,
  };
}

function createIdleWorldStatData(cardVersion = '0.4.2') {
  return {
    元数据: {
      schema版本: 1,
      框架: 'kinder-surprise',
      卡版本: cardVersion,
      身份锁定: true,
      最后更新: '菲莉亚娜3年 · 秋 09:00',
      跨界嘉宾配置: {},
    },
    身份: {
      姓名: '侦探',
      性别与代词: '中性/ta',
      年龄或外观年龄: '20',
      种族或出身: '白银城侦探事务所成员',
      性格: '沉稳敏锐',
      外观与衣着: '深灰风衣与银扣怀表',
      当前目标: '调查莫格街与仓库焦尸案线索',
      所在地点: '白银城-爵区-莫格街-数探事务所',
      身份来历: '原作世界本地人',
      开局设定摘要: '重启莫格街数探事务所，接手仓库无名焦尸案。',
    },
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      小版本: '白银之城 / 公测 1.0',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: {
        id: 'SP-LOC-002',
        显示名: '白银城-爵区-莫格街-数探事务所',
      },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    剧情状态: {
      当前进展: '抵达莫格街数探事务所，开启第一章调查',
      终止条件: '查明仓库焦尸案与失窃白银线索',
      章节可推进: false,
      章节推进依据: '',
      待处理事件: {},
      已完成角色事件: {},
    },
    角色状态: {
      'SP-CHAR-MUNIN-001': {
        显示名: '雾宁',
        代号: '侦探',
        性别: '女',
        身份标签: '侦探事务所成员',
        阵营: '侦探事务所',
        战力基准: 'T4 常规战斗级·中阶',
        _战斗力: 45,
        羁绊契合度: '不适用',
        专属装配: '',
        扩展特征: { 反应釜属性: '冷银共鸣' },
        多形态支持: false,
        突破阶: 0,
        当前在场: true,
        好感度: 20,
        _关系阶段: '留意',
        信任度: 30,
        _信任阶段: '有限协作',
        情欲度: 0,
        _情欲阶段: '平静克制',
        当前态度: '称呼：你；语气：温和沉着；行为：协同核对证物；边界：保持礼貌；变化原因：事务所重开同行办案',
        心里话: '莫格街刚重开张就撞上这起古怪案子，得留神周围。',
        生死状态: '存活',
        所在地点: '白银城-爵区-莫格街-数探事务所',
        当前关系标签: {},
        即时状态: {},
        已知信息: {},
      },
      'SP-CHAR-HUGIN-001': {
        显示名: '海基',
        代号: '侦探',
        性别: '男',
        身份标签: '侦探事务所成员',
        阵营: '侦探事务所',
        战力基准: 'T4 常规战斗级·中阶',
        _战斗力: 45,
        羁绊契合度: '不适用',
        专属装配: '',
        扩展特征: { 反应釜属性: '冷银共鸣' },
        多形态支持: false,
        突破阶: 0,
        当前在场: false,
        好感度: 15,
        _关系阶段: '留意',
        信任度: 25,
        _信任阶段: '有限协作',
        情欲度: 0,
        _情欲阶段: '平静克制',
        当前态度: '称呼：你；语气：直率冷静；行为：在外围接应；边界：尊重隐私；变化原因：分头核查线索',
        生死状态: '存活',
        所在地点: '白银城-爵区-莫格街-数探事务所',
        当前关系标签: {},
        即时状态: {},
        已知信息: { 初遇缘由: '事务所搭档' },
      },
    },
    持有: {
      金钱: 1500,
      多币种: {
        cross_beacon: 10,
      },
      装备: {},
      背包: {},
      素材: {},
      资产: {},
      _收支账本: [],
      _终端托管: {},
    },
    能力: {
      能力条目: {},
    },
    世界线: {
      原著主角处理模式: '存在且不顶替',
      是否是原著主角: false,
      扮演原著主角ID: '',
      排除角色ID列表: [],
      排除后主线交接策略: '平滑交棒',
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

function getByDotPath(root, dotPath) {
  const parts = String(dotPath || '').split('.').filter(Boolean);
  let cur = root;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function normalizePairingIndexEntries(pairingResult) {
  if (!pairingResult) return [];
  if (pairingResult instanceof Map) return [...pairingResult.entries()];
  if (Array.isArray(pairingResult)) {
    return pairingResult.map((item, idx) => [item?.id || item?.charId || String(idx), item]);
  }
  if (typeof pairingResult === 'object') {
    if (pairingResult.byId && typeof pairingResult.byId === 'object') {
      return pairingResult.byId instanceof Map
        ? [...pairingResult.byId.entries()]
        : Object.entries(pairingResult.byId);
    }
    return Object.entries(pairingResult);
  }
  return [];
}

/**
 * 执行全部 8 道离线质量与安全硬门禁。
 */
export async function runValidation({
  srcDir = DEFAULT_PATHS.srcDir,
  distDir = DEFAULT_PATHS.distDir,
  withBuild = false,
  checkCloudDist = true,
} = {}) {
  const gates = [];

  if (withBuild) {
    await buildCard({ srcDir, distDir });
  }

  // ==================== Gate A: Manifest, Structure, Version Parity, Dual-Mode Cloud/Offline & World Maps Gate ====================
  let assembled = null;
  let assembledCloud = null;
  let resolvedCardVersion = '0.4.2';
  let loadedRegistryMod = null;
  let cloudArtifactAudit = null;
  {
    const errors = [];
    let summary = '';
    try {
      assembled = await assembleCardFromSrc(srcDir, { mode: 'offline' });
      try {
        assembledCloud = await assembleCardFromSrc(srcDir, { mode: 'cloud' });
      } catch (err) {
        assembledCloud = null;
        errors.push(`[云端组装] assembleCardFromSrc(mode='cloud') 失败: ${err.message}`);
      }
      const { card, stats } = assembled;

      if (card.spec !== 'chara_card_v3') {
        errors.push(`card.spec 应为 "chara_card_v3"，实际为 ${JSON.stringify(card.spec)}`);
      }
      if (card.spec_version !== '3.0') {
        errors.push(`card.spec_version 应为 "3.0"，实际为 ${JSON.stringify(card.spec_version)}`);
      }
      if (card?.data?.name !== 'KinderSurprise') {
        errors.push(`data.name 应为 "KinderSurprise"，实际为 ${JSON.stringify(card?.data?.name)}`);
      }
      const cardVersion = typeof card?.data?.character_version === 'string'
        ? card.data.character_version.trim()
        : '';
      if (!cardVersion) {
        errors.push('缺少有效的 data.character_version');
      } else {
        resolvedCardVersion = cardVersion;
      }

      const extWorld = card?.data?.extensions?.world;
      const wbName = card?.data?.character_book?.name;
      if (extWorld !== 'KinderSurprise' || wbName !== 'KinderSurprise' || extWorld !== wbName) {
        errors.push(`世界书绑定不匹配：extensions.world=${JSON.stringify(extWorld)}, character_book.name=${JSON.stringify(wbName)}（均须为 "KinderSurprise"）`);
      }

      const regexCount = card?.data?.extensions?.regex_scripts?.length ?? 0;
      const scriptCount = card?.data?.extensions?.tavern_helper?.scripts?.length ?? 0;
      const wbCount = card?.data?.character_book?.entries?.length ?? 0;

      if (regexCount !== 12) {
        errors.push(`正则脚本数应严格为 12，实际为 ${regexCount}`);
      }
      if (scriptCount !== 5) {
        errors.push(`Tavern Helper 助手脚本数应严格为 5，实际为 ${scriptCount}`);
      }
      if (wbCount <= 0) {
        errors.push('世界书条目数不能为空（实际为 0）');
      }

      const firstMes = String(card?.data?.first_mes || '');
      if (!firstMes.includes('ks-opening-shell')) {
        errors.push('first_mes 缺少 #ks-opening-shell 挂载壳');
      }
      if (!firstMes.includes('<!-- /ks-opening-shell -->')) {
        errors.push('first_mes 缺少 <!-- /ks-opening-shell --> 闭合锚点注释');
      }
      if (!firstMes.includes('<StatusPlaceHolderImpl/>')) {
        errors.push('first_mes 缺少 <StatusPlaceHolderImpl/> 占位符');
      }

      for (const sc of card?.data?.extensions?.tavern_helper?.scripts ?? []) {
        const unresolved = String(sc.content || '').match(/\/\*\s*__KS_INJECT_[A-Z0-9_]+__\s*\*\//);
        if (unresolved) {
          errors.push(`脚本 "${sc.name}" 残留未替换的构建注入占位符: ${unresolved[0]}`);
        }
      }

      // A1.5: Shift-Left Single-Copy KS_REGISTRY Injection Gate (exact 1 compiled declaration, strictly in 01_ks_opening.js)
      let scriptsManifest = null;
      const scriptsManifestPath = path.join(srcDir, 'scripts', 'manifest.json');
      if (fs.existsSync(scriptsManifestPath)) {
        try {
          scriptsManifest = JSON.parse(fs.readFileSync(scriptsManifestPath, 'utf8'));
        } catch (err) {
          errors.push(`[脚本清单] 解析 src/scripts/manifest.json 失败: ${err.message}`);
        }
      }
      const singleRegAudit = validateSingleRegistryInjection(
        card?.data?.extensions?.tavern_helper?.scripts ?? [],
        scriptsManifest
      );
      errors.push(...singleRegAudit.errors);
      const singleRegistryOk = singleRegAudit.errors.length === 0;

      // A2: Shift-Left Version Parity Gate
      // 4 authoritative sources: package.json === card.json === KS_REGISTRY.meta === 03_zod_schema.js (卡版本 prefault)
      // Plus 0004_InitVar baseline semver guard (valid semver <= cardVersion so UI/script-only releases never force mutating src/worldbook/)
      const pkgPath = path.join(ROOT_DIR, 'package.json');
      let pkgVersion = '';
      if (!fs.existsSync(pkgPath)) {
        errors.push('[版本一致] 找不到根目录 package.json');
      } else {
        try {
          const pkgJson = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
          pkgVersion = typeof pkgJson?.version === 'string' ? pkgJson.version.trim() : '';
          if (!pkgVersion) {
            errors.push('[版本一致] package.json 缺少有效的 version 字段');
          }
        } catch (err) {
          errors.push(`[版本一致] 解析 package.json 失败: ${err.message}`);
        }
      }

      let registrySnapshot = null;
      let registryVersion = '';
      try {
        const registryPath = path.join(srcDir, 'registry', 'index.mjs');
        const registryMod = await import(pathToFileURL(registryPath).href);
        loadedRegistryMod = registryMod;
        registrySnapshot = typeof registryMod.getCompiledRegistrySnapshot === 'function'
          ? registryMod.getCompiledRegistrySnapshot()
          : registryMod.KS_REGISTRY;
        registryVersion = typeof registrySnapshot?.meta?.version === 'string'
          ? registrySnapshot.meta.version.trim()
          : '';
        if (!registryVersion) {
          errors.push('[版本一致] KS_REGISTRY.meta.version 缺失或为空');
        }
      } catch (err) {
        errors.push(`[注册表加载] 读取 src/registry/index.mjs 失败: ${err.message}`);
      }

      const zodSchemaPath = path.join(srcDir, 'scripts', '03_zod_schema.js');
      let zodVersion = '';
      if (!fs.existsSync(zodSchemaPath)) {
        errors.push('[版本一致] 找不到 src/scripts/03_zod_schema.js');
      } else {
        try {
          zodVersion = extractZodSchemaCardVersion(fs.readFileSync(zodSchemaPath, 'utf8'));
          if (!zodVersion) {
            errors.push('[版本一致] src/scripts/03_zod_schema.js 缺少可解析的「卡版本」prefault 字段');
          }
        } catch (err) {
          errors.push(`[版本一致] 读取 src/scripts/03_zod_schema.js 失败: ${err.message}`);
        }
      }

      const initVarEntry = (card?.data?.character_book?.entries ?? []).find(
        (e) => e.id === 4 || String(e.comment || '').includes('[InitVar]')
      );
      let initVarVersion = '';
      let initVarBaselineOk = false;
      if (!initVarEntry) {
        errors.push('[版本一致] 找不到世界书条目 id=4 ([InitVar]世界初始设定)');
      } else {
        initVarVersion = extractInitVarCardVersion(initVarEntry.content);
        if (!initVarVersion) {
          errors.push('[版本一致] 0004_id4_世界初始设定.md ([InitVar]) 缺少可解析的「卡版本」字段');
        } else if (!parseSemverTuple(initVarVersion)) {
          errors.push(`[版本一致] 0004_id4_世界初始设定.md ([InitVar]) 卡版本 "${initVarVersion}" 不是合法 semver`);
        } else if (cardVersion && parseSemverTuple(cardVersion)) {
          const cmp = compareSemver(initVarVersion, cardVersion);
          if (cmp === null || cmp > 0) {
            errors.push(
              `[版本漂移] 0004_InitVar 卡版本 (${initVarVersion}) 不得高于当前卡版本 (${cardVersion})`
            );
          } else {
            initVarBaselineOk = true;
          }
        }
      }

      let versionParityOk = false;
      if (pkgVersion && cardVersion && registryVersion && zodVersion) {
        if (
          pkgVersion !== cardVersion ||
          cardVersion !== registryVersion ||
          cardVersion !== zodVersion
        ) {
          errors.push(
            `[版本漂移] 四源版本号不一致！package.json=${pkgVersion} | card.json=${cardVersion} | KS_REGISTRY.meta=${registryVersion} | 03_zod_schema=${zodVersion}`
          );
        } else if (initVarBaselineOk) {
          versionParityOk = true;
        }
      }

      // A3: Official 4-World Registration, Registry Hydration Equivalence, Cloud/Offline Artifacts, Default Chapter Parity, `maps: []` & Economy Benchmark
      let mapCount = 0;
      let worldCount = 0;
      let economyOk = false;
      let defaultChapterOk = false;
      let hydrationOk = false;
      let cloudDistOk = false;
      let loadedHydratorMod = null;
      try {
        const hydratorPath = path.join(srcDir, 'scripts', 'shared', 'registry-hydrator.js');
        if (!fs.existsSync(hydratorPath)) {
          errors.push('[注册表水合] 缺少共享水合模块 src/scripts/shared/registry-hydrator.js');
        } else {
          loadedHydratorMod = await import(pathToFileURL(hydratorPath).href);
        }
      } catch (err) {
        errors.push(`[注册表水合] 加载 src/scripts/shared/registry-hydrator.js 失败: ${err.message}`);
      }

      if (registrySnapshot) {
        const mountedWorlds = Array.isArray(registrySnapshot.worldList) ? registrySnapshot.worldList : [];
        worldCount = mountedWorlds.length;
        const mountedIds = new Set(mountedWorlds.map((w) => w?.id).filter(Boolean));
        for (const requiredWorld of REQUIRED_OFFICIAL_WORLD_IDS) {
          if (!mountedIds.has(requiredWorld)) {
            errors.push(`[世界注册] KS_REGISTRY.worldList 缺少必填正式世界 "${requiredWorld}"`);
          }
          if (!registrySnapshot.worlds || !registrySnapshot.worlds[requiredWorld]) {
            errors.push(`[世界注册] KS_REGISTRY.worlds 缺少必填正式世界映射 "${requiredWorld}"`);
          }
        }
        const hydAudit = validateRegistryHydration(registrySnapshot, loadedHydratorMod);
        hydrationOk = hydAudit.errors.length === 0;
        errors.push(...hydAudit.errors);

        const defaultChapterAudit = validateDefaultChapterParity(
          registrySnapshot,
          initVarEntry ? String(initVarEntry.content || '') : ''
        );
        defaultChapterOk = defaultChapterAudit.errors.length === 0;
        errors.push(...defaultChapterAudit.errors);

        const mapAudit = validateWorldMaps(registrySnapshot);
        mapCount = mapAudit.mapCount;
        errors.push(...mapAudit.errors);

        const econAudit = validateEconomySchema(registrySnapshot);
        economyOk = econAudit.errors.length === 0;
        errors.push(...econAudit.errors);
      }

      const sourceWbEntries = card?.data?.character_book?.entries ?? [];
      const sourceWbById = new Map(sourceWbEntries.map((e) => [Number(e?.id), e]));

      if (assembledCloud?.mode === 'cloud') {
        const acCard = assembledCloud.card;
        const acExtWorld = acCard?.data?.extensions?.world;
        const acWbName = acCard?.data?.character_book?.name;
        if (acExtWorld !== 'KinderSurprise' || acWbName !== 'KinderSurprise') {
          errors.push(
            `[云端组装卡] 世界书绑定须为 "KinderSurprise"，实际 extensions.world=${JSON.stringify(acExtWorld)}, character_book.name=${JSON.stringify(acWbName)}`
          );
        }
        const acExpectedCoreSha = assembledCloud?.cloudManifest?.worldbooks?.core?.sha256 || null;
        const acWbAudit = validateCloudEmbeddedWorldbook(acCard?.data?.character_book?.entries, {
          cardVersion: resolvedCardVersion,
          expectedCoreSha256: acExpectedCoreSha,
          sourceEntriesById: sourceWbById,
          labelPrefix: '[云端组装卡世界书]',
        });
        errors.push(...acWbAudit.errors);

        const acScripts = acCard?.data?.extensions?.tavern_helper?.scripts ?? [];
        let acLoaderBytes = 0;
        for (const sc of acScripts) {
          const name = String(sc?.name || '');
          if (name.toUpperCase() === 'MVU') continue;
          const bytes = Buffer.byteLength(String(sc?.content || ''), 'utf8');
          acLoaderBytes += bytes;
          if (bytes >= CLOUD_LOADER_SINGLE_MAX_BYTES) {
            errors.push(`[云端组装体积] Loader "${name}" 超过 11 KB 硬预算: ${bytes} B`);
          }
        }
        if (acLoaderBytes >= CLOUD_LOADERS_TOTAL_MAX_BYTES) {
          errors.push(`[云端组装体积] 4 份 Loader 合计超 44 KB 硬预算: ${acLoaderBytes} B`);
        }
      }

      if (checkCloudDist) {
        cloudArtifactAudit = validateCloudArtifacts({
          distDir,
          cardVersion: resolvedCardVersion,
          registrySnapshot,
          hydratorMod: loadedHydratorMod,
          scriptsManifest,
          sourceCharacterBook: card?.data?.character_book || null,
        });
        cloudDistOk = cloudArtifactAudit.errors.length === 0;
        errors.push(...cloudArtifactAudit.errors);
      }

      const cloudLabel = checkCloudDist
        ? `云端(${cloudDistOk ? `${(cloudArtifactAudit.cloudPngBytes / (1024 * 1024)).toFixed(2)}MB/云书${cloudArtifactAudit.cloudEmbeddedWbCount}+${cloudArtifactAudit.worldbookLosslessCount}无损` : 'FAIL'}${cloudArtifactAudit?.offlineChecked ? `/离线${(cloudArtifactAudit.offlinePngBytes / (1024 * 1024)).toFixed(2)}MB` : ''})`
        : '云端(SKIP)';

      summary = `CCv3 v${cardVersion || '?'} (${versionParityOk ? '4源一致' : '版本异常'}) | 水合(${hydrationOk ? 'OK' : 'FAIL'}) | ${cloudLabel} | 世界 ${worldCount} | 默认章(${defaultChapterOk ? 'OK' : 'FAIL'}) | 世界书 ${stats.worldbookEntries} | 正则 ${stats.regexScripts} | 脚本 ${stats.tavernHelperScripts} | 地图 ${mapCount} | 注册表单份(${singleRegistryOk ? 'OK' : 'FAIL'}) | 经济(${economyOk ? 'OK' : 'FAIL'})`;
    } catch (err) {
      errors.push(`组装角色卡失败: ${err.message}`);
      summary = '组装异常';
    }

    gates.push({
      id: 'Gate A',
      name: '清单与结构门禁',
      passed: errors.length === 0,
      summary,
      errors,
    });
  }

  // ==================== Gate B: JS Syntax & Security Gate (0 High) ====================
  {
    const errors = [];
    let checkedScripts = 0;
    let scannedSrcFiles = 0;
    let scannedPrivacyFiles = 0;

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-validate-'));
    try {
      const thScripts = assembled?.card?.data?.extensions?.tavern_helper?.scripts ?? [];

      // B1: Compile all 5 assembled scripts (ESM via node --check on .mjs temp file, classic via vm.Script)
      for (let i = 0; i < thScripts.length; i++) {
        const sc = thScripts[i];
        const code = String(sc.content || '');
        const label = `assembled[${i}]:${sc.name}`;
        checkedScripts++;

        if (isLikelyEsm(code)) {
          const tmpFile = path.join(tmpDir, `script_${i}.mjs`);
          fs.writeFileSync(tmpFile, code, 'utf8');
          const res = runNodeCheck(tmpFile);
          if (!res.ok) {
            errors.push(`[语法] ESM 脚本 ${label} 编译失败: ${res.error}`);
          }
        } else {
          try {
            new vm.Script(code, { filename: `${sc.name || `script_${i}`}.js` });
          } catch (err) {
            errors.push(`[语法] 脚本 ${label} vm.Script 编译失败: ${err.message}`);
          }
        }

        // B2: Security checks on assembled script code (comment-stripped)
        const stripped = stripJsComments(code);
        for (const rule of FORBIDDEN_CODE_RULES) {
          const m = rule.pattern.exec(stripped);
          if (m) {
            const line = findLineNumber(stripped, m.index);
            errors.push(`[安全-High] 汇编脚本 ${label}:${line} 命中禁用模式 ${rule.label}`);
          }
        }
      }

      // Check cloud loader template, compiled cloud loaders, and compiled cloud bundle scripts (strict 0 eval / new Function)
      const checkScriptSyntaxAndSecurity = (label, code, tmpIdx, { forbid91qubaobao = false } = {}) => {
        checkedScripts++;
        if (isLikelyEsm(code)) {
          const tmpFile = path.join(tmpDir, `cloud_extra_${tmpIdx}.mjs`);
          fs.writeFileSync(tmpFile, code, 'utf8');
          const res = runNodeCheck(tmpFile);
          if (!res.ok) {
            errors.push(`[语法] ESM 脚本 ${label} 编译失败: ${res.error}`);
          }
        } else {
          try {
            new vm.Script(code, { filename: `${label}.js` });
          } catch (err) {
            errors.push(`[语法] 脚本 ${label} vm.Script 编译失败: ${err.message}`);
          }
        }
        const stripped = stripJsComments(code);
        for (const rule of FORBIDDEN_CODE_RULES) {
          const m = rule.pattern.exec(stripped);
          if (m) {
            const line = findLineNumber(stripped, m.index);
            errors.push(`[安全-High] ${label}:${line} 命中禁用模式 ${rule.label}`);
          }
        }
        if (forbid91qubaobao && CLOUD_FORBIDDEN_HOST_RE.test(code)) {
          errors.push(`[云端红线] ${label} 严禁包含 91qubaobao.com`);
        }
      };

      let extraScriptIdx = 0;
      const cloudLoaderTplAbs = path.join(srcDir, 'scripts', 'cloud-loader.template.js');
      if (!fs.existsSync(cloudLoaderTplAbs)) {
        errors.push('[云端模板] 缺少 src/scripts/cloud-loader.template.js');
      } else {
        checkScriptSyntaxAndSecurity(
          'src/scripts/cloud-loader.template.js',
          fs.readFileSync(cloudLoaderTplAbs, 'utf8'),
          extraScriptIdx++,
          { forbid91qubaobao: true }
        );
      }

      if (cloudArtifactAudit?.cloudLoaderScripts?.length) {
        for (const ls of cloudArtifactAudit.cloudLoaderScripts) {
          checkScriptSyntaxAndSecurity(`cloud-loader:${ls.name}`, ls.content, extraScriptIdx++, { forbid91qubaobao: true });
        }
      } else if (assembledCloud?.mode === 'cloud' && assembledCloud?.card?.data?.extensions?.tavern_helper?.scripts) {
        for (const sc of assembledCloud.card.data.extensions.tavern_helper.scripts) {
          if (String(sc?.name || '').toUpperCase() === 'MVU') continue;
          checkScriptSyntaxAndSecurity(`assembled-cloud:${sc.name}`, String(sc.content || ''), extraScriptIdx++, { forbid91qubaobao: true });
        }
      }

      if (cloudArtifactAudit?.cloudBundleScripts?.length) {
        for (const bs of cloudArtifactAudit.cloudBundleScripts) {
          checkScriptSyntaxAndSecurity(`cloud-bundle:${bs.file}`, bs.content, extraScriptIdx++);
        }
      }

      // Check shared ESM modules & registry modules syntax (explicitly requiring economy-helper.js, registry-hydrator.js, worldbook-shard-codec.js, cloud-worldbook-mounter.js)
      const economyHelperAbs = path.join(srcDir, 'scripts', 'shared', 'economy-helper.js');
      if (!fs.existsSync(economyHelperAbs)) {
        errors.push('[经济模块] 缺少共享经济换算模块 src/scripts/shared/economy-helper.js');
      }
      const registryHydratorAbs = path.join(srcDir, 'scripts', 'shared', 'registry-hydrator.js');
      if (!fs.existsSync(registryHydratorAbs)) {
        errors.push('[水合模块] 缺少共享注册表水合模块 src/scripts/shared/registry-hydrator.js');
      }
      const wbShardCodecAbs = path.join(srcDir, 'scripts', 'shared', 'worldbook-shard-codec.js');
      if (!fs.existsSync(wbShardCodecAbs)) {
        errors.push('[分片编解码] 缺少共享世界书编解码模块 src/scripts/shared/worldbook-shard-codec.js');
      } else {
        checkScriptSyntaxAndSecurity(
          'src/scripts/shared/worldbook-shard-codec.js',
          fs.readFileSync(wbShardCodecAbs, 'utf8'),
          extraScriptIdx++,
          { forbid91qubaobao: true }
        );
      }
      const cloudWbMounterAbs = path.join(srcDir, 'scripts', 'shared', 'cloud-worldbook-mounter.js');
      if (!fs.existsSync(cloudWbMounterAbs)) {
        errors.push('[云端世界书挂载] 缺少共享世界书动态挂载模块 src/scripts/shared/cloud-worldbook-mounter.js');
      } else {
        const mounterCode = fs.readFileSync(cloudWbMounterAbs, 'utf8');
        checkScriptSyntaxAndSecurity(
          'src/scripts/shared/cloud-worldbook-mounter.js',
          mounterCode,
          extraScriptIdx++,
          { forbid91qubaobao: true }
        );
        const mounterStripped = stripJsComments(mounterCode);
        const dialogMatch = NATIVE_BLOCKING_DIALOG_RE.exec(mounterStripped);
        if (dialogMatch) {
          const line = findLineNumber(mounterStripped, dialogMatch.index);
          errors.push(`[安全-High] src/scripts/shared/cloud-worldbook-mounter.js:${line} 禁止使用原生阻塞弹窗 (${dialogMatch[0].trim()})`);
        }
      }
      const extraJsFiles = [
        ...collectTextFiles(path.join(srcDir, 'registry')),
        ...collectTextFiles(path.join(srcDir, 'scripts', 'shared')),
      ].filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));

      for (let i = 0; i < extraJsFiles.length; i++) {
        const abs = extraJsFiles[i];
        const code = fs.readFileSync(abs, 'utf8');
        const tmpFile = path.join(tmpDir, `module_${i}.mjs`);
        fs.writeFileSync(tmpFile, code, 'utf8');
        const res = runNodeCheck(tmpFile);
        if (!res.ok) {
          errors.push(`[语法] 模块 ${relToRoot(abs)} 语法检查失败: ${res.error}`);
        }
        const stripped = stripJsComments(code);
        for (const rule of FORBIDDEN_CODE_RULES) {
          const m = rule.pattern.exec(stripped);
          if (m) {
            const line = findLineNumber(stripped, m.index);
            errors.push(`[安全-High] 模块 ${relToRoot(abs)}:${line} 命中禁用模式 ${rule.label}`);
          }
        }
      }

      // Also scan UI HTML files for forbidden DOM / eval APIs
      const uiHtmlFiles = collectTextFiles(path.join(srcDir, 'ui')).filter((f) => f.endsWith('.html'));
      for (const abs of uiHtmlFiles) {
        const stripped = stripHtmlAndCssComments(fs.readFileSync(abs, 'utf8'));
        for (const rule of FORBIDDEN_CODE_RULES) {
          const m = rule.pattern.exec(stripped);
          if (m) {
            const line = findLineNumber(stripped, m.index);
            errors.push(`[安全-High] 模板 ${relToRoot(abs)}:${line} 命中禁用模式 ${rule.label}`);
          }
        }
      }

      // B3: Single-source MVU loader iron rule
      const mvuLoaderPath = path.join(srcDir, 'scripts', '00_mvu_loader.js');
      if (!fs.existsSync(mvuLoaderPath)) {
        errors.push('[MVU单源] 缺少 src/scripts/00_mvu_loader.js');
      } else {
        const rawLoader = fs.readFileSync(mvuLoaderPath, 'utf8').trim();
        const expectedSingle = `import '${SINGLE_SOURCE_MVU_URL}';`;
        const expectedDouble = `import "${SINGLE_SOURCE_MVU_URL}";`;
        if (rawLoader !== expectedSingle && rawLoader !== expectedDouble) {
          errors.push(
            `[MVU单源] src/scripts/00_mvu_loader.js 违反单源铁律！必须严格仅为 import '${SINGLE_SOURCE_MVU_URL}';`
          );
        }
      }
      const assembledMvu = thScripts.find((s) => String(s.name || '').toUpperCase() === 'MVU');
      if (assembledMvu) {
        const assembledRaw = String(assembledMvu.content || '').trim();
        if (
          assembledRaw !== `import '${SINGLE_SOURCE_MVU_URL}';` &&
          assembledRaw !== `import "${SINGLE_SOURCE_MVU_URL}";`
        ) {
          errors.push('[MVU单源] 组装后的 MVU 脚本违反单源 MagVarUpdate 铁律');
        }
      }

      // B4: Zero Xenoblade leftovers + Approved external image host whitelist across ALL src/ text files
      const allSrcFiles = collectTextFiles(srcDir);
      scannedSrcFiles = allSrcFiles.length;
      for (const abs of allSrcFiles) {
        const rel = relToRoot(abs);
        const content = fs.readFileSync(abs, 'utf8');
        for (const rule of XENOBLADE_LEFTOVERS) {
          const m = rule.pattern.exec(content);
          if (m) {
            const line = findLineNumber(content, m.index);
            errors.push(`[残留] ${rel}:${line} 检测到异度蓝本残留 "${rule.label}"`);
          }
        }

        // External image URLs must strictly use approved personal imagehost /i/ paths
        EXTERNAL_IMAGE_URL_RE.lastIndex = 0;
        let urlMatch;
        while ((urlMatch = EXTERNAL_IMAGE_URL_RE.exec(content)) !== null) {
          const foundUrl = urlMatch[0];
          if (!APPROVED_MEDIA_URL_RE.test(foundUrl)) {
            const line = findLineNumber(content, urlMatch.index);
            errors.push(`[外链图床] ${rel}:${line} 存在未批准的外部图片 URL: ${foundUrl}`);
          } else if (!MEDIA_SSOT_FILES.has(rel)) {
            const ext = path.extname(abs).toLowerCase();
            const codeCheck = (ext === '.js' || ext === '.mjs')
              ? stripJsComments(content)
              : (ext === '.html' ? stripHtmlAndCssComments(content) : content);
            if (codeCheck.includes(foundUrl)) {
              const line = findLineNumber(content, urlMatch.index);
              errors.push(`[图床单源] ${rel}:${line} 禁止在 media-urls.mjs / media-helper.js 之外硬编码图床图片 URL: ${foundUrl}`);
            }
          }
        }
      }

      // B5: Zero local privacy paths or secrets across src/, docs/, and all root trackable text/config files (README.md, AGENTS.md, NEXT.md, package.json, etc.)
      const privacyFileSet = new Set([
        ...allSrcFiles,
        ...collectTextFiles(path.join(ROOT_DIR, 'docs')),
        ...collectRootTrackableFiles(ROOT_DIR),
      ]);
      const privacyFiles = [...privacyFileSet].sort((a, b) => a.localeCompare(b));
      scannedPrivacyFiles = privacyFiles.length;
      for (const abs of privacyFiles) {
        const content = fs.readFileSync(abs, 'utf8');
        for (const rule of PRIVACY_AND_SECRET_RULES) {
          const m = rule.pattern.exec(content);
          if (m) {
            const line = findLineNumber(content, m.index);
            errors.push(`[隐私/密钥] ${relToRoot(abs)}:${line} 命中 ${rule.label}`);
          }
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    gates.push({
      id: 'Gate B',
      name: 'JS 语法与安全门禁',
      passed: errors.length === 0,
      summary: `编译 ${checkedScripts} 脚本 | 扫描 src ${scannedSrcFiles} 文件 / 隐私范围 ${scannedPrivacyFiles} 文件 | High=${errors.length}`,
      errors,
    });
  }

  // ==================== Gate C: CSS Prefix Pollution Gate ====================
  {
    const errors = [];
    const uiFiles = [
      ...collectTextFiles(path.join(srcDir, 'ui', 'regex')),
      ...collectTextFiles(path.join(srcDir, 'ui', 'templates')),
    ];
    const scriptFiles = collectTextFiles(path.join(srcDir, 'scripts'));
    let scannedCount = 0;

    for (const abs of uiFiles) {
      scannedCount++;
      const raw = fs.readFileSync(abs, 'utf8');
      const stripped = stripHtmlAndCssComments(raw);
      for (const rule of CSS_POLLUTION_RULES) {
        const m = rule.pattern.exec(stripped);
        if (m) {
          const line = findLineNumber(stripped, m.index);
          errors.push(`[CSS污染] ${relToRoot(abs)}:${line} 命中 ${rule.label}`);
        }
      }
      HTML_BARE_CLASS_RE.lastIndex = 0;
      let cm;
      while ((cm = HTML_BARE_CLASS_RE.exec(stripped)) !== null) {
        const classVal = cm[1] ?? cm[2] ?? '';
        const tokens = classVal.split(/\s+/).filter(Boolean);
        for (const tok of tokens) {
          if (BARE_FORBIDDEN_CLASS_TOKENS.has(tok)) {
            const line = findLineNumber(stripped, cm.index);
            errors.push(`[CSS污染] ${relToRoot(abs)}:${line} HTML class 包含未加 ks- 前缀的裸类名 "${tok}"`);
          }
        }
      }
    }

    for (const abs of scriptFiles) {
      scannedCount++;
      const raw = fs.readFileSync(abs, 'utf8');
      const stripped = stripJsComments(raw);
      for (const rule of CSS_POLLUTION_RULES) {
        const m = rule.pattern.exec(stripped);
        if (m) {
          const line = findLineNumber(stripped, m.index);
          errors.push(`[CSS污染] ${relToRoot(abs)}:${line} 脚本样式命中 ${rule.label}`);
        }
      }
    }

    // Also inspect inline replaceString entries in assembled regex_scripts
    for (const rx of assembled?.card?.data?.extensions?.regex_scripts ?? []) {
      const stripped = stripHtmlAndCssComments(String(rx.replaceString || ''));
      for (const rule of CSS_POLLUTION_RULES) {
        const m = rule.pattern.exec(stripped);
        if (m) {
          errors.push(`[CSS污染] 正则 "${rx.scriptName}" 替换模板命中 ${rule.label}`);
        }
      }
    }

    gates.push({
      id: 'Gate C',
      name: 'CSS 前缀污染门禁',
      passed: errors.length === 0,
      summary: `检查 ${scannedCount} 份 UI/脚本文件（禁止裸 loading/thinking/shimmer 污染）`,
      errors,
    });
  }

  // Resolve worldbook entries independently even if full card assembly failed (e.g. missing script),
  // so Gate D and Gate E always run and never vacuously pass on 0 entries.
  let wbEntries = assembled?.card?.data?.character_book?.entries ?? [];
  let wbLoadError = null;
  if (wbEntries.length === 0) {
    try {
      const wb = buildWorldbook(srcDir);
      wbEntries = Array.isArray(wb?.entries) ? wb.entries : [];
    } catch (err) {
      wbLoadError = err.message;
    }
  }

  // ==================== Gate D: Worldbook Character Format v1 & Keyword Protection Gate ====================
  {
    const errors = [];
    let charEntryCount = 0;
    let pairedGroupCount = 0;
    let track1Count = 0;
    let track2Count = 0;
    let keyErrorCount = 0;

    if (wbLoadError) {
      errors.push(`[世界书加载失败] ${wbLoadError}`);
    } else if (wbEntries.length === 0) {
      errors.push('[世界书为空] 世界书条目数为 0，无法通过角色格式与关键词门禁');
    }

    try {
      const parserPath = path.join(srcDir, 'scripts', 'shared', 'character-parser.js');
      const parserMod = await import(pathToFileURL(parserPath).href);
      const { parseCharacterFormatV1, buildCharacterPairingIndex, KS_CHAR_ID_PATTERN } = parserMod;

      if (typeof parseCharacterFormatV1 !== 'function') {
        throw new Error('src/scripts/shared/character-parser.js 缺少导出函数 parseCharacterFormatV1');
      }
      if (typeof buildCharacterPairingIndex !== 'function') {
        throw new Error('src/scripts/shared/character-parser.js 缺少导出函数 buildCharacterPairingIndex');
      }
      const charIdRe = KS_CHAR_ID_PATTERN instanceof RegExp
        ? KS_CHAR_ID_PATTERN
        : /^[A-Z][A-Z0-9_-]{1,15}-CHAR-[A-Z0-9_-]{2,48}$/;

      const characterEntries = [];
      const parsedRecords = [];

      for (const entry of wbEntries) {
        const content = String(entry.content || '');
        const comment = String(entry.comment || '');
        const isPublicHelper = entry.id === 10 || comment.includes('公共函数');

        // D1: Strict primary keyword hygiene (Shift-Left AI-01: forbid bare 1-char CJK & <=2-char ASCII even with selective=true)
        const keyErrs = validateWorldbookEntryKeys(entry);
        keyErrorCount += keyErrs.length;
        errors.push(...keyErrs);

        // D2: No copy-pasted xbwReadStatData / ksReadStatData fallback implementations outside 公共函数
        if (!isPublicHelper) {
          if (/\bxbw(?:ReadStatData|VisibleState|FormatYaml|IsDesireLocked)\b/.test(content)) {
            errors.push(`[单源函数] 非公共函数条目 id=${entry.id} (${comment}) 含异度函数名 xbwReadStatData/xbw*`);
          }
          const hasCopyPastedFallback =
            /typeof\s+ks(?:ReadStatData|VisibleState|FormatYaml|IsDesireLocked)\s*===\s*['"]function['"]\s*\?\s*ks[A-Za-z]+\s*:\s*\(\s*\([^)]*\)\s*=>\s*\{[\s\S]{40,}/.test(content) ||
            /slot\?\.stat_data|variables\?\.stat_data|getvar\s*\(\s*['"]stat_data['"]|getMessageVar\s*\(\s*['"]stat_data['"]/.test(content) ||
            /chatMetadata\s*\?\?\s*[^\n]*chat_metadata/.test(content) ||
            /\bdefine\s*\(\s*['"]ks(?:ReadStatData|VisibleState|FormatYaml|IsDesireLocked)['"]/.test(content);
          if (hasCopyPastedFallback) {
            errors.push(`[单源函数] 非公共函数条目 id=${entry.id} (${comment}) 存在复制粘贴的 ksReadStatData 兜底实现（须统一调用 0010 公共函数）`);
          }
        }

        // D3: Identify and validate Character Format v1 entries
        const looksLikeChar =
          /\[角色(?:-[详略])?\]/.test(comment) ||
          /<角色档案_[详略]>/.test(content) ||
          /^\s*人物ID\s*[:：]/m.test(content);
        const parsed = parseCharacterFormatV1(content, entry);

        if (looksLikeChar || parsed?.isCharacterEntry) {
          charEntryCount++;
          characterEntries.push(entry);
          parsedRecords.push({ entry, parsed });

          if (!parsed?.isCharacterEntry) {
            errors.push(`[角色格式] 条目 id=${entry.id} (${comment}) 未被识别为合法角色档案`);
            continue;
          }

          const meta = parsed.meta || {};
          if (!meta.id || !charIdRe.test(String(meta.id))) {
            errors.push(`[角色格式] 条目 id=${entry.id} (${comment}) 元信息.人物ID 非法: ${JSON.stringify(meta.id)}`);
          }
          if (!meta.workId || typeof meta.workId !== 'string') {
            errors.push(`[角色格式] 条目 id=${entry.id} (${comment}) 缺少元信息.作品ID`);
          }
          if (!meta.displayName || typeof meta.displayName !== 'string') {
            errors.push(`[角色格式] 条目 id=${entry.id} (${comment}) 缺少元信息.显示名`);
          }
          if (meta.archiveVersion !== '详细' && meta.archiveVersion !== '缩略') {
            errors.push(`[角色格式] 条目 id=${entry.id} (${comment}) 元信息.档案版本须为 详细/缩略，实际: ${JSON.stringify(meta.archiveVersion)}`);
          }

          if (parsed.archiveKind === 'detail') {
            const app = parsed.appearanceSummary || {};
            const hasAppearance = Boolean(app.外貌 && String(app.外貌).trim());
            const hasOutfit = Boolean(
              (app.服装 && String(app.服装).trim()) ||
              (app.上装 && String(app.上装).trim()) ||
              (app.下装 && String(app.下装).trim()) ||
              (app.饰品 && String(app.饰品).trim()) ||
              (app.其他 && String(app.其他).trim())
            );
            if (!hasAppearance) {
              errors.push(`[角色格式] 详细角色 id=${entry.id} (${meta.displayName}) 多行外貌解析为空`);
            }
            if (!hasOutfit) {
              errors.push(`[角色格式] 详细角色 id=${entry.id} (${meta.displayName}) 多行服装解析为空`);
            }

            const loadout = parsed.initialLoadout;
            if (!loadout || typeof loadout !== 'object') {
              errors.push(`[角色格式] 详细角色 id=${entry.id} (${meta.displayName}) 缺少 initialLoadout`);
            } else {
              const hasYamlBlock = /初始装备与背包\s*[:：]/.test(content);
              if (hasYamlBlock) {
                if (loadout.source !== 'yaml') {
                  errors.push(`[双轨装备] 角色 ${meta.displayName} 包含「初始装备与背包:」块，但解析 source=${loadout.source}（期望 yaml）`);
                } else {
                  const hasAnyData =
                    typeof loadout.金钱 === 'number' ||
                    Object.keys(loadout.多币种 || {}).length > 0 ||
                    Object.keys(loadout.装备 || {}).length > 0 ||
                    Object.keys(loadout.背包 || {}).length > 0 ||
                    Object.keys(loadout.素材 || {}).length > 0;
                  if (!hasAnyData) {
                    errors.push(`[双轨装备] 角色 ${meta.displayName} 轨道1 YAML 块未解析出任何金钱/装备/背包/素材`);
                  } else {
                    track1Count++;
                  }
                }
              } else {
                const hasNaturalSections =
                  (parsed.sections?.武器?.length || 0) > 0 ||
                  (parsed.sections?.工具?.length || 0) > 0 ||
                  (parsed.sections?.物品?.length || 0) > 0;
                if (hasNaturalSections) {
                  const equipCount = Object.keys(loadout.装备 || {}).length;
                  const bagCount = Object.keys(loadout.背包 || {}).length;
                  if (loadout.source !== 'natural' || (equipCount === 0 && bagCount === 0)) {
                    errors.push(
                      `[双轨装备] 角色 ${meta.displayName} 触发轨道2自然语言兜底失败（source=${loadout.source}, 装备=${equipCount}, 背包=${bagCount}）`
                    );
                  } else {
                    track2Count++;
                  }
                }
              }
            }
          }
        }
      }

      // D4: Pairing index (detail || brief)
      let pairingRaw = buildCharacterPairingIndex(characterEntries);
      let pairingPairs = normalizePairingIndexEntries(pairingRaw);
      if (pairingPairs.length === 0 && parsedRecords.length > 0) {
        pairingRaw = buildCharacterPairingIndex(parsedRecords.map((r) => r.parsed));
        pairingPairs = normalizePairingIndexEntries(pairingRaw);
      }
      pairedGroupCount = pairingPairs.length;

      if (characterEntries.length > 0 && pairedGroupCount === 0) {
        errors.push('[角色配对] buildCharacterPairingIndex 返回空索引');
      }
      for (const [charId, rec] of pairingPairs) {
        const hasDetail = Boolean(rec?.hasDetail || rec?.detailEntry || rec?.detail);
        const hasBrief = Boolean(rec?.hasBrief || rec?.briefEntry || rec?.brief);
        if (!hasDetail && !hasBrief) {
          errors.push(`[角色配对] 角色 ${charId} 既无详细版也无缩略版`);
        }
      }
    } catch (err) {
      errors.push(`[角色解析器异常] ${err.message}`);
    }

    gates.push({
      id: 'Gate D',
      name: '角色标准格式 v1 与关键词门禁',
      passed: errors.length === 0,
      summary: `角色条目 ${charEntryCount} 条 (${pairedGroupCount} 角色组) | 轨道1=${track1Count} / 轨道2=${track2Count} | ${keyErrorCount === 0 ? `全部 ${wbEntries.length} 条关键词安全` : `关键词违规 ${keyErrorCount} 项`}`,
      errors,
    });
  }

  // ==================== Gate E: Offline EJS Rendering Test (Idle + Detached-this Active Fixtures) ====================
  {
    const errors = [];
    let ejsEntriesTested = 0;
    let idleZeroTokenChecked = 0;
    let activeFixtureChecks = 0;
    if (wbLoadError) {
      errors.push(`[世界书加载失败] ${wbLoadError}`);
    }

    // Simulate real ST-Prompt-Template 1.17.10.1 `define()` method wrapping,
    // which detaches `this` (this === undefined in strict mode) on every function property.
    const detachDefinedMethods = (value, seen = new WeakMap()) => {
      if (typeof value === 'function') {
        return function detachedDefinedFn(...args) {
          return value.apply(undefined, args);
        };
      }
      if (!value || typeof value !== 'object') return value;
      if (seen.has(value)) return seen.get(value);
      if (Array.isArray(value)) {
        const arr = [];
        seen.set(value, arr);
        for (const item of value) arr.push(detachDefinedMethods(item, seen));
        return arr;
      }
      const wrapped = {};
      seen.set(value, wrapped);
      for (const [k, v] of Object.entries(value)) {
        wrapped[k] = detachDefinedMethods(v, seen);
      }
      return wrapped;
    };

    const createEjsContextForState = (statRef) => {
      const ctx = vm.createContext({
        console,
        Math,
        Date,
        JSON,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        Set,
        Map,
        Error,
        TypeError,
        RangeError,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        encodeURIComponent,
        decodeURIComponent,
        generateType: 'normal',
        define(name, value) {
          ctx[name] = detachDefinedMethods(value);
        },
        getvar(key, opts) {
          const cur = statRef.current;
          if (key === 'stat_data') return cur;
          if (typeof key === 'string' && key.startsWith('stat_data.')) {
            const val = getByDotPath(cur, key.slice('stat_data.'.length));
            return val !== undefined ? val : opts?.defaults;
          }
          return opts?.defaults;
        },
        getMessageVar(key, opts) {
          const cur = statRef.current;
          if (key === 'stat_data') return cur;
          if (typeof key === 'string' && key.startsWith('stat_data.')) {
            const val = getByDotPath(cur, key.slice('stat_data.'.length));
            return val !== undefined ? val : opts?.defaults;
          }
          return opts?.defaults;
        },
        setvar() {
          // read-only offline sandbox no-op
        },
        getwi(_bookName, entryKey) {
          const needle = String(entryKey ?? '').trim();
          const found = wbEntries.find(
            (e) => String(e.comment || '').trim() === needle || String(e.id) === needle
          );
          return found ? String(found.content || '') : '';
        },
        SillyTavern: {
          getContext() {
            const cur = statRef.current;
            return {
              chat: [
                {
                  is_user: false,
                  is_system: false,
                  swipe_id: 0,
                  variables: [{ stat_data: cur }],
                },
              ],
              chatMetadata: {
                variables: { stat_data: cur },
              },
            };
          },
        },
      });
      ctx.globalThis = ctx;
      return ctx;
    };

    const runEjsEntryInContext = (entry, ctx, labelSuffix = '') => {
      const content = String(entry.content || '');
      const compiledBody = compileEjsTemplate(content);
      const fnScript = new vm.Script(`(function() {\n'use strict';\n${compiledBody}\n})()`, {
        filename: `worldbook_${entry.id}${labelSuffix}.ejs.js`,
      });
      return String(fnScript.runInContext(ctx, { timeout: 2000 }) ?? '');
    };

    const statRef = { current: createIdleWorldStatData(resolvedCardVersion) };
    const ejsContext = createEjsContextForState(statRef);

    const ejsEntries = wbEntries.filter((e) => String(e.content || '').includes('<%'));
    const beforeEntries = ejsEntries.filter((e) => /^\s*@@generate_before\b/m.test(String(e.content || '')));
    const normalEjsEntries = ejsEntries.filter((e) => !/^\s*@@generate_before\b/m.test(String(e.content || '')));
    const orderedEjs = [...beforeEntries, ...normalEjsEntries];

    const renderedById = new Map();

    for (const entry of orderedEjs) {
      const content = String(entry.content || '');
      const label = `id=${entry.id} (${entry.comment})`;
      ejsEntriesTested++;

      // Check ST macro traps {{ / }} inside <% ... %> blocks
      const traps = inspectEjsMacroTraps(content);
      for (const trap of traps) {
        errors.push(`[EJS宏陷阱] ${label}:${trap.line} 在 <% %> 代码块内出现连续双花括号: ${trap.snippet}`);
      }

      try {
        const output = runEjsEntryInContext(entry, ejsContext);
        renderedById.set(entry.id, output);
      } catch (err) {
        errors.push(`[EJS执行失败] ${label}: ${err.message}`);
      }
    }

    // Verify 0010 registered core helpers
    if (typeof ejsContext.ksReadStatData !== 'function') {
      errors.push('[EJS公共函数] 运行 0010_id10_公共函数 后未定义 ksReadStatData()');
    }
    if (typeof ejsContext.ksVisibleState !== 'function') {
      errors.push('[EJS公共函数] 运行 0010_id10_公共函数 后未定义 ksVisibleState()');
    }
    if (typeof ejsContext.ksFormatYaml !== 'function') {
      errors.push('[EJS公共函数] 运行 0010_id10_公共函数 后未定义 ksFormatYaml()');
    }

    // Verify 0001_id1_当前变量列表 renders valid compressed YAML with pseudo `_` keys
    const outId1 = renderedById.get(1);
    if (typeof outId1 !== 'string' || outId1.trim().length === 0) {
      errors.push('[EJS-0001] 0001_id1_当前变量列表 渲染输出为空');
    } else {
      const yamlBody = outId1
        .replace(/<status_current_variables>/gi, '')
        .replace(/<\/status_current_variables>/gi, '')
        .trim();
      if (!yamlBody) {
        errors.push('[EJS-0001] 0001_id1_当前变量列表 的 YAML 正文为空');
      } else {
        if (!/^\s*_[A-Za-z0-9_\u4e00-\u9fa5]+\s*:/m.test(yamlBody)) {
          errors.push('[EJS-0001] 0001_id1_当前变量列表 渲染结果缺少伪只读 `_` 前缀键');
        }
        if (!yamlBody.includes('silver-palace')) {
          errors.push('[EJS-0001] 0001_id1_当前变量列表 渲染结果未包含当前作品ID silver-palace');
        }
        if (/^元数据\s*:/m.test(yamlBody) || /^控制\s*:/m.test(yamlBody)) {
          errors.push('[EJS-0001] 0001_id1_当前变量列表 泄漏了内部顶级域（元数据/控制）');
        }
        if (/\[object Object\]|\bNaN\b|\bundefined\b/.test(yamlBody)) {
          errors.push('[EJS-0001] 0001_id1_当前变量列表 渲染出非法序列化值（[object Object]/NaN/undefined）');
        }
      }
    }

    // Verify 0005, 0006, 0007, 0008 render empty string (0 tokens) in idle state
    for (const idleId of [5, 6, 7, 8]) {
      const entry = wbEntries.find((e) => e.id === idleId);
      if (!entry) {
        errors.push(`[EJS空闲0Token] 缺少世界书条目 id=${idleId}`);
        continue;
      }
      idleZeroTokenChecked++;
      const rendered = renderedById.has(idleId) ? renderedById.get(idleId) : String(entry.content || '');
      if (rendered.trim().length !== 0) {
        errors.push(
          `[EJS空闲0Token] 条目 id=${idleId} (${entry.comment}) 在空闲态未输出空串（长度=${rendered.trim().length} 字符，片段=${JSON.stringify(rendered.trim().slice(0, 60))}）`
        );
      }
    }

    // Verify 0006 & 0007 under detached-this `define()` with active climax + active role-event fixtures
    const entryId6 = wbEntries.find((e) => e.id === 6);
    const entryId7 = wbEntries.find((e) => e.id === 7);

    if (entryId6 && entryId7 && ejsContext.ksEventRegistry && typeof ejsContext.ksEventRegistry === 'object') {
      // Active Fixture 1: Climax trigger on 0006 (exercises registerClimax + getClimaxProfile under detached `this`)
      activeFixtureChecks++;
      try {
        const climaxStat = createIdleWorldStatData(resolvedCardVersion);
        climaxStat.角色状态['SP-CHAR-MUNIN-001'].情欲度 = 100;
        climaxStat.剧情状态.待处理事件['高潮事件::SP-CHAR-MUNIN-001'] = true;
        statRef.current = climaxStat;

        if (typeof ejsContext.ksEventRegistry.registerClimax === 'function') {
          ejsContext.ksEventRegistry.registerClimax(
            'silver-palace',
            'SP-CHAR-MUNIN-001',
            '雾宁高潮专属测试演出'
          );
        }

        const out6Climax = runEjsEntryInContext(entryId6, ejsContext, '_active_climax');
        if (!out6Climax.includes('高潮') || !out6Climax.includes('SP-CHAR-MUNIN-001')) {
          errors.push('[EJS活跃态-0006] 高潮活跃夹具未渲染预期高潮导演指令');
        }
        if (
          typeof ejsContext.ksEventRegistry.registerClimax === 'function' &&
          !out6Climax.includes('雾宁高潮专属测试演出')
        ) {
          errors.push('[EJS活跃态-0006] detached-this 下 ksEventRegistry.getClimaxProfile 未返回已注册专属高潮演出');
        }

        const out7Yield = runEjsEntryInContext(entryId7, ejsContext, '_climax_yield');
        if (out7Yield.trim().length !== 0) {
          errors.push('[EJS活跃态-0007] 高潮活跃时 0007 必须让位输出空串');
        }
      } catch (err) {
        errors.push(`[EJS活跃态-高潮] detached-this 执行失败: ${err.message}`);
      }

      // Active Fixture 2: Role milestone event on 0007 (exercises register + getRoleEvents under detached `this`)
      activeFixtureChecks++;
      try {
        const roleEventStat = createIdleWorldStatData(resolvedCardVersion);
        roleEventStat.剧情状态.待处理事件['角色事件::SP-CHAR-MUNIN-001::smoke_milestone'] = true;
        statRef.current = roleEventStat;

        if (typeof ejsContext.ksEventRegistry.register === 'function') {
          ejsContext.ksEventRegistry.register('silver-palace', 'SP-CHAR-MUNIN-001', [
            {
              key: 'smoke_milestone',
              title: 'detached-this 回归测试里程碑',
              condition: { minAffection: 20 },
              promptHint: '测试角色专属演出节拍',
            },
          ]);
        }

        const out7Active = runEjsEntryInContext(entryId7, ejsContext, '_active_role_event');
        if (
          !out7Active.includes('角色专属事件导演') ||
          !out7Active.includes('SP-CHAR-MUNIN-001') ||
          !out7Active.includes('detached-this 回归测试里程碑')
        ) {
          errors.push('[EJS活跃态-0007] detached-this 下角色事件活跃夹具未渲染预期里程碑指令');
        }

        const out6RoleIdle = runEjsEntryInContext(entryId6, ejsContext, '_role_event_idle');
        if (out6RoleIdle.trim().length !== 0) {
          errors.push('[EJS活跃态-0006] 仅有角色事件挂号时 0006 应保持空串');
        }
      } catch (err) {
        errors.push(`[EJS活跃态-角色事件] detached-this 执行失败: ${err.message}`);
      } finally {
        statRef.current = createIdleWorldStatData(resolvedCardVersion);
      }
    }

    // Active Fixture 3: 0003_id3_核心主持规则 dynamic exclusion statement (0 extra chars when empty; strictly 2 lines when non-empty)
    const entryId3 = wbEntries.find((e) => e.id === 3);
    let exclusionFixtureOk = false;
    if (!entryId3) {
      errors.push('[EJS-0003] 缺少世界书条目 id=3 (0003_id3_核心主持规则)');
    } else {
      const prevErrCount = errors.length;
      try {
        const stat3Empty = createIdleWorldStatData(resolvedCardVersion);
        stat3Empty.世界线.排除角色ID列表 = [];
        statRef.current = stat3Empty;
        const out3Empty = runEjsEntryInContext(entryId3, ejsContext, '_excl_empty');

        const stat3Omitted = createIdleWorldStatData(resolvedCardVersion);
        delete stat3Omitted.世界线.排除角色ID列表;
        delete stat3Omitted.世界线.排除后主线交接策略;
        statRef.current = stat3Omitted;
        const out3Omitted = runEjsEntryInContext(entryId3, ejsContext, '_excl_omitted');

        const stat3BlankIds = createIdleWorldStatData(resolvedCardVersion);
        stat3BlankIds.世界线.排除角色ID列表 = ['', '   '];
        statRef.current = stat3BlankIds;
        const out3BlankIds = runEjsEntryInContext(entryId3, ejsContext, '_excl_blank');

        if (out3Empty !== out3Omitted) {
          errors.push(
            `[EJS-0003剔除空态] 排除角色ID列表=[] 与缺省字段渲染不一致（长度 ${out3Empty.length} vs ${out3Omitted.length}）`
          );
        }
        if (out3BlankIds !== out3Empty) {
          errors.push(
            `[EJS-0003剔除空态] 仅含空白ID时应输出 0 额外字符（长度 ${out3BlankIds.length} vs ${out3Empty.length}）`
          );
        }
        if (out3Empty.includes('【世界线剔除声明】') || out3Empty.includes('【世界线交接策略')) {
          errors.push('[EJS-0003剔除空态] 排除角色ID列表为空时严禁输出世界线剔除声明或交接策略');
        }
        if (
          /\n{3,}/.test(out3Empty) ||
          /\n[ \t]*\n[ \t]*$/.test(out3Empty) ||
          out3Empty.trim().length === 0
        ) {
          errors.push(
            '[EJS-0003剔除空态] 排除列表为空时输出为空或存在多余空行/尾随空行（期望无三连换行且无尾随空行）'
          );
        }

        const extractAddedNonEmptyLines = (baseline, rendered) => {
          const baseCounts = new Map();
          for (const line of baseline.split('\n')) {
            if (!line.trim()) continue;
            baseCounts.set(line, (baseCounts.get(line) || 0) + 1);
          }
          const added = [];
          for (const line of rendered.split('\n')) {
            if (!line.trim()) continue;
            const remain = baseCounts.get(line) || 0;
            if (remain > 0) {
              baseCounts.set(line, remain - 1);
            } else {
              added.push(line);
            }
          }
          return added;
        };

        const emptyLineCount = out3Empty.replace(/\n$/, '').split('\n').length;

        // Case 2: Non-empty exclusion + 平滑交棒
        const stat3Smooth = createIdleWorldStatData(resolvedCardVersion);
        stat3Smooth.世界线.排除角色ID列表 = ['SP-CHAR-HUGIN-001'];
        stat3Smooth.世界线.排除后主线交接策略 = '平滑交棒';
        stat3Smooth.元数据.跨界嘉宾配置 = {
          'SP-CHAR-HUGIN-001': { openingName: '海基', displayName: '海基', excluded: true },
        };
        statRef.current = stat3Smooth;
        const out3Smooth = runEjsEntryInContext(entryId3, ejsContext, '_excl_smooth');
        const smoothAdded = extractAddedNonEmptyLines(out3Empty, out3Smooth);
        const smoothDeltaLines = out3Smooth.replace(/\n$/, '').split('\n').length - emptyLineCount;
        if (smoothAdded.length !== 2 || smoothDeltaLines < 2 || smoothDeltaLines > 3) {
          errors.push(
            `[EJS-0003剔除平滑交棒] 非空剔除列表应严格新增 2 行有效声明（总行增幅 2~3），实际新增有效行=${smoothAdded.length}，总行增幅=${smoothDeltaLines}`
          );
        } else {
          if (!smoothAdded[0].includes('【世界线剔除声明】') || !smoothAdded[0].includes('海基')) {
            errors.push(`[EJS-0003剔除平滑交棒] 第1行缺少【世界线剔除声明】或角色显示名「海基」: ${smoothAdded[0]}`);
          }
          if (
            !smoothAdded[1].includes('【世界线交接策略：平滑交棒】') ||
            smoothAdded[1].includes('自由蝴蝶效应')
          ) {
            errors.push(`[EJS-0003剔除平滑交棒] 第2行缺少【世界线交接策略：平滑交棒】: ${smoothAdded[1]}`);
          }
        }

        // Case 3: Multi-ID dedup + openingName priority + 自由蝴蝶效应
        const stat3Butterfly = createIdleWorldStatData(resolvedCardVersion);
        stat3Butterfly.世界线.排除角色ID列表 = ['SP-CHAR-MUNIN-001', 'SP-CHAR-HUGIN-001', 'SP-CHAR-HUGIN-001'];
        stat3Butterfly.世界线.排除后主线交接策略 = '自由蝴蝶效应';
        stat3Butterfly.元数据.跨界嘉宾配置 = {
          'SP-CHAR-MUNIN-001': { openingName: '雾宁', displayName: '雾宁（完整）', excluded: true },
          'SP-CHAR-HUGIN-001': { displayName: '海基', excluded: true },
        };
        statRef.current = stat3Butterfly;
        const out3Butterfly = runEjsEntryInContext(entryId3, ejsContext, '_excl_butterfly');
        const butterflyAdded = extractAddedNonEmptyLines(out3Empty, out3Butterfly);
        const butterflyDeltaLines = out3Butterfly.replace(/\n$/, '').split('\n').length - emptyLineCount;
        if (butterflyAdded.length !== 2 || butterflyDeltaLines < 2 || butterflyDeltaLines > 3) {
          errors.push(
            `[EJS-0003剔除自由蝴蝶] 多角色剔除应严格新增 2 行有效声明（总行增幅 2~3），实际新增有效行=${butterflyAdded.length}，总行增幅=${butterflyDeltaLines}`
          );
        } else {
          const idxMunin = butterflyAdded[0].indexOf('雾宁');
          const idxHugin = butterflyAdded[0].indexOf('海基');
          if (
            !butterflyAdded[0].includes('【世界线剔除声明】') ||
            idxMunin < 0 ||
            idxHugin < 0 ||
            idxMunin >= idxHugin ||
            butterflyAdded[0].includes('海基、海基')
          ) {
            errors.push(`[EJS-0003剔除自由蝴蝶] 第1行未按去重与顺序输出「雾宁」与「海基」: ${butterflyAdded[0]}`);
          }
          if (
            !butterflyAdded[1].includes('【世界线交接策略：自由蝴蝶效应】') ||
            butterflyAdded[1].includes('平滑交棒')
          ) {
            errors.push(`[EJS-0003剔除自由蝴蝶] 第2行缺少【世界线交接策略：自由蝴蝶效应】: ${butterflyAdded[1]}`);
          }
        }

        exclusionFixtureOk = errors.length === prevErrCount;
      } catch (err) {
        errors.push(`[EJS-0003剔除夹具] 执行失败: ${err.message}`);
      } finally {
        statRef.current = createIdleWorldStatData(resolvedCardVersion);
      }
    }

    gates.push({
      id: 'Gate E',
      name: '离线 EJS 渲染测试',
      passed: errors.length === 0,
      summary: `执行 ${ejsEntriesTested} 条 EJS | 0001 YAML + 0005~0008 (${idleZeroTokenChecked}/4) 空闲0Token + ${activeFixtureChecks}/2 detached-this 活跃夹具 + 0003 剔除(${exclusionFixtureOk ? 'PASS' : 'FAIL'})`,
      errors,
    });
  }

  // ==================== Gate F: Regex Compilation & ReDoS Static Audit ====================
  {
    const errors = [];
    let compiledCount = 0;
    let maxMs = 0;

    const regexManifestPath = path.join(srcDir, 'regex', 'manifest.json');
    let regexScripts = [];
    try {
      const regexManifest = JSON.parse(fs.readFileSync(regexManifestPath, 'utf8'));
      regexScripts = Array.isArray(regexManifest.scripts) ? regexManifest.scripts : [];
    } catch (err) {
      errors.push(`[正则清单] 读取 src/regex/manifest.json 失败: ${err.message}`);
    }

    if (regexScripts.length !== 12) {
      errors.push(`[正则清单] 期望 12 条正则，实际为 ${regexScripts.length}`);
    }

    const adversarialInputs = [
      { name: 'unclosed-update-5k', text: '<UpdateVariable>' + 'a'.repeat(5000) + '<update>' + 'b'.repeat(2000) },
      { name: 'unclosed-update-close-spaces-5k', text: '<UpdateVariable></UpdateVariable' + ' '.repeat(5000) + 'X' },
      { name: 'unclosed-whisper-attrs-5k', text: '<ks_whisper ' + 'attr="val" '.repeat(500) + 'speaker="luna" ' + 'x'.repeat(2000) },
      { name: 'unclosed-whisper-body-5k', text: '<ks_whisper speaker="露娜" mood="温柔">' + '测试正文内容'.repeat(1000) },
      { name: 'unclosed-bounty-attrs-5k', text: '<ks_bounty_done ' + 'foo="bar" '.repeat(500) + 'id="1" ' + 'z'.repeat(2000) },
      { name: 'unclosed-options-5k', text: '<ks_options ' + 'k="v" '.repeat(500) + '>' + '行动选项'.repeat(1500) },
      { name: 'unclosed-opening-nested-5k', text: '<div id="ks-opening-shell">' + '<div>abc</div>'.repeat(400) + 'x'.repeat(1000) },
      { name: 'repeated-brackets-5k', text: '<a '.repeat(2000) + 'end' },
    ];

    const compiledList = [];
    for (let i = 0; i < regexScripts.length; i++) {
      const item = regexScripts[i];
      const label = `#${i} (${item.scriptName})`;
      try {
        const compiled = compileStRegex(item.findRegex);
        compiledCount++;
        compiledList.push({ index: i, item, ...compiled });

        // Static nested-quantifier audit
        const staticIssues = auditRegexStaticRedos(compiled.pattern);
        for (const issue of staticIssues) {
          errors.push(`[ReDoS静态] 正则 ${label}: ${issue}`);
        }

        // Empirical adversarial timing tests (< 50ms each)
        for (const sample of adversarialInputs) {
          compiled.regex.lastIndex = 0;
          const t0 = performance.now();
          sample.text.replace(compiled.regex, '');
          const elapsed = performance.now() - t0;
          if (elapsed > maxMs) maxMs = elapsed;
          if (elapsed >= 50) {
            errors.push(`[ReDoS超时] 正则 ${label} 在对抗样本 ${sample.name} 上耗时 ${elapsed.toFixed(1)}ms（上限 50ms）`);
          }
        }
      } catch (err) {
        errors.push(`[正则编译] 正则 ${label} 编译失败: ${err.message}`);
      }
    }

    // Verify regex #5 & #9 cleanly match nested-div opening shell without leaving trailing </div>
    const openingSamples = [
      {
        label: '单层嵌套div',
        input: 'before\n<div id="ks-opening-shell"><div>nested</div></div><!-- /ks-opening-shell -->\nafter',
        expectPrefix: 'before',
        expectSuffix: 'after',
      },
      {
        label: '多层嵌套div',
        input: '<div id="ks-opening-shell"><div class="a"><div class="b">nested</div></div></div><!-- /ks-opening-shell -->',
        expectPrefix: '',
        expectSuffix: '',
      },
    ];

    for (const idx of [5, 9]) {
      const entry = compiledList.find((c) => c.index === idx);
      if (!entry) {
        errors.push(`[开局壳正则] 缺少正则 #${idx}`);
        continue;
      }
      for (const sample of openingSamples) {
        entry.regex.lastIndex = 0;
        const result = sample.input.replace(entry.regex, '');
        if (
          result.includes('ks-opening-shell') ||
          result.includes('nested') ||
          result.includes('</div>') ||
          result.includes('/ks-opening-shell')
        ) {
          errors.push(
            `[开局壳正则] 正则 #${idx} (${entry.item.scriptName}) 未洁净剥离 ${sample.label}，残余: ${JSON.stringify(result)}`
          );
        }
        if (sample.expectPrefix && !result.includes(sample.expectPrefix)) {
          errors.push(`[开局壳正则] 正则 #${idx} 误删了前置正文 "${sample.expectPrefix}"`);
        }
        if (sample.expectSuffix && !result.includes(sample.expectSuffix)) {
          errors.push(`[开局壳正则] 正则 #${idx} 误删了后置正文 "${sample.expectSuffix}"`);
        }
      }
    }

    gates.push({
      id: 'Gate F',
      name: '正则编译与 ReDoS 审计',
      passed: errors.length === 0,
      summary: `编译 ${compiledCount}/12 正则 | 5000字对抗最慢 ${maxMs.toFixed(2)}ms (<50ms) | #5/#9 嵌套 div 洁净`,
      errors,
    });
  }

  // ==================== Gate G: Zero-「奇趣」/Demo & Anti-Jargon/Anti-Spoiler Gate ====================
  {
    const errors = [];
    const allSrcFiles = collectTextFiles(srcDir);
    let hitCount = 0;
    let playerFieldsChecked = 0;

    for (const abs of allSrcFiles) {
      const rel = relToRoot(abs);
      const content = fs.readFileSync(abs, 'utf8');
      for (const rule of DE_QIQU_AND_DEMO_RULES) {
        const m = rule.pattern.exec(content);
        if (m) {
          hitCount++;
          const line = findLineNumber(content, m.index);
          errors.push(`[去奇趣/Demo清零] ${rel}:${line} 命中 ${rule.label}`);
        }
      }
    }

    if (assembled?.card) {
      const serializedCard = JSON.stringify(assembled.card);
      for (const rule of DE_QIQU_AND_DEMO_RULES) {
        const m = rule.pattern.exec(serializedCard);
        if (m) {
          hitCount++;
          const start = Math.max(0, m.index - 24);
          const snippet = serializedCard.slice(start, m.index + 40);
          errors.push(`[去奇趣/Demo清零] 组装后角色卡 JSON 命中 ${rule.label}，片段: ${snippet}`);
        }
      }
    }

    // Shift-Left AI-03 + R2-AI-02 + v0.4.2: Anti-jargon / anti-spoiler / zero director-meta-parens / zero 。； / 4-world timeline parity
    let chaptersChecked = 0;
    let profileAudit = null;
    try {
      if (!loadedRegistryMod) {
        const registryPath = path.join(srcDir, 'registry', 'index.mjs');
        loadedRegistryMod = await import(pathToFileURL(registryPath).href);
      }
      const regSnap = typeof loadedRegistryMod?.getCompiledRegistrySnapshot === 'function'
        ? loadedRegistryMod.getCompiledRegistrySnapshot()
        : loadedRegistryMod?.KS_REGISTRY;
      if (regSnap) {
        const copyAudit = validatePlayerFacingRegistryCopy(regSnap);
        playerFieldsChecked = copyAudit.checkedFields;
        hitCount += copyAudit.errors.length;
        errors.push(...copyAudit.errors);

        const chapterAudit = validateChapterWorldbookComments(regSnap, wbEntries);
        chaptersChecked = chapterAudit.checkedChapters;
        hitCount += chapterAudit.errors.length;
        errors.push(...chapterAudit.errors);

        profileAudit = validatePlayerFacingProfilesAndTimeline(wbEntries, regSnap);
        hitCount += profileAudit.errors.length;
        errors.push(...profileAudit.errors);
      }
    } catch (err) {
      errors.push(`[防剧透/去行话-AI03] 读取注册表玩家面文案或章节标题失败: ${err.message}`);
    }

    const profileSummary = profileAudit
      ? ` + 档案${profileAudit.entriesChecked}/${profileAudit.characterCount}角(导演括号${profileAudit.directorParenHits}/病句${profileAudit.badPunctHits}/括号失衡${profileAudit.unbalancedParenHits}/时间线${profileAudit.timelineChecked}/ReDoS ${profileAudit.redosMs.toFixed(1)}ms)`
      : '';

    gates.push({
      id: 'Gate G',
      name: '去奇趣与玩家面防剧透门禁',
      passed: errors.length === 0,
      summary: `扫描 src ${allSrcFiles.length} 文件 + 玩家面文案 ${playerFieldsChecked} 项${profileSummary} + 章节标题 ${chaptersChecked} 条 | 命中=${hitCount}`,
      errors,
    });
  }

  // ==================== Gate H: Media URLs, Character Dual-Portrait Split, Zero-Orphan & Reverse Cross-World Pool Gate ====================
  {
    const errors = [];
    let mediaSummary = '未加载';
    let visualSummary = '未加载';
    let poolSummary = '未加载';
    let loadedMediaMod = null;
    let mediaAudit = null;

    try {
      const mediaUrlsPath = path.join(srcDir, 'registry', 'media-urls.mjs');
      if (!fs.existsSync(mediaUrlsPath)) {
        errors.push('[图床配置] 缺少 src/registry/media-urls.mjs');
      } else {
        loadedMediaMod = await import(pathToFileURL(mediaUrlsPath).href);
        mediaAudit = validateStage2MediaUrls(loadedMediaMod);
        errors.push(...mediaAudit.errors);
      }
    } catch (err) {
      errors.push(`[图床加载] 导入 src/registry/media-urls.mjs 失败: ${err.message}`);
    }

    try {
      if (!loadedRegistryMod) {
        const registryPath = path.join(srcDir, 'registry', 'index.mjs');
        loadedRegistryMod = await import(pathToFileURL(registryPath).href);
      }
      const regSnap = typeof loadedRegistryMod?.getCompiledRegistrySnapshot === 'function'
        ? loadedRegistryMod.getCompiledRegistrySnapshot()
        : loadedRegistryMod?.KS_REGISTRY;

      if (loadedMediaMod) {
        const orphanAudit = validateMediaOrphans(loadedMediaMod, {
          worldsDir: path.join(srcDir, 'registry', 'worlds'),
          registrySnapshot: regSnap,
        });
        errors.push(...orphanAudit.errors);
        if (mediaAudit) {
          mediaSummary = `图床 ${mediaAudit.portraitCount}竖+${mediaAudit.widePortraitCount}横+${mediaAudit.sceneCount}场景=${mediaAudit.totalCount}(孤儿${orphanAudit.orphanCount})`;
        }
      }

      const visualAudit = validateRegistryCharacterVisuals(regSnap);
      errors.push(...visualAudit.errors);
      const variantAudit = validatePortraitVariants(regSnap);
      errors.push(...variantAudit.errors);
      visualSummary = `视觉 ${visualAudit.checkedCharacters}角色/${visualAudit.checkedUrls}链(分家${visualAudit.splitAvatarPortraitCount}/横图${visualAudit.wideCharacterCount}/变体${variantAudit.totalVariants}[${variantAudit.variantCharacterCount}人])`;

      const poolAudit = validateReverseCrossWorldPools(loadedRegistryMod);
      errors.push(...poolAudit.errors);
      poolSummary = `跨界池 ${poolAudit.worldCount}世界(各含${poolAudit.peerWorldCount}异界角色+奇物)/${poolAudit.checkedItems}项零泄漏`;
    } catch (err) {
      errors.push(`[跨界池加载] 校验角色视觉、孤儿键或反向跨界池失败: ${err.message}`);
    }

    gates.push({
      id: 'Gate H',
      name: '双域图床与反向跨界池门禁',
      passed: errors.length === 0,
      summary: `${mediaSummary} | ${visualSummary} | ${poolSummary}`,
      errors,
    });
  }

  const passed = gates.every((g) => g.passed);
  return {
    validatedAtIso: new Date().toISOString(),
    nodeVersion: process.version,
    passed,
    gates,
  };
}

function displayWidth(str) {
  let w = 0;
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    w += code > 0x7f ? 2 : 1;
  }
  return w;
}

function padRightDisplay(str, targetWidth) {
  const s = String(str);
  const diff = targetWidth - displayWidth(s);
  return diff > 0 ? s + ' '.repeat(diff) : s;
}

function printSummaryTable(result) {
  console.log('');
  console.log('=== KinderSurprise 离线质量与安全门禁汇总 ===');
  const colWidths = [8, 28, 8, 64];
  const sep = `+${colWidths.map((w) => '-'.repeat(w + 2)).join('+')}+`;
  const row = (cells) =>
    `| ${cells.map((c, idx) => padRightDisplay(c, colWidths[idx])).join(' | ')} |`;

  console.log(sep);
  console.log(row(['门禁', '检查项', '结论', '实测摘要']));
  console.log(sep);
  for (const g of result.gates) {
    console.log(row([g.id, g.name, g.passed ? 'PASS' : 'FAIL', g.summary]));
  }
  console.log(sep);

  const failedGates = result.gates.filter((g) => !g.passed);
  if (failedGates.length > 0) {
    console.error('\n[validate] 以下门禁未通过，详细问题如下：');
    for (const g of failedGates) {
      console.error(`\n--- ${g.id}: ${g.name} (${g.errors.length} 项错误) ---`);
      for (const err of g.errors) {
        console.error(`  - ${err}`);
      }
    }
    console.error('');
  } else {
    console.log(`\n[validate] 全部 ${result.gates.length} 道离线硬门禁 100% 通过（0 High 安全风险）。\n`);
  }
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const withBuild = process.argv.includes('--with-build');
  try {
    const result = await runValidation({ withBuild });
    printSummaryTable(result);
    if (!result.passed) {
      process.exit(1);
    }
  } catch (err) {
    console.error(`[validate] 门禁执行异常: ${err.message}`);
    process.exit(1);
  }
}
