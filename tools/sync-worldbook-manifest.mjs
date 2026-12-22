/**
 * KinderSurprise 世界书清单碎片合并器（纯 Node.js ESM，零第三方依赖）。
 * - 读取 `src/worldbook/core/core-entries.json`
 * - 扫描全部 `src/worldbook/worlds/<world-id>/world-entries.json` 与 `char-entries.json`
 *   （按世界目录名 ASCII 升序 -> world-entries -> char-entries -> 条目 id 数值升序确定性合并）
 * - 校验全局唯一 id、全局唯一且真实存在的 contentFile（禁止路径逃逸出 src/）、严格 12 项条目键与严格 31 项 extensions 键
 * - 规范化 display_index (0..N-1)，原子写出干净的 `src/worldbook/manifest.json`（纯 LF）
 * - 支持 `--check` 参数仅校验不写入（用于 CI/审计）
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DEFAULT_SRC_DIR = path.join(ROOT_DIR, 'src');

export const WORLD_BOOK_KEY_ORDER = Object.freeze([
  'entries',
  'name',
  'extensions',
]);

export const WORLD_BOOK_ENTRY_KEY_ORDER = Object.freeze([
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

export const MANIFEST_ENTRY_KEY_ORDER = Object.freeze([
  'id',
  'keys',
  'secondary_keys',
  'comment',
  'contentFile',
  'constant',
  'selective',
  'insertion_order',
  'enabled',
  'position',
  'use_regex',
  'extensions',
]);

export const REQUIRED_31_EXT_KEYS = Object.freeze([
  'position',
  'exclude_recursion',
  'display_index',
  'probability',
  'useProbability',
  'depth',
  'selectiveLogic',
  'outlet_name',
  'group',
  'group_override',
  'group_weight',
  'prevent_recursion',
  'delay_until_recursion',
  'scan_depth',
  'match_whole_words',
  'use_group_scoring',
  'case_sensitive',
  'automation_id',
  'role',
  'vectorized',
  'sticky',
  'cooldown',
  'delay',
  'match_persona_description',
  'match_character_description',
  'match_character_personality',
  'match_character_depth_prompt',
  'match_scenario',
  'match_creator_notes',
  'triggers',
  'ignore_budget',
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readFragmentEntries(absPath, label) {
  if (!fs.existsSync(absPath)) {
    throw new Error(`[sync-wb] 找不到世界书碎片清单: ${label}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  } catch (err) {
    throw new Error(`[sync-wb] 碎片 JSON 解析失败 (${label}): ${err.message}`);
  }
  if (Array.isArray(parsed)) return parsed;
  if (isPlainObject(parsed) && Array.isArray(parsed.entries)) return parsed.entries;
  throw new Error(`[sync-wb] 碎片文件 (${label}) 必须为条目数组或包含 entries 数组的对象`);
}

function resolveContentFileChecked(srcDir, relPath, contextLabel) {
  if (typeof relPath !== 'string' || relPath.length === 0) {
    throw new Error(`[sync-wb] ${contextLabel} contentFile 必须为非空字符串`);
  }
  if (relPath.includes('\0')) {
    throw new Error(`[sync-wb] ${contextLabel} contentFile 包含非法空字节`);
  }
  if (path.isAbsolute(relPath)) {
    throw new Error(`[sync-wb] ${contextLabel} contentFile 禁止绝对路径: ${relPath}`);
  }
  if (relPath.includes('\\')) {
    throw new Error(`[sync-wb] ${contextLabel} contentFile 必须使用正斜杠: ${relPath}`);
  }

  const normalizedSrc = path.resolve(srcDir);
  const resolved = path.resolve(normalizedSrc, relPath);
  const relCheck = path.relative(normalizedSrc, resolved);
  if (relCheck === '' || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    throw new Error(`[sync-wb] ${contextLabel} contentFile 路径逃逸出 src/: ${relPath}`);
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    throw new Error(`[sync-wb] ${contextLabel} 引用的正文文件不存在: ${relPath}`);
  }
  return resolved;
}

function normalizeOrderedExtensions(extObj, displayIndex, contextLabel) {
  if (!isPlainObject(extObj)) {
    throw new Error(`[sync-wb] ${contextLabel} extensions 必须为普通对象`);
  }
  const actualKeys = Object.keys(extObj);
  const requiredSet = new Set(REQUIRED_31_EXT_KEYS);
  const missing = REQUIRED_31_EXT_KEYS.filter((k) => !Object.prototype.hasOwnProperty.call(extObj, k));
  const extra = actualKeys.filter((k) => !requiredSet.has(k));

  if (missing.length > 0 || extra.length > 0) {
    const parts = [];
    if (missing.length > 0) parts.push(`缺少 ${missing.length} 项 (${missing.join(', ')})`);
    if (extra.length > 0) parts.push(`多余 ${extra.length} 项 (${extra.join(', ')})`);
    throw new Error(
      `[sync-wb] ${contextLabel} extensions 必须严格包含 31 个标准键（当前 ${actualKeys.length} 个）：${parts.join('；')}`
    );
  }

  const ordered = {};
  for (const key of REQUIRED_31_EXT_KEYS) {
    ordered[key] = key === 'display_index' ? displayIndex : extObj[key];
  }
  return ordered;
}

function normalizeManifestEntry(entry, displayIndex, srcDir, contextLabel) {
  if (!isPlainObject(entry)) {
    throw new Error(`[sync-wb] ${contextLabel} 条目必须为普通对象`);
  }
  if (entry.id === undefined || entry.id === null) {
    throw new Error(`[sync-wb] ${contextLabel} 缺少 id 字段`);
  }
  if (Object.prototype.hasOwnProperty.call(entry, 'content')) {
    throw new Error(`[sync-wb] ${contextLabel} (id=${entry.id}) 禁止内联 content，请改用 contentFile`);
  }

  const entryKeySet = new Set(MANIFEST_ENTRY_KEY_ORDER);
  const actualKeys = Object.keys(entry);
  const missing = MANIFEST_ENTRY_KEY_ORDER.filter((k) => !Object.prototype.hasOwnProperty.call(entry, k));
  const extra = actualKeys.filter((k) => !entryKeySet.has(k));
  if (missing.length > 0 || extra.length > 0) {
    const parts = [];
    if (missing.length > 0) parts.push(`缺少 (${missing.join(', ')})`);
    if (extra.length > 0) parts.push(`多余 (${extra.join(', ')})`);
    throw new Error(`[sync-wb] ${contextLabel} (id=${entry.id}) 字段不符合标准 12 键契约：${parts.join('；')}`);
  }

  const absContentFile = resolveContentFileChecked(srcDir, entry.contentFile, `${contextLabel}(id=${entry.id})`);
  const orderedExt = normalizeOrderedExtensions(entry.extensions, displayIndex, `${contextLabel}(id=${entry.id})`);

  const orderedEntry = {};
  for (const key of MANIFEST_ENTRY_KEY_ORDER) {
    orderedEntry[key] = key === 'extensions' ? orderedExt : entry[key];
  }

  return { orderedEntry, absContentFile };
}

function compareEntryById(a, b) {
  const numA = Number(a?.id);
  const numB = Number(b?.id);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return String(a?.id ?? '').localeCompare(String(b?.id ?? ''), 'en');
}

function writeFileAtomicUtf8(targetPath, text) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const baseName = path.basename(targetPath);
  const tmpPath = path.join(dir, `.${baseName}.tmp.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`);
  try {
    fs.writeFileSync(tmpPath, text, 'utf8');
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

/**
 * 从碎片文件确定性组装完整 `src/worldbook/manifest.json` 对象（不写磁盘）。
 * @param {string} srcDir
 */
