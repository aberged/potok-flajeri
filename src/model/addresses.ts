// Streets and their house numbers. A value of the `addresses` collection holds
// one whole street; each save of a street writes a new value, and the newest
// value of a street counts. Ids stay when a name or a number changes, so the
// entries keep pointing at their address. Nothing is removed: a street or a
// number that goes is archived, and its flyers stay in the counts.

import type { PotokData } from '../potok';
import { newId } from './ids';
import { toLatin } from './latin';

export type HouseNumber = {
  id: string;
  label: string;
  /** How many letterboxes the address has, when someone counted them. */
  boxes: number | null;
  archived: boolean;
};

export type Street = {
  id: string;
  name: string;
  archived: boolean;
  numbers: HouseNumber[];
};

export type Parity = 'all' | 'odd' | 'even';

export const MAX_NUMBERS = 500;
export const MAX_BOXES = 9999;
export const MAX_LABEL = 20;
export const MAX_STREET_NAME = 120;
export const MAX_ID = 40;

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function newStreet(name = ''): Street {
  return { id: newId(), name, archived: false, numbers: [] };
}

export function newNumber(label: string, boxes: number | null = null): HouseNumber {
  return { id: newId(), label, boxes, archived: false };
}

/** A whole number of letterboxes in [0, MAX_BOXES], or null. */
export function boxesOf(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value.trim()) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= MAX_BOXES ? n : null;
}

function houseNumber(value: unknown): HouseNumber | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = text(raw.id, MAX_ID);
  const label = text(raw.label, MAX_LABEL);
  if (!id || !label) return null;
  return { id, label, boxes: boxesOf(raw.boxes), archived: raw.archived === true };
}

/** A street as stored, or null when it is not one. */
export function fromStreetData(data: unknown): Street | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  const id = text(raw.id, MAX_ID);
  if (!id) return null;

  const seen = new Set<string>();
  const numbers = (Array.isArray(raw.numbers) ? raw.numbers : [])
    .map(houseNumber)
    .filter((n): n is HouseNumber => n !== null && !seen.has(n.id) && (seen.add(n.id), true))
    .slice(0, MAX_NUMBERS);

  return { id, name: text(raw.name, MAX_STREET_NAME), archived: raw.archived === true, numbers };
}

export function toStreetData(street: Street): PotokData {
  return {
    id: street.id,
    name: street.name.trim(),
    archived: street.archived,
    numbers: street.numbers.map((n) => ({ id: n.id, label: n.label.trim(), boxes: n.boxes, archived: n.archived })),
  };
}

/** The newest value of each street: the one with the highest id. */
export function latestStreets<T extends { id: number; street: Street }>(values: T[]): Record<string, T> {
  const latest: Record<string, T> = {};
  for (const value of values) {
    const known = latest[value.street.id];
    if (!known || value.id > known.id) latest[value.street.id] = value;
  }
  return latest;
}

const collator = new Intl.Collator('sr-Latn', { numeric: true, sensitivity: 'base' });

export const compareNames = (a: string, b: string) => collator.compare(a, b);

/**
 * House numbers in the order they stand: 2, 2a, 2b, 10, 10/1, 11, then what
 * does not start with a digit ("bb", for "bez broja").
 */
export function compareHouseNumbers(a: string, b: string): number {
  const ma = /^(\d+)(.*)$/.exec(a.trim());
  const mb = /^(\d+)(.*)$/.exec(b.trim());
  if (ma && !mb) return -1;
  if (!ma && mb) return 1;
  if (!ma || !mb) return collator.compare(a, b);

  const diff = Number(ma[1]) - Number(mb[1]);
  if (diff !== 0) return diff;
  const ra = ma[2].trim();
  const rb = mb[2].trim();
  if (ra === rb) return 0;
  if (ra === '') return -1;
  if (rb === '') return 1;
  return collator.compare(ra, rb);
}

export const sortedNumbers = (numbers: HouseNumber[]) => [...numbers].sort((a, b) => compareHouseNumbers(a.label, b.label));

