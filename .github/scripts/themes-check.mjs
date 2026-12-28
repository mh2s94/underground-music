// The Bill in a real browser (read-only: nothing is saved, sent or posted). On a desktop and a phone:
// the opening ends, posters and logos are drawn, every view opens without sideways scrolling, every
// place can be reached, every control has a name, the keyboard is never lost, stories open and Back returns to the same spot,
// the readability control works, colours of the Theme Manager replace the paper of the day and leave
// nothing behind, and there are no script or CSP errors.
// usage: node .github/scripts/themes-check.mjs <base-url>
//        (needs: npm i playwright && npx playwright install chromium)
import { chromium } from "playwright";

const BASE = (process.argv[2] || "").replace(/\/+$/, "");
if (!BASE) { console.error("usage: themes-check.mjs <base-url>"); process.exit(2); }
const VIEWS = ["home", "articles", "bands", "music", "charts", "about", "account"], SHOWS = { articles: "search" };
let fail = 0, pass = 0;
const ok = (c, msg, info = "") => { if (c) pass++; else fail++; console.log((c ? "PASS  " : "FAIL  ") + msg + (c ? "" : "  — " + info)); };

const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 860, tag: "desktop" }, { width: 390, height: 844, tag: "phone", mobile: true }, { width: 360, height: 740, tag: "phone, less motion", mobile: true, calm: true }]) {
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile, reducedMotion: vp.calm ? "reduce" : "no-preference" });
  const p = await ctx.newPage(), errs = [], tag = `[${vp.tag}]`;
  p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/^Failed to load resource|cloudflareinsights\.com|^Permissions policy violation: compute-pressure/.test(m.text())) errs.push(m.text()); });
  const until = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.evaluate(fn)) return true; await p.waitForTimeout(100); } return false; };

  // The opening is drawn on one canvas that has room for the longest thorns from the start: if it were
  // measured again on the way, the roots would be cut off in a straight line.
  await p.addInitScript(() => { const seen = (window.__opening = new Set()), look = () => { const k = document.querySelector("#load canvas"); if (k && k.height) seen.add(k.height); if (!document.documentElement.classList.contains("is-open")) requestAnimationFrame(look); }; requestAnimationFrame(look); });
  await p.goto(BASE + "/", { waitUntil: "load" });
  ok(await until(() => document.documentElement.classList.contains("is-open") && !document.getElementById("load")), `${tag} the opening ends and gives the page free`);
  const sizes = await p.evaluate(() => [...window.__opening]);
  ok(sizes.length <= 1, `${tag} the opening logo keeps its room while it grows`, sizes.join(" → "));
  ok(await until(() => window.UG && window.UG.articles.length > 0 && document.querySelectorAll("#days .bill").length > 3), `${tag} posters of several days are on the page`);
  ok(await until(() => !!document.querySelector("#mast.is-drawn canvas")), `${tag} the masthead is drawn`);
  const st = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, fb: document.documentElement.getAttribute("data-theme-fallback"), day: document.documentElement.dataset.day, ids: window.UGTheme.themes().map((t) => t.id) }));
  ok(st.theme === "monochrome-modular" && !st.fb && st.ids.length === 1 && /^[0-6]$/.test(st.day), `${tag} the one theme is active without fallback, on the paper of a weekday`, JSON.stringify(st));

  for (const v of VIEWS) {
    await p.evaluate((v) => window.UG.actions.go("/" + v), v);
    await until(`document.body.dataset.view === "${SHOWS[v] || v}"`, 5000); await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const over = document.documentElement.scrollWidth - innerWidth, shown = [...document.querySelectorAll(".view")].filter((e) => !e.hidden);
      const vis = (e) => { const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 0 && q.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.innerText || e.textContent || "").trim() || [...e.querySelectorAll(".name")].map((x) => x.textContent).join("");
      return { view: window.UG.view, over, shown: shown.length, h1: document.querySelectorAll(".view:not([hidden]) h1").length,
        unnamed: [...document.querySelectorAll("button, a[href], [role=button]")].filter(vis).filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 80)),
        unlabelled: [...document.querySelectorAll("input, select, textarea")].filter(vis).filter((e) => !e.labels?.length && !e.getAttribute("aria-label")).map((e) => e.outerHTML.slice(0, 80)) };
    });
    ok(r.view === (SHOWS[v] || v) && r.shown === 1 && r.h1 === 1, `${tag} ${v} opens, alone and with one main heading`, JSON.stringify(r));
    ok(r.over <= 1, `${tag} ${v} has no sideways scrolling`, r.over + "px");
    ok(!r.unnamed.length && !r.unlabelled.length, `${tag} ${v}: every control has a name`, JSON.stringify([...r.unnamed, ...r.unlabelled].slice(0, 4)));
  }
  const places = await p.evaluate(() => [...document.querySelectorAll(".places a")].filter((a) => a.getBoundingClientRect().bottom <= innerHeight + 1).map((a) => a.textContent.trim()));
  ok(places.length === 5, `${tag} the five places stay in reach at the bottom`, places.join(", "));

  // What the keyboard reaches is on screen and not behind the strip
  await p.evaluate(() => window.UG.actions.go("/bands")); await p.waitForTimeout(900);
  const hidden = [];
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab"); await p.waitForTimeout(25);
    const h = await p.evaluate(() => { const e = document.activeElement, r = e?.getBoundingClientRect(); if (!e || e === document.body || !r.width) return ""; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return at && (e.contains(at) || at.contains(e)) ? "" : e.textContent.trim().slice(0, 24) || e.id; });
    if (h) hidden.push(h);
  }
  ok(!hidden.length, `${tag} the keyboard never lands behind the strip`, hidden.slice(0, 5).join(", "));

  // A story, and back to the same spot
  await p.evaluate(() => window.UG.actions.go("/home")); await p.waitForTimeout(900);
  await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(500);
  const spot = await p.evaluate(() => scrollY);
  await p.evaluate(() => { const a = [...document.querySelectorAll("#days .act > a")].find((x) => x.getBoundingClientRect().top > 0); a.click(); });
  const opened = await until(() => window.UG.view === "article" && !!document.querySelector("#readerTitle"), 8000);
  ok(opened && await p.evaluate(() => scrollY < 5 && /^\/a\//.test(location.pathname) && document.querySelectorAll(".prose p").length > 0), `${tag} a story opens from the top with its own address`);
  await p.waitForTimeout(700); await p.goBack(); await until(() => window.UG.view === "home", 5000); await p.waitForTimeout(500);
  const back = await p.evaluate(() => scrollY);
  ok(Math.abs(back - spot) < 8, `${tag} Back returns to the same spot`, `${spot} → ${back}`);

  // How hard the logos are to read
  const level = await p.evaluate(() => { const i = document.getElementById("levelIn"), was = i.value, set = (v) => { i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); }; set("0"); const said = i.getAttribute("aria-valuetext"), at = window.Stage.level; set(was); return { said, at, back: String(window.Stage.level) === was }; });
  ok(level.at === 0 && /plain/i.test(level.said || "") && level.back, `${tag} the readability control sets the thorns and says so`, JSON.stringify(level));

  // Colours of the Theme Manager, on this page only
  const colours = await p.evaluate(async () => {
    const paper = () => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim().toUpperCase(), bar = () => document.querySelector('meta[name="theme-color"]').content.toUpperCase(), was = paper();
    await window.UGTheme.load("monochrome-modular", { tokens: { bg: "#FFFFFF", ink: "#000000", accent: "#B00020" }, version: "check" });
    const own = paper(), ownBar = bar(), poster = getComputedStyle(document.querySelector("#days .paper")).getPropertyValue("--paper").trim().toUpperCase();
    await window.UGTheme.load("monochrome-modular", { version: "check" });
    return { was, own, ownBar, poster, back: paper(), left: document.documentElement.style.cssText.includes("--ug-") };
  });
  ok(colours.own === "#FFFFFF" && colours.ownBar === "#FFFFFF" && colours.poster !== "#FFFFFF" && colours.back === colours.was && !colours.left, `${tag} saved colours replace the paper of the day, dated posters keep theirs, nothing is left behind`, JSON.stringify(colours));
  ok(errs.length === 0, `${tag} no script or CSP errors`, errs.slice(0, 4).join(" | "));
  await ctx.close();
}
await b.close();
console.log(`\nTHE BILL: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