export function assembleWorldbookManifestFromFragments(srcDir = DEFAULT_SRC_DIR) {
  const wbRoot = path.join(srcDir, 'worldbook');
  const corePath = path.join(wbRoot, 'core', 'core-entries.json');
  const coreEntries = readFragmentEntries(corePath, 'worldbook/core/core-entries.json');

  const fragments = [
    {
      label: 'worldbook/core/core-entries.json',
      worldId: 'core',
      kind: 'core',
      entries: coreEntries,
    },
  ];

  const worldsRoot = path.join(wbRoot, 'worlds');
  if (fs.existsSync(worldsRoot)) {
    const worldDirs = fs.readdirSync(worldsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort((a, b) => a.localeCompare(b, 'en'));

    for (const worldId of worldDirs) {
      const worldDir = path.join(worldsRoot, worldId);
      const worldEntriesPath = path.join(worldDir, 'world-entries.json');
      const charEntriesPath = path.join(worldDir, 'char-entries.json');

      if (fs.existsSync(worldEntriesPath)) {
        const list = readFragmentEntries(
          worldEntriesPath,
          `worldbook/worlds/${worldId}/world-entries.json`
        ).slice().sort(compareEntryById);
        fragments.push({
          label: `worldbook/worlds/${worldId}/world-entries.json`,
          worldId,
          kind: 'world',
          entries: list,
        });
      }

      if (fs.existsSync(charEntriesPath)) {
        const list = readFragmentEntries(
          charEntriesPath,
          `worldbook/worlds/${worldId}/char-entries.json`
        ).slice().sort(compareEntryById);
        fragments.push({
          label: `worldbook/worlds/${worldId}/char-entries.json`,
          worldId,
          kind: 'char',
          entries: list,
        });
      }
    }
  }

  const seenIds = new Map();
  const seenFiles = new Map();
  const mergedEntries = [];

  for (const frag of fragments) {
    for (let i = 0; i < frag.entries.length; i++) {
      const rawEntry = frag.entries[i];
      const ctx = `${frag.label}[${i}]`;
      const { orderedEntry, absContentFile } = normalizeManifestEntry(
        rawEntry,
        mergedEntries.length,
        srcDir,
        ctx
      );

      if (seenIds.has(orderedEntry.id)) {
        throw new Error(
          `[sync-wb] 检测到全局重复的世界书条目 id=${orderedEntry.id}：${seenIds.get(orderedEntry.id)} 与 ${ctx}`
        );
      }
      seenIds.set(orderedEntry.id, ctx);

      if (seenFiles.has(absContentFile)) {
        throw new Error(
          `[sync-wb] 检测到重复引用的世界书正文文件 ${orderedEntry.contentFile}：${seenFiles.get(absContentFile)} 与 ${ctx}`
        );
      }
      seenFiles.set(absContentFile, ctx);

      mergedEntries.push(orderedEntry);
    }
  }

  const manifest = {
    schemaVersion: 1,
    name: 'KinderSurprise',
    extensions: {},
    bookKeyOrder: [...WORLD_BOOK_KEY_ORDER],
    entryKeyOrder: [...WORLD_BOOK_ENTRY_KEY_ORDER],
    entries: mergedEntries,
  };

  return {
    manifest,
    stats: {
      totalEntries: mergedEntries.length,
      fragmentCount: fragments.length,
      fragments: fragments.map((f) => ({
        label: f.label,
        worldId: f.worldId,
        kind: f.kind,
        count: f.entries.length,
      })),
    },
  };
}

/**
 * 合并全部世界书碎片并（默认）原子写出 `src/worldbook/manifest.json`。
 * @param {string} srcDir
 * @param {{ write?: boolean }} options
 */
export function syncWorldbookManifest(srcDir = DEFAULT_SRC_DIR, options = {}) {
  const write = options.write !== false;
  const { manifest, stats } = assembleWorldbookManifestFromFragments(srcDir);
  const manifestPath = path.join(srcDir, 'worldbook', 'manifest.json');
  const serialized = `${JSON.stringify(manifest, null, 2)}\n`;

  const previous = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, 'utf8') : null;
  const changed = previous !== serialized;

  if (write && changed) {
    writeFileAtomicUtf8(manifestPath, serialized);
  }

  return {
    manifestPath,
    changed,
    wrote: write && changed,
    stats,
    manifest,
  };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const checkOnly = process.argv.includes('--check');
  try {
    const res = syncWorldbookManifest(DEFAULT_SRC_DIR, { write: !checkOnly });
    const relOut = path.relative(ROOT_DIR, res.manifestPath).replace(/\\/g, '/');

    if (checkOnly) {
      if (res.changed) {
        console.error(`[sync-wb] 检测到 ${relOut} 与碎片文件不一致，请先运行 node tools/sync-worldbook-manifest.mjs`);
        process.exit(1);
      }
      console.log(`[sync-wb] 校验通过：${relOut} 与 ${res.stats.fragmentCount} 份碎片完全一致（共 ${res.stats.totalEntries} 条）。`);
    } else {
      console.log(`[sync-wb] 已同步 ${relOut}（共 ${res.stats.totalEntries} 条，${res.wrote ? '已更新' : '无变化'}）：`);
      for (const f of res.stats.fragments) {
        console.log(`  - ${f.label}: ${f.count} 条`);
      }
    }
  } catch (err) {
    console.error(`[sync-wb] 同步失败: ${err.message}`);
    process.exit(1);
  }
}
