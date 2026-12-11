import { input, select } from '@inquirer/prompts';
import pc from 'picocolors';
import type {
  ClarifyingAnswer,
  ClarifyingQuestion,
  GateDecision,
  GateHandler,
  PipelineEvent,
  StageReviewContext,
  TraceabilityReport,
} from '@specforge/core';

export function printEvent(event: PipelineEvent): void {
  switch (event.type) {
    case 'signals-loaded':
      console.log(pc.cyan(`📥 Loaded ${event.count} customer feedback signal(s).`));
      break;
    case 'stage-start':
      console.log(
        `\n${pc.bold(pc.blue(`▶ Stage: ${event.stage.toUpperCase()}`))} ${pc.dim(`(revision #${event.revision})`)}`,
      );
      break;
    case 'stage-drafted':
      console.log(
        pc.green(`  ✓ Drafted ${event.stage}`) +
          (event.artifactPath ? pc.dim(` -> ${event.artifactPath}`) : ''),
      );
      break;
    case 'critique-complete': {
      const blockers = event.report.findings.filter((f) => f.severity === 'blocker').length;
      const warnings = event.report.findings.filter((f) => f.severity === 'warning').length;
      const color = blockers > 0 ? pc.red : warnings > 0 ? pc.yellow : pc.green;
      console.log(
        color(
          `  🛡 Red-Team Critique: ${event.report.overallScore}/10 (${blockers} blocker(s), ${warnings} warning(s))`,
        ),
      );
      break;
    }
    case 'auto-revising':
      console.log(
        pc.yellow(
          `  ↻ Auto-revising ${event.stage} to resolve ${event.blockerCount} Red-Team blocker(s)...`,
        ),
      );
      break;
    case 'stage-approved':
      console.log(pc.green(`  ✅ Stage ${event.stage.toUpperCase()} approved.`));
      break;
    case 'stage-paused':
      console.log(
        pc.yellow(
          `  ⏸ Pipeline paused at ${event.stage.toUpperCase()}. Run "specforge resume" whenever you're ready.`,
        ),
      );
      break;
    case 'pipeline-complete':
      console.log(`\n${pc.bold(pc.green('🎉 SpecForge pipeline complete!'))}`);
      printTraceabilitySummary(event.traceability);
      break;
  }
}

export function printTraceabilitySummary(report: TraceabilityReport): void {
  const badge = report.passed
    ? pc.bgGreen(pc.black(' PASS '))
    : pc.bgRed(pc.white(' FAIL '));

  console.log(`\n${badge} ${pc.bold('Deterministic Traceability Report')}`);
  console.log(
    `  • Signals -> Insights:      ${pc.bold(`${report.coverage.signalsReferencedByInsights}%`)}`,
  );
  console.log(
    `  • Insights -> Requirements: ${pc.bold(`${report.coverage.insightsCoveredByRequirements}%`)}`,
  );
  console.log(
    `  • Must-Have Reqs -> PRD:    ${pc.bold(`${report.coverage.mustHaveRequirementsCoveredByPrd}%`)}`,
  );
  console.log(
    `  • PRD Reqs -> SDD:          ${pc.bold(`${report.coverage.prdRequirementsCoveredBySdd}%`)}`,
  );
  console.log(
    `  • SDD Components -> Tasks:  ${pc.bold(`${report.coverage.sddComponentsCoveredByTasks}%`)}`,
  );

  if (report.errors.length > 0) {
    console.log(pc.red(`\n  Errors (${report.errors.length}):`));
    for (const err of report.errors) {
      console.log(pc.red(`    ✗ [${err.code}] (${err.stage}/${err.sourceId}) ${err.message}`));
    }
  }
  if (report.warnings.length > 0) {
    console.log(pc.yellow(`\n  Warnings (${report.warnings.length}):`));
    for (const warn of report.warnings) {
      console.log(pc.yellow(`    ! [${warn.code}] (${warn.stage}/${warn.sourceId}) ${warn.message}`));
    }
  }
}

export function createTerminalGateHandler(): GateHandler {
  return {
    onEvent: printEvent,

    async askClarifyingQuestions(
      stage: 'prd' | 'sdd',
      questions: ClarifyingQuestion[],
    ): Promise<ClarifyingAnswer[]> {
      console.log(
        `\n${pc.bold(pc.magenta(`💬 Clarifying Questions before ${stage.toUpperCase()}`))} ${pc.dim('(Press Enter to accept default)')}`,
      );

      const answers: ClarifyingAnswer[] = [];
      for (const q of questions) {
        console.log(`\n${pc.bold(q.id)}: ${q.question}`);
        console.log(pc.dim(`   Why it matters: ${q.rationale}`));
        const answer = await input({
          message: 'Your decision:',
          default: q.defaultAssumption,
        });
        answers.push({
          questionId: q.id,
          question: q.question,
          answer: answer.trim() || q.defaultAssumption,
        });
      }
      return answers;
    },

    async reviewStage(context: StageReviewContext): Promise<GateDecision> {
      console.log(`\n${pc.bold(pc.cyan(`🔎 HITL Gate — Review ${context.stage.toUpperCase()}`))}`);
      console.log(`  ${context.summary}`);
      if (context.artifactPath) {
        console.log(`  ${pc.dim('Inspect full spec:')} ${pc.underline(context.artifactPath)}`);
      }

      if (context.critique && context.critique.findings.length > 0) {
        console.log(`  ${pc.bold('Red-Team Notes:')}`);
        for (const f of context.critique.findings.slice(0, 5)) {
          const tag =
            f.severity === 'blocker'
              ? pc.red(`[${f.severity.toUpperCase()}]`)
              : f.severity === 'warning'
                ? pc.yellow(`[${f.severity.toUpperCase()}]`)
                : pc.dim(`[${f.severity.toUpperCase()}]`);
          console.log(`    ${tag} (${f.persona}) ${f.issue}`);
        }
      }

      const choice = await select<'approve' | 'revise' | 'pause'>({
        message: `How would you like to proceed with ${context.stage.toUpperCase()}?`,
        choices: [
          {
            name: 'Approve & continue to next stage',
            value: 'approve',
          },
          {
            name: 'Request revision with PM feedback',
            value: 'revise',
          },
          {
            name: 'Pause here (save state & resume later)',
            value: 'pause',
          },
        ],
      });

      if (choice === 'revise') {
        const feedback = await input({
          message: 'Enter your revision feedback for the agent:',
          validate: (val) => (val.trim().length > 0 ? true : 'Please provide revision feedback.'),
        });
        return { action: 'revise', feedback: feedback.trim() };
      }

      return { action: choice };
    },
  };
}
