import { describe, expect, it } from 'vitest';
import { newNumber, type Street } from './addresses';
import { detectColumns, matchStreet, mergeStreet, planImport, readAddresses } from './import';
import { decodeText, parseCsv, readSheets, readXlsx } from './sheet';

// ---------- A small .xlsx, made here ----------

const encoder = new TextEncoder();

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A zip with the given files, each stored or deflated (no CRC: the reader does not check it). */
async function zip(files: Record<string, string>, deflated: string[] = []): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const [name, text] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const raw = encoder.encode(text);
    const method = deflated.includes(name) ? 8 : 0;
    const data = method === 8 ? await deflate(raw) : raw;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    const entry = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(entry.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    entry.set(nameBytes, 46);

    parts.push(local, data);
    central.push(entry);
    offset += local.length + data.length;
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const WORKBOOK = `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Adrese" sheetId="1" r:id="rId1"/><sheet name="Prazan" sheetId="2" r:id="rId2"/><sheet name="Drugi" sheetId="3" r:id="rId3"/></sheets>
</workbook>`;

const RELS = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="worksheet" Target="/xl/worksheets/sheet3.xml"/>
  <Relationship Id="rId9" Type="sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

const SHARED = `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="5" uniqueCount="5">
  <si><t>Ulica</t></si><si><t>Broj</t></si><si><t>Sandučići</t></si>
  <si><r><t>Đure </t></r><r><rPr><b/></rPr><t xml:space="preserve">Jakšića</t></r><rPh><t>x</t></rPh></si>
  <si><t>Tom &amp; Jerry</t></si>
</sst>`;

const SHEET1 = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1"/></cols><sheetData>
  <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
  <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>2</v></c><c r="C2"><v>4.0000000000000009</v></c></row>
  <row r="3"><c r="A3" s="1"/><c r="B3" t="inlineStr"><is><t>4a</t></is></c></row>
  <row r="5"><c r="A5" t="s"><v>4</v></c><c r="C5" t="str"><v>12</v></c><c r="B5"><v>1</v></c></row>
</sheetData></worksheet>`;

const SHEET3 = `<x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheetData>
  <x:row><x:c><x:v>7</x:v></x:c><x:c t="b"><x:v>1</x:v></x:c></x:row>
</x:sheetData></x:worksheet>`;

async function workbook() {
  return zip(
    {
      'xl/workbook.xml': WORKBOOK,
      'xl/_rels/workbook.xml.rels': RELS,
      'xl/sharedStrings.xml': SHARED,
      'xl/worksheets/sheet1.xml': SHEET1,
      'xl/worksheets/sheet2.xml': '<worksheet><sheetData/></worksheet>',
      'xl/worksheets/sheet3.xml': SHEET3,
    },
    ['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml'],
  );
}

describe('reading files', () => {
  it('reads an .xlsx: shared, rich and inline strings, numbers, gaps, prefixes', async () => {
    const sheets = await readXlsx(await workbook());
    expect(sheets.map((s) => s.name)).toEqual(['Adrese', 'Prazan', 'Drugi']);
    expect(sheets[0].rows).toEqual([
      ['Ulica', 'Broj', 'Sandučići'],
      ['Đure Jakšića', '2', '4'],
      ['', '4a'],
      [],
      ['Tom & Jerry', '1', '12'],
    ]);
    expect(sheets[2].rows).toEqual([['7', 'TRUE']]);
  });

  it('keeps the filled sheets of a file and refuses what it cannot read', async () => {
    const reply = await readSheets(await workbook(), 'adrese.xlsx');
    expect('sheets' in reply && reply.sheets.map((s) => s.name)).toEqual(['Adrese', 'Drugi']);
    expect(await readSheets(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), 'stari.xls')).toEqual({ error: 'oldXls' });
    expect(await readSheets(encoder.encode('PK garbage'), 'x.xlsx')).toEqual({ error: 'unreadable' });
    expect(await readSheets(encoder.encode(' ; \n ; '), 'prazno.csv')).toEqual({ error: 'empty' });
    expect(await readSheets(new Uint8Array([1, 2, 3, 0, 5, 6]), 'slika.csv')).toEqual({ error: 'unreadable' });
  });

  it('reads CSV with semicolons, quotes and line breaks in quotes', () => {
    expect(parseCsv('﻿Ulica;Broj\r\n"Kralja Petra I";"1-5"\r\n"Ulica ""Nova""";"2\n3"\n')).toEqual([
      ['Ulica', 'Broj'],
      ['Kralja Petra I', '1-5'],
      ['Ulica "Nova"', '2\n3'],
    ]);
    expect(parseCsv('a,b\n1,"x, y"')).toEqual([
      ['a', 'b'],
      ['1', 'x, y'],
    ]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('reads a CSV that Excel saved in Windows-1250', async () => {
    const cp1250 = new Uint8Array([0xd0, 0x75, 0x72, 0x65, 0x20, 0x4a, 0x61, 0x6b, 0x9a, 0x69, 0xe6, 0x61, 0x3b, 0x32]);
    expect(decodeText(cp1250)).toBe('Đure Jakšića;2');
    expect(decodeText(encoder.encode('﻿Đure;2'))).toBe('Đure;2');
    const reply = await readSheets(cp1250, 'adrese.csv');
    expect('sheets' in reply && reply.sheets[0].rows).toEqual([['Đure Jakšića', '2']]);
  });
});

describe('columns', () => {
  it('come from the header names', () => {
    expect(detectColumns([['Ulica', 'Kućni broj', 'Broj sandučića']])).toEqual({ header: true, street: 0, number: 1, boxes: 2 });
    expect(detectColumns([['Br.', 'Naziv ulice']])).toEqual({ header: true, street: 1, number: 0, boxes: null });
    expect(detectColumns([['Adresa'], ['Glavna 12']])).toEqual({ header: true, street: 0, number: null, boxes: null });
  });

  it('come from what the cells hold without a header', () => {
    expect(detectColumns([['Glavna', '1', '4'], ['Glavna', '3', '6']])).toEqual({ header: false, street: 0, number: 1, boxes: 2 });
    expect(detectColumns([['Glavna', '1-9'], ['Sporedna', '2']])).toEqual({ header: false, street: 0, number: 1, boxes: null });
    expect(detectColumns([['Glavna 1'], ['Glavna 3']])).toEqual({ header: false, street: 0, number: null, boxes: null });
  });
});

describe('rows into streets', () => {
  const mapping = { header: true, street: 0, number: 1, boxes: 2 };

  it('groups numbers by street, fills the street down and reads ranges', () => {
    const rows = [
      ['Ulica', 'Broj', 'Sandučići'],
      ['Đure Jakšića', '2', '4'],
      ['', '4a', ''],
      ['djure jaksica', '2', '6'],
      ['Glavna', '1-5', '3'],
      [' ', ' ', ' '],
      ['Glavna', '7', 'mnogo'],
      ['Sporedna', '', ''],
      ['Treća', '#2', ''],
    ];
    const { streets, problems, rows: counted } = readAddresses(rows, mapping);
    expect(counted).toBe(7);
    expect(streets).toEqual([
      { name: 'Đure Jakšića', numbers: [{ label: '2', boxes: 6 }, { label: '4a', boxes: null }] },
      { name: 'Glavna', numbers: ['1', '2', '3', '4', '5', '7'].map((label) => ({ label, boxes: null })) },
      { name: 'Sporedna', numbers: [] },
      { name: 'Treća', numbers: [] },
    ]);
    expect(problems).toEqual([
      { row: 7, kind: 'badBoxes', text: 'mnogo' },
      { row: 9, kind: 'badNumber', text: '#2' },
    ]);
  });

  it('says when the first rows have no street', () => {
    const { problems } = readAddresses([['', '3']], { header: false, street: 0, number: 1, boxes: null });
    expect(problems).toEqual([{ row: 1, kind: 'noStreet', text: '3' }]);
  });

  it('splits "street number" in one column', () => {
    const { streets } = readAddresses([['Glavna 12a'], ['Kralja Petra I 3'], ['Glavna, 14'], ['Bulevar 1-3'], ['Trg']], {
      header: false,
      street: 0,
      number: null,
      boxes: null,
    });
    expect(streets.map((s) => [s.name, s.numbers.map((n) => n.label)])).toEqual([
      ['Glavna', ['12a', '14']],
      ['Kralja Petra I', ['3']],
      ['Bulevar', ['1', '2', '3']],
      ['Trg', []],
    ]);
  });
});

describe('joining what is there', () => {
  const existing: Street = {
    id: 'g',
    name: 'Đure Jakšića',
    archived: false,
    numbers: [
      { ...newNumber('2', 4), id: 'g2' },
      { ...newNumber('4', null), id: 'g4', archived: true },
    ],
  };

  it('adds new numbers, restores archived ones and changes only given letterboxes', () => {
    const merge = mergeStreet(existing, {
      name: 'djure jaksica',
      numbers: [
        { label: '2', boxes: null },
        { label: '4', boxes: 8 },
        { label: '6', boxes: 2 },
      ],
    });
    expect(merge).toMatchObject({ created: false, restoredStreet: false, added: 1, restored: 1, boxes: 1, changed: true, tooMany: false });
    expect(merge.street.name).toBe('Đure Jakšića');
    expect(merge.street.numbers.map((n) => [n.id === 'g2' || n.id === 'g4' ? n.id : 'new', n.label, n.boxes, n.archived])).toEqual([
      ['g2', '2', 4, false],
      ['g4', '4', 8, false],
      ['new', '6', 2, false],
    ]);
    expect(existing.numbers[1].archived).toBe(true);
  });

  it('changes nothing when the table holds nothing new', () => {
    const merge = mergeStreet(existing, { name: 'Đure Jakšića', numbers: [{ label: '2', boxes: 4 }] });
    expect(merge.changed).toBe(false);
  });

  it('restores an archived street the table names, and keeps to 500 numbers', () => {
    expect(mergeStreet({ ...existing, archived: true }, { name: 'x', numbers: [] })).toMatchObject({ restoredStreet: true, changed: true });
    const big = mergeStreet(null, { name: 'Duga', numbers: Array.from({ length: 501 }, (_, i) => ({ label: String(i + 1), boxes: null })) });
    expect(big).toMatchObject({ created: true, added: 501, tooMany: true });
  });

  it('finds a street by name as a search reads it, one in use first', () => {
    const values = [
      { id: 1, street: { ...existing, id: 'old', archived: true } },
      { id: 2, street: existing },
    ];
    expect(matchStreet(values, 'DJURE JAKSICA')?.street.id).toBe('g');
    expect(matchStreet(values, 'Druga')).toBeNull();
  });

  it('plans what an import writes', () => {
    const plan = planImport(
      [
        { name: 'Đure Jakšića', numbers: [{ label: '2', boxes: 4 }] },
        { name: 'Nova', numbers: [{ label: '1', boxes: null }, { label: '2', boxes: null }] },
        { name: 'đure jakšića ', numbers: [{ label: '4', boxes: null }] },
      ],
      [{ street: existing }],
    );
    expect(plan.items.map((i) => [i.existingId, i.merge.changed])).toEqual([
      ['g', false],
      [null, true],
      ['g', true],
    ]);
    expect(plan).toMatchObject({ newStreets: 1, added: 2, restored: 1, boxes: 0, writes: 2 });
  });
});
