/**
 * KinderSurprise（多世界角色卡框架）无损源码打包器（纯 Node.js ESM，零第三方依赖）。
 * - 读取 src/ 4 个 manifest 及全部外部引用文件（禁止路径逃逸出 src/）
 * - 构建期单一真源注入：
 *   - `/* __KS_INJECT_REGISTRY__ *\/` -> `const KS_REGISTRY = Object.freeze(<JSON>);`（强制仅允许 scripts/01_ks_opening.js 单份共享注入）
 *   - `/* __KS_INJECT_MVU_BRIDGE__ *\/` -> `src/scripts/shared/mvu-bridge.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_CHAR_PARSER__ *\/` -> `src/scripts/shared/character-parser.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_MEDIA_HELPER__ *\/` -> `src/scripts/shared/media-helper.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_ECONOMY_HELPER__ *\/` -> `src/scripts/shared/economy-helper.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_STATUS_SHELL__ *\/` -> `const KS_STATUS_SHELL_HTML = <JSON>;`
 * - 严格按 KeyOrder 组装完整 CCv3 角色卡 JSON
 * - 先在 OS 临时目录（ks-build-）原子暂存并回读校验 PNG CRC32 与 chara/ccv3 字节一致，再原子发布到 dist/ 并自动清理临时目录
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeCardPayloads, embedCardIntoPng } from './png-codec.mjs';
import { syncWorldbookManifest } from './sync-worldbook-manifest.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DEFAULT_PATHS = {
  srcDir: path.join(ROOT_DIR, 'src'),
  coverPng: path.join(ROOT_DIR, 'src', 'card', 'cover.png'),
  blueprintPng: path.join(ROOT_DIR, 'blueprint-snapshot', 'XenobladeWorld-v0.23.2-blueprint.png'),
  stagingDir: null,
  distDir: path.join(ROOT_DIR, 'dist'),
  jsonName: null,
  pngName: null,
};

const INJECT_PATTERNS = {
  registry: /\/\*\s*__KS_INJECT_REGISTRY__\s*\*\//g,
  mvuBridge: /\/\*\s*__KS_INJECT_MVU_BRIDGE__\s*\*\//g,
  charParser: /\/\*\s*__KS_INJECT_CHAR_PARSER__\s*\*\//g,
  mediaHelper: /\/\*\s*__KS_INJECT_MEDIA_HELPER__\s*\*\//g,
  economyHelper: /\/\*\s*__KS_INJECT_ECONOMY_HELPER__\s*\*\//g,
  statusShell: /\/\*\s*__KS_INJECT_STATUS_SHELL__\s*\*\//g,
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sha256Upper(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function readJsonFile(absPath, label) {
  if (!fs.existsSync(absPath)) {
    throw new Error(`[${label}] 找不到清单文件: ${path.relative(ROOT_DIR, absPath)}`);
  }
  const raw = fs.readFileSync(absPath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`[${label}] JSON 解析失败 (${path.relative(ROOT_DIR, absPath)}): ${err.message}`);
  }
}

/**
 * 统一使用 path.resolve(srcDir, relPath) 解析外部引用文件，禁止路径逃逸出 src/。
 */
