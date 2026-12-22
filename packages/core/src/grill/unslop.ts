import type { PipelineState } from '../schemas/state.js';
import type { ReadinessCheck, SlopFinding, UnslopAuditReport } from '../schemas/grill.js';

interface BannedSlopRule {
  term: string;
  regex: RegExp;
  suggestion: string;
  /** If a numeric constraint appears nearby (e.g. "< 15s"), terms like "fast" are allowed. */
  allowWithMetric?: boolean;
}

const SLOP_RULES: BannedSlopRule[] = [
  {
    term: 'seamless',
    regex: /\bseamless(?:ly)?\b/i,
    suggestion: 'State the exact trigger, transition latency, or zero-click automation instead of "seamless".',
  },
  {
    term: 'robust',
    regex: /\brobust(?:ness)?\b/i,
    suggestion: 'Specify exact retry counts, error states, or uptime targets instead of "robust".',
  },
  {
    term: 'intuitive',
    regex: /\bintuitive(?:ly)?\b/i,
    suggestion: 'Define the concrete UX flow or maximum clicks/time-to-complete instead of "intuitive".',
  },
  {
    term: 'user-friendly',
    regex: /\buser[- ]friendly\b/i,
    suggestion: 'Replace with observable usability criteria or exact error/empty-state messaging.',
  },
  {
    term: 'leverage',
    regex: /\bleverag(?:e|ing|ed)\b/i,
    suggestion: 'Use plain direct verbs ("use", "call", "read") instead of corporate filler "leverage".',
  },
  {
    term: 'synergy / paradigm',
    regex: /\b(synergy|paradigm|holistic|best-in-class|cutting-edge|state-of-the-art)\b/i,
    suggestion: 'Remove AI marketing buzzwords and describe concrete product behavior.',
  },
  {
    term: 'quickly / fast',
    regex: /\b(quickly|fast|blazingly fast)\b/i,
    suggestion: 'Replace with an explicit latency budget (e.g., "< 15s p95" or "< 200ms").',
    allowWithMetric: true,
  },
  {
    term: 'gracefully',
    regex: /\bgracefully\b/i,
    suggestion: 'Define the exact fallback behavior, HTTP status, or banner shown on failure.',
  },
  {
    term: 'scalable',
    regex: /\bscalab(?:le|ility)\b/i,
    suggestion: 'Specify the concrete target load (e.g., "10k concurrent users" or "500 webhooks/sec").',
    allowWithMetric: true,
  },
];

function hasConcreteMetric(text: string): boolean {
  return /(\d+\s*(ms|s|sec|seconds|min|minutes|h|hours|%|req\/s|rps|users|seats|members|mb|gb|kb)|p95|p99|<=|>=|<|>)/i.test(
    text,
  );
}

function scanTextForSlop(location: string, text: string, out: SlopFinding[]): void {
  for (const rule of SLOP_RULES) {
    const match = text.match(rule.regex);
    if (!match) continue;
    if (rule.allowWithMetric && hasConcreteMetric(text)) continue;

    const idx = match.index ?? 0;
    const start = Math.max(0, idx - 24);
    const end = Math.min(text.length, idx + match[0].length + 36);
    out.push({
      location,
      term: match[0],
      excerpt: text.slice(start, end).trim(),
      suggestion: rule.suggestion,
    });
  }
}

