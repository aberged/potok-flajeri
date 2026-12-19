// For those who keep the addresses: the streets, each with its numbers and
// letterboxes. A street is changed as a draft and saved whole; numbers come in
// as lists with ranges. Nothing is deleted, only archived.

import { html, nothing } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import {
  boxesOf,
  compareNames,
  duplicateLabels,
  labelKey,
  MAX_LABEL,
  MAX_STREET_NAME,
  sortedNumbers,
  streetProblems,
  type HouseNumber,
  type Parity,
  type StreetProblem,
} from '../model/addresses';
import {
  addStreet,
  applyBulk,
  archiveStreet,
  cancelEdit,
  changeDraft,
  loadTheirs,
  restoreStreet,
  saveStreet,
  setNewStreetName,
  startEdit,
} from '../store/actions';
import { canEditAddresses, state, update, type StreetDraft, type StreetValue } from '../store/state';
import { button, card, cardHead, field, iconButton, notice, num, select, ui } from './common';
import { exportAddressesCard } from './export';
import { icon } from './icons';
import { importCard } from './import';

const PROBLEMS: Record<StreetProblem, Parameters<typeof ui.t>[0]> = {
  streetName: 'streetNameMissing',
  duplicateStreet: 'duplicateStreet',
  numberLabel: 'numberLabelMissing',
  duplicateNumber: 'duplicateNumber',
  tooMany: 'tooManyNumbers',
};

function changeNumber(streetId: string, numberId: string, edit: (n: HouseNumber) => void) {
  changeDraft(streetId, (draft) => {
    const n = draft.street.numbers.find((x) => x.id === numberId);
    if (n) edit(n);
  });
}

function numberEditor(streetId: string, n: HouseNumber, duplicate: boolean, tried: boolean) {
  const t = ui.t;
  const labelError = (tried && n.label.trim() === '') || duplicate;

  return html`<div class="fl-edit-row" id="edit-${n.id}">
    <input
      class="fl-field fl-edit-label ${labelError ? 'fl-field-error' : ''}"
      aria-label=${t('label')}
      maxlength=${MAX_LABEL}
      autocomplete="off"
      .value=${live(n.label)}
      @input=${(event: Event) => changeNumber(streetId, n.id, (x) => (x.label = (event.target as HTMLInputElement).value))}
    />
    <label class="fl-edit-boxes" title=${t('boxesLabel')}>
      <span class="fl-edit-boxes-icon" aria-hidden="true">${icon('inbox', 'size-4')}</span>
      <input
        class="fl-field"
        inputmode="numeric"
        aria-label=${t('boxesLabel')}
        maxlength="4"
        autocomplete="off"
        placeholder=${t('empty')}
        .value=${live(n.boxes === null ? '' : String(n.boxes))}
        @input=${(event: Event) => {
          const text = (event.target as HTMLInputElement).value;
          const boxes = boxesOf(text);
          if (text.trim() === '' || boxes !== null) changeNumber(streetId, n.id, (x) => (x.boxes = text.trim() === '' ? null : boxes));
        }}
      />
    </label>
    ${iconButton('archive', t('archive'), () => changeNumber(streetId, n.id, (x) => (x.archived = true)), { id: `archive-${n.id}` })}
  </div>`;
}

