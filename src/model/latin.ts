// Serbian Cyrillic as Latin, letter by letter, for comparing what people
// typed in either script: "Ђуре 12а" and "Đure 12a" are the same address.

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l',
  љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'ć', у: 'u', ф: 'f',
  х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š',
};

/** Lowercase Serbian Cyrillic letters as Latin; anything else stays. */
export function toLatin(text: string): string {
  return text.replace(/[а-шђјљњћџ]/g, (letter) => CYRILLIC[letter] ?? letter);
}
