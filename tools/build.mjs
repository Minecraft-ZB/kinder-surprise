/**
 * KinderSurprise（多世界角色卡框架）双模式无损源码打包器（纯 Node.js ESM，零第三方依赖）。
 *
 * 支持模式（--mode）：
 *   - cloud（默认）：产出轻量化云端角色卡 dist/KinderSurprise-v<ver>.{json,png}（4 业务脚本编译为 ~9 KB 多源 Loader）
 *                    + 确定性云端静态发布目录 dist/cloud/（_headers / index.html / v1/manifest.json / 4 脚本 / core + 4 世界分片）
 *   - offline：      产出离线全量备份卡 dist/KinderSurprise-v<ver>-offline.{json,png}
 *                    （01_ks_opening.js 注入精简注册表 + registry-hydrator.js 现场水合，单份去重红线）
 *   - both：         一次构建同步产出云端轻卡 + dist/cloud/ + 离线备份卡
 *
 * 构建期单一真源注入：
 *   - `/* __KS_INJECT_REGISTRY__ *\/` ->
 *       * offline: 剥离 export 的 registry-hydrator.js + `const KS_REGISTRY = Object.freeze(hydrateCompactRegistry(<core>, <worlds>));`
 *       * cloud-bundle (ks-opening.<sha8>.js): 剥离 export 的 registry-hydrator.js + 运行时从 HOST.__KS_CLOUD_REGISTRY_PARTS__ 现场水合
 *       * 强制仅允许 scripts/01_ks_opening.js 唯一声明 1 次（永久防多份拷贝体积回潮）
 *   - `/* __KS_INJECT_MVU_BRIDGE__ *\/`     -> `src/scripts/shared/mvu-bridge.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_CHAR_PARSER__ *\/`    -> `src/scripts/shared/character-parser.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_MEDIA_HELPER__ *\/`   -> `src/scripts/shared/media-helper.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_ECONOMY_HELPER__ *\/` -> `src/scripts/shared/economy-helper.js`（剥离顶层 export）
 *   - `/* __KS_INJECT_STATUS_SHELL__ *\/`   -> `const KS_STATUS_SHELL_HTML = <JSON>;`
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeCardPayloads, embedCardIntoPng } from './png-codec.mjs';
import { syncWorldbookManifest } from './sync-worldbook-manifest.mjs';
import {
  KS_CLOUD_WB_STAMP_UID,
  ccv3EntryToTavernHelperEntry,
  classifyWorldbookEntryShard,
  createCcv3CloudStampEntry,
} from '../src/scripts/shared/worldbook-shard-codec.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DEFAULT_PATHS = {
  srcDir: path.join(ROOT_DIR, 'src'),
  coverPng: path.join(ROOT_DIR, 'src', 'card', 'cover.png'),
  blueprintPng: path.join(ROOT_DIR, 'blueprint-snapshot', 'XenobladeWorld-v0.23.2-blueprint.png'),
  stagingDir: null,
  distDir: path.join(ROOT_DIR, 'dist'),
  cloudDir: null,
  jsonName: null,
  pngName: null,
};

export const VALID_BUILD_MODES = Object.freeze(['cloud', 'offline', 'both']);

export const CLOUD_SCRIPT_SPECS = Object.freeze([
  Object.freeze({
    key: 'opening',
    contentFile: 'scripts/01_ks_opening.js',
    displayName: 'KS_Opening',
    outPrefix: 'ks-opening',
    verifyToken: 'KS_OPENING_VERSION',
  }),
  Object.freeze({
    key: 'console',
    contentFile: 'scripts/02_ks_console.js',
    displayName: 'KS_Console',
    outPrefix: 'ks-console',
    verifyToken: 'KS_CONSOLE_VERSION',
  }),
  Object.freeze({
    key: 'zod',
    contentFile: 'scripts/03_zod_schema.js',
    displayName: 'Zod',
    outPrefix: 'ks-zod',
    verifyToken: 'KS_SCHEMA_VERSION',
  }),
  Object.freeze({
    key: 'phone',
    contentFile: 'scripts/04_ks_phone.js',
    displayName: 'KS_Phone',
    outPrefix: 'ks-phone',
    verifyToken: 'KS_PHONE_VERSION',
  }),
]);

const CLOUD_SPEC_BY_FILE = new Map(CLOUD_SCRIPT_SPECS.map((s) => [s.contentFile, s]));

const INJECT_PATTERNS = {
  registry: /\/\*\s*__KS_INJECT_REGISTRY__\s*\*\//g,
  mvuBridge: /\/\*\s*__KS_INJECT_MVU_BRIDGE__\s*\*\//g,
  charParser: /\/\*\s*__KS_INJECT_CHAR_PARSER__\s*\*\//g,
  mediaHelper: /\/\*\s*__KS_INJECT_MEDIA_HELPER__\s*\*\//g,
  economyHelper: /\/\*\s*__KS_INJECT_ECONOMY_HELPER__\s*\*\//g,
  wbCodec: /\/\*\s*__KS_INJECT_WB_CODEC__\s*\*\//g,
  cloudWb: /\/\*\s*__KS_INJECT_CLOUD_WB__\s*\*\//g,
  statusShell: /\/\*\s*__KS_INJECT_STATUS_SHELL__\s*\*\//g,
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sha256Upper(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function sha256Lower(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function normalizeLf(text) {
  return String(text).replace(/\r\n/g, '\n');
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

function copyDirRecursive(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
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
 * 编译单份云端多源 Loader 壳。
 */
