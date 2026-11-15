// The import card on the Addresses screen: choose a CSV or .xlsx, check which
// column is the street, the number and the letterboxes, see what would
// change, and import.

import { html, nothing } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import type { RowProblem } from '../model/import';
import type { SheetError } from '../model/sheet';
import { closeImport, importPreview, openImportFile, runImport, setImportMapping, setImportSheet } from '../store/import';
import { state } from '../store/state';
import { errorText } from '../store/actions';
import { button, card, cardHead, iconButton, notice, num, progress, ui } from './common';
import { icon } from './icons';

const ACCEPT = '.csv,.txt,.tsv,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const SHOWN_STREETS = 12;
const SHOWN_PROBLEMS = 8;

const ERRORS: Record<SheetError, 'importOldXls' | 'importUnreadable' | 'importEmpty' | 'importTooBig'> = {
  oldXls: 'importOldXls',
  unreadable: 'importUnreadable',
  empty: 'importEmpty',
  tooBig: 'importTooBig',
};

/** A file button: a label over a hidden input, so it looks like the app's buttons. */
function fileButton(label: string, kind: 'soft' | 'text') {
  return html`<label class="fl-button fl-button-${kind} fl-file-button" id="import-choose">
    ${icon('plus', 'size-4')}<span>${label}</span>
    <input
      type="file"
      accept=${ACCEPT}
      class="fl-file-input"
      id="import-file"
      @change=${(event: Event) => {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = '';
        if (file) void openImportFile(file);
      }}
    />
  </label>`;
}

