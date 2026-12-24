import { generateText, type CoreMessage } from 'ai';
import path from 'node:path';
import {
  STAGE_ORDER,
  type PipelineState,
  type ProjectConfig,
  type ProviderConfig,
  type StageId,
} from '../schemas/state.js';
import type { ClarifyingQuestion } from '../schemas/prd.js';
import {
  buildLanguageModel,
  createProvider,
  resolveApiFormat,
  supportsAiSdkLanguageModel,
  type MockProviderOptions,
  type StructuredLLMProvider,
} from '../providers/index.js';
import { loadFeedbackSignals } from '../ingestion/loader.js';
import {
  createInitialState,
  loadPipelineState,
  savePipelineState,
  writeRenderedArtifacts,
  type RenderedArtifactPaths,
} from '../engine/store.js';
import { verifyTraceability, type TraceabilityReport } from '../traceability/verifier.js';
import {
  GRILL_BRANCH_LABELS,
  PLAYBOOKS,
  getFrontierNodes,
  getGrillProgress,
  isDraftLocked,
  runUnslopAndReadinessAudit,
} from '../grill/index.js';
import type { UnslopAuditReport } from '../schemas/grill.js';
import {
  buildAiSdkTools,
  DEMO_FOCUSFLOW_SIGNALS,
  executeAnswerGrillFrontier,
  executeApproveStage,
  executeGetClarifyingQuestions,
  executeIngestSignal,
  executeRecordClarifyingAnswers,
  executeRunDiscovery,
  executeRunPrd,
  executeRunRequirements,
  executeRunSdd,
  executeRunTasks,
  executeRunUnslopAudit,
  executeStartGrillSession,
  executeVerifyTraceability,
  type ToolExecutionContext,
} from './tools.js';
import type {
  ActiveCanvasView,
  AgentMessage,
  AgentToolTrace,
  AgentTurnResult,
  DashboardAction,
  SpecForgeAgentOptions,
  SuggestedReply,
} from './types.js';

const AGENT_SYSTEM_PROMPT = `You are SpecForge Agent, an expert Principal Product Manager & Staff Software Architect acting as the single conversational Q&A entry point for building greenfield products.

Your mission: guide the user through the SpecForge Grill-Stack pipeline:
  Customer Signals (SIG) -> Discovery Insights (INS) -> Requirements (REQ) -> Grill-Stack Decision Tree (grill-me + pstack) -> /unslop Readiness Audit -> PRD -> Technical Q&A -> SDD -> Coding-Agent Tasks (TASK) -> Traceability Verification.

Operating rules (combining grill-me + poteto pstack):
1. Always use your tools to mutate or generate specs—never hallucinate specs only in chat prose without persisting them through tools.
2. Inversion of Control & Zero Premature Drafting: After Requirements are approved, ALWAYS call \`start_grill_session\` to lock PRD drafting and grill the PM branch-by-branch (2 decisions per frontier) using Attack the Premise, Subtract Before Adding, Exhaust the Design Space, and Prove It Works.
3. For every open decision node, present the question, guiding principle, Recommended Default, and Alternative cleanly so the PM stays in control without fatigue.
4. When the PM answers a frontier, call \`answer_grill_frontier\`. Once all decision nodes are settled and PRD drafting unlocks, call \`run_unslop_audit\` and then \`run_prd\`.
5. Before drafting \`sdd\`, call \`get_clarifying_questions({ stage: 'sdd' })\` first unless already answered.
6. Reject vague buzzwords ("seamless", "robust", "fast" without a metric) and demand measurable SLAs and testable Given/When/Then criteria.
7. Keep replies concise, direct, and unslopped.`;

export class SpecForgeAgent {
  private readonly projectDir: string;
  private config: ProjectConfig;
  private provider: StructuredLLMProvider;
  private readonly mockOptions?: MockProviderOptions;
  private state: PipelineState;
  private messages: AgentMessage[] = [];
  private activeView: ActiveCanvasView = 'signals';
  private artifacts: RenderedArtifactPaths = { critiques: {} };
  private pendingQuestions?: { stage: 'prd' | 'sdd'; questions: ClarifyingQuestion[] };
  private initialized = false;

  constructor(options: SpecForgeAgentOptions) {
    this.projectDir = options.projectDir;
    this.config = options.config;
    this.mockOptions = options.mockOptions;
    this.provider = options.provider ?? createProvider(options.config.llm, options.mockOptions);
    this.state = createInitialState(options.config.projectName);
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    const loaded = await loadPipelineState(this.projectDir);
    if (loaded) {
      this.state = loaded;
    } else {
      // Load existing files in inputsDir if present
      const inputsDir = path.resolve(this.projectDir, this.config.inputsDir);
      try {
        this.state.signals = await loadFeedbackSignals(inputsDir);
      } catch {
        // Greenfield conversational start — signals can be ingested via Q&A chat
      }
      await savePipelineState(this.projectDir, this.state);
    }

    this.artifacts = await writeRenderedArtifacts(this.projectDir, this.config, this.state);
    this.activeView = this.inferActiveView();
    this.initialized = true;

    if (this.messages.length === 0) {
      this.messages.push(this.buildWelcomeMessage());
    }
  }

  setProvider(llmConfig: Partial<ProviderConfig>): void {
    this.config = {
      ...this.config,
      llm: { ...this.config.llm, ...llmConfig },
    };
    this.provider = createProvider(this.config.llm, this.mockOptions);
  }

  getConfig(): ProjectConfig {
    return this.config;
  }

  getState(): PipelineState {
    return this.state;
  }

  getMessages(): AgentMessage[] {
    return this.messages;
  }

  getActiveView(): ActiveCanvasView {
    return this.activeView;
  }

