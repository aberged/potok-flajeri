// Pieces every screen uses: buttons, fields, notices, cards, the dialog, the
// role picker and the amount control, each in the shape Potok's page gives it.

import { html, nothing, type TemplateResult } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import { translator, type Translate } from '../i18n';
import { parseAmount } from '../model/drops';
import { number as formatNumber, signed as formatSigned } from '../model/format';
import { enterDrop, setAmount, stepAmount } from '../store/actions';
import { state, update } from '../store/state';
import { icon, type IconName } from './icons';

export const ui: { t: Translate } = { t: translator('sr') };

export function setUi(lang: string) {
  ui.t = translator(lang);
}

export const num = (n: number) => formatNumber(n, ui.t.lang);
export const signed = (n: number) => formatSigned(n, ui.t.lang);
export const flyers = (n: number) => ui.t.plural('flyers', n, { n: num(n) });

export type ButtonKind = 'primary' | 'secondary' | 'soft' | 'text' | 'danger';

export function button(
  label: string,
  onClick: () => void,
  options: { kind?: ButtonKind; id?: string; disabled?: boolean; icon?: IconName; title?: string; busy?: boolean; small?: boolean } = {},
) {
  return html`<button
    type="button"
    id=${options.id ?? nothing}
    class="fl-button fl-button-${options.kind ?? 'text'} ${options.small ? 'fl-button-small' : ''}"
    title=${options.title ?? nothing}
    ?disabled=${options.disabled || options.busy}
    aria-busy=${options.busy ? 'true' : nothing}
    @click=${onClick}
  >
    ${options.busy ? html`<span class="fl-spinner" aria-hidden="true"></span>` : options.icon ? icon(options.icon, 'size-4') : nothing}<span
      >${label}</span
    >
  </button>`;
}

export function iconButton(
  name: IconName,
  label: string,
  onClick: (event: Event) => void,
  options: { id?: string; active?: boolean; disabled?: boolean; className?: string } = {},
) {
  return html`<button
    type="button"
    id=${options.id ?? nothing}
    class="fl-icon-button ${options.active ? 'fl-icon-button-active' : ''} ${options.className ?? ''}"
    title=${label}
    aria-label=${label}
    ?disabled=${options.disabled}
    @click=${onClick}
  >
    ${icon(name)}
  </button>`;
}

type FieldOptions = {
  id: string;
  label?: string;
  placeholder?: string;
  inputmode?: 'decimal' | 'numeric' | 'text' | 'search';
  maxlength?: number;
  className?: string;
  error?: boolean;
  onEnter?: () => void;
};

/** A labelled field; `onInput` gets the text as typed. */
export function field(value: string, onInput: (value: string) => void, options: FieldOptions) {
  const input = html`<input
    id=${options.id}
    type="text"
    inputmode=${options.inputmode ?? nothing}
    class="fl-field ${options.error ? 'fl-field-error' : ''}"
    placeholder=${options.placeholder ?? nothing}
    maxlength=${options.maxlength ?? 200}
    autocomplete="off"
    .value=${live(value)}
    @input=${(event: Event) => onInput((event.target as HTMLInputElement).value)}
    @keydown=${(event: KeyboardEvent) => {
      if (event.key === 'Enter' && options.onEnter) {
        event.preventDefault();
        options.onEnter();
      }
    }}
  />`;

  if (!options.label) return html`<span class="fl-labelled ${options.className ?? ''}">${input}</span>`;
  return html`<label class="fl-labelled ${options.className ?? ''}" for=${options.id}>
    <span class="fl-label">${options.label}</span>
    ${input}
  </label>`;
}

export function select<T extends string>(
  value: T,
  options: { value: T; label: string }[],
  onChange: (value: T) => void,
  attrs: { id: string; label?: string },
) {
  return html`<label class="fl-labelled" for=${attrs.id}>
    ${attrs.label ? html`<span class="fl-label">${attrs.label}</span>` : nothing}
    <select id=${attrs.id} class="fl-select" @change=${(event: Event) => onChange((event.target as HTMLSelectElement).value as T)}>
      ${options.map((option) => html`<option value=${option.value} ?selected=${option.value === value}>${option.label}</option>`)}
    </select>
  </label>`;
}

export function closeDialog() {
  update((s) => (s.dialog = null));
}

/** A dialog as Potok draws one: a sheet from the bottom on a phone, a card in the middle on a wide screen. */
function dialog(title: string, body: TemplateResult, actions: TemplateResult, id: string, symbol: IconName | null) {
  return html`<div class="fl-backdrop" @click=${closeDialog}>
    <div
      class="fl-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="${id}-title"
      id=${id}
      @click=${(event: Event) => event.stopPropagation()}
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && closeDialog()}
    >
      <header class="fl-dialog-head">
        ${symbol ? html`<span class="fl-tile fl-tile-small" aria-hidden="true">${icon(symbol)}</span>` : nothing}
        <h2 id="${id}-title" class="fl-dialog-title">${title}</h2>
        <button type="button" class="fl-icon-button" aria-label=${ui.t('close')} @click=${closeDialog}>${icon('close')}</button>
      </header>
      ${body}
      <footer class="fl-dialog-actions">${actions}</footer>
    </div>
  </div>`;
}

