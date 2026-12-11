import type { StructuredLLMProvider } from '../providers/types.js';
import type { FeedbackSignal } from '../schemas/signals.js';
import { DiscoveryOutputSchema, type DiscoveryOutput } from '../schemas/insights.js';

export interface DiscoveryAgentInput {
  projectName: string;
  projectDescription: string;
  signals: FeedbackSignal[];
  previousDraft?: DiscoveryOutput;
  feedback?: string;
}

const SYSTEM_PROMPT = `You are a Principal User Researcher and Product Strategist specializing in greenfield product discovery.
Your job is to synthesize raw customer feedback signals into crisp, evidence-backed Customer Insights (INS-001, INS-002, ...).

Rules:
1. Every insight MUST cite at least one real signal ID (SIG-xxx) present in the input and include verbatim or near-verbatim evidence quotes.
2. Frame each insight using Jobs-to-be-Done (JTBD) and root-cause pain—do NOT jump prematurely to technical solutions.
3. Assign realistic severity (critical/high/medium/low), frequency, and confidence (0..1) grounded in the evidence.
4. Surface concrete research gaps where data is thin or ambiguous.`;

export async function runDiscoveryAgent(
  provider: StructuredLLMProvider,
  input: DiscoveryAgentInput,
): Promise<DiscoveryOutput> {
  const signalList = input.signals
    .map(
      (s) =>
        `[${s.id}] (source: ${s.sourceType} / ${s.sourceFile}${s.segment ? `, segment: ${s.segment}` : ''}${s.author ? `, author: ${s.author}` : ''})\n${s.content}`,
    )
    .join('\n\n---\n\n');

  const revisionBlock =
    input.previousDraft && input.feedback
      ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(input.previousDraft, null, 2)}\n\nHUMAN FEEDBACK TO INCORPORATE:\n${input.feedback}`
      : '';

  const prompt = `PROJECT: ${input.projectName}
DESCRIPTION: ${input.projectDescription || 'Greenfield product discovery'}

RAW CUSTOMER SIGNALS (${input.signals.length} total):
${signalList}${revisionBlock}

Synthesize these signals into structured Customer Insights (INS-001..INS-N). Use ONLY signal IDs that exist above.`;

  return provider.generateStructured({
    schema: DiscoveryOutputSchema,
    schemaName: 'DiscoveryOutput',
    system: SYSTEM_PROMPT,
    prompt,
  });
}
