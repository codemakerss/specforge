import type { StructuredLLMProvider } from '../providers/types.js';
import type { ProductRequirementsDoc } from '../schemas/prd.js';
import type { SoftwareDesignDoc } from '../schemas/sdd.js';
import { TaskBreakdownOutputSchema, type TaskBreakdownOutput } from '../schemas/tasks.js';

export interface DecomposerAgentInput {
  projectName: string;
  prd: ProductRequirementsDoc;
  sdd: SoftwareDesignDoc;
  previousDraft?: TaskBreakdownOutput;
  feedback?: string;
}

const SYSTEM_PROMPT = `You are a Staff Engineering Tech Lead decomposing a Software Design Document (SDD) into vertical-slice implementation tasks (TASK-001..TASK-N) ready for engineers or AI coding agents.

Rules:
1. Every SDD Component (COMP-xxx) and every PRD Requirement (REQ-xxx) MUST be covered by at least one Task.
2. Order tasks as an acyclic dependency graph (dependsOn references ONLY earlier TASK-xxx IDs).
3. Keep tasks vertical-slice and testable, with concrete suggestedFiles and verifiable acceptanceChecks.
4. Write a self-contained codingAgentPrompt on each task referencing exact REQ-xxx, COMP-xxx, API-xxx, and MODEL-xxx IDs so a coding agent can execute it cleanly.`;

export async function runDecomposerAgent(
  provider: StructuredLLMProvider,
  input: DecomposerAgentInput,
): Promise<TaskBreakdownOutput> {
  const revisionBlock =
    input.previousDraft && input.feedback
      ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(input.previousDraft, null, 2)}\n\nHUMAN FEEDBACK TO INCORPORATE:\n${input.feedback}`
      : '';

  const prompt = `PROJECT: ${input.projectName}

PRD RELEASE PLAN:
${JSON.stringify(input.prd.releasePlan, null, 2)}

APPROVED SDD:
${JSON.stringify(input.sdd, null, 2)}${revisionBlock}

Decompose this SDD into ordered implementation tasks (TASK-001..TASK-N) covering all components, APIs, data models, and requirements.`;

  return provider.generateStructured({
    schema: TaskBreakdownOutputSchema,
    schemaName: 'TaskBreakdownOutput',
    system: SYSTEM_PROMPT,
    prompt,
  });
}