export function runUnslopAndReadinessAudit(state: PipelineState): UnslopAuditReport {
  const slopFindings: SlopFinding[] = [];
  const readinessChecks: ReadinessCheck[] = [];

  // Scan requirements & acceptance criteria for AI slop / unmeasurable terms
  if (state.requirements) {
    scanTextForSlop('requirements.scopeSummary', state.requirements.scopeSummary, slopFindings);
    for (const req of state.requirements.requirements) {
      scanTextForSlop(`${req.id}.description`, req.description, slopFindings);
      req.acceptanceCriteria.forEach((ac, idx) => {
        scanTextForSlop(
          `${req.id}.acceptanceCriteria[${idx + 1}]`,
          `${ac.given} ${ac.when} ${ac.then}`,
          slopFindings,
        );
      });
    }
  }

  if (state.prd) {
    scanTextForSlop('prd.executiveSummary', state.prd.executiveSummary, slopFindings);
    for (const item of state.prd.functionalScope) {
      scanTextForSlop(`prd.${item.requirementId}.uxNotes`, item.uxNotes, slopFindings);
    }
  }

  // Check 1: Grill Decision Tree resolved (grill-me hard lock)
  const grill = state.grill;
  const openNodes = grill ? grill.decisions.filter((d) => d.status === 'open') : [];
  readinessChecks.push({
    id: 'grill-resolved',
    label: 'Decision-Tree Grilling Closed',
    principle: 'grill-me · Zero Premature Drafting',
    passed: Boolean(grill) && openNodes.length === 0,
    detail: !grill
      ? 'Grill-Stack session has not been run yet.'
      : openNodes.length === 0
        ? `All ${grill.decisions.length} decision branches resolved or explicitly deferred.`
        : `${openNodes.length} open decision node(s) remaining (${openNodes.map((n) => n.id).join(', ')}).`,
  });

  // Check 2: Anti-Slop Prose Hygiene (pstack /unslop)
  readinessChecks.push({
    id: 'unslop-clean',
    label: 'Zero Vague / Slop Language in Specs',
    principle: 'pstack · /unslop',
    passed: slopFindings.length === 0,
    detail:
      slopFindings.length === 0
        ? 'All scanned requirements, acceptance criteria, and PRD statements use concrete, measurable phrasing.'
        : `Found ${slopFindings.length} vague/slop phrase(s) that should be replaced with concrete behavior or metrics.`,
  });

  // Check 3: Exhaust the Design Space (must-have reqs compared >= 2 options)
  const mustHaves = (state.requirements?.requirements ?? []).filter(
    (r) => r.priority === 'must-have',
  );
  const underExplored = mustHaves.filter((r) => r.solutionOptions.length < 2);
  readinessChecks.push({
    id: 'exhaust-design-space',
    label: 'Must-Have Requirements Compare >= 2 Options',
    principle: 'pstack · Exhaust the Design Space',
    passed: mustHaves.length > 0 && underExplored.length === 0,
    detail:
      mustHaves.length === 0
        ? 'No must-have requirements drafted yet.'
        : underExplored.length === 0
          ? `All ${mustHaves.length} must-have requirements evaluated multiple solution approaches with pros/cons.`
          : `${underExplored.map((r) => r.id).join(', ')} only evaluated 1 solution option.`,
  });

  // Check 4: Subtract Before Adding (explicit Non-Goals >= 2)
  const nonGoalCount = state.requirements?.explicitNonGoals.length ?? 0;
  readinessChecks.push({
    id: 'subtract-scope',
    label: 'Explicit Non-Goals Scope Fence (>= 2)',
    principle: 'pstack · Subtract Before Adding',
    passed: nonGoalCount >= 2,
    detail:
      nonGoalCount >= 2
        ? `${nonGoalCount} explicit non-goals locked to prevent greenfield scope creep.`
        : `Only ${nonGoalCount} non-goal(s) defined; lock at least 2 explicit v1 exclusions.`,
  });

  // Check 5: Prove It Works (every req has Given/When/Then criteria)
  const allReqs = state.requirements?.requirements ?? [];
  const untestable = allReqs.filter((r) => r.acceptanceCriteria.length === 0);
  readinessChecks.push({
    id: 'prove-it-works',
    label: 'Empirical Verification Contracts Defined',
    principle: 'pstack · Prove It Works',
    passed: allReqs.length > 0 && untestable.length === 0,
    detail:
      allReqs.length === 0
        ? 'No requirements drafted yet.'
        : untestable.length === 0
          ? `100% of ${allReqs.length} requirements have testable Given/When/Then acceptance contracts.`
          : `${untestable.map((r) => r.id).join(', ')} missing testable acceptance criteria.`,
  });

  const passedCount = readinessChecks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / readinessChecks.length) * 100);
  const readyForDev = readinessChecks.every((c) => c.passed);

  return {
    readyForDev,
    score,
    slopFindings,
    readinessChecks,
  };
}