export function resolveSrcFile(srcDir, relPath, contextLabel) {
  if (typeof relPath !== 'string' || relPath.length === 0) {
    throw new Error(`[${contextLabel}] 引用路径必须为非空字符串`);
  }
  if (relPath.includes('\0')) {
    throw new Error(`[${contextLabel}] 引用路径包含非法空字节`);
  }
  if (path.isAbsolute(relPath)) {
    throw new Error(`[${contextLabel}] 禁止使用绝对路径: ${relPath}`);
  }
  if (relPath.includes('\\')) {
    throw new Error(`[${contextLabel}] 引用路径必须使用正斜杠: ${relPath}`);
  }

  const normalizedSrc = path.resolve(srcDir);
  const resolved = path.resolve(normalizedSrc, relPath);
  const relCheck = path.relative(normalizedSrc, resolved);
  if (relCheck === '' || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    throw new Error(`[${contextLabel}] 路径逃逸出 src/ 目录: ${relPath}`);
  }

  if (!fs.existsSync(resolved)) {
    throw new Error(`[${contextLabel}] 引用文件不存在: ${relPath}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`[${contextLabel}] 引用路径不是普通文件: ${relPath}`);
  }
  return resolved;
}

/**
 * 严格按 keyOrder 组装对象，校验缺失键、多余键和重复键序。
 */
export function assembleOrderedObject(fields, keyOrder, contextLabel) {
  if (!isPlainObject(fields)) {
    throw new Error(`[${contextLabel}] 字段映射必须为普通对象`);
  }
  if (!Array.isArray(keyOrder) || keyOrder.length === 0) {
    throw new Error(`[${contextLabel}] keyOrder 必须为非空数组`);
  }

  const seenOrderKeys = new Set();
  for (const key of keyOrder) {
    if (typeof key !== 'string') {
      throw new Error(`[${contextLabel}] keyOrder 包含非字符串键: ${String(key)}`);
    }
    if (seenOrderKeys.has(key)) {
      throw new Error(`[${contextLabel}] keyOrder 存在重复键: ${key}`);
    }
    seenOrderKeys.add(key);
  }

  const actualKeys = Object.keys(fields);
  const missingKeys = keyOrder.filter((k) => !Object.prototype.hasOwnProperty.call(fields, k));
  if (missingKeys.length > 0) {
    throw new Error(`[${contextLabel}] 缺少 KeyOrder 声明的必填字段: ${missingKeys.join(', ')}`);
  }

  const extraKeys = actualKeys.filter((k) => !seenOrderKeys.has(k));
  if (extraKeys.length > 0) {
    throw new Error(`[${contextLabel}] 存在未在 KeyOrder 声明的多余字段: ${extraKeys.join(', ')}`);
  }

  const ordered = {};
  for (const key of keyOrder) {
    ordered[key] = fields[key];
  }
  return ordered;
}

function assertNoKeyCollisions(baseObj, addedKeys, contextLabel) {
  for (const key of addedKeys) {
    if (Object.prototype.hasOwnProperty.call(baseObj, key)) {
      throw new Error(`[${contextLabel}] 字段冲突：不应同时在基础对象中声明 "${key}"`);
    }
  }
}

/**
 * 原子写入文件：先写入同目录临时文件再 rename 覆盖目标。
 */
function writeFileAtomic(targetPath, buffer) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const baseName = path.basename(targetPath);
  const suffix = `${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const tmpPath = path.join(dir, `.${baseName}.tmp.${suffix}`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup errors
    }
    throw err;
  }
}

/**
 * 剥离共享模块源码中声明前的 `export `（支持 export function/async function/const/let/var/class 及末尾 export { ... }），
 * 使其可直接确定性内联至 Tavern Helper IIFE 脚本中运行。
 * @param {string} jsSource
 * @returns {string}
 */
export function stripExportKeywords(jsSource) {
  if (typeof jsSource !== 'string') {
    throw new TypeError('stripExportKeywords 需要传入字符串');
  }
  return jsSource
    .replace(/\r\n/g, '\n')
    .replace(/^([ \t]*)export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '$1')
    .replace(/^[ \t]*export\s*\{[A-Za-z0-9_$,\s]*\}\s*;?[ \t]*$/gm, '')
    .trimEnd();
}

/**
 * 对单份 Tavern Helper 脚本源码执行确定性的构建期占位符注入。
 * 使用函数式替换避免 Replacement 字符串中的 `$` 被 String.prototype.replace 误解析。
 * @param {string} rawSource
 * @param {{
 *   registrySnapshot?: object,
 *   registry?: object,
 *   mvuBridgeSource?: string,
 *   mvuBridge?: string,
 *   charParserSource?: string,
 *   charParser?: string,
 *   mediaHelperSource?: string,
 *   mediaHelper?: string,
 *   economyHelperSource?: string,
 *   economyHelper?: string,
 *   statusShellHtml?: string,
 *   statusBarShellHtml?: string,
 * }} injectionContext
 * @returns {string}
 */
export function compileScriptContent(rawSource, injectionContext = {}) {
  if (typeof rawSource !== 'string') {
    throw new TypeError('compileScriptContent 需要传入字符串源码');
  }
  if (!isPlainObject(injectionContext)) {
    throw new TypeError('compileScriptContent 的 injectionContext 必须为对象');
  }

  let out = rawSource;

  if (INJECT_PATTERNS.registry.test(out)) {
    INJECT_PATTERNS.registry.lastIndex = 0;
    const snapshot = injectionContext.registrySnapshot ?? injectionContext.registry;
    if (snapshot === undefined) {
      throw new Error('脚本包含 /* __KS_INJECT_REGISTRY__ */ 占位符，但 injectionContext 缺少 registrySnapshot');
    }
    const serialized = JSON.stringify(snapshot);
    if (typeof serialized !== 'string') {
      throw new Error('registrySnapshot 无法序列化为合法 JSON');
    }
    const injected = `const KS_REGISTRY = Object.freeze(${serialized});`;
    out = out.replace(INJECT_PATTERNS.registry, () => injected);
  }
  INJECT_PATTERNS.registry.lastIndex = 0;

  if (INJECT_PATTERNS.mvuBridge.test(out)) {
    INJECT_PATTERNS.mvuBridge.lastIndex = 0;
    const rawBridge = injectionContext.mvuBridgeSource ?? injectionContext.mvuBridge;
    if (typeof rawBridge !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_MVU_BRIDGE__ */ 占位符，但 injectionContext 缺少 mvuBridgeSource');
    }
    const stripped = stripExportKeywords(rawBridge);
    out = out.replace(INJECT_PATTERNS.mvuBridge, () => stripped);
  }
  INJECT_PATTERNS.mvuBridge.lastIndex = 0;

  if (INJECT_PATTERNS.charParser.test(out)) {
    INJECT_PATTERNS.charParser.lastIndex = 0;
    const rawParser = injectionContext.charParserSource ?? injectionContext.charParser;
    if (typeof rawParser !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_CHAR_PARSER__ */ 占位符，但 injectionContext 缺少 charParserSource');
    }
    const stripped = stripExportKeywords(rawParser);
    out = out.replace(INJECT_PATTERNS.charParser, () => stripped);
  }
  INJECT_PATTERNS.charParser.lastIndex = 0;

  if (INJECT_PATTERNS.mediaHelper.test(out)) {
    INJECT_PATTERNS.mediaHelper.lastIndex = 0;
    const rawMediaHelper = injectionContext.mediaHelperSource ?? injectionContext.mediaHelper;
    if (typeof rawMediaHelper !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_MEDIA_HELPER__ */ 占位符，但 injectionContext 缺少 mediaHelperSource');
    }
    const stripped = stripExportKeywords(rawMediaHelper);
    out = out.replace(INJECT_PATTERNS.mediaHelper, () => stripped);
  }
  INJECT_PATTERNS.mediaHelper.lastIndex = 0;

  if (INJECT_PATTERNS.economyHelper.test(out)) {
    INJECT_PATTERNS.economyHelper.lastIndex = 0;
    const rawEconomyHelper = injectionContext.economyHelperSource ?? injectionContext.economyHelper;
    if (typeof rawEconomyHelper !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_ECONOMY_HELPER__ */ 占位符，但 injectionContext 缺少 economyHelperSource');
    }
    const stripped = stripExportKeywords(rawEconomyHelper);
    out = out.replace(INJECT_PATTERNS.economyHelper, () => stripped);
  }
  INJECT_PATTERNS.economyHelper.lastIndex = 0;

  if (INJECT_PATTERNS.statusShell.test(out)) {
    INJECT_PATTERNS.statusShell.lastIndex = 0;
    const rawHtml = injectionContext.statusShellHtml ?? injectionContext.statusBarShellHtml;
    if (typeof rawHtml !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_STATUS_SHELL__ */ 占位符，但 injectionContext 缺少 statusShellHtml');
    }
    const injected = `const KS_STATUS_SHELL_HTML = ${JSON.stringify(rawHtml)};`;
    out = out.replace(INJECT_PATTERNS.statusShell, () => injected);
  }
  INJECT_PATTERNS.statusShell.lastIndex = 0;

  const leftover = out.match(/\/\*\s*__KS_INJECT_[A-Z0-9_]+__\s*\*\//);
  if (leftover) {
    throw new Error(`检测到未识别或未替换的构建注入占位符: ${leftover[0]}`);
  }

  return out;
}

/**
 * 加载构建期单一真源注入上下文（动态导入 src/registry/index.mjs 并读取共享脚本与状态栏壳模板）。
 * @param {string} srcDir
 */
export async function loadInjectionContext(srcDir) {
  const registryPath = resolveSrcFile(srcDir, 'registry/index.mjs', 'injection.registry');
  const mvuBridgePath = resolveSrcFile(srcDir, 'scripts/shared/mvu-bridge.js', 'injection.mvuBridge');
  const charParserPath = resolveSrcFile(srcDir, 'scripts/shared/character-parser.js', 'injection.charParser');
  const mediaHelperPath = resolveSrcFile(srcDir, 'scripts/shared/media-helper.js', 'injection.mediaHelper');
  const economyHelperPath = resolveSrcFile(srcDir, 'scripts/shared/economy-helper.js', 'injection.economyHelper');
  const statusShellPath = resolveSrcFile(srcDir, 'ui/templates/status-bar-shell.html', 'injection.statusShell');

  const registryMod = await import(pathToFileURL(registryPath).href);
  if (typeof registryMod.getCompiledRegistrySnapshot !== 'function') {
    throw new Error('[injection.registry] src/registry/index.mjs 必须导出函数 getCompiledRegistrySnapshot()');
  }
  const registrySnapshot = registryMod.getCompiledRegistrySnapshot();
  if (!isPlainObject(registrySnapshot)) {
    throw new Error('[injection.registry] getCompiledRegistrySnapshot() 必须返回普通对象');
  }

  const mvuBridgeSource = fs.readFileSync(mvuBridgePath, 'utf8');
  const charParserSource = fs.readFileSync(charParserPath, 'utf8');
  const mediaHelperSource = fs.readFileSync(mediaHelperPath, 'utf8');
  const economyHelperSource = fs.readFileSync(economyHelperPath, 'utf8');
  const statusShellHtml = fs.readFileSync(statusShellPath, 'utf8');

  return {
    registrySnapshot,
    mvuBridgeSource,
    charParserSource,
    mediaHelperSource,
    economyHelperSource,
    statusShellHtml,
  };
}

export function buildWorldbook(srcDir) {
  const manifestPath = path.join(srcDir, 'worldbook', 'manifest.json');
  const manifest = readJsonFile(manifestPath, 'worldbook/manifest.json');

  if (manifest.schemaVersion !== 1) {
    throw new Error(`[worldbook/manifest.json] 不支持的 schemaVersion: ${manifest.schemaVersion}`);
  }
  if (typeof manifest.name !== 'string') {
    throw new Error('[worldbook/manifest.json] 缺少字符串字段 name');
  }
  if (!isPlainObject(manifest.extensions)) {
    throw new Error('[worldbook/manifest.json] 缺少对象字段 extensions');
  }
  if (!Array.isArray(manifest.entries)) {
    throw new Error('[worldbook/manifest.json] 缺少数组字段 entries');
  }

  const seenIds = new Set();
  const seenFiles = new Set();
  const builtEntries = [];

  for (let i = 0; i < manifest.entries.length; i++) {
    const entry = manifest.entries[i];
    const ctx = `worldbook.entries[${i}]`;
    if (!isPlainObject(entry)) {
      throw new Error(`[${ctx}] 条目必须为对象`);
    }
    if (entry.id === undefined || entry.id === null) {
      throw new Error(`[${ctx}] 缺少 id 字段`);
    }
    if (seenIds.has(entry.id)) {
      throw new Error(`[${ctx}] 检测到重复的世界书条目 id: ${entry.id}`);
    }
    seenIds.add(entry.id);

    const hasInlineContent = Object.prototype.hasOwnProperty.call(entry, 'content');
    const hasContentFile = Object.prototype.hasOwnProperty.call(entry, 'contentFile');
    if (hasInlineContent && hasContentFile) {
      throw new Error(`[${ctx}] (id=${entry.id}) content 与 contentFile 冲突，禁止同时存在`);
    }
    if (!hasContentFile) {
      throw new Error(`[${ctx}] (id=${entry.id}) 缺少必填字段 contentFile`);
    }

    const absContentPath = resolveSrcFile(srcDir, entry.contentFile, `${ctx}(id=${entry.id}).contentFile`);
    if (seenFiles.has(absContentPath)) {
      throw new Error(`[${ctx}] (id=${entry.id}) 重复引用同一个世界书正文文件: ${entry.contentFile}`);
    }
    seenFiles.add(absContentPath);

    const contentText = fs.readFileSync(absContentPath, 'utf8');
    const { contentFile: _ignored, ...restFields } = entry;
    const assembled = assembleOrderedObject(
      { ...restFields, content: contentText },
      manifest.entryKeyOrder,
      `${ctx}(id=${entry.id})`
    );
    builtEntries.push(assembled);
  }

  return assembleOrderedObject(
    {
      entries: builtEntries,
      name: manifest.name,
      extensions: manifest.extensions,
    },
    manifest.bookKeyOrder,
    'character_book'
  );
}

function buildRegexScripts(srcDir) {
  const manifestPath = path.join(srcDir, 'regex', 'manifest.json');
  const manifest = readJsonFile(manifestPath, 'regex/manifest.json');

  if (manifest.schemaVersion !== 1) {
    throw new Error(`[regex/manifest.json] 不支持的 schemaVersion: ${manifest.schemaVersion}`);
  }
  if (!Array.isArray(manifest.scripts)) {
    throw new Error('[regex/manifest.json] 缺少数组字段 scripts');
  }

  const seenIds = new Set();
  const builtScripts = [];

  for (let i = 0; i < manifest.scripts.length; i++) {
    const item = manifest.scripts[i];
    const ctx = `regex.scripts[${i}]`;
    if (!isPlainObject(item)) {
      throw new Error(`[${ctx}] 正则项必须为对象`);
    }
    if (typeof item.id !== 'string' || item.id.length === 0) {
      throw new Error(`[${ctx}] 缺少非空字符串 id`);
    }
    if (seenIds.has(item.id)) {
      throw new Error(`[${ctx}] 检测到重复的正则 id: ${item.id}`);
    }
    seenIds.add(item.id);

    const hasInline = Object.prototype.hasOwnProperty.call(item, 'replaceString');
    const hasFile = Object.prototype.hasOwnProperty.call(item, 'replaceStringFile');
    if (hasInline && hasFile) {
      throw new Error(`[${ctx}] (id=${item.id}) replaceString 与 replaceStringFile 冲突，只能二选一`);
    }
    if (!hasInline && !hasFile) {
      throw new Error(`[${ctx}] (id=${item.id}) 缺少 replaceString 或 replaceStringFile`);
    }

    let replaceString;
    if (hasFile) {
      const absFile = resolveSrcFile(srcDir, item.replaceStringFile, `${ctx}(id=${item.id}).replaceStringFile`);
      replaceString = fs.readFileSync(absFile, 'utf8');
    } else {
      if (typeof item.replaceString !== 'string') {
        throw new Error(`[${ctx}] (id=${item.id}) 内联 replaceString 必须为字符串`);
      }
      replaceString = item.replaceString;
    }

    const { replaceStringFile: _ignored, ...restFields } = item;
    const assembled = assembleOrderedObject(
      { ...restFields, replaceString },
      manifest.itemKeyOrder,
      `${ctx}(id=${item.id})`
    );
    builtScripts.push(assembled);
  }

  return builtScripts;
}

function buildTavernHelper(srcDir, injectionContext) {
  const manifestPath = path.join(srcDir, 'scripts', 'manifest.json');
  const manifest = readJsonFile(manifestPath, 'scripts/manifest.json');

  if (manifest.schemaVersion !== 1) {
    throw new Error(`[scripts/manifest.json] 不支持的 schemaVersion: ${manifest.schemaVersion}`);
  }
  if (!isPlainObject(manifest.variables)) {
    throw new Error('[scripts/manifest.json] 缺少对象字段 variables');
  }
  if (!Array.isArray(manifest.scripts)) {
    throw new Error('[scripts/manifest.json] 缺少数组字段 scripts');
  }

  const seenIds = new Set();
  const seenFiles = new Set();
  const builtScripts = [];
  const injectedScripts = [];
  const registryInjectedScripts = [];

  for (let i = 0; i < manifest.scripts.length; i++) {
    const script = manifest.scripts[i];
    const ctx = `scripts.scripts[${i}]`;
    if (!isPlainObject(script)) {
      throw new Error(`[${ctx}] 脚本项必须为对象`);
    }
    if (typeof script.id !== 'string' || script.id.length === 0) {
      throw new Error(`[${ctx}] 缺少非空字符串 id`);
    }
    if (seenIds.has(script.id)) {
      throw new Error(`[${ctx}] 检测到重复的 Tavern Helper 脚本 id: ${script.id}`);
    }
    seenIds.add(script.id);

    const hasInline = Object.prototype.hasOwnProperty.call(script, 'content');
    const hasFile = Object.prototype.hasOwnProperty.call(script, 'contentFile');
    if (hasInline && hasFile) {
      throw new Error(`[${ctx}] (id=${script.id}) content 与 contentFile 冲突，禁止同时存在`);
    }
    if (!hasFile) {
      throw new Error(`[${ctx}] (id=${script.id}) 缺少必填字段 contentFile`);
    }

    const absFile = resolveSrcFile(srcDir, script.contentFile, `${ctx}(id=${script.id}).contentFile`);
    if (seenFiles.has(absFile)) {
      throw new Error(`[${ctx}] (id=${script.id}) 重复引用同一个脚本文件: ${script.contentFile}`);
    }
    seenFiles.add(absFile);

    const rawContent = fs.readFileSync(absFile, 'utf8');
    INJECT_PATTERNS.registry.lastIndex = 0;
    const registryMatches = rawContent.match(INJECT_PATTERNS.registry);
    if (registryMatches && registryMatches.length > 0) {
      registryInjectedScripts.push({
        name: script.name || script.contentFile,
        contentFile: script.contentFile,
        occurrences: registryMatches.length,
      });
    }

    const content = compileScriptContent(rawContent, injectionContext);
    if (content !== rawContent) {
      injectedScripts.push(script.name || script.contentFile);
    }

    const { contentFile: _ignored, ...restFields } = script;
    const assembled = assembleOrderedObject(
      { ...restFields, content },
      manifest.scriptKeyOrder,
      `${ctx}(id=${script.id})`
    );
    builtScripts.push(assembled);
  }

  // Shift-Left 单份共享注册表硬门禁：全卡仅允许恰好 1 份脚本（01_ks_opening.js）注入 KS_REGISTRY，永久防止多份拷贝体积回潮
  if (registryInjectedScripts.length === 0) {
    throw new Error(
      '[KS_REGISTRY单份去重门禁] 未检测到任何脚本包含 /* __KS_INJECT_REGISTRY__ */ 占位符，必须仅由 scripts/01_ks_opening.js 唯一注入'
    );
  }
  if (registryInjectedScripts.length !== 1) {
    const offending = registryInjectedScripts
      .map((s) => `${s.contentFile} (${s.name}, ${s.occurrences}处)`)
      .join(', ');
    throw new Error(
      `[KS_REGISTRY单份去重门禁] 检测到 ${registryInjectedScripts.length} 份脚本重复注入 /* __KS_INJECT_REGISTRY__ */（仅允许 01_ks_opening.js 唯一注入以防体积回潮）: ${offending}`
    );
  }
  const registryOwner = registryInjectedScripts[0];
  if (path.posix.basename(registryOwner.contentFile) !== '01_ks_opening.js') {
    throw new Error(
      `[KS_REGISTRY单份去重门禁] 唯一注入 /* __KS_INJECT_REGISTRY__ */ 的脚本必须为 scripts/01_ks_opening.js，实际为 ${registryOwner.contentFile} (${registryOwner.name})`
    );
  }
  if (registryOwner.occurrences !== 1) {
    throw new Error(
      `[KS_REGISTRY单份去重门禁] ${registryOwner.contentFile} 内 /* __KS_INJECT_REGISTRY__ */ 应恰好出现 1 次，实际出现 ${registryOwner.occurrences} 次`
    );
  }

  const registryJsonBytes = Buffer.byteLength(
    JSON.stringify(injectionContext.registrySnapshot ?? {}),
    'utf8'
  );
  const savedBytesVs4Copies = registryJsonBytes * 3;

  return {
    tavernHelper: assembleOrderedObject(
      {
        scripts: builtScripts,
        variables: manifest.variables,
      },
      manifest.helperKeyOrder,
      'tavern_helper'
    ),
    injectedScripts,
    registryInjection: {
      ownerScript: registryOwner.contentFile,
      ownerName: registryOwner.name,
      scriptCount: registryInjectedScripts.length,
      occurrences: registryOwner.occurrences,
      jsonBytes: registryJsonBytes,
      savedBytesVs4Copies,
    },
  };
}

/**
 * 从 src/ 异步组装完整角色卡对象（执行单一真源注入，不写磁盘）。
 * @param {string} srcDir
 */
export async function assembleCardFromSrc(srcDir = DEFAULT_PATHS.srcDir) {
  const cardManifestPath = path.join(srcDir, 'card', 'card.json');
  const cardManifest = readJsonFile(cardManifestPath, 'card/card.json');

  if (cardManifest.schemaVersion !== 1) {
    throw new Error(`[card/card.json] 不支持的 schemaVersion: ${cardManifest.schemaVersion}`);
  }
  if (!isPlainObject(cardManifest.topLevel)) {
    throw new Error('[card/card.json] 缺少对象字段 topLevel');
  }
  if (!isPlainObject(cardManifest.data)) {
    throw new Error('[card/card.json] 缺少对象字段 data');
  }
  if (!isPlainObject(cardManifest.textFiles)) {
    throw new Error('[card/card.json] 缺少对象字段 textFiles');
  }
  if (!isPlainObject(cardManifest.extensionsMeta)) {
    throw new Error('[card/card.json] 缺少对象字段 extensionsMeta');
  }

  const loadedTextFiles = {};
  for (const [fieldName, relPath] of Object.entries(cardManifest.textFiles)) {
    const absPath = resolveSrcFile(srcDir, relPath, `card.textFiles.${fieldName}`);
    loadedTextFiles[fieldName] = fs.readFileSync(absPath, 'utf8');
  }

  assertNoKeyCollisions(cardManifest.topLevel, ['data'], 'card.topLevel');
  assertNoKeyCollisions(
    cardManifest.data,
    [...Object.keys(loadedTextFiles), 'extensions', 'character_book'],
    'card.data'
  );
  assertNoKeyCollisions(cardManifest.extensionsMeta, ['regex_scripts', 'tavern_helper'], 'card.extensionsMeta');

  const injectionContext = await loadInjectionContext(srcDir);
  const characterBook = buildWorldbook(srcDir);
  const regexScripts = buildRegexScripts(srcDir);
  const { tavernHelper, injectedScripts, registryInjection } = buildTavernHelper(srcDir, injectionContext);

  const extensions = assembleOrderedObject(
    {
      ...cardManifest.extensionsMeta,
      regex_scripts: regexScripts,
      tavern_helper: tavernHelper,
    },
    cardManifest.extensionsKeyOrder,
    'data.extensions'
  );

  const data = assembleOrderedObject(
    {
      ...cardManifest.data,
      ...loadedTextFiles,
      extensions,
      character_book: characterBook,
    },
    cardManifest.dataKeyOrder,
    'data'
  );

  const card = assembleOrderedObject(
    {
      ...cardManifest.topLevel,
      data,
    },
    cardManifest.topLevelKeyOrder,
    'card'
  );

  return {
    card,
    stats: {
      worldbookEntries: characterBook.entries.length,
      regexScripts: regexScripts.length,
      tavernHelperScripts: tavernHelper.scripts.length,
      textFileKeys: Object.keys(loadedTextFiles),
      injectedScripts,
      registryInjection,
    },
  };
}

/**
 * 执行完整构建流程：组装 + 单一真源注入 -> OS 临时目录原子暂存 -> 回读校验 CRC32/chara/ccv3 -> dist 原子发布并清理临时目录。
 */
export async function buildCard(options = {}) {
  const cfg = { ...DEFAULT_PATHS, ...options };
  if (cfg.sync === true) {
    syncWorldbookManifest(cfg.srcDir);
  }
  const shellPngPath = cfg.coverPng;
  if (!fs.existsSync(shellPngPath)) {
    throw new Error(
      `找不到封面 PNG 图像壳: ${path.relative(ROOT_DIR, shellPngPath)}（请先运行 npm run cover 生成无版权封面）`
    );
  }

  const { card, stats } = await assembleCardFromSrc(cfg.srcDir);
  const ver = String(card?.data?.character_version || '').trim();
  const safeName = String(card?.data?.name || 'KinderSurprise').replace(/[<>:"/\\|?*]/g, '_');
  const versionSuffix = ver ? `-v${ver}` : '';
  const jsonName = cfg.jsonName || `${safeName}${versionSuffix}.json`;
  const pngName = cfg.pngName || `${safeName}${versionSuffix}.png`;

  const jsonText = JSON.stringify(card);
  const jsonBuffer = Buffer.from(jsonText, 'utf8');

  const shellPngBuffer = fs.readFileSync(shellPngPath);
  const pngBuffer = embedCardIntoPng(shellPngBuffer, jsonBuffer);

  const ownTempStaging = !cfg.stagingDir;
  const effectiveStagingDir = ownTempStaging
    ? fs.mkdtempSync(path.join(os.tmpdir(), 'ks-build-'))
    : cfg.stagingDir;
  const stagingJsonPath = path.join(effectiveStagingDir, jsonName);
  const stagingPngPath = path.join(effectiveStagingDir, pngName);

  try {
    writeFileAtomic(stagingJsonPath, jsonBuffer);
    writeFileAtomic(stagingPngPath, pngBuffer);

    const readBackJson = fs.readFileSync(stagingJsonPath);
    if (!readBackJson.equals(jsonBuffer)) {
      throw new Error('暂存区 JSON 回读字节不一致，中止发布到 dist/');
    }

    const readBackPng = fs.readFileSync(stagingPngPath);
    const { parsed, payloads } = decodeCardPayloads(readBackPng);
    if (!payloads.chara || !payloads.ccv3) {
      throw new Error('暂存区 PNG 回读缺少 chara 或 ccv3 chunk，中止发布到 dist/');
    }
    if (!payloads.chara.jsonBuffer.equals(jsonBuffer)) {
      throw new Error('暂存区 PNG 回读 chara payload 与 JSON 字节不一致，中止发布到 dist/');
    }
    if (!payloads.ccv3.jsonBuffer.equals(jsonBuffer)) {
      throw new Error('暂存区 PNG 回读 ccv3 payload 与 JSON 字节不一致，中止发布到 dist/');
    }

    const distJsonPath = path.join(cfg.distDir, jsonName);
    const distPngPath = path.join(cfg.distDir, pngName);
    writeFileAtomic(distJsonPath, readBackJson);
    writeFileAtomic(distPngPath, readBackPng);

    return {
      version: ver,
      stats,
      staging: {
        jsonPath: stagingJsonPath,
        pngPath: stagingPngPath,
      },
      dist: {
        jsonName,
        pngName,
        jsonPath: distJsonPath,
        pngPath: distPngPath,
        jsonBytes: readBackJson.length,
        jsonSha256: sha256Upper(readBackJson),
        pngBytes: readBackPng.length,
        pngSha256: sha256Upper(readBackPng),
        pngChunkCount: parsed.chunks.length,
      },
    };
  } finally {
    if (ownTempStaging) {
      fs.rmSync(effectiveStagingDir, { recursive: true, force: true });
    }
  }
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const sync = process.argv.includes('--sync');
  try {
    const result = await buildCard({ sync });
    console.log('[build] KinderSurprise 构建成功并已通过暂存区回读自检：');
    console.log(`  - 角色卡版本: v${result.version}`);
    console.log(`  - 世界书条目: ${result.stats.worldbookEntries}`);
    console.log(`  - 正则脚本:   ${result.stats.regexScripts}`);
    console.log(`  - 助手脚本:   ${result.stats.tavernHelperScripts}（已注入单一真源: ${result.stats.injectedScripts.join(', ') || '无'}）`);
    if (result.stats.registryInjection) {
      const regInfo = result.stats.registryInjection;
      console.log(
        `  - 注册表单份: ${regInfo.ownerScript} (${regInfo.jsonBytes.toLocaleString('en-US')} bytes，相比 4 份重复拷贝节省 ${regInfo.savedBytesVs4Copies.toLocaleString('en-US')} bytes)`
      );
    }
    console.log(`  - 输出 JSON:  dist/${result.dist.jsonName} (${result.dist.jsonBytes.toLocaleString('en-US')} bytes, SHA-256: ${result.dist.jsonSha256})`);
    console.log(`  - 输出 PNG:   dist/${result.dist.pngName} (${result.dist.pngBytes.toLocaleString('en-US')} bytes, chunks: ${result.dist.pngChunkCount}, SHA-256: ${result.dist.pngSha256})`);
  } catch (err) {
    console.error(`[build] 构建失败: ${err.message}`);
    process.exit(1);
  }
}
