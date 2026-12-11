import path from 'node:path';
import pc from 'picocolors';
import {
  STAGE_ORDER,
  loadPipelineState,
  loadProjectConfig,
  verifyTraceability,
} from '@specforge/core';
import { printTraceabilitySummary } from '../ui/terminal-gate.js';

export async function runStatusCommand(options: { dir?: string }): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const config = await loadProjectConfig(projectDir);
  const state = await loadPipelineState(projectDir);

  console.log(pc.bold(pc.cyan(`\n📊 SpecForge Status — ${config.projectName}`)));
  console.log(pc.dim(`   Provider: ${config.llm.provider} / ${config.llm.model}`));
  console.log(pc.dim(`   Outputs:  ${path.resolve(projectDir, config.outputDir)}\n`));

  if (!state) {
    console.log(pc.yellow('No pipeline state found yet. Run "specforge run" to start.'));
    return;
  }

  for (const stage of STAGE_ORDER) {
    const status = state.stageStatuses[stage];
    const icon =
      status === 'approved'
        ? pc.green('✓ approved')
        : status === 'paused'
          ? pc.yellow('⏸ paused')
          : status === 'in-progress'
            ? pc.blue('▶ in-progress')
            : pc.dim('○ pending');
    console.log(`  ${stage.padEnd(14)} ${icon}`);
  }

  const report = verifyTraceability(state);
  printTraceabilitySummary(report);
}