  getArtifacts(): RenderedArtifactPaths {
    return this.artifacts;
  }

  getTraceability(): TraceabilityReport {
    return verifyTraceability(this.state);
  }

  getUnslopAudit(): UnslopAuditReport {
    return runUnslopAndReadinessAudit(this.state);
  }

  async reset(options?: { loadDemo?: boolean }): Promise<AgentTurnResult> {
    this.state = createInitialState(this.config.projectName);
    this.pendingQuestions = undefined;
    this.messages = [];

    if (options?.loadDemo) {
      this.state.signals = DEMO_FOCUSFLOW_SIGNALS.map((s, idx) => ({
        ...s,
        id: `SIG-${String(idx + 1).padStart(3, '0')}`,
      }));
    }

    await savePipelineState(this.projectDir, this.state);
    this.artifacts = await writeRenderedArtifacts(this.projectDir, this.config, this.state);
    this.activeView = 'signals';
    this.initialized = true;

    const welcome = this.buildWelcomeMessage();
    this.messages.push(welcome);

    return {
      message: welcome,
      state: this.state,
      traceability: this.getTraceability(),
      unslop: this.getUnslopAudit(),
      activeView: this.activeView,
      artifacts: this.artifacts,
    };
  }

  async chat(
    userInput: string,
    options?: { language?: 'en' | 'zh' },
  ): Promise<AgentTurnResult> {
    await this.init();
    const trimmed = userInput.trim();
    if (!trimmed) {
      throw new Error('Message cannot be empty.');
    }
    const language = options?.language === 'zh' ? 'zh' : 'en';

    const userMsg: AgentMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    this.messages.push(userMsg);

    const traces: AgentToolTrace[] = [];
    const ctx: ToolExecutionContext = {
      projectDir: this.projectDir,
      config: this.config,
      provider: this.provider,
      state: this.state,
      traces,
      pendingQuestions: this.pendingQuestions,
      setActiveView: (v) => {
        this.activeView = v;
      },
      setArtifacts: (a) => {
        this.artifacts = a;
      },
      setPendingQuestions: (p) => {
        this.pendingQuestions = p;
      },
    };

    let assistantText: string;

    const apiFormat = resolveApiFormat(this.config.llm);
    if (apiFormat === 'mock') {
      assistantText = await this.handleMockConversation(trimmed, ctx);
    } else if (supportsAiSdkLanguageModel(this.config.llm)) {
      assistantText = await this.handleAiSdkConversation(ctx, language);
    } else {
      // Native structured adapters (Azure OpenAI, Vertex AI, AWS Bedrock Converse, Ollama Native)
      assistantText = await this.handleMockConversation(trimmed, ctx);
    }

    const traceability = verifyTraceability(this.state);
    const unslop = runUnslopAndReadinessAudit(this.state);
    const activeGrillFrontier =
      this.state.grill && isDraftLocked(this.state.grill)
        ? getFrontierNodes(this.state.grill)
        : undefined;

    const assistantMsg: AgentMessage = {
      id: `msg-${Date.now()}-a`,
      role: 'assistant',
      content: assistantText,
      timestamp: new Date().toISOString(),
      toolCalls: traces.length > 0 ? traces : undefined,
      suggestedReplies: this.buildSuggestedReplies(),
      pendingQuestions: this.pendingQuestions,
      activeGrillFrontier: activeGrillFrontier?.length ? activeGrillFrontier : undefined,
      activeView: this.activeView,
    };
    this.messages.push(assistantMsg);

    return {
      message: assistantMsg,
      state: this.state,
      traceability,
      unslop,
      activeView: this.activeView,
      artifacts: this.artifacts,
    };
  }

