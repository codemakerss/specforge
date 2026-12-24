import { z } from 'zod';
import { FeedbackSignalSchema } from './signals.js';
import { DiscoveryOutputSchema } from './insights.js';
import { RequirementsOutputSchema } from './requirements.js';
import { ClarifyingAnswerSchema, ProductRequirementsDocSchema } from './prd.js';
import { SoftwareDesignDocSchema } from './sdd.js';
import { TaskBreakdownOutputSchema } from './tasks.js';
import { CritiqueReportSchema } from './critique.js';
import { GrillSessionSchema } from './grill.js';

export const STAGE_ORDER = [
  'discovery',
  'requirements',
  'prd',
  'sdd',
  'tasks',
] as const;

export const StageIdSchema = z.enum(STAGE_ORDER);
export type StageId = z.infer<typeof StageIdSchema>;

export const ProviderNameSchema = z.enum([
  'google',
  'openai',
  'openai-responses',
  'anthropic',
  'openai-compatible',
  'azure-openai',
  'vertex-ai',
  'bedrock-converse',
  'ollama-native',
  'mock',
]);
export type ProviderName = z.infer<typeof ProviderNameSchema>;

export const ApiFormatSchema = z.enum([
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
export type ApiFormat = z.infer<typeof ApiFormatSchema>;

export const ProviderConfigSchema = z.object({
  provider: ProviderNameSchema.default('google'),
  apiFormat: ApiFormatSchema.optional(),
  preset: z.string().optional(),
  model: z.string().default('gemini-2.5-pro'),
  baseUrl: z.string().optional(),
  apiKeyEnv: z.string().optional(),
  /** Runtime-only session API key — stripped automatically before saving specforge.config.json. */
  apiKey: z.string().optional(),
  headers: z.record(z.string()).optional(),
  temperature: z.number().min(0).max(1).default(0.2),
  azure: z
    .object({
      deployment: z.string().optional(),
      apiVersion: z.string().default('2024-10-21'),
    })
    .optional(),
  vertex: z
    .object({
      projectId: z.string().optional(),
      location: z.string().default('us-central1'),
    })
    .optional(),
  bedrock: z
    .object({
      region: z.string().default('us-east-1'),
      accessKeyId: z.string().optional(),
      secretAccessKey: z.string().optional(),
      sessionToken: z.string().optional(),
    })
    .optional(),
  ollama: z
    .object({
      numCtx: z.number().int().min(512).max(262144).default(16384),
      keepAlive: z.string().default('5m'),
    })
    .optional(),
});
export type ProviderConfig = z.infer<typeof ProviderConfigSchema>;

export const ProjectConfigSchema = z.object({
  projectName: z.string().min(1),
  description: z.string().default(''),
  inputsDir: z.string().default('inputs'),
  outputDir: z.string().default('specs'),
  llm: ProviderConfigSchema.default({}),
  critique: z.object({
    enabled: z.boolean().default(true),
    maxAutoRevisions: z.number().int().min(0).max(3).default(1),
  }).default({}),
  targetStackHint: z.string().optional(),
});

export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;

export const StageStatusSchema = z.enum([
  'pending',
  'in-progress',
  'paused',
  'approved',
]);
export type StageStatus = z.infer<typeof StageStatusSchema>;

export const StageHistoryEntrySchema = z.object({
  stage: StageIdSchema,
  revision: z.number().int().min(1),
  timestamp: z.string(),
  action: z.enum(['draft', 'critique-revision', 'human-revision', 'approved', 'paused']),
  note: z.string().optional(),
});

export const PipelineStateSchema = z.object({
  version: z.literal('1.0'),
  projectName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  stageStatuses: z.record(StageIdSchema, StageStatusSchema),
  signals: z.array(FeedbackSignalSchema).default([]),
  discovery: DiscoveryOutputSchema.optional(),
  requirements: RequirementsOutputSchema.optional(),
  grill: GrillSessionSchema.optional(),
  prdAnswers: z.array(ClarifyingAnswerSchema).default([]),
  prd: ProductRequirementsDocSchema.optional(),
  sddAnswers: z.array(ClarifyingAnswerSchema).default([]),
  sdd: SoftwareDesignDocSchema.optional(),
  tasks: TaskBreakdownOutputSchema.optional(),
  critiques: z.record(StageIdSchema, CritiqueReportSchema).default({}),
  history: z.array(StageHistoryEntrySchema).default([]),
});

export type PipelineState = z.infer<typeof PipelineStateSchema>;
