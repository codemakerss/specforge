import { tool } from 'ai';
import { z } from 'zod';
import {
  STAGE_ORDER,
  type PipelineState,
  type ProjectConfig,
  type StageId,
} from '../schemas/state.js';
import { SignalSourceTypeSchema } from '../schemas/signals.js';
import {
  PlaybookTypeSchema,
  type DecisionNode,
  type GrillSession,
  type PlaybookType,
  type UnslopAuditReport,
} from '../schemas/grill.js';
import type { ClarifyingQuestion } from '../schemas/prd.js';
import type { StructuredLLMProvider } from '../providers/types.js';
import {
  applyGrillAnswers,
  detectPlaybook,
  getFrontierNodes,
  getGrillProgress,
  isDraftLocked,
  runGrillTreeAgent,
  runUnslopAndReadinessAudit,
} from '../grill/index.js';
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
  savePipelineState,
  writeRenderedArtifacts,
  type RenderedArtifactPaths,
} from '../engine/store.js';
import type { ActiveCanvasView, AgentToolTrace } from './types.js';

export interface ToolExecutionContext {
  projectDir: string;
  config: ProjectConfig;
  provider: StructuredLLMProvider;
  state: PipelineState;
  traces: AgentToolTrace[];
  pendingQuestions?: { stage: 'prd' | 'sdd'; questions: ClarifyingQuestion[] };
  setActiveView: (view: ActiveCanvasView) => void;
  setArtifacts: (artifacts: RenderedArtifactPaths) => void;
  setPendingQuestions: (
    pending?: { stage: 'prd' | 'sdd'; questions: ClarifyingQuestion[] },
  ) => void;
}

function nextRevisionFor(state: PipelineState, stage: StageId): number {
  const existing = state.history.filter((h) => h.stage === stage);
  return existing.length === 0 ? 1 : Math.max(...existing.map((h) => h.revision)) + 1;
}

async function persistAll(ctx: ToolExecutionContext): Promise<RenderedArtifactPaths> {
  await savePipelineState(ctx.projectDir, ctx.state);
  const artifacts = await writeRenderedArtifacts(ctx.projectDir, ctx.config, ctx.state);
  ctx.setArtifacts(artifacts);
  return artifacts;
}

async function runCritiqueIfEnabled(
  ctx: ToolExecutionContext,
  stage: StageId,
  artifact: unknown,
  upstreamContext: unknown,
  reviseFn: (feedback: string) => Promise<unknown>,
): Promise<{ score: number; blockerCount: number; warningCount: number }> {
  if (!ctx.config.critique.enabled) {
    return { score: 10, blockerCount: 0, warningCount: 0 };
  }

  let autoRevisions = 0;
  let currentArtifact = artifact;

  while (true) {
    const report = await runRedTeamCritic(ctx.provider, {
      stage,
      projectName: ctx.config.projectName,
      artifact: currentArtifact,
      upstreamContext,
    });
    ctx.state.critiques[stage] = report;
    const blockers = report.findings.filter((f) => f.severity === 'blocker');
    const warnings = report.findings.filter((f) => f.severity === 'warning');

    ctx.traces.push({
      toolName: 'run_red_team_critic',
      stage,
      status: 'ok',
      summary: `${stage.toUpperCase()} Red-Team score ${report.overallScore}/10 (${blockers.length} blocker(s), ${warnings.length} warning(s))`,
    });

    if (
      (report.approvedForGate && blockers.length === 0) ||
      autoRevisions >= ctx.config.critique.maxAutoRevisions
    ) {
      return {
        score: report.overallScore,
        blockerCount: blockers.length,
        warningCount: warnings.length,
      };
    }

    autoRevisions += 1;
    const blockerFeedback = blockers
      .map((b, i) => `${i + 1}. [${b.persona}] ${b.issue} -> ${b.recommendation}`)
      .join('\n');
    currentArtifact = await reviseFn(`Resolve Red-Team blockers:\n${blockerFeedback}`);
    ctx.state.history.push({
      stage,
      revision: nextRevisionFor(ctx.state, stage),
      timestamp: new Date().toISOString(),
      action: 'critique-revision',
      note: blockerFeedback,
    });
  }
}

