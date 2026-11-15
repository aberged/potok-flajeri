import { describe, expect, it } from 'vitest';
import { keys, toCyrillic, translator } from '../i18n';
import {
  addNumbers,
  compareHouseNumbers,
  duplicateLabels,
  fromStreetData,
  latestStreets,
  newNumber,
  parseNumberList,
  streetProblems,
  toStreetData,
  type Street,
} from './addresses';
import { ADDRESSES, DROPS, HISTORY, defaultSettings, fromConfigData, rulesFor, toConfigData } from './config';
import { fromDropData, parseAmount, toDropData } from './drops';
import { percent, signed } from './format';
import { fold, searchStreets } from './search';
import { addDrop, addressHistory, computeTotals, coverage, emptyTotals } from './totals';

const street = (id: string, name: string, labels: string[], extra: Partial<Street> = {}): Street => ({
  id,
  name,
  archived: false,
  numbers: labels.map((label) => ({ ...newNumber(label), id: `${id}-${label}` })),
  ...extra,
});

describe('house numbers', () => {
  it('sort as they stand on a street', () => {
    const labels = ['bb', '10', '2b', '1', '10/1', '2', '11', '2a', '10a', 'BB'];
    expect([...labels].sort(compareHouseNumbers)).toEqual(['1', '2', '2a', '2b', '10', '10/1', '10a', '11', 'bb', 'BB']);
  });

  it('read lists with ranges', () => {
    expect(parseNumberList('1-5, 7a, 9').labels).toEqual(['1', '2', '3', '4', '5', '7a', '9']);
    expect(parseNumberList('1 - 9', 'odd').labels).toEqual(['1', '3', '5', '7', '9']);
    expect(parseNumberList('10–2', 'even').labels).toEqual(['2', '4', '6', '8', '10']);
    expect(parseNumberList('3;3 3, 12/1 bb').labels).toEqual(['3', '12/1', 'bb']);
  });

  it('take Cyrillic letters, the same as Latin ones', () => {
    expect(parseNumberList('12а, 12a, 2ц, 4Б').labels).toEqual(['12а', '2ц', '4Б']);
    const s = street('s', 'Глaвна', ['12a']);
    expect(addNumbers(s, ['12а', '2c']).skipped).toBe(1);
  });

  it('keep parity to ranges and repeats out', () => {
    expect(parseNumberList('1-4, 7', 'even').labels).toEqual(['2', '4', '7']);
    expect(parseNumberList('5, 5A, 5a').labels).toEqual(['5', '5A']);
  });

  it('say what cannot be a house number', () => {
    const { labels, bad } = parseNumberList('1, #4, 1-9999, ?');
    expect(labels).toEqual(['1']);
    expect(bad).toEqual(['#4', '1-9999', '?']);
  });

  it('add to a street, restoring archived ones and skipping known ones', () => {
    const s = street('s', 'Glavna', ['1', '2', '3']);
    s.numbers[1].archived = true;
    const result = addNumbers(s, ['1', '2', '4']);
    expect(result).toMatchObject({ added: 1, restored: 1, skipped: 1 });
    expect(result.street.numbers.map((n) => [n.label, n.archived])).toEqual([
      ['1', false],
      ['2', false],
      ['3', false],
      ['4', false],
    ]);
    expect(s.numbers[1].archived).toBe(true);
  });
});

