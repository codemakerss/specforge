import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];
const cliBin = path.resolve(process.cwd(), 'packages/cli/dist/bin.js');

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe('specforge CLI', () => {
  it('runs demo --auto, verify, status, and export --coding-agent-pack end-to-end', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'specforge-cli-'));
    tempDirs.push(tmpDir);
    const demoDir = path.join(tmpDir, 'focusflow');

    const demoResult = await execFileAsync(process.execPath, [
      cliBin,
      'demo',
      '--auto',
      '--dir',
      demoDir,
    ]);
    expect(demoResult.stdout).toContain('SpecForge pipeline complete');

    const verifyResult = await execFileAsync(process.execPath, [
      cliBin,
      'verify',
      '--dir',
      demoDir,
      '--json',
    ]);
    const report = JSON.parse(verifyResult.stdout) as { passed: boolean };
    expect(report.passed).toBe(true);

    const exportResult = await execFileAsync(process.execPath, [
      cliBin,
      'export',
      '--dir',
      demoDir,
      '--coding-agent-pack',
    ]);
    expect(exportResult.stdout).toContain('CODING_AGENT_HANDOFF.md');

    const handoff = await readFile(path.join(demoDir, 'specs/CODING_AGENT_HANDOFF.md'), 'utf-8');
    expect(handoff).toContain('Coding-Agent Implementation Pack — FocusFlow');
    expect(handoff).toContain('TASK-001');
  });
});
