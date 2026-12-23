// The screen lives in the page's address (`?page=/address/<id>`), which
// Potok's page keeps and hands back: a copied link opens that screen, and
// Back, Forward or the phone's back gesture bring the one before. The overview
// names its search and its open streets there too. A page older than this
// build keeps no address, and the app goes on without one.

import { sameScreen, sameView, screenOf, viewOf } from '../model/route';
import { applyScreen, applyView, overviewView, writePage } from './actions';
import { canEditAddresses, isEditor, state, type Screen } from './state';

/** Whether this viewer may be on that screen: the tab and the settings button show only these. */
function allowed(screen: Screen): boolean {
  switch (screen.kind) {
    case 'settings':
      return isEditor();
    case 'addresses':
      return canEditAddresses();
    default:
      return true;
  }
}

/**
 * Shows the screen a page names, if this viewer may be there, and on the
 * overview the search and the streets open it names. Those belong to the
 * overview: another screen leaves them as they are, for the way back. The
 * address is left as it is.
 */
export function showPage(page: string | null) {
  const named = screenOf(page);
  const screen = allowed(named) ? named : ({ kind: 'overview' } as const);
  const moved = !sameScreen(screen, state.screen);
  if (moved) applyScreen(screen);

  const view = screen.kind === 'overview' ? viewOf(page) : null;
  const changedView = view !== null && !sameView(view, overviewView());
  if (view !== null && changedView) applyView(view);

  if (screen.kind === 'overview' && (moved || changedView)) scrollToView();
}

/** Scrolls the overview to what a page names: the first street open, or the top for a search alone. */
function scrollToView() {
  if (typeof document === 'undefined') return;
  const first = Object.keys(state.expanded)[0];

  requestAnimationFrame(() => {
    const card = document.getElementById(`street-${first}`);
    if (!card) {
      window.scrollTo({ top: 0 });
      return;
    }
    const bar = document.querySelector('.fl-topbar')?.getBoundingClientRect().height ?? 0;
    window.scrollTo({ top: Math.max(0, card.getBoundingClientRect().top + window.scrollY - bar - 8) });
  });
}

let stopFollowing: (() => void) | null = null;

/**
 * Follows the address: the screen a link opened on, and each screen Back or
 * Forward brings. The first screen goes into the address in place, so opening
 * the app adds no entry to the history.
 */
export function followPage() {
  if (typeof window.potok.onLinkedPageChange !== 'function' || typeof window.potok.getLinkedPage !== 'function') return;

  stopFollowing?.();
  stopFollowing = window.potok.onLinkedPageChange((change) => showPage(change.page));

  void window.potok
    .getLinkedPage()
    .then((reply) => {
      if (!reply.ok) return;
      // The editor who has just made the config opens the settings, whatever the link says.
      if (!state.fresh) showPage(reply.page);
      writePage(state.screen, false);
    })
    .catch(() => {});
}
