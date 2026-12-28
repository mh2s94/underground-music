// UNDERGROUND: the building (docs/DESIGN.md). Lamps, the ride between two floors, the opening and the
// light switch. Nothing here knows about stories, songs or accounts: assets/floors.js tells it where to go.
// The opening is a Theatre.js sequence (assets/vendor/theatre-core.js, loaded late; without it the gate
// opens on a plain timer). With "reduce motion" switched on nothing rides, flickers or folds.
(() => {
  "use strict";
  const doc = document, root = doc.documentElement, $ = (id) => doc.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)"), calm = () => still.matches;
  const REV = "f1", LEVELS = { news: "B1", bands: "B2", radio: "B3", charts: "B4", office: "B5" };
  const frame = () => new Promise((r) => requestAnimationFrame(r));

  // ---- Lamps ------------------------------------------------------------------------------------
  // Two pictures of the same place: with the lamps off (small, comes first) and with the lamps on. The lamps
  // go on when the second one has arrived, so a slow connection looks like a garage at night, not like a hole.
  const picture = (floor, dim, wide) => `/assets/floors/${floor}${wide ? "-wide" : ""}${dim ? "-dim" : ""}.webp?v=${REV}`;
  let lightsOn = true, hallRun = 0, arrived, gate = new Promise((r) => { arrived = r; });
  try { lightsOn = localStorage.getItem("ug_lights") !== "off"; } catch { /* storage is blocked: lamps on */ }
  if (!lightsOn) root.dataset.lights = "off";
  function lamps(clank) {
    const h = $("hall"); if (!lightsOn) return;
    h.classList.add("on"); h.classList.remove("clank");
    if (clank && !calm()) { void h.offsetWidth; h.classList.add("clank"); }
  }
  async function hall(floor, size, clank = true) {
    const h = $("hall"); h.dataset.size = size; root.dataset.floor = floor;
    if (h.dataset.at === floor) return; // still on the same floor: the lamps are on already
    const run = ++hallRun; h.dataset.at = floor; h.classList.remove("on", "clank");
    for (const dim of [true, false]) {
      const img = h.querySelector(dim ? ".dim" : ".lit");
      img.previousElementSibling.srcset = picture(floor, dim, true); img.src = picture(floor, dim, false);
    }
    try { await h.querySelector(".lit").decode(); } catch { /* the picture is missing: the wall stays dark */ }
    await gate;
    if (run === hallRun) lamps(clank);
  }
  function lights(on) {
    if (on === undefined) return lightsOn;
    lightsOn = !!on;
    if (on) { root.removeAttribute("data-lights"); lamps(true); } else { root.dataset.lights = "off"; $("hall").classList.remove("on", "clank"); }
    try { localStorage.setItem("ug_lights", on ? "on" : "off"); } catch { /* only for this visit then */ }
    return lightsOn;
  }
  const wide = matchMedia("(min-width: 680px)"), fetched = new Set();
  function warm(floor, dim) { const u = picture(floor, dim, wide.matches); if (LEVELS[floor] && !fetched.has(u)) { fetched.add(u); new Image().src = u; } }

  // ---- The ride ---------------------------------------------------------------------------------
  // The whole page leaves, a slab of concrete with the number of the next floor passes, the new page comes.
  // Down to a deeper floor, up to a higher one; sideways when you stay on the same floor.
  let riding = null;
  function travel({ to, down = true, walk = false, title = "" }, swap) {
    if (riding) riding();
    const world = $("world"), slab = $("slab");
    if (calm() || !opened || doc.hidden || !world.animate) { swap(); return; }
    const d = (walk ? innerWidth : innerHeight) * (down ? 1 : -1), T = (v) => ({ transform: walk ? `translate3d(${v}px,0,0)` : `translate3d(0,${v}px,0)` });
    slab.dataset.floor = to; slab.classList.toggle("walk", walk);
    slab.innerHTML = walk ? `<svg class="i" viewBox="0 0 24 24"><use href="#i-${down ? "right" : "left"}"></use></svg>` : `<b>${LEVELS[to]}</b><span></span>`;
    if (!walk) slab.lastChild.textContent = title;
    slab.style.visibility = "visible";
    let step = 1, moves = [];
    const move = (w0, w1, s0, s1, duration, easing) => {
      const pair = [world.animate([T(w0), T(w1)], { duration, easing, fill: "both" }), slab.animate([T(s0), T(s1)], { duration, easing, fill: "both" })];
      moves.push(...pair); return pair[0].finished;
    };
    const stop = () => { moves.forEach((m) => m.cancel()); // both halves: a filled animation that stays behind would keep the page off the screen
      slab.style.visibility = ""; riding = null; };
    riding = () => { const missed = step === 1; step = 3; stop(); if (missed) swap(); };
    move(0, -d, d, 0, walk ? 170 : 210, "cubic-bezier(.36,.02,.2,1)").then(async () => {
      if (step !== 1) return;
      step = 2; swap(); await frame();
      if (step !== 2) return;
      await move(d, 0, 0, -d, walk ? 210 : 280, "cubic-bezier(.4,0,.1,1)");
      if (step === 2) { step = 3; stop(); }
    }).catch(() => { /* cut short by the next ride */ });
  }

  // ---- The opening ------------------------------------------------------------------------------
  // While the site loads the lift goes down: the shaft passes behind the gate. When the stories are there it
  // slows down, the first floor comes up behind the gate, the gate folds away and the lamps go on. Whoever has
  // ridden down in this tab already stands behind the gate: it only has to open.
  const SCORE = { sheetsById: { Arrival: { staticOverrides: { byObject: {} }, sequence: { type: "PositionalSequence", length: 1, subUnitsPerUnit: 30, tracksByObject: { Lift: {
    trackIdByPropPath: { '["fold"]': "f", '["jolt"]': "j", '["head"]': "h" },
    trackData: { f: keys([[0.16, 0, [.5, 0, .2, 1]], [0.74, 1, [.5, 1, .5, 0]]]), j: keys([[0, 0, [.2, .8, .4, 1]], [0.07, -9, [.4, 0, .5, 1]], [0.16, 4, [.4, 0, .5, 1]], [0.26, 0, [.5, 1, .5, 0]]]), h: keys([[0.3, 0, [.4, 0, .4, 1]], [0.62, 1, [.5, 1, .5, 0]]]) }
  } } } } }, definitionVersion: "0.4.0", revisionHistory: ["f1"] };
  function keys(list) { // [second, value, curve to the next one]
    return { type: "BasicKeyframedTrack", __debugName: "", keyframes: list.map(([position, value, c], i) => ({ id: "k" + i, position, connectedRight: true, value, type: "bezier", handles: [i ? list[i - 1][2][2] : .5, i ? list[i - 1][2][3] : 1, c[0], c[1]] })) };
  }
  const cage = $("load"), cv = $("gate"), led = $("cageN");
  let opened = false, loop = null, project = null, before = false;
  try { before = sessionStorage.getItem("ug_ridden") === "1"; sessionStorage.setItem("ug_ridden", "1"); } catch { /* every visit is the first one then */ }

  // A scissor gate in two halves. fold 0 = shut, 1 = both halves pushed to the side. The flat bars keep their
  // length: when the uprights come together the crosses get steeper, as they do on a real one.
  function drawGate(fold) {
    const W = cv.clientWidth, H = cv.clientHeight, r = Math.min(2, window.devicePixelRatio || 1), w = Math.round(W * r), hgt = Math.round(H * r);
    if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
    const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H);
    const n = Math.max(4, Math.round(W / 2 / 50)), wide0 = W / 2 / n, s = wide0 + (7 - wide0) * fold, len = Math.hypot(wide0, wide0 * .86), h = Math.sqrt(Math.max(0, len * len - s * s));
    const away = Math.max(0, fold - .72) / .28 * (n * 7 + 16); // folded up, both halves slide into the wall
    const chains = Math.max(3, Math.round(H / 190)), cross = new Path2D(), pins = new Path2D(), posts = [];
    for (const side of [0, 1]) {
      const x = (i) => side ? W - i * s + away : i * s - away;
      for (let i = 0; i <= n; i++) posts.push(x(i));
      for (let k = 0; k < chains; k++) {
        const y = H * (k + .62) / (chains + .2);
        for (let i = 0; i < n; i++) {
          cross.moveTo(x(i), y - h / 2); cross.lineTo(x(i + 1), y + h / 2); cross.moveTo(x(i), y + h / 2); cross.lineTo(x(i + 1), y - h / 2);
          const m = (x(i) + x(i + 1)) / 2; pins.moveTo(m + 3, y); pins.arc(m, y, 3, 0, 7);
        }
      }
    }
    c.lineCap = "round";
    for (const [colour, width, dy] of [["rgba(0,0,0,.55)", 9, 3], ["#1d1c1a", 8, 0], ["#7f8385", 5.4, 0], ["#c9cccd", 1.3, -1.6]]) { c.strokeStyle = colour; c.lineWidth = width; c.save(); c.translate(0, dy); c.stroke(cross); c.restore(); }
    for (const p of posts) { c.fillStyle = "#1d1c1a"; c.fillRect(p - 5, 0, 10, H); c.fillStyle = "#83878a"; c.fillRect(p - 3.6, 0, 7.2, H); c.fillStyle = "#d5d8d9"; c.fillRect(p - 2, 0, 1.6, H); }
    c.fillStyle = "#e2e4e4"; c.strokeStyle = "#1d1c1a"; c.lineWidth = 1.4; c.fill(pins); c.stroke(pins);
    for (const p of [n * s - away, W - n * s + away]) { c.fillStyle = "#c8371a"; c.beginPath(); c.roundRect(p - 9, H * .46, 18, 96, 9); c.fill(); c.lineWidth = 2; c.stroke(); }
  }
  // What has really arrived, in metres below the street
  let depth = 0;
  function progress(v) { depth = Math.max(depth, Math.min(1, v)); if (led && !opened) led.textContent = Math.round(depth * 8) + " m"; }
  if (cage) {
    if (!calm() && cv.getContext) {
      drawGate(0); addEventListener("resize", () => { if (!opened) drawGate(0); });
      if (before) $("shaft").hidden = true; else loop = $("shaft").animate([{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }], { duration: 1150, iterations: Infinity });
      const s = doc.createElement("script"); s.src = "/assets/vendor/theatre-core.js?v=0.7.2"; s.async = true;
      s.onload = () => { try { project = window.Theatre.getProject("UNDERGROUND lift", { state: SCORE }); } catch { /* plain timer */ } }; doc.head.append(s);
    }
    cage.addEventListener("click", () => { if (opened) end(); }); // a press on the gate skips the rest
  }
  let done = false;
  function end() {
    if (done) return; done = true;
    cage?.remove(); $("world").style.transform = ""; $("world").getAnimations?.().forEach((a) => a.id === "arrival" && a.cancel());
    root.classList.add("is-open"); arrived();
  }
  async function open() {
    if (opened) return; opened = true;
    if (!cage) { end(); return; }
    if (calm() || !cv.width) { cage.style.display = "none"; end(); return; }
    const guard = setTimeout(end, 4500), world = $("world");
    if (loop) {
      const H = cage.clientHeight, gone = loop.effect.getComputedTiming().progress || 0, left = 2 - gone, how = { duration: 560 + 300 * left, easing: "cubic-bezier(.35,.22,.25,1)", fill: "both" };
      loop.cancel();
      const a = $("shaft").animate([{ transform: `translateY(${-gone * H}px)` }, { transform: `translateY(${-2 * H}px)` }], how), b = world.animate([{ transform: `translateY(${left * H}px)` }, { transform: "translateY(0)" }], how); b.id = "arrival";
      await a.finished.catch(() => {}); b.cancel(); if (done) return;
    }
    if (led) led.textContent = LEVELS[root.dataset.floor] || "B1";
    const head = cage.querySelector(".cage-h");
    const show = ({ fold, jolt, head: up }) => { drawGate(fold); world.style.transform = jolt ? `translateY(${jolt}px)` : ""; cv.style.transform = jolt ? `translateY(${jolt * .5}px)` : ""; head.style.transform = `translateY(${-110 * up}%)`; };
    if (project) {
      try {
        const sheet = project.sheet("Arrival"), lift = sheet.object("Lift", { fold: 0, jolt: 0, head: 0 }); await project.ready;
        const off = lift.onValuesChange((v) => { if (!done) show(v); }); await sheet.sequence.play({ range: [before ? .16 : 0, .8], rate: before ? 1.5 : 1 }); off();
      } catch { /* the gate simply goes */ }
    } else {
      const t0 = performance.now(), ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (let t = 0; t < 1 && !done; t = Math.min(1, (performance.now() - t0) / 620)) { show({ fold: ease(t), jolt: 0, head: t }); await frame(); }
    }
    clearTimeout(guard); end();
  }

  // ---- Small things -----------------------------------------------------------------------------
  // A lift button gives a short tick on phones that can, and its floor is fetched while the finger is still down.
  doc.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.("[data-to]"); if (!b) return;
    warm(b.dataset.to, true); warm(b.dataset.to, false);
    if (e.pointerType === "touch" && b.classList.contains("lb") && !calm()) try { navigator.vibrate?.(9); } catch { /* not allowed */ }
  }, { passive: true });

  window.Lift = Object.freeze({ calm, LEVELS, hall, lights, warm, travel, progress, open, get opened() { return opened; } });
})();
