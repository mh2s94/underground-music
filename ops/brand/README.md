# The metal and the photographs

Every picture of the look "Liquid Metal" that belongs to the site is computed by the two scripts in this folder. There
are no stock pictures and no design file to look for. Neither script runs on the server.

| File | What it makes |
| --- | --- |
| `make.py` | `assets/metal/*.webp` (still pictures of the nine shapes, for browsers without WebGL and for the pages without scripts), the site icons, `assets/favicon.svg`, `assets/og.png` and `metal-u-1024.webp` for other uses. It draws with `assets/metal.js` itself, so the pictures always match the site |
| `photos.py` | the sixteen photographs in `assets/photos/`, shown with stories and songs that have no picture of their own |

```bash
pip install playwright opencv-python-headless numpy
python ops/brand/make.py                 # or: make.py stills, make.py icons, make.py share

pip install bpy                          # Blender as a Python module, some 300 MB
python ops/brand/photos.py guitar /tmp/guitar.png 1200 675 140     # 240 135 4 for a quick look
```

The photographs are kept at 1200 × 675, WebP, under 110 KB each (`node tests/metal.test.mjs` checks this and the list of
names in `assets/site.js`). They are rendered in colour; the site shows them in black and white on cards and in
colour in a story.

After a change:

- **Shape or light of the metal** (`assets/metal.js`, `TURN` in `assets/stage.js`): run `make.py` again, raise `REV` in
  `assets/stage.js` and the `?v=` of the still pictures in `privacy.html`, `terms.html` and `functions/unsubscribe.js`.
- **Icons or share picture**: raise `?v=metal-1` everywhere (`index.html`, `admin.html`, `privacy.html`, `terms.html`,
  `manifest.webmanifest`, `functions/unsubscribe.js`, `functions/a/[slug].js`, `functions/band/[slug].js`,
  `functions/rss.xml.js`), because browsers and messengers keep the old ones for days.

Icons in the page: [Phosphor](https://phosphoricons.com) 2 (MIT), copied as symbols to the top of `index.html`.
Typefaces: Archivo and Geist, SIL Open Font License, licences in `assets/fonts/`.
