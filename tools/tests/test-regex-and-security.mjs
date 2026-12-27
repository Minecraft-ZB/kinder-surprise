import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleCardFromSrc } from '../build.mjs';
import {
  PRIMARY_MEDIA_URL_RE,
  validateSingleRegistryInjection,
  validateStage2MediaUrls,
  validateMediaOrphans,
  validateRegistryCharacterVisuals,
  validateReverseCrossWorldPools,
  validateWorldbookEntryKeys,
  validatePlayerFacingRegistryCopy,
  validateChapterWorldbookComments,
  validatePortraitVariants,
} from '../validate.mjs';
import * as mediaMod from '../../src/registry/media-urls.mjs';
import * as registryMod from '../../src/registry/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');

function compileStRegex(findRegex) {
  const s = String(findRegex || '');
  const m = s.match(/^\/([\s\S]+)\/([dgimsuvy]*)$/);
  if (m) {
    return new RegExp(m[1], m[2]);
  }
  return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
}

function loadRegexManifestAndRules() {
  const manifestPath = path.join(SRC_DIR, 'regex', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const rules = manifest.scripts.map((item, idx) => {
    const replaceString = item.replaceStringFile
      ? fs.readFileSync(path.join(SRC_DIR, item.replaceStringFile), 'utf8')
      : String(item.replaceString ?? '');
    return {
      index: idx,
      ...item,
      replaceString,
      regex: compileStRegex(item.findRegex),
    };
  });
  return { manifest, rules };
}

function walkTextFiles(dir, out = []) {
  const TEXT_EXTS = new Set(['.js', '.mjs', '.json', '.html', '.md', '.css', '.txt']);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTextFiles(full, out);
    } else if (TEXT_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

function matchWorldbookEntryKeys(entry, text) {
  const source = String(text || '');
  const keys = Array.isArray(entry?.keys) ? entry.keys : [];
  const hits = [];
  for (const rawKey of keys) {
    const k = String(rawKey || '').trim();
    if (!k) continue;
    const reMatch = k.match(/^\/([\s\S]+)\/([dgimsuvy]*)$/);
    if (reMatch) {
      const re = new RegExp(reMatch[1], reMatch[2] || 'i');
      if (re.test(source)) hits.push(k);
    } else if (source.toLowerCase().includes(k.toLowerCase())) {
      hits.push(k);
    }
  }
  return hits;
}

function renderSimpleEjsTemplate(template, ctx = {}) {
  const code = [];
  code.push('let __out = "";');
  const re = /<%([-_=]?)\s*([\s\S]*?)([-_]?)%>/g;
  let lastIdx = 0;
  let m;
  while ((m = re.exec(template)) !== null) {
    if (m.index > lastIdx) {
      let chunk = template.slice(lastIdx, m.index);
      if (m[1] === '_') chunk = chunk.replace(/[ \t]*$/, '');
      code.push(`__out += ${JSON.stringify(chunk)};`);
    }
    const tag = m[1];
    const expr = m[2];
    if (tag === '-' || tag === '=') {
      code.push(`__out += String((${expr.trim().replace(/;+\s*$/, '')}) ?? "");`);
    } else {
      code.push(expr);
    }
    lastIdx = re.lastIndex;
    if (m[3] === '-') {
      if (template[lastIdx] === '\r' && template[lastIdx + 1] === '\n') lastIdx += 2;
      else if (template[lastIdx] === '\n') lastIdx += 1;
    } else if (m[3] === '_') {
      const rest = template.slice(lastIdx);
      const ws = rest.match(/^[ \t]*\r?\n|^[ \t]*/);
      if (ws) lastIdx += ws[0].length;
    }
  }
  if (lastIdx < template.length) {
    code.push(`__out += ${JSON.stringify(template.slice(lastIdx))};`);
  }
  code.push('return __out;');
  const keys = Object.keys(ctx);
  const vals = keys.map(k => ctx[k]);
  // eslint-disable-next-line no-new-func
  const fn = new Function(...keys, `'use strict';\n${code.join('\n')}`);
  return fn(...vals);
}

test('正则清单与双模式打包产物校验：精确 12 条局部正则、云端卡 17 条核心+印章与 5 世界书分片、离线卡 394 条世界书、v0.4.5 版本、单份水合与 KS_REGISTRY 单份去重', async () => {
  const { rules } = loadRegexManifestAndRules();
  assert.equal(rules.length, 12, 'src/regex/manifest.json 必须精确包含 12 条正则');

  const ids = new Set(rules.map(r => r.id));
  assert.equal(ids.size, 12, '12 条正则的 UUID 必须全部唯一');

  const scriptsManifest = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'scripts', 'manifest.json'), 'utf8'));

  // 1. Cloud mode (default): <1MB cloud card with 17 embedded entries (16 core + 1 disabled uid=16 stamp) + 4 lightweight loaders (<44 KB total)
  const { card: cloudCard, stats: cloudStats } = await assembleCardFromSrc(SRC_DIR, { mode: 'cloud' });
  const cardRegexes = cloudCard?.data?.extensions?.regex_scripts || [];
  assert.equal(cardRegexes.length, 12, 'build.mjs 云端模式组装产出的角色卡必须精确包含 12 条正则');
  assert.equal(cloudStats.regexScripts, 12);
  assert.equal(cloudCard?.data?.name, 'KinderSurprise');
  assert.equal(cloudCard?.data?.character_version, '0.4.5');
  assert.equal(cloudCard?.data?.extensions?.world, 'KinderSurprise');

  const cloudWbEntries = cloudCard?.data?.character_book?.entries || [];
  assert.equal(cloudWbEntries.length, 17, `v0.4.5 云端轻卡内嵌世界书必须精确包含 17 条（16 核心 + 1 uid=16 印章），实际 ${cloudWbEntries.length}`);
  const cloudStamp = cloudWbEntries.find(e => Number(e.id) === 16);
  assert.ok(cloudStamp, '云端轻卡世界书必须包含 id=16 印章条目');
  assert.equal(cloudStamp.enabled, false, 'id=16 印章必须 enabled === false（0 Token）');
  assert.deepEqual(cloudStamp.keys, [], 'id=16 印章 keys 必须为空数组');

  const cloudScripts = Array.isArray(cloudCard?.data?.extensions?.tavern_helper?.scripts)
    ? cloudCard.data.extensions.tavern_helper.scripts
    : [];
  assert.equal(cloudScripts.length, 5, '云端卡组装产出必须包含 5 份助手脚本（1 MVU + 4 云端轻壳）');
  const cloudShells = cloudScripts.slice(1);
  const totalCloudShellBytes = cloudShells.reduce((acc, s) => acc + Buffer.byteLength(String(s.content || ''), 'utf8'), 0);
  assert.ok(totalCloudShellBytes < 44 * 1024, `v0.4.5 云端卡 4 份 Loader 轻壳总大小必须 < 44 KB，实际 ${totalCloudShellBytes} B`);
  for (const s of cloudShells) {
    const body = String(s.content || '');
    assert.ok(Buffer.byteLength(body, 'utf8') < 11 * 1024, `单份云端轻壳 ${s.name} 体积必须 < 11 KB`);
    assert.equal(/\bconst\s+KS_REGISTRY\s*=/.test(body), false, `云端轻壳 ${s.name} 严禁内联 KS_REGISTRY`);
    assert.equal(body.includes('91qubaobao.com'), false, `云端轻壳 ${s.name} 严禁包含 91qubaobao.com`);
    assert.equal(/\beval\s*\(|\bnew\s+Function\s*\(/.test(body), false, `云端轻壳 ${s.name} 严禁包含 eval/new Function`);
  }

  // Verify dist/cloud/v1/manifest.json (v0.4.5, 4 scripts + 5 registry + 5 worldbook shards = 394 union) & single hydrateCompactRegistry!
  const cloudDistDir = path.join(PROJECT_ROOT, 'dist', 'cloud', 'v1');
  const cloudManifestPath = path.join(cloudDistDir, 'manifest.json');
  assert.equal(fs.existsSync(cloudManifestPath), true, 'dist/cloud/v1/manifest.json 必须已生成');
  const cloudManifest = JSON.parse(fs.readFileSync(cloudManifestPath, 'utf8'));
  assert.equal(cloudManifest.version, '0.4.5');
  assert.equal(cloudManifest.worldbooks?.stampUid, 16);
  const wbCoreShard = cloudManifest.worldbooks?.core;
  const wbWorldShards = cloudManifest.worldbooks?.worlds || {};
  assert.equal(wbCoreShard?.entryCount, 16);
  const wbUnionCount = Number(wbCoreShard?.entryCount || 0)
    + Object.values(wbWorldShards).reduce((acc, w) => acc + Number(w?.entryCount || 0), 0);
  assert.equal(wbUnionCount, 394, `dist/cloud/v1/manifest.json 5 份世界书分片并集必须精确等于 394，实际 ${wbUnionCount}`);

  const hydratorUsers = [];
  for (const [k, entry] of Object.entries(cloudManifest.scripts || {})) {
    const filePath = path.join(cloudDistDir, entry.file);
    assert.equal(fs.existsSync(filePath), true, `云端脚本包缺失：${entry.file}`);
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(/\beval\s*\(|\bnew\s+Function\s*\(/.test(content), false, `云端脚本包 ${entry.file} 严禁使用 eval/new Function`);
    if (content.includes('hydrateCompactRegistry(')) hydratorUsers.push(k);
  }
  assert.deepEqual(hydratorUsers, ['opening'], `v0.4.5 单份水合红线：仅 opening 云端脚本可调用 hydrateCompactRegistry，实际：${hydratorUsers.join(', ')}`);

  // 2. Offline mode: full 394 entries + single-copy KS_REGISTRY strictly in 01_ks_opening.js
  const { card: offlineCard, stats: offlineStats } = await assembleCardFromSrc(SRC_DIR, { mode: 'offline' });
  assert.equal(offlineStats.regexScripts, 12);
  assert.equal(offlineCard?.data?.character_version, '0.4.5');
  assert.equal((offlineCard?.data?.character_book?.entries || []).length, 394, '离线卡世界书必须精确包含 394 条条目');

  const compiledScripts = Array.isArray(offlineCard?.data?.extensions?.tavern_helper?.scripts)
    ? offlineCard.data.extensions.tavern_helper.scripts
    : [];
  assert.equal(compiledScripts.length, 5, '离线卡组装产出必须包含 5 份助手脚本');

  const regMatches = compiledScripts.map((s, idx) => ({
    idx,
    name: s.name,
    file: scriptsManifest.scripts?.[idx]?.contentFile || '',
    count: (String(s.content || '').match(/const\s+KS_REGISTRY\s*=\s*Object\.freeze\(/g) || []).length,
  }));
  const totalRegCopies = regMatches.reduce((acc, r) => acc + r.count, 0);
  assert.equal(totalRegCopies, 1, `离线卡单份去重红线：5 份编译脚本中 const KS_REGISTRY = Object.freeze( 必须精确出现 1 次，实际 ${totalRegCopies} 次`);
  assert.equal(regMatches.find(r => r.count === 1)?.file, 'scripts/01_ks_opening.js', '唯一嵌入 KS_REGISTRY 的脚本必须是 scripts/01_ks_opening.js');
  const dedupGate = validateSingleRegistryInjection(compiledScripts, scriptsManifest);
  assert.deepEqual(dedupGate.errors, [], `validateSingleRegistryInjection 报错：${dedupGate.errors.join('; ')}`);
});

test('正则 #0~#4 与 UI-06/UI-11/UI-12：状态栏模板、流式/闭合变量美化、零裸 CSS 前缀与移动端排版加固', () => {
  const { rules } = loadRegexManifestAndRules();
  const [r0, r1, r2, r3, r4] = rules;

  // #0 对AI隐藏状态栏
  assert.equal(r0.promptOnly, true);
  assert.equal(r0.markdownOnly, false);
  assert.equal('正文内容\n<StatusPlaceHolderImpl/>'.replace(r0.regex, r0.replaceString), '正文内容\n');
  assert.equal('普通正文不含占位符'.replace(r0.regex, r0.replaceString), '普通正文不含占位符');

  // #1 状态栏界面
  assert.equal(r1.markdownOnly, true);
  assert.equal(r1.promptOnly, false);
  const renderedStatus = '<StatusPlaceHolderImpl/>'.replace(r1.regex, r1.replaceString);
  assert.ok(renderedStatus.includes('class="ks-status-root"'), '状态栏模板应含 .ks-status-root');
  assert.ok(renderedStatus.includes('data-ks-status="1"'), '状态栏模板应含 data-ks-status="1"');
  assert.ok(renderedStatus.includes('data-ks-v="3"'), '状态栏模板应含 data-ks-v="3"');

  // Shift-Left #43-3: CSS cascade order & ST custom- prefix safety on status-bar-shell.html
  const quickBtnIdx = renderedStatus.indexOf('.ks-status-quick-button');
  const restoreHideIdx = renderedStatus.indexOf('.ks-status-ui-restore{display:none');
  const restoreShowIdx = renderedStatus.indexOf('[data-ui-visible="false"] .ks-status-ui-restore{display:inline-flex');
  assert.ok(quickBtnIdx > 0 && restoreHideIdx > quickBtnIdx, 'Shift-Left #43-3: .ks-status-ui-restore{display:none} 必须位于 .ks-status-quick-button 之后');
  assert.ok(restoreShowIdx > restoreHideIdx, 'Shift-Left #43-3: [data-ui-visible="false"] .ks-status-ui-restore 必须位于隐藏规则之后');
  assert.ok(renderedStatus.includes('.ks-status-tab[aria-selected="true"]'), 'Shift-Left #43-3: 激活态页签必须使用 [aria-selected="true"] 属性选择器兼容 ST custom- 前缀');

  // Shift-Left #219 UI-06 / UI-11 / UI-12: fullbody crop, location pair, 2-col mobile grid, monochrome tab icon, no dup pencil, 立绘 button
  assert.ok(
    renderedStatus.includes('[data-ks-crop="fullbody"]') && /transform\s*:\s*scale\(2\.15\)/.test(renderedStatus),
    'UI-06: status-bar-shell.html 必须包含 [data-ks-crop="fullbody"] 人像半身缩放裁剪规则',
  );
  assert.ok(renderedStatus.includes('ks-status-location-pair'), 'UI-11: status-bar-shell.html 必须包含 .ks-status-location-pair 防止编辑铅笔孤立换行');
  assert.ok(
    /@media\s*\(max-width\s*:\s*480px\)[^{]*\{[\s\S]*?\.ks-status-detail-grid\s*\{[^}]*grid-template-columns\s*:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/i.test(renderedStatus),
    'UI-11: <=480px 移动端概览详情必须采用 2 列紧凑网格',
  );
  assert.ok(renderedStatus.includes('▣') && renderedStatus.includes('◎'), 'UI-12 / v0.3.4 Phase 3: 持有页签底部图标应采用单色 ▣、概览页签采用 ◎（与货币标尺 ◈ 零撞车）');
  assert.equal(renderedStatus.includes('🎒'), false, 'UI-12: 持有页签不应残留彩色 🎒 emoji');
  assert.ok(renderedStatus.includes('>立绘<') || renderedStatus.includes('立绘</button>'), 'UI-12: 顶栏灯箱按钮应清晰标注为「立绘」');
  assert.equal(
    /data-ks-edit-field="money"[\s\S]{0,120}data-ks-edit-field="money"/.test(renderedStatus),
    false,
    'UI-12: 货币区标题栏不得保留重复的 ✎ 编辑按钮',
  );

  // Stage 2.9 (v0.2.5): Clear player/role portrait showcase containers + world-adaptive section/detail hooks + zero Xenoblade/placeholder jargon
  assert.ok(renderedStatus.includes('战力与特征'), 'Stage 2.9: 状态栏角色详情应采用泛用标题「战力与特征」');
  assert.equal(renderedStatus.includes('战力与羁绊'), false, 'Stage 2.9: 状态栏模板不得残留异度系标题「战力与羁绊」');
  assert.equal(renderedStatus.includes('不适用'), false, 'Stage 2.9: 状态栏模板不得残留无意义「不适用」默认占位符');
  assert.ok(renderedStatus.includes('data-ks-player-portrait-box="1"') && renderedStatus.includes('data-field="playerPortrait"'), 'Stage 2.9: 概览页签必须包含清晰主角立绘展框 [data-ks-player-portrait-box="1"]');
  assert.equal(renderedStatus.includes('ks-status-role-portrait-box'), false, 'Stage v0.3.2 方案 A: 状态栏角色页必须移除冗余独立小立绘框 .ks-status-role-portrait-box');
  assert.equal(renderedStatus.includes('roleShowcasePortrait'), false, 'Stage v0.3.2 方案 A: 状态栏角色页不得再包含 [data-field="roleShowcasePortrait"]');
  assert.ok(renderedStatus.includes('ks-status-avatar-frame'), 'Stage v0.3.2 方案 A: 角色页姓名旁 48×48 头像框 .ks-status-avatar-frame 必须保留');
  assert.ok(renderedStatus.includes('data-field="portraitPrev"') && renderedStatus.includes('ks-portrait-layer-prev'), 'Stage v0.3.2 方案 A: 背景立绘舞台必须包含双层淡出节点 [data-field="portraitPrev"]');
  assert.ok(renderedStatus.includes('data-ks-has-portrait="false"') && renderedStatus.includes('data-ks-has-custom-bg="false"'), 'Stage v0.3.2 方案 A: 根节点必须声明 data-ks-has-portrait 与 data-ks-has-custom-bg 初始属性');
  for (const detailKey of ['bondAffinity', 'signatureGear', 'specialMark']) {
    assert.ok(renderedStatus.includes(`data-ks-detail="${detailKey}"`), `Stage 2.9: 状态栏模板必须声明 data-ks-detail="${detailKey}" 容器以支持按世界/空值自适应隐藏`);
  }
  assert.ok(renderedStatus.includes('data-ks-section="extraTraits"'), 'Stage 2.9: 扩展特征分区必须声明 data-ks-section="extraTraits" 容器');

  const qoptHtml = fs.readFileSync(path.join(SRC_DIR, 'ui', 'regex', '11_quick_options.html'), 'utf8');
  assert.ok(/\.ks-qopt-wrap\s*\{[^}]*margin\s*:\s*10px\s+auto/i.test(qoptHtml), 'UI-12: 11_quick_options.html 外边距应与 04_var_updated.html 对齐（10px auto）');

  // #2 对AI隐藏变量更新 (closed + streaming unclosed)
  assert.equal(r2.promptOnly, true);
  assert.equal(
    '前文<UpdateVariable><JSONPatch>[{"op":"replace"}]</JSONPatch></UpdateVariable>后文'.replace(r2.regex, r2.replaceString),
    '前文后文',
  );
  assert.equal(
    '前文<update>{"op":"add"}</update>后文'.replace(r2.regex, r2.replaceString),
    '前文后文',
  );
  assert.equal(
    '前文<UpdateVariable>流式输出尚未闭合...'.replace(r2.regex, r2.replaceString),
    '前文',
  );
  assert.equal('普通叙事文本'.replace(r2.regex, r2.replaceString), '普通叙事文本');

  // #3 变量更新中美化 (streaming unclosed ONLY)
  assert.equal(r3.markdownOnly, true);
  const streamingInput = '叙事段落\n<UpdateVariable>\n[{"op":"replace","path":"/持有/金钱","value":1600}]';
  const streamingOut = streamingInput.replace(r3.regex, r3.replaceString);
  assert.notEqual(streamingOut, streamingInput, '#3 必须匹配未闭合流式 <UpdateVariable>');
  assert.ok(streamingOut.includes('ks-var-updating'), '#3 渲染结果必须使用 .ks-* 前缀类名');
  assert.ok(streamingOut.includes('@keyframes ks-shimmer'), '#3 必须使用 @keyframes ks-shimmer');

  const closedInput = '叙事段落\n<UpdateVariable>\n[{"op":"replace"}]\n</UpdateVariable>';
  assert.equal(closedInput.replace(r3.regex, r3.replaceString), closedInput, '#3 不得误匹配已闭合的 <UpdateVariable>');

  // #4 变量更新美化 (closed ONLY)
  assert.equal(r4.markdownOnly, true);
  const closedOut = closedInput.replace(r4.regex, r4.replaceString);
  assert.notEqual(closedOut, closedInput, '#4 必须匹配已闭合 <UpdateVariable>');
  assert.ok(closedOut.includes('ks-var-updated'), '#4 渲染结果必须使用 .ks-* 前缀类名');
  const closedLower = '段落<update>[{"op":"add"}]</update>';
  assert.ok(closedLower.replace(r4.regex, r4.replaceString).includes('ks-var-updated'), '#4 必须兼容小写 <update>');
  assert.equal(streamingInput.replace(r4.regex, r4.replaceString), streamingInput, '#4 不得误匹配未闭合流式标签');

  // Strict CSS prefix pollution check on #3, #4, and ALL src/ui HTML templates
  const uiHtmlFiles = walkTextFiles(path.join(SRC_DIR, 'ui')).filter(f => f.endsWith('.html'));
  assert.ok(uiHtmlFiles.length >= 6, '应扫描全部 src/ui/*.html 模板文件');
  const forbiddenBareCss = [
    /(?<![-\w])\.loading-details\b/,
    /(?<![-\w])\.thinking-description\b/,
    /(?<![-\w])\.thinking-summary\b/,
    /(?<![-\w])\.shimmer-effect\b/,
    /@keyframes\s+shimmer\b/,
  ];
  for (const file of uiHtmlFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(PROJECT_ROOT, file);
    for (const badRe of forbiddenBareCss) {
      assert.equal(badRe.test(content), false, `${rel} 禁止出现裸未加 ks- 前缀的 CSS 规则：${badRe}`);
    }
  }
});

test('正则 #5 & #9：开局壳隐藏与远楼层自净支持嵌套 <div> 且零残留 </div>', () => {
  const { rules } = loadRegexManifestAndRules();
  const r5 = rules[5];
  const r9 = rules[9];

  assert.equal(r5.promptOnly, true);
  assert.equal(r9.markdownOnly, true);
  assert.equal(r9.minDepth, 2, '#9 远楼层开场面板自净 minDepth 必须为 2');

  const nestedFixture = [
    '<div id="ks-opening-shell" data-mode="lobby">',
    '  <div class="outer">',
    '    <div class="inner"><span>嵌套内容</span></div>',
    '  </div>',
    '  <div class="footer"><button>锁定</button></div>',
    '</div><!-- /ks-opening-shell -->',
    '',
    '<StatusPlaceHolderImpl/>',
  ].join('\n');

  const out5 = nestedFixture.replace(r5.regex, r5.replaceString);
  assert.equal(out5.includes('ks-opening-shell'), false, '#5 必须完整清除开局壳');
  assert.equal(out5.includes('</div>'), false, '#5 清除含嵌套 <div> 的开局壳后绝不能残留 </div>');
  assert.ok(out5.includes('<StatusPlaceHolderImpl/>'), '#5 不得误伤开局壳之后的状态栏占位符');

  const out9 = nestedFixture.replace(r9.regex, r9.replaceString);
  assert.equal(out9.includes('ks-opening-shell'), false, '#9 必须完整自净开局壳');
  assert.equal(out9.includes('</div>'), false, '#9 清除含嵌套 <div> 的开局壳后绝不能残留 </div>');
  assert.ok(out9.includes('<StatusPlaceHolderImpl/>'), '#9 不得误伤后续内容');

  // Also test against actual src/card/first_mes.html
  const realFirstMes = fs.readFileSync(path.join(SRC_DIR, 'card', 'first_mes.html'), 'utf8');
  const realOut5 = realFirstMes.replace(r5.regex, r5.replaceString).trim();
  assert.equal(realOut5, '<StatusPlaceHolderImpl/>', '#5 应用于真实 first_mes.html 后应仅余状态栏占位符');
  const realOut9 = realFirstMes.replace(r9.regex, r9.replaceString).trim();
  assert.equal(realOut9, '<StatusPlaceHolderImpl/>', '#9 应用于真实 first_mes.html 后应仅余状态栏占位符');

  const normalDiv = '<div class="story-box">普通段落</div>';
  assert.equal(normalDiv.replace(r5.regex, r5.replaceString), normalDiv);
  assert.equal(normalDiv.replace(r9.regex, r9.replaceString), normalDiv);
});

test('正则 #6/#7/#8/#10/#11 (含 AI-07)：演出微章、委托勋带、论坛与 <call_tool:*> 剥离、快捷选项与 minDepth=1 清理', () => {
  const { rules } = loadRegexManifestAndRules();
  const r6 = rules[6];
  const r7 = rules[7];
  const r8 = rules[8];
  const r10 = rules[10];
  const r11 = rules[11];

  // #6 <ks_whisper> / <ks_omen>
  const wIn = '<ks_whisper speaker="雾宁" mood="冷静">先别急着下结论，再看一眼证物袋里的刻纹弹壳。</ks_whisper>';
  const wOut = wIn.replace(r6.regex, r6.replaceString);
  assert.ok(wOut.includes('ks-whisper') && wOut.includes('雾宁') && wOut.includes('刻纹弹壳'), '#6 应渲染伴侣私语微章');
  const oIn = '<ks_omen mood="雾气微凝">浮行之宫的钟声比往日提前了三秒。</ks_omen>';
  const oOut = oIn.replace(r6.regex, r6.replaceString);
  assert.ok(oOut.includes('ks-whisper') && oOut.includes('浮行之宫的钟声'), '#6 应渲染命运预兆微章');
  assert.equal('普通台词不含标签'.replace(r6.regex, r6.replaceString), '普通台词不含标签');

  // #8 <ks_bounty_done>
  const bSelf = '<ks_bounty_done id="SP-BNT-001" title="勘查莫格街异常液态白银渗漏"/>';
  assert.ok(bSelf.replace(r8.regex, r8.replaceString).includes('ks-bounty-ribbon'), '#8 应渲染自闭合委托勋带');
  const bPaired = '<ks_bounty_done id="EIS-BNT-001" title="护送四越商会加密账册">完成</ks_bounty_done>';
  assert.ok(bPaired.replace(r8.regex, r8.replaceString).includes('ks-bounty-ribbon'), '#8 应渲染配对委托勋带');
  assert.equal('普通委托文本'.replace(r8.regex, r8.replaceString), '普通委托文本');

  // #10 <ks_forum_seed> + AI-07 <call_tool:*> display strip
  assert.equal(r10.markdownOnly, true);
  const fSelf = '正文前\n<ks_forum_seed board="sp_gazette" title="新帖"/>\n正文后';
  assert.equal(fSelf.replace(r10.regex, r10.replaceString).includes('ks_forum_seed'), false, '#10 必须隐藏自闭合论坛联动标签');
  const fPaired = '正文前\n<ks_forum_seed board="eis_midgar_rumors">帖子正文</ks_forum_seed>\n正文后';
  assert.equal(fPaired.replace(r10.regex, r10.replaceString).includes('ks_forum_seed'), false, '#10 必须隐藏配对论坛联动标签');

  const toolLeakDisplay = '<call_tool:reply_output>\n清晨的微风拂过米德加尔魔剑士学园。\n</call_tool:reply_output>';
  const cleanedDisplay = toolLeakDisplay.replace(r10.regex, r10.replaceString).trim();
  assert.equal(cleanedDisplay, '清晨的微风拂过米德加尔魔剑士学园。', 'AI-07: #10 前台显示正则必须完整剥离泄露的 <call_tool:reply_output> 包装标签');

  // #11 <ks_options> / <selection>
  const optIn = '<ks_options>\n1. 前往莫格街数探事务所\n2. 查阅白银讯机委托板\n</ks_options>';
  assert.ok(optIn.replace(r11.regex, r11.replaceString).includes('ks-qopt'), '#11 应渲染 <ks_options> 折叠胶囊');
  const selIn = '<selection>\n1. 选项甲\n2. 选项乙\n</selection>';
  assert.ok(selIn.replace(r11.regex, r11.replaceString).includes('ks-qopt'), '#11 应兼容 <selection> 折叠胶囊');
  assert.equal('普通列表 1. 甲 2. 乙'.replace(r11.regex, r11.replaceString), '普通列表 1. 甲 2. 乙');

  // #7 (v0.3.5 B1-11): minDepth=null (covers Continue depth 0) strips all 6 control tags + AI-07 <call_tool:*>
  assert.equal(r7.minDepth, null, 'B1-11: #7 minDepth 必须为 null 以覆及 Continue depth 0');
  assert.equal(r7.promptOnly, true);
  const pastFloor = [
    '<call_tool:reply_output>',
    '这是正文段落。',
    wIn,
    oIn,
    bSelf,
    '<ks_forum_seed board="sp_gazette" title="t"/>',
    optIn,
    selIn,
    '正文结尾。',
    '</call_tool:reply_output>',
  ].join('\n');
  const strippedPast = pastFloor.replace(r7.regex, r7.replaceString);
  assert.ok(strippedPast.includes('这是正文段落。') && strippedPast.includes('正文结尾。'), '#7 必须保留正文');
  for (const tag of ['ks_whisper', 'ks_omen', 'ks_bounty_done', 'ks_forum_seed', 'ks_options', 'selection', 'call_tool:reply_output']) {
    assert.equal(strippedPast.includes(tag), false, `#7 必须剥离过往楼层的 <${tag}> 标签`);
  }
});

test('ReDoS 线性时间基准：12 条正则在 5,000+ 字符对抗输入（含 <call_tool:*>）下每条必须 < 50ms', () => {
  const { rules } = loadRegexManifestAndRules();
  const adversarialPayloads = [
    '<UpdateVariable>' + 'a'.repeat(5000),
    '<update>' + '<UpdateVariable>'.repeat(400) + 'x'.repeat(2000),
    '<div id="ks-opening-shell" ' + 'data-x="1" '.repeat(300) + '>' + '<div>'.repeat(500) + 'a'.repeat(2000),
    '<ks_whisper ' + 'foo="bar" '.repeat(500) + '>' + 'x'.repeat(5000),
    '<ks_bounty_done ' + 'id="1" '.repeat(500) + '>' + 'y'.repeat(5000),
    '<ks_forum_seed ' + 'a="b" '.repeat(500) + '>' + 'z'.repeat(5000),
    '<call_tool:' + 'reply_output_'.repeat(450) + 'x'.repeat(5000),
    '<call_tool:reply_output>'.repeat(400) + 'a'.repeat(2000),
    '<ks_options>' + '1. 选项测试\n'.repeat(600),
    '<selection ' + 'x="1" '.repeat(500) + '>' + 'a'.repeat(5000),
  ];

  for (const rule of rules) {
    let worstMs = 0;
    for (const payload of adversarialPayloads) {
      const re = compileStRegex(rule.findRegex);
      const t0 = performance.now();
      payload.replace(re, rule.replaceString);
      const elapsed = performance.now() - t0;
      if (elapsed > worstMs) worstMs = elapsed;
    }
    assert.ok(
      worstMs < 50,
      `正则 #${rule.index}（${rule.scriptName}）对抗测试耗时 ${worstMs.toFixed(2)}ms 超过 50ms 阈值！`,
    );
  }
});

test('Stage 2.5 Shift-Left QA 门禁 (AI-01/AI-03/AI-04)：严禁单字CJK与<=2字ASCII触发词、玩家面反术语反剧透、0003 {{user}} 隔离', () => {
  // 1. AI-01: validateWorldbookEntryKeys negative & positive proofs + live 148-entry audit + "努力" zero false-trigger proof
  const badCjkSelective = {
    id: 991,
    comment: '[test] bare 1-char CJK with selective',
    constant: false,
    selective: true,
    keys: ['努', '妮可莱塔'],
    secondary_keys: ['暗影庭园', '希德'],
  };
  const badAsciiSelective = {
    id: 992,
    comment: '[test] bare <=2-char ASCII with selective',
    constant: false,
    selective: true,
    keys: ['Nu', '妮可莱塔'],
    secondary_keys: ['暗影庭园'],
  };
  const goodRegexKey = {
    id: 993,
    comment: '[test] regex word-boundary key',
    constant: false,
    selective: false,
    keys: ['妮可莱塔', '第十三号', '/\\bNu\\b/'],
    secondary_keys: [],
  };
  assert.ok(validateWorldbookEntryKeys(badCjkSelective).length >= 1, 'AI-01: 即使 selective:true 也必须拦截裸 1 字 CJK 主关键词');
  assert.ok(validateWorldbookEntryKeys(badAsciiSelective).length >= 1, 'AI-01: 即使 selective:true 也必须拦截裸 <=2 字符 ASCII 主关键词');
  assert.deepEqual(validateWorldbookEntryKeys(goodRegexKey), [], 'AI-01: 正则词边界 /\\bNu\\b/ 与无歧义多字词应通过校验');

  const manifest = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'worldbook', 'manifest.json'), 'utf8'));
  assert.equal(manifest.entries.length, 394, 'src/worldbook/manifest.json 必须精确包含 394 条四世界条目');
  const keyViolations = [];
  for (const entry of manifest.entries) {
    keyViolations.push(...validateWorldbookEntryKeys(entry));
  }
  assert.deepEqual(keyViolations, [], `AI-01: 394 条世界书关键词存在违规：\n${keyViolations.join('\n')}`);

  const nuEntries = manifest.entries.filter(e => e.id === 348 || e.id === 349);
  assert.equal(nuEntries.length, 2);
  const falseTriggerText = '希德今天在米德加尔学园努力修炼剑术，阿尔法和暗影庭园都不知道。nuclear menu number annual.';
  for (const nuEntry of nuEntries) {
    assert.deepEqual(
      matchWorldbookEntryKeys(nuEntry, falseTriggerText),
      [],
      `AI-01: uid:${nuEntry.id} 在「努力修炼+希德+nuclear」下必须 0 误触发！`,
    );
    assert.ok(matchWorldbookEntryKeys(nuEntry, '妮可莱塔提交了情报').length >= 1, `uid:${nuEntry.id} 应命中「妮可莱塔」`);
    assert.ok(matchWorldbookEntryKeys(nuEntry, 'Agent Nu reported back.').length >= 1, `uid:${nuEntry.id} 应命中 /\\bNu\\b/`);
  }

  // Stage 3 Shift-Left AI-01: Endfield single-char codename 「祀」 (EF-CHAR-SI-001, uid 482/483) zero false triggers!
  const siEntries = manifest.entries.filter(e => e.id === 482 || e.id === 483);
  assert.equal(siEntries.length, 2, 'manifest.json 应包含终末地干员祀的详/略 2 条记录（482/483）');
  const siFalseTriggerText = '萨米祭祀仪式与古老宗祠祭祀正在举行，请打开 SillyTavern 检查 simple signal silicon site 站点配置。';
  for (const siEntry of siEntries) {
    assert.equal(siEntry.keys.includes('祀'), false, `Stage 3 AI-01: uid:${siEntry.id} 严禁包含裸单字主关键词「祀」`);
    assert.equal(siEntry.keys.includes('Si'), false, `Stage 3 AI-01: uid:${siEntry.id} 严禁包含裸两字母主关键词「Si」`);
    assert.equal(siEntry.selective, false, `Stage 3 AI-01: uid:${siEntry.id} 使用无歧义触发词应设 selective: false`);
    assert.deepEqual(
      matchWorldbookEntryKeys(siEntry, siFalseTriggerText),
      [],
      `Stage 3 AI-01: uid:${siEntry.id} 面对「萨米祭祀仪式」/「SillyTavern」必须 0 误触发！`,
    );
    assert.ok(matchWorldbookEntryKeys(siEntry, '干员祀在门廊微笑迎客').length >= 1, `uid:${siEntry.id} 应准确命中「干员祀」`);
    assert.ok(matchWorldbookEntryKeys(siEntry, '缘缘庄掌柜端来了热茶').length >= 1, `uid:${siEntry.id} 应准确命中「缘缘庄掌柜」`);
    assert.ok(matchWorldbookEntryKeys(siEntry, 'Operator Si stepped forward.').length >= 1, `uid:${siEntry.id} 应准确命中 /\\bSi\\b/`);
  }

  // 2. AI-03: validatePlayerFacingRegistryCopy negative proofs + live KS_REGISTRY 0-error check
  const liveSnapshot = registryMod.getCompiledRegistrySnapshot();
  const liveCopyRes = validatePlayerFacingRegistryCopy(liveSnapshot);
  assert.deepEqual(liveCopyRes.errors, [], `AI-03: 官方注册表玩家面文案存在术语/剧透泄漏：\n${liveCopyRes.errors.join('\n')}`);

  const poisonedSnapshot = structuredClone(liveSnapshot);
  poisonedSnapshot.worldList[0].chapters[0].title = 'Route A 测试章节';
  const poisonedCind = Array.isArray(poisonedSnapshot.worldList[0].characters)
    ? poisonedSnapshot.worldList[0].characters.find(c => c.id === 'SP-CHAR-CINDERELLA-001')
    : poisonedSnapshot.characters['SP-CHAR-CINDERELLA-001'];
  assert.ok(poisonedCind);
  poisonedCind.publicCodename = '前四幕严禁剧透';
  poisonedCind.roleTags.push('详略配对');
  poisonedCind.phoneGreeting = '后期登基成为女王的测试台词';
  poisonedSnapshot.worldList[0].protagonists[0].summary = '双子严格互斥测试文案';
  const badCopyRes = validatePlayerFacingRegistryCopy(poisonedSnapshot);
  assert.ok(badCopyRes.errors.length >= 5, `AI-03: validatePlayerFacingRegistryCopy 必须拦截全部 5 处注入的作者术语/剧透，实际命中 ${badCopyRes.errors.length}`);

  // 3. AI-04: 0003_id3_核心主持规则.md EJS binds /身份/姓名 and prevents {{user}} Persona bleed
  const hostRuleRaw = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'core', 'plot', '0003_id3_核心主持规则.md'),
    'utf8',
  );
  // Simulate SillyTavern's pre-EJS {{user}} macro substitution -> "徐空"
  const macroExpanded = hostRuleRaw.replaceAll('{{user}}', '徐空');

  const renderedWithPlayerName = renderSimpleEjsTemplate(macroExpanded, {
    ksReadStatData: () => ({ 身份: { 姓名: '米德加见习骑士' } }),
  });
  assert.ok(renderedWithPlayerName.includes('米德加见习骑士'), 'AI-04: 0003 必须输出存档 /身份/姓名「米德加见习骑士」');
  assert.equal(renderedWithPlayerName.includes('徐空'), false, 'AI-04: 当 /身份/姓名 非空时，0003 严禁泄露全局 Persona 名「徐空」');

  const renderedFallback = renderSimpleEjsTemplate(macroExpanded, {
    ksReadStatData: () => ({ 身份: { 姓名: '' } }),
  });
  assert.ok(renderedFallback.includes('徐空'), 'AI-04: 仅当 /身份/姓名 为空时才应回退到 {{user}}');

  // 4. R2-AI-02: validateChapterWorldbookComments parity (positive live manifest + negative spoiler drift)
  const liveCommentRes = validateChapterWorldbookComments(liveSnapshot, manifest.entries);
  assert.deepEqual(liveCommentRes.errors, [], `R2-AI-02: 世界书章节 comment 必须与注册表防剧透标题一致：\n${liveCommentRes.errors.join('\n')}`);
  const eisC02Entry = manifest.entries.find(e => e.id === 301);
  assert.ok(eisC02Entry?.comment.includes('第1卷 · 米德加尔魔剑士学园篇'), 'R2-AI-02: uid:301 comment 必须为防剧透标题');
  assert.equal(eisC02Entry?.comment.includes('阿莱克西亚诱拐'), false, 'R2-AI-02: uid:301 comment 严禁残留剧透副标题');

  const driftedEntries = structuredClone(manifest.entries);
  const drifted301 = driftedEntries.find(e => e.id === 301);
  drifted301.comment = '[eminence-in-shadow][章节]EIS-C02 第1卷 · 魔剑士学园、阿莱克西亚诱拐与学园恐袭';
  const driftedRes = validateChapterWorldbookComments(liveSnapshot, driftedEntries);
  assert.ok(driftedRes.errors.length >= 1, 'R2-AI-02: validateChapterWorldbookComments 必须拦截漂移回剧透标题的章节条目');
});

test('Stage 2.8 (v0.2.4) 0003 核心主持规则动态世界线剔除 EJS：空列表零开销（0 字符），非空严格 2 行声明（平滑交棒 / 自由蝴蝶效应）', () => {
  const hostRuleRaw = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'core', 'plot', '0003_id3_核心主持规则.md'),
    'utf8',
  );
  const macroExpanded = hostRuleRaw.replaceAll('{{user}}', '测试旅人');

  const render0003 = statData => renderSimpleEjsTemplate(macroExpanded, {
    ksReadStatData: () => statData,
    ksMaxChapters: () => 5,
    ksGetActivePendingKeys: () => [],
  });

  // 1. Empty [] / omitted legacy field / whitespace-only IDs -> 100% byte-identical, 0 extra chars!
  const baseStat = {
    身份: { 姓名: '艾琳' },
    世界: { 作品ID: 'silver-palace', 大版本: '白银之城', 章节号: 2, 模式: '主线' },
    世界线: { 排除角色ID列表: [], 排除后主线交接策略: '平滑交棒' },
    元数据: { 跨界嘉宾配置: {} },
  };
  const legacyStat = {
    身份: { 姓名: '艾琳' },
    世界: { 作品ID: 'silver-palace', 大版本: '白银之城', 章节号: 2, 模式: '主线' },
    世界线: {},
    元数据: {},
  };
  const whitespaceStat = {
    ...baseStat,
    世界线: { 排除角色ID列表: ['', '   '], 排除后主线交接策略: '自由蝴蝶效应' },
  };

  const outEmpty = render0003(baseStat);
  const outLegacy = render0003(legacyStat);
  const outWs = render0003(whitespaceStat);

  assert.equal(outEmpty, outLegacy, '空排除列表渲染结果必须与旧存档无字段时 100% 字节一致（0 额外字符）');
  assert.equal(outEmpty, outWs, '纯空白排除 ID 列表必须与空列表 100% 字节一致');
  assert.equal(outEmpty.includes('世界线剔除声明'), false, '空排除列表严禁输出剔除声明');
  assert.equal(outEmpty.includes('世界线交接策略'), false, '空排除列表严禁输出交接策略');
  assert.ok(outEmpty.trimEnd().endsWith('</Optional_Story_Tags>'), '0003 末尾应干净闭合于 </Optional_Story_Tags>');

  const baseNonEmptyLines = outEmpty.split('\n').filter(l => l.trim().length > 0);

  // 2. Single excluded protagonist + 平滑交棒 -> strictly +2 non-empty lines!
  const outSmooth = render0003({
    ...baseStat,
    世界线: { 排除角色ID列表: ['SP-CHAR-HUGIN-001'], 排除后主线交接策略: '平滑交棒' },
    元数据: { 跨界嘉宾配置: { 'SP-CHAR-HUGIN-001': { openingName: '海基', displayName: '海基', excluded: true } } },
  });
  const smoothNonEmptyLines = outSmooth.split('\n').filter(l => l.trim().length > 0);
  assert.equal(smoothNonEmptyLines.length, baseNonEmptyLines.length + 2, '单角色剔除 + 平滑交棒必须严格增加 2 行非空声明');
  assert.ok(outSmooth.includes('【世界线剔除声明】') && outSmooth.includes('海基'), '应输出含「海基」的世界线剔除声明');
  assert.ok(outSmooth.includes('【世界线交接策略：平滑交棒】'), '应输出平滑交棒策略行');

  // 3. Multi-ID with duplicates + 自由蝴蝶效应 -> deduplicated names & strictly +2 non-empty lines!
  const outButterfly = render0003({
    ...baseStat,
    世界线: {
      排除角色ID列表: ['SP-CHAR-MUNIN-001', 'SP-CHAR-HUGIN-001', 'SP-CHAR-HUGIN-001'],
      排除后主线交接策略: '自由蝴蝶效应',
    },
    元数据: {
      跨界嘉宾配置: {
        'SP-CHAR-MUNIN-001': { openingName: '雾宁', excluded: true },
        'SP-CHAR-HUGIN-001': { displayName: '海基', excluded: true },
      },
    },
  });
  const butterflyNonEmptyLines = outButterfly.split('\n').filter(l => l.trim().length > 0);
  assert.equal(butterflyNonEmptyLines.length, baseNonEmptyLines.length + 2, '多角色剔除 + 自由蝴蝶效应必须严格增加 2 行非空声明');
  assert.ok(outButterfly.includes('雾宁、海基'), '多角色剔除应按序拼接去重后的中文名「雾宁、海基」');
  assert.equal(outButterfly.includes('海基、海基'), false, '重复排除 ID 必须自动去重');
  assert.ok(outButterfly.includes('【世界线交接策略：自由蝴蝶效应】'), '应输出自由蝴蝶效应策略行');
});