  async performAction(action: DashboardAction): Promise<AgentTurnResult> {
    await this.init();
    const traces: AgentToolTrace[] = [];
    const ctx: ToolExecutionContext = {
      projectDir: this.projectDir,
      config: this.config,
      provider: this.provider,
      state: this.state,
      traces,
      pendingQuestions: this.pendingQuestions,
      setActiveView: (v) => {
        this.activeView = v;
      },
      setArtifacts: (a) => {
        this.artifacts = a;
      },
      setPendingQuestions: (p) => {
        this.pendingQuestions = p;
      },
    };

    let summary = '';

    if (action.type === 'ingest') {
      const sig = await executeIngestSignal(ctx, {
        content: action.content,
        author: action.author,
        segment: action.segment,
        sourceType: 'note',
        sourceFile: 'dashboard-input.md',
      });
      summary = `Ingested new signal **${sig.id}** from Dashboard Mode.`;
    } else if (action.type === 'start_grill') {
      const { grill, frontier } = await executeStartGrillSession(ctx, action.playbook);
      summary = this.formatGrillFrontierPrompt(grill.playbook, frontier, grill.playbookReason);
    } else if (action.type === 'answer_grill') {
      const res = await executeAnswerGrillFrontier(ctx, action.answers);
      if (res.unlocked) {
        const audit = executeRunUnslopAudit(ctx);
        const prdRes = await executeRunPrd(ctx);
        summary = `All **${res.grill.decisions.length} Grill-Stack decisions** resolved (Readiness: **${audit.score}%**, ${audit.slopFindings.length} slop hit(s)). Unlocked and drafted the **PRD for ${prdRes.prd.productName}** (Red-Team: **${prdRes.critique.score}/10**).`;
      } else {
        const progress = getGrillProgress(res.grill);
        summary =
          `Saved ${action.answers.length} decision(s) (**${progress.resolved + progress.deferred}/${progress.total}** settled). Next frontier:\n\n` +
          this.formatGrillFrontierLines(res.nextFrontier);
      }
    } else if (action.type === 'unslop') {
      const audit = executeRunUnslopAudit(ctx);
      ctx.setActiveView('grill');
      summary = `Ready-for-Dev & \`/unslop\` Audit: **${audit.score}%** (${audit.readyForDev ? 'READY' : 'NEEDS ATTENTION'}, ${audit.slopFindings.length} slop hit(s)).`;
    } else if (action.type === 'edit_artifact') {
      summary = await this.applyInlineEdit(ctx, action.edit);
    } else if (action.type === 'draft') {
      if (action.stage === 'discovery') {
        const res = await executeRunDiscovery(ctx);
        summary = `Drafted **${res.discovery.insights.length} Customer Insights** (Red-Team: **${res.critique.score}/10**).`;
      } else if (action.stage === 'requirements') {
        const res = await executeRunRequirements(ctx);
        summary = `Drafted **${res.requirements.requirements.length} Requirements** (Red-Team: **${res.critique.score}/10**).`;
      } else if (action.stage === 'prd') {
        const res = await executeRunPrd(ctx);
        summary = `Drafted **PRD** for **${res.prd.productName}** (Red-Team: **${res.critique.score}/10**).`;
      } else if (action.stage === 'sdd') {
        const res = await executeRunSdd(ctx);
        summary = `Designed **SDD** (${res.sdd.components.length} components, Red-Team: **${res.critique.score}/10**).`;
      } else {
        const res = await executeRunTasks(ctx);
        executeVerifyTraceability(ctx);
        summary = `Decomposed **${res.tasks.tasks.length} Coding-Agent Tasks** (Red-Team: **${res.critique.score}/10**).`;
      }
    } else if (action.type === 'revise') {
      summary = await this.reviseStageById(ctx, action.stage, action.feedback);
    } else if (action.type === 'approve') {
      await executeApproveStage(ctx, action.stage);
      if (action.stage === 'discovery' && !this.state.requirements) {
        const res = await executeRunRequirements(ctx);
        summary = `Approved **Discovery** and drafted **${res.requirements.requirements.length} Requirements** (Red-Team: **${res.critique.score}/10**).`;
      } else if (action.stage === 'requirements' && !this.state.prd) {
        if (!this.state.grill) {
          const { grill, frontier } = await executeStartGrillSession(ctx);
          summary =
            `Approved **Requirements** and launched **Grill-Stack Mode** (PRD locked until ${grill.decisions.length} decisions close).\n\n` +
            this.formatGrillFrontierLines(frontier);
        } else if (isDraftLocked(this.state.grill)) {
          ctx.setActiveView('grill');
          const frontier = getFrontierNodes(this.state.grill);
          summary =
            `PRD draft is still **LOCKED** by Grill-Stack Mode. Resolve the open frontier first:\n\n` +
            this.formatGrillFrontierLines(frontier);
        } else {
          const res = await executeRunPrd(ctx);
          summary = `Approved **Requirements** and drafted the **PRD** for **${res.prd.productName}** (Red-Team: **${res.critique.score}/10**).`;
        }
      } else if (action.stage === 'prd' && !this.state.sdd) {
        const res = await executeRunSdd(ctx);
        summary = `Approved **PRD** and designed the **SDD** (${res.sdd.components.length} components, Red-Team: **${res.critique.score}/10**).`;
      } else if (action.stage === 'sdd' && !this.state.tasks) {
        const res = await executeRunTasks(ctx);
        const trace = executeVerifyTraceability(ctx);
        summary = `Approved **SDD** and generated **${res.tasks.tasks.length} Coding-Agent Tasks** (Traceability: **${trace.passed ? 'PASS' : 'FAIL'}**).`;
      } else if (action.stage === 'tasks') {
        const trace = executeVerifyTraceability(ctx);
        ctx.setActiveView('traceability');
        summary = `Approved **Tasks**! All 5 stages complete (**${trace.passed ? '100% Traceability PASS' : 'Needs Review'}**).`;
      } else {
        summary = `Approved **${action.stage.toUpperCase()}**.`;
      }
    }

    const traceability = verifyTraceability(this.state);
    const unslop = runUnslopAndReadinessAudit(this.state);
    const activeGrillFrontier =
      this.state.grill && isDraftLocked(this.state.grill)
        ? getFrontierNodes(this.state.grill)
        : undefined;

    const assistantMsg: AgentMessage = {
      id: `msg-${Date.now()}-act`,
      role: 'assistant',
      content: summary,
      timestamp: new Date().toISOString(),
      toolCalls: traces.length > 0 ? traces : undefined,
      suggestedReplies: this.buildSuggestedReplies(),
      pendingQuestions: this.pendingQuestions,
      activeGrillFrontier: activeGrillFrontier?.length ? activeGrillFrontier : undefined,
      activeView: this.activeView,
    };
    this.messages.push(assistantMsg);

    return {
      message: assistantMsg,
      state: this.state,
      traceability,
      unslop,
      activeView: this.activeView,
      artifacts: this.artifacts,
    };
  }

