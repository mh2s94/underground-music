# The building, as 3D scenes

Every picture of the look "Five Floors Down" is computed by the scripts in this folder. There are no photographs, no
stock pictures and no design file to look for.

| File | What it makes | Used by |
| --- | --- | --- |
| `fonts.py` | the stencil of the site as a font for drawing on walls | the scripts below |
| `textures.py` | concrete, painted walls and floors, pillars; also `concrete.webp`, `steel.webp`, `tread.webp` | the scenes, the stylesheets |
| `room.py` | one floor seen from the lift, for phones and laptops, lamps on and off | `assets/floors/<floor>[-wide][-dim].webp`, `assets/og.png` |
| `button.py` | a round button of the lift, off, lit or pressed | `assets/floors/panel.webp`, the site icons |
| `icons.json` | the icons of the site as paths on a 24 × 24 grid | `index.html` (symbols), `button.py` |
| `export.py` | the files in `assets/`, in the right size and format | |
| `make.sh` | all of it, in order | |

`screw-a.svg`, `screw-b.svg` and `pick.svg` in `assets/floors/` were written by hand.

The camera is set so that the word and the arrow fit into the hall of the page (see "Lamps" in
[docs/DESIGN.md](../../docs/DESIGN.md)). Whoever moves it has to look at the page afterwards, on a phone and on a laptop.

To change a word on a wall, edit `LANTAI` in `textures.py`; to change what stands on a floor, edit the part "what stands
on each floor" in `room.py`. For a quick look: `python3 textures.py && python3 room.py news /tmp/look.png 400 440 8`
(about ten seconds a picture).

After a change of a photograph, raise `REV` in `assets/lift.js` and the `?v=` of `office.webp` in `privacy.html`,
`terms.html` and `functions/unsubscribe.js`. After a change of an icon or the share picture, raise `?v=floors-1`
everywhere (`index.html`, `admin.html`, `privacy.html`, `terms.html`, `manifest.webmanifest`,
`functions/unsubscribe.js`, `functions/a/[slug].js`, `functions/band/[slug].js`, `functions/rss.xml.js`), because
browsers and messengers keep the old ones for days.

Blender (the `bpy` module) is only needed here, never on the server. Typefaces: Stick No Bills and Overpass, SIL Open
Font License, see `assets/fonts/`.
