import { z } from 'zod';

export const RequirementTypeSchema = z.enum(['functional', 'non-functional']);
export type RequirementType = z.infer<typeof RequirementTypeSchema>;

export const PrioritySchema = z.enum([
  'must-have',
  'should-have',
  'could-have',
  'wont-have',
]);
export type Priority = z.infer<typeof PrioritySchema>;

export const RiceScoreSchema = z.object({
  reach: z.number().min(1).max(10),
  impact: z.number().min(1).max(10),
  confidence: z.number().min(0.1).max(1),
  effort: z.number().min(1).max(10),
  score: z.number().min(0),
});

export const SolutionOptionSchema = z.object({
  title: z.string().min(2),
  summary: z.string().min(5),
  pros: z.array(z.string()).min(1),
  cons: z.array(z.string()).min(1),
  selected: z.boolean(),
});

export const AcceptanceCriterionSchema = z.object({
  given: z.string().min(3),
  when: z.string().min(3),
  then: z.string().min(3),
});

export const RequirementSchema = z.object({
  id: z.string().regex(/^REQ-\d{3,}$/, 'Requirement ID must match REQ-001 format'),
  title: z.string().min(3),
  description: z.string().min(10),
  type: RequirementTypeSchema,
  priority: PrioritySchema,
  rice: RiceScoreSchema,
  solutionOptions: z.array(SolutionOptionSchema).min(1),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema).min(1),
  insightIds: z.array(z.string().regex(/^INS-\d{3,}$/)),
  pmOverrideReason: z.string().optional(),
});

export type Requirement = z.infer<typeof RequirementSchema>;

export const RequirementsOutputSchema = z.object({
  scopeSummary: z.string().min(10),
  explicitNonGoals: z.array(z.string()).min(1),
  requirements: z.array(RequirementSchema).min(1),
});

export type RequirementsOutput = z.infer<typeof RequirementsOutputSchema>;
