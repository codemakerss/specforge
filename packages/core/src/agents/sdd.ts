import type { StructuredLLMProvider } from '../providers/types.js';
import type { RequirementsOutput } from '../schemas/requirements.js';
import {
  ClarifyingQuestionsOutputSchema,
  type ClarifyingAnswer,
  type ClarifyingQuestion,
  type ProductRequirementsDoc,
} from '../schemas/prd.js';
import { SoftwareDesignDocSchema, type SoftwareDesignDoc } from '../schemas/sdd.js';

export async function generateSddClarifyingQuestions(
  provider: StructuredLLMProvider,
  input: {
    projectName: string;
    prd: ProductRequirementsDoc;
    targetStackHint?: string;
  },
): Promise<ClarifyingQuestion[]> {
  const result = await provider.generateStructured({
    schema: ClarifyingQuestionsOutputSchema,
    schemaName: 'ClarifyingQuestionsOutput',
    system:
      'You are a Principal Software Architect preparing a greenfield Software Design Document (SDD). Identify 2 to 4 critical technical/infrastructure tradeoffs (deployment topology, data retention, auth, scaling constraints) for the human to clarify before designing.',
    prompt: `STAGE: SDD
PROJECT: ${input.projectName}
PREFERRED STACK HINT: ${input.targetStackHint ?? 'Not specified — recommend pragmatic modern TypeScript defaults'}

APPROVED PRD:
${JSON.stringify(input.prd, null, 2)}

Generate 2–4 concise technical clarifying questions with pragmatic MVP defaults.`,
  });
  return result.questions;
}

export interface SddAgentInput {
  projectName: string;
  requirements: RequirementsOutput;
  prd: ProductRequirementsDoc;
  answers: ClarifyingAnswer[];
  targetStackHint?: string;
  previousDraft?: SoftwareDesignDoc;
  feedback?: string;
}

const SDD_SYSTEM_PROMPT = `You are a Staff / Principal Software Architect writing a production-grade greenfield Software Design Document (SDD).

Rules:
1. Every requirement covered in the PRD MUST be traced to at least one Component (COMP-001..N), API Contract (API-001..N), or Data Model (MODEL-001..N) via requirementIds.
2. Produce at least 2 Architecture Decision Records (ADR-001..N), each honestly comparing >= 2 options with pros and cons before making a decision.
3. Provide concrete API contracts (method, path, request/response shapes, error codes) and normalized Data Models with indexes.
4. Provide valid Mermaid architecture and sequence diagrams (quote labels containing parentheses or brackets).
5. Address Security & Privacy, Reliability & Failure Modes, Observability, and pragmatic MVP Deployment Strategy—avoid over-engineering.`;

export async function runSddAgent(
  provider: StructuredLLMProvider,
  input: SddAgentInput,
): Promise<SoftwareDesignDoc> {
  const revisionBlock =
    input.previousDraft && input.feedback
      ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(input.previousDraft, null, 2)}\n\nHUMAN FEEDBACK TO INCORPORATE:\n${input.feedback}`
      : '';

  const prompt = `PROJECT: ${input.projectName}
PREFERRED STACK HINT: ${input.targetStackHint ?? 'Pragmatic modern TypeScript stack'}

APPROVED PRD:
${JSON.stringify(input.prd, null, 2)}

REQUIREMENT ACCEPTANCE CRITERIA REFERENCE:
${JSON.stringify(
    input.requirements.requirements.map((r) => ({
      id: r.id,
      title: r.title,
      priority: r.priority,
      type: r.type,
      acceptanceCriteria: r.acceptanceCriteria,
    })),
    null,
    2,
  )}

TECHNICAL Q&A ANSWERS:
${JSON.stringify(input.answers, null, 2)}${revisionBlock}

Author the complete Software Design Document (SDD). Ensure 100% of PRD Requirement IDs are mapped to components/APIs/models.`;

  return provider.generateStructured({
    schema: SoftwareDesignDocSchema,
    schemaName: 'SoftwareDesignDoc',
    system: SDD_SYSTEM_PROMPT,
    prompt,
  });
}