export const DEMO_FOCUSFLOW_SIGNALS = [
  {
    sourceFile: 'interviews.md',
    sourceType: 'interview' as const,
    author: 'Maya Chen',
    segment: 'Senior Full-Stack Engineer',
    content:
      'I block 2 hours on Google Calendar every morning, yet Slack still pings me 9 times before 11am. It takes me 25 minutes to reload mental context after a single "got a sec?" DM.',
  },
  {
    sourceFile: 'interviews.md',
    sourceType: 'interview' as const,
    author: 'Luis Morales',
    segment: 'Staff Backend Engineer',
    content:
      'I stopped using Slack DND after I missed a production rollback ping from on-call. If someone really needs me for an outage, let them break through—otherwise batch it until my focus block ends.',
  },
  {
    sourceFile: 'interviews.md',
    sourceType: 'interview' as const,
    author: 'Devon Patel',
    segment: 'Engineering Manager',
    content:
      'I never want keystroke tracking—just show me that our team only averages 1.4 uninterrupted hours a day because meetings are scattered. Finding a single 30-minute overlap window takes forever.',
  },
  {
    sourceFile: 'survey-signals.md',
    sourceType: 'ticket' as const,
    author: 'Hannah Cho',
    segment: 'Staff SRE',
    content:
      'Manual Slack status toggles never stick. I forget to turn DND off after deep work, and teammates think I am ignoring them all afternoon.',
  },
  {
    sourceFile: 'survey-signals.md',
    sourceType: 'ticket' as const,
    author: 'Owen Brooks',
    segment: 'Product Engineer',
    content:
      'When my focus block ends, I want one clean digest of the 5 DMs I missed instead of hunting across 14 channels.',
  },
  {
    sourceFile: 'market-signals.csv',
    sourceType: 'forum' as const,
    author: 'Priya Nair',
    segment: 'VP of Engineering',
    content:
      'Any productivity tool that tracks individual keyboard activity is dead on arrival with our engineers. Privacy-preserving team-level rollups (minimum 5 engineers) would actually earn trust.',
  },
];

export async function executeIngestSignal(
  ctx: ToolExecutionContext,
  input: {
    content: string;
    author?: string;
    segment?: string;
    sourceType?: z.infer<typeof SignalSourceTypeSchema>;
    sourceFile?: string;
  },
) {
  const id = `SIG-${String(ctx.state.signals.length + 1).padStart(3, '0')}`;
  const signal = {
    id,
    sourceFile: input.sourceFile ?? 'chat-input.md',
    sourceType: input.sourceType ?? ('note' as const),
    author: input.author,
    segment: input.segment,
    content: input.content.trim(),
  };
  ctx.state.signals.push(signal);
  ctx.setActiveView('signals');
  await persistAll(ctx);
  ctx.traces.push({
    toolName: 'ingest_signals',
    status: 'ok',
    summary: `Ingested signal ${id}${signal.author ? ` (${signal.author})` : ''}`,
  });
  return signal;
}

export async function executeRunDiscovery(ctx: ToolExecutionContext, feedback?: string) {
  if (ctx.state.signals.length === 0) {
    throw new Error('No customer signals ingested yet. Ingest at least one signal first.');
  }
  const rev = nextRevisionFor(ctx.state, 'discovery');
  ctx.state.stageStatuses.discovery = 'in-progress';
  ctx.state.discovery = await runDiscoveryAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    projectDescription: ctx.config.description,
    signals: ctx.state.signals,
    previousDraft: ctx.state.discovery,
    feedback,
  });
  ctx.state.history.push({
    stage: 'discovery',
    revision: rev,
    timestamp: new Date().toISOString(),
    action: feedback ? 'human-revision' : 'draft',
    note: feedback,
  });
  ctx.traces.push({
    toolName: 'run_discovery',
    stage: 'discovery',
    status: 'ok',
    summary: `Drafted ${ctx.state.discovery.insights.length} customer insight(s) (rev #${rev})`,
  });

  const critique = await runCritiqueIfEnabled(
    ctx,
    'discovery',
    ctx.state.discovery,
    { signalIds: ctx.state.signals.map((s) => s.id) },
    async (criticFeedback) => {
      ctx.state.discovery = await runDiscoveryAgent(ctx.provider, {
        projectName: ctx.config.projectName,
        projectDescription: ctx.config.description,
        signals: ctx.state.signals,
        previousDraft: ctx.state.discovery,
        feedback: criticFeedback,
      });
      return ctx.state.discovery;
    },
  );

  ctx.setActiveView('discovery');
  await persistAll(ctx);
  return { discovery: ctx.state.discovery, critique };
}

