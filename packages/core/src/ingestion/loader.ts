import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FeedbackSignal, SignalSourceType } from '../schemas/signals.js';

const SUPPORTED_EXTENSIONS = new Set(['.md', '.txt', '.json', '.csv']);

function inferSourceType(fileName: string): SignalSourceType {
  const lower = fileName.toLowerCase();
  if (lower.includes('interview') || lower.includes('call') || lower.includes('gong')) {
    return 'interview';
  }
  if (lower.includes('ticket') || lower.includes('support') || lower.includes('zendesk')) {
    return 'ticket';
  }
  if (lower.includes('survey') || lower.includes('nps')) {
    return 'survey';
  }
  if (lower.includes('review') || lower.includes('appstore') || lower.includes('g2')) {
    return 'review';
  }
  if (lower.includes('reddit') || lower.includes('forum') || lower.includes('market') || lower.includes('community')) {
    return 'forum';
  }
  if (lower.includes('analytic') || lower.includes('metric') || lower.includes('funnel')) {
    return 'analytics';
  }
  return 'note';
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseMarkdownOrText(
  raw: string,
  sourceFile: string,
  sourceType: SignalSourceType,
): Array<Omit<FeedbackSignal, 'id'>> {
  const results: Array<Omit<FeedbackSignal, 'id'>> = [];
  const blocks = raw
    .split(/\n(?=##\s+|\-\s+\*\*|\*\s+\*\*)/g)
    .map((b) => b.trim())
    .filter((b) => b.length > 0 && !b.startsWith('# '));

  if (blocks.length === 0 && raw.trim().length > 0) {
    return [{ sourceFile, sourceType, content: raw.trim() }];
  }

  for (const block of blocks) {
    // Strip top-level document heading if attached before first section
    const cleaned = block
      .replace(/^# [^\n]+\n*/m, '')
      .trim();
    if (cleaned.length < 10) continue;

    // Extract optional metadata markers like "(Segment: Mid-Market)" or "Author: ..."
    const authorMatch = cleaned.match(/(?:Author|Customer|Speaker|User)\s*:\s*([^\n|]+)/i);
    const segmentMatch = cleaned.match(/(?:Segment|Role|Team|Persona)\s*:\s*([^\n|]+)/i);

    results.push({
      sourceFile,
      sourceType,
      author: authorMatch?.[1]?.trim(),
      segment: segmentMatch?.[1]?.trim(),
      content: cleaned,
    });
  }

  if (results.length === 0 && raw.trim().length > 0) {
    results.push({ sourceFile, sourceType, content: raw.trim() });
  }

  return results;
}

function parseCsv(
  raw: string,
  sourceFile: string,
  sourceType: SignalSourceType,
): Array<Omit<FeedbackSignal, 'id'>> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  if (!headerLine) return [];
  const headers = parseCsvLine(headerLine).map((h) => h.toLowerCase());

  const contentIdx = headers.findIndex((h) =>
    ['content', 'quote', 'feedback', 'message', 'text', 'body', 'note'].includes(h),
  );
  const authorIdx = headers.findIndex((h) => ['author', 'customer', 'user', 'name'].includes(h));
  const segmentIdx = headers.findIndex((h) => ['segment', 'role', 'persona', 'tier'].includes(h));

  const results: Array<Omit<FeedbackSignal, 'id'>> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const content = contentIdx >= 0 ? cols[contentIdx] : cols.join(' | ');
    if (!content || content.length < 5) continue;

    results.push({
      sourceFile,
      sourceType,
      author: authorIdx >= 0 ? cols[authorIdx] || undefined : undefined,
      segment: segmentIdx >= 0 ? cols[segmentIdx] || undefined : undefined,
      content,
    });
  }

  return results;
}

function parseJson(
  raw: string,
  sourceFile: string,
  sourceType: SignalSourceType,
): Array<Omit<FeedbackSignal, 'id'>> {
  const parsed: unknown = JSON.parse(raw);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const results: Array<Omit<FeedbackSignal, 'id'>> = [];

  for (const item of items) {
    if (typeof item === 'string' && item.trim().length > 0) {
      results.push({ sourceFile, sourceType, content: item.trim() });
      continue;
    }
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const content =
        (typeof record.content === 'string' && record.content) ||
        (typeof record.quote === 'string' && record.quote) ||
        (typeof record.feedback === 'string' && record.feedback) ||
        (typeof record.text === 'string' && record.text) ||
        JSON.stringify(record);

      results.push({
        sourceFile,
        sourceType,
        author: typeof record.author === 'string' ? record.author : undefined,
        segment: typeof record.segment === 'string' ? record.segment : undefined,
        content: content.trim(),
      });
    }
  }
  return results;
}

export async function loadFeedbackSignals(inputsDir: string): Promise<FeedbackSignal[]> {
  let entries: string[];
  try {
    entries = (await readdir(inputsDir)).sort();
  } catch (error) {
    throw new Error(
      `Failed to read inputs directory "${inputsDir}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const rawSignals: Array<Omit<FeedbackSignal, 'id'>> = [];

  for (const entry of entries) {
    const ext = path.extname(entry).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) continue;

    const fullPath = path.join(inputsDir, entry);
    const raw = await readFile(fullPath, 'utf-8');
    const sourceType = inferSourceType(entry);

    if (ext === '.csv') {
      rawSignals.push(...parseCsv(raw, entry, sourceType));
    } else if (ext === '.json') {
      rawSignals.push(...parseJson(raw, entry, sourceType));
    } else {
      rawSignals.push(...parseMarkdownOrText(raw, entry, sourceType));
    }
  }

  if (rawSignals.length === 0) {
    throw new Error(
      `No feedback signals found in "${inputsDir}". Add .md, .txt, .csv, or .json files with customer notes.`,
    );
  }

  return rawSignals.map((item, idx) => ({
    ...item,
    id: `SIG-${String(idx + 1).padStart(3, '0')}`,
  }));
}
