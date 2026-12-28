// The brand of The Bill: one emblem, one logo, drawn by the site itself · node tests/branding.test.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pages = ["index.html", "admin.html", "privacy.html", "terms.html"], own = ["index.html", "privacy.html", "terms.html", "functions/unsubscribe.js"];

for (const page of pages) {
  const html = read(page);
  assert.match(html, /assets\/favicon\.svg\?v=bill-1/, page + " must use the versioned emblem");
  assert.match(html, /type="image\/svg\+xml"/, page + " must declare the SVG favicon media type");
}
// Nothing of an older look may come back, in no page and no script of the site.
for (const file of [...own, "assets/bill.js", "assets/bill.css", "assets/admin.css", "assets/stage.js", "assets/theme/runtime.js", "assets/theme/manager.js", "assets/theme/preview.js"])
  assert.doesNotMatch(read(file), /glitch-wave|lm-logo|bento|launch\.(js|css)|#FF5C86|#FFE3EC/i, file + " must not contain an older mark");
for (const gone of ["assets/bento.js", "assets/bento.css", "assets/launch.js", "assets/launch.css", "assets/account.css", "assets/ui.css", "assets/theme/manager.css", "assets/readers.js", "assets/media", "assets/themes"])
  assert.equal(existsSync(new URL("../" + gone, import.meta.url)), false, gone + " belongs to an older look");

// The Bill has no boxes, shadows, gradients or round corners, in the site and in the panel (docs/DESIGN.md).
for (const file of ["assets/bill.css", "assets/admin.css"]) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /box-shadow:(?!\s*none)|text-shadow:(?!\s*none)|(linear|radial|conic)-gradient|backdrop-filter|border-radius:(?!\s*0\b)/, file + " must keep the rules of the design");
  assert.doesNotMatch(css, /prefers-color-scheme/, file + ": the paper follows the weekday, not a dark mode");
}
for (const file of ["admin.html", "index.html", "privacy.html", "terms.html", "assets/bill.css", "assets/admin.css"])
  assert.doesNotMatch(read(file), /fonts\.(googleapis|gstatic)\.com/, file + " must use the site's own fonts");

// The name is drawn by the lettering engine everywhere, and has a readable name for screen readers.
const home = read("index.html");
for (const [selector, label] of [['id="load"', "opening"], ['class="home"', "link to the first page"], ['id="mast"', "masthead"], ['class="foot-logo"', "footer"]]) {
  const start = home.indexOf(selector); assert.notEqual(start, -1, label + " must exist");
  assert.match(home.slice(Math.max(0, start - 40), start + 420), /data-logo="Underground"/, label + " must show the logo");
}
assert.match(home, /class="home"[^>]*aria-label="UNDERGROUND/); assert.match(home, /class="foot-logo"[^>]*aria-label="UNDERGROUND/);
for (const page of ["privacy.html", "terms.html", "functions/unsubscribe.js"]) {
  const html = read(page);
  assert.match(html, /class="home"[^>]*aria-label="UNDERGROUND[^>]*>[\s\S]{0,40}data-logo="Underground"/, page + " must carry the logo, linked to the first page");
  for (const file of ["bill.css", "thorns.js", "stage.js"]) assert.ok(html.includes("/assets/" + file), page + " must load " + file);
}

// The emblem: a pure vector that can be read at 16 pixels.
const favicon = read("assets/favicon.svg");
assert.match(favicon, /viewBox="0 0 100 100"/); assert.doesNotMatch(favicon, /<text|<image|<script|href=/i, "the emblem is drawn, not set in type or linked");
assert.ok(favicon.length < 1500, "the emblem stays small"); assert.match(favicon, /#CDBD45/); assert.match(favicon, /#1A1206/);

const headers = read("_headers");
assert.match(headers, /\/\s*\n\s*Cache-Control: no-cache, must-revalidate/, "root document must revalidate");
assert.match(headers, /\/\*\.html\s*\n\s*Cache-Control: no-cache, must-revalidate/, "HTML documents must revalidate");
assert.match(headers, /\/assets\/favicon\.svg\s*\n\s*Cache-Control: public, max-age=300, must-revalidate/, "SVG favicon must have a short revalidation window");
assert.equal(existsSync(new URL("../sw.js", import.meta.url)) || existsSync(new URL("../service-worker.js", import.meta.url)), false, "this project does not currently ship a service worker to version-bump");
console.log("Branding checks passed.");
