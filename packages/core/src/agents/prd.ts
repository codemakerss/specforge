import type { StructuredLLMProvider } from '../providers/types.js';
import type { DiscoveryOutput } from '../schemas/insights.js';
import type { RequirementsOutput } from '../schemas/requirements.js';
import {
  ClarifyingQuestionsOutputSchema,
  ProductRequirementsDocSchema,
  type ClarifyingAnswer,
  type ClarifyingQuestion,
  type ProductRequirementsDoc,
} from '../schemas/prd.js';

export async function generatePrdClarifyingQuestions(
  provider: StructuredLLMProvider,
  input: {
    projectName: string;
    discovery: DiscoveryOutput;
    requirements: RequirementsOutput;
  },
): Promise<ClarifyingQuestion[]> {
  const result = await provider.generateStructured({
    schema: ClarifyingQuestionsOutputSchema,
    schemaName: 'ClarifyingQuestionsOutput',
    system:
      'You are a Senior PM preparing to write a greenfield PRD. Identify 2 to 4 high-leverage product scope, UX, or business-model ambiguities that the human PM should clarify before drafting.',
    prompt: `STAGE: PRD
PROJECT: ${input.projectName}

INSIGHTS:
${JSON.stringify(input.discovery.insights, null, 2)}

REQUIREMENTS:
${JSON.stringify(input.requirements, null, 2)}

Generate 2–4 concise, concrete clarifying questions with sensible default assumptions.`,
  });
  return result.questions;
}

export interface PrdAgentInput {
  projectName: string;
  discovery: DiscoveryOutput;
  requirements: RequirementsOutput;
  answers: ClarifyingAnswer[];
  previousDraft?: ProductRequirementsDoc;
  feedback?: string;
}

const PRD_SYSTEM_PROMPT = `You are a VP of Product authoring an execution-ready Product Requirements Document (PRD) for a greenfield product.

Rules:
1. Cover EVERY must-have and should-have Requirement ID (REQ-xxx) from the approved Requirements list inside functionalScope or nonFunctionalRequirements.
2. Include measurable North Star and Guardrail success metrics.
3. Provide valid Mermaid flowchart diagrams for key user flows (quote node labels containing parentheses or special characters).
4. Document concrete UX notes, edge cases, phased release milestones, and explicit non-goals.
5. Incorporate all human PM answers from the clarifying Q&A.`;

export async function runPrdAgent(
  provider: StructuredLLMProvider,
  input: PrdAgentInput,
): Promise<ProductRequirementsDoc> {
  const revisionBlock =
    input.previousDraft && input.feedback
      ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(input.previousDraft, null, 2)}\n\nHUMAN FEEDBACK TO INCORPORATE:\n${input.feedback}`
      : '';

  const prompt = `PROJECT: ${input.projectName}

DISCOVERY SUMMARY & PERSONAS:
${JSON.stringify({ productContextSummary: input.discovery.productContextSummary, primaryPersonas: input.discovery.primaryPersonas }, null, 2)}

APPROVED REQUIREMENTS:
${JSON.stringify(input.requirements, null, 2)}

CLARIFYING Q&A ANSWERS FROM PM:
${JSON.stringify(input.answers, null, 2)}${revisionBlock}

Author the complete Product Requirements Document (PRD). Use ONLY valid REQ-xxx IDs from the requirements above.`;

  return provider.generateStructured({
    schema: ProductRequirementsDocSchema,
    schemaName: 'ProductRequirementsDoc',
    system: PRD_SYSTEM_PROMPT,
    prompt,
  });
}
