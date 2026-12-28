// /unsubscribe?t=<token> — removes a newsletter subscriber.
// GET only shows a confirmation page with a button: email security scanners (Outlook Safe Links,
// Gmail, corporate antivirus) open every link in an email, so a GET must never unsubscribe anyone.
// POST unsubscribes: from the button on that page (answers with a page), or from the one-click
// unsubscribe of email apps (RFC 8058, body "List-Unsubscribe=One-Click", answers with plain text).
import { applySecurityHeaders } from "./api/theme/edge.js";

const TOKEN_RE = /^[0-9a-f-]{36}$/i;
const page = (title, text, extra = "") => new Response(`<!doctype html><html lang="en" data-floor="office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#1a1613"><title>${title} | UNDERGROUND</title><link rel="icon" href="/assets/favicon.svg?v=floors-1"><link rel="stylesheet" href="/assets/floors.css?v=f1"></head>
<body class="leaf"><div class="lift">
  <div class="lift-top"><a class="mark" href="/" aria-label="UNDERGROUND, the news">UNDERGROUND</a><p aria-hidden="true"><b>B5</b></p></div>
  <nav aria-label="Main">
    <a class="lb" href="/" data-floor="news"><i></i><b>News</b></a>
    <a class="lb" href="/#/bands" data-floor="bands"><i></i><b>Bands</b></a>
    <a class="lb" href="/#/music" data-floor="radio"><i></i><b>Radio</b></a>
    <a class="lb" href="/#/charts" data-floor="charts"><i></i><b>Charts</b></a>
    <a class="lb" href="/#/menu" data-floor="office"><i></i><b>Menu</b></a>
  </nav>
</div>
<header class="hall on" data-size="low"><div class="place"><picture><source media="(min-width:680px)" srcset="/assets/floors/office-wide.webp?v=f1"><img class="lit" src="/assets/floors/office.webp?v=f1" alt=""></picture></div><div class="beam"><a class="mark" href="/" aria-label="UNDERGROUND, the news">UNDERGROUND</a></div></header>
<div class="sill" data-floor="office"><p><b>B5</b><span>Office</span><em>Newsletter</em></p></div>
<main class="inner"><div class="sign title"><h1>${title}</h1><p>${text}</p>${extra}<p><a class="key ivory" href="/">Go to the news</a></p></div></main></body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
const INVALID = () => page("Link not valid", "This unsubscribe link is broken or incomplete. Email hello@mikasa.me and we will remove you by hand.");

async function unsubscribe(env, token) {
  if (!TOKEN_RE.test(token || "")) return null;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ug_unsubscribe`, {
    method: "POST", headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + env.SUPABASE_ANON_KEY, "content-type": "application/json" },
    body: JSON.stringify({ p_token: token })
  });
  return r.ok ? await r.json() : null;
}
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function onRequestGet({ request }) {
  const token = new URL(request.url).searchParams.get("t") || "";
  if (!TOKEN_RE.test(token)) return INVALID();
  return page("Unsubscribe?", "Press the button to stop receiving the UNDERGROUND newsletter.",
    `<form method="post" action="/unsubscribe?t=${encodeURIComponent(token)}"><button class="key big" type="submit">Unsubscribe</button></form>`);
}
export async function onRequestPost({ request, env }) {
  const token = new URL(request.url).searchParams.get("t");
  const body = await request.text().catch(() => "");
  const email = await unsubscribe(env, token);
  if (/List-Unsubscribe=One-Click/i.test(body)) return new Response("Unsubscribed", { status: 200 });
  // POST is not a page request for _middleware.js, so add the security headers here.
  const res = email === null ? INVALID() : page("Unsubscribed", email ? `${escHtml(email)} will no longer receive the UNDERGROUND newsletter. Changed your mind? Sign up again at the bottom of any page.` : "You are not on the list anymore. Nothing else to do.");
  applySecurityHeaders(res.headers);
  return res;
}
