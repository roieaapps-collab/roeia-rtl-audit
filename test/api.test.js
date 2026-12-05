import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { auditFiles, auditSource, RULES } from '../src/index.js';

test('api: auditSource returns the contract shape', () => {
  const r = auditSource('.a{margin-left:1px}', { filename: 'a.css' });
  assert.deepEqual(Object.keys(r).sort(), ['findings', 'grade', 'score']);
  assert.equal(r.findings.length, 1);
  assert.deepEqual(
    Object.keys(r.findings[0]).sort(),
    ['column', 'fixHint', 'fixable', 'line', 'message', 'ruleId', 'severity']
  );
  assert.equal(r.findings[0].line, 1);
  assert.equal(r.findings[0].column, 4);
});

test('api: findings carry 1-based line/column across lines', () => {
  const r = auditSource('.a{}\n.b{\n  margin-left:1px;\n}', { filename: 'a.css' });
  assert.equal(r.findings[0].line, 3);
  assert.equal(r.findings[0].column, 3);
});

test('api: RULES metadata lists all 25 contract rules with unique ids', () => {
  assert.equal(RULES.length, 25);
  assert.equal(new Set(RULES.map((r) => r.id)).size, 25);
  for (const id of [
    'css/physical-margin', 'css/physical-padding', 'css/physical-position',
    'css/physical-border', 'css/physical-radius', 'css/text-align', 'css/float',
    'css/transform-translate', 'css/letter-spacing-arabic', 'css/font-arabic',
    'html/missing-dir', 'html/missing-lang', 'html/lang-dir-mismatch',
    'html/physical-attr', 'html/bidi-isolation', 'html/icon-direction',
    'tw/physical-spacing', 'tw/physical-position', 'tw/text-align', 'tw/border',
    'tw/rounded', 'tw/space-divide', 'tw/translate',
    'js/physical-style', 'js/dir-ltr-arabic',
  ]) {
    assert.ok(RULES.some((r) => r.id === id), `missing rule ${id}`);
  }
  for (const r of RULES) {
    assert.ok(['error', 'warn', 'info'].includes(r.severity));
    assert.equal(typeof r.fixable, 'boolean');
    assert.ok(r.description.length > 0 && r.fixHint.length > 0);
  }
});

test('api: auditFiles aggregates a directory with totals', async () => {
  const dir = new URL('./fixtures/', import.meta.url).pathname;
  const report = await auditFiles([dir]);
  assert.equal(report.files.length, 8);
  assert.equal(report.totals.files, 8);
  assert.ok(report.totals.errors >= 2);
  assert.ok(report.totals.findings > 0);
  assert.equal(
    report.totals.findings,
    report.totals.errors + report.totals.warnings + report.totals.infos
  );
  const clean = report.files.find((f) => f.path.endsWith('clean.css'));
  assert.equal(clean.score, 100);
});

test('api: auditFiles honors --ext style filtering and explicit files', async () => {
  const dir = new URL('./fixtures/', import.meta.url).pathname;
  const cssOnly = await auditFiles([dir], { ext: ['.css'] });
  assert.equal(cssOnly.files.length, 3);
  const explicit = await auditFiles([dir + 'styles.js']);
  assert.equal(explicit.files.length, 1);
});

test('api: auditFiles rejects on a missing path', async () => {
  await assert.rejects(() => auditFiles(['/definitely/not/here-rtl-audit']));
});

test('api: CommonJS build exposes the same API', () => {
  const require = createRequire(import.meta.url);
  const cjs = require('../dist/index.cjs');
  assert.equal(typeof cjs.auditSource, 'function');
  assert.equal(typeof cjs.fixSource, 'function');
  assert.equal(typeof cjs.auditFiles, 'function');
  assert.equal(cjs.RULES.length, 25);
  const r = cjs.auditSource('.a{margin-left:1px}', { filename: 'a.css' });
  assert.equal(r.findings[0].ruleId, 'css/physical-margin');
  const fixed = cjs.fixSource('.a{margin-left:1px}', { filename: 'a.css' });
  assert.equal(fixed.code, '.a{margin-inline-start:1px}');
});
