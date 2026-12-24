import crypto from 'node:crypto';
import type { z } from 'zod';
import type { ProviderConfig } from '../schemas/state.js';
import type { StructuredGenerateParams, StructuredLLMProvider } from './types.js';

export type FetchLike = typeof fetch;

function resolveSecret(config: ProviderConfig, defaultEnvVar: string): string | undefined {
  if (config.apiKey && config.apiKey.trim()) return config.apiKey.trim();
  const envVar = config.apiKeyEnv || defaultEnvVar;
  return envVar ? process.env[envVar] : undefined;
}

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  // Strip markdown ```json ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error(`Model did not return valid JSON. Received: ${trimmed.slice(0, 200)}`);
  }
}

function buildJsonSystemPrompt(baseSystem: string, schemaName: string): string {
  return `${baseSystem}\n\nCRITICAL OUTPUT FORMAT: Respond with ONLY a single valid JSON object matching the "${schemaName}" structure. Do not include markdown prose outside the JSON object.`;
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf-8').digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf-8').digest();
}

export function signAwsSigV4Request(params: {
  method: string;
  url: URL;
  region: string;
  service: string;
  body: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  now?: Date;
}): Record<string, string> {
  const now = params.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body);

  const canonicalHeadersList: Array<[string, string]> = [
    ['content-type', 'application/json'],
    ['host', params.url.host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  if (params.sessionToken) {
    canonicalHeadersList.push(['x-amz-security-token', params.sessionToken]);
  }
  canonicalHeadersList.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = canonicalHeadersList.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = canonicalHeadersList.map(([k]) => k).join(';');

  const canonicalUri = params.url.pathname
    .split('/')
    .map((seg) => encodeURIComponent(decodeURIComponent(seg)))
    .join('/');

  const canonicalRequest = [
    params.method.toUpperCase(),
    canonicalUri,
    params.url.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.region}/${params.service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.region);
  const kService = hmacSha256(kRegion, params.service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign, 'utf-8')
    .digest('hex');

  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (params.sessionToken) {
    headers['x-amz-security-token'] = params.sessionToken;
  }
  return headers;
}

/** #5: Azure OpenAI Chat Completions Adapter */
export function createAzureOpenAiProvider(
  config: ProviderConfig,
  fetchImpl: FetchLike = fetch,
): StructuredLLMProvider {
  const apiKey = resolveSecret(config, 'AZURE_OPENAI_API_KEY');
  const baseUrl = (config.baseUrl || process.env.AZURE_OPENAI_ENDPOINT || '').replace(/\/+$/, '');
  const deployment = config.azure?.deployment || config.model;
  const apiVersion = config.azure?.apiVersion || '2024-10-21';

  if (!baseUrl) {
    throw new Error('Missing Azure OpenAI endpoint URL (set baseUrl or AZURE_OPENAI_ENDPOINT).');
  }
  if (!apiKey) {
    throw new Error('Missing Azure OpenAI API key (set apiKey or AZURE_OPENAI_API_KEY).');
  }

  return {
    name: 'azure-openai',
    model: deployment,
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const endpoint = `${baseUrl}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'api-key': apiKey,
          ...(config.headers ?? {}),
        },
        body: JSON.stringify({
          temperature: params.temperature ?? config.temperature,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: buildJsonSystemPrompt(params.system, params.schemaName) },
            { role: 'user', content: params.prompt },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`Azure OpenAI error (${res.status}): ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content ?? '';
      return params.schema.parse(extractJsonObject(text));
    },
  };
}

