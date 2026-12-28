# Design: Five Floors Down

The look of UNDERGROUND since the redesign of 2026-12-29. This file says what the design is, where each part lives,
and which rules keep it whole. Status labels are defined in [PROJECT-STATUS.md](PROJECT-STATUS.md#status-labels).

It replaces "The Bill" (2026-12-28, branch `redesign/the-bill`, never merged): the owner tried that one on his phone
and could not tell where to press. This one is built around that remark.

## The idea

UNDERGROUND is taken at its word: the magazine is a building under the street. Every section is a floor, you travel by
lift, and the lift panel with its five buttons is always there. The walls are painted like a car park, the texts hang
on enamel signs, the controls are steel, and one sentence decides everything else:

> **What can be pressed is a key: it stands out, it has a colour, and it carries its name. What lies flat is never a
> button.**

| Floor | Section | Paint | What stands there |
| --- | --- | --- | --- |
| B1 | News, every story, search, one story | red `#C8371A` | bundles of newspapers |
| B2 | Bands, one band | green `#0D6E49` | amplifiers |
| B3 | Basement Radio | blue `#1B4AA9` | loudspeakers |
| B4 | Charts | yellow `#F0B213` | oil drums, stacked like bars |
| B5 | Office: about, account, saved stories, legal pages | black `#242321` | filing cabinets, a desk with a lamp |

It is meant to look nothing like a modern website, so there is no neutral page with one accent, no flat rounded
rectangle that may or may not be a button, no icon without a word in the navigation, no menu hidden behind three lines
at the top, nothing that fades up while scrolling, no blur and no glass.

## Files

| Part | File |
| --- | --- |
| Paint, enamel, keys, every page | `assets/floors.css` (tokens at the top) |
| The building: lamps, the ride, the opening, the light switch | `assets/lift.js` |
| Data, accounts, player, routing, page markup | `assets/floors.js` |
| Admin panel, the "control room" | `assets/admin.css` (stands alone, `floors.css` is not loaded there) |
| Photographs of the floors, concrete, steel, the five buttons | `assets/floors/`, made by [`ops/brand/`](../ops/brand/README.md) |
| Icons | one `<svg>` with symbols at the top of `index.html`, used as `<use href="#i-name">` |
| Opening sequence | `assets/vendor/theatre-core.js` (Theatre.js core 0.7.2, Apache-2.0), loaded late; the gate opens without it too |
| Fonts | `assets/fonts/` (SIL Open Font License, served from the site itself) |

`index.html`, `privacy.html`, `terms.html` and the unsubscribe page use the same stylesheet and the same panel.

## Keys

| Class | What it is | Where |
| --- | --- | --- |
| `.lb` | round button of the lift, lit when you are on that floor | the panel |
| `.key` | cap in a steel frame; `.ivory` and `.black` for the second choice, `.mini`, `.big`, `.sq`, `.wide` for size | everywhere |
| `.row` | long ivory plate with a painted arrow, for lists | songs, doors, results, the directory |
| `.open` | the key of a sign: the whole sign answers a press, and this key is the one that goes down | stories |
| `.link` | a word inside a sentence, always underlined | running text only |

- A pressed key moves down 1.5 px within 90 ms. A chosen key (`aria-pressed`, `aria-selected`) stays down and is lit.
- A colour never stands for a meaning on its own: the word is always there.
- Keys are at least 44 px in both directions, most are 50 to 78.
- One big action per sign. Saving, sharing and the rest are ivory and smaller.
- Keys take the paint of the floor they belong to (`data-floor` on the nearest parent): a green key leads to bands.

`node tests/floors.test.mjs` reads the markup and fails when something can be pressed that is not one of these, or has
no name.

## Always in reach

- **Phone:** the panel is a steel strip at the bottom: News, Bands, Radio, Charts, Menu. Nothing may lie over it: sheets
  end above it (`z-index` 20 is the highest on the page, except messages).
- **Laptop, from 1000 px:** the same panel stands at the left and also carries search, sign in and "Send a demo".
- **Menu** opens the directory: every place of the site as a row, sorted by floor, and the light switch.
- Search and sign in are at the top of every page. A story starts with a Back key and ends with one.
- The plate under the photograph always says the floor and what you are looking at.

## Lamps

Every floor has two photographs: lamps off (small, comes first) and lamps on. When the second one has arrived the lamps
flicker on, so a slow connection looks like a garage at night. **Turn the lights off** in the directory keeps them off
and turns the signs dark; the choice is kept in `localStorage` as `ug_lights`. The lamps flash at most twice.

The photographs are composed for the hall they hang in, so that the whole word and the arrow are always in view and the
first story still begins on the first screen. For phones the ceiling is at the top (all that a page deeper in the floor
shows, `data-size="low"`), and the part below it is 65 % as high as the screen is wide. The wide one, from 680 px,
shows its middle band: 30 % of its width on a laptop, a little more on a tablet.

## Type

"Stick No Bills" (stencil) is what is painted on a wall or a door: floors, days, names, page titles. "Overpass", made
after road signs, is everything that has to be read. Headlines of stories are always Overpass: easy first.
Running text is 20 px on a phone, nothing is smaller than 13 px, and only labels are under 15.

## Motion

| Moment | What happens | Time |
| --- | --- | --- |
| First visit | the shaft passes behind the gate while the site really loads (metres on the display), the first floor comes up, the gate folds away, the lamps go on | about 1.8 s after the stories are there; a press skips it |
| Next visit in the same tab | only the gate opens | 0.4 s |
| Another floor | the page leaves, a slab with the number of the floor passes, the new page comes; down to deeper floors, up to higher ones | 210 + 280 ms |
| Another page on the same floor | the same, sideways | 170 + 210 ms |
| Back and forward of the browser | nothing, the page is simply there, at the same spot | 0 |
| A lift button | a tick of 9 ms on phones that can | |
| A song plays | lamps on the machine and in the song's row | while playing |

Only `transform` and `opacity` move. With `prefers-reduced-motion` there is no gate, no ride and no flicker.

## Rules

1. If it can be pressed, it is a key with a name. If it is flat, it cannot be pressed.
2. One colour per floor. Use `--c`, `--k` and their relatives; never write a colour into a component.
3. Words on a wall or a key have at least 4.5:1, words on a sign 7:1, with the lamps on and off.
4. New places get a row in the directory. The panel keeps five buttons.
5. A story has one big key.
6. What the keyboard reaches must stay clear of the panel (`scroll-padding`).
7. New text is English, in whole sentences, without exclamation marks. Numbers are written as figures.
8. After changing a CSS or JS file, raise its `?v=` in the pages that load it; after changing a photograph, raise `REV`
   in `assets/lift.js` and the `?v=` in the legal pages.

## Checks

- `node tests/floors.test.mjs`, `themes.test.mjs`, `branding.test.mjs`: keys, colours, files.
- `node .github/scripts/themes-check.mjs <url>`: opening, lamps, every page, size and name of every key, the five
  buttons, the directory, keyboard, Back, light switch and Theme Manager colours, on a desktop, a phone and a phone with
  less motion.
