import type { PipelineState } from '../schemas/state.js';

export interface TraceabilityIssue {
  severity: 'error' | 'warning';
  code: string;
  stage: 'discovery' | 'requirements' | 'prd' | 'sdd' | 'tasks';
  sourceId: string;
  message: string;
}

export interface CoverageMetrics {
  signalsReferencedByInsights: number;
  insightsCoveredByRequirements: number;
  mustHaveRequirementsCoveredByPrd: number;
  prdRequirementsCoveredBySdd: number;
  sddComponentsCoveredByTasks: number;
}

export interface TraceabilityMatrixRow {
  requirementId: string;
  title: string;
  priority: string;
  insightIds: string[];
  signalIds: string[];
  inPrd: boolean;
  componentIds: string[];
  apiIds: string[];
  modelIds: string[];
  taskIds: string[];
}

export interface TraceabilityReport {
  passed: boolean;
  errors: TraceabilityIssue[];
  warnings: TraceabilityIssue[];
  coverage: CoverageMetrics;
  matrix: TraceabilityMatrixRow[];
}

function pct(covered: number, total: number): number {
  if (total === 0) return 100;
  return Math.round((covered / total) * 100);
}

function detectTaskCycle(tasks: Array<{ id: string; dependsOn: string[] }>): string[] | null {
  const graph = new Map(tasks.map((t) => [t.id, t.dependsOn]));
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(id: string, trail: string[]): string[] | null {
    if (visiting.has(id)) {
      const idx = trail.indexOf(id);
      return [...trail.slice(idx), id];
    }
    if (visited.has(id)) return null;

    visiting.add(id);
    const deps = graph.get(id) ?? [];
    for (const dep of deps) {
      if (!graph.has(dep)) continue;
      const cycle = dfs(dep, [...trail, id]);
      if (cycle) return cycle;
    }
    visiting.delete(id);
    visited.add(id);
    return null;
  }

  for (const task of tasks) {
    const cycle = dfs(task.id, []);
    if (cycle) return cycle;
  }
  return null;
}

