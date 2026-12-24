import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  PipelineStateSchema,
  ProjectConfigSchema,
  STAGE_ORDER,
  type PipelineState,
  type ProjectConfig,
  type StageId,
} from '../schemas/state.js';
import {
  renderCritiqueMarkdown,
  renderDecisionsMarkdown,
  renderGitHubIssues,
  renderInsightsMarkdown,
  renderPrdMarkdown,
  renderRequirementsMarkdown,
  renderSddMarkdown,
  renderTasksMarkdown,
  renderTraceabilityMarkdown,
} from '../renderers/index.js';
import { verifyTraceability } from '../traceability/verifier.js';
import { runUnslopAndReadinessAudit } from '../grill/unslop.js';

export const CONFIG_FILE_NAME = 'specforge.config.json';
export const STATE_DIR_NAME = '.specforge';
export const STATE_FILE_NAME = 'state.json';

export function createInitialState(projectName: string): PipelineState {
  const now = new Date().toISOString();
  return {
    version: '1.0',
    projectName,
    createdAt: now,
    updatedAt: now,
    stageStatuses: {
      discovery: 'pending',
      requirements: 'pending',
      prd: 'pending',
      sdd: 'pending',
      tasks: 'pending',
    },
    signals: [],
    prdAnswers: [],
    sddAnswers: [],
    critiques: {},
    history: [],
  };
}

export async function loadProjectConfig(projectDir: string): Promise<ProjectConfig> {
  const configPath = path.join(projectDir, CONFIG_FILE_NAME);
  const raw = await readFile(configPath, 'utf-8');
  return ProjectConfigSchema.parse(JSON.parse(raw));
}

export async function saveProjectConfig(
  projectDir: string,
  config: ProjectConfig,
): Promise<string> {
  await mkdir(projectDir, { recursive: true });
  const configPath = path.join(projectDir, CONFIG_FILE_NAME);
  // Strip runtime secret keys before writing to disk so secrets never leak into Git
  const sanitized: ProjectConfig = {
    ...config,
    llm: {
      ...config.llm,
      apiKey: undefined,
      bedrock: config.llm.bedrock
        ? {
            ...config.llm.bedrock,
            accessKeyId: undefined,
            secretAccessKey: undefined,
            sessionToken: undefined,
          }
        : undefined,
    },
  };
  await writeFile(configPath, JSON.stringify(sanitized, null, 2) + '\n', 'utf-8');
  return configPath;
}

export async function loadPipelineState(projectDir: string): Promise<PipelineState | null> {
  const statePath = path.join(projectDir, STATE_DIR_NAME, STATE_FILE_NAME);
  try {
    const raw = await readFile(statePath, 'utf-8');
    return PipelineStateSchema.parse(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function savePipelineState(
  projectDir: string,
  state: PipelineState,
): Promise<string> {
  const stateDir = path.join(projectDir, STATE_DIR_NAME);
  await mkdir(stateDir, { recursive: true });
  const statePath = path.join(stateDir, STATE_FILE_NAME);
  const updated: PipelineState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  await writeFile(statePath, JSON.stringify(updated, null, 2) + '\n', 'utf-8');
  return statePath;
}

export interface RenderedArtifactPaths {
  insights?: string;
  requirements?: string;
  decisions?: string;
  prd?: string;
  sdd?: string;
  tasks?: string;
  githubIssues?: string;
  traceability?: string;
  critiques: Partial<Record<StageId, string>>;
}

export async function writeRenderedArtifacts(
  projectDir: string,
  config: ProjectConfig,
  state: PipelineState,
): Promise<RenderedArtifactPaths> {
  const outputDir = path.resolve(projectDir, config.outputDir);
  await mkdir(outputDir, { recursive: true });

  const paths: RenderedArtifactPaths = { critiques: {} };

  if (state.discovery) {
    paths.insights = path.join(outputDir, 'insights.md');
    await writeFile(
      paths.insights,
      renderInsightsMarkdown(state.projectName, state.discovery),
      'utf-8',
    );
  }

  if (state.requirements) {
    paths.requirements = path.join(outputDir, 'requirements.md');
    await writeFile(
      paths.requirements,
      renderRequirementsMarkdown(state.projectName, state.requirements),
      'utf-8',
    );
  }

  if (state.grill) {
    paths.decisions = path.join(outputDir, 'decisions.md');
    const audit = runUnslopAndReadinessAudit(state);
    await writeFile(
      paths.decisions,
      renderDecisionsMarkdown(state.projectName, state.grill, audit),
      'utf-8',
    );
  }

  if (state.prd) {
    paths.prd = path.join(outputDir, 'prd.md');
    await writeFile(paths.prd, renderPrdMarkdown(state.prd), 'utf-8');
  }

  if (state.sdd) {
    paths.sdd = path.join(outputDir, 'sdd.md');
    await writeFile(paths.sdd, renderSddMarkdown(state.projectName, state.sdd), 'utf-8');
  }

  if (state.tasks) {
    paths.tasks = path.join(outputDir, 'tasks.md');
    await writeFile(paths.tasks, renderTasksMarkdown(state.projectName, state.tasks), 'utf-8');

    paths.githubIssues = path.join(outputDir, 'github-issues.json');
    const issues = renderGitHubIssues(state.tasks);
    await writeFile(paths.githubIssues, JSON.stringify(issues, null, 2) + '\n', 'utf-8');
  }

  const critiqueEntries = STAGE_ORDER.filter((stage) => Boolean(state.critiques[stage]));
  if (critiqueEntries.length > 0) {
    const critiquesDir = path.join(outputDir, 'critiques');
    await mkdir(critiquesDir, { recursive: true });
    for (const stage of critiqueEntries) {
      const report = state.critiques[stage];
      if (!report) continue;
      const critiquePath = path.join(critiquesDir, `${stage}.md`);
      await writeFile(critiquePath, renderCritiqueMarkdown(report), 'utf-8');
      paths.critiques[stage] = critiquePath;
    }
  }

  if (state.discovery || state.requirements || state.prd || state.sdd || state.tasks) {
    const traceability = verifyTraceability(state);
    paths.traceability = path.join(outputDir, 'traceability.md');
    await writeFile(
      paths.traceability,
      renderTraceabilityMarkdown(state.projectName, traceability),
      'utf-8',
    );
  }

  return paths;
}