/** "A", "B", …, "AA": how a spreadsheet names its columns. */
function letters(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function columnOptions(rows: string[][], header: boolean) {
  const t = ui.t;
  const width = Math.min(50, Math.max(1, ...rows.slice(0, 50).map((row) => row.length)));
  const first = rows.find((row) => row.some((c) => c.trim() !== '')) ?? [];
  return Array.from({ length: width }, (_, i) => {
    const name = header && first[i]?.trim() ? `${letters(i)} · ${first[i].trim().slice(0, 30)}` : letters(i);
    return { value: String(i), label: t('importColumn', { name }) };
  });
}

function columnSelect(id: string, label: string, value: number | null, options: { value: string; label: string }[], onChange: (value: number | null) => void, extra: { value: string; label: string }[] = []) {
  const current = value === null ? (extra[0]?.value ?? '') : String(value);
  return html`<label class="fl-labelled" for=${id}>
    <span class="fl-label">${label}</span>
    <select id=${id} class="fl-select" @change=${(event: Event) => {
      const v = (event.target as HTMLSelectElement).value;
      onChange(/^\d+$/.test(v) ? Number(v) : null);
    }}>
      ${[...extra, ...options].map((o) => html`<option value=${o.value} ?selected=${o.value === current}>${o.label}</option>`)}
    </select>
  </label>`;
}

function problemText(problem: RowProblem): string {
  const t = ui.t;
  const values = { row: problem.row, text: problem.text };
  if (problem.kind === 'noStreet') return t('importRowNoStreet', values);
  if (problem.kind === 'badNumber') return t('importRowBadNumber', values);
  return t('importRowBadBoxes', values);
}

function preview() {
  const t = ui.t;
  const importer = state.importer!;
  const sheet = importer.sheets[importer.sheet];
  const result = importPreview();
  if (!sheet || !result) return nothing;
  const { read, plan } = result;
  const mapping = importer.mapping;
  const options = columnOptions(sheet.rows, mapping.header);
  const numbers = read.streets.reduce((sum, s) => sum + s.numbers.length, 0);
  const running = importer.running;

  const streetLine = (item: (typeof plan.items)[number]) => {
    const m = item.merge;
    const parts: string[] = [];
    if (m.tooMany) parts.push(t('importTooMany'));
    else {
      if (m.created) parts.push(t('importNewStreet'));
      if (m.restoredStreet) parts.push(t('importRestoredStreet'));
      if (m.created) parts.push(t.plural('numbers', m.added, { n: num(m.added) }));
      else if (m.added > 0) parts.push(t('importAdded', { n: num(m.added) }));
      if (m.restored > 0) parts.push(t('importRestored', { n: num(m.restored) }));
      if (m.boxes > 0) parts.push(t('importBoxes', { n: num(m.boxes) }));
      if (!m.changed) parts.push(t('importUnchanged'));
    }
    const kind = m.tooMany ? 'fl-import-bad' : m.created ? 'fl-import-new' : m.changed ? 'fl-import-changed' : 'fl-import-same';
    return html`<li class="fl-import-street ${kind}">
      <span class="fl-import-name">${item.imported.name}</span>
      <span class="fl-import-what">${parts.join(' · ')}</span>
    </li>`;
  };

  return html`
    <div class="fl-import-file">
      <span class="fl-import-file-name">${icon('list', 'size-4')}${importer.fileName}</span>
      ${iconButton('close', t('close'), closeImport, { id: 'import-close', disabled: running })}
    </div>

    <div class="fl-import-mapping">
      ${importer.sheets.length > 1
        ? html`<label class="fl-labelled" for="import-sheet">
            <span class="fl-label">${t('importSheet')}</span>
            <select id="import-sheet" class="fl-select" ?disabled=${running} @change=${(event: Event) => setImportSheet(Number((event.target as HTMLSelectElement).value))}>
              ${importer.sheets.map((s, i) => html`<option value=${i} ?selected=${i === importer.sheet}>${s.name}</option>`)}
            </select>
          </label>`
        : nothing}
      ${columnSelect('import-street', t('importColStreet'), mapping.street, options, (v) => v !== null && setImportMapping((m) => (m.street = v)))}
      ${columnSelect('import-number', t('importColNumber'), mapping.number, options, (v) => setImportMapping((m) => (m.number = v)), [
        { value: 'street', label: t('importInStreet') },
      ])}
      ${columnSelect('import-boxes', t('importColBoxes'), mapping.boxes, options, (v) => setImportMapping((m) => (m.boxes = v)), [
        { value: 'none', label: t('importNone') },
      ])}
    </div>
    <label class="fl-check">
      <input
        type="checkbox"
        id="import-header"
        .checked=${live(mapping.header)}
        ?disabled=${running}
        @change=${(event: Event) => setImportMapping((m) => (m.header = (event.target as HTMLInputElement).checked))}
      />
      <span>${t('importHeader')}</span>
    </label>

    <p class="fl-small" id="import-read">
      ${t('importRead', {
        rows: t.plural('rows', read.rows, { n: num(read.rows) }),
        streets: t.plural('streets', read.streets.length, { n: num(read.streets.length) }),
        numbers: t.plural('numbers', numbers, { n: num(numbers) }),
      })}
    </p>
    ${plan.writes > 0
      ? html`<p class="fl-small fl-import-changes" id="import-changes">
          ${t('importChanges', { a: num(plan.newStreets), b: num(plan.added), c: num(plan.restored), d: num(plan.boxes) })}
        </p>`
      : read.streets.length > 0
        ? notice(t('importNothing'), 'info', 'import-nothing')
        : nothing}

    ${plan.items.length > 0
      ? html`<ul class="fl-import-streets" id="import-streets">
          ${plan.items.slice(0, SHOWN_STREETS).map(streetLine)}
          ${plan.items.length > SHOWN_STREETS ? html`<li class="fl-hint">${t('importMore', { n: num(plan.items.length - SHOWN_STREETS) })}</li>` : nothing}
        </ul>`
      : nothing}

    ${read.problems.length > 0
      ? html`<details class="fl-archived" id="import-problems">
          <summary>${t('importProblems')} <span class="fl-count">${read.problems.length}</span></summary>
          <ul class="fl-import-problems">
            ${read.problems.slice(0, SHOWN_PROBLEMS).map((p) => html`<li>${problemText(p)}</li>`)}
            ${read.problems.length > SHOWN_PROBLEMS ? html`<li class="fl-hint">${t('importMore', { n: num(read.problems.length - SHOWN_PROBLEMS) })}</li>` : nothing}
          </ul>
        </details>`
      : nothing}

    ${running
      ? html`<div class="fl-import-progress" id="import-progress">
          <span class="fl-small">${t('importRunning', { a: num(importer.progress.done), b: t.plural('streets', importer.progress.total, { n: num(importer.progress.total) }) })}</span>
          ${progress(importer.progress.done, importer.progress.total, t('importRunning', { a: importer.progress.done, b: importer.progress.total }))}
        </div>`
      : nothing}
    ${importer.result
      ? html`<div class="fl-import-result" id="import-result">
          ${importer.result.written > 0 || importer.result.failed === 0
            ? notice(t('importDone', { n: t.plural('streets', importer.result.written, { n: num(importer.result.written) }) }), 'info')
            : nothing}
          ${importer.result.failed > 0
            ? notice(
                t('importFailed', {
                  n: t.plural('streets', importer.result.failed, { n: num(importer.result.failed) }),
                  error: importer.result.lastError ? errorText(importer.result.lastError) : '',
                }),
                'warning',
              )
            : nothing}
        </div>`
      : nothing}

    <div class="fl-actions">
      ${fileButton(t('importAgain'), 'text')}
      <span class="fl-grow"></span>
      ${button(t('importRun', { n: t.plural('streets', plan.writes, { n: num(plan.writes) }) }), () => void runImport(), {
        kind: 'primary',
        icon: 'check',
        id: 'import-run',
        busy: running,
        disabled: plan.writes === 0,
      })}
    </div>`;
}

export function importCard() {
  const t = ui.t;
  const importer = state.importer;

  let body;
  if (!importer) {
    body = html`<p class="fl-hint">${t('importHint')}</p>
      <div>${fileButton(t('importChoose'), 'soft')}</div>`;
  } else if (importer.reading) {
    body = html`<p class="fl-muted fl-small" role="status">${t('importReading')}</p>`;
  } else if (importer.error) {
    body = html`${notice(t(ERRORS[importer.error]), 'warning', 'import-error')}
      <div class="fl-actions">
        ${button(t('cancel'), closeImport, { kind: 'text', id: 'import-cancel' })}
        <span class="fl-grow"></span>
        ${fileButton(t('importAgain'), 'soft')}
      </div>`;
  } else {
    body = preview();
  }

  return card(
    html`${cardHead(t('importTitle'), 'list')} ${body}
      ${importer && !importer.reading && !importer.error ? html`<p class="fl-hint">${t('importAdditive')}</p>` : nothing}`,
    { id: 'import', className: importer ? 'fl-draft' : '' },
  );
}
