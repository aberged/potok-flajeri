// One entry: how many flyers someone left at an address. A negative number
// corrects an earlier mistake; values cannot be changed, so a correction is
// an entry of its own and the history keeps both.

import type { PotokData } from '../potok';

export type Drop = {
  /** The house number's id. */
  a: string;
  /** The street's id, so that a street's count does not need the street. */
  s: string;
  /** Flyers left; below zero for a correction, never zero. */
  n: number;
};

export const MAX_AMOUNT = 9999;
const MAX_ID = 40;

const id = (value: unknown) => (typeof value === 'string' && value.trim() !== '' && value.length <= MAX_ID ? value.trim() : null);

const amountOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n !== 0 && Math.abs(n) <= MAX_AMOUNT;

export function fromDropData(data: unknown): Drop | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  const a = id(raw.a);
  const s = id(raw.s);
  if (!a || !s || !amountOk(raw.n)) return null;
  return { a, s, n: raw.n };
}

export function toDropData(drop: Drop): PotokData {
  return { a: drop.a, s: drop.s, n: drop.n };
}

/**
 * What a typed amount means: a whole number other than zero, at most
 * MAX_AMOUNT either way. "−3" (a typographic minus) and "+5" read too.
 */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/[−–—]/g, '-').replace(/\s+/g, '');
  if (!/^[+-]?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return amountOk(n) ? n : null;
}
