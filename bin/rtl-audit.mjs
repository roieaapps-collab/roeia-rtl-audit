#!/usr/bin/env node
// Roeia RTL Audit CLI — audit files/directories for Arabic RTL readiness.
// Exit codes: 0 = no findings at/above the --fail-on threshold,
// 1 = threshold reached, 2 = usage or IO error.

import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { auditSource, computeScore, fixSource } from '../src/index.js';

const VERSION = '1.0.0';
const DEFAULT_EXTS = ['.css', '.html', '.jsx', '.tsx', '.js', '.ts', '.vue'];
const SKIP_DIRS = ['node_modules', '.git', 'dist'];

const USAGE = `Roeia RTL Audit v${VERSION} — Arabic RTL readiness auditor

Usage: rtl-audit [paths...] [options]

Options:
  --fix                    Rewrite files in place with automatic fixes, then re-audit
  --json                   Print the report as JSON (same as --format json)
  --format text|json       Report format (default: text)
  --fail-on error|warn|never
                           Exit 1 when findings reach this severity (default: error)
  --ext .css,.html,...     Extensions to include when walking directories
  -h, --help               Show this help
  -v, --version            Show the version

Exit codes: 0 clean (below threshold), 1 threshold reached, 2 usage/IO error.
Directories are walked recursively, skipping node_modules, .git and dist.`;

function usageError(message) {
  console.error(`rtl-audit: ${message}`);
  console.error('Run "rtl-audit --help" for usage.');
  process.exit(2);
}

function parseArgs(argv) {
  const opts = { paths: [], fix: false, format: 'text', failOn: 'error', ext: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--fix') opts.fix = true;
    else if (arg === '--json') opts.format = 'json';
    else if (arg === '--format') {
      const v = argv[++i];
      if (v !== 'text' && v !== 'json') usageError(`--format expects text|json, got "${v ?? ''}".`);
      opts.format = v;
    } else if (arg.startsWith('--format=')) {
      const v = arg.slice('--format='.length);
      if (v !== 'text' && v !== 'json') usageError(`--format expects text|json, got "${v}".`);
      opts.format = v;
    } else if (arg === '--fail-on') {
      const v = argv[++i];
      if (!['error', 'warn', 'never'].includes(v)) usageError(`--fail-on expects error|warn|never, got "${v ?? ''}".`);
      opts.failOn = v;
    } else if (arg.startsWith('--fail-on=')) {
      const v = arg.slice('--fail-on='.length);
      if (!['error', 'warn', 'never'].includes(v)) usageError(`--fail-on expects error|warn|never, got "${v}".`);
      opts.failOn = v;
    } else if (arg === '--ext') {
      const v = argv[++i];
      if (!v) usageError('--ext expects a comma-separated list like .css,.html.');
      opts.ext = v;
    } else if (arg.startsWith('--ext=')) {
      opts.ext = arg.slice('--ext='.length);
    } else if (arg === '-h' || arg === '--help') {
      console.log(USAGE);
      process.exit(0);
    } else if (arg === '-v' || arg === '--version') {
      console.log(VERSION);
      process.exit(0);
    } else if (arg.startsWith('-')) {
      usageError(`unknown option "${arg}".`);
    } else {
      opts.paths.push(arg);
    }
  }
  if (!opts.paths.length) opts.paths = ['.'];
  return opts;
}

function collectFiles(paths, exts) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir).sort()) {
      if (SKIP_DIRS.includes(entry)) continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (exts.includes(extname(entry).toLowerCase())) files.push(full);
    }
  };
  for (const p of paths) {
    let st;
    try {
      st = statSync(p);
    } catch {
      usageError(`cannot access path "${p}".`);
    }
    if (st.isDirectory()) walk(p);
    else files.push(p);
  }
  return files.sort();
}

function printTextReport(report, fixedCount, fixedFiles) {
  const lines = [`Roeia RTL Audit v${VERSION}`];
  for (const file of report.files) {
    if (!file.findings.length) {
      lines.push(`${file.path} — no findings (score ${file.score}, grade ${file.grade})`);
      continue;
    }
    lines.push(`${file.path} — score ${file.score} (grade ${file.grade})`);
    for (const f of file.findings) {
      const fix = f.fixable ? ` [fix: ${f.fixHint}]` : '';
      lines.push(`  ${f.line}:${f.column}  ${f.severity.padEnd(5)}  ${f.ruleId}  ${f.message}${fix}`);
    }
  }
  if (fixedCount !== null) {
    lines.push(`Fixed ${fixedCount} issue(s) in ${fixedFiles} file(s).`);
  }
  const t = report.totals;
  lines.push(
    `Summary: ${t.files} file(s), ${t.findings} finding(s) (${t.errors} error(s), ${t.warnings} warning(s), ${t.infos} info), ${t.fixable} fixable — RTL score ${report.score}/100 (grade ${report.grade})`
  );
  console.log(lines.join('\n'));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const exts = (opts.ext ? opts.ext.split(',') : DEFAULT_EXTS).map((e) =>
    (e.trim().startsWith('.') ? e.trim() : '.' + e.trim()).toLowerCase()
  );
  const files = collectFiles(opts.paths, exts);

  const fileReports = [];
  const allFindings = [];
  let fixedCount = 0;
  let fixedFiles = 0;

  for (const file of files) {
    let code;
    try {
      code = readFileSync(file, 'utf8');
    } catch {
      usageError(`cannot read file "${file}".`);
    }
    if (opts.fix) {
      const fixed = fixSource(code, { filename: file });
      if (fixed.code !== code) {
        try {
          writeFileSync(file, fixed.code);
        } catch {
          usageError(`cannot write file "${file}".`);
        }
        fixedFiles++;
      }
      fixedCount += fixed.fixedCount;
      code = fixed.code;
    }
    const { findings, score, grade } = auditSource(code, { filename: file });
    fileReports.push({ path: file, findings, score, grade });
    for (const f of findings) allFindings.push(f);
  }

  const { score, grade } = computeScore(allFindings);
  const report = {
    files: fileReports,
    score,
    grade,
    totals: {
      files: fileReports.length,
      findings: allFindings.length,
      errors: allFindings.filter((f) => f.severity === 'error').length,
      warnings: allFindings.filter((f) => f.severity === 'warn').length,
      infos: allFindings.filter((f) => f.severity === 'info').length,
      fixable: allFindings.filter((f) => f.fixable).length,
    },
  };
  if (opts.fix) report.fixedCount = fixedCount;

  if (opts.format === 'json') {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printTextReport(report, opts.fix ? fixedCount : null, fixedFiles);
  }

  let exit = 0;
  if (opts.failOn === 'error' && report.totals.errors > 0) exit = 1;
  else if (opts.failOn === 'warn' && report.totals.errors + report.totals.warnings > 0) exit = 1;
  process.exit(exit);
}

main();
