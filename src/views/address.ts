// One address: its count and letterboxes, the field to enter flyers, and its
// history. Everyone sees their own entries, to correct a mistake; who
// entered what at the address only those with the history right see.

import { html, nothing } from 'lit-html';
import { when } from '../model/format';
import { addressHistory } from '../model/totals';
import { backToOverview } from '../store/actions';
import { findAddress } from '../store/data';
import { canEnter, canSeeHistory, state, viewerId, type DropValue } from '../store/state';
import { amountControl, button, card, cardHead, flyers, notice, num, signed, ui } from './common';
import { icon } from './icons';

function historyRow(row: { value: DropValue; n: number; after: number }, full: boolean) {
  const t = ui.t;
  const own = row.value.creator_id !== null && row.value.creator_id === viewerId();
  const who = own ? t('you') : (row.value.creator_username ?? t('empty'));

  return html`<li class="fl-history-row" id="entry-${row.value.id}">
    <span class="fl-history-when">${when(row.value.inserted_at, t.lang, state.now)}</span>
    <span class="fl-history-who ${own ? 'fl-history-own' : ''}">${icon('person', 'size-3.5')}${who}</span>
    <span class="fl-history-n ${row.n < 0 ? 'fl-history-negative' : ''}">
      ${signed(row.n)}${row.n < 0 ? html`<span class="fl-badge">${t('correction')}</span>` : nothing}
    </span>
    ${full ? html`<span class="fl-history-after">${t('after', { n: num(row.after) })}</span>` : nothing}
  </li>`;
}

export function addressView(id: string) {
  const t = ui.t;
  const found = findAddress(id);
  if (!found) {
    return html`<div class="fl-column">
      ${notice(t('addressNotFound'), 'warning', 'address-missing')}
      <div>${button(t('back'), backToOverview, { kind: 'secondary', icon: 'back', id: 'address-back' })}</div>
    </div>`;
  }

  const { street, number } = found;
  const archived = number.archived || street.street.archived;
  const total = state.totals.byAddress[number.id] ?? 0;
  const full = canSeeHistory();
  const me = viewerId();
  const rows = addressHistory(state.drops, number.id).filter((row) => full || (me !== null && row.value.creator_id === me));

  return html`<div class="fl-column" id="address">
    ${card(
      html`<div class="fl-address-head">
          <span class="fl-tile" aria-hidden="true">${icon('home', 'size-6')}</span>
          <div class="fl-address-title">
            <span class="fl-address-street">${street.street.name}</span>
            <span class="fl-address-label" id="address-label">${number.label}</span>
          </div>
        </div>
        <dl class="fl-stats">
          <div class="fl-stat">
            <dt>${t('addressTotal')}</dt>
            <dd id="address-total">${flyers(total)}</dd>
          </div>
          <div class="fl-stat">
            <dt>${t('boxes')}</dt>
            <dd>${number.boxes !== null ? num(number.boxes) : html`<span class="fl-muted">${t('boxesUnknown')}</span>`}</dd>
          </div>
        </dl>
        ${archived ? notice(t('archivedAddress'), 'info', 'address-archived') : nothing}`,
      { className: 'fl-hero', id: 'address-card' },
    )}
    ${canEnter() && !archived
      ? card(html`${cardHead(t('enterHere'), 'flyer')}${amountControl(street.street.id, number.id, number.boxes, 'address-amount')}
          <p class="fl-hint">${t('amountInvalid')}</p>`, { id: 'address-enter' })
      : nothing}
    ${card(
      html`${cardHead(full ? t('history') : t('myEntries'), 'clock', html`<span class="fl-count">${rows.length}</span>`)}
        ${full ? nothing : notice(t('historyHidden'), 'info', 'history-hidden')}
        ${rows.length > 0
          ? html`<ol class="fl-history" id="history">${rows.map((row) => historyRow(row, full))}</ol>`
          : html`<p class="fl-muted fl-small">${full ? t('noEntries') : t('noMyEntries')}</p>`}`,
      { id: 'address-history' },
    )}
  </div>`;
}
