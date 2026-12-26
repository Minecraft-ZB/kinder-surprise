/**
 * KinderSurprise 云端静态产物发布与多 CDN 探活脚本（纯 Node.js ESM，零第三方依赖）。
 *
 * 功能：
 * 1. 严格校验 dist/cloud/v1/manifest.json 与全部脚本/注册表分片 SHA-256、字节数、verifyToken 及无孤立残余文件
 * 2. 使用 OS 临时目录创建独立 git worktree（支持首次孤儿分支）将 dist/cloud/ 干净同步至 cloud-dist 分支，
 *    绝对不触碰或弄脏 main 分支工作树（支持 --dry-run 与 --no-push）
 * 3. 推送后自动探测 fastly / gcore / cdn jsDelivr（及可选自定义域 ks.ghuaoi.cc.cd）全量文件 HTTP 200 + SHA-256 一致
 *
 * 用法：
 *   node tools/publish-cloud.mjs [--dry-run] [--no-push] [--no-probe] [--probe-only]
 *                                [--branch=cloud-dist] [--remote=origin]
 *                                [--cloud-dir=dist/cloud] [--require-custom-domain]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DEFAULT_CLOUD_DIR = path.join(ROOT_DIR, 'dist', 'cloud');
export const DEFAULT_BRANCH = 'cloud-dist';
export const DEFAULT_REMOTE = 'origin';
export const DEFAULT_REPO_SLUG = 'Minecraft-ZB/kinder-surprise';
export const DEFAULT_CUSTOM_DOMAIN = 'https://ks.ghuaoi.cc.cd';

const REQUIRED_SCRIPT_KEYS = Object.freeze(['opening', 'console', 'zod', 'phone']);

const HYGIENE_FORBIDDEN_RULES = Object.freeze([
  { label: '本地用户路径 (C:\\Users\\...)', pattern: /[A-Za-z]:\\Users\\/i },
  { label: '本地用户路径 (C:/Users/...)', pattern: /[A-Za-z]:\/Users\//i },
  { label: '本地工程路径 (G:\\AntiGravity\\...)', pattern: /G:\\AntiGravity\\/i },
  { label: '本地工程路径 (G:/AntiGravity/...)', pattern: /G:\/AntiGravity\//i },
  { label: 'GitHub PAT 密钥', pattern: /\bgh[po]_[A-Za-z0-9_]{6,}/ },
  { label: 'API Secret Key (sk-)', pattern: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}/ },
  { label: 'Google API Key (AIza)', pattern: /\bAIza[0-9A-Za-z_-]{6,}/ },
]);

export function sha256Hex(bufferOrString) {
  const buf = Buffer.isBuffer(bufferOrString)
    ? bufferOrString
    : Buffer.from(String(bufferOrString), 'utf8');
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function normalizePosixRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function assertSafeRelPath(relPath, label) {
  if (typeof relPath !== 'string' || !relPath.length) {
    throw new Error(`[${label}] 相对路径不能为空`);
  }
  if (relPath.includes('\0') || relPath.includes('\\') || path.isAbsolute(relPath)) {
    throw new Error(`[${label}] 非法相对路径: ${relPath}`);
  }
  const parts = relPath.split('/');
  if (parts.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    throw new Error(`[${label}] 检测到路径穿越或空段: ${relPath}`);
  }
}

function listFilesRecursive(dirPath, baseDir = dirPath, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const abs = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      listFilesRecursive(abs, baseDir, out);
    } else if (entry.isFile()) {
      out.push(normalizePosixRel(path.relative(baseDir, abs)));
    }
  }
  return out;
}

/**
 * 从 manifest.json 提取并规范化全部声明资产条目（4 脚本 + 5 注册表分片 + 5 世界书分片 = 14 项）。
 */
