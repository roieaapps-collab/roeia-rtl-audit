// Roeia RTL Audit — HTML/JSX rules (html/*, js/dir-ltr-arabic).
// A small tag-stack scanner: text nodes are checked for un-isolated
// phone/email/URL values, <html> for dir/lang, elements for align
// attributes, inline styles and hardcoded dir="ltr" around Arabic text.
// Directional icon classes are reported by the Tailwind class scanner,
// which sees every class/className attribute form.

import { addFinding, blankSpan, maskHtml, RTL_LANGS } from './util.js';
import { scanStyleAttr } from './rules-css.js';

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

const ARABIC_RE = /[؀-ۿ]/;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/g;
const PHONE_RE = /(?<![\d\w])\+?\d[\d\s-]{6,}\d(?![\d\w])/g;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function blankScriptStyle(work) {
  let result = work;
  const re = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/gid;
  let m;
  while ((m = re.exec(work)) !== null) {
    result = blankSpan(result, m.indices[2][0], m.indices[2][1]);
  }
  return result;
}

// Blank JSX {...} expression containers (brace-matched, strings skipped) so
// code inside expressions is never mistaken for markup text. Only braces
// inside tags or JSX text regions are blanked — plain JS blocks (function
// bodies, objects) outside JSX are left alone.
function blankJsxExpressions(work) {
  const out = work.split('');
  const n = work.length;
  const blankExpr = (start) => {
    let depth = 0;
    let j = start;
    while (j < n) {
      const c = work[j];
      if (c === '"' || c === "'" || c === '`') {
        j++;
        while (j < n && work[j] !== c) {
          if (work[j] === '\\') j++;
          j++;
        }
        j++;
        continue;
      }
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
      j++;
    }
    for (let k = start; k < j; k++) {
      if (out[k] !== '\n') out[k] = ' ';
    }
    return j;
  };

  let state = 'code'; // code -> tag -> text -> tag ...
  let i = 0;
  while (i < n) {
    const c = work[i];
    if (state === 'code' || state === 'text') {
      if (c === '<' && /[a-zA-Z/!]/.test(work[i + 1] || '')) {
        state = 'tag';
        i++;
        continue;
      }
      if (state === 'text' && c === '{') {
        i = blankExpr(i);
        continue;
      }
      i++;
      continue;
    }
    // state === 'tag'
    if (c === '"' || c === "'") {
      i++;
      while (i < n && work[i] !== c) i++;
      i++;
      continue;
    }
    if (c === '{') {
      i = blankExpr(i);
      continue;
    }
    if (c === '>') state = 'text';
    i++;
  }
  return out.join('');
}