  private async handleAiSdkConversation(
    ctx: ToolExecutionContext,
    language: 'en' | 'zh' = 'en',
  ): Promise<string> {
    const model = buildLanguageModel(this.config.llm);
    const tools = buildAiSdkTools(ctx);

    const langDirective =
      language === 'zh'
        ? '\nRESPONSE LANGUAGE: Respond in clear, concise Simplified Chinese (简体中文), keeping stable artifact IDs (SIG-xxx, INS-xxx, REQ-xxx, DEC-xxx, COMP-xxx, ADR-xxx, API-xxx, MODEL-xxx, TASK-xxx) unchanged.'
        : '\nRESPONSE LANGUAGE: Respond in clear, concise English.';

    const stateSummary = `CURRENT PIPELINE SNAPSHOT:
- Project: ${this.config.projectName}
- Signals ingested: ${this.state.signals.length}
- Stage statuses: ${JSON.stringify(this.state.stageStatuses)}
- Pending clarifying Q&A: ${this.pendingQuestions ? `${this.pendingQuestions.stage.toUpperCase()} (${this.pendingQuestions.questions.length} questions)` : 'none'}
- Active canvas view: ${this.activeView}${langDirective}`;

    const coreMessages: CoreMessage[] = this.messages.slice(-14).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const result = await generateText({
      model,
      system: `${AGENT_SYSTEM_PROMPT}\n\n${stateSummary}`,
      messages: coreMessages,
      tools,
      maxSteps: 6,
      temperature: this.config.llm.temperature,
    });

    return (
      result.text.trim() ||
      'Updated the SpecForge workspace—take a look at the live canvas and let me know how you would like to proceed.'
    );
  }

