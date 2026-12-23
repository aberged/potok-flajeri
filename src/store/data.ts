// Reading: the config, every street and every entry the viewer may read, and
// every change Potok sends from then on. Values come in as they are stored
// and are parsed once, here. The counts follow each entry as it arrives.

import { fromStreetData, latestStreets, type HouseNumber } from '../model/addresses';
import { ADDRESSES, DROPS, defaultSettings, fromConfigData, toConfigData } from '../model/config';
import { fromDropData } from '../model/drops';
import { addDrop, computeTotals } from '../model/totals';
import type { PotokConfigReply, PotokError, PotokValueChange } from '../potok';
import { followPage } from './route';
import { canRead, state, update, viewerId, type DropValue, type StreetValue, type Value } from './state';

export const asStreet = (v: Value): StreetValue | null => {
  const street = fromStreetData(v.data);
  return street ? { ...v, street } : null;
};

export const asDrop = (v: Value): DropValue | null => {
  const drop = fromDropData(v.data);
  return drop ? { ...v, drop } : null;
};

const PAGE = 100;
const PARALLEL = 4;
const FLASH_MS = 2_500;

let unsubscribe: (() => void) | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
/** Changes that came while the lists were loading; applied once they are in. */
let pending: PotokValueChange[] | null = null;
const dropIds = new Set<number>();

export async function boot() {
  update((s) => (s.phase = 'loading'));

  let first: PotokConfigReply | PotokError;
  try {
    first = await window.potok.getConfig();
  } catch {
    update((s) => (s.phase = 'failed'));
    return;
  }

  if (!first.ok) {
    const error = first.error;
    update((s) => {
      if (error === 'unknown_method') s.phase = 'outdated';
      else if (error === 'preview') s.phase = 'previewFrame';
      else if (error === 'not_a_member' || error === 'forbidden') s.phase = 'denied';
      else s.phase = 'failed';
    });
    return;
  }

  let reply: PotokConfigReply = first;
  const group = await window.potok.getGroup().catch(() => null);
  const groupName = group?.ok ? group.group.name : '';

  if (!reply.config) {
    if (!reply.manage) {
      // Waits for an editor; their first save comes as a config change.
      const waiting = reply;
      update((s) => {
        s.reply = waiting;
        s.groupName = groupName;
        s.phase = 'setup';
      });
      listen();
      return;
    }

    // The first editor to open the app makes its config, so the collections
    // have their rules before anyone writes, then chooses the roles.
    const saved = await window.potok.saveConfig(toConfigData(defaultSettings()), { revision: 0 }).catch(() => null);
    const again = saved?.ok || saved?.error === 'conflict' ? await window.potok.getConfig().catch(() => null) : null;
    if (!again?.ok || !again.config) {
      update((s) => (s.phase = 'failed'));
      return;
    }
    reply = again;
    update((s) => {
      s.fresh = true;
      s.screen = { kind: 'settings' };
    });
  }

  const ready = reply;
  const config = ready.config!;
  update((s) => {
    s.reply = ready;
    s.groupName = groupName;
    s.settings = fromConfigData(config.data);
    s.revision = config.revision;
    s.phase = 'ready';
    if (s.screen.kind === 'settings') s.settingsDraft = structuredClone(s.settings);
  });

  if (ready.manage) void loadRoles();

  pending = [];
  listen();
  try {
    await Promise.all([loadStreets(), loadDrops()]);
  } catch {
    pending = null;
    update((s) => (s.phase = 'failed'));
    return;
  }
  const queued = pending;
  pending = null;
  queued.forEach(apply);

  if (ticker) clearInterval(ticker);
  ticker = setInterval(() => update((s) => (s.now = Date.now())), 60_000);

  // The screen a link opened on, once there are streets and entries to show it with.
  followPage();
}

export async function loadRoles() {
  const roles = await window.potok.listRoles().catch(() => null);
  update((s) => (s.roles = roles?.ok ? roles.roles : []));
}

/**
 * Every value of a collection the viewer may read, oldest first. The first
 * page says how many there are, and the rest come a few pages at a time.
 * What is written meanwhile comes as a change, so nothing is missed.
 */
