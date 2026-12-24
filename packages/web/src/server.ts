import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import {
  API_FORMAT_CATALOG,
  PROVIDER_PRESETS,
  ProjectConfigSchema,
  ProviderConfigSchema,
  StageIdSchema,
  SpecForgeAgent,
  loadProjectConfig,
  renderGitHubIssues,
  resolveApiFormat,
  testProviderConnection,
  type DashboardAction,
  type InlineArtifactEdit,
  type ProviderConfig,
  type ProviderName,
} from '@specforge/core';
import { renderAgentStudioHtml } from './ui.js';

export interface StartWebServerOptions {
  projectDir: string;
  port?: number;
  host?: string;
  provider?: ProviderName;
  model?: string;
  loadDemo?: boolean;
}

export interface RunningWebServer {
  server: http.Server;
  url: string;
  port: number;
  agent: SpecForgeAgent;
  close: () => Promise<void>;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1_048_576) {
      throw new Error('Request payload too large (max 1MB).');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function buildHandoffMarkdown(agent: SpecForgeAgent): string {
  const state = agent.getState();
  if (!state.tasks || !state.sdd || !state.prd) {
    return '# Complete the Q&A workflow through Tasks to generate CODING_AGENT_HANDOFF.md\n';
  }
  const lines = [
    `# Coding-Agent Implementation Pack — ${state.projectName}`,
    '',
    `> ${state.prd.tagline}`,
    '',
    '## System Overview',
    state.sdd.systemOverview,
    '',
    '## Recommended Tech Stack',
    ...state.sdd.techStack.map((t) => `- **${t.layer}:** ${t.choice} (${t.rationale})`),
    '',
    '## Ordered Execution Prompts',
    ...state.tasks.tasks.flatMap((t) => [
      '',
      `### ${t.id}: ${t.title}`,
      `- **Depends On:** ${t.dependsOn.join(', ') || 'None'}`,
      `- **Requirements:** ${t.requirementIds.join(', ')}`,
      `- **Components:** ${t.componentIds.join(', ')}`,
      `- **Suggested Files:** ${t.suggestedFiles.map((f) => `\`${f}\``).join(', ')}`,
      '',
      t.codingAgentPrompt,
      '',
      '**Acceptance Checks:**',
      ...t.acceptanceChecks.map((c) => `- [ ] ${c}`),
    ]),
    '',
  ];
  return lines.join('\n');
}

function sanitizeLlmConfig(llm: ProviderConfig) {
  return {
    ...llm,
    apiFormat: resolveApiFormat(llm),
    hasApiKey: Boolean(llm.apiKey || (llm.apiKeyEnv && process.env[llm.apiKeyEnv])),
    apiKey: undefined,
    bedrock: llm.bedrock
      ? {
          region: llm.bedrock.region,
          hasCredentials: Boolean(
            (llm.bedrock.accessKeyId && llm.bedrock.secretAccessKey) ||
              (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY),
          ),
        }
      : undefined,
  };
}

export function createWebRequestHandler(agent: SpecForgeAgent) {
  const html = renderAgentStudioHtml({ standaloneDemo: false });

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');

    try {
      if (method === 'GET' && url.pathname === '/') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(html);
        return;
      }

      if (method === 'GET' && url.pathname === '/api/session') {
        await agent.init();
        const cfg = agent.getConfig();
        sendJson(res, 200, {
          config: { ...cfg, llm: sanitizeLlmConfig(cfg.llm) },
          state: agent.getState(),
          messages: agent.getMessages(),
          traceability: agent.getTraceability(),
          unslop: agent.getUnslopAudit(),
          activeView: agent.getActiveView(),
          artifacts: agent.getArtifacts(),
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/providers') {
        await agent.init();
        sendJson(res, 200, {
          formats: API_FORMAT_CATALOG,
          presets: PROVIDER_PRESETS,
          current: sanitizeLlmConfig(agent.getConfig().llm),
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/chat') {
        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message : '';
        if (!message.trim()) {
          sendJson(res, 400, { error: 'Field "message" must be a non-empty string.' });
          return;
        }
        const language = body.language === 'zh' ? 'zh' : 'en';
        const turn = await agent.chat(message, { language });
        sendJson(res, 200, turn);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/action') {
        const body = await readJsonBody(req);
        const type = typeof body.type === 'string' ? body.type : '';
        let action: DashboardAction;
        if (type === 'ingest') {
          const content = typeof body.content === 'string' ? body.content.trim() : '';
          if (!content) {
            sendJson(res, 400, { error: 'Field "content" is required for ingest.' });
            return;
          }
          action = {
            type: 'ingest',
            content,
            author: typeof body.author === 'string' ? body.author.trim() || undefined : undefined,
            segment: typeof body.segment === 'string' ? body.segment.trim() || undefined : undefined,
          };
        } else if (type === 'draft' || type === 'approve') {
          const stage = StageIdSchema.parse(body.stage);
          action = { type, stage };
        } else if (type === 'revise') {
          const stage = StageIdSchema.parse(body.stage);
          const feedback = typeof body.feedback === 'string' ? body.feedback.trim() : '';
          if (!feedback) {
            sendJson(res, 400, { error: 'Field "feedback" is required for revise.' });
            return;
          }
          action = { type: 'revise', stage, feedback };
        } else if (type === 'start_grill') {
          action = { type: 'start_grill' };
        } else if (type === 'answer_grill') {
          const rawAnswers = Array.isArray(body.answers) ? body.answers : [];
          const answers = rawAnswers
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((item) => ({
              decisionId: String(item.decisionId ?? ''),
              answer: String(item.answer ?? ''),
              defer: Boolean(item.defer),
            }))
            .filter((a) => a.decisionId && a.answer);
          if (answers.length === 0) {
            sendJson(res, 400, { error: 'Field "answers" must contain at least one decision answer.' });
            return;
          }
          action = { type: 'answer_grill', answers };
        } else if (type === 'unslop') {
          action = { type: 'unslop' };
        } else if (type === 'edit_artifact') {
          const edit = body.edit as InlineArtifactEdit | undefined;
          if (!edit || typeof edit !== 'object' || typeof edit.entity !== 'string') {
            sendJson(res, 400, { error: 'Field "edit" with valid "entity" is required.' });
            return;
          }
          action = { type: 'edit_artifact', edit };
        } else {
          sendJson(res, 400, { error: `Unsupported action type: "${type}"` });
          return;
        }
        const turn = await agent.performAction(action);
        sendJson(res, 200, turn);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/provider') {
        const body = await readJsonBody(req);
        const existing = agent.getConfig().llm;
        const parsed = ProviderConfigSchema.parse({
          ...existing,
          ...body,
          // Keep existing runtime key if user left the key field blank
          apiKey:
            typeof body.apiKey === 'string' && body.apiKey.trim()
              ? body.apiKey.trim()
              : body.clearApiKey === true
                ? undefined
                : existing.apiKey,
        });
        agent.setProvider(parsed);
        const cfg = agent.getConfig();
        sendJson(res, 200, { config: { ...cfg, llm: sanitizeLlmConfig(cfg.llm) } });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/provider/test') {
        const body = await readJsonBody(req);
        const existing = agent.getConfig().llm;
        const candidate = ProviderConfigSchema.parse({
          ...existing,
          ...body,
          apiKey:
            typeof body.apiKey === 'string' && body.apiKey.trim()
              ? body.apiKey.trim()
              : existing.apiKey,
        });
        const result = await testProviderConnection(candidate);
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/reset') {
        const body = await readJsonBody(req);
        const turn = await agent.reset({ loadDemo: Boolean(body.loadDemo) });
        sendJson(res, 200, turn);
        return;
      }

      if (method === 'GET' && url.pathname === '/api/export') {
        await agent.init();
        const state = agent.getState();
        const githubIssuesJson = state.tasks
          ? JSON.stringify(renderGitHubIssues(state.tasks), null, 2)
          : '[]';
        sendJson(res, 200, {
          handoffMarkdown: buildHandoffMarkdown(agent),
          githubIssuesJson,
        });
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${url.pathname}` });
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };
}

export async function startWebServer(
  options: StartWebServerOptions,
): Promise<RunningWebServer> {
  const projectDir = path.resolve(options.projectDir);
  let baseConfig;
  try {
    baseConfig = await loadProjectConfig(projectDir);
  } catch {
    baseConfig = ProjectConfigSchema.parse({
      projectName: path.basename(projectDir) || 'SpecForge',
      llm: {
        provider: options.provider ?? 'mock',
        model: options.model ?? 'specforge-demo-v1',
      },
    });
  }

  const config = {
    ...baseConfig,
    llm: {
      ...baseConfig.llm,
      provider: options.provider ?? baseConfig.llm.provider,
      model: options.model ?? baseConfig.llm.model,
    },
  };

  const agent = new SpecForgeAgent({ projectDir, config });
  if (options.loadDemo) {
    await agent.reset({ loadDemo: true });
  } else {
    await agent.init();
  }

  const host = options.host ?? '127.0.0.1';
  const requestedPort = options.port ?? 4173;
  const server = http.createServer(createWebRequestHandler(agent));

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : requestedPort;
  const url = `http://${host}:${port}`;

  return {
    server,
    url,
    port,
    agent,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
