import { z } from 'zod';

export const PlaybookTypeSchema = z.enum([
  'b2b-saas',
  'api-devtool',
  'ai-agent',
  'internal-tool',
]);
export type PlaybookType = z.infer<typeof PlaybookTypeSchema>;

export const GrillBranchIdSchema = z.enum([
  'premise',
  'scope',
  'solution-space',
  'edge-cases',
  'verification',
]);
export type GrillBranchId = z.infer<typeof GrillBranchIdSchema>;

export const DecisionStatusSchema = z.enum(['open', 'resolved', 'deferred']);
export type DecisionStatus = z.infer<typeof DecisionStatusSchema>;

export const DecisionNodeSchema = z.object({
  id: z.string().regex(/^DEC-\d{3,}$/, 'Decision ID must match DEC-001 format'),
  branch: GrillBranchIdSchema,
  principle: z.string().min(2),
  question: z.string().min(8),
  rationale: z.string().min(5),
  recommendedOption: z.string().min(3),
  alternativeOption: z.string().min(3),
  dependsOn: z.array(z.string().regex(/^DEC-\d{3,}$/)).default([]),
  status: DecisionStatusSchema.default('open'),
  chosenAnswer: z.string().optional(),
  linkedReqIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).default([]),
});
export type DecisionNode = z.infer<typeof DecisionNodeSchema>;

export const GrillTreeOutputSchema = z.object({
  playbook: PlaybookTypeSchema,
  playbookReason: z.string().min(8),
  decisions: z.array(DecisionNodeSchema).min(3).max(8),
});
export type GrillTreeOutput = z.infer<typeof GrillTreeOutputSchema>;

export const GrillSessionSchema = z.object({
  playbook: PlaybookTypeSchema,
  playbookReason: z.string().min(5),
  draftLocked: z.boolean(),
  decisions: z.array(DecisionNodeSchema),
  updatedAt: z.string(),
});
export type GrillSession = z.infer<typeof GrillSessionSchema>;

export const SlopFindingSchema = z.object({
  location: z.string(),
  term: z.string(),
  excerpt: z.string(),
  suggestion: z.string(),
});
export type SlopFinding = z.infer<typeof SlopFindingSchema>;

export const ReadinessCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  principle: z.string(),
  passed: z.boolean(),
  detail: z.string(),
});
export type ReadinessCheck = z.infer<typeof ReadinessCheckSchema>;

export const UnslopAuditReportSchema = z.object({
  readyForDev: z.boolean(),
  score: z.number().min(0).max(100),
  slopFindings: z.array(SlopFindingSchema),
  readinessChecks: z.array(ReadinessCheckSchema),
});
export type UnslopAuditReport = z.infer<typeof UnslopAuditReportSchema>;
