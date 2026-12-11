import { z } from 'zod';

export const ImplementationTaskSchema = z.object({
  id: z.string().regex(/^TASK-\d{3,}$/, 'Task ID must match TASK-001 format'),
  title: z.string().min(5),
  milestone: z.string().min(2),
  summary: z.string().min(10),
  category: z.enum(['backend', 'frontend', 'data', 'infra', 'integration', 'testing']),
  effort: z.enum(['XS', 'S', 'M', 'L']),
  dependsOn: z.array(z.string().regex(/^TASK-\d{3,}$/)),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
  componentIds: z.array(z.string().regex(/^COMP-\d{3,}$/)).min(1),
  apiIds: z.array(z.string().regex(/^API-\d{3,}$/)),
  modelIds: z.array(z.string().regex(/^MODEL-\d{3,}$/)),
  implementationNotes: z.array(z.string()).min(1),
  acceptanceChecks: z.array(z.string()).min(1),
  suggestedFiles: z.array(z.string()).min(1),
  codingAgentPrompt: z.string().min(20),
});

export type ImplementationTask = z.infer<typeof ImplementationTaskSchema>;

export const TaskBreakdownOutputSchema = z.object({
  executionStrategy: z.string().min(10),
  tasks: z.array(ImplementationTaskSchema).min(1),
});

export type TaskBreakdownOutput = z.infer<typeof TaskBreakdownOutputSchema>;
