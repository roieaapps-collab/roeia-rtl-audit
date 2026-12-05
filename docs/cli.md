# دليل سطر الأوامر — CLI Guide

## الصيغة العامة

```bash
rtl-audit [paths...] [--fix] [--json] [--format text|json] [--fail-on error|warn|never] [--ext .css,.html,.jsx,.tsx,.js,.ts,.vue]
```

## المسارات

- مرّر ملفات أو مجلدات؛ تُفحص المجلدات تكرارياً مع تخطي `node_modules` و`.git` و`dist`.
- الامتدادات الافتراضية: `.css,.html,.jsx,.tsx,.js,.ts,.vue` — غيّرها بعلم `--ext`.

```bash
npx roeia-rtl-audit scan ./src
npx roeia-rtl-audit src/card.css src/page.html
```

## الخيارات

| الخيار | الوصف |
| --- | --- |
| `--fix` | يعيد كتابة الملفات في مكانها مصلحةً النتائج القابلة للإصلاح فقط، ثم يعيد الفحص ويعرض الدرجة الجديدة |
| `--json` | إخراج JSON آلي (مكافئ لـ `--format json`) |
| `--format text\|json` | صيغة الإخراج؛ النصي هو الافتراضي |
| `--fail-on error\|warn\|never` | عتبة الفشل؛ الافتراضي `error` |
| `--ext` | قائمة امتدادات مفصولة بفواصل |

## رموز الخروج

| الرمز | المعنى |
| --- | --- |
| `0` | لا نتائج عند عتبة `--fail-on` أو أعلى |
| `1` | توجد نتائج عند العتبة أو أعلى |
| `2` | خطأ استخدام أو إدخال/إخراج (مسار غير موجود مثلاً) |

## شكل التقرير النصي

نتائج مجمّعة حسب الملف، كل نتيجة بسطرها وعمودها ومعرّف القاعدة ورسالتها وتلميح الإصلاح، ويُختم بسطر ملخص فيه الدرجة والتقدير:

```text
src/card.css
  4:3   warn  css/physical-margin   margin-left is physical
  7:3   warn  css/text-align        text-align: left is physical
src/page.html
  1:1   error html/missing-dir      <html> has no dir attribute

RTL score: 74/100 (C) — 1 error, 2 warnings
```

## شكل إخراج JSON

```json
{
  "files": [
    { "path": "src/card.css", "score": 91,
      "findings": [ { "ruleId": "css/physical-margin", "severity": "warn",
        "message": "…", "line": 4, "column": 3, "fixable": true, "fixHint": "…" } ] }
  ],
  "score": 74,
  "grade": "C",
  "totals": { "error": 1, "warn": 2, "info": 0 }
}
```

## الإصلاح في المكان

```bash
npx roeia-rtl-audit scan ./src --fix
```

- يصلح النتائج القابلة للإصلاح فقط (أسماء خصائص وكلاسات وسمة `align` في حدودها الآمنة).
- يحافظ على التنسيق والتعليقات والنصوص المقتبسة.
- حتمي وآمن التكرار: تشغيله مرتين يعطي النتيجة نفسها، فهو مناسب لخطوات ما قبل الدمج.
- بعد الإصلاح يعيد الفحص ويعرض النتائج المتبقية والدرجة الجديدة.

## بوابة CI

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

مع `--fail-on warn` يفشل البناء عند أي تحذير أو خطأ، فلا يصل كسر اتجاه جديد إلى الإنتاج.
