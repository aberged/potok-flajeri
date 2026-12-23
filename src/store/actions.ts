// Writing: entries, streets and the settings. Potok checks each write against
// the collection's rule; what comes back goes into the state at once, and the
// same change arriving live later changes nothing.

import { addNumbers, newStreet, parseNumberList, streetProblems, toStreetData, type Street } from '../model/addresses';
import { ADDRESSES, DROPS, fromConfigData, toConfigData, type Settings } from '../model/config';
import { parseAmount, toDropData } from '../model/drops';
import { signed } from '../model/format';
import { pathOf, type OverviewView } from '../model/route';
import type { Translate } from '../i18n';
import type { PotokError } from '../potok';
import { addressName, loadRoles, putDrop, putStreet, refreshConfig } from './data';
import { canEditAddresses, state, toast, update, type Screen, type StreetDraft, type Value } from './state';

let t: Translate;

export function setActionsTranslator(translate: Translate) {
  t = translate;
}

export function errorText(error: PotokError): string {
  if (error.message) return error.message;
  switch (error.error) {
    case 'rate_limited':
      return t('errorRate');
    case 'forbidden':
    case 'not_a_member':
      return t('errorForbidden');
    case 'conflict':
      return t('errorConflict');
    case 'disconnected':
    case 'stale_app':
      return t('errorOffline');
    case 'closed':
      return t('errorClosed');
    default:
      return t('errorGeneric');
  }
}

/** One write at a time under `key`; the button shows it is busy. */
async function run(key: string, write: () => Promise<void>) {
  if (state.busy[key]) return;
  update((s) => (s.busy[key] = true));
  try {
    await write();
  } catch {
    toast(t('errorOffline'), 'error');
  } finally {
    update((s) => delete s.busy[key]);
  }
}

export function confirm(title: string, text: string, action: () => void, options: { danger?: boolean; label?: string } = {}) {
  update((s) => (s.dialog = { kind: 'confirm', title, text, action, danger: options.danger ?? false, label: options.label }));
}

// --- Screens ---

const toTop = () => requestAnimationFrame(() => window.scrollTo({ top: 0 }));

/** What the overview shows, as the page's address names it: the search typed and the streets open. */
export function overviewView(): OverviewView {
  return { search: state.search, open: Object.keys(state.expanded) };
}

/** Puts the search and the streets open a page names on the overview. */
export function applyView(view: OverviewView) {
  update((s) => {
    s.search = view.search;
    const expanded: Record<string, true> = {};
    for (const id of view.open) expanded[id] = true;
    s.expanded = expanded;
  });
}

/**
 * Shows a screen, and leaves the page's address alone: what `showPage` shows
 * for a link and for Back. The drafts of a settings left behind go with it,
 * and the settings open with the ones saved.
 */
export function applyScreen(screen: Screen) {
  update((s) => {
    s.screen = screen;
    if (screen.kind === 'settings') s.settingsDraft = structuredClone(s.settings);
    else s.settingsDraft = null;
  });
  if (screen.kind === 'settings' && !state.roles) void loadRoles();
  toTop();
}

/**
 * Puts the screen in the page's address: a new entry of the history, so that
 * Back comes back to it, or in place. The overview's search and its open
 * streets go with it. A page older than this build keeps no address, and the
 * app goes on without one.
 */
export function writePage(screen: Screen, push = true) {
  if (typeof window.potok.linkPage !== 'function') return;
  void window.potok.linkPage(pathOf(screen, overviewView()), { push }).catch(() => {});
}

/** Shows a screen and puts it in the page's address. */
export function go(screen: Screen) {
  applyScreen(screen);
  writePage(screen);
}

/** Back from a screen: the overview in place of this one, so the page's Back goes further. */
export function backToOverview() {
  applyScreen({ kind: 'overview' });
  writePage({ kind: 'overview' }, false);
}

export function goOverview() {
  go({ kind: 'overview' });
}

export function openAddress(id: string) {
  go({ kind: 'address', id });
}

export function openAddresses() {
  go({ kind: 'addresses' });
}

export function openSettings() {
  go({ kind: 'settings' });
}

// --- Overview ---

export function toggleStreet(id: string) {
  update((s) => {
    if (s.expanded[id]) delete s.expanded[id];
    else s.expanded[id] = true;
  });
  // In place: opening or closing a street is no step of the history the page's Back walks.
  writePage(state.screen, false);
}

export function setSearch(text: string) {
  if (state.search === text) return;
  update((s) => (s.search = text));
  // In place as well: typing a search leaves no step behind for Back.
  writePage(state.screen, false);
}

export function setAmount(numberId: string, text: string) {
  update((s) => (s.amounts[numberId] = text));
}

/** − and + step the typed amount by one, through zero to a correction. */
export function stepAmount(numberId: string, by: 1 | -1) {
  const current = Number((state.amounts[numberId] ?? '').replace(/[−–—]/g, '-').trim() || '0');
  const next = (Number.isFinite(current) ? Math.trunc(current) : 0) + by;
  setAmount(numberId, next === 0 ? '' : String(next));
}

