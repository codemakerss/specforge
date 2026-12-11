import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pc from 'picocolors';
import {
  ProjectConfigSchema,
  createAutoApproveGateHandler,
  createProvider,
  runPipeline,
  saveProjectConfig,
} from '@specforge/core';
import { createTerminalGateHandler, printEvent } from '../ui/terminal-gate.js';

const DEMO_INTERVIEWS = `# FocusFlow — Customer Discovery Interviews

## Interview 1: Maya Chen (Senior Full-Stack Engineer)
Author: Maya Chen
Segment: Mid-Market Distributed Engineering
"I block 2 hours on Google Calendar every morning, yet Slack still pings me 9 times before 11am. It takes me 25 minutes to reload mental context after a single 'got a sec?' DM."

## Interview 2: Luis Morales (Staff Backend Engineer)
Author: Luis Morales
Segment: Series B SaaS
"I stopped using Slack DND after I missed a production rollback ping from on-call. If someone really needs me for an outage, let them break through—otherwise batch it until my focus block ends."

## Interview 3: Devon Patel (Engineering Manager)
Author: Devon Patel
Segment: Mid-Market Distributed Engineering
"I never want keystroke tracking—just show me that our team only averages 1.4 uninterrupted hours a day because meetings are scattered. Finding a single 30-minute overlap window without breaking someone's focus block takes forever."
`;

const DEMO_TICKETS = `# Pilot Waitlist Survey & Pain Points

## Signal 4 — Staff SRE
Author: Hannah Cho
Segment: Cloud Infrastructure
"Manual Slack status toggles never stick. I forget to turn DND off after deep work, and teammates think I am ignoring them all afternoon."

## Signal 5 — Product Engineer
Author: Owen Brooks
Segment: Remote Startup
"When my focus block ends, I want one clean digest of the 5 DMs I missed instead of hunting across 14 channels."

## Signal 6 — VP of Engineering
Author: Priya Nair
Segment: Enterprise Tech
"Any productivity tool that tracks individual keyboard activity is dead on arrival with our engineers. Privacy-preserving team-level rollups (minimum 5 engineers) would actually earn trust."
`;

export interface DemoCommandOptions {
  dir?: string;
  auto?: boolean;
}

export async function runDemoCommand(options: DemoCommandOptions): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? 'focusflow-demo');
  const inputsDir = path.join(projectDir, 'inputs');
  await mkdir(inputsDir, { recursive: true });

  const config = ProjectConfigSchema.parse({
    projectName: 'FocusFlow',
    description:
      'Automated deep-work protection with safe urgent break-glass and privacy-first team analytics for remote engineering teams.',
    inputsDir: 'inputs',
    outputDir: 'specs',
    llm: {
      provider: 'mock',
      model: 'specforge-demo-v1',
      temperature: 0.2,
    },
    critique: {
      enabled: true,
      maxAutoRevisions: 1,
    },
    targetStackHint: 'TypeScript + Fastify + PostgreSQL + Redis/BullMQ + Next.js',
  });

  await saveProjectConfig(projectDir, config);
  await writeFile(path.join(inputsDir, 'interviews.md'), DEMO_INTERVIEWS, 'utf-8');
  await writeFile(path.join(inputsDir, 'survey-signals.md'), DEMO_TICKETS, 'utf-8');

  console.log(
    pc.bold(pc.cyan('\n✨ Running SpecForge Zero-Key Demo ("FocusFlow" Greenfield Project)')),
  );
  console.log(pc.dim(`   Workspace: ${projectDir}`));
  console.log(pc.dim(`   Provider:  mock (no API key required)\n`));

  const provider = createProvider(config.llm);
  const gateHandler = options.auto
    ? createAutoApproveGateHandler(printEvent)
    : createTerminalGateHandler();

  const result = await runPipeline({
    projectDir,
    config,
    provider,
    gateHandler,
  });

  if (result.status === 'completed') {
    console.log(`\n${pc.bold('Generated Artifacts:')}`);
    if (result.artifacts.insights) console.log(`  • Insights:      ${result.artifacts.insights}`);
    if (result.artifacts.requirements)
      console.log(`  • Requirements:  ${result.artifacts.requirements}`);
    if (result.artifacts.prd) console.log(`  • PRD:           ${result.artifacts.prd}`);
    if (result.artifacts.sdd) console.log(`  • SDD:           ${result.artifacts.sdd}`);
    if (result.artifacts.tasks) console.log(`  • Tasks:         ${result.artifacts.tasks}`);
    if (result.artifacts.githubIssues)
      console.log(`  • GitHub Issues: ${result.artifacts.githubIssues}`);
    if (result.artifacts.traceability)
      console.log(`  • Traceability:  ${result.artifacts.traceability}`);
  }
}
