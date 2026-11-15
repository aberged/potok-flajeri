// Finding an address as people type it: "glavna 12", "Đure 4", "ђуре".

import { labelKey, type HouseNumber, type Street } from './addresses';
import { toLatin } from './latin';

/** Text as a search compares it: no case, no marks, Cyrillic as Latin, "dj" as "đ". */
export function fold(text: string): string {
  return toLatin(text.toLowerCase())
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/dj/g, 'd');
}

export type Found<T> = { value: T; numbers: HouseNumber[] };

/**
 * Streets whose name has every word of the search, each with its numbers in
 * use that start with one of the search's numbers (all of them when it has
 * none). A street that matches by name alone shows even without numbers.
 */
export function searchStreets<T extends { street: Street }>(streets: T[], query: string): Found<T>[] {
  const tokens = fold(query).split(/[\s,]+/).filter(Boolean);
  const words = tokens.filter((token) => !/^\d/.test(token));
  const numbers = tokens.filter((token) => /^\d/.test(token));

  const found: Found<T>[] = [];
  for (const value of streets) {
    const name = fold(value.street.name);
    if (!words.every((word) => name.includes(word))) continue;
    const active = value.street.numbers.filter((n) => !n.archived);
    const matching = numbers.length === 0 ? active : active.filter((n) => numbers.some((token) => labelKey(n.label).startsWith(token)));
    if (matching.length > 0 || (numbers.length === 0 && words.length > 0)) found.push({ value, numbers: matching });
  }
  return found;
}
