// /unsubscribe?t=<token> — removes a newsletter subscriber.
// GET only shows a confirmation page with a button: email security scanners (Outlook Safe Links,
// Gmail, corporate antivirus) open every link in an email, so a GET must never unsubscribe anyone.
// POST unsubscribes: from the button on that page (answers with a page), or from the one-click
// unsubscribe of email apps (RFC 8058, body "List-Unsubscribe=One-Click", answers with plain text).
import { applySecurityHeaders } from "./api/theme/edge.js";

const TOKEN_RE = /^[0-9a-f-]{36}$/i;
const page = (title, text, extra = "") => new Response(`<!doctype html><html lang="en" data-size="low" class="open"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#000000"><title>${title} | UNDERGROUND</title><link rel="icon" href="/assets/favicon.svg?v=metal-1"><link rel="stylesheet" href="/assets/site.css?v=m1"></head>
<body data-view="page"><svg class="sprite" width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-news" viewBox="0 0 256 256"><path d="M216,48H56A16,16,0,0,0,40,64V184a8,8,0,0,1-16,0V88A8,8,0,0,0,8,88v96.11A24,24,0,0,0,32,208H208a24,24,0,0,0,24-24V64A16,16,0,0,0,216,48ZM176,152H96a8,8,0,0,1,0-16h80a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h80a8,8,0,0,1,0,16Z"/></symbol><symbol id="i-bands" viewBox="0 0 256 256"><path d="M249.66,46.34l-40-40a8,8,0,0,0-11.32,11.32L200.69,20,140.52,80.16C117.73,68.3,92.21,69.29,76.75,84.74a42.27,42.27,0,0,0-9.39,14.37A8.24,8.24,0,0,1,59.81,104c-14.59.49-27.26,5.72-36.65,15.11C11.08,131.22,6,148.6,8.74,168.07,11.4,186.7,21.07,205.15,36,220s33.34,24.56,52,27.22A71.13,71.13,0,0,0,98.1,248c15.32,0,28.83-5.23,38.76-15.16,9.39-9.39,14.62-22.06,15.11-36.65a8.24,8.24,0,0,1,4.92-7.55,42.22,42.22,0,0,0,14.37-9.39c15.45-15.46,16.44-41,4.58-63.77L236,55.31l2.34,2.35a8,8,0,0,0,11.32-11.32Zm-156,159.31a8,8,0,0,1-11.31,0l-32-32a8,8,0,0,1,11.32-11.31l32,32A8,8,0,0,1,93.66,205.65Zm42.14-45.86a28,28,0,1,1,0-39.59A28,28,0,0,1,135.8,159.79Zm31.06-58a86.94,86.94,0,0,0-6-6.68,85.23,85.23,0,0,0-6.69-6L176,67.31,188.69,80ZM200,68.68,187.32,56,212,31.31,224.69,44Z"/></symbol><symbol id="i-radio" viewBox="0 0 256 256"><path d="M216,64H86.51L194.3,31.67a8,8,0,0,0-4.6-15.33l-160,48h0A8,8,0,0,0,24,72V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64ZM104,176H64a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Zm0-32H64a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Zm0-32H64a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Zm64,56a32,32,0,1,1,32-32A32,32,0,0,1,168,168Z"/></symbol><symbol id="i-charts" viewBox="0 0 256 256"><path d="M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16h8V136a8,8,0,0,1,8-8H72a8,8,0,0,1,8,8v64H96V88a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V200h16V40a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8V200h8A8,8,0,0,1,232,208Z"/></symbol><symbol id="i-menu" viewBox="0 0 256 256"><path d="M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128ZM40,76H216a12,12,0,0,0,0-24H40a12,12,0,0,0,0,24ZM216,180H40a12,12,0,0,0,0,24H216a12,12,0,0,0,0-24Z"/></symbol><symbol id="i-right" viewBox="0 0 256 256"><path d="M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z"/></symbol></svg>
<img class="metal-still" src="/assets/metal/cross.webp?v=m1" width="640" height="640" alt="">
<div class="dock still"><nav aria-label="Main">
  <a href="/"><svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-news"></use></svg><span>News</span></a>
  <a href="/#/bands"><svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-bands"></use></svg><span>Bands</span></a>
  <a href="/#/music"><svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-radio"></use></svg><span>Radio</span></a>
  <a href="/#/charts"><svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-charts"></use></svg><span>Charts</span></a>
  <a href="/#/menu" aria-current="true"><svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-menu"></use></svg><span>Menu</span></a>
</nav></div>
<div id="world"><header class="top"><a class="name" href="/" aria-label="UNDERGROUND, the news">UNDERGROUND</a></header>
<main><header class="low"><h1 class="caps">${title}</h1><p>${text}</p><div class="keys">${extra}<a class="btn" href="/">Go to the news<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-right"></use></svg></a></div></header></main></div></body></html>`,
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
    `<form method="post" action="/unsubscribe?t=${encodeURIComponent(token)}"><button class="btn main" type="submit">Unsubscribe</button></form>`);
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
