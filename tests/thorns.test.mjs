// The lettering engine (assets/thorns.js) · node tests/thorns.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// A Path2D that remembers its points stands in for the browser's.
globalThis.Path2D = class { constructor() { this.p = []; } moveTo(x, y) { this.p.push([x, y]); } lineTo(x, y) { this.p.push([x, y]); } quadraticCurveTo(a, b, x, y) { this.p.push([x, y]); } closePath() {} };
(0, eval)(readFileSync(new URL("../assets/thorns.js", import.meta.url), "utf8"));
const T = globalThis.Thorns;
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("ok", name); };
const draw = (name, opt, g) => { const lg = T.make(name, opt), d = T.paths(lg, g, {}); return { lg, letters: d.letters.p, roots: d.roots.p }; };

ok("the same name always grows the same logo, another name another one", () => {
  const a = draw("Converge", {}, .6), b = draw("Converge", {}, .6), c = draw("Cannibal Corpse", {}, .6);
  assert.deepEqual(a.letters, b.letters); assert.deepEqual(a.roots, b.roots); assert.notDeepEqual(a.letters, c.letters);
});
ok("0 is the plain word: no thorns, no roots", () => {
  const plain = draw("Slayer", { species: "thrash" }, 0), wild = draw("Slayer", { species: "thrash" }, .6);
  assert.equal(plain.roots.length, 0); assert.ok(wild.roots.length > 50); assert.ok(wild.letters.length > plain.letters.length * 2);
});
ok("accents and typographic signs are spelled with the letters of the alphabet", () => {
  assert.equal(T.plain("Motörhead"), "MOTORHEAD"); assert.equal(T.plain("Green Jellÿ"), "GREEN JELLY"); assert.equal(T.plain("Mötley Crüe"), "MOTLEY CRUE");
  assert.equal(T.plain("Guns N’ Roses"), "GUNS N' ROSES"); assert.equal(T.plain("Psycho‑Frame"), "PSYCHO-FRAME"); assert.equal(T.plain("Æther Ømen"), "AETHER OMEN");
});
ok("a name this alphabet cannot write answers null, so the page sets it in type", () => {
  assert.equal(T.make("花冷え。"), null); assert.equal(T.make(""), null); assert.equal(T.make("   "), null);
});
ok("genres lead to their family, unknown genres to none", () => {
  assert.equal(T.speciesFor("Deathcore"), "core"); assert.equal(T.speciesFor("Black Metal"), "black"); assert.equal(T.speciesFor("Melodic Death Metal"), "death");
  assert.equal(T.speciesFor("Underground", ["doom metal"]), "doom"); assert.equal(T.speciesFor("Underground", []), "");
});
ok("nothing is ever cut off: every thorn stays inside the measured box, and roots near the limit curl up", () => {
  const names = [["Underground", { species: "black", lines: ["UNDER", "GROUND"], seed: 2, reach: .3 }], ["ASG", { species: "doom", reach: .36 }], ["Face Yourself", { species: "core", reach: .36 }], ["The Dark Side Of The Moon", { species: "black" }], ["Korn", { species: "heavy", ratio: 3.2, reach: .36 }], ["8.3", { species: "black", reach: 1.2 }]];
  for (const [name, opt] of names) for (const g of [.05, .3, 6 / 11, .8, 1]) {
    const { lg, letters, roots } = draw(name, opt, g), b = T.bounds(lg, g);
    for (const [x, y] of [...letters, ...roots]) assert.ok(x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h, `${name} at ${g.toFixed(2)}: ${x.toFixed(1)},${y.toFixed(1)} outside ${JSON.stringify(b)}`);
    assert.ok(b.x >= -lg.mx - 60 && b.x + b.w <= lg.W + lg.mx + 60, name + " takes no more room than it was given");
  }
});
ok("a review score keeps its full stop: 8.3 must not read as 83", () => {
  const { lg } = draw("8.3", { species: "black" }, .5);
  for (const e of lg.E) if (Math.abs(e.dx) > .6) assert.ok(e.j <= .15, "no long sideways thorn next to the full stop");
  const eight = lg.S[0], three = lg.S[lg.S.length - 1], dot = lg.S.find((s) => s.n === 2);
  const xs = (s) => Array.from({ length: s.n }, (_, i) => s.P[2 * i]);
  assert.ok(dot && Math.min(...xs(dot)) > Math.max(...xs(eight)) + 20 && Math.max(...xs(dot)) < Math.min(...xs(three)) - 20, "the full stop stands free between the figures (the pen is 16 units wide)");
});
ok("strokes that end on a stem do not cross it: F, E and H stay letters, T has no spike on top", () => {
  for (const c of ["F", "E", "H", "A"]) { const lg = T.make(c, { species: "core" }); const bars = lg.E.filter((e) => Math.abs(e.dy) < .3); assert.ok(bars.some((e) => e.j <= .1), c + ": the bar is short where it meets the stem"); }
  const t = T.make("T", { species: "core" }); assert.ok(!t.E.some((e) => e.dy < -.8), "T: nothing grows upwards from the middle of the bar");
});
ok("a long name is stacked, a short one is not", () => {
  assert.equal(T.make("Korn", { ratio: 2.4 }).lines.length, 1); assert.ok(T.make("Fit For An Autopsy", { ratio: 2 }).lines.length >= 2);
});
ok("the torn edge of a poster is valid path data", () => { const d = T.edge("x", 600, 120); assert.match(d, /^M0 0/); assert.ok(!/NaN|undefined/.test(d)); assert.equal(d, T.edge("x", 600, 120)); });
ok("the engine is alone: no network, no storage, no eval", () => {
  const src = readFileSync(new URL("../assets/thorns.js", import.meta.url), "utf8");
  for (const bad of [/fetch\(/, /XMLHttpRequest/, /localStorage|sessionStorage|document\.cookie/, /\beval\(|new Function/, /import\(/]) assert.ok(!bad.test(src), String(bad));
});
console.log(`\n${n} lettering tests passed`);