function draftCard(streetId: string, draft: StreetDraft) {
  const t = ui.t;
  const street = draft.street;
  const others = Object.values(state.streets).filter((v) => v.street.id !== streetId).map((v) => v.street);
  const problems = draft.tried ? streetProblems(street, others) : [];
  const duplicates = duplicateLabels(street);
  const active = sortedNumbers(street.numbers.filter((n) => !n.archived));
  const archived = sortedNumbers(street.numbers.filter((n) => n.archived));
  const busy = state.busy[`street:${streetId}`] === true;
  const isNew = draft.base === null;
  const saved = state.streets[streetId];
  const dirty = isNew || !saved || JSON.stringify(saved.street) !== JSON.stringify(street);

  return card(
    html`${cardHead(street.name.trim() || t('newStreet'), 'edit', html`<span class="fl-count">${active.length}</span>`)}
      ${draft.conflict
        ? html`<div class="fl-conflict" id="conflict-${streetId}">
            ${notice(t('streetConflict'), 'warning')}
            <div class="fl-actions">
              ${button(t('loadTheirs'), () => loadTheirs(streetId), { kind: 'secondary', icon: 'reopen', small: true, id: `theirs-${streetId}` })}
              ${button(t('keepMine'), () => void saveStreet(streetId, true), { kind: 'danger', small: true, id: `mine-${streetId}`, busy })}
            </div>
          </div>`
        : nothing}
      ${field(street.name, (v) => changeDraft(streetId, (d) => (d.street.name = v)), {
        id: `street-name-${streetId}`,
        label: t('streetName'),
        placeholder: t('streetNamePlaceholder'),
        maxlength: MAX_STREET_NAME,
        error: problems.includes('streetName') || problems.includes('duplicateStreet'),
      })}

      <div class="fl-bulk">
        ${field(draft.bulk, (v) => changeDraft(streetId, (d) => (d.bulk = v)), {
          id: `bulk-${streetId}`,
          label: t('addNumbers'),
          placeholder: t('numbersPlaceholder'),
          maxlength: 500,
          className: 'fl-grow',
          onEnter: () => applyBulk(streetId),
        })}
        ${select<Parity>(
          draft.parity,
          [
            { value: 'all', label: t('parityAll') },
            { value: 'odd', label: t('parityOdd') },
            { value: 'even', label: t('parityEven') },
          ],
          (parity) => changeDraft(streetId, (d) => (d.parity = parity)),
          { id: `parity-${streetId}`, label: t('parity') },
        )}
        ${button(t('addNumbers'), () => applyBulk(streetId), { kind: 'soft', icon: 'plus', id: `bulk-add-${streetId}`, disabled: !draft.bulk.trim() })}
      </div>
      ${draft.report ? html`<p class="fl-hint" id="bulk-report-${streetId}">${draft.report}</p>` : nothing}

      ${active.length > 0
        ? html`<div class="fl-edit-head" aria-hidden="true"><span>${t('label')}</span><span>${t('boxesLabel')}</span></div>
            <div class="fl-edit-rows">${active.map((n) => numberEditor(streetId, n, duplicates.has(labelKey(n.label)), draft.tried))}</div>`
        : html`<p class="fl-muted fl-small">${t('noNumbers')}</p>`}
      ${archived.length > 0
        ? html`<details class="fl-archived">
            <summary>${t('archivedNumbers')} <span class="fl-count">${archived.length}</span></summary>
            <div class="fl-chips">
              ${archived.map(
                (n) => html`<button
                  type="button"
                  class="fl-chip"
                  id="restore-${n.id}"
                  title=${t('restore')}
                  @click=${() => changeNumber(streetId, n.id, (x) => (x.archived = false))}
                >
                  ${icon('restore', 'size-4')}<span>${n.label}</span>
                </button>`,
              )}
            </div>
          </details>`
        : nothing}

      ${problems.length > 0 ? html`<div class="fl-problems">${problems.map((p) => notice(t(PROBLEMS[p]), 'warning'))}</div>` : nothing}

      <div class="fl-actions">
        ${dirty && !isNew ? html`<span class="fl-hint fl-grow">${t('unsaved')}</span>` : html`<span class="fl-grow"></span>`}
        ${button(t('cancel'), () => cancelEdit(streetId), { kind: 'text', id: `cancel-${streetId}`, disabled: busy })}
        ${button(t('save'), () => void saveStreet(streetId), { kind: 'primary', icon: 'check', id: `save-${streetId}`, busy, disabled: !dirty })}
      </div>`,
    { id: `draft-${streetId}`, className: 'fl-draft' },
  );
}