export async function executeRunRequirements(ctx: ToolExecutionContext, feedback?: string) {
  if (!ctx.state.discovery) {
    throw new Error('Run discovery first before generating requirements.');
  }
  const rev = nextRevisionFor(ctx.state, 'requirements');
  ctx.state.stageStatuses.requirements = 'in-progress';
  ctx.state.requirements = await runRequirementsAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    discovery: ctx.state.discovery,
    previousDraft: ctx.state.requirements,
    feedback,
  });
  ctx.state.history.push({
    stage: 'requirements',
    revision: rev,
    timestamp: new Date().toISOString(),
    action: feedback ? 'human-revision' : 'draft',
    note: feedback,
  });
  ctx.traces.push({
    toolName: 'run_requirements',
    stage: 'requirements',
    status: 'ok',
    summary: `Drafted ${ctx.state.requirements.requirements.length} prioritized requirement(s) (rev #${rev})`,
  });

  const critique = await runCritiqueIfEnabled(
    ctx,
    'requirements',
    ctx.state.requirements,
    ctx.state.discovery,
    async (criticFeedback) => {
      ctx.state.requirements = await runRequirementsAgent(ctx.provider, {
        projectName: ctx.config.projectName,
        discovery: ctx.state.discovery!,
        previousDraft: ctx.state.requirements,
        feedback: criticFeedback,
      });
      return ctx.state.requirements;
    },
  );

  ctx.setActiveView('requirements');
  await persistAll(ctx);
  return { requirements: ctx.state.requirements, critique };
}

export async function executeGetClarifyingQuestions(
  ctx: ToolExecutionContext,
  stage: 'prd' | 'sdd',
): Promise<ClarifyingQuestion[]> {
  let questions: ClarifyingQuestion[];
  if (stage === 'prd') {
    if (!ctx.state.discovery || !ctx.state.requirements) {
      throw new Error('Discovery and requirements must exist before PRD clarifying Q&A.');
    }
    questions = await generatePrdClarifyingQuestions(ctx.provider, {
      projectName: ctx.config.projectName,
      discovery: ctx.state.discovery,
      requirements: ctx.state.requirements,
    });
  } else {
    if (!ctx.state.prd) {
      throw new Error('PRD must exist before SDD technical clarifying Q&A.');
    }
    questions = await generateSddClarifyingQuestions(ctx.provider, {
      projectName: ctx.config.projectName,
      prd: ctx.state.prd,
      targetStackHint: ctx.config.targetStackHint,
    });
  }

  ctx.setPendingQuestions({ stage, questions });
  ctx.traces.push({
    toolName: 'get_clarifying_questions',
    stage,
    status: 'ok',
    summary: `Prepared ${questions.length} clarifying question(s) before ${stage.toUpperCase()}`,
  });
  return questions;
}

export async function executeRecordClarifyingAnswers(
  ctx: ToolExecutionContext,
  stage: 'prd' | 'sdd',
  answers: Array<{ questionId: string; question: string; answer: string }>,
) {
  if (stage === 'prd') {
    ctx.state.prdAnswers = answers;
  } else {
    ctx.state.sddAnswers = answers;
  }
  ctx.setPendingQuestions(undefined);
  await persistAll(ctx);
  ctx.traces.push({
    toolName: 'record_clarifying_answers',
    stage,
    status: 'ok',
    summary: `Recorded ${answers.length} PM decision(s) for ${stage.toUpperCase()}`,
  });
  return answers;
}

