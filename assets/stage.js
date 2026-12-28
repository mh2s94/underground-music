// UNDERGROUND: the stage (docs/DESIGN.md). One piece of liquid metal stands on every page and takes the shape of
// the place you are in. Here is where it stands, how it moves, the drop of it in the dock, the opening, and the way
// one page turns into the next. Nothing here knows about stories, songs or accounts: assets/site.js says what to
// show. Without WebGL a still picture of the metal takes its place; with "reduce motion" nothing flows or slides.
(() => {
  "use strict";
  const doc = document, root = doc.documentElement, $ = (id) => doc.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)"), calm = () => still.matches;
  const REV = "m1", OUT = "cubic-bezier(.22,1,.36,1)", smooth = (t) => t * t * t * (t * (6 * t - 15) + 10), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- The metal ------------------------------------------------------------------------------------
  // Three sizes: "full" = a page of the dock, big, above the title. "low" = search, account, one band: small, beside
  // the title. "read" = a story: a drop that rolls along the edge of the bar while you read.
  const TURN = { drop: [0, 0, 1], news: [.46, .12, .97], bands: [-.52, .06, 1.1], radio: [.24, .02, .92], charts: [.5, .2, .98], menu: [-.46, .18, 1.02], search: [.42, .12, 1], person: [.4, .1, 1], cross: [.46, .16, 1] }; // yaw, pitch, size
  let metal = $("metal") && window.Metal ? window.Metal($("metal"), { steps: 60 }) : null; const cv = $("metal"), M = metal && metal.st, fixedQ = window.__metalQ; // a test may ask for a fixed sharpness
  const at = { shape: "drop", size: "full", part: 1, since: 0, yaw: .46, pitch: .12, x: 0, y: 0, r: 0, snap: true, slide: 0, spin: 0, speed: 0, ripple: 0, loud: 0, held: false };
  let before = false; try { before = sessionStorage.getItem("ug_seen") === "1"; sessionStorage.setItem("ug_seen", "1"); } catch { /* then every visit is the first one */ }
  let opened = !metal || calm() || before; // the opening is for the first visit in a tab; everybody else goes straight in
  root.classList.add(opened ? "open" : "opening"); if (!metal) root.classList.add("no-metal"); else { M.a = M.b = metal.SHAPES.drop; M.m = 0; }

  function spot() { // the middle of the metal and its size, in pixels of the canvas
    const W = cv.clientWidth, H = cv.clientHeight, s = TURN[at.shape][2];
    if (at.size === "read") return [W / 2, H / 2, W * .5];
    if (at.size === "low" && !wide.matches) return [W - 90, 130, 64 * s];
    if (wide.matches) return [W / 2, H * .545, .375 * Math.min(W, H) * s];
    const top = 62, low = H - (doc.body.dataset.view === "home" ? 28 : 12); return [W / 2, (top + low) / 2, Math.min((low - top) / 2, W * .36) * s]; // between the buttons at the top and the title
  }
  function become(shape, size) {
    const flat = size === "read" || at.size === "read"; at.size = size; if (flat) at.snap = true; // another canvas: stand there at once
    if (!metal) { root.style.setProperty("--still", `url(/assets/metal/${shape}.webp?v=${REV})`); return; }
    if (shape !== at.shape) { if (at.part >= .5) M.a = metal.SHAPES[at.shape]; M.b = metal.SHAPES[shape]; at.shape = shape; at.part = 0; at.since = performance.now(); }
    if (size === "read") { M.a = M.b; M.m = 0; at.part = 1; } // too small to watch it change
    dirty = true;
  }
  function lose() { // this phone cannot draw it after all: the still pictures take over
    metal = null; root.classList.add("no-metal"); cv.style.transform = ""; if (opened) { become(at.shape, at.size); return; }
    opened = true; root.classList.remove("opening"); root.classList.add("open"); become(told.shape || "news", told.size || "full"); fit();
  }
  const ripple = (v) => { at.ripple = Math.min(.55, at.ripple + v); };
  function colour() { const m = getComputedStyle(root).getPropertyValue("--accent").trim().match(/^#([\da-f]{6})$/i); if (metal && m) { const n = parseInt(m[1], 16); M.c = [n >> 16, n >> 8 & 255, n & 255].map((v) => Math.pow(v / 255, 2.2)); dirty = true; } } // chrome by default, or the colour chosen in the Theme Manager

  let there = false, last = 0, q = fixedQ || Math.min(1.5, window.devicePixelRatio || 1), most = 2, slow = false, drawn = 0, n = 0, sum = 0, dirty = true, touched = 0, level = null;
  function frame(t) {
    const can = metal.ready(); if (can === null) { lose(); return; } requestAnimationFrame(frame); if (!can) { last = t; return; } // its shader is still being built
    if (!there) { there = true; if (opened && !calm()) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: OUT }); }
    if (t - last < 10) return; // a screen of 120 Hz is drawn 60 times: the phone stays cool
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (doc.hidden) return;
    const loud = level ? level() : 0; at.loud += (loud - at.loud) * (loud > at.loud ? .4 : .2);
    const stays = !opened || at.size === "read" || (wide.matches && doc.body.dataset.view !== "home"); if (!stays && window.scrollY > cv.offsetHeight) return;
    const quiet = at.part >= 1 && !at.held && at.ripple < .04 && at.loud < .02 && !at.snap;
    if (calm() && !dirty) return;
    if (quiet && ((slow && t - drawn < 110) || (t - touched > 15000 && t - drawn < 30))) return; // nothing happens: fewer pictures
    drawn = t; dirty = false;
    // shape and place
    const [yaw, pitch] = TURN[at.shape], [x, y, r] = spot(), k = at.snap || calm() ? 1 : 1 - Math.exp(-dt * 5); at.snap = false;
    if (at.part < 1) { at.part = calm() ? 1 : Math.min(1, (t - at.since) / 1050); M.m = smooth(at.part); if (at.part >= 1) { M.a = M.b; M.m = 0; } }
    at.yaw += (yaw - at.yaw) * k; at.pitch += (pitch - at.pitch) * k; at.x += (x - at.x) * k; at.y += (y - at.y) * k; at.r += (r - at.r) * k;
    at.ripple *= Math.exp(-dt * 2.6); at.speed *= Math.exp(-dt * 3.2); at.spin += at.speed * dt; if (!at.held) at.spin += (Math.round(at.spin / Math.PI) * Math.PI - at.spin) * (1 - Math.exp(-dt * 2.4));
    if (!calm()) M.t += dt * (1 + at.ripple * 1.4);
    const W = cv.clientWidth, H = cv.clientHeight, w = Math.max(24, Math.round(W * q)), h = Math.max(24, Math.round(H * q)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    let grow = 1; if (!opened && !calm()) { grown += (load - grown) * (1 - Math.exp(-dt * (load < 1 ? 3.4 : 5.4))); grow = .1 + .52 * smooth(clamp(grown, 0, 1)) + .012 * Math.sin(t / 90); } else if (growing) { const p = clamp((t - growing.t) / 1000, 0, 1); grow = growing.from + (1 - growing.from) * smooth(p); if (p >= 1) growing = null; }
    lastGrow = grow;
    M.w = calm() ? 0 : Math.min(1, Math.sin(Math.PI * at.part) * .85 + at.ripple); M.l = at.loud;
    M.vx = at.yaw + at.spin + at.slide + .16 * Math.sin(M.t * .55); M.vy = at.pitch + .05 * Math.sin(M.t * .42) + (stays ? 0 : Math.min(.5, window.scrollY / 900));
    M.s = Math.max(.01, at.r * grow / (.375 * Math.min(W, H))); M.ox = at.x / W - .5; M.oy = .5 - at.y / H; metal.draw();
    // as sharp as this phone can draw it without losing its breath
    if (!fixedQ && !calm() && opened) { sum += dt; if (++n >= 36) { const ms = sum / n * 1000; n = sum = 0; if (slow) return; if (ms > 21 && q > .7) { most = Math.max(.7, q - .1); q = Math.max(.7, q - .2); } else if (ms > 26 && metal.lighter()) { /* the light version from here on */ } else if (ms > 34) { slow = true; q = .55; } else if (ms < 17.4 && q < Math.min(most, window.devicePixelRatio || 1)) q += .05; } }
  }
  for (const e of ["pointerdown", "scroll", "keydown"]) addEventListener(e, () => { touched = performance.now(); }, { passive: true, capture: true });
  addEventListener("resize", () => { dirty = true; at.snap = true; dockTo(here, true); });
  still.addEventListener?.("change", () => { dirty = true; });

  // A finger on the metal turns it, and it ripples
  const grab = $("grab"); let px = 0, pt = 0;
  if (grab && metal) {
    grab.addEventListener("pointerdown", (e) => { at.held = true; px = e.clientX; pt = e.timeStamp; if (!calm()) ripple(.35); grab.setPointerCapture?.(e.pointerId); });
    grab.addEventListener("pointermove", (e) => { if (!at.held) return; const d = e.clientX - px, w = Math.max(8, e.timeStamp - pt); px = e.clientX; pt = e.timeStamp; at.spin += d * .011; at.speed = d * .011 / w * 1000; dirty = true; });
    for (const e of ["pointerup", "pointercancel"]) grab.addEventListener(e, () => { at.held = false; });
  }

  // ---- The drop in the dock: it stretches to the button that was chosen -------------------------------
  const dock = $("dockNav"), path = dock && dock.querySelector(".drop path"), D = { a: 0, b: 0, va: 0, vb: 0, to: 0, on: false }, Y = 29, R = 21.5; let here = "";
  const middle = (key) => { const b = dock.querySelector(`[data-to="${key}"]`); return b ? b.offsetLeft + b.offsetWidth / 2 : 0; };
  function drawDrop() {
    const d = Math.abs(D.b - D.a), g = Math.min(1, d / 130), ra = R * (1 - .55 * g), rb = R * (1 - .64 * g * (1 - g)), disc = (x, r) => `M${x - r} ${Y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    if (d < .6) { path.setAttribute("d", disc(D.b, R)); return; }
    const left = D.a < D.b, x1 = left ? D.a : D.b, r1 = left ? ra : rb, x2 = left ? D.b : D.a, r2 = left ? rb : ra, neck = Math.min(r1, r2) * (1 - g * 1.12), m = (x1 + x2) / 2;
    path.setAttribute("d", neck > .8 ? `M${x1} ${Y - r1}Q${m} ${Y - neck} ${x2} ${Y - r2}A${r2} ${r2} 0 0 1 ${x2} ${Y + r2}Q${m} ${Y + neck} ${x1} ${Y + r1}A${r1} ${r1} 0 0 1 ${x1} ${Y - r1}Z` : disc(x1, r1) + disc(x2, r2)); // stretched too far it breaks in two
  }
  function dockTo(key, now) {
    if (!dock) return; here = key; const to = middle(key); path.style.opacity = to ? 1 : 0; if (!to) return; D.to = to;
    if (now || calm() || !opened) { D.a = D.b = to; D.va = D.vb = 0; drawDrop(); return; }
    if (D.on) return; D.on = true; let t0 = performance.now();
    requestAnimationFrame(function move(t) {
      const h = Math.min(.032, Math.max(0, t - t0) / 1000 || .016) / 4; t0 = t;
      for (let i = 0; i < 4; i++) { D.vb += ((D.to - D.b) * 330 - D.vb * 29) * h; D.b += D.vb * h; D.va += ((D.to - D.a) * 120 - D.va * 19) * h; D.a += D.va * h; }
      drawDrop(); if (Math.abs(D.to - D.a) + Math.abs(D.to - D.b) + Math.abs(D.va) * .02 < .4) { D.a = D.b = D.to; D.on = false; drawDrop(); } else requestAnimationFrame(move);
    });
  }

  // ---- Titles -----------------------------------------------------------------------------------------
  // Word by word, line by line, they rise from behind their own edge. Then they are plain text again.
  let risen = [];
  const settle = () => { for (const [h, text] of risen) { h.textContent = text; h.removeAttribute("aria-label"); } risen = []; };
  function rise(h, delay = 0) {
    settle(); if (!h || calm() || !h.textContent.trim()) return; const text = h.textContent.trim(); h.setAttribute("aria-label", text.replace(/\u2060/g, "")); h.textContent = "";
    for (const word of text.split(/\s+/)) { const k = doc.createElement("span"), s = doc.createElement("span"); k.className = "k"; k.setAttribute("aria-hidden", "true"); s.textContent = word; k.append(s); h.append(k, " "); }
    let y = null, line = -1; for (const k of h.querySelectorAll(".k")) { if (y === null || Math.abs(k.offsetTop - y) > 6) { y = k.offsetTop; line++; } k.style.setProperty("--l", line); k.style.setProperty("--d", delay + "ms"); }
    risen.push([h, text]); const mine = risen; setTimeout(() => { if (mine === risen) settle(); }, delay + line * 55 + 1000);
  }
  // The titles of the front page fill the room between the metal and the dock, on a screen of any height
  function fit() {
    const slides = doc.querySelectorAll(".slide"), first = slides[0]?.querySelector("h2"); if (!first || !first.offsetWidth) return;
    if (wide.matches || innerWidth >= 720) { slides.forEach((s) => s.style.removeProperty("--fs")); return; }
    const top = first.getBoundingClientRect().top + window.scrollY, edge = innerHeight - $("dock").offsetHeight + 14, room = Math.max(118, edge - top - 86 - (innerHeight > 700 ? 24 : 0));
    for (const s of slides) { const h = s.querySelector("h2"); let f = Math.min(72, Math.round(76 * innerWidth / 407)); s.style.setProperty("--fs", f + "px"); while (f > 28 && (h.offsetHeight > room || h.scrollWidth > h.clientWidth + 1)) { f -= f > 48 ? 2 : 1; s.style.setProperty("--fs", f + "px"); } }
  }
  function fitWord(h) { // the longest word of a title must fit beside the metal
    if (!h || !h.offsetWidth) return; h.style.fontSize = ""; let f = parseFloat(getComputedStyle(h).fontSize); while (f > 30 && h.scrollWidth > h.clientWidth + 1) { f -= 2; h.style.fontSize = f + "px"; }
  }
  let width = innerWidth; addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; fit(); doc.querySelectorAll(".view:not([hidden]) .low h1").forEach(fitWord); });

  // The five stories at the top: a swipe turns the metal by half a turn
  function slider(el, dots) {
    let w = el.clientWidth, k = 0; at.slide = 0; const marks = [...dots.children];
    el.addEventListener("scroll", () => {
      const x = el.scrollLeft / (w || el.clientWidth), v = Math.abs(x * Math.PI - at.slide); at.slide = calm() ? Math.round(x) * Math.PI : x * Math.PI; if (!calm()) ripple(v * .1); dirty = true; const i = Math.round(x);
      if (i !== k) { k = i; marks.forEach((m, j) => m.classList.toggle("on", j === k)); [...el.children].forEach((s, j) => { s.inert = j !== k; }); }
    }, { passive: true });
    [...el.children].forEach((s, j) => { s.inert = j !== 0; }); addEventListener("resize", () => { w = el.clientWidth; });
    const go = (d) => { const last = el.children.length - 1, to = k + d > last ? 0 : k + d < 0 ? last : k + d; el.scrollTo({ left: to * el.clientWidth, behavior: calm() ? "auto" : "smooth" }); return to; };
    el.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(e.key === "ArrowRight" ? 1 : -1); } });
    return go;
  }

  // ---- One page turns into the next --------------------------------------------------------------------
  // The page fades within 140 ms and the next one rises. A story opened from its photograph grows out of it.
  let turn = 0;
  const halt = () => { turn++; $("main").classList.remove("leaving", "fading"); }; // Back was pressed: forget what was about to come
  function swap(change, shot) {
    const mine = ++turn, main = $("main"); if (calm() || !opened || doc.hidden || !main.animate) { main.classList.remove("leaving", "fading"); change(); return; }
    const seen = shot && shot.complete && shot.naturalWidth > 1 && shot.getBoundingClientRect(), ghost = seen && seen.width > 20 && seen.bottom > 0 && seen.top < innerHeight ? doc.createElement("img") : null;
    if (ghost) { ghost.src = shot.currentSrc || shot.src; ghost.alt = ""; ghost.className = "ghost"; Object.assign(ghost.style, { width: seen.width + "px", height: seen.height + "px", transform: `translate(${seen.left}px,${seen.top}px)` }); doc.body.append(ghost); }
    main.classList.add(ghost ? "fading" : "leaving");
    setTimeout(() => {
      if (mine !== turn) { ghost?.remove(); return; }
      change(); main.classList.remove("leaving", "fading"); if (!ghost) return;
      const to = doc.querySelector(".view:not([hidden]) .lead"), box = to && to.getBoundingClientRect(); if (!box || !box.width) { ghost.remove(); return; }
      const big = to.querySelector("img"); if (big) big.style.visibility = "hidden"; Object.assign(ghost.style, { width: box.width + "px", height: box.height + "px" });
      const done = () => { if (big) big.style.visibility = ""; if (to.isConnected) to.style.background = `url("${ghost.src}") center / cover`; ghost.remove(); }; // the large picture comes in over the small one
      ghost.animate([{ transform: `translate(${seen.left}px,${seen.top}px) scale(${seen.width / box.width},${seen.height / box.height})`, borderRadius: "28px", filter: "grayscale(1) contrast(1.12)" }, { transform: `translate(${box.left}px,${box.top}px) scale(1)`, borderRadius: getComputedStyle(to).borderRadius, filter: "grayscale(0) contrast(1)" }], { duration: 560, easing: OUT, fill: "both" }).finished.then(done, done);
    }, ghost ? 90 : 140);
  }
  let told = {}; // what the site asked for before the opening was over
  function show({ shape, size, dock: key }, how) { // how: see paint() in assets/site.js
    if (cv) cv.style.transform = ""; settle(); // first of all: a wide canvas pushed to the right would make the page wider than the screen
    const s = $("slides"); root.dataset.size = size; root.dataset.how = how; at.slide = s && s.clientWidth ? Math.round(s.scrollLeft / s.clientWidth) * Math.PI : 0;
    dockTo(key, how !== "push");
    if (!opened) { told = { shape, size }; cv.style.transform = middleOfScreen(); return; }
    if (how === "push" && size !== "read" && !calm()) ripple(.2); become(shape, size);
    if (how === "boot" && metal) { M.a = M.b; M.m = 0; at.part = 1; at.snap = true; }
  }
  // Reading: the drop rolls along the edge of the bar, from the first word of the story to the last
  let line = null;
  function read() {
    if (at.size !== "read" || !opened) return; const text = doc.querySelector(".view:not([hidden]) .prose"); if (!text) return;
    const b = text.getBoundingClientRect(), p = clamp(window.scrollY / Math.max(1, window.scrollY + b.bottom - innerHeight * .8), 0, 1), way = innerWidth - 28;
    line = line || doc.querySelector("#bar i"); if (line) line.style.transform = `scaleX(${p.toFixed(4)})`; if (cv) cv.style.transform = `translate3d(${(p * way).toFixed(1)}px,0,0)`; at.slide = -p * innerWidth / 14; dirty = true;
  }
  addEventListener("scroll", read, { passive: true });

  // ---- The opening ----------------------------------------------------------------------------------------
  // While the site loads a drop of metal grows with what has arrived. Then it becomes the shape of the page, the
  // title rises, and one drop falls into the dock. Whoever has been here in this tab goes straight in.
  let load = .15, grown = 0, growing = null, lastGrow = 1;
  const progress = (v) => { load = Math.max(load, clamp(v, 0, 1)); };
  function middleOfScreen() { const r = cv.getBoundingClientRect(); return `translate3d(${innerWidth / 2 - r.left - r.width / 2}px,${innerHeight * .46 - r.top - r.height * .545}px,0)`; }
  if (metal) { if (!opened) cv.style.transform = middleOfScreen(); requestAnimationFrame(frame); }
  function fall() { // out of the metal, past the title, into the dock
    const x = middle(here), box = dock.getBoundingClientRect(), from = $("grab").getBoundingClientRect().bottom - box.top - 40, dx = (wide.matches ? innerWidth * .73 : innerWidth / 2) - box.left - x, o = `${x}px ${Y}px`; if (!x) return;
    path.parentElement.animate([{ transform: `translate(${dx}px,${from - 26}px) scale(.04)`, transformOrigin: o, easing: "cubic-bezier(.3,0,.5,1)" }, { transform: `translate(${dx}px,${from}px) scale(.86,1)`, transformOrigin: o, offset: .24, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: "translate(0,0) scale(.92,1.06)", transformOrigin: o, offset: .66, easing: "cubic-bezier(.2,.9,.3,1)" },
      { transform: "translate(0,3px) scale(1.16,.8)", transformOrigin: o, offset: .77, easing: "cubic-bezier(.3,0,.4,1)" }, { transform: "translate(0,-1px) scale(.95,1.07)", transformOrigin: o, offset: .89 }, { transform: "none", transformOrigin: o }], { duration: 900, delay: 260, fill: "backwards" });
  }
  async function open() {
    if (opened) { read(); return; } const free = () => { root.classList.remove("opening"); root.classList.add("open"); };
    progress(1); for (let i = 0; i < 40 && metal && !there; i++) await wait(50); for (let i = 0; i < 9 && metal && grown < .9; i++) await wait(80); if (opened) return;
    const from = cv.style.transform, { shape = "news", size = "full" } = told; growing = { from: lastGrow, t: performance.now() }; opened = true;
    if (size === "read") { // straight to a story: the drop leaves, and waits at the edge of the bar
      await cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished.catch(() => {}); growing = null; cv.style.transform = ""; free(); become(shape, size); cv.getAnimations().forEach((a) => a.cancel()); rise(doc.querySelector(".view:not([hidden]) h1.caps"), 60); read(); return;
    }
    cv.style.transform = ""; become(shape, size); ripple(.5); const way = cv.animate([{ transform: from }, { transform: "none" }], { duration: 1050, easing: "cubic-bezier(.7,0,.15,1)" });
    await wait(620); free(); fit();
    rise(doc.querySelector(".view:not([hidden]) .slide h2") || doc.querySelector(".view:not([hidden]) h1.caps"));
    const come = (list, y, delay, step) => list.forEach((e, i) => e.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }], { duration: 620, delay: delay + i * step, easing: OUT, fill: "backwards" }));
    come([...$("top").children], -14, 120, 60); come([...doc.querySelectorAll(".slide:first-child .meta,.slide:first-child .keys>*,.dots")], 16, 240, 55);
    dock.animate([{ transform: "translateY(130px)" }, { transform: "none" }], { duration: 760, easing: OUT, fill: "backwards" }); fall(); await way.finished.catch(() => {});
  }

  window.Stage = Object.freeze({
    calm, show, swap, halt, rise, fit, fitWord, slider, ripple, read, colour, progress, open, get opened() { return opened; },
    listen(f) { level = f; } // how loud the song is right now, 0 to 1
  });
})();
