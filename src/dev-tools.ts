import './dev-theme.css';
import { newNumber, newStreet, toStreetData, type Street } from './model/addresses';
import { ADDRESSES, DROPS, toConfigData, type Settings } from './model/config';
import { toDropData } from './model/drops';
import { DEV_FILLER_ROLE, DEV_READER_ROLE } from './potok-dev';

// Dev only (main.ts imports it in its DEV block): four streets with numbers
// and some letterboxes, one archived street, and entries from several
// neighbours over the last days, with a correction among them.
//
// The roles of the dev mock (see potok-dev.ts) stand for this app's: "pregled"
// (`?viewer=reader`) sees the counts and the history, "ispitanik"
// (`?viewer=member`) enters flyers and sees the counts, the editor (the
// default viewer) does everything. `?seed=empty` starts with no config, and
// `?live=1` enters a random entry every 3 s, to watch the counts change live.
// `?lang=en` or `?lang=sr-Cyrl` tries a language. To start over:
// localStorage.clear() in this tab.

const CONFIG_KEY = 'potok-dev:config:default';
const VALUES_KEY = 'potok-dev:values';

function sampleSettings(): Settings {
  return {
    roles: {
      read: ['everyone'],
      enter: [DEV_FILLER_ROLE, 'admin'],
      addresses: ['admin'],
      history: [DEV_READER_ROLE, 'admin'],
    },
  };
}

/** A small seeded random, so the seed is the same on every machine. */
function random(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1_103_515_245 + 12_345) % 2_147_483_648;
    return x / 2_147_483_648;
  };
}

function street(id: string, name: string, labels: string[], boxes: (label: string, i: number) => number | null, archived = false): Street {
  return {
    ...newStreet(name),
    id,
    archived,
    numbers: labels.map((label, i) => ({ ...newNumber(label, boxes(label, i)), id: `${id}-${label.replace(/\W/g, '')}` })),
  };
}

const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => String(from + i * step));

function sampleStreets(): Street[] {
  return [
    street('bulevar', 'Bulevar oslobođenja', [...range(1, 29, 2), '31a', '33'], (_, i) => (i % 3 === 0 ? 24 : i % 3 === 1 ? 8 : null)),
    street('djure', 'Đure Jakšića', [...range(2, 24, 2), '24a', 'bb'], (_, i) => (i % 2 === 0 ? 4 : 6)),
    street('njegoseva', 'Njegoševa', range(1, 18), () => null),
    street('cara-dusana', 'Cara Dušana', [...range(1, 12), '12/1', '12/2'], (_, i) => (i < 6 ? 12 : null)),
    street('stara', 'Stara ulica', range(1, 5), () => 2, true),
  ];
}

const NEIGHBOURS: [number, string][] = [
  [10, 'ana'],
  [11, 'marko'],
  [12, 'jelena'],
  [3, 'dev-member'],
  [1, 'dev-editor'],
];

let nextId = 7_000;

function row(collection: string, data: object, creator: number, username: string, when: string) {
  return {
    id: nextId++,
    content: 'data:',
    data,
    content_format: 'markdown',
    is_data: true,
    group_id: 1,
    parent_id: null,
    creator_id: creator,
    creator_username: username,
    description_id: null,
    collection,
    anonymous: false,
    revision: 0,
    managed: null,
    inserted_at: when,
    updated_at: when,
  };
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

export function seedDevFlajeri() {
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang');
  if (lang) document.documentElement.lang = lang;

  if (params.get('seed') === 'empty' || localStorage.getItem(CONFIG_KEY)) return;

  localStorage.setItem(CONFIG_KEY, JSON.stringify({ id: 900_000, revision: 0, data: toConfigData(sampleSettings()), updated_at: ago(80) }));

  const streets = sampleStreets();
  const rows: object[] = streets.map((s, i) => row(ADDRESSES, toStreetData(s), 1, 'dev-editor', ago(80 - i)));

  // Entries over the last three days, the oldest first: most of the
  // Bulevar and Đure Jakšića, some of Njegoševa, nothing in Cara Dušana yet.
  const rand = random(42);
  const entries: { street: Street; label: string; n: number; who: [number, string]; hours: number }[] = [];
  let hours = 72;
  for (const s of streets.slice(0, 3)) {
    const share = s.id === 'njegoseva' ? 0.35 : 0.85;
    for (const number of s.numbers) {
      if (rand() > share) continue;
      const boxes = number.boxes ?? 3 + Math.floor(rand() * 6);
      entries.push({ street: s, label: number.id, n: boxes, who: NEIGHBOURS[Math.floor(rand() * NEIGHBOURS.length)], hours });
      hours -= 0.6 + rand();
    }
  }
  // Marko put 12 instead of 2 at Đure Jakšića 6, and corrected it.
  const djure = streets[1];
  entries.push({ street: djure, label: 'djure-6', n: 12, who: NEIGHBOURS[1], hours: 5 });
  entries.push({ street: djure, label: 'djure-6', n: -10, who: NEIGHBOURS[1], hours: 4.9 });

  for (const entry of entries) {
    rows.push(row(DROPS, toDropData({ a: entry.label, s: entry.street.id, n: entry.n }), entry.who[0], entry.who[1], ago(entry.hours)));
  }

  const others = JSON.parse(localStorage.getItem(VALUES_KEY) || '[]');
  localStorage.setItem(VALUES_KEY, JSON.stringify([...others, ...rows]));
}

/** `?live=1`: an entry at a random address every 3 seconds, as if from another phone. */
export function startDevLive() {
  if (new URLSearchParams(location.search).get('live') !== '1') return;
  const rand = random(Date.now() % 1_000_000);

  setInterval(async () => {
    const reply = await window.potok.listValues({ collection: ADDRESSES, limit: 100 });
    if (!reply.ok) return;
    const latest = new Map<string, Street>();
    for (const value of reply.values) {
      const data = value.data as unknown as Street;
      if (data?.id && !data.archived) latest.set(data.id, data);
    }
    const streets = [...latest.values()].filter((s) => s.numbers.some((n) => !n.archived));
    if (streets.length === 0) return;
    const s = streets[Math.floor(rand() * streets.length)];
    const numbers = s.numbers.filter((n) => !n.archived);
    const number = numbers[Math.floor(rand() * numbers.length)];
    await window.potok.insertValue(toDropData({ a: number.id, s: s.id, n: 1 + Math.floor(rand() * 8) }), { collection: DROPS });
  }, 3_000);
}
