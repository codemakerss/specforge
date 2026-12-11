import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pc from 'picocolors';
import {
  ProjectConfigSchema,
  saveProjectConfig,
  type ProviderName,
} from '@specforge/core';

export interface InitCommandOptions {
  dir?: string;
  name?: string;
  provider?: ProviderName;
  model?: string;
}

const STARTER_NOTES = `# Customer Discovery Notes

## Interview 1 — Founding Engineer (Segment: Seed Startup)
Author: Alex Rivera
Segment: Early-Stage Engineering Team
"We waste hours every week turning scattered customer calls and Slack threads into clear specs. Half the time engineering builds something slightly different from what customers asked for."

## Support Ticket #42 — Product Lead (Segment: Series A SaaS)
Author: Samira Patel
Segment: Growth Product Team
"When requirements change mid-sprint, nobody knows which API contracts or database tables in our design doc are affected. We need clear traceability from customer pain to system design."
`;

export async function runInitCommand(options: InitCommandOptions): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const projectName = options.name ?? path.basename(projectDir);
  const provider = options.provider ?? 'google';
  const defaultModel =
    options.model ??
    (provider === 'google'
      ? 'gemini-2.5-pro'
      : provider === 'openai'
        ? 'gpt-4o'
        : provider === 'anthropic'
          ? 'claude-3-7-sonnet-latest'
          : provider === 'mock'
            ? 'specforge-demo-v1'
            : 'llama3.1');

  const config = ProjectConfigSchema.parse({
    projectName,
    description: `Greenfield product specification for ${projectName}`,
    inputsDir: 'inputs',
    outputDir: 'specs',
    llm: {
      provider,
      model: defaultModel,
      temperature: 0.2,
    },
    critique: {
      enabled: true,
      maxAutoRevisions: 1,
    },
    targetStackHint: 'TypeScript + PostgreSQL + modern web frontend',
  });

  const configPath = await saveProjectConfig(projectDir, config);
  const inputsDir = path.join(projectDir, 'inputs');
  await mkdir(inputsDir, { recursive: true });
  const samplePath = path.join(inputsDir, 'customer-notes.md');
  await writeFile(samplePath, STARTER_NOTES, 'utf-8');

  console.log(pc.green(`✅ Initialized SpecForge project "${projectName}" at ${projectDir}`));
  console.log(`  • Config: ${pc.dim(configPath)}`);
  console.log(`  • Inputs: ${pc.dim(samplePath)}`);
  console.log(
    `\nNext steps:\n  1. Drop your customer interviews, tickets, or notes (.md, .txt, .csv, .json) into ${pc.bold('inputs/')}\n  2. Run ${pc.cyan('specforge run')} (or ${pc.cyan('specforge run --provider mock --auto')} to test without an API key)`,
  );
}
