/**
 * KinderSurprise（健达奇趣蛋）无损往返与确定性构建校验工具（纯 Node.js ESM，零第三方依赖）。
 * 验证：
 * 1. 只读蓝本快照 `blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png` 完整性
 *    （本地存在时强制校验大小 17,407,133 字节与 SHA-256；fresh git clone 缺失时温和告警不报错）；
 * 2. 执行 Build #1（`buildCard()`）并独立读取解码 `dist/KinderSurprise-v<ver>.json` 与 `.png`；
 * 3. 验证 PNG 全部 chunk CRC32、空 IEND 结尾、`src/card/cover.png` 图像壳逐字节无损保留；
 * 4. 逐字段深度对比（含键序、精确类型与字符串字节）+ 字节级一致性：
 *    (1) dist JSON vs PNG chara
 *    (2) dist JSON vs PNG ccv3
 *    (3) PNG chara vs PNG ccv3
 * 5. 执行独立 Build #2 到 OS 临时目录，校验两次构建的 JSON 与 PNG SHA-256 100% 字节一致（确定性构建证明），随后自动清理临时目录。
 * 任何失败均以非零退出码终止。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildCard, DEFAULT_PATHS, ROOT_DIR } from './build.mjs';
import { decodeCardPayloads, parsePng } from './png-codec.mjs';

const __filename = fileURLToPath(import.meta.url);

export const EXPECTED_BLUEPRINT = {
  relPath: 'blueprint-snapshot/XenobladeWorld-v0.23.2-blueprint.png',
  bytes: 17407133,
  sha256: '56B83A8B750FBF6493E8313722B01B07A03308D528F0C886B74D2D82EFF46D35',
};

const MAX_DIFFS_PER_PAIR = 50;

function sha256Upper(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function typeOfValue(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

function formatKeyPath(basePath, key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)
    ? `${basePath}.${key}`
    : `${basePath}[${JSON.stringify(key)}]`;
}

function describeStringDiff(actual, expected) {
  const minLen = Math.min(actual.length, expected.length);
  let firstDiff = -1;
  for (let i = 0; i < minLen; i++) {
    if (actual.charCodeAt(i) !== expected.charCodeAt(i)) {
      firstDiff = i;
      break;
    }
  }
  if (firstDiff === -1) {
    firstDiff = minLen;
  }
  const start = Math.max(0, firstDiff - 20);
  const actualSnippet = JSON.stringify(actual.slice(start, firstDiff + 40));
  const expectedSnippet = JSON.stringify(expected.slice(start, firstDiff + 40));
  return `字符串不匹配（actualLen=${actual.length}, expectedLen=${expected.length}, firstDiffOffset=${firstDiff}, actual=${actualSnippet}, expected=${expectedSnippet}）`;
}

/**
 * 深度逐字段比对（含类型、数组长度、对象键完整性与键序、精确字符串字节/换行符）。
 */
