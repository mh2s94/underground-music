// The single look of the site, "Liquid Metal": catalogue, contrast, saved colours.
// node tests/themes.test.mjs
import assert from "assert";
import fs from "fs";

const R = new URL("../", import.meta.url).pathname;
await import(R + "assets/theme/schema.js");
const S = globalThis.UGThemeSchema;
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const css = fs.readFileSync(R + "assets/site.css", "utf8"), admin = fs.readFileSync(R + "assets/admin.css", "utf8");
const val = (code, k) => { const m = code.match(new RegExp(`--${k}:\\s*(?:var\\(--[\\w-]+,\\s*)?(#[0-9a-fA-F]{6})`)); assert.ok(m, k); return m[1].toUpperCase(); };
const base = S.base(S.DEFAULT_THEME);

t("catalogue: exactly one permanent theme, Liquid Metal, under its database key", () => {
  assert.strictEqual(S.DEFAULT_THEME, "monochrome-modular");
  assert.deepStrictEqual(S.THEMES.map((x) => x.id), ["monochrome-modular"]);
  assert.deepStrictEqual([...S.READY], ["monochrome-modular"]);
  assert.strictEqual(S.THEMES[0].name, "Liquid Metal");
  assert.strictEqual(S.THEMES[0].css, false); assert.strictEqual(S.THEMES[0].js, false);
  assert.ok(!fs.existsSync(R + "assets/themes"), "the look is assets/site.css, there are no theme folders");
});
t("schema rejects every legacy or unknown theme id and falls back to the default", () => {
  for (const id of ["neon-bento", "front-page", "the-pit", "setlist", "mosh-grid", "control-room", "main-stage", "xerox-zine", "index", "frequency", "scene-atlas", "unknown"])
    assert.strictEqual(S.sanitizeConfig({ theme: id, tokens: {} }).theme, S.DEFAULT_THEME, id);
  assert.strictEqual(S.sanitizeConfig({ theme: S.DEFAULT_THEME, tokens: {} }).theme, S.DEFAULT_THEME);
});
t("database theme allow-list contains only this id, so the redesign needs no SQL", () => {
  const sql = fs.readFileSync(R + "supabase/themes.sql", "utf8");
  assert.match(sql, /select p_id = 'monochrome-modular'/);
  assert.doesNotMatch(sql, /'neon-bento'|'front-page'|'the-pit'|'scene-atlas'/);
});
t("words can be read on every surface: 7:1 on the page and the panels, 4.5:1 for the quieter ones", () => {
  const bg = val(css, "bg"), ink = val(css, "ink"), panels = ["s1", "s2", "s3"].map((k) => val(css, k));
  for (const s of [bg, ...panels]) assert.ok(S.contrast(ink, s) >= 7 && S.contrast(val(css, "soft"), s) >= 7, "words on " + s);
  for (const s of [bg, ...panels]) assert.ok(S.contrast(val(css, "dim"), s) >= 4.5, `quiet words on ${s}: ${S.contrast(val(css, "dim"), s)}`);
  assert.ok(S.contrast(val(css, "faint"), bg) >= 4.5 && S.contrast(val(css, "on"), val(css, "accent")) >= 7);
  for (const k of ["soft", "good", "bad", "care"]) for (const s of [val(admin, "s1"), val(admin, "s3")]) assert.ok(S.contrast(val(admin, k), s) >= 4.5, `admin: ${k} on ${s}`);
});
t("the Theme Manager starts from the colours of the stylesheet", () => {
  assert.deepStrictEqual([base.bg, base.ink, base.accent, base.onAccent], ["bg", "ink", "accent", "on"].map((k) => val(css, k)));
});
t("no saved colour: nothing is set and the stylesheet decides", () => {
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, {}), {});
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { radius: 7, fontDisplay: "fraunces", surface: "#123456" }), {}, "tokens of an old look never disturb the new one");
});
t("one saved colour: page, words and main colour are set together, and the words on a main button stay readable", () => {
  const r = S.resolve(S.DEFAULT_THEME, { bg: "#101010", radius: 7 });
  assert.deepStrictEqual(Object.keys(r).sort(), ["accent", "bg", "ink", "onAccent"]); assert.strictEqual(r.bg, "#101010"); assert.strictEqual(r.ink, base.ink);
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { accent: "red" }), {}, "an invalid colour counts as none");
  for (const accent of ["#FFFFFF", "#000000", "#C9CDD2", "#7A1020", "#00FF88", "#767676", "#B8860B"]) { const c = S.resolve(S.DEFAULT_THEME, { accent }); assert.ok(S.contrast(c.onAccent, accent) >= 4.5, `${accent}: ${c.onAccent}`); }
});
t("the stylesheet honours saved colours, and every grey follows them", () => {
  assert.match(css, /--bg: var\(--ug-bg, #000000\); --ink: var\(--ug-ink, #ffffff\); --accent: var\(--ug-accent, #ffffff\); --on: var\(--ug-on-accent, #000000\)/);
  for (const k of ["s1", "s2", "s3", "line", "soft", "dim", "faint"]) assert.match(css, new RegExp(`--${k}: color-mix\\(in srgb, var\\(--ink\\) [\\d.]+%, var\\(--bg\\)\\)`), k);
});
t("pictures and fonts come from the site itself", () => {
  for (const code of [css, admin]) for (const m of code.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/url\("?([^")]+)"?\)/g)) assert.ok(/^(\/assets\/|fonts\/|data:image\/svg\+xml,)/.test(m[1]), m[1]);
});
console.log(`\n${n} theme tests passed`);
