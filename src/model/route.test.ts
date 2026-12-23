import { describe, expect, it } from 'vitest';
import type { Screen } from '../store/state';
import { MAX_SEARCH, pathOf, sameScreen, sameView, screenOf, viewOf, type OverviewView } from './route';

const SCREENS: Screen[] = [
  { kind: 'overview' },
  { kind: 'address', id: 'abc23456' },
  { kind: 'address', id: 'djure-24a' },
  { kind: 'addresses' },
  { kind: 'settings' },
];

describe('the screen in the page address', () => {
  it('names each screen, the overview not at all', () => {
    expect(pathOf({ kind: 'overview' })).toBeNull();
    expect(pathOf({ kind: 'address', id: 'abc23456' })).toBe('/address/abc23456');
    expect(pathOf({ kind: 'addresses' })).toBe('/addresses');
    expect(pathOf({ kind: 'settings' })).toBe('/settings');
  });

  it('reads each screen back', () => {
    for (const screen of SCREENS) expect(screenOf(pathOf(screen))).toEqual(screen);
  });

  it('opens the overview for a page it does not have', () => {
    expect(screenOf(null)).toEqual({ kind: 'overview' });
    expect(screenOf(undefined)).toEqual({ kind: 'overview' });
    expect(screenOf('')).toEqual({ kind: 'overview' });
    expect(screenOf('/')).toEqual({ kind: 'overview' });
    expect(screenOf('/nowhere')).toEqual({ kind: 'overview' });
    expect(screenOf('/address')).toEqual({ kind: 'overview' });
    expect(screenOf('/address/a/b')).toEqual({ kind: 'overview' });
    expect(screenOf('/addresses/more')).toEqual({ kind: 'overview' });
    expect(screenOf('addresses')).toEqual({ kind: 'overview' });
    expect(screenOf('/address/%E0%A4%A')).toEqual({ kind: 'overview' });
    expect(screenOf(`/address/${'x'.repeat(41)}`)).toEqual({ kind: 'overview' });
  });

  it('reads a page typed by hand, in either case and with a trailing slash', () => {
    expect(screenOf('/addresses/')).toEqual({ kind: 'addresses' });
    expect(screenOf('/ADDRESSES')).toEqual({ kind: 'addresses' });
    expect(screenOf('/Settings')).toEqual({ kind: 'settings' });
    expect(screenOf(' /address/djure-24a/ ')).toEqual({ kind: 'address', id: 'djure-24a' });
  });

  it('keeps an address id as it was written, in a page', () => {
    expect(pathOf({ kind: 'address', id: 'A-1' })).toBe('/address/A-1');
    expect(screenOf('/address/djure%2D24a')).toEqual({ kind: 'address', id: 'djure-24a' });
  });

  it('tells two screens apart, by their address when both are one', () => {
    expect(sameScreen({ kind: 'address', id: 'a' }, { kind: 'address', id: 'a' })).toBe(true);
    expect(sameScreen({ kind: 'address', id: 'a' }, { kind: 'address', id: 'b' })).toBe(false);
    expect(sameScreen({ kind: 'address', id: 'a' }, { kind: 'overview' })).toBe(false);
    expect(sameScreen({ kind: 'settings' }, { kind: 'settings' })).toBe(true);
  });
});

describe('the search and the streets open in the overview’s address', () => {
  const view = (search: string, open: string[]): OverviewView => ({ search, open });

  it('names the streets open and the search, and reads them back', () => {
    expect(pathOf({ kind: 'overview' }, view('', []))).toBeNull();
    expect(pathOf({ kind: 'overview' }, view('  ', ['a']))).toBe('/street/a');
    expect(pathOf({ kind: 'overview' }, view('djure 4', []))).toBe('/search/djure%204');
    expect(pathOf({ kind: 'overview' }, view('djure 4', ['bulevar', 'djure']))).toBe(
      '/street/bulevar/street/djure/search/djure%204',
    );

    expect(viewOf('/street/bulevar')).toEqual(view('', ['bulevar']));
    expect(viewOf('/street/bulevar/street/djure/search/djure%204')).toEqual(view('djure 4', ['bulevar', 'djure']));
    expect(viewOf('/search/djure%204')).toEqual(view('djure 4', []));
    expect(screenOf('/street/bulevar')).toEqual({ kind: 'overview' });
    expect(screenOf('/search/djure%204')).toEqual({ kind: 'overview' });
  });

  it('has no search and no street open for any other screen', () => {
    for (const screen of SCREENS.filter((s) => s.kind !== 'overview')) {
      expect(viewOf(pathOf(screen))).toEqual(view('', []));
      expect(pathOf(screen, view('djure', ['bulevar']))).toBe(pathOf(screen));
    }
    expect(viewOf(null)).toEqual(view('', []));
    expect(viewOf('/')).toEqual(view('', []));
    expect(viewOf('/nowhere')).toEqual(view('', []));
  });

  it('makes nothing of an overview path it would not write', () => {
    expect(viewOf('/street')).toEqual(view('', []));
    expect(viewOf('/street/')).toEqual(view('', []));
    expect(viewOf('/street/bulevar/nowhere')).toEqual(view('', []));
    expect(viewOf('/street/%E0%A4%A')).toEqual(view('', []));
    expect(viewOf(`/street/${'y'.repeat(41)}`)).toEqual(view('', []));
    expect(viewOf('/search')).toEqual(view('', []));
    expect(viewOf('/search/a/b')).toEqual(view('', []));
    expect(viewOf('/search/x/street/bulevar')).toEqual(view('', []));
  });

  it('reads a street twice once, in either case', () => {
    expect(viewOf('/street/a/street/a')).toEqual(view('', ['a']));
    expect(viewOf('/STREET/Bulevar/Search/Djure')).toEqual(view('Djure', ['Bulevar']));
    expect(viewOf('/search/%E0%A4%A')).toEqual(view('', []));
  });

  it('keeps the page within what Potok takes', () => {
    const many = Array.from({ length: 100 }, (_, i) => `ulica-${String(i).padStart(2, '0')}-xxxxxxxx`);
    const page = pathOf({ kind: 'overview' }, view('', many));

    expect(page).not.toBeNull();
    expect(page!.length).toBeLessThanOrEqual(1024);
    // As many streets as fit; the rest is left out of the link.
    expect(viewOf(page).open.length).toBeGreaterThan(0);
    expect(viewOf(page).open.length).toBeLessThan(100);

    const long = pathOf({ kind: 'overview' }, view('đ'.repeat(MAX_SEARCH), []));
    expect(long!.length).toBeLessThanOrEqual(1024);
    expect(viewOf(long).search.length).toBe(MAX_SEARCH);
    expect(viewOf(`/search/${'a'.repeat(MAX_SEARCH + 20)}`).search.length).toBe(MAX_SEARCH);
  });

  it('tells two views apart by the search and the streets open, in any order', () => {
    expect(sameView(view('a', ['x', 'y']), view('a', ['y', 'x']))).toBe(true);
    expect(sameView(view('a', ['x']), view('b', ['x']))).toBe(false);
    expect(sameView(view('a', ['x']), view('a', ['x', 'y']))).toBe(false);
  });
});
