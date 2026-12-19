// Exporting tables as files: streets and numbers, the flyers left per address
// and street, and the entries for those who see the history. The file is made
// in the browser and offered as a download; nothing is written to Potok.

import type { Translate } from '../i18n';
import { addressRows, entryRows, exportFileName, flyerRows, streetRows } from '../model/export';
import { toCsv, writeXlsx, type Cell, type SheetOut } from '../model/sheet';
import { findAddress } from './data';
import { canEditAddresses, canRead, canSeeHistory, state, toast } from './state';

export type ExportFormat = 'csv' | 'xlsx';

let t: Translate;

export function setExportTranslator(translate: Translate) {
  t = translate;
}

const streets = () => Object.values(state.streets).map((value) => value.street);

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function csvFile(name: string, rows: Cell[][]) {
  // The byte order mark lets Excel read the Serbian letters as UTF-8.
  download(name, new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
}

function xlsxFile(name: string, sheets: SheetOut[]) {
  const bytes = writeXlsx(sheets);
  download(name, new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

function report(action: () => string) {
  try {
    const name = action();
    toast(t('exportDone', { name }));
  } catch {
    toast(t('exportFailed'), 'error');
  }
}

/** Streets and numbers as a file the import reads again. Only those who keep the addresses. */
export function exportAddresses(format: ExportFormat) {
  if (!canEditAddresses() || !state.streetsLoaded) return;
  report(() => {
    const rows: Cell[][] = [[t('exportColStreet'), t('exportColNumber'), t('exportColBoxes')], ...addressRows(streets())];
    const name = exportFileName(t('exportAddressesFile'), format, state.groupName);
    if (format === 'csv') csvFile(name, rows);
    else xlsxFile(name, [{ name: t('exportSheetAddresses'), rows }]);
    return name;
  });
}

/**
 * The flyers left: CSV or Excel per address, and Excel with the street totals
 * and, for those who see the history, the entries too.
 */
export function exportFlyers(format: ExportFormat) {
  if (!canRead() || !state.streetsLoaded || !state.dropsLoaded) return;
  report(() => {
    const words = { archived: t('yes') };
    const all = streets();
    const byAddress: Cell[][] = [
      [t('exportColStreet'), t('exportColNumber'), t('exportColBoxes'), t('exportColFlyers'), t('exportColArchived')],
      ...flyerRows(all, state.totals, words),
    ];
    const name = exportFileName(t('exportFlyersFile'), format, state.groupName);

    if (format === 'csv') {
      csvFile(name, byAddress);
      return name;
    }

    const sheets: SheetOut[] = [
      { name: t('exportSheetByAddress'), rows: byAddress },
      {
        name: t('exportSheetByStreet'),
        rows: [
          [t('exportColStreet'), t('exportColNumbers'), t('exportColBoxes'), t('exportColFlyers'), t('exportColArchived')],
          ...streetRows(all, state.totals, words),
        ],
      },
    ];
    if (canSeeHistory()) {
      sheets.push({
        name: t('exportSheetEntries'),
        rows: [
          [t('exportColStreet'), t('exportColNumber'), t('exportColFlyers'), t('exportColWhen'), t('exportColWho')],
          ...entryRows(state.drops, (id) => {
            const found = findAddress(id);
            return found ? { street: found.street.street.name, number: found.number.label } : null;
          }),
        ],
      });
    }
    xlsxFile(name, sheets);
    return name;
  });
}