export function compileCloudLoader(templateSource, spec, cardVersion) {
  if (typeof templateSource !== 'string' || !templateSource.length) {
    throw new Error('cloud-loader.template.js 内容不能为空');
  }
  const out = normalizeLf(templateSource)
    .replaceAll('__KS_SCRIPT_KEY__', () => spec.key)
    .replaceAll('__KS_DISPLAY_NAME__', () => spec.displayName)
    .replaceAll('__KS_CARD_VERSION__', () => String(cardVersion))
    .replaceAll('__KS_VERIFY_TOKEN__', () => spec.verifyToken);

  const unresolved = out.match(/__KS_(?:SCRIPT_KEY|DISPLAY_NAME|CARD_VERSION|VERIFY_TOKEN)__/);
  if (unresolved) {
    throw new Error(`[cloud-loader:${spec.key}] 检测到未替换占位符: ${unresolved[0]}`);
  }
  if (/91qubaobao\.com/i.test(out)) {
    throw new Error(`[cloud-loader:${spec.key}] 严禁包含 91qubaobao.com 域名`);
  }
  if (/(?<![.\w$])eval\s*\(|\bnew\s+Function\s*\(/.test(out)) {
    throw new Error(`[cloud-loader:${spec.key}] 严禁包含 eval() 或 new Function()`);
  }
  return out;
}

/**
 * 对单份 Tavern Helper 脚本源码执行确定性的构建期占位符注入。
 * 支持 3 种注册表注入模式（injectionContext.registryMode）：
 *   - 'compact-offline'（默认，存在 compactRegistry + registryHydratorSource 时启用）：注入精简分片 + 现场水合器
 *   - 'cloud-parts'（云端 ks-opening.<sha8>.js 专用）：仅注入去 export 的水合器，运行时从 HOST.__KS_CLOUD_REGISTRY_PARTS__ 水合
 *   - 'legacy-full'（或未提供 hydrator 时兜底）：直接注入全量 registrySnapshot JSON
 */
export function compileScriptContent(rawSource, injectionContext = {}) {
  if (typeof rawSource !== 'string') {
    throw new TypeError('compileScriptContent 需要传入字符串源码');
  }
  if (!isPlainObject(injectionContext)) {
    throw new TypeError('compileScriptContent 的 injectionContext 必须为对象');
  }

  let out = normalizeLf(rawSource);

  if (INJECT_PATTERNS.registry.test(out)) {
    INJECT_PATTERNS.registry.lastIndex = 0;
    const regMode = injectionContext.registryMode || (
      injectionContext.compactRegistry && injectionContext.registryHydratorSource
        ? 'compact-offline'
        : 'legacy-full'
    );

    let injected;
    if (regMode === 'cloud-parts') {
      if (typeof injectionContext.registryHydratorSource !== 'string') {
        throw new Error('cloud-parts 模式缺少 registryHydratorSource');
      }
      const strippedHydrator = stripExportKeywords(injectionContext.registryHydratorSource);
      injected = [
        "const __KS_BUILD_MODE__ = 'cloud';",
        strippedHydrator,
        "const KS_REGISTRY = (typeof HOST !== 'undefined' && HOST && HOST.__KS_CLOUD_REGISTRY_PARTS__ ? Object.freeze(hydrateCompactRegistry(HOST.__KS_CLOUD_REGISTRY_PARTS__.core, HOST.__KS_CLOUD_REGISTRY_PARTS__.worlds)) : null);",
      ].join('\n');
    } else if (regMode === 'compact-offline') {
      if (typeof injectionContext.registryHydratorSource !== 'string') {
        throw new Error('compact-offline 模式缺少 registryHydratorSource');
      }
      const compact = injectionContext.compactRegistry;
      if (!isPlainObject(compact) || !isPlainObject(compact.core) || !isPlainObject(compact.worlds)) {
        throw new Error('compact-offline 模式缺少合法的 compactRegistry ({ core, worlds })');
      }
      const strippedHydrator = stripExportKeywords(injectionContext.registryHydratorSource);
      const coreJson = JSON.stringify(compact.core);
      const worldsJson = JSON.stringify(compact.worlds);
      injected = [
        "const __KS_BUILD_MODE__ = 'offline';",
        strippedHydrator,
        `const KS_REGISTRY = Object.freeze(hydrateCompactRegistry(${coreJson}, ${worldsJson}));`,
      ].join('\n');
    } else {
      const snapshot = injectionContext.registrySnapshot ?? injectionContext.registry;
      if (snapshot === undefined) {
        throw new Error('脚本包含 /* __KS_INJECT_REGISTRY__ */ 占位符，但 injectionContext 缺少 registrySnapshot');
      }
      const serialized = JSON.stringify(snapshot);
      if (typeof serialized !== 'string') {
        throw new Error('registrySnapshot 无法序列化为合法 JSON');
      }
      injected = `const KS_REGISTRY = Object.freeze(${serialized});`;
    }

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

  if (INJECT_PATTERNS.wbCodec.test(out)) {
    INJECT_PATTERNS.wbCodec.lastIndex = 0;
    const rawWbCodec = injectionContext.wbCodecSource ?? injectionContext.wbCodec;
    if (typeof rawWbCodec !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_WB_CODEC__ */ 占位符，但 injectionContext 缺少 wbCodecSource');
    }
    const stripped = stripExportKeywords(rawWbCodec);
    out = out.replace(INJECT_PATTERNS.wbCodec, () => stripped);
  }
  INJECT_PATTERNS.wbCodec.lastIndex = 0;

  if (INJECT_PATTERNS.cloudWb.test(out)) {
    INJECT_PATTERNS.cloudWb.lastIndex = 0;
    const rawCloudWb = injectionContext.cloudWbSource ?? injectionContext.cloudWb;
    if (typeof rawCloudWb !== 'string') {
      throw new Error('脚本包含 /* __KS_INJECT_CLOUD_WB__ */ 占位符，但 injectionContext 缺少 cloudWbSource');
    }
    const stripped = stripExportKeywords(rawCloudWb);
    out = out.replace(INJECT_PATTERNS.cloudWb, () => stripped);
  }
  INJECT_PATTERNS.cloudWb.lastIndex = 0;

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
 * 加载构建期单一真源注入上下文（动态导入 registry 与 hydrator，读取共享脚本、模板与云端加载器模板）。
 * @param {string} srcDir
 */
export async function loadInjectionContext(srcDir) {
  const registryPath = resolveSrcFile(srcDir, 'registry/index.mjs', 'injection.registry');
  const hydratorPath = resolveSrcFile(srcDir, 'scripts/shared/registry-hydrator.js', 'injection.registryHydrator');
  const cloudLoaderPath = resolveSrcFile(srcDir, 'scripts/cloud-loader.template.js', 'injection.cloudLoader');
  const mvuBridgePath = resolveSrcFile(srcDir, 'scripts/shared/mvu-bridge.js', 'injection.mvuBridge');
  const charParserPath = resolveSrcFile(srcDir, 'scripts/shared/character-parser.js', 'injection.charParser');
  const mediaHelperPath = resolveSrcFile(srcDir, 'scripts/shared/media-helper.js', 'injection.mediaHelper');
  const economyHelperPath = resolveSrcFile(srcDir, 'scripts/shared/economy-helper.js', 'injection.economyHelper');
  const wbCodecPath = resolveSrcFile(srcDir, 'scripts/shared/worldbook-shard-codec.js', 'injection.wbCodec');
  const cloudWbPath = resolveSrcFile(srcDir, 'scripts/shared/cloud-worldbook-mounter.js', 'injection.cloudWb');
  const statusShellPath = resolveSrcFile(srcDir, 'ui/templates/status-bar-shell.html', 'injection.statusShell');

  const registryMod = await import(pathToFileURL(registryPath).href);
  if (typeof registryMod.getCompiledRegistrySnapshot !== 'function') {
    throw new Error('[injection.registry] src/registry/index.mjs 必须导出函数 getCompiledRegistrySnapshot()');
  }
  const registrySnapshot = registryMod.getCompiledRegistrySnapshot();
  if (!isPlainObject(registrySnapshot)) {
    throw new Error('[injection.registry] getCompiledRegistrySnapshot() 必须返回普通对象');
  }

  const hydratorMod = await import(pathToFileURL(hydratorPath).href);
  if (typeof hydratorMod.serializeCompactRegistry !== 'function' || typeof hydratorMod.hydrateCompactRegistry !== 'function') {
    throw new Error('[injection.registryHydrator] src/scripts/shared/registry-hydrator.js 必须导出 serializeCompactRegistry 与 hydrateCompactRegistry');
  }
  const compactRegistry = hydratorMod.serializeCompactRegistry(registrySnapshot);
  if (
    !isPlainObject(compactRegistry)
    || !isPlainObject(compactRegistry.core)
    || !isPlainObject(compactRegistry.worlds)
    || !Array.isArray(compactRegistry.core.worldOrder)
    || compactRegistry.core.worldOrder.length === 0
  ) {
    throw new Error('[injection.registryHydrator] serializeCompactRegistry() 返回结构无效');
  }

  return {
    registrySnapshot,
    compactRegistry,
    registryHydratorSource: fs.readFileSync(hydratorPath, 'utf8'),
    cloudLoaderTemplate: fs.readFileSync(cloudLoaderPath, 'utf8'),
    mvuBridgeSource: fs.readFileSync(mvuBridgePath, 'utf8'),
    charParserSource: fs.readFileSync(charParserPath, 'utf8'),
    mediaHelperSource: fs.readFileSync(mediaHelperPath, 'utf8'),
    economyHelperSource: fs.readFileSync(economyHelperPath, 'utf8'),
    wbCodecSource: fs.readFileSync(wbCodecPath, 'utf8'),
    cloudWbSource: fs.readFileSync(cloudWbPath, 'utf8'),
    statusShellHtml: fs.readFileSync(statusShellPath, 'utf8'),
  };
}

export function buildWorldbookWithShards(srcDir) {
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
  const coreEntries = [];
  const worldEntriesMap = {};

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

    const shardInfo = classifyWorldbookEntryShard({ ...assembled, contentFile: entry.contentFile });
    if (shardInfo.kind === 'core') {
      coreEntries.push(assembled);
    } else if (shardInfo.kind === 'world' && shardInfo.worldId) {
      if (!worldEntriesMap[shardInfo.worldId]) {
        worldEntriesMap[shardInfo.worldId] = [];
      }
      worldEntriesMap[shardInfo.worldId].push(assembled);
    } else {
      throw new Error(
        `[${ctx}] (id=${entry.id}, file=${entry.contentFile}) 无法归类到 core 或 worlds/<worldId> 分片 (kind=${shardInfo.kind})`
      );
    }
  }

  const characterBook = assembleOrderedObject(
    {
      entries: builtEntries,
      name: manifest.name,
      extensions: manifest.extensions,
    },
    manifest.bookKeyOrder,
    'character_book'
  );

  return {
    characterBook,
    entryKeyOrder: manifest.entryKeyOrder,
    bookKeyOrder: manifest.bookKeyOrder,
    name: manifest.name,
    extensions: manifest.extensions,
    shards: {
      core: coreEntries,
      worlds: worldEntriesMap,
    },
  };
}

export function buildWorldbook(srcDir) {
  return buildWorldbookWithShards(srcDir).characterBook;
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

function buildCloudHeadersContent() {
  return [
    '/*',
    '  Access-Control-Allow-Origin: *',
    '  Access-Control-Allow-Methods: GET, HEAD, OPTIONS',
    '  X-Content-Type-Options: nosniff',
    '',
    '/v1/manifest.json',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: public, max-age=60, must-revalidate',
    '',
    '/v1/scripts/*',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/v1/registry/*',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/v1/worldbooks/*',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n');
}

function buildCloudIndexHtml(manifest) {
  const scriptRows = Object.entries(manifest.scripts)
    .map(([key, item]) => `      <li><code>v1/${item.file}</code> (${key}, ${item.bytes.toLocaleString('en-US')} B, #${item.shortHash})</li>`)
    .join('\n');
  const worldRows = Object.entries(manifest.registry.worlds)
    .map(([wid, item]) => `      <li><code>v1/${item.file}</code> (${wid}, ${item.bytes.toLocaleString('en-US')} B, #${item.shortHash})</li>`)
    .join('\n');
  const wbWorldRows = Object.entries(manifest.worldbooks.worlds)
    .map(([wid, item]) => `      <li><code>v1/${item.file}</code> (${wid}, ${item.entryCount} entries, ${item.bytes.toLocaleString('en-US')} B, #${item.shortHash})</li>`)
    .join('\n');
  return [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <title>KinderSurprise Cloud Assets v${manifest.version}</title>`,
    '  <style>body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:32px auto;padding:0 16px;color:#0f172a;line-height:1.6}code{background:#f1f5f9;padding:2px 6px;border-radius:4px}</style>',
    '</head>',
    '<body>',
    `  <h1>KinderSurprise Cloud Static Assets v${manifest.version}</h1>`,
    `  <p>Schema v${manifest.schemaVersion} · Manifest: <a href="./v1/manifest.json"><code>./v1/manifest.json</code></a> · Build ID: <code>${manifest.generatedAt}</code></p>`,
    '  <h2>Scripts</h2>',
    '  <ul>',
    scriptRows,
    '  </ul>',
    '  <h2>Registry Shards</h2>',
    '  <ul>',
    `      <li><code>v1/${manifest.registry.core.file}</code> (core, ${manifest.registry.core.bytes.toLocaleString('en-US')} B, #${manifest.registry.core.shortHash})</li>`,
    worldRows,
    '  </ul>',
    '  <h2>Worldbook Shards</h2>',
    '  <ul>',
    `      <li><code>v1/${manifest.worldbooks.core.file}</code> (core, ${manifest.worldbooks.core.entryCount} entries, ${manifest.worldbooks.core.bytes.toLocaleString('en-US')} B, #${manifest.worldbooks.core.shortHash})</li>`,
    wbWorldRows,
    '  </ul>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

function assertSingleRegistryOwner(registryInjectedScripts) {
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
  return registryOwner;
}

function buildTavernHelper(srcDir, injectionContext, { mode = 'cloud', cardVersion = '', wbBuilt = null } = {}) {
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
  const loaderBytesByKey = {};
  const cloudFiles = new Map();
  const cloudManifestScripts = {};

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

    let cardContent;
    const cloudSpec = CLOUD_SPEC_BY_FILE.get(script.contentFile) || null;
    if (mode === 'cloud' && cloudSpec) {
      // 1) 编译云端真实脚本包（ks-opening.<sha8>.js 仅注入水合器，运行时从 HOST.__KS_CLOUD_REGISTRY_PARTS__ 水合）
      const cloudCompiled = compileScriptContent(rawContent, {
        ...injectionContext,
        registryMode: 'cloud-parts',
      });
      if (!cloudCompiled.includes(cloudSpec.verifyToken)) {
        throw new Error(`[cloud-bundle] 编译后的 ${cloudSpec.contentFile} 缺少 verifyToken: ${cloudSpec.verifyToken}`);
      }
      const bundleBuf = Buffer.from(cloudCompiled, 'utf8');
      const bundleSha = sha256Lower(bundleBuf);
      const shortHash = bundleSha.slice(0, 8);
      const relFile = `scripts/${cloudSpec.outPrefix}.${shortHash}.js`;
      cloudFiles.set(`v1/${relFile}`, bundleBuf);
      cloudManifestScripts[cloudSpec.key] = {
        file: relFile,
        sha256: bundleSha,
        shortHash,
        bytes: bundleBuf.length,
        verifyToken: cloudSpec.verifyToken,
      };

      // 2) 编译轻壳 Loader 放入云端角色卡
      cardContent = compileCloudLoader(injectionContext.cloudLoaderTemplate, cloudSpec, cardVersion);
      loaderBytesByKey[cloudSpec.key] = Buffer.byteLength(cardContent, 'utf8');
      injectedScripts.push(`${script.name || script.contentFile}(loader)`);
    } else {
      cardContent = compileScriptContent(rawContent, {
        ...injectionContext,
        registryMode: 'compact-offline',
      });
      if (cardContent !== normalizeLf(rawContent)) {
        injectedScripts.push(script.name || script.contentFile);
      }
    }

    const { contentFile: _ignored, ...restFields } = script;
    const assembled = assembleOrderedObject(
      { ...restFields, content: cardContent },
      manifest.scriptKeyOrder,
      `${ctx}(id=${script.id})`
    );
    builtScripts.push(assembled);
  }

  const registryOwner = assertSingleRegistryOwner(registryInjectedScripts);

  const fullRegistryJsonBytes = Buffer.byteLength(
    JSON.stringify(injectionContext.registrySnapshot ?? {}),
    'utf8'
  );
  const compactCoreBuf = Buffer.from(JSON.stringify(injectionContext.compactRegistry.core), 'utf8');
  const worldOrder = injectionContext.compactRegistry.core.worldOrder;
  let compactWorldsBytes = 0;
  const worldBuffers = new Map();
  for (const worldId of worldOrder) {
    const worldObj = injectionContext.compactRegistry.worlds[worldId];
    if (!isPlainObject(worldObj)) {
      throw new Error(`[compactRegistry] worldOrder 中的世界 "${worldId}" 缺少对应分片`);
    }
    const wBuf = Buffer.from(JSON.stringify(worldObj), 'utf8');
    worldBuffers.set(worldId, wBuf);
    compactWorldsBytes += wBuf.length;
  }
  const compactTotalBytes = compactCoreBuf.length + compactWorldsBytes;

  let cloudBundle = null;
  if (mode === 'cloud') {
    for (const spec of CLOUD_SCRIPT_SPECS) {
      if (!cloudManifestScripts[spec.key]) {
        throw new Error(`[cloud-bundle] src/scripts/manifest.json 缺少云端业务脚本: ${spec.contentFile}`);
      }
    }

    const coreSha = sha256Lower(compactCoreBuf);
    const coreShort = coreSha.slice(0, 8);
    const coreRel = `registry/core.${coreShort}.json`;
    cloudFiles.set(`v1/${coreRel}`, compactCoreBuf);

    const cloudManifestWorlds = {};
    for (const worldId of worldOrder) {
      const wBuf = worldBuffers.get(worldId);
      const wSha = sha256Lower(wBuf);
      const wShort = wSha.slice(0, 8);
      const wRel = `registry/worlds/${worldId}.${wShort}.json`;
      cloudFiles.set(`v1/${wRel}`, wBuf);
      cloudManifestWorlds[worldId] = {
        file: wRel,
        sha256: wSha,
        shortHash: wShort,
        bytes: wBuf.length,
        verifyToken: worldId,
      };
    }

    const scriptsOrdered = {};
    for (const spec of CLOUD_SCRIPT_SPECS) {
      scriptsOrdered[spec.key] = cloudManifestScripts[spec.key];
    }

    const registryManifestObj = {
      core: {
        file: coreRel,
        sha256: coreSha,
        shortHash: coreShort,
        bytes: compactCoreBuf.length,
        verifyToken: 'schemaVersion',
      },
      worlds: cloudManifestWorlds,
    };

    // 构建 5 份云端世界书分片（1 core + 4 worlds，TavernHelper WorldbookEntry[] 无损格式）
    if (!wbBuilt || !wbBuilt.shards) {
      throw new Error('[cloud-bundle] 缺少世界书分片上下文 wbBuilt');
    }
    const coreWbThEntries = wbBuilt.shards.core.map((e) => ccv3EntryToTavernHelperEntry(e));
    const coreWbUids = coreWbThEntries.map((e) => e.uid);
    const coreWbObj = {
      schemaVersion: 1,
      kind: 'core',
      worldId: null,
      cardVersion,
      entryCount: coreWbThEntries.length,
      uids: coreWbUids,
      entries: coreWbThEntries,
    };
    const coreWbBuf = Buffer.from(JSON.stringify(coreWbObj), 'utf8');
    const coreWbSha = sha256Lower(coreWbBuf);
    const coreWbShort = coreWbSha.slice(0, 8);
    const coreWbRel = `worldbooks/core.${coreWbShort}.json`;
    cloudFiles.set(`v1/${coreWbRel}`, coreWbBuf);

    const cloudManifestWbWorlds = {};
    let totalWbShardEntries = coreWbThEntries.length;
    for (const worldId of worldOrder) {
      const ccv3WorldEntries = wbBuilt.shards.worlds[worldId];
      if (!Array.isArray(ccv3WorldEntries) || ccv3WorldEntries.length === 0) {
        throw new Error(`[cloud-bundle] 世界 "${worldId}" 缺少世界书分片条目`);
      }
      const thEntries = ccv3WorldEntries.map((e) => ccv3EntryToTavernHelperEntry(e));
      const uids = thEntries.map((e) => e.uid);
      const shardObj = {
        schemaVersion: 1,
        kind: 'world',
        worldId,
        cardVersion,
        entryCount: thEntries.length,
        uids,
        entries: thEntries,
      };
      const wBuf = Buffer.from(JSON.stringify(shardObj), 'utf8');
      const wSha = sha256Lower(wBuf);
      const wShort = wSha.slice(0, 8);
      const wRel = `worldbooks/worlds/${worldId}.${wShort}.json`;
      cloudFiles.set(`v1/${wRel}`, wBuf);
      cloudManifestWbWorlds[worldId] = {
        file: wRel,
        sha256: wSha,
        shortHash: wShort,
        bytes: wBuf.length,
        entryCount: thEntries.length,
        uids,
        verifyToken: `"worldId":"${worldId}"`,
      };
      totalWbShardEntries += thEntries.length;
    }

    const extraWbWorldIds = Object.keys(wbBuilt.shards.worlds).filter((w) => !worldOrder.includes(w));
    if (extraWbWorldIds.length > 0) {
      throw new Error(`[cloud-bundle] 存在未在 worldOrder 注册的世界书分片目录: ${extraWbWorldIds.join(', ')}`);
    }
    if (totalWbShardEntries !== wbBuilt.characterBook.entries.length) {
      throw new Error(
        `[cloud-bundle] 世界书分片条目总数 (${totalWbShardEntries}) 与源世界书 (${wbBuilt.characterBook.entries.length}) 不一致`
      );
    }

    const worldbooksManifestObj = {
      stampUid: KS_CLOUD_WB_STAMP_UID,
      core: {
        file: coreWbRel,
        sha256: coreWbSha,
        shortHash: coreWbShort,
        bytes: coreWbBuf.length,
        entryCount: coreWbThEntries.length,
        uids: coreWbUids,
        verifyToken: '"kind":"core"',
      },
      worlds: cloudManifestWbWorlds,
    };

    // 确定性构建标识：仅由版本号与全部 14 份资产 SHA-256 派生，确保双构建 100% 逐字节一致
    const deterministicDigest = sha256Lower(
      Buffer.from(
        JSON.stringify({
          version: cardVersion,
          scripts: Object.fromEntries(Object.entries(scriptsOrdered).map(([k, v]) => [k, v.sha256])),
          registry: {
            core: registryManifestObj.core.sha256,
            worlds: Object.fromEntries(Object.entries(cloudManifestWorlds).map(([k, v]) => [k, v.sha256])),
          },
          worldbooks: {
            core: worldbooksManifestObj.core.sha256,
            worlds: Object.fromEntries(Object.entries(cloudManifestWbWorlds).map(([k, v]) => [k, v.sha256])),
          },
        }),
        'utf8'
      )
    ).slice(0, 12);

    const cloudManifest = {
      version: cardVersion,
      schemaVersion: 1,
      generatedAt: `v${cardVersion}+${deterministicDigest}`,
      scripts: scriptsOrdered,
      registry: registryManifestObj,
      worldbooks: worldbooksManifestObj,
    };

    const manifestBuf = Buffer.from(`${JSON.stringify(cloudManifest, null, 2)}\n`, 'utf8');
    const headersBuf = Buffer.from(buildCloudHeadersContent(), 'utf8');
    const indexBuf = Buffer.from(buildCloudIndexHtml(cloudManifest), 'utf8');

    cloudFiles.set('v1/manifest.json', manifestBuf);
    cloudFiles.set('_headers', headersBuf);
    cloudFiles.set('index.html', indexBuf);

    let totalAssetBytes = 0;
    for (const entry of Object.values(scriptsOrdered)) totalAssetBytes += entry.bytes;
    totalAssetBytes += registryManifestObj.core.bytes;
    for (const entry of Object.values(cloudManifestWorlds)) totalAssetBytes += entry.bytes;
    totalAssetBytes += worldbooksManifestObj.core.bytes;
    for (const entry of Object.values(cloudManifestWbWorlds)) totalAssetBytes += entry.bytes;

    cloudBundle = {
      manifest: cloudManifest,
      manifestBytes: manifestBuf.length,
      manifestSha256: sha256Lower(manifestBuf),
      files: cloudFiles,
      assetCount: CLOUD_SCRIPT_SPECS.length + 1 + worldOrder.length + 1 + worldOrder.length,
      totalAssetBytes,
      loaderBytesByKey,
      loaderTotalBytes: Object.values(loaderBytesByKey).reduce((a, b) => a + b, 0),
    };
  }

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
      jsonBytes: fullRegistryJsonBytes,
      compactCoreBytes: compactCoreBuf.length,
      compactWorldsBytes,
      compactTotalBytes,
      savedBytesVsFull: fullRegistryJsonBytes - compactTotalBytes,
      savedBytesVs4Copies: fullRegistryJsonBytes * 3,
      mode,
    },
    cloudBundle,
  };
}

/**
 * 从 src/ 异步组装完整角色卡对象（不写磁盘）。
 * @param {string} srcDir
 * @param {{ mode?: 'cloud' | 'offline' }} options
 */
export async function assembleCardFromSrc(srcDir = DEFAULT_PATHS.srcDir, options = {}) {
  const mode = options?.mode || 'cloud';
  if (mode !== 'cloud' && mode !== 'offline') {
    throw new Error(`assembleCardFromSrc 不支持的 mode: ${mode}（仅支持 cloud | offline）`);
  }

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

  const cardVersion = String(cardManifest.data.character_version || '').trim();
  const injectionContext = await loadInjectionContext(srcDir);
  const wbBuilt = buildWorldbookWithShards(srcDir);
  const regexScripts = buildRegexScripts(srcDir);
  const { tavernHelper, injectedScripts, registryInjection, cloudBundle } = buildTavernHelper(
    srcDir,
    injectionContext,
    { mode, cardVersion, wbBuilt }
  );

  let characterBook = wbBuilt.characterBook;
  if (mode === 'cloud') {
    const coreWbSha = cloudBundle.manifest.worldbooks.core.sha256;
    const stampEntry = createCcv3CloudStampEntry({
      cardVersion,
      coreSha256: coreWbSha,
      mountedWorlds: {},
      entryKeyOrder: wbBuilt.entryKeyOrder,
      displayIndex: wbBuilt.shards.core.length,
    });
    characterBook = assembleOrderedObject(
      {
        entries: [...wbBuilt.shards.core, stampEntry],
        name: wbBuilt.name,
        extensions: wbBuilt.extensions,
      },
      wbBuilt.bookKeyOrder,
      'character_book'
    );
  }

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
    mode,
    card,
    cloudBundle,
    stats: {
      mode,
      worldbookEntries: characterBook.entries.length,
      sourceWorldbookEntries: wbBuilt.characterBook.entries.length,
      regexScripts: regexScripts.length,
      tavernHelperScripts: tavernHelper.scripts.length,
      textFileKeys: Object.keys(loadedTextFiles),
      injectedScripts,
      registryInjection,
      cloud: cloudBundle
        ? {
            assetCount: cloudBundle.assetCount,
            totalAssetBytes: cloudBundle.totalAssetBytes,
            manifestBytes: cloudBundle.manifestBytes,
            manifestSha256: cloudBundle.manifestSha256,
            loaderBytesByKey: cloudBundle.loaderBytesByKey,
            loaderTotalBytes: cloudBundle.loaderTotalBytes,
          }
        : null,
    },
  };
}

function cleanStaleVersionArtifacts(distDir, safeName, currentVersion) {
  if (!fs.existsSync(distDir)) return [];
  const prefix = `${safeName}-v`;
  const removed = [];
  for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (!name.startsWith(prefix)) continue;
    if (!name.endsWith('.json') && !name.endsWith('.png')) continue;
    const isCurrentCloud = name === `${safeName}-v${currentVersion}.json` || name === `${safeName}-v${currentVersion}.png`;
    const isCurrentOffline = name === `${safeName}-v${currentVersion}-offline.json` || name === `${safeName}-v${currentVersion}-offline.png`;
    if (!isCurrentCloud && !isCurrentOffline) {
      fs.rmSync(path.join(distDir, name), { force: true });
      removed.push(name);
    }
  }
  return removed;
}

function stageAndVerifyCloudBundle(stagingCloudDir, cloudBundle) {
  fs.mkdirSync(stagingCloudDir, { recursive: true });
  for (const [relPath, buf] of cloudBundle.files.entries()) {
    const target = path.join(stagingCloudDir, ...relPath.split('/'));
    writeFileAtomic(target, buf);
    const readBack = fs.readFileSync(target);
    if (!readBack.equals(buf)) {
      throw new Error(`云端暂存区回读字节不一致: ${relPath}`);
    }
  }

  // 逐项核对暂存区 manifest.json 与全部 14 份哈希资产（4 脚本 + 5 注册表 + 5 世界书）
  const manifestPath = path.join(stagingCloudDir, 'v1', 'manifest.json');
  const parsedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const checkItems = [
    ...Object.values(parsedManifest.scripts),
    parsedManifest.registry.core,
    ...Object.values(parsedManifest.registry.worlds),
    parsedManifest.worldbooks.core,
    ...Object.values(parsedManifest.worldbooks.worlds),
  ];
  for (const item of checkItems) {
    const abs = path.join(stagingCloudDir, 'v1', ...item.file.split('/'));
    const buf = fs.readFileSync(abs);
    if (buf.length !== item.bytes) {
      throw new Error(`云端暂存区字节数不匹配: v1/${item.file}`);
    }
    if (sha256Lower(buf) !== item.sha256) {
      throw new Error(`云端暂存区 SHA-256 不匹配: v1/${item.file}`);
    }
  }
}

async function buildSingleMode(options = {}) {
  const cfg = { ...DEFAULT_PATHS, ...options };
  const mode = cfg.mode || 'cloud';
  if (mode !== 'cloud' && mode !== 'offline') {
    throw new Error(`buildSingleMode 不支持的 mode: ${mode}`);
  }

  const shellPngPath = cfg.coverPng;
  if (!fs.existsSync(shellPngPath)) {
    throw new Error(
      `找不到封面 PNG 图像壳: ${path.relative(ROOT_DIR, shellPngPath)}（请先运行 npm run cover 生成无版权封面）`
    );
  }

  const { card, stats, cloudBundle } = await assembleCardFromSrc(cfg.srcDir, { mode });
  const ver = String(card?.data?.character_version || '').trim();
  const safeName = String(card?.data?.name || 'KinderSurprise').replace(/[<>:"/\\|?*]/g, '_');
  const versionSuffix = ver ? `-v${ver}` : '';
  const modeSuffix = mode === 'offline' ? '-offline' : '';
  const jsonName = cfg.jsonName || `${safeName}${versionSuffix}${modeSuffix}.json`;
  const pngName = cfg.pngName || `${safeName}${versionSuffix}${modeSuffix}.png`;

  const jsonText = JSON.stringify(card);
  const jsonBuffer = Buffer.from(jsonText, 'utf8');

  const shellPngBuffer = fs.readFileSync(shellPngPath);
  const pngBuffer = embedCardIntoPng(shellPngBuffer, jsonBuffer);

  const ownTempStaging = !cfg.stagingDir;
  const effectiveStagingDir = ownTempStaging
    ? fs.mkdtempSync(path.join(os.tmpdir(), `ks-build-${mode}-`))
    : cfg.stagingDir;
  const stagingJsonPath = path.join(effectiveStagingDir, jsonName);
  const stagingPngPath = path.join(effectiveStagingDir, pngName);
  const stagingCloudDir = path.join(effectiveStagingDir, 'cloud');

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

    if (mode === 'cloud' && cloudBundle) {
      stageAndVerifyCloudBundle(stagingCloudDir, cloudBundle);
    }

    const removedStale = cfg.cleanStale !== false && !cfg.jsonName && !cfg.pngName && ver
      ? cleanStaleVersionArtifacts(cfg.distDir, safeName, ver)
      : [];

    const distJsonPath = path.join(cfg.distDir, jsonName);
    const distPngPath = path.join(cfg.distDir, pngName);
    writeFileAtomic(distJsonPath, readBackJson);
    writeFileAtomic(distPngPath, readBackPng);

    let cloudOut = null;
    if (mode === 'cloud' && cloudBundle) {
      const targetCloudDir = cfg.cloudDir || path.join(cfg.distDir, 'cloud');
      fs.rmSync(targetCloudDir, { recursive: true, force: true });
      copyDirRecursive(stagingCloudDir, targetCloudDir);
      cloudOut = {
        dir: targetCloudDir,
        manifestPath: path.join(targetCloudDir, 'v1', 'manifest.json'),
        manifestBytes: cloudBundle.manifestBytes,
        manifestSha256: cloudBundle.manifestSha256,
        assetCount: cloudBundle.assetCount,
        totalAssetBytes: cloudBundle.totalAssetBytes,
        loaderBytesByKey: cloudBundle.loaderBytesByKey,
        loaderTotalBytes: cloudBundle.loaderTotalBytes,
        manifest: cloudBundle.manifest,
      };
    }

    return {
      mode,
      version: ver,
      stats,
      removedStale,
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
      cloud: cloudOut,
    };
  } finally {
    if (ownTempStaging) {
      fs.rmSync(effectiveStagingDir, { recursive: true, force: true });
    }
  }
}

/**
 * 执行完整构建流程：支持 mode = 'cloud'（默认） | 'offline' | 'both'。
 */
export async function buildCard(options = {}) {
  const mode = options.mode || 'cloud';
  if (!VALID_BUILD_MODES.includes(mode)) {
    throw new Error(`不支持的构建模式 --mode=${mode}（可选: ${VALID_BUILD_MODES.join(' | ')}）`);
  }
  const srcDir = options.srcDir || DEFAULT_PATHS.srcDir;
  if (options.sync === true) {
    syncWorldbookManifest(srcDir);
  }
  if (mode === 'both') {
    const cloud = await buildSingleMode({ ...options, sync: false, mode: 'cloud' });
    const offline = await buildSingleMode({ ...options, sync: false, mode: 'offline' });
    return {
      mode: 'both',
      version: cloud.version,
      cloud,
      offline,
      // 保留顶层快捷引用指向主交付（cloud）
      stats: cloud.stats,
      dist: cloud.dist,
    };
  }
  return buildSingleMode({ ...options, sync: false, mode });
}

function parseBuildCliArgs(argv) {
  let mode = 'cloud';
  let sync = false;
  for (const arg of argv) {
    if (arg === '--sync') {
      sync = true;
    } else if (arg.startsWith('--mode=')) {
      mode = arg.slice('--mode='.length).trim();
    } else if (arg === '--cloud') {
      mode = 'cloud';
    } else if (arg === '--offline') {
      mode = 'offline';
    } else if (arg === '--both') {
      mode = 'both';
    } else {
      throw new Error(`未知参数: ${arg}（支持 --mode=cloud|offline|both, --sync）`);
    }
  }
  if (!VALID_BUILD_MODES.includes(mode)) {
    throw new Error(`无效 --mode=${mode}（仅支持 cloud | offline | both）`);
  }
  return { mode, sync };
}

function printSingleBuildReport(result) {
  const label = result.mode === 'cloud' ? '云端轻卡（cloud）' : '离线备份卡（offline）';
  console.log(`[build] KinderSurprise ${label} 构建成功并已通过暂存区回读自检：`);
  console.log(`  - 角色卡版本: v${result.version}`);
  console.log(`  - 世界书条目: ${result.stats.worldbookEntries}`);
  console.log(`  - 正则脚本:   ${result.stats.regexScripts}`);
  console.log(`  - 助手脚本:   ${result.stats.tavernHelperScripts}（处理: ${result.stats.injectedScripts.join(', ') || '无'}）`);
  if (result.removedStale && result.removedStale.length > 0) {
    console.log(`  - 清理旧产物: ${result.removedStale.join(', ')}`);
  }
  if (result.stats.registryInjection) {
    const reg = result.stats.registryInjection;
    console.log(
      `  - 注册表去重: ${reg.ownerScript}（全量 ${reg.jsonBytes.toLocaleString('en-US')} B -> 精简 ${reg.compactTotalBytes.toLocaleString('en-US')} B，净省 ${reg.savedBytesVsFull.toLocaleString('en-US')} B）`
    );
  }
  if (result.cloud) {
    console.log(
      `  - 云端壳合计: ${result.cloud.loaderTotalBytes.toLocaleString('en-US')} B（${Object.entries(result.cloud.loaderBytesByKey).map(([k, v]) => `${k}=${v}B`).join(', ')}）`
    );
    console.log(
      `  - 云端产物包: dist/cloud/（${result.cloud.assetCount} 项资产 ${result.cloud.totalAssetBytes.toLocaleString('en-US')} B, manifest SHA-256: ${result.cloud.manifestSha256}, id: ${result.cloud.manifest.generatedAt}）`
    );
  }
  console.log(`  - 输出 JSON:  dist/${result.dist.jsonName} (${result.dist.jsonBytes.toLocaleString('en-US')} bytes, SHA-256: ${result.dist.jsonSha256})`);
  console.log(`  - 输出 PNG:   dist/${result.dist.pngName} (${result.dist.pngBytes.toLocaleString('en-US')} bytes, chunks: ${result.dist.pngChunkCount}, SHA-256: ${result.dist.pngSha256})`);
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  try {
    const { mode, sync } = parseBuildCliArgs(process.argv.slice(2));
    const result = await buildCard({ mode, sync });
    if (result.mode === 'both') {
      printSingleBuildReport(result.cloud);
      printSingleBuildReport(result.offline);
    } else {
      printSingleBuildReport(result);
    }
  } catch (err) {
    console.error(`[build] 构建失败: ${err.message}`);
    process.exit(1);
  }
}
