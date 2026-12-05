import { auditSource, fixSource, RULES } from "./lib/index.js";

const AR_DESC = {
  "css/physical-margin": "خصائص margin الفيزيائية (left/right) بدل المنطقية",
  "css/physical-padding": "خصائص padding الفيزيائية بدل المنطقية",
  "css/physical-position": "left/right للتموضع بدل inset-inline",
  "css/physical-border": "حدود فيزيائية border-left/right ومشتقاتها",
  "css/physical-radius": "زوايا فيزيائية border-*-left/right-radius",
  "css/text-align": "text-align: left/right بدل start/end",
  "css/float": "float/clear بقيم فيزيائية",
  "css/transform-translate": "translateX قد يحتاج عكس الاتجاه في RTL",
  "css/letter-spacing-arabic": "letter-spacing يكسر اتصال الحروف العربية",
  "css/font-arabic": "خط لا يدعم العربية ولا بديل عام",
  "html/missing-dir": "غياب dir على عنصر html",
  "html/missing-lang": "غياب lang على عنصر html",
  "html/lang-dir-mismatch": "تعارض لغة RTL مع dir",
  "html/physical-attr": "سمة align الفيزيائية المهجورة",
  "html/bidi-isolation": "أرقام/بريد/روابط في نص بلا عزل اتجاهي",
  "html/icon-direction": "أيقونة اتجاهية قد تحتاج قلباً في RTL",
  "tw/physical-spacing": "كلاسات Tailwind الفيزيائية ml/mr/pl/pr",
  "tw/physical-position": "كلاسات left-/right- في Tailwind",
  "tw/text-align": "text-left/right في Tailwind",
  "tw/border": "border-l/r في Tailwind",
  "tw/rounded": "rounded-l/r والزوايا الفيزيائية",
  "tw/space-divide": "space-x/divide-x تحتاج مراجعة عكس",
  "tw/translate": "translate-x يحتاج مراجعة اتجاه",
  "js/physical-style": "خصائص فيزيائية في كائنات الستايل (camelCase)",
  "js/dir-ltr-arabic": "dir=\"ltr\" على عنصر يحتوي نصاً عربياً",
};

const SAMPLES = {
  bad: { file: "bad.css", type: "css", code: `/* بطاقة منتج */
.card {
  margin-left: 16px;
  padding-right: 20px;
  text-align: left;
  border-left: 3px solid #B4003A;
  border-top-left-radius: 12px;
  float: right;
  left: 0;
  letter-spacing: 1px;
  font-family: Arial, Helvetica;
  transform: translateX(12px);
}
.badge {
  margin-right: 8px;
  padding-left: 10px;
  border-right-width: 2px;
}` },
  clean: { file: "clean.css", type: "css", code: `/* بطاقة منتج — جاهزة للاتجاهين */
.card {
  margin-inline-start: 16px;
  padding-inline-end: 20px;
  text-align: start;
  border-inline-start: 3px solid #B4003A;
  border-start-start-radius: 12px;
  inset-inline-start: 0;
  font-family: "IBM Plex Sans Arabic", sans-serif;
}
.badge {
  margin-inline-end: 8px;
  padding-inline-start: 10px;
}` },
  tw: { file: "card.html", type: "html", code: `<div class="ml-4 mr-2 pl-3 text-left border-l-2 rounded-tl-lg space-x-4 hover:pr-6 -ml-1">
  <span class="icon arrow-right"></span>
  <p>للطلب اتصل +966 50 123 4567 الآن</p>
</div>` },
  htmlBad: { file: "page.html", type: "html", code: `<html>
<body>
  <p align="left">مرحباً بكم في متجرنا</p>
  <p>للطلب اتصل +966 50 123 4567 الآن</p>
  <i class="icon chevron-left"></i>
</body>
</html>` },
  jsx: { file: "Card.jsx", type: "jsx", code: `export function Card() {
  return (
    <div className="ms-4 text-start" style={{ marginLeft: 12, paddingRight: 8 }}>
      <span className="mr-2">السعر</span>
    </div>
  );
}` },
};
const GRADE_TEXT = { A: "جاهز للعربية بثقة", B: "قريب جداً — إصلاحات بسيطة", C: "يحتاج عملاً على الاتجاه", D: "مشاكل اتجاه واضحة", F: "غير جاهز للعربية بعد" };
const SEV_AR = { error: "خطأ", warn: "تحذير", info: "ملاحظة" };

const $ = s => document.querySelector(s);
const editor = $("#editor"), lineNumbers = $("#lineNumbers"), findingsEl = $("#findings");
const scoreNum = $("#scoreNum"), ringFg = $("#ringFg"), gradeBadge = $("#gradeBadge"), gradeText = $("#gradeText");
const CIRC = 427.3;
let currentType = "css", currentFile = "sample.css", lastResult = null, highlightLine = 0;

function setEditor(code, file, type) {
  editor.value = code; currentFile = file; currentType = type;
  $("#fileName").textContent = file;
  document.querySelectorAll(".pill").forEach(p => {
    const on = p.dataset.type === type;
    p.classList.toggle("active", on); p.setAttribute("aria-selected", on);
  });
  highlightLine = 0; renderLines(); $("#fixNote").textContent = "";
}
function renderLines() {
  const n = editor.value.split("\n").length;
  lineNumbers.innerHTML = Array.from({ length: n }, (_, i) => `<span class="ln${i + 1 === highlightLine ? " hl" : ""}">${i + 1}</span>`).join("");
}
editor.addEventListener("input", renderLines);
editor.addEventListener("scroll", () => { lineNumbers.scrollTop = editor.scrollTop; });

