// Roeia RTL Audit — CSS rules (css/*).
// Declarations are located on a comment/string-masked copy, so fixes can
// never rewrite inside /* */ comments or quoted strings. Only declarations
// inside rule blocks (brace depth >= 1) are considered, which keeps
// selectors like .left:hover and @media parameters out of scope.

import { addFinding, maskCss } from './util.js';
import { scanTwTokens } from './rules-tailwind.js';

const PROP_RENAMES = {
  'margin-left': ['css/physical-margin', 'margin-inline-start'],
  'margin-right': ['css/physical-margin', 'margin-inline-end'],
  'padding-left': ['css/physical-padding', 'padding-inline-start'],
  'padding-right': ['css/physical-padding', 'padding-inline-end'],
  left: ['css/physical-position', 'inset-inline-start'],
  right: ['css/physical-position', 'inset-inline-end'],
  'border-left': ['css/physical-border', 'border-inline-start'],
  'border-right': ['css/physical-border', 'border-inline-end'],
  'border-left-width': ['css/physical-border', 'border-inline-start-width'],
  'border-left-style': ['css/physical-border', 'border-inline-start-style'],
  'border-left-color': ['css/physical-border', 'border-inline-start-color'],
  'border-right-width': ['css/physical-border', 'border-inline-end-width'],
  'border-right-style': ['css/physical-border', 'border-inline-end-style'],
  'border-right-color': ['css/physical-border', 'border-inline-end-color'],
  'border-top-left-radius': ['css/physical-radius', 'border-start-start-radius'],
  'border-top-right-radius': ['css/physical-radius', 'border-start-end-radius'],
  'border-bottom-left-radius': ['css/physical-radius', 'border-end-start-radius'],
  'border-bottom-right-radius': ['css/physical-radius', 'border-end-end-radius'],
};

const ARABIC_FONT_HINTS = [
  'arabic', 'cairo', 'tajawal', 'rubik', 'almarai', 'amiri', 'scheherazade',
  'lateef', 'harmattan', 'el messiri', 'changa', 'readex', 'noto naskh',
  'noto kufi', 'plex sans arabic', 'kufi', 'naskh', 'droid arabic',
];

