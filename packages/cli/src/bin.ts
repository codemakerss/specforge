#!/usr/bin/env node
import { Command } from 'commander';
import pc from 'picocolors';
import {
  ProviderNameSchema,
  StageIdSchema,
  type ProviderName,
  type StageId,
} from '@specforge/core';
import { runInitCommand } from './commands/init.js';
import { runDemoCommand } from './commands/demo.js';
import { runPipelineCommand } from './commands/run.js';
import { runStatusCommand } from './commands/status.js';
import { runVerifyCommand } from './commands/verify.js';
import { runExportCommand } from './commands/export.js';
import { runChatCommand } from './commands/chat.js';
import { runUiCommand } from './commands/ui.js';

function parseStage(value: string): StageId {
  return StageIdSchema.parse(value);
}

function parseProvider(value: string): ProviderName {
  return ProviderNameSchema.parse(value);
}

const program = new Command();

program
  .name('specforge')
  .description(
    'Agentic PM-to-Engineering studio & CLI: Single Q&A Agent -> Insights -> Requirements -> PRD -> SDD -> Coding-Agent Tasks',
  )
  .version('0.4.0');

program
  .command('ui')
  .description('Launch the Google Material Design 3 SpecForge Agent Studio (Q&A Chat + Live Spec Canvas) in your browser')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('--port <port>', 'Local port', (v) => Number(v), 4173)
  .option('-p, --provider <provider>', 'Override LLM provider (google|openai|anthropic|openai-compatible|mock)', parseProvider)
  .option('-m, --model <model>', 'Override LLM model')
  .option('--demo', 'Preload FocusFlow demo signals', false)
  .action(async (opts: { dir?: string; port?: number; provider?: ProviderName; model?: string; demo?: boolean }) => {
    await runUiCommand(opts);
  });

program
  .command('chat')
  .description('Start an interactive Q&A session with the single SpecForge Agent in your terminal')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('-p, --provider <provider>', 'Override LLM provider (google|openai|anthropic|openai-compatible|mock)', parseProvider)
  .option('-m, --model <model>', 'Override LLM model')
  .option('--demo', 'Preload FocusFlow demo signals', false)
  .action(async (opts: { dir?: string; provider?: ProviderName; model?: string; demo?: boolean }) => {
    await runChatCommand(opts);
  });

program
  .command('init')
  .description('Initialize a new SpecForge project with starter config and input notes')
  .argument('[dir]', 'Target directory', '.')
  .option('-n, --name <name>', 'Project name')
  .option('-p, --provider <provider>', 'LLM provider (google|openai|anthropic|openai-compatible|mock)', parseProvider)
  .option('-m, --model <model>', 'Model identifier')
  .action(async (dir: string, opts: { name?: string; provider?: ProviderName; model?: string }) => {
    await runInitCommand({ dir, ...opts });
  });

program
  .command('demo')
  .description('Run a complete zero-API-key demo on the bundled FocusFlow greenfield project')
  .option('-d, --dir <dir>', 'Output directory for demo workspace', 'focusflow-demo')
  .option('-a, --auto', 'Auto-approve all HITL gates (non-interactive)', false)
  .action(async (opts: { dir?: string; auto?: boolean }) => {
    await runDemoCommand(opts);
  });

program
  .command('run')
  .description('Run the SpecForge pipeline from customer signals to SDD and coding-agent tasks')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('--from <stage>', 'Start (or re-run) from stage (discovery|requirements|prd|sdd|tasks)', parseStage)
  .option('--to <stage>', 'Stop after stage (discovery|requirements|prd|sdd|tasks)', parseStage)
  .option('-a, --auto', 'Auto-approve HITL gates and use default Q&A assumptions', false)
  .option('--no-critique', 'Skip Red-Team Critique loop')
  .option('-p, --provider <provider>', 'Override LLM provider', parseProvider)
  .option('-m, --model <model>', 'Override LLM model')
  .action(async (opts) => {
    await runPipelineCommand({ ...opts, resume: false });
  });

program
  .command('resume')
  .description('Resume a paused or partially completed SpecForge pipeline')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('--to <stage>', 'Stop after stage', parseStage)
  .option('-a, --auto', 'Auto-approve remaining HITL gates', false)
  .option('--no-critique', 'Skip Red-Team Critique loop')
  .option('-p, --provider <provider>', 'Override LLM provider', parseProvider)
  .option('-m, --model <model>', 'Override LLM model')
  .action(async (opts) => {
    await runPipelineCommand({ ...opts, resume: true });
  });

program
  .command('status')
  .description('Show pipeline stage statuses and traceability coverage')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .action(async (opts: { dir?: string }) => {
    await runStatusCommand(opts);
  });

program
  .command('verify')
  .description('Run deterministic end-to-end traceability verification (exits non-zero on broken links or gaps)')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('--json', 'Output verification report as JSON', false)
  .action(async (opts: { dir?: string; json?: boolean }) => {
    await runVerifyCommand(opts);
  });

program
  .command('export')
  .description('Re-render Markdown specs, GitHub Issues JSON, and optional Coding-Agent Handoff Pack')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('--coding-agent-pack', 'Generate consolidated CODING_AGENT_HANDOFF.md prompt pack', false)
  .action(async (opts: { dir?: string; codingAgentPack?: boolean }) => {
    await runExportCommand(opts);
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(pc.red(`\nError: ${error instanceof Error ? error.message : String(error)}`));
  process.exit(1);
});
