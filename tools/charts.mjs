// Builds the monthly charts: data/charts/YYYY-MM.json and data/charts/index.json.
// Same file on Flickhoney, BingeHoney, LevelHoney and TuneHoney. Runs once a day from
// .github/workflows/charts.yml (or by hand: node tools/charts.mjs).
// Every day it takes today's "what's hot" list and gives each title points for its place
// (1st = 50 points ... 50th = 1 point). The month's chart is the points added up, so a title
// that stays near the top all month beats one that was number 1 for a single day.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfgText = fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8");
const ID = (cfgText.match(/ID:\s*"(\w+)"/) || [])[1];
const N = 50, KEEP = 100;   // points for the daily top 50; keep the best 100 of the month

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, opts = {}, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json", ...(opts.headers || {}) } });
      if (r.status === 429) { await sleep(2500 * (i + 1)); continue; }
      if (!r.ok) throw new Error(r.status + " " + url.replace(/key=[^&]+/, "key=KEY"));
      const j = await r.json();
      if (j.error) throw new Error(JSON.stringify(j.error));
      return j;
    } catch (e) { if (i === tries - 1) throw e; await sleep(1500 * (i + 1)); }
  }
}

// today's ranked list, as small objects the site's cards understand
async function today() {
  if (ID === "tunehoney") {
    // Deezer's "Top Worldwide" playlist (the same everywhere, unlike the per-country chart)
    const d = await get("https://api.deezer.com/playlist/3155776842/tracks?limit=100");
    return (d.data || []).filter(t => t.readable !== false).map(t => ({
      id: t.id, title: t.title, title_short: t.title_short, title_version: t.title_version || "", duration: t.duration,
      explicit_lyrics: !!t.explicit_lyrics, artist: { id: t.artist?.id, name: t.artist?.name },
      album: { id: t.album?.id, title: t.album?.title, md5_image: t.album?.md5_image || t.md5_image }
    }));
  }
  if (ID === "levelhoney") {
    // RAWG has no daily chart, so: the most added games released in the last six months
    const KEY = process.env.RAWG_KEY || (cfgText.match(/RAWG_KEY:\s*"([^"]+)"/) || [])[1];
    const to = new Date(), from = new Date(Date.now() - 183 * 864e5), f = d => d.toISOString().slice(0, 10);
    const d = await get(`https://api.rawg.io/api/games?key=${KEY}&dates=${f(from)},${f(to)}&ordering=-added&page_size=40`);
    const d2 = await get(`https://api.rawg.io/api/games?key=${KEY}&dates=${f(from)},${f(to)}&ordering=-added&page_size=40&page=2`).catch(() => ({}));
    return [...(d.results || []), ...(d2.results || [])].map(g => ({
      id: g.id, name: g.name, background_image: g.background_image || "", released: g.released, rating: g.rating || 0,
      metacritic: g.metacritic || null, parent_platforms: (g.parent_platforms || []).map(p => ({ platform: { id: p.platform.id, slug: p.platform.slug, name: p.platform.name } }))
    }));
  }
  const KEY = process.env.TMDB_KEY || (cfgText.match(/TMDB_KEY:\s*"([^"]+)"/) || [])[1];
  const tv = ID === "bingehoney", bearer = KEY.length > 50, out = [];
  for (let page = 1; page <= 3; page++) {
    const u = `https://api.themoviedb.org/3/trending/${tv ? "tv" : "movie"}/day?language=en-US&page=${page}${bearer ? "" : "&api_key=" + KEY}`;
    const d = await get(u, bearer ? { headers: { authorization: `Bearer ${KEY}` } } : {});
    out.push(...(d.results || []).filter(m => m.poster_path && !m.adult).map(m => tv
      ? { id: m.id, name: m.name, poster_path: m.poster_path, first_air_date: m.first_air_date, vote_average: m.vote_average }
      : { id: m.id, title: m.title, poster_path: m.poster_path, release_date: m.release_date, vote_average: m.vote_average }));
  }
  return out;
}

const now = new Date(), month = now.toISOString().slice(0, 7), day = now.toISOString().slice(0, 10);
const dir = path.join(ROOT, "data/charts"), file = path.join(dir, month + ".json");
fs.mkdirSync(dir, { recursive: true });
const chart = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { month, days: [], items: [] };
if (chart.days.includes(day)) { console.log("Already counted", day); process.exit(0); }

const seen = new Set(), list = (await today()).filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, N);
if (list.length < 10) throw new Error("Too few titles today: " + list.length);
const byId = new Map(chart.items.map(x => [x.item.id, x]));
list.forEach((item, i) => {
  const place = i + 1, e = byId.get(item.id) || { item, pts: 0, days: 0, best: place };
  e.item = item; e.pts += N + 1 - place; e.days++; e.best = Math.min(e.best, place); e.last = place;
  byId.set(item.id, e);
});
for (const e of byId.values()) if (!list.some(x => x.id === e.item.id)) e.last = null;
chart.days.push(day);
chart.built = now.toISOString();
chart.items = [...byId.values()].sort((a, b) => b.pts - a.pts || a.best - b.best).slice(0, KEEP);
fs.writeFileSync(file, JSON.stringify(chart));

const months = fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).map(f => f.slice(0, 7)).sort().reverse();
fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ months }));
console.log(`Chart ${month}: day ${chart.days.length}, top 3:`, chart.items.slice(0, 3).map(e => e.item.title || e.item.name).join(" | "));
