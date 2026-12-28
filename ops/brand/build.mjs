// Builds the brand files from the same lettering engine as the site (assets/thorns.js):
//   assets/favicon.svg, and the SVG sources of the PNG icons and the share picture in ops/brand/out/.
// usage: node ops/brand/build.mjs        (Node 20+, no packages)
// The PNGs in assets/ were rendered from ops/brand/out/*.svg with a browser; see ops/brand/README.md.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const root = new URL("../../", import.meta.url), out = new URL("out/", import.meta.url);

// The engine draws into Path2D. Here a Path2D that writes SVG path data stands in for the browser's.
const f = (n) => String(Math.round(n * 100) / 100);
globalThis.Path2D = class { constructor() { this.d = ""; } moveTo(x, y) { this.d += `M${f(x)} ${f(y)}`; } lineTo(x, y) { this.d += `L${f(x)} ${f(y)}`; } quadraticCurveTo(a, b, x, y) { this.d += `Q${f(a)} ${f(b)} ${f(x)} ${f(y)}`; } closePath() { this.d += "Z"; } };
(0, eval)(readFileSync(new URL("assets/thorns.js", root), "utf8"));
const T = globalThis.Thorns;

const PAPER = "#CDBD45", INK = "#1A1206", INK2 = "#7A2B12"; // Friday's poster

// The emblem: a U with horns, one thorn on each side and a spike below. Drawn by hand on a 100 × 100
// field, one half, then mirrored, so it stays readable at 16 pixels.
const half = [["C", 55, 85, 55, 84, 57, 82.5], ["C", 71, 79, 79, 70, 79.5, 57], ["L", 95, 51], ["L", 80, 44], ["L", 80, 33], ["C", 81, 21, 87, 10, 98, 3], ["C", 84, 4, 69, 11, 62.5, 27], ["L", 62.5, 38], ["L", 53.5, 41.5], ["L", 62.5, 47], ["L", 62, 57], ["C", 61.5, 65, 57, 69, 50, 69]];
const mirror = (n, i) => (i % 2 ? n : 100 - n);
function emblem() {
  let d = "M50 99", at = [50, 99]; const back = [];
  for (const [c, ...p] of half) { d += c + p.join(" "); back.unshift([c, p, at]); at = p.slice(-2); }
  for (const [c, p, from] of back) { // the same segments in reverse, mirrored
    const m = (arr) => arr.map(mirror);
    d += c === "L" ? "L" + m(from).join(" ") : "C" + [...m(p.slice(2, 4)), ...m(p.slice(0, 2)), ...m(from)].join(" ");
  }
  return d + "Z";
}
const mark = emblem();
const svg = (w, h, body, view = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}">${body}</svg>\n`;

mkdirSync(out, { recursive: true });
writeFileSync(new URL("assets/favicon.svg", root), svg(100, 100, `<path fill="${PAPER}" d="M0 0h100v100H0z"/><path fill="${INK}" transform="translate(6 5) scale(.88)" d="${mark}"/>`));

// App icons: the emblem with the second ink growing behind it. "maskable" keeps to the safe circle.
const roots = (k) => { const R = []; for (const m of [1, -1]) for (const [a, b, c, e] of [[70, 70, 97, 74], [64, 75, 85, 99], [76, 26, 104, 31]]) R.push(`M${m > 0 ? a : 100 - a} ${b}Q${m > 0 ? (a + c) / 2 + 3 : 100 - (a + c) / 2 - 3} ${b - 7} ${m > 0 ? c + k : 100 - c - k} ${e}Q${m > 0 ? (a + c) / 2 : 100 - (a + c) / 2} ${b + 1} ${m > 0 ? a - 4 : 104 - a} ${b + 7}Z`); return R.join(""); };
const icon = (scale) => { const o = (100 - 100 * scale) / 2; return `<path fill="${PAPER}" d="M0 0h100v100H0z"/><g transform="translate(${o} ${o - 1}) scale(${scale})"><path fill="${INK2}" d="${roots(26)}"/><path fill="${INK}" d="${mark}"/></g>`; };
writeFileSync(new URL("icon.svg", out), svg(512, 512, icon(.8), "0 0 100 100"));
writeFileSync(new URL("icon-maskable.svg", out), svg(512, 512, icon(.62), "0 0 100 100"));

// The share picture: 1200 × 630.
{
  const lg = T.make("Underground", { species: "black", lines: ["UNDERGROUND"], fine: true }), g = .6, p = T.paths(lg, g, {}), k = 1010 / lg.W;
  writeFileSync(new URL("og.svg", out), svg(1200, 630, `<path fill="${PAPER}" d="M0 0h1200v630H0z"/><g transform="translate(${600 - lg.cx * k} ${282 - lg.cy * k}) scale(${k})"><path fill="${INK2}" d="${p.roots.d}"/><path fill="${INK}" d="${p.letters.d}"/></g><text x="600" y="585" text-anchor="middle" font-family="Grenze" font-weight="600" font-size="40" fill="${INK}">Extreme music. A new bill every day.</text>`));
}
console.log("brand files written; emblem path " + mark.length + " characters");
