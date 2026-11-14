// Counts made from the entries: per address, per street and in all. A street
// counts the entries that name it, so an archived address still adds to its
// street and to the whole.

import type { Street } from './addresses';
import type { Drop } from './drops';

export type Totals = {
  byAddress: Record<string, number>;
  byStreet: Record<string, number>;
  all: number;
  entries: number;
};

export const emptyTotals = (): Totals => ({ byAddress: {}, byStreet: {}, all: 0, entries: 0 });

/** Adds one entry to the counts, or takes it away with `sign` -1. */
export function addDrop(totals: Totals, drop: Drop, sign: 1 | -1 = 1): Totals {
  const n = drop.n * sign;
  totals.byAddress[drop.a] = (totals.byAddress[drop.a] ?? 0) + n;
  totals.byStreet[drop.s] = (totals.byStreet[drop.s] ?? 0) + n;
  totals.all += n;
  totals.entries += sign;
  return totals;
}

export function computeTotals(drops: { drop: Drop }[]): Totals {
  return drops.reduce((totals, value) => addDrop(totals, value.drop), emptyTotals());
}

export type Coverage = {
  /** Numbers in use. */
  addresses: number;
  /** Of those, how many have flyers. */
  covered: number;
  /** Letterboxes, where someone counted them. */
  boxes: number;
  /** How many numbers have a count of letterboxes. */
  boxesKnown: number;
};

/** How far a street is done, over its numbers in use. */
export function coverage(street: Street, totals: Totals): Coverage {
  const result: Coverage = { addresses: 0, covered: 0, boxes: 0, boxesKnown: 0 };
  for (const n of street.numbers) {
    if (n.archived) continue;
    result.addresses++;
    if ((totals.byAddress[n.id] ?? 0) > 0) result.covered++;
    if (n.boxes !== null) {
      result.boxes += n.boxes;
      result.boxesKnown++;
    }
  }
  return result;
}

export function addCoverage(a: Coverage, b: Coverage): Coverage {
  return {
    addresses: a.addresses + b.addresses,
    covered: a.covered + b.covered,
    boxes: a.boxes + b.boxes,
    boxesKnown: a.boxesKnown + b.boxesKnown,
  };
}

export type HistoryRow<T> = { value: T; n: number; after: number };

/**
 * An address's entries, the newest first, each with the count right after it.
 * The running count goes in the order the entries were written (by id).
 */
export function addressHistory<T extends { id: number; drop: Drop }>(drops: T[], address: string): HistoryRow<T>[] {
  const rows: HistoryRow<T>[] = [];
  let sum = 0;
  for (const value of drops.filter((d) => d.drop.a === address).sort((a, b) => a.id - b.id)) {
    sum += value.drop.n;
    rows.push({ value, n: value.drop.n, after: sum });
  }
  return rows.reverse();
}
