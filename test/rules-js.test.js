import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditSource, fixSource } from '../src/index.js';

const js = (code) => auditSource(code, { filename: 'a.jsx' });
const fixJs = (code) => fixSource(code, { filename: 'a.jsx' }).code;
const ids = (r) => r.findings.map((f) => f.ruleId);
const fixture = (name) => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('js/physical-style: camelCase keys fixed', () => {
  const code = "const s = { marginLeft: 8, paddingRight: '4px', borderTopLeftRadius: 6 };";
  const r = js(code);
  assert.equal(r.findings.filter((f) => f.ruleId === 'js/physical-style').length, 3);
  assert.equal(
    fixJs(code),
    "const s = { marginInlineStart: 8, paddingInlineEnd: '4px', borderStartStartRadius: 6 };"
  );
});

test('js/physical-style: textAlign/float/clear string values fixed', () => {
  assert.equal(fixJs("const s = { textAlign: 'left' };"), "const s = { textAlign: 'start' };");
  assert.equal(fixJs('const s = { float: "right", clear: \'left\' };'), 'const s = { float: "inline-end", clear: \'inline-start\' };');
  assert.equal(js("const s = { textAlign: 'center' };").findings.length, 0);
});

test('js/physical-style: left key inside style={{}} fixed', () => {
  const code = "export const A = () => <div style={{ left: 0 }}>x</div>;";
  assert.deepEqual(ids(js(code)), ['js/physical-style']);
  assert.equal(fixJs(code), "export const A = () => <div style={{ insetInlineStart: 0 }}>x</div>;");
});

test('js/physical-style: left/right in plain data objects are clean', () => {
  assert.equal(js('const tree = { left: null, right: null };').findings.length, 0);
  assert.equal(js('function f({ left: l }) { return l; }').findings.length, 0);
});

test('js/physical-style: left key in an object with style properties is flagged', () => {
  const r = js("const s = { position: 'absolute', right: 4 };");
  assert.deepEqual(ids(r), ['js/physical-style']);
});

test('js/physical-style: el.style assignments fixed', () => {
  const code = "el.style.marginRight = '10px'; el.style.left = '0px';";
  assert.equal(fixJs(code), "el.style.marginInlineEnd = '10px'; el.style.insetInlineStart = '0px';");
});

test('js/physical-style: logical keys are clean and strings/comments ignored', () => {
  assert.equal(js("const s = { marginInlineStart: 2, textAlign: 'start' };").findings.length, 0);
  assert.equal(js("// marginLeft: 3\nconst label = 'marginLeft';").findings.length, 0);
});

test('js: styled-components template CSS is audited with css rules', () => {
  const code = 'const Box = styled.div`\n  margin-left: 4px;\n  text-align: right;\n`;';
  const r = js(code);
  assert.deepEqual(ids(r).sort(), ['css/physical-margin', 'css/text-align']);
  const fixed = fixJs(code);
  assert.match(fixed, /margin-inline-start: 4px/);
  assert.match(fixed, /text-align: end/);
});

test('js: styles.js fixture reports 7 js/physical-style findings', () => {
  const r = auditSource(fixture('styles.js'), { filename: 'styles.js' });
  assert.equal(r.findings.filter((f) => f.ruleId === 'js/physical-style').length, 7);
  assert.equal(r.findings.length, 7);
});

test('js: component.jsx fixture mixes js, tw, html and dir rules', () => {
  const r = auditSource(fixture('component.jsx'), { filename: 'component.jsx' });
  const count = (id) => r.findings.filter((f) => f.ruleId === id).length;
  assert.equal(count('js/physical-style'), 3);
  assert.equal(count('tw/physical-spacing'), 4);
  assert.equal(count('tw/text-align'), 1);
  assert.equal(count('html/icon-direction'), 1);
  assert.equal(count('js/dir-ltr-arabic'), 1);
});