export function collectManifestEntries(manifest) {
  if (!isPlainObject(manifest)) {
    throw new Error('manifest.json 必须为 JSON 对象');
  }
  if (manifest.schemaVersion !== 1) {
    throw new Error(`manifest.json schemaVersion 必须为 1，实际为 ${manifest.schemaVersion}`);
  }
  if (typeof manifest.version !== 'string' || !manifest.version.trim()) {
    throw new Error('manifest.json 缺少非空字符串 version');
  }
  if (!isPlainObject(manifest.scripts)) {
    throw new Error('manifest.json 缺少对象字段 scripts');
  }
  if (!isPlainObject(manifest.registry) || !isPlainObject(manifest.registry.core) || !isPlainObject(manifest.registry.worlds)) {
    throw new Error('manifest.json 缺少 registry.core 或 registry.worlds');
  }
  if (!isPlainObject(manifest.worldbooks) || !isPlainObject(manifest.worldbooks.core) || !isPlainObject(manifest.worldbooks.worlds)) {
    throw new Error('manifest.json 缺少 worldbooks.core 或 worldbooks.worlds');
  }
  if (manifest.worldbooks.stampUid !== 16) {
    throw new Error(`manifest.json worldbooks.stampUid 必须为 16，实际为 ${manifest.worldbooks.stampUid}`);
  }

  const entries = [];
  const pushEntry = (kind, key, raw, { requireWorldbookMeta = false } = {}) => {
    const label = `${kind}.${key}`;
    if (!isPlainObject(raw)) {
      throw new Error(`[${label}] 清单条目必须为对象`);
    }
    assertSafeRelPath(raw.file, label);
    const sha256 = String(raw.sha256 || '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(sha256)) {
      throw new Error(`[${label}] sha256 格式无效: ${raw.sha256}`);
    }
    const shortHash = String(raw.shortHash || '').trim().toLowerCase();
    if (shortHash !== sha256.slice(0, 8)) {
      throw new Error(`[${label}] shortHash (${shortHash}) 与 sha256 前 8 位 (${sha256.slice(0, 8)}) 不一致`);
    }
    if (typeof raw.bytes !== 'number' || !Number.isInteger(raw.bytes) || raw.bytes <= 0) {
      throw new Error(`[${label}] bytes 必须为正整数: ${raw.bytes}`);
    }
    const verifyToken = typeof raw.verifyToken === 'string' ? raw.verifyToken : '';
    let entryCount = null;
    let uids = null;
    if (requireWorldbookMeta) {
      if (typeof raw.entryCount !== 'number' || !Number.isInteger(raw.entryCount) || raw.entryCount <= 0) {
        throw new Error(`[${label}] entryCount 必须为正整数: ${raw.entryCount}`);
      }
      if (!Array.isArray(raw.uids) || raw.uids.length !== raw.entryCount) {
        throw new Error(`[${label}] uids 数组长度 (${raw.uids?.length}) 必须等于 entryCount (${raw.entryCount})`);
      }
      entryCount = raw.entryCount;
      uids = raw.uids;
    }
    entries.push({
      kind,
      key,
      file: raw.file,
      sha256,
      shortHash,
      bytes: raw.bytes,
      verifyToken,
      ...(requireWorldbookMeta ? { entryCount, uids } : {}),
    });
  };

  for (const key of REQUIRED_SCRIPT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(manifest.scripts, key)) {
      throw new Error(`manifest.json scripts 缺少必填脚本键: ${key}`);
    }
    pushEntry('scripts', key, manifest.scripts[key]);
  }
  for (const extraKey of Object.keys(manifest.scripts)) {
    if (!REQUIRED_SCRIPT_KEYS.includes(extraKey)) {
      pushEntry('scripts', extraKey, manifest.scripts[extraKey]);
    }
  }

  pushEntry('registry', 'core', manifest.registry.core);

  const worldKeys = Object.keys(manifest.registry.worlds);
  if (worldKeys.length === 0) {
    throw new Error('manifest.json registry.worlds 不能为空');
  }
  for (const wid of worldKeys) {
    pushEntry('registry.worlds', wid, manifest.registry.worlds[wid]);
  }

  pushEntry('worldbooks', 'core', manifest.worldbooks.core, { requireWorldbookMeta: true });

  const wbWorldKeys = Object.keys(manifest.worldbooks.worlds);
  if (wbWorldKeys.length === 0) {
    throw new Error('manifest.json worldbooks.worlds 不能为空');
  }
  for (const wid of wbWorldKeys) {
    pushEntry('worldbooks.worlds', wid, manifest.worldbooks.worlds[wid], { requireWorldbookMeta: true });
  }

  return entries;
}

