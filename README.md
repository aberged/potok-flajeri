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

## Uvoz ulica i brojeva

Na ekranu Adrese, ko sme da upisuje ulice i brojeve može da ih uveze iz tabele: CSV (i onaj koji Excel sačuva sa `;` i u kodnoj strani Windows-1250) ili Excel `.xlsx`. Stari `.xls` se ne čita i aplikacija kaže da se sačuva kao `.xlsx` ili CSV.

- **Kolone.** Aplikacija sama pogađa kolone po nazivima u prvom redu (Ulica, Broj, Sandučići), a bez njih po onome što ćelije sadrže. Sve može da se promeni pre uvoza, kao i list radne sveske.
- **Broj.** Može biti i opseg ili spisak („1-25, 27a“). Može biti i na kraju naziva ulice, u istoj koloni („Glavna 12a“).
- **Prazna ćelija ulice** znači istu ulicu kao u redu iznad.
- **Pregled pre uvoza.** Pre upisa se vidi šta će se promeniti po ulici i koji redovi nisu pročitani.
- **Uvoz samo dodaje.** Dodaje nove ulice i brojeve, upisuje sandučiće tamo gde ih tabela ima i vraća iz arhive ono što tabela navodi. Ništa ne briše i ne arhivira.
- **Prepoznavanje postojećih.** Ulica se prepoznaje po nazivu bez obzira na velika slova, kvačice i pismo („djure jaksica“ je „Đure Jakšića“), a broj po oznaci.
- **Upis.** Upisuje se ulica po ulica, svaka spojena sa ulicom kakva je u trenutku upisa. Kad Potok javi da je bilo previše upisa za kratko vreme, aplikacija sačeka pa pokuša ponovo. Isti fajl može da se uveze ponovo: što je već upisano neće se ponoviti.

