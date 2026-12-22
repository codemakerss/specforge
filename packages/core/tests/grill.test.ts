import { describe, expect, it } from 'vitest';
import {
  applyGrillAnswers,
  createInitialState,
  createMockProvider,
  detectPlaybook,
  getFrontierNodes,
  getGrillProgress,
  isDraftLocked,
  runDiscoveryAgent,
  runGrillTreeAgent,
  runRequirementsAgent,
  runUnslopAndReadinessAudit,
} from '../src/index.js';

describe('Grill-Stack Playbook Router, Frontier Walker & /unslop Verifier', () => {
  it('routes product archetypes to the right pstack playbook', () => {
    expect(
      detectPlaybook({
        projectName: 'PromptEval',
        description: 'An AI agent copilot with RAG grounding and hallucination evals',
      }).playbook,
    ).toBe('ai-agent');

    expect(
      detectPlaybook({
        projectName: 'ShipCLI',
        description: 'Open-source CLI and SDK developer platform npm package',
      }).playbook,
    ).toBe('api-devtool');

    expect(
      detectPlaybook({
        projectName: 'OpsConsole',
        description: 'Internal backoffice admin panel for support ops team',
      }).playbook,
    ).toBe('internal-tool');

    expect(
      detectPlaybook({
        projectName: 'FocusFlow',
        description: 'Team Slack and Google Calendar focus protection',
      }).playbook,
    ).toBe('b2b-saas');
  });

  it('walks decision-tree frontiers in dependency order and unlocks PRD only when all nodes close', async () => {
    const provider = createMockProvider();
    const signals = [
      { id: 'SIG-001', sourceFile: 'a.md', sourceType: 'interview' as const, content: 'Slack pings break focus.' },
    ];
    const discovery = await runDiscoveryAgent(provider, {
      projectName: 'FocusFlow',
      projectDescription: 'Deep work protector',
      signals,
    });
    const requirements = await runRequirementsAgent(provider, {
      projectName: 'FocusFlow',
      discovery,
    });

    let session = await runGrillTreeAgent(provider, {
      projectName: 'FocusFlow',
      discovery,
      requirements,
    });

    expect(isDraftLocked(session)).toBe(true);
    expect(session.decisions).toHaveLength(5);

    // Frontier 1: only root nodes DEC-001 and DEC-002 (no unmet dependencies)
    const f1 = getFrontierNodes(session);
    expect(f1.map((n) => n.id)).toEqual(['DEC-001', 'DEC-002']);

    session = applyGrillAnswers(
      session,
      f1.map((n) => ({ decisionId: n.id, answer: n.recommendedOption })),
    );
    expect(isDraftLocked(session)).toBe(true);

    // Frontier 2: DEC-003 and DEC-004 now unblocked
    const f2 = getFrontierNodes(session);
    expect(f2.map((n) => n.id)).toEqual(['DEC-003', 'DEC-004']);

    session = applyGrillAnswers(
      session,
      f2.map((n) => ({ decisionId: n.id, answer: n.recommendedOption })),
    );
    expect(isDraftLocked(session)).toBe(true);

    // Frontier 3: DEC-005 now unblocked
    const f3 = getFrontierNodes(session);
    expect(f3.map((n) => n.id)).toEqual(['DEC-005']);

    session = applyGrillAnswers(
      session,
      f3.map((n) => ({ decisionId: n.id, answer: n.recommendedOption })),
    );
    expect(isDraftLocked(session)).toBe(false);
    expect(getGrillProgress(session).percent).toBe(100);
  });

  it('detects vague AI slop terms while passing concrete metric-backed requirements', async () => {
    const provider = createMockProvider();
    const state = createInitialState('FocusFlow');
    state.signals = [
      { id: 'SIG-001', sourceFile: 'a.md', sourceType: 'interview', content: 'Need focus shield.' },
    ];
    state.discovery = await runDiscoveryAgent(provider, {
      projectName: 'FocusFlow',
      projectDescription: '',
      signals: state.signals,
    });
    state.requirements = await runRequirementsAgent(provider, {
      projectName: 'FocusFlow',
      discovery: state.discovery,
    });

    // Inject slop language into REQ-001 description
    state.requirements.requirements[0]!.description =
      'Provide a seamless, robust, and intuitive experience that syncs quickly and leverages synergy.';

    const dirtyAudit = runUnslopAndReadinessAudit(state);
    expect(dirtyAudit.readyForDev).toBe(false);
    expect(dirtyAudit.slopFindings.length).toBeGreaterThanOrEqual(4);
    expect(dirtyAudit.readinessChecks.find((c) => c.id === 'unslop-clean')?.passed).toBe(false);
    expect(dirtyAudit.readinessChecks.find((c) => c.id === 'grill-resolved')?.passed).toBe(false);

    // Replace with clean metric-backed language and settle grill session -> 100% READY
    state.requirements.requirements[0]!.description =
      'Sync Google Calendar focus blocks to Slack DND in < 15s p95.';
    let grill = await runGrillTreeAgent(provider, {
      projectName: 'FocusFlow',
      discovery: state.discovery,
      requirements: state.requirements,
    });
    grill = applyGrillAnswers(
      grill,
      grill.decisions.map((d) => ({ decisionId: d.id, answer: d.recommendedOption })),
    );
    state.grill = grill;

    const cleanAudit = runUnslopAndReadinessAudit(state);
    expect(cleanAudit.slopFindings).toHaveLength(0);
    expect(cleanAudit.readyForDev).toBe(true);
    expect(cleanAudit.score).toBe(100);
  });
});
