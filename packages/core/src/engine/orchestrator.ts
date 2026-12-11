import path from 'node:path';
import {
  STAGE_ORDER,
  type PipelineState,
  type ProjectConfig,
  type StageId,
} from '../schemas/state.js';
import type { ClarifyingAnswer, ClarifyingQuestion } from '../schemas/prd.js';
import type { CritiqueReport } from '../schemas/critique.js';
import type { StructuredLLMProvider } from '../providers/types.js';
import { loadFeedbackSignals } from '../ingestion/loader.js';
import {
  generatePrdClarifyingQuestions,
  generateSddClarifyingQuestions,
  runDecomposerAgent,
  runDiscoveryAgent,
  runPrdAgent,
  runRedTeamCritic,
  runRequirementsAgent,
  runSddAgent,
} from '../agents/index.js';
import { verifyTraceability, type TraceabilityReport } from '../traceability/verifier.js';
import {
  createInitialState,
  loadPipelineState,
  savePipelineState,
  writeRenderedArtifacts,
  type RenderedArtifactPaths,
} from './store.js';

export type GateDecision =
  | { action: 'approve' }
  | { action: 'revise'; feedback: string }
  | { action: 'pause' };

export interface StageReviewContext {
  stage: StageId;
  revision: number;
  summary: string;
  artifactPath?: string;
  critique?: CritiqueReport;
  state: PipelineState;
}

export type PipelineEvent =
  | { type: 'signals-loaded'; count: number }
  | { type: 'stage-start'; stage: StageId; revision: number }
  | { type: 'stage-drafted'; stage: StageId; revision: number; artifactPath?: string }
  | { type: 'critique-complete'; stage: StageId; report: CritiqueReport }
  | { type: 'auto-revising'; stage: StageId; blockerCount: number }
  | { type: 'stage-approved'; stage: StageId }
  | { type: 'stage-paused'; stage: StageId }
  | { type: 'pipeline-complete'; traceability: TraceabilityReport };

export interface GateHandler {
  onEvent?(event: PipelineEvent): void;
  askClarifyingQuestions(
    stage: 'prd' | 'sdd',
    questions: ClarifyingQuestion[],
  ): Promise<ClarifyingAnswer[]>;
  reviewStage(context: StageReviewContext): Promise<GateDecision>;
}

export function createAutoApproveGateHandler(
  onEvent?: (event: PipelineEvent) => void,
): GateHandler {
  return {
    onEvent,
    async askClarifyingQuestions(_stage, questions) {
      return questions.map((q) => ({
        questionId: q.id,
        question: q.question,
        answer: q.defaultAssumption,
      }));
    },
    async reviewStage() {
      return { action: 'approve' };
    },
  };
}

export interface RunPipelineOptions {
  projectDir: string;
  config: ProjectConfig;
  provider: StructuredLLMProvider;
  gateHandler: GateHandler;
  resume?: boolean;
  fromStage?: StageId;
  toStage?: StageId;
}

export interface RunPipelineResult {
  status: 'completed' | 'paused';
  pausedAtStage?: StageId;
  state: PipelineState;
  artifacts: RenderedArtifactPaths;
  traceability: TraceabilityReport;
}

function summarizeStage(stage: StageId, state: PipelineState): string {
  switch (stage) {
    case 'discovery':
      return `Synthesized ${state.discovery?.insights.length ?? 0} customer insight(s) and ${state.discovery?.primaryPersonas.length ?? 0} persona(s) from ${state.signals.length} signal(s).`;
    case 'requirements':
      return `Generated ${state.requirements?.requirements.length ?? 0} prioritized requirement(s) and ${state.requirements?.explicitNonGoals.length ?? 0} explicit non-goal(s).`;
    case 'prd':
      return `Drafted PRD for "${state.prd?.productName ?? state.projectName}" covering ${state.prd?.functionalScope.length ?? 0} functional specs, ${state.prd?.userFlows.length ?? 0} user flow(s), and ${state.prd?.releasePlan.length ?? 0} release milestone(s).`;
    case 'sdd':
      return `Designed SDD with ${state.sdd?.components.length ?? 0} component(s), ${state.sdd?.adrs.length ?? 0} ADR(s), ${state.sdd?.apiContracts.length ?? 0} API contract(s), and ${state.sdd?.dataModels.length ?? 0} data model(s).`;
    case 'tasks':
      return `Decomposed SDD into ${state.tasks?.tasks.length ?? 0} vertical-slice coding-agent task(s).`;
  }
}

function formatBlockersAsFeedback(report: CritiqueReport): string {
  const blockers = report.findings.filter((f) => f.severity === 'blocker');
  const lines = blockers.map(
    (b, idx) =>
      `${idx + 1}. [${b.persona}${b.targetId ? ` / ${b.targetId}` : ''}] ${b.issue} -> Fix: ${b.recommendation}`,
  );
  return `Resolve ALL Red-Team Critic blockers:\n${lines.join('\n')}`;
}

