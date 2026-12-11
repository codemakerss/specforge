import { z } from 'zod';

export const ComponentSpecSchema = z.object({
  id: z.string().regex(/^COMP-\d{3,}$/, 'Component ID must match COMP-001 format'),
  name: z.string().min(2),
  responsibility: z.string().min(10),
  technology: z.string().min(2),
  interfaces: z.array(z.string()).min(1),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
});

export type ComponentSpec = z.infer<typeof ComponentSpecSchema>;

export const AdrOptionSchema = z.object({
  name: z.string().min(2),
  pros: z.array(z.string()).min(1),
  cons: z.array(z.string()).min(1),
});

export const ArchitectureDecisionRecordSchema = z.object({
  id: z.string().regex(/^ADR-\d{3,}$/, 'ADR ID must match ADR-001 format'),
  title: z.string().min(3),
  status: z.enum(['accepted', 'proposed']),
  context: z.string().min(10),
  optionsConsidered: z.array(AdrOptionSchema).min(2),
  decision: z.string().min(10),
  consequences: z.string().min(10),
});

export type ArchitectureDecisionRecord = z.infer<typeof ArchitectureDecisionRecordSchema>;

export const ApiContractSchema = z.object({
  id: z.string().regex(/^API-\d{3,}$/, 'API ID must match API-001 format'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'WEBHOOK']),
  path: z.string().min(1),
  summary: z.string().min(5),
  authRequired: z.boolean(),
  requestSchema: z.string().min(2),
  responseSchema: z.string().min(2),
  errorCodes: z.array(z.string()).min(1),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
});

export type ApiContract = z.infer<typeof ApiContractSchema>;

export const DataModelSchema = z.object({
  id: z.string().regex(/^MODEL-\d{3,}$/, 'Data model ID must match MODEL-001 format'),
  name: z.string().min(2),
  description: z.string().min(5),
  fields: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      constraints: z.string(),
    }),
  ).min(1),
  indexes: z.array(z.string()),
  requirementIds: z.array(z.string().regex(/^REQ-\d{3,}$/)).min(1),
});

export type DataModel = z.infer<typeof DataModelSchema>;

export const SoftwareDesignDocSchema = z.object({
  systemOverview: z.string().min(20),
  architectureDiagram: z.string().min(10),
  sequenceDiagram: z.string().min(10),
  techStack: z.array(
    z.object({
      layer: z.string(),
      choice: z.string(),
      rationale: z.string(),
    }),
  ).min(1),
  components: z.array(ComponentSpecSchema).min(1),
  adrs: z.array(ArchitectureDecisionRecordSchema).min(1),
  apiContracts: z.array(ApiContractSchema).min(1),
  dataModels: z.array(DataModelSchema).min(1),
  securityAndPrivacy: z.object({
    authentication: z.string(),
    authorization: z.string(),
    dataProtection: z.string(),
    abuseMitigations: z.array(z.string()).min(1),
  }),
  reliabilityAndFailureModes: z.array(
    z.object({
      failureMode: z.string(),
      impact: z.string(),
      mitigation: z.string(),
    }),
  ).min(1),
  observability: z.object({
    logging: z.string(),
    metrics: z.array(z.string()).min(1),
    alerts: z.array(z.string()).min(1),
  }),
  deploymentStrategy: z.string().min(10),
});

export type SoftwareDesignDoc = z.infer<typeof SoftwareDesignDocSchema>;
