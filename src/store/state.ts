// One state for the whole app and one way to change it. Every change draws the
// page again on the next frame; lit-html touches only what changed, so typing
// keeps its cursor.

import type { PotokCollectionValue, PotokConfigReply, PotokData, PotokRole } from '../potok';
import type { Parity, Street } from '../model/addresses';
import { ADDRESSES, DROPS, HISTORY, defaultSettings, type Settings } from '../model/config';
import type { Drop } from '../model/drops';
import { emptyTotals, type Totals } from '../model/totals';
import type { ImportState } from './import';

export type Phase = 'loading' | 'failed' | 'outdated' | 'previewFrame' | 'denied' | 'setup' | 'ready';

export type Screen =
  | { kind: 'overview' }
  | { kind: 'address'; id: string }
  | { kind: 'addresses' }
  | { kind: 'settings' };

export type Value = PotokCollectionValue<PotokData>;
export type StreetValue = Value & { street: Street };
export type DropValue = Value & { drop: Drop };

/** A street being changed on the Addresses screen. */
export type StreetDraft = {
  street: Street;
  /** The value the draft started from; null for a new street. */
  base: number | null;
  /** Someone else saved the street since the draft started. */
  conflict: boolean;
  bulk: string;
  parity: Parity;
  /** A word on what the last bulk add did. */
  report: string | null;
  tried: boolean;
};

export type Dialog = { kind: 'confirm'; title: string; text: string; action: () => void; danger?: boolean; label?: string };

export type State = {
  phase: Phase;
  reply: PotokConfigReply | null;
  groupName: string;
  settings: Settings;
  /** The config's revision the settings came from. */
  revision: number;
  roles: PotokRole[] | null;
  screen: Screen;

  /** The newest value of each street, by the street's id. */
  streets: Record<string, StreetValue>;
  streetsLoaded: boolean;
  /** Every entry the viewer may read, by id order. */
  drops: DropValue[];
  /** Whether `drops` holds every entry or only the viewer's own. */
  dropsScope: 'all' | 'own' | null;
  dropsLoaded: boolean;
  totals: Totals;

  /** Streets open on the overview. */
  expanded: Record<string, true>;
  search: string;
  /** What is typed in each address's field, by the number's id. */
  amounts: Record<string, string>;
  /** Addresses that just got an entry from someone else, until when they glow. */
  flash: Record<string, number>;

  /** Streets being changed, by the street's id. */
  drafts: Record<string, StreetDraft>;
  newStreetName: string;
  showArchived: boolean;
  /** A file being imported on the Addresses screen. */
  importer: ImportState | null;

  settingsDraft: Settings | null;
  /** The editor just made the config: the settings open with a word on what to do. */
  fresh: boolean;

  /** Writes under way, by what they change. */
  busy: Record<string, true>;
  dialog: Dialog | null;
  toast: { text: string; kind: 'ok' | 'error' } | null;
  now: number;
};

export const state: State = {
  phase: 'loading',
  reply: null,
  groupName: '',
  settings: defaultSettings(),
  revision: 0,
  roles: null,
  screen: { kind: 'overview' },

  streets: {},
  streetsLoaded: false,
  drops: [],
  dropsScope: null,
  dropsLoaded: false,
  totals: emptyTotals(),

  expanded: {},
  search: '',
  amounts: {},
  flash: {},

  drafts: {},
  newStreetName: '',
  showArchived: false,
  importer: null,

  settingsDraft: null,
  fresh: false,

  busy: {},
  dialog: null,
  toast: null,
  now: Date.now(),
};

let draw: () => void = () => {};
let scheduled = false;

export function onChange(render: () => void) {
  draw = render;
}

/** Changes the state and draws on the next frame. */
export function update(change: (current: State) => void) {
  change(state);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    draw();
  });
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  update((s) => (s.toast = { text, kind }));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => update((s) => (s.toast = null)), kind === 'error' ? 6_000 : 3_500);
}

export const viewerId = () => state.reply?.viewer.profile_id ?? null;
export const isEditor = () => state.reply?.manage === true;
export const caps = (collection: string) => state.reply?.caps[collection] ?? null;

export const canRead = () => caps(DROPS)?.read === 'all';
export const canEnter = () => caps(DROPS)?.write === true;
export const canEditAddresses = () => caps(ADDRESSES)?.write === true;
export const canSeeHistory = () => caps(HISTORY)?.read === 'all';