function artifactPathForStage(
  stage: StageId,
  artifacts: RenderedArtifactPaths,
): string | undefined {
  switch (stage) {
    case 'discovery':
      return artifacts.insights;
    case 'requirements':
      return artifacts.requirements;
    case 'prd':
      return artifacts.prd;
    case 'sdd':
      return artifacts.sdd;
    case 'tasks':
      return artifacts.tasks;
  }
}

export async function runPipeline(options: RunPipelineOptions): Promise<RunPipelineResult> {
  const { projectDir, config, provider, gateHandler } = options;
  const emit = (event: PipelineEvent) => gateHandler.onEvent?.(event);

  const existing = await loadPipelineState(projectDir);
  let state: PipelineState =
    (options.resume || options.fromStage) && existing
      ? existing
      : createInitialState(config.projectName);

  // Determine stage range
  const startIdx = options.fromStage ? STAGE_ORDER.indexOf(options.fromStage) : 0;
  const endIdx = options.toStage
    ? STAGE_ORDER.indexOf(options.toStage)
    : STAGE_ORDER.length - 1;

  if (startIdx < 0 || endIdx < 0 || startIdx > endIdx) {
    throw new Error(`Invalid stage range: from=${options.fromStage ?? 'discovery'} to=${options.toStage ?? 'tasks'}`);
  }

  // Reset downstream stages when explicitly re-running from a given stage
  if (options.fromStage) {
    for (let i = startIdx; i < STAGE_ORDER.length; i += 1) {
      const stageId = STAGE_ORDER[i];
      if (!stageId) continue;
      state.stageStatuses[stageId] = 'pending';
    }
  }

  // Load signals if running discovery or if signals are missing
  if (state.signals.length === 0 || (!options.resume && startIdx === 0)) {
    const inputsDir = path.resolve(projectDir, config.inputsDir);
    state.signals = await loadFeedbackSignals(inputsDir);
    emit({ type: 'signals-loaded', count: state.signals.length });
    await savePipelineState(projectDir, state);
  }

  let artifacts = await writeRenderedArtifacts(projectDir, config, state);

  for (let i = startIdx; i <= endIdx; i += 1) {
    const stage = STAGE_ORDER[i];
    if (!stage) continue;

    if (options.resume && state.stageStatuses[stage] === 'approved') {
      continue;
    }

    state.stageStatuses[stage] = 'in-progress';
    await savePipelineState(projectDir, state);

    // Clarifying Q&A hooks before PRD and SDD
    if (stage === 'prd' && state.discovery && state.requirements && state.prdAnswers.length === 0) {
      const questions = await generatePrdClarifyingQuestions(provider, {
        projectName: config.projectName,
        discovery: state.discovery,
        requirements: state.requirements,
      });
      state.prdAnswers = await gateHandler.askClarifyingQuestions('prd', questions);
      await savePipelineState(projectDir, state);
    }

    if (stage === 'sdd' && state.prd && state.sddAnswers.length === 0) {
      const questions = await generateSddClarifyingQuestions(provider, {
        projectName: config.projectName,
        prd: state.prd,
        targetStackHint: config.targetStackHint,
      });
      state.sddAnswers = await gateHandler.askClarifyingQuestions('sdd', questions);
      await savePipelineState(projectDir, state);
    }

    let revision = 1;
    let feedback: string | undefined;
    let stageDone = false;

    while (!stageDone) {
      emit({ type: 'stage-start', stage, revision });

      await executeStageDraft(stage, state, config, provider, feedback);
      state.history.push({
        stage,
        revision,
        timestamp: new Date().toISOString(),
        action: revision === 1 ? 'draft' : 'human-revision',
        note: feedback,
      });

      artifacts = await writeRenderedArtifacts(projectDir, config, state);
      await savePipelineState(projectDir, state);
      emit({
        type: 'stage-drafted',
        stage,
        revision,
        artifactPath: artifactPathForStage(stage, artifacts),
      });

      // Bounded Red-Team Critique & Auto-Revision Loop
      let critiqueReport: CritiqueReport | undefined;
      if (config.critique.enabled) {
        let autoRevisions = 0;
        while (true) {
          critiqueReport = await runRedTeamCritic(provider, {
            stage,
            projectName: config.projectName,
            artifact: getStageArtifact(stage, state),
            upstreamContext: getUpstreamContext(stage, state),
          });
          state.critiques[stage] = critiqueReport;
          emit({ type: 'critique-complete', stage, report: critiqueReport });

          const blockers = critiqueReport.findings.filter((f) => f.severity === 'blocker');
          const needsAutoRevision =
            (!critiqueReport.approvedForGate || blockers.length > 0) &&
            autoRevisions < config.critique.maxAutoRevisions;

          if (!needsAutoRevision) break;

          autoRevisions += 1;
          revision += 1;
          emit({ type: 'auto-revising', stage, blockerCount: blockers.length });

          const criticFeedback = formatBlockersAsFeedback(critiqueReport);
          await executeStageDraft(stage, state, config, provider, criticFeedback);
          state.history.push({
            stage,
            revision,
            timestamp: new Date().toISOString(),
            action: 'critique-revision',
            note: criticFeedback,
          });
          artifacts = await writeRenderedArtifacts(projectDir, config, state);
          await savePipelineState(projectDir, state);
        }

        artifacts = await writeRenderedArtifacts(projectDir, config, state);
        await savePipelineState(projectDir, state);
      }

      // HITL Review Gate
      const decision = await gateHandler.reviewStage({
        stage,
        revision,
        summary: summarizeStage(stage, state),
        artifactPath: artifactPathForStage(stage, artifacts),
        critique: critiqueReport,
        state,
      });

      if (decision.action === 'approve') {
        state.stageStatuses[stage] = 'approved';
        state.history.push({
          stage,
          revision,
          timestamp: new Date().toISOString(),
          action: 'approved',
        });
        await savePipelineState(projectDir, state);
        emit({ type: 'stage-approved', stage });
        stageDone = true;
      } else if (decision.action === 'revise') {
        feedback = decision.feedback;
        revision += 1;
      } else {
        state.stageStatuses[stage] = 'paused';
        state.history.push({
          stage,
          revision,
          timestamp: new Date().toISOString(),
          action: 'paused',
        });
        await savePipelineState(projectDir, state);
        emit({ type: 'stage-paused', stage });
        const traceability = verifyTraceability(state);
        return {
          status: 'paused',
          pausedAtStage: stage,
          state,
          artifacts,
          traceability,
        };
      }
    }
  }

  const traceability = verifyTraceability(state);
  artifacts = await writeRenderedArtifacts(projectDir, config, state);
  await savePipelineState(projectDir, state);
  emit({ type: 'pipeline-complete', traceability });

  return {
    status: 'completed',
    state,
    artifacts,
    traceability,
  };
}

