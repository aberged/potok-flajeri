// Finding an address as people type it: "glavna 12", "Đure 4", "ђуре".

import { labelKey, type HouseNumber, type Street } from './addresses';

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'd', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l',
  љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f',
  х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's',
};

/** Text as a search compares it: no case, no marks, Cyrillic as Latin, "dj" as "đ". */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яђјљњћџ]/g, (letter) => CYRILLIC[letter] ?? letter)
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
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
