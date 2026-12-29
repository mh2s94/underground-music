// The brand of Liquid Metal: one mark (the metal U), one name, nothing left of an older look · node tests/branding.test.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pages = ["index.html", "admin.html", "privacy.html", "terms.html"], own = ["index.html", "privacy.html", "terms.html", "functions/unsubscribe.js"];

for (const page of pages) {
  const html = read(page);
  assert.match(html, /assets\/favicon\.svg\?v=metal-1/, page + " must use the versioned mark");
  assert.match(html, /type="image\/svg\+xml"/, page + " must declare the SVG favicon media type");
}
const gone = (file, re) => { const m = read(file).match(re); assert.ok(!m, `${file} still says "${m && m[0]}": that belongs to an older look`); };
// Nothing of an older look may come back, in no page and no script of the site.
for (const file of [...own, "admin.html", "assets/site.js", "assets/site.css", "assets/stage.js", "assets/metal.js", "assets/admin.css", "assets/theme/runtime.js", "assets/theme/manager.js", "assets/theme/preview.js", "assets/theme/schema.js", "functions/a/[slug].js", "functions/band/[slug].js", "functions/rss.xml.js", "manifest.webmanifest"])
  gone(file, /glitch-wave|lm-logo|bento|launch\.(js|css)|bill\.(js|css)|bill-1|the bill|floors|lift\.js|theatre|overpass|stick-no-bills|grenze|#FF5C86|#FFE3EC|#CDBD45|#C8371A|#F1EFE7/i);
for (const old of ["assets/bento.js", "assets/launch.js", "assets/account.css", "assets/ui.css", "assets/theme/manager.css", "assets/media", "assets/themes", "assets/bill.js", "assets/bill.css", "assets/thorns.js", "assets/fonts/grenze-latin-wght-normal.woff2", "assets/floors.js", "assets/floors.css", "assets/lift.js", "assets/floors", "assets/vendor", "assets/fonts/overpass-latin-wght-normal.woff2"])
  assert.equal(existsSync(new URL("../" + old, import.meta.url)), false, old + " belongs to an older look");

for (const file of ["admin.html", "index.html", "privacy.html", "terms.html", "assets/site.css", "assets/admin.css"])
  gone(file, /fonts\.(googleapis|gstatic)\.com/);
// Every picture and typeface a stylesheet asks for is in the repository.
for (const file of ["assets/site.css", "assets/admin.css"])
  for (const [, path] of read(file).matchAll(/url\(((?:\/assets\/|fonts\/)[^)?]+)/g)) assert.ok(existsSync(new URL(path.startsWith("/") ? ".." + path : "../assets/" + path, import.meta.url)), `${file} asks for ${path}, which is not there`);
for (const page of own) for (const [, path] of read(page).matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g)) assert.ok(existsSync(new URL(".." + path, import.meta.url)), `${page} asks for ${path}, which is not there`);

// The name leads to the first page and can be read by a screen reader.
for (const page of own) assert.match(read(page), /class="name" href="(#\/home|\/)" aria-label="UNDERGROUND[^"]*">UNDERGROUND</, page + " must carry the name, linked to the first page");
assert.match(read("admin.html"), /class="brand" href="\/" aria-label="UNDERGROUND[^"]*">UNDERGROUND</);

// The mark: a pure vector that can be read at 16 pixels.
const favicon = read("assets/favicon.svg");
assert.match(favicon, /viewBox="0 0 64 64"/); assert.doesNotMatch(favicon, /<text|<image|<script|href=/i, "the mark is drawn, not set in type or linked");
assert.ok(favicon.length < 1500, "the mark stays small"); assert.match(favicon, /<linearGradient/, "the mark is metal");

const headers = read("_headers");
assert.match(headers, /\/\s*\n\s*Cache-Control: no-cache, must-revalidate/, "root document must revalidate");
assert.match(headers, /\/\*\.html\s*\n\s*Cache-Control: no-cache, must-revalidate/, "HTML documents must revalidate");
assert.match(headers, /\/assets\/favicon\.svg\s*\n\s*Cache-Control: public, max-age=300, must-revalidate/, "SVG favicon must have a short revalidation window");
assert.equal(existsSync(new URL("../sw.js", import.meta.url)) || existsSync(new URL("../service-worker.js", import.meta.url)), false, "this project does not currently ship a service worker to version-bump");
console.log("Branding checks passed.");