async function executeStageDraft(
  stage: StageId,
  state: PipelineState,
  config: ProjectConfig,
  provider: StructuredLLMProvider,
  feedback?: string,
): Promise<void> {
  switch (stage) {
    case 'discovery': {
      state.discovery = await runDiscoveryAgent(provider, {
        projectName: config.projectName,
        projectDescription: config.description,
        signals: state.signals,
        previousDraft: state.discovery,
        feedback,
      });
      return;
    }
    case 'requirements': {
      if (!state.discovery) {
        throw new Error('Cannot run requirements stage before discovery is complete.');
      }
      state.requirements = await runRequirementsAgent(provider, {
        projectName: config.projectName,
        discovery: state.discovery,
        previousDraft: state.requirements,
        feedback,
      });
      return;
    }
    case 'prd': {
      if (!state.discovery || !state.requirements) {
        throw new Error('Cannot run PRD stage before discovery and requirements are complete.');
      }
      state.prd = await runPrdAgent(provider, {
        projectName: config.projectName,
        discovery: state.discovery,
        requirements: state.requirements,
        answers: state.prdAnswers,
        previousDraft: state.prd,
        feedback,
      });
      return;
    }
    case 'sdd': {
      if (!state.requirements || !state.prd) {
        throw new Error('Cannot run SDD stage before requirements and PRD are complete.');
      }
      state.sdd = await runSddAgent(provider, {
        projectName: config.projectName,
        requirements: state.requirements,
        prd: state.prd,
        answers: state.sddAnswers,
        targetStackHint: config.targetStackHint,
        previousDraft: state.sdd,
        feedback,
      });
      return;
    }
    case 'tasks': {
      if (!state.prd || !state.sdd) {
        throw new Error('Cannot run tasks stage before PRD and SDD are complete.');
      }
      state.tasks = await runDecomposerAgent(provider, {
        projectName: config.projectName,
        prd: state.prd,
        sdd: state.sdd,
        previousDraft: state.tasks,
        feedback,
      });
      return;
    }
  }
}

function getStageArtifact(stage: StageId, state: PipelineState): unknown {
  switch (stage) {
    case 'discovery':
      return state.discovery;
    case 'requirements':
      return state.requirements;
    case 'prd':
      return state.prd;
    case 'sdd':
      return state.sdd;
    case 'tasks':
      return state.tasks;
  }
}

function getUpstreamContext(stage: StageId, state: PipelineState): unknown {
  switch (stage) {
    case 'discovery':
      return { signalCount: state.signals.length, signalIds: state.signals.map((s) => s.id) };
    case 'requirements':
      return state.discovery;
    case 'prd':
      return state.requirements;
    case 'sdd':
      return state.prd;
    case 'tasks':
      return state.sdd;
  }
}
