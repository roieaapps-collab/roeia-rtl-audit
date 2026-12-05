// Roeia RTL Audit — audit orchestration and public audit API.

import { makeLineIndex, maskHtml } from './util.js';
import { computeScore } from './score.js';
import { scanCss } from './rules-css.js';
import { scanHtml } from './rules-html.js';
import { scanTailwind } from './rules-tailwind.js';
import { scanJs } from './rules-js.js';

const EXT_KIND = {
  '.css': 'css',
  '.scss': 'css',
  '.less': 'css',
  '.html': 'html',
  '.htm': 'html',
  '.vue': 'html',
  '.js': 'js',
  '.jsx': 'js',
  '.ts': 'js',
  '.tsx': 'js',
  '.mjs': 'js',
  '.cjs': 'js',
};

export function detectKind(filename, code) {
  const name = String(filename || '').toLowerCase();
  const dot = name.lastIndexOf('.');
  const ext = dot === -1 ? '' : name.slice(dot);
  if (EXT_KIND[ext]) return EXT_KIND[ext];
  if (/<html[\s>]|<!doctype|<div[\s>]|<span[\s>]|<p[\s>]/i.test(code)) return 'html';
  if (/className|=>|\bfunction\b|\bconst\s/.test(code)) return 'js';
  return 'css';
}

function scanStyleBlocks(code, ctx, out) {
  const work = maskHtml(code);
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gid;
  let m;
  while ((m = re.exec(work)) !== null) {
    const subCtx = { lineIndex: ctx.lineIndex, offset: ctx.offset + m.indices[1][0], filename: ctx.filename };
    scanCss(m[1], subCtx, out);
  }
}

function dedupeAndSort(out) {
  const seenF = new Set();
  const findings = [];
  for (const f of out.findings) {
    const key = f.ruleId + ':' + f.line + ':' + f.column;
    if (seenF.has(key)) continue;
    seenF.add(key);
    findings.push(f);
  }
  findings.sort((a, b) => a.line - b.line || a.column - b.column || (a.ruleId < b.ruleId ? -1 : 1));
  const seenE = new Set();
  const edits = [];
  for (const e of out.edits) {
    const key = e.start + ':' + e.end + ':' + e.replacement;
    if (seenE.has(key)) continue;
    seenE.add(key);
    edits.push(e);
  }
  return { findings, edits };
}

// Run every scanner for the file kind. Returns findings plus the fix edits
// (absolute offsets) used by the fix engine.
export function runScans(code, filename) {
  const kind = detectKind(filename, code);
  const ctx = { lineIndex: makeLineIndex(code), offset: 0, filename };
  const out = { findings: [], edits: [] };
  if (kind === 'css') {
    scanCss(code, ctx, out);
  } else if (kind === 'html') {
    scanHtml(code, ctx, out, { jsx: false });
    scanTailwind(code, ctx, out, { jsx: false });
    scanStyleBlocks(code, ctx, out);
  } else {
    scanJs(code, ctx, out);
    scanTailwind(code, ctx, out, { jsx: true });
    scanHtml(code, ctx, out, { jsx: true });
  }
  const { findings, edits } = dedupeAndSort(out);
  return { findings, edits, kind };
}

export function auditSource(code, opts) {
  const o = opts || {};
  const filename = o.filename || 'input.css';
  const { findings } = runScans(String(code), filename);
  const { score, grade } = computeScore(findings);
  return { findings, score, grade };
}

export const DEFAULT_EXTS = ['.css', '.html', '.jsx', '.tsx', '.js', '.ts', '.vue'];
export const SKIP_DIRS = ['node_modules', '.git', 'dist'];

function collectFromDir(fs, pathMod, dir, exts, acc) {
  const entries = fs.readdirSync(dir).sort();
  for (const entry of entries) {
    if (SKIP_DIRS.includes(entry)) continue;
    const full = pathMod.join(dir, entry);
    const st = fs.statSync(full);
    if (st.isDirectory()) collectFromDir(fs, pathMod, full, exts, acc);
    else if (exts.includes(pathMod.extname(entry).toLowerCase())) acc.push(full);
  }
}

// Audit files and/or directories. Explicitly named files are always
// audited; directories are walked recursively (skipping node_modules,
// .git and dist) honoring opts.ext. Throws on unreadable paths.
export async function auditFiles(paths, opts) {
  const o = opts || {};
  const fs = await import('node:fs');
  const pathMod = await import('node:path');
  const exts = (o.ext || DEFAULT_EXTS).map((e) => (e.startsWith('.') ? e : '.' + e).toLowerCase());
  const list = Array.isArray(paths) ? paths : [paths];
  const files = [];
  for (const p of list) {
    const st = fs.statSync(p);
    if (st.isDirectory()) collectFromDir(fs, pathMod, p, exts, files);
    else files.push(p);
  }
  files.sort();

  const fileReports = [];
  const allFindings = [];
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    const { findings, score, grade } = auditSource(code, { filename: file });
    fileReports.push({ path: file, findings, score, grade });
    for (const f of findings) allFindings.push(f);
  }
  const { score, grade } = computeScore(allFindings);
  const totals = {
    files: fileReports.length,
    findings: allFindings.length,
    errors: allFindings.filter((f) => f.severity === 'error').length,
    warnings: allFindings.filter((f) => f.severity === 'warn').length,
    infos: allFindings.filter((f) => f.severity === 'info').length,
    fixable: allFindings.filter((f) => f.fixable).length,
  };
  return { files: fileReports, score, grade, totals };
}
