import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  API_FORMAT_CATALOG,
  PROVIDER_PRESETS,
  ProjectConfigSchema,
  ProviderConfigSchema,
  createProvider,
  resolveApiFormat,
  saveProjectConfig,
  signAwsSigV4Request,
  testProviderConnection,
  type FetchLike,
} from '../src/index.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

const SimpleSchema = z.object({ status: z.string() });

describe('Multi-format LLM Provider layer (all 9 API formats)', () => {
  it('registers all 9 API formats and 16 provider presets', () => {
    expect(API_FORMAT_CATALOG.map((f) => f.id)).toEqual([
      'openai-chat',
      'openai-responses',
      'gemini',
      'anthropic',
      'azure-openai',
      'vertex-ai',
      'bedrock-converse',
      'ollama-native',
      'mock',
    ]);
    expect(PROVIDER_PRESETS.length).toBeGreaterThanOrEqual(16);
    expect(
      resolveApiFormat(ProviderConfigSchema.parse({ provider: 'google', model: 'gemini-2.5-pro' })),
    ).toBe('gemini');
    expect(
      resolveApiFormat(
        ProviderConfigSchema.parse({ provider: 'openai-responses', model: 'o3-mini' }),
      ),
    ).toBe('openai-responses');
  });

  it('calls Azure OpenAI deployment endpoint with api-key header and api-version', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    const mockFetch: FetchLike = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"status":"azure-ok"}' } }] }),
        { status: 200 },
      );
    };

    const config = ProviderConfigSchema.parse({
      provider: 'azure-openai',
      apiFormat: 'azure-openai',
      model: 'gpt-4o',
      baseUrl: 'https://my-org.openai.azure.com',
      apiKey: 'az-secret-123',
      azure: { deployment: 'gpt4o-prod', apiVersion: '2024-10-21' },
    });

    const provider = createProvider(config, undefined, mockFetch);
    const out = await provider.generateStructured({
      schema: SimpleSchema,
      schemaName: 'Ping',
      system: 'ping',
      prompt: 'ping',
    });

    expect(out.status).toBe('azure-ok');
    expect(capturedUrl).toBe(
      'https://my-org.openai.azure.com/openai/deployments/gpt4o-prod/chat/completions?api-version=2024-10-21',
    );
    expect(capturedHeaders['api-key']).toBe('az-secret-123');
  });

  it('calls Google Vertex AI generateContent endpoint with Bearer token', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    const mockFetch: FetchLike = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"status":"vertex-ok"}' }] } }],
        }),
        { status: 200 },
      );
    };

    const config = ProviderConfigSchema.parse({
      provider: 'vertex-ai',
      apiFormat: 'vertex-ai',
      model: 'gemini-2.5-pro',
      apiKey: 'ya29.fake-oauth-token',
      vertex: { projectId: 'my-gcp-proj', location: 'us-central1' },
    });

    const res = await testProviderConnection(config, mockFetch);
    expect(res.ok).toBe(true);
    expect(res.message).toContain('vertex-ok');
    expect(capturedUrl).toBe(
      'https://us-central1-aiplatform.googleapis.com/v1/projects/my-gcp-proj/locations/us-central1/publishers/google/models/gemini-2.5-pro:generateContent',
    );
    expect(capturedHeaders.Authorization).toBe('Bearer ya29.fake-oauth-token');
  });

  it('signs AWS Bedrock Converse requests with valid SigV4 Authorization headers', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    const mockFetch: FetchLike = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({ output: { message: { content: [{ text: '{"status":"bedrock-ok"}' }] } } }),
        { status: 200 },
      );
    };

    const config = ProviderConfigSchema.parse({
      provider: 'bedrock-converse',
      apiFormat: 'bedrock-converse',
      model: 'anthropic.claude-3-7-sonnet-20250219-v1:0',
      bedrock: {
        region: 'us-west-2',
        accessKeyId: 'AKIAEXAMPLE12345',
        secretAccessKey: 'super-secret-key',
      },
    });

    const res = await testProviderConnection(config, mockFetch);
    expect(res.ok).toBe(true);
    expect(capturedUrl).toBe(
      'https://bedrock-runtime.us-west-2.amazonaws.com/model/anthropic.claude-3-7-sonnet-20250219-v1%3A0/converse',
    );
    expect(capturedHeaders.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE12345\/\d{8}\/us-west-2\/bedrock\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    );

    // Deterministic SigV4 smoke check
    const fixedHeaders = signAwsSigV4Request({
      method: 'POST',
      url: new URL('https://bedrock-runtime.us-east-1.amazonaws.com/model/test/converse'),
      region: 'us-east-1',
      service: 'bedrock',
      body: '{}',
      accessKeyId: 'AKIA',
      secretAccessKey: 'SECRET',
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(fixedHeaders['x-amz-date']).toBe('20260101T000000Z');
  });

  it('calls Ollama Native /api/chat with num_ctx and keep_alive', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};
    const mockFetch: FetchLike = async (url, init) => {
      capturedUrl = String(url);
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ message: { content: '```json\n{"status":"ollama-ok"}\n```' } }),
        { status: 200 },
      );
    };

    const config = ProviderConfigSchema.parse({
      provider: 'ollama-native',
      apiFormat: 'ollama-native',
      model: 'qwen2.5-coder:14b',
      baseUrl: 'http://127.0.0.1:11434',
      ollama: { numCtx: 32768, keepAlive: '10m' },
    });

    const res = await testProviderConnection(config, mockFetch);
    expect(res.ok).toBe(true);
    expect(capturedUrl).toBe('http://127.0.0.1:11434/api/chat');
    expect(capturedBody.keep_alive).toBe('10m');
    expect((capturedBody.options as { num_ctx: number }).num_ctx).toBe(32768);
  });

  it('strips runtime API keys and AWS secrets before saving specforge.config.json', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'specforge-sec-'));
    tempDirs.push(dir);
    const config = ProjectConfigSchema.parse({
      projectName: 'SecretCheck',
      llm: {
        provider: 'bedrock-converse',
        apiFormat: 'bedrock-converse',
        model: 'test-model',
        apiKey: 'DO_NOT_LEAK_KEY',
        bedrock: {
          region: 'us-east-1',
          accessKeyId: 'DO_NOT_LEAK_AKIA',
          secretAccessKey: 'DO_NOT_LEAK_SECRET',
        },
      },
    });
    const configPath = await saveProjectConfig(dir, config);
    const raw = await readFile(configPath, 'utf-8');
    expect(raw).not.toContain('DO_NOT_LEAK');
  });
});
