# Theme engine: one theme, "Five Floors Down"

Status: IMPLEMENTED on branch `redesign/five-floors`, NOT VERIFIED on production. No SQL has to be run for it.
What the design looks like and why: [DESIGN.md](DESIGN.md). This file is about the machinery behind the colours.

## Policy

There is one theme. Its database id is still `monochrome-modular`, because `supabase/themes.sql` accepts only that
id; the name people see is **Five Floors Down**. The id is a key, not a description. Older ids are rejected by the
browser schema, the edge and the database, and fall back to this theme.

Without saved colours the stylesheet decides (`assets/floors.css`). In the admin panel (Settings → Appearance) three
colours can be set: the **sign** (`bg`), the **words on a sign** (`ink`) and the **paint of the news floor** (`accent`,
also the main keys there). The paint of the other floors belongs to the design. When a visitor turns the lights off,
the signs are dark whatever is saved.

## Where things are

| Layer | Files |
| --- | --- |
| Catalogue, defaults, sanitizer (browser and edge) | `assets/theme/schema.js` |
| Browser runtime (`window.UGTheme`) | `assets/theme/runtime.js` |
| Edge validation and HTML injection | `functions/_middleware.js`, `functions/api/theme/edge.js` |
| The look itself | `assets/floors.css` (the theme has no files of its own) |
| Admin: edit, preview, apply, restore, reset | `assets/theme/manager.js`, `assets/theme/preview.js`, `#themeManager` in `admin.html` |
| Database functions and constraints | `supabase/themes.sql` |

## How a colour travels

1. `ug_active_theme()` returns theme, tokens and version. The edge reads it at most every 30 s per data centre.
2. `UGThemeSchema.resolve()` keeps only the tokens the theme uses (`uses: bg, ink, accent`). Everything else that may
   still be stored from older looks (fonts, radius, scanlines, …) is valid in the database and ignored here.
3. What is left becomes `--ug-bg`, `--ug-ink` and `--ug-accent` in a `<style id="ug-theme-tokens">` in the page.
4. `assets/floors.css` reads them with its own colours as fallback: `--enamel: var(--ug-bg, #f1efe7)`.

If the database cannot be read, the edge serves the last valid configuration, or none: the colours of the stylesheet.
`UGTheme.load(id, { tokens })` does the same in the browser (used by the preview) and announces it as `ug:theme`.

## Theme contract: `window.UG`

`assets/floors.js` publishes frozen, read-only copies (articles, tracks, name of the user, state of the player) and a
fixed list of actions: `go`, `openArticle`, `playTrack`, `togglePlay`, `next`, `prev`, `openSearch`, `closeSearch`.
Events on `document`: `ug:data`, `ug:view`, `ug:user`, `ug:player`, `ug:ready`, `ug:theme`. No Supabase client,
session, email or user id is exposed. `data-ug-region` marks the areas of the page. The registration of theme shells
(`UGTheme.registerShell`) is still supported by the runtime; this design does not use it.

## Admin workflow

- **Simpan draf** stores a draft that only admins can see. **Preview** opens it in a new tab with a yellow line above
  the panel that says so; nothing changes for visitors.
- **Apply Theme** makes it public within 60 s and adds a version to the history. **Restore** brings an older version
  back as a new version. **Kembali ke warna bawaan** (reset) removes the saved colours.
- The panel shows the contrast: 7:1 is asked for the words on a sign, 4.5:1 for white words on the paint.

## Automated checks

- `node tests/themes.test.mjs`: one entry, old ids rejected, only the used tokens survive, contrast of the five paints,
  signs with the lamps on and off.
- `node tests/theme-edge.test.mjs`: edge cache, fallback, headers, what is written into the page, injection attempts.
- `node tests/branding.test.mjs`: every picture the stylesheets ask for exists, no files of older looks.
- `node .github/scripts/themes-check.mjs <url>`: the same in a real browser, together with the design itself.

`supabase/theme-singleton-cleanup.sql` was a one-time step of an older change. It is not needed for this design.
