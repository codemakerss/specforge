import { generateObject, type LanguageModel } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { z } from 'zod';
import type { ProviderConfig } from '../schemas/state.js';
import type { StructuredGenerateParams, StructuredLLMProvider } from './types.js';

function resolveApiKey(config: ProviderConfig, defaultEnvVar: string): string | undefined {
  const envVar = config.apiKeyEnv ?? defaultEnvVar;
  return process.env[envVar];
}

export function buildLanguageModel(config: ProviderConfig): LanguageModel {
  switch (config.provider) {
    case 'google': {
      const apiKey = resolveApiKey(config, 'GOOGLE_GENERATIVE_AI_API_KEY') ?? process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error(
          'Missing Gemini API key. Set GOOGLE_GENERATIVE_AI_API_KEY (or GEMINI_API_KEY) in your environment, or run with --provider mock for zero-key demo mode.',
        );
      }
      const google = createGoogleGenerativeAI({ apiKey });
      return google(config.model);
    }
    case 'openai': {
      const apiKey = resolveApiKey(config, 'OPENAI_API_KEY');
      if (!apiKey) {
        throw new Error(
          'Missing OpenAI API key. Set OPENAI_API_KEY in your environment, or run with --provider mock.',
        );
      }
      const openai = createOpenAI({ apiKey, baseURL: config.baseUrl });
      return openai(config.model);
    }
    case 'anthropic': {
      const apiKey = resolveApiKey(config, 'ANTHROPIC_API_KEY');
      if (!apiKey) {
        throw new Error(
          'Missing Anthropic API key. Set ANTHROPIC_API_KEY in your environment, or run with --provider mock.',
        );
      }
      const anthropic = createAnthropic({ apiKey, baseURL: config.baseUrl });
      return anthropic(config.model);
    }
    case 'openai-compatible': {
      const baseURL = config.baseUrl ?? process.env.OPENAI_COMPATIBLE_BASE_URL ?? 'http://localhost:11434/v1';
      const apiKey = resolveApiKey(config, 'OPENAI_COMPATIBLE_API_KEY') ?? 'ollama';
      const compat = createOpenAICompatible({
        name: 'openai-compatible',
        baseURL,
        apiKey,
      });
      return compat(config.model);
    }
    case 'mock':
      throw new Error('Use createMockProvider() for mock provider mode.');
  }
}

export function createAiSdkProvider(config: ProviderConfig): StructuredLLMProvider {
  const languageModel = buildLanguageModel(config);

  return {
    name: config.provider,
    model: config.model,
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const result = await generateObject({
        model: languageModel,
        schema: params.schema,
        schemaName: params.schemaName,
        system: params.system,
        prompt: params.prompt,
        temperature: params.temperature ?? config.temperature,
      });
      return result.object as z.infer<TSchema>;
    },
  };
}
