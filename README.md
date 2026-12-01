# Craft Gifts

Every Gift listed in Craft's Square lives here: one big repository, one directory per Gift.
The Craft app does not bundle these works — it downloads the catalog and installs works from
this repository over HTTPS.

## Layout

```
catalog.json               every listed work: id, icon, tone, category, author,
                           localized name/description, releases
works/<id>/workspace/src/  the Gift's sources (see CONTRACT.md)
dist/catalog.json          catalog as served to the app   (generated, committed)
dist/<id>.json             { files, js, css } install bundle (generated, committed)
craft-sdk.d.ts             the @craft/sdk storage API available to every Gift
scripts/                   bundler; projectCore.mjs mirrors the host's compile core
```

## Add a Gift

1. Create `works/<id>/workspace/src/` following `CONTRACT.md` (entry `main.tsx`, styles, i18n,
   `@craft/sdk` storage only, no other packages, no network).
2. Add the work to `catalog.json`: a unique `id` matching the directory, a lucide icon name,
   tone, category, author (you), localized `name`/`description`, and a first release.
3. `npm ci && npm run check` — type-checks every work, rebuilds `dist/`, and fails if the
   committed bundles are stale.
4. Commit sources, catalog and the rebuilt `dist/` together and open a pull request.
   CI runs the same check; a PR that changes sources without rebuilding `dist/` fails.

The app reads `dist/catalog.json` and `dist/<id>.json` from this repository's `main` branch
(jsDelivr first, raw.githubusercontent.com as fallback). Once a PR lands, the work appears in
the Square — no Craft app release needed.

## Update a Gift

Edit the sources, bump `releases` in `catalog.json` (newest first, localized note), run
`npm run check`, commit everything. Users install or update from the Square.
