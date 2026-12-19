// Tables for exporting: streets and numbers, the flyers left per address and
// per street, and the entries themselves. Rows only; the store adds the
// translated headers and writes them as CSV or .xlsx.

import { compareNames, sortedNumbers, type Street } from './addresses';
import type { Drop } from './drops';
import type { Cell } from './sheet';
import type { Totals } from './totals';

export type FlyerWords = { archived: string };

export type AddressName = { street: string; number: string };

export type EntryValue = {
  id: number;
  drop: Drop;
  inserted_at: string;
  creator_username: string | null;
};

const streetOrder = (streets: Street[]) => [...streets].sort((a, b) => compareNames(a.name, b.name));

/**
 * Streets and numbers as a table: one row per number in use, a street without
 * numbers one row with an empty number. Archived streets and numbers stay out,
 * so the file can be imported again without restoring them.
 */
export function addressRows(streets: Street[]): Cell[][] {
  const rows: Cell[][] = [];
  for (const street of streetOrder(streets)) {
    if (street.archived) continue;
    const numbers = sortedNumbers(street.numbers.filter((n) => !n.archived));
    if (numbers.length === 0) rows.push([street.name, null, null]);
    else for (const n of numbers) rows.push([street.name, n.label, n.boxes]);
  }
  return rows;
}

/**
 * Flyers per address: every number in use, with 0 when nothing was left, and
 * archived numbers or streets only when they hold flyers, marked as archived.
 */
export function flyerRows(streets: Street[], totals: Totals, words: FlyerWords): Cell[][] {
  const rows: Cell[][] = [];
  for (const street of streetOrder(streets)) {
    for (const number of sortedNumbers(street.numbers)) {
      const flyers = totals.byAddress[number.id] ?? 0;
      const archived = street.archived || number.archived;
      if (archived && flyers === 0) continue;
      rows.push([street.name, number.label, number.boxes, flyers, archived ? words.archived : null]);
    }
  }
  return rows;
}

/** Flyers per street: numbers in use, letterboxes where counted, and the street's total. */
export function streetRows(streets: Street[], totals: Totals, words: FlyerWords): Cell[][] {
  const rows: Cell[][] = [];
  for (const street of streetOrder(streets)) {
    const flyers = totals.byStreet[street.id] ?? 0;
    if (street.archived && flyers === 0) continue;
    const active = street.numbers.filter((n) => !n.archived);
    const known = active.filter((n) => n.boxes !== null);
    const boxes = known.length > 0 ? known.reduce((sum, n) => sum + (n.boxes ?? 0), 0) : null;
    rows.push([street.name, active.length, boxes, flyers, street.archived ? words.archived : null]);
  }
  return rows;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** An ISO time as "2026-12-19 14:05", in the viewer's time zone. */
export function stamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Entries, the newest first, with negative numbers for corrections. */
export function entryRows(drops: EntryValue[], addressOf: (addressId: string) => AddressName | null): Cell[][] {
  return [...drops]
    .sort((a, b) => b.id - a.id)
    .map((value) => {
      const place = addressOf(value.drop.a);
      return [place?.street ?? '', place?.number ?? '', value.drop.n, stamp(value.inserted_at), value.creator_username ?? ''];
    });
}

/** "adrese-2026-12-19.csv", with the group's name in between when there is one. */
export function exportFileName(prefix: string, ext: 'csv' | 'xlsx', group = '', date = new Date()): string {
  const clean = group
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
    .slice(0, 40)
    .replace(/-+$/, '');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${[prefix, clean, day].filter(Boolean).join('-')}.${ext}`;
}
