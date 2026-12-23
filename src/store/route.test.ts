// The address and the app: a page names a screen, and opening that address or
// coming back to it puts that screen on. Potok's page is mocked; the viewer is
// an editor, so every screen is open to them unless a test says otherwise.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setSearch, toggleStreet } from './actions';
import { followPage, showPage } from './route';
import { state } from './state';

const linkPage = vi.fn(async () => ({ ok: true, entry: 1 }));
let change: ((change: { page: string | null; entry: number | null }) => void) | null = null;

/** The page answers; `page` is what its address names. */
function install(page: string | null) {
  (globalThis as { window?: unknown }).window = {
    scrollTo: () => {},
    potok: {
      getLinkedPage: async () => ({ ok: true, page, entry: 1 }),
      onLinkedPageChange: (listener: (change: { page: string | null; entry: number | null }) => void) => {
        change = listener;
        return () => {};
      },
      linkPage,
    },
  };
}

beforeEach(() => {
  linkPage.mockClear();
  change = null;
  // The app draws on the next frame; a frame is a timer here.
  (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (draw: () => void) => setTimeout(draw, 0);
  state.phase = 'ready';
  state.screen = { kind: 'overview' };
  state.fresh = false;
  state.search = '';
  state.expanded = {};
  state.roles = [];
  state.settingsDraft = null;
  state.reply = { manage: true, caps: { addresses: { write: true } } } as never;
  install(null);
});

describe('the page’s address', () => {
  it('opens the screen the address names, and writes it back in place', async () => {
    install('/address/abc23456');
    followPage();

    await vi.waitFor(() => expect(state.screen).toEqual({ kind: 'address', id: 'abc23456' }));
    await vi.waitFor(() => expect(linkPage).toHaveBeenCalledWith('/address/abc23456', { push: false }));
  });

  it('falls back to the overview for a screen this viewer may not open, and takes it out of the address', async () => {
    state.reply = { manage: false, caps: { addresses: { write: false } } } as never;
    install('/settings');
    followPage();

    await vi.waitFor(() => expect(linkPage).toHaveBeenCalledWith(null, { push: false }));
    expect(state.screen).toEqual({ kind: 'overview' });
  });

  it('follows Back to the screen a page names, without writing the address again', async () => {
    install('/addresses');
    followPage();
    await vi.waitFor(() => expect(state.screen).toEqual({ kind: 'addresses' }));

    change?.({ page: '/address/abc23456', entry: 2 });
    await vi.waitFor(() => expect(state.screen).toEqual({ kind: 'address', id: 'abc23456' }));
    expect(linkPage).toHaveBeenCalledTimes(1);
  });

  it('leaves the settings of the editor who has just set the app up on', async () => {
    state.screen = { kind: 'settings' };
    state.settingsDraft = structuredClone(state.settings);
    state.fresh = true;
    install('/address/abc23456');
    followPage();

    await vi.waitFor(() => expect(linkPage).toHaveBeenCalledWith('/settings', { push: false }));
    expect(state.screen).toEqual({ kind: 'settings' });
  });

  it('shows a screen on its own, with no address to write to', () => {
    showPage('/addresses');
    expect(state.screen).toEqual({ kind: 'addresses' });
  });

  it('opens the streets and the search the address names, and writes them back in place', async () => {
    install('/street/bulevar/street/djure/search/Djure%204');
    followPage();

    await vi.waitFor(() => expect(state.expanded).toEqual({ bulevar: true, djure: true }));
    expect(state.search).toBe('Djure 4');
    await vi.waitFor(() =>
      expect(linkPage).toHaveBeenCalledWith('/street/bulevar/street/djure/search/Djure%204', { push: false }),
    );
  });

  it('keeps the streets open on the way to an address and back, and clears them for a page without', async () => {
    install('/street/bulevar');
    followPage();
    await vi.waitFor(() => expect(state.expanded).toEqual({ bulevar: true }));

    // An address names no search and no street: what the overview had stays for the way back.
    change?.({ page: '/address/abc23456', entry: 2 });
    await vi.waitFor(() => expect(state.screen).toEqual({ kind: 'address', id: 'abc23456' }));
    expect(state.expanded).toEqual({ bulevar: true });

    // Back: the overview opens the street again.
    change?.({ page: '/street/bulevar', entry: 1 });
    await vi.waitFor(() => expect(state.screen).toEqual({ kind: 'overview' }));
    expect(state.expanded).toEqual({ bulevar: true });

    // Back to what the app opened with: nothing open, nothing searched.
    change?.({ page: null, entry: null });
    await vi.waitFor(() => expect(state.expanded).toEqual({}));
    expect(state.search).toBe('');
  });

  it('writes the search and the open streets as they change, in place', () => {
    setSearch('djure 4');
    expect(linkPage).toHaveBeenLastCalledWith('/search/djure%204', { push: false });

    setSearch('');
    expect(linkPage).toHaveBeenLastCalledWith(null, { push: false });

    toggleStreet('bulevar');
    expect(linkPage).toHaveBeenLastCalledWith('/street/bulevar', { push: false });

    setSearch('4');
    expect(linkPage).toHaveBeenLastCalledWith('/street/bulevar/search/4', { push: false });

    toggleStreet('bulevar');
    expect(linkPage).toHaveBeenLastCalledWith('/search/4', { push: false });
  });
});
