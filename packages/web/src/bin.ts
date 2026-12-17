#!/usr/bin/env node
import path from 'node:path';
import { ProviderNameSchema, type ProviderName } from '@specforge/core';
import { startWebServer } from './server.js';

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

const dir = readArg('--dir') ?? process.cwd();
const portArg = readArg('--port');
const port = portArg ? Number(portArg) : 4173;
const providerArg = readArg('--provider');
const provider: ProviderName | undefined = providerArg
  ? ProviderNameSchema.parse(providerArg)
  : undefined;
const model = readArg('--model');
const loadDemo = process.argv.includes('--demo');

startWebServer({
  projectDir: path.resolve(dir),
  port,
  provider,
  model,
  loadDemo,
})
  .then((running) => {
    console.log(`\n✨ SpecForge Agent Studio running at ${running.url}`);
    console.log(`   Workspace: ${path.resolve(dir)}`);
    console.log(
      `   Provider:  ${running.agent.getConfig().llm.provider} / ${running.agent.getConfig().llm.model}`,
    );
    console.log('\nPress Ctrl+C to stop.\n');
  })
  .catch((error: unknown) => {
    console.error(`Failed to start SpecForge Agent Studio: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
