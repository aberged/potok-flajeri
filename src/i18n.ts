// The app's words. Potok's page says its language on the frame's <html lang>
// ("sr", "sr-Cyrl" or "en"), and nothing else tells an app. Serbian is the
// reference, as in Potok, and Cyrillic comes from it. `{n}`, `{a}`, `{b}`,
// `{name}` and the like are filled in; plurals end in One, Few and Many.

import type { Lang } from './model/format';

const sr = {
  appName: 'Flajeri',
  loading: 'Učitavam adrese i unose…',
  failed: 'Aplikacija se nije učitala. Pokušaj ponovo.',
  retry: 'Pokušaj ponovo',
  outdated: 'Otvori stranicu ponovo da bi aplikacija radila.',
  previewFrame: 'U pregledu podešavanja aplikacija ne radi. Sačuvaj grupu i otvori opis.',
  membersOnly: 'Evidenciju flajera vide samo članovi grupe.',
  setupPending: 'Administrator grupe još nije podesio aplikaciju. Kad to uradi, ovde ćeš moći da upisuješ flajere.',
  setupHint: 'Izaberi ko šta sme i sačuvaj. Posle toga na ekranu Adrese upiši ulice i brojeve.',
  noAccess: 'Nemaš dozvolu ni da vidiš ni da upisuješ flajere. Javi se administratoru grupe.',
  close: 'Zatvori',
  cancel: 'Otkaži',
  save: 'Sačuvaj',
  back: 'Nazad',
  edit: 'Uredi',
  yes: 'Da',
  you: 'ti',
  empty: '—',

  navOverview: 'Flajeri',
  navAddresses: 'Adrese',
  settingsTitle: 'Podešavanja',

  total: 'Ukupno',
  flyersOne: '{n} flajer',
  flyersFew: '{n} flajera',
  flyersMany: '{n} flajera',
  numbersOne: '{n} broj',
  numbersFew: '{n} broja',
  numbersMany: '{n} brojeva',
  boxesOne: '{n} sandučić',
  boxesFew: '{n} sandučića',
  boxesMany: '{n} sandučića',
  entriesOne: '{n} unos',
  entriesFew: '{n} unosa',
  entriesMany: '{n} unosa',
  addressesOne: '{n} adresa',
  addressesFew: '{n} adrese',
  addressesMany: '{n} adresa',
  coveredOf: 'pokriveno {a} od {b}',
  boxesCovered: '{a} od {b} sandučića',
  ownOnly: 'Vidiš samo svoje unose, pa i zbirovi računaju samo njih.',
  readOnly: 'Možeš da gledaš zbirove, ali ne i da upisuješ flajere.',

  search: 'Traži',
  searchPlaceholder: 'Ulica ili broj, npr. Glavna 12',
  clearSearch: 'Obriši pretragu',
  noStreets: 'Još nema upisanih adresa.',
  noStreetsEdit: 'Dodaj ulice i brojeve na ekranu Adrese.',
  noStreetsWait: 'Kad neko upiše ulice i brojeve, pojaviće se ovde.',
  noResults: 'Ništa ne odgovara pretrazi.',
  moreResults: 'Prikazano je prvih {n}. Suzi pretragu.',
  noNumbers: 'Ulica još nema brojeve.',
  expand: 'Prikaži brojeve',
  collapse: 'Sakrij brojeve',
  amount: 'Broj flajera',
  enter: 'Upiši',
  minus: 'Manje',
  plus: 'Više',
  fillBoxes: 'Upiši koliko ima sandučića',
  entered: 'Upisano {n}: {address}',
  corrected: 'Ispravka {n}: {address}',
  amountInvalid: 'Upiši ceo broj od −9999 do 9999, bez nule. Negativan broj ispravlja grešku.',
  details: 'Detalji adrese',

  addressTotal: 'Ostavljeno',
  boxes: 'Sandučići',
  boxesUnknown: 'nije upisano',
  history: 'Istorija',
  myEntries: 'Tvoji unosi',
  noEntries: 'Još nema unosa.',
  noMyEntries: 'Još nisi ništa upisao na ovu adresu.',
  correction: 'ispravka',
  after: 'ukupno {n}',
  historyHidden: 'Ko je šta uneo vide samo ovlašćeni. Ovde su samo tvoji unosi, da možeš da ispraviš grešku.',
  archivedAddress: 'Ova adresa je arhivirana: ne nudi se za unos, a njeni flajeri ostaju u zbiru ulice.',
  addressNotFound: 'Te adrese više nema.',
  enterHere: 'Upiši flajere',

  addressesTitle: 'Ulice i brojevi',
  addressesHint: 'Brojeve dodaješ nabrajanjem i opsezima, na primer „1-25, 27a, 30-40“. Sandučiće upiši ako znaš koliko ih ima.',
  addressesReadOnly: 'Ulice i brojeve menjaju samo ovlašćeni.',
  newStreet: 'Nova ulica',
  streetName: 'Naziv ulice',
  streetNamePlaceholder: 'npr. Bulevar oslobođenja',
  addStreet: 'Dodaj ulicu',
  addNumbers: 'Dodaj brojeve',
  numbersPlaceholder: '1-25, 27a, 30-40',
  parity: 'Iz opsega',
  parityAll: 'svi brojevi',
  parityOdd: 'samo neparni',
  parityEven: 'samo parni',
  addedReport: 'Dodato {a}, vraćeno iz arhive {b}, već postoji {c}.',
  badNumbers: 'Ovo nisu kućni brojevi: {list}',
  label: 'Broj',
  boxesLabel: 'Sandučića',
  archive: 'Arhiviraj',
  restore: 'Vrati',
  archivedNumbers: 'Arhivirani brojevi',
  archivedStreets: 'Arhivirane ulice',
  archiveStreet: 'Arhiviraj ulicu',
  archiveStreetConfirm: 'Arhivirati ulicu {name}? Neće se nuditi za unos, a njeni flajeri ostaju u zbiru. Kasnije može da se vrati.',
  restoreStreet: 'Vrati ulicu',
  streetSaved: 'Ulica {name} je sačuvana.',
  streetArchived: 'Ulica {name} je arhivirana.',
  streetRestored: 'Ulica {name} je vraćena.',
  streetConflict: 'Neko je u međuvremenu izmenio ovu ulicu.',
  loadTheirs: 'Učitaj novu verziju',
  keepMine: 'Sačuvaj moju',
  unsaved: 'Nesačuvane izmene',
  streetNameMissing: 'Upiši naziv ulice.',
  duplicateStreet: 'Već postoji ulica sa tim nazivom.',
  numberLabelMissing: 'Svaki broj mora da ima oznaku, najviše 20 znakova.',
  duplicateNumber: 'Isti broj je upisan više puta.',
  tooManyNumbers: 'Ulica može da ima najviše 500 brojeva.',
  noStreetsYet: 'Još nema ulica. Dodaj prvu.',

  streetsOne: '{n} ulica',
  streetsFew: '{n} ulice',
  streetsMany: '{n} ulica',
  rowsOne: '{n} red',
  rowsFew: '{n} reda',
  rowsMany: '{n} redova',
  importTitle: 'Uvoz iz Excela ili CSV-a',
  importHint: 'Tabela sa kolonama Ulica, Broj i, po želji, Sandučići. Broj može da bude i opseg ili spisak, npr. „1-25, 27a“. Prazna ćelija ulice znači istu ulicu kao u redu iznad.',
  importAdditive: 'Uvoz samo dodaje: nove ulice i brojeve, sandučiće gde ih tabela ima, i vraća iz arhive ono što tabela navodi. Ništa ne briše i ne arhivira.',
  importChoose: 'Izaberi fajl',
  importReading: 'Čitam fajl…',
  importOldXls: 'Stari Excel format (.xls) ne može da se pročita. U Excelu ga sačuvaj kao .xlsx ili CSV.',
  importUnreadable: 'Fajl ne može da se pročita. Probaj .xlsx ili CSV.',
  importTooBig: 'Fajl je veći od 5 MB.',
  importEmpty: 'U fajlu nema popunjenih redova.',
  importSheet: 'List',
  importHeader: 'Prvi red su nazivi kolona',
  importColStreet: 'Ulica',
  importColNumber: 'Broj',
  importColBoxes: 'Sandučići',
  importNone: 'nema',
  importInStreet: 'na kraju naziva ulice (Glavna 12)',
  importColumn: 'kolona {name}',
  importRead: 'Pročitano {rows}: {streets}, {numbers}.',
  importChanges: 'Novih ulica: {a} · novih brojeva: {b} · vraćeno iz arhive: {c} · izmenjenih sandučića: {d}',
  importNothing: 'Sve iz tabele već postoji. Nema šta da se upiše.',
  importNewStreet: 'nova',
  importRestoredStreet: 'vraćena iz arhive',
  importAdded: 'novih brojeva: {n}',
  importRestored: 'vraćeno iz arhive: {n}',
  importBoxes: 'izmenjeni sandučići: {n}',
  importUnchanged: 'bez izmena',
  importTooMany: 'više od 500 brojeva, preskače se',
  importProblems: 'Šta nije pročitano',
  importRowNoStreet: 'Red {row}: nema naziva ulice.',
  importRowBadNumber: 'Red {row}: „{text}“ nije kućni broj.',
  importRowBadBoxes: 'Red {row}: „{text}“ nije broj sandučića, pa sandučići nisu upisani.',
  importMore: '… i još {n}',
  importRun: 'Uvezi {n}',
  importRunning: 'Upisujem {a} od {b}…',
  importDone: 'Uvoz je gotov: upisano je {n}.',
  importFailed: 'Nije upisano {n}: {error} Uvezi isti fajl ponovo, a već upisano se neće ponoviti.',
  importAgain: 'Drugi fajl',

  exportAddressesFile: 'adrese',
  exportFlyersFile: 'flajeri',
  exportAddressesTitle: 'Izvoz adresa',
  exportAddressesHint: 'Sve ulice i brojevi u tabeli koju možeš ponovo da uvezeš (Ulica, Broj, Sandučići). Arhivirane ulice i brojevi se ne izvoze.',
  exportFlyersHint: 'Po adresama: ulica, broj, sandučići i koliko je flajera ostavljeno. Excel ima i listove „Po ulicama“ i „Unosi“ (unosi samo za one koji vide istoriju).',
  exportCsv: 'Preuzmi CSV',
  exportXlsx: 'Preuzmi Excel',
  exportSheetAddresses: 'Adrese',
  exportSheetByAddress: 'Po adresama',
  exportSheetByStreet: 'Po ulicama',
  exportSheetEntries: 'Unosi',
  exportColStreet: 'Ulica',
  exportColNumber: 'Broj',
  exportColBoxes: 'Sandučići',
  exportColFlyers: 'Flajeri',
  exportColNumbers: 'Brojeva',
  exportColArchived: 'Arhivirano',
  exportColWhen: 'Kada',
  exportColWho: 'Ko',
  exportDone: 'Izvoz je gotov: {name}.',
  exportFailed: 'Izvoz nije uspeo. Pokušaj ponovo.',

  rolesTitle: 'Ko šta sme',
  permRead: 'Vidi zbirove',
  permReadHint: 'Koliko je flajera ostavljeno po adresi, ulici i ukupno.',
  permEnter: 'Upisuje flajere',
  permEnterHint: 'Ko nema i pravo da vidi zbirove, vidi samo svoje unose.',
  permAddresses: 'Upisuje ulice i brojeve',
  permAddressesHint: 'Dodaje ulice, brojeve i sandučiće i arhivira ih.',
  permHistory: 'Vidi istoriju',
  permHistoryHint: 'Ko je na adresi uneo koliko i kada. Ove uloge vide i zbirove.',
  rolesHint: 'Uloge i njihove članove podešavaš u Potok grupi. Urednici grupe uvek vide sve.',
  historyNote: 'Upis i čitanje proverava Potok. Istoriju krije aplikacija: ko vidi zbirove mogao bi kroz API da pročita i ko je šta uneo.',
  rolesLoading: 'Učitavam uloge…',
  unsavedSettings: 'Nesačuvane izmene',
  settingsSaved: 'Podešavanja su sačuvana.',
  settingsConflict: 'Neko je u međuvremenu promenio podešavanja. Učitana su nova; ponovi izmenu.',

  errorRate: 'Previše upisa za kratko vreme. Pokušaj ponovo za par sekundi.',
  errorForbidden: 'Nemaš dozvolu za to.',
  errorConflict: 'Neko je u međuvremenu promenio isto. Učitano je novo stanje.',
  errorOffline: 'Veza sa Potokom je prekinuta. Pokušaj ponovo.',
  errorClosed: 'Ovo više ne prima upise.',
  errorGeneric: 'Nije sačuvano. Pokušaj ponovo.',
};

