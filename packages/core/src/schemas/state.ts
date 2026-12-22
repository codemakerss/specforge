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
  'anthropic',
  'openai-compatible',
  'mock',
]);
export type ProviderName = z.infer<typeof ProviderNameSchema>;

export const ProviderConfigSchema = z.object({
  provider: ProviderNameSchema.default('google'),
  model: z.string().default('gemini-2.5-pro'),
  baseUrl: z.string().optional(),
  apiKeyEnv: z.string().optional(),
  temperature: z.number().min(0).max(1).default(0.2),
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
