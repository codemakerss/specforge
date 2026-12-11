import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ProjectConfigSchema,
  createAutoApproveGateHandler,
  createMockProvider,
  loadPipelineState,
  runPipeline,
  type GateHandler,
  type PipelineEvent,
} from '../src/index.js';

const tempDirs: string[] = [];

async function setupSampleProject(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'specforge-e2e-'));
  tempDirs.push(dir);
  const inputsDir = path.join(dir, 'inputs');
  await mkdir(inputsDir, { recursive: true });
  await writeFile(
    path.join(inputsDir, 'interviews.md'),
    `# Notes\n\n## Call 1\nAuthor: Maya\n"Slack interrupts my calendar focus blocks every morning."\n\n## Call 2\nAuthor: Luis\n"I need urgent break-glass so I do not miss P0 alerts."\n\n## Call 3\nAuthor: Devon\n"Give managers anonymized team focus analytics."\n`,
    'utf-8',
  );
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe('SpecForge end-to-end pipeline', () => {
  it('runs all 5 stages, renders Markdown + GitHub Issues, and passes 100% traceability', async () => {
    const projectDir = await setupSampleProject();
    const config = ProjectConfigSchema.parse({
      projectName: 'FocusFlow',
      llm: { provider: 'mock', model: 'specforge-demo-v1' },
      critique: { enabled: true, maxAutoRevisions: 1 },
    });

    const events: PipelineEvent[] = [];
    const result = await runPipeline({
      projectDir,
      config,
      provider: createMockProvider(),
      gateHandler: createAutoApproveGateHandler((e) => events.push(e)),
    });

    expect(result.status).toBe('completed');
    expect(result.traceability.passed).toBe(true);
    expect(result.artifacts.insights).toBeDefined();
    expect(result.artifacts.requirements).toBeDefined();
    expect(result.artifacts.prd).toBeDefined();
    expect(result.artifacts.sdd).toBeDefined();
    expect(result.artifacts.tasks).toBeDefined();
    expect(result.artifacts.githubIssues).toBeDefined();
    expect(result.artifacts.traceability).toBeDefined();

    const prdMd = await readFile(result.artifacts.prd!, 'utf-8');
    expect(prdMd).toContain('# Product Requirements Document (PRD): FocusFlow');
    expect(prdMd).toContain('```mermaid');

    const issues = JSON.parse(await readFile(result.artifacts.githubIssues!, 'utf-8')) as unknown[];
    expect(issues.length).toBeGreaterThanOrEqual(4);

    expect(events.some((e) => e.type === 'pipeline-complete')).toBe(true);
  });

  it('auto-revises when Red-Team Critic detects a blocker before HITL gate', async () => {
    const projectDir = await setupSampleProject();
    const config = ProjectConfigSchema.parse({
      projectName: 'FocusFlow',
      llm: { provider: 'mock', model: 'specforge-demo-v1' },
      critique: { enabled: true, maxAutoRevisions: 1 },
    });

    const events: PipelineEvent[] = [];
    const result = await runPipeline({
      projectDir,
      config,
      provider: createMockProvider({ simulateInitialBlockerStage: 'sdd' }),
      gateHandler: createAutoApproveGateHandler((e) => events.push(e)),
    });

    expect(result.status).toBe('completed');
    expect(events.some((e) => e.type === 'auto-revising' && e.stage === 'sdd')).toBe(true);
    expect(
      result.state.history.some((h) => h.stage === 'sdd' && h.action === 'critique-revision'),
    ).toBe(true);
  });

  it('supports human revision feedback, pausing at a gate, and resuming cleanly', async () => {
    const projectDir = await setupSampleProject();
    const config = ProjectConfigSchema.parse({
      projectName: 'FocusFlow',
      llm: { provider: 'mock', model: 'specforge-demo-v1' },
      critique: { enabled: true, maxAutoRevisions: 1 },
    });

    let revisedDiscoveryOnce = false;
    const pauseAtPrdGate: GateHandler = {
      async askClarifyingQuestions(_stage, questions) {
        return questions.map((q) => ({
          questionId: q.id,
          question: q.question,
          answer: `Custom PM answer for ${q.id}`,
        }));
      },
      async reviewStage(ctx) {
        if (ctx.stage === 'discovery' && !revisedDiscoveryOnce) {
          revisedDiscoveryOnce = true;
          return { action: 'revise', feedback: 'Emphasize distributed timezone pain' };
        }
        if (ctx.stage === 'prd') {
          return { action: 'pause' };
        }
        return { action: 'approve' };
      },
    };

    const firstRun = await runPipeline({
      projectDir,
      config,
      provider: createMockProvider(),
      gateHandler: pauseAtPrdGate,
    });

    expect(firstRun.status).toBe('paused');
    expect(firstRun.pausedAtStage).toBe('prd');
    expect(firstRun.state.discovery?.productContextSummary).toContain(
      'Emphasize distributed timezone pain',
    );
    expect(firstRun.state.stageStatuses.discovery).toBe('approved');
    expect(firstRun.state.stageStatuses.requirements).toBe('approved');
    expect(firstRun.state.stageStatuses.prd).toBe('paused');
    expect(firstRun.state.stageStatuses.sdd).toBe('pending');

    // Verify persisted state on disk and resume to completion
    const reloaded = await loadPipelineState(projectDir);
    expect(reloaded?.stageStatuses.prd).toBe('paused');

    const resumedStages: string[] = [];
    const resumedRun = await runPipeline({
      projectDir,
      config,
      provider: createMockProvider(),
      gateHandler: createAutoApproveGateHandler((e) => {
        if (e.type === 'stage-start') resumedStages.push(e.stage);
      }),
      resume: true,
    });

    expect(resumedRun.status).toBe('completed');
    expect(resumedStages).toEqual(['prd', 'sdd', 'tasks']);
    expect(resumedRun.traceability.passed).toBe(true);
  });
});
