// The single look of the site, "The Bill": catalogue, colours of the week, contrast, saved colours.
// node tests/themes.test.mjs
import assert from "assert";
import fs from "fs";

const R = new URL("../", import.meta.url).pathname;
await import(R + "assets/theme/schema.js");
const S = globalThis.UGThemeSchema;
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const css = fs.readFileSync(R + "assets/bill.css", "utf8");
const hex = (x) => x.toUpperCase();
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const root = Object.fromEntries([...css.matchAll(/--([ds]\d): (#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], hex(m[2])]));
const day = DAYS.map((name, d) => {
  const block = css.slice(css.indexOf(`[data-day="${d}"]`)), body = block.slice(block.indexOf("{") + 1, block.indexOf("\n[data-day") > 0 ? block.indexOf("\n[data-day") : block.indexOf("\n/*"));
  const own = (k) => hex(body.match(new RegExp(`--${k}: (#[0-9A-Fa-f]{6})`))[1]);
  const art = Object.fromEntries([...body.matchAll(/--(bs|b|ws|w): url\("([^"]+)"\)/g)].map((m) => [m[1], hex("#" + m[2].match(/fill='%23([0-9A-Fa-f]{6})'/)[1])]));
  return { name, paper: root["d" + d], ink: root["s" + d], ink2: own("i2"), inkOnSolid: own("ir"), art };
});

t("catalogue: exactly one permanent theme, The Bill, under its database key", () => {
  assert.strictEqual(S.DEFAULT_THEME, "monochrome-modular");
  assert.deepStrictEqual(S.THEMES.map((x) => x.id), ["monochrome-modular"]);
  assert.deepStrictEqual([...S.READY], ["monochrome-modular"]);
  assert.strictEqual(S.THEMES[0].name, "The Bill");
  assert.strictEqual(S.THEMES[0].css, false); assert.strictEqual(S.THEMES[0].js, false);
  assert.ok(!fs.existsSync(R + "assets/themes"), "the look is assets/bill.css, there are no theme folders");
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
t("seven days, seven papers, each with two inks", () => {
  assert.strictEqual(new Set(day.map((d) => d.paper)).size, 7); assert.strictEqual(new Set(day.map((d) => d.ink)).size, 7);
});
t("contrast: ink at least 7:1, second inks at least 4.5:1, on every paper", () => {
  for (const d of day) {
    assert.ok(S.contrast(d.ink, d.paper) >= 7, `${d.name}: ink ${S.contrast(d.ink, d.paper)}`);
    assert.ok(S.contrast(d.ink2, d.paper) >= 4.5, `${d.name}: second ink ${S.contrast(d.ink2, d.paper)}`);
    assert.ok(S.contrast(d.inkOnSolid, d.ink) >= 4.5, `${d.name}: second ink on a solid poster ${S.contrast(d.inkOnSolid, d.ink)}`);
  }
});
t("barbs and arrows, which carry their colour inside the picture, match the inks of their day", () => {
  for (const d of day) assert.deepStrictEqual(d.art, { b: d.ink2, bs: d.inkOnSolid, w: d.ink, ws: d.paper }, d.name);
});
t("the Theme Manager starts from Friday's poster", () => {
  const f = day[5], base = S.base(S.DEFAULT_THEME);
  assert.deepStrictEqual([base.bg, base.ink, base.accent].map(hex), [f.paper, f.ink, f.ink2]);
});
t("no saved colour: nothing is set and the weekday decides", () => {
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, {}), {});
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { radius: 7, fontDisplay: "fraunces", surface: "#123456" }), {}, "tokens of the old look never disturb the new one");
});
t("one saved colour: paper and both inks are set together", () => {
  const r = S.resolve(S.DEFAULT_THEME, { bg: "#ffffff", radius: 7 });
  assert.deepStrictEqual(Object.keys(r).sort(), ["accent", "bg", "ink"]); assert.strictEqual(r.bg, "#FFFFFF"); assert.strictEqual(r.ink, S.base(S.DEFAULT_THEME).ink);
  assert.deepStrictEqual(S.resolve(S.DEFAULT_THEME, { accent: "red" }), {}, "an invalid colour counts as none");
});
t("the stylesheet honours saved colours on the page, and dated posters keep the colours of their day", () => {
  assert.match(css, /html \{ --paper: var\(--ug-bg, var\(--p\)\); --ink: var\(--ug-ink, var\(--i\)\); --ink2: var\(--ug-accent, var\(--i2\)\);/);
  assert.match(css, /\.paper \{ --paper: var\(--p\); --ink: var\(--i\); --ink2: var\(--i2\);/);
});
t("the look keeps its own rules: no gradients, shadows, round corners or fonts from elsewhere", () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /gradient\(|box-shadow|text-shadow|backdrop-filter/);
  for (const m of code.matchAll(/border-radius:\s*([^;}]+)/g)) assert.strictEqual(m[1].trim(), "0");
  for (const m of code.matchAll(/url\("([^"]+)"\)/g)) assert.ok(/^(\/assets\/|data:image\/svg\+xml,)/.test(m[1]), m[1]);
});
t("all fonts are on this site, with their licence", () => {
  for (const m of css.matchAll(/url\("\/(assets\/fonts\/[^"]+)"\)/g)) assert.ok(fs.existsSync(R + m[1]), m[1]);
  for (const f of ["OFL-Grenze.txt", "OFL-Grenze-Gotisch.txt"]) assert.match(fs.readFileSync(R + "assets/fonts/" + f, "utf8"), /SIL OPEN FONT LICENSE/i);
  for (const p of ["index.html", "privacy.html", "terms.html", "functions/unsubscribe.js"]) assert.doesNotMatch(fs.readFileSync(R + p, "utf8"), /fonts\.(googleapis|gstatic)\.com/, p);
});
t("branding references the PNG icon set and the 1200x630 share picture", () => {
  const html = fs.readFileSync(R + "index.html", "utf8"), admin = fs.readFileSync(R + "admin.html", "utf8"), manifest = JSON.parse(fs.readFileSync(R + "manifest.webmanifest", "utf8"));
  for (const f of ["icon-192.png", "apple-touch-icon.png"]) { assert.ok(html.includes("/assets/" + f)); assert.ok(admin.includes("/assets/" + f)); }
  assert.ok(html.includes("/assets/og.png"));
  const size = (f) => { const b = fs.readFileSync(R + f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  assert.deepStrictEqual(size("assets/og.png"), [1200, 630]);
  for (const i of manifest.icons) assert.deepStrictEqual(size(i.src.replace(/^\//, "").replace(/\?.*/, "")).join("x"), i.sizes, i.src);
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
});
console.log(`\n${n} theme tests passed`);
