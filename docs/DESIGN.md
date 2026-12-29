# Design: Liquid Metal

The look of UNDERGROUND since the redesign of 2026-12-29. This file says what the design is, where each part lives,
and which rules keep it whole. Status labels are defined in [PROJECT-STATUS.md](PROJECT-STATUS.md#status-labels).

It replaces two drafts that were never merged: "The Bill" (branch `redesign/the-bill`; on his phone the owner could not
tell where to press) and "Five Floors Down" (branch `redesign/five-floors`; he found it ugly). For this one he tried
two prototypes on his phone first and chose this direction.

## The idea

The page is black, the words are white, the photographs are black and white, and there is **one object**: a piece of
liquid chrome. It stands on every page and takes the shape of the place you are in. Everything around it is quiet, so
two things are always clear: where you are, and what you can press.

| Page | Shape | Size |
| --- | --- | --- |
| News, About | the letter U | full |
| Bands | a guitar pick | full |
| Radio | a loudspeaker: rings that move with the song | full |
| Charts | three bars | full |
| Menu | three lines | full |
| Search and every story | a magnifying glass | low |
| One band | the pick | low |
| Account | a person | low |
| Page not found | a cross | low |
| A story | a drop that rolls along the reading bar | read |

- **full**: large, above a giant word (on a laptop at the right, where it stays while you scroll).
- **low**: small, beside the title, for pages where you came to do something.
- **read**: 28 px. The drop shows how much of the story you have read.

A finger turns the metal, a swipe through the five titles turns it by half a turn, and it ripples when something
important is pressed.

## Files

| Part | File |
| --- | --- |
| Drawing the metal (WebGL, one fragment shader, no library) | `assets/metal.js` |
| Where it stands and how it moves, the drop in the dock, the opening, the turn from page to page, the rising titles | `assets/stage.js` |
| Colours, type, buttons, every page | `assets/site.css` (tokens at the top) |
| Data, accounts, player, routing, page markup | `assets/site.js` |
| Admin panel | `assets/admin.css` (stands alone, `site.css` is not loaded there) |
| Still pictures of the nine shapes | `assets/metal/` |
| Photographs for stories and songs without a picture | `assets/photos/` |
| Icons | one `<svg>` with symbols at the top of `index.html`, used as `<use href="#i-name">` (Phosphor, MIT) |
| Fonts | `assets/fonts/` (Archivo and Geist, SIL Open Font License, served from the site itself) |
| How the pictures are made | [`ops/brand/`](../ops/brand/README.md) |

`index.html`, `privacy.html`, `terms.html` and the unsubscribe page share the stylesheet and the dock.
`stage.js` knows nothing about stories, songs or accounts, and `site.js` nothing about drawing.

## Colour

| Token | Value | Used for |
| --- | --- | --- |
| `--bg` | `#000000` | the page |
| `--ink` | `#ffffff` | words |
| `--accent`, `--on` | `#ffffff`, `#000000` | the main button and what is chosen, with the words on it |
| `--s1` `--s2` `--s3` | 9, 12 and 15 % ink | buttons, panels, round arrows |
| `--line`, `--hair` | 19 and 14 % ink | rings around buttons, lines between rows |
| `--soft` `--dim` `--faint` | 86, 70 and 56 % ink | running text, notes, the quietest notes |

The first three can be changed in the Theme Manager; every grey is mixed from them with `color-mix`, so the page always
stays one family. The metal takes the tint of `--accent`. Red and green appear only in messages and forms.

Gradients are metal: scores, bars, the reading line, the chosen button of the dock. Apart from that, only the five titles
and the lower edge of a photograph fade.

## Type

**Archivo**, narrow and bold (`.caps`), is for titles, band names and numbers. **Geist** is everything that has to be
read. The name at the top is Archivo at its widest. Running text is 18 px on a phone, buttons are 15 or 17, and only
labels in the dock and a few small notes are under 14. The size of the five titles is measured, so that the title and its
button always fit between the metal and the dock (`Stage.fit`).

## What can be pressed

| Class | What it looks like | Where |
| --- | --- | --- |
| `.btn.main` | white pill, black words | the one thing this page is for: Read story, Play all, Find, Sign in |
| `.btn` | dark pill with a ring, white words | everything else |
| `.btn.round` | dark circle with a ring | play, next, save beside a main button |
| `.row` | a line of a list that ends in a round arrow or a round play button | songs, bands, results, charts |
| `.card` | a photograph, a title and a "Read" pill; the whole card answers | stories in a row |
| `.tile` | dark rounded field with an icon and a word | the menu |
| `#dockNav a` | an icon over its name; the chosen one sits on a drop of metal | the dock |
| `.link` | underlined word | inside a sentence only |

- White means "this one". There is one white button in a group, or the one that is chosen.
- Words that are not one of these cannot be pressed.
- Everything is at least 44 px high and wide, main buttons 54.
- An icon never stands alone when its meaning is not obvious, and then it still has a name for screen readers.
- A pressed button shrinks to 96 % within 160 ms.

## Always in reach

- **The dock** floats at the bottom of every page on every screen: News, Bands, Radio, Charts, Menu. The song that
  plays sits right above it. Every page leaves room for both at its end, and what the keyboard reaches never lies behind
  them (`scroll-padding`).
- **Search** and **Sign in** are at the top of every page; on a laptop also **Send a demo**. While you read, Back, Save
  and Share take their place.
- **Menu** is a page, not a panel: ten places as tiles, all on one screen of a phone.
- Rows of cards move sideways instead of making the page longer, one row for each day.

## Motion

| Moment | What happens | Time |
| --- | --- | --- |
| First visit in a tab | a drop of metal grows with what has really loaded, becomes the shape of the page and moves to its place; the title rises line by line; a drop falls into the dock | the page is free about one second after the stories are there, everything stands still a second later |
| Later visits in the same tab | nothing, the page is there | 0 |
| Another page | the old page fades, the metal flows into the new shape, the title rises, the drop in the dock stretches over to the new button | 140 ms, then 1050 ms for the metal while the page can already be used |
| A story opened from its photograph | the photograph grows into the head of the story and gets its colour back | 560 ms |
| Back and forward of the browser | the page is there, at the same spot; only the metal changes | 0 |
| A song plays | the rings of the loudspeaker and the drop answer to the music | while playing |

Only `transform` and `opacity` move, and the canvas. With `prefers-reduced-motion` nothing slides or flows. Without
WebGL a still picture of the shape takes the place of the metal (`html.no-metal`).

The metal looks after the phone. Its shader is built in the background while the page goes on loading, and the page opens
without it if that takes too long. It is drawn at most 60 times a second, less when nothing happens, not at all when it is
out of sight or the tab is hidden. Where pictures take longer than 21 ms, they are drawn a little smaller; if that is not
enough the metal no longer mirrors itself, and at last it moves only ten times a second while nothing happens (`frame()`
in `assets/stage.js`).

## Photographs

A story shows its own picture. Without one, or with the stock photograph that older drafts used (`STOCK_PHOTO`), it shows
the still of its video. Without that, or when a picture does not load, it gets one of the magazine's own sixteen
photographs, chosen by its address, so it is always the same one. Photographs are black and white wherever several
stand together, and in colour at the head of a story. On a phone the head is the photograph with the title running into
it; on a laptop the title stands at the left and the whole photograph at the right, so the text starts on the first screen.

## Rules

1. One object. No second 3D thing, no decoration beside the metal.
2. A new page gets an entry in `STANDS` (`assets/site.js`): its button in the dock, its shape, its size.
3. One white button in a group.
4. Use the tokens; never write a colour into a component.
5. Words have at least 7:1 on the page and 4.5:1 for quiet notes.
6. New places get a tile in the menu. The dock keeps five buttons.
7. The site speaks English, in whole sentences, without exclamation marks, long dashes or middle dots.
8. After changing a CSS or JS file, raise its `?v=` in every page that loads it; after a change of a shape, see
   [`ops/brand/`](../ops/brand/README.md).

## Checks

- `node tests/metal.test.mjs`, `themes.test.mjs`, `branding.test.mjs`: dock, shapes, icons, photographs, contrast,
  files, nothing left of an older look.
- `node .github/scripts/themes-check.mjs <url>`: opening, first screen at six phone sizes, every page, size and name of
  every button, the dock, the menu, keyboard, Back and the colours of the Theme Manager, on a desktop, a phone and a
  phone with less motion.