test('Stage 3 全仓静态安全门：0 High、0 原生 confirm/prompt、0 奇趣/demo-hub/DEMO-/银镑 残留、120/120 四世界双域名媒体与 00_mvu_loader 单源铁律', async () => {
  const allSrcFiles = walkTextFiles(SRC_DIR);
  assert.ok(allSrcFiles.length >= 340, `应扫描 src/ 下全部四世界文本源文件，实际 ${allSrcFiles.length} 个`);

  // 1. Single-source MVU loader iron rule
  const loaderSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '00_mvu_loader.js'), 'utf8').trim();
  assert.equal(
    loaderSrc,
    "import 'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js';",
    '00_mvu_loader.js 必须严格保持单源 MagVarUpdate 导入铁律',
  );

  // 2. Scan ALL src/ files for High security / leak / Stage 1 demo-hub / 奇趣 / 银镑 remnants
  const highFindings = [];
  const rules = [
    { name: 'innerHTML/outerHTML/insertAdjacentHTML', re: /\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\s*\(|document\.write\s*\(/, exts: new Set(['.js', '.mjs']) },
    { name: 'eval/new Function', re: /\beval\s*\(|\bnew\s+Function\s*\(/, exts: new Set(['.js', '.mjs']) },
    { name: 'native window/HOST confirm/prompt', re: /\b(?:window|HOST|globalThis)\.(?:confirm|prompt)\s*\(/, exts: new Set(['.js', '.mjs']) },
    { name: 'ensureCardRegexAllowed/character_allowed_regex', re: /ensureCardRegexAllowed|character_allowed_regex/, exts: null },
    { name: 'Xenoblade/unapproved image leak', re: /xbw-|__XBW_|xenoblade-world:|wikia\.nocookie|诺彭金币|核心水晶|御刃者契合度|aegis_whisper|monado_vision/i, exts: null },
    { name: 'Stage 1 legacy branding/demo/currency leak', re: /奇趣|银镑|demo-hub|\bDEMO-(?:CHAR|LOC|C\d|MAP|BNT|ITEM|CURIO|POOL)/, exts: null },
    { name: 'Local privacy path leak', re: /[A-Za-z]:\\Users\\|[A-Za-z]:\\AntiGravity\\|\/Users\/[A-Za-z0-9_.-]+\//, exts: null },
    { name: 'Hardcoded secret/token', re: /\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}|\bsk-[A-Za-z0-9]{24,}|\bAIza[0-9A-Za-z_-]{30,}/, exts: null },
  ];

  for (const file of allSrcFiles) {
    const ext = path.extname(file).toLowerCase();
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(PROJECT_ROOT, file);
    for (const r of rules) {
      if (r.exts && !r.exts.has(ext)) continue;
      if (r.re.test(content)) {
        highFindings.push(`${rel}: 命中禁令 [${r.name}]`);
      }
    }
  }
  assert.deepEqual(highFindings, [], `静态安全门必须为 0 High 命中，发现：\n${highFindings.join('\n')}`);

  // 3. BOTH cloud and offline assembled card JSONs must contain ZERO 奇趣 / 银镑 / demo-hub / DEMO- tokens
  for (const mode of ['cloud', 'offline']) {
    const { card } = await assembleCardFromSrc(SRC_DIR, { mode });
    const cardSerialized = JSON.stringify(card);
    assert.equal(/奇趣/.test(cardSerialized), false, `组装产物卡 JSON(${mode}) 严禁残留「奇趣」`);
    assert.equal(/银镑/.test(cardSerialized), false, `组装产物卡 JSON(${mode}) 严禁残留「银镑」`);
    assert.equal(/demo-hub/.test(cardSerialized), false, `组装产物卡 JSON(${mode}) 严禁残留 demo-hub`);
    assert.equal(/\bDEMO-(?:CHAR|LOC|C\d|MAP|BNT)/.test(cardSerialized), false, `组装产物卡 JSON(${mode}) 严禁残留 DEMO-* 标识`);
  }

  // 4. Stage v0.4.5 Media URL registry: exact 1,292/1,292 valid primary URLs across all 4 worlds (692 portraits + 586 portraitsWide + 14 scenes, 0 orphans)
  const mediaRes = validateStage2MediaUrls(mediaMod);
  assert.deepEqual(mediaRes.errors, [], `validateStage2MediaUrls 报错：${mediaRes.errors.join('; ')}`);
  assert.equal(mediaRes.totalCount, 1292, 'v0.4.5 四世界媒体注册表必须精确包含 1,292 条有效图床链接（692 竖/官图 + 586 横版 + 14 场景）');
  assert.equal(mediaRes.portraitCount, 692, 'v0.4.5 竖版/官图总数必须为 692');
  assert.equal(mediaRes.widePortraitCount, 586, 'v0.4.5 横版 16:9 高清总数必须为 586');
  assert.equal(mediaRes.sceneCount, 14, 'Stage 3 场景图总数必须为 14');

  const child = registryMod.getCompiledRegistrySnapshot().characters['MT-CHAR-SYLPHY-001'];
  const mt = mediaMod.KS_MEDIA_URLS['mushoku-tensei'];
  assert.equal(child.formPortraits['幼年'], mt.portraits['hd-mt_sylphiette-v.webp']);
  assert.equal(child.formPortraitsWide['幼年'], mt.portraitsWide['hd-mt_sylphiette-h.webp']);
  assert.notEqual(child.formPortraitsWide['幼年'], child.formPortraitsWide['菲兹学长']);
  assert.notEqual(child.formPortraitsWide['幼年'], child.formPortraitsWide['婚后']);

  for (const worldGroup of Object.values(mediaMod.KS_MEDIA_URLS)) {
    for (const [k, url] of Object.entries(worldGroup.portraits || {})) {
      assert.equal(PRIMARY_MEDIA_URL_RE.test(url), true, `非法立绘主链：${url}`);
      assert.equal(k.startsWith('pilot-'), false, `v0.3.7 严禁残留旧试点键：${k}`);
    }
    for (const url of Object.values(worldGroup.portraitsWide || {})) {
      assert.equal(PRIMARY_MEDIA_URL_RE.test(url), true, `非法横版立绘主链：${url}`);
    }
    for (const url of Object.values(worldGroup.scenes || {})) {
      assert.equal(PRIMARY_MEDIA_URL_RE.test(url), true, `非法场景主链：${url}`);
    }
  }

  const crossPoolRes = validateReverseCrossWorldPools(registryMod);
  assert.deepEqual(crossPoolRes.errors, [], `validateReverseCrossWorldPools 报错：${crossPoolRes.errors.join('; ')}`);
});

test('Shift-Left 回归 (#50/#51): 全部脚本 position:fixed 规则严禁依赖 inset / 裸 bottom / 纵向 %（兼容 ST 1.19.1 移动端 html height:0）', () => {
  const inspectFixedCssBlocks = (sourceText, label) => {
    const blocks = [];
    const violations = [];
    const normalized = String(sourceText || '').replace(/\$\{[^}]+\}/g, 'VAR');
    const blockRe = /([^{}\n;]+)\{([^{}]*position\s*:\s*fixed\b[^{}]*)\}/gi;
    let m;
    while ((m = blockRe.exec(normalized)) !== null) {
      const selector = m[1].trim().replace(/\s+/g, ' ');
      const body = m[2].trim();
      blocks.push({ label, selector, body });

      if (/\binset\s*:/i.test(body)) {
        violations.push(`${label} [${selector}]: 禁止在 position:fixed 中使用 inset（ST 移动端 html height:0 会导致高度塌陷）`);
      }
      if (/(?:^|[;\s])bottom\s*:(?!\s*auto(?:\s*!important)?\s*(?:;|$))[^;]+/i.test(body)) {
        violations.push(`${label} [${selector}]: 禁止在 position:fixed 中使用非 auto 的 bottom（会偏移至视口顶部外）`);
      }
      if (/(?:^|[;\s])top\s*:\s*[^;]*%/i.test(body)) {
        violations.push(`${label} [${selector}]: 禁止在 position:fixed 中使用百分比 top（如 top:50%），请改用 50vh/50dvh`);
      }
      if (/(?:^|[;\s])height\s*:\s*[^;]*%/i.test(body) && !/(?:^|[;\s])height\s*:\s*[^;]*\d+(?:\.\d+)?d?vh\b/i.test(body)) {
        violations.push(`${label} [${selector}]: 禁止在 position:fixed 中仅用百分比 height 而缺少 vh/dvh`);
      }
      if (!/\d+(?:\.\d+)?d?vh\b/i.test(body)) {
        violations.push(`${label} [${selector}]: position:fixed 块必须显式声明 vh/dvh 视口纵向锚定或高度`);
      }
    }
    return { blocks, violations };
  };

  const syntheticBad = [
    '.ks-bad-inset{position:fixed;inset:0;}',
    '.ks-bad-bottom{position:fixed;right:16px;bottom:76px;}',
    '.ks-bad-pct{position:fixed;top:50%;left:50%;}',
  ].join('\n');
  assert.ok(inspectFixedCssBlocks(syntheticBad, 'synthetic').violations.length >= 3, '回归检测器必须能拦截 inset/bottom/top:% 违规写法');

  const syntheticGood = '#${FAB_ID}{position:fixed;top:calc(100vh - 114px);top:calc(100dvh - 114px);right:16px;bottom:auto;}';
  assert.deepEqual(inspectFixedCssBlocks(syntheticGood, 'synthetic-good').violations, [], '合法 dvh + bottom:auto 写法应无误报');

  const uiScripts = [
    'src/scripts/01_ks_opening.js',
    'src/scripts/02_ks_console.js',
    'src/scripts/04_ks_phone.js',
  ];
  const allBlocks = [];
  const allViolations = [];
  for (const rel of uiScripts) {
    const raw = fs.readFileSync(path.join(PROJECT_ROOT, rel), 'utf8');
    const { blocks, violations } = inspectFixedCssBlocks(raw, rel);
    allBlocks.push(...blocks);
    allViolations.push(...violations);
  }

  assert.ok(
    allBlocks.length >= 7,
    `应扫描到至少 7 个 position:fixed 规则块（Opening 弹窗 + Console 4 含 #ks-lightbox-overlay + Phone >=2），实际仅扫描到 ${allBlocks.length} 个`,
  );
  assert.ok(
    allBlocks.some(b => b.selector.includes('ks-opening-modal-overlay')),
    '应覆盖 Stage 2.7 开局大厅自定义弹窗 #ks-opening-modal-overlay 的 position:fixed 检查',
  );
  assert.ok(
    allBlocks.some(b => b.selector.includes('ks-lightbox-overlay')),
    '应覆盖 Stage 1.5 全屏缩放灯箱 #ks-lightbox-overlay 的 position:fixed 检查',
  );
  assert.deepEqual(allViolations, [], `发现违反 ST 移动端 position:fixed 规范的样式：\n${allViolations.join('\n')}`);
});

test('Shift-Left 回归 (#87/#88): 灯箱与弹窗层级高于悬浮球、物品行横向级联优先于列表行、定轨概率徽章使用 is-wide 防截断', () => {
  const consoleSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '02_ks_console.js'), 'utf8');
  const phoneSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', '04_ks_phone.js'), 'utf8');

  const extractZIndex = (src, selectorPattern) => {
    const m = src.match(new RegExp(`${selectorPattern}\\s*\\{[^}]*?z-index\\s*:\\s*(\\d+)`, 'i'));
    return m ? Number(m[1]) : null;
  };

  const fabZ = extractZIndex(phoneSrc, '#\\$\\{FAB_ID\\}');
  const phoneOverlayZ = extractZIndex(phoneSrc, '#\\$\\{OVERLAY_ID\\}');
  const consoleOverlayZ = extractZIndex(consoleSrc, '\\.ks-overlay');
  const popoverZ = extractZIndex(consoleSrc, '\\.ks-popover');
  const lightboxZ = extractZIndex(consoleSrc, '\\.ks-lightbox-overlay');

  assert.ok(Number.isFinite(fabZ) && fabZ > 0, '应解析出 #ks-phone-fab 的 z-index');
  assert.ok(Number.isFinite(phoneOverlayZ) && phoneOverlayZ > fabZ, '#ks-phone-overlay 层级应高于 #ks-phone-fab');
  assert.ok(Number.isFinite(consoleOverlayZ) && consoleOverlayZ > fabZ, 'Shift-Left #87-2: .ks-overlay 控制台弹窗层级必须高于 #ks-phone-fab');
  assert.ok(Number.isFinite(popoverZ) && popoverZ > consoleOverlayZ, '.ks-popover 微编辑浮层层级必须高于 .ks-overlay');
  assert.ok(
    Number.isFinite(lightboxZ) && lightboxZ > fabZ && lightboxZ > phoneOverlayZ,
    `Shift-Left #87-2: .ks-lightbox-overlay (${lightboxZ}) 必须严格高于 #ks-phone-fab (${fabZ}) 与 #ks-phone-overlay (${phoneOverlayZ})`,
  );

  const listRowIdx = consoleSrc.search(/\.ks-list-row\s*\{[^}]*flex-direction\s*:\s*column/i);
  const invItemIdx = consoleSrc.search(/\.ks-list-row\.ks-inv-item[^{]*\{[^}]*flex-direction\s*:\s*row/i);
  assert.ok(listRowIdx > 0, '应定位到 .ks-list-row 的 column 规则');
  assert.ok(
    invItemIdx > listRowIdx,
    'Shift-Left #87-1: .ks-list-row.ks-inv-item{flex-direction:row} 必须位于 .ks-list-row 之后且具备更高优先级，防止物品卡被拉高留白',
  );

  assert.ok(
    /\.ks-p-pill\.is-wide\s*\{[^}]*max-width\s*:\s*100%[^}]*white-space\s*:\s*normal/i.test(phoneSrc),
    'Shift-Left #87-3: .ks-p-pill.is-wide 必须声明 max-width:100% 与 white-space:normal',
  );
  assert.ok(
    /className\s*:\s*['"][^'"]*\bks-p-pill\b[^'"]*\bis-wide\b[^'"]*['"][\s\S]{0,160}ksWishOddsPill/.test(phoneSrc)
      || /ksWishOddsPill[\s\S]{0,160}className\s*:\s*['"][^'"]*\bks-p-pill\b[^'"]*\bis-wide\b[^'"]*['"]/.test(phoneSrc),
    'Shift-Left #87-3: 定轨下一抽直达率徽章必须携带 ks-p-pill 与 is-wide 类名',
  );
  assert.equal(
    /#\$\{OVERLAY_ID\}\s+\.ks-p-pill\s*\{[^}]*max-width\s*:\s*140px/i.test(phoneSrc),
    false,
    'Shift-Left #87-3: 基础 .ks-p-pill 不得全局硬限 max-width:140px（仅状态栏内徽章允许紧凑省略）',
  );
});

test('Stage v0.3.5 B1-11 正则边界永久回归: #3/#4 串联收敛 </UpdateVariable > 带空格闭合标签、#7 minDepth=null 剥离截断尾段与 5000 空格 ReDoS < 50ms', () => {
  const { rules } = loadRegexManifestAndRules();
  const r2 = rules[2]; // 对AI隐藏变量更新
  const r3 = rules[3]; // 变量更新中美化 (1-based #4)
  const r4 = rules[4]; // 变量更新美化 (1-based #5)
  const r7 = rules[7]; // [不发送]对AI隐藏过往楼层选项与控制标签

  // 1. Display pipeline (#3 -> #4) on closing tags with trailing whitespace: </UpdateVariable > and </update  >
  for (const sample of [
    '剧情正文。\n<UpdateVariable>\n<Analysis>OK</Analysis>\n<JSONPatch>[]</JSONPatch>\n</UpdateVariable >',
    '剧情正文。\n<update>\n<JSONPatch>[]</JSONPatch>\n</update  >',
  ]) {
    const afterStreaming = sample.replace(r3.regex, r3.replaceString);
    assert.equal(
      afterStreaming.includes('ks-var-loading'),
      false,
      `B1-11: 规则 #3 (变量更新中美化) 绝不能抢先误吃带空格闭合标签：${sample}`,
    );
    const afterClosed = afterStreaming.replace(r4.regex, r4.replaceString);
    assert.ok(
      afterClosed.includes('ks-var-updated') && afterClosed.includes('剧情正文。'),
      `B1-11: 规则 #4 (变量更新美化) 必须完整收敛带空格闭合标签为 ks-var-updated：${afterClosed}`,
    );
    const promptHidden = sample.replace(r2.regex, r2.replaceString).trim();
    assert.equal(promptHidden, '剧情正文。', 'B1-11: 规则 #2 对 AI 隐藏带空格闭合变量更新块必须与 #4 对齐');
  }

  // 2. #7 minDepth=null strips truncated unclosed control tails at EOF while preserving normal story body
  assert.equal(r7.minDepth, null, 'B1-11: #7 minDepth 必须为 null');
  assert.equal(r7.promptOnly, true);
  const truncCases = [
    ['正常段落一。\n<ks_options>\n1. 截断未闭合选项', '正常段落一。'],
    ['正常段落二。\n<ks_whisper speaker="雾宁">未闭合私语', '正常段落二。'],
    ['正常段落三。\n<ks_bounty_done id="1" title="被截断的属性头', '正常段落三。'],
    ['正常段落四。\n<call_tool:reply_out', '正常段落四。'],
  ];
  for (const [input, expectedBody] of truncCases) {
    const cleaned = input.replace(r7.regex, r7.replaceString).trim();
    assert.equal(cleaned, expectedBody, `B1-11: #7 必须剥离截断未闭合控制标签尾段且完整保留正文，实际：${cleaned}`);
  }

  // 3. Adversarial 5,000-space ReDoS timing guard on #2/#3/#4/#7 (< 50ms each)
  const spaceAdversarial = '<UpdateVariable></UpdateVariable' + ' '.repeat(5000) + 'X';
  for (const [idx, rule] of [[2, r2], [3, r3], [4, r4], [7, r7]]) {
    const t0 = performance.now();
    spaceAdversarial.replace(rule.regex, rule.replaceString);
    const ms = performance.now() - t0;
    assert.ok(ms < 50, `B1-11 ReDoS 门禁：规则 #${idx} 处理 5,000 空格对抗样本耗时 ${ms.toFixed(2)}ms 超过 50ms 上限`);
  }
});

test('Stage v0.3.5/v0.3.9 世界书解冻治理永久护栏（方案 2 全 394 条清零 + B1-01/02/04/05/07/08/09/12 常驻预算 < 15,000 字）', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'worldbook', 'manifest.json'), 'utf8'));
  assert.equal(manifest.entries.length, 394, 'manifest.json 必须包含 394 条世界书条目');
  const byId = Object.fromEntries(manifest.entries.map(e => [e.id, e]));
  const readEntry = id => fs.readFileSync(path.join(SRC_DIR, byId[id].contentFile), 'utf8');

  // 1. Plan 2: ZERO 保护锁 / 特殊角色情欲保护 / ksIsDesireLocked / _isDesireLocked across ALL 320 worldbook entries!
  for (const e of manifest.entries) {
    const body = fs.readFileSync(path.join(SRC_DIR, e.contentFile), 'utf8');
    assert.equal(
      /保护锁|特殊角色情欲保护|ksIsDesireLocked|_isDesireLocked/.test(body),
      false,
      `方案 2: 世界书条目 #${e.id} (${e.contentFile}) 严禁残存情欲保护锁代码或条款`,
    );
  }

  // 2. B1-05: All 4 world anti-spoiler / rule entries MUST be constant: true
  for (const id of [216, 319, 422, 529]) {
    assert.equal(byId[id]?.constant, true, `B1-05: 世界书防剧透核心条目 id=${id} 必须为 constant: true`);
  }

  // 3. B1-09: All 3 Silver Palace chapters (0200-0202) include [章节终止条件]
  for (const id of [200, 201, 202]) {
    assert.ok(readEntry(id).includes('[章节终止条件]'), `B1-09: 白银之城章节条目 id=${id} 必须包含 [章节终止条件]`);
  }

  // 4. B1-02: Silver Palace 0217 zero 576,000 / 换汇中转; Mushoku 0531 & 0530 unify primary currency to 阿斯拉铜币
  const spRes = readEntry(217);
  assert.equal(spRes.includes('576,000'), false, 'B1-02: 0217 严禁残存 576,000 证券/日错尺');
  assert.equal(spRes.includes('换汇中转'), false, 'B1-02: 0217 严禁残存「换汇中转」旧词');
  const mtRes = readEntry(531);
  const mtRule6 = readEntry(530);
  assert.ok(mtRes.includes('阿斯拉铜币') && mtRule6.includes('阿斯拉铜币'), 'B1-02: 0531 与 0530 必须统一日常主钱包为「阿斯拉铜币」');
  assert.equal(mtRes.includes('换汇中转'), false, 'B1-02: 0531 严禁残存「换汇中转」旧词');

  // 5. B1-04 & B1-06 & B1-08: 0002 natural era time, forbid /持有/标准信用点 & spoiler JSONPatch, require 当前事件 updates
  const rule0002 = readEntry(2);
  assert.ok(rule0002.includes('/持有/标准信用点'), 'B1-01: 0002 必须明令禁写 /持有/标准信用点');
  assert.ok(/自然纪年|世界纪年|菲莉亚娜/.test(rule0002) && /公历|0003-09-15/.test(rule0002), 'B1-04: 0002 必须要求保持世界自然纪年并禁止改写为公历');
  assert.ok(/JSONPatch/.test(rule0002) && /当前事件/.test(rule0002), 'B1-06/08: 0002 必须包含防剧透 JSONPatch 约束与 /剧情状态/当前事件 更新说明');

  // 6. Execute 0010 + 0001 + 0003 + all 13 enabled core entries under detached-this EJS!
  const mockStatZeroCredit = {
    元数据: { schema版本: 1, 卡版本: '0.3.5', 身份锁定: true, 跨界嘉宾配置: {} },
    身份: { 姓名: '测试侦探', 阵营: '数探事务所' },
    世界: {
      作品ID: 'silver-palace',
      大版本: '白银之城',
      章节号: 2,
      章节名: '第一章 · 焚尽灰姑娘',
      地点: { id: 'SP-LOC-002', 显示名: '白银城-莫格街' },
      时间点: '菲莉亚娜3年 · 秋 09:00',
      模式: '主线',
    },
    剧情状态: { 当前事件: '第一章 · 焚尽灰姑娘 · 开局阶段', 待处理事件: {} },
    持有: { 金钱: 1500, 标准信用点: 0, 多币种: { cross_beacon: 10 }, 装备: {}, 背包: {}, 资产: {} },
    世界线: { 原著主角处理模式: '存在且不顶替', 排除角色ID列表: [], 排除后主线交接策略: '平滑交棒' },
    角色状态: {
      'SP-CHAR-MUNIN-001': { 显示名: '雾宁', 当前在场: true, 好感度: 25, 信任度: 30, 情欲度: 0 },
    },
    控制: { 自由模式: false, 跨作品启用: true },
  };
  let activeMockStat = mockStatZeroCredit;
  const savedGlobalST = globalThis.SillyTavern;
  const savedGlobalReg = globalThis.__KS_REGISTRY__;
  const ejsScope = {};
  const defineHelper = (k, v) => { ejsScope[k] = v; };

  try {
    globalThis.SillyTavern = {
      getContext: () => ({
        chat: [{ is_user: false, is_system: false, swipe_id: 0, variables: [{ stat_data: activeMockStat }] }],
      }),
    };
    globalThis.__KS_REGISTRY__ = undefined;

    // Run 0010 (populates detached ejsScope via ST-Prompt-Template define())
    const stripDirectives = s => s.replace(/^@@[^\n]*\n/gm, '');
    renderSimpleEjsTemplate(stripDirectives(readEntry(10)), { define: defineHelper });

    // B1-07: _DEFAULT_MAX_CHAPTERS covers all 4 worlds (3 / 7 / 5 / 7) even WITHOUT __KS_REGISTRY__!
    assert.equal(ejsScope.ksMaxChapters('silver-palace'), 3, 'B1-07: 0010 silver-palace 最大章节应为 3');
    assert.equal(ejsScope.ksMaxChapters('eminence-in-shadow'), 7, 'B1-07: 0010 eminence-in-shadow 最大章节应为 7');
    assert.equal(ejsScope.ksMaxChapters('arknights-endfield'), 5, 'B1-07: 0010 arknights-endfield 最大章节应为 5');
    assert.equal(ejsScope.ksMaxChapters('mushoku-tensei'), 7, 'B1-07: 0010 mushoku-tensei 最大章节应为 7');
    assert.equal(ejsScope.ksIsDesireLocked, undefined, '方案 2: 0010 不得再导出 ksIsDesireLocked');

    // B1-01: 0001 hides 标准信用点 === 0, renames legacy > 0 to read-only _旧版留存信用点!
    const yaml0 = renderSimpleEjsTemplate(stripDirectives(readEntry(1)), ejsScope);
    assert.equal(yaml0.includes('标准信用点'), false, 'B1-01: 持有.标准信用点 === 0 时 0001 渲染 YAML 必须彻底隐匿该键');
    activeMockStat = structuredClone(mockStatZeroCredit);
    activeMockStat.持有.标准信用点 = 12.75;
    const yamlLegacy = renderSimpleEjsTemplate(stripDirectives(readEntry(1)), ejsScope);
    assert.ok(yamlLegacy.includes('_旧版留存信用点') && yamlLegacy.includes('12.75'), `B1-01: 旧档标准信用点 > 0 时 0001 必须重命名为只读 _旧版留存信用点，实际：${yamlLegacy}`);

    // B1-08: 0003 exclusion attaches aliases via KS_REGISTRY fallback & contains anti-repetition rule!
    activeMockStat = structuredClone(mockStatZeroCredit);
    activeMockStat.世界.作品ID = 'eminence-in-shadow';
    activeMockStat.世界线.排除角色ID列表 = ['EIS-CHAR-CID-001'];
    globalThis.__KS_REGISTRY__ = registryMod.getCompiledRegistrySnapshot();
    const out0003Cid = renderSimpleEjsTemplate(stripDirectives(readEntry(3)).replaceAll('{{user}}', '测试旅人'), ejsScope);
    assert.ok(out0003Cid.includes('希德') && out0003Cid.includes('暗影') && out0003Cid.includes('约翰·史密斯'), `B1-08: 0003 剔除希德时必须附带里身份别名，实际：${out0003Cid}`);
    assert.ok(/严禁重复|重复已演出|自我介绍/.test(out0003Cid), 'B1-08: 0003 必须包含反复读铁律');

    // B1-12: Net rendered character budget across all 13 enabled core entries in Silver Palace Ch2 idle state < 15,000 chars!
    activeMockStat = mockStatZeroCredit;
    const enabledCore = manifest.entries.filter(e => e.id <= 15 && e.enabled);
    assert.equal(enabledCore.length, 13, '启用核心条目数应为 13 条');
    let totalCoreChars = 0;
    for (const e of enabledCore) {
      const tpl = stripDirectives(fs.readFileSync(path.join(SRC_DIR, e.contentFile), 'utf8')).replaceAll('{{user}}', '测试旅人');
      const rendered = renderSimpleEjsTemplate(tpl, { ...ejsScope, define: defineHelper });
      totalCoreChars += rendered.length;
    }
    assert.ok(
      totalCoreChars < 15000,
      `B1-12: 13 条常驻核心条目净渲染总字数必须 < 15,000 字（v0.3.4 为 19,979 字），实际：${totalCoreChars} 字`,
    );
  } finally {
    globalThis.SillyTavern = savedGlobalST;
    globalThis.__KS_REGISTRY__ = savedGlobalReg;
  }
});

