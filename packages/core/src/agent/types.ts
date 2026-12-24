import type { StageId } from '../schemas/state.js';
import type { ClarifyingQuestion } from '../schemas/prd.js';
import type { DecisionNode, PlaybookType, UnslopAuditReport } from '../schemas/grill.js';
import type { PipelineState, ProjectConfig } from '../schemas/state.js';
import type { TraceabilityReport } from '../traceability/verifier.js';
import type { RenderedArtifactPaths } from '../engine/store.js';
import type { MockProviderOptions, StructuredLLMProvider } from '../providers/index.js';

export type ActiveCanvasView = StageId | 'signals' | 'grill' | 'traceability';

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
  activeGrillFrontier?: DecisionNode[];
  activeView?: ActiveCanvasView;
}

export interface AgentTurnResult {
  message: AgentMessage;
  state: PipelineState;
  traceability: TraceabilityReport;
  unslop: UnslopAuditReport;
  activeView: ActiveCanvasView;
  artifacts: RenderedArtifactPaths;
}

export interface SpecForgeAgentOptions {
  projectDir: string;
  config: ProjectConfig;
  provider?: StructuredLLMProvider;
  mockOptions?: MockProviderOptions;
}

export type InlineArtifactEdit =
  | { entity: 'signal'; id: string; content: string; author?: string; segment?: string }
  | {
      entity: 'insight';
      id: string;
      title: string;
      jobToBeDone: string;
      severity?: 'critical' | 'high' | 'medium' | 'low';
    }
  | {
      entity: 'requirement';
      id: string;
      title: string;
      description: string;
      priority?: 'must-have' | 'should-have' | 'could-have' | 'wont-have';
    }
  | { entity: 'prd'; tagline?: string; executiveSummary?: string }
  | { entity: 'sdd'; systemOverview: string }
  | { entity: 'task'; id: string; title: string; codingAgentPrompt: string };

export type DashboardAction =
  | { type: 'ingest'; content: string; author?: string; segment?: string }
  | { type: 'draft'; stage: StageId }
  | { type: 'approve'; stage: StageId }
  | { type: 'revise'; stage: StageId; feedback: string }
  | { type: 'start_grill'; playbook?: PlaybookType }
  | {
      type: 'answer_grill';
      answers: Array<{ decisionId: string; answer: string; defer?: boolean }>;
    }
  | { type: 'unslop' }
  | { type: 'edit_artifact'; edit: InlineArtifactEdit };
