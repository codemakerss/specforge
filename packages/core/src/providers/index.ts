import type { ProviderConfig } from '../schemas/state.js';
import type { StructuredLLMProvider } from './types.js';
import { createAiSdkProvider } from './ai-sdk.js';
import { createMockProvider, type MockProviderOptions } from './mock.js';

export type { StructuredLLMProvider, StructuredGenerateParams } from './types.js';
export { createAiSdkProvider, buildLanguageModel } from './ai-sdk.js';
export { createMockProvider, type MockProviderOptions } from './mock.js';

export function createProvider(
  config: ProviderConfig,
  mockOptions?: MockProviderOptions,
): StructuredLLMProvider {
  if (config.provider === 'mock') {
    return createMockProvider(mockOptions);
  }
  return createAiSdkProvider(config);
}
