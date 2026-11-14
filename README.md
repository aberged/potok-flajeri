# potok flajeri

Evidencija podeljenih flajera: Potok aplikacija u kojoj se vode ulice, kućni brojevi i sandučići, upisuje koliko je flajera ostavljeno na kojoj adresi i uživo prate zbirovi po adresi, ulici i ukupno. Napravljena je po šablonu [potok-vite](https://github.com/aberged/potok-vite/tree/align-alt-descriptions) (grana `align-alt-descriptions`, jer jedino ona ima kolekcije sa pravilima): Vite, TypeScript, Tailwind, daisyUI sa prefiksom `d-` i lit-html, po uzoru na [potok-mleko](https://github.com/aberged/potok-mleko).

## Ko šta radi

Urednik grupe (`edit_group`, admin) u podešavanjima bira koje Potok uloge imaju koju dozvolu. Uloge i njihove članove podešava u samoj Potok grupi.

| Dozvola | Šta | Podrazumevano |
|---|---|---|
| vidi zbirove | koliko je flajera ostavljeno po adresi, ulici i ukupno | svi članovi |
| upisuje flajere | upisuje broj ostavljenih flajera, i negativan, za ispravku | svi članovi |
| upisuje ulice i brojeve | dodaje ulice, brojeve (i opsege, npr. „1-25 neparni“) i sandučiće, arhivira ih | admin |
| vidi istoriju | ko je na adresi uneo koliko i kada | admin |

- Urednici grupe uvek vide sve.
- Ko upisuje flajere, a nema pravo da vidi zbirove, vidi samo svoje unose, i zbirovi računaju samo njih.
- Svako uvek vidi svoje unose na adresi, da bi mogao sam da ispravi grešku.

## Podaci

Sve je u data vrednostima aplikacije, u kolekcijama sa pravilima, i u config-u:

| Gde | Šta | Pravilo |
|---|---|---|
| config | `{v: 1, roles: {read, enter, addresses, history}, rules}` | menjaju samo urednici, sa `revision` |
| `addresses` | cela ulica: `{id, name, archived, numbers: [{id, label, boxes, archived}]}`; važi najnovija vrednost po `id` ulice | piše uloga za adrese, čitaju svi |
| `drops` | jedan unos: `{a: id broja, s: id ulice, n: ceo broj ≠ 0, \|n\| ≤ 9999}` | piše uloga za unos, čitaju uloge za zbirove i za istoriju |
| `history` | ništa: pravilo bez vrednosti, da bi Potok kroz `caps.history.read` rekao da li gledalac ima ulogu za istoriju | `read`: uloge za istoriju, zatvoreno za upis |

Pravila prave podešavanja (`rulesFor` u [src/model/config.ts](src/model/config.ts)), pa Potok proverava svaki upis i čitanje.

- **Ulica se čuva cela.** API ne menja tuđe vrednosti, pa svako čuvanje ulice upisuje novi snimak, a važi najnoviji. Zato i stotinu brojeva iz jednog opsega staje u jedan upis. Ako je neko u međuvremenu sačuvao istu ulicu, aplikacija to kaže i nudi da se učita nova verzija ili sačuva svoja.
- **Ništa se ne briše.** Ulica ili broj se arhivira: ne nudi se za unos, a flajeri ostaju u zbiru ulice i ukupnom zbiru. Može da se vrati.
- **Ispravka je novi unos.** Vrednosti se ne menjaju, pa se greška ispravlja negativnim brojem, a istorija čuva oba unosa.
- **Zbirovi se računaju u aplikaciji** iz svih unosa koje gledalac sme da čita. Pri učitavanju stižu po 100, nekoliko strana odjednom, a posle toga svaki novi unos stiže uživo (`onValues`) i odmah menja zbir adrese, ulice i ukupni. Red adrese na kojoj je neko drugi upisao flajere kratko zasvetli.

Šta Potok ne može da drži, pa drži aplikacija:

- **Istorija.** Ko vidi zbirove mora da čita i same unose, a uz svaki unos Potok šalje i autora. Aplikacija istoriju prikazuje samo ulogama za istoriju, ali član sa pravom da vidi zbirove mogao bi kroz API da pročita i ko je šta uneo. To piše i u podešavanjima.

Kada urednik prvi put otvori aplikaciju, ona odmah sačuva podrazumevani config (sa pravilima) i otvori podešavanja, a posle čuvanja ekran Adrese. Dok toga nema, ostali članovi vide da administrator još nije podesio aplikaciju.

## Brzi start

```sh
npm install
npm run dev      # lokalno, na portu 5180, uz dev mock potok API-ja
npm test
npm run build    # tsc + vite build → dist/potok-build.html
```

`dist/potok-build.html` se lepi u grupu kao aplikacija: u izmeni grupe, opis u HTML-u sa uključenim „Koristi API“.

U dev režimu gledaoca bira `?viewer=`:

- bez parametra (`editor`) je admin i sme sve;
- `?viewer=reader` ima ulogu „pregled“, koja u seed-u vidi zbirove i istoriju;
- `?viewer=member` ima ulogu „ispitanik“, koja u seed-u upisuje flajere i vidi zbirove;
- `?viewer=outsider` i `?viewer=guest` nisu članovi.

Ostali parametri:

- `?live=1` upisuje nasumičan unos na svake 3 sekunde, da se vidi osvežavanje uživo.
- `?seed=empty` počinje bez config-a.
- `?lang=en` ili `?lang=sr-Cyrl` bira drugi jezik.

Seed u [src/dev-tools.ts](src/dev-tools.ts) pravi četiri ulice sa brojevima i sandučićima, jednu arhiviranu ulicu i unose više komšija, među njima jednu ispravku. Za novi početak: `localStorage.clear()`.

## Jezici

Stranica Potoka upisuje jezik u `<html lang>` okvira: `sr`, `sr-Cyrl` ili `en`. Reči su u [src/i18n.ts](src/i18n.ts). Srpski je referenca, a ćirilica se računa iz njega i važi samo za reči aplikacije, nikad za ono što su ljudi upisali (nazivi ulica). Pretraga ne gleda na velika slova i kvačice, i ćirilicu čita kao latinicu: „djure 4“ i „ђуре 4“ nalaze „Đure Jakšića 4“.

## Struktura

| Fajl | Šta je |
|---|---|
| [index.html](index.html) | koren aplikacije i opis za karticu linka, koji mora da bude u `<body>` |
| [src/main.ts](src/main.ts) | ulaz |
| [src/model/](src/model/) | čiste funkcije: podešavanja i pravila, ulice i brojevi (sortiranje, opsezi), unosi, zbirovi, pretraga, formati |
| [src/model/model.test.ts](src/model/model.test.ts) | vitest testovi |
| [src/store/](src/store/) | stanje, čitanje i žive izmene (`data.ts`), upisi (`actions.ts`) |
| [src/views/](src/views/) | lit-html prikaz: pregled i unos, adresa sa istorijom, uređivanje ulica, podešavanja |
| [src/views/icons.ts](src/views/icons.ts) | Heroicons, piše ga [scripts/icons.mjs](scripts/icons.mjs) (`npm run icons`) iz paketa `heroicons` |
| [src/dev-tools.ts](src/dev-tools.ts), [src/dev-theme.css](src/dev-theme.css) | samo za dev |
| [src/potok.ts](src/potok.ts), [src/potok-dev.ts](src/potok-dev.ts), [vite.config.ts](vite.config.ts) | iz šablona, bez izmena |

## Licenca

MIT, vidi [LICENSE](LICENSE). Ikonice su iz Heroicons-a (MIT), vidi [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