/** The same label, as people would read it: "12A", "12 a" and "12а" (Cyrillic) are "12a". */
export const labelKey = (label: string) => toLatin(label.toLowerCase().replace(/\s+/g, ''));

const LABEL = /^[0-9a-zčćđšžа-шђјљњћџ][0-9a-zčćđšžа-шђјљњћџ/.-]*$/iu;

/**
 * "1-25, 27a, 31-41" as labels. A range takes every number in it, or only the
 * odd or even ones; a single label stays as typed. Repeats go. What cannot be
 * a house number comes back in `bad`.
 */
export function parseNumberList(input: string, parity: Parity = 'all'): { labels: string[]; bad: string[] } {
  const labels: string[] = [];
  const bad: string[] = [];
  const seen = new Set<string>();
  const add = (label: string) => {
    const key = labelKey(label);
    if (seen.has(key)) return;
    seen.add(key);
    labels.push(label);
  };

  const tokens = input
    .replace(/\s*[-–—]\s*(?=\d)/g, '-')
    .split(/[,;\s]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const range = /^(\d+)-(\d+)$/.exec(token);
    if (range) {
      let from = Number(range[1]);
      let to = Number(range[2]);
      if (from > to) [from, to] = [to, from];
      if (to - from >= MAX_NUMBERS) {
        bad.push(token);
        continue;
      }
      for (let n = from; n <= to; n++) {
        if (parity === 'odd' && n % 2 === 0) continue;
        if (parity === 'even' && n % 2 === 1) continue;
        add(String(n));
      }
      continue;
    }

    if (token.length <= MAX_LABEL && LABEL.test(token)) add(token);
    else bad.push(token);
  }

  return { labels, bad };
}

/**
 * Adds labels to a street. A label the street has already stays as it is;
 * an archived one comes back.
 */
export function addNumbers(street: Street, labels: string[]): { street: Street; added: number; restored: number; skipped: number } {
  const numbers = street.numbers.map((n) => ({ ...n }));
  const byKey = new Map(numbers.map((n) => [labelKey(n.label), n]));
  let added = 0;
  let restored = 0;
  let skipped = 0;

  for (const label of labels) {
    const known = byKey.get(labelKey(label));
    if (known?.archived) {
      known.archived = false;
      restored++;
    } else if (known) {
      skipped++;
    } else {
      const fresh = newNumber(label);
      numbers.push(fresh);
      byKey.set(labelKey(label), fresh);
      added++;
    }
  }

  return { street: { ...street, numbers }, added, restored, skipped };
}

export type StreetProblem = 'streetName' | 'duplicateStreet' | 'numberLabel' | 'duplicateNumber' | 'tooMany';

/** What keeps a street from being saved; `others` are the other streets. */
export function streetProblems(street: Street, others: Street[] = []): StreetProblem[] {
  const problems: StreetProblem[] = [];
  const name = street.name.trim();
  if (!name) problems.push('streetName');
  else if (others.some((o) => o.id !== street.id && !o.archived && compareNames(o.name.trim(), name) === 0)) problems.push('duplicateStreet');

  if (street.numbers.some((n) => n.label.trim() === '' || n.label.trim().length > MAX_LABEL)) problems.push('numberLabel');
  const keys = street.numbers.filter((n) => n.label.trim() !== '').map((n) => labelKey(n.label));
  if (new Set(keys).size !== keys.length) problems.push('duplicateNumber');
  if (street.numbers.length > MAX_NUMBERS) problems.push('tooMany');
  return problems;
}

/** The labels a street has more than once, for marking them. */
export function duplicateLabels(street: Street): Set<string> {
  const counts = new Map<string, number>();
  for (const n of street.numbers) counts.set(labelKey(n.label), (counts.get(labelKey(n.label)) ?? 0) + 1);
  return new Set([...counts].filter(([key, count]) => key !== '' && count > 1).map(([key]) => key));
}