type Key = keyof typeof sr;

const en: Record<Key, string> = {
  appName: 'Flyers',
  loading: 'Loading addresses and entries…',
  failed: 'The app did not load. Try again.',
  retry: 'Try again',
  outdated: 'Reload the page for the app to work.',
  previewFrame: 'The app does not run in the settings preview. Save the group and open its description.',
  membersOnly: 'Only members of the group see the flyer records.',
  setupPending: 'The group admin has not set the app up yet. Once they do, you can enter flyers here.',
  setupHint: 'Choose who may do what and save. Then add the streets and numbers on the Addresses screen.',
  noAccess: 'You may neither see nor enter flyers. Ask the group admin.',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  back: 'Back',
  edit: 'Edit',
  yes: 'Yes',
  you: 'you',
  empty: '—',

  navOverview: 'Flyers',
  navAddresses: 'Addresses',
  settingsTitle: 'Settings',

  total: 'Total',
  flyersOne: '{n} flyer',
  flyersFew: '{n} flyers',
  flyersMany: '{n} flyers',
  numbersOne: '{n} number',
  numbersFew: '{n} numbers',
  numbersMany: '{n} numbers',
  boxesOne: '{n} letterbox',
  boxesFew: '{n} letterboxes',
  boxesMany: '{n} letterboxes',
  entriesOne: '{n} entry',
  entriesFew: '{n} entries',
  entriesMany: '{n} entries',
  addressesOne: '{n} address',
  addressesFew: '{n} addresses',
  addressesMany: '{n} addresses',
  coveredOf: '{a} of {b} covered',
  boxesCovered: '{a} of {b} letterboxes',
  ownOnly: 'You see only your own entries, so the counts add up only those.',
  readOnly: 'You can see the counts, but not enter flyers.',

  search: 'Search',
  searchPlaceholder: 'Street or number, e.g. Main 12',
  clearSearch: 'Clear search',
  noStreets: 'No addresses yet.',
  noStreetsEdit: 'Add streets and numbers on the Addresses screen.',
  noStreetsWait: 'Once someone adds streets and numbers, they show here.',
  noResults: 'Nothing matches the search.',
  moreResults: 'Showing the first {n}. Narrow the search.',
  noNumbers: 'The street has no numbers yet.',
  expand: 'Show numbers',
  collapse: 'Hide numbers',
  amount: 'Flyers',
  enter: 'Enter',
  minus: 'Fewer',
  plus: 'More',
  fillBoxes: 'Enter the number of letterboxes',
  entered: 'Entered {n}: {address}',
  corrected: 'Correction {n}: {address}',
  amountInvalid: 'Enter a whole number from −9999 to 9999, not zero. A negative number corrects a mistake.',
  details: 'Address details',

  addressTotal: 'Left',
  boxes: 'Letterboxes',
  boxesUnknown: 'not entered',
  history: 'History',
  myEntries: 'Your entries',
  noEntries: 'No entries yet.',
  noMyEntries: 'You have not entered anything at this address yet.',
  correction: 'correction',
  after: 'total {n}',
  historyHidden: 'Only those allowed see who entered what. Here are just your own entries, so you can correct a mistake.',
  archivedAddress: 'This address is archived: it is not offered for entry, and its flyers stay in the street count.',
  addressNotFound: 'That address is gone.',
  enterHere: 'Enter flyers',

  addressesTitle: 'Streets and numbers',
  addressesHint: 'Add numbers as a list with ranges, e.g. "1-25, 27a, 30-40". Enter the letterboxes if you know how many there are.',
  addressesReadOnly: 'Only those allowed change streets and numbers.',
  newStreet: 'New street',
  streetName: 'Street name',
  streetNamePlaceholder: 'e.g. Liberation Boulevard',
  addStreet: 'Add street',
  addNumbers: 'Add numbers',
  numbersPlaceholder: '1-25, 27a, 30-40',
  parity: 'From ranges',
  parityAll: 'all numbers',
  parityOdd: 'odd only',
  parityEven: 'even only',
  addedReport: 'Added {a}, restored from the archive {b}, already there {c}.',
  badNumbers: 'These are not house numbers: {list}',
  label: 'Number',
  boxesLabel: 'Letterboxes',
  archive: 'Archive',
  restore: 'Restore',
  archivedNumbers: 'Archived numbers',
  archivedStreets: 'Archived streets',
  archiveStreet: 'Archive street',
  archiveStreetConfirm: 'Archive {name}? It is not offered for entry any more, and its flyers stay in the counts. It can be restored later.',
  restoreStreet: 'Restore street',
  streetSaved: '{name} is saved.',
  streetArchived: '{name} is archived.',
  streetRestored: '{name} is restored.',
  streetConflict: 'Someone changed this street meanwhile.',
  loadTheirs: 'Load the new version',
  keepMine: 'Save mine',
  unsaved: 'Unsaved changes',
  streetNameMissing: 'Enter the street name.',
  duplicateStreet: 'A street with that name exists already.',
  numberLabelMissing: 'Every number needs a label of at most 20 characters.',
  duplicateNumber: 'The same number is there more than once.',
  tooManyNumbers: 'A street can have at most 500 numbers.',
  noStreetsYet: 'No streets yet. Add the first one.',

  streetsOne: '{n} street',
  streetsFew: '{n} streets',
  streetsMany: '{n} streets',
  rowsOne: '{n} row',
  rowsFew: '{n} rows',
  rowsMany: '{n} rows',
  importTitle: 'Import from Excel or CSV',
  importHint: 'A table with the columns Street, Number and, if you have them, Letterboxes. A number may be a range or a list, e.g. "1-25, 27a". An empty street cell means the street of the row above.',
  importAdditive: 'An import only adds: new streets and numbers, letterboxes where the table has them, and it restores what the table names from the archive. It deletes and archives nothing.',
  importChoose: 'Choose a file',
  importReading: 'Reading the file…',
  importOldXls: 'The old Excel format (.xls) cannot be read. Save it as .xlsx or CSV in Excel.',
  importUnreadable: 'The file cannot be read. Try .xlsx or CSV.',
  importTooBig: 'The file is larger than 5 MB.',
  importEmpty: 'The file has no filled rows.',
  importSheet: 'Sheet',
  importHeader: 'The first row names the columns',
  importColStreet: 'Street',
  importColNumber: 'Number',
  importColBoxes: 'Letterboxes',
  importNone: 'none',
  importInStreet: 'at the end of the street name (Main 12)',
  importColumn: 'column {name}',
  importRead: 'Read {rows}: {streets}, {numbers}.',
  importChanges: 'New streets: {a} · new numbers: {b} · restored from the archive: {c} · letterboxes changed: {d}',
  importNothing: 'Everything in the table is there already. Nothing to write.',
  importNewStreet: 'new',
  importRestoredStreet: 'restored from the archive',
  importAdded: 'new numbers: {n}',
  importRestored: 'restored: {n}',
  importBoxes: 'letterboxes changed: {n}',
  importUnchanged: 'no changes',
  importTooMany: 'more than 500 numbers, skipped',
  importProblems: 'What was not read',
  importRowNoStreet: 'Row {row}: no street name.',
  importRowBadNumber: 'Row {row}: "{text}" is not a house number.',
  importRowBadBoxes: 'Row {row}: "{text}" is not a number of letterboxes, so none were entered.',
  importMore: '… and {n} more',
  importRun: 'Import {n}',
  importRunning: 'Writing {a} of {b}…',
  importDone: 'Import done: {n} written.',
  importFailed: '{n} not written: {error} Import the same file again; what is written already is not repeated.',
  importAgain: 'Another file',

  exportAddressesFile: 'addresses',
  exportFlyersFile: 'flyers',
  exportAddressesTitle: 'Export addresses',
  exportAddressesHint: 'All streets and numbers in a table you can import again (Street, Number, Letterboxes). Archived streets and numbers are not exported.',
  exportFlyersHint: 'Per address: street, number, letterboxes and how many flyers were left. Excel also has the By street and Entries sheets (entries only for those who see the history).',
  exportCsv: 'Download CSV',
  exportXlsx: 'Download Excel',
  exportSheetAddresses: 'Addresses',
  exportSheetByAddress: 'By address',
  exportSheetByStreet: 'By street',
  exportSheetEntries: 'Entries',
  exportColStreet: 'Street',
  exportColNumber: 'Number',
  exportColBoxes: 'Letterboxes',
  exportColFlyers: 'Flyers',
  exportColNumbers: 'Numbers',
  exportColArchived: 'Archived',
  exportColWhen: 'When',
  exportColWho: 'Who',
  exportDone: 'Export done: {name}.',
  exportFailed: 'Export failed. Try again.',

  rolesTitle: 'Who may do what',
  permRead: 'Sees the counts',
  permReadHint: 'How many flyers were left per address, per street and in all.',
  permEnter: 'Enters flyers',
  permEnterHint: 'Without the right to see the counts, they see only their own entries.',
  permAddresses: 'Enters streets and numbers',
  permAddressesHint: 'Adds streets, numbers and letterboxes, and archives them.',
  permHistory: 'Sees the history',
  permHistoryHint: 'Who entered how many at an address, and when. These roles see the counts too.',
  rolesHint: 'Roles and their members are set in the Potok group. Group editors always see everything.',
  historyNote: 'Potok checks reading and writing. The app hides the history: whoever sees the counts could read who entered what through the API.',
  rolesLoading: 'Loading roles…',
  unsavedSettings: 'Unsaved changes',
  settingsSaved: 'Settings saved.',
  settingsConflict: 'Someone changed the settings meanwhile. The new ones are loaded; make your change again.',

  errorRate: 'Too many entries in a short time. Try again in a few seconds.',
  errorForbidden: 'You are not allowed to do that.',
  errorConflict: 'Someone changed the same thing meanwhile. The new state is loaded.',
  errorOffline: 'The connection to Potok is lost. Try again.',
  errorClosed: 'This no longer takes entries.',
  errorGeneric: 'Not saved. Try again.',
};