function animateScore(score, grade) {
  scoreNum.textContent = score;
  ringFg.style.strokeDashoffset = String(CIRC * (1 - score / 100));
  ringFg.style.stroke = score >= 90 ? "#3ED598" : score >= 75 ? "#7BC96F" : score >= 60 ? "#F5B544" : score >= 40 ? "#F08A4B" : "#FF6DB5";
  gradeBadge.textContent = grade;
  gradeBadge.className = "grade-badge g-" + grade;
  gradeText.textContent = GRADE_TEXT[grade];
}
function runAudit() {
  const r = auditSource(editor.value, { filename: currentFile });
  lastResult = r;
  animateScore(r.score, r.grade);
  const counts = { error: 0, warn: 0, info: 0 };
  r.findings.forEach(f => counts[f.severity]++);
  $("#scoreStats").innerHTML = `<span>أخطاء: ${counts.error}</span><span>تحذيرات: ${counts.warn}</span><span>ملاحظات: ${counts.info}</span>`;
  $("#findingsCount").textContent = r.findings.length;
  if (!r.findings.length) {
    findingsEl.innerHTML = `<div class="clean-note">نظيف تماماً — لا نتائج. الدرجة 100 والتقدير A.</div>`;
  } else {
    findingsEl.innerHTML = r.findings.map((f, i) => `
      <button type="button" class="finding" data-i="${i}" data-line="${f.line}">
        <span class="finding-top"><span class="sev sev-${f.severity}">${SEV_AR[f.severity]}</span><span class="rule-id">${f.ruleId}</span>${f.fixable ? '<span class="fixable-tag">قابلة للإصلاح</span>' : ""}<span class="loc">${f.line}:${f.column}</span></span>
        <span class="finding-msg">${f.message}</span>
        <span class="finding-fix">${f.fixHint}</span>
      </button>`).join("");
    findingsEl.querySelectorAll(".finding").forEach(b => b.addEventListener("click", () => {
      findingsEl.querySelectorAll(".finding").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      highlightLine = Number(b.dataset.line); renderLines();
      const lines = editor.value.split("\n");
      const start = lines.slice(0, highlightLine - 1).join("\n").length + (highlightLine > 1 ? 1 : 0);
      editor.focus(); editor.setSelectionRange(start, start + (lines[highlightLine - 1] || "").length);
      editor.scrollTop = Math.max(0, (highlightLine - 3) * 21.5);
    }));
  }
  const per = {};
  r.findings.forEach(f => { per[f.ruleId] = (per[f.ruleId] || 0) + ({ error: 10, warn: 3, info: 1 })[f.severity]; });
  const entries = Object.entries(per).map(([k, v]) => [k, Math.min(30, v)]).sort((a, b) => b[1] - a[1]);
  $("#breakdown").innerHTML = entries.length ? entries.map(([k, v]) => `
    <div class="bar-row"><span class="bar-label">${k}</span><span class="bar-val">-${v}</span>
    <span class="bar-track"><span class="bar-fill" style="display:block;width:${(v / 30) * 100}%"></span></span></div>`).join("")
    : `<p class="empty-note">لا خصومات — الكود نظيف.</p>`;
  return r;
}
$("#auditBtn").addEventListener("click", runAudit);
$("#fixBtn").addEventListener("click", () => {
  const before = auditSource(editor.value, { filename: currentFile });
  const res = fixSource(editor.value, { filename: currentFile });
  const oldLines = editor.value.split("\n"), newLines = res.code.split("\n");
  editor.value = res.code; renderLines();
  const r = runAudit();
  const changed = newLines.filter((l, i) => l !== oldLines[i]).length;
  $("#fixNote").textContent = res.fixedCount
    ? `أُصلحت ${res.fixedCount} نتيجة في ${changed} سطراً — الدرجة من ${before.score} إلى ${r.score}.`
    : "لا نتائج قابلة للإصلاح التلقائي في هذا الكود.";
});
$("#copyBtn").addEventListener("click", async e => {
  try { await navigator.clipboard.writeText(editor.value); e.target.textContent = "نُسخ"; setTimeout(() => e.target.textContent = "نسخ الكود", 1500); } catch {}
});
document.querySelectorAll(".copy-btn").forEach(b => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "نُسخ"; setTimeout(() => b.textContent = "نسخ", 1500); } catch {}
}));
document.querySelectorAll(".pill").forEach(p => p.addEventListener("click", () => {
  const t = p.dataset.type;
  if (t === "css") setEditor(SAMPLES.bad.code, SAMPLES.bad.file, "css");
  else if (t === "html") setEditor(SAMPLES.htmlBad.code, SAMPLES.htmlBad.file, "html");
  else setEditor(SAMPLES.jsx.code, SAMPLES.jsx.file, "jsx");
  runAudit();
}));
$("#loadBad").addEventListener("click", () => { setEditor(SAMPLES.bad.code, SAMPLES.bad.file, "css"); runAudit(); });
$("#loadTw").addEventListener("click", () => { setEditor(SAMPLES.tw.code, SAMPLES.tw.file, "html"); runAudit(); });
$("#loadClean").addEventListener("click", () => { setEditor(SAMPLES.clean.code, SAMPLES.clean.file, "css"); runAudit(); });

// rules table from RULES export
$("#rulesBody").innerHTML = RULES.map(r => `<tr>
  <td><span class="rule-id">${r.id}</span></td>
  <td><span class="sev sev-${r.severity}">${SEV_AR[r.severity]}</span></td>
  <td>${r.fixable ? '<span class="fixable-tag">نعم</span>' : "لا"}</td>
  <td>${AR_DESC[r.id] || r.description}</td></tr>`).join("");

setEditor(SAMPLES.bad.code, SAMPLES.bad.file, "css");
runAudit();