export function deepDiff(actual, expected, currentPath = '$', state = { total: 0, diffs: [] }) {
  const record = (kind, detail) => {
    state.total++;
    if (state.diffs.length < MAX_DIFFS_PER_PAIR) {
      state.diffs.push({ path: currentPath, kind, detail });
    }
  };

  const tA = typeOfValue(actual);
  const tE = typeOfValue(expected);
  if (tA !== tE) {
    record(
      'type',
      `类型不匹配：actual=${tA}(${JSON.stringify(actual)?.slice(0, 60)}), expected=${tE}(${JSON.stringify(expected)?.slice(0, 60)})`
    );
    return state;
  }

  if (tA === 'string') {
    if (actual !== expected) {
      record('string', describeStringDiff(actual, expected));
    }
    return state;
  }

  if (tA !== 'object' && tA !== 'array') {
    if (!Object.is(actual, expected)) {
      record('primitive', `值不匹配：actual=${String(actual)}, expected=${String(expected)}`);
    }
    return state;
  }

  if (tA === 'array') {
    if (actual.length !== expected.length) {
      record('array-length', `数组长度不匹配：actual=${actual.length}, expected=${expected.length}`);
    }
    const len = Math.min(actual.length, expected.length);
    for (let i = 0; i < len; i++) {
      deepDiff(actual[i], expected[i], `${currentPath}[${i}]`, state);
    }
    return state;
  }

  const actualKeys = Object.keys(actual);
  const expectedKeys = Object.keys(expected);
  const actualKeySet = new Set(actualKeys);
  const expectedKeySet = new Set(expectedKeys);

  for (const key of expectedKeys) {
    if (!actualKeySet.has(key)) {
      state.total++;
      if (state.diffs.length < MAX_DIFFS_PER_PAIR) {
        state.diffs.push({
          path: formatKeyPath(currentPath, key),
          kind: 'missing-key',
          detail: `缺少预期键 "${key}"`,
        });
      }
    }
  }

  for (const key of actualKeys) {
    if (!expectedKeySet.has(key)) {
      state.total++;
      if (state.diffs.length < MAX_DIFFS_PER_PAIR) {
        state.diffs.push({
          path: formatKeyPath(currentPath, key),
          kind: 'extra-key',
          detail: `出现多余键 "${key}"`,
        });
      }
    }
  }

  if (actualKeys.length === expectedKeys.length && expectedKeys.every((k) => actualKeySet.has(k))) {
    let orderMismatch = false;
    for (let i = 0; i < expectedKeys.length; i++) {
      if (actualKeys[i] !== expectedKeys[i]) {
        orderMismatch = true;
        break;
      }
    }
    if (orderMismatch) {
      record('key-order', `对象键顺序不匹配：actual=[${actualKeys.join(', ')}], expected=[${expectedKeys.join(', ')}]`);
    }
  }

  for (const key of expectedKeys) {
    if (actualKeySet.has(key)) {
      deepDiff(actual[key], expected[key], formatKeyPath(currentPath, key), state);
    }
  }

  return state;
}

function compareShellChunks(rebuiltParsed, coverParsed) {
  const filterShell = (chunks) =>
    chunks.filter((c) => !(c.type === 'tEXt' && (c.textKeyword === 'chara' || c.textKeyword === 'ccv3')));

  const rebuiltShell = filterShell(rebuiltParsed.chunks);
  const coverShell = filterShell(coverParsed.chunks);
  if (rebuiltShell.length !== coverShell.length) {
    return {
      ok: false,
      detail: `图像壳 chunk 数量不一致：rebuilt=${rebuiltShell.length}, cover=${coverShell.length}`,
      shellChunkCount: rebuiltShell.length,
    };
  }
  for (let i = 0; i < coverShell.length; i++) {
    if (!rebuiltShell[i].rawChunk.equals(coverShell[i].rawChunk)) {
      return {
        ok: false,
        detail: `图像壳第 ${i} 个 chunk (${rebuiltShell[i].type} vs ${coverShell[i].type}) 字节不一致`,
        shellChunkCount: rebuiltShell.length,
      };
    }
  }
  return {
    ok: true,
    detail: `全部 ${rebuiltShell.length} 个非 chara/ccv3 图像壳 chunk 与 src/card/cover.png 逐字节一致`,
    shellChunkCount: rebuiltShell.length,
  };
}

function verifyPair(label, actualObj, expectedObj, actualBuf, expectedBuf) {
  const diffState = deepDiff(actualObj, expectedObj, '$');
  const bytesEqual = actualBuf.equals(expectedBuf);
  const actualSha256 = sha256Upper(actualBuf);
  const expectedSha256 = sha256Upper(expectedBuf);
  return {
    label,
    diffCount: diffState.total,
    diffs: diffState.diffs,
    bytesEqual,
    actualBytes: actualBuf.length,
    expectedBytes: expectedBuf.length,
    actualSha256,
    expectedSha256,
    ok: diffState.total === 0 && bytesEqual,
  };
}

function inspectCardInventory(card) {
  const wbEntries = card?.data?.character_book?.entries ?? [];
  const regexScripts = card?.data?.extensions?.regex_scripts ?? [];
  const thScripts = card?.data?.extensions?.tavern_helper?.scripts ?? [];
  return {
    name: card?.data?.name,
    characterVersion: card?.data?.character_version,
    spec: card?.spec,
    specVersion: card?.spec_version,
    world: card?.data?.extensions?.world,
    worldbookName: card?.data?.character_book?.name,
    worldbookEntriesCount: wbEntries.length,
    regexScriptsCount: regexScripts.length,
    tavernHelperScriptsCount: thScripts.length,
    tavernHelperScriptNames: thScripts.map((s) => s.name),
  };
}

