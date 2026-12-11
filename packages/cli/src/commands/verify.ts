import path from 'node:path';
import pc from 'picocolors';
import { loadPipelineState, verifyTraceability } from '@specforge/core';
import { printTraceabilitySummary } from '../ui/terminal-gate.js';

export async function runVerifyCommand(options: { dir?: string; json?: boolean }): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const state = await loadPipelineState(projectDir);

  if (!state) {
    console.error(pc.red(`No SpecForge state found in ${projectDir}. Run "specforge run" first.`));
    process.exitCode = 1;
    return;
  }

  const report = verifyTraceability(state);

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printTraceabilitySummary(report);
  }

  if (!report.passed) {
    process.exitCode = 1;
  }
}
