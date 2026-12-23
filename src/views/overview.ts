// The main screen: the total, a search, and the streets with their counts.
// A street opens into its numbers, each with its count and, for those who
// enter flyers, a field to add what was left there.

import { html, nothing } from 'lit-html';
import { compareNames, sortedNumbers, type HouseNumber } from '../model/addresses';
import { MAX_SEARCH } from '../model/route';
import { searchStreets } from '../model/search';
import { addCoverage, coverage, type Coverage } from '../model/totals';
import { openAddress, openAddresses, setSearch, toggleStreet } from '../store/actions';
import { canEditAddresses, canEnter, canRead, state, type StreetValue } from '../store/state';
import { amountControl, button, card, flyers, iconButton, notice, num, progress, ui } from './common';
import { exportFlyersRow } from './export';
import { icon } from './icons';

const MAX_ROWS = 150;

export const activeStreets = () =>
  Object.values(state.streets)
    .filter((v) => !v.street.archived)
    .sort((a, b) => compareNames(a.street.name, b.street.name));

function numberRow(value: StreetValue, n: HouseNumber) {
  const t = ui.t;
  const total = state.totals.byAddress[n.id] ?? 0;
  const glowing = state.flash[n.id] !== undefined;

  return html`<div class="fl-row ${glowing ? 'fl-row-flash' : ''}" id="row-${n.id}">
    <button type="button" class="fl-row-label" title=${t('details')} @click=${() => openAddress(n.id)}>
      <span class="fl-house">${n.label}</span>
      ${n.boxes !== null
        ? html`<span class="fl-row-boxes" title=${t('boxes')}>${icon('inbox', 'size-3.5')}${num(n.boxes)}</span>`
        : nothing}
    </button>
    <span class="fl-row-total ${total !== 0 ? 'fl-row-total-on' : ''}" title=${flyers(total)}>${num(total)}</span>
    ${canEnter() ? amountControl(value.street.id, n.id, n.boxes, 'amount') : nothing}
  </div>`;
}

function streetMeta(c: Coverage) {
  const t = ui.t;
  const parts = [t.plural('numbers', c.addresses, { n: num(c.addresses) })];
  if (c.addresses > 0) parts.push(t('coveredOf', { a: num(c.covered), b: num(c.addresses) }));
  if (c.boxesKnown > 0) parts.push(t.plural('boxes', c.boxes, { n: num(c.boxes) }));
  return parts.join(' · ');
}

function streetCard(value: StreetValue, numbers: HouseNumber[] | null, searching: boolean) {
  const t = ui.t;
  const street = value.street;
  const open = searching || state.expanded[street.id] === true;
  const c = coverage(street, state.totals);
  const total = state.totals.byStreet[street.id] ?? 0;
  const shown = sortedNumbers(numbers ?? street.numbers.filter((n) => !n.archived));

  return html`<section class="fl-card fl-street ${open ? 'fl-street-open' : ''}" id="street-${street.id}">
    <button
      type="button"
      class="fl-street-head"
      aria-expanded=${String(open)}
      title=${open ? t('collapse') : t('expand')}
      ?disabled=${searching}
      @click=${() => toggleStreet(street.id)}
    >
      <span class="fl-tile fl-tile-small" aria-hidden="true">${icon('street')}</span>
      <span class="fl-street-title">
        <span class="fl-street-name">${street.name}</span>
        <span class="fl-street-meta">${streetMeta(c)}</span>
      </span>
      <span class="fl-street-total" title=${flyers(total)}>${num(total)}</span>
      ${searching ? nothing : html`<span class="fl-chevron" aria-hidden="true">${icon(open ? 'up' : 'down', 'size-4')}</span>`}
    </button>
    ${c.addresses > 0 ? progress(c.covered, c.addresses, t('coveredOf', { a: c.covered, b: c.addresses })) : nothing}
    ${open
      ? shown.length > 0
        ? html`<div class="fl-rows">${shown.map((n) => numberRow(value, n))}</div>`
        : html`<p class="fl-muted fl-small">${t('noNumbers')}</p>`
      : nothing}
  </section>`;
}

