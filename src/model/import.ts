// Streets and numbers from a table: which column is what, the rows read into
// streets, and how each street joins what is there already. An import only
// adds: a new street, a new number, letterboxes where the table has them, and
// back from the archive what the table names. Nothing is archived by it.

import { MAX_NUMBERS, boxesOf, labelKey, newNumber, newStreet, parseNumberList, type Street } from './addresses';
import { fold } from './search';

export type ColumnMapping = {
  /** The first row names the columns. */
  header: boolean;
  street: number;
  /** null: the number is at the end of the street's cell ("Glavna 12a"). */
  number: number | null;
  boxes: number | null;
};

export type ImportedNumber = { label: string; boxes: number | null };
export type ImportedStreet = { name: string; numbers: ImportedNumber[] };

export type RowProblem = { row: number; kind: 'noStreet' | 'badNumber' | 'badBoxes'; text: string };

export type ReadResult = { streets: ImportedStreet[]; problems: RowProblem[]; rows: number };

const STREET_WORDS = /ulic|улиц|street|naziv|назив|adres|адрес/i;
const NUMBER_WORDS = /broj|број|kućn|kucn|кућн|number|house|^br\.?$|^бр\.?$|^no\.?$|^#$/i;
const BOXES_WORDS = /sandu|сандуч|box|mail|pošt|post|пошт/i;

const cell = (row: string[] | undefined, col: number | null) => (col === null || !row ? '' : (row[col] ?? '').replace(/\s+/g, ' ').trim());

const looksLikeNumbers = (value: string) => value !== '' && parseNumberList(value).bad.length === 0 && /^\d/.test(value);

/** A first guess at the columns, from the names in the first row or else from what the cells hold. */
export function detectColumns(rows: string[][]): ColumnMapping {
  const first = rows.find((row) => row.some((c) => c.trim() !== '')) ?? [];
  const find = (words: RegExp, except: number[] = []) => first.findIndex((c, i) => !except.includes(i) && words.test(c.trim()));

  const boxes = find(BOXES_WORDS);
  const number = find(NUMBER_WORDS, [boxes]);
  const street = find(STREET_WORDS, [boxes, number]);
  if (street >= 0 || number >= 0) {
    return {
      header: true,
      street: street >= 0 ? street : number === 0 ? 1 : 0,
      number: number >= 0 ? number : null,
      boxes: boxes >= 0 ? boxes : null,
    };
  }

  // No names: street, number and letterboxes in that order, when the cells say so.
  const sample = rows.slice(0, 50).filter((row) => row.some((c) => c.trim() !== ''));
  const share = (col: number, test: (v: string) => boolean) => {
    const values = sample.map((row) => cell(row, col)).filter(Boolean);
    return values.length > 0 ? values.filter(test).length / values.length : 0;
  };
  const width = Math.max(0, ...sample.map((row) => row.length));
  const numberCol = width > 1 && share(1, looksLikeNumbers) >= 0.6 ? 1 : null;
  const boxesCol = numberCol !== null && width > 2 && share(2, (v) => boxesOf(v) !== null) >= 0.6 ? 2 : null;
  return { header: false, street: 0, number: numberCol, boxes: boxesCol };
}

/** "Glavna 12a" → street and number; a cell without a number at its end stays a street. */
function splitAddress(text: string): { street: string; number: string } {
  const match = /^(.*?\D)[\s,]+(\d[\w/.-]*(?:\s*[-–]\s*\d+)?)$/u.exec(text);
  return match ? { street: match[1].replace(/[\s,]+$/, ''), number: match[2] } : { street: text, number: '' };
}

/**
 * The table's rows as streets with their numbers, in the order they first
 * come. An empty street cell is the street of the row above, as in a table
 * that names each street once. A number cell may hold a list or a range
 * ("1-25, 27a"); letterboxes then go to none of them, as they cannot be split.
 */