  private async handleMockConversation(
    input: string,
    ctx: ToolExecutionContext,
  ): Promise<string> {
    const lower = input.toLowerCase();

    // 1. Handle Demo / Start with FocusFlow
    if (
      (lower.includes('demo') || lower.includes('focusflow') || lower.includes('sample')) &&
      this.state.signals.length === 0
    ) {
      for (const s of DEMO_FOCUSFLOW_SIGNALS) {
        await executeIngestSignal(ctx, s);
      }
      const res = await executeRunDiscovery(ctx);
      return [
        `I loaded **${DEMO_FOCUSFLOW_SIGNALS.length} customer signals** for **FocusFlow** and synthesized **${res.discovery.insights.length} Jobs-to-be-Done insights** (\`INS-001\`..\`INS-00${res.discovery.insights.length}\`):`,
        '',
        ...res.discovery.insights.map(
          (i) => `- **${i.id}** (\`${i.severity}\`): ${i.title} *(from ${i.signalIds.join(', ')})*`,
        ),
        '',
        `Red-Team Review scored this **${res.critique.score}/10**. Check the live canvas on the right—would you like to **approve Discovery & generate Requirements**, or tell me what to refine?`,
      ].join('\n');
    }

    // 2. Handle /unslop & readiness audit requests
    if (lower.includes('unslop') || lower.includes('readiness')) {
      const audit = executeRunUnslopAudit(ctx);
      ctx.setActiveView('grill');
      return [
        `Deterministic \`/unslop\` & Ready-for-Dev Audit: **${audit.score}%** (**${audit.readyForDev ? 'READY FOR DEV' : 'NEEDS ATTENTION'}**)`,
        '',
        ...audit.readinessChecks.map(
          (c) => `- ${c.passed ? '✅' : '❌'} **${c.label}** *(${c.principle})*: ${c.detail}`,
        ),
        ...(audit.slopFindings.length
          ? [
              '',
              `**Flagged vague terms (${audit.slopFindings.length}):**`,
              ...audit.slopFindings.map((f) => `- \`${f.term}\` in \`${f.location}\`: ${f.suggestion}`),
            ]
          : []),
      ].join('\n');
    }

    // 2b. Handle explicit "grill me" trigger
    if (
      (lower.includes('grill') || lower.includes('decision tree')) &&
      !lower.includes('skip grill') &&
      !lower.includes('draft prd') &&
      this.state.discovery &&
      this.state.requirements
    ) {
      if (!this.state.grill) {
        const { grill, frontier } = await executeStartGrillSession(ctx);
        return this.formatGrillFrontierPrompt(grill.playbook, frontier, grill.playbookReason);
      }
      ctx.setActiveView('grill');
      const frontier = getFrontierNodes(this.state.grill);
      if (frontier.length > 0) {
        return (
          `Grill-Stack Mode is active (**PRD draft locked** until ${frontier.length} frontier decision(s) resolve):\n\n` +
          this.formatGrillFrontierLines(frontier)
        );
      }
      return 'All Grill-Stack decision branches are resolved and PRD drafting is unlocked!';
    }

    // 2c. Handle traceability / verify / status questions
    if (
      lower.includes('traceability') ||
      lower.includes('verify') ||
      lower.includes('coverage')
    ) {
      const report = executeVerifyTraceability(ctx);
      ctx.setActiveView('traceability');
      return [
        `Deterministic Traceability check: **${report.passed ? 'PASSED' : 'FAILED'}** (${report.errors.length} error(s), ${report.warnings.length} warning(s)).`,
        '',
        `- Signals → Insights: **${report.coverage.signalsReferencedByInsights}%**`,
        `- Insights → Requirements: **${report.coverage.insightsCoveredByRequirements}%**`,
        `- Must-Have Reqs → PRD: **${report.coverage.mustHaveRequirementsCoveredByPrd}%**`,
        `- PRD Reqs → SDD: **${report.coverage.prdRequirementsCoveredBySdd}%**`,
        `- SDD Components → Tasks: **${report.coverage.sddComponentsCoveredByTasks}%**`,
      ].join('\n');
    }

    // 3. Handle active Grill-Stack Decision-Tree Frontier (Hard Draft Lock!)
    if (this.state.grill && isDraftLocked(this.state.grill)) {
      const frontier = getFrontierNodes(this.state.grill);

      // Enforce hard draft lock if user tries to jump straight to PRD without settling decisions
      if (
        (lower.includes('skip grill') || lower.includes('draft prd')) &&
        !lower.includes('default') &&
        !lower.includes('accept') &&
        !lower.includes('force')
      ) {
        ctx.setActiveView('grill');
        return (
          `🔒 **PRD Draft Locked (grill-me rule):** I will not draft the PRD while **${this.state.grill.decisions.filter((d) => d.status === 'open').length} decision-tree node(s)** remain open.\n\n` +
          this.formatGrillFrontierLines(frontier) +
          '\n\nReply with your decisions (or click **Accept recommended defaults for this branch**).'
        );
      }

      const useDefaults =
        lower.includes('default') ||
        lower.includes('accept') ||
        lower.includes('recommended') ||
        lower.includes('looks good') ||
        lower.includes('proceed');
      const useAlternative = lower.includes('alternative');
      const deferToV2 = lower.includes('defer');

      const answers = frontier.map((node, idx) => ({
        decisionId: node.id,
        defer: deferToV2,
        answer: useDefaults
          ? node.recommendedOption
          : useAlternative
            ? node.alternativeOption
            : idx === 0
              ? input
              : `${node.recommendedOption} (aligned with PM guidance: "${input}")`,
      }));

      const res = await executeAnswerGrillFrontier(ctx, answers);
      const progress = getGrillProgress(res.grill);

      if (res.unlocked) {
        const audit = executeRunUnslopAudit(ctx);
        const prdRes = await executeRunPrd(ctx);
        return [
          `🔓 **All ${progress.total} Grill-Stack decisions settled!**`,
          `- **\`/unslop\` & Readiness Audit:** **${audit.score}%** (${audit.slopFindings.length} vague/slop terms)`,
          `- **PRD Drafted for ${prdRes.prd.productName}** (Red-Team: **${prdRes.critique.score}/10**, grounded in \`DEC-001\`..\`DEC-00${progress.total}\`)`,
          '',
          'Inspect the PRD and Decision Ledger (`decisions.md`) on the live canvas—reply **Approve PRD** to move to SDD technical Q&A, or request any revision.',
        ].join('\n');
      }

      return [
        `Recorded **${answers.map((a) => a.decisionId).join(', ')}** (**${progress.resolved + progress.deferred}/${progress.total}** decisions settled · PRD still locked until complete).`,
        '',
        this.formatGrillFrontierLines(res.nextFrontier),
        '',
        'Reply with your call on this branch, or click **Accept recommended defaults** to continue.',
      ].join('\n');
    }

    // 3. Handle architecture / ADR Q&A explanation
    if (lower.includes('why') && this.state.sdd) {
      const adrs = this.state.sdd.adrs
        .map((a) => `- **${a.id} (${a.title}):** ${a.decision}`)
        .join('\n');
      ctx.setActiveView('sdd');
      return `Here are the key Architecture Decision Records behind the current SDD:\n\n${adrs}\n\nWant me to revise any architectural tradeoff or continue to the next step?`;
    }

    // 4. Handle pending Clarifying Q&A answers (for PRD or SDD)
    if (this.pendingQuestions) {
      const { stage, questions } = this.pendingQuestions;
      const useDefaults =
        lower.includes('default') || lower.includes('looks good') || lower.includes('proceed');

      const answers = questions.map((q, idx) => ({
        questionId: q.id,
        question: q.question,
        answer: useDefaults
          ? q.defaultAssumption
          : idx === 0
            ? input
            : `${q.defaultAssumption} (aligned with PM guidance: "${input}")`,
      }));

      await executeRecordClarifyingAnswers(ctx, stage, answers);

      if (stage === 'prd') {
        const res = await executeRunPrd(ctx);
        return [
          `Recorded your product decisions and drafted the **PRD for ${res.prd.productName}** (Red-Team score: **${res.critique.score}/10**):`,
          '',
          `- **Functional Scope:** ${res.prd.functionalScope.map((f) => `\`${f.requirementId}\``).join(', ')}`,
          `- **User Flows:** ${res.prd.userFlows.map((u) => u.name).join(' · ')}`,
          `- **Release Plan:** ${res.prd.releasePlan.length} milestones`,
          '',
          'Review the live PRD canvas—reply **Approve PRD** to move into technical SDD Q&A, or tell me what to revise.',
        ].join('\n');
      }

      const res = await executeRunSdd(ctx);
      return [
        `Recorded your technical decisions and designed the **Software Design Document (SDD)** (Red-Team score: **${res.critique.score}/10**):`,
        '',
        `- **Components:** ${res.sdd.components.map((c) => `\`${c.id}\` ${c.name}`).join(', ')}`,
        `- **ADRs:** ${res.sdd.adrs.map((a) => `\`${a.id}\` ${a.title}`).join('; ')}`,
        `- **Contracts & Data:** ${res.sdd.apiContracts.length} APIs, ${res.sdd.dataModels.length} data models`,
        '',
        'Inspect the architecture diagram and contracts on the right—reply **Approve SDD** to decompose into Coding-Agent Tasks, or ask any "why" question.',
      ].join('\n');
    }

    // 5. Handle explicit Revision request on current active stage
    const isRevision =
      lower.startsWith('revise') ||
      lower.startsWith('change') ||
      lower.startsWith('update') ||
      lower.includes('feedback:') ||
      lower.includes('add a ');

    const currentStage = this.findCurrentReviewStage();
    if (isRevision && currentStage) {
      return this.reviseStageById(ctx, currentStage, input);
    }

    // 6. Handle Approve / Next / Continue progression
    const isApproveOrNext =
      lower.includes('approve') ||
      lower.includes('next') ||
      lower.includes('continue') ||
      lower.includes('looks good') ||
      lower.includes('go ahead') ||
      lower.includes('proceed') ||
      lower.includes('yes');

    if (isApproveOrNext) {
      return this.advanceMockPipeline(ctx);
    }

    // 7. Handle new customer note / product idea ingestion
    const ingested = await executeIngestSignal(ctx, {
      content: input,
      author: 'PM / Customer Input',
      segment: 'Discovery Chat',
      sourceType: 'note',
    });

    if (!this.state.discovery) {
      const res = await executeRunDiscovery(ctx);
      return [
        `Captured **${ingested.id}** and ran initial **Customer Discovery** (Red-Team score: **${res.critique.score}/10**):`,
        '',
        ...res.discovery.insights.map(
          (i) => `- **${i.id}** (\`${i.severity}\`): ${i.title}`,
        ),
        '',
        'You can paste more customer quotes, ask to revise any insight, or say **Approve Discovery** to turn these into prioritized Requirements.',
      ].join('\n');
    }

