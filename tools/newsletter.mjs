// Weekly newsletter for the triplets (Flickhoney, BingeHoney, LevelHoney): builds the email from this week's
// data and sends it with Brevo to the site's own list (people who ticked the newsletter box after signing in).
// Same file on all three sites. Runs from .github/workflows/newsletter.yml.
// Needs the repo secret BREVO_KEY (Brevo → SMTP & API → API keys). Settings: HONEY_SITE.NEWS in js/config.js.
//   node tools/newsletter.mjs            build + send
//   node tools/newsletter.mjs --preview  only write newsletter-preview.html
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfgText = fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8");
const pick = re => (cfgText.match(re) || [])[1];
const ID = pick(/ID:\s*"(\w+)"/);
const NEWS = {
  list: +(pick(/LIST_ID:\s*(\d+)/) || 0),
  from: pick(/SENDER_EMAIL:\s*"([^"]+)"/),
  name: pick(/SENDER_NAME:\s*"([^"]+)"/)
};
const SITES = {
  flickhoney: { host: "https://flickhoney.com", name: "Flickhoney", folder: "movie", hash: "movie", api: "tmdb", kind: "movie", nouns: "movies", word1: "FLICK", tag: "Movies worth your evening" },
  bingehoney: { host: "https://bingehoney.com", name: "BingeHoney", folder: "series", hash: "show", api: "tmdb", kind: "tv", nouns: "series", word1: "BINGE", tag: "Series worth your binge" },
  levelhoney: { host: "https://levelhoney.com", name: "LevelHoney", folder: "game", hash: "game", api: "rawg", kind: "game", nouns: "games", word1: "LEVEL", tag: "Games worth your time" }
};
const S = SITES[ID];
if (!S) throw new Error("Unknown site " + ID);
const PREVIEW = process.argv.includes("--preview");
const KEY = S.api === "tmdb" ? process.env.TMDB_KEY || pick(/TMDB_KEY:\s*"([^"]+)"/) : process.env.RAWG_KEY || pick(/RAWG_KEY:\s*"([^"]+)"/);
const BREVO = process.env.BREVO_KEY;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clip = (s, n) => { s = String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };
const get = async url => { const r = await fetch(url, { headers: { accept: "application/json" } }); if (!r.ok) throw new Error(r.status + " " + url.replace(KEY, "KEY")); return r.json(); };
const tmdb = (p, q = {}) => get(`https://api.themoviedb.org/3${p}?` + new URLSearchParams({ api_key: KEY, language: "en-US", ...q }));
const rawg = (p, q = {}) => get(`https://api.rawg.io/api${p}?` + new URLSearchParams({ key: KEY, ...q }));
const ymd = d => d.toISOString().slice(0, 10);

// links go to the search-engine page when one exists, otherwise into the app
const built = new Map();
try { for (const d of fs.readdirSync(path.join(ROOT, S.folder))) { const m = d.match(/^(\d+)-/); if (m) built.set(m[1], d); } } catch {}
const link = id => built.has(String(id)) ? `${S.host}/${S.folder}/${built.get(String(id))}/` : `${S.host}/#${S.hash}/${id}`;
const utm = u => u + (u.includes("#") ? "" : "?utm_source=newsletter&utm_medium=email");

/* ---------- this week's picks ---------- */
async function sections() {
  const IMG = "https://image.tmdb.org/t/p/w342";
  const norm = x => S.api === "tmdb"
    ? { id: x.id, t: x.title || x.name, y: (x.release_date || x.first_air_date || "").slice(0, 4), img: x.poster_path ? IMG + x.poster_path : "", r: x.vote_count > 20 ? x.vote_average.toFixed(1) + "/10" : "", txt: clip(x.overview, 140) }
    : { id: x.id, t: x.name, y: (x.released || "").slice(0, 4), img: x.background_image ? x.background_image.replace("/media/", "/media/crop/600/400/") : "", r: x.metacritic ? "Metascore " + x.metacritic : x.rating ? x.rating + "/5" : "", txt: (x.genres || []).map(g => g.name).slice(0, 3).join(", ") };
  const seen = new Set(), uniq = a => a.filter(x => x && x.img && !seen.has(x.id) && seen.add(x.id));
  if (S.api === "tmdb") {
    const k = S.kind;
    const trending = uniq((await tmdb(`/trending/${k}/week`)).results.map(norm)).slice(0, 6);
    const fresh = uniq((await tmdb(k === "movie" ? "/movie/now_playing" : "/tv/on_the_air", { region: "US" })).results.map(norm)).slice(0, 6);
    const classic = uniq((await tmdb(`/${k}/top_rated`, { page: 1 + Math.floor(Math.random() * 10) })).results.map(norm)).slice(0, 3);
    return [["Trending this week", trending], [k === "movie" ? "New in cinemas" : "New episodes this week", fresh], ["A classic to catch up on", classic]];
  }
  const today = new Date(), monthAgo = new Date(Date.now() - 30 * 864e5), yearAgo = new Date(Date.now() - 365 * 864e5);
  const trending = uniq((await rawg("/games", { dates: `${ymd(yearAgo)},${ymd(today)}`, ordering: "-added", page_size: 20 })).results.map(norm)).slice(0, 6);
  const fresh = uniq((await rawg("/games", { dates: `${ymd(monthAgo)},${ymd(today)}`, ordering: "-added", page_size: 20 })).results.map(norm)).slice(0, 6);
  const classic = uniq((await rawg("/games", { ordering: "-metacritic", page: 1 + Math.floor(Math.random() * 10), page_size: 20 })).results.map(norm)).slice(0, 3);
  return [["Popular this year", trending], ["New releases", fresh], ["A classic worth playing", classic]];
}

/* ---------- the email (tables + inline styles so it looks right in every mail app) ---------- */
function html(secs) {
  const card = x => `<td width="33%" valign="top" style="padding:6px">
    <a href="${esc(utm(link(x.id)))}" style="text-decoration:none;color:#ffffff">
      <img src="${esc(x.img)}" width="180" alt="${esc(x.t)}" style="width:100%;max-width:180px;border-radius:10px;display:block;border:0">
      <div style="font:700 14px/1.3 Arial,sans-serif;color:#ffffff;margin-top:8px">${esc(x.t)}${x.y ? ` <span style="color:#9b968a;font-weight:400">(${esc(x.y)})</span>` : ""}</div>
      ${x.r ? `<div style="font:700 12px Arial,sans-serif;color:#ffd60a;margin-top:3px">★ ${esc(x.r)}</div>` : ""}
    </a></td>`;
  const rows = list => { let o = ""; for (let i = 0; i < list.length; i += 3) o += `<tr>${list.slice(i, i + 3).map(card).join("")}${"<td></td>".repeat(3 - list.slice(i, i + 3).length)}</tr>`; return o; };
  const sec = ([h, list]) => list.length ? `<tr><td style="padding:26px 24px 6px"><div style="font:900 22px Impact,'Arial Black',sans-serif;letter-spacing:.5px;color:#ffd60a;text-transform:uppercase">${esc(h)}</div></td></tr>
    <tr><td style="padding:0 18px"><table width="100%" cellpadding="0" cellspacing="0" role="presentation">${rows(list)}</table></td></tr>` : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(S.name)} weekly</title></head>
<body style="margin:0;background:#050505">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#050505"><tr><td align="center" style="padding:20px 10px">
<table width="600" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;max-width:600px;background:#0e0e0e;border-radius:16px;border-top:5px solid #ffd60a">
<tr><td style="padding:24px 24px 8px">
  <a href="${S.host}/" style="text-decoration:none"><img src="${S.host}/assets/mail-logo.png" width="44" height="44" alt="" style="vertical-align:middle;border:0">
  <span style="font:900 30px Impact,'Arial Black',sans-serif;color:#ffffff;vertical-align:middle;letter-spacing:.5px">&nbsp;${S.word1}<span style="color:#ffd60a">HONEY</span></span></a>
  <div style="font:14px Arial,sans-serif;color:#b9b4a8;margin-top:8px">${esc(S.tag)} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</div>
</td></tr>
${secs.map(sec).join("")}
<tr><td align="center" style="padding:28px 24px 10px"><a href="${S.host}/?utm_source=newsletter&utm_medium=email" style="display:inline-block;background:#ffd60a;color:#000000;font:800 16px Arial,sans-serif;text-decoration:none;padding:13px 26px;border-radius:999px">Find more on ${esc(S.name)}</a></td></tr>
<tr><td style="padding:22px 24px 26px;font:12px/1.6 Arial,sans-serif;color:#8f8a7e;border-top:1px solid #222">
  You get this because you ticked “weekly newsletter” in your ${esc(S.name)} account. A Nickar82 project.<br>
  <a href="{{ unsubscribe }}" style="color:#ffd60a">Unsubscribe</a> · <a href="{{ mirror }}" style="color:#8f8a7e">View in browser</a><br>
  {{ organization.address }}
</td></tr></table></td></tr></table></body></html>`;
}

/* ---------- send with Brevo ---------- */
async function brevo(p, method = "GET", body) {
  const r = await fetch("https://api.brevo.com/v3" + p, { method, headers: { "api-key": BREVO, "content-type": "application/json", accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(`Brevo ${r.status}: ${t}`); return t ? JSON.parse(t) : {};
}

const secs = await sections();
const top = secs[0][1][0];
const subject = `${S.name} weekly: ${top ? top.t : "this week"} and more ${S.nouns} worth your time`;
const content = html(secs);
fs.writeFileSync(path.join(ROOT, "newsletter-preview.html"), content);
console.log("Built:", subject);
if (PREVIEW) process.exit(0);
if (!BREVO || !NEWS.list || !NEWS.from) { console.log("Not sent: BREVO_KEY secret or NEWS settings missing."); process.exit(0); }
const list = await brevo(`/contacts/lists/${NEWS.list}`);
const n = list.uniqueSubscribers ?? list.totalSubscribers ?? 0;
if (!n) { console.log("Not sent: the list has no subscribers yet."); process.exit(0); }
const c = await brevo("/emailCampaigns", "POST", {
  name: `${S.name} weekly ${ymd(new Date())}`, subject, previewText: `${S.tag}: this week's picks from ${S.name}.`,
  sender: { name: NEWS.name || S.name, email: NEWS.from }, replyTo: NEWS.from,
  htmlContent: content, recipients: { listIds: [NEWS.list] }, inlineImageActivation: false
});
await brevo(`/emailCampaigns/${c.id}/sendNow`, "POST");
console.log(`Sent campaign ${c.id} to ${n} subscribers`);