function fontStackOk(valueOrig) {
  const cleaned = valueOrig.replace(/\/\*[\s\S]*?\*\//g, ' ').toLowerCase();
  if (ARABIC_FONT_HINTS.some((h) => cleaned.includes(h))) return true;
  const tokens = cleaned.split(',').map((t) => t.trim().replace(/["']/g, '').replace(/!important/g, '').trim());
  return tokens.some((t) => t === 'sans-serif' || t === 'system-ui' || t === 'ui-sans-serif');
}

function braceDepths(masked) {
  const depth = new Int32Array(masked.length + 1);
  let d = 0;
  for (let i = 0; i < masked.length; i++) {
    depth[i] = d;
    if (masked[i] === '{') d++;
    else if (masked[i] === '}') d = Math.max(0, d - 1);
  }
  depth[masked.length] = d;
  return depth;
}

function scanDeclarations(masked, original, ctx, out, requireDepth) {
  const depth = requireDepth ? braceDepths(masked) : null;
  const propRe = /([a-zA-Z][a-zA-Z-]*)\s*:/g;
  let m;
  while ((m = propRe.exec(masked)) !== null) {
    const propStart = m.index;
    const prop = m[1].toLowerCase();
    // Never match the tail of a longer identifier or a custom property
    // (--margin-left) or a vendor-prefixed name.
    const before = propStart > 0 ? masked[propStart - 1] : '';
    if (/[-\w]/.test(before)) continue;
    if (requireDepth && depth[propStart] < 1) continue;
    // Declaration position: the property must follow '{', ';', '}' or a
    // line start — this keeps selectors like .margin-left:hover out.
    let p = propStart - 1;
    while (p >= 0 && (masked[p] === ' ' || masked[p] === '\t')) p--;
    const prev = p >= 0 ? masked[p] : '';
    if (prev !== '' && prev !== ';' && prev !== '{' && prev !== '}' && prev !== '\n') continue;

    const valueStart = propStart + m[0].length;
    let valueEnd = valueStart;
    while (valueEnd < masked.length && masked[valueEnd] !== ';' && masked[valueEnd] !== '}') valueEnd++;
    const valueMasked = masked.slice(valueStart, valueEnd);
    const valueOrig = original.slice(valueStart, valueEnd);

    const rename = PROP_RENAMES[prop];
    if (rename) {
      addFinding(
        out,
        ctx,
        rename[0],
        `'${prop}' is physical; use '${rename[1]}'.`,
        propStart,
        { start: propStart, end: propStart + m[1].length, replacement: rename[1] }
      );
      continue;
    }

    if (prop === 'text-align') {
      const vm = /\b(left|right)\b/i.exec(valueMasked);
      if (vm) {
        const fixed = vm[1].toLowerCase() === 'left' ? 'start' : 'end';
        const at = valueStart + vm.index;
        addFinding(out, ctx, 'css/text-align', `'text-align: ${vm[1].toLowerCase()}' is physical; use 'text-align: ${fixed}'.`, at, {
          start: at,
          end: at + vm[1].length,
          replacement: fixed,
        });
      }
      continue;
    }

    if (prop === 'float' || prop === 'clear') {
      const vm = /\b(left|right)\b/i.exec(valueMasked);
      if (vm) {
        const fixed = vm[1].toLowerCase() === 'left' ? 'inline-start' : 'inline-end';
        const at = valueStart + vm.index;
        addFinding(out, ctx, 'css/float', `'${prop}: ${vm[1].toLowerCase()}' is physical; use '${prop}: ${fixed}'.`, at, {
          start: at,
          end: at + vm[1].length,
          replacement: fixed,
        });
      }
      continue;
    }

    if (prop === 'transform') {
      const tre = /translateX\s*\(/g;
      let tm;
      while ((tm = tre.exec(valueMasked)) !== null) {
        addFinding(
          out,
          ctx,
          'css/transform-translate',
          'translateX() moves along the physical x-axis; review its direction for RTL.',
          valueStart + tm.index,
          null
        );
      }
      continue;
    }

    if (prop === 'letter-spacing') {
      const v = valueMasked.replace(/!important/gi, '').trim().toLowerCase();
      const isZero = v === 'normal' || /^0(\.0+)?(px|em|rem|%|pt|vw|vh|ch)?$/.test(v);
      if (!isZero && !v.startsWith('var(')) {
        addFinding(
          out,
          ctx,
          'css/letter-spacing-arabic',
          `'letter-spacing: ${v}' breaks Arabic letter joining if applied to Arabic text.`,
          propStart,
          null
        );
      }
      continue;
    }

    if (prop === 'font-family') {
      if (!fontStackOk(valueOrig)) {
        addFinding(
          out,
          ctx,
          'css/font-arabic',
          'font-family stack has no Arabic-capable font and no sans-serif/system-ui fallback.',
          propStart,
          null
        );
      }
      continue;
    }
  }
}

function scanApply(masked, ctx, out) {
  const re = /@apply\b([^;{}]*);?/gd;
  let m;
  while ((m = re.exec(masked)) !== null) {
    scanTwTokens(m[1], m.indices[1][0], ctx, out);
  }
}

export function scanCss(code, ctx, out, opts) {
  const masked = maskCss(code);
  // opts.bare: styled-components templates hold bare declarations with no
  // enclosing rule block, so the brace-depth requirement is dropped (the
  // declaration-position guard still applies).
  scanDeclarations(masked, code, ctx, out, !(opts && opts.bare));
  scanApply(masked, ctx, out);
}

// Inline style="..." attribute bodies: declarations without braces.
export function scanStyleAttr(value, baseOffset, ctx, out) {
  const masked = maskCss(value);
  const subCtx = { lineIndex: ctx.lineIndex, offset: ctx.offset + baseOffset, filename: ctx.filename };
  scanDeclarations(masked, value, subCtx, out, false);
}
