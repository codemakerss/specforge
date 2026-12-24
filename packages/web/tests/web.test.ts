import { mkdtemp, rm } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectConfigSchema, SpecForgeAgent } from '@specforge/core';
import { createWebRequestHandler } from '../src/server.js';
import { renderAgentStudioHtml } from '../src/ui.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function invokeHandler(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  method: string,
  url: string,
  body?: unknown,
): Promise<{ status: number; body: string }> {
  const payload = body !== undefined ? JSON.stringify(body) : '';
  const req = Readable.from(payload ? [Buffer.from(payload, 'utf-8')] : []) as IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = { 'content-type': 'application/json' };

  let status = 200;
  const chunks: Buffer[] = [];
  const res = {
    writeHead(code: number) {
      status = code;
      return this;
    },
    end(chunk?: string | Buffer) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return this;
    },
  } as unknown as ServerResponse;

  await handler(req, res);
  return { status, body: Buffer.concat(chunks).toString('utf-8') };
}

describe('@specforge/web Agent Studio', () => {
  it('renders syntactically valid JS for both live and standalone HTML modes', () => {
    for (const standaloneDemo of [false, true]) {
      const html = renderAgentStudioHtml({ standaloneDemo });
      expect(html).toContain('SpecForge Agent Studio');
      expect(html).toContain('modeBtnAgent');
      expect(html).toContain('modeBtnDashboard');
      expect(html).toContain('langBtnEn');
      expect(html).toContain('langBtnZh');
      const match = html.match(/<script>([\s\S]*?)<\/script>/);
      expect(match?.[1]).toBeTruthy();
      expect(() => new Function(match![1]!)).not.toThrow();
    }
  });

  it('serves the M3 Agent Studio UI and executes the full Q&A lifecycle via HTTP handler', async () => {
    const projectDir = await mkdtemp(path.join(os.tmpdir(), 'specforge-web-'));
    tempDirs.push(projectDir);

    const config = ProjectConfigSchema.parse({
      projectName: 'FocusFlow',
      llm: { provider: 'mock', model: 'specforge-demo-v1' },
    });
    const agent = new SpecForgeAgent({ projectDir, config });
    await agent.init();
    const handler = createWebRequestHandler(agent);

    // 1. HTML landing page renders
    const htmlRes = await invokeHandler(handler, 'GET', '/');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.body).toContain('SpecForge Agent Studio');

    // 2. Initial session endpoint
    const sessRes = await invokeHandler(handler, 'GET', '/api/session');
    expect(sessRes.status).toBe(200);
    const sess = JSON.parse(sessRes.body) as { messages: unknown[] };
    expect(sess.messages.length).toBeGreaterThanOrEqual(1);

    // 3. Drive full Q&A conversation via POST /api/chat
    const chat = async (message: string) => {
      const res = await invokeHandler(handler, 'POST', '/api/chat', { message });
      expect(res.status).toBe(200);
      return JSON.parse(res.body) as {
        activeView: string;
        traceability: { passed: boolean };
        state: { tasks?: { tasks: unknown[] } };
      };
    };

    const t1 = await chat('Load the FocusFlow demo signals and run customer discovery');
    expect(t1.activeView).toBe('discovery');

    const t2 = await chat('Approve Discovery');
    expect(t2.activeView).toBe('requirements');

    const t3 = await chat('Approve Requirements');
    expect(t3.activeView).toBe('grill');

    // Walk all 3 Grill-Stack frontiers -> unlocks & drafts PRD
    await chat('Accept recommended defaults for DEC-001 & DEC-002');
    await chat('Accept recommended defaults for DEC-003 & DEC-004');
    const t4 = await chat('Accept recommended defaults for DEC-005');
    expect(t4.activeView).toBe('prd');

    await chat('Approve PRD');
    const t6 = await chat('Use recommended defaults');
    expect(t6.activeView).toBe('sdd');

    const t7 = await chat('Approve SDD');
    expect(t7.activeView).toBe('tasks');
    expect(t7.state.tasks?.tasks.length).toBeGreaterThanOrEqual(4);

    const t8 = await chat('Approve Tasks');
    expect(t8.activeView).toBe('traceability');
    expect(t8.traceability.passed).toBe(true);

    // 4. Verify provider switch & export pack endpoints
    const provRes = await invokeHandler(handler, 'POST', '/api/provider', {
      provider: 'mock',
      model: 'specforge-demo-v1',
    });
    expect(provRes.status).toBe(200);

    const expRes = await invokeHandler(handler, 'GET', '/api/export');
    expect(expRes.status).toBe(200);
    const exp = JSON.parse(expRes.body) as { handoffMarkdown: string; githubIssuesJson: string };
    expect(exp.handoffMarkdown).toContain('TASK-001');
    expect((JSON.parse(exp.githubIssuesJson) as unknown[]).length).toBeGreaterThanOrEqual(4);

    // 5. Verify Dashboard Mode actions (ingest + revise) stay synced with Agent Mode
    const ingestRes = await invokeHandler(handler, 'POST', '/api/action', {
      type: 'ingest',
      author: 'Jordan Lee',
      segment: 'Staff Eng',
      content: 'Need instant Slack /focus command fallback.',
    });
    expect(ingestRes.status).toBe(200);
    const afterIngest = JSON.parse(ingestRes.body) as { state: { signals: unknown[] } };
    expect(afterIngest.state.signals.length).toBeGreaterThanOrEqual(7);

    const revRes = await invokeHandler(handler, 'POST', '/api/action', {
      type: 'revise',
      stage: 'prd',
      feedback: 'Include Slack /focus slash command in M1',
    });
    expect(revRes.status).toBe(200);
    const afterRev = JSON.parse(revRes.body) as { state: { prd?: { executiveSummary: string } } };
    expect(afterRev.state.prd?.executiveSummary).toContain('Include Slack /focus slash command in M1');

    // 6. Verify Model Settings endpoints (/api/providers & /api/provider/test) and Inline Canvas Editing
    const catalogRes = await invokeHandler(handler, 'GET', '/api/providers');
    expect(catalogRes.status).toBe(200);
    const catalog = JSON.parse(catalogRes.body) as { formats: unknown[]; presets: unknown[] };
    expect(catalog.formats).toHaveLength(9);
    expect(catalog.presets.length).toBeGreaterThanOrEqual(16);

    const testConnRes = await invokeHandler(handler, 'POST', '/api/provider/test', {
      provider: 'mock',
      apiFormat: 'mock',
      model: 'specforge-demo-v1',
    });
    expect(testConnRes.status).toBe(200);
    expect((JSON.parse(testConnRes.body) as { ok: boolean }).ok).toBe(true);

    const inlineEditRes = await invokeHandler(handler, 'POST', '/api/action', {
      type: 'edit_artifact',
      edit: {
        entity: 'requirement',
        id: 'REQ-001',
        title: 'Calendar-Synced Focus Shield (< 5s SLA)',
        description: 'Sync Google Calendar focus blocks to Slack DND within 5 seconds p95.',
        priority: 'must-have',
      },
    });
    expect(inlineEditRes.status).toBe(200);
    const edited = JSON.parse(inlineEditRes.body) as {
      state: { requirements?: { requirements: Array<{ id: string; title: string }> } };
    };
    expect(edited.state.requirements?.requirements[0]?.title).toBe(
      'Calendar-Synced Focus Shield (< 5s SLA)',
    );
  });
});
