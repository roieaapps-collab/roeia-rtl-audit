import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditSource, fixSource } from '../src/index.js';

const html = (code) => auditSource(code, { filename: 'a.html' });
const fixHtml = (code) => fixSource(code, { filename: 'a.html' }).code;
const ids = (r) => r.findings.map((f) => f.ruleId);
const fixture = (name) => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('tw/physical-spacing: ml/mr/pl/pr fixed to ms/me/ps/pe', () => {
  assert.equal(fixHtml('<div class="ml-2 mr-4 pl-1 pr-8"></div>'), '<div class="ms-2 me-4 ps-1 pe-8"></div>');
  assert.equal(html('<div class="mx-4 px-2 ms-1"></div>').findings.length, 0);
});

test('tw: variant prefixes, negatives and arbitrary values are preserved', () => {
  assert.equal(
    fixHtml('<div class="hover:ml-2 md:hover:mr-2 rtl:pl-3 -ml-4 ml-[13px] -mr-[2rem]"></div>'),
    '<div class="hover:ms-2 md:hover:me-2 rtl:ps-3 -ms-4 ms-[13px] -me-[2rem]"></div>'
  );
});

test('tw/physical-position: left-/right- fixed to start-/end-', () => {
  assert.equal(fixHtml('<div class="left-0 right-2 -left-1"></div>'), '<div class="start-0 end-2 -start-1"></div>');
  assert.equal(html('<div class="inset-x-0 start-0"></div>').findings.length, 0);
});

test('tw/text-align: text-left/right fixed, text-center clean', () => {
  assert.equal(fixHtml('<p class="text-left">x</p>'), '<p class="text-start">x</p>');
  assert.equal(fixHtml('<p class="text-right">x</p>'), '<p class="text-end">x</p>');
  assert.equal(html('<p class="text-center text-justify">x</p>').findings.length, 0);
});

test('tw/border: border-l/r incl. widths and colors fixed', () => {
  assert.equal(
    fixHtml('<div class="border-l border-l-2 border-r-red-500"></div>'),
    '<div class="border-s border-s-2 border-e-red-500"></div>'
  );
  assert.equal(html('<div class="border border-x-2 border-lime-500"></div>').findings.length, 0);
});

test('tw/rounded: physical corners fixed to logical corners', () => {
  assert.equal(
    fixHtml('<div class="rounded-l-lg rounded-r rounded-tl rounded-tr-md rounded-bl rounded-br"></div>'),
    '<div class="rounded-s-lg rounded-e rounded-ss rounded-se-md rounded-es rounded-ee"></div>'
  );
  assert.equal(html('<div class="rounded-lg rounded-t-md rounded-ss"></div>').findings.length, 0);
});

test('tw/space-divide: space-x/divide-x warn and are not auto-fixed', () => {
  const r = html('<div class="space-x-4 divide-x-2"></div>');
  assert.deepEqual(ids(r), ['tw/space-divide', 'tw/space-divide']);
  assert.ok(r.findings.every((f) => !f.fixable));
  assert.equal(fixHtml('<div class="space-x-4"></div>'), '<div class="space-x-4"></div>');
});

test('tw/space-divide: rtl:space-x-reverse suppresses the warning', () => {
  assert.equal(html('<div class="space-x-2 rtl:space-x-reverse"></div>').findings.length, 0);
});

test('tw/translate: translate-x reported as info, not fixed', () => {
  const r = html('<div class="-translate-x-2"></div>');
  assert.deepEqual(ids(r), ['tw/translate']);
  assert.equal(r.findings[0].severity, 'info');
  assert.equal(html('<div class="translate-y-2"></div>').findings.length, 0);
});

test('tw: @apply in CSS is audited and fixed', () => {
  const code = '.btn{@apply ml-2 text-left;}';
  const r = auditSource(code, { filename: 'a.css' });
  assert.deepEqual(ids(r).sort(), ['tw/physical-spacing', 'tw/text-align']);
  assert.equal(fixSource(code, { filename: 'a.css' }).code, '.btn{@apply ms-2 text-start;}');
});

test('tw: className template literal static parts fixed, expressions untouched', () => {
  const code = "export const A = () => <div className={`ml-2 ${'x'} mr-1`}>x</div>;";
  const fixed = fixSource(code, { filename: 'a.jsx' }).code;
  assert.equal(fixed, "export const A = () => <div className={`ms-2 ${'x'} me-1`}>x</div>;");
});

test('tw: fixture reports every tw rule with exact counts', () => {
  const r = auditSource(fixture('tailwind.html'), { filename: 'tailwind.html' });
  const count = (id) => r.findings.filter((f) => f.ruleId === id).length;
  assert.equal(count('tw/physical-spacing'), 9);
  assert.equal(count('tw/physical-position'), 2);
  assert.equal(count('tw/text-align'), 1);
  assert.equal(count('tw/border'), 3);
  assert.equal(count('tw/rounded'), 3);
  assert.equal(count('tw/space-divide'), 1);
  assert.equal(count('tw/translate'), 1);
  assert.equal(r.findings.length, 20);
});

test('tw: fixture fix output is fully logical', () => {
  const fixed = fixSource(fixture('tailwind.html'), { filename: 'tailwind.html' });
  assert.match(fixed.code, /hover:ms-2/);
  assert.match(fixed.code, /-ms-4/);
  assert.match(fixed.code, /ms-\[13px\]/);
  assert.match(fixed.code, /border-e-red-500/);
  assert.match(fixed.code, /rounded-ee/);
  assert.ok(fixed.remainingFindings.every((f) => !f.fixable));
});
