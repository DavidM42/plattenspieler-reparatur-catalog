# Thorens Parts List

A searchable index of the Thorens spare parts sold by
[plattenspieler-reparatur.de](https://plattenspieler-reparatur.de/thorens-ersatzteile/), sorted by turntable.
Every entry links straight to the matching spot on the source page, which is also where you order.

Unofficial and not affiliated with the shop. Texts, prices and images belong to plattenspieler-reparatur.de.

## Development

Requires Node 22.12+ or 24 (`nvm use`). Node 23 is not supported.

```sh
npm install
npm run dev
npm run dev:mock  # with sample data, no network needed
npm test
npm run check
npm run build     # reads the shop live and writes to build/
npm run preview   # view the built site locally
```

## How it works

1. `source.ts` loads the overview page, then all subpages with a single request to the WordPress API. New
   subpages in the "Thorens Ersatzteile" menu are picked up automatically.
2. `parse.ts` splits the running text into individual parts with price, item number, availability and images.
3. `models.ts` detects the turntables, including lists such as "TD104/ 105/ 110".
4. `tonearms.ts` assigns tonearm parts that name no turntable to the turntables that left the factory with that
   arm (TP20 → TD 180). The table is maintained by hand and only contains pairs backed by a source. Add new
   pairs there.
5. `index.ts` builds the catalog from all this. If a subpage is missing or too few parts are found, the build
   fails and the previously published site stays online.

All of these files are in `src/lib/server/catalog/`. Detection relies on heuristics because the source has no
structured product data. When in doubt, the source page is right.

## Languages

The site is available in German (`/`) and English (`/en/`), translated with
[Paraglide](https://paraglidejs.com). The language is part of the URL, so every
page is prerendered in both languages and no server or cookie is needed.

- UI texts are in `messages/de.json` and `messages/en.json`. A test checks that both files have the same keys and
  placeholders. Text in `[square brackets]` becomes a link.
- Names of categories, model versions and series are translated in `src/lib/names.ts`.
- `src/lib/synonyms.ts` maps English search terms to German ones ("belt" → "riemen").
- Part names and descriptions stay in German, exactly as the shop wrote them. The copied parts list is always in
  German too, because it is meant for the email to the shop.
- Internal links must go through `href()` from `src/lib/i18n.ts` to stay in the current language.

`src/lib/paraglide/` is generated. `npm run dev`, `build`, `test` and `check` take care of that.

## Wishlist

The wishlist ("Merkliste") only lives in the browser (`localStorage`), and nothing is ordered. Prices are updated
from the current catalog when the list is opened. The small order surcharge and shipping rules are constants in
`src/lib/order.ts` and have to be adjusted by hand when the shop changes them.

## Updates

`.github/workflows/pages.yml` rebuilds the site every night at 00:07 German time and publishes it to GitHub Pages.
It also runs on every push to `master` and manually via "Run workflow". If the shop is unreachable, the run fails and
the previous site stays online.

When something has changed in the shop, the workflow commits `daten/preise.csv`, so the Git history of that file
doubles as a price history. The commits also keep the repository active, because GitHub disables schedules in public
repositories after 60 days without activity. If nothing changes for 30 days, the workflow makes an empty commit.

### Setup

1. Create a public GitHub repository (Pages for private repositories requires a paid plan).
2. Before the first push, go to Settings → Pages and select "GitHub Actions" as the source.
3. Push to the `master` branch.