export function enterDrop(streetId: string, numberId: string) {
  return run(`drop:${numberId}`, async () => {
    const n = parseAmount(state.amounts[numberId] ?? '');
    if (n === null) {
      toast(t('amountInvalid'), 'error');
      return;
    }

    const reply = await window.potok.insertValue(toDropData({ a: numberId, s: streetId, n }), { collection: DROPS });
    if (!reply.ok) {
      toast(errorText(reply), 'error');
      return;
    }

    putDrop(reply.value as Value, false);
    update((s) => delete s.amounts[numberId]);
    const values = { n: signed(n, t.lang), address: addressName(numberId) };
    toast(n > 0 ? t('entered', values) : t('corrected', values));
  });
}

// --- Streets ---

const draftOf = (street: Street, base: number | null): StreetDraft => ({
  street: structuredClone(street),
  base,
  conflict: false,
  bulk: '',
  parity: 'all',
  report: null,
  tried: false,
});

export function setNewStreetName(text: string) {
  update((s) => (s.newStreetName = text));
}

/** A new street opens as a draft; it is written once it has a name and is saved. */
export function addStreet() {
  const name = state.newStreetName.trim();
  if (!name) return;
  const street = newStreet(name);
  update((s) => {
    s.drafts[street.id] = draftOf(street, null);
    s.newStreetName = '';
  });
}

export function startEdit(streetId: string) {
  const current = state.streets[streetId];
  if (!current) return;
  update((s) => (s.drafts[streetId] = draftOf(current.street, current.id)));
}

export function cancelEdit(streetId: string) {
  update((s) => delete s.drafts[streetId]);
}

export function changeDraft(streetId: string, edit: (draft: StreetDraft) => void) {
  update((s) => {
    const draft = s.drafts[streetId];
    if (draft) edit(draft);
  });
}

export function applyBulk(streetId: string) {
  changeDraft(streetId, (draft) => {
    const { labels, bad } = parseNumberList(draft.bulk, draft.parity);
    const result = addNumbers(draft.street, labels);
    draft.street = result.street;
    const parts = [];
    if (labels.length > 0) parts.push(t('addedReport', { a: result.added, b: result.restored, c: result.skipped }));
    if (bad.length > 0) parts.push(t('badNumbers', { list: bad.slice(0, 10).join(', ') }));
    draft.report = parts.join(' ') || null;
    if (bad.length === 0) draft.bulk = '';
  });
}

const otherStreets = (id: string) => Object.values(state.streets).filter((v) => v.street.id !== id).map((v) => v.street);

async function writeStreet(street: Street): Promise<boolean> {
  const reply = await window.potok.insertValue(toStreetData(street), { collection: ADDRESSES });
  if (!reply.ok) {
    toast(errorText(reply), 'error');
    return false;
  }
  putStreet(reply.value as Value);
  return true;
}

/** Saves a street as drafted; `force` writes over someone else's newer save. */
export function saveStreet(streetId: string, force = false) {
  return run(`street:${streetId}`, async () => {
    const draft = state.drafts[streetId];
    if (!draft) return;
    if (streetProblems(draft.street, otherStreets(streetId)).length > 0) {
      update(() => (draft.tried = true));
      return;
    }

    const current = state.streets[streetId] ?? null;
    if (!force && (current?.id ?? null) !== draft.base) {
      update(() => (draft.conflict = true));
      return;
    }

    if (!(await writeStreet(draft.street))) return;
    const name = draft.street.name.trim();
    update((s) => delete s.drafts[streetId]);
    toast(t('streetSaved', { name }));
  });
}

/** Drops the draft for the street as it is saved now. */
export function loadTheirs(streetId: string) {
  startEdit(streetId);
}

export function archiveStreet(streetId: string) {
  const current = state.streets[streetId];
  if (!current) return;
  const name = current.street.name;
  confirm(t('archiveStreet'), t('archiveStreetConfirm', { name }), () => {
    void run(`street:${streetId}`, async () => {
      const latest = state.streets[streetId];
      if (latest && (await writeStreet({ ...latest.street, archived: true }))) toast(t('streetArchived', { name }));
    });
  }, { danger: true, label: t('archive') });
}

export function restoreStreet(streetId: string) {
  return run(`street:${streetId}`, async () => {
    const latest = state.streets[streetId];
    if (!latest) return;
    if (await writeStreet({ ...latest.street, archived: false })) toast(t('streetRestored', { name: latest.street.name }));
  });
}

// --- Settings ---

export function changeSettings(edit: (settings: Settings) => void) {
  update((s) => s.settingsDraft && edit(s.settingsDraft));
}

export function saveSettings() {
  return run('settings', async () => {
    const draft = state.settingsDraft;
    if (!draft) return;

    const reply = await window.potok.saveConfig(toConfigData(draft), { revision: state.revision });
    if (!reply.ok) {
      if (reply.error === 'conflict') {
        await refreshConfig();
        update((s) => (s.settingsDraft = structuredClone(s.settings)));
        toast(t('settingsConflict'), 'error');
      } else toast(errorText(reply), 'error');
      return;
    }

    const fresh = state.fresh;
    update((s) => {
      s.settings = fromConfigData(reply.config.data);
      s.revision = reply.config.revision;
      s.settingsDraft = null;
      s.fresh = false;
    });
    // The rules changed with the roles: what the viewer may do comes again.
    await refreshConfig();
    toast(t('settingsSaved'));
    if (fresh && canEditAddresses() && Object.keys(state.streets).length === 0) openAddresses();
    else goOverview();
  });
}
