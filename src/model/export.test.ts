import { describe, expect, it } from 'vitest';
import type { Street } from './addresses';
import type { Drop } from './drops';
import { addressRows, entryRows, exportFileName, flyerRows, stamp, streetRows } from './export';
import { detectColumns, readAddresses } from './import';
import { crc32, parseCsv, readSheets, readXlsx, readZip, toCsv, writeXlsx, writeZip } from './sheet';
import type { Totals } from './totals';

const street = (id: string, name: string, numbers: Street['numbers'], archived = false): Street => ({ id, name, archived, numbers });
const number = (id: string, label: string, boxes: number | null = null, archived = false) => ({ id, label, boxes, archived });

const sample: Street[] = [
  street('a', 'Bulevar', [number('a10', '10', 8), number('a2', '2'), number('a9', '9', 2, true)]),
  street('b', 'Glavna', [number('b1', '1', 4)]),
  street('c', 'Stara', [number('c1', '3', 2)], true),
  street('d', 'Pusta', []),
  street('e', 'Arhivirana', [number('e1', '1', 1)], true),
];

describe('address export', () => {
  it('lists streets and numbers in use, sorted, with a street without numbers as one row', () => {
    expect(addressRows(sample)).toEqual([
      ['Bulevar', '2', null],
      ['Bulevar', '10', 8],
      ['Glavna', '1', 4],
      ['Pusta', null, null],
    ]);
  });

  it('round-trips through CSV and an .xlsx', async () => {
    const rows = [['Ulica', 'Broj', 'Sandučići'], ...addressRows(sample)];
    const expected = [
      ['Ulica', 'Broj', 'Sandučići'],
      ['Bulevar', '2', ''],
      ['Bulevar', '10', '8'],
      ['Glavna', '1', '4'],
      ['Pusta', '', ''],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(expected);
    const reply = await readSheets(writeXlsx([{ name: 'Adrese', rows }]), 'adrese.xlsx');
    expect('sheets' in reply && reply.sheets[0].rows).toEqual(expected);
  });

  it('imports back as the same streets and numbers, in Latin, Cyrillic and English headers', () => {
    const rows = [['Ulica', 'Broj', 'Sandučići'], ...addressRows(sample)];
    const csv = parseCsv(toCsv(rows));
    const mapping = detectColumns(csv);
    expect(mapping).toEqual({ header: true, street: 0, number: 1, boxes: 2 });
    expect(readAddresses(csv, mapping).streets).toEqual([
      { name: 'Bulevar', numbers: [{ label: '2', boxes: null }, { label: '10', boxes: 8 }] },
      { name: 'Glavna', numbers: [{ label: '1', boxes: 4 }] },
      { name: 'Pusta', numbers: [] },
    ]);
    expect(detectColumns([['Улица', 'Број', 'Сандучићи']])).toEqual(mapping);
    expect(detectColumns([['Street', 'Number', 'Letterboxes']])).toEqual(mapping);
  });
});

describe('flyer export', () => {
  const totals: Totals = {
    byAddress: { a10: 5, a9: 7, b1: 0, c1: 3, e1: 0 },
    byStreet: { a: 12, b: 0, c: 3, e: 0 },
    all: 15,
    entries: 4,
  };
  const words = { archived: 'da' };

  it('lists every address in use, and archived ones only when they hold flyers', () => {
    expect(flyerRows(sample, totals, words)).toEqual([
      ['Bulevar', '2', null, 0, null],
      ['Bulevar', '9', 2, 7, 'da'],
      ['Bulevar', '10', 8, 5, null],
      ['Glavna', '1', 4, 0, null],
      ['Stara', '3', 2, 3, 'da'],
    ]);
  });

  it('totals each street over its numbers in use', () => {
    expect(streetRows(sample, totals, words)).toEqual([
      ['Bulevar', 2, 8, 12, null],
      ['Glavna', 1, 4, 0, null],
      ['Pusta', 0, null, 0, null],
      ['Stara', 1, 2, 3, 'da'],
    ]);
  });

  it('lists entries newest first, with corrections as negative numbers and a readable time', () => {
    const drops: { id: number; drop: Drop; inserted_at: string; creator_username: string | null }[] = [
      { id: 1, drop: { a: 'a10', s: 'a', n: 10 }, inserted_at: '2026-12-19T09:05:00', creator_username: 'ana' },
      { id: 2, drop: { a: 'a10', s: 'a', n: -3 }, inserted_at: '2026-12-19T14:05:00', creator_username: null },
      { id: 3, drop: { a: 'gone', s: 'a', n: 2 }, inserted_at: '2026-12-20T00:00:00', creator_username: 'marko' },
    ];
    const names: Record<string, { street: string; number: string }> = { a10: { street: 'Bulevar', number: '10' } };
    expect(entryRows(drops, (id) => names[id] ?? null)).toEqual([
      ['', '', 2, '2026-12-20 00:00', 'marko'],
      ['Bulevar', '10', -3, '2026-12-19 14:05', ''],
      ['Bulevar', '10', 10, '2026-12-19 09:05', 'ana'],
    ]);
  });

  it('makes a file name with the group and the day', () => {
    const day = new Date(2026, 11, 19);
    expect(exportFileName('adrese', 'csv', '', day)).toBe('adrese-2026-12-19.csv');
    expect(exportFileName('flajeri', 'xlsx', 'MZ Dunav / Novi Sad', day)).toBe('flajeri-MZ-Dunav-Novi-Sad-2026-12-19.xlsx');
  });

  it('leaves an unreadable time as it came', () => {
    expect(stamp('nije vreme')).toBe('nije vreme');
  });
});

describe('writing tables', () => {
  const encoder = new TextEncoder();

  it('writes CSV with semicolons, CRLF and quotes only where needed', () => {
    const rows = [
      ['Ulica', 'Broj'],
      ['Kralja Petra I', '1-5'],
      ['A;B', 2],
      ['A "B"', null],
      ['  A  ', ''],
      ['A\nB', 0],
    ];
    const csv = toCsv(rows);
    expect(csv).toBe('Ulica;Broj\r\nKralja Petra I;1-5\r\n"A;B";2\r\n"A ""B""";\r\n"  A  ";\r\n"A\nB";0');
    expect(parseCsv(csv)).toEqual([
      ['Ulica', 'Broj'],
      ['Kralja Petra I', '1-5'],
      ['A;B', '2'],
      ['A "B"', ''],
      ['  A  ', ''],
      ['A\nB', '0'],
    ]);
  });

  it('keeps the CRC-32 that zip expects', () => {
    expect(crc32(encoder.encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('writes a zip that reads back', async () => {
    const bytes = writeZip(
      [
        { name: 'a.txt', data: encoder.encode('hello') },
        { name: 'b.txt', data: encoder.encode('') },
      ],
      new Date(2026, 11, 19, 14, 5),
    );
    const files = readZip(bytes);
    expect([...files.keys()]).toEqual(['a.txt', 'b.txt']);
    expect(new TextDecoder().decode(await files.get('a.txt')!())).toBe('hello');
    expect(new TextDecoder().decode(await files.get('b.txt')!())).toBe('');
  });

  it('writes an .xlsx whose sheets, text and numbers read back', async () => {
    const sheets = [
      {
        name: 'Po adresama',
        rows: [
          ['Ulica', 'Broj', 'Flajeri'],
          ['Đure Jakšića', '12a', 4],
          ['Tom & Jerry <1>', '2', -3],
          ['  razmaci  ', '', null],
        ],
      },
      { name: 'Unosi', rows: [['Ko', 'Kada'], ['ana', '2026-12-19 14:05']] },
    ];
    const back = await readXlsx(writeXlsx(sheets));
    expect(back).toEqual([
      {
        name: 'Po adresama',
        rows: [
          ['Ulica', 'Broj', 'Flajeri'],
          ['Đure Jakšića', '12a', '4'],
          ['Tom & Jerry <1>', '2', '-3'],
          ['  razmaci  ', '', ''],
        ],
      },
      { name: 'Unosi', rows: [['Ko', 'Kada'], ['ana', '2026-12-19 14:05']] },
    ]);
  });

  it('keeps sheet names within what Excel takes and apart from each other', async () => {
    const long = 'Ovo je veoma dugo ime lista koje Excel ne prima';
    const back = await readXlsx(
      writeXlsx([
        { name: 'A/B', rows: [['x']] },
        { name: 'A:B', rows: [['y']] },
        { name: long, rows: [['z']] },
        { name: long, rows: [['w']] },
      ]),
    );
    expect(back.map((sheet) => sheet.name)).toEqual(['A B', 'A B 2', long.slice(0, 31), `${long.slice(0, 29)} 2`]);
  });
});
