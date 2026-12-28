# Brand files

Everything that carries the name is drawn by the site's own lettering engine (`assets/thorns.js`) or, for the
emblem, by the short path in `build.mjs`. There is no design file to look for.

| File | What it is | Used by |
| --- | --- | --- |
| `assets/favicon.svg` | The emblem: a U with horns, ink on Friday's paper | browser tabs |
| `assets/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | The emblem with roots in the second ink | home screens, `manifest.webmanifest` |
| `assets/icon-maskable-512.png` | The same, inside the safe circle | Android launchers that cut icons to a shape |
| `assets/og.png` | The share picture, 1200 × 630 | link previews without a cover of their own |

To make them again after a change to the engine:

```bash
node ops/brand/build.mjs                       # writes assets/favicon.svg and ops/brand/out/*.svg
npm i --no-save playwright && npx playwright install chromium
node ops/brand/render.mjs                      # writes the PNG files in assets/
```

After a change, raise `?v=` on the icon and `og.png` addresses (`index.html`, `admin.html`, `privacy.html`,
`terms.html`, `manifest.webmanifest`, `functions/unsubscribe.js`, `functions/a/[slug].js`,
`functions/band/[slug].js`, `functions/rss.xml.js`), because browsers and messengers keep the old ones for days.

The typeface in the share picture is Grenze (SIL Open Font License, see `assets/fonts/OFL-Grenze.txt`).
