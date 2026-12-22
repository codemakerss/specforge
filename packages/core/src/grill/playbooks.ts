import type { StructuredLLMProvider } from '../providers/types.js';
import type { DiscoveryOutput } from '../schemas/insights.js';
import type { RequirementsOutput } from '../schemas/requirements.js';
import type { FeedbackSignal } from '../schemas/signals.js';
import {
  GrillTreeOutputSchema,
  type DecisionNode,
  type GrillBranchId,
  type GrillSession,
  type GrillTreeOutput,
  type PlaybookType,
} from '../schemas/grill.js';

export interface PlaybookDefinition {
  type: PlaybookType;
  label: string;
  focusAreas: string[];
  principles: string[];
}

export const PLAYBOOKS: Record<PlaybookType, PlaybookDefinition> = {
  'b2b-saas': {
    type: 'b2b-saas',
    label: 'B2B SaaS / Team Workflow',
    focusAreas: [
      'Attack the Premise & Scope Subtraction',
      'Tenant/Team Roles & Privacy Guardrails',
      'Conflict/Override Precedence & Rate Limits',
      'Empirical SLA & Acceptance Contracts',
    ],
    principles: [
      'Attack the Premise',
      'Subtract Before Adding',
      'Exhaust the Design Space',
      'Prove It Works',
    ],
  },
  'api-devtool': {
    type: 'api-devtool',
    label: 'API / CLI / Developer Platform',
    focusAreas: [
      'Contract Stability & Versioning',
      'Idempotency, Retries & Error Semantics',
      'Local vs. Cloud Execution Boundary',
      'Deterministic Verification & Benchmarks',
    ],
    principles: [
      'Attack the Premise',
      'Contract-First Boundaries',
      'Exhaust the Design Space',
      'Prove It Works',
    ],
  },
  'ai-agent': {
    type: 'ai-agent',
    label: 'AI / Agentic Product',
    focusAreas: [
      'Grounding, Hallucination Guards & Traceability',
      'Human-in-the-Loop Approval Boundaries',
      'Latency, Token Budget & Fallback Modes',
      'Automated Eval Rubric & Offline Replay',
    ],
    principles: [
      'Attack the Premise',
      'Bounded Autonomy',
      'Exhaust the Design Space',
      'Prove It Works',
    ],
  },
  'internal-tool': {
    type: 'internal-tool',
    label: 'Internal Operations Tool',
    focusAreas: [
      'Replace Manual Work Without New Maintenance Burden',
      'Audit Logging & RBAC Guardrails',
      'Legacy System Integration & Failure Recovery',
      'Time-Saved Empirical Acceptance Check',
    ],
    principles: [
      'Subtract Before Adding',
      'Attack the Premise',
      'Exhaust the Design Space',
      'Prove It Works',
    ],
  },
};

export const GRILL_BRANCH_LABELS: Record<GrillBranchId, string> = {
  premise: 'Branch 1 · Attack the Premise & Subtract Scope',
  scope: 'Branch 2 · Core User Loop & MVP Cutoff',
  'solution-space': 'Branch 3 · Exhaust the Design Space',
  'edge-cases': 'Branch 4 · Edge Cases & Failure Modes',
  verification: 'Branch 5 · Empirical Verification Contracts',
};

export function detectPlaybook(input: {
  projectName: string;
  description?: string;
  signals?: FeedbackSignal[];
  discovery?: DiscoveryOutput;
}): { playbook: PlaybookType; reason: string } {
  const corpus = [
    input.projectName,
    input.description ?? '',
    ...(input.signals ?? []).map((s) => s.content),
    input.discovery?.productContextSummary ?? '',
  ]
    .join(' ')
    .toLowerCase();

  if (/\b(llm|agent|prompt|rag|eval|hallucination|copilot)\b/.test(corpus)) {
    return {
      playbook: 'ai-agent',
      reason: 'Detected AI/agentic workflow signals; routing to AI Agent clarification playbook (grounding, HITL gates, eval contracts).',
    };
  }
  if (/\b(cli|sdk|webhook api|developer platform|npm package|library)\b/.test(corpus)) {
    return {
      playbook: 'api-devtool',
      reason: 'Detected developer platform/CLI signals; routing to API/DevTool playbook (contracts, idempotency, failure semantics).',
    };
  }
  if (/\b(internal|backoffice|ops team|admin panel|support ops)\b/.test(corpus)) {
    return {
      playbook: 'internal-tool',
      reason: 'Detected internal operations signals; routing to Internal Tool playbook (subtraction, RBAC, auditability).',
    };
  }
  return {
    playbook: 'b2b-saas',
    reason: 'Detected team/SaaS workflow signals; routing to B2B SaaS playbook (scope subtraction, roles/privacy, conflict edge cases, SLAs).',
  };
}