/** #6: Google Vertex AI Gemini Adapter */
export function createVertexAiProvider(
  config: ProviderConfig,
  fetchImpl: FetchLike = fetch,
): StructuredLLMProvider {
  const token = resolveSecret(config, 'GOOGLE_VERTEX_ACCESS_TOKEN');
  const projectId = config.vertex?.projectId || process.env.GOOGLE_CLOUD_PROJECT || '';
  const location = config.vertex?.location || process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
  const baseUrl = (
    config.baseUrl || `https://${location}-aiplatform.googleapis.com`
  ).replace(/\/+$/, '');

  if (!projectId) {
    throw new Error('Missing Vertex AI projectId (set vertex.projectId or GOOGLE_CLOUD_PROJECT).');
  }
  if (!token) {
    throw new Error(
      'Missing Vertex AI OAuth access token (set apiKey or GOOGLE_VERTEX_ACCESS_TOKEN).',
    );
  }

  return {
    name: 'vertex-ai',
    model: config.model,
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const endpoint = `${baseUrl}/v1/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(config.model)}:generateContent`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(config.headers ?? {}),
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildJsonSystemPrompt(params.system, params.schemaName) }],
          },
          contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: params.temperature ?? config.temperature,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Vertex AI error (${res.status}): ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      return params.schema.parse(extractJsonObject(text));
    },
  };
}

/** #7: AWS Bedrock Converse API Adapter (Native AWS SigV4) */
export function createBedrockConverseProvider(
  config: ProviderConfig,
  fetchImpl: FetchLike = fetch,
): StructuredLLMProvider {
  const region = config.bedrock?.region || process.env.AWS_REGION || 'us-east-1';
  const accessKeyId =
    config.bedrock?.accessKeyId || config.apiKey || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = config.bedrock?.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = config.bedrock?.sessionToken || process.env.AWS_SESSION_TOKEN;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error(
      'Missing AWS Bedrock credentials (set bedrock.accessKeyId & bedrock.secretAccessKey, or AWS_ACCESS_KEY_ID & AWS_SECRET_ACCESS_KEY).',
    );
  }

  const baseUrl = (
    config.baseUrl || `https://bedrock-runtime.${region}.amazonaws.com`
  ).replace(/\/+$/, '');

  return {
    name: 'bedrock-converse',
    model: config.model,
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const endpointUrl = new URL(
        `${baseUrl}/model/${encodeURIComponent(config.model)}/converse`,
      );
      const body = JSON.stringify({
        system: [{ text: buildJsonSystemPrompt(params.system, params.schemaName) }],
        messages: [{ role: 'user', content: [{ text: params.prompt }] }],
        inferenceConfig: {
          temperature: params.temperature ?? config.temperature,
        },
      });

      const signedHeaders = signAwsSigV4Request({
        method: 'POST',
        url: endpointUrl,
        region,
        service: 'bedrock',
        body,
        accessKeyId,
        secretAccessKey,
        sessionToken,
      });

      const res = await fetchImpl(endpointUrl.toString(), {
        method: 'POST',
        headers: {
          ...signedHeaders,
          ...(config.headers ?? {}),
        },
        body,
      });

      if (!res.ok) {
        throw new Error(`AWS Bedrock error (${res.status}): ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        output?: { message?: { content?: Array<{ text?: string }> } };
      };
      const text = data.output?.message?.content?.[0]?.text ?? '';
      return params.schema.parse(extractJsonObject(text));
    },
  };
}

/** #8: Ollama Native API Adapter (POST /api/chat) */
export function createOllamaNativeProvider(
  config: ProviderConfig,
  fetchImpl: FetchLike = fetch,
): StructuredLLMProvider {
  const baseUrl = (config.baseUrl || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(
    /\/+$/,
    '',
  );
  const numCtx = config.ollama?.numCtx ?? 16384;
  const keepAlive = config.ollama?.keepAlive ?? '5m';
  const apiKey = resolveSecret(config, 'OLLAMA_API_KEY');

  return {
    name: 'ollama-native',
    model: config.model,
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const endpoint = `${baseUrl}/api/chat`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          ...(config.headers ?? {}),
        },
        body: JSON.stringify({
          model: config.model,
          stream: false,
          format: 'json',
          keep_alive: keepAlive,
          options: {
            temperature: params.temperature ?? config.temperature,
            num_ctx: numCtx,
          },
          messages: [
            { role: 'system', content: buildJsonSystemPrompt(params.system, params.schemaName) },
            { role: 'user', content: params.prompt },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`Ollama Native error (${res.status}): ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        message?: { content?: string };
      };
      const text = data.message?.content ?? '';
      return params.schema.parse(extractJsonObject(text));
    },
  };
}
