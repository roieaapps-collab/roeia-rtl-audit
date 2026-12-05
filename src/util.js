// Roeia RTL Audit — shared helpers: rule metadata, positions, source masking.
//
// Masking replaces comments/strings with spaces (newlines preserved, length
// unchanged) so rule regexes can never match inside them and every offset
// maps 1:1 back to the original source. That is what makes the fix engine
// comment/string safe.

export const RTL_LANGS = ['ar', 'fa', 'ur', 'he'];

export const RULES = [
  { id: 'css/physical-margin', severity: 'warn', fixable: true, description: 'Physical margin-left/margin-right instead of logical margin-inline-start/margin-inline-end.', fixHint: 'Use margin-inline-start / margin-inline-end.' },
  { id: 'css/physical-padding', severity: 'warn', fixable: true, description: 'Physical padding-left/padding-right instead of logical padding-inline-start/padding-inline-end.', fixHint: 'Use padding-inline-start / padding-inline-end.' },
  { id: 'css/physical-position', severity: 'warn', fixable: true, description: 'Physical left/right positioning instead of inset-inline-start/inset-inline-end.', fixHint: 'Use inset-inline-start / inset-inline-end.' },
  { id: 'css/physical-border', severity: 'warn', fixable: true, description: 'Physical border-left/border-right (incl. -width/-style/-color) instead of border-inline-start/border-inline-end.', fixHint: 'Use border-inline-start / border-inline-end.' },
  { id: 'css/physical-radius', severity: 'info', fixable: true, description: 'Physical corner radii (border-top-left-radius etc.) instead of logical corner radii.', fixHint: 'Use border-start-start-radius / border-start-end-radius / border-end-start-radius / border-end-end-radius.' },
  { id: 'css/text-align', severity: 'warn', fixable: true, description: 'text-align: left/right instead of the direction-aware start/end.', fixHint: 'Use text-align: start / end.' },
  { id: 'css/float', severity: 'info', fixable: true, description: 'float/clear with physical left/right instead of inline-start/inline-end.', fixHint: 'Use float: inline-start / inline-end (same for clear).' },
  { id: 'css/transform-translate', severity: 'info', fixable: false, description: 'translateX() in a transform moves along the physical x-axis; direction needs review for RTL.', fixHint: 'Review the translate direction; consider a logical offset or [dir=rtl] override.' },
  { id: 'css/letter-spacing-arabic', severity: 'warn', fixable: false, description: 'Non-zero letter-spacing breaks Arabic letter joining when applied to Arabic text.', fixHint: 'Remove letter-spacing for Arabic text or scope it to Latin-only selectors.' },
  { id: 'css/font-arabic', severity: 'info', fixable: false, description: 'font-family stack has no Arabic-capable font and no generic sans-serif/system-ui fallback.', fixHint: 'Add an Arabic-capable font (e.g. Cairo, Tajawal, IBM Plex Sans Arabic) or a sans-serif fallback.' },
  { id: 'html/missing-dir', severity: 'error', fixable: false, description: '<html> has no dir attribute; the document direction is undefined.', fixHint: 'Add dir="rtl" (or dir="ltr") to the <html> element.' },
  { id: 'html/missing-lang', severity: 'error', fixable: false, description: '<html> has no lang attribute; language-dependent direction handling cannot work.', fixHint: 'Add a lang attribute (e.g. lang="ar") to the <html> element.' },
  { id: 'html/lang-dir-mismatch', severity: 'warn', fixable: false, description: 'Document lang and dir disagree (RTL language without dir="rtl", or dir="rtl" with a non-RTL language).', fixHint: 'Set dir="rtl" for ar/fa/ur/he documents and dir="ltr" otherwise.' },
  { id: 'html/physical-attr', severity: 'warn', fixable: true, description: 'Deprecated align="left|right" attribute uses a physical direction.', fixHint: 'Replace with style="text-align:start" / "text-align:end".' },
  { id: 'html/bidi-isolation', severity: 'warn', fixable: false, description: 'Phone number, email or URL in raw text without bidi isolation (<bdi>, dir or unicode-bidi) can render reordered in RTL text.', fixHint: 'Wrap the value in <bdi> or an element with dir="ltr".' },
  { id: 'html/icon-direction', severity: 'info', fixable: false, description: 'Directional icon class (arrow/chevron/back/next/prev/forward) may point the wrong way in RTL.', fixHint: 'Mirror the icon in RTL (e.g. scaleX(-1) under [dir=rtl]) or use a logical icon.' },
  { id: 'tw/physical-spacing', severity: 'warn', fixable: true, description: 'Tailwind physical spacing utilities ml-/mr-/pl-/pr- instead of logical ms-/me-/ps-/pe-.', fixHint: 'Use ms-/me-/ps-/pe-.' },
  { id: 'tw/physical-position', severity: 'warn', fixable: true, description: 'Tailwind left-/right- positioning utilities instead of start-/end-.', fixHint: 'Use start-/end-.' },
  { id: 'tw/text-align', severity: 'warn', fixable: true, description: 'Tailwind text-left/text-right instead of text-start/text-end.', fixHint: 'Use text-start / text-end.' },
  { id: 'tw/border', severity: 'warn', fixable: true, description: 'Tailwind border-l/border-r instead of border-s/border-e.', fixHint: 'Use border-s / border-e.' },
  { id: 'tw/rounded', severity: 'info', fixable: true, description: 'Tailwind physical rounded corners (rounded-l/tl/tr/bl/br) instead of logical rounded-s/ss/se/es/ee.', fixHint: 'Use rounded-s/e/ss/se/es/ee.' },
  { id: 'tw/space-divide', severity: 'warn', fixable: false, description: 'Tailwind space-x-/divide-x- lay out along the physical axis and need an RTL review.', fixHint: 'Add rtl:space-x-reverse (or divide-x-reverse) or switch to gap.' },
  { id: 'tw/translate', severity: 'info', fixable: false, description: 'Tailwind translate-x- moves along the physical x-axis; direction needs review for RTL.', fixHint: 'Review the translate direction for RTL.' },
  { id: 'js/physical-style', severity: 'warn', fixable: true, description: 'Physical CSS-in-JS style keys/values (marginLeft, textAlign: "left", ...) instead of logical equivalents.', fixHint: 'Use marginInlineStart, textAlign: "start", etc.' },
  { id: 'js/dir-ltr-arabic', severity: 'warn', fixable: false, description: 'Element forces dir="ltr" around Arabic text.', fixHint: 'Remove the hardcoded dir="ltr" or set dir="auto" so Arabic text lays out RTL.' },
];

