// Reading a table from a file people already have: CSV, as Excel or Google
// Sheets save it, or an Excel workbook (.xlsx). An .xlsx is a zip of XML
// files; the browser inflates it (DecompressionStream) and the few tags a
// table needs are read here, so the app carries no spreadsheet library.

export type Sheet = { name: string; rows: string[][] };

export type SheetError = 'oldXls' | 'unreadable' | 'empty' | 'tooBig';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 20_000;
const MAX_COLUMNS = 50;

// ---------- Text ----------

/**
 * UTF-8 when the bytes are UTF-8; otherwise Windows-1250, the code page in
 * which Excel saves a CSV on a Serbian (or any Central European) Windows.
 */
export function decodeText(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1250').decode(bytes);
  }
  return text.replace(/^﻿/, '');
}

/** The delimiter the first lines use most, outside quotes: `;` from a Serbian Excel, `,` or a tab otherwise. */
function delimiterOf(text: string): string {
  const head = text.split(/\r?\n/).slice(0, 10).join('\n').replace(/"[^"]*"/g, '');
  const counts = [';', ',', '\t'].map((d) => ({ d, n: head.split(d).length - 1 }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ',';
}

/** CSV as rows of cells, quotes and line breaks inside quotes included. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '');
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      if (rows.length >= MAX_ROWS) return rows;
    } else {
      cell += ch;
    }
  }

  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// ---------- Zip ----------

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The files of a zip by name, read when asked for. Stored and deflated entries only, as Office writes them. */
export function readZip(bytes: Uint8Array): Map<string, () => Promise<Uint8Array>> {
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('not a zip');

  const count = u16(bytes, end + 10);
  let at = u32(bytes, end + 16);
  const files = new Map<string, () => Promise<Uint8Array>>();
  const names = new TextDecoder();

  for (let n = 0; n < count; n++) {
    if (u32(bytes, at) !== 0x02014b50) throw new Error('bad central directory');
    const method = u16(bytes, at + 10);
    const size = u32(bytes, at + 20);
    const nameLength = u16(bytes, at + 28);
    const extraLength = u16(bytes, at + 30);
    const commentLength = u16(bytes, at + 32);
    const local = u32(bytes, at + 42);
    const name = names.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extraLength + commentLength;

    files.set(name, async () => {
      if (u32(bytes, local) !== 0x04034b50) throw new Error('bad local header');
      const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflate(data);
      throw new Error(`zip method ${method}`);
    });
  }

  return files;
}

// ---------- XML, just enough ----------

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

function unescapeXml(text: string): string {
  return text
    .replace(/&(lt|gt|amp|quot|apos);/g, (_, name: string) => ENTITIES[name])
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/_x([0-9A-F]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

/** Tag names without their namespace prefix: `<x:c>` reads as `<c>`. */
const plain = (xml: string) => xml.replace(/<(\/?)[A-Za-z_][\w.-]*:/g, '<$1');

const attr = (attrs: string, name: string) => {
  const match = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs);
  return match ? unescapeXml(match[1]) : null;
};

/** The text of every `<t>` in a piece of XML, phonetic runs left out. */
const texts = (xml: string) =>
  [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1])).join('');

/** "C12" → column 2 (from 0), row 12. */
function cellRef(ref: string | null): { col: number; row: number } | null {
  const match = ref ? /^([A-Z]+)(\d+)$/i.exec(ref) : null;
  if (!match) return null;
  const col = [...match[1].toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  return { col, row: Number(match[2]) };
}

/** A number as people would write it: 12 and not 12.000000001. */
function numberText(value: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  const rounded = Math.round(n);
  return Math.abs(n - rounded) < 1e-9 ? String(rounded) : String(n);
}

function sheetRows(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  let lastRow = 0;
  let nextCol = 0;

  for (const rowMatch of plain(xml).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rowNumber = Number(attr(rowMatch[1], 'r')) || lastRow + 1;
    lastRow = rowNumber;
    nextCol = 0;
    if (rowNumber > MAX_ROWS) break;
    const row: string[] = [];

    for (const cell of (rowMatch[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = cellRef(attr(cell[1], 'r'));
      const col = ref ? ref.col : nextCol;
      nextCol = col + 1;
      if (col >= MAX_COLUMNS) continue;

      const type = attr(cell[1], 't');
      const body = cell[2] ?? '';
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value = '';
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = texts(body);
      else if (type === 'str' || type === 'e') value = v !== undefined ? unescapeXml(v) : '';
      else if (type === 'b') value = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '';
      else if (v !== undefined) value = numberText(unescapeXml(v));

      while (row.length < col) row.push('');
      row[col] = value;
    }

    while (rows.length < rowNumber - 1) rows.push([]);
    rows[rowNumber - 1] = row;
  }

  return rows;
}

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/** Every sheet of an .xlsx, in the workbook's order, with its rows. */
export async function readXlsx(bytes: Uint8Array): Promise<Sheet[]> {
  const files = readZip(bytes);
  const read = async (name: string) => {
    const file = files.get(name);
    return file ? decode(await file()) : null;
  };

  const workbook = await read('xl/workbook.xml');
  if (!workbook) throw new Error('no workbook');
  const rels = (await read('xl/_rels/workbook.xml.rels')) ?? '';
  const sharedXml = await read('xl/sharedStrings.xml');
  const shared = sharedXml ? [...plain(sharedXml).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1])) : [];

  const targets = new Map<string, string>();
  for (const rel of plain(rels).matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = attr(rel[1], 'Id');
    const target = attr(rel[1], 'Target');
    if (id && target) targets.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  }

  const sheets: Sheet[] = [];
  for (const sheet of plain(workbook).matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const id = attr(sheet[1], 'r:id') ?? attr(sheet[1], 'id');
    const path = id ? targets.get(id) : undefined;
    const xml = path ? await read(path.replace(/\/\.\//g, '/')) : null;
    if (xml) sheets.push({ name: attr(sheet[1], 'name') ?? `${sheets.length + 1}`, rows: sheetRows(xml, shared) });
  }
  return sheets;
}

// ---------- A file ----------

const isEmpty = (rows: string[][]) => rows.every((row) => row.every((cell) => cell.trim() === ''));

/** The sheets of a file, whatever it is: an .xlsx by its zip signature, an old .xls refused, the rest read as CSV. */
export async function readSheets(bytes: Uint8Array, fileName: string): Promise<{ sheets: Sheet[] } | { error: SheetError }> {
  if (bytes.length > MAX_FILE_BYTES) return { error: 'tooBig' };
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return { error: 'oldXls' };

  let sheets: Sheet[];
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      sheets = await readXlsx(bytes);
    } catch {
      return { error: 'unreadable' };
    }
  } else {
    if (/\.(xlsx?|ods|numbers)$/i.test(fileName)) return { error: 'unreadable' };
    const text = decodeText(bytes);
    // A binary file read as text is full of control characters.
    if (/[\u0000-\u0008\u000e-\u001f]/.test(text.slice(0, 2000))) return { error: 'unreadable' };
    sheets = [{ name: fileName.replace(/\.[^.]+$/, '') || 'CSV', rows: parseCsv(text) }];
  }

  sheets = sheets.filter((sheet) => !isEmpty(sheet.rows));
  return sheets.length > 0 ? { sheets } : { error: 'empty' };
}
