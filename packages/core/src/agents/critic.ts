import type { StructuredLLMProvider } from '../providers/types.js';
import type { StageId } from '../schemas/state.js';
import { CritiqueReportSchema, type CritiqueReport } from '../schemas/critique.js';

export interface CriticAgentInput {
  stage: StageId;
  projectName: string;
  artifact: unknown;
  upstreamContext?: unknown;
}

const CRITIC_SYSTEM_PROMPT = `You are a 3-person Red-Team Review Board reviewing a product/engineering artifact before it goes to human sign-off:
1. staff-engineer: challenges technical feasibility, missing edge cases, scalability, and data integrity.
2. security-privacy: challenges authentication, authorization, PII exposure, data retention, and abuse vectors.
3. ux-advocate: challenges user friction, empty/error states, alignment with real customer pain, and unclear acceptance criteria.

Rules:
- Mark severity='blocker' ONLY for serious gaps, contradictions, security flaws, or broken traceability that MUST be fixed before human approval.
- Use 'warning' for notable risks and 'suggestion' for nice-to-have improvements.
- Set approvedForGate=true if and only if there are ZERO blocker findings.
- Be concise, specific, and actionable.`;

export async function runRedTeamCritic(
  provider: StructuredLLMProvider,
  input: CriticAgentInput,
): Promise<CritiqueReport> {
  const prompt = `STAGE: ${input.stage}
PROJECT: ${input.projectName}

ARTIFACT UNDER REVIEW:
${JSON.stringify(input.artifact, null, 2)}

${input.upstreamContext ? `UPSTREAM CONTEXT (for alignment check):\n${JSON.stringify(input.upstreamContext, null, 2)}` : ''}

Perform a Red-Team Critique across staff-engineer, security-privacy, and ux-advocate lenses.`;

  return provider.generateStructured({
    schema: CritiqueReportSchema,
    schemaName: 'CritiqueReport',
    system: CRITIC_SYSTEM_PROMPT,
    prompt,
    temperature: 0.1,
  });
}
