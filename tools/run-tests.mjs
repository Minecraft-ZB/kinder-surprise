import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TESTS_DIR = path.join(__dirname, 'tests');

const SUITES = [
  {
    id: 'character-parser',
    label: '角色标准格式 v1 解析器（275 份四世界档案全检）',
    file: path.join(TESTS_DIR, 'test-character-parser.mjs'),
  },
  {
    id: 'opening-and-zod',
    label: 'Zod Schema、MVU 桥、双域名媒体与开局大厅',
    file: path.join(TESTS_DIR, 'test-opening-and-zod.mjs'),
  },
  {
    id: 'console-ui',
    label: '控制台、状态栏、多世界隔离与 D-01/D-03/D-11 回归',
    file: path.join(TESTS_DIR, 'test-console-ui.mjs'),
  },
  {
    id: 'phone-apps',
    label: '通讯终端 8 应用、钱包账单、反向跨界池与概率调优',
    file: path.join(TESTS_DIR, 'test-phone-apps.mjs'),
  },
  {
    id: 'economy',
    label: '共享经济标尺、精确小数信用点、多世界换汇与资产周期收租',
    file: path.join(TESTS_DIR, 'test-economy.mjs'),
  },
  {
    id: 'regex-and-security',
    label: '12 条局部正则、ReDoS 基准与 Stage 3.1 四世界安全门',
    file: path.join(TESTS_DIR, 'test-regex-and-security.mjs'),
  },
  {
    id: 'cloud-loader',
    label: 'v0.4.0 云端热更新 Loader、紧凑注册表水合、Zod IIFE 与灯箱 P2 回归',
    file: path.join(TESTS_DIR, 'test-cloud-loader.mjs'),
  },
  {
    id: 'cloud-worldbook',
    label: 'v0.4.1 云端世界书分片编解码、按需挂载、防切卡双锁与移动端灯箱回归',
    file: path.join(TESTS_DIR, 'test-cloud-worldbook.mjs'),
  },
  {
    id: 'v042-statusbar-sanitization',
    label: 'v0.4.2 状态栏方案 A、吸顶角色轨、导演括号清洗、多形态联动、SP-C01 时间线与雾宁 3D 服饰回归',
    file: path.join(TESTS_DIR, 'test-v042-statusbar-and-sanitization.mjs'),
  },
  {
    id: 'v043-3d-outfit-calibration',
    label: 'v0.4.3 四世界 107 位女角色 3D 服饰三端对齐、15 人 31 形态联动、古科性别勘误与幂等校验',
    file: path.join(TESTS_DIR, 'test-v043-3d-outfit-calibration.mjs'),
  },
  {
    id: 'v044-freedom-and-legacy-wb',
    label: 'v0.4.4 假印章/老书自愈、MVU 三方衣着热迁移、无职前情洁净全链路、四世界自由度与 Loader 边角守卫回归',
    file: path.join(TESTS_DIR, 'test-v044-freedom-and-legacy-wb.mjs'),
  },
];

function parseTapMetrics(output) {
  const lines = String(output || '').split(/\r?\n/);
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let totalFromFooter = null;
  let passFromFooter = null;
  let failFromFooter = null;
  let skipFromFooter = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#\s*tests\s+(\d+)/i.test(trimmed)) {
      totalFromFooter = Number(trimmed.match(/(\d+)/)[1]);
    } else if (/^#\s*pass\s+(\d+)/i.test(trimmed)) {
      passFromFooter = Number(trimmed.match(/(\d+)/)[1]);
    } else if (/^#\s*fail\s+(\d+)/i.test(trimmed)) {
      failFromFooter = Number(trimmed.match(/(\d+)/)[1]);
    } else if (/^#\s*skipped\s+(\d+)/i.test(trimmed)) {
      skipFromFooter = Number(trimmed.match(/(\d+)/)[1]);
    } else if (/^ok\s+\d+\s+-/.test(trimmed)) {
      if (/#\s*SKIP\b/i.test(trimmed)) skipped++;
      else passed++;
    } else if (/^not ok\s+\d+\s+-/.test(trimmed)) {
      failed++;
    }
  }

  return {
    total: totalFromFooter ?? (passed + failed + skipped),
    passed: passFromFooter ?? passed,
    failed: failFromFooter ?? failed,
    skipped: skipFromFooter ?? skipped,
  };
}

function main() {
  const args = process.argv.slice(2);
  const verbose = args.includes('--verbose') || args.includes('-v');
  const filters = args.filter(a => !a.startsWith('-'));

  const selected = filters.length > 0
    ? SUITES.filter(s => filters.some(f => s.id.includes(f) || path.basename(s.file).includes(f)))
    : SUITES;

  if (selected.length === 0) {
    console.error(`未匹配到测试套件：${filters.join(', ')}`);
    process.exit(1);
  }

  console.log('====================================================================');
  console.log('KinderSurprise 多世界离线自动化测试套件（v0.4.4）');
  console.log('====================================================================');

  const results = [];
  let grandTotal = 0;
  let grandPassed = 0;
  let grandFailed = 0;
  let grandSkipped = 0;
  let anySuiteFailed = false;
  const startedAll = performance.now();

  for (const suite of selected) {
    if (!fs.existsSync(suite.file)) {
      anySuiteFailed = true;
      results.push({ suite, ok: false, total: 0, passed: 0, failed: 1, skipped: 0, ms: 0, stderr: `文件不存在：${suite.file}` });
      console.log(`✗ [${suite.id}] ${suite.label} — 缺少测试文件`);
      continue;
    }

    const t0 = performance.now();
    const proc = spawnSync(process.execPath, ['--test', '--test-reporter=tap', suite.file], {
      encoding: 'utf8',
      env: { ...process.env, NODE_NO_WARNINGS: '1' },
      maxBuffer: 10 * 1024 * 1024,
    });
    const ms = Math.round(performance.now() - t0);
    const metrics = parseTapMetrics(proc.stdout);
    const ok = proc.status === 0 && metrics.failed === 0 && metrics.total > 0;
    if (!ok) anySuiteFailed = true;

    grandTotal += metrics.total;
    grandPassed += metrics.passed;
    grandFailed += ok ? 0 : Math.max(1, metrics.failed);
    grandSkipped += metrics.skipped;

    results.push({ suite, ok, ...metrics, ms, stdout: proc.stdout, stderr: proc.stderr, status: proc.status });
    const icon = ok ? '✓' : '✗';
    console.log(`${icon} [${suite.id}] ${suite.label} — 通过 ${metrics.passed}/${metrics.total}，失败 ${metrics.failed}，跳过 ${metrics.skipped} (${ms}ms)`);

    if (!ok || verbose) {
      if (proc.stdout?.trim()) {
        console.log('--- 测试输出 (stdout) ---');
        console.log(proc.stdout.trim());
      }
      if (proc.stderr?.trim()) {
        console.log('--- 错误输出 (stderr) ---');
        console.log(proc.stderr.trim());
      }
      console.log('-------------------------');
    }
  }

  const totalMs = Math.round(performance.now() - startedAll);
  const passedSuites = results.filter(r => r.ok).length;

  console.log('====================================================================');
  console.log(`测试汇总：套件 ${passedSuites}/${results.length} 通过 | 用例通过 ${grandPassed}/${grandTotal} | 失败 ${grandFailed} | 跳过 ${grandSkipped} | 耗时 ${totalMs}ms`);
  console.log('====================================================================');

  process.exit(anySuiteFailed ? 1 : 0);
}

main();
