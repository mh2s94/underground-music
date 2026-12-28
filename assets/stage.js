/* UNDERGROUND: the stage. Everything that is drawn or moves on the public site.
     Stage.mount(root)       draws the logos ([data-logo]) and photographs ([data-print]) inside root
     Stage.level             how readable the logos are, 0 (plain letters) to 11 (nobody can read them)
     Stage.rope(canvas)      a barbed line that grows thorns; used by the control and the player
     Stage.turn(paper, fn)   page change: two halves of the next paper run into each other, then fn()
     Stage.beat(clock, id)   the thorns of the playing band pulse; clock() is the time in the song
     Stage.progress(0…1), Stage.open()   the opening: the logo grows while the site loads
   Needs assets/thorns.js. assets/vendor/theatre-core.js (Theatre.js) plays the opening and the
   masthead; without it, or with reduced motion, the site simply opens. */
(() => {
  "use strict";
  const T = window.Thorns, doc = document, root = doc.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!root.dataset.day) root.dataset.day = new Date().getDay(); // pages without the theme runtime (privacy, terms, unsubscribe)
  let slow = false; // a phone that cannot keep up: see tick()
  const ratio = () => Math.min(window.devicePixelRatio || 1, slow ? 1.75 : 2.5);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t));
  const colours = (el) => { const s = getComputedStyle(el); return { ink: s.getPropertyValue("--ink").trim() || "#111", ink2: s.getPropertyValue("--ink2").trim() || "#111", paper: s.getPropertyValue("--paper").trim() || "#fff" }; };
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16) || 0; return .2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255); };

  // ---- One clock for everything that moves ----------------------------------------------------
  // It also watches the pace. When most frames of a while come later than 25 a second, the logos that
  // follow are printed at once and a little coarser instead of growing, and scrolling stays light.
  const moving = new Set(); let raf = 0, before = 0, frames = 0, late = 0;
  const pace = (t) => { const d = t - before; before = t; if (slow || !opened || d <= 0 || d > 500) return; frames++; if (d > 40) late++; if (frames >= 30) { slow = late > 18; frames = late = 0; } };
  const tick = (t) => { raf = 0; pace(t); for (const m of moving) if (m(t)) moving.delete(m); if (moving.size) raf = requestAnimationFrame(tick); else before = 0; };
  const run = (fn) => { moving.add(fn); if (!raf) raf = requestAnimationFrame(tick); };

  // ---- The level --------------------------------------------------------------------------------
  const KEY = "ug_level", WORDS = ["Plain letters", "Opening act", "Local support", "Classic metal", "Thrash", "Death metal", "Still readable", "Squint", "Ask the drummer", "Black metal", "Only their mothers can read it", "Nobody can read this"];
  let level = matchMedia("(prefers-contrast: more)").matches ? 1 : 6;
  try { const v = localStorage.getItem(KEY); if (/^(\d|1[01])$/.test(v || "")) level = +v; } catch { /* private mode */ }
  const goal = () => level / 11;
  const room = () => root.style.setProperty("--wild", goal().toFixed(3)); room(); // the page makes room for longer thorns

  // ---- Logos ------------------------------------------------------------------------------------
  const made = new Map(); // the same name at the same shape is grown once
  function grown(name, o) {
    const key = [name, o.species, o.ratio, o.seed, o.lines, o.fine, o.reach].join("|");
    if (!made.has(key)) { if (made.size > 700) made.clear(); made.set(key, T.make(name, o)); }
    return made.get(key);
  }
  let growing = 0; const waiting = [];

  class Logo {
    constructor(el) {
      this.el = el; this.g = 0; this.near = false; this.seen = false; this.held = 0; this.push = 0;
      this.shape();
    }
    shape() {
      const d = this.el.dataset, wide = d.wide && matchMedia("(min-width: 760px), (min-aspect-ratio: 3/2)").matches;
      this.lg = grown(d.logo, { species: d.kind, reach: +d.reach || .5, ratio: +d.ratio || 2.4, seed: wide ? d.wideSeed : d.seed, lines: wide ? d.wide.split("|") : d.lines ? d.lines.split("|") : null, fine: "fine" in d });
      this.el.classList.toggle("is-typed", !this.lg);
      if (this.lg) this.el.style.aspectRatio = (this.lg.W / this.lg.H).toFixed(4);
      this.w = 0;
    }
    get rest() { return "level" in this.el.dataset ? +this.el.dataset.level / 11 : goal(); }
    // Size the canvas for the thorns of growth g. The box in the page is always that of the plain word.
    fit(g) {
      const w = this.el.clientWidth; if (!w || !this.lg) return false;
      const lg = this.lg, b = T.bounds(lg, clamp(g, .05, 1)), r = ratio(), x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h;
      if (!this.cv) { this.cv = doc.createElement("canvas"); this.cv.setAttribute("aria-hidden", "true"); this.el.append(this.cv); this.c = this.cv.getContext("2d"); }
      const k = this.k = w / lg.W, W = Math.ceil((x1 - x0) * k) + 1, H = Math.ceil((y1 - y0) * k) + 1;
      // The canvas starts on a whole pixel of the screen, otherwise the ink gets a soft edge
      const at = this.el.getBoundingClientRect(), d = window.devicePixelRatio || 1, snap = (v, o) => Math.floor((v + o) * d) / d - o, X = snap(x0 * k, at.left + scrollX), Y = snap(y0 * k, at.top + scrollY);
      this.w = w; this.fitG = g; this.x0 = X / k; this.y0 = Y / k;
      this.cv.width = Math.ceil(W * r); this.cv.height = Math.ceil(H * r); this.r = r;
      this.cv.style.cssText = `width:${W}px;height:${H}px;transform:translate(${X.toFixed(3)}px,${Y.toFixed(3)}px)`; // moved, not laid out: the page never shifts
      Object.assign(this, colours(this.el));
      return true;
    }
    draw(g) {
      this.g = g; const c = this.c; if (!c || !this.cv.width) return;
      const s = this.k * this.r, p = T.paths(this.lg, g, { lod: .5 / this.k, px: this.px, py: this.py, push: this.push });
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
      c.setTransform(s, 0, 0, s, -this.x0 * s, -this.y0 * s);
      c.fillStyle = this.ink2; c.fill(p.roots); c.fillStyle = this.ink; c.fill(p.letters);
      if (!this.shown) { this.shown = true; this.el.classList.add("is-drawn"); }
    }
    to(g, ms, done) {
      if (g > (this.fitG || 0) + .001) this.fit(g);
      if (calm.matches || !ms) { this.move = null; this.draw(g); if (done) done(); return; }
      const from = this.g; let t0 = 0; const me = this.move = (t) => {
        if (this.move !== me) return true;
        if (!t0) t0 = t; const q = clamp((t - t0) / ms, 0, 1); this.draw(from + (g - from) * outExpo(q));
        if (q >= 1) { this.move = null; if (done) done(); return true; }
      };
      run(me);
    }
    arrive() { // close to the screen: draw it, plain if it has not grown yet
      this.near = true; if (!this.lg || this.keep) return; // the logo of the opening is driven by the loading
      if (!this.fit(this.rest)) return;
      this.draw(this.seen || calm.matches ? this.rest : 0);
    }
    leave() { this.near = false; this.move = null; if (this.cv && !this.keep) { this.cv.width = 0; this.fitG = 0; } } // give the memory back
    show() {
      if (this.seen || !this.lg) return; this.seen = true; if (!this.near) this.arrive();
      waiting.push(this); next();
    }
    read(on) { // hold a logo to read it: the thorns pull back
      if (!this.lg || !this.cv) return; clearTimeout(this.held);
      this.to(on ? 0 : this.rest, on ? 170 : 420);
    }
  }
  function next() {
    while (growing < 3 && waiting.length) {
      const l = waiting.shift(); if (!l.near) continue;
      growing++; setTimeout(() => { growing--; next(); }, 260);
      l.to(l.rest, slow ? 0 : 950);
    }
  }

  const all = new Map(); // element → Logo or Print
  const nearby = new IntersectionObserver((es) => es.forEach((e) => { const o = all.get(e.target); if (!o) return; if (e.isIntersecting) o.arrive(); else if (o.near) o.leave(); }), { rootMargin: "80% 0px" });
  const onScreen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { all.get(e.target)?.show(); onScreen.unobserve(e.target); } }), { threshold: .3 });

  // ---- Photographs, cut into lines of ink -----------------------------------------------------------
  // Works on pictures from other sites too: nothing is read back from the canvas, only drawn.
  const tiles = new Map();
  function tile(kind, step) {
    const key = kind + step; if (tiles.has(key)) return tiles.get(key);
    const s = kind === "waves" ? step * 8 : step * 4, c = doc.createElement("canvas"); c.width = c.height = s;
    const x = c.getContext("2d"), im = x.createImageData(s, s), tri = (v) => Math.abs(((v % 1) + 1) % 1 - .5) * 2;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const u = i / step, v = j / step; let t;
      if (kind === "waves") t = tri(v + .62 * Math.sin(u / 8 * Math.PI * 2));
      else if (kind === "slant") t = tri(u + v);
      else if (kind === "upright") t = tri(u);
      else if (kind === "level") t = tri(v);
      else if (kind === "cross") t = (tri(u + v) + tri(u - v)) / 2;
      else if (kind === "back") t = tri(u - v);
      else t = (tri(u) + tri(v)) / 2;
      const n = (j * s + i) * 4; im.data[n] = im.data[n + 1] = im.data[n + 2] = t * 255; im.data[n + 3] = 255;
    }
    x.putImageData(im, 0, 0); tiles.set(key, c); return c;
  }
  const CUT = ["dots", "waves", "upright", "slant", "back", "level", "cross"]; // one pattern per weekday
  class Print {
    constructor(el) { this.el = el; el.classList.add("wait"); }
    arrive() {
      this.near = true; if (this.img) { this.draw(); return; }
      if (this.asked) return; this.asked = true;
      const im = new Image(); im.decoding = "async"; im.referrerPolicy = "no-referrer";
      im.onload = () => { if (im.naturalWidth < 121 && im.naturalHeight < 91) return this.gone(); this.img = im; if (this.near) this.draw(); }; // 120×90 is YouTube's "no thumbnail" picture
      im.onerror = () => this.gone(); im.src = this.el.dataset.print;
    }
    gone() { const host = this.el.closest(".has-print"); if (host) host.classList.remove("has-print"); this.el.remove(); all.delete(this.el); }
    show() {}
    leave() { this.near = false; if (this.cv) this.cv.width = 0; }
    draw() {
      const el = this.el, w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      const r = ratio(), W = Math.round(w * r), H = Math.round(h * r), c = this.cv || (this.cv = doc.createElement("canvas")), x = c.getContext("2d");
      c.width = W; c.height = H; if (!c.parentNode) { c.setAttribute("aria-hidden", "true"); el.append(c); }
      const { ink, ink2, paper } = colours(el), press = "ink" in el.dataset ? ink : ink2, dark = lum(paper) < lum(press), im = this.img;
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * (+el.dataset.zoom || 1.02), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
      const fill = (op, style, a) => { x.globalCompositeOperation = op; x.globalAlpha = a == null ? 1 : a; x.fillStyle = style; x.fillRect(0, 0, W, H); };
      x.imageSmoothingQuality = "high"; x.drawImage(im, (W - iw) / 2, (H - ih) * .42, iw, ih);
      fill("saturation", "#000");                                       // greys only
      fill("source-over", dark ? "#6a6a6a" : "#b9b9b9", .3);            // softer range, so lines never close up
      const v = x.createLinearGradient(0, 0, 0, H), edge = dark ? "0,0,0" : "255,255,255"; // lines run out at the top and bottom, no hard frame
      v.addColorStop(0, `rgba(${edge},1)`); v.addColorStop(.2, `rgba(${edge},0)`); v.addColorStop(.72, `rgba(${edge},0)`); v.addColorStop(1, `rgba(${edge},1)`);
      fill("source-over", v);
      const day = el.closest("[data-day]"), kind = CUT[day ? +day.dataset.day : 5], step = Math.max(4, Math.round((w > 700 ? 6.4 : 4.6) * r));
      x.globalCompositeOperation = "source-over"; x.globalAlpha = .5; x.fillStyle = x.createPattern(tile(kind, step), "repeat"); x.fillRect(0, 0, W, H);
      x.globalAlpha = 1; x.globalCompositeOperation = "overlay"; for (let i = 0; i < 5; i++) x.drawImage(c, 0, 0); // grey to pure black and white
      if (dark) { fill("multiply", press); fill("lighten", paper); } else { fill("multiply", paper); fill("lighten", press); }
      el.classList.remove("wait");
    }
  }

  function add(el, Kind) { if (all.has(el)) return; const o = new Kind(el); all.set(el, o); nearby.observe(el); if (Kind === Logo) onScreen.observe(el); }
  function mount(host) {
    host = host || doc;
    host.querySelectorAll("[data-logo]").forEach((el) => add(el, Logo));
    host.querySelectorAll("[data-print]").forEach((el) => add(el, Print));
    for (const el of all.keys()) if (!el.isConnected) { nearby.unobserve(el); onScreen.unobserve(el); all.delete(el); }
  }
  const logoOf = (el) => all.get(el);
  const redraw = (host) => { for (const [el, o] of all) if (o.near && (!host || host.contains(el))) { if (o instanceof Logo) { o.fitG = 0; if (o.fit(o.keep ? 1 : o.rest)) o.draw(o.keep ? o.g : o.seen ? o.rest : 0); } else o.img && o.draw(); } };

  // Hold a logo to read it. A mouse does it by pointing.
  const target = (e) => { const a = e.target.closest?.("a, button, h1"); const el = a && a.querySelector("[data-logo]:not([data-bend])"); return el ? all.get(el) : null; };
  let holding = null;
  const release = () => { if (holding) { holding.read(false); holding = null; } };
  doc.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const l = target(e); if (l === holding) return; release(); if (l) { holding = l; l.read(true); } });
  doc.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; const l = target(e); if (l) { holding = l; l.read(true); } }, { passive: true });
  ["pointerup", "pointercancel"].forEach((n) => doc.addEventListener(n, (e) => { if (e.pointerType !== "mouse") release(); }, { passive: true }));

  // The masthead leans away from a finger or a mouse.
  function bend(el) {
    const l = all.get(el); if (!l || !l.lg || calm.matches) return;
    let want = 0, tx = 0, ty = 0;
    const move = (t) => {
      if (l.move) return !want; // it is growing: leave it alone
      l.push += (want - l.push) * .14; l.px += (tx - l.px) * .22; l.py += (ty - l.py) * .22;
      if (!want && l.push < .4) { l.push = 0; if (l.cv.width) l.draw(l.g); return true; }
      if (l.cv.width) l.draw(l.g);
    };
    const at = (e) => { const b = el.getBoundingClientRect(); tx = (e.clientX - b.left) / l.k; ty = (e.clientY - b.top) / l.k; if (!want && l.push < .4) { l.px = tx; l.py = ty; } want = 30; run(move); };
    const host = el.closest("h1") || el;
    host.addEventListener("pointermove", at, { passive: true }); host.addEventListener("pointerdown", at, { passive: true });
    ["pointerleave", "pointerup", "pointercancel"].forEach((n) => host.addEventListener(n, () => { want = 0; }, { passive: true }));
  }

  // The song that plays moves the thorns of its band. The pulse follows the clock of the song and a tempo
  // taken from its id; it is not measured from the sound.
  let clock = null, tempo = 120, beating = false;
  const dancers = () => [...doc.querySelectorAll(".song.current [data-logo], #npArtist [data-logo]")].map((el) => all.get(el)).filter((l) => l && l.near && l.seen && l.cv && l.cv.width);
  function beat(fn, id) {
    clock = fn; tempo = 96 + T.hash(id || "") % 72; if (!fn || beating || calm.matches) return; beating = true; let last = 0;
    run((t) => {
      if (!clock) { beating = false; dancers().forEach((l) => l.to(l.rest, 500)); return true; }
      if (t - last < 38 || doc.hidden) return; last = t;
      const s = clock() * tempo / 60, hit = Math.exp(-(s % 1) * 4.6) * .22 + Math.exp(-(s / 4 % 1) * 9) * .16;
      for (const l of dancers()) if (!l.move) { if (l.fitG < .99) l.fit(1); l.draw(clamp(l.rest * .82 + hit, 0, 1)); }
    });
  }

  // ---- A barbed line that grows thorns ------------------------------------------------------------------
  function rope(cv, opt) {
    opt = opt || {}; const c = cv.getContext("2d"); let W = 0, H = 0, r = 1, thorns = [], col = colours(cv), at = opt.at || (() => .3);
    const base = opt.base == null ? 1 : opt.base; // where the line runs: 1 = at the bottom edge
    function size() {
      const b = cv.getBoundingClientRect(); if (!b.width) return false;
      r = ratio(); W = b.width; H = b.height; cv.width = Math.round(W * r); cv.height = Math.round(H * r); col = colours(cv);
      const R = T.rng(T.hash("rope" + (opt.seed || ""))); thorns = []; let x = 4;
      while (x < W - 2) { thorns.push({ x, len: .28 + Math.pow(R(), 1.5) * .72, lean: (R() - .5) * 1.1, w: 3 + R() * 4.5, up: base === 1 || R() < .56 ? -1 : 1, fork: R() }); x += 5 + R() * 11; }
      return true;
    }
    function draw() {
      if (!W && !size()) return;
      const y = base === 1 ? H : H * base, room = base === 1 ? H - 1 : H * (1 - base) - 1, p = new Path2D(), head = H * base - 1;
      for (const t of thorns) {
        const g = clamp(at(t.x / W, t.x), 0, 1.25); if (g < .03) continue;
        const L = Math.min(t.len * g, 1) * (t.up < 0 ? head : room), w = t.w * (.6 + g * .9), tip = t.x + t.lean * L * .7, end = y + t.up * L, s = t.up;
        p.moveTo(t.x - w, y); p.quadraticCurveTo(t.x - w * .1, y + s * L * .34, tip, end); p.quadraticCurveTo(t.x + w * .3, y + s * L * .3, t.x + w, y);
        if (g > .55 && t.fork > .55) { const m = y + s * L * .42, f = L * .34 * (g - .4); p.moveTo(t.x, m + 2); p.lineTo(t.x + (t.fork > .78 ? 1 : -1) * f, m + s * f * .9); p.lineTo(t.x + 1, m - 3); }
      }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = col.ink; c.fill(p); c.fillRect(0, y - (base === 1 ? 2 : 1.6), W, base === 1 ? 3 : 3.2);
      if (opt.over) opt.over(c, W, H, y, col);
    }
    const again = new ResizeObserver(() => { W = 0; draw(); }); again.observe(cv);
    return { draw, set at(f) { at = f; }, colour() { col = colours(cv); draw(); } };
  }

  // ---- The control: 0 to 11 --------------------------------------------------------------------------------
  const controls = new Set();
  function setLevel(n) {
    n = clamp(Math.round(+n) || 0, 0, 11); const was = level; level = n;
    try { localStorage.setItem(KEY, String(n)); } catch { /* private mode */ }
    room(); controls.forEach((f) => f());
    if (n !== was) for (const o of all.values()) if (o instanceof Logo && o.near && o.seen && !("level" in o.el.dataset)) o.to(o.rest, 380);
  }
  function control(host) {
    const input = host.querySelector("input"), cv = host.querySelector("canvas"), n = host.querySelector("b"), word = host.querySelector(".level-v span"); if (!input || !cv) return;
    let x = level / 11;
    const line = rope(cv, { seed: "level", base: .62, at: (u) => Math.pow(u, 1.55) * 1.15 + .02, over: (c, W, H, y, col) => {
      const px = clamp(x * (W - 44) + 22, 22, W - 22); c.fillStyle = col.paper; c.beginPath(); c.moveTo(px, y - 27); c.lineTo(px + 15, y); c.lineTo(px, y + 27); c.lineTo(px - 15, y); c.closePath(); c.fill();
      c.fillStyle = col.ink2; c.beginPath(); c.moveTo(px, y - 23); c.quadraticCurveTo(px + 3, y - 5, px + 11, y); c.quadraticCurveTo(px + 3, y + 5, px, y + 23); c.quadraticCurveTo(px - 3, y + 5, px - 11, y); c.quadraticCurveTo(px - 3, y - 5, px, y - 23); c.fill(); } });
    const paint = () => { input.value = level; input.setAttribute("aria-valuetext", level + " of 11: " + WORDS[level]); n.textContent = level; word.textContent = WORDS[level]; const to = level / 11;
      if (calm.matches) { x = to; line.draw(); return; }
      const step = () => { x += (to - x) * .3; if (Math.abs(to - x) < .002) { x = to; line.draw(); return true; } line.draw(); }; host.__s && moving.delete(host.__s); host.__s = step; run(step); };
    input.addEventListener("input", () => setLevel(input.value)); controls.add(paint); x = level / 11; paint();
    return { colour: line.colour };
  }

  // ---- Page change: two halves of the next paper run into each other ----------------------------------------------
  let wall = null, turning = null;
  // One half: paper up to the axis, with a row of ink spikes standing on its inner edge.
  function half(cls, seed, w, h) {
    const x = Math.ceil(w / 2), at = `transform="translate(${x - 6} -20) rotate(90) scale(1 -1)"`;
    return `<svg class="${cls}" width="${x + 90}" height="${h}" viewBox="0 0 ${x + 90} ${h}" aria-hidden="true"><path class="i" d="${T.edge(seed, h + 60, 74)}" ${at}/><path class="i" d="M0 0H${x}V${h}H0z"/><path class="p" d="M0 0H${x - 5}V${h}H0z"/></svg>`;
  }
  function buildWall() {
    const w = innerWidth, h = innerHeight; if (wall && wall.w === w && wall.h === h) return wall;
    if (wall) wall.el.remove();
    const el = doc.createElement("div"); el.className = "wall"; el.hidden = true;
    el.innerHTML = half("l", "left", w, h) + half("r", "right", w, h); doc.body.append(el);
    return (wall = { el, w, h, l: el.children[0], r: el.children[1] });
  }
  function turn(paper, fn) {
    if (turning) { turning.fast(); }
    if (calm.matches || doc.hidden || !Element.prototype.animate) { fn(); return; }
    const W = buildWall(); let done = false; const swap = () => { if (!done) { done = true; fn(); } };
    W.el.style.setProperty("--wall", paper.paper); W.el.style.setProperty("--wall-ink", paper.ink); W.el.hidden = false; W.el.style.opacity = 1;
    const o = { duration: 240, easing: "cubic-bezier(.55,0,.3,1)", fill: "both" };
    const a = W.l.animate([{ transform: "translateX(-102%)" }, { transform: "none" }], o), b = W.r.animate([{ transform: "scaleX(-1) translateX(-102%)" }, { transform: "scaleX(-1)" }], o);
    const end = () => { if (turning !== me) return; turning = null; W.el.hidden = true; a.cancel(); b.cancel(); };
    const me = turning = { fast() { swap(); turning = null; a.cancel(); b.cancel(); W.el.hidden = true; } };
    a.finished.then(() => { if (turning !== me) return; swap(); requestAnimationFrame(() => { W.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: "linear" }).finished.then(end, end); }); }, () => {});
  }

  // ---- Score (Theatre.js) ---------------------------------------------------------------------------------------
  // Keyframes: [second, value, curve to the next one]. Only @theatre/core is shipped, never the studio.
  const EASE = { out: [.16, 1, .3, 1], door: [.77, 0, .175, 1], hit: [.1, .9, .3, 1], line: [.33, .33, .66, .66] };
  const track = (id, keys) => ({ type: "BasicKeyframedTrack", __debugName: id, keyframes: keys.map(([position, value, ease], i) => { const to = EASE[ease] || EASE.line, from = EASE[(keys[i - 1] || [])[2]] || EASE.line; return { id: id + i, position, value, type: "bezier", connectedRight: true, handles: [from[2], from[3], to[0], to[1]] }; }) });
  const sheetOf = (length, tracks) => ({ staticOverrides: { byObject: {} }, sequence: { type: "PositionalSequence", length, subUnitsPerUnit: 60, tracksByObject: { Logo: { trackData: Object.fromEntries(Object.entries(tracks).map(([k, v]) => [k, track(k, v)])), trackIdByPropPath: Object.fromEntries(Object.keys(tracks).map((k) => [JSON.stringify([k]), k])) } } } });
  const SCORE = { definitionVersion: "0.4.0", revisionHistory: ["the-bill-1"], sheetsById: {
    Opening: sheetOf(1.3, { jolt: [[0, 0, "hit"], [.08, 1, "out"], [.5, 0]], settle: [[.1, 0, "out"], [1.25, 1]], split: [[.16, 0, "door"], [1, 1]] }),
    Masthead: sheetOf(1, { grow: [[0, 0, "line"], [.55, .8, "out"], [1, 1]], size: [[0, 1, "line"], [1, 1.16]], sink: [[0, 0, "line"], [1, 1]] })
  } };
  let project = null;
  function theatre() { if (!project && window.Theatre) try { project = window.Theatre.getProject("UNDERGROUND", { state: SCORE }); } catch { /* plain opening */ } return project; }
  function fetchTheatre() { if (calm.matches) return; const s = doc.createElement("script"); s.src = "/assets/vendor/theatre-core.js?v=0.7.2"; s.async = true; s.onload = theatre; doc.head.append(s); }
  // The masthead grows past reading while it leaves the screen: you are going underground.
  function score(el) {
    const l = all.get(el); if (!l || !l.lg || calm.matches) return; let obj = null, seq = null, asked = false, last = -1;
    const read = () => {
      asked = false; if (!opened || doc.body.dataset.view !== "home") return;
      const p = clamp(scrollY / (el.offsetTop + el.offsetHeight + 160), 0, 1); if (p === last) return; last = p;
      if (!obj && theatre()) { const sh = project.sheet("Masthead"); obj = sh.object("Logo", { grow: 0, size: 1, sink: 0 }); seq = sh.sequence; }
      let v = { grow: p, size: 1 + p * .16, sink: p }; if (obj) { seq.position = p; v = obj.value; }
      el.style.transform = p ? `translateY(${(v.sink * 46).toFixed(1)}px) scale(${v.size.toFixed(4)})` : "";
      if (l.cv && l.cv.width && !l.move) { if (l.fitG < .99) l.fit(1); l.draw(l.rest + (1 - l.rest) * v.grow); }
    };
    addEventListener("scroll", () => { if (!asked) { asked = true; requestAnimationFrame(read); } }, { passive: true });
  }

  // ---- Opening -----------------------------------------------------------------------------------------------------
  let want = 0, shown = 0, load = null, opened = false;
  function progress(p) { want = Math.max(want, clamp(p, 0, 1)); }
  function begin() {
    const el = doc.getElementById("load"); if (!el) { opened = true; mount(doc); return; } fetchTheatre();
    el.insertAdjacentHTML("afterbegin", half("half l", "left", innerWidth, innerHeight) + half("half r", "right", innerWidth, innerHeight)); const logo = el.querySelector("[data-logo]"), n = el.querySelector(".load-n");
    add(logo, Logo); const l = all.get(logo); l.keep = true; l.seen = true; l.near = true; load = { el, l, n };
    if (!l.lg || !l.fit(1)) return; l.draw(0);
    if (calm.matches) return;
    let last = 0;
    run((t) => { if (opened) return true; shown += Math.max(0, want - shown) * (1 - Math.exp(-(last ? t - last : 16) / 210)); last = t; if (want - shown < .004) shown = want; l.draw(shown); n.textContent = Math.round(shown * 11); });
  }
  function open() {
    if (opened) return; const go = () => { opened = true; root.classList.add("is-open"); };
    if (!load || calm.matches || !load.l.cv) { go(); load && load.el.remove(); return; }
    want = 1; const { el, l, n } = load, t0 = performance.now(), home = doc.body.dataset.view === "home";
    let again = false; try { again = localStorage.getItem("ug_intro_seen") === "1"; localStorage.setItem("ug_intro_seen", "1"); } catch { /* private mode: the full opening */ }
    const finish = () => {
      go(); n.textContent = "11"; const from = shown, rest = goal(), end = () => el.remove(), mast = all.get(doc.getElementById("mast"));
      if (home && mast) { mast.seen = true; if (mast.near && mast.fit(1)) mast.draw(rest); }
      el.classList.add("is-ready"); // from here on the page is held shut by the two halves only
      if (!theatre()) { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" }).finished.then(end, end); return; }
      const sheet = project.sheet("Opening"), obj = sheet.object("Logo", { jolt: 0, settle: 0, split: 0 });
      const off = obj.onValuesChange((v) => {
        l.draw(home ? from + (rest - from) * v.settle : from * (1 - v.settle)); if (!home) l.el.style.opacity = 1 - v.settle;
        el.style.setProperty("--split", v.split); el.style.setProperty("--jolt", v.jolt);
      });
      const close = () => { off(); end(); }, skip = () => { sheet.sequence.pause(); close(); }; // a touch or a key goes straight in
      el.addEventListener("pointerdown", skip, { once: true }); addEventListener("keydown", skip, { once: true });
      project.ready.then(() => sheet.sequence.play({ rate: again ? 1.7 : 1 })).then(close, close);
    };
    run(() => { if (shown > .985 || performance.now() - t0 > (again ? 260 : 900)) { finish(); return true; } });
  }

  // ---- Bits ------------------------------------------------------------------------------------------------------------
  const claws = (seed, flip) => `<svg class="claws${flip ? " flip" : ""}" viewBox="0 0 2600 130" aria-hidden="true"><path d="${edgeOf(seed % 4)}"/></svg>`;
  const edges = []; const edgeOf = (i) => edges[i] || (edges[i] = T.edge("claw" + i, 2600, 128));
  let lastW = innerWidth, rs = 0;
  addEventListener("resize", () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rs); rs = setTimeout(() => { for (const o of all.values()) if (o instanceof Logo && o.el.dataset.wide) { o.shape(); } redraw(); }, 120); });

  window.Stage = Object.freeze({ mount, redraw, bend, score, beat, rope, control, turn, claws, progress, open, colours, setLevel, calm: () => calm.matches, get level() { return level; }, get opened() { return opened; }, get slow() { return slow; } });
  begin();
})();