test('Stage v0.3.6/v0.4.5 Gate H 永久回归: validateRegistryCharacterVisuals 与 validateMediaOrphans 零孤儿门禁（实时 1,292 媒体全引用 + 孤儿/死链/非法横图精准拦截）', () => {
  const snapshot = registryMod.getCompiledRegistrySnapshot();
  const okRes = validateRegistryCharacterVisuals(snapshot);
  assert.deepEqual(okRes.errors, [], `真实 v0.3.9 快照应 0 错误通过 validateRegistryCharacterVisuals：${okRes.errors.join('; ')}`);
  assert.equal(okRes.checkedCharacters, 149, '应校验全部 149 名角色');
  assert.equal(okRes.splitAvatarPortraitCount, 66, `v0.4.5 四世界头像/立绘分家角色应为 66，实际：${okRes.splitAvatarPortraitCount}`);
  assert.equal(okRes.wideCharacterCount, 107, `v0.3.9 四世界横版高清角色应为 107，实际：${okRes.wideCharacterCount}`);

  // Negative 1: Illegal portraitKind ('banner') must be rejected!
  const badKindSnap = structuredClone(snapshot);
  badKindSnap.characters['SP-CHAR-MUNIN-001'].portraitKind = 'banner';
  const badKindRes = validateRegistryCharacterVisuals(badKindSnap);
  assert.ok(badKindRes.errors.length >= 1, 'validateRegistryCharacterVisuals 必须拦截非法 portraitKind="banner"');

  // Negative 2: Non-whitelist URL in avatarUrl / portraitUrl / portraitWideUrl / formPortraits / formPortraitsWide must be rejected!
  for (const mutate of [
    s => { s.characters['SP-CHAR-MUNIN-001'].avatarUrl = 'https://evil.example.com/bad-avt.png'; },
    s => { s.characters['SP-CHAR-MUNIN-001'].portraitUrl = 'https://evil.example.com/bad-prt.png'; },
    s => { s.characters['SP-CHAR-MUNIN-001'].portraitWideUrl = 'https://evil.example.com/bad-wide.webp'; },
    s => { s.characters['SP-CHAR-CINDERELLA-001'].formPortraits['灰姑娘'] = 'https://evil.example.com/bad-form.png'; },
    s => { s.characters['SP-CHAR-CINDERELLA-001'].formPortraitsWide['灰姑娘'] = 'https://evil.example.com/bad-form-wide.webp'; },
  ]) {
    const badUrlSnap = structuredClone(snapshot);
    mutate(badUrlSnap);
    const badUrlRes = validateRegistryCharacterVisuals(badUrlSnap);
    assert.ok(badUrlRes.errors.length >= 1, 'validateRegistryCharacterVisuals 必须拦截非白名单外链 URL');
  }

  // 3. Zero-Orphan Gate (validateMediaOrphans): live v0.4.5 snapshot MUST have 0 orphans across all 1,292 keys!
  const orphanOk = validateMediaOrphans(mediaMod, { registrySnapshot: snapshot });
  assert.deepEqual(orphanOk.errors, [], `真实 v0.4.5 媒体表应 0 孤儿通过 validateMediaOrphans：${orphanOk.errors.join('; ')}`);
  assert.equal(orphanOk.checkedKeys, 1292, 'validateMediaOrphans 必须全检 1,292 个媒体键');
  assert.equal(orphanOk.orphanCount, 0, '真实 v0.4.5 媒体表孤儿数必须严格为 0');

  // Negative 3a: Injected unreferenced orphan key in portraits / portraitsWide / scenes MUST be caught!
  for (const [worldId, bucket, key] of [
    ['silver-palace', 'portraits', 'pilot-zombie-orphan.webp'],
    ['mushoku-tensei', 'portraitsWide', 'hd-mt_zombie-orphan-h.webp'],
    ['arknights-endfield', 'scenes', 'scene-zombie-orphan.png'],
  ]) {
    const fakeMedia = {
      KS_MEDIA_HOSTS: mediaMod.KS_MEDIA_HOSTS,
      KS_MEDIA_URLS: structuredClone(mediaMod.KS_MEDIA_URLS),
    };
    fakeMedia.KS_MEDIA_URLS[worldId][bucket][key] = 'https://pic.91qubaobao.com/i/FakeOrphan01.webp';
    const badOrphan = validateMediaOrphans(fakeMedia, { registrySnapshot: snapshot });
    assert.ok(badOrphan.orphanCount >= 1 && badOrphan.errors.length >= 1, `validateMediaOrphans 必须拦截注入的孤儿键 ${worldId}.${bucket}[${key}]`);
    assert.ok(badOrphan.errors.some(e => e.includes(key)), `错误信息应精准定位孤儿键 ${key}`);
  }

  // Negative 3b: Key referenced in source but dropped from compiled snapshot (dead-code reference) MUST be caught!
  const deadSnap = structuredClone(snapshot);
  const droppedUrl = mediaMod.KS_MEDIA_URLS['silver-palace'].portraitsWide['hd-sp_munin-h.webp'];
  const scrubUrl = obj => {
    if (!obj || typeof obj !== 'object') return;
    for (const k of Object.keys(obj)) {
      if (obj[k] === droppedUrl) obj[k] = '';
      else if (typeof obj[k] === 'object') scrubUrl(obj[k]);
    }
  };
  scrubUrl(deadSnap);
  const deadRes = validateMediaOrphans(mediaMod, { registrySnapshot: deadSnap });
  assert.ok(deadRes.orphanCount >= 1 && deadRes.errors.some(e => e.includes('hd-sp_munin-h.webp')), 'validateMediaOrphans 必须拦截未落入编译快照的死代码引用');
});

