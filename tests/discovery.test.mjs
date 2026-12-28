// Finding things: related stories, the archive with its search, band pages, addresses · node --test tests/discovery.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const part = (source, from, to) => {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `"${from}" … "${to}" exists`);
  return source.slice(start, end);
};

test("article reader adds four newest related published stories, excluding the current story", async () => {
  const source = await read("assets/site.js");
  const block = part(source, "async function getRelatedStories(article)", "async function loadAffiliatePicks()");
  for (const marker of [
    'db.from("articles").select(ACOLS)',
    '.eq("status", "published")',
    '.neq("id", article.id)',
    '.order("published_at", { ascending: false })',
    ".slice(0, 4)",
    "function relatedStoriesHtml(items)"
  ]) assert.ok(block.includes(marker), marker);
  assert.ok(source.includes("relatedStoriesHtml(related)"));
});

test("the archive searches title, band, genre, excerpt, album and tags, with combinable VIDEO, kind and genre filters", async () => {
  const source = await read("assets/site.js");
  const index = part(source, "let searchIndex = null", "// ---- News: five titles under the metal");
  assert.ok(index.includes('db.from("articles").select(cols).eq("status", "published")'));
  assert.match(index, /\.limit\(1000\)/);
  assert.match(index, /\.lt\("published_at", before\)/, "an archive of more than 1000 stories is read in steps");
  const block = part(source, "// ---- The archive: every story by date, and the search", "// ---- Bands: from A to Z");
  for (const marker of ["[a.title, a.band_name, a.genre, a.excerpt, a.album_name, tags]", "pageSearchVideoOnly", "pageSearchGenre", "pageSearchKind", "hasVideo(a)", "data-search-filter", "bandRowHtml(n)", "bandUrl(q)"])
    assert.ok(block.includes(marker), marker);
});

test("band profile is sourced only from published public.articles SELECTs", async () => {
  const source = await read("assets/site.js");
  const block = part(source, "async function renderBand(slug)", "// ---- One story");
  assert.ok(block.includes("loadSearchIndex()"), "the band page reads the published archive");
  assert.ok(block.includes("Stories &amp; videos"));
  assert.ok(block.includes("The latest is from"));
  assert.ok(!block.includes(".rpc("), "no RPC in band profile");
  assert.ok(!block.includes('from("tracks")'), "no tracks-table query in band profile");
  assert.ok(!block.includes("fetch("), "no external data fetch in band profile");
  const route = await read("functions/band/[slug].js");
  assert.ok(!route.includes("api.deezer.com"));
  assert.ok(!route.includes("/rest/v1/tracks"));
  assert.ok(!route.includes(".rpc("));
});

test("search, band, story and hash addresses all lead to their view; anything else to the lost page", async () => {
  const [html, source, route] = await Promise.all([read("index.html"), read("assets/site.js"), read("functions/band/[slug].js")]);
  for (const v of ["home", "search", "bands", "band", "article", "music", "charts", "menu", "about", "account", "lost"]) assert.match(html, new RegExp(`id="view-${v}" data-view="${v}"`), v);
  // Run the real router with a stand-in for the browser's address.
  const code = part(source, "const PLACES = {", "const TITLES = {") + part(source, "const safeDecode = ", "let routeRun = 0") + part(source, "function whereTo() {", "function barColour()");
  const at = (address) => {
    const u = new URL(address, "https://x.test"), location = { pathname: u.pathname, search: u.search, hash: u.hash };
    const history = { state: null, replaceState: (s, t, to) => { const n = new URL(to, "https://x.test"); Object.assign(location, { pathname: n.pathname, search: n.search, hash: n.hash }); } };
    return new Function("location", "history", code + "\nreturn whereTo();")(location, history);
  };
  const view = (address) => at(address).view;
  assert.equal(view("/"), "home"); assert.equal(view("/index.html"), "home"); assert.equal(view("/#/home"), "home");
  assert.equal(view("/search"), "search"); assert.equal(at("/search?q=slayer").q, "slayer"); assert.equal(view("/#/articles"), "search");
  assert.equal(view("/#/music"), "music"); assert.equal(view("/#/charts"), "charts"); assert.equal(view("/#/about"), "about"); assert.equal(view("/#/account"), "account"); assert.equal(view("/#/bands"), "bands"); assert.equal(view("/#/menu"), "menu"); assert.equal(at("/#/saved").sub, "saved");
  assert.deepEqual(at("/a/some-story"), { view: "article", key: "some-story" }); assert.deepEqual(at("/#/a/old-link"), { view: "article", key: "old-link" }); assert.deepEqual(at("/band/primal-fear"), { view: "band", key: "primal-fear" });
  assert.equal(view("/a/%E0"), "article"); assert.equal(view("/nonsense"), "lost"); assert.equal(view("/#/nonsense"), "lost");
  assert.ok(route.includes('env.ASSETS.fetch(new Request(new URL("/", request.url)))'));
});

