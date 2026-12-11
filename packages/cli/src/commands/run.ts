import path from 'node:path';
import pc from 'picocolors';
import {
  createAutoApproveGateHandler,
  createProvider,
  loadProjectConfig,
  runPipeline,
  type ProviderName,
  type StageId,
} from '@specforge/core';
import { createTerminalGateHandler, printEvent } from '../ui/terminal-gate.js';

export interface RunCommandOptions {
  dir?: string;
  resume?: boolean;
  from?: StageId;
  to?: StageId;
  auto?: boolean;
  critique?: boolean;
  provider?: ProviderName;
  model?: string;
}

export async function runPipelineCommand(options: RunCommandOptions): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const baseConfig = await loadProjectConfig(projectDir);

  const config = {
    ...baseConfig,
    llm: {
      ...baseConfig.llm,
      provider: options.provider ?? baseConfig.llm.provider,
      model: options.model ?? baseConfig.llm.model,
    },
    critique: {
      ...baseConfig.critique,
      enabled: options.critique === false ? false : baseConfig.critique.enabled,
    },
  };

  console.log(
    pc.bold(pc.cyan(`\n🔨 SpecForge — ${config.projectName}`)) +
      pc.dim(` (${config.llm.provider}/${config.llm.model})`),
  );

  const provider = createProvider(config.llm);
  const gateHandler = options.auto
    ? createAutoApproveGateHandler(printEvent)
    : createTerminalGateHandler();

  const result = await runPipeline({
    projectDir,
    config,
    provider,
    gateHandler,
    resume: options.resume,
    fromStage: options.from,
    toStage: options.to,
  });

  if (result.status === 'completed' && !result.traceability.passed) {
    process.exitCode = 1;
  }
}
