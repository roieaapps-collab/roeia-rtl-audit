# مرجع القواعد — Rules Reference

كل قاعدة لها: معرّف، خطورة (`error` يخصم 10، `warn` يخصم 3، `info` يخصم 1)، وقابلية إصلاح تلقائي. الإصلاح حتمي وآمن التكرار: تطبيق الإصلاح على ناتجه لا يغيّر شيئاً.

## قواعد CSS

### css/physical-margin — تحذير، قابلة للإصلاح
`margin-left` → `margin-inline-start`، و`margin-right` → `margin-inline-end`.

```css
/* قبل */ .card { margin-left: 16px; }
/* بعد */ .card { margin-inline-start: 16px; }
```

### css/physical-padding — تحذير، قابلة للإصلاح
`padding-left` → `padding-inline-start`، و`padding-right` → `padding-inline-end`.

```css
/* قبل */ .card { padding-right: 20px; }
/* بعد */ .card { padding-inline-end: 20px; }
```

### css/physical-position — تحذير، قابلة للإصلاح
`left` → `inset-inline-start`، و`right` → `inset-inline-end` (حين تكون الخاصية تماماً `left`/`right`).

```css
/* قبل */ .badge { left: 0; }
/* بعد */ .badge { inset-inline-start: 0; }
```

### css/physical-border — تحذير، قابلة للإصلاح
`border-left` → `border-inline-start` ومشتقات `-width`/`-style`/`-color`، ومقابلاتها اليمنى.

```css
/* قبل */ .card { border-left: 3px solid red; border-right-width: 2px; }
/* بعد */ .card { border-inline-start: 3px solid red; border-inline-end-width: 2px; }
```

### css/physical-radius — ملاحظة، قابلة للإصلاح
`border-top-left-radius` → `border-start-start-radius`، و`border-top-right-radius` → `border-start-end-radius`، و`border-bottom-left-radius` → `border-end-start-radius`، و`border-bottom-right-radius` → `border-end-end-radius`.

```css
/* قبل */ .card { border-top-left-radius: 12px; }
/* بعد */ .card { border-start-start-radius: 12px; }
```

### css/text-align — تحذير، قابلة للإصلاح
`text-align: left` → `start`، و`right` → `end`. القيمتان `center` و`justify` لا تُمسّان.

```css
/* قبل */ p { text-align: left; }
/* بعد */ p { text-align: start; }
```

### css/float — ملاحظة، قابلة للإصلاح
`float: left` → `inline-start`، و`right` → `inline-end`، وكذلك `clear`.

```css
/* قبل */ img { float: right; }
/* بعد */ img { float: inline-end; }
```

### css/transform-translate — ملاحظة، غير قابلة للإصلاح
وجود `translateX(` في `transform` قد يحتاج عكس الاتجاه في RTL. راجعه يدوياً.

```css
/* تنبيه */ .drawer { transform: translateX(-100%); } /* في RTL قد تريد translateX(100%) */
```

### css/letter-spacing-arabic — تحذير، غير قابلة للإصلاح
أي `letter-spacing` غير صفرية تكسر اتصال الحروف العربية إذا طُبّقت على نص عربي. أزلها عن النصوص العربية.

### css/font-arabic — ملاحظة، غير قابلة للإصلاح
مكدّس `font-family` بلا خط عربي معروف (Cairo، Tajawal، IBM Plex Sans Arabic، Noto Sans Arabic، Rubik، Almarai) وبلا بديل عام (`sans-serif`/`system-ui`). أضف خطاً عربياً أو بديلاً عاماً.

## قواعد HTML/JSX

### html/missing-dir — خطأ، غير قابلة للإصلاح
عنصر `<html>` بلا سمة `dir`. أضف `dir="rtl"` أو `dir="ltr"` صراحة.

### html/missing-lang — خطأ، غير قابلة للإصلاح
عنصر `<html>` بلا سمة `lang`. أضف `lang="ar"` مثلاً.

### html/lang-dir-mismatch — تحذير، غير قابلة للإصلاح
لغة RTL (ar/fa/ur/he) مع `dir` غير `rtl`، أو `dir="rtl"` مع لغة غير RTL. طابق الاتجاه مع اللغة.