const LETTERS: Record<string, string> = {
  a: 'а', b: 'б', c: 'ц', č: 'ч', ć: 'ћ', d: 'д', đ: 'ђ', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и',
  j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', š: 'ш', t: 'т', u: 'у',
  v: 'в', z: 'з', ž: 'ж',
};

const PAIRS: Record<string, string> = { lj: 'љ', nj: 'њ', dž: 'џ' };

// Words the Latin text keeps as they are: placeholders, names, the API and file formats.
const KEPT = /(\{[a-z]+\}|Potok|API|Excel|CSV|xlsx|xls)/g;

/** Serbian Latin as Cyrillic: the app's own words, never what people typed. */
export function toCyrillic(text: string): string {
  return text
    .split(KEPT)
    .map((part, index) =>
      index % 2 === 1
        ? part.startsWith('Potok')
          ? 'Поток'
          : part
        : part.replace(/lj|nj|dž|[a-zčćđšž]/giu, (latin) => {
            const lower = latin.toLowerCase();
            const cyrillic = PAIRS[lower] ?? LETTERS[lower] ?? latin;

            return latin[0] === latin[0].toUpperCase() && latin[0] !== latin[0].toLowerCase()
              ? cyrillic.toUpperCase()
              : cyrillic;
          }),
    )
    .join('');
}