export const RULE_MAP = Object.fromEntries(RULES.map((r) => [r.id, r]));

export function makeLineIndex(code) {
  const starts = [0];
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

export function posToLineCol(lineIndex, index) {
  let lo = 0;
  let hi = lineIndex.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineIndex[mid] <= index) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: index - lineIndex[lo] + 1 };
}

export function makeFinding(ctx, ruleId, message, index, opts) {
  const o = opts || {};
  const meta = RULE_MAP[ruleId];
  const pos = posToLineCol(ctx.lineIndex, ctx.offset + index);
  return {
    ruleId,
    severity: meta.severity,
    message,
    line: pos.line,
    column: pos.column,
    fixable: o.fixable !== undefined ? o.fixable : meta.fixable,
    fixHint: o.fixHint !== undefined ? o.fixHint : meta.fixHint,
  };
}

// Record a finding and (optionally) its fix edit. Edit offsets are local to
// the scanned segment; they are stored absolute (segment offset applied).
export function addFinding(out, ctx, ruleId, message, index, edit, opts) {
  out.findings.push(makeFinding(ctx, ruleId, message, index, opts));
  if (edit) {
    out.edits.push({
      start: ctx.offset + edit.start,
      end: ctx.offset + edit.end,
      replacement: edit.replacement,
      ruleId,
    });
  }
}

function blankRange(out, a, b) {
  for (let i = a; i < b; i++) {
    if (out[i] !== '\n') out[i] = ' ';
  }
}

function maskCode(code, opts) {
  const out = code.split('');
  const n = code.length;
  let i = 0;
  while (i < n) {
    const c = code[i];
    const c2 = code[i + 1];
    if (c === '/' && c2 === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      blankRange(out, i, stop);
      i = stop;
      continue;
    }
    if (opts.lineComments && c === '/' && c2 === '/') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      blankRange(out, i, end);
      i = end;
      continue;
    }
    if (opts.strings && (c === '"' || c === "'" || (opts.templates && c === '`'))) {
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === c) {
          j++;
          break;
        }
        if (c !== '`' && code[j] === '\n') break;
        j++;
      }
      blankRange(out, i, j);
      i = j;
      continue;
    }
    i++;
  }
  return out.join('');
}

// CSS: blank /* */ comments and quoted strings.
export function maskCss(code) {
  return maskCode(code, { lineComments: false, strings: true, templates: false });
}

// JS/TS: blank comments, strings and template literals.
export function maskJs(code) {
  return maskCode(code, { lineComments: true, strings: true, templates: true });
}

// Comments only (strings kept) — used when class attribute values must stay
// readable, e.g. Tailwind scanning.
export function maskComments(code, lineComments) {
  return maskCode(code, { lineComments: !!lineComments, strings: false, templates: false });
}

// HTML: blank <!-- --> comments and JSX {/* */} comments.
export function maskHtml(code) {
  const out = code.split('');
  const n = code.length;
  let i = 0;
  while (i < n) {
    if (code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const stop = end === -1 ? n : end + 3;
      blankRange(out, i, stop);
      i = stop;
      continue;
    }
    if (code.startsWith('{/*', i)) {
      const end = code.indexOf('*/}', i + 3);
      const stop = end === -1 ? n : end + 3;
      blankRange(out, i, stop);
      i = stop;
      continue;
    }
    i++;
  }
  return out.join('');
}

export function blankSpan(code, start, end) {
  const out = code.split('');
  blankRange(out, start, end);
  return out.join('');
}

// Apply non-overlapping edits (descending order). Returns the new code and
// how many edits were applied.
export function applyEdits(code, edits) {
  const sorted = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
  let result = code;
  let applied = 0;
  let minStart = Infinity;
  for (const e of sorted) {
    if (e.end > minStart) continue;
    result = result.slice(0, e.start) + e.replacement + result.slice(e.end);
    minStart = e.start;
    applied++;
  }
  return { code: result, applied };
}
