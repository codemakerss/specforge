import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadFeedbackSignals } from '../src/ingestion/loader.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'specforge-ingest-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe('loadFeedbackSignals', () => {
  it('loads markdown, csv, and json files with deterministic SIG-xxx IDs', async () => {
    const dir = await makeTempDir();

    await writeFile(
      path.join(dir, 'interviews.md'),
      `# Interviews\n\n## Interview 1\nAuthor: Alice\nSegment: Startup\n"Context switching kills my focus."\n\n## Interview 2\nAuthor: Bob\n"DND hides real outages."\n`,
      'utf-8',
    );

    await writeFile(
      path.join(dir, 'survey.csv'),
      `author,segment,quote\n"Cara","Enterprise","We need aggregated team focus health."\n`,
      'utf-8',
    );

    await writeFile(
      path.join(dir, 'reviews.json'),
      JSON.stringify([
        { author: 'Dan', segment: 'SMB', content: 'Calendar sync takes way too long.' },
      ]),
      'utf-8',
    );

    const signals = await loadFeedbackSignals(dir);

    expect(signals).toHaveLength(4);
    expect(signals.map((s) => s.id)).toEqual(['SIG-001', 'SIG-002', 'SIG-003', 'SIG-004']);
    expect(signals[0]?.sourceType).toBe('interview');
    expect(signals[0]?.author).toBe('Alice');
    expect(signals[0]?.segment).toBe('Startup');
    expect(signals[2]?.sourceType).toBe('review');
    expect(signals[3]?.sourceType).toBe('survey');
  });

  it('throws a clear error when directory has no supported signal files', async () => {
    const dir = await makeTempDir();
    await expect(loadFeedbackSignals(dir)).rejects.toThrow(/No feedback signals found/);
  });
});
