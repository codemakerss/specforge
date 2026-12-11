import type { z } from 'zod';

export interface StructuredGenerateParams<TSchema extends z.ZodTypeAny> {
  schema: TSchema;
  schemaName: string;
  system: string;
  prompt: string;
  temperature?: number;
}

export interface StructuredLLMProvider {
  readonly name: string;
  readonly model: string;
  generateStructured<TSchema extends z.ZodTypeAny>(
    params: StructuredGenerateParams<TSchema>,
  ): Promise<z.infer<TSchema>>;
}
