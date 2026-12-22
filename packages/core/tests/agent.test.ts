import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectConfigSchema, SpecForgeAgent } from '../src/index.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'specforge-agent-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe('SpecForgeAgent conversational Q&A entry point', () => {
  it('guides a full greenfield Q&A session from signals to SDD, tasks, and 100% traceability', async () => {
    const projectDir = await makeTempDir();
    const config = ProjectConfigSchema.parse({
      projectName: 'FocusFlow',
      llm: { provider: 'mock', model: 'specforge-demo-v1' },
      critique: { enabled: true, maxAutoRevisions: 1 },
    });

    const agent = new SpecForgeAgent({ projectDir, config });
    await agent.init();

    // 1. Kick off via natural Q&A (demo signals -> discovery)
    const turn1 = await agent.chat('Load the FocusFlow demo signals and run customer discovery');
    expect(turn1.activeView).toBe('discovery');
    expect(turn1.state.signals.length).toBeGreaterThanOrEqual(6);
    expect(turn1.state.discovery?.insights.length).toBeGreaterThanOrEqual(3);
    expect(turn1.message.toolCalls?.some((t) => t.toolName === 'run_discovery')).toBe(true);

    // 2. Ask to revise discovery with PM feedback
    const turn2 = await agent.chat('Revise discovery to emphasize remote async teams');
    expect(turn2.state.discovery?.productContextSummary).toContain(
      'Revise discovery to emphasize remote async teams',
    );

    // 3. Approve discovery -> requirements
    const turn3 = await agent.chat('Approve Discovery and generate Requirements');
    expect(turn3.activeView).toBe('requirements');
    expect(turn3.state.stageStatuses.discovery).toBe('approved');
    expect(turn3.state.requirements?.requirements.length).toBeGreaterThanOrEqual(4);

    // 4. Approve requirements -> launches Grill-Stack Mode (Hard PRD Draft Lock)
    const turn4 = await agent.chat('Approve Requirements');
    expect(turn4.activeView).toBe('grill');
    expect(turn4.state.grill?.draftLocked).toBe(true);
    expect(turn4.message.activeGrillFrontier?.map((n) => n.id)).toEqual(['DEC-001', 'DEC-002']);

    // 4b. Verify Hard Draft Lock refuses premature PRD drafting
    const lockedTurn = await agent.chat('skip grill and draft prd right now');
    expect(lockedTurn.state.prd).toBeUndefined();
    expect(lockedTurn.message.content).toContain('PRD Draft Locked');

    // 5. Walk all 3 Grill-Stack frontiers -> /unslop 100% -> unlocks & drafts PRD
    const grill1 = await agent.chat('Accept recommended defaults for DEC-001 & DEC-002');
    expect(grill1.message.activeGrillFrontier?.map((n) => n.id)).toEqual(['DEC-003', 'DEC-004']);

    const grill2 = await agent.chat('Accept recommended defaults for DEC-003 & DEC-004');
    expect(grill2.message.activeGrillFrontier?.map((n) => n.id)).toEqual(['DEC-005']);

    const turn5 = await agent.chat('Accept recommended defaults for DEC-005');
    expect(turn5.activeView).toBe('prd');
    expect(turn5.state.grill?.draftLocked).toBe(false);
    expect(turn5.unslop.readyForDev).toBe(true);
    expect(turn5.unslop.score).toBe(100);
    expect(turn5.state.prd?.productName).toBe('FocusFlow');
    expect(turn5.state.prdAnswers.length).toBeGreaterThanOrEqual(5);

    // 6. Approve PRD -> triggers SDD Technical Q&A
    const turn6 = await agent.chat('Approve PRD');
    expect(turn6.message.pendingQuestions?.stage).toBe('sdd');

    // 7. Answer SDD Q&A with defaults -> drafts SDD
    const turn7 = await agent.chat('Use recommended defaults');
    expect(turn7.activeView).toBe('sdd');
    expect(turn7.state.sdd?.components.length).toBeGreaterThanOrEqual(4);

    // 8. Ask an architectural "why" question
    const turn8 = await agent.chat('Why did you choose BullMQ over cron?');
    expect(turn8.message.content).toContain('ADR-001');

    // 9. Approve SDD -> decomposes into tasks
    const turn9 = await agent.chat('Approve SDD and decompose into tasks');
    expect(turn9.activeView).toBe('tasks');
    expect(turn9.state.tasks?.tasks.length).toBeGreaterThanOrEqual(4);

    // 10. Approve tasks -> 100% traceability pass
    const turn10 = await agent.chat('Approve Tasks');
    expect(turn10.activeView).toBe('traceability');
    expect(turn10.traceability.passed).toBe(true);
    expect(turn10.traceability.coverage.prdRequirementsCoveredBySdd).toBe(100);
    expect(turn10.traceability.coverage.sddComponentsCoveredByTasks).toBe(100);
  });
});
