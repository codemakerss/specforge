import type { DiscoveryOutput } from '../schemas/insights.js';
import type { RequirementsOutput } from '../schemas/requirements.js';
import type { ProductRequirementsDoc } from '../schemas/prd.js';
import type { SoftwareDesignDoc } from '../schemas/sdd.js';
import type { TaskBreakdownOutput } from '../schemas/tasks.js';
import type { CritiqueReport } from '../schemas/critique.js';
import type { GrillSession, UnslopAuditReport } from '../schemas/grill.js';
import type { TraceabilityReport } from '../traceability/verifier.js';
import { GRILL_BRANCH_LABELS, PLAYBOOKS } from '../grill/playbooks.js';

export function renderInsightsMarkdown(projectName: string, discovery: DiscoveryOutput): string {
  const lines: string[] = [
    `# Customer Discovery Insights — ${projectName}`,
    '',
    '## Context Summary',
    discovery.productContextSummary,
    '',
    '## Primary Personas',
    ...discovery.primaryPersonas.map(
      (p) =>
        `- **${p.name}** (${p.role}) — *Goal:* ${p.primaryGoal} | *Top Frustration:* ${p.topFrustration}`,
    ),
    '',
    '## Synthesized Insights',
  ];

  for (const ins of discovery.insights) {
    lines.push(
      '',
      `### ${ins.id}: ${ins.title}`,
      `- **Persona:** ${ins.persona} | **Severity:** \`${ins.severity}\` | **Frequency:** \`${ins.frequency}\` | **Confidence:** ${Math.round(ins.confidence * 100)}%`,
      `- **Source Signals:** ${ins.signalIds.map((id) => `\`${id}\``).join(', ')}`,
      `- **Problem:** ${ins.problemStatement}`,
      `- **Job to be Done:** ${ins.jobToBeDone}`,
      '- **Evidence Quotes:**',
      ...ins.evidenceQuotes.map((q) => `  > "${q}"`),
    );
  }

  if (discovery.researchGaps.length > 0) {
    lines.push('', '## Open Research Gaps', ...discovery.researchGaps.map((g) => `- ${g}`));
  }

  return lines.join('\n') + '\n';
}

export function renderRequirementsMarkdown(
  projectName: string,
  reqs: RequirementsOutput,
): string {
  const lines: string[] = [
    `# Product Requirements — ${projectName}`,
    '',
    '## Scope Summary',
    reqs.scopeSummary,
    '',
    '## Explicit Non-Goals',
    ...reqs.explicitNonGoals.map((ng) => `- ${ng}`),
    '',
    '## Prioritization Overview',
    '',
    '| ID | Title | Type | Priority | RICE | Linked Insights |',
    '| :--- | :--- | :--- | :--- | :---: | :--- |',
    ...reqs.requirements.map(
      (r) =>
        `| \`${r.id}\` | ${r.title} | ${r.type} | \`${r.priority}\` | **${r.rice.score}** | ${r.insightIds.map((id) => `\`${id}\``).join(', ') || 'PM Override'} |`,
    ),
    '',
    '## Detailed Requirements',
  ];

  for (const r of reqs.requirements) {
    lines.push(
      '',
      `### ${r.id}: ${r.title}`,
      `- **Type:** \`${r.type}\` | **Priority:** \`${r.priority}\` | **RICE:** ${r.rice.score} (R:${r.rice.reach}, I:${r.rice.impact}, C:${r.rice.confidence}, E:${r.rice.effort})`,
      `- **Traced Insights:** ${r.insightIds.map((id) => `\`${id}\``).join(', ') || `PM Override (${r.pmOverrideReason ?? 'n/a'})`}`,
      '',
      r.description,
      '',
      '#### Solution Options Considered',
      ...r.solutionOptions.map(
        (opt) =>
          `- ${opt.selected ? '**[SELECTED]** ' : ''}**${opt.title}:** ${opt.summary}\n  - *Pros:* ${opt.pros.join('; ')}\n  - *Cons:* ${opt.cons.join('; ')}`,
      ),
      '',
      '#### Acceptance Criteria',
      ...r.acceptanceCriteria.map(
        (ac, i) =>
          `${i + 1}. **Given** ${ac.given}, **when** ${ac.when}, **then** ${ac.then}.`,
      ),
    );
  }

  return lines.join('\n') + '\n';
}

export function renderPrdMarkdown(prd: ProductRequirementsDoc): string {
  const lines: string[] = [
    `# Product Requirements Document (PRD): ${prd.productName}`,
    '',
    `> ${prd.tagline}`,
    '',
    '## 1. Executive Summary',
    prd.executiveSummary,
    '',
    '## 2. Problem Statement',
    prd.problemStatement,
    '',
    '## 3. Target Personas',
    ...prd.targetPersonas.flatMap((p) => [
      `### ${p.name}`,
      p.description,
      ...p.painPoints.map((pp) => `- ${pp}`),
      '',
    ]),
    '## 4. Goals & Non-Goals',
    '### Goals',
    ...prd.goals.map((g) => `- ${g}`),
    '',
    '### Non-Goals',
    ...prd.nonGoals.map((ng) => `- ${ng}`),
    '',
    '## 5. Success Metrics',
    '',
    '| Metric | Type | Target | Measurement Method |',
    '| :--- | :--- | :--- | :--- |',
    ...prd.successMetrics.map(
      (m) => `| ${m.name} | \`${m.type}\` | ${m.target} | ${m.measurementMethod} |`,
    ),
    '',
    '## 6. User Flows',
    ...prd.userFlows.flatMap((flow) => [
      '',
      `### ${flow.name}`,
      `- **Actor:** ${flow.actor} | **Requirements:** ${flow.requirementIds.map((id) => `\`${id}\``).join(', ')}`,
      flow.description,
      '',
      '```mermaid',
      flow.mermaidDiagram,
      '```',
    ]),
    '',
    '## 7. Functional Scope',
    ...prd.functionalScope.flatMap((item) => [
      '',
      `### ${item.requirementId}`,
      `- **User Story:** ${item.userStory}`,
      `- **UX Notes:** ${item.uxNotes}`,
      '- **Edge Cases:**',
      ...item.edgeCases.map((ec) => `  - ${ec}`),
    ]),
    '',
    '## 8. Non-Functional Requirements',
    ...prd.nonFunctionalRequirements.map(
      (nfr) => `- **\`${nfr.requirementId}\` (${nfr.category}):** ${nfr.specification}`,
    ),
    '',
    '## 9. Release Plan',
    ...prd.releasePlan.map(
      (m) =>
        `- **${m.phase}:** ${m.goal} *(Reqs: ${m.requirementIds.map((id) => `\`${id}\``).join(', ')})*`,
    ),
  ];

  if (prd.answeredQuestions.length > 0) {
    lines.push(
      '',
      '## 10. Resolved Product Decisions (HITL Q&A)',
      ...prd.answeredQuestions.map(
        (qa) => `- **${qa.questionId}: ${qa.question}**\n  - *Decision:* ${qa.answer}`,
      ),
    );
  }

  if (prd.risksAndAssumptions.length > 0) {
    lines.push(
      '',
      '## 11. Risks & Assumptions',
      ...prd.risksAndAssumptions.map(
        (r) => `- **[${r.type.toUpperCase()}]** ${r.statement} — *Mitigation:* ${r.mitigation}`,
      ),
    );
  }

  return lines.join('\n') + '\n';
}

export function renderSddMarkdown(projectName: string, sdd: SoftwareDesignDoc): string {
  const lines: string[] = [
    `# Software Design Document (SDD): ${projectName}`,
    '',
    '## 1. System Overview',
    sdd.systemOverview,
    '',
    '## 2. High-Level Architecture',
    '```mermaid',
    sdd.architectureDiagram,
    '```',
    '',
    '## 3. Core Sequence Flow',
    '```mermaid',
    sdd.sequenceDiagram,
    '```',
    '',
    '## 4. Technology Stack',
    '',
    '| Layer | Choice | Rationale |',
    '| :--- | :--- | :--- |',
    ...sdd.techStack.map((t) => `| ${t.layer} | **${t.choice}** | ${t.rationale} |`),
    '',
    '## 5. System Components',
    ...sdd.components.flatMap((c) => [
      '',
      `### ${c.id}: ${c.name}`,
      `- **Technology:** ${c.technology}`,
      `- **Satisfies Requirements:** ${c.requirementIds.map((id) => `\`${id}\``).join(', ')}`,
      `- **Responsibility:** ${c.responsibility}`,
      `- **Interfaces:** ${c.interfaces.map((i) => `\`${i}\``).join(', ')}`,
    ]),
    '',
    '## 6. Architecture Decision Records (ADRs)',
    ...sdd.adrs.flatMap((adr) => [
      '',
      `### ${adr.id}: ${adr.title} (\`${adr.status}\`)`,
      `- **Context:** ${adr.context}`,
      '- **Options Considered:**',
      ...adr.optionsConsidered.map(
        (o) => `  - **${o.name}** — *Pros:* ${o.pros.join('; ')} | *Cons:* ${o.cons.join('; ')}`,
      ),
      `- **Decision:** ${adr.decision}`,
      `- **Consequences:** ${adr.consequences}`,
    ]),
    '',
    '## 7. API Contracts',
    ...sdd.apiContracts.flatMap((api) => [
      '',
      `### ${api.id}: \`${api.method} ${api.path}\``,
      `- **Summary:** ${api.summary}`,
      `- **Auth Required:** ${api.authRequired ? 'Yes' : 'No'} | **Requirements:** ${api.requirementIds.map((id) => `\`${id}\``).join(', ')}`,
      `- **Request:** \`${api.requestSchema}\``,
      `- **Response:** \`${api.responseSchema}\``,
      `- **Errors:** ${api.errorCodes.join(', ')}`,
    ]),
    '',
    '## 8. Data Models',
    ...sdd.dataModels.flatMap((m) => [
      '',
      `### ${m.id}: \`${m.name}\``,
      `${m.description} *(Requirements: ${m.requirementIds.map((id) => `\`${id}\``).join(', ')})*`,
      '',
      '| Field | Type | Constraints |',
      '| :--- | :--- | :--- |',
      ...m.fields.map((f) => `| \`${f.name}\` | \`${f.type}\` | ${f.constraints} |`),
      ...(m.indexes.length > 0 ? ['', `**Indexes:** ${m.indexes.map((idx) => `\`${idx}\``).join(', ')}`] : []),
    ]),
    '',
    '## 9. Security & Privacy',
    `- **Authentication:** ${sdd.securityAndPrivacy.authentication}`,
    `- **Authorization:** ${sdd.securityAndPrivacy.authorization}`,
    `- **Data Protection:** ${sdd.securityAndPrivacy.dataProtection}`,
    '- **Abuse Mitigations:**',
    ...sdd.securityAndPrivacy.abuseMitigations.map((am) => `  - ${am}`),
    '',
    '## 10. Reliability & Failure Modes',
    '',
    '| Failure Mode | Impact | Mitigation |',
    '| :--- | :--- | :--- |',
    ...sdd.reliabilityAndFailureModes.map(
      (fm) => `| ${fm.failureMode} | ${fm.impact} | ${fm.mitigation} |`,
    ),
    '',
    '## 11. Observability',
    `- **Logging:** ${sdd.observability.logging}`,
    `- **Key Metrics:** ${sdd.observability.metrics.map((m) => `\`${m}\``).join(', ')}`,
    '- **Alerts:**',
    ...sdd.observability.alerts.map((a) => `  - ${a}`),
    '',
    '## 12. Deployment Strategy',
    sdd.deploymentStrategy,
  ];

  return lines.join('\n') + '\n';
}

export function renderTasksMarkdown(
  projectName: string,
  breakdown: TaskBreakdownOutput,
): string {
  const lines: string[] = [
    `# Implementation Tasks & Coding-Agent Handoff — ${projectName}`,
    '',
    '## Execution Strategy',
    breakdown.executionStrategy,
    '',
    '## Task Dependency Overview',
    '',
    '| ID | Title | Category | Effort | Depends On | Requirements | Components |',
    '| :--- | :--- | :--- | :---: | :--- | :--- | :--- |',
    ...breakdown.tasks.map(
      (t) =>
        `| \`${t.id}\` | ${t.title} | ${t.category} | ${t.effort} | ${t.dependsOn.join(', ') || '—'} | ${t.requirementIds.join(', ')} | ${t.componentIds.join(', ')} |`,
    ),
    '',
    '## Detailed Vertical-Slice Tasks',
  ];

  for (const t of breakdown.tasks) {
    lines.push(
      '',
      `### ${t.id}: ${t.title}`,
      `- **Milestone:** ${t.milestone} | **Category:** \`${t.category}\` | **Effort:** \`${t.effort}\``,
      `- **Depends On:** ${t.dependsOn.map((id) => `\`${id}\``).join(', ') || 'None'}`,
      `- **Traces To:** Reqs: ${t.requirementIds.join(', ')} | Components: ${t.componentIds.join(', ')}${t.apiIds.length ? ` | APIs: ${t.apiIds.join(', ')}` : ''}${t.modelIds.length ? ` | Models: ${t.modelIds.join(', ')}` : ''}`,
      '',
      t.summary,
      '',
      '**Suggested Files:**',
      ...t.suggestedFiles.map((f) => `- \`${f}\``),
      '',
      '**Implementation Notes:**',
      ...t.implementationNotes.map((n) => `- ${n}`),
      '',
      '**Acceptance Checks:**',
      ...t.acceptanceChecks.map((c) => `- [ ] ${c}`),
      '',
      '**Coding-Agent Prompt:**',
      `> ${t.codingAgentPrompt}`,
    );
  }

  return lines.join('\n') + '\n';
}

