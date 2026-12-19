import type { StageId } from '../schemas/state.js';
import type { ClarifyingQuestion } from '../schemas/prd.js';
import type { PipelineState, ProjectConfig } from '../schemas/state.js';
import type { TraceabilityReport } from '../traceability/verifier.js';
import type { RenderedArtifactPaths } from '../engine/store.js';
import type { MockProviderOptions, StructuredLLMProvider } from '../providers/index.js';

export type ActiveCanvasView = StageId | 'signals' | 'traceability';

export interface SuggestedReply {
  label: string;
  prompt: string;
}

export interface AgentToolTrace {
  toolName: string;
  summary: string;
  stage?: StageId;
  status: 'ok' | 'error';
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolCalls?: AgentToolTrace[];
  suggestedReplies?: SuggestedReply[];
  pendingQuestions?: {
    stage: 'prd' | 'sdd';
    questions: ClarifyingQuestion[];
  };
  activeView?: ActiveCanvasView;
}

export interface AgentTurnResult {
  message: AgentMessage;
  state: PipelineState;
  traceability: TraceabilityReport;
  activeView: ActiveCanvasView;
  artifacts: RenderedArtifactPaths;
}

export interface SpecForgeAgentOptions {
  projectDir: string;
  config: ProjectConfig;
  provider?: StructuredLLMProvider;
  mockOptions?: MockProviderOptions;
}

export type DashboardAction =
  | { type: 'ingest'; content: string; author?: string; segment?: string }
  | { type: 'draft'; stage: StageId }
  | { type: 'approve'; stage: StageId }
  | { type: 'revise'; stage: StageId; feedback: string };
