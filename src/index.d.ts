// Roeia RTL Audit — TypeScript declarations.

export type Severity = 'error' | 'warn' | 'info';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface Finding {
  /** Rule id, e.g. "css/physical-margin". */
  ruleId: string;
  severity: Severity;
  message: string;
  /** 1-based line number. */
  line: number;
  /** 1-based column number. */
  column: number;
  /** Whether fixSource can repair this finding automatically. */
  fixable: boolean;
  /** Short remediation hint. */
  fixHint: string;
}

export interface AuditResult {
  findings: Finding[];
  /** RTL readiness score, 0-100. */
  score: number;
  grade: Grade;
}

export interface FixResult {
  /** The fixed source code. */
  code: string;
  /** How many automatic fixes were applied. */
  fixedCount: number;
  /** Findings that remain after fixing (unfixable ones). */
  remainingFindings: Finding[];
  /** Score of the fixed code. */
  score: number;
  grade: Grade;
}

export interface FileReport {
  path: string;
  findings: Finding[];
  score: number;
  grade: Grade;
}

export interface AuditFilesResult {
  files: FileReport[];
  /** Aggregate score over all findings. */
  score: number;
  grade: Grade;
  totals: {
    files: number;
    findings: number;
    errors: number;
    warnings: number;
    infos: number;
    fixable: number;
  };
}

export interface RuleMeta {
  id: string;
  severity: Severity;
  fixable: boolean;
  description: string;
  fixHint: string;
}

export interface AuditOptions {
  /** Used to pick the rule set by extension; defaults to "input.css". */
  filename?: string;
}

export interface AuditFilesOptions {
  /** Extensions to include when walking directories. */
  ext?: string[];
}

/** Audit a source string. The file kind is chosen from opts.filename. */
export function auditSource(code: string, opts?: AuditOptions): AuditResult;

/** Apply every automatic fix. Deterministic and idempotent. */
export function fixSource(code: string, opts?: AuditOptions): FixResult;

/**
 * Audit files and/or directories (walked recursively, skipping
 * node_modules, .git and dist). Node-only; rejects on unreadable paths.
 */
export function auditFiles(paths: string | string[], opts?: AuditFilesOptions): Promise<AuditFilesResult>;

/** Compute the readiness score for a set of findings. */
export function computeScore(findings: Finding[]): { score: number; grade: Grade; perRule: Record<string, number> };

/** Letter grade for a numeric score. */
export function gradeFor(score: number): Grade;

/** Metadata for every rule, in contract order. */
export const RULES: RuleMeta[];