export function renderCritiqueMarkdown(report: CritiqueReport): string {
  const lines: string[] = [
    `# Red-Team Critique — ${report.stage.toUpperCase()}`,
    '',
    `- **Score:** ${report.overallScore}/10`,
    `- **Approved for Human Gate:** ${report.approvedForGate ? 'Yes' : 'No (Blockers Present)'}`,
    `- **Summary:** ${report.summary}`,
    '',
    '## Findings',
  ];

  if (report.findings.length === 0) {
    lines.push('- No issues found.');
  } else {
    for (const f of report.findings) {
      lines.push(
        `- **[${f.severity.toUpperCase()}]** *(${f.persona}${f.targetId ? ` / ${f.targetId}` : ''})* ${f.issue}\n  - *Recommendation:* ${f.recommendation}`,
      );
    }
  }

  return lines.join('\n') + '\n';
}

export function renderTraceabilityMarkdown(
  projectName: string,
  report: TraceabilityReport,
): string {
  const lines: string[] = [
    `# Traceability & Coverage Report — ${projectName}`,
    '',
    `**Status:** ${report.passed ? 'PASSED' : `FAILED (${report.errors.length} error(s))`}`,
    '',
    '## Coverage Summary',
    '',
    '| Link Layer | Coverage |',
    '| :--- | :---: |',
    `| Signals -> Insights | ${report.coverage.signalsReferencedByInsights}% |`,
    `| Insights -> Requirements | ${report.coverage.insightsCoveredByRequirements}% |`,
    `| Must-Have Requirements -> PRD | ${report.coverage.mustHaveRequirementsCoveredByPrd}% |`,
    `| PRD Requirements -> SDD | ${report.coverage.prdRequirementsCoveredBySdd}% |`,
    `| SDD Components -> Tasks | ${report.coverage.sddComponentsCoveredByTasks}% |`,
    '',
    '## End-to-End Traceability Matrix',
    '',
    '| Req | Priority | Signals | Insights | PRD | Components | APIs | Models | Tasks |',
    '| :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |',
    ...report.matrix.map(
      (row) =>
        `| \`${row.requirementId}\` | ${row.priority} | ${row.signalIds.join(', ') || '—'} | ${row.insightIds.join(', ') || 'Override'} | ${row.inPrd ? 'Yes' : 'No'} | ${row.componentIds.join(', ') || '—'} | ${row.apiIds.join(', ') || '—'} | ${row.modelIds.join(', ') || '—'} | ${row.taskIds.join(', ') || '—'} |`,
    ),
  ];

  if (report.errors.length > 0) {
    lines.push(
      '',
      '## Errors',
      ...report.errors.map((e) => `- **\`${e.code}\`** (${e.stage} / ${e.sourceId}): ${e.message}`),
    );
  }

  if (report.warnings.length > 0) {
    lines.push(
      '',
      '## Warnings',
      ...report.warnings.map((w) => `- **\`${w.code}\`** (${w.stage} / ${w.sourceId}): ${w.message}`),
    );
  }

  return lines.join('\n') + '\n';
}