export function confirmDialog() {
  const d = state.dialog;
  if (!d) return nothing;
  const t = ui.t;

  return dialog(
    d.title,
    html`<div class="fl-dialog-body"><p>${d.text}</p></div>`,
    html`${button(t('back'), closeDialog, { kind: 'text', id: 'confirm-no' })}
    ${button(d.label ?? t('yes'), () => {
      closeDialog();
      d.action();
    }, { kind: d.danger ? 'danger' : 'primary', id: 'confirm-yes' })}`,
    'confirm-dialog',
    d.danger ? 'warning' : 'info',
  );
}

export function notice(text: string | TemplateResult, kind: 'info' | 'warning' = 'info', id?: string) {
  return html`<div class="fl-notice fl-notice-${kind}" role="status" id=${id ?? nothing}>
    <span class="fl-notice-icon" aria-hidden="true">${icon(kind === 'warning' ? 'warning' : 'info', 'size-4')}</span><span>${text}</span>
  </div>`;
}

/** Roles as chips with checks; at least one stays chosen. */
export function rolePicker(id: string, chosen: string[], onChange: (keys: string[]) => void) {
  const roles = state.roles;
  if (!roles) return html`<p class="fl-muted fl-small">${ui.t('rolesLoading')}</p>`;

  return html`<div class="fl-chips" id=${id} role="group">
    ${roles.map((role) => {
      const on = chosen.includes(role.key);
      return html`<button
        type="button"
        class="fl-chip ${on ? 'fl-chip-on' : ''}"
        aria-pressed=${String(on)}
        data-role=${role.key}
        ?disabled=${on && chosen.length === 1}
        @click=${() => onChange(on ? chosen.filter((key) => key !== role.key) : [...chosen, role.key])}
      >
        ${on ? icon('check', 'size-4') : nothing}<span>${role.name}</span>
      </button>`;
    })}
  </div>`;
}

export function card(content: TemplateResult | (TemplateResult | typeof nothing)[], options: { id?: string; className?: string } = {}) {
  return html`<section class="fl-card ${options.className ?? ''}" id=${options.id ?? nothing}>${content}</section>`;
}

export function cardHead(title: string | TemplateResult, symbol: IconName, extra: TemplateResult | typeof nothing = nothing) {
  return html`<header class="fl-card-head">
    <span class="fl-tile fl-tile-small" aria-hidden="true">${icon(symbol)}</span>
    <h2 class="fl-card-title">${title}</h2>
    ${extra}
  </header>`;
}

/** How much of a whole is done, as a thin bar. */
export function progress(part: number, whole: number, label: string) {
  const share = whole > 0 ? Math.max(0, Math.min(1, part / whole)) : 0;
  return html`<span
    class="fl-progress"
    role="progressbar"
    aria-label=${label}
    aria-valuemin="0"
    aria-valuemax=${whole}
    aria-valuenow=${part}
    ><span class="fl-progress-bar" style="width: ${(share * 100).toFixed(1)}%"></span
  ></span>`;
}

/**
 * − amount + [= boxes] [Enter]: how many flyers were left at one address.
 * The field takes negative numbers too, which correct an earlier mistake.
 */
export function amountControl(streetId: string, numberId: string, boxes: number | null, idPrefix: string) {
  const t = ui.t;
  const text = state.amounts[numberId] ?? '';
  const n = parseAmount(text);
  const busy = state.busy[`drop:${numberId}`] === true;
  const id = `${idPrefix}-${numberId}`;

  return html`<div class="fl-amount ${n !== null && n < 0 ? 'fl-amount-negative' : ''}" role="group" aria-label=${t('amount')}>
    <div class="fl-stepper">
      <button type="button" class="fl-step" aria-label=${t('minus')} id="${id}-minus" ?disabled=${busy} @click=${() => stepAmount(numberId, -1)}>
        ${icon('minus', 'size-4')}
      </button>
      <input
        class="fl-step-value"
        id=${id}
        inputmode="numeric"
        autocomplete="off"
        placeholder="0"
        aria-label=${t('amount')}
        maxlength="6"
        ?disabled=${busy}
        .value=${live(text)}
        @focus=${(event: Event) => (event.target as HTMLInputElement).select()}
        @input=${(event: Event) => setAmount(numberId, (event.target as HTMLInputElement).value)}
        @keydown=${(event: KeyboardEvent) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void enterDrop(streetId, numberId);
          }
        }}
      />
      <button type="button" class="fl-step" aria-label=${t('plus')} id="${id}-plus" ?disabled=${busy} @click=${() => stepAmount(numberId, 1)}>
        ${icon('plus', 'size-4')}
      </button>
    </div>
    ${boxes !== null && boxes > 0
      ? html`<button
          type="button"
          class="fl-chip fl-chip-boxes"
          id="${id}-boxes"
          title=${t('fillBoxes')}
          ?disabled=${busy}
          @click=${() => setAmount(numberId, String(boxes))}
        >
          ${icon('inbox', 'size-4')}<span>${num(boxes)}</span>
        </button>`
      : nothing}
    ${button(t('enter'), () => void enterDrop(streetId, numberId), {
      kind: 'primary',
      small: true,
      id: `${id}-enter`,
      busy,
      disabled: n === null,
    })}
  </div>`;
}