export async function executeStartGrillSession(
  ctx: ToolExecutionContext,
  playbookOverride?: PlaybookType,
): Promise<{ grill: GrillSession; frontier: DecisionNode[] }> {
  if (!ctx.state.discovery || !ctx.state.requirements) {
    throw new Error('Discovery and Requirements must exist before starting Grill-Stack Mode.');
  }

  const detected = playbookOverride
    ? { playbook: playbookOverride, reason: `Explicitly selected ${playbookOverride} playbook.` }
    : detectPlaybook({
        projectName: ctx.config.projectName,
        description: ctx.config.description,
        signals: ctx.state.signals,
        discovery: ctx.state.discovery,
      });

  const grill = await runGrillTreeAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    playbookHint: detected.playbook,
    playbookReason: detected.reason,
    discovery: ctx.state.discovery,
    requirements: ctx.state.requirements,
  });

  ctx.state.grill = grill;
  ctx.setActiveView('grill');
  await persistAll(ctx);

  const frontier = getFrontierNodes(grill);
  ctx.traces.push({
    toolName: 'start_grill_session',
    status: 'ok',
    summary: `Locked PRD draft · ${grill.playbook} playbook (${grill.decisions.length} decisions, ${frontier.length} in Frontier 1)`,
  });
  return { grill, frontier };
}

export async function executeAnswerGrillFrontier(
  ctx: ToolExecutionContext,
  answers: Array<{ decisionId: string; answer: string; defer?: boolean }>,
): Promise<{
  grill: GrillSession;
  nextFrontier: DecisionNode[];
  unlocked: boolean;
}> {
  if (!ctx.state.grill) {
    throw new Error('No active Grill-Stack session. Start one first.');
  }

  const updated = applyGrillAnswers(ctx.state.grill, answers);
  ctx.state.grill = updated;

  // Sync settled Grill decisions into prdAnswers so downstream PRD & SDD inherit them automatically
  ctx.state.prdAnswers = updated.decisions
    .filter((d) => d.status !== 'open' && d.chosenAnswer)
    .map((d) => ({
      questionId: d.id,
      question: `[${d.principle}] ${d.question}`,
      answer: d.status === 'deferred' ? `DEFERRED TO V2: ${d.chosenAnswer}` : d.chosenAnswer!,
    }));

  const nextFrontier = getFrontierNodes(updated);
  const unlocked = !isDraftLocked(updated);
  const progress = getGrillProgress(updated);

  ctx.setActiveView('grill');
  await persistAll(ctx);

  ctx.traces.push({
    toolName: 'answer_grill_frontier',
    status: 'ok',
    summary: unlocked
      ? `Resolved ${progress.resolved + progress.deferred}/${progress.total} decisions — PRD draft UNLOCKED`
      : `Resolved ${progress.resolved + progress.deferred}/${progress.total} decisions (${nextFrontier.length} next in frontier)`,
  });

  return { grill: updated, nextFrontier, unlocked };
}

export function executeRunUnslopAudit(ctx: ToolExecutionContext): UnslopAuditReport {
  const report = runUnslopAndReadinessAudit(ctx.state);
  ctx.traces.push({
    toolName: 'run_unslop_audit',
    status: report.readyForDev ? 'ok' : 'error',
    summary: `Readiness ${report.score}% (${report.slopFindings.length} slop hit(s))`,
  });
  return report;
}

export async function executeRunPrd(
  ctx: ToolExecutionContext,
  feedback?: string,
  force?: boolean,
) {
  if (!ctx.state.discovery || !ctx.state.requirements) {
    throw new Error('Discovery and requirements must exist before drafting PRD.');
  }
  if (!force && isDraftLocked(ctx.state.grill)) {
    const openIds = ctx.state.grill!.decisions
      .filter((d) => d.status === 'open')
      .map((d) => d.id);
    throw new Error(
      `PRD draft is LOCKED by Grill-Stack Mode until open decision-tree nodes are settled (${openIds.join(', ')}). Answer the active frontier first or explicitly force unlock.`,
    );
  }
  const rev = nextRevisionFor(ctx.state, 'prd');
  ctx.state.stageStatuses.prd = 'in-progress';
  ctx.state.prd = await runPrdAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    discovery: ctx.state.discovery,
    requirements: ctx.state.requirements,
    answers: ctx.state.prdAnswers,
    previousDraft: ctx.state.prd,
    feedback,
  });
  ctx.state.history.push({
    stage: 'prd',
    revision: rev,
    timestamp: new Date().toISOString(),
    action: feedback ? 'human-revision' : 'draft',
    note: feedback,
  });
  ctx.traces.push({
    toolName: 'run_prd',
    stage: 'prd',
    status: 'ok',
    summary: `Drafted PRD for "${ctx.state.prd.productName}" (rev #${rev})`,
  });

  const critique = await runCritiqueIfEnabled(
    ctx,
    'prd',
    ctx.state.prd,
    ctx.state.requirements,
    async (criticFeedback) => {
      ctx.state.prd = await runPrdAgent(ctx.provider, {
        projectName: ctx.config.projectName,
        discovery: ctx.state.discovery!,
        requirements: ctx.state.requirements!,
        answers: ctx.state.prdAnswers,
        previousDraft: ctx.state.prd,
        feedback: criticFeedback,
      });
      return ctx.state.prd;
    },
  );

  ctx.setActiveView('prd');
  await persistAll(ctx);
  return { prd: ctx.state.prd, critique };
}

