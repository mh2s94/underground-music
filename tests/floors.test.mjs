// The one rule of the design (docs/DESIGN.md): what can be pressed is a key that stands out and carries its
// name, and the five places are always in reach · node tests/floors.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok   " + name); };
const html = read("index.html"), js = read("assets/floors.js"), lift = read("assets/lift.js"), css = read("assets/floors.css");

// Every <a> and <button> with its class and the words inside it. In the script the words may be a ${…}.
const controls = (src) => [...src.matchAll(/<(a|button)\b([^>]*(?:\$\{[^}]*\}[^>]*)*)>([\s\S]*?)<\/\1>/g)].map(([all, tag, attrs, inner]) => ({
  all: all.slice(0, 140).replace(/\s+/g, " "), cls: (attrs.match(/class="([^"]*)"/) || [])[1] || "", label: /aria-label="[^"]+"/.test(attrs),
  words: inner.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/\$\{ic\([^}]*\)\}/g, "").replace(/<[^>]+>/g, "").trim()
}));
// key = framed key · row = long key in a list · lb = button of the lift · mark = the name · video = picture with a
// key on it · open = the key of a sign · deck-t = title of the song that plays · link = a word inside a sentence · skip = for the keyboard
const KEYS = /\b(key|row|lb|mark|video|open|deck-t|link|skip)\b/;
t("index.html: everything that can be pressed is a key with a name", () => {
  const list = controls(html); assert.ok(list.length > 45, "controls found: " + list.length);
  for (const c of list) { assert.ok(KEYS.test(c.cls), "not a key: " + c.all); assert.ok(c.words || c.label || /id="(npArtist|saveBtn)"/.test(c.all), "no name: " + c.all); } // those two get their words from the script
});
t("floors.js: the same for everything the script writes", () => {
  const list = controls(js.replace(/^\s*\/\/.*$/gm, "")).filter((c) => !/target="_blank" rel="noopener noreferrer nofollow">\$\{text\}/.test(c.all)); // a link inside a story is a link
  assert.ok(list.length > 25, "controls found: " + list.length);
  for (const c of list) { assert.ok(KEYS.test(c.cls), "not a key: " + c.all); assert.ok(c.words || c.label || /id="(npArtist|saveBtn)"/.test(c.all), "no name: " + c.all); }
});
t("privacy, terms and unsubscribe carry the same panel and the same keys", () => {
  for (const page of ["privacy.html", "terms.html", "functions/unsubscribe.js"]) {
    const src = read(page), list = controls(src.replace(/<div class="prose">[\s\S]*?<\/main>/, "</main>"));
    for (const c of list) { assert.ok(KEYS.test(c.cls), page + ", not a key: " + c.all); assert.ok(c.words || c.label, page + ", no name: " + c.all); }
    assert.deepEqual([...src.matchAll(/class="lb"[\s\S]*?<b>([^<]+)<\/b>/g)].map((m) => m[1]), ["News", "Bands", "Radio", "Charts", "Menu"], page);
  }
});
t("the lift: five named buttons, a sixth place never hides one", () => {
  const nav = html.slice(html.indexOf('<nav aria-label="Main">'), html.indexOf("</nav>"));
  assert.deepEqual([...nav.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), ["News", "Bands", "Radio", "Charts", "Menu"]);
  assert.match(css, /\.lift\{position:fixed;z-index:20/); const z = [...css.matchAll(/\.(sheet|np|deck|cage|slab|shade)\{[^}]*?z-index:(\d+)/g)].map((m) => +m[2]);
  assert.ok(z.length >= 5 && z.every((v) => v < 20), "nothing may lie over the panel: " + z);
});
t("the directory names every place of the site", () => {
  const menu = html.slice(html.indexOf('id="menu"'), html.indexOf('id="np"'));
  for (const to of ["#/home", "/search", "#/articles", "#/saved", "#/bands", "#/music", "#/charts", "#/account", "#/about", "/privacy.html", "/terms.html", "/rss.xml", "/admin.html"]) assert.ok(menu.includes(`href="${to}"`), to + " is missing in the directory");
  for (const extra of ["data-demo", "data-letterbox", "data-lights-switch"]) assert.ok(menu.includes(extra), extra);
});
t("icons: every one that is used exists, and no id is taken twice", () => {
  const have = new Set([...html.matchAll(/<symbol id="i-([\w-]+)"/g)].map((m) => m[1]));
  for (const src of [html, js, lift]) for (const [, id] of src.matchAll(/href="#i-([a-z]+)"/g)) assert.ok(have.has(id), "icon " + id);
  for (const [, id] of js.matchAll(/\bic\("(\w+)"\)/g)) assert.ok(have.has(id), "icon " + id);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length, "double id: " + ids.filter((x, i) => ids.indexOf(x) !== i));
});
t("keys are big enough for a thumb and go down when pressed", () => {
  assert.match(css, /\.key\{[^}]*min-height:64px/); assert.match(css, /\.key\.mini\{min-height:50px/); assert.match(css, /\.row\{[^}]*min-height:62px/);
  assert.match(css, /\.key:active::after/); assert.match(css, /\.row:active\{transform:translateY\(2px\)/); assert.match(css, /\.open:active \.key::after/);
});
t("less motion: no ride, no flicker, no gate", () => {
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(lift, /if \(calm\(\) \|\| !opened/); assert.match(lift, /if \(clank && !calm\(\)\)/); assert.match(lift, /if \(!calm\(\) && cv\.getContext\)/);
});
t("the lamps flicker at most twice, so nobody gets hurt", () => {
  const k = css.match(/@keyframes clank\{([\s\S]*?\})\}/)[1], v = [...k.matchAll(/opacity:([\d.]+)/g)].map((m) => +m[1]); let ups = 0;
  for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] > .2) ups++;
  assert.ok(ups <= 2, "flashes: " + ups);
});
console.log(`\n${n} tests passed`);