export function verifyTraceability(state: PipelineState): TraceabilityReport {
  const errors: TraceabilityIssue[] = [];
  const warnings: TraceabilityIssue[] = [];

  const signalIds = new Set(state.signals.map((s) => s.id));
  const insights = state.discovery?.insights ?? [];
  const insightIds = new Set(insights.map((i) => i.id));
  const requirements = state.requirements?.requirements ?? [];
  const requirementIds = new Set(requirements.map((r) => r.id));

  // 1. Discovery: INS -> SIG
  const referencedSignalIds = new Set<string>();
  for (const insight of insights) {
    for (const sigId of insight.signalIds) {
      if (!signalIds.has(sigId)) {
        errors.push({
          severity: 'error',
          code: 'BROKEN_SIGNAL_REF',
          stage: 'discovery',
          sourceId: insight.id,
          message: `Insight ${insight.id} references unknown signal ${sigId}.`,
        });
      } else {
        referencedSignalIds.add(sigId);
      }
    }
  }

  // 2. Requirements: REQ -> INS
  const coveredInsightIds = new Set<string>();
  for (const req of requirements) {
    if (req.insightIds.length === 0 && !req.pmOverrideReason) {
      errors.push({
        severity: 'error',
        code: 'ORPHAN_REQUIREMENT',
        stage: 'requirements',
        sourceId: req.id,
        message: `Requirement ${req.id} has no linked insightIds and no pmOverrideReason.`,
      });
    }
    for (const insId of req.insightIds) {
      if (!insightIds.has(insId)) {
        errors.push({
          severity: 'error',
          code: 'BROKEN_INSIGHT_REF',
          stage: 'requirements',
          sourceId: req.id,
          message: `Requirement ${req.id} references unknown insight ${insId}.`,
        });
      } else {
        coveredInsightIds.add(insId);
      }
    }
  }

  if (state.requirements) {
    for (const insight of insights) {
      if (!coveredInsightIds.has(insight.id)) {
        const isCritical = insight.severity === 'critical' || insight.severity === 'high';
        const target = isCritical ? warnings : warnings;
        target.push({
          severity: 'warning',
          code: 'UNADDRESSED_INSIGHT',
          stage: 'requirements',
          sourceId: insight.id,
          message: `Insight ${insight.id} (${insight.severity}) is not referenced by any requirement.`,
        });
      }
    }
  }

  // 3. PRD: PRD -> REQ
  const prdReqIds = new Set<string>();
  if (state.prd) {
    const allPrdRefs: Array<{ reqId: string; location: string }> = [
      ...state.prd.functionalScope.map((f) => ({ reqId: f.requirementId, location: 'functionalScope' })),
      ...state.prd.nonFunctionalRequirements.map((n) => ({
        reqId: n.requirementId,
        location: 'nonFunctionalRequirements',
      })),
    ];

    for (const ref of allPrdRefs) {
      if (!requirementIds.has(ref.reqId)) {
        errors.push({
          severity: 'error',
          code: 'BROKEN_PRD_REQ_REF',
          stage: 'prd',
          sourceId: ref.reqId,
          message: `PRD ${ref.location} references unknown requirement ${ref.reqId}.`,
        });
      } else {
        prdReqIds.add(ref.reqId);
      }
    }

    for (const flow of state.prd.userFlows) {
      for (const reqId of flow.requirementIds) {
        if (!requirementIds.has(reqId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_FLOW_REQ_REF',
            stage: 'prd',
            sourceId: flow.name,
            message: `PRD user flow "${flow.name}" references unknown requirement ${reqId}.`,
          });
        }
      }
    }

    for (const req of requirements) {
      if (req.priority === 'must-have' && !prdReqIds.has(req.id)) {
        errors.push({
          severity: 'error',
          code: 'UNCOVERED_MUST_HAVE_REQ',
          stage: 'prd',
          sourceId: req.id,
          message: `Must-have requirement ${req.id} (${req.title}) is missing from the PRD.`,
        });
      } else if (req.priority === 'should-have' && !prdReqIds.has(req.id)) {
        warnings.push({
          severity: 'warning',
          code: 'UNCOVERED_SHOULD_HAVE_REQ',
          stage: 'prd',
          sourceId: req.id,
          message: `Should-have requirement ${req.id} (${req.title}) is not included in the PRD.`,
        });
      }
    }
  }

  // 4. SDD: COMP / API / MODEL -> REQ
  const componentIds = new Set<string>();
  const apiIds = new Set<string>();
  const modelIds = new Set<string>();
  const sddCoveredReqIds = new Set<string>();

  if (state.sdd) {
    for (const comp of state.sdd.components) {
      componentIds.add(comp.id);
      for (const reqId of comp.requirementIds) {
        if (!requirementIds.has(reqId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_SDD_REQ_REF',
            stage: 'sdd',
            sourceId: comp.id,
            message: `SDD component ${comp.id} references unknown requirement ${reqId}.`,
          });
        } else {
          sddCoveredReqIds.add(reqId);
        }
      }
    }

    for (const api of state.sdd.apiContracts) {
      apiIds.add(api.id);
      for (const reqId of api.requirementIds) {
        if (!requirementIds.has(reqId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_SDD_REQ_REF',
            stage: 'sdd',
            sourceId: api.id,
            message: `SDD API ${api.id} references unknown requirement ${reqId}.`,
          });
        } else {
          sddCoveredReqIds.add(reqId);
        }
      }
    }

    for (const model of state.sdd.dataModels) {
      modelIds.add(model.id);
      for (const reqId of model.requirementIds) {
        if (!requirementIds.has(reqId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_SDD_REQ_REF',
            stage: 'sdd',
            sourceId: model.id,
            message: `SDD data model ${model.id} references unknown requirement ${reqId}.`,
          });
        } else {
          sddCoveredReqIds.add(reqId);
        }
      }
    }

    for (const reqId of prdReqIds) {
      if (!sddCoveredReqIds.has(reqId)) {
        errors.push({
          severity: 'error',
          code: 'PRD_REQ_MISSING_FROM_SDD',
          stage: 'sdd',
          sourceId: reqId,
          message: `PRD requirement ${reqId} is not mapped to any SDD component, API, or data model.`,
        });
      }
    }
  }

  // 5. Tasks: TASK -> REQ / COMP / API / MODEL / dependsOn
  const tasksCoveredCompIds = new Set<string>();
  const tasksCoveredReqIds = new Set<string>();

  if (state.tasks) {
    const taskIdSet = new Set(state.tasks.tasks.map((t) => t.id));

    for (const task of state.tasks.tasks) {
      for (const dep of task.dependsOn) {
        if (!taskIdSet.has(dep)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_TASK_DEP',
            stage: 'tasks',
            sourceId: task.id,
            message: `Task ${task.id} depends on unknown task ${dep}.`,
          });
        }
      }

      for (const reqId of task.requirementIds) {
        if (!requirementIds.has(reqId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_TASK_REQ_REF',
            stage: 'tasks',
            sourceId: task.id,
            message: `Task ${task.id} references unknown requirement ${reqId}.`,
          });
        } else {
          tasksCoveredReqIds.add(reqId);
        }
      }

      for (const compId of task.componentIds) {
        if (!componentIds.has(compId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_TASK_COMP_REF',
            stage: 'tasks',
            sourceId: task.id,
            message: `Task ${task.id} references unknown SDD component ${compId}.`,
          });
        } else {
          tasksCoveredCompIds.add(compId);
        }
      }

      for (const apiId of task.apiIds) {
        if (!apiIds.has(apiId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_TASK_API_REF',
            stage: 'tasks',
            sourceId: task.id,
            message: `Task ${task.id} references unknown SDD API ${apiId}.`,
          });
        }
      }

      for (const modelId of task.modelIds) {
        if (!modelIds.has(modelId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_TASK_MODEL_REF',
            stage: 'tasks',
            sourceId: task.id,
            message: `Task ${task.id} references unknown SDD data model ${modelId}.`,
          });
        }
      }
    }

    const cycle = detectTaskCycle(state.tasks.tasks);
    if (cycle) {
      errors.push({
        severity: 'error',
        code: 'CYCLIC_TASK_DEPENDENCY',
        stage: 'tasks',
        sourceId: cycle[0] ?? 'TASK',
        message: `Circular task dependency detected: ${cycle.join(' -> ')}.`,
      });
    }

    for (const compId of componentIds) {
      if (!tasksCoveredCompIds.has(compId)) {
        errors.push({
          severity: 'error',
          code: 'SDD_COMP_MISSING_FROM_TASKS',
          stage: 'tasks',
          sourceId: compId,
          message: `SDD component ${compId} is not covered by any implementation task.`,
        });
      }
    }

    for (const reqId of prdReqIds) {
      if (!tasksCoveredReqIds.has(reqId)) {
        errors.push({
          severity: 'error',
          code: 'PRD_REQ_MISSING_FROM_TASKS',
          stage: 'tasks',
          sourceId: reqId,
          message: `PRD requirement ${reqId} is not covered by any implementation task.`,
        });
      }
    }
  }

  // Build traceability matrix
  const insightById = new Map(insights.map((i) => [i.id, i]));
  const matrix: TraceabilityMatrixRow[] = requirements.map((req) => {
    const linkedSignals = Array.from(
      new Set(req.insightIds.flatMap((insId) => insightById.get(insId)?.signalIds ?? [])),
    ).sort();

    const linkedComponents = (state.sdd?.components ?? [])
      .filter((c) => c.requirementIds.includes(req.id))
      .map((c) => c.id);

    const linkedApis = (state.sdd?.apiContracts ?? [])
      .filter((a) => a.requirementIds.includes(req.id))
      .map((a) => a.id);

    const linkedModels = (state.sdd?.dataModels ?? [])
      .filter((m) => m.requirementIds.includes(req.id))
      .map((m) => m.id);

    const linkedTasks = (state.tasks?.tasks ?? [])
      .filter((t) => t.requirementIds.includes(req.id))
      .map((t) => t.id);

    return {
      requirementId: req.id,
      title: req.title,
      priority: req.priority,
      insightIds: req.insightIds,
      signalIds: linkedSignals,
      inPrd: prdReqIds.has(req.id),
      componentIds: linkedComponents,
      apiIds: linkedApis,
      modelIds: linkedModels,
      taskIds: linkedTasks,
    };
  });

  const mustHaveReqs = requirements.filter((r) => r.priority === 'must-have');
  const mustHaveCovered = mustHaveReqs.filter((r) => prdReqIds.has(r.id)).length;

  const coverage: CoverageMetrics = {
    signalsReferencedByInsights: pct(referencedSignalIds.size, signalIds.size),
    insightsCoveredByRequirements: pct(coveredInsightIds.size, insightIds.size),
    mustHaveRequirementsCoveredByPrd: pct(mustHaveCovered, mustHaveReqs.length),
    prdRequirementsCoveredBySdd: pct(
      Array.from(prdReqIds).filter((id) => sddCoveredReqIds.has(id)).length,
      prdReqIds.size,
    ),
    sddComponentsCoveredByTasks: pct(tasksCoveredCompIds.size, componentIds.size),
  };

  return {
    passed: errors.length === 0,
    errors,
    warnings,
    coverage,
    matrix,
  };
}
