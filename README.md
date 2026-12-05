# فحص الاتجاه العربي — Roeia RTL Audit

أداة مفتوحة المصدر من [شركة رؤية](https://roeia.com) تفحص جاهزية كودك للعربية والاتجاه RTL، وتُصلح تلقائياً الخصائص الفيزيائية (`margin-left` وأخواتها) إلى خصائص منطقية (`margin-inline-start`) تعمل في الاتجاهين من كود واحد. تدعم CSS وHTML وJSX/TSX وكلاسات Tailwind وكائنات الستايل في JavaScript، وتمنحك درجة جاهزية من 100 وتقديراً من A إلى F.

> **EN summary:** Roeia RTL Audit scans CSS, HTML, JSX and Tailwind code for physical-direction patterns that break Arabic RTL layouts, scores readiness 0–100 (grades A–F), and safely auto-fixes physical properties/classes to logical ones. Deterministic, idempotent fixes; CI-friendly CLI with `--fix`, `--json`, and `--fail-on` gates.

## التثبيت

```bash
npm install roeia-rtl-audit        # كمكتبة
npx roeia-rtl-audit scan ./src     # أو مباشرة بلا تثبيت
```

## استخدام سطر الأوامر

```bash
rtl-audit [paths...] [--fix] [--json] [--format text|json] [--fail-on error|warn|never] [--ext .css,.html,.jsx,.tsx,.js,.ts,.vue]
```

| الخيار | الوصف |
| --- | --- |
| `paths` | ملفات أو مجلدات (تُفحص المجلدات تكرارياً مع تخطي `node_modules` و`.git` و`dist`) |
| `--fix` | إصلاح النتائج القابلة للإصلاح في مكانها ثم إعادة الفحص |
| `--json` / `--format json` | إخراج آلي بصيغة JSON |
| `--fail-on error\|warn\|never` | عتبة الفشل (الافتراضي: `error`) |
| `--ext` | الامتدادات المفحوصة |

رموز الخروج: `0` نظيف عند العتبة، `1` توجد نتائج عند العتبة أو أعلى، `2` خطأ استخدام أو إدخال/إخراج.

## واجهة المكتبة

```js
import { auditSource, auditFiles, fixSource, RULES } from "roeia-rtl-audit";

const report = auditSource(css, { filename: "card.css" });
// { findings: [{ ruleId, severity, message, line, column, fixable, fixHint }], score, grade }

const fixed = fixSource(css, { filename: "card.css" });
// { code, fixedCount, remainingFindings }

const aggregate = auditFiles(["./src"], {});
```

## الدرجة والتقدير

الدرجة = 100 − مجموع الخصومات (خطأ 10، تحذير 3، ملاحظة 1) بسقف 30 لكل قاعدة. التقدير: A من 90، B من 75، C من 60، D من 40، F أقل من 40.

## ملخص القواعد

25 قاعدة في خمس مجموعات: CSS (خصائص فيزيائية، محاذاة، float، تباعد حروف، خطوط، تحويلات)، HTML/JSX (dir وlang، عزل ثنائي الاتجاه، أيقونات اتجاهية)، Tailwind (مسافات وتموضع وحدود وزوايا وspace-x)، وكائنات ستايل JavaScript. المرجع الكامل مع أمثلة قبل/بعد في [docs/rules.md](docs/rules.md)، ودليل سطر الأوامر في [docs/cli.md](docs/cli.md).

## الاستخدام في CI

```yaml
name: RTL Audit
on: [push, pull_request]
jobs:
  rtl:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npx roeia-rtl-audit scan ./src --fail-on warn
```

## أمثلة

```bash
node bin/rtl-audit.mjs examples/
```

في مجلد [examples/](examples/): كود مليء بالمشاكل (`bad.css`)، وكود نظيف بدرجة 100 (`clean.css`)، ومكوّن JSX مع Tailwind (`component.jsx`).

## العرض التجريبي

جرّب الأداة في المتصفح: الصق كودك واحصل على النتائج والدرجة والإصلاح فوراً — يعمل محرك الفحص نفسه داخل متصفحك، ولا يُرسل كودك لأي خادم. افتح `demo/index.html` عبر خادم محلي، أو زر نسخة GitHub Pages.

## الرخصة

MIT © 2026 Roeia — انظر [LICENSE](LICENSE).
