import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditSource, fixSource } from '../src/index.js';

const css = (code) => auditSource(code, { filename: 'a.css' });
const fixCss = (code) => fixSource(code, { filename: 'a.css' });
const ids = (r) => r.findings.map((f) => f.ruleId);
const fixture = (name) => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('css/physical-margin: margin-left/right flagged and fixed', () => {
  const r = css('.a{margin-left:1px;margin-right:2px}');
  assert.deepEqual(ids(r), ['css/physical-margin', 'css/physical-margin']);
  assert.equal(fixCss('.a{margin-left:1px;margin-right:2px}').code, '.a{margin-inline-start:1px;margin-inline-end:2px}');
});

test('css/physical-margin: logical margins are clean', () => {
  assert.equal(css('.a{margin-inline-start:1px;margin-inline:2px}').findings.length, 0);
});

test('css/physical-padding: padding-left/right flagged and fixed', () => {
  const r = css('.a{padding-left:1px;padding-right:2px}');
  assert.deepEqual(ids(r), ['css/physical-padding', 'css/physical-padding']);
  assert.equal(fixCss('.a{padding-right:2px}').code, '.a{padding-inline-end:2px}');
});

test('css/physical-position: bare left/right flagged, selectors and border-left untouched', () => {
  const r = css('.a{left:0;right:1px} .left:hover{color:red} .b{border-left:1px solid #000}');
  assert.deepEqual(ids(r).sort(), ['css/physical-border', 'css/physical-position', 'css/physical-position']);
  assert.equal(fixCss('.a{left:0}').code, '.a{inset-inline-start:0}');
});

test('css/physical-border: shorthand and -width/-style/-color variants', () => {
  const code = '.a{border-left:1px solid red;border-right-width:2px;border-left-color:blue;border-right-style:dotted}';
  const r = css(code);
  assert.equal(r.findings.filter((f) => f.ruleId === 'css/physical-border').length, 4);
  const fixed = fixCss(code).code;
  assert.match(fixed, /border-inline-start:1px/);
  assert.match(fixed, /border-inline-end-width:2px/);
  assert.match(fixed, /border-inline-start-color:blue/);
  assert.match(fixed, /border-inline-end-style:dotted/);
});

test('css/physical-radius: four corners map to logical corners', () => {
  const code = '.a{border-top-left-radius:1px;border-top-right-radius:2px;border-bottom-left-radius:3px;border-bottom-right-radius:4px}';
  const r = css(code);
  assert.equal(r.findings.filter((f) => f.ruleId === 'css/physical-radius').length, 4);
  assert.ok(r.findings.every((f) => f.severity === 'info'));
  const fixed = fixCss(code).code;
  assert.match(fixed, /border-start-start-radius/);
  assert.match(fixed, /border-start-end-radius/);
  assert.match(fixed, /border-end-start-radius/);
  assert.match(fixed, /border-end-end-radius/);
});

test('css/text-align: left/right fixed, center/justify/start clean', () => {
  assert.equal(fixCss('.a{text-align:left}').code, '.a{text-align:start}');
  assert.equal(fixCss('.a{text-align: right !important}').code, '.a{text-align: end !important}');
  assert.equal(css('.a{text-align:center}.b{text-align:justify}.c{text-align:start}').findings.length, 0);
});

test('css/float: float and clear left/right fixed', () => {
  const fixed = fixCss('.a{float:left;clear:right}').code;
  assert.equal(fixed, '.a{float:inline-start;clear:inline-end}');
  assert.equal(css('.a{float:none;clear:both}').findings.length, 0);
});

test('css/transform-translate: translateX reported, not auto-fixed', () => {
  const r = css('.a{transform:translateX(10px)}');
  assert.deepEqual(ids(r), ['css/transform-translate']);
  assert.equal(r.findings[0].fixable, false);
  assert.equal(fixCss('.a{transform:translateX(10px)}').code, '.a{transform:translateX(10px)}');
  assert.equal(css('.a{transform:translateY(10px)}').findings.length, 0);
});

test('css/letter-spacing-arabic: non-zero warns, 0/normal/var clean', () => {
  assert.deepEqual(ids(css('.a{letter-spacing:2px}')), ['css/letter-spacing-arabic']);
  assert.equal(css('.a{letter-spacing:0}.b{letter-spacing:normal}.c{letter-spacing:var(--ls)}').findings.length, 0);
  assert.equal(css('.a{letter-spacing:0.5px}').findings[0].fixable, false);
});

test('css/font-arabic: stacks without Arabic font or generic fallback flagged', () => {
  assert.deepEqual(ids(css('.a{font-family:Georgia,serif}')), ['css/font-arabic']);
  assert.equal(css('.a{font-family:"Cairo",sans-serif}').findings.length, 0);
  assert.equal(css('.a{font-family:Arial,sans-serif}').findings.length, 0);
  assert.equal(css('.a{font-family:"IBM Plex Sans Arabic"}').findings.length, 0);
  assert.equal(css('.a{font-family:system-ui}').findings.length, 0);
});

test('css: custom properties and media params are not rewritten', () => {
  const code = ':root{--margin-left:5px} @media (min-width:600px){.a{margin-inline-start:1px}}';
  assert.equal(css(code).findings.length, 0);
});

test('css: comment and string safety fixture produces no findings and no fixes', () => {
  const code = fixture('comments.css');
  const r = auditSource(code, { filename: 'comments.css' });
  assert.equal(r.findings.length, 0);
  assert.equal(fixSource(code, { filename: 'comments.css' }).code, code);
});

test('css: clean fixture scores 100/A', () => {
  const r = auditSource(fixture('clean.css'), { filename: 'clean.css' });
  assert.equal(r.findings.length, 0);
  assert.equal(r.score, 100);
  assert.equal(r.grade, 'A');
});

test('css: broken fixture reports every css rule', () => {
  const r = auditSource(fixture('broken.css'), { filename: 'broken.css' });
  const found = new Set(ids(r));
  for (const id of [
    'css/physical-margin', 'css/physical-padding', 'css/physical-position',
    'css/physical-border', 'css/physical-radius', 'css/text-align',
    'css/float', 'css/transform-translate', 'css/letter-spacing-arabic', 'css/font-arabic',
  ]) {
    assert.ok(found.has(id), `missing ${id}`);
  }
  assert.equal(r.findings.length, 16);
});
