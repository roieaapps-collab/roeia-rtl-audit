// Roeia RTL Audit — Tailwind physical utility rules (tw/*).
// Token-level analysis: variant prefixes (hover:, md:, rtl:), the negative
// sign (-ml-4) and arbitrary values (ml-[13px]) are preserved by fixes.

import { addFinding, maskComments, maskHtml } from './util.js';

export function splitVariants(token) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of token) {
    if (ch === '[') depth++;
    else if (ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ':' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return { variants: parts.slice(0, -1), base: parts[parts.length - 1] };
}

const SPACING_MAP = { ml: 'ms', mr: 'me', pl: 'ps', pr: 'pe' };
const POSITION_MAP = { left: 'start', right: 'end' };
const ROUNDED_MAP = { tl: 'ss', tr: 'se', bl: 'es', br: 'ee', l: 's', r: 'e' };

// Returns { ruleId, fixedToken|null, message } or null when the token is clean.
export function analyzeTwToken(token) {
  const { variants, base } = splitVariants(token);
  let neg = false;
  let b = base;
  if (b.startsWith('-')) {
    neg = true;
    b = b.slice(1);
  }
  const rebuild = (newBase) =>
    (variants.length ? variants.join(':') + ':' : '') + (neg ? '-' : '') + newBase;

  let m = /^(ml|mr|pl|pr)-(.+)$/.exec(b);
  if (m) {
    const fixed = rebuild(SPACING_MAP[m[1]] + '-' + m[2]);
    return { ruleId: 'tw/physical-spacing', fixedToken: fixed, message: `'${token}' is physical; use '${fixed}'.` };
  }

  if (b === 'text-left' || b === 'text-right') {
    const fixed = rebuild(b === 'text-left' ? 'text-start' : 'text-end');
    return { ruleId: 'tw/text-align', fixedToken: fixed, message: `'${token}' is physical; use '${fixed}'.` };
  }

  m = /^border-(l|r)(-.+)?$/.exec(b);
  if (m) {
    const fixed = rebuild('border-' + (m[1] === 'l' ? 's' : 'e') + (m[2] || ''));
    return { ruleId: 'tw/border', fixedToken: fixed, message: `'${token}' is physical; use '${fixed}'.` };
  }

  m = /^rounded-(tl|tr|bl|br|l|r)(-.+)?$/.exec(b);
  if (m) {
    const fixed = rebuild('rounded-' + ROUNDED_MAP[m[1]] + (m[2] || ''));
    return { ruleId: 'tw/rounded', fixedToken: fixed, message: `'${token}' is physical; use '${fixed}'.` };
  }

  m = /^(left|right)-(.+)$/.exec(b);
  if (m) {
    const fixed = rebuild(POSITION_MAP[m[1]] + '-' + m[2]);
    return { ruleId: 'tw/physical-position', fixedToken: fixed, message: `'${token}' is physical; use '${fixed}'.` };
  }

  if (b === 'space-x-reverse' || b === 'divide-x-reverse') return null;
  if (/^space-x-/.test(b) || /^divide-x-/.test(b)) {
    return {
      ruleId: 'tw/space-divide',
      fixedToken: null,
      message: `'${token}' lays out along the physical x-axis; add rtl:space-x-reverse (or divide-x-reverse) or use gap.`,
    };
  }

  if (/^translate-x-/.test(b)) {
    return {
      ruleId: 'tw/translate',
      fixedToken: null,
      message: `'${token}' translates along the physical x-axis; review its direction for RTL.`,
    };
  }

  return null;
}

const ICON_RE = /(arrow|chevron)-(left|right)|(^|[-_])(back|forward|next|prev)([-_]|$)/i;

export function isIconToken(token) {
  return ICON_RE.test(splitVariants(token).base);
}

// Scan a whitespace-separated class list (a class attribute value or an
// @apply body). baseOffset is the offset of `text` inside the scanned segment.
export function scanTwTokens(text, baseOffset, ctx, out) {
  const tokens = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    tokens.push({ token: m[0], index: baseOffset + m.index });
  }
  const bases = tokens.map((t) => splitVariants(t.token).base);
  const hasSpaceReverse = bases.includes('space-x-reverse');
  const hasDivideReverse = bases.includes('divide-x-reverse');
  let iconReported = false;

  for (const t of tokens) {
    const res = analyzeTwToken(t.token);
    if (res) {
      const base = splitVariants(t.token).base.replace(/^-/, '');
      const suppressed =
        res.ruleId === 'tw/space-divide' &&
        ((base.startsWith('space-x-') && hasSpaceReverse) ||
          (base.startsWith('divide-x-') && hasDivideReverse));
      if (!suppressed) {
        const edit = res.fixedToken
          ? { start: t.index, end: t.index + t.token.length, replacement: res.fixedToken }
          : null;
        addFinding(out, ctx, res.ruleId, res.message, t.index, edit);
      }
    }
    if (!iconReported && isIconToken(t.token)) {
      iconReported = true;
      addFinding(
        out,
        ctx,
        'html/icon-direction',
        `Directional icon class '${t.token}' may point the wrong way in RTL; mirror it under [dir=rtl].`,
        t.index,
        null
      );
    }
  }
}

// Find class / className attributes and scan their values. In JSX template
// literals only the static parts are scanned (expressions are left alone).
export function scanTailwind(code, ctx, out, opts) {
  const jsx = !!(opts && opts.jsx);
  const work = jsx ? maskComments(code, true) : maskHtml(code);
  const attrRe = /\b(?:class|className)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*"([^"]*)"\s*\}|\{\s*'([^']*)'\s*\}|\{`([^`]*)`\})/gd;
  let m;
  while ((m = attrRe.exec(work)) !== null) {
    for (let g = 1; g <= 5; g++) {
      if (m[g] === undefined) continue;
      const value = m[g];
      const valueStart = m.indices[g][0];
      if (g === 5) {
        // Template literal: scan static segments between ${...} expressions.
        const exprRe = /\$\{[^}]*\}/g;
        let last = 0;
        let em;
        while ((em = exprRe.exec(value)) !== null) {
          scanTwTokens(value.slice(last, em.index), valueStart + last, ctx, out);
          last = em.index + em[0].length;
        }
        scanTwTokens(value.slice(last), valueStart + last, ctx, out);
      } else {
        scanTwTokens(value, valueStart, ctx, out);
      }
    }
  }
}