/**
 * 严格校验本地 dist/cloud/ 目录：manifest 完整性、全量 SHA-256/字节/verifyToken、零孤立残余文件与卫生扫描。
 */
export function verifyLocalCloudDir(cloudDir = DEFAULT_CLOUD_DIR) {
  const absCloudDir = path.resolve(cloudDir);
  if (!fs.existsSync(absCloudDir) || !fs.statSync(absCloudDir).isDirectory()) {
    throw new Error(`找不到云端构建输出目录: ${absCloudDir}（请先运行 npm run build:cloud）`);
  }

  const v1Dir = path.join(absCloudDir, 'v1');
  const manifestPath = path.join(v1Dir, 'manifest.json');
  const headersPath = path.join(absCloudDir, '_headers');
  const indexPath = path.join(absCloudDir, 'index.html');

  for (const [label, filePath] of [
    ['v1/manifest.json', manifestPath],
    ['_headers', headersPath],
    ['index.html', indexPath],
  ]) {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      throw new Error(`云端发布目录缺少必填文件: ${label}`);
    }
  }

  const manifestBuf = fs.readFileSync(manifestPath);
  const manifestText = manifestBuf.toString('utf8');
  let manifest;
  try {
    manifest = JSON.parse(manifestText);
  } catch (err) {
    throw new Error(`v1/manifest.json 解析失败: ${err.message}`);
  }

  const entries = collectManifestEntries(manifest);
  const expectedV1Files = new Set(['manifest.json']);
  let totalAssetBytes = 0;

  for (const entry of entries) {
    const absAsset = path.resolve(v1Dir, entry.file);
    const relCheck = normalizePosixRel(path.relative(v1Dir, absAsset));
    if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
      throw new Error(`资产路径逃逸 v1 目录: ${entry.file}`);
    }
    if (!fs.existsSync(absAsset) || !fs.statSync(absAsset).isFile()) {
      throw new Error(`manifest 声明的文件不存在: v1/${entry.file}`);
    }
    const buf = fs.readFileSync(absAsset);
    if (buf.length !== entry.bytes) {
      throw new Error(`字节数不匹配 v1/${entry.file}: manifest=${entry.bytes}, actual=${buf.length}`);
    }
    const actualSha = sha256Hex(buf);
    if (actualSha !== entry.sha256) {
      throw new Error(`SHA-256 不匹配 v1/${entry.file}: manifest=${entry.sha256}, actual=${actualSha}`);
    }
    const text = buf.toString('utf8');
    if (entry.verifyToken && !text.includes(entry.verifyToken)) {
      throw new Error(`verifyToken "${entry.verifyToken}" 未出现在 v1/${entry.file}`);
    }
    if (entry.kind.startsWith('registry')) {
      try {
        JSON.parse(text);
      } catch (err) {
        throw new Error(`注册表分片 JSON 无效 v1/${entry.file}: ${err.message}`);
      }
    }
    if (entry.kind.startsWith('worldbooks')) {
      let wbShard;
      try {
        wbShard = JSON.parse(text);
      } catch (err) {
        throw new Error(`世界书分片 JSON 无效 v1/${entry.file}: ${err.message}`);
      }
      if (!isPlainObject(wbShard) || wbShard.schemaVersion !== 1 || !Array.isArray(wbShard.entries)) {
        throw new Error(`世界书分片结构无效 v1/${entry.file}`);
      }
      if (wbShard.entryCount !== wbShard.entries.length || wbShard.entryCount !== entry.entryCount) {
        throw new Error(
          `世界书分片 entryCount 不匹配 v1/${entry.file}: manifest=${entry.entryCount}, shard=${wbShard.entryCount}, entries=${wbShard.entries.length}`
        );
      }
      if (!Array.isArray(wbShard.uids) || wbShard.uids.length !== wbShard.entryCount) {
        throw new Error(`世界书分片 uids 长度不匹配 v1/${entry.file}`);
      }
      for (let ui = 0; ui < entry.uids.length; ui++) {
        if (wbShard.uids[ui] !== entry.uids[ui] || wbShard.entries[ui]?.uid !== entry.uids[ui]) {
          throw new Error(`世界书分片 uids 顺序/值不匹配 v1/${entry.file} @ index=${ui}`);
        }
      }
      if (entry.kind === 'worldbooks' && (wbShard.kind !== 'core' || wbShard.worldId !== null)) {
        throw new Error(`核心世界书分片 kind/worldId 无效 v1/${entry.file}`);
      }
      if (entry.kind === 'worldbooks.worlds' && (wbShard.kind !== 'world' || wbShard.worldId !== entry.key)) {
        throw new Error(`世界分片 kind/worldId 不匹配 v1/${entry.file}: expected=${entry.key}, actual=${wbShard.worldId}`);
      }
    }
    expectedV1Files.add(relCheck);
    totalAssetBytes += buf.length;
  }

  // 检查 v1/ 下不得存在未被 manifest 引用的旧哈希孤立文件
  const actualV1Files = listFilesRecursive(v1Dir);
  const orphanFiles = actualV1Files.filter((f) => !expectedV1Files.has(f));
  if (orphanFiles.length > 0) {
    throw new Error(`检测到未在 manifest.json 声明的孤立残余文件 (${orphanFiles.length}): ${orphanFiles.join(', ')}`);
  }

  // 安全与卫生检查：禁止密钥/本机绝对路径；且 _headers / index.html / manifest.json / 脚本壳禁触 91qubaobao.com
  const allCloudFiles = listFilesRecursive(absCloudDir);
  for (const rel of allCloudFiles) {
    const text = fs.readFileSync(path.join(absCloudDir, rel), 'utf8');
    for (const rule of HYGIENE_FORBIDDEN_RULES) {
      if (rule.pattern.test(text)) {
        throw new Error(`[卫生门禁] dist/cloud/${rel} 命中禁止模式: ${rule.label}`);
      }
    }
    if (rel === '_headers' || rel === 'index.html' || rel === 'v1/manifest.json' || rel.startsWith('v1/worldbooks/')) {
      if (/91qubaobao\.com/i.test(text)) {
        throw new Error(`[域名红线] dist/cloud/${rel} 严禁引用 91qubaobao.com`);
      }
    }
  }

  return {
    ok: true,
    cloudDir: absCloudDir,
    version: manifest.version,
    manifest,
    manifestBytes: manifestBuf.length,
    manifestSha256: sha256Hex(manifestBuf),
    entries,
    allFiles: allCloudFiles,
    totalAssetBytes,
  };
}

function runGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function gitRefExists(refName, cwd) {
  try {
    execFileSync('git', ['show-ref', '--verify', '--quiet', refName], {
      cwd,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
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

function cleanWorktreeExceptGit(wtDir) {
  const entries = fs.readdirSync(wtDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.git') continue;
    fs.rmSync(path.join(wtDir, entry.name), { recursive: true, force: true });
  }
}

/**
 * 借助 OS 临时目录 git worktree 将 dist/cloud/ 干净同步至指定静态产物分支（默认 cloud-dist），
 * 绝不修改或弄脏主工作树（main）。
 */
export function syncCloudDirToBranch(options = {}) {
  const rootDir = path.resolve(options.rootDir || ROOT_DIR);
  const cloudDir = path.resolve(options.cloudDir || DEFAULT_CLOUD_DIR);
  const branch = String(options.branch || DEFAULT_BRANCH).trim();
  const remote = String(options.remote || DEFAULT_REMOTE).trim();
  const dryRun = Boolean(options.dryRun);
  const noPush = Boolean(options.noPush);

  if (!/^[A-Za-z0-9._/-]+$/.test(branch) || branch === 'main' || branch === 'master') {
    throw new Error(`非法或受保护的目标分支名: ${branch}（严禁将云端静态产物直接发布到 main/master）`);
  }

  const verified = verifyLocalCloudDir(cloudDir);
  const commitMessage =
    options.commitMessage ||
    `chore(cloud-dist): publish v${verified.version} (${verified.manifestSha256.slice(0, 8)})`;

  if (dryRun) {
    return {
      dryRun: true,
      pushed: false,
      committed: false,
      branch,
      remote,
      commitSha: null,
      verified,
    };
  }

  // 尝试同步远端分支引用（首次发布分支不存在时静默忽略）
  try {
    runGit(['fetch', remote, `${branch}:refs/remotes/${remote}/${branch}`], rootDir);
  } catch {
    // 远端尚无该分支时属于正常首次发布
  }

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-cloud-wt-'));
  const wtDir = path.join(tempRoot, 'worktree');
  let worktreeAdded = false;

  try {
    const hasLocalBranch = gitRefExists(`refs/heads/${branch}`, rootDir);
    const hasRemoteBranch = gitRefExists(`refs/remotes/${remote}/${branch}`, rootDir);

    if (hasLocalBranch) {
      runGit(['worktree', 'add', '--force', wtDir, branch], rootDir);
      worktreeAdded = true;
      if (hasRemoteBranch) {
        const localSha = runGit(['rev-parse', `refs/heads/${branch}`], rootDir);
        const remoteSha = runGit(['rev-parse', `refs/remotes/${remote}/${branch}`], rootDir);
        if (localSha !== remoteSha) {
          // 若本地分支落后于远端则快进对齐，避免 non-fast-forward
          try {
            runGit(['merge', '--ff-only', `refs/remotes/${remote}/${branch}`], wtDir);
          } catch {
            // 若历史已分叉，保留本地并继续（由后续 push 校验）
          }
        }
      }
    } else if (hasRemoteBranch) {
      runGit(['worktree', 'add', '--force', '-B', branch, wtDir, `refs/remotes/${remote}/${branch}`], rootDir);
      worktreeAdded = true;
    } else {
      runGit(['worktree', 'add', '--orphan', '-b', branch, wtDir], rootDir);
      worktreeAdded = true;
    }

    cleanWorktreeExceptGit(wtDir);
    copyDirRecursive(cloudDir, wtDir);

    runGit(['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', 'add', '-A'], wtDir);
    const statusOut = runGit(['status', '--porcelain'], wtDir);
    let committed = false;
    if (statusOut.length > 0) {
      runGit(['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', 'commit', '-m', commitMessage], wtDir);
      committed = true;
    }

    const commitSha = runGit(['rev-parse', 'HEAD'], wtDir);
    let pushed = false;
    if (!noPush) {
      runGit(['push', remote, `${branch}:${branch}`], wtDir);
      pushed = true;
    }

    return {
      dryRun: false,
      pushed,
      committed,
      branch,
      remote,
      commitSha,
      verified,
    };
  } finally {
    if (worktreeAdded) {
      try {
        runGit(['worktree', 'remove', '--force', wtDir], rootDir);
      } catch {
        // ignore cleanup error and prune below
      }
    }
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
    try {
      runGit(['worktree', 'prune'], rootDir);
    } catch {
      // ignore
    }
  }
}

export function buildDefaultProbeBases(options = {}) {
  const repoSlug = options.repoSlug || DEFAULT_REPO_SLUG;
  const branch = options.branch || DEFAULT_BRANCH;
  const customDomain = (options.customDomain || DEFAULT_CUSTOM_DOMAIN).replace(/\/+$/, '');
  return {
    required: [
      `https://fastly.jsdelivr.net/gh/${repoSlug}@${branch}`,
      `https://gcore.jsdelivr.net/gh/${repoSlug}@${branch}`,
      `https://cdn.jsdelivr.net/gh/${repoSlug}@${branch}`,
    ],
    optional: customDomain ? [customDomain] : [],
  };
}

async function fetchBufferWithRetry(url, { timeoutMs = 15000, retries = 3, retryDelayMs = 2000, expectedSha = '' } = {}) {
  let lastErr = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const sha256 = sha256Hex(buf);
      if (expectedSha && sha256 !== expectedSha.toLowerCase()) {
        throw new Error(`SHA-256 尚未同步 (${sha256.slice(0, 8)} !== ${expectedSha.slice(0, 8)})`);
      }
      return { status: res.status, bytes: buf.length, sha256, attempts: attempt };
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('未知网络错误');
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  };
  const workers = Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, () => run());
  await Promise.all(workers);
  return results;
}

async function probeSingleBase(base, verified, probeOpts) {
  const cleanBase = base.replace(/\/+$/, '');
  const manifestUrl = `${cleanBase}/v1/manifest.json`;
  const summary = {
    base: cleanBase,
    ok: false,
    manifestOk: false,
    manifestError: '',
    assetsOk: 0,
    assetsTotal: verified.entries.length,
    failures: [],
  };

  try {
    await fetchBufferWithRetry(manifestUrl, {
      ...probeOpts,
      expectedSha: verified.manifestSha256,
    });
    summary.manifestOk = true;
  } catch (err) {
    summary.manifestError = err.message;
    summary.failures.push(`v1/manifest.json: ${err.message}`);
    return summary;
  }

  const assetResults = await mapWithConcurrency(verified.entries, 6, async (entry) => {
    const assetUrl = `${cleanBase}/v1/${entry.file}`;
    try {
      const res = await fetchBufferWithRetry(assetUrl, {
        ...probeOpts,
        expectedSha: entry.sha256,
      });
      if (res.bytes !== entry.bytes) {
        return { ok: false, file: entry.file, error: `bytes=${res.bytes} !== ${entry.bytes}` };
      }
      return { ok: true, file: entry.file };
    } catch (err) {
      return { ok: false, file: entry.file, error: err.message };
    }
  });

  for (const r of assetResults) {
    if (r.ok) summary.assetsOk++;
    else summary.failures.push(`v1/${r.file}: ${r.error}`);
  }
  summary.ok = summary.manifestOk && summary.assetsOk === summary.assetsTotal;
  return summary;
}

/**
 * 探测远端多源 CDN（fastly/gcore/cdn jsDelivr + 可选 ks.ghuaoi.cc.cd）的 HTTP 200 与 SHA-256 逐字节一致。
 */
export async function probeRemoteBases(verified, options = {}) {
  const defaults = buildDefaultProbeBases(options);
  const requiredBases = Array.isArray(options.requiredBases) ? options.requiredBases : defaults.required;
  const optionalBases = Array.isArray(options.optionalBases) ? options.optionalBases : defaults.optional;
  const requireCustomDomain = Boolean(options.requireCustomDomain);
  const probeOpts = {
    timeoutMs: Number(options.timeoutMs) || 15000,
    retries: Number(options.retries) || 3,
    retryDelayMs: Number(options.retryDelayMs) || 2000,
  };

  const requiredResults = await Promise.all(
    requiredBases.map((base) => probeSingleBase(base, verified, probeOpts))
  );
  const optionalResults = await Promise.all(
    optionalBases.map((base) => probeSingleBase(base, verified, { ...probeOpts, retries: requireCustomDomain ? probeOpts.retries : 1 }))
  );

  const requiredAllOk = requiredResults.every((r) => r.ok);
  const optionalAllOk = optionalResults.every((r) => r.ok);
  const ok = requiredAllOk && (!requireCustomDomain || optionalAllOk);

  return { ok, requiredResults, optionalResults };
}

function parseCliArgs(argv) {
  const opts = {
    cloudDir: DEFAULT_CLOUD_DIR,
    branch: DEFAULT_BRANCH,
    remote: DEFAULT_REMOTE,
    customDomain: DEFAULT_CUSTOM_DOMAIN,
    dryRun: false,
    noPush: false,
    noProbe: false,
    probeOnly: false,
    requireCustomDomain: false,
    timeoutMs: 15000,
    retries: 3,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--no-push') opts.noPush = true;
    else if (arg === '--no-probe') opts.noProbe = true;
    else if (arg === '--probe-only') opts.probeOnly = true;
    else if (arg === '--require-custom-domain') opts.requireCustomDomain = true;
    else if (arg.startsWith('--cloud-dir=')) opts.cloudDir = path.resolve(ROOT_DIR, arg.slice('--cloud-dir='.length));
    else if (arg.startsWith('--branch=')) opts.branch = arg.slice('--branch='.length);
    else if (arg.startsWith('--remote=')) opts.remote = arg.slice('--remote='.length);
    else if (arg.startsWith('--custom-domain=')) opts.customDomain = arg.slice('--custom-domain='.length);
    else if (arg.startsWith('--timeout=')) opts.timeoutMs = Number(arg.slice('--timeout='.length)) || 15000;
    else if (arg.startsWith('--retries=')) opts.retries = Number(arg.slice('--retries='.length)) || 3;
    else {
      throw new Error(`未知参数: ${arg}`);
    }
  }
  return opts;
}

function printProbeSummary(probeRes) {
  console.log('[publish-cloud] 远端多节点探活汇总：');
  for (const r of probeRes.requiredResults) {
    const status = r.ok ? 'PASS' : 'FAIL';
    console.log(`  - [必填] ${r.base} | manifest=${r.manifestOk ? 'OK' : 'FAIL'} | assets=${r.assetsOk}/${r.assetsTotal} | ${status}`);
    for (const f of r.failures.slice(0, 5)) console.log(`      ! ${f}`);
  }
  for (const r of probeRes.optionalResults) {
    const status = r.ok ? 'PASS' : 'WARN(未绑定或未生效)';
    console.log(`  - [可选] ${r.base} | manifest=${r.manifestOk ? 'OK' : 'WARN'} | assets=${r.assetsOk}/${r.assetsTotal} | ${status}`);
    for (const f of r.failures.slice(0, 3)) console.log(`      ~ ${f}`);
  }
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.probeOnly) {
      const verified = verifyLocalCloudDir(opts.cloudDir);
      console.log(`[publish-cloud] 本地校验通过: v${verified.version} (${verified.entries.length} 项资产, manifest SHA-256: ${verified.manifestSha256})`);
      const probeRes = await probeRemoteBases(verified, opts);
      printProbeSummary(probeRes);
      if (!probeRes.ok) process.exit(1);
    } else {
      const syncRes = syncCloudDirToBranch(opts);
      const v = syncRes.verified;
      console.log(`[publish-cloud] 本地 dist/cloud 校验通过: v${v.version} (${v.entries.length} 项资产, 总计 ${v.totalAssetBytes.toLocaleString('en-US')} bytes, manifest SHA-256: ${v.manifestSha256})`);
      if (syncRes.dryRun) {
        console.log(`[publish-cloud] --dry-run 模式：未写入 git 分支 ${syncRes.branch}，未推送至 ${syncRes.remote}（共 ${v.allFiles.length} 个待同步文件）。`);
      } else {
        console.log(
          `[publish-cloud] 分支同步完成: branch=${syncRes.branch} | commit=${syncRes.commitSha} | committed=${syncRes.committed} | pushed=${syncRes.pushed}（main 工作树零污染）`
        );
        if (syncRes.pushed && !opts.noProbe) {
          const probeRes = await probeRemoteBases(v, opts);
          printProbeSummary(probeRes);
          if (!probeRes.ok) {
            console.error('[publish-cloud] 必填远端 CDN 节点探活未全部通过！');
            process.exit(1);
          }
        }
      }
    }
  } catch (err) {
    console.error(`[publish-cloud] 执行失败: ${err.message}`);
    process.exit(1);
  }
}