export function renderDecisionsMarkdown(
  projectName: string,
  grill: GrillSession,
  audit: UnslopAuditReport,
): string {
  const playbookDef = PLAYBOOKS[grill.playbook];
  const lines: string[] = [
    `# Grill-Stack Decision Ledger & Readiness Report — ${projectName}`,
    '',
    `- **Playbook:** ${playbookDef.label} (\`${grill.playbook}\`)`,
    `- **Routing Rationale:** ${grill.playbookReason}`,
    `- **PRD/SDD Draft Lock:** ${grill.draftLocked ? 'LOCKED (open decisions remain)' : 'UNLOCKED (all branches settled)'}`,
    `- **Ready-for-Dev Score:** **${audit.score}%** (${audit.readyForDev ? 'READY' : 'NEEDS ATTENTION'})`,
    '',
    '## Decision Tree Ledger',
    '',
    '| ID | Branch | Principle | Status | Linked Reqs | Decision |',
    '| :--- | :--- | :--- | :---: | :--- | :--- |',
    ...grill.decisions.map(
      (d) =>
        `| \`${d.id}\` | ${d.branch} | ${d.principle} | \`${d.status}\` | ${d.linkedReqIds.join(', ') || '—'} | ${d.chosenAnswer ?? '*(open)*'} |`,
    ),
    '',
    '## Decision Details',
  ];

  for (const d of grill.decisions) {
    lines.push(
      '',
      `### ${d.id} — ${GRILL_BRANCH_LABELS[d.branch]}`,
      `- **Principle:** ${d.principle} | **Status:** \`${d.status}\` | **Depends On:** ${d.dependsOn.join(', ') || 'Root'}`,
      `- **Question:** ${d.question}`,
      `- **Recommended:** ${d.recommendedOption}`,
      `- **Alternative:** ${d.alternativeOption}`,
      `- **PM Decision:** ${d.chosenAnswer ?? '*(awaiting human decision)*'}`,
    );
  }

  lines.push(
    '',
    '## Ready-for-Dev & `/unslop` Audit',
    '',
    '| Check | Principle | Status | Detail |',
    '| :--- | :--- | :---: | :--- |',
    ...audit.readinessChecks.map(
      (c) => `| ${c.label} | ${c.principle} | ${c.passed ? 'PASS' : 'FAIL'} | ${c.detail} |`,
    ),
  );

  if (audit.slopFindings.length > 0) {
    lines.push(
      '',
      '### Flagged Vague / Slop Terms',
      ...audit.slopFindings.map(
        (f) => `- **\`${f.term}\`** in \`${f.location}\` ("${f.excerpt}") — ${f.suggestion}`,
      ),
    );
  }

  return lines.join('\n') + '\n';
}
