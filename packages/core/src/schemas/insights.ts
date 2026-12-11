import { z } from 'zod';

export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export type Severity = z.infer<typeof SeveritySchema>;

export const CustomerInsightSchema = z.object({
  id: z.string().regex(/^INS-\d{3,}$/, 'Insight ID must match INS-001 format'),
  title: z.string().min(3),
  problemStatement: z.string().min(10),
  jobToBeDone: z.string().min(10),
  persona: z.string().min(2),
  severity: SeveritySchema,
  frequency: z.enum(['widespread', 'recurring', 'emerging']),
  evidenceQuotes: z.array(z.string().min(5)).min(1),
  signalIds: z.array(z.string().regex(/^SIG-\d{3,}$/)).min(1),
  confidence: z.number().min(0).max(1),
});

export type CustomerInsight = z.infer<typeof CustomerInsightSchema>;

export const DiscoveryOutputSchema = z.object({
  productContextSummary: z.string().min(10),
  primaryPersonas: z.array(
    z.object({
      name: z.string().min(2),
      role: z.string().min(2),
      primaryGoal: z.string().min(5),
      topFrustration: z.string().min(5),
    }),
  ).min(1),
  insights: z.array(CustomerInsightSchema).min(1),
  researchGaps: z.array(z.string()),
});

export type DiscoveryOutput = z.infer<typeof DiscoveryOutputSchema>;
