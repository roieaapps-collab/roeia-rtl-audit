// Roeia RTL Audit — JS/TS rules (js/*).
// CamelCase style keys are matched on a comment/string-masked copy; string
// values (textAlign: 'left') are then read back from the original source.
// left/right keys are only flagged in a style context (a style={{...}}
// object or an object that already carries style properties), so plain
// data objects like { left: node } stay clean.

import { addFinding, maskJs } from './util.js';
import { scanCss } from './rules-css.js';

const KEYMAP = {
  marginLeft: 'marginInlineStart',
  marginRight: 'marginInlineEnd',
  paddingLeft: 'paddingInlineStart',
  paddingRight: 'paddingInlineEnd',
  borderLeft: 'borderInlineStart',
  borderRight: 'borderInlineEnd',
  borderLeftWidth: 'borderInlineStartWidth',
  borderLeftStyle: 'borderInlineStartStyle',
  borderLeftColor: 'borderInlineStartColor',
  borderRightWidth: 'borderInlineEndWidth',
  borderRightStyle: 'borderInlineEndStyle',
  borderRightColor: 'borderInlineEndColor',
  borderTopLeftRadius: 'borderStartStartRadius',
  borderTopRightRadius: 'borderStartEndRadius',
  borderBottomLeftRadius: 'borderEndStartRadius',
  borderBottomRightRadius: 'borderEndEndRadius',
};

const STYLE_HINT_RE = /\b(position|top|bottom|display|width|height|zIndex|transform|background|backgroundColor|color|fontSize|fontWeight|opacity|flex|flexDirection|justifyContent|alignItems|gap|inset|textAlign|float|clear|overflow|borderRadius|lineHeight)\b/;

function enclosingObjectStart(masked, idx) {
  let depth = 0;
  for (let i = idx - 1; i >= 0; i--) {
    const c = masked[i];
    if (c === '}') depth++;
    else if (c === '{') {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
}

function matchingBrace(masked, start) {
  let depth = 0;
  for (let i = start; i < masked.length; i++) {
    if (masked[i] === '{') depth++;
    else if (masked[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return masked.length;
}

function isStyleContext(masked, idx) {
  const objStart = enclosingObjectStart(masked, idx);
  if (objStart === -1) return false;
  const before = masked.slice(Math.max(0, objStart - 40), objStart);
  if (/style\s*=\s*\{\s*$/.test(before) || /style\s*:\s*$/.test(before)) return true;
  const body = masked.slice(objStart, matchingBrace(masked, objStart) + 1);
  if (STYLE_HINT_RE.test(body)) return true;
  for (const key of Object.keys(KEYMAP)) {
    if (new RegExp('\\b' + key + '\\b').test(body)) return true;
  }
  return false;
}

function blankTemplateExprs(text) {
  const out = text.split('');
  const n = text.length;
  let i = 0;
  while (i < n) {
    if (text[i] === '$' && text[i + 1] === '{') {
      let depth = 0;
      let j = i + 1;
      while (j < n) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
        j++;
      }
      for (let k = i; k < j; k++) {
        if (out[k] !== '\n') out[k] = ' ';
      }
      i = j;
    } else {
      i++;
    }
  }
  return out.join('');
}

export function scanJs(code, ctx, out) {
  const masked = maskJs(code);
  const keyAlt = Object.keys(KEYMAP).join('|');

  // Unambiguous camelCase keys: object keys and member access (el.style.x).
  const keyRe = new RegExp('(?<![\\w$.])(' + keyAlt + ')\\s*:|\\.(' + keyAlt + ')\\b', 'gd');
  let m;
  while ((m = keyRe.exec(masked)) !== null) {
    const g = m[1] !== undefined ? 1 : 2;
    const key = m[g];
    const start = m.indices[g][0];
    const end = m.indices[g][1];
    addFinding(out, ctx, 'js/physical-style', `'${key}' is physical; use '${KEYMAP[key]}'.`, start, {
      start,
      end,
      replacement: KEYMAP[key],
    });
  }

  // left/right object keys, only in a style context.
  const lrRe = /(?<![\w$.])(left|right)\s*:/gd;
  while ((m = lrRe.exec(masked)) !== null) {
    if (!isStyleContext(masked, m.index)) continue;
    const key = m[1];
    const fixed = key === 'left' ? 'insetInlineStart' : 'insetInlineEnd';
    addFinding(out, ctx, 'js/physical-style', `'${key}' is physical; use '${fixed}'.`, m.indices[1][0], {
      start: m.indices[1][0],
      end: m.indices[1][1],
      replacement: fixed,
    });
  }

  // el.style.left / el.style.right assignments.
  const styleMemberRe = /\.style\.(left|right)\b/gd;
  while ((m = styleMemberRe.exec(masked)) !== null) {
    const key = m[1];
    const fixed = key === 'left' ? 'insetInlineStart' : 'insetInlineEnd';
    addFinding(out, ctx, 'js/physical-style', `'style.${key}' is physical; use 'style.${fixed}'.`, m.indices[1][0], {
      start: m.indices[1][0],
      end: m.indices[1][1],
      replacement: fixed,
    });
  }

  // String values: textAlign: 'left', float: 'right', clear: 'left'.
  const valueProps = [
    ['textAlign', { left: 'start', right: 'end' }],
    ['float', { left: 'inline-start', right: 'inline-end' }],
    ['clear', { left: 'inline-start', right: 'inline-end' }],
  ];
  for (const [prop, map] of valueProps) {
    const re = new RegExp('(?<![\\w$.])' + prop + '\\s*:', 'g');
    while ((m = re.exec(masked)) !== null) {
      const valueStart = m.index + m[0].length;
      const vm = /^\s*(['"])(left|right)\1/.exec(code.slice(valueStart));
      if (!vm) continue;
      const wordStart = valueStart + vm[0].indexOf(vm[2]);
      addFinding(
        out,
        ctx,
        'js/physical-style',
        `'${prop}: "${vm[2]}"' is physical; use '${prop}: "${map[vm[2]]}"'.`,
        wordStart,
        { start: wordStart, end: wordStart + vm[2].length, replacement: map[vm[2]] }
      );
    }
  }

  // styled-components / css`` template literals: audit the CSS inside.
  const tplRe = /\b(?:styled(?:\.\w+|\([^)]*\))|css|createGlobalStyle)\s*`([^`]*)`/gd;
  while ((m = tplRe.exec(code)) !== null) {
    const innerStart = m.indices[1][0];
    const inner = blankTemplateExprs(m[1]);
    const subCtx = { lineIndex: ctx.lineIndex, offset: ctx.offset + innerStart, filename: ctx.filename };
    scanCss(inner, subCtx, out, { bare: true });
  }
}
