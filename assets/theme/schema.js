/* UNDERGROUND theme schema — the single source of truth for what a theme configuration may
   contain. Pure functions, no DOM: loaded by the browser (assets/theme/runtime.js) and, from
   Tahap 2, imported by the Cloudflare middleware, so the browser, the edge and the database
   all accept exactly the same keys and value formats.

   A theme configuration is { theme: "<id>", tokens: { <key>: <value>, ... } }.
   Anything not described here is dropped. Values are never copied into CSS as written:
   colours are re-emitted from parsed numbers, fonts from the allow-list below, numbers are
   clamped. That is what makes admin-supplied tokens safe to inject into every page. */
(function (g) {
  "use strict";

  var DEFAULT_THEME = "monochrome-modular";
  var THEME_ID = /^[a-z0-9-]{2,40}$/;

  // Font allow-list: key -> { stack, google } (google = family spec for fonts.googleapis.com, or "").
  var FONTS = {
    "bebas-neue":     { stack: '"Bebas Neue", Impact, "Arial Narrow", sans-serif', google: "Bebas+Neue" },
    "inter":          { stack: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif', google: "Inter:wght@400;500;600;700" },
    "space-mono":     { stack: '"Space Mono", ui-monospace, Menlo, monospace', google: "Space+Mono:wght@400;700" },
    "fraunces":       { stack: '"Fraunces", Georgia, serif', google: "Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,400" },
    "archivo-black":  { stack: '"Archivo Black", "Arial Black", sans-serif', google: "Archivo+Black" },
    "inter-tight":    { stack: '"Inter Tight", "Inter", system-ui, sans-serif', google: "Inter+Tight:wght@500;700;800" },
    "big-shoulders":  { stack: '"Big Shoulders Stencil Display", Impact, sans-serif', google: "Big+Shoulders+Stencil+Display:wght@800" },
    "special-elite":  { stack: '"Special Elite", "Courier New", monospace', google: "Special+Elite" },
    "system":         { stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', google: "" },
    "serif":          { stack: 'Georgia, "Times New Roman", serif', google: "" },
    "mono":           { stack: 'ui-monospace, Menlo, Consolas, monospace', google: "" }
  };

  // Token key -> how it is validated and which CSS custom properties it writes.
  // type "color": "#RRGGBB" (also writes "<var>-rgb" when rgb is set)
  // type "font":  a key of FONTS
  // type "px":    number of pixels, clamped to [min, max]
  // type "num":   number, clamped to [min, max]
  // Numbers (px, num) are accepted as a JSON number or a numeric string with at most 6 integer
  // digits and 2 decimals, then clamped; they are never rounded. Strings are never trimmed.
  // These exact rules are repeated in supabase/themes.sql (ug_clean_theme_tokens); a parity test
  // runs both on the same inputs. Change both together.
  var TOKENS = {
    accent:      { type: "color", css: "--ug-accent", rgb: "--ug-accent-rgb", label: "Warna utama" },
    accentHi:    { type: "color", css: "--ug-accent-hi", label: "Warna utama (terang)" },
    accentTint:  { type: "color", css: "--ug-accent-tint", label: "Warna utama (pucat)" },
    onAccent:    { type: "color", css: "--ug-on-accent", label: "Teks di atas warna utama" },
    accent2:     { type: "color", css: "--ug-accent-2", rgb: "--ug-accent-2-rgb", label: "Warna aksen" },
    accent2Hi:   { type: "color", css: "--ug-accent-2-hi", rgb: "--ug-accent-2-hi-rgb", label: "Warna aksen (terang)" },
    accent2Tint: { type: "color", css: "--ug-accent-2-tint", label: "Warna aksen (pucat)" },
    void:        { type: "color", css: "--ug-void", rgb: "--ug-void-rgb", label: "Latar terdalam" },
    bg:          { type: "color", css: "--ug-bg", rgb: "--ug-bg-rgb", label: "Background" },
    shell:       { type: "color", css: "--ug-shell", label: "Latar bingkai" },
    surface:     { type: "color", css: "--ug-surface", rgb: "--ug-surface-rgb", label: "Permukaan kartu" },
    surface2:    { type: "color", css: "--ug-surface-2", label: "Permukaan 2" },
    surface3:    { type: "color", css: "--ug-surface-3", label: "Permukaan 3" },
    line:        { type: "color", css: "--ug-line", label: "Garis" },
    line2:       { type: "color", css: "--ug-line-2", label: "Garis tegas" },
    ink:         { type: "color", css: "--ug-ink", rgb: "--ug-ink-rgb", label: "Teks utama" },
    inkSoft:     { type: "color", css: "--ug-ink-soft", label: "Teks bacaan" },
    muted:       { type: "color", css: "--ug-muted", label: "Teks sekunder" },
    faint:       { type: "color", css: "--ug-faint", label: "Teks samar" },
    ok:          { type: "color", css: "--ug-ok", rgb: "--ug-ok-rgb", label: "Status sukses" },
    warn:        { type: "color", css: "--ug-warn", rgb: "--ug-warn-rgb", label: "Status peringatan" },
    fontDisplay: { type: "font", css: "--ug-font-display", label: "Font judul" },
    fontBody:    { type: "font", css: "--ug-font-body", label: "Font isi" },
    fontMono:    { type: "font", css: "--ug-font-mono", label: "Font label" },
    radius:      { type: "px", css: "--ug-radius", min: 0, max: 32, label: "Radius sudut" },
    scanlines:   { type: "num", css: "--ug-scanlines", min: 0, max: 1, label: "Scanline (0 = mati)" }
  };

  // Theme catalogue. There is one theme, "Liquid Metal" (docs/DESIGN.md). Its id is a database key, not a
  // description of the look: supabase/themes.sql accepts only this id, so it stays the same when the
  // design changes and no SQL has to be run.
  // status "ready" = it may be applied. css/js: whether the theme has files of its own in
  // assets/themes/<id>/ (theme.css scoped to html[data-theme="<id>"], shell.js registered through
  // UGTheme.registerShell); this one needs none, its look is assets/site.css.
  // "uses": the tokens this theme reads. Every other token is still valid in the database but is
  // dropped by resolve(), so an old configuration can never disturb the look.
  // Without saved tokens the stylesheet has its own colours; saved tokens replace the page, the words and the
  // main colour (the white buttons and the tint of the metal). Every grey is mixed from the first two.
  var THEMES = [
    { id: "monochrome-modular", no: "12", name: "Liquid Metal", status: "ready", css: false, js: false, uses: ["bg", "ink", "accent"], tokens: {},
      desc: "Halaman hitam, foto hitam putih, dan satu logam cair yang berubah bentuk di setiap halaman." }
  ];
  // Bump when any file in assets/themes/ changes: theme files are requested as ?v=<version>.<ASSET_REV>.
  var ASSET_REV = "t-metal-1";
  var READY = THEMES.filter(function (t) { return t.status === "ready"; }).map(function (t) { return t.id; });

  // Where the Theme Manager starts: the colours of assets/site.css. bg = the page, ink = the words,
  // accent = the main buttons and the metal. The other keys exist because the database knows them.
  var DEFAULTS = {
    void: "#000000", bg: "#000000", shell: "#000000", surface: "#181818", surface2: "#1F1F1F", surface3: "#272727",
    line: "#232323", line2: "#313131", ink: "#FFFFFF", inkSoft: "#DCDCDC", muted: "#B3B3B3", faint: "#8F8F8F",
    accent: "#FFFFFF", accentHi: "#FFFFFF", accentTint: "#DCDCDC", onAccent: "#000000",
    accent2: "#C9CDD2", accent2Hi: "#FFFFFF", accent2Tint: "#8F8F8F", ok: "#8BE0A4", warn: "#FFD27A",
    fontDisplay: "system", fontBody: "system", fontMono: "mono", radius: 24, scanlines: 0
  };

  var HEX = /^#([0-9a-fA-F]{6})$/;

  function parseHex(v) {
    if (typeof v !== "string") return null;
    var m = HEX.exec(v);
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function toHex(rgb) {
    return "#" + rgb.map(function (c) { return ("0" + c.toString(16)).slice(-2); }).join("").toUpperCase();
  }
  // A JSON number or numeric string: at most 6 integer digits and 2 decimals, nothing else.
  var NUM = /^-?\d{1,6}(\.\d{1,2})?$/;
  function num(v) {
    var str = typeof v === "number" ? (isFinite(v) ? String(v) : "") : (typeof v === "string" ? v : "");
    if (!NUM.test(str)) return null;
    var n = parseFloat(str);
    return n === 0 ? 0 : n;   // no negative zero
  }
  function round(n) { return Math.round(n * 1000) / 1000; }

  // WCAG 2 contrast ratio between two "#RRGGBB" colours (1 to 21), or null.
  function contrast(a, b) {
    var A = parseHex(a), B = parseHex(b);
    if (!A || !B) return null;
    var lum = function (c) {
      var s = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
    };
    var l1 = lum(A), l2 = lum(B);
    return round((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
  }

  // Validate a tokens object. Returns { tokens, css, rejected }:
  //   tokens   — clean values, safe to store (same keys, normalised)
  //   css      — { "--ug-x": "value" } ready to set as custom properties
  //   rejected — keys that were dropped (unknown key or bad value)
  function sanitizeTokens(input) {
    var out = { tokens: {}, css: {}, rejected: [] };
    if (!input || typeof input !== "object" || Array.isArray(input)) return out;
    Object.keys(input).forEach(function (key) {
      var spec = Object.prototype.hasOwnProperty.call(TOKENS, key) ? TOKENS[key] : null;
      var v = input[key];
      if (!spec) { out.rejected.push(key); return; }
      if (spec.type === "color") {
        var rgb = parseHex(v);
        if (!rgb) { out.rejected.push(key); return; }
        var hex = toHex(rgb);
        out.tokens[key] = hex;
        out.css[spec.css] = hex;
        if (spec.rgb) out.css[spec.rgb] = rgb.join(" ");
      } else if (spec.type === "font") {
        if (typeof v !== "string" || !Object.prototype.hasOwnProperty.call(FONTS, v)) { out.rejected.push(key); return; }
        out.tokens[key] = v;
        out.css[spec.css] = FONTS[v].stack;
      } else if (spec.type === "px" || spec.type === "num") {
        var n = num(v);
        if (n === null) { out.rejected.push(key); return; }
        n = Math.min(spec.max, Math.max(spec.min, n));
        if (n === 0) n = 0;
        out.tokens[key] = n;
        out.css[spec.css] = spec.type === "px" ? n + "px" : String(n);
      }
    });
    return out;
  }

  // Validate a whole configuration { theme, tokens }. A malformed id, or one that is not a
  // "ready" theme, falls back to the default theme (pass `known` to use another list).
  function sanitizeConfig(input, known) {
    var cfg = input && typeof input === "object" ? input : {};
    var id = typeof cfg.theme === "string" && THEME_ID.test(cfg.theme) ? cfg.theme : DEFAULT_THEME;
    if ((known || READY).indexOf(id) === -1) id = DEFAULT_THEME;
    var t = sanitizeTokens(cfg.tokens);
    return { theme: id, tokens: t.tokens, css: t.css, rejected: t.rejected };
  }

  // The CSS text for a set of validated custom properties, e.g. for a <style> block.
  // Only ever called with the output of sanitizeTokens(), so every value is already safe.
  function cssText(css, selector) {
    var body = Object.keys(css).filter(function (k) { return /^--ug-[a-z0-9-]+$/.test(k); })
      .map(function (k) { return k + ":" + css[k]; }).join(";");
    return body ? (selector || ":root") + "{" + body + "}" : "";
  }

  // Google Fonts stylesheet URL for the non-default fonts a token set uses, or "".
  function fontHref(tokens) {
    var fams = [];
    ["fontDisplay", "fontBody", "fontMono"].forEach(function (k) {
      var f = tokens && FONTS[tokens[k]];
      if (f && f.google && fams.indexOf(f.google) === -1) fams.push(f.google);
    });
    return fams.length ? "https://fonts.googleapis.com/css2?" + fams.map(function (f) { return "family=" + f; }).join("&") + "&display=swap" : "";
  }

  // A theme's full token set: DEFAULTS, then the theme's own tokens. The Theme Manager edits on top
  // of this and stores only what differs from it.
  function base(id) {
    var out = {}, k, t = null;
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) t = THEMES[i];
    for (k in DEFAULTS) out[k] = DEFAULTS[k];
    if (t && t.tokens) for (k in t.tokens) out[k] = t.tokens[k];
    return out;
  }

  // The tokens a theme really applies: the ones it uses, and all of them as soon as one is set, so a
  // changed sign never meets words it was not chosen with. No saved token = no token at all, and the
  // stylesheet decides.
  function resolve(id, tokens) {
    var clean = sanitizeTokens(tokens).tokens, t = null, out = {}, i, any = false;
    for (i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) t = THEMES[i];
    if (!t) return out;
    if (!t.uses) { for (i in t.tokens) out[i] = t.tokens[i]; for (i in clean) out[i] = clean[i]; return out; }
    t.uses.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(clean, k)) any = true; });
    if (any) t.uses.forEach(function (k) { out[k] = Object.prototype.hasOwnProperty.call(clean, k) ? clean[k] : base(id)[k]; });
    if (out.accent) out.onAccent = contrast(out.accent, "#000000") >= contrast(out.accent, "#FFFFFF") ? "#000000" : "#FFFFFF"; // the words on a main button are always readable
    return out;
  }

  // Nothing in the schema may be changed at runtime by other scripts.
  function deepFreeze(o) { Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === "object") deepFreeze(o[k]); }); return Object.freeze(o); }
  [THEMES, READY, FONTS, TOKENS, DEFAULTS].forEach(deepFreeze);

  g.UGThemeSchema = Object.freeze({
    DEFAULT_THEME: DEFAULT_THEME,
    THEME_ID: THEME_ID,
    THEMES: THEMES,
    READY: READY,
    FONTS: FONTS,
    TOKENS: TOKENS,
    DEFAULTS: DEFAULTS,
    ASSET_REV: ASSET_REV,
    base: base,
    resolve: resolve,
    parseHex: parseHex,
    contrast: contrast,
    sanitizeTokens: sanitizeTokens,
    sanitizeConfig: sanitizeConfig,
    cssText: cssText,
    fontHref: fontHref
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
