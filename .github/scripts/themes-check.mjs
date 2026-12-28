// Five Floors Down in a real browser (read-only: nothing is saved, sent or posted). On a desktop and a phone:
// the opening ends, signs of several days hang on the wall, the lamps go on, every view opens without sideways
// scrolling, the five buttons are in reach and carry their names, whatever can be pressed is big enough and has a
// name, the keyboard is never lost, the directory opens, stories open and Back returns to the same spot, the light
// switch works, colours of the Theme Manager are used and leave nothing behind, and there are no script or CSP errors.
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

  await p.goto(BASE + "/", { waitUntil: "load" });
  ok(await until(() => document.documentElement.classList.contains("is-open") && !document.getElementById("load")), `${tag} the opening ends and gives the page free`);
  ok(await until(() => window.UG && window.UG.articles.length > 0 && document.querySelectorAll("#days .day").length > 3 && document.querySelectorAll("#days .story .open").length > 10), `${tag} signs of several days hang on the wall`);
  ok(await until(() => document.getElementById("hall").classList.contains("on") && document.querySelector(".lit").naturalWidth > 500), `${tag} the lamps are on`);
  const st = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, fb: document.documentElement.getAttribute("data-theme-fallback"), ids: window.UGTheme.themes().map((t) => t.id) }));
  ok(st.theme === "monochrome-modular" && !st.fb && st.ids.length === 1, `${tag} the one theme is active without fallback`, JSON.stringify(st));

  // The first screen, in the window sizes that phone browsers leave between their bars
  if (vp.mobile) {
    const bent = [], late = [];
    for (const [w, h] of [[360, 640], [375, 667], [390, 664], [393, 727], [407, 780], [430, 800]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
      const r = await p.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect(), keys = [...document.querySelectorAll(".beam .key")].map((e) => e.getBoundingClientRect()), edge = box(".lift").top;
        return { row: keys.every((k) => Math.abs(k.top - keys[0].top) < 2) && keys[0].left > box(".beam .mark").right && keys[0].top < box(".beam .mark").bottom, picture: box("#days .first .shot, #days .first h3").bottom <= edge, title: box("#days .first h3").top + 30 <= edge };
      });
      if (!r.row) bent.push(`${w}×${h}`); if (h > 700 ? !r.title : !r.picture) late.push(`${w}×${h}`);
    }
    await p.setViewportSize({ width: vp.width, height: vp.height });
    ok(!bent.length, `${tag} the name, search and sign in stand in one row at every width`, bent.join(", "));
    ok(!late.length, `${tag} the first story is on the first screen`, late.join(", "));
  }

  for (const v of VIEWS) {
    await p.evaluate((v) => window.UG.actions.go("/" + v), v);
    await until(`document.body.dataset.view === "${SHOWS[v] || v}"`, 5000); await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const over = document.documentElement.scrollWidth - innerWidth, shown = [...document.querySelectorAll(".view")].filter((e) => !e.hidden);
      const vis = (e) => { const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 0 && q.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.innerText || e.textContent || "").trim() || [...e.querySelectorAll(".name")].map((x) => x.textContent).join("");
      return { view: window.UG.view, over, shown: shown.length, h1: document.querySelectorAll(".view:not([hidden]) h1").length,
        unnamed: [...document.querySelectorAll("button, a[href], [role=button]")].filter(vis).filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 80)),
        tiny: innerWidth < 1000 ? [...document.querySelectorAll(".key, .row, .lb, select, .field input")].filter(vis).filter((e) => { const q = e.getBoundingClientRect(); return q.height < 44 || q.width < 43; }).map((e) => (e.textContent.trim() || e.id || e.className).slice(0, 30)) : [],
        unlabelled: [...document.querySelectorAll("input, select, textarea")].filter(vis).filter((e) => !e.labels?.length && !e.getAttribute("aria-label")).map((e) => e.outerHTML.slice(0, 80)) };
    });
    ok(r.view === (SHOWS[v] || v) && r.shown === 1 && r.h1 === 1, `${tag} ${v} opens, alone and with one main heading`, JSON.stringify(r));
    ok(r.over <= 1, `${tag} ${v} has no sideways scrolling`, r.over + "px");
    ok(!r.unnamed.length && !r.unlabelled.length, `${tag} ${v}: every control has a name`, JSON.stringify([...r.unnamed, ...r.unlabelled].slice(0, 4)));
    ok(!r.tiny.length, `${tag} ${v}: every key is big enough for a thumb`, r.tiny.slice(0, 5).join(", "));
  }
  const places = await p.evaluate(() => [...document.querySelectorAll(".lift .lb")].filter((a) => { const q = a.getBoundingClientRect(), at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return q.bottom <= innerHeight + 1 && a.contains(at); }).map((a) => a.textContent.trim()));
  ok(places.join() === "News,Bands,Radio,Charts,Menu", `${tag} the five buttons are in reach and carry their names`, places.join(", "));
  const dir = await p.evaluate(async () => { document.getElementById("menuBtn").click(); await new Promise((r) => setTimeout(r, 500)); const m = document.getElementById("menu"), n = [...m.querySelectorAll(".row")].filter((e) => e.offsetParent).length, up = !m.hidden; document.getElementById("menuBtn").click(); await new Promise((r) => setTimeout(r, 500)); return { up, n, closed: m.hidden }; });
  ok(dir.up && dir.n >= 14 && dir.closed, `${tag} the directory opens with every place in it, and closes`, JSON.stringify(dir));

  // What the keyboard reaches is on screen and not behind the panel
  await p.evaluate(() => window.UG.actions.go("/bands")); await p.waitForTimeout(900);
  const hidden = [];
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab"); await p.waitForTimeout(25);
    const h = await p.evaluate(() => { const e = document.activeElement, r = e?.getBoundingClientRect(); if (!e || e === document.body || !r.width) return ""; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return at && (e.contains(at) || at.contains(e)) ? "" : e.textContent.trim().slice(0, 24) || e.id; });
    if (h) hidden.push(h);
  }
  ok(!hidden.length, `${tag} the keyboard never lands behind the panel`, hidden.slice(0, 5).join(", "));

  // A story, and back to the same spot
  await p.evaluate(() => window.UG.actions.go("/home")); await p.waitForTimeout(900);
  await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(500);
  const spot = await p.evaluate(() => scrollY);
  await p.evaluate(() => { const a = [...document.querySelectorAll("#days .story .open")].find((x) => x.getBoundingClientRect().top > 0); a.click(); });
  const opened = await until(() => window.UG.view === "article" && !!document.querySelector("#readerTitle"), 8000);
  ok(opened && await p.evaluate(() => scrollY < 5 && /^\/a\//.test(location.pathname) && document.querySelectorAll(".prose p").length > 0), `${tag} a story opens from the top with its own address`);
  await p.waitForTimeout(700); await p.goBack(); await until(() => window.UG.view === "home", 5000); await p.waitForTimeout(500);
  const back = await p.evaluate(() => scrollY);
  ok(Math.abs(back - spot) < 8, `${tag} Back returns to the same spot`, `${spot} → ${back}`);

  // The light switch, and back
  const lamp = await p.evaluate(() => { const b = document.querySelector("[data-lights-switch]"), look = () => getComputedStyle(document.querySelector(".sign")).backgroundColor, was = look(); b.click(); const off = look(), said = b.textContent.trim(); b.click(); return { was, off, said, back: look() }; });
  ok(lamp.off !== lamp.was && lamp.back === lamp.was && /lights on/i.test(lamp.said), `${tag} the light switch works and says what it does`, JSON.stringify(lamp));

  // Colours of the Theme Manager, on this page only
  const colours = await p.evaluate(async () => {
    const sign = () => getComputedStyle(document.querySelector("#days .sign")).backgroundColor, key = () => getComputedStyle(document.documentElement).getPropertyValue("--c").trim().toUpperCase(), bar = () => document.querySelector('meta[name="theme-color"]').content.toUpperCase(), was = sign(), wasBar = bar();
    await window.UGTheme.load("monochrome-modular", { tokens: { bg: "#FFFFFF", ink: "#000000", accent: "#B00020" }, version: "check" });
    const own = sign(), ownKey = key(), ownBar = bar();
    await window.UGTheme.load("monochrome-modular", { version: "check" });
    return { was, own, ownKey, ownBar, back: sign(), barBack: bar() === wasBar, left: document.documentElement.style.cssText.includes("--ug-") };
  });
  ok(colours.own === "rgb(255, 255, 255)" && colours.ownKey === "#B00020" && colours.ownBar === "#FFFFFF" && colours.back === colours.was && colours.barBack && !colours.left, `${tag} saved colours are used for the signs and the news floor, nothing is left behind`, JSON.stringify(colours));
  ok(errs.length === 0, `${tag} no script or CSP errors`, errs.slice(0, 4).join(" | "));
  await ctx.close();
}
await b.close();
console.log(`\nFIVE FLOORS DOWN: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