test('Stage v0.3.7 Shift-Left CSS 契约: status-bar-shell.html 双写 .ks-*/.custom-ks-* 宽屏 cinema-wide（76% 16%右锚点/1280x800锁底4Tab/53%左栏/定向渐变/三列指标呼吸感/4px极细滚动条/持有剧情豁免）与手机 mobile-hero（204px视窗/390px锁底4Tab/纯赏单调级联）', () => {
  const shellHtml = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
  assert.ok(shellHtml.includes('data-ks-stage-mode="layout-a"'), 'status-bar-shell.html 根节点必须声明默认 data-ks-stage-mode="layout-a"');
  assert.ok(shellHtml.includes('data-ks-mobile-hero="1"') && shellHtml.includes('class="ks-role-mobile-hero"'), 'status-bar-shell.html 必须内置 .ks-role-mobile-hero 透明赏图视窗');
  assert.ok(shellHtml.includes('⤢ 大图') && shellHtml.includes('纯赏'), '手机 Hero 视窗必须包含「⤢ 大图」与「纯赏」轻胶囊按钮');

  // Dual-written cinema-wide rules (synced to #923 Round 2 real-ST desktop geometry)
  assert.ok(
    shellHtml.includes('.ks-status-root[data-ks-stage-mode="cinema-wide"]') && shellHtml.includes('.custom-ks-status-root[data-ks-stage-mode="cinema-wide"]'),
    'status-bar-shell.html 必须双写 .ks-* 与 .custom-ks-* 的 cinema-wide 规则',
  );
  assert.ok(/object-position\s*:\s*76%\s+16%/i.test(shellHtml), '#923 [A-P1-01]: cinema-wide 必须配置右锚点 object-position: 76% 16%');
  assert.ok(
    /min-height\s*:\s*min\(440px\s*,\s*calc\(100dvh\s*-\s*390px\)\)/i.test(shellHtml)
    && /max-height\s*:\s*min\(480px\s*,\s*calc\(100dvh\s*-\s*390px\)\)/i.test(shellHtml),
    '#923 [A-P1-02]: cinema-wide 必须配置 1280x800 首屏锁底 min(440px, calc(100dvh - 390px)) 与 max-height: min(480px, calc(100dvh - 390px))',
  );
  assert.ok(/width\s*:\s*53%\s*;\s*max-width\s*:\s*53%/i.test(shellHtml), 'cinema-wide 左栏必须严格收敛至 53%');
  assert.ok(
    shellHtml.includes(':not([data-tab="inventory"]):not([data-tab="plot"]) .ks-status-scroll')
    && shellHtml.includes(':not([data-tab="inventory"]):not([data-tab="plot"]) .custom-ks-status-scroll'),
    'cinema-wide 左栏必须豁免 inventory 与 plot 页签（双写 .ks-*/.custom-ks-*）',
  );
  assert.ok(/linear-gradient\(90deg\s*,\s*rgba\(7,11,22,\.86\)/i.test(shellHtml), 'cinema-wide 必须配置左侧定向渐变衬底 (.86 -> 0)');
  assert.ok(/grid-template-columns\s*:\s*repeat\(3\s*,\s*minmax\(0\s*,\s*1fr\)\)/i.test(shellHtml), 'cinema-wide 必须收拢好感/信任/情欲为一行三列紧凑网格');
  assert.ok(/font-size\s*:\s*10\.5px/i.test(shellHtml) && /font-size\s*:\s*9\.5px/i.test(shellHtml), '#923 [A-P2-01]: cinema-wide 指标卡必须含 10.5px/9.5px 呼吸感字号');
  assert.ok(/rgba\(148,163,184,\.16\)/.test(shellHtml) && /width\s*:\s*4px/.test(shellHtml), '#923 [A-P2-02]: cinema-wide 滚动条必须为 4px 极细低干扰 (.16)');
  assert.ok(
    /\[data-ks-stage-mode="cinema-wide"\]\[data-ui-visible="true"\]\s+\[data-field="portraitStage"\]::before[\s\S]*?display\s*:\s*none\s*!important/i.test(shellHtml),
    'cinema-wide 必须隐藏 ::before 模糊暗底',
  );

  // Dual-written mobile-hero + 390px footer lock + monotonic pure-art cascade
  assert.ok(
    shellHtml.includes('.ks-status-root[data-ks-stage-mode="mobile-hero"]') && shellHtml.includes('.custom-ks-status-root[data-ks-stage-mode="mobile-hero"]'),
    'status-bar-shell.html 必须双写 .ks-* 与 .custom-ks-* 的 mobile-hero 规则',
  );
  assert.ok(/height\s*:\s*204px\s*;\s*min-height\s*:\s*196px/i.test(shellHtml), 'mobile-hero 顶部赏图视窗高度必须为 204px');
  assert.ok(/height\s*:\s*192px\s*;\s*min-height\s*:\s*186px/i.test(shellHtml), 'mobile-hero <=400px 视窗高度必须为 192px');
  assert.ok(/object-position\s*:\s*50%\s+8%/i.test(shellHtml), 'mobile-hero 竖版立绘必须聚焦头部 object-position: 50% 8%');
  assert.ok(/calc\(100dvh\s*-\s*210px\)/i.test(shellHtml), '390px 移动端必须保留 Flexbox 锁底 4 Tab 规则 calc(100dvh - 210px)');
  assert.equal((shellHtml.match(/data-ks-tab="/g) || []).length, 4, '底栏必须精确保留 4 个 Tab');

  const idxCinema = shellHtml.indexOf('[data-ks-stage-mode="cinema-wide"]');
  const idxMobile = shellHtml.indexOf('[data-ks-stage-mode="mobile-hero"]');
  const idxPureArt = shellHtml.indexOf('.ks-status-root[data-ui-visible="false"],.custom-ks-status-root[data-ui-visible="false"]{');
  assert.ok(idxCinema > 0 && idxMobile > idxCinema && idxPureArt > idxMobile, '纯赏图 [data-ui-visible="false"] 规则必须严格排在 cinema-wide 与 mobile-hero 之后以保持单调级联');
});

test('Stage v0.3.8 Shift-Left 永久护栏 (#953 组⑥): 白银之城 14 项客观勘误清零(零督察/零弑君者/零摄政首相/零麻醉弹/零起死回生)与 0201 前后半幕 EJS 防剧透隔离', () => {
  const ERRATA_BANNED_RE = /督察|弑君者|摄政首相|麻醉弹|起死回生|共享余命/;
  const PROHIBITION_LINE_RE = /严禁|禁止|禁用|绝无|彻底删除|彻底废除|禁称|非代谢|并非|而非|不可/;

  // 1. Strict ZERO hits in Silver Palace registry, world/char JSON manifests, ALL 43 SP character .md files, and core scripts 01/02/04!
  const strictZeroFiles = [
    path.join(SRC_DIR, 'registry', 'worlds', 'silver-palace.mjs'),
    path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', 'world-entries.json'),
    path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', 'char-entries.json'),
    path.join(SRC_DIR, 'scripts', '01_ks_opening.js'),
    path.join(SRC_DIR, 'scripts', '02_ks_console.js'),
    path.join(SRC_DIR, 'scripts', '04_ks_phone.js'),
    ...walkTextFiles(path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', 'characters')),
  ];
  const strictViolations = [];
  for (const fp of strictZeroFiles) {
    const content = fs.readFileSync(fp, 'utf8');
    const rel = path.relative(PROJECT_ROOT, fp);
    const m = content.match(ERRATA_BANNED_RE);
    if (m) strictViolations.push(`${rel} 命中淘汰旧口径: ${m[0]}`);
  }
  assert.deepEqual(strictViolations, [], `白银之城注册表/角色档案/脚本严禁残存 14 项勘误淘汰旧词：\n${strictViolations.join('\n')}`);

  // 2. Non-character SP worldbook entries (chapters/rules/resources/locations): ZERO non-prohibition hits!
  const spOtherDirs = ['chapters', 'rules', 'resources', 'locations']
    .map(d => path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', d))
    .filter(d => fs.existsSync(d));
  const narrativeViolations = [];
  for (const dir of spOtherDirs) {
    for (const fp of walkTextFiles(dir)) {
      const rel = path.relative(PROJECT_ROOT, fp);
      const lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (ERRATA_BANNED_RE.test(line) && !PROHIBITION_LINE_RE.test(line)) {
          narrativeViolations.push(`${rel}:${idx + 1}: ${line.trim().slice(0, 80)}`);
        }
      });
    }
  }
  assert.deepEqual(narrativeViolations, [], `白银之城章节/规则/地点非禁令行严禁使用已勘误旧口径：\n${narrativeViolations.join('\n')}`);

  // 3. Verify 0201 retains <% if (!_spCh2Unlocked) %> spoiler isolation & renders cleanly in Ch2 locked vs Ch3 unlocked!
  const ch201 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'worlds', 'silver-palace', 'chapters', '0201_id201_SP-C02_第一章_焚尽灰姑娘.md'),
    'utf8',
  );
  assert.ok(ch201.includes('<% if (!_spCh2Unlocked) { %>') || ch201.includes('_spCh2Unlocked'), '0201 必须保留 _spCh2Unlocked 前后半幕防剧透 EJS 门控');
  const common0010 = fs.readFileSync(
    path.join(SRC_DIR, 'worldbook', 'core', 'variables', '0010_id10_公共函数.md'),
    'utf8',
  );
  const runCh201 = statData => {
    const scope = {
      getvar: key => (key === 'stat_data' ? statData : undefined),
      define: (k, v) => { scope[k] = v; },
    };
    renderSimpleEjsTemplate(common0010, scope);
    return renderSimpleEjsTemplate(ch201, scope);
  };
  const lockedOut = runCh201({
    世界: { 作品ID: 'silver-palace', 章节号: 2, 模式: '主线' },
    控制: { 自由模式: false },
    剧情状态: { 当前节点: '莫格街初访' },
  });
  assert.ok(lockedOut.length > 1000, '0201 锁定态应正常渲染一～三幕剧情');
  assert.equal(lockedOut.includes('第六幕') || lockedOut.includes('UVW 地下车间'), false, '0201 锁定态严禁泄露第四～六幕剧透');

  const unlockedOut = runCh201({
    世界: { 作品ID: 'silver-palace', 章节号: 3, 模式: '主线' },
    控制: { 自由模式: false },
    剧情状态: { 当前节点: '终局摊牌' },
  });
  assert.ok(unlockedOut.includes('非代谢神经电击拘束弹'), '0201 解锁态应包含校准后的非代谢神经电击拘束弹口径');
});

test('Stage v0.3.9 Shift-Left 永久回归 (#1004 组⑤⑦): Gate H validatePortraitVariants 全量正反对抗门禁 + status-bar-shell 双写 CSS/老板键/胶片条与 P2-2 14px 渐隐遮罩', () => {
  const snapshot = registryMod.getCompiledRegistrySnapshot();

  // 1. Positive live gate: 82 chars / 468 variants / 115 unsafe / 9 masked / 0 errors
  const pvOk = validatePortraitVariants(snapshot);
  assert.deepEqual(pvOk.errors, [], `真实 v0.3.9 快照必须 0 错误通过 validatePortraitVariants：${pvOk.errors.join('; ')}`);
  assert.equal(pvOk.variantCharacterCount, 82, '多差分角色总数必须为 82');
  assert.equal(pvOk.totalVariants, 468, '四世界 portraitVariants 总数必须为 468');
  assert.equal(pvOk.unsafeVariants, 115, '私密 (safe:false) 变体总数必须为 115');
  assert.equal(pvOk.maskedVariants, 9, '女管理员戴面具 (masked:true) 变体总数必须为 9');

  // 2. Negative adversarial mutations MUST all be rejected by validatePortraitVariants!
  const negCases = [
    [
      'intimate_s2 误标 safe:true 必拦',
      s => {
        const hit = s.characters['SP-CHAR-CINDERELLA-001'].portraitVariants.find(v => v.group === 'intimate_s2');
        hit.safe = true;
      },
    ],
    [
      'MT-CHAR-SYLPHY-001 幼年形态挂载变体必拦',
      s => {
        s.characters['MT-CHAR-SYLPHY-001'].portraitVariants[0].formScope = '幼年';
      },
    ],
    [
      'MT-CHAR-SYLPHY-001 菲兹学长形态挂载变体必拦',
      s => {
        s.characters['MT-CHAR-SYLPHY-001'].portraitVariants[0].formScope = '菲兹学长';
      },
    ],
    [
      'MT-CHAR-ERIS-001 少年旅途形态挂载变体必拦',
      s => {
        s.characters['MT-CHAR-ERIS-001'].portraitVariants[0].formScope = '少年旅途';
      },
    ],
    [
      'MT-CHAR-NANAHOSHI-001 白面具形态挂载变体必拦',
      s => {
        s.characters['MT-CHAR-NANAHOSHI-001'].portraitVariants[0].formScope = '白面具';
      },
    ],
    [
      'SP-CHAR-CINDERELLA-001 灰姑娘变体串入厄什栗 formScope 必拦',
      s => {
        const cindVar = s.characters['SP-CHAR-CINDERELLA-001'].portraitVariants.find(v => v.id.startsWith('sp_cinderella'));
        cindVar.formScope = '厄什栗';
      },
    ],
    [
      'EF-CHAR-ENDMIN-F-001 缺失 6 对 pairKey 之一 (s2_masked) 必拦',
      s => {
        s.characters['EF-CHAR-ENDMIN-F-001'].portraitVariants = s.characters['EF-CHAR-ENDMIN-F-001'].portraitVariants.filter(
          v => v.id !== 'ef_endministrator_f_s2_masked',
        );
      },
    ],
    [
      'EF-CHAR-ENDMIN-F-001 collar/undress 丢失 masked:true 必拦',
      s => {
        const collar = s.characters['EF-CHAR-ENDMIN-F-001'].portraitVariants.find(v => v.id === 'ef_endministrator_f_collar');
        collar.masked = false;
      },
    ],
  ];
  for (const [label, mutate] of negCases) {
    const mutated = structuredClone(snapshot);
    mutate(mutated);
    const res = validatePortraitVariants(mutated);
    assert.ok(res.errors.length >= 1, `Gate H 对抗负例未拦截：${label}`);
  }

  // 3. status-bar-shell.html v0.3.9 dual-written CSS & DOM contract + P2-2 14px bottom fade mask
  const shellHtml = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
  for (const token of [
    'data-ks-safe-mode="false"',
    '[data-ks-safe-mode="true"] [data-ks-safe="false"]',
    'data-ks-status-action="toggle-safe-mode"',
    '.ks-variant-stage-dock',
    '.custom-ks-variant-stage-dock',
    '.ks-variant-capsule',
    '.custom-ks-variant-capsule',
    '.ks-variant-mask-btn',
    '.custom-ks-variant-mask-btn',
    '.ks-variant-popover',
    '.custom-ks-variant-popover',
    '.ks-lightbox-filmstrip',
    '.custom-ks-lightbox-filmstrip',
  ]) {
    assert.ok(shellHtml.includes(token), `status-bar-shell.html 必须包含 v0.3.9 契约片段：${token}`);
  }
  assert.ok(
    /mask-image\s*:\s*linear-gradient\([^)]*calc\(100%\s*-\s*14px\)/i.test(shellHtml),
    '组⑦(P2-2): status-bar-shell.html cinema-wide 左栏必须包含 14px 底缘柔隐遮罩',
  );
  assert.equal(/position\s*:\s*fixed/i.test(shellHtml), false, 'status-bar-shell.html 严禁出现 position:fixed');
});

test('Stage v0.3.9 Round 2 永久回归 (#1022 A-P1-1/A-P2-1/B-P2-3): status-bar-shell 与 02_ks_console 三保险 CSS 双写一致(安全钮第2位/480px右14px渐隐/mobile-hero不换行/选单头不折行/选单底12px渐隐/双角标容器)', () => {
  const shellHtml = fs.readFileSync(path.join(SRC_DIR, 'ui', 'templates', 'status-bar-shell.html'), 'utf8');
  const consoleSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '02_ks_console.js'), 'utf8');

  // 1. A-P1-1: safeModeBtn is strictly the 2nd button inside .ks-status-quick-actions in status-bar-shell.html
  const quickMatch = shellHtml.match(/<div\s+class="ks-status-quick-actions"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(quickMatch, 'status-bar-shell.html 必须包含 .ks-status-quick-actions 工具栏');
  const btnTags = quickMatch[1].match(/<button\b[^>]*>/g) || [];
  assert.ok(btnTags.length >= 2, '.ks-status-quick-actions 至少包含 2 枚按钮');
  assert.ok(btnTags[1].includes('data-field="safeModeBtn"'), `A-P1-1: safeModeBtn 必须为 .ks-status-quick-actions 第 2 枚按钮，实际第 2 枚：${btnTags[1]}`);

  // 2. Both status-bar-shell.html AND 02_ks_console.js triple-insurance CSS mirror all Round 2 rules!
  for (const [name, content] of [
    ['status-bar-shell.html', shellHtml],
    ['02_ks_console.js', consoleSrc],
  ]) {
    assert.ok(
      /\.ks-variant-popover-head,\.custom-ks-variant-popover-head\{[^}]*flex-wrap:nowrap/.test(content),
      `A-P2-1 (${name}): .ks-variant-popover-head 必须声明 flex-wrap:nowrap 防折行`,
    );
    assert.ok(
      /\.ks-variant-popover-body,\.custom-ks-variant-popover-body\{[^}]*calc\(100%\s*-\s*12px\)/.test(content),
      `A-P2-1 (${name}): .ks-variant-popover-body 必须含底缘 12px 渐隐遮罩`,
    );
    assert.ok(
      content.includes('.ks-lightbox-thumb-badges,.custom-ks-lightbox-thumb-badges'),
      `B-P2-3 (${name}): 必须双写 .ks-lightbox-thumb-badges 与 .custom-ks-lightbox-thumb-badges 防角标叠压`,
    );
    assert.ok(
      /@media\s*\(max-width:480px\)\{[\s\S]*?\.ks-role-mobile-hero-actions[\s\S]*?flex-wrap:nowrap/.test(content),
      `A-P1-1 (${name}): @media (max-width:480px) 必须包含 .ks-role-mobile-hero-actions flex-wrap:nowrap`,
    );
    assert.ok(
      /@media\s*\(max-width:480px\)\{[\s\S]*?\.ks-status-quick-actions[\s\S]*?linear-gradient\(to right,\s*#000 calc\(100%\s*-\s*14px\)/.test(content),
      `A-P1-1 (${name}): @media (max-width:480px) 必须包含 .ks-status-quick-actions 右侧 14px 横滑渐隐遮罩`,
    );
  }
});
