import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleCardFromSrc } from '../build.mjs';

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
  // Literal / plain pattern in ST Regex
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

test('正则清单与打包产物校验：精确 12 条局部正则且全部可编译、UUID 唯一', async () => {
  const { rules } = loadRegexManifestAndRules();
  assert.equal(rules.length, 12, 'src/regex/manifest.json 必须精确包含 12 条正则');

  const ids = new Set(rules.map(r => r.id));
  assert.equal(ids.size, 12, '12 条正则的 UUID 必须全部唯一');

  const { card, stats } = await assembleCardFromSrc(SRC_DIR);
  const cardRegexes = card?.data?.extensions?.regex_scripts || [];
  assert.equal(cardRegexes.length, 12, 'build.mjs 组装产出的角色卡必须精确包含 12 条正则');
  assert.equal(stats.regexScripts, 12);
  assert.equal(card?.data?.name, 'KinderSurprise');
  assert.equal(card?.data?.extensions?.world, 'KinderSurprise');
});

test('正则 #0~#4：状态栏隐藏/渲染 与 <UpdateVariable>/<update> 流式/闭合美化（严禁裸 CSS 前缀）', () => {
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
  assert.ok(quickBtnIdx > 0 && restoreHideIdx > quickBtnIdx, 'Shift-Left #43-3: .ks-status-ui-restore{display:none} 必须位于 .ks-status-quick-button 之后，防止常态下错误显示恢复按钮');
  assert.ok(restoreShowIdx > restoreHideIdx, 'Shift-Left #43-3: [data-ui-visible="false"] .ks-status-ui-restore 必须位于隐藏规则之后');
  assert.ok(renderedStatus.includes('.ks-status-tab[aria-selected="true"]'), 'Shift-Left #43-3: 激活态页签必须使用 [aria-selected="true"] 属性选择器兼容 ST custom- 前缀');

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

  // Negative fixture: unrelated div stays untouched
  const normalDiv = '<div class="story-box">普通段落</div>';
  assert.equal(normalDiv.replace(r5.regex, r5.replaceString), normalDiv);
  assert.equal(normalDiv.replace(r9.regex, r9.replaceString), normalDiv);
});

test('正则 #6/#7/#8/#10/#11：演出微章、委托勋带、论坛隐藏、快捷选项与 minDepth=1 过往楼层清理', () => {
  const { rules } = loadRegexManifestAndRules();
  const r6 = rules[6];
  const r7 = rules[7];
  const r8 = rules[8];
  const r10 = rules[10];
  const r11 = rules[11];

  // #6 <ks_whisper> / <ks_omen>
  const wIn = '<ks_whisper speaker="露娜" mood="微笑">记得先校准奇趣终端哦。</ks_whisper>';
  const wOut = wIn.replace(r6.regex, r6.replaceString);
  assert.ok(wOut.includes('ks-whisper') && wOut.includes('露娜') && wOut.includes('记得先校准奇趣终端哦'), '#6 应渲染伴侣私语微章');
  const oIn = '<ks_omen mood="星流微颤">外环观测廊传来了轻响。</ks_omen>';
  const oOut = oIn.replace(r6.regex, r6.replaceString);
  assert.ok(oOut.includes('ks-whisper') && oOut.includes('外环观测廊传来了轻响'), '#6 应渲染命运预兆微章');
  assert.equal('普通台词不含标签'.replace(r6.regex, r6.replaceString), '普通台词不含标签');

  // #8 <ks_bounty_done>
  const bSelf = '<ks_bounty_done id="DEMO-BNT-001" title="校准迎宾广场三号星轨信标"/>';
  assert.ok(bSelf.replace(r8.regex, r8.replaceString).includes('ks-bounty-ribbon'), '#8 应渲染自闭合委托勋带');
  const bPaired = '<ks_bounty_done id="DEMO-BNT-002" title="护送棱镜试制品">完成</ks_bounty_done>';
  assert.ok(bPaired.replace(r8.regex, r8.replaceString).includes('ks-bounty-ribbon'), '#8 应渲染配对委托勋带');
  assert.equal('普通委托文本'.replace(r8.regex, r8.replaceString), '普通委托文本');

  // #10 <ks_forum_seed>
  const fSelf = '正文前\n<ks_forum_seed board="demo_plaza" title="新帖"/>\n正文后';
  assert.equal(fSelf.replace(r10.regex, r10.replaceString).includes('ks_forum_seed'), false, '#10 必须隐藏自闭合论坛联动标签');
  const fPaired = '正文前\n<ks_forum_seed board="demo_plaza">帖子正文</ks_forum_seed>\n正文后';
  assert.equal(fPaired.replace(r10.regex, r10.replaceString).includes('ks_forum_seed'), false, '#10 必须隐藏配对论坛联动标签');

  // #11 <ks_options> / <selection>
  const optIn = '<ks_options>\n1. 前往奇趣工坊\n2. 查看终端委托\n</ks_options>';
  assert.ok(optIn.replace(r11.regex, r11.replaceString).includes('ks-qopt'), '#11 应渲染 <ks_options> 折叠胶囊');
  const selIn = '<selection>\n1. 选项甲\n2. 选项乙\n</selection>';
  assert.ok(selIn.replace(r11.regex, r11.replaceString).includes('ks-qopt'), '#11 应兼容 <selection> 折叠胶囊');
  assert.equal('普通列表 1. 甲 2. 乙'.replace(r11.regex, r11.replaceString), '普通列表 1. 甲 2. 乙');

  // #7 minDepth=1 过往楼层隐藏全部 6 类控制标签
  assert.equal(r7.minDepth, 1, '#7 minDepth 必须为 1');
  assert.equal(r7.promptOnly, true);
  const pastFloor = [
    '这是正文段落。',
    wIn,
    oIn,
    bSelf,
    '<ks_forum_seed board="demo_plaza" title="t"/>',
    optIn,
    selIn,
    '正文结尾。',
  ].join('\n');
  const strippedPast = pastFloor.replace(r7.regex, r7.replaceString);
  assert.ok(strippedPast.includes('这是正文段落。') && strippedPast.includes('正文结尾。'), '#7 必须保留正文');
  for (const tag of ['ks_whisper', 'ks_omen', 'ks_bounty_done', 'ks_forum_seed', 'ks_options', 'selection']) {
    assert.equal(strippedPast.includes(tag), false, `#7 必须剥离过往楼层的 <${tag}> 标签`);
  }
});

