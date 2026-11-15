// Importing streets and numbers from a file: read it, guess the columns, show
// what would change, then write the streets one by one. Each street joins the
// street as it is at the moment it is written, so a change someone made
// meanwhile stays. Potok takes about 30 writes at once and three a second
// after that; a refused write waits and goes again.

import { toStreetData } from '../model/addresses';
import { ADDRESSES } from '../model/config';
import { detectColumns, matchStreet, mergeStreet, planImport, readAddresses, type ColumnMapping, type Plan, type ReadResult } from '../model/import';
import { readSheets, type Sheet, type SheetError } from '../model/sheet';
import type { PotokError } from '../potok';
import { putStreet } from './data';
import { state, update, type Value } from './state';

export type ImportState = {
  fileName: string;
  reading: boolean;
  error: SheetError | null;
  sheets: Sheet[];
  sheet: number;
  mapping: ColumnMapping;
  running: boolean;
  progress: { done: number; total: number };
  result: { written: number; failed: number; lastError: PotokError | null } | null;
};

const RETRIES = 12;
const RETRY_MS = 1_500;

const blank = (fileName: string): ImportState => ({
  fileName,
  reading: true,
  error: null,
  sheets: [],
  sheet: 0,
  mapping: { header: false, street: 0, number: 1, boxes: null },
  running: false,
  progress: { done: 0, total: 0 },
  result: null,
});

export async function openImportFile(file: File) {
  update((s) => (s.importer = blank(file.name)));
  let reply: Awaited<ReturnType<typeof readSheets>>;
  try {
    reply = await readSheets(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch {
    reply = { error: 'unreadable' };
  }

  update((s) => {
    if (!s.importer || s.importer.fileName !== file.name) return;
    s.importer.reading = false;
    if ('error' in reply) {
      s.importer.error = reply.error;
      return;
    }
    s.importer.sheets = reply.sheets;
    s.importer.mapping = detectColumns(reply.sheets[0].rows);
  });
}

export function closeImport() {
  if (state.importer?.running) return;
  update((s) => (s.importer = null));
}

export function setImportSheet(index: number) {
  update((s) => {
    if (!s.importer?.sheets[index]) return;
    s.importer.sheet = index;
    s.importer.mapping = detectColumns(s.importer.sheets[index].rows);
    s.importer.result = null;
  });
}

export function setImportMapping(change: (mapping: ColumnMapping) => void) {
  update((s) => {
    if (!s.importer) return;
    change(s.importer.mapping);
    s.importer.result = null;
  });
}

// What the table reads as and what it would change, worked out once per change.
let memoKey: unknown[] = [];
let memo: { read: ReadResult; plan: Plan } | null = null;

export function importPreview(): { read: ReadResult; plan: Plan } | null {
  const importer = state.importer;
  const sheet = importer?.sheets[importer.sheet];
  if (!importer || !sheet) return null;
  const key = [sheet.rows, JSON.stringify(importer.mapping), state.streets];
  if (memo && key.every((part, i) => part === memoKey[i])) return memo;

  const read = readAddresses(sheet.rows, importer.mapping);
  memo = { read, plan: planImport(read.streets, Object.values(state.streets)) };
  memoKey = key;
  return memo;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function write(data: object): Promise<{ ok: true; value: Value } | PotokError> {
  for (let attempt = 0; ; attempt++) {
    const reply = await window.potok.insertValue(data, { collection: ADDRESSES }).catch(() => ({ ok: false, error: 'disconnected' }) as PotokError);
    if (reply.ok || reply.error !== 'rate_limited' || attempt >= RETRIES) return reply as { ok: true; value: Value } | PotokError;
    await wait(RETRY_MS);
  }
}

export async function runImport() {
  const importer = state.importer;
  const preview = importPreview();
  if (!importer || !preview || importer.running) return;

  const todo = preview.plan.items.filter((item) => item.merge.changed && !item.merge.tooMany).map((item) => item.imported);
  update((s) => {
    if (!s.importer) return;
    s.importer.running = true;
    s.importer.progress = { done: 0, total: todo.length };
    s.importer.result = null;
  });

  let written = 0;
  let failed = 0;
  let lastError: PotokError | null = null;

  for (const imported of todo) {
    // The street as it is now: someone may have changed or added it meanwhile.
    const current = matchStreet(Object.values(state.streets), imported.name);
    const merge = mergeStreet(current?.street ?? null, imported);
    if (merge.changed && !merge.tooMany) {
      const reply = await write(toStreetData(merge.street));
      if (reply.ok) {
        putStreet(reply.value);
        written++;
      } else {
        failed++;
        lastError = reply;
      }
    }
    update((s) => s.importer && (s.importer.progress.done += 1));
  }

  update((s) => {
    if (!s.importer) return;
    s.importer.running = false;
    s.importer.result = { written, failed, lastError };
  });
}