function resolveDistArtifactNames(srcDir) {
  const cardJsonPath = path.join(srcDir, 'card', 'card.json');
  const raw = JSON.parse(fs.readFileSync(cardJsonPath, 'utf8'));
  const ver = String(raw?.data?.character_version || '').trim();
  const safeName = String(raw?.data?.name || 'KinderSurprise').replace(/[<>:"/\\|?*]/g, '_');
  const suffix = ver ? `-v${ver}` : '';
  return {
    jsonName: `${safeName}${suffix}.json`,
    pngName: `${safeName}${suffix}.png`,
  };
}

/**
 * 运行完整往返与确定性双构建校验。
 */
export async function runVerification({ skipBuild = false, srcDir = DEFAULT_PATHS.srcDir, distDir = DEFAULT_PATHS.distDir, coverPng = DEFAULT_PATHS.coverPng, blueprintPng = DEFAULT_PATHS.blueprintPng } = {}) {
  const errors = [];
  const warnings = [];

  // 1) 校验只读蓝本快照（存在时严格核对大小与 SHA-256；fresh git clone 缺失时温和告警）
  const blueprint = {
    path: EXPECTED_BLUEPRINT.relPath,
    present: false,
    status: 'missing-warn',
    bytes: null,
    expectedBytes: EXPECTED_BLUEPRINT.bytes,
    sizeOk: null,
    sha256: null,
    expectedSha256: EXPECTED_BLUEPRINT.sha256,
    hashOk: null,
    pngValid: null,
  };

  if (fs.existsSync(blueprintPng)) {
    blueprint.present = true;
    const bpBuf = fs.readFileSync(blueprintPng);
    const bpSha = sha256Upper(bpBuf);
    const bpParsed = parsePng(bpBuf);
    blueprint.bytes = bpBuf.length;
    blueprint.sha256 = bpSha;
    blueprint.sizeOk = bpBuf.length === EXPECTED_BLUEPRINT.bytes;
    blueprint.hashOk = bpSha === EXPECTED_BLUEPRINT.sha256;
    blueprint.pngValid = bpParsed.startsWithIhdr && bpParsed.endsWithIend && bpParsed.allCrcOk;
    if (blueprint.sizeOk && blueprint.hashOk && blueprint.pngValid) {
      blueprint.status = 'ok';
    } else {
      blueprint.status = 'mismatch';
      errors.push(
        `只读蓝本快照校验失败！预期 ${EXPECTED_BLUEPRINT.bytes} bytes / ${EXPECTED_BLUEPRINT.sha256}，实际 ${bpBuf.length} bytes / ${bpSha} (pngValid=${blueprint.pngValid})`
      );
    }
  } else {
    warnings.push(
      `未发现本地蓝本快照 ${EXPECTED_BLUEPRINT.relPath}（fresh git clone 正常现象，已按 .gitignore 排除；跳过蓝本哈希比对）`
    );
  }

  // 2) 检查封面图像壳 cover.png
  if (!fs.existsSync(coverPng)) {
    throw new Error(`找不到封面 PNG 图像壳: ${path.relative(ROOT_DIR, coverPng)}（请先运行 npm run cover）`);
  }
  const coverBuf = fs.readFileSync(coverPng);
  const coverParsed = parsePng(coverBuf);
  if (!coverParsed.startsWithIhdr || !coverParsed.endsWithIend || !coverParsed.allCrcOk) {
    errors.push('src/card/cover.png 自身 PNG 结构或 CRC32 校验失败');
  }

  // 3) 执行 Build #1（或 --skip-build 直接复用 dist/）
  let jsonName;
  let pngName;
  if (!skipBuild) {
    const build1 = await buildCard({ srcDir, distDir, coverPng });
    jsonName = build1.dist.jsonName;
    pngName = build1.dist.pngName;
  } else {
    const names = resolveDistArtifactNames(srcDir);
    jsonName = names.jsonName;
    pngName = names.pngName;
  }

  // 4) 独立读取并解码 dist/ 产物
  const distJsonPath = path.join(distDir, jsonName);
  const distPngPath = path.join(distDir, pngName);
  if (!fs.existsSync(distJsonPath)) {
    throw new Error(`找不到构建 JSON 产物: ${path.relative(ROOT_DIR, distJsonPath)}`);
  }
  if (!fs.existsSync(distPngPath)) {
    throw new Error(`找不到构建 PNG 产物: ${path.relative(ROOT_DIR, distPngPath)}`);
  }

  const distJsonBuf = fs.readFileSync(distJsonPath);
  const distJsonSha256 = sha256Upper(distJsonBuf);
  let distJsonObj;
  try {
    distJsonObj = JSON.parse(distJsonBuf.toString('utf8'));
  } catch (err) {
    throw new Error(`dist JSON 解析失败: ${err.message}`);
  }

  const distPngBuf = fs.readFileSync(distPngPath);
  const distPngSha256 = sha256Upper(distPngBuf);
  const distDecoded = decodeCardPayloads(distPngBuf);
  if (!distDecoded.payloads.chara || !distDecoded.payloads.ccv3) {
    throw new Error('dist PNG 缺少 chara 或 ccv3 payload');
  }
  const distChara = distDecoded.payloads.chara;
  const distCcv3 = distDecoded.payloads.ccv3;

  const shellCheck = compareShellChunks(distDecoded.parsed, coverParsed);
  if (!shellCheck.ok) {
    errors.push(shellCheck.detail);
  }

  // 5) 三组深度逐字段 + 字节级往返比对
  const comparisons = [
    verifyPair('dist JSON vs PNG chara', distJsonObj, distChara.jsonObject, distJsonBuf, distChara.jsonBuffer),
    verifyPair('dist JSON vs PNG ccv3', distJsonObj, distCcv3.jsonObject, distJsonBuf, distCcv3.jsonBuffer),
    verifyPair('PNG chara vs PNG ccv3', distChara.jsonObject, distCcv3.jsonObject, distChara.jsonBuffer, distCcv3.jsonBuffer),
  ];

  for (const cmp of comparisons) {
    if (!cmp.ok) {
      errors.push(`${cmp.label} 校验失败（字段差异=${cmp.diffCount}, 字节一致=${cmp.bytesEqual}）`);
    }
  }

  // 6) 独立二次构建到 OS 临时目录（确定性构建证明）
  const tempDistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-roundtrip-'));
  let determinism;
  try {
    const build2 = await buildCard({ srcDir, distDir: tempDistDir, coverPng, jsonName, pngName });
    const build2JsonBuf = fs.readFileSync(build2.dist.jsonPath);
    const build2PngBuf = fs.readFileSync(build2.dist.pngPath);
    const build2JsonSha256 = sha256Upper(build2JsonBuf);
    const build2PngSha256 = sha256Upper(build2PngBuf);

    const jsonDeterministic = build2JsonBuf.equals(distJsonBuf) && build2JsonSha256 === distJsonSha256;
    const pngDeterministic = build2PngBuf.equals(distPngBuf) && build2PngSha256 === distPngSha256;

    determinism = {
      ok: jsonDeterministic && pngDeterministic,
      jsonDeterministic,
      pngDeterministic,
      build1JsonSha256: distJsonSha256,
      build2JsonSha256,
      build1PngSha256: distPngSha256,
      build2PngSha256,
    };

    if (!jsonDeterministic) {
      errors.push(`确定性构建失败：两次构建的 JSON SHA-256 不一致 (${distJsonSha256} vs ${build2JsonSha256})`);
    }
    if (!pngDeterministic) {
      errors.push(`确定性构建失败：两次构建的 PNG SHA-256 不一致 (${distPngSha256} vs ${build2PngSha256})`);
    }
  } finally {
    fs.rmSync(tempDistDir, { recursive: true, force: true });
  }

  const passed = errors.length === 0;

  return {
    verifiedAtIso: new Date().toISOString(),
    nodeVersion: process.version,
    passed,
    errors,
    warnings,
    blueprint,
    rebuilt: {
      jsonPath: path.relative(ROOT_DIR, distJsonPath).replace(/\\/g, '/'),
      jsonBytes: distJsonBuf.length,
      jsonSha256: distJsonSha256,
      pngPath: path.relative(ROOT_DIR, distPngPath).replace(/\\/g, '/'),
      pngBytes: distPngBuf.length,
      pngSha256: distPngSha256,
      pngTotalChunks: distDecoded.parsed.chunks.length,
      pngAllCrcOk: distDecoded.parsed.allCrcOk,
      pngEndsWithIend: distDecoded.parsed.endsWithIend,
      pngTrailingBytes: distDecoded.parsed.trailingBytes,
      charaChunkIndex: distChara.chunkIndex,
      ccv3ChunkIndex: distCcv3.chunkIndex,
    },
    shellCheck,
    comparisons,
    determinism,
    inventory: inspectCardInventory(distJsonObj),
  };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const skipBuild = process.argv.includes('--skip-build');
  try {
    const res = await runVerification({ skipBuild });

    console.log('=== KinderSurprise 无损往返与确定性构建校验 ===');
    if (res.blueprint.present) {
      console.log(`[蓝本核验] ${res.blueprint.path}`);
      console.log(`  - 大小:    ${res.blueprint.bytes.toLocaleString('en-US')} bytes (${res.blueprint.sizeOk ? 'OK' : 'MISMATCH'})`);
      console.log(`  - SHA-256: ${res.blueprint.sha256} (${res.blueprint.hashOk ? 'OK' : 'MISMATCH'})`);
    } else {
      for (const w of res.warnings) {
        console.warn(`[WARN] ${w}`);
      }
    }

    console.log('[产物核验]');
    console.log(`  - JSON: ${res.rebuilt.jsonPath} (${res.rebuilt.jsonBytes.toLocaleString('en-US')} bytes, SHA-256: ${res.rebuilt.jsonSha256})`);
    console.log(
      `  - PNG:  ${res.rebuilt.pngPath} (${res.rebuilt.pngBytes.toLocaleString('en-US')} bytes, chunks=${res.rebuilt.pngTotalChunks}, allCrcOk=${res.rebuilt.pngAllCrcOk}, endsWithIend=${res.rebuilt.pngEndsWithIend}, SHA-256: ${res.rebuilt.pngSha256})`
    );
    console.log(`  - 图像壳校验: ${res.shellCheck.ok ? 'PASS' : 'FAIL'} (${res.shellCheck.detail})`);

    console.log('[三项深度往返比对]');
    for (const cmp of res.comparisons) {
      console.log(
        `  - ${cmp.label}: 字段差异=${cmp.diffCount} | 字节一致=${cmp.bytesEqual} (${cmp.actualBytes.toLocaleString('en-US')} bytes) -> ${cmp.ok ? 'PASS' : 'FAIL'}`
      );
      for (const d of cmp.diffs) {
        console.error(`      [DIFF] ${d.path} (${d.kind}): ${d.detail}`);
      }
      if (cmp.diffCount > cmp.diffs.length) {
        console.error(`      ... 其余 ${cmp.diffCount - cmp.diffs.length} 处差异已省略`);
      }
    }

    console.log('[确定性双构建证明]');
    console.log(`  - JSON SHA-256 一致: ${res.determinism.jsonDeterministic ? 'PASS' : 'FAIL'} (${res.determinism.build1JsonSha256})`);
    console.log(`  - PNG  SHA-256 一致: ${res.determinism.pngDeterministic ? 'PASS' : 'FAIL'} (${res.determinism.build1PngSha256})`);
    console.log(
      `[结构清点] 角色=${res.inventory.name} v${res.inventory.characterVersion} (${res.inventory.spec} ${res.inventory.specVersion}) | 世界书=${res.inventory.worldbookEntriesCount}条 (${res.inventory.worldbookName}) | 正则=${res.inventory.regexScriptsCount}条 | 助手脚本=${res.inventory.tavernHelperScriptsCount}条`
    );

    if (!res.passed) {
      console.error('[verify] 校验未通过：');
      for (const e of res.errors) {
        console.error(`  - ${e}`);
      }
      process.exit(1);
    }

    console.log('[verify] 100% 无损往返 + 确定性双构建校验全部通过！');
  } catch (err) {
    console.error(`[verify] 校验执行异常: ${err.message}`);
    process.exit(1);
  }
}
