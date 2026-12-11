import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import pc from 'picocolors';
import {
  loadPipelineState,
  loadProjectConfig,
  writeRenderedArtifacts,
} from '@specforge/core';

export async function runExportCommand(options: {
  dir?: string;
  codingAgentPack?: boolean;
}): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  const config = await loadProjectConfig(projectDir);
  const state = await loadPipelineState(projectDir);

  if (!state) {
    console.error(pc.red(`No SpecForge state found in ${projectDir}. Run "specforge run" first.`));
    process.exitCode = 1;
    return;
  }

  const artifacts = await writeRenderedArtifacts(projectDir, config, state);
  console.log(pc.green('✅ Re-exported Markdown specs & GitHub Issues JSON:'));
  if (artifacts.insights) console.log(`  • ${artifacts.insights}`);
  if (artifacts.requirements) console.log(`  • ${artifacts.requirements}`);
  if (artifacts.prd) console.log(`  • ${artifacts.prd}`);
  if (artifacts.sdd) console.log(`  • ${artifacts.sdd}`);
  if (artifacts.tasks) console.log(`  • ${artifacts.tasks}`);
  if (artifacts.githubIssues) console.log(`  • ${artifacts.githubIssues}`);
  if (artifacts.traceability) console.log(`  • ${artifacts.traceability}`);

  if (options.codingAgentPack && state.tasks && state.sdd && state.prd) {
    const packPath = path.resolve(projectDir, config.outputDir, 'CODING_AGENT_HANDOFF.md');
    const lines = [
      `# Coding-Agent Implementation Pack — ${state.projectName}`,
      '',
      `> ${state.prd.tagline}`,
      '',
      '## System Overview',
      state.sdd.systemOverview,
      '',
      '## Recommended Stack',
      ...state.sdd.techStack.map((t) => `- **${t.layer}:** ${t.choice} (${t.rationale})`),
      '',
      '## Ordered Execution Prompts',
      ...state.tasks.tasks.flatMap((t) => [
        '',
        `### ${t.id}: ${t.title}`,
        `- **Depends On:** ${t.dependsOn.join(', ') || 'None'}`,
        `- **Files:** ${t.suggestedFiles.map((f) => `\`${f}\``).join(', ')}`,
        '',
        t.codingAgentPrompt,
        '',
        '**Verify before completing:**',
        ...t.acceptanceChecks.map((c) => `- [ ] ${c}`),
      ]),
      '',
    ];
    await writeFile(packPath, lines.join('\n'), 'utf-8');
    console.log(`  • ${packPath} ${pc.cyan('(Coding-Agent Handoff Pack)')}`);
  }
}
