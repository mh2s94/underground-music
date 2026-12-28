/* UNDERGROUND: Thorns, the lettering engine.
   Grows a logo for any band name. Every letter is a bare skeleton drawn with a broad pen; the same
   skeleton then grows spikes, barbs, roots and wings. Growth g runs from 0 (a plain, readable word)
   to 1 (a logo nobody can read). The same name always grows the same logo.
   The logos are drawn by this file from the letters of the name. They are not the bands' own logos.
   No dependencies, no network, no storage. Used by assets/stage.js and by the build scripts in ops/. */
(function (root) {
  "use strict";
  // Glyphs: [advance, stroke, stroke, …]. A stroke is x,y pairs on a 100-unit cap height.
  // Strokes with more than two points are smoothed, except in the angular species.
  const G = {
    A: [60, [29, 0, 5, 100], [29, 0, 55, 100], [13, 67, 47, 67]],
    B: [55, [11, 0, 11, 100], [11, 3, 36, 7, 43, 24, 36, 42, 13, 48], [13, 48, 40, 54, 49, 74, 40, 93, 11, 98]],
    C: [53, [48, 17, 36, 3, 18, 7, 9, 30, 9, 70, 18, 93, 36, 98, 49, 83]],
    D: [57, [11, 0, 11, 100], [11, 3, 35, 8, 48, 29, 48, 71, 35, 92, 11, 98]],
    E: [49, [11, 0, 11, 100], [11, 4, 45, 4], [11, 49, 37, 49], [11, 96, 47, 96]],
    F: [47, [11, 0, 11, 100], [11, 4, 45, 4], [11, 48, 36, 48]],
    G: [57, [48, 17, 36, 3, 18, 7, 9, 30, 9, 70, 18, 93, 34, 98, 49, 87], [31, 55, 46, 55, 49, 55.5, 49, 58, 49, 100]],
    H: [59, [11, 0, 11, 100], [48, 0, 48, 100], [11, 50, 48, 50]],
    I: [22, [11, 0, 11, 100]],
    J: [39, [29, 0, 29, 76, 21, 94, 4, 98]],
    K: [55, [11, 0, 11, 100], [48, 0, 13, 53], [22, 42, 51, 100]],
    L: [45, [11, 0, 11, 100], [11, 96, 44, 96]],
    M: [74, [11, 100, 11, 0], [11, 0, 37, 66], [37, 66, 63, 0], [63, 0, 63, 100]],
    N: [59, [11, 100, 11, 0], [11, 0, 48, 100], [48, 100, 48, 0]],
    O: [59, [29.5, 0, 45, 13, 50, 36, 50, 64, 45, 87, 29.5, 100, 14, 87, 9, 64, 9, 36, 14, 13, 29.5, 0]],
    P: [51, [11, 0, 11, 100], [11, 3, 36, 7, 45, 27, 37, 48, 11, 55]],
    Q: [59, [29.5, 0, 45, 13, 50, 36, 50, 64, 45, 87, 29.5, 100, 14, 87, 9, 64, 9, 36, 14, 13, 29.5, 0], [33, 70, 56, 112]],
    R: [55, [11, 0, 11, 100], [11, 3, 36, 7, 44, 25, 36, 44, 13, 50], [23, 50, 51, 100]],
    S: [50, [45, 16, 34, 3, 17, 6, 8, 22, 17, 41, 36, 57, 44, 75, 35, 94, 17, 98, 5, 84]],
    T: [53, [3, 4, 50, 4], [26.5, 4, 26.5, 100]],
    U: [57, [11, 0, 11, 74, 19, 94, 38, 94, 46, 74, 46, 0]],
    V: [57, [7, 0, 28.5, 100], [50, 0, 28.5, 100]],
    W: [79, [7, 0, 23, 100], [39.5, 32, 23, 100], [39.5, 32, 56, 100], [72, 0, 56, 100]],
    X: [57, [7, 0, 50, 100], [50, 0, 7, 100]],
    Y: [55, [6, 0, 27.5, 52], [49, 0, 27.5, 52], [27.5, 52, 27.5, 100]],
    Z: [51, [6, 4, 46, 4], [46, 4, 6, 96], [6, 96, 47, 96]],
    0: [53, [26.5, 0, 42, 16, 46, 50, 42, 84, 26.5, 100, 11, 84, 7, 50, 11, 16, 26.5, 0]],
    1: [31, [5, 19, 19, 0], [19, 0, 19, 100]],
    2: [51, [7, 19, 18, 3, 36, 6, 43, 24, 36, 45, 6, 96], [6, 96, 47, 96]],
    3: [49, [7, 8, 27, 2, 41, 12, 40, 34, 21, 47], [21, 47, 43, 57, 44, 82, 28, 98, 6, 90]],
    4: [53, [35, 0, 6, 68], [6, 68, 50, 68], [38, 34, 38, 100]],
    5: [49, [43, 4, 11, 4], [11, 4, 9, 44], [9, 44, 33, 42, 44, 62, 40, 86, 22, 98, 6, 88]],
    6: [51, [41, 4, 19, 14, 9, 46, 10, 80, 25, 98, 41, 86, 43, 64, 28, 49, 11, 59]],
    7: [47, [5, 4, 43, 4], [43, 4, 18, 100]],
    8: [51, [25.5, 0, 40, 12, 39, 35, 25.5, 48, 12, 35, 11, 12, 25.5, 0], [25.5, 48, 43, 63, 42, 87, 25.5, 100, 9, 87, 8, 63, 25.5, 48]],
    9: [51, [41, 42, 25, 53, 10, 38, 11, 14, 26, 2, 41, 18, 42, 52, 32, 88, 13, 98]],
    "&": [61, [53, 100, 13, 26, 15, 6, 28, 0, 39, 12, 35, 32, 11, 62, 11, 88, 27, 100, 46, 84, 55, 56]],
    "'": [17, [9, 0, 8, 24]], "-": [35, [6, 52, 29, 52]], ".": [30, [15, 87, 15, 98]], "!": [19, [9.5, 0, 9.5, 68], [9.5, 91, 9.5, 98]],
    "?": [47, [7, 17, 18, 2, 36, 6, 42, 25, 24, 47, 24, 68], [24, 91, 24, 98]], ":": [17, [8.5, 34, 8.5, 41], [8.5, 84, 8.5, 91]],
    "/": [41, [36, 0, 5, 100]], ",": [17, [10, 88, 6, 112]], "+": [45, [22, 27, 22, 77], [4, 52, 40, 52]]
  };

  /* Where a stroke ends on another stroke of the same letter, a full spike would cross that stroke: an F
     would read as a cross and an H as a fence. JOIN[letter][stroke - 1][end] is how much of the spike stays. */
  const JOIN = {};
  for (const c in G) JOIN[c] = G[c].slice(1).map((a, s) => [0, 1].map((e) => {
    const n = a.length, i = e ? n - 2 : 0, k = e ? n - 4 : 2, x = a[i], y = a[i + 1], q = Math.hypot(x - a[k], y - a[k + 1]) || 1, flat = Math.abs(x - a[k]) / q > .7; let keep = 1;
    if (n === 4 && q < 12) return .05;             // a full stop stays a full stop: 8.3 must not read as 83
    G[c].slice(1).forEach((b, t) => {
      if (t === s) return;
      for (let m = 0; m < b.length - 2; m += 2) {
        const dx = b[m + 2] - b[m], dy = b[m + 3] - b[m + 1], z = Math.min(1, Math.max(0, ((x - b[m]) * dx + (y - b[m + 1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(b[m] + dx * z - x, b[m + 1] + dy * z - y) > 7) continue;
        const tip = Math.min(Math.hypot(x - b[0], y - b[1]), Math.hypot(x - b[b.length - 2], y - b[b.length - 1])) < 9; // two strokes meet at a corner
        keep = Math.min(keep, tip ? (flat ? .42 : 1) : flat ? .1 : .3);
      }
    });
    return keep;
  }));

  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const out3 = (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };

  /* One species per family of the scene. Fans can tell the genre from the logo alone; so can this page.
     W/t pen width and thickness · nib pen angle · arch outer letters grow taller · spike length at stroke ends ·
     barb/gap thorns along strokes · roots/len/rw/curl/split/depth tendrils · wing sweeps from the first and last letter */
  const SPECIES = {
    black:  { sweep: 5.2, W: 15.5, t: 5, nib: -38, arch: .62, tall: .24, spike: 48, barb: 12, gap: 17, roots: 3.1, len: 96, rw: 4.6, curl: .33, split: .17, depth: 3, wing: 3, wlen: 175, core: 1, gx: 4 },
    death:  { sweep: 5, W: 22.5, t: 10, nib: -32, arch: .22, tall: .08, spike: 27, barb: 17, gap: 23, roots: 2, len: 62, rw: 8, curl: .5, split: .13, depth: 2, wing: 2, wlen: 105, drip: .8, core: 0, gx: 5 },
    thrash: { sweep: 2, W: 21, t: 8, nib: -28, arch: .34, tall: 0, spike: 40, barb: 15, gap: 38, roots: .5, len: 82, rw: 7, curl: .05, split: .06, depth: 1, wing: 2, wlen: 165, hard: 1, slant: -.15, core: 0, gx: 4 },
    core:   { sweep: 1.6, W: 17.5, t: 7, nib: -45, arch: .16, tall: .3, spike: 80, barb: 10, gap: 20, roots: 1.7, len: 92, rw: 5, curl: .05, split: .14, depth: 2, wing: 2, wlen: 150, hard: 1, core: 1, gx: 3 },
    doom:   { sweep: 4.2, W: 22.5, t: 11, nib: -20, arch: .36, tall: .1, spike: 20, barb: 6, gap: 42, roots: 2.2, len: 92, rw: 8, curl: .74, split: .07, depth: 2, wing: 2, wlen: 150, drip: .35, core: 0, gx: 5 },
    heavy:  { sweep: 2.6, W: 21.5, t: 8.5, nib: -30, arch: .46, tall: .02, spike: 36, barb: 8, gap: 58, roots: .4, len: 62, rw: 7, curl: .2, split: .03, depth: 1, wing: 3, wlen: 130, core: 1, gx: 5 }
  };
  // Genre or tag → species. First match wins, so the specific families stand before the broad ones.
  const FAMILY = [
    ["core", /deathcore|metalcore|hardcore|beatdown|mathcore|djent|nu.?metal|emocore|emo\b|screamo|crossover/],
    ["black", /black|blackgaze|symphonic|folk|pagan|viking|gothic|goth|darkcore|atmospheric|ambient|shoegaze|dungeon/],
    ["death", /death|grind|gore|slam|brutal|goregrind|tech/],
    ["doom", /doom|sludge|stoner|post.?metal|drone|desert|psych|noise|grunge|space/],
    ["thrash", /thrash|speed|punk|groove|industrial|crust|d-beat/],
    ["heavy", /heavy|power|nwobhm|classic|hard rock|progressive|prog|glam|rock|alternative|modern|pop|metal/]
  ];
  function speciesFor(genre, tags) {
    const all = [genre, ...(Array.isArray(tags) ? tags : [])].map((x) => String(x || "").toLowerCase()).filter((x) => x && x !== "underground" && x !== "metal" && x !== "heavy music");
    for (const word of all) for (const [name, re] of FAMILY) if (re.test(word)) return name;
    return "";                                     // unknown: make() picks one from the name itself
  }

  const plain = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[Øø]/g, "O").replace(/[Ææ]/g, "AE").replace(/ß/g, "SS").replace(/[Łł]/g, "L").replace(/[ĐđÐð]/g, "D")
    .replace(/[\u2018\u2019\u02bc`´]/g, "'").replace(/[\u2010-\u2015]/g, "-").toUpperCase().replace(/[^A-Z0-9&'\-.!?:/,+ ]/g, "").replace(/\s+/g, " ").trim();

  function smooth(p, S) {
    const n = p.length / 2, closed = p[0] === p[2 * n - 2] && p[1] === p[2 * n - 1], res = [];
    const at = (i) => { if (closed) i = (i + (n - 1)) % (n - 1); else i = clamp(i, 0, n - 1); return i * 2; };
    for (let i = 0; i < n - 1; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (let k = 0; k < S; k++) {
        const t = k / S, t2 = t * t, t3 = t2 * t;
        for (let q = 0; q < 2; q++) res.push(.5 * (2 * p[b + q] + (p[c + q] - p[a + q]) * t + (2 * p[a + q] - 5 * p[b + q] + 4 * p[c + q] - p[d + q]) * t2 + (3 * p[b + q] - p[a + q] - 3 * p[c + q] + p[d + q]) * t3));
      }
    }
    res.push(p[2 * n - 2], p[2 * n - 1]); return res;
  }

  const SPACE = 27, LEAD = 11, SX = new Float32Array(128), SY = new Float32Array(128), LX = new Float32Array(128), LY = new Float32Array(128);
  const advance = (l, gap) => { let x = 0; for (const c of l) x += c === " " ? SPACE : (G[c] || G["?"])[0] + gap; return x - gap; };

  // Break a name into stacked lines whose block comes close to the wanted width:height ratio.
  function stack(text, ratio, gap) {
    const ws = text.split(" "), n = Math.min(ws.length, 9);
    if (n < 2) return [text];
    let best = [text], score = Infinity;
    for (let m = 0; m < 1 << (n - 1); m++) {
      const L = [ws[0]]; for (let i = 1; i < ws.length; i++) if (i < n && (m >> (i - 1)) & 1) L.push(ws[i]); else L[L.length - 1] += " " + ws[i];
      if (L.length > 4) continue;
      const W = L.map((l) => advance(l, gap)), max = Math.max(...W);
      const H = W.reduce((s, w) => s + 100 * clamp(max / w, 1, 2.2), 0) + (L.length - 1) * LEAD;
      const ragged = W.reduce((s, w) => s + Math.max(0, max / w - 1.7), 0);
      const sc = Math.abs(Math.log(max / H / ratio)) + ragged * .35 + L.length * .035;
      if (sc < score) { score = sc; best = L; }
    }
    return best;
  }

  function make(name, opt) {
    opt = opt || {};
    const text = plain(name);
    if (!text) return null;                        // nothing this alphabet can draw (e.g. Japanese): the caller sets it in type
    const kinds = Object.keys(SPECIES), id = SPECIES[opt.species] ? opt.species : kinds[hash(text) % kinds.length], sp = SPECIES[id];
    const seed = hash(text + "|" + id + (opt.seed ? "|" + opt.seed : "")), R = rng(seed), gap = sp.gx - 1;
    const L = opt.lines || stack(text, opt.ratio || 2.4, gap), Ws = L.map((l) => advance(l, gap)), W = Math.max(...Ws);
    const S = [], B = [], E = [], letters = [], score = /\d\.\d/.test(text); // a review score: 8.3 must never read as 83
    let y = 0;
    L.forEach((l, li) => {
      const k = clamp(W / Ws[li], 1, 2.2), x0 = (W - Ws[li] * k) / 2; let x = 0;
      const chars = [...l], lastCi = chars.length - 1;
      chars.forEach((c, ci) => {
        if (c === " ") { x += SPACE; return; }
        const gl = G[c] || G["?"], box = { li, k, y0: y, pts: [], first: ci === 0, last: ci === lastCi }; letters.push(box);
        for (let s = 1; s < gl.length; s++) {
          const raw = gl[s], closed = raw.length > 4 && raw[0] === raw[raw.length - 2] && raw[1] === raw[raw.length - 1];
          const p = raw.length > 4 && !sp.hard ? smooth(raw, opt.fine ? 8 : 4) : raw, n = p.length / 2, P = new Float32Array(n * 2);
          for (let i = 0; i < n; i++) { P[2 * i] = x0 + (x + p[2 * i]) * k; P[2 * i + 1] = y + p[2 * i + 1] * k; box.pts.push(P[2 * i], P[2 * i + 1]); }
          S.push({ P, n, k, closed });
          for (let i = 1, carry = sp.gap * k * (.35 + R() * .6); i < n; i++) {
            const ax = P[2 * i - 2], ay = P[2 * i - 1], dx = P[2 * i] - ax, dy = P[2 * i + 1] - ay, q = Math.hypot(dx, dy) || 1;
            while (carry < q) {
              const f = carry / q;
              B.push({ x: ax + dx * f, y: ay + dy * f, tx: dx / q, ty: dy / q, side: R() < .5 ? 1 : -1, L: sp.barb * k * (.45 + R() * 1.1), b: (4 + R() * 5) * k, lean: (R() - .35) * 1.1, at: R() * .6, k });
              carry += sp.gap * k * (.55 + R() * .9);
            }
            carry -= q;
          }
          if (!closed) for (const e of [0, 1]) {
            if (c === "T" && s === 2 && !e) continue;  // no spike on top of the stem: a T must not turn into a cross
            const i = e ? n - 1 : 0, j = e ? n - 2 : 1, q = Math.hypot(P[2 * i] - P[2 * j], P[2 * i + 1] - P[2 * j + 1]) || 1, rel = (P[2 * i + 1] - y) / k;
            E.push({ x: P[2 * i], y: P[2 * i + 1], dx: (P[2 * i] - P[2 * j]) / q, dy: (P[2 * i + 1] - P[2 * j + 1]) / q, k, li, top: rel < 22, bot: rel > 78, edge: ci === 0 || ci === lastCi, r: R(), j: JOIN[G[c] ? c : "?"][s - 1][e] * (score && Math.abs(P[2 * i] - P[2 * j]) / q > .6 ? .15 : 1) });
          }
        }
        x += gl[0] + gap;
      });
      y += 100 * k + LEAD;
    });
    const H = y - LEAD, cx = W / 2, cy = H / 2, roots = [], mx = (opt.reach || .5) * W, my = H * 1.2 + 150;
    const fits = (len) => len * Math.min(1, mx * 1.1 / len); // a short name in a narrow place gets shorter roots

    // A tendril: a wandering centre line that forks. mir = -1 draws the same tendril mirrored.
    const grow = (rr, x, y, dir, len, w, d, t0, mir, bias) => {
      const n = clamp(Math.round(len / 10), 4, 18), st = len / n, P = new Float32Array((n + 1) * 2); P[0] = x; P[1] = y;
      let a = dir, bend = (rr() - .5) * sp.curl; const t1 = Math.min(1, t0 + .3 + .3 * rr()), me = { P, n, w, t0, t1, ax: x };
      roots.push(me);
      for (let i = 1; i <= n; i++) {
        bend = bend * .82 + (rr() - .5) * sp.curl; a += bend + (bias || 0) / n;
        if (sp.hard && rr() < .22) a += (rr() - .5) * 1.1;
        x += Math.cos(a) * st * mir; y += Math.sin(a) * st; P[2 * i] = x; P[2 * i + 1] = y;
        if (d > 0 && rr() < sp.split && i > 1 && i < n - 1) grow(rr, x, y, a + (rr() < .5 ? -1 : 1) * (.45 + rr() * .75), len * (.32 + rr() * .34), w * (1 - i / n) * .8 + .5, d - 1, t0 + (t1 - t0) * i / n, mir, bias);
      }
    };
    // Roots hang from the outer stroke ends. Both halves share seeds, so the silhouette stays symmetrical.
    const outer = E.filter((e) => e.j > .05 && ((e.top && e.li === 0) || (e.bot && e.li === L.length - 1) || e.edge));
    for (const e of outer) {
      const m = e.x <= cx ? 1 : -1, u = Math.abs(e.x - cx) / (cx || 1), slot = Math.round((1 - u) * 12) + (e.top ? 100 : e.bot ? 200 : 300) + e.li * 1000;
      const rr = rng(seed ^ Math.imul(slot + 7, 2654435761)), cnt = Math.floor(sp.roots * (.3 + .95 * u) + rr());
      for (let c = 0; c < cnt; c++) {
        const up = e.top ? -1 : e.bot ? 1 : rr() < .5 ? -1 : 1, away = Math.PI - (.25 + u * .95) * (Math.PI / 2) * (.55 + rr() * .75);
        grow(rr, e.x, e.y, up < 0 ? -away : away, fits(sp.len * e.k * 1.1) / 1.1 * (.45 + rr() * .75) * (.5 + .8 * u), sp.rw * e.k * (.6 + rr() * .5), sp.depth, .15 + rr() * .4, m, 0);
      }
    }
    // Wings sweep out of the extreme points of the first and the last letter of every line.
    for (let li = 0; li < L.length; li++) {
      const f = letters.find((b) => b.li === li && b.first), l = letters.filter((b) => b.li === li && b.last)[0]; if (!f || !l) continue;
      const pick = (b, side, ty) => { let bx = 0, by = 0, s = -1e9; for (let i = 0; i < b.pts.length; i += 2) { const v = -side * b.pts[i] * 1.4 - Math.abs(b.pts[i + 1] - ty) * .9; if (v > s) { s = v; bx = b.pts[i]; by = b.pts[i + 1]; } } return [bx, by]; };
      const spots = [[1, .97, .1], [0, -.95, -.12], [.5, .99, .05]];
      for (let w = 0; w < sp.wing; w++) {
        const [rel, turn, bias] = spots[w % 3];
        for (const [b, side] of [[f, 1], [l, -1]]) {
          const rr = rng(seed ^ Math.imul(li * 31 + w * 101 + 17, 40503)), [px, py] = pick(b, side, b.y0 + rel * 100 * b.k);
          grow(rr, px, py, Math.PI * turn * (.94 + rr() * .06), fits(sp.wlen * b.k) * (.75 + rr() * .5) * (w === 2 ? .7 : 1), sp.W * (w === 2 ? .42 : .66) * b.k, sp.depth, .04 + w * .08, side, (bias + (rr() - .5) * .34) * sp.sweep);
        }
      }
    }
    // The centre of the block grows one long spike with a thin root on each side. It hangs from the
    // stroke that comes lowest near the middle, so it is always part of a letter.
    if (sp.core && !score) {
      const k = clamp(W / 330, .7, 1.25); let bx = cx, by = H - 6 * k, far = 1e9;
      for (const b of letters) if (b.li === L.length - 1) for (let i = 0; i < b.pts.length; i += 2) { const d = Math.abs(b.pts[i] - cx) + (H - b.pts[i + 1]) * 1.4; if (d < far) { far = d; bx = b.pts[i]; by = b.pts[i + 1]; } }
      E.push({ x: bx, y: by - 4 * k, dx: 0, dy: 1, k: k * 1.05, li: L.length - 1, bot: true, edge: true, r: 1.15, j: 1 });
      for (const m of [1, -1]) { const rr = rng(seed ^ 9173); grow(rr, bx, by, Math.PI * .56, sp.len * .95 * k, sp.rw * 1.1 * k, sp.depth, .3, m, -.25); }
    }
    if (sp.drip) for (const s of S) if (R() < sp.drip) {
      const i = Math.floor(R() * s.n) * 2, x = s.P[i], y0 = s.P[i + 1], len = (26 + R() * 48) * s.k, P = new Float32Array(8);
      for (let j = 0; j < 4; j++) { P[2 * j] = x + (R() - .5) * 2.4 * j; P[2 * j + 1] = y0 + len * j / 3; }
      roots.push({ P, n: 3, w: (6 + R() * 5) * s.k, t0: .3 + R() * .4, t1: 1, drop: 1, ax: x });
    }
    return { text, species: id, lines: L, W, H, cx, cy, S, B, E, R: roots, sp, seed, mx, my };
  }

  // The room around a logo is limited: mx units to each side, my above and below. A thorn that comes near
  // the limit slows down and curls up there, the way a root does in a pot. Nothing is ever cut off.
  const soft = (v, m) => { const a = m * .55; return v <= a ? v : a + (m - a) * (1 - Math.exp((a - v) / (m - a))); };
  const hemX = (lg, x) => (x < 0 ? -soft(-x, lg.mx) : x > lg.W ? lg.W + soft(x - lg.W, lg.mx) : x);
  const hemY = (lg, y) => (y < 0 ? -soft(-y, lg.my) : y > lg.H ? lg.H + soft(y - lg.H, lg.my) : y);

  /* The drawing at growth g (0…1) as two Path2D objects, one per ink: the letters with their spikes,
     and the roots and wings behind them. Fill both with the "nonzero" rule. Options:
     at(x) → growth at that place (the player uses it: its thorns are the progress bar);
     px, py, push → the thorns lean away from a finger; lod → smallest thorn worth drawing, in logo units. */
  function paths(lg, g, o) {
    o = o || {};
    const { sp, cx, cy } = lg, letters = new Path2D(), roots = new Path2D(), at = o.at || null, lod = o.lod || .8;
    const A = sp.arch * g, T = 1 + sp.tall * g, nib = sp.nib * Math.PI / 180, W = sp.W * (1 + .12 * g);
    let p = letters; const nx = Math.cos(nib) * W / 2, ny = Math.sin(nib) * W / 2, half = sp.t * (.62 + .1 * g) * .5 + 1.2, slant = (sp.slant || 0) * (.35 + .65 * g);
    // Past 8 of 11 the thorns stop being decoration: barbs run wild and half the roots grow in front of the letters.
    const mad = clamp((g - .7) / .3, 0, 1), push = o.push || 0, px = o.px, py = o.py; let X = 0, Y = 0;
    const map = (x, y) => {
      const u = Math.abs(x - cx) / (cx || 1), h = T * (1 + A * Math.pow(u, 1.7));
      X = hemX(lg, x + (y - cy) * slant); Y = hemY(lg, cy + (y - cy) * h);
      if (push) { const dx = X - px, dy = Y - py, d2 = dx * dx + dy * dy; if (d2 < 60000) { const f = Math.exp(-d2 / 7000) * push, d = Math.sqrt(d2) + .01; X += dx / d * f; Y += dy / d * f; } }
    };
    // Outlines, not separate boxes: all wound the same way, so overlaps join instead of cutting holes.
    const xs = SX, ys = SY;
    const strip = (n, hw, cutA, cutB) => {           // an even band around the points in xs/ys
      const Lx = LX, Ly = LY; let i = 0;
      for (; i < n; i++) {
        const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : n - 1, dx = xs[b] - xs[a], dy = ys[b] - ys[a], q = Math.hypot(dx, dy) || 1;
        let ex = -dy / q * hw, ey = dx / q * hw;
        if ((cutA && !i) || (cutB && i === n - 1)) { // cut the ends along the pen, like a real broad nib
          const c = (dx * uy - dy * ux) / q, m = hw / (Math.abs(c) < .45 ? .45 * (c < 0 ? -1 : 1) : c); ex = ux * m; ey = uy * m;
        }
        Lx[i] = ex; Ly[i] = ey;
      }
      p.moveTo(xs[0] + Lx[0], ys[0] + Ly[0]);
      for (i = 1; i < n; i++) p.lineTo(xs[i] + Lx[i], ys[i] + Ly[i]);
      for (i = n - 1; i >= 0; i--) p.lineTo(xs[i] - Lx[i], ys[i] - Ly[i]);
      p.closePath();
    };
    const pen = (n, vx, vy) => {                     // the sweep of the broad nib; split where it turns over
      let i = 1;
      while (i < n) {
        const from = i - 1, sg = ((xs[i] - xs[i - 1]) * vy - (ys[i] - ys[i - 1]) * vx) >= 0 ? 1 : -1;
        while (i < n && (((xs[i] - xs[i - 1]) * vy - (ys[i] - ys[i - 1]) * vx) >= 0 ? 1 : -1) === sg) i++;
        const X = vx * sg, Y = vy * sg;
        p.moveTo(xs[from] + X, ys[from] + Y);
        for (let j = from + 1; j < i; j++) p.lineTo(xs[j] + X, ys[j] + Y);
        for (let j = i - 1; j >= from; j--) p.lineTo(xs[j] - X, ys[j] - Y);
        p.closePath();
      }
    };
    const thorn = (ax, ay, tx, ty, bx, by, c1x, c1y, c2x, c2y) => {
      if ((tx - ax) * (by - ay) - (bx - ax) * (ty - ay) > 0) { let z = ax; ax = bx; bx = z; z = ay; ay = by; by = z; z = c1x; c1x = c2x; c2x = z; z = c1y; c1y = c2y; c2y = z; }
      p.moveTo(ax, ay); p.quadraticCurveTo(c1x, c1y, tx, ty); p.quadraticCurveTo(c2x, c2y, bx, by); p.closePath();
    };
    const ux = Math.cos(nib), uy = Math.sin(nib);
    for (const s of lg.S) {
      for (let i = 0; i < s.n; i++) { map(s.P[2 * i], s.P[2 * i + 1]); xs[i] = X; ys[i] = Y; }
      pen(s.n, nx * s.k, ny * s.k); strip(s.n, half * s.k, !s.closed, !s.closed);
    }
    if (g <= .001 && !at) return { letters, roots };
    for (const e of lg.E) {
      const ge = at ? at(e.x) : g, L = sp.spike * e.k * e.j * (.25 + e.r) * (e.edge ? 1.25 : 1) * out3(ge * 1.15) * (e.top || e.bot ? 1 : .55) * (1 + mad * .5); if (L < lod) continue;
      map(e.x, e.y); const x = X, y = Y, vx = nx * e.k, vy = ny * e.k, lean = (e.x < cx ? -1 : 1) * (.1 + .35 * Math.abs(e.x - cx) / (cx || 1)) * (sp.hard ? .4 : 1);
      const mx = x + e.dx * L * .45, my = y + e.dy * L * .45;
      thorn(x + vx, y + vy, hemX(lg, x + (e.dx + lean * Math.abs(e.dy)) * L), hemY(lg, y + e.dy * L), x - vx, y - vy, mx + vx * .42, my + vy * .42, mx - vx * .42, my - vy * .42);
    }
    for (const v of lg.B) {
      const gv = at ? at(v.x) : g, L = v.L * out3((gv - v.at) / (1 - v.at)) * (1 + mad * 2.9); if (L < lod) continue;
      const nX = -v.ty * v.side, nY = v.tx * v.side, th = Math.max(Math.abs(nx * nX + ny * nY), half) * v.k * .8; map(v.x, v.y);
      const bx = X + nX * th * .6, by = Y + nY * th * .6, tx = hemX(lg, bx + (nX + v.tx * v.lean) * (L + th * .4)), ty = hemY(lg, by + (nY + v.ty * v.lean) * (L + th * .4)), w = v.b * (.5 + .5 * gv + mad * .45);
      const q = sp.hard ? .5 : .15, mx = (bx + tx) / 2, my = (by + ty) / 2;
      thorn(bx - v.tx * w, by - v.ty * w, tx, ty, bx + v.tx * w, by + v.ty * w, mx - v.tx * w * q, my - v.ty * w * q, mx + v.tx * w * q, my + v.ty * w * q);
    }
    for (let ri = 0; ri < lg.R.length; ri++) {
      const r = lg.R[ri]; p = mad > 0 && ri % 2 ? letters : roots;
      const gr = at ? at(r.ax) : g, f = clamp((gr - r.t0) / (r.t1 - r.t0), 0, 1); if (f <= 0 || r.w * f < lod * .6) continue;
      const end = f * r.n, m = Math.ceil(end), amp = r.w * .5 * (.35 + .65 * f);
      for (let i = 0; i <= m; i++) {
        let x = r.P[2 * i], y = r.P[2 * i + 1];
        if (i === m && end < m) { const z = end - (m - 1); x = r.P[2 * i - 2] + (x - r.P[2 * i - 2]) * z; y = r.P[2 * i - 1] + (y - r.P[2 * i - 1]) * z; }
        map(x, y); xs[i] = X; ys[i] = Y;
      }
      for (let i = 0; i <= m; i++) {
        const a = i ? i - 1 : 0, b = i < m ? i + 1 : m, dx = xs[b] - xs[a], dy = ys[b] - ys[a], q = Math.hypot(dx, dy) || 1, t = i / m;
        const w = amp * (r.drop ? (t < .72 ? 1 - t * .75 : .5 + Math.sin((t - .72) / .28 * Math.PI) * .6) : Math.pow(1 - t, .85)); LX[i] = -dy / q * w; LY[i] = dx / q * w;
      }
      p.moveTo(xs[0] - LY[0] * 1.7, ys[0] + LX[0] * 1.7);  // a point, not a flat end, where the root leaves the letter
      for (let i = 0; i <= m; i++) p.lineTo(xs[i] + LX[i], ys[i] + LY[i]);
      for (let i = m - (r.drop ? 0 : 1); i >= 0; i--) p.lineTo(xs[i] - LX[i], ys[i] - LY[i]);
      p.closePath();
    }
    return { letters, roots };
  }

  // Outer box of the drawing at growth g, in logo units. only = true measures the letters without thorns.
  function bounds(lg, g, only) {
    const { sp, cx, cy } = lg, T = 1 + sp.tall * g, A = sp.arch * g, slant = (sp.slant || 0) * (.35 + .65 * g), pad = sp.W * .7, mad = clamp((g - .7) / .3, 0, 1);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = (x, y, r, dx, dy) => {               // a point of the skeleton, r around it, dx/dy from it to the tip of a thorn
      const u = Math.abs(x - cx) / (cx || 1); let X = hemX(lg, x + (y - cy) * slant), Y = hemY(lg, cy + (y - cy) * T * (1 + A * Math.pow(u, 1.7)));
      if (dx || dy) { X = hemX(lg, X + dx); Y = hemY(lg, Y + dy); }
      if (X - r < x0) x0 = X - r; if (X + r > x1) x1 = X + r; if (Y - r < y0) y0 = Y - r; if (Y + r > y1) y1 = Y + r;
    };
    for (const s of lg.S) for (let i = 0; i < s.n; i++) add(s.P[2 * i], s.P[2 * i + 1], pad * s.k);
    if (g > 0 && !only) {
      for (const e of lg.E) { const L = sp.spike * e.k * e.j * (.25 + e.r) * (e.edge ? 1.25 : 1) * out3(g * 1.15) * (e.top || e.bot ? 1 : .55) * (1 + mad * .5), lean = (e.x < cx ? -1 : 1) * (.1 + .35 * Math.abs(e.x - cx) / (cx || 1)) * (sp.hard ? .4 : 1); add(e.x, e.y, 2, (e.dx + lean * Math.abs(e.dy)) * L, e.dy * L); }
      for (const v of lg.B) { const L = v.L * out3((g - v.at) / (1 - v.at)) * (1 + mad * 2.9) + pad * v.k; add(v.x, v.y, 1, (-v.ty * v.side + v.tx * v.lean) * L, (v.tx * v.side + v.ty * v.lean) * L); }
      for (const r of lg.R) { const f = clamp((g - r.t0) / (r.t1 - r.t0), 0, 1), m = Math.ceil(f * r.n); if (f > 0) for (let i = 0; i <= m; i++) add(r.P[2 * i], r.P[2 * i + 1], 1 + r.w * .5 * (r.drop ? 1 : Math.pow(1 - i / (m + 1), .85))); }
    }
    return only || !g ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: x0 - 6, y: y0 - 6, w: x1 - x0 + 12, h: y1 - y0 + 12 };
  }

  /* The torn edge of a poster: claws hanging down from a straight line. Returns SVG path data for a
     w × h strip, h being the longest claw. */
  function edge(seed, w, h) {
    const R = rng(hash("edge" + seed)); let d = "M0 0", x = 0; const f = (n) => n.toFixed(1);
    while (x < w) {
      const near = Math.pow(R(), 2.6), gap = 5 + R() * 26, wd = 5 + near * 15 + R() * 6, len = h * (.08 + near * .92), lean = (R() - .5) * wd * 1.4;
      const a = x + gap, m = a + wd / 2;
      d += `L${f(a - gap * .35)} ${f(2 + R() * 3)}Q${f(m - wd * .16)} ${f(len * .32)} ${f(m + lean)} ${f(len)}Q${f(m + wd * .16)} ${f(len * .3)} ${f(a + wd)} ${f(1 + R() * 3)}`;
      x = a + wd;
    }
    return d + `L${f(x + 20)} 0Z`;
  }

  root.Thorns = Object.freeze({ make, paths, bounds, edge, plain, speciesFor, SPECIES: Object.freeze(Object.keys(SPECIES)), hash, rng });
})(typeof window !== "undefined" ? window : globalThis);
