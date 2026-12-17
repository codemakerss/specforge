import path from 'node:path';
import pc from 'picocolors';
import type { ProviderName } from '@specforge/core';
import { startWebServer } from '@specforge/web';

export interface UiCommandOptions {
  dir?: string;
  port?: number;
  provider?: ProviderName;
  model?: string;
  demo?: boolean;
}

export async function runUiCommand(options: UiCommandOptions): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const running = await startWebServer({
    projectDir,
    port: options.port ?? 4173,
    provider: options.provider,
    model: options.model,
    loadDemo: options.demo,
  });

  console.log(pc.bold(pc.cyan(`\n✦ SpecForge Agent Studio running at ${pc.underline(running.url)}`)));
  console.log(pc.dim(`  Workspace: ${projectDir}`));
  console.log(
    pc.dim(
      `  Provider:  ${running.agent.getConfig().llm.provider} / ${running.agent.getConfig().llm.model}`,
    ),
  );
  console.log(pc.dim('\nOpen the URL in your browser. Press Ctrl+C to stop.\n'));
}
