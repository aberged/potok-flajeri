// Export controls: a card on the Addresses screen for streets and numbers,
// and a row on the overview for the flyers left.

import { html } from 'lit-html';
import { exportAddresses, exportFlyers } from '../store/export';
import { button, card, cardHead, ui } from './common';

function exportButtons(run: (format: 'csv' | 'xlsx') => void, idPrefix: string) {
  const t = ui.t;
  return html`${button(t('exportCsv'), () => run('csv'), {
      kind: 'soft',
      small: true,
      icon: 'download',
      id: `${idPrefix}-csv`,
    })}
    ${button(t('exportXlsx'), () => run('xlsx'), {
      kind: 'soft',
      small: true,
      icon: 'download',
      id: `${idPrefix}-xlsx`,
    })}`;
}

/** Streets and numbers as CSV or Excel, for those who keep the addresses. */
export function exportAddressesCard() {
  const t = ui.t;
  return card(
    html`${cardHead(t('exportAddressesTitle'), 'download')}
      <div class="fl-export-row">
        <p class="fl-hint fl-grow">${t('exportAddressesHint')}</p>
        ${exportButtons(exportAddresses, 'export-addresses')}
      </div>`,
    { id: 'export-addresses' },
  );
}

/** The flyers left, as CSV or Excel, for those who see the counts. */
export function exportFlyersRow() {
  const t = ui.t;
  return html`<div class="fl-export-row" id="export-flyers">
    <p class="fl-hint fl-grow">${t('exportFlyersHint')}</p>
    ${exportButtons(exportFlyers, 'export-flyers')}
  </div>`;
}
