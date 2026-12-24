import { z } from 'zod';
import type { ApiFormat, ProviderConfig } from '../schemas/state.js';
import type { StructuredLLMProvider } from './types.js';
import { createAiSdkProvider, supportsAiSdkLanguageModel, buildLanguageModel } from './ai-sdk.js';
import { createMockProvider, type MockProviderOptions } from './mock.js';
import {
  createAzureOpenAiProvider,
  createBedrockConverseProvider,
  createOllamaNativeProvider,
  createVertexAiProvider,
  signAwsSigV4Request,
  type FetchLike,
} from './native-adapters.js';
import {
  API_FORMAT_CATALOG,
  PROVIDER_PRESETS,
  resolveApiFormat,
  type ApiFormatMetadata,
  type ProviderPreset,
} from './presets.js';

export type { StructuredLLMProvider, StructuredGenerateParams } from './types.js';
export { createAiSdkProvider, buildLanguageModel, supportsAiSdkLanguageModel };
export { createMockProvider, type MockProviderOptions };
export {
  createAzureOpenAiProvider,
  createVertexAiProvider,
  createBedrockConverseProvider,
  createOllamaNativeProvider,
  signAwsSigV4Request,
  type FetchLike,
};
export {
  API_FORMAT_CATALOG,
  PROVIDER_PRESETS,
  resolveApiFormat,
  type ApiFormatMetadata,
  type ProviderPreset,
};

export interface ConnectionTestResult {
  ok: boolean;
  apiFormat: ApiFormat;
  model: string;
  latencyMs: number;
  message: string;
}

export function createProvider(
  config: ProviderConfig,
  mockOptions?: MockProviderOptions,
  fetchImpl?: FetchLike,
): StructuredLLMProvider {
  const format = resolveApiFormat(config);
  switch (format) {
    case 'mock':
      return createMockProvider(mockOptions);
    case 'azure-openai':
      return createAzureOpenAiProvider(config, fetchImpl);
    case 'vertex-ai':
      return createVertexAiProvider(config, fetchImpl);
    case 'bedrock-converse':
      return createBedrockConverseProvider(config, fetchImpl);
    case 'ollama-native':
      return createOllamaNativeProvider(config, fetchImpl);
    default:
      return createAiSdkProvider(config);
  }
}

const PingSchema = z.object({
  status: z.string(),
});

export async function testProviderConnection(
  config: ProviderConfig,
  fetchImpl?: FetchLike,
): Promise<ConnectionTestResult> {
  const apiFormat = resolveApiFormat(config);
  const start = Date.now();

  if (apiFormat === 'mock') {
    return {
      ok: true,
      apiFormat,
      model: config.model,
      latencyMs: Date.now() - start,
      message: 'Mock Demo provider is ready locally (zero API key required).',
    };
  }

  try {
    const provider = createProvider(config, undefined, fetchImpl);
    const res = await provider.generateStructured({
      schema: PingSchema,
      schemaName: 'PingResponse',
      system: 'Return JSON {"status":"ok"} to confirm connectivity.',
      prompt: 'Ping',
      temperature: 0,
    });
    return {
      ok: true,
      apiFormat,
      model: config.model,
      latencyMs: Date.now() - start,
      message: `Connected via ${apiFormat} (${config.model}) -> status="${res.status}".`,
    };
  } catch (error) {
    return {
      ok: false,
      apiFormat,
      model: config.model,
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
