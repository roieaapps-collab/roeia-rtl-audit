// Roeia RTL Audit — audit code for Arabic RTL readiness and auto-fix
// physical CSS/Tailwind/JS styles to logical properties.
// Zero runtime dependencies; runs in Node 18+ and browsers (auditFiles
// loads node:fs lazily and is Node-only).

export { auditSource, auditFiles } from './audit.js';
export { fixSource } from './fix.js';
export { RULES } from './util.js';
export { computeScore, gradeFor } from './score.js';
