// UNDERGROUND: Liquid Metal (public site).
// Data, accounts, player, addresses and the markup of every page. The metal, the dock and the way one page turns
// into the next live in assets/stage.js, the look in assets/site.css, the rules in docs/DESIGN.md.
// Every string from the database or an API goes through esc()/txt() before it reaches the page.
(() => {
  "use strict";

  // ---- Config -------------------------------------------------------------
  const SUPABASE_URL = "https://lhhmzfwjznlwkentbakv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MQDqmSmPb3qiSODbBOSKmA_U7aBEFtN"; // public by design; rows are protected by RLS
  const CONTACT = "hello@mikasa.me";
  const TITLE = "UNDERGROUND: independent extreme music magazine";
  const DAY = 864e5;
  const PAGE = 60; // stories loaded at a time for the front page
  // One stock photograph was used for many stories without a picture of their own: treat it as "no photo".
  const STOCK_PHOTO = /photo-1514525253161-7a46d19cd819/;
  const ACOLS_BASE = "id,slug,title,excerpt,content,cover_image_url,genre,tags,published_at,band_name,album_name";
  let ACOLS = ACOLS_BASE + ",kind,score,youtube_video_id"; // optional metadata columns; load() falls back for older schemas
  const LIGHT = () => ACOLS.replace("content,", "");       // the archive lists do not need the full text

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const { esc, toast } = window.UI;
  const Stage = window.Stage;
  const UGG = window.UG_GENRES || null; // full genre list (assets/genres.js)
  const GENRES = ["Metalcore", "Deathcore", "Hardcore", "Darkcore", "Post-Hardcore", "Black Metal", "Djent", "Underground"];
  const $ = (id) => document.getElementById(id);
  const calm = () => Stage.calm();
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches; // no auto-focus on phones: the keyboard would cover the form
  // Page events other scripts may listen to (docs/THEMES.md): ug:data, ug:view, ug:user, ug:player, ug:ready.
  const emit = (name, detail) => { try { document.dispatchEvent(new CustomEvent("ug:" + name, { detail })); } catch (e) { /* listener error must not break the site */ } };

  let articles = [];      // newest first, with full text
  let older = true;       // more stories may exist beyond the loaded ones
  let loaded = false; // the first answer has arrived, good or bad
  let loadFailed = false; // the story list could not be fetched: show an error with Try again, not "no stories"
  let view = "home";

  // ---- Words --------------------------------------------------------------
  const YT_LINE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})\S*$/m;
  const tidy = (s) => String(s ?? "").replace(/[\u2010\u2011]/g, "-").replace(/\u00a0/g, " "); // the typeface has no non-breaking hyphen
  const txt = (s) => esc(tidy(s));
  const head = (s) => txt(s).replace(/(\S)-(?=\S)/g, "$1-\u2060"); // a title never breaks after a hyphen
  const fold = (s) => tidy(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'");
  const ytId = (s) => (String(s || "").match(YT_LINE) || [])[1] || "";
  const videoIdOf = (a) => /^[A-Za-z0-9_-]{11}$/.test(String(a?.youtube_video_id || "")) ? a.youtube_video_id : ytId(a?.content);
  const hasVideo = (a) => Boolean(videoIdOf(a)) || a.video === true;
  const readTime = (s) => Math.max(1, Math.round((String(s || "").match(/\S+/g) || []).length / 220)) + " min read";
  const dates = (o) => { const f = new Intl.DateTimeFormat("en-GB", o); return (d) => f.format(new Date(d)); }; // one formatter each: making them is slow, using them is not
  const longDate = dates({ day: "numeric", month: "long", year: "numeric" }), dayMonth = dates({ day: "numeric", month: "long" }), weekday = dates({ weekday: "long" }), monthOf = dates({ month: "long" }), monthShort = dates({ month: "short" });
  const fmtDate = (d) => d ? longDate(d) : "";
  const keyOf = (a) => encodeURIComponent(a.slug || a.id);
  const bandSlug = (n) => String(n || "").trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const bandUrl = (n) => "/band/" + encodeURIComponent(bandSlug(n));
  const nf = new Intl.NumberFormat("en-US");
  const nfc = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const count = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many || one + "s"}`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fmtScore = (v) => (Math.round(Number(v) * 10) / 10).toFixed(1);
  const hasScore = (a) => a.score != null && a.score !== "";
  function timeAgo(d) {
    const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago";
    if (s < 86400) return count(Math.round(s / 3600), "hour") + " ago";
    if (s < 86400 * 30) return count(Math.round(s / 86400), "day") + " ago";
    return fmtDate(d);
  }
  const dayKey = (d) => { const x = new Date(d); return x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate(); };
  const ic = (id) => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-${id}"></use></svg>`;

  // ---- Names, photographs, scores -------------------------------------------
  // A story about one band carries that name. A story about several ("Various") takes the names from its
  // own tags, but only those that also stand in the headline.
  const NOT_A_NAME = new Set(["underground", "metal", "heavy", "heavy music", "rock", "music", "news", "feature", "review", "interview", "opinion", "live", "live music", "live review", "live performance", "tour", "tours", "touring", "festival", "lineup", "album", "albums", "single", "new single", "new music", "video", "documentary", "legacy", "culture", "community", "europe", "european tour", "uk", "usa", "north america", "legal", "indie", "family", "holiday", "charts", "industry", "rankings", "hardcore", "death", "black", "thrash", "doom", "noise", "memorial", "tribute", "awards", "photo gallery", "surprise", "guitar", "extreme metal", "fest", "merch", "vinyl", "reissue"]);
  const isGenre = (t) => !!(UGG && (UGG.canonical(t) || UGG.groupOf(t)));
  const VARIOUS = /^various( artists)?$/i;
  function namesOf(a) {
    if (a._names) return a._names;
    const band = tidy(a.band_name).trim(); let out = [];
    if (band && !VARIOUS.test(band)) out = band.split(/\s*,\s+|\s+\/\s+/).slice(0, 2);
    else {
      const title = fold(a.title);
      const hits = (Array.isArray(a.tags) ? a.tags : []).map((t) => ({ t: tidy(t).trim(), at: title.search(new RegExp("(^|[^a-z0-9])" + fold(t).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z0-9])")) }))
        .filter((h) => h.at >= 0 && h.t.length > 1 && !NOT_A_NAME.has(fold(h.t)) && !isGenre(h.t));
      const one = hits.find((h) => !/^\d+s?$/.test(h.t)) || hits[0];
      const own = (h) => { const T = tidy(a.title), i = h.at + (h.at ? 1 : 0); return title.length === T.length ? T.slice(i, i + fold(h.t).length) : h.t; }; // spelled as in the headline
      if (one) {
        out = [own(one)];
        const end = (h) => h.at + (h.at ? 1 : 0) + fold(h.t).length;
        const two = hits.find((h) => h !== one && (/^\s*(,|and|&|\+|x|with|vs\.?)\s*$/.test(title.slice(end(one), h.at + 1)) || /^\s*(,|and|&|\+|x|with|vs\.?)\s*$/.test(title.slice(end(h), one.at + 1))));
        if (two) out = one.at < two.at ? [own(one), own(two)] : [own(two), own(one)];
      }
    }
    Object.defineProperty(a, "_names", { value: out, enumerable: false });
    return out;
  }
  const photoOf = (a) => {
    const own = a.cover_image_url && !STOCK_PHOTO.test(a.cover_image_url) ? a.cover_image_url : "";
    const id = videoIdOf(a);
    return own || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "");
  };
  // A story without a picture gets one of the magazine's own photographs, always the same one.
  const PHOTOS = ["amps", "jack", "kit", "thorns", "eclipse", "guitar", "silk", "corridor", "microphone", "monolith", "stage", "picks", "vinyl", "cymbal", "horns", "hands"];
  const ownPhoto = (key) => { let h = 7; for (const c of String(key || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `/assets/photos/${PHOTOS[h % PHOTOS.length]}.webp?v=m1`; };
  // Pictures come from many places. YouTube's largest stills are often missing: it then answers with a grey one of
  // 120 pixels. So every picture carries the ones to try after it, and stays invisible until it has proved itself.
  const sizesOf = (src, big) => { const m = String(src).match(/^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/hqdefault\.jpg$/); return m ? (big ? ["maxresdefault", "sddefault", "hqdefault"] : ["sddefault", "hqdefault"]).map((s) => `https://i.ytimg.com/vi/${m[1]}/${s}.jpg`) : src ? [src] : []; };
  const img = (src, key, { big = false, first = false } = {}) => { const [now, ...next] = [...sizesOf(src, big), ownPhoto(key)]; return `<img src="${esc(now)}"${next.length ? ` data-next="${esc(next.join(" "))}"` : ""} alt="" decoding="async"${first ? ` fetchpriority="high"` : ` loading="lazy"`}>`; };
  const nextPicture = (im) => { const [now, ...next] = im.dataset.next.split(" "); if (next.length) im.dataset.next = next.join(" "); else im.removeAttribute("data-next"); im.src = now; };
  document.addEventListener("error", (e) => { const im = e.target; if (im.tagName === "IMG" && im.dataset.next) nextPicture(im); }, true);
  document.addEventListener("load", (e) => { const im = e.target; if (im.tagName !== "IMG" || !im.dataset.next) return; if (im.naturalWidth <= 120 && /ytimg/.test(im.src)) nextPicture(im); else im.removeAttribute("data-next"); }, true);
  const picture = (a, opt) => img(photoOf(a), keyOf(a), opt);
  const scoreHtml = (v) => `<span class="score" role="img" aria-label="${fmtScore(v)} out of 10">${fmtScore(v)}</span>`;

  // ---- Markdown → HTML (escaped first) ------------------------------------
  // Link addresses are set aside while bold/italic run, so a "*" in a URL can't break the href.
  const inline = (s) => {
    const urls = [], link = (url, text) => `<a href="\u0000${urls.push(url) - 1}\u0000" target="_blank" rel="noopener noreferrer nofollow">${text}</a>`;
    return s
      .replace(/\[([^\]]{1,200})\]\((https:\/\/[^\s)]{4,500})\)/g, (_, text, url) => link(url, text))
      .replace(/(^|[\s(])(https:\/\/[^\s<>"')]{4,500}[^\s<>"').,;:!?])/g, (_, before, url) => before + link(url, url.replace(/^https:\/\/(www\.)?/, "").replace(/\*/g, "").slice(0, 60).replace(/&\w*$/, ""))) // a bare address becomes a link too
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>")
      .replace(/\u0000(\d+)\u0000/g, (m, i) => urls[i] ?? m);
  };

  // A video is a picture with a button until it is pressed: YouTube loads nothing before that.
  const ytEmbed = (id, more = "") => `<button class="video shot${more}" type="button" data-video="${esc(id)}">${img(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`, id, { big: true, first: !!more })}<span class="btn main big">${ic("play")}Play the video</span></button>`;
  function md(src, skip) {
    let html = "", para = [], list = false;
    const flush = () => { if (para.length) { html += "<p>" + inline(para.join(" ")) + "</p>"; para = []; } };
    const endList = () => { if (list) { html += "</ul>"; list = false; } };
    for (const raw of esc(tidy(src)).split("\n")) {
      const l = raw.trim(); let m;
      if (!l) { flush(); endList(); continue; }
      // A YouTube address on a line of its own, also with a label ("Watch on YouTube: https://…")
      if ((m = l.match(/^(?:[\w ]{1,30}:\s*)?https:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})\S*$/))) { flush(); endList(); if (m[1] !== skip) html += ytEmbed(m[1]); continue; }
      if ((m = l.match(/^(#{1,3})\s+(.*)$/))) { flush(); endList(); const t = m[1].length === 3 ? "h3" : "h2"; html += `<${t}>${inline(m[2])}</${t}>`; continue; }
      if ((m = l.match(/^&gt;\s?(.*)$/))) { flush(); endList(); html += "<blockquote>" + inline(m[1]) + "</blockquote>"; continue; }
      if ((m = l.match(/^[-*•]\s+(.*)$/))) { flush(); if (!list) { html += "<ul>"; list = true; } html += "<li>" + inline(m[1]) + "</li>"; continue; }
      endList(); para.push(l);
    }
    flush(); endList();
    return html;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-video]"); if (!b) return;
    const box = document.createElement("div"); box.className = "yt";
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(b.dataset.video)}?autoplay=1" title="YouTube video player" allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    if (!audio.paused) audio.pause(); // one song at a time
    b.replaceWith(box); box.firstChild.focus();
  });

  // ---- Loading stories ----------------------------------------------------
  async function load() {
    const { data, error } = await db.from("articles")
      .select(ACOLS)
      .eq("status", "published").order("published_at", { ascending: false }).limit(PAGE);
    if (error && /youtube_video_id/i.test(error.message || "") && ACOLS.includes(",youtube_video_id")) { ACOLS = ACOLS.replace(",youtube_video_id", ""); return load(); } // video column migration not applied yet
    if (error && /(kind|score)/i.test(error.message || "") && ACOLS.includes(",kind,score")) { ACOLS = ACOLS.replace(",kind,score", ""); return load(); } // optional kind/score columns not applied yet
    if (error && ACOLS !== ACOLS_BASE && /column|schema cache/i.test(error.message || "")) { ACOLS = ACOLS_BASE; return load(); } // only a missing column earns a second try; a dead server has already been asked four times
    loadFailed = !!error; loaded = true;
    if (error) toast("error", "Couldn't load the stories", "Check your connection and try again.");
    articles = (data || []).filter((a) => a.published_at);
    older = (data || []).length === PAGE;
    emit("data", { type: "articles", count: articles.length });
  }
  async function loadOlder() {
    const last = articles[articles.length - 1]; if (!last || !older) return;
    const { data, error } = await db.from("articles").select(ACOLS).eq("status", "published")
      .lt("published_at", last.published_at).order("published_at", { ascending: false }).limit(PAGE);
    if (error) { toast("error", "Couldn't load older stories", "Check your connection and try again."); return; }
    const have = new Set(articles.map((a) => String(a.id)));
    articles = articles.concat((data || []).filter((a) => a.published_at && !have.has(String(a.id))));
    older = (data || []).length === PAGE;
    emit("data", { type: "articles", count: articles.length });
  }
  const quiet = (big, less = "", keys = "") => `<div class="quiet"><p>${big}</p>${less ? `<p class="small">${less}</p>` : ""}${keys}</div>`;
  const errorHtml = () => `<div role="alert">${quiet("The stories did not load.", "Check your connection, then try again.", `<button class="btn main" type="button" data-retry-load>Try again</button>`)}</div>`;

  // The whole archive without full texts, for the archive, the search and the bands.
  let searchIndex = null, searchIndexPromise = null;
  async function loadSearchIndex() {
    if (searchIndex) return searchIndex;
    if (!searchIndexPromise) searchIndexPromise = (async () => {
      // The database answers with 1000 rows at most, so a longer archive is read in several steps.
      const every = async (cols, only = (q) => q) => {
        let rows = [], before = "";
        for (;;) {
          let q = only(db.from("articles").select(cols).eq("status", "published")).order("published_at", { ascending: false }).limit(1000);
          if (before) q = q.lt("published_at", before);
          const { data, error } = await q; if (error) return rows.length ? { data: rows } : { error };
          rows = rows.concat(data || []); if ((data || []).length < 1000) return { data: rows };
          before = data[data.length - 1].published_at;
        }
      };
      const [result, videos] = await Promise.all([every(LIGHT()), every("id,published_at", (q) => q.ilike("content", "%youtu%"))]);
      if (result.error) { searchIndexPromise = null; return articles; }
      const filmed = new Set((videos.data || []).map((x) => String(x.id))), seen = new Set();
      searchIndex = [...articles, ...(result.data || [])].filter((a) => a && a.published_at && !seen.has(String(a.id)) && seen.add(String(a.id)))
        .map((a) => (a.content === undefined && filmed.has(String(a.id)) ? { ...a, video: true } : a))
        .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
      return searchIndex;
    })();
    return searchIndexPromise;
  }

  // ---- News: five titles under the metal, then one row of cards for every day ----
  const daysOf = (list) => {
    const out = [];
    for (const a of list) { const k = dayKey(a.published_at), d = out[out.length - 1]; if (d && d.k === k) d.items.push(a); else out.push({ k, date: a.published_at, items: [a] }); }
    return out;
  };
  // Which stories come first? Reviews and stories with a name and a picture.
  const weight = (a) => (namesOf(a).length ? 2 : 0) + (photoOf(a) ? 2.5 : 0) + (hasScore(a) ? 2.5 : 0) + (hasVideo(a) ? 1 : 0) + (a.kind === "Feature" ? .5 : 0);
  const styleOf = (a) => a.genre && !/^underground$/i.test(a.genre) ? a.genre : "News";
  const sortOf = (a) => hasScore(a) ? "Review" : a.kind && a.kind !== "News" ? a.kind : styleOf(a);
  const metaLine = (a, fresh) => txt([sortOf(a), fresh ? timeAgo(a.published_at) : a.content ? readTime(a.content) : dayMonth(a.published_at)].filter(Boolean).join(", "));
  const ago = (d) => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / DAY);
  const film = (a) => hasVideo(a) ? `<span class="film">${ic("video")}Video</span>` : "";
  const cardHtml = (a, fresh, first, more = "") => `<article class="card${more}"><span class="shot">${picture(a, { first })}${film(a)}${hasScore(a) ? scoreHtml(a.score) : ""}</span><h3><a href="/a/${keyOf(a)}">${head(a.title)}</a></h3><p class="foot"><span>${metaLine(a, fresh)}</span><span class="read" aria-hidden="true">Read${ic("right")}</span></p></article>`;
  const saveKey = (a) => { const on = isBookmarked(a); return `<button class="btn round big" type="button" data-save="${esc(keyOf(a))}" aria-pressed="${on}" aria-label="${on ? "Saved. Press to take it off your list" : "Save this story"}">${ic(on ? "saved" : "save")}</button>`; };
  const slideHtml = (a, i, n) => `<article class="slide" aria-label="${i + 1} of ${n}"><p class="meta">${hasScore(a) ? `Review, ${fmtScore(a.score)} out of 10` : metaLine(a, ago(a.published_at) < 2)}</p><h2 class="caps">${head(a.title)}</h2><p class="keys"><a class="btn main big" href="/a/${keyOf(a)}">Read story<span class="sr">: ${txt(a.title)}</span></a>${saveKey(a)}${n > 1 ? `<button class="btn round big" type="button" data-slide aria-label="Next story">${ic("right")}</button>` : ""}</p></article>`;
  const steps = `<span class="steps"><button class="btn round" type="button" data-step="-1" aria-label="Back">${ic("left")}</button><button class="btn round" type="button" data-step="1" aria-label="More">${ic("right")}</button></span>`; // a mouse cannot swipe
  let top = []; // the stories in the five titles
  function topOf(days) { // the best of the last three days, the newest day first, no band twice
    const seen = new Set(), rank = (a) => weight(a) - 3 * (ago(a.published_at) - ago(days[0].date));
    return days.slice(0, 3).flatMap((d) => d.items).sort((a, b) => rank(b) - rank(a) || new Date(b.published_at) - new Date(a.published_at)).filter((a) => { const k = fold(namesOf(a)[0] || a.title); return !seen.has(k) && seen.add(k); }).slice(0, 5);
  }
  // One row of cards: a day, or a few quiet days together, so a row never holds a lonely card
  let nextDay = 0; // the first day that is not on the page yet
  function rowHtml(days) {
    const items = [], from = []; let first = nextDay === 0;
    while (nextDay < days.length && items.length < 3) { const d = days[nextDay++], list = d.items.filter((a) => !top.includes(a)).sort((x, y) => weight(y) - weight(x) || new Date(y.published_at) - new Date(x.published_at)); if (list.length) { items.push(...list); from.push(d); } }
    if (!items.length) return "";
    const d = from[0], last = from[from.length - 1], n = ago(d.date), name = from.length > 1 && first ? "Latest" : n === 0 ? "Today" : n === 1 ? "Yesterday" : weekday(d.date);
    const when = from.length < 2 ? dayMonth(d.date) : `${monthOf(last.date) === monthOf(d.date) ? new Date(last.date).getDate() : dayMonth(last.date)} to ${dayMonth(d.date)}`;
    return `<section class="part" aria-labelledby="d${d.k}"><div class="head"><h2 class="caps" id="d${d.k}">${name}</h2><time class="small" datetime="${esc(new Date(d.date).toISOString().slice(0, 10))}">${when}</time>${items.length > 1 ? steps : ""}</div><div class="rail">${items.map((a) => cardHtml(a, ago(a.published_at) === 0)).join("")}</div></section>`;
  }
  const partHtml = (id, name, key, body) => `<section class="part" id="${id}" aria-labelledby="${id}T"><div class="head"><h2 class="caps" id="${id}T">${name}</h2>${key}</div>${body}</section>`;
  const radioPart = () => partHtml("homeRadio", "On the radio", `<a class="btn" href="#/music">Open radio</a>`, `<ol class="rows songs cols" id="homeTracks"></ol>`);
  const chartsPart = () => partHtml("homeCharts", "Charts", `<a class="btn" href="#/charts">Top ten</a>`, `<p class="lead-in" id="peekHint">The three most played metal songs right now.</p><ol class="rows cols" id="chartPeek"></ol>`);
  const wirePart = () => partHtml("homeWire", "Elsewhere", "", `<p class="lead-in">The latest from other heavy music magazines. They open in a new tab.</p><ul class="rows" id="wire"></ul>`);
  const demoPart = () => partHtml("homeDemo", "Your band here", "", `<p class="lead-in">Send one link to your best song. We listen to every demo.</p><p class="more"><button class="btn main big" type="button" data-demo>${ic("demo")}Send a demo</button></p>`);
  function bandsPart() { // the names in the news, as on a festival poster: the more stories, the bigger
    const list = bandsOf(articles).sort((a, b) => b.n - a.n || new Date(b.last) - new Date(a.last)).slice(0, 10), most = list.length ? list[0].n : 1;
    return list.length < 3 ? "" : partHtml("homeBands", "In the news", `<a class="btn" href="#/bands">All bands</a>`, `<p class="lineup">${list.map((b, i) => `<a href="${bandUrl(b.name)}" style="--t:${Math.round(46 + 30 * Math.min(1, b.n / most) * (1 - i / 14))}px">${txt(b.name)}</a>`).join("")}</p>`);
  }
  const waiting = `<div class="hero ghosts" role="status"><span class="sr">Fetching the stories</span><div class="pad" style="display:grid;gap:12px"><i style="width:44%;height:16px"></i><i style="width:92%;height:52px"></i><i style="width:78%;height:52px"></i><i style="width:60%;height:52px"></i><i style="height:54px;border-radius:99px;margin-top:10px"></i></div></div>`;
  function daysToShow() { const d = daysOf(articles); return older && d.length > 1 ? d.slice(0, -1) : d; } // the last day may be cut off by the page size: it comes with "Older stories"
  function renderHome() {
    const box = $("days"), days = daysToShow();
    if (!days.length) { top = []; box.innerHTML = loadFailed || loaded ? `<div class="low">${loadFailed ? errorHtml() : quiet("No stories yet.", "The first one is on its way.")}</div>` : waiting; return; }
    top = topOf(days); nextDay = 0; const latest = rowHtml(days), before = rowHtml(days);
    box.innerHTML = `<div class="hero"><div class="slides" id="slides" tabindex="0" role="group" aria-label="Top stories">${top.map((a, i) => slideHtml(a, i, top.length)).join("")}</div>${top.length > 1 ? `<div class="dots" aria-hidden="true">${top.map((_, i) => `<i${i ? "" : ` class="on"`}></i>`).join("")}</div>` : ""}</div>`
      + latest + radioPart() + before + chartsPart() + bandsPart() + wirePart() + demoPart()
      + `<p class="more" id="olderBox">${older || nextDay < days.length ? `<button class="btn big" type="button" id="older">Older stories${ic("down")}</button>` : ""}<a class="btn big" href="#/articles">Every story by date</a></p>`;
    slideTo = Stage.slider($("slides"), box.querySelector(".dots") || document.createElement("i")); Stage.fit();
    renderHomeTracks(); paintWire(); paintPeek();
  }
  let slideTo = () => 0;
  $("days").addEventListener("click", async (e) => {
    const s = e.target.closest("[data-save]");
    if (s) { const a = findArticle(safeDecode(s.dataset.save)); if (a && toggleBookmark(a) !== null) { const on = isBookmarked(a); Stage.ripple(.25); toast("success", on ? "Story saved" : "Taken off your list", on ? "Find it under Menu, Saved stories." : "", { duration: 3000 }); s.outerHTML = saveKey(a); $("days").querySelector(`[data-save="${CSS.escape(keyOf(a))}"]`)?.focus({ preventScroll: true }); } return; }
    if (e.target.closest("[data-slide]")) { slideTo(1); return; }
    const b = e.target.closest("#older"); if (!b) return;
    let days = daysToShow(); if (days.length < nextDay + 4 && older) { busy(b, true, "Fetching"); await loadOlder(); busy(b, false); days = daysToShow(); }
    $("olderBox").insertAdjacentHTML("beforebegin", rowHtml(days) + rowHtml(days)); // only new days: the cards already on the page stay
    if (!older && nextDay >= days.length) b.remove();
  });
  document.addEventListener("click", (e) => { // the arrows beside a row of cards
    const b = e.target.closest("[data-step]"), rail = b && b.closest(".part").querySelector(".rail"); if (rail) rail.scrollBy({ left: b.dataset.step * rail.clientWidth * .8, behavior: calm() ? "auto" : "smooth" });
  });
  document.addEventListener("focusin", (e) => { if (e.target.closest(".rail, .chips") && e.target.matches(":focus-visible")) e.target.closest(".card, .btn")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }); // the keyboard brings the whole card or button into the row

  // Headlines from other magazines (/api/news); our own latest stories stand in when the feed is down.
  let wireItems = null;
  function paintWire() {
    const el = $("wire"); if (!el) return;
    const row = (href, title, line, out) => `<li><a class="row" href="${href}"${out ? ` target="_blank" rel="noopener noreferrer nofollow"` : ""}><span class="fill"><b>${title}</b><small>${line}</small></span><span class="go">${ic(out ? "outside" : "right")}</span></a></li>`;
    const own = () => articles.slice(0, 5).map((a) => row("/a/" + keyOf(a), txt(a.title), "UNDERGROUND, " + timeAgo(a.published_at))).join("");
    el.innerHTML = wireItems && wireItems.length ? wireItems.slice(0, 5).map((n) => row(esc(n.link), txt(n.title), txt(n.source) + (n.date ? ", " + timeAgo(n.date) : ""), true)).join("") : own();
  }
  async function loadNews() {
    try {
      const r = await fetch("/api/news", { headers: { accept: "application/json" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const { items = [] } = await r.json();
      wireItems = items.filter((n) => /^https?:\/\//i.test(n.link || "")); paintWire();
    } catch { /* keep our own stories in the list */ }
  }

  // ---- Music: Basement Radio and the player above the dock ------------------
  let tracks = [], musicGenre = "All", queue = [], qi = -1;
  const audio = $("audio");
  const fmtTime = (sec) => { sec = Math.max(0, Math.floor(sec || 0)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); };
  // Trimmed songs (supabase/music-v3-trim.sql): the file stays whole, the player plays only the cut.
  // Every time and seek bar the listener sees is measured inside the cut; "Full" plays the whole file.
  const TR = window.UGTrim || { isCut: () => false, fullAllowed: () => true, shownSec: (t) => (t && t.duration_sec) || 0, range: (t, d) => ({ a: 0, b: d || (t && t.duration_sec) || 0, cut: false }), toBar: (c, r) => (r.b > r.a ? Math.round(Math.min(1, Math.max(0, (c - r.a) / (r.b - r.a))) * 1000) : 0), fromBar: (v, r) => r.a + v / 1000 * (r.b - r.a) };
  let fullMode = false, cutEnded = false, cutTimer = null;
  const durTxt = (t) => (TR.shownSec(t) ? fmtTime(TR.shownSec(t)) : "");
  const seg = () => TR.range(current(), audio.duration, fullMode);
  const current = () => (qi >= 0 ? queue[qi] : null);
  const firstAct = (artist) => tidy(artist).split(/\s*,\s+|\s+feat\.?\s+|\s+ft\.?\s+/i)[0];
  const presentGenres = (items) => {
    const m = new Map();
    items.forEach((x) => { const g = x.genre || "Underground", k = g.toLowerCase(), e = m.get(k) || { g, n: 0 }; e.n++; m.set(k, e); });
    return [...m.values()].sort((a, b) => b.n - a.n || a.g.localeCompare(b.g));
  };
  const filteredTracks = () => musicGenre === "All" ? tracks : tracks.filter((t) => (t.genre || "Underground").toLowerCase() === musicGenre.toLowerCase());

  async function loadTracks() {
    const q = (cols) => db.from("tracks").select(cols)
      .eq("status", "published").order("published_at", { ascending: false }).limit(300);
    let { data, error } = await q("id,title,artist,genre,album,release_year,cover_url,audio_url,duration_sec,published_at,trim_start_ms,trim_end_ms,allow_full");
    if (error) ({ data, error } = await q("id,title,artist,genre,album,release_year,cover_url,audio_url,duration_sec,published_at")); // before music-v3-trim.sql: songs play in full
    if (error) ({ data, error } = await q("id,title,artist,genre,cover_url,audio_url,duration_sec,published_at")); // before music-v2.sql
    tracks = error ? [] : (data || []).filter((t) => /^https:\/\//i.test(t.audio_url || ""));
    renderMusicPills(); renderTrackList(); renderHomeTracks();
    emit("data", { type: "tracks", count: tracks.length });
  }
  function renderMusicPills() {
    const list = presentGenres(tracks);
    $("musicPills").hidden = list.length < 2;
    $("musicPills").innerHTML = [{ g: "All" }, ...list].map(({ g }) => `<button class="btn" type="button" aria-pressed="${g === musicGenre}" data-mg="${esc(g)}">${g === "All" ? "Every song" : esc(g)}</button>`).join("");
  }
  $("musicPills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mg]"); if (!b) return;
    musicGenre = b.dataset.mg; renderMusicPills(); renderTrackList(); Stage.ripple(.3);
  });
  const playFace = ic("play").replace('class="i"', 'class="i i-play"') + ic("pause").replace('class="i"', 'class="i i-pause"');
  const coverHtml = (t, opt) => `<span class="shot">${img(safeImageUrl(t.cover_url), t.id || t.title, opt)}</span>`;
  const songHtml = (t, from) => `<li><button class="row song" type="button" data-track="${esc(t.id)}"${from ? ` data-from="${from}"` : ""}><span class="sr verb">Play </span>${coverHtml(t)}<span class="fill"><b>${txt(t.title)}</b><small><span class="sr"> by </span>${txt(t.artist)}</small></span><span class="t">${durTxt(t)}</span><span class="go">${playFace}</span></button></li>`;
  const noSongs = `<li>${quiet("The radio is quiet.", "New songs play here as soon as the editors add them.")}</li>`;
  function renderTrackList() {
    const list = filteredTracks();
    $("playAll").disabled = $("shuffleAll").disabled = !list.length;
    $("trackList").innerHTML = list.length ? list.map((t) => songHtml(t)).join("") : tracks.length ? `<li>${quiet("No songs in this genre yet.")}</li>` : noSongs;
    glass(); markPlaying();
  }
  // Under the big word: what plays, or what waits
  function glass() {
    const t = current(), list = filteredTracks(), secs = list.reduce((n, x) => n + (TR.shownSec(x) || 0), 0), h = Math.floor(secs / 3600), m = Math.round(secs % 3600 / 60);
    $("glassA").textContent = t ? tidy(t.title) + "," : list.length ? count(list.length, "song") + "," : "No songs yet.";
    $("glassB").textContent = t ? tidy(t.artist) : list.length ? [h ? count(h, "hour") : "", m ? count(m, "minute") : ""].filter(Boolean).join(" and ") + (musicGenre === "All" ? ", picked by our editors. They keep playing while you read." : " of " + musicGenre + ".") : "They come as soon as the editors add them.";
  }
  function renderHomeTracks() {
    const el = $("homeTracks"); if (!el) return;
    el.innerHTML = tracks.length ? tracks.slice(0, 3).map((t) => songHtml(t, "all")).join("") : noSongs;
    markPlaying();
  }

  function playFrom(list, i, opts) {
    if (!list.length) return;
    queue = list.slice(); qi = Math.max(0, Math.min(i, queue.length - 1));
    const t = queue[qi];
    hideCutEnd(); fullMode = !!(opts && opts.full); cutEnded = false;
    const r = TR.range(t, NaN, fullMode);
    // the #t= media fragment starts the download at the cut; loadedmetadata below makes sure
    audio.src = t.audio_url + (r.cut && r.a > 0 ? "#t=" + r.a.toFixed(1) : "");
    audio.play().catch(() => {});
    showPlayer(t);
  }
  function showPlayer(t) {
    const first = $("player").hidden; $("player").hidden = false; document.body.classList.add("has-player"); if (first && view === "home" && window.scrollY < 80) Stage.fit(); // the title makes room
    $("plArt").innerHTML = img(safeImageUrl(t.cover_url), t.id || t.title);
    $("plTitle").textContent = tidy(t.title);
    $("plArtist").textContent = tidy(t.artist);
    syncNP(t);
    $("plCur").textContent = "0:00"; $("plDur").textContent = durTxt(t) || "0:00";
    setBar(0);
    syncCutUi(); showRating(t);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title, artist: t.artist, album: t.album || "UNDERGROUND, Basement Radio",
        artwork: t.cover_url ? [{ src: t.cover_url, sizes: "600x600" }] : [{ src: "/assets/icon-512.png", sizes: "512x512", type: "image/png" }]
      });
    }
    positionState(); markPlaying();
  }
  function step(dir) {
    if (!queue.length) return;
    if (dir < 0 && audio.currentTime - seg().a > 3) { hideCutEnd(); cutEnded = false; audio.currentTime = seg().a; audio.play().catch(() => {}); return; }
    qi = (qi + dir + queue.length) % queue.length;
    playFrom(queue, qi);
  }
  function togglePlay() {
    if (!current()) return playFrom(filteredTracks(), 0);
    if (audio.paused) {
      if (cutEnded) { hideCutEnd(); cutEnded = false; audio.currentTime = seg().a; }
      audio.play().catch(() => {});
    } else audio.pause();
  }
  function markPlaying() {
    const t = current(), playing = !!t && !audio.paused;
    document.querySelectorAll("[data-track]").forEach((el) => {
      const on = !!t && el.dataset.track === String(t.id);
      el.classList.toggle("current", on);
      if (on) el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current");
      const verb = el.querySelector(".verb"); if (verb) verb.textContent = on && playing ? "Pause " : "Play "; // for whoever listens to the page
    });
    document.body.classList.toggle("is-playing", playing);
    document.querySelectorAll(".js-play").forEach((b) => { b.setAttribute("aria-label", playing ? "Pause" : "Play"); const w = b.querySelector(".w"); if (w) w.textContent = playing ? "Pause" : "Play"; });
    $("npState").textContent = playing ? "Playing" : t ? "Paused" : "Stopped"; glass();
    emit("player", { trackId: t ? t.id : null, playing });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-track]"); if (!b) return;
    const t = current();
    if (t && String(t.id) === b.dataset.track) { togglePlay(); return; }
    const list = b.dataset.from === "all" ? tracks : (chartQueues[b.dataset.from] || filteredTracks());
    playFrom(list, list.findIndex((x) => String(x.id) === b.dataset.track));
  });
  $("playAll").onclick = () => playFrom(filteredTracks(), 0);
  $("shuffleAll").onclick = () => {
    const l = filteredTracks().slice();
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    playFrom(l, 0);
  };
  $("plPlay").onclick = togglePlay; $("npPlay").onclick = togglePlay;
  $("npPrev").onclick = () => step(-1);
  $("plNext").onclick = () => step(1); $("npNext").onclick = () => step(1);
  $("plClose").onclick = () => { // stop the radio
    audio.pause(); audio.removeAttribute("src"); audio.load();
    queue = []; qi = -1; hideCutEnd(); fullMode = false; cutEnded = false; syncCutUi();
    closeNP(); $("player").hidden = true; document.body.classList.remove("has-player");
    setBar(0); markPlaying();
  };

  // One position, two sliders: the thin one under the small player and the big one in the song sheet
  const fill = (el) => el.style.setProperty("--at", (el.value - el.min) / (el.max - el.min) * 100 + "%");
  function setBar(v) { ["plSeek", "npSeek"].forEach((id) => { $(id).value = Math.round(v * 1000); fill($(id)); }); }
  let seeking = false;
  const previewSeek = (e) => {
    seeking = true; setBar(e.target.value / 1000);
    const r = seg(); if (r.b > r.a) $("plCur").textContent = $("npCur").textContent = fmtTime(TR.fromBar(e.target.value, r) - r.a);
  };
  const commitSeek = (e) => {
    const r = seg(); if (r.b > r.a) { hideCutEnd(); cutEnded = false; audio.currentTime = Math.min(TR.fromBar(e.target.value, r), r.b - 0.25); }
    seeking = false;
  };
  ["plSeek", "npSeek"].forEach((id) => { $(id).addEventListener("input", previewSeek); $(id).addEventListener("change", commitSeek); });

  let lastVol = 1;
  const mutedUi = () => { $("plMute").innerHTML = audio.muted ? ic("volume") + "Sound on" : ic("mute") + "Mute"; fill($("plVol")); };
  $("plVol").addEventListener("input", () => { audio.volume = +$("plVol").value; audio.muted = audio.volume === 0; mutedUi(); });
  $("plMute").onclick = () => {
    if (audio.muted || audio.volume === 0) { audio.muted = false; audio.volume = lastVol || 1; }
    else { lastVol = audio.volume; audio.muted = true; }
    $("plVol").value = audio.muted ? 0 : audio.volume; mutedUi();
  };
  audio.addEventListener("timeupdate", () => {
    if (!isFinite(audio.duration) || !current()) return;
    const r = seg();
    if (r.cut && !cutEnded) {
      if (audio.currentTime < r.a - 0.5 && !audio.seeking) { audio.currentTime = r.a; return; }
      if (audio.currentTime >= r.b - 0.08) { endOfCut(); return; }
    }
    if (seeking) return;
    setBar(r.b > r.a ? Math.min(1, Math.max(0, (audio.currentTime - r.a) / (r.b - r.a))) : 0);
    const cur = fmtTime(Math.min(audio.currentTime, r.b) - r.a), len = fmtTime(r.b - r.a);
    $("plCur").textContent = $("npCur").textContent = cur; $("plDur").textContent = $("npDur").textContent = len;
    $("plSeek").setAttribute("aria-valuetext", cur + " of " + len); $("npSeek").setAttribute("aria-valuetext", cur + " of " + len);
  });
  // Buffering: the play button waits
  ["waiting", "loadstart"].forEach((ev) => audio.addEventListener(ev, () => { if (audio.getAttribute("src")) document.body.classList.add("pl-loading"); }));
  ["playing", "pause", "canplay", "error", "emptied"].forEach((ev) => audio.addEventListener(ev, () => document.body.classList.remove("pl-loading")));
  audio.addEventListener("loadedmetadata", () => {
    if (!isFinite(audio.duration) || !current()) return;
    const r = seg();
    if (r.cut && Math.abs(audio.currentTime - r.a) > 0.3 && audio.currentTime < r.a) audio.currentTime = r.a; // Safari ignores #t= sometimes
    $("plDur").textContent = $("npDur").textContent = fmtTime(r.b - r.a);
    positionState();
  });
  audio.addEventListener("play", markPlaying);
  audio.addEventListener("pause", markPlaying);
  audio.addEventListener("ended", () => {
    if (TR.isCut(current()) && !fullMode && !cutEnded) { endOfCut(); return; }
    if (qi < queue.length - 1) step(1); else markPlaying();
  });
  // End of a cut: offer the full song (if the admin allows it) or move on after 8 seconds
  function endOfCut() {
    const t = current(); cutEnded = true;
    audio.pause();
    const hasNext = qi < queue.length - 1;
    if (!TR.fullAllowed(t)) { cutEnded = false; if (hasNext) step(1); else { audio.currentTime = seg().a; cutEnded = true; markPlaying(); } return; }
    $("plCutEnd").hidden = false; $("plCutNext").hidden = !hasNext;
    let left = 8;
    const tick = () => { $("plCutNext").textContent = `Next song in ${left}`; };
    tick(); clearInterval(cutTimer);
    cutTimer = setInterval(() => {
      left--; tick();
      if (left <= 0) { hideCutEnd(); if (hasNext) step(1); else markPlaying(); }
    }, 1000);
    markPlaying();
  }
  function hideCutEnd() { clearInterval(cutTimer); cutTimer = null; $("plCutEnd").hidden = true; }
  function setFull(on) {
    const t = current(); if (!t || !TR.isCut(t) || !TR.fullAllowed(t)) return;
    const wasEnded = cutEnded;
    fullMode = !!on; hideCutEnd(); cutEnded = false;
    const r = seg();
    if (wasEnded && fullMode) audio.currentTime = 0; // heard the cut, now the whole song from the top
    else if (audio.currentTime < r.a || audio.currentTime >= r.b) audio.currentTime = r.a;
    audio.play().catch(() => {});
    syncCutUi(); positionState();
    $("plDur").textContent = $("npDur").textContent = fmtTime(r.b - r.a);
  }
  const srcLine = (t) => t.preview ? "30-second preview from Deezer" : [t.album, t.release_year, TR.isCut(t) ? (fullMode ? "full song" : "cut, " + durTxt(t)) : ""].filter(Boolean).join(", ") || t.genre || "Basement Radio";
  function syncCutUi() {
    const t = current(), cut = TR.isCut(t), can = cut && TR.fullAllowed(t), b = $("npFull");
    b.hidden = !can; b.textContent = fullMode ? "Back to the short cut" : "Play the full song"; b.setAttribute("aria-pressed", String(fullMode));
    if (t) $("npSrc").textContent = tidy(srcLine(t));
  }
  function positionState() {
    try {
      const r = seg();
      if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState || !(r.b > r.a)) return;
      navigator.mediaSession.setPositionState({ duration: r.b - r.a, position: Math.min(r.b - r.a, Math.max(0, audio.currentTime - r.a)), playbackRate: audio.playbackRate || 1 });
    } catch { /* older browsers */ }
  }
  $("npFull").addEventListener("click", () => setFull(!fullMode));
  $("plCutFull").addEventListener("click", () => setFull(true));
  $("plCutNext").addEventListener("click", () => { hideCutEnd(); step(1); });
  audio.addEventListener("error", () => {
    if (!audio.getAttribute("src")) return;
    toast("warning", "This song can't be played", queue.length > 1 ? "Skipping to the next one." : "Try another one.", { duration: 3500 });
    if (queue.length > 1) setTimeout(() => step(1), 800); else markPlaying();
  });
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => audio.play());
    navigator.mediaSession.setActionHandler("pause", () => audio.pause());
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    try { navigator.mediaSession.setActionHandler("seekto", (d) => { const r = seg(); if (d && isFinite(d.seekTime) && r.b > r.a) { audio.currentTime = r.a + Math.min(r.b - r.a - 0.25, Math.max(0, d.seekTime)); positionState(); } }); } catch { /* not supported */ }
  }

  // ---- The pulse: the metal beats with the song -----------------------------
  // A copy of the sound is listened to, never the sound itself, so nothing here can silence the radio. Where a copy
  // is not allowed (Safari, songs from another server) the metal keeps a calm beat of its own.
  let ear = null; const bins = new Uint8Array(64);
  function hear() {
    if (calm() || !audio.captureStream || !window.AudioContext) return;
    try {
      if (!ear) { const box = new AudioContext(), node = box.createAnalyser(); node.fftSize = 128; node.smoothingTimeConstant = .55; ear = { box, node, stream: audio.captureStream(), from: null, track: null, heard: 0 }; }
      const track = ear.stream.getAudioTracks().find((t) => t.readyState === "live");
      if (track && track !== ear.track) { ear.from?.disconnect(); ear.from = ear.box.createMediaStreamSource(new MediaStream([track])); ear.from.connect(ear.node); ear.track = track; }
      ear.heard = performance.now(); ear.box.resume();
    } catch { ear?.box.close?.().catch(() => {}); ear = { off: true }; }
  }
  const rest = () => { if (ear && ear.box) ear.box.suspend().catch(() => {}); }; // nothing to listen to: no battery used
  audio.addEventListener("playing", () => { if (!document.hidden && !(ear && ear.off)) hear(); });
  audio.addEventListener("pause", rest);
  document.addEventListener("visibilitychange", () => { if (document.hidden) rest(); else if (!audio.paused && !(ear && ear.off)) hear(); });
  Stage.listen(() => {
    if (audio.paused || !current()) return 0;
    if (ear && ear.track) {
      ear.node.getByteFrequencyData(bins); let v = 0; for (let i = 1; i < 14; i++) v += bins[i]; v /= 13 * 235;
      if (v > .02) { ear.heard = performance.now(); return Math.min(1, v * v); }
      if (performance.now() - ear.heard < 1500) return 0;
    }
    return .34 * Math.exp(-3.6 * (audio.currentTime * 1.8 % 1));
  });

  // ---- Now playing (the sheet) ---------------------------------------------
  // Real artwork for songs without a cover: /api/cover looks it up (cached at the edge)
  const coverCache = new Map();
  function findCover(a, t) {
    const k = (a + "|" + (t || "")).toLowerCase();
    if (!coverCache.has(k)) coverCache.set(k, fetch(`/api/cover?a=${encodeURIComponent(a)}${t ? "&t=" + encodeURIComponent(t) : ""}`).then((r) => r.ok ? r.json() : null).then((j) => j && j.url).catch(() => null));
    return coverCache.get(k);
  }
  function syncNP(t) {
    if (!t || $("np").hidden) return;
    $("npTitle").textContent = tidy(t.title);
    $("npArtist").innerHTML = ic("bands") + txt(firstAct(t.artist)); $("npArtist").setAttribute("href", bandUrl(firstAct(t.artist)));
    $("npSrc").textContent = tidy(srcLine(t));
    const cover = (src) => { if (current() !== t) return; $("npArt").innerHTML = img(safeImageUrl(src), t.id || t.title, { first: true }); };
    if (t.cover_url) cover(t.cover_url); else { cover(""); findCover(t.artist, t.title).then((u) => { if (u) cover(u); }); }
    $("npDur").textContent = durTxt(t) || "0:00";
    renderUpNext(); syncCutUi();
  }
  // Up next: the following songs in the current queue (tap to jump)
  function renderUpNext() {
    const next = [];
    for (let k = 1; k <= 3 && queue.length > 1; k++) { const i = (qi + k) % queue.length; if (i === qi || next.some((x) => x.i === i)) break; next.push({ i, t: queue[i] }); }
    $("npNextWrap").hidden = !next.length;
    $("npList").innerHTML = next.map(({ i, t }) => `<li><button class="row" type="button" data-q="${i}">${coverHtml(t)}<span class="fill"><b>${txt(t.title)}</b><small>${txt(t.artist)}</small></span><span class="t">${durTxt(t)}</span><span class="go">${ic("play")}</span></button></li>`).join("");
  }
  $("npList").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) playFrom(queue, +b.dataset.q); });
  function openNP() { if (!current()) return; openSheet($("np")); syncNP(current()); showRating(current()); }
  function closeNP() { closeSheet($("np")); }
  $("plOpen").addEventListener("click", openNP); $("plTop").addEventListener("click", () => { if ($("np").hidden) openNP(); else closeNP(); });
  $("npClose").addEventListener("click", closeNP);
  $("npArtist").addEventListener("click", closeNP);

  // ---- Sheets: the song and the demo form ------------------------------------
  // A sheet lies over everything. The page and the dock behind it are inert, so Tab stays inside.
  let sheetFrom = null;
  const openSheets = () => [...document.querySelectorAll(".sheet:not([hidden]):not(.closing)")];
  const behind = (off) => { $("world").inert = off; $("dock").inert = off; $("shade").hidden = !off; document.documentElement.classList.toggle("locked", off); };
  function openSheet(el) {
    if (el.classList.contains("closing")) { el.classList.remove("closing"); el.hidden = true; }
    if (!el.hidden) return;
    openSheets().forEach((x) => closeSheet(x, true));
    sheetFrom = document.activeElement; el.hidden = false; el.scrollTop = 0; behind(true);
    $("plTop").setAttribute("aria-expanded", String(el.id === "np"));
    el.focus({ preventScroll: true });
  }
  function closeSheet(el, now) {
    if (el.hidden || el.classList.contains("closing")) return;
    if (el.id === "np") $("plTop").setAttribute("aria-expanded", "false");
    const done = () => { if (now !== true && !el.classList.contains("closing")) return; el.hidden = true; el.classList.remove("closing"); el.style.transform = ""; };
    if (!openSheets().some((x) => x !== el)) behind(false);
    if (now !== true) sheetFrom?.focus?.({ preventScroll: true });
    el.classList.add("closing"); if (calm() || now === true) return done();
    setTimeout(done, 220);
  }
  $("shade").addEventListener("click", () => openSheets().forEach((x) => closeSheet(x)));
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-close]"); if (b) closeSheet(b.closest(".sheet")); });
  // Pull the song down to close it (phones)
  let pullY = null, pullT = 0;
  $("np").addEventListener("touchstart", (e) => { pullY = $("np").scrollTop <= 0 && e.touches.length === 1 && !e.target.closest("input") ? e.touches[0].clientY : null; pullT = e.timeStamp; }, { passive: true });
  $("np").addEventListener("touchmove", (e) => { if (pullY == null) return; const dy = e.touches[0].clientY - pullY; if (dy < 0) { pullY = null; $("np").style.transform = ""; return; } $("np").style.transform = `translateY(${dy}px)`; }, { passive: true });
  $("np").addEventListener("touchend", (e) => { if (pullY == null) return; const dy = e.changedTouches[0].clientY - pullY; pullY = null; if (dy > 110 || (dy > 30 && dy / Math.max(1, e.timeStamp - pullT) > .5)) closeNP(); else $("np").style.transform = ""; });

  // ---- Rating in the player --------------------------------------------------
  let rateFor = null;
  function paintStars(n) { document.querySelectorAll("#plRate [data-star]").forEach((b) => { b.classList.toggle("on", +b.dataset.star <= n); b.setAttribute("aria-checked", String(+b.dataset.star === n)); }); }
  async function showRating(t) {
    const box = $("plRate");
    rateFor = t && !t.preview && /^[0-9a-f-]{36}$/i.test(String(t.id)) ? t : null;
    box.hidden = !rateFor; if (!rateFor || $("np").hidden) return;
    paintStars(0); $("plAvg").textContent = "";
    const id = rateFor.id;
    const [avg, mine] = await Promise.all([
      db.rpc("ug_track_rating", { p_track: id }).then((r) => r.data?.[0] || r.data).catch(() => null),
      user ? db.from("track_ratings").select("stars").eq("track_id", id).eq("user_id", user.id).maybeSingle().then((r) => r.data).catch(() => null) : null
    ]);
    if (!rateFor || rateFor.id !== id) return;
    paintStars(mine?.stars || 0);
    $("plAvg").textContent = avg && avg.votes ? `${Number(avg.avg_stars).toFixed(1)} out of 5 from ${count(avg.votes, "vote")}${user ? "" : ". Sign in to add yours."}` : (user ? "Nobody has rated this song yet." : "Sign in to rate this song.");
  }
  $("plRate").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-star]"); if (!b || !rateFor) return;
    if (!user) { closeNP(); requireAuth("rate songs"); return; }
    const stars = +b.dataset.star, id = rateFor.id;
    paintStars(stars);
    const { error } = await db.from("track_ratings").upsert({ track_id: id, user_id: user.id, stars, updated_at: new Date().toISOString() }, { onConflict: "track_id,user_id" });
    if (error) {
      toast("error", "Rating not saved", /track_ratings|schema cache|does not exist/i.test(error.message || "") ? "Ratings aren't switched on yet." : friendly(error), { duration: 6000 });
      showRating(rateFor); return;
    }
    toast("success", `Rated ${stars} out of 5`, "It counts toward our readers' chart.", { duration: 3000 });
    showRating(rateFor);
    if (view === "charts") loadCharts();
    peek = null; paintPeek();
  });

  // ---- Charts --------------------------------------------------------------
  // Our readers: members' star ratings on our own songs (Supabase functions in charts.sql).
  // The world: Deezer popularity via /api/charts (cached 6 h).
  let chartSrc = "global", chartPeriod = "week", chartsBusy = 0;
  let chartGroup = null, chartGenre = null; // genre filter from assets/genres.js
  const globalCache = new Map(), chartQueues = {};
  const groupObj = () => (UGG && chartGroup ? UGG.GROUPS.find((g) => g.name === chartGroup) : null);
  const genreLabel = () => chartGenre || chartGroup || "";
  const genreList = () => chartGenre ? [chartGenre] : (groupObj() ? [chartGroup, ...groupObj().items] : null);

  async function fetchGlobal(scoped) {
    const qs = scoped && chartGenre ? "?genre=" + encodeURIComponent(chartGenre) : scoped && chartGroup ? "?group=" + encodeURIComponent(chartGroup) : "";
    if (!globalCache.has(qs)) globalCache.set(qs, fetch("/api/charts" + qs).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.hits) throw new Error(j.error || "Global chart unavailable");
      return j;
    }).catch((e) => { globalCache.delete(qs); throw e; }));
    const j = await globalCache.get(qs);
    // Previews are fetched fresh at play time (/api/preview) because Deezer's links expire
    const src = (h) => h.id ? "/api/preview?id=" + encodeURIComponent(h.id) : h.preview;
    if (!j.queue) j.queue = j.hits.filter((h) => h.id || h.preview).map((h) => ({
      id: "dz-" + h.rank + "-" + h.title, title: h.title, artist: h.artist, genre: "30s preview",
      album: h.album, cover_url: h.cover, audio_url: src(h), duration_sec: 30, preview: true
    }));
    return j;
  }
  async function fetchCommunity(period, limit, genres) {
    const args = { p_period: period, p_limit: limit };
    if (genres) args.p_genres = genres;
    const [h, b] = await Promise.all([db.rpc("ug_chart_tracks", args), db.rpc("ug_chart_bands", args)]);
    if (h.error || b.error) throw (h.error || b.error);
    return { hits: h.data || [], bands: b.data || [] };
  }
  const stars = (v, n) => `${Number(v).toFixed(1)} out of 5, ${count(n, "vote")}`;
  // A bar shows how far each one is behind the first
  const chartRow = (i, title, line, w, tag, extra, face) => `<li><${tag} class="row rank${face ? " song" : ""}" ${extra}><span class="no"><span class="sr">Number </span>${i + 1}</span>${face ? `<span class="sr verb">Play </span>` : ""}<span class="fill"><b>${title}</b>${line ? `<small><span class="sr">, </span>${line}</small>` : ""}</span><span class="go">${face || ic("right")}</span>${w ? `<i class="bar-i" style="--w:${w.toFixed(3)};--n:${i}"></i>` : ""}</${tag}></li>`;
  const bandRow = (name, line, i, w) => chartRow(i, txt(name), esc(line), w, "a", `href="${bandUrl(name)}"`);
  const hitRow = (id, title, artist, line, i, from, play, w) => play ? chartRow(i, txt(title), txt(artist) + (line ? ", " + esc(line) : ""), w, "button", `type="button" data-track="${esc(id)}" data-from="${from}"`, playFace)
    : `<li><div class="row rank"><span class="no">${i + 1}</span><span class="fill"><b>${txt(title)}</b><small>${txt(artist)}</small></span></div></li>`;
  const communityHit = (t, i, from) => hitRow(t.id, t.title, t.artist, stars(t.avg_stars, t.votes), i, from, true, t.avg_stars / 5);
  const globalHit = (h, i, from) => hitRow("dz-" + h.rank + "-" + h.title, h.title, h.artist, "", i, from, h.id || h.preview ? true : null);
  const emptyRow = (title, text) => `<li>${quiet(title, text)}</li>`;

  async function loadCharts() {
    const run = ++chartsBusy, L = genreLabel(), what = L ? esc(L) : "metal";
    document.querySelectorAll(".cs-btn").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.src === chartSrc)));
    $("periodWrap").hidden = chartSrc !== "community"; $("periodPick").value = chartPeriod;
    const wait = `<li>${quiet("Counting the votes", "One moment.")}</li>`;
    $("chartBands").innerHTML = $("chartHits").innerHTML = wait;
    const put = (bands, hits, foot) => { $("chartBands").innerHTML = bands; $("chartHits").innerHTML = hits; if (foot != null) $("chartFoot").innerHTML = foot; markPlaying(); };
    if (chartSrc === "community") {
      $("chartsLead").textContent = `The ten ${L ? tidy(L) + " " : ""}bands and songs our members rate highest.`;
      const foot = "Open a song in the player and give it one to five stars. You need a free account. A song with many votes ranks above a song with one perfect vote.";
      try {
        const d = await fetchCommunity(chartPeriod, 10, genreList());
        if (run !== chartsBusy) return;
        chartQueues.community = d.hits.map((t) => ({ ...t }));
        const none = chartPeriod === "week" && !L ? "No votes in the last 7 days" : L ? `No rated ${esc(L)} songs yet` : "No ratings yet";
        put(d.bands.length ? d.bands.map((b, i) => bandRow(b.artist, stars(b.avg_stars, b.votes), i, b.avg_stars / 5)).join("") : emptyRow(none, "Bands appear here when their songs are rated."),
          d.hits.length ? d.hits.map((t, i) => communityHit(t, i, "community")).join("") : emptyRow(none, `Play something on the <a class="link" href="#/music">radio</a> and rate it.`), foot);
      } catch (e) {
        if (run !== chartsBusy) return;
        const setup = /ug_chart|function|schema cache|does not exist/i.test(e.message || "");
        const box = emptyRow(setup ? "This chart is not open yet" : "The chart did not load", setup ? "The editors still have to switch on ratings." : "Check your connection and try again.");
        put(box, box, foot);
      }
      return;
    }
    $("chartsLead").textContent = `The ten biggest ${L ? tidy(L) : "metal"} bands and songs in the world right now.`;
    try {
      const j = await fetchGlobal(true);
      if (run !== chartsBusy) return;
      chartQueues.global = j.queue;
      const from = j.playlist ? `the Deezer playlist ${j.playlist.link && /^https:\/\//.test(j.playlist.link) ? `<a class="link" href="${esc(j.playlist.link)}" target="_blank" rel="noopener">${txt(j.playlist.title)}</a>` : txt(j.playlist.title)}` : `<a class="link" href="https://www.deezer.com" target="_blank" rel="noopener">Deezer</a> playlists`;
      const foot = `Counted from ${from}, updated ${timeAgo(j.updated)}. Bands are ranked by fans, songs by plays. Press a song for a 30-second preview.`;
      if (j.empty) { const box = emptyRow(`No world chart for ${what} yet`, "Deezer has no playlist for this style. Try a broader genre."); put(box, box, ""); return; }
      const none = emptyRow("Nothing to count", "Try again later.");
      const most = Math.max(1, ...j.bands.map((b) => b.fans || 0));
      put(j.bands.map((b, i) => bandRow(b.name, b.fans ? nfc.format(b.fans) + " fans" : "popularity " + b.popularity, i, b.fans ? b.fans / most : 0)).join("") || none, j.hits.map((h, i) => globalHit(h, i, "global")).join("") || none, foot);
    } catch {
      if (run !== chartsBusy) return;
      const box = emptyRow("The world chart did not load", "The source did not answer. Try again in a few minutes.");
      put(box, box, "");
    }
  }
  function renderGenreNav() {
    if (!UGG) { $("gnGroups").closest("label").hidden = true; return; }
    const opt = (v, label, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(label)}</option>`, g = groupObj();
    $("gnGroups").innerHTML = opt("", "Every genre", !chartGroup) + UGG.GROUPS.map((x) => opt(x.name, x.name, chartGroup === x.name)).join("");
    $("gnSubsWrap").hidden = !g;
    if (g) $("gnSubs").innerHTML = opt("", "Every style", !chartGenre) + g.items.filter((i) => i.toLowerCase() !== g.name.toLowerCase()).map((i) => opt(i, i, chartGenre === i)).join("");
  }
  $("gnGroups").addEventListener("change", (e) => { chartGroup = e.target.value || null; chartGenre = null; renderGenreNav(); loadCharts(); });
  $("gnSubs").addEventListener("change", (e) => { chartGenre = e.target.value || null; loadCharts(); });
  $("periodPick").addEventListener("change", (e) => { chartPeriod = e.target.value; loadCharts(); });
  document.querySelectorAll(".cs-btn").forEach((b) => b.addEventListener("click", () => { if (chartSrc !== b.dataset.src) { chartSrc = b.dataset.src; Stage.ripple(.45); loadCharts(); } }));
  // On a phone one list at a time: bands or songs
  $("genreNav").addEventListener("click", (e) => { const b = e.target.closest("[data-chart-show]"); if (!b) return; $("chartSheet").dataset.show = b.dataset.chartShow; $("genreNav").querySelectorAll("[data-chart-show]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); Stage.ripple(.25); });
  function openChartsGenre(g) {
    if (!UGG) return;
    const grp = UGG.GROUPS.find((x) => x.name.toLowerCase() === g.toLowerCase());
    if (grp) { chartGroup = grp.name; chartGenre = null; } else { chartGroup = UGG.groupOf(g); chartGenre = g; }
    renderGenreNav(); go("/charts"); if (view === "charts") loadCharts();
  }

  // Home: top 3 (members' all-time chart once it has 3 songs, otherwise the world chart)
  let peek = null;
  async function paintPeek() {
    if (!$("chartPeek")) return;
    if (!peek) peek = (async () => {
      try {
        const d = await fetchCommunity("all", 3);
        if (d.hits.length >= 3) { chartQueues.peek = d.hits; return { hint: "The three songs our readers rate highest.", html: d.hits.map((t, i) => communityHit(t, i, "peek")).join("") }; }
      } catch { /* the world chart stands in */ }
      try {
        const j = await fetchGlobal(); chartQueues.peek = j.queue;
        return { hint: "The three most played metal songs right now.", html: j.hits.slice(0, 3).map((h, i) => globalHit(h, i, "peek")).join("") };
      } catch { return null; }
    })();
    const p = await peek, el = $("chartPeek"); if (!el) return;
    if (!p) { peek = null; el.innerHTML = emptyRow("The chart did not load", "Try again in a few minutes."); return; }
    $("peekHint").textContent = p.hint; el.innerHTML = p.html; markPlaying();
  }

  // ---- The archive: every story by date, and the search ----------------------
  let pageSearchGenre = "ALL", pageSearchKind = "", pageSearchVideoOnly = false, pageSearchMonth = "", pageSearchQuery = "", moreGenres = false, shownRows = 40;
  const hl = (text, q) => {
    const t = txt(text || ""); if (!q) return t;
    const words = q.split(/\s+/).filter((w) => w.length > 1).map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return words.length ? t.replace(new RegExp("(" + words.join("|") + ")", "gi"), "<mark>$1</mark>") : t;
  };
  const lineHtml = (a, q) => `<li class="search-result-card"><a class="row search-result-main" href="/a/${keyOf(a)}"><span class="fill"><b>${hl(a.title, q)}</b><small>${txt([hasScore(a) ? "Review" : styleOf(a), hasVideo(a) ? "video" : ""].filter(Boolean).join(", "))}</small></span>${hasScore(a) ? `<span class="limit" role="img" aria-label="${fmtScore(a.score)} out of 10">${fmtScore(a.score)}</span>` : ""}<span class="go">${ic("right")}</span></a></li>`;
  const datesHtml = (rows, q) => {
    let year = new Date().getFullYear();
    return daysOf(rows).map((d) => {
      const x = new Date(d.date), y = x.getFullYear(), yr = y !== year ? " " + y : ""; year = y;
      return `<section class="date"><h2>${x.getDate()} ${monthOf(x)}${yr}<small>${weekday(d.date)}</small></h2><ul class="rows">${d.items.map((a) => lineHtml(a, q)).join("")}</ul></section>`;
    }).join("");
  };
  const monthKey = (d) => { const x = new Date(d); return x.getFullYear() + "-" + (x.getMonth() + 1); };
  function renderSearchPage(sub) {
    $("findTitle").textContent = sub === "search" ? "Search" : "Every story"; $("findTitle").removeAttribute("aria-label");
    $("pageSearchInput").value = pageSearchQuery; shownRows = 40;
    if (!searchIndex) $("pageSearchCount").textContent = "Opening the archive";
    paintSearchPage(searchIndex || articles);
    loadSearchIndex().then((rows) => { if (view === "search") paintSearchPage(rows); });
  }
  function paintSearchPage(rows) {
    const q = pageSearchQuery.trim(), low = fold(q);
    const genres = presentGenres(rows.filter((a) => a.genre)), top = q ? genres.filter(({ g }) => g.toLowerCase() === pageSearchGenre.toLowerCase()) : moreGenres ? genres : genres.slice(0, 5);
    const word = (f, label, on) => `<button class="btn" type="button" data-search-filter="${esc(f)}" aria-pressed="${on}">${esc(label)}</button>`;
    const all = pageSearchGenre === "ALL" && !pageSearchVideoOnly && !pageSearchKind && !pageSearchMonth;
    const months = q ? [] : [...new Map(rows.map((a) => [monthKey(a.published_at), a.published_at]))]; // jump to a month instead of scrolling to it
    const box = $("pageSearchFilters"), at = box.scrollLeft;
    box.innerHTML = [word("ALL", "Everything", all), word("VIDEO", "Videos", pageSearchVideoOnly), word("kind:Review", "Reviews", pageSearchKind === "Review"), word("kind:Feature", "Features", pageSearchKind === "Feature"),
      ...(months.length > 1 ? months.map(([k, d]) => word("month:" + k, monthOf(d) + (new Date(d).getFullYear() === new Date().getFullYear() ? "" : " " + new Date(d).getFullYear()), pageSearchMonth === k)) : []),
      ...top.map(({ g }) => word(g, g, pageSearchGenre.toLowerCase() === g.toLowerCase()))].join("")
      + (!q && genres.length > top.length ? `<button type="button" class="btn" data-more-genres>${genres.length - top.length} more genres${ic("right")}</button>` : "");
    box.scrollLeft = at;
    // Bands, songs and genres that match what is typed
    let side = "";
    if (q) {
      const names = new Map(); rows.forEach((a) => { const n = tidy(a.band_name).trim(); if (n && !VARIOUS.test(n)) names.set(bandSlug(n), n); }); tracks.forEach((t) => names.set(bandSlug(firstAct(t.artist)), firstAct(t.artist)));
      const bandMatches = [...names.values()].filter((n) => fold(n).includes(low)).sort((a, b) => fold(a).indexOf(low) - fold(b).indexOf(low) || a.length - b.length).slice(0, 4);
      const songs = tracks.filter((t) => [t.title, t.artist, t.album, t.genre].some((x) => fold(x).includes(low))).slice(0, 4);
      const styles = UGG ? [...new Map([...UGG.GROUPS.map((g) => g.name), ...UGG.ALL].filter((g) => fold(g).includes(low)).map((g) => [g.toLowerCase(), g])).values()].slice(0, 8) : [];
      if (bandMatches.length) side += `<h2>Bands</h2><ul class="rows found-bands">${bandMatches.map((n) => bandRowHtml(n)).join("")}</ul>`;
      if (songs.length) side += `<h2>Songs</h2><ol class="rows songs">${songs.map((t) => songHtml(t, "all")).join("")}</ol>`;
      if (styles.length) side += `<h2>Charts by genre</h2><p class="chips">${styles.map((g) => `<button class="btn" type="button" data-sr-genre="${esc(g)}">${esc(g)}</button>`).join("")}</p>`;
    }
    const found = $("pageBandSuggestions"); if (found.dataset.html !== side) { found.innerHTML = side; found.dataset.html = side; found.hidden = !side; markPlaying(); }
    const hits = rows.filter((a) => {
      const tags = Array.isArray(a.tags) ? a.tags.join(" ") : (a.tags || "");
      const text = fold([a.title, a.band_name, a.genre, a.excerpt, a.album_name, tags].join(" "));
      return (!low || low.split(/\s+/).every((w) => text.includes(w))) && (!pageSearchVideoOnly || hasVideo(a)) && (!pageSearchKind || a.kind === pageSearchKind || (pageSearchKind === "Review" && hasScore(a)))
        && (pageSearchGenre === "ALL" || String(a.genre || "").toLowerCase() === pageSearchGenre.toLowerCase()) && (q || !pageSearchMonth || monthKey(a.published_at) === pageSearchMonth);
    });
    if (searchIndex || q) $("pageSearchCount").textContent = hits.length ? cap(count(hits.length, "story", "stories")) + (q ? ` with “${tidy(q)}”` : "") : "";
    const none = loadFailed && !rows.length ? errorHtml() : q ? quiet(`No story mentions “${txt(q)}”.`, "Try a shorter word, or the name of a band.", q.length > 2 ? `<a class="btn" href="${bandUrl(q)}">Open the page of ${txt(q)}</a>` : "") : quiet("No stories here yet.");
    $("pageSearchResults").innerHTML = hits.length ? datesHtml(hits.slice(0, shownRows), q) + (hits.length > shownRows ? `<p class="more"><button class="btn big" type="button" data-more-rows>More stories${ic("down")}</button></p>` : "") : `<div class="pad">${none}</div>`;
  }
  let typing = 0;
  $("pageSearchInput").addEventListener("input", (e) => {
    pageSearchQuery = e.target.value; shownRows = 40; clearTimeout(typing);
    typing = setTimeout(() => { paintSearchPage(searchIndex || articles); if (location.pathname === "/search") history.replaceState(history.state, "", "/search" + (pageSearchQuery.trim() ? "?q=" + encodeURIComponent(pageSearchQuery.trim()) : "")); }, 90);
  });
  $("pageSearchFilters").addEventListener("click", (e) => {
    if (e.target.closest("[data-more-genres]")) { moreGenres = true; paintSearchPage(searchIndex || articles); return; }
    const b = e.target.closest("[data-search-filter]"); if (!b) return; const f = b.dataset.searchFilter; shownRows = 40;
    if (f === "ALL") { pageSearchGenre = "ALL"; pageSearchVideoOnly = false; pageSearchKind = pageSearchMonth = ""; }
    else if (f === "VIDEO") pageSearchVideoOnly = !pageSearchVideoOnly;
    else if (f.startsWith("kind:")) pageSearchKind = pageSearchKind === f.slice(5) ? "" : f.slice(5);
    else if (f.startsWith("month:")) pageSearchMonth = pageSearchMonth === f.slice(6) ? "" : f.slice(6);
    else pageSearchGenre = pageSearchGenre.toLowerCase() === f.toLowerCase() ? "ALL" : f;
    paintSearchPage(searchIndex || articles);
    $("pageSearchFilters").querySelector(`[data-search-filter="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  });
  $("pageSearchResults").addEventListener("click", (e) => { if (!e.target.closest("[data-more-rows]")) return; const n = shownRows; shownRows += 60; paintSearchPage(searchIndex || articles); $("pageSearchResults").querySelectorAll(".search-result-main")[n]?.focus({ preventScroll: true }); });
  $("askGo").addEventListener("click", () => { const first = results()[0]; if ($("pageSearchInput").value.trim() && first) { first.focus(); first.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); } else $("pageSearchInput").focus(); });
  $("pageBandSuggestions").addEventListener("click", (e) => { const g = e.target.closest("[data-sr-genre]"); if (g) openChartsGenre(g.dataset.srGenre); });
  const results = () => [...$("view-search").querySelectorAll(".found-bands a, .found .song, .search-result-main")];
  $("view-search").addEventListener("keydown", (e) => {
    const input = $("pageSearchInput");
    if (e.key === "Enter" && e.target === input) { e.preventDefault(); results()[0]?.click(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = results(), i = items.indexOf(document.activeElement);
    if (e.target === input) { if (e.key === "ArrowDown") { e.preventDefault(); items[0]?.focus(); } return; }
    if (i < 0) return; e.preventDefault();
    if (e.key === "ArrowUp" && i === 0) input.focus(); else items[Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))].focus();
  });
  document.addEventListener("keydown", (e) => {
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") && document.activeElement.type !== "range";
    if ((e.key === "/" && !inField) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) {
      openSheets().forEach((x) => closeSheet(x, true));
      e.preventDefault(); if (view !== "search") go("/search", "key"); $("pageSearchInput").focus(); $("pageSearchInput").select();
    } else if (e.key === "Escape") openSheets().forEach((x) => closeSheet(x));
  });

  // ---- Bands: from A to Z -------------------------------------------------
  let letter = "", bandQuery = ""; // letter: "" = the ones we write about most, "*" = all, "#" = numbers and signs
  const bandsOf = (rows) => {
    const m = new Map();
    for (const a of rows) { const n = tidy(a.band_name).trim(); if (!n || VARIOUS.test(n)) continue; const k = bandSlug(n) || n, b = m.get(k) || { name: n, n: 0, last: a.published_at, genre: "" }; b.n++; if (!b.genre || /^underground$/i.test(b.genre)) b.genre = a.genre; m.set(k, b); }
    return [...m.values()];
  };
  const initial = (n) => { const c = fold(n).replace(/^the /, "").replace(/^[^\p{L}\p{N}]+/u, "")[0] || ""; return /[a-z]/.test(c) ? c.toUpperCase() : "#"; };
  const bandRowHtml = (n, line = "") => `<li><a class="row act" href="${bandUrl(n)}"><span class="fill"><b>${txt(n)}</b></span>${line ? `<span class="t">${line}</span>` : ""}<span class="go">${ic("right")}</span></a></li>`;
  async function renderBands() {
    const el = $("view-bands");
    if (!el.firstChild) {
      el.innerHTML = `<header class="place"><h1 class="caps">Bands</h1></header>
        <div class="find come" style="--n:1"><label class="sr" for="bandFind">Find a band</label>${ic("search")}<input id="bandFind" type="search" placeholder="Find a band" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
        <div class="chips letters come" style="--n:2" id="letters" role="group" aria-label="Bands by letter"></div>
        <h2 class="sr" id="bandsNow"></h2><ol class="rows come" style="--n:3" id="bandList" aria-labelledby="bandsNow"></ol>`;
      $("letters").addEventListener("click", (e) => { const b = e.target.closest("[data-letter]"); if (!b || (b.dataset.letter === letter && !bandQuery)) return; letter = b.dataset.letter; bandQuery = $("bandFind").value = ""; Stage.ripple(.3); paintBands(); $("letters").querySelector(`[data-letter="${CSS.escape(letter)}"]`)?.focus({ preventScroll: true }); });
      $("bandFind").addEventListener("input", (e) => { bandQuery = e.target.value; paintBands(); });
      $("bandFind").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("bandList").querySelector("a")?.click(); } });
    }
    paintBands();
    await loadSearchIndex(); if (view === "bands") paintBands();
  }
  function paintBands() {
    const all = bandsOf(searchIndex || articles), q = fold(bandQuery).trim(), have = new Set(all.map((b) => initial(b.name))), box = $("letters"), at = box.scrollLeft;
    $("bandFind").placeholder = all.length > 5 && searchIndex ? `Find one of ${nf.format(all.length)} bands` : "Find a band";
    const key = (c, label, name) => `<button class="btn${label.length > 1 ? " word" : ""}" type="button" data-letter="${c}" aria-pressed="${!q && c === letter}"${label.length > 1 || have.has(c) ? "" : " disabled"}${name ? ` aria-label="${name}"` : ""}>${label}</button>`;
    box.innerHTML = key("", "Most stories") + [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ#"].map((c) => key(c, c, c === "#" ? "Numbers and other signs" : "Bands with " + c)).join("") + key("*", "All"); box.scrollLeft = at;
    const az = (a, b) => fold(a.name).replace(/^the /, "").localeCompare(fold(b.name).replace(/^the /, ""));
    const list = q ? all.filter((b) => fold(b.name).includes(q)).sort((a, b) => fold(a.name).indexOf(q) - fold(b.name).indexOf(q) || az(a, b)) : !letter ? all.sort((a, b) => b.n - a.n || new Date(b.last) - new Date(a.last)).slice(0, 24) : letter === "*" ? all.sort(az) : all.filter((b) => initial(b.name) === letter).sort(az);
    $("bandsNow").textContent = q ? `Bands with “${tidy(bandQuery)}”` : !letter ? "The bands we write about most" : letter === "*" ? "All bands" : letter === "#" ? "Numbers and other signs" : "Bands with " + letter;
    $("bandList").innerHTML = list.map((b) => bandRowHtml(b.name, count(b.n, "story", "stories"))).join("") || `<li>${quiet(q ? `No band called “${txt(bandQuery)}” here yet.` : "No bands yet.", q ? "Try fewer letters. Or send us their music." : "")}</li>`;
  }

  // ---- One band ------------------------------------------------------------
  let bandRun = 0;
  const nameFromSlug = (slug) => {
    const s = bandSlug(slug), hit = [...(searchIndex || articles).map((a) => tidy(a.band_name)), ...tracks.map((t) => firstAct(t.artist))].find((n) => n && bandSlug(n) === s);
    return hit || s.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  };
  async function renderBand(slug) {
    const run = ++bandRun, safeSlug = bandSlug(slug), el = $("view-band");
    const paint = (rows, done, again) => {
      const stories = rows.filter((a) => a && a.published_at && tidy(a.band_name).split(/\s*,\s+/).concat(tidy(a.band_name)).some((n) => bandSlug(n) === safeSlug));
      const name = stories.length ? [tidy(stories[0].band_name), ...tidy(stories[0].band_name).split(/\s*,\s+/)].find((n) => bandSlug(n) === safeSlug) : nameFromSlug(safeSlug);
      const genres = [...new Set(stories.map((a) => a.genre).filter((g) => g && !/^underground$/i.test(g)))];
      const songs = tracks.filter((t) => tidy(t.artist).split(/\s*,\s+/).some((n) => bandSlug(n) === safeSlug)), first = stories[stories.length - 1], best = stories.filter(hasScore).sort((a, b) => b.score - a.score)[0];
      document.title = name + " | UNDERGROUND";
      const facts = !stories.length ? (done ? `We have not written about ${txt(name)} yet.` : "Looking through the archive") : stories.length === 1 ? `One story, on ${dayMonth(first.published_at)}.` : `${cap(count(stories.length, "story", "stories"))} since ${dayMonth(first.published_at)}. The latest is from ${dayMonth(stories[0].published_at)}.`;
      const h = el.querySelector("h1");
      if (again && h) { if (el.dataset.name !== name) { h.innerHTML = head(name); h.removeAttribute("aria-label"); Stage.fitWord(h); } }
      else el.innerHTML = `<header class="low"><h1 class="caps">${head(name)}</h1><p id="bhStats"></p><p class="keys come" style="--n:1"><a class="btn" href="#/bands">${ic("left")}All bands</a></p></header><div id="bandBody"></div>`;
      $("bhStats").innerHTML = facts + (best ? ` We gave ${best.album_name ? txt(best.album_name) : "them"} ${fmtScore(best.score)} out of 10.` : "") + (genres.length ? ` ${genres.map(esc).join(", ")}.` : "");
      $("bandBody").innerHTML = `${songs.length ? `<section class="part come" style="--n:2" aria-labelledby="hearT"><div class="head"><h2 class="caps" id="hearT">Hear them</h2></div><ol class="rows songs">${songs.map((t) => songHtml(t, "all")).join("")}</ol></section>` : ""}
        ${stories.length ? `<section class="part come" style="--n:3" aria-label="Stories &amp; videos" id="bhStories"><div class="head"><h2 class="caps">Stories</h2>${stories.length > 1 ? steps : ""}</div><div class="rail">${stories.slice(0, 6).map((a, i) => cardHtml(a, false, !i, " search-result-card")).join("")}</div>${stories.length > 6 ? datesHtml(stories.slice(6)) : ""}</section>` : done ? `<div class="pad come" style="--n:2;padding-top:28px">${quiet("No stories yet.", "Do you know them well? Tell us about them.", `<a class="btn main" href="mailto:${CONTACT}">${ic("mail")}Write to us</a>`)}</div>` : ""}`;
      el.dataset.name = name; markPlaying();
    };
    const known = searchIndex || articles; paint(known, !!searchIndex);
    if (!searchIndex) { const rows = await loadSearchIndex(); if (run === bandRun && view === "band") { document.documentElement.dataset.how = "still"; paint(rows, true, true); } } // the page is already there: only its text changes
  }

  // ---- One story -----------------------------------------------------------
  let currentArticle = null;
  // Related stories: read-only SELECTs from public.articles only.
  async function getRelatedStories(article) {
    const matches = (x) => String(x.id) !== String(article.id) &&
      ((article.band_name && x.band_name && !VARIOUS.test(article.band_name) && String(x.band_name).toLowerCase() === String(article.band_name).toLowerCase()) ||
       (article.genre && x.genre && String(x.genre).toLowerCase() === String(article.genre).toLowerCase()));
    const pool = new Map(articles.filter(matches).map((x) => [String(x.id), x]));
    if (pool.size < 4) {
      const jobs = [];
      if (article.band_name) jobs.push(db.from("articles").select(ACOLS).eq("status", "published").eq("band_name", article.band_name).neq("id", article.id).order("published_at", { ascending: false }).limit(4));
      if (article.genre) jobs.push(db.from("articles").select(ACOLS).eq("status", "published").eq("genre", article.genre).neq("id", article.id).order("published_at", { ascending: false }).limit(4));
      const found = await Promise.all(jobs.map((q) => q.then((r) => r.error ? [] : (r.data || [])).catch(() => [])));
      found.flat().forEach((x) => { if (matches(x)) pool.set(String(x.id), x); });
    }
    const same = (x) => (article.band_name && String(x.band_name || "").toLowerCase() === String(article.band_name).toLowerCase() ? 1 : 0);
    return [...pool.values()].sort((a, b) => same(b) - same(a) || new Date(b.published_at || 0) - new Date(a.published_at || 0)).slice(0, 4);
  }
  function relatedStoriesHtml(items) {
    const [a, ...rest] = items;
    return `<section class="part related-stories" aria-labelledby="relatedStoriesTitle"><div class="head"><h2 class="caps" id="relatedStoriesTitle">Read next</h2></div>
      <div class="next"><span class="shot">${picture(a, { big: true })}${film(a)}</span><div><p class="say">${metaLine(a)}</p><h3 class="caps"><a href="/a/${keyOf(a)}">${head(a.title)}</a></h3><span class="btn main big" aria-hidden="true">Read story${ic("right")}</span></div></div>
      ${rest.length ? `<ul class="rows narrow">${rest.map((x) => lineHtml(x)).join("")}</ul>` : ""}</section>`;
  }
  async function loadAffiliatePicks() {
    try {
      const response = await fetch("/data/affiliate-picks.json", { headers: { accept: "application/json" } });
      if (!response.ok) return "";
      const data = await response.json();
      const items = Array.isArray(data) ? data : data.items;
      const active = (Array.isArray(items) ? items : []).filter((x) => x && x.active === true && x.title && x.url)
        .map((x) => ({ ...x, href: safeExternalUrl(x.url), image: safeImageUrl(x.image_url) }))
        .filter((x) => x.href).slice(0, 4);
      if (!active.length) return "";
      return `<section class="box affiliate-picks" aria-labelledby="affiliatePicksTitle"><h2 class="caps" id="affiliatePicksTitle">Our picks</h2>
        <ul class="rows" style="padding:0">${active.map((x) => `<li><a class="row" href="${esc(x.href)}" target="_blank" rel="noopener noreferrer sponsored"><span class="shot">${img(x.image, x.title)}</span><span class="fill"><b>${txt(String(x.title).slice(0, 100))}</b><small>${txt(String(x.subtitle || "").slice(0, 140))} ${txt(String(x.price_label || "See it").slice(0, 60))}</small></span><span class="go">${ic("outside")}</span></a></li>`).join("")}</ul>
        <p class="small">${active.some((x) => x.affiliate === true) ? "Some of these are affiliate links: UNDERGROUND may earn a commission, at no extra cost to you." : "Gear and merch picked by the editors. Links open in a new tab."}</p></section>`;
    } catch { return ""; }
  }
  function safeExternalUrl(value) {
    try { const u = new URL(String(value || "")); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : ""; }
    catch { return ""; }
  }
  function safeImageUrl(value) {
    if (!value) return "";
    try { const u = new URL(String(value), location.origin); return ["https:", "http:"].includes(u.protocol) ? u.href : ""; }
    catch { return ""; }
  }
  const verdictWord = (v) => v >= 9 ? "Essential" : v >= 8 ? "Excellent" : v >= 7 ? "Strong" : v >= 6 ? "Solid" : v >= 5 ? "Mixed" : "Weak";
  function verdictHtml(a) {
    const v = Number(a.score);
    return `<div class="verdict" role="img" aria-label="Review score ${fmtScore(v)} out of 10, ${verdictWord(v)}"><span class="score">${fmtScore(v)}</span><p><b>${verdictWord(v)}</b><span>Out of ten${a.album_name ? `, for ${txt(a.album_name)}` : ""}</span></p></div>`;
  }
  // Long titles are set smaller, so the first lines of the story are on the first screen
  const titleSize = (t) => { const n = tidy(t).length; return Math.round((n > 92 ? 40 : n > 78 ? 44 : n > 62 ? 48 : n > 44 ? 54 : 64) * Math.min(1.1, window.innerWidth / 407) * (window.innerWidth >= 900 ? 1.35 : 1)); };
  const findArticle = (key) => articles.find((x) => x.slug === key || String(x.id) === key);
  async function openArticle(key, run) {
    const body = $("readerBody"); let a = findArticle(key);
    $("saveBtn").disabled = $("shareBtn").disabled = !a;
    if (!a) {
      body.innerHTML = `<div class="story bare" role="status"><span class="sr">Opening the story</span><div class="ghosts"><i class="lead" style="border-radius:0"></i><div class="pad" style="display:grid;gap:12px;padding-top:20px"><i style="width:92%;height:44px"></i><i style="width:70%;height:44px"></i><i style="height:120px;margin-top:12px"></i></div></div></div>`; $("comments").hidden = true; $("readerExtras").innerHTML = "";
      const q = db.from("articles").select(ACOLS).eq("status", "published");
      const { data, error } = await (/^[0-9a-f-]{36}$|^\d+$/i.test(key) ? q.eq("id", key) : q.eq("slug", key)).maybeSingle();
      if (run !== routeRun) return;
      a = data;
      if (error && !a) { body.innerHTML = `<div class="story pad" style="padding-top:96px" role="alert">${quiet("The story did not load.", "Check your connection, then try again.", `<button class="btn main" type="button" data-retry-load>Try again</button>`)}</div>`; return; }
    }
    if (!a) { lost("Gone", "This story is not here. It may have been moved or taken down."); return; }
    currentArticle = a; $("saveBtn").disabled = $("shareBtn").disabled = false;
    const vid = videoIdOf(a), names = namesOf(a), band = tidy(a.band_name).trim(), real = band && !VARIOUS.test(band);
    body.innerHTML = `<div class="story">${vid ? ytEmbed(vid, " lead") : `<span class="shot lead">${picture(a, { big: true, first: true })}</span>`}
      <div class="words"><h1 class="caps" id="readerTitle" style="--fs:${titleSize(a.title)}px">${head(a.title)}</h1>
        <p class="meta"><time datetime="${esc(a.published_at || "")}">${fmtDate(a.published_at)}</time>, ${txt(sortOf(a))}, ${readTime(a.content)}</p>
        <p class="keys">${real ? names.map((n) => `<a class="btn" href="${bandUrl(n)}" aria-label="Everything about ${txt(n)}">${ic("bands")}${txt(n)}</a>`).join("") : ""}<a class="btn" href="#comments" id="talkBtn">${ic("comment")}<span>Comments</span></a></p>
        ${hasScore(a) ? verdictHtml(a) : ""}
        <div class="prose">${a.excerpt ? `<p class="lede">${txt(a.excerpt)}</p>` : ""}${md(a.content, vid)}</div>
        <div class="filed">${real ? `<a class="btn big wide" href="${bandUrl(names[0])}">${ic("bands")}Everything about ${txt(names[0])}</a>` : ""}
        ${Array.isArray(a.tags) && a.tags.length ? `<p>More about</p><p class="chips wrap">${a.tags.map((t) => `<a class="btn" href="/search?q=${encodeURIComponent(tidy(t))}">${txt(t)}</a>`).join("")}</p>` : ""}</div>
      </div></div>`;
    $("readerExtras").innerHTML = "";
    document.title = tidy(a.title) + " | UNDERGROUND";
    updateSaveBtn(); renderComments(a); arrive();
    // Picks and related stories need extra requests: open the story now and add them when they arrive.
    Promise.all([getRelatedStories(a), loadAffiliatePicks()]).then(([related, affiliateHtml]) => {
      const box = $("readerExtras");
      if (currentArticle !== a || !box) return;
      box.innerHTML = (related.length ? relatedStoriesHtml(related) : "") + affiliateHtml;
    }).catch(() => { /* extras are optional */ });
  }
  $("bar").addEventListener("click", async (e) => {
    if (e.target.closest("[data-back]")) { if (cameFrom) history.back(); else go("/home"); return; }
    if (e.target.closest("#shareBtn")) {
      try {
        if (navigator.share) await navigator.share({ title: document.title, url: location.href });
        else { await navigator.clipboard.writeText(location.href); toast("success", "Link copied"); }
      } catch (err) { if (err?.name !== "AbortError") toast("warning", "Couldn't copy the link", location.href); }
      return;
    }
    if (e.target.closest("#saveBtn") && currentArticle) {
      const on = toggleBookmark(currentArticle); if (on === null) return;
      updateSaveBtn(); Stage.ripple(.3);
      toast("success", on ? "Story saved" : "Taken off your list", on ? "Find it under Menu, Saved stories." : "", { duration: 3000 });
    }
  });
  $("readerBody").addEventListener("click", (e) => { if (e.target.closest("#talkBtn")) { e.preventDefault(); $("comments").scrollIntoView({ behavior: calm() ? "auto" : "smooth" }); $("comments").focus({ preventScroll: true }); } });

  // ---- Saved stories: kept on this device --------------------------------------
  const BOOKMARK_KEY = "ug_saved_articles_v1";
  function readBookmarks() {
    try {
      const value = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || "[]");
      return Array.isArray(value) ? value.filter((x) => x && typeof x.slug === "string" && x.slug.trim()).map((x) => ({
        slug: x.slug.slice(0, 200), title: String(x.title || "Untitled story").slice(0, 300),
        band: String(x.band || "").slice(0, 160), genre: String(x.genre || "Underground").slice(0, 100),
        cover_image_url: safeImageUrl(x.cover_image_url), saved_at: String(x.saved_at || "")
      })) : [];
    } catch { return []; }
  }
  function writeBookmarks(items) {
    try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(items)); return true; }
    catch { toast("error", "Couldn't save the story", "Your browser storage is full or blocked. Free up some space, then try again."); return false; }
  }
  const bookmarkFor = (a) => ({
    slug: String(a.slug || a.id || ""), title: String(a.title || "Untitled story"),
    band: String(a.band_name || a.band || ""), genre: String(a.genre || "Underground"),
    cover_image_url: safeImageUrl(a.cover_image_url || ""), saved_at: new Date().toISOString()
  });
  function isBookmarked(a) { const slug = String(a?.slug || a?.id || ""); return !!slug && readBookmarks().some((x) => x.slug === slug); }
  function toggleBookmark(a) {
    const item = bookmarkFor(a); if (!item.slug) return false;
    const saved = readBookmarks(), exists = saved.some((x) => x.slug === item.slug);
    const next = exists ? saved.filter((x) => x.slug !== item.slug) : [item, ...saved];
    return writeBookmarks(next) ? !exists : null;
  }
  function updateSaveBtn() {
    const b = $("saveBtn"); if (!b) return;
    const on = !!(currentArticle && isBookmarked(currentArticle));
    b.setAttribute("aria-pressed", String(on));
    b.innerHTML = ic(on ? "saved" : "save") + (on ? "Saved" : "Save");
    b.setAttribute("aria-label", on ? "Saved. Press to take it off your list" : "Save this story");
  }
  function savedArticlesHtml() {
    const saved = readBookmarks();
    return `<section class="box" id="saved" aria-labelledby="savedArticlesTitle" tabindex="-1"><h2 class="caps" id="savedArticlesTitle">Saved stories</h2>
      ${saved.length ? `<ul class="rows" style="padding:0">${saved.map((a) => `<li class="saved-row"><a class="row" href="/a/${encodeURIComponent(a.slug)}"><span class="fill"><b>${txt(a.title)}</b><small>${txt([a.band && !VARIOUS.test(a.band) ? a.band : "", a.genre].filter(Boolean).join(", "))}</small></span><span class="go">${ic("right")}</span></a><button class="btn round" type="button" data-bookmark-remove="${esc(a.slug)}" aria-label="Take ${txt(a.title)} off your list">${ic("close")}</button></li>`).join("")}</ul>`
      : `<p>Nothing saved yet. Press Save on any story and it waits here, on this device.</p><p><a class="btn" href="#/home">Go to the news${ic("right")}</a></p>`}</section>`;
  }
  window.addEventListener("storage", (e) => { if (e.key === BOOKMARK_KEY) { updateSaveBtn(); if (view === "account") renderAccount(); } });

  // ---- Accounts --------------------------------------------------------------
  let user = null, profile = null, isAdmin = false, recovery = false;
  let authTab = "signin", pendingEmail = "";
  let demoFresh = true; // the demo form is cleared and prefilled on the next open
  const AUTH_REDIRECT = location.origin + "/?auth=1";
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const myName = () => profile?.display_name || user?.user_metadata?.display_name || (user?.email || "").split("@")[0] || "Reader";
  const notReady = (err) => !!err && (err.code === "42P01" || err.code === "PGRST205" || err.code === "PGRST200" || /does not exist|schema cache|relationship/i.test(err.message || ""));
  function friendly(err) {
    const m = err?.message || "Something went wrong. Please try again.";
    if (/Invalid login credentials/i.test(m)) return "Wrong email or password.";
    if (/Email not confirmed/i.test(m)) return "Confirm your email first. Look for our link in your inbox.";
    if (/already registered|already been registered/i.test(m)) return "An account with this email already exists. Sign in instead.";
    if (/Password should be|weak password/i.test(m)) return "Choose a stronger password, at least 8 characters.";
    if (/rate limit|too many/i.test(m)) return "Too many attempts. Wait a moment, then try again.";
    if (/Signups not allowed|signup is disabled/i.test(m)) return "New accounts are closed at the moment.";
    if (/Failed to fetch|NetworkError/i.test(m)) return "No connection. Check it, then try again.";
    return m;
  }
  // Marks a field invalid for sighted and screen-reader users alike, pointing it at the message.
  let errSeq = 0;
  function setInvalid(el, on, err) {
    if (!el) return;
    if (on) { el.setAttribute("aria-invalid", "true"); if (err) { if (!err.id) err.id = "ugErr" + (++errSeq); el.setAttribute("aria-describedby", err.id); } }
    else { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
  }
  const shakeEl = (el) => { if (el && !calm()) el.animate([{ transform: "none" }, { transform: "translateX(-9px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-4px)" }, { transform: "none" }], { duration: 260, easing: "ease-out" }); };
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.classList.add("busy"); btn.textContent = label || "Wait"; }
    else { btn.disabled = false; btn.classList.remove("busy"); if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  }
  function requireAuth(reason, then) {
    const here = location.pathname === "/" ? location.hash || "#/home" : location.pathname + location.search;
    sessionStorage.setItem("ug_return", here);
    if (then) sessionStorage.setItem("ug_then", then);
    toast("info", "Sign in to " + reason, "An account is free.", { duration: 4500 });
    authTab = "signin"; go("/account");
    return false;
  }
  function updateNav() {
    const name = user ? myName().split(/\s+/)[0] : "", label = !user ? "Sign in" : name.length < 9 ? name : "Account"; // the button at the top has room for some eight letters
    document.querySelectorAll("[data-account]").forEach((a) => { a.querySelector(".w").textContent = a.dataset.account === "long" ? (user ? "Your account" : "Sign in or join") : label; if (a.dataset.account !== "long") a.setAttribute("aria-label", user ? "Your account, " + myName() : "Sign in or make an account"); });
    $("menuAdmin").hidden = !isAdmin;
  }
  async function refreshUser() {
    if (!user) { profile = null; isAdmin = false; }
    else {
      const [p, adm] = await Promise.all([
        db.from("profiles").select("display_name,favorite_genres,created_at").eq("id", user.id).maybeSingle(),
        db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle()
      ]);
      profile = p.data || { display_name: myName(), favorite_genres: [], created_at: user.created_at };
      isAdmin = !!adm.data;
    }
    updateNav(); updateSaveBtn();
    if (view === "account") renderAccount();
    if (currentArticle && view === "article") renderComments(currentArticle);
    emit("user", { signedIn: !!user });
  }
  const takeReturn = () => { const back = sessionStorage.getItem("ug_return"), then = sessionStorage.getItem("ug_then"); sessionStorage.removeItem("ug_return"); sessionStorage.removeItem("ug_then"); return { back, then }; };
  const goBack = ({ back, then }) => { if (back && back !== "#/account") go(back.startsWith("#") ? back.slice(1) : back); if (then === "demo") setTimeout(openDemo, 400); };
  function afterSignIn() {
    const fromEmail = new URLSearchParams(location.search).has("auth");
    if (fromEmail) history.replaceState(history.state, "", location.pathname + location.hash);
    const r = takeReturn();
    if (fromEmail && !recovery) toast("success", "You're in", "Your account is ready.");
    if (!recovery) goBack(r);
  }
  db.auth.onAuthStateChange((evt, session) => {
    if (evt === "SIGNED_OUT") demoFresh = true; // never show one account's draft to the next
    const prev = user?.id || null;
    user = session?.user || null;
    if (evt === "PASSWORD_RECOVERY") { recovery = true; go("/account"); }
    if (evt === "SIGNED_OUT") recovery = false;
    if (prev !== (user?.id || null) || evt === "PASSWORD_RECOVERY" || evt === "USER_UPDATED") {
      setTimeout(async () => { await refreshUser(); if (evt === "SIGNED_IN" && !prev) afterSignIn(); }, 0);
    }
  });

  const pwField = (name, label, auto, extra = "") => `<label class="field"><span>${label}</span><span class="pw-wrap"><input name="${name}" type="password" autocomplete="${auto}" minlength="8" required ${extra}><button class="pw-toggle btn" type="button" aria-label="Show the password">Show</button></span></label>`;
  const strengthHtml = `<div class="strength" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="small" id="pwHint">At least 8 characters. Letters, numbers and symbols together make it stronger.</p>`;
  const errLine = `<p class="form-error" role="alert" hidden></p>`;
  // The site key is public. Empty = captcha off. Turn on: put the key here, deploy, THEN enable
  // Supabase → Authentication → Attack Protection → Captcha (Turnstile) with the secret key.
  const TURNSTILE_SITE_KEY = "";
  const captcha = TURNSTILE_SITE_KEY ? `<div class="captcha" aria-label="Security check"></div>` : "";

  const officeH = (title, line) => `<header class="low"><h1 class="caps">${title}</h1>${line ? `<p>${line}</p>` : ""}</header>`;
  function guestHtml() {
    const tab = (id, label) => `<button class="btn" type="button" role="tab" aria-selected="${authTab === id}" data-tab-btn="${id}">${label}</button>`;
    const swap = `<div class="seg" style="margin:0" role="tablist" aria-label="Account">${tab("signin", "Sign in")}${tab("signup", "New account")}</div>`, back = `<p><button class="btn" type="button" data-tab-btn="signin">${ic("left")}Back to sign in</button></p>`;
    let form;
    if (authTab === "signup") form = `${swap}<form class="form" data-form="signup" novalidate>
        <label class="field"><span>Name</span><input name="name" autocomplete="nickname" maxlength="40" required><small>It stands next to your comments.</small></label>
        <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
        ${pwField("password", "Password", "new-password", "data-strength")}${strengthHtml}${errLine}${captcha}
        <button class="btn main big wide" type="submit">Make my account</button>
        <p class="small">It is free. By making an account you accept our <a class="link" href="/terms.html" target="_blank" rel="noopener noreferrer">terms</a> and <a class="link" href="/privacy.html" target="_blank" rel="noopener noreferrer">privacy policy</a>. Keep comments respectful.</p></form>`;
    else if (authTab === "forgot") form = `<form class="form" data-form="forgot" novalidate><h2 class="caps">New password</h2><p>We send you a link to choose one.</p>
        <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>${errLine}${captcha}
        <button class="btn main big wide" type="submit">Send the link</button>${back}</form>`;
    else if (authTab === "check") form = `<div class="form"><h2 class="caps">Check your inbox</h2><p>We sent a link to <b>${esc(pendingEmail)}</b>. Open it on this device to go on. It can take a minute, and it may land in spam.</p>${back}</div>`;
    else form = `${swap}<form class="form" data-form="signin" novalidate>
        <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
        ${pwField("password", "Password", "current-password")}${errLine}${captcha}
        <button class="btn main big wide" type="submit">Sign in</button><p><button class="btn" type="button" data-tab-btn="forgot">I forgot my password</button></p></form>`;
    return `${officeH(authTab === "signup" ? "New account" : "Sign in", "With a free account you can comment, rate songs and send us your demo.")}<section class="box come" style="--n:1;margin-top:24px" aria-label="Your details">${form}</section>${savedArticlesHtml()}`;
  }
  const recoveryHtml = () => `${officeH("New password", "Choose one you do not use anywhere else.")}<section class="box" style="margin-top:24px"><form class="form" data-form="recover" novalidate>
      ${pwField("password", "New password", "new-password", "data-strength")}${strengthHtml}${pwField("confirm", "The same again", "new-password")}${errLine}
      <button class="btn main big wide" type="submit">Save the password</button></form></section>`;
  function memberHtml() {
    const name = myName(), since = new Date(profile?.created_at || user.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }), favs = new Set(profile?.favorite_genres || []);
    return `<header class="low"><h1 class="caps member-name">${txt(name)}</h1><p>${txt(user.email || "")}, here since ${since}.</p>
        <p class="keys">${isAdmin ? `<a class="btn main" href="/admin.html">${ic("key")}Admin panel</a>` : ""}<button class="btn" type="button" data-action="signout">${ic("exit")}Sign out</button></p></header>
      ${savedArticlesHtml()}
      <section class="box"><h2 class="caps">Your demos</h2><ul class="stack" id="myDemos"><li>Looking them up</li></ul><p><button class="btn" type="button" data-demo-open>${ic("demo")}Send a demo</button></p></section>
      <section class="box"><h2 class="caps">Your name</h2><form class="form" data-form="profile" novalidate>
        <label class="field"><span>Name next to your comments</span><input name="name" maxlength="40" value="${esc(name)}" required></label>
        <fieldset class="field"><legend>Favourite genres, up to 8</legend><div class="chips wrap" style="padding:0">${(UGG ? UGG.GROUPS.map((x) => x.name) : GENRES).map((g) => `<button class="btn" type="button" data-fav="${esc(g)}" aria-pressed="${favs.has(g)}">${esc(g)}</button>`).join("")}</div></fieldset>
        ${errLine}<button class="btn main big wide" type="submit">Save</button></form></section>
      <section class="box danger-zone"><h2 class="caps">Leave for good</h2><p>This deletes your account, profile, comments, saved stories, ratings and demos. It cannot be undone.</p>
        <div class="dz-confirm" hidden><label class="field"><span>Type DELETE to confirm</span><input name="dzWord" autocomplete="off" spellcheck="false"></label></div>
        <p><button class="btn" type="button" data-action="delete-account">Delete my account</button></p></section>`;
  }
  let tsReady = null, tsToken = "", tsWidget = null;
  const loadTurnstile = () => tsReady || (tsReady = new Promise((res) => {
    window.__ugTs = () => res(window.turnstile);
    const sc = document.createElement("script");
    sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__ugTs";
    sc.async = true; sc.onerror = () => res(null); document.head.append(sc);
  }));
  async function mountCaptcha(host) {
    const box = TURNSTILE_SITE_KEY && host.querySelector(".captcha"); if (!box) return;
    const ts = await loadTurnstile(); if (!ts || !box.isConnected) return;
    tsToken = "";
    tsWidget = ts.render(box, { sitekey: TURNSTILE_SITE_KEY, theme: "dark", size: "flexible", callback: (t) => { tsToken = t; }, "expired-callback": () => { tsToken = ""; }, "error-callback": () => { tsToken = ""; } });
  }
  const resetCaptcha = () => { tsToken = ""; try { window.turnstile && tsWidget != null && window.turnstile.reset(tsWidget); } catch (e) { /* widget gone */ } };

  function renderAccount() {
    const el = $("view-account");
    el.innerHTML = user ? (recovery ? recoveryHtml() : memberHtml()) : guestHtml();
    if (!user) mountCaptcha(el);
    if (user && !recovery) loadMyDemos();
  }
  async function loadMyDemos() {
    if (!$("myDemos")) return;
    const { data, error } = await db.from("demo_submissions").select("id,band_name,genre,status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
    const box = $("myDemos"); if (!box) return;
    if (error) { box.innerHTML = `<li>${notReady(error) ? "Demos are not open yet." : "Your demos did not load. Reload the page to try again."}</li>`; return; }
    box.innerHTML = (data || []).length ? data.map((d) => `<li><b>${txt(d.band_name)}</b> <span>sent ${fmtDate(d.created_at)}, ${esc(d.status)}</span></li>`).join("") : `<li>None yet.</li>`;
  }
  function strength(pw) {
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
    return Math.min(4, s);
  }
  const acct = $("view-account");
  acct.addEventListener("click", async (e) => {
    const remove = e.target.closest("[data-bookmark-remove]");
    if (remove) { writeBookmarks(readBookmarks().filter((x) => x.slug !== remove.dataset.bookmarkRemove)); renderAccount(); toast("success", "Taken off your list"); return; }
    const t = e.target.closest("[data-tab-btn],[data-action],[data-demo-open],.pw-toggle,[data-fav]"); if (!t) return;
    if (t.dataset.tabBtn) { authTab = t.dataset.tabBtn; renderAccount(); if (finePointer) acct.querySelector(".form input")?.focus({ preventScroll: true }); else acct.querySelector(`[data-tab-btn="${authTab}"]`)?.focus({ preventScroll: true }); return; }
    if (t.dataset.action === "delete-account") {
      const box = t.closest(".danger-zone"), conf = box.querySelector(".dz-confirm"), input = box.querySelector("[name=dzWord]");
      if (conf.hidden) { conf.hidden = false; t.textContent = "Delete it for good"; input.focus(); return; }
      if (input.value.trim().toUpperCase() !== "DELETE") { shakeEl(input); toast("warning", "Type DELETE to confirm"); return; }
      busy(t, true, "Deleting");
      const { error } = await db.rpc("ug_delete_my_account");
      if (error) { busy(t, false); toast("error", "Couldn't delete your account", /ug_delete_my_account|schema cache/i.test(error.message || "") ? `This isn't switched on yet. Email ${CONTACT} and we delete it for you.` : friendly(error) + ` If it keeps failing, email ${CONTACT}.`, { duration: 9000 }); return; }
      await db.auth.signOut();
      toast("success", "Account deleted", "Your account and its data are gone. Thanks for being part of the scene.", { duration: 8000 });
      return;
    }
    if (t.dataset.action === "signout") { busy(t, true, "Signing out"); await db.auth.signOut(); toast("info", "Signed out"); return; }
    if (t.hasAttribute("data-demo-open")) { openDemo(); return; }
    if (t.classList.contains("pw-toggle")) {
      const i = t.parentElement.querySelector("input"), show = i.type === "password";
      i.type = show ? "text" : "password"; t.textContent = show ? "Hide" : "Show"; t.setAttribute("aria-label", show ? "Hide the password" : "Show the password"); return;
    }
    if (t.dataset.fav) {
      const on = t.getAttribute("aria-pressed") === "true";
      if (!on && t.parentElement.querySelectorAll('[aria-pressed="true"]').length >= 8) { toast("info", "Eight is the most", "Take one off to add another."); return; }
      t.setAttribute("aria-pressed", on ? "false" : "true");
    }
  });
  acct.addEventListener("input", (e) => {
    setInvalid(e.target, false);
    if (e.target.matches("[data-strength]")) { const s = strength(e.target.value); e.target.closest("form").querySelectorAll(".strength i").forEach((b, i) => b.classList.toggle("on", i < s)); }
  });
  acct.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target, kind = form.dataset.form;
    const err = form.querySelector(".form-error"), btn = form.querySelector('[type="submit"]');
    const val = (n) => (form.elements[n]?.value || "").trim();
    form.querySelectorAll("[aria-invalid]").forEach((i) => setInvalid(i, false));
    err.hidden = true;
    const fail = (msg, field) => {
      err.textContent = msg; err.hidden = false; shakeEl(err);
      if (field) { const i = form.elements[field]; setInvalid(i, true, err); i?.focus(); }
    };
    const needCaptcha = TURNSTILE_SITE_KEY && ["signin", "signup", "forgot"].includes(kind);
    if (needCaptcha && !tsToken) return fail("Finish the security check first.");
    const captchaToken = needCaptcha ? tsToken : undefined;
    if (needCaptcha) setTimeout(resetCaptcha, 0); // a token works once
    if (kind === "signin") {
      if (!EMAIL_RE.test(val("email"))) return fail("Enter your email address, like you@email.com.", "email");
      if (!form.elements.password.value) return fail("Enter your password.", "password");
      busy(btn, true, "Signing in");
      const { error } = await db.auth.signInWithPassword({ email: val("email"), password: form.elements.password.value, options: { captchaToken } });
      busy(btn, false);
      if (error) return fail(friendly(error));
      toast("success", "Welcome back");
      goBack(takeReturn());
      return;
    }
    if (kind === "signup") {
      const name = val("name");
      if (name.length < 2 || name.length > 40) return fail("Your name needs 2 to 40 characters.", "name");
      if (!EMAIL_RE.test(val("email"))) return fail("Enter your email address, like you@email.com.", "email");
      if (form.elements.password.value.length < 8) return fail("The password needs at least 8 characters.", "password");
      busy(btn, true, "Making it");
      const { data, error } = await db.auth.signUp({ email: val("email"), password: form.elements.password.value, options: { data: { display_name: name }, emailRedirectTo: AUTH_REDIRECT, captchaToken } });
      busy(btn, false);
      if (error) return fail(friendly(error));
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return fail("An account with this email already exists. Sign in instead.", "email");
      if (!data?.session) { pendingEmail = val("email"); authTab = "check"; renderAccount(); toast("success", "Almost there", "Confirm your email to open the account."); }
      else toast("success", "Account made", "Welcome, " + name + ".");
      return;
    }
    if (kind === "forgot") {
      if (!EMAIL_RE.test(val("email"))) return fail("Enter your email address, like you@email.com.", "email");
      busy(btn, true, "Sending");
      const { error } = await db.auth.resetPasswordForEmail(val("email"), { redirectTo: AUTH_REDIRECT, captchaToken });
      busy(btn, false);
      if (error) return fail(friendly(error));
      pendingEmail = val("email"); authTab = "check"; renderAccount();
      return;
    }
    if (kind === "recover") {
      const pw = form.elements.password.value;
      if (pw.length < 8) return fail("The password needs at least 8 characters.", "password");
      if (pw !== form.elements.confirm.value) return fail("The two passwords are not the same.", "confirm");
      busy(btn, true, "Saving");
      const { error } = await db.auth.updateUser({ password: pw });
      busy(btn, false);
      if (error) return fail(friendly(error));
      recovery = false;
      history.replaceState(history.state, "", location.pathname + location.hash);
      toast("success", "Password saved", "Use it the next time you sign in.");
      renderAccount();
      return;
    }
    if (kind === "profile") {
      const name = val("name");
      if (name.length < 2 || name.length > 40) return fail("Your name needs 2 to 40 characters.", "name");
      const favorite_genres = [...form.querySelectorAll('[data-fav][aria-pressed="true"]')].map((b) => b.dataset.fav);
      busy(btn, true, "Saving");
      const { error } = await db.from("profiles").upsert({ id: user.id, display_name: name, favorite_genres, updated_at: new Date().toISOString() });
      busy(btn, false);
      if (error) return fail(notReady(error) ? "Profiles are not open yet. Try again later." : friendly(error));
      profile = { ...(profile || {}), display_name: name, favorite_genres };
      updateNav(); acct.querySelector(".member-name").textContent = tidy(name);
      toast("success", "Saved");
    }
  });

  // ---- Comments ----------------------------------------------------------------
  const commentHtml = (c) => {
    const mine = user && (c.user_id === user.id || isAdmin);
    return `<li class="c-item" data-id="${esc(c.id)}"><p class="c-head"><b>${txt(c.profiles?.display_name || "Reader")}</b> <time datetime="${esc(c.created_at)}">${timeAgo(c.created_at)}</time>${mine ? ` <button class="c-del btn" type="button">Delete</button>` : ""}</p><p class="c-body">${esc(c.body)}</p></li>`;
  };
  const talk = (n) => { const b = $("talkBtn"); if (b) { b.querySelector("span").textContent = n ? cap(count(n, "comment")) : "Comments"; } return n ? cap(count(n, "comment")) : "Comments"; };
  async function renderComments(a) {
    const box = $("comments");
    box.hidden = false;
    box.innerHTML = `<h2 class="caps" id="commentsTitle">Comments</h2><p class="small">Loading</p>`;
    const { data, error } = await db.from("comments").select("id,body,created_at,user_id,profiles(display_name)")
      .eq("article_id", a.id).order("created_at", { ascending: false }).limit(300);
    if (currentArticle !== a) return;
    if (error) {
      if (notReady(error)) { box.hidden = true; box.innerHTML = ""; return; }
      box.innerHTML = `<h2 class="caps" id="commentsTitle">Comments</h2><p>The comments did not load. Reload the page to try again.</p>`;
      return;
    }
    const list = data || [];
    box.innerHTML = `<h2 class="caps" id="commentsTitle">${talk(list.length)}</h2>
      ${user ? `<form class="form" id="cForm" novalidate><label class="field"><span>Your comment <small id="cCount">0 / 2000</small></span><textarea id="cBody" name="body" rows="3" maxlength="2000"></textarea></label><button class="btn main big wide" type="submit">Post the comment</button></form>`
        : `<p>${list.length ? "You need a free account to join in." : "Nobody has said anything yet. You need a free account to be the first."}</p><p><button class="btn main" type="button" data-signin>${ic("account")}Sign in to comment</button></p>`}
      <ol class="c-list" id="cList">${list.map(commentHtml).join("")}</ol>`;
  }
  const comments = $("comments"), recount = () => { $("commentsTitle").textContent = talk($("cList").querySelectorAll(".c-item").length); };
  comments.addEventListener("input", (e) => { if (e.target.id === "cBody") { $("cCount").textContent = e.target.value.length + " / 2000"; setInvalid(e.target, false); } });
  comments.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!user || !currentArticle) return;
    const ta = $("cBody"), body = ta.value.trim(), btn = e.target.querySelector('[type="submit"]');
    if (!body) { setInvalid(ta, true); shakeEl(ta); ta.focus(); return; }
    busy(btn, true, "Posting");
    const { data, error } = await db.from("comments").insert({ article_id: currentArticle.id, user_id: user.id, body })
      .select("id,body,created_at,user_id,profiles(display_name)").single();
    busy(btn, false);
    if (error) return toast("error", "Comment not posted", notReady(error) ? "Comments are not open yet." : friendly(error));
    ta.value = ""; $("cCount").textContent = "0 / 2000";
    $("cList").insertAdjacentHTML("afterbegin", commentHtml(data)); recount();
    toast("success", "Comment posted", "", { duration: 2500 });
  });
  comments.addEventListener("click", async (e) => {
    if (e.target.closest("[data-signin]")) return requireAuth("comment");
    const del = e.target.closest(".c-del"); if (!del) return;
    if (!del.dataset.armed) {
      del.dataset.armed = "1"; del.textContent = "Really delete?";
      setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = "Delete"; } }, 3000);
      return;
    }
    const li = del.closest(".c-item");
    const { error } = await db.from("comments").delete().eq("id", li.dataset.id);
    if (error) return toast("error", "Couldn't delete the comment", friendly(error));
    li.remove(); recount();
  });

  // ---- Demos -------------------------------------------------------------------
  function openDemo() {
    if (!user) return requireAuth("send your demo", "demo");
    const f = $("demoForm");
    // What was typed survives closing the form; it is only cleared after a successful send.
    if (demoFresh) {
      demoFresh = false; f.reset();
      f.elements.contact_email.value = user.email || "";
      if (profile?.favorite_genres?.[0]) f.elements.genre.value = profile.favorite_genres[0];
    }
    f.querySelectorAll("[aria-invalid]").forEach((i) => setInvalid(i, false));
    f.querySelector('[data-count-for="message"]').textContent = f.elements.message.value.length + " / 1500";
    $("demoError").hidden = true;
    openSheet($("demoModal"));
    if (finePointer) setTimeout(() => f.elements.band_name.focus(), 60);
  }
  function closeDemo() { closeSheet($("demoModal")); }
  $("demoForm").addEventListener("input", (e) => {
    setInvalid(e.target, false);
    if (e.target.name === "message") $("demoForm").querySelector('[data-count-for="message"]').textContent = e.target.value.length + " / 1500";
  });
  $("demoForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, v = (n) => (f.elements[n].value || "").trim(), err = $("demoError");
    const fail = (msg, field) => { err.textContent = msg; err.hidden = false; shakeEl(err); if (field) { setInvalid(f.elements[field], true, err); f.elements[field].focus(); } };
    err.hidden = true;
    if (!v("band_name")) return fail("Tell us the name of the band or artist.", "band_name");
    let link = v("link");
    if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
    try { const u = new URL(link); if (u.protocol !== "https:" || !u.hostname.includes(".")) throw 0; } catch { return fail("Paste the full https:// link to your music.", "link"); }
    if (!EMAIL_RE.test(v("contact_email"))) return fail("Enter an email address we can write to.", "contact_email");
    const btn = $("demoSubmit");
    busy(btn, true, "Sending");
    const { error } = await db.from("demo_submissions").insert({
      user_id: user.id, band_name: v("band_name"), country: v("country") || null, genre: v("genre") || null,
      link, message: v("message") || null, contact_email: v("contact_email")
    });
    busy(btn, false);
    if (error) return fail(notReady(error) ? "Demos are not open yet. Try again later." : friendly(error));
    demoFresh = true;
    closeDemo();
    toast("success", "Demo sent", "Follow it under Account.");
    if (view === "account") loadMyDemos();
  });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-demo]")) openDemo(); });

  // ---- Newsletter ----------------------------------------------------------------
  $("ftNewsletter").innerHTML = `<form class="nl" data-nl="footer" novalidate><h2 class="caps">New stories by email</h2>
      <label class="field"><span>Your email</span><input type="email" name="email" autocomplete="email" required></label><button class="btn main big" type="submit">${ic("mail")}Subscribe</button>
      <p class="form-error nl-error" role="alert" hidden></p><p class="small">No spam. Leave whenever you like. Your address is only used for this, see <a class="link" href="/privacy.html">privacy</a>.</p></form>`;
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("form[data-nl]"); if (!f) return;
    e.preventDefault();
    const input = f.elements.email, email = input.value.trim(), btn = f.querySelector("button"), err = f.querySelector(".nl-error");
    const fail = (msg) => { err.textContent = msg; err.hidden = false; setInvalid(input, true, err); shakeEl(input); input.focus(); };
    if (!EMAIL_RE.test(email)) return fail("Enter your email address, like you@email.com.");
    setInvalid(input, false); err.hidden = true; busy(btn, true, "Joining");
    const { error } = await db.rpc("ug_subscribe", { p_email: email, p_source: f.dataset.nl });
    busy(btn, false);
    if (error) { fail(/ug_subscribe|function|schema cache/i.test(error.message || "") ? "The newsletter is not open yet. Try again later." : "That did not work: " + friendly(error)); return; }
    f.innerHTML = `<h2 class="caps">You're on the list</h2><p role="status">New stories go to ${esc(email)}.</p>`;
  });
  document.addEventListener("input", (e) => {
    const f = e.target.closest?.("form[data-nl]"); if (!f) return;
    setInvalid(e.target, false); const er = f.querySelector(".nl-error"); if (er) er.hidden = true;
  });

  // ---- About -----------------------------------------------------------------------
  async function renderAbout() {
    const paint = (rows, done) => {
      const names = bandsOf(rows).length, first = rows[rows.length - 1], reviews = rows.filter(hasScore).length;
      // Stories per week: one bar for each week, as high as the week was busy.
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const weeks = Array.from({ length: 12 }, (_, i) => { const from = new Date(start); from.setDate(from.getDate() - (11 - i) * 7); const to = new Date(from); to.setDate(to.getDate() + 7); return { from, n: rows.filter((a) => { const t = new Date(a.published_at); return t >= from && t < to; }).length }; });
      const used = weeks.slice(Math.max(0, weeks.findIndex((w) => w.n))), max = Math.max(1, ...used.map((w) => w.n));
      const so = `<h2 class="caps">So far</h2><p>${done ? `${cap(count(rows.length, "story", "stories"))} about ${nf.format(names)} bands since ${fmtDate(first && first.published_at)}, ${count(reviews, "review")} with a score among them.` : "Counting"}</p>
        ${used.length > 1 ? `<div class="weeks" role="img" aria-label="Stories per week: ${used.map((w) => `${dayMonth(w.from)} ${w.n}`).join(", ")}">${used.map((w, i) => `<span style="--h:${(w.n / max).toFixed(3)}"><b>${w.n}</b><i></i><small>${w.from.getDate()}<br>${i && used[i - 1].from.getMonth() === w.from.getMonth() ? "" : monthShort(w.from)}</small></span>`).join("")}</div><p class="small">Stories per week, by the Monday each week began.</p>` : ""}`;
      if ($("soFar")) { $("soFar").innerHTML = so; return; }
      $("aboutBody").innerHTML = `<header class="place"><h1 class="caps">About</h1><p class="come" style="--n:1">UNDERGROUND is an independent magazine for the heavy end of music: the bands, records and rooms behind metalcore, hardcore, deathcore and everything louder.</p></header>
        <div class="pad come" style="--n:2"><div class="prose"><p>No label pays us and nobody can buy a review. We write about what moves us, from arena breakdowns to demos recorded in a bedroom, and we write about it honestly.</p></div></div>
        <section class="box come" style="--n:3" id="soFar">${so}</section>
        <section class="box"><h2 class="caps">Write to us</h2><p>We read everything that comes in at ${CONTACT}.</p><p class="keys"><a class="btn main" href="mailto:${CONTACT}">${ic("mail")}Write an email</a><button class="btn" type="button" data-demo>${ic("demo")}Send a demo</button></p></section>`;
    };
    paint(searchIndex || articles, !!searchIndex); loadReaders();
    if (!searchIndex) { const rows = await loadSearchIndex(); if (view === "about") paint(rows, true); }
  }
  // Where our readers are: /api/readers (Cloudflare Web Analytics, percentages only). The block stays
  // hidden when the endpoint is not configured or has too little data.
  let readersAsked = false;
  async function loadReaders() {
    if (readersAsked) return; readersAsked = true;
    let d; try { d = await (await fetch("/api/readers")).json(); } catch { readersAsked = false; return; }
    if (!d || !d.ok || !Array.isArray(d.countries) || !d.countries.length) return;
    let names = null; try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch { /* old browser: codes */ }
    const label = (c) => c === "other" ? "Everywhere else" : names && /^[A-Z]{2}$/.test(c) ? names.of(c) || c : c;
    const top = Math.max(1, ...d.countries.map((c) => Number(c.pct) || 0));
    $("rcLegend").innerHTML = d.countries.map((c) => `<li><span>${esc(label(c.code))}</span><b>${Number(c.pct) || 0}%</b><i style="--w:${((Number(c.pct) || 0) / top).toFixed(3)}"></i></li>`).join("");
    if (d.days) $("rcDays").textContent = $("rcDays").textContent.replace(/last \d+ days/, `last ${Number(d.days)} days`);
    $("ftReaders").hidden = false;
  }

  // ---- The end of every page ------------------------------------------------------------
  $("ftYear").textContent = new Date().getFullYear();
  $("ftTop").onclick = () => { window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); };
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-retry-load]"); if (!btn || btn.disabled) return;
    busy(btn, true, "Loading");
    await load(); renderHome();
    if (view !== "home") paint("still");
    if (!loadFailed) toast("success", "Stories loaded"); else busy(btn, false);
  });

  // ---- Places and addresses ------------------------------------------------------------
  // Places live in the hash (#/music); stories, bands and the search have real paths (/a/<slug>)
  // that Google and link previews can read. Every address of the old site still works.
  const PLACES = { home: "home", articles: "search", search: "search", bands: "bands", music: "music", charts: "charts", menu: "menu", about: "about", account: "account", saved: "account" };
  const TITLES = { home: TITLE, articles: "Every story | UNDERGROUND", search: "Search | UNDERGROUND", bands: "Every band | UNDERGROUND", music: "Basement Radio | UNDERGROUND", charts: "The charts | UNDERGROUND", menu: "Menu | UNDERGROUND", about: "Who we are | UNDERGROUND", account: "Account | UNDERGROUND", saved: "Saved stories | UNDERGROUND" };
  // Every page: its button in the dock, the shape the metal takes, and how large it stands ("full" above the title,
  // "low" beside it, "read" as a drop on the edge of the bar)
  const STANDS = { home: ["news", "news", "full"], search: ["news", "search", "low"], article: ["news", "drop", "read"], bands: ["bands", "bands", "full"], band: ["bands", "bands", "low"], music: ["radio", "radio", "full"], charts: ["charts", "charts", "full"], menu: ["menu", "menu", "full"], about: ["menu", "news", "full"], account: ["menu", "person", "low"], lost: ["menu", "cross", "low"] };
  // A broken escape in the address (/a/%E0, /band/abc%) must not stop the router.
  const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  let routeRun = 0, hereId = 0, shownUrl = "", cameFrom = false, coming = "";
  const scrolls = new Map(), newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  function whereTo() {
    const legacy = location.hash.match(/^#\/a\/(.+)$/); // old share links: /#/a/slug → /a/slug
    if (legacy) history.replaceState(history.state, "", "/a/" + legacy[1]);
    const path = location.pathname.replace(/\/+$/, "") || "/", sub = (location.hash.match(/^#\/(\w+)/) || [])[1];
    const pm = path.match(/^\/a\/([^/]+)$/), bm = path.match(/^\/band\/([^/]+)$/);
    if (sub) { if (path !== "/") history.replaceState(history.state, "", "/" + location.hash); return PLACES[sub] ? { view: PLACES[sub], sub } : { view: "lost" }; }
    if (pm) return { view: "article", key: safeDecode(pm[1]) };
    if (bm) return { view: "band", key: safeDecode(bm[1]) };
    if (path === "/search") return { view: "search", sub: "search", q: new URLSearchParams(location.search).get("q") || "" };
    if (path === "/" || path === "/index.html") return { view: "home", sub: "home" };
    return { view: "lost" };
  }
  // The browser's own bar takes the colour of the page, also when it was changed in the Theme Manager
  function barColour() { document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#000000"; Stage.colour(); }
  document.addEventListener("ug:theme", barColour);
  function show(v, how) {
    view = v; document.body.dataset.view = v; const [dock, shape, size] = STANDS[v];
    document.querySelectorAll(".view").forEach((e) => { e.hidden = e.dataset.view !== v; });
    document.querySelectorAll("#dockNav [data-to]").forEach((a) => { if (a.dataset.to === dock) a.setAttribute("aria-current", ["home", "bands", "music", "charts", "menu"].includes(v) ? "page" : "true"); else a.removeAttribute("aria-current"); });
    Stage.show({ shape, size, dock }, how);
  }
  function lost(title, line) {
    show("lost", coming || "push");
    $("view-lost").innerHTML = `<header class="low"><h1 class="caps">${esc(title || "Nothing here")}</h1><p>${esc(line || "There is nothing at this address. It may have moved, or it never was here.")}</p><p class="keys come" style="--n:1"><a class="btn main" href="#/home">Go to the news${ic("right")}</a><a class="btn" href="/search">${ic("search")}Search</a></p></header>`;
    document.title = "Nothing here | UNDERGROUND"; arrive();
  }
  // The page is painted: its title gets its size, and rises word by word when somebody asked for it
  function arrive() {
    const box = $("view-" + view), h = box.querySelector("h1.caps"), slide = box.querySelector(".slide h2");
    if (slide) Stage.fit(); else if (h && STANDS[view][2] !== "read") Stage.fitWord(h);
    if (coming === "push") Stage.rise(slide || h, document.querySelector(".ghost") ? 220 : 60);
    coming = ""; Stage.read();
  }
  // how: "boot", "push" (something was pressed), "pop" (back or forward), "still" (the same page again)
  function paint(how) {
    const r = whereTo(), run = ++routeRun, changed = r.view !== view || how === "boot"; shownUrl = location.href; coming = how;
    if (r.view !== "article") currentArticle = null;
    if (r.view === "lost") lost();
    else {
      show(r.view, how);
      if (TITLES[r.sub]) document.title = TITLES[r.sub];
      if (r.view === "article") openArticle(r.key, run);
      else if (r.view === "band") renderBand(r.key);
      else if (r.view === "bands") renderBands();
      else if (r.view === "search") { if (r.q != null) pageSearchQuery = r.q; else if (changed && how !== "pop") { pageSearchQuery = ""; } renderSearchPage(r.sub); }
      else if (r.view === "charts") { if (changed) loadCharts(); }
      else if (r.view === "about") renderAbout();
      else if (r.view === "account") renderAccount();
      if (r.view !== "article") arrive();
    }
    if (how !== "still") window.scrollTo(0, how === "pop" ? scrolls.get(hereId) || 0 : 0);
    if (r.sub === "saved" && how !== "pop") window.scrollTo(0, Math.max(0, $("saved").getBoundingClientRect().top + window.scrollY - 20));
    if (how === "push") $("main").focus({ preventScroll: true });
    emit("view", { view });
  }
  function go(target, how, shot) { // target: "/music", "/a/slug", "/band/name" or "/search?q=…"; shot: the photograph that was pressed
    const real = /^\/(a|band)\//.test(target) || target === "/search" || target.startsWith("/search?");
    const url = real ? target : target === "/" || target === "/home" ? "/" : "/#" + target;
    if (new URL(url, location.origin).href === location.href) { window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); return; }
    scrolls.set(hereId, window.scrollY); hereId = newId();
    const n = (history.state?.n || 0) + 1;
    history.pushState({ id: hereId, n }, "", url); cameFrom = n > 0;
    if (how === "key") return paint("push"); // the keyboard does not wait for a movement
    Stage.swap(() => paint("push"), shot);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="/a/"], a[href^="/band/"], a[href="/search"], a[href^="/search?"], a[href^="#/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank") return;
    const href = a.getAttribute("href");
    e.preventDefault(); openSheets().forEach((x) => closeSheet(x, true)); go(href.startsWith("#") ? href.slice(1) : href, "", href.startsWith("/a/") && a.closest(".card, .next")?.querySelector(".shot img"));
  });
  const moved = () => { if (location.href === shownUrl) return; scrolls.set(hereId, window.scrollY); hereId = history.state?.id || newId(); if (!history.state?.id) history.replaceState({ ...(history.state || {}), id: hereId }, ""); cameFrom = (history.state?.n || 0) > 0; openSheets().forEach((x) => closeSheet(x, true)); Stage.halt(); paint("pop"); };
  window.addEventListener("popstate", moved); window.addEventListener("hashchange", moved);

  // ---- Page contract (window.UG) -----------------------------------------
  // The one door through which other scripts read data and trigger actions. Read-only copies only.
  // Keep this stable; see docs/THEMES.md.
  const copy = (o) => (o && typeof o === "object" ? Object.freeze({ ...o }) : o);
  const pick = (a) => copy({
    id: a.id, slug: a.slug, key: keyOf(a), title: a.title, excerpt: a.excerpt, genre: a.genre, kind: a.kind || null,
    score: a.score ?? null, band: a.band_name || "", album: a.album_name || "", cover: photoOf(a) || "",
    publishedAt: a.published_at, url: "/a/" + keyOf(a), bandUrl: a.band_name ? bandUrl(a.band_name) : ""
  });
  const pickTrack = (t) => copy({ id: t.id, title: t.title, artist: t.artist, genre: t.genre || "", album: t.album || "", cover: t.cover_url || "", durationSec: TR.shownSec(t) });
  window.UG = Object.freeze({
    contract: 1,
    get view() { return view; },
    get articles() { return Object.freeze(articles.map(pick)); },
    get tracks() { return Object.freeze(tracks.map(pickTrack)); },
    get user() { return copy({ signedIn: !!user, name: user ? myName() : "" }); },
    get player() { const t = current(); return copy({ track: t ? pickTrack(t) : null, playing: !!t && !audio.paused }); },
    helpers: Object.freeze({ timeAgo, readTime, fmtDate, esc }),
    actions: Object.freeze({
      go: (target) => { if (typeof target === "string" && /^\/(?!\/)[\w\-/%.]*$/.test(target)) go(target); },
      openArticle: (key) => { if (typeof key === "string" && key) go("/a/" + encodeURIComponent(safeDecode(key))); },
      playTrack: (id) => { const list = filteredTracks(); const i = list.findIndex((t) => String(t.id) === String(id)); if (i >= 0) playFrom(list, i); },
      togglePlay: () => togglePlay(),
      next: () => step(1),
      prev: () => step(-1),
      openSearch: () => go("/search"),
      closeSearch: () => { if (view === "search") history.back(); }
    })
  });

  // ---- Boot ----------------------------------------------------------------
  hereId = history.state?.id || newId(); history.replaceState({ ...(history.state || {}), id: hereId }, ""); cameFrom = (history.state?.n || 0) > 0;
  document.querySelectorAll("[data-genre-select]").forEach((el) => { el.innerHTML = UGG ? UGG.options("Underground") : GENRES.map((g) => `<option>${esc(g)}</option>`).join(""); });
  document.addEventListener("click", (e) => { // Newsletter, in the menu
    if (!e.target.closest("[data-letterbox]")) return;
    $("ftNewsletter").scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); $("ftNewsletter").querySelector("input")?.focus({ preventScroll: true });
  });
  barColour(); ["plSeek", "npSeek", "plVol"].forEach((id) => fill($(id)));
  renderGenreNav(); updateNav(); renderTrackList();
  // ?q=… (Google sitelinks search box) opens the search with that text
  const startQ = new URLSearchParams(location.search).get("q");
  if (startQ && location.pathname === "/") history.replaceState(history.state, "", "/search?q=" + encodeURIComponent(startQ));
  // The page is painted at once, with what is known; the opening waits for the stories and the typefaces, but never long.
  const type = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load("700 50px Archivo"), document.fonts.load("400 16px Geist")]), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}) : Promise.resolve();
  renderHome(); paint("boot"); Stage.progress(.35);
  type.then(() => { Stage.progress(.6); Stage.fit(); document.querySelectorAll(".view:not([hidden]) h1.caps").forEach((h) => { if (STANDS[view][2] !== "read") Stage.fitWord(h); }); });
  const late = setTimeout(() => { loaded = true; Stage.open(); }, 5000); // a very slow answer must not hide the site
  load().then(async () => {
    clearTimeout(late); renderHome();
    if (view === "bands" || view === "about" || view === "search") paint("still");
    loadNews(); loadTracks(); await type; Stage.fit(); Stage.open();
    emit("ready", { articles: articles.length });
  });
})();
