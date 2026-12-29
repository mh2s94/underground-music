// The design rules of Liquid Metal that a machine can check (docs/DESIGN.md) · node tests/metal.test.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), there = (p) => existsSync(new URL("../" + p, import.meta.url));
const html = read("index.html"), site = read("assets/site.js"), stage = read("assets/stage.js"), metal = read("assets/metal.js"), css = read("assets/site.css");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

t("the dock has five places, every one with an icon and its name, on every page of the site", () => {
  for (const [page, links] of [["index.html", ["#/home", "#/bands", "#/music", "#/charts", "#/menu"]], ["privacy.html", ["/", "/#/bands", "/#/music", "/#/charts", "/#/menu"]], ["terms.html", ["/", "/#/bands", "/#/music", "/#/charts", "/#/menu"]], ["functions/unsubscribe.js", ["/", "/#/bands", "/#/music", "/#/charts", "/#/menu"]]]) {
    const nav = read(page).match(/<nav[^>]*aria-label="Main"[\s\S]*?<\/nav>/)[0], items = [...nav.matchAll(/<a href="([^"]+)"[^>]*><svg[\s\S]*?<\/svg><span>([^<]+)<\/span><\/a>/g)];
    assert.deepEqual(items.map((m) => m[2]), ["News", "Bands", "Radio", "Charts", "Menu"], page); assert.deepEqual(items.map((m) => m[1]), links, page);
  }
});
t("every page has its button in the dock, its shape and its size, and every shape can be drawn and has a still picture", () => {
  const stands = new Function(site.match(/const STANDS = \{[^\n]*\};/)[0] + "return STANDS")(), views = [...html.matchAll(/id="view-(\w+)" data-view="\1"/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(stands).sort(), views.sort());
  const shapes = Object.keys(new Function("return " + metal.match(/SHAPES = Object\.freeze\((\{[^}]*\})\)/)[1])()), turn = Object.keys(new Function("return " + stage.match(/const TURN = (\{.*?\});/)[1])());
  assert.deepEqual(shapes, turn);
  for (const [view, [dock, shape, size]] of Object.entries(stands)) { assert.ok(html.includes(`data-to="${dock}"`), view); assert.ok(shapes.includes(shape), view); assert.ok(["full", "low", "read"].includes(size), view); }
  for (const s of shapes) assert.ok(there(`assets/metal/${s}.webp`), s);
});
t("every icon that is asked for is on the page", () => {
  const have = new Set([...html.matchAll(/<symbol id="i-(\w+)"/g)].map((m) => m[1])), asked = new Set([...html.matchAll(/href="#i-(\w+)"/g), ...site.matchAll(/\bic\("(\w+)"\)/g), ...site.matchAll(/\bic\([^()"]*\? "(\w+)" : "(\w+)"\)/g)].flatMap((m) => m.slice(1)).filter(Boolean));
  for (const name of asked) assert.ok(have.has(name), name); assert.ok(asked.size > 25);
});
t("the magazine's own photographs are there, wide, and light enough for a phone", () => {
  const list = new Function("return " + site.match(/const PHOTOS = (\[[^\]]*\])/)[1])(), files = readdirSync(new URL("../assets/photos/", import.meta.url));
  assert.deepEqual(files.map((f) => f.replace(".webp", "")).sort(), [...list].sort());
  for (const f of files) assert.ok(statSync(new URL("../assets/photos/" + f, import.meta.url)).size < 110_000, f);
});
t("no library and no eval: everything that moves is written here (CSP)", () => {
  for (const code of [stage, metal]) { assert.doesNotMatch(code, /\beval\(|new Function|import\(|https?:\/\//); }
  assert.deepEqual([...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]), ["/assets/theme/schema.js", "/assets/theme/runtime.js", "/assets/metal.js", "/assets/stage.js", "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.min.js", "/assets/ui.js", "/assets/genres.js", "/assets/trim.js", "/assets/site.js"]);
});
t("whoever asks for less movement gets none, and a phone without WebGL gets a still picture", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/); assert.match(stage, /prefers-reduced-motion: reduce/); assert.match(css, /\.no-metal #metal \{ background: var\(--still\)/); assert.match(stage, /classList\.add\("no-metal"\)/);
});
t("site.js knows nothing about drawing, stage.js nothing about stories, songs or accounts", () => {
  assert.doesNotMatch(site, /getContext\(|requestAnimationFrame\(/); assert.doesNotMatch(stage, /supabase|articles|tracks|\bdb\./);
});
t("the drop in the dock is drawn in the same place with and without scripts", () => {
  const y = Number(stage.match(/Y = (\d+(?:\.\d+)?)/)[1]), r = Number(stage.match(/R = (\d+(?:\.\d+)?)/)[1]), b = css.match(/\.dock\.still nav a\[aria-current\]::before \{([^}]*)\}/)[1];
  assert.equal(Number(b.match(/top: ([\d.]+)px/)[1]), y - r); assert.equal(Number(b.match(/width: ([\d.]+)px/)[1]), 2 * r);
});
t("plain words: no long dash and no middle dot in the page", () => { for (const p of ["index.html", "privacy.html", "terms.html"]) assert.doesNotMatch(read(p).replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/g, ""), /—|·/, p); });
console.log(`\n${n} design checks passed`);
