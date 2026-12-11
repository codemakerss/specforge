import type { TaskBreakdownOutput } from '../schemas/tasks.js';

export interface GitHubIssuePayload {
  title: string;
  body: string;
  labels: string[];
  milestone: string;
}

export function renderGitHubIssues(breakdown: TaskBreakdownOutput): GitHubIssuePayload[] {
  return breakdown.tasks.map((task) => {
    const bodyLines = [
      `## Summary`,
      task.summary,
      '',
      `## Traceability`,
      `- **Task ID:** \`${task.id}\``,
      `- **Requirements:** ${task.requirementIds.map((id) => `\`${id}\``).join(', ')}`,
      `- **SDD Components:** ${task.componentIds.map((id) => `\`${id}\``).join(', ')}`,
      ...(task.apiIds.length > 0
        ? [`- **API Contracts:** ${task.apiIds.map((id) => `\`${id}\``).join(', ')}`]
        : []),
      ...(task.modelIds.length > 0
        ? [`- **Data Models:** ${task.modelIds.map((id) => `\`${id}\``).join(', ')}`]
        : []),
      ...(task.dependsOn.length > 0
        ? [`- **Depends On:** ${task.dependsOn.map((id) => `\`${id}\``).join(', ')}`]
        : []),
      '',
      `## Suggested Files`,
      ...task.suggestedFiles.map((f) => `- \`${f}\``),
      '',
      `## Implementation Notes`,
      ...task.implementationNotes.map((n) => `- ${n}`),
      '',
      `## Acceptance Checks`,
      ...task.acceptanceChecks.map((c) => `- [ ] ${c}`),
      '',
      `## Coding-Agent Prompt`,
      '```text',
      task.codingAgentPrompt,
      '```',
    ];

    return {
      title: `[${task.id}] ${task.title}`,
      body: bodyLines.join('\n'),
      labels: ['specforge', `category:${task.category}`, `effort:${task.effort.toLowerCase()}`],
      milestone: task.milestone,
    };
  });
}
