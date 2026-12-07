// 02 · Signal Press — a nameplate masthead (UNDERGROUND set large, today's date and an on-air line
// that follows the player) above the views, the theme's own type face, and the newest story's
// cover in full colour as the lead photograph of the home hero (put back on cleanup).
(function () {
  "use strict";
  var ID = "signal-press";
  var FONT = "https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap";

  function mount() {
    var undo = [];
    function on(t, e, f) { t.addEventListener(e, f); undo.push(function () { t.removeEventListener(e, f); }); }
    function mark(el) { el.setAttribute("data-ug-shell", ""); return el; }
    function add(parent, el, before) { parent.insertBefore(el, before || null); undo.push(function () { el.remove(); }); return el; }
    var main = document.getElementById("main");
    var hero = document.querySelector("#view-home .hero");

    // The theme's type face; the site's CSP allows Google Fonts stylesheets.
    if (!document.querySelector('link[data-sp-font]')) {
      var font = mark(document.createElement("link"));
      font.rel = "stylesheet"; font.href = FONT; font.setAttribute("data-sp-font", "");
      add(document.head, font);
    }

    // Masthead
    var mast = mark(document.createElement("header"));
    mast.className = "sp-mast";
    var date = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    mast.innerHTML = '<div class="sp-mast-row"><a class="sp-name" href="#/">UNDER<b>GROUND</b></a>' +
      '<div class="sp-meta"><strong class="sp-date"></strong><span>Reviews, news and new bands from the heavy scene</span>' +
      '<span class="sp-air" role="status"><i aria-hidden="true"></i><span>Basement radio is off air</span></span></div></div>';
    mast.querySelector(".sp-date").textContent = date;
    if (main) add(main, mast, main.firstChild);

    // Lead photograph: the newest story with a cover, else the site's own drummer photograph
    var lead = null;
    function photo() {
      var UG = window.UG; if (!hero) return;
      var a = UG ? (UG.articles || []).filter(function (x) { return /^https:\/\//.test(x.cover || ""); })[0] : null;
      if (!lead) {
        lead = mark(document.createElement("a"));
        lead.className = "sp-lead";
        lead.innerHTML = '<img alt="" decoding="async">';
        lead.addEventListener("click", function (e) {
          var key = lead.getAttribute("data-key");
          if (key && window.UG) { e.preventDefault(); window.UG.actions.openArticle(key); }
        });
        add(hero, lead, hero.firstChild);
      }
      var img = lead.querySelector("img");
      var src = a ? a.cover : "/assets/media/hero-drummer.jpg";
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
      lead.setAttribute("href", a ? a.url : "#/articles");
      lead.setAttribute("aria-label", a ? "Read the lead story: " + a.title : "Browse the latest stories");
      if (a) lead.setAttribute("data-key", a.key); else lead.removeAttribute("data-key");
    }
    function signal() {
      var p = window.UG && window.UG.player, el = mast.querySelector(".sp-air");
      var live = !!(p && p.playing);
      el.classList.toggle("on", live);
      el.querySelector("span").textContent = live && p.track ? "On air: " + p.track.artist + ", " + p.track.title : "Basement radio is off air";
    }
    photo(); signal();
    on(document, "ug:data", photo);
    on(document, "ug:player", signal);

    return function () { undo.forEach(function (f) { f(); }); };
  }

  if (window.UGTheme && window.UGTheme.registerShell) window.UGTheme.registerShell(ID, mount);
})();