function parseAttrs(attrText, attrBase) {
  const attrs = {};
  const re = /([a-zA-Z][\w.-]*)\s*(?:=\s*("[^"]*"|'[^']*'|\{[^}]*\}))?/gd;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    const name = m[1].toLowerCase();
    if (attrs[name]) continue;
    let value = null;
    let valueStart = -1;
    let quoted = false;
    if (m[2] !== undefined) {
      const raw = m[2];
      const rawStart = attrBase + m.indices[2][0];
      if (raw.startsWith('"') || raw.startsWith("'")) {
        value = raw.slice(1, -1);
        valueStart = rawStart + 1;
        quoted = true;
      } else {
        const inner = /^\{\s*(['"])([\s\S]*)\1\s*\}$/.exec(raw);
        value = inner ? inner[2] : raw;
        valueStart = rawStart;
      }
    }
    attrs[name] = {
      value,
      valueStart,
      quoted,
      start: attrBase + m.indices[0][0],
      end: attrBase + m.indices[0][1],
    };
  }
  return attrs;
}

function checkBidiText(text, absStart, stack, ctx, out) {
  if (!text.trim()) return;
  // A dir attribute isolates only on an inline wrapper — the document-level
  // dir on <html>/<body> sets the base direction and does not isolate runs.
  const isolated = stack.some(
    (f) =>
      f.tag === 'bdi' ||
      (f.hasDir && f.tag !== 'html' && f.tag !== 'body') ||
      f.styleUnicode ||
      f.tag === 'script' ||
      f.tag === 'style'
  );
  if (isolated) return;

  const spans = [];
  let m;
  EMAIL_RE.lastIndex = 0;
  while ((m = EMAIL_RE.exec(text)) !== null) spans.push({ start: m.index, end: m.index + m[0].length, kind: 'Email address', value: m[0] });
  URL_RE.lastIndex = 0;
  while ((m = URL_RE.exec(text)) !== null) spans.push({ start: m.index, end: m.index + m[0].length, kind: 'URL', value: m[0] });
  PHONE_RE.lastIndex = 0;
  while ((m = PHONE_RE.exec(text)) !== null) {
    const value = m[0].trim();
    const digits = value.replace(/\D/g, '').length;
    if (digits < 7) continue;
    if (DATE_RE.test(value)) continue;
    const start = m.index;
    const end = m.index + m[0].length;
    if (spans.some((s) => start < s.end && end > s.start)) continue;
    spans.push({ start, end, kind: 'Phone-like number', value });
  }
  spans.sort((a, b) => a.start - b.start);
  for (const s of spans) {
    addFinding(
      out,
      ctx,
      'html/bidi-isolation',
      `${s.kind} '${s.value}' appears in text without bidi isolation; wrap it in <bdi> or dir="ltr".`,
      absStart + s.start,
      null
    );
  }
}

export function scanHtml(code, ctx, out, opts) {
  const jsx = !!(opts && opts.jsx);
  let work = maskHtml(code);
  work = blankScriptStyle(work);
  if (jsx) work = blankJsxExpressions(work);

  const stack = [];
  let htmlChecked = false;
  let lastEnd = 0;

  const finishFrame = (frame) => {
    if (frame.dir === 'ltr' && ARABIC_RE.test(frame.text)) {
      addFinding(
        out,
        ctx,
        'js/dir-ltr-arabic',
        `<${frame.tag}> forces dir="ltr" around Arabic text.`,
        frame.startIndex,
        null
      );
    }
  };

  const handleText = (text, absStart) => {
    if (!text) return;
    for (const f of stack) f.text += text;
    if (stack.length) checkBidiText(text, absStart, stack, ctx, out);
  };

  const tagRe = /<(\/?)([a-zA-Z][\w.-]*)((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*?)(\/?)>/g;
  let m;
  while ((m = tagRe.exec(work)) !== null) {
    handleText(work.slice(lastEnd, m.index), lastEnd);
    lastEnd = m.index + m[0].length;
    const isClose = m[1] === '/';
    const tag = m[2].toLowerCase();

    if (isClose) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          const popped = stack.splice(i);
          for (const f of popped) finishFrame(f);
          break;
        }
      }
      continue;
    }

    const attrBase = m.index + 1 + m[2].length;
    const attrs = parseAttrs(m[3] || '', attrBase);

    if (tag === 'html' && !htmlChecked) {
      htmlChecked = true;
      const lang = attrs.lang && attrs.lang.value ? attrs.lang.value.trim().toLowerCase() : null;
      const dir = attrs.dir && attrs.dir.value ? attrs.dir.value.trim().toLowerCase() : null;
      if (!attrs.dir) {
        addFinding(out, ctx, 'html/missing-dir', '<html> has no dir attribute.', m.index, null);
      }
      if (!attrs.lang) {
        addFinding(out, ctx, 'html/missing-lang', '<html> has no lang attribute.', m.index, null);
      }
      if (lang && dir) {
        const primary = lang.split('-')[0];
        const rtlLang = RTL_LANGS.includes(primary);
        if ((rtlLang && dir !== 'rtl') || (!rtlLang && dir === 'rtl')) {
          addFinding(
            out,
            ctx,
            'html/lang-dir-mismatch',
            `<html lang="${lang}" dir="${dir}">: language and direction disagree.`,
            m.index,
            null
          );
        }
      }
    }

    if (attrs.align && attrs.align.value && /^(left|right)$/i.test(attrs.align.value.trim())) {
      const side = attrs.align.value.trim().toLowerCase();
      const logical = side === 'left' ? 'start' : 'end';
      const canFix = !jsx && !attrs.style;
      const edit = canFix
        ? { start: attrs.align.start, end: attrs.align.end, replacement: `style="text-align:${logical}"` }
        : null;
      addFinding(
        out,
        ctx,
        'html/physical-attr',
        `align="${side}" is physical; use text-align: ${logical}.`,
        attrs.align.start,
        edit,
        { fixable: canFix }
      );
    }

    if (attrs.style && attrs.style.quoted && attrs.style.value !== null) {
      scanStyleAttr(attrs.style.value, attrs.style.valueStart, ctx, out);
    }

    const selfClosing = m[4] === '/' || VOID_TAGS.has(tag);
    if (!selfClosing) {
      const styleVal = attrs.style && attrs.style.value ? attrs.style.value : '';
      stack.push({
        tag,
        startIndex: m.index,
        dir: attrs.dir && attrs.dir.value ? attrs.dir.value.trim().toLowerCase() : null,
        hasDir: !!attrs.dir,
        styleUnicode: /unicode-bidi|direction\s*:/i.test(styleVal),
        text: '',
      });
    }
  }
  handleText(work.slice(lastEnd), lastEnd);
  for (const f of stack) finishFrame(f);
}
