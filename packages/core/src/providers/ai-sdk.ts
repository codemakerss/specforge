import { generateObject, type LanguageModel } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { z } from 'zod';
import type { ProviderConfig } from '../schemas/state.js';
import type { StructuredGenerateParams, StructuredLLMProvider } from './types.js';
import { resolveApiFormat } from './presets.js';

function resolveApiKey(config: ProviderConfig, defaultEnvVar: string): string | undefined {
  if (config.apiKey && config.apiKey.trim()) {
    return config.apiKey.trim();
  }
  const envVar = config.apiKeyEnv || defaultEnvVar;
  return envVar ? process.env[envVar] : undefined;
}

export function supportsAiSdkLanguageModel(config: ProviderConfig): boolean {
  const format = resolveApiFormat(config);
  return (
    format === 'gemini' ||
    format === 'openai-chat' ||
    format === 'openai-responses' ||
    format === 'anthropic'
  );
}

export function buildLanguageModel(config: ProviderConfig): LanguageModel {
  const format = resolveApiFormat(config);

  switch (format) {
    case 'gemini': {
      const apiKey =
        resolveApiKey(config, 'GOOGLE_GENERATIVE_AI_API_KEY') ?? process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error(
          'Missing Gemini API key. Enter an API key in Model Settings, set GOOGLE_GENERATIVE_AI_API_KEY (or GEMINI_API_KEY), or switch to Mock Demo mode.',
        );
      }
      const google = createGoogleGenerativeAI({
        apiKey,
        baseURL: config.baseUrl || undefined,
        headers: config.headers,
      });
      return google(config.model);
    }

    case 'openai-responses': {
      const apiKey = resolveApiKey(config, 'OPENAI_API_KEY');
      if (!apiKey) {
        throw new Error(
          'Missing OpenAI API key for Responses API. Enter an API key in Model Settings or set OPENAI_API_KEY.',
        );
      }
      const openai = createOpenAI({
        apiKey,
        baseURL: config.baseUrl || undefined,
        headers: config.headers,
      });
      return openai.responses(config.model);
    }

    case 'openai-chat': {
      const isCustomCompat =
        config.provider === 'openai-compatible' ||
        (Boolean(config.baseUrl) && !config.baseUrl?.includes('api.openai.com'));

      if (isCustomCompat) {
        const baseURL =
          config.baseUrl || process.env.OPENAI_COMPATIBLE_BASE_URL || 'http://127.0.0.1:11434/v1';
        const apiKey = resolveApiKey(config, 'OPENAI_COMPATIBLE_API_KEY') ?? 'local-no-key';
        const compat = createOpenAICompatible({
          name: config.preset || 'openai-compatible',
          baseURL,
          apiKey,
          headers: config.headers,
        });
        return compat(config.model);
      }

      const apiKey = resolveApiKey(config, 'OPENAI_API_KEY');
      if (!apiKey) {
        throw new Error(
          'Missing OpenAI API key. Enter an API key in Model Settings or set OPENAI_API_KEY.',
        );
      }
      const openai = createOpenAI({
        apiKey,
        baseURL: config.baseUrl || undefined,
        headers: config.headers,
      });
      return openai.chat(config.model);
    }

    case 'anthropic': {
      const apiKey = resolveApiKey(config, 'ANTHROPIC_API_KEY');
      if (!apiKey) {
        throw new Error(
          'Missing Anthropic API key. Enter an API key in Model Settings or set ANTHROPIC_API_KEY.',
        );
      }
      const anthropic = createAnthropic({
        apiKey,
        baseURL: config.baseUrl || undefined,
        headers: config.headers,
      });
      return anthropic(config.model);
    }

    default:
      throw new Error(
        `API format "${format}" uses a native adapter rather than an AI SDK LanguageModel.`,
      );
  }
}

export function createAiSdkProvider(config: ProviderConfig): StructuredLLMProvider {
  const languageModel = buildLanguageModel(config);

  return {
    name: resolveApiFormat(config),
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