async function loadAll(collection: string, mine = false): Promise<Value[]> {
  const base = { collection, limit: PAGE, ...(mine ? { mine: true } : {}) };
  const first = await window.potok.listValues({ ...base, total: true });
  if (!first.ok) throw new Error(first.error);

  const byId = new Map<number, Value>();
  const keep = (values: Value[]) => values.forEach((v) => byId.set(v.id, v));
  keep(first.values);

  if (first.has_more && first.total !== null) {
    const offsets: number[] = [];
    for (let offset = PAGE; offset < first.total; offset += PAGE) offsets.push(offset);
    for (let i = 0; i < offsets.length; i += PARALLEL) {
      const pages = await Promise.all(offsets.slice(i, i + PARALLEL).map((offset) => window.potok.listValues({ ...base, offset })));
      for (const page of pages) {
        if (!page.ok) throw new Error(page.error);
        keep(page.values);
      }
    }
  } else if (first.has_more) {
    // No count: page on by id.
    let afterId = first.values.reduce((max, v) => Math.max(max, v.id), 0);
    for (let guard = 0; guard < 10_000; guard++) {
      const page = await window.potok.listValues({ ...base, afterId });
      if (!page.ok) throw new Error(page.error);
      keep(page.values);
      if (!page.has_more || page.values.length === 0) break;
      afterId = page.values[page.values.length - 1].id;
    }
  }

  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export async function loadStreets() {
  const values = await loadAll(ADDRESSES);
  const parsed = values.map(asStreet).filter((v): v is StreetValue => v !== null);
  update((s) => {
    s.streets = latestStreets(parsed);
    s.streetsLoaded = true;
  });
}

/** Every entry for those who read them all, otherwise the viewer's own. */
export async function loadDrops() {
  const scope = canRead() ? 'all' : 'own';
  const values = await loadAll(DROPS, scope === 'own');
  const parsed = values.map(asDrop).filter((v): v is DropValue => v !== null);

  dropIds.clear();
  parsed.forEach((v) => dropIds.add(v.id));
  update((s) => {
    s.drops = parsed;
    s.totals = computeTotals(parsed);
    s.dropsScope = scope;
    s.dropsLoaded = true;
  });
}

/** After the config changed: the new settings and what the viewer may do now. */
export async function refreshConfig() {
  const reply = await window.potok.getConfig().catch(() => null);
  if (!reply?.ok || !reply.config) return;
  const config = reply.config;

  update((s) => {
    const untouched = s.settingsDraft && JSON.stringify(s.settingsDraft) === JSON.stringify(s.settings);
    s.reply = reply;
    s.settings = fromConfigData(config.data);
    s.revision = config.revision;
    if (untouched) s.settingsDraft = structuredClone(s.settings);
  });

  // Who reads every entry may have changed with the roles.
  const scope = canRead() ? 'all' : 'own';
  if (state.dropsLoaded && scope !== state.dropsScope) await loadDrops().catch(() => undefined);
}

export function putStreet(value: Value) {
  const parsed = asStreet(value);
  if (!parsed) return;
  const id = parsed.street.id;
  const known = state.streets[id];
  if (known && known.id >= parsed.id) return;

  update((s) => {
    s.streets = { ...s.streets, [id]: parsed };
    const draft = s.drafts[id];
    // Someone else saved the street that is open here.
    if (draft && draft.base !== parsed.id && !s.busy[`street:${id}`]) draft.conflict = true;
  });
}

/** An entry, from the viewer's own write (`live` false) or from Potok's push. */
export function putDrop(value: Value, live: boolean) {
  const parsed = asDrop(value);
  if (!parsed || dropIds.has(parsed.id)) return;
  dropIds.add(parsed.id);
  const a = parsed.drop.a;
  // The viewer's own entry may come back live before its reply does.
  const own = parsed.creator_id !== null && parsed.creator_id === viewerId() && state.busy[`drop:${a}`] === true;

  update((s) => {
    const last = s.drops[s.drops.length - 1];
    s.drops = [...s.drops, parsed];
    if (last && last.id > parsed.id) s.drops.sort((x, y) => x.id - y.id);
    addDrop(s.totals, parsed.drop);
    if (live && !own) s.flash = { ...s.flash, [a]: Date.now() + FLASH_MS };
  });

  if (live && !own) {
    setTimeout(
      () =>
        update((s) => {
          if ((s.flash[a] ?? 0) <= Date.now()) {
            const { [a]: _gone, ...rest } = s.flash;
            s.flash = rest;
          }
        }),
      FLASH_MS + 50,
    );
  }
}

function removeDrop(id: number) {
  if (!dropIds.has(id)) return;
  dropIds.delete(id);
  update((s) => {
    s.drops = s.drops.filter((d) => d.id !== id);
    s.totals = computeTotals(s.drops);
  });
}

async function reloadAll() {
  await Promise.all([loadStreets(), loadDrops()]).catch(() => update((s) => (s.phase = 'failed')));
}

function apply(change: PotokValueChange) {
  switch (change.event) {
    case 'config':
      if (state.phase === 'setup') void boot();
      else void refreshConfig();
      return;
    case 'cleared':
      void reloadAll();
      return;
    case 'regraded':
      return;
    case 'deleted':
      // Only editors delete, and not from the app: a street's older value may
      // count again, so the streets load anew.
      if (change.collection === DROPS) removeDrop(change.id);
      else if (change.collection === ADDRESSES) void loadStreets().catch(() => undefined);
      return;
    default:
      if (change.collection === ADDRESSES) putStreet(change.value as Value);
      else if (change.collection === DROPS) putDrop(change.value as Value, true);
  }
}

function listen() {
  unsubscribe?.();
  unsubscribe = window.potok.onValues((change: PotokValueChange) => {
    if (pending) pending.push(change);
    else apply(change);
  });
}

// --- Lookups ---

export type Address = { street: StreetValue; number: HouseNumber };

let indexFor: Record<string, StreetValue> | null = null;
let index = new Map<string, Address>();

/** A house number and its street, by the number's id. */
export function findAddress(id: string): Address | null {
  if (indexFor !== state.streets) {
    index = new Map();
    for (const street of Object.values(state.streets)) {
      for (const number of street.street.numbers) index.set(number.id, { street, number });
    }
    indexFor = state.streets;
  }
  return index.get(id) ?? null;
}

export function addressName(id: string): string {
  const found = findAddress(id);
  return found ? `${found.street.street.name} ${found.number.label}` : '';
}
