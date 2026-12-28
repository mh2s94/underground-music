# Design: The Bill

The look of UNDERGROUND since the redesign of 2026-12-28. This file says what the design is, where each part
lives, and which rules keep it whole. Status labels are defined in [PROJECT-STATUS.md](PROJECT-STATUS.md#status-labels).

## The idea

A concert poster is called a *bill*. In extreme music it is black lettering nobody can read, printed in one or two
inks on coloured paper. That is the whole site: **every day is one poster**. The bands of the day's stories are its
line-up, the biggest story is the headliner, and the next day hangs under it.

It is meant to look nothing like a modern website. So there are no cards, boxes, grids, shadows, gradients, rounded
corners, dark mode, hero with two buttons, icons in circles, blur, or things that fade up while scrolling.

| Modern habit | Here |
| --- | --- |
| Cards in a grid | One axis down the middle; size and lettering say what matters |
| Neutral background with one accent | Seven coloured papers, one per weekday, two inks each |
| Lines, boxes and shadows separate things | Paper separates things: posters end in torn claws |
| Sans-serif interface type | Grenze and Grenze Gotisch, a blackletter that can be read |
| Photos in frames | Photos cut into the lines of an engraving, in one ink |
| Menu at the top, burger on phones | One strip at the bottom of every screen, its thorny rope is the seek bar |
| Spinner | The logo grows its thorns while the site really loads |
| Everything easy at once | The visitor decides how hard the logos are to read, from 0 to 11 |

## Files

| Part | File |
| --- | --- |
| Paper, inks, type, every page | `assets/bill.css` (tokens at the top) |
| The lettering engine | `assets/thorns.js` (no network, no storage, no dependencies) |
| Everything drawn or moving: logos, photos, claws, rope, opening, page change | `assets/stage.js` |
| Data, accounts, player, routing, page markup | `assets/bill.js` |
| Admin panel | `assets/admin.css` on top of `bill.css` |
| Opening sequence | `assets/vendor/theatre-core.js` (Theatre.js core 0.7.2, Apache-2.0), loaded late; the site works without it |
| Fonts | `assets/fonts/` (SIL Open Font License, served from the site itself) |
| Icons, share picture | drawn by the same engine: [`ops/brand/`](../ops/brand/README.md) |

`index.html`, `privacy.html`, `terms.html`, `admin.html` and the unsubscribe page all use the same files.

## Paper and ink

Each weekday has a paper (`--d0` … `--d6`, Sunday first), a first ink (`--s0` … `--s6`), a second ink and a second ink
for solid posters. `[data-day="0…6"]` picks them. The page takes today's colours; a story, and every poster in the
list, takes the colours of **its own** date.

| Day | Paper | First ink | Contrast |
| --- | --- | --- | --- |
| Sunday | `#86B7AE` | `#0B1A20` | 7.9 |
| Monday | `#E7A08E` | `#1E0A12` | 8.9 |
| Tuesday | `#BFD0DC` | `#0E1630` | 11.3 |
| Wednesday | `#EA8C52` | `#1C0A07` | 7.6 |
| Thursday | `#143C34` | `#CFE6CF` | 9.2 |
| Friday | `#CDBD45` | `#1A1206` | 9.7 |
| Saturday | `#5A0F1E` | `#F2C4B0` | 8.7 |

The second ink has at least 4.5 on its paper. Use only the variables `--paper`, `--ink` and `--ink2` in rules;
never write a colour into a component. `.solid` prints a poster the other way round (ink edge to edge).
The Theme Manager can replace the paper of the day for pages without a date: see [THEMES.md](THEMES.md).

## Lettering

`assets/thorns.js` holds a skeleton for every letter. `Thorns.make(name, options)` builds a logo, `Thorns.paths(logo, g)`
draws it at the growth *g*: 0 is a plain word, 1 is a logo nobody can read. The same name always grows the same logo.
`data-kind` picks one of six species from the genre: black, death, thrash, core, doom, heavy.

- **The logos are drawn by our engine from the letters of the name. They are not the bands' own logos**, and no page
  may claim otherwise. A band's real mark is never copied or imitated.
- Every logo keeps its name as real text for screen readers and search engines (`<span class="name">`), and the name
  is what shows without JavaScript or for scripts the engine has no letters for (Japanese, for example).
- "How hard should the logos be to read?" is saved in `localStorage` as `ug_level` (0–11, starts at 6; at 1 when the
  device asks for more contrast). Holding a logo, or pointing at it, bends its thorns back until the name can be read.
- Words that stand on thorns carry `data-t="<same text>"`: `::before` prints them once more with a rim of paper, the way
  a printer traps ink.

## Motion

| Moment | What happens | Time |
| --- | --- | --- |
| First visit | the logo grows with the real progress of loading, then splits in two spiked halves | ends when the stories are there; a tap or key skips it |
| Page change | two halves of the next paper run into each other | 240 ms |
| A logo comes into view | it grows once | about 1 s |
| A song plays | thorns of that band pulse, the rope of the strip burns down | while playing |
| Pressing | `scale(.94–.97)` | 140 ms |

With `prefers-reduced-motion` nothing travels: the site opens at once and pages change without the halves.
Only `transform` and `opacity` are animated; logos and photos are canvases that are let go when they are far away.
`assets/stage.js` watches the pace: on a phone that stays under 25 frames a second, logos are printed at once instead of
growing (`Stage.slow`).

## Rules

1. One axis. Text is centred; only running text, forms and the admin panel read from the left.
2. Nothing gets a box, shadow, gradient or radius. If something needs separating, use paper, space or a barbed line.
3. Two inks per paper. No third colour, not for errors either: say it in words.
4. Type never goes below 16 px, and running text stays under about 65 characters per line.
5. Anything to tap is at least 44 px high.
6. What the keyboard reaches must stay clear of the strip (`scroll-padding` in `bill.css`).
7. New text is English, in whole sentences, without exclamation marks.
8. After changing a CSS or JS file, raise its `?v=` in the pages that load it.

## Checks

- `node tests/thorns.test.mjs`: every letter can be drawn, growth 0 is plain, the same name gives the same logo, the
  outline stays inside its limits.
- `node .github/scripts/themes-check.mjs <url>`: opening (its logo is never cut off), posters, every page, names of controls, keyboard, Back,
  readability control and Theme Manager colours, on a desktop, a phone and a phone with less motion.
- Look at all seven papers before a release: the paper follows the visitor's clock, so set the date of the test browser.