describe('streets', () => {
  it('round-trip through their data and drop what is broken', () => {
    const s = street('s', ' Glavna ', ['1', '2']);
    s.numbers[0].boxes = 12;
    const back = fromStreetData(toStreetData(s));
    expect(back).toEqual({ ...s, name: 'Glavna' });

    const broken = fromStreetData({ id: 'x', name: 5, numbers: [{ id: 'a', label: '1', boxes: -3 }, { id: 'a', label: '2' }, { label: '3' }, 'z'] });
    expect(broken).toEqual({ id: 'x', name: '', archived: false, numbers: [{ id: 'a', label: '1', boxes: null, archived: false }] });
    expect(fromStreetData({ name: 'no id' })).toBeNull();
  });

  it('count by their newest value', () => {
    const a1 = { id: 1, street: street('a', 'Prva', ['1']) };
    const b1 = { id: 2, street: street('b', 'Druga', []) };
    const a2 = { id: 3, street: street('a', 'Prva ulica', ['1', '2'], { archived: true }) };
    const latest = latestStreets([a2, a1, b1]);
    expect(Object.keys(latest).sort()).toEqual(['a', 'b']);
    expect(latest.a.street.name).toBe('Prva ulica');
    expect(latest.a.street.archived).toBe(true);
  });

  it('say what keeps them from being saved', () => {
    const others = [street('o', 'Glavna', []), street('z', 'Stara', [], { archived: true })];
    expect(streetProblems(street('s', '  ', ['1']))).toEqual(['streetName']);
    expect(streetProblems(street('s', 'glavna', ['1']), others)).toEqual(['duplicateStreet']);
    expect(streetProblems(street('s', 'Stara', ['1']), others)).toEqual([]);
    const twice = street('s', 'Nova', ['1', '1A', '1 a']);
    expect(streetProblems(twice)).toEqual(['duplicateNumber']);
    expect([...duplicateLabels(twice)]).toEqual(['1a']);
    expect(streetProblems(street('s', 'Nova', ['', '2']))).toEqual(['numberLabel']);
  });
});

describe('entries', () => {
  it('take whole numbers other than zero, negative ones too', () => {
    expect(parseAmount('12')).toBe(12);
    expect(parseAmount(' +5 ')).toBe(5);
    expect(parseAmount('-3')).toBe(-3);
    expect(parseAmount('−3')).toBe(-3);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('1.5')).toBeNull();
    expect(parseAmount('10000')).toBeNull();
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });

  it('read only what is an entry', () => {
    expect(fromDropData(toDropData({ a: 'n1', s: 's1', n: -2 }))).toEqual({ a: 'n1', s: 's1', n: -2 });
    expect(fromDropData({ a: 'n1', s: 's1', n: 0 })).toBeNull();
    expect(fromDropData({ a: 'n1', s: 's1', n: 2.5 })).toBeNull();
    expect(fromDropData({ a: '', s: 's1', n: 2 })).toBeNull();
    expect(fromDropData({ a: 'n1', n: 2 })).toBeNull();
    expect(fromDropData(null)).toBeNull();
  });
});

describe('totals', () => {
  const drops = [
    { id: 1, drop: { a: 's-1', s: 's', n: 10 } },
    { id: 2, drop: { a: 's-2', s: 's', n: 4 } },
    { id: 3, drop: { a: 's-1', s: 's', n: -3 } },
    { id: 4, drop: { a: 'gone', s: 's', n: 5 } },
    { id: 5, drop: { a: 't-1', s: 't', n: 7 } },
  ];

  it('add up per address, per street and in all, corrections included', () => {
    const totals = computeTotals(drops);
    expect(totals.byAddress).toEqual({ 's-1': 7, 's-2': 4, gone: 5, 't-1': 7 });
    expect(totals.byStreet).toEqual({ s: 16, t: 7 });
    expect(totals.all).toBe(23);
    expect(totals.entries).toBe(5);
  });

  it('follow each entry as it comes and goes', () => {
    const totals = emptyTotals();
    drops.forEach((d) => addDrop(totals, d.drop));
    addDrop(totals, drops[0].drop, -1);
    expect(totals.byAddress['s-1']).toBe(-3);
    expect(totals.all).toBe(13);
    expect(totals.entries).toBe(4);
  });

  it('cover a street over its numbers in use', () => {
    const s = street('s', 'Glavna', ['1', '2', '3', 'gone']);
    s.numbers[0].boxes = 8;
    s.numbers[2].boxes = 0;
    s.numbers[3].archived = true;
    s.numbers[3].id = 'gone';
    expect(coverage(s, computeTotals(drops))).toEqual({ addresses: 3, covered: 2, boxes: 8, boxesKnown: 2 });
  });

  it('give an address its history, the newest first, with the count after each', () => {
    const rows = addressHistory([...drops].reverse(), 's-1');
    expect(rows.map((r) => [r.value.id, r.n, r.after])).toEqual([
      [3, -3, 7],
      [1, 10, 10],
    ]);
  });
});

