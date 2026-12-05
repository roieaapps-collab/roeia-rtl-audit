import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BIN = new URL('../bin/rtl-audit.mjs', import.meta.url).pathname;

function runCli(args, cwd) {
  const res = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { status: res.status, stdout: res.stdout, stderr: res.stderr };
}

function makeDir(files) {
  const dir = mkdtempSync(join(tmpdir(), 'rtl-audit-'));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

test('cli: clean directory exits 0', () => {
  const dir = makeDir({ 'a.css': '.a{margin-inline-start:1px}' });
  const r = runCli([dir]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /RTL score 100\/100 \(grade A\)/);
});

test('cli: error fixture exits 1 by default', () => {
  const dir = makeDir({ 'a.html': '<html><body>x</body></html>' });
  const r = runCli([dir]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /html\/missing-dir/);
});

test('cli: warn-only exits 0 by default, 1 with --fail-on warn, 0 with never', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}' });
  assert.equal(runCli([dir]).status, 0);
  assert.equal(runCli([dir, '--fail-on', 'warn']).status, 1);
  assert.equal(runCli([dir, '--fail-on', 'never']).status, 0);
});

test('cli: error fixture with --fail-on never exits 0', () => {
  const dir = makeDir({ 'a.html': '<html><body>x</body></html>' });
  assert.equal(runCli([dir, '--fail-on', 'never']).status, 0);
});

test('cli: bad path and bad flags exit 2', () => {
  assert.equal(runCli(['/definitely/not/here-rtl-audit']).status, 2);
  assert.equal(runCli(['--nope']).status, 2);
  assert.equal(runCli(['--fail-on', 'bogus']).status, 2);
  assert.equal(runCli(['--format', 'yaml']).status, 2);
});

test('cli: --json emits the aggregate report shape', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}', 'b.css': '.b{color:red}' });
  const r = runCli([dir, '--json']);
  assert.equal(r.status, 0);
  const report = JSON.parse(r.stdout);
  assert.equal(report.files.length, 2);
  assert.equal(report.totals.files, 2);
  assert.equal(report.totals.warnings, 1);
  assert.equal(report.score, 97);
  assert.equal(report.grade, 'A');
  const finding = report.files.find((f) => f.path.endsWith('a.css')).findings[0];
  assert.equal(finding.ruleId, 'css/physical-margin');
  assert.equal(finding.line, 1);
});

test('cli: --format json matches --json', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}' });
  const r = runCli([dir, '--format', 'json']);
  assert.equal(JSON.parse(r.stdout).totals.findings, 1);
});

test('cli: --fix rewrites files, reports fixed count and re-audits', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px;letter-spacing:2px}' });
  const r = runCli([dir, '--fix', '--fail-on', 'warn']);
  const after = readFileSync(join(dir, 'a.css'), 'utf8');
  assert.equal(after, '.a{margin-inline-start:1px;letter-spacing:2px}');
  assert.match(r.stdout, /Fixed 1 issue\(s\) in 1 file\(s\)/);
  // letter-spacing warning remains, so --fail-on warn still exits 1.
  assert.equal(r.status, 1);
  assert.match(r.stdout, /css\/letter-spacing-arabic/);
});

test('cli: --fix on a fully fixable file exits 0 even with --fail-on warn', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}' });
  const r = runCli([dir, '--fix', '--fail-on', 'warn']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /no findings/);
});

test('cli: walks subdirectories and skips node_modules/.git/dist', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}' });
  mkdirSync(join(dir, 'sub'));
  writeFileSync(join(dir, 'sub', 'b.css'), '.b{margin-right:1px}');
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'c.css'), '.c{margin-left:9px}');
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist', 'd.css'), '.d{margin-left:9px}');
  const r = runCli([dir, '--json']);
  const report = JSON.parse(r.stdout);
  assert.equal(report.totals.files, 2);
  assert.equal(report.totals.warnings, 2);
});

test('cli: --ext restricts walked extensions; explicit files always audited', () => {
  const dir = makeDir({ 'a.css': '.a{margin-left:1px}', 'b.html': '<html><body>x</body></html>' });
  const onlyCss = JSON.parse(runCli([dir, '--json', '--ext', '.css']).stdout);
  assert.equal(onlyCss.totals.files, 1);
  const explicit = JSON.parse(runCli([join(dir, 'b.html'), '--json', '--ext', '.css']).stdout);
  assert.equal(explicit.totals.files, 1);
  assert.equal(explicit.totals.errors, 2);
});

test('cli: text report groups by file with line:col, rule id and fix hint', () => {
  const dir = makeDir({ 'a.css': '.a{\n  margin-left:1px;\n}' });
  const r = runCli([dir]);
  assert.match(r.stdout, /a\.css — score 97 \(grade A\)/);
  assert.match(r.stdout, /2:3\s+warn\s+css\/physical-margin/);
  assert.match(r.stdout, /\[fix: Use margin-inline-start/);
  assert.match(r.stdout, /Summary: 1 file\(s\), 1 finding\(s\)/);
});

test('cli: --help and --version exit 0', () => {
  assert.equal(runCli(['--help']).status, 0);
  assert.match(runCli(['--version']).stdout.trim(), /^\d+\.\d+\.\d+$/);
});
