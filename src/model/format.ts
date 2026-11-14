// Numbers and times in the viewer's language.

export type Lang = 'sr' | 'sr-Cyrl' | 'en';

const LOCALES: Record<Lang, string> = { sr: 'sr-Latn-RS', 'sr-Cyrl': 'sr-Cyrl-RS', en: 'en-GB' };

export const locale = (lang: Lang) => LOCALES[lang];

export function number(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 0 }).format(n);
}

/** "+5", "−3" (a real minus sign), "0". */
export function signed(n: number, lang: Lang): string {
  const text = number(Math.abs(n), lang);
  return n > 0 ? `+${text}` : n < 0 ? `−${text}` : text;
}

/** A share in whole percent, or null without a whole. */
export function percent(part: number, whole: number): number | null {
  if (!(whole > 0)) return null;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}

/** "sub, 14. nov." */
export function day(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
}

export function clock(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** The time alone today, the day and the time otherwise; the year when it is not this one. */
export function when(iso: string, lang: Lang, now = Date.now()): string {
  const date = new Date(iso);
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return clock(iso, lang);
  if (date.getFullYear() !== today.getFullYear()) {
    return new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  }
  return `${day(iso, lang)} ${clock(iso, lang)}`;
}
