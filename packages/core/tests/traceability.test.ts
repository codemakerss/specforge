import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/store.js';
import { createMockProvider } from '../src/providers/mock.js';
import {
  runDecomposerAgent,
  runDiscoveryAgent,
  runPrdAgent,
  runRequirementsAgent,
  runSddAgent,
} from '../src/agents/index.js';
import { verifyTraceability } from '../src/traceability/verifier.js';
import type { PipelineState } from '../src/schemas/state.js';

async function buildCompleteMockState(): Promise<PipelineState> {
  const provider = createMockProvider();
  const state = createInitialState('FocusFlow');
  state.signals = [
    { id: 'SIG-001', sourceFile: 'a.md', sourceType: 'interview', content: 'Slack interrupts deep work.' },
    { id: 'SIG-002', sourceFile: 'a.md', sourceType: 'interview', content: 'Afraid of missing outages on DND.' },
    { id: 'SIG-003', sourceFile: 'b.md', sourceType: 'survey', content: 'Managers want privacy-safe focus health.' },
  ];

  state.discovery = await runDiscoveryAgent(provider, {
    projectName: 'FocusFlow',
    projectDescription: 'Deep work protector',
    signals: state.signals,
  });

  state.requirements = await runRequirementsAgent(provider, {
    projectName: 'FocusFlow',
    discovery: state.discovery,
  });

  state.prd = await runPrdAgent(provider, {
    projectName: 'FocusFlow',
    discovery: state.discovery,
    requirements: state.requirements,
    answers: [],
  });

  state.sdd = await runSddAgent(provider, {
    projectName: 'FocusFlow',
    requirements: state.requirements,
    prd: state.prd,
    answers: [],
  });

  state.tasks = await runDecomposerAgent(provider, {
    projectName: 'FocusFlow',
    prd: state.prd,
    sdd: state.sdd,
  });

  return state;
}

describe('verifyTraceability', () => {
  it('passes with 100% coverage on a consistent end-to-end pipeline', async () => {
    const state = await buildCompleteMockState();
    const report = verifyTraceability(state);

    expect(report.passed).toBe(true);
    expect(report.errors).toHaveLength(0);
    expect(report.coverage.signalsReferencedByInsights).toBe(100);
    expect(report.coverage.insightsCoveredByRequirements).toBe(100);
    expect(report.coverage.mustHaveRequirementsCoveredByPrd).toBe(100);
    expect(report.coverage.prdRequirementsCoveredBySdd).toBe(100);
    expect(report.coverage.sddComponentsCoveredByTasks).toBe(100);
    expect(report.matrix.length).toBeGreaterThanOrEqual(4);
  });

  it('catches broken signal references, orphan requirements, and missing SDD coverage', async () => {
    const state = await buildCompleteMockState();

    // Inject broken signal reference
    state.discovery!.insights[0]!.signalIds.push('SIG-999');

    // Inject orphan requirement without insightIds or pmOverrideReason
    state.requirements!.requirements.push({
      id: 'REQ-099',
      title: 'Unbacked Mystery Feature',
      description: 'A requirement that was never linked to customer evidence.',
      type: 'functional',
      priority: 'must-have',
      rice: { reach: 5, impact: 5, confidence: 0.5, effort: 5, score: 2.5 },
      solutionOptions: [
        { title: 'Option A', summary: 'Build it directly.', pros: ['Fast'], cons: ['Unvalidated'], selected: true },
      ],
      acceptanceCriteria: [
        { given: 'User opens app', when: 'User clicks button', then: 'Feature runs' },
      ],
      insightIds: [],
    });

    const report = verifyTraceability(state);

    expect(report.passed).toBe(false);
    const codes = report.errors.map((e) => e.code);
    expect(codes).toContain('BROKEN_SIGNAL_REF');
    expect(codes).toContain('ORPHAN_REQUIREMENT');
    expect(codes).toContain('UNCOVERED_MUST_HAVE_REQ');
  });

  it('detects circular task dependencies and uncovered SDD components', async () => {
    const state = await buildCompleteMockState();

    // Introduce circular dependency TASK-001 -> TASK-002 -> TASK-001
    state.tasks!.tasks[0]!.dependsOn = ['TASK-002'];
    // Remove TASK-004 so COMP-004 is uncovered
    state.tasks!.tasks = state.tasks!.tasks.filter((t) => t.id !== 'TASK-004');

    const report = verifyTraceability(state);

    expect(report.passed).toBe(false);
    const codes = report.errors.map((e) => e.code);
    expect(codes).toContain('CYCLIC_TASK_DEPENDENCY');
    expect(codes).toContain('SDD_COMP_MISSING_FROM_TASKS');
    expect(codes).toContain('PRD_REQ_MISSING_FROM_TASKS');
  });
});
