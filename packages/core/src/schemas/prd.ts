import { z } from 'zod';

export const ClarifyingQuestionSchema = z.object({
  id: z.string().regex(/^Q-\d{2,}$/),
  question: z.string().min(5),
  rationale: z.string().min(5),
  defaultAssumption: z.string().min(3),
  relatedIds: z.array(z.string()).default([]),
});

export type ClarifyingQuestion = z.infer<typeof ClarifyingQuestionSchema>;

export const ClarifyingQuestionsOutputSchema = z.object({
  questions: z.array(ClarifyingQuestionSchema).min(1).max(6),
});

export const ClarifyingAnswerSchema = z.object({
  questionId: z.string(),
  question: z.string(),
  answer: z.string(),
});

export type ClarifyingAnswer = z.infer<typeof ClarifyingAnswerSchema>;

export const SuccessMetricSchema = z.object({
  name: z.string().min(2),
  type: z.enum(['north-star', 'supporting', 'guardrail']),
  target: z.string().min(2),
  measurementMethod: z.string().min(5),
});

export const UserFlowSchema = z.object({
  name: z.string().min(2),
  actor: z.string().min(2),
  description: z.string().min(5),
  mermaidDiagram: z.string().min(10),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
});

export const FunctionalSpecItemSchema = z.object({
  requirementId: z.string().regex(/^REQ-\d{3,}$/),
  userStory: z.string().min(10),
  uxNotes: z.string().min(5),
  edgeCases: z.array(z.string().min(3)).min(1),
});

export const ReleaseMilestoneSchema = z.object({
  phase: z.string().min(2),
  goal: z.string().min(5),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
});

export const ProductRequirementsDocSchema = z.object({
  productName: z.string().min(2),
  tagline: z.string().min(5),
  executiveSummary: z.string().min(20),
  problemStatement: z.string().min(20),
  targetPersonas: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      painPoints: z.array(z.string()).min(1),
    }),
  ).min(1),
  goals: z.array(z.string().min(5)).min(1),
  nonGoals: z.array(z.string().min(5)).min(1),
  successMetrics: z.array(SuccessMetricSchema).min(1),
  userFlows: z.array(UserFlowSchema).min(1),
  functionalScope: z.array(FunctionalSpecItemSchema).min(1),
  nonFunctionalRequirements: z.array(
    z.object({
      requirementId: z.string().regex(/^REQ-\d{3,}$/),
      category: z.string(),
      specification: z.string(),
    }),
  ),
  releasePlan: z.array(ReleaseMilestoneSchema).min(1),
  answeredQuestions: z.array(ClarifyingAnswerSchema),
  risksAndAssumptions: z.array(
    z.object({
      type: z.enum(['risk', 'assumption']),
      statement: z.string(),
      mitigation: z.string(),
    }),
  ),
});

export type ProductRequirementsDoc = z.infer<typeof ProductRequirementsDocSchema>;