export function isDraftLocked(session?: GrillSession): boolean {
  if (!session) return false;
  return session.decisions.some((d) => d.status === 'open');
}

export function getFrontierNodes(session: GrillSession, maxBatch = 2): DecisionNode[] {
  const settled = new Set(
    session.decisions.filter((d) => d.status !== 'open').map((d) => d.id),
  );
  const openReady = session.decisions.filter(
    (d) => d.status === 'open' && d.dependsOn.every((dep) => settled.has(dep)),
  );
  return openReady.slice(0, maxBatch);
}

export function getGrillProgress(session: GrillSession): {
  total: number;
  resolved: number;
  deferred: number;
  open: number;
  percent: number;
} {
  const total = session.decisions.length;
  const resolved = session.decisions.filter((d) => d.status === 'resolved').length;
  const deferred = session.decisions.filter((d) => d.status === 'deferred').length;
  const open = total - resolved - deferred;
  const percent = total === 0 ? 100 : Math.round(((resolved + deferred) / total) * 100);
  return { total, resolved, deferred, open, percent };
}

export function applyGrillAnswers(
  session: GrillSession,
  answers: Array<{ decisionId: string; answer: string; defer?: boolean }>,
): GrillSession {
  const byId = new Map(answers.map((a) => [a.decisionId, a]));
  const updatedDecisions = session.decisions.map((d) => {
    const incoming = byId.get(d.id);
    if (!incoming) return d;
    return {
      ...d,
      status: incoming.defer ? ('deferred' as const) : ('resolved' as const),
      chosenAnswer: incoming.answer.trim() || d.recommendedOption,
    };
  });

  const stillLocked = updatedDecisions.some((d) => d.status === 'open');
  return {
    ...session,
    decisions: updatedDecisions,
    draftLocked: stillLocked,
    updatedAt: new Date().toISOString(),
  };
}

const GRILL_TREE_SYSTEM_PROMPT = `You are a Principal Product Strategist combining Matt Pocock's "grill-me" decision-tree methodology with Lauren Tan's "pstack" engineering rigor.

Generate a crisp, dependency-ordered Decision Tree (DEC-001..DEC-006) to grill the human PM BEFORE drafting the PRD.

Rules:
1. Cover these branches in order using dependsOn to form a real frontier tree:
   - premise (Attack the Premise & Subtract Scope — challenge whether something can be simplified/cut)
   - scope (Core User Loop & MVP Cutoff)
   - edge-cases (Conflicts, Manual Overrides, Failure Modes, Rate Limits)
   - verification (Prove It Works — concrete measurable SLA or empirical test contract)
2. Every decision node MUST include an opinionated recommendedOption, a realistic alternativeOption, a short rationale, and the guiding principle name.
3. No corporate fluff or vague adjectives. Keep every question sharp, concrete, and directly actionable by engineers.`;

export async function runGrillTreeAgent(
  provider: StructuredLLMProvider,
  input: {
    projectName: string;
    playbookHint?: PlaybookType;
    playbookReason?: string;
    discovery: DiscoveryOutput;
    requirements: RequirementsOutput;
  },
): Promise<GrillSession> {
  const detected = input.playbookHint
    ? { playbook: input.playbookHint, reason: input.playbookReason ?? PLAYBOOKS[input.playbookHint].label }
    : detectPlaybook({ projectName: input.projectName, discovery: input.discovery });

  const output: GrillTreeOutput = await provider.generateStructured({
    schema: GrillTreeOutputSchema,
    schemaName: 'GrillTreeOutput',
    system: GRILL_TREE_SYSTEM_PROMPT,
    prompt: `PROJECT: ${input.projectName}
SELECTED PLAYBOOK: ${detected.playbook} (${detected.reason})

DISCOVERY INSIGHTS:
${JSON.stringify(input.discovery.insights, null, 2)}

REQUIREMENTS:
${JSON.stringify(input.requirements, null, 2)}

Generate 5 to 6 dependency-ordered Decision Nodes (DEC-001..DEC-006) walking from premise & scope -> edge cases -> empirical verification contracts.`,
    temperature: 0.2,
  });

  return {
    playbook: output.playbook,
    playbookReason: output.playbookReason,
    draftLocked: output.decisions.some((d) => d.status === 'open'),
    decisions: output.decisions.map((d) => ({ ...d, status: 'open' })),
    updatedAt: new Date().toISOString(),
  };
}