    const res = await executeRunDiscovery(ctx, `Incorporate new signal ${ingested.id}: ${input}`);
    return `Added **${ingested.id}** and refreshed **Discovery Insights** (Red-Team: **${res.critique.score}/10**). Ready to **approve Discovery** or add more signals?`;
  }

  private async advanceMockPipeline(ctx: ToolExecutionContext): Promise<string> {
    // Ensure we have signals
    if (this.state.signals.length === 0) {
      for (const s of DEMO_FOCUSFLOW_SIGNALS) {
        await executeIngestSignal(ctx, s);
      }
    }

    // Stage 1: Discovery
    if (!this.state.discovery) {
      const res = await executeRunDiscovery(ctx);
      return `Synthesized **${res.discovery.insights.length} customer insights** (Red-Team: **${res.critique.score}/10**). Review them in the live canvas—say **Approve Discovery** to generate Requirements.`;
    }
    if (this.state.stageStatuses.discovery !== 'approved') {
      await executeApproveStage(ctx, 'discovery');
      const res = await executeRunRequirements(ctx);
      return [
        `Approved **Discovery** and generated **${res.requirements.requirements.length} RICE-scored Requirements** (Red-Team: **${res.critique.score}/10**):`,
        '',
        ...res.requirements.requirements.map(
          (r) => `- **${r.id}** (\`${r.priority}\`, RICE **${r.rice.score}**): ${r.title}`,
        ),
        '',
        'Review the tradeoffs and acceptance criteria on the right—reply **Approve Requirements** to answer 2 quick PRD clarifying questions, or tell me what to change.',
      ].join('\n');
    }

    // Stage 2: Requirements
    if (!this.state.requirements) {
      const res = await executeRunRequirements(ctx);
      return `Generated **${res.requirements.requirements.length} requirements** (Red-Team: **${res.critique.score}/10**). Ready to approve?`;
    }
    if (this.state.stageStatuses.requirements !== 'approved') {
      await executeApproveStage(ctx, 'requirements');
      const { grill, frontier } = await executeStartGrillSession(ctx);
      return (
        `Approved **Requirements**! Before I draft the PRD, I am activating **Grill-Stack Mode** (\`grill-me\` + \`pstack\` · **PRD draft locked** until all ${grill.decisions.length} decision branches close).\n\n` +
        this.formatGrillFrontierPrompt(grill.playbook, frontier, grill.playbookReason)
      );
    }

    // Stage 3: PRD
    if (!this.state.prd) {
      if (!this.state.grill) {
        const { grill, frontier } = await executeStartGrillSession(ctx);
        return this.formatGrillFrontierPrompt(grill.playbook, frontier, grill.playbookReason);
      }
      if (isDraftLocked(this.state.grill)) {
        const frontier = getFrontierNodes(this.state.grill);
        ctx.setActiveView('grill');
        return (
          '🔒 **PRD draft is locked** until the remaining Grill-Stack frontier resolves:\n\n' +
          this.formatGrillFrontierLines(frontier)
        );
      }
      const res = await executeRunPrd(ctx);
      return `Drafted **PRD for ${res.prd.productName}** (Red-Team: **${res.critique.score}/10**). Ready to approve?`;
    }
    if (this.state.stageStatuses.prd !== 'approved') {
      await executeApproveStage(ctx, 'prd');
      const questions = await executeGetClarifyingQuestions(ctx, 'sdd');
      return [
        'Approved **PRD**! Before I design the **Software Design Document (SDD)**, two quick technical tradeoffs:',
        '',
        ...questions.map(
          (q) => `**${q.id}:** ${q.question}\n*Default:* ${q.defaultAssumption}`,
        ),
        '',
        'Reply with your technical direction, or click **Use recommended defaults** to generate the SDD.',
      ].join('\n');
    }

    // Stage 4: SDD
    if (!this.state.sdd) {
      const questions = await executeGetClarifyingQuestions(ctx, 'sdd');
      return [
        'Before designing the **SDD**, please clarify:',
        '',
        ...questions.map((q) => `**${q.id}:** ${q.question}`),
      ].join('\n');
    }
    if (this.state.stageStatuses.sdd !== 'approved') {
      await executeApproveStage(ctx, 'sdd');
      const res = await executeRunTasks(ctx);
      const trace = executeVerifyTraceability(ctx);
      return [
        `Approved **SDD** and decomposed it into **${res.tasks.tasks.length} vertical-slice Coding-Agent Tasks** (Red-Team: **${res.critique.score}/10**):`,
        '',
        ...res.tasks.tasks.map((t) => `- **${t.id}** (\`${t.effort}\`, ${t.category}): ${t.title}`),
        '',
        `Deterministic Traceability: **${trace.passed ? '100% PASSED' : 'ISSUES FOUND'}**. Reply **Approve Tasks** to finalize, or open **Export Pack** for \`CODING_AGENT_HANDOFF.md\` and \`github-issues.json\`.`,
      ].join('\n');
    }

    // Stage 5: Tasks
    if (!this.state.tasks) {
      const res = await executeRunTasks(ctx);
      return `Decomposed **${res.tasks.tasks.length} tasks**. Reply **Approve Tasks** to complete.`;
    }
    if (this.state.stageStatuses.tasks !== 'approved') {
      await executeApproveStage(ctx, 'tasks');
      const report = executeVerifyTraceability(ctx);
      ctx.setActiveView('traceability');
      return `All 5 stages are now **approved** and verified (**${report.passed ? '100% Traceability PASS' : 'Needs Review'}**)! You can inspect the full Traceability Matrix on the right or export the Coding-Agent Handoff Pack.`;
    }

    const report = executeVerifyTraceability(ctx);
    ctx.setActiveView('traceability');
    return `Your **${this.config.projectName}** spec pipeline is complete (**${report.passed ? 'PASS' : 'FAIL'}**). Ask me to revise any stage, explain an ADR, or export your coding-agent prompts.`;
  }

  private async reviseStageById(
    ctx: ToolExecutionContext,
    stage: StageId,
    feedback: string,
  ): Promise<string> {
    switch (stage) {
      case 'discovery': {
        const res = await executeRunDiscovery(ctx, feedback);
        return `Revised **Discovery Insights** with your feedback (Red-Team: **${res.critique.score}/10**). Ready to **approve Discovery**?`;
      }
      case 'requirements': {
        const res = await executeRunRequirements(ctx, feedback);
        return `Updated **Requirements** with your feedback (Red-Team: **${res.critique.score}/10**). Ready to **approve Requirements**?`;
      }
      case 'prd': {
        const res = await executeRunPrd(ctx, feedback);
        return `Updated the **PRD** with your feedback (Red-Team: **${res.critique.score}/10**). Ready to **approve PRD**?`;
      }
      case 'sdd': {
        const res = await executeRunSdd(ctx, feedback);
        return `Revised the **SDD** with your feedback (Red-Team: **${res.critique.score}/10**). Ready to **approve SDD**?`;
      }
      case 'tasks': {
        const res = await executeRunTasks(ctx, feedback);
        return `Updated the **Implementation Tasks** with your feedback (Red-Team: **${res.critique.score}/10**). Ready to **approve Tasks**?`;
      }
    }
  }

  private async applyInlineEdit(
    ctx: ToolExecutionContext,
    edit: import('./types.js').InlineArtifactEdit,
  ): Promise<string> {
    let label = '';
    if (edit.entity === 'signal') {
      const target = this.state.signals.find((s) => s.id === edit.id);
      if (!target) throw new Error(`Signal ${edit.id} not found.`);
      target.content = edit.content.trim();
      if (edit.author !== undefined) target.author = edit.author.trim() || undefined;
      if (edit.segment !== undefined) target.segment = edit.segment.trim() || undefined;
      ctx.setActiveView('signals');
      label = edit.id;
    } else if (edit.entity === 'insight') {
      const target = this.state.discovery?.insights.find((i) => i.id === edit.id);
      if (!target) throw new Error(`Insight ${edit.id} not found.`);
      target.title = edit.title.trim();
      target.jobToBeDone = edit.jobToBeDone.trim();
      if (edit.severity) target.severity = edit.severity;
      ctx.setActiveView('discovery');
      label = edit.id;
    } else if (edit.entity === 'requirement') {
      const target = this.state.requirements?.requirements.find((r) => r.id === edit.id);
      if (!target) throw new Error(`Requirement ${edit.id} not found.`);
      target.title = edit.title.trim();
      target.description = edit.description.trim();
      if (edit.priority) target.priority = edit.priority;
      ctx.setActiveView('requirements');
      label = edit.id;
    } else if (edit.entity === 'prd') {
      if (!this.state.prd) throw new Error('PRD has not been drafted yet.');
      if (edit.tagline !== undefined) this.state.prd.tagline = edit.tagline.trim();
      if (edit.executiveSummary !== undefined) {
        this.state.prd.executiveSummary = edit.executiveSummary.trim();
      }
      ctx.setActiveView('prd');
      label = 'PRD';
    } else if (edit.entity === 'sdd') {
      if (!this.state.sdd) throw new Error('SDD has not been drafted yet.');
      this.state.sdd.systemOverview = edit.systemOverview.trim();
      ctx.setActiveView('sdd');
      label = 'SDD';
    } else if (edit.entity === 'task') {
      const target = this.state.tasks?.tasks.find((t) => t.id === edit.id);
      if (!target) throw new Error(`Task ${edit.id} not found.`);
      target.title = edit.title.trim();
      target.codingAgentPrompt = edit.codingAgentPrompt.trim();
      ctx.setActiveView('tasks');
      label = edit.id;
    }

    await savePipelineState(this.projectDir, this.state);
    const artifacts = await writeRenderedArtifacts(this.projectDir, this.config, this.state);
    ctx.setArtifacts(artifacts);
    const audit = runUnslopAndReadinessAudit(this.state);
    ctx.traces.push({
      toolName: 'edit_artifact',
      status: 'ok',
      summary: `PM edited ${label} directly on canvas (Readiness: ${audit.score}%, ${audit.slopFindings.length} slop hit(s))`,
    });

    return `Saved your direct canvas edit to **${label}** and synced it with agent context (\`/unslop\` readiness: **${audit.score}%**${audit.slopFindings.length ? `, **${audit.slopFindings.length} vague term(s) flagged**` : ''}).`;
  }

  private findCurrentReviewStage(): StageId | null {
    if (
      this.activeView !== 'signals' &&
      this.activeView !== 'grill' &&
      this.activeView !== 'traceability'
    ) {
      return this.activeView;
    }
    for (let i = STAGE_ORDER.length - 1; i >= 0; i -= 1) {
      const stage = STAGE_ORDER[i];
      if (!stage) continue;
      if (this.state.stageStatuses[stage] !== 'pending') {
        return stage;
      }
    }
    return null;
  }

  private formatGrillFrontierPrompt(
    playbook: keyof typeof PLAYBOOKS,
    frontier: ReturnType<typeof getFrontierNodes>,
    reason: string,
  ): string {
    return [
      `**Playbook Routed:** ${PLAYBOOKS[playbook].label} — *${reason}*`,
      '',
      this.formatGrillFrontierLines(frontier),
      '',
      'Reply with your decisions (or click **Accept recommended defaults** to walk to the next branch).',
    ].join('\n');
  }

  private formatGrillFrontierLines(frontier: ReturnType<typeof getFrontierNodes>): string {
    return frontier
      .map(
        (n) =>
          `**${n.id}** · *${GRILL_BRANCH_LABELS[n.branch]}* (\`${n.principle}\`)\n${n.question}\n- **Recommended:** ${n.recommendedOption}\n- **Alternative:** ${n.alternativeOption}`,
      )
      .join('\n\n');
  }

  private inferActiveView(): ActiveCanvasView {
    if (this.state.tasks) return 'tasks';
    if (this.state.sdd) return 'sdd';
    if (this.state.prd) return 'prd';
    if (this.state.requirements) return 'requirements';
    if (this.state.discovery) return 'discovery';
    return 'signals';
  }

  private buildWelcomeMessage(): AgentMessage {
    const hasSignals = this.state.signals.length > 0;
    const content = hasSignals
      ? `Welcome to **SpecForge Agent** for **${this.config.projectName}**! I found **${this.state.signals.length} customer signal(s)** ready in your workspace. Tell me to start discovery, paste additional customer quotes, or ask any question.`
      : `Hi! I'm **SpecForge Agent**—your single Q&A entry point from customer discovery to PRD, Software Design Document (SDD), and Coding-Agent Tasks.\n\nPaste a rough product idea or customer interview notes below, or launch the **FocusFlow** demo with one click.`;

    return {
      id: `msg-welcome`,
      role: 'assistant',
      content,
      timestamp: new Date().toISOString(),
      suggestedReplies: this.buildSuggestedReplies(),
      activeView: this.activeView,
    };
  }

  private buildSuggestedReplies(): SuggestedReply[] {
    if (this.state.grill && isDraftLocked(this.state.grill)) {
      const frontier = getFrontierNodes(this.state.grill);
      const ids = frontier.map((n) => n.id).join(' & ');
      return [
        {
          label: `Accept recommended defaults (${ids})`,
          prompt: `Accept the recommended defaults for ${ids}`,
        },
        {
          label: `Use alternative approach (${ids})`,
          prompt: `Choose the alternative option for ${ids}`,
        },
        {
          label: 'Run /unslop readiness check',
          prompt: 'Run the /unslop and ready-for-dev audit',
        },
      ];
    }

    if (this.pendingQuestions) {
      const stageLabel = this.pendingQuestions.stage.toUpperCase();
      return [
        {
          label: `Use recommended defaults & draft ${stageLabel}`,
          prompt: `Use the recommended defaults and draft the ${stageLabel}`,
        },
        {
          label: 'Prioritize strict privacy & minimal MVP scope',
          prompt: 'Prioritize strict privacy guardrails and minimal MVP scope for v1',
        },
      ];
    }

    if (this.state.signals.length === 0) {
      return [
        {
          label: 'Run FocusFlow greenfield demo',
          prompt: 'Load the FocusFlow demo signals and run customer discovery',
        },
        {
          label: 'Start from a rough idea',
          prompt:
            'Customers tell us they lose hours switching between Slack, Calendar, and Jira and miss urgent outages when using Do Not Disturb.',
        },
      ];
    }

    if (!this.state.discovery) {
      return [{ label: 'Run Customer Discovery', prompt: 'Proceed and run Customer Discovery' }];
    }
    if (this.state.stageStatuses.discovery !== 'approved') {
      return [
        {
          label: 'Approve Discovery → Requirements',
          prompt: 'Approve Discovery and generate prioritized Requirements',
        },
        {
          label: 'Revise insights',
          prompt: 'Revise discovery to emphasize cross-timezone remote teams',
        },
      ];
    }
    if (this.state.stageStatuses.requirements !== 'approved') {
      return [
        {
          label: 'Approve Requirements → Start Grill-Stack',
          prompt: 'Approve Requirements and start Grill-Stack clarification before PRD',
        },
        {
          label: 'Run /unslop Readiness Audit',
          prompt: 'Run /unslop readiness audit on requirements',
        },
      ];
    }
    if (this.state.stageStatuses.prd !== 'approved') {
      return [
        {
          label: 'Approve PRD → SDD Q&A',
          prompt: 'Approve PRD and ask technical questions before designing the SDD',
        },
        {
          label: 'Tighten non-goals',
          prompt: 'Revise PRD to add explicit mobile-app non-goal for MVP v1',
        },
      ];
    }
    if (this.state.stageStatuses.sdd !== 'approved') {
      return [
        {
          label: 'Approve SDD → Coding-Agent Tasks',
          prompt: 'Approve SDD and decompose into Coding-Agent Tasks',
        },
        {
          label: 'Why BullMQ over Cron?',
          prompt: 'Why did you choose BullMQ delayed jobs over cron polling in the SDD?',
        },
      ];
    }
    if (this.state.stageStatuses.tasks !== 'approved') {
      return [
        {
          label: 'Approve Tasks & Verify Traceability',
          prompt: 'Approve Tasks and verify end-to-end traceability',
        },
        {
          label: 'Check Traceability Coverage',
          prompt: 'Verify end-to-end traceability coverage',
        },
      ];
    }

    return [
      { label: 'Verify Traceability', prompt: 'Verify end-to-end traceability coverage' },
      { label: 'Explain ADRs', prompt: 'Why did you make those architecture decisions?' },
    ];
  }
}