function summary(streets: StreetValue[]) {
  const t = ui.t;
  const all = streets.reduce((sum, v) => addCoverage(sum, coverage(v.street, state.totals)), {
    addresses: 0,
    covered: 0,
    boxes: 0,
    boxesKnown: 0,
  });

  return card(
    html`<div class="fl-summary">
        <div class="fl-summary-main">
          <span class="fl-summary-label">${t('total')}</span>
          <span class="fl-summary-number" id="total-flyers">${num(state.totals.all)}</span>
          <span class="fl-muted fl-small">${t.plural('flyers', state.totals.all, { n: '' }).trim()} · ${t.plural('entries', state.totals.entries, {
            n: num(state.totals.entries),
          })}</span>
        </div>
        <div class="fl-summary-side">
          <span class="fl-summary-stat">${icon('home', 'size-4')}${t('coveredOf', { a: num(all.covered), b: num(all.addresses) })}</span>
          ${all.boxesKnown > 0 ? html`<span class="fl-summary-stat">${icon('inbox', 'size-4')}${t.plural('boxes', all.boxes, { n: num(all.boxes) })}</span>` : nothing}
        </div>
      </div>
      ${all.addresses > 0 ? progress(all.covered, all.addresses, t('coveredOf', { a: all.covered, b: all.addresses })) : nothing}
      ${canRead() && streets.length > 0 ? html`<div class="fl-export-sep">${exportFlyersRow()}</div>` : nothing}`,
    { id: 'summary', className: 'fl-hero' },
  );
}

function searchBox() {
  const t = ui.t;
  return html`<div class="fl-search" role="search">
    <span class="fl-search-icon" aria-hidden="true">${icon('search', 'size-4')}</span>
    <input
      id="search"
      class="fl-field fl-search-field"
      type="search"
      autocomplete="off"
      maxlength=${MAX_SEARCH}
      aria-label=${t('search')}
      placeholder=${t('searchPlaceholder')}
      .value=${state.search}
      @input=${(event: Event) => setSearch((event.target as HTMLInputElement).value)}
    />
    ${state.search ? iconButton('close', t('clearSearch'), () => setSearch(''), { id: 'search-clear', className: 'fl-search-clear' }) : nothing}
  </div>`;
}

function streetList(streets: StreetValue[]) {
  const t = ui.t;
  const query = state.search.trim();
  if (!query) return html`<div class="fl-streets">${streets.map((v) => streetCard(v, null, false))}</div>`;

  const found = searchStreets(streets, query);
  if (found.length === 0) return html`<p class="fl-empty-line" id="no-results">${t('noResults')}</p>`;

  // Keeps the page light on a phone: whole streets until MAX_ROWS numbers.
  const shown: typeof found = [];
  let rows = 0;
  for (const item of found) {
    if (rows > 0 && rows + item.numbers.length > MAX_ROWS) break;
    shown.push(item);
    rows += item.numbers.length;
  }

  return html`<div class="fl-streets">${shown.map((item) => streetCard(item.value, item.numbers, true))}</div>
    ${shown.length < found.length ? html`<p class="fl-hint">${t('moreResults', { n: rows })}</p>` : nothing}`;
}

export function overviewView() {
  const t = ui.t;
  const streets = activeStreets();

  if (!canRead() && !canEnter()) {
    return html`<div class="fl-column">${notice(t('noAccess'), 'info', 'no-access')}</div>`;
  }

  if (!state.streetsLoaded || !state.dropsLoaded) {
    return html`<div class="fl-column"><div class="fl-skeleton"></div><div class="fl-skeleton fl-skeleton-small"></div></div>`;
  }

  return html`<div class="fl-column" id="overview">
    ${summary(streets)}
    ${state.dropsScope === 'own' ? notice(t('ownOnly'), 'info', 'own-only') : nothing}
    ${!canEnter() ? notice(t('readOnly'), 'info', 'read-only') : nothing}
    ${streets.length === 0
      ? html`<div class="fl-empty" id="no-streets">
          <span class="fl-tile" aria-hidden="true">${icon('street', 'size-6')}</span>
          <strong>${t('noStreets')}</strong>
          <span class="fl-muted">${canEditAddresses() ? t('noStreetsEdit') : t('noStreetsWait')}</span>
          ${canEditAddresses() ? button(t('navAddresses'), openAddresses, { kind: 'soft', icon: 'edit', id: 'go-addresses' }) : nothing}
        </div>`
      : html`${searchBox()}${streetList(streets)}`}
  </div>`;
}