describe('settings', () => {
  it('make the rules from the roles', () => {
    const rules = rulesFor({ roles: { read: ['everyone'], enter: ['r-enter'], addresses: ['admin'], history: ['r-hist', 'everyone'] } });
    expect(rules[ADDRESSES]).toEqual({ write: ['admin'], read: ['everyone'] });
    expect(rules[DROPS]).toEqual({ write: ['r-enter'], read: ['everyone', 'r-hist'] });
    expect(rules[HISTORY]).toEqual({ write: ['admin'], read: ['r-hist', 'everyone'], open: false });
  });

  it('read a config safely and write it back', () => {
    expect(fromConfigData(null)).toEqual(defaultSettings());
    expect(fromConfigData({ roles: { read: [], enter: 'x', addresses: ['a', 'a', ' '], history: [3, 'h'] } }).roles).toEqual({
      read: ['everyone'],
      enter: ['everyone'],
      addresses: ['a'],
      history: ['h'],
    });

    const data = toConfigData(defaultSettings());
    expect(data.v).toBe(1);
    expect(fromConfigData(data)).toEqual(defaultSettings());
    expect(data.rules?.[DROPS]).toEqual({ write: ['everyone'], read: ['everyone', 'admin'] });
  });
});

describe('search', () => {
  const streets = [
    { id: 1, street: street('a', 'Đure Jakšića', ['2', '12', '24a']) },
    { id: 2, street: street('b', 'Bulevar oslobođenja', ['1', '12', '120']) },
    { id: 3, street: street('c', 'Njegoševa', []) },
  ];

  it('folds letters as people type them', () => {
    expect(fold('Đure Jakšića')).toBe(fold('djure jaksica'));
    expect(fold('Ђуре Јакшића')).toBe(fold('Djure Jaksica'));
  });

  it('finds streets by words and numbers by their start', () => {
    const found = (q: string) =>
      searchStreets(streets, q).map((f) => [f.value.street.id, f.numbers.map((n) => n.label)]);
    expect(found('djure')).toEqual([['a', ['2', '12', '24a']]]);
    expect(found('12')).toEqual([
      ['a', ['12']],
      ['b', ['12', '120']],
    ]);
    expect(found('bulevar 12')).toEqual([['b', ['12', '120']]]);
    expect(found('njeg')).toEqual([['c', []]]);
    expect(found('nema')).toEqual([]);
  });
});

describe('words', () => {
  it('are there in every language', () => {
    expect(keys.en).toEqual(keys.sr);
  });

  it('choose Serbian plurals by the last digits', () => {
    const t = translator('sr');
    expect([1, 2, 5, 11, 21, 22, 112].map((n) => t.plural('flyers', n))).toEqual([
      '1 flajer',
      '2 flajera',
      '5 flajera',
      '11 flajera',
      '21 flajer',
      '22 flajera',
      '112 flajera',
    ]);
    expect(t.plural('numbers', 3)).toBe('3 broja');
    expect(translator('en').plural('entries', 1)).toBe('1 entry');
  });

  it('come in Cyrillic from the Latin', () => {
    expect(toCyrillic('Upiši {n} flajera, Potokom i API')).toBe('Упиши {n} флајера, Потоком и API');
    expect(toCyrillic('Njegoševa, Ljubica, džep')).toBe('Његошева, Љубица, џеп');
  });

  it('format numbers with a sign and shares', () => {
    expect(signed(5, 'sr')).toBe('+5');
    expect(signed(-3, 'sr')).toBe('−3');
    expect(signed(1200, 'sr')).toBe('+1.200');
    expect(percent(1, 3)).toBe(33);
    expect(percent(1, 0)).toBeNull();
  });
});