test("an empty search says what was not found and offers the band page", async () => {
  const source = await read("assets/site.js");
  assert.match(source, /No story mentions “\$\{txt\(q\)\}”\./);
  assert.match(source, /Open the page of \$\{txt\(q\)\}/);
});

test("VIDEO detection falls back to a YouTube URL inside content when youtube_video_id is null", async () => {
  const source = await read("assets/site.js");
  // Pull the real YT_LINE / ytId / videoIdOf declarations straight from the source (skip unrelated
  // lines such as the browser-only `window.supabase` client setup).
  const decl = (re) => (source.match(re) || [""])[0];
  const ytLine = decl(/const YT_LINE = .*?;\n/);
  const ytId = decl(/const ytId = .*?;\n/);
  const videoIdOfDecl = decl(/const videoIdOf = .*?;\n/);
  assert.ok(ytLine && ytId && videoIdOfDecl, "video helpers are present in site.js");
  const { videoIdOf } = new Function(ytLine + ytId + videoIdOfDecl + "\nreturn { videoIdOf };")();

  // null column, YouTube URL on its own line inside content -> detected.
  const fixture = { youtube_video_id: null, content: "Some body copy\nhttps://www.youtube.com/watch?v=yE16u9uyW28\nmore text" };
  assert.equal(videoIdOf(fixture), "yE16u9uyW28");

  // youtu.be short form also detected, and an address behind a label.
  assert.equal(videoIdOf({ youtube_video_id: null, content: "x\nhttps://youtu.be/yE16u9uyW28\n" }), "yE16u9uyW28");

  // Valid column still wins; no video anywhere -> empty string.
  assert.equal(videoIdOf({ youtube_video_id: "abcdefghijk", content: "" }), "abcdefghijk");
  assert.equal(videoIdOf({ youtube_video_id: null, content: "no url here" }), "");

  // Static guard: the old column-only helper must be gone.
  assert.ok(!source.includes("hasVideoField(a)"));
});

test("a story by one band shows that band; a story by several takes names from its own tags, only when they stand in the headline", async () => {
  const source = await read("assets/site.js");
  const code = part(source, "const tidy = ", "const ytId = ") + part(source, "const NOT_A_NAME = ", "const photoOf = ");
  const namesOf = new Function("esc", "UGG", code + "\nreturn namesOf;")((s) => s, { canonical: (g) => (/metal|core$/i.test(g) ? g : ""), groupOf: () => "" });
  assert.deepEqual(namesOf({ band_name: "Manntra", title: "Manntra Unleashes Iron Storm Video", tags: ["Manntra"] }), ["Manntra"]);
  assert.deepEqual(namesOf({ band_name: "Various", title: "Thrown and Heavensgate Ignite Manchester", tags: ["heavensgate", "live review", "thrown", "metalcore"] }), ["Thrown", "Heavensgate"], "spelled as in the headline, not as in the tag");
  assert.deepEqual(namesOf({ band_name: "Various", title: "Ten Albums You Missed This Year", tags: ["Converge", "album", "underground"] }), [], "a name that is not in the headline is never invented");
  assert.deepEqual(namesOf({ band_name: "", title: "A Quiet Year", tags: null }), []);
});
