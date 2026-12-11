import { z } from 'zod';

export const SignalSourceTypeSchema = z.enum([
  'interview',
  'ticket',
  'survey',
  'review',
  'forum',
  'analytics',
  'note',
]);

export type SignalSourceType = z.infer<typeof SignalSourceTypeSchema>;

export const FeedbackSignalSchema = z.object({
  id: z.string().regex(/^SIG-\d{3,}$/, 'Signal ID must match SIG-001 format'),
  sourceFile: z.string().min(1),
  sourceType: SignalSourceTypeSchema,
  author: z.string().optional(),
  segment: z.string().optional(),
  content: z.string().min(1),
  metadata: z.record(z.string()).optional(),
});

export type FeedbackSignal = z.infer<typeof FeedbackSignalSchema>;
