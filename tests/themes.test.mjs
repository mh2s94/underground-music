// The single look of the site, "Five Floors Down": catalogue, paint of the floors, contrast, saved colours.
// node tests/themes.test.mjs
import assert from "assert";
import fs from "fs";

const R = new URL("../", import.meta.url).pathname;
await import(R + "assets/theme/schema.js");
const S = globalThis.UGThemeSchema;
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const css = fs.readFileSync(R + "assets/floors.css", "utf8"), admin = fs.readFileSync(R + "assets/admin.css", "utf8");
const hex = (x) => ("#" + x.replace("#", "").replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3")).toUpperCase();
const block = (sel) => { const i = css.indexOf(sel + "{"); assert.ok(i >= 0, sel); return css.slice(i, css.indexOf("}", i)); };
const val = (b, k) => { const m = b.match(new RegExp(`--${k}:(?:var\\(--[\\w-]+,)?(#[0-9a-fA-F]{3,6})`)); assert.ok(m, k + " in " + b.slice(0, 40)); return hex(m[1]); };
const base = S.base(S.DEFAULT_THEME);

t("catalogue: exactly one permanent theme, Five Floors Down, under its database key", () => {
  assert.strictEqual(S.DEFAULT_THEME, "monochrome-modular");
  assert.deepStrictEqual(S.THEMES.map((x) => x.id), ["monochrome-modular"]);
  assert.deepStrictEqual([...S.READY], ["monochrome-modular"]);
  assert.strictEqual(S.THEMES[0].name, "Five Floors Down");
  assert.strictEqual(S.THEMES[0].css, false); assert.strictEqual(S.THEMES[0].js, false);
  assert.ok(!fs.existsSync(R + "assets/themes"), "the look is assets/floors.css, there are no theme folders");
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
t("five floors, five paints, and words on every wall and key that can be read (4.5:1)", () => {
  const paints = new Set();
  for (const floor of ["news", "bands", "radio", "charts", "office"]) {
    const b = block(floor === "news" ? ":root,[data-floor=news]" : `[data-floor=${floor}]`), c = val(b, "c"), ct = val(b, "ct"); paints.add(c);
    assert.ok(S.contrast(ct, c) >= 4.5, `${floor}: words on the wall ${S.contrast(ct, c)}`);
    if (floor !== "news") { assert.ok(S.contrast(val(b, "kt"), val(b, "k")) >= 4.5, floor + ": words on a key"); assert.ok(S.contrast(val(b, "lit-t"), val(b, "lit")) >= 4.5, floor + ": words on a key that is down"); }
  }
  assert.strictEqual(paints.size, 5);
});
t("signs: 7:1 with the lamps on and with the lamps off", () => {
  assert.ok(S.contrast(val(css, "tar"), val(css, "enamel")) >= 7);
  const off = block("html[data-lights=off]"); assert.ok(S.contrast(val(off, "tar"), val(off, "enamel")) >= 7); assert.ok(S.contrast(val(off, "dim"), val(off, "enamel")) >= 4.5);
});
t("the Theme Manager starts from the colours of the stylesheet", () => {
  assert.deepStrictEqual([base.bg, base.ink, base.accent, base.onAccent], [val(css, "enamel"), val(css, "tar"), val(block(":root,[data-floor=news]"), "c"), "#FFFFFF"]);
});
t("no saved colour: nothing is set and the stylesheet decides", () => {
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, {}), {});
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { radius: 7, fontDisplay: "fraunces", surface: "#123456" }), {}, "tokens of an old look never disturb the new one");
});
t("one saved colour: sign, words and paint are set together", () => {
  const r = S.resolve(S.DEFAULT_THEME, { bg: "#ffffff", radius: 7 });
  assert.deepStrictEqual(Object.keys(r).sort(), ["accent", "bg", "ink"]); assert.strictEqual(r.bg, "#FFFFFF"); assert.strictEqual(r.ink, base.ink);
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { accent: "red" }), {}, "an invalid colour counts as none");
});
t("the stylesheet honours saved colours", () => {
  assert.match(css, /--enamel:var\(--ug-bg,#f1efe7\);\s*--tar:var\(--ug-ink,#171614\)/); assert.match(css, /--c:var\(--ug-accent,#c8371a\)/);
});
t("pictures and fonts come from the site itself", () => {
  for (const code of [css, admin]) for (const m of code.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/url\("?([^")]+)"?\)/g)) assert.ok(/^(\/assets\/|data:image\/svg\+xml,)/.test(m[1]), m[1]);
});
console.log(`\n${n} theme tests passed`);