export function readAddresses(rows: string[][], mapping: ColumnMapping): ReadResult {
  const byKey = new Map<string, { street: ImportedStreet; numbers: Map<string, ImportedNumber> }>();
  const problems: RowProblem[] = [];
  let last: string | null = null;
  let counted = 0;

  rows.forEach((row, index) => {
    if (index === 0 && mapping.header) return;
    if (!row.some((c) => c.trim() !== '')) return;
    counted++;
    const rowNumber = index + 1;

    let streetText = cell(row, mapping.street);
    let numberText = cell(row, mapping.number);
    if (mapping.number === null && streetText) ({ street: streetText, number: numberText } = splitAddress(streetText));

    if (!streetText) {
      if (last === null) {
        problems.push({ row: rowNumber, kind: 'noStreet', text: numberText });
        return;
      }
      streetText = last;
    }
    last = streetText;

    const key = fold(streetText);
    let entry = byKey.get(key);
    if (!entry) {
      entry = { street: { name: streetText, numbers: [] }, numbers: new Map() };
      byKey.set(key, entry);
    }
    if (!numberText) return;

    const { labels, bad } = parseNumberList(numberText);
    if (bad.length > 0) problems.push({ row: rowNumber, kind: 'badNumber', text: bad.join(', ') });

    const boxesText = cell(row, mapping.boxes);
    let boxes: number | null = null;
    if (boxesText) {
      boxes = boxesOf(boxesText);
      if (boxes === null) problems.push({ row: rowNumber, kind: 'badBoxes', text: boxesText });
    }

    for (const label of labels) {
      const known = entry.numbers.get(labelKey(label));
      const value = labels.length === 1 ? boxes : null;
      if (known) {
        if (value !== null) known.boxes = value;
      } else {
        const fresh = { label, boxes: value };
        entry.numbers.set(labelKey(label), fresh);
        entry.street.numbers.push(fresh);
      }
    }
  });

  return { streets: [...byKey.values()].map((e) => e.street), problems, rows: counted };
}

export type Merge = {
  street: Street;
  created: boolean;
  /** The street was archived and the table names it. */
  restoredStreet: boolean;
  added: number;
  restored: number;
  /** Numbers whose letterboxes changed. */
  boxes: number;
  changed: boolean;
  tooMany: boolean;
};

/** A street from the table joined with the street as it is, or a new one. */
export function mergeStreet(existing: Street | null, imported: ImportedStreet): Merge {
  const street: Street = existing ? structuredClone(existing) : newStreet(imported.name);
  const restoredStreet = existing?.archived === true;
  street.archived = false;
  const byKey = new Map(street.numbers.map((n) => [labelKey(n.label), n]));
  let added = 0;
  let restored = 0;
  let boxes = 0;

  for (const number of imported.numbers) {
    const known = byKey.get(labelKey(number.label));
    if (!known) {
      const fresh = newNumber(number.label, number.boxes);
      street.numbers.push(fresh);
      byKey.set(labelKey(number.label), fresh);
      added++;
      continue;
    }
    if (known.archived) {
      known.archived = false;
      restored++;
    }
    if (number.boxes !== null && number.boxes !== known.boxes) {
      known.boxes = number.boxes;
      boxes++;
    }
  }

  const created = existing === null;
  return {
    street,
    created,
    restoredStreet,
    added,
    restored,
    boxes,
    changed: created || restoredStreet || added > 0 || restored > 0 || boxes > 0,
    tooMany: street.numbers.length > MAX_NUMBERS,
  };
}

/** The street a table's street is: the same name, as a search reads it; one in use before an archived one. */
export function matchStreet<T extends { street: Street }>(existing: T[], name: string): T | null {
  const nameKey = (text: string) => fold(text.replace(/\s+/g, ' ').trim());
  const key = nameKey(name);
  const same = existing.filter((v) => nameKey(v.street.name) === key);
  return same.find((v) => !v.street.archived) ?? same[0] ?? null;
}

export type PlanItem = { imported: ImportedStreet; existingId: string | null; merge: Merge };

export type Plan = {
  items: PlanItem[];
  newStreets: number;
  added: number;
  restored: number;
  boxes: number;
  /** Streets that would be written. */
  writes: number;
};

export function planImport<T extends { street: Street }>(imported: ImportedStreet[], existing: T[]): Plan {
  const items = imported.map((street) => {
    const match = matchStreet(existing, street.name);
    return { imported: street, existingId: match?.street.id ?? null, merge: mergeStreet(match?.street ?? null, street) };
  });

  const writable = items.filter((item) => item.merge.changed && !item.merge.tooMany);
  return {
    items,
    newStreets: writable.filter((item) => item.merge.created).length,
    added: writable.reduce((sum, item) => sum + item.merge.added, 0),
    restored: writable.reduce((sum, item) => sum + item.merge.restored + (item.merge.restoredStreet ? 1 : 0), 0),
    boxes: writable.reduce((sum, item) => sum + item.merge.boxes, 0),
    writes: writable.length,
  };
}
