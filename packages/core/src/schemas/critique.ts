import { z } from 'zod';

export const CriticPersonaSchema = z.enum([
  'staff-engineer',
  'security-privacy',
  'ux-advocate',
]);

export type CriticPersona = z.infer<typeof CriticPersonaSchema>;

export const CritiqueSeveritySchema = z.enum(['blocker', 'warning', 'suggestion']);
export type CritiqueSeverity = z.infer<typeof CritiqueSeveritySchema>;

export const CritiqueFindingSchema = z.object({
  persona: CriticPersonaSchema,
  severity: CritiqueSeveritySchema,
  targetId: z.string().optional(),
  issue: z.string().min(5),
  recommendation: z.string().min(5),
});

export type CritiqueFinding = z.infer<typeof CritiqueFindingSchema>;

export const CritiqueReportSchema = z.object({
  stage: z.enum(['discovery', 'requirements', 'prd', 'sdd', 'tasks']),
  overallScore: z.number().min(1).max(10),
  summary: z.string().min(10),
  findings: z.array(CritiqueFindingSchema),
  approvedForGate: z.boolean(),
});

export type CritiqueReport = z.infer<typeof CritiqueReportSchema>;
