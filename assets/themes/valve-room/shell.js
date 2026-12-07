// 02 · Valve Room — a top bar with the name set wide, a VU meter and an on-air line that follow the
// player, the genre sign and the stage lifted above both dashboard columns, the newest story's cover
// as the lit stage photograph with a drifting spotlight and a beam, a light sweep on every page
// change, and cards that rise into view as they scroll in. Everything it adds or moves is put back
// on cleanup; the moving parts stay off when the visitor asks for reduced motion.
(function () {
  "use strict";
  var ID = "valve-room";
  var FONT = "https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,100..900&family=Schibsted+Grotesk:wght@400..800&display=swap";
  var OFF_AIR = "Basement radio is off air";

  function mount() {
    var undo = [];
    function on(t, e, f) { t.addEventListener(e, f); undo.push(function () { t.removeEventListener(e, f); }); }
    function mark(el) { el.setAttribute("data-ug-shell", ""); return el; }
    function add(parent, el, before) { parent.insertBefore(el, before || null); undo.push(function () { el.remove(); }); return el; }
    function make(tag, cls, hidden) { var el = mark(document.createElement(tag)); el.className = cls; if (hidden) el.setAttribute("aria-hidden", "true"); return el; }
    var still = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    var main = document.getElementById("main");
    var home = document.querySelector("#view-home .home");
    var hero = document.querySelector("#view-home .hero");
    var ticker = document.querySelector("#view-home .ticker");

    // The theme's type faces; the site's CSP allows Google Fonts stylesheets.
    if (!document.querySelector("link[data-vr-font]")) {
      var font = mark(document.createElement("link"));
      font.rel = "stylesheet"; font.href = FONT; font.setAttribute("data-vr-font", "");
      add(document.head, font);
    }

    // Top bar
    var top = make("header", "vr-top");
    top.innerHTML = '<a class="vr-name" href="#/">UNDERGROUND</a>' +
      '<div class="vr-air"><span class="vr-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span role="status"></span></div><span class="vr-sweep" aria-hidden="true"></span>';
    top.querySelector('[role="status"]').textContent = OFF_AIR;
    if (main) add(main, top, main.firstChild);

    // Lift the genre sign and the stage above both columns; remember where they were
    if (home && hero) {
      var lead = make("div", "vr-lead"), spots = [];
      [ticker, hero].forEach(function (el) {
        if (!el) return;
        spots.push({ el: el, parent: el.parentNode, next: el.nextSibling });
        lead.appendChild(el);
      });
      home.parentNode.insertBefore(lead, home);
      undo.push(function () {
        for (var i = spots.length - 1; i >= 0; i--) { var s = spots[i]; s.parent.insertBefore(s.el, s.next); }
        lead.remove();
      });
    }

    // Balance the columns once the stage has left the left one: move the wire card across
    var wire = document.getElementById("wire");
    var wireCard = wire && wire.closest(".card");
    var leftCol = home && home.querySelector(":scope > .col");
    if (wireCard && leftCol && wireCard.parentNode !== leftCol) {
      var wireSpot = { parent: wireCard.parentNode, next: wireCard.nextSibling };
      leftCol.appendChild(wireCard);
      undo.push(function () { wireSpot.parent.insertBefore(wireCard, wireSpot.next); });
    }

    // Stage lights: the photograph, a drifting spotlight and the beam that crosses once on entry
    var img = null;
    if (hero) {
      add(hero, make("span", "vr-cone", true), hero.firstChild);
      add(hero, make("span", "vr-beam", true), hero.firstChild);
      img = add(hero, make("img", "vr-photo"), hero.firstChild);
      img.alt = ""; img.decoding = "async";
    }
    function photo() {
      if (!img) return;
      var UG = window.UG;
      var a = UG ? (UG.articles || []).filter(function (x) { return /^https:\/\//.test(x.cover || ""); })[0] : null;
      var src = a ? a.cover : "/assets/media/hero-drummer.jpg";
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
    }

    // On air: the meter moves and the headline breathes while music plays
    function signal() {
      var p = window.UG && window.UG.player;
      var live = !!(p && p.playing);
      top.classList.toggle("vr-live", live);
      if (hero) hero.classList.toggle("vr-live", live);
      top.querySelector('[role="status"]').textContent = live && p.track ? "On air: " + p.track.artist + ", " + p.track.title : OFF_AIR;
    }
    undo.push(function () { if (hero) hero.classList.remove("vr-live"); });

    // Light sweep along the top bar on page change
    var sweep = top.querySelector(".vr-sweep");
    function sweepNow() {
      if (still.matches) return;
      sweep.classList.remove("go"); void sweep.offsetWidth; sweep.classList.add("go");
    }

    // Cards that were below the screen when the page opened rise in as they scroll into view
    var io = null, marked = [], watched = new WeakSet(), seen = new WeakSet();
    function reveal(reset) {
      if (reset) {
        if (io) io.disconnect();
        io = null; watched = new WeakSet(); seen = new WeakSet();
        marked.forEach(function (el) { el.classList.remove("vr-rev"); el.style.removeProperty("--vr-d"); });
        marked = [];
      }
      if (still.matches || typeof IntersectionObserver !== "function") return;
      var view = document.querySelector(".view:not([hidden])");
      if (!view) return;
      if (!io) io = new IntersectionObserver(function (entries) {
        var n = 0;
        entries.forEach(function (e) {
          // the first report says where a card was when it was found: on screen already means no reveal
          if (!seen.has(e.target)) { seen.add(e.target); if (e.isIntersecting) { io.unobserve(e.target); return; } }
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          e.target.style.setProperty("--vr-d", Math.min(n++, 4) * 70 + "ms");
          e.target.classList.add("vr-rev");
          marked.push(e.target);
        });
      }, { rootMargin: "0px 0px -6% 0px" });
      view.querySelectorAll(".card, .acard, .chart-row, .track").forEach(function (el) {
        if (watched.has(el)) return;
        watched.add(el); io.observe(el);
      });
    }
    undo.push(function () {
      if (io) io.disconnect();
      marked.forEach(function (el) { el.classList.remove("vr-rev"); el.style.removeProperty("--vr-d"); });
    });

    photo(); signal(); reveal(true);
    on(document, "ug:data", function () { photo(); reveal(false); });
    on(document, "ug:player", signal);
    on(document, "ug:view", function () { sweepNow(); reveal(true); });

    return function () { undo.forEach(function (f) { f(); }); };
  }

  if (window.UGTheme && window.UGTheme.registerShell) window.UGTheme.registerShell(ID, mount);
})();