export async function executeRunSdd(ctx: ToolExecutionContext, feedback?: string) {
  if (!ctx.state.requirements || !ctx.state.prd) {
    throw new Error('Requirements and PRD must exist before designing SDD.');
  }
  const rev = nextRevisionFor(ctx.state, 'sdd');
  ctx.state.stageStatuses.sdd = 'in-progress';
  ctx.state.sdd = await runSddAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    requirements: ctx.state.requirements,
    prd: ctx.state.prd,
    answers: ctx.state.sddAnswers,
    targetStackHint: ctx.config.targetStackHint,
    previousDraft: ctx.state.sdd,
    feedback,
  });
  ctx.state.history.push({
    stage: 'sdd',
    revision: rev,
    timestamp: new Date().toISOString(),
    action: feedback ? 'human-revision' : 'draft',
    note: feedback,
  });
  ctx.traces.push({
    toolName: 'run_sdd',
    stage: 'sdd',
    status: 'ok',
    summary: `Designed SDD (${ctx.state.sdd.components.length} components, ${ctx.state.sdd.adrs.length} ADRs, rev #${rev})`,
  });

  const critique = await runCritiqueIfEnabled(
    ctx,
    'sdd',
    ctx.state.sdd,
    ctx.state.prd,
    async (criticFeedback) => {
      ctx.state.sdd = await runSddAgent(ctx.provider, {
        projectName: ctx.config.projectName,
        requirements: ctx.state.requirements!,
        prd: ctx.state.prd!,
        answers: ctx.state.sddAnswers,
        targetStackHint: ctx.config.targetStackHint,
        previousDraft: ctx.state.sdd,
        feedback: criticFeedback,
      });
      return ctx.state.sdd;
    },
  );

  ctx.setActiveView('sdd');
  await persistAll(ctx);
  return { sdd: ctx.state.sdd, critique };
}

export async function executeRunTasks(ctx: ToolExecutionContext, feedback?: string) {
  if (!ctx.state.prd || !ctx.state.sdd) {
    throw new Error('PRD and SDD must exist before decomposing tasks.');
  }
  const rev = nextRevisionFor(ctx.state, 'tasks');
  ctx.state.stageStatuses.tasks = 'in-progress';
  ctx.state.tasks = await runDecomposerAgent(ctx.provider, {
    projectName: ctx.config.projectName,
    prd: ctx.state.prd,
    sdd: ctx.state.sdd,
    previousDraft: ctx.state.tasks,
    feedback,
  });
  ctx.state.history.push({
    stage: 'tasks',
    revision: rev,
    timestamp: new Date().toISOString(),
    action: feedback ? 'human-revision' : 'draft',
    note: feedback,
  });
  ctx.traces.push({
    toolName: 'run_tasks',
    stage: 'tasks',
    status: 'ok',
    summary: `Decomposed SDD into ${ctx.state.tasks.tasks.length} vertical-slice task(s) (rev #${rev})`,
  });

  const critique = await runCritiqueIfEnabled(
    ctx,
    'tasks',
    ctx.state.tasks,
    ctx.state.sdd,
    async (criticFeedback) => {
      ctx.state.tasks = await runDecomposerAgent(ctx.provider, {
        projectName: ctx.config.projectName,
        prd: ctx.state.prd!,
        sdd: ctx.state.sdd!,
        previousDraft: ctx.state.tasks,
        feedback: criticFeedback,
      });
      return ctx.state.tasks;
    },
  );

  ctx.setActiveView('tasks');
  await persistAll(ctx);
  return { tasks: ctx.state.tasks, critique };
}

