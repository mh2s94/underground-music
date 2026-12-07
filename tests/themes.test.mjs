// Static checks for the single supported theme and its runtime assets.
import assert from "assert";
import fs from "fs";

const R = new URL("../", import.meta.url).pathname;
await import(R + "assets/theme/schema.js");
const S = globalThis.UGThemeSchema;
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
function stripComments(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ""); }
function blocks(css) {
  const out = []; let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i); if (open < 0) break;
    let depth = 1, j = open + 1;
    while (j < css.length && depth) { if (css[j] === "{") depth++; else if (css[j] === "}") depth--; j++; }
    out.push({ prelude: css.slice(i, open).trim(), body: css.slice(open + 1, j - 1) }); i = j;
  }
  return out;
}
function selectors(css, id) {
  const bad = [];
  for (const b of blocks(css)) {
    if (/^@(media|supports)/.test(b.prelude)) { bad.push(...selectors(b.body, id)); continue; }
    if (/^@keyframes/.test(b.prelude)) continue;
    if (b.prelude.startsWith("@")) { bad.push("unexpected at-rule: " + b.prelude); continue; }
    for (const sel of b.prelude.split(",").map((s) => s.trim()).filter(Boolean))
      if (!sel.startsWith(`html[data-theme="${id}"]`)) bad.push(sel);
  }
  return bad;
}

const IDS = ["monochrome-modular", "valve-room"];
t("catalogue: Monochrome Modular (permanent default) and Valve Room", () => {
  assert.strictEqual(S.DEFAULT_THEME, "monochrome-modular");
  assert.deepStrictEqual(S.THEMES.map((x) => x.id), IDS);
  assert.deepStrictEqual([...S.READY], IDS);
  for (const th of S.THEMES) { assert.strictEqual(th.css, true); assert.strictEqual(th.js, true); }
});
t("schema rejects every legacy or unknown theme id and falls back to Monochrome Modular", () => {
  assert.strictEqual(S.sanitizeConfig({ theme: "valve-room", tokens: {} }).theme, "valve-room");
  for (const id of ["neon-bento", "front-page", "the-pit", "setlist", "mosh-grid", "control-room", "main-stage", "xerox-zine", "index", "frequency", "scene-atlas", "unknown"])
    assert.strictEqual(S.sanitizeConfig({ theme: id, tokens: {} }).theme, S.DEFAULT_THEME, id);
  assert.strictEqual(S.sanitizeConfig({ theme: S.DEFAULT_THEME, tokens: {} }).theme, S.DEFAULT_THEME);
});
t("database theme allow-list contains only the catalogue's themes", () => {
  const sql = fs.readFileSync(R + "supabase/themes.sql", "utf8");
  assert.match(sql, /select p_id = 'monochrome-modular'/);
  assert.doesNotMatch(sql, /'neon-bento'|'front-page'|'the-pit'|'scene-atlas'/);
  const sp = fs.readFileSync(R + "supabase/theme-valve-room.sql", "utf8");
  assert.match(sp, /select p_id in \('monochrome-modular', 'valve-room'\)/);
});
t("Valve Room keeps text readable: ink, amber and red on the dark stage pass 4.5:1", () => {
  const vr = S.base("valve-room");
  assert.ok(S.contrast(vr.ink, vr.bg) >= 7);
  for (const k of ["accent", "accent2", "muted"]) assert.ok(S.contrast(vr[k], vr.bg) >= 4.5, k);
  for (const k of ["faint", "accent2", "muted"]) assert.ok(S.contrast(vr[k], vr.surface3) >= 4.5, k);
  assert.ok(S.contrast(vr.onAccent, vr.accent) >= 7);
});
t("default token baseline is the Monochrome Modular design system", () => {
  assert.strictEqual(S.base(S.DEFAULT_THEME).bg, "#080808");
  assert.strictEqual(S.base(S.DEFAULT_THEME).accent, "#F4F4F4");
  assert.strictEqual(S.base(S.DEFAULT_THEME).radius, 8);
  assert.ok(S.contrast(S.DEFAULTS.ink, S.DEFAULTS.bg) >= 7);
});
t("only catalogue themes have CSS and shell files", () => {
  const dirs = fs.readdirSync(R + "assets/themes").filter((x) => fs.statSync(R + "assets/themes/" + x).isDirectory());
  assert.deepStrictEqual(dirs.sort(), IDS);
  for (const id of IDS) { assert.ok(fs.existsSync(R + `assets/themes/${id}/theme.css`)); assert.ok(fs.existsSync(R + `assets/themes/${id}/shell.js`)); }
});
t("theme CSS selectors are scoped to their own theme", () => {
  for (const id of IDS) {
    const css = stripComments(fs.readFileSync(R + `assets/themes/${id}/theme.css`, "utf8"));
    assert.deepStrictEqual(selectors(css, id), [], id);
  }
});
t("each shell registers only itself and uses the approved site API", () => {
  for (const id of IDS) {
    const js = fs.readFileSync(R + `assets/themes/${id}/shell.js`, "utf8");
    assert.ok(js.includes(`var ID = "${id}";`), id);
    assert.ok(js.includes("registerShell(ID, mount)"), id);
    for (const bad of [/fetch\(/, /XMLHttpRequest/, /supabase/i, /localStorage|sessionStorage|document\.cookie/, /\beval\(|new Function/, /import\(/])
      assert.ok(!bad.test(js), id + " " + String(bad));
  }
});
t("branding references the PNG icon set and 1200x630 OG image", () => {
  const html = fs.readFileSync(R + "index.html", "utf8");
  const admin = fs.readFileSync(R + "admin.html", "utf8");
  const manifest = fs.readFileSync(R + "manifest.webmanifest", "utf8");
  for (const f of ["icon-192.png", "apple-touch-icon.png"]) { assert.ok(html.includes("/assets/" + f)); assert.ok(admin.includes("/assets/" + f)); }
  assert.ok(html.includes("/assets/og.png"));
  assert.ok(manifest.includes("/assets/icon-192.png") && manifest.includes("/assets/icon-512.png"));
});
console.log(`\n${n} theme tests passed`);
