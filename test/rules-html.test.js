import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditSource, fixSource } from '../src/index.js';

const html = (code) => auditSource(code, { filename: 'a.html' });
const ids = (r) => r.findings.map((f) => f.ruleId);
const fixture = (name) => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('html/missing-dir and html/missing-lang are errors on bare <html>', () => {
  const r = html('<html><body>x</body></html>');
  assert.deepEqual(ids(r).sort(), ['html/missing-dir', 'html/missing-lang']);
  assert.ok(r.findings.every((f) => f.severity === 'error' && !f.fixable));
});

test('html: lang="ar" dir="rtl" is clean; fragments without <html> are not flagged', () => {
  assert.equal(html('<html lang="ar" dir="rtl"><body>مرحبا</body></html>').findings.length, 0);
  assert.equal(html('<div>fragment</div>').findings.length, 0);
});

test('html/lang-dir-mismatch: RTL lang with ltr, and ltr lang with rtl', () => {
  assert.deepEqual(ids(html('<html lang="ar" dir="ltr"><body>x</body></html>')), ['html/lang-dir-mismatch']);
  assert.deepEqual(ids(html('<html lang="en" dir="rtl"><body>x</body></html>')), ['html/lang-dir-mismatch']);
  assert.equal(html('<html lang="fa" dir="rtl"><body>x</body></html>').findings.length, 0);
});

test('html/physical-attr: align fixed to style when no style attr exists', () => {
  const r = html('<p align="left">x</p>');
  assert.deepEqual(ids(r), ['html/physical-attr']);
  assert.equal(r.findings[0].fixable, true);
  assert.equal(fixSource('<p align="left">x</p>', { filename: 'a.html' }).code, '<p style="text-align:start">x</p>');
  assert.equal(fixSource('<p align="right">x</p>', { filename: 'a.html' }).code, '<p style="text-align:end">x</p>');
});

test('html/physical-attr: align with existing style is reported unfixable', () => {
  const r = html('<p align="left" style="color:red">x</p>');
  assert.deepEqual(ids(r), ['html/physical-attr']);
  assert.equal(r.findings[0].fixable, false);
});

test('html/bidi-isolation: raw phone number flagged', () => {
  const r = html('<html lang="ar" dir="rtl"><body><p>اتصل +966 55 123 4567 الآن</p></body></html>');
  assert.deepEqual(ids(r), ['html/bidi-isolation']);
});

test('html/bidi-isolation: <bdi> and dir="ltr" wrappers are clean', () => {
  assert.equal(html('<p>اتصل <bdi>+966 55 123 4567</bdi> الآن</p>').findings.length, 0);
  assert.equal(html('<p>اتصل <span dir="ltr">+966 55 123 4567</span> الآن</p>').findings.length, 0);
});

test('html/bidi-isolation: email and URL flagged, dates and short numbers clean', () => {
  assert.deepEqual(ids(html('<p>mail hello@example.com now</p>')), ['html/bidi-isolation']);
  assert.deepEqual(ids(html('<p>see https://example.com/page now</p>')), ['html/bidi-isolation']);
  assert.equal(html('<p>date 2026-12-05 and year 2026</p>').findings.length, 0);
});

test('html/bidi-isolation: phone in href attribute is not a text node', () => {
  assert.equal(html('<a href="tel:+966551234567">اتصل</a>').findings.length, 0);
});

test('html/icon-direction: directional icon class flagged once per element', () => {
  const r = html('<span class="icon arrow-left chevron-right"></span>');
  assert.deepEqual(ids(r), ['html/icon-direction']);
  assert.equal(r.findings[0].severity, 'info');
  assert.equal(html('<span class="icon check"></span>').findings.length, 0);
});

test('js/dir-ltr-arabic: dir="ltr" around Arabic text warns', () => {
  const r = html('<div dir="ltr">نص عربي</div>');
  assert.deepEqual(ids(r), ['js/dir-ltr-arabic']);
  assert.equal(html('<div dir="ltr">English only</div>').findings.length, 0);
  assert.equal(html('<div dir="rtl">نص عربي</div>').findings.length, 0);
});

test('html: inline style attributes are audited and fixed as CSS', () => {
  const r = html('<p style="margin-left:4px;text-align:right">x</p>');
  assert.deepEqual(ids(r).sort(), ['css/physical-margin', 'css/text-align']);
  assert.equal(
    fixSource('<p style="margin-left:4px">x</p>', { filename: 'a.html' }).code,
    '<p style="margin-inline-start:4px">x</p>'
  );
});

test('html: <style> blocks are audited as CSS', () => {
  const r = html('<style>.a{padding-right:2px}</style><p>x</p>');
  assert.deepEqual(ids(r), ['css/physical-padding']);
});

test('html: clean fixture scores 100/A', () => {
  const r = auditSource(fixture('clean.html'), { filename: 'clean.html' });
  assert.equal(r.findings.length, 0, JSON.stringify(r.findings));
  assert.equal(r.score, 100);
  assert.equal(r.grade, 'A');
});

test('html: broken fixture reports the expected rule set', () => {
  const r = auditSource(fixture('broken.html'), { filename: 'broken.html' });
  const found = new Set(ids(r));
  for (const id of [
    'html/missing-dir', 'html/missing-lang', 'html/physical-attr',
    'html/bidi-isolation', 'html/icon-direction', 'js/dir-ltr-arabic', 'css/physical-margin',
  ]) {
    assert.ok(found.has(id), `missing ${id}`);
  }
});