function streetCard(value: StreetValue, editable: boolean) {
  const t = ui.t;
  const street = value.street;
  const active = sortedNumbers(street.numbers.filter((n) => !n.archived));
  const boxes = active.reduce((sum, n) => sum + (n.boxes ?? 0), 0);
  const busy = state.busy[`street:${street.id}`] === true;

  return card(
    html`${cardHead(
        street.name,
        'street',
        editable
          ? html`<div class="fl-card-tools">
              ${iconButton('edit', t('edit'), () => startEdit(street.id), { id: `edit-${street.id}`, disabled: busy })}
              ${iconButton('archive', t('archiveStreet'), () => archiveStreet(street.id), { id: `archive-street-${street.id}`, disabled: busy })}
            </div>`
          : nothing,
      )}
      <p class="fl-muted fl-small">
        ${t.plural('numbers', active.length, { n: num(active.length) })}${boxes > 0 ? ` · ${t.plural('boxes', boxes, { n: num(boxes) })}` : ''}
      </p>
      ${active.length > 0
        ? html`<div class="fl-number-chips">
            ${active.map(
              (n) => html`<span class="fl-number-chip">${n.label}${n.boxes !== null ? html`<small>${num(n.boxes)}</small>` : nothing}</span>`,
            )}
          </div>`
        : nothing}`,
    { id: `street-card-${street.id}` },
  );
}

export function addressesView() {
  const t = ui.t;
  const editable = canEditAddresses();
  const all = Object.values(state.streets).sort((a, b) => compareNames(a.street.name, b.street.name));
  const active = all.filter((v) => !v.street.archived);
  const archived = all.filter((v) => v.street.archived);
  const newDrafts = Object.entries(state.drafts).filter(([id, draft]) => draft.base === null && !state.streets[id]);

  return html`<div class="fl-column" id="addresses">
    <div class="fl-section-head">
      <h2 class="fl-section-title">${t('addressesTitle')}</h2>
    </div>
    ${editable ? html`<p class="fl-hint">${t('addressesHint')}</p>` : notice(t('addressesReadOnly'), 'info')}
    ${editable ? importCard() : nothing}
    ${editable ? exportAddressesCard() : nothing}

    ${editable
      ? card(
          html`<div class="fl-new-street">
            ${field(state.newStreetName, setNewStreetName, {
              id: 'new-street-name',
              label: t('newStreet'),
              placeholder: t('streetNamePlaceholder'),
              maxlength: MAX_STREET_NAME,
              className: 'fl-grow',
              onEnter: addStreet,
            })}
            ${button(t('addStreet'), addStreet, { kind: 'primary', icon: 'plus', id: 'add-street', disabled: !state.newStreetName.trim() })}
          </div>`,
          { id: 'new-street' },
        )
      : nothing}

    ${newDrafts.map(([id, draft]) => draftCard(id, draft))}
    ${active.length === 0 && newDrafts.length === 0 ? html`<p class="fl-empty-line">${t('noStreetsYet')}</p>` : nothing}
    ${active.map((value) => {
      const draft = state.drafts[value.street.id];
      return draft && editable ? draftCard(value.street.id, draft) : streetCard(value, editable);
    })}

    ${archived.length > 0
      ? html`<details class="fl-archived fl-archived-streets" ?open=${state.showArchived} @toggle=${(event: Event) => {
          const open = (event.target as HTMLDetailsElement).open;
          if (open !== state.showArchived) update((s) => (s.showArchived = open));
        }}>
          <summary>${t('archivedStreets')} <span class="fl-count">${archived.length}</span></summary>
          <div class="fl-archived-list">
            ${archived.map(
              (value) => html`<div class="fl-archived-street">
                <span class="fl-grow">${value.street.name}</span>
                ${editable
                  ? button(t('restoreStreet'), () => void restoreStreet(value.street.id), {
                      kind: 'secondary',
                      small: true,
                      icon: 'restore',
                      id: `restore-street-${value.street.id}`,
                      busy: state.busy[`street:${value.street.id}`] === true,
                    })
                  : nothing}
              </div>`,
            )}
          </div>
        </details>`
      : nothing}
  </div>`;
}
