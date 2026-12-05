// Roeia RTL Audit — deterministic, idempotent fix engine.
// Fixes are applied as offset edits computed on masked sources, then the
// result is re-scanned; the loop repeats until no fixable edit remains
// (in practice one pass suffices), which makes fix(fix(x)) === fix(x).

import { applyEdits } from './util.js';
import { computeScore } from './score.js';
import { runScans } from './audit.js';

export function fixSource(code, opts) {
  const o = opts || {};
  const filename = o.filename || 'input.css';
  let current = String(code);
  let fixedCount = 0;
  for (let i = 0; i < 5; i++) {
    const { edits } = runScans(current, filename);
    if (!edits.length) break;
    const applied = applyEdits(current, edits);
    if (applied.applied === 0 || applied.code === current) break;
    fixedCount += applied.applied;
    current = applied.code;
  }
  const { findings } = runScans(current, filename);
  const { score, grade } = computeScore(findings);
  return { code: current, fixedCount, remainingFindings: findings, score, grade };
}