### html/physical-attr — تحذير، قابلة للإصلاح
سمة `align="left|right"` المهجورة. الإصلاح يستبدلها بـ `style="text-align:start|end"` حين لا توجد سمة `style` على العنصر؛ وإلا تُترك للمراجعة اليدوية.

```html
<!-- قبل --> <p align="left">نص</p>
<!-- بعد --> <p style="text-align:start">نص</p>
```

### html/bidi-isolation — تحذير، غير قابلة للإصلاح
رقم هاتف أو بريد أو رابط في نص خام بلا عزل اتجاهي قد يتشابك مع النص العربي المحيط. غلّفه بـ `<bdi>` أو `dir="ltr"`.

```html
<!-- قبل --> <p>اتصل +966 50 123 4567 الآن</p>
<!-- بعد --> <p>اتصل <bdi>+966 50 123 4567</bdi> الآن</p>
```

### html/icon-direction — ملاحظة، غير قابلة للإصلاح
أسماء كلاسات أيقونات اتجاهية (`arrow-left`، `chevron-right`، `back`، `next`…) قد تحتاج قلباً في RTL عبر `scaleX(-1)` أو أيقونة منطقية. تُبلَّغ مرة لكل عنصر.

## قواعد Tailwind

تعمل على سمات `class`/`className` (بما فيها القوالب النصية الثابتة) وأسطر `@apply`، وتحافظ على بادئات المتغيرات (`hover:ml-2` → `hover:ms-2`) والسالب (`-ml-2` → `-ms-2`) والقيم الاعتباطية.

### tw/physical-spacing — تحذير، قابلة للإصلاح
`ml-` → `ms-`، `mr-` → `me-`، `pl-` → `ps-`، `pr-` → `pe-`.

```html
<!-- قبل --> <div class="ml-4 pr-2">
<!-- بعد --> <div class="ms-4 pe-2">
```

### tw/physical-position — تحذير، قابلة للإصلاح
`left-` → `start-`، و`right-` → `end-`.

### tw/text-align — تحذير، قابلة للإصلاح
`text-left` → `text-start`، و`text-right` → `text-end`.

### tw/border — تحذير، قابلة للإصلاح
`border-l` → `border-s`، و`border-r` → `border-e` بما فيها العروض والألوان (`border-l-red-500` → `border-s-red-500`).

### tw/rounded — ملاحظة، قابلة للإصلاح
`rounded-l` → `rounded-s`، `rounded-r` → `rounded-e`، `rounded-tl` → `rounded-ss`، `rounded-tr` → `rounded-se`، `rounded-bl` → `rounded-es`، `rounded-br` → `rounded-ee`.

### tw/space-divide — تحذير، غير قابلة للإصلاح
`space-x-` و`divide-x-` تحتاجان قراراً: أضف `rtl:space-x-reverse` أو انتقل إلى `gap`. الأداة تنبّه ولا تخمّن.

### tw/translate — ملاحظة، غير قابلة للإصلاح
`translate-x-` قد يحتاج عكساً في RTL. راجعه يدوياً.

## قواعد JavaScript

### js/physical-style — تحذير، قابلة للإصلاح
مفاتيح فيزيائية في كائنات الستايل (camelCase) تُستبدل بمقابلاتها المنطقية.

```js
// قبل
const s = { marginLeft: 12, paddingRight: 8, borderTopLeftRadius: 6 };
// بعد
const s = { marginInlineStart: 12, paddingInlineEnd: 8, borderStartStartRadius: 6 };
```

### js/dir-ltr-arabic — تحذير، غير قابلة للإصلاح
`dir="ltr"` على عنصر يحتوي نصاً عربياً. أزل `dir` أو اعزل الجزء اللاتيني وحده.

## الدرجة

الدرجة = 100 − مجموع الخصومات (خطأ 10، تحذير 3، ملاحظة 1) بسقف 30 لكل قاعدة. التقدير: A من 90، B من 75، C من 60، D من 40، F أقل من 40.
