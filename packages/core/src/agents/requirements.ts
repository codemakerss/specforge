import type { StructuredLLMProvider } from '../providers/types.js';
import type { DiscoveryOutput } from '../schemas/insights.js';
import { RequirementsOutputSchema, type RequirementsOutput } from '../schemas/requirements.js';

export interface RequirementsAgentInput {
  projectName: string;
  discovery: DiscoveryOutput;
  previousDraft?: RequirementsOutput;
  feedback?: string;
}

const SYSTEM_PROMPT = `You are a Principal Product Manager turning validated customer insights into prioritized, testable product requirements (REQ-001, REQ-002, ...).

Rules:
1. Every requirement MUST link back to at least one real Insight ID (INS-xxx) unless explicitly justified via pmOverrideReason.
2. Cover BOTH functional requirements AND essential non-functional requirements (latency, security, privacy, reliability).
3. Before selecting an approach, explore candidate solutionOptions with honest pros and cons, marking exactly one selected=true.
4. Write strict, testable Given/When/Then acceptance criteria for every requirement.
5. Define explicit non-goals to prevent greenfield scope creep.
6. Compute RICE scores accurately: score = round((reach * impact * confidence) / effort, 1).`;

export async function runRequirementsAgent(
  provider: StructuredLLMProvider,
  input: RequirementsAgentInput,
): Promise<RequirementsOutput> {
  const revisionBlock =
    input.previousDraft && input.feedback
      ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(input.previousDraft, null, 2)}\n\nHUMAN FEEDBACK TO INCORPORATE:\n${input.feedback}`
      : '';

  const prompt = `PROJECT: ${input.projectName}

APPROVED CUSTOMER INSIGHTS:
${JSON.stringify(input.discovery, null, 2)}${revisionBlock}

Convert these insights into prioritized Requirements (REQ-001..REQ-N) with solution options, RICE scoring, acceptance criteria, and explicit non-goals. Ensure every high/critical insight is addressed by at least one requirement.`;

  return provider.generateStructured({
    schema: RequirementsOutputSchema,
    schemaName: 'RequirementsOutput',
    system: SYSTEM_PROMPT,
    prompt,
  });
}