export async function executeApproveStage(ctx: ToolExecutionContext, stage: StageId) {
  ctx.state.stageStatuses[stage] = 'approved';
  ctx.state.history.push({
    stage,
    revision: Math.max(1, nextRevisionFor(ctx.state, stage) - 1),
    timestamp: new Date().toISOString(),
    action: 'approved',
  });
  await persistAll(ctx);
  ctx.traces.push({
    toolName: 'approve_stage',
    stage,
    status: 'ok',
    summary: `Approved ${stage.toUpperCase()}`,
  });
  return { stage, status: 'approved' };
}

export function executeVerifyTraceability(ctx: ToolExecutionContext): TraceabilityReport {
  const report = verifyTraceability(ctx.state);
  ctx.traces.push({
    toolName: 'verify_traceability',
    status: report.passed ? 'ok' : 'error',
    summary: `Traceability ${report.passed ? 'PASSED' : 'FAILED'} (${report.errors.length} error(s), ${report.warnings.length} warning(s))`,
  });
  return report;
}

export function buildAiSdkTools(ctx: ToolExecutionContext) {
  return {
    ingest_signals: tool({
      description:
        'Ingest one or more raw customer feedback quotes, interview notes, support tickets, or product ideas into numbered SIG-xxx signals.',
      parameters: z.object({
        signals: z
          .array(
            z.object({
              content: z.string().min(5),
              author: z.string().optional(),
              segment: z.string().optional(),
              sourceType: SignalSourceTypeSchema.optional(),
            }),
          )
          .min(1),
      }),
      execute: async ({ signals }) => {
        const created = [];
        for (const s of signals) {
          created.push(await executeIngestSignal(ctx, s));
        }
        return { ingestedCount: created.length, ids: created.map((c) => c.id) };
      },
    }),

    run_discovery: tool({
      description:
        'Synthesize ingested customer signals (SIG-xxx) into Jobs-to-be-Done Customer Insights (INS-xxx) and run the Red-Team Critic.',
      parameters: z.object({
        feedback: z
          .string()
          .optional()
          .describe('Optional human revision feedback if revising an existing discovery draft'),
      }),
      execute: async ({ feedback }) => {
        const res = await executeRunDiscovery(ctx, feedback);
        return {
          insightCount: res.discovery.insights.length,
          insights: res.discovery.insights.map((i) => ({
            id: i.id,
            title: i.title,
            severity: i.severity,
            signalIds: i.signalIds,
          })),
          critiqueScore: res.critique.score,
        };
      },
    }),

    run_requirements: tool({
      description:
        'Convert Customer Insights into RICE-scored Requirements (REQ-xxx) with solution options, acceptance criteria, and explicit non-goals.',
      parameters: z.object({
        feedback: z.string().optional(),
      }),
      execute: async ({ feedback }) => {
        const res = await executeRunRequirements(ctx, feedback);
        return {
          requirementCount: res.requirements.requirements.length,
          requirements: res.requirements.requirements.map((r) => ({
            id: r.id,
            title: r.title,
            priority: r.priority,
            rice: r.rice.score,
          })),
          critiqueScore: res.critique.score,
        };
      },
    }),

    get_clarifying_questions: tool({
      description:
        'Generate 2-4 focused clarifying Q&A questions to ask the user BEFORE drafting the PRD or SDD.',
      parameters: z.object({
        stage: z.enum(['prd', 'sdd']),
      }),
      execute: async ({ stage }) => {
        const questions = await executeGetClarifyingQuestions(ctx, stage);
        return { stage, questions };
      },
    }),

    record_clarifying_answers: tool({
      description: 'Save the user’s clarifying Q&A decisions before drafting the PRD or SDD.',
      parameters: z.object({
        stage: z.enum(['prd', 'sdd']),
        answers: z.array(
          z.object({
            questionId: z.string(),
            question: z.string(),
            answer: z.string(),
          }),
        ),
      }),
      execute: async ({ stage, answers }) => {
        await executeRecordClarifyingAnswers(ctx, stage, answers);
        return { saved: answers.length };
      },
    }),

    run_prd: tool({
      description:
        'Draft or revise the Product Requirements Document (PRD) with Mermaid user flows, KPIs, and release milestones. Blocked while Grill-Stack decision nodes remain open unless force=true.',
      parameters: z.object({
        feedback: z.string().optional(),
        force: z.boolean().optional(),
      }),
      execute: async ({ feedback, force }) => {
        const res = await executeRunPrd(ctx, feedback, force);
        return {
          productName: res.prd.productName,
          functionalScopeCount: res.prd.functionalScope.length,
          milestones: res.prd.releasePlan.length,
          critiqueScore: res.critique.score,
        };
      },
    }),

    start_grill_session: tool({
      description:
        'Start a Grill-Stack requirements clarification session (grill-me decision tree + pstack playbooks). Locks PRD drafting until all decision branches are resolved.',
      parameters: z.object({
        playbook: PlaybookTypeSchema.optional(),
      }),
      execute: async ({ playbook }) => {
        const { grill, frontier } = await executeStartGrillSession(ctx, playbook);
        return {
          playbook: grill.playbook,
          playbookReason: grill.playbookReason,
          totalDecisions: grill.decisions.length,
          draftLocked: grill.draftLocked,
          currentFrontier: frontier,
        };
      },
    }),

    answer_grill_frontier: tool({
      description:
        'Record PM decisions for the current Grill-Stack decision-tree frontier and unlock the next branch (or unlock PRD drafting once all nodes are settled).',
      parameters: z.object({
        answers: z
          .array(
            z.object({
              decisionId: z.string().regex(/^DEC-\d{3,}$/),
              answer: z.string().min(2),
              defer: z.boolean().optional(),
            }),
          )
          .min(1),
      }),
      execute: async ({ answers }) => {
        const res = await executeAnswerGrillFrontier(ctx, answers);
        return {
          unlocked: res.unlocked,
          progress: getGrillProgress(res.grill),
          nextFrontier: res.nextFrontier,
        };
      },
    }),

    run_unslop_audit: tool({
      description:
        'Run the deterministic pstack /unslop + Ready-for-Dev linter checking for banned vague terms, design-space exploration, non-goals, and empirical verification contracts.',
      parameters: z.object({}),
      execute: async () => {
        const report = executeRunUnslopAudit(ctx);
        ctx.setActiveView('grill');
        return report;
      },
    }),

    run_sdd: tool({
      description:
        'Design or revise the Software Design Document (SDD) with architecture/sequence diagrams, ADRs, API contracts, and data models.',
      parameters: z.object({
        feedback: z.string().optional(),
      }),
      execute: async ({ feedback }) => {
        const res = await executeRunSdd(ctx, feedback);
        return {
          components: res.sdd.components.map((c) => `${c.id}: ${c.name}`),
          adrs: res.sdd.adrs.map((a) => `${a.id}: ${a.title}`),
          apiCount: res.sdd.apiContracts.length,
          modelCount: res.sdd.dataModels.length,
          critiqueScore: res.critique.score,
        };
      },
    }),

    run_tasks: tool({
      description:
        'Decompose the approved SDD into vertical-slice Coding-Agent Implementation Tasks (TASK-xxx) and GitHub Issues JSON.',
      parameters: z.object({
        feedback: z.string().optional(),
      }),
      execute: async ({ feedback }) => {
        const res = await executeRunTasks(ctx, feedback);
        return {
          taskCount: res.tasks.tasks.length,
          tasks: res.tasks.tasks.map((t) => `${t.id}: ${t.title}`),
          critiqueScore: res.critique.score,
        };
      },
    }),

    approve_stage: tool({
      description: 'Mark a completed stage as approved by the human PM.',
      parameters: z.object({
        stage: z.enum(STAGE_ORDER),
      }),
      execute: async ({ stage }) => executeApproveStage(ctx, stage),
    }),

    verify_traceability: tool({
      description:
        'Run the deterministic end-to-end Traceability & Coverage Verifier across Signals, Insights, Requirements, PRD, SDD, and Tasks.',
      parameters: z.object({}),
      execute: async () => {
        const report = executeVerifyTraceability(ctx);
        ctx.setActiveView('traceability');
        return {
          passed: report.passed,
          coverage: report.coverage,
          errorCount: report.errors.length,
          warningCount: report.warnings.length,
        };
      },
    }),
  };
}
