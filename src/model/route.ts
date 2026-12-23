// The screen the app is on, as the page's address: `?page=/address/<id
// broja>`, `?page=/addresses`, `?page=/settings`. The overview, which is where
// the app opens, has no page of its own until it shows a search or an open
// street: `?page=/street/<id ulice>/search/<tekst>`. The address is what a
// copied link and the browser's Back hand back, so the names are short and in
// no language: the app translates its own words, never the address.

import type { Screen } from '../store/state';
import { MAX_ID } from './addresses';

const ADDRESSES = '/addresses';
const ADDRESS = '/address';
const SETTINGS = '/settings';
const STREET = 'street';
const SEARCH = 'search';

/** Potok keeps a page of at most this many characters; a longer one it takes for none. */
const MAX_PAGE = 1024;
/** The search box takes at most this many characters, so a link carries all of what is typed. */
export const MAX_SEARCH = 100;

/** What the overview shows besides its list: the search typed and the streets open. */
export type OverviewView = { search: string; open: string[] };

type Page = { screen: Screen; view: OverviewView };

const noView = (): OverviewView => ({ search: '', open: [] });

/**
 * The screen a page names: the overview for one that names none, or one this
 * app does not have. Only the first part of a path is read as a word, so an
 * address id keeps its case.
 */
export function screenOf(page: string | null | undefined): Screen {
  return readPage(page).screen;
}

/** The search and the streets open a page names; none for any screen but the overview. */
export function viewOf(page: string | null | undefined): OverviewView {
  return readPage(page).view;
}

/**
 * The page of a screen: "/addresses", "/address/<id>", "/settings", and for
 * the overview "/street/<id>/search/<text>"; null for the overview at rest.
 */
export function pathOf(screen: Screen, view?: OverviewView): string | null {
  switch (screen.kind) {
    case 'overview':
      return viewPath(view);
    case 'address':
      return `${ADDRESS}/${encodeURIComponent(screen.id)}`;
    case 'addresses':
      return ADDRESSES;
    case 'settings':
      return SETTINGS;
  }
}

/** Whether two screens show the same thing: the same address when both are one. */
export function sameScreen(a: Screen, b: Screen): boolean {
  if (a.kind === 'address' && b.kind === 'address') return a.id === b.id;
  return a.kind === b.kind;
}

/** Whether two views show the same thing: the same search and the same streets open, in any order. */
export function sameView(a: OverviewView, b: OverviewView): boolean {
  return a.search === b.search && a.open.length === b.open.length && a.open.every((id) => b.open.includes(id));
}

/** The overview's part of a page: the streets open, then the search; null when there is neither. */
function viewPath(view: OverviewView | undefined): string | null {
  const search = encodeURIComponent(cleanSearch(view?.search ?? ''));
  const tail = search === '' ? '' : `/${SEARCH}/${search}`;
  const parts: string[] = [];
  let length = tail.length;

  for (const id of view?.open ?? []) {
    const part = `/${STREET}/${encodeURIComponent(id)}`;
    // A page longer than Potok keeps would be taken for none: what does not fit is left out.
    if (length + part.length > MAX_PAGE) break;
    parts.push(part);
    length += part.length;
  }
  if (tail !== '') parts.push(tail);

  return parts.length === 0 ? null : parts.join('');
}

function readPage(page: string | null | undefined): Page {
  const none = (): Page => ({ screen: { kind: 'overview' }, view: noView() });
  const path = (page ?? '').trim().replace(/\/+$/, '');
  if (path !== '' && !path.startsWith('/')) return none();

  const segments = path.split('/').filter((segment) => segment !== '');
  const [first, ...rest] = segments;

  switch ((first ?? '').toLowerCase()) {
    case 'addresses':
      return rest.length === 0 ? { screen: { kind: 'addresses' }, view: noView() } : none();
    case 'settings':
      return rest.length === 0 ? { screen: { kind: 'settings' }, view: noView() } : none();
    case 'address': {
      const id = rest.length === 1 ? readId(rest[0]) : null;
      return id === null ? none() : { screen: { kind: 'address', id }, view: noView() };
    }
    case STREET:
    case SEARCH: {
      const view = readView(segments);
      return view === null ? none() : { screen: { kind: 'overview' }, view };
    }
    default:
      return none();
  }
}

/** The streets open and the search an overview path names; null for a path this app does not make. */
function readView(segments: string[]): OverviewView | null {
  const open: string[] = [];

  for (let i = 0; i < segments.length; ) {
    const word = segments[i].toLowerCase();

    if (word === STREET) {
      const id = readId(segments[i + 1] ?? '');
      if (id === null) return null;
      if (!open.includes(id)) open.push(id);
      i += 2;
    } else if (word === SEARCH && i === segments.length - 2) {
      return { search: readSearch(segments[i + 1]), open };
    } else {
      return null;
    }
  }

  return open.length === 0 ? null : { search: '', open };
}

/** A search as the app keeps it: trimmed and of at most `MAX_SEARCH` characters. */
function cleanSearch(text: string): string {
  return text.trim().slice(0, MAX_SEARCH);
}

function readSearch(raw: string): string {
  try {
    return cleanSearch(decodeURIComponent(raw));
  } catch {
    return '';
  }
}

/** An id as a link has it; null for one that cannot be an id addresses keeps. */
function readId(raw: string): string | null {
  let id: string;
  try {
    id = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const trimmed = id.trim();
  return trimmed !== '' && trimmed.length <= MAX_ID ? trimmed : null;
}

