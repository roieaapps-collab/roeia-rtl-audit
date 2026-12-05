import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditSource, computeScore, gradeFor } from '../src/index.js';

const f = (ruleId, severity) => ({ ruleId, severity, message: '', line: 1, column: 1, fixable: false, fixHint: '' });

test('score: one error + two warns = 84 (grade B)', () => {
  const { score, grade } = computeScore([f('a', 'error'), f('b', 'warn'), f('c', 'warn')]);
  assert.equal(score, 84);
  assert.equal(grade, 'B');
});

test('score: per-rule penalty is capped at 30', () => {
  const many = Array.from({ length: 20 }, () => f('css/physical-margin', 'warn'));
  const { score, perRule } = computeScore(many);
  assert.equal(perRule['css/physical-margin'], 30);
  assert.equal(score, 70);
});

test('score: floor is 0', () => {
  const findings = [];
  for (let i = 0; i < 10; i++) findings.push(f('rule-' + i, 'error'), f('rule-' + i, 'error'), f('rule-' + i, 'error'));
  assert.equal(computeScore(findings).score, 0);
  assert.equal(computeScore(findings).grade, 'F');
});

test('score: grade boundaries', () => {
  assert.equal(gradeFor(100), 'A');
  assert.equal(gradeFor(90), 'A');
  assert.equal(gradeFor(89), 'B');
  assert.equal(gradeFor(75), 'B');
  assert.equal(gradeFor(74), 'C');
  assert.equal(gradeFor(60), 'C');
  assert.equal(gradeFor(59), 'D');
  assert.equal(gradeFor(40), 'D');
  assert.equal(gradeFor(39), 'F');
  assert.equal(gradeFor(0), 'F');
});

test('score: info findings cost 1 each', () => {
  assert.equal(computeScore([f('a', 'info'), f('b', 'info'), f('c', 'info')]).score, 97);
});

test('score: auditSource pins a real case (missing dir+lang = 80, grade B)', () => {
  const r = auditSource('<html><body>x</body></html>', { filename: 'a.html' });
  assert.equal(r.score, 80);
  assert.equal(r.grade, 'B');
});
