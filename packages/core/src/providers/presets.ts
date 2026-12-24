import type { ApiFormat, ProviderConfig, ProviderName } from '../schemas/state.js';

export interface ApiFormatMetadata {
  id: ApiFormat;
  label: string;
  endpointShape: string;
  authScheme: string;
  defaultBaseUrl: string;
  defaultEnvVar: string;
  defaultProvider: ProviderName;
  description: string;
}

export interface ProviderPreset {
  id: string;
  label: string;
  apiFormat: ApiFormat;
  provider: ProviderName;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  apiKeyEnv: string;
  requiresKey: boolean;
  notes?: string;
}

export const API_FORMAT_CATALOG: ApiFormatMetadata[] = [
  {
    id: 'openai-chat',
    label: 'OpenAI Chat Completions',
    endpointShape: 'POST /v1/chat/completions',
    authScheme: 'Authorization: Bearer <key>',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultEnvVar: 'OPENAI_API_KEY',
    defaultProvider: 'openai',
    description: 'Universal OpenAI Chat format used by OpenAI, DeepSeek, Qwen, Kimi, Zhipu, OpenRouter, Groq, vLLM, and LM Studio.',
  },
  {
    id: 'openai-responses',
    label: 'OpenAI Responses API',
    endpointShape: 'POST /v1/responses',
    authScheme: 'Authorization: Bearer <key>',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultEnvVar: 'OPENAI_API_KEY',
    defaultProvider: 'openai-responses',
    description: 'Newer OpenAI Responses protocol for reasoning and agentic models (o3, o4-mini, gpt-5 series).',
  },
  {
    id: 'gemini',
    label: 'Google Gemini API',
    endpointShape: 'POST /v1beta/models/{model}:generateContent',
    authScheme: 'x-goog-api-key: <key>',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultEnvVar: 'GOOGLE_GENERATIVE_AI_API_KEY',
    defaultProvider: 'google',
    description: 'Google AI Studio / Gemini Developer API.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Messages API',
    endpointShape: 'POST /v1/messages',
    authScheme: 'x-api-key: <key> + anthropic-version',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultEnvVar: 'ANTHROPIC_API_KEY',
    defaultProvider: 'anthropic',
    description: 'Native Anthropic Claude API and Claude-compatible proxies/gateways.',
  },
  {
    id: 'azure-openai',
    label: 'Azure OpenAI API',
    endpointShape: 'POST /openai/deployments/{deployment}/chat/completions?api-version=...',
    authScheme: 'api-key: <key>',
    defaultBaseUrl: 'https://<resource>.openai.azure.com',
    defaultEnvVar: 'AZURE_OPENAI_API_KEY',
    defaultProvider: 'azure-openai',
    description: 'Enterprise Azure OpenAI deployment endpoint with explicit api-version.',
  },
  {
    id: 'vertex-ai',
    label: 'Google Vertex AI',
    endpointShape: 'POST /v1/projects/{project}/locations/{loc}/publishers/google/models/{model}:generateContent',
    authScheme: 'Authorization: Bearer <gcp-oauth-token>',
    defaultBaseUrl: 'https://us-central1-aiplatform.googleapis.com',
    defaultEnvVar: 'GOOGLE_VERTEX_ACCESS_TOKEN',
    defaultProvider: 'vertex-ai',
    description: 'Enterprise Google Cloud Vertex AI Gemini endpoint.',
  },
  {
    id: 'bedrock-converse',
    label: 'AWS Bedrock Converse',
    endpointShape: 'POST /model/{modelId}/converse',
    authScheme: 'AWS SigV4 (HMAC-SHA256)',
    defaultBaseUrl: 'https://bedrock-runtime.us-east-1.amazonaws.com',
    defaultEnvVar: 'AWS_ACCESS_KEY_ID',
    defaultProvider: 'bedrock-converse',
    description: 'Enterprise AWS Bedrock Converse API signed with native AWS SigV4.',
  },
  {
    id: 'ollama-native',
    label: 'Ollama Native API',
    endpointShape: 'POST /api/chat',
    authScheme: 'None (local)',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    defaultEnvVar: 'OLLAMA_API_KEY',
    defaultProvider: 'ollama-native',
    description: 'Local Ollama native chat endpoint supporting num_ctx and keep_alive.',
  },
  {
    id: 'mock',
    label: 'Mock / Zero-Key Demo',
    endpointShape: 'In-memory simulator',
    authScheme: 'None',
    defaultBaseUrl: '',
    defaultEnvVar: '',
    defaultProvider: 'mock',
    description: 'Built-in deterministic simulator for instant demos and offline CI.',
  },
];

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'mock',
    label: 'Mock Demo (Zero-Key)',
    apiFormat: 'mock',
    provider: 'mock',
    baseUrl: '',
    defaultModel: 'specforge-demo-v1',
    suggestedModels: ['specforge-demo-v1'],
    apiKeyEnv: '',
    requiresKey: false,
  },
  {
    id: 'google',
    label: 'Google Gemini (AI Studio)',
    apiFormat: 'gemini',
    provider: 'google',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-pro',
    suggestedModels: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    apiKeyEnv: 'GOOGLE_GENERATIVE_AI_API_KEY',
    requiresKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI (Chat Completions)',
    apiFormat: 'openai-chat',
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o',
    suggestedModels: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1'],
    apiKeyEnv: 'OPENAI_API_KEY',
    requiresKey: true,
  },
  {
    id: 'openai-responses',
    label: 'OpenAI (Responses API)',
    apiFormat: 'openai-responses',
    provider: 'openai-responses',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'o3-mini',
    suggestedModels: ['o3-mini', 'o4-mini', 'o3', 'gpt-4.1'],
    apiKeyEnv: 'OPENAI_API_KEY',
    requiresKey: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    apiFormat: 'anthropic',
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-7-sonnet-latest',
    suggestedModels: ['claude-3-7-sonnet-latest', 'claude-sonnet-4-20250514', 'claude-3-5-haiku-latest'],
    apiKeyEnv: 'ANTHROPIC_API_KEY',
    requiresKey: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    requiresKey: true,
  },
  {
    id: 'qwen',
    label: 'Qwen (Alibaba DashScope)',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-max',
    suggestedModels: ['qwen-max', 'qwen-plus', 'qwen2.5-coder-32b-instruct'],
    apiKeyEnv: 'DASHSCOPE_API_KEY',
    requiresKey: true,
  },
  {
    id: 'kimi',
    label: 'Kimi (Moonshot AI)',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-32k',
    suggestedModels: ['moonshot-v1-32k', 'moonshot-v1-128k', 'kimi-k2-0711-preview'],
    apiKeyEnv: 'MOONSHOT_API_KEY',
    requiresKey: true,
  },
  {
    id: 'zhipu',
    label: 'Zhipu GLM',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-plus',
    suggestedModels: ['glm-4-plus', 'glm-4-air'],
    apiKeyEnv: 'ZHIPU_API_KEY',
    requiresKey: true,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-pro',
    suggestedModels: ['google/gemini-2.5-pro', 'anthropic/claude-3.7-sonnet', 'openai/gpt-4o'],
    apiKeyEnv: 'OPENROUTER_API_KEY',
    requiresKey: true,
  },
  {
    id: 'groq',
    label: 'Groq',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'qwen-qwq-32b'],
    apiKeyEnv: 'GROQ_API_KEY',
    requiresKey: true,
  },
  {
    id: 'azure-openai',
    label: 'Azure OpenAI',
    apiFormat: 'azure-openai',
    provider: 'azure-openai',
    baseUrl: 'https://my-resource.openai.azure.com',
    defaultModel: 'gpt-4o',
    suggestedModels: ['gpt-4o', 'gpt-4o-mini'],
    apiKeyEnv: 'AZURE_OPENAI_API_KEY',
    requiresKey: true,
    notes: 'Set your Azure resource URL, deployment name, and api-version.',
  },
  {
    id: 'vertex-ai',
    label: 'Google Vertex AI',
    apiFormat: 'vertex-ai',
    provider: 'vertex-ai',
    baseUrl: 'https://us-central1-aiplatform.googleapis.com',
    defaultModel: 'gemini-2.5-pro',
    suggestedModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    apiKeyEnv: 'GOOGLE_VERTEX_ACCESS_TOKEN',
    requiresKey: true,
    notes: 'Set GCP projectId, location, and an OAuth2 access token (e.g. from gcloud auth print-access-token).',
  },
  {
    id: 'bedrock-converse',
    label: 'AWS Bedrock Converse',
    apiFormat: 'bedrock-converse',
    provider: 'bedrock-converse',
    baseUrl: 'https://bedrock-runtime.us-east-1.amazonaws.com',
    defaultModel: 'anthropic.claude-3-7-sonnet-20250219-v1:0',
    suggestedModels: [
      'anthropic.claude-3-7-sonnet-20250219-v1:0',
      'us.anthropic.claude-3-5-sonnet-20241022-v2:0',
      'amazon.nova-pro-v1:0',
    ],
    apiKeyEnv: 'AWS_ACCESS_KEY_ID',
    requiresKey: true,
    notes: 'Signed natively with AWS SigV4 (region + accessKeyId + secretAccessKey).',
  },
  {
    id: 'ollama-native',
    label: 'Ollama (Native /api/chat)',
    apiFormat: 'ollama-native',
    provider: 'ollama-native',
    baseUrl: 'http://127.0.0.1:11434',
    defaultModel: 'llama3.1',
    suggestedModels: ['llama3.1', 'qwen2.5-coder:14b', 'deepseek-r1:14b'],
    apiKeyEnv: '',
    requiresKey: false,
    notes: 'Supports native Ollama options (num_ctx, keep_alive).',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio / Local vLLM',
    apiFormat: 'openai-chat',
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: 'local-model',
    suggestedModels: ['local-model'],
    apiKeyEnv: 'OPENAI_COMPATIBLE_API_KEY',
    requiresKey: false,
  },
];

export function resolveApiFormat(config: ProviderConfig): ApiFormat {
  if (config.apiFormat) return config.apiFormat;
  switch (config.provider) {
    case 'mock':
      return 'mock';
    case 'google':
      return 'gemini';
    case 'openai':
    case 'openai-compatible':
      return 'openai-chat';
    case 'openai-responses':
      return 'openai-responses';
    case 'anthropic':
      return 'anthropic';
    case 'azure-openai':
      return 'azure-openai';
    case 'vertex-ai':
      return 'vertex-ai';
    case 'bedrock-converse':
      return 'bedrock-converse';
    case 'ollama-native':
      return 'ollama-native';
  }
}