test('ReDoS 线性时间基准：12 条正则在 5,000+ 字符对抗输入下每条必须 < 50ms', () => {
  const { rules } = loadRegexManifestAndRules();
  const adversarialPayloads = [
    '<UpdateVariable>' + 'a'.repeat(5000),
    '<update>' + '<UpdateVariable>'.repeat(400) + 'x'.repeat(2000),
    '<div id="ks-opening-shell" ' + 'data-x="1" '.repeat(300) + '>' + '<div>'.repeat(500) + 'a'.repeat(2000),
    '<ks_whisper ' + 'foo="bar" '.repeat(500) + '>' + 'x'.repeat(5000),
    '<ks_bounty_done ' + 'id="1" '.repeat(500) + '>' + 'y'.repeat(5000),
    '<ks_forum_seed ' + 'a="b" '.repeat(500) + '>' + 'z'.repeat(5000),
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

test('全仓静态安全门：0 innerHTML、0 eval/new Function、0 篡改正则白名单、0 蓝本/外链/隐私路径泄漏、00_mvu_loader 单源铁律', () => {
  const allSrcFiles = walkTextFiles(SRC_DIR);
  assert.ok(allSrcFiles.length >= 30, '应扫描 src/ 下全部文本源文件');

  // 1. Single-source MVU loader iron rule
  const loaderSrc = fs.readFileSync(path.join(SRC_DIR, 'scripts', '00_mvu_loader.js'), 'utf8').trim();
  assert.equal(
    loaderSrc,
    "import 'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js';",
    '00_mvu_loader.js 必须严格保持单源 MagVarUpdate 导入铁律',
  );

  // 2. Scan ALL src/ files for High security / leak findings
  const highFindings = [];
  const rules = [
    { name: 'innerHTML/outerHTML/insertAdjacentHTML', re: /\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\s*\(|document\.write\s*\(/, exts: new Set(['.js', '.mjs']) },
    { name: 'eval/new Function', re: /\beval\s*\(|\bnew\s+Function\s*\(/, exts: new Set(['.js', '.mjs']) },
    { name: 'ensureCardRegexAllowed/character_allowed_regex', re: /ensureCardRegexAllowed|character_allowed_regex/, exts: null },
    { name: 'Xenoblade/external image leak', re: /xbw-|__XBW_|xenoblade-world:|pic\.91qubaobao\.com|wikia\.nocookie|诺彭金币|核心水晶|御刃者契合度|aegis_whisper|monado_vision/i, exts: null },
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
});

test('Shift-Left 回归 (#50/#51): 全部脚本 position:fixed 规则严禁依赖 inset / 裸 bottom / 纵向 %（兼容 ST 1.19.1 移动端 html height:0）', () => {
  const inspectFixedCssBlocks = (sourceText, label) => {
    const blocks = [];
    const violations = [];
    // Normalize JS template interpolations like #${FAB_ID} -> #VAR so selector capture stays intact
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

  // Self-check: verify detector catches all 3 known #50 regression shapes AND accepts valid dvh rule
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
    allBlocks.length >= 6,
    `应扫描到至少 6 个 position:fixed 规则块（Console 4 含 #ks-lightbox-overlay + Phone >=2），实际仅扫描到 ${allBlocks.length} 个`,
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

  // (a) Z-index hierarchy: Console overlay & Lightbox strictly above #ks-phone-fab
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

  // (b) Inventory .ks-inv-item horizontal row layout after & higher-specificity than .ks-list-row
  const listRowIdx = consoleSrc.search(/\.ks-list-row\s*\{[^}]*flex-direction\s*:\s*column/i);
  const invItemIdx = consoleSrc.search(/\.ks-list-row\.ks-inv-item[^{]*\{[^}]*flex-direction\s*:\s*row/i);
  assert.ok(listRowIdx > 0, '应定位到 .ks-list-row 的 column 规则');
  assert.ok(
    invItemIdx > listRowIdx,
    'Shift-Left #87-1: .ks-list-row.ks-inv-item{flex-direction:row} 必须位于 .ks-list-row 之后且具备更高优先级，防止物品卡被拉高留白',
  );

  // (c) Wish-Track odds badge uses .is-wide & zero 140px truncation on base .ks-p-pill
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
