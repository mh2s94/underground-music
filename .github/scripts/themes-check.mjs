// Liquid Metal in a real browser (read-only: nothing is saved, sent or posted). On a desktop and a phone: the
// opening ends, five titles and the cards of several days are there, the metal stands on the page, every page opens
// without sideways scrolling, the five buttons of the dock are in reach and carry their names, whatever can be
// pressed is big enough and has a name, the keyboard is never lost, the menu holds every place, stories open and Back
// returns to the same spot, colours of the Theme Manager are used and leave nothing behind, and there are no script
// or CSP errors.
// usage: node .github/scripts/themes-check.mjs <base-url>
//        (needs: npm i playwright && npx playwright install chromium)
import { chromium } from "playwright";

const BASE = (process.argv[2] || "").replace(/\/+$/, "");
if (!BASE) { console.error("usage: themes-check.mjs <base-url>"); process.exit(2); }
const VIEWS = ["home", "articles", "bands", "music", "charts", "menu", "about", "account"], SHOWS = { articles: "search" };
let fail = 0, pass = 0;
const ok = (c, msg, info = "") => { if (c) pass++; else fail++; console.log((c ? "PASS  " : "FAIL  ") + msg + (c ? "" : "  — " + info)); };

const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 860, tag: "desktop" }, { width: 390, height: 844, tag: "phone", mobile: true }, { width: 360, height: 740, tag: "phone, less motion", mobile: true, calm: true }]) {
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile, reducedMotion: vp.calm ? "reduce" : "no-preference" });
  await ctx.addInitScript(() => { window.__metalQ = 0.3; }); // this machine has no graphics card: draw the metal small
  const p = await ctx.newPage(), errs = [], tag = `[${vp.tag}]`;
  p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/^Failed to load resource|cloudflareinsights\.com|^Permissions policy violation: compute-pressure/.test(m.text())) errs.push(m.text()); });
  const until = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.evaluate(fn)) return true; await p.waitForTimeout(100); } return false; };

  await p.goto(BASE + "/", { waitUntil: "load" });
  ok(await until(() => document.documentElement.classList.contains("open") && !document.documentElement.classList.contains("opening")), `${tag} the opening ends and gives the page free`);
  ok(await until(() => window.UG && window.UG.articles.length > 0 && document.querySelectorAll(".slide").length === 5 && document.querySelectorAll("#days .rail").length > 1 && document.querySelectorAll("#days .card a").length > 4), `${tag} five titles and the cards of several days are there`);
  const metal = await p.evaluate(() => { const c = document.getElementById("metal"), still = document.documentElement.classList.contains("no-metal"); return { still, ok: c.clientWidth > 200 && (still ? /assets\/metal\/news\.webp/.test(getComputedStyle(c).backgroundImage) : c.width > 24) }; });
  ok(metal.ok, `${tag} the metal stands on the page (${metal.still ? "a still picture: this browser has no WebGL" : "drawn"})`);
  const st = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, fb: document.documentElement.getAttribute("data-theme-fallback"), ids: window.UGTheme.themes().map((t) => t.id) }));
  ok(st.theme === "monochrome-modular" && !st.fb && st.ids.length === 1, `${tag} the one theme is active without fallback`, JSON.stringify(st));

  // The first screen, in the window sizes that phone browsers leave between their bars
  await p.waitForTimeout(1500); // the buttons have risen into their places
  if (vp.mobile) {
    const bent = [], late = [];
    for (const [w, h] of [[360, 640], [375, 667], [390, 664], [393, 727], [407, 780], [430, 800]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const box = (e) => (typeof e === "string" ? document.querySelector(e) : e).getBoundingClientRect(), tops = [...document.querySelectorAll("#top > *")].filter((e) => e.offsetWidth).map(box), edge = box("#dockNav").top;
        const title = box(".slide:not([inert]) h2"), read = document.querySelector(".slide:not([inert]) .btn.main"), q = box(read);
        return { row: tops.every((t) => Math.abs(t.top + t.height / 2 - tops[0].top - tops[0].height / 2) < 3) && tops[tops.length - 1].right <= innerWidth, story: title.top > tops[0].bottom && q.bottom <= edge && read.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)) };
      });
      if (!r.row) bent.push(`${w}×${h}`); if (!r.story) late.push(`${w}×${h}`);
    }
    await p.setViewportSize({ width: vp.width, height: vp.height });
    ok(!bent.length, `${tag} the name, search and sign in stand in one row at every width`, bent.join(", "));
    ok(!late.length, `${tag} the first title and its button are on the first screen`, late.join(", "));
  }

  for (const v of VIEWS) {
    await p.evaluate((v) => window.UG.actions.go("/" + v), v);
    await until(`document.body.dataset.view === "${SHOWS[v] || v}"`, 5000); await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const over = document.documentElement.scrollWidth - innerWidth, shown = [...document.querySelectorAll(".view")].filter((e) => !e.hidden);
      const vis = (e) => { const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 0 && q.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[inert], .sr, .skip"); };
      const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.innerText || e.textContent || "").trim();
      return { view: window.UG.view, over, shown: shown.length, h1: document.querySelectorAll(".view:not([hidden]) h1").length,
        unnamed: [...document.querySelectorAll("button, a[href], [role=button]")].filter(vis).filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 80)),
        tiny: innerWidth < 1000 ? [...document.querySelectorAll(".btn, .row, .tile, #dockNav a, select, .field input, .find")].filter(vis).filter((e) => { const q = e.getBoundingClientRect(); return q.height < 44 || q.width < 43; }).map((e) => (e.textContent.trim() || e.id || e.className).slice(0, 30)) : [],
        unlabelled: [...document.querySelectorAll("input, select, textarea")].filter(vis).filter((e) => !e.labels?.length && !e.getAttribute("aria-label")).map((e) => e.outerHTML.slice(0, 80)) };
    });
    ok(r.view === (SHOWS[v] || v) && r.shown === 1 && r.h1 === 1, `${tag} ${v} opens, alone and with one main heading`, JSON.stringify(r));
    ok(r.over <= 1, `${tag} ${v} has no sideways scrolling`, r.over + "px");
    ok(!r.unnamed.length && !r.unlabelled.length, `${tag} ${v}: every control has a name`, JSON.stringify([...r.unnamed, ...r.unlabelled].slice(0, 4)));
    ok(!r.tiny.length, `${tag} ${v}: every button is big enough for a thumb`, r.tiny.slice(0, 5).join(", "));
  }
  const places = await p.evaluate(() => [...document.querySelectorAll("#dockNav a")].filter((a) => { const q = a.getBoundingClientRect(), at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return q.bottom <= innerHeight + 1 && a.contains(at); }).map((a) => a.textContent.trim()));
  ok(places.join() === "News,Bands,Radio,Charts,Menu", `${tag} the five buttons of the dock are in reach and carry their names`, places.join(", "));
  await p.evaluate(() => document.querySelector('#dockNav [data-to="menu"]').click()); await until(`document.body.dataset.view === "menu"`, 5000); await p.waitForTimeout(900);
  const menu = await p.evaluate(() => { const t = [...document.querySelectorAll("#view-menu .tile")].filter((e) => e.offsetWidth); return { n: t.length, lit: document.querySelector("#dockNav a[aria-current=page]")?.textContent.trim(), below: t.filter((e) => e.getBoundingClientRect().bottom > innerHeight).length }; });
  ok(menu.n >= 10 && menu.lit === "Menu" && (!vp.mobile || !menu.below), `${tag} the menu holds every place, all on one screen`, JSON.stringify(menu));

  // What the keyboard reaches is on screen and not behind the dock
  await p.evaluate(() => window.UG.actions.go("/bands")); await p.waitForTimeout(1200);
  const hidden = [];
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab"); await p.waitForTimeout(40);
    const h = await p.evaluate(() => { const e = document.activeElement, r = e?.getBoundingClientRect(); if (!e || e === document.body || !r.width) return ""; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return at && (e.contains(at) || at.contains(e)) ? "" : e.textContent.trim().slice(0, 24) || e.id; });
    if (h) hidden.push(h);
  }
  ok(!hidden.length, `${tag} the keyboard never lands behind the dock`, hidden.slice(0, 5).join(", "));

  // A story, and back to the same spot
  await p.evaluate(() => window.UG.actions.go("/home")); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelectorAll("#days .rail")[1].scrollIntoView({ block: "center" })); await p.waitForTimeout(600);
  const spot = await p.evaluate(() => scrollY);
  await p.evaluate(() => document.querySelectorAll("#days .rail")[1].querySelector(".card a").click());
  const opened = await until(() => window.UG.view === "article" && !!document.querySelector("#readerTitle"), 8000);
  ok(opened && await p.evaluate(() => scrollY < 5 && /^\/a\//.test(location.pathname) && document.querySelectorAll(".prose p").length > 0), `${tag} a story opens from the top with its own address`);
  await p.waitForTimeout(900); await p.goBack(); await until(() => window.UG.view === "home", 5000); await p.waitForTimeout(700);
  const back = await p.evaluate(() => scrollY);
  ok(Math.abs(back - spot) < 8, `${tag} Back returns to the same spot`, `${spot} → ${back}`);

  // Colours of the Theme Manager, on this page only
  const colours = await p.evaluate(async () => {
    const page = () => getComputedStyle(document.body).backgroundColor, button = () => { const e = document.querySelector(".slide:not([inert]) .btn.main"), s = getComputedStyle(e); return s.backgroundColor + " / " + s.color; }, bar = () => document.querySelector('meta[name="theme-color"]').content.toUpperCase(), rest = () => new Promise((r) => setTimeout(r, 600));
    const was = [page(), button(), bar()];
    await window.UGTheme.load("monochrome-modular", { tokens: { bg: "#101820", ink: "#F2F2F2", accent: "#B00020" }, version: "check" }); await rest();
    const own = [page(), button(), bar()];
    await window.UGTheme.load("monochrome-modular", { version: "check" }); await rest();
    return { was, own, back: [page(), button(), bar()], left: document.documentElement.style.cssText.includes("--ug-") };
  });
  ok(colours.own.join("|") === "rgb(16, 24, 32)|rgb(176, 0, 32) / rgb(255, 255, 255)|#101820" && colours.back.join("|") === colours.was.join("|") && !colours.left, `${tag} saved colours are used for the page and its main button, nothing is left behind`, JSON.stringify(colours));
  ok(errs.length === 0, `${tag} no script or CSP errors`, errs.slice(0, 4).join(" | "));
  await ctx.close();
}
await b.close();
console.log(`\nLIQUID METAL: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