export function language(tag: string): Lang {
  if (tag === 'en') return 'en';
  return tag === 'sr-Cyrl' ? 'sr-Cyrl' : 'sr';
}

export type Values = Record<string, string | number>;

const fill = (text: string, values?: Values) =>
  values ? text.replace(/\{([a-z]+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole)) : text;

/** Serbian chooses among three forms by the last digits. */
function pluralForm(n: number, lang: Lang): 'One' | 'Few' | 'Many' {
  if (lang === 'en') return Math.abs(n) === 1 ? 'One' : 'Many';

  const tens = Math.abs(n) % 100;
  const ones = Math.abs(n) % 10;
  if (ones === 1 && tens !== 11) return 'One';
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return 'Few';
  return 'Many';
}

export type PluralKey = 'flyers' | 'numbers' | 'boxes' | 'entries' | 'addresses' | 'streets' | 'rows';

export function translator(tag: string) {
  const lang = language(tag);
  const word = (key: Key): string => (lang === 'en' ? en[key] : lang === 'sr-Cyrl' ? toCyrillic(sr[key]) : sr[key]);

  const t = (key: Key, values?: Values): string => fill(word(key), values);
  /** `values.n` may carry `n` already formatted. */
  t.plural = (key: PluralKey, n: number, values?: Values): string =>
    fill(word(`${key}${pluralForm(n, lang)}` as Key), { n, ...values });
  t.lang = lang;

  return t;
}

export type Translate = ReturnType<typeof translator>;

export const keys = { sr: Object.keys(sr), en: Object.keys(en) };