**Primer:** [primeri/mz-dunav-novi-sad.xlsx](primeri/mz-dunav-novi-sad.xlsx) ima 14 ulica i 201 kućni broj mesne zajednice „Dunav“ u Novom Sadu. To su sve adrese iz OpenStreetMap-a unutar granice MZ (OSM relacija [13798662](https://www.openstreetmap.org/relation/13798662), granica iz otvorenih podataka katastra, šifra MZ 803103), preuzete 15. 11. 2026. OSM ne mora da ima svaku adresu, a sandučići su prazni. Podaci: © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).

Excel se čita i piše bez biblioteke: `.xlsx` je zip sa XML fajlovima, pregledač ga raspakuje (`DecompressionStream`), a [src/model/sheet.ts](src/model/sheet.ts) čita samo ono što tabela treba. Izvoz piše minimalan `.xlsx` (zip bez kompresije i XML listove) i CSV.

## Izvoz adresa i flajera

- **Adrese.** Na ekranu Adrese, ispod uvoza, ko sme da upisuje ulice i brojeve ima karticu „Izvoz adresa“ sa dugmadima za CSV i Excel (`.xlsx`). Izvoze se aktivne ulice i brojevi, kolone su `Ulica`, `Broj`, `Sandučići` — jedan red po broju, a ulica bez brojeva dobija jedan red sa praznim brojem. Iste kolone uvoz prepoznaje, pa izvezeni fajl može ponovo da se uveze; arhivirane ulice i brojevi se ne izvoze, da ih uvoz ne bi vraćao iz arhive.
- **Podeljeni flajeri.** Na ekranu Flajeri, ko vidi zbirove, ispod zbira ima „Izvoz podeljenih flajera“ (CSV ili Excel). CSV ima red po adresi: `Ulica`, `Broj`, `Sandučići`, `Flajeri`, `Arhivirano` — sve adrese u upotrebi (i sa nulom) i arhivirane samo ako imaju flajere. Excel ima još listove „Po ulicama“ (brojeva, sandučići, ukupno flajera) i „Unosi“ (ulica, broj, koliko, kada i ko); „Unosi“ se dodaju samo onima koji vide istoriju. Ko vidi samo svoje unose nema izvoz flajera.
- **Fajlovi.** CSV je sa `;` i UTF-8 BOM-om, da ga srpski Excel otvori sa kvačicama; `.xlsx` se pravi bez biblioteke, kao zip sa XML fajlovima. Imena su, na primer, `adrese-2026-12-19.csv` i `flajeri-2026-12-19.xlsx`, sa imenom grupe kad ga ima.

Kada urednik prvi put otvori aplikaciju, ona odmah sačuva podrazumevani config (sa pravilima) i otvori podešavanja, a posle čuvanja ekran Adrese. Dok toga nema, ostali članovi vide da administrator još nije podesio aplikaciju.

## Adresa ekrana

Ekran na kom je aplikacija stoji u adresi strane, u parametru `?page=`, koji Potok drži i vraća aplikaciji (`linkPage`, `getLinkedPage`, `onLinkedPageChange`):

| Ekran | `?page=` |
|---|---|
| Flajeri (pregled) | nema parametra, ili samo pretraga i otvorene ulice (ispod) |
| Adresa | `/address/<id broja>` |
| Ulice i brojevi | `/addresses` |
| Podešavanja | `/settings` |
| Pregled: otvorene ulice | `/street/<id ulice>`, ponavlja se: `/street/bulevar/street/djure` |
| Pregled: pretraga | `/search/<šta je ukucano>`, na kraju: `/street/bulevar/search/djure%204` |

- **Link na adresu.** Kopiran link otvara aplikaciju baš na onom ekranu koji je bio otvoren; npr. `?page=/address/bulevar-1` vodi pravo na Bulevar oslobođenja 1, a `?page=/search/djure%204` na pretragu „djure 4“.
- **Pretraga i otvorene ulice.** Kucanje u pretragu i otvaranje ili zatvaranje ulice menjaju adresu u mestu, bez novog koraka istorije. Kad link ili Nazad dovedu pregled sa otvorenim ulicama, prva od njih se skroluje u vidno polje (ispod zaglavlja). Strana koju Potok prima ima najviše 1024 znaka, pa se tekst pretrage u adresi seče na 100 znaka (toliko prima i polje pretrage), a od otvorenih ulica u adresi je onoliko koliko staje.
- **Nazad i Napred.** Prelazak na drugi ekran je novi korak istorije, pa Nazad (i povlačenje prstom na telefonu) vraća na ekran pre, a stranica se ne napušta. Pretraga i otvorene ulice pripadaju pregledu: kad se pređe na adresu i vrati nazad, ostaju kakve su bile u koraku na koji se Nazad vratio. Strelica Nazad u aplikaciji i „Otkaži“ u podešavanjima menjaju adresu u mestu, pa Nazad u pregledaču ide dalje.
- **Prava.** Ekran koji gledalac ne sme da otvori (Podešavanja za neurednika, Ulice i brojevi za onoga ko ne menja adrese) i putanja koju aplikacija ne poznaje (i nepotpuna, npr. `/street/` ili `/search/a/b`) vode na pregled bez pretrage i otvorenih ulica. Nepoznata adresa prikazuje „Te adrese više nema“ sa dugmetom Nazad.
- **Stariji Potok.** Ako stranica nema `linkPage`, aplikacija radi kao pre: bez adrese i bez koraka u istoriji.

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
- `?page=/address/bulevar-1`, `?page=/addresses`, `?page=/settings`, `?page=/street/bulevar` ili `?page=/search/djure%204` otvara aplikaciju na tom ekranu, ulici ili pretrazi (isti parametar koji Potok drži u adresi strane).

Seed u [src/dev-tools.ts](src/dev-tools.ts) pravi četiri ulice sa brojevima i sandučićima, jednu arhiviranu ulicu i unose više komšija, među njima jednu ispravku. Za novi početak: `localStorage.clear()`.

## Jezici

Stranica Potoka upisuje jezik u `<html lang>` okvira: `sr`, `sr-Cyrl` ili `en`. Reči su u [src/i18n.ts](src/i18n.ts). Srpski je referenca, a ćirilica se računa iz njega i važi samo za reči aplikacije, nikad za ono što su ljudi upisali (nazivi ulica). Pretraga ne gleda na velika slova i kvačice, i ćirilicu čita kao latinicu: „djure 4“ i „ђуре 4“ nalaze „Đure Jakšića 4“.

## Struktura

| Fajl | Šta je |
|---|---|
| [index.html](index.html) | koren aplikacije i opis za karticu linka, koji mora da bude u `<body>` |
| [src/main.ts](src/main.ts) | ulaz |
| [src/model/](src/model/) | čiste funkcije: podešavanja i pravila, ulice i brojevi (sortiranje, opsezi), unosi, zbirovi, pretraga, formati, čitanje i pisanje CSV-a i `.xlsx`-a, uvoz i izvoz, ekran u adresi strane (`route.ts`) |
| [src/model/model.test.ts](src/model/model.test.ts), [src/model/import.test.ts](src/model/import.test.ts), [src/model/export.test.ts](src/model/export.test.ts), [src/model/route.test.ts](src/model/route.test.ts) | vitest testovi |
| [src/store/](src/store/) | stanje, čitanje i žive izmene (`data.ts`), upisi (`actions.ts`), uvoz (`import.ts`), izvoz (`export.ts`), praćenje adrese ekrana (`route.ts`) |
| [src/views/](src/views/) | lit-html prikaz: pregled i unos, adresa sa istorijom, uređivanje ulica, izvoz, podešavanja |
| [src/views/icons.ts](src/views/icons.ts) | Heroicons, piše ga [scripts/icons.mjs](scripts/icons.mjs) (`npm run icons`) iz paketa `heroicons` |
| [src/dev-tools.ts](src/dev-tools.ts), [src/dev-theme.css](src/dev-theme.css) | samo za dev |
| [src/potok.ts](src/potok.ts), [src/potok-dev.ts](src/potok-dev.ts), [vite.config.ts](vite.config.ts) | iz šablona, bez izmena |

## Logo

[logo/flajeri-logo.svg](logo/flajeri-logo.svg) je znak aplikacije: flajer koji ulazi u prorez poštanskog sandučeta. [logo/flajeri-avatar-512.png](logo/flajeri-avatar-512.png) i [logo/flajeri-avatar-1024.png](logo/flajeri-avatar-1024.png) su za avatar grupe u Potoku. Podloga je preko celog kvadrata, pa se dobro vidi i kad Potok iseče sliku u krug.

## Licenca

MIT, vidi [LICENSE](LICENSE). Ikonice su iz Heroicons-a (MIT), vidi [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
