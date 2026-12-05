// Roeia RTL Audit — readiness score.
// score = max(0, 100 - sum of penalties), error=10, warn=3, info=1,
// with the penalty of any single rule capped at 30.

export const SEVERITY_WEIGHT = { error: 10, warn: 3, info: 1 };

export const PER_RULE_PENALTY_CAP = 30;

export function gradeFor(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function computeScore(findings) {
  const raw = {};
  for (const f of findings) {
    raw[f.ruleId] = (raw[f.ruleId] || 0) + (SEVERITY_WEIGHT[f.severity] || 0);
  }
  const perRule = {};
  let penalty = 0;
  for (const id of Object.keys(raw)) {
    const capped = Math.min(PER_RULE_PENALTY_CAP, raw[id]);
    perRule[id] = capped;
    penalty += capped;
  }
  const score = Math.max(0, 100 - penalty);
  return { score, grade: gradeFor(score), perRule };
}
