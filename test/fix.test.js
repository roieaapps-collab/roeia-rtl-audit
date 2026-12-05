import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { auditSource, fixSource } from '../src/index.js';

const fixturesDir = new URL('./fixtures/', import.meta.url);
const fixtureNames = readdirSync(fixturesDir).sort();
const read = (name) => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('fix: idempotent on every fixture (fix(fix(x)) === fix(x))', () => {
  for (const name of fixtureNames) {
    const code = read(name);
    const once = fixSource(code, { filename: name });
    const twice = fixSource(once.code, { filename: name });
    assert.equal(twice.code, once.code, `not idempotent for ${name}`);
    assert.equal(twice.fixedCount, 0, `second fix still applied edits for ${name}`);
  }
});

test('fix: roundtrip — fixable findings gone and score improves', () => {
  const code = read('broken.css');
  const before = auditSource(code, { filename: 'broken.css' });
  const fixed = fixSource(code, { filename: 'broken.css' });
  assert.ok(fixed.fixedCount > 0);
  assert.ok(fixed.remainingFindings.every((f) => !f.fixable));
  assert.ok(fixed.score > before.score, `${fixed.score} should beat ${before.score}`);
  const after = auditSource(fixed.code, { filename: 'broken.css' });
  assert.deepEqual(after.findings, fixed.remainingFindings);
});

test('fix: only unfixable findings remain for broken.html', () => {
  const fixed = fixSource(read('broken.html'), { filename: 'broken.html' });
  const remaining = new Set(fixed.remainingFindings.map((f) => f.ruleId));
  assert.ok(remaining.has('html/missing-dir'));
  assert.ok(remaining.has('html/bidi-isolation'));
  assert.ok(!remaining.has('html/physical-attr'));
  assert.ok(!remaining.has('css/physical-margin'));
  assert.match(fixed.code, /style="text-align:start"/);
  assert.match(fixed.code, /margin-inline-start: 10px/);
});

test('fix: formatting and comments are preserved', () => {
  const code = '/* keep me */\n.a {\n  margin-left: 1px; /* and me */\n}\n';
  const fixed = fixSource(code, { filename: 'a.css' });
  assert.equal(fixed.code, '/* keep me */\n.a {\n  margin-inline-start: 1px; /* and me */\n}\n');
});

test('fix: clean code is returned unchanged with fixedCount 0', () => {
  const code = read('clean.css');
  const fixed = fixSource(code, { filename: 'clean.css' });
  assert.equal(fixed.code, code);
  assert.equal(fixed.fixedCount, 0);
  assert.equal(fixed.score, 100);
});

test('fix: result shape matches the contract', () => {
  const fixed = fixSource('.a{margin-left:1px}', { filename: 'a.css' });
  assert.equal(typeof fixed.code, 'string');
  assert.equal(fixed.fixedCount, 1);
  assert.ok(Array.isArray(fixed.remainingFindings));
  assert.equal(fixed.remainingFindings.length, 0);
});
